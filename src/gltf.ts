import { useLoader } from '@react-three/fiber'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'

/**
 * A model, by its URL, once: whoever asks for the same file gets the same scene.
 *
 * It was drei's `useGLTF`, which is this and a Draco decoder nothing here needs,
 * and which is written against the whole of three: with it the canvas chunk
 * carried the WebGL renderer too, the one this world does not use, shaders and
 * all. `vite.config.ts` points `three` at `three/webgpu` now, so there is one.
 */
export const useGLTF = (url: string) => useLoader(GLTFLoader, url, (loader) => { loader.setMeshoptDecoder(MeshoptDecoder) })
