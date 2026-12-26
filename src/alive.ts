/**
 * What is alive in the world besides him, as arithmetic: the gulls, the
 * dolphins, what floats loose on the sea, the prints in the sand and the
 * fireworks. No three and no content, so `alive.check.ts` runs it in
 * node; `Life.tsx` draws it. Not `life.ts`: macOS cannot tell that from
 * `Life.tsx`, and `import './Life'` gets this file.
 */

const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v)

// ------------------------------------------------------------------- gulls

/** How near he has to come for a flock to go up, how far off for it to come
 *  down again, and how long it waits before it does. */
export const SPOOK = 7
export const SETTLE_FAR = 16
export const SETTLE_AFTER = 4
const RISE = 1.6 // seconds from the ground to circling height

export type Flock = {
  x: number
  z: number
  /** 0 standing, 1 up. */
  up: number
  flying: boolean
  away: number
  /** Seconds since it last went up. */
  t: number
}

export const makeFlock = (x: number, z: number): Flock => ({ x, z, up: 0, flying: false, away: 0, t: 0 })

/** True on the frame the flock takes off, which is when it cries. */
export function stepFlock(f: Flock, dt: number, x: number, z: number): boolean {
  const d = Math.hypot(x - f.x, z - f.z)
  let took = false
  if (d < SPOOK) {
    if (!f.flying) { f.flying = took = true; f.t = 0 }
    f.away = 0
  } else if (f.flying) {
    f.away = d > SETTLE_FAR ? f.away + dt : 0
    if (f.away > SETTLE_AFTER) f.flying = false
  }
  f.t += dt
  f.up = clamp(f.up + (f.flying ? dt / RISE : -dt / (RISE * 1.8)), 0, 1)
  return took
}

/** `flap` and `tip` are the arm's angle and the hand's over the level, `look` which way its head
 *  is turned from the way it stands, and `roll` its bank. */
export type Bird = { x: number; y: number; z: number; yaw: number; flap: number; tip: number; look: number; roll: number; air: number }
/** A number for bird `i` in its `n`th while, and the same one every time. */
const whim = (i: number, n: number) => { const v = Math.sin(i * 12.9898 + n * 78.233) * 43758.5453; return v - Math.floor(v) }

/**
 * Bird `i` of a flock, as an offset from the flock's own spot: standing in a
 * loose huddle at 0, wheeling over it at 1, and on the way between.
 */
export function bird(f: Flock, i: number, clock: number, out: Bird): Bird {
  const a = i * 2.4
  const r = 0.5 + (i % 4) * 0.42
  const gx = Math.cos(a) * r
  const gz = Math.sin(a) * r
  // Each leaves a moment after the last.
  const k = clamp(f.up * 1.4 - (i % 5) * 0.09, 0, 1)
  const e = k * k * (3 - 2 * k)
  const w = 0.55 + (i % 3) * 0.08
  const th = a + clock * w
  const R = 3.5 + (i % 4) * 1.1
  const fx = Math.cos(th) * R
  const fz = Math.sin(th) * R
  out.x = gx + (fx - gx) * e
  out.z = gz + (fz - gz) * e
  // No higher than the camera can see: it looks a little down.
  out.y = e * (1.7 + (i % 3) * 0.5 + Math.sin(clock * 1.3 + i) * 0.3)
  // Along the circle when up, any old way when down, and between them the short way round.
  const flown = Math.atan2(-Math.sin(th), Math.cos(th)), stood = a * 1.7
  const off = Math.atan2(Math.sin(flown - stood), Math.cos(flown - stood))
  out.yaw = stood + off * Math.min(1, e * 4)
  out.air = e
  // Into the turn, on the way round.
  out.roll = 0.32 * e * e
  // Beating hard on the way up; once there a few beats now and then and a glide between. The
  // hand comes after the arm, or it is a plank and not a wing.
  const climbing = 1 - clamp((e - 0.75) * 4, 0, 1)
  const some = clamp(Math.sin(clock * 0.55 + i * 2.1) * 2.5 - 0.3, 0, 1)
  const much = climbing * 0.75 + (1 - climbing) * (0.03 + 0.4 * some)
  const beat = clock * 13 + i * 1.9
  out.flap = 0.14 + Math.sin(beat) * much
  out.tip = -0.1 + Math.sin(beat - 0.85) * much * 1.2
  // Standing, it looks one way and then another, a quick turn and a while.
  const s = clock / 2.3 + i * 0.37, n = Math.floor(s)
  const go = clamp((s - n) * 9, 0, 1)
  out.look = (whim(i, n - 1) * (1 - go) + whim(i, n) * go - 0.5) * 2.2
  return out
}

// ---------------------------------------------------------------- dolphins

/** Under this he is pottering, and nothing comes to look. */
export const POD_SPEED = 4.5
const JOIN = 1.5 // seconds of open water at speed before they come
const LEAP = 1.25 // seconds in the air
const CYCLE = 3.1 // and between one leap and the next

export type Pod = { wait: number; with: boolean; t: number }
export const makePod = (): Pod => ({ wait: 0, with: false, t: 0 })

export function stepPod(p: Pod, dt: number, speed: number, open: boolean): void {
  const want = open && speed > POD_SPEED
  p.wait = want ? p.wait + dt : 0
  if (!p.with && p.wait > JOIN) { p.with = true; p.t = 0 }
  if (p.with) {
    p.t += dt
    // They leave between leaps, never out of the middle of one.
    if ((!open || speed < 1.5) && !leaping(p.t, 0) && !leaping(p.t, 1) && !leaping(p.t, 2)) p.with = false
  }
}

const phase = (t: number, i: number) => ((t + i * 0.55) % CYCLE) / LEAP
export const leaping = (t: number, i: number) => phase(t, i) < 1

/** Where dolphin `i` is beside him: across and along his heading, how far out
 *  of the water, and its nose's pitch. Under it between leaps. */
export function dolphin(t: number, i: number, out: { side: number; along: number; y: number; pitch: number }) {
  const u = phase(t, i)
  out.side = [-2.6, 2.9, -4.2][i]!
  out.along = [1.6, 0.4, -1.4][i]! + Math.sin(t * 0.7 + i * 2) * 0.6
  if (u < 1) {
    out.y = Math.sin(u * Math.PI) * 1.5 - 0.25
    out.pitch = Math.atan(Math.cos(u * Math.PI) * 1.1)
  } else {
    out.y = -1.2
    out.pitch = 0
  }
  return out
}

/** One of them as it goes: where, which way, how fast, and whether it is up. */
export type Leaper = { x: number; z: number; yaw: number; v: number; up: boolean }

/**
 * In the water a dolphin is wherever it should be beside him, `x, z` and `yaw`. Out
 * of it there is nothing to turn against, so it keeps the heading and the speed it
 * left with until it is back, whatever he does meanwhile. Under again, it can be
 * anywhere: nobody sees it get there.
 */
export function stepLeaper(l: Leaper, dt: number, up: boolean, x: number, z: number, yaw: number, v: number): void {
  if (up && l.up) {
    l.x += Math.sin(l.yaw) * l.v * dt
    l.z += Math.cos(l.yaw) * l.v * dt
  } else Object.assign(l, { x, z, yaw, v })
  l.up = up
}

// ---------------------------------------------------------- flying fish

/** So many go up at once, off the bow of whoever is going fast enough. */
export const SCHOOL = 9
const STARTLE = 6
const AGAIN = [5, 11] as const
export type Fish = Leaper & { t: number; life: number }
export type School = { wait: number; fish: Fish[] }
export const makeSchool = (): School => ({ wait: 3, fish: Array.from({ length: SCHOOL }, () => ({ x: 0, z: 0, yaw: 0, v: 0, up: false, t: 9, life: 1 })) })

/** `open` is whether there is water ahead of him, as far as they go. True on the
 *  frame they leave it. */
export function stepSchool(s: School, dt: number, x: number, z: number, yaw: number, speed: number, open: boolean, rand: () => number): boolean {
  for (const f of s.fish) {
    f.t += dt
    f.up = f.t >= 0 && f.t < f.life
    // Straight on, as anything is in the air, and slower as it goes.
    if (f.up) {
      const v = f.v * (1 - 0.35 * (f.t / f.life))
      f.x += Math.sin(f.yaw) * v * dt
      f.z += Math.cos(f.yaw) * v * dt
    }
  }
  if (speed < STARTLE || !open) { s.wait = Math.max(s.wait, 1.2); return false }
  s.wait -= dt
  if (s.wait > 0) return false
  s.wait = AGAIN[0] + rand() * (AGAIN[1] - AGAIN[0])
  const side = rand() < 0.5 ? 1 : -1
  s.fish.forEach((f, i) => {
    const ahead = 2.6 + rand() * 2.2, out = side * (0.9 + rand() * 1.6)
    f.x = x + Math.sin(yaw) * ahead + Math.cos(yaw) * out
    f.z = z + Math.cos(yaw) * ahead - Math.sin(yaw) * out
    // Away from him, fanned, and faster than he is or he would run them over.
    f.yaw = yaw + side * (0.32 + rand() * 0.55)
    f.v = speed + 0.8 + rand() * 2
    f.life = 1.1 + rand() * 0.9
    f.t = -i * 0.05 * rand()
  })
  return true
}
/** How far over the water: up at once, and a long flat glide back to it. */
export const glide = (f: Fish) => {
  const u = f.t / f.life
  return u <= 0 || u >= 1 ? -1 : Math.min(1, u * 5) * (1 - u ** 3) * 0.62
}

// ------------------------------------------------------------- what floats

/** A buoy or a crate: home, where it has been knocked to, and its drift. */
export type Float = {
  hx: number; hz: number
  x: number; z: number
  vx: number; vz: number
  yaw: number; w: number
  r: number
  /** Seconds since it was last hit. */
  idle: number
}

export const HOME_AFTER = 9

export const makeFloat = (x: number, z: number, r: number): Float =>
  ({ hx: x, hz: z, x, z, vx: 0, vz: 0, yaw: x * 1.7, w: 0, r, idle: HOME_AFTER })

/**
 * The floats against the hull — a disc of `hr` — and each other, on the flat:
 * their height is the sea's and is read where they are drawn. Returns how hard
 * the hull hit, 0 for not at all. The hull is not slowed: it is a hundred times
 * the weight of anything here.
 */
export function stepFloats(all: Float[], dt: number, x: number, z: number, vx: number, vz: number,
  hr: number, low: boolean): number {
  let hit = 0
  for (const f of all) {
    f.idle += dt
    if (low) {
      const dx = f.x - x
      const dz = f.z - z
      const d = Math.hypot(dx, dz)
      const gap = d - (hr + f.r)
      if (gap < 0) {
        const nx = d > 1e-6 ? dx / d : 1
        const nz = d > 1e-6 ? dz / d : 0
        f.x -= nx * gap
        f.z -= nz * gap
        const vn = (f.vx - vx) * nx + (f.vz - vz) * nz
        if (vn < 0) {
          f.vx -= 1.35 * vn * nx
          f.vz -= 1.35 * vn * nz
          f.w += (vx * nz - vz * nx) * 0.5
          hit = Math.max(hit, Math.min(-vn / 7, 1))
        }
        f.idle = 0
      }
    }
  }
  for (let i = 0; i < all.length; i++) for (let k = i + 1; k < all.length; k++) {
    const a = all[i]!
    const b = all[k]!
    const dx = b.x - a.x
    const dz = b.z - a.z
    const d = Math.hypot(dx, dz)
    const gap = d - (a.r + b.r)
    if (gap >= 0 || d < 1e-6) continue
    const nx = dx / d
    const nz = dz / d
    a.x += (nx * gap) / 2; a.z += (nz * gap) / 2
    b.x -= (nx * gap) / 2; b.z -= (nz * gap) / 2
    const vn = (b.vx - a.vx) * nx + (b.vz - a.vz) * nz
    if (vn < 0) {
      a.vx += vn * nx * 0.7; a.vz += vn * nz * 0.7
      b.vx -= vn * nx * 0.7; b.vz -= vn * nz * 0.7
      a.idle = Math.min(a.idle, b.idle); b.idle = a.idle
    }
  }
  const drag = Math.exp(-1.1 * dt)
  for (const f of all) {
    f.x += f.vx * dt
    f.z += f.vz * dt
    f.yaw += f.w * dt
    f.vx *= drag; f.vz *= drag; f.w *= drag
    // Left alone long enough, it drifts back to where it was moored.
    if (f.idle > HOME_AFTER) {
      const k = 1 - Math.exp(-0.5 * dt)
      f.x += (f.hx - f.x) * k
      f.z += (f.hz - f.z) * k
    }
  }
  return hit
}

// ------------------------------------------------------------------ prints

export const PRINTS_MAX = 72
export const PRINT_LIFE = 14
export type Print = { x: number; z: number; yaw: number; age: number }
export type Trail = { all: Print[]; next: number }

export const makeTrail = (): Trail => ({
  all: Array.from({ length: PRINTS_MAX }, () => ({ x: 0, z: 0, yaw: 0, age: PRINT_LIFE })),
  next: 0,
})

/** `foot` is where one has just come down on something that takes a print, and which
 *  way it points; null on every other frame. */
export function stepTrail(t: Trail, dt: number, foot: { x: number; z: number; yaw: number } | null): void {
  for (const p of t.all) p.age += dt
  if (!foot) return
  Object.assign(t.all[t.next]!, foot, { age: 0 })
  t.next = (t.next + 1) % PRINTS_MAX
}

// --------------------------------------------------------------- fireworks

export const BURSTS = 7
export const SPARKS = 56
export const SHOW = 8.5 // seconds, start to the last spark gone

/** Spark `k` of burst `b`, `t` seconds into the show, from the show's own
 *  centre. False while there is nothing of it to draw. */
export function spark(b: number, k: number, t: number, out: { x: number; y: number; z: number; s: number }): boolean {
  const age = t - b * 0.95
  if (age < 0 || age > 2.2) return false
  // An even spread over a sphere, the golden angle round it.
  const up = 1 - (2 * (k + 0.5)) / SPARKS
  const round = Math.sqrt(1 - up * up)
  const a = k * 2.39996
  const reach = 5.5 * (1 - Math.exp(-2.6 * age))
  out.x = ((b * 7) % 11) - 5 + Math.cos(a) * round * reach
  out.y = 2.6 + ((b * 5) % 7) * 0.35 + up * reach - 0.8 * age * age
  out.z = ((b * 13) % 9) - 4 + Math.sin(a) * round * reach
  out.s = (1 - age / 2.2) * (0.7 + 0.3 * Math.sin(k + age * 20))
  return true
}

// ------------------------------------------------------------------ slalom

export const GATES = 6
export const GATE_GAP = 10
/** Seconds added for a buoy passed on the wrong side, or too wide of it. */
export const PENALTY = 3
/** How close to a buoy is on neither side of it, and how wide is past it. */
const NEAR = 0.8
const WIDE = 7

/** Buoy `i` stands `i * GATE_GAP` along `(ux, uz)` from the first. */
export type Course = { x: number; z: number; ux: number; uz: number }

/**
 * A straight run of open water for it, the nearest to `(sx, sz)` and then the
 * nearest to `bearing` (a yaw: 0 is +z), with room to weave and to run in and
 * out. `free` says what is open water. Null if there is none.
 */
export function layCourse(sx: number, sz: number, bearing: number, free: (x: number, z: number) => boolean): Course | null {
  for (const d of [16, 22, 28, 36]) {
    for (let k = 0; k < 24; k++) {
      const a = bearing + ((k + 1) >> 1) * (k % 2 ? 1 : -1) * (Math.PI / 12)
      const ux = Math.sin(a)
      const uz = Math.cos(a)
      const c = { x: sx + ux * d, z: sz + uz * d, ux, uz }
      let ok = true
      for (let along = -8; ok && along <= (GATES - 1) * GATE_GAP + 8; along += 3) {
        for (const lat of [-9, -4.5, 0, 4.5, 9]) ok &&= free(c.x + ux * along - uz * lat, c.z + uz * along + ux * lat)
      }
      if (ok) return c
    }
  }
  return null
}

/** The same buoys, counted from the last to the first. */
export const reversed = (c: Course): Course =>
  ({ x: c.x + c.ux * (GATES - 1) * GATE_GAP, z: c.z + c.uz * (GATES - 1) * GATE_GAP, ux: -c.ux, uz: -c.uz })

/** `back` is a run that was started from the far end. `next` and `side` are
 *  counted along the run, whichever way it goes. */
export const makeSlalom = () => ({
  running: false, back: false, next: 0, side: 1, t: 0, missed: 0, x: Infinity, z: Infinity,
})
export type Slalom = ReturnType<typeof makeSlalom>

/** Which side of the next buoy to pass: they alternate from the first. */
export const wanted = (s: Slalom) => (s.next % 2 ? -s.side : s.side)
/** Which buoy of the course that next one is. */
export const buoyOf = (s: Slalom) => (s.back ? GATES - 1 - s.next : s.next)

/**
 * One frame of a run. It starts by passing the buoy at either end, inward, on
 * either side, and each after it wants the other side. `time` is the run so far, penalties
 * apart. Turning back, straying or jumping across the map abandons it.
 */
export function stepSlalom(s: Slalom, course: Course, dt: number, x: number, z: number): 'start' | 'gate' | 'miss' | 'done' | 'off' | null {
  const on = (c: Course, px: number, pz: number) => ({
    along: (px - c.x) * c.ux + (pz - c.z) * c.uz, lat: -(px - c.x) * c.uz + (pz - c.z) * c.ux,
  })
  const jumped = !(Math.hypot(x - s.x, z - s.z) <= 6)
  const from = { x: s.x, z: s.z }
  Object.assign(s, { x, z })
  const far = reversed(course)
  // Waiting for a run, it is the end he is nearer that he can start from.
  if (!s.running) s.back = on(course, x, z).along > ((GATES - 1) * GATE_GAP) / 2
  const c = s.back ? far : course
  const { along, lat } = on(c, x, z)
  const was = jumped ? { along, lat } : on(c, from.x, from.z)
  if (s.running) s.t += dt
  if (s.running && (jumped || along < -6 || Math.abs(lat) > WIDE * 2 || s.t > 90)) {
    s.running = false
    return 'off'
  }
  const at = (s.running ? s.next : 0) * GATE_GAP
  if (jumped || !(was.along < at && along >= at)) return null
  const cross = was.lat + (lat - was.lat) * ((at - was.along) / (along - was.along))
  if (!s.running) {
    if (Math.abs(cross) < NEAR || Math.abs(cross) > WIDE) return null
    Object.assign(s, { running: true, next: 1, side: Math.sign(cross), t: 0, missed: 0 })
    return 'start'
  }
  const ok = cross * wanted(s) >= NEAR && Math.abs(cross) <= WIDE
  if (!ok) s.missed++
  if (++s.next === GATES) {
    s.running = false
    return 'done'
  }
  return ok ? 'gate' : 'miss'
}
