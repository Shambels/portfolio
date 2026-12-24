import { bakeFlow, bakeTiles, type Tiles } from './carve'
import { ISLES } from './isles'

/** Bakes high definition's maps off the main thread, as `noise.worker.ts` does the noise. */
export type Carved = { tiles: Tiles; flows: Uint8Array[] }
const scope = self as unknown as {
  onmessage: (() => void) | null
  postMessage(message: Carved, transfer: Transferable[]): void
}
scope.onmessage = () => {
  const tiles = bakeTiles()
  const flows = ISLES.map((i) => bakeFlow(i))
  scope.postMessage({ tiles, flows }, [...Object.values(tiles), ...flows].map((b) => b.buffer as ArrayBuffer))
}
