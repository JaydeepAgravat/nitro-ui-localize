// Imported first by i18next.harness.ts, so it runs before the polyfill.
export const hadPluralRules = typeof (Intl as { PluralRules?: unknown }).PluralRules !== 'undefined'
