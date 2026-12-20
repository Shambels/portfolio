import { useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three/webgpu'
import { PROP_SETS } from './plateau'
import { LANDMARKS } from './world'

/**
 * Builds the world's shaders before they are needed, on a phone.
 *
 * A material is compiled on the frame it is first drawn, and each landmark has
 * a few of its own, so the first time one came into view the world stopped: 0.4
 * to 0.7 s at Tablo, RAG Lab and Memojo with the processor held to a quarter.
 * And again on arriving, because what is near is drawn with a second set of
 * materials, highlighted (`Landmarks`). Never on the second visit.
 *
 * So once every landmark's model is in, all of it is built while the visitor
 * rides: what is in the scene, seen or not, and the highlighted set that is not
 * in it yet (`userData.hot`). `compileAsync` does it a stage at a time and gives
 * the thread back between objects, as it does for `Shutter`.
 *
 * A phone only. A computer draws through `Post`, into targets `compileAsync`
 * does not know about, and what it built would not be what is drawn.
 */
export function Warm() {
  const gl = useThree((s) => s.gl) as unknown as THREE.Renderer
  const scene = useThree((s) => s.scene)
  const done = useRef(false)

  useFrame(({ camera }) => {
    if (done.current || PROP_SETS.size < LANDMARKS.length) return
    done.current = true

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
    const first = gl.compileAsync(scene, camera)
    for (const o of culled) o.frustumCulled = true
    first.then(() => gl.compileAsync(ahead, camera, scene)).catch(() => {})
    // And the page a landmark opens, which the first one of the visit had to
    // fetch and start up on the frame it was reached.
    import('./routes/case-study').catch(() => {})
  })

  return null
}
