// Matching order from react-native-localize by Mathieu Acthernoene (MIT):
// for each preferred locale in order, try the full tag, language-script,
// language-country, then the bare language.

export interface MatchableLocale {
  languageCode: string
  scriptCode?: string
  countryCode: string
  languageTag: string
  isRTL: boolean
}

export function findBestLanguageTagIn<T extends string>(
  languageTags: readonly T[],
  locales: readonly MatchableLocale[],
): { languageTag: T; isRTL: boolean } | undefined {
  const lowered = languageTags.map((tag) => tag.toLowerCase())

  for (const { languageTag, languageCode, scriptCode, countryCode, isRTL } of locales) {
    const candidates = [
      languageTag,
      scriptCode ? `${languageCode}-${scriptCode}` : undefined,
      `${languageCode}-${countryCode}`,
      languageCode,
    ]
    for (const candidate of candidates) {
      if (!candidate) continue
      const index = lowered.indexOf(candidate.toLowerCase())
      if (index !== -1) return { languageTag: languageTags[index]!, isRTL }
    }
  }
  return undefined
}
