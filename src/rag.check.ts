/**
 * Ask RAG Lab's cabinet questions in node. `node src/rag.check.ts`.
 *
 * Held: **the questions** — ten kept for every one that has an answer, one a
 * column, bottom row to top, no step more than a row and no two jumps back to
 * back; every fourth with nothing kept; neighbours that are not the same
 * staircase. **The search** — thirty out at once, ten left, none for a
 * refusal. **The climb** — a board ridden up the real floor with the world's
 * own gravity and jump gets to the lamp on every staircase, jumping only where
 * a row changes, and one that never jumps does not. **Underneath** — a drawer
 * over his head is not his floor. **The island and the file** — all of it on
 * the flat top and inside the box, every drawer where the shader looks for it.
 */
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { deckAt, profileAt, profileOf, seedOf, type Hit } from './plateau.ts'
import {
  ASK, CAB, COLS, COUNT, DONE, DRAWER, FOOT, GIRTH, HEAD, LAMP, LAMP_AT, OUT, PITCH, RAG, REACH, ROWS, SORTED,
  WING, answerable, blocked, cardAt, cardQuad, folderBox, project, search, ARCHIVED, BIN, FOLDER, FOLDER_CELL, PH, PW, cabTop, colX, idOf, kept, outAt, ragDeck, shut, stepRag, topOf,
} from './rag.ts'

const DT = 1 / 120
// The world's own, `Ship.tsx`.
const SPEED = 7.5, GRAV = 9, JUMP = 5.2

const fm = readFileSync(new URL('./content/projects/rag-lab.en.mdx', import.meta.url), 'utf8')
const nums = (key: string) => fm.match(new RegExp(`^${key}: \\[?([-\\d., ]+)\\]?$`, 'm'))![1]!.split(',').map(Number)
const [px, pz] = nums('pos') as [number, number]
const [radius] = nums('radius') as [number]
const [wx, wz] = nums('waypoint') as [number, number]
const [bw, bh, bd] = nums('size') as [number, number, number]
assert.match(fm, /^landmark: rag$/m)

// --------------------------------------------------------------- questions
{
  const seen = new Set<string>()
  let drops = 0
  for (let n = 0; n < 400; n++) {
    const path = kept(n)
    assert.equal(path === null, !answerable(n), `question ${n}`)
    if (!path) continue
    assert.equal(path.length, COLS)
    assert.ok(path[0] === 0 && path[COLS - 1] === ROWS - 1, `question ${n} does not go from the bottom row to the top: ${path}`)
    for (let c = 1; c < COLS; c++) {
      const d = path[c]! - path[c - 1]!
      assert.ok(Math.abs(d) <= 1, `question ${n} skips a row: ${path}`)
      assert.ok(path[c]! >= 0 && path[c]! < ROWS, `question ${n} leaves the rows: ${path}`)
      if (d < 0) drops++
      if (c > 1) assert.ok(!(d === 1 && path[c - 1]! - path[c - 2]! === 1), `question ${n}: two jumps back to back: ${path}`)
    }
    seen.add(path.join(''))
  }
  assert.ok(answerable(0), 'the first question has no answer')
  assert.ok(seen.size > 40, `only ${seen.size} staircases in 300`)
  assert.ok(drops > 20, 'no staircase ever drops a row')
  for (let n = 0; n < 12; n++) if (kept(n) && kept(n + 1)) assert.notDeepEqual(kept(n), kept(n + 1), `question ${n + 1} is question ${n} again`)
  assert.ok(DRAWER.rise < REACH && DRAWER.rise + DRAWER.row > REACH, 'a step is not ridden, or a row is not jumped')
  assert.ok(DRAWER.rise + DRAWER.row - REACH < (JUMP * JUMP) / (2 * GRAV), 'a row is higher than a jump')
}

// --------------------------------------------------------------- the search
{
  const out = (n: number, t: number) => Array.from({ length: COUNT }, (_, i) => outAt(n, i, t)).filter((o) => o > 0.99).length
  for (let n = 0; n < 8; n++) {
    assert.equal(out(n, 0), 0)
    assert.equal(out(n, ASK.out + ASK.slide + 0.01), COUNT, 'the thirty are not all out')
    assert.equal(out(n, DONE + 0.01), answerable(n) ? COLS : 0, `question ${n} leaves the wrong drawers`)
    const shutAgain = Array.from({ length: COUNT }, (_, i) => outAt(n, i, DONE + 0.01)).filter((o) => o < 1e-9).length
    assert.equal(shutAgain, answerable(n) ? COUNT - COLS : COUNT, 'a drawer left ajar')
  }
}

// ---------------------------------------------------------------- the climb
/** Ride along the middle of the drawers from the left, `jumps` deciding. */
function climb(jumps: boolean): { got: number; jumped: number; hits: Hit[]; secs: number } {
  const p = { x: colX(0) - 2.2, z: CAB.face + DRAWER.out / 2, vx: SPEED, vz: 0 }
  let y = 0, vy = 0, jumped = 0, t = 0
  const hits: Hit[] = []
  // Let the search finish before he starts.
  FOOT.y = 0
  while (RAG.t < DONE + 0.1) stepRag(DT, true, p.x, 20, true, hits)
  const path = kept(RAG.n)!
  for (; t < 12 && p.x < colX(COLS - 1) + 1.2 && RAG.got < COLS - 1; t += DT) {
    FOOT.y = y
    p.vx += (SPEED - p.vx) * Math.min(1, DT * 4)
    p.x += p.vx * DT
    blocked(p)
    const floor = ragDeck(p.x, p.z)
    const on = y <= floor + 0.02
    const c = Math.floor((p.x - colX(0)) / PITCH + 0.5)
    // Jump when the next column's row is higher and he is on the one before.
    if (jumps && on && c >= 0 && c < COLS - 1 && path[c + 1]! > path[c]!) { vy = JUMP; jumped++ }
    vy -= GRAV * DT
    y += vy * DT
    const bed = ragDeck(p.x, p.z)
    if (y < bed) { y = bed; vy = Math.max(vy, 0) }
    FOOT.y = y
    stepRag(DT, true, p.x, p.z, y <= bed + 1e-9, hits)
  }
  return { got: RAG.got, jumped, hits, secs: t }
}
{
  let asked = 0, longest = 0
  for (let k = 0; k < 24; k++) {
    shut()
    const none: Hit[] = []
    stepRag(DT, true, 0, 20, true, none)
    if (!answerable(RAG.n)) {
      while (RAG.t < DONE + 1) stepRag(DT, true, 0, 20, true, none)
      assert.ok(LAMP.no > 0.9 && LAMP.on < 0.05, 'the lamp does not refuse')
      assert.ok(OUT.every((o) => o === 0), 'a way up from a question with no answer')
      continue
    }
    const r = climb(true)
    assert.equal(r.got, COLS - 1, `question ${RAG.n} (${kept(RAG.n)}) stops at column ${r.got}`)
    assert.ok(r.jumped >= 1 && r.jumped <= 5, `${r.jumped} jumps`)
    assert.ok(r.hits.some((h) => h.kind === 'cite' && h.note === COLS - 1), 'the lamp is not cited')
    asked++
    longest = Math.max(longest, r.secs)
  }
  assert.equal(asked, 18, 'not three in four')
  shut()
  stepRag(DT, true, 0, 20, true, [])
  while (!answerable(RAG.n)) { shut(); stepRag(DT, true, 0, 20, true, []) }
  const flat = climb(false)
  assert.ok(flat.got < COLS - 1, 'got to the lamp without jumping')
  assert.ok(longest < 6, `a climb takes ${longest.toFixed(1)} s`)
}

// --------------------------------------------------------------- underneath
{
  shut()
  OUT.fill(1)
  const z = CAB.face + 1
  FOOT.y = 0
  assert.equal(ragDeck(colX(0), z), topOf(0, 0), 'the bottom drawer is not ridden onto off the grass')
  assert.equal(ragDeck(colX(COLS - 1), z), 0, 'the top drawer is the floor of a man on the grass')
  assert.equal(deckAt('rag', colX(0), z), topOf(0, 0), 'deckAt does not read the drawers')
  assert.equal(ragDeck(colX(0), CAB.face - 0.1), 0, 'floor inside the cabinet')
  const p = { x: colX(4), z: CAB.face + DRAWER.out + 0.2, vx: 0, vz: -5 }
  assert.ok(blocked(p) > 4 && p.vz === 0 && p.z >= CAB.face + DRAWER.out + GIRTH - 1e-9, 'ridden into the front of a drawer')
  // Under the highest: room for him, so nothing stops him.
  OUT.fill(0)
  OUT[idOf(COLS - 1, 2)] = 1
  assert.ok(topOf(COLS - 1, 2) - DRAWER.h > HEAD, 'the last drawer hangs too low to pass under')
  const q = { x: colX(COLS - 1), z, vx: 3, vz: 0 }
  assert.equal(blocked(q), 0, 'stopped by a drawer over his head')
  // The saucer is over all of it.
  FOOT.y = 1e9
  assert.equal(ragDeck(colX(COLS - 1), z), topOf(COLS - 1, 2))
  shut()
}

// --------------------------------------------------------------- the island
{
  const R = radius * 1.9
  const rot = Math.atan2(-px, -pz)
  const seed = seedOf('rag-lab')
  const half = (COLS * PITCH) / 2
  for (const [lx, lz] of [[-half - 1, CAB.back - 0.6], [half + 1, CAB.back - 0.6], [half + 1, 2.8], [-half - 1, 2.8], [0, 3.5], [-half - 1.6, 1]] as const) {
    const x = lx * Math.cos(rot) + lz * Math.sin(rot)
    const z = -lx * Math.sin(rot) + lz * Math.cos(rot)
    assert.equal(profileAt(R, seed, x, z, profileOf('rag')), 0, `the island is not flat at (${lx}, ${lz})`)
  }
  assert.ok(half + WING.x1 <= bw && LAMP_AT.head + 0.3 <= bh && CAB.face - CAB.back + 1 <= bd, 'outside the frontmatter box')
  const lz = (wx - px) * Math.sin(rot) + (wz - pz) * Math.cos(rot)
  assert.ok(Math.hypot(wx - px, wz - pz) < radius, 'the waypoint is outside the radius')
  assert.ok(lz > CAB.face + DRAWER.out + 2, 'the deep link is under the drawers')
  assert.ok(SORTED < 1.6, 'he is at the stairs before they are')
}

// ----------------------------------------------------------------- the file
{
  const b = readFileSync(new URL('./models/rag.glb', import.meta.url))
  const len = b.readUInt32LE(12)
  const j = JSON.parse(b.subarray(20, 20 + len).toString()) as {
    nodes: { name?: string; mesh?: number }[]
    meshes: { primitives: { attributes: { POSITION: number } }[] }[]
    accessors: { bufferView: number; byteOffset?: number; count: number }[]
    bufferViews: { byteOffset?: number }[]
  }
  const names = j.nodes.map((n) => n.name)
  for (const want of ['frame_ragcase', 'frame_ragwing', 'panel_ragdrawer', 'panel_ragpaper', 'lamp_raglabel', 'frame_raghandle', 'panel_ragold', 'dark_ragseal', 'frame_raglamp', 'lamp_ragbulb']) {
    assert.ok(names.includes(want), `${want} is not in rag.glb`)
  }
  // Every vertex that slides, in the cell of the drawer it belongs to, by the
  // shader's own arithmetic.
  for (const n of j.nodes) {
    if (!['panel_ragdrawer', 'panel_ragpaper', 'lamp_raglabel', 'frame_raghandle'].includes(n.name ?? '')) continue
    const acc = j.accessors[j.meshes[n.mesh!]!.primitives[0]!.attributes.POSITION]!
    const off = b.byteOffset + 20 + len + 8 + (j.bufferViews[acc.bufferView]!.byteOffset ?? 0) + (acc.byteOffset ?? 0)
    const pos = new Float32Array(b.buffer.slice(off, off + acc.count * 12))
    const found = new Set<number>()
    for (let i = 0; i < pos.length; i += 3) {
      const c = Math.floor((pos[i]! + (COLS * PITCH) / 2) / PITCH)
      const r = Math.floor((pos[i + 1]! - (topOf(c, 0) - DRAWER.h - 0.02)) / DRAWER.row)
      assert.ok(c >= 0 && c < COLS && r >= 0 && r < ROWS, `${n.name}: a vertex in no drawer, ${c}, ${r}`)
      assert.ok(pos[i + 1]! <= topOf(c, r) + 1e-4, `${n.name}: higher than its own floor`)
      found.add(idOf(c, r))
    }
    assert.equal(found.size, COUNT, `${n.name}: not every drawer has one`)
  }
  assert.ok(cabTop(COLS - 1) < bh)
}

// -------------------------------------------------------------- the plate
{
  for (const [x, y, z] of [[-BIN.front.half, BIN.front.foot, BIN.front.z], [BIN.front.half, BIN.front.top, BIN.front.z], [0, 0, -BIN.long]] as const) {
    const [a, b] = project(x, y, z)
    assert.ok(a > 20 && a < PW - 20 && b > 300 && b < PH - 20, `the drawer is off the plate at ${a.toFixed(0)}, ${b.toFixed(0)}`)
  }
  for (let i = 0; i < 4; i++) {
    const q = cardQuad(i)
    const mid = (j: 0 | 1) => q.reduce((s, p) => s + p[j], 0) / 4
    assert.equal(cardAt(mid(0), mid(1)), i, `card ${i} is not under the pointer at its own middle`)
  }
  assert.equal(cardAt(PW / 2, 200), -1, 'a question above the drawer')
  for (let i = 1; i < FOLDER.n; i++) {
    const a = folderBox(i - 1, 0), b = folderBox(i, 0)
    assert.ok(b.y < a.y - 2 && b.w < a.w, `folder ${i} is hidden behind ${i - 1}`)
    assert.ok(folderBox(i, 1).y < b.y - 60, 'a folder that does not stand up')
  }
  const { w, h } = folderBox(0, 0)
  assert.ok(Math.abs(w / h - FOLDER_CELL.w / FOLDER_CELL.h) < 0.35, 'the folder is stretched')
  for (let n = 0; n < 4; n++) {
    const { found, best } = search(n)
    assert.equal(found.length, 30)
    assert.equal(new Set(best).size, 10)
    assert.ok(best.every((i) => found.includes(i) && !ARCHIVED.includes(i)), 'an archived folder kept')
  }
}

console.log('rag: questions, search, climb, island, file and plate hold')
