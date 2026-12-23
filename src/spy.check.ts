import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { ground } from './isles.ts'
import { SPY, clear, inOrder, makeSpy, stepSpy, through, type Sight } from './spy.ts'

const dir = new URL('./content/projects/', import.meta.url)
const all: Sight[] = readdirSync(dir).filter((f) => f.endsWith('.en.mdx')).map((f) => {
  const t = readFileSync(new URL(f, dir), 'utf8')
  const [x, z] = JSON.parse(/^pos: *(.+)$/m.exec(t)![1]!) as [number, number]
  return { slug: f.split('.')[0]!, x, y: 2, z, r: Number(/^radius: *(.+)$/m.exec(t)![1]) }
})
const seen = inOrder(all.filter(clear))
assert.ok(seen.length >= 7, `${seen.length} of the ${all.length} are in sight from it`)

// He can stand at it: level enough, and up out of the trees.
const e = 0.5
const slope = Math.hypot(ground(SPY.x + e, SPY.z) - ground(SPY.x - e, SPY.z), ground(SPY.x, SPY.z + e) - ground(SPY.x, SPY.z - e)) / (2 * e)
assert.ok(slope < 0.5 && SPY.y > 7, `the ground is at ${slope.toFixed(2)}`)

// It takes hold when he stops, lets go when he is asked, and not again till he has left.
const s = makeSpy()
for (let i = 0; i < 180; i++) stepSpy(s, 1 / 60, SPY.x + 0.6, SPY.z, 0, false, true, false)
assert.deepEqual([s.on, s.k], [true, 1])
for (let i = 0; i < 180; i++) stepSpy(s, 1 / 60, SPY.x + 0.6, SPY.z, 0, i < 2, true, false)
assert.deepEqual([s.on, s.k], [false, 0])

// It stops on every one of them, and never jumps.
const o = { x: 0, y: 0, z: 0, fov: 0, at: 0 }
const met = new Set<number>()
let was: [number, number, number, number] | null = null
for (let t = 0; t < 130; t += 1 / 30) {
  through(seen, t, o)
  if (o.at >= 0) met.add(o.at)
  if (was) assert.ok(Math.hypot(o.x - was[0], o.y - was[1], o.z - was[2]) < 0.02 && Math.abs(o.fov - was[3]) < 0.6)
  was = [o.x, o.y, o.z, o.fov]
  assert.ok(o.fov > 2 && o.fov < 20)
}
assert.equal(met.size, seen.length)
console.log(`spy ok — ${seen.length} islands in sight from ${SPY.y.toFixed(1)} m up`)
