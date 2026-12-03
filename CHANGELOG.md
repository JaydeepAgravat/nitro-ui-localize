# Changelog

## 0.1.1 (2026-12-03)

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
