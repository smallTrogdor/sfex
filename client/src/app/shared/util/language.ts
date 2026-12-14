/** The languages of the user interface, in the order the language choice lists them. */
export const LANGUAGES = ['de', 'fr', 'it', 'en'] as const;

export type Language = (typeof LANGUAGES)[number];

/** The language of the user interface when the browser prefers none of the others. */
export const FALLBACK_LANGUAGE: Language = 'en';

export function isLanguage(value: unknown): value is Language {
  return (LANGUAGES as readonly unknown[]).includes(value);
}

/**
 * The first of the preferred locales that the user interface has a language for. A locale such as
 * `de-CH` counts for its language `de`.
 */
export function pickLanguage(preferredLocales: readonly string[]): Language {
  return (
    preferredLocales.map((locale) => locale.toLowerCase().split('-')[0]).find(isLanguage) ??
    FALLBACK_LANGUAGE
  );
}
