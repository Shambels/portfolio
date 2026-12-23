import assert from 'node:assert/strict'
import { splash } from './splash.ts'

let seed = 5
const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647
const RATE = 44100
const rms = (d: Float32Array, a: number, b: number) => {
  let e = 0
  for (let i = Math.floor(a * RATE); i < b * RATE; i++) e += d[i]! ** 2
  return Math.sqrt(e / ((b - a) * RATE))
}
/** How bright it is: the rate it changes at against how big it is. */
const bright = (d: Float32Array, a: number, b: number) => {
  let e = 0
  for (let i = Math.floor(a * RATE) + 1; i < b * RATE; i++) e += (d[i]! - d[i - 1]!) ** 2
  return Math.sqrt(e / ((b - a) * RATE)) / rms(d, a, b)
}
for (const into of [true, false]) for (let k = 0; k < 8; k++) {
  const d = splash(RATE, into, rand)
  assert.ok(d.every(Number.isFinite))
  assert.ok(Math.abs(d[0]!) < 0.02 && Math.abs(d[d.length - 1]!) < 0.001, 'no click at either end')
  assert.ok(rms(d, 0, 0.15) > rms(d, 0.35, 0.6) * 4, 'it is over quickly')
  assert.ok(rms(d, 0.35, 0.6) > 0.002, 'and drips')
  if (into) assert.ok(bright(d, 0, 0.03) > bright(d, 0.08, 0.2), 'and goes dull')
}
console.log('splash ok — in and out, no clicks')
