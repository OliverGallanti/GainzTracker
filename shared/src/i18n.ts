// The app's text in each language. Both apps read strings through their own
// useT() hook (web/src/lib/i18n.ts, mobile/src/i18n.ts); shared helpers that
// write text take the strings object as a parameter.
import { en, type Strings } from './strings/en.ts'
import { es } from './strings/es.ts'
import { fr } from './strings/fr.ts'

export type { Strings }

// Each language under its own name, as the language picker lists it.
export const LANGUAGES = { en: 'English', es: 'Español', fr: 'Français' } as const
export type Lang = keyof typeof LANGUAGES
export const LANG_KEYS = Object.keys(LANGUAGES) as Lang[]

export const STRINGS: Record<Lang, Strings> = { en, es, fr }

export const isLang = (value: unknown): value is Lang => typeof value === 'string' && value in LANGUAGES

// The first supported language among the device's preferred ones ("es-ES" → es), else English.
export function pickLang(tags: readonly string[]): Lang {
  for (const tag of tags) {
    const lang = tag.slice(0, 2).toLowerCase()
    if (isLang(lang)) return lang
  }
  return 'en'
}
