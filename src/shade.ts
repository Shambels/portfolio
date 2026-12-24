import * as THREE from 'three/webgpu'
import { Fn, Loop, float, interleavedGradientNoise, mix, oneMinus, positionWorld, screenCoordinate, shadow, smoothstep, step, texture, uniform, vec2, vec3, vec4, vertexColor, vogelDiskSample } from 'three/tsl'
import { HD } from './device'
import { SUN } from './hour'

/**
 * High definition's shadows: a real map of them, taken every frame from where the light is,
 * over the forty metres round whoever is looking. Past that the ground has the ones that
 * were painted on it (`cast.ts`), and between the two they are mixed.
 *
 * The light it is taken from is this one and not the scene's own, which is sixteen degrees
 * up and at dusk four: from there a palm's shadow is thirty metres long and the isle is in
 * the shadow of its own hill. `cast.ts` settled how long a shadow is here, and this is as long.
 * The scene's light is handed the same one, for what is lit by it.
 */

const REACH = 42
const SIZE = 3072
/** How soft: metres either side of an edge. */
const SOFT = 0.13
const TAPS = 12

export const CASTER = new THREE.DirectionalLight()
CASTER.castShadow = true
const S = CASTER.shadow
S.mapSize.set(SIZE, SIZE)
S.camera.left = S.camera.bottom = -REACH
S.camera.right = S.camera.top = REACH
S.camera.near = 1
S.camera.far = 170
S.bias = -0.0007
S.normalBias = 0.05
// Once a frame, and not again for the reflection.
S.autoUpdate = false
;(S as unknown as { filterNode: unknown }).filterNode = Fn(({ depthTexture, shadowCoord }: { depthTexture: THREE.DepthTexture; shadowCoord: THREE.Node<'vec3'> }) => {
  const turn = interleavedGradientNoise(screenCoordinate.xy).mul(6.2832)
  const sum = float(0).toVar()
  Loop(TAPS, ({ i }: { i: THREE.Node<'int'> }) => {
    const at = shadowCoord.xy.add(vogelDiskSample(i, float(TAPS), turn).mul(SOFT / (REACH * 2)))
    sum.addAssign((texture(depthTexture, at) as unknown as { compare: (z: THREE.Node) => THREE.Node<'float'> }).compare(shadowCoord.z))
  })
  return sum.div(TAPS)
})

/** The map itself, made here and not by three when it first has something to shade: the light in
 *  the air (`shafts.ts`) reads it, and is written before that. */
const MAP = new THREE.RenderTarget(HD ? SIZE : 1, HD ? SIZE : 1)
MAP.depthTexture = new THREE.DepthTexture(HD ? SIZE : 1, HD ? SIZE : 1)
MAP.depthTexture.compareFunction = THREE.LessEqualCompare
MAP.depthTexture.minFilter = MAP.depthTexture.magFilter = THREE.LinearFilter

/** Where the map is over, and past which there is none. */
const uMid = uniform(new THREE.Vector2())
const uOn = uniform(0)
const taken = HD ? (shadow(CASTER) as unknown as THREE.Node<'float'>) : null

if (taken) (taken as unknown as { setupRenderTarget: () => unknown }).setupRenderTarget = () => ({ shadowMap: MAP, depthTexture: MAP.depthTexture })

const uMatrix = uniform(S.matrix)
/** Whether the sun gets to a point in the air: one read, and yes past the map. */
export function airAt(p: THREE.Node<'vec3'>): THREE.Node<'float'> {
  const c = uMatrix.mul(vec4(p, 1)).xyz
  const there = (texture(MAP.depthTexture!, vec2(c.x, c.y.oneMinus())).level(float(0)) as unknown as { compare: (z: THREE.Node) => THREE.Node<'float'> }).compare(c.z.sub(0.001))
  const edge = c.xy.sub(0.5).abs()
  return mix(there, float(1), step(0.49, edge.x.max(edge.y))) as unknown as THREE.Node<'float'>
}

/** How much of the sun gets to a place, 0 to 1; `baked` is what is painted on it. */
export function sunAt(baked: THREE.Node<'float'> = float(0)): THREE.Node<'float'> {
  const far = smoothstep(REACH * 0.78, REACH * 0.96, positionWorld.xz.sub(uMid).length()).max(oneMinus(uOn))
  return mix(taken!, oneMinus(baked), far) as unknown as THREE.Node<'float'>
}
/** The scene's own light casts by the same map. */
export function lend(light: THREE.DirectionalLight) {
  light.castShadow = true
  ;(light.shadow as unknown as { shadowNode: unknown }).shadowNode = sunAt()
}

/** Something that is a light, so that it glows in the frame as one: what there is of its
 *  colour over an ordinary white goes to the glow as well (`PostFine.tsx`). By day most of
 *  them have none. */
export function gleam<M extends THREE.MeshBasicNodeMaterial>(m: M, much = 0.6): M {
  if (!HD) return m
  const c = (m.colorNode ?? (m.vertexColors ? vertexColor() : vec3(m.color.r, m.color.g, m.color.b))) as THREE.Node<'vec3'>
  ;(m as unknown as { emissiveNode: THREE.Node }).emissiveNode = c.rgb.sub(0.55).max(0).mul(much)
  return m
}

const _x = new THREE.Vector3(), _y = new THREE.Vector3(), _z = new THREE.Vector3(), _p = new THREE.Vector3()
const UP = new THREE.Vector3(0, 1, 0)
/** Puts it over `at`, a whole number of texels from where it was, or every edge crawls. */
export function follow(at: THREE.Vector3) {
  // As long as they are painted (`LONG` in `cast.ts`), whatever the hour.
  _z.set(SUN.x, 0, SUN.z).normalize().multiplyScalar(1.1)
  _z.y = 1
  _z.normalize()
  _x.crossVectors(UP, _z).normalize()
  _y.crossVectors(_z, _x)
  const step = (REACH * 2) / SIZE
  const u = Math.round(at.dot(_x) / step) * step, v = Math.round(at.dot(_y) / step) * step, w = at.dot(_z)
  _p.set(0, 0, 0).addScaledVector(_x, u).addScaledVector(_y, v).addScaledVector(_z, w)
  CASTER.target.position.copy(_p)
  CASTER.position.copy(_p).addScaledVector(_z, 85)
  CASTER.target.updateMatrixWorld()
  CASTER.updateMatrixWorld()
  uMid.value.set(at.x, at.z)
  uOn.value = 1
  S.needsUpdate = true
}

/** Before the renderer draws anything. A shadow is drawn with every material's own shape and
 *  whatever it leaves out; three asks its colour for that too, which here has the shadows in
 *  it, and a map cannot be read while it is being drawn. What is cut out says so by its
 *  `maskNode`. */
export function shadows(r: THREE.Renderer) {
  r.shadowMap.enabled = true
  r.shadowMap.type = THREE.PCFShadowMap
  const proto = Object.getPrototypeOf(Object.getPrototypeOf(r)) as { _getShadowNodes?: (m: THREE.NodeMaterial) => unknown }
  const holder = (typeof proto._getShadowNodes === 'function' ? proto : r) as typeof proto
  const own = holder._getShadowNodes!
  holder._getShadowNodes = function (m) {
    const c = m.colorNode
    m.colorNode = null
    try { return own.call(this, m) } finally { m.colorNode = c }
  }
}
