import { useEffect, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { PHONE, STAGE } from './device'
import { SHIP } from './Ship'
import { seaRoll } from './Scenery'
import { HITS, ISLES, SEEN, VIEW, LANDMARKS, isleShore, overWater, type Landmark } from './world'
import type { Hit } from './plateau'
import { RIDING } from './tablo'
import { HELD, KEYS, hz } from './pianow'
import { ambience } from './ambience'
import { dusk } from './hour'
import { band } from './band'
import { feel, makeBuzz } from './buzz'
import type { Part } from './music'
import { inGarden } from './garden'
import { MIST, SHOWER } from './weather'
import { splash } from './splash'
import { local, waveAt } from './barrel'

/**
 * Phase 4's ambient sound — the last item on the list, and the one BUILD-PLAN
 * gated on "only if it earns its place".
 *
 * **Synthesised, like everything else in the atmosphere.** The sky, the ocean
 * and the clouds are TSL and cost zero asset bytes; a pair of ambience loops
 * would have been the first bytes in the world that are not geometry, plus a
 * licence to keep track of. This is the Web Audio API and nothing else: no
 * dependency, no files, about 3 kB of code inside the canvas chunk.
 *
 * **Off by default, and that is not only manners.** No browser will start audio
 * without a gesture, so the toggle in the HUD *is* the gesture — the constraint
 * and the courtesy want the same thing. Nothing here is constructed until the
 * visitor asks: a visitor who never clicks never has an `AudioContext`, never
 * allocates the noise buffer, and never shows the tab's playing indicator.
 *
 * **What it earns.** Every layer is a function of something already in the
 * world, so none of it is decoration laid over the top:
 *
 * - the **sea** is where the ship is — `overWater`, the same coastline the
 *   spray uses, so parking on an island pulls the surf back off the mix;
 * - the **wind** is the air going past him: next to nothing standing still, up with
 *   his speed and brighter with it, and a little more up high;
 * - the **hum** is its speed. That matters more than it sounds: the spray is
 *   WebGPU-only, on purpose, so on the WebGL2 fallback nothing in the frame says
 *   how fast you are crossing featureless water. The hum says it on both
 *   backends, and it is the only part of Phase 4's craft that reaches the
 *   fallback at all;
 * - and each **landmark has a voice**, faded in by proximity and derived from
 *   the project the way its shader is.
 *
 * **Not gated on `prefers-reduced-motion`.** Invariant 6 is about motion, and
 * this is the one thing in the world that only exists because someone asked for
 * it out loud. Silencing an opt-in on a motion preference would be guessing.
 */

const MASTER = 0.5
const FADE = 0.25 // time constant of the master fade, in and out. A gain that steps, clicks.

// The sea. Everything above this in real surf is spray, and the spray is
// already a particle system.
const SEA_HZ = 420
const SEA = 0.26
const SURF = 0.2
const SEA_LAND = 0.5 // of that, parked on an island — the landmark's voice needs the room
const SWELL = 0.35 // depth of the two slow swells below
// And what the menu's second sea does to it: the surf is the one layer already
// a function of the water, so it is the one the rollers belong in. It rides the
// same ramp the water does, so the sea comes up in the mix as it comes up in
// the frame rather than switching under it.
const SEA_ROLL = 0.85 // added to the calm sea's 1.0, at a full roller train

// The wind: what is left of it standing still, what flat out adds, and what being up
// in the air does. Hover is 0.9 and Space lifts it 2.6 (`Ship`).
const HOVER = 0.9
const LIFT = 2.6
const WIND_HZ: [number, number] = [420, 1050]
const WIND = { still: 0.006, fast: 0.085, high: 0.025 }
// And how much of the sea there is standing still, of what there is at full speed: a
// bed of noise under somebody who is not going anywhere is heard as wind too.
const SEA_STILL = 0.42

// The hum. Two triangles a few cents apart, so they beat at about a fifth of a
// hertz — a hover holding station, rather than a tone someone left switched on.
const HUM_HZ = 52
const DETUNE = 7 // cents
const HUM_RISE = 0.42 // of the base frequency, at full boost
const HUM: [number, number] = [0.05, 0.115] // idle -> boost
const CRUISE = 7.5 // `SPEED` in `Ship`
const BOOST = 2.4 // `BOOST` in `Ship`, so cruise sits at 0.42 of the range and Shift takes the rest

// A landmark's voice: full inside its own radius, silent at FAR times it — about
// where its shader starts resolving, and far enough apart that no two are ever
// audible together.
const FAR = 3
const VOICE = 0.5
const LOOKAHEAD = 0.15 // seconds of envelopes scheduled ahead of the frame loop

// The noise bed. One buffer, one source; everything that needs noise taps it.
const LOOP = 6
const CROSS = 0.5

const ZERO = 1e-4 // an exponential ramp can neither reach nor leave zero

const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v)

/** 1 inside `a`, 0 beyond `b`, smooth between. */
function fade(d: number, a: number, b: number): number {
  const k = clamp01((b - d) / (b - a))
  return k * k * (3 - 2 * k)
}

/** One-pole smoothing in the audio thread, which is also what keeps every
 *  per-frame value below click-free without a second copy of it in JS. */
const set = (p: AudioParam, v: number, t: number, tau = 0.08) => p.setTargetAtTime(v, t, tau)

/**
 * An envelope, scheduled rather than driven frame by frame: an attack of five
 * milliseconds is a third of a frame at 60fps, and a knock without its attack is
 * a thud.
 */
function strike(p: AudioParam, t: number, attack: number, decay: number, level = 1) {
  p.cancelScheduledValues(t)
  p.setValueAtTime(ZERO, t)
  p.exponentialRampToValueAtTime(level, t + attack)
  p.exponentialRampToValueAtTime(ZERO, t + attack + decay)
}

function osc(ctx: AudioContext, type: OscillatorType, frequency: number, detune = 0) {
  const o = new OscillatorNode(ctx, { type, frequency, detune })
  o.start()
  return o
}

/** `src` -> filters -> a gain of its own -> `out`. The gain is what gets driven. */
function tap(ctx: AudioContext, src: AudioNode, out: AudioNode, ...nodes: AudioNode[]): GainNode {
  const g = new GainNode(ctx, { gain: 0 })
  let n = src
  for (const f of nodes) { n.connect(f); n = f }
  n.connect(g)
  g.connect(out)
  return g
}

/**
 * Pink noise, with the tail crossfaded back over the head so the loop has no
 * seam. A step between two random samples is a click at every frequency, and
 * this one would arrive every six seconds for as long as the visitor listens.
 */
function pink(ctx: AudioContext): AudioBuffer {
  const n = Math.floor(LOOP * ctx.sampleRate)
  const f = Math.floor(CROSS * ctx.sampleRate)
  const buf = ctx.createBuffer(1, n + f, ctx.sampleRate)
  const d = buf.getChannelData(0)
  let b0 = 0, b1 = 0, b2 = 0
  for (let i = 0; i < d.length; i++) {
    const w = Math.random() * 2 - 1
    b0 = 0.99765 * b0 + w * 0.0990460 // Kellet's three-pole pink approximation
    b1 = 0.96300 * b1 + w * 0.2965164
    b2 = 0.57000 * b2 + w * 1.0526913
    d[i] = (b0 + b1 + b2 + w * 0.1848) * 0.16
  }
  for (let i = 0; i < f; i++) d[i] = d[i] * (i / f) + d[n + i] * (1 - i / f)
  return buf
}

type Voice = { pulse: (t: number) => void; period: number }

/**
 * A voice per landmark shape, keyed by `landmark` and not by slug — the same
 * convention `Landmarks.tsx` keys its meshes and materials on. A slug is a URL,
 * and two projects may want the same shape.
 *
 * Each one is the project, the way its shader is. Generic noise does not ship
 * here either: an ambient pad under all three would say nothing about any of
 * them, and the only reason to have sound at a landmark is to say what the
 * landmark is.
 */
const VOICES: Record<string, (ctx: AudioContext, noise: AudioNode, out: AudioNode) => Voice> = {
  // The head-frame's sheave, turning. The mine is the one landmark with a moving
  // part in it, and a winch is what a shaft sounds like when something is being
  // brought up out of it — which is PolarSense's whole claim, structure lifted
  // out of a file nobody ran. Two sines a fifth apart through a lowpass: a knock
  // with a body, rather than a click.
  mine(ctx, _noise, out) {
    const lp = new BiquadFilterNode(ctx, { type: 'lowpass', frequency: 380 })
    const env = new GainNode(ctx, { gain: 0 })
    for (const hz of [96, 144]) osc(ctx, 'sine', hz).connect(lp)
    lp.connect(env)
    env.connect(out)
    return { pulse: (t) => strike(env.gain, t, 0.005, 0.6), period: 1.7 }
  },

  // One stroke, and then the pause where she stands back and looks at it. Noise
  // through a bandpass swept upward across the stroke — a brush loads low and
  // lets go high — slow enough that it never settles into a hiss. Three canvases
  // on the island and one painter, so the strokes are single and unhurried.
  easel(ctx, noise, out) {
    const bp = new BiquadFilterNode(ctx, { type: 'bandpass', frequency: 650, Q: 1.3 })
    const env = new GainNode(ctx, { gain: 0 })
    noise.connect(bp)
    bp.connect(env)
    env.connect(out)
    return {
      pulse: (t) => {
        bp.frequency.cancelScheduledValues(t)
        bp.frequency.setValueAtTime(650, t)
        bp.frequency.linearRampToValueAtTime(2300, t + 0.5)
        strike(env.gain, t, 0.13, 0.42)
      },
      period: 2.6,
    }
  },

  // Tiles going down: two quick, then one after a thought. The shader settles
  // seven of them onto the board as the visitor arrives, and this is what that
  // looks like from the other side of the table. Narrow, high, and short — a
  // tile on a board is a click with wood behind it.
  board(ctx, noise, out) {
    const bp = new BiquadFilterNode(ctx, { type: 'bandpass', frequency: 1250, Q: 6 })
    const env = new GainNode(ctx, { gain: 0 })
    noise.connect(bp)
    bp.connect(env)
    env.connect(out)
    return {
      pulse: (t) => {
        strike(env.gain, t, 0.002, 0.13)
        strike(env.gain, t + 0.15, 0.002, 0.13, 0.8)
        strike(env.gain, t + 0.44, 0.002, 0.17, 0.9)
      },
      period: 3.4,
    }
  },

  // The board's hum. A distribution board under load buzzes at twice the
  // mains — 100 Hz, and its harmonics off the laminations — so two triangles
  // an octave apart, lowpassed, breathing in long swells rather than held,
  // which would be a drone. It is the sound of current, which is what the
  // whole island draws.
  tablo(ctx, _noise, out) {
    const lp = new BiquadFilterNode(ctx, { type: 'lowpass', frequency: 520 })
    const env = new GainNode(ctx, { gain: 0 })
    for (const [hz, g] of [[100, 1], [200, 0.45]] as const) {
      const v = new GainNode(ctx, { gain: g })
      osc(ctx, 'triangle', hz).connect(v)
      v.connect(lp)
    }
    lp.connect(env)
    env.connect(out)
    return { pulse: (t) => strike(env.gain, t, 0.6, 1.9, 0.55), period: 2.4 }
  },

  // Somebody going through a file: five or six cards under a thumb, then a
  // pause to read. Paper is a short bright hiss with no body to it, and each
  // is a little lower than the last as the stack gets thinner.
  rag(ctx, noise, out) {
    const bp = new BiquadFilterNode(ctx, { type: 'bandpass', frequency: 2600, Q: 1.6 })
    const env = new GainNode(ctx, { gain: 0 })
    noise.connect(bp)
    bp.connect(env)
    env.connect(out)
    return {
      pulse: (t) => {
        for (let i = 0; i < 6; i++) {
          bp.frequency.setValueAtTime(3000 - i * 220, t + i * 0.085)
          strike(env.gain, t + i * 0.085, 0.004, 0.06, 0.8 - i * 0.07)
        }
      },
      period: 2.9,
    }
  },

  // Memojo's camera on its self-timer: two beeps and a third, higher, and
  // then the focus motor finding him.
  ramp(ctx, noise, out) {
    const tone = osc(ctx, 'square', 1760)
    const beep = new GainNode(ctx, { gain: 0 })
    tone.connect(new BiquadFilterNode(ctx, { type: 'lowpass', frequency: 3200 })).connect(beep)
    beep.connect(out)
    const motor = new GainNode(ctx, { gain: 0 })
    noise.connect(new BiquadFilterNode(ctx, { type: 'bandpass', frequency: 800, Q: 9 })).connect(motor)
    motor.connect(out)
    return {
      pulse: (t) => {
        tone.frequency.setValueAtTime(1760, t)
        tone.frequency.setValueAtTime(2350, t + 0.5)
        for (const [at, len] of [[0, 0.07], [0.25, 0.07], [0.5, 0.18]] as const) {
          beep.gain.setValueAtTime(ZERO, t + at)
          beep.gain.exponentialRampToValueAtTime(0.16, t + at + 0.005)
          beep.gain.exponentialRampToValueAtTime(ZERO, t + at + len)
        }
        strike(motor.gain, t + 0.9, 0.08, 0.3, 0.7)
      },
      period: 3.2,
    }
  },

  // The hologram settling: a handful of small pure notes, one a digit, in the
  // order the solver fills a row — never the same run twice.
  sudoku(ctx, _noise, out) {
    const tone = osc(ctx, 'sine', 660)
    const env = new GainNode(ctx, { gain: 0 })
    tone.connect(env)
    env.connect(out)
    let run = 0
    return {
      pulse: (t) => {
        run++
        for (let i = 0; i < 5; i++) {
          // Nine digits, nine notes of a pentatonic.
          const d = (run * 7 + i * 4) % 9
          tone.frequency.setValueAtTime(440 * 2 ** (([0, 2, 4, 7, 9][d % 5]! + 12 * Math.floor(d / 5)) / 12), t + i * 0.11)
          env.gain.setValueAtTime(ZERO, t + i * 0.11)
          env.gain.exponentialRampToValueAtTime(0.26, t + i * 0.11 + 0.008)
          env.gain.exponentialRampToValueAtTime(ZERO, t + i * 0.11 + 0.1)
        }
      },
      period: 2.1,
    }
  },

  // Pianow's metronome, ticking at a hundred to the minute with the first of
  // every four higher, the way the app counts a bar in. Not a tune: the keys
  // are the visitor's to play, and anything melodic here would be playing
  // over him. A woodblock is a short, hollow knock — a bandpassed click over
  // a sine that drops a little as it dies.
  keys(ctx, noise, out) {
    const bp = new BiquadFilterNode(ctx, { type: 'bandpass', frequency: 1900, Q: 5 })
    const click = new GainNode(ctx, { gain: 0 })
    noise.connect(bp)
    bp.connect(click)
    click.connect(out)
    const wood = osc(ctx, 'sine', 880)
    const body = new GainNode(ctx, { gain: 0 })
    wood.connect(body)
    body.connect(out)
    let beat = 0
    return {
      pulse: (t) => {
        const hi = beat++ % 4 === 0
        wood.frequency.cancelScheduledValues(t)
        wood.frequency.setValueAtTime(hi ? 1320 : 880, t)
        wood.frequency.exponentialRampToValueAtTime(hi ? 1180 : 790, t + 0.06)
        strike(click.gain, t, 0.001, 0.02, hi ? 0.6 : 0.35)
        strike(body.gain, t, 0.001, 0.07, hi ? 0.4 : 0.22)
      },
      period: 0.6,
    }
  },
}

/**
 * The knocks: what the board hitting something sounds like, one per kind of
 * thing (`HITS` in `world.ts`), each a function of how hard. Built once and
 * gated, like the voices — nothing is constructed at the moment of a hit,
 * because a hit is the one moment a stalled audio thread would be heard.
 *
 * - a **tile** is the board voice's own click: a tile on a board, one at a
 *   time instead of the shader's three;
 * - **wood** — the easel, the table — is lower and longer, noise with a
 *   knock under it: a stretcher bar going over on a plank floor;
 * - **metal** is the mine's head-frame taking a surfboard: a struck steel
 *   member is partials that are not harmonics of anything, so five of them
 *   at ratios off a rolled plate, through a highpass, with the noise bed's
 *   own click on the front. The bang is what the visitor's own speed cost;
 * - **shutter** is the odd one, and it is not a hit at all — it is the giant
 *   camera on Memojo's island going off at a rider in the air. A focal-plane
 *   shutter is *two* events and that is the whole sound: the mirror and the
 *   front curtain together, then the rear curtain 55 ms behind them. One
 *   click is a switch; two clicks that far apart are a camera;
 * - **zap** is the saucer's beam taking a tile: a tone swept down two octaves
 *   in a tenth of a second over a crackle, which is what coming apart sounds
 *   like in every film that ever had a saucer in it.
 */
type Knock = (t: number, force: number, note?: number) => void

/** Three of a splash, and never the same one twice at the same pitch. */
function water(ctx: AudioContext, out: AudioNode, into: boolean, level: number): Knock {
  const takes = [0, 1, 2].map(() => {
    const d = splash(ctx.sampleRate, into)
    const buffer = ctx.createBuffer(1, d.length, ctx.sampleRate)
    buffer.copyToChannel(d, 0)
    return buffer
  })
  let k = 0
  return (t, force) => {
    k = (k + 1 + Math.floor(Math.random() * 2)) % takes.length
    const one = new AudioBufferSourceNode(ctx, { buffer: takes[k]!, playbackRate: 0.86 + Math.random() * 0.26 })
    const g = new GainNode(ctx, { gain: level * force })
    one.connect(g).connect(out)
    one.onended = () => g.disconnect()
    one.start(t)
  }
}

const KNOCKS: Record<Hit['kind'], (ctx: AudioContext, noise: AudioNode, out: AudioNode) => Knock> = {
  // A steel drawer on its runners: a rumble that rolls for a third of a
  // second, and the stop at the end of it.
  drawer(ctx, noise, out) {
    const run = new GainNode(ctx, { gain: 0 })
    noise.connect(new BiquadFilterNode(ctx, { type: 'bandpass', frequency: 480, Q: 1.1 })).connect(run)
    run.connect(out)
    const stop = new GainNode(ctx, { gain: 0 })
    const lp = new BiquadFilterNode(ctx, { type: 'lowpass', frequency: 700, Q: 2 })
    osc(ctx, 'square', 118).connect(lp)
    lp.connect(stop)
    stop.connect(out)
    return (t, force) => {
      strike(run.gain, t, 0.09, 0.2, 0.2 + 0.5 * force)
      strike(stop.gain, t + 0.28, 0.001, 0.06, 0.15 + 0.35 * force)
    }
  },
  // One of RAG Lab's ten stood on: a small bell, each step a note higher up a
  // pentatonic, so a staircase climbed is a run that arrives somewhere.
  cite(ctx, _noise, out) {
    const env = new GainNode(ctx, { gain: 0 })
    const tone = osc(ctx, 'sine', 523)
    const over = osc(ctx, 'sine', 1046)
    const soft = new GainNode(ctx, { gain: 0.25 })
    tone.connect(env)
    over.connect(soft)
    soft.connect(env)
    env.connect(out)
    const PENTA = [0, 2, 4, 7, 9]
    return (t, force, note = 0) => {
      const hz = 392 * 2 ** ((PENTA[note % 5]! + 12 * Math.floor(note / 5)) / 12)
      tone.frequency.setValueAtTime(hz, t)
      over.frequency.setValueAtTime(hz * 2.76, t)
      strike(env.gain, t, 0.003, 0.35 + 0.9 * force, 0.2 + 0.3 * force)
    }
  },
  tile(ctx, noise, out) {
    const bp = new BiquadFilterNode(ctx, { type: 'bandpass', frequency: 1250, Q: 6 })
    const env = new GainNode(ctx, { gain: 0 })
    noise.connect(bp)
    bp.connect(env)
    env.connect(out)
    return (t, force) => strike(env.gain, t, 0.002, 0.09 + 0.08 * force, 0.35 + 0.65 * force)
  },
  wood(ctx, noise, out) {
    const bp = new BiquadFilterNode(ctx, { type: 'bandpass', frequency: 420, Q: 2.2 })
    const env = new GainNode(ctx, { gain: 0 })
    noise.connect(bp)
    bp.connect(env)
    const thump = new GainNode(ctx, { gain: 0 })
    osc(ctx, 'sine', 96).connect(thump)
    thump.connect(env)
    env.connect(out)
    return (t, force) => {
      strike(env.gain, t, 0.004, 0.16 + 0.18 * force, 0.4 + 0.6 * force)
      strike(thump.gain, t, 0.004, 0.12, 0.9)
    }
  },
  shutter(ctx, noise, out) {
    const hp = new BiquadFilterNode(ctx, { type: 'highpass', frequency: 1700 })
    const mirror = new GainNode(ctx, { gain: 0 })
    const curtain = new GainNode(ctx, { gain: 0 })
    noise.connect(hp)
    hp.connect(mirror)
    hp.connect(curtain)
    mirror.connect(out)
    curtain.connect(out)
    // And the body under it: a big camera is a box, and the box is what makes
    // the click sound like something heavy rather than like a relay.
    const body = new GainNode(ctx, { gain: 0 })
    const lp = new BiquadFilterNode(ctx, { type: 'lowpass', frequency: 760 })
    osc(ctx, 'triangle', 128).connect(lp)
    lp.connect(body)
    body.connect(out)
    return (t, force) => {
      strike(mirror.gain, t, 0.001, 0.022, 0.5 + 0.5 * force)
      strike(body.gain, t, 0.001, 0.045, 0.35 + 0.35 * force)
      strike(curtain.gain, t + 0.055, 0.001, 0.03, 0.4 + 0.4 * force)
    }
  },
  // The iceberg's mountain. Ice struck is a dull thud with a crack on top of
  // it — no ring, because a block that size has nothing in it free to ring —
  // so a lowpassed thump for the mass and a short bright band of noise for
  // the fracture, the crack louder the harder he hit.
  ice(ctx, noise, out) {
    const thud = new GainNode(ctx, { gain: 0 })
    const lp = new BiquadFilterNode(ctx, { type: 'lowpass', frequency: 220 })
    osc(ctx, 'sine', 72).connect(lp)
    noise.connect(new BiquadFilterNode(ctx, { type: 'lowpass', frequency: 300 })).connect(lp)
    lp.connect(thud)
    thud.connect(out)
    const crack = new GainNode(ctx, { gain: 0 })
    noise.connect(new BiquadFilterNode(ctx, { type: 'bandpass', frequency: 3200, Q: 1.4 })).connect(crack)
    crack.connect(out)
    return (t, force) => {
      strike(thud.gain, t, 0.003, 0.22, 0.7 + 0.3 * force)
      strike(crack.gain, t + 0.004, 0.001, 0.05 + 0.07 * force, 0.2 + 0.6 * force)
    }
  },
  zap(ctx, noise, out) {
    const tone = osc(ctx, 'sawtooth', 1400)
    const lp = new BiquadFilterNode(ctx, { type: 'lowpass', frequency: 2400 })
    const env = new GainNode(ctx, { gain: 0 })
    tone.connect(lp)
    lp.connect(env)
    env.connect(out)
    const fizz = new GainNode(ctx, { gain: 0 })
    noise.connect(new BiquadFilterNode(ctx, { type: 'bandpass', frequency: 5200, Q: 0.8 })).connect(fizz)
    fizz.connect(out)
    return (t, force) => {
      tone.frequency.cancelScheduledValues(t)
      tone.frequency.setValueAtTime(1400, t)
      tone.frequency.exponentialRampToValueAtTime(330, t + 0.12)
      strike(env.gain, t, 0.002, 0.12, 0.18 + 0.2 * force)
      strike(fizz.gain, t, 0.001, 0.08, 0.25 + 0.3 * force)
    }
  },
  // An appliance on Tablo's island switching on as the grind passes it: a
  // breaker's lever is a spring-loaded snap, so a hard click with almost
  // nothing after it, and under it the knock of the mechanism in its
  // plastic case — short, low, boxy.
  trip(ctx, noise, out) {
    const snap = new GainNode(ctx, { gain: 0 })
    noise.connect(new BiquadFilterNode(ctx, { type: 'highpass', frequency: 3000 })).connect(snap)
    snap.connect(out)
    const box = new GainNode(ctx, { gain: 0 })
    const lp = new BiquadFilterNode(ctx, { type: 'lowpass', frequency: 900, Q: 3 })
    osc(ctx, 'square', 150).connect(lp)
    lp.connect(box)
    box.connect(out)
    return (t, force) => {
      strike(snap.gain, t, 0.0008, 0.018, 0.6 + 0.4 * force)
      strike(box.gain, t + 0.002, 0.001, 0.05, 0.25 + 0.3 * force)
    }
  },
  // The board landing on Tablo's rail: a steel tube struck lengthwise, so
  // two partials that are not harmonics of anything, short, over the deck's
  // own thud.
  rail(ctx, noise, out) {
    const ring = new GainNode(ctx, { gain: 0 })
    const hp = new BiquadFilterNode(ctx, { type: 'highpass', frequency: 400 })
    for (const [hz, g] of [[520, 1], [1370, 0.5], [2210, 0.25]] as const) {
      const v = new GainNode(ctx, { gain: g })
      osc(ctx, 'triangle', hz).connect(v)
      v.connect(hp)
    }
    hp.connect(ring)
    ring.connect(out)
    const thud = new GainNode(ctx, { gain: 0 })
    noise.connect(new BiquadFilterNode(ctx, { type: 'lowpass', frequency: 260 })).connect(thud)
    thud.connect(out)
    return (t, force) => {
      strike(ring.gain, t, 0.002, 0.22 + 0.2 * force, 0.35 + 0.5 * force)
      strike(thud.gain, t, 0.003, 0.12, 0.6 + 0.4 * force)
    }
  },
  // A key going down on Pianow's island: the hammer's felt and the key
  // bottoming on its bed, a soft low thump — the string it sets ringing is
  // `piano()` below, which knows which key.
  key(ctx, noise, out) {
    const thump = new GainNode(ctx, { gain: 0 })
    noise.connect(new BiquadFilterNode(ctx, { type: 'lowpass', frequency: 420 })).connect(thump)
    thump.connect(out)
    return (t, force) => strike(thump.gain, t, 0.002, 0.06, 0.25 + 0.35 * force)
  },
  // A foot in dry sand: a short soft hush with no body to it.
  step(ctx, noise, out) {
    const env = new GainNode(ctx, { gain: 0 })
    noise.connect(new BiquadFilterNode(ctx, { type: 'bandpass', frequency: 1500, Q: 0.7 })).connect(env)
    env.connect(out)
    return (t, force) => strike(env.gain, t, 0.012, 0.08, 0.14 + 0.14 * force)
  },
  // And on stone: a click with a floor under it, for the stair to do the rest.
  stone(ctx, noise, out) {
    const env = new GainNode(ctx, { gain: 0 })
    noise.connect(new BiquadFilterNode(ctx, { type: 'bandpass', frequency: 2300, Q: 1.4 })).connect(env)
    osc(ctx, 'sine', 170).connect(env)
    env.connect(out)
    return (t, force) => strike(env.gain, t, 0.003, 0.05, 0.12 + 0.16 * force)
  },
  // A herring gull: two falling notes, nasal, the second shorter.
  gull(ctx, _noise, out) {
    const tone = osc(ctx, 'sawtooth', 1200)
    const env = new GainNode(ctx, { gain: 0 })
    tone.connect(new BiquadFilterNode(ctx, { type: 'bandpass', frequency: 1900, Q: 2.4 })).connect(env)
    env.connect(out)
    return (t, force) => {
      tone.frequency.cancelScheduledValues(t)
      for (const [at, len] of [[0, 0.3], [0.38, 0.2]] as const) {
        tone.frequency.setValueAtTime(1050, t + at)
        tone.frequency.linearRampToValueAtTime(1420, t + at + 0.06)
        tone.frequency.exponentialRampToValueAtTime(820, t + at + len)
      }
      env.gain.cancelScheduledValues(t)
      env.gain.setValueAtTime(ZERO, t)
      for (const [at, len] of [[0, 0.3], [0.38, 0.2]] as const) {
        env.gain.exponentialRampToValueAtTime(0.3 * force, t + at + 0.05)
        env.gain.exponentialRampToValueAtTime(ZERO, t + at + len)
      }
    }
  },
  // Water broken (`splash.ts`): a dolphin going back in, and one coming out, or the
  // flying fish, which is less.
  splash: (ctx, _noise, out) => water(ctx, out, true, 0.18),
  leave: (ctx, _noise, out) => water(ctx, out, false, 0.09),
  // A firework's burst: a hiss with some weight behind it.
  burst(ctx, noise, out) {
    const env = new GainNode(ctx, { gain: 0 })
    const lp = new BiquadFilterNode(ctx, { type: 'lowpass', frequency: 1800 })
    noise.connect(lp).connect(env)
    env.connect(out)
    return (t, force) => strike(env.gain, t, 0.015, 0.2 + 0.4 * force, 0.2 + 0.6 * force)
  },
  // The slalom: a small bell for a buoy rounded, a flat low note for one missed.
  gate(ctx, _noise, out) {
    const env = new GainNode(ctx, { gain: 0 })
    for (const f of [1318, 1976]) osc(ctx, 'sine', f).connect(env)
    env.connect(out)
    return (t, force) => strike(env.gain, t, 0.004, 0.25 + 0.3 * force, 0.1 + 0.15 * force)
  },
  miss(ctx, _noise, out) {
    const env = new GainNode(ctx, { gain: 0 })
    osc(ctx, 'square', 147).connect(new BiquadFilterNode(ctx, { type: 'lowpass', frequency: 700 })).connect(env)
    env.connect(out)
    return (t) => strike(env.gain, t, 0.01, 0.3, 0.2)
  },
  metal(ctx, noise, out) {
    const hp = new BiquadFilterNode(ctx, { type: 'highpass', frequency: 160 })
    const ring = new GainNode(ctx, { gain: 0 })
    for (const k of [1, 1.58, 2.27, 3.05, 4.1]) {
      const g = new GainNode(ctx, { gain: 1 / (k * k) })
      osc(ctx, 'triangle', 185 * k).connect(g)
      g.connect(hp)
    }
    hp.connect(ring)
    ring.connect(out)
    const click = new GainNode(ctx, { gain: 0 })
    noise.connect(new BiquadFilterNode(ctx, { type: 'highpass', frequency: 2400 })).connect(click)
    click.connect(out)
    return (t, force) => {
      strike(ring.gain, t, 0.003, 0.35 + 0.6 * force, 0.5 + 0.5 * force)
      strike(click.gain, t, 0.001, 0.03, 0.3 + 0.4 * force)
    }
  },
}
const KNOCK = 0.55
/** The grind's level on the knock bus — under the knocks, over the sea. */
const GRIND_LEVEL = 0.22
/** Two hits in one frame are two hits, a hair apart, not one envelope
 *  restarted on top of itself. */
const KNOCK_GAP = 0.012

/**
 * Pianow's strings: one per key, built with the rest and silent until it is
 * struck, like every knock here. A piano note is bright for the first moment
 * and dull long before it is quiet, so each string is one oscillator with a
 * piano's partials in it — strong low ones, a weak seventh — through a
 * lowpass that closes from eight harmonics to two as the note decays. Held,
 * it dies over a couple of seconds; let go, the damper takes it in a third of
 * one, which is what lets a scale ridden at speed sound like a scale and not
 * like a chord.
 */
const PIANO = 0.42
const PARTIALS = [0, 1, 0.55, 0.32, 0.22, 0.12, 0.08, 0.03, 0.05]
type Str = { strike: (t: number, force: number) => void; damp: (t: number) => void }

function piano(ctx: AudioContext, out: AudioNode): Str[] {
  const wave = new PeriodicWave(ctx, { real: new Float32Array(PARTIALS.length), imag: new Float32Array(PARTIALS) })
  return KEYS.map((k) => {
    const f = hz(k.note)
    const o = new OscillatorNode(ctx, { frequency: f, periodicWave: wave })
    o.start()
    const lp = new BiquadFilterNode(ctx, { type: 'lowpass', frequency: f * 2, Q: 0.5 })
    const g = new GainNode(ctx, { gain: 0 })
    o.connect(lp)
    lp.connect(g)
    g.connect(out)
    return {
      strike: (t, force) => {
        lp.frequency.cancelScheduledValues(t)
        lp.frequency.setValueAtTime(f * (4 + 4 * force), t)
        lp.frequency.setTargetAtTime(f * 2, t + 0.01, 0.35)
        g.gain.cancelScheduledValues(t)
        g.gain.setValueAtTime(ZERO, t)
        g.gain.exponentialRampToValueAtTime(PIANO * (0.4 + 0.6 * force), t + 0.004)
        g.gain.setTargetAtTime(0, t + 0.004, 0.9)
      },
      damp: (t) => {
        g.gain.cancelScheduledValues(t)
        g.gain.setTargetAtTime(0, t, 0.12)
      },
    }
  })
}

type Rig = {
  ctx: AudioContext
  master: GainNode
  sea: GainNode
  /** The break on an isle's beach, when he is near one. */
  surf: GainNode
  wind: GainNode
  /** And what colours it. */
  gale: BiquadFilterNode
  hum: GainNode
  tone: OscillatorNode[]
  voices: { l: Landmark; prox: GainNode; voice: Voice; next: number }[]
  knocks: Record<Hit['kind'], Knock>
  /** The grind on Tablo's rail, held for as long as he is on it. */
  grind: GainNode
  /** The place he is in (`ambience.ts`). */
  air: ReturnType<typeof ambience>
  /** What the islands play (`music.ts`, `band.ts`). */
  tune: ReturnType<typeof band>
  /** Pianow's strings, and which key was held last frame. */
  strings: Str[]
  held: number
}

function build(): Rig {
  const ctx = new AudioContext()
  const master = new GainNode(ctx, { gain: 0 })
  master.connect(ctx.destination)

  const noise = new AudioBufferSourceNode(ctx, { buffer: pink(ctx), loop: true, loopEnd: LOOP })
  noise.start()

  const sea = tap(ctx, noise, master, new BiquadFilterNode(ctx, { type: 'lowpass', frequency: SEA_HZ, Q: 0.6 }))
  const surf = tap(ctx, noise, master, new BiquadFilterNode(ctx, { type: 'bandpass', frequency: 900, Q: 0.5 }))
  const gale = new BiquadFilterNode(ctx, { type: 'bandpass', frequency: WIND_HZ[0], Q: 0.6 })
  const wind = tap(ctx, noise, master, gale)

  const tone = [osc(ctx, 'triangle', HUM_HZ), osc(ctx, 'triangle', HUM_HZ, DETUNE)]
  const lp = new BiquadFilterNode(ctx, { type: 'lowpass', frequency: 260 })
  for (const o of tone) o.connect(lp)
  const hum = tap(ctx, lp, master)

  const voices = LANDMARKS.flatMap((l) => {
    const make = VOICES[l.landmark]
    // A landmark with no voice is silent, not a crash — the same forgiveness
    // `Landmarks` gives an unknown shape. Loud in dev, nothing in production.
    if (!make) {
      if (import.meta.env.DEV) console.assert(false, `${l.slug}: no voice for landmark "${l.landmark}"`)
      return []
    }
    const prox = new GainNode(ctx, { gain: 0 })
    prox.connect(master)
    return [{ l, prox, voice: make(ctx, noise, prox), next: 0 }]
  })

  const bus = new GainNode(ctx, { gain: KNOCK })
  bus.connect(master)
  const knocks = Object.fromEntries(
    (Object.keys(KNOCKS) as Hit['kind'][]).map((k) => [k, KNOCKS[k](ctx, noise, bus)]),
  ) as Record<Hit['kind'], Knock>

  // The grind: the board's metal edge on the conductor, a band of noise —
  // and under it the current, a buzz at twice the mains, because he is it.
  const grind = new GainNode(ctx, { gain: 0 })
  noise.connect(new BiquadFilterNode(ctx, { type: 'bandpass', frequency: 2600, Q: 1.2 })).connect(grind)
  const buzz = new GainNode(ctx, { gain: 0.25 })
  osc(ctx, 'sawtooth', 100).connect(new BiquadFilterNode(ctx, { type: 'lowpass', frequency: 700 })).connect(buzz)
  buzz.connect(grind)
  grind.connect(bus)

  return { ctx, master, sea, surf, wind, gale, hum, tone, voices, knocks, grind, air: ambience(ctx, noise, master), tune: band(ctx, noise, master), strings: piano(ctx, bus), held: -1 }
}

/**
 * Mounted inside the canvas so it rides the same frame loop as everything it
 * reads: `on` is false on every route with no world, and there the loop is
 * stopped anyway, so the context is suspended rather than left running behind a
 * page of prose.
 */
const REDUCED = window.matchMedia('(prefers-reduced-motion: reduce)').matches
/** How much of the reef break is coming down, and how near. */
function roar(x: number, z: number, t: number): number {
  const w = waveAt(REDUCED ? 0 : t)
  if (w.on <= 0) return 0
  // The nearer of the two places it is breaking, or the middle until it is.
  const { l, s } = local(w, x, z)
  const d = Math.hypot(Math.abs(l) - Math.max(w.b, 0), s)
  return w.on * (w.b > 0 ? 1 : 0.35) / (1 + (d / 38) ** 2)
}

/** Whose part is whose. */
const OF = new Map(LANDMARKS.map((l) => [l.landmark as Part, l]))

export function Sound({ on }: { on: boolean }) {
  const rig = useRef<Rig | null>(null)

  useEffect(() => {
    const r = rig.current
    if (!on) {
      r?.master.gain.setTargetAtTime(0, r.ctx.currentTime, FADE)
      // Long enough for the fade to finish; suspending mid-ramp is the click.
      const id = setTimeout(() => void r?.ctx.suspend(), FADE * 4000)
      return () => clearTimeout(id)
    }
    // First click and not before: this is where the context, the noise buffer
    // and every node in the graph come into existence.
    const built = (rig.current ??= build())
    const sync = () => {
      if (document.hidden) return void built.ctx.suspend() // a backgrounded tab is not listening
      void built.ctx.resume() // the click is the gesture the autoplay policy wants
      built.master.gain.setTargetAtTime(MASTER, built.ctx.currentTime, FADE)
    }
    sync()
    document.addEventListener('visibilitychange', sync)
    return () => document.removeEventListener('visibilitychange', sync)
  }, [on])

  // The canvas never unmounts (invariant 3), so this only ever runs in dev's
  // double-mount — where an orphaned context would keep a tab marked as playing.
  useEffect(() => () => { void rig.current?.ctx.close(); rig.current = null }, [])

  useFrame((state) => {
    const r = rig.current
    if (!r || r.ctx.state !== 'running') return
    const t = r.ctx.currentTime
    const { x, y, z } = SHIP.pos

    // How fast he is going, of as fast as he goes, and that with the jolts taken out:
    // it is most of a second getting anywhere, up or down.
    const k = Math.min(Math.hypot(SHIP.vel.x, SHIP.vel.z) / CRUISE, BOOST) / BOOST

    // Two swells whose periods never line up, so the sea breathes rather than
    // pulses: ten seconds and fifteen, and the sum repeats in about half a minute.
    set(r.sea.gain, SEA * (1 + (SWELL / 4) * (Math.sin(t * 0.62) + Math.sin(t * 0.41)))
      * (SHIP.inside ? 0.12 : overWater(x, z) ? 1 : SEA_LAND)
      * (SEA_STILL + (1 - SEA_STILL) * Math.min(k * 1.6, 1))
      * (1 + seaRoll() * SEA_ROLL), t, 0.8)

    // The break on a beach: loudest at an isle's waterline, gone twelve metres
    // either side of it, and coming in as waves do, a rush and a draw-back.
    let off = Infinity
    for (const i of ISLES) {
      const dx = x - i.pos[0]
      const dz = z - i.pos[1]
      off = Math.min(off, Math.abs(Math.hypot(dx, dz) - isleShore(i, Math.atan2(dz, dx))))
    }
    const wave = Math.max(0, Math.sin(t * 0.9 + Math.sin(t * 0.23)))
    set(r.surf.gain, SURF * fade(off, 2, 12) * (0.25 + 0.75 * wave * wave), t, 0.25)

    // Height above the *water*, not above the origin: since the rollers the sea
    // itself is metres up often enough that an absolute height would open the
    // wind on every crest.
    const high = clamp01((y - SHIP.sea - HOVER) / LIFT) * (SHIP.walking ? 0 : 1)
    const gust = 1 + 0.18 * Math.sin(t * 0.83) + 0.12 * Math.sin(t * 2.1 + 1)
    set(r.wind.gain, (WIND.still + WIND.fast * k ** 1.5 + WIND.high * high * (0.3 + 0.7 * k)) * gust * (SHIP.inside ? 0.1 : 1), t, 0.6)
    set(r.gale.frequency, WIND_HZ[0] + (WIND_HZ[1] - WIND_HZ[0]) * k, t, 0.6)

    set(r.hum.gain, HUM[0] + (HUM[1] - HUM[0]) * k, t)
    for (const o of r.tone) set(o.frequency, HUM_HZ * (1 + HUM_RISE * k), t, 0.12)

    // What the board hit this frame. `Ship` filled the list before this ran
    // and empties it before it runs again.
    set(r.grind.gain, RIDING.on ? GRIND_LEVEL : 0, t, 0.04)

    // Pianow's key that has come up is damped; one going down rings below.
    if (r.held >= 0 && r.held !== HELD.key) r.strings[r.held]?.damp(t)
    r.held = HELD.key

    for (let i = 0; i < HITS.length; i++) {
      const h = HITS[i]!
      r.knocks[h.kind](t + i * KNOCK_GAP, h.force, h.note)
      if (h.kind === 'key' && h.note !== undefined) r.strings[h.note]?.strike(t + i * KNOCK_GAP, h.force)
    }

    r.air({ x, z, pace: k, yaw: VIEW.yaw, inside: SHIP.inside, dusk: dusk(), rain: SHOWER.here * (SHIP.inside ? 0.2 : 1), roar: roar(x, z, state.clock.elapsedTime), tube: SHIP.tube, mist: MIST.here }, t, LOOKAHEAD)

    // The tune: a part for every island he has been to. Off to one side of whatever else
    // there is to hear, and out of the way of Pianow's keys, which are his to play. In the
    // garden on the crag there is nothing else, and it is the place to listen to it.
    const piano = OF.get('keys')
    const playing = piano ? fade(Math.hypot(x - piano.pos[0], z - piano.pos[2]), piano.radius, piano.radius * 2) : 0
    r.tune({
      has: (p) => { const l = OF.get(p); return !!l && SEEN.has(l.slug) },
      near: (p) => { const l = OF.get(p); return l ? fade(Math.hypot(x - l.pos[0], z - l.pos[2]), l.radius, l.radius * FAR) : 0 },
      much: (SHIP.inside ? 0.35 : SHIP.tube ? 0 : inGarden(x, z, y) ? 1.35 : 0.8) * (1 - 0.8 * playing) * (1 - 0.35 * MIST.here),
    }, t, LOOKAHEAD)

    for (const v of r.voices) {
      const near = fade(Math.hypot(x - v.l.pos[0], z - v.l.pos[2]), v.l.radius, v.l.radius * FAR)
      set(v.prox.gain, VOICE * near, t, 0.3)
      // Nothing is scheduled while it is inaudible, and the clock is carried
      // forward instead — otherwise arriving at a landmark fires every envelope
      // it missed while the visitor was elsewhere, all at once.
      if (near < 0.02) { v.next = t; continue }
      // A frame long enough to leave `next` behind the clock would otherwise
      // schedule the catch-up envelopes in the past, where they land on top of
      // each other. Late is a skipped knock; a burst is a broken one.
      if (v.next < t) v.next = t
      while (v.next < t + LOOKAHEAD) { v.voice.pulse(v.next); v.next += v.voice.period }
    }
  })

  return null
}

/** What of it is felt (`buzz.ts`), on a phone that can. Beside the sound and not in it:
 *  it is there with the sound off. Not for whoever asked for less motion. */
export function Buzz() {
  const b = useRef(makeBuzz())
  useFrame((_, delta) => {
    if (!PHONE || REDUCED || !STAGE.open || !('vibrate' in navigator)) return
    const ms = feel(b.current, Math.min(delta, 0.05), HITS, SHIP.slam, RIDING.on)
    if (ms) navigator.vibrate(ms)
  })
  return null
}
