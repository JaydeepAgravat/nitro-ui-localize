// Changes Android device settings for the harness tests in __tests__/settings.android.harness.ts.
// `nitro-ui test` starts it through `harness.servers` in app.json and forwards its port to the device.
// It only runs the fixed adb commands below.

const port = Number(process.env.PORT ?? 9878)
const appId = process.env.APP_ID ?? 'com.example.localizeexample'

async function run(args: string[]) {
  const process = Bun.spawn(['adb', ...args], { stdout: 'pipe', stderr: 'pipe' })
  const [out, err, code] = await Promise.all([
    new Response(process.stdout).text(),
    new Response(process.stderr).text(),
    process.exited,
  ])
  if (code !== 0) throw new Error(`adb ${args.join(' ')} failed: ${err || out}`)
  return out.trim()
}

// The serial comes from ANDROID_SERIAL, or from the only connected device.
async function serial() {
  if (process.env.ANDROID_SERIAL) return process.env.ANDROID_SERIAL
  const devices = (await run(['devices'])).split('\n').slice(1).filter((line) => line.endsWith('\tdevice'))
  if (devices.length !== 1) throw new Error('Set ANDROID_SERIAL: more or fewer than one device is connected.')
  return devices[0]!.split('\t')[0]!
}

async function shell(...args: string[]) {
  return run(['-s', await serial(), 'shell', ...args])
}

const TAG = /^[A-Za-z0-9-]+(,[A-Za-z0-9-]+)*$/
const ZONE = /^[A-Za-z_]+(\/[A-Za-z0-9_+-]+)*$/

// The device's own values, saved before the first change and restored by /reset, on SIGTERM,
// and on the next start if a run was killed before it could reset.
const stateFile = new URL('./.device-state.json', import.meta.url)
type DeviceState = { zone: string; autoZone: string; clock: string }
let saved: DeviceState | undefined

async function save() {
  if (saved) return
  saved = {
    zone: await shell('getprop', 'persist.sys.timezone'),
    autoZone: await shell('settings', 'get', 'global', 'auto_time_zone'),
    clock: await shell('settings', 'get', 'system', 'time_12_24'),
  }
  await Bun.write(stateFile, JSON.stringify(saved))
}

async function restore(state: DeviceState) {
  if (state.clock === 'null') await shell('settings', 'delete', 'system', 'time_12_24')
  else await shell('settings', 'put', 'system', 'time_12_24', state.clock)
  await shell('cmd', 'alarm', 'set-timezone', state.zone)
  if (state.autoZone !== 'null') await shell('settings', 'put', 'global', 'auto_time_zone', state.autoZone)
  // `cmd locale` needs Android 13.
  if (Number(await shell('getprop', 'ro.build.version.sdk')) >= 33) {
    await shell('cmd', 'locale', 'set-app-locales', appId, '--locales', '""')
  }
}

async function reset() {
  const file = Bun.file(stateFile)
  const state = saved ?? ((await file.exists()) ? ((await file.json()) as DeviceState) : undefined)
  if (state) await restore(state)
  saved = undefined
  if (await file.exists()) await file.delete()
  return 'reset'
}

const routes: Record<string, (params: URLSearchParams) => Promise<string>> = {
  async '/android/sdk'() {
    return shell('getprop', 'ro.build.version.sdk')
  },
  async '/android/24h'(params) {
    const value = params.get('value')
    if (value !== '12' && value !== '24' && value !== 'locale') throw new Error('value must be 12, 24 or locale')
    await save()
    // "locale" is Settings > Date & time > "Use locale default": the setting is removed.
    if (value === 'locale') return shell('settings', 'delete', 'system', 'time_12_24')
    return shell('settings', 'put', 'system', 'time_12_24', value)
  },
  async '/android/app-locales'(params) {
    const tags = params.get('tags') ?? ''
    if (tags !== '' && !TAG.test(tags)) throw new Error('bad tags')
    await save()
    return shell('cmd', 'locale', 'set-app-locales', appId, '--locales', tags === '' ? '""' : tags)
  },
  async '/android/timezone'(params) {
    const id = params.get('id') ?? ''
    if (!ZONE.test(id)) throw new Error('bad zone')
    await save()
    await shell('settings', 'put', 'global', 'auto_time_zone', '0')
    return shell('cmd', 'alarm', 'set-timezone', id)
  },
  // What the build used for android:supportsRtl (see android/app/build.gradle.kts).
  async '/android/supports-rtl'() {
    return process.env.LOCALIZE_SUPPORTS_RTL === 'false' ? 'false' : 'true'
  },
  '/reset': reset,
}

// A run that was killed left the device changed: put it back before anything else.
if (await Bun.file(stateFile).exists()) await reset().catch((error) => console.error(error))

process.on('SIGTERM', () => {
  reset().finally(() => process.exit(0))
})

Bun.serve({
  port,
  hostname: '127.0.0.1',
  async fetch(request) {
    const url = new URL(request.url)
    const route = routes[url.pathname]
    if (!route) return new Response('not found', { status: 404 })
    try {
      return new Response(await route(url.searchParams))
    } catch (error) {
      return new Response(String(error), { status: 500 })
    }
  },
})
