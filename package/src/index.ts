import { useSyncExternalStore } from 'react'
import {
  Localize as NativeLocalize,
  type Locale,
  type LocalizeSubscription,
  type MeasurementSystem,
  type NumberFormatSettings,
  type TemperatureUnit,
  type TextDirection,
  type Weekday,
} from './Localize.nitro'
import { findBestLanguageTagIn } from './findBestLanguageTag'

export type { Locale, LocalizeSubscription, MeasurementSystem, NumberFormatSettings, TemperatureUnit, TextDirection, Weekday }

/** Same names as react-native-localize. */
export type Calendar =
  | 'gregorian'
  | 'buddhist'
  | 'coptic'
  | 'ethiopic'
  | 'ethiopic-amete-alem'
  | 'hebrew'
  | 'indian'
  | 'islamic'
  | 'islamic-umm-al-qura'
  | 'islamic-civil'
  | 'islamic-tabular'
  | 'iso8601'
  | 'japanese'
  | 'persian'

let native: NativeLocalize | undefined
function getNative(): NativeLocalize {
  native ??= new NativeLocalize()
  return native
}

export const getLocales = (): Locale[] => getNative().getLocales()
export const getCountry = (): string => getNative().getCountry()
export const getCurrencies = (): string[] => getNative().getCurrencies()
export const getCalendar = (): Calendar => getNative().getCalendar() as Calendar
export const getNumberFormatSettings = (): NumberFormatSettings => getNative().getNumberFormatSettings()
export const getTemperatureUnit = (): TemperatureUnit => getNative().getTemperatureUnit()
export const getMeasurementSystem = (): MeasurementSystem => getNative().getMeasurementSystem()
export const getFirstDayOfWeek = (): Weekday => getNative().getFirstDayOfWeek()
export const getTimeZone = (): string => getNative().getTimeZone()
export const getTextDirection = (): TextDirection => getNative().getTextDirection()
export const uses24HourClock = (): boolean => getNative().uses24HourClock()
export const usesMetricSystem = (): boolean => getMeasurementSystem() !== 'us'
export const usesAutoDateAndTime = (): boolean | undefined => getNative().usesAutoDateAndTime() ?? undefined
export const usesAutoTimeZone = (): boolean | undefined => getNative().usesAutoTimeZone() ?? undefined

/** Picks the first of `languageTags` that matches the user's preferred languages, in their order. */
export const findBestLanguageTag = <T extends string>(
  languageTags: readonly T[],
): { languageTag: T; isRTL: boolean } | undefined => findBestLanguageTagIn(languageTags, getLocales())

/** Opens the system page where the user picks this app's language. Rejects on Android 12 and earlier. */
export const openAppLanguageSettings = async (): Promise<void> => {
  await getNative().openAppLanguageSettings()
}

// One native listener shared by every subscriber.
const subscribers = new Set<() => void>()
let nativeSubscription: LocalizeSubscription | undefined
let version = 0

/**
 * Calls `listener` when any localization setting changes. Read the values again inside it.
 * Call `remove()` on the result when observation is no longer needed.
 */
export function addChangeListener(listener: () => void): LocalizeSubscription {
  subscribers.add(listener)
  nativeSubscription ??= getNative().addOnChangeListener(() => {
    version++
    for (const subscriber of [...subscribers]) subscriber()
  })
  let removed = false
  return {
    remove() {
      if (removed) return
      removed = true
      subscribers.delete(listener)
      if (subscribers.size === 0 && nativeSubscription) {
        nativeSubscription.remove()
        nativeSubscription = undefined
      }
    },
  }
}

const api = {
  getLocales,
  getCountry,
  getCurrencies,
  getCalendar,
  getNumberFormatSettings,
  getTemperatureUnit,
  getMeasurementSystem,
  getFirstDayOfWeek,
  getTimeZone,
  getTextDirection,
  uses24HourClock,
  usesMetricSystem,
  usesAutoDateAndTime,
  usesAutoTimeZone,
  findBestLanguageTag,
  openAppLanguageSettings,
}

export type LocalizeApi = typeof api & { version: number }

const subscribe = (onChange: () => void) => {
  const subscription = addChangeListener(onChange)
  return () => subscription.remove()
}
const getVersion = () => version

/** The API, re-rendering the component whenever a localization setting changes. */
export function useLocalize(): LocalizeApi {
  const current = useSyncExternalStore(subscribe, getVersion)
  return { ...api, version: current }
}
