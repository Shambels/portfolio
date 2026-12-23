import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three/webgpu'
import { attribute, cameraPosition, min, modelWorldMatrix, normalLocal, positionGeometry, positionLocal, sin, time, vec3, vec4 } from 'three/tsl'
import { Afloat } from './Islands'
import { FLOATS } from './berg'
import { PHONE } from './device'
import { Ink } from './Ink'
import { SHIP } from './Ship'
import { SPREAD, WAYS, habitat, makeCritter, stepCritter, type Critter, type Item } from './habitat'
import { ISLAND_SPREAD, LANDMARKS, footing, landmarkYaw, type Landmark } from './world'

/**
 * What `habitat.ts` puts on the project islands, drawn. Everything is made here
 * out of cones, balls and boxes with a colour each: no model, no texture. What
 * stands still is one mesh an island, and an animal is one instanced mesh a
 * kind, so an island is about five draws and their outlines.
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
  /** How much of the wind it takes, by the square of the height. */
  sway = 0

  put(g: THREE.BufferGeometry, color: string, x = 0, y = 0, z = 0, { rx = 0, ry = 0, rz = 0, s = [1, 1, 1] }: Turn = {}) {
    const flat = g.index ? g.toNonIndexed() : g
    const p = flat.attributes.position as THREE.BufferAttribute
    _m.compose(_p.set(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz)), _s.set(...s))
    _c.set(color)
    for (let i = 0; i < p.count; i++) {
      _v.fromBufferAttribute(p, i).applyMatrix4(_m)
      const h = Math.max(_v.y, 0)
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
  done(): THREE.BufferGeometry | null {
    if (!this.pos.length) return null
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3))
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3))
    g.setAttribute('sway', new THREE.Float32BufferAttribute(this.swing, 1))
    g.computeVertexNormals()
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

const PETALS = ['#ff4d6d', '#ffb703', '#8f5bff', '#ffffff', '#ff7a1a']
const PAINTS = ['#e63946', '#ffb703', '#2a78ff', '#17b890', '#b14aed']
const GREEN = ['#5fa838', '#7cc044', '#4c9145', '#98cf52', '#69a840']
const PI = Math.PI

/** One of each kind of thing, drawn standing at the origin. `glow` takes what
 *  gives its own light. */
const THINGS: Record<string, (p: Pen, i: Item, glow: Pen) => void> = {
  tuft(p, i) {
    p.sway = 0.35
    for (let k = 0; k < 4; k++) p.post(GREEN[(i.tint + k) % 5]!, 0.035, 0, 0.22 + (k % 2) * 0.1, 3, Math.cos(k * 1.7) * 0.05, -0.02, Math.sin(k * 1.7) * 0.05, { rx: Math.sin(k * 1.7) * 0.4, rz: -Math.cos(k * 1.7) * 0.4 })
  },
  flower(p, i) {
    p.sway = 0.4
    const h = 0.28
    p.post('#4f8f2f', 0.018, 0.012, h, 3)
    for (let k = 0; k < 5; k++) p.ball(PETALS[i.tint]!, 0.06, Math.cos(k * 1.257) * 0.07, h, Math.sin(k * 1.257) * 0.07, { s: [1, 0.45, 1] }, 0)
    p.ball(i.tint === 1 ? '#7a3f10' : '#ffd23f', 0.045, 0, h + 0.02, 0, undefined, 0)
  },
  bush(p, i) {
    p.sway = 0.03
    p.ball(GREEN[i.tint]!, 0.42, 0, 0.3, 0).ball(GREEN[(i.tint + 2) % 5]!, 0.3, 0.32, 0.2, 0.1).ball(GREEN[(i.tint + 1) % 5]!, 0.28, -0.25, 0.2, 0.2)
  },
  fern(p, i) {
    p.sway = 0.25
    for (let k = 0; k < 7; k++) p.post(GREEN[(i.tint + k) % 3]!, 0.07, 0, 0.62, 3, 0, -0.02, 0, { ry: k * 0.9, rx: 0.75 + (k % 2) * 0.3, s: [1, 1, 0.35] })
  },
  pebble(p, i) {
    p.ball(['#8d8a86', '#a59b8c', '#6f7378', '#b9ab95', '#84776a'][i.tint]!, 0.11, 0, 0.03, 0, { s: [1.3, 0.6, 1] }, 0)
  },
  shell(p, i) {
    p.post(['#ffd9c7', '#ffc2b0', '#fff0e2', '#e8b7c8', '#ffe2b8'][i.tint]!, 0.09, 0, 0.2, 6, 0, 0.05, 0, { rz: 1.45 })
  },
  starfish(p, i) {
    for (let k = 0; k < 5; k++) p.post(i.tint % 2 ? '#ff7a3d' : '#e8486a', 0.07, 0, 0.24, 4, 0, 0.03, 0, { ry: k * 1.257, rx: PI / 2, s: [1, 1, 0.5] })
  },
  driftwood(p) {
    p.post('#a08a70', 0.09, 0.06, 1.3, 6, 0, 0.06, 0, { rz: 1.5 }).post('#8b765e', 0.045, 0.02, 0.45, 5, -0.5, 0.08, 0, { rz: 0.7, rx: 0.5 })
  },
  toadstool(p) {
    p.post('#f4ead6', 0.07, 0.05, 0.24, 6).put(new THREE.SphereGeometry(0.19, 8, 3, 0, PI * 2, 0, PI / 2), '#d8362f', 0, 0.2, 0)
      .put(new THREE.CircleGeometry(0.19, 8).rotateX(PI / 2), '#e9d9bd', 0, 0.2, 0)
    for (let k = 0; k < 5; k++) p.ball('#fff6e6', 0.03, Math.cos(k * 2.4) * 0.1, 0.35 - (k % 2) * 0.05, Math.sin(k * 2.4) * 0.1, undefined, 0)
  },
  // Paintbrushes, planted like bulrushes.
  brush(p, i) {
    p.sway = 0.04
    p.post('#c98d4b', 0.03, 0.05, 0.75, 6).post('#c9ced4', 0.055, 0.06, 0.14, 6, 0, 0.75, 0)
      .post(PAINTS[i.tint]!, 0.06, 0.085, 0.1, 6, 0, 0.89, 0).post(PAINTS[i.tint]!, 0.085, 0, 0.2, 6, 0, 0.99, 0)
  },
  puddle(p, i) {
    p.post(PAINTS[i.tint]!, 0.46, 0.42, 0.035, 9, 0, -0.005, 0).post(PAINTS[i.tint]!, 0.2, 0.17, 0.035, 7, 0.52, -0.005, 0.18).post(PAINTS[i.tint]!, 0.11, 0.09, 0.035, 6, -0.4, -0.005, 0.42)
  },
  pot(p, i) {
    p.post('#c9ced4', 0.22, 0.24, 0.42, 10).post(PAINTS[i.tint]!, 0.21, 0.21, 0.03, 10, 0, 0.42, 0)
      .box(PAINTS[i.tint]!, 0.07, 0.24, 0.03, 0.1, 0.3, 0.225).post('#c98d4b', 0.02, 0.03, 0.55, 5, 0, 0.3, 0, { rz: 0.45 })
  },
  hole(p) {
    p.post('#7a5531', 0.42, 0.3, 0.1, 9).post('#1c130c', 0.27, 0.27, 0.02, 9, 0, 0.095, 0)
  },
  umbrella(p) {
    p.post('#f4f1e8', 0.04, 0.04, 2.1, 6, 0, 0, 0, { rz: 0.12 })
    for (let k = 0; k < 8; k++) p.put(new THREE.ConeGeometry(1.25, 0.5, 2, 1, false, (k / 8) * PI * 2, PI / 4), k % 2 ? '#ff5470' : '#fff6e6', -0.25, 2.1, 0, { rz: 0.12 })
    p.box('#2aa7c9', 0.8, 0.03, 1.7, 0.75, 0.02, 0.2).box('#fff6e6', 0.8, 0.032, 0.16, 0.75, 0.02, -0.3).box('#fff6e6', 0.8, 0.032, 0.16, 0.75, 0.02, 0.7)
      .ball('#ffb703', 0.17, -0.5, 0.17, 0.7)
  },
  cooler(p) {
    p.box('#2a78ff', 0.55, 0.34, 0.36, 0, 0.17, 0).box('#f4f1e8', 0.58, 0.08, 0.39, 0, 0.38, 0).box('#f4f1e8', 0.4, 0.03, 0.04, 0, 0.46, 0)
  },
  agave(p, i) {
    for (let k = 0; k < 10; k++) p.post(k % 2 ? '#5f9e7a' : '#4b8a6d', 0.08, 0, 0.6 + (k % 3) * 0.08, 4, 0, -0.02, 0, { ry: k * 0.63, rx: k < 6 ? 0.95 : 0.4, s: [1, 1, 0.45] })
    if (i.tint < 2) p.post('#7fae5a', 0.035, 0.02, 1.3, 5).ball('#ffb703', 0.12, 0, 1.3, 0, { s: [1, 1.7, 1] }, 0)
  },
  wheat(p, i) {
    p.sway = 0.1
    const ear = i.tint % 2 ? '#ffd35a' : '#f2bd3f'
    p.post('#e8c25a', 0.018, 0.012, 0.72, 3, 0, 0, 0, { rz: 0.06 }).post(ear, 0.045, 0.012, 0.24, 4, -0.04, 0.68, 0, { rz: 0.2 })
      .post('#e8c25a', 0.016, 0.01, 0.58, 3, 0.1, 0, 0.05, { rz: -0.1 }).post(ear, 0.04, 0.01, 0.2, 4, 0.155, 0.55, 0.05, { rz: -0.24 })
  },
  bale(p) {
    p.put(new THREE.CylinderGeometry(0.55, 0.55, 0.85, 14).rotateZ(PI / 2), '#d9ab3e', 0, 0.52, 0)
    for (const x of [-0.24, 0.24]) p.put(new THREE.CylinderGeometry(0.565, 0.565, 0.04, 14).rotateZ(PI / 2), '#8a6420', x, 0.52, 0)
    for (const x of [-0.44, 0.44]) p.put(new THREE.CylinderGeometry(0.3, 0.3, 0.04, 10).rotateZ(PI / 2), '#b88a2c', x, 0.52, 0)
  },
  // Light bulbs, coming up as bulbs do.
  bulb(p, i, glow) {
    p.post('#4f8f2f', 0.03, 0.025, 0.42, 5).post('#5f9e3a', 0.06, 0, 0.34, 3, 0.03, 0, 0, { rz: -0.5, s: [1, 1, 0.4] }).post('#5f9e3a', 0.06, 0, 0.3, 3, -0.03, 0, 0, { rz: 0.6, s: [1, 1, 0.4] })
      .post('#aeb6bd', 0.05, 0.065, 0.1, 8, 0, 0.42, 0)
    glow.ball(i.tint % 2 ? '#ffe08a' : '#ffd25a', 0.12, 0, 0.61, 0, { s: [1, 1.15, 1] })
  },
  mast(p) {
    p.post('#c9ced4', 0.55, 0.5, 0.12, 10).post('#f2f4f5', 0.15, 0.08, MAST, 9).box('#f2f4f5', 0.24, 0.24, 0.6, 0, MAST, 0.08)
  },
  sunflower(p) {
    p.sway = 0.05
    p.post('#4f8f2f', 0.035, 0.025, 1.15, 5).post('#5f9e3a', 0.1, 0, 0.36, 3, 0, 0.4, 0, { rz: -1, s: [1, 1, 0.35] }).post('#5f9e3a', 0.1, 0, 0.34, 3, 0, 0.6, 0, { rz: 1.1, s: [1, 1, 0.35] })
    for (let k = 0; k < 10; k++) p.post('#ffc21a', 0.055, 0, 0.17, 3, Math.cos(k * 0.628) * 0.12, 1.15 + Math.sin(k * 0.628) * 0.12, 0.05, { rz: k * 0.628 - PI / 2, s: [1, 1, 0.5] })
    p.put(new THREE.CylinderGeometry(0.13, 0.13, 0.07, 9).rotateX(PI / 2), '#5a3314', 0, 1.15, 0.06)
  },
  books(p) {
    let y = 0
    for (const [k, [w, h, d]] of ([[0.8, 0.17, 0.58], [0.7, 0.13, 0.52], [0.74, 0.19, 0.5], [0.58, 0.12, 0.44]] as const).entries()) {
      const ry = [0.1, -0.3, 0.25, -0.1][k]!
      const c = ['#8f2d2d', '#2d5f8f', '#2f7a4f', '#c98d2a'][k]!
      p.box('#f4ead6', w * 0.94, h * 0.72, d * 0.94, 0, y + h / 2, 0, { ry })
      for (const e of [0.03, h - 0.03]) p.box(c, w, 0.035, d, 0, y + e, 0, { ry })
      p.box(c, 0.05, h, d, -Math.cos(ry) * w * 0.48, y + h / 2, Math.sin(ry) * w * 0.48, { ry })
      y += h
    }
  },
  page(p, i) {
    p.box('#fffdf6', 0.3, 0.012, 0.4, 0, 0.04, 0, { rx: 0.08, rz: (i.tint - 2) * 0.05 })
    for (let k = 0; k < 4; k++) p.box(k === i.tint ? '#ffd34d' : '#9aa3ab', 0.22, 0.014, 0.025, 0, 0.046, -0.12 + k * 0.08, { rx: 0.08, rz: (i.tint - 2) * 0.05 })
  },
  igloo(p) {
    p.put(new THREE.SphereGeometry(1.05, 14, 5, 0, PI * 2, 0, PI / 2), '#f3f9ff')
    // The courses of it, as dark lines.
    for (const [y, r] of [[0.33, 1.0], [0.63, 0.845], [0.87, 0.6]] as const) p.put(new THREE.TorusGeometry(r, 0.018, 3, 18).rotateX(PI / 2), '#8fb6d6', 0, y, 0)
    p.put(new THREE.CylinderGeometry(0.48, 0.48, 0.7, 10, 1, false).rotateX(PI / 2), '#dcecfa', 0, 0.12, 1.1)
      .put(new THREE.CylinderGeometry(0.36, 0.36, 0.72, 10).rotateX(PI / 2), '#16283c', 0, 0.1, 1.11)
  },
  // He has been down the mine.
  snowman(p, _i, glow) {
    p.ball('#f6fbff', 0.42, 0, 0.36, 0).ball('#f6fbff', 0.3, 0, 0.92, 0).ball('#f6fbff', 0.22, 0, 1.32, 0)
      .post('#ff7a1a', 0.045, 0, 0.24, 5, 0, 1.31, 0.18, { rx: PI / 2 })
      .put(new THREE.SphereGeometry(0.25, 9, 4, 0, PI * 2, 0, PI / 2), '#ffc21a', 0, 1.38, 0).post('#ffc21a', 0.31, 0.29, 0.035, 9, 0, 1.37, 0)
      .post('#5a4030', 0.025, 0.012, 0.6, 4, 0.25, 0.95, 0, { rz: -1.1 }).post('#5a4030', 0.025, 0.012, 0.6, 4, -0.25, 0.95, 0, { rz: 0.9 })
    for (const x of [-0.08, 0.08]) p.ball('#14181d', 0.032, x, 1.38, 0.19, undefined, 0)
    for (const y of [0.82, 0.98]) p.ball('#14181d', 0.035, 0, y, 0.28, undefined, 0)
    glow.post('#fff3b8', 0.06, 0.06, 0.05, 7, 0, 1.5, 0.21, { rx: PI / 2 })
  },
  shard(p, i) {
    p.post('#9fdcff', 0.3, 0.05, 0.95, 5, 0, -0.05, 0, { rz: 0.12 }).post('#c9efff', 0.2, 0.02, 0.6, 5, 0.3, -0.05, 0.1, { rz: -0.35 })
    if (i.tint % 2) p.post('#7cc6f2', 0.16, 0, 0.45, 4, -0.26, -0.05, 0.12, { rz: 0.5 })
  },
  drift(p) {
    p.ball('#ffffff', 0.5, 0, -0.02, 0, { s: [1.3, 0.28, 0.8] }).ball('#ffffff', 0.3, 0.5, -0.02, 0.2, { s: [1.3, 0.3, 0.9] })
  },
  // A hole in the ice, a rod on its stand, and somebody's bucket.
  fishing(p) {
    p.post('#e8f6ff', 0.62, 0.55, 0.05, 12, 0, 0, 0).post('#0b3550', 0.44, 0.44, 0.02, 12, 0, 0.045, 0)
      .post('#7a5531', 0.03, 0.015, 1.3, 5, -0.75, 0.25, 0, { rz: -0.95 }).post('#7a5531', 0.025, 0.025, 0.55, 4, -0.62, 0, 0)
      .post('#d9e2ea', 0.006, 0.006, 0.98, 3, 0.31, 0.03, 0)
      .post('#e63946', 0.15, 0.19, 0.3, 9, -0.7, 0, 0.62).post('#1a4a66', 0.17, 0.17, 0.02, 9, -0.7, 0.29, 0.62)
      .post('#8fd0ff', 0.06, 0.02, 0.24, 5, -0.7, 0.25, 0.62, { rz: 0.35, s: [1, 1, 0.5] }).post('#8fd0ff', 0.02, 0.08, 0.1, 4, -0.78, 0.46, 0.62, { rz: 0.35, s: [1, 1, 0.4] })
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
  rabbit(p) {
    p.ball('#b98f68', 0.17, 0, 0.18, -0.04, { s: [0.9, 0.95, 1.25] }).ball('#c79d76', 0.12, 0, 0.34, 0.15).ball('#ffffff', 0.065, 0, 0.2, -0.26, undefined, 0)
    for (const s of [-1, 1]) p.ball('#c79d76', 0.1, 0.05 * s, 0.52, 0.12, { s: [0.32, 1.35, 0.25], rz: -0.12 * s }).ball('#14181d', 0.02, 0.07 * s, 0.37, 0.25, undefined, 0).ball('#a87f5a', 0.07, 0.09 * s, 0.05, 0.06, { s: [0.6, 0.6, 1.4] }, 0)
  },
  crab(p) {
    p.ball('#e8502e', 0.17, 0, 0.14, 0, { s: [1.35, 0.62, 1] })
    for (const s of [-1, 1]) {
      p.post('#e8502e', 0.02, 0.015, 0.1, 4, 0.07 * s, 0.2, 0.09).ball('#14181d', 0.028, 0.07 * s, 0.31, 0.09, undefined, 0).ball('#ff6a45', 0.075, 0.26 * s, 0.2, 0.16, { s: [1, 0.8, 1.25] }, 0)
      for (let k = 0; k < 3; k++) p.post('#c93f22', 0.02, 0.012, 0.2, 3, 0.17 * s, 0.13, -0.09 + k * 0.08, { rz: -2.2 * s })
    }
  },
  flamingo(p) {
    p.post('#ff9db8', 0.016, 0.016, 0.7, 4, 0.03, 0, 0).post('#ff9db8', 0.016, 0.016, 0.34, 4, -0.03, 0.42, 0.0, { rx: 0.0 }).post('#ff9db8', 0.014, 0.014, 0.28, 4, -0.03, 0.43, 0, { rx: -1.9 })
      .ball('#ff7fa3', 0.21, 0, 0.82, -0.03, { s: [0.8, 0.8, 1.35] }).post('#ff5f8f', 0.12, 0, 0.26, 4, 0, 0.84, -0.22, { rx: -1.75, s: [1, 1, 0.5] })
      .post('#ff8fb0', 0.045, 0.035, 0.36, 5, 0, 0.88, 0.2, { rx: 0.35 }).post('#ff8fb0', 0.035, 0.03, 0.3, 5, 0, 1.2, 0.32, { rx: -0.35 })
      .ball('#ff8fb0', 0.08, 0, 1.5, 0.25).post('#fff0e6', 0.04, 0.03, 0.09, 4, 0, 1.49, 0.31, { rx: 1.9 }).post('#14181d', 0.03, 0, 0.1, 4, 0, 1.46, 0.39, { rx: 2.5 })
    for (const s of [-1, 1]) p.ball('#14181d', 0.014, 0.07 * s, 1.52, 0.28, undefined, 0)
  },
  snail(p) {
    p.ball('#e2c08e', 0.1, 0, 0.06, 0.04, { s: [0.7, 0.55, 2] }).ball('#b14aed', 0.13, 0, 0.17, -0.04, { s: [0.65, 1, 1] }).ball('#ffb703', 0.08, 0, 0.17, -0.04, { s: [1.15, 1, 1] }).ball('#17b890', 0.04, 0, 0.17, -0.04, { s: [2.5, 1, 1] })
    for (const s of [-1, 1]) p.post('#e2c08e', 0.012, 0.008, 0.12, 3, 0.03 * s, 0.08, 0.2, { rz: -0.25 * s }).ball('#14181d', 0.018, 0.06 * s, 0.2, 0.2, undefined, 0)
  },
  cow: (p) => cow(p),
  taken: (p) => cow(p),
  sheep: (p) => sheep(p, '#f6f1e6', '#2b2a2e'),
  // It is what androids dream of.
  electricsheep(p) {
    sheep(p, '#7df1ff', '#123a52', '#4fd3f0')
    p.post('#ffe01a', 0.06, 0.02, 0.2, 3, 0.06, 0.92, 0, { rz: -0.5 }).post('#ffe01a', 0.05, 0, 0.24, 3, 0.05, 1.08, 0, { rz: 0.55 })
  },
  cat(p) {
    p.ball('#22252b', 0.2, 0, 0.2, -0.02, { s: [0.85, 1.05, 1.1] }).ball('#22252b', 0.14, 0, 0.48, 0.08).ball('#ffffff', 0.09, 0, 0.27, 0.13, { s: [0.9, 1.1, 0.7] }, 0)
    for (const s of [-1, 1]) p.post('#22252b', 0.05, 0, 0.12, 3, 0.08 * s, 0.56, 0.07).ball('#c8f04a', 0.026, 0.055 * s, 0.51, 0.2, undefined, 0).post('#ffffff', 0.035, 0.035, 0.05, 5, 0.07 * s, 0, 0.18)
    p.ball('#ff8fa8', 0.018, 0, 0.47, 0.22, undefined, 0)
  },
  cattail(p) {
    p.post('#22252b', 0.035, 0.03, 0.34, 5).post('#22252b', 0.03, 0.03, 0.18, 5, 0, 0.33, 0, { rz: -0.4 }).ball('#ffffff', 0.04, 0.075, 0.52, 0, undefined, 0)
  },
  bookworm(p) {
    for (let k = 0; k < 4; k++) p.ball(k % 2 ? '#8fcf4a' : '#a6e05a', 0.15 - k * 0.005, 0, 0.05 + k * 0.17, k * 0.02)
    p.ball('#a6e05a', 0.19, 0, 0.78, 0.08)
    for (const s of [-1, 1]) p.put(new THREE.TorusGeometry(0.068, 0.014, 4, 9), '#14181d', 0.08 * s, 0.82, 0.26).ball('#ffffff', 0.055, 0.08 * s, 0.82, 0.235).ball('#14181d', 0.026, 0.08 * s, 0.82, 0.28, undefined, 0)
    p.box('#14181d', 0.05, 0.014, 0.014, 0, 0.83, 0.27).box('#8f2d2d', 0.34, 0.03, 0.24, 0, 0.5, 0.3, { rx: 0.5 }).box('#fffdf6', 0.3, 0.035, 0.2, 0, 0.515, 0.3, { rx: 0.5 })
  },
  parrot(p) {
    p.ball('#e63946', 0.15, 0, 0.24, 0, { s: [0.85, 1.35, 0.9] }).ball('#e63946', 0.12, 0, 0.5, 0.04).ball('#fffdf6', 0.07, 0, 0.49, 0.1, undefined, 0)
      .post('#14181d', 0.045, 0, 0.12, 4, 0, 0.5, 0.14, { rx: 2.5 }).post('#2a78ff', 0.06, 0.02, 0.42, 4, 0, 0.12, -0.08, { rx: -2.7, s: [1, 1, 0.4] })
    for (const s of [-1, 1]) p.ball('#ffb703', 0.11, 0.12 * s, 0.28, -0.02, { s: [0.35, 1.2, 0.9] }).ball('#2a78ff', 0.1, 0.125 * s, 0.17, -0.06, { s: [0.35, 1.2, 0.8] }).ball('#14181d', 0.018, 0.075 * s, 0.53, 0.12, undefined, 0)
  },
  // Wings only: thin, and seen from both sides.
  butterfly(p) {
    for (const s of [-1, 1]) p.ball('#ff7a1a', 0.12, 0.12 * s, 0, 0.05, { s: [1, 0.05, 0.85] }, 0).ball('#ffd23f', 0.09, 0.09 * s, 0, -0.08, { s: [1, 0.05, 0.9] }, 0)
    p.ball('#22252b', 0.03, 0, 0, 0, { s: [0.7, 0.7, 3.4] }, 0)
  },
  plane(p) {
    // Two wings and the keel, folded out of one sheet.
    const sheet = (a: number[], b: number[], c: number[], color: string) => {
      for (const t of [[a, b, c], [a, c, b]]) {
        const g = new THREE.BufferGeometry()
        g.setAttribute('position', new THREE.Float32BufferAttribute(t.flat(), 3))
        p.put(g, color)
      }
    }
    const nose = [0, 0, 0.45], tail = [0, 0, -0.4], keel = [0, -0.14, -0.4]
    sheet(nose, tail, [0.3, 0.05, -0.4], '#fffdf6')
    sheet(nose, tail, [-0.3, 0.05, -0.4], '#eef1f3')
    sheet(nose, tail, keel, '#c9d0d6')
  },
}

function penguin(p: Pen) {
  p.ball('#31435a', 0.24, 0, 0.34, 0, { s: [0.9, 1.35, 0.85] }).ball('#ffffff', 0.2, 0, 0.31, 0.06, { s: [0.85, 1.3, 0.85] }).ball('#31435a', 0.15, 0, 0.7, 0.02)
    .ball('#ffffff', 0.1, 0, 0.68, 0.075, { s: [1.05, 0.8, 0.7] }).post('#ffa51f', 0.045, 0, 0.14, 4, 0, 0.67, 0.14, { rx: PI / 2 })
  for (const s of [-1, 1]) p.ball('#31435a', 0.18, 0.23 * s, 0.38, 0, { s: [0.22, 1.1, 0.5], rz: 0.25 * s }).ball('#ffa51f', 0.08, 0.09 * s, 0.025, 0.08, { s: [0.8, 0.35, 1.3] }, 0).ball('#14181d', 0.02, 0.06 * s, 0.74, 0.135, undefined, 0)
}

function cow(p: Pen) {
  p.box('#fbfaf5', 0.62, 0.58, 1.15, 0, 0.78, 0).box('#fbfaf5', 0.36, 0.4, 0.42, 0, 1.12, 0.74, { rx: 0.15 }).box('#f3a9b0', 0.38, 0.2, 0.14, 0, 1.02, 0.97)
    .box('#26231f', 0.64, 0.34, 0.4, 0.005, 0.9, -0.24).box('#26231f', 0.3, 0.3, 0.3, 0.17, 0.7, 0.32).ball('#f3a9b0', 0.14, 0, 0.48, -0.3, undefined, 0)
    .post('#26231f', 0.02, 0.02, 0.55, 3, 0, 0.98, -0.6, { rx: 2.9 }).post('#ffc21a', 0.07, 0.04, 0.1, 6, 0, 0.82, 0.68)
  for (const s of [-1, 1]) {
    for (const z of [-0.42, 0.42]) p.box('#fbfaf5', 0.15, 0.4, 0.15, 0.2 * s, 0.32, z).box('#26231f', 0.16, 0.12, 0.16, 0.2 * s, 0.06, z)
    p.post('#e8dcc0', 0.035, 0, 0.15, 4, 0.13 * s, 1.3, 0.68, { rz: -0.4 * s }).ball('#26231f', 0.09, 0.26 * s, 1.22, 0.66, { s: [1.2, 0.5, 0.6] }, 0).ball('#14181d', 0.03, 0.185 * s, 1.17, 0.86, undefined, 0)
  }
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
  const still = new THREE.MeshStandardNodeMaterial({ vertexColors: true })
  still.positionNode = blown()
  still.userData.ink = line(blown(), attribute<'vec3'>('outward', 'vec3'))
  const live = new THREE.MeshStandardNodeMaterial({ vertexColors: true })
  // Wings beat by how far out along them a vertex is, each on its own clock.
  const wings = new THREE.MeshStandardNodeMaterial({ vertexColors: true })
  wings.positionNode = positionLocal.add(vec3(0, 1, 0).mul(positionGeometry.x.abs().mul(sin(T.mul(15).add(positionLocal.y.mul(9))))).mul(1.1))
  return {
    still, live, wings,
    ink: line(positionLocal, normalLocal),
    glow: new THREE.MeshBasicNodeMaterial({ vertexColors: true }),
    beam: new THREE.MeshBasicNodeMaterial({ color: '#b9ffd2', transparent: true, opacity: 0.22, depthWrite: false, side: THREE.DoubleSide }),
  }
}
type Kit = ReturnType<typeof makeKit>

export function Wildlife() {
  const kit = useMemo(makeKit, [])
  return <>{LANDMARKS.map((l) => <Island key={l.slug} l={l} kit={kit} />)}</>
}

/** In the air, so it has no feet on the ground and no home to walk round. */
const FLIES = new Set(['butterfly', 'plane'])
const NO_INK = new Set(['butterfly', 'electricsheep', 'plane'])

const _o = new THREE.Object3D()

function Island({ l, kit }: { l: Landmark; kit: Kit }) {
  const rot = landmarkYaw(l)
  const built = useMemo(() => {
    const h = habitat(l)
    const still = new Pen()
    const glow = new Pen()
    for (const i of h.items) {
      _o.position.set(i.x, i.y, i.z)
      _o.rotation.set(0, i.yaw, 0)
      _o.scale.setScalar(i.s)
      _o.updateMatrix()
      still.at.copy(_o.matrix)
      glow.at.copy(_o.matrix)
      still.sway = 0
      THINGS[i.kind]!(still, i, glow)
    }
    const all = h.homes.map(makeCritter)
    const herds = [...new Set(all.map((c) => c.kind))].flatMap((kind) => {
      const of = all.filter((c) => c.kind === kind)
      return (kind === 'cat' ? ['cat', 'cattail'] : [kind]).map((as) => {
        const p = new Pen()
        ANIMALS[as]!(p)
        const geometry = p.done()!
        // The outline's own: the same corners, with `outward` for their normals,
        // which an instance turns the way it is turned.
        const line = new THREE.BufferGeometry()
        line.setAttribute('position', geometry.attributes.position!)
        line.setAttribute('normal', geometry.attributes.outward!)
        return { kind: as, of, geometry, line }
      })
    })
    return { h, all, herds, still: still.done(), glow: glow.done() }
  }, [l])

  useEffect(() => () => {
    built.still?.dispose()
    built.glow?.dispose()
    for (const x of built.herds) { x.geometry.dispose(); x.line.dispose() }
  }, [built])

  const meshes = useRef<(THREE.InstancedMesh | null)[]>([])
  const inks = useRef<(THREE.InstancedMesh | null)[]>([])
  const still = useRef<THREE.Mesh>(null)
  const rotor = useRef<THREE.Group>(null)
  const ufo = useRef<THREE.Group>(null)
  const placed = useRef(false)

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05)
    const clock = REDUCED ? 0 : state.clock.elapsedTime
    const dx = SHIP.pos.x - l.pos[0]
    const dz = SHIP.pos.z - l.pos[2]
    const awake = Math.hypot(dx, dz) < AWAKE + l.radius * 2
    if (rotor.current) rotor.current.rotation.z = clock * 1.4
    const lined = Math.hypot(dx, dz) < LINED
    for (const m of meshes.current) if (m) m.visible = awake
    for (const m of inks.current) if (m) m.visible = lined
    // A phone's outlines are `Ink`'s to drop, and it does.
    const edge = still.current?.children[0]
    if (edge && !PHONE) edge.visible = lined
    if (ufo.current) ufo.current.visible = awake
    if (!awake || (REDUCED && placed.current)) return
    placed.current = true
    const c = Math.cos(rot)
    const s = Math.sin(rot)
    // Where he is in the landmark's own space, if he is down among them.
    const down = SHIP.pos.y < 2.5
    const px = down ? dx * c - dz * s : 1e6
    const pz = down ? dx * s + dz * c : 1e6
    if (!REDUCED) for (const a of built.all) stepCritter(a, dt, px, pz, built.h.free)

    built.herds.forEach((herd, k) => {
      const mesh = meshes.current[k]!
      const ink = inks.current[k]
      if (ink && ink.instanceMatrix !== mesh.instanceMatrix) ink.instanceMatrix = mesh.instanceMatrix
      herd.of.forEach((a, i) => {
        _o.scale.setScalar(1)
        _o.rotation.set(0, a.yaw, 0, 'YXZ')
        _o.position.set(a.x, 0, a.z)
        if (FLIES.has(a.kind)) fly(a, i, clock)
        const wx = l.pos[0] + _o.position.x * c + _o.position.z * s
        const wz = l.pos[2] - _o.position.x * s + _o.position.z * c
        // The floor he would stand on, which on the berg rocks.
        const ground = footing(wx, wz)
        if (!FLIES.has(a.kind)) move(herd.kind, a, i, clock, px, pz)
        _o.position.set(wx, ground + _o.position.y, wz)
        _o.rotation.y += rot
        if (a.kind === 'taken' && ufo.current) {
          ufo.current.position.set(a.x, ground - l.pos[1] + 4.6 + Math.sin(clock * 1.1) * 0.12, a.z)
          ufo.current.rotation.y = clock * 0.8
        }
        _o.updateMatrix()
        mesh.setMatrixAt(i, _o.matrix)
      })
      mesh.instanceMatrix.needsUpdate = true
    })
  })

  const stands = (
    <group rotation={[0, rot, 0]}>
      <Ink>
        {built.still && <mesh ref={still} geometry={built.still} material={kit.still} />}
      </Ink>
      {built.glow && <mesh geometry={built.glow} material={kit.glow} />}
      {built.h.items.filter((i) => i.kind === 'mast').map((i) => (
        <group key="rotor" position={[i.x, i.y + MAST, i.z]} rotation={[0, i.yaw, 0]}>
          <group ref={rotor} position={[0, 0, 0.42]}><Rotor kit={kit} /></group>
        </group>
      ))}
      {built.all.some((a) => a.kind === 'taken') && <group ref={ufo}><Visitors kit={kit} /></group>}
    </group>
  )
  return (
    <>
      {l.landmark === FLOATS ? <Afloat l={l}>{stands}</Afloat> : <group position={l.pos}>{stands}</group>}
      {/* `soon`: shown to the world being made, so the first island he comes to
          has nothing left to build (`Warm.tsx`). */}
      {built.herds.map((herd, k) => {
        const material = herd.kind === 'butterfly' ? kit.wings : herd.kind === 'electricsheep' ? kit.glow : kit.live
        return (
          <group key={herd.kind}>
            <instancedMesh ref={(m) => { meshes.current[k] = m }} args={[herd.geometry, material, herd.of.length]} frustumCulled={false} userData={{ soon: true }} />
            {!NO_INK.has(herd.kind) && (
              <instancedMesh ref={(m) => { inks.current[k] = m }} args={[herd.line, kit.ink, herd.of.length]} frustumCulled={false} userData={{ soon: true }} />
            )}
          </group>
        )
      })}
    </>
  )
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
    case 'rabbit': _o.position.y = Math.abs(Math.sin(a.gone * 5)) * 0.2 * pace; _o.rotation.x = -Math.cos(a.gone * 10) * 0.15 * pace; break
    case 'sheep':
    case 'electricsheep': _o.position.y = Math.abs(Math.sin(a.gone * 6)) * 0.07 * pace; break
    case 'cow': _o.rotation.z = Math.sin(a.gone * 6) * 0.03 * pace; break
    // Sideways, which is the only way it knows.
    case 'crab': _o.rotation.y += Math.PI / 2; _o.position.y = Math.abs(Math.sin(a.gone * 22)) * 0.03; break
    // Knows where the camera is, and that he is not it: a look as he comes, and
    // back to its better side.
    case 'flamingo': _o.rotation.y = a.yaw + Math.atan2(Math.sin(face - a.yaw), Math.cos(face - a.yaw)) * a.shy * 0.9; _o.rotation.x = Math.max(idle, 0.4) * 0.06; break
    case 'seal': _o.rotation.x = -a.shy * 0.12 + idle * 0.02; break
    case 'cat': _o.scale.y = 1 + idle * 0.02; break
    // To the metronome's hundred a minute (`VOICES.keys` in `Sound.tsx`).
    case 'cattail':
      _o.position.x -= Math.sin(a.yaw) * 0.2
      _o.position.z -= Math.cos(a.yaw) * 0.2
      _o.position.y = 0.06
      _o.rotation.z = Math.sin((clock * Math.PI * 100) / 60) * 0.55
      break
    // Reading, until somebody comes.
    case 'bookworm': _o.position.y = 0.02 - a.shy * 1.05 + idle * 0.02; _o.rotation.y += idle * 0.12; break
    case 'parrot':
      _o.position.y = 0.61 + (a.shy > 0.5 ? Math.abs(Math.sin(clock * 7 + i)) * 0.07 : 0)
      _o.rotation.y = a.yaw + Math.atan2(Math.sin(face - a.yaw), Math.cos(face - a.yaw)) * a.shy
      _o.rotation.z = Math.sin(clock * 3.5 + i) * 0.16 * a.shy
      break
    // Let down when somebody is looking.
    case 'taken':
      _o.position.y = (1 - a.shy) * (2 + Math.sin(clock * 1.3) * 0.2)
      _o.rotation.y += clock * 0.5
      _o.rotation.z = (1 - a.shy) * 0.35
      break
  }
}

/** And the ones with wings, round their own bit of the island. */
function fly(a: Critter, i: number, clock: number) {
  if (a.kind === 'plane') {
    const w = clock * (0.42 + i * 0.05) + i * 1.9
    const r = 4 + i * 1.3
    _o.position.set(a.hx + Math.cos(w) * r, 2.1 + i * 0.35 + Math.sin(w * 1.7) * 0.5, a.hz + Math.sin(w) * r * 0.7)
    _o.rotation.set(-Math.cos(w * 1.7) * 0.16, Math.atan2(-Math.sin(w), Math.cos(w) * 0.7), -0.4, 'YXZ')
    return
  }
  const w = clock * 0.7 + i * 2.3
  _o.position.set(a.hx + Math.sin(w) * 0.9 + Math.sin(w * 2.7) * 0.3, 0.75 + Math.sin(w * 1.9) * 0.3, a.hz + Math.cos(w * 0.8) * 0.9)
  _o.rotation.set(-0.15, Math.atan2(Math.cos(w), -Math.sin(w * 0.8)), Math.sin(w * 3) * 0.2, 'YXZ')
}

function Rotor({ kit }: { kit: Kit }) {
  const g = useMemo(() => {
    const p = new Pen()
    p.ball('#e63946', 0.17)
    for (let k = 0; k < 3; k++) p.post('#fbfcfd', 0.14, 0.05, 1.7, 4, 0, 0, 0, { rz: (k * Math.PI * 2) / 3, s: [1, 1, 0.3] })
    return p.done()!
  }, [])
  return <Ink><mesh geometry={g} material={kit.live} /></Ink>
}

function Visitors({ kit }: { kit: Kit }) {
  const [hull, lights, beam] = useMemo(() => {
    const p = new Pen()
    p.post('#8d99a6', 0.75, 1.05, 0.16, 16, 0, -0.16, 0).post('#aeb9c4', 1.05, 0.5, 0.22, 16)
      .put(new THREE.SphereGeometry(0.46, 12, 4, 0, Math.PI * 2, 0, Math.PI / 2), '#8fe8ff', 0, 0.2, 0)
    const q = new Pen()
    for (let k = 0; k < 8; k++) q.ball(k % 2 ? '#7dffa8' : '#ffe01a', 0.07, Math.cos(k * 0.785) * 0.98, 0.02, Math.sin(k * 0.785) * 0.98, undefined, 0)
    const b = new THREE.CylinderGeometry(0.55, 1.05, 4.4, 16, 1, true).translate(0, -2.35, 0)
    return [p.done()!, q.done()!, b]
  }, [])
  return (
    <>
      <Ink><mesh geometry={hull} material={kit.live} /></Ink>
      <mesh geometry={lights} material={kit.glow} />
      <mesh geometry={beam} material={kit.beam} renderOrder={3} />
    </>
  )
}
