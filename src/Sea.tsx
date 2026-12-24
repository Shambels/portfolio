import { useEffect, useRef, useState } from 'react'
import { cells, sheet, type Paint } from './sheet'
import { onTheme } from './theme'
import { AIR, CELL, DISC, GLYPHS, GROUND, LEVELS, MIDDAY, ROWS, STILL, SUNSET, TINTS, grid, paint } from './waves'

/**
 * The front page's sea, moving: `waves.ts` says which character is in each cell
 * and how bright, and this puts them on a 2D canvas, out of a sheet with every
 * character in every colour drawn once. Twenty frames a second, which is what
 * characters want: any faster and they shimmer instead of changing. Only the
 * cells that changed are drawn again, about a quarter of them.
 *
 * It stops when the tab is hidden or the sea is off the screen. Under reduced
 * motion it is one frame, and with no script it is the `<pre>`, the same frame
 * as the build printed it — which is also what stands here until the canvas
 * has drawn.
 */

/** What the sea is drawn in at one hour: each substance, the sun's disc, and
 *  whatever is in the air. */
type Hour = Record<(typeof TINTS)[number] | 'disc' | 'air', Paint>
/** The last of a sunset. The characters are what they were on black — the
 *  mark's cyan, the page's paper, the sun's gold — over a sea that has gone
 *  dark and a sun that is an ember, so the sky stops at the water. */
const NIGHT: Hour = {
  water: { ink: ['#1c5461', '#9df4f7'], fill: ['#0c1a2b', '#17344a'] },
  foam: { ink: ['#5c8290', '#ffffff'], fill: ['#162c40', '#34495f'] },
  sun: { ink: ['#a4562a', '#ffd48a'], fill: ['#1c2438', '#7a3f35'] },
  sand: { ink: ['#4a372c', '#c79a62'], fill: ['#1b1620', '#31242a'] },
  disc: { ink: ['#e07a3a', '#ffd48a'], fill: ['#b04a2c', '#e07f3f'] },
  air: { ink: ['#7d8ea2', '#f4e3e0'] },
}
/** Between the two, whichever way it is going: the water still has the night in
 *  it and the light on it is the sun's. Nobody stays here. */
const DAWN: Hour = {
  water: { ink: ['#5d7aa6', '#ffd0b0'], fill: ['#1f3f63', '#6f7fa3'] },
  foam: { ink: ['#e6c9cd', '#8d7196'], fill: ['#7b80a6', '#f6cfbf'] },
  sun: { ink: ['#ffb27a', '#ffe3b8'], fill: ['#4f6288', '#ff9f61'] },
  sand: { ink: ['#553f3d', '#8a604c'], fill: ['#77594f', '#c08f70'] },
  disc: { ink: ['#d9631f', '#f58a35'], fill: ['#ff8f42', '#ffbb66'] },
  air: { ink: ['#7c80a6', '#f6d3c8'] },
}
/**
 * By day the sea is painted as well as written: every cell that is water, sand
 * or sun is filled, and the character is on it. The colours are the shore's and
 * the world's: turquoise over the shelf, white foam, sand, a sun that is nearly
 * white. What is in the air has no fill, so a drop of spray is a mark on the
 * sky and has to be darker than it.
 */
const DAY: Hour = {
  water: { ink: ['#4fc3ca', '#f2fffc'], fill: ['#0a7c90', '#35b4bd'] },
  foam: { ink: ['#e6fbf9', '#4fa5b0'], fill: ['#4db6bf', '#ffffff'] },
  sun: { ink: ['#ffe9a6', '#ffffff'], fill: ['#2fa9b2', '#ffe08a'] },
  sand: { ink: ['#a87b44', '#8f6533'], fill: ['#cda468', '#f3d6a0'] },
  disc: { ink: ['#e2861c', '#f09a22'], fill: ['#ffc04d', '#ffe48a'] },
  air: { ink: ['#a9d7dd', '#2b94a3'] },
}
/** The sheet's rows: each substance in the air, then on the sea or the sand,
 *  then on the sun. */
const HOURS = [NIGHT, DAWN, DAY].map((hour) =>
  [AIR, GROUND, DISC].flatMap((on) => TINTS.map((tint) => hour[on === DISC ? 'disc' : on === AIR ? 'air' : tint])))

const FRAME = 1000 / 20

/** `sun`: where it stands on `/work`, which moves it with the scroll — `along`
 *  the horizon from -1 to 1, and `up` as a share of the hour's own height. */
export function Sea({ still, sun }: { still: string; sun?: { along: number; up: number } }) {
  const goal = useRef(sun)
  goal.current = sun
  const canvas = useRef<HTMLCanvasElement>(null)
  const [live, setLive] = useState(false)

  useEffect(() => {
    const cv = canvas.current
    const ctx = cv?.getContext('2d')
    if (!cv || !ctx) return
    const calm = matchMedia('(prefers-reduced-motion: reduce)')
    const ink = sheet(GLYPHS, LEVELS, HOURS)
    let g = grid(1)
    let cw = 1, ch = 1, left = 0, top = 0
    /** What was drawn in each cell. */
    let was = new Int32Array(0)
    let raf = 0
    let seen = true
    let last = 0
    /** Seconds of sea: it only runs while somebody is looking. */
    let t = STILL
    let up = calm.matches ? 1 : 0
    let along = goal.current?.along ?? 0, high = goal.current?.up ?? 1

    const size = () => {
      const r = cv.getBoundingClientRect()
      const dpr = Math.min(devicePixelRatio || 1, 2)
      const w = Math.max(1, Math.round(r.width * dpr))
      const h = Math.max(1, Math.round(r.height * dpr))
      if (w === cv.width && h === cv.height && g.cols > 1) return
      cv.width = w
      cv.height = h
      const c = cells(w, h, ROWS, CELL)
      ;({ cw, ch, left } = c)
      g = grid(c.cols)
      was = new Int32Array(g.glyph.length)
      top = h - ROWS * ch
      ink.size(cw, ch)
    }

    const draw = () => {
      const day = ink.hour()
      const all = ink.at(day)
      paint(g, t, up * high * (SUNSET + (MIDDAY - SUNSET) * day), along)
      const blank = GLYPHS.indexOf(' ')
      for (let r = 0, i = 0; r < ROWS; r++) {
        for (let c = 0; c < g.cols; c++, i++) {
          const k = g.glyph[i]!
          const on = g.on[i]!
          const row = (on * TINTS.length + g.tint[i]!) * LEVELS + g.level[i]!
          const is = k === blank && on === AIR ? 0 : 1 + ((row << 8) | k)
          if (is === was[i] && (!all || !is)) continue
          was[i] = is
          const x = left + c * cw, y = top + r * ch
          ctx.clearRect(x, y, cw, ch)
          if (is) ctx.drawImage(ink.canvas, k * cw, row * ch, cw, ch, x, y, cw, ch)
        }
      }
    }

    const frame = (now: number) => {
      raf = requestAnimationFrame(frame)
      if (!last) last = now - FRAME
      const dt = now - last
      if (dt < FRAME - 4) return
      // A tab that was asleep has missed nothing.
      const s = Math.min(dt, 120) / 1000
      last = now
      t += s
      // Up to where it stands, slower as it gets there.
      const k = 1 - Math.exp(-s * 2.2)
      along += ((goal.current?.along ?? 0) - along) * k
      high += ((goal.current?.up ?? 1) - high) * k
      up += (1 - up) * (1 - Math.exp(-s * 1.7))
      draw()
    }
    const run = () => {
      cancelAnimationFrame(raf)
      raf = 0
      last = 0
      if (calm.matches) { up = 1; draw() } else if (seen && !document.hidden) raf = requestAnimationFrame(frame)
    }

    size()
    draw()
    setLive(true)
    run()
    const ro = new ResizeObserver(() => { size(); draw() })
    ro.observe(cv)
    const io = new IntersectionObserver(([e]) => { seen = !!e?.isIntersecting; run() })
    io.observe(cv)
    // Only for the one that is standing still: the moving one is already looking.
    const off = onTheme(draw)
    document.addEventListener('visibilitychange', run)
    calm.addEventListener('change', run)
    return () => {
      cancelAnimationFrame(raf)
      off()
      ro.disconnect()
      io.disconnect()
      document.removeEventListener('visibilitychange', run)
      calm.removeEventListener('change', run)
    }
  }, [])

  return (
    <div className="sea" aria-hidden="true">
      {!live && <pre suppressHydrationWarning>{still}</pre>}
      <canvas ref={canvas} />
    </div>
  )
}
