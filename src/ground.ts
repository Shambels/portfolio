import type * as THREE from 'three/webgpu'
import { attribute, mix, normalLocal, positionLocal, positionWorld, sin, smoothstep, vec3, vertexStage } from 'three/tsl'
import { isleHeight, type Isle } from './isles'
import { stone } from './flora'
import { fractal } from './noise'
import { TILES, bent, relief } from './relief'
import { stairDoor, stairPortal } from './stairs'

/**
 * The isles' ground in high definition: the bands of sand, scrub, jungle and rock where
 * `materials` in `Isle.tsx` has them, each made of what it is, and the cliffs carved.
 */

type Vec3 = THREE.Node<'vec3'>
type Float = THREE.Node<'float'>

/** Three times the corners each way: a crack is half a metre across. */
export const FINER = 3
/** How deep the deepest crack goes, metres. The crag's passage has over two of rock round it. */
export const CARVE = 0.75

const S = (a: number, b: number, x: number) => { const t = Math.min(Math.max((x - a) / (b - a), 0), 1); return t * t * (3 - 2 * t) }
/** How much of the carving there is at a place: all of it on a cliff, and none on whatever can
 *  be walked on (`MAX_CLIMB`), so that nobody stands on air; nor by the passage's two doors,
 *  or it would show. */
export function carved(i: Isle, x: number, z: number): number {
  const e = 0.35
  const s = Math.hypot(isleHeight(i, x + e, z) - isleHeight(i, x - e, z), isleHeight(i, x, z + e) - isleHeight(i, x, z - e)) / (2 * e)
  let k = S(1.25, 2, s) * S(0.2, 1.4, isleHeight(i, x, z))
  if (i.strand) for (const d of [stairDoor(), stairPortal()]) k *= S(2.9, 4.4, Math.hypot(x - d.x, z - d.z))
  return k
}

type Palette = Record<'SEABED' | 'SHELF' | 'WET' | 'SAND' | 'SCRUB' | 'JUNGLE' | 'CANOPY' | 'ROCK' | 'CRAG', Vec3>

/** Where the ground is once it is carved, its colour, and which way each bit of it faces. */
export function fineGround(C: Palette): { position: Vec3; colour: Vec3; n: Vec3 } {
  const much = attribute<'float'>('carve', 'float')
  // Before it is carved, or what is on the walls of a crack would be stretched down them. The
  // mesh stands at the isle's middle, and the relief goes by the world.
  const at = positionWorld as unknown as Vec3
  const flatAt = vertexStage(positionWorld) as unknown as Vec3
  const flatN = vertexStage(normalLocal) as unknown as Vec3
  const h = relief(TILES.rock, positionLocal as unknown as Vec3, normalLocal as unknown as Vec3, 7, 1).h
  const position = positionLocal.sub(normalLocal.mul(h.oneMinus().mul(much).mul(CARVE))) as unknown as Vec3

  const n = flatN.normalize() as unknown as Vec3
  const p = vertexStage(positionLocal) as unknown as Vec3
  const y = at.y
  const blotch = vertexStage(fractal(flatAt.mul(0.045), 3)) as unknown as Float
  const clump = fractal(at.mul(0.26), 2), brush = fractal(at.mul(0.9), 2)

  // Sand: ripples the wind left, drifting off as it nears the grass, and the grain.
  const grain = fractal(at.mul(9), 2)
  const line = at.x.mul(3.1).add(at.z.mul(4.7)).add(blotch.mul(14)).add(brush.mul(2.6))
  const ripple = sin(line).mul(smoothstep(0.35, 0.9, y)).mul(smoothstep(2.4, 1.6, y))
  const damp = smoothstep(0.75, 0.1, y.add(brush.mul(0.22)))
  let sand: Vec3 = C.SAND.mul(grain.mul(0.16).add(1)).mul(ripple.mul(0.05).add(1)) as unknown as Vec3
  // Shells and what the tide left, in a line of it.
  const wrack = smoothstep(0.16, 0.0, y.sub(0.85).add(brush.mul(0.5)).abs()).mul(smoothstep(0.12, 0.3, fractal(at.mul(5.3), 2)))
  sand = mix(sand, vec3(0.36, 0.29, 0.17), wrack.mul(0.7))
  sand = mix(sand, C.WET.mul(0.82), damp)
  const sandN = vec3(3.1, 0, 4.7).mul(sin(line.add(1.57)).mul(smoothstep(0.35, 0.9, y)).mul(smoothstep(2.4, 1.6, y)).mul(0.012))

  // What grows on it, in cushions, of more than one green.
  const turf = relief(TILES.moss, p, n, 2.3)
  const fine = relief(TILES.moss, p, n, 0.7)
  const lush = turf.h.mul(0.75).add(fine.h.mul(0.6)).add(0.18)
  const tint = turf.dark.sub(0.45)
  const scrub = mix(C.SCRUB, vec3(0.62, 0.62, 0.24), tint.mul(0.8).clamp(0, 1)).mul(lush)
  let green = mix(C.JUNGLE, C.SCRUB, tint.mul(0.75).clamp(0, 0.6)).mul(lush)
  green = mix(green, C.CANOPY.mul(lush), smoothstep(0.02, 0.2, clump.add(brush.mul(0.12))).mul(smoothstep(3.6, 4.4, y.add(blotch))))
  // Leaf litter and bare earth between.
  const bare = smoothstep(0.1, 0.32, fractal(at.mul(0.62), 2).sub(turf.h.mul(0.22)))
  green = mix(green, vec3(0.24, 0.16, 0.09).mul(fine.h.mul(0.8).add(0.6)), bare.mul(0.55))

  let col: Vec3 = mix(C.SEABED, C.SHELF, smoothstep(-7, -1.4, y))
  col = mix(col, C.WET, smoothstep(-0.9, -0.35, y))
  col = mix(col, sand, smoothstep(0.02, 0.2, y.add(brush.mul(0.12))))
  const toScrub = smoothstep(2.0, 2.45, y.add(blotch.mul(1.1)).add(brush.mul(0.5)).add(turf.h.mul(0.35)).sub(0.15))
  col = mix(col, scrub, toScrub)
  col = mix(col, green, smoothstep(4.0, 4.7, y.add(blotch.mul(1.6)).add(brush.mul(0.5))))

  const r = stone(p, n, much.mul(CARVE).max(0.16) as unknown as Float, smoothstep(1.5, 0.3, y.add(brush.mul(0.4))), C.ROCK.mul(1.35) as unknown as Vec3, vec3(0.36, 0.33, 0.38) as unknown as Vec3, C.JUNGLE)
  const steep = n.y.oneMinus()
  const rocky = smoothstep(0.4, 0.5, steep.add(brush.mul(0.08))).mul(smoothstep(0.9, 1.4, y)) as unknown as Float
  col = mix(col, r.colour, rocky)
  const soft = bent(bent(n, turf.g, toScrub.mul(0.07)), fine.g, toScrub.mul(0.022)).sub(sandN.mul(toScrub.oneMinus())).normalize()
  return { position, colour: col, n: mix(soft, r.n, rocky).normalize() as unknown as Vec3 }
}
