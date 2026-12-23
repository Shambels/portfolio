import { Suspense, useEffect, useRef, useState } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three/webgpu'
import { PHONE, STAGE } from './device'
import { useGLTF } from './gltf'
import { FRAME } from './Post'
import { NOISE } from './noise'
import { cast } from './cast'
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
 * The curtain: the world is made behind it, whole, and then it goes up.
 *
 * What a world costs is its first seconds. Every shader is built once, and
 * whoever was let in before they were spent five to ten seconds in a world that
 * stopped and started. Nothing can be done in those seconds that is worth
 * having, so they are spent on a picture that does not stop (`Curtain` in
 * `WorldGate`): moved by the browser's compositor, which this thread does not
 * hold up. It was a phone's alone until Seb saw the same stutter on a computer.
 *
 * Nothing is drawn meanwhile, so nothing is waiting on a frame. Once every file
 * is in, one frame of everything is drawn, with nothing culled, and that is what
 * builds the shaders, and puts the models and their textures on the GPU. When
 * the GPU says it has finished that frame, and another, what is left is an
 * ordinary one.
 *
 * On a computer they are built first with `compileAsync` (`FRAME.build`), one at
 * a time and on the side, or Chrome's GPU process has a hundred to do in one go
 * and the compositor, which is in it, stops with them. A phone goes straight to
 * the frame: WebKit builds in the middle of whatever else it is doing however it
 * is asked, and leaves the last part of each for when it is first drawn with.
 */
export function Opening({ model, onFiles, onOpen }: { model: ShipModel; onFiles: () => void; onOpen: () => void }) {
  const gl = useThree((s) => s.gl) as unknown as THREE.Renderer
  const scene = useThree((s) => s.scene)
  const [arrived, setArrived] = useState(false)
  const started = useRef(false)
  const waited = useRef(0)

  const open = () => {
    if (STAGE.open) return
    STAGE.open = true
    // Out of patience with `FRAME.build` still going, which has these held.
    gl.setRenderTarget(null)
    gl.setMRT(null)
    onOpen()
    // And the page a landmark opens, which the first one of the visit had to
    // fetch and start up on the frame it was reached.
    import('./routes/case-study').catch(() => {})
  }

  useFrame((_, dt) => {
    if (STAGE.open) return
    if ((waited.current += dt) > AT_MOST) return open()
    if (started.current || !arrived || !NOISE.baked || !LANDMARKS.every((l) => PROP_SETS.has(l.slug))) return
    started.current = true
    onFiles()

    // WebGPU's, which WebGL2 has nothing like: there the frames are the wait.
    const queue = (gl as unknown as { backend: { device?: GPUDevice } }).backend.device?.queue
    const frame = () => new Promise((r) => requestAnimationFrame(r))

    void (async () => {
      // Two frames, for what was mounted on this one to be inked (`Ink`).
      await frame()
      await frame()
      cast(scene)

      // Each landmark's highlighted self is the same shader, but three works
      // that out, and it takes a moment that would be the one he arrives in.
      // And what is hidden only until he rides (`soon`) or is nearer (`Ink`)
      // would be others.
      const ahead = new THREE.Group()
      const seen = new Set<string>()
      scene.traverse((o) => {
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
      // With everything in the scene on show for as long as `f` takes, and no
      // longer: it is put back before anything else runs.
      const whole = <T,>(f: () => T): T => {
        const culled: THREE.Object3D[] = []
        const hidden: THREE.Object3D[] = []
        scene.add(ahead)
        scene.traverse((o) => {
          if (o.frustumCulled) { o.frustumCulled = false; culled.push(o) }
          if ((o.userData.soon || o.userData.ink) && !o.visible) { o.visible = true; hidden.push(o) }
        })
        try {
          return f()
        } finally {
          scene.remove(ahead)
          for (const o of culled) o.frustumCulled = true
          for (const o of hidden) o.visible = false
        }
      }
      // Which there are to build is settled before it first waits, so `whole`
      // is long enough for that too. One that fails is built by the frame.
      if (!PHONE && FRAME.build) await whole(FRAME.build).catch(() => {})
      if (STAGE.open) return // it took longer than anyone should wait
      whole(FRAME.draw)
      await queue?.onSubmittedWorkDone()
      await frame()
      FRAME.draw()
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
