import { Android, iOS, type HybridObject } from 'nitro-core'

export * from '#nitro/Localize'

/** One of the user's preferred languages, in the order the user set them. */
export interface Locale {
  /** ISO 639 language code, such as `"en"`. */
  languageCode: string
  /** ISO 15924 script code, such as `"Hans"`, when the language tag has one. */
  scriptCode?: string
  /** ISO 3166 region code, such as `"US"`. Falls back to the device region. */
  countryCode: string
  /** BCP 47 tag, such as `"en-US"` or `"zh-Hans-CN"`. */
  languageTag: string
  /** Whether this language is written right to left. */
  isRTL: boolean
}

export interface NumberFormatSettings {
  decimalSeparator: string
  groupingSeparator: string
}

export type TemperatureUnit = 'celsius' | 'fahrenheit'
export type MeasurementSystem = 'metric' | 'us' | 'uk'
export type Weekday = 'sunday' | 'monday' | 'tuesday' | 'wednesday' | 'thursday' | 'friday' | 'saturday'
export type TextDirection = 'ltr' | 'rtl'

export interface LocalizeSubscription {
  remove: () => void
}

/**
 * Reads the user's localization settings from the operating system.
 *
 * iOS reads Foundation's `Locale` and `TimeZone`. Android reads the
 * process's default `LocaleList` (the user's order), ICU and the system settings.
 */
@iOS({ language: 'swift', implementation: { className: 'HybridLocalize' } })
@Android({ language: 'kotlin', implementation: { className: 'HybridLocalize' } })
export declare class Localize extends HybridObject {
  public constructor()

  /** The user's preferred languages, most preferred first. Never empty. */
  getLocales(): Locale[]
  /** The device region as an ISO 3166 code, such as `"IN"`. */
  getCountry(): string
  /** ISO 4217 currency codes for the device region and the preferred languages, de-duplicated. */
  getCurrencies(): string[]
  /** The calendar identifier, such as `"gregorian"` or `"buddhist"`. */
  getCalendar(): string
  getNumberFormatSettings(): NumberFormatSettings
  getTemperatureUnit(): TemperatureUnit
  getMeasurementSystem(): MeasurementSystem
  getFirstDayOfWeek(): Weekday
  /** The IANA time zone, such as `"Asia/Kolkata"`. */
  getTimeZone(): string
  /** The direction the app's interface is laid out in. */
  getTextDirection(): TextDirection
  /** Whether the user's settings show times on a 24-hour clock. */
  uses24HourClock(): boolean
  /** Whether date and time are set automatically. Always undefined on iOS. */
  usesAutoDateAndTime(): boolean | undefined
  /** Whether the time zone is set automatically. Always undefined on iOS. */
  usesAutoTimeZone(): boolean | undefined

  /**
   * Calls `listener` when any localization setting changes. Read the values again inside it.
   * Remove the returned subscription when observation is no longer needed.
   */
  addOnChangeListener(listener: () => void): LocalizeSubscription
  /** Opens the system page where the user picks this app's language. */
  openAppLanguageSettings(): Promise<void>
  /** The language set for this app only, or undefined when the app follows the system. Android 13+, always undefined elsewhere. */
  getAppLanguage(): string | undefined
  /** Sets this app's language. Pass undefined to follow the system again. Android 13+, rejects elsewhere. */
  setAppLanguage(languageTag: string | undefined): Promise<void>
}
