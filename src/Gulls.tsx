import { useMemo } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three/webgpu'
import { Fn, attribute, cameraPosition, cos, float, fract, min, mix, normalLocal, positionGeometry, positionWorld, sin, smoothstep, transformNormalToView, varying, vec3 } from 'three/tsl'
import { PHONE, STAGE } from './device'
import { HITS, ISLES, LANDMARKS, footing, isleShore, shoreOf } from './world'
import { SHIP } from './Ship'
import { swell } from './Scenery'
import { ZOOMED } from './toon'
import { bird, makeFlock, stepFlock, type Bird, type Flock } from './alive'

/**
 * The gulls: herring gulls, grown up but for one in seven. The first thing alive that anybody
 * sees, so they are drawn as birds and not as signs for them. What they do is `alive.ts`.
 *
 * One bird, built here and bent in the shader, because it has two shapes and not one with its
 * wings moved. Standing: chest up, neck up, the wings two long shells down its sides with the
 * black tips crossed over the tail. Flying: level, neck in, feet under the tail, the wings open
 * from the shoulder and bent at the wrist, the hand following the arm. `air` goes from one to
 * the other.
 */

const REDUCED = window.matchMedia('(prefers-reduced-motion: reduce)').matches

/** Past this a gull is a pixel or two, and is not drawn; and past that it has no outline. */
const SEEN = 90
const LINED = 45
const PER = 7
/** Larger than a gull, or at twelve metres it is a fleck on the sand. */
const GULL = 1.6

// ------------------------------------------------------------------- where

/** A spot on the isle's beach, `turn` radians round from where he starts. */
function beach(turn: number, u: number): [number, number] {
  const i = ISLES[0]!
  const theta = Math.atan2(-i.pos[1], -i.pos[0]) + turn
  const r = isleShore(i, theta) * u
  return [i.pos[0] + Math.cos(theta) * r, i.pos[1] + Math.sin(theta) * r]
}

/** And one on a project island, on the side he comes from. */
function onIsland(shape: string, turn: number, u: number): [number, number] | null {
  const l = LANDMARKS.find((x) => x.landmark === shape)
  if (!l) return null
  const theta = Math.atan2(-l.pos[2], -l.pos[0]) + turn
  const r = shoreOf(l) * u
  return [l.pos[0] + Math.cos(theta) * r, l.pos[2] + Math.sin(theta) * r]
}

function flocks(): Flock[] {
  const at = [
    beach(0.6, 0.86), beach(-0.55, 0.88),
    onIsland('mine', 0.5, 0.95), onIsland('tablo', 0.8, 0.8), onIsland('board', -0.9, 0.75),
    onIsland('easel', 0.9, 0.75), onIsland('keys', -0.8, 0.85),
  ]
  return at.flatMap((p) => (p ? [makeFlock(p[0], p[1])] : []))
}

/** And a few that are always up, wheeling over the isle. */
function wheeling(): Flock {
  const [x, z] = ISLES[0]!.pos
  return { ...makeFlock(x, z), up: 1, flying: true }
}

// ------------------------------------------------------------------- shape

type V = [number, number, number]
/** What a part of it goes with: how much the neck, a leg, the open wing, the shut one. */
type Goes = [number, number, number, number]

const WHITE = '#f7f7f2', BELLY = '#e9ecee', MANTLE = '#8c99a8', LIGHTER = '#9ba7b4'
const BLACK = '#23262d', YELLOW = '#f2b21f', RED = '#d23c24', LEG = '#e9a07e', UNDER = '#dfe5ea', EYE = '#14161b'

const at = (table: number[][], x: number, k: number) => {
  let i = 1
  while (i < table.length - 1 && table[i]![0]! < x) i++
  const [a, b] = [table[i - 1]!, table[i]!]
  const t = Math.min(1, Math.max(0, (x - a[0]!) / (b[0]! - a[0]!)))
  return a[k]! + (b[k]! - a[k]!) * t
}

/** Closed skins, each smooth over itself, with a colour a corner or a colour a face. */
class Skin {
  pos: number[] = []
  nor: number[] = []
  /** And, last, how far across its wing a corner is, for the feathers. */
  col: number[] = []
  goes: number[] = []
  /** `rows` of points, every row a loop, closed at both ends. */
  add(rows: V[][], goes: (p: V) => Goes, paint: { corner: (p: V) => string } | { face: (row: number, k: number) => string }, across?: number[]) {
    const n = rows[0]!.length
    const tris: [V, V, V, string | null][] = []
    const far = new Map<string, number>()
    if (across) for (const row of rows) row.forEach((p, k) => far.set(p.map((x) => x.toFixed(4)).join(), across[k]!))
    const face = 'face' in paint ? paint.face : () => null
    for (let r = 1; r < rows.length; r++) for (let k = 0; k < n; k++) {
      const a = rows[r - 1]![k]!, b = rows[r - 1]![(k + 1) % n]!, c = rows[r]![(k + 1) % n]!, d = rows[r]![k]!
      tris.push([a, b, c, face(r - 1, k)], [a, c, d, face(r - 1, k)])
    }
    for (const [r, turn] of [[0, 1], [rows.length - 1, 0]] as const) for (let k = 1; k < n - 1; k++) {
      const [a, b, c] = [rows[r]![0]!, rows[r]![k]!, rows[r]![k + 1]!]
      tris.push(turn ? [a, c, b, face(Math.max(r - 1, 0), k)] : [a, b, c, face(Math.max(r - 1, 0), k)])
    }
    // Whichever way round it was given, the outside of it is outside.
    const [e, f, g, q, w] = [0, 1, 2, 3, 4].map(() => new THREE.Vector3()) as [THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3]
    let vol = 0
    for (const [a, b, c] of tris) vol += e.set(...a).dot(f.set(...b).cross(g.set(...c)))
    const sum = new Map<string, THREE.Vector3>()
    const key = (p: V) => p.map((x) => x.toFixed(4)).join()
    const live = tris.map(([a, b, c, hex]) => (vol < 0 ? [a, c, b, hex] : [a, b, c, hex]) as (typeof tris)[number])
      .filter(([a, b, c]) => {
        e.set(...a); f.set(...b).sub(e); g.set(...c).sub(e)
        const area = q.crossVectors(f, g).length()
        if (area < 1e-9) return false
        for (const p of [a, b, c]) sum.set(key(p), (sum.get(key(p)) ?? new THREE.Vector3()).add(q))
        return true
      })
    const c0 = new THREE.Color()
    for (const [a, b, c, hex] of live) for (const p of [a, b, c]) {
      this.pos.push(...p)
      this.nor.push(...w.copy(sum.get(key(p))!).normalize().toArray())
      c0.set(hex ?? (paint as { corner: (p: V) => string }).corner(p))
      this.col.push(c0.r, c0.g, c0.b, far.get(key(p)) ?? 0)
      this.goes.push(...goes(p))
    }
  }
}

const smooth = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t) }
const loop = (n: number, z: number, y: number, rx: number, ry: number, x = 0): V[] =>
  Array.from({ length: n }, (_, k) => { const a = (k / n) * Math.PI * 2; return [x + Math.sin(a) * rx, y + Math.cos(a) * ry, z] })

/** Nose to rump, level: how far along, how high, how wide and how deep. */
const BODY = [
  [-0.215, 0.216, 0.026, 0.012], [-0.18, 0.213, 0.042, 0.03], [-0.13, 0.208, 0.058, 0.05], [-0.07, 0.203, 0.074, 0.068],
  [-0.01, 0.2, 0.081, 0.077], [0.045, 0.204, 0.076, 0.074], [0.085, 0.213, 0.062, 0.062], [0.115, 0.223, 0.05, 0.051],
  [0.14, 0.232, 0.044, 0.046], [0.165, 0.238, 0.0445, 0.0475], [0.19, 0.241, 0.043, 0.046], [0.212, 0.239, 0.035, 0.037], [0.228, 0.236, 0.022, 0.023],
]
/** The wing open: how far out, its front edge and its back one. The wrist is the front-most. */
const WING = [
  [0.05, 0.075, -0.07], [0.12, 0.092, -0.07], [0.2, 0.118, -0.052], [0.27, 0.13, -0.042], [0.34, 0.114, -0.05],
  [0.42, 0.074, -0.075], [0.5, 0.022, -0.105], [0.58, -0.045, -0.135], [0.64, -0.105, -0.152], [0.665, -0.142, -0.156],
]
const SHOULDER = 0.05
const WRIST = 0.27

function gullShape() {
  const s = new Skin()
  const N = PHONE ? 8 : 14
  const neck = (p: V): Goes => [smooth(0.05, 0.15, p[2]), 0, 0, 0]

  // The body, with a row between every two of the table's.
  const rows: V[][] = []
  BODY.forEach((r, i) => {
    rows.push(loop(N, r[0]!, r[1]!, r[2]!, r[3]!))
    const q = BODY[i + 1]
    if (q && !PHONE) rows.push(loop(N, (r[0]! + q[0]!) / 2, (r[1]! + q[1]!) / 2, ((r[2]! + q[2]!) / 2) * 1.015, ((r[3]! + q[3]!) / 2) * 1.015))
  })
  s.add(rows, neck, { corner: ([, y, z]) => (z > -0.13 && z < 0.07 && y > 0.235 ? MANTLE : y < 0.17 ? BELLY : WHITE) })

  // The tail: a fan of feathers, shut at the root.
  const F = PHONE ? 4 : 6
  const fan: V[][] = []
  for (let k = 0; k <= F * 2; k++) {
    const u = (k / (F * 2)) * 2 - 1
    const end = -0.325 + u * u * 0.018 + (k % 2 ? 0 : 0.01)
    const y = 0.218 - u * u * 0.006
    fan.push([[u * 0.024, y + 0.006, -0.16], [u * 0.058, y + 0.004, -0.27], [u * 0.068, y, end], [u * 0.058, y - 0.004, -0.27], [u * 0.024, y - 0.008, -0.16]])
  }
  s.add(fan, () => [0, 0, 0, 0], { face: (r, k) => (k < 2 && r % 2 ? '#e6eaec' : WHITE) })

  // The bill: deep, hooked at the tip, with the red spot a chick pecks at.
  const bill = [[0.22, 0.234, 0.0135, 0.0145], [0.248, 0.2325, 0.0085, 0.0105], [0.27, 0.231, 0.0072, 0.0098], [0.285, 0.229, 0.006, 0.0098], [0.297, 0.225, 0.0035, 0.0068], [0.301, 0.219, 0.0012, 0.0025]]
  s.add(bill.map(([z, y, rx, ry]) => loop(6, z!, y!, rx!, ry!)), () => [1, 0, 0, 0],
    { face: (r, k) => (r === 2 && (k === 2 || k === 3) ? RED : YELLOW) })
  for (const e of [-1, 1]) {
    // An eye, and the ring round it.
    for (const [r, x, hex] of [[0.0105, 0.0335, YELLOW], [0.0085, 0.0365, EYE]] as const) {
      s.add([-1, -0.6, 0, 0.6, 1].map((t) => loop(6, 0.2 + t * r, 0.25, r * 0.7 * Math.sqrt(1.001 - t * t), r * Math.sqrt(1.001 - t * t), x * e)), () => [1, 0, 0, 0], { face: () => hex })
    }
    // A leg, and the web between its three toes.
    s.add([[0.152, 0.015], [0.122, 0.0065], [0.062, 0.0052], [0.055, 0.007], [0.046, 0.0048], [0.006, 0.0052]].map(([y, r]) =>
      loop(5, 0, 0, r!, r!).map(([x, z]) => [x + 0.032 * e, y!, z - 0.012] as V)), () => [0, 1, 0, 0], { face: (r) => (r ? LEG : BELLY) })
    const toes: V[] = [[0, 0, -0.02], [-0.026, 0, 0.034], [-0.011, 0, 0.03], [0, 0, 0.045], [0.011, 0, 0.03], [0.026, 0, 0.034]]
    s.add([toes.map(([x, , z]) => [x * 0.6 + 0.032 * e, 0.011, z * 0.55 - 0.012] as V), toes.map(([x, , z]) => [x + 0.032 * e, 0.001, z - 0.012] as V)], () => [0, 1, 0, 0], { face: () => LEG })

    // The wing open. Two stations a feather, out to its tip and back in to the next one's.
    const FEATHERS = PHONE ? 9 : 18
    const upper = PHONE ? [0, 0.3, 0.86, 1] : [0, 0.1, 0.3, 0.6, 0.86, 1]
    const hump = [[0, 0], [0.1, 0.0125], [0.3, 0.017], [0.6, 0.012], [0.86, 0.004], [1, 0]]
    const lower = PHONE ? [0.6] : [0.75, 0.25]
    const chord = [...upper, ...lower]
    const spans: number[] = []
    for (let k = 0; k < FEATHERS; k++) { const w = 0.615 / FEATHERS; spans.push(0.05 + k * w, 0.05 + (k + 0.9) * w) }
    s.add(spans.map((x, i) => {
      const out = smooth(0.2, 0.6, x)
      const front = at(WING, x, 1), back = at(WING, x, 2) + (i % 2 ? -1 : 1) * (0.004 + out * 0.008)
      const thick = 1 - 0.75 * out
      return chord.map((v, j): V => [x * e, 0.222 + (j < upper.length ? at(hump, v, 1) * thick : -0.0035 * thick + (v === 0.25 ? -0.003 : 0)), front + (back - front) * v])
    }), () => [0, 0, 1, 0], {
      face: (r, k) => {
        const x = spans[r]!, feather = r >> 1
        const top = k < upper.length - 1
        const v = top ? (upper[k]! + upper[k + 1]!) / 2 : 0.5
        const hem = top ? k === upper.length - 2 : k === upper.length - 1
        // Black from the wrist's far side on, further in along the front, with two white spots.
        const black = x > 0.545 - (1 - v) * 0.05 + (top ? 0 : 0.03)
        if (black) return (feather === FEATHERS - 1 && hem) || (feather === FEATHERS - 2 && v > 0.4 && !hem && top) ? WHITE : BLACK
        if (hem) return WHITE
        if (!top) return UNDER
        if (k === 0) return LIGHTER
        return MANTLE
      },
    }, chord)

    // And shut: a shell down the side of it, a hair clear, whose end goes on past the tail.
    const M = PHONE ? 5 : 8
    const ends = [[-0.36, 0.05], [-0.33, 0.35], [-0.29, 0.6], [-0.24, 0.75], [-0.17, 0.95], [-0.1, 1], [-0.03, 1], [0.035, 0.9], [0.075, 0.6], [0.092, 0.15]]
    s.add(ends.map(([z, open]) => {
      const zz = Math.max(z!, -0.13)
      const past = Math.max(0, -0.13 - z!) / 0.23
      const y = at(BODY, zz, 1) + past * 0.012, rx = at(BODY, zz, 2) * (1 - past * 0.72), ry = at(BODY, zz, 3) * (1 - past * 0.55)
      const line = (o: number): V[] => Array.from({ length: M }, (_, k) => {
        const a = 0.86 + ((k / (M - 1)) * 2 - 1) * (0.8 * open!) + 0.1
        const swell = Math.sin((k / (M - 1)) * Math.PI)
        return [Math.sin(a) * (rx + o * (0.35 + swell)) * e, y + Math.cos(a) * (ry + o * (0.35 + swell)), z!]
      })
      return [...line(0.014), ...line(-0.012).reverse()]
    }), () => [0, 0, 0, 1], {
      face: (r, k) => {
        if (r < 3) return r === 1 && k % 3 === 1 ? WHITE : BLACK
        if (r === 3) return WHITE
        if (k === M - 2) return LIGHTER
        return MANTLE
      },
    }, [...Array.from({ length: M }, (_, k) => k / (M - 1)), ...Array.from({ length: M }, () => 0)])
  }
  const g = new THREE.InstancedBufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(s.pos, 3))
  g.setAttribute('normal', new THREE.Float32BufferAttribute(s.nor, 3))
  g.setAttribute('color', new THREE.Float32BufferAttribute(s.col, 4))
  g.setAttribute('goes', new THREE.Float32BufferAttribute(s.goes, 4))
  return g
}

// ------------------------------------------------------------------ bending

type F = THREE.Node<'float'>
type V3 = THREE.Node<'vec3'>

/**
 * A point of it, or with `way` a direction, where it goes: `pose` is how far off the ground it
 * is, the arm's angle and the hand's, and which way it is looking; `place` is where it is and
 * the way it faces; `kind` its bank, its size and how young it is.
 */
const bend = (p: V3, way: boolean): V3 => {
  const goes = attribute<'vec4'>('goes', 'vec4'), pose = attribute<'vec4'>('pose', 'vec4')
  const place = attribute<'vec4'>('place', 'vec4'), kind = attribute<'vec3'>('kind', 'vec3')
  const g = positionGeometry
  const air = pose.x
  const down = float(1).sub(smoothstep(0, 0.8, air))
  const open = smoothstep(0.02, 0.4, air)
  const turn = (a: F, u: F, v: F): [F, F] => { const c = cos(a), n = sin(a); return [u.mul(c).sub(v.mul(n)), u.mul(n).add(v.mul(c))] }
  const keep = (much: F, a: V3, b: V3) => mix(a, b, much) as V3

  // The open wing: the arm turns at the shoulder, the hand at the wrist.
  const e = g.x.sign()
  const d = g.x.abs().sub(SHOULDER)
  const arm = d.min(WRIST - SHOULDER), hand = d.sub(WRIST - SHOULDER).max(0)
  const wing = (() => {
    if (way) {
      const [x, y] = turn(mix(pose.y, pose.z, smoothstep(WRIST - 0.05, WRIST + 0.05, g.x.abs())), p.x.mul(e), p.y)
      return vec3(x.mul(e), y, p.z)
    }
    const x = arm.mul(cos(pose.y)).add(hand.mul(cos(pose.z))), y = arm.mul(sin(pose.y)).add(hand.mul(sin(pose.z)))
    return vec3(x.mul(open).add(SHOULDER).mul(e), p.y.sub(0.21).add(y).mul(open).add(0.21), mix(float(0.02), p.z, open))
  })()
  // The shut one goes into the body as that opens.
  const shut = way ? p : vec3(p.x.mul(float(1).sub(open.mul(0.5))), mix(p.y, float(0.2), open.mul(0.6)), mix(p.z, float(-0.02), open.mul(0.75)))
  // The feet go back under the tail.
  const [ly, lz] = turn(air.mul(1.5), way ? p.y : p.y.sub(0.15), way ? p.z : p.z.add(0.012))
  const leg = way ? vec3(p.x, ly, lz) : vec3(p.x.mul(mix(float(1), 0.6, air)), ly.add(0.15).add(air.mul(0.05)), lz.sub(0.012))

  let q = keep(goes.w, keep(goes.z, p, wing), shut)
  // Chest up, standing and going up; the head stays level, and over its feet.
  const up = down.mul(0.27).add(air.mul(float(1).sub(air)).mul(1.5)).mul(float(1).sub(goes.x))
  const [qz, qy] = turn(up, way ? q.z : q.z, way ? q.y : q.y.sub(0.19))
  q = way ? vec3(q.x, qy, qz) : vec3(q.x, qy.add(0.19).add(goes.x.mul(down).mul(0.082)), qz.sub(goes.x.mul(down).mul(0.048)))
  const nz = way ? 0 : 0.11
  const [hx, hz] = turn(pose.w.mul(goes.x).mul(down), q.x, q.z.sub(nz))
  q = keep(goes.y, vec3(hx, q.y, hz.add(nz)), leg)

  const [bx, by] = turn(kind.x, q.x, way ? q.y : q.y.sub(0.2))
  const size = way ? float(1) : kind.y
  const out = vec3(bx, way ? by : by.add(0.2), q.z).mul(size)
  // Facing `yaw`: +z goes to (sin, cos).
  const c = cos(place.w), n = sin(place.w)
  const w = vec3(out.x.mul(c).add(out.z.mul(n)), out.y, out.z.mul(c).sub(out.x.mul(n)))
  return way ? w.normalize() : w.add(place.xyz)
}

function plumage() {
  const m = new THREE.MeshStandardNodeMaterial()
  m.positionNode = Fn(() => bend(positionGeometry, false))()
  m.normalNode = varying(transformNormalToView(bend(normalLocal, true))).normalize()
  // Brown and mottled until its fourth year.
  const young = varying(attribute<'vec3'>('kind', 'vec3').z)
  // Its feathers, on the grey of it: quills across the open wing, scales down the shut one,
  // and none far off, where they are finer than a pixel.
  const { rgb, a: across } = attribute<'vec4'>('color', 'vec4')
  const goes = varying(attribute<'vec4'>('goes', 'vec4')), g = varying(positionGeometry)
  const quill = smoothstep(0.78, 0.96, fract(g.x.abs().sub(SHOULDER).div(0.615 / (PHONE ? 9 : 18)))).mul(smoothstep(0.3, 0.42, across))
    .max(smoothstep(0.05, 0, across.sub(0.34).abs()).mul(0.7))
  const scale = smoothstep(0.76, 0.96, fract(g.z.div(-0.045).add(fract(across.mul(4)).sub(0.5).pow(2).mul(2.6))))
  const near = float(1).sub(smoothstep(10, 24, cameraPosition.distance(positionWorld)))
  const grey = smoothstep(0.7, 0.5, rgb.r).mul(smoothstep(0.06, 0.15, rgb.r))
  const edge = quill.mul(goes.z).add(scale.mul(goes.w)).mul(near).mul(grey)
  const plume = rgb.mul(float(1).sub(edge.mul(0.42)))
  m.colorNode = mix(plume, plume.mul(vec3(0.6, 0.47, 0.36)).add(vec3(0.05, 0.035, 0.02)), young)
  const ink = new THREE.MeshBasicNodeMaterial({ color: '#0a0d14', side: THREE.BackSide })
  ink.positionNode = Fn(() => {
    const p = bend(positionGeometry, false).toVar()
    return p.add(bend(normalLocal, true).mul(min(cameraPosition.distance(p), 30).mul(0.0013).mul(ZOOMED)))
  })()
  return { m, ink }
}

// ------------------------------------------------------------------- world

const _bird: Bird = { x: 0, y: 0, z: 0, yaw: 0, flap: 0, tip: 0, look: 0, roll: 0, air: 0 }

export function Gulls() {
  const kit = useMemo(() => {
    const birds = [...flocks(), wheeling()]
    const count = birds.length * PER
    const shape = gullShape()
    const each = (n: number) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(count * n), n); a.setUsage(THREE.DynamicDrawUsage); return a }
    const place = each(4), pose = each(4), kind = each(3)
    // The outline is the same corners and the same birds, but for the far ones.
    const line = new THREE.InstancedBufferGeometry()
    for (const [name, a] of Object.entries({ ...shape.attributes, place, pose, kind })) {
      shape.setAttribute(name, a)
      if (name !== 'color') line.setAttribute(name, a)
    }
    shape.instanceCount = line.instanceCount = count
    return { birds, shape, line, place, pose, kind, ...plumage() }
  }, [])

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05)
    const clock = REDUCED ? 0 : state.clock.elapsedTime
    const { pos } = SHIP
    const cam = state.camera.position
    // The outlined ones from the front of the list, the rest from the back of it.
    let head = 0
    const rest: number[][] = []
    const write = (n: number, v: number[]) => {
      kit.place.setXYZW(n, v[0]!, v[1]!, v[2]!, v[3]!)
      kit.pose.setXYZW(n, v[4]!, v[5]!, v[6]!, v[7]!)
      kit.kind.setXYZ(n, v[8]!, v[9]!, v[10]!)
    }
    const last = kit.birds.length - 1
    kit.birds.forEach((f, k) => {
      const over = k === last
      if (!REDUCED && !over && STAGE.open && stepFlock(f, dt, pos.x, pos.z)) HITS.push({ kind: 'gull', force: 0.7 })
      // A visitor who asked for less motion has them standing still.
      if (over ? REDUCED : Math.hypot(cam.x - f.x, cam.z - f.z) > SEEN) return
      for (let i = 0; i < PER; i++) {
        const b = bird(f, i, clock, _bird)
        const x = f.x + b.x * (over ? 3.2 : 1)
        const z = f.z + b.z * (over ? 3.2 : 1)
        const y = footing(x, z)
        const size = GULL * (0.94 + ((i * 5) % 7) * 0.02)
        const dry = y > 0.02
        // Standing on whatever is there, or sitting on it, or afloat; flying from the
        // height of where the flock stood.
        const floor = over ? 9 : dry ? y - (i % 4 === 2 ? 0.128 * size : 0) : swell(x, z, clock).y - 0.155 * size
        const stand = floor * (1 - b.air) + (over ? 9 : Math.max(footing(f.x, f.z), 0)) * b.air
        const v = [x, stand + b.y * (over ? 0.5 : 1), z, b.yaw, b.air, b.flap, b.tip, b.look, b.roll, size, i === 4 ? 1 : 0]
        if (Math.hypot(cam.x - x, cam.y - v[1]!, cam.z - z) < LINED) write(head++, v)
        else rest.push(v)
      }
    })
    kit.line.instanceCount = head
    rest.forEach((v, i) => write(head + i, v))
    kit.shape.instanceCount = head + rest.length
    kit.place.needsUpdate = kit.pose.needsUpdate = kit.kind.needsUpdate = true
  })

  return (
    <>
      <mesh geometry={kit.shape} material={kit.m} frustumCulled={false} />
      <mesh geometry={kit.line} material={kit.ink} frustumCulled={false} />
    </>
  )
}
