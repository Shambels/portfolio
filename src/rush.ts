import { uniform } from 'three/tsl'
import * as THREE from 'three/webgpu'

/**
 * How fast it feels in the barrel, for whatever draws that: 0 anywhere else. `Ship.tsx`
 * writes them, `Break.tsx` streaks the water and the air by them, and `Post.tsx`
 * smears the frame out from its middle.
 */
export const RUSH = uniform(0)
/** How far the water has gone by, metres, however slow the world is. */
export const GONE_BY = uniform(0)
/** Which way he is going, along x and z, and where the camera is in the pipe. */
export const ALONG = uniform(new THREE.Vector3(0, 0, 1))
export const EYE = uniform(new THREE.Vector3())
/** The middle of the pipe, over the eye: x and z across it, y up. */
export const CORE = uniform(new THREE.Vector3())
