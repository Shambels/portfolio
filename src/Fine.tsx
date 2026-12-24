import { useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three/webgpu'
import { STAGE } from './device'
import { CARVED } from './relief'
import { SHIP } from './Ship'
import { Mists } from './Mists'
import { Thicket } from './Thicket'
import { MIRROR } from './Scenery'
import { SMALL } from './Thicket'
import { follow } from './shade'

/**
 * High definition (`hd.ts`): what is in the world only then. This file is the way into it, and
 * is not downloaded without it. The rest, and which part of it does what:
 *
 *   displacement     cliffs, outcrops, boulders and trunks, cracked — `carve.ts` bakes the
 *                    relief, `relief.ts` reads it, `ground.ts` and `flora.ts` are cut by it
 *   alpha cut-outs   fronds, ferns, broad leaves, grass, vines — `leaves.ts`, `flora.ts`
 *   procedural       rock, moss, sand, turf, bark, and grain in everything made of wood —
 *                    `ground.ts`, `flora.ts` (`stone`, `planed`)
 *   soft shadows     `shade.ts`
 *   occlusion        `PostFine.tsx`, and the glow, from twice the pixels
 *   light in the air `shafts.ts`
 *   reflection       the sea's, of everything on it — `Scenery.tsx`
 *   flow             which way the sea goes round an isle, `carve.ts`; and down the fall
 *   particles        `Mists.tsx`
 *   and more to see  `undergrowth.ts` (where) and `Thicket.tsx`
 */

/** Everything solid casts, and everything lit is cast on: looked over again now and then, as
 *  `Ink` does, for what has arrived since. */
function Shadows() {
  const scene = useThree((s) => s.scene)
  const next = useRef(0)
  const seen = useMemo(() => new WeakSet<THREE.Object3D>(), [])
  useFrame(({ camera }) => {
    const now = performance.now()
    if (!STAGE.open || now > next.current) {
      next.current = now + 600
      scene.traverse((o) => {
        const m = o as THREE.Mesh
        if (!m.isMesh || seen.has(m)) return
        seen.add(m)
        const mat = m.material as THREE.NodeMaterial
        if (Array.isArray(mat) || mat.transparent || mat.side === THREE.BackSide || m.userData.ink || m.userData.sheer) return
        m.castShadow = true
        m.receiveShadow = true
      })
    }
    // Over what he is looking at more than over him: a camera held off him is somewhere else.
    _d.set(0, 0, -1).transformDirection(camera.matrixWorld).setY(0).normalize()
    _a.copy(camera.position).addScaledVector(_d, 26)
    _a.y = Math.max(SHIP.pos.y, 0)
    follow(_a)
    // What is small is on a layer of its own, and not drawn again for the water.
    camera.layers.enable(SMALL)
    MIRROR?.reflector.getVirtualCamera(camera).layers.set(0)
  }, 0.95)
  return null
}
const _a = new THREE.Vector3(), _d = new THREE.Vector3()

export default function Fine() {
  useEffect(() => { CARVED.grown = true }, [])
  return <><Thicket /><Mists /><Shadows /></>
}
