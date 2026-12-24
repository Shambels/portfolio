import assert from 'node:assert/strict'
import { scarp } from './beach.ts'
import { BENCH, DOWN, GARDEN, IN, LANTERNS, OUT, POOL, STONE, STONES, TREE, gardenToLocal, gardenToWorld, inGarden, roomBehind, stone, stoneAt } from './garden.ts'
import { ground } from './isles.ts'
import { atDoor } from './stairs.ts'

const at = (x: number, z: number) => ground(...gardenToWorld(x, z))
const from = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z)

// Its two spaces agree, and all of it is level.
{
  const [wx, wz] = gardenToWorld(1.3, -2.1)
  const [lx, lz] = gardenToLocal(wx, wz)
  assert.ok(Math.hypot(lx - 1.3, lz + 2.1) < 1e-9)
}
for (let a = 0; a < 6.28; a += 0.2) for (const r of [0, 1.5, 3, GARDEN.rad - 0.05]) {
  assert.ok(Math.abs(at(Math.cos(a) * r, Math.sin(a) * r) - GARDEN.y) < 1e-6, 'the garden is not level')
}

// Everything is in it, and nothing on anything else.
const things = [
  ...Array.from({ length: STONES }, (_, i) => ({ ...stone(i), r: STONE.r, n: `stone ${i}` })),
  { ...POOL, n: 'the spring' }, { x: BENCH.x, z: BENCH.z, r: BENCH.wide / 2, n: 'the bench' },
  { ...TREE, n: 'the tree' }, ...LANTERNS.map((l, i) => ({ ...l, r: 0.25, n: `lantern ${i}` })),
]
things.forEach((a, i) => {
  assert.ok(Math.hypot(a.x, a.z) + Math.min(a.r, 0.4) < GARDEN.rad, `${a.n} is over the edge`)
  for (const b of things.slice(i + 1)) assert.ok(from(a, b) > a.r + b.r, `${a.n} is on ${b.n}`)
})
// The stream goes between two stones.
for (let k = 0; k <= 20; k++) {
  const u = k / 20
  assert.equal(stoneAt(POOL.x + (OUT.x - POOL.x) * u, POOL.z + (OUT.z - POOL.z) * u), -1, 'a stone is in the stream')
}
for (let i = 0; i < STONES; i++) assert.equal(stoneAt(stone(i).x, stone(i).z), i)

// He comes out of the stair clear of the tree and the lantern, and walking about in
// here does not put him back in the passage.
for (const q of [TREE, ...LANTERNS]) for (const p of [IN.door, IN.step]) assert.ok(from(q, { x: p[0], z: p[1] }) > 1.2, 'something is in the doorway')
for (let i = 0; i < STONES; i++) for (let y = 0; y < 6.28; y += 0.4) {
  assert.equal(atDoor(...gardenToWorld(stone(i).x, stone(i).z), y, GARDEN.y), null, `stone ${i} is a door`)
}

// And from the doorstep he can walk to the path down, and on down it.
{
  let [x, z] = gardenToWorld(IN.step[0], IN.step[1] + 0.6)
  const [tx, tz] = gardenToWorld(...DOWN)
  for (let n = 0; n < 400 && Math.hypot(tx - x, tz - z) > 0.1; n++) {
    const d = Math.hypot(tx - x, tz - z)
    const p = scarp(x, z, x + ((tx - x) / d) * 0.05, z + ((tz - z) / d) * 0.05, ground)
    x = p.x; z = p.z
  }
  assert.ok(Math.hypot(tx - x, tz - z) <= 0.1, 'he cannot get to the path')
  assert.ok(GARDEN.y - ground(tx, tz) < 0.8, `the path starts ${(GARDEN.y - ground(tx, tz)).toFixed(2)} m down`)
}
// Wherever he is in it and whichever way it looks, the camera is out of the rock.
for (let a = 0; a < 6.28; a += 0.4) for (const r of [0, 1.5, 2.2]) for (let y = 0; y < 6.28; y += 0.3) {
  const [wx, wz] = gardenToWorld(Math.cos(a) * r, Math.sin(a) * r)
  const d = roomBehind(wx, wz, y, 7.2, ground)
  assert.ok(d >= 1.7 && d <= 7.2 && ground(wx - Math.sin(y) * d, wz - Math.cos(y) * d) < GARDEN.y + 0.7, 'the camera is in the hill')
}
assert.ok(inGarden(GARDEN.x, GARDEN.z, GARDEN.y) && !inGarden(GARDEN.x, GARDEN.z, 1))
console.log(`garden: ok — ${(GARDEN.rad * 2).toFixed(1)} m across, ${GARDEN.y} m up, ${STONES} stones`)
