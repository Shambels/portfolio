import { useEffect, useRef, useState } from 'react'
import { CELL, GLYPHS, LEVELS, ROWS, STILL, TINTS, grid, paint } from './waves'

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
const COLOURS: Record<(typeof TINTS)[number], [string, string]> = {
  water: ['#12454f', '#9df4f7'],
  foam: ['#4f7f86', '#ffffff'],
  sun: ['#7a4a1c', '#ffd48a'],
  sand: ['#33291b', '#b98f52'],
}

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
      sheet.width = GLYPHS.length * cw
      sheet.height = TINTS.length * LEVELS * ch
      pen.font = `500 ${ch}px ${font}`
      pen.textAlign = 'center'
      pen.textBaseline = 'middle'
      TINTS.forEach((tint, i) => {
        for (let l = 0; l < LEVELS; l++) {
          pen.fillStyle = mix(...COLOURS[tint], l / (LEVELS - 1))
          for (let k = 0; k < GLYPHS.length; k++) pen.fillText(GLYPHS[k]!, (k + 0.5) * cw, (i * LEVELS + l + 0.5) * ch)
        }
      })
    }

    const draw = () => {
      paint(g, t, 1 - (1 - up) ** 3)
      ctx.clearRect(0, 0, cv.width, cv.height)
      const blank = GLYPHS.indexOf(' ')
      for (let r = 0, i = 0; r < ROWS; r++) {
        for (let c = 0; c < g.cols; c++, i++) {
          const k = g.glyph[i]!
          if (k === blank) continue
          ctx.drawImage(sheet, k * cw, (g.tint[i]! * LEVELS + g.level[i]!) * ch, cw, ch, left + c * cw, top + r * ch, cw, ch)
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
      up = Math.min(1, up + s / 2.4)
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
    document.addEventListener('visibilitychange', run)
    calm.addEventListener('change', run)
    return () => {
      cancelAnimationFrame(raf)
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
