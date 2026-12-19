import type { Theme } from './theme'
import { HORIZON, ROWS } from './waves'

/**
 * Daybreak: the light page arriving over the dark one from where the sun is,
 * and going back into it at nightfall.
 *
 * Both pages are on the screen at once — a view transition holds the one that
 * is leaving as a picture — and the day one is masked. The mask is made of
 * the sea's own characters: the front reaches each cell of a grid in its turn,
 * nearest the sun first and by rays rather than in a circle, the cell shows a
 * character of the new page before it shows all of it. So it is the page's
 * colour that comes up through a texture, and text, links and pictures change
 * as the front passes them, each once, with nothing timed by hand.
 *
 * The mask is two strips of frames a pixel to a cell — cells that are over,
 * and cells that have begun — and a tile of characters for the second to show
 * through. CSS steps down the strips (`index.css`, "daybreak"), so nothing
 * here runs while it plays.
 */

const FRAMES = 48
/** A character's size, and how much of the way is spent half over. */
const CELL = { w: 9, h: 15 }
const EDGE = 0.2
/** The tile of characters, in cells. */
const TILE = { cols: 24, rows: 16 }
const MARKS = '.:;-=+*oxO%#@~/|'

const hash = (x: number, y: number) => {
  let h = Math.imul(x, 0x27d4eb2d) ^ Math.imul(y, 0x165667b1)
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b)
  return ((h ^ (h >>> 13)) >>> 0) / 4294967296
}

const url = (c: HTMLCanvasElement) =>
  new Promise<string>((ok, no) => c.toBlob((b) => (b ? ok(URL.createObjectURL(b)) : no(new Error('no mask')))))

/** Where the sun is on the screen: in the sea where there is one, and where
 *  it would be on a page that has none. */
function sunAt(): [number, number] {
  const r = document.querySelector('.sea')?.getBoundingClientRect()
  return r && r.top < innerHeight
    ? [r.left + r.width / 2, r.top + (r.height * (HORIZON - 2)) / ROWS]
    : [innerWidth / 2, innerHeight * 0.76]
}

async function masks(): Promise<string[]> {
  const cols = Math.ceil(innerWidth / CELL.w)
  const rows = Math.ceil(innerHeight / CELL.h)
  const [sx, sy] = sunAt()
  const far = Math.hypot(Math.max(sx, innerWidth - sx), Math.max(sy, innerHeight - sy))
  // When the front gets to each cell, 0 to 1: how far it is, less where a ray
  // runs ahead, and a grain of its own so the edge is never a line.
  const when = new Float32Array(cols * rows)
  let most = 0
  for (let r = 0, i = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++, i++) {
      const dx = (c + 0.5) * CELL.w - sx, dy = (r + 0.5) * CELL.h - sy
      const a = Math.atan2(dy, dx)
      const rays = Math.sin(a * 11) * 0.5 + Math.sin(a * 23 + 1.7) * 0.3 + Math.sin(a * 5 + 0.6) * 0.4
      const v = (Math.hypot(dx, dy) / far) * (1 + 0.13 * rays) + 0.16 * hash(c, r)
      when[i] = v
      most = Math.max(most, v)
    }
  }
  const strip = (lead: number) => {
    const cv = document.createElement('canvas')
    cv.width = cols
    cv.height = rows * FRAMES
    const ctx = cv.getContext('2d')!
    const px = ctx.createImageData(cv.width, cv.height)
    for (let f = 0, o = 3; f < FRAMES; f++) {
      // From nothing to everything, the half-over cells ahead of the rest.
      const at = (f / (FRAMES - 1)) * (1 + EDGE) - EDGE + lead
      for (let i = 0; i < when.length; i++, o += 4) if (when[i]! / most <= at) px.data[o] = 255
    }
    ctx.putImageData(px, 0, 0)
    return url(cv)
  }
  const tile = () => {
    const k = Math.min(devicePixelRatio || 1, 2)
    const cv = document.createElement('canvas')
    cv.width = TILE.cols * CELL.w * k
    cv.height = TILE.rows * CELL.h * k
    const ctx = cv.getContext('2d')!
    ctx.scale(k, k)
    ctx.font = `700 ${CELL.h}px ${getComputedStyle(document.documentElement).getPropertyValue('--mono') || 'monospace'}`
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    for (let r = 0; r < TILE.rows; r++) {
      for (let c = 0; c < TILE.cols; c++) {
        ctx.fillText(MARKS[Math.floor(hash(c + 400, r) * MARKS.length)]!, (c + 0.5) * CELL.w, (r + 0.5) * CELL.h)
      }
    }
    return url(cv)
  }
  const urls = await Promise.all([strip(0), strip(EDGE), tile()])
  // Decoded before they are asked for, or the first frames have no mask.
  await Promise.all(urls.map((u) => { const im = new Image(); im.src = u; return im.decode() }))
  const s = document.documentElement.style
  s.setProperty('--dawn-over', `url(${urls[0]})`)
  s.setProperty('--dawn-edge', `url(${urls[1]})`)
  s.setProperty('--dawn-marks', `url(${urls[2]})`)
  // A strip is whole cells and the window is not, so it hangs over a little.
  s.setProperty('--dawn-size', `${cols * CELL.w}px ${rows * CELL.h * FRAMES}px`)
  s.setProperty('--dawn-tile', `${TILE.cols * CELL.w}px ${TILE.rows * CELL.h}px`)
  s.setProperty('--dawn-end', `${-rows * CELL.h * (FRAMES - 1)}px`)
  return urls
}

export async function dawn(to: Theme, set: () => void): Promise<void> {
  const html = document.documentElement
  const urls = await masks()
  html.dataset.dawn = to === 'light' ? 'day' : 'night'
  try {
    await document.startViewTransition(set).finished
  } finally {
    delete html.dataset.dawn
    for (const p of ['over', 'edge', 'marks', 'size', 'tile', 'end']) html.style.removeProperty(`--dawn-${p}`)
    urls.forEach((u) => URL.revokeObjectURL(u))
  }
}
