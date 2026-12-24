import { FLOATS } from './berg'
import { habitat } from './habitat'
import { BELL, LIGHT, toll } from './passing'
import { CAMP } from './seat'
import { ISLES, LANDMARKS, isleShore, landmarkYaw, shoreOf } from './world'

/**
 * What a place sounds like, under everything `Sound.tsx` plays about what he does:
 * the palms, and the crickets at dusk; wind that finds its way round the iceberg;
 * the hammock's ropes; Pianow's bamboo chimes; rain when there is some; the bell on its
 * buoy, and the lighthouse's horn when there is mist; and the echo in the stair. Synthesised like the rest, off `Sound`'s own noise, and as
 * quiet as the thing itself.
 */

/** What there is to hear by, this frame. */
export type Air = {
  x: number; z: number
  /** The camera's bearing, for which ear. */
  yaw: number
  inside: boolean
  /** How fast he is going, 0 to 1. */
  pace: number
  dusk: number
  /** How hard it is raining on him. */
  rain: number
  /** The reef break: how much of it is coming down, and whether it is over him. */
  roar: number; tube: boolean
  /** How thick the mist is round him. */
  mist: number
}

const ZERO = 1e-4
const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v)
/** 1 inside `a`, 0 past `b`. */
const near = (d: number, a: number, b: number) => { const k = clamp01((b - d) / (b - a)); return k * k * (3 - 2 * k) }

/** Where a thing on a project island is in the world, if it is on one. */
function whereIs(shape: string, kind: string): [number, number] | null {
  const l = LANDMARKS.find((q) => q.landmark === shape)
  const i = l && habitat(l).items.find((q) => q.kind === kind)
  if (!l || !i) return null
  const c = Math.cos(landmarkYaw(l)), s = Math.sin(landmarkYaw(l))
  return [l.pos[0] + i.x * c + i.z * s, l.pos[2] - i.x * s + i.z * c]
}

/** Metres off the nearest planted shore, less than nothing on it. */
function offLand(x: number, z: number): number {
  let d = Infinity
  for (const i of ISLES) d = Math.min(d, Math.hypot(x - i.pos[0], z - i.pos[1]) - isleShore(i, Math.atan2(z - i.pos[1], x - i.pos[0])))
  for (const l of LANDMARKS) if (l.landmark !== FLOATS) d = Math.min(d, Math.hypot(x - l.pos[0], z - l.pos[2]) - shoreOf(l))
  return d
}

/** Seconds of a stone stair, as an impulse: a few early slaps and a dark tail. */
function stairwell(ctx: AudioContext): AudioBuffer {
  const n = Math.floor(ctx.sampleRate * 2.1)
  const buf = ctx.createBuffer(2, n, ctx.sampleRate)
  for (let ch = 0; ch < 2; ch++) {
    const d = buf.getChannelData(ch)
    let low = 0
    for (let i = 0; i < n; i++) {
      const t = i / ctx.sampleRate
      low += (Math.random() * 2 - 1 - low) * (0.5 * Math.exp(-t * 1.4) + 0.06)
      d[i] = low * Math.exp(-t * 2.9) * 0.9
    }
    for (const [at, g] of [[0.013, 0.5], [0.029, 0.36], [0.047, 0.27], [0.071, 0.2]] as const) d[Math.floor((at + ch * 0.004) * ctx.sampleRate)]! += g
  }
  return buf
}

export function ambience(ctx: AudioContext, noise: AudioNode, master: AudioNode) {
  const to = (p: AudioParam, v: number, t: number, tau = 0.3) => p.setTargetAtTime(v, t, tau)
  const band = (type: BiquadFilterType, frequency: number, Q: number, out: AudioNode = master) => {
    const f = new BiquadFilterNode(ctx, { type, frequency, Q })
    const g = new GainNode(ctx, { gain: 0 })
    noise.connect(f)
    f.connect(g)
    g.connect(out)
    return { f, g }
  }
  const osc = (type: OscillatorType, frequency: number) => { const o = new OscillatorNode(ctx, { type, frequency }); o.start(); return o }

  const palms = band('highpass', 2600, 0.4)
  const gale = band('bandpass', 300, 5)

  // Rain: the hiss of it on the water, and the patter close by.
  const hiss = band('highpass', 1500, 0.3)
  const patter = band('bandpass', 5200, 1.2)

  // The break: a long low roar, with the top taken off it from inside.
  const thunder = band('lowpass', 320, 0.5)
  const tear = band('bandpass', 1300, 0.6)

  // Two crickets a little apart in pitch and in the ears, each a tone cut into
  // chirps by an envelope scheduled ahead.
  const crickets = [[4180, -0.5], [4520, 0.6]].map(([hz, pan]) => {
    const env = new GainNode(ctx, { gain: 0 })
    const level = new GainNode(ctx, { gain: 0 })
    const side = new StereoPannerNode(ctx, { pan })
    osc('sine', hz!).connect(env)
    env.connect(level)
    level.connect(side)
    side.connect(master)
    return { env, level, next: 0 }
  })

  /** Something at a place: heard from its side, and only near it. */
  const spot = (at: [number, number] | null) => {
    const g = new GainNode(ctx, { gain: 0 })
    const side = new StereoPannerNode(ctx)
    g.connect(side)
    side.connect(master)
    return { at, g, side, next: 0, k: 0 }
  }
  const rope = spot(whereIs('rag', 'hammock'))
  const creak = new GainNode(ctx, { gain: 0 })
  const strain = osc('sawtooth', 80)
  strain.connect(new BiquadFilterNode(ctx, { type: 'bandpass', frequency: 760, Q: 4 })).connect(creak)
  creak.connect(rope.g)

  // The fire: a low breath of it, and wood cracking.
  const fire = spot([CAMP.x, CAMP.z])
  const roar = band('bandpass', 240, 0.8, fire.g)
  roar.g.gain.value = 0.3
  const crack = band('bandpass', 2900, 2.2, fire.g)

  const chimes = spot(whereIs('keys', 'chimes'))
  // Bamboo: a hollow knock with a note in it. Six pipes, a pentatonic.
  const pipes = [392, 440, 523, 587, 659, 784].map((hz) => {
    const env = new GainNode(ctx, { gain: 0 })
    osc('triangle', hz).connect(env)
    osc('sine', hz * 2.71).connect(new GainNode(ctx, { gain: 0.3 })).connect(env)
    env.connect(chimes.g)
    return env
  })

  // The bell on the buoy: struck bronze, a hum under it and the rest over, none of them
  // quite where they should be. The mist takes the top off it and carries what is left.
  const buoy = spot([BELL.x, BELL.z])
  const dull = new BiquadFilterNode(ctx, { type: 'lowpass', frequency: 3800 })
  dull.connect(buoy.g)
  const bronze = [[0.5, 0.5, 3.4], [1, 1, 2.6], [1.19, 0.55, 1.9], [1.51, 0.4, 1.3], [2.02, 0.5, 1.0], [2.76, 0.22, 0.5]].map(([k, g, long]) => {
    const env = new GainNode(ctx, { gain: 0 })
    osc('sine', 349 * k!).connect(env)
    env.connect(dull)
    return { env, g: g!, long: long! }
  })
  // And the lighthouse's horn, which is only blown in mist: two low notes a long way off.
  const horn = new GainNode(ctx, { gain: 0 })
  const far = new GainNode(ctx, { gain: 0 })
  const brass = new BiquadFilterNode(ctx, { type: 'lowpass', frequency: 330, Q: 0.8 })
  const reeds = [osc('sawtooth', 87), osc('sawtooth', 87.6)]
  for (const o of reeds) o.connect(brass)
  brass.connect(horn).connect(far).connect(master)
  let blow = 0

  const hall = new ConvolverNode(ctx, { buffer: stairwell(ctx) })
  const send = new GainNode(ctx, { gain: 0 })
  master.connect(send)
  send.connect(hall)
  hall.connect(ctx.destination)

  const knock = (p: AudioParam, t: number, attack: number, decay: number, level: number) => {
    p.cancelScheduledValues(t)
    p.setValueAtTime(ZERO, t)
    p.exponentialRampToValueAtTime(level, t + attack)
    p.exponentialRampToValueAtTime(ZERO, t + attack + decay)
  }
  const hear = (s: ReturnType<typeof spot>, a: Air, t: number, level: number, reach: number) => {
    if (!s.at) return false
    const dx = s.at[0] - a.x, dz = s.at[1] - a.z
    const d = Math.hypot(dx, dz)
    s.k = near(d, 3, reach)
    to(s.g.gain, level * s.k, t, 0.15)
    // The camera's right is its bearing turned a quarter.
    to(s.side.pan, d > 1 ? clamp01(0.5 + (0.4 * (-dx * Math.cos(a.yaw) + dz * Math.sin(a.yaw))) / d) * 2 - 1 : 0, t, 0.1)
    if (s.k < 0.02 || s.next < t) s.next = Math.max(s.next, t)
    return s.k >= 0.02
  }

  return (a: Air, t: number, ahead: number) => {
    const land = a.inside ? 0 : near(offLand(a.x, a.z), -3, 9)
    const gust = 0.55 + 0.3 * Math.sin(t * 0.63) + 0.15 * Math.sin(t * 1.7 + 1)
    to(palms.g.gain, (0.016 + 0.024 * Math.min(a.pace * 2, 1)) * land * gust * gust, t, 0.6)
    to(palms.f.frequency, 2200 + 900 * gust, t)

    to(hiss.g.gain, 0.085 * a.rain, t, 0.5)
    to(hiss.f.frequency, a.inside ? 500 : 1500, t)
    to(patter.g.gain, 0.22 * a.rain * (0.8 + 0.2 * Math.sin(t * 3.7)), t, 0.5)

    to(thunder.g.gain, a.roar * (a.tube ? 0.62 : 0.42), t, 0.35)
    to(thunder.f.frequency, a.tube ? 210 : 320, t, 0.1)
    to(tear.g.gain, a.roar * (a.tube ? 0.05 : 0.13), t, 0.2)
    to(send.gain, a.inside ? 0.7 : a.tube ? 0.25 : 0, t, 0.25)

    const berg = LANDMARKS.find((l) => l.landmark === FLOATS)
    const cold = berg ? near(Math.hypot(a.x - berg.pos[0], a.z - berg.pos[2]), berg.radius * 2, berg.radius * 5) : 0
    to(gale.g.gain, 0.95 * cold * (0.3 + 0.7 * Math.min(a.pace * 1.6, 1)) * (0.45 + 0.55 * gust * gust), t)
    to(gale.f.frequency, 250 + 260 * gust + 40 * Math.sin(t * 2.3), t, 0.2)

    crickets.forEach((c, i) => {
      const level = 0.022 * land * a.dusk * a.dusk * (1 - a.rain)
      to(c.level.gain, level, t)
      if (level < 1e-3 || c.next < t) c.next = Math.max(c.next, t)
      while (level >= 1e-3 && c.next < t + ahead) {
        for (let k = 0; k < 4; k++) {
          c.env.gain.setValueAtTime(0, c.next + k * 0.034)
          c.env.gain.linearRampToValueAtTime(1, c.next + k * 0.034 + 0.008)
          c.env.gain.linearRampToValueAtTime(0, c.next + k * 0.034 + 0.026)
        }
        // Not quite in time with each other, and now and then one stops to listen.
        c.next += 0.62 + i * 0.075 + (Math.random() < 0.08 ? 1.6 : 0)
      }
    })

    if (hear(rope, a, t, 0.5, 15)) while (rope.next < t + ahead) {
      // Once at each end of a swing (`Hammock` in `Wildlife.tsx`: 0.9 rad a second).
      const up = 70 + Math.random() * 26
      strain.frequency.cancelScheduledValues(rope.next)
      strain.frequency.setValueAtTime(up, rope.next)
      strain.frequency.linearRampToValueAtTime(up * 1.35, rope.next + 0.32)
      knock(creak.gain, rope.next, 0.12, 0.26, 0.5 + Math.random() * 0.25)
      rope.next += Math.PI / 0.9
    }
    if (hear(fire, a, t, 0.5, 14)) while (fire.next < t + ahead) {
      knock(crack.g.gain, fire.next, 0.002, 0.02 + Math.random() * 0.04, 0.15 + Math.random() ** 3 * 0.9)
      fire.next += Math.random() < 0.3 ? 0.05 + Math.random() * 0.1 : 0.3 + Math.random() * 1.1
    }
    // Rung by the sea and by nothing else: when it comes back through upright, and as
    // hard as it does. It is read off the clock the buoy is drawn by, near enough.
    to(dull.frequency, 3800 - 2500 * a.mist, t, 0.5)
    if (hear(buoy, a, t, a.inside ? 0.05 : 0.34 + 0.3 * a.mist, 48 + 95 * a.mist)) while (buoy.next < t + ahead) {
      const e = 0.05, was = toll(buoy.next - e), is = toll(buoy.next)
      if (was.rx * is.rx < 0 || was.rz * is.rz < 0) {
        const hard = Math.min(Math.hypot(is.rx - was.rx, is.rz - was.rz) / e / 0.2, 1)
        for (const b of bronze) knock(b.env.gain, buoy.next, 0.003, b.long, 0.3 * b.g * (0.3 + 0.7 * hard))
        buoy.next += 0.6
      } else buoy.next += e
    }
    to(far.gain, a.inside ? 0.02 : 0.2 * a.mist * (0.45 + 0.55 * near(Math.hypot(a.x - LIGHT.x, a.z - LIGHT.z), 30, 320)), t, 0.6)
    if (a.mist < 0.25) blow = Math.max(blow, t + 1.5)
    else if (blow < t + ahead) {
      const s = Math.max(blow, t)
      for (const [at, hz, long] of [[0, 87, 2.3], [2.5, 73.4, 1.5]] as const) {
        reeds.forEach((o, i) => o.frequency.setValueAtTime(hz * (1 + i * 0.007), s + at))
        horn.gain.setValueAtTime(0, s + at)
        horn.gain.linearRampToValueAtTime(1, s + at + 0.25)
        horn.gain.setValueAtTime(1, s + at + long - 0.35)
        horn.gain.linearRampToValueAtTime(0, s + at + long)
      }
      blow = s + 17
    }
    if (hear(chimes, a, t, 0.6, 24)) while (chimes.next < t + ahead) {
      // A gust runs along a few of them, and then nothing.
      const n = 1 + Math.floor(Math.random() * 4 * gust)
      let k = Math.floor(Math.random() * pipes.length)
      for (let i = 0; i < n; i++) {
        knock(pipes[k]!.gain, chimes.next + i * (0.09 + Math.random() * 0.08), 0.003, 0.5, 0.16 + Math.random() * 0.16)
        k = Math.max(0, Math.min(pipes.length - 1, k + (Math.random() < 0.5 ? 1 : -1)))
      }
      chimes.next += 1.1 + Math.random() * 4.2
    }
  }
}
