import { useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three/webgpu'
import { abs, attribute, cameraPosition, clamp, cross, dot, float, fract, mix, normalWorld, normalize, oneMinus, positionWorld, sin, smoothstep, time, vec3 } from 'three/tsl'
import { BREAK, PACE, REACH, ROUND, TUBE, point, shape, waveAt, world, type Point, type Shape, type Wave } from './barrel'
import { PHONE } from './device'
import { sunDir, tone } from './hour'
import { fractal } from './noise'
import { ALONG, CORE, EYE, GONE_BY, RUSH } from './rush'
import { SHIP } from './Ship'

/**
 * The big wave, drawn (`barrel.ts`): one sheet that goes up its back, over its crest,
 * out along the lip, back in under it, down the wall and out over the flat, with the
 * white water that comes off it. Filled in here on the CPU off the same section the
 * ride goes round, and only while there is one to see: it is up nearly half the time,
 * and costs more than the rest of a frame's arithmetic put together. There is none
 * for a visitor who asked for less motion.
 */

const REDUCED = window.matchMedia('(prefers-reduced-motion: reduce)').matches
const SEEN = 620
const RIBS = PHONE ? 110 : 168
/** And on a phone, from `FAR` metres off, which is most of the world. Not through the
 *  telescope. */
const FAR_RIBS = 40
const FAR = 200
const PUFFS = PHONE ? 70 : 150
const STREAKS = PHONE ? 90 : 170

const SLOWED = new WeakSet<object>()
/** Holds every clock in the world to `PACE`: r3f hands each frame's time out of this
 *  one, both as `delta` and as `elapsedTime`, so there is nothing else to slow. */
export function Slow() {
  const clock = useThree((s) => s.clock)
  useMemo(() => {
    const own = clock.getDelta
    if (SLOWED.has(clock)) return
    SLOWED.add(clock)
    clock.getDelta = function () {
      const d = own.call(this)
      this.elapsedTime -= d * (1 - PACE.k)
      return d * PACE.k
    }
  }, [clock])
  return null
}

const DEEP = tone([0.008, 0.17, 0.29], [0.014, 0.036, 0.085])
const FACE = tone([0.012, 0.3, 0.4], [0.024, 0.07, 0.13])
/** With the light coming through the top of it. */
const GLASS = tone([0.07, 0.62, 0.58], [0.05, 0.2, 0.235])
const WHITE = tone([0.9, 0.96, 0.99], [0.46, 0.39, 0.6])
const GLOW = tone([0.2, 0.42, 0.24], [0.85, 0.24, 0.09], [0.02, 0.34, 0.36])

function water() {
  const m = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide, transparent: true })
  const how = attribute<'vec4'>('how', 'vec4')
  const eye = normalize(positionWorld.sub(cameraPosition))
  const edge = (e: number, x: THREE.Node<'float'>, w = 0.03) => smoothstep(e - w, e + w, x)
  const up = how.y
  const round = how.w
  const l = positionWorld.x.mul(BREAK.ax).add(positionWorld.z.mul(BREAK.az))
  const s = positionWorld.x.mul(BREAK.dx).add(positionWorld.z.mul(BREAK.dz))
  // Drawn up the face, the way the water is going; and from inside, at speed, drawn
  // out along it instead, going by.
  const drawn = fractal(vec3(l.mul(0.17).add(up.mul(1.1)), round.mul(9).sub(time.mul(0.35)), 3.3), 2)
  const by = l.mul(ALONG.x.mul(BREAK.ax).add(ALONG.z.mul(BREAK.az))).add(GONE_BY)
  const past = fractal(vec3(by.mul(0.045), round.mul(17), 8.1), 2)
  const inRush = smoothstep(0.05, 0.5, RUSH)
  const strands = mix(drawn, past, inRush)
  let col: THREE.Node<'vec3'> = mix(DEEP, FACE, edge(0.24, up.add(strands.mul(0.16)), 0.05))
  col = mix(col, GLASS, edge(0.68, up.add(strands.mul(0.2)), 0.07).mul(0.85))
  // Looked at against the sun it lights up.
  col = col.add(GLOW.mul(clamp(dot(eye, sunDir), 0, 1).pow(1.5)).mul(smoothstep(0.35, 1, up)))
  // The roof and the wall of the pipe by how much of the sky is through them.
  col = col.mul(mix(float(1), abs(dot(normalWorld, sunDir)).mul(0.45).add(0.72), 0.9))
  const line = (n: THREE.Node<'float'>, at: number, w: number) => oneMinus(smoothstep(w * 0.4, w, abs(n.sub(at))))
  col = mix(col, WHITE, line(strands, 0.08, 0.035).mul(0.36))
  // Finer ones over those, only in there.
  const fine = fractal(vec3(by.mul(0.09), round.mul(46), 1.7), 1)
  col = mix(col, WHITE, line(fine, 0.12, 0.05).mul(inRush).mul(0.3))
  // The white of it, torn.
  const torn = fractal(vec3(l.mul(0.75).add(by.mul(inRush).mul(0.2)), positionWorld.y.mul(0.2).add(time.mul(0.35)), s.mul(0.3)), 2)
  const foam = edge(0.5, how.x.add(torn.mul(0.8).mul(oneMinus(how.x).mul(0.85).add(0.15))), 0.05)
  col = mix(col, mix(WHITE.mul(0.7), WHITE, edge(0.04, torn, 0.05)), foam)
  m.colorNode = col
  m.opacityNode = smoothstep(0.03, 0.5, positionWorld.y).max(how.z)
  return m
}

function sheet(ribs: number) {
  const g = new THREE.BufferGeometry()
  const n = (ribs + 1) * ROUND
  for (const [name, size] of [['position', 3], ['how', 4]] as const) {
    const a = new THREE.BufferAttribute(new Float32Array(n * size), size)
    a.setUsage(THREE.DynamicDrawUsage)
    g.setAttribute(name, a)
  }
  const idx: number[] = []
  for (let i = 0; i < ribs; i++) for (let k = 0; k < ROUND - 1; k++) {
    const a = i * ROUND + k, b = a + ROUND
    idx.push(a, a + 1, b, a + 1, b + 1, b)
  }
  g.setIndex(idx)
  g.computeVertexNormals()
  return g
}

/** Air and spray going by the camera, in the pipe: a crowd of short lines round it,
 *  each longer the faster it is, wrapped over and over along the way he is going. */
function streaks() {
  const N = STREAKS
  const pos: number[] = [], seed: number[] = [], idx: number[] = []
  let q = 11
  const rand = () => (q = (q * 16807) % 2147483647) / 2147483647
  for (let i = 0; i < N; i++) {
    const s = [rand(), rand(), rand()]
    for (const [x, y] of [[-1, 0], [1, 0], [1, 1], [-1, 1]]) { pos.push(x!, y!, 0); seed.push(...s) }
    idx.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3)
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('seed', new THREE.Float32BufferAttribute(seed, 3))
  g.setIndex(idx)
  const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false })
  const s = attribute<'vec3'>('seed', 'vec3')
  const at = attribute<'vec3'>('position', 'vec3')
  const side = normalize(cross(ALONG, vec3(0, 1, 0)))
  const a = s.x.mul(Math.PI * 2)
  const far = 34
  const ahead = fract(s.z.sub(GONE_BY.mul(s.y.mul(0.5).add(0.9)).div(far))).mul(far).sub(1)
  const r = s.y.mul(4.4).add(1.5)
  const long = RUSH.mul(2.6).add(0.3).mul(s.x.mul(0.8).add(0.6))
  const out = side.mul(sin(a.add(Math.PI / 2))).add(vec3(0, 1, 0).mul(sin(a)))
  // Its width goes round the pipe, so it is edge on to nobody in the middle of it.
  const wide = side.mul(sin(a)).sub(vec3(0, 1, 0).mul(sin(a.add(Math.PI / 2))))
  m.positionNode = EYE.add(CORE).add(out.mul(r)).add(ALONG.mul(ahead.add(at.y.mul(long)))).add(wide.mul(at.x).mul(s.z.mul(0.012).add(0.006)))
  m.colorNode = WHITE
  m.opacityNode = RUSH.mul(0.5).mul(smoothstep(far, far * 0.6, ahead)).mul(smoothstep(-0.5, 2, ahead)).mul(s.y.mul(0.6).add(0.4))
  return { geometry: g, material: m }
}

const _w: Wave = { on: 0, p: 0, b: 0, q: 0 }
const _c: Shape = { h: 0, r: 0, hollow: 0, over: 0, spent: 0 }
const _p: Point = { s: 0, y: 0, skin: 0 }
const _o = new THREE.Object3D()
const _xz = { x: 0, z: 0 }
const _view = new THREE.Frustum()
const _pv = new THREE.Matrix4()
/** All of it, spray and the long back of it included, wherever it has got to. */
const _all = new THREE.Sphere(new THREE.Vector3(), Math.hypot(REACH, 60))
const NOTHING = new THREE.Matrix4().makeScale(0, 0, 0)
const smooth = THREE.MathUtils.smoothstep
/** A number a puff keeps, whichever frame it is asked. */
const lot = (i: number) => { const v = Math.sin(i * 127.1) * 43758.55; return v - Math.floor(v) }

export function Break() {
  const all = useRef<THREE.Group>(null)
  const face = useRef<THREE.Mesh>(null)
  const puffs = useRef<THREE.InstancedMesh>(null)
  const lines = useRef<THREE.Mesh>(null)
  const made = useMemo(() => {
    if (REDUCED) return null
    const white = new THREE.MeshBasicNodeMaterial()
    const lit = dot(normalWorld, normalize(sunDir.add(vec3(0, 0.9, 0))))
    white.colorNode = mix(WHITE.mul(0.66), WHITE, smoothstep(0.02, 0.12, lit))
    return { near: sheet(RIBS), far: PHONE ? sheet(FAR_RIBS) : null, sea: water(), white, puff: new THREE.IcosahedronGeometry(1, 2), streaks: streaks() }
  }, [])
  useFrame(({ clock, camera }) => {
    const g = all.current
    if (!g || !made) return
    if (lines.current) lines.current.visible = RUSH.value > 0.02
    const t = clock.elapsedTime
    const w = waveAt(t, _w)
    const off = Math.hypot(SHIP.pos.x - BREAK.x, SHIP.pos.z - BREAK.z)
    g.visible = w.on > 0.01 && off < SEEN
    if (!g.visible) return
    // Nor while it is out of the frame. `Ship` has put the camera where it goes.
    world(w, 0, 0, _xz)
    _all.center.set(_xz.x, 0, _xz.z)
    camera.updateMatrixWorld()
    _view.setFromProjectionMatrix(_pv.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse), camera.coordinateSystem)
    g.visible = _view.intersectsSphere(_all)
    if (!g.visible) return
    const coarse = off > FAR && SHIP.spying === null ? made.far : null
    const sheet = coarse ?? made.near, ribs = coarse ? FAR_RIBS : RIBS
    face.current!.geometry = sheet
    const pos = sheet.attributes.position as THREE.BufferAttribute, how = sheet.attributes.how as THREE.BufferAttribute
    const P = pos.array as Float32Array, H = how.array as Float32Array
    for (let i = 0; i <= ribs; i++) {
      const l = -REACH + (i / ribs) * REACH * 2
      const c = shape(w, l, _c)
      const land = smooth(c.over, 0.75, 1) * (1 - c.spent)
      for (let k = 0; k < ROUND; k++) {
        const n = i * ROUND + k
        point(c, k, _p)
        world(w, l, _p.s, _xz)
        // White water heaves; and where the lip goes in, the flat goes up to meet it.
        const boil = c.spent * c.h * 0.05 * (Math.sin(l * 0.8 + t * 5 + _p.s * 0.7) + Math.sin(l * 0.37 - t * 3.3 + _p.s * 0.4) + 1.4) * smooth(_p.y, 0, 2)
        P[n * 3] = _xz.x
        P[n * 3 + 1] = _p.y + boil
        P[n * 3 + 2] = _xz.z
        const at = Math.exp(-(((_p.s - 2 * c.r) / 1.7) ** 2)) * smooth(-_p.y, -3, 0) * land
        const crest = _p.skin === 0 && _p.s > -3 && c.over > 0.05 ? 0.36 * smooth(_p.s, -3, c.r) : 0
        H[n * 4] = Math.min(1, Math.max(c.spent, at, crest * (0.4 + 0.6 * c.over)))
        H[n * 4 + 1] = c.h > 0.1 ? (_p.y / c.h) * Math.min(c.h / 9, 1) : 0
        // The lip is water wherever it is, however near the sea it has got.
        H[n * 4 + 2] = k >= ROUND * 0.21 && k < ROUND * 0.7 ? smooth(c.over, 0.02, 0.2) * (1 - c.spent) : 0
        H[n * 4 + 3] = k / ROUND
      }
    }
    pos.needsUpdate = how.needsUpdate = true
    sheet.computeVertexNormals()

    // What comes off it: up from where the lip lands, off the crest behind it on the
    // wind it makes, and all over the white water at the end of the pipe.
    const m = puffs.current!
    for (let i = 0; i < PUFFS; i++) {
      const way = i % 2 ? 1 : -1
      const r = lot(i), r2 = lot(i + 400), r3 = lot(i + 900)
      const age = (t * (0.45 + r * 0.4) + r2) % 1
      const kind = i % 5
      const l = way * (w.b + (kind < 3 ? 5 - r3 * (TUBE + 2) : kind === 3 ? 12 - r3 * TUBE : -TUBE - r3 * 34))
      const c = shape(w, l, _c)
      if (Math.abs(l) > REACH || w.b < -4 + r3 * 10 || c.h < 4 || (c.over < 0.7 && kind !== 3 && c.spent < 0.5) || (kind === 3 && c.over < 0.2)) { m.setMatrixAt(i, NOTHING); continue }
      const grow = Math.sin(Math.min(age * 1.25, 1) * Math.PI)
      let s: number, y: number, size: number
      if (kind < 3) { s = 2 * c.r + 0.8 + age * 3.4 * r2; y = 0.3 + Math.sin(age * Math.PI) * (1.6 + r * 4); size = 0.5 + r3 * 1.3 }
      else if (kind === 3) { s = c.r * c.hollow - age * 11; y = c.h - 0.2 + Math.sin(age * 2.4) * 1.5; size = 0.3 + r2 * 0.6 }
      else { s = 14 - r2 * 16; y = 0.36 * c.h * Math.exp(-(((s - 5) / 11) ** 2)) + Math.sin(age * Math.PI) * 2.2; size = 0.8 + r * 1.8 }
      world(w, l, s, _xz)
      _o.position.set(_xz.x, y, _xz.z)
      _o.rotation.set(i, age * 2, 0)
      _o.scale.setScalar(size * grow * w.on)
      _o.updateMatrix()
      m.setMatrixAt(i, _o.matrix)
    }
    m.instanceMatrix.needsUpdate = true
  })
  if (!made) return null
  return (
    <>
      <group ref={all} visible={false} userData={{ soon: true }}>
        <mesh ref={face} geometry={made.near} material={made.sea} frustumCulled={false} renderOrder={2.5} />
        <instancedMesh ref={puffs} args={[made.puff, made.white, PUFFS]} frustumCulled={false} />
      </group>
      <mesh ref={lines} geometry={made.streaks.geometry} material={made.streaks.material} visible={false} frustumCulled={false} renderOrder={7} userData={{ soon: true }} />
    </>
  )
}
