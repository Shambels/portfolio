import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three/webgpu'
import { abs, attribute, cos, mix, oneMinus, positionGeometry, sin, smoothstep, time, uv, vec3 } from 'three/tsl'
import { DOCUMENTS, FOLDERS } from './documents'
import { PHONE } from './device'
import { level } from './hour'
import { Ink } from './Ink'
import { ASKED, COUNT, HEAT, KEPT, OFF, OPEN, TOLD, stepLanterns } from './field'
import { DARK, Pen, WOOD, kitOf } from './pen'
import { GROUND, PROP_SETS, hull2d, makeSet } from './plateau'
import { swell } from './Scenery'
import { SHIP } from './Ship'
import { glow } from './straight'
import { INSTANCE_INK, toon } from './toon'
import { HITS, LANDMARKS, landmarkYaw } from './world'

/**
 * RAG Lab's lanterns, drawn (`field.ts`, which macOS could not tell from this under its own name, is where they are and what they do), and the big one
 * on the island, which has the answer or has not. What the one that opened is called goes to
 * the page, as `pinchs:asked`: names are words, and words are the document's (invariant 2).
 */

const REDUCED = window.matchMedia('(prefers-reduced-motion: reduce)').matches
const T = time.mul(REDUCED ? 0 : 1)
const HOME = LANDMARKS.find((l) => l.landmark === 'rag')

/** A folder's paper: a beach's colours gone pale, and none of them the next one's. */
const PAPERS = ['#e8b04a', '#8fb58a', '#e08a6a', '#7fa9b8', '#d9574a', '#e9d3a0', '#b58a5a', '#8b8fc4', '#a8a59c', '#e79ab0', '#b7c96a', '#cfc4b0']
/** Metres tall, off the water. */
const TALL = 0.86
/** The big one, against the others. */
const BIG = 3.9
const BIG_AT = 1.25

/** One to stand for all: a float, a paper drum with ribs, and a ring at the top it is open at.
 *  `paper` is 1 on the drum. */
function shape() {
  const turned = (p: [number, number][], paper: number) => {
    const g = new THREE.LatheGeometry(p.map(([r, y]) => new THREE.Vector2(r * TALL, y * TALL)), PHONE ? 7 : 10)
    g.setAttribute('paper', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position!.count).fill(paper), 1))
    return g
  }
  const float = turned([[0, -0.08], [0.27, -0.07], [0.29, 0.0], [0.19, 0.04]], 0)
  const drum: [number, number][] = []
  for (let k = 0; k <= 8; k++) { const t = k / 8; drum.push([0.17 + Math.sin(Math.PI * t) ** 0.7 * 0.235, 0.04 + t * 0.8]) }
  const paper = turned(drum, 1)
  const ring = turned([[0.16, 0.82], [0.19, 0.83], [0.19, 0.9], [0.14, 0.9], [0.13, 0.82]], 0)
  const parts = [float, paper, ring]
  const out = new THREE.BufferGeometry()
  for (const name of ['position', 'normal', 'paper'] as const) {
    const all = parts.map((g) => g.attributes[name]!.array as Float32Array)
    const a = new Float32Array(all.reduce((n, x) => n + x.length, 0))
    let at = 0
    for (const x of all) { a.set(x, at); at += x.length }
    out.setAttribute(name, new THREE.BufferAttribute(a, name === 'paper' ? 1 : 3))
  }
  const idx: number[] = []
  let from = 0
  for (const g of parts) { for (const i of g.index!.array) idx.push(i + from); from += g.attributes.position!.count }
  out.setIndex(idx)
  return out
}

const THREADS = KEPT, LINKS = 12

function make() {
  const N = COUNT + 1
  const body = shape()
  const tint = new Float32Array(N * 3), c = new THREE.Color()
  for (let i = 0; i < N; i++) c.set(i === COUNT ? '#f0dcae' : PAPERS[DOCUMENTS[i]![1]]!).toArray(tint, i * 3)
  body.setAttribute('tint', new THREE.InstancedBufferAttribute(tint, 3))
  /** How lit each is, how far through its evening's flicker, and how much there is no answer. */
  const heat = new THREE.InstancedBufferAttribute(new Float32Array(N * 3), 3)
  for (let i = 0; i < N; i++) heat.array[i * 3 + 1] = (i * 2.39996) % 6.2832
  heat.setUsage(THREE.DynamicDrawUsage)
  body.setAttribute('heat', heat)

  const paper = attribute<'float'>('paper', 'float'), own = attribute<'vec3'>('tint', 'vec3'), h = attribute<'vec3'>('heat', 'vec3')
  const up = positionGeometry.y.div(TALL)
  const mat = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide })
  const rib = smoothstep(0.32, 0.5, abs(up.mul(9).fract().sub(0.5))).mul(0.22)
  // Lit low by day, or nobody would see that they are; at dusk each has a light of its own,
  // and the ones he has found are over all of that.
  const flicker = sin(T.mul(2.1).add(h.y)).mul(sin(T.mul(3.7).add(h.y.mul(2)))).mul(0.12).add(1)
  const lit = h.x.mul(level(0.8, 1.1, 1.1)).add(level(0.02, 0.2, 0.2).mul(flicker))
  const flame = mix(own, vec3(1, 0.5, 0.14), 0.5).mul(vec3(1.2, 0.86, 0.6))
  const there = paper.mul(smoothstep(0.95, 0.05, up).mul(0.75).add(0.35)).mul(oneMinus(rib))
  const shining = mix(flame, vec3(0.9, 0.06, 0.04), h.z).mul(lit.max(h.z.mul(0.7))).mul(there)
  // A fifth of it goes to the glow. All of it, from thirty of them at once, was a white-out.
  mat.colorNode = toon(mix(vec3(0.2, 0.12, 0.08), own.mul(oneMinus(rib)), paper)).mul(oneMinus(h.x.min(1).mul(paper).mul(0.35))).add(shining.mul(0.84))
  ;(mat as unknown as { emissiveNode: THREE.Node }).emissiveNode = shining.mul(0.16)

  // What it lays on the water: a round of its own colour, that the chop breaks.
  const pool = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2)
  pool.setAttribute('tint', body.attributes.tint!)
  pool.setAttribute('heat', heat)
  const light = glow(new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }))
  const r = uv().sub(0.5).length().mul(2)
  const broken = sin(uv().y.mul(34).add(T.mul(2.3)).add(h.y)).mul(0.22).add(0.78)
  light.colorNode = flame.mul(oneMinus(r.min(1)).pow(1.7)).mul(broken).mul(h.x.mul(0.3).add(level(0, 0.12, 0.14))).mul(oneMinus(h.z))

  // The ten threads: a strip each, laid by the CPU across the way it is looked at, with what
  // runs along it going to him.
  const thread = new THREE.BufferGeometry()
  const rows = THREADS * (LINKS + 1)
  const pos = new THREE.BufferAttribute(new Float32Array(rows * 2 * 3), 3)
  pos.setUsage(THREE.DynamicDrawUsage)
  const along = new Float32Array(rows * 2 * 2)
  const bright = new THREE.BufferAttribute(new Float32Array(rows * 2), 1)
  bright.setUsage(THREE.DynamicDrawUsage)
  const idx: number[] = []
  for (let k = 0; k < THREADS; k++) for (let j = 0; j <= LINKS; j++) {
    const i = (k * (LINKS + 1) + j) * 2
    along.set([j / LINKS, 0, j / LINKS, 1], i * 2)
    if (j < LINKS) idx.push(i, i + 1, i + 2, i + 1, i + 3, i + 2)
  }
  thread.setAttribute('position', pos)
  thread.setAttribute('uv', new THREE.BufferAttribute(along, 2))
  thread.setAttribute('bright', bright)
  thread.setIndex(idx)
  const silk = glow(new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false }))
  const b = attribute<'float'>('bright', 'float')
  const run = smoothstep(0.82, 1, cos(uv().x.mul(14).sub(T.mul(7)))).mul(1.5).add(0.55)
  const shine = vec3(1, 0.7, 0.32).mul(b).mul(run).mul(oneMinus(abs(uv().y.sub(0.5)).mul(2)).pow(0.7))
  silk.colorNode = shine
  ;(silk as unknown as { emissiveNode: THREE.Node }).emissiveNode = shine.mul(0.12)

  // What comes up out of the one that opens: a page, with writing on it that is not writing.
  const page = new THREE.PlaneGeometry(0.62, 0.84, 1, 1)
  const sheet = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide })
  const line = smoothstep(0.55, 0.62, uv().y.mul(11).fract()).mul(smoothstep(0.1, 0.12, uv().x)).mul(smoothstep(0.9, 0.86, uv().x.add(sin(uv().y.mul(11).floor().mul(4.7)).mul(0.13)))).mul(smoothstep(0.08, 0.1, uv().y)).mul(smoothstep(0.95, 0.93, uv().y))
  const found = smoothstep(0.045, 0.04, abs(uv().y.sub(0.5))).mul(smoothstep(0.08, 0.1, uv().x)).mul(smoothstep(0.94, 0.92, uv().x))
  sheet.colorNode = mix(mix(vec3(0.95, 0.9, 0.78), vec3(1, 0.78, 0.2), found), vec3(0.16, 0.13, 0.16), line.mul(0.8))
  ;(sheet as unknown as { emissiveNode: THREE.Node }).emissiveNode = vec3(1, 0.74, 0.32).mul(level(0.02, 0.06, 0.1))

  // The frame the big one stands in.
  const p = new Pen()
  p.post('#7b756c', 1.9, 1.75, 0.22, 9).post('#6b665f', 1.35, 1.25, 0.2, 9, 0, 0.2, 0)
  const H = BIG_AT + BIG * TALL * 0.9 + 0.5
  for (const x of [-1.62, 1.62]) p.post(x < 0 ? WOOD : '#7f6142', 0.15, 0.12, H, 7, x, 0.1, 0)
  p.box(WOOD, 4.1, 0.2, 0.24, 0, H, 0).box(DARK, 4.7, 0.14, 0.34, 0, H + 0.22, 0)
  p.post(DARK, 0.03, 0.03, H - BIG_AT - BIG * TALL * 0.82, 5, 0, BIG_AT + BIG * TALL * 0.82, 0)
  return { body, mat, heat, pool, light, thread, pos, bright, silk, page, sheet, frame: p.done()! }
}

const _o = new THREE.Object3D()
const _d = new THREE.Vector3(), _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _w = new THREE.Vector3()

export function Lanterns() {
  const made = useMemo(make, [])
  const all = useRef<THREE.InstancedMesh>(null), ink = useRef<THREE.InstancedMesh>(null)
  const pools = useRef<THREE.InstancedMesh>(null), threads = useRef<THREE.Mesh>(null), page = useRef<THREE.Mesh>(null)
  const told = useRef('')
  const drawn = useRef(false)

  useEffect(() => {
    if (!HOME) return
    const ring = (r: number) => Array.from({ length: 9 }, (_, i) => ({ x: Math.cos(i * 0.698) * r, z: Math.sin(i * 0.698) * r }))
    PROP_SETS.set(HOME.slug, makeSet(HOME.slug, HOME.pos[0], HOME.pos[2], landmarkYaw(HOME), [], [hull2d(ring(1.85))], null, 'wood'))
    return () => { PROP_SETS.delete(HOME.slug) }
  }, [])

  useFrame(({ camera, clock }, delta) => {
    if (!HOME || !all.current || !pools.current) return
    const cx = HOME.pos[0], cz = HOME.pos[2]
    const dx = SHIP.pos.x - cx, dz = SHIP.pos.z - cz
    const off = Math.hypot(dx, dz)
    // Out of sight of it they stay as they were.
    if (off > 210 && drawn.current) { if (threads.current) threads.current.visible = false; return }
    drawn.current = true
    const dt = Math.min(delta, 0.05), t = REDUCED ? 0 : clock.elapsedTime
    camera.getWorldDirection(_d)
    const down = !SHIP.walking && !SHIP.inside && (SHIP.saucer || SHIP.pos.y - SHIP.sea < 0.9)
    stepLanterns(dt, dx, dz, Math.hypot(SHIP.vel.x, SHIP.vel.z), Math.atan2(_d.x, _d.z), down, HITS, REDUCED)

    const h = made.heat.array as Float32Array
    let lined = 0
    for (let i = 0; i < COUNT; i++) {
      const [, , x0, z0] = DOCUMENTS[i]!
      const x = cx + x0 + OFF[i * 2]!, z = cz + z0 + OFF[i * 2 + 1]!
      const s = swell(x, z, t)
      const open = OPEN[i]!
      // The rollers lift them; the chop is painted, so that is only a bob, and never under it.
      const sea = s.y - s.cy
      _o.position.set(x, sea + 0.07 + Math.sin(t * 1.2 + i * 1.7) * 0.05 + open * 0.35, z)
      // It leans with the water under it, and turns a little, each its own way.
      _o.rotation.set((s.dz * 1.5 + s.rz) * 0.7, i * 2.4 + Math.sin(t * 0.2 + i) * 0.3, -(s.dx * 1.5 + s.rx) * 0.7)
      _o.scale.setScalar((0.88 + ((i * 7) % 5) * 0.06) * (1 + open * 0.35))
      _o.updateMatrix()
      all.current.setMatrixAt(i, _o.matrix)
      // A line as wide at forty metres as at four is most of a lantern there, so those have none.
      if (Math.hypot(x - camera.position.x, z - camera.position.z) < 34) ink.current?.setMatrixAt(lined++, _o.matrix)
      const heat = HEAT[i]! + open * 0.8
      h[i * 3] = heat
      // On the water as it is drawn, which the chop is only painted on.
      _o.position.y = sea + 0.05
      _o.rotation.set(0, 0, 0)
      _o.scale.setScalar(2.6 + heat * 2)
      _o.updateMatrix()
      pools.current.setMatrixAt(i, _o.matrix)
    }
    // The big one: warm for an answer, red for none.
    _o.position.set(cx, GROUND + BIG_AT, cz)
    _o.rotation.set(0, 0.3, Math.sin(t * 0.7) * 0.02)
    _o.scale.setScalar(BIG)
    _o.updateMatrix()
    all.current.setMatrixAt(COUNT, _o.matrix)
    if (off < 60) ink.current?.setMatrixAt(lined++, _o.matrix)
    pools.current.setMatrixAt(COUNT, _o.matrix.makeScale(0, 0, 0))
    h[COUNT * 3] = TOLD.yes
    h[COUNT * 3 + 2] = TOLD.no
    made.heat.needsUpdate = true
    all.current.instanceMatrix.needsUpdate = pools.current.instanceMatrix.needsUpdate = true
    if (ink.current) { ink.current.count = lined; ink.current.instanceMatrix.needsUpdate = true }

    // The threads, from the top of each of the ten to the middle of him.
    const m = threads.current
    if (m) {
      const p = made.pos.array as Float32Array, b = made.bright.array as Float32Array
      const best = ASKED.mode === 'away' ? [] : ASKED.best
      m.visible = best.length > 0
      for (let q = 0; q < THREADS && m.visible; q++) {
        const i = best[q]
        const on = i === undefined ? 0 : Math.max(HEAT[i]! - 0.4, 0) / 0.6 * (1 - q * 0.05)
        if (i !== undefined) {
          _a.set(cx + DOCUMENTS[i]![2] + OFF[i * 2]!, 0, cz + DOCUMENTS[i]![3] + OFF[i * 2 + 1]!)
          _a.y = swell(_a.x, _a.z, t).y + TALL * 0.85 + OPEN[i]! * 0.9
          _b.copy(SHIP.pos)
          _b.y += SHIP.saucer ? 0 : 0.95
        }
        const sag = _a.distanceTo(_b) * 0.09
        for (let j = 0; j <= LINKS; j++) {
          const u = j / LINKS, at = (q * (LINKS + 1) + j) * 2
          _c.lerpVectors(_a, _b, u)
          _c.y -= Math.sin(Math.PI * u) * sag
          _w.subVectors(_b, _a).cross(_d.subVectors(_c, camera.position)).normalize().multiplyScalar(0.012 + _d.length() * 0.0011)
          p.set([_c.x + _w.x, _c.y + _w.y, _c.z + _w.z, _c.x - _w.x, _c.y - _w.y, _c.z - _w.z], at * 3)
          b[at] = b[at + 1] = on
        }
      }
      made.pos.needsUpdate = made.bright.needsUpdate = true
    }

    // The page out of the nearest.
    const top = ASKED.best[0]
    const g = page.current
    if (g) {
      const open = top === undefined || ASKED.mode !== 'open' ? 0 : OPEN[top]!
      g.visible = open > 0.03
      if (g.visible && top !== undefined) {
        const x = cx + DOCUMENTS[top]![2] + OFF[top * 2]!, z = cz + DOCUMENTS[top]![3] + OFF[top * 2 + 1]!
        // Out to the left of it as he sees it: over it is where the page's own line is.
        _a.set(1, 0, 0).transformDirection(camera.matrixWorld).setY(0).normalize().multiplyScalar(-0.8 * open)
        g.position.set(x + _a.x, swell(x, z, t).y + 0.75 + open * 0.45 + Math.sin(t * 1.3) * 0.04, z + _a.z)
        g.lookAt(camera.position.x, g.position.y, camera.position.z)
        g.scale.setScalar(0.3 + open)
      }
    }

    const say = ASKED.mode === 'open' && top !== undefined ? `${FOLDERS[DOCUMENTS[top]![1]]} · ${DOCUMENTS[top]![0]}` : ASKED.mode === 'none' ? '?' : ''
    if (say !== told.current) {
      told.current = say
      window.dispatchEvent(new CustomEvent('pinchs:asked', { detail: say === '?' ? { none: true } : say ? { name: say, others: ASKED.best.length - 1 } : null }))
    }
  })

  const kit = kitOf()
  if (!HOME) return null
  return (
    <>
      <instancedMesh ref={all} args={[made.body, made.mat, COUNT + 1]} frustumCulled={false} />
      <instancedMesh ref={ink} args={[made.body, INSTANCE_INK, COUNT + 1]} frustumCulled={false} userData={{ ink: true }} />
      <instancedMesh ref={pools} args={[made.pool, made.light, COUNT + 1]} frustumCulled={false} renderOrder={2} />
      <mesh ref={threads} geometry={made.thread} material={made.silk} frustumCulled={false} renderOrder={5} userData={{ soon: true }} />
      <mesh ref={page} geometry={made.page} material={made.sheet} visible={false} userData={{ soon: true }} />
      <group position={[HOME.pos[0], GROUND, HOME.pos[2]]} rotation={[0, landmarkYaw(HOME), 0]} userData={{ casts: true }}>
        <Ink><mesh geometry={made.frame} material={kit.live} /></Ink>
      </group>
    </>
  )
}
