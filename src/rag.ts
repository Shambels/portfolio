/**
 * RAG Lab's drawer: its picture on `/work` and in the case study's stage. Pure, no three and
 * no DOM, so `rag.check.ts` can hold it in node. Its island is the lanterns (`field.ts`).
 */

/** A small hash, so a question is a number and what it finds follows from it. */
const roll = (n: number, k: number) => {
  let h = Math.imul(n + 1, 0x9e3779b1) ^ Math.imul(k + 1, 0x85ebca6b)
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d)
  return ((h ^ (h >>> 13)) >>> 0) / 4294967296
}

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
