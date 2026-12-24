import { ground } from './isles.ts'

/**
 * The secret of the crag: on the shoulder, past the foot of the path that comes down
 * round the outside of it from the garden, somebody has set up a telescope. Whoever stops at it looks
 * through it, and it goes from island to island. As arithmetic; `spy.check.ts` makes
 * sure there is something to see. `Ship.tsx` puts the camera to it.
 */
const x = -178, z = 97.5
export const SPY = { x, z, y: ground(x, z), /** The eyepiece over the ground. */ up: 1.5 }
const NEAR = 1.25
const LEFT = 2.2
const AFTER = 0.8
const STAY = 5.2 // seconds on each
const GO = 2.6 // and between one and the next

/** Something to look at: where, how high the middle of it is, and how wide. */
export type Sight = { slug: string | null; x: number; y: number; z: number; r: number }
/** In order round the horizon. */
export const inOrder = (all: Sight[]) =>
  [...all].sort((a, b) => Math.atan2(a.x - SPY.x, a.z - SPY.z) - Math.atan2(b.x - SPY.x, b.z - SPY.z))
/** Nothing of the hill in the way, for as far as there is hill. */
export function clear(s: Sight): boolean {
  const d = Math.hypot(s.x - SPY.x, s.z - SPY.z)
  const ey = SPY.y + SPY.up
  for (let k = 0.6; k < Math.min(60, d); k += 0.4) {
    const u = k / d
    if (ground(SPY.x + (s.x - SPY.x) * u, SPY.z + (s.z - SPY.z) * u) > ey + (s.y - ey) * u) return false
  }
  return true
}

/** Whether something that spreads `wide` and stands at `px, pz`, with its top at
 *  `top`, would be in the way of any of them, or of whoever is at it. */
export function between(all: Sight[], px: number, pz: number, top: number, wide: number): boolean {
  const dx = px - SPY.x, dz = pz - SPY.z
  if (Math.hypot(dx, dz) < 1.7 + wide * 0.4) return true
  return all.some((s) => {
    const sx = s.x - SPY.x, sz = s.z - SPY.z, d = Math.hypot(sx, sz)
    const along = (dx * sx + dz * sz) / d
    if (along < 0 || along > 60) return false
    const line = SPY.y + SPY.up + ((s.y - SPY.y - SPY.up) * along) / d
    return Math.abs((dx * sz - dz * sx) / d) < wide + along * ((s.r * 1.3) / d) && top > line - 0.5
  })
}

export type Spy = { k: number; on: boolean; still: number; t: number; free: boolean }
export const makeSpy = (): Spy => ({ k: 0, on: false, still: 0, t: 0, free: true })
export function stepSpy(s: Spy, dt: number, px: number, pz: number, pace: number, asked: boolean, can: boolean, reduced: boolean): void {
  const d = Math.hypot(px - SPY.x, pz - SPY.z)
  if (d > LEFT) s.free = true
  if (s.on && (asked || !can)) { s.on = false; s.free = false }
  s.still = !s.on && s.free && can && !asked && pace < 0.35 && d < NEAR ? s.still + dt : 0
  if (s.still > AFTER) { s.on = true; s.still = 0; if (s.k === 0) s.t = 0 }
  s.k = Math.min(Math.max(s.k + (s.on ? 1 : -1) * (reduced ? 1 : dt / 0.9), 0), 1)
  if (s.on && !reduced) s.t += dt
}

/** What it is on at `t`: the direction and the angle of view, there and back again
 *  along `all`; `at` is the one it has stopped on, or -1 between two. */
export function through(all: Sight[], t: number, out: { x: number; y: number; z: number; fov: number; at: number }) {
  const n = all.length
  const round = Math.max(2 * n - 2, 1)
  const step = Math.floor(t / (STAY + GO)) % round
  const which = (i: number) => { const q = i % round; return q < n ? q : round - q }
  const u = Math.min(Math.max(((t % (STAY + GO)) - STAY) / GO, 0), 1)
  const e = u * u * (3 - 2 * u)
  const a = all[which(step)]!, b = all[which(step + 1)]!
  const dir = (s: Sight) => {
    const dx = s.x - SPY.x, dy = s.y - SPY.y - SPY.up, dz = s.z - SPY.z
    const d = Math.hypot(dx, dy, dz)
    return [dx / d, dy / d, dz / d, 2 * Math.atan((s.r * 1.5) / d) * (180 / Math.PI)] as const
  }
  const p = dir(a), q = dir(b)
  out.x = p[0] + (q[0] - p[0]) * e
  out.y = p[1] + (q[1] - p[1]) * e
  out.z = p[2] + (q[2] - p[2]) * e
  // Out a little on the way over, or it is a blur of sea.
  out.fov = p[3] + (q[3] - p[3]) * e + Math.sin(u * Math.PI) * 5
  out.at = u > 0.15 && u < 0.85 ? -1 : u <= 0.15 ? which(step) : which(step + 1)
  return out
}
