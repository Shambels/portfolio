import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three/webgpu'
import { abs, attribute, instanceIndex, oneMinus, positionWorld, sin, smoothstep, time, uniform, uv, vec3 } from 'three/tsl'
import { LIGHTS } from './cast'
import { HD } from './device'
import { SUN, dusk } from './hour'
import { hutDeck } from './hut'
import { swell } from './Scenery'
import { SHIP } from './Ship'
import { footing, ground, overWater, plateau } from './world'

/**
 * What light does that `cast.ts` cannot paint beforehand: the lamps lying on the
 * water at dusk, a streak each toward whoever is looking, and the patch of shade
 * under whatever moves.
 */

const REDUCED = window.matchMedia('(prefers-reduced-motion: reduce)').matches
const T = time.mul(REDUCED ? 0 : 1)
const _o = new THREE.Object3D()
const NOTHING = new THREE.Matrix4().makeScale(0, 0, 0)

/** Under each animal, written by `Wildlife` every frame it moves them: where, on
 *  what, and how big. */
const MOST = 72
export const FEET = new Float32Array(MOST * 4)
let taken = 0
/** So many of them for somebody to write. */
export function feet(n: number): number {
  const from = taken
  taken += n
  if (import.meta.env.DEV) console.assert(taken <= MOST, `Glimmer.tsx: ${taken} animals and room for ${MOST}`)
  return from
}

const uDusk = uniform(0)

function Streaks() {
  const mesh = useRef<THREE.InstancedMesh>(null)
  const { geometry, material } = useMemo(() => {
    const geometry = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2)
    const material = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })
    const across = abs(uv().x.sub(0.5)).mul(2)
    const along = abs(uv().y.sub(0.5)).mul(2)
    // Broken into rungs by the chop, each going its own way.
    const at = positionWorld.x.mul(3.1).add(positionWorld.z.mul(4.3)).add(instanceIndex.toFloat())
    const rung = sin(at.add(T.mul(2.1))).add(sin(at.mul(1.73).sub(T.mul(3.4)))).mul(0.5)
    const wide = oneMinus(along).mul(0.75).add(0.25)
    material.colorNode = vec3(1.7, 0.66, 0.2)
      .mul(oneMinus(smoothstep(wide.mul(0.5), wide, across.add(rung.mul(0.2)))))
      .mul(smoothstep(-0.35, 0.1, rung).mul(0.85).add(0.15))
      .mul(oneMinus(along.mul(along))).mul(uDusk)
    return { geometry, material }
  }, [])
  useFrame(({ camera }) => {
    const m = mesh.current
    if (!m) return
    uDusk.value = dusk()
    m.visible = uDusk.value > 0.02
    if (!m.visible) return
    LIGHTS.forEach((l, i) => {
      const dx = l.x - camera.position.x, dz = l.z - camera.position.z
      const d = Math.hypot(dx, dz)
      const up = Math.max(camera.position.y, 0.3)
      // Where the water would show it if it were glass.
      const k = up / (up + Math.max(l.y, 0.2))
      const x = camera.position.x + dx * k, z = camera.position.z + dz * k
      if (d > 170 || !overWater(x, z)) return m.setMatrixAt(i, NOTHING)
      _o.position.set(x, 0.03, z)
      _o.rotation.set(0, Math.atan2(dx, dz), 0)
      // Rough water draws it out toward him, the more the flatter he looks.
      const flat = Math.min((d * k) / up, 14)
      _o.scale.set(Math.min(0.24 + d * 0.008, 0.9) * l.s ** 0.5, 1, Math.min(0.8 + flat * 1.3 * l.s ** 0.5, d * 0.45))
      _o.updateMatrix()
      m.setMatrixAt(i, _o.matrix)
    })
    m.instanceMatrix.needsUpdate = true
  })
  return <instancedMesh ref={mesh} args={[geometry, material, LIGHTS.length]} frustumCulled={false} renderOrder={2} userData={{ soon: true }} />
}

/** His own shadow, laid over the ground it is on. */
const GRID = 5
function Patches() {
  const his = useRef<THREE.Mesh>(null)
  const theirs = useRef<THREE.InstancedMesh>(null)
  const { sheet, disc, dark, soft, strength } = useMemo(() => {
    const strength = uniform(1)
    const r = () => attribute<'vec2'>('uv', 'vec2').sub(0.5).length().mul(2)
    const shade = (k: THREE.Node<'float'>) => {
      const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })
      m.colorNode = vec3(0.025, 0.02, 0.07)
      m.opacityNode = k
      return m
    }
    return {
      sheet: new THREE.PlaneGeometry(1, 1, GRID, GRID).rotateX(-Math.PI / 2),
      disc: new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
      dark: shade(oneMinus(smoothstep(0.35, 1, r())).mul(0.5).mul(strength)),
      soft: shade(oneMinus(smoothstep(0.3, 1, r())).mul(0.5)),
      strength,
    }
  }, [])
  const rest = useMemo(() => (sheet.attributes.position as THREE.BufferAttribute).array.slice(), [sheet])
  useFrame((state) => {
    const m = his.current
    if (m) {
      const { x, y, z } = SHIP.pos
      // Lying away from the sun, longer afoot than riding, and gone as he goes up.
      const a = Math.atan2(-SUN.x, -SUN.z), sa = Math.sin(a), ca = Math.cos(a)
      const long = SHIP.walking ? 2.3 : 2.6, wide = SHIP.walking ? 0.75 : 1.5
      const floor = (px: number, pz: number) => overWater(px, pz) && plateau(px, pz) < 0.02
        ? Math.max(sea(px, pz, state.clock.elapsedTime), 0.02)
        : SHIP.walking ? Math.max(footing(px, pz), ground(px, pz)) : Math.max(plateau(px, pz), ground(px, pz), hutDeck(px, pz))
      const up = Math.max(y - floor(x, z), 0)
      m.visible = !SHIP.saucer && !SHIP.inside && !SHIP.tube
      strength.value = (overWater(x, z) ? 0.55 : 1) * (1 - THREE.MathUtils.smoothstep(up, 1.6, 6))
      if (m.visible) {
        const p = sheet.attributes.position as THREE.BufferAttribute
        for (let i = 0; i < p.count; i++) {
          const u = rest[i * 3]! * wide, v = (rest[i * 3 + 2]! + (SHIP.walking ? 0.17 : 0.1)) * long
          const wx = x + ca * u + sa * v, wz = z - sa * u + ca * v
          p.setXYZ(i, wx, floor(wx, wz) + 0.02, wz)
        }
        p.needsUpdate = true
      }
    }
    const t = theirs.current
    if (!t) return
    for (let i = 0; i < MOST; i++) {
      const r = FEET[i * 4 + 3]!
      if (r <= 0) { t.setMatrixAt(i, NOTHING); continue }
      _o.position.set(FEET[i * 4]! + r * 0.35, FEET[i * 4 + 1]! + 0.015, FEET[i * 4 + 2]! - r * 0.35)
      _o.rotation.set(0, Math.atan2(-SUN.x, -SUN.z), 0)
      _o.scale.set(r * 2.4, 1, r * 3.4)
      _o.updateMatrix()
      t.setMatrixAt(i, _o.matrix)
    }
    t.instanceMatrix.needsUpdate = true
  })
  return (
    <>
      <mesh ref={his} geometry={sheet} material={dark} frustumCulled={false} renderOrder={1.5} userData={{ soon: true }} />
      <instancedMesh ref={theirs} args={[disc, soft, MOST]} frustumCulled={false} renderOrder={1.5} />
    </>
  )
}
/** The part of the sea that is there to lie on: the chop is painted. */
const sea = (x: number, z: number, t: number) => { const s = swell(x, z, REDUCED ? 0 : t); return s.y - s.cy }

export function Glimmer() {
  // In high definition the shade under them is their own (`shade.ts`).
  return <><Streaks />{HD ? null : <Patches />}</>
}
