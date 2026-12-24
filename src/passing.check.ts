import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { ISLES, RIM_MAX } from './isles.ts'
import { BELL, FLOCK, LIGHT, SAIL, makeBoat, makePass, pelican, sail, stepPass } from './passing.ts'

const dir = new URL('./content/projects/', import.meta.url)
const lands = [
  ...readdirSync(dir).filter((f) => f.endsWith('.en.mdx')).map((f) => {
    const t = readFileSync(new URL(f, dir), 'utf8')
    const [x, z] = JSON.parse(/^pos: *(.+)$/m.exec(t)![1]!) as [number, number]
    // As far as the furthest of any of them reaches, the berg's rink included.
    return { x, z, r: Number(/^radius: *(.+)$/m.exec(t)![1]) * 2.6 }
  }),
  ...ISLES.map((i) => ({ x: i.pos[0], z: i.pos[1], r: i.radius * RIM_MAX })),
]
const clear = (x: number, z: number) => Math.min(...lands.map((l) => Math.hypot(x - l.x, z - l.z) - l.r))

// All the way round, in water, at her own pace, pointing where she is going.
const b = makeBoat(0.4)
let least = Infinity, light = Infinity, round = 0
for (let i = 0; i < 60 * 520; i++) {
  const was = { ...b }
  sail(b, 1 / 60)
  const dx = b.x - was.x, dz = b.z - was.z
  if (i) {
    assert.ok(Math.abs(Math.hypot(dx, dz) * 60 - SAIL) < 0.15)
    assert.ok(Math.cos(Math.atan2(dx, dz) - b.yaw) > 0.999, 'she goes where she points')
  }
  const da = b.a - was.a
  round += da < -3 ? da + Math.PI * 2 : da
  least = Math.min(least, clear(b.x, b.z))
  light = Math.min(light, Math.hypot(b.x - LIGHT.x, b.z - LIGHT.z) - LIGHT.r)
}
assert.ok(round > Math.PI * 2, 'right round')
assert.ok(least > 10, `she clears every coast by ${least.toFixed(1)}`)
assert.ok(light > 10)
assert.ok(clear(LIGHT.x, LIGHT.z) > 60)

assert.ok(clear(BELL.x, BELL.z) > 18, `the bell buoy is ${clear(BELL.x, BELL.z).toFixed(0)} off a coast`)

// The pelicans cross in front of him, and never over land.
// The same dice every time, or once in a while a quarter of an hour is a quiet one.
let seed = 7
const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647
const p = makePass()
let seen = 0
const o = { x: 0, z: 0, y: 0, flap: 0, k: 0 }
for (let i = 0; i < 60 * 900; i++) {
  const was = p.t
  stepPass(p, 1 / 60, 40, 20, i * 1e-4, (x, z) => clear(x, z) > 0, rand)
  if (was < 0 && p.t >= 0) seen++
  if (p.t >= 0) for (let k = 0; k < FLOCK; k++) {
    pelican(p, k, o)
    assert.ok(o.y > 0.5 && o.y < 2)
    if (k < 3) assert.ok(clear(o.x, o.z) > -1, 'over water')
  }
}
assert.ok(seen > 2, `${seen} flights in a quarter of an hour`)
console.log(`passing ok — she clears the coasts by ${least.toFixed(0)}, and ${seen} flights of pelicans in a quarter of an hour`)
