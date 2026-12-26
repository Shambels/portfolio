/** RAG Lab's drawer on the plate, in node: `node src/rag.check.ts`. All of it in the picture,
 *  a question under the pointer where it is drawn, every folder seen over the one in front,
 *  and thirty found of which ten are kept. */
import assert from 'node:assert/strict'
import { ARCHIVED, BIN, FOLDER, FOLDER_CELL, PH, PW, cardAt, cardQuad, folderBox, project, search } from './rag.ts'

{
  for (const [x, y, z] of [[-BIN.front.half, BIN.front.foot, BIN.front.z], [BIN.front.half, BIN.front.top, BIN.front.z], [0, 0, -BIN.long]] as const) {
    const [a, b] = project(x, y, z)
    assert.ok(a > 20 && a < PW - 20 && b > 300 && b < PH - 20, `the drawer is off the plate at ${a.toFixed(0)}, ${b.toFixed(0)}`)
  }
  for (let i = 0; i < 4; i++) {
    const q = cardQuad(i)
    const mid = (j: 0 | 1) => q.reduce((s, p) => s + p[j], 0) / 4
    assert.equal(cardAt(mid(0), mid(1)), i, `card ${i} is not under the pointer at its own middle`)
  }
  assert.equal(cardAt(PW / 2, 200), -1, 'a question above the drawer')
  for (let i = 1; i < FOLDER.n; i++) {
    const a = folderBox(i - 1, 0), b = folderBox(i, 0)
    assert.ok(b.y < a.y - 2 && b.w < a.w, `folder ${i} is hidden behind ${i - 1}`)
    assert.ok(folderBox(i, 1).y < b.y - 60, 'a folder that does not stand up')
  }
  const { w, h } = folderBox(0, 0)
  assert.ok(Math.abs(w / h - FOLDER_CELL.w / FOLDER_CELL.h) < 0.35, 'the folder is stretched')
  for (let n = 0; n < 4; n++) {
    const { found, best } = search(n)
    assert.equal(found.length, 30)
    assert.equal(new Set(best).size, 10)
    assert.ok(best.every((i) => found.includes(i) && !ARCHIVED.includes(i)), 'an archived folder kept')
  }
}

console.log('rag: the plate holds')
