import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { FIGURES, HUES, PLAIN } from './stars.ts'

const dir = new URL('./content/projects/', import.meta.url)
const shapes = readdirSync(dir).filter((f) => f.endsWith('.en.mdx')).map((f) => /^landmark: *(\S+)$/m.exec(readFileSync(new URL(f, dir), 'utf8'))![1]!)
for (const l of shapes) assert.ok(FIGURES[l] && HUES[l], `${l} has no constellation, or no colour`)
for (const [n, f] of [...Object.entries(FIGURES), ['plain', PLAIN] as const]) {
  for (const [x, y, b] of f.stars) assert.ok(Math.abs(x) <= 1 && Math.abs(y) <= 1 && b > 0 && b <= 1, `${n}: a star out of its box`)
  f.stars.forEach((a, i) => f.stars.slice(i + 1).forEach((b) => assert.ok(Math.hypot(a[0] - b[0], a[1] - b[1]) > 0.1, `${n}: two stars in one place`)))
  for (const [a, b] of f.lines) assert.ok(a !== b && f.stars[a] && f.stars[b], `${n}: a line to nowhere`)
}
console.log(`stars: ok — ${shapes.length} constellations`)
