import assert from 'node:assert/strict'
import { AIR_CLEAR, AIR_JUMP, AIR_PUSH, airLeft, pickTrick, stepTrick, tucked, turned, type Trick } from './trick.ts'

/**
 * A jump, a second one `at` seconds into it, and the trick flown to the
 * ground. `floor` is how fast what is under him is coming up, which is a
 * roller. `node src/trick.check.ts`.
 */
function fly(jump: number, g: number, at: number, floor = 0, dt = 1 / 60) {
  let h = 0
  let v = jump
  let bed = 0
  for (let t = 0; t < at; t += dt) { v -= g * dt; h += v * dt }
  if (h < AIR_CLEAR) return null
  v = Math.max(v + AIR_PUSH, AIR_JUMP)
  const trick: Trick = { kind: 'flip', way: 1, p: 0 }
  let secs = 0
  let fastest = 0
  while (h > bed) {
    v -= g * dt
    h += v * dt
    bed += floor * dt
    const was = turned(trick.p)
    stepTrick(trick, dt, airLeft(v, h - bed, g))
    const now = turned(trick.p)
    assert.ok(now >= was, 'a trick that goes back on itself')
    fastest = Math.max(fastest, (now - was) / dt)
    secs += dt
  }
  return { p: trick.p, secs, fastest }
}

// The water's jump and the sand's, pressed again anywhere in them: round by
// the time he is down, and slow enough to be seen.
for (const [name, g, jump] of [['water', 9, 5.2], ['sand', 14, 5.2]] as const) {
  for (let at = 0.06; at < (2 * jump) / g - 0.06; at += 0.02) {
    const r = fly(jump, g, at)
    if (!r) continue
    assert.equal(r.p, 1, `${name}, pressed at ${at.toFixed(2)} s: ${(r.p * 100).toFixed(0)}% round at the landing`)
    assert.ok(r.secs > 0.55, `${name}: ${r.secs.toFixed(2)} s is not long enough for a trick`)
    assert.ok(r.fastest < 3.6, `${name}: ${r.fastest.toFixed(1)} turns a second is a blur`)
  }
}
// Off a roller that is coming up under him at two units a second, and at
// thirty frames a second and at 144.
for (const dt of [1 / 30, 1 / 60, 1 / 144]) {
  const r = fly(5.2, 9, 0.5, 2, dt)!
  assert.equal(r.p, 1, `a rising floor at ${Math.round(1 / dt)} fps: ${r.p}`)
}
// Not off a ripple.
assert.equal(fly(1, 9, 0.1), null)

// A trick ends as it began, and the curves agree with that.
assert.equal(turned(0), 0)
assert.ok(Math.abs(turned(1) - 1) < 1e-12)
assert.ok(tucked(0) === 0 && tucked(1) < 1e-6 && tucked(0.5) === 1)

// Steered, it goes the way he is pushed: right is a heading that falls.
assert.deepEqual(pickTrick(0, 1, false), { kind: 'air', way: -1 })
assert.deepEqual(pickTrick(1, -1, true), { kind: 'air', way: 1 })
// Not steered, three in turn; and never the board alone from under his arm.
assert.equal(new Set([0, 1, 2].map((n) => pickTrick(n, 0, false).kind)).size, 3)
for (let n = 0; n < 6; n++) assert.equal(pickTrick(n, 0, true).kind, 'flip')
// A flick picks, whatever the turn and the stick: across is the spin the way
// steering that way would give, up the backflip, down the kickflip — on foot
// the flip, the one he can do with the board under his arm.
for (let n = 0; n < 3; n++) {
  assert.deepEqual(pickTrick(n, 0, false, 1, 0.2), pickTrick(0, 1, false))
  assert.deepEqual(pickTrick(n, 1, false, -1, 0), { kind: 'air', way: 1 })
  assert.deepEqual(pickTrick(n, 0, false, 0.1, 1), { kind: 'flip', way: 1 })
  assert.deepEqual(pickTrick(n, 0, false, 0, -1), { kind: 'kickflip', way: 1 })
  assert.deepEqual(pickTrick(n, 0, true, 0, -1), { kind: 'flip', way: 1 })
}

console.log('trick: ok')
