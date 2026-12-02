# Changelog

## 0.1.0 (2026-12-02)

First release.

- Getters with the same names and shapes as react-native-localize: `getLocales`, `getCountry`, `getCurrencies`, `getCalendar`, `getNumberFormatSettings`, `getTemperatureUnit`, `getTimeZone`, `uses24HourClock`, `usesMetricSystem`, `usesAutoDateAndTime`, `usesAutoTimeZone`, `findBestLanguageTag`, `openAppLanguageSettings`.
- New: `getMeasurementSystem`, `getFirstDayOfWeek`, `getTextDirection`.
- `addChangeListener` and a `useLocalize()` hook that re-renders when a setting changes.
- iOS reads the Settings > Temperature preference (`AppleTemperatureUnit`), which `Locale.current` ignores.
- Android follows per-app languages and Android 14 regional preferences (`-u-mu-`, `-u-fw-`).
- Tested on NitroUI 0.3.0 with an iOS 26.5 simulator and Android 15 and 17 emulators.
