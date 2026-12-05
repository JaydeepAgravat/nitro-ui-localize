package com.margelo.nitro.nitrouilocalize

import android.app.LocaleManager
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.content.pm.ApplicationInfo
import android.database.ContentObserver
import android.net.Uri
import android.os.Build
import android.os.Handler
import android.os.LocaleList
import android.os.Looper
import android.provider.Settings
import android.text.TextUtils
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
import java.util.concurrent.ConcurrentHashMap
import java.util.concurrent.CopyOnWriteArrayList
import java.util.Locale as JavaLocale

/**
 * Keeps the application context and the current Activity, and tells listeners when a
 * localization setting changes.
 *
 * Changing the language or layout direction recreates the Activity, which calls [onCreate].
 * Time zone and clock changes arrive as broadcasts, and 12/24h changes through a settings
 * observer, while the Activity keeps running.
 */
object LocalizeModule : NitroActivityInitializer {
  internal var context: Context? = null
  internal var activity = WeakReference<NitroActivity>(null)

  // One HybridLocalize per JS runtime. Weak, so a reloaded runtime's object and its listeners go away.
  private val instances = CopyOnWriteArrayList<WeakReference<HybridLocalize>>()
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

  internal fun register(instance: HybridLocalize) {
    instances.removeAll { it.get() == null }
    instances.add(WeakReference(instance))
  }

  internal fun listenerAdded() {
    if (snapshot == null) snapshot = currentSnapshot()
  }

  private fun liveInstances() = instances.mapNotNull { it.get() }.filter { it.hasListeners }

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
    // The Settings app broadcasts a 12/24h change, but other writers of the setting do not, and
    // nothing is broadcast for the automatic date and time switches. Watching the settings catches all.
    val observer = object : ContentObserver(mainHandler) {
      override fun onChange(selfChange: Boolean) = scheduleEmitIfChanged()
    }
    for (uri in listOf(
      Settings.System.getUriFor(Settings.System.TIME_12_24),
      Settings.Global.getUriFor(Settings.Global.AUTO_TIME),
      Settings.Global.getUriFor(Settings.Global.AUTO_TIME_ZONE),
    )) {
      context.contentResolver.registerContentObserver(uri, false, observer)
    }
  }

  // Several broadcasts can arrive for one change. Compare once per main-loop turn.
  private fun scheduleEmitIfChanged() {
    if (emitScheduled) return
    emitScheduled = true
    mainHandler.post {
      emitScheduled = false
      val targets = liveInstances()
      if (targets.isEmpty()) {
        snapshot = null
        return@post
      }
      val next = currentSnapshot()
      if (next == snapshot) return@post
      snapshot = next
      for (instance in targets) instance.emitChange()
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
      values.numberFormatSettings().let { "${it.decimalSeparator}${it.groupingSeparator}" },
      values.currencies().joinToString(","),
      values.globalSetting(Settings.Global.AUTO_TIME).toString(),
      values.globalSetting(Settings.Global.AUTO_TIME_ZONE).toString(),
    ).joinToString("|")
  }
}

class HybridLocalize : HybridLocalizeSpec() {
  // NitroUI runs JS on the main thread today. A concurrent map keeps this safe if that changes.
  private val listeners = ConcurrentHashMap<UUID, Callback<() -> Unit>>()

  init {
    LocalizeModule.register(this)
  }

  internal val hasListeners: Boolean
    get() = listeners.isNotEmpty()

  internal fun emitChange() {
    for (listener in listeners.values.toList()) listener.callAndForget()
  }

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
    val id = UUID.randomUUID()
    listeners[id] = listener
    LocalizeModule.listenerAdded()
    return LocalizeSubscription(
      Callback.native {
        listeners.remove(id)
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

  override fun getAppLanguage(): String? {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU) return null
    val context = LocalizeModule.context ?: return null
    val locales = context.getSystemService(LocaleManager::class.java).applicationLocales
    return if (locales.isEmpty) null else locales[0].toLanguageTag()
  }

  override fun setAppLanguage(languageTag: String?): Promise<Unit> {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU) {
      return Promise.rejected(UnsupportedOperationException("Setting the app language needs Android 13 or later. Use openAppLanguageSettings() instead."))
    }
    val context = LocalizeModule.context
      ?: return Promise.rejected(IllegalStateException("nitro-ui-localize is used before the Activity started."))
    val locales = if (languageTag == null) {
      LocaleList.getEmptyLocaleList()
    } else {
      // forLanguageTag drops what it cannot parse ("en-US-x!" becomes "en-US"), so compare the round trip.
      if (!JavaLocale.forLanguageTag(languageTag).toLanguageTag().equals(languageTag, ignoreCase = true)) {
        return Promise.rejected(IllegalArgumentException("\"$languageTag\" is not a BCP 47 language tag."))
      }
      LocaleList.forLanguageTags(languageTag)
    }
    return try {
      // The system recreates the Activity with the new configuration, which fires a change event.
      context.getSystemService(LocaleManager::class.java).applicationLocales = locales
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
  // The user's order. configuration.locales moves the language that best matches the app's own
  // resources to the front; the process default keeps the user's order and still starts with a
  // per-app language when one is set. App code that calls Locale.setDefault(x) puts x first.
  private val userLocales: LocaleList
    get() = LocaleList.getDefault()

  // The first language. Without a region (an app language such as "de") it gets the device region,
  // so units and the first weekday follow the device, as on iOS, not the language's home country.
  private val primary: JavaLocale
    get() {
      val first = userLocales[0] ?: JavaLocale.getDefault()
      if (first.country.isNotEmpty()) return first
      val region = regionOf(userLocales) ?: return first
      return try {
        JavaLocale.Builder().setLocale(first).setRegion(region).build()
      } catch (_: java.util.IllformedLocaleException) {
        first
      }
    }

  // The region of the first language that has one. The system languages after an app language do.
  private fun regionOf(locales: LocaleList): String? {
    for (i in 0 until locales.size()) {
      val country = locales[i].country
      if (country.isNotEmpty()) return country
    }
    return null
  }

  fun locales(): List<Locale> {
    val fallbackCountry = country()
    val seen = mutableSetOf<String>()
    val result = mutableListOf<Locale>()
    for (i in 0 until userLocales.size()) {
      val locale = userLocales[i]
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

  fun country(): String = regionOf(userLocales) ?: "US"

  fun currencies(): List<String> {
    val codes = linkedSetOf<String>()
    val locales = userLocales
    for (i in 0 until locales.size()) {
      try {
        Currency.getInstance(locales[i])?.currencyCode?.let(codes::add)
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
    // The "-u-ms-" measurement preference. ICU's LocaleData picks by region and does not read it.
    when (primary.getUnicodeLocaleType("ms")) {
      "metric" -> return MeasurementSystem.METRIC
      "ussystem" -> return MeasurementSystem.US
      "uksystem" -> return MeasurementSystem.UK
    }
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
    // Views mirror only when the manifest sets android:supportsRtl="true" (View.hasRtlSupport),
    // while the configuration's direction follows the locale alone.
    if ((context.applicationInfo.flags and ApplicationInfo.FLAG_SUPPORTS_RTL) == 0) return TextDirection.LTR
    val configuration = (LocalizeModule.activity.get() ?: context).resources.configuration
    return if (configuration.layoutDirection == LayoutDirection.RTL) TextDirection.RTL else TextDirection.LTR
  }

  // The rule of DateFormat.is24HourFormat(context), with the user's first language. Without a
  // setting the framework asks configuration.locale, the language matched to the app's resources.
  fun uses24HourClock(): Boolean {
    val setting = Settings.System.getString(context.contentResolver, Settings.System.TIME_12_24)
    if (setting != null) return setting == "24"
    val format = java.text.DateFormat.getTimeInstance(java.text.DateFormat.LONG, primary)
    return format is java.text.SimpleDateFormat && hasUnquoted(format.toPattern(), 'H')
  }

  // Like the framework's hidden DateFormat.hasDesignator: text between single quotes is literal.
  private fun hasUnquoted(pattern: String, designator: Char): Boolean {
    var quoted = false
    for (c in pattern) {
      if (c == '\'') quoted = !quoted else if (!quoted && c == designator) return true
    }
    return false
  }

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
