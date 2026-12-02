package com.margelo.nitro.nitrouilocalize

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.net.Uri
import android.os.Build
import android.os.Handler
import android.os.LocaleList
import android.os.Looper
import android.provider.Settings
import android.text.TextUtils
import android.text.format.DateFormat
import android.util.LayoutDirection
import com.margelo.nitro.core.Callback
import com.margelo.nitro.core.Promise
import com.margelo.nitro.core.callAndForget
import com.margelo.nitroui.runtime.NitroActivity
import com.margelo.nitroui.runtime.NitroActivityInitializer
import java.lang.ref.WeakReference
import java.text.DecimalFormatSymbols
import java.util.Currency
import java.util.TimeZone
import java.util.UUID
import java.util.Locale as JavaLocale

/**
 * Keeps the application context and the current Activity, and tells listeners when a
 * localization setting changes.
 *
 * Changing the language or layout direction recreates the Activity, which calls [onCreate].
 * Time zone, clock and 12/24h changes arrive as broadcasts while the Activity keeps running.
 */
object LocalizeModule : NitroActivityInitializer {
  internal var context: Context? = null
  internal var activity = WeakReference<NitroActivity>(null)

  private val listeners = linkedMapOf<UUID, Callback<() -> Unit>>()
  private val mainHandler = Handler(Looper.getMainLooper())
  private var snapshot: String? = null
  private var emitScheduled = false
  private var receiverRegistered = false

  override fun onCreate(activity: NitroActivity) {
    context = activity.applicationContext
    this.activity = WeakReference(activity)
    registerReceiver(activity.applicationContext)
    scheduleEmitIfChanged()
  }

  internal fun addListener(listener: Callback<() -> Unit>): UUID {
    val id = UUID.randomUUID()
    listeners[id] = listener
    if (snapshot == null) snapshot = currentSnapshot()
    return id
  }

  internal fun removeListener(id: UUID) {
    listeners.remove(id)
  }

  private fun registerReceiver(context: Context) {
    if (receiverRegistered) return
    receiverRegistered = true
    val filter = IntentFilter().apply {
      addAction(Intent.ACTION_LOCALE_CHANGED)
      addAction(Intent.ACTION_TIMEZONE_CHANGED)
      addAction(Intent.ACTION_TIME_CHANGED)
      addAction(Intent.ACTION_CONFIGURATION_CHANGED)
    }
    val receiver = object : BroadcastReceiver() {
      override fun onReceive(context: Context, intent: Intent) {
        if (intent.action == Intent.ACTION_TIMEZONE_CHANGED) TimeZone.setDefault(null)
        scheduleEmitIfChanged()
      }
    }
    // System broadcasts only; no other app may send these.
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
      context.registerReceiver(receiver, filter, Context.RECEIVER_NOT_EXPORTED)
    } else {
      context.registerReceiver(receiver, filter)
    }
  }

  // Several broadcasts can arrive for one change. Compare once per main-loop turn.
  private fun scheduleEmitIfChanged() {
    if (emitScheduled) return
    emitScheduled = true
    mainHandler.post {
      emitScheduled = false
      if (listeners.isEmpty()) {
        snapshot = null
        return@post
      }
      val next = currentSnapshot()
      if (next == snapshot) return@post
      snapshot = next
      for (listener in listeners.values.toList()) listener.callAndForget()
    }
  }

  private fun currentSnapshot(): String {
    val values = LocalizeValues(context ?: return "")
    return listOf(
      values.locales().joinToString(",") { it.languageTag },
      values.country(),
      values.timeZone(),
      values.uses24HourClock().toString(),
      values.textDirection().name,
      values.calendar(),
      values.temperatureUnit().name,
      values.measurementSystem().name,
      values.firstDayOfWeek().name,
    ).joinToString("|")
  }
}

class HybridLocalize : HybridLocalizeSpec() {
  private val values: LocalizeValues
    get() = LocalizeValues(
      LocalizeModule.context ?: throw IllegalStateException("nitro-ui-localize is used before the Activity started.")
    )

  override fun getLocales() = values.locales().toTypedArray()
  override fun getCountry() = values.country()
  override fun getCurrencies() = values.currencies().toTypedArray()
  override fun getCalendar() = values.calendar()
  override fun getNumberFormatSettings() = values.numberFormatSettings()
  override fun getTemperatureUnit() = values.temperatureUnit()
  override fun getMeasurementSystem() = values.measurementSystem()
  override fun getFirstDayOfWeek() = values.firstDayOfWeek()
  override fun getTimeZone() = values.timeZone()
  override fun getTextDirection() = values.textDirection()
  override fun uses24HourClock() = values.uses24HourClock()
  override fun usesAutoDateAndTime(): Boolean? = values.globalSetting(Settings.Global.AUTO_TIME)
  override fun usesAutoTimeZone(): Boolean? = values.globalSetting(Settings.Global.AUTO_TIME_ZONE)

  override fun addOnChangeListener(listener: Callback<() -> Unit>): LocalizeSubscription {
    val id = LocalizeModule.addListener(listener)
    return LocalizeSubscription(
      Callback.native {
        LocalizeModule.removeListener(id)
        Unit
      }
    )
  }

  override fun openAppLanguageSettings(): Promise<Unit> {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU) {
      return Promise.rejected(UnsupportedOperationException("Per-app language settings need Android 13 or later."))
    }
    val context = LocalizeModule.activity.get() ?: LocalizeModule.context
      ?: return Promise.rejected(IllegalStateException("No Activity to open the settings from."))
    val intent = Intent(Settings.ACTION_APP_LOCALE_SETTINGS, Uri.fromParts("package", context.packageName, null))
    if (context !is NitroActivity) intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
    return try {
      context.startActivity(intent)
      Promise.resolved(Unit)
    } catch (error: Exception) {
      Promise.rejected(error)
    }
  }

  companion object : HybridLocalizeSpec.Companion {
    override fun constructor() = HybridLocalize()
  }
}

/** Reads every value fresh, so a change is visible on the next call. */
internal class LocalizeValues(private val context: Context) {
  private val configLocales: LocaleList
    get() = context.resources.configuration.locales

  private val primary: JavaLocale
    get() = configLocales[0] ?: JavaLocale.getDefault()

  fun locales(): List<Locale> {
    val fallbackCountry = country()
    val seen = mutableSetOf<String>()
    val result = mutableListOf<Locale>()
    // The configuration's list follows the per-app language when one is set.
    for (i in 0 until configLocales.size()) {
      val locale = configLocales[i]
      val language = languageCode(locale)
      val script = locale.script.ifEmpty { null }
      val country = locale.country.ifEmpty { fallbackCountry }
      val tag = listOfNotNull(language, script, country).joinToString("-")
      if (!seen.add(tag)) continue
      val isRTL = TextUtils.getLayoutDirectionFromLocale(locale) == LayoutDirection.RTL
      result.add(Locale(language, script, country, tag, isRTL))
    }
    if (result.isEmpty()) result.add(Locale("en", null, fallbackCountry, "en-$fallbackCountry", false))
    return result
  }

  fun country(): String = primary.country.ifEmpty { "US" }

  fun currencies(): List<String> {
    val codes = linkedSetOf<String>()
    for (i in 0 until configLocales.size()) {
      try {
        Currency.getInstance(configLocales[i])?.currencyCode?.let(codes::add)
      } catch (_: IllegalArgumentException) {
        // A locale without a region has no currency.
      }
    }
    if (codes.isEmpty()) codes.add("USD")
    return codes.toList()
  }

  fun calendar(): String {
    val type = android.icu.util.Calendar.getInstance(android.icu.util.ULocale.forLocale(primary)).type
    // Same names as react-native-localize's Calendar type.
    return when (type) {
      "buddhist", "coptic", "ethiopic", "ethiopic-amete-alem", "hebrew", "indian", "islamic",
      "islamic-civil", "iso8601", "japanese", "persian" -> type
      "islamic-umalqura" -> "islamic-umm-al-qura"
      "islamic-tbla" -> "islamic-tabular"
      else -> "gregorian"
    }
  }

  fun numberFormatSettings(): NumberFormatSettings {
    val symbols = DecimalFormatSymbols.getInstance(primary)
    return NumberFormatSettings(symbols.decimalSeparator.toString(), symbols.groupingSeparator.toString())
  }

  fun temperatureUnit(): TemperatureUnit {
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
      // Android 14 regional preferences add "-u-mu-" to the locale; ICU's "weather" usage reads it.
      val unit = android.icu.number.NumberFormatter.withLocale(primary)
        .usage("weather")
        .unit(android.icu.util.MeasureUnit.CELSIUS)
        .format(1)
        .outputUnit
      return if (unit == android.icu.util.MeasureUnit.FAHRENHEIT) TemperatureUnit.FAHRENHEIT else TemperatureUnit.CELSIUS
    }
    return if (country() in FAHRENHEIT_COUNTRIES) TemperatureUnit.FAHRENHEIT else TemperatureUnit.CELSIUS
  }

  fun measurementSystem(): MeasurementSystem {
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
      return when (android.icu.util.LocaleData.getMeasurementSystem(android.icu.util.ULocale.forLocale(primary))) {
        android.icu.util.LocaleData.MeasurementSystem.US -> MeasurementSystem.US
        android.icu.util.LocaleData.MeasurementSystem.UK -> MeasurementSystem.UK
        else -> MeasurementSystem.METRIC
      }
    }
    return if (country() in US_SYSTEM_COUNTRIES) MeasurementSystem.US else MeasurementSystem.METRIC
  }

  fun firstDayOfWeek(): Weekday {
    // ICU reads a "-u-fw-" regional preference from the locale when Android 14 adds one.
    val day = android.icu.util.Calendar.getInstance(android.icu.util.ULocale.forLocale(primary)).firstDayOfWeek
    return when (day) {
      android.icu.util.Calendar.MONDAY -> Weekday.MONDAY
      android.icu.util.Calendar.TUESDAY -> Weekday.TUESDAY
      android.icu.util.Calendar.WEDNESDAY -> Weekday.WEDNESDAY
      android.icu.util.Calendar.THURSDAY -> Weekday.THURSDAY
      android.icu.util.Calendar.FRIDAY -> Weekday.FRIDAY
      android.icu.util.Calendar.SATURDAY -> Weekday.SATURDAY
      else -> Weekday.SUNDAY
    }
  }

  fun timeZone(): String = TimeZone.getDefault().id

  fun textDirection(): TextDirection {
    val configuration = (LocalizeModule.activity.get() ?: context).resources.configuration
    return if (configuration.layoutDirection == LayoutDirection.RTL) TextDirection.RTL else TextDirection.LTR
  }

  fun uses24HourClock(): Boolean = DateFormat.is24HourFormat(context)

  fun globalSetting(name: String): Boolean? =
    try {
      Settings.Global.getInt(context.contentResolver, name) != 0
    } catch (_: Settings.SettingNotFoundException) {
      null
    }

  private fun languageCode(locale: JavaLocale): String =
    when (val language = locale.language) {
      "iw" -> "he"
      "in" -> "id"
      "ji" -> "yi"
      "" -> "en"
      else -> language
    }

  private companion object {
    val FAHRENHEIT_COUNTRIES = setOf("BS", "BZ", "KY", "PR", "PW", "US")
    val US_SYSTEM_COUNTRIES = setOf("LR", "MM", "US")
  }
}
