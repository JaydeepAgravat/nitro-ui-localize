internal import Foundation
internal import NitroModules
internal import UIKit

// The generated struct `Locale` shadows Foundation's, so Foundation's is always written in full.

final class HybridLocalize: HybridLocalizeSpec {
  // NitroUI runs JS on the main thread today. The lock keeps this safe if that changes.
  private let lock = NSLock()
  private var listeners: [UUID: any Callback<(), Void>] = [:]

  override init() throws {
    try super.init()
    LocalizeObserver.shared.register(self)
  }

  var hasListeners: Bool {
    lock.withLock { !listeners.isEmpty }
  }

  func emitChange() {
    let current = lock.withLock { Array(listeners.values) }
    // Like Android: an exception in a listener reaches the JS error handler.
    for listener in current { listener.callAndForget() }
  }

  func getLocales() throws -> [Locale] { LocalizeValues.locales() }
  func getCountry() throws -> String { LocalizeValues.country() }
  func getCurrencies() throws -> [String] { LocalizeValues.currencies() }
  func getCalendar() throws -> String { LocalizeValues.calendar() }

  func getNumberFormatSettings() throws -> NumberFormatSettings {
    let locale = Foundation.Locale.current
    return NumberFormatSettings(
      decimalSeparator: locale.decimalSeparator ?? ".",
      groupingSeparator: locale.groupingSeparator ?? ","
    )
  }

  func getTemperatureUnit() throws -> TemperatureUnit { LocalizeValues.temperatureUnit() }
  func getMeasurementSystem() throws -> MeasurementSystem { LocalizeValues.measurementSystem() }
  func getFirstDayOfWeek() throws -> Weekday { LocalizeValues.firstDayOfWeek() }
  func getTimeZone() throws -> String { TimeZone.current.identifier }
  func getTextDirection() throws -> TextDirection { LocalizeValues.textDirection() }
  func uses24HourClock() throws -> Bool { LocalizeValues.uses24HourClock() }

  // iOS has no public API for these settings.
  func usesAutoDateAndTime() throws -> Bool? { nil }
  func usesAutoTimeZone() throws -> Bool? { nil }

  func addOnChangeListener(listener: any Callback<(), Void>) throws -> LocalizeSubscription {
    let id = UUID()
    lock.withLock { listeners[id] = listener }
    DispatchQueue.main.async { LocalizeObserver.shared.start() }
    return LocalizeSubscription(remove: .native { [weak self] in
      self?.lock.withLock { _ = self?.listeners.removeValue(forKey: id) }
    })
  }

  // iOS has no API to set an app's language. The user picks it in the app's Settings page.
  func getAppLanguage() throws -> String? { nil }

  func setAppLanguage(languageTag: String?) throws -> any Promise<Void> {
    let promise: any Promise<Void> = .pending()
    promise.reject(error: RuntimeError("iOS has no API to set the app language. Use openAppLanguageSettings() instead."))
    return promise
  }

  func openAppLanguageSettings() throws -> any Promise<Void> {
    // The app's Settings page shows a Language row once the app declares two or more localizations.
    guard let url = URL(string: UIApplication.openSettingsURLString) else {
      throw RuntimeError("The Settings URL is unavailable.")
    }
    let promise: any Promise<Void> = .pending()
    UIApplication.shared.open(url) { opened in
      if opened {
        promise.resolve()
      } else {
        promise.reject(error: RuntimeError("Settings could not be opened."))
      }
    }
    return promise
  }
}

/// Tells listeners when a localization setting changes, at most once per run-loop turn.
/// Used on the main thread only, apart from `register`.
///
/// Changing the device or app language terminates the app, so a relaunch reads fresh values.
final class LocalizeObserver {
  static let shared = LocalizeObserver()

  // One HybridLocalize per JS runtime. Weak, so a reloaded runtime's object and its listeners go away.
  private let lock = NSLock()
  private var instances: [WeakInstance] = []
  private var observers: [any NSObjectProtocol] = []
  private var snapshot: String?
  private var emitScheduled = false

  private struct WeakInstance {
    weak var value: HybridLocalize?
  }

  func register(_ instance: HybridLocalize) {
    lock.withLock {
      instances.removeAll { $0.value == nil }
      instances.append(WeakInstance(value: instance))
    }
  }

  private func liveInstances() -> [HybridLocalize] {
    lock.withLock { instances.compactMap(\.value) }.filter(\.hasListeners)
  }

  func start() {
    if !observers.isEmpty { return }
    snapshot = LocalizeValues.snapshot()
    let center = NotificationCenter.default
    let names: [Notification.Name] = [
      NSLocale.currentLocaleDidChangeNotification,
      .NSSystemTimeZoneDidChange,
      // A safety net for anything that changed while the app was suspended.
      UIApplication.willEnterForegroundNotification,
    ]
    observers = names.map { name in
      center.addObserver(forName: name, object: nil, queue: .main) { [weak self] notification in
        if notification.name == .NSSystemTimeZoneDidChange { NSTimeZone.resetSystemTimeZone() }
        self?.scheduleEmitIfChanged()
      }
    }
  }

  private func stop() {
    for observer in observers { NotificationCenter.default.removeObserver(observer) }
    observers = []
    snapshot = nil
  }

  private func scheduleEmitIfChanged() {
    if emitScheduled { return }
    emitScheduled = true
    DispatchQueue.main.async { [weak self] in
      guard let self else { return }
      self.emitScheduled = false
      let targets = self.liveInstances()
      if targets.isEmpty {
        self.stop()
        return
      }
      let next = LocalizeValues.snapshot()
      if next == self.snapshot { return }
      self.snapshot = next
      for instance in targets { instance.emitChange() }
    }
  }
}

/// Reads every value fresh from `Locale.current`, so a change is visible on the next call.
enum LocalizeValues {
  static func locales() -> [Locale] {
    let fallbackCountry = country()
    var seen = Set<String>()
    var result: [Locale] = []
    // Already adjusted for a per-app language.
    for identifier in Foundation.Locale.preferredLanguages {
      let language = Foundation.Locale.Language(identifier: identifier)
      guard let languageCode = language.languageCode?.identifier else { continue }
      // `language.script` fills in the implied script ("Latn" for "en-IN"). Only keep a script
      // the tag spells out, such as "zh-Hant-HK", like react-native-localize.
      let script = NSLocale(localeIdentifier: identifier).object(forKey: .scriptCode) as? String
      var country = language.region?.identifier ?? fallbackCountry
      if country == "419" { country = "UN" }
      let tag = [languageCode, script, country].compactMap { $0 }.joined(separator: "-")
      guard seen.insert(tag).inserted else { continue }
      result.append(Locale(
        languageCode: languageCode,
        scriptCode: script,
        countryCode: country,
        languageTag: tag,
        isRTL: language.characterDirection == .rightToLeft
      ))
    }
    if result.isEmpty {
      result.append(Locale(languageCode: "en", scriptCode: nil, countryCode: fallbackCountry, languageTag: "en-\(fallbackCountry)", isRTL: false))
    }
    return result
  }

  static func country() -> String {
    // The simulator can report no region.
    Foundation.Locale.current.region?.identifier ?? "US"
  }

  static func currencies() -> [String] {
    var codes: [String] = []
    func add(_ code: String?) {
      if let code, !codes.contains(code) { codes.append(code) }
    }
    add(Foundation.Locale.current.currency?.identifier)
    for identifier in Foundation.Locale.preferredLanguages {
      add(Foundation.Locale(identifier: identifier).currency?.identifier)
    }
    return codes.isEmpty ? ["USD"] : codes
  }

  /// Same names as react-native-localize's Calendar type.
  static func calendar() -> String {
    switch Foundation.Locale.current.calendar.identifier {
    case .buddhist: return "buddhist"
    case .coptic: return "coptic"
    case .ethiopicAmeteMihret: return "ethiopic"
    case .ethiopicAmeteAlem: return "ethiopic-amete-alem"
    case .hebrew: return "hebrew"
    case .indian: return "indian"
    case .islamic: return "islamic"
    case .islamicCivil: return "islamic-civil"
    case .islamicTabular: return "islamic-tabular"
    case .islamicUmmAlQura: return "islamic-umm-al-qura"
    case .iso8601: return "iso8601"
    case .japanese: return "japanese"
    case .persian: return "persian"
    default: return "gregorian"
    }
  }

  static func temperatureUnit() -> TemperatureUnit {
    // Settings > General > Language & Region > Temperature writes this global default.
    // On a real iPhone MeasurementFormatter follows it too. The simulator does not,
    // so the default is read first to keep both the same.
    switch UserDefaults.standard.string(forKey: "AppleTemperatureUnit") {
    case "Celsius": return .celsius
    case "Fahrenheit": return .fahrenheit
    default: break
    }
    // Not set: the region's default.
    let formatter = MeasurementFormatter()
    formatter.locale = .current
    let text = formatter.string(from: Measurement(value: 0, unit: UnitTemperature.celsius))
    return text.contains("F") ? .fahrenheit : .celsius
  }

  static func measurementSystem() -> MeasurementSystem {
    switch Foundation.Locale.current.measurementSystem {
    case .us: return .us
    case .uk: return .uk
    default: return .metric
    }
  }

  static func firstDayOfWeek() -> Weekday {
    switch Foundation.Locale.current.firstDayOfWeek {
    case .monday: return .monday
    case .tuesday: return .tuesday
    case .wednesday: return .wednesday
    case .thursday: return .thursday
    case .friday: return .friday
    case .saturday: return .saturday
    default: return .sunday
    }
  }

  static func textDirection() -> TextDirection {
    UIApplication.shared.userInterfaceLayoutDirection == .rightToLeft ? .rtl : .ltr
  }

  static func uses24HourClock() -> Bool {
    // The "j" skeleton resolves to the user's preferred hour symbol, including the 24-Hour Time switch.
    let format = DateFormatter.dateFormat(fromTemplate: "j", options: 0, locale: .current) ?? ""
    return !format.contains("a")
  }

  static func snapshot() -> String {
    [
      locales().map(\.languageTag).joined(separator: ","),
      country(),
      TimeZone.current.identifier,
      String(uses24HourClock()),
      calendar(),
      String(describing: temperatureUnit()),
      String(describing: measurementSystem()),
      String(describing: firstDayOfWeek()),
      String(describing: textDirection()),
      (Foundation.Locale.current.decimalSeparator ?? "") + (Foundation.Locale.current.groupingSeparator ?? ""),
      currencies().joined(separator: ","),
    ].joined(separator: "|")
  }
}
