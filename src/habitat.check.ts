import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { STATIC, WAYS, WOOL, clear, flock, habitat, makeCritter, stepCritter, stepStatic, type Place } from './habitat.ts'
import { railDistance } from './tablo.ts'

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
  assert.ok(h.items.length > 10, `${l.slug} is bare: ${h.items.length}`)
  assert.ok(h.homes.length > 0, `${l.slug} has nothing alive on it`)
  // The same island every visit, and nothing of it on what is ridden or in the sea.
  assert.deepEqual(habitat(l).items, h.items)
  for (const i of h.items) {
    assert.ok(clear(l.landmark, i.x, i.z), `${l.slug}: a ${i.kind} in the way at ${i.x.toFixed(1)}, ${i.z.toFixed(1)}`)
    assert.ok(i.y > (l.landmark === 'mine' ? -0.75 : -0.45), `${l.slug}: a ${i.kind} in the sea`)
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
for (const k of ['grass', 'fern', 'palm0', 'palm1', 'palm2', 'agave']) assert.ok(!berg.items.some((i) => i.kind === k), `a ${k} on the iceberg`)

// The flock: they do run into each other and the rail, stick, and are thrown well
// apart, and nobody ends up through the rail or in the sea for it.
{
  const h = habitat(places.find((l) => l.landmark === 'tablo')!)
  const all = h.homes.filter((c) => c.kind === 'sheep').map(makeCritter)
  assert.ok(all.length >= 5, `${all.length} sheep`)
  let zaps = 0, pairs = 0, rails = 0
  for (let t = 0; t < 180; t += 1 / 60) {
    const was = all.map((c) => c.stuck)
    for (const c of all) { flock(c, 1 / 60, all, railDistance); stepCritter(c, 1 / 60, 1e6, 1e6, h.free) }
    zaps += stepStatic(all, 1 / 60, railDistance, h.free)
    all.forEach((c, i) => {
      assert.ok(h.free(c.x, c.z), 'a sheep was thrown off its ground')
      if (c.stuck > 0 && !was[i]) { if (railDistance(c.x, c.z) < 0.45 && all.every((o) => o === c || Math.hypot(o.x - c.x, o.z - c.z) > WOOL)) rails++; else pairs++ }
    })
  }
  assert.ok(pairs >= 2 && rails >= 2 && zaps > 4, `${pairs} stuck together, ${rails} to the rail, ${zaps} zaps in three minutes`)
  const [a, b] = [makeCritter({ kind: 'sheep', x: 0, z: 0, yaw: 0 }, 0), makeCritter({ kind: 'sheep', x: 0.6, z: 0, yaw: 0 }, 1)]
  const step = () => stepStatic([a, b], 1 / 60, () => 9, () => true)
  step()
  assert.ok(a.stuck > 0 && b.stuck > 0)
  for (let t = 0; t < STATIC.hold + 1.5; t += 1 / 60) step()
  assert.ok(b.x - a.x > 3.5, `thrown only ${(b.x - a.x).toFixed(1)} m apart`)
  console.log(`static: ok — ${pairs} stuck to each other, ${rails} to the rail, in three minutes`)
}

console.log(`habitat: ok — ${total} things on ${places.length} islands, clear of what is ridden, and every animal on its ground`)
