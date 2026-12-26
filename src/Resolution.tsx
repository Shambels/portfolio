import { useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { HD, RATIO_STEPS, STAGE, off, pixelRatio } from './device'
import { tooMuch } from './hd'

/**
 * The pixel ratio, following the frame rate.
 *
 * The world starts at the most it will draw — 1.5 on a computer, 1.25 on a
 * phone, less in a window so big that this would be too many pixels, never more
 * than the display has (`pixelRatio` in `device.ts`) — and stays
 * there on every device measured so far: all of them hold their refresh rate
 * at the spawn (`docs/STATUS.md`, "Measuring"). This is for the device and the
 * view that do not. A slower frame should be a softer one, not a stutter.
 *
 * Frames are counted a second at a time. The refresh rate is the best second
 * seen, and never taken for less than 60. Two seconds in a row under 80% of it and the ratio steps down a
 * quarter of its range; five in a row back at it and, if it had stepped down,
 * the ratio steps up again. The thresholds are the refresh rate's, so a
 * 120 Hz laptop keeps its 120 the same way a phone keeps its 60.
 *
 * Every step resizes `Post`'s render targets, and a ratio that hunts up and
 * down is worse than one a little low: after four changes of direction it
 * settles at the lowest it went and stops listening.
 *
 * Not drei's `PerformanceMonitor`: it counts a rise at the top of its range as
 * a change of direction, so on a device that is already fine it gives up
 * after ten seconds and never steps down when the view gets heavier.
 *
 * `?debug&off=adapt` holds the ratio, so measurements compare like with like.
 */
const SLOW = 0.8 // of the refresh rate
const DOWN_AFTER = 2 // seconds under it
const UP_AFTER = 5 // seconds back at the refresh rate
const TURNS = 4
/** High definition at the fewest pixels and still under this, for this many seconds, is more than
 *  the machine has (`tooMuch` in `hd.ts`). */
const LEAST = 40
const LEAST_FOR = 5

/**
 * What it was last set to, for `Scene` to hand the canvas. r3f puts the canvas's
 * `dpr` back every time that renders, which is every time a landmark opens or
 * closes, and while it was handed a constant that undid whatever was set here.
 */
let held = 0
export const ratioNow = () => held || pixelRatio(window.innerWidth, window.innerHeight, 0)

export function Resolution() {
  const get = useThree((s) => s.get)
  const s = useRef({
    down: 0, deepest: 0, start: 0, frames: 0, refresh: 0,
    slow: 0, fast: 0, last: 0 as -1 | 0 | 1, turns: 0, done: false, poor: 0,
  })

  const set = (down: number) => {
    const st = s.current
    st.down = down
    st.deepest = Math.max(st.deepest, down)
  }

  useFrame(() => {
    const st = s.current
    // The window as it is this frame, and the steps down it has been taken.
    const { size, viewport, setDpr } = get()
    held = pixelRatio(size.width, size.height, st.down)
    if (viewport.dpr !== held) setDpr(held)

    // Nothing is drawn behind the curtain, so there is no rate to read.
    if (st.done || off('adapt') || !STAGE.open) return
    const now = performance.now()
    if (!st.start) st.start = now
    st.frames++
    const span = now - st.start
    if (span < 1000) return
    // A second that took far longer than one is a backgrounded tab or a
    // stall while something loaded, not a frame rate: it says nothing.
    const fps = span < 1500 ? (st.frames * 1000) / span : -1
    st.start = now
    st.frames = 0
    if (fps < 0) return
    // Never assumed under 60: a device that cannot reach its refresh rate at
    // all is exactly the one this is for.
    st.refresh = Math.max(st.refresh, 60, Math.round(fps))

    if (fps < st.refresh * SLOW) { st.slow++; st.fast = 0 } else if (fps >= st.refresh * 0.95) { st.fast++; st.slow = 0 } else { st.slow = st.fast = 0 }

    st.poor = HD && st.down >= RATIO_STEPS && fps < LEAST ? st.poor + 1 : 0
    if (st.poor === LEAST_FOR) tooMuch()

    const move = (dir: -1 | 1) => {
      if (st.last && dir !== st.last && ++st.turns >= TURNS) {
        st.done = true
        set(st.deepest)
        return
      }
      st.last = dir
      st.slow = st.fast = 0
      set(st.down - dir)
    }
    if (st.slow >= DOWN_AFTER && st.down < RATIO_STEPS) move(-1)
    else if (st.fast >= UP_AFTER && st.down > 0) move(1)
  })

  return null
}
