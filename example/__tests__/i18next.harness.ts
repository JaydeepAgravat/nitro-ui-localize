import { hadPluralRules } from './nativePluralRules'
// The README recipe: load the polyfill and the plural data for your languages before i18next.init.
import '@formatjs/intl-pluralrules/polyfill-force.js'
import '@formatjs/intl-pluralrules/locale-data/en.js'
import '@formatjs/intl-pluralrules/locale-data/hi.js'
import '@formatjs/intl-pluralrules/locale-data/ar.js'
import i18next from 'i18next'
import { describe, expect, it } from 'nitro-ui-harness'
import { findBestLanguageTag } from 'nitro-ui-localize'

const resources = {
  en: { translation: { items_one: '{{count}} item', items_other: '{{count}} items' } },
  hi: { translation: { items_one: '{{count}} चीज़', items_other: '{{count}} चीज़ें' } },
  ar: {
    translation: {
      items_zero: 'لا عناصر',
      items_one: 'عنصر واحد',
      items_two: 'عنصران',
      items_few: '{{count}} عناصر',
      items_many: '{{count}} عنصرًا',
      items_other: '{{count}} عنصر',
    },
  },
}

describe('i18next with nitro-ui-localize', () => {
  it("still needs the polyfill (delete it from the recipe when this fails)", () => {
    expect(hadPluralRules).toBe(false)
  })

  it('picks a supported language and formats plurals', async () => {
    const lng = findBestLanguageTag(Object.keys(resources))?.languageTag ?? 'en'
    const t = await i18next.createInstance().init({ lng, fallbackLng: 'en', resources })
    expect(typeof t('items', { count: 1 })).toBe('string')

    const en = await i18next.createInstance().init({ lng: 'en', resources })
    expect(en('items', { count: 1 })).toBe('1 item')
    expect(en('items', { count: 2 })).toBe('2 items')

    const ar = await i18next.createInstance().init({ lng: 'ar', resources })
    expect(ar('items', { count: 2 })).toBe('عنصران')
    expect(ar('items', { count: 3 })).toBe('3 عناصر')
    expect(ar('items', { count: 11 })).toBe('11 عنصرًا')
  })
})
