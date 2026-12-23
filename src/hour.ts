import * as THREE from 'three/webgpu'
import { uniform } from 'three/tsl'
import { themeNow } from './theme'

/**
 * The hour in the world. By day it is the golden hour it has always been, with
 * the sun sixteen degrees up; in the site's dark it is the last of the sunset,
 * the sun nearly on the water and the sky the front page's own night
 * (`--sky-1` to `--sky-4` under `.home` in `index.css`).
 *
 * It is the site's theme and not a setting of its own (`theme.ts`), so the sun and
 * moon in the top bar move it, and it takes two seconds as the front page's does.
 *
 * Whatever has a colour for each end asks for it here — `tone`, `level` — and gets
 * a uniform. They are all moved together, on the CPU, once a frame while the hour
 * is turning and not at all while it is not, so a second hour is not one more
 * instruction in any shader.
 */

type RGB = readonly [number, number, number]
const TURN = 2 // seconds, `--day`'s in the stylesheet
const REDUCED = window.matchMedia('(prefers-reduced-motion: reduce)').matches

/** 0 by day and 1 at dusk, along the turn and eased. */
let at = themeNow() === 'dark' ? 1 : 0
const eased = () => at * at * (3 - 2 * at)
/** How far into the dusk it is, for what is lit then. */
export const dusk = eased

const VECTORS: { v: THREE.Vector3; day: RGB; dusk: RGB }[] = []
const LEVELS: { u: { value: number }; day: number; dusk: number }[] = []
const mixed = (t: (typeof VECTORS)[number], k: number) =>
  t.v.set(t.day[0] + (t.dusk[0] - t.day[0]) * k, t.day[1] + (t.dusk[1] - t.day[1]) * k, t.day[2] + (t.dusk[2] - t.day[2]) * k)

/** The same colour as numbers, for what is not a shader: a light. */
export function hue(day: RGB, dusk: RGB): THREE.Vector3 {
  const t = { v: new THREE.Vector3(), day, dusk }
  VECTORS.push(t)
  return mixed(t, eased())
}
/** A colour, linear, by day and at dusk. */
export const tone = (day: RGB, dusk: RGB) => uniform(hue(day, dusk)) as unknown as THREE.Node<'vec3'>
/** And a number. */
export function level(day: number, dusk: number): THREE.Node<'float'> {
  const u = uniform(day + (dusk - day) * eased())
  LEVELS.push({ u, day, dusk })
  return u as unknown as THREE.Node<'float'>
}

/** Where the sun is: over the visitor's left shoulder as he starts, at either
 *  hour (`Scenery.tsx` says why), and lower at dusk. */
const HIGH = [-0.66, 0.27, 0.7] as const
const LOW = [-0.66, 0.075, 0.7] as const
export const SUN = new THREE.Vector3()
export const sunDir = uniform(SUN) as unknown as THREE.Node<'vec3'>

/** What the sun and the fill put on a white wall square to them, over π: read by
 *  `toon()` as they are and by the scene's two lights (`Scenery.tsx`). */
export const SUNLIGHT = { day: [0.955, 0.57, 0.275], dusk: [0.86, 0.31, 0.13] } as const
export const SHADE = { day: [0.25, 0.23, 0.43], dusk: [0.135, 0.115, 0.27] } as const

/** How much of the sun gets through: less under a shower (`weather.ts`). */
export const SUNNY = uniform(1)

/** On something that is drawn in its own colour and not lit: how much of it is
 *  left when the light goes. */
export const DIM = tone([1, 1, 1], [0.5, 0.42, 0.62])

const put = () => {
  const k = eased()
  for (const t of VECTORS) mixed(t, k)
  for (const l of LEVELS) l.u.value = l.day + (l.dusk - l.day) * k
  SUN.set(HIGH[0], HIGH[1] + (LOW[1] - HIGH[1]) * k, HIGH[2]).normalize()
}
put()

/** Once a frame. True while anything has moved. */
export function stepHour(delta: number): boolean {
  const to = themeNow() === 'dark' ? 1 : 0
  if (at === to) return false
  // A frame this long is the world coming back from another page, and what
  // happened there was not something to watch here.
  const step = REDUCED || delta > 0.5 ? 1 : delta / TURN
  at = at < to ? Math.min(at + step, to) : Math.max(at - step, to)
  put()
  return true
}
