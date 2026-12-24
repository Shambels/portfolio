import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { BARS, PARTS, SCALE, SCORE, chordOf } from './music.ts'

const dir = new URL('./content/projects/', import.meta.url)
const shapes = readdirSync(dir).filter((f) => f.endsWith('.en.mdx')).map((f) => /^landmark: *(\S+)$/m.exec(readFileSync(new URL(f, dir), 'utf8'))![1]!)
assert.deepEqual([...PARTS].sort(), shapes.sort(), 'a part for each island, and no more')

for (const p of PARTS) {
  let notes = 0, strong = 0, home = 0
  for (let b = 0; b < BARS; b++) for (const n of SCORE[p](b)) {
    notes++
    assert.ok(n.at >= 0 && n.at < 4 && n.long > 0 && n.v > 0 && n.v <= 1, `${p}, bar ${b}: a note outside it`)
    if (!n.n) continue
    assert.ok(n.n >= 36 && n.n <= 96, `${p}, bar ${b}: ${n.n} is off the end`)
    assert.ok(SCALE.includes(n.n % 12), `${p}, bar ${b}: ${n.n} is not in the key`)
    // What falls on the first and third beats is in the chord, but for the tune, which
    // may lean on it: mostly.
    if (n.at === 0 || n.at === 2) { strong++; if (chordOf(b).includes(n.n % 12 as never)) home++ }
  }
  assert.ok(notes >= 4, `${p} has nothing to play`)
  if (strong) assert.ok(home / strong >= (p === 'keys' ? 0.6 : p === 'mine' ? 0.99 : 1), `${p}: ${home} of ${strong} in the chord`)
}
console.log(`music: ok — ${PARTS.length} parts, ${BARS} bars`)
