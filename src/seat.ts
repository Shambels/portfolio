import { BENCH, GARDEN, gardenToWorld } from './garden.ts'
import { HUT, HUT_AT, hutGround, hutToWorld } from './hut.ts'

/**
 * Somewhere to sit. On foot, anybody who stops beside a seat for a moment sits down
 * on it, his board beside him, and gets up when he is asked to go anywhere.
 * `Ship.tsx` puts him there and bends him, and takes the camera slowly round.
 *
 * The cabin's are here, its fire's, and the crag's; the islands' are added by `world.ts`, which is
 * what knows where the islands are.
 */

export type Seat = {
  x: number
  z: number
  /** Which way he faces, as the ship's yaw is measured. */
  yaw: number
  /** The top of it over what his feet are on. */
  h: number
  /** How far to his left the board goes. */
  side: number
  /** And how far ahead of him, where there is something beside. */
  fore?: number
  /** How far round the camera may go, either way from in front of him. */
  round: number
  /** Where the camera looks instead, for a seat with something to look at: its bearing
   *  from his. It stays there, give or take `round`. */
  view?: number
  /** His feet are off the ground. */
  hung?: boolean
}

/** The fire on the beach in front of the cabin, and its two logs, in the cabin's own
 *  space: one with its back to the cabin and one side on. */
const FIRE = [-3.9, 8.7] as const
export const LOGS = [
  { x: FIRE[0] + 0.15, z: FIRE[1] - 1.55, turn: 0 },
  { x: FIRE[0] - 1.6, z: FIRE[1] + 0.25, turn: Math.PI / 2 },
] as const
export const LOG_H = 0.36
const [fx, fz] = hutToWorld(...FIRE)
export const CAMP = { x: fx, z: fz, y: hutGround(...FIRE), lx: FIRE[0], lz: FIRE[1], clear: 2.7 }

const at = (lx: number, lz: number, turn: number) => {
  const [x, z] = hutToWorld(lx, lz)
  return { x, z, yaw: HUT_AT.yaw + turn }
}
export const SEATS: Seat[] = [
  // Toward one end of a log, so that the board has somewhere to go past the other.
  ...LOGS.map((l, i): Seat => {
    const e = i ? 0.35 : -0.35
    return { ...at(l.x + Math.cos(l.turn) * e, l.z - Math.sin(l.turn) * e, l.turn), h: LOG_H, side: e * -4.8, round: 1.9 }
  }),
  // The bench on the porch, at the end of it nearer the door.
  { ...at(1.1, HUT.front + 0.36, 0), h: 0.47, side: -0.8, round: 0.8 },
  // The one in the garden on the crag, looking out past him to the west.
  (() => {
    const [x, z] = gardenToWorld(BENCH.x, BENCH.z)
    return { x, z, yaw: GARDEN.yaw, h: BENCH.h, side: 0.85, round: 0.1, view: -0.98 }
  })(),
]

const NEAR = 1.35 // metres from it
const STOPPED = 0.35 // units a second
const AFTER = 0.7 // seconds
const LEFT = 1.9 // how far he goes before he may sit there again
const DOWN = 1.15 // seconds to sit
const UP = 0.6

export type Sit = {
  /** Which seat, or -1. It is set from the moment he starts down until he is up. */
  at: number
  /** 0 standing, 1 sat. */
  k: number
  up: boolean
  still: number
  /** The one he has just left. */
  was: number
  /** Where he came to it from. */
  fx: number; fz: number; fyaw: number
}
export const makeSit = (): Sit => ({ at: -1, k: 0, up: false, still: 0, was: -1, fx: 0, fz: 0, fyaw: 0 })

/** `asked` is that he is being told to go somewhere, `can` that he is on his feet. */
export function stepSit(s: Sit, seats: readonly Seat[], dt: number, x: number, z: number, yaw: number, pace: number, asked: boolean, can: boolean, reduced: boolean): void {
  if (s.at >= 0) {
    if (asked || !can) s.up = true
    s.k = s.up ? Math.max(s.k - (reduced ? 1 : dt / UP), 0) : Math.min(s.k + (reduced ? 1 : dt / DOWN), 1)
    if (s.up && s.k === 0) { s.was = s.at; s.at = -1; s.up = false; s.still = 0 }
    return
  }
  if (s.was >= 0 && Math.hypot(x - seats[s.was]!.x, z - seats[s.was]!.z) > LEFT) s.was = -1
  let best = -1, least = NEAR
  if (can && !asked && pace < STOPPED) seats.forEach((q, i) => {
    const d = Math.hypot(x - q.x, z - q.z)
    if (i !== s.was && d < least) { least = d; best = i }
  })
  s.still = best < 0 ? 0 : s.still + dt
  if (s.still < AFTER) return
  Object.assign(s, { at: best, k: 0, up: false, still: 0, fx: x, fz: z, fyaw: yaw })
}

/** Where he is on the way down or up: from where he stood, turned round, to the
 *  seat; and off it a pace ahead, clear of whatever it stands against. */
export function sitting(s: Sit, seats: readonly Seat[], out: { x: number; z: number; yaw: number }) {
  const q = seats[s.at]!
  const k = s.k * s.k * (3 - 2 * s.k)
  const x = s.up ? q.x + Math.sin(q.yaw) * 0.7 : s.fx, z = s.up ? q.z + Math.cos(q.yaw) * 0.7 : s.fz
  const from = s.up ? q.yaw : s.fyaw
  // Turned by the time he is half way down.
  const t = Math.min(s.k * 1.8, 1)
  out.x = x + (q.x - x) * k
  out.z = z + (q.z - z) * k
  out.yaw = from + Math.atan2(Math.sin(q.yaw - from), Math.cos(q.yaw - from)) * t * t * (3 - 2 * t)
  return out
}
