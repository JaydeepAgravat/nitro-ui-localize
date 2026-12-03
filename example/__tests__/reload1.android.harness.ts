import { expect, it } from 'nitro-ui-harness'
import { addChangeListener } from 'nitro-ui-localize'

// Leaks a listener on purpose. The harness reloads the JavaScript runtime after this file,
// so reload2 checks that a setting change afterwards neither crashes nor skips the new listener.
it('adds a listener and never removes it', () => {
  const subscription = addChangeListener(() => {})
  expect(typeof subscription.remove).toBe('function')
})
