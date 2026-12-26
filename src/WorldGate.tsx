import {
  Suspense, createContext, lazy, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState,
  type ReactNode,
} from 'react'
import { useLocation, useNavigate } from 'react-router'
import { SOURCE_LOCALE, STRINGS, isWorldPath, localeOf, slugOf } from './i18n'
import { STATS, summary } from './stats'
import surferFull from './models/surfer.glb?url'
import surferPhone from './models/surfer.phone.glb?url'
import surfboardUrl from './models/surfboard.glb?url'
import palmUrl from './models/palm.glb?url'
import mineUrl from './models/mine.glb?url'
import easelUrl from './models/easel.glb?url'
import boardUrl from './models/board.glb?url'
import memojoUrl from './models/memojo.glb?url'
import sudokuUrl from './models/sudoku.glb?url'
import tabloUrl from './models/tablo.glb?url'
import pianowUrl from './models/pianow.glb?url'
import { Curtain } from './Curtain'
import { hdPicked, pickHd } from './hd'

/** Invariant 3 and the bundle budget in one line: the canvas is a chunk that is
 *  fetched the first time a route wants it, and after that it never unmounts. */
const scene = () => import('./Scene')
const Scene = lazy(scene)

/** `PHONE` in `device.ts`, which is in the canvas's chunk. */
const isPhone = () => {
  if (hdPicked()) return false
  const tier = new URLSearchParams(window.location.search).get('tier')
  return tier ? tier === 'phone' : window.matchMedia('(hover: none) and (pointer: coarse)').matches
}

/**
 * The three files that are in front of the visitor when the world opens, asked
 * for along with its code. The canvas asks for them itself, but only once its
 * code has arrived, started and drawn a frame, which on a phone was two seconds
 * after it could have. Same request, so it is answered by this one.
 *
 * Nothing is shown until the landmarks are in as well (`Opening`), so they are
 * asked for too, after. Only URLs: nothing is in this chunk but strings.
 */
const LANDMARK_FILES = [mineUrl, easelUrl, boardUrl, memojoUrl, sudokuUrl, tabloUrl, pianowUrl]
const fetchFiles = () => {
  for (const href of [isPhone() ? surferPhone : surferFull, surfboardUrl, palmUrl, ...LANDMARK_FILES]) {
    if (document.head.querySelector(`link[href="${href}"]`)) continue
    // By hand: React's own `preload` does nothing until React has started.
    const link = document.createElement('link')
    link.rel = 'preload'
    link.as = 'fetch'
    link.crossOrigin = 'anonymous'
    link.fetchPriority = 'low' // than the code, without which they are no use
    link.href = href
    document.head.append(link)
  }
}

/** Starts on the canvas before its route does. The front page calls it when the
 *  link into the world is about to be pressed, so that the flight is spent
 *  loading; nobody who does not go near that link downloads anything. Failing
 *  is nothing: the route asks again. */
export const fetchWorld = () => {
  if (!canRenderWorld()) return
  fetchFiles()
  scene().catch(() => {})
}

/** The world's index, and the reason `/{lang}/world` no longer shows its panel.
 *  Its own chunk, for the same reason the canvas is one: the flat site never
 *  needs it. */
const MiniMap = lazy(() => import('./MiniMap'))

/** Which hull the visitor is steering. Declared here rather than in `Ship`
 *  because the menu is what sets it and the menu is in the first-route chunk —
 *  a value import from anything inside the canvas would drag the canvas in
 *  with it. `Ship` imports it back as a type, which compiles to nothing. */
export type ShipModel = 'saucer' | 'boat' | 'surfer'

/**
 * Which sea the world is on. Two states and not a dial: `calm` is the chop this
 * world has always had, and `agitated` is that same chop with a train of
 * rollers under it — taller than the ship, far apart, and made of real
 * displaced geometry rather than a normal (`Scenery`).
 *
 * Declared here for the same reason `ShipModel` is: the menu sets it, the menu
 * is in the first-route chunk, and a value import from anything inside the
 * canvas would drag the canvas in with it.
 */
export type Sea = 'calm' | 'agitated'

/** What the chrome above the routes needs to know about the world: whether it
 *  is showing, and the three settings it has. */
export type World = {
  active: boolean
  /** The slug of a case study being read full screen that the panel is what
   *  opened — null everywhere else, including the same document reached from
   *  the flat index or from a shared URL. The two ways back into the world are
   *  chrome, and chrome is the layout's. */
  reading: string | null
  sound: boolean
  toggleSound: () => void
  model: ShipModel
  setModel: (model: ShipModel) => void
  sea: Sea
  setSea: (sea: Sea) => void
  /** High definition, which loads the page again (`hd.ts`). */
  hd: boolean
  setHd: (on: boolean) => void
}

const WorldContext = createContext<World>({
  active: false, reading: null, sound: false, toggleSound: () => {},
  model: 'surfer', setModel: () => {}, sea: 'agitated', setSea: () => {}, hd: false, setHd: () => {},
})

/** Where the two remembered choices live. Namespaced, because this origin is
 *  the whole site and one day something else will want a key. */
const MODEL_KEY = 'pinchs.ship'
const SEA_KEY = 'pinchs.sea'
/** Whether the sound has been offered. */
const HEARD_KEY = 'pinchs.heard'
/** The longest anybody has been in the barrel here, seconds. */
const BARREL_KEY = 'pinchs.barrel'

/** `active` is true when the scene is showing behind this route — a route reads
 *  it to decide whether it is a page or a panel, and never asks whether WebGL
 *  exists. `sound` rides along because the menu that toggles it is chrome, and
 *  chrome is rendered by the layout, not by the world. */
export const useWorld = () => useContext(WorldContext)

let capable: boolean | undefined

/**
 * Invariant 4: no renderer, no canvas — and the Phase 2 site, which is a
 * complete site, is what is left.
 *
 * A coarse pointer used to fail here too, because touch could not steer. Phase
 * 6 gave it a thumb stick (`src/stick.ts`), so the renderer is the only
 * question left and a phone is asked exactly what a laptop is.
 */
export function canRenderWorld(): boolean {
  if (capable !== undefined) return capable
  // WebGL2, not `navigator.gpu`, even though `WebGPURenderer` prefers WebGPU:
  // the property existing is not the adapter working, and three's own fallback
  // when it does not is WebGL2. So the honest question is the one three ends up
  // asking. Every browser shipping WebGPU ships WebGL2 too.
  const gl = document.createElement('canvas').getContext('webgl2')
  gl?.getExtension('WEBGL_lose_context')?.loseContext() // probing is not a reason to hold a context
  return (capable = !!gl)
}

// A visitor who lands in the world does not wait for the page to come alive
// first, which is the only other thing that would ask.
if (typeof window !== 'undefined' && isWorldPath(window.location.pathname, window.location.search)) fetchWorld()

export function WorldGate({ children }: { children: ReactNode }) {
  const { pathname, search, state } = useLocation()
  const navigate = useNavigate()

  // Detected after mount, never during prerender: the server has no GPU and no
  // opinion about the visitor's pointer.
  const [detected, setDetected] = useState(false)
  // Which controls the HUD names. Not the mount test — that is the renderer's
  // question above — and not a width either: a coarse pointer is exactly the
  // visitor whose fingers the hint is about.
  const [touch, setTouch] = useState(false)
  // Unlike the sound below, this one is remembered: nothing in the platform
  // refuses to give a returning visitor the hull they picked. Read in the same
  // effect as the rest of the after-mount detection, and before the canvas can
  // mount — `active` needs `detected`, which is set here — so there is no frame
  // of the wrong ship to see.
  const [model, setModel] = useState<ShipModel>('surfer')
  // And the weather, for the same reason: a visitor who left the sea running and
  // came back to a millpond would have to go and find the setting again. Sound
  // is the one setting that cannot be remembered, and the note beside it says
  // why.
  const [sea, setSea] = useState<Sea>('agitated')
  const [hd, setHd] = useState(false)
  useEffect(() => {
    setDetected(canRenderWorld())
    setTouch(window.matchMedia('(pointer: coarse)').matches)
    setHd(hdPicked())
    // Reading it can throw outright where site data is blocked by policy, and
    // this effect is also what decides whether there is a world at all.
    try {
      const stored = localStorage.getItem(MODEL_KEY)
      // Named rather than cast: this is a string from the visitor's own disk,
      // and an old or hand-edited one must not become a `ShipModel` the switch
      // below has no case for.
      if (stored === 'saucer' || stored === 'boat') setModel(stored)
      // Anything else — nothing stored, or the number an earlier version of
      // this site wrote here when the setting was a slider — is the default
      // sea, which is the agitated one.
      if (localStorage.getItem(SEA_KEY) === 'calm') setSea('calm')
    } catch { /* no stored answer is a fine answer */ }
  }, [])

  const chooseModel = useCallback((m: ShipModel) => {
    setModel(m)
    try {
      localStorage.setItem(MODEL_KEY, m)
    } catch { /* as above: the setting still works, it just does not last */ }
  }, [])

  const chooseSea = useCallback((v: Sea) => {
    setSea(v)
    try {
      localStorage.setItem(SEA_KEY, v)
    } catch { /* as above */ }
  }, [])

  const active = detected && isWorldPath(pathname, search)
  const locale = localeOf(pathname) ?? SOURCE_LOCALE
  const slug = active ? slugOf(pathname) : null
  const debug = new URLSearchParams(search).has('debug')

  // The case study the panel grew into. Its URL has no `?world`, so no world
  // (`isWorldPath`), and so this is never true at the same time as `active` — it is
  // the one state that has a world to go back to and no world showing.
  //
  // A flag in the history entry rather than a guess about where the visitor came
  // from. The flat index's links are the same URL, and a document reached from
  // there, or from a URL somebody sent, is a page: nothing to close, and no
  // panel behind it to shrink into. History state survives a reload, the back
  // button and a restored tab, which is exactly as long as the claim stays true.
  const reading =
    detected && !active && (state as { world?: boolean } | null)?.world === true
      ? slugOf(pathname)
      : null

  // Sticky. Routes with no world hide the canvas and stop its frame loop; they
  // do not unmount it, so flying, altitude and camera survive a round trip
  // through the flat index.
  const [mounted, setMounted] = useState(false)
  // Both before the paint, and not after it: arriving from the front page's
  // flight, a frame of the flat page and then one of nothing would be a flash
  // in the middle of it.
  useLayoutEffect(() => { if (active) setMounted(true) }, [active])

  useLayoutEffect(() => {
    document.documentElement.classList.toggle('world', active)
    // Roaming: the world is showing and no landmark is open, which is the one
    // state with no panel — the map is the index there. A class rather than a
    // branch inside the route, so the prerendered document, the visitor with
    // JavaScript off and the one with no renderer all still get the whole page.
    document.documentElement.classList.toggle('roam', active && !slug)
    return () => document.documentElement.classList.remove('world', 'roam')
  }, [active, slug])

  const pushed = useRef(false)
  const onNear = useCallback(
    (hit: string | null) => {
      if (hit) {
        pushed.current = true
        navigate(`/${locale}/work/${hit}?world`)
        return
      }
      // Walking away pops back, so a lap of the world does not leave a history
      // of panels behind it. `idx` is React Router's own history cursor: if it
      // is missing, or this is the first entry, there is nothing of ours to pop
      // — a cold deep link is the usual case — and `/{lang}/world` replaces it
      // instead. Not `/{lang}`: that is the front page, and flying away
      // from a landmark is not a reason to leave the world.
      const idx = (window.history.state as { idx?: number } | null)?.idx ?? 0
      const back = pushed.current && idx > 0
      pushed.current = false
      if (back) navigate(-1)
      else navigate(`/${locale}/world`, { replace: true })
    },
    [locale, navigate],
  )

  // Off every time the site is loaded, and deliberately not remembered: a
  // returning visitor cannot be given sound before they have clicked anything —
  // the autoplay policy would refuse it — so a stored "on" would only ever be a
  // toggle that lies about its own state.
  const [sound, setSound] = useState(false)

  // How far it has got with making the world, and whether it is made.
  const [files, setFiles] = useState(false)
  const [open, setOpen] = useState(false)

  // Asked once, a few seconds after the world is first shown, and never again: the
  // sound is off until somebody turns it on, and behind a menu nobody would think to.
  const [nudge, setNudge] = useState(false)
  useEffect(() => {
    if (!active || !open || sound) return setNudge(false)
    try { if (localStorage.getItem(HEARD_KEY)) return } catch { return }
    const on = window.setTimeout(() => {
      setNudge(true)
      try { localStorage.setItem(HEARD_KEY, '1') } catch { /* asked again next time */ }
    }, 4000)
    const off = window.setTimeout(() => setNudge(false), 18_000)
    return () => { clearTimeout(on); clearTimeout(off) }
  }, [active, open, sound])

  // Memojo's print, once it is out: a button to keep it, for half a minute.
  const [keep, setKeep] = useState<(() => Promise<Blob>) | null>(null)
  useEffect(() => {
    let id = 0
    const printed = (e: Event) => {
      const take = (e as CustomEvent<() => Promise<Blob>>).detail
      setKeep(() => take)
      clearTimeout(id)
      id = window.setTimeout(() => setKeep(null), 30_000)
    }
    window.addEventListener('pinchs:print', printed)
    return () => {
      window.removeEventListener('pinchs:print', printed)
      clearTimeout(id)
    }
  }, [])
  const savePhoto = useCallback(async () => {
    if (!keep) return
    const url = URL.createObjectURL(await keep())
    const a = document.createElement('a')
    a.href = url
    a.download = 'memojo-pinchs.png'
    a.click()
    // Not at once: Safari has not read it yet when `click` returns.
    setTimeout(() => URL.revokeObjectURL(url), 10_000)
  }, [keep])

  // The slalom's clock, from `Life.tsx`, and the best run kept for each craft.
  type Run = { state: 'run' | 'done' | 'off'; time: number; missed: number; best?: number; record?: boolean }
  const [slalom, setSlalom] = useState<Run | null>(null)
  useEffect(() => {
    let id = 0
    const heard = (e: Event) => {
      const run = (e as CustomEvent<Run>).detail
      clearTimeout(id)
      if (run.state === 'off') return setSlalom(null)
      if (run.state === 'run') return setSlalom(run)
      const key = `pinchs.slalom.${model}`
      let best = Infinity
      try { best = Number(localStorage.getItem(key)) || Infinity } catch { /* no record to beat */ }
      const record = run.time < best
      if (record) try { localStorage.setItem(key, run.time.toFixed(2)) } catch { /* not kept */ }
      setSlalom({ ...run, best: Math.min(best, run.time), record })
      id = window.setTimeout(() => setSlalom(null), 8000)
    }
    window.addEventListener('pinchs:slalom', heard)
    return () => {
      window.removeEventListener('pinchs:slalom', heard)
      clearTimeout(id)
    }
  }, [model])
  // What the lanterns had to say (`Lanterns.tsx`). "Je ne sais pas" is what the project
  // answers, in the language it answers in.
  const [asked, setAsked] = useState<{ name?: string; others?: number; none?: true } | null>(null)
  useEffect(() => {
    const heard = (e: Event) => setAsked((e as CustomEvent<typeof asked>).detail)
    window.addEventListener('pinchs:asked', heard)
    return () => window.removeEventListener('pinchs:asked', heard)
  }, [])
  const askedLine = asked && (asked.none ? '« Je ne sais pas »' : `${asked.name}${asked.others ? ` + ${asked.others}` : ''}`)
  // And how long he was in the barrel, from `Ship.tsx`.
  const [tube, setTube] = useState<{ time: number; fell: boolean; best: number; record: boolean } | null>(null)
  // And under it, for as long as the page is white.
  const [wiped, setWiped] = useState(false)
  useEffect(() => {
    let id = 0
    const heard = (e: Event) => {
      const { time, fell } = (e as CustomEvent<{ time: number; fell: boolean }>).detail
      let was = 0
      try { was = Number(localStorage.getItem(BARREL_KEY)) || 0 } catch { /* no record to beat */ }
      if (time > was) try { localStorage.setItem(BARREL_KEY, time.toFixed(2)) } catch { /* not kept */ }
      setTube({ time, fell, best: Math.max(was, time), record: time > was })
      clearTimeout(id)
      id = window.setTimeout(() => setTube(null), 6000)
    }
    let off = 0
    const under = () => { setWiped(true); clearTimeout(off); off = window.setTimeout(() => setWiped(false), 2000) }
    window.addEventListener('pinchs:barrel', heard)
    window.addEventListener('pinchs:wipe', under)
    return () => {
      window.removeEventListener('pinchs:barrel', heard)
      window.removeEventListener('pinchs:wipe', under)
      clearTimeout(id)
      clearTimeout(off)
    }
  }, [])
  const tubeLine = tube && `${tube.fell ? `${STRINGS[locale].wipeout} · ` : ''}${STRINGS[locale].barrel} ${tube.time.toFixed(1)} s · ${tube.record ? STRINGS[locale].slalomRecord : `${STRINGS[locale].slalomBest} ${tube.best.toFixed(1)} s`}`
  const slalomLine = slalom && [
    `${STRINGS[locale].slalom} ${slalom.time.toFixed(1)} s`,
    slalom.missed ? `${STRINGS[locale].slalomMissed}: ${slalom.missed}` : '',
    slalom.state !== 'done' ? '' : slalom.record ? STRINGS[locale].slalomRecord : `${STRINGS[locale].slalomBest} ${slalom.best!.toFixed(1)} s`,
  ].filter(Boolean).join(' · ')

  const [backend, setBackend] = useState('detecting…')
  // `?debug`'s readout. `Profiler`, inside the canvas, writes `STATS` every
  // frame; this prints it twice a second. Lines rather than one string, so a
  // phone in portrait can still read all of it.
  const onFiles = useCallback(() => setFiles(true), [])
  const onOpen = useCallback(() => setOpen(true), [])
  const [perf, setPerf] = useState<string[]>([])
  useEffect(() => {
    if (!debug || !mounted) return
    const id = setInterval(() => {
      const sum = STATS.live ? summary() : null
      if (!sum) return setPerf([])
      const ms = (v: number) => `${v.toFixed(1)} ms`
      setPerf([
        `${Math.round(sum.fps)} fps · ${ms(sum.median)} median · ${ms(sum.worst)} worst 1%`,
        `gpu ${STATS.gpu === null ? 'n/a' : ms(STATS.gpu)} · ${STATS.calls} calls · ${(STATS.triangles / 1000).toFixed(0)}k tris${STATS.computes ? ` · ${STATS.computes} compute` : ''}`,
        `${STATS.width}×${STATS.height} @ ${STATS.dpr.toFixed(2)} · ${STATS.tier} tier · ${backend}`,
        STATS.frame,
        ...(STATS.off.length ? [`off: ${STATS.off.join(', ')}`] : []),
      ])
    }, 500)
    return () => clearInterval(id)
  }, [debug, mounted, backend])

  const world = useMemo<World>(
    () => ({
      active, reading, sound, toggleSound: () => setSound((s) => !s),
      model, setModel: chooseModel, sea, setSea: chooseSea, hd, setHd: pickHd,
    }),
    [active, reading, sound, model, chooseModel, sea, chooseSea, hd],
  )

  return (
    <WorldContext.Provider value={world}>
      {mounted && (
        // Decorative by construction: every word in the world is in the DOM
        // beside it (invariant 2), so there is nothing here for a screen reader
        // to lose, and nothing focusable to sit in front of the skip link.
        <div className={active ? 'stage' : 'stage off'} aria-hidden="true">
          <Suspense fallback={null}>
            <Scene
              active={active}
              model={model}
              sea={sea}
              slug={slug}
              debug={debug}
              sound={sound}
              onNear={onNear}
              onBackend={setBackend}
              open={open}
              onFiles={onFiles}
              onOpen={onOpen}
            />
          </Suspense>
          <Curtain at={open ? 1 : files ? 0.95 : backend === 'detecting…' ? 0.25 : 0.5} />
        </div>
      )}

      {children}

      {/* Names the controls, and nothing more — the sound moved into the menu,
          so the world has no focusable element of its own and this line eats no
          pointer events at all. */}
      {/* Bottom right, and the only focusable thing the world puts on the
          screen: a top view with a letter per project and the ship's arrow on
          it. Invariant 5 — with the panel gone, these letters are the keyboard
          path to a landmark, and the menu's work index is the other one.

          Up at a landmark too, which is what the panel moving to the left
          bought: a column down one side and a map in the other corner no longer
          want the same space. Where the panel is a sheet instead — a narrow
          window, and touch — one rule in `index.css` hides it. */}
      {active && (
        <Suspense fallback={null}>
          <MiniMap locale={locale} slug={slug} />
        </Suspense>
      )}

      {active && wiped && <div className="whitewash" aria-hidden="true" />}

      {active && nudge && !keep && (
        <div className="snap nudge">
          <button type="button" onClick={(e) => { e.currentTarget.blur(); setSound(true); setNudge(false) }}>
            <svg viewBox="0 0 16 16" width="15" height="15" aria-hidden="true" focusable="false">
              <path d="M2 6v4h2.6L8.4 13V3L4.6 6Z" fill="currentColor" />
              <path d="M10.6 5.4a3.6 3.6 0 0 1 0 5.2M12.4 3.4a6.4 6.4 0 0 1 0 9.2" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
            </svg>
            {STRINGS[locale].soundNudge}
          </button>
          <button type="button" aria-label={STRINGS[locale].dismiss} onClick={(e) => { e.currentTarget.blur(); setNudge(false) }}>×</button>
        </div>
      )}

      {active && keep && (
        // Blurred once pressed, or the space bar he jumps with would press it again.
        <button type="button" className="snap" onClick={(e) => { e.currentTarget.blur(); void savePhoto() }}>
          {STRINGS[locale].savePhoto}
        </button>
      )}

      {active && (
        <>
          {(slalomLine || tubeLine || askedLine) && <p className={slug ? 'slalom beside' : 'slalom'} aria-hidden="true">{slalomLine || tubeLine || askedLine}</p>}
          {/* Read out once, at the finish, and not ten times a second. */}
          <p className="said" role="status">{slalom?.state === 'done' ? slalomLine : tubeLine || askedLine || ''}</p>
        </>
      )}

      {active && debug && perf.length > 0 && (
        <pre className="perf">{perf.join('\n')}</pre>
      )}

      {active && (
        <p className="hud">
          {/* Six sentences: two per craft, because the phone has no shift and
              the boat has nothing for Space to do. Naming a key that does
              nothing is worse than a shorter hint — which is why the surfer's
              two grew Space back the moment he had a jump to put on it. */}
          {model === 'saucer'
            ? touch ? STRINGS[locale].worldControlsTouch : STRINGS[locale].worldControls
            : model === 'boat'
              ? touch ? STRINGS[locale].worldControlsBoatTouch : STRINGS[locale].worldControlsBoat
              : touch ? STRINGS[locale].worldControlsSurferTouch : STRINGS[locale].worldControlsSurfer}
        </p>
      )}
    </WorldContext.Provider>
  )
}
