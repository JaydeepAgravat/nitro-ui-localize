# nitro-ui-localize

The user's languages, region, currencies, time zone, 12/24h clock, units and first weekday for [NitroUI](https://nitro-ui.com) apps, read from the operating system, plus a listener for when they change.

Function names follow [`react-native-localize`](https://github.com/zoontek/react-native-localize), so an i18next or Lingui setup moves over by changing the import.

> **Status: 0.x.** Tested on NitroUI 0.3.0 with an iOS 26.5 simulator and Android 15 and 17 emulators.

## Install

```sh
bun add nitro-ui-localize
```

`bun install` runs `nitro-ui prepare`, which links the module. Rebuild the app.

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

## API

All getters are synchronous.

| Function | Returns | Example |
|---|---|---|
| `getLocales()` | The user's preferred languages, most preferred first | `[{ languageTag: 'hi-IN', languageCode: 'hi', countryCode: 'IN', isRTL: false }, …]` |
| `getCountry()` | Device region | `'IN'` |
| `getCurrencies()` | Currencies of the region and preferred languages | `['INR', 'USD']` |
| `getCalendar()` | Calendar | `'gregorian'`, `'buddhist'` |
| `getNumberFormatSettings()` | Separators | `{ decimalSeparator: '.', groupingSeparator: ',' }` |
| `getTemperatureUnit()` | Follows the user's temperature preference | `'celsius'` |
| `getMeasurementSystem()` | | `'metric'`, `'us'`, `'uk'` |
| `usesMetricSystem()` | `getMeasurementSystem() !== 'us'` | `true` |
| `getFirstDayOfWeek()` | Follows the user's first-day preference | `'monday'` |
| `getTimeZone()` | IANA time zone | `'Asia/Kolkata'` |
| `getTextDirection()` | Direction the app's UI is laid out in | `'ltr'` |
| `uses24HourClock()` | Follows the user's 24-hour switch | `true` |
| `usesAutoDateAndTime()` | Android only, `undefined` on iOS | `true` |
| `usesAutoTimeZone()` | Android only, `undefined` on iOS | `true` |
| `findBestLanguageTag(tags)` | First of your tags that matches the user's languages, in the user's order | `{ languageTag: 'hi', isRTL: false }` |
| `openAppLanguageSettings()` | Opens the system page for this app's language | `Promise<void>` |
| `addChangeListener(fn)` | Calls `fn` when any setting above changes | `{ remove() }` |
| `useLocalize()` | The API, re-rendering on change | |

`getTextDirection()` is the direction your app's UI uses. It can differ from `getLocales()[0].isRTL`, for example when the app does not declare RTL support.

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
| Time zone changed while running | ⚠️ zone name updates, but `Date` keeps the old offset until relaunch | ✅ change event with the new zone |

`Intl.PluralRules`, `RelativeTimeFormat`, `ListFormat` and `DisplayNames` are also missing on both platforms, so i18next plurals need a polyfill such as `@formatjs/intl-pluralrules`.

## Platform support

| | iOS | Android |
|---|---|---|
| Getters | ✅ tested on iOS 26.5 | ✅ tested on API 35 and 37 |
| 24-hour, temperature, first weekday preferences | ✅ (Settings > Language & Region) | ✅ (24-hour switch; `-u-mu-`, `-u-fw-` regional preferences) |
| `usesAutoDateAndTime`, `usesAutoTimeZone` | `undefined` | ✅ |
| `openAppLanguageSettings` | Opens the app's Settings page | ✅ (rejects before Android 13) |
| Change listener | ✅ region and unit changes while running. Changing the language restarts an iOS app | ✅ time zone, 24h, language, per-app language |

Minimum iOS 16. Not yet tested: physical devices, iOS 16–18, Android 8–14 and 16.

## Per-app language

Both platforms only offer a per-app language when the app declares its languages:

- **iOS:** list them in `CFBundleLocalizations` in `Info.plist` (two or more).
- **Android 13+:** add `res/xml/locales_config.xml` and `android:localeConfig="@xml/locales_config"` on `<application>`.

## What this library does not do

| Not doing | Use instead |
|---|---|
| Translate strings, plurals | i18next, Lingui, FormatJS |
| Format dates, numbers, currencies | `Intl` |
| RTL layout (`start`/`end`, mirroring) | NitroUI core ([#879](https://github.com/margelo/nitro-ui/issues/879)) |
| Save the chosen language | `nitro-mmkv` |
| Change the app language from code | Not yet. `openAppLanguageSettings()` sends the user to the system page |

## Coming from react-native-localize

Same names and return shapes for `getLocales`, `getCountry`, `getCurrencies`, `getCalendar`, `getNumberFormatSettings`, `getTemperatureUnit`, `getTimeZone`, `uses24HourClock`, `usesMetricSystem`, `usesAutoDateAndTime`, `usesAutoTimeZone`, `findBestLanguageTag` and `openAppLanguageSettings`. New here: `getMeasurementSystem`, `getFirstDayOfWeek`, `getTextDirection`, `addChangeListener`, and a `useLocalize()` that re-renders on change.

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

The example app shows every value and re-renders when a setting changes. It installs the package with `file:`, which copies it, so run `bun install --force` in `example/` after changing the package.

## Credits

The API and the language-matching order come from [react-native-localize](https://github.com/zoontek/react-native-localize) by Mathieu Acthernoene (MIT). The package layout follows [nitro-ui-haptics](https://github.com/DewXIT/nitro-ui-haptics).

## License

MIT
