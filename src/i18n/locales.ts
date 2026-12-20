/** Locale lives in the route. No i18n library — see CLAUDE.md. */
export const LOCALES = ['en', 'fr', 'nl'] as const

export const SITE_URL = 'https://pinchs.be'

export type Locale = (typeof LOCALES)[number]

/** English is the source of truth for content and for every structural field. */
export const SOURCE_LOCALE = 'en' satisfies Locale

export function isLocale(value: string | undefined): value is Locale {
  return LOCALES.includes(value as Locale)
}

/** First path segment, when it is a locale. `/fr/work` -> `fr`. */
export function localeOf(pathname: string): Locale | null {
  const first = pathname.split('/')[1]
  return isLocale(first) ? first : null
}

/** Prerendering renders `/en/work/` — the URL people get has no trailing
 *  slash, and a canonical that disagrees with it is a canonical worth nothing. */
export function canonicalPath(pathname: string): string {
  return pathname.replace(/\/+$/, '') || '/'
}

/** Same page, other locale. `/fr/work/sqrubs` + `nl` -> `/nl/work/sqrubs`. */
export function withLocale(pathname: string, locale: Locale): string {
  const rest = pathname.split('/').slice(2).join('/')
  return rest ? `/${locale}/${rest}` : `/${locale}`
}

/**
 * Where the world is allowed to show through: `/{lang}/world`, and a case study
 * with `?world` on it, which is how flying to one opens it. Everything else — the front page
 * at `/{lang}`, the flat index the skip link points at, the 404 — is a still
 * surface with nothing moving behind it.
 *
 * The plain URL is the article, because it is the canonical one: what a search
 * result, a shared link and a crawler open is the page with the words on it. It
 * was the other way round, with `?read` on the article, and everybody who came
 * from a search landed in the sea. Old `?read` links still open the article.
 *
 * A query rather than client state so that a card survives a reload and the
 * back button.
 */
export function isWorldPath(pathname: string, search = ''): boolean {
  const [, lang, section, slug, ...rest] = canonicalPath(pathname).split('/')
  if (!isLocale(lang) || rest.length) return false
  if (section === 'world') return !slug
  return section === 'work' && !!slug && new URLSearchParams(search).has('world')
}

/** The case study a world path is showing, if it is showing one. */
export function slugOf(pathname: string): string | null {
  const [, lang, section, slug] = canonicalPath(pathname).split('/')
  return isLocale(lang) && section === 'work' && slug ? slug : null
}
