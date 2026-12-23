import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { BREAK, HIGH, LASTS, REACH, RIDE_IN, ROUND, breaker, enter, inside, local, point, room, shape, stepRide, surf, waveAt, world, type Point, type Ride, type Shape, type Surf } from './barrel.ts'
import { ISLES, RIM_MAX } from './isles.ts'
import { outAt } from './passing.ts'

const dir = new URL('./content/projects/', import.meta.url)
const lands = [
  ...readdirSync(dir).filter((f) => f.endsWith('.en.mdx')).map((f) => {
    const t = readFileSync(new URL(f, dir), 'utf8')
    const [x, z] = JSON.parse(/^pos: *(.+)$/m.exec(t)![1]!) as [number, number]
    return { x, z, r: Number(/^radius: *(.+)$/m.exec(t)![1]) * (/^landmark: mine/m.test(t) ? 3.4 : 2) }
  }),
  ...ISLES.map((i) => ({ x: i.pos[0], z: i.pos[1], r: i.radius * RIM_MAX })),
]
assert.equal(breaker(BREAK.x, BREAK.z, 0), 0, 'frozen, there is no wave')

// Sixteen metres of it, a long way off everything, and nowhere a step in what floats.
let top = 0, least = Infinity, sloop = Infinity
const at = { x: 0, z: 0 }
for (let t = 0; t < 72; t += 0.25) {
  const w = { ...waveAt(t) }
  if (w.on < 0.05) continue
  for (let l = -REACH; l <= REACH; l += 2) {
    world(w, l, 0, at)
    const h = breaker(at.x, at.z, t)
    top = Math.max(top, h)
    if (h > 0.5) {
      least = Math.min(least, ...lands.map((q) => Math.hypot(at.x - q.x, at.z - q.z) - q.r))
      sloop = Math.min(sloop, Math.hypot(at.x, at.z) - outAt(Math.atan2(at.z, at.x)))
    }
    for (const s of [-40, -20, -6, -0.2, 0.2, 3, 7, 15]) {
      world(w, l, s, at)
      const y = breaker(at.x, at.z, t)
      assert.ok(Number.isFinite(y) && y >= 0 && y <= HIGH + 1e-9)
      assert.ok(Math.abs(breaker(at.x, at.z + 0.05, t) - y) < 0.12)
    }
  }
}
assert.ok(top > HIGH * 0.95)
assert.ok(least > 15 && sloop > 15, `${least.toFixed(0)} off the land and ${sloop.toFixed(0)} off the sloop`)

// The section is one line, all the way round, at every stage of it: no gaps, nothing
// under the sea, and a pipe with room in it where it is one.
const c: Shape = { h: 0, r: 0, hollow: 0, over: 0, spent: 0 }
const p: Point = { s: 0, y: 0, skin: 0 }
const w = { ...waveAt(14) }
for (let l = -REACH; l <= REACH; l += 1) {
  shape(w, l, c)
  let was: Point | null = null
  for (let k = 0; k < ROUND; k++) {
    point(c, k, p)
    assert.ok(Number.isFinite(p.s) && Number.isFinite(p.y) && p.y > -0.01 && p.y <= HIGH + 0.01)
    if (was) assert.ok(Math.hypot(p.s - was.s, p.y - was.y) < 9, `a gap at ${l}, ${k}`)
    was = { ...p }
  }
}
shape(w, w.b - 15, c)
assert.ok(c.over > 0.95 && c.h > 15)
const e = { s: 0, y: 0 }
for (let f = -0.3; f < 1.25; f += 0.01) {
  const a = { ...inside(c, f, e) }, b = { ...inside(c, f + 0.01, e) }
  assert.ok(Math.hypot(a.s - b.s, a.y - b.y) < 0.35, `the wall is all one at ${f.toFixed(2)}`)
}
assert.ok(inside(c, 1.6, e).y > 12, 'and the roof is a long way up')

// Along the face at cruise, either way, the pipe catches him up.
for (const way of [1, -1]) {
  const o: Surf = { hold: 0, vx: 0, vz: 0, in: false, hit: false }
  let t = 11
  const now = waveAt(t)
  world(now, way * (now.b + 22), 14, at)
  let { x, z } = at
  for (; t < 18; t += 1 / 60) {
    const vx = BREAK.ax * 8.85 * way, vz = BREAK.az * 8.85 * way
    surf(x, z, vx, vz, t, o)
    if (o.in) break
    x += (vx + o.vx) / 60
    z += (vz + o.vz) / 60
  }
  assert.ok(o.in, 'it gets him')
  assert.ok(room(t) > 2.5, `${room(t).toFixed(1)} s of it left`)
  const r: Ride = { ...RIDE_IN }
  enter(r, x, z, BREAK.ax * 8.85 * way, BREAK.az * 8.85 * way, t)
  assert.equal(r.dir, way)
  assert.ok(Math.abs(local(waveAt(t), x, z).l) < REACH)
}

/** The whole of a ride, with somebody or nobody steering it. */
const ride = (steer: (r: Ride) => number) => {
  const r: Ride = { ...RIDE_IN }
  enter(r, BREAK.x + 10, BREAK.z + 20, 0, 9, 11)
  let world = 0, fast = 0, slow = 9
  while (r.mode === 'in' && r.t < 60) {
    stepRide(r, 1 / 60, steer(r))
    world += r.slow / 60
    fast = Math.max(fast, r.v)
    slow = Math.min(slow, r.v)
  }
  return { mode: r.mode as string, t: r.t, world, fast, slow, u: r.u, left: room(11) }
}
const left = ride(() => 0)
assert.equal(left.mode, 'out', 'left alone, he makes it')
assert.ok(left.u < -15, 'only just')
assert.ok(Math.abs(left.t - LASTS) < 0.1 && left.world < left.left, 'and the wave lasts as long as he does')
const high = ride(() => 1)
assert.ok(high.mode === 'fell' && high.t < 8, 'straight up it, the lip has him')
assert.ok(high.slow < 0.8, 'and he slows as he goes up')
const stuck = ride((r) => (r.f < 0.95 ? 1 : -0.4))
assert.equal(stuck.mode, 'fell', 'hanging about at the top, it is the white water')
assert.equal(ride(() => -1).mode, 'fell', 'and so it is on the flat')
let way = -1
const pump = ride((r) => { if (r.f < 0.12) way = 1; else if (r.f > 0.7) way = -1; return way })
assert.ok(pump.mode === 'out' && pump.u > left.u && pump.fast > 1.2, 'up and down it, he is quicker')

const out: Ride = { ...RIDE_IN, mode: 'out', u: -10 }
while (out.mode === 'out') stepRide(out, 1 / 60, 0)
assert.ok(out.u > 12, `out of the mouth, ${out.u.toFixed(0)} m past it`)
console.log(`barrel ok — ${top.toFixed(0)} m high, ${least.toFixed(0)} m off the land; ${left.t.toFixed(0)} s inside, ${(left.world).toFixed(1)} of the world's`)
