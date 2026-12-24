import assert from 'node:assert/strict'
import { feel, makeBuzz } from './buzz.ts'

const dt = 1 / 60
// A landing is felt once, as hard as it was.
const b = makeBuzz()
const felt: number[] = []
for (let i = 0; i < 60; i++) { const ms = feel(b, dt, [], i < 10 ? 0 : Math.max(0.9 - (i - 10) * dt * 3.2, 0), false); if (ms) felt.push(ms) }
assert.ok(felt.length === 1 && felt[0]! > 30 && felt[0]! < 60, String(felt))
// Walking is not.
for (let i = 0; i < 60; i++) assert.equal(feel(b, dt, [{ kind: 'step', force: 1 }], 0, false), 0)
// The rail ticks, and a key every frame is still not a motor.
let on = 0
for (let i = 0; i < 120; i++) on += feel(b, dt, [], 0, true)
assert.ok(on > 60 && on < 130, `${on} ms of two seconds on the rail`)
on = 0
for (let i = 0; i < 120; i++) on += feel(b, dt, [{ kind: 'key', force: 1 }], 0, false)
assert.ok(on < 500, `${on} ms of two seconds`)
console.log('buzz: ok')
