/**
 * RAG Lab's island: a filing cabinet as wide as a house, and a staircase that
 * is whatever the search found. Pure, no three and no DOM, so `rag.check.ts`
 * can ask it questions in node.
 *
 * Arriving is asking. Thirty drawers slide out — the thirty passages the
 * search brings back — then twenty go home and the ten the ranking kept stay
 * out: one a column, left to right, higher and higher, and they are the way up
 * to the lamp. Another question, another staircase. Under the thirty are the
 * drawers that never open, the drafts and the archives, which the search is
 * not allowed to see. And every fourth question has no answer in the
 * cabinet: all thirty go home, the lamp goes red, and there is no way up.
 * "Je ne sais pas" is a thing this project does on purpose.
 *
 * The drawers are a floor (`deckAt` in `plateau.ts` reads `ragDeck`) but,
 * unlike everything else here that is one, a floor with an underneath: three
 * drawers of a column hang over each other. So a drawer is a floor only to a
 * board that could get onto it — its top no more than `REACH` over where the
 * board is — and a thing in the way otherwise (`blocked`), and where he is is
 * `FOOT`, which `Ship` writes before it asks. A step of `RISE` is ridden up;
 * one a whole row higher has to be jumped.
 *
 * Landmark space, metres: +Z toward the world's centre, y up from the plateau.
 * `tools/rag.py` builds the model from `layout()`, run in node.
 */

import type { Hit } from './plateau.ts'

/** Ten columns of three. The thirty the search returns. */
export const COLS = 10
export const ROWS = 3
export const PITCH = 1.5
const X0 = -(COLS * PITCH) / 2
/** A drawer: its width, its height, the row it repeats at, and how much
 *  higher each column stands than the one to its left. */
export const DRAWER = { w: 1.42, h: 0.42, row: 0.46, first: 0.45, rise: 0.26, out: 2.2 }
/** The cabinets' face, their back, and how far they stand over their top row. */
export const CAB = { face: -0.2, back: -2.6, over: 0.16 }
/** How much higher than him a drawer's top may be and still be ridden onto,
 *  and how much room he needs under one to pass beneath it. */
export const REACH = 0.5
export const HEAD = 1.7
/** The board against a drawer's side: less than its half length, so the nose
 *  is over the next step while the rider waits to jump it. */
export const GIRTH = 0.5

/** The tall end panel past the last step. A jump at full speed is five columns
 *  long, so without it the best run at the stairs goes over the lamp and into
 *  the sea; he meets this and comes down on the tenth drawer instead. It takes
 *  his speed and gives none back, which is why it is here and not in `WALLED`. */
export const WING = { x0: (COLS * PITCH) / 2, x1: (COLS * PITCH) / 2 + 0.22, z1: CAB.face + DRAWER.out + 0.1, top: 4.9 }

/** The top of column `c`, row `r`. Row 0 is the lowest the search may open. */
export const topOf = (c: number, r: number) => DRAWER.first + DRAWER.rise * c + DRAWER.row * r
export const idOf = (c: number, r: number) => c * ROWS + r
export const COUNT = COLS * ROWS
export const colX = (c: number) => X0 + (c + 0.5) * PITCH
/** Where each cabinet's top is. */
export const cabTop = (c: number) => topOf(c, ROWS - 1) + CAB.over

// ------------------------------------------------------------- the questions

/** Every fourth has no answer. The first a visitor asks always has. */
export const answerable = (n: number) => n % 4 !== 3

/** A small hash, so a question is a number and its staircase follows from it. */
const roll = (n: number, k: number) => {
  let h = Math.imul(n + 1, 0x9e3779b1) ^ Math.imul(k + 1, 0x85ebca6b)
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d)
  return ((h ^ (h >>> 13)) >>> 0) / 4294967296
}

/**
 * The row kept in each column for question `n`, or null where nothing is. A
 * walk from the bottom row to the top one, never two rows at a time: two
 * jumps, or three and a drop between them, and everything else ridden.
 */
export function kept(n: number): number[] | null {
  if (!answerable(n)) return null
  const ups = roll(n, 0) < 0.45 ? 3 : 2
  for (let tries = 1; ; tries++) {
    // Where the rows change: distinct columns, in order, the last of three
    // ups taken after a drop so the walk never leaves the three rows.
    const at = Array.from({ length: COLS - 1 }, (_, i) => i + 1)
      .sort((a, b) => roll(n, tries * 31 + a) - roll(n, tries * 31 + b))
      .slice(0, ups === 3 ? 4 : 2)
      .sort((a, b) => a - b)
    const steps = ups === 3 ? (roll(n, tries) < 0.5 ? [1, -1, 1, 1] : [1, 1, -1, 1]) : [1, 1]
    // Two jumps back to back is a wall; leave a step to land on between them.
    if (at.some((c, i) => i > 0 && steps[i] === 1 && steps[i - 1] === 1 && c - at[i - 1]! < 2)) continue
    let r = 0
    return Array.from({ length: COLS }, (_, c) => {
      const i = at.indexOf(c)
      if (i >= 0) r += steps[i]!
      return r
    })
  }
}

// ------------------------------------------------------------------ the state

/** How long the search takes: the thirty come out over `out`, are held, and
 *  the ones not kept go home over `home`. A drawer's own travel is `slide`. */
export const ASK = { out: 0.55, hold: 0.45, home: 0.45, slide: 0.3 }
/** When the twenty start going home, and when the search is over. */
export const SORTED = ASK.out + ASK.slide + ASK.hold
export const DONE = SORTED + ASK.home + ASK.slide
/** How long a refusal is left standing before the next question, and how long
 *  he has been down off the stairs before they are asked for again. */
export const NEXT = { refused: 2.6, down: 1.2 }

export const RAG = {
  /** Which question is being asked, and for how long; -1 is nobody here. */
  n: -1,
  t: 0,
  /** The furthest column he has stood on for this question, or -1. */
  got: -1,
  /** How long he has been back on the ground since he got to the lamp. */
  down: 0,
}
/** How far out each drawer is, 0 to 1, and how lit its label is. */
export const OUT = new Float64Array(COUNT)
export const LABEL_LIT = new Float64Array(COUNT)
/** The lamp: how bright, and how red. */
export const LAMP = { on: 0, no: 0 }
/** How high the board is over the plateau — `Ship` writes it every frame
 *  before anything reads the floor. The saucer writes a great height: it
 *  hovers over whatever is there. */
export const FOOT = { y: 1e9 }

/** Back to a shut cabinet that nobody has asked anything. */
export function shut(): void {
  RAG.n = -1
  RAG.t = RAG.down = 0
  RAG.got = -1
  OUT.fill(0)
  LABEL_LIT.fill(0)
  LAMP.on = LAMP.no = 0
}

const easeInOut = (t: number) => {
  const k = Math.min(Math.max(t, 0), 1)
  return k * k * (3 - 2 * k)
}

/** Where drawer `id` is `t` seconds into question `n`: out with the thirty,
 *  in no order anyone could read, and home again unless it was kept. */
export function outAt(n: number, id: number, t: number): number {
  const opened = easeInOut((t - roll(n, 100 + id) * ASK.out) / ASK.slide)
  const c = Math.floor(id / ROWS)
  if (kept(n)?.[c] === id % ROWS) return opened
  return opened * (1 - easeInOut((t - SORTED - roll(n, 200 + id) * ASK.home) / ASK.slide))
}

/** How many questions have been asked since the page opened. */
let asked = 0

/**
 * One frame. `near` is whether he is at the island; `lx, lz` where he is on it
 * and `on` whether he is standing rather than in the air. Events — a drawer
 * running on its slides, a source cited — are pushed for the sound. Under
 * reduced motion nothing slides: the staircase is simply there.
 */
export function stepRag(dt: number, near: boolean, lx: number, lz: number, on: boolean,
  hits: Hit[], instant = false): void {
  if (!near) {
    // Gone: everything slides shut behind him, and the next visit is the next
    // question.
    RAG.n = -1
    RAG.got = -1
    for (let i = 0; i < COUNT; i++) {
      OUT[i] = instant ? 0 : Math.max(OUT[i]! - dt / ASK.slide, 0)
      LABEL_LIT[i] = Math.max(LABEL_LIT[i]! - dt * 3, 0)
    }
    LAMP.on = Math.max(LAMP.on - dt, 0)
    LAMP.no = Math.max(LAMP.no - dt, 0)
    return
  }
  if (RAG.n < 0) {
    RAG.n = asked++
    RAG.t = instant ? DONE : 0
    RAG.down = 0
    RAG.got = -1
  }
  const was = RAG.t
  RAG.t += dt
  const path = path_(RAG.n)
  for (let i = 0; i < COUNT; i++) {
    const a = outAt(RAG.n, i, RAG.t)
    // A fifth of them are heard: thirty at once is a crash, not a cabinet.
    if (i % 5 === 0) {
      const opens = roll(RAG.n, 100 + i) * ASK.out
      const shuts = SORTED + roll(RAG.n, 200 + i) * ASK.home
      if (was <= opens && RAG.t > opens) hits.push({ kind: 'drawer', force: 0.5 })
      if (was <= shuts && RAG.t > shuts && path?.[Math.floor(i / ROWS)] !== i % ROWS) hits.push({ kind: 'drawer', force: 0.3 })
    }
    OUT[i] = a
    const keep = path?.[Math.floor(i / ROWS)] === i % ROWS && RAG.t > SORTED
    const want = keep ? (Math.floor(i / ROWS) <= RAG.got ? 1 : 0.45) : 0
    LABEL_LIT[i]! += (want - LABEL_LIT[i]!) * Math.min(1, dt * 8)
  }
  // Standing on one of the ten is citing it: each the first time, and each a
  // note higher. The lamp is how much of the answer he has.
  const c = columnAt(lx)
  const stands = on && path && RAG.t > SORTED && c >= 0 && lz > CAB.face && lz < CAB.face + DRAWER.out
    && (FOOT.y > 100 || Math.abs(FOOT.y - topOf(c, path[c]!)) < 0.12)
  if (stands && c > RAG.got) {
    RAG.got = c
    hits.push({ kind: 'cite', force: c === COLS - 1 ? 1 : 0.5, note: c })
  }
  const lamp = !path ? 0 : RAG.got === COLS - 1 ? 1 : (RAG.got + 1) * 0.04
  LAMP.on += (lamp - LAMP.on) * Math.min(1, dt * 6)
  const no = !path && RAG.t > DONE ? 1 : 0
  LAMP.no += (no - LAMP.no) * Math.min(1, dt * 5)
  // And again: after a refusal, or once he has been up and come down.
  const off = FOOT.y > 100 ? c < 0 || lz > CAB.face + DRAWER.out : FOOT.y < 0.1
  if (off && RAG.got === COLS - 1) RAG.down += dt
  if ((!path && RAG.t > DONE + NEXT.refused) || RAG.down > NEXT.down) RAG.n = -1
}

/** `kept`, remembered for the question in hand. */
const path_ = (() => {
  let n = -2
  let path: number[] | null = null
  return (q: number) => {
    if (q !== n) { n = q; path = kept(q) }
    return path
  }
})()

// ------------------------------------------------------------------ the floor

/** The column a landmark-local x is over, or -1. */
export function columnAt(lx: number): number {
  const c = Math.floor((lx - X0) / PITCH)
  return c >= 0 && c < COLS ? c : -1
}

/** The floor over the drawers, relative to the plateau: the highest top in
 *  this column that is out this far and that he could be standing on. */
export function ragDeck(lx: number, lz: number): number {
  const c = columnAt(lx)
  if (c < 0 || lz < CAB.face) return 0
  let h = 0
  for (let r = 0; r < ROWS; r++) {
    const top = topOf(c, r)
    if (lz > CAB.face + OUT[idOf(c, r)]! * DRAWER.out || top > FOOT.y + REACH) continue
    h = Math.max(h, top)
  }
  return h
}

/**
 * What a drawer does to somebody it is in the way of: too high to ride onto
 * and too low to pass under. Moves `p` out of it and takes the part of the
 * velocity going in — it does not bounce him, because the next thing he does
 * is jump, and he should still be where he was standing. Landmark space.
 * Returns how hard he hit it.
 */
export function blocked(p: { x: number; z: number; vx: number; vz: number }): number {
  let hit = 0
  // The saucer is over all of it but the end panel, which `FOOT` does not lift
  // anyone over: the drawers first, then that.
  for (let id = 0; id <= COUNT; id++) {
    let x0 = WING.x0, x1 = WING.x1, z1 = WING.z1
    if (id < COUNT) {
      const out = OUT[id]! * DRAWER.out
      if (out < 0.05) continue
      const c = Math.floor(id / ROWS)
      const top = topOf(c, id % ROWS)
      if (top <= FOOT.y + REACH || top - DRAWER.h >= FOOT.y + HEAD) continue
      x0 = X0 + c * PITCH
      x1 = x0 + PITCH
      z1 = CAB.face + out
    }
    const qx = Math.min(Math.max(p.x, x0), x1)
    const qz = Math.min(Math.max(p.z, CAB.face), z1)
    let nx = p.x - qx, nz = p.z - qz
    let d = Math.hypot(nx, nz)
    if (d >= GIRTH) continue
    if (d > 1e-6) { nx /= d; nz /= d } else {
      // Inside it: out of the front, or the nearer side.
      const side = p.x - x0 < x1 - p.x ? -1 : 1
      const deep = side < 0 ? p.x - x0 : x1 - p.x
      if (z1 - p.z <= deep) { nx = 0; nz = 1; d = p.z - z1 } else { nx = side; nz = 0; d = -deep }
    }
    p.x += nx * (GIRTH - d)
    p.z += nz * (GIRTH - d)
    const vn = p.vx * nx + p.vz * nz
    if (vn < 0) {
      p.vx -= vn * nx
      p.vz -= vn * nz
      hit = Math.max(hit, -vn)
    }
  }
  return hit
}

// ------------------------------------------------------------------ the model

/** The lamp on the last cabinet: its foot, its neck and the shade's middle,
 *  out over the last step. */
export const LAMP_AT = { x: colX(COLS - 1), foot: cabTop(COLS - 1), head: cabTop(COLS - 1) + 1.15, z: 0.35 }

/** Everything `tools/rag.py` builds, as JSON. */
export function layout() {
  const drawer = (c: number, top: number) =>
    [colX(c) - DRAWER.w / 2, top - DRAWER.h, CAB.face - DRAWER.out, colX(c) + DRAWER.w / 2, top, CAB.face]
  const old: number[][] = []
  for (let c = 0; c < COLS; c++) {
    for (let top = topOf(c, -1); top - DRAWER.h > 0.02; top -= DRAWER.row) old.push(drawer(c, top))
  }
  return {
    cabinets: Array.from({ length: COLS }, (_, c) =>
      [X0 + c * PITCH, 0, CAB.back, X0 + (c + 1) * PITCH, cabTop(c), CAB.face]),
    drawers: Array.from({ length: COUNT }, (_, id) => drawer(Math.floor(id / ROWS), topOf(Math.floor(id / ROWS), id % ROWS))),
    old,
    wing: [WING.x0, 0, CAB.back, WING.x1, WING.top, WING.z1],
    lamp: LAMP_AT,
  }
}

// ================================================================ the plate
// The /work stage's picture and the case study's stage: one drawer, seen from
// where you stand to go through it. `tools/rag_plate.py` renders the drawer,
// its front and one folder from these numbers; `Drawer.tsx` and `Recall.tsx`
// stand the folders in it through `project`.
//
// Units are decimetres, near enough. x across the drawer, y up from its rim,
// z toward the person, the drawer's front at 0.

export const PW = 900
export const PH = 1162

export const BIN = {
  /** Half the drawer's inside width, how deep it is, and how long. */
  half: 5, deep: 6.1, long: 27,
  /** The front: half its width, its top over the rim, its foot, its face. */
  front: { half: 5.55, top: 0.35, foot: -6.4, z: 0.5 },
}
/** A folder: its width, its height to the edge, its tab above that, how far
 *  it stands up when the search brings it back, and how many there are. */
export const FOLDER = { w: 9.5, h: 5, tab: 0.85, edge: -0.9, lift: 2.7, n: 36, first: -0.9, gap: 0.72 }
export const FOLDER_CELL = { w: 640, h: 394 } // px, one of the three in the sprite

export const CAM = { eye: [0, 8.5, 20] as const, at: [0, 0, -7] as const, fovY: 42 }

const sub = (a: readonly number[], b: readonly number[]) => [a[0]! - b[0]!, a[1]! - b[1]!, a[2]! - b[2]!]
const norm = (v: number[]) => { const l = Math.hypot(...v); return v.map((c) => c / l) }
const dot = (a: number[], b: number[]) => a[0]! * b[0]! + a[1]! * b[1]! + a[2]! * b[2]!
const FWD = norm(sub(CAM.at, CAM.eye))
const UPV = [0, -FWD[2]!, FWD[1]!]
const FOCAL = 1 / Math.tan((CAM.fovY * Math.PI) / 360)

/** A point on the plate, in its pixels: the pinhole Blender renders with. The
 *  camera stands on the drawer's own middle, so its right is +x. */
export function project(x: number, y: number, z: number): [number, number] {
  const d = sub([x, y, z], CAM.eye)
  const zc = dot(d, FWD)
  return [((d[0]! / zc * FOCAL / (PW / PH) + 1) / 2) * PW, ((1 - (dot(d, UPV) / zc) * FOCAL) / 2) * PH]
}

export const folderZ = (i: number) => FOLDER.first - i * FOLDER.gap

/** Where folder `i` is drawn, standing `lift` (0 to 1) of the way up: the box
 *  its cell of the sprite fills. A folder faces the camera near enough that
 *  its keystone is under two pixels, so a box is what it is. */
export function folderBox(i: number, lift: number): { x: number; y: number; w: number; h: number } {
  const z = folderZ(i)
  const up = FOLDER.lift * lift
  const top = FOLDER.edge + FOLDER.tab + up
  const [x0, y0] = project(-FOLDER.w / 2, top, z)
  const [x1] = project(FOLDER.w / 2, top, z)
  const [, y1] = project(0, FOLDER.edge - FOLDER.h + up, z)
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 }
}

/** The four cards on the drawer's front: a question each. */
export const CARDS: [number, number, number, number][] = [
  [-5.05, -2.95, -0.15, -0.15], [0.15, -2.95, 5.05, -0.15],
  [-5.05, -6.1, -0.15, -3.3], [0.15, -6.1, 5.05, -3.3],
]
export const cardQuad = (i: number): [number, number][] => {
  const [x0, y0, x1, y1] = CARDS[i]!
  const z = BIN.front.z
  return [project(x0, y1, z), project(x1, y1, z), project(x1, y0, z), project(x0, y0, z)]
}
/** Which card a plate pixel is on, or -1. */
export function cardAt(px: number, py: number): number {
  return CARDS.findIndex((_, i) => {
    const q = cardQuad(i)
    return py >= q[0]![1] && py <= q[2]![1] && px >= Math.min(q[0]![0], q[3]![0]) && px <= Math.max(q[1]![0], q[2]![0])
  })
}

/**
 * What the search does for question `n` in the drawer: which thirty of the
 * thirty-six folders stand up, and the ten that stay, best first. The six that
 * never do are the drafts and the archives. A question with no answer keeps
 * nothing. Which folders is for show; that there are thirty and then ten is
 * the configuration in use.
 */
export const ARCHIVED = [4, 11, 17, 22, 28, 33]
export function search(n: number): { found: number[]; best: number[] } {
  const found = Array.from({ length: FOLDER.n }, (_, i) => i).filter((i) => !ARCHIVED.includes(i))
  const best = [...found].sort((a, b) => roll(n + 50, a) - roll(n + 50, b)).slice(0, 10)
  return { found, best }
}

/** Everything `tools/rag_plate.py` builds and frames, as JSON. */
export function plateLayout() {
  return {
    BIN, FOLDER, CAM, CARDS, cell: FOLDER_CELL,
    check: ([[0, 0, 0], [5, 0, 0], [-5, 0, -27], [4, -6, 0.5], [0, 3, -15]] as const)
      .map((p) => ({ p, at: project(p[0], p[1], p[2]) })),
  }
}
