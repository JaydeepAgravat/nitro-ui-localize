import { describe, expect, it, render, waitFor } from 'nitro-ui-harness'
import { Text } from 'nitro-ui-renderer'
import { addChangeListener, getCountry, useLocalize } from 'nitro-ui-localize'

describe('addChangeListener', () => {
  it('returns a subscription that can be removed twice', () => {
    const subscription = addChangeListener(() => {})
    expect(typeof subscription.remove).toBe('function')
    subscription.remove()
    subscription.remove()
  })

  it('supports several listeners at once', () => {
    const first = addChangeListener(() => {})
    const second = addChangeListener(() => {})
    first.remove()
    second.remove()
  })
})

describe('useLocalize', () => {
  it('renders the current values', async () => {
    let seen: string | undefined
    let version: number | undefined
    function Country() {
      const localize = useLocalize()
      seen = localize.getCountry()
      version = localize.version
      return <Text>{seen}</Text>
    }
    await render(<Country />)
    await waitFor(() => expect(seen).toBe(getCountry()))
    expect(typeof version).toBe('number')
  })
})
