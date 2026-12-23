import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { WAYS, clear, habitat, makeCritter, stepCritter, type Place } from './habitat.ts'

// The islands as the content has them.
const dir = new URL('./content/projects/', import.meta.url)
const places: Place[] = readdirSync(dir).filter((f) => f.endsWith('.en.mdx')).map((f) => {
  const t = readFileSync(new URL(f, dir), 'utf8')
  const of = (k: string) => new RegExp(`^${k}: *(.+)$`, 'm').exec(t)![1]!
  const [x, z] = JSON.parse(of('pos')) as [number, number]
  return { slug: f.split('.')[0]!, landmark: of('landmark').trim(), pos: [x, 0.45, z], radius: Number(of('radius')) }
})

let total = 0
for (const l of places) {
  const h = habitat(l)
  total += h.items.length
  assert.ok(h.items.length > 20, `${l.slug} is bare: ${h.items.length}`)
  assert.ok(h.homes.length > 0, `${l.slug} has nothing alive on it`)
  // The same island every visit, and nothing of it on what is ridden or in the sea.
  assert.deepEqual(habitat(l).items, h.items)
  for (const i of h.items) {
    assert.ok(clear(l.landmark, i.x, i.z), `${l.slug}: a ${i.kind} in the way at ${i.x.toFixed(1)}, ${i.z.toFixed(1)}`)
    assert.ok(i.y > (l.landmark === 'mine' ? -0.75 : -0.42), `${l.slug}: a ${i.kind} in the sea`)
  }
  // Two minutes of being chased about: they stay on their island.
  const all = h.homes.map(makeCritter)
  for (let t = 0; t < 120; t += 1 / 30) {
    const px = Math.sin(t * 0.4) * l.radius
    const pz = Math.cos(t * 0.31) * l.radius
    for (const c of all) {
      stepCritter(c, 1 / 30, px, pz, h.free)
      if (WAYS[c.kind] && h.free(c.hx, c.hz)) assert.ok(h.free(c.x, c.z), `${l.slug}: a ${c.kind} left its ground`)
    }
  }
}
// Nothing grows on ice.
const berg = habitat(places.find((l) => l.landmark === 'mine')!)
for (const k of ['tuft', 'flower', 'bush', 'fern', 'wheat']) assert.ok(!berg.items.some((i) => i.kind === k), `a ${k} on the iceberg`)

console.log(`habitat: ok — ${total} things on ${places.length} islands, clear of what is ridden, and every animal on its ground`)
