import { Suspense, useEffect, useRef, useState } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three/webgpu'
import { PHONE, STAGE } from './device'
import { useGLTF } from './gltf'
import palmUrl from './models/palm.glb?url'
import { PROP_SETS } from './plateau'
import { SHIP, pirateUrl, surfboardUrl, surferUrl } from './Ship'
import { LANDMARKS } from './world'
import type { ShipModel } from './WorldGate'

/** The longest it stays shut, seconds, ready or not: a file that never arrives
 *  must not keep the rest with it. */
const AT_MOST = 15

/** Whether he has been within `within` of a point yet. Once he has, it stays:
 *  what was made for it is made. A computer does not wait, and nor does what a
 *  link opened on (`now`). */
export function useClose(x: number, z: number, within: number, now = false): boolean {
  const [close, setClose] = useState(!PHONE || now)
  useFrame(() => {
    if (!close && Math.hypot(SHIP.pos.x - x, SHIP.pos.z - z) < within) setClose(true)
  })
  return close
}

/**
 * A phone's curtain: the world is made behind it, whole, and then it goes up.
 *
 * What a world costs is its first seconds. Every shader is built once, and an
 * iPhone builds each in the middle of a frame whatever it is asked, so whoever
 * was let in early spent five to ten seconds in a world that stopped and
 * started. Nothing can be done in those seconds that is worth having, so they
 * are spent on a picture that does not stop (`Curtain` in `WorldGate`): moved
 * by the browser's compositor, which neither this thread nor the GPU's holds up.
 *
 * And they are fewer. Nothing is drawn meanwhile, so nothing is waiting on a
 * frame. Once every file is in, one frame of everything is drawn, with nothing
 * culled, and that is what builds the shaders: not `compileAsync`, which gives
 * the thread back between one and the next, to nobody here, and leaves WebKit
 * the last part of each for when something is first drawn with it. When the GPU
 * says it has finished that frame, and another, what is left is an ordinary one.
 *
 * A phone only. A computer is fast enough to be let straight in.
 */
export function Opening({ model, onFiles, onOpen }: { model: ShipModel; onFiles: () => void; onOpen: () => void }) {
  const gl = useThree((s) => s.gl) as unknown as THREE.Renderer
  const scene = useThree((s) => s.scene)
  const camera = useThree((s) => s.camera)
  const [arrived, setArrived] = useState(false)
  const started = useRef(false)
  const waited = useRef(0)

  const open = () => {
    if (STAGE.open) return
    STAGE.open = true
    onOpen()
    // And the page a landmark opens, which the first one of the visit had to
    // fetch and start up on the frame it was reached.
    import('./routes/case-study').catch(() => {})
  }

  useFrame((_, dt) => {
    if (STAGE.open) return
    if ((waited.current += dt) > AT_MOST) return open()
    if (started.current || !arrived || PROP_SETS.size < LANDMARKS.length) return
    started.current = true
    onFiles()

    // WebGPU's, which WebGL2 has nothing like: there the frames are the wait.
    const queue = (gl as unknown as { backend: { device?: GPUDevice } }).backend.device?.queue
    const frame = () => new Promise((r) => requestAnimationFrame(r))

    void (async () => {
      // Two frames, for what was mounted on this one to be inked (`Ink`).
      await frame()
      await frame()

      // Each landmark's highlighted self is the same shader, but three works
      // that out, and it takes a moment that would be the one he arrives in.
      // And what is hidden only until he rides (`soon`) or is nearer (`Ink`)
      // would be others.
      const ahead = new THREE.Group()
      const culled: THREE.Object3D[] = []
      const hidden: THREE.Object3D[] = []
      const seen = new Set<string>()
      scene.traverse((o) => {
        if (o.frustumCulled) { o.frustumCulled = false; culled.push(o) }
        if ((o.userData.soon || o.userData.ink) && !o.visible) { o.visible = true; hidden.push(o) }
        const mesh = o as THREE.Mesh
        const hot = mesh.isMesh && (mesh.material as THREE.Material).userData?.hot as THREE.Material | undefined
        if (!hot) return
        const key = hot.uuid + Object.keys(mesh.geometry.attributes).join()
        if (seen.has(key)) return
        seen.add(key)
        const twin = new THREE.Mesh(mesh.geometry, hot)
        twin.frustumCulled = false
        ahead.add(twin)
      })
      scene.add(ahead)
      try {
        gl.render(scene, camera)
      } finally {
        scene.remove(ahead)
        for (const o of culled) o.frustumCulled = true
        for (const o of hidden) o.visible = false
      }
      await queue?.onSubmittedWorkDone()
      await frame()
      gl.render(scene, camera)
      await queue?.onSubmittedWorkDone()
      // What failed is built when it is next drawn, as all of it was.
    })().catch(() => {}).then(open)
  })

  return arrived ? null : <Suspense fallback={null}><Arrived model={model} then={() => setArrived(true)} /></Suspense>
}

/** Suspends until the craft and the palms are in, the same cached files their
 *  own components read, and then says so. He and his board are asked for
 *  whichever it is, so they are waited for too. */
function Arrived({ model, then }: { model: ShipModel; then: () => void }) {
  useGLTF(surferUrl)
  useGLTF(surfboardUrl)
  useGLTF(palmUrl)
  useGLTF(model === 'boat' ? pirateUrl : surferUrl)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(then, [])
  return null
}
