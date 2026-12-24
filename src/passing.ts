/**
 * What goes by, a long way off: a sailing boat on her way round the archipelago,
 * and three pelicans in a line, low over the water. As arithmetic;
 * `passing.check.ts` sails her all the way round. `Offing.tsx` draws them, and the
 * lighthouse.
 */

/** The home isle's bearing from the middle of the world, which she stands out for. */
const HOME = Math.atan2(-95.7, -85.8)
const turn = (a: number) => Math.atan2(Math.sin(a), Math.cos(a))
/** How far out she sails, on each bearing. */
export const outAt = (a: number) => 152 + 40 * Math.exp(-((turn(a - HOME) / 0.42) ** 2))
/** Units a second, and so about seven minutes round. */
export const SAIL = 2.3

export type Boat = { a: number; x: number; z: number; yaw: number }
export const makeBoat = (a: number): Boat => { const b = { a, x: 0, z: 0, yaw: 0 }; sail(b, 0); return b }
export function sail(b: Boat, dt: number): void {
  const e = 1e-3
  const slope = (outAt(b.a + e) - outAt(b.a - e)) / (2 * e)
  const r = outAt(b.a)
  b.a = turn(b.a + (SAIL * dt) / Math.hypot(r, slope))
  b.x = Math.cos(b.a) * r
  b.z = Math.sin(b.a) * r
  // Along her way: the circle's own direction and whatever it is drawing out.
  b.yaw = Math.atan2(slope * Math.cos(b.a) - r * Math.sin(b.a), slope * Math.sin(b.a) + r * Math.cos(b.a))
}

/** Where the lighthouse stands, and how wide its rock is. */
export const LIGHT = { x: 188, z: -128, r: 6.2, h: 15 }

/** The bell buoy, in the open water in the middle of the islands: what there is to go by
 *  when there is nothing to see. */
export const BELL = { x: 3, z: -44, r: 1.15 }
/** How far over it is at `t`, one way and the other: the sea has hold of it, and its bell
 *  goes whenever it comes back through the middle fast enough. */
export function toll(t: number): { rx: number; rz: number } {
  return { rx: Math.sin(t * 0.93) * 0.13 + Math.sin(t * 0.41 + 1) * 0.07, rz: Math.sin(t * 0.77 + 2) * 0.12 }
}

// ---------------------------------------------------------------- pelicans

export const FLOCK = 4
const FLY = 8.2 // units a second
const LONG = 15 // seconds of it
/** `t` runs up from less than nothing, like the shower's. */
export type Pass = { t: number; x: number; z: number; yaw: number }
export const makePass = (): Pass => ({ t: -22, x: 0, z: 0, yaw: 0 })

/**
 * Across in front of him, from one side to the other, and only where there is
 * nothing but water the whole way: `open` says so. They look for another day when
 * there is.
 */
export function stepPass(p: Pass, dt: number, x: number, z: number, facing: number, open: (x: number, z: number) => boolean, rand: () => number): void {
  p.t += dt
  if (p.t >= LONG) p.t = -(45 + rand() * 70)
  if (p.t < 0 || p.t - dt >= 0) return
  const side = rand() < 0.5 ? 1 : -1
  const ahead = 24 + rand() * 16
  const yaw = facing + side * (Math.PI / 2 + (rand() - 0.5) * 1.3)
  const half = (FLY * LONG) / 2
  const sx = x + Math.sin(facing) * ahead - Math.sin(yaw) * half
  const sz = z + Math.cos(facing) * ahead - Math.cos(yaw) * half
  for (let d = 0; d <= half * 2 + 12; d += 4) for (const w of [-5, 5]) {
    if (!open(sx + Math.sin(yaw) * (d - 12) + Math.cos(yaw) * w, sz + Math.cos(yaw) * (d - 12) - Math.sin(yaw) * w)) { p.t = -4; return }
  }
  p.t = 0
  p.x = sx
  p.z = sz
  p.yaw = yaw
}

/** Pelican `i`: strung out behind the first, each beating a moment after the one
 *  in front and then holding its wings out. */
export function pelican(p: Pass, i: number, out: { x: number; z: number; y: number; flap: number; k: number }) {
  const d = p.t * FLY - i * 2.7
  const w = i % 2 ? 0.7 : -0.25
  out.x = p.x + Math.sin(p.yaw) * d + Math.cos(p.yaw) * w
  out.z = p.z + Math.cos(p.yaw) * d - Math.sin(p.yaw) * w
  const q = p.t - i * 0.42
  out.y = 1.15 + Math.sin(q * 0.9) * 0.3
  // Five beats, and four seconds of glide.
  const u = ((q % 6.2) + 6.2) % 6.2
  const beating = u < 2.4 ? Math.sin((u / 2.4) * Math.PI) ** 0.5 : 0
  out.flap = 0.07 + Math.sin(u * 13) * 0.4 * beating
  // In at one end and out at the other.
  out.k = Math.min(1, Math.max(0, Math.min(p.t / 1.5, (LONG - p.t) / 1.5)))
  return out
}
