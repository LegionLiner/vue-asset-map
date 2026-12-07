import type { LocaleKey, LocaleMessages, PartialLocaleMessages, Translate } from '../types/locale'
import { en } from './en'
import { ru } from './ru'

export { en } from './en'
export { ru } from './ru'

/** Locales shipped with the package, addressable by code in the `locale` prop. */
export const builtinLocales: Readonly<Record<string, LocaleMessages>> = Object.freeze({ ru, en })

/** Locale used when `locale` is absent, and the source of fallback keys. */
export const defaultLocale = ru

/**
 * Reduces the `locale` prop to a complete dictionary.
 *
 * Accepts a code (`'en'`), a full dictionary or a partial one: missing keys come
 * from the default locale, so a consumer can override two strings instead of
 * copying the whole dictionary.
 */
export function resolveLocale(locale?: string | PartialLocaleMessages): LocaleMessages {
  if (locale === undefined) return defaultLocale

  if (typeof locale === 'string') {
    // An unknown code is not an error: the UI simply stays on the default.
    return builtinLocales[locale] ?? defaultLocale
  }

  return { ...defaultLocale, ...locale }
}

/**
 * Picks a plural form for `count`.
 *
 * Three forms follow the East Slavic rule (1 узел, 2 узла, 5 узлов); two forms
 * follow the English one (1 node, 2 nodes). A dictionary chooses the rule by how
 * many forms it writes, so no locale code has to travel with the messages.
 */
export function pluralForm(count: number, forms: readonly string[]): string {
  if (forms.length === 0) return ''
  if (forms.length === 1) return forms[0] ?? ''
  const n = Math.abs(Math.trunc(count))
  if (forms.length === 2) return (n === 1 ? forms[0] : forms[1]) ?? ''
  const mod10 = n % 10
  const mod100 = n % 100
  if (mod10 === 1 && mod100 !== 11) return forms[0] ?? ''
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 10 || mod100 >= 20)) return forms[1] ?? ''
  return forms[2] ?? ''
}

/**
 * Builds a translator that substitutes `{name}` placeholders from `params`.
 *
 * `{name|one|few|many}` (or `{name|one|other}`) picks a plural form by the
 * number in `name` instead of printing it: `'{count} {count|узел|узла|узлов}'`.
 *
 * An unknown key is returned verbatim: an empty label would hide the problem,
 * while a visible key shows immediately what the dictionary is missing.
 */
export function createTranslator(messages: LocaleMessages): Translate {
  return (key: LocaleKey, params?: Record<string, string | number>): string => {
    const template = messages[key] ?? key
    if (!params) return template
    return template.replace(/\{(\w+)((?:\|[^|}]*)*)\}/g, (match, name: string, forms: string) => {
      if (!Object.prototype.hasOwnProperty.call(params, name)) return match
      const value = params[name]
      if (!forms) return String(value)
      return pluralForm(Number(value), forms.slice(1).split('|'))
    })
  }
}
