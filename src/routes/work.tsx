import { useEffect, useLayoutEffect, useRef, useState, type ComponentType } from 'react'
import { Link, useLocation, useNavigationType, useOutletContext, useViewTransitionState } from 'react-router'
import { LABEL, PROJECTS, linksOf, type Plate, type Project } from '../content'
import { Hologram } from '../Hologram'
import { Iceberg } from '../Iceberg'
import { Instant } from '../Instant'
import { Drawer } from '../Drawer'
import { Keys } from '../Keys'
import { Mark } from '../Mark'
import { Tiles } from '../Tiles'
import { Studio } from '../Studio'
import { Switchboard } from '../Switchboard'
import { Grove } from '../Grove'
import { Head } from '../Head'
import { Sea } from '../Sea'
import { STILL, print } from '../waves'
import { STRINGS, type Locale } from '../i18n'

/**
 * The flat index — where the skip link lands, and the one route that is a
 * reading surface whatever the visitor's hardware. Its links are plain, so
 * that stays true one click later: see `isWorldPath` in `src/i18n/locales.ts`.
 *
 * A stage down the left third, a ledger beside it, and a small chart of the
 * archipelago in the bottom-right corner. The ledger is one project to a
 * screen, snapped; the stage holds each project's picture and swipes the one
 * leaving out to one side as the next comes in from the other. The chart and
 * the ledger still light each other on hover, in CSS (`:has()`), and the chart
 * lights the island on stage as well. `docs/STATUS.md`, "The index is a
 * stage".
 *
 * The page's own title has a slide too, the first: the mark, lit by the
 * cursor and tilting towards it (`Mark.tsx`). So the stage opens on the site
 * and not on whichever project happens to be first.
 * On a phone the stage is a strip over the ledger rather than a column beside
 * it, and swipes the same way.
 *
 * Behind all of it is the front page's beach (`.shore`), and the stage has no
 * ground of its own: each picture is cut out (`tools/cut.py`) and stands on the
 * sand or hangs in the sky. The sun is how far down the ledger the page is.
 *
 * With JS off the ledger is the whole page, as it always was, and the stage
 * stands on the mark — the swipe is the one thing here that needs a script,
 * because which card is in the middle of the screen is not something CSS can
 * be asked.
 */

/**
 * The coastline's radius over the proximity radius — `ISLAND_SPREAD` in
 * `world.ts`, copied rather than imported: `world.ts` is the canvas chunk's, and
 * a value import from it would drag the plateau, the isles and their tables into
 * the first-route chunk for one number. If the islands are ever lathed wider,
 * this is the second place to say so.
 */
const SPREAD = 1.9

/**
 * How much further apart the islands stand in the world than on this chart.
 * The world was spread out by this much so that the crossing between two
 * projects takes a while; the chart was not, because at true scale its five
 * islands are specks on a route. So every `pos` is divided by it here and the
 * coasts are not — the shape of the archipelago is the world's, the size of
 * each island is drawn up, as `mapScale` already drew some of them down, and
 * the scale bar measures the water.
 */
const STRETCH = 2.5

/** The disc on each island, as a radius in the chart's units: as wide as the
 *  smallest island, less a rim of it. On the chart in the corner, 20 pixels. */
const DISC = 4.6

const pad = (n: number) => String(n).padStart(2, '0')

/**
 * The archipelago from above, in world units: +x right, +z down, which is what
 * the SVG's own axes already are and what the minimap draws. Each island at its
 * `pos` over `STRETCH`, its coast at `radius * SPREAD * mapScale`, the minimap's logo or letter on it, and the
 * route between them in `order`. A label sits on the side of its island that
 * faces away from the middle of the group, so no two meet over the water.
 *
 * Decoration for a screen reader — the ledger beside it says all of this in
 * words — so it is hidden, and its islands are links for a pointer only: a click
 * scrolls to the entry, which is where the keyboard already is.
 */
/**
 * What brings a plate to life, by landmark — the same key the world's `BUILD`
 * uses. The sudoku's draws the puzzle into its empty panel, because a
 * generated picture cannot be trusted with the digits; PolarSense's puts its
 * iceberg in water the cursor can stir; Arts by Sandra's gives the cursor a
 * brush and a palette; Memojo's is a camera that takes the picture; Sqrubs'
 * rack plays the best move on the board, then the ones a person might have;
 * Tablo's board switches, and the sheet under it says what each device feeds;
 * Pianow's song comes down the roll and waits for the visitor to play it;
 * RAG Lab's drawer is searched for whichever question is pointed at.
 */
const OpenBerg = (props: { on: boolean; plate: Plate }) => <Iceberg {...props} open />
const OVERLAY: Record<string, ComponentType<{ on: boolean; plate: Plate; locale: Locale }>> = {
  sudoku: Hologram,
  mine: OpenBerg,
  easel: Studio,
  ramp: Instant,
  board: Tiles,
  tablo: Switchboard,
  keys: Keys,
  rag: Drawer,
}

/**
 * The title's slide, then one per project in ledger order. `at` is where each
 * one is: on stage,
 * or off it to the side it left by or will come in from — so scrolling down
 * sends the current one out left and brings the next in from the right, and
 * scrolling up runs the same thing backwards. Only the two that are changing
 * places move; a jump from the chart does not drag the ones between across.
 */
function Stage({ projects, on, was }: { projects: Project[]; on: number; was: number }) {
  // Only a change of slide moves anything: `on` and `was` the same is a stage
  // that was placed — arriving from a case study, or on its first sighting of
  // the page — and a placed slide is simply there.
  const at = (i: number) => ({
    'data-at': i === on ? 'on' : i < on ? 'before' : 'after',
    'data-moving': (on !== was && (i === on || i === was)) || undefined,
  })
  return (
    <div className="showcase" aria-hidden="true">
      <figure className="slide" {...at(0)}>
        <Mark />
      </figure>
      {projects.map((p, n) => {
        const Overlay = OVERLAY[p.landmark]
        // Cut out of the dark it was rendered in, where there is a cut.
        const plate = p.plate && { ...p.plate, base: p.plate.cut ?? p.plate.base }
        return (
          <figure key={p.slug} className="slide" {...at(n + 1)}>
            {plate ? (
              <div className="plate" data-landmark={p.landmark}>
                {plate.base && <img src={plate.base} alt="" decoding="async" />}
                {plate.light && <img className="light" src={plate.light} alt="" decoding="async" />}
                {Overlay && <Overlay on={n + 1 === on} plate={plate} locale={p.locale} />}
              </div>
            ) : (
              p.sig && <div className="plate sig" dangerouslySetInnerHTML={{ __html: p.sig }} />
            )}
          </figure>
        )
      })}
    </div>
  )
}

/**
 * A card to where the snap would hold it: across the middle of the screen on
 * a wide one, under the strip on a phone (its `scroll-margin-top`). Smooth for
 * the chart's islands, unless the visitor asked for less motion; instant for a
 * page arriving. The document itself has no `scroll-behavior` — `index.css`
 * has why.
 */
function glide(el: Element, behavior: ScrollBehavior) {
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches
  el.scrollIntoView({
    behavior: still ? 'instant' : behavior,
    block: matchMedia('(min-width: 60rem)').matches ? 'center' : 'start',
  })
}

function Chart({ projects }: { projects: Project[] }) {
  const coast = (p: Project) => p.radius * SPREAD * p.mapScale
  const at = (p: Project): [number, number] => [p.pos[0] / STRETCH, p.pos[1] / STRETCH]
  const cz = projects.reduce((s, p) => s + at(p)[1], 0) / projects.length
  const x0 = Math.min(...projects.map((p) => at(p)[0] - coast(p))) - 3
  const x1 = Math.max(...projects.map((p) => at(p)[0] + coast(p))) + 3
  const z0 = Math.min(...projects.map((p) => at(p)[1] - coast(p))) - 5
  const z1 = Math.max(...projects.map((p) => at(p)[1] + coast(p))) + 6
  const grid = []
  for (let x = Math.ceil(x0 / 10) * 10; x < x1; x += 10) grid.push(`M${x} ${z0}V${z1}`)
  for (let z = Math.ceil(z0 / 10) * 10; z < z1; z += 10) grid.push(`M${x0} ${z}H${x1}`)

  return (
    <figure className="chart" aria-hidden="true">
      <svg viewBox={`${x0} ${z0} ${x1 - x0} ${z1 - z0}`}>
        <path className="grid" d={grid.join('')} />
        <polyline className="route" points={projects.map((p) => at(p).join(',')).join(' ')} />
        {projects.map((p) => {
          const [x, z] = at(p)
          const r = coast(p)
          const above = z < cz
          return (
            <a
              key={p.slug}
              className="isle"
              data-s={p.slug}
              href={`#p-${p.slug}`}
              tabIndex={-1}
              onClick={(e) => {
                const card = document.getElementById(`p-${p.slug}`)
                if (!card) return
                e.preventDefault()
                glide(card, 'smooth')
              }}
            >
              <circle className="shoal" cx={x} cy={z} r={r + 1.6} />
              <circle className="land" cx={x} cy={z} r={r} />
              {/* The ring after the logo, so that what lights is drawn over its edge. */}
              {p.logo && <image href={p.logo} x={x - DISC} y={z - DISC} width={DISC * 2} height={DISC * 2} />}
              <circle className="disc" data-logo={!!p.logo || undefined} cx={x} cy={z} r={DISC} />
              {!p.logo && (
                <text className="letter" x={x} y={z} data-wide={(LABEL.get(p.slug)?.length ?? 1) > 1 || undefined}>
                  {LABEL.get(p.slug)}
                </text>
              )}
              <text className="name" x={x} y={above ? z - r - 2.2 : z + r + 3.4}>
                {`${pad(p.order)} ${p.title}`}
              </text>
            </a>
          )
        })}
        <g className="rose" transform={`translate(${x1 - 3.5} ${z0 + 5})`}>
          <path d="M0-3 .8 0 0-.6-.8 0Z" />
          <path d="M0 3 .8 0 0 .6-.8 0Z" opacity=".35" />
          <text y="-3.8">N</text>
        </g>
        <g className="scale" transform={`translate(${x1 - 16} ${z1 - 2.5})`}>
          <path d="M0-.5V.5M0 0H10M10-.5V.5" />
          <text x="11" y=".45">{`${10 * STRETCH} m`}</text>
        </g>
      </svg>
    </figure>
  )
}

/**
 * One project. The whole card is its title's link (`h2 a::after` covers it) and
 * the ways out sit above that on their own layer. The link asks for a view
 * transition and the card names itself `study` while it runs — `<main>` carries
 * that name on the case study, so the card grows into the page the way the
 * world's panel does. `useViewTransitionState` is what puts the name on this
 * card and no other, for the length of the transition and no longer.
 */
function Entry({ p, locale }: { p: Project; locale: Locale }) {
  const t = STRINGS[locale]
  const to = `/${locale}/work/${p.slug}`
  const growing = useViewTransitionState(to)

  return (
    <li className="entry" id={`p-${p.slug}`} style={growing ? { viewTransitionName: 'study' } : undefined}>
      <span className="num" aria-hidden="true">
        {pad(p.order)}
      </span>
      <div className="text">
        <h2>
          <Link to={to} viewTransition>
            {p.title}
          </Link>
        </h2>
        <p className="summary">{p.summary}</p>
        <p className="stack">
          <span className="year">{p.year}</span>
          {p.stack.map((s) => (
            <span key={s} className="chip">
              {s}
            </span>
          ))}
        </p>
        <p className="out">
          {linksOf(p).map((l) => (
            <a key={l.key} href={l.href} target="_blank" rel={l.rel}>
              {t[l.key]}
            </a>
          ))}
          {/* A real link and not a label on the card's: something that reads
              as a link and does not behave as one is a broken link. Out of the
              tab order and the accessibility tree, because the title already
              is this link for both — this one is for the pointer. */}
          <Link to={to} viewTransition className="go" tabIndex={-1} aria-hidden="true">
            {t.readCaseStudy} →
          </Link>
        </p>
      </div>
      {p.sig && <div className="glyph" aria-hidden="true" dangerouslySetInnerHTML={{ __html: p.sig }} />}
    </li>
  )
}

/** The sea with no script, printed by the build and left alone by the browser.
 *  Not a loader, as the front page has: with one, going back to this page
 *  waits for its data and has lost the card it was on by the time it has it. */
const still = import.meta.env.SSR ? print(301, STILL) : ''

export default function Work() {
  const locale = useOutletContext<Locale>()
  const t = STRINGS[locale]
  const projects = PROJECTS[locale]
  // Highest number first. The chart's route keeps world order.
  const ledger = [...projects].reverse()

  // Which of the title and the cards is across the middle of the screen, and
  // which one was — the stage's two moving slides. A line at half height
  // rather than a fraction of each, so exactly one holds it at a time and a
  // tall card counts the same as a short one.
  const [[on, was], setOn] = useState<[number, number]>([0, 0])
  const head = useRef<HTMLElement>(null)
  const list = useRef<HTMLOListElement>(null)
  useEffect(() => {
    const items = [head.current, ...(list.current?.children ?? [])].filter((e): e is Element => !!e)
    // The observer's first report is where the page already is, not a scroll:
    // back or forward into the index, or a reload, lands wherever the browser
    // restores it, and the stage should be on that card rather than swipe to it
    // from the title.
    let first = true
    const seen = new IntersectionObserver(
      (hits) => {
        const jump = first
        first = false
        for (const h of hits) {
          if (!h.isIntersecting) continue
          const i = items.indexOf(h.target)
          setOn(([cur]) => (i === cur || jump ? [i, i] : [i, cur]))
        }
      },
      { rootMargin: '-50% 0px -50% 0px' },
    )
    for (const el of items) seen.observe(el)
    return () => seen.disconnect()
  }, [])

  // Back from a case study, by its arrow or its "All work" link: `state.card`
  // is the project, and its card goes back across the middle of the screen —
  // where the snap had it when the visitor went in — with its slide already on
  // stage. Before the first paint, so a view transition captures the card in
  // place and the page shrinks back into it. Not on back or forward: the
  // router restores that position itself, from its own record.
  //
  const { state } = useLocation()
  const pop = useNavigationType() === 'POP'
  const card = pop ? undefined : (state as { card?: string } | null)?.card
  useLayoutEffect(() => {
    const el = card ? document.getElementById(`p-${card}`) : null
    const i = el ? [...(list.current?.children ?? [])].indexOf(el) : -1
    if (!el || i < 0) return
    setOn([i + 1, i + 1])
    glide(el, 'instant')
  }, [card])

  /** How far down the ledger: 0 at the title, 1 at the last project. */
  const down = on / ledger.length

  // The one pairing CSS cannot write generically: this entry with that island.
  // A rule per slug, written from the content, so a sixth project lights up
  // without anyone touching the stylesheet. Slugs are CSS identifiers already.
  const lit =
    projects
      .map((p) => {
        const e = `#p-${p.slug}`
        const i = `.isle[data-s=${p.slug}]`
        return `.atlas:has(${e}:is(:hover,:focus-within),${i}:hover) :is(${e},${i}),.atlas[data-on=${p.slug}] ${i}`
      })
      .join(',') + '{--lit:1}'

  return (
    <>
      <Head title={t.workPageTitle} description={t.workDescription} />
      <style dangerouslySetInnerHTML={{ __html: lit }} />

      <div className="shore" aria-hidden="true">
        <Sea still={still} sun={{ along: -0.1 + down * 0.58, up: 1 - down * 0.42 }} />
        <Grove aside />
      </div>
      <div className="atlas" data-on={ledger[on - 1]?.slug}>
        <Stage projects={ledger} on={on} was={was} />
        <div className="reel">
          <header className="index-head" ref={head}>
            <h1>{t.workTitle}</h1>
            <p className="lede">{t.workIntro}</p>
          </header>
          {/* `reversed` so a screen reader counts down with the numbers drawn
              beside it. */}
          <ol className="ledger" reversed ref={list}>
            {ledger.map((p) => (
              <Entry key={p.slug} p={p} locale={locale} />
            ))}
          </ol>
        </div>
        <Chart projects={projects} />
      </div>
    </>
  )
}
