import assert from 'node:assert/strict'
import { makeShower, stepShower } from './weather.ts'

let seed = 7
const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647

// Six of them, on somebody who stays where he is: each gets him wet, each is over,
// and the rainbow is after the rain and never in it.
const s = makeShower()
let wet = 0, showers = 0, bows = 0, dry = 0, most = 0, wasBow = 0
for (let i = 0; i < 60 * 60 * 40; i++) {
  const was = s.here
  stepShower(s, 1 / 60, 12, -30, rand)
  assert.ok(s.on >= 0 && s.on <= 1 && s.here <= s.on + 1e-9 && s.bow >= 0 && s.bow <= 1)
  assert.ok(Math.abs(s.here - was) < 0.02, 'the rain comes on and does not switch on')
  if (was < 0.5 && s.here >= 0.5) showers++
  if (s.here > 0.5) { wet++; assert.ok(s.bow < 0.5, 'no rainbow in the rain') }
  if (wasBow < 0.9 && s.bow >= 0.9) bows++
  if (s.on === 0) dry++
  wasBow = s.bow
  most = Math.max(most, s.here)
}
assert.ok(showers >= 6 && bows >= showers - 1, `${showers} showers and ${bows} rainbows in forty minutes`)
assert.ok(most > 0.99)
assert.ok(wet / (60 * 60 * 40) < 0.12, 'and it is nearly always fine')
console.log(`weather ok — ${showers} showers in forty minutes, ${(wet / 60 / showers).toFixed(0)} s of rain each, dry ${(dry / 1440).toFixed(0)}% of the time`)
