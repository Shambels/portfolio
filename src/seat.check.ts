import assert from 'node:assert/strict'
import { hutDeck, hutGround, hutToLocal } from './hut.ts'
import { CAMP, SEATS, makeSit, sitting, stepSit } from './seat.ts'

const dt = 1 / 60
const o = { x: 0, z: 0, yaw: 0 }
SEATS.forEach((q, i) => {
  // He walks up to it, stops, and is down on it in two seconds, facing its way.
  const s = makeSit()
  let x = q.x + Math.sin(q.yaw) * 0.8, z = q.z + Math.cos(q.yaw) * 0.8
  for (let k = 0; k < 120; k++) {
    const was = { x, z }
    stepSit(s, SEATS, dt, x, z, q.yaw + 2.5, 0, false, true, false)
    if (s.at >= 0) { sitting(s, SEATS, o); x = o.x; z = o.z }
    assert.ok(Math.hypot(x - was.x, z - was.z) < 0.05, 'nobody is snatched into a chair')
  }
  assert.equal(s.at, i)
  assert.ok(s.k === 1 && Math.hypot(x - q.x, z - q.z) < 1e-6 && Math.cos(o.yaw - q.yaw) > 0.9999)
  // Asked to go, he is up and clear, and is not sat straight down again.
  for (let k = 0; k < 40; k++) { stepSit(s, SEATS, dt, x, z, q.yaw, 0, k < 3, true, false); if (s.at >= 0) { sitting(s, SEATS, o); x = o.x; z = o.z } }
  assert.equal(s.at, -1)
  for (let k = 0; k < 200; k++) stepSit(s, SEATS, dt, x, z, q.yaw, 0, false, true, false)
  assert.equal(s.at, -1)
  // Nobody walking past is stopped.
  const w = makeSit()
  for (let k = 0; k < 200; k++) stepSit(w, SEATS, dt, q.x, q.z, 0, 2.7, true, true, false)
  assert.equal(w.at, -1)
})
// The fire is on the beach, dry, and nobody has built it against the house.
assert.ok(CAMP.y > 0.9 && CAMP.y < 1.7, `the fire is at ${CAMP.y.toFixed(2)}`)
for (const q of SEATS.slice(0, 2)) assert.ok(Math.abs(hutGround(...hutToLocal(q.x, q.z)) - CAMP.y) < 0.3)
assert.ok(hutDeck(SEATS[2]!.x, SEATS[2]!.z) > 3, 'and the bench is on the porch')
console.log(`seat ok — the fire ${CAMP.y.toFixed(2)} m up the beach`)
