import { expect, it } from 'nitro-ui-harness'
import { getAppLanguage, setAppLanguage } from 'nitro-ui-localize'

it('cannot set the app language on iOS', async () => {
  expect(getAppLanguage()).toBeUndefined()
  await expect(setAppLanguage('de')).rejects.toThrow()
})
