// node src/body.check.ts — the rider is a person, in every pose he was recorded
// in (`body.poses.json`, written by `tools/poses.py` from the world itself), and
// `body.ts` can tell when he is not, on poses built here to be wrong.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { faults, measure, runFaults, slides, type Pose, type V3 } from './body.ts'

type Doing = { riding: boolean; turning: boolean; aloft: boolean }
type Frame = { pose: Pose; next: Pose; dt: number; doing: Doing }
const RUNS = JSON.parse(readFileSync(new URL('./body.poses.json', import.meta.url), 'utf8')) as
  { motion: string; frames: Frame[] }[]

/**
 * What is still open, by motion, with its numbers taken out. A fault here is
 * one the riding pose has not been brought to yet; a fault anywhere else fails,
 * and so does one listed here that has gone, so that this list only shrinks.
 */
const OPEN: Record<string, string[]> = {
  parked: ['hips #° off level'],
  cruising: ['hips #° off level'],
  'carve right': ['knee F # cm off its toes'],
  'jogging with the board': ['hips #° off level'],
  'running with the board': ['hips #° off level'],
}

// --- The recorded poses. ---------------------------------------------------

const MOTIONS = ['parked', 'cruising', 'carve left', 'carve right', 'jump and landing',
  'standing with the board', 'jogging with the board', 'running with the board']
assert.deepEqual(RUNS.map((r) => r.motion), MOTIONS, 'body.poses.json: rerun tools/poses.py')
const seen: Record<string, Set<string>> = {}
const strip = (f: string) => f.replace(/-?\d+(\.\d+)?/g, '#')
for (const run of RUNS) {
  assert.ok(run.frames.length >= 8, `${run.motion}: ${run.frames.length} poses, want 8`)
  const found = (seen[run.motion] = new Set<string>())
  const ms = run.frames.map((f) => measure(f.pose))
  const next = run.frames.map((f) => measure(f.next))
  const lowest = (k: string) => Math.min(...[...ms, ...next].map((m) => m[k]!))
  const floor = { F: lowest('footHF'), B: lowest('footHB') }
  for (const [i, f] of run.frames.entries()) {
    for (const x of faults(ms[i]!, f.doing)) found.add(strip(x))
    for (const x of slides(ms[i]!, next[i]!, f.dt, { ...f.doing, floor })) found.add(strip(x))
  }
  for (const x of runFaults(ms)) found.add(strip(x))
  // What each motion is, so that a recording of the wrong thing fails here.
  const d = run.frames.map((f) => f.doing)
  const riding = !run.motion.includes('board')
  assert.ok(d.every((x) => x.riding === riding), `${run.motion}: ${riding ? 'not riding' : 'not on foot'} throughout`)
  if (run.motion.startsWith('carve')) assert.ok(d.filter((x) => x.turning).length >= 6, `${run.motion}: not turning`)
  if (run.motion === 'jump and landing') {
    const up = d.findIndex((x) => x.aloft)
    assert.ok(up >= 0 && d.slice(up).some((x) => !x.aloft), 'the jump: never up, or never down')
  }
}
const extra: string[] = [], gone: string[] = []
for (const m of MOTIONS) {
  const open = new Set(OPEN[m] ?? [])
  for (const f of seen[m]!) if (!open.has(f)) extra.push(`${m}: ${f}`)
  for (const f of open) if (!seen[m]!.has(f)) gone.push(`${m}: ${f}`)
}
assert.deepEqual(extra, [], `the rider is not a person:\n  ${extra.join('\n  ')}`)
assert.deepEqual(gone, [], `fixed, so take it out of OPEN:\n  ${gone.join('\n  ')}`)

// --- And poses built wrong, each caught. -----------------------------------

/** A man standing tall, facing +z, arms hanging soft, as a pose. */
function stand(): Pose {
  const p: Record<string, V3> = {
    hips: [0, 1, 0], spine: [0, 1.12, 0.01], chest: [0, 1.28, 0.0], neck: [0, 1.5, -0.03], head: [0, 1.6, 0.0],
    armF_upper: [0.18, 1.45, 0], armF_fore: [0.2, 1.17, 0], armF_hand: [0.22, 0.95, 0.12],
    armB_upper: [-0.18, 1.45, 0], armB_fore: [-0.2, 1.17, 0], armB_hand: [-0.22, 0.95, 0.12],
    legF_thigh: [0.1, 0.95, 0], legF_shin: [0.1, 0.52, 0.02], legF_foot: [0.1, 0.1, 0],
    legB_thigh: [-0.1, 0.95, 0], legB_shin: [-0.1, 0.52, 0.02], legB_foot: [-0.1, 0.1, 0],
    hips_z: [0, 0, 1], hips_y: [0, 1, 0],
    legF_foot_y: [0, 0, 1], legB_foot_y: [0, 0, 1],
    hingeF: [-1, 0, 0], hingeB: [-1, 0, 0],
  }
  // The legs' and arms' bones are the same length each side, to the millimetre.
  return p as Pose
}
const ok = (p: Pose) => faults(measure(p))
assert.deepEqual(ok(stand()), [], `standing is fine: ${ok(stand())}`)
const bad = (what: string, change: (p: Record<string, V3>) => void, expect: RegExp) => {
  const p = stand() as unknown as Record<string, V3>
  change(p)
  const f = ok(p as unknown as Pose)
  assert.ok(f.some((x) => expect.test(x)), `${what}: not caught (${f.join('; ') || 'nothing'})`)
}
bad('a knee bent backwards', (p) => { p.legF_shin = [0.1, 0.52, -0.12] }, /^knee F at -/)
bad('an elbow bent backwards', (p) => { p.armB_fore = [-0.2, 1.17, 0.06]; p.armB_hand = [-0.22, 0.95, -0.14] }, /^elbow B at -/)
bad('a shoulder in the ear', (p) => { p.armF_fore = [0.4, 1.62, 0]; p.armF_hand = [0.55, 1.8, 0.1] }, /shoulder in the ear/)
bad('a hand through the chest', (p) => { p.armF_hand = [0.02, 1.2, 0.02] }, /inside him/)
bad('a back that hinges', (p) => { p.chest = [0, 1.22, 0.16]; p.neck = [0, 1.4, 0.3]; p.head = [0, 1.48, 0.38] }, /folds at one joint/)
bad('hips off level', (p) => { p.legF_thigh = [0.1, 1.0, 0]; p.legB_thigh = [-0.1, 0.9, 0] }, /hips # off level|hips \d+° off level/)
bad('a knee off its toes', (p) => { p.legB_shin = [-0.26, 0.52, 0.06] }, /knee B \d+ cm off its toes/)
// And a hollow upper back, on a riding pose that is otherwise at trim.
{
  const p = stand() as unknown as Record<string, V3>
  p.chest = [0, 1.26, 0.06]; p.neck = [0, 1.47, 0.04]
  const f = faults(measure(p as unknown as Pose), { riding: true })
  assert.ok(f.some((x) => /hollow/.test(x)), `a hollow back: not caught (${f.join('; ')})`)
}
// Limbs that stretch, and feet that slide.
{
  const a = measure(stand()), p = stand() as unknown as Record<string, V3>
  p.legF_foot = [0.1, 0.05, 0]
  assert.ok(runFaults([a, measure(p as unknown as Pose)]).some((x) => /leg F stretched/.test(x)), 'a stretched leg: not caught')
  const q = stand() as unknown as Record<string, V3>
  q.legB_foot = [-0.1, 0.1, 0.03]; q.legF_foot = [0.1, 0.3, 0.1]
  const r = stand() as unknown as Record<string, V3>
  r.legF_foot = [0.1, 0.3, 0.1]
  assert.ok(slides(measure(r as unknown as Pose), measure(q as unknown as Pose), 1 / 60).some((x) => /foot B slides/.test(x)), 'a sliding foot: not caught')
}

console.log(`body: ${RUNS.reduce((s, r) => s + r.frames.length, 0)} recorded poses held to a person, ${Object.values(OPEN).flat().length} open`)
