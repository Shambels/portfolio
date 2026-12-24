import { useRef, type ReactNode } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three/webgpu'
import { PHONE, STAGE } from './device'
import { INK } from './toon'

/** What has its outline. Not a mark in `userData`: a component that writes that as
 *  a prop is handed a new one every time it renders, and its mesh was outlined
 *  again each time, for as long as the world was open. */
const INKED = new WeakSet<THREE.Object3D>()

/** A mesh that can take an outline: lit, opaque, one-sided, not skinned or
 *  instanced, and not already inked. */
function inkable(o: THREE.Object3D): o is THREE.Mesh {
  const m = o as THREE.Mesh
  if (!m.isMesh || INKED.has(m) || m.userData.ink) return false
  if ((m as unknown as THREE.SkinnedMesh).isSkinnedMesh || (m as unknown as THREE.InstancedMesh).isInstancedMesh) return false
  if (!m.geometry?.attributes.normal) return false
  // The board draws its own outline beside itself (`OUTLINE` in `Ship.tsx`).
  if (m.parent?.getObjectByName('outline')) return false
  const mat = m.material as THREE.Material
  if (Array.isArray(mat) || !(mat as THREE.MeshStandardNodeMaterial).isMeshStandardNodeMaterial) return false
  return !mat.transparent && mat.side === THREE.FrontSide
}

/** How far off a phone stops drawing an outline, from the camera to whatever
 *  the mesh belongs to. Past it a line is a fraction of a pixel and a whole
 *  second draw of the mesh: thirty of the spawn's hundred and twenty. */
const FAR = 110
const _at = new THREE.Vector3()

/**
 * Inks every inkable mesh under it, including the ones whose model arrives
 * later: models load behind `Suspense`, so it looks again every half second
 * and a mesh is inked once. The outline is a child of the mesh it
 * outlines, so it moves, hides and unmounts with it.
 */
export function Ink({ children }: { children: ReactNode }) {
  const group = useRef<THREE.Group>(null!)
  const next = useRef(0)
  const edges = useRef<THREE.Mesh[]>([])
  useFrame(({ camera }) => {
    const now = performance.now()
    if (STAGE.open && now < next.current) return
    next.current = now + 500
    const found: THREE.Mesh[] = []
    group.current.traverse((o) => { if (inkable(o)) found.push(o) })
    for (const m of found) {
      const edge = new THREE.Mesh(m.geometry, (m.material as THREE.Material).userData.ink as THREE.Material | undefined ?? INK)
      edge.userData.ink = true
      edge.raycast = () => {}
      INKED.add(m)
      m.add(edge)
      edges.current.push(edge)
    }
    if (PHONE) {
      edges.current = edges.current.filter((e) => e.parent)
      for (const e of edges.current) {
        // A landmark seen from afar is inked as what it is drawn with there
        // (`distant` in `Landmarks`), and one with moving parts is not after.
        e.material = ((e.parent as THREE.Mesh).material as THREE.Material).userData.ink as THREE.Material | undefined ?? INK
        e.visible = _at.setFromMatrixPosition(e.matrixWorld).distanceTo(camera.position) < FAR
      }
    }
  })
  return <group ref={group}>{children}</group>
}
