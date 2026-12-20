import { useLocation } from 'react-router'
import { LOCALES, SITE_URL, STRINGS, canonicalPath, localeOf, SOURCE_LOCALE } from './i18n'

/** Open Graph wants a country with its language, and this is the one. */
const OG_LOCALE = { en: 'en_GB', fr: 'fr_BE', nl: 'nl_BE' } as const

/**
 * What a page says about itself to something that is not reading it: its title
 * and description, and the card a shared link unfolds into. React hoists all of
 * it into <head>. `image` is a file in `public/og/` without its `.jpg`, drawn by
 * `tools/og.py`, at a path that never changes: whoever shared a link last year
 * still points at it.
 */
export function Head({ title, description, image = 'home' }: { title: string; description: string; image?: string }) {
  const pathname = canonicalPath(useLocation().pathname)
  const locale = localeOf(pathname) ?? SOURCE_LOCALE
  return (
    <>
      <title>{title}</title>
      <meta name="description" content={description} />
      <meta property="og:type" content="website" />
      <meta property="og:site_name" content={STRINGS[locale].name} />
      <meta property="og:title" content={title} />
      <meta property="og:description" content={description} />
      <meta property="og:url" content={SITE_URL + pathname} />
      <meta property="og:image" content={`${SITE_URL}/og/${image}.jpg`} />
      <meta property="og:image:width" content="1200" />
      <meta property="og:image:height" content="630" />
      <meta property="og:locale" content={OG_LOCALE[locale]} />
      {LOCALES.filter((l) => l !== locale).map((l) => (
        <meta key={l} property="og:locale:alternate" content={OG_LOCALE[l]} />
      ))}
      <meta name="twitter:card" content="summary_large_image" />
    </>
  )
}
