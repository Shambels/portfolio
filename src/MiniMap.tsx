import { useEffect, useRef, useState } from 'react'
import { BREAK } from './barrel'
import { Link } from 'react-router'
import { LABEL, PROJECTS } from './content'
import { COURSE, ISLES, PARTY, VIEW, isleShore, lagoonDist, SEEN } from './world'
import { GATES, GATE_GAP } from './alive'
import { SOURCE_LOCALE, STRINGS, type Locale } from './i18n'

/**
 * The world's index, since the world stopped showing one: a top view in the
 * bottom right, centred on the character and moving with it — the isle's own
 * coastline, a logo on each project island (a letter where there is none), and the character's arrow
 * turning in the middle. A project outside the window is held on the box's
 * edge in the direction it lies, so the map is also the way to it.
 *
 * DOM, not canvas — invariant 2, and the discs are links, which is how
 * invariant 5 survives the panel going away. Lazy-loaded beside `Scene` so the
 * flat site never pays for it, and it reads `VIEW` (plain numbers in
 * `world.ts`) rather than `SHIP` (a `Vector3` in the canvas chunk): a value
 * import from anything inside the canvas would drag three in with it.
 *
 * Everything below is measured from the content. A project moves in its
 * frontmatter and the map moves with it.
 */

/**
 * World units across the box, both axes — one scale, or a circular island is
 * drawn as an ellipse. The one number here that is taste rather than
 * measurement: at 120 a project island is a sixth of the box, the isle is
 * two thirds of it, and from the spawn beach the mine is in the window with
 * the other two held on its edge, a hair past it — 140 would bring all three
 * in from there, at the cost of every disc on a phone being the floor size.
 */
const SPAN = 120

/**
 * Half a logo, as a fraction of the box: every one is the same size, `.map .isle`
 * in the CSS, whatever the size of its island. Taken at the phone's map width,
 * where it is largest. The edge hold reads it.
 */
const DISC = 0.1

/** Between a held disc and the border, as a fraction of the box. */
const GAP = 0.02

/** The SVG's viewBox: the window in world units, top view — +x is right and
 *  +z is down, which is what the SVG's own y axis already is. */
const box = () => `${VIEW.x - SPAN / 2} ${VIEW.z - SPAN / 2} ${SPAN} ${SPAN}`

/**
 * The isle's coast, once, as a path in world units: `isleShore` walked round,
 * the same function the hull is pushed out of and the mesh is lathed from. 96
 * points for a coast with a seventh harmonic on it is 14 per lobe, which is
 * enough at any size this is drawn.
 */
const COAST = ISLES.map((i) => {
  const N = 96
  let d = ''
  for (let k = 0; k < N; k++) {
    const t = (k / N) * Math.PI * 2
    const r = isleShore(i, t)
    d += `${k ? 'L' : 'M'}${(i.pos[0] + Math.cos(t) * r).toFixed(2)} ${(i.pos[1] + Math.sin(t) * r).toFixed(2)}`
  }
  return { id: i.id, d: d + 'Z' }
})

/**
 * And the water inside an island that has any, because a coastline drawn round
 * a crescent is a solid blob and the whole point of that island is that you can
 * sail into the middle of it.
 *
 * Star-convex about the LAGOON's own centre even though the island is not
 * star-convex about its: from in there, every bearing crosses from water to
 * land exactly once, whether it leaves through the basin's wall or down the
 * entrance. So it is the same walk `COAST` makes, from a different middle.
 */
const LAGOON = ISLES.filter((i) => i.lagoon).map((i) => {
  const N = 96
  const cx = i.pos[0] + Math.cos(i.lagoon!.bearing) * i.lagoon!.centre
  const cz = i.pos[1] + Math.sin(i.lagoon!.bearing) * i.lagoon!.centre
  let d = ''
  for (let k = 0; k < N; k++) {
    const t = (k / N) * Math.PI * 2
    let r = i.lagoon!.radius
    for (let q = 1; q < i.radius * 1.4; q += 0.25) {
      if (lagoonDist(i, cx - i.pos[0] + Math.cos(t) * q, cz - i.pos[1] + Math.sin(t) * q) >= 0) {
        r = q
        break
      }
    }
    d += `${k ? 'L' : 'M'}${(cx + Math.cos(t) * r).toFixed(2)} ${(cz + Math.sin(t) * r).toFixed(2)}`
  }
  return { id: i.id, d: d + 'Z' }
})

/**
 * Where a project's disc goes, as a fraction of the box from its centre —
 * which is the character. Exact while the whole disc fits; past that it is
 * held inside the edge *along the line from the character to it*, so a
 * project that is north-east reads north-east and not "somewhere up". A
 * square's edge along a ray is the Chebyshev clamp: scale by the larger of
 * the two distances.
 */
function place(p: { pos: [number, number] }) {
  let dx = (p.pos[0] - VIEW.x) / SPAN
  let dz = (p.pos[1] - VIEW.z) / SPAN
  const lim = 0.5 - DISC - GAP
  const m = Math.max(Math.abs(dx), Math.abs(dz))
  const far = m > lim
  if (far) {
    dx *= lim / m
    dz *= lim / m
  }
  return { left: `${(dx + 0.5) * 100}%`, top: `${(dz + 0.5) * 100}%`, far }
}

/** The islands this visitor has been to, kept between visits. */
const SEEN_KEY = 'pinchs.visited'
function remembered(): string[] {
  try {
    const all: unknown = JSON.parse(localStorage.getItem(SEEN_KEY) ?? '[]')
    const known = new Set(PROJECTS[SOURCE_LOCALE].map((p) => p.slug))
    return Array.isArray(all) ? all.filter((s): s is string => typeof s === 'string' && known.has(s)) : []
  } catch { return [] } // blocked or garbled: an empty passport
}

/**
 * The passport: every island he has arrived at is stamped on the map, and the
 * last one sets off the fireworks (`PARTY`, played by `Life.tsx`). Returns the
 * stamps and whether the last has just been earned.
 */
function usePassport(slug: string | null) {
  const [seen, setSeen] = useState(remembered)
  const [done, setDone] = useState(false)
  // Before anything in the world asks, and again as each is stamped.
  useEffect(() => { for (const s of seen) SEEN.add(s) }, [seen])
  useEffect(() => {
    if (!slug || seen.includes(slug) || !PROJECTS[SOURCE_LOCALE].some((p) => p.slug === slug)) return
    const next = [...seen, slug]
    setSeen(next)
    try {
      localStorage.setItem(SEEN_KEY, JSON.stringify(next))
    } catch { /* the stamp lasts as long as the page does */ }
    if (next.length === PROJECTS[SOURCE_LOCALE].length) {
      PARTY.age = 0
      setDone(true)
    }
  }, [slug, seen])
  useEffect(() => {
    if (!done) return
    const id = setTimeout(() => setDone(false), 12_000)
    return () => clearTimeout(id)
  }, [done])
  return { seen, done, again: () => { PARTY.age = 0; setDone(true) } }
}

/** The inside of the telescope on the crag (`spy.ts`), and what it is on. Here because
 *  the map is what has the islands' names. */
export function Scope({ locale }: { locale: Locale }) {
  // What the telescope on the crag is on, from `Ship.tsx`: null when nobody is at it.
  const [spying, setSpying] = useState<string | null>(null)
  useEffect(() => {
    const heard = (e: Event) => setSpying((e as CustomEvent<string | null>).detail)
    window.addEventListener('pinchs:spy', heard)
    return () => window.removeEventListener('pinchs:spy', heard)
  }, [])
  if (spying === null) return null
  return (
    <div className="scope">
      <p>{PROJECTS[locale].find((p) => p.slug === spying)?.title ?? ''}</p>
    </div>
  )
}

export default function MiniMap({ locale, slug }: { locale: Locale; slug: string | null }) {
  const coast = useRef<SVGSVGElement>(null!)
  const me = useRef<HTMLDivElement>(null!)
  const wave = useRef<HTMLSpanElement>(null!)
  const discs = useRef(new Map<string, HTMLAnchorElement>())
  const { seen, done, again } = usePassport(slug)
  const total = PROJECTS[SOURCE_LOCALE].length
  const tally = `${seen.length} / ${total}`

  // One rAF loop writing a handful of properties on a handful of elements.
  // Not React state: the window moves every frame and nothing else on the
  // page does. The discs are looked up by slug rather than by index so the
  // loop does not care which locale's list rendered them.
  useEffect(() => {
    let raf = requestAnimationFrame(function tick() {
      coast.current.setAttribute('viewBox', box())
      const out = place({ pos: [BREAK.x + 20, BREAK.z] })
      wave.current.style.left = out.left
      wave.current.style.top = out.top
      wave.current.toggleAttribute('data-far', out.far)
      for (const p of PROJECTS[SOURCE_LOCALE]) {
        const el = discs.current.get(p.slug)
        if (!el) continue
        const at = place(p)
        el.style.left = at.left
        el.style.top = at.top
        el.toggleAttribute('data-far', at.far)
      }
      // The arrow is drawn pointing down, which is yaw 0 — the ship faces +z.
      // Screen y runs the other way from a rotation about Y, hence the sign.
      me.current.style.rotate = `${-VIEW.yaw}rad`
      raf = requestAnimationFrame(tick)
    })
    return () => cancelAnimationFrame(raf)
  }, [])

  return (
    <>
    {/* Outside the map, which a phone hides while a panel is open. */}
    <p className="party" role="status">{done ? STRINGS[locale].allSeen : ''}</p>
    <nav className="map" aria-label={STRINGS[locale].worldMap}>
      {/* Scenery, not a link: the isle has no route to go to. */}
      <svg ref={coast} className="coast" viewBox={box()} aria-hidden="true">
        {COAST.map((c) => (
          <path key={c.id} d={c.d} vectorEffect="non-scaling-stroke" />
        ))}
        {LAGOON.map((c) => (
          <path key={`${c.id}-lagoon`} d={c.d} vectorEffect="non-scaling-stroke" />
        ))}
        {/* The slalom's marks. */}
        {COURSE && Array.from({ length: GATES }, (_, i) => (
          <circle key={i} cx={COURSE!.x + COURSE!.ux * i * GATE_GAP} cy={COURSE!.z + COURSE!.uz * i * GATE_GAP} r={1.1} />
        ))}
      </svg>

      {PROJECTS[locale].map((p) => {
        const at = place(p)
        return (
          <Link
            key={p.slug}
            ref={(el) => {
              if (el) discs.current.set(p.slug, el)
              else discs.current.delete(p.slug)
            }}
            className="isle"
            to={`/${locale}/work/${p.slug}?world`}
            aria-current={p.slug === slug ? 'page' : undefined}
            aria-label={p.title}
            title={p.title}
            data-far={at.far || undefined}
            data-seen={seen.includes(p.slug) || undefined}
            data-wide={(LABEL.get(p.slug)?.length ?? 1) > 1 || undefined}
            style={{ left: at.left, top: at.top }}
          >
            {p.logo ? <img src={p.logo} alt="" draggable={false} /> : LABEL.get(p.slug)}
          </Link>
        )
      })}

      {/* How full the passport is. All of it, and it is the button that plays
          the fireworks again. */}
      {seen.length === total ? (
        <button type="button" className="tally" onClick={(e) => { e.currentTarget.blur(); again() }}
          aria-label={`${STRINGS[locale].islandsSeen}: ${tally}`}>★ {tally}</button>
      ) : (
        <span className="tally" aria-label={`${STRINGS[locale].islandsSeen}: ${tally}`}>{tally}</span>
      )}

      {/* The big wave. Not a link: there is no page for it, only the way to it. */}
      <span ref={wave} className="reef" aria-hidden="true">
        <svg viewBox="0 0 24 24" focusable="false">
          <path d="M2 18.5h20M2.5 15.5C6 15.5 6.5 5 14 5c4 0 6.5 2.8 6.5 5.6 0 2-1.4 3.2-3 3.2-1.300 0-2.300-.9-2.300-2.100" />
        </svg>
      </span>

      {/* Centred by the CSS: the window is drawn around the character. */}
      <div ref={me} className="me" style={{ rotate: `${-VIEW.yaw}rad` }} />
    </nav>
    <Scope locale={locale} />
    </>
  )
}
