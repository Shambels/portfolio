import * as THREE from 'three/webgpu'
import { attribute, cameraPosition, cameraViewMatrix, float, interleavedGradientNoise, max, mix, modelWorldMatrix, normalLocal, normalWorld, normalWorldGeometry, positionGeometry, positionLocal, positionWorld, screenCoordinate, sin, smoothstep, texture, time, uv, vec2, vec3, vec4, vertexStage } from 'three/tsl'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { fractal } from './noise'
import { TILES, bent, flat, relief } from './relief'
import { type Leaf, leafAt, onSheet } from './leaves'
import { parted, planeWith } from './pen'
import { toon } from './toon'

/**
 * What grows, in high definition: the palm library's five things under their own names, so
 * that whoever plants those (`Isle.tsx`, `Wildlife.tsx`) plants these, and what there is only
 * here — broad leaves, grass, vines (`Fine.tsx`).
 *
 * A palm is the same palm: `tools/palm.py`'s numbers and its curves, so a tree stands and
 * leans where it did. Its trunk has the corners to be carved by the bark's relief, and its
 * leaves are cut out of a sheet (`leaves.ts`).
 */

const V = THREE.Vector3
const UP = new V(0, 1, 0)
/** `h` in palm.py. */
const lot = (n: number) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s) }

/** Quads, a sheet at a time. `age` is 0 for a young leaf and 1 for a dead one. */
class Cut {
  private pos: number[] = []
  private nor: number[] = []
  private tex: number[] = []
  private old: number[] = []
  private idx: number[] = []
  /** A leaf along `spine`, `wide` either side of it, folded down by `fold` at its edges:
   *  `rows` long and four across. `heart` is what it grows round: its normals lean out from
   *  there, so a crown is lit as one round thing and not as a drawer of knives. */
  leaf(kind: Leaf, spine: (t: number) => THREE.Vector3, side: THREE.Vector3, wide: number, fold: number, rows: number, age: number, heart: THREE.Vector3 | null, across = 4) {
    const from = this.pos.length / 3
    const a = new V(), n = new V(), out = new V()
    for (let k = 0; k <= rows; k++) {
      const t = k / rows
      const p = spine(t)
      const along = spine(Math.min(t + 0.02, 1)).sub(spine(Math.max(t - 0.02, 0))).normalize()
      a.crossVectors(along, UP)
      if (a.lengthSq() < 0.02) a.copy(side)
      a.addScaledVector(side, 0.35 * Math.sign(a.dot(side) || 1)).normalize()
      n.crossVectors(a, along).normalize()
      if (n.y < 0) n.negate()
      for (let j = 0; j <= across; j++) {
        const u = j / across * 2 - 1
        const q = p.clone().addScaledVector(a, u * wide).addScaledVector(n, -fold * wide * u * u)
        this.pos.push(q.x, q.y, q.z)
        out.copy(n).addScaledVector(a, u * 0.5)
        if (heart) out.multiplyScalar(0.55).add(q.sub(heart).normalize())
        out.normalize()
        this.nor.push(out.x, out.y, out.z)
        this.tex.push(...onSheet(kind, (u + 1) / 2, t))
        this.old.push(age)
      }
    }
    const w = across + 1
    for (let k = 0; k < rows; k++) for (let j = 0; j < across; j++) {
      const i = from + k * w + j
      this.idx.push(i, i + 1, i + w, i + 1, i + w + 1, i + w)
    }
    return this
  }
  done() {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3))
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3))
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.tex, 2))
    g.setAttribute('age', new THREE.Float32BufferAttribute(this.old, 1))
    g.setIndex(this.idx)
    return g
  }
}

// ------------------------------------------------------------------ the palms

// height, lean, sway, base radius, top radius, fronds, frond length, nuts: `PALMS` in palm.py.
const PALMS = [
  [11.6, 0.29, 0.03, 0.3, 0.155, 17, 4.3, 7],
  [8.9, 0.08, 0.045, 0.27, 0.15, 15, 3.85, 5],
  [6.1, 0.33, 0.02, 0.24, 0.14, 12, 3.25, 0],
] as const

const axis = (t: number, height: number, lean: number, sway: number) =>
  new V(height * (lean * t * t - lean * 0.42 * t * t * t), height * t, height * sway * Math.sin(3.1 * t))
export const trunkAt = (v: number, t: number) => axis(t, PALMS[v]![0], PALMS[v]![1], PALMS[v]![2])
const thick = (t: number, height: number, base: number, top: number) =>
  (top + (base - top) * (1 - t) ** 1.7 + base * 0.55 * Math.exp(-t * 16)) * (1 + 0.032 * Math.sin(t * height * 3.4))
export const trunkWide = (v: number, t: number) => thick(t, PALMS[v]![0], PALMS[v]![3], PALMS[v]![4])

const ROUND = 16
/** Metres of trunk to a tile of bark, six rings to the tile. */
const BARK_TILE = 1.5
function trunk(v: number): THREE.BufferGeometry {
  const [height, lean, sway, base, top, , , nuts] = PALMS[v]!
  const rows = Math.round(height * 8)
  const pos: number[] = [], nor: number[] = [], tex: number[] = [], idx: number[] = []
  const x = new V(), y = new V()
  for (let i = 0; i <= rows; i++) {
    const t = i / rows
    const c = axis(t, height, lean, sway)
    const tan = axis(Math.min(t + 1e-3, 1), height, lean, sway).sub(axis(Math.max(t - 1e-3, 0), height, lean, sway)).normalize()
    x.crossVectors(tan, new V(1, 0, 0)).normalize()
    y.crossVectors(tan, x).normalize()
    const r = thick(t, height, base, top) * 1.06
    for (let k = 0; k <= ROUND; k++) {
      const a = (k / ROUND) * Math.PI * 2
      const n = x.clone().multiplyScalar(Math.cos(a)).addScaledVector(y, Math.sin(a))
      pos.push(c.x + n.x * r, c.y + n.y * r, c.z + n.z * r)
      nor.push(n.x, n.y, n.z)
      tex.push(k / ROUND, (t * height) / BARK_TILE)
    }
  }
  const w = ROUND + 1
  for (let i = 0; i < rows; i++) for (let k = 0; k < ROUND; k++) {
    const a = i * w + k
    idx.push(a, a + w, a + 1, a + 1, a + w, a + w + 1)
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3))
  g.setAttribute('uv', new THREE.Float32BufferAttribute(tex, 2))
  g.setIndex(idx)
  const parts = [g.toNonIndexed()]
  // The nuts, which are not bark: under -1 in `u`.
  const crown = axis(1, height, lean, sway)
  for (let k = 0; k < nuts; k++) {
    const a = (2 * Math.PI * k) / nuts + v, r = 0.26 + 0.08 * lot(v + k)
    const nut = new THREE.IcosahedronGeometry(0.14, 3).scale(1, 1.2, 1).translate(crown.x + Math.cos(a) * r, crown.y - 0.3 - 0.2 * lot(v + k * 3.3), crown.z + Math.sin(a) * r)
    const p = nut.attributes.uv as THREE.BufferAttribute
    for (let i = 0; i < p.count; i++) p.setXY(i, -2, k * 0.3)
    parts.push(nut)
  }
  return mergeGeometries(parts)!
}

/** A frond out of `root`: palm.py's arch. */
function arch(root: THREE.Vector3, az: number, el: number, long: number, droop: number) {
  const d = new V(Math.cos(el) * Math.cos(az), Math.sin(el), Math.cos(el) * Math.sin(az))
  return (t: number) => root.clone().addScaledVector(d, long * t).addScaledVector(UP, -droop * long * t * t)
}
const beside = (az: number) => new V(-Math.sin(az), 0, Math.cos(az))

function crown(v: number): THREE.BufferGeometry {
  const [height, lean, sway, , , fronds, long] = PALMS[v]!
  const c = new Cut()
  const top = axis(1, height, lean, sway)
  const tan = top.clone().sub(axis(0.985, height, lean, sway)).normalize()
  const tilt = Math.atan2(Math.hypot(tan.x, tan.z), tan.y), way = Math.atan2(tan.z, tan.x)
  const heart = top.clone().addScaledVector(UP, -0.9)
  const root = top.clone().addScaledVector(UP, -0.1)
  const many = Math.round(fronds * 1.5), seed = 3.7 + v * 5.1
  for (let k = 0; k < many; k++) {
    const age = (k + 0.5) / many
    const az = 2 * Math.PI * k * 0.618034 + seed
    let el = THREE.MathUtils.degToRad(76 - 104 * age) + 0.35 * (lot(seed + k) - 0.5)
    el -= tilt * 0.55 * Math.cos(az - way)
    const ln = long * (0.72 + 0.42 * age) * (0.9 + 0.2 * lot(seed + k * 2.3))
    let droop = 0.5 + 0.5 * age
    // As in palm.py: none into the sand.
    const drop = (droop - Math.sin(el)) * ln, room = root.y - 0.62
    if (drop > room && room > 0) { droop *= room / drop; if (el < 0) el *= room / drop }
    c.leaf('palm', arch(root, az, el, ln, droop), beside(az), ln * 0.21, 0.34 + 0.35 * age, 11, age * 0.42, heart)
  }
  // The dead ones, brown, hanging down the trunk under it.
  for (let k = 0; k < 4 + v; k++) {
    const az = k * 2.1 + seed
    c.leaf('palm', arch(root.clone().addScaledVector(UP, -0.25), az, -0.75 - lot(k + seed) * 0.3, long * 0.62, 0.38), beside(az), long * 0.1, 0.5, 7, 0.9 + lot(k) * 0.1, heart, 2)
  }
  return c.done()
}

function fern(): THREE.BufferGeometry {
  const c = new Cut(), root = new V(0, 0.1, 0), heart = new V(0, -0.25, 0)
  for (let k = 0; k < 15; k++) {
    const az = k * 2.39996, young = k / 15
    const el = THREE.MathUtils.degToRad(34 + 40 * young) + (lot(k * 1.9) - 0.5) * 0.25
    c.leaf('fern', arch(root, az, el, 1.5 - 0.45 * young + 0.3 * lot(k * 3.1), 0.62), beside(az), 0.31, 0.3, 8, 0.32 * (1 - young), heart, 2)
  }
  return c.done()
}

/** Splayed leaves on stalks, as wide as a hand is long. Only here. */
export function monstera(): THREE.BufferGeometry {
  const c = new Cut(), heart = new V(0, -0.2, 0)
  for (let k = 0; k < 11; k++) {
    const az = k * 2.39996, r = 0.12 + 0.05 * k, high = 1.15 - 0.075 * k
    const root = new V(Math.cos(az) * r * 0.9, high * 0.72, Math.sin(az) * r * 0.9)
    c.leaf('monstera', arch(root, az, 0.5 - k * 0.03, 0.78 + 0.18 * lot(k), 0.62), beside(az), 0.36, 0.22, 7, 0.1 + 0.2 * lot(k * 7), heart)
    const foot = new V(0, 0, 0), head = root.clone().addScaledVector(new V(Math.cos(az), 0.4, Math.sin(az)), 0.12)
    c.leaf('grass', (t) => foot.clone().lerp(head, t).addScaledVector(UP, 0.1 * Math.sin(t * 3)), beside(az), 0.016, 0, 2, 0.3, heart, 1)
  }
  return c.done()
}
/** And taller ones, torn. */
export function banana(): THREE.BufferGeometry {
  const c = new Cut(), heart = new V(0, 0.6, 0)
  for (let k = 0; k < 10; k++) {
    const az = k * 2.39996 + 0.4, young = k / 10
    c.leaf('broad', arch(new V(Math.cos(az) * 0.06, 0.5 + 0.5 * young, Math.sin(az) * 0.06), az, 0.75 + 0.55 * young, 1.75 - 0.4 * young, 0.55 - 0.2 * young), beside(az), 0.33, 0.28, 9, 0.35 * (1 - young), heart)
  }
  for (let k = 0; k < 5; k++) c.leaf('broad', (t) => new V(Math.cos(k * 1.26) * 0.09 * (1.2 - t), t * 1.05, Math.sin(k * 1.26) * 0.09 * (1.2 - t)), beside(k * 1.26), 0.1, 0, 2, 0.55, heart, 1)
  return c.done()
}
/** Three cards of it, crossed. */
export function tuft(): THREE.BufferGeometry {
  const c = new Cut()
  for (let k = 0; k < 3; k++) {
    const az = k * 1.047 + 0.3, lean = 0.12 + 0.05 * k
    c.leaf('grass', (t) => new V(Math.cos(az) * lean * t * t, t * 0.62 - 0.03, Math.sin(az) * lean * t * t), beside(az), 0.3, 0, 2, 0.1 + 0.1 * k, new V(0, -1.2, 0), 1)
  }
  return c.done()
}
/** A vine down `path`, which is given a place and the way out from the rock there. Loose at
 *  its edges, so it is never flat on a wall. */
export function vines(paths: { at: THREE.Vector3; out: THREE.Vector3 }[][], wide: number): THREE.BufferGeometry {
  const c = new Cut()
  for (const path of paths) {
    const n = path.length - 1
    const at = (t: number) => { const f = Math.min(t, 0.9999) * n, i = Math.floor(f); return path[i]!.at.clone().lerp(path[i + 1]!.at, f - i) }
    const mid = path[Math.floor(n / 2)]!
    c.leaf('vine', at, new V(-mid.out.z, 0, mid.out.x).normalize(), wide * (0.75 + 0.5 * lot(mid.at.x * 3 + mid.at.z)), -0.12, n, 0.32 * lot(mid.at.x * 1.7) ** 2, mid.at.clone().addScaledVector(mid.out, -2.5), 2)
  }
  return c.done()
}

/** A rock, with enough corners to be carved, flat side down as `boulder` in palm.py is. */
export function boulder(fine = 9, tall = 0.78, seed = 6.3): THREE.BufferGeometry {
  const g = new THREE.IcosahedronGeometry(1, fine)
  const p = g.attributes.position as THREE.BufferAttribute
  const v = new V()
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i)
    // Cut by planes: a rock is what is left between them.
    let r = 1
    for (let k = 0; k < 13; k++) {
      const a = k * 2.39996 + seed, y = 1 - (2 * (k + 0.5)) / 13, s = Math.sqrt(1 - y * y)
      const d = v.x * Math.cos(a) * s + v.y * y + v.z * Math.sin(a) * s
      if (d > 0.2) r = Math.min(r, (0.7 + 0.24 * lot(seed + k)) / d)
    }
    v.multiplyScalar(r)
    v.y = Math.max(v.y, -0.42)
    p.setXYZ(i, v.x * 1.35, (v.y + 0.42) * tall * (tall > 1 ? 1 - 0.1 * v.y : 1), v.z * 1.15)
  }
  g.deleteAttribute('uv')
  g.computeVertexNormals()
  // An icosahedron's faces share no corners, and one that is carved would come apart: every
  // corner in one place goes out the same way.
  const n = g.attributes.normal as THREE.BufferAttribute
  const sum = new Map<string, THREE.Vector3>()
  const key = (i: number) => `${Math.round(p.getX(i) * 500)},${Math.round(p.getY(i) * 500)},${Math.round(p.getZ(i) * 500)}`
  for (let i = 0; i < n.count; i++) { const at = sum.get(key(i)); if (at) at.add(v.fromBufferAttribute(n, i)); else sum.set(key(i), new V().fromBufferAttribute(n, i)) }
  for (let i = 0; i < n.count; i++) { v.copy(sum.get(key(i))!).normalize(); n.setXYZ(i, v.x, v.y, v.z) }
  return g
}

let parts: Map<string, THREE.BufferGeometry> | undefined
/** The palm library's names, grown here. */
export const fineLibrary = () => (parts ??= new Map([
  ...PALMS.flatMap((_, v): [string, THREE.BufferGeometry][] => [[`bark_palm${v}`, trunk(v)], [`frond_palm${v}`, crown(v)]]),
  ['bush_fern', fern()], ['rock_boulder', boulder()],
]))

// ------------------------------------------------------------------ the looks

const T = time.mul(window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 1)
type Vec3 = THREE.Node<'vec3'>
type Float = THREE.Node<'float'>

/** The isle's rock, carved: what the cliffs, the boulders and the outcrops are made of. `p`
 *  is where it is before it was carved and `n` which way it faced; `wet` how near water. */
export function stone(p: Vec3, n: Vec3, deep: Float | number, wet: Float, low: Vec3, high: Vec3, moss: Vec3, mossy: Float | number = 1, size = 7): { colour: Vec3; n: Vec3; hollow: Float } {
  const big = relief(TILES.rock, p, n, size), small = relief(TILES.rock, p.add(vec3(1.7, 0.4, 2.9)), n, 1.7)
  const face = bent(bent(n, big.g, deep), small.g, 0.085)
  const beds = fractal(vec3(p.x.mul(0.12), p.y.mul(0.9), p.z.mul(0.12)), 2)
  let c: Vec3 = mix(low, high, big.h.mul(0.7).add(small.h.mul(0.5)).sub(0.15).clamp(0, 1))
  c = mix(c, vec3(0.34, 0.26, 0.24), smoothstep(0.05, 0.4, beds).mul(0.45))
  // Lichen, on what is dry and has stood a while.
  c = mix(c, vec3(0.42, 0.44, 0.3), smoothstep(0.2, 0.34, fractal(p.mul(1.15), 2)).mul(0.5))
  const hollow = big.dark.mul(0.8).max(small.dark.mul(0.6))
  c = c.mul(hollow.oneMinus().mul(0.78).add(0.22))
  // Moss where it is flat enough to hold it, and in the cracks of what is not.
  const cushion = relief(TILES.moss, p, n, 0.9)
  const holds = smoothstep(0.42, 0.62, face.y.add(fractal(p.mul(0.5), 2).mul(0.7)).add(big.dark.mul(0.22))).mul(mossy).mul(wet.oneMinus())
  c = mix(c, moss.mul(cushion.h.mul(1.1).add(0.35)), holds)
  c = c.mul(wet.mul(-0.5).add(1))
  return { colour: c, n: bent(face, cushion.g, holds.mul(0.05)) as Vec3, hollow }
}

/** Which way it faces in the world, whatever side of it is seen: a leaf is lit as the crown it
 *  is in. */
const outward = () => vertexStage(modelWorldMatrix.mul(vec4(normalLocal, 0)).xyz) as unknown as Vec3

export function fineFoliage(sway: (from: number, much: number) => Vec3, C: { ROCK: Vec3; CRAG: Vec3; BARK: Vec3; BARK_DARK: Vec3; FROND: Vec3; FROND_LIT: Vec3; SHRUB: Vec3; JUNGLE: Vec3 }) {
  const far = positionWorld.distance(cameraPosition)
  // What the sun puts through a leaf, when it is seen from behind.
  const leaf = (dark: Vec3, bright: Vec3) => {
    const m = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide })
    const s = leafAt(uv() as unknown as THREE.Node<'vec2'>, far)
    const age = attribute<'float'>('age', 'float')
    const tone = fractal(positionWorld.mul(0.33), 1).mul(0.35).add(1)
    const old = smoothstep(0.55, 0.85, age), gold = smoothstep(0.2, 0.5, age).mul(0.3)
    const body = mix(mix(dark, vec3(0.3, 0.32, 0.1), gold), vec3(0.3, 0.19, 0.1), old)
    const sun = mix(mix(bright, vec3(0.7, 0.7, 0.2), gold), vec3(0.62, 0.42, 0.22), old)
    const l = s.light.mul(tone)
    // And none of it on the end of his nose: it goes, a grain at a time, as the camera does
    // through it.
    m.maskNode = s.there.and(far.greaterThan(interleavedGradientNoise(screenCoordinate.xy).mul(1.1).add(0.75)))
    m.colorNode = toon(body.mul(l) as Vec3, { sunlit: sun.mul(l) as Vec3, n: outward().normalize() as Vec3, soft: 0.2, glance: 0 })
    return m
  }
  const frond = leaf(C.FROND, C.FROND_LIT)
  frond.positionNode = sway(1, 0.0022)
  const bush = leaf(C.SHRUB, C.FROND_LIT.mul(0.78) as Vec3)
  bush.positionNode = sway(0.2, 0.05).add(parted(positionLocal, positionGeometry.y.sub(0.1).clamp(0, 0.7)))
  const grass = leaf(vec3(0.13, 0.35, 0.1), vec3(0.34, 0.66, 0.18))
  grass.positionNode = sway(0, 0.11).add(parted(positionLocal, positionGeometry.y.clamp(0, 0.6)))
  const vine = leaf(vec3(0.06, 0.24, 0.09), vec3(0.2, 0.52, 0.15))
  vine.positionNode = positionLocal.add(vec3(1, 0, 0.6).mul(sin(T.mul(1.1).add(positionLocal.y.mul(0.8)).add(positionLocal.x)).mul(0.025)))

  // The bark, carved: rings, and the splits between them. Green up the wet side of it.
  const at = uv() as unknown as THREE.Node<'vec2'>
  const nut = smoothstep(-0.9, -1.1, at.x)
  const deep = float(1).sub(texture(TILES.bark, at).level(float(1)).r).mul(0.06).mul(nut.oneMinus())
  const bark = new THREE.MeshBasicNodeMaterial()
  bark.positionNode = sway(1, 0.0022).sub(normalLocal.mul(deep))
  const b = flat(TILES.bark, at)
  const n = normalWorld as unknown as Vec3
  // Round it and up it, near enough: a trunk is upright.
  const round = vec3(n.z, 0, n.x.negate())
  const face = n.sub(round.mul(b.g.x.mul(0.05))).sub(vec3(0, 1, 0).mul(b.g.y.mul(0.045))).normalize() as unknown as Vec3
  const fibre = fractal(vec3(at.x.mul(46), at.y.mul(3.1), 1.7), 2)
  let wood: Vec3 = mix(C.BARK_DARK.mul(1.35), C.BARK.mul(1.3), b.h.mul(1.25).sub(0.1).clamp(0, 1)).mul(fibre.mul(0.5).add(1)).mul(b.dark.mul(-0.7).add(1)) as unknown as Vec3
  const damp = smoothstep(0.05, 0.4, fractal(positionWorld.mul(0.8), 2).add(n.z.mul(-0.22)).sub(positionGeometry.y.mul(0.045))).mul(smoothstep(0.1, 0.5, positionGeometry.y))
  const cushion = relief(TILES.moss, positionWorld as unknown as Vec3, n, 0.6)
  wood = mix(wood, C.JUNGLE.mul(cushion.h.mul(1.3).add(0.3)), damp.mul(0.8))
  bark.colorNode = toon(mix(wood, vec3(0.3, 0.3, 0.12), nut), { n: face, soft: 0.12 })

  const rock = new THREE.MeshBasicNodeMaterial()
  const p0 = vertexStage(positionLocal) as unknown as Vec3, n0 = vertexStage(normalLocal.normalize()) as unknown as Vec3
  rock.positionNode = positionLocal.sub(normalLocal.normalize().mul(relief(TILES.rock, positionLocal as unknown as Vec3, normalLocal.normalize() as unknown as Vec3, 3.4, 1).h.oneMinus()).mul(0.3))
  const wet = smoothstep(0.75, 0.15, positionWorld.y.add(fractal(positionWorld.mul(1.3), 1).mul(0.3)))
  const s = stone(p0, n0.normalize() as Vec3, 0.3, wet, C.ROCK.mul(1.25) as Vec3, vec3(0.35, 0.32, 0.37) as unknown as Vec3, C.JUNGLE, 1, 3.4)
  rock.colorNode = toon(s.colour, { n: s.n, soft: 0.13, glance: 0.2 })
  return { bark, frond, bush, rock, grass, vine }
}

planeWith((m) => {
  const c = planed(attribute<'vec3'>('color', 'vec3'))
  m.vertexColors = false
  m.colorNode = c.colour
  m.normalNode = cameraViewMatrix.mul(vec4(c.n, 0)).xyz.normalize() as unknown as Vec3
})
/** Wood grain on whatever is drawn with the pen (`pen.ts`): `grain` is where a corner is in
 *  the plank it is of, metres along it and across, and how much of a plank that is. */
export function planed(colour: Vec3): { colour: Vec3; n: Vec3 } {
  const g = attribute<'vec4'>('grain', 'vec4')
  const much = max(g.w, 0), stony = max(g.w.negate(), 0)
  const w = flat(TILES.wood, vec2(g.x.div(1.6), g.y.div(0.55).add(g.z.div(0.37))))
  const n = normalWorldGeometry as unknown as Vec3
  const c = colour.mul(mix(float(1), w.h.mul(0.95).add(0.42).mul(w.dark.mul(-0.5).add(1.08)), much))
  const r = relief(TILES.rock, positionWorld as unknown as Vec3, n, 1.4)
  const stoned = c.mul(mix(float(1), r.h.mul(0.8).add(0.55).mul(r.dark.mul(-0.6).add(1)), stony))
  const edge = bent(n, r.g, stony.mul(0.05))
  // Across the grain is up on a wall and level on a floor: whichever there is more of.
  const over = mix(vec3(0, 1, 0), vec3(1, 0, 0), smoothstep(0.5, 0.8, n.y.abs()))
  return { colour: stoned as unknown as Vec3, n: bent(edge, over.mul(w.g.y) as unknown as Vec3, much.mul(0.004)) }
}
