import { afterAll, beforeAll, describe, expect, it, waitFor } from 'nitro-ui-harness'
import { addChangeListener, getAppLanguage, getLocales, setAppLanguage } from 'nitro-ui-localize'
import { sdk, setting, WAIT } from './settingsServer'

// The harness cannot skip at run time (no top-level await in the test bundle), so a test for
// the other Android range logs "skipped" and returns.
let supported = false
let startTag: string | undefined

function skipUnless(condition: boolean) {
  if (!condition) console.log(`skipped: needs Android ${supported ? '12 or earlier' : '13 or later'}`)
  return !condition
}

beforeAll(async () => {
  supported = (await sdk()) >= 33
  await setting('/reset')
  startTag = getLocales()[0]?.languageTag
})

afterAll(async () => {
  await setting('/reset')
  await waitFor(() => expect(getLocales()[0]?.languageTag).toBe(startTag), WAIT)
})

describe('Android 13+', () => {
  it('follows the system at start', () => {
    if (skipUnless(supported)) return
    expect(getAppLanguage()).toBeUndefined()
  })

  it('sets the app language, fires a change event and resets', async () => {
    if (skipUnless(supported)) return
    let events = 0
    const subscription = addChangeListener(() => {
      events++
    })
    await setAppLanguage('de-DE')
    await waitFor(() => expect(getLocales()[0]?.languageTag).toBe('de-DE'), WAIT)
    expect(getAppLanguage()).toBe('de-DE')
    await waitFor(() => expect(events).toBeGreaterThan(0), WAIT)

    await setAppLanguage(undefined)
    expect(getAppLanguage()).toBeUndefined()
    // The Activity is recreated again. Wait until the system languages are back.
    await waitFor(() => expect(getLocales()[0]?.languageTag).toBe(startTag), WAIT)
    subscription.remove()
  }, 20_000)

  it('rejects a tag that is not BCP 47', async () => {
    if (skipUnless(supported)) return
    await expect(setAppLanguage('not a tag!')).rejects.toThrow()
    await expect(setAppLanguage('en-US-x!')).rejects.toThrow()
  })
})

describe('Android 12 and earlier', () => {
  it('rejects and reports no app language', async () => {
    if (skipUnless(!supported)) return
    expect(getAppLanguage()).toBeUndefined()
    await expect(setAppLanguage('de-DE')).rejects.toThrow()
  })
})
