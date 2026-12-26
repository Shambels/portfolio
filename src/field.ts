import { DOCUMENTS } from './documents.ts'
import type { Hit } from './plateau.ts'

/**
 * RAG Lab's island: its 379 documents as lanterns on the water round it, each near what it is about (`tools/lanterns.py`), and whoever goes
 * among them is the question. The thirty nearest him light, the ten nearest of those hold a
 * thread to him, and if he stops they come round him and the nearest one opens. Where nothing
 * is written there is no lantern near enough, and stopping there is answered with nothing:
 * "Je ne sais pas" is a place.
 *
 * Pure: no three and no DOM. Metres from the middle of the island, not turned.
 */
export const COUNT = DOCUMENTS.length
/** What the search brings back, what the ranking keeps, and how far off each may be. */
export const FOUND = 30
export const KEPT = 10
const SEEN_FROM = 15
const HELD_FROM = 10
/** Nearer than this to nothing at all is not a question it can answer. */
const LOST = 6
/** The field, from the island's shore to past the last of them. */
export const FIELD = [15.5, 55] as const

/** Slower than this for this long is stopping; that far off, or that fast, is going. */
const STILL = { v: 1, t: 0.7 }
const GONE = { d: 3.6, v: 2.6 }
const RING = 2.5
/** Seconds from stopping to the one that opens, and to being told there is none. */
const OPENS = 1.7
/** How near the board parts them, and by how much. */
const PART = 1.25

/** Where each is off its own place, how lit it is (0, or 1 for one of the ten), and how far
 *  open. Read by `Lanterns.tsx`. */
export const OFF = new Float32Array(COUNT * 2)
export const HEAT = new Float32Array(COUNT)
export const OPEN = new Float32Array(COUNT)

export type Asked = {
  /** 'look' is going among them. */
  mode: 'away' | 'look' | 'gather' | 'open' | 'none'
  t: number; still: number
  /** The ten, nearest first, and how many there are. */
  best: number[]
  x: number; z: number
}
export const ASKED: Asked = { mode: 'away', t: 0, still: 0, best: [], x: 0, z: 0 }
/** Up to 1 while there is an answer, and while there is none. */
export const TOLD = { yes: 0, no: 0 }

const far = new Float32Array(COUNT)
const order = Array.from({ length: COUNT }, (_, i) => i)
const want = new Float32Array(COUNT * 2)
let rang = 0

/** The documents nearest a point, nearest first, by where they belong and not by where they
 *  have drifted to. */
export function nearest(x: number, z: number): { found: number[]; best: number[] } {
  for (let i = 0; i < COUNT; i++) far[i] = Math.hypot(DOCUMENTS[i]![2] - x, DOCUMENTS[i]![3] - z)
  order.sort((a, b) => far[a]! - far[b]!)
  if (far[order[0]!]! > LOST) return { found: [], best: [] }
  const found = order.slice(0, FOUND).filter((i) => far[i]! < SEEN_FROM)
  return { found, best: found.slice(0, KEPT).filter((i) => far[i]! < HELD_FROM) }
}

/**
 * A frame. `x, z` is where he is, `v` how fast, `way` which way he faces, and `on` whether he is
 * down on the water rather than over it or on his feet. `calm` moves nothing.
 */
export function stepLanterns(dt: number, x: number, z: number, v: number, way: number, on: boolean, hits: Hit[], calm = false): void {
  const a = ASKED
  const asked = a.mode !== 'away' && a.mode !== 'look'
  const r = Math.hypot(x, z)
  // Asked, he may be thrown clear of the water by a roller and still be there.
  const here = (on || asked) && r > FIELD[0] && r < FIELD[1]
  a.t += dt
  rang -= dt
  const go = (mode: Asked['mode']) => { a.mode = mode; a.t = 0 }
  if (!here) { if (a.mode !== 'away') { go('away'); a.best = []; a.still = 0 } } else if (a.mode === 'away') go('look')

  let found: number[] = []
  if (a.mode === 'look') {
    const near = nearest(x, z)
    found = near.found
    // One that was not among them has just been found: it says so, not all at once.
    const fresh = near.best.find((i) => !a.best.includes(i))
    if (fresh !== undefined && rang <= 0 && v > STILL.v) {
      hits.push({ kind: 'cite', force: 0.12, note: DOCUMENTS[fresh]![1] % 10 })
      rang = 0.16
    }
    a.best = near.best
    a.still = v < STILL.v ? a.still + dt : 0
    if (a.still > STILL.t) {
      a.x = x; a.z = z
      go('gather')
      // Round him, each the shortest way, with the nearest where he is looking.
      if (a.best.length) {
        const ring = a.best.slice(1).map((i) => {
          const b = Math.atan2(DOCUMENTS[i]![2] - x, DOCUMENTS[i]![3] - z) - way
          return { i, b: ((b % 6.2832) + 6.2832) % 6.2832 }
        }).sort((p, q) => p.b - q.b)
        want.fill(0)
        const put = (i: number, at: number, d: number) => {
          want[i * 2] = x + Math.sin(at) * d - DOCUMENTS[i]![2]
          want[i * 2 + 1] = z + Math.cos(at) * d - DOCUMENTS[i]![3]
        }
        put(a.best[0]!, way, RING * 1.15)
        ring.forEach(({ i }, k) => put(i, way + ((k + 1) / (ring.length + 1)) * 6.2832, RING))
      }
    }
  } else if (a.mode !== 'away') {
    found = nearest(a.x, a.z).found
    if (a.mode === 'gather' && a.t > OPENS) {
      go(a.best.length ? 'open' : 'none')
      hits.push(a.best.length ? { kind: 'cite', force: 1, note: 9 } : { kind: 'miss', force: 0.5 })
    }
    if (Math.hypot(x - a.x, z - a.z) > GONE.d || v > GONE.v) { go('look'); a.still = 0 }
  }

  const ask = a.mode === 'gather' || a.mode === 'open'
  const dark = a.mode === 'none' || (a.mode === 'gather' && !a.best.length)
  const lit = new Set(found), held = new Set(a.best)
  const near = here || a.mode !== 'away'
  for (let i = 0; i < COUNT; i++) {
    const heat = held.has(i) ? 1 : lit.has(i) ? 0.42 : 0
    HEAT[i]! += (heat - HEAT[i]!) * Math.min(1, dt * (heat > HEAT[i]! ? 9 : 2.6))
    const open = a.mode === 'open' && a.best[0] === i ? 1 : 0
    OPEN[i]! += (open - OPEN[i]!) * (calm ? 1 : Math.min(1, dt * 2.6))
    if (calm) continue
    let ox = 0, oz = 0, k = 1.1
    if (ask && held.has(i)) { ox = want[i * 2]!; oz = want[i * 2 + 1]!; k = 2.6 } else if (near) {
      // Out of the way of the board, to whichever side it is on already.
      const dx = DOCUMENTS[i]![2] + OFF[i * 2]! - x, dz = DOCUMENTS[i]![3] + OFF[i * 2 + 1]! - z
      const d = Math.hypot(dx, dz)
      if (d < PART) {
        const out = (PART - d) / Math.max(d, 0.05)
        ox = OFF[i * 2]! + dx * out; oz = OFF[i * 2 + 1]! + dz * out; k = 14
      }
    }
    const e = 1 - Math.exp(-k * dt)
    OFF[i * 2]! += (ox - OFF[i * 2]!) * e
    OFF[i * 2 + 1]! += (oz - OFF[i * 2 + 1]!) * e
  }
  TOLD.yes += ((a.mode === 'open' ? 1 : 0) - TOLD.yes) * Math.min(1, dt * 3)
  TOLD.no += ((dark ? 1 : 0) - TOLD.no) * Math.min(1, dt * 4)
}
