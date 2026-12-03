import { afterAll, beforeAll, expect, it, waitFor } from 'nitro-ui-harness'
import { addChangeListener, uses24HourClock } from 'nitro-ui-localize'
import { setting, WAIT } from './settingsServer'

// Runs after reload1 (the harness runs files in path order), in a fresh JS runtime.
beforeAll(async () => {
  await setting('/reset')
})

afterAll(async () => {
  await setting('/reset')
})

it('calls the new runtime listener after a reload', async () => {
  let events = 0
  const subscription = addChangeListener(() => {
    events++
  })
  const before = uses24HourClock()
  await setting('/android/24h', { value: before ? '12' : '24' })
  await waitFor(() => expect(events).toBeGreaterThan(0), WAIT)
  subscription.remove()
}, 15_000)
