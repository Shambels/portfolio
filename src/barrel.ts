/**
 * The big one: a wave sixteen metres high that stands up over a reef a long way out
 * to the west, further than anything else, and breaks from its middle toward both its
 * ends. As arithmetic: `swell()` adds it to the sea, `Break.tsx` draws it, and
 * `barrel.check.ts` rides it.
 *
 * Two halves. The wave itself (`waveAt`, `shape`, `point`) is a cross-section that
 * changes along it: a swell a long way ahead of where it is breaking, then hollow,
 * then the top thrown over and round and down until there is a pipe of air inside it,
 * and behind that white water. And the ride (`Ride`): once he is in the pipe the
 * world slows down (`PACE`) and he is on its wall and nowhere else, with the way he
 * was going to go in, up and down it to steer, and speed to be had from going down.
 */

/** Where, which way the wave goes, and the line it stands along. */
export const BREAK = { x: -305, z: -90, dx: 1, dz: 0, ax: 0, az: 1 }
export const HIGH = 16
/** Half as long as it is wide. */
export const REACH = 118
const FROM = -52
/** Units a second: in, and along itself, each way. */
export const COME = 5
export const PEEL = 13
const SET = 36 // seconds, one wave to the next
const STAND = [1.5, 9] as const // it gets up
const BREAKS = 9.5
export const DONE = BREAKS + (REACH - 16) / PEEL
const GONE = DONE + 5
/** How long a pipe there is behind the breaking, metres. */
export const TUBE = 40
/** The pipe's half width, where it is one. */
export const BORE = 7.6

const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v)
const ease = (a: number, b: number, v: number) => { const k = clamp((v - a) / (b - a), 0, 1); return k * k * (3 - 2 * k) }
const mix = (a: number, b: number, k: number) => a + (b - a) * k

/** How fast the world goes, of its own time. `Slow` in `Break.tsx` holds the clock
 *  every part of it reads to this. */
export const PACE = { k: 1 }

/** The wave at a moment: how much of it there is, how far in its crest has come, how
 *  far out along it the breaking has got, and where in its life it is. */
export type Wave = { on: number; p: number; b: number; q: number }
export const WAVE: Wave = { on: 0, p: 0, b: 0, q: 0 }
export function waveAt(t: number, out: Wave = WAVE): Wave {
  // At nought there is none, which is what a frozen sea is asked for.
  const q = t <= 0 ? 0 : t % SET
  out.q = q
  out.on = ease(STAND[0], STAND[1], q) * (1 - ease(DONE, GONE, q))
  out.p = FROM + COME * q
  out.b = -5 + PEEL * (q - BREAKS)
  return out
}

/** Its cross-section, `l` along. */
export type Shape = {
  /** Height, and the run of its front from the wall to the trough. */
  h: number; r: number
  /** 0 a swell, 1 hollow; and 0 no lip, 1 the lip down in the water. */
  hollow: number; over: number
  /** How much of it is only white water. */
  spent: number
}
const _s: Shape = { h: 0, r: 0, hollow: 0, over: 0, spent: 0 }
export function shape(w: Wave, l: number, out: Shape = _s): Shape {
  const u = Math.abs(l) - w.b
  const ends = ease(REACH, REACH - 26, Math.abs(l))
  const spent = ease(-TUBE + 4, -TUBE - 7, u)
  out.h = HIGH * w.on * ends * (u > 0 ? 0.72 + 0.28 * Math.exp(-u / 26) : 1)
  out.hollow = ease(38, 7, u) * ends
  out.over = ease(17, -1, u) * ease(0.35, 0.8, w.on * ends)
  out.r = mix(24, BORE, ease(46, 6, u))
  out.spent = spent
  return out
}

/** Round the section, from the flat behind to the flat in front: how many of each. */
const BACK = 13, LIP = 13, UNDER = 20, WALL = 15, FRONT = 5
export const ROUND = BACK + LIP + UNDER + WALL + FRONT
const LONG = 52 // how far back it runs

/** Corner `k` of the section: how far ahead of the wall, how high, and `skin`, 0 on
 *  its back, 1 inside. */
export type Point = { s: number; y: number; skin: number }
export function point(c: Shape, k: number, out: Point): Point {
  const yc = c.h * (1 - 0.52 * c.hollow) // the height the wall is upright at
  const top = c.r * c.hollow // the crest, that far ahead of the wall
  const ahead = 2 * c.r - top
  const end = Math.PI / 2 - Math.PI * c.over
  // A point on the pipe: `a` is a right angle at the top, nothing at the front of it
  // and two of them at the wall. `th` is how far in from the outside.
  const pipe = (a: number, th: number) => {
    const rx = Math.max((a > Math.PI / 2 ? top : ahead) - (a > Math.PI / 2 ? 0 : th), 0)
    out.s = top + rx * Math.cos(a)
    out.y = a >= 0 ? yc + Math.max(c.h - yc - th * c.hollow, 0) * Math.sin(a) : yc * (1 + Math.sin(a))
    if (a < 0) out.s = top + rx * (1 - 0.1 * (1 - Math.cos(a)))
  }
  if (k < BACK) {
    const t = k / (BACK - 1)
    out.s = mix(-LONG, top, 1 - (1 - t) ** 1.6)
    out.y = c.h * Math.exp(-(((out.s - top) / 21) ** 2)) * ease(-LONG, -LONG + 12, out.s)
    out.skin = 0
  } else if (k < BACK + LIP) {
    pipe(mix(Math.PI / 2, end, (k - BACK) / (LIP - 1)), 0)
    out.skin = 0
  } else if (k < BACK + LIP + UNDER) {
    const t = (k - BACK - LIP) / (UNDER - 1)
    pipe(mix(end, Math.PI, t), 0.15 + 0.95 * ease(0, 0.4, t))
    out.skin = 1
  } else if (k < BACK + LIP + UNDER + WALL) {
    wall(c, 1 - (k - BACK - LIP - UNDER) / (WALL - 1), out)
    out.skin = 1
  } else {
    const t = (k - BACK - LIP - UNDER - WALL + 1) / FRONT
    out.s = c.r + 22 * t
    out.y = 0
    out.skin = 1
  }
  // All of it come down: whatever was up there lies on one long mound.
  if (c.spent > 0) out.y = mix(out.y, 0.36 * c.h * Math.exp(-(((out.s - 5) / 11) ** 2)), c.spent)
  return out
}
/** Up the wall from the trough, 0 to 1. */
function wall(c: Shape, f: number, out: { s: number; y: number }) {
  const a = (1 - f) * (Math.PI / 2)
  const yc = c.h * (1 - 0.52 * c.hollow)
  out.s = c.r * (1 - Math.cos(a))
  // A swell's front is as steep in the middle and rounded at both ends.
  out.y = yc * mix(0.5 + 0.5 * Math.cos((Math.PI * out.s) / c.r), 1 - Math.sin(a), c.hollow)
}
/** The inside of the pipe, as he rides it: `f` 0 in the trough, 1 where the wall is
 *  upright, 1.6 on the ceiling, and less than nothing out on the flat. */
export function inside(c: Shape, f: number, out: { s: number; y: number }) {
  if (f < 0) { out.s = c.r * (1 - f); out.y = 0 }
  else if (f <= 1) wall(c, f, out)
  else {
    const yc = c.h * (1 - 0.52 * c.hollow), top = c.r * c.hollow
    const a = Math.PI - (f - 1) * (Math.PI / 1.2)
    out.s = top * (1 + Math.cos(a))
    out.y = yc + (c.h - yc - 1.1) * Math.sin(a)
  }
  return out
}

const _w: Wave = { on: 0, p: 0, b: 0, q: 0 }
const _c: Shape = { h: 0, r: 0, hollow: 0, over: 0, spent: 0 }
/** A place in the world, on the wave: along it, and ahead of its wall. */
export const local = (w: Wave, x: number, z: number) => {
  const rx = x - BREAK.x, rz = z - BREAK.z
  return { l: rx * BREAK.ax + rz * BREAK.az, s: rx * BREAK.dx + rz * BREAK.dz - w.p }
}
export const world = (w: Wave, l: number, s: number, out: { x: number; z: number }) => {
  out.x = BREAK.x + BREAK.ax * l + BREAK.dx * (w.p + s)
  out.z = BREAK.z + BREAK.az * l + BREAK.dz * (w.p + s)
  return out
}

/** The height it adds to the sea at a place, for what floats: one height a place, so
 *  it is a hill with no roof, whatever is drawn. */
export function breaker(x: number, z: number, t: number): number {
  if (Math.abs(x - BREAK.x) > 150 || Math.abs(z - BREAK.z) > REACH) return 0
  const w = waveAt(t, _w)
  if (w.on <= 0) return 0
  const { l, s } = local(w, x, z)
  const c = shape(w, l, _c)
  if (s <= -LONG || s >= Math.max(c.r, 40)) return 0
  const mound = 0.36 * c.h * Math.exp(-(((s - 5) / 11) ** 2))
  const y = s < 0
    ? c.h * Math.exp(-((s / 21) ** 2)) * ease(-LONG, -LONG + 12, s)
    : s > c.r ? 0
      : c.h * mix(0.5 + 0.5 * Math.cos((Math.PI * s) / c.r), 1 - Math.sqrt(Math.max(1 - (1 - s / c.r) ** 2, 0)), c.hollow)
  return mix(y, mound * ease(40, 25, s), c.spent)
}

/** What it does to somebody on the front of it. */
export type Surf = {
  /** 0 to 1, how much it has hold of him, and what it carries him at. */
  hold: number; vx: number; vz: number
  /** In under the lip, or under what has come down. */
  in: boolean; hit: boolean
}
export function surf(x: number, z: number, vx: number, vz: number, t: number, out: Surf): Surf {
  out.hold = out.vx = out.vz = 0
  out.in = out.hit = false
  const w = waveAt(t, _w)
  if (w.on <= 0) return out
  const { l, s } = local(w, x, z)
  if (Math.abs(l) >= REACH || s < -6 || s > 60) return out
  const c = shape(w, l, _c)
  if (c.h < 2) return out
  out.hit = c.spent > 0.35 && c.h > 5 && s > -3 && s < 14
  out.in = !out.hit && c.over > 0.42 && s > -2 && s < c.r * 1.95
  // In front of it as well as on it: it draws the water up, and him with it.
  const hold = ease(-4, 0, s) * ease(c.r * 1.7, c.r * 0.9, s) * ease(2, 6, c.h)
  if (hold <= 0) return out
  const along = Math.abs(vx * BREAK.ax + vz * BREAK.az)
  const line = clamp((c.r * 0.62 - s) * 0.8, -3, 3) * ease(2.5, 5, along)
  out.hold = hold
  out.vx = BREAK.dx * (COME + line) * hold
  out.vz = BREAK.dz * (COME + line) * hold
  return out
}

// ---------------------------------------------------------------- the ride

/** Seconds of it, his and not the world's. */
export const LASTS = 20
/** And of coming out at the end. */
export const OUT = 2.6
/** How far back in the pipe the white water has him, and how far on is its mouth. */
const CAUGHT = -29
const MOUTH = 1.5
/** How far up the wall the lip takes him over. */
const THROWN = 1.2

export type Ride = {
  /** 'in' for as long as he is on the wall, 'out' while he is coming out of the
   *  mouth, 'fell' for a moment after he has not. */
  mode: 'off' | 'in' | 'out' | 'fell'
  /** Seconds of it, and of this mode of it. */
  t: number; m: number
  /** Which way along it. */
  dir: 1 | -1
  /** How far up the wall, which way up it he is pointing, and his speed, of 1. */
  f: number; turn: number; v: number
  /** Ahead of the breaking, metres. */
  u: number
  /** What the world's clock was put down to. */
  slow: number
}
export const RIDE_IN: Ride = { mode: 'off', t: 0, m: 0, dir: 1, f: 0.3, turn: 0, v: 1, u: -8, slow: 1 }

/** Whether there is enough of it left to be worth going in for. */
export const room = (t: number) => DONE - 0.2 - waveAt(t, _w).q
/** In he goes, the way he was going. */
export function enter(r: Ride, x: number, z: number, vx: number, vz: number, t: number): void {
  const w = waveAt(t, _w)
  const { l, s } = local(w, x, z)
  const along = vx * BREAK.ax + vz * BREAK.az
  r.mode = 'in'
  r.t = r.m = 0
  // Straight at it, he goes the way that half of it is breaking. It is the same wave
  // both ways from the middle, so one heading back toward it is on the other half.
  r.dir = (Math.abs(along) > 1.2 ? along : l) < 0 ? -1 : 1
  r.f = clamp(1 - s / BORE, 0.1, 0.7)
  r.turn = 0
  r.v = 1
  r.u = clamp(Math.abs(l) - w.b, -16, -4)
  // The rest of the wave's life, spread over the length of the ride.
  r.slow = clamp(room(t) / (LASTS + OUT * 0.4), 0.1, 0.5)
}

/**
 * A moment of it. `dt` is the visitor's own time. `up` is his push toward the wall, 1
 * to -1. Going up it costs him speed and going down gives it back; slower than the
 * wave he slides back toward the white water, faster and he runs on to the mouth.
 */
export function stepRide(r: Ride, dt: number, up: number): void {
  if (r.mode === 'off') return
  r.t += dt
  r.m += dt
  const go = (mode: Ride['mode']) => { r.mode = mode; r.m = 0 }
  if (r.mode === 'fell') { if (r.m > 1.9) go('off'); return }
  if (r.mode === 'out') {
    // It spits him out: along, down to the bottom of it, and level.
    r.u += (4 + 22 * (r.m / OUT)) * dt
    r.f += (0.12 - r.f) * (1 - Math.exp(-1.8 * dt))
    r.turn *= Math.exp(-3 * dt)
    r.v += (1.6 - r.v) * (1 - Math.exp(-2 * dt))
    if (r.m > OUT) go('off')
    return
  }
  const late = r.t / LASTS
  // Left alone he finds a line half way up; pushed, he turns off it. The
  // wall is not smooth, and gets less so.
  const bump = (Math.sin(r.t * 2.3) * 0.6 + Math.sin(r.t * 3.7 + 1)) * 0.07 * (0.3 + late)
  const want = up ? up * 0.85 : clamp((0.52 - r.f) * 1.5, -0.5, 0.5)
  r.turn += (want + bump - r.turn) * (1 - Math.exp(-(up ? 4.2 : 2.4) * dt))
  const climb = Math.sin(r.turn)
  // The water is running up the wall, and low on it that is most of what lifts him.
  const f = Math.max(r.f + climb * (climb > 0 ? 0.44 + 0.4 * ease(0.45, 0, r.f) : 0.44) * r.v * dt, -0.12)
  // More to be had going down than it costs to go up: that is what pumping is. And
  // at the bottom there is no more down, whichever way he points it.
  const drop = f > -0.12 ? -climb : 0
  r.v += (drop * (climb > 0 ? 0.55 : 0.95) - (r.v - 1) * 0.34) * dt
  // Out on the flat there is nothing pushing him.
  if (f < 0) r.v -= 0.5 * dt
  r.v = clamp(r.v, 0.5, 1.75)
  r.f = f
  // The pipe comes on a little faster than anybody standing still in it, and more so
  // as it goes.
  r.u += (r.v * Math.cos(r.turn) ** 0.3 - 1.03 - 0.1 * late) * 7 * dt
  if (r.u > MOUTH) r.u += (MOUTH - r.u) * (1 - Math.exp(-3 * dt))
  if (r.f > THROWN || r.u < CAUGHT) return go('fell')
  if (r.t >= LASTS) go('out')
}
/** How near the white water is to having him, 0 to 1. */
export const danger = (r: Ride) => (r.mode === 'in' ? Math.max(ease(-14, CAUGHT, r.u), ease(0.85, THROWN, r.f)) : 0)
