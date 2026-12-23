import assert from 'node:assert/strict'
import { HUT, HUT_AT, HUT_WALLS, hutDeck, hutGround, hutToLocal, hutToWorld } from './hut.ts'
import { ground, spawn } from './isles.ts'
import { STEP } from './beach.ts'
import { hull2d, inside } from './plateau.ts'

// Out and back.
const [wx, wz] = hutToWorld(1.3, -0.7)
const [lx, lz] = hutToLocal(wx, wz)
assert.ok(Math.abs(lx - 1.3) < 1e-9 && Math.abs(lz + 0.7) < 1e-9)

// Off the ground all over, and not on a hill: the posts are posts and not a tower.
for (let x = -HUT.half; x <= HUT.half; x += 0.2) for (let z = HUT.back; z <= HUT.edge; z += 0.2) {
  const h = HUT_AT.deck - hutGround(x, z)
  assert.ok(h > 0.02 && h < 2.2, `${h.toFixed(2)} m under the floor at ${x.toFixed(1)}, ${z.toFixed(1)}`)
}
// Up the steps from the sand to the door, no riser he has to jump and no wall in the way.
let was = ground(...hutToWorld(0, HUT.foot + 1.5))
for (let z = HUT.foot + 1.5; z > HUT.front + 0.4; z -= 0.05) {
  const p = hutToWorld(0, z)
  const y = Math.max(ground(...p), hutDeck(...p))
  assert.ok(y - was < STEP, `a ${(y - was).toFixed(2)} m step up to the porch`)
  was = y
  for (const w of HUT_WALLS) assert.ok(!inside(hull2d(w), 0, z), 'a wall across the steps')
}
assert.equal(was, HUT_AT.deck)
// Not in the opening run's way.
const at = spawn(true)
assert.ok(Math.hypot(at.x - HUT_AT.x, at.z - HUT_AT.z) > 12)
console.log(`hut: ok — floor at ${HUT_AT.deck.toFixed(2)} m, ${(HUT_AT.deck - hutGround(0, HUT.edge)).toFixed(2)} over the sand at the steps`)
