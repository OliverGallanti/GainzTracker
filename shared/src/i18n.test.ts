import { describe, expect, it } from 'vitest'
import { pickLang, STRINGS } from './i18n'

describe('pickLang', () => {
  it('takes the first supported language from the device list', () => {
    expect(pickLang(['es-ES', 'en-US'])).toBe('es')
    expect(pickLang(['de-DE', 'fr-CA'])).toBe('fr')
    expect(pickLang(['de-DE'])).toBe('en')
    expect(pickLang([])).toBe('en')
  })
})

// The types make every language list every key; this catches an empty one.
describe('STRINGS', () => {
  it('has no blank text in any language', () => {
    const blanks = (value: unknown, path: string): string[] =>
      typeof value === 'string'
        ? value.trim() === '' ? [path] : []
        : value && typeof value === 'object'
          ? Object.entries(value).flatMap(([key, v]) => blanks(v, `${path}.${key}`))
          : []
    expect(Object.entries(STRINGS).flatMap(([lang, strings]) => blanks(strings, lang))).toEqual([])
  })
})
