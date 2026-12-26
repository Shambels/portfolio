/**
 * The constellations: one over each island at night, off its logo or what stands on
 * it, to steer by. The stars of an island nobody has been to yet are bright and not
 * joined up; once it has been visited they are. As points and lines; `stars.check.ts`
 * holds them, and `Night.tsx` hangs them.
 */
export type Figure = {
  /** x, y and how bright, in a box a unit either way. */
  stars: readonly (readonly [number, number, number])[]
  lines: readonly (readonly [number, number])[]
}

/** Keyed on `landmark`, as the world's shapes are. */
export const FIGURES: Record<string, Figure> = {
  // The iceberg: its peaks, the waterline, and the rest of it under that.
  mine: {
    stars: [[-0.8, 0.05, 0.7], [-0.42, 0.55, 0.8], [-0.12, 0.3, 0.6], [0.2, 0.95, 1], [0.55, 0.4, 0.7], [0.85, 0.05, 0.7], [0.4, -0.75, 0.6], [-0.05, -0.95, 0.9], [-0.5, -0.6, 0.6]],
    lines: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 7], [7, 8], [8, 0], [0, 5]],
  },
  // An easel, with the canvas on it.
  easel: {
    stars: [[0, 1, 0.8], [-0.55, 0.6, 0.8], [0.55, 0.6, 0.8], [0.55, -0.25, 0.8], [-0.55, -0.25, 0.8], [-0.75, -1, 1], [0.75, -1, 1], [0.05, 0.2, 0.6]],
    lines: [[1, 2], [2, 3], [3, 4], [4, 1], [0, 1], [0, 2], [4, 5], [3, 6]],
  },
  // A tile with an S on it.
  board: {
    stars: [[-0.85, 0.85, 0.7], [0.85, 0.85, 0.7], [0.85, -0.85, 0.7], [-0.85, -0.85, 0.7], [0.38, 0.5, 0.9], [-0.35, 0.42, 1], [0.35, -0.38, 1], [-0.38, -0.5, 0.9]],
    lines: [[0, 1], [1, 2], [2, 3], [3, 0], [4, 5], [5, 6], [6, 7]],
  },
  // A camera.
  ramp: {
    stars: [[-0.95, 0.45, 0.8], [-0.3, 0.5, 0.6], [-0.15, 0.85, 0.7], [0.3, 0.85, 0.7], [0.45, 0.5, 0.6], [0.95, 0.45, 0.8], [0.95, -0.7, 0.8], [-0.95, -0.7, 0.8], [0.05, -0.1, 1]],
    lines: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 7], [7, 0]],
  },
  // Nine, in a square of nine.
  sudoku: {
    stars: [[-0.8, 0.8, 0.9], [0, 0.8, 0.6], [0.8, 0.8, 0.9], [-0.8, 0, 0.6], [0, 0, 1], [0.8, 0, 0.6], [-0.8, -0.8, 0.9], [0, -0.8, 0.6], [0.8, -0.8, 0.9]],
    lines: [[0, 1], [1, 2], [2, 5], [5, 8], [8, 7], [7, 6], [6, 3], [3, 0], [1, 4], [4, 7], [3, 4], [4, 5]],
  },
  // A bolt.
  tablo: {
    stars: [[0.3, 1, 1], [-0.6, -0.05, 0.8], [0.02, 0, 0.6], [-0.3, -1, 1], [0.6, 0.15, 0.8], [0, 0.12, 0.6]],
    lines: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 0]],
  },
  // Three white keys and the two black.
  keys: {
    stars: [[-0.9, 0.75, 0.8], [0.9, 0.75, 0.8], [0.9, -0.75, 1], [0.3, -0.75, 0.6], [-0.3, -0.75, 0.6], [-0.9, -0.75, 1], [-0.3, -0.1, 0.8], [0.3, -0.1, 0.8], [-0.3, 0.75, 0.5], [0.3, 0.75, 0.5]],
    lines: [[0, 8], [8, 9], [9, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 0], [8, 6], [9, 7], [6, 4], [7, 3]],
  },
  // A lantern, and its light on the water.
  rag: {
    stars: [[-0.25, 0.95, 0.7], [0.25, 0.95, 0.7], [0.72, 0.4, 0.9], [0.62, -0.2, 0.7], [0.25, -0.5, 0.7], [-0.25, -0.5, 0.7], [-0.62, -0.2, 0.7], [-0.72, 0.4, 0.9], [0, 0.2, 1], [-0.6, -0.9, 0.6], [0.6, -0.9, 0.6]],
    lines: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 7], [7, 0], [9, 10]],
  },
}
/** A project nobody has drawn one for. */
export const PLAIN: Figure = {
  stars: [[0, 1, 1], [0.6, 0, 0.8], [0, -1, 0.8], [-0.6, 0, 0.8]], lines: [[0, 1], [1, 2], [2, 3], [3, 0]],
}

/** Each island's own colour: its stone in the garden on the crag (`garden.ts`). */
export const HUES: Record<string, string> = {
  mine: '#5fd4ff', easel: '#ff8a5c', board: '#ffd071', ramp: '#ff6fa8', sudoku: '#4df0c4', tablo: '#ffe94d', keys: '#ff9a2e', rag: '#b49bff',
}
