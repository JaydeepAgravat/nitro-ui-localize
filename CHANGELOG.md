# Changelog

## 0.3.1 (2026-12-04)

- The npm page now links to the docs site, https://jaydeepagravat.github.io/nitro-ui-localize/, and the README shows the logo. No code changes.

## 0.3.0 (2026-12-04)

### Breaking (Android)

- `getTextDirection()` now returns `'ltr'` when the app does not set `android:supportsRtl="true"`. Before, it returned `'rtl'` for a right-to-left language although Android laid the app out left to right. Migration: add `android:supportsRtl="true"` to `<application>` if your app supports RTL. To ask whether the language itself is right-to-left, use `getLocales()[0].isRTL`.
- `getLocales()` now returns the languages in the user's order. Before, Android moved the language that best matched the app's packaged resources to the front, so a user with Welsh, then German could get German first. `getCountry()`, `getCurrencies()`, `getCalendar()`, `getNumberFormatSettings()`, `getTemperatureUnit()`, `getMeasurementSystem()` and `getFirstDayOfWeek()` now follow the user's first language too. A per-app language still comes first. Migration: nothing if you pick the language with `findBestLanguageTag(yourLanguages)`. If you used `getLocales()[0]` as "the language my native resources loaded", that is no longer what it means.

### Other

- README: a table of where the behavior differs from react-native-localize, an "RTL on Android" section, and the rule that NitroUI links only the app's own dependencies. A new "Why not just `Intl`?" row: on Android, `Intl`'s default locale follows the app's packaged resources, not the user's first language.
- 0.3.0-rc.0 was installed from npm into a new NitroUI 0.3.0 app (the plain template, without `supportsRtl`) and passed the same harness: 37 tests on Android 15, 25 on the iOS 26.5 simulator.
- Example app: builds with `android:supportsRtl="true"`, or without it when `LOCALIZE_SUPPORTS_RTL=false`. Tests for both fixes fail on 0.2.0 and pass now. Emulators: 37 tests run and pass on Android 15 (with and without `supportsRtl`) and 17, 29 on Android 11 (8 per-app language tests need Android 13 and log "skipped"). 25 pass on an iOS 26.5 simulator.

## 0.2.0 (2026-12-03)

- New: `setAppLanguage(tag)` and `getAppLanguage()` set and read this app's language on Android 13+, live, the same setting as the system's per-app language page. They reject and return `undefined` on iOS and older Android, where `openAppLanguageSettings()` stays the way.
- Fix (Android): a 12/24-hour change made outside the Settings app (for example by `adb` or a device policy) changed `uses24HourClock()` but fired no change event. The setting is now observed directly.
- Fix: change listeners now belong to their JS runtime. Before, a listener that was never removed stayed in a process-wide list after a JS reload.
- Fix: a change event now also fires when only the number separators, the currencies, or (Android) the automatic date and time switches change. Before, those changes were compared away.
- Fix: one listener that throws no longer stops the others. On iOS its error now reaches the JS error handler, as on Android, instead of being dropped.
- `useLocalize()` returns the same object until a setting changes.
- `setAppLanguage` rejects a tag that does not round-trip, such as `en-US-x!`, instead of silently setting `en-US`.
- README: an i18next recipe with the `Intl.PluralRules` polyfill, an in-app language picker example, and a table of tested versions. The claim that `Date` keeps the old offset after a time zone change is removed: it did not reproduce on NitroUI 0.3.0.
- Example app: harness tests that change real Android settings through `adb` (24-hour clock, time zone, per-app languages), a JS reload test, a `useLocalize` re-render test, and an i18next test. Emulators: 34 tests run and pass on Android 15 and 17, 29 on Android 11 (the per-app language tests need Android 13 and log "skipped"). 25 pass on an iOS 26.5 simulator. The iOS change event was checked by hand: Settings > Temperature changed while the app ran in the background.

## 0.1.1 (2026-12-03, not published separately, included in 0.2.0)

- Corrects a wrong claim in 0.1.0: on a real iPhone, `Locale.current` and `MeasurementFormatter` do follow the Settings > Temperature preference. The difference was a simulator effect. No behavior change.
- The README marks the iOS rows of "Why not just `Intl`?" as measured on a simulator.

## 0.1.0 (2026-12-02)

First release.

- Getters with the same names and shapes as react-native-localize: `getLocales`, `getCountry`, `getCurrencies`, `getCalendar`, `getNumberFormatSettings`, `getTemperatureUnit`, `getTimeZone`, `uses24HourClock`, `usesMetricSystem`, `usesAutoDateAndTime`, `usesAutoTimeZone`, `findBestLanguageTag`, `openAppLanguageSettings`.
- New: `getMeasurementSystem`, `getFirstDayOfWeek`, `getTextDirection`.
- `addChangeListener` and a `useLocalize()` hook that re-renders when a setting changes.
- iOS reads the Settings > Temperature preference.
- Android follows per-app languages and Android 14 regional preferences (`-u-mu-`, `-u-fw-`).
- Tested on NitroUI 0.3.0 with an iOS 26.5 simulator and Android 15 and 17 emulators.
