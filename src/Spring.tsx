import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three/webgpu'
import { abs, attribute, float, max, mix, oneMinus, positionLocal, smoothstep, time, uniformArray, uv, vec3 } from 'three/tsl'
import { LIGHTS } from './cast'
import { BENCH, GARDEN, LANTERNS, OUT, POOL, STONE, STONES, TREE, gardenToLocal, gardenToWorld, inGarden, stone, stoneAt } from './garden'
import { dusk, tone } from './hour'
import { Ink } from './Ink'
import { fractal } from './noise'
import { DARK, LEAF, LINEN, OLIVE, PI, Pen, WOOD, kitOf } from './pen'
import { PROP_SETS, hull2d, makeSet } from './plateau'
import { gleam } from './shade'
import { SHIP } from './Ship'
import { HUES } from './stars'
import { HITS, LANDMARKS, SEEN } from './world'

/**
 * The garden at the top of the crag (`garden.ts`), drawn: where the stair comes out,
 * and what the waterfall comes from.
 *
 * The eight stones round the spring are the eight islands, in the order of the route.
 * One is dull until its island has been visited and lit after; stood on, a lit one rings,
 * each a note higher than the last, so that somebody who has been everywhere has a
 * scale to walk round.
 */

const REDUCED = window.matchMedia('(prefers-reduced-motion: reduce)').matches
const T = time.mul(REDUCED ? 0 : 1)
const ROCK = ['#6b665f', '#7b756c', '#5e5a55', '#877f74']

for (const l of LANTERNS) {
  const [x, z] = gardenToWorld(l.x, l.z)
  LIGHTS.push({ x, y: GARDEN.y + 0.75, z, r: 1.05, s: 0.7 })
}

function draw() {
  const p = new Pen(), leaf = new Pen(), pane = new Pen()
  // Round the spring, and either side of where it runs out.
  for (let k = 0; k < 17; k++) {
    const a = (k / 17) * PI * 2
    const way = Math.atan2(OUT.z - POOL.z, OUT.x - POOL.x)
    if (Math.cos(a - way) > 0.95) continue
    p.ball(ROCK[k % 4]!, 0.15 + (k % 3) * 0.025, POOL.x + Math.cos(a) * (POOL.r + 0.02), 0.03, POOL.z + Math.sin(a) * (POOL.r + 0.02), { ry: k * 1.7, s: [1.25, 0.75, 1] }, 0)
  }
  const dx = OUT.x - POOL.x, dz = OUT.z - POOL.z, d = Math.hypot(dx, dz)
  for (let k = 0; k < 6; k++) for (const e of [-1, 1]) {
    const u = (POOL.r + 0.22 + k * 0.34) / d
    if (u > 0.98) continue
    p.ball(ROCK[(k + (e > 0 ? 2 : 0)) % 4]!, 0.09 + ((k * 3 + e) % 3) * 0.018, POOL.x + dx * u - (dz / d) * 0.25 * e, 0.01, POOL.z + dz * u + (dx / d) * 0.25 * e, { ry: k * 2 + e, s: [1.2, 0.8, 1] }, 0)
  }
  // Boulders along the edge, with gaps to look through, and none at the bench, the
  // stream, or the way down.
  for (let k = 0; k < 19; k++) {
    const a = -0.42 + k * 0.196
    const x = Math.cos(a) * (GARDEN.rad - 0.12), z = Math.sin(a) * (GARDEN.rad - 0.12)
    if (Math.abs(x - BENCH.x) < 1.15 || a > 2.75 || Math.hypot(x - OUT.x, z - OUT.z) < 0.7) continue
    p.ball(ROCK[(k * 3) % 4]!, 0.24 + ((k * 7) % 5) * 0.045, x, 0.04, z, { ry: k * 1.3, s: [1.2, 0.85, 0.95] }, 0)
  }
  // Flags, from the stair to the ring and on to the path.
  for (const [x, z, r, t] of [[-1.35, -1.75, 0.34, 0.2], [-1.75, -1.0, 0.3, 1.1], [-2.2, -0.35, 0.33, 2], [-2.95, -0.05, 0.3, 0.6], [-1.75, 0.75, 0.29, 2.6], [-1.45, 1.6, 0.32, 1.7]] as const) {
    p.post(ROCK[Math.round(t * 3) % 4]!, r, r * 0.95, 0.05, 6, x, -0.012, z, { ry: t, s: [1.15, 1, 0.9] })
  }
  // The bench: two stones and a slab of driftwood, a blanket somebody has left.
  for (const e of [-1, 1]) p.box(ROCK[1]!, 0.26, BENCH.h - 0.07, 0.36, BENCH.x + e * 0.52, (BENCH.h - 0.07) / 2, BENCH.z, { ry: e * 0.05 })
  p.box('#a8977c', BENCH.wide, 0.08, 0.42, BENCH.x, BENCH.h - 0.04, BENCH.z).box('#b5694a', 0.4, 0.05, 0.45, BENCH.x + 0.48, BENCH.h + 0.02, BENCH.z, { ry: 0.05 }).box(LINEN, 0.4, 0.052, 0.07, BENCH.x + 0.48, BENCH.h + 0.021, BENCH.z + 0.12, { ry: 0.05 })
  // Stone lanterns.
  for (const l of LANTERNS) {
    p.post(ROCK[2]!, 0.21, 0.16, 0.14, 6, l.x, 0, l.z).post(ROCK[1]!, 0.075, 0.07, 0.42, 6, l.x, 0.12, l.z).post(ROCK[1]!, 0.18, 0.2, 0.07, 6, l.x, 0.54, l.z)
      .post(ROCK[2]!, 0.27, 0.04, 0.2, 6, l.x, 0.86, l.z).ball(ROCK[1]!, 0.05, l.x, 1.08, l.z, undefined, 0)
    for (let k = 0; k < 4; k++) p.box(ROCK[2]!, 0.045, 0.26, 0.045, l.x + Math.cos(k * 1.571 + 0.785) * 0.15, 0.74, l.z + Math.sin(k * 1.571 + 0.785) * 0.15)
    pane.post('#ffffff', 0.11, 0.11, 0.22, 6, l.x, 0.62, l.z)
  }
  // The tree: leaning away from the sea, its crown in flat pads.
  let x = TREE.x, y = -0.05, z = TREE.z
  const lean: [number, number, number][] = [[-0.1, 0.55, -0.05], [0.18, 0.5, -0.16], [0.34, 0.42, -0.22], [0.3, 0.36, -0.1]]
  lean.forEach(([ax, ay, az], k) => {
    const long = Math.hypot(ax, ay, az)
    const m = new THREE.Matrix4().makeRotationFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(ax, ay, az).divideScalar(long))).setPosition(x, y, z)
    p.at.copy(m)
    p.post(k % 2 ? WOOD : DARK, 0.15 - k * 0.028, 0.13 - k * 0.028, long + 0.05, 6)
    p.at.identity()
    x += ax; y += ay; z += az
  })
  for (const [px, py, pz, r, c] of [[0.62, 1.9, -0.45, 0.72, 0], [0.15, 1.62, -0.2, 0.52, 1], [0.98, 1.62, -0.35, 0.5, 2], [0.45, 2.16, -0.62, 0.44, 3], [-0.32, 1.32, 0.05, 0.36, 4]] as const) {
    p.ball(LEAF[c]!, r, TREE.x + px, py, TREE.z + pz, { ry: c * 1.1, s: [1.25, 0.34, 1] }, 1)
  }
  // Grass and a few flowers where nobody walks.
  leaf.sway = 0.25
  for (let k = 0; k < 46; k++) {
    const a = k * 2.4, r = GARDEN.rad * Math.sqrt((k + 0.5) / 46) * 0.97
    const gx = Math.cos(a) * r, gz = Math.sin(a) * r
    if (Math.hypot(gx - POOL.x, gz - POOL.z) < STONE.ring + STONE.r + 0.12 || Math.abs(gx - BENCH.x) < 0.95 && gz > 1.2 || gx < -0.7 && gz < 1.9) continue
    for (let b = 0; b < 5; b++) leaf.post(OLIVE[(k + b) % 5]!, 0.028, 0, 0.2 + ((k * 5 + b) % 4) * 0.05, 3, gx + Math.cos(b * 1.3) * 0.08, 0, gz + Math.sin(b * 1.3) * 0.08, { rx: Math.cos(b * 1.3) * 0.3, rz: -Math.sin(b * 1.3) * 0.3 })
    if (k % 4 === 0) leaf.ball('#e8dcc0', 0.04, gx, 0.27, gz, undefined, 0)
  }
  return { body: p.done()!, leaf: leaf.done(true)!, pane: pane.done()! }
}

/** The stones, in one mesh: which each is, and its colour. */
function ring() {
  const pos: number[] = [], nor: number[] = [], col: number[] = [], who: number[] = []
  const c = new THREE.Color()
  for (let i = 0; i < STONES; i++) {
    const q = stone(i)
    const g = new THREE.CylinderGeometry(STONE.r * 0.94, STONE.r, 0.07, 11).toNonIndexed()
    g.rotateY(i).translate(q.x, 0.02, q.z)
    pos.push(...(g.attributes.position!.array as Float32Array))
    nor.push(...(g.attributes.normal!.array as Float32Array))
    c.set(HUES[LANDMARKS[i]?.landmark ?? ''] ?? '#ffffff')
    for (let k = 0; k < g.attributes.position!.count; k++) { col.push(c.r, c.g, c.b); who.push(i, q.x, q.z) }
    g.dispose()
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3))
  geometry.setAttribute('hue', new THREE.Float32BufferAttribute(col, 3))
  geometry.setAttribute('who', new THREE.Float32BufferAttribute(who, 3))
  return geometry
}

export function Spring() {
  const kit = kitOf()
  const made = useMemo(() => {
    const g = draw()
    const lit = new Array<number>(STONES).fill(0)
    const uLit = uniformArray(lit)
    const w = attribute<'vec3'>('who', 'vec3')
    const on = uLit.element(w.x.add(0.5).toInt()) as unknown as THREE.Node<'float'>
    const own = attribute<'vec3'>('hue', 'vec3')
    const stones = new THREE.MeshStandardNodeMaterial()
    // A ring cut in the top of each, and that is what lights: the more so stood on.
    const r = positionLocal.xz.sub(w.yz).length().div(STONE.r)
    const top = smoothstep(0.045, 0.053, positionLocal.y)
    const cut = max(smoothstep(0.06, 0.02, abs(r.sub(0.66))), smoothstep(0.17, 0.12, r)).mul(top)
    stones.colorNode = mix(vec3(0.17, 0.16, 0.155), mix(vec3(0.07, 0.068, 0.07), own, on.min(1)), cut)
    stones.emissiveNode = own.mul(cut.mul(on).mul(0.85).add(top.mul(max(on.sub(1), 0)).mul(0.35)))

    // The water: still in the spring, and going, in the stream.
    const WATER = tone([0.06, 0.42, 0.42], [0.04, 0.13, 0.18]), LIGHT = tone([0.5, 0.86, 0.84], [0.32, 0.3, 0.45], [0.1, 0.3, 0.38])
    const still = new THREE.MeshBasicNodeMaterial()
    const q = positionLocal
    const rise = q.xz.sub(vec3(POOL.x, 0, POOL.z).xz).length()
    const rings = smoothstep(0.05, 0.01, abs(rise.mul(1.35).sub(T.mul(0.22)).fract().sub(0.5))).mul(oneMinus(smoothstep(0.2, POOL.r, rise))).mul(0.45)
    const glint = smoothstep(0.02, 0.07, fractal(vec3(q.x.mul(2.6), T.mul(0.35), q.z.mul(2.6)), 2)).mul(0.28)
    still.colorNode = mix(WATER, LIGHT, max(rings, glint))
    const running = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false })
    const along = uv().y, side = abs(uv().x.sub(0.5)).mul(2)
    const run = fractal(vec3(uv().x.mul(3), along.mul(7).sub(T.mul(1.5)), 2.7), 2)
    running.colorNode = mix(WATER, LIGHT, smoothstep(-0.02, 0.12, run).mul(0.6).add(smoothstep(0.75, 1, along).mul(0.4)))
    running.opacityNode = oneMinus(smoothstep(0.72, 1, side)).mul(float(0.95))

    const dx = OUT.x - POOL.x, dz = OUT.z - POOL.z, d = Math.hypot(dx, dz)
    const long = d - POOL.r + 0.25
    const stream = new THREE.PlaneGeometry(0.42, long, 1, 6).rotateX(-PI / 2).rotateY(Math.atan2(-dx, -dz))
      .translate(POOL.x + (dx / d) * (POOL.r - 0.15 + long / 2), 0.028, POOL.z + (dz / d) * (POOL.r - 0.15 + long / 2))
    const bulb = new THREE.MeshBasicNodeMaterial()
    bulb.colorNode = tone([0.42, 0.4, 0.35], [2.3, 1.25, 0.42], [2.3, 1.25, 0.42])
    gleam(bulb)
    return {
      ...g, ring: ring(), stones, lit, still, running, stream, bulb,
      pool: new THREE.CircleGeometry(POOL.r, 26).rotateX(-PI / 2).translate(POOL.x, 0.035, POOL.z),
    }
  }, [])

  useEffect(() => {
    const post = (x: number, z: number, r: number) => hull2d(Array.from({ length: 6 }, (_, i) => ({ x: x + Math.cos(i * 1.047) * r, z: z + Math.sin(i * 1.047) * r })))
    PROP_SETS.set('garden', makeSet('garden', GARDEN.x, GARDEN.z, GARDEN.yaw, [], [post(TREE.x, TREE.z, TREE.r), ...LANTERNS.map((l) => post(l.x, l.z, 0.2))], null, 'ice'))
    if (import.meta.env.DEV) console.assert(LANDMARKS.length === STONES, `garden.ts: ${STONES} stones for ${LANDMARKS.length} islands`)
    return () => { PROP_SETS.delete('garden') }
  }, [])

  const stood = useRef(-1)
  useFrame((_, delta) => {
    const { x, y, z } = SHIP.pos
    const here = SHIP.walking && inGarden(x, z, y)
    const under = here ? stoneAt(...gardenToLocal(x, z)) : -1
    for (let i = 0; i < STONES; i++) {
      const l = LANDMARKS[i]
      const seen = !!l && SEEN.has(l.slug)
      // Lit, and past that while it rings.
      const rest = seen ? 0.55 + 0.4 * dusk() : 0
      if (i === under && stood.current !== i) {
        HITS.push(seen ? { kind: 'cite', force: 0.7, note: i } : { kind: 'stone', force: 0.6 })
        if (seen) made.lit[i] = 2.4
      }
      made.lit[i]! += ((i === under && seen ? 1.35 : rest) - made.lit[i]!) * (1 - Math.exp(-delta * 2.2))
    }
    stood.current = under
  })

  return (
    <group position={[GARDEN.x, GARDEN.y, GARDEN.z]} rotation={[0, GARDEN.yaw, 0]}>
      <group userData={{ casts: true }}><Ink><mesh geometry={made.body} material={kit.live} /></Ink></group>
      <mesh geometry={made.leaf} material={kit.soft} />
      <mesh geometry={made.pane} material={made.bulb} />
      <mesh geometry={made.ring} material={made.stones} />
      <mesh geometry={made.pool} material={made.still} />
      <mesh geometry={made.stream} material={made.running} renderOrder={1} />
    </group>
  )
}
