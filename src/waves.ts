/**
 * The front page's sea, as characters: a beach looked out from, the sun on the
 * horizon, and waves that come in, stand up, break and run up the sand. Pure —
 * a frame is a function of the time and the width and of nothing else — so the
 * build can print one into the page (`home.tsx`'s loader), `Sea.tsx` can draw
 * the next one over it, and `waves.check.ts` can watch a wave break in node.
 *
 * It is a height field seen in perspective rather than a texture that scrolls.
 * Every column of characters walks out from the beach to the horizon, and a
 * stretch of water is drawn where it stands above everything nearer than it,
 * which is what lets a wave hide the sea behind it, and then the horizon, and
 * then come down.
 *
 * World units are metres, near enough: x across, z out to sea from the eye, y
 * up from still water. One character is `CELL` as wide as it is tall.
 */

export const ROWS = 38
export const CELL = 0.6
/** The row the horizon is on, the eye's height over the water, and how many
 *  rows a metre is at one metre. */
export const HORIZON = 14
const EYE = 2.7
const FOCAL = 38

/** What a cell is made of; `Sea.tsx` gives each its colour. */
export const TINTS = ['water', 'foam', 'sun', 'sand'] as const
const WATER = 0, FOAM = 1, SUN = 2, SAND = 3
/** How many steps of brightness each has. */
export const LEVELS = 8

/** Dark to light, one ramp a substance. Water is strokes that lie down and
 *  foam is marks that do not, so the two are told apart with no colour at all. */
const RAMP = [' .-~-=~+', ".,:;*oO%@#", '.:-=+*%#', ' ..,.::;'] as const
/** The face of a wave, which is steep, and drawn with strokes that stand. */
const FACE = '.:!|/|lI'
export const GLYPHS = [...new Set([...RAMP.join(''), ...FACE, "'`_"])].join('')

/** The swell: how far apart the waves are, how fast they come, the depth they
 *  stand up at and break, and where the sand starts. */
export const WAVE = { every: 17, speed: 3.1, breaks: 15, shore: 8.2, near: 4.1, tall: 5.4 }
/** Seconds from one wave to the next. */
export const PERIOD = WAVE.every / WAVE.speed

export type Grid = {
  cols: number
  /** Index into `GLYPHS`, tint, and brightness 0 to `LEVELS - 1`, by row. */
  glyph: Uint8Array
  tint: Uint8Array
  level: Uint8Array
  /** What the character stands on: nothing (`AIR` — sky, or a drop in it), the
   *  sea or the sand (`GROUND`), or the sun (`DISC`). By night nobody asks; by
   *  day it is what is filled in behind it. */
  on: Uint8Array
}

export const AIR = 0, GROUND = 1, DISC = 2

export function grid(cols: number): Grid {
  const n = cols * ROWS
  return { cols, glyph: new Uint8Array(n), tint: new Uint8Array(n), level: new Uint8Array(n), on: new Uint8Array(n) }
}

const clamp = (t: number) => (t < 0 ? 0 : t > 1 ? 1 : t)
const smooth = (a: number, b: number, v: number) => {
  const t = clamp((v - a) / (b - a))
  return t * t * (3 - 2 * t)
}

function hash(x: number, y: number): number {
  let h = Math.imul(x | 0, 0x27d4eb2d) ^ Math.imul(y | 0, 0x165667b1)
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b)
  return ((h ^ (h >>> 13)) >>> 0) / 4294967296
}

/** Value noise, 0 to 1. */
function noise(x: number, y: number): number {
  const i = Math.floor(x), j = Math.floor(y)
  const u = x - i, v = y - j
  const a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v)
  const p = hash(i, j), q = hash(i + 1, j), r = hash(i, j + 1), s = hash(i + 1, j + 1)
  return p + (q - p) * a + (r - p + (p - q - r + s) * a) * b
}

const index = new Map([...GLYPHS].map((c, i) => [c, i]))
const ramps = RAMP.map((r) => Uint8Array.from(r, (c) => index.get(c)!))
const face = Uint8Array.from(FACE, (c) => index.get(c)!)
const pick = (ramp: Uint8Array, v: number) => ramp[Math.min(ramp.length - 1, Math.floor(clamp(v) * ramp.length))]!
const BLANK = index.get(' ')!
const DROPS = [...".'`*o:"].map((c) => index.get(c)!)

/** How big wave `n` is: they come in sets, two fair ones and then the one
 *  everybody was waiting for. */
export const size = (n: number) => (((n % 3) + 3) % 3 === 0 ? 1 : 0.55 + 0.25 * hash(n, 7))

/** How far a crest can wander off its ruled line: `crestAt`'s two sines. */
export const WANDER = 3.2

/** Where wave `n`'s crest is, `t` seconds in, along the line `x`: not a ruled
 *  line but one that bows and comes in by parts. */
export const crestAt = (n: number, x: number, t: number) =>
  n * WAVE.every - t * WAVE.speed + 2.3 * Math.sin(x * 0.085 + n * 2.1) + 0.9 * Math.sin(x * 0.23 + n * 4.7)

/** And how tall it stands there, as it would if it never broke. */
const swellAt = (n: number, x: number) => size(n) * (0.25 + 0.95 * smooth(0.15, 0.85, noise(x * 0.17 + n * 13, n)))

/** How far a wave whose crest is at `z` has broken: 0 whole, 1 all foam. */
const broken = (z: number) => 1 - smooth(WAVE.shore + 2.4, WAVE.breaks, z)

/** How tall a crest is as it comes: nothing much out at sea, up over the bar,
 *  and down again into a low rush of foam. */
const rise = (z: number) =>
  (0.1 + 0.9 * smooth(58, WAVE.breaks + 0.8, z)) * (1 - 0.8 * (1 - smooth(WAVE.shore + 0.6, WAVE.breaks - 0.6, z)))

/** How far up the sand the last waves have run along `x`: the z of the
 *  water's edge. Up in a second or so, back down the rest of the way to the
 *  next, so the beach is never still and never quite bare. */
export function edgeAt(x: number, t: number): number {
  let up = 0
  const last = Math.floor((t * WAVE.speed + WAVE.shore) / WAVE.every)
  for (let n = last + 1; n > last - 2; n--) {
    const since = (WAVE.shore - crestAt(n, x, t)) / WAVE.speed
    if (since <= 0 || since > 6.4) continue
    const s = since < 1.5 ? smooth(0, 1.5, since) : 1 - smooth(1.5, 6.4, since)
    up = Math.max(up, s * (1.9 + 1.5 * size(n)))
  }
  return WAVE.shore - up + 0.35 * noise(x * 0.5, 3) + 0.15 * Math.sin(x * 1.1 + t * 0.4)
}

/** Every stretch of water there is to look at, near to far. */
const DEPTHS = (() => {
  const out: number[] = []
  for (let z = WAVE.near; z < 170; z *= z < 22 ? 1.018 : 1.045) out.push(z)
  return Float64Array.from(out)
})()

/** The highest row the water at each depth can reach: `swellAt` at its most,
 *  with the ripple on it. What already covers that covers this depth. */
const HIGHEST = DEPTHS.map((z) => Math.max(0, Math.ceil(HORIZON + (FOCAL * (EYE - WAVE.tall * 1.2 - 0.08)) / z)))

/** The sun: its radius in rows, and how far up it has come. */
const SUN_R = 8

/** Where it stands, as `sun` below: at night most of the way down, and by day
 *  well clear of the sea. */
export const SUNSET = 0.74
export const MIDDAY = 1.5

/**
 * Draws the sea `t` seconds in. `sun` is how far it has risen: 0 is under the
 * horizon, 1 half out of it, and the day has it higher than that. The
 * middle column is the middle of the world, so a wider page sees more sea to
 * either side and the same sea in the middle.
 */
export function paint(g: Grid, t: number, sun = 1, along = 0): void {
  const { cols } = g
  const mid = (cols - 1) / 2
  /** The column the sun is over: `along` is -1 to 1, edge to edge. */
  const at = mid + Math.round(along * mid)
  g.glyph.fill(BLANK)
  g.level.fill(0)
  g.tint.fill(WATER)
  g.on.fill(AIR)
  const put = (c: number, r: number, glyph: number, tint: number, level: number) => {
    const i = r * cols + c
    g.glyph[i] = glyph
    g.tint[i] = tint
    g.level[i] = Math.min(LEVELS - 1, Math.max(0, Math.round(level * (LEVELS - 1))))
  }

  // ---- the sun, before anything that can stand in front of it
  const cy = HORIZON + 0.4 + (1 - sun) * 7
  for (let r = 0; r < HORIZON; r++) {
    for (let c = Math.max(0, Math.floor(at - SUN_R / CELL - 1)); c <= Math.min(cols - 1, at + SUN_R / CELL + 1); c++) {
      const d = Math.hypot((c - at) * CELL, r + 0.5 - cy) / SUN_R
      if (d > 1) continue
      // Brightest at the rim and at the top, with the bands a low sun has.
      const band = r + 0.5 > cy - SUN_R * 0.45 && Math.floor(r - t * 0.35 + 4000) % 3 === 0
      const v = band ? 0.16 : 0.42 + 0.5 * d * d
      put(c, r, pick(ramps[SUN]!, v), SUN, 0.35 + 0.6 * v)
      g.on[r * cols + c] = DISC
    }
  }

  const first = Math.floor((t * WAVE.speed) / WAVE.every)
  for (let c = 0; c < cols; c++) {
    const ray = ((c - mid) * CELL) / FOCAL
    /** The lowest row nothing nearer has covered yet, counted from below. */
    let floor = ROWS
    for (let k = 0; k < DEPTHS.length && floor > 0; k++) {
      const z = DEPTHS[k]!
      if (HIGHEST[k]! >= floor) continue
      const x = ray * z
      const edge = z < WAVE.shore + 1 ? edgeAt(x, t) : 0

      // ---- how high the water is here, and which wave makes it so
      let y = 0, wave = 0, off = 0, crest = 0
      if (z > edge) {
        const n0 = Math.floor((z + t * WAVE.speed) / WAVE.every)
        for (let n = n0 - 1; n <= n0 + 1; n++) {
          // Out of reach wherever along its line the crest is, which is most of
          // them, and said without working out where that is.
          const ruled = z - (n * WAVE.every - t * WAVE.speed)
          if (ruled < -6.01 - WANDER || ruled > 9.01 + WANDER) continue
          const at = crestAt(n, x, t)
          const d = z - at
          if (d < -6 || d > 9) continue
          // Steep on the side that faces the beach, long behind.
          const front = 0.75 + 1.7 * smooth(WAVE.breaks, 34, at)
          const shape = d < 0 ? Math.exp(-(d * d) / (front * front)) : Math.exp(-(d * d) / (3.4 * 3.4))
          const h = WAVE.tall * swellAt(n, x) * rise(at) * shape
          if (h > y) { y = h; wave = n; off = d; crest = at }
        }
        y += 0.07 * Math.sin(x * 0.9 + z * 0.7 + t * 1.3)
      }
      const row = HORIZON + (FOCAL * (EYE - y)) / z
      const top = Math.max(0, Math.ceil(row))
      if (top >= floor) continue

      // ---- and what it is made of
      let glyph: number, tint = WATER, level: number, white = 0
      if (z <= edge) {
        // Sand: a scatter of grains, darker and smoother where it is wet.
        const wet = 1 - smooth(0, 1.6, edge - z)
        const grain = hash(Math.round(x * 14), k)
        const v = grain * (1 - 0.55 * wet)
        glyph = pick(ramps[SAND]!, v)
        tint = SAND
        level = 0.2 + 0.5 * v
      } else {
        const tip = y / (WAVE.tall * 0.9)
        const b = broken(crest)
        // Foam: the lip, then the whole front as it goes over, then the rush
        // up the sand, torn into lace by what is left of the wave.
        // Two sizes of it, pulled along the beach by the finer one, so foam is
        // ropes and holes and never a white bar.
        const fine = noise(x * 3.4 + wave * 9, z * 4.2 + y * 2.5 + t * 2.6)
        const lace = 0.6 * noise(x * 0.95 + wave * 5, z * 2.1 + t * 1.9) + 0.4 * fine
        const inFront = off < 1.2 && off > -3.4
        let foam = 0
        if (inFront) foam = b * (0.1 + 1.25 * lace) * smooth(0.06, 0.32, tip + 0.35 * b)
        // The lip goes white before the rest does.
        if (Math.abs(off) < 0.5 && crest < WAVE.breaks + 7) foam = Math.max(foam, (0.3 + 0.9 * lace) * smooth(WAVE.breaks + 7, WAVE.breaks, crest))
        // What it leaves behind it, thinning out.
        if (off >= 1.2 && b > 0.2) foam = Math.max(foam, b * (lace - 0.36) * 1.7 * Math.exp(-(off - 1.2) / 5))
        if (z < WAVE.shore + 1) {
          foam = Math.max(foam * (0.45 + fine * 0.75), (lace - 0.34) * 1.4)
          if (z - edge < 0.2) foam = 0.5 + 0.5 * fine
        }
        if (foam > 0.2) {
          glyph = pick(ramps[FOAM]!, foam)
          tint = FOAM
          white = foam
          level = 0.12 + 0.95 * foam * foam + 0.12 * fine
        } else if (off < -0.1 && off > -2.2 && tip > 0.16) {
          // The face, standing: dark at the foot, lit through at the top.
          const streak = noise(x * 2.3 + wave * 3, y * 1.4 - t * 2.2)
          const v = 0.15 + 0.65 * tip + 0.35 * (streak - 0.5)
          glyph = pick(face, v)
          level = 0.12 + 0.8 * clamp(tip) * (0.6 + 0.5 * streak)
        } else {
          // Open water: ripples that stretch as they go away, brighter on the
          // swell's back, and the sun's road down the middle.
          const far = smooth(14, 110, z)
          const rip = noise(x * (1.1 - 0.95 * far) + t * 0.35, z * (1.5 - 1.2 * far) + t * 1.1)
          const v = rip * (0.75 + 0.25 * far) + 0.35 * tip
          glyph = pick(ramps[WATER]!, v * v * 1.25)
          level = 0.1 + 0.62 * v * v + 0.12 * far
          const road = Math.abs(((c - at) * CELL * z) / FOCAL) / (1.2 + z * 0.085)
          if (road < 1 && rip > 0.46 + 0.3 * road) {
            tint = SUN
            level = (0.4 + 0.75 * (rip - 0.4)) * (1 - 0.45 * road) * Math.min(1, sun)
            glyph = pick(ramps[SUN]!, 0.25 + rip * 0.6 * (1 - 0.5 * road))
          }
        }
      }
      for (let r = floor - 1; r >= top; r--) {
        g.on[r * cols + c] = GROUND
        // A face taller than a row is several samples of itself, not one
        // character repeated: what is drawn lower down is a little darker.
        // Foam that stands up is broken up on its way down as well.
        if (white) {
          const v = white + (noise(x * 3, r * 0.85 + t * 3.2) - 0.55) * 0.8
          put(c, r, pick(ramps[FOAM]!, v), tint, level * (0.45 + 0.75 * clamp(v)))
        } else put(c, r, glyph, tint, level * (1 - 0.06 * (r - top)))
      }
      floor = top
    }
  }

  // ---- the crash: drops thrown up along the crest as each part of it goes
  // over, and gravity. Each is worked out from the moment it left, so a frame
  // needs no frame before it.
  const halfW = (mid * CELL * WAVE.breaks) / FOCAL + 2
  const STEP = 0.3
  for (let n = first - 1; n <= first + 3; n++) {
    for (let i = Math.floor(-halfW / STEP); i <= halfW / STEP; i++) {
      const x0 = i * STEP
      const tall = swellAt(n, x0)
      if (tall < 0.5) continue
      for (let j = 0; j < 4; j++) {
        const h = hash(i * 4 + j, n)
        const left = WAVE.breaks - 0.4 - 3.4 * hash(i * 4 + j, n + 91)
        const age = (left - crestAt(n, x0, t)) / WAVE.speed
        if (age < 0 || age > 1.5) continue
        const up = (1.6 + 3.6 * h) * tall
        const y = WAVE.tall * tall * rise(left) * 0.92 + up * age - 4.9 * age * age
        if (y < 0) continue
        const z = left - age * (1.2 + h)
        const x = x0 + (hash(i, n * 4 + j) - 0.5) * 2.2 * age
        const c = Math.round(mid + (x * FOCAL) / (z * CELL))
        const r = Math.floor(HORIZON + (FOCAL * (EYE - y)) / z)
        if (c < 0 || c >= cols || r < 0 || r >= ROWS) continue
        const fade = 1 - age / 1.5
        put(c, r, DROPS[Math.floor(hash(j, i + n) * DROPS.length)]!, FOAM,
          // Thinner the higher it gets: the page's own links are up there.
          (0.3 + 0.7 * fade) * clamp((r + 1) / 6))
      }
    }
  }
}

/** A frame as lines of text — what the page is printed with. */
export function print(cols: number, t: number): string {
  const g = grid(cols)
  paint(g, t, SUNSET)
  return Array.from({ length: ROWS }, (_, r) =>
    Array.from({ length: cols }, (_, c) => GLYPHS[g.glyph[r * cols + c]!]).join('').trimEnd()).join('\n')
}

/** The moment the page is printed at and the moving one starts from: a big
 *  wave halfway over. */
export const STILL = 11
