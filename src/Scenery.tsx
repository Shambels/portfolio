import { useLayoutEffect, useMemo, useRef } from 'react'
import * as THREE from 'three/webgpu'
import { useFrame, useThree } from '@react-three/fiber'
import {
  Fn, If, abs, cameraPosition, clamp, cos, dot, exp, float, floor, fog, fract, length, max, min, mix, normalize, oneMinus, positionLocal, positionWorld, pow, reflect, reflector, sin, smoothstep, step, time,
  uniform, vec2, vec3,
} from 'three/tsl'
import { fractal } from './noise'
import { HD, PHONE, STAGE, octaves, off } from './device'
import { lend, sunAt } from './shade'
import { flowAt } from './relief'
import { LAGOONS, SHOAL, SHOALS, SPLASH, shoal } from './world'
import { CHANGE, MISTY, MOON, SHADE, SUN, SUNLIGHT, SUNNY, hue, level, stepHour, sunDir, tone } from './hour'
import { MIST, SHOWER, WIDE } from './weather'
import { BREAK, REACH, breaker } from './barrel'
import { RUSH } from './rush'
import type { Sea } from './WorldGate'

/**
 * Sky, sun, ocean and clouds. Golden hour, committed — see BUILD-PLAN, "Open
 * questions". All of it is generated: no textures, no models, zero asset bytes.
 *
 * Not `World.tsx`: macOS cannot tell that from `world.ts`, and the import
 * resolves to the landmark data instead. Blank screen, no useful error.
 *
 * One `sky()` builds the graph for the dome, for what the water reflects and for
 * the haze the water fades into, so the horizon matches itself by construction
 * rather than by three hand-tuned colours agreeing.
 *
 * The sea has two states, which the menu switches between: **calm**, the chop
 * this world has always had, and **agitated**, which is that same chop with
 * three crossing trains of rollers under it — taller than the ship, far apart,
 * and the only thing in this world that is real geometry rather than a painted
 * normal.
 */

// Low (16 deg) and over the visitor's left shoulder.
//
// It used to be low and ahead, which put its glow and its path across the water
// in the left of every frame — and every landmark in shadow, because the camera
// never turns: it sits at a fixed offset behind the ship looking down world -Z,
// so the only surfaces it can see are the ones facing +Z, and the sun was at
// -Z. A benched rock face and a smooth one were the same flat grey (STATUS.md,
// Phase 4). Swung round to port and behind, it rakes across exactly the faces
// the visitor is looking at, and the shadow sides fall to the right of the
// frame, where they model the shape instead of hiding it.
//
// The cost, and it is the reason this was Seb's call and not a quiet fix: the
// sun disc, its glow and the glitter path on the water are all behind the
// camera now, so none of them is in frame. The warm horizon below is what is
// left of golden hour, and the fill was cut to buy the contrast back.
//
// The direction itself is `hour.ts`'s, because at dusk it is lower.

// The palette, and it is `.stage`'s in `index.css`, top to bottom: the sky here is
// `--sky` in `index.css` and these are its stops, inverted back through the
// tone mapping so that what comes out of the pipeline is the gradient the
// visitor was just looking at. #1a68a8 overhead, #8fbfd0 in the band below it,
// #f9c884 on the waterline. HAZE_WARM is over 1 in red because gold that
// survives ACES has to go in hotter than it comes out.
//
// The warm end used to be the sun's own side of the sky only, which left the
// world cool: the sun sits behind the camera (`SUN` above), so nearly every
// frame is the anti-solar half. WARM_FLOOR is the answer — the waterline is
// gold all the way round, a little hotter to port, and the world reads as the
// same evening as the page in front of it.
//
// The second of each pair is the site's dark: the front page's night sky, got back
// through the tone mapping the same way. #171a3c overhead, #5d3154, #e2734a on the water.
const ZENITH = tone([0.0198, 0.1071, 0.2628], [0.0228, 0.0248, 0.0672], [0.0052, 0.0095, 0.031])
const HAZE_COOL = tone([0.1847, 0.3781, 0.5229], [0.1188, 0.0478, 0.0999], [0.0165, 0.034, 0.086])
const HAZE_WARM = tone([2.7722, 0.4451, 0.1588], [1.05, 0.165, 0.058], [0.036, 0.082, 0.155])
/** How much of the gold the anti-solar horizon keeps. 0 is where this started,
 *  and with the sun behind the camera it was a fog bank. High enough that what
 *  is left is a hair of extra heat to port rather than a side of the sky. */
const WARM_FLOOR = level(0.92, 0.72)
/** Where the warm band gives out and the blue takes over, in `lift` below. */
const SKY_BREAK = 0.22
/**
 * The highest the frame ever looks: half the 45deg field of view, less the
 * 11.77deg the camera is pitched down by `CAM_OFFSET` — 10.73deg, and its sine
 * is what `dir.y` reads there. The whole vertical gradient of `.stage`
 * has to fit inside it. `pow(up, 0.4)` spent half its travel above the top edge
 * of the frame and left the world pale and flat; dividing by this spends all of
 * it inside the frame instead. Above 10.73deg the dome is flat zenith, which
 * only a wave steep enough to reflect it can show, and it is the right colour
 * there anyway.
 */
const SKY_TOP = 0.18621
const SUN_TINT = tone([1.0, 0.624, 0.2623], [1.35, 0.36, 0.1], [0.02, 0.035, 0.07])
/** The disc's edge, as a cosine: a sun that low is a bigger one. */
const SUN_DISC = level(0.99955, 0.9985)
const STARS = level(0, 1, 1.7)
/** How many cells of the sky have one, and how near the water they come: at dusk a few,
 *  overhead; at night a sky of them. */
const STARRY = level(0.985, 0.985, 0.955)
const STARS_FROM = level(0.1, 0.1, 0.012)
const STARS_TO = level(0.34, 0.34, 0.09)
/** The moon and what it lights: nothing until the night, and up with it. */
const MOONLIT = level(0, 0, 1)
const moonDir = uniform(MOON) as unknown as THREE.Node<'vec3'>
const CLOUD_LIT = tone([1.0, 0.7454, 0.6038], [0.652, 0.1775, 0.1515], [0.05, 0.078, 0.15])
// Pink, not grey. A cumulus at this sun angle is lit from underneath, and the
// shaded side of one takes the horizon's warmth rather than the zenith's blue.
const CLOUD_DARK = tone([0.3278, 0.1714, 0.2384], [0.0626, 0.0373, 0.0811], [0.0105, 0.0175, 0.044])
// The same white the spray is made of, so a whitecap and the foam the ship
// tears off the same water are not two different whites.
// At night there is plankton in it, and it is what lights where the water breaks.
const FOAM = tone([0.86, 0.93, 0.97], [0.405, 0.374, 0.6], [0.032, 0.15, 0.2])
// And the shallows. Water over sand is not water over four hundred metres of
// nothing: it is the sand, lit through a metre of sea. The isle is 70 m across
// with a shelf all the way round it, which is what a lagoon is and what the
// turquoise in every photograph of one actually is — so it is worth two
// colours and a distance, and the three project islands get the same fringe at
// their own scale for the same reason.
const LAGOON = tone([0.09, 0.68, 0.62], [0.0314, 0.1366, 0.1687], [0.009, 0.06, 0.098])
const SHORE_WATER = tone([0.34, 0.86, 0.76], [0.0744, 0.2378, 0.2897], [0.02, 0.105, 0.155])

// Invariant 6: nothing drifts, ripples or sparkles when motion is not wanted.
const REDUCED = window.matchMedia('(prefers-reduced-motion: reduce)').matches
const T = time.mul(REDUCED ? 0 : 1)

/** The shower, over the water: x, z, how hard in it, and how hard on him. */
const uWet = uniform(new THREE.Vector4())
const GREY = tone([0.2, 0.31, 0.4], [0.1, 0.065, 0.125])

/** The mist (`MIST` in `weather.ts`): how thick, what colour, and how high it lies. The
 *  garden on the crag is over the top of it. */
const uMist = MISTY
const MIST_COL = tone([0.5, 0.56, 0.6], [0.23, 0.12, 0.17], [0.024, 0.038, 0.07])
const MIST_TOP = 11
/** Metres of it to lose most of a thing in, at its thickest. */
const MIST_SEE = 27
const thick = (metres: THREE.Node<'float'>) => {
  const k = metres.mul(uMist).div(MIST_SEE)
  return oneMinus(exp(k.mul(k).negate()))
}
/** On everything there is (`scene.fogNode`): as much of the way to it as is in the layer. */
function mist() {
  const lo = min(cameraPosition.y, positionWorld.y), hi = max(cameraPosition.y, positionWorld.y)
  const share = clamp(float(MIST_TOP).sub(lo).div(max(hi.sub(lo), 0.05)), 0, 1)
  return fog(MIST_COL, thick(cameraPosition.distance(positionWorld).mul(share)))
}

type Vec3 = THREE.Node<'vec3'>
type Vec2 = THREE.Node<'vec2'>
type Float = THREE.Node<'float'>

/** `node` where `here`, and `other` where it is not, without working `node` out
 *  there: a branch in the shader, which `select` is not. Safe round a noise
 *  field because `fractal` reads its texture at a level it names. */
const onlyWhere = (here: THREE.Node<'bool'>, node: () => Float, other: number): Float =>
  Fn(() => {
    const v = float(other).toVar()
    If(here, () => { v.assign(node()) })
    return v
  })() as unknown as Float

/** Stylised cumulus, drawn on the sky itself — projected to a plane, so no geometry. */
function clouds(dir: Vec3) {
  const p = dir.xz.div(max(dir.y, 0.055)).mul(0.055)
  // Three octaves, two on a phone: the third is the fine curdling at the edge
  // of a cumulus, and the sky is the one surface here that is never closer
  // than half a kilometre.
  const n = fractal(vec3(p.add(vec2(T.mul(0.004), T.mul(0.002))), T.mul(0.01)), octaves(3, 2))
  // Thin out overhead and at the horizon: cumulus live in a band, and a hard
  // edge where the projection blows up would read as a seam.
  // And not under 0.055, where the projection stops and a cloud would come down to
  // the water as a block with straight sides.
  const band = smoothstep(0.045, 0.08, dir.y).mul(oneMinus(smoothstep(0.45, 0.95, dir.y)).mul(0.75).add(0.25))
  // A cloud is a shape with an edge, in two tones. The body is the lit colour;
  // where the same field, read a little toward the horizon, is thinner, is the
  // underside in the warm shadow — so every cloud has a lit top and a shaded
  // belly rather than a soft glow.
  const below = fractal(vec3(p.add(vec2(T.mul(0.004), T.mul(0.002))).add(vec2(0, 0.09)), T.mul(0.01)), octaves(3, 2))
  const cover = smoothstep(0.42, 0.45, n)
  return { cover: cover.mul(band), shade: smoothstep(0.45, 0.48, below).mul(0.75).add(0.25) }
}

/**
 * Colour of the sky in a direction. `lit: false` skips the clouds and the sun
 * disc — the cheap version, used for the water's horizon haze and for what
 * the water reflects.
 */
function sky(dir: Vec3, { lit = true } = {}): Vec3 {
  const up = clamp(dir.y, 0, 1)
  const toSun = clamp(dot(dir, sunDir), 0, 1)

  // `.stage`'s three stops, in the order it draws them. `lift` is how
  // far up the frame we are looking, 0 on the waterline and 1 at the top edge;
  // the gold band lives under `SKY_BREAK` and the blue above it, and the pale
  // stop between them is where the two ramps meet rather than a colour anyone
  // had to name.
  //
  // Warmth still falls off away from the sun — the waterline is hottest to
  // port, where the sun is — but it falls to WARM_FLOOR, not to nothing.
  const lift = clamp(up.div(SKY_TOP), 0, 1)
  const warmth = mix(WARM_FLOOR, float(1), pow(dot(dir, sunDir).mul(0.5).add(0.5), 1.8))
  const horizon = mix(HAZE_COOL, HAZE_WARM, warmth)
  let col = mix(horizon, HAZE_COOL, smoothstep(0, SKY_BREAK, lift))
  col = mix(col, ZENITH, smoothstep(SKY_BREAK, 1, lift))
  col = col.add(SUN_TINT.mul(pow(toSun, 9).mul(0.42))) // the glow, always — it is most of the look

  // And under a shower there is less of it.
  col = mix(col, GREY.mul(oneMinus(lift).mul(0.5).add(0.75)), uWet.w.mul(0.62))

  // The mist is a layer on the water, so looking up is looking out of it, and from
  // over it the sky is clear.
  const through = max(oneMinus(cameraPosition.y.div(MIST_TOP)), 0).mul(MIST_TOP).div(max(dir.y, 0.004))
  const veil = thick(through)

  if (!lit) return mix(col, MIST_COL, veil)

  // Stars, once it is dark enough for them, over the part of the sky that is: the
  // sky cut into cells, a few hundred of which have one, off centre in it.
  const cell = dir.mul(90)
  const id = floor(cell)
  const lot = (k: number) => fract(sin(dot(id, vec3(12.9898, 78.233, 37.719))).mul(43758.5453).mul(k))
  const off = length(fract(cell).sub(vec3(lot(1.7), lot(2.3), lot(3.1)).mul(0.5).add(0.25)))
  const star = step(STARRY, lot(1)).mul(oneMinus(smoothstep(0.05, 0.16, off))).mul(lot(5.3).mul(0.7).add(0.3))
  col = col.add(vec3(0.9, 0.86, 1).mul(star).mul(smoothstep(STARS_FROM, STARS_TO, dir.y)).mul(STARS))

  const c = clouds(dir)
  col = mix(col, mix(CLOUD_DARK, CLOUD_LIT, c.shade.mul(pow(toSun, 0.5).mul(0.6).add(0.4))), c.cover)
  col = col.add(SUN_TINT.mul(smoothstep(SUN_DISC, SUN_DISC.add(oneMinus(SUN_DISC).mul(0.8)), toSun).mul(1.9)).mul(oneMinus(MOONLIT)))
  // The moon: a disc with its seas on it, and a ring of light round it.
  const toMoon = clamp(dot(dir, moonDir), 0, 1)
  const seas = smoothstep(0.02, 0.09, fractal(dir.mul(46), 2)).mul(0.24)
  const disc = smoothstep(0.99945, 0.99952, toMoon)
  col = col.add(vec3(0.09, 0.15, 0.27).mul(pow(toMoon, 260).mul(0.8).add(pow(toMoon, 22).mul(0.22))).mul(MOONLIT))
  col = mix(col, vec3(0.95, 0.93, 0.8).mul(oneMinus(seas)).mul(1.25), disc.mul(MOONLIT).mul(oneMinus(c.cover.mul(0.6))))
  return mix(col, MIST_COL, veil)
}

/* ---------------------------------------------------------------------------
 * The chop.
 *
 * Three crossing swells plus a noise ripple, all in the fragment stage — this
 * part of the surface stays geometrically flat, because 15 cm of water buys a
 * silhouette the horizon hides anyway. It is in both sea states and identical
 * in them: an agitated sea is this water with rollers under it, not different
 * water.
 * ------------------------------------------------------------------------ */

const SWELL: [number, number, number, number, number][] = [
  // dirX, dirZ, frequency, amplitude, speed
  [0.86, 0.51, 0.55, 0.06, 1.1],
  [-0.42, 0.91, 0.9, 0.03, 1.5],
  [0.98, -0.19, 1.7, 0.012, 2.3],
]

/**
 * And what the calm sea does to those three. This is the sea state Seb picked
 * off the slider that used to be here — half travel, a little more water than
 * the world shipped with. `SWELL` keeps the shipped numbers and this is the
 * scale over them, so the provenance stays readable; both are constants, so the
 * shader folds them at graph-build time and neither costs a uniform.
 */
const CHOP = { amp: 1.5625, freq: 1.1, speed: 1.12 }

/* ---------------------------------------------------------------------------
 * The rollers.
 *
 * The agitated sea's one addition: big, widely spaced swells that the water
 * plane is actually *displaced* by, because a wave taller than the ship cannot
 * be a painted normal — there would be nothing to ride, and nothing to be
 * thrown off.
 *
 * Each crest is a sine raised to a power rather than a sine, which is what
 * makes them *few*: at `sharp` 9 or more a crest occupies about a sixth of a
 * wavelength and the rest is the water that was already there. `modDepth` is a
 * second, much longer wave along the crest line, so one roller is tall in
 * places and barely there in others.
 *
 * And there are **three trains, not one**, because one train is a corrugated
 * roof: every crest parallel to every other, from here to the horizon, for as
 * long as you sail. Three at spread headings, with wavelengths and speeds that
 * share no factor, cross into something with no readable direction — long
 * ridges where two agree, short pyramids where three do, and flat water in
 * between. They are summed and not maxed: a sum has the gradient of a sum,
 * which is what keeps the hull on the water the shader drew.
 *
 * The heights fall off with the wavelength, which is what the sea does. The sum
 * runs to about 3.1 at the 99th percentile of open water and peaks near 4 where
 * all three happen to agree, against a 1.9 m mast — and sits under half a metre
 * half the time, which is what makes the big ones worth waiting for.
 * ------------------------------------------------------------------------ */

const ROLLERS = [
  // angle: heading in the XZ plane, degrees. Spread unevenly on purpose — 90
  // apart three times over is its own kind of pattern.
  // len/speed: wavelength in world units, and units/sec. Cruise is 7.5, so a
  // boat can outrun the slowest; meeting the fastest head on closes at fifteen,
  // and at full sail at twenty-five, which is the jump.
  // phase: so the three do not all crest at the world's origin at t = 0.
  { angle: 20, len: 96, height: 2.6, speed: 7.6, sharp: 9, modLen: 190, modSpeed: 0.2, phase: 0 },
  { angle: 112, len: 74, height: 1.7, speed: 6.4, sharp: 10, modLen: 150, modSpeed: 0.17, phase: 2.1 },
  { angle: 218, len: 60, height: 1.1, speed: 5.6, sharp: 11, modLen: 120, modSpeed: 0.23, phase: 4.4 },
]
/** How far a crest may be cut down along its own length: 0.35 puts a roller
 *  between 0.65 and 1.0 of its height, and where the sea runs big drifts across
 *  the world over half a minute. One number for all three — it is the same sea. */
const MOD_DEPTH = 0.35

/** Everything the trains need derived, once, at module scope: the heading, the
 *  wavenumber, the along-crest axis the modulation runs on. */
const TRAINS = ROLLERS.map((r) => {
  const a = (r.angle * Math.PI) / 180
  const dir: [number, number] = [Math.cos(a), Math.sin(a)]
  const k = (2 * Math.PI) / r.len
  return { ...r, dir, q: [-dir[1], dir[0]] as [number, number], k, w: r.speed * k, qk: (2 * Math.PI) / r.modLen }
})

/** The tallest single crest, which is what `crest` below is a fraction of. */
const TALLEST = Math.max(...ROLLERS.map((r) => r.height))

/**
 * How much of the roller train is in the water right now: 0 calm, 1 agitated,
 * and everything between while a change from the menu ramps in. A hard switch
 * would pop two and a half metres of water into existence under the hull.
 *
 * The uniform drives the shader; the plain number drives `swell()` on the CPU.
 * One place writes both, which is the arrangement the boat has depended on
 * since it was built — the water it rides is the water it can see.
 */
const uRoll = uniform(0)
const SEA = { roll: 0 }
const RAMP = 0.8 // per second, exponential — a second and a half to settle

/** Read by `Sound`, which puts the same weather in the mix. */
export const seaRoll = () => SEA.roll

/* ---------------------------------------------------------------------------
 * The splash.
 *
 * A ring of foam opening on the water where a hull came down, written by `Ship`
 * into `SPLASH` and read here every frame. It is on the water rather than in
 * the particles on purpose: the spray is WebGPU-only and always has been, so
 * without this a landing on the WebGL2 fallback would be a hull stopping and
 * nothing else. The two run together where both exist.
 * ------------------------------------------------------------------------ */

/** x, z, and how hard — the position is world, the force is 0 to 1. */
const uSplash = uniform(new THREE.Vector3())
const uSplashAge = uniform(9)
const SPLASH_SPEED = 5.2 // units/sec the ring opens at
const SPLASH_LIFE = 0.9  // seconds until it is gone
const SPLASH_WIDTH = 1.3 // how thick the ring is, world units
const SPLASH_FLASH = 2.1 // radius of the white water under the hull, world units
const SPLASH_FLASH_LIFE = 0.26 // and how long that lasts — it is the impact, not the wake

/* ---------------------------------------------------------------------------
 * The lane.
 *
 * The saucer parts the sea. Under it, and along the last couple of seconds of
 * its path, the water is level: every wave, chop and roller alike, is scaled
 * down to nothing inside `PART_IN` of the path and comes back by `PART_OUT`,
 * and the path heals behind it over `PART_HEAL`. So the water directly under
 * the hull is always at the same height — sea level — whatever the sea is
 * doing, and a roller that meets the saucer splits round it.
 *
 * The path is four points, newest first, each with its own strength, written
 * by `Ship` (`PART`), and it is read twice like everything else here: by the
 * shader, which displaces and shades the water with it, and by `swell()`, so a
 * prop floating in the lane floats on the level water the visitor sees.
 * `PART_IN` is wider than the hull on purpose: the water is a vertex every
 * 3.75 units, and a lane narrower than that is a lane the mesh cannot draw.
 * ------------------------------------------------------------------------ */
export const PART_IN = 2.2
export const PART_OUT = 5
/** x, z and strength, four points, newest first. `Ship` writes it. */
export const PART = new Float32Array(12)
const uPart = [0, 1, 2, 3].map(() => uniform(new THREE.Vector3()))

/** How much of the sea is left at a world XZ: 1 out of the lane, 0 in it. */
function partAt(x: number, z: number): number {
  let k = 0
  for (let i = 0; i < 3; i++) {
    const ax = PART[i * 3]!, az = PART[i * 3 + 1]!, as = PART[i * 3 + 2]!
    const bx = PART[i * 3 + 3]!, bz = PART[i * 3 + 4]!, bs = PART[i * 3 + 5]!
    if (as <= 0 && bs <= 0) continue
    const dx = bx - ax, dz = bz - az
    const l2 = dx * dx + dz * dz
    const t = l2 > 1e-9 ? Math.min(Math.max(((x - ax) * dx + (z - az) * dz) / l2, 0), 1) : 0
    const d = Math.hypot(x - ax - dx * t, z - az - dz * t)
    if (d >= PART_OUT) continue
    const u = Math.min(Math.max((d - PART_IN) / (PART_OUT - PART_IN), 0), 1)
    k = Math.max(k, (as + (bs - as) * t) * (1 - u * u * (3 - 2 * u)))
  }
  return 1 - k
}

/** The same in TSL — the lane's `1 - k`, and the `k` for the foam on its lips. */
function laneNode(p: Vec2) {
  let k: Float = float(0)
  let lip: Float = float(0)
  for (let i = 0; i < 3; i++) {
    const a = uPart[i]!
    const b = uPart[i + 1]!
    const ab = vec2(b.x.sub(a.x), b.y.sub(a.y))
    const ap = vec2(p.x.sub(a.x), p.y.sub(a.y))
    const t = clamp(dot(ap, ab).div(max(dot(ab, ab), 1e-6)), 0, 1)
    const d = length(ap.sub(ab.mul(t)))
    const st = mix(a.z, b.z, t)
    k = max(k, st.mul(oneMinus(smoothstep(PART_IN, PART_OUT, d))))
    // The lips: where the water that was moved aside stands, just outside the
    // flat — a band of white either side of the lane.
    lip = max(lip, st.mul(smoothstep(PART_IN * 0.9, PART_IN * 1.35, d)).mul(oneMinus(smoothstep(PART_IN * 1.35, PART_OUT * 0.85, d))))
  }
  return { keep: oneMinus(k), lip }
}

/**
 * The sea on the CPU: a height and two gradients at a world XZ.
 *
 * The gradients come back apart because the hull does two different things with
 * them. The chop's slope is exaggerated before it heels the boat — 15 cm of
 * water heels a hull three degrees and reads as dead flat — and the roller's is
 * used as it is, because a roller's face is already thirty degrees and needs no
 * help.
 *
 * The noise ripple is deliberately not here: it is a slope detail at a scale no
 * hull reacts to, and the one term with no cheap CPU twin.
 *
 * `t` is the caller's, not this module's, because the caller is the only one
 * who knows whether it is honouring `prefers-reduced-motion` — pass 0 and the
 * sea is as frozen as the shader's is. It is `clock.elapsedTime` rather than
 * three's `time` node: a different clock, so the phase is off by however long
 * the renderer took to come up. On water shaded by these normals that offset is
 * not observable, and threading the node's clock back to the CPU would be a
 * uniform read per frame to fix nothing.
 *
 * Returns a shared object — read it, do not keep it.
 */
// `cy` is the chop's share of `y` — the painted water, which the mesh never
// moves — so a hull that should ride only the rollers can take it back out.
const _swell = { y: 0, dx: 0, dz: 0, rx: 0, rz: 0, cy: 0 }
export function swell(x: number, z: number, t: number) {
  let y = 0
  let dx = 0
  let dz = 0
  for (const [dirX, dirZ, freq, amp, speed] of SWELL) {
    const k = freq * CHOP.freq
    const a = amp * CHOP.amp
    const phase = x * dirX * k + z * dirZ * k + t * speed * CHOP.speed
    y += Math.sin(phase) * a
    const slope = Math.cos(phase) * a * k
    dx += slope * dirX
    dz += slope * dirZ
  }

  let cy = y

  // The rollers, and the shallows that damp them out. `h` is the train's own
  // height and `f` the island fade; the water is their product, so its gradient
  // is the product rule and not one term of it.
  let rx = 0
  let rz = 0
  if (SEA.roll > 0) {
    let h = 0
    let hx = 0
    let hz = 0
    for (const r of TRAINS) {
      const phase = (x * r.dir[0] + z * r.dir[1]) * r.k + t * r.w + r.phase
      const g = Math.sin(phase) * 0.5 + 0.5
      const gp = g ** r.sharp
      const q = (x * r.q[0] + z * r.q[1]) * r.qk + t * r.modSpeed
      const m = 1 - MOD_DEPTH + Math.sin(q) * MOD_DEPTH
      const dgp = r.sharp * g ** (r.sharp - 1) * 0.5 * Math.cos(phase) // d(g^P)/d(phase)
      const dm = MOD_DEPTH * Math.cos(q)
      h += r.height * gp * m
      hx += r.height * (dgp * r.k * r.dir[0] * m + gp * dm * r.qk * r.q[0])
      hz += r.height * (dgp * r.k * r.dir[1] * m + gp * dm * r.qk * r.q[1])
    }
    const s = shoal(x, z)
    y += h * s.f * SEA.roll
    rx = (hx * s.f + h * s.dx) * SEA.roll
    rz = (hz * s.f + h * s.dz) * SEA.roll
  }

  // The reef break (`barrel.ts`), which is geometry of its own and stands on the
  // calm the shoal round it makes. Its slope is read off its height: it is not a
  // sum of sines, and it is nowhere near most of what asks.
  const b = breaker(x, z, t)
  if (b > 1e-3) {
    const e = 0.04
    y += b
    rx += (breaker(x + e, z, t) - breaker(x - e, z, t)) / (2 * e)
    rz += (breaker(x, z + e, t) - breaker(x, z - e, t)) / (2 * e)
  }

  // The lane, last: the whole sea times how much of it is left, and the
  // product rule for the slope — the lane's own gradient read by a central
  // difference, which is exact enough and costs four reads of four points.
  // Off when the saucer is not out, which is almost always.
  if (PART[2]! > 0 || PART[5]! > 0) {
    const keep = partAt(x, z)
    if (keep < 1) {
      const e = 0.01
      const gx = (partAt(x + e, z) - partAt(x - e, z)) / (2 * e)
      const gz = (partAt(x, z + e) - partAt(x, z - e)) / (2 * e)
      dx *= keep
      dz *= keep
      rx = rx * keep + y * gx
      rz = rz * keep + y * gz
      y *= keep
      cy *= keep
    }
  }

  _swell.y = y
  _swell.cy = cy
  _swell.dx = dx
  _swell.dz = dz
  _swell.rx = rx
  _swell.rz = rz
  return _swell
}

/**
 * The one thing that can go quietly wrong here: a term whose height and slope
 * do not belong to each other, which used to mean a sea shaded differently from
 * the one the boat rides and now means worse — the hull riding a wave drawn
 * somewhere else. Finite differences catch it in dev, once, at import: calm and
 * agitated, in open water and inside an island's shallows, where the fade's own
 * gradient is the term it would be easiest to forget.
 */
if (import.meta.env.DEV) {
  const e = 1e-4
  const was = SEA.roll
  const lane = PART.slice()
  for (const roll of [0, 1]) for (const parted of [false, true]) {
    SEA.roll = roll
    // A lane through two of the three points, healing along its length.
    PART.set(parted ? [2, -4, 1, -1, -7, 0.7, -6, -9, 0.3, -9, -9, 0] : [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0])
    for (const [x, z, t] of [[3, -7, 0.4], [-11, 22, 9.1], [-2, -5, 5.5], [0.5, -7.5, 2.2]]) {
      const s = swell(x, z, t)
      const dx = (swell(x + e, z, t).y - swell(x - e, z, t).y) / (2 * e)
      const dz = (swell(x, z + e, t).y - swell(x, z - e, t).y) / (2 * e)
      console.assert(
        Math.abs(dx - (s.dx + s.rx)) < 1e-3 && Math.abs(dz - (s.dz + s.rz)) < 1e-3,
        `swell at ${x},${z}, roll ${roll}${parted ? ', parted' : ''}: the gradient is not the height's — the water and the boat disagree`,
      )
    }
  }
  PART.set(lane)
  SEA.roll = was
}

/** `shoal`, in TSL: the same product of smoothsteps and the same product rule
 *  under it. Three islands, so nine multiplications, all at graph-build time. */
function shoalNode(p: Vec2) {
  const fade: Float[] = []
  const gx: Float[] = []
  const gz: Float[] = []
  for (const c of SHOALS) {
    const dx = p.x.sub(c.x)
    const dz = p.y.sub(c.z)
    const d = max(length(vec2(dx, dz)), 1e-4)
    const t = clamp(d.sub(c.r).div(SHOAL), 0, 1)
    fade.push(t.mul(t).mul(float(3).sub(t.mul(2))))
    const rate = t.mul(oneMinus(t)).mul(6 / SHOAL)
    gx.push(rate.mul(dx.div(d)))
    gz.push(rate.mul(dz.div(d)))
  }
  let f: Float = float(1)
  for (const s of fade) f = f.mul(s)
  let dx: Float = float(0)
  let dz: Float = float(0)
  for (let i = 0; i < fade.length; i++) {
    let others: Float = float(1)
    for (let j = 0; j < fade.length; j++) if (j !== i) others = others.mul(fade[j])
    dx = dx.add(gx[i].mul(others))
    dz = dz.add(gz[i].mul(others))
  }
  return { f, dx, dz }
}

/**
 * How shallow the water is at a point: 1 on a shoreline, 0 in open water.
 *
 * Measured from each island's own coastline (`LAGOONS`, not the wider circles
 * the swell is sheltered inside) and ramped out by a third of its radius, so
 * the turquoise starts on the sand rather than offshore. Proportional and not a
 * fixed width, or a 9 m rock would wear the same skirt as a 70 m island and the
 * world would lose its sense of scale in the one place it is trying to show it.
 *
 * `max` and not a product: two islands close enough to share a lagoon share
 * one, they do not make it twice as shallow.
 */
function shallows(p: Vec2) {
  let s: Float = float(0)
  for (const c of LAGOONS) {
    const d = length(vec2(p.x.sub(c.x), p.y.sub(c.z)))
    s = max(s, oneMinus(smoothstep(c.r, c.r + c.r * 0.34, d)))
  }
  return s
}

/**
 * And the iceberg's, which is not sand under a metre of sea but the rest of
 * the berg: the part of PolarSense's logo under the line. Wider than a
 * lagoon — an iceberg is much bigger below the water than above it — and
 * drawn in the ice's own blues over whatever the lagoon put there.
 */
function underIce(p: Vec2) {
  let s: Float = float(0)
  for (const c of LAGOONS) {
    if (!c.ice) continue
    const d = length(vec2(p.x.sub(c.x), p.y.sub(c.z)))
    s = max(s, oneMinus(smoothstep(c.r * 0.95, c.r * 1.4, d)))
  }
  return s
}
const ICE_WATER = tone([0.1, 0.52, 0.68], [0.04, 0.17, 0.27])
const ICE_WATER_DEEP = tone([0.03, 0.3, 0.48], [0.018, 0.09, 0.17])

/**
 * The three trains at a world XZ: height above the base sea, gradient, and how
 * much of a full crest that adds up to. Called from the vertex stage to
 * displace the water and from the fragment stage to shade it — one function
 * written once and evaluated twice, rather than a varying to keep in step.
 */
function rollerNode(p: Vec2) {
  let h: Float = float(0)
  let hx: Float = float(0)
  let hz: Float = float(0)
  for (const r of TRAINS) {
    const phase = p.x.mul(r.dir[0] * r.k).add(p.y.mul(r.dir[1] * r.k)).add(T.mul(r.w)).add(r.phase)
    const g = sin(phase).mul(0.5).add(0.5)
    const gp = pow(g, r.sharp)
    const q = p.x.mul(r.q[0] * r.qk).add(p.y.mul(r.q[1] * r.qk)).add(T.mul(r.modSpeed))
    const m = sin(q).mul(MOD_DEPTH).add(1 - MOD_DEPTH)
    const dgp = pow(g, r.sharp - 1).mul(r.sharp * 0.5).mul(cos(phase))
    const dm = cos(q).mul(MOD_DEPTH)

    h = h.add(gp.mul(m).mul(r.height))
    hx = hx.add(dgp.mul(r.k * r.dir[0]).mul(m).add(gp.mul(dm).mul(r.qk * r.q[0])).mul(r.height))
    hz = hz.add(dgp.mul(r.k * r.dir[1]).mul(m).add(gp.mul(dm).mul(r.qk * r.q[1])).mul(r.height))
  }

  const s = shoalNode(p)
  // Parted under the saucer. The slope is scaled and the lane's own slope is
  // left out: it is shading, a hand's breadth of it, and the hull that rides
  // this water never shares it with the saucer.
  const keep = laneNode(p).keep
  return {
    h: h.mul(s.f).mul(uRoll).mul(keep),
    dx: hx.mul(s.f).add(h.mul(s.dx)).mul(uRoll).mul(keep),
    dz: hz.mul(s.f).add(h.mul(s.dz)).mul(uRoll).mul(keep),
    /** The sum as a fraction of the tallest single crest — so foam lands on the
     *  big ones and on the places two trains agree, and nowhere else. */
    crest: h.div(TALLEST).mul(s.f).mul(uRoll).mul(keep),
  }
}

/**
 * Surface normal at a world XZ: the chop, the rollers and a noise ripple. The
 * chop and the ripple are shading only; the rollers are in the geometry as
 * well, which is why their slope goes in at its true value and the hull reads
 * the same number back out.
 */
function waves(p: Vec2) {
  let dx: Float = float(0)
  let dz: Float = float(0)
  for (const [dirX, dirZ, freq, amp, speed] of SWELL) {
    const k = freq * CHOP.freq
    const a = amp * CHOP.amp
    const phase = p.x.mul(dirX * k).add(p.y.mul(dirZ * k)).add(T.mul(speed * CHOP.speed))
    const slope = cos(phase).mul(a * k)
    dx = dx.add(slope.mul(dirX))
    dz = dz.add(slope.mul(dirZ))
  }
  // The ripple is one octave on a phone. It is a slope detail — it never
  // moves the water, only the light on it — and the second octave of it is a
  // centimetre of texture on a screen four inches across.
  const ripple = fractal(vec3(p.mul(0.6 * CHOP.freq), T.mul(0.25 * CHOP.speed)), octaves(2, 1))
    .mul(0.05 * Math.sqrt(CHOP.amp))
  const r = rollerNode(p)
  // And glass in the lane: the chop and the ripple go with the rollers.
  const lane = laneNode(p)
  return {
    n: normalize(vec3(dx.add(ripple).mul(lane.keep).add(r.dx).negate(), 1, dz.sub(ripple).mul(lane.keep).add(r.dz).negate())),
    crest: r.crest,
    lip: lane.lip,
  }
}

/** The two lights' colours. The fill is without the violet `CelLightingModel`
 *  gives it back (`VIOLET` in `toon.ts`). */
const VIOLET = [1.36, 0.87, 1.1] as const
const plain = (c: readonly [number, number, number]) => [c[0] / VIOLET[0], c[1] / VIOLET[1], c[2] / VIOLET[2]] as const
const KEY = hue(SUNLIGHT.day, SUNLIGHT.dusk, SUNLIGHT.night)
const FILL = hue(plain(SHADE.day), plain(SHADE.dusk), plain(SHADE.night))

export function Scenery({ sea }: {
  /** Which of the two seas the menu is on. The change ramps rather than
   *  switches — see `uRoll`. */
  sea: Sea
}) {
  const { dome, water, surface } = useMaterials()
  const scene = useThree((s) => s.scene)
  // Before anything is built: it is in every shader that takes it.
  useMemo(() => { (scene as unknown as { fogNode: THREE.Node }).fogNode = mist() as unknown as THREE.Node }, [scene])
  const target = sea === 'agitated' ? 1 : 0
  const k = useRef(target) // the world mounts on whichever sea it was left on

  // Written during render on purpose, and the only place in this file that is:
  // it is two assignments of a value this render already has, it is idempotent,
  // and the alternative is one frame of the sea the visitor just left.
  SEA.roll = uRoll.value = k.current

  const sheet = useRef<THREE.Mesh>(null)
  const sun = useRef<THREE.DirectionalLight>(null)
  useLayoutEffect(() => { if (HD && sun.current) lend(sun.current) }, [])
  const fill = useRef<THREE.AmbientLight>(null)
  useFrame(({ camera }, delta) => {
    stepHour(delta, STAGE.open)
    uMist.value = MIST.here
    // A frame behind `Rain`, which is after this one.
    SUNNY.value = (1 - SHOWER.here * 0.5) * CHANGE.k
    uWet.value.set(SHOWER.x, SHOWER.z, SHOWER.on, SHOWER.here)
    sun.current?.position.copy(SUN).multiplyScalar(80)
    sun.current?.color.setRGB(KEY.x, KEY.y, KEY.z).multiplyScalar(Math.PI * SUNNY.value)
    fill.current?.color.setRGB(FILL.x, FILL.y, FILL.z).multiplyScalar(Math.PI)
    if (PHONE && sheet.current) {
      uMesh.value.set(Math.round(camera.position.x / STRIDE) * STRIDE, Math.round(camera.position.z / STRIDE) * STRIDE)
      sheet.current.position.set(uMesh.value.x, 0, uMesh.value.y)
    }
    // `Ship` writes the splash and moves its clock on; this is the frame's one
    // read of it, three numbers into two uniforms.
    uSplash.value.set(SPLASH.x, SPLASH.z, SPLASH.force)
    uSplashAge.value = SPLASH.age
    for (let i = 0; i < 4; i++) uPart[i]!.value.set(PART[i * 3]!, PART[i * 3 + 1]!, PART[i * 3 + 2]!)

    if (k.current === target) return
    // The same clamp `Ship` makes: a backgrounded tab comes back with one
    // enormous delta, and this ramp would arrive as the switch it is not.
    const dt = THREE.MathUtils.clamp(delta, 1 / 240, 0.05)
    k.current += (target - k.current) * (1 - Math.exp(-RAMP * dt))
    if (Math.abs(target - k.current) < 1e-3) k.current = target
    SEA.roll = uRoll.value = k.current
  })

  return (
    <>
      {/* Sun. Warm and low; its colour is `hour.ts`'s, written above, and by day
          is #ffcb92 at 3.0. */}
      <directionalLight ref={sun} position={[SUN.x * 80, SUN.y * 80, SUN.z * 80]} />
      {/* Fill, not a hemisphere light: hemisphere lights contribute nothing
          through the node pipeline, which is what left the landmarks black.
          Cut from 2.8 with the sun swing: it was carrying every visible surface
          on its own, and at that strength it flattens surfaces that now have a
          key light on them. 2.1 rather than the 1.7 this started at — at 1.7 the
          shadow side of the mine crushed to navy. A face toward the visitor now
          reads about a fifth brighter than before, a face away a quarter darker,
          which is the whole point of the swing. That is #8fa9c9, by day. */}
      <ambientLight ref={fill} />

      {/* `?debug&off=dome` and `off=water`: the two largest surfaces in the
          frame, hidden to time them. See `device.ts`.

          And drawn after everything solid, the sky last. Both stand at the
          origin, so sorted by distance the sky went first, and worked out its
          clouds for every pixel the sea then covered. Last, only the pixels
          that are sky run it. */}
      <mesh userData={{ sheer: true }} material={dome} renderOrder={2} visible={!off('dome')}>
        <sphereGeometry args={[520, 32, 24]} />
      </mesh>

      {MIRROR && <primitive object={MIRROR.target} />}
      <mesh ref={sheet} userData={{ sheer: true }} geometry={surface} material={water} renderOrder={1} visible={!off('water')} />
    </>
  )
}

/**
 * The sea's colour. The waves, the rollers and the foam are worked out in
 * `useMaterials` below; this draws them in flat colour rather than lighting them.
 *
 * - **Three blues by depth, and the two lagoon greens**, with edges between them
 *   instead of ramps. The tops of the rollers and the faces of the chop that
 *   tilt toward the sky are the middle blue, so a swell is a lighter shape
 *   on a darker one.
 * - **The sky it mirrors comes in as patches** past a Fresnel edge: the
 *   chop's own normals break it up, which is how water is painted.
 * - **Lines**: thin pale contours of a slow noise field drifting over the
 *   surface, near the camera only — the scribbled highlight of drawn water.
 * - **Foam is white or it is not.**
 */
const DEEP = tone([0.008, 0.085, 0.18], [0.0122, 0.0252, 0.0511], [0.0032, 0.0085, 0.0225])
const MID = tone([0.01, 0.2, 0.32], [0.02, 0.0484, 0.0957], [0.0058, 0.0165, 0.043])
const LIGHT = tone([0.03, 0.4, 0.5], [0.0351, 0.0942, 0.1534], [0.012, 0.036, 0.08])

/**
 * What there is under a metre of clear water: sand in ripples, heads of coral in
 * beds with sand between them, and over all of it the net of light the waves
 * throw on the bottom, moving. Seen by whoever looks down into it, near him, and
 * not at the shallow angle that shows the sky instead.
 *
 * The water is not see-through. This is painted on it, read off the point on the
 * bottom that the eye would reach, so it slides under the surface as he passes
 * and the coral stays where it is.
 */
const CORAL = tone([0.03, 0.3, 0.34], [0.016, 0.066, 0.105])
const CORAL_LIT = tone([0.36, 0.42, 0.3], [0.1, 0.105, 0.135])
const NET = tone([0.75, 1.0, 0.72], [0.16, 0.24, 0.27])
function under(col: Vec3, shal: Float, ice: Float, view: Vec3): Vec3 {
  const down = view.y.negate()
  const near = smoothstep(48, 20, length(positionWorld.xz.sub(cameraPosition.xz)))
  const clear = smoothstep(0.09, 0.3, down).mul(near).mul(smoothstep(0.27, 0.36, shal)).mul(oneMinus(smoothstep(0.1, 0.25, ice)))
  return Fn(() => {
    const out = vec3(col).toVar()
    If(clear.greaterThan(0.01), () => {
      const at = positionWorld.xz.add(view.xz.div(max(down, 0.16)).mul(0.75)).toVar()
      const bed = fractal(vec3(at.x.mul(0.21), 4.7, at.y.mul(0.21)), 1)
      const head = fractal(vec3(at.x.mul(1.25), 9.1, at.y.mul(1.25)), 2)
      // Beds of it off the beach, never on it.
      const reef = smoothstep(0.02, 0.05, bed.add(head.mul(0.55)).sub(0.02).sub(smoothstep(0.72, 0.95, shal).mul(0.5)))
      const top = smoothstep(0.16, 0.2, head)
      // Ripples in the sand, along the shore more or less, and never straight.
      const wave = sin(at.x.mul(2.1).add(at.y.mul(3.4)).add(bed.mul(16)))
      const sand = col.mul(mix(float(1), float(0.86), smoothstep(0.45, 0.62, wave)))
      const floorCol = mix(sand, mix(CORAL, CORAL_LIT, top), reef.mul(0.85))
      const web = (k: number, s: number) => oneMinus(smoothstep(0, 0.075, abs(fractal(vec3(at.x.mul(k).add(T.mul(s)), T.mul(0.3), at.y.mul(k).sub(T.mul(s * 0.7))), 1))))
      const net = web(0.95, 0.12).max(web(1.4, -0.1).mul(0.6)).mul(reef.mul(-0.45).add(1))
      out.assign(mix(col, floorCol.add(NET.mul(net).mul(0.3)), clear))
    })
    return out
  })() as unknown as Vec3
}

/**
 * High definition's, over the water's own colour: the shadows on it, the foam that goes round
 * an isle with the current, and everything that stands on the sea upside down in it.
 *
 * The current is a map (`bakeFlow` in `carve.ts`), and the foam is moved along by it in two
 * copies, each let go of and begun again while the other is on show, or in a minute it would
 * have been pulled into string.
 *
 * The reflection is the world drawn again from under the water. It is flat, and the sea in a
 * swell is not: the more of a roller there is, the less of it, and the sky instead. The chop
 * is what breaks it up, less the further off it is.
 */
export const MIRROR = HD ? reflector({ resolutionScale: 0.5, bounces: false }) : null
if (MIRROR) MIRROR.target.rotateX(-Math.PI / 2)
function mirrored(water: Vec3, { n, crest, foam, shal, bounce, fresnel }: { n: Vec3; crest: Float; foam: Float; shal: Float; bounce: Vec3; fresnel: Float }): Vec3 {
  const at = positionWorld.xz as unknown as Vec2
  const { way, white } = flowAt(at)
  const go = T.mul(0.23)
  const lace = (from: number, seed: number) => {
    const age = fract(go.add(from))
    const p = at.sub(way.mul(age.sub(0.5)).mul(2.6))
    const wide = fractal(vec3(p.x.mul(0.8), float(seed), p.y.mul(0.8)), 2), fine = fractal(vec3(p.x.mul(2.3), float(seed + 3.3), p.y.mul(2.3)), 2)
    const line = oneMinus(smoothstep(0.02, 0.15, abs(wide.add(fine.mul(0.35)))))
    return line.mul(smoothstep(-0.25, 0.2, fine)).mul(oneMinus(abs(age.sub(0.5)).mul(2)))
  }
  const lit = sunAt()
  const shaded = mix(vec3(0.5, 0.52, 0.72), vec3(1), lit)
  let col: Vec3 = water.mul(shaded) as unknown as Vec3
  col = mix(col, FOAM.mul(shaded), lace(0, 1.3).add(lace(0.5, 7.9)).mul(white.pow(1.4)).mul(0.85).clamp(0, 0.9))

  const away = length(at.sub(cameraPosition.xz))
  const m = MIRROR!
  m.uvNode = (m.uvNode as unknown as Vec2).add(vec2(n.x, n.z.mul(1.6)).mul(float(0.55).div(away.mul(0.09).add(1)))) as never
  const still = oneMinus(smoothstep(0.08, 0.4, crest)).mul(oneMinus(smoothstep(160, 320, away)))
  // Never much brighter than the sky is, or a cloud is a lamp in it.
  const seen = mix(sky(bounce, { lit: false }), min((m as unknown as THREE.Node<'vec4'>).rgb, vec3(1.1)).mul(vec3(0.86, 0.95, 1)), still.mul(0.92))
  const much = smoothstep(0.06, 0.72, fresnel).mul(0.72).mul(oneMinus(shal.mul(0.12))).mul(oneMinus(smoothstep(0.3, 0.7, foam)))
  return mix(col, seen, much) as unknown as Vec3
}

function waterColour({ n, crest, shal, ice, foam, bounce, fresnel, horizon, far, view }: {
  view: Vec3; n: Vec3; crest: Float; shal: Float; ice: Float; foam: Float; bounce: Vec3; fresnel: Float; horizon: Vec3; far: Float
}): Vec3 {
  const edge = (e: number, x: Float, w = 0.02) => smoothstep(e - w, e + w, x)
  const tilt = max(clamp(n.y.sub(0.965).mul(14), 0, 1), crest.mul(0.7))
  let col: Vec3 = mix(DEEP, MID, edge(0.35, tilt, 0.04))
  col = mix(col, LIGHT, edge(0.75, tilt, 0.04))
  // Its edge wanders: the circle `shallows` measures by is not a thing to see.
  const px = positionWorld.x, pz = positionWorld.z
  let bay: Float = shal.add(sin(px.mul(0.31).add(sin(pz.mul(0.23)).mul(1.9))).add(sin(pz.mul(0.43).add(px.mul(0.17)))).mul(0.12).mul(oneMinus(shal)))
  // And the reef the wave stands up on, which is what there is to see of it when
  // there is no wave.
  const rx = positionWorld.x.sub(BREAK.x), rz = positionWorld.z.sub(BREAK.z)
  const off = length(vec2(rx.mul(BREAK.ax).add(rz.mul(BREAK.az)).div(REACH * 0.62), rx.mul(BREAK.dx).add(rz.mul(BREAK.dz)).sub(14).div(34)))
  bay = max(bay, oneMinus(smoothstep(0.55, 1, off.add(sin(px.mul(0.27).add(pz.mul(0.4))).mul(0.12)))).mul(0.56).mul(oneMinus(smoothstep(0.02, 0.25, RUSH))))
  col = mix(col, mix(LAGOON, SHORE_WATER, edge(0.8, bay)), edge(0.28, bay))
  col = under(col, bay, ice, view)
  col = mix(col, mix(ICE_WATER_DEEP, ICE_WATER, edge(0.7, ice, 0.03)), edge(0.25, ice, 0.03))
  col = HD ? mirrored(col, { n, crest, foam, shal: bay, bounce, fresnel }) : mix(col, sky(bounce, { lit: false }), edge(0.48, fresnel, 0.03).mul(0.8))

  const near = smoothstep(45, 15, length(positionWorld.xz.sub(cameraPosition.xz)))
  // Read where the lines are and nowhere past them; 1 is no line.
  const field = onlyWhere(near.greaterThan(0),
    () => fractal(vec3(positionWorld.x.mul(0.16), positionWorld.z.mul(0.45), T.mul(0.12)), 1), 1)
  const lines = oneMinus(smoothstep(0.003, 0.011, abs(field.sub(0.12)))).mul(near).mul(oneMinus(shal)).mul(0.28)
  col = mix(col, FOAM, lines)

  // Under the shower the sea is darker, and pocked all over: a ring in each square
  // metre of it, opening and gone, no two at once.
  const wet = uWet.z.mul(smoothstep(WIDE * 1.05, WIDE * 0.7, length(positionWorld.xz.sub(uWet.xy))))
  col = col.mul(oneMinus(wet.mul(0.22)))
  const pocks = onlyWhere(wet.mul(near).greaterThan(0.02), () => {
    const q = positionWorld.xz.mul(1.15)
    const one = (o: number, s: number) => {
      const p = q.mul(s).add(o)
      const id = floor(p)
      const lot = fract(sin(dot(id, vec2(12.99, 78.23))).mul(43758.55))
      const age = fract(T.mul(1.25).add(lot))
      const c = fract(p).sub(vec2(lot.mul(0.4).add(0.3), fract(lot.mul(7.7)).mul(0.4).add(0.3)))
      return oneMinus(smoothstep(0, 0.055, abs(length(c).sub(age.mul(0.3))))).mul(oneMinus(age))
    }
    return max(one(0, 1), one(5.3, 1.7))
  }, 0)
  col = mix(col, FOAM, pocks.mul(wet).mul(near).mul(0.55))

  col = mix(col, FOAM, edge(0.62, foam, 0.03))
  col = col.add(SUN_TINT.mul(edge(0.9975, clamp(dot(bounce, sunDir), 0, 1), 0.0006).mul(1.6)).mul(oneMinus(MOONLIT)))
  // And the moon's road: every face of the chop that is tilted to it, and none that is
  // not. Read flatter than it is, or it would be a dot under the moon and not a road.
  const across = normalize(vec2(bounce.x, bounce.z)).dot(normalize(vec2(moonDir.x, moonDir.z)))
  const low = oneMinus(smoothstep(0.1, 0.3, abs(bounce.y.sub(0.14))))
  // Broken up into bars, the way a sea does it.
  const bars = sin(positionWorld.x.mul(moonDir.x).add(positionWorld.z.mul(moonDir.z)).mul(1.9).add(sin(positionWorld.x.mul(0.7).sub(positionWorld.z.mul(0.6))).mul(1.6)).add(T.mul(1.3)))
  const road = edge(0.9988, across, 0.0006).mul(low).mul(smoothstep(-0.25, 0.1, bars.add(n.x.add(n.z).mul(3))))
  col = col.add(vec3(0.24, 0.32, 0.42).mul(road).mul(MOONLIT).mul(oneMinus(foam.mul(0.7))))
  return mix(col, horizon, far)
}

/**
 * The water mesh. Rotated in the geometry rather than on the mesh, so its local
 * XZ *is* world XZ and the vertex stage can displace `positionLocal.y` with no
 * basis change to get wrong.
 *
 * 240 segments across 900 units is a vertex every 3.75, which is sixteen across
 * the shortest of the three roller trains — enough for a crest a hull rides up. It is nowhere near
 * enough for the chop, and the chop is not displaced: 15 cm of water is a
 * normal, and always was. 58k vertices, one draw call, no attributes but the
 * position: the displacement is arithmetic in the vertex stage, not a texture.
 */
const SEGMENTS = 240
const EXTENT = 900

/**
 * A phone's: the same 3.75 round the craft, 7.5 past a hundred units and 15
 * past two hundred, which is a quarter of the triangles. It goes with the
 * craft, or the fine part would be left behind, and it goes `STRIDE` at a time:
 * every spacing divides that, so a vertex always comes down where one was and
 * the waves do not crawl over the mesh. What does change, the two borders where
 * one spacing becomes the next, is a hundred units off.
 */
const STRIDE = 30
function phoneSea(): THREE.BufferGeometry {
  const half: number[] = []
  for (let x = 0; x < EXTENT / 2; x += x < 105 ? 3.75 : x < 210 ? 7.5 : 15) half.push(x)
  half.push(EXTENT / 2)
  const line = [...half.slice(1).reverse().map((x) => -x), ...half]
  const n = line.length
  const g = new THREE.PlaneGeometry(EXTENT, EXTENT, n - 1, n - 1)
  g.rotateX(-Math.PI / 2)
  const p = g.attributes.position as THREE.BufferAttribute
  for (let i = 0; i < p.count; i++) p.setXYZ(i, line[i % n]!, 0, line[Math.floor(i / n)]!)
  g.computeBoundingSphere()
  return g
}
/** Where the sea's mesh is: the middle of it, which only a phone's moves. */
const uMesh = uniform(new THREE.Vector2())

/** Where each kind of foam starts and where it is whole: whitecaps by how much
 *  of a crest it is, surf by how shallow, give or take its beat, and the lane's
 *  lips by how far up the lip. */
const CAPS = [0.45, 0.92] as const
const SURF = [0.86, 1] as const
const BEAT = 0.05
const LIPS = [0.25, 0.7] as const

function useMaterials() {
  return useMemo(() => {
    const dome = new THREE.MeshBasicNodeMaterial({ side: THREE.BackSide, depthWrite: false, fog: false })
    dome.colorNode = sky(normalize(positionLocal))

    const plane = () => new THREE.PlaneGeometry(EXTENT, EXTENT, SEGMENTS, SEGMENTS).rotateX(-Math.PI / 2)
    const surface = PHONE ? phoneSea() : plane()

    const water = new THREE.MeshBasicNodeMaterial()
    // The one displacement in this world.
    water.positionNode = positionLocal.add(vec3(0, rollerNode(PHONE ? positionLocal.xz.add(uMesh) : positionLocal.xz).h, 0))

    const view = normalize(positionWorld.sub(cameraPosition))
    const { n, crest, lip } = waves(positionWorld.xz)
    const bounce = reflect(view, n)

    // Grazing angles mirror the sky, steep ones show the water's own colour.
    // The sky it mirrors is the cheap one, with no clouds and no disc. The
    // clouds were three octaves of 3D noise on every pixel of sea, and under
    // the chop's normals a reflected cloud is not a cloud: side by side, the
    // frames with and without it could not be told apart. The disc is behind
    // the camera (`SUN`). The glow and the horizon's gold — the streaks down
    // the back of a roller, which are most of what the water mirrors — are
    // both in the cheap sky and both kept. `docs/STATUS.md`, "Frame cost".
    const fresnel = pow(oneMinus(clamp(dot(n, view.negate()), 0, 1)), 4.5).mul(0.92).add(0.06)
    // Over a shelf the water is the lagoon's own colour (`waterColour`).
    const shal = shallows(positionWorld.xz)

    // Whitecaps, on the top of a roller and nowhere else — broken up by a noise
    // field so the foam is patches travelling with the water rather than a band
    // drawn along the crest. `crest` carries `uRoll`, so a calm sea has none of
    // this and pays for it only in graph size.
    //
    // It is read only where one of the things it tears up can be: each edge
    // below is the bottom of that thing's own `smoothstep`, so where the field
    // is skipped it would have been multiplied by nothing. Most of the sea.
    const foamy = crest.greaterThan(CAPS[0]).or(shal.greaterThan(SURF[0] - BEAT))
      .or(lip.greaterThan(LIPS[0])).or(uSplashAge.lessThan(SPLASH_LIFE))
    const breakup = onlyWhere(foamy, () => fractal(vec3(positionWorld.xz.mul(3.2), T.mul(0.4)), octaves(3, 2)), 0)
    const caps = smoothstep(...CAPS, crest).mul(smoothstep(0.0, 0.4, breakup))

    // And the ring a landing opens. Same white, so it belongs to the same water:
    // a circle expanding from where the hull hit, thinning as it goes, torn up
    // by the same noise the whitecaps use so it is foam rather than a decal.
    const hit = length(positionWorld.xz.sub(vec2(uSplash.x, uSplash.z)))
    const life = oneMinus(clamp(uSplashAge.div(SPLASH_LIFE), 0, 1))
    const torn = smoothstep(-0.55, 0.35, breakup).mul(0.65).add(0.35)
    const ring = smoothstep(SPLASH_WIDTH, 0, abs(hit.sub(uSplashAge.mul(SPLASH_SPEED))))
      .mul(pow(life, 0.8)).mul(uSplash.z).mul(torn)
    // And the white water under the hull itself for the first quarter second,
    // which is the difference between a ring arriving from nowhere and a
    // landing. It goes before the ring is halfway out.
    const flash = smoothstep(SPLASH_FLASH, 0, hit)
      .mul(oneMinus(clamp(uSplashAge.div(SPLASH_FLASH_LIFE), 0, 1)))
      .mul(uSplash.z).mul(torn)
    // And the surf on the beach: the last few metres of every shore, breathing
    // in and out on the same clock the chop runs on and torn up by the same
    // noise as the whitecaps, so it is water breaking rather than a ring drawn
    // round an island. It is in both sea states — a calm sea still breaks on
    // sand — which is why it is not multiplied by `uRoll`.
    const beat = sin(T.mul(0.7).add(positionWorld.x.mul(0.09)).add(positionWorld.z.mul(0.07)))
    const surf = smoothstep(...SURF, shal.add(beat.mul(BEAT)))
      .mul(smoothstep(-0.3, 0.45, breakup))
    // And the lane's lips: the water the saucer moved aside, standing white
    // along both edges of its path and torn up like everything else here.
    const lips = smoothstep(...LIPS, lip).mul(smoothstep(-0.4, 0.5, breakup))
    const foam = max(max(max(caps, surf), max(ring, flash)), lips)

    // Fade into the horizon's own colour, or the plane ends in a visible edge.
    const far = smoothstep(140, 880, length(positionWorld.xz.sub(cameraPosition.xz))).mul(0.8)
    const horizon = sky(normalize(vec3(view.x, 0.015, view.z)), { lit: false }).mul(0.93)

    // Drawn in flat colour from all of the above (`waterColour`).
    const ice = underIce(positionWorld.xz)
    water.colorNode = waterColour({ n, crest, shal, ice, foam, bounce, fresnel, horizon, far, view })
    return { dome, water, surface }
  }, [])
}
