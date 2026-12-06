/**
 * Pianow's island: two octaves of piano keys, giant, that the surfer rides —
 * and every key he is on goes down and rings. Pure, no three and no DOM, so
 * `pianow.check.ts` can play the island in node.
 *
 * Pianow teaches songs with falling notes over a keyboard, and a key in the
 * app goes down in 50 ms and springs back in 110 ms — for a finger, a MIDI
 * keyboard, the microphone or playback alike. These keys keep those two
 * numbers. Ridden across the front, where only the white keys reach, the
 * island is a C major scale; across the back, between the black keys, it is
 * chromatic; along one key it is one note held. Landing on a key from a jump
 * strikes it harder than riding onto it.
 *
 * The keys are the floor (`deckAt` in `plateau.ts` reads `keyDeck`), so a
 * pressed key lowers the board with it — the same rule that stands a board
 * on the Scrabble plinth stands it on a key, and lets it down when the key
 * goes. The colours are the app's: cream keys, ink keys, a sunflower case,
 * and coral on a key while it sounds, which is what the app lights a right
 * note.
 *
 * Everything is in the landmark's own space, metres: +Z toward the world's
 * centre (the visitor's approach), y up from the plateau. `tools/pianow.py`
 * builds the model from `layout()` — it runs this file in node — so the keys
 * the board rides and the keys the visitor sees are one set of numbers.
 */

/** The white keys: how many, centre to centre, and the slot between two. */
export const WHITE = { n: 15, pitch: 0.82, gap: 0.05, z0: -2.3, z1: 2.3, y0: 0.12, top: 0.36 }
/** The black keys: narrower, shorter, standing proud of the whites at the back. */
export const BLACK = { w: 0.5, z0: -2.3, z1: 0.55, top: 0.66 }
/** What the keys stand in: a bed under them with a lip round the front and
 *  sides, and the fallboard behind, which is the one thing here that is a
 *  wall. */
export const CASE = { half: 6.3, z0: -2.45, z1: 2.45, top: 0.12, fall: { z0: -2.95, top: 1.0 } }
/** How far a key goes down at its front, and how fast — the app's own
 *  numbers, `docs/AUDIO.md` and the keyboard painter in Pianow. Keys pivot
 *  under the fallboard, so the front goes down furthest. */
export const PRESS = { depth: 0.1, down: 0.05, up: 0.11, pivot: -2.9 }
/** How long a key stays coral after it comes up. */
export const GLOW_FADE = 0.9

const X0 = -(WHITE.n * WHITE.pitch) / 2
/** Semitones above C of the seven white keys. */
const STEPS = [0, 2, 4, 5, 7, 9, 11]
/** Which of the seven gaps after a white key has a black key in it: after
 *  C, D, F, G and A. */
const HAS_BLACK = [true, true, false, true, true, true, false]
/** Middle C. The leftmost white key, as the app's starter songs start. */
export const LOWEST = 60

export type Key = {
  /** 0–14 the whites left to right, then the blacks left to right. */
  id: number
  black: boolean
  /** MIDI note: 60 is middle C. */
  note: number
  /** Which white key (for a white) or which gap between two (for a black)
   *  it is, counted from the left — the index the shader reads it by. */
  slot: number
  x0: number
  x1: number
  z0: number
  z1: number
  y0: number
  top: number
}

const whiteNote = (i: number) => LOWEST + 12 * Math.floor(i / 7) + STEPS[i % 7]!

export const KEYS: Key[] = [
  ...Array.from({ length: WHITE.n }, (_, i): Key => ({
    id: i, black: false, note: whiteNote(i), slot: i,
    x0: X0 + i * WHITE.pitch + WHITE.gap / 2, x1: X0 + (i + 1) * WHITE.pitch - WHITE.gap / 2,
    z0: WHITE.z0, z1: WHITE.z1, y0: WHITE.y0, top: WHITE.top,
  })),
  ...Array.from({ length: WHITE.n - 1 }, (_, j) => j)
    .filter((j) => HAS_BLACK[j % 7])
    .map((j, n): Key => {
      const x = X0 + (j + 1) * WHITE.pitch
      return {
        id: WHITE.n + n, black: true, note: whiteNote(j) + 1, slot: j,
        x0: x - BLACK.w / 2, x1: x + BLACK.w / 2, z0: BLACK.z0, z1: BLACK.z1, y0: WHITE.top, top: BLACK.top,
      }
    }),
]
/** The black key in each gap, or -1. */
const IN_GAP = Array.from({ length: WHITE.n - 1 }, (_, j) => KEYS.findIndex((k) => k.black && k.slot === j))

/** Which key a landmark-local XZ is over, or -1. The slots between keys
 *  belong to a key, so a board riding across the keys is always on one. */
export function keyAt(lx: number, lz: number): number {
  if (Math.abs(lx) > -X0 || lz < WHITE.z0 || lz > WHITE.z1) return -1
  if (lz <= BLACK.z1) {
    const j = Math.round((lx - X0) / WHITE.pitch) - 1
    const b = j >= 0 && j < IN_GAP.length ? IN_GAP[j]! : -1
    if (b >= 0 && Math.abs(lx - (X0 + (j + 1) * WHITE.pitch)) <= BLACK.w / 2) return b
  }
  return Math.min(Math.max(Math.floor((lx - X0) / WHITE.pitch), 0), WHITE.n - 1)
}

/** How far down a key is at `lz`, for one pressed `p` of the way: it pivots
 *  under the fallboard, so its front goes furthest. */
export const dropAt = (p: number, lz: number) =>
  PRESS.depth * p * Math.min(Math.max((lz - PRESS.pivot) / (WHITE.z1 - PRESS.pivot), 0), 1)

// ------------------------------------------------------------------ the state
// One number a key, 0 up and 1 all the way down, moved by `stepKeys` — which
// `Ship` calls once a frame with the key under him — and read by the floor,
// the shader and the sound. Module state, like `LIT` on Tablo's island.

/** How far down each key is, 0 to 1. */
export const PRESSED = new Float64Array(KEYS.length)
/** When each key last came up — the clock `glowAt` fades it on. */
export const UP_AT = new Float64Array(KEYS.length).fill(-1e9)
/** Which key is held this frame, or -1; and the key the sound should damp. */
export const HELD = { key: -1 }

/** The floor over the keys at a landmark-local XZ, relative to the plateau:
 *  the key's own top where it is pressed to, the case's lip round it, and
 *  zero off the case (the fallboard is a wall, not a floor). */
export function keyDeck(lx: number, lz: number): number {
  if (Math.abs(lx) > CASE.half || lz < CASE.z0 || lz > CASE.z1) return 0
  const k = keyAt(lx, lz)
  if (k < 0) return CASE.top
  return KEYS[k]!.top - dropAt(PRESSED[k]!, lz)
}

/**
 * One frame of the keys: `under` is the key the board is standing on, or -1.
 * That key goes down at the app's rate and every other comes back up at its
 * own; under reduced motion they are simply down or up. Returns the key that
 * was struck this frame — the one he has just arrived on — or -1, which is
 * what plays it: one note per arrival, however long he stays.
 */
export function stepKeys(dt: number, under: number, now: number, instant = false): number {
  const struck = under >= 0 && under !== HELD.key ? under : -1
  if (HELD.key >= 0 && HELD.key !== under) UP_AT[HELD.key] = now
  HELD.key = under
  for (let k = 0; k < KEYS.length; k++) {
    const p = PRESSED[k]!
    PRESSED[k] = k === under
      ? (instant ? 1 : Math.min(p + dt / PRESS.down, 1))
      : (instant ? 0 : Math.max(p - dt / PRESS.up, 0))
  }
  return struck
}

/** How coral a key is at `now`: lit while it is held, fading after. */
export const glowAt = (k: number, now: number) =>
  HELD.key === k ? 1 : Math.max(0, 1 - (now - UP_AT[k]!) / GLOW_FADE)

/** A key's pitch in hertz, equal temperament off A440. */
export const hz = (note: number) => 440 * 2 ** ((note - 69) / 12)

/** The keys' own names, for the check and for anyone reading a hit. */
export const NAMES = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B']
export const nameOf = (note: number) => `${NAMES[note % 12]}${Math.floor(note / 12) - 1}`

// ------------------------------------------------------------------ the model

/** Everything `tools/pianow.py` builds, in one object it can read as JSON. */
export function layout() {
  return {
    keys: KEYS.map((k) => ({ id: k.id, black: k.black, slot: k.slot, box: [k.x0, k.y0, k.z0, k.x1, k.top, k.z1] })),
    bed: [-CASE.half, 0, CASE.z0, CASE.half, CASE.top, CASE.z1],
    fall: [-CASE.half, 0, CASE.fall.z0, CASE.half, CASE.fall.top, CASE.z0],
  }
}

// ================================================================ the plate
// The /work stage's picture and the case study's stage share one camera, one
// keyboard and one song, all here: `tools/pianow_plate.py` renders the
// keyboard and the roll behind it from these numbers, and `Keys.tsx` and
// `Score.tsx` draw the notes onto that render through `project` — so a lane
// drawn by the canvas lands on the key the render drew.
//
// Units are key widths. x runs across the keyboard, C4 from 0 to 1 and the
// C above from 7 to 8; y is up from the white keys' tops; z is toward the
// player, the keys' front edge at 0. Behind the keys, a felt strip, and past
// it the roll the notes come down — a plane at the keys' height going away,
// as the app draws its falling notes in the keyboard's own perspective.

/** The plate's size in pixels — the stage's own 900 × 1162. */
export const PW = 900
export const PH = 1162

/** The plate's keyboard: an octave and its top C, as the signature's. */
export const KB = {
  n: 8, gap: 0.07, len: 6.4, depth: 0.9,
  /** How far a key's front goes down, pivoting at its back. */
  dip: 0.35,
  black: { w: 0.58, len: 4.1, h: 0.5 },
  felt: { z0: -6.4, z1: -6.85, h: 0.12 },
  /** Where the roll begins: a note arriving here is at its key. */
  line: -6.85,
  far: -40,
}

/** The plate's camera: above and behind the player, looking down the roll. */
export const CAM = { eye: [4, 10.5, 14.5] as const, at: [4, -2, -12] as const, fovY: 35 }

const sub = (a: readonly number[], b: readonly number[]) => [a[0]! - b[0]!, a[1]! - b[1]!, a[2]! - b[2]!]
const norm = (v: number[]) => {
  const l = Math.hypot(v[0]!, v[1]!, v[2]!)
  return [v[0]! / l, v[1]! / l, v[2]! / l]
}
const cross = (a: number[], b: number[]) => [a[1]! * b[2]! - a[2]! * b[1]!, a[2]! * b[0]! - a[0]! * b[2]!, a[0]! * b[1]! - a[1]! * b[0]!]
const dot = (a: number[], b: number[]) => a[0]! * b[0]! + a[1]! * b[1]! + a[2]! * b[2]!
const FWD = norm(sub(CAM.at, CAM.eye))
const RIGHT = norm(cross(FWD, [0, 1, 0]))
const UPV = cross(RIGHT, FWD)
const FOCAL = 1 / Math.tan((CAM.fovY * Math.PI) / 360)

/** A point on the plate, in its pixels, for a point in the keyboard's units —
 *  a pinhole at `CAM.eye`, vertical field `CAM.fovY`, which is the camera
 *  Blender renders with (sensor fit vertical). */
export function project(x: number, y: number, z: number): [number, number] {
  const d = [x - CAM.eye[0], y - CAM.eye[1], z - CAM.eye[2]]
  const zc = dot(d, FWD)
  const xn = (dot(d, RIGHT) / zc) * FOCAL / (PW / PH)
  const yn = (dot(d, UPV) / zc) * FOCAL
  return [((xn + 1) / 2) * PW, ((1 - yn) / 2) * PH]
}

export type PlateKey = { black: boolean; slot: number; note: number; x0: number; x1: number; z0: number; top: number }

/** The plate's thirteen keys, C4 to C5: eight whites, then five blacks. */
export const PLATE_KEYS: PlateKey[] = [
  ...Array.from({ length: KB.n }, (_, i): PlateKey => ({
    black: false, slot: i, note: whiteNote(i), x0: i + KB.gap / 2, x1: i + 1 - KB.gap / 2, z0: -KB.len, top: 0,
  })),
  ...[0, 1, 3, 4, 5].map((j): PlateKey => ({
    black: true, slot: j, note: whiteNote(j) + 1, x0: j + 1 - KB.black.w / 2, x1: j + 1 + KB.black.w / 2,
    z0: -KB.len, top: KB.black.h,
  })),
]

/** A key's top face on the plate, as four points — front left, front right,
 *  back right, back left — pressed `p` of the way down at the front. */
export function keyQuad(k: PlateKey, p = 0): [number, number][] {
  const front = k.black ? -KB.len + KB.black.len : 0
  const dy = -KB.dip * p
  return [project(k.x0, k.top + dy, front), project(k.x1, k.top + dy, front), project(k.x1, k.top, k.z0), project(k.x0, k.top, k.z0)]
}

/** And its front face, where a white key's name is written. */
export function keyFront(k: PlateKey, p = 0): [number, number][] {
  const front = k.black ? -KB.len + KB.black.len : 0
  const dy = -KB.dip * p
  const y0 = k.black ? 0 : -KB.depth
  return [project(k.x0, y0 + dy, front), project(k.x1, y0 + dy, front), project(k.x1, k.top + dy, front), project(k.x0, k.top + dy, front)]
}

/** Which plate key a plate pixel is on, blacks first, or -1. */
export function plateKeyAt(px: number, py: number): number {
  const inside = (q: [number, number][]) => {
    let c = false
    for (let i = 0, j = q.length - 1; i < q.length; j = i++) {
      const [xi, yi] = q[i]!, [xj, yj] = q[j]!
      if (yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi) c = !c
    }
    return c
  }
  for (let pass = 0; pass < 2; pass++) {
    for (let i = 0; i < PLATE_KEYS.length; i++) {
      const k = PLATE_KEYS[i]!
      if (k.black !== (pass === 0)) continue
      if (inside(keyQuad(k)) || inside(keyFront(k))) return i
    }
  }
  return -1
}

// ---------------------------------------------------------------- the song
// Beethoven's Ode to Joy, the right hand of its first two phrases — one of
// the app's starter songs, and every note of it inside the plate's octave.
// [white key, beats]: E E F G | G F E D | C C D E | E. D D || ... | D. C C.

const ODE: [number, number][] = [
  [2, 1], [2, 1], [3, 1], [4, 1], [4, 1], [3, 1], [2, 1], [1, 1], [0, 1], [0, 1], [1, 1], [2, 1], [2, 1.5], [1, 0.5], [1, 2],
  [2, 1], [2, 1], [3, 1], [4, 1], [4, 1], [3, 1], [2, 1], [1, 1], [0, 1], [0, 1], [1, 1], [2, 1], [1, 1.5], [0, 0.5], [0, 2],
]

export type SongNote = { key: number; beat: number; beats: number; bar: number }

/** The song, each note with the beat it starts on and the bar it is in. */
export const SONG: SongNote[] = (() => {
  let beat = 0
  return ODE.map(([key, beats]) => {
    const n = { key, beat, beats, bar: Math.floor(beat / 4) }
    beat += beats
    return n
  })
})()
export const SONG_BEATS = SONG[SONG.length - 1]!.beat + SONG[SONG.length - 1]!.beats

/** How far up the roll one beat is, in key widths. */
export const BEAT = 3.1

/** A note's bar on the roll at song time `t` (in beats): its four corners on
 *  the plate, front edge `(beat - t)` beats up from the line — or null when
 *  it is past the far end or wholly past the line. */
export function noteQuad(n: { key: number; beat: number; beats: number }, t: number): [number, number][] | null {
  const k = PLATE_KEYS[n.key]!
  const zFront = KB.line - (n.beat - t) * BEAT
  const zBack = zFront - (n.beats * BEAT - 0.35)
  if (zBack > KB.line || zFront < KB.far) return null
  const zf = Math.min(zFront, KB.line)
  const zb = Math.max(zBack, KB.far)
  const inset = 0.12
  const y = 0.06
  return [project(k.x0 + inset, y, zf), project(k.x1 - inset, y, zf), project(k.x1 - inset, y, zb), project(k.x0 + inset, y, zb)]
}

/** A lane's two edges, from the line to the far end, for white key `i`. */
export const lane = (i: number): [number, number][] =>
  [project(i, 0, KB.line), project(i, 0, KB.far)]

/** Names on the keys, as the app writes them: letters, or solfège. */
export const LETTERS = ['C', 'D', 'E', 'F', 'G', 'A', 'B', 'C']
export const SOLFEGE = ['Do', 'Ré', 'Mi', 'Fa', 'Sol', 'La', 'Si', 'Do']

/** Everything `tools/pianow_plate.py` builds and frames, as JSON. */
export function plateLayout() {
  return { KB, CAM, keys: PLATE_KEYS, check: PLATE_KEYS.map((k) => keyQuad(k)) }
}
