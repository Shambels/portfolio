import { Suspense, useEffect, useMemo, useRef, type RefObject } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three/webgpu'
import { attribute, cameraPosition, min, modelWorldMatrix, normalLocal, positionLocal, sin, smoothstep, time, uniform, uv, vec3, vec4 } from 'three/tsl'
import { Afloat } from './Islands'
import { FLOATS } from './berg'
import { PHONE, STAGE } from './device'
import { Ink } from './Ink'
import { SHIP } from './Ship'
import { PLANTS, SLING, SPREAD, STATIC, WAYS, flock, habitat, makeCritter, stepCritter, stepStatic, type Critter, type Item } from './habitat'
import { DIM, dusk } from './hour'
import { foliage, library } from './Isle'
import { useGLTF } from './gltf'
import { fractal } from './noise'
import { swell } from './Scenery'
import { HOLD, railDistance, RIDING } from './tablo'
import palmUrl from './models/palm.glb?url'
import { BERG_AT, HITS, ISLAND_SPREAD, LANDMARKS, footing, landmarkYaw, overWater } from './world'

/**
 * What `habitat.ts` puts on the project islands, drawn. The palms, ferns and
 * boulders are the home isle's (`Planted`); the rest is made here out of cones,
 * balls and boxes with a colour each: no model, no texture. What stands still is
 * one mesh an island and its grass another, and an animal is one instanced mesh a
 * kind.
 *
 * It moves only while he is within `AWAKE` of it, and not at all for a visitor
 * who asked for less motion.
 */

if (import.meta.env.DEV) console.assert(SPREAD === ISLAND_SPREAD, 'habitat.ts lays things out on islands of another size')

const REDUCED = window.matchMedia('(prefers-reduced-motion: reduce)').matches
const T = time.mul(REDUCED ? 0 : 1)
/** Past this an animal is a pixel or two: not moved and not drawn. */
const AWAKE = 70

// ------------------------------------------------------------------ the pen

const _m = new THREE.Matrix4()
const _q = new THREE.Quaternion()
const _e = new THREE.Euler()
const _p = new THREE.Vector3()
const _s = new THREE.Vector3()
const _v = new THREE.Vector3()
const _c = new THREE.Color()

type Turn = { rx?: number; ry?: number; rz?: number; s?: [number, number, number] }

/** Collects shapes into one flat-shaded geometry with a colour a face, and in
 *  `sway` how far each vertex goes with the wind. */
class Pen {
  private pos: number[] = []
  private col: number[] = []
  private swing: number[] = []
  /** Where the thing being drawn stands. */
  at = new THREE.Matrix4()
  /** How much of the wind it takes, by the square of the height — or, for what
   *  hangs, of how far under `hang` it is. */
  sway = 0
  hang = 0

  put(g: THREE.BufferGeometry, color: string, x = 0, y = 0, z = 0, { rx = 0, ry = 0, rz = 0, s = [1, 1, 1] }: Turn = {}) {
    const flat = g.index ? g.toNonIndexed() : g
    const p = flat.attributes.position as THREE.BufferAttribute
    _m.compose(_p.set(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz)), _s.set(...s))
    _c.set(color)
    for (let i = 0; i < p.count; i++) {
      _v.fromBufferAttribute(p, i).applyMatrix4(_m)
      const h = Math.max(this.hang ? this.hang - _v.y : _v.y, 0)
      _v.applyMatrix4(this.at)
      this.pos.push(_v.x, _v.y, _v.z)
      this.col.push(_c.r, _c.g, _c.b)
      this.swing.push(this.sway * h * h)
    }
    if (flat !== g) flat.dispose()
    g.dispose()
    return this
  }
  /** Upright from its foot. `n` sides, `top` 0 for a cone. */
  post(color: string, foot: number, top: number, h: number, n: number, x = 0, y = 0, z = 0, t?: Turn) {
    return this.put(new THREE.CylinderGeometry(top, foot, h, n).translate(0, h / 2, 0), color, x, y, z, t)
  }
  ball(color: string, r: number, x = 0, y = 0, z = 0, t?: Turn, round = 1) {
    return this.put(new THREE.IcosahedronGeometry(r, round), color, x, y, z, t)
  }
  box(color: string, w: number, h: number, d: number, x = 0, y = 0, z = 0, t?: Turn) {
    return this.put(new THREE.BoxGeometry(w, h, d), color, x, y, z, t)
  }
  /** `soft` for grass: lit as the ground it stands in is, every blade alike. */
  done(soft = false): THREE.BufferGeometry | null {
    if (!this.pos.length) return null
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3))
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3))
    g.setAttribute('sway', new THREE.Float32BufferAttribute(this.swing, 1))
    g.computeVertexNormals()
    if (soft) {
      const up = g.attributes.normal as THREE.BufferAttribute
      for (let i = 0; i < up.count; i++) up.setXYZ(i, 0, 1, 0)
      return g
    }
    // Which way is out at each corner, all the faces that meet there together:
    // the outline is pushed along it, and stays closed.
    const n = g.attributes.normal as THREE.BufferAttribute
    const sum = new Map<string, THREE.Vector3>()
    const key = (i: number) => `${this.pos[i * 3]!.toFixed(3)},${this.pos[i * 3 + 1]!.toFixed(3)},${this.pos[i * 3 + 2]!.toFixed(3)}`
    for (let i = 0; i < n.count; i++) {
      const at = sum.get(key(i))
      if (at) at.add(_v.fromBufferAttribute(n, i))
      else sum.set(key(i), new THREE.Vector3().fromBufferAttribute(n, i))
    }
    const out = new Float32Array(n.count * 3)
    for (let i = 0; i < n.count; i++) _v.copy(sum.get(key(i))!).normalize().toArray(out, i * 3)
    g.setAttribute('outward', new THREE.BufferAttribute(out, 3))
    return g
  }
}

// ------------------------------------------------------------ what stands

// Everything is in these: the home isle's greens gone dry, and what a beach is
// furnished with. One stronger colour an island, and it is a flower.
const OLIVE = ['#7f8f4a', '#6b7d3f', '#95a05c', '#5c7342', '#a7a66a']
const LEAF = ['#4e6d38', '#5d7d40', '#456236', '#6a8a48', '#54733c']
const PALE = ['#d8c58c', '#cdb87a', '#e2d3a0', '#c4b27c', '#d6c794']
const LINEN = '#ece2cd'
const DRIFT = '#a8977c'
const WOOD = '#8a6a48'
const DARK = '#5e4733'
const CLAY = '#b5694a'
const BLOOM = ['#b8406f', '#c9566f', '#a8386a', '#cf7259', '#bd4a78']
const PI = Math.PI

/** What is grass, and goes in the mesh with no outline. */
const SOFT = new Set(['grass', 'reed', 'laid', 'petals'])

/** Blades out of one foot, each bent over once. */
function blades(p: Pen, colours: string[], n: number, h: number, lean: number, from: number) {
  for (let k = 0; k < n; k++) {
    const a = from + k * 2.4
    const c = colours[(k + Math.floor(from)) % 5]!
    const tall = h * (0.7 + ((k * 7) % 5) * 0.1)
    const tip = lean * (0.5 + ((k * 3) % 4) * 0.25)
    const x = Math.cos(a) * 0.06, z = Math.sin(a) * 0.06
    // A post turned by `rz` then `ry` leans to -x, turned round: so to `a`.
    p.post(c, 0.022, 0.014, tall * 0.6, 3, x, -0.02, z, { ry: -a, rz: -tip * 0.45 })
      .post(c, 0.014, 0, tall * 0.5, 3, x + Math.cos(a) * Math.sin(tip * 0.45) * tall * 0.6, Math.cos(tip * 0.45) * tall * 0.6 - 0.03, z + Math.sin(a) * Math.sin(tip * 0.45) * tall * 0.6, { ry: -a, rz: -tip })
  }
}

/** One of each kind of thing, drawn standing at the origin. `leaf` takes what is too
 *  thin for an outline, which would be all there was of it. */
const THINGS: Record<string, (p: Pen, i: Item, leaf: Pen) => void> = {
  grass(p, i) { p.sway = 0.3; blades(p, OLIVE, 8, 0.62, 0.9, i.tint) },
  reed(p, i) { p.sway = 0.16; blades(p, PALE, 4, 1.05, 0.42, i.tint) },
  // Pressed over, all one way.
  laid(p, i) {
    for (let k = 0; k < 4; k++) p.post(PALE[(i.tint + k) % 5]!, 0.024, 0, 0.75, 3, (k - 1.5) * 0.12, 0.02 + (k % 2) * 0.02, -0.3, { rx: 1.46, rz: (k - 1.5) * 0.06 })
  },
  petals(p, i) {
    for (let k = 0; k < 6; k++) p.ball(BLOOM[(i.tint + k) % 5]!, 0.045, Math.cos(k * 2.4) * (0.1 + k * 0.07), 0.012, Math.sin(k * 2.4) * (0.1 + k * 0.07), { ry: k, s: [1, 0.12, 0.7] }, 0)
  },
  pebble(p, i) {
    p.ball(['#8d8a86', '#a59b8c', '#7a7a7c', '#b0a28d', '#8a7f74'][i.tint]!, 0.11, 0, 0.03, 0, { s: [1.3, 0.6, 1] }, 0)
  },
  shell(p, i) {
    p.post(['#e6d3c2', '#dcbfae', '#efe6d8', '#cfb4b0', '#e3d2b4'][i.tint]!, 0.09, 0, 0.2, 6, 0, 0.05, 0, { rz: 1.45 })
  },
  driftwood(p) {
    p.post(DRIFT, 0.09, 0.06, 1.3, 6, 0, 0.06, 0, { rz: 1.5 }).post('#978669', 0.045, 0.02, 0.45, 5, -0.5, 0.08, 0, { rz: 0.7, rx: 0.5 })
  },
  agave(p, i) {
    for (let k = 0; k < 11; k++) p.post(k % 2 ? '#7c9a80' : '#6a8a72', 0.075, 0, 0.6 + (k % 3) * 0.08, 4, 0, -0.02, 0, { ry: k * 2.4, rz: k < 7 ? -0.95 : -0.42, s: [0.45, 1, 1] })
    if (i.tint === 1) p.post('#8f9a63', 0.03, 0.016, 1.35, 5).ball('#c9b36a', 0.09, 0, 1.38, 0, { s: [1, 1.8, 1] }, 0)
  },
  // A stake with an arm, and the lamp hangs off it (`lamps`).
  stake(p) {
    p.post(WOOD, 0.028, 0.022, 1.12, 5).post(WOOD, 0.016, 0.014, 0.2, 4, 0, 1.06, 0, { rx: 1.3 })
  },
  pole(p) { p.post(WOOD, 0.05, 0.035, 2.15, 6, 0, -0.02, 0, { rz: 0.03 }) },
  // Arching branches with the flower on the outer half of them.
  bougainvillea(p, i) {
    p.sway = 0.03
    for (let k = 0; k < 7; k++) {
      const a = k * 0.9 + i.tint, x = Math.cos(a), z = Math.sin(a)
      p.post('#6f5a43', 0.03, 0.018, 0.75, 4, 0, 0, 0, { ry: -a, rz: -0.5 })
      p.ball(OLIVE[(k + 1) % 5]!, 0.2, x * 0.34, 0.6, z * 0.34, { ry: a, s: [1.2, 0.7, 1] }, 0)
      for (let q = 0; q < 7; q++) {
        const u = 0.3 + q * 0.075, side = ((q * 5) % 3 - 1) * 0.1
        p.ball(BLOOM[(i.tint + k + q) % 5]!, 0.095 - (q % 3) * 0.015, x * u - z * side, 0.84 - (u - 0.3) ** 2 * 1.7 + (q % 2) * 0.05, z * u + x * side, { ry: a + q, rx: q, s: [1.1, 0.8, 1] }, 0)
      }
    }
    for (let q = 0; q < 6; q++) p.ball(BLOOM[(i.tint + q) % 5]!, 0.13, Math.cos(q * 2.4) * 0.05 * q, 0.92 - q * 0.01, Math.sin(q * 2.4) * 0.05 * q, { ry: q, s: [1.2, 0.75, 1] }, 0)
  },
  // Linen, drying.
  line(p) {
    for (const x of [-1.45, 1.45]) p.post(WOOD, 0.045, 0.035, 1.75, 6, x, -0.02, 0, { rz: x > 0 ? -0.05 : 0.05 })
    p.post('#cbbf9f', 0.008, 0.008, 2.98, 3, 1.49, 1.63, 0, { rz: PI / 2 })
    p.hang = 1.64
    p.sway = 0.09
    for (const [x, w, h, c] of [[-0.86, 0.72, 1.0, LINEN], [0.02, 0.8, 1.15, '#f3ecdd'], [0.88, 0.62, 0.82, '#d9b79a']] as const) {
      p.put(new THREE.BoxGeometry(w, h, 0.018, 2, 5, 1), c, x, 1.64 - h / 2, 0)
      for (const e of [-1, 1]) p.box(WOOD, 0.025, 0.07, 0.035, x + e * w * 0.4, 1.65, 0)
    }
    p.hang = 0
  },
  table(p) {
    // The shade over it is thatch.
    p.post(WOOD, 0.05, 0.04, 2.05, 7)
    for (let k = 0; k < 3; k++) p.post(['#b79f6c', '#c7b07c', '#d3be8c'][k]!, 1.35 - k * 0.38, 0.95 - k * 0.38, 0.24, 11, 0, 1.78 + k * 0.17, 0)
    p.post('#d3be8c', 0.24, 0, 0.2, 9, 0, 2.29, 0)
      .post(WOOD, 0.42, 0.42, 0.045, 12, 0, 0.5, 0)
    for (const [x, z] of [[0.24, 0.12], [-0.22, -0.14]] as const) p.post('#d99a4e', 0.035, 0.045, 0.12, 7, x, 0.545, z).post('#f1ead9', 0.046, 0.048, 0.03, 7, x, 0.665, z)
  },
  // Rattan, low, and leaning back.
  chair(p) {
    p.box('#c2a06c', 0.62, 0.07, 0.6, 0, 0.36, 0, { rx: -0.1 }).box('#b3905c', 0.62, 0.72, 0.06, 0, 0.66, -0.36, { rx: -0.42 }).box(LINEN, 0.52, 0.09, 0.5, 0, 0.42, 0.02, { rx: -0.1 })
    for (const x of [-1, 1]) {
      p.box('#a5834f', 0.06, 0.05, 0.62, x * 0.33, 0.6, -0.02)
      for (const z of [-0.24, 0.26]) p.post('#a5834f', 0.026, 0.026, z > 0 ? 0.6 : 0.42, 5, x * 0.31, 0, z)
    }
  },
  // Stubby forks, a rosette on each, white with a yellow eye.
  frangipani(p, i, leaf) {
    p.post('#8f8272', 0.085, 0.065, 0.6, 6)
    p.sway = leaf.sway = 0.008
    for (let k = 0; k < 5; k++) {
      const a = k * 1.257 + i.tint, x = Math.cos(a), z = Math.sin(a)
      const h = 1.25 + (k % 2) * 0.22
      p.post('#8f8272', 0.05, 0.036, 0.85, 5, 0, 0.55, 0, { ry: -a, rz: -0.72 + (k % 2) * 0.2 })
      for (let q = 0; q < 6; q++) leaf.ball(LEAF[(q + k) % 4]!, 0.2, x * 0.56 + Math.cos(q * 1.05) * 0.17, h, z * 0.56 + Math.sin(q * 1.05) * 0.17, { ry: -q * 1.05, rz: 0.25, s: [1.15, 0.12, 0.42] }, 0)
      for (let q = 0; q < 4; q++) leaf.ball('#f7efdf', 0.06, x * 0.56 + Math.cos(q * 1.6 + k) * 0.09, h + 0.09, z * 0.56 + Math.sin(q * 1.6 + k) * 0.09, { s: [1, 0.5, 1] }, 0)
      leaf.ball('#e5b94f', 0.035, x * 0.56, h + 0.13, z * 0.56, undefined, 0)
    }
  },
  // Washed up, corked, and there is something in it.
  bottle(p) {
    p.post('#7fae9b', 0.075, 0.075, 0.26, 8, 0.13, 0.05, 0, { rz: PI / 2 + 0.12 }).post('#7fae9b', 0.075, 0.03, 0.07, 8, -0.13, 0.08, 0, { rz: PI / 2 + 0.12 })
      .post('#7fae9b', 0.03, 0.028, 0.09, 7, -0.2, 0.09, 0, { rz: PI / 2 + 0.12 }).post('#a57b4a', 0.026, 0.024, 0.05, 6, -0.285, 0.1, 0, { rz: PI / 2 + 0.12 })
      .post('#efe4c8', 0.045, 0.045, 0.2, 7, 0.1, 0.075, 0.045, { rz: PI / 2 + 0.12 })
  },
  // Faded, with a towel in its shade.
  parasol(p) {
    p.post('#d9d0bd', 0.035, 0.035, 2.05, 6, 0, 0, 0, { rz: 0.14 })
    for (let k = 0; k < 8; k++) p.put(new THREE.ConeGeometry(1.2, 0.42, 2, 1, false, (k / 8) * PI * 2, PI / 4), k % 2 ? '#c98a6b' : LINEN, -0.28, 2.05, 0, { rz: 0.14 })
    p.box('#8fa39a', 0.72, 0.025, 1.6, 0.55, 0.02, 0.15, { ry: 0.12 }).box(LINEN, 0.72, 0.027, 0.09, 0.51, 0.02, -0.4, { ry: 0.12 }).box(LINEN, 0.72, 0.027, 0.09, 0.63, 0.02, 0.62, { ry: 0.12 })
  },
  // Stood in the sand, and somebody's: it has his name down it.
  surfboard(p) {
    p.ball('#e9dfc8', 0.3, 0, 0.98, 0, { rz: 0.07, s: [0.9, 3.5, 0.13] }, 2)
    const at = (y: number, x: number) => [x - Math.sin(0.07) * (y - 0.98), y, 0.036] as const
    const bar = (x: number, y: number, w: number, h: number) => p.box(CLAY, w, h, 0.012, ...at(y, x), { rz: 0.07 })
    // S, E, B, read downwards.
    for (const y of [1.52, 1.44, 1.36]) bar(0, y, 0.13, 0.025)
    bar(-0.053, 1.48, 0.025, 0.08); bar(0.053, 1.4, 0.025, 0.08)
    for (const y of [1.26, 1.18, 1.1]) bar(0, y, 0.13, 0.025)
    bar(-0.053, 1.18, 0.025, 0.18)
    for (const y of [1.0, 0.92, 0.84]) bar(-0.005, y, 0.115, 0.025)
    bar(-0.053, 0.92, 0.025, 0.18); bar(0.053, 0.96, 0.025, 0.055); bar(0.053, 0.88, 0.025, 0.055)
  },
  menhir(p, i) {
    p.post('#b3aa9d', 0.34, 0.2, 1.7, 6, 0, -0.1, 0, { rz: 0.05 + i.tint * 0.015, s: [1, 1, 0.62] }).ball('#b3aa9d', 0.22, -0.1 - i.tint * 0.02, 1.58, 0, { s: [1, 0.6, 0.66] }, 0)
      .ball('#8d9468', 0.2, 0.1, 0.3, 0.16, { s: [1, 1.4, 0.4] }, 0)
  },
  mast(p) {
    p.post('#c4c0b6', 0.55, 0.5, 0.12, 10).post('#ece8de', 0.15, 0.08, MAST, 9).box('#ece8de', 0.24, 0.24, 0.6, 0, MAST, 0.08)
  },
  bamboo(p, i, leaf) {
    p.sway = leaf.sway = 0.006
    for (let k = 0; k < 4; k++) {
      const a = k * 1.7 + i.tint, x = Math.cos(a) * 0.14, z = Math.sin(a) * 0.14
      const lean = 0.05 + k * 0.03, h = 0.62 - k * 0.05
      const c = ['#93a35a', '#a3ab66', '#839550', '#b0ae74'][(k + i.tint) % 4]!
      for (let q = 0; q < 5; q++) {
        const y = q * h
        const ox = x + Math.cos(a) * y * lean, oz = z + Math.sin(a) * y * lean
        p.post(c, 0.036 - q * 0.003, 0.033 - q * 0.003, h - 0.025, 5, ox, y, oz, { ry: -a, rz: -lean }).post('#6f7d42', 0.041 - q * 0.003, 0.041 - q * 0.003, 0.03, 5, ox, y + h - 0.03, oz)
        if (q > 1) for (let w = 0; w < 4; w++) leaf.ball(LEAF[(w + q) % 5]!, 0.2, ox + Math.cos(a + w * 2.1) * 0.2, y + h * 0.7, oz + Math.sin(a + w * 2.1) * 0.2, { ry: -(a + w * 2.1), rz: -0.5, s: [1.25, 0.06, 0.22] }, 0)
      }
    }
  },
  // Still water in a ring of stones, with two leaves on it.
  pool(p) {
    p.post('#2f5a5c', 1.18, 1.18, 0.03, 16, 0, 0, 0).post('#3f7472', 0.72, 0.72, 0.032, 13, 0.16, 0.001, -0.1)
    for (let k = 0; k < 15; k++) p.ball(['#8d8a86', '#7a7a7c', '#9c958a'][k % 3]!, 0.17 + (k % 4) * 0.03, Math.cos(k * 0.419) * 1.22, 0.04, Math.sin(k * 0.419) * 1.22, { ry: k, s: [1.2, 0.62, 0.9] }, 0)
    for (const [x, z, r] of [[-0.4, 0.3, 0.2], [-0.12, 0.55, 0.14], [0.5, -0.45, 0.17]] as const) p.post('#7f8f4a', r, r, 0.015, 8, x, 0.034, z)
    p.ball('#f3e6e0', 0.08, -0.4, 0.075, 0.3, { s: [1, 0.7, 1] }, 0)
  },
  // A bamboo bar on two legs, and the pipes under it.
  chimes(p) {
    for (const x of [-0.5, 0.5]) p.post(WOOD, 0.035, 0.03, 1.75, 5, x, -0.02, 0, { rz: -x * 0.08 })
    p.post('#a3ab66', 0.035, 0.035, 1.3, 6, 0.65, 1.7, 0, { rz: PI / 2 })
    p.hang = 1.68
    p.sway = 0.13
    for (let k = 0; k < 6; k++) {
      const x = -0.32 + k * 0.128, h = 0.42 + k * 0.075
      p.post('#cbbf9f', 0.004, 0.004, 0.2, 3, x, 1.5, 0).post(k % 2 ? '#c8b183' : '#b89c6c', 0.024, 0.024, h, 6, x, 1.5 - h, 0)
    }
    p.hang = 0
  },
  hammock(p) { p.at.multiply(_m.makeScale(0, 0, 0)) }, // it swings: `Hammock`
  // Somebody has been over the floor and not been back for it.
  bucket(p, _i, leaf) {
    p.post('#9aa5a3', 0.17, 0.22, 0.36, 11).post('#7c8886', 0.225, 0.225, 0.03, 11, 0, 0.345, 0).post('#5d7f86', 0.2, 0.2, 0.02, 11, 0, 0.362, 0)
      .put(new THREE.TorusGeometry(0.2, 0.01, 3, 10, PI), '#6b7573', 0, 0.35, 0, { rx: 0.9 })
    // The mop, its head out on the wet it left and its handle on the rim.
    p.post(WOOD, 0.021, 0.018, 1.45, 6, 0.6, 0.1, 0.1, { rz: 0.52, rx: -0.06 }).box('#7c8886', 0.2, 0.055, 0.07, 0.6, 0.1, 0.1, { rz: 0.3 })
    for (let k = 0; k < 16; k++) {
      const a = k * 0.393
      p.post(k % 3 ? LINEN : '#d5c9b0', 0.026, 0.016, 0.27 + (k % 4) * 0.035, 4, 0.6 + Math.cos(a) * 0.03, 0.105, 0.1 + Math.sin(a) * 0.03, { ry: -a, rz: -1.83 + (k % 2) * 0.1 })
    }
    leaf.post('#7d9a93', 0.4, 0.38, 0.008, 12, 0.66, 0.004, 0.14, { s: [1.2, 1, 0.9] })
  },
  igloo(p) {
    p.put(new THREE.SphereGeometry(1.05, 14, 5, 0, PI * 2, 0, PI / 2), '#eef4f8')
    // The courses of it, as dark lines.
    for (const [y, r] of [[0.33, 1.0], [0.63, 0.845], [0.87, 0.6]] as const) p.put(new THREE.TorusGeometry(r, 0.018, 3, 18).rotateX(PI / 2), '#9db7cb', 0, y, 0)
    p.put(new THREE.CylinderGeometry(0.48, 0.48, 0.7, 10, 1, false).rotateX(PI / 2), '#dbe7f0', 0, 0.12, 1.1)
      .put(new THREE.CylinderGeometry(0.36, 0.36, 0.72, 10).rotateX(PI / 2), '#1c2d3e', 0, 0.1, 1.11)
  },
  lounger(p) {
    // Driftwood and striped canvas, slung low. Who is in it is `Snowman`.
    for (const x of [-0.42, 0.42]) {
      p.post(WOOD, 0.035, 0.035, 1.75, 5, x, 0.12, 0.72, { rx: -1.0 }).post(WOOD, 0.035, 0.035, 1.25, 5, x, 0.02, -0.62, { rx: 0.95 })
    }
    for (let k = 0; k < 8; k++) {
      const u = k / 7
      p.box(k % 2 ? LINEN : CLAY, 0.8, 0.03, 0.27, 0, 0.3 + u * u * 0.95, 0.62 - u * 1.35, { rx: 0.08 + u * 0.95 })
    }
    // A drink, stood in the snow beside him.
    p.ball('#ffffff', 0.3, 0.82, -0.02, 0.35, { s: [1, 0.4, 1] }).post('#d99a4e', 0.04, 0.055, 0.17, 7, 0.82, 0.08, 0.35).post(CLAY, 0.006, 0.006, 0.22, 3, 0.83, 0.12, 0.35, { rz: -0.35 })
  },
  drift(p) {
    p.ball('#ffffff', 0.5, 0, -0.02, 0, { s: [1.3, 0.28, 0.8] }).ball('#ffffff', 0.3, 0.5, -0.02, 0.2, { s: [1.3, 0.3, 0.9] })
  },
  // A hole in the ice, a rod on its stand, and somebody's bucket.
  fishing(p) {
    p.post('#e8f0f5', 0.62, 0.55, 0.05, 12, 0, 0, 0).post('#12384c', 0.44, 0.44, 0.02, 12, 0, 0.045, 0)
      .post(WOOD, 0.03, 0.015, 1.3, 5, -0.75, 0.25, 0, { rz: -0.95 }).post(WOOD, 0.025, 0.025, 0.55, 4, -0.62, 0, 0)
      .post('#d9e2ea', 0.006, 0.006, 0.98, 3, 0.31, 0.03, 0)
      .post(CLAY, 0.15, 0.19, 0.3, 9, -0.7, 0, 0.62).post('#1f4a5c', 0.17, 0.17, 0.02, 9, -0.7, 0.29, 0.62)
  },
}
const MAST = 4.2

// ----------------------------------------------------------- what is alive

/** Each animal at the origin, facing +z, its feet on the ground. */
const ANIMALS: Record<string, (p: Pen) => void> = {
  penguin: (p) => penguin(p),
  // The one who has seen him ride.
  surfpenguin(p) {
    penguin(p)
    p.box('#14181d', 0.24, 0.07, 0.04, 0, 0.72, 0.15).box('#ff2e88', 0.26, 0.018, 0.045, 0, 0.76, 0.15)
      .ball('#a8ec2b', 0.5, 0.3, 0.48, 0, { s: [0.07, 1, 0.26] }).ball('#ff6a00', 0.2, 0.325, 0.62, 0, { s: [0.09, 1.2, 0.3] })
  },
  seal(p) {
    p.ball('#8a97a5', 0.4, 0, 0.27, 0, { s: [0.9, 0.68, 1.9] }).ball('#8a97a5', 0.24, 0, 0.5, 0.68).ball('#c3ccd4', 0.13, 0, 0.45, 0.87)
      .ball('#14181d', 0.04, 0, 0.49, 0.99, undefined, 0).post('#6d7a88', 0.14, 0.04, 0.4, 4, 0.28, 0.12, 0.3, { rz: -1.35, s: [1, 1, 0.4] }).post('#6d7a88', 0.14, 0.04, 0.4, 4, -0.28, 0.12, 0.3, { rz: 1.35, s: [1, 1, 0.4] })
      .post('#6d7a88', 0.05, 0.15, 0.36, 4, 0, 0.16, -0.62, { rx: -1.5, s: [1.6, 1, 0.4] })
    for (const x of [-0.1, 0.1]) p.ball('#14181d', 0.035, x, 0.58, 0.86, undefined, 0)
  },
  crab(p) {
    p.ball('#c0603f', 0.17, 0, 0.14, 0, { s: [1.35, 0.62, 1] })
    for (const s of [-1, 1]) {
      p.post('#c0603f', 0.02, 0.015, 0.1, 4, 0.07 * s, 0.2, 0.09).ball('#14181d', 0.028, 0.07 * s, 0.31, 0.09, undefined, 0).ball('#cc7450', 0.075, 0.26 * s, 0.2, 0.16, { s: [1, 0.8, 1.25] }, 0)
      for (let k = 0; k < 3; k++) p.post('#a04e34', 0.02, 0.012, 0.2, 3, 0.17 * s, 0.13, -0.09 + k * 0.08, { rz: -2.2 * s })
    }
  },
  flamingo(p) {
    p.post('#d99a98', 0.016, 0.016, 0.7, 4, 0.03, 0, 0).post('#d99a98', 0.016, 0.016, 0.34, 4, -0.03, 0.42, 0.0, { rx: 0.0 }).post('#d99a98', 0.014, 0.014, 0.28, 4, -0.03, 0.43, 0, { rx: -1.9 })
      .ball('#e39a9d', 0.21, 0, 0.82, -0.03, { s: [0.8, 0.8, 1.35] }).post('#cf7f88', 0.12, 0, 0.26, 4, 0, 0.84, -0.22, { rx: -1.75, s: [1, 1, 0.5] })
      .post('#e6a5a5', 0.045, 0.035, 0.36, 5, 0, 0.88, 0.2, { rx: 0.35 }).post('#e6a5a5', 0.035, 0.03, 0.3, 5, 0, 1.2, 0.32, { rx: -0.35 })
      .ball('#e6a5a5', 0.08, 0, 1.5, 0.25).post('#fff0e6', 0.04, 0.03, 0.09, 4, 0, 1.49, 0.31, { rx: 1.9 }).post('#14181d', 0.03, 0, 0.1, 4, 0, 1.46, 0.39, { rx: 2.5 })
    for (const s of [-1, 1]) p.ball('#14181d', 0.014, 0.07 * s, 1.52, 0.28, undefined, 0)
  },
  sheep: (p) => sheep(p, '#efe8d8', '#3a3532'),
  // Grey, on one leg in the wash, its neck in an S.
  heron(p) {
    p.post('#7d7466', 0.013, 0.013, 0.62, 4, 0.02, 0, 0).post('#7d7466', 0.012, 0.012, 0.3, 4, -0.03, 0.4, 0, { rx: -1.5 }).post('#7d7466', 0.013, 0.013, 0.26, 4, -0.03, 0.4, 0)
      .ball('#8e9aa3', 0.17, 0, 0.72, -0.04, { rx: 0.35, s: [0.75, 0.8, 1.75] }).post('#6d7983', 0.1, 0, 0.4, 4, 0, 0.7, -0.2, { rx: -2.0, s: [1, 1, 0.4] })
      .post('#a5afb6', 0.05, 0.04, 0.26, 5, 0, 0.78, 0.16, { rx: 0.75 }).post('#b3bcc1', 0.04, 0.033, 0.3, 5, 0, 0.95, 0.33, { rx: -0.55 }).post('#c3cacd', 0.033, 0.03, 0.14, 5, 0, 1.19, 0.18, { rx: 0.5 })
      .ball('#d3d8d8', 0.058, 0, 1.32, 0.26, { s: [0.8, 0.8, 1.35] }).post('#c99b4a', 0.022, 0, 0.3, 4, 0, 1.31, 0.32, { rx: 1.68 }).post('#2f3a44', 0.018, 0, 0.24, 3, 0, 1.36, 0.22, { rx: -1.9 })
  },
  // What of it is out of the water.
  turtle(p) {
    p.ball('#6f7a4c', 0.42, 0, 0, 0, { s: [0.92, 0.42, 1.12] }).ball('#8b7a52', 0.1, 0, 0.06, 0.58, { s: [0.85, 0.75, 1.2] })
    for (let k = 0; k < 6; k++) p.ball('#85905c', 0.13, Math.cos(k * 1.047) * 0.2, 0.11, Math.sin(k * 1.047) * 0.25, { s: [1, 0.35, 1] }, 0)
    for (const x of [-1, 1]) p.ball('#8b7a52', 0.22, 0.46 * x, -0.04, 0.26, { ry: -0.6 * x, s: [1.25, 0.14, 0.5] }, 0).ball('#8b7a52', 0.13, 0.32 * x, -0.04, -0.42, { ry: 0.7 * x, s: [1.1, 0.14, 0.5] }, 0)
  },
  // Seen from above, through the water: a shape and no more.
  fish(p) {
    p.ball('#16424a', 0.1, 0, 0, 0, { s: [0.55, 0.04, 1.9] }, 1).post('#16424a', 0.075, 0, 0.12, 3, 0, 0, -0.28, { rx: PI / 2, s: [1, 1, 0.05] })
  },
  floe(p) {
    p.post('#e9f2f7', 1.5, 1.4, 0.3, 7, 0, -0.08, 0, { s: [1, 1, 0.78] }).post('#8fc3da', 1.35, 1.52, 0.16, 7, 0, -0.2, 0, { s: [1, 1, 0.78] })
  },
}

function penguin(p: Pen) {
  p.ball('#31435a', 0.24, 0, 0.34, 0, { s: [0.9, 1.35, 0.85] }).ball('#ffffff', 0.2, 0, 0.31, 0.06, { s: [0.85, 1.3, 0.85] }).ball('#31435a', 0.15, 0, 0.7, 0.02)
    .ball('#ffffff', 0.1, 0, 0.68, 0.075, { s: [1.05, 0.8, 0.7] }).post('#ffa51f', 0.045, 0, 0.14, 4, 0, 0.67, 0.14, { rx: PI / 2 })
  for (const s of [-1, 1]) p.ball('#31435a', 0.18, 0.23 * s, 0.38, 0, { s: [0.22, 1.1, 0.5], rz: 0.25 * s }).ball('#ffa51f', 0.08, 0.09 * s, 0.025, 0.08, { s: [0.8, 0.35, 1.3] }, 0).ball('#14181d', 0.02, 0.06 * s, 0.74, 0.135, undefined, 0)
}

function sheep(p: Pen, wool: string, skin: string, under = wool) {
  p.ball(under, 0.36, 0, 0.58, -0.05, { s: [0.95, 0.88, 1.25] }).ball(wool, 0.24, 0.12, 0.74, -0.28).ball(wool, 0.24, -0.12, 0.76, 0.12).ball(wool, 0.17, 0, 0.92, 0.38)
    .ball(skin, 0.16, 0, 0.8, 0.5, { s: [0.8, 1.05, 1] })
  for (const s of [-1, 1]) {
    for (const z of [-0.25, 0.2]) p.post(skin, 0.045, 0.045, 0.36, 5, 0.15 * s, 0, z)
    p.ball(skin, 0.07, 0.17 * s, 0.85, 0.44, { s: [1.5, 0.5, 0.7] }, 0).ball('#ffffff', 0.03, 0.07 * s, 0.86, 0.63, undefined, 0)
  }
}

// ------------------------------------------------------------------- drawn

/** The wind, on whatever leans by `sway`: the isle's own (`Isle.tsx`). */
const blown = () => {
  const at = positionLocal.x.mul(0.3).add(positionLocal.z.mul(0.21))
  const gust = sin(T.mul(1.5).add(at)).add(sin(T.mul(3.1).add(at.mul(2.3))).mul(0.35))
  return positionLocal.add(vec3(1, 0, 0.6).mul(gust.mul(attribute<'float'>('sway', 'float'))))
}

/**
 * The world's outline (`toon.ts`), but one that stops growing: the others are as
 * wide on the screen at a hundred metres as at five, and at a hundred metres a
 * flower that wide is a blot. `THIN` metres off it is as wide as it gets, and past
 * `LINED` there is none.
 */
const THIN = 26
const LINED = 85
const line = (at: THREE.Node<'vec3'>, out: THREE.Node<'vec3'>) => {
  const ink = new THREE.MeshBasicNodeMaterial({ color: '#0a0d14', side: THREE.BackSide })
  const world = modelWorldMatrix.mul(vec4(at, 1)).xyz
  ink.positionNode = at.add(out.mul(min(cameraPosition.distance(world), THIN).mul(0.0014)))
  return ink
}

/** Shared by every island: one shader for what stands, one for what lives. */
const makeKit = () => {
  const basic = (o: ConstructorParameters<typeof THREE.MeshBasicNodeMaterial>[0]) => new THREE.MeshBasicNodeMaterial(o)
  const outward = () => attribute<'vec3'>('outward', 'vec3')
  const still = new THREE.MeshStandardNodeMaterial({ vertexColors: true })
  still.positionNode = blown()
  still.userData.ink = line(blown(), outward())
  const soft = new THREE.MeshStandardNodeMaterial({ vertexColors: true, side: THREE.DoubleSide })
  soft.positionNode = blown()
  const live = new THREE.MeshStandardNodeMaterial({ vertexColors: true })
  live.userData.ink = line(positionLocal, outward())
  const puff = basic({ transparent: true, opacity: 0.34, depthWrite: false })
  puff.colorNode = vec3(0.9, 0.9, 0.92).mul(DIM)
  return {
    still, soft, live, puff,
    ink: line(positionLocal, normalLocal),
    lamp: basic({ vertexColors: true }),
    under: basic({ vertexColors: true, transparent: true, opacity: 0.42, depthWrite: false }),
    fly: basic({ color: new THREE.Color(1.5, 1.35, 0.42) }),
    spark: basic({ color: new THREE.Color(0.22, 1.05, 2.4) }),
  }
}
type Kit = ReturnType<typeof makeKit>

const HABITATS = LANDMARKS.map((l) => ({ l, rot: landmarkYaw(l), h: habitat(l) }))
type Place = (typeof HABITATS)[number]

export function Wildlife() {
  const kit = useMemo(makeKit, [])
  return (
    <>
      {HABITATS.map((at) => <Island key={at.l.slug} at={at} kit={kit} />)}
      <Suspense fallback={null}><Planted /></Suspense>
      <Aurora />
      <Whale kit={kit} />
    </>
  )
}

const _o = new THREE.Object3D()
const NOTHING = new THREE.Matrix4().makeScale(0, 0, 0)

/** A landmark's own space to the world's, on the flat. */
const toWorld = ({ l, rot }: Place, x: number, z: number): [number, number] => {
  const c = Math.cos(rot), s = Math.sin(rot)
  return [l.pos[0] + x * c + z * s, l.pos[2] - x * s + z * c]
}

// ---------------------------------------------------------------- the plants

/** The home isle's palms, ferns and boulders, on the islands: all of one part in
 *  one draw, wherever they stand. */
function Planted() {
  const { scene } = useGLTF(palmUrl)
  const parts = useMemo(() => {
    const lib = library(scene)
    const m = foliage()
    const at: Record<string, THREE.Matrix4[]> = {}
    for (const place of HABITATS) for (const i of place.h.items) {
      if (!PLANTS.includes(i.kind)) continue
      const [x, z] = toWorld(place, i.x, i.z)
      _o.position.set(x, place.l.pos[1] + i.y - (i.kind === 'boulder' ? 0.12 * i.s : 0.02), z)
      // A palm's yaw is its lean and is kept; a fern stands a little out of the
      // ground in the file, and is bedded in.
      if (i.kind === 'fern') _o.position.y -= 0.24 * i.s
      _o.rotation.set(0, i.yaw + place.rot, 0)
      _o.scale.setScalar(i.s)
      _o.updateMatrix()
      ;(at[i.kind] ??= []).push(_o.matrix.clone())
    }
    const all: [string, THREE.Material, string][] = [
      ...[0, 1, 2].flatMap((v): [string, THREE.Material, string][] => [[`bark_palm${v}`, m.bark, `palm${v}`], [`frond_palm${v}`, m.frond, `palm${v}`]]),
      ['bush_fern', m.bush, 'fern'], ['rock_boulder', m.rock, 'boulder'],
    ]
    return all.flatMap(([mesh, material, kind]) => {
      const geometry = lib.get(mesh)
      return geometry && at[kind] ? [{ mesh, geometry, material, at: at[kind] }] : []
    })
  }, [scene])
  return (
    <>
      {parts.map((p) => (
        <instancedMesh key={p.mesh} args={[p.geometry, p.material, p.at.length]} ref={(mesh) => {
          if (!mesh) return
          p.at.forEach((m, k) => mesh.setMatrixAt(k, m))
          mesh.instanceMatrix.needsUpdate = true
          mesh.computeBoundingSphere()
        }} />
      ))}
    </>
  )
}

// ---------------------------------------------------------------- an island

/** In the water or over it, so the ground is not its floor. */
const AFLOAT = new Set(['floe', 'seal', 'turtle', 'fish'])
const NO_INK = new Set(['fish'])
/** Pieces of arc: so many bolts a sheep, so many kinks a bolt. */
const BOLTS = 5
const KINKS = 4
const FIREFLIES = 11
const MOTES: Record<string, { n: number; color: string } | undefined> = {
  mine: { n: 44, color: '#ffffff' },
  easel: { n: 16, color: BLOOM[1]! },
}

function Island({ at, kit }: { at: Place; kit: Kit }) {
  const { l, rot, h } = at
  const ice = l.landmark === FLOATS
  const built = useMemo(() => {
    const still = new Pen()
    const soft = new Pen()
    for (const i of h.items) {
      const draw = THINGS[i.kind]
      if (!draw) continue // a palm: `Planted`
      _o.position.set(i.x, i.y, i.z)
      _o.rotation.set(0, i.yaw, 0)
      _o.scale.setScalar(i.s)
      _o.updateMatrix()
      for (const pen of [still, soft]) { pen.at.copy(_o.matrix); pen.sway = pen.hang = 0 }
      draw(SOFT.has(i.kind) ? soft : still, i, soft)
    }
    // The wire the bulbs are on, bulb to bulb.
    still.at.identity()
    still.sway = still.hang = 0
    h.lamps.forEach((b, k) => {
      const a = h.lamps[k - 1]
      if (!a || a.kind === 'lantern' || b.kind === 'lantern' || (a.kind === 'tie' && b.kind === 'tie')) return
      _v.set(b.x - a.x, b.y - a.y, b.z - a.z)
      const long = _v.length()
      still.post(DARK, 0.008, 0.008, long, 3, a.x, a.y, a.z, { rz: -Math.acos(_v.y / long), ry: -Math.atan2(_v.z, _v.x) })
    })
    const all = h.homes.map(makeCritter)
    const herds = [...new Set(all.map((c) => c.kind))].map((kind) => {
      const p = new Pen()
      ANIMALS[kind]!(p)
      return { kind, of: all.filter((c) => c.kind === kind), ...lined(p) }
    })
    const lamps = (['lantern', 'bulb'] as const).flatMap((kind) => {
      const of = h.lamps.filter((x) => x.kind === kind)
      if (!of.length) return []
      const p = new Pen()
      // White where it lights, which is what an instance's colour is laid on.
      if (kind === 'lantern') {
        p.ball('#ffffff', 0.13, 0, 0, 0, { s: [1, 1.12, 1] }).post(DARK, 0.07, 0.07, 0.025, 7, 0, 0.13, 0).post(DARK, 0.07, 0.07, 0.02, 7, 0, -0.155, 0)
        for (const y of [-0.06, 0.055]) p.put(new THREE.TorusGeometry(0.122, 0.006, 3, 10).rotateX(PI / 2), '#b59a70', 0, y, 0)
      } else p.ball('#ffffff', 0.05, 0, -0.07, 0).post(DARK, 0.022, 0.022, 0.05, 5, 0, -0.035, 0)
      return [{ kind, of, lit: new Float64Array(of.length).fill(-1e9), ...lined(p) }]
    })
    return { all, flock: all.filter((c) => c.kind === 'sheep'), herds, lamps, from: h.items.filter((q) => q.kind === 'bougainvillea'), still: still.done(), soft: soft.done(true) }
  }, [h])
  const mote = MOTES[l.landmark]
  const bits = useMemo(() => {
    const flake = new Pen().ball(mote?.color ?? '#ffffff', 0.04, 0, 0, 0, { s: [1, 0.2, 0.75] }, 0).done()!
    return { flake, fly: new THREE.IcosahedronGeometry(0.042, 0), arc: new THREE.BoxGeometry(1, 1, 1) }
  }, [mote])

  useEffect(() => () => {
    built.still?.dispose()
    built.soft?.dispose()
    for (const x of [...built.herds, ...built.lamps]) { x.geometry.dispose(); x.line.dispose() }
  }, [built])

  const meshes = useRef<(THREE.InstancedMesh | null)[]>([])
  const inks = useRef<(THREE.InstancedMesh | null)[]>([])
  const lights = useRef<(THREE.InstancedMesh | null)[]>([])
  const still = useRef<THREE.Mesh>(null)
  const soft = useRef<THREE.Mesh>(null)
  /** What is a dozen meshes and too small to see from the next island. */
  const small = useRef<THREE.Group>(null)
  const rotor = useRef<THREE.Group>(null)
  const motes = useRef<THREE.InstancedMesh>(null)
  const flies = useRef<THREE.InstancedMesh>(null)
  const arcs = useRef<THREE.InstancedMesh>(null)
  const placed = useRef(false)

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05)
    const clock = REDUCED ? 0 : state.clock.elapsedTime
    const dx = SHIP.pos.x - l.pos[0]
    const dz = SHIP.pos.z - l.pos[2]
    const off = Math.hypot(dx, dz)
    const awake = off < AWAKE + l.radius * 2
    const close = off < LINED
    if (rotor.current) rotor.current.rotation.z = clock * 0.7
    for (const m of meshes.current) if (m) m.visible = awake
    for (const m of inks.current) if (m) m.visible = close
    if (motes.current) motes.current.visible = close
    if (soft.current) soft.current.visible = off < 150
    if (small.current) small.current.visible = off < 60
    for (const m of lights.current) if (m) m.visible = off < 170
    // A phone's outlines are `Ink`'s to drop, and it does.
    const edge = still.current?.children[0]
    if (edge && !PHONE) edge.visible = close

    // Lamps are seen from anywhere, so they are lit from anywhere.
    const late = dusk()
    const c = Math.cos(rot), s = Math.sin(rot)
    const down = SHIP.pos.y < 2.5
    const px = down ? dx * c - dz * s : 1e6
    const pz = down ? dx * s + dz * c : 1e6
    built.lamps.forEach((lamp, k) => {
      const mesh = lights.current[k]
      if (!mesh) return
      lamp.of.forEach((q, i) => {
        // On Tablo's, whoever grinds past one leaves it lit, as the rail does.
        if (RIDING.on && Math.hypot(q.x - px, q.z - pz) < 2.4) lamp.lit[i] = state.clock.elapsedTime
        const age = state.clock.elapsedTime - lamp.lit[i]!
        const passed = age < HOLD.on ? 1 : Math.max(0, 1 - (age - HOLD.on) / HOLD.fade)
        const on = Math.max(late, passed) * (0.94 + 0.06 * Math.sin(clock * 2.3 + i * 1.7))
        mesh.setColorAt(i, _c.setRGB(0.62 + 1.5 * on, 0.52 + 0.55 * on, 0.36 - 0.02 * on))
        _o.position.set(q.x, q.y, q.z)
        _o.rotation.set(Math.sin(clock * 1.1 + i) * 0.09, 0, Math.sin(clock * 0.9 + i * 2) * 0.09)
        _o.scale.setScalar(1)
        _o.updateMatrix()
        mesh.setMatrixAt(i, _o.matrix)
      })
      mesh.instanceMatrix.needsUpdate = true
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
    })

    if (flies.current) {
      flies.current.visible = close && late > 0.05 && !REDUCED
      if (flies.current.visible) {
        for (let i = 0; i < FIREFLIES; i++) {
          const q = h.items[(i * 37) % h.items.length]!
          const w = clock * 0.4 + i * 1.9
          _o.position.set(q.x + Math.sin(w) * 0.9 + Math.sin(w * 2.3) * 0.3, q.y + 0.65 + Math.sin(w * 1.4) * 0.35, q.z + Math.cos(w * 0.8) * 0.9)
          _o.rotation.set(0, 0, 0)
          _o.scale.setScalar(late * Math.max(0, Math.sin(clock * 0.9 + i * 2.7)) ** 0.6 + 1e-4)
          _o.updateMatrix()
          flies.current.setMatrixAt(i, _o.matrix)
        }
        flies.current.instanceMatrix.needsUpdate = true
      }
    }

    if (!awake || (REDUCED && placed.current)) return
    placed.current = true

    if (motes.current && close) {
      const n = mote!.n
      const from = built.from
      for (let i = 0; i < n; i++) {
        if (REDUCED) { motes.current.setMatrixAt(i, NOTHING); continue }
        if (ice) {
          // Blown along the ice, low, in gusts.
          const x = ((i * 7.31 + clock * (2.4 + (i % 5) * 0.35)) % 40) - 20
          _o.position.set(x, 0.15 + (i % 7) * 0.13 + Math.sin(clock * 1.7 + i) * 0.1, ((i * 11.7) % 34) - 12 + Math.sin(clock * 0.6 + i) * 0.8)
        } else {
          // Off the bougainvillea, and down.
          const q = from[i % from.length]!
          const u = (clock * 0.11 + i * 0.37) % 1
          _o.position.set(q.x + u * 3.4 + Math.sin(u * 9 + i) * 0.25, q.y + 0.95 * (1 - u * u) + Math.sin(u * 14 + i) * 0.06, q.z + u * 1.9 + Math.cos(u * 8 + i) * 0.25)
        }
        _o.rotation.set(clock * 1.9 + i, i, clock * 1.3)
        _o.scale.setScalar(1)
        _o.updateMatrix()
        motes.current.setMatrixAt(i, _o.matrix)
      }
      motes.current.instanceMatrix.needsUpdate = true
    }

    if (!REDUCED) {
      if (built.flock.length) for (const a of built.flock) flock(a, dt, built.flock, railDistance)
      for (const a of built.all) stepCritter(a, dt, px, pz, h.free)
      if (built.flock.length && STAGE.open) {
        const zaps = stepStatic(built.flock, dt, railDistance, h.free)
        if (zaps && off < 28) HITS.push({ kind: 'zap', force: 0.5 * (1 - off / 28) })
      }
    }
    if (arcs.current) crackle(arcs.current, built.flock, clock)

    built.herds.forEach((herd, k) => {
      const mesh = meshes.current[k]!
      const ink = inks.current[k]
      if (ink && ink.instanceMatrix !== mesh.instanceMatrix) ink.instanceMatrix = mesh.instanceMatrix
      herd.of.forEach((a, i) => {
        _o.scale.setScalar(1)
        _o.rotation.set(0, a.yaw, 0, 'YXZ')
        _o.position.set(a.x, 0, a.z)
        if (AFLOAT.has(a.kind)) swim(a, i, herd.of, clock)
        const [wx, wz] = toWorld(at, _o.position.x, _o.position.z)
        const floor = footing(wx, wz)
        let ground = floor
        if (AFLOAT.has(a.kind)) {
          const sea = swell(wx, wz, clock)
          // The chop is painted and not in the mesh, so nothing rides it.
          ground = sea.y - sea.cy
          if (floor > -0.02) _o.scale.setScalar(0)
        } else move(herd.kind, a, i, clock, px, pz)
        _o.position.set(wx, ground + _o.position.y, wz)
        _o.rotation.y += rot
        if (herd.kind === 'sheep') {
          const live = a.stuck > 0
          const flash = live ? 0.5 + 0.5 * Math.sin(clock * 47 + i * 2) : 0
          mesh.setColorAt(i, _c.setRGB(1 - flash * 0.35, 1 + flash * 0.45, 1 + flash * 1.5))
          if (live) {
            // Every hair of it on end.
            _o.scale.setScalar(1.1 + flash * 0.06)
            _o.position.x += Math.sin(clock * 71 + i) * 0.018
            _o.position.z += Math.cos(clock * 63 + i) * 0.018
          }
        }
        _o.updateMatrix()
        mesh.setMatrixAt(i, _o.matrix)
      })
      mesh.instanceMatrix.needsUpdate = true
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
    })
  })

  const one = (kind: string) => h.items.find((i) => i.kind === kind)
  const mast = one('mast')
  const sling = one('hammock')
  const lounger = one('lounger')
  const stands = (
    <group rotation={[0, rot, 0]}>
      <Ink>
        {built.still && <mesh ref={still} geometry={built.still} material={kit.still} />}
      </Ink>
      {built.soft && <mesh ref={soft} geometry={built.soft} material={kit.soft} />}
      {mast && (
        <group position={[mast.x, mast.y + MAST, mast.z]} rotation={[0, mast.yaw, 0]}>
          <group ref={rotor} position={[0, 0, 0.42]}><Rotor kit={kit} /></group>
        </group>
      )}
      <group ref={small} userData={{ soon: true }}>
        {sling && <group position={[sling.x, sling.y, sling.z]} rotation={[0, sling.yaw, 0]}><Hammock kit={kit} /></group>}
        {lounger && <group position={[lounger.x, lounger.y, lounger.z]} rotation={[0, lounger.yaw, 0]}><Snowman kit={kit} at={at} item={lounger} /></group>}
      </group>
      {built.lamps.map((lamp, k) => (
        <group key={lamp.kind}>
          <instancedMesh ref={(m) => { lights.current[k] = m; if (m && !m.instanceColor) paint(m) }} args={[lamp.geometry, kit.lamp, lamp.of.length]} frustumCulled={false} />
        </group>
      ))}
      {!ice && <instancedMesh ref={flies} args={[bits.fly, kit.fly, FIREFLIES]} frustumCulled={false} visible={false} userData={{ soon: true }} />}
      {mote && <instancedMesh ref={motes} args={[bits.flake, kit.live, mote.n]} frustumCulled={false} userData={{ soon: true }} />}
      {built.flock.length > 0 && <instancedMesh ref={arcs} args={[bits.arc, kit.spark, built.flock.length * BOLTS * KINKS]} frustumCulled={false} userData={{ soon: true }} />}
    </group>
  )
  return (
    <>
      {ice ? <Afloat l={l}>{stands}</Afloat> : <group position={l.pos}>{stands}</group>}
      {/* `soon`: shown to the world being made, so the first island he comes to
          has nothing left to build (`Warm.tsx`). */}
      {built.herds.map((herd, k) => (
        <group key={herd.kind}>
          <instancedMesh ref={(m) => { meshes.current[k] = m; if (m && herd.kind === 'sheep' && !m.instanceColor) paint(m) }}
            args={[herd.geometry, herd.kind === 'fish' ? kit.under : kit.live, herd.of.length]} frustumCulled={false} renderOrder={herd.kind === 'fish' ? 3 : 0} userData={{ soon: true }} />
          {!NO_INK.has(herd.kind) && (
            <instancedMesh ref={(m) => { inks.current[k] = m }} args={[herd.line, kit.ink, herd.of.length]} frustumCulled={false} userData={{ soon: true }} />
          )}
        </group>
      ))}
    </>
  )
}

/** Gives an instanced mesh its colours before it is first drawn: added later, they
 *  would be another shader. */
function paint(m: THREE.InstancedMesh) {
  for (let i = 0; i < m.count; i++) m.setColorAt(i, _c.setRGB(1, 1, 1))
}

/** A shape and its outline's: the same corners, with `outward` for their normals,
 *  which an instance turns the way it is turned. */
function lined(p: Pen) {
  const geometry = p.done()!
  const line = new THREE.BufferGeometry()
  line.setAttribute('position', geometry.attributes.position!)
  line.setAttribute('normal', geometry.attributes.outward!)
  return { geometry, line }
}

/** What the ones on their feet do with their bodies, on `_o`, whose y is off the
 *  ground from here. */
function move(kind: string, a: Critter, i: number, clock: number, px: number, pz: number) {
  const way = WAYS[a.kind]
  const pace = way ? Math.min(a.speed / way.walk, 1) : 0
  const face = Math.atan2(px - a.x, pz - a.z)
  const idle = Math.sin(clock * 1.7 + i * 2.1)
  switch (kind) {
    case 'penguin':
    case 'surfpenguin': {
      // A waddle, and on its belly when it is in a hurry.
      const slide = Math.min(Math.max((a.speed - 0.9) / 1.2, 0), 1)
      _o.rotation.z = Math.sin(a.gone * 14) * 0.2 * pace * (1 - slide)
      _o.rotation.x = slide * 1.4
      _o.position.y = slide * 0.17
      break
    }
    case 'sheep': {
      // And off its feet when it is thrown.
      const thrown = Math.hypot(a.vx, a.vz) / STATIC.zap
      _o.position.y = Math.abs(Math.sin(a.gone * 6)) * 0.07 * pace + Math.sin(Math.min(thrown, 1) * Math.PI) * 0.45
      _o.rotation.x = -thrown * 0.35
      break
    }
    // Sideways, which is the only way it knows.
    case 'crab': _o.rotation.y += Math.PI / 2; _o.position.y = Math.abs(Math.sin(a.gone * 22)) * 0.03; break
    case 'flamingo': _o.rotation.y = a.yaw + Math.atan2(Math.sin(face - a.yaw), Math.cos(face - a.yaw)) * a.shy * 0.7; _o.rotation.x = Math.max(idle, 0.4) * 0.05; break
    // Stands. Turns its head, which is to say all of it, when somebody is near.
    case 'heron': _o.rotation.y = a.yaw + Math.sin(clock * 0.21 + i) * 0.5 + Math.atan2(Math.sin(face - a.yaw), Math.cos(face - a.yaw)) * a.shy * 0.5; _o.rotation.x = Math.max(0, Math.sin(clock * 0.33)) ** 6 * 0.35; break
  }
}

/** And the ones in the water. */
function swim(a: Critter, i: number, all: Critter[], clock: number) {
  const far = Math.hypot(a.hx, a.hz)
  const b = Math.atan2(a.hx, a.hz)
  switch (a.kind) {
    case 'floe':
    case 'seal': {
      // The seal is on the last of them, and goes where it goes.
      const w = clock * 0.09 + a.hx
      _o.position.set(a.hx + Math.sin(w) * 0.9, a.kind === 'seal' ? 0.2 : 0, a.hz + Math.cos(w * 0.8) * 0.9)
      _o.rotation.set(Math.sin(clock * 0.7 + a.hx) * 0.03, a.yaw + Math.sin(w * 0.5) * 0.4, Math.cos(clock * 0.6 + a.hx) * 0.03, 'YXZ')
      break
    }
    case 'turtle': {
      const w = clock * 0.055 + i * 2
      const t = b + Math.sin(w) * 0.3
      const way = Math.cos(w) >= 0 ? 1 : -1
      _o.position.set(Math.sin(t) * (far + 0.8), -0.03 + Math.sin(clock * 0.5) * 0.045, Math.cos(t) * (far + 0.8))
      _o.rotation.set(Math.sin(clock * 0.9) * 0.05, t + (way * Math.PI) / 2, Math.sin(clock * 0.7) * 0.05, 'YXZ')
      break
    }
    case 'fish': {
      // One shoal, off along the shore and back, and round itself as it goes.
      const lead = all[0]!
      const t = Math.atan2(lead.hx, lead.hz) + Math.sin(clock * 0.09) * 0.4
      const w = clock * 0.8 + i * 0.7
      const r = Math.hypot(lead.hx, lead.hz) + 0.5
      _o.position.set(Math.sin(t) * r + Math.cos(w) * (0.45 + (i % 3) * 0.28), 0.03, Math.cos(t) * r + Math.sin(w) * (0.45 + (i % 4) * 0.2))
      _o.rotation.set(0, -w + Math.sin(clock * 7 + i) * 0.16, 0)
      _o.scale.setScalar(0.8 + (i % 3) * 0.2)
    }
  }
}

const _from = new THREE.Vector3()
const _to = new THREE.Vector3()
const _was = new THREE.Vector3()
const _up = new THREE.Vector3(0, 1, 0)

/** The static: bolts from each fleece that is stuck to what it is stuck to, drawn
 *  again twenty times a second. */
function crackle(mesh: THREE.InstancedMesh, all: Critter[], clock: number) {
  const any = all.some((a) => a.stuck > 0)
  mesh.visible = any
  if (!any) return
  const tick = Math.floor(clock * 20)
  const dice = (n: number) => { const v = Math.sin(n * 127.1 + tick * 311.7) * 43758.5453; return v - Math.floor(v) - 0.5 }
  let k = 0
  all.forEach((a, i) => {
    for (let b = 0; b < BOLTS; b++) {
      const n = i * 40 + b * 9
      const h = b * 1.57 + dice(n) * 1.6
      _from.set(a.x + Math.sin(h) * 0.5, 0.62 + dice(n + 1) * 0.6, a.z + Math.cos(h) * 0.5)
      if (b === 0) {
        // One across, over both their backs.
        _from.set(a.x, 1.02, a.z)
        _to.set(a.sx + (a.sx - a.x), 1.02 + dice(n + 4) * 0.2, a.sz + (a.sz - a.z))
      } else {
        // The rest over its own fleece, and off the ends of it.
        const g = h + 0.9 + dice(n + 3)
        const r = 0.72 + dice(n + 5) * 0.4
        _to.set(a.x + Math.sin(g) * r, 0.85 + dice(n + 4) * 1.1, a.z + Math.cos(g) * r)
      }
      _was.copy(_from)
      for (let q = 1; q <= KINKS; q++, k++) {
        if (a.stuck <= 0) { mesh.setMatrixAt(k, NOTHING); continue }
        _v.lerpVectors(_from, _to, q / KINKS)
        if (q < KINKS) { _v.x += dice(n + q * 3) * 0.26; _v.y += dice(n + q * 3 + 1) * 0.26 + (b ? 0 : 0.2); _v.z += dice(n + q * 3 + 2) * 0.26 }
        between(_was, _v, 0.03 - q * 0.004)
        mesh.setMatrixAt(k, _o.matrix)
        _was.copy(_v)
      }
    }
  })
  mesh.instanceMatrix.needsUpdate = true
}

/** `_o` as a unit stick laid from `a` to `b`. */
function between(a: THREE.Vector3, b: THREE.Vector3, thick: number) {
  _s.subVectors(b, a)
  const long = Math.max(_s.length(), 1e-4)
  _o.position.addVectors(a, b).multiplyScalar(0.5)
  _o.quaternion.setFromUnitVectors(_up, _s.divideScalar(long))
  _o.scale.set(thick, long, thick)
  _o.updateMatrix()
}

// ------------------------------------------------------------ the set pieces

function Rotor({ kit }: { kit: Kit }) {
  const g = useMemo(() => {
    const p = new Pen()
    p.ball(CLAY, 0.17)
    for (let k = 0; k < 3; k++) p.post('#f1ede3', 0.14, 0.05, 1.7, 4, 0, 0, 0, { rz: (k * Math.PI * 2) / 3, s: [1, 1, 0.3] })
    return p.done()!
  }, [])
  return <Ink><mesh geometry={g} material={kit.live} /></Ink>
}

/** How high it is tied. */
const TIED = 1.35

/** Slung between two palms, swinging a little, and a rag doll has it. */
function Hammock({ kit }: { kit: Kit }) {
  const swing = useRef<THREE.Group>(null)
  const g = useMemo(() => {
    const p = new Pen()
    // About the line it hangs from, so that is where it is drawn from.
    const sag = (x: number) => -0.82 * (1 - (x / SLING) ** 2)
    const N = 15
    for (let k = 0; k < N; k++) {
      const x = -1.35 + (k / (N - 1)) * 2.7
      const slope = Math.atan((1.64 * x) / (SLING * SLING))
      const narrow = 1 - Math.abs(x) * 0.28
      const c = k % 5 === 2 ? CLAY : k % 5 === 3 ? '#c9a566' : LINEN
      p.box(c, 0.2, 0.022, 0.62 * narrow, x, sag(x), 0, { rz: slope })
      for (const z of [-1, 1]) p.box(c, 0.2, 0.022, 0.2 * narrow, x, sag(x) + 0.06, z * 0.38 * narrow, { rz: slope, rx: -z * 0.7 })
    }
    for (const e of [-1, 1]) for (const z of [-0.2, 0, 0.2]) {
      _from.set(e * 1.42, sag(1.42) + 0.03, z)
      _to.set(e * (SLING - 0.08), 0, 0)
      _s.subVectors(_to, _from)
      const long = _s.length()
      p.post('#cbbf9f', 0.011, 0.011, long, 3, _from.x, _from.y, _from.z, { rz: -Math.acos(_s.y / long), ry: -Math.atan2(_s.z, _s.x) })
    }
    // A book, left open on its face.
    for (const e of [-1, 1]) p.box('#6f7f6a', 0.17, 0.012, 0.24, 0.72 + e * 0.075, sag(0.72) + 0.075, 0.04, { rz: 0.4 - e * 0.42 })
    ragDoll(p, -0.18, sag(-0.18) + 0.03)
    return p.done()!
  }, [])
  useFrame((state) => {
    if (swing.current && !REDUCED) swing.current.rotation.x = Math.sin(state.clock.elapsedTime * 0.9) * 0.07
  })
  return <group ref={swing} position={[0, TIED, 0]}><Ink><mesh geometry={g} material={kit.live} /></Ink></group>
}

/** Cloth, stuffed, and sewn by somebody fond of him: button eyes, wool locks, and
 *  a knitted tam in red, gold and green. RAG Lab's, so a rag doll. */
function ragDoll(p: Pen, x: number, y: number) {
  const SKIN = '#7d5238', KNIT = ['#a3443a', '#d0a040', '#4d7547'], HAIR = '#3b2a20', DENIM = '#5f7480'
  // Sat up, leaning back a little, looking out over the side.
  for (const e of [-1, 1]) {
    p.post(DENIM, 0.05, 0.042, 0.24, 6, x + e * 0.065, y + 0.05, 0.05, { rx: 1.35, rz: -e * 0.16 })
      .post(DENIM, 0.042, 0.038, 0.15, 6, x + e * 0.1, y + 0.1, 0.29, { rx: 2.6 }).ball('#a8977c', 0.05, x + e * 0.1, y - 0.04, 0.38, { s: [0.85, 0.75, 1.35] })
      .post(KNIT[2]!, 0.04, 0.034, 0.17, 6, x + e * 0.1, y + 0.29, 0, { rz: -e * 2.5 }).post(SKIN, 0.03, 0.028, 0.12, 6, x + e * 0.2, y + 0.16, 0.0, { rx: 1.2, rz: e * 0.35 }).ball(SKIN, 0.036, x + e * 0.16, y + 0.2, 0.12)
  }
  // The jumper, in its stripes.
  for (const [k, c] of [KNIT[2]!, KNIT[1]!, KNIT[0]!, KNIT[1]!, KNIT[2]!].entries()) p.post(c, 0.115 - k * 0.008, 0.108 - k * 0.008, 0.052, 9, x, y + 0.04 + k * 0.05, -k * 0.006)
  const hy = y + 0.42
  p.ball(SKIN, 0.128, x, hy, -0.02, { s: [1, 1.02, 0.94] })
  // Two buttons with the thread showing, a stitch for a nose, and the start of a smile.
  for (const e of [-1, 1]) p.post('#2c221c', 0.019, 0.019, 0.012, 9, x + e * 0.045, hy + 0.012, 0.096, { rx: PI / 2 }).box('#b59a70', 0.018, 0.005, 0.004, x + e * 0.045, hy + 0.012, 0.11, { rz: e * 0.7 })
  p.box('#5a3826', 0.02, 0.008, 0.01, x, hy - 0.02, 0.107)
  for (let k = 0; k < 3; k++) p.box('#50311f', 0.017, 0.006, 0.01, x - 0.012 + k * 0.016, hy - 0.056 + k * k * 0.0022, 0.1 - k * 0.003, { rz: k * 0.2 })
  // And a patch, where he was mended.
  p.box('#c9a566', 0.05, 0.05, 0.01, x - 0.04, y + 0.12, 0.112, { rz: 0.2 })
  // Locks, all round but the face, each its own length.
  for (let k = 0; k < 15; k++) {
    const a = 0.75 + (k / 14) * (PI * 2 - 1.5)
    const long = 0.17 + ((k * 5) % 4) * 0.028
    p.post(HAIR, 0.013, 0.02, long, 5, x + Math.sin(a) * 0.145, hy + 0.05 - long, -0.02 + Math.cos(a) * 0.135)
  }
  // The tam: a band, and the crown of it slouched back.
  p.post(KNIT[0]!, 0.137, 0.14, 0.04, 11, x, hy + 0.05, -0.02, { rx: -0.12 })
    .post(KNIT[1]!, 0.148, 0.155, 0.045, 11, x, hy + 0.088, -0.028, { rx: -0.14 })
    .post(KNIT[2]!, 0.156, 0.125, 0.05, 11, x, hy + 0.13, -0.036, { rx: -0.16 }).ball(KNIT[2]!, 0.125, x, hy + 0.17, -0.045, { rx: -0.16, s: [1, 0.42, 1] })
    .ball(KNIT[0]!, 0.026, x, hy + 0.225, -0.055, undefined, 0)
}

const THREAD = 18
const PUFFS = THREAD + 14
/** Where his shoulder, his mouth and the arm of the chair are. */
const SHOULDER = new THREE.Vector3(0.27, 1.06, -0.12)
const MOUTH = new THREE.Vector3(0.055, 1.255, 0.045)
const REST = new THREE.Vector3(0.6, 0.86, 0.3)
/** Which way the lit end points: out from his lips, and up and away at rest. */
const OUT = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(0.34, -0.1, 0.93).normalize())
const LAZY = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(0.7, 0.5, 0.5).normalize())

/**
 * Off shift. He is laid back in a driftwood lounger with one arm behind his head,
 * his glasses on and his helmet pushed back, and every ten seconds or so he
 * has a drag of his cigarette and lets it go.
 */
function Snowman({ kit, at, item }: { kit: Kit; at: Place; item: Item }) {
  const parts = useMemo(() => {
    const SNOW = '#f3f7fa'
    const body = new Pen()
    body.ball(SNOW, 0.41, 0, 0.66, 0.24, { s: [1.04, 0.9, 1.1] }, 2)
    const chest = new Pen()
    chest.ball(SNOW, 0.32, 0, 0.98, -0.12, { s: [1.02, 0.98, 1] }, 2)
    for (const [y, z] of [[0.96, 0.2], [1.1, 0.145]] as const) chest.ball('#23282e', 0.03, 0, y, z, undefined, 0)
    // The arm he is lying on.
    chest.post(DARK, 0.026, 0.02, 0.36, 5, -0.24, 1.04, -0.14, { rz: 1.0, rx: -0.2 }).post(DARK, 0.02, 0.013, 0.4, 5, -0.54, 1.23, -0.2, { rz: -1.15, rx: -0.45 })
    const head = new Pen()
    head.ball(SNOW, 0.235, 0, 0.16, 0, undefined, 2).post('#d08a4a', 0.04, 0, 0.22, 6, 0, 0.13, 0.2, { rx: PI / 2 - 0.12 })
    // Glasses: two lenses, a bar, an arm down each side.
    for (const e of [-1, 1]) head.put(new THREE.CylinderGeometry(0.075, 0.066, 0.03, 9).rotateX(PI / 2), '#15181c', e * 0.088, 0.18, 0.205, { ry: e * 0.24, s: [1.12, 0.86, 1] }).box('#15181c', 0.014, 0.018, 0.2, e * 0.198, 0.195, 0.1, { ry: -e * 0.22 })
      .box('#6d8790', 0.035, 0.009, 0.004, e * 0.088 - 0.02, 0.205, 0.222, { ry: e * 0.24, rz: 0.6 })
    head.box('#15181c', 0.07, 0.016, 0.016, 0, 0.202, 0.222)
    // One side of a smile.
    for (let k = 0; k < 4; k++) head.ball('#23282e', 0.014, -0.035 + k * 0.034, 0.055 + k * k * 0.005, 0.214 - k * 0.006, undefined, 0)
    // The helmet, pushed back and to one side.
    head.put(new THREE.SphereGeometry(0.25, 10, 4, 0, PI * 2, 0, PI / 2), '#c9a04a', 0, 0.275, -0.045, { rx: -0.1, rz: -0.13 }).post('#c9a04a', 0.295, 0.28, 0.028, 11, 0, 0.27, -0.045, { rx: -0.1, rz: -0.13 })
      .post('#efe6c8', 0.05, 0.05, 0.045, 8, 0.04, 0.42, 0.155, { rx: PI / 2 - 0.25 })
    const stick = new Pen().put(new THREE.CylinderGeometry(0.75, 1, 1, 5), DARK).done()!
    const smoke = new Pen()
    smoke.post('#f4f0e6', 0.0125, 0.0125, 0.1, 6).post('#c98d4b', 0.0135, 0.0135, 0.04, 6, 0, -0.036, 0)
    return { body: body.done()!, chest: chest.done()!, head: head.done()!, stick, smoke: smoke.done()!, ember: new THREE.IcosahedronGeometry(0.015, 0), puff: new THREE.IcosahedronGeometry(1, 1) }
  }, [])
  const ember = useMemo(() => new THREE.MeshBasicNodeMaterial({ color: '#ff7a30' }), [])
  const chest = useRef<THREE.Mesh>(null)
  const head = useRef<THREE.Group>(null)
  const upper = useRef<THREE.Mesh>(null)
  const fore = useRef<THREE.Mesh>(null)
  const smoke = useRef<THREE.Group>(null)
  const puffs = useRef<THREE.InstancedMesh>(null)
  const hand = useMemo(() => new THREE.Vector3(), [])
  const elbow = useMemo(() => new THREE.Vector3(), [])
  const set = useRef(false)

  useFrame((state) => {
    if (set.current && REDUCED) return
    const [wx, wz] = toWorld(at, item.x, item.z)
    if (set.current && Math.hypot(SHIP.pos.x - wx, SHIP.pos.z - wz) > AWAKE) return
    set.current = true
    const t = REDUCED ? 0 : state.clock.elapsedTime
    const step = (a: number, b: number, x: number) => { const u = Math.min(Math.max((x - a) / (b - a), 0), 1); return u * u * (3 - 2 * u) }
    // Ten and a half seconds: up at five, a drag, down, and out it goes.
    const q = t % 10.5
    const up = step(5, 6.3, q) - step(7.9, 9.1, q)
    const drag = step(6.3, 6.7, q) - step(7.5, 7.9, q)
    const breath = Math.sin(t * 0.95)
    chest.current?.scale.setScalar(1 + breath * 0.012 + drag * 0.025)
    if (head.current) {
      // Nodding to something, slowly, and back for the exhale.
      head.current.rotation.set(-0.2 + Math.sin(t * 1.5) * 0.045 * (1 - up) - step(8, 8.6, q) * (1 - step(9.6, 10.4, q)) * 0.16, 0.12 + Math.sin(t * 0.31) * 0.2 * (1 - up), 0.1 + Math.sin(t * 0.75) * 0.05 * (1 - up))
      head.current.position.y = 1.17 + breath * 0.006
    }
    hand.lerpVectors(REST, MOUTH, up)
    hand.z += Math.sin(up * Math.PI) * 0.2
    hand.y += Math.sin(t * 0.8) * 0.01 * (1 - up)
    elbow.addVectors(SHOULDER, hand).multiplyScalar(0.5)
    elbow.x += 0.13 + up * 0.13
    elbow.y -= 0.1 + up * 0.05
    for (const [m, a, b, w] of [[upper.current, SHOULDER, elbow, 0.026], [fore.current, elbow, hand, 0.02]] as const) {
      if (!m) continue
      between(a, b, w)
      m.position.copy(_o.position)
      m.quaternion.copy(_o.quaternion)
      m.scale.copy(_o.scale)
    }
    if (smoke.current) {
      smoke.current.position.copy(hand)
      smoke.current.quaternion.slerpQuaternions(LAZY, OUT, up)
      _v.set(0, 0.11, 0).applyQuaternion(smoke.current.quaternion).add(hand)
    }
    ember.color.setRGB(0.9 + drag * 2.4, 0.22 + drag * 0.55, 0.06)
    const m = puffs.current
    if (!m) return
    for (let i = 0; i < PUFFS; i++) {
      _o.rotation.set(0, i, 0)
      if (REDUCED) { m.setMatrixAt(i, NOTHING); continue }
      if (i < THREAD) {
        // The thread off the end of it, thinning as it climbs.
        const u = (t * 0.2 + i / THREAD) % 1
        _o.position.set(_v.x + Math.sin(u * 8 + t * 0.6) * 0.055 * u + u * u * 0.2, _v.y + u * 0.8, _v.z + Math.cos(u * 6 + t * 0.5) * 0.045 * u)
        const w = (0.007 + u * 0.019) * Math.min(1, (1 - u) * 2.5)
        _o.scale.set(w, w * 2.4, w)
      } else {
        // And what he lets go of.
        const u = (q - 8.25 - (i - THREAD) * 0.075) / 2.1
        const w = 1 - (1 - u) ** 2
        _o.position.set(0.02 + Math.sin(i * 2.4) * 0.11 * w + u * 0.14, 1.27 + w * 0.2 + Math.cos(i * 1.7) * 0.07 * w, 0.1 + w * (0.42 + (i % 4) * 0.09))
        const r = u > 0 && u < 1 ? (0.014 + w * 0.045) * Math.min(1, (1 - u) * 2.2) : 0
        _o.scale.set(r, r * 0.75, r * 1.3)
      }
      _o.updateMatrix()
      m.setMatrixAt(i, _o.matrix)
    }
    m.instanceMatrix.needsUpdate = true
  })
  return (
    <>
      <Ink>
        <mesh geometry={parts.body} material={kit.live} />
        <mesh ref={chest} geometry={parts.chest} material={kit.live} />
        <group ref={head} position={[0, 1.17, -0.24]}><mesh geometry={parts.head} material={kit.live} /></group>
        <mesh ref={upper} geometry={parts.stick} material={kit.live} />
        <mesh ref={fore} geometry={parts.stick} material={kit.live} />
        <group ref={smoke}><mesh geometry={parts.smoke} material={kit.live} /></group>
      </Ink>
      <SmokeEnd of={smoke} geometry={parts.ember} material={ember} />
      <instancedMesh ref={puffs} args={[parts.puff, kit.puff, PUFFS]} frustumCulled={false} renderOrder={4} />
    </>
  )
}

/** The lit end, carried by what it is on but not inked with it. */
function SmokeEnd({ of, geometry, material }: { of: RefObject<THREE.Group | null>; geometry: THREE.BufferGeometry; material: THREE.Material }) {
  const tip = useRef<THREE.Mesh>(null)
  useEffect(() => {
    const m = tip.current
    if (m) of.current?.add(m)
  }, [of])
  return <mesh ref={tip} position={[0, 0.103, 0]} geometry={geometry} material={material} />
}

// --------------------------------------------------------------- at dusk, far

const uAurora = uniform(0)

/** Over the berg at dusk, and behind it from wherever it is looked at. Low, for an
 *  aurora: the camera looks a little down, and the top of the frame is ten degrees
 *  over the sea. */
function Aurora() {
  const mesh = useRef<THREE.Mesh>(null)
  const { geometry, material } = useMemo(() => {
    const geometry = new THREE.PlaneGeometry(150, 26, 60, 1)
    const p = geometry.attributes.position as THREE.BufferAttribute
    for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(p.getX(i) * 0.07) * 7)
    const material = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false })
    const u = uv().x
    const v = uv().y
    const fold = fractal(vec3(u.mul(5), T.mul(0.035), 3.1), 2)
    const rays = fractal(vec3(u.mul(46).add(fold.mul(5)), T.mul(0.09), 8.7), 2).mul(0.5).add(0.62)
    const foot = fold.mul(0.2).add(0.2)
    const veil = smoothstep(foot, foot.add(0.09), v).mul(smoothstep(0.98, 0.2, v.sub(foot).mul(1.15).add(0.1)))
    const ends = smoothstep(0, 0.25, u).mul(smoothstep(1, 0.75, u))
    const colour = vec3(0.09, 0.62, 0.42).mul(smoothstep(0.75, 0.25, v)).add(vec3(0.28, 0.16, 0.6).mul(smoothstep(0.3, 0.8, v)))
    material.colorNode = colour.mul(veil).mul(rays).mul(ends).mul(uAurora)
    return { geometry, material }
  }, [])
  useFrame(({ camera }) => {
    const m = mesh.current
    if (!m || !BERG_AT) return
    const dx = BERG_AT.pos[0] - camera.position.x
    const dz = BERG_AT.pos[2] - camera.position.z
    const d = Math.hypot(dx, dz)
    uAurora.value = dusk() * (1 - THREE.MathUtils.smoothstep(d, 75, 140)) * 0.52
    m.visible = uAurora.value > 0.01
    // Past the home isle, which is behind the berg from most of the way round. On the
    // berg itself it stays where it was.
    if (d < 14) return
    m.position.set(BERG_AT.pos[0] + (dx / d) * 125, 24, BERG_AT.pos[2] + (dz / d) * 125)
    m.scale.setScalar(1.75)
    m.rotation.y = Math.atan2(-dx, -dz)
  })
  return <mesh ref={mesh} geometry={geometry} material={material} frustumCulled={false} renderOrder={3} userData={{ soon: true }} />
}

const DIVE = 13 // seconds, first breath to the last of its tail
const EVERY = 48 // and between one and the next
const BLOW = 12

/** A whale, a long way out, at dusk, now and then: up, a breath, and its tail as
 *  it goes. Only over open water, and only where he is looking. */
function Whale({ kit }: { kit: Kit }) {
  const whole = useRef<THREE.Group>(null)
  const back = useRef<THREE.Group>(null)
  const tail = useRef<THREE.Group>(null)
  const blow = useRef<THREE.InstancedMesh>(null)
  const next = useRef(14)
  const age = useRef(DIVE)
  const g = useMemo(() => {
    const body = new Pen()
    body.ball('#3d4854', 1, 0, 0, 0, { s: [1.7, 1.45, 6.4] }, 2).post('#36404b', 0.55, 0, 0.85, 4, 0, 1.15, -2.7, { rx: -0.6, s: [0.3, 1, 1.4] })
    const fluke = new Pen()
    fluke.post('#3d4854', 0.62, 0.24, 2.7, 7, 0, -2.6, 0)
    for (const x of [-1, 1]) fluke.ball('#3d4854', 0.95, x * 0.85, 0.28, 0.12, { rz: x * 0.42, s: [1.2, 0.5, 0.14] }, 1).post('#3d4854', 0.36, 0, 0.85, 4, x * 1.6, 0.5, 0.12, { rz: -x * 0.95, s: [1, 1, 0.3] })
    return { body: body.done()!, fluke: fluke.done()!, drop: new THREE.IcosahedronGeometry(1, 1) }
  }, [])
  useFrame((state, delta) => {
    const all = whole.current
    if (!all) return
    if (REDUCED || !STAGE.open || (age.current >= DIVE && dusk() < 0.9)) { all.visible = false; return }
    age.current += Math.min(delta, 0.05)
    if (age.current >= DIVE) {
      all.visible = false
      next.current -= delta
      if (next.current > 0) return
      // Ahead of the camera, somewhere there is nothing else.
      state.camera.getWorldDirection(_v)
      const a = Math.atan2(_v.x, _v.z) + (Math.random() - 0.5) * 0.55
      const d = 62 + Math.random() * 22
      const x = state.camera.position.x + Math.sin(a) * d
      const z = state.camera.position.z + Math.cos(a) * d
      next.current = 2
      for (let k = 0; k < 8; k++) if (!overWater(x + Math.cos(k * 0.785) * 18, z + Math.sin(k * 0.785) * 18)) return
      all.position.set(x, 0, z)
      all.rotation.y = a + (Math.random() < 0.5 ? 1 : -1) * (1.2 + Math.random() * 0.5)
      all.scale.setScalar(1.7)
      next.current = EVERY
      age.current = 0
    }
    all.visible = true
    const t = age.current
    const sea = swell(all.position.x, all.position.z, state.clock.elapsedTime)
    all.position.y = (sea.y - sea.cy) * 0.6
    const up = Math.sin(Math.min(t / 8, 1) * Math.PI)
    back.current!.position.set(0, -2.1 + up * 1.75, t * 0.9 - 4)
    back.current!.rotation.x = Math.cos(Math.min(t / 8, 1) * Math.PI) * -0.13
    // The tail comes up as the back goes under, stands, and slides in.
    const w = THREE.MathUtils.clamp((t - 6.6) / 5.6, 0, 1)
    tail.current!.position.set(0, -3.2 + Math.sin(w * Math.PI) * 4.4, 1.2 + w * 1.4)
    tail.current!.rotation.x = -0.9 + w * 1.15
    for (let i = 0; i < BLOW; i++) {
      const u = (t - 2.3 - (i % 4) * 0.11) / 2.4
      const live = u > 0 && u < 1
      const v = 1 - (1 - u) ** 2.4
      _o.position.set(Math.sin(i * 2.4) * v * 0.9, 1 + v * (2 + (i % 5) * 0.5), 2.4 + Math.cos(i * 2.4) * v * 0.7)
      _o.rotation.set(0, i, 0)
      _o.scale.setScalar(live ? (0.16 + v * 0.42) * Math.min(1, (1 - u) * 2) : 0)
      _o.updateMatrix()
      blow.current!.setMatrixAt(i, _o.matrix)
    }
    blow.current!.instanceMatrix.needsUpdate = true
  })
  return (
    <group ref={whole} visible={false} userData={{ soon: true }}>
      <group ref={back}><mesh geometry={g.body} material={kit.live} /></group>
      <group ref={tail}><mesh geometry={g.fluke} material={kit.live} /></group>
      <instancedMesh ref={blow} args={[g.drop, kit.puff, BLOW]} frustumCulled={false} renderOrder={4} />
    </group>
  )
}
