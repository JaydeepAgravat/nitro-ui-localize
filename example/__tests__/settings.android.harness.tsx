import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, render, waitFor } from 'nitro-ui-harness'
import { Text } from 'nitro-ui-renderer'
import * as Localize from 'nitro-ui-localize'
import { sdk, setting, supportsRtl, WAIT } from './settingsServer'

// These tests change real device settings through adb on the host, then wait for the change event.
// `cmd locale set-app-locales` needs Android 13. On older versions those tests log "skipped" and
// return, because the harness cannot skip at run time (no top-level await in the test bundle).
let perAppLocales = false
let rtlBuild = true

let events = 0
let eventTags: (string | undefined)[] = []
let subscription: Localize.LocalizeSubscription | undefined
let startTag: string | undefined

beforeAll(async () => {
  perAppLocales = (await sdk()) >= 33
  rtlBuild = await supportsRtl()
  await setting('/reset')
  startTag = Localize.getLocales()[0]?.languageTag
})

beforeEach(() => {
  events = 0
  eventTags = []
  subscription = Localize.addChangeListener(() => {
    events++
    eventTags.push(Localize.getLocales()[0]?.languageTag)
  })
})

afterEach(() => {
  subscription?.remove()
})

afterAll(async () => {
  await setting('/reset')
  // Resetting the app language recreates the Activity. Let that finish before the next file.
  await waitFor(() => expect(Localize.getLocales()[0]?.languageTag).toBe(startTag), WAIT)
})

function skipBelow13() {
  if (!perAppLocales) console.log('skipped: needs Android 13')
  return !perAppLocales
}

describe('24-hour setting', () => {
  it('fires a change event, flips uses24HourClock and re-renders useLocalize', async () => {
    const before = Localize.uses24HourClock()
    const rendered: boolean[] = []
    function Clock() {
      const localize = Localize.useLocalize()
      rendered.push(localize.uses24HourClock())
      return <Text>{String(localize.version)}</Text>
    }
    await render(<Clock />)
    await setting('/android/24h', { value: before ? '12' : '24' })
    await waitFor(() => expect(Localize.uses24HourClock()).toBe(!before), WAIT)
    await waitFor(() => expect(events).toBeGreaterThan(0), WAIT)
    await waitFor(() => expect(rendered.at(-1)).toBe(!before), WAIT)
  }, 15_000)
})

describe('time zone', () => {
  it('fires a change event with the new zone', async () => {
    const target = Localize.getTimeZone() === 'Europe/Paris' ? 'Asia/Tokyo' : 'Europe/Paris'
    await setting('/android/timezone', { id: target })
    await waitFor(() => expect(Localize.getTimeZone()).toBe(target), WAIT)
    await waitFor(() => expect(events).toBeGreaterThan(0), WAIT)
  }, 15_000)
})

describe('per-app languages', () => {
  it('reports an Arabic app language as RTL', async () => {
    if (skipBelow13()) return
    await setting('/android/app-locales', { tags: 'ar-EG' })
    await waitFor(() => expect(Localize.getLocales()[0]?.languageTag).toBe('ar-EG'), WAIT)
    expect(Localize.getLocales()[0]?.isRTL).toBe(true)
    expect(Localize.getFirstDayOfWeek()).toBe('saturday')
    expect(Localize.getCurrencies()[0]).toBe('EGP')
    await waitFor(() => expect(events).toBeGreaterThan(0), WAIT)
    // Views mirror only with android:supportsRtl="true", and getTextDirection() must say what they do.
    await waitFor(() => expect(Localize.getTextDirection()).toBe(rtlBuild ? 'rtl' : 'ltr'), WAIT)
  }, 15_000)

  it('reads -u-mu- and -u-fw- regional preferences', async () => {
    if (skipBelow13()) return
    await setting('/android/app-locales', { tags: 'en-US-u-mu-celsius-fw-mon' })
    await waitFor(() => expect(Localize.getFirstDayOfWeek()).toBe('monday'), WAIT)
    expect(Localize.getTemperatureUnit()).toBe('celsius')
    // The direction comes from the Activity, which is recreated slightly later.
    await waitFor(() => expect(Localize.getTextDirection()).toBe('ltr'), WAIT)
  }, 15_000)

  it('keeps the order of several languages', async () => {
    if (skipBelow13()) return
    await setting('/android/app-locales', { tags: 'en-IN,hi-IN,gu-IN' })
    await waitFor(
      () => expect(Localize.getLocales().map((locale) => locale.languageTag).slice(0, 3)).toEqual(['en-IN', 'hi-IN', 'gu-IN']),
      WAIT,
    )
    expect(Localize.findBestLanguageTag(['gu', 'hi'])?.languageTag).toBe('hi')
  }, 15_000)

  // The example ships appcompat's translations, which include German and Arabic but not Welsh
  // (check with `aapt2 dump configurations` on the debug APK). Android moves the language that
  // matches the app's own resources to the front of its configuration; the user's order must win.
  it("keeps the user's order when the app has no resources for the first language", async () => {
    if (skipBelow13()) return
    await setting('/android/app-locales', { tags: 'cy-GB,de-DE' })
    await waitFor(
      () => expect(Localize.getLocales().map((locale) => locale.languageTag).slice(0, 2)).toEqual(['cy-GB', 'de-DE']),
      WAIT,
    )
    console.log(`Intl default locale: ${new Intl.DateTimeFormat().resolvedOptions().locale}`)
    expect(Localize.getCountry()).toBe('GB')
    expect(Localize.getCurrencies()[0]).toBe('GBP')
    // Germany would give ',' and 'metric'.
    expect(Localize.getNumberFormatSettings().decimalSeparator).toBe('.')
    expect(Localize.getMeasurementSystem()).toBe('uk')
    expect(Localize.findBestLanguageTag(['de', 'cy'])?.languageTag).toBe('cy')
    expect(Localize.getAppLanguage()).toBe('cy-GB')
    // An event for this change, not a late one from the previous test.
    await waitFor(() => expect(eventTags).toContain('cy-GB'), WAIT)
  }, 15_000)

  it('takes the text direction from the layout, not from the first language', async () => {
    if (skipBelow13()) return
    await setting('/android/app-locales', { tags: 'cy-GB,ar-EG' })
    await waitFor(
      () => expect(Localize.getLocales().map((locale) => locale.languageTag).slice(0, 2)).toEqual(['cy-GB', 'ar-EG']),
      WAIT,
    )
    expect(Localize.getLocales()[0]?.isRTL).toBe(false)
    // The app's resources resolve to Arabic, so the views mirror when the build allows it.
    await waitFor(() => expect(Localize.getTextDirection()).toBe(rtlBuild ? 'rtl' : 'ltr'), WAIT)
  }, 15_000)
})
