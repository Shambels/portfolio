/**
 * No test framework (CLAUDE.md). The camera turns with the ship now, which
 * closes a loop — the push is read against the camera, the camera chases the
 * heading, the heading chases the push — and the two functions that close it
 * leave a check behind.
 *
 *   node src/camera.check.ts
 */
import assert from 'node:assert/strict'
import { PAN, forwardX, forwardZ, panFrom, steer, stepPan, swing, wide, type Pan } from './camera.ts'

const near = (a: number, b: number, what: string, by = 1e-9) =>
  assert.ok(Math.abs(a - b) < by, `${what}: ${a} is not ${b}`)

const out = { x: 0, z: 0 }
const HEADINGS = [0, 0.7, Math.PI / 2, 2.4, Math.PI, -1.1, -Math.PI / 2, 5.9]

// The world before this change, and the frame the front page cuts to: the
// camera astern at +z, the ship pointed down -z. Every heading below is a
// rotation of this one, so if it is wrong nothing else being right helps.
steer(0, 1, Math.PI, out)
near(out.x, 0, 'forward at the default bearing')
near(out.z, -1, 'forward at the default bearing')
steer(1, 0, Math.PI, out)
near(out.x, 1, 'right at the default bearing')
near(out.z, 0, 'right at the default bearing')

for (const yaw of HEADINGS) {
  // Up the screen is where the camera looks. This is the whole reason the
  // camera turns, and the reason `stick.ts` flips y before it ever gets here.
  steer(0, 1, yaw, out)
  near(out.x, forwardX(yaw), `forward is the bearing at ${yaw}`)
  near(out.z, forwardZ(yaw), `forward is the bearing at ${yaw}`)

  // And right of the screen is right of that, not left of it: the cross product
  // of the look direction with up, in three's right-handed world.
  steer(1, 0, yaw, out)
  near(out.x, -forwardZ(yaw), `right is starboard at ${yaw}`)
  near(out.z, forwardX(yaw), `right is starboard at ${yaw}`)

  // A rotation, so a full push is a full push whichever way it points — the
  // speed is `move`'s length and nothing here may add to it or take from it.
  steer(0.6, -0.8, yaw, out)
  near(Math.hypot(out.x, out.z), 1, `length is kept at ${yaw}`)
}

// The swing takes the short way round, including across the wrap, and never
// overshoots the heading it is chasing. `ds` is the distance advanced along the
// heading this frame — at cruise, 7.5 units a second, a sixtieth is 0.125.
const RATE = 0.45
const MAX = 0.20
const SPIN = 1.7
const DT = 1 / 60
const CRUISE = 7.5 * DT
const BOOST = 7.5 * 2.4 * DT

for (const [from, to] of [[3.0, -3.0], [-3.0, 3.0], [0, 0.2], [1, -1]] as [number, number][]) {
  const err = Math.atan2(Math.sin(to - from), Math.cos(to - from))
  const step = swing(from, to, CRUISE, DT, RATE, MAX, SPIN) - from
  assert.ok(step * err > 0, `swing ${from} -> ${to} turns the wrong way`)
  assert.ok(Math.abs(step) <= Math.abs(err) + 1e-12, `swing ${from} -> ${to} overshoots`)
  assert.ok(Math.abs(step) <= MAX * CRUISE + 1e-12, `swing ${from} -> ${to} breaks the cap`)
  assert.ok(Math.abs(step) <= SPIN * DT + 1e-12, `swing ${from} -> ${to} breaks the ceiling`)
}
near(swing(1.2, 1.2, CRUISE, DT, RATE, MAX, SPIN), 1.2, 'already astern')

// The whole of this change, in one line: a craft that is not advancing does not
// turn the frame. A quarter turn of the hull, held, with no ground covered —
// stopped, shoved sideways out of a shoreline, sliding down the back of a
// roller — and the camera is exactly where it was.
near(swing(1.2, 1.2 + Math.PI / 2, 0, DT, RATE, MAX, SPIN), 1.2, 'a camera that goes nowhere')
for (let i = 0, cam = 1.2; i < 600; i++) {
  cam = swing(cam, 1.2 + Math.PI / 2, 0, DT, RATE, MAX, SPIN)
  near(cam, 1.2, 'ten seconds of standing still')
}

// Held hard left, worst case: the heading sits a quarter turn off the camera
// every frame, which is the fastest the loop can ever be driven. The camera
// must not spin, and the circle the ship draws must be big enough to read as a
// turn rather than as a pirouette. Because the cap is spent per unit travelled,
// that circle is `1 / MAX` — 5 units of radius at cruise *and* under boost,
// about what the biggest landmark's own radius is. It was 11.1 for a pass and
// that is what made coming astern cost a quarter of the island: the hold is
// meant to carve, and a carve this world can finish is a tighter one.
const held = (ds: number) => {
  let cam = Math.PI
  let turned = 0
  for (let i = 0; i < 600; i++) {
    const next = swing(cam, cam + Math.PI / 2, ds, DT, RATE, MAX, SPIN)
    turned += next - cam
    cam = next
  }
  return turned / 10 // radians a second, sustained
}
near(held(CRUISE), MAX * 7.5, 'a held sideways push turns the camera at exactly the cap')
near(7.5 / held(CRUISE), 1 / MAX, 'the sustained carve is 1 / MAX units of radius')
assert.ok(1 / MAX > 4.5, 'the tightest sustained circle is over 4.5 units of radius')

// And the ceiling is what keeps boost from being a pirouette: the same hold at
// 2.4x cruise would be 3.6 rad/s on the per-unit cap alone.
near(held(BOOST), SPIN, 'boost is held at the per-second ceiling')
assert.ok(MAX * 7.5 * 2.4 > SPIN, 'the ceiling would not bind under boost')
assert.ok(MAX * 7.5 < SPIN, 'the ceiling binds at cruise, where the distance cap should govern')

// The pan out on arriving. Standing still it goes all the way, stays, and comes
// home. Charging past, it is cut short. Never a step in where it is or in how
// fast it is going, and never the far side of home.
const visit = (speed: number, dt = DT) => {
  const p = panFrom(0, 0)
  let t = 0
  let most = 0
  let turn = 0
  while (p.mode !== 'off') {
    const was = { k: p.k, v: p.v }
    stepPan(p, speed * t, 0, speed, dt)
    if (p.mode === 'back' && !turn) turn = t
    assert.ok(p.k >= 0 && p.k <= 1.0001, `pan at ${p.k}`)
    // `off` is the last thousandth of it being let go of.
    if ((p.mode as Pan['mode']) !== 'off') assert.ok(Math.abs(p.v - was.v) < 50 * dt, `pan at ${speed}: a jerk of ${(p.v - was.v).toFixed(3)}`)
    assert.ok(Math.abs(p.k - was.k) < 1.6 * dt + 1e-3, `pan at ${speed}: a step of ${(p.k - was.k).toFixed(3)}`)
    most = Math.max(most, p.k)
    t += dt
    assert.ok(t < 20, 'a pan that never comes home')
  }
  return { most, turn, home: t - turn }
}
const still = visit(0)
const cruise = visit(8.85)
const charge = visit(21.2)
assert.ok(still.most > 0.97, `standing still it got ${still.most} of the way`)
assert.ok(cruise.most < still.most && charge.most < cruise.most, 'the sooner he goes, the less it goes out')
assert.ok(cruise.turn < still.turn && charge.turn < cruise.turn, 'and the sooner it turns back')
assert.ok(charge.home < cruise.home && cruise.home < still.home, 'and the faster it comes home')
assert.ok(cruise.most > 0.4, `at cruise it is worth seeing: ${cruise.most}`)
for (const dt of [1 / 30, 1 / 144]) near(visit(0, dt).most, still.most, 'the same at any frame rate', 0.01)
// Under the threshold is not moving.
{
  const p = panFrom(0, 0)
  for (let i = 0; i < 60; i++) stepPan(p, PAN.far * 0.9, 0, 3, DT)
  assert.equal(p.mode, 'out')
}

// And the wide shot has in it what it is for: the island's whole coast and him,
// on a computer's frame, from whichever side and whichever way the camera points.
const half = Math.tan((45 / 2) * (Math.PI / 180))
// With the reading panel down the left of it as well, in what that leaves.
for (const [r, h, left] of [[16, 3.4, 0], [16, 5.4, 0.36], [16, 3.4, 0.45], [40, 23, 0]] as const) {
  for (let yaw = 0; yaw < 6.2; yaw += 0.7) {
    for (let at = 0; at < 6.2; at += 0.5) {
      const him = [Math.cos(at) * (r + 4), Math.sin(at) * (r + 4)] as const
      const o = wide({ x: 0, z: 0, r, h }, him[0], him[1], yaw, half, 16 / 9, { x: 0, y: 0, z: 0, ax: 0, ay: 0, az: 0 }, left)
      const f = [o.ax - o.x, o.ay - o.y, o.az - o.z]
      const len = Math.hypot(...f)
      const [fx, fy, fz] = f.map((v) => v / len) as [number, number, number]
      const flat = Math.hypot(fx, fz)
      const seen = (x: number, y: number, z: number, what: string) => {
        const [dx, dy, dz] = [x - o.x, y - o.y, z - o.z]
        const deep = dx * fx + dy * fy + dz * fz
        const side = (dx * fz - dz * fx) / flat
        const up = dy * flat - ((dx * fx + dz * fz) / flat) * fy
        assert.ok(deep > 0 && Math.abs(up / deep) < half && side / deep < half * (16 / 9) * (1 - 2 * left) && side / deep > -half * (16 / 9),
          `${what} is out of the wide shot: r ${r}, yaw ${yaw.toFixed(1)}, at ${at.toFixed(1)}`)
      }
      for (let q = 0; q < 6.3; q += 0.3) seen(Math.cos(q) * r, 0, Math.sin(q) * r, 'the coast')
      seen(0, h, 0, 'the top')
      seen(him[0], 1, him[1], 'he')
    }
  }
}

console.log('camera: ok')
