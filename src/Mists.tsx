import { useMemo } from 'react'
import * as THREE from 'three/webgpu'
import { cameraPosition, clamp, cos, float, fract, instancedBufferAttribute, max, min, mix, oneMinus, positionWorld, sin, smoothstep, time, uv, vec2, vec3 } from 'three/tsl'
import { AXIS, FALL_BEARING, fallAt, fallFoot } from './falls'
import { LIGHTS } from './cast'
import { MISTY, level, tone } from './hour'
import { ISLES } from './isles'
import { rng } from './Isle'
import { fractal } from './noise'
import { SMALL } from './Thicket'
import { thicket } from './undergrowth'

/**
 * High definition's particles: the spray off the waterfall and the rocks, the mist that hangs
 * under the one and in the trees, and a halo round every lamp. Where each is is worked out in
 * the vertex stage from the time and its own four numbers, and nothing is kept between frames,
 * so unlike the spray under the craft (`Particles.tsx`) it is on both backends.
 *
 * Not mounted for a visitor who asked for less motion, but for the halos, which have none.
 */

const REDUCED = window.matchMedia('(prefers-reduced-motion: reduce)').matches
type Float = THREE.Node<'float'>
type Vec3 = THREE.Node<'vec3'>
type Vec4 = THREE.Node<'vec4'>

const VAPOUR = tone([0.86, 0.9, 0.92], [0.62, 0.42, 0.5], [0.07, 0.12, 0.2])
const DROP = tone([1.05, 1.08, 1.08], [0.9, 0.62, 0.6], [0.16, 0.3, 0.4])

function cloud(numbers: number[][], build: (a: Vec4, b: Vec4) => { at: Vec3; size: Float; fade: Float; colour: Vec3; soft: boolean }): THREE.Sprite {
  const n = numbers.length
  const a = new Float32Array(n * 4), b = new Float32Array(n * 4)
  numbers.forEach((v, k) => { a.set(v.slice(0, 4), k * 4); b.set(v.slice(4, 8), k * 4) })
  const m = new THREE.SpriteNodeMaterial({ transparent: true, depthWrite: false })
  const { at, size, fade, colour, soft } = build(
    instancedBufferAttribute(new THREE.InstancedBufferAttribute(a, 4)) as unknown as Vec4,
    instancedBufferAttribute(new THREE.InstancedBufferAttribute(b, 4)) as unknown as Vec4)
  m.positionNode = at
  m.scaleNode = vec2(size)
  m.colorNode = colour
  const r = uv().sub(0.5).length()
  // Thin where he is in it, or it is a sheet across the screen.
  const near = smoothstep(1.2, 5, positionWorld.distance(cameraPosition))
  m.opacityNode = soft
    ? smoothstep(0.5, 0.08, r).mul(fractal(vec3(uv().mul(2.1), float(0)).add(at.mul(0.35)), 2).mul(1.1).add(0.62).clamp(0, 1)).mul(fade).mul(near)
    : smoothstep(0.5, 0.3, r).mul(fade)
  const s = new THREE.Sprite(m)
  s.count = n
  s.layers.set(SMALL)
  s.frustumCulled = false
  s.renderOrder = soft ? 6 : 5
  return s
}

function make(): THREE.Sprite[] {
  const rand = rng(77)
  const out: THREE.Sprite[] = []
  if (!REDUCED) {
    // Thrown up where the fall lands, out from the rock, and drops coming off its edges.
    const drops: number[][] = []
    for (let k = 0; k < 1100; k++) {
      const v = 0.04 + rand() * 0.92, f = fallFoot(v)
      drops.push([f.x, f.z, f.phi + (rand() - 0.5) * 2, rand(), 0.6 + rand() * 1.9, 1.4 + rand() * 3.2, 0.018 + rand() * 0.045, 0.7 + rand() * 0.6])
    }
    out.push(cloud(drops, (a, b) => {
      const age = fract(time.mul(b.w).mul(0.9).add(a.w)).mul(1.15) as unknown as Float
      const y = max(b.y.mul(age).sub(age.mul(age).mul(4.4)), 0).add(0.12)
      return {
        at: vec3(a.x.add(cos(a.z).mul(b.x).mul(age)), y, a.y.add(sin(a.z).mul(b.x).mul(age))) as unknown as Vec3,
        size: b.z as unknown as Float, fade: smoothstep(0, 0.12, age).mul(smoothstep(1.1, 0.5, age)).mul(0.85) as unknown as Float, colour: DROP, soft: false,
      }
    }))
    // And falling beside the sheet, the whole way.
    const beside: number[][] = []
    for (let k = 0; k < 420; k++) {
      const v = rand() < 0.5 ? rand() * 0.14 : 1 - rand() * 0.14
      const t = fallAt(v, 0), f = fallAt(v, 1)
      beside.push([t.x, t.y, t.z, rand(), f.x + (rand() - 0.5) * 0.9, f.z + (rand() - 0.5) * 0.9, 0.02 + rand() * 0.045, 0.45 + rand() * 0.2])
    }
    out.push(cloud(beside, (a, b) => {
      const u = fract(time.mul(b.w).add(a.w)) as unknown as Float
      const go = u.sqrt()
      return {
        at: vec3(mix(a.x, b.x, go), mix(a.y, float(0.2), u.mul(u).mul(0.7).add(u.mul(0.3))), mix(a.z, b.y, go)) as unknown as Vec3,
        size: b.z as unknown as Float, fade: smoothstep(0, 0.08, u).mul(smoothstep(1, 0.9, u)).mul(0.7) as unknown as Float, colour: DROP, soft: false,
      }
    }))
    // The mist off it, rolling out over the bay and up the face.
    const roll: number[][] = []
    for (let k = 0; k < 80; k++) {
      const f = fallFoot(0.05 + rand() * 0.9)
      roll.push([f.x, f.z, FALL_BEARING + (rand() - 0.5) * 1.9, rand(), 1.6 + rand() * 6, 0.6 + rand() * 4.2, 1.6 + rand() * 2.2, 0.05 + rand() * 0.05])
    }
    out.push(cloud(roll, (a, b) => {
      const u = fract(time.mul(b.w).add(a.w)) as unknown as Float
      const go = u.mul(b.x)
      return {
        at: vec3(a.x.add(cos(a.z).mul(go)), u.sqrt().mul(b.y).add(0.35), a.y.add(sin(a.z).mul(go))) as unknown as Vec3,
        size: b.z.mul(u.mul(1.3).add(0.5)) as unknown as Float, fade: smoothstep(0, 0.12, u).mul(oneMinus(u).pow(1.3)).mul(0.2) as unknown as Float, colour: VAPOUR, soft: true,
      }
    }))

    // The sea on the rocks: every so often one of them has it, and then it hangs and drops.
    const surf: number[][] = []
    for (const isle of ISLES) for (const w of thicket(isle).wet) {
      const from = Math.atan2(w.z - isle.pos[1], w.x - isle.pos[0]), beat = rand()
      for (let k = 0; k < 46; k++) {
        const a = from + (rand() - 0.5) * 2.6
        surf.push([w.x + Math.cos(a) * w.r * 1.05, w.z + Math.sin(a) * w.r * 1.05, a, beat + rand() * 0.05, (rand() - 0.35) * 1.3, 2 + rand() * 3.4, 0.03 + rand() * 0.1, 0.13])
      }
    }
    out.push(cloud(surf, (a, b) => {
      const age = fract(time.mul(b.w).add(a.w)).div(b.w) as unknown as Float // seconds since it hit
      const y = max(b.y.mul(age).sub(age.mul(age).mul(3.6)), 0)
      return {
        at: vec3(a.x.add(cos(a.z).mul(b.x).mul(min(age, 1.6))), y, a.y.add(sin(a.z).mul(b.x).mul(min(age, 1.6)))) as unknown as Vec3,
        size: b.z.mul(age.mul(0.9).add(0.7)) as unknown as Float, fade: smoothstep(0, 0.06, age).mul(smoothstep(1.7, 0.4, age)).mul(0.8) as unknown as Float, colour: DROP, soft: false,
      }
    }))

    // What hangs in the trees and round the crag, hardly moving; more of it in the mist.
    const hang: number[][] = []
    for (const isle of ISLES) for (let k = 0; k < 46; k++) {
      const high = isle.spire && k < 18
      const a = rand() * 6.283, r = high ? 7 + rand() * 6 : isle.radius * (0.35 + rand() * 0.6)
      const cx = high ? AXIS.x : isle.pos[0], cz = high ? AXIS.z : isle.pos[1]
      hang.push([cx + Math.cos(a) * r, high ? 9 + rand() * 8 : 1.6 + rand() * 4, cz + Math.sin(a) * r, rand() * 6.28, 3 + rand() * 4, 0.02 + rand() * 0.03, 1 + rand() * 2, 0.05 + rand() * 0.06])
    }
    const more = MISTY.mul(1.5).add(level(0.55, 1, 0.9))
    out.push(cloud(hang, (a, b) => {
      const s = sin(time.mul(b.y).mul(2).add(a.w)), c = cos(time.mul(b.y).mul(1.7).add(a.w.mul(2)))
      return {
        at: vec3(a.x.add(s.mul(b.z).mul(1.6)), a.y.add(c.mul(0.4)), a.z.add(c.mul(b.z))) as unknown as Vec3,
        size: b.x as unknown as Float, fade: b.w.mul(more).mul(s.mul(0.3).add(0.8)) as unknown as Float, colour: VAPOUR, soft: true,
      }
    }))
  }

  // A lamp lights the damp round it.
  const late = level(0, 0.75, 1)
  const halos = cloud(LIGHTS.map((l) => [l.x, l.y, l.z, Math.min(0.9 + l.r * 0.5, 4.2) * Math.sqrt(l.s), 0, 0, 0, 0]), (a) => ({
    at: a.xyz as unknown as Vec3, size: a.w as unknown as Float, fade: float(1), colour: vec3(0, 0, 0) as unknown as Vec3, soft: false,
  }))
  const m = halos.material as unknown as THREE.SpriteNodeMaterial
  m.blending = THREE.AdditiveBlending
  m.fog = false
  const r = uv().sub(0.5).length().mul(2)
  m.colorNode = vec3(1, 0.5, 0.18).mul(oneMinus(clamp(r, 0, 1)).pow(2.6)).mul(late).mul(MISTY.mul(0.6).add(0.34))
  m.opacityNode = float(1)
  out.push(halos)
  return out
}

export function Mists() {
  const all = useMemo(make, [])
  return <>{all.map((s, k) => <primitive key={k} object={s} />)}</>
}
