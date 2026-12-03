import { afterAll, beforeAll, describe, expect, it, waitFor } from 'nitro-ui-harness'
import { addChangeListener, getAppLanguage, getLocales, setAppLanguage } from 'nitro-ui-localize'
import { setting } from './settingsServer'

const OPTIONS = { timeout: 10_000, interval: 100 }
let supported = false

beforeAll(async () => {
  supported = Number(await setting('/android/sdk')) >= 33
})

afterAll(async () => {
  await setting('/reset')
})

describe('Android 13+', () => {
  it('follows the system at start', () => {
    if (!supported) return
    expect(getAppLanguage()).toBeUndefined()
  })

  it('sets the app language, fires a change event and resets', async () => {
    if (!supported) return
    let events = 0
    const subscription = addChangeListener(() => {
      events++
    })
    await setAppLanguage('de-DE')
    await waitFor(() => expect(getLocales()[0]?.languageTag).toBe('de-DE'), OPTIONS)
    expect(getAppLanguage()).toBe('de-DE')
    await waitFor(() => expect(events).toBeGreaterThan(0), OPTIONS)

    await setAppLanguage(undefined)
    await waitFor(() => expect(getAppLanguage()).toBeUndefined(), OPTIONS)
    subscription.remove()
  }, 20_000)

  it('rejects a tag that is not BCP 47', async () => {
    if (!supported) return
    await expect(setAppLanguage('not a tag!')).rejects.toThrow()
  })
})

describe('Android 12 and earlier', () => {
  it('rejects and reports no app language', async () => {
    if (supported) return
    expect(getAppLanguage()).toBeUndefined()
    await expect(setAppLanguage('de-DE')).rejects.toThrow()
  })
})
