import { expect, it } from 'nitro-ui-harness'
import { usesAutoDateAndTime, usesAutoTimeZone } from 'nitro-ui-localize'

it('has no automatic date and time settings on iOS', () => {
  expect(usesAutoDateAndTime()).toBeUndefined()
  expect(usesAutoTimeZone()).toBeUndefined()
})
