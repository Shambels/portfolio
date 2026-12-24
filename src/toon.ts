import {
  BRDF_Lambert, abs, cameraPosition, clamp, diffuseColor, dot, modelPosition, modelScale,
  normalLocal, normalView, normalWorld, normalize, oneMinus, positionLocal, positionViewDirection,
  positionWorld, smoothstep, uniform, vec3,
} from 'three/tsl'
import * as THREE from 'three/webgpu'
import { HD } from './device'
import { sunAt } from './shade'
import { SHADE as FILL, SUNLIGHT as KEY, SUNNY, sunDir as L, tone } from './hour'

/**
 * The world's light. One function every
 * cel-shaded material ends in, in place of `MeshStandardNodeMaterial`'s
 * physically based lighting.
 *
 * Three tones, not a gradient: shadow, a half-tone just past the terminator,
 * and full sun. The steps are a few hundredths of N·L wide, so they read as
 * edges and still do not crawl. What they add up to is the same sun and the
 * same fill the scene's two lights gave a matte surface — `Scenery.tsx`'s
 * 3.0 of #ffcb92 and 2.1 of #8fa9c9, divided through by π the way three's
 * Lambert does — so a surface in full sun is as bright as it was. The shadow
 * is not: it is pulled toward violet. A darker copy of the surface's own colour
 * reads as dim; a shadow that changes hue reads as a drawing.
 *
 * And a rim: a narrow band of warm light round the silhouette, on the sun's
 * side only, which is what separates a shape from what is behind it when the
 * bands inside it are flat.
 *
 * No PBR, no specular, no environment: `MeshBasicNodeMaterial` plus this, and
 * the lights in the scene are not read at all.
 */

type Vec3 = THREE.Node<'vec3'>
type Float = THREE.Node<'float'>

/** Fill, in shadow: the ambient's 2.1 × #8fa9c9 / π, pulled toward violet. */
const SHADE = tone(FILL.day, FILL.dusk, FILL.night)
/** What full sun adds on top of the fill: 3.0 × #ffcb92 / π. */
const SUNLIGHT = tone(KEY.day, KEY.dusk, KEY.night).mul(SUNNY)
/** A lantern's, on what is right under it: nothing by day. */
const LAMPLIGHT = tone([0, 0, 0], [1.15, 0.5, 0.15], [1.25, 0.56, 0.17])
const RIM = tone([1.0, 0.62, 0.32], [1.1, 0.4, 0.17], [0.17, 0.27, 0.42])

/** A hard step at `edge` that is `w` wide either side — a band edge, drawn. */
export const band = (edge: number, x: Float, w = 0.04): Float => smoothstep(edge - w, edge + w, x)

/**
 * How lit a surface is, in the three tones: 0 shadow, 0.55 half-tone, 1 sun.
 * `twoSided` for a leaf, which is lit through from whichever side the sun is on.
 */
export function lit({ twoSided = false, n = normalWorld as Vec3, soft = 0.03 }: { twoSided?: boolean; n?: Vec3; soft?: number } = {}): Float {
  const d = dot(n, L)
  const ndl = twoSided ? abs(d) : d
  return band(0.01, ndl, soft).mul(0.55).add(band(0.45, ndl, soft).mul(0.45))
}

/**
 * A surface of colour `albedo`, cel-lit. `sunlit` is the colour it turns in the
 * sun, when that is not simply the same colour brighter — a frond is lime where
 * the light comes through it and bottle green where it does not.
 * `spot` is the ground's: what lies on it of shadow and lamplight (`cast.ts`).
 * `glance` is how much of the sun's rim a surface seen edge on takes: none, for
 * one that is flat and wide, where the far half of it is all edge on.
 * `n` and `soft` are high definition's, whose surfaces have a relief of their own: which way
 * this bit of it faces, and how wide the edge of a band is then, or it would be all edges.
 * There the light is also only where the sun gets to (`shade.ts`).
 */
export function toon(albedo: Vec3, { twoSided = false, sunlit, glance = 0.35, spot, n = normalWorld as Vec3, soft }: { twoSided?: boolean; sunlit?: Vec3; glance?: number; n?: Vec3; soft?: number; spot?: { shade: Float; pool: Float } } = {}): Vec3 {
  const on = lit({ twoSided, n, soft })
  const t = HD ? on.mul(sunAt(spot?.shade).mul(0.9).add(0.1)) : spot ? on.mul(oneMinus(spot.shade.mul(0.8))) : on
  const shadow = albedo.mul(SHADE)
  const sun = (sunlit ?? albedo).mul(SHADE.add(SUNLIGHT))
  const facing = dot(n, normalize(cameraPosition.sub(positionWorld)))
  const edge = oneMinus(clamp(twoSided ? abs(facing) : facing, 0, 1))
  const rim = band(0.72, edge, 0.03).mul(band(0.2, dot(n, L), 0.05)).mul(glance)
  const out = shadow.add(sun.sub(shadow).mul(t)).add(RIM.mul(rim))
  return spot ? out.add(albedo.mul(LAMPLIGHT).mul(spot.pool)) : out
}

/* ------------------------------------------------------- everything else lit
 *
 * The isle's materials call `toon()` themselves. Everything else in the world
 * — the landmarks, the hulls, the rider, the board, the stair, the fall — is
 * a `MeshStandardNodeMaterial`, forty-odd of them, many with colour, emissive
 * and opacity graphs of their own that should survive untouched. So the
 * materials stay what they are and only their light changes:
 * `CelLightingModel` replaces the physically based one on the class, and
 * every standard or physical material built after this module loads lights
 * itself in bands. Same numbers as `toon()` — three tones, the violet fill,
 * the warm rim — read off the scene's own two lights, so the ore still glows,
 * the lens still flashes and the proximity tint still lands.
 */

/** The fill toward violet: `SHADE` over the ambient's own colour, per channel. */
const VIOLET = vec3(1.36, 0.87, 1.1)

/** The surface's own colour over π, as three's Lambert has it. */
const lambert = () => BRDF_Lambert({ diffuseColor: diffuseColor.rgb }) as unknown as THREE.Node<'vec3'>

class CelLightingModel extends THREE.LightingModel {
  /** How much sun the edge of it takes, and how edge-on that is. */
  private glance: number
  private from: number
  constructor(glance = 0.12, from = 0.72) {
    super()
    this.glance = glance
    this.from = from
  }

  direct({ lightDirection, lightColor, reflectedLight }: THREE.LightingModelDirectInput) {
    const ndl = normalView.dot(lightDirection as THREE.Node<'vec3'>)
    const t = band(0.01, ndl, 0.03).mul(0.55).add(band(0.45, ndl, 0.03).mul(0.45))
    const edge = oneMinus(clamp(normalView.dot(positionViewDirection), 0, 1))
    const rim = band(this.from, edge, 0.03).mul(band(0.2, ndl, 0.05)).mul(this.glance)
    const light = lightColor as THREE.Node<'vec3'>
    ;(reflectedLight.directDiffuse as THREE.Node<'vec3'>).addAssign(light.mul(t).mul(lambert()).add(light.mul(rim)))
  }

  indirect(builder: THREE.NodeBuilder) {
    const { irradiance, reflectedLight } = (builder as unknown as {
      context: { irradiance: THREE.Node<'vec3'>; reflectedLight: { indirectDiffuse: THREE.Node<'vec3'> } }
    }).context
    reflectedLight.indirectDiffuse.addAssign(irradiance.mul(VIOLET).mul(lambert()))
  }
}

{
  const cel = () => new CelLightingModel()
  ;(THREE.MeshStandardNodeMaterial.prototype as unknown as { setupLightingModel: () => THREE.LightingModel }).setupLightingModel = cel
  ;(THREE.MeshPhysicalNodeMaterial.prototype as unknown as { setupLightingModel: () => THREE.LightingModel }).setupLightingModel = cel
}

/**
 * The same light with next to none of the rim. It is sun added to whatever the
 * surface is, over the last quarter of its turning away: a line on a hull, and
 * on a man a hand's width of tan down one side of him, which read as skin
 * through his suit.
 */
export function rimless(mat: THREE.MeshStandardNodeMaterial): THREE.MeshStandardNodeMaterial {
  ;(mat as unknown as { setupLightingModel: () => THREE.LightingModel }).setupLightingModel = () => new CelLightingModel(0.05, 0.86)
  return mat
}

/* -------------------------------------------------------------------- ink
 *
 * The outline, for everything that does not draw its own. The rider and the
 * board already have one (`OUTLINE` in `Ship.tsx`); this is the same
 * inverted hull — the mesh again, inside out, pushed out along its normals —
 * with the push grown with distance, so a landmark sixty metres off is inked
 * as thick on screen as the board under your feet.
 */
/** How much of the usual width a line is: less through the telescope, or it would
 *  be drawn for the distance and then magnified with the rest (`spy.ts`). */
export const ZOOMED = uniform(1)
const inkAt = (position: THREE.Node<'vec3'>, width = 0.0016) => {
  const ink = new THREE.MeshBasicNodeMaterial({ color: '#0a0d14', side: THREE.BackSide })
  ink.positionNode = position.add(
    normalLocal.mul(cameraPosition.distance(modelPosition).mul(width).mul(ZOOMED).div(modelScale.x)),
  )
  return ink
}
export const INK = inkAt(positionLocal)
/** The same for an instanced mesh standing at the origin, whose `positionLocal`
 *  is already where each instance is: the width goes by that, not by the model's. */
export const INSTANCE_INK = (() => {
  const ink = new THREE.MeshBasicNodeMaterial({ color: '#0a0d14', side: THREE.BackSide })
  ink.positionNode = positionLocal.add(normalLocal.mul(cameraPosition.distance(positionLocal).mul(0.0016).mul(ZOOMED)))
  return ink
})()
/** Half as thick, for a hull that is all small parts on a small screen. */
export const THIN_INK = inkAt(positionLocal, 0.0008)

/** A material whose vertices the shader moves a long way — RAG Lab's drawers —
 *  with an outline that goes with them: sets the position on both. `Ink.tsx`
 *  reads the second off `userData`. */
export function moveInked(mat: THREE.MeshStandardNodeMaterial, position: THREE.Node<'vec3'>): void {
  mat.positionNode = position
  mat.userData.ink = inkAt(position)
}
