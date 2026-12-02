import { expect, it } from 'nitro-ui-harness'
import { usesAutoDateAndTime, usesAutoTimeZone } from 'nitro-ui-localize'

it('reads the automatic date and time settings on Android', () => {
  for (const value of [usesAutoDateAndTime(), usesAutoTimeZone()]) {
    expect(value === undefined || typeof value === 'boolean').toBe(true)
  }
})
