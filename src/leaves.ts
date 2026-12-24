import * as THREE from 'three/webgpu'
import { float, mix, smoothstep, texture } from 'three/tsl'
import { HD } from './device'

/**
 * High definition's leaves, painted once into one sheet with a 2D canvas: what a leaf is cut
 * out of, and how light it is across. A frond is then a few quads and eighty leaflets, where
 * the palm library's is a quad a leaflet.
 *
 * Two canvases, one of where there is leaf and one of what it is like, joined into bytes. In
 * one, a canvas keeps no colour where there is nothing, and every edge would be a dark one.
 */

const SIDE = 2048
/** Where each is in the sheet: from the left, from the top, how wide, how tall, all pixels.
 *  Each grows from the bottom middle of its own. */
const AT = {
  palm: [0, 0, 512, 2048], fern: [512, 0, 512, 1024], monstera: [512, 1024, 512, 1024],
  vine: [1024, 0, 512, 2048], grass: [1536, 0, 512, 1024], broad: [1536, 1024, 512, 1024],
} as const
export type Leaf = keyof typeof AT
/** `u, v` of a leaf, 0 at its left and its foot, to the sheet's. */
export function onSheet(leaf: Leaf, u: number, v: number): [number, number] {
  const [x, y, w, h] = AT[leaf]
  return [(x + 3 + u * (w - 6)) / SIDE, (y + 3 + (1 - v) * (h - 6)) / SIDE]
}

type Both = (f: (c: CanvasRenderingContext2D, tone: boolean) => void) => void
/** Tones are grey: the middle is the leaf's own colour, over it is paler and under it darker. */
const grey = (v: number) => `rgb(${Math.round(v * 255)},${Math.round(v * 255)},${Math.round(v * 255)})`
const lot = (n: number) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s) }

/** A blade from `x, y`, `long` along `a` (0 is up), `wide` at its widest, bent by `bend`. */
function blade(both: Both, x: number, y: number, a: number, long: number, wide: number, bend: number, tone: number, vein = 0.12) {
  const dx = Math.sin(a), dy = -Math.cos(a), nx = -dy, ny = dx
  const tip = [x + dx * long + nx * bend, y + dy * long + ny * bend] as const
  const mid = [x + dx * long * 0.45 + nx * bend * 0.2, y + dy * long * 0.45 + ny * bend * 0.2] as const
  both((c, t) => {
    const half = (k: number, shade: number) => {
      c.beginPath()
      c.moveTo(x, y)
      c.quadraticCurveTo(mid[0] + nx * wide * k, mid[1] + ny * wide * k, tip[0], tip[1])
      c.quadraticCurveTo(mid[0], mid[1], x, y)
      c.closePath()
      if (t) {
        const g = c.createLinearGradient(x, y, tip[0], tip[1])
        g.addColorStop(0, grey(shade - 0.14)); g.addColorStop(0.35, grey(shade)); g.addColorStop(1, grey(shade + 0.13))
        c.fillStyle = g
        c.strokeStyle = g
      } else c.fillStyle = c.strokeStyle = '#fff'
      c.lineWidth = 1.2
      c.fill()
      c.stroke()
    }
    half(1, tone + vein * 0.5)
    half(-1, tone - vein * 0.5)
  })
}
/** The stalk of something, from the foot of its cell to the head, thinner as it goes. */
function stalk(both: Both, x: number, y0: number, y1: number, w0: number, w1: number, tone: number, way = (_t: number) => 0) {
  both((c, t) => {
    c.beginPath()
    for (let k = 0; k <= 40; k++) c.lineTo(x + way(k / 40) - (w0 + (w1 - w0) * (k / 40)), y0 + (y1 - y0) * (k / 40))
    for (let k = 40; k >= 0; k--) c.lineTo(x + way(k / 40) + (w0 + (w1 - w0) * (k / 40)), y0 + (y1 - y0) * (k / 40))
    c.closePath()
    c.fillStyle = t ? grey(tone) : '#fff'
    c.fill()
  })
}

/** A broad leaf by its outline: half of it as [out, up], 0 to 1, and its ribs. */
function broad(both: Both, x: number, y: number, w: number, h: number, half: (t: number, side: number) => number, ribs: number, cuts: (c: CanvasRenderingContext2D) => void) {
  both((c, t) => {
    c.save()
    c.beginPath()
    c.moveTo(x, y)
    for (let k = 0; k <= 80; k++) c.lineTo(x + half(k / 80, 1) * w, y - (k / 80) * h)
    for (let k = 80; k >= 0; k--) c.lineTo(x - half(k / 80, -1) * w, y - (k / 80) * h)
    c.closePath()
    if (!t) { c.fillStyle = '#fff'; c.fill(); c.globalCompositeOperation = 'destination-out'; cuts(c); c.restore(); return }
    c.clip()
    c.fillStyle = grey(0.47)
    c.fillRect(x - w, y - h, w * 2, h)
    // Each side of a rib, light and dark, and the rib.
    for (let k = 0; k < ribs; k++) for (const s of [-1, 1]) {
      const y0 = y - h * (k / ribs) * 0.94, y1 = y0 - h * (0.75 / ribs + 0.09)
      const g = c.createLinearGradient(0, y0, 0, y0 - (h / ribs) * 1.1)
      g.addColorStop(0, grey(0.6)); g.addColorStop(0.5, grey(0.46)); g.addColorStop(1, grey(0.36))
      c.fillStyle = g
      c.beginPath(); c.moveTo(x, y0); c.quadraticCurveTo(x + s * w * 0.5, y0 - (y0 - y1) * 0.35, x + s * w, y1)
      c.lineTo(x + s * w, y1 - h / ribs); c.quadraticCurveTo(x + s * w * 0.5, y0 - (y0 - y1) * 0.35 - h / ribs, x, y0 - h / ribs); c.closePath(); c.fill()
      c.strokeStyle = grey(0.72); c.lineWidth = 2.4
      c.beginPath(); c.moveTo(x, y0); c.quadraticCurveTo(x + s * w * 0.5, y0 - (y0 - y1) * 0.35, x + s * w, y1); c.stroke()
    }
    c.strokeStyle = grey(0.78); c.lineWidth = 7
    c.beginPath(); c.moveTo(x, y); c.lineTo(x, y - h * 0.98); c.stroke()
    c.restore()
  })
}

function paint(): Uint8Array {
  const make = () => {
    const c = document.createElement('canvas')
    c.width = c.height = SIDE
    return c.getContext('2d', { willReadFrequently: true })!
  }
  const where = make(), what = make()
  what.fillStyle = grey(0.45)
  what.fillRect(0, 0, SIDE, SIDE)
  // Kept in its own cell: a leaf that ran over would be on the next one's edge.
  const cell = (leaf: Leaf, draw: (both: Both, x: number, y: number, w: number, h: number) => void) => {
    const [x, y, w, h] = AT[leaf]
    for (const c of [where, what]) { c.save(); c.beginPath(); c.rect(x + 3, y + 3, w - 6, h - 6); c.clip() }
    draw((f) => { f(where, false); f(what, true) }, x + w / 2, y + h - 4, w / 2 - 6, h - 10)
    for (const c of [where, what]) c.restore()
  }

  cell('palm', (both, x, y, w, h) => {
    const N = 54
    for (let k = 0; k < N; k++) for (const s of [-1, 1]) {
      const t = 0.07 + 0.92 * ((k + (s > 0 ? 0.5 : 0)) / N)
      const span = Math.sin(Math.PI * t ** 0.72) ** 0.6 * w * 1.12 + 14
      blade(both, x, y - t * h, s * (1.02 - 0.55 * t + (lot(k * 3 + s) - 0.5) * 0.1), span * (0.88 + lot(k * 7 + s) * 0.18), 15.5 - 7 * t, -s * (14 + 18 * lot(k + s)), 0.42 + lot(k * 5 + s) * 0.16)
    }
    stalk(both, x, y, y - h * 0.99, 9, 1.5, 0.74)
  })
  cell('fern', (both, x, y, w, h) => {
    const N = 21
    for (let k = 0; k < N; k++) for (const s of [-1, 1]) {
      const t = 0.1 + 0.88 * (k / N)
      const span = (Math.sin(Math.PI * Math.min(t * 1.02, 1) ** 0.62) ** 0.75) * w * 0.98
      const a = s * (1.22 - 0.5 * t), M = Math.max(4, Math.round(span / 15))
      const y0 = y - t * h
      for (let m = 0; m < M; m++) for (const q of [-1, 1]) {
        const u = (m + 0.4) / M
        blade(both, x + Math.sin(a) * span * u, y0 - Math.cos(a) * span * u, a + q * 0.95, (1 - u * 0.72) * 24 * (1.1 - t * 0.55) + 5, 7.5 - t * 2.5, 0, 0.4 + lot(k * 11 + m * 3 + q) * 0.2, 0.08)
      }
      blade(both, x, y0, a, span, 3, 0, 0.68, 0)
    }
    stalk(both, x, y, y - h * 0.97, 5, 1, 0.72)
  })
  cell('monstera', (both, x, y, w, h) => {
    broad(both, x, y - h * 0.1, w * 0.97, h * 0.86, (t) => Math.sin(Math.PI * Math.min(t * 0.93 + 0.1, 1)) ** 0.62 * (t < 0.06 ? 0.55 + t * 7.5 : 1), 7, (c) => {
      // The splits, in from the edge between two ribs, and a few holes by the middle one.
      for (let k = 0; k < 6; k++) for (const s of [-1, 1]) {
        const yy = y - h * 0.1 - h * 0.86 * (0.13 + k * 0.135)
        c.beginPath()
        c.moveTo(x + s * w * (0.3 + lot(k + s) * 0.12), yy - 24)
        c.quadraticCurveTo(x + s * w * 0.68, yy - 34, x + s * w * 1.05, yy - 74)
        c.lineTo(x + s * w * 1.05, yy - 40)
        c.quadraticCurveTo(x + s * w * 0.68, yy - 12, x + s * w * (0.3 + lot(k + s) * 0.12), yy - 24)
        c.fill()
        if (k > 0 && k < 5) { c.beginPath(); c.ellipse(x + s * w * 0.17, yy - 6, 14, 5, s * -0.5, 0, 7); c.fill() }
      }
    })
    stalk(both, x, y, y - h * 0.14, 6, 6, 0.66)
  })
  cell('broad', (both, x, y, w, h) => {
    broad(both, x, y - h * 0.06, w * 0.8, h * 0.93, (t, s) => Math.sin(Math.PI * Math.min(t * 0.97 + 0.03, 1) ** 0.8) ** 0.7 * (0.96 + 0.04 * Math.sin(t * 40 + s)), 17, (c) => {
      // Torn by the wind.
      for (let k = 0; k < 9; k++) {
        const s = k % 2 ? 1 : -1, yy = y - h * (0.16 + k * 0.083)
        c.beginPath()
        c.moveTo(x + s * w * (0.22 + lot(k * 3) * 0.3), yy - 20)
        c.lineTo(x + s * w * 0.95, yy - 74); c.lineTo(x + s * w * 0.95, yy - 58 + lot(k) * 16)
        c.fill()
      }
    })
    stalk(both, x, y, y - h * 0.08, 8, 8, 0.68)
  })
  cell('grass', (both, x, y, w, h) => {
    for (let k = 0; k < 34; k++) {
      const u = (lot(k * 3.3) - 0.5) * 2
      blade(both, x + u * w * 0.42, y + 6, u * 0.3 + (lot(k * 1.7) - 0.5) * 0.35, h * (0.45 + lot(k * 2.9) * 0.5), 15 + lot(k) * 8, (lot(k * 5.1) - 0.5) * 190, 0.32 + lot(k * 7.7) * 0.28)
    }
  })
  cell('vine', (both, x, y, _w, h) => {
    const way = (t: number) => Math.sin(t * 19) * 26 + Math.sin(t * 43 + 1) * 9
    const strands = [[0, 1, 1], [-74, 0.86, 1.35], [82, 0.72, 0.8]] as const
    for (const [off, long, k0] of strands) {
      const go = (t: number) => off + way(t * k0) * (off ? 0.8 : 1)
      stalk(both, x, y, y - h * long, 5, 2, 0.34, go)
      const N = Math.round(52 * long)
      for (let k = 0; k < N; k++) {
        const t = (k + 0.5) / N, s = k % 2 ? 1 : -1
        const lx = x + go(t), ly = y - h * long * t
        const a = Math.PI - s * (0.65 + lot(k * 2.1 + off) * 0.8), r = (30 + lot(k * 3.7 + off) * 26) * (1.05 - t * 0.35)
        // A heart, point down: two lobes and a blade.
        both((c, tone) => {
          const v = 0.36 + lot(k * 5.3 + off) * 0.26
          const cx = lx + Math.sin(a) * r * 0.45, cy = ly - Math.cos(a) * r * 0.45
          c.save(); c.translate(cx, cy); c.rotate(a)
          for (const q of [-1, 1]) {
            c.fillStyle = tone ? grey(v + q * 0.05) : '#fff'
            c.beginPath(); c.moveTo(0, r * 0.3); c.bezierCurveTo(q * r * 0.62, r * 0.75, q * r * 0.95, -r * 0.1, 0, -r); c.closePath(); c.fill()
          }
          if (tone) { c.strokeStyle = grey(v + 0.2); c.lineWidth = 2; c.beginPath(); c.moveTo(0, r * 0.3); c.lineTo(0, -r * 0.8); c.stroke() }
          c.restore()
        })
      }
    }
  })

  const a = where.getImageData(0, 0, SIDE, SIDE).data, b = what.getImageData(0, 0, SIDE, SIDE).data
  const out = new Uint8Array(SIDE * SIDE * 4)
  for (let k = 0; k < out.length; k += 4) { out[k] = out[k + 1] = out[k + 2] = b[k]!; out[k + 3] = a[k + 3]! }
  return out
}

let sheet: THREE.DataTexture | undefined
export function leafSheet(): THREE.DataTexture {
  if (sheet) return sheet
  sheet = HD ? new THREE.DataTexture(paint(), SIDE, SIDE, THREE.RGBAFormat) : new THREE.DataTexture(new Uint8Array(4), 1, 1, THREE.RGBAFormat)
  sheet.magFilter = THREE.LinearFilter
  sheet.minFilter = THREE.LinearMipmapLinearFilter
  sheet.generateMipmaps = true
  sheet.anisotropy = 8
  sheet.needsUpdate = true
  return sheet
}

/** At a place in the sheet: how light the leaf is, 1 its own colour; and whether there is
 *  one, which is a harder edge than the sheet's own near to, and a kinder one far off, where
 *  half a frond would be gone. */
export function leafAt(uv: THREE.Node<'vec2'>, far: THREE.Node<'float'>): { light: THREE.Node<'float'>; there: THREE.Node<'bool'> } {
  const s = texture(leafSheet(), uv) as unknown as THREE.Node<'vec4'>
  return { light: s.r.mul(2.2), there: s.a.greaterThan(mix(float(0.5), float(0.34), smoothstep(8, 60, far))) }
}
