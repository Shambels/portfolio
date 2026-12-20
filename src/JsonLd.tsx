import { CONTACT, SITE_URL, STRINGS, type Locale } from './i18n'

/** Who the site is about, by one address, so that every page that names him
 *  names the same person. */
const ME = { '@id': `${SITE_URL}/#me` }

/** Escaped, or a `</script>` in a summary would end it. */
function JsonLd({ graph }: { graph: object[] }) {
  const json = JSON.stringify({ '@context': 'https://schema.org', '@graph': graph })
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: json.replaceAll('<', '\\u003c') }} />
}

/** The front page's: the person, and the site, which is what a search engine
 *  names the site from. */
export function AboutMe({ locale }: { locale: Locale }) {
  const t = STRINGS[locale]
  return (
    <JsonLd
      graph={[
        {
          '@type': 'Person',
          ...ME,
          name: t.name,
          jobTitle: t.role,
          url: `${SITE_URL}/`,
          address: { '@type': 'PostalAddress', addressLocality: 'Brussels', addressCountry: 'BE' },
          sameAs: [CONTACT.github],
        },
        {
          '@type': 'WebSite',
          '@id': `${SITE_URL}/#site`,
          name: t.name,
          alternateName: 'pinchs.be',
          url: `${SITE_URL}/`,
          author: ME,
        },
      ]}
    />
  )
}

/**
 * A case study's: where it is in the site, and what it is about. Plain fields
 * rather than a `Project`, because `content.ts` is a chunk the front page does
 * not load and this file is in the front page's.
 */
export function AboutProject({ locale, slug, title, description, app, links }: {
  locale: Locale
  slug: string
  title: string
  description: string
  app?: { category: string; os: string; free?: boolean }
  links: string[]
}) {
  const t = STRINGS[locale]
  const url = `${SITE_URL}/${locale}/work/${slug}`
  const crumbs = [[t.name, `${SITE_URL}/${locale}`], [t.workTitle, `${SITE_URL}/${locale}/work`], [title, url]]
  return (
    <JsonLd
      graph={[
        {
          '@type': 'BreadcrumbList',
          itemListElement: crumbs.map(([name, item], i) => ({ '@type': 'ListItem', position: i + 1, name, item })),
        },
        {
          '@type': app ? 'SoftwareApplication' : 'CreativeWork',
          name: title,
          description,
          url,
          image: `${SITE_URL}/og/${slug}.jpg`,
          author: { '@type': 'Person', ...ME, name: t.name, url: `${SITE_URL}/` },
          ...(links.length && { sameAs: links }),
          ...(app && { applicationCategory: app.category, operatingSystem: app.os }),
          ...(app?.free && { offers: { '@type': 'Offer', price: 0, priceCurrency: 'EUR' } }),
        },
      ]}
    />
  )
}
