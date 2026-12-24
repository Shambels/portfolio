import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three/webgpu'
import { abs, attribute, cameraPosition, clamp, dot, float, fract, mix, normalize, oneMinus, positionLocal, positionWorld, sin, smoothstep, time, uniform, uv, vec3 } from 'three/tsl'
import { PHONE, STAGE } from './device'
import { SUN, dusk, tone } from './hour'
import { fractal } from './noise'
import { SHIP } from './Ship'
import { MIST, SHOWER, WIDE, stepMist, stepShower } from './weather'

/**
 * The shower (`weather.ts`), seen. From far off a grey cloud on legs of rain, from
 * inside it streaks of it falling past, and afterwards the rainbow, which is where
 * one is: opposite the sun, whichever way he goes. None of it for a visitor who
 * asked for less motion. The mist is stepped here too, and is `Scenery.tsx`'s to draw.
 */

const REDUCED = window.matchMedia('(prefers-reduced-motion: reduce)').matches
const uOn = uniform(0)
const uHere = uniform(0)
const uBow = uniform(0)
/** The cloud's underside, and no higher: the frame ends ten degrees up. */
const BASE = 19

function curtain() {
  const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false })
  const u = uv().x
  const v = uv().y
  // Legs, wide and narrow, leaning and drifting, thinning to the sea.
  const legs = fractal(vec3(u.mul(9).add(v.mul(0.25)), time.mul(0.05), 2.2), 2)
  const fall = fractal(vec3(u.mul(120), v.mul(1.6).add(time.mul(0.9)), 5.5), 1)
  m.colorNode = tone([0.17, 0.27, 0.36], [0.075, 0.055, 0.12])
  // Gone as he comes up to it, or he would ride through a wall.
  const far = smoothstep(16, 46, cameraPosition.distance(positionWorld))
  // No edge to it: it thins where the eye only grazes it.
  const round = smoothstep(0.05, 0.6, abs(dot(normalize(positionLocal.xz), normalize(positionWorld.xz.sub(cameraPosition.xz)))))
  m.opacityNode = smoothstep(-0.35, 0.3, legs).mul(0.4).add(fall.mul(0.16)).add(0.1).mul(mix(float(0.35), float(1), v)).mul(far).mul(round).mul(uOn).mul(1.25)
  return m
}

function cloud() {
  const parts: THREE.BufferGeometry[] = []
  for (let k = 0; k < 15; k++) {
    const a = k * 2.4, r = Math.sqrt(k / 15) * WIDE * 0.86
    parts.push(new THREE.IcosahedronGeometry(1, 2).scale(13 + (k % 4) * 2.4, 3.6 + ((k * 3) % 5) * 0.9, 12 + (k % 3) * 2.5).translate(Math.cos(a) * r, BASE + 1.6 + (k % 3), Math.sin(a) * r))
  }
  const pos: number[] = [], nor: number[] = []
  for (const g of parts) {
    pos.push(...(g.attributes.position!.array as Float32Array))
    nor.push(...(g.attributes.normal!.array as Float32Array))
    g.dispose()
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3))
  const m = new THREE.MeshBasicNodeMaterial({ transparent: true, fog: false })
  const up = normalize(positionWorld.sub(cameraPosition)).y
  // Two greys, the lighter where it is round and high.
  const y = attribute<'vec3'>('normal', 'vec3').y
  m.colorNode = mix(tone([0.13, 0.2, 0.28], [0.06, 0.045, 0.1]), tone([0.42, 0.47, 0.55], [0.3, 0.12, 0.15]), smoothstep(0.1, 0.2, y))
  m.opacityNode = uOn.mul(0.94).mul(oneMinus(smoothstep(0.35, 0.6, up)))
  return { geometry, material: m }
}

/** Streaks in a box that goes with the camera, each falling for ever. */
const DROPS = PHONE ? 420 : 800
const BOX = [22, 11, 22] as const
function drops() {
  const pos: number[] = [], seed: number[] = [], idx: number[] = []
  let q = 5
  const rand = () => (q = (q * 16807) % 2147483647) / 2147483647
  for (let i = 0; i < DROPS; i++) {
    const s = [rand(), rand(), rand()]
    for (const [x, y] of [[-1, 0], [1, 0], [1, 1], [-1, 1]]) { pos.push(x!, y!, 0); seed.push(...s) }
    idx.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3)
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  geometry.setAttribute('seed', new THREE.Float32BufferAttribute(seed, 3))
  geometry.setIndex(idx)
  const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false })
  const s = attribute<'vec3'>('seed', 'vec3')
  const at = attribute<'vec3'>('position', 'vec3')
  const wrap = (k: THREE.Node<'float'>, eye: THREE.Node<'float'>, size: number) => fract(k.sub(eye.div(size))).sub(0.5).mul(size).add(eye)
  const x = wrap(s.x, cameraPosition.x, BOX[0]), z = wrap(s.z, cameraPosition.z, BOX[2])
  const fast = s.x.mul(3).add(12)
  const y = wrap(s.y.sub(time.mul(fast).div(BOX[1])), cameraPosition.y, BOX[1])
  // Faces him, and thinner the nearer it is, or one goes past like a plank.
  const dx = x.sub(cameraPosition.x), dz = z.sub(cameraPosition.z)
  const d = dx.mul(dx).add(dz.mul(dz)).sqrt().max(0.4)
  const w = at.x.mul(clamp(d.mul(0.0011), 0.0022, 0.012))
  const h = at.y.mul(s.z.mul(0.25).add(0.38))
  m.positionNode = vec3(x.add(dz.div(d).mul(w)).add(h.mul(0.12)), y.add(h), z.sub(dx.div(d).mul(w)))
  m.colorNode = tone([0.72, 0.86, 0.95], [0.5, 0.38, 0.55])
  // As many as it is raining, one by one.
  m.opacityNode = smoothstep(0, 0.08, uHere.mul(1.08).sub(fract(s.x.mul(7.3).add(s.y)))).mul(0.42).mul(smoothstep(0.7, 2.2, d))
  return { geometry, material: m }
}

function bow() {
  const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false })
  const v = uv().y // across the band: 0 inside
  const hump = (c: number, w: number) => smoothstep(c - w, c, v).mul(oneMinus(smoothstep(c, c + w, v)))
  const col = vec3(1, 0.12, 0.08).mul(hump(0.82, 0.2)).add(vec3(0.95, 0.6, 0.06).mul(hump(0.64, 0.2)))
    .add(vec3(0.12, 0.8, 0.22).mul(hump(0.46, 0.2))).add(vec3(0.08, 0.32, 1).mul(hump(0.3, 0.19))).add(vec3(0.4, 0.1, 0.8).mul(hump(0.16, 0.16)))
  const patchy = sin(uv().x.mul(9)).mul(0.12).add(0.88)
  m.colorNode = col.mul(uBow).mul(patchy).mul(0.5)
  // An arc and not a RingGeometry: its uv runs along and across.
  const N = 72, IN = 84, OUT = 93
  const pos: number[] = [], uvs: number[] = [], idx: number[] = []
  for (let i = 0; i <= N; i++) {
    const a = (i / N) * Math.PI
    for (const [r, k] of [[IN, 0], [OUT, 1]] as const) { pos.push(Math.cos(a) * r, Math.sin(a) * r, 0); uvs.push(i / N, k) }
    if (i < N) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2)
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2))
  geometry.setIndex(idx)
  return { geometry, material: m }
}

export function Rain() {
  const made = useMemo(() => REDUCED ? null : ({
    legs: { geometry: new THREE.CylinderGeometry(WIDE * 0.92, WIDE * 0.86, BASE + 1, 40, 1, true).translate(0, (BASE + 1) / 2, 0), material: curtain() },
    cloud: cloud(), drops: drops(), bow: bow(),
  }), [])
  const cell = useRef<THREE.Group>(null)
  const near = useRef<THREE.Mesh>(null)
  const arc = useRef<THREE.Mesh>(null)

  // Development: `__rain(t)` is a shower that many seconds in, over him, and `__mist(t)`
  // a bank of mist.
  useEffect(() => {
    if (!import.meta.env.DEV) return
    ;(window as unknown as { __mist: (t: number) => void }).__mist = (t) => { MIST.t = t }
    ;(window as unknown as { __rain: (t: number) => void }).__rain = (t) => {
      SHOWER.t = -1e-9
      stepShower(SHOWER, 1e-6, SHIP.pos.x, SHIP.pos.z, () => 0.62)
      for (let i = 0; i < t * 30; i++) stepShower(SHOWER, 1 / 30, SHIP.pos.x, SHIP.pos.z, () => 0.5)
    }
  }, [])

  useFrame(({ camera }, delta) => {
    if (!made) return
    if (STAGE.open) stepShower(SHOWER, Math.min(delta, 0.05), SHIP.pos.x, SHIP.pos.z, Math.random)
    if (STAGE.open) stepMist(MIST, Math.min(delta, 0.05), SHOWER.on > 0 || SHOWER.bow > 0 || SHIP.tube, SHIP.inside || SHIP.tube, Math.random)
    uOn.value = SHOWER.on
    uHere.value = SHIP.inside || SHIP.tube ? 0 : SHOWER.here
    uBow.value = SHOWER.bow * (1 - dusk())
    if (cell.current) {
      cell.current.visible = SHOWER.on > 0.01
      cell.current.position.set(SHOWER.x, 0, SHOWER.z)
    }
    if (near.current) near.current.visible = uHere.value > 0.01
    const a = arc.current
    if (a) {
      a.visible = uBow.value > 0.01
      const d = Math.hypot(SUN.x, SUN.z)
      a.position.set(camera.position.x - (SUN.x / d) * 260, -52, camera.position.z - (SUN.z / d) * 260)
      a.rotation.y = Math.atan2(SUN.x, SUN.z)
    }
  })
  if (!made) return null
  return (
    <>
      <group ref={cell} visible={false} userData={{ soon: true }}>
        <mesh geometry={made.cloud.geometry} material={made.cloud.material} frustumCulled={false} renderOrder={3.1} />
        <mesh geometry={made.legs.geometry} material={made.legs.material} frustumCulled={false} renderOrder={3.2} />
      </group>
      <mesh ref={near} visible={false} geometry={made.drops.geometry} material={made.drops.material} frustumCulled={false} renderOrder={6} userData={{ soon: true }} />
      <mesh ref={arc} visible={false} geometry={made.bow.geometry} material={made.bow.material} frustumCulled={false} renderOrder={3} userData={{ soon: true }} />
    </>
  )
}
