import * as THREE from 'three/webgpu'
import { attribute, cameraPosition, min, modelWorldMatrix, normalLocal, oneMinus, positionLocal, sin, time, uniform, vec3, vec4 } from 'three/tsl'
import { HD } from './device'
import { DIM } from './hour'
import { gleam } from './shade'

/**
 * How everything in the world that has no model is drawn: out of cones, balls and
 * boxes with a colour a face (`Pen`), in the colours of a beach, with one set of
 * materials between them (`kitOf`) and an outline that stays a line far off. The
 * islands' things (`Wildlife.tsx`), the cabin, and what is out at sea.
 */

const REDUCED = window.matchMedia('(prefers-reduced-motion: reduce)').matches
const T = time.mul(REDUCED ? 0 : 1)

// ------------------------------------------------------------------ the pen

/** Scratch, and `Wildlife.tsx`'s as well. */
export const _m = new THREE.Matrix4()
const _q = new THREE.Quaternion()
const _e = new THREE.Euler()
const _p = new THREE.Vector3()
export const _s = new THREE.Vector3()
export const _v = new THREE.Vector3()
export const _c = new THREE.Color()

export type Turn = { rx?: number; ry?: number; rz?: number; s?: [number, number, number] }

/** Collects shapes into one flat-shaded geometry with a colour a face, and in
 *  `sway` how far each vertex goes with the wind. */
export class Pen {
  private pos: number[] = []
  private col: number[] = []
  private swing: number[] = []
  private grain: number[] = []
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
    const lie = HD ? grainOf(flat, color, s, this.pos.length) : null
    for (let i = 0; i < p.count; i++) {
      if (lie) this.grain.push(...lie(p, i))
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
    if (HD) g.setAttribute('grain', new THREE.Float32BufferAttribute(this.grain, 4))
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

/**
 * High definition's: which way the grain of a thing goes and where each corner is in it,
 * and how much of a plank it is, by its colour — a brown is wood, a dull grey is a stone
 * (less than nothing), and anything else is neither. The longest side of it is along.
 */
function grainOf(g: THREE.BufferGeometry, color: string, s: [number, number, number], id: number) {
  _c.set(color).getHSL(HSL, THREE.SRGBColorSpace)
  const wood = HSL.h > 0.05 && HSL.h < 0.135 && HSL.s > 0.13 && HSL.s < 0.52 && HSL.l > 0.18 && HSL.l < 0.8
  const much = wood ? 1 : HSL.s < 0.13 && HSL.l > 0.2 && HSL.l < 0.72 ? -1 : 0
  g.computeBoundingBox()
  const size = g.boundingBox!.getSize(new THREE.Vector3()).multiply(_s.set(...s)).toArray()
  const long = size.indexOf(Math.max(...size)), b = (long + 1) % 3, c = (long + 2) % 3
  const at = (id * 0.7131) % 7
  return (p: THREE.BufferAttribute, i: number): number[] =>
    [p.getComponent(i, long) * s[long]! + at, p.getComponent(i, b) * s[b]! + at * 0.37, p.getComponent(i, c) * s[c]!, much]
}
const HSL = { h: 0, s: 0, l: 0 }

// Everything is in these: the home isle's greens gone dry, and what a beach is
// furnished with. One stronger colour an island, and it is a flower.
export const OLIVE = ['#7f8f4a', '#6b7d3f', '#95a05c', '#5c7342', '#a7a66a']
export const LEAF = ['#4e6d38', '#5d7d40', '#456236', '#6a8a48', '#54733c']
export const PALE = ['#d8c58c', '#cdb87a', '#e2d3a0', '#c4b27c', '#d6c794']
export const LINEN = '#ece2cd'
export const DRIFT = '#a8977c'
export const WOOD = '#8a6a48'
export const DARK = '#5e4733'
export const CLAY = '#b5694a'
export const BLOOM = ['#b8406f', '#c9566f', '#a8386a', '#cf7259', '#bd4a78']
export const PI = Math.PI

/** Him, as what leans feels him: where he is, and 0 while he is up in the air. */
export const PRESS = uniform(new THREE.Vector3(0, 0, 0))
/**
 * How far something `much` metres from standing up is pushed aside by him, at `at`
 * in the world: away from him, and down, as far as it is long.
 */
export const parted = (at: THREE.Node<'vec3'>, much: THREE.Node<'float'>): THREE.Node<'vec3'> => {
  const off = at.xz.sub(PRESS.xy)
  const d = off.length().max(0.05)
  const k = oneMinus(d.div(1.25)).clamp(0, 1).pow(0.8).mul(PRESS.z).mul(much)
  return vec3(off.x.div(d).mul(k), k.mul(-0.55), off.y.div(d).mul(k))
}

/** The wind, on whatever leans by `sway`: the isle's own (`Isle.tsx`). */
const blown = () => {
  const at = positionLocal.x.mul(0.3).add(positionLocal.z.mul(0.21))
  const gust = sin(T.mul(1.5).add(at)).add(sin(T.mul(3.1).add(at.mul(2.3))).mul(0.35))
  const loose = attribute<'float'>('sway', 'float')
  // Pushed in the world, and drawn in an island's own space: a vector before a
  // matrix is that matrix turned back.
  const push = parted(modelWorldMatrix.mul(vec4(positionLocal, 1)).xyz, min(loose.mul(4.4), 0.85))
  return positionLocal.add(vec3(1, 0, 0.6).mul(gust.mul(loose))).add((vec4(push, 0) as THREE.Node<'vec4'>).mul(modelWorldMatrix as never).xyz)
}

/**
 * The world's outline (`toon.ts`), but one that stops growing: the others are as
 * wide on the screen at a hundred metres as at five, and at a hundred metres a
 * flower that wide is a blot. `THIN` metres off it is as wide as it gets, and past
 * `LINED` there is none.
 */
const THIN = 26
export const LINED = 85
const line = (at: THREE.Node<'vec3'>, out: THREE.Node<'vec3'>) => {
  const ink = new THREE.MeshBasicNodeMaterial({ color: '#0a0d14', side: THREE.BackSide })
  const world = modelWorldMatrix.mul(vec4(at, 1)).xyz
  ink.positionNode = at.add(out.mul(min(cameraPosition.distance(world), THIN).mul(0.0014)))
  return ink
}

/** Grain in the wood and grit in the stone (`planed` in `flora.ts`, which is given to this
 *  file and not asked for by it: that one draws with this). */
let plane: (m: THREE.MeshStandardNodeMaterial) => void = () => {}
export const planeWith = (f: typeof plane) => { plane = f }

/** Shared by every island: one shader for what stands, one for what lives. */
const makeKit = () => {
  const basic = (o: ConstructorParameters<typeof THREE.MeshBasicNodeMaterial>[0]) => new THREE.MeshBasicNodeMaterial(o)
  const outward = () => attribute<'vec3'>('outward', 'vec3')
  const still = new THREE.MeshStandardNodeMaterial({ vertexColors: true })
  still.positionNode = blown()
  still.userData.ink = line(blown(), outward())
  // Planed, in high definition, and stood on by the shadows with everything else.
  if (HD) plane(still)
  const soft = new THREE.MeshStandardNodeMaterial({ vertexColors: true, side: THREE.DoubleSide })
  soft.positionNode = blown()
  const live = new THREE.MeshStandardNodeMaterial({ vertexColors: true })
  live.userData.ink = line(positionLocal, outward())
  if (HD) plane(live)
  const puff = basic({ transparent: true, opacity: 0.34, depthWrite: false })
  puff.colorNode = vec3(0.9, 0.9, 0.92).mul(DIM)
  return {
    still, soft, live, puff,
    ink: line(positionLocal, normalLocal),
    lamp: gleam(basic({ vertexColors: true })),
    under: basic({ vertexColors: true, transparent: true, opacity: 0.42, depthWrite: false }),
    fly: gleam(basic({ color: new THREE.Color(1.5, 1.35, 0.42) }), 1.5),
    spark: gleam(basic({ color: new THREE.Color(0.22, 1.05, 2.4) })),
  }
}
export type Kit = ReturnType<typeof makeKit>

let kit: Kit | undefined
export const kitOf = (): Kit => (kit ??= makeKit())

/** A shape and its outline's: the same corners, with `outward` for their normals,
 *  which an instance turns the way it is turned. */
export function lined(p: Pen) {
  const geometry = p.done()!
  const line = new THREE.BufferGeometry()
  line.setAttribute('position', geometry.attributes.position!)
  line.setAttribute('normal', geometry.attributes.outward!)
  return { geometry, line }
}

