import { BERG_PROFILE, FLOATS, apronWeight, bergProfile, onIce } from './berg.ts'
import { hull2d, profileAt, fractionAt, profileOf, rampRun, seedOf, RAMPS, type Poly } from './plateau.ts'
import { APPLIANCES, railDistance } from './tablo.ts'

/**
 * What grows, stands and lives on the project islands: where, and what the animals
 * do. Keyed on `landmark`, like `VOICES` in `Sound.tsx`.
 *
 * They are one archipelago with the home isle, so they are planted as it is: its
 * own palms, ferns and boulders in two or three clumps, long grass round them and
 * open ground between. On top of that each has one quiet thing of its own, in
 * linen, driftwood and terracotta: a line of washing by the easel, two chairs in
 * the shade by the board, a hammock beside the filing cabinet. Lamps come on at
 * dusk. The berg has its penguins, and somebody taking it easy.
 *
 * No three and no content, so `habitat.check.ts` runs it in node.
 * `Wildlife.tsx` draws it.
 *
 * Everything is in the landmark's own space: +z is the side the visitor comes
 * from. What is laid out stays off what is ridden, `clear`.
 */

/** The island as this file needs it, which every `Landmark` is. */
export type Place = { slug: string; landmark: string; pos: readonly number[]; radius: number }
/** `ISLAND_SPREAD` in `world.ts`, which node cannot load; the check has no way
 *  to compare them and `Wildlife.tsx` asserts it. */
export const SPREAD = 1.9

export type Item = { kind: string; x: number; y: number; z: number; yaw: number; s: number; tint: number }
export type Home = { kind: string; x: number; z: number; yaw: number }
/** Something that is lit: `lantern` or `bulb`. A `tie` is an end of the wire the
 *  bulbs are on. */
export type Lamp = { kind: string; x: number; y: number; z: number }
/** The home isle's own plants (`palm.glb`), which are drawn with it. */
export const PLANTS = ['palm0', 'palm1', 'palm2', 'fern', 'boulder']
export type Habitat = {
  items: Item[]
  homes: Home[]
  lamps: Lamp[]
  /** What of it stops a board, as `FIXTURES` in `tablo.ts` does. */
  walls: Poly[]
  height: (lx: number, lz: number) => number
  /** Where an animal may put its feet. */
  free: (lx: number, lz: number) => boolean
}

function random(seed: number) {
  let a = seed * 2654435761 >>> 0
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** Is a spot clear of the landmark itself and of the way through it? */
export function clear(shape: string, x: number, z: number, m = 0): boolean {
  const box = (x0: number, x1: number, z0: number, z1: number) => x < x0 - m || x > x1 + m || z < z0 - m || z > z1 + m
  switch (shape) {
    case 'board': return box(-3.1, 3.1, -3.1, 3.1)
    case 'sudoku': return box(-2.6, 2.6, -2.6, 2.6)
    case 'easel': return box(-1.5, 2, -1, 0.9)
    // The camera, and the flight past the lip, as well as the run-up.
    case 'ramp': return !rampRun(shape, x, z, 0.5 + m) && box(1.1, 4, -3.2, -0.9)
      && box(RAMPS.ramp!.x - 1.4, RAMPS.ramp!.x + 1.4, -20, 0.3)
    // And the ends, which are how a scale is ridden.
    case 'keys': return box(-6.6, 6.6, -3.3, 2.9)
    case 'rag': return box(-7.9, 8.2, -3, 2.7)
    case 'tablo': return railDistance(x, z) > 1.1 + m && box(-1.6, 1.6, 1, 2.2)
      && APPLIANCES.every((a) => Math.hypot(x - a.x, z - a.z) > 1.7 + m)
    case FLOATS: return box(-3.5, 3.5, -3.7, 1.2) && box(-1.6, 1.6, 0, 9)
    default: return true
  }
}

/** The kinds that stop a board, and how wide they are. */
const SOLID: Record<string, number | undefined> = {
  igloo: 1.05, lounger: 0.8, mast: 0.2, palm0: 0.5, palm1: 0.45, palm2: 0.42, boulder: 1,
  table: 0.5, chair: 0.4, menhir: 0.35, bucket: 0.22, frangipani: 0.2,
}

/** Half the hammock, from the middle to a trunk. */
export const SLING = 1.9
const TINTS = 5 // how many ways a thing of one kind may be coloured, `Wildlife.tsx`

export function habitat(l: Place): Habitat {
  const shape = l.landmark
  const ice = shape === FLOATS
  const R = l.radius * SPREAD
  const seed = seedOf(l.slug)
  const rot = Math.atan2(-l.pos[0]!, -l.pos[2]!)
  const c = Math.cos(rot)
  const s = Math.sin(rot)
  const facing = Math.atan2(-l.pos[2]!, -l.pos[0]!)
  const out = (x: number, z: number) => [x * c + z * s, -x * s + z * c] as const
  const profile = (dx: number, dz: number) => ice ? bergProfile(apronWeight(Math.atan2(dz, dx), facing)) : profileOf(shape)
  const height = (x: number, z: number) => {
    const [dx, dz] = out(x, z)
    return profileAt(R, seed, dx, dz, profile(dx, dz))
  }
  const rnd = random(seed)
  const items: Item[] = []
  const homes: Home[] = []
  const lamps: Lamp[] = []
  const taken: [number, number, number][] = []
  const roomy = (x: number, z: number, r: number) => taken.every(([a, b, q]) => Math.hypot(x - a, z - b) > r + q)
  const add = (kind: string, x: number, z: number, r: number, size = 1, yaw = rnd() * Math.PI * 2) => {
    items.push({ kind, x, y: height(x, z), z, yaw, s: size, tint: Math.floor(rnd() * TINTS) })
    if (r) taken.push([x, z, r])
  }

  // Three belts. The green runs to where the grass does (`Islands.tsx` turns it
  // to sand 0.3 over the water, which is 0.15 under the plateau), the sand from
  // there to the wash. On the berg they are the snow and the rink.
  const reach = R * (ice ? 2 : 1)
  type Belt = 'green' | 'sand' | 'wash' | 'sea' | 'snow' | 'rink'
  const within = (belt: Belt, x: number, z: number) => {
    const h = height(x, z)
    if (belt === 'green') return h > -0.12
    if (belt === 'sand') return h < -0.2 && h > -0.4
    if (belt === 'wash') return h < -0.5 && h > -0.75
    // Open water, clear of the shore and near enough to belong to it.
    if (belt === 'sea') return h <= -3.1 && Math.hypot(x, z) < reach * 1.15
    const [dx, dz] = out(x, z)
    const f = fractionAt(R, seed, dx, dz)
    return belt === 'snow' ? !onIce(f) && f < BERG_PROFILE[1]![0]
      : f > 0.6 && f < 0.5 + apronWeight(Math.atan2(dz, dx), facing) * 1.2
  }
  /** `n` of a kind over a belt, `r` across, near `where` if there is one. */
  const strew = (kind: string, n: number, belt: Belt, r: number, size: [number, number] = [0.8, 1.2],
    where?: (x: number, z: number) => boolean) => {
    for (let tries = 0, got = 0; got < n && tries < n * 60; tries++) {
      const x = (rnd() * 2 - 1) * reach
      const z = (rnd() * 2 - 1) * reach
      if (!within(belt, x, z) || !clear(shape, x, z, r) || !roomy(x, z, r) || (where && !where(x, z))) continue
      add(kind, x, z, r, size[0] + rnd() * (size[1] - size[0]))
      got++
    }
  }
  /** One of a kind as near as it can stand to a bearing — 0 is where the visitor
   *  comes from, a quarter turn is the island's +x — and that far out. */
  const stand = (kind: string, bearing: number, f: number, r: number, belt: Belt = 'green', yaw?: number): [number, number] => {
    let best: [number, number] = [0, 0]
    let d = Infinity
    const wx = Math.sin(bearing) * f * R
    const wz = Math.cos(bearing) * f * R
    for (let x = -reach; x <= reach; x += 0.25) for (let z = -reach; z <= reach; z += 0.25) {
      const e = Math.hypot(x - wx, z - wz)
      if (e < d && within(belt, x, z) && clear(shape, x, z, r) && roomy(x, z, r)) { d = e; best = [x, z] }
    }
    if (d < Infinity) add(kind, best[0], best[1], r, 1, yaw ?? Math.atan2(best[0], best[1]))
    return best
  }
  const live = (kind: string, n: number, belt: Belt, apart = 0.7, where?: (x: number, z: number) => boolean) => {
    for (let tries = 0, got = 0; got < n && tries < n * 200; tries++) {
      const x = (rnd() * 2 - 1) * reach
      const z = (rnd() * 2 - 1) * reach
      if (!within(belt, x, z) || !clear(shape, x, z, 0.3) || !roomy(x, z, apart) || (where && !where(x, z))) continue
      homes.push({ kind, x, z, yaw: rnd() * Math.PI * 2 })
      taken.push([x, z, apart])
      got++
    }
  }
  const near = (p: [number, number], r: number) => (x: number, z: number) => Math.hypot(x - p[0], z - p[1]) < r

  /** A palm leans to its own +x: this has it lean out to sea. */
  const outward = (x: number, z: number) => Math.atan2(-z, x) + (rnd() - 0.5) * 0.7
  /** A clump of the home isle: palms, what grows at their feet, a rock or two and
   *  the long grass round it. */
  const grove = (bearing: number, f: number, palms: string[], ferns: number, rocks: number, grass: number, size = 0.52) => {
    const at = stand(palms[0]!, bearing, f, 0.7)
    const first = items[items.length - 1]!
    first.yaw = outward(...at)
    first.s = size + rnd() * 0.1
    for (const p of palms.slice(1)) {
      strew(p, 1, 'green', 0.6, [size * 0.8, size * 1.1], near(at, 2.6))
      const last = items[items.length - 1]!
      if (last.kind === p) last.yaw = outward(last.x, last.z)
    }
    strew('fern', ferns, 'green', 0.35, [0.7, 1.15], near(at, 2.4))
    strew('boulder', rocks, 'green', 0.5, [0.22, 0.42], near(at, 2.8))
    strew('grass', grass, 'green', 0.16, [0.7, 1.3], near(at, 3.4))
    return at
  }
  /** A lantern off the arm of the stake just put in. */
  const hung = () => {
    const i = items[items.length - 1]!
    lamps.push({ kind: 'lantern', x: i.x + Math.sin(i.yaw) * 0.19 * i.s, y: i.y + 0.93 * i.s, z: i.z + Math.cos(i.yaw) * 0.19 * i.s })
  }
  const lantern = (bearing: number, f: number) => {
    stand('stake', bearing, f, 0.35)
    hung()
  }

  switch (shape) {
    case FLOATS: {
      const camp = stand('igloo', -1.25, 0.75, 1.5, 'rink', 0.2)
      stand('lounger', 0.95, 0.72, 1.5, 'rink', 0.35)
      stand('fishing', 1.9, 1.0, 1.1, 'rink')
      strew('drift', 9, 'rink', 0.6, [0.5, 1.3])
      live('penguin', 7, 'rink', 0.5, near(camp, 5.5))
      live('surfpenguin', 1, 'rink', 0.5, (_x, z) => z > 4)
      live('floe', 7, 'sea', 2.4)
      if (homes.length) homes.push({ ...homes[homes.length - 1]!, kind: 'seal' })
      break
    }
    case 'easel': {
      grove(2.4, 0.6, ['palm2', 'palm1'], 4, 2, 14)
      stand('line', -1.35, 0.6, 1.5, 'green', 0.25)
      strew('bougainvillea', 5, 'green', 0.7, [0.75, 1.15], (_x, z) => z < 2)
      strew('petals', 9, 'green', 0.3)
      strew('grass', 12, 'green', 0.18, [0.6, 1])
      lantern(0.7, 0.6)
      lantern(-0.8, 0.62)
      live('heron', 1, 'wash', 0.5)
      break
    }
    case 'board': {
      grove(-2.3, 0.62, ['palm1', 'palm2'], 4, 2, 14)
      // Two chairs and a table, in the shade, turned to the game.
      const [x, z] = stand('table', 1.5, 0.62, 1.6, 'green', 0)
      const yaw = Math.atan2(-x, -z)
      for (const side of [-1, 1]) add('chair', x + Math.cos(yaw) * side * 0.95, z - Math.sin(yaw) * side * 0.95, 0, 1, yaw - side * 0.95)
      strew('frangipani', 3, 'green', 0.6, [0.8, 1.1])
      strew('grass', 14, 'green', 0.18, [0.6, 1])
      stand('bottle', 0.35, 0.8, 0.3, 'sand', 1)
      lantern(-0.6, 0.6)
      live('fish', 9, 'wash', 0.05, (tx) => tx > 0)
      break
    }
    case 'ramp': {
      // The one that leans, over the beach.
      const at = grove(1.75, 0.66, ['palm0'], 3, 2, 12, 0.5)
      stand('parasol', 1.05, 0.62, 1.2)
      strew('agave', 6, 'green', 0.45, [0.7, 1.2])
      strew('grass', 12, 'green', 0.18, [0.6, 1])
      // Bulbs, from the palm to a post, and the post to another.
      const posts: [number, number][] = [at]
      for (const b of [2.35, 2.95]) posts.push(stand('pole', b, 0.6, 0.3))
      for (let k = 1; k < posts.length; k++) {
        const [ax, az] = posts[k - 1]!
        const [bx, bz] = posts[k]!
        const n = Math.max(4, Math.round(Math.hypot(bx - ax, bz - az) / 0.55))
        for (let i = 0; i <= n; i++) {
          const u = i / n
          const q = { x: ax + (bx - ax) * u, z: az + (bz - az) * u }
          lamps.push({ kind: i % n ? 'bulb' : 'tie', ...q, y: height(q.x, q.z) + 2.1 - Math.sin(u * Math.PI) * 0.45 })
        }
      }
      stand('surfboard', -1.2, 0.76, 0.5, 'sand', 0.5)
      live('flamingo', 3, 'green', 0.6, (x) => x > 0 || Math.abs(x) > 4)
      live('crab', 3, 'sand', 0.4)
      break
    }
    case 'sudoku': {
      // Tall pale grass, and the picture pressed into it: a ring round the plinth,
      // lying the way it was turned, and five stones standing in the ring.
      const ring = (x: number, z: number) => { const d = Math.hypot(x, z); return d > 3.75 && d < 4.75 }
      for (let k = 0; k < 5; k++) {
        const a = 0.63 + (k / 5) * Math.PI * 2
        const x = Math.sin(a) * 4.25
        const z = Math.cos(a) * 4.25
        if (within('green', x, z) && clear(shape, x, z, 0.4)) add('menhir', x, z, 0.5, 0.8 + rnd() * 0.45, a + (rnd() - 0.5) * 0.3)
      }
      grove(2.5, 0.68, ['palm2'], 3, 1, 0)
      for (let x = -reach; x <= reach; x += 0.4) for (let z = -reach; z <= reach; z += 0.34) {
        const px = x + (rnd() - 0.5) * 0.2
        const pz = z + (rnd() - 0.5) * 0.2
        if (!within('green', px, pz) || !clear(shape, px, pz, 0.7) || !roomy(px, pz, 0.05)) continue
        // Trodden, where he comes in.
        if (pz > 0 && Math.abs(px) < 1.6) continue
        if (ring(px, pz)) { if (rnd() < 0.6) add('laid', px, pz, 0, 0.8 + rnd() * 0.4, Math.atan2(px, pz) + Math.PI / 2) }
        else add('reed', px, pz, 0, 0.75 + rnd() * 0.45)
      }
      live('fish', 9, 'wash', 0.05, (x) => x < 0)
      break
    }
    case 'tablo':
      stand('mast', 2.5, 0.66, 0.7)
      grove(-2.2, 0.68, ['palm1', 'palm2'], 5, 2, 14)
      grove(1.45, 0.7, ['palm2'], 4, 2, 10)
      strew('agave', 7, 'green', 0.5, [0.7, 1.2])
      strew('grass', 18, 'green', 0.18, [0.6, 1.1])
      // Paper lanterns along the rail, near enough to be lit by whoever goes by.
      for (let k = 0, got = 0; k < 3000 && got < 13; k++) {
        const x = (rnd() * 2 - 1) * reach
        const z = (rnd() * 2 - 1) * reach
        const d = railDistance(x, z)
        if (d < 1.15 || d > 1.7 || !within('green', x, z) || !clear(shape, x, z) || !roomy(x, z, 1.25)) continue
        add('stake', x, z, 1.25)
        hung()
        got++
      }
      live('sheep', 7, 'green', 0.8)
      live('turtle', 1, 'sea', 1)
      break
    case 'keys': {
      strew('bamboo', 15, 'green', 0.3, [0.75, 1.25], (x, z) => z < -3.4 && x < 4)
      strew('bamboo', 6, 'green', 0.3, [0.7, 1.1], (x, z) => x > 7 && z < 1)
      strew('fern', 8, 'green', 0.4, [0.7, 1.1], (_x, z) => z < -3.2)
      grove(-1.75, 0.62, ['palm2'], 3, 2, 8)
      const pool = stand('pool', 0.75, 0.52, 1.7, 'green', 0)
      strew('grass', 9, 'green', 0.16, [0.6, 1], near(pool, 2.7))
      strew('boulder', 3, 'green', 0.4, [0.18, 0.32], near(pool, 2.8))
      stand('chimes', -0.75, 0.52, 0.9, 'green', 0.3)
      strew('grass', 14, 'green', 0.18, [0.6, 1])
      lantern(0.35, 0.5)
      lantern(-0.4, 0.55)
      live('heron', 1, 'wash', 0.5, (_x, z) => z > 0)
      break
    }
    case 'rag': {
      // Two palms and a hammock between them.
      const at = stand('hammock', 0.75, 0.46, 2.3, 'green', 0.35)
      const yaw = items[items.length - 1]!.yaw
      for (const side of [-1, 1]) add('palm2', at[0] + Math.cos(yaw) * side * SLING, at[1] - Math.sin(yaw) * side * SLING, 0.4, 0.62, side > 0 ? yaw : yaw + Math.PI)
      strew('fern', 4, 'green', 0.35, [0.7, 1.1], near(at, 3.4))
      strew('grass', 10, 'green', 0.18, [0.6, 1.1], near(at, 4))
      const [lx, lz] = [at[0] - Math.sin(yaw) * 1.1, at[1] - Math.cos(yaw) * 1.1]
      lamps.push({ kind: 'lantern', x: lx, y: height(lx, lz) + 0.2, z: lz })
      stand('bucket', -0.75, 0.32, 0.6, 'green', 0.4)
      grove(-1.35, 0.66, ['palm1', 'palm2'], 5, 2, 12)
      grove(2.7, 0.55, ['palm1'], 4, 1, 8)
      strew('grass', 16, 'green', 0.18, [0.6, 1])
      lantern(-0.3, 0.6)
      live('heron', 1, 'wash', 0.5, (_x, z) => z > 0)
      live('turtle', 1, 'sea', 1)
      break
    }
    default:
      grove(2.4, 0.6, ['palm2'], 3, 2, 12)
  }
  if (!ice) {
    strew('pebble', 9, 'sand', 0.12, [0.5, 1.3])
    strew('shell', 3, 'sand', 0.12)
    strew('driftwood', 1, 'sand', 0.6)
    strew('boulder', 3, 'sand', 0.5, [0.25, 0.5])
  }

  const walls = items.flatMap((i) => {
    const r = SOLID[i.kind]
    if (!r) return []
    return [hull2d(Array.from({ length: 8 }, (_, k) => ({
      x: i.x + Math.cos((k / 8) * Math.PI * 2) * r * i.s, z: i.z + Math.sin((k / 8) * Math.PI * 2) * r * i.s,
    })))]
  })
  const blocks = items.flatMap((i) => SOLID[i.kind] ? [[i.x, i.z, SOLID[i.kind]! * i.s + 0.25] as const] : [])
  // The sheep go right up to the rail, which is how they come to be stuck to it.
  const open = shape !== 'tablo' ? (x: number, z: number) => clear(shape, x, z, 0.15)
    : (x: number, z: number) => railDistance(x, z) > RAIL_WOOL * 0.8 && APPLIANCES.every((a) => Math.hypot(x - a.x, z - a.z) > 1.3)
      && !(Math.abs(x) < 1.7 && z > 1 && z < 2.2)
  const free = (x: number, z: number) =>
    (ice ? within('rink', x, z) : within('green', x, z) || within('sand', x, z))
    && open(x, z) && blocks.every(([a, b, r]) => Math.hypot(x - a, z - b) > r)
  return { items, homes, lamps, walls, height, free }
}

// ---------------------------------------------------------------- the animals

/** How each lives: its pace and its pace when he is too near, how near that
 *  is, and how far from home it goes. */
export const WAYS: Record<string, { walk: number; run: number; shy: number; leash: number } | undefined> = {
  penguin: { walk: 0.35, run: 3.2, shy: 3, leash: 3.5 },
  surfpenguin: { walk: 0.3, run: 3.6, shy: 2.6, leash: 5 },
  crab: { walk: 0.4, run: 2.2, shy: 2.6, leash: 2.5 },
  sheep: { walk: 0.5, run: 2.2, shy: 2.6, leash: 4 },
}

export type Critter = Home & {
  hx: number; hz: number
  /** Where it is heading, and the seconds until it thinks again. */
  to: number; think: number
  going: boolean
  /** Seconds of fright left. */
  fright: number
  /** Metres walked, which its feet are read off. */
  gone: number
  speed: number
  /** 0 to 1, whatever it does when he is near: a worm down its hole, a cow let down. */
  shy: number
  /** Static: seconds it is stuck fast, and seconds before it can be again; to
   *  what, as a point; and how it is flying once it is let go. */
  stuck: number; spent: number
  sx: number; sz: number
  vx: number; vz: number
  /** Goes left before it changes its mind about where it is off to, and whether that
   *  is the rail (`flock`). */
  keen: number; railward: boolean
  rnd: () => number
}

export const makeCritter = (h: Home, i: number): Critter => ({
  ...h, hx: h.x, hz: h.z, to: h.yaw, think: i * 0.7 % 3, going: false, fright: 0, gone: i, speed: 0, shy: 0,
  stuck: 0, spent: 0, sx: 0, sz: 0, vx: 0, vz: 0, keen: 0, railward: false, rnd: random(i + 7),
})

const turn = (a: number, b: number) => Math.atan2(Math.sin(b - a), Math.cos(b - a))

/** One frame of one of them, with the visitor at `px, pz` in the same space. */
export function stepCritter(c: Critter, dt: number, px: number, pz: number, free: (x: number, z: number) => boolean): void {
  const d = Math.hypot(c.x - px, c.z - pz)
  c.shy += ((d < 4 ? 1 : 0) - c.shy) * (1 - Math.exp(-3 * dt))
  const way = WAYS[c.kind]
  if (!way || c.stuck > 0 || c.vx || c.vz) return
  c.think -= dt
  c.fright = Math.max(0, c.fright - dt)
  if (d < way.shy) {
    if (c.fright <= 0) c.to = Math.atan2(c.x - px, c.z - pz) + (c.rnd() - 0.5) * 0.8
    c.fright = 0.9
    c.think = 1
  } else if (c.think <= 0) {
    const far = Math.hypot(c.x - c.hx, c.z - c.hz)
    c.going = far > way.leash || c.rnd() < 0.55
    c.to = far > way.leash ? Math.atan2(c.hx - c.x, c.hz - c.z) : c.rnd() * Math.PI * 2
    c.think = 1 + c.rnd() * 3
  }
  const want = c.fright > 0 ? way.run : c.going ? way.walk : 0
  c.speed += (want - c.speed) * (1 - Math.exp(-6 * dt))
  c.yaw += turn(c.yaw, c.to) * (1 - Math.exp(-(c.fright > 0 ? 10 : 3) * dt))
  if (c.speed < 1e-3) return
  const x = c.x + Math.sin(c.yaw) * c.speed * dt
  const z = c.z + Math.cos(c.yaw) * c.speed * dt
  // Never off its ground: at an edge it turns along it, one way and then the
  // other, and stands if there is nowhere.
  if (free(x, z) || !free(c.x, c.z)) {
    c.x = x
    c.z = z
    c.gone += c.speed * dt
  } else {
    c.to = c.yaw + 1.1
    c.speed *= 0.5
  }
}

// ------------------------------------------------------------------ static

/** How near two fleeces, or a fleece and the rail, have to be to stick. */
export const WOOL = 0.86
export const RAIL_WOOL = 0.42
/** Seconds they are stuck, how hard they are thrown, and the seconds before the
 *  wool has another charge in it. */
export const STATIC = { hold: 1.4, zap: 7.5, rest: 8 }

/**
 * Tablo's flock, after `stepCritter` has walked them. Wool is what static is made
 * with: two that run into each other, or one that runs into the rail, stick
 * there, crackling, and are then thrown apart. Returns how many went off this
 * frame, for the sound.
 *
 * `rail` is the distance to the rail in the same space.
 */
export function stepStatic(all: Critter[], dt: number, rail: (x: number, z: number) => number,
  free: (x: number, z: number) => boolean): number {
  let zaps = 0
  for (const c of all) {
    c.spent = Math.max(0, c.spent - dt)
    // Thrown: a slide on the grass, along whatever it meets.
    if (c.vx || c.vz) {
      const x = c.x + c.vx * dt
      const z = c.z + c.vz * dt
      if (free(x, z)) { c.x = x; c.z = z }
      else { c.vx *= -0.35; c.vz *= -0.35 }
      const k = Math.exp(-3.6 * dt)
      c.vx *= k
      c.vz *= k
      if (Math.hypot(c.vx, c.vz) < 0.15) c.vx = c.vz = 0
    }
    if (c.stuck <= 0) continue
    c.stuck -= dt
    if (c.stuck > 0) continue
    c.stuck = 0
    const d = Math.hypot(c.x - c.sx, c.z - c.sz) || 1
    c.vx = ((c.x - c.sx) / d) * STATIC.zap
    c.vz = ((c.z - c.sz) / d) * STATIC.zap
    c.to = c.yaw = Math.atan2(c.vx, c.vz)
    c.spent = STATIC.rest + c.rnd() * 3
    c.think = 1.5
    c.going = false
    c.keen = 0
    zaps++
  }
  const ready = (c: Critter) => c.stuck <= 0 && c.spent <= 0 && !c.vx && !c.vz
  for (let i = 0; i < all.length; i++) {
    const a = all[i]!
    if (!ready(a)) continue
    for (let k = i + 1; k < all.length; k++) {
      const b = all[k]!
      const d = Math.hypot(a.x - b.x, a.z - b.z)
      if (d > WOOL || !ready(b)) continue
      a.stuck = b.stuck = STATIC.hold
      a.sx = b.sx = (a.x + b.x) / 2
      a.sz = b.sz = (a.z + b.z) / 2
      if (d < 0.05) a.sx += 0.05
      a.speed = b.speed = 0
      break
    }
    if (a.stuck > 0 || rail(a.x, a.z) > RAIL_WOOL) continue
    // The nearest of the rail: down its own slope from here.
    const e = 0.05
    const gx = rail(a.x + e, a.z) - rail(a.x - e, a.z)
    const gz = rail(a.x, a.z + e) - rail(a.x, a.z - e)
    const g = Math.hypot(gx, gz) || 1
    a.stuck = STATIC.hold * 0.8
    a.sx = a.x - (gx / g) * rail(a.x, a.z)
    a.sz = a.z - (gz / g) * rail(a.x, a.z)
    a.speed = 0
  }
  return zaps
}

/** Where one goes when it thinks again: often enough to another, or to the rail,
 *  that something happens while somebody is there to see it. Asked before
 *  `stepCritter`, on the frame that would have made its own mind up. */
export function flock(c: Critter, dt: number, all: Critter[], rail: (x: number, z: number) => number): void {
  if (c.think > dt || c.fright > 0 || c.stuck > 0 || c.spent > 0) return
  // Made up its mind, it keeps at it for a while; otherwise it grazes.
  if (c.keen <= 0) {
    if (c.rnd() > 0.25) return
    c.keen = 8
    c.railward = c.rnd() < 0.4
  }
  let best: Critter | null = null
  let d = 7
  for (const o of all) {
    const q = Math.hypot(o.x - c.x, o.z - c.z)
    if (o !== c && o.spent <= 0 && q < d) { d = q; best = o }
  }
  if (best && !c.railward) c.to = Math.atan2(best.x - c.x, best.z - c.z)
  else c.to = Math.atan2(rail(c.x - 0.1, c.z) - rail(c.x + 0.1, c.z), rail(c.x, c.z - 0.1) - rail(c.x, c.z + 0.1))
  c.going = true
  // Long enough to get there, looking again on the way.
  c.think = 1.5 + c.rnd()
  c.keen--
}
