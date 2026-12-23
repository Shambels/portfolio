import { ISLES, isleHeight, isleShore } from './isles.ts'

/**
 * The cabin on the home isle: where it stands, what of it is walked on, and what
 * of it stops him. Up on posts at the back of the beach he starts on, a little way
 * round from where he stands, with its porch to the sea.
 *
 * Everything is in its own space: +z is out to sea, and the floor is `deck`. No
 * three, so `hut.check.ts` walks him up the steps in node. `Cabin.tsx` draws it.
 * (Not `cabin.ts`: macOS cannot tell that from `Cabin.tsx`.)
 */

/** Radians round the beach from where he starts, and how far up it. */
const TURN = 0.72
const UP = 0.66

const isle = ISLES[0]!
const bearing = Math.atan2(-isle.pos[1], -isle.pos[0]) + TURN
const out = isleShore(isle, bearing) * UP
const x = isle.pos[0] + Math.cos(bearing) * out
const z = isle.pos[1] + Math.sin(bearing) * out
const yaw = Math.atan2(Math.cos(bearing), Math.sin(bearing))
const c = Math.cos(yaw)
const s = Math.sin(yaw)

/** Its own space to the world's, on the flat, and back. */
export const hutToWorld = (lx: number, lz: number): [number, number] => [x + lx * c + lz * s, z - lx * s + lz * c]
export const hutToLocal = (wx: number, wz: number): [number, number] =>
  [(wx - x) * c - (wz - z) * s, (wx - x) * s + (wz - z) * c]
/** The ground under a point of it, in world Y. */
export const hutGround = (lx: number, lz: number) => { const [wx, wz] = hutToWorld(lx, lz); return isleHeight(isle, wx, wz) }

/** Half its width; the house from `back` to `front`, the porch on to `edge`, and the
 *  steps, `step` either side of the middle, down to `foot`. */
export const HUT = { half: 2.15, back: -2.9, front: 0.2, edge: 2.1, step: 0.75, foot: 3.9, wall: 2.35, ridge: 4.0 }

/** The floor, in world Y: clear of the ground at the back of the house. */
const deck = Math.max(hutGround(-HUT.half, HUT.back), hutGround(HUT.half, HUT.back), hutGround(0, HUT.back)) + 0.12
export const HUT_AT = { x, z, yaw, deck }
/** How far from the middle nothing may be planted. */
export const HUT_CLEAR = 5.4

/** What he stands on there, in world Y, and a long way down where there is none. */
export function hutDeck(wx: number, wz: number): number {
  if (Math.abs(wx - x) > 6 || Math.abs(wz - z) > 6) return -9
  const [lx, lz] = hutToLocal(wx, wz)
  if (Math.abs(lx) <= HUT.half && lz >= HUT.back && lz <= HUT.edge) return deck
  if (Math.abs(lx) <= HUT.step && lz > HUT.edge && lz <= HUT.foot) {
    return deck + (hutGround(lx, HUT.foot) - deck) * ((lz - HUT.edge) / (HUT.foot - HUT.edge))
  }
  return -9
}

/** How high the camera has to be to be over the roof, coming in from outside it. */
export function hutOver(wx: number, wz: number): number {
  const [lx, lz] = hutToLocal(wx, wz)
  const d = Math.hypot(Math.max(Math.abs(lx) - HUT.half - 0.4, 0), Math.max(HUT.back - 0.4 - lz, lz - HUT.edge - 0.4, 0))
  if (d > 3) return -9
  const u = 1 - d / 3
  return deck - 1 + (HUT.ridge + 1.6) * u * u * (3 - 2 * u)
}

const box = (x0: number, x1: number, z0: number, z1: number) => [{ x: x0, z: z0 }, { x: x1, z: z0 }, { x: x1, z: z1 }, { x: x0, z: z1 }]
const { half, back, front, edge, step, foot } = HUT
/** The house, the porch's rails and the steps', as `plateau.ts` has a wall. */
export const HUT_WALLS = [
  box(-half, half, back, front),
  box(-half - 0.08, -half + 0.04, front, edge), box(half - 0.04, half + 0.08, front, edge),
  box(-half, -step - 0.05, edge - 0.06, edge + 0.06), box(step + 0.05, half, edge - 0.06, edge + 0.06),
  box(-step - 0.16, -step - 0.05, edge, foot - 0.35), box(step + 0.05, step + 0.16, edge, foot - 0.35),
]
