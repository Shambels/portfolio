import { FALL, FALL_BEARING, fallLip } from './falls.ts'
import { ISLES } from './isles.ts'
import { AXIS, stairExit, stairPortal } from './stairs.ts'

/**
 * The garden at the top of the crag's stair: where it is, and what is in it. A
 * spring that runs over the rim and is the waterfall; a ring of eight flat stones
 * round it, one an island, each with a note, that light once their island has been
 * visited; a bench to the open sea; two lanterns and a tree the wind has had.
 *
 * Its own space: +z is out over the edge, and the floor is 0. No three, so
 * `garden.check.ts` walks round it in node. `Spring.tsx` draws it. (Not
 * `Garden.tsx`: macOS cannot tell that from this.)
 */

const isle = ISLES.find((i) => i.id === FALL.isle)!
const G = isle.garden!
const phi = FALL_BEARING + G.phi
const x = AXIS.x + Math.cos(phi) * G.r
const z = AXIS.z + Math.sin(phi) * G.r
const yaw = Math.atan2(Math.cos(phi), Math.sin(phi))
const c = Math.cos(yaw), s = Math.sin(yaw)

export const GARDEN = { x, z, y: G.y, yaw, rad: G.rad }
export const gardenToWorld = (lx: number, lz: number): [number, number] => [x + lx * c + lz * s, z - lx * s + lz * c]
export const gardenToLocal = (wx: number, wz: number): [number, number] =>
  [(wx - x) * c - (wz - z) * s, (wx - x) * s + (wz - z) * c]
/** Whether somebody at `wx, wz`, his feet at `y`, is in it. */
export const inGarden = (wx: number, wz: number, y: number) => Math.hypot(wx - x, wz - z) < G.rad + 0.3 && Math.abs(y - G.y) < 2

/** How far behind him the camera can be, of the `most` it would like, looking along
 *  `bearing`: he comes out with his back to six metres of rock, and from over the top of
 *  that he cannot be seen. As much as there is clear, and never on his shoulders. */
export function roomBehind(wx: number, wz: number, bearing: number, most: number, ground: (x: number, z: number) => number): number {
  let d = 1.7
  while (d < most && ground(wx - Math.sin(bearing) * (d + 0.5), wz - Math.cos(bearing) * (d + 0.5)) < G.y + 0.6) d += 0.25
  return Math.min(d, most)
}

/** The spring, and where it leaves. */
export const POOL = { x: 1.0, z: -0.15, r: 0.8 }
const lip = fallLip(0)
const [ox, oz] = gardenToLocal(lip.x, lip.z)
export const OUT = { x: ox, z: oz }

export const STONES = 8
export const STONE = { ring: 1.72, r: 0.42 }
/** Stone `i`, evenly round the spring, with the stream between two of them. */
export function stone(i: number): { x: number; z: number } {
  const a = Math.atan2(OUT.z - POOL.z, OUT.x - POOL.x) + ((i + 0.5) / STONES) * Math.PI * 2
  return { x: POOL.x + Math.cos(a) * STONE.ring, z: POOL.z + Math.sin(a) * STONE.ring }
}
/** Which of them is under a foot at a point of it, or -1. */
export function stoneAt(lx: number, lz: number): number {
  for (let i = 0; i < STONES; i++) {
    const q = stone(i)
    if (Math.hypot(lx - q.x, lz - q.z) < STONE.r + 0.08) return i
  }
  return -1
}

/** Facing out, and at the edge, with the camera let go over his right shoulder: toward
 *  the big wave, and the sun going down on the other hand. */
export const BENCH = { x: -1.0, z: 2.75, h: 0.46, wide: 1.5 }
export const TREE = { x: 2.55, z: -2.45, r: 0.2 }
export const LANTERNS = [{ x: -2.55, z: 2.2 }, { x: 0.75, z: -2.75 }] as const

/** The way in, from the stair, and the way down. */
export const IN = (() => { const p = stairPortal(), e = stairExit(); return { door: gardenToLocal(p.x, p.z), step: gardenToLocal(e.x, e.z) } })()
export const DOWN = (() => {
  const T = isle.terrace!
  const a = T.from + 0.06
  return gardenToLocal(AXIS.x + Math.cos(a) * T.r0, AXIS.z + Math.sin(a) * T.r0)
})()
