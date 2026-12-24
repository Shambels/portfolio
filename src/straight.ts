import * as THREE from 'three/webgpu'
import { renderOutput, vec4 } from 'three/tsl'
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

/** What the screen shows for a colour of light: the curve and the sRGB that
 *  every material ends in here. */
export const onScreen = (light: THREE.Node<'vec3'>): THREE.Node<'vec3'> =>
  (renderOutput(vec4(light, 1), THREE.ACESFilmicToneMapping, THREE.SRGBColorSpace) as unknown as THREE.Node<'vec4'>).rgb

/** For a material whose colours are the screen's already: Memojo's print, which
 *  is a photograph of one. */
export const asIs = (mat: THREE.Material): void => { mat.userData.asIs = true }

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

/** Where an instance stands goes to the shader as an attribute, everywhere, which is
 *  what three does past the size of a uniform buffer. Under it the buffer's length
 *  and number are in the shader's text, so every kind of plant on every isle had a
 *  shader of its own for the same bark. */
;(THREE.NodeBuilder.prototype as unknown as { getUniformBufferLimit: () => number }).getUniformBufferLimit = () => 0

/** Before the renderer's `init`, which is when WebGL2 decides on its own
 *  anti-aliasing, and by whether the canvas is what is drawn to. */
export function straight(r: THREE.Renderer): void {
  r.toneMapping = THREE.NoToneMapping
  r.outputColorSpace = THREE.LinearSRGBColorSpace
  const proto = THREE.NodeMaterial.prototype as unknown as {
    userData: { glow?: boolean; asIs?: boolean }
    setupOutput: (builder: THREE.NodeBuilder, output: THREE.Node) => THREE.Node
  }
  const own = proto.setupOutput
  proto.setupOutput = function (builder, output) {
    const light = own.call(this, builder, output) as THREE.Node<'vec4'>
    if (this.userData.asIs) return light
    // Opaque on its way through: `renderOutput` takes a colour to have its alpha
    // in it already and divides it out, which turned the spray grey. A glow's
    // is no part of how it is blended any more, so there it does go in.
    return vec4(onScreen(this.userData.glow ? light.rgb.mul(light.a) : light.rgb), light.a)
  }
}
