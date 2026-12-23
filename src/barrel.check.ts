import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { BREAK, COME, HIGH, REACH, breaker, curl, faceAt, local, roof, surf, waveAt, type Surf } from './barrel.ts'
import { ISLES, RIM_MAX } from './isles.ts'

// Frozen, there is no wave. And it is clear of every coast from end to end.
assert.equal(breaker(BREAK.x, BREAK.z, 0), 0)
const dir = new URL('./content/projects/', import.meta.url)
const lands = [
  ...readdirSync(dir).filter((f) => f.endsWith('.en.mdx')).map((f) => {
    const t = readFileSync(new URL(f, dir), 'utf8')
    const [x, z] = JSON.parse(/^pos: *(.+)$/m.exec(t)![1]!) as [number, number]
    return { x, z, r: Number(/^radius: *(.+)$/m.exec(t)![1]) * (/^landmark: mine/m.test(t) ? 3.4 : 2) }
  }),
  ...ISLES.map((i) => ({ x: i.pos[0], z: i.pos[1], r: i.radius * RIM_MAX })),
]

let top = 0, least = Infinity
for (let t = 0; t < 46; t += 0.1) {
  const w = waveAt(t)
  if (w.on < 0.05) continue
  for (let l = -REACH; l <= REACH; l += 1) {
    const x = BREAK.x + BREAK.ax * l + BREAK.dx * w.p, z = BREAK.z + BREAK.az * l + BREAK.dz * w.p
    const h = breaker(x, z, t)
    top = Math.max(top, h)
    if (h > 0.3) least = Math.min(least, ...lands.map((q) => Math.hypot(x - q.x, z - q.z) - q.r))
    // Never a step in it, along it or across it.
    for (const s of [-3, -0.5, 0.5, 2, 5]) assert.ok(Math.abs(faceAt(w, l + 0.05, s) - faceAt(w, l, s)) < 0.12)
  }
}
assert.ok(top > HIGH * 0.97 && top <= HIGH)
assert.ok(least > 2, `it keeps ${least.toFixed(1)} off the land`)

// Taken as it starts to break, and ridden along at his cruise on the board, it carries him the length
// of the reef, and most of that is in the barrel with his head under it.
const dt = 1 / 60
const o: Surf = { hold: 0, vx: 0, vz: 0, in: false }
let x = 0, z = 0, t = 6.2, inside = 0, rode = 0, low = Infinity
{
  const w = waveAt(t)
  x = BREAK.x + BREAK.ax * (w.b + 3) + BREAK.dx * (w.p + 1.5)
  z = BREAK.z + BREAK.az * (w.b + 3) + BREAK.dz * (w.p + 1.5)
}
for (; t < 20; t += dt) {
  const vx = BREAK.ax * 8.85, vz = BREAK.az * 8.85
  surf(x, z, vx, vz, t, o)
  if (o.hold < 0.3) break
  x += (vx + o.vx) * dt
  z += (vz + o.vz) * dt
  rode += dt
  if (o.in) { inside += dt; low = Math.min(low, roof(x, z, t) - breaker(x, z, t)) }
}
assert.ok(rode > 7, `rode it ${rode.toFixed(1)} s`)
assert.ok(inside > 4, `${inside.toFixed(1)} s in the barrel`)
assert.ok(low > 1.35, `${low.toFixed(2)} m of room`)
// Pointing down it and not along it, it only takes him in.
{
  const w = waveAt(9)
  surf(BREAK.x + BREAK.dx * (w.p + 1), BREAK.z + BREAK.dz * (w.p + 1), 0, 0, 9, o)
  assert.ok(o.hold > 0.8 && Math.abs(Math.hypot(o.vx, o.vz) - COME * o.hold) < 1e-6)
  assert.ok(local(w, BREAK.x + BREAK.dx * w.p, BREAK.z + BREAK.dz * w.p).s === 0 && curl(w, w.b - 3) > 0.9)
}
console.log(`barrel ok — ${rode.toFixed(1)} s along the reef, ${inside.toFixed(1)} of it in the barrel with ${low.toFixed(2)} m over the board`)
