import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three/webgpu'
import { abs, attribute, cameraPosition, clamp, dot, float, mix, normalWorld, normalize, oneMinus, positionWorld, sin, smoothstep, time, vec3 } from 'three/tsl'
import { BREAK, REACH, curl, faceAt, heightAt, lip, waveAt, type Wave } from './barrel'
import { sunDir, tone } from './hour'
import { fractal } from './noise'
import { SHIP } from './Ship'

/**
 * The reef break, drawn (`barrel.ts`): a sheet of water laid over the sea's own where
 * the wave is, and the lip thrown off the top of it. Both are filled in here on the
 * CPU, off the same functions the board rides, a few thousand corners a frame and
 * only while somebody is near enough to see. There is none for a visitor who asked
 * for less motion.
 */

const REDUCED = window.matchMedia('(prefers-reduced-motion: reduce)').matches
const SEEN = 240

const ALONG = 110
/** Ahead of the crest and behind it, close together where it is steep. */
const ACROSS = [-15, -11, -8, -6, -4.4, -3.1, -2.1, -1.3, -0.7, -0.3, 0, 0.18, 0.4, 0.65, 0.9, 1.2, 1.55, 1.95, 2.4, 2.9, 3.5, 4.2, 5, 6, 7.4, 9, 11]
const ROLL = 13

function grid(cols: number) {
  const g = new THREE.BufferGeometry()
  const n = (ALONG + 1) * cols
  const pos = new THREE.BufferAttribute(new Float32Array(n * 3), 3)
  const how = new THREE.BufferAttribute(new Float32Array(n * 3), 3)
  pos.setUsage(THREE.DynamicDrawUsage)
  how.setUsage(THREE.DynamicDrawUsage)
  g.setAttribute('position', pos)
  /** How white, how high for what is there, and how far round the lip. */
  g.setAttribute('how', how)
  const idx: number[] = []
  for (let i = 0; i < ALONG; i++) for (let k = 0; k < cols - 1; k++) {
    const a = i * cols + k, b = a + cols
    idx.push(a, a + 1, b, a + 1, b + 1, b)
  }
  g.setIndex(idx)
  g.computeVertexNormals()
  return g
}

const DEEP = tone([0.01, 0.2, 0.32], [0.02, 0.0484, 0.0957])
const FACE = tone([0.015, 0.31, 0.4], [0.028, 0.07, 0.125])
/** With the light coming through the top of it. */
const GLASS = tone([0.08, 0.68, 0.6], [0.045, 0.2, 0.235])
const WHITE = tone([0.9, 0.96, 0.99], [0.46, 0.39, 0.6])
const GLOW = tone([0.2, 0.42, 0.24], [0.85, 0.24, 0.09])

function water(isLip: boolean) {
  const m = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide, transparent: !isLip })
  const how = attribute<'vec3'>('how', 'vec3')
  const eye = normalize(positionWorld.sub(cameraPosition))
  const step = (e: number, x: THREE.Node<'float'>, w = 0.03) => smoothstep(e - w, e + w, x)
  // Drawn up the face, the way the water is going.
  const up = how.y
  const q = positionWorld.x.mul(BREAK.ax).add(positionWorld.z.mul(BREAK.az))
  const strands = fractal(vec3(q.mul(0.55).add(up.mul(1.4)), up.mul(isLip ? 2.2 : 3.2).sub(time.mul(isLip ? 1.1 : 0.7)), 3.3), 2)
  let col: THREE.Node<'vec3'> = mix(DEEP, FACE, step(0.3, up.add(strands.mul(0.12))))
  col = mix(col, GLASS, step(0.72, up.add(strands.mul(0.16)), 0.05).mul(isLip ? 0.95 : 0.8))
  // Looked at against the sun it lights up.
  const through = clamp(dot(eye, sunDir), 0, 1).pow(1.5)
  col = col.add(GLOW.mul(through).mul(smoothstep(0.35, 1, up)))
  const facet = abs(dot(normalWorld, sunDir))
  col = col.mul(facet.mul(0.35).add(0.82))
  col = mix(col, WHITE, oneMinus(smoothstep(0.012, 0.035, abs(strands.sub(0.08)))).mul(0.34))
  // The white of it, torn.
  const torn = fractal(vec3(positionWorld.x.mul(1.1), positionWorld.y.mul(1.4).sub(time.mul(1.6)), positionWorld.z.mul(1.1)), 2)
  const foam = step(0.5, how.x.add(torn.mul(0.75).mul(oneMinus(how.x).mul(0.85).add(0.15))), 0.05)
  col = mix(col, mix(WHITE.mul(0.72), WHITE, step(0.05, torn.add(sin(positionWorld.y.mul(3)).mul(0.1)), 0.05)), foam)
  m.colorNode = col
  if (!isLip) m.opacityNode = smoothstep(0.05, 0.34, positionWorld.y).max(float(0))
  return m
}

const _lip = { s: 0, y: 0 }
const _w: Wave = { on: 0, p: 0, b: 0, broken: 0 }
const ease = THREE.MathUtils.smoothstep

export function Break() {
  const all = useRef<THREE.Group>(null)
  const made = useMemo(() => REDUCED ? null : ({ face: grid(ACROSS.length), lip: grid(ROLL), sea: water(false), roll: water(true) }), [])
  useFrame(({ clock }) => {
    const g = all.current
    if (!g || !made) return
    const w = waveAt(clock.elapsedTime, _w)
    g.visible = w.on > 0.02 && Math.hypot(SHIP.pos.x - BREAK.x, SHIP.pos.z - BREAK.z) < SEEN
    if (!g.visible) return
    const put = (a: Float32Array, i: number, l: number, s: number, y: number) => {
      a[i * 3] = BREAK.x + BREAK.ax * l + BREAK.dx * (w.p + s)
      a[i * 3 + 1] = y
      a[i * 3 + 2] = BREAK.z + BREAK.az * l + BREAK.dz * (w.p + s)
    }
    const fp = made.face.attributes.position as THREE.BufferAttribute, fh = made.face.attributes.how as THREE.BufferAttribute
    const lp = made.lip.attributes.position as THREE.BufferAttribute, lh = made.lip.attributes.how as THREE.BufferAttribute
    const P = fp.array as Float32Array, H = fh.array as Float32Array, Q = lp.array as Float32Array, K = lh.array as Float32Array
    for (let i = 0; i <= ALONG; i++) {
      const l = -REACH + (i / ALONG) * REACH * 2
      const u = l - w.b
      const h = heightAt(w, l)
      const c = curl(w, l)
      // Behind the tube it is all coming down; and where the lip lands it goes up white.
      const gone = w.broken * ease(-u, 9.5, 13)
      const land = ease(c, 0.8, 1)
      ACROSS.forEach((s, k) => {
        const n = i * ACROSS.length + k
        const y = faceAt(w, l, s)
        const boil = gone * h * (0.16 + 0.12 * Math.sin(l * 2.3 + clock.elapsedTime * 7 + s)) * Math.exp(-(((s - 1.2) / 2.6) ** 2))
        const splash = land * Math.exp(-(((s - 3.5) / 0.75) ** 2)) * (0.55 + 0.25 * Math.sin(l * 3.1 - clock.elapsedTime * 9))
        put(P, n, l, s, y + boil + splash)
        const back = s < 0 ? Math.exp(s / 5) : Math.exp(-Math.max(s - 3.6, 0) / 2.2)
        H[n * 3] = Math.min(1, Math.max(gone * back * Math.min(1, 9 / Math.max(-u - 8, 1)), land * Math.exp(-(((s - 3.6) / 0.95) ** 2)) * 1.1, land * ease(-Math.abs(s + 0.2), -0.7, -0.1) * 0.35))
        H[n * 3 + 1] = h > 0.02 ? (y / h) * Math.min(h / 2.6, 1) : 0
        H[n * 3 + 2] = 0
      })
      for (let k = 0; k < ROLL; k++) {
        const n = i * ROLL + k
        const v = (k / (ROLL - 1)) * c
        lip(v, h, _lip)
        const ragged = k === ROLL - 1 ? Math.sin(l * 4.7 + clock.elapsedTime * 3) * 0.1 * c : 0
        put(Q, n, l, _lip.s + ragged, Math.max(_lip.y - 0.015, 0))
        // Its edge is spray, and so is all of it once it is falling to bits.
        K[n * 3] = Math.min(1, ease(k / (ROLL - 1), 0.72, 1) * 0.85 * ease(c, 0.1, 0.5) + gone)
        K[n * 3 + 1] = 1 - v * 0.55
        K[n * 3 + 2] = v
      }
    }
    fp.needsUpdate = fh.needsUpdate = lp.needsUpdate = lh.needsUpdate = true
    made.face.computeVertexNormals()
    made.lip.computeVertexNormals()
  })
  if (!made) return null
  return (
    <group ref={all} visible={false} userData={{ soon: true }}>
      <mesh geometry={made.face} material={made.sea} frustumCulled={false} renderOrder={2.5} />
      <mesh geometry={made.lip} material={made.roll} frustumCulled={false} />
    </group>
  )
}
