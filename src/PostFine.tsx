import { useEffect, useMemo } from 'react'
import * as THREE from 'three/webgpu'
import { useFrame, useThree } from '@react-three/fiber'
import { Fn, If, Loop, cameraFar, cameraNear, emissive, float, getViewPosition, interleavedGradientNoise, min, mix, mrt, output, pass, perspectiveDepthToViewZ, renderOutput, screenCoordinate, screenSize, screenUV, select, smoothstep, uniform, vec2, vec3, vec4 } from 'three/tsl'
import { ao } from 'three/addons/tsl/display/GTAONode.js'
import { denoise } from 'three/addons/tsl/display/DenoiseNode.js'
import { bloom } from 'three/addons/tsl/display/BloomNode.js'
import { fxaa } from 'three/addons/tsl/display/FXAANode.js'
import { STAGE } from './device'
import { level, sunDir, tone } from './hour'
import { FRAME } from './Post'
import { CARVED } from './relief'
import { RUSH } from './rush'
import { shafts } from './shafts'

/**
 * High definition's frame. `Post`'s chain, with two things worked out from how far off each
 * pixel is: how closed in it is (ground-truth ambient occlusion, at half size and smoothed),
 * and how much lit air there is in front of it (`shafts.ts`). And a glow from half the frame's
 * width rather than a quarter.
 *
 * What is closed in goes toward violet and not toward black, as every other shadow here does.
 */
const CLOSED = vec3(0.3, 0.24, 0.42)
/** The light in the air. */
const BEAM = tone([1.0, 0.72, 0.42], [0.95, 0.36, 0.17], [0.11, 0.17, 0.27])
const MUCH = level(0.3, 0.5, 0.5)

/** Nothing where it is not a number: that is not less than, more than or the same as anything,
 *  and `max` is allowed to hand it back. */
const sound = (c: THREE.Node<'vec3'>, most: number) => {
  const one = (v: THREE.Node<'float'>) => select(v.greaterThan(0), min(v, most), float(0))
  return vec4(one(c.r), one(c.g), one(c.b), 1)
}

export default function PostFine() {
  const gl = useThree((s) => s.gl)
  const scene = useThree((s) => s.scene)
  const camera = useThree((s) => s.camera)

  const pipeline = useMemo(() => {
    const scenePass = pass(scene, camera)
    scenePass.setMRT(mrt({ output, emissive }))
    const seen = scenePass.getTextureNode('output')
    const depth = scenePass.getTextureNode('depth')

    const shut = ao(depth, null as never, camera as THREE.PerspectiveCamera)
    shut.resolutionScale = 0.5
    shut.radius.value = 0.9
    shut.thickness.value = 1.2
    shut.distanceExponent.value = 1.4
    shut.samples.value = 16
    const smooth = denoise(shut.getTextureNode() as never, depth, null as never, camera as THREE.PerspectiveCamera)
    smooth.radius.value = 6

    // One pixel in either that is not a number, which a normal of no length or a root of less than
    // nothing is enough for, and the blur has it over the whole frame: black, for as long as
    // whatever it is on is in sight.
    const glow = bloom(sound(scenePass.getTextureNode('emissive').rgb as unknown as THREE.Node<'vec3'>, 40) as never, 1.25, 0.8, 0)
    glow.setResolutionScale(0.5)

    const air = shafts(depth as never, camera as THREE.PerspectiveCamera)
    const inverse = uniform((camera as THREE.PerspectiveCamera).projectionMatrixInverse)
    const world = uniform(camera.matrixWorld)

    const picture = Fn(() => {
      const c = vec4(seen).toVar()
      If(RUSH.greaterThan(0.01), () => {
        const off = screenUV.sub(vec2(0.5, 0.52))
        const much = smoothstep(0.19, 0.66, off.length()).mul(RUSH).mul(0.26)
        Loop(9, ({ i }) => { c.addAssign(seen.sample(screenUV.sub(off.mul(much).mul(i.toFloat().add(1).div(9))))) })
        c.divAssign(10)
      })
      // Not on what is far, where a pixel is metres across, nor on the sky.
      const far = perspectiveDepthToViewZ(depth.r, cameraNear, cameraFar).negate()
      const open = mix((smooth as unknown as THREE.Node<'vec4'>).r, float(1), smoothstep(45, 95, far))
      c.rgb.mulAssign(mix(CLOSED, vec3(1), open.clamp(0, 1).pow(1.5)))

      // Four reads a texel apart, or its half size and its scatter would both show.
      const lit = float(0).toVar()
      const step = vec2(2).div(screenSize)
      for (const [x, y] of [[-0.75, -0.75], [0.75, -0.75], [-0.75, 0.75], [0.75, 0.75], [0, 0]] as const) lit.addAssign(air.sample(screenUV.add(step.mul(vec2(x, y)))).r)
      const at = getViewPosition(screenUV, float(0.5), inverse)
      const way = world.mul(vec4(at, 0)).xyz.normalize()
      // Brighter toward the light, as dust is.
      const toward = way.dot(sunDir).mul(0.5).add(0.5)
      c.rgb.addAssign(BEAM.mul(lit.div(5)).mul(toward.pow(2.5).mul(0.85).add(0.22)).mul(MUCH))
      return sound(c.rgb as unknown as THREE.Node<'vec3'>, 400)
    })()

    const r = gl as unknown as THREE.Renderer
    const p = new THREE.RenderPipeline(r)
    p.outputColorTransform = false
    // A grain finer than anything in it, against the steps a wide soft light would come in.
    const grain = interleavedGradientNoise(screenCoordinate.xy).sub(0.5).div(255)
    p.outputNode = (fxaa(renderOutput(picture.add(glow))) as unknown as THREE.Node<'vec4'>).add(grain)

    FRAME.draw = () => p.render()
    FRAME.build = () => scenePass.compileAsync(r)
    return p
  }, [gl, scene, camera])

  useEffect(() => { CARVED.post = true; return () => pipeline.dispose() }, [pipeline])
  useFrame(() => { if (STAGE.open) pipeline.render() }, 1)
  return null
}
