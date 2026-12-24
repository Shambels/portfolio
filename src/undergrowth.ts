import * as THREE from 'three/webgpu'
import { AXIS } from './falls'
import { GARDEN, OUT, gardenToWorld } from './garden'
import { HUT_AT, HUT_CLEAR } from './hut'
import { ISLES, isleHeight, isleShore, spawn, type Isle } from './isles'
import { hull2d, type Poly } from './plateau'
import { CAMP } from './seat'
import { SPY, between, clear } from './spy'
import { stairDoor } from './stairs'
import { trunkAt, trunkWide } from './flora'
import { COURSE, LANDMARKS } from './world'
import { plant, rng, steepness } from './Isle'

/**
 * Where high definition's planting stands on the two isles, over what is there already: more
 * under the trees, vines down the cliffs and up the trunks, and rocks to be cracked.
 * `Thicket.tsx` draws it.
 *
 * All of it keeps off what is used: the way down the beach he starts by, the cabin and its
 * fire, the garden, the doors, the path down the crag, and what the telescope looks at.
 */

export type Path = { at: THREE.Vector3; out: THREE.Vector3 }[]
export type Thicket = {
  tufts: THREE.Matrix4[]; ferns: THREE.Matrix4[]; monsteras: THREE.Matrix4[]; bananas: THREE.Matrix4[]
  pebbles: THREE.Matrix4[]; crags: THREE.Matrix4[]; caps: THREE.Matrix4[]
  vines: Path[]; walls: Poly[]
  /** Rocks the sea breaks on. */
  wet: { x: number; z: number; r: number }[]
}

const V = THREE.Vector3
const _q = new THREE.Quaternion(), _t = new THREE.Quaternion(), UP = new V(0, 1, 0)
const sights = LANDMARKS.map((l) => ({ slug: l.slug, x: l.pos[0], y: 2, z: l.pos[2], r: l.radius })).filter(clear)
const start = spawn(true)

/** Nobody's way. */
function free(isle: Isle, x: number, z: number, room: number): boolean {
  if (isle === ISLES[0]) {
    if (Math.hypot(x - HUT_AT.x, z - HUT_AT.z) < HUT_CLEAR - 1 + room || Math.hypot(x - CAMP.x, z - CAMP.z) < CAMP.clear + room) return false
    // From behind the camera he starts with to the water.
    const dx = x - start.x, dz = z - start.z
    const on = dx * Math.sin(start.yaw) + dz * Math.cos(start.yaw), off = Math.abs(dx * Math.cos(start.yaw) - dz * Math.sin(start.yaw))
    if (on > -11 && on < 40 && off < 2.6 + room + Math.max(on, 0) * 0.3) return false
  }
  if (isle.garden && Math.hypot(x - GARDEN.x, z - GARDEN.z) < GARDEN.rad + 0.5 + room) return false
  if (isle.strand) {
    const d = stairDoor()
    if (Math.hypot(x - d.x, z - d.z) < 6 + room) return false
  }
  if (isle.terrace) {
    const T = isle.terrace, r = Math.hypot(x - AXIS.x, z - AXIS.z)
    const a = Math.atan2(z - AXIS.z, x - AXIS.x) - T.from, k = Math.atan2(Math.sin(a), Math.cos(a)) * T.hand
    if (k > -0.3 && k < T.turns * 6.283 + 0.3 && Math.abs(r - (T.r0 + T.r1) / 2) < T.width + 0.6 + room) return false
    if (Math.hypot(x - SPY.x, z - SPY.z) < 1.9 + room) return false
  }
  return true
}

/** Within `room` of the line of the slalom. */
const onCourse = (x: number, z: number, room: number) => {
  if (!COURSE) return false
  const t = Math.min(Math.max((x - COURSE.x) * COURSE.ux + (z - COURSE.z) * COURSE.uz, -15), 90)
  return Math.hypot(COURSE.x + COURSE.ux * t - x, COURSE.z + COURSE.uz * t - z) < room
}

const cache = new Map<string, Thicket>()
export function thicket(isle: Isle): Thicket {
  const was = cache.get(isle.id)
  if (was) return was
  const rand = rng(Math.round(isle.seed * 9e5) ^ 0xf1ed)
  const T: Thicket = { tufts: [], ferns: [], monsteras: [], bananas: [], pebbles: [], crags: [], caps: [], vines: [], walls: [], wet: [] }
  const place = (x: number, y: number, z: number, s: number, lean = 0, tall = 1) => {
    // Some of the way over with the ground it is on.
    const e = 0.4
    const n = new V(isleHeight(isle, x - e, z) - isleHeight(isle, x + e, z), 2 * e, isleHeight(isle, x, z - e) - isleHeight(isle, x, z + e)).normalize().lerp(UP, 1 - lean).normalize()
    _t.setFromUnitVectors(UP, n).multiply(_q.setFromAxisAngle(UP, rand() * 6.283))
    return new THREE.Matrix4().compose(new V(x, y, z), _t, new V(s, s * tall, s))
  }
  const anywhere = (lo: number, hi: number, steep: number, room: number, most = 1): { x: number; y: number; z: number } | null => {
    for (let k = 0; k < 30; k++) {
      const a = rand() * 6.283, r = most * Math.sqrt(rand()) * isleShore(isle, a)
      const x = isle.pos[0] + Math.cos(a) * r, z = isle.pos[1] + Math.sin(a) * r
      const y = isleHeight(isle, x, z)
      if (y < lo || y > hi || steepness(isle, x, z) > steep || !free(isle, x, z, room)) continue
      return { x, y, z }
    }
    return null
  }
  const many = (n: number, lo: number, hi: number, steep: number, room: number, f: (p: { x: number; y: number; z: number }) => void) => {
    for (let i = 0; i < n; i++) { const p = anywhere(lo, hi, steep, room); if (p) f(p) }
  }
  const hides = (x: number, z: number, top: number, wide: number) => between(sights, x, z, top, wide)

  // Grass, thinning out down the beach, in patches.
  many(5200, 1.7, 14, 1.5, 0, (p) => {
    if (p.y < 2.5 && rand() > (p.y - 1.6) / 1.1) return
    if (Math.sin(p.x * 0.5 + Math.sin(p.z * 0.4) * 2) + Math.sin(p.z * 0.63) + rand() < -0.35) return
    T.tufts.push(place(p.x, p.y, p.z, 0.55 + rand() * 0.75, 0.6, 0.8 + rand() * 0.6))
  })
  many(230, 1.5, 13, 1.4, 0.5, (p) => { if (!hides(p.x, p.z, p.y + 1, 1)) T.ferns.push(place(p.x, p.y, p.z, 0.45 + rand() * 0.75, 0.5)) })
  many(170, 2.1, 11, 1.2, 0.5, (p) => { if (!hides(p.x, p.z, p.y + 1.2, 1)) T.monsteras.push(place(p.x, p.y - 0.05, p.z, 0.6 + rand() * 0.8, 0.35)) })
  many(46, 2.2, 8, 0.8, 1.1, (p) => { if (!hides(p.x, p.z, p.y + 2.6, 1.6)) T.bananas.push(place(p.x, p.y - 0.05, p.z, 0.75 + rand() * 0.6, 0.1)) })
  many(420, 0.05, 2.1, 0.9, 0, (p) => { T.pebbles.push(place(p.x, p.y - 0.02, p.z, 0.035 + rand() ** 3 * 0.13, 1)) })
  // Toadstools in rings and rows, where it is dark under things.
  many(26, 2.6, 9, 0.9, 0.4, (p) => {
    const n = 4 + Math.floor(rand() * 6)
    for (let k = 0; k < n; k++) {
      const a = rand() * 6.283, r = 0.12 + rand() * 0.6
      const x = p.x + Math.cos(a) * r, z = p.z + Math.sin(a) * r
      T.caps.push(place(x, isleHeight(isle, x, z) - 0.01, z, 0.5 + rand() * 0.9, 0.25, 0.8 + rand() * 0.7))
    }
  })

  // Vines on the crag: from somewhere up a face, down it, for as long as it is one.
  const down = (x: number, z: number, long: number): Path => {
    const path: Path = []
    const step = 0.42, drift = (rand() - 0.5) * 0.9, bend = rand() * 6
    for (let d = 0; d < long; d += step) {
      const e = 0.35
      const y = isleHeight(isle, x, z)
      const gx = (isleHeight(isle, x + e, z) - isleHeight(isle, x - e, z)) / (2 * e), gz = (isleHeight(isle, x, z + e) - isleHeight(isle, x, z - e)) / (2 * e)
      const g = Math.hypot(gx, gz)
      if (g < 0.9 || y < 1 || !free(isle, x, z, -0.4)) break
      const n = new V(-gx, 1, -gz).normalize()
      const sag = 0.1 + 0.05 * Math.sin(d * 2.7)
      path.push({ at: new V(x, y, z).addScaledVector(n, sag), out: new V(-gx / g, 0, -gz / g) })
      const run = step / Math.hypot(1, g)
      // Down, and to one side and the other of it.
      const across = (drift + Math.sin(d * 1.3 + bend) * 0.55) * step * 0.6
      x -= (gx / g) * run + (gz / g) * across; z -= (gz / g) * run - (gx / g) * across
    }
    return path
  }
  for (let k = 0; k < (isle.spire ? 900 : 500) && T.vines.length < 120; k++) {
    const p = anywhere(isle.spire ? 3 : 5, isle.peak - 1.5, 99, -0.4, 0.8)
    if (!p || steepness(isle, p.x, p.z) < (isle.spire ? 1.7 : 1.05)) continue
    const path = down(p.x, p.z, 2.5 + rand() * 6)
    if (path.length > 4) T.vines.push(path)
  }
  // And off the garden's rim, into the air.
  if (isle.garden) for (let k = 0; k < 40; k++) {
    const a = (k / 40) * 6.283
    const lx = Math.cos(a), lz = Math.sin(a)
    if (Math.hypot(lx * GARDEN.rad - OUT.x, lz * GARDEN.rad - OUT.z) < 1.2) continue
    const [x, z] = gardenToWorld(lx * (GARDEN.rad + 0.35), lz * (GARDEN.rad + 0.35)), [ox, oz] = gardenToWorld(lx * (GARDEN.rad + 1.35), lz * (GARDEN.rad + 1.35))
    const out = new V(ox - x, 0, oz - z).normalize()
    if (isleHeight(isle, ox, oz) > GARDEN.y - 2.4) continue
    const long = 1.6 + rand() * 4.6, path: Path = []
    for (let d = 0; d <= long; d += 0.42) {
      const far = 0.42 * (1 - Math.exp(-d * 2)) + 0.07 * Math.sin(d * 1.7 + k)
      const at = new V(x, GARDEN.y + 0.06 - d, z).addScaledVector(out, far)
      // On the rock where it stands out further than that.
      while (isleHeight(isle, at.x, at.z) > at.y - 0.1 && at.distanceTo(new V(x, at.y, z)) < 3) at.addScaledVector(out, 0.12)
      path.push({ at, out })
    }
    T.vines.push(path)
  }
  // Up some of the trunks, round and round.
  const plan = plant(isle)
  plan.palms.forEach((all, v) => all.forEach((m, i) => {
    if (i % 3 !== 1) return
    const s = m.getMaxScaleOnAxis()
    for (const from of [0, 2.4]) {
      const path: Path = []
      const top = 0.3 + rand() * 0.28
      for (let t = 0.012; t < top; t += 0.42 / (trunkAt(v, 1).y * s)) {
        const a = from + t * 9 + i, r = trunkWide(v, t) + 0.035
        const out = new V(Math.cos(a), 0, Math.sin(a))
        path.push({ at: trunkAt(v, t).addScaledVector(out, r).applyMatrix4(m), out: out.transformDirection(m) })
      }
      if (path.length > 4) T.vines.push(path)
    }
  }))

  // Rocks: out of the ridge, and stood in the shallows for the sea to break on. None where
  // anything goes: the way out from the beach, the slalom, the lagoon's mouth.
  const open = (x: number, z: number, r: number) =>
    !onCourse(x, z, r + 9)
    && !(isle === ISLES[0] && (x - start.x) * Math.sin(start.yaw) + (z - start.z) * Math.cos(start.yaw) > -2 && Math.abs((x - start.x) * Math.cos(start.yaw) - (z - start.z) * Math.sin(start.yaw)) < 17)
    && !(isle === ISLES[0] && Math.hypot(x - CAMP.x, z - CAMP.z) < 17)
    && !(isle.lagoon && Math.abs(Math.atan2(Math.sin(Math.atan2(z - isle.pos[1], x - isle.pos[0]) - isle.lagoon.bearing), Math.cos(Math.atan2(z - isle.pos[1], x - isle.pos[0]) - isle.lagoon.bearing))) < 0.62)
  const rock = (x: number, z: number, y: number, s: number, tall: number) => {
    if (T.crags.some((m) => Math.hypot(m.elements[12] - x, m.elements[14] - z) < s * 1.7)) return false
    T.crags.push(place(x, y, z, s, 0.25, tall))
    // As wide as it is at his height, near enough, and he goes round it.
    T.walls.push(hull2d(Array.from({ length: 8 }, (_, k) => ({ x: x + Math.cos(k * 0.785) * s * 0.92 - isle.pos[0], z: z + Math.sin(k * 0.785) * s * 0.92 - isle.pos[1] }))))
    return true
  }
  for (let k = 0, got = 0; k < 400 && got < 9; k++) {
    const a = rand() * 6.283, r = isleShore(isle, a) * (1.05 + rand() * 0.13), s = 0.9 + rand() * 1.5
    const x = isle.pos[0] + Math.cos(a) * r, z = isle.pos[1] + Math.sin(a) * r
    const y = isleHeight(isle, x, z)
    if (y > -0.35 || y < -2.4 || !open(x, z, s) || hides(x, z, 3, s)) continue
    if (rock(x, z, y - 0.25, s, 0.95 + rand() * 1.1 - y * 0.25)) { got++; T.wet.push({ x, z, r: s }) }
  }
  for (let k = 0, got = 0; k < 400 && got < (isle.spire ? 4 : 9); k++) {
    const p = anywhere(isle.spire ? 4 : 7.5, isle.peak - 0.8, 1.5, 1.6, 0.75)
    if (!p || steepness(isle, p.x, p.z) < 0.35) continue
    const s = 0.8 + rand() * 1.1
    if (hides(p.x, p.z, p.y + s * 2.4, s) || !rock(p.x, p.z, p.y - 0.4 * s, s, 1 + rand() * 0.9)) continue
    got++
  }
  // Nothing grows through one.
  const bared = (all: THREE.Matrix4[]) => all.filter((m) => T.crags.every((c) => Math.hypot(c.elements[12] - m.elements[12], c.elements[14] - m.elements[14]) > new V().setFromMatrixColumn(c, 0).length() * 1.05))
  T.tufts = bared(T.tufts); T.ferns = bared(T.ferns); T.monsteras = bared(T.monsteras); T.bananas = bared(T.bananas); T.caps = bared(T.caps)
  cache.set(isle.id, T)
  return T
}
