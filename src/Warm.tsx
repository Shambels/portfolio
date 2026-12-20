import { Children, Suspense, useEffect, useRef, useState, type ReactNode } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three/webgpu'
import { useGLTF } from './gltf'
import { PROP_SETS } from './plateau'
import { PHONE } from './device'
import { SHIP, surfboardUrl, surferUrl } from './Ship'
import { LANDMARKS } from './world'

/** A layer no camera sees. What is being made ready stands on it. */
const BACKSTAGE = 1
/** How long he has the world to himself before the rest starts, ms: the frames
 *  his own shaders take, and a moment for the run to begin. */
const HEAD_START = 400
/** And between one part of the rest and the next. */
const APART = 120
/** And the longest anything stays out of sight, seconds, ready or not. A model
 *  that never arrives must not keep the other seven with it. */
const AT_MOST = 12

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
 * Everything that is not in front of the visitor when the world opens, on a
 * phone: it comes after him, and is shown when it is ready.
 *
 * All of it used to be made at once, so he waited behind eight landmarks on the
 * horizon and a second isle behind his back: their meshes, and above all their
 * shaders, because a material is compiled on the frame it is first drawn. And
 * each landmark has a few that only it uses, so the first time one came close
 * the world stopped for half a second, and again for the highlighted set that a
 * near one is drawn with (`Landmarks`). Never on the second visit.
 *
 * So his isle, the sea and him are drawn first. Then the rest is mounted on a
 * layer nothing draws, and built there: what is in the scene, seen or not, and
 * the highlighted set that is not in it yet (`userData.hot`). `compileAsync`
 * gives the thread back between objects, as it does for `Shutter`. Then it is
 * let onto the stage, all at once, and costs nothing new to draw.
 *
 * `now` is for a link to a landmark: that visitor is standing in front of it.
 *
 * A phone only. A computer draws through `Post`, into targets `compileAsync`
 * does not know about, and what it built would not be what is drawn.
 */
export function Later({ now, children }: { now: boolean; children: ReactNode }) {
  // How many of them are mounted: one at a time, so that no frame makes them all.
  const parts = Children.toArray(children)
  const all = parts.length
  const [on, setOn] = useState(now ? all : 0)
  const gl = useThree((s) => s.gl) as unknown as THREE.Renderer
  const scene = useThree((s) => s.scene)
  const group = useRef<THREE.Group>(null)
  const shown = useRef(now)
  const built = useRef(false)
  const waited = useRef(0)

  const show = () => {
    if (shown.current) return
    shown.current = true
    group.current?.traverse((o) => o.layers.set(0))
  }

  useEffect(() => {
    if (!now) return
    setOn(all)
    show()
  }, [now, all])

  useEffect(() => {
    if (!on || on >= all) return
    const id = setTimeout(() => setOn((n) => n + 1), APART)
    return () => clearTimeout(id)
  }, [on, all])

  useFrame(({ camera }, dt) => {
    if (!on || !group.current) return
    if (!shown.current) {
      // Every frame, because models and outlines are still arriving.
      group.current.traverse((o) => o.layers.set(BACKSTAGE))
      if ((waited.current += dt) > AT_MOST) show()
    }
    if (built.current || on < all || PROP_SETS.size < LANDMARKS.length) return
    built.current = true

    const seeing = camera.clone() as THREE.PerspectiveCamera
    seeing.layers.enable(BACKSTAGE)
    const culled: THREE.Object3D[] = []
    const ahead = new THREE.Group()
    const seen = new Set<string>()
    scene.traverse((o) => {
      if (o.frustumCulled) { o.frustumCulled = false; culled.push(o) }
      const mesh = o as THREE.Mesh
      const hot = mesh.isMesh && (mesh.material as THREE.Material).userData?.hot as THREE.Material | undefined
      if (!hot) return
      // One of each shader: the material, and which attributes it is given.
      const key = hot.uuid + Object.keys(mesh.geometry.attributes).join()
      if (seen.has(key)) return
      seen.add(key)
      const twin = new THREE.Mesh(mesh.geometry, hot)
      twin.frustumCulled = false
      ahead.add(twin)
    })
    // What is compiled is gathered before the first `await`, so culling is back
    // on before anything draws. One that fails is built when it is first drawn,
    // as all of them were.
    const first = gl.compileAsync(scene, seeing)
    for (const o of culled) o.frustumCulled = true
    first.catch(() => {}).then(() => {
      show()
      return gl.compileAsync(ahead, seeing, scene)
    }).catch(() => {})
    // And the page a landmark opens, which the first one of the visit had to
    // fetch and start up on the frame it was reached.
    import('./routes/case-study').catch(() => {})
  })

  if (!on) return <Suspense fallback={null}><Arrived then={() => setOn((n) => n || 1)} /></Suspense>
  return <group ref={group}>{parts.slice(0, on)}</group>
}

/** Suspends until he and his board are in, the same cached files his own
 *  component reads, and then says so. */
function Arrived({ then }: { then: () => void }) {
  useGLTF(surferUrl)
  useGLTF(surfboardUrl)
  useEffect(() => {
    const id = setTimeout(then, HEAD_START)
    return () => clearTimeout(id)
    // Once: `then` is a new function every render and means the same.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  return null
}
