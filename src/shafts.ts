import * as THREE from 'three/webgpu'
import { Fn, Loop, exp, float, getViewPosition, interleavedGradientNoise, min, rtt, screenCoordinate, uniform, uv, vec3, vec4 } from 'three/tsl'
import { airAt } from './shade'
import { MISTY } from './hour'

/**
 * Light in the air: a walk from the eye to whatever is there, asking at each step whether the
 * sun gets to it (`shade.ts`'s own map). Where a crown or a cliff keeps it off there is a dark
 * in the haze, and beside that a shaft. The haze is thicker low down, and in the mist.
 *
 * At half size, begun a different part of a step along at each pixel, and smoothed by whoever
 * reads it.
 */
const STEPS = 24
const REACH = 60

export function shafts(depth: THREE.TextureNode, camera: THREE.PerspectiveCamera) {
  const inverse = uniform(camera.projectionMatrixInverse), world = uniform(camera.matrixWorld)
  const eye = uniform(new THREE.Vector3()).onRenderUpdate((_, self) => { self.value.setFromMatrixPosition(camera.matrixWorld) })
  const walk = Fn(() => {
    const d = depth.sample(uv()).r
    const to = world.mul(vec4(getViewPosition(uv(), d, inverse), 1)).xyz.sub(eye).toVar()
    const long = to.length().toVar()
    const way = to.div(long).toVar()
    const go = min(long, REACH).div(STEPS).toVar()
    const along = interleavedGradientNoise(screenCoordinate.xy).mul(go).toVar()
    const sum = float(0).toVar()
    Loop(STEPS, () => {
      const p = eye.add(way.mul(along)).toVar()
      const haze = exp(p.y.max(0).mul(-0.085)).mul(0.85).add(0.15).mul(exp(along.mul(-0.018)))
      sum.addAssign(airAt(p as unknown as THREE.Node<'vec3'>).mul(haze).mul(go))
      along.addAssign(go)
    })
    return vec4(vec3(exp(sum.mul(-0.03).mul(MISTY.mul(1.6).add(1))).oneMinus()), 1)
  })()
  return rtt(walk as never, null, null, { type: THREE.HalfFloatType, depthBuffer: false }).setResolutionScale(0.5)
}
