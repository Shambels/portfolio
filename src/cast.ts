import * as THREE from 'three/webgpu'
import { attribute, texture } from 'three/tsl'
import { FLOATS, LIFT } from './berg'
import { SUNWARD as SUN } from './hour'
import { ISLES, RIM_MAX, isleHeight } from './isles'
import { GROUND } from './plateau'
import { ISLAND_SPREAD, LANDMARKS } from './world'

/**
 * The shadows on the ground, and the pools of lamplight.
 *
 * Painted once, while the world is made and before the curtain goes up: every
 * triangle of whatever stands still (`userData.casts`) is laid down flat, away
 * from the sun, in a map of the island it is on, and the ground reads the map. No
 * shadow pass, nothing drawn twice, and it costs one texture read a pixel of land.
 * What it cannot do is move, so what moves has a soft patch under it instead
 * (`Glimmer.tsx`).
 *
 * The sun is sixteen degrees up and at dusk four, and a palm's shadow would be
 * thirty metres long and then a hundred: they are drawn as long as the thing is
 * tall (`LONG`), which is what a shadow in a drawing is.
 */

const SIZE = 1024
/** Metres along the ground for a metre up. */
const LONG = 1.05

/** Where in the map an island is, and how much of the world that is. */
type Tile = { x: number; z: number; half: number; u: number; v: number; s: number; floor: (x: number, z: number) => number }

export const ISLE_TILES: Tile[] = ISLES.map((i, k) => ({
  x: i.pos[0], z: i.pos[1], half: i.radius * RIM_MAX, u: (k % 2) * 512, v: 0, s: 512,
  floor: (x, z) => Math.max(isleHeight(i, x, z), 0),
}))
export const LAND_TILES: Tile[] = LANDMARKS.map((l, k) => {
  const ice = l.landmark === FLOATS
  const floor = ice ? GROUND + LIFT : GROUND
  return { x: l.pos[0], z: l.pos[2], half: l.radius * ISLAND_SPREAD * (ice ? 2.2 : 1.15), u: (k % 4) * 256, v: 512 + Math.floor(k / 4) * 256, s: 256, floor: () => floor }
})
if (import.meta.env.DEV) console.assert(ISLES.length <= 2 && LANDMARKS.length <= 8, 'cast.ts: the map has room for two isles and eight islands')

const bytes = new Uint8Array(SIZE * SIZE * 4)
const map = new THREE.DataTexture(bytes, SIZE, SIZE, THREE.RGBAFormat)
map.magFilter = map.minFilter = THREE.LinearFilter
map.needsUpdate = true

/** What the ground reads: how much of the sun is kept off it, and how much of a
 *  lamp is on it. For a mesh that `spotted` has seen. */
export const spot = () => {
  const s = texture(map, attribute<'vec2'>('spot', 'vec2'))
  return { shade: s.r, pool: s.g }
}
/** Tells every corner of a ground where it is in the map. The mesh stands at the
 *  tile's middle. */
export function spotted(g: THREE.BufferGeometry, t: Tile) {
  const p = g.attributes.position as THREE.BufferAttribute
  const out = new Float32Array(p.count * 2)
  const at = (d: number, from: number) => (from + 1.5 + THREE.MathUtils.clamp(d / t.half / 2 + 0.5, 0, 1) * (t.s - 3)) / SIZE
  for (let i = 0; i < p.count; i++) { out[i * 2] = at(p.getX(i), t.u); out[i * 2 + 1] = at(p.getZ(i), t.v) }
  g.setAttribute('spot', new THREE.BufferAttribute(out, 2))
  return g
}

/** What gives light at dusk, for its pool here and its streak on the water. */
export type Light = { x: number; y: number; z: number; /** Of the pool, metres. */ r: number; /** 1 for a lantern. */ s: number }
export const LIGHTS: Light[] = []

const _v = new THREE.Vector3()
const _m = new THREE.Matrix4()
const _i = new THREE.Matrix4()

/** Paints it: called once, with the whole scene in. */
export function cast(scene: THREE.Object3D) {
  const long = Math.hypot(SUN.x, SUN.z)
  const ux = (-SUN.x / long) * LONG, uz = (-SUN.z / long) * LONG
  const tiles = [...ISLE_TILES, ...LAND_TILES]
  const cover = new Float32Array(SIZE * SIZE)

  const lay = (g: THREE.BufferGeometry, m: THREE.Matrix4) => {
    const p = g.attributes.position as THREE.BufferAttribute
    const n = p.count
    if (!n) return
    _v.fromBufferAttribute(p, 0).applyMatrix4(m)
    const t = tiles.find((q) => Math.max(Math.abs(_v.x - q.x), Math.abs(_v.z - q.z)) < q.half)
    if (!t) return
    const k = (t.s - 3) / (t.half * 2)
    const px = new Float32Array(n), pz = new Float32Array(n)
    for (let i = 0; i < n; i++) {
      _v.fromBufferAttribute(p, i).applyMatrix4(m)
      // How far it is over the ground its shadow lands on, near enough: over the
      // ground under it, and then over where that says.
      let h = Math.max(_v.y - t.floor(_v.x, _v.z), 0)
      h = Math.max(_v.y - t.floor(_v.x + ux * h, _v.z + uz * h), 0)
      px[i] = (_v.x + ux * h - t.x + t.half) * k
      pz[i] = (_v.z + uz * h - t.z + t.half) * k
    }
    const at = g.index
    const count = at ? at.count : n
    for (let i = 0; i < count; i += 3) {
      const a = at ? at.getX(i) : i, b = at ? at.getX(i + 1) : i + 1, c = at ? at.getX(i + 2) : i + 2
      fill(t, px[a]!, pz[a]!, px[b]!, pz[b]!, px[c]!, pz[c]!)
    }
  }
  const fill = (t: Tile, ax: number, ay: number, bx: number, by: number, cx: number, cy: number) => {
    const area = (bx - ax) * (cy - ay) - (cx - ax) * (by - ay)
    const x0 = Math.max(Math.floor(Math.min(ax, bx, cx)), 0), x1 = Math.min(Math.floor(Math.max(ax, bx, cx)), t.s - 4)
    const y0 = Math.max(Math.floor(Math.min(ay, by, cy)), 0), y1 = Math.min(Math.floor(Math.max(ay, by, cy)), t.s - 4)
    if (x1 < x0 || y1 < y0) return
    // Smaller than a pixel: as much of one as it covers.
    if (x1 - x0 < 2 && y1 - y0 < 2) {
      const part = (Math.abs(area) * 0.4) / ((x1 - x0 + 1) * (y1 - y0 + 1))
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) cover[(t.v + 1 + y) * SIZE + t.u + 1 + x]! += part
      return
    }
    const s = area < 0 ? -1 : 1
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const qx = x + 0.5, qy = y + 0.5
      if (((bx - ax) * (qy - ay) - (qx - ax) * (by - ay)) * s < 0) continue
      if (((cx - bx) * (qy - by) - (qx - bx) * (cy - by)) * s < 0) continue
      if (((ax - cx) * (qy - cy) - (qx - cx) * (ay - cy)) * s < 0) continue
      cover[(t.v + 1 + y) * SIZE + t.u + 1 + x] = 1
    }
  }

  scene.updateMatrixWorld()
  const walk = (o: THREE.Object3D, casts: boolean) => {
    if (o.userData.ink) return
    casts ||= !!o.userData.casts
    const mesh = o as THREE.InstancedMesh
    if (casts && mesh.isMesh && !(mesh.material as unknown as THREE.Material).transparent) {
      if (mesh.isInstancedMesh) {
        for (let i = 0; i < mesh.count; i++) {
          mesh.getMatrixAt(i, _i)
          lay(mesh.geometry, _m.multiplyMatrices(mesh.matrixWorld, _i))
        }
      } else lay(mesh.geometry, mesh.matrixWorld)
    }
    for (const c of o.children) walk(c, casts)
  }
  walk(scene, false)

  // Softened a pixel each way, tile by tile, so that none runs into the next.
  for (const t of tiles) {
    for (let y = 1; y < t.s - 1; y++) for (let x = 1; x < t.s - 1; x++) {
      const q = (t.v + y) * SIZE + t.u + x
      let sum = 0
      for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) sum += Math.min(cover[q + j * SIZE + i]!, 1) * (2 - Math.abs(i)) * (2 - Math.abs(j))
      bytes[q * 4] = (sum / 16) * 255
    }
    for (const l of LIGHTS) {
      if (Math.max(Math.abs(l.x - t.x), Math.abs(l.z - t.z)) > t.half) continue
      const k = (t.s - 3) / (t.half * 2)
      const cx = (l.x - t.x + t.half) * k + 1, cz = (l.z - t.z + t.half) * k + 1, r = l.r * k
      for (let y = Math.max(Math.floor(cz - r), 1); y < Math.min(cz + r, t.s - 1); y++) for (let x = Math.max(Math.floor(cx - r), 1); x < Math.min(cx + r, t.s - 1); x++) {
        const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cz) / r
        if (d >= 1) continue
        const q = ((t.v + y) * SIZE + t.u + x) * 4 + 1
        bytes[q] = Math.min(255, bytes[q]! + 255 * l.s * (1 - d * d) ** 2)
      }
    }
  }
  map.needsUpdate = true
}
