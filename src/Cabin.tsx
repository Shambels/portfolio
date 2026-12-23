import { useEffect, useMemo } from 'react'
import * as THREE from 'three/webgpu'
import { HUT, HUT_AT, HUT_WALLS, hutGround, hutToWorld } from './hut'
import { LIGHTS } from './cast'
import { tone } from './hour'
import { Ink } from './Ink'
import { CLAY, DARK, LEAF, LINEN, PI, Pen, WOOD, kitOf } from './pen'
import { PROP_SETS, hull2d, makeSet } from './plateau'

/**
 * The cabin on the home isle (`hut.ts`): weathered boards on posts, thatch, a porch
 * to the sea with a bench on it, and a lamp in the window at dusk. Somebody lives
 * here, and surfs.
 */

const BOARDS = ['#a08a6c', '#94805f', '#aa9576', '#8c7859', '#9c866a']
const THATCH = ['#b39a63', '#c2aa74', '#a68d57', '#cdb682']
const TEAL = '#4f7f7c'

function draw() {
  const { half, back, front, edge, step, foot, wall, ridge } = HUT
  const p = new Pen()
  const pane = new Pen()
  const leaf = new Pen()
  const mid = (back + front) / 2
  const deep = front - back

  // Posts, down to whatever ground is under each.
  for (const x of [-half + 0.12, 0, half - 0.12]) for (const z of [back + 0.15, mid, front, edge - 0.12]) {
    if (x === 0 && z === edge - 0.12) continue
    const h = -(hutGround(x, z) - HUT_AT.deck) + 0.35
    p.post(DARK, 0.1, 0.09, h, 7, x, -h, z)
  }
  // The floor, in planks across.
  const N = 15
  for (let k = 0; k < N; k++) {
    const z = back + ((k + 0.5) / N) * (edge - back)
    p.box(BOARDS[(k * 3) % 5]!, half * 2 + 0.1, 0.09, (edge - back) / N - 0.015, 0, -0.045, z)
  }
  // Walls, boarded along, with a window each side and one beside the door.
  const row = 0.235
  for (let k = 0; k < Math.round(wall / row); k++) {
    const y = (k + 0.5) * row
    const c = (n: number) => BOARDS[(k * 2 + n) % 5]!
    const open = y > 0.95 && y < 1.8
    p.box(c(0), half * 2, row - 0.012, 0.09, 0, y, back + 0.05)
    for (const e of [-1, 1]) {
      if (!open) p.box(c(e + 1), 0.09, row - 0.012, deep, e * (half - 0.05), y, mid)
      else for (const g of [-1, 1]) p.box(c(e + 1), 0.09, row - 0.012, (deep - 1) / 2, e * (half - 0.05), y, mid + g * (0.5 + (deep - 1) / 4))
    }
    // The front: the door in the middle, the window to its right.
    p.box(c(3), half - 0.45, row - 0.012, 0.09, -(half + 0.45) / 2, y, front - 0.05)
    if (y > 2.05) p.box(c(1), 0.9, row - 0.012, 0.09, 0, y, front - 0.05)
    if (!open) p.box(c(2), half - 0.45, row - 0.012, 0.09, (half + 0.45) / 2, y, front - 0.05)
    else { p.box(c(2), 0.38, row - 0.012, 0.09, 0.64, y, front - 0.05); p.box(c(2), 0.42, row - 0.012, 0.09, half - 0.21, y, front - 0.05) }
  }
  // Gable ends, narrowing.
  for (const z of [back + 0.05, front - 0.05]) for (let k = 0; k < 6; k++) {
    const y = wall + (k + 0.5) * 0.24
    p.box(BOARDS[(k + 2) % 5]!, half * 2 * (1 - (k + 0.4) / 6.4), 0.23, 0.08, 0, y, z)
  }
  for (const x of [-half, half]) for (const z of [back, front]) p.post(WOOD, 0.08, 0.075, wall + 0.05, 6, x, 0, z)
  // Windows: glass, a frame, and a shutter held open.
  const win = (x: number, z: number, ry: number, w: number) => {
    const n = new THREE.Matrix4().makeRotationY(ry).setPosition(x, 1.37, z)
    pane.at.copy(n)
    pane.box('#ffffff', w - 0.08, 0.8, 0.02, 0, 0, 0)
    p.at.copy(n)
    for (const y of [-0.43, 0.43]) p.box(LINEN, w + 0.08, 0.07, 0.13, 0, y, 0.01)
    for (const e of [-1, 0, 1]) p.box(LINEN, e ? 0.07 : 0.035, 0.86, e ? 0.13 : 0.05, e * w * 0.5, 0, 0.01)
    p.box(LINEN, w, 0.035, 0.05, 0, 0.02, 0.01)
    for (const e of [-1, 1]) for (let k = 0; k < 7; k++) p.box(TEAL, w * 0.46, 0.09, 0.035, e * (w * 0.5 + w * 0.23 + 0.06), -0.36 + k * 0.12, 0.075, { rx: 0.35 })
    p.at.identity()
  }
  win(1.28, front, 0, 0.88)
  win(half, mid, PI / 2, 1)
  win(-half, mid, -PI / 2, 1)
  // The door, a hand open, and the light inside it.
  pane.at.identity()
  pane.box('#ffffff', 0.84, 1.98, 0.02, 0, 1, front - 0.1)
  for (const x of [-0.46, 0.46]) p.box(LINEN, 0.08, 2.06, 0.13, x, 1.03, front)
  p.box(LINEN, 1, 0.08, 0.13, 0, 2.08, front)
  for (let k = 0; k < 5; k++) p.box(k % 2 ? TEAL : '#5a8a85', 0.158, 1.96, 0.045, -0.41 + (k + 0.5) * 0.164 * Math.cos(0.5), 1, front + 0.03 + (k + 0.5) * 0.164 * Math.sin(0.5), { ry: -0.5 })

  // Thatch, in courses, over the house and carried on low over the porch.
  const rise = ridge - wall + 0.1
  const run = half + 0.5
  const slope = Math.atan2(rise, run)
  const long = Math.hypot(rise, run)
  for (const e of [-1, 1]) for (let k = 0; k < 6; k++) {
    const u = (k + 0.5) / 6
    p.box(THATCH[(k + (e > 0 ? 1 : 0)) % 4]!, long / 6 + 0.13, 0.17, deep + 0.75 - (k % 2) * 0.08, e * run * (1 - u), wall - 0.12 + rise * u + 0.1, mid, { rz: -e * (slope - 0.09) })
  }
  p.put(new THREE.CylinderGeometry(0.17, 0.17, deep + 0.85, 7).rotateX(PI / 2), THATCH[0]!, 0, ridge + 0.05, mid)
  for (let k = 0; k < 4; k++) p.box(THATCH[(k + 1) % 4]!, half * 2 + 0.6 - (k % 2) * 0.1, 0.14, 0.66, 0, wall + 0.14 - k * 0.135, front + 0.25 + k * 0.53, { rx: 0.33 })
  for (const x of [-half + 0.06, -step - 0.12, step + 0.12, half - 0.06]) p.post(WOOD, 0.06, 0.05, 1.86, 6, x, 0, edge - 0.08)
  p.box(WOOD, half * 2 + 0.2, 0.09, 0.09, 0, 1.87, edge - 0.08)

  // Rails.
  const rail = (x0: number, z0: number, x1: number, z1: number) => {
    const d = Math.hypot(x1 - x0, z1 - z0), a = -Math.atan2(z1 - z0, x1 - x0)
    for (const y of [0.42, 0.86]) p.box(WOOD, d, 0.06, 0.06, (x0 + x1) / 2, y, (z0 + z1) / 2, { ry: a })
    for (let k = 1; k * 0.42 < d; k++) p.post(WOOD, 0.022, 0.022, 0.84, 4, x0 + ((x1 - x0) * k * 0.42) / d, 0.02, z0 + ((z1 - z0) * k * 0.42) / d)
  }
  rail(-half, front, -half, edge - 0.08)
  rail(half, front, half, edge - 0.08)
  rail(-half, edge - 0.08, -step - 0.12, edge - 0.08)
  rail(step + 0.12, edge - 0.08, half, edge - 0.08)
  // The steps, to the sand.
  const drop = hutGround(0, foot) - HUT_AT.deck
  const T = 6
  for (let k = 0; k < T; k++) p.box(BOARDS[k % 5]!, step * 2 + 0.1, 0.07, (foot - edge) / T + 0.04, 0, (drop * (k + 0.55)) / T - 0.02, edge + ((k + 0.5) * (foot - edge)) / T)
  for (const e of [-1, 1]) {
    p.box(WOOD, 0.08, 0.16, Math.hypot(foot - edge, drop) + 0.1, e * (step + 0.1), drop / 2 - 0.07, (edge + foot) / 2, { rx: Math.atan2(-drop, foot - edge) })
    p.box(WOOD, 0.055, 0.055, Math.hypot(foot - edge, drop), e * (step + 0.1), drop / 2 + 0.84, (edge + foot) / 2, { rx: Math.atan2(-drop, foot - edge) })
    p.post(WOOD, 0.045, 0.04, 1.0, 5, e * (step + 0.1), drop - 0.06, foot - 0.1)
  }

  // What is on the porch: a bench under the window with a cushion on it, a lantern
  // on a hook, a pot of agave, and his other board against the wall.
  p.box('#8c7859', 1.15, 0.06, 0.42, 1.38, 0.44, front + 0.34).box('#94805f', 1.15, 0.07, 0.05, 1.38, 0.72, front + 0.12).box('#94805f', 1.15, 0.07, 0.05, 1.38, 0.6, front + 0.12)
  for (const x of [0.88, 1.88]) p.box(WOOD, 0.06, 0.44, 0.38, x, 0.22, front + 0.34)
  p.box(CLAY, 0.42, 0.1, 0.36, 1.68, 0.52, front + 0.35).box(LINEN, 0.36, 0.3, 0.1, 1.72, 0.67, front + 0.2, { rx: -0.25 })
  p.ball('#d8e0d2', 0.29, -1.72, 1.02, front + 0.18, { rx: -0.09, s: [0.95, 3.6, 0.13] }, 2).box(TEAL, 0.035, 1.75, 0.012, -1.72, 1.02, front + 0.225, { rx: -0.09 })
  p.post(CLAY, 0.15, 0.2, 0.3, 9, -1.05, 0, front + 0.35)
  for (let k = 0; k < 9; k++) leaf.post(LEAF[k % 5]!, 0.06, 0, 0.5, 4, -1.05, 0.26, front + 0.35, { ry: k * 2.4, rz: k < 6 ? -0.75 : -0.3, s: [0.45, 1, 1] })
  p.box(DARK, 0.025, 0.025, 0.24, 0.58, 1.78, front + 0.14).post(DARK, 0.065, 0.065, 0.025, 7, 0.58, 1.5, front + 0.24).post(DARK, 0.065, 0.03, 0.05, 7, 0.58, 1.72, front + 0.24)
  pane.post('#ffffff', 0.05, 0.055, 0.19, 7, 0.58, 1.53, front + 0.24)
  // Wood for the fire, stacked under the eaves.
  for (let k = 0; k < 9; k++) p.put(new THREE.CylinderGeometry(0.09, 0.09, 0.62, 6).rotateX(PI / 2), k % 3 ? '#8a6a48' : '#a5834f', half + 0.24 + (k % 3) * 0.17 + (k > 5 ? 0.08 : 0), 0.05 + Math.floor(k / 3) * 0.155 - 0.12, back + 0.6)
  p.box(WOOD, 0.62, 0.05, 0.6, half + 0.41, -0.12, back + 0.6)
  for (const x of [half + 0.16, half + 0.66]) { const h = HUT_AT.deck - hutGround(x, back + 0.6); p.post(DARK, 0.04, 0.04, h, 5, x, -h, back + 0.6) }
  return { body: p.done()!, pane: pane.done()!, leaf: leaf.done(true)! }
}

// The lantern on its hook, and the window's light on the sand in front of the steps.
for (const [lx, ly, lz, r, s] of [[0.58, 1.6, HUT.front + 0.24, 0.1, 0.8], [0, 1.4, HUT.foot + 0.9, 3.4, 0.55]] as const) {
  const [x, z] = hutToWorld(lx, lz)
  LIGHTS.push({ x, y: HUT_AT.deck + ly, z, r, s })
}

export function Cabin() {
  const kit = kitOf()
  const g = useMemo(draw, [])
  // Glass by day is the dark of a room; at dusk somebody has lit the lamp.
  const glass = useMemo(() => {
    const m = new THREE.MeshBasicNodeMaterial()
    m.colorNode = tone([0.035, 0.06, 0.075], [2.1, 0.86, 0.24])
    return m
  }, [])
  useEffect(() => {
    PROP_SETS.set('cabin', makeSet('cabin', HUT_AT.x, HUT_AT.z, HUT_AT.yaw, [], HUT_WALLS.map(hull2d), null, 'wood'))
    return () => { PROP_SETS.delete('cabin') }
  }, [])
  return (
    <group position={[HUT_AT.x, HUT_AT.deck, HUT_AT.z]} rotation={[0, HUT_AT.yaw, 0]} userData={{ casts: true }}>
      <Ink><mesh geometry={g.body} material={kit.still} /></Ink>
      <mesh geometry={g.pane} material={glass} />
      <mesh geometry={g.leaf} material={kit.soft} />
    </group>
  )
}
