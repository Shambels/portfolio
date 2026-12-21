/**
 * The second jump: Space again while he is already in the air, and he does a
 * trick. Which one, how long he has for it, and how far round he is.
 *
 * Pure arithmetic and no three, so `trick.check.ts` throws him off the water
 * and off the sand in node and asserts the one thing that matters: he is the
 * right way up again before he is down.
 *
 * A trick turns the man and his board, never the craft. The heading, the
 * camera, the props and the rail all go on reading a board that is flying
 * straight, so a trick is drawn and not flown, and nothing else here knows.
 */

/**
 *   air      once round, flat: the nose goes round the horizon
 *   flip     backwards, heels over head, the board with him
 *   kickflip the board alone, over about its own length under his feet
 */
export type TrickKind = 'air' | 'flip' | 'kickflip'

export type Trick = {
  kind: TrickKind
  /** Which way round, +1 or -1. */
  way: number
  /** 0 as it starts, 1 when he is back where he was. */
  p: number
}

/** The least the second jump leaves him going up at, units a second. Less than
 *  the first (5.2), and enough of it that the shortest trick is not a blur. */
export const AIR_JUMP = 4.2
/** And what it adds to a jump still on its way up. */
export const AIR_PUSH = 1.2
/** How far clear of what is under him he has to be, or Space is a press that
 *  came late: a hull leaves every ripple by a centimetre or two. */
export const AIR_CLEAR = 0.25
/** Seconds before landing that he is round by, to have his feet under him. */
const READY = 0.14
/** The fastest he may be turned, in trips a second. It is what finishes a trick
 *  that the ground came up into, and it is a blur and not a jump. */
const FASTEST = 7

/** Pushed sideways it is the spin, that way round. Otherwise they take turns,
 *  and with the board under his arm there is only the one to do.
 *
 *  `fx, fy` is a flick of the other finger on a phone (`flick` in `stick.ts`),
 *  and it outranks the stick: across the screen is the spin that way, as
 *  steering is; up is the backflip; down the kickflip, or on foot the flip. */
export function pickTrick(n: number, side: number, afoot: boolean, fx = 0, fy = 0): { kind: TrickKind; way: number } {
  if (fx !== 0 || fy !== 0) {
    if (Math.abs(fx) >= Math.abs(fy)) return { kind: 'air', way: fx > 0 ? -1 : 1 }
    return { kind: fy > 0 || afoot ? 'flip' : 'kickflip', way: 1 }
  }
  if (Math.abs(side) > 0.5) return { kind: 'air', way: side > 0 ? -1 : 1 }
  if (afoot) return { kind: 'flip', way: 1 }
  const kind = (['flip', 'kickflip', 'air'] as const)[n % 3]!
  return { kind, way: 1 }
}

/** Seconds until something `h` over its floor and going up at `v` is down. */
export const airLeft = (v: number, h: number, g: number) =>
  (v + Math.sqrt(Math.max(v * v + 2 * g * Math.max(h, 0), 0))) / g

/**
 * A frame of it. `left` is `airLeft` now and not when he left: a roller rises
 * under him and an island arrives, so what is left of the trick is spread over
 * what is left of the air, every frame. True while there is more to do.
 */
export function stepTrick(t: Trick, dt: number, left: number): boolean {
  const rate = (1 - t.p) / Math.max(left - READY, 1e-3)
  t.p = Math.min(t.p + Math.min(rate, FASTEST) * dt, 1)
  return t.p < 1
}

/** How far round, 0 to 1: wound up and set down, quickest in the middle. */
export const turned = (p: number) => {
  const s = p * p * (3 - 2 * p)
  return p + (s - p) * 0.7
}

/** How far into it his body is, 0 to 1: folded in by a quarter of the way and
 *  opening out for the landing. */
export const tucked = (p: number) => Math.sin(Math.PI * Math.min(Math.max(p, 0), 1)) ** 0.6
