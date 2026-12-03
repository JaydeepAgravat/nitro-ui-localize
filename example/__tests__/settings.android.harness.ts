import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, waitFor } from 'nitro-ui-harness'
import * as Localize from 'nitro-ui-localize'
import { setting } from './settingsServer'

// These tests change real device settings through adb on the host, then wait for the change event.
let events = 0
let subscription: Localize.LocalizeSubscription | undefined

beforeEach(() => {
  events = 0
  subscription = Localize.addChangeListener(() => {
    events++
  })
})

afterEach(() => {
  subscription?.remove()
})

afterAll(async () => {
  await setting('/reset')
})

const OPTIONS = { timeout: 10_000, interval: 100 }

describe('24-hour setting', () => {
  it('fires a change event and flips uses24HourClock', async () => {
    const before = Localize.uses24HourClock()
    await setting('/android/24h', { value: before ? '12' : '24' })
    await waitFor(() => expect(Localize.uses24HourClock()).toBe(!before), OPTIONS)
    await waitFor(() => expect(events).toBeGreaterThan(0), OPTIONS)
  }, 15_000)
})

describe('time zone', () => {
  it('fires a change event with the new zone', async () => {
    const target = Localize.getTimeZone() === 'Europe/Paris' ? 'Asia/Tokyo' : 'Europe/Paris'
    await setting('/android/timezone', { id: target })
    await waitFor(() => expect(Localize.getTimeZone()).toBe(target), OPTIONS)
    await waitFor(() => expect(events).toBeGreaterThan(0), OPTIONS)
  }, 15_000)
})

describe('per-app languages', () => {
  // `cmd locale set-app-locales` needs Android 13.
  let supported = false
  beforeAll(async () => {
    supported = Number(await setting('/android/sdk')) >= 33
  })

  it('reports an Arabic app language as RTL', async () => {
    if (!supported) return
    await setting('/android/app-locales', { tags: 'ar-EG' })
    await waitFor(() => expect(Localize.getLocales()[0]?.languageTag).toBe('ar-EG'), OPTIONS)
    expect(Localize.getLocales()[0]?.isRTL).toBe(true)
    expect(Localize.getFirstDayOfWeek()).toBe('saturday')
    expect(Localize.getCurrencies()[0]).toBe('EGP')
    await waitFor(() => expect(events).toBeGreaterThan(0), OPTIONS)
  }, 15_000)

  it('reads -u-mu- and -u-fw- regional preferences', async () => {
    if (!supported) return
    await setting('/android/app-locales', { tags: 'en-US-u-mu-celsius-fw-mon' })
    await waitFor(() => expect(Localize.getFirstDayOfWeek()).toBe('monday'), OPTIONS)
    expect(Localize.getTemperatureUnit()).toBe('celsius')
  }, 15_000)

  it('keeps the order of several languages', async () => {
    if (!supported) return
    await setting('/android/app-locales', { tags: 'en-IN,hi-IN,gu-IN' })
    await waitFor(
      () => expect(Localize.getLocales().map((locale) => locale.languageTag).slice(0, 3)).toEqual(['en-IN', 'hi-IN', 'gu-IN']),
      OPTIONS,
    )
    expect(Localize.findBestLanguageTag(['gu', 'hi'])?.languageTag).toBe('hi')
  }, 15_000)
})
