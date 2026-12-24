import { useEffect, useMemo } from 'react'
import * as THREE from 'three/webgpu'
import { normalLocal, positionLocal, positionWorld, smoothstep, vec3, vertexStage } from 'three/tsl'
import { ISLES, type Isle } from './isles'
import { foliage } from './Isle'
import { banana, boulder, fineLibrary, monstera, stone, tuft, vines } from './flora'
import { level } from './hour'
import { fractal } from './noise'
import { PROP_SETS, makeSet } from './plateau'
import { toon } from './toon'
import { thicket } from './undergrowth'

/** The layer of what the sea does not show: grass, pebbles, vapour. */
export const SMALL = 1

/** High definition's planting, drawn (`undergrowth.ts` says where). */

const shapes = () => ({
  tuft: tuft(), monstera: monstera(), banana: banana(), crag: boulder(17, 1.15, 2.1), pebble: boulder(2, 0.7, 4.4),
  // A toadstool: a stalk and a cap, turned.
  cap: new THREE.LatheGeometry([[0, 0], [0.028, 0], [0.02, 0.09], [0.022, 0.15], [0.085, 0.135], [0.092, 0.15], [0.07, 0.185], [0.035, 0.205], [0, 0.21]].map(([x, y]) => new THREE.Vector2(x, y)), 12),
})
let made: ReturnType<typeof shapes> | undefined

/** How the toadstools glow: not by day. */
const GLOWS = level(0.02, 0.55, 1.15)

function looks() {
  const m = foliage() as unknown as Record<'bush' | 'grass' | 'vine' | 'rock', THREE.Material>
  // The gills and the rim of the cap, and spots on it; the stalk a little.
  const cap = new THREE.MeshStandardNodeMaterial()
  const up = normalLocal.y
  const spots = smoothstep(0.12, 0.2, fractal(positionWorld.mul(26), 1))
  cap.colorNode = vec3(0.2, 0.34, 0.42).add(vec3(0.3, 0.25, 0.2).mul(spots))
  cap.emissiveNode = vec3(0.05, 0.85, 0.95).mul(smoothstep(0.35, -0.5, up).mul(0.75).add(spots.mul(0.9)).add(0.1)).mul(GLOWS)
  // Wet at the edge of the sea, and too small to be carved.
  const pebble = new THREE.MeshBasicNodeMaterial()
  const p = vertexStage(positionLocal) as unknown as THREE.Node<'vec3'>, n = (vertexStage(normalLocal) as unknown as THREE.Node<'vec3'>).normalize() as unknown as THREE.Node<'vec3'>
  const s = stone(p, n, 0.05, smoothstep(0.5, 0.2, positionWorld.y) as unknown as THREE.Node<'float'>, vec3(0.3, 0.27, 0.27) as never, vec3(0.62, 0.57, 0.5) as never, vec3(0.2, 0.3, 0.1) as never, 0)
  pebble.colorNode = toon(s.colour, { n: s.n, soft: 0.15 })
  return { ...m, cap, pebble }
}

function Many({ geometry, material, at, still = false }: { geometry: THREE.BufferGeometry; material: THREE.Material; at: THREE.Matrix4[]; still?: boolean }) {
  return at.length ? (
    <instancedMesh args={[geometry, material, at.length]} userData={{ sheer: still }} receiveShadow
      ref={(mesh) => {
        if (!mesh) return
        if (still) mesh.layers.set(SMALL)
        at.forEach((m, k) => mesh.setMatrixAt(k, m))
        mesh.instanceMatrix.needsUpdate = true
        mesh.computeBoundingSphere()
      }} />
  ) : null
}

/** The grass in quarters, so that what is behind him is not drawn. */
const quarters = (isle: Isle, all: THREE.Matrix4[]) => {
  const out: THREE.Matrix4[][] = [[], [], [], [], [], [], [], []]
  for (const m of all) out[Math.min(7, Math.floor(((Math.atan2(m.elements[14] - isle.pos[1], m.elements[12] - isle.pos[0]) + Math.PI) / 6.2832) * 8))]!.push(m)
  return out
}

export function Thicket() {
  const s = (made ??= shapes())
  const m = useMemo(looks, [])
  const all = useMemo(() => ISLES.map((isle) => {
    const t = thicket(isle)
    return { isle, t, tufts: quarters(isle, t.tufts), vines: vines(t.vines, 0.42) }
  }), [])
  useEffect(() => {
    for (const { isle, t } of all) PROP_SETS.set(`crags-${isle.id}`, makeSet(`crags-${isle.id}`, isle.pos[0], isle.pos[1], 0, [], t.walls, null, 'ice'))
    return () => { for (const { isle } of all) PROP_SETS.delete(`crags-${isle.id}`) }
  }, [all])
  const fern = fineLibrary().get('bush_fern')!
  return (
    <>
      {all.map(({ isle, t, tufts, vines: v }) => (
        <group key={isle.id}>
          {/* A blade of grass is not worth a shadow of its own. */}
          {tufts.map((q, k) => <Many key={k} geometry={s.tuft} material={m.grass} at={q} still />)}
          <Many geometry={fern} material={m.bush} at={t.ferns} />
          <Many geometry={s.monstera} material={m.bush} at={t.monsteras} />
          <Many geometry={s.banana} material={m.bush} at={t.bananas} />
          <Many geometry={s.pebble} material={m.pebble} at={t.pebbles} still />
          <Many geometry={s.crag} material={m.rock} at={t.crags} />
          <Many geometry={s.cap} material={m.cap} at={t.caps} still />
          <mesh geometry={v} material={m.vine} />
        </group>
      ))}
    </>
  )
}
