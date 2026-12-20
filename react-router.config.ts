import { existsSync, readdirSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import type { Config } from '@react-router/dev/config'
import { LOCALES, SITE_URL, SOURCE_LOCALE } from './src/i18n/locales.ts'

/**
 * Slugs come from the content directory, not from a list kept in sync by hand —
 * a new project is a new MDX file (CLAUDE.md, invariant 7). Read at config time,
 * so this cannot import anything that touches MDX.
 */
const dir = fileURLToPath(new URL('./src/content/projects', import.meta.url))
const slugs = [...new Set(readdirSync(dir).filter((f) => f.endsWith('.mdx')).map((f) => f.split('.')[0]))].sort()

// A shared link to a project shows its picture, and a missing one is a blank
// card on somebody else's site, where nobody here would see it.
for (const s of slugs) {
  const og = fileURLToPath(new URL(`./public/og/${s}.jpg`, import.meta.url))
  if (!existsSync(og)) throw new Error(`public/og/${s}.jpg is missing — python3 tools/og.py`)
}

/** Every page worth finding, without its locale. */
const pages = ['', '/world', '/work', ...slugs.map((s) => `/work/${s}`)]

/** Each page once per language, and each naming the other two. No `lastmod`:
 *  the build does not know it, and a date that is always today is ignored. */
const sitemap = () => `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
${pages.flatMap((page) => {
  const alternates = [...LOCALES.map((l) => [l, l]), ['x-default', SOURCE_LOCALE]]
    .map(([hreflang, l]) => `<xhtml:link rel="alternate" hreflang="${hreflang}" href="${SITE_URL}/${l}${page}"/>`)
    .join('')
  return LOCALES.map((l) => `<url><loc>${SITE_URL}/${l}${page}</loc>${alternates}</url>`)
}).join('\n')}
</urlset>
`

export default {
  appDirectory: 'src',
  // No server anywhere: every route below is written to disk at build time and
  // served as a file. `deploy/nginx.conf` sends `/` to a locale and serves
  // 404.html for anything unmatched.
  ssr: false,
  prerender: LOCALES.flatMap((l) => [...pages, '/404'].map((page) => `/${l}${page}`)),
  buildEnd: ({ reactRouterConfig }) =>
    writeFileSync(`${reactRouterConfig.buildDirectory}/client/sitemap.xml`, sitemap()),
} satisfies Config
