/**
 * The rider's body, measured: a pose in, the angles a physiotherapist would
 * read off it out, and what of it is not a person.
 *
 * Pure arithmetic over plain numbers and no three, so that `body.check.ts`
 * runs it in node over the poses recorded from the world (`body.poses.json`),
 * and so that `Ship.tsx` can run it in development on the pose it has just
 * drawn. A pose is the seventeen bones' positions in the world, the frames of
 * a few of them, each elbow's fold axis and the board's matrix: what the scene
 * graph has after a frame, and nothing it had to be told.
 *
 * The limits come in two kinds. `HUMAN` is what a body can do at all: a knee
 * that bends backwards, a spine that folds at one joint, a hand inside the
 * chest. `RIDING` is what a surfer at trim does, read off the two clips Seb
 * gave as the reference: trunk over, upper back rounded, upper arms hanging
 * 15 to 55 degrees off the trunk with the elbows soft, hands about the hips.
 * A turn or the air may leave `RIDING`; nothing may leave `HUMAN`.
 */

export type V3 = [number, number, number]
export type Pose = Record<string, V3> & { board?: number[]; ground?: V3 }

/** What a body can do. Angles in degrees, lengths in metres. */
export const HUMAN = {
  /** Past this a knee or an elbow is folded through itself. */
  fold: 150,
  /** And a hinge that has gone the other way by more than this is broken. */
  over: 8,
  /** The upper arm from the trunk's down: over this the deltoid is in the ear. */
  raise: 115,
  /** No one joint of the back takes more than this share of its bend. */
  hinge: 0.7,
  /** Nor bends the back more than this, at one joint. */
  joint: 32,
  /** Hips level within this, unless he is turning or off the ground. */
  level: 7,
  /** A hand, an elbow or a knee this near the trunk's line is in it. */
  clear: 0.075,
  /** Two knees this near are in each other. */
  knees: 0.09,
  /** Over the ankles' height on the deck: a knee, hip or hand lower is in the
   *  board. An ankle joint is 8 cm over its sole and a knee is 5 cm of flesh
   *  round its own, so a knee's centre 3 cm under the ankles' is touching. */
  deck: -0.03,
  /** Limbs agree left with right, and with themselves, to this. */
  limb: 0.004,
  /** A planted foot moves this far a second over what it stands on, at most… */
  slide: 0.35,
  /** …after the centimetre a foot takes to settle as it comes down, on sand. */
  settle: 0.01,
  /** A knee this far out of the plane of its own leg and foot is not over its toes. */
  track: 0.11,
}

/** What a surfer at trim looks like, from the reference clips. */
export const RIDING = {
  /** Trunk from the vertical, hips to the base of the neck. */
  pitch: [18, 50] as [number, number],
  /** The upper back's bend at the chest, forward. Over zero is convex. */
  round: 4,
  /** Upper arm off the trunk's down. */
  raise: [12, 62] as [number, number],
  /** Elbow bend. */
  elbow: [35, 100] as [number, number],
  /** A hand at least this far under the shoulder it hangs from: by the hips, not the chest. */
  drop: 0.3,
  /** Head from the body's centre of mass, across the ground. */
  over: 0.32,
}

type Num = number
const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
const add = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]]
const mul = (a: V3, k: Num): V3 => [a[0] * k, a[1] * k, a[2] * k]
const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
const len = (a: V3) => Math.hypot(a[0], a[1], a[2])
const unit = (a: V3): V3 => mul(a, 1 / (len(a) || 1))
const deg = (r: Num) => (r * 180) / Math.PI
const angle = (a: V3, b: V3) => deg(Math.acos(Math.max(-1, Math.min(1, dot(unit(a), unit(b))))))
/** The angle from `a` to `b` about `axis`, signed. */
const about = (a: V3, b: V3, axis: V3) => {
  const n = unit(axis)
  const pa = unit(sub(a, mul(n, dot(a, n))))
  const pb = unit(sub(b, mul(n, dot(b, n))))
  return deg(Math.atan2(dot(cross(pa, pb), n), dot(pa, pb)))
}
/** How far `p` is from the segment `a`–`b`. */
const toSegment = (p: V3, a: V3, b: V3) => {
  const d = sub(b, a)
  const t = Math.max(0, Math.min(1, dot(sub(p, a), d) / (dot(d, d) || 1)))
  return len(sub(p, add(a, mul(d, t))))
}
/** A point in a column-major 4×4's own frame. */
const into = (m: number[], p: V3): V3 => {
  const q = sub(p, [m[12]!, m[13]!, m[14]!])
  const ax: V3 = [m[0]!, m[1]!, m[2]!]
  const ay: V3 = [m[4]!, m[5]!, m[6]!]
  const az: V3 = [m[8]!, m[9]!, m[10]!]
  return [dot(q, ax) / dot(ax, ax), dot(q, ay) / dot(ay, ay), dot(q, az) / dot(az, az)]
}

const SIDES = { F: 'F', B: 'B' } as const
const UP: V3 = [0, 1, 0]

/** The numbers of one pose. */
export function measure(p: Pose) {
  const j = (n: string) => p[n] as V3
  // The trunk's own frame: up its line, forward where the hips face, and across.
  const neck = j('neck')
  const trunk = unit(sub(neck, j('hips')))
  const facing = j('hips_z')
  const across = unit(cross(trunk, facing))
  const m: Record<string, number> = {}

  // The back, as the bend at each joint from hips to head in the plane across
  // which it flexes — positive forward, the way a spine curls into a crouch.
  const chain = ['hips', 'spine', 'chest', 'neck', 'head'].map(j)
  const bends: number[] = []
  for (let i = 1; i < chain.length - 1; i++) {
    bends.push(about(sub(chain[i]!, chain[i - 1]!), sub(chain[i + 1]!, chain[i]!), across))
  }
  ;[m.lumbar, m.thoracic, m.cervical] = bends as [number, number, number]
  const total = bends.reduce((s, b) => s + Math.abs(b), 0)
  // A share means something only of a bend worth the name: a man standing
  // straight has ten degrees of lordosis at the small of his back and next to
  // nothing anywhere else, and that is not a hinge.
  m.hinge = total > 8 && Math.max(...bends.map(Math.abs)) > 15 ? Math.max(...bends.map(Math.abs)) / total : 0
  m.joint = Math.max(...bends.map(Math.abs))
  m.pitch = angle(trunk, UP)
  // Hips level: the line between the hip joints against the horizontal.
  const hipLine = sub(j('legF_thigh'), j('legB_thigh'))
  m.hips = Math.abs(90 - angle(hipLine, UP))

  for (const s of Object.values(SIDES)) {
    const sh = j(`arm${s}_upper`), el = j(`arm${s}_fore`), wr = j(`arm${s}_hand`)
    const upper = sub(el, sh), fore = sub(wr, el)
    m[`raise${s}`] = angle(upper, mul(trunk, -1))
    // Positive is the way the rig folds it (`hinge`); negative is over.
    const hinge = p[`hinge${s}`] as V3 | undefined
    const fold = angle(upper, fore)
    m[`elbow${s}`] = hinge && dot(cross(upper, fore), hinge) < 0 ? -fold : fold
    m[`drop${s}`] = sh[1] - wr[1]
    m[`armLen${s}`] = len(upper) + len(fore)
    // Anything of the arm inside the trunk.
    const line = (q: V3) => Math.min(toSegment(q, j('hips'), j('spine')), toSegment(q, j('spine'), j('chest')))
    m[`inside${s}`] = Math.min(line(wr), line(el))

    const hip = j(`leg${s}_thigh`), knee = j(`leg${s}_shin`), ankle = j(`leg${s}_foot`)
    const thigh = sub(knee, hip), shin = sub(ankle, knee)
    // A knee bends forward: off the hip-to-ankle line toward where he faces.
    // Behind that line it has gone the other way.
    const footFwd = j(`leg${s}_foot_y`) // the foot bone runs heel to toe
    const span = sub(ankle, hip)
    const t = dot(sub(knee, hip), span) / (dot(span, span) || 1)
    const off = sub(knee, add(hip, mul(span, t)))
    const sign = len(off) > 0.02 && dot(off, facing) < 0 ? -1 : 1
    m[`knee${s}`] = sign * angle(thigh, shin)
    // How far the knee is out of the plane of the leg's own foot.
    const plane = unit(cross(span, footFwd))
    m[`track${s}`] = Math.abs(dot(off, plane))
    m[`legLen${s}`] = len(thigh) + len(shin)
  }
  // Where each foot meets the ground: the ball of it, 12 cm down the foot from
  // the ankle. Not the ankle, which rises and rolls forward over a planted foot
  // as the heel comes up — that is a step, and the ball is what does not move.
  for (const s of Object.values(SIDES)) {
    const a = add(j(`leg${s}_foot`), mul(unit(j(`leg${s}_foot_y`)), 0.12))
    m[`footX${s}`] = a[0]; m[`footY${s}`] = a[1]; m[`footZ${s}`] = a[2]
    // And its height off the ground under it, where the pose says.
    if (p.ground) m[`footH${s}`] = a[1] - p.ground[s === 'F' ? 0 : 1]
  }
  m.kneeGap = len(sub(j('legF_shin'), j('legB_shin')))

  // Centre of mass, Dempster's shares, and the head over it across the ground.
  const mid = (a: string, b: string) => mul(add(j(a), j(b)), 0.5)
  const parts: [V3, number][] = [
    [j('head'), 0.081], [mid('hips', 'neck'), 0.497],
    [mid('armF_upper', 'armF_fore'), 0.028], [mid('armB_upper', 'armB_fore'), 0.028],
    [mid('armF_fore', 'armF_hand'), 0.022], [mid('armB_fore', 'armB_hand'), 0.022],
    [mid('legF_thigh', 'legF_shin'), 0.1], [mid('legB_thigh', 'legB_shin'), 0.1],
    [mid('legF_shin', 'legF_foot'), 0.0465], [mid('legB_shin', 'legB_foot'), 0.0465],
    [j('legF_foot'), 0.0145], [j('legB_foot'), 0.0145],
  ]
  let com: V3 = [0, 0, 0]
  let w = 0
  for (const [q, k] of parts) { com = add(com, mul(q, k)); w += k }
  com = mul(com, 1 / w)
  m.over = Math.hypot(j('head')[0] - com[0], j('head')[2] - com[2])

  // The feet in the board's frame: on its deck, and not through it.
  if (p.board) {
    for (const s of Object.values(SIDES)) {
      const a = into(p.board, j(`leg${s}_foot`))
      m[`ankleX${s}`] = a[0]; m[`ankleY${s}`] = a[1]; m[`ankleZ${s}`] = a[2]
    }
    // And how far over the deck the lowest knee, hip or hand is: the ankles are
    // the deck's own height, so anything of him under them is in the board.
    const ankles = Math.min(m.ankleYF!, m.ankleYB!)
    m.under = Math.min(...['legF_shin', 'legB_shin', 'legF_thigh', 'legB_thigh', 'armF_hand', 'armB_hand']
      .map((n) => into(p.board!, j(n))[1] - ankles))
  }
  return m
}

export type Measures = ReturnType<typeof measure>

/**
 * What is wrong with one pose. `riding` asks the reference's questions too;
 * `turning` lets the hips and the arms go where a turn takes them.
 */
export function faults(m: Measures, { riding = false, turning = false, aloft = false } = {}): string[] {
  const f: string[] = []
  const say = (ok: boolean, what: string) => { if (!ok) f.push(what) }
  for (const s of ['F', 'B']) {
    const knee = m[`knee${s}`]!, elbow = m[`elbow${s}`]!
    say(knee > -HUMAN.over && Math.abs(knee) <= HUMAN.fold, `knee ${s} at ${knee.toFixed(0)}°`)
    say(elbow > -HUMAN.over && Math.abs(elbow) <= HUMAN.fold, `elbow ${s} at ${elbow.toFixed(0)}°`)
    say(m[`raise${s}`]! <= HUMAN.raise, `arm ${s} raised ${m[`raise${s}`]!.toFixed(0)}°, the shoulder in the ear`)
    say(m[`inside${s}`]! >= HUMAN.clear, `arm ${s} ${(m[`inside${s}`]! * 100).toFixed(0)} cm from the spine, inside him`)
    if (riding && !turning && !aloft) {
      const [lo, hi] = RIDING.raise
      say(m[`raise${s}`]! >= lo && m[`raise${s}`]! <= hi, `arm ${s} raised ${m[`raise${s}`]!.toFixed(0)}° at trim, not ${lo}–${hi}`)
      const [elo, ehi] = RIDING.elbow
      say(m[`elbow${s}`]! >= elo && m[`elbow${s}`]! <= ehi, `elbow ${s} at ${m[`elbow${s}`]!.toFixed(0)}° at trim, not ${elo}–${ehi}`)
      say(m[`drop${s}`]! >= RIDING.drop, `hand ${s} ${(m[`drop${s}`]! * 100).toFixed(0)} cm under its shoulder at trim`)
    }
  }
  // Over the toes is asked of a leg with weight on it: both on the board, and
  // on foot the one standing — a leg swinging through has no toes under it.
  for (const s of ['F', 'B']) {
    const o = s === 'F' ? 'B' : 'F'
    if (!riding && m[`footY${s}`]! > m[`footY${o}`]! + 0.02) continue
    say(m[`track${s}`]! <= HUMAN.track, `knee ${s} ${(m[`track${s}`]! * 100).toFixed(0)} cm off its toes`)
  }
  say(m.kneeGap! >= HUMAN.knees, `knees ${(m.kneeGap! * 100).toFixed(0)} cm apart`)
  say(m.hinge! <= HUMAN.hinge && m.joint! <= HUMAN.joint, `the back folds at one joint (${m.joint!.toFixed(0)}°, ${(m.hinge! * 100).toFixed(0)}% of it)`)
  if (!turning && !aloft) say(m.hips! <= HUMAN.level, `hips ${m.hips!.toFixed(0)}° off level`)
  if (riding && !aloft) {
    say(m.thoracic! >= RIDING.round, `upper back ${m.thoracic!.toFixed(0)}°, hollow and not rounded`)
    const [lo, hi] = RIDING.pitch
    if (!turning) say(m.pitch! >= lo && m.pitch! <= hi, `trunk ${m.pitch!.toFixed(0)}° off vertical, not ${lo}–${hi}`)
    if (m.under !== undefined) say(m.under >= HUMAN.deck, `a knee, hip or hand ${(m.under * 100).toFixed(0)} cm over the deck, into the board`)
    say(m.over! <= RIDING.over, `head ${(m.over! * 100).toFixed(0)} cm off his centre of mass`)
  }
  return f
}

/** Faults across a run of poses: limbs that change length, or differ side to side. */
export function runFaults(ms: Measures[]): string[] {
  const f: string[] = []
  const first = ms[0]
  if (!first) return f
  for (const m of ms) {
    for (const k of ['arm', 'leg']) {
      const d = Math.abs(m[`${k}LenF`]! - m[`${k}LenB`]!)
      if (d > HUMAN.limb * 3) f.push(`${k}s differ by ${(d * 1000).toFixed(0)} mm`)
      for (const s of ['F', 'B']) {
        const g = Math.abs(m[`${k}Len${s}`]! - first[`${k}Len${s}`]!)
        if (g > HUMAN.limb) f.push(`${k} ${s} stretched ${(g * 1000).toFixed(0)} mm`)
      }
    }
  }
  return [...new Set(f)]
}

/**
 * A planted foot that slides, between a pose and the frame after it, `dt`
 * apart. On the board both feet are planted, and what they must not move over
 * is the deck, so it is read in the board's frame. On the ground the planted
 * foot is the lower one, on the ground — within 2.5 cm of `floor`, the lowest
 * the ball of that foot gets in the run — and not rising or falling; the ground
 * does not move. (Per foot, because the two balls are not the same height off
 * their soles to the centimetre, and the threshold is about that.)
 */
export function slides(a: Measures, b: Measures, dt: number,
  { riding = false, floor = { F: -Infinity, B: -Infinity } as Record<string, number> } = {}): string[] {
  const f: string[] = []
  if (!(dt > 0)) return f
  for (const s of ['F', 'B']) {
    let d: number
    if (riding) {
      if (a[`ankleX${s}`] === undefined || b[`ankleX${s}`] === undefined) continue
      d = Math.hypot(b[`ankleX${s}`]! - a[`ankleX${s}`]!, b[`ankleZ${s}`]! - a[`ankleZ${s}`]!)
    } else {
      // Two frames further apart than a thirtieth straddle a footfall — the
      // foot coming in and the foot stood still are one pair — and say nothing.
      if (dt > 1 / 30) continue
      const o = s === 'F' ? 'B' : 'F'
      const lower = a[`footY${s}`]! < a[`footY${o}`]! - 0.02
      const still = Math.abs(b[`footY${s}`]! - a[`footY${s}`]!) / dt < 0.15
      // And on the ground: a run has a moment with both feet in the air, and
      // then the lower one is only lower.
      const down = (m: Measures) => m[`footH${s}`] === undefined || m[`footH${s}`]! < floor[s]! + 0.025
      if (!lower || !still || !down(a) || !down(b)) continue
      d = Math.hypot(b[`footX${s}`]! - a[`footX${s}`]!, b[`footZ${s}`]! - a[`footZ${s}`]!)
    }
    if (d > HUMAN.slide * dt + HUMAN.settle) f.push(`foot ${s} slides ${(d / dt).toFixed(2)} m/s ${riding ? 'on the deck' : 'on the ground'}`)
  }
  return f
}
