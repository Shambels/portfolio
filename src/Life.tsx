import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three/webgpu'
import { attribute, positionGeometry, positionLocal, vec3 } from 'three/tsl'
import { DIM } from './hour'
import { hutDeck } from './hut'
import { BREAK, REACH } from './barrel'
import { PRESS } from './pen'
import { Ink } from './Ink'
import { INSTANCE_INK } from './toon'
import { SHIP } from './Ship'
import { swell } from './Scenery'
import { STAGE } from './device'
import { COURSE, HITS, ISLES, LANDMARKS, PARTY, footing, ground, isleShore, overWater, shoreOf, spawn } from './world'
import {
  BURSTS, PRINTS_MAX, PRINT_LIFE, SHOW, SPARKS, bird, dolphin, leaping, makeFlock, makeFloat, makePod,
  makeTrail, spark, stepLeaper, stepFloats, stepFlock, stepPod, stepTrail, type Bird, type Flock,
  SCHOOL, glide, makeSchool, stepSchool,
  GATES, GATE_GAP, PENALTY, buoyOf, makeSlalom, stepSlalom, wanted,
} from './alive'

/**
 * The gulls, the dolphins, the buoys and crates, the footprints and the
 * fireworks. The arithmetic is `alive.ts`; this is the drawing of it.
 *
 * One component and one frame loop, mounted after `Ship` — it reads where he
 * is this frame — and before `Sound`, which plays what it pushes on `HITS`.
 * Everything here is made in code: no model, no texture, no new light.
 */

const REDUCED = window.matchMedia('(prefers-reduced-motion: reduce)').matches

/** Past this a gull or a buoy is a pixel or two, and is not drawn. */
const SEEN = 90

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

const PER = 7
/** Larger than a gull, or at twelve metres it is a fleck on the sand. */
const GULL = 1.7
/** And a few that are always up, wheeling over the isle. */
function wheeling(): Flock {
  const [x, z] = ISLES[0]!.pos
  return { ...makeFlock(x, z), up: 1, flying: true }
}

/** Buoys and crates moored on the ways out from the spawn, in open water. */
function moorings() {
  const { x: sx, z: sz } = spawn(false)
  const out: { f: ReturnType<typeof makeFloat>; crate: boolean }[] = []
  let cluster = 0
  for (const l of LANDMARKS) {
    const dx = l.pos[0] - sx
    const dz = l.pos[2] - sz
    const d = Math.hypot(dx, dz)
    // Part of the way there and a little to one side of the line.
    const t = [0.45, 0.6, 0.35, 0.55][cluster % 4]!
    const side = cluster % 2 ? 5 : -5
    const x = sx + dx * t - (dz / d) * side
    const z = sz + dz * t + (dx / d) * side
    if (![[0, 0], [6, 0], [-6, 0], [0, 6], [0, -6]].every(([a, b]) => overWater(x + a!, z + b!))) continue
    // Nor on the reef, where they would be in the wave.
    if (Math.hypot(x - BREAK.x, z - BREAK.z) < REACH + 12) continue
    // Not in among the slalom, where a loose one would be read as a gate.
    if (COURSE) {
      const a = Math.max(0, Math.min((x - COURSE.x) * COURSE.ux + (z - COURSE.z) * COURSE.uz, (GATES - 1) * GATE_GAP))
      if (Math.hypot(x - COURSE.x - COURSE.ux * a, z - COURSE.z - COURSE.uz * a) < 12) continue
    }
    const crate = cluster % 2 === 1
    for (let k = 0; k < (crate ? 4 : 3); k++) {
      const a = k * 2.3
      const r = 0.9 + k * 0.45
      out.push({ f: makeFloat(x + Math.cos(a) * r, z + Math.sin(a) * r, crate ? 0.42 : 0.34), crate })
    }
    if (++cluster === 5) break
  }
  return out
}

// ------------------------------------------------------------------ shapes

/** Triangles, each with one colour: flat-shaded and nothing shared. */
function faceted(tris: [number[], number[], number[], string][]) {
  const pos: number[] = []
  const col: number[] = []
  const c = new THREE.Color()
  for (const [a, b, d, hex] of tris) {
    pos.push(...a, ...b, ...d)
    c.set(hex)
    for (let i = 0; i < 3; i++) col.push(c.r, c.g, c.b)
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3))
  g.computeVertexNormals()
  return g
}

/** A flying fish: a slip of silver and blue on four stiff wings. */
function flyerShape() {
  const B = '#2f6f96', S = '#d9e6ea', W = '#a9d3df'
  const nose = [0, 0, 0.21], tail = [0, 0, -0.2], up = [0, 0.045, 0.03], down = [0, -0.045, 0.03], l = [-0.036, 0, 0.03], r = [0.036, 0, 0.03]
  const tris: [number[], number[], number[], string][] = [
    [nose, up, l, B], [nose, r, up, B], [nose, l, down, S], [nose, down, r, S],
    [tail, l, up, B], [tail, up, r, B], [tail, down, l, S], [tail, r, down, S],
  ]
  const both = (a: number[], b: number[], c: number[], hex: string) => tris.push([a, b, c, hex], [a, c, b, hex])
  for (const e of [-1, 1]) {
    both([0.03 * e, 0.015, 0.08], [0.32 * e, 0.06, -0.02], [0.03 * e, 0.015, -0.03], W)
    both([0.32 * e, 0.06, -0.02], [0.24 * e, 0.045, -0.09], [0.03 * e, 0.015, -0.03], W)
    both([0.02 * e, 0, -0.09], [0.13 * e, 0.02, -0.15], [0.02 * e, 0, -0.14], W)
  }
  both([0, 0, -0.17], [0, 0.07, -0.29], [0, 0, -0.21], B)
  both([0, 0, -0.17], [0, 0, -0.21], [0, -0.1, -0.31], B)
  return faceted(tris)
}

function gullShape() {
  const W = '#fbfbf6', G = '#6f7c8c', K = '#1b1e24', Y = '#f09a18'
  const nose = [0, 0.2, 0.2], tail = [0, 0.17, -0.24], up = [0, 0.27, 0], down = [0, 0.11, 0]
  const l = [-0.08, 0.19, 0], r = [0.08, 0.19, 0]
  const tris: [number[], number[], number[], string][] = [
    [nose, up, l, W], [nose, r, up, W], [nose, l, down, W], [nose, down, r, W],
    [tail, l, up, W], [tail, up, r, W], [tail, down, l, W], [tail, r, down, W],
    [[0, 0.22, 0.29], [0.02, 0.2, 0.19], [-0.02, 0.2, 0.19], Y],
    // Legs, so a standing one stands on something.
    [[-0.03, 0.12, 0], [-0.045, 0, 0.02], [-0.015, 0, 0.02], Y],
    [[0.03, 0.12, 0], [0.015, 0, 0.02], [0.045, 0, 0.02], Y],
  ]
  for (const s of [-1, 1]) {
    const root = [0.06 * s, 0.22, 0.09], back = [0.06 * s, 0.21, -0.08]
    const mid = [0.34 * s, 0.22, 0.04], midb = [0.3 * s, 0.22, -0.08]
    const tip = [0.62 * s, 0.22, -0.1]
    tris.push([root, mid, back, G], [back, mid, midb, G], [mid, tip, midb, K])
  }
  return faceted(tris)
}

function dolphinShape() {
  // A spindle along +z, darker above than below, a fin and two flukes.
  const g = new THREE.LatheGeometry(
    [[0.001, -0.95], [0.07, -0.72], [0.17, -0.35], [0.24, 0.1], [0.19, 0.45], [0.09, 0.66], [0.05, 0.95], [0.001, 0.97]]
      .map(([r, y]) => new THREE.Vector2(r, y)), 10)
  g.rotateX(Math.PI / 2)
  const body = g.toNonIndexed()
  const p = body.attributes.position as THREE.BufferAttribute
  const tris: [number[], number[], number[], string][] = []
  const v = (i: number) => [p.getX(i), p.getY(i), p.getZ(i)]
  for (let i = 0; i < p.count; i += 3) {
    const y = (p.getY(i) + p.getY(i + 1) + p.getY(i + 2)) / 3
    tris.push([v(i), v(i + 1), v(i + 2), y < -0.08 ? '#cfd9df' : '#4d6b85'])
  }
  const F = '#3c566e'
  for (const s of [1, -1]) {
    // Each fin twice, one winding each way, so it has two sides.
    const fin = [[0.012 * s, 0.2, 0.18], [0.012 * s, 0.2, -0.22], [0, 0.55, -0.24]]
    const fluke = [[0, 0.01 * s, -0.8], [0.34, 0.01 * s, -1.12], [-0.34, 0.01 * s, -1.12]]
    for (const [a, b, c] of [fin, fluke]) tris.push(s > 0 ? [a!, b!, c!, F] : [a!, c!, b!, F])
  }
  return faceted(tris)
}

function buoyShape() {
  const rings: [number, number, string][] = [
    [0.001, -0.3, '#c2362f'], [0.3, -0.12, '#c2362f'], [0.3, 0.12, '#f2efe6'], [0.2, 0.34, '#c2362f'],
    [0.05, 0.42, '#c2362f'], [0.05, 0.72, '#2a2d33'], [0.001, 0.76, '#2a2d33'],
  ]
  const tris: [number[], number[], number[], string][] = []
  const N = 9
  const at = (r: number, y: number, k: number) =>
    [Math.cos((k / N) * Math.PI * 2) * r, y, -Math.sin((k / N) * Math.PI * 2) * r]
  for (let i = 1; i < rings.length; i++) {
    const [r0, y0] = rings[i - 1]!
    const [r1, y1, hex] = rings[i]!
    for (let k = 0; k < N; k++) {
      tris.push([at(r0, y0, k), at(r0, y0, k + 1), at(r1, y1, k + 1), hex])
      tris.push([at(r0, y0, k), at(r1, y1, k + 1), at(r1, y1, k), hex])
    }
  }
  return faceted(tris)
}

function crateShape() {
  const tris: [number[], number[], number[], string][] = []
  const box = (hx: number, hy: number, hz: number, y: number, hex: string) => {
    const g = new THREE.BoxGeometry(hx * 2, hy * 2, hz * 2).toNonIndexed().translate(0, y, 0)
    const p = g.attributes.position as THREE.BufferAttribute
    const v = (i: number) => [p.getX(i), p.getY(i), p.getZ(i)]
    for (let i = 0; i < p.count; i += 3) tris.push([v(i), v(i + 1), v(i + 2), hex])
    g.dispose()
  }
  box(0.34, 0.3, 0.34, 0.08, '#b98a4e')
  for (const y of [-0.16, 0.32]) box(0.36, 0.05, 0.36, y, '#7a5531')
  return faceted(tris)
}

/** A slalom mark: a float, a staff and a yellow pennant, seen from both sides. */
function flagShape() {
  const tris: [number[], number[], number[], string][] = []
  const g = new THREE.CylinderGeometry(0.22, 0.36, 0.4, 8).toNonIndexed()
  const staff = new THREE.CylinderGeometry(0.04, 0.05, 1.7, 5).translate(0, 0.95, 0).toNonIndexed()
  for (const [geo, hex] of [[g, '#ffc21a'], [staff, '#f4f1e8']] as const) {
    const p = geo.attributes.position as THREE.BufferAttribute
    const v = (i: number) => [p.getX(i), p.getY(i), p.getZ(i)]
    for (let i = 0; i < p.count; i += 3) tris.push([v(i), v(i + 1), v(i + 2), hex])
    geo.dispose()
  }
  const a = [0.04, 1.8, 0], b = [0.04, 1.2, 0], c = [0.9, 1.5, 0]
  tris.push([a, b, c, '#ffc21a'], [a, c, b, '#ffc21a'])
  return faceted(tris)
}

// ------------------------------------------------------------------- world

const _m = new THREE.Matrix4()
const _p = new THREE.Vector3()
const _s = new THREE.Vector3()
const _q = new THREE.Quaternion()
const _e = new THREE.Euler()
const _n = new THREE.Vector3()
const _up = new THREE.Vector3(0, 1, 0)
const _f = new THREE.Vector3()
const _c = new THREE.Color()
const _bird: Bird = { x: 0, y: 0, z: 0, yaw: 0, flap: 0, air: 0 }
const _dol = { side: 0, along: 0, y: 0, pitch: 0 }
const _spark = { x: 0, y: 0, z: 0, s: 0 }
const NOTHING = new THREE.Matrix4().makeScale(0, 0, 0)
const COLOURS = ['#ffb300', '#ff1744', '#00b8ff', '#48e000', '#b030ff', '#ffe600', '#ff6a00']

/** Open water with room round it: no coast within a dozen metres, and no big wave. */
const open = (x: number, z: number) =>
  Math.hypot(x - BREAK.x, z - BREAK.z) > REACH && overWater(x, z) && overWater(x + 12, z) && overWater(x - 12, z) && overWater(x, z + 12) && overWater(x, z - 12)

export function Life() {
  const kit = useMemo(() => {
    const birds = [...flocks(), wheeling()]
    const count = birds.length * PER
    const gull = gullShape()
    const flap = new THREE.InstancedBufferAttribute(new Float32Array(count), 1)
    flap.setUsage(THREE.DynamicDrawUsage)
    gull.setAttribute('flap', flap)
    const feathers = new THREE.MeshStandardNodeMaterial({ vertexColors: true, side: THREE.DoubleSide })
    // The wings go up and down by how far out along them a vertex is.
    feathers.positionNode = positionLocal.add(
      vec3(0, 1, 0).mul(positionGeometry.x.abs().sub(0.06).max(0)).mul(attribute<'float'>('flap', 'float')).mul(1.4))
    const paint = new THREE.MeshStandardNodeMaterial({ vertexColors: true })

    const sand = new THREE.CircleGeometry(1, 10).rotateX(-Math.PI / 2).scale(0.1, 1, 0.18)
    const fade = new THREE.InstancedBufferAttribute(new Float32Array(PRINTS_MAX), 1)
    fade.setUsage(THREE.DynamicDrawUsage)
    sand.setAttribute('fade', fade)
    const dent = new THREE.MeshBasicNodeMaterial({ color: '#6d5a34', transparent: true, depthWrite: false })
    dent.opacityNode = attribute<'float'>('fade', 'float')

    const ring = new THREE.RingGeometry(0.55, 0.8, 18).rotateX(-Math.PI / 2)
    const foam = new THREE.MeshBasicNodeMaterial({ color: '#e6f4ff', transparent: true, opacity: 0.55, depthWrite: false })
    foam.colorNode = vec3(0.79, 0.9, 1).mul(DIM)
    const star = new THREE.OctahedronGeometry(0.42)
    const fire = new THREE.MeshBasicNodeMaterial()

    return {
      birds, gull, flap, feathers, paint, sand, fade, dent, ring, foam, star, fire,
      porpoise: dolphinShape(), flyer: flyerShape(), buoy: buoyShape(), crate: crateShape(), flag: flagShape(),
      // Unlit: a mark has to read yellow from the side the sun is not on.
      bright: new THREE.MeshBasicNodeMaterial({ vertexColors: true }),
      mark: new THREE.MeshBasicNodeMaterial({ color: '#ffe01a', transparent: true, opacity: 0.95, depthWrite: false }),
    }
  }, [])

  const floats = useMemo(moorings, [])
  const loose = useMemo(() => floats.map((x) => x.f), [floats])
  const pod = useRef(makePod())
  const leapers = useRef([0, 1, 2].map(() => ({ x: 0, z: 0, yaw: 0, v: 0, up: false })))
  const trail = useRef(makeTrail())
  const wet = useRef([false, false, false])
  const heard = useRef(0)
  const school = useRef(makeSchool())
  const flyers = useRef<THREE.InstancedMesh>(null!)
  const flyrings = useRef<THREE.InstancedMesh>(null!)
  const gulls = useRef<THREE.InstancedMesh>(null!)
  const prints = useRef<THREE.InstancedMesh>(null!)
  const sparks = useRef<THREE.InstancedMesh>(null!)
  // The floats by kind, `[buoys, crates]`: each a body and its outline, sharing
  // one set of matrices, so four draws however many are moored.
  const things = useRef<(THREE.InstancedMesh | null)[]>([])
  const inks = useRef<(THREE.InstancedMesh | null)[]>([])
  const kinds = useMemo(() => [false, true].map((c) => floats.filter((x) => x.crate === c).map((x) => x.f)), [floats])
  const porpoises = useRef<(THREE.Mesh | null)[]>([])
  const rings = useRef<(THREE.Mesh | null)[]>([])
  const party = useRef(new THREE.Vector3())
  const run = useRef(makeSlalom())
  const flags = useRef<(THREE.InstancedMesh | null)[]>([])
  const next = useRef<THREE.Mesh>(null!)
  // How far each mark is bent over, and which way: `[x, z]` pairs.
  const bent = useRef(new Float32Array(GATES * 2))
  const touching = useRef(new Uint8Array(GATES))

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05)
    const clock = REDUCED ? 0 : state.clock.elapsedTime
    const { pos, vel } = SHIP
    const speed = Math.hypot(vel.x, vel.z)

    // Gulls. A visitor who asked for less motion has them standing still.
    let n = 0
    const last = kit.birds.length - 1
    kit.birds.forEach((f, k) => {
      const over = k === last
      if (!REDUCED && !over && STAGE.open && stepFlock(f, dt, pos.x, pos.z)) HITS.push({ kind: 'gull', force: 0.7 })
      const near = over ? !REDUCED : Math.hypot(pos.x - f.x, pos.z - f.z) < SEEN
      for (let i = 0; i < PER; i++, n++) {
        if (!near) { gulls.current.setMatrixAt(n, NOTHING); continue }
        const b = bird(f, i, clock, _bird)
        const x = f.x + b.x * (over ? 3.2 : 1)
        const z = f.z + b.z * (over ? 3.2 : 1)
        const y = footing(x, z)
        // Standing on whatever is there, the sea included; flying from the
        // height of where the flock stood.
        const floor = over ? 9 : y > 0.02 ? y : swell(x, z, clock).y - 0.08
        const stand = floor * (1 - b.air) + (over ? 9 : Math.max(footing(f.x, f.z), 0)) * b.air
        _p.set(x, stand + b.y * (over ? 0.5 : 1), z)
        _q.setFromEuler(_e.set(0, b.yaw, 0))
        gulls.current.setMatrixAt(n, _m.compose(_p, _q, _s.setScalar(GULL)))
        kit.flap.setX(n, b.flap)
      }
    })
    gulls.current.instanceMatrix.needsUpdate = true
    kit.flap.needsUpdate = true

    // Dolphins, alongside whatever he is in.
    const heading = speed > 0.1 ? Math.atan2(vel.x, vel.z) : 0
    const fx = Math.sin(heading)
    const fz = Math.cos(heading)
    const p = pod.current
    if (!REDUCED) stepPod(p, dt, SHIP.tube ? 0 : speed, !SHIP.tube && open(pos.x, pos.z) && open(pos.x + fx * 14, pos.z + fz * 14))
    for (let i = 0; i < 3; i++) {
      const m = porpoises.current[i]!
      m.visible = p.with
      const d = dolphin(p.t, i, _dol)
      const up = p.with && leaping(p.t, i)
      const l = leapers.current[i]!
      stepLeaper(l, dt, up, pos.x + fz * d.side + fx * d.along, pos.z - fx * d.side + fz * d.along, heading, speed)
      const { x, z } = l
      const sea = swell(x, z, clock).y
      m.position.set(x, sea + d.y, z)
      m.rotation.set(-d.pitch, l.yaw, 0, 'YXZ')
      // A splash where it leaves the water and where it goes back.
      if (up !== wet.current[i]) {
        wet.current[i] = up
        const r = rings.current[i]!
        r.position.set(x, sea + 0.06, z)
        r.userData.age = 0
        if (p.with) HITS.push({ kind: up ? 'leave' : 'splash', force: 1 / (1 + (Math.hypot(x - pos.x, z - pos.z) / 9) ** 2) })
      }
      const r = rings.current[i]!
      const age = (r.userData.age = ((r.userData.age as number | undefined) ?? 9) + dt)
      r.visible = age < 0.6
      r.scale.setScalar(0.4 + age * 1.8)
    }

    // The grass and the ferns feel him go through (`parted`).
    PRESS.value.set(pos.x, pos.z, REDUCED ? 0 : 1 - THREE.MathUtils.smoothstep(pos.y - Math.max(footing(pos.x, pos.z), 0), 0.5, 1.6))

    // Flying fish, off his bow.
    const away = open(pos.x + fx * 8, pos.z + fz * 8) && open(pos.x + fx * 22, pos.z + fz * 22)
    if (!REDUCED && STAGE.open) {
      const sc = school.current
      if (stepSchool(sc, dt, pos.x, pos.z, heading, open(pos.x, pos.z) && !SHIP.saucer && !SHIP.tube ? speed : 0, away, Math.random)) HITS.push({ kind: 'leave', force: 0.45 })
      const m = flyers.current, w = flyrings.current
      m.visible = w.visible = sc.fish.some((f) => f.t < f.life + 0.5)
      if (m.visible) {
        sc.fish.forEach((f, i) => {
          const y = glide(f)
          const s = swell(f.x, f.z, clock)
          const top = s.y - s.cy
          if (!f.up) m.setMatrixAt(i, NOTHING)
          else {
            const next = glide({ ...f, t: f.t + 0.05 })
            _q.setFromEuler(_eu.set(-Math.atan2(next - y, 0.05 * f.v), f.yaw, Math.sin(clock * 46 + i) * 0.06, 'YXZ'))
            m.setMatrixAt(i, _m.compose(_p.set(f.x, top + y, f.z), _q, _s.setScalar(1.8)))
          }
          // The mark it leaves going in; going out it is under the bow wave.
          const age = f.t - f.life
          if (age < 0 || age > 0.5) w.setMatrixAt(i, NOTHING)
          else w.setMatrixAt(i, _m.compose(_p.set(f.x, top + 0.05, f.z), _q.identity(), _s.setScalar((0.15 + age * 0.9) * 0.9)))
        })
        m.instanceMatrix.needsUpdate = w.instanceMatrix.needsUpdate = true
      }
    }

    // What floats. The hull is only in the way if it is down among it.
    const low = pos.y - swell(pos.x, pos.z, clock).y < 1.6
    const hit = stepFloats(loose, dt, pos.x, pos.z, vel.x, vel.z, SHIP.saucer ? 0.85 : 0.55, low)
    if (hit > 0.08) HITS.push({ kind: 'wood', force: hit })
    kinds.forEach((all, kind) => {
      const m = things.current[kind]!
      const ink = inks.current[kind]!
      if (ink.instanceMatrix !== m.instanceMatrix) ink.instanceMatrix = m.instanceMatrix
      let near = false
      all.forEach((f, i) => {
        if (Math.hypot(pos.x - f.x, pos.z - f.z) >= SEEN) { m.setMatrixAt(i, NOTHING); return }
        near = true
        const s = swell(f.x, f.z, clock)
        _p.set(f.x, s.y + (kind ? 0.02 : 0.06), f.z)
        // Heeled to the water it sits in, and rocked further by its own speed.
        _n.set(-s.dx + f.vx * 0.06, 1, -s.dz + f.vz * 0.06).normalize()
        _q.setFromUnitVectors(_up, _n).multiply(_qy.setFromAxisAngle(_up, f.yaw))
        m.setMatrixAt(i, _m.compose(_p, _q, _s.setScalar(1)))
      })
      m.visible = ink.visible = near
      m.instanceMatrix.needsUpdate = true
    })

    // The slalom: the run, the marks bending out of his way, and a ring on the
    // water on the side the next one wants. `WorldGate` shows the clock.
    if (COURSE) {
      const s = run.current
      const tenth = Math.floor(s.t * 10)
      const got = STAGE.open ? stepSlalom(s, COURSE, dt, pos.x, pos.z) : null
      if (got === 'miss') HITS.push({ kind: 'miss', force: 1 })
      else if (got && got !== 'off') HITS.push({ kind: 'gate', force: got === 'done' ? 1 : 0.4 })
      if (got || (s.running && Math.floor(s.t * 10) !== tenth)) {
        window.dispatchEvent(new CustomEvent('pinchs:slalom', {
          detail: { state: got === 'done' || got === 'off' ? got : 'run', time: s.t + s.missed * PENALTY, missed: s.missed },
        }))
      }
      const [body, ink] = flags.current as [THREE.InstancedMesh, THREE.InstancedMesh]
      if (ink.instanceMatrix !== body.instanceMatrix) ink.instanceMatrix = body.instanceMatrix
      const yaw = Math.atan2(COURSE.ux, COURSE.uz)
      let near = false
      for (let i = 0; i < GATES; i++) {
        const x = COURSE.x + COURSE.ux * i * GATE_GAP
        const z = COURSE.z + COURSE.uz * i * GATE_GAP
        const dx = x - pos.x
        const dz = z - pos.z
        const d = Math.hypot(dx, dz)
        near ||= d < SEEN
        const hit = low && d < 1.3
        if (hit && !touching.current[i]) HITS.push({ kind: 'wood', force: Math.min(speed / 9, 1) })
        touching.current[i] = hit ? 1 : 0
        const lean = hit ? (1.3 - d) * 1.1 / (d || 1) : 0
        const b = bent.current
        const k = 1 - Math.exp(-(hit ? 18 : 4) * dt)
        b[i * 2]! += (dx * lean - b[i * 2]!) * k
        b[i * 2 + 1]! += (dz * lean - b[i * 2 + 1]!) * k
        const sea = swell(x, z, clock)
        _p.set(x, sea.y + 0.08, z)
        _n.set(-sea.dx + b[i * 2]!, 1, -sea.dz + b[i * 2 + 1]!).normalize()
        _q.setFromUnitVectors(_up, _n).multiply(_qy.setFromAxisAngle(_up, yaw + Math.PI))
        // The next one, or either of the two a run can start from.
        const big = s.running ? i === buoyOf(s) : i === 0 || i === GATES - 1
        body.setMatrixAt(i, _m.compose(_p, _q, _s.setScalar(big ? 1.35 : 1)))
      }
      body.visible = ink.visible = near
      body.instanceMatrix.needsUpdate = true
      next.current.visible = s.running
      if (s.running) {
        // Right and left swap over on the way back.
        const side = wanted(s) * (s.back ? -2.6 : 2.6)
        const x = COURSE.x + COURSE.ux * buoyOf(s) * GATE_GAP - COURSE.uz * side
        const z = COURSE.z + COURSE.uz * buoyOf(s) * GATE_GAP + COURSE.ux * side
        next.current.position.set(x, swell(x, z, clock).y + 0.1, z)
        next.current.scale.setScalar(2.3)
      }
    }

    // His feet: a sound for each as it comes down, which `Ship` counts off the clip he
    // is drawn with, by what is under him; and on the isles' own sand, a print.
    const h = ground(pos.x, pos.z)
    const down = SHIP.falls !== heard.current && (SHIP.walking || SHIP.inside)
    heard.current = SHIP.falls
    const onBoards = SHIP.walking && hutDeck(pos.x, pos.z) > h
    const sand = SHIP.walking && !onBoards && h > 0.06 && h < 1.9
    if (down) {
      const force = Math.min(speed / 7, 1)
      HITS.push(SHIP.inside ? { kind: 'stone', force } : onBoards ? { kind: 'wood', force: 0.1 + force * 0.2 } : { kind: 'step', force: sand ? force : force * 0.5 })
    }
    const way = Math.atan2(vel.x, vel.z), sw = Math.sin(way), cw = Math.cos(way)
    stepTrail(trail.current, dt, down && sand
      ? { x: pos.x + cw * SHIP.fall.x + sw * SHIP.fall.z, z: pos.z - sw * SHIP.fall.x + cw * SHIP.fall.z, yaw: way } : null)
    trail.current.all.forEach((t, i) => {
      const left = 1 - t.age / PRINT_LIFE
      kit.fade.setX(i, left > 0 ? Math.min(left * 1.6, 1) * 0.75 : 0)
      if (left <= 0) { prints.current.setMatrixAt(i, NOTHING); return }
      const e = 0.2
      _n.set(ground(t.x - e, t.z) - ground(t.x + e, t.z), 2 * e, ground(t.x, t.z - e) - ground(t.x, t.z + e)).normalize()
      _q.setFromUnitVectors(_up, _n)
      _q.multiply(_qy.setFromAxisAngle(_up, t.yaw))
      _p.set(t.x, ground(t.x, t.z) + 0.045, t.z)
      prints.current.setMatrixAt(i, _m.compose(_p, _q, _s.setScalar(1)))
    })
    prints.current.instanceMatrix.needsUpdate = true
    kit.fade.needsUpdate = true

    // The fireworks, out ahead of the camera wherever it is when they start.
    // Not behind the curtain: a deep link can earn the last stamp before the
    // world has been shown.
    const show = PARTY.age < SHOW && !REDUCED && STAGE.open
    sparks.current.visible = show
    if (show && PARTY.age === 0) {
      state.camera.getWorldDirection(_f).setY(0).normalize()
      // And a hair right of centre: a panel may be down the left, the note is top right.
      party.current.set(pos.x + _f.x * 30 - _f.z, Math.max(pos.y - 2, 0), pos.z + _f.z * 30 + _f.x)
    }
    if (show) {
      let k = 0
      for (let b = 0; b < BURSTS; b++) {
        const born = b * 0.95
        if (PARTY.age <= born && PARTY.age + dt > born) HITS.push({ kind: 'burst', force: 1 })
        _c.set(COLOURS[b % COLOURS.length]!).multiplyScalar(1.4)
        for (let i = 0; i < SPARKS; i++, k++) {
          if (!spark(b, i, PARTY.age, _spark)) { sparks.current.setMatrixAt(k, NOTHING); continue }
          _p.set(_spark.x, _spark.y, _spark.z).add(party.current)
          sparks.current.setMatrixAt(k, _m.compose(_p, _q.identity(), _s.setScalar(_spark.s)))
          sparks.current.setColorAt(k, _c)
        }
      }
      sparks.current.instanceMatrix.needsUpdate = true
      if (sparks.current.instanceColor) sparks.current.instanceColor.needsUpdate = true
    }
    if (PARTY.age < SHOW && STAGE.open) PARTY.age += dt
  })

  return (
    <>
      <instancedMesh ref={gulls} args={[kit.gull, kit.feathers, kit.birds.length * PER]} frustumCulled={false} />
      <instancedMesh ref={flyers} args={[kit.flyer, kit.paint, SCHOOL]} frustumCulled={false} visible={false} userData={{ soon: true }} />
      <instancedMesh ref={flyrings} args={[kit.ring, kit.foam, SCHOOL]} frustumCulled={false} visible={false} userData={{ soon: true }} />
      <instancedMesh ref={prints} args={[kit.sand, kit.dent, PRINTS_MAX]} frustumCulled={false} renderOrder={1} />
      <instancedMesh ref={sparks} args={[kit.star, kit.fire, BURSTS * SPARKS]} frustumCulled={false} visible={false} />
      {[kit.buoy, kit.crate].map((geometry, kind) => (
        <group key={`f${kind}`}>
          <instancedMesh ref={(m) => { things.current[kind] = m }} args={[geometry, kit.paint, kinds[kind]!.length]} frustumCulled={false} visible={false} />
          <instancedMesh ref={(m) => { inks.current[kind] = m }} args={[geometry, INSTANCE_INK, kinds[kind]!.length]} frustumCulled={false} visible={false} />
        </group>
      ))}
      {COURSE && (
        <>
          <instancedMesh ref={(m) => { flags.current[0] = m }} args={[kit.flag, kit.bright, GATES]} frustumCulled={false} />
          <instancedMesh ref={(m) => { flags.current[1] = m }} args={[kit.flag, INSTANCE_INK, GATES]} frustumCulled={false} />
          <mesh ref={next} geometry={kit.ring} material={kit.mark} visible={false} />
        </>
      )}
      <Ink>
        {[0, 1, 2].map((i) => (
          <mesh key={`d${i}`} ref={(m) => { porpoises.current[i] = m }} geometry={kit.porpoise} material={kit.paint} visible={false} />
        ))}
      </Ink>
      {[0, 1, 2].map((i) => (
        <mesh key={`r${i}`} ref={(m) => { rings.current[i] = m }} geometry={kit.ring} material={kit.foam} visible={false} />
      ))}
    </>
  )
}

const _eu = new THREE.Euler()
const _qy = new THREE.Quaternion()
