/**
 * The reef break: a wave worth riding, off the home isle's north side, where the
 * water is shallow enough to stand one up. As arithmetic: `swell()` adds it to the
 * sea, so whatever floats rides it, `Break.tsx` draws it off the same numbers, and
 * `barrel.check.ts` rides it to the end.
 *
 * One wave a set. It comes in along `dx, dz`, stands up over the reef, and breaks
 * from one end: the place it is breaking runs along it (`l`) as fast as he rides, so
 * the way to stay on it is to go along the face just ahead of the white water. For a
 * few metres either side of that place the top of it is thrown out over the front
 * (`lip`), and there is room to be under it.
 */

/** Where, which way the wave goes, and which way along it it breaks. */
export const BREAK = { x: -100, z: -5, dx: 0, dz: -1, ax: 1, az: 0 }
export const HIGH = 3.8
/** Half as long as it is wide, and how far it comes. */
export const REACH = 38
const FROM = -34
/** Units a second: toward the beach, and along the wave. */
export const COME = 4.3
export const PEEL = 8.2
const SET = 23 // seconds, one wave to the next
const STAND = [1.5, 6] as const // it gets up
const BREAKS = 5.5
const DONE = BREAKS + (REACH * 2 - 4) / PEEL
const GONE = DONE + 4.5
/** How far behind the breaking the tube holds, and ahead of it the lip starts. */
const TUBE = 11
const AHEAD = 7

const ease = (a: number, b: number, v: number) => { const k = Math.min(Math.max((v - a) / (b - a), 0), 1); return k * k * (3 - 2 * k) }

/** The wave at a moment: how far in its crest is, how far along it is breaking, and
 *  how much of it there is. */
export type Wave = { on: number; p: number; b: number; broken: number }
export const WAVE: Wave = { on: 0, p: 0, b: 0, broken: 0 }
export function waveAt(t: number, out: Wave = WAVE): Wave {
  // At nought there is none, which is what a frozen sea is asked for.
  const q = t <= 0 ? 0 : t % SET
  out.on = ease(STAND[0], STAND[1], q) * (1 - ease(DONE, GONE, q))
  out.p = FROM + COME * q
  out.b = -REACH + 3 + PEEL * (q - BREAKS)
  out.broken = q > BREAKS && q < GONE ? 1 : 0
  return out
}

/** How tall it is `l` along, over the whole of `HIGH`. */
function tall(w: Wave, l: number): number {
  if (Math.abs(l) >= REACH) return 0
  const u = l - w.b
  const ends = ease(REACH, REACH - 9, Math.abs(l))
  // Lower a long way ahead of the breaking, and a bore well under half of it behind.
  const k = u > 0 ? 0.74 + 0.26 * Math.exp(-u / 13) : u > -TUBE ? 1 : 0.42 + 0.58 * Math.exp((u + TUBE) / 4)
  return w.on * ends * k
}
/** How far the front of it runs out before it is half gone: steep where it breaks. */
const front = (u: number) => (u > 0 ? 1.75 + 1.9 * ease(0, 18, u) : 1.75)

/** The water's height `l` along the wave and `s` ahead of its crest. */
export function faceAt(w: Wave, l: number, s: number): number {
  const h = tall(w, l) * HIGH
  if (h <= 0) return 0
  return s < 0 ? h * Math.exp(-((s / 6.5) ** 2)) : h * Math.exp(-((s / front(l - w.b)) ** 1.25))
}

/** How far the lip has come over there, 0 to 1. */
export function curl(w: Wave, l: number): number {
  if (!w.broken) return 0
  const u = l - w.b
  return ease(AHEAD, -0.5, u) * ease(-TUBE - 3, -TUBE + 1, u) * ease(0.55, 0.9, tall(w, l))
}
/** The lip, `v` of the way from the crest to where it comes down: thrown, so it
 *  falls as anything thrown does. */
export function lip(v: number, h: number, out: { s: number; y: number }) {
  out.s = 3.5 * v
  out.y = h + 1.15 * v - (h + 0.95) * v * v
  return out
}

const _w: Wave = { on: 0, p: 0, b: 0, broken: 0 }
/** A place in the world, on the wave: along it, and ahead of its crest. */
export const local = (w: Wave, x: number, z: number) => {
  const rx = x - BREAK.x, rz = z - BREAK.z
  return { l: rx * BREAK.ax + rz * BREAK.az, s: rx * BREAK.dx + rz * BREAK.dz - w.p }
}
/** The height it adds to the sea there, at `t`. */
export function breaker(x: number, z: number, t: number): number {
  if (Math.abs(x - BREAK.x) > 75 || Math.abs(z - BREAK.z) > 75) return 0
  const w = waveAt(t, _w)
  if (w.on <= 0) return 0
  const { l, s } = local(w, x, z)
  return s < -20 || s > 14 ? 0 : faceAt(w, l, s)
}

/** What it does to somebody on it, and whether he is in there. */
export type Surf = {
  /** 0 to 1, how much it has hold of him. */
  hold: number
  /** What it carries him at. */
  vx: number; vz: number
  /** Under the lip. */
  in: boolean
}
const _lip = { s: 0, y: 0 }
export function surf(x: number, z: number, vx: number, vz: number, t: number, out: Surf): Surf {
  out.hold = 0
  out.vx = out.vz = 0
  out.in = false
  const w = waveAt(t, _w)
  if (w.on <= 0) return out
  const { l, s } = local(w, x, z)
  const h = faceAt(w, l, s)
  // On the front of it, or as near the top of the back as makes no difference.
  const hold = ease(0.35, 1.1, h) * ease(-1.8, -0.3, s) * ease(7, 4, s)
  if (hold <= 0) return out
  out.hold = hold
  const along = vx * BREAK.ax + vz * BREAK.az
  // Along the face it helps him keep the line there is: half way down, and level
  // with the breaking or a little ahead of it. Pushed either way, he goes that way.
  const riding = ease(2.5, 5, along)
  const line = Math.max(-1.6, Math.min(1.6, (1.55 - s) * 1.3)) * riding
  const u = l - w.b
  const pace = w.broken && u < 4 && u > -TUBE ? Math.max(-1.4, Math.min(1.4, (-2.5 - u) * 0.35)) * riding : 0
  out.vx = (BREAK.dx * (COME + line) + BREAK.ax * pace) * hold
  out.vz = (BREAK.dz * (COME + line) + BREAK.az * pace) * hold
  out.in = s > 0.25 && s < 2.9 && curl(w, l) > 0.72
  return out
}
/** The underside of the lip over a point, for what must not go through it. */
export function roof(x: number, z: number, t: number): number {
  const w = waveAt(t, _w)
  if (w.on <= 0) return 1e9
  const { l, s } = local(w, x, z)
  const v = s / 3.5
  return s < 0 || v > curl(w, l) ? 1e9 : lip(v, tall(w, l) * HIGH, _lip).y
}
export const heightAt = (w: Wave, l: number) => tall(w, l) * HIGH
