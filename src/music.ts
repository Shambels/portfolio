/**
 * The tune the islands make between them. Eight parts, one an island: nothing until
 * one has been visited, then that one's alone, and all of it when he has been to them
 * all. Eight bars, slow, over four chords, so that any of them alone is something and
 * no two of them are in each other's way.
 *
 * What is played is `bar`, which is a function of the part and the bar and nothing
 * else, and `music.check.ts` holds it to its chords. `band.ts` plays it.
 */

export const BEAT = 60 / 76
export const BARS = 8
/** F major seventh, G sixth, E minor seventh, A minor seventh: what each chord has in it,
 *  as semitones over C. */
const CHORDS = [[5, 9, 0, 4], [7, 11, 2, 4], [4, 7, 11, 2], [9, 0, 4, 7]] as const
const ROOTS = [41, 43, 40, 45] as const
export const chordOf = (b: number) => CHORDS[Math.floor(b / 2) % 4]!
/** The notes there are at all: C major. */
export const SCALE = [0, 2, 4, 5, 7, 9, 11]

/** `at` and `long` in beats, `n` as MIDI has it, 0 for what has no pitch. */
export type Note = { at: number; n: number; long: number; v: number }
export type Part = 'mine' | 'easel' | 'board' | 'ramp' | 'sudoku' | 'tablo' | 'keys' | 'rag'

/** The nearest note of the chord to `n`, going up. */
const up = (chord: readonly number[], n: number) => { let k = n; while (!chord.includes(k % 12)) k++; return k }

// The keys' own: two phrases of four bars, a question and what it comes back with.
const TUNE: readonly (readonly [number, number, number])[][] = [
  [[0, 76, 1.5], [1.5, 77, 0.5], [2, 81, 2]], [[0.5, 79, 1], [1.5, 76, 0.5], [2, 72, 1.5]],
  [[0, 74, 1.5], [1.5, 76, 0.5], [2, 79, 2]], [[1, 76, 1], [2, 74, 2]],
  [[0, 71, 1.5], [1.5, 74, 0.5], [2, 79, 2]], [[0.5, 76, 1], [1.5, 74, 0.5], [2, 71, 1.5]],
  [[0, 72, 1.5], [1.5, 76, 0.5], [2, 69, 2]], [[1, 72, 1], [2, 76, 2]],
]

export const SCORE: Record<Part, (b: number) => Note[]> = {
  // The berg: the deep of it, long and slow.
  mine: (b) => {
    const r = ROOTS[Math.floor(b / 2) % 4]!
    return b % 2 ? [{ at: 0, n: r, long: 1.5, v: 0.7 }, { at: 2.5, n: r + 7, long: 1.4, v: 0.5 }] : [{ at: 0, n: r, long: 3.6, v: 0.9 }]
  },
  // The studio: a wash, a chord every two bars.
  easel: (b) => (b % 2 ? [] : chordOf(b).map((c) => ({ at: 0, n: 48 + ((c + 7) % 12) + 5, long: 7.6, v: 0.5 }))),
  // The board: wood, on the off beats.
  board: (b) => [[0.5, 0], [1.5, 1], [1.75, 2], [2.5, 1], [3.5, b % 2 ? 3 : 0]].map(([at, k]) => ({ at: at!, n: up(chordOf(b), 64 + k! * 4), long: 0.25, v: 0.55 + (k! === 0 ? 0.2 : 0) })),
  // The camera: a shutter's worth of brush, on every other quaver.
  ramp: () => [0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5].map((at) => ({ at, n: 0, long: 0.1, v: at % 1 ? 0.75 : at % 2 === 1 ? 1 : 0.35 })),
  // The hologram: glass, up the chord and part of the way back.
  sudoku: (b) => [0, 1, 2, 3, 2, 1].map((k, i) => ({ at: i * 0.5 + (b % 2 ? 1 : 0), n: up(chordOf(b), 76 + k * 4), long: 0.9, v: 0.5 - i * 0.04 })),
  // The rail: a muted string, twice a bar.
  tablo: (b) => [1, 3].flatMap((at) => [0, 1, 2].map((k) => ({ at: at + k * 0.02, n: up(chordOf(b), 57 + k * 4), long: 0.22, v: at === 3 ? 0.75 : 0.6 }))),
  // The piano: the tune.
  keys: (b) => TUNE[b % BARS]!.map(([at, n, long]) => ({ at, n, long, v: 0.8 })),
  // The lanterns: a soft bell under it, where the tune is holding on to something.
  rag: (b) => (b % 2 ? [{ at: 3, n: up(chordOf(b), 67), long: 1.5, v: 0.6 }, { at: 3.5, n: up(chordOf(b), 71), long: 1.5, v: 0.5 }] : [{ at: 3, n: up(chordOf(b), 64), long: 1.5, v: 0.55 }]),
}
export const PARTS = Object.keys(SCORE) as Part[]
