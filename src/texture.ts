import * as THREE from 'three/webgpu'

/** Only WebKit has it. */
const WEBKIT = 'GestureEvent' in window

/**
 * A model's texture, as bytes, where it came in as an `<img>`.
 *
 * Safari, and every browser on an iPhone, since they are all Safari underneath:
 * the loader (three-stdlib's `GLTFLoader`) decodes a glb's picture into an
 * `<img>` there and into an `ImageBitmap` everywhere else, WebKit's WebGPU will
 * not copy an `<img>` into a texture, and three catches that and says nothing.
 * The texture stayed black. The rider, his board and the boat were silhouettes
 * on a phone for as long as they have had textures, and nothing with a colour of
 * its own was, which is how it was found: his board is green.
 *
 * So it is drawn on a 2D canvas and read back, which any browser does, and
 * handed over as data with its mips already made. From half size down: none of
 * the three is ever drawn large enough to be read at the full one.
 *
 * Everywhere but WebKit an `ImageBitmap` is passed through untouched. In WebKit
 * it goes the same way as the `<img>`: newer Safaris are given one, and nobody
 * here has seen whether it fares any better.
 */
export function asBytes(map: THREE.Texture): THREE.Texture {
  const image = map.image as HTMLImageElement | ImageBitmap
  const tag = image instanceof HTMLImageElement
  if (!tag && !WEBKIT) return map

  const levels: { data: Uint8Array<ArrayBuffer>; width: number; height: number }[] = []
  let from: CanvasImageSource = image
  let w = tag ? image.naturalWidth : image.width, h = tag ? image.naturalHeight : image.height
  do {
    w = Math.max(1, w >> 1)
    h = Math.max(1, h >> 1)
    // Each off the one before it: halving is what a mip is.
    const canvas = document.createElement('canvas')
    canvas.width = w
    canvas.height = h
    const pen = canvas.getContext('2d', { willReadFrequently: true })
    if (!pen) return map
    pen.drawImage(from, 0, 0, w, h)
    levels.push({ data: new Uint8Array(pen.getImageData(0, 0, w, h).data.buffer), width: w, height: h })
    from = canvas
  } while (w > 1 || h > 1)

  const top = levels[0]!
  const out = new THREE.DataTexture(top.data, top.width, top.height)
  out.mipmaps = levels
  out.generateMipmaps = false
  out.colorSpace = map.colorSpace
  out.flipY = map.flipY
  out.wrapS = map.wrapS
  out.wrapT = map.wrapT
  out.magFilter = map.magFilter
  out.minFilter = map.minFilter
  out.needsUpdate = true
  return out
}
