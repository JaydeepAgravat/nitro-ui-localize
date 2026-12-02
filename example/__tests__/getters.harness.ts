import { describe, expect, it } from 'nitro-ui-harness'
import * as Localize from 'nitro-ui-localize'

// These tests check shapes and invariants that hold for any device setting,
// so they pass on any simulator or emulator.

const CALENDARS = [
  'gregorian', 'buddhist', 'coptic', 'ethiopic', 'ethiopic-amete-alem', 'hebrew', 'indian', 'islamic',
  'islamic-umm-al-qura', 'islamic-civil', 'islamic-tabular', 'iso8601', 'japanese', 'persian',
]
const WEEKDAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday']

describe('getLocales', () => {
  it('returns at least one locale', () => {
    expect(Localize.getLocales().length).toBeGreaterThan(0)
  })

  it('builds each languageTag from its parts', () => {
    for (const locale of Localize.getLocales()) {
      const parts = [locale.languageCode, locale.scriptCode, locale.countryCode].filter(Boolean)
      expect(locale.languageTag).toBe(parts.join('-'))
      expect(locale.languageCode).toMatch(/^[a-z]{2,3}$/)
      expect(locale.countryCode).toMatch(/^([A-Z]{2}|UN)$/)
      if (locale.scriptCode !== undefined) expect(locale.scriptCode).toMatch(/^[A-Z][a-z]{3}$/)
      expect(typeof locale.isRTL).toBe('boolean')
    }
  })

  it('has no duplicate tags', () => {
    const tags = Localize.getLocales().map((locale) => locale.languageTag)
    expect(new Set(tags).size).toBe(tags.length)
  })

  it('returns the same value on every call', () => {
    expect(Localize.getLocales()).toEqual(Localize.getLocales())
  })
})

describe('region values', () => {
  it('getCountry returns a region code', () => {
    expect(Localize.getCountry()).toMatch(/^([A-Z]{2}|UN)$/)
  })

  it('getCurrencies returns unique ISO 4217 codes', () => {
    const currencies = Localize.getCurrencies()
    expect(currencies.length).toBeGreaterThan(0)
    for (const code of currencies) expect(code).toMatch(/^[A-Z]{3}$/)
    expect(new Set(currencies).size).toBe(currencies.length)
  })

  it('getCalendar returns a known calendar', () => {
    expect(CALENDARS).toContain(Localize.getCalendar())
  })

  it('getNumberFormatSettings returns two different separators', () => {
    const { decimalSeparator, groupingSeparator } = Localize.getNumberFormatSettings()
    expect(decimalSeparator.length).toBeGreaterThan(0)
    expect(groupingSeparator.length).toBeGreaterThan(0)
    expect(decimalSeparator).not.toBe(groupingSeparator)
  })
})

describe('preferences', () => {
  it('getTemperatureUnit returns celsius or fahrenheit', () => {
    expect(['celsius', 'fahrenheit']).toContain(Localize.getTemperatureUnit())
  })

  it('usesMetricSystem agrees with getMeasurementSystem', () => {
    const system = Localize.getMeasurementSystem()
    expect(['metric', 'us', 'uk']).toContain(system)
    expect(Localize.usesMetricSystem()).toBe(system !== 'us')
  })

  it('getFirstDayOfWeek returns a weekday', () => {
    expect(WEEKDAYS).toContain(Localize.getFirstDayOfWeek())
  })

  it('getTextDirection returns ltr or rtl', () => {
    expect(['ltr', 'rtl']).toContain(Localize.getTextDirection())
  })

  it('uses24HourClock returns a boolean', () => {
    expect(typeof Localize.uses24HourClock()).toBe('boolean')
  })
})

describe('getTimeZone', () => {
  it('returns an IANA name', () => {
    expect(Localize.getTimeZone()).toMatch(/^[A-Za-z_]+(\/[A-Za-z0-9_+-]+)*$|^UTC$|^GMT/)
  })

  it('matches the zone Intl reports', () => {
    expect(Localize.getTimeZone()).toBe(new Intl.DateTimeFormat().resolvedOptions().timeZone)
  })
})

describe('findBestLanguageTag', () => {
  it("finds the user's first language", () => {
    const first = Localize.getLocales()[0]!
    expect(Localize.findBestLanguageTag(['xx', first.languageTag])).toEqual({
      languageTag: first.languageTag,
      isRTL: first.isRTL,
    })
  })

  it('falls back to the bare language code', () => {
    const first = Localize.getLocales()[0]!
    expect(Localize.findBestLanguageTag([first.languageCode])?.languageTag).toBe(first.languageCode)
  })

  it('returns undefined when nothing matches', () => {
    expect(Localize.findBestLanguageTag(['xx', 'yy-ZZ'])).toBeUndefined()
  })
})
