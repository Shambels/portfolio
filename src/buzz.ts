import type { Hit } from './plateau.ts'

/**
 * What of it reaches the hand. A phone that can is given a tap of a few milliseconds
 * for a landing, the rail, a key going down and whatever he runs into. It is
 * Android's: Safari has no such thing, and there it is not missed, because nothing
 * anywhere says it was there.
 *
 * As arithmetic, so that `buzz.check.ts` can hold it to being short and seldom. `Buzz`
 * in `Sound.tsx` is what asks.
 */

/** Milliseconds for the hardest of each, and what is not here is not felt: the steps,
 *  the birds, the splashes of others. */
const FELT: Partial<Record<Hit['kind'], number>> = {
  key: 14, cite: 12, tile: 10, wood: 22, metal: 38, ice: 38, rail: 24, trip: 9, shutter: 16, zap: 18, drawer: 12, burst: 14, gate: 14, miss: 40,
}
/** Between two of them at least, or it is a motor and not a tap. */
const APART = 0.07
const RAIL = 0.13

export type Buzz = { since: number; slam: number; along: number }
export const makeBuzz = (): Buzz => ({ since: 9, slam: 0, along: 0 })

/** What to feel this frame, milliseconds of it, or 0. `slam` is how hard he has come
 *  down, fading, and `grind` that he is on the rail. */
export function feel(b: Buzz, dt: number, hits: readonly Hit[], slam: number, grind: boolean): number {
  b.since += dt
  let ms = 0
  for (const h of hits) ms = Math.max(ms, (FELT[h.kind] ?? 0) * (0.45 + 0.55 * Math.min(h.force, 1)))
  if (slam > b.slam + 0.08) ms = Math.max(ms, 8 + 40 * slam)
  b.slam = slam
  // The rail is ticks: the joints of it going by.
  b.along = grind ? b.along + dt : 0
  if (b.along > RAIL) { b.along -= RAIL; ms = Math.max(ms, 6) }
  if (ms < 5 || b.since < APART) return 0
  b.since = 0
  return Math.round(ms)
}
