import { useMemo } from 'react'
import * as THREE from 'three/webgpu'
import { abs, attribute, dot, float, floor as down, fract, mix, oneMinus, positionWorld, sin, smoothstep, step, time, vec3 } from 'three/tsl'
import { level } from './hour'
import { Ink } from './Ink'
import { fractal } from './noise'
import { CLAY, DARK, PI, Pen, WOOD, kitOf } from './pen'
import { SPY } from './spy'
import { STAIR, STEP, stairAt, stairClimbEnd, stairDoorS, stairPath } from './stairs'

/**
 * The passage, drawn.
 *
 * The shape is not here. It is the rail in `src/stair.ts` — the same curve the
 * walk is constrained to and the same one `stair.check.ts` asserts a man fits
 * inside. This file sweeps a tunnel section along it and lays the treads on
 * top, and that is all it does. Two surfaces that merely agree are two
 * surfaces that will stop agreeing; it is the rule the water and the hull
 * already live by, and the reason the stair is arithmetic rather than a model.
 *
 * Geometry only, per CLAUDE.md — no assets, no UVs. The rock is the isle's own
 * two greys, and the only thing the shader is told that it could not work out
 * is `lit`: how much daylight reaches a point, which in a passage with two
 * holes in it is a falloff from each end. Without it the middle is black, and
 * a black corridor is a corridor nobody walks up twice.
 */

/** How far daylight carries in from a portal, in metres of going. */
const REACH = 7.5
/** And what is left in the middle. Not zero: a cave with no bounce light in it
 *  reads as a hole in the depth buffer rather than as rock. */
const DEEP = 0.16

/** The tunnel's section, as (across, up) in metres: a flat floor, two walls and an
 *  arch, which is what a passage cut by hand is. */
const ARCH = 9
const SECTION: [number, number][] = (() => {
  const h = STAIR.half
  const H = STAIR.head
  const foot = 0.46 * H
  const out: [number, number][] = [[-h, 0], [-h, foot * 0.5]]
  for (let k = 0; k <= ARCH; k++) {
    const a = Math.PI * (1 - k / ARCH)
    // Squarer than a circle, so there is head room at the sides.
    out.push([Math.sign(Math.cos(a)) * Math.abs(Math.cos(a)) ** 0.7 * h, foot + Math.sin(a) ** 0.7 * (H - foot)])
  }
  out.push([h, foot * 0.5], [h, 0])
  return out
})()
/** Hewn: how far out of true the wall is at a point of it. Outward only, so that
 *  nothing `stairs.check.ts` measured comes in. */
const rough = (s: number, k: number) =>
  0.13 * (1 + Math.sin(s * 1.9 + k * 2.3) * Math.sin(s * 0.83 - k * 1.7))

function shell() {
  // The climbing part only: the porch is on the sand and the doorstep in the garden.
  const from = stairDoorS()
  const end = stairClimbEnd()
  const path = stairPath().filter((r) => r.s >= from - 1e-6 && r.s <= end + 1e-6)
  const rings = path.length
  const cols = SECTION.length
  const pos = new Float32Array(rings * cols * 3)
  const lit = new Float32Array(rings * cols)
  let p = 0
  let l = 0
  for (const rung of path) {
    const daylight = Math.max(
      Math.exp(-(rung.s - from) / REACH),
      Math.exp(-(end - rung.s) / REACH),
    )
    const ax = Math.sin(rung.yaw)
    const az = Math.cos(rung.yaw)
    for (let k = 0; k < cols; k++) {
      const [u0, v0] = SECTION[k]!
      // Not at the floor, nor at either doorway, which the ground is cut to.
      const o = k === 0 || k === cols - 1 ? 0 : rough(rung.s, k) * Math.min((rung.s - from) / 1.5, (end - rung.s) / 1.5, 1)
      const u = u0 + Math.sign(u0) * o * (Math.abs(u0) / STAIR.half)
      const v = v0 + o * Math.max(v0 / STAIR.head - 0.45, 0)
      pos[p++] = rung.x + az * u
      pos[p++] = rung.y + v
      pos[p++] = rung.z - ax * u
      lit[l++] = DEEP + (1 - DEEP) * daylight
    }
  }
  const idx: number[] = []
  for (let i = 0; i < rings - 1; i++) {
    for (let k = 0; k < cols - 1; k++) {
      const a = i * cols + k
      const b = a + 1
      const c = a + cols
      const d = c + 1
      idx.push(a, c, b, b, c, d)
    }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
  g.setAttribute('lit', new THREE.BufferAttribute(lit, 1))
  g.setIndex(idx)
  g.computeVertexNormals()
  return g
}

/**
 * The treads, and they are the *mesh's* and not the collision's.
 *
 * His feet are on the smooth rail under them, which is what a stair's
 * collision is in every engine that has one — and here it is also the only
 * thing that can be checked in node, so it is the thing that is checked. Each
 * tread's surface is the rail's own height at the middle of that tread, so his
 * soles are on the step in the middle of it and half a rise out at the ends,
 * which is nine centimetres and reads as a footfall rather than as a float.
 */
function treads() {
  const from = stairDoorS()
  const len = stairClimbEnd()
  const n = Math.max(1, Math.round((STAIR.y1 - STAIR.mouthY) / STEP.rise))
  const pos: number[] = []
  const lit: number[] = []
  const top: number[] = []
  const idx: number[] = []
  const h = STAIR.half
  let v = 0
  for (let k = 0; k < n; k++) {
    const s0 = from + ((len - from) * k) / n
    const s1 = from + ((len - from) * (k + 1)) / n
    const mid = stairAt((s0 + s1) / 2)
    const nextMid = stairAt((s1 + Math.min(len, s1 + (s1 - s0))) / 2)
    const daylight = DEEP + (1 - DEEP) * Math.max(
      Math.exp(-(s0 - from) / REACH), Math.exp(-(len - s0) / REACH))
    // The going, and then the riser up to the next, with corners of their own: a step is
    // two flat things with an edge between them.
    const corner = (s: number, y: number, tread: number) => {
      const r = stairAt(s)
      const ax = Math.sin(r.yaw), az = Math.cos(r.yaw)
      pos.push(r.x + az * h, y, r.z - ax * h, r.x - az * h, y, r.z + ax * h)
      lit.push(daylight, daylight)
      top.push(tread, tread)
    }
    corner(s0, mid.y, 1)
    corner(s1, mid.y, 1)
    corner(s1, mid.y, 0)
    corner(s1, nextMid.y, 0)
    for (const o of [v, v + 4]) idx.push(o, o + 1, o + 2, o + 1, o + 3, o + 2)
    v += 8
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3))
  g.setAttribute('lit', new THREE.BufferAttribute(new Float32Array(lit), 1))
  g.setAttribute('tread', new THREE.BufferAttribute(new Float32Array(top), 1))
  g.setIndex(idx)
  g.computeVertexNormals()
  return g
}

// The isle's own basalt, one shade lighter for a cut face: rock that has been
// broken recently is not rock that has been in the weather.
const CUT = vec3(0.085, 0.09, 0.105)
const CUT_LIT = vec3(0.30, 0.30, 0.32)

const T = time.mul(window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 1)
const GLOWS = level(0.45, 1.25)
/** What comes in at the doors. */
const DAYLIGHT = level(1, 0.6, 0.1)

/** The telescope past the foot of the path (`spy.ts`): brass, on a tripod, with a stool
 *  somebody has left by it. */
function Telescope() {
  const kit = kitOf()
  const g = useMemo(() => {
    const p = new Pen()
    const BRASS = '#b8904a'
    for (let k = 0; k < 3; k++) {
      const a = k * 2.094 + 0.4
      p.post(WOOD, 0.028, 0.02, 1.42, 5, Math.cos(a) * 0.42, -0.12, Math.sin(a) * 0.42, { ry: -a, rz: 0.3 })
    }
    p.post(DARK, 0.07, 0.05, 0.12, 8, 0, 1.22, 0)
      // The tube along +z, two draws of it, and the eyepiece at this end.
      .put(new THREE.CylinderGeometry(0.075, 0.075, 0.62, 12).rotateX(PI / 2), CLAY, 0, 1.43, 0.12)
      .put(new THREE.CylinderGeometry(0.095, 0.095, 0.1, 12).rotateX(PI / 2), BRASS, 0, 1.43, 0.46)
      .put(new THREE.CylinderGeometry(0.056, 0.056, 0.4, 10).rotateX(PI / 2), BRASS, 0, 1.43, -0.34)
      .put(new THREE.CylinderGeometry(0.04, 0.055, 0.08, 10).rotateX(PI / 2), DARK, 0, 1.43, -0.57)
      .put(new THREE.CylinderGeometry(0.082, 0.082, 0.05, 12).rotateX(PI / 2), BRASS, 0, 1.43, -0.17)
    p.post('#a5834f', 0.2, 0.2, 0.05, 9, 0.75, 0.42, -0.55)
    for (let k = 0; k < 3; k++) p.post('#8a6a48', 0.024, 0.02, 0.46, 4, 0.75 + Math.cos(k * 2.1) * 0.15, -0.02, -0.55 + Math.sin(k * 2.1) * 0.15)
    return p.done()!
  }, [])
  return (
    <group position={[SPY.x, SPY.y, SPY.z]} rotation={[0, 2.0, 0]}>
      <Ink><mesh geometry={g} material={kit.live} /></Ink>
    </group>
  )
}

export function Stair() {
  const { walls, floor, rock } = useMemo(() => {
    const rock = new THREE.MeshStandardNodeMaterial({ roughness: 0.96, side: THREE.BackSide })
    // A narrow cast at a library boundary, the kind CLAUDE.md allows: three's
    // `attribute` widens its node type to `string` here, and everything
    // downstream wants `float`.
    const day = float(attribute('lit', 'float') as never)
    rock.colorNode = mix(CUT, CUT_LIT, day)
    // A cut passage has no sky over it, so the sun's own term does almost
    // nothing in here and the daylight attribute is doing the work. A little
    // of it is emissive rather than albedo, or the deep end goes to pure black
    // the moment the sun swings.
    // And where the day does not reach, what lives on the rock: threads of it along
    // the seams, breathing, and specks of it overhead. It is not a lamp and it is
    // not on the plan; it is what there is for whoever goes in at dusk.
    const p = positionWorld
    const deep = oneMinus(smoothstep(0.25, 0.75, day))
    const seam = abs(fractal(vec3(p.x.mul(0.5), p.y.mul(0.85), p.z.mul(0.5)), 2).add(0.03))
    const breath = sin(T.mul(0.7).add(p.y.mul(1.3))).mul(0.25).add(0.75)
    const threads = oneMinus(smoothstep(0.004, 0.05, seam)).mul(smoothstep(-0.1, 0.2, fractal(p.mul(1.7), 1)))
    const cell = p.mul(4.2)
    const lot = fract(sin(dot(down(cell), vec3(12.98, 78.23, 37.71))).mul(43758.5))
    const speck = step(0.93, lot).mul(oneMinus(smoothstep(0.1, 0.3, fract(cell).sub(0.5).length()))).mul(sin(T.mul(1.1).add(lot.mul(90))).mul(0.4).add(0.6))
    rock.emissiveNode = CUT_LIT.mul(day.mul(day)).mul(0.22).mul(DAYLIGHT)
      .add(vec3(0.05, 0.85, 0.72).mul(threads.mul(breath).mul(0.6).add(speck.mul(1.5))).mul(deep).mul(GLOWS))
    const walls = shell()
    const floor = treads()
    return { walls, floor, rock }
  }, [])

  const stone = useMemo(() => {
    // Paler than the walls, which is what feet do to it, and it takes a little of what
    // glows over it: a stair is looked at to be climbed.
    const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.96, side: THREE.DoubleSide })
    // Both sides, or `Ink` outlines it, and an open sheet's outline is a black one over it.
    const day = float(attribute('lit', 'float') as never)
    const deep = oneMinus(smoothstep(0.25, 0.75, day))
    const worn = mix(vec3(0.2, 0.2, 0.235), vec3(0.5, 0.47, 0.45), day).mul(fractal(positionWorld.mul(2.3), 2).mul(0.3).add(1))
      .mul(float(attribute('tread', 'float') as never).mul(0.62).add(0.38))
    m.colorNode = worn
    m.emissiveNode = worn.mul(day.mul(day)).mul(0.2).mul(DAYLIGHT).add(vec3(0.008, 0.05, 0.047).mul(deep).mul(GLOWS))
    return m
  }, [])

  return (
    <group>
      <mesh geometry={walls} material={rock} />
      <mesh geometry={floor} material={stone} />
      <Telescope />
    </group>
  )
}
