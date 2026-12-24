import * as THREE from 'three/webgpu'
import { uniform } from 'three/tsl'
import { hourNow, nightPicked, setNight, themeNow } from './theme'

/**
 * The hour in the world. By day it is the golden hour it has always been, with
 * the sun sixteen degrees up; in the site's dark it is the last of the sunset,
 * the sun nearly on the water and the sky the front page's own night
 * (`--sky-1` to `--sky-4` under `.home` in `index.css`); and after the sunset it is
 * night, with the moon up over the islands.
 *
 * Day and dark are the site's theme, so the sun and moon in the top bar move it, and
 * it takes two seconds as the front page's does. The night is the world's own
 * (`Hour` in `theme.ts`): it comes by itself once he has had `EVENING` of sunset, over
 * `FALLS`, unless the menu says which of the two to stay in.
 *
 * Whatever has a colour for each end asks for it here — `tone`, `level` — and gets
 * a uniform. They are all moved together, on the CPU, once a frame while the hour
 * is turning and not at all while it is not, so a second hour is not one more
 * instruction in any shader, nor a third.
 */

type RGB = readonly [number, number, number]
const TURN = 2 // seconds, `--day`'s in the stylesheet
const EVENING = 240
const FALLS = 45
const PICKED = 4
const REDUCED = window.matchMedia('(prefers-reduced-motion: reduce)').matches

/** 0 by day and 1 at dusk, along the turn and eased. */
let at = themeNow() === 'dark' ? 1 : 0
if (nightPicked()) setNight(true)
/** And 0 at dusk and 1 at night. */
let deep = hourNow() === 'night' ? 1 : 0
let evening = 0
const ease = (k: number) => k * k * (3 - 2 * k)
const eased = () => ease(at)
/** How far into the dusk it is, for what is lit then, and stays lit at night. */
export const dusk = eased
/** How far into the night. */
export const night = () => ease(deep) * eased()

/** What the light has left of a colour nobody gave a night to: a third of it, and that
 *  blue. */
const LEFT: RGB = [0.3, 0.4, 0.68]
const later = (c: RGB): RGB => [c[0] * LEFT[0], c[1] * LEFT[1], c[2] * LEFT[2]]

const VECTORS: { v: THREE.Vector3; day: RGB; dusk: RGB; night: RGB }[] = []
const LEVELS: { u: { value: number }; day: number; dusk: number; night: number }[] = []
const between = (a: number, b: number, c: number, k: number, n: number) => a + (b + (c - b) * n - a) * k
const mixed = (t: (typeof VECTORS)[number], k: number, n: number) =>
  t.v.set(between(t.day[0], t.dusk[0], t.night[0], k, n), between(t.day[1], t.dusk[1], t.night[1], k, n), between(t.day[2], t.dusk[2], t.night[2], k, n))

/** The same colour as numbers, for what is not a shader: a light. */
export function hue(day: RGB, dusk: RGB, night: RGB = later(dusk)): THREE.Vector3 {
  const t = { v: new THREE.Vector3(), day, dusk, night }
  VECTORS.push(t)
  return mixed(t, eased(), ease(deep))
}
/** A colour, linear, by day, at dusk and at night. What is lit by something of its own
 *  has to say so: left out, the night is what is left of the dusk. */
export const tone = (day: RGB, dusk: RGB, night?: RGB) => uniform(hue(day, dusk, night)) as unknown as THREE.Node<'vec3'>
/** And a number, which is dusk's at night unless it says. */
export function level(day: number, dusk: number, night = dusk): THREE.Node<'float'> {
  const u = uniform(between(day, dusk, night, eased(), ease(deep)))
  LEVELS.push({ u, day, dusk, night })
  return u as unknown as THREE.Node<'float'>
}

/** Where the sun is: over the visitor's left shoulder as he starts, at either
 *  hour (`Scenery.tsx` says why), and lower at dusk. */
const HIGH = [-0.66, 0.27, 0.7] as const
const LOW = [-0.66, 0.075, 0.7] as const
/** The flat of it, which is the same all day: what the shadows are painted by. */
export const SUNWARD = { x: HIGH[0], z: HIGH[2] }
/** The moon, out past the islands from where he starts, low enough to be in the frame;
 *  and where its light is from, which is the same way and higher, or everything it fell
 *  on would be in the dark. */
const M = Math.hypot(0.64, 0.77)
export const MOON = new THREE.Vector3(0.64 / M, 0.135, 0.77 / M).normalize()
const MOONLIGHT = new THREE.Vector3(0.64 / M, 0.75, 0.77 / M).normalize()
/** Whichever of them there is light from. */
export const SUN = new THREE.Vector3()
export const sunDir = uniform(SUN) as unknown as THREE.Node<'vec3'>

/** What the sun and the fill put on a white wall square to them, over π: read by
 *  `toon()` as they are and by the scene's two lights (`Scenery.tsx`). */
export const SUNLIGHT = { day: [0.955, 0.57, 0.275], dusk: [0.86, 0.31, 0.13], night: [0.105, 0.17, 0.28] } as const
export const SHADE = { day: [0.25, 0.23, 0.43], dusk: [0.135, 0.115, 0.27], night: [0.05, 0.075, 0.165] } as const

/** How much of the sun gets through: less under a shower (`weather.ts`), and none for the
 *  moment in which it is the moon's instead (`CHANGE`). */
export const SUNNY = uniform(1)
export const CHANGE = { k: 1 }
/** And how thick the mist is (`Scenery.tsx`), for the light in it. */
export const MISTY = uniform(0)

/** On something that is drawn in its own colour and not lit: how much of it is
 *  left when the light goes. */
export const DIM = tone([1, 1, 1], [0.5, 0.42, 0.62], [0.16, 0.2, 0.38])

const put = () => {
  const k = eased(), n = ease(deep)
  for (const t of VECTORS) mixed(t, k, n)
  for (const l of LEVELS) l.u.value = between(l.day, l.dusk, l.night, k, n)
  const dark = night()
  CHANGE.k = ease(Math.min(Math.abs(dark - 0.5) * 2, 1))
  if (dark > 0.5) SUN.copy(MOONLIGHT)
  else SUN.set(HIGH[0], HIGH[1] + (LOW[1] - HIGH[1]) * k, HIGH[2]).normalize()
}
put()

/** Once a frame. True while anything has moved. `out` is that he is in the world and
 *  has the evening to spend. */
export function stepHour(delta: number, out: boolean): boolean {
  const to = themeNow() === 'dark' ? 1 : 0
  // A new day, and the evening is all still to come: the switch in the top bar.
  if (!to) { evening = 0; if (at === 0 && !nightPicked()) setNight(false) }
  else if (out && nightPicked() === null && hourNow() === 'sunset') {
    evening += Math.min(delta, 0.25)
    if (evening > EVENING) setNight(true)
  }
  const late = to && hourNow() === 'night' ? 1 : 0
  if (at === to && deep === late) return false
  // A frame this long is the world coming back from another page, and what
  // happened there was not something to watch here.
  const now = REDUCED || delta > 0.5
  const step = now ? 1 : delta / TURN
  at = at < to ? Math.min(at + step, to) : Math.max(at - step, to)
  // By itself it takes its time. Asked for, or on the way to morning, it does not.
  const fall = now ? 1 : delta / (!to ? TURN : nightPicked() === null ? FALLS : PICKED)
  deep = deep < late ? Math.min(deep + fall, late) : Math.max(deep - fall, late)
  put()
  return true
}
