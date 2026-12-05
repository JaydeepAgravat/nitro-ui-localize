<img src="https://jaydeepagravat.github.io/nitro-ui-localize/icon.svg" alt="" width="72" height="72" />

# nitro-ui-localize

The user's languages, region, currencies, time zone, 12/24h clock, units and first weekday for [NitroUI](https://nitro-ui.com) apps, read from the operating system, plus a listener for when they change.

**Docs: https://jaydeepagravat.github.io/nitro-ui-localize/**

Function names follow [`react-native-localize`](https://github.com/zoontek/react-native-localize), so an i18next or Lingui setup moves over by changing the import.

> **Status: 0.x.** Tested on NitroUI 0.3.0 with iOS 26.5 simulators (iPhone, iPad) and Android 10, 11, 15 and 17 emulators. Not yet on physical devices.

## Install

```sh
bun add nitro-ui-localize
```

`bun install` runs `nitro-ui prepare`, which links the module. Rebuild the app.

NitroUI links only the app's own `dependencies`. If your library wraps nitro-ui-localize, the app must list nitro-ui-localize in its `dependencies` too.

## Usage

```ts
import i18next from 'i18next'
import { addChangeListener, findBestLanguageTag } from 'nitro-ui-localize'

const supported = ['en', 'hi', 'gu', 'de', 'ar']

function pickLanguage() {
  const best = findBestLanguageTag(supported)
  return best?.languageTag ?? 'en'
}

i18next.init({ lng: pickLanguage(), resources })
addChangeListener(() => i18next.changeLanguage(pickLanguage()))
```

In components, `useLocalize()` returns the same API and re-renders when a setting changes:

```tsx
import { useLocalize } from 'nitro-ui-localize'

function Price({ amount }: { amount: number }) {
  const { getCurrencies } = useLocalize()
  const currency = getCurrencies()[0]
  return <Text>{new Intl.NumberFormat(undefined, { style: 'currency', currency }).format(amount)}</Text>
}
```

## With i18next

NitroUI's Hermes has no `Intl.PluralRules`, which i18next needs for plurals. Load the FormatJS polyfill and the plural data for your languages before `i18next.init`:

```ts
import '@formatjs/intl-pluralrules/polyfill-force.js'
import '@formatjs/intl-pluralrules/locale-data/en.js'
import '@formatjs/intl-pluralrules/locale-data/ar.js'
import i18next from 'i18next'
import { findBestLanguageTag } from 'nitro-ui-localize'

await i18next.init({ lng: findBestLanguageTag(['en', 'ar'])?.languageTag ?? 'en', resources })
i18next.t('items', { count: 3 }) // Arabic "few" form
```

The example app's `__tests__/i18next.harness.ts` runs this recipe on both platforms, and fails once NitroUI ships `Intl.PluralRules`.

## API

All getters are synchronous.

| Function | Returns | Example |
|---|---|---|
| `getLocales()` | The user's preferred languages in the user's order, also when your app has no native resources for the first one | `[{ languageTag: 'hi-IN', languageCode: 'hi', countryCode: 'IN', isRTL: false }, …]` |
| `getCountry()` | Device region. On Android, the region of the first language that has one | `'IN'` |
| `getCurrencies()` | Currencies of the region and preferred languages | `['INR', 'USD']` |
| `getCalendar()` | Calendar | `'gregorian'`, `'buddhist'` |
| `getNumberFormatSettings()` | Separators | `{ decimalSeparator: '.', groupingSeparator: ',' }` |
| `getTemperatureUnit()` | Follows the user's temperature preference | `'celsius'` |
| `getMeasurementSystem()` | | `'metric'`, `'us'`, `'uk'` |
| `usesMetricSystem()` | `getMeasurementSystem() !== 'us'` | `true` |
| `getFirstDayOfWeek()` | Follows the user's first-day preference | `'monday'` |
| `getTimeZone()` | IANA time zone | `'Asia/Kolkata'` |
| `getTextDirection()` | Direction the app's UI is laid out in | `'ltr'` |
| `uses24HourClock()` | Follows the user's 24-hour switch, or the first language when the switch follows the locale | `true` |
| `usesAutoDateAndTime()` | Android only, `undefined` on iOS | `true` |
| `usesAutoTimeZone()` | Android only, `undefined` on iOS | `true` |
| `findBestLanguageTag(tags)` | First of your tags that matches the user's languages, in the user's order | `{ languageTag: 'hi', isRTL: false }` |
| `openAppLanguageSettings()` | Opens the system page for this app's language | `Promise<void>` |
| `getAppLanguage()` | The language set for this app only, `undefined` when it follows the system. Android 13+ | `'de-DE'` |
| `setAppLanguage(tag)` | Sets this app's language, `undefined` to follow the system. Android 13+, rejects elsewhere | `Promise<void>` |
| `addChangeListener(fn)` | Calls `fn` when any setting above changes | `{ remove() }` |
| `useLocalize()` | The API, re-rendering on change | |

`getTextDirection()` is the direction your app's UI is laid out in. On Android, views mirror only when the manifest has `android:supportsRtl="true"` on `<application>`. Without it this returns `'ltr'` even for Arabic, while `getLocales()[0].isRTL` is still `true`.

## Why not just `Intl`?

NitroUI's Hermes build ships `Intl`, and you should keep using it to **format** dates, numbers and currencies. It can't tell you the user's **settings**. Measured on an iOS 26.5 **simulator** and an Android 15 emulator with NitroUI 0.3.0. The iOS rows are not yet confirmed on a physical iPhone:

| Need | `Intl` | nitro-ui-localize |
|---|---|---|
| The user's language when your translations live in JS | ❌ on iOS, `Intl` only reports languages the app bundle declares: a French user of an English-only bundle gets `en-US` | ✅ `fr-US` |
| Ordered list of preferred languages | ❌ no `navigator.languages`, one locale only | ✅ |
| User turned on 24-hour time | ❌ still `h12` / `8 PM` | ✅ `true` |
| Temperature unit, first weekday preferences | ❌ no `Intl.Locale`, no week info | ✅ |
| Text direction of the app | ❌ | ✅ |
| Know when a setting changes | ❌ | ✅ `addChangeListener` |
| Know that the time zone changed while running | ❌ no event, you would have to poll | ✅ change event with the new zone |
| The user's first language on Android when your app has no native resources for it | ❌ `Intl`'s default follows the app's packaged resources: a user with Welsh, then German gets `de-DE` (measured on an Android 15 emulator) | ✅ `cy-GB` |

`Intl.PluralRules`, `RelativeTimeFormat`, `ListFormat` and `DisplayNames` are also missing on both platforms, so i18next plurals need a polyfill such as `@formatjs/intl-pluralrules`.

## Platform support

| | iOS | Android |
|---|---|---|
| Getters | ✅ tested on iOS 26.5 (iPhone, iPad) | ✅ tested on API 29, 30, 35 and 37 |
| 24-hour, temperature, first weekday preferences | ✅ (Settings > Language & Region) | ✅ (24-hour switch; `-u-mu-`, `-u-fw-`, `-u-ms-` regional preferences) |
| `usesAutoDateAndTime`, `usesAutoTimeZone` | `undefined` | ✅ |
| `openAppLanguageSettings` | Opens the app's Settings page | ✅ (rejects before Android 13) |
| `setAppLanguage`, `getAppLanguage` | Rejects, `undefined` | ✅ Android 13+, live. Rejects before 13 |
| Change listener | ✅ checked by hand on the simulator: Settings > Temperature changed while the app ran. Changing the language restarts an iOS app | ✅ time zone, 24h, per-app language, tested automatically |

Minimum iOS 16, Android 8. Not yet tested: physical devices, the language order on Android 8 to 12 (the per-app tests need Android 13), iOS 16 to 18, Android 8, 9, 12 to 14 and 16.

### Tested versions

| nitro-ui-localize | NitroUI | nitro-core | iOS (simulator) | Android (emulator) | Date |
|---|---|---|---|---|---|
| 0.3.2 | 0.3.0 | 1.0.0-alpha.nightly.137 | 26.5 (iPhone, iPad) | 10, 11, 15 (phone, tablet), 17 | 2026-12-05 |
| 0.3.0 | 0.3.0 | 1.0.0-alpha.nightly.137 | 26.5 | 11, 15, 17 | 2026-12-04 |
| 0.2.0 | 0.3.0 | 1.0.0-alpha.nightly.137 | 26.5 | 11, 15, 17 | 2026-12-03 |
| 0.1.0 | 0.3.0 | 1.0.0-alpha.nightly.137 | 26.5 | 15, 17 | 2026-12-02 |

## Per-app language

Both platforms only offer a per-app language when the app declares its languages:

- **iOS:** list them in `CFBundleLocalizations` in `Info.plist` (two or more).
- **Android 13+:** add `res/xml/locales_config.xml` and `android:localeConfig="@xml/locales_config"` on `<application>`.

To offer an in-app language picker:

```ts
import { getAppLanguage, openAppLanguageSettings, setAppLanguage } from 'nitro-ui-localize'

async function chooseLanguage(tag: string | undefined) {
  try {
    await setAppLanguage(tag) // Android 13+: live, the system's per-app page shows the same value
  } catch {
    await openAppLanguageSettings() // iOS and older Android: the user picks it in system settings
  }
}
```

On Android the change event for a language change comes from the Activity being recreated. If your app declares `android:configChanges` with `locale` or `layoutDirection`, the Activity is not recreated and no event fires: read the values again yourself after `setAppLanguage` resolves.

`setAppLanguage` works without `localeConfig` (tested on Android 15 and 17), but the system page only lists the app when it has one. iOS has no API to set an app's language, so it always rejects. Keep your own choice in JS too (for example with `nitro-mmkv`) if you also need it on those platforms.

### RTL on Android

Add `android:supportsRtl="true"` to `<application>` in `android/app/src/main/AndroidManifest.xml` if your app supports right-to-left languages. NitroUI's app template does not set it. Without it Android lays the app out left to right, and `getTextDirection()` says `'ltr'`.

## What this library does not do

| Not doing | Use instead |
|---|---|
| Translate strings, plurals | i18next, Lingui, FormatJS |
| Format dates, numbers, currencies | `Intl` |
| RTL layout (`start`/`end`, mirroring) | NitroUI core ([#879](https://github.com/margelo/nitro-ui/issues/879)) |
| Save the chosen language | `nitro-mmkv` |
| Change the app language from code on iOS or Android 12 and earlier | No OS API. `openAppLanguageSettings()` sends the user to the system page |

## Coming from react-native-localize

Same names and return shapes for `getLocales`, `getCountry`, `getCurrencies`, `getCalendar`, `getNumberFormatSettings`, `getTemperatureUnit`, `getTimeZone`, `uses24HourClock`, `usesMetricSystem`, `usesAutoDateAndTime`, `usesAutoTimeZone`, `findBestLanguageTag` and `openAppLanguageSettings`. New here: `getMeasurementSystem`, `getFirstDayOfWeek`, `getTextDirection`, `getAppLanguage`, `setAppLanguage`, `addChangeListener`, and a `useLocalize()` that re-renders on change.

Where the behavior differs:

| | nitro-ui-localize | react-native-localize |
|---|---|---|
| Android, app without native resources for the user's first language | `getCountry()`, separators and units follow the user's first language, like `getLocales()` | `getCountry()`, separators and temperature unit follow the language Android matched to the app's resources. `getLocales()` and currencies keep the user's order |
| `getLocales()` when the OS reports none | One entry, `en` with the device region | Can be empty on iOS |
| `getCalendar()` on Android | The region's calendar or the user's choice, for example `'buddhist'` | Always `'gregorian'` |
| `usesMetricSystem()` on Android | ICU's data for the region (also `-u-rg-`), or the `-u-ms-` preference, and `getMeasurementSystem()` tells `'uk'` apart | A list of three regions |
| `uses24HourClock()` on Android when the 24-hour switch follows the locale | The user's first language | The language Android matched to the app's resources |
| `getCountry()` on Android when the first language has no region (for example after `setAppLanguage('de')`) | The region of the next language that has one | `'US'` |
| `usesAutoDateAndTime()`, `usesAutoTimeZone()` when the setting does not exist | `undefined` | `false` |
| `openAppLanguageSettings()` on iOS | Opens the app's Settings page | Rejects |
| `openAppLanguageSettings()` on Android with no Activity | Opens from the app context, or rejects | Resolves without opening anything |
| `getCountry()` on Xiaomi (MIUI) | The locale's region | The MIUI region setting |
| Latin America (`419`) | `es-UN` on iOS, `es-419` on Android | `es-UN` on both |
| `getTemperatureUnit()` on the iOS simulator | Follows Settings > Temperature | The region's default |

## Development

```sh
bun install
bun run typecheck   # generates the Nitro bindings, then runs tsc
bun run test        # unit tests for findBestLanguageTag

cd example
bun install
bun run start       # then press i or a
bun run test:ios    # harness tests inside the app on a simulator
bun run test:android
```

On Android, `__tests__/settings.android.harness.tsx` changes real device settings (24-hour clock, time zone, per-app languages) through `adb`, via the host server in `example/test-server/settings.ts`, and resets them afterwards. With several devices connected, set `ANDROID_SERIAL` to the one passed to `--device`. The example builds with `android:supportsRtl="true"`. `LOCALIZE_SUPPORTS_RTL=false bun run test:android` builds it without, as in NitroUI's template, and the RTL tests expect `'ltr'`. iOS settings are checked by hand.

The example app shows every value and re-renders when a setting changes. It installs the package with `file:`, which copies it, so run `bun install --force` in `example/` after changing the package.

## Credits

The API and the language-matching order come from [react-native-localize](https://github.com/zoontek/react-native-localize) by Mathieu Acthernoene (MIT). The package layout follows [nitro-ui-haptics](https://github.com/DewXIT/nitro-ui-haptics).

## License

MIT
