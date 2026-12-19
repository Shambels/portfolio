import { useEffect, useRef, useState } from 'react'
import { onTheme } from './theme'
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

/** Darkest to brightest. */
type Ramp = [string, string]
type Paint = { ink: Ramp; fill?: Ramp }
/** What the sea is drawn in at one hour: each substance, the sun's disc, and
 *  whatever is in the air. */
type Hour = Record<(typeof TINTS)[number] | 'disc' | 'air', Paint>
/** The mark's cyan, the page's paper, the sun's gold, and sand in what is left
 *  of its light. Characters on the dark, with nothing behind them. */
const NIGHT: Hour = {
  water: { ink: ['#12454f', '#9df4f7'] },
  foam: { ink: ['#4f7f86', '#ffffff'] },
  sun: { ink: ['#7a4a1c', '#ffd48a'] },
  sand: { ink: ['#33291b', '#b98f52'] },
  disc: { ink: ['#7a4a1c', '#ffd48a'] },
  air: { ink: ['#4f7f86', '#ffffff'] },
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
const HOURS = [NIGHT, DAWN, DAY]
/** How much higher the sun is by day than at night, when it is half out of the
 *  sea (`paint`). */
const CLIMB = 0.5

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
    /** The hour, 0 night to 1 day, and what the sheet is mixed for. The
     *  stylesheet keeps the clock (`--day`), so the sky and the sea agree. */
    const root = getComputedStyle(document.documentElement)
    const hour = () => Number(root.getPropertyValue('--day')) || 0
    let mixed = -1
    let up = calm.matches ? 1 : 0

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
      inks.length = 0
      mixed = -1
    }

    /** A sheet for each hour: a row a colour, and three of each — in the air,
     *  on the sea or the sand, on the sun. Made when first wanted. */
    const inks: HTMLCanvasElement[] = []
    const ink = (h: number) => {
      const made = inks[h]
      if (made) return made
      const cv = (inks[h] = document.createElement('canvas'))
      cv.width = GLYPHS.length * cw
      cv.height = 3 * TINTS.length * LEVELS * ch
      const pen = cv.getContext('2d')!
      pen.font = `${h ? 600 : 500} ${ch}px ${font}`
      pen.textAlign = 'center'
      pen.textBaseline = 'middle'
      for (let on = 0; on < 3; on++) {
        TINTS.forEach((tint, i) => {
          // At night a character is its own colour wherever it stands.
          const p = HOURS[h]![h && on === DISC ? 'disc' : h && on === AIR ? 'air' : tint]
          for (let l = 0; l < LEVELS; l++) {
            const v = l / (LEVELS - 1)
            const y = ((on * TINTS.length + i) * LEVELS + l) * ch
            if (p.fill) {
              pen.fillStyle = mix(...p.fill, v)
              pen.fillRect(0, y, cv.width, ch)
            }
            pen.fillStyle = mix(...p.ink, v)
            for (let k = 0; k < GLYPHS.length; k++) pen.fillText(GLYPHS[k]!, (k + 0.5) * cw, y + 0.5 * ch)
          }
        })
      }
      return cv
    }
    /** The sheet for this moment: night into dawn, then dawn into day, the same
     *  weights as the sky's. They sum to one, so adding them is a true mix. */
    const blend = (day: number) => {
      if (day === mixed) return
      mixed = day
      sheet.width = GLYPHS.length * cw
      sheet.height = 3 * TINTS.length * LEVELS * ch
      pen.globalCompositeOperation = 'lighter'
      const a = Math.min(1, day * 2), b = Math.max(0, day * 2 - 1)
      ;[1 - a, a - b, b].forEach((w, h) => {
        if (w <= 0) return
        pen.globalAlpha = w
        pen.drawImage(ink(h), 0, 0)
      })
    }

    const draw = () => {
      const day = hour()
      blend(day)
      paint(g, t, up * (1 + CLIMB * day))
      ctx.clearRect(0, 0, cv.width, cv.height)
      const blank = GLYPHS.indexOf(' ')
      for (let r = 0, i = 0; r < ROWS; r++) {
        for (let c = 0; c < g.cols; c++, i++) {
          const k = g.glyph[i]!
          const on = g.on[i]!
          if (k === blank && (on === AIR || day === 0)) continue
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
      // Up to where it stands, slower as it gets there.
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
      {!live && <pre>{still}</pre>}
      <canvas ref={canvas} />
    </div>
  )
}
