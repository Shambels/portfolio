import assert from 'node:assert/strict'
import { DOCUMENTS, FOLDERS } from './documents.ts'
import { ASKED, COUNT, FIELD, HEAT, KEPT, OFF, OPEN, nearest, stepLanterns } from './field.ts'
import type { Hit } from './plateau.ts'

// The field of lanterns: one a document the search can see, all of them off the beach and with
// room for a board between any two; ridden into and stopped in, it gathers ten and opens the
// nearest; stopped in the open, nothing; and left, everything is back where it was.

assert.equal(COUNT, 379)
const RADIUS = 9 * 1.9 // the island's, skirt and all: `radius` in rag-lab.en.mdx, ISLAND_SPREAD
for (const [name, folder, x, z] of DOCUMENTS) {
  assert.ok(name && FOLDERS[folder], `${name}: in no folder`)
  const r = Math.hypot(x, z)
  assert.ok(r > RADIUS + 1 && r < FIELD[1] - 3, `${name}: ${r.toFixed(1)} m out`)
}
for (let i = 0; i < COUNT; i++) for (let j = 0; j < i; j++) {
  const d = Math.hypot(DOCUMENTS[i]![2] - DOCUMENTS[j]![2], DOCUMENTS[i]![3] - DOCUMENTS[j]![3])
  assert.ok(d > 1.5, `${DOCUMENTS[i]![0]} and ${DOCUMENTS[j]![0]}: ${d.toFixed(2)} m apart`)
}

const hits: Hit[] = []
const wait = (s: number, x: number, z: number, v = 0, on = true) => { for (let t = 0; t < s; t += 1 / 60) stepLanterns(1 / 60, x, z, v, 0.4, on, hits) }
const recall = DOCUMENTS.findIndex(([n]) => /8D/i.test(n) && /rappel|aeris 12/i.test(n))
assert.ok(recall >= 0, 'the recall has no document')
const [, , rx, rz] = DOCUMENTS[recall]!
assert.equal(nearest(rx, rz).best[0], recall)
wait(1, rx + 0.4, rz, 5)
assert.equal(ASKED.mode, 'look')
assert.ok(hits.some((h) => h.kind === 'cite'))
wait(3.2, rx + 0.4, rz)
assert.equal(ASKED.mode, 'open')
assert.equal(ASKED.best[0], recall)
assert.ok(OPEN[recall]! > 0.8 && HEAT[recall]! > 0.95)
wait(1.5, rx + 0.4, rz)
// A roller throws a boat clear of the water for a moment, and that is not leaving.
wait(0.4, rx + 0.4, rz, 0, false)
assert.equal(ASKED.mode, 'open')
for (const i of ASKED.best) {
  const d = Math.hypot(DOCUMENTS[i]![2] + OFF[i * 2]! - rx - 0.4, DOCUMENTS[i]![3] + OFF[i * 2 + 1]! - rz)
  assert.ok(d > 1.8 && d < 3.6, `${DOCUMENTS[i]![0]} came to ${d.toFixed(1)} m`)
}
// Where there is nothing: there has to be somewhere, and enough of it to find.
let bare = 0, full = 0, all = 0, at: [number, number] | null = null
for (let x = -48; x <= 48; x += 1.5) for (let z = -48; z <= 48; z += 1.5) {
  const r = Math.hypot(x, z)
  if (r < FIELD[0] + 3 || r > 48) continue
  const { best } = nearest(x, z)
  all++
  if (!best.length) { bare++; at ??= [x, z] } else if (best.length === KEPT) full++
}
assert.ok(bare / all > 0.12 && bare / all < 0.55, `${((bare / all) * 100).toFixed(0)}% of the water has no answer`)
assert.ok(full / all > 0.3, `ten are kept in only ${((full / all) * 100).toFixed(0)}% of it`)
wait(3, ...at!)
wait(3, ...at!)
assert.equal(ASKED.mode, 'none')
wait(9, 200, 0, 5, false)
assert.equal(ASKED.mode, 'away')
assert.ok(Math.max(...OFF.map(Math.abs), ...HEAT, ...OPEN) < 0.02, 'something did not go home')
console.log(`lanterns: ${COUNT} on the water, ten come in ${((full / all) * 100).toFixed(0)}% of it and none in ${((bare / all) * 100).toFixed(0)}%`)
