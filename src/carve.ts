import { fallFoot } from './falls.ts'
import { type Isle, RIM_MAX, isleHeight, isleShore } from './isles.ts'

/**
 * What high definition is carved and moved by, worked out once, in a worker
 * (`carve.worker.ts`): four tiles of relief — rock, wood, bark, moss — and a map an isle of
 * which way the water goes round it. Plain arithmetic and no three, so `carve.check.ts` can
 * hold it to repeating without a seam and to the water never running up a beach.
 *
 * A tile is four bytes a texel: how high, how steep each way (`STEEP` a tile at either end of
 * the byte), and how much of a crack or a dark streak it is. The slopes are kept and not read
 * off the heights in the shader, or a surface seen from three sides would be nine reads
 * rather than three.
 */

export const TILE = 512
export const STEEP = 32
export type Tiles = { rock: Uint8Array; wood: Uint8Array; bark: Uint8Array; moss: Uint8Array }

const mix = (a: number, b: number, t: number) => a + (b - a) * t
const ease = (a: number, b: number, v: number) => { const t = Math.min(Math.max((v - a) / (b - a), 0), 1); return t * t * (3 - 2 * t) }
const lot = (x: number, y: number, s: number) => {
  let h = Math.imul(x + 1, 374761393) ^ Math.imul(y + 1, 668265263) ^ Math.imul(s + 1, 1442695041)
  h = Math.imul(h ^ (h >>> 13), 1274126177)
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296
}
const wrap = (i: number, n: number) => ((i % n) + n) % n

/** Value noise that repeats every `nx` by `ny` cells, 0 to 1. `u, v` are of the tile. */
function noise(u: number, v: number, nx: number, ny: number, s: number): number {
  const x = u * nx, y = v * ny
  const i = Math.floor(x), j = Math.floor(y)
  const fx = x - i, fy = y - j
  const a = fx * fx * (3 - 2 * fx), b = fy * fy * (3 - 2 * fy)
  const i0 = wrap(i, nx), i1 = wrap(i + 1, nx), j0 = wrap(j, ny), j1 = wrap(j + 1, ny)
  return mix(mix(lot(i0, j0, s), lot(i1, j0, s), a), mix(lot(i0, j1, s), lot(i1, j1, s), a), b)
}
function layers(u: number, v: number, n: number, s: number, much = 4): number {
  let sum = 0, amp = 0.5
  for (let k = 0; k < much; k++) { sum += amp * noise(u, v, n << k, n << k, s + k); amp *= 0.5 }
  return sum / (1 - 0.5 ** much)
}
/** The nearest of a scatter of points and the next, in cells: the lines where they are as
 *  near as each other are what rock breaks along. */
const _f = { near: 0, next: 0, who: 0 }
function cells(u: number, v: number, nx: number, ny: number, s: number): typeof _f {
  const x = u * nx, y = v * ny
  const i = Math.floor(x), j = Math.floor(y)
  _f.near = _f.next = 9
  for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) {
    const p = wrap(i + a, nx), q = wrap(j + b, ny)
    const d = Math.hypot(i + a + lot(p, q, s) - x, j + b + lot(p, q, s + 7) - y)
    if (d < _f.near) { _f.next = _f.near; _f.near = d; _f.who = lot(p, q, s + 13) } else if (d < _f.next) _f.next = d
  }
  return _f
}

/** Heights, and how dark, to a tile with its slopes. */
function tile(n: number, at: (u: number, v: number, out: [number, number]) => void): Uint8Array {
  const h = new Float32Array(n * n)
  const out = new Uint8Array(n * n * 4)
  const p: [number, number] = [0, 0]
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    at((x + 0.5) / n, (y + 0.5) / n, p)
    h[y * n + x] = Math.min(Math.max(p[0], 0), 1)
    out[(y * n + x) * 4 + 3] = Math.min(Math.max(p[1], 0), 1) * 255
  }
  const slope = (d: number) => Math.round((Math.min(Math.max((d * n) / 2 / STEEP, -1), 1) * 0.5 + 0.5) * 254)
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const k = (y * n + x) * 4
    out[k] = Math.round(h[y * n + x]! * 255)
    out[k + 1] = slope(h[y * n + ((x + 1) % n)]! - h[y * n + ((x + n - 1) % n)]!)
    out[k + 2] = slope(h[((y + 1) % n) * n + x]! - h[((y + n - 1) % n) * n + x]!)
  }
  return out
}

/** Rock that has cracked twice: into blocks, each standing a little in or out, and the blocks
 *  into pieces; with its beds showing across all of it. */
export const bakeRock = (n = TILE) => tile(n, (u, v, out) => {
  const wu = u + (layers(u, v, 3, 11) - 0.5) * 0.2, wv = v + (layers(u, v, 3, 23) - 0.5) * 0.17
  const big = cells(wu, wv, 4, 3, 31)
  const split = ease(0.05 + 0.2 * noise(u, v, 3, 3, 29), 0.0, big.next - big.near), block = big.who
  const small = cells(wu, wv, 12, 9, 47)
  const chip = ease(0.13, 0.0, small.next - small.near) * ease(0.35, 0.6, layers(u, v, 5, 61, 2)), piece = small.who
  const bed = wv * 9 + layers(u, v, 3, 71, 3) * 1.6
  const beds = Math.abs(bed - Math.floor(bed) - 0.5) * 2
  out[0] = 0.62 + (block - 0.5) * 0.3 + (piece - 0.5) * 0.12 + (beds - 0.5) * 0.09 + (layers(u, v, 24, 83, 3) - 0.5) * 0.18 - split * 0.55 - chip * 0.24
  out[1] = Math.max(split, chip * 0.75)
})

/** A plank: grain along `u`, bent round a knot here and there. */
export const bakeWood = (n = TILE) => tile(n, (u, v, out) => {
  const k = cells(u, v, 2, 3, 91)
  const knot = ease(0.3, 0.02, k.near) * (k.who > 0.45 ? 1 : 0)
  const at = v + (noise(u, v, 3, 4, 97) - 0.5) * 0.07 + knot * 0.05
  const lines = noise(u, at, 3, 34, 101) * 0.6 + noise(u, at, 6, 90, 103) * 0.4
  const pore = ease(0.72, 0.86, noise(u, at, 9, 120, 107))
  out[0] = 0.72 - lines * 0.34 - pore * 0.3 - knot * 0.22
  out[1] = Math.min(lines * lines * 0.75 + pore * 0.45 + knot * 0.6, 1)
})

/** A palm's trunk: `u` round it, `v` up it. The ring each leaf left, and the bark between
 *  them split up and down. */
export const bakeBark = (n = TILE) => tile(n, (u, v, out) => {
  const y = v * 6 + (noise(u, v, 7, 6, 113) - 0.5) * 0.34
  const f = y - Math.floor(y)
  const ring = ease(0.16, 0.0, f) + ease(0.93, 1, f)
  const c = cells(u + (noise(u, v, 6, 9, 119) - 0.5) * 0.05, v, 17, 5, 127)
  const split = ease(0.2, 0.02, c.next - c.near) * ease(0.28, 0.5, noise(u, v, 8, 8, 131))
  out[0] = 0.5 + f * 0.36 - ring * 0.34 - split * 0.42 + (noise(u, v, 60, 14, 137) - 0.5) * 0.2
  out[1] = Math.min(ring * 0.65 + split, 1)
})

/** Moss, and grass from above: cushions of it, big and small, and threads. */
export const bakeMoss = (n = TILE) => tile(n, (u, v, out) => {
  const a = cells(u + (noise(u, v, 9, 9, 139) - 0.5) * 0.09, v + (noise(u, v, 8, 8, 141) - 0.5) * 0.09, 9, 9, 149)
  const big = ease(0.75, 0.05, a.near), tone = a.who
  const b = cells(u, v, 34, 34, 151)
  out[0] = (big * 0.5 + ease(0.7, 0.1, b.near) * 0.2) * (0.35 + 0.65 * layers(u, v, 6, 159, 3)) + layers(u, v, 30, 157, 3) * 0.42
  out[1] = Math.min(Math.max(mix(tone, b.who, 0.4) * 0.6 + layers(u, v, 5, 163, 3) * 0.7 - 0.15, 0), 1)
})

export const bakeTiles = (): Tiles => ({ rock: bakeRock(), wood: bakeWood(), bark: bakeBark(), moss: bakeMoss() })

/* ------------------------------------------------------------- the water */

export const FLOW = 256
/** Half the side of the square a flow map covers, metres. */
export const flowHalf = (i: Isle) => i.radius * RIM_MAX * 1.42

/**
 * Which way the water goes round an isle: with the shore, in on the outside of it, and out
 * from under the fall and through the lagoon's mouth. Red and green are the way, blue how
 * broken the water is, alpha how near the edge of it.
 */
export function bakeFlow(isle: Isle, n = FLOW): Uint8Array {
  const half = flowHalf(isle)
  const out = new Uint8Array(n * n * 4)
  const foot = isle.lagoon ? fallFoot(0.5) : null
  const e = 0.7
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const dx = ((x + 0.5) / n * 2 - 1) * half, dz = ((y + 0.5) / n * 2 - 1) * half
    const wx = isle.pos[0] + dx, wz = isle.pos[1] + dz
    const h = isleHeight(isle, wx, wz)
    // The land is uphill, and where the bottom is flat, still that way.
    const r = Math.hypot(dx, dz) || 1
    const gx = -dx / r * 0.04 + (isleHeight(isle, wx + e, wz) - isleHeight(isle, wx - e, wz)) / (2 * e)
    const gz = -dz / r * 0.04 + (isleHeight(isle, wx, wz + e) - isleHeight(isle, wx, wz - e)) / (2 * e)
    const g = Math.hypot(gx, gz) || 1
    const near = ease(-3.2, 0.1, h)
    // Along the shore, and on the open side in toward it.
    const outside = ease(0.8, 1.02, r / isleShore(isle, Math.atan2(dz, dx)))
    let fx = (-gz / g) * mix(0.28, 0.75, near) + (gx / g) * 0.34 * outside
    let fz = (gx / g) * mix(0.28, 0.75, near) + (gz / g) * 0.34 * outside
    let white = ease(-0.95, -0.05, h)
    if (foot && isle.lagoon) {
      // Away from where it lands, and then with the bay, out by the mouth of it.
      const ax = wx - foot.x, az = wz - foot.z
      const d = Math.hypot(ax, az) || 1
      const push = ease(13, 1, d), way = ease(26, 9, d)
      const bx = Math.cos(isle.lagoon.bearing), bz = Math.sin(isle.lagoon.bearing)
      fx = mix(mix(fx, bx * 0.5, way * 0.75), ax / d, push)
      fz = mix(mix(fz, bz * 0.5, way * 0.75), az / d, push)
      white = Math.max(white, ease(6.5, 1.5, d) * 0.95)
    }
    // Never up the beach: what is left of it at the edge goes along it.
    const up = (fx * gx + fz * gz) / g
    const stop = ease(-0.5, 0, h)
    if (up > 0) { fx -= (gx / g) * up * stop; fz -= (gz / g) * up * stop }
    const l = Math.hypot(fx, fz)
    if (l > 1) { fx /= l; fz /= l }
    const k = (y * n + x) * 4
    out[k] = Math.round((fx * 0.5 + 0.5) * 254)
    out[k + 1] = Math.round((fz * 0.5 + 0.5) * 254)
    out[k + 2] = white * 255
    out[k + 3] = near * 255
  }
  return out
}
