import { BARS, BEAT, PARTS, SCORE, type Note, type Part } from './music'

/** What plays `music.ts`: a voice for each part, synthesised like the rest of the sound
 *  (`Sound.tsx`), a note at a time. */

/** Of the whole of it, before the master. */
const LEVELS: Record<Part, number> = { mine: 0.3, easel: 0.05, board: 0.12, ramp: 0.028, sudoku: 0.05, tablo: 0.075, keys: 0.15, rag: 0.09 }
const LEVEL = 0.62

export type Hearing = {
  /** Whether a part has been earned. */
  has: (p: Part) => boolean
  /** How near he is to that part's island, 0 to 1. */
  near: (p: Part) => number
  /** Of all of it: less where something else is to be heard. */
  much: number
}

/** The band. Called once a frame: it writes `ahead` seconds of it at a time. */
export function band(ctx: AudioContext, noise: AudioNode, out: AudioNode) {
  const all = new GainNode(ctx, { gain: 0 })
  all.connect(out)
  // A little room round it.
  const back = new DelayNode(ctx, { delayTime: BEAT * 0.75, maxDelayTime: 1 })
  const again = new GainNode(ctx, { gain: 0.3 })
  const wet = new GainNode(ctx, { gain: 0.26 })
  back.connect(new BiquadFilterNode(ctx, { type: 'lowpass', frequency: 1900 })).connect(again).connect(back)
  back.connect(wet).connect(all)
  const desks = Object.fromEntries(PARTS.map((p) => {
    const g = new GainNode(ctx, { gain: 0 })
    g.connect(all)
    if (p !== 'mine' && p !== 'ramp') g.connect(back)
    return [p, g]
  })) as Record<Part, GainNode>

  /** One note, made for it and gone after. */
  const play = (p: Part, note: Note, t: number) => {
    const hz = 440 * 2 ** ((note.n - 69) / 12)
    const long = note.long * BEAT
    const g = new GainNode(ctx, { gain: 0 })
    g.connect(desks[p])
    const a = g.gain
    const from = (attack: number, decay: number) => {
      a.setValueAtTime(0, t)
      a.linearRampToValueAtTime(note.v, t + attack)
      a.setTargetAtTime(0, t + attack, decay)
      return t + attack + decay * 6
    }
    const osc = (type: OscillatorType, f: number, end: number, to: AudioNode = g, detune = 0) => {
      const o = new OscillatorNode(ctx, { type, frequency: f, detune })
      o.connect(to)
      o.start(t)
      o.stop(end)
      return o
    }
    let last: OscillatorNode | undefined
    if (p === 'ramp') {
      // The noise is always running: it is only let through.
      const hp = new BiquadFilterNode(ctx, { type: 'highpass', frequency: 6200 })
      noise.connect(hp)
      hp.connect(g)
      const end = from(0.004, 0.028)
      setTimeout(() => { noise.disconnect(hp); g.disconnect() }, (end - ctx.currentTime) * 1000 + 100)
      return
    }
    if (p === 'mine') last = osc('sine', hz, from(0.06, long * 0.5))
    else if (p === 'easel') {
      a.setValueAtTime(0, t)
      a.linearRampToValueAtTime(note.v, t + long * 0.4)
      a.linearRampToValueAtTime(0, t + long * 1.08)
      const lp = new BiquadFilterNode(ctx, { type: 'lowpass', frequency: 780 })
      lp.connect(g)
      osc('sawtooth', hz, t + long * 1.1, lp, -6)
      last = osc('sawtooth', hz, t + long * 1.1, lp, 6)
    } else if (p === 'board') {
      const end = from(0.002, 0.075)
      last = osc('sine', hz, end)
      const knock = new GainNode(ctx, { gain: 0.22 })
      knock.connect(g)
      osc('sine', hz * 3.93, end, knock)
    } else if (p === 'sudoku') last = osc('sine', hz, from(0.006, 0.34))
    else if (p === 'tablo') {
      const lp = new BiquadFilterNode(ctx, { type: 'lowpass', frequency: 1500, Q: 1.5 })
      lp.connect(g)
      last = osc('triangle', hz, from(0.003, 0.06), lp)
    } else {
      // Struck, and held: a hammer on a string, or a mallet on a bar.
      const end = from(0.005, p === 'keys' ? Math.max(long * 0.42, 0.25) : 0.6)
      last = osc(p === 'keys' ? 'triangle' : 'sine', hz, end)
      const over = new GainNode(ctx, { gain: p === 'keys' ? 0.16 : 0.12 })
      over.connect(g)
      osc('sine', hz * (p === 'keys' ? 2 : 4), end, over)
    }
    last.onended = () => g.disconnect()
  }

  let next = 0
  let bar = 0
  const on: Partial<Record<Part, boolean>> = {}
  return (h: Hearing, t: number, ahead: number) => {
    all.gain.setTargetAtTime(LEVEL * h.much, t, 0.8)
    let some = false
    for (const p of PARTS) {
      some ||= h.has(p)
      // Up on its own island: that is whose it is.
      desks[p].gain.setTargetAtTime(LEVELS[p] * (1 + 0.7 * h.near(p)), t, 0.6)
    }
    if (!some) { next = 0; return }
    // From the beginning the first time, and after a pause from the next bar.
    if (next < t) next = t + 0.08
    while (next < t + ahead) {
      // One that has just been earned comes in with the bar.
      for (const p of PARTS) on[p] = h.has(p)
      for (const p of PARTS) if (on[p]) for (const n of SCORE[p](bar)) play(p, n, next + n.at * BEAT)
      bar = (bar + 1) % BARS
      next += 4 * BEAT
    }
  }
}
