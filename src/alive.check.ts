import assert from 'node:assert/strict'
import {
  BURSTS, GATES, GATE_GAP, HOME_AFTER, buoyOf, layCourse, makeSlalom, reversed, stepSlalom, PRINT_LIFE, PRINTS_MAX, SETTLE_AFTER, SHOW, SPARKS, SPOOK, bird, dolphin, leaping, makeFlock,
  makeFloat, makePod, makeTrail, spark, stepFloats, stepFlock, stepLeaper, stepPod, stepTrail, type Bird, glide, makeSchool, stepSchool,
} from './alive.ts'

const dt = 1 / 60
const run = (secs: number, f: () => void) => { for (let t = 0; t < secs; t += dt) f() }

// A flock stands, goes up once when he comes near, and lands after he has gone.
const flock = makeFlock(0, 0)
const b: Bird = { x: 0, y: 0, z: 0, yaw: 0, flap: 0, tip: 0, look: 0, roll: 0, air: 0 }
assert.equal(bird(flock, 3, 1, b).y, 0)
let cries = 0
run(3, () => { if (stepFlock(flock, dt, SPOOK - 1, 0)) cries++ })
assert.equal(cries, 1)
assert.equal(flock.up, 1)
assert.ok(bird(flock, 3, 4, b).y > 1)
// No joint of it goes further than one does, and it never turns round between two frames.
{
  const g = makeFlock(0, 0)
  let was = bird(g, 2, 0, b).yaw
  for (let t = 0; t < 20; t += dt) {
    stepFlock(g, dt, t < 8 ? 1 : 100, 0)
    bird(g, 2, t, b)
    assert.ok(Math.abs(b.flap) < 1.1 && Math.abs(b.tip) < 1.2 && Math.abs(b.look) < 1.2)
    assert.ok(Math.abs(Math.atan2(Math.sin(b.yaw - was), Math.cos(b.yaw - was))) < 0.35, `turned ${(b.yaw - was).toFixed(2)} at ${t.toFixed(1)} s`)
    was = b.yaw
  }
}
run(SETTLE_AFTER + 6, () => { stepFlock(flock, dt, 100, 0) })
assert.equal(flock.up, 0)

// Dolphins come to speed in open water, and only leave between leaps.
const pod = makePod()
run(1, () => stepPod(pod, dt, 2, true))
assert.ok(!pod.with)
run(2, () => stepPod(pod, dt, 7.5, true))
assert.ok(pod.with)
const d = { side: 0, along: 0, y: 0, pitch: 0 }
run(8, () => {
  const was = pod.with
  stepPod(pod, dt, 0, false)
  if (was && !pod.with) for (let i = 0; i < 3; i++) assert.ok(!leaping(pod.t, i) && dolphin(pod.t, i, d).y < -1)
})
assert.ok(!pod.with)

// Out of the water one goes straight on, however hard he turns; under it, it is beside him.
{
  const l = { x: 0, z: 0, yaw: 0, v: 0, up: false }
  stepLeaper(l, dt, true, 1, 2, 0, 8)
  for (let t = 0; t < 1.2; t += dt) {
    const was = { ...l }
    stepLeaper(l, dt, true, 50, 50, t * 3, 2)
    assert.equal(l.yaw, 0)
    assert.ok(Math.abs(l.x - was.x) < 1e-9 && Math.abs(l.z - was.z - 8 * dt) < 1e-9)
  }
  stepLeaper(l, dt, false, 50, 50, 1, 2)
  assert.deepEqual([l.x, l.z, l.yaw], [50, 50, 1])
}

// A float is knocked the way it was hit, and finds its way home.
const f = makeFloat(2, 0, 0.3)
let x = 0
let hardest = 0
run(0.5, () => { x += 6 * dt; hardest = Math.max(hardest, stepFloats([f], dt, x, 0, 6, 0, 0.6, true)) })
assert.ok(hardest > 0.5 && f.x > 3)
run(HOME_AFTER + 14, () => { stepFloats([f], dt, 100, 0, 0, 0, 0.6, true) })
assert.ok(Math.abs(f.x - 2) < 0.05)
// And not from over its head.
assert.equal(stepFloats([f], dt, f.x, f.z, 6, 0, 0.6, false), 0)

// Prints: one a footfall, where it fell, gone in the end.
const trail = makeTrail()
for (let i = 0; i < PRINTS_MAX + 3; i++) stepTrail(trail, dt, { x: i % 2 ? 0.1 : -0.1, z: i, yaw: 0 })
assert.ok(trail.next === 3 && trail.all[2]!.z === PRINTS_MAX + 2 && trail.all[3]!.z === 3, 'the oldest goes first')
run(PRINT_LIFE, () => stepTrail(trail, dt, null))
assert.ok(trail.all.every((p) => p.age >= PRINT_LIFE))

// Every spark is out by the end of the show.
const s = { x: 0, y: 0, z: 0, s: 0 }
for (let n = 0; n < BURSTS; n++) for (let k = 0; k < SPARKS; k++) assert.ok(!spark(n, k, SHOW, s))

console.log('alive: gulls, dolphins, floats, prints and fireworks hold')

// The slalom: laid on water, woven clean, ridden straight, and given up.
const sea = (_x: number, z: number) => !(z > 10 && z < 30)
const course = layCourse(0, 0, 0, sea)!
for (let a = 0; a <= (GATES - 1) * GATE_GAP; a++) assert.ok(sea(course.x + course.ux * a, course.z + course.uz * a))
assert.equal(layCourse(0, 0, 0, () => false), null)
const ride = (lat: (along: number) => number, upTo = (GATES - 1) * GATE_GAP + 2, c = course, s = makeSlalom()) => {
  const events: string[] = []
  for (let a = -4; a < upTo; a += 0.1) {
    const l = lat(a)
    const e = stepSlalom(s, course, dt, c.x + c.ux * a - c.uz * l, c.z + c.uz * a + c.ux * l)
    if (e) events.push(e)
  }
  return { s, events }
}
const weave = ride((a) => 2.5 * Math.cos((a / GATE_GAP) * Math.PI))
assert.deepEqual(weave.events, ['start', 'gate', 'gate', 'gate', 'gate', 'done'])
assert.equal(weave.s.missed, 0)
assert.equal(ride((a) => -2.5 * Math.cos((a / GATE_GAP) * Math.PI)).s.missed, 0)
assert.equal(ride(() => 2).s.missed, 3)
assert.deepEqual(ride(() => 0).events, [])
// From the far end it is the same slalom, and straight after a run as well.
const home = reversed(course)
const back = ride((a) => 2.5 * Math.cos((a / GATE_GAP) * Math.PI), undefined, home)
assert.deepEqual(back.events, weave.events)
assert.equal(back.s.missed, 0)
assert.equal(ride(() => 2, undefined, home).s.missed, 3)
const again = ride((a) => 2.5 * Math.cos((a / GATE_GAP) * Math.PI), 15, home, weave.s)
assert.deepEqual(again.events, ['start', 'gate'])
assert.equal(buoyOf(again.s), GATES - 3)
const left = ride(() => 2, 25)
assert.equal(stepSlalom(left.s, course, dt, course.x + 90, course.z), 'off')

// Flying fish: off the bow and not under it, straight in the air, and back in the water.
const school = makeSchool()
let went = 0, n = 0
const seq = () => ((n = (n * 16807 + 11) % 2147483647) / 2147483647)
for (let i = 0; i < 60 * 120; i++) {
  const x = 0, z = (i / 60) * 9
  const before = school.fish.map((f) => ({ ...f }))
  if (stepSchool(school, 1 / 60, x, z, 0, 9, i < 60 * 100, seq)) went++
  school.fish.forEach((f, k) => {
    const b = before[k]!
    if (f.up && b.up) assert.equal(f.yaw, b.yaw, 'nothing turns in the air')
    if (f.up) assert.ok(Math.hypot(f.x - x, f.z - z) > 0.8, 'he does not ride through them')
    assert.ok(glide(f) < 0.63)
  })
}
assert.ok(went > 7 && went < 21, `${went} schools in a hundred seconds`)
assert.ok(school.fish.every((f) => !f.up))
const still = makeSchool()
for (let i = 0; i < 6000; i++) assert.ok(!stepSchool(still, 1 / 60, 0, 0, 0, 3, true, seq))

console.log('alive: the slalom holds')
