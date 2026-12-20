/**
 * Watch the front page's sea in node. `node src/waves.check.ts`.
 *
 * Held: a frame is a function of its time and nothing else, so the printed
 * one is the drawn one; the sea is the same sea at every width; waves come
 * in, stand up over the horizon, throw spray and run up the sand, and the
 * sand is bare again between them; the sun is in the middle; and a wide
 * screen's frame costs a fraction of the time it has.
 */
import assert from 'node:assert/strict'
import { AIR, DISC, GLYPHS, GROUND, HORIZON, LEVELS, PERIOD, ROWS, STILL, TINTS, WANDER, WAVE, crestAt, edgeAt, grid, paint, print } from './waves.ts'

const FOAM = TINTS.indexOf('foam'), SUN = TINTS.indexOf('sun'), SAND = TINTS.indexOf('sand')
const COLS = 241
const blank = GLYPHS.indexOf(' ')
const a = grid(COLS), b = grid(COLS)

// --------------------------------------------------------------- one frame
paint(a, 33.3)
paint(b, 12)
paint(b, 33.3)
assert.deepEqual(a.glyph, b.glyph, 'a frame remembers the one before it')
assert.ok(a.level.every((l) => l < LEVELS) && a.glyph.every((g) => g < GLYPHS.length))
const still = print(COLS, STILL).split('\n')
assert.equal(still.length, ROWS)
assert.ok(still.every((l) => l.length <= COLS) && !/[^\x20-\x7e]/.test(still.join('')), 'not plain ASCII')

// `paint` leaves out waves by how far a crest can stray from its line.
for (let n = -40; n < 40; n++) {
  for (let x = -90; x < 90; x += 0.7) {
    assert.ok(Math.abs(crestAt(n, x, 9) - (n * WAVE.every - 9 * WAVE.speed)) <= WANDER, `wave ${n} strays further than WANDER`)
  }
}

// A narrower page is the middle of a wider one.
const wide = grid(361)
paint(wide, 20)
paint(a, 20)
for (let r = HORIZON + 2; r < ROWS; r++) {
  for (let c = 0; c < COLS; c++) {
    assert.equal(wide.tint[r * 361 + c + 60], a.tint[r * COLS + c], `row ${r}, column ${c} is another sea on a wider page`)
  }
}

// What a character stands on: the sea has no holes in it, down to the bottom.
for (let c = 0; c < COLS; c++) {
  for (let r = 1, on = false; r < ROWS; r++) {
    const g = a.on[r * COLS + c]
    if (on) assert.equal(g, GROUND, `a hole in the sea at ${c}, ${r}`)
    on ||= g === GROUND
  }
  assert.equal(a.on[(ROWS - 1) * COLS + c], GROUND)
}
// And by day the sun is higher, and is still a sun.
paint(b, STILL, 1)
paint(a, STILL, 1.5)
const top = (g: typeof a) => Math.floor(g.on.indexOf(DISC) / COLS)
assert.ok(top(a) < top(b) - 2 && a.on[0] === AIR, 'the day has no higher sun')

// --------------------------------------------------------------- the waves
assert.ok(crestAt(3, 0, 5) < crestAt(3, 0, 4), 'the waves go out to sea')
let overHorizon = 0, spray = 0, wettest = Infinity, driest = 0
const frames = 400
for (let f = 0; f < frames; f++) {
  const t = 5 + (f / frames) * PERIOD * 6
  paint(a, t)
  let high = 0, drops = 0, sand = 0
  for (let i = 0; i < a.glyph.length; i++) {
    if (a.glyph[i] === blank) continue
    const r = Math.floor(i / COLS)
    if (r < HORIZON - 3 && a.tint[i] !== SUN) high++
    if (r < 6 && a.tint[i] === FOAM) drops++
    if (a.tint[i] === SAND) sand++
  }
  if (high > 60) overHorizon++
  if (drops) spray++
  const e = edgeAt(0, t)
  wettest = Math.min(wettest, e)
  driest = Math.max(driest, e)
  assert.ok(sand > 0 || e < WAVE.near + 1, 'the beach is gone')
}
assert.ok(overHorizon > frames * 0.1 && overHorizon < frames * 0.9, `a wave over the horizon in ${overHorizon} frames of ${frames}`)
assert.ok(spray > 20, `spray in ${spray} frames`)
assert.ok(driest - wettest > 1.5, 'the water does not run up the sand')

// ----------------------------------------------------------------- the sun
paint(a, STILL, 1)
const at: number[] = []
for (let i = 0; i < HORIZON * COLS; i++) if (a.tint[i] === SUN && a.glyph[i] !== blank) at.push(i % COLS)
assert.ok(at.length > 30, 'no sun')
assert.ok(Math.min(...at) > COLS / 2 - 20 && Math.max(...at) < COLS / 2 + 20, 'the sun is not in the middle')

// ---------------------------------------------------------------- the cost
const big = grid(401)
const from = performance.now()
for (let i = 0; i < 20; i++) paint(big, i / 3)
const ms = (performance.now() - from) / 20
assert.ok(ms < 50, `a frame takes ${ms.toFixed(1)} ms of the 50 it has`)

console.log(`waves: frame, waves, sun and cost hold (${ms.toFixed(1)} ms at 401 columns)`)
