/**
 * A sheet of characters: every one there is, in every colour at every
 * brightness, drawn once, so that a cell of a picture is one `drawImage`. The
 * front page's sea and what stands round it (`Sea.tsx`, `Grove.tsx`) are each
 * drawn out of one, which is what keeps them one picture.
 *
 * A colour is one row of it, and is three colours: night's, dawn's and day's.
 * The stylesheet keeps the hour (`--day`, see "daybreak" in `index.css`) and
 * `at` mixes the sheet for it, by the same weights as the sky behind.
 */

/** Darkest to brightest, `#rrggbb` or `#rrggbbaa`. */
export type Ramp = [string, string]
/** A character's own colour, and what is filled in behind it. */
export type Paint = { ink?: Ramp; fill?: Ramp }

const mix = (a: string, b: string, t: number) => {
  const at = (h: string, i: number) => parseInt(h.slice(i, i + 2) || 'ff', 16)
  const [r, g, bl, al] = [1, 3, 5, 7].map((i) => at(a, i) + (at(b, i) - at(a, i)) * t)
  return `rgb(${Math.round(r!)} ${Math.round(g!)} ${Math.round(bl!)} / ${al! / 255})`
}

export function sheet(glyphs: string, levels: number, hours: Paint[][]) {
  const root = getComputedStyle(document.documentElement)
  const font = root.getPropertyValue('--mono') || 'monospace'
  const out = document.createElement('canvas')
  const pen = out.getContext('2d')!
  const inks: HTMLCanvasElement[] = []
  const rows = hours[0]!.length
  let cw = 1, ch = 1, mixed = -1

  /** One hour's, made when it is first wanted. */
  const ink = (h: number) => {
    const made = inks[h]
    if (made) return made
    const cv = (inks[h] = document.createElement('canvas'))
    cv.width = glyphs.length * cw
    cv.height = rows * levels * ch
    const p = cv.getContext('2d')!
    p.font = `${h ? 600 : 500} ${ch}px ${font}`
    p.textAlign = 'center'
    p.textBaseline = 'middle'
    hours[h]!.forEach((paint, i) => {
      for (let l = 0; l < levels; l++) {
        const v = l / (levels - 1)
        const y = (i * levels + l) * ch
        if (paint.fill) {
          p.fillStyle = mix(...paint.fill, v)
          p.fillRect(0, y, cv.width, ch)
        }
        if (!paint.ink) continue
        p.fillStyle = mix(...paint.ink, v)
        for (let k = 0; k < glyphs.length; k++) p.fillText(glyphs[k]!, (k + 0.5) * cw, y + 0.5 * ch)
      }
    })
    return cv
  }

  return {
    canvas: out,
    /** 0 night to 1 day, as the stylesheet has it now. */
    hour: () => Number(root.getPropertyValue('--day')) || 0,
    size(w: number, h: number) {
      cw = w
      ch = h
      inks.length = 0
      mixed = -1
    },
    /** Mixes it for this hour; true if that changed anything. Night into dawn,
     *  then dawn into day: the weights sum to one, so adding is a true mix. */
    at(day: number): boolean {
      if (day === mixed) return false
      mixed = day
      out.width = glyphs.length * cw
      out.height = rows * levels * ch
      pen.globalCompositeOperation = 'lighter'
      const a = Math.min(1, day * 2), b = Math.max(0, day * 2 - 1)
      ;[1 - a, a - b, b].forEach((w, h) => {
        if (w <= 0) return
        pen.globalAlpha = w
        pen.drawImage(ink(h), 0, 0)
      })
      return true
    },
  }
}

/** A cell in device pixels, whole ones, so a character is never blurred by
 *  where it stands; how many columns, odd, so that there is a middle one for
 *  the sun; and what that leaves over on the left. */
export function cells(w: number, h: number, rows: number, aspect: number) {
  const ch = Math.max(4, Math.round(h / rows))
  const cw = Math.max(2, Math.round((h / rows) * aspect))
  const n = Math.ceil(w / cw) + 1
  const cols = n % 2 ? n : n + 1
  return { cw, ch, cols, left: Math.round((w - cols * cw) / 2) }
}
