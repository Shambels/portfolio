import type { MDXProps } from 'mdx/types'
import { lazy, type ComponentType } from 'react'
import { LOCALES, SOURCE_LOCALE, isLocale, type Locale } from './i18n/locales'

/**
 * Content is files (CLAUDE.md, invariant 7). Every `.mdx` under
 * `content/projects` is a project in one locale; nothing else lists them.
 *
 * English carries the structural frontmatter — year, stack, links, and since
 * Phase 3 the landmark's placement in the world — and the translations carry
 * only their words — `title`, `summary` and the like — beside their prose, so a URL, a stack entry or a
 * coordinate is never written down three times and never drifts.
 *
 * `src/world.ts` reads its whole layout from here. That is the direction the
 * import runs: a new project is a new MDX file and, at most, a new entry in
 * `Landmarks.tsx` if it wants a shape nothing else has.
 */
export type Project = {
  slug: string
  /** Structural, from the English file. */
  year: number
  stack: string[]
  /** A running build of the thing, on this domain. Its own key rather than a
   *  second `site`: `site` is somebody else's server and opens as such, and
   *  this is a path — `/sudoku/`, a static demo nginx serves beside the site
   *  out of its own repository, not a route this app knows how to render. */
  demo?: string
  site?: string
  repo?: string
  /** The two stores, for a project that ships as an app. Their own keys rather
   *  than a second `site`: they are two destinations with two names, and a
   *  list of links keyed by a store would be a list nothing else here needs. */
  play?: string
  appStore?: string
  /** The VS Code Marketplace, for a project that ships as an extension —
   *  a store like the two above, so a key like theirs. */
  marketplace?: string
  /** An app's privacy policy and support page, which the stores ask for: a
   *  path on this domain without its locale — `/pianow/privacy` — because the
   *  page exists once per locale under it (`public/{lang}/pianow/privacy/`),
   *  and the link is the reader's own locale's. */
  privacy?: string
  support?: string
  /** Slugs of the projects to read next, offered at the end of this one. */
  related: string[]
  /** For a project somebody can run: what kind of application it is, in
   *  schema.org's words, and what it runs on. `free` where its page says it
   *  costs nothing. Only `src/jsonld.tsx` reads it. */
  app?: { category: string; os: string; free?: boolean }
  /** Which shape builds it — see `BUILD` in `src/Landmarks.tsx`. */
  landmark: string
  /** Island centre, XZ. The plateau height is one constant, `GROUND`. */
  pos: [number, number]
  /** Blockout box the built geometry must fit inside. */
  size: [number, number, number]
  /** Proximity trigger, XZ. */
  radius: number
  /** How big the island is drawn on the flat index's chart, as a fraction of
   *  its coast in the world. Optional, 1 by default — the chart is a picture of
   *  the archipelago, not a survey, and this is its one knob that the world
   *  does not share. */
  mapScale: number
  /** Where a deep link puts the ship. Must be inside `radius` — `world.ts` checks. */
  waypoint: [number, number]
  /** Reading order, in the flat index and around the world. */
  order: number
  /** Per locale. */
  locale: Locale
  title: string
  /** What a search result and a browser tab say: the name, and what the thing
   *  is, for somebody who has never heard the name. Sixty characters or so. */
  pageTitle: string
  /** The two lines under it there, which cut off at about 155 characters. The
   *  summary is for somebody who is already on the page. */
  description: string
  summary: string
  /** Where its prose is: the file, which `proseOf` turns into a component. */
  prose: string
  /** False when this locale has no file yet and English is standing in. */
  translated: boolean
  /** The project's signature — `{slug}.svg` beside its MDX, inlined by the flat
   *  index as a drawing of what the thing does. Optional: a project without one
   *  gets an entry without a panel. Language-neutral, so one file per slug. */
  sig?: string
  /** The project's own logo — `{slug}.logo.svg` beside the MDX, a disc redrawn
   *  to be read at 20-odd pixels, which is what the minimap and the index's
   *  chart have for it. Optional: a project without one keeps its `LABEL`. */
  logo?: string
  /** The flat index's stage picture — `{slug}.light.avif` beside the MDX, and
   *  `{slug}.base.avif` where there is hardware under the light, cut by
   *  `tools/plate.py` out of a generated source. Optional, and a project
   *  without one is staged with its signature instead. URLs, not bytes:
   *  nothing is fetched until the page draws them. Any other
   *  `{slug}.{layer}.avif` rides along by its layer's name, for the overlay
   *  that brings the plate to life — Arts by Sandra's painting and sketch. */
  plate?: Plate
}

type Prose = ComponentType<MDXProps>

/**
 * Every file is read twice, as two modules. `?meta` is only there to make the
 * second one: its frontmatter is all that is taken from it, so its prose is
 * shaken out of the bundle, and what every page carries is three languages of
 * titles and summaries. The prose is a chunk a file, fetched by the page that
 * prints it (`loadProse`).
 */
const metas = import.meta.glob<unknown>('./content/projects/*.mdx', { query: '?meta', import: 'frontmatter', eager: true })
const prose = import.meta.glob<Prose>('./content/projects/*.mdx', { import: 'default' })

/** Raw markup, not a URL: the index inlines it, so its own `<style>` can animate
 *  it off the entry's hover and it paints with no request. ~6 kB gz for five. */
const sigs = import.meta.glob<string>(['./content/projects/*.svg', '!./content/projects/*.logo.svg'], { query: '?raw', import: 'default', eager: true })

/** A URL, because it is drawn in an `<img>` and an `<image>`: its ids cannot then
 *  meet another's. ~1 kB each, so the build writes them in as data URLs. */
const logos = import.meta.glob<string>('./content/projects/*.logo.svg', { query: '?url', import: 'default', eager: true })

const plates = import.meta.glob<string>('./content/projects/*.avif', { query: '?url', import: 'default', eager: true })

/** A plate's layers by name: `base` (what is solid), `light` (what glows),
 *  and whatever else its overlay reads. At least one of the first two. */
export type Plate = { base?: string; light?: string; [layer: string]: string | undefined }

function plateOf(slug: string): Plate | undefined {
  const plate: Plate = {}
  const head = `./content/projects/${slug}.`
  for (const [path, url] of Object.entries(plates)) {
    if (!path.startsWith(head)) continue
    const layer = path.slice(head.length, -'.avif'.length)
    if (!layer.includes('.')) plate[layer] = url
  }
  return plate.base || plate.light ? plate : undefined
}

type Entry = { slug: string; locale: Locale; fm: Record<string, unknown> }

/** The one cast at the loader boundary: MDX cannot type its own frontmatter. */
const entries: Entry[] = Object.entries(metas).map(([path, fm]) => {
  const file = path.slice(path.lastIndexOf('/') + 1)
  const [slug, locale] = file.split('.')
  if (!slug || !isLocale(locale)) throw new Error(`${file}: expected {slug}.{en|fr|nl}.mdx`)
  if (typeof fm !== 'object' || fm === null) throw new Error(`${file}: missing frontmatter`)
  return { slug, locale, fm: fm as Record<string, unknown> }
})

const byKey = new Map(entries.map((e) => [`${e.slug}.${e.locale}`, e]))

const str = (v: unknown, file: string, key: string): string => {
  if (typeof v !== 'string' || !v) throw new Error(`${file}: frontmatter '${key}' must be a string`)
  return v
}

const num = (v: unknown, file: string, key: string): number => {
  if (typeof v !== 'number' || !Number.isFinite(v)) throw new Error(`${file}: frontmatter '${key}' must be a number`)
  return v
}

/** A fixed-length list of numbers. Destructured at the call site, which is what
 *  turns it back into the tuple the scene indexes. */
function nums(v: unknown, file: string, key: string, n: number): number[] {
  if (!Array.isArray(v) || v.length !== n || v.some((x) => typeof x !== 'number' || !Number.isFinite(x))) {
    throw new Error(`${file}: frontmatter '${key}' must be ${n} numbers`)
  }
  return v as number[]
}

const orderOf = (slug: string): number =>
  num(byKey.get(`${slug}.${SOURCE_LOCALE}`)?.fm.order, `${slug}.${SOURCE_LOCALE}.mdx`, 'order')

/** World order, so the flat index and the islands read in the same sequence. */
const slugs = [...new Set(entries.map((e) => e.slug))].sort(
  (a, b) => orderOf(a) - orderOf(b) || a.localeCompare(b),
)

function build(slug: string, locale: Locale): Project {
  const source = byKey.get(`${slug}.${SOURCE_LOCALE}`)
  if (!source) throw new Error(`${slug}: no ${SOURCE_LOCALE} file — English is the source of truth`)
  const entry = byKey.get(`${slug}.${locale}`) ?? source
  const file = `${slug}.${SOURCE_LOCALE}.mdx`
  const fm = source.fm
  const stack = fm.stack
  const related = Array.isArray(fm.related) ? fm.related : []
  for (const r of related) if (!slugs.includes(String(r))) throw new Error(`${file}: related to '${r}', which is not a project`)
  const [px, pz] = nums(fm.pos, file, 'pos', 2)
  const [wx, wz] = nums(fm.waypoint, file, 'waypoint', 2)
  const [sx, sy, sz] = nums(fm.size, file, 'size', 3)
  return {
    slug,
    year: Number(fm.year) || new Date().getFullYear(),
    stack: Array.isArray(stack) ? stack.map(String) : [],
    demo: typeof fm.demo === 'string' ? fm.demo : undefined,
    site: typeof fm.site === 'string' ? fm.site : undefined,
    repo: typeof fm.repo === 'string' ? fm.repo : undefined,
    play: typeof fm.play === 'string' ? fm.play : undefined,
    appStore: typeof fm.appStore === 'string' ? fm.appStore : undefined,
    marketplace: typeof fm.marketplace === 'string' ? fm.marketplace : undefined,
    privacy: typeof fm.privacy === 'string' ? fm.privacy : undefined,
    support: typeof fm.support === 'string' ? fm.support : undefined,
    related: related.map(String),
    app: fm.app as Project['app'],
    landmark: str(fm.landmark, file, 'landmark'),
    pos: [px, pz],
    size: [sx, sy, sz],
    radius: num(fm.radius, file, 'radius'),
    mapScale: fm.mapScale === undefined ? 1 : num(fm.mapScale, file, 'mapScale'),
    waypoint: [wx, wz],
    order: orderOf(slug),
    locale,
    title: str(entry.fm.title, `${slug}.${entry.locale}.mdx`, 'title'),
    pageTitle: str(entry.fm.pageTitle, `${slug}.${entry.locale}.mdx`, 'pageTitle'),
    description: str(entry.fm.description, `${slug}.${entry.locale}.mdx`, 'description'),
    summary: str(entry.fm.summary, `${slug}.${entry.locale}.mdx`, 'summary'),
    translated: entry.locale === locale,
    prose: `./content/projects/${slug}.${entry.locale}.mdx`,
    sig: sigs[`./content/projects/${slug}.svg`],
    logo: logos[`./content/projects/${slug}.logo.svg`],
    plate: plateOf(slug),
  }
}

export const PROJECTS = Object.fromEntries(
  LOCALES.map((locale) => [locale, slugs.map((slug) => build(slug, locale))]),
) as Record<Locale, Project[]>

/**
 * What a project's disc says, on the minimap and on the index's chart, where the
 * project has no `logo` to put there instead. The slug
 * and not the title: it is the one name a project has that is the same in all
 * three locales, so "Arts by Sandra" is an A in Dutch too and a letter can never
 * collide with itself.
 *
 * One letter where that tells them apart and as many as it takes where it does
 * not — `sqrubs` and `sudoku` are both S, and on a map whose whole job is to
 * be the way to a project, two identical discs are worse than one busier one.
 * Derived from the slugs rather than written down, so a sixth project starting
 * with an S gets three letters instead of a collision, and the assert is what
 * says the derivation still works.
 */
export const LABEL = (() => {
  const out = new Map<string, string>()
  for (const slug of slugs) {
    let n = 1
    while (n < slug.length && slugs.some((o) => o !== slug && o.slice(0, n) === slug.slice(0, n))) n++
    out.set(slug, slug.slice(0, n).toUpperCase())
  }
  return out
})()

if (import.meta.env.DEV) {
  console.assert(new Set(LABEL.values()).size === LABEL.size, 'two projects share a map label')
}

/**
 * A project's ways out, in the order they are offered: the running build first,
 * then somebody else's server, the source, the two stores. Data rather than
 * markup because two pages draw it — the case study and the flat index — and
 * each draws it its own way; the key names the string in `STRINGS`.
 *
 * `demo` is on this domain and outside this app. `/sudoku/` is five static files
 * nginx serves out of the demo's own repository (`deploy/nginx.conf`), which is
 * why it must be an `<a>` and never a `<Link>`: a router navigation to a path
 * outside `/:lang` matches `:lang` against `sudoku`, and `locale.tsx` answers a
 * non-locale with the 404 — the SPA would render "not found" over a page that is
 * sitting right there on the server. `noopener` rather than `noreferrer`: this is
 * our own page, so there is no referrer to withhold from ourselves, and a tab
 * that cannot reach back into this one is worth having from anybody.
 *
 * Everything else is off the site, so out of the site's way: a new tab leaves
 * the panel open, the ship where it was parked and the scene running behind it,
 * which a same-tab navigation to somebody else's server does not.
 * `rel="noreferrer"` already implies `noopener`, which is what makes handing a
 * tab over safe.
 */
export function linksOf(p: Project) {
  const all = [
    { key: 'linkDemo', href: p.demo, rel: 'noopener' },
    { key: 'linkSite', href: p.site, rel: 'noreferrer' },
    { key: 'linkRepo', href: p.repo, rel: 'noreferrer' },
    { key: 'linkPlay', href: p.play, rel: 'noreferrer' },
    { key: 'linkAppStore', href: p.appStore, rel: 'noreferrer' },
    { key: 'linkMarketplace', href: p.marketplace, rel: 'noreferrer' },
  ] as const
  return all.filter((l): l is (typeof all)[number] & { href: string } => !!l.href)
}

/**
 * And an app's two pages for the stores — its privacy policy and its support
 * page — in the reader's locale, so a French reader lands on the French
 * policy. Only the case study offers them, under the ways out; the index's
 * cards keep to the project itself.
 *
 * Plain static files nginx serves (`public/{lang}/{slug}/…`), so, like the
 * demo, an `<a>` and never a `<Link>`: the router would match `:lang` and
 * answer `pianow` with its 404. Same tab — it is this site.
 */
export function pagesOf(p: Project) {
  const all = [
    { key: 'linkPrivacy', href: p.privacy && `/${p.locale}${p.privacy}` },
    { key: 'linkSupport', href: p.support && `/${p.locale}${p.support}` },
  ] as const
  return all.filter((l): l is (typeof all)[number] & { href: string } => !!l.href)
}

export function getProject(locale: Locale, slug: string | undefined): Project | undefined {
  return PROJECTS[locale].find((p) => p.slug === slug)
}

const ready = new Map<string, Prose>()
const waiting = new Map<string, Prose>()

/** Fetches a case study's prose, so that `proseOf` has it at once. */
export async function loadProse(p: Project): Promise<void> {
  if (!ready.has(p.prose)) ready.set(p.prose, await prose[p.prose]!())
}

/**
 * A case study's prose, as the component to print. The build and a click have
 * both loaded it by the time they get here. The page the visitor arrives on has
 * not, and gets one that suspends: React leaves the prerendered page as it is
 * until the file is in, so nothing is blank and nothing moves. A file that
 * never comes is waited for, for the same reason: the words are on the page.
 */
export function proseOf(p: Project): Prose {
  const have = ready.get(p.prose)
  if (have && !waiting.has(p.prose)) return have
  let later = waiting.get(p.prose)
  if (!later) waiting.set(p.prose, (later = lazy(() =>
    prose[p.prose]!().then((Body) => ({ default: Body }), () => new Promise<never>(() => {})))))
  return later
}
