/**
 * The weather that passes: now and then a warm shower comes over the sea from
 * somewhere, goes over whoever is there, and leaves a rainbow. As arithmetic, so
 * that `weather.check.ts` can wait for one in node. `Rain.tsx` draws it, the water
 * takes its rings from it (`Scenery.tsx`) and `ambience.ts` its sound.
 */

/** How wide it is, metres from the middle to where it stops raining. */
export const WIDE = 34
const FROM = 125 // how far off it starts
const PACE = 4.6 // units a second, slower than he rides
const LIFE = (FROM * 2) / PACE
const SWELLS = 8 // seconds to build, and to blow itself out
const FIRST = 75
const BETWEEN = [160, 300] as const
const BOW = 36 // seconds the rainbow stays

export type Shower = {
  /** Seconds since it began; less than nothing, until the next. */
  t: number
  x: number
  z: number
  vx: number
  vz: number
  /** How hard it is raining in it, 0 to 1, and how hard on him. */
  on: number
  here: number
  bow: number
}
export const makeShower = (): Shower => ({ t: -FIRST, x: 0, z: 0, vx: 0, vz: 0, on: 0, here: 0, bow: 0 })
/** The world's. */
export const SHOWER = makeShower()

const ease = (a: number, b: number, v: number) => { const k = Math.min(Math.max((v - a) / (b - a), 0), 1); return k * k * (3 - 2 * k) }

/** `x, z` is him. `rand` is `Math.random`, or the check's. */
export function stepShower(s: Shower, dt: number, x: number, z: number, rand: () => number): void {
  const was = s.t
  s.t += dt
  if (was < 0 && s.t >= 0) {
    // From any side, and set to go over where he is now, or nearly.
    const a = rand() * Math.PI * 2
    const wide = (rand() - 0.5) * 20
    const cx = Math.cos(a), cz = Math.sin(a)
    s.x = x + cx * FROM - cz * wide
    s.z = z + cz * FROM + cx * wide
    s.vx = -cx * PACE
    s.vz = -cz * PACE
    s.t = 0
  }
  if (s.t < 0) return
  s.x += s.vx * dt
  s.z += s.vz * dt
  s.on = ease(0, SWELLS, s.t) * (1 - ease(LIFE - SWELLS, LIFE, s.t))
  s.here = s.on * (1 - ease(WIDE * 0.72, WIDE * 1.1, Math.hypot(x - s.x, z - s.z)))
  // Behind it, once it is on its way out and not while he is in it.
  const to = s.t > LIFE * 0.6 && s.t < LIFE + BOW && s.here < 0.25 ? 1 : 0
  s.bow = to > s.bow ? Math.min(s.bow + dt / 6, 1) : Math.max(s.bow - dt / 9, 0)
  if (s.t > LIFE + BOW + 10) {
    s.on = s.here = s.bow = 0
    s.t = -(BETWEEN[0] + rand() * (BETWEEN[1] - BETWEEN[0]))
  }
}
