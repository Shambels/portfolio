import assert from 'node:assert/strict'
import { makeMist, makeShower, stepMist, stepShower } from './weather.ts'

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

// The mist: comes on, never in one step, waits for the rain to be over, and goes.
{
  const m = makeMist()
  let banks = 0, in_ = 0
  for (let i = 0; i < 60 * 60 * 40; i++) {
    const was = m.k
    const raining = i % 36_000 < 9000
    stepMist(m, 1 / 60, raining, false, rand)
    assert.ok(m.k >= 0 && m.k <= 1 && Math.abs(m.k - was) < 0.01)
    if (was === 0 && m.k > 0) { banks++; assert.ok(!raining, 'it came up in the rain') }
    if (m.k > 0.5) in_++
  }
  assert.ok(banks >= 4 && in_ / (60 * 60 * 40) < 0.25, `${banks} banks`)
  for (let i = 0; i < 180; i++) stepMist(m, 1 / 60, false, true, rand)
  assert.ok(m.here < 0.01, 'there is none in the crag')
  console.log(`mist ok — ${banks} in forty minutes, ${Math.round((in_ / (60 * 60 * 40)) * 100)}% of the time`)
}
