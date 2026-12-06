"""
Pianow's landmark: two octaves of piano keys, giant. The seventh project.

    python3 tools/pianow.py                    # tools/pianow.blend + src/models/pianow.glb
    python3 tools/pianow.py --render out.png   # ...and three preview views

Fifteen white keys and ten black ones from middle C, in a sunflower case with
a fallboard behind them — Pianow's own colours, which the shader gives them.
The surfer rides them: the key he is on goes down and rings (`src/pianow.ts`,
`stepKeys`), so the keys here are separate solids that the shader moves one
by one, each by where it is across the keyboard.

Nothing here places anything. Every key's box is `layout()` in
`src/pianow.ts`, which this script runs in node and builds from — the keys the
board rides and the keys the eye sees are one set of numbers, and
`pianow.check.ts` reads the .glb back against them.

Names pick materials, as everywhere: `panel_white` and `panel_black` are the
keys, `panel_bed` the case under them and `panel_fallboard` the board behind,
which `WALLED` in `plateau.ts` makes the one wall on the island. No UVs, no
materials.
"""

from __future__ import annotations

import json
import subprocess
import sys

import bpy
from landmark import T, add_slab, export, finish, join, mesh_object, preview, start
import bmesh

BOX = (12.7, 1.05, 5.5)  # src/content/projects/pianow.en.mdx, frontmatter `size`
GLB = "src/models/pianow.glb"
BLEND = "tools/pianow.blend"

VIEWS = {
    "approach": ((1.5, 6.0, 13.0), (0.0, 0.3, 0.0)),
    "quarter": ((10.0, 5.0, 8.0), (0.0, 0.3, 0.0)),
    "front": ((0.0, 1.2, 12.0), (0.0, 0.4, 0.0)),
}


def read_layout() -> dict:
    js = "import('./src/pianow.ts').then(m => console.log(JSON.stringify(m.layout())))"
    return json.loads(subprocess.check_output(["node", "-e", js], text=True))


def slab(bm: bmesh.types.BMesh, box: list[float]) -> None:
    """A box from its two corners, `[x0, y0, z0, x1, y1, z1]` in three-space."""
    x0, y0, z0, x1, y1, z1 = box
    add_slab(bm, ((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), (x1 - x0, y1 - y0, z1 - z0))


def black_key(bm: bmesh.types.BMesh, box: list[float], taper: float = 0.04) -> None:
    """A black key: narrower across its top than its foot, and its front
    sloped back, the way a real one is — so from the water it reads as a key
    and not as a bar laid on the whites."""
    x0, y0, z0, x1, y1, z1 = box
    slope = 0.12
    ring = [
        T(x0, y0, z1), T(x1, y0, z1), T(x1 - taper, y1, z1 - slope), T(x0 + taper, y1, z1 - slope),
        T(x0, y0, z0), T(x1, y0, z0), T(x1 - taper, y1, z0), T(x0 + taper, y1, z0),
    ]
    tmp = bmesh.new()
    v = [tmp.verts.new(p) for p in ring]
    for f in ((0, 1, 2, 3), (5, 4, 7, 6), (4, 0, 3, 7), (1, 5, 6, 2), (3, 2, 6, 7), (4, 5, 1, 0)):
        tmp.faces.new([v[i] for i in f])
    bmesh.ops.recalc_face_normals(tmp, faces=tmp.faces)
    me = bpy.data.meshes.new("_black")
    tmp.to_mesh(me)
    tmp.free()
    bm.from_mesh(me)
    bpy.data.meshes.remove(me)


def main() -> None:
    L = read_layout()
    start()

    white, black, bed, fall = bmesh.new(), bmesh.new(), bmesh.new(), bmesh.new()
    for k in L["keys"]:
        if k["black"]:
            black_key(black, k["box"])
        else:
            slab(white, k["box"])
    slab(bed, L["bed"])
    slab(fall, L["fall"])

    parts = [(mesh_object("panel_white", white), 0.025), (mesh_object("panel_black", black), 0.015),
             (mesh_object("panel_bed", bed), 0.03), (mesh_object("panel_fallboard", fall), 0.05)]
    for obj, bevel in parts:
        finish(join(obj.name, [obj]), 30, bevel=bevel)

    export("pianow", BOX, GLB, BLEND)

    if "--render" in sys.argv:
        preview(sys.argv[sys.argv.index("--render") + 1], VIEWS, ortho_scale=14.0, ground=30.0)


if __name__ == "__main__":
    main()
