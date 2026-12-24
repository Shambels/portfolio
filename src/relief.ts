import * as THREE from 'three/webgpu'
import { abs, dot, float, normalize, pow, step, texture, vec2, vec3 } from 'three/tsl'
import { FLOW, STEEP, TILE, bakeFlow, bakeTiles, flowHalf, type Tiles } from './carve'
import type { Carved } from './carve.worker'
import { HD } from './device'
import { ISLES } from './isles'

/**
 * `carve.ts`'s maps, in the shader: high definition's rock, wood, bark and moss, read off the
 * three sides of whatever it is on, since next to nothing here has UVs; and which way the
 * water goes round an isle.
 */

type Float = THREE.Node<'float'>
type Vec2 = THREE.Node<'vec2'>
type Vec3 = THREE.Node<'vec3'>

const map = (n: number, repeat: boolean) => {
  // One texel until the bytes are in, or a world without it carries four empty maps.
  const t = new THREE.DataTexture(new Uint8Array(HD ? n * n * 4 : 4), HD ? n : 1, HD ? n : 1, THREE.RGBAFormat)
  t.wrapS = t.wrapT = repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping
  t.magFilter = THREE.LinearFilter
  t.minFilter = repeat ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter
  t.generateMipmaps = repeat
  t.anisotropy = repeat ? 4 : 1
  return t
}
export const TILES = { rock: map(TILE, true), wood: map(TILE, true), bark: map(TILE, true), moss: map(TILE, true) }
const FLOWS = ISLES.map(() => map(FLOW, false))

/** For the curtain to wait on (`Opening`): the maps, and the two parts of the world that are
 *  only here and downloaded for it. */
export const CARVED = { done: !HD, grown: !HD, post: !HD }
if (HD) {
  const fill = ({ tiles, flows }: Carved) => {
    for (const k of Object.keys(tiles) as (keyof Tiles)[]) { TILES[k].image.data = tiles[k]; TILES[k].needsUpdate = true }
    flows.forEach((f, i) => { FLOWS[i]!.image.data = f; FLOWS[i]!.needsUpdate = true })
    CARVED.done = true
  }
  const here = () => fill({ tiles: bakeTiles(), flows: ISLES.map((i) => bakeFlow(i)) })
  try {
    const worker = new Worker(new URL('./carve.worker.ts', import.meta.url), { type: 'module' })
    worker.onmessage = (e: MessageEvent<Carved>) => { fill(e.data); worker.terminate() }
    worker.onerror = () => { worker.terminate(); here() }
    worker.postMessage(null)
  } catch { here() }
}

/** What a surface is like at a point: `h` 0 to 1, how much of a crack it is, and how the
 *  height goes, by the metre and along each axis, of a relief one metre deep. */
export type Relief = { h: Float; dark: Float; g: Vec3 }
const slope = (v: Vec2, size: number): Vec2 => v.mul(255 / 254).sub(0.5).mul((2 * STEEP) / size) as unknown as Vec2

/** By its own UVs, for the wood and the bark: `g` is along `u` and `v`, a tile being a metre. */
export function flat(t: THREE.Texture, uv: Vec2): Relief {
  const s = texture(t, uv)
  return { h: s.r, dark: s.a, g: vec3(slope(s.gb as unknown as Vec2, 1), 0) }
}
/** From three sides, `size` metres to the tile. `n` is which way it faces. */
export function relief(t: THREE.Texture, p: Vec3, n: Vec3, size: number, level?: number): Relief {
  const w3 = pow(abs(n), vec3(5))
  const w = w3.div(dot(w3, vec3(1)))
  const at = (uv: Vec2) => (level === undefined ? texture(t, uv.div(size)) : texture(t, uv.div(size)).level(float(level))) as unknown as THREE.Node<'vec4'>
  const x = at(p.zy as unknown as Vec2), y = at(p.xz as unknown as Vec2), z = at(p.xy as unknown as Vec2)
  const sx = slope(x.gb as unknown as Vec2, size), sy = slope(y.gb as unknown as Vec2, size), sz = slope(z.gb as unknown as Vec2, size)
  return {
    h: x.r.mul(w.x).add(y.r.mul(w.y)).add(z.r.mul(w.z)),
    dark: x.a.mul(w.x).add(y.a.mul(w.y)).add(z.a.mul(w.z)),
    g: vec3(0, sx.y, sx.x).mul(w.x).add(vec3(sy.x, 0, sy.y).mul(w.y)).add(vec3(sz.x, sz.y, 0).mul(w.z)),
  }
}
/** A normal with a relief `deep` metres deep on it. */
export const bent = (n: Vec3, g: Vec3, deep: Float | number): Vec3 =>
  normalize(n.sub(g.sub(n.mul(dot(g, n))).mul(deep)))

/** Where the water goes at a place, and how broken it is; nothing away from the two isles. */
export function flowAt(p: Vec2): { way: Vec2; white: Float; near: Float } {
  let way: Vec2 = vec2(0, 0), white: Float = vec2(0, 0).x, near: Float = vec2(0, 0).x
  ISLES.forEach((isle, k) => {
    const uv = p.sub(vec2(isle.pos[0], isle.pos[1])).div(flowHalf(isle) * 2).add(0.5)
    const s = texture(FLOWS[k]!, uv).level(float(0)) as unknown as THREE.Node<'vec4'>
    const edge = abs(uv.sub(0.5))
    const on = step(edge.x.max(edge.y), 0.495)
    way = way.add(s.rg.mul(255 / 254).sub(0.5).mul(2).mul(on)) as unknown as Vec2
    white = white.add(s.b.mul(on))
    near = near.add(s.a.mul(on))
  })
  return { way, white, near }
}
