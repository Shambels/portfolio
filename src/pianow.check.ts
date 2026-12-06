/**
 * Play Pianow's island in node, and check that the keys, the floor they make
 * and the model all say the same thing. `node src/pianow.check.ts`.
 *
 * Held: **the keyboard** — fifteen whites from middle C to the C two octaves
 * up, ten blacks in the right gaps, no two keys overlapping; ridden across
 * the front it is a C major scale, across the back every semitone in order.
 * **The keys as a floor** — each key's top where it is pressed to, the front
 * further down than the back, the case's lip round it, nothing off it.
 * **The press** — the app's 50 ms down and 110 ms back up; one strike per
 * arrival however long he stays, another when he comes back; all at once
 * under reduced motion; coral while held and for `GLOW_FADE` after. **The
 * island** — the whole case on the flat top for the real seed and radius,
 * inside the frontmatter box, and the deep link parked in front of the keys
 * and clear of them. **The file** — every key in `src/models/pianow.glb`
 * where `KEYS` says it is, so the shader's slots find the right one.
 */
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { deckAt, profileAt, profileOf, seedOf } from './plateau.ts'
import {
  BLACK, CASE, GLOW_FADE, HELD, KB, KEYS, PH, PLATE_KEYS, PRESS, PRESSED, PW, SONG, SONG_BEATS, UP_AT, WHITE, dropAt,
  glowAt, hz, keyAt, keyDeck, keyFront, keyQuad, nameOf, noteQuad, plateKeyAt, project, stepKeys,
} from './pianow.ts'

const DT = 1 / 120
const SPREAD = 1.9 // `ISLAND_SPREAD`, `world.ts`
const near = (a: number, b: number, eps = 1e-9) => Math.abs(a - b) <= eps

const fm = readFileSync(new URL('./content/projects/pianow.en.mdx', import.meta.url), 'utf8')
const nums = (key: string) => fm.match(new RegExp(`^${key}: \\[?([-\\d., ]+)\\]?$`, 'm'))![1]!.split(',').map(Number)
const [px, pz] = nums('pos') as [number, number]
const [radius] = nums('radius') as [number]
const [wx, wz] = nums('waypoint') as [number, number]
const [bw, bh, bd] = nums('size') as [number, number, number]
assert.match(fm, /^landmark: keys$/m, 'pianow.en.mdx is not the keys')
const R = radius * SPREAD
const rot = Math.atan2(-px, -pz)
const toLocal = (x: number, z: number) => ({
  x: (x - px) * Math.cos(rot) - (z - pz) * Math.sin(rot),
  z: (x - px) * Math.sin(rot) + (z - pz) * Math.cos(rot),
})

const reset = () => {
  PRESSED.fill(0)
  UP_AT.fill(-1e9)
  HELD.key = -1
}

// ------------------------------------------------------------ the keyboard
{
  const whites = KEYS.filter((k) => !k.black)
  const blacks = KEYS.filter((k) => k.black)
  assert.equal(whites.length, WHITE.n)
  assert.equal(blacks.length, 10, 'two octaves have ten black keys')
  assert.deepEqual(whites.map((k) => nameOf(k.note)),
    ['C4', 'D4', 'E4', 'F4', 'G4', 'A4', 'B4', 'C5', 'D5', 'E5', 'F5', 'G5', 'A5', 'B5', 'C6'])
  assert.deepEqual(blacks.map((k) => nameOf(k.note)),
    ['C♯4', 'D♯4', 'F♯4', 'G♯4', 'A♯4', 'C♯5', 'D♯5', 'F♯5', 'G♯5', 'A♯5'])
  assert.ok(near(hz(69), 440) && near(hz(60), 261.6255653005986, 1e-9), 'not equal temperament off A440')
  KEYS.forEach((k, i) => assert.equal(k.id, i, `key ${i} has id ${k.id}`))
  // No two keys share ground: whites side by side, blacks over the slot
  // between two whites and only behind `BLACK.z1`.
  for (const a of KEYS) for (const b of KEYS) {
    if (a.id >= b.id || a.black !== b.black) continue
    assert.ok(a.x1 <= b.x0 || b.x1 <= a.x0, `${nameOf(a.note)} overlaps ${nameOf(b.note)}`)
  }
  for (const k of blacks) {
    const l = whites[k.slot]!, r = whites[k.slot + 1]!
    assert.equal(k.note, l.note + 1, `${nameOf(k.note)} is not the sharp of the white to its left`)
    assert.ok(k.x0 < l.x1 && k.x1 > r.x0, `${nameOf(k.note)} does not stand over the slot it sharpens`)
    assert.ok(k.top > l.top && k.y0 === l.top, `${nameOf(k.note)} does not stand on the whites`)
  }
  // Every key is found at its own middle, front and back.
  for (const k of KEYS) {
    const x = (k.x0 + k.x1) / 2
    for (const z of [k.z0 + 0.05, (k.z0 + k.z1) / 2, k.z1 - 0.05]) {
      assert.equal(keyAt(x, z), k.id, `${nameOf(k.note)} is not under itself at z ${z.toFixed(2)}`)
    }
  }
  // Ridden across, 2 cm at a time: the front is the white keys in order and
  // nothing else; the back is every key, each semitone once, in order.
  const across = (z: number) => {
    const out: number[] = []
    for (let x = -CASE.half; x <= CASE.half; x += 0.02) {
      const k = keyAt(x, z)
      if (k >= 0 && out[out.length - 1] !== k) out.push(k)
    }
    return out.map((k) => KEYS[k]!.note)
  }
  assert.deepEqual(across(1.4), whites.map((k) => k.note), 'across the front is not a C major scale')
  assert.deepEqual(across(-1.0), Array.from({ length: 25 }, (_, i) => 60 + i), 'across the back is not chromatic')
  assert.equal(keyAt(0, WHITE.z1 + 0.05), -1, 'a key past the front of the keys')
  assert.equal(keyAt(CASE.half, 0), -1, 'a key past the end of the keys')
}

// ------------------------------------------------------- the keys as a floor
{
  reset()
  for (const k of KEYS) {
    const x = (k.x0 + k.x1) / 2
    const z = (k.z0 + k.z1) / 2
    assert.ok(near(keyDeck(x, z), k.top), `${nameOf(k.note)}'s top is not its floor`)
    assert.ok(near(deckAt('keys', x, z), k.top), 'deckAt does not read the keys')
  }
  assert.ok(near(keyDeck(0, CASE.z1 - 0.02), CASE.top), 'the lip in front of the keys is not the case')
  assert.equal(keyDeck(0, CASE.z1 + 0.1), 0, 'floor in front of the case')
  assert.equal(keyDeck(0, CASE.fall.z0 + 0.1), 0, 'floor under the fallboard, which is a wall')
  assert.equal(keyDeck(CASE.half + 0.1, 0), 0, 'floor past the end of the case')
  // Pressed: the front goes down `PRESS.depth`, less towards the back, and
  // the black keys stand proud of a white pressed under them.
  const e = KEYS[2]!
  PRESSED[e.id] = 1
  const x = (e.x0 + e.x1) / 2
  assert.ok(near(keyDeck(x, WHITE.z1), e.top - PRESS.depth), 'a pressed key does not go its depth at the front')
  assert.ok(keyDeck(x, WHITE.z0) > keyDeck(x, 0) && keyDeck(x, 0) > keyDeck(x, WHITE.z1), 'a pressed key does not pivot')
  assert.ok(near(dropAt(1, PRESS.pivot), 0), 'the pivot moves')
  assert.ok(BLACK.top - WHITE.top <= 0.31, 'a black key is a step a board cannot ride up')
  reset()
}

// ------------------------------------------------------------- the press
{
  reset()
  const c = 0, d = 1
  let t = 0
  const strikes: number[] = []
  const ride = (key: number, secs: number, instant = false) => {
    for (let i = 0; i < Math.ceil(secs / DT - 1e-9); i++) {
      t += DT
      const s = stepKeys(DT, key, t, instant)
      if (s >= 0) strikes.push(s)
    }
  }
  ride(c, PRESS.down + 1e-6)
  assert.ok(near(PRESSED[c]!, 1, 1e-6), `C is not all the way down after ${PRESS.down * 1000} ms`)
  ride(c, 2)
  assert.deepEqual(strikes, [c], 'holding a key strikes it more than once')
  assert.equal(glowAt(c, t), 1, 'a held key is not lit')
  ride(d, PRESS.up + 1e-6)
  assert.ok(near(PRESSED[c]!, 0, 1e-6), `C is not back up after ${PRESS.up * 1000} ms`)
  const at = (k: number) => PRESSED[k]!
  assert.ok(at(c) === 0 && at(d) === 1, 'two keys down at once')
  assert.ok(glowAt(c, t) > 0 && glowAt(c, t + GLOW_FADE) === 0, 'C does not fade after it comes up')
  ride(-1, 0.3) // a jump
  ride(d, 0.1) // and down on D again
  assert.deepEqual(strikes, [c, d, d], 'landing back on a key does not strike it again')
  ride(c, DT, true)
  assert.ok(at(c) === 1 && at(d) === 0, 'reduced motion does not press at once')
  reset()
}

// ------------------------------------------------------------ the island
{
  const seed = seedOf('pianow')
  const prof = profileOf('keys')
  const worldOf = (x: number, z: number) => ({
    x: x * Math.cos(rot) + z * Math.sin(rot),
    z: -x * Math.sin(rot) + z * Math.cos(rot),
  })
  // The case and a board's length round it, all on the flat top.
  for (const [x, z] of [[-1, -1], [1, -1], [1, 1], [-1, 1], [0, 1], [1, 0], [-1, 0], [0, -1]] as const) {
    const lx = x * (CASE.half + 1.0)
    const lz = z > 0 ? CASE.z1 + 1.0 : z < 0 ? CASE.fall.z0 - 1.0 : 0
    const w = worldOf(lx, lz)
    assert.equal(profileAt(R, seed, w.x, w.z, prof), 0, `the island is not flat at (${lx}, ${lz})`)
  }
  assert.ok(2 * CASE.half <= bw && CASE.fall.top <= bh && CASE.z1 - CASE.fall.z0 <= bd, 'the case is outside the frontmatter box')
  const wl = toLocal(wx, wz)
  assert.ok(Math.hypot(wx - px, wz - pz) < radius, 'the waypoint is outside the radius')
  assert.ok(wl.z > CASE.z1 + 2 && Math.abs(wl.x) < CASE.half, 'the deep link is not in front of the keys')
  assert.equal(profileAt(R, seed, wx - px, wz - pz, prof), 0, 'the deep link is not on the flat top')
}

// --------------------------------------------------------------- the file

function meshesFromGlb(path: string): { name: string; pos: Float32Array }[] {
  const b = readFileSync(path)
  const len = b.readUInt32LE(12)
  const j = JSON.parse(b.subarray(20, 20 + len).toString()) as {
    nodes: { name?: string; mesh?: number; translation?: number[]; rotation?: number[]; scale?: number[] }[]
    meshes: { primitives: { attributes: { POSITION: number } }[] }[]
    accessors: { bufferView: number; byteOffset?: number; count: number }[]
    bufferViews: { byteOffset?: number; byteLength: number }[]
  }
  const bin = 20 + len + 8
  const out: { name: string; pos: Float32Array }[] = []
  for (const n of j.nodes) {
    if (n.mesh === undefined) continue
    assert.ok(!n.translation && !n.rotation && !n.scale, `${path}: a node with a transform`)
    for (const prim of j.meshes[n.mesh]!.primitives) {
      const acc = j.accessors[prim.attributes.POSITION]!
      const view = j.bufferViews[acc.bufferView]!
      const off = bin + (view.byteOffset ?? 0) + (acc.byteOffset ?? 0)
      out.push({ name: n.name ?? '', pos: new Float32Array(b.buffer.slice(b.byteOffset + off, b.byteOffset + off + acc.count * 12)) })
    }
  }
  return out
}

{
  const meshes = meshesFromGlb(new URL('./models/pianow.glb', import.meta.url).pathname)
  assert.deepEqual(meshes.map((m) => m.name).sort(), ['panel_bed', 'panel_black', 'panel_fallboard', 'panel_white'])
  // Every vertex of a key inside the box of the key the shader will give it —
  // by the same arithmetic the shader uses, off `positionLocal.x`.
  const x0 = -(WHITE.n * WHITE.pitch) / 2
  for (const name of ['panel_white', 'panel_black']) {
    const black = name === 'panel_black'
    const pos = meshes.find((m) => m.name === name)!.pos
    const seen = new Set<number>()
    for (let i = 0; i < pos.length; i += 3) {
      const x = pos[i]!, y = pos[i + 1]!, z = pos[i + 2]!
      const along = (x - x0) / WHITE.pitch
      const slot = black ? Math.round(along) - 1 : Math.floor(along)
      const k = KEYS.find((q) => q.black === black && q.slot === slot)
      assert.ok(k, `${name}: a vertex at x ${x.toFixed(3)} in no key's slot`)
      seen.add(k.id)
      assert.ok(x >= k.x0 - 1e-4 && x <= k.x1 + 1e-4 && y >= k.y0 - 1e-4 && y <= k.top + 1e-4 &&
        z >= k.z0 - 1e-4 && z <= k.z1 + 1e-4, `${name}: a vertex of ${nameOf(k.note)} outside its box`)
    }
    assert.equal(seen.size, black ? 10 : 15, `${name}: not every key is in the file`)
  }
  const fall = meshes.find((m) => m.name === 'panel_fallboard')!.pos
  let top = 0
  for (let i = 1; i < fall.length; i += 3) top = Math.max(top, fall[i]!)
  assert.ok(near(top, CASE.fall.top, 1e-4), 'the fallboard is not as tall as the wall that stands for it')
}

// ------------------------------------------------------------- the plate
// The /work plate and the case study's stage: the keyboard where the render
// put it (`tools/pianow_plate.py` asserts its camera is `project`), the song
// inside it, and every key found under the pointer.
{
  assert.deepEqual(PLATE_KEYS.map((k) => nameOf(k.note)),
    ['C4', 'D4', 'E4', 'F4', 'G4', 'A4', 'B4', 'C5', 'C♯4', 'D♯4', 'F♯4', 'G♯4', 'A♯4'])
  // The whole keyboard, front to roll, on the plate with room round it.
  for (const [x, y, z] of [[0, -KB.depth, 0], [KB.n, -KB.depth, 0], [0, 0, KB.line], [KB.n, 0, KB.line], [0, 0, KB.far], [KB.n, 0, KB.far]] as const) {
    const [px, py] = project(x, y, z)
    assert.ok(px > 20 && px < PW - 20 && py > 40 && py < PH - 100, `(${x}, ${y}, ${z}) is off the plate at ${px.toFixed(0)}, ${py.toFixed(0)}`)
  }
  // Every key found at the middle of its top and of its front; the slots
  // either side of a black key are the whites'.
  PLATE_KEYS.forEach((k, i) => {
    for (const q of k.black ? [keyQuad(k)] : [keyQuad(k), keyFront(k)]) {
      const cx = q.reduce((s, p) => s + p[0], 0) / 4
      const cy = q.reduce((s, p) => s + p[1], 0) / 4
      assert.equal(plateKeyAt(cx, cy), i, `${nameOf(k.note)} is not under the pointer at its own middle`)
    }
  })
  const [fx, fy] = project(0.25, 0, -1)
  assert.equal(plateKeyAt(fx, fy), 0, 'the front of C is not C')
  assert.equal(plateKeyAt(PW / 2, 60), -1, 'a key up the roll')
  // The song: eight bars of four, every note in the octave's first five
  // whites, ending on C; and at its first beat the first note's front is at
  // the felt and nothing is past it.
  assert.equal(SONG_BEATS, 32, 'the Ode is not eight bars of four')
  assert.ok(SONG.every((n) => n.key >= 0 && n.key <= 4 && !PLATE_KEYS[n.key]!.black), 'a note off the five fingers of C position')
  assert.equal(nameOf(PLATE_KEYS[SONG[SONG.length - 1]!.key]!.note), 'C4', 'the Ode does not end on C')
  const first = noteQuad(SONG[0]!, SONG[0]!.beat)!
  assert.ok(near(first[0]![1], project(PLATE_KEYS[SONG[0]!.key]!.x0 + 0.12, 0.06, KB.line)[1], 1e-6), 'the first note does not wait at the felt')
  for (const n of SONG.slice(1)) {
    const q = noteQuad(n, SONG[0]!.beat)
    if (q) assert.ok(q[0]![1] < first[0]![1], 'a note past the first')
  }
}

console.log('pianow: keys, floor, press, island, file and plate hold')
