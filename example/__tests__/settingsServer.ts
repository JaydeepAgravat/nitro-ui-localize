// The host server in test-server/settings.ts. Android only.
const BASE = 'http://127.0.0.1:9878'

export async function setting(path: string, params: Record<string, string> = {}) {
  const query = new URLSearchParams(params).toString()
  const response = await fetch(`${BASE}${path}${query ? `?${query}` : ''}`)
  const text = await response.text()
  if (!response.ok) throw new Error(`${path}: ${text}`)
  return text
}

/** The device's Android API level. */
export async function sdk() {
  return Number(await setting('/android/sdk'))
}

/** Whether the app was built with android:supportsRtl="true". */
export async function supportsRtl() {
  return (await setting('/android/supports-rtl')) === 'true'
}

export const WAIT = { timeout: 10_000, interval: 100 }
