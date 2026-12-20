import * as THREE from 'three/webgpu'
import { mix, renderGroup, renderOutput, uniform, vec4 } from 'three/tsl'
import { POST } from './device'

/**
 * The phone's frame, straight to the canvas for real.
 *
 * `Direct` (`Post.tsx`) was meant to be that, and was not: a `WebGPURenderer`
 * that has tone mapping or a colour space to apply draws into a half-float
 * target of its own first, multisampled, and then copies it across. That is the
 * buffer and the second pass a phone was supposed to be spared. It only goes
 * straight when there is nothing left to apply, so here there is not: every
 * material ends in the tone mapping and the sRGB that the copy used to do.
 *
 * Same curve, same colours. What differs is blending, which is in the screen's
 * own space now and not in light: the beam, the spray and the fall are
 * see-through, and come out a shade different.
 */

/** 1 for the screen. `Shutter` sets 0 for the frame it takes, which has to stay
 *  light: the print is drawn in the world and would be tone mapped twice. A
 *  uniform and not two materials, because three builds one shader for both. */
export const toScreen = uniform(1).setGroup(renderGroup)

/**
 * A glow, which is light added to the picture. Added to one that is already tone
 * mapped it blows out over anything bright, so on a phone it is screened
 * instead: the brighter what is behind it, the less of it there is, which is
 * what the curve did to it. Elsewhere it is what it was.
 */
export function glow<M extends THREE.Material>(mat: M): M {
  if (POST) return mat
  mat.blending = THREE.CustomBlending
  mat.blendSrc = THREE.OneMinusDstColorFactor
  mat.blendDst = THREE.OneFactor
  mat.userData.glow = true
  return mat
}

/** Before the renderer's `init`, which is when WebGL2 decides on its own
 *  anti-aliasing, and by whether the canvas is what is drawn to. */
export function straight(r: THREE.Renderer): void {
  r.toneMapping = THREE.NoToneMapping
  r.outputColorSpace = THREE.LinearSRGBColorSpace
  const proto = THREE.NodeMaterial.prototype as unknown as {
    userData: { glow?: boolean }
    setupOutput: (builder: THREE.NodeBuilder, output: THREE.Node) => THREE.Node
  }
  // And where an instance stands goes to the shader as an attribute, which is
  // what three does past the size of a uniform buffer. Under it the buffer's
  // length and number are in the shader's text, so every kind of plant on every
  // isle had a shader of its own for the same bark.
  ;(THREE.NodeBuilder.prototype as unknown as { getUniformBufferLimit: () => number }).getUniformBufferLimit = () => 0
  const own = proto.setupOutput
  proto.setupOutput = function (builder, output) {
    const light = own.call(this, builder, output) as THREE.Node<'vec4'>
    // Opaque on its way through: `renderOutput` takes a colour to have its alpha
    // in it already and divides it out, which turned the spray grey. A glow's
    // is no part of how it is blended any more, so there it does go in.
    const lit = vec4(this.userData.glow ? light.rgb.mul(light.a) : light.rgb, 1)
    const screen = renderOutput(lit, THREE.ACESFilmicToneMapping, THREE.SRGBColorSpace) as unknown as THREE.Node<'vec4'>
    return vec4(mix(lit.rgb, screen.rgb, toScreen), light.a)
  }
}
