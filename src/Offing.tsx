import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three/webgpu'
import { abs, dot, normalView, normalize, oneMinus, positionView, smoothstep, uniform, uv, vec3 } from 'three/tsl'
import { GATES, GATE_GAP } from './alive'
import { LIGHTS, type Light } from './cast'
import { STAGE } from './device'
import { dusk, tone } from './hour'
import { Ink } from './Ink'
import { BELL, FLOCK, LIGHT, makeBoat, makePass, pelican, sail, stepPass, toll, type Pass } from './passing'
import { CLAY, DARK, LINEN, PI, Pen, WOOD, kitOf } from './pen'
import { PROP_SETS, hull2d, makeSet } from './plateau'
import { swell } from './Scenery'
import { SHIP } from './Ship'
import { MIST } from './weather'
import { COURSE, VIEW, overWater } from './world'

/**
 * What is a long way off (`passing.ts`): the boat under sail, the pelicans, and a
 * lighthouse on its rock in the north-east, whose light comes round at dusk, and in
 * mist at any hour. And a bell buoy, in among the islands. A boat and a saucer can go
 * and look at any of them; they are solid.
 */

const REDUCED = window.matchMedia('(prefers-reduced-motion: reduce)').matches

const ring = (r: number, k = 1, n = 9) => hull2d(Array.from({ length: n }, (_, i) => ({ x: Math.cos((i / n) * PI * 2) * r, z: Math.sin((i / n) * PI * 2) * r * k })))

export function Offing() {
  return <><Sloop /><Lighthouse /><Bell /><Pelicans /></>
}

/** A flat sail, cut from its corners and as thick as cloth. */
const cloth = (...at: [number, number][]) => new THREE.ExtrudeGeometry(new THREE.Shape(at.map(([x, y]) => new THREE.Vector2(x, y))), { depth: 0.05, bevelEnabled: false }).rotateY(-PI / 2)

function Sloop() {
  const kit = kitOf()
  const all = useRef<THREE.Group>(null)
  const lamp = useRef<Light>({ x: 0, y: 1.9, z: 0, r: 0, s: 0.8 })
  const made = useMemo(() => {
    const p = new Pen()
    // Her side is the under half of a ball drawn out, with a plank along it.
    p.put(new THREE.SphereGeometry(1, 14, 6, 0, PI * 2, PI / 2, PI / 2), '#f1ead9', 0, 0.95, 0, { s: [1.35, 1.25, 4.6] })
      .put(new THREE.CylinderGeometry(1, 1, 0.16, 18), CLAY, 0, 0.92, 0, { s: [1.4, 1, 4.68] })
      .put(new THREE.CylinderGeometry(1, 1, 0.08, 18), '#b98f5f', 0, 1.02, 0, { s: [1.28, 1, 4.5] })
      .box(LINEN, 1.3, 0.5, 2.0, 0, 1.28, -0.5).box(WOOD, 1.42, 0.07, 2.15, 0, 1.55, -0.5)
    for (const x of [-0.66, 0.66]) for (const z of [-1, 0]) p.box(DARK, 0.02, 0.2, 0.42, x, 1.32, z)
    // Mast, boom, and what she carries: a main, and a jib in front of it.
    p.post(WOOD, 0.09, 0.05, 10.4, 7, 0, 1, 0.75).post(WOOD, 0.055, 0.05, 4.7, 6, 0, 2.15, 0.7, { rx: -1.53, rz: 0.2 })
      .put(cloth([0.1, 0], [0.1, 8.6], [-4.4, 0.18]), '#f4ecdc', 0, 2.35, 0.62, { ry: 0.2 })
      .put(cloth([0, 0], [-2.9, 7.6], [-3.1, 0.35]), LINEN, 0, 1.75, 4.2, { ry: 0.1 })
      .put(cloth([0.1, 5.4], [0.1, 6.2], [-1.35, 5.4]), CLAY, 0.02, 2.35, 0.62, { ry: 0.2, s: [1.6, 1, 1] })
    p.post(DARK, 0.02, 0.02, 9.6, 3, 0, 1.1, 4.3, { rx: -0.37 }).post(DARK, 0.03, 0.03, 0.9, 4, 0, 1.05, -4.1)
    // Somebody at the tiller, in a hat.
    p.post('#5f7480', 0.17, 0.13, 0.5, 7, 0.35, 1.25, -2.6).ball('#b98a68', 0.12, 0.35, 1.86, -2.6).post('#d9c9a0', 0.24, 0.24, 0.025, 10, 0.35, 1.92, -2.6).post('#d9c9a0', 0.13, 0.11, 0.11, 8, 0.35, 1.93, -2.6)
    const glow = new Pen().ball('#ffffff', 0.13, 0, 2.02, -4.1).done()!
    const set = makeSet('sloop', 0, 0, 0, [], [hull2d([{ x: 0, z: 4.7 }, { x: 1.1, z: 2.4 }, { x: 1.4, z: 0 }, { x: 1.1, z: -3 }, { x: 0.5, z: -4.5 }, { x: -0.5, z: -4.5 }, { x: -1.1, z: -3 }, { x: -1.4, z: 0 }, { x: -1.1, z: 2.4 }])], null, 'wood')
    return { body: p.done()!, glow, set, boat: makeBoat(-0.9) }
  }, [])
  const bulb = useMemo(() => lit(), [])
  useEffect(() => {
    const own = lamp.current
    PROP_SETS.set('sloop', made.set)
    return () => { PROP_SETS.delete('sloop'); own.s = 0 }
  }, [made])
  // Before `Glimmer` counts them, which is on its first render.
  useMemo(() => { LIGHTS.push(lamp.current) }, [])
  const put = useRef(false)
  useFrame((state, delta) => {
    const g = all.current
    if (!g || (REDUCED && put.current)) return
    put.current = true
    const b = made.boat
    if (STAGE.open && !REDUCED) sail(b, Math.min(delta, 0.05))
    const t = REDUCED ? 0 : state.clock.elapsedTime
    const s = swell(b.x, b.z, t)
    g.position.set(b.x, (s.y - s.cy) * 0.8 - 0.1 + Math.sin(t * 0.9) * 0.05, b.z)
    // Heeled away from the wind, and easy with it.
    g.rotation.set(Math.sin(t * 0.7) * 0.02, b.yaw, 0.11 + Math.sin(t * 0.55) * 0.03, 'YXZ')
    made.set.cx = b.x
    made.set.cz = b.z
    made.set.rot = b.yaw
    lamp.current.x = b.x - Math.sin(b.yaw) * 4.1
    lamp.current.z = b.z - Math.cos(b.yaw) * 4.1
  })
  return (
    <group ref={all}>
      <Ink><mesh geometry={made.body} material={kit.live} /></Ink>
      <mesh geometry={made.glow} material={bulb} />
    </group>
  )
}

/** Dull glass by day, and lit. */
const lit = () => {
  const m = new THREE.MeshBasicNodeMaterial()
  m.colorNode = tone([0.5, 0.47, 0.4], [2.4, 1.5, 0.6], [2.4, 1.5, 0.6])
  return m
}

const PERIOD = 11 // seconds round
const BEAM = 85

LIGHTS.push({ x: LIGHT.x, y: LIGHT.h, z: LIGHT.z, r: 0, s: 1 })

function Lighthouse() {
  const kit = kitOf()
  const beams = useRef<THREE.Group>(null)
  const star = useRef<THREE.Mesh>(null)
  const made = useMemo(() => {
    const p = new Pen()
    const ROCKS = ['#6b655f', '#7a736b', '#5d5852', '#857d73']
    for (let k = 0; k < 16; k++) {
      const a = k * 2.4, r = Math.sqrt(k / 16) * LIGHT.r * 0.86
      p.ball(ROCKS[k % 4]!, 2.1 - (k / 16) * 0.7, Math.cos(a) * r, 0.35 - (k / 16) * 0.7, Math.sin(a) * r, { ry: k, s: [1.2, 0.75, 1] }, 0)
    }
    // Eight courses, white and clay, drawn in as they go up.
    const N = 7, foot = 1.75, top = 1.1, tall = LIGHT.h - 3.2
    for (let k = 0; k < N; k++) {
      const u = k / N, v = (k + 1) / N
      p.post(k % 2 ? CLAY : '#f1ead9', foot + (top - foot) * u, foot + (top - foot) * v, tall / N, 12, 0, 1.5 + u * tall, 0)
    }
    const y = 1.5 + tall
    p.post(DARK, 1.6, 1.6, 0.14, 12, 0, y, 0).post(CLAY, 0.95, 0.12, 0.95, 10, 0, y + 1.75, 0).ball(DARK, 0.14, 0, y + 2.75, 0, undefined, 0)
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * PI * 2
      p.post(DARK, 0.03, 0.03, 0.75, 3, Math.cos(a) * 1.5, y + 0.1, Math.sin(a) * 1.5).post(DARK, 0.05, 0.05, 1.6, 4, Math.cos(a) * 0.82, y + 0.14, Math.sin(a) * 0.82)
    }
    p.put(new THREE.TorusGeometry(1.5, 0.035, 3, 16).rotateX(PI / 2), DARK, 0, y + 0.85, 0)
      .box(DARK, 0.8, 1.5, 0.2, -1.05, 2.2, 1.3, { ry: -0.67 })
    for (const [h, a] of [[5.2, 0.4], [8, 2.6], [10.6, -1.4]] as const) p.box('#2b3138', 0.34, 0.6, 0.16, Math.sin(a) * (foot - (h / tall) * 0.62), h, Math.cos(a) * (foot - (h / tall) * 0.62), { ry: a })
    const glass = new Pen().post('#ffffff', 0.72, 0.72, 1.5, 8, 0, y + 0.18, 0).done()!

    const cone = new THREE.CylinderGeometry(6.2, 0.35, BEAM, 20, 1, true).translate(0, BEAM / 2, 0).rotateX(PI / 2)
    const uLate = uniform(0)
    const light = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false })
    const edge = abs(dot(normalize(normalView), normalize(positionView)))
    const along = uv().y
    light.colorNode = vec3(1, 0.72, 0.4).mul(smoothstep(0, 1, edge).pow(1.7)).mul(oneMinus(along).pow(1.6)).mul(uLate).mul(0.22)
    const uFlash = uniform(0)
    const flash = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })
    const r = uv().sub(0.5).length().mul(2)
    flash.colorNode = vec3(1.5, 1.05, 0.6).mul(oneMinus(smoothstep(0, 1, r)).pow(2.2)).mul(uFlash)
    return { body: p.done()!, glass, cone, light, uLate, flash, uFlash, y: y + 0.9 }
  }, [])
  const bulb = useMemo(() => lit(), [])
  useEffect(() => {
    PROP_SETS.set('light', makeSet('light', LIGHT.x, LIGHT.z, 0, [], [ring(LIGHT.r)], null, 'ice'))
    return () => { PROP_SETS.delete('light') }
  }, [])
  useFrame(({ camera, clock }) => {
    const thick = MIST.here
    const late = Math.max(dusk(), thick)
    const g = beams.current!, s = star.current!
    // Mist is what a beam is seen by.
    made.uLate.value = late * (1 + thick * 1.6)
    g.visible = s.visible = late > 0.02
    if (!g.visible) return
    const a = REDUCED ? 0.7 : (clock.elapsedTime / PERIOD) * PI * 2
    g.rotation.y = a
    // Two beams, back to back; the eye is caught as either comes over it.
    const to = Math.atan2(camera.position.x - LIGHT.x, camera.position.z - LIGHT.z)
    const on = REDUCED ? 0 : Math.max(0, Math.abs(Math.cos(to - a)) - 0.93) / 0.07
    made.uFlash.value = late * (0.25 + on * on)
    s.quaternion.copy(camera.quaternion)
    s.scale.setScalar((5 + on * 13) * (1 + thick * 1.1))
  })
  return (
    <group position={[LIGHT.x, 0, LIGHT.z]}>
      <Ink><mesh geometry={made.body} material={kit.live} /></Ink>
      <mesh geometry={made.glass} material={bulb} />
      <group ref={beams} position={[0, made.y, 0]} userData={{ soon: true }} visible={false}>
        <mesh geometry={made.cone} material={made.light} frustumCulled={false} renderOrder={3} />
        <mesh geometry={made.cone} material={made.light} frustumCulled={false} renderOrder={3} rotation={[0, PI, 0]} />
      </group>
      <mesh ref={star} position={[0, made.y, 0]} material={made.flash} renderOrder={3} userData={{ soon: true }} visible={false}><planeGeometry args={[1, 1]} /></mesh>
    </group>
  )
}

const LAMP_AT = 2.95
/** The buoy: a float, a cage, the bell hung in it, and a lamp that blinks when there is
 *  need of one. */
function Bell() {
  const kit = kitOf()
  const all = useRef<THREE.Group>(null)
  const clap = useRef<THREE.Group>(null)
  const lamp = useRef<Light>({ x: BELL.x, y: LAMP_AT, z: BELL.z, r: 0, s: 0.5 })
  const made = useMemo(() => {
    const p = new Pen(), bell = new Pen()
    p.post(CLAY, 0.95, 1.1, 0.75, 14, 0, -0.35, 0).post('#f1ead9', 1.1, 1.02, 0.12, 14, 0, 0.4, 0).post(DARK, 0.95, 0.9, 0.08, 14, 0, 0.52, 0)
    for (let k = 0; k < 4; k++) {
      const a = k * 1.571 + 0.785
      p.post(CLAY, 0.05, 0.045, 2.1, 5, Math.cos(a) * 0.68, 0.55, Math.sin(a) * 0.68, { rx: -Math.sin(a) * 0.23, rz: Math.cos(a) * 0.23 })
    }
    for (const [y, r] of [[1.35, 0.52], [2.55, 0.28]] as const) p.put(new THREE.TorusGeometry(r, 0.032, 4, 12).rotateX(PI / 2), CLAY, 0, y, 0)
    p.post(DARK, 0.27, 0.27, 0.06, 10, 0, 2.58, 0).post(DARK, 0.16, 0.05, 0.12, 8, 0, 3.12, 0)
    for (let k = 0; k < 3; k++) p.post(DARK, 0.018, 0.018, 0.5, 3, Math.cos(k * 2.09) * 0.13, 2.62, Math.sin(k * 2.09) * 0.13)
    bell.post('#b8904a', 0.31, 0.17, 0.36, 12, 0, -0.52, 0).post('#c9a35c', 0.34, 0.31, 0.06, 12, 0, -0.56, 0).ball('#b8904a', 0.17, 0, -0.17, 0, { s: [1, 0.7, 1] }).post(DARK, 0.03, 0.03, 0.2, 4, 0, -0.1, 0).ball(DARK, 0.065, 0, -0.6, 0)
    const glass = new Pen().post('#ffffff', 0.095, 0.095, 0.34, 8, 0, 2.7, 0).done()!
    const uOn = uniform(0)
    const bulb = new THREE.MeshBasicNodeMaterial({ fog: false })
    bulb.colorNode = vec3(0.45, 0.12, 0.1).mul(oneMinus(uOn).mul(0.6).add(0.4)).add(vec3(2.6, 0.45, 0.2).mul(uOn))
    return { body: p.done()!, bell: bell.done()!, glass, bulb, uOn }
  }, [])
  useMemo(() => { LIGHTS.push(lamp.current) }, [])
  useEffect(() => {
    PROP_SETS.set('bell', makeSet('bell', BELL.x, BELL.z, 0, [], [ring(BELL.r)], null, 'metal'))
    if (import.meta.env.DEV && COURSE) for (let i = 0; i < GATES; i++) console.assert(Math.hypot(COURSE.x + COURSE.ux * i * GATE_GAP - BELL.x, COURSE.z + COURSE.uz * i * GATE_GAP - BELL.z) > 14, 'passing.ts: the bell buoy is in the slalom')
    return () => { PROP_SETS.delete('bell') }
  }, [])
  useFrame(({ clock }) => {
    const g = all.current
    if (!g) return
    const t = REDUCED ? 0 : clock.elapsedTime
    // Two short, and a wait.
    const beat = t % 5
    const need = Math.max(dusk(), MIST.here)
    made.uOn.value = need * (REDUCED ? 0.7 : beat < 0.45 || (beat > 0.9 && beat < 1.35) ? 1 : 0)
    lamp.current.s = 0.02 + 0.5 * made.uOn.value
    if (Math.hypot(SHIP.pos.x - BELL.x, SHIP.pos.z - BELL.z) > 180) return
    const s = swell(BELL.x, BELL.z, t)
    const over = toll(t)
    g.position.set(BELL.x, s.y - s.cy, BELL.z)
    g.rotation.set(over.rx + s.rz * 0.4, 0, over.rz - s.rx * 0.4)
    // It hangs, so it stays behind.
    clap.current?.rotation.set(-over.rx * 1.7, 0, -over.rz * 1.7)
  })
  return (
    <group ref={all} position={[BELL.x, 0, BELL.z]}>
      <Ink>
        <mesh geometry={made.body} material={kit.live} />
        <group ref={clap} position={[0, 2.4, 0]}><mesh geometry={made.bell} material={kit.live} /></group>
      </Ink>
      <mesh geometry={made.glass} material={made.bulb} />
    </group>
  )
}

const _o = new THREE.Object3D()
const _w = new THREE.Object3D()
const _at = { x: 0, z: 0, y: 0, flap: 0, k: 0 }

function Pelicans() {
  const kit = kitOf()
  const bodies = useRef<THREE.InstancedMesh>(null)
  const wings = useRef<THREE.InstancedMesh>(null)
  const all = useRef<THREE.Group>(null)
  const pass = useRef(makePass())
  // Development: `__pelicans()` sends them over now.
  useEffect(() => {
    if (import.meta.env.DEV) (window as unknown as { __pelicans: () => Pass }).__pelicans = () => { pass.current.t = -1e-9; return pass.current }
  }, [])
  const made = useMemo(() => {
    const GREY = '#9a9288', PALE = '#e8dfcc', BROWN = '#6d6257'
    const p = new Pen()
    p.ball(GREY, 0.24, 0, 0, 0, { s: [0.9, 0.8, 1.9] }).ball(BROWN, 0.13, 0, 0.02, -0.5, { s: [1.1, 0.35, 1.6] }, 0)
      // The neck folded back, and all that bill laid along the front of it.
      .post(PALE, 0.09, 0.07, 0.34, 6, 0, 0.02, 0.36, { rx: 0.35 }).ball(PALE, 0.115, 0, 0.36, 0.5, { s: [0.85, 0.85, 1.15] })
      .post('#c99a55', 0.05, 0.012, 0.62, 5, 0, 0.35, 0.58, { rx: 1.78, s: [1, 1, 0.7] }).ball('#c78f5c', 0.085, 0, 0.24, 0.78, { s: [0.55, 0.6, 2.4] }, 0)
    for (const e of [-1, 1]) p.ball('#1b1e24', 0.018, 0.08 * e, 0.4, 0.55, undefined, 0)
    // One wing, out along +x, and the same either way round: the other is it turned.
    const w = new Pen()
    w.box(GREY, 0.75, 0.035, 0.44, 0.45, 0, 0).box(BROWN, 0.62, 0.03, 0.34, 1.1, 0.02, 0).box('#3f3a36', 0.42, 0.024, 0.2, 1.55, 0.035, 0)
    return { body: p.done()!, wing: w.done()! }
  }, [])
  useFrame((state, delta) => {
    const g = all.current
    if (!g) return
    const p = pass.current
    if (REDUCED || !STAGE.open) { g.visible = false; return }
    stepPass(p, Math.min(delta, 0.05), SHIP.pos.x, SHIP.pos.z, VIEW.yaw, overWater, Math.random)
    g.visible = p.t >= 0
    if (!g.visible) return
    for (let i = 0; i < FLOCK; i++) {
      const q = pelican(p, i, _at)
      const s = swell(q.x, q.z, state.clock.elapsedTime)
      _o.position.set(q.x, q.y + s.y - s.cy, q.z)
      _o.rotation.set(0, p.yaw, 0)
      _o.scale.setScalar(q.k * 1.25 + 1e-4)
      _o.updateMatrix()
      bodies.current!.setMatrixAt(i, _o.matrix)
      for (const e of [0, 1]) {
        _w.position.set(e ? -0.12 : 0.12, 0.1, 0.05)
        _w.rotation.set(0, e ? PI : 0, q.flap)
        _w.updateMatrix()
        wings.current!.setMatrixAt(i * 2 + e, _w.matrix.premultiply(_o.matrix))
      }
    }
    bodies.current!.instanceMatrix.needsUpdate = wings.current!.instanceMatrix.needsUpdate = true
  })
  return (
    <group ref={all} visible={false} userData={{ soon: true }}>
      <instancedMesh ref={bodies} args={[made.body, kit.live, FLOCK]} frustumCulled={false} />
      <instancedMesh ref={wings} args={[made.wing, kit.live, FLOCK * 2]} frustumCulled={false} />
    </group>
  )
}
