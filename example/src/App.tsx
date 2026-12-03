import { useState } from 'react'
import { ScrollView, ScrollViewContent, TapGestureRecognizer, Text, useColorScheme, View } from 'nitro-ui-renderer'
import { findBestLanguageTag, openAppLanguageSettings, setAppLanguage, useLocalize } from 'nitro-ui-localize'

// Shows every value nitro-ui-localize reads. Change a language or region setting
// and come back: the screen re-renders through useLocalize().
export function App() {
  const localize = useLocalize()
  const fg = useColorScheme() === 'dark' ? 'white' : 'black'
  const [error, setError] = useState<string>()
  const [openSettings] = useState(() => {
    const gesture = new TapGestureRecognizer()
    gesture.onTap = () => {
      openAppLanguageSettings().catch((e: unknown) => setError(String(e)))
    }
    return [gesture]
  })
  const [languageButtons] = useState(() =>
    (['de-DE', 'ar-EG', undefined] as const).map((tag) => {
      const gesture = new TapGestureRecognizer()
      gesture.onTap = () => {
        setError(undefined)
        setAppLanguage(tag).catch((e: unknown) => setError(String(e)))
      }
      return { tag, gestures: [gesture] }
    }),
  )

  const rows: [string, unknown][] = [
    ['getLocales()', localize.getLocales().map((l) => `${l.languageTag}${l.isRTL ? ' (rtl)' : ''}`).join(', ')],
    ['getCountry()', localize.getCountry()],
    ['getCurrencies()', localize.getCurrencies().join(', ')],
    ['getCalendar()', localize.getCalendar()],
    ['getNumberFormatSettings()', localize.getNumberFormatSettings()],
    ['getTemperatureUnit()', localize.getTemperatureUnit()],
    ['getMeasurementSystem()', localize.getMeasurementSystem()],
    ['getFirstDayOfWeek()', localize.getFirstDayOfWeek()],
    ['getTimeZone()', localize.getTimeZone()],
    ['getTextDirection()', localize.getTextDirection()],
    ['uses24HourClock()', localize.uses24HourClock()],
    ['usesAutoDateAndTime()', localize.usesAutoDateAndTime()],
    ['usesAutoTimeZone()', localize.usesAutoTimeZone()],
    ['getAppLanguage()', localize.getAppLanguage()],
    ["findBestLanguageTag(['en', 'fr', 'de', 'hi', 'ar'])", findBestLanguageTag(['en', 'fr', 'de', 'hi', 'ar'])],
  ]

  return (
    <ScrollView layout={{ flex: 1 }}>
      <ScrollViewContent layout={{ paddingHorizontal: 16, paddingTop: 64, paddingBottom: 48 }}>
        <Text fontSize={22} fontWeight="bold" color={fg}>nitro-ui-localize</Text>
        <Text color={0x888888ff} layout={{ marginTop: 4, marginBottom: 16 }}>
          {`Change events: ${localize.version}`}
        </Text>
        <Text color={0x007affff} layout={{ marginBottom: 16 }} gestureRecognizers={openSettings}>
          Open app language settings
        </Text>
        <View layout={{ flexDirection: 'row', gap: 16, marginBottom: 16 }}>
          {languageButtons.map(({ tag, gestures }) => (
            <Text key={tag ?? 'system'} color={0x007affff} gestureRecognizers={gestures}>
              {tag ? `App language ${tag}` : 'Follow system'}
            </Text>
          ))}
        </View>
        {error ? <Text color={0xff3b30ff} layout={{ marginBottom: 16 }}>{error}</Text> : null}
        {rows.map(([name, value]) => (
          <View key={name} layout={{ marginBottom: 10 }}>
            <Text fontSize={12} color={0x888888ff}>{name}</Text>
            <Text color={fg}>{typeof value === 'string' ? value : JSON.stringify(value) ?? 'undefined'}</Text>
          </View>
        ))}
      </ScrollViewContent>
    </ScrollView>
  )
}
