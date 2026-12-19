import { useEffect, useRef, useState } from 'react'
import { themeNow, onTheme, type Theme } from './theme'
import { CELL, GLYPHS, LEVELS, AIR, DISC, ROWS, STILL, TINTS, grid, paint } from './waves'

/**
 * The front page's sea, moving: `waves.ts` says which character is in each cell
 * and how bright, and this puts them on a 2D canvas, out of a sheet with every
 * character in every colour drawn once. Twenty frames a second, which is what
 * characters want: any faster and they shimmer instead of changing.
 *
 * It stops when the tab is hidden or the sea is off the screen. Under reduced
 * motion it is one frame, and with no script it is the `<pre>`, the same frame
 * as the build printed it — which is also what stands here until the canvas
 * has drawn.
 */

/** Darkest to brightest, each substance: the mark's cyan, the page's paper,
 *  the sun's gold, and sand in what is left of its light. */
type Ramp = [string, string]
const NIGHT: Record<(typeof TINTS)[number], Ramp> = {
  water: ['#12454f', '#9df4f7'],
  foam: ['#4f7f86', '#ffffff'],
  sun: ['#7a4a1c', '#ffd48a'],
  sand: ['#33291b', '#b98f52'],
}
/**
 * By day the sea is painted as well as written: every cell that is water, sand
 * or sun is filled, and the character is on it — `[ink, fill]`. The colours
 * are the shore's and the world's: turquoise over the shelf, white foam,
 * sand, a sun that is nearly white. What is in the air has no fill, so a drop
 * of spray is a mark on the sky and has to be darker than it.
 */
const DAY: Record<(typeof TINTS)[number], { ink: Ramp; fill: Ramp }> = {
  water: { ink: ['#4fc3ca', '#f2fffc'], fill: ['#0a7c90', '#35b4bd'] },
  foam: { ink: ['#e6fbf9', '#4fa5b0'], fill: ['#4db6bf', '#ffffff'] },
  sun: { ink: ['#ffe9a6', '#ffffff'], fill: ['#2fa9b2', '#ffe08a'] },
  sand: { ink: ['#a87b44', '#8f6533'], fill: ['#cda468', '#f3d6a0'] },
}
const DAY_DISC = { ink: ['#e2861c', '#f09a22'] as Ramp, fill: ['#ffc04d', '#ffe48a'] as Ramp }
const DAY_AIR: Ramp = ['#a9d7dd', '#2b94a3']
/** How high the sun stands: half out of the sea, and well clear of it. */
const SUN: Record<Theme, number> = { dark: 1, light: 1.3 }

const FRAME = 1000 / 20
const mix = (a: string, b: string, t: number) => {
  const at = (h: string, i: number) => parseInt(h.slice(i, i + 2), 16)
  return `rgb(${[1, 3, 5].map((i) => Math.round(at(a, i) + (at(b, i) - at(a, i)) * t)).join(' ')})`
}

export function Sea({ still }: { still: string }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const [live, setLive] = useState(false)

  useEffect(() => {
    const cv = canvas.current
    const ctx = cv?.getContext('2d')
    if (!cv || !ctx) return
    const calm = matchMedia('(prefers-reduced-motion: reduce)')
    const font = getComputedStyle(document.documentElement).getPropertyValue('--mono') || 'monospace'
    const sheet = document.createElement('canvas')
    const pen = sheet.getContext('2d')!
    let g = grid(1)
    // A cell in device pixels, whole ones, so a character is never blurred by
    // where it stands; the sea is centred on what that leaves over.
    let cw = 1, ch = 1, left = 0, top = 0
    let raf = 0
    let seen = true
    let last = 0
    /** Seconds of sea: it only runs while somebody is looking. */
    let t = STILL
    let theme = themeNow()
    let up = calm.matches ? SUN[theme] : 0

    const size = () => {
      const r = cv.getBoundingClientRect()
      const dpr = Math.min(devicePixelRatio || 1, 2)
      const w = Math.max(1, Math.round(r.width * dpr))
      const h = Math.max(1, Math.round(r.height * dpr))
      if (w === cv.width && h === cv.height && g.cols > 1) return
      cv.width = w
      cv.height = h
      ch = Math.max(4, Math.round(h / ROWS))
      cw = Math.max(2, Math.round((h / ROWS) * CELL))
      // Odd, so there is a middle column for the sun to stand on.
      const cols = Math.ceil(w / cw) + 1
      g = grid(cols % 2 ? cols : cols + 1)
      left = Math.round((w - g.cols * cw) / 2)
      top = h - ROWS * ch
      ink()
    }

    /** The sheet: a row a colour, and three of each — in the air, on the sea
     *  or the sand, on the sun. */
    const ink = () => {
      sheet.width = GLYPHS.length * cw
      sheet.height = 3 * TINTS.length * LEVELS * ch
      pen.font = `${theme === 'light' ? 600 : 500} ${ch}px ${font}`
      pen.textAlign = 'center'
      pen.textBaseline = 'middle'
      for (let on = 0; on < 3; on++) {
        TINTS.forEach((tint, i) => {
          const day = on === DISC ? DAY_DISC : DAY[tint]
          for (let l = 0; l < LEVELS; l++) {
            const v = l / (LEVELS - 1)
            const y = ((on * TINTS.length + i) * LEVELS + l) * ch
            if (theme === 'light' && on !== AIR) {
              pen.fillStyle = mix(...day.fill, v)
              pen.fillRect(0, y, sheet.width, ch)
            }
            pen.fillStyle = mix(...(theme === 'dark' ? NIGHT[tint] : on === AIR ? DAY_AIR : day.ink), v)
            for (let k = 0; k < GLYPHS.length; k++) pen.fillText(GLYPHS[k]!, (k + 0.5) * cw, y + 0.5 * ch)
          }
        })
      }
    }

    const draw = () => {
      paint(g, t, up)
      ctx.clearRect(0, 0, cv.width, cv.height)
      const blank = GLYPHS.indexOf(' ')
      for (let r = 0, i = 0; r < ROWS; r++) {
        for (let c = 0; c < g.cols; c++, i++) {
          const k = g.glyph[i]!
          const on = g.on[i]!
          if (k === blank && (on === AIR || theme === 'dark')) continue
          ctx.drawImage(sheet, k * cw, ((on * TINTS.length + g.tint[i]!) * LEVELS + g.level[i]!) * ch, cw, ch, left + c * cw, top + r * ch, cw, ch)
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
      // Up to where it stands, slower as it gets there, or down to it.
      up += (SUN[theme] - up) * (1 - Math.exp(-s * 1.7))
      draw()
    }
    const run = () => {
      cancelAnimationFrame(raf)
      raf = 0
      last = 0
      if (calm.matches) { up = SUN[theme]; draw() } else if (seen && !document.hidden) raf = requestAnimationFrame(frame)
    }

    size()
    draw()
    setLive(true)
    run()
    const ro = new ResizeObserver(() => { size(); draw() })
    ro.observe(cv)
    const io = new IntersectionObserver(([e]) => { seen = !!e?.isIntersecting; run() })
    io.observe(cv)
    // Drawn at once, not on the next frame: a switch is photographed the moment
    // it has been made (`dawn.ts`).
    const off = onTheme(() => {
      theme = themeNow()
      if (calm.matches) up = SUN[theme]
      ink()
      draw()
    })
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
      {!live && <pre>{still}</pre>}
      <canvas ref={canvas} />
    </div>
  )
}
