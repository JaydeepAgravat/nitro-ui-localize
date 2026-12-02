import { describe, expect, test } from 'bun:test'
import { findBestLanguageTagIn, type MatchableLocale } from './findBestLanguageTag'

const locale = (languageTag: string, isRTL = false): MatchableLocale => {
  const [languageCode, a, b] = languageTag.split('-')
  const scriptCode = a && a.length === 4 ? a : undefined
  const countryCode = (scriptCode ? b : a) ?? 'US'
  return { languageTag, languageCode: languageCode!, scriptCode, countryCode, isRTL }
}

describe('findBestLanguageTagIn', () => {
  test('exact tag wins', () => {
    expect(findBestLanguageTagIn(['en', 'fr-FR'], [locale('fr-FR')])).toEqual({ languageTag: 'fr-FR', isRTL: false })
  })

  test('falls back to the bare language', () => {
    expect(findBestLanguageTagIn(['en', 'fr'], [locale('fr-CA')])).toEqual({ languageTag: 'fr', isRTL: false })
  })

  test('follows the user order, not the app order', () => {
    expect(findBestLanguageTagIn(['en', 'hi'], [locale('hi-IN'), locale('en-IN')])?.languageTag).toBe('hi')
  })

  test('matches language-script', () => {
    expect(findBestLanguageTagIn(['zh-Hans', 'zh-Hant'], [locale('zh-Hant-HK')])?.languageTag).toBe('zh-Hant')
  })

  test('is case-insensitive and returns the app spelling', () => {
    expect(findBestLanguageTagIn(['EN-us'], [locale('en-US')])?.languageTag).toBe('EN-us')
  })

  test('carries isRTL from the matched locale', () => {
    expect(findBestLanguageTagIn(['ar', 'en'], [locale('ar-EG', true)])).toEqual({ languageTag: 'ar', isRTL: true })
  })

  test('returns undefined when nothing matches', () => {
    expect(findBestLanguageTagIn(['de'], [locale('en-US')])).toBeUndefined()
  })
})
