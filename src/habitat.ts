import { BERG_PROFILE, FLOATS, apronWeight, bergProfile, onIce } from './berg.ts'
import { hull2d, profileAt, fractionAt, profileOf, rampRun, seedOf, RAMPS, type Poly } from './plateau.ts'
import { APPLIANCES, railDistance } from './tablo.ts'

/**
 * What lives on the project islands: what grows and stands on each, where, and
 * what its animals do. Keyed on `landmark`, like `VOICES` in `Sound.tsx`, and
 * everything on an island comes from what its project is about: penguins and an
 * igloo on the berg, brushes planted like bulrushes round the easel, cows in
 * the field the saucer drew in, parrots on the books beside the RAG cabinet.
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
export type Habitat = {
  items: Item[]
  homes: Home[]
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
  igloo: 1.05, snowman: 0.42, bale: 0.6, mast: 0.2, books: 0.42, pot: 0.26, cooler: 0.3,
}

const FLOWERS = 5 // colours a flower comes in, `Wildlife.tsx`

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
  const taken: [number, number, number][] = []
  const roomy = (x: number, z: number, r: number) => taken.every(([a, b, q]) => Math.hypot(x - a, z - b) > r + q)
  const add = (kind: string, x: number, z: number, r: number, size = 1, yaw = rnd() * Math.PI * 2) => {
    items.push({ kind, x, y: height(x, z), z, yaw, s: size, tint: Math.floor(rnd() * FLOWERS) })
    if (r) taken.push([x, z, r])
  }

  // Three belts. The green runs to where the grass does (`Islands.tsx` turns it
  // to sand 0.3 over the water, which is 0.15 under the plateau), the sand from
  // there to the wash. On the berg they are the snow and the rink.
  type Belt = 'green' | 'sand' | 'snow' | 'rink'
  const within = (belt: Belt, x: number, z: number) => {
    const h = height(x, z)
    if (belt === 'green') return h > -0.12
    if (belt === 'sand') return h < -0.2 && h > -0.4
    const [dx, dz] = out(x, z)
    const f = fractionAt(R, seed, dx, dz)
    return belt === 'snow' ? !onIce(f) && f < BERG_PROFILE[1]![0]
      : f > 0.6 && f < 0.5 + apronWeight(Math.atan2(dz, dx), facing) * 1.2
  }
  const reach = R * (ice ? 2 : 1)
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

  switch (shape) {
    case FLOATS: {
      const camp = stand('igloo', -1.25, 0.75, 1.5, 'rink', 0.2)
      stand('snowman', 1.25, 0.6, 0.6, 'rink', 0)
      stand('fishing', 0.85, 1.05, 1.1, 'rink')
      strew('shard', 9, 'rink', 0.7, [0.6, 1.5], (x, z) => z < 1 || Math.abs(x) > 9)
      strew('drift', 14, 'rink', 0.6, [0.5, 1.3])
      live('penguin', 7, 'rink', 0.5, near(camp, 5.5))
      live('surfpenguin', 1, 'rink', 0.5, (_x, z) => z > 4)
      live('seal', 2, 'rink', 1.2, (x) => Math.abs(x) > 5)
      break
    }
    case 'easel':
      strew('brush', 16, 'green', 0.24, [0.7, 1.25])
      strew('puddle', 9, 'green', 0.55, [0.6, 1.2])
      strew('pot', 4, 'green', 0.35)
      strew('flower', 34, 'green', 0.14)
      live('snail', 4, 'green')
      live('butterfly', 7, 'green', 0.4)
      break
    case 'board':
      strew('toadstool', 14, 'green', 0.22, [0.6, 1.5])
      strew('bush', 6, 'green', 0.5, [0.7, 1.1])
      strew('flower', 14, 'green', 0.14, [0.6, 0.9])
      stand('hole', 0.6, 0.55, 0.4)
      homes.push({ kind: 'bookworm', x: items[items.length - 1]!.x, z: items[items.length - 1]!.z, yaw: 0.6 })
      live('rabbit', 5, 'green')
      break
    case 'ramp':
      stand('umbrella', 1.1, 0.62, 1.2)
      stand('cooler', 1.35, 0.62, 0.4)
      strew('agave', 8, 'green', 0.45, [0.7, 1.3])
      strew('flower', 16, 'green', 0.14)
      strew('starfish', 7, 'sand', 0.2)
      live('flamingo', 5, 'green', 0.6, (x) => x > 0 || Math.abs(x) > 4)
      live('crab', 6, 'sand', 0.4)
      break
    case 'sudoku': {
      // The field: rows of it, as it is sown, and the picture in the middle.
      for (let x = -reach; x <= reach; x += 0.42) for (let z = -reach; z <= reach; z += 0.3) {
        const px = x + (rnd() - 0.5) * 0.1
        const pz = z + (rnd() - 0.5) * 0.16
        // Trodden down in front, where he comes in, and round the bales.
        if (!within('green', px, pz) || !clear(shape, px, pz, 1.1) || (pz > 0 && Math.abs(px) < 2.4)) continue
        add('wheat', px, pz, 0, 0.8 + rnd() * 0.4)
      }
      for (const b of [-0.75, 1.15, 2.5]) {
        const p = stand('bale', b, 0.6, 0.75, 'green')
        for (let i = items.length - 1; i >= 0; i--) if (items[i]!.kind === 'wheat' && near(p, 0.95)(items[i]!.x, items[i]!.z)) items.splice(i, 1)
      }
      live('cow', 3, 'green', 0.9)
      if (homes[0]) homes[0].kind = 'taken'
      break
    }
    case 'tablo':
      stand('mast', 2.5, 0.66, 0.7)
      strew('bulb', 16, 'green', 0.3)
      strew('bush', 12, 'green', 0.5, [0.6, 1.2])
      strew('flower', 14, 'green', 0.14)
      live('sheep', 6, 'green', 0.8)
      if (homes.length) homes[homes.length - 1]!.kind = 'electricsheep'
      break
    case 'keys':
      strew('sunflower', 26, 'green', 0.32, [0.75, 1.25], (_x, z) => z < 1.5)
      strew('flower', 30, 'green', 0.14, [0.8, 1.1], (_x, z) => z > 1.5)
      live('cat', 1, 'green', 0.6, (x, z) => z > 3.2 && Math.abs(x) < 5)
      live('butterfly', 8, 'green', 0.4)
      break
    case 'rag': {
      for (const b of [-0.9, -0.35, 0.4, 0.95, 2.4]) {
        const p = stand('books', b, 0.5, 0.7)
        homes.push({ kind: 'parrot', x: p[0], z: p[1], yaw: b })
      }
      strew('fern', 14, 'green', 0.4, [0.7, 1.2])
      strew('toadstool', 10, 'green', 0.22, [0.6, 1.2])
      strew('page', 12, 'green', 0.3)
      live('plane', 4, 'green', 0.4, (_x, z) => z > 2)
      break
    }
  }
  if (!ice) {
    if (shape !== 'sudoku') strew('tuft', 44, 'green', 0.12, [0.7, 1.4])
    strew('pebble', 16, 'sand', 0.12, [0.5, 1.4])
    strew('shell', 7, 'sand', 0.12)
    strew('driftwood', 2, 'sand', 0.6)
  }

  const walls = items.flatMap((i) => {
    const r = SOLID[i.kind]
    if (!r) return []
    return [hull2d(Array.from({ length: 8 }, (_, k) => ({
      x: i.x + Math.cos((k / 8) * Math.PI * 2) * r * i.s, z: i.z + Math.sin((k / 8) * Math.PI * 2) * r * i.s,
    })))]
  })
  const blocks = items.flatMap((i) => SOLID[i.kind] ? [[i.x, i.z, SOLID[i.kind]! * i.s + 0.25] as const] : [])
  const free = (x: number, z: number) =>
    (ice ? within('rink', x, z) : within('green', x, z) || within('sand', x, z))
    && clear(shape, x, z, 0.15) && blocks.every(([a, b, r]) => Math.hypot(x - a, z - b) > r)
  return { items, homes, walls, height, free }
}

// ---------------------------------------------------------------- the animals

/** How each lives: its pace and its pace when he is too near, how near that
 *  is, and how far from home it goes. */
export const WAYS: Record<string, { walk: number; run: number; shy: number; leash: number } | undefined> = {
  penguin: { walk: 0.35, run: 3.2, shy: 3, leash: 3.5 },
  surfpenguin: { walk: 0.3, run: 3.6, shy: 2.6, leash: 5 },
  rabbit: { walk: 0.7, run: 3, shy: 3.4, leash: 3 },
  crab: { walk: 0.4, run: 2.2, shy: 2.6, leash: 2.5 },
  snail: { walk: 0.03, run: 0.03, shy: 0, leash: 0.8 },
  cow: { walk: 0.25, run: 1, shy: 1.6, leash: 1.5 },
  sheep: { walk: 0.35, run: 2, shy: 2.6, leash: 2 },
  electricsheep: { walk: 0.35, run: 2, shy: 2.6, leash: 2 },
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
  rnd: () => number
}

export const makeCritter = (h: Home, i: number): Critter => ({
  ...h, hx: h.x, hz: h.z, to: h.yaw, think: i * 0.7 % 3, going: false, fright: 0, gone: i, speed: 0, shy: 0, rnd: random(i + 7),
})

const turn = (a: number, b: number) => Math.atan2(Math.sin(b - a), Math.cos(b - a))

/** One frame of one of them, with the visitor at `px, pz` in the same space. */
export function stepCritter(c: Critter, dt: number, px: number, pz: number, free: (x: number, z: number) => boolean): void {
  const d = Math.hypot(c.x - px, c.z - pz)
  c.shy += ((d < 4 ? 1 : 0) - c.shy) * (1 - Math.exp(-3 * dt))
  const way = WAYS[c.kind]
  if (!way) return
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
