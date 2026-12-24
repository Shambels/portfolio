import assert from 'node:assert/strict'
import { FLOW, STEEP, TILE, bakeFlow, bakeTiles, flowHalf } from './carve.ts'
import { ISLES, isleHeight } from './isles.ts'

// High definition's maps: that a tile repeats without a seam, that its slopes are its
// heights', that there is something carved in it; and that the water goes somewhere, never
// into the land, and out from under the fall.

const tiles = bakeTiles()
for (const [name, t] of Object.entries(tiles)) {
  const h = (x: number, y: number) => t[(((y + TILE) % TILE) * TILE + ((x + TILE) % TILE)) * 4]!
  let lo = 255, hi = 0
  const over = (c: number, down: boolean) => {
    let sum = 0
    for (let k = 0; k < TILE; k++) sum += down ? Math.abs(h(k, c) - h(k, c + 1)) : Math.abs(h(c, k) - h(c + 1, k))
    return sum
  }
  // Across the edge of it, against the busiest line there is inside.
  const seam = Math.max(over(TILE - 1, false), over(TILE - 1, true))
  let inside = 0
  for (let c = 0; c < TILE - 1; c += 3) inside = Math.max(inside, over(c, false), over(c, true))
  for (let k = 0; k < TILE * TILE; k += 7) { lo = Math.min(lo, t[k * 4]!); hi = Math.max(hi, t[k * 4]!) }
  assert.ok(seam <= inside * 1.05, `${name}: the tile has a seam (${seam} across it, ${inside} within)`)
  assert.ok(hi - lo > 110, `${name}: nothing to it, ${lo} to ${hi}`)
  for (const [x, y] of [[11, 300], [260, 77], [500, 499]] as const) {
    const d = ((h(x + 1, y) - h(x - 1, y)) / 255) * (TILE / 2)
    const kept = (t[(y * TILE + x) * 4 + 1]! / 254 * 2 - 1) * STEEP
    assert.ok(Math.abs(Math.max(-STEEP, Math.min(STEEP, d)) - kept) < 1.6, `${name}: a slope of ${kept} where the heights make it ${d}`)
  }
}

for (const isle of ISLES) {
  const f = bakeFlow(isle), half = flowHalf(isle)
  let moving = 0, wet = 0, into = 0
  for (let y = 1; y < FLOW - 1; y++) for (let x = 1; x < FLOW - 1; x++) {
    const wx = isle.pos[0] + ((x + 0.5) / FLOW * 2 - 1) * half, wz = isle.pos[1] + ((y + 0.5) / FLOW * 2 - 1) * half
    const h = isleHeight(isle, wx, wz)
    if (h > 0) continue
    const k = (y * FLOW + x) * 4
    const fx = f[k]! / 254 * 2 - 1, fz = f[k + 1]! / 254 * 2 - 1
    wet++
    if (Math.hypot(fx, fz) > 0.1) moving++
    if (h > -0.03 && isleHeight(isle, wx + fx * 0.5, wz + fz * 0.5) - h > 0.22) into++
  }
  assert.ok(moving / wet > 0.9, `${isle.id}: ${wet - moving} of ${wet} places where the water stands still`)
  assert.ok(into < 12, `${isle.id}: the water runs up the beach in ${into} places`)
}
console.log('carve: four tiles without a seam, and two isles the water goes round')
