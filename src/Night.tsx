import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three/webgpu'
import { abs, attribute, dot, float, floor, fract, max, mix, oneMinus, positionWorld, sin, smoothstep, step, time, uniform, uniformArray, uv, varying, vec2, vec3, cameraPosition } from 'three/tsl'
import { night } from './hour'
import { swell } from './Scenery'
import { SHIP } from './Ship'
import { FIGURES, PLAIN } from './stars'
import { glow } from './straight'
import { MIST } from './weather'
import { LANDMARKS, SEEN, overWater } from './world'

/**
 * What there is at night that there is not at dusk, besides the moon (`Scenery.tsx`):
 * a constellation over each island (`stars.ts`), and the light the plankton makes in
 * the water behind whatever goes through it. Nothing of either is drawn before then.
 */

const REDUCED = window.matchMedia('(prefers-reduced-motion: reduce)').matches
const T = time.mul(REDUCED ? 0 : 1)

/** How far off they hang, how big a unit of one is there, and how high the middle: in
 *  the strip of sky the frame has, which ends ten degrees up. */
const SKY = 330
const UNIT = 10
const UP = 40

function Constellations() {
  const mesh = useRef<THREE.Mesh>(null)
  const made = useMemo(() => {
    const corner: number[] = [], who: number[] = [], kind: number[] = [], uvs: number[] = [], idx: number[] = []
    const quad = (i: number, k: number, at: [number, number][]) => {
      const n = who.length
      at.forEach(([x, y], c) => {
        corner.push(x, y, 0)
        who.push(i)
        kind.push(k)
        uvs.push(c === 1 || c === 2 ? 1 : 0, c > 1 ? 1 : 0)
      })
      idx.push(n, n + 1, n + 2, n, n + 2, n + 3)
    }
    LANDMARKS.forEach((l, i) => {
      const f = FIGURES[l.landmark] ?? PLAIN
      for (const [x, y, b] of f.stars) {
        const r = 0.1 + b * 0.1
        quad(i, b, [[x - r, y - r], [x + r, y - r], [x + r, y + r], [x - r, y + r]])
      }
      for (const [a, b] of f.lines) {
        const [ax, ay] = f.stars[a]!, [bx, by] = f.stars[b]!
        const d = Math.hypot(bx - ax, by - ay), ux = (bx - ax) / d, uy = (by - ay) / d
        // Short of the star at each end, as they are drawn on a chart.
        const g = Math.min(0.13, d * 0.25), w = 0.016
        quad(i, 0, [[ax + ux * g + uy * w, ay + uy * g - ux * w], [bx - ux * g + uy * w, by - uy * g - ux * w], [bx - ux * g - uy * w, by - uy * g + ux * w], [ax + ux * g - uy * w, ay + uy * g + ux * w]])
      }
    })
    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(corner, 3))
    geometry.setAttribute('who', new THREE.Float32BufferAttribute(who, 1))
    geometry.setAttribute('kind', new THREE.Float32BufferAttribute(kind, 1))
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2))
    geometry.setIndex(idx)
    // Which way each island is, on the flat; how much of it shows; and whether it is
    // joined up.
    const at = LANDMARKS.map(() => new THREE.Vector4())
    const all = uniformArray(at)
    const i = attribute<'float'>('who', 'float')
    const mine = all.element(i.add(0.5).toInt()) as unknown as THREE.Node<'vec4'>
    const p = attribute<'vec3'>('position', 'vec3')
    const right = vec3(mine.y.negate(), 0, mine.x)
    const material = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false })
    material.positionNode = cameraPosition.mul(vec3(1, 0, 1)).add(vec3(mine.x, 0, mine.y).mul(SKY)).add(right.mul(p.x.mul(UNIT))).add(vec3(0, p.y.mul(UNIT).add(UP), 0))
    const k = varying(attribute<'float'>('kind', 'float')) as unknown as THREE.Node<'float'>
    const shown = varying(mine.z) as unknown as THREE.Node<'float'>
    const joined = varying(mine.w) as unknown as THREE.Node<'float'>
    const own = varying(i) as unknown as THREE.Node<'float'>
    const r = uv().sub(0.5).length().mul(2)
    // One that is still to be found is brighter, and beats.
    const beat = sin(T.mul(1.5).add(own.mul(1.9))).mul(0.22).add(1.05)
    const star = smoothstep(0.42, 0.3, r).mul(1.5).add(oneMinus(smoothstep(0, 1, r)).pow(2.4).mul(0.75))
      .mul(k.mul(0.6).add(0.4)).mul(mix(beat, float(0.72), joined))
    const line = joined.mul(0.3)
    material.colorNode = mix(vec3(0.75, 0.88, 1.05), vec3(1.05, 0.86, 0.5), joined).mul(mix(line, star, step(0.01, k))).mul(shown)
    glow(material)
    return { geometry, material, at }
  }, [])
  useFrame(({ camera }) => {
    const m = mesh.current
    if (!m) return
    const late = night() * (1 - MIST.here)
    m.visible = late > 0.02
    if (!m.visible) return
    LANDMARKS.forEach((l, i) => {
      const dx = l.pos[0] - camera.position.x, dz = l.pos[2] - camera.position.z
      const d = Math.hypot(dx, dz) || 1
      // Gone as he gets there: it has done what it is for.
      const near = THREE.MathUtils.smoothstep(d, l.radius * 2.4 + 6, l.radius * 2.4 + 30)
      const v = made.at[i]!
      v.set(dx / d, dz / d, late * near, THREE.MathUtils.lerp(v.w, SEEN.has(l.slug) ? 1 : 0, 0.03))
    })
  })
  return <mesh ref={mesh} geometry={made.geometry} material={made.material} frustumCulled={false} renderOrder={2.5} visible={false} userData={{ soon: true }} />
}

/** His wake: where he has been in the last `STAYS` seconds, a ribbon of it on the water. */
const PAST = 44
const STAYS = 3.4
const APART = 0.55

function Plankton() {
  const mesh = useRef<THREE.Mesh>(null)
  const trail = useRef<{ x: number; z: number; t: number; k: number; dx: number; dz: number }[]>([])
  const { geometry, material, uLate } = useMemo(() => {
    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(PAST * 9), 3).setUsage(THREE.DynamicDrawUsage))
    // Across it, and how much is left.
    const lay = new Float32Array(PAST * 6)
    for (let i = 0; i < PAST; i++) for (let c = 0; c < 3; c++) lay[(i * 3 + c) * 2] = c - 1
    geometry.setAttribute('lay', new THREE.BufferAttribute(lay, 2).setUsage(THREE.DynamicDrawUsage))
    const idx: number[] = []
    for (let i = 0; i < PAST - 1; i++) for (let c = 0; c < 2; c++) {
      const a = i * 3 + c
      idx.push(a, a + 3, a + 1, a + 1, a + 3, a + 4)
    }
    geometry.setIndex(idx)
    const uLate = uniform(0)
    const material = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3, fog: false })
    const l = attribute<'vec2'>('lay', 'vec2')
    const across = abs(l.x), left = l.y
    const p = positionWorld.xz
    // Specks in cells, each lit for its own moment, and the water between them faintly.
    const speck = (n: number, o: number) => {
      const c = p.mul(n).add(o)
      const id = floor(c)
      const lot = fract(sin(dot(id, vec2(12.99, 78.23))).mul(43758.55))
      const d = fract(c).sub(vec2(lot.mul(0.5).add(0.25), fract(lot.mul(7.7)).mul(0.5).add(0.25))).length()
      return oneMinus(smoothstep(0.08, 0.26, d)).mul(step(oneMinus(left).mul(0.9), lot)).mul(sin(T.mul(5).add(lot.mul(40))).mul(0.35).add(0.65))
    }
    const edge = oneMinus(smoothstep(0.35, 1, across))
    const shine = left.mul(left).mul(edge).mul(0.36).add(max(speck(4.1, 0), speck(7.3, 5.1).mul(0.8)).mul(edge.sqrt()).mul(1.25))
    const colour = vec3(0.05, 0.75, 0.85).mul(shine).mul(uLate)
    material.colorNode = colour
    ;(material as unknown as { emissiveNode: THREE.Node }).emissiveNode = colour.mul(0.22)
    glow(material)
    return { geometry, material, uLate }
  }, [])
  useFrame((state) => {
    const m = mesh.current
    if (!m) return
    uLate.value = night()
    const on = uLate.value > 0.02 && !SHIP.inside && !SHIP.tube && !REDUCED
    const now = state.clock.elapsedTime
    const all = trail.current
    if (!on) { m.visible = false; all.length = 0; return }
    const { x, y, z } = SHIP.pos
    const pace = Math.hypot(SHIP.vel.x, SHIP.vel.z)
    const last = all[0]
    if (last && Math.hypot(x - last.x, z - last.z) > 12) all.length = 0
    if (!last || Math.hypot(x - last.x, z - last.z) > APART) {
      const wet = overWater(x, z) && y - SHIP.sea < 2.2 && !SHIP.walking
      all.unshift({ x, z, t: now, k: wet ? Math.min(pace / 5, 1) : 0, dx: SHIP.vel.x / (pace || 1), dz: SHIP.vel.z / (pace || 1) })
      if (all.length > PAST) all.pop()
    }
    m.visible = all.length > 1
    if (!m.visible) return
    const pos = geometry.attributes.position as THREE.BufferAttribute
    const lay = geometry.attributes.lay as THREE.BufferAttribute
    for (let i = 0; i < PAST; i++) {
      const q = all[Math.min(i, all.length - 1)]!
      const age = (now - q.t) / STAYS
      const left = i < all.length ? Math.max(1 - age, 0) * q.k : 0
      // Wider as it gets older, as a wake is.
      const wide = 0.45 + Math.min(age, 1) * 1.5
      const sea = swell(q.x, q.z, now)
      const h = sea.y - sea.cy + 0.03
      for (let c = 0; c < 3; c++) {
        const u = (c - 1) * wide
        // The ends of it lie on the slope, or a roller would come through them.
        pos.setXYZ(i * 3 + c, q.x + q.dz * u, h + (sea.rx * q.dz - sea.rz * q.dx) * u, q.z - q.dx * u)
        lay.setY(i * 3 + c, left)
      }
    }
    pos.needsUpdate = lay.needsUpdate = true
  })
  return <mesh ref={mesh} geometry={geometry} material={material} frustumCulled={false} renderOrder={2} visible={false} userData={{ soon: true }} />
}

export function Night() {
  return <><Constellations /><Plankton /></>
}
