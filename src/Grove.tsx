import { useEffect, useRef } from 'react'
import { cells, sheet, type Paint, type Ramp } from './sheet'
import { onTheme } from './theme'
import { CELL, HORIZON, ROWS } from './waves'

/**
 * What stands round the front page's sea: two pairs of palms leaning in over
 * the camera, cloud, a bird now and then, and somebody in a lounger who got
 * here first, with a board stuck in the sand beside him.
 *
 * They are drawn as shapes and read back as characters. Every frame the shapes
 * go into a picture with one pixel to a cell, and how much of a cell a shape
 * covers picks its character, on the same cells as the sea's (`cells`) and out
 * of the same kind of sheet. So the palms sway and the whole of it can be flown
 * through, and it stays made of characters the size of the sea's throughout.
 *
 * It only redraws the cells that changed, twelve times a second. Under reduced
 * motion it is one frame, and with no script there is the sea and no trees.
 */

/**
 * One palm frond: the base at the origin, the rachis arcing out along +x and
 * leaflets falling off both sides of it under their own weight. Few of them and
 * far apart, because a gap narrower than a character is not there: what makes
 * it a palm at this size is the sky between the leaves.
 */
const FROND = (() => {
  const out: string[] = ['M0 -3Q56 -4 122 42Q56 5 0 3Z']
  const f = (v: number) => v.toFixed(1)
  for (let n = 0; n < 13; n++) {
    const u = 0.14 + (n / 13) * 0.86
    // Along the rachis, and the way it is going there.
    const x = 2 * u * (1 - u) * 56 + u * u * 122, y = u * u * 42
    const dx = 2 * (1 - u) * 56 + 2 * u * 66, dy = 2 * u * 42, d = Math.hypot(dx, dy)
    const long = 14 + 44 * Math.sin(Math.PI * Math.min(1, 0.16 + u * 0.8))
    for (const side of [-1, 1]) {
      const reach = long * (side < 0 ? 0.62 : 1)
      const out_ = side < 0 ? 0.55 : 0.8
      const ex = x + reach * (0.72 * (dx / d) - side * out_ * (dy / d) * 0.5)
      const ey = y + reach * (0.72 * (dy / d) + side * out_ * (dx / d)) + reach * reach * 0.004
      const mx = (x + ex) / 2 + 2, my = (y + ey) / 2 - reach * 0.1
      out.push(`M${f(x - 2.4)} ${f(y)}Q${f(mx - 1.6)} ${f(my)} ${f(ex)} ${f(ey)}Q${f(mx + 2.2)} ${f(my)} ${f(x + 2.4)} ${f(y)}Z`)
    }
  }
  return out.join('')
})()

/** A crown is a fan of rotations and scales about one point. The near pair is
 *  bigger and spread wider: those are the fronds hanging over the camera. */
const NEAR: [number, number][] = [[112, 1.3], [-30, 1.5], [78, 1.65], [2, 1.8], [40, 1.8]]
const FAR: [number, number][] = [[150, 0.8], [-34, 0.85], [100, 0.85], [6, 1], [52, 0.95]]

/**
 * The board and the chair are one projection, not a drawing: a chaise laid out
 * in metres, a camera 4m behind its left shoulder and a little above it, and
 * this is what came back, in a box `FIGURE` across. The board is planted: its
 * outline stops at the sand and `Z` closes it. The man in the chair is drawn,
 * because what a projection makes of him is forty characters with no neck.
 */
const FIGURE = { w: 374, h: 362 }
const BOARD =
  'M335 292C337 287 342 271 344 261C347 250 349 239 350 229C352 218 354 209 355 198C357 188 358 177 359 166C361 156 362 145 363 134C364 123 365 112 366 102C366 91 367 81 368 71C368 60 369 49 369 38C368 27 365 10 364 4C361 9 352 24 348 35C344 45 341 56 338 66C335 76 333 85 330 96C327 106 325 117 322 127C320 138 317 148 315 159C313 169 310 180 308 191C306 201 304 210 303 221C301 231 300 242 298 253C297 264 297 280 296 285Z'
/** The chair's seat and back, sharing the hinge edge. */
const CHAIR = 'M4 266L93 258L203 293L203 303L98 317L4 274ZM98 306L163 217L279 209L283 219L206 302L101 316Z'
const LEGS: [number, string][] = [[12, 'M97 304L93 356'], [11, 'M194 292L197 341'], [10, 'M12 268L10 311'], [10, 'M97 260L100 300']]
/** Him: the far leg out straight, the body up the back of the chair, the near
 *  knee drawn up and the arm round it; then his shorts. */
const MAN_LINES: [number, string][] = [
  [25, 'M140 266L24 250L16 226'],
  [46, 'M150 268L214 212'],
  [16, 'M222 204L240 180'],
  [30, 'M142 262L96 190'],
  [23, 'M96 190L64 250L48 246'],
  [17, 'M212 206L160 190L112 196'],
]
const SHORTS: [number, string] = [40, 'M152 264L122 226']
const HEAD = [249, 160, 23] as const
/** The shadows they lay down the beach, away from the sun: x, y, radii, turn. */
const SHADES = [[105, 330, 128, 26, 8], [350, 296, 66, 11, 13]] as const

/** Cloud: across and down in fractions of the sky's box, then how wide and how
 *  tall, in the window's hundredths. */
const CLOUDS = [[0.17, 0.3, 20, 4.2], [0.3, 0.44, 12, 2.6], [0.72, 0.2, 24, 4.6], [0.86, 0.46, 15, 3], [0.47, 0.08, 26, 3.6]] as const

/** A wingbeat, and where each bird flies: seconds a lap, when, and how far down. */
const WINGS = ['\\_ _/', '--v--', "/' '\\", '--v--']
const BIRDS = [[74, 6, 0.17, 0.62], [92, 44, 0.23, 0.78]] as const

/** Not one shape but its density: what a cell says for how much of it is in. */
const LEAF = " .,:;!|/%#"
const PUFF = ' .:-~=+*'
const BODY = ' .:+*%#@'
const GLYPHS = [...new Set([...LEAF, ...PUFF, ...BODY, ...WINGS.join('')])].join('')
const LEVELS = 8

const CLOUD = 0, AWAY = 1, PALM = 2, SHADE = 3, SEAT = 4, PLANK = 5, MAN = 6, BIRD = 7, NONE = 255
const dark: Ramp = ['#0a0f1600', '#0a0f16']
/**
 * Night, dawn and day, a row a thing, in the order above. They are between us
 * and the sun at every hour, so at sunset they are shapes with a lit edge; by
 * day they have their own colours.
 */
const HOURS: Paint[][] = [
  [
    { ink: ['#5a3f5c', '#c98a80'], fill: ['#8a4a5200', '#8a4a5252'] },
    { ink: ['#1f3440', '#38585c'], fill: ['#14203000', '#142030b0'] },
    { ink: ['#143029', '#6fae8a'], fill: dark },
    { fill: ['#07080c00', '#07080cb0'] },
    { ink: ['#5c4033', '#d89a5e'], fill: ['#3f2a26', '#63402f'] },
    { ink: ['#a3493c', '#ffb48c'], fill: ['#702c2e', '#a24438'] },
    { ink: ['#12202b', '#ffd9a0'], fill: ['#070d14', '#0d1822'] },
    { ink: ['#0d1220', '#0d1220'] },
  ],
  [
    { ink: ['#c48f9f', '#ffe1cf'], fill: ['#f2b5a400', '#f6c3b0aa'] },
    { ink: ['#4a5878', '#6d7596'], fill: ['#5a648600', '#5a6486aa'] },
    { ink: ['#2b3f55', '#f0a682'], fill: ['#1d2a4200', '#3c4763'] },
    { fill: ['#2a1f3000', '#2a1f3088'] },
    { ink: ['#7c5a58', '#ffc08f'], fill: ['#4d3842', '#7a5550'] },
    { ink: ['#c9675a', '#ffc7a0'], fill: ['#9a4650', '#d8705a'] },
    { ink: ['#3f3f5c', '#ffb27a'], fill: ['#1d2238', '#2f2f4a'] },
    { ink: ['#2d3650', '#2d3650'] },
  ],
  [
    { ink: ['#cfeaf2', '#ffffff'], fill: ['#ffffff00', '#ffffffc0'] },
    { ink: ['#6fb3a4', '#5aa08f'], fill: ['#8ecabd00', '#8ecabdb0'] },
    { ink: ['#1c6a50', '#b7e29a'], fill: ['#0f4d3d00', '#2c7a56'] },
    { fill: ['#5a3d1c00', '#5a3d1c70'] },
    { ink: ['#a8784a', '#ffe9c2'], fill: ['#855a35', '#b98653'] },
    { ink: ['#f08a6a', '#ffe6d2'], fill: ['#d4573c', '#ee7a58'] },
    { ink: ['#2c5f66', '#ffe3b0'], fill: ['#123a41', '#215860'] },
    { ink: ['#24525b', '#24525b'] },
  ],
]

/** How much faster than the horizon each thing comes at us in the flight. The
 *  man is standing on the sea's own sand, so he has its number (`--near`). */
const COMES = { cloud: 0.14, far: 0.6, near: 1.3 }

const FPS = 12
const rad = Math.PI / 180

function hash(x: number, y: number): number {
  let h = Math.imul(x | 0, 0x27d4eb2d) ^ Math.imul(y | 0, 0x165667b1)
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b)
  return ((h ^ (h >>> 13)) >>> 0) / 4294967296
}

/** `aside` is what `/work` has of it: the clouds and the birds, and one smaller
 *  palm in the far corner. The man in the lounger stays on the front page. */
export function Grove({ aside = false }: { aside?: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const cv = canvas.current
    const ctx = cv?.getContext('2d')
    const sea = document.querySelector('.sea')
    if (!cv || !ctx || !sea) return
    const calm = matchMedia('(prefers-reduced-motion: reduce)')
    const coarse = matchMedia('(pointer: coarse), (max-width: 34rem)')
    const root = getComputedStyle(document.documentElement)
    const ink = sheet(GLYPHS, LEVELS, HOURS)
    const tiny = document.createElement('canvas')
    const pen = tiny.getContext('2d', { willReadFrequently: true })!
    const frond = new Path2D(FROND), board = new Path2D(BOARD), chair = new Path2D(CHAIR)
    const line = ([w, d]: [number, string]) => ({ w, d: new Path2D(d) })
    const legs = LEGS.map(line), limbs = MAN_LINES.map(line), shorts = line(SHORTS)
    const at = new Map([...GLYPHS].map((c, i) => [c, i]))
    const ramp = (s: string) => Uint8Array.from(s, (c) => at.get(c)!)
    const leaf = ramp(LEAF), puff = ramp(PUFF), body = ramp(BODY), wings = WINGS.map(ramp)
    const blank = at.get(' ')!

    let cw = 1, ch = 1, cols = 1, rows = 1, left = 0, top = 0, dpr = 1
    /** The window, the page's height down to the sand, and the sea, in CSS px. */
    let W = 1, H = 1, page = 1, seaH = 1
    /** A cell: what is in it, its character, how bright, and what was drawn. */
    let what = new Uint8Array(0), say = what, lit = what, was = new Int32Array(0)
    /** The cells he is in, with what is in them: he only moves in the flight. */
    let kept: [number, number, number, number][] | null = null
    let raf = 0, last = 0, t = 20, seen = true

    const size = () => {
      const r = sea.getBoundingClientRect()
      dpr = Math.min(devicePixelRatio || 1, 2)
      W = r.width
      H = innerHeight
      seaH = (sea as HTMLElement).offsetHeight
      page = (sea as HTMLElement).offsetTop + seaH
      const w = Math.max(1, Math.round(W * dpr)), h = Math.max(1, Math.round(page * dpr))
      const c = cells(w, Math.round(seaH * dpr), ROWS, CELL)
      if (w === cv.width && h === cv.height && c.ch === ch) return
      ;({ cw, ch, cols, left } = c)
      cv.width = w
      cv.height = h
      cv.style.height = `${page}px`
      // Counted up from the sand, so its rows are the sea's.
      rows = Math.ceil(h / ch)
      top = h - rows * ch
      tiny.width = cols
      tiny.height = rows
      const n = cols * rows
      what = new Uint8Array(n)
      say = new Uint8Array(n)
      lit = new Uint8Array(n)
      was = new Int32Array(n)
      ink.size(cw, ch)
      kept = null
    }

    /** Draws shapes, in CSS pixels, `k` times as near as they stand, and hands
     *  back every cell they are in and how much of it they cover. */
    const pass = (k: number, rise: number, draw: () => void, each: (i: number, cover: number, px: Uint8ClampedArray) => void) => {
      const vx = W / 2, vy = page - seaH * (1 - HORIZON / ROWS)
      pen.setTransform(1, 0, 0, 1, 0, 0)
      pen.clearRect(0, 0, cols, rows)
      pen.setTransform(dpr / cw, 0, 0, dpr / ch, -left / cw, -top / ch)
      pen.translate(vx, vy - rise)
      pen.scale(k, k)
      pen.translate(-vx, -vy)
      pen.fillStyle = pen.strokeStyle = '#000'
      draw()
      const px = pen.getImageData(0, 0, cols, rows).data
      for (let i = 0, a = 3; i < what.length; i++, a += 4) if (px[a]! > 14) each(i, px[a]! / 255, px)
    }
    const put = (i: number, w: number, glyph: number, level: number) => {
      what[i] = w
      say[i] = glyph
      lit[i] = Math.max(0, Math.min(LEVELS - 1, Math.round(level * (LEVELS - 1))))
    }
    const pick = (r: Uint8Array, v: number) => r[Math.max(0, Math.min(r.length - 1, Math.floor(v * r.length)))]!

    const crowns = (fan: [number, number][], x: number, y: number, u: number, gust: number) => {
      for (const side of aside ? [-1] : [1, -1]) {
        pen.save()
        if (side < 0) { pen.translate(W, 0); pen.scale(-1, 1) }
        pen.translate(x, y)
        pen.scale(u, u)
        pen.rotate(rad * (0.3 + 1.5 * Math.sin(t * gust + (side < 0 ? 2.2 : 0))))
        fan.forEach(([turn, s], n) => {
          pen.save()
          // Each frond a little on its own, or the crown is one stiff thing.
          pen.rotate(rad * (turn + 0.9 * Math.sin(t * gust * 1.7 + n * 1.9 + side)))
          pen.scale(s, s)
          // The ones in front are lighter, which is what tells them apart.
          pen.fillStyle = `rgb(${Math.round((255 * (n + 1)) / fan.length)} 0 0)`
          pen.fill(frond)
          pen.restore()
        })
        pen.restore()
      }
    }

    const compose = () => {
      const fly = Number(root.getPropertyValue('--fly')) || 0
      const rise = fly * (parseFloat(root.getPropertyValue('--rise')) || 0)
      const phone = coarse.matches
      what.fill(NONE)

      // ---- cloud: soft ovals, frayed by noise that drifts through them
      const far = 1 - fly
      pass(1 + COMES.cloud * fly, rise, () => {
        for (const [x, y, w, h] of CLOUDS) {
          const rx = (w / 100) * W * (phone ? 1.5 : 1), ry = (h / 100) * H * 1.15
          pen.save()
          pen.translate(x * W + 14 * Math.sin(t * 0.02 + x * 9), y * 0.36 * H)
          pen.scale(rx, ry)
          const soft = pen.createRadialGradient(0, 0, 0, 0, 0, 1)
          soft.addColorStop(0, '#000000d0')
          soft.addColorStop(1, '#00000000')
          pen.fillStyle = soft
          pen.fillRect(-1, -1, 2, 2)
          pen.restore()
        }
      }, (i, c) => {
        const x = i % cols, y = (i / cols) | 0
        const n = 0.5 * soften(x * 0.05 - t * 0.03 + y * 0.07, y * 0.26) + 0.3 * soften(x * 0.15 - t * 0.07, y * 0.5 + 40) + 0.2 * hash(x, y)
        const v = (c * 1.7 - (1 - n) * 1.05) * far
        if (v > 0.04) put(i, CLOUD, pick(puff, v * 1.5), v * 1.3)
      })

      // ---- birds. A crossing is a fifth of a lap, so mostly there are none
      for (const [lap, from, lane, beat] of calm.matches ? [] : BIRDS) {
        const p = (((t + from) % lap) / lap) * 5
        if (p > 1) continue
        const c = Math.round(p * (cols + 12)) - 6
        const r = Math.round((((lane - 0.08 * p) * H - rise) * dpr - top) / ch)
        const w = wings[Math.floor((t / beat) * 2) % wings.length]!
        for (let n = 0; n < w.length; n++) {
          if (w[n] !== blank && c + n >= 0 && c + n < cols && r >= 0 && r < rows && far > 0.5) put(r * cols + c + n, BIRD, w[n]!, 0.8)
        }
      }

      // ---- the palms: the far pair small and half there, then the near
      const u1 = Math.min(0.24 * W, 272, 0.34 * H) / 200 * (phone ? 1.25 : 1) * (aside ? 0.62 : 1)
      pass(1 + COMES.far * fly, rise, () => crowns(FAR, (phone ? 0.16 : aside ? 0.09 : 0.135) * W, 0.015 * H, u1, 0.66),
        (i, c) => { if (c * far > 0.1) put(i, AWAY, pick(leaf, c * 0.8), c * far) })
      const u2 = Math.min((phone ? 0.5 : 0.42) * W, 480, 0.58 * H) / 300 * (aside ? 0.62 : 1)
      pass(1 + COMES.near * fly, rise, () => crowns(NEAR, -0.05 * W + 6 * u2, -0.07 * H + 74 * u2, u2, 0.84), (i, c, px) => {
        // Lit along the top, where what is above a leaf is sky or a darker one.
        const front = px[i * 4]! / 255
        const open = i < cols ? 0 : Math.min(1, 1 - px[(i - cols) * 4 + 3]! / 255 + 2 * Math.max(0, front - px[(i - cols) * 4]! / 255))
        if (c > 0.16) put(i, PALM, pick(leaf, 0.1 + c), Math.min(1, c * 1.6) * (0.28 + 0.42 * front + 0.3 * open))
      })

      if (aside) return
      // ---- and him, on the sea's own sand, which he goes with: a character at
      // a time as it fades (`.sea` in the stylesheet)
      if (fly === 0 && kept) {
        for (const [i, w, glyph, level] of kept) { what[i] = w; say[i] = glyph; lit[i] = level }
        return
      }
      const his = new Set<number>()
      const stays = (i: number) => hash(i, 5) < (1 - fly) * 2.2
      const tall = Math.min(0.88 * seaH, (phone ? 0.5 : 0.3) * W)
      const u3 = tall / FIGURE.h
      const stand = () => {
        pen.translate(W - (phone ? 0.04 : 0.085) * W - FIGURE.w * u3, page - 0.035 * seaH - tall)
        pen.scale(u3, u3)
      }
      const k3 = 1 + fly * (parseFloat(root.getPropertyValue('--near')) || 0)
      pass(k3, rise, () => {
        stand()
        for (const [x, y, rx, ry, turn] of SHADES) {
          pen.beginPath()
          pen.ellipse(x, y, rx, ry, turn * rad, 0, 7)
          pen.fill()
        }
      }, (i, c) => {
        if (!stays(i)) return
        put(i, SHADE, blank, c)
        his.add(i)
      })
      pass(k3, rise, () => {
        stand()
        // The colour says what it is: green the board's, red his, neither the
        // chair's.
        const lines = (colour: string, of: typeof limbs) => {
          pen.strokeStyle = pen.fillStyle = colour
          for (const { w, d } of of) { pen.lineWidth = w; pen.stroke(d) }
        }
        pen.lineCap = pen.lineJoin = 'round'
        pen.fillStyle = '#0f0'
        pen.fill(board)
        lines('#000', legs)
        pen.fill(chair)
        lines('#f00', limbs)
        pen.beginPath()
        pen.arc(...HEAD, 0, 7)
        pen.fill()
        lines('#0f0', [shorts])
      }, (i, c, px) => {
        if (c < 0.42 || !stays(i)) return
        const part = (n: number) => (px[n * 4 + 3]! < 100 ? -1 : px[n * 4]! > 127 ? 2 : px[n * 4 + 1]! > 127 ? 1 : 0)
        const me = part(i)
        // The sun is out to his left and behind him: what it catches is the
        // edge on that side, and the top.
        const rim = part(i - 1) !== me ? 1 : part(i - cols) !== me ? 0.8 : 0
        put(i, [SEAT, PLANK, MAN][me]!, rim ? pick(body, 0.4 + 0.5 * c * rim) : body[2 + Math.floor(hash(i, 3) * 3)]!,
          rim ? 0.4 + 0.6 * rim : 0.12 + 0.2 * hash(i, 9))
        his.add(i)
      })
      kept = fly === 0 ? [...his].map((i) => [i, what[i]!, say[i]!, lit[i]!]) : null
    }

    const draw = () => {
      const all = ink.at(ink.hour())
      compose()
      for (let i = 0; i < what.length; i++) {
        const w = what[i]!
        const is = w === NONE ? 0 : 1 + (((w * LEVELS + lit[i]!) << 8) | say[i]!)
        if (is === was[i] && (!all || !is)) continue
        was[i] = is
        const x = left + (i % cols) * cw, y = top + ((i / cols) | 0) * ch
        ctx.clearRect(x, y, cw, ch)
        if (is) ctx.drawImage(ink.canvas, say[i]! * cw, (w * LEVELS + lit[i]!) * ch, cw, ch, x, y, cw, ch)
      }
    }

    const frame = (now: number) => {
      raf = requestAnimationFrame(frame)
      if (!last) last = now - 1000 / FPS
      const dt = now - last
      // As often as it can while it is being flown through.
      if (dt < 1000 / FPS - 4 && !('flying' in document.documentElement.dataset)) return
      last = now
      t += Math.min(dt, 160) / 1000
      draw()
    }
    const run = () => {
      cancelAnimationFrame(raf)
      raf = 0
      last = 0
      if (calm.matches) draw()
      else if (seen && !document.hidden) raf = requestAnimationFrame(frame)
    }

    size()
    draw()
    run()
    const again = () => { size(); draw() }
    const ro = new ResizeObserver(again)
    ro.observe(sea)
    ro.observe(document.body)
    const io = new IntersectionObserver(([e]) => { seen = !!e?.isIntersecting; run() })
    io.observe(cv)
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
  }, [aside])

  return <canvas ref={canvas} className="grove" aria-hidden="true" />
}

/** Value noise, 0 to 1. */
function soften(x: number, y: number): number {
  const i = Math.floor(x), j = Math.floor(y)
  const u = x - i, v = y - j
  const a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v)
  const p = hash(i, j), q = hash(i + 1, j), r = hash(i, j + 1), s = hash(i + 1, j + 1)
  return p + (q - p) * a + (r - p + (p - q - r + s) * a) * b
}
