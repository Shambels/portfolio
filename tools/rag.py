"""
RAG Lab's landmark: a filing cabinet fifteen metres wide. The eighth project.

    python3 tools/rag.py                    # tools/rag.blend + src/models/rag.glb
    python3 tools/rag.py --render out.png   # ...and three preview views, drawers out

Ten cabinets side by side, each a quarter of a metre taller than the last,
with a desk lamp on the tallest. The top three drawers of each are the thirty
the search opens; under them are the archives, sealed, which it never does. In
the world the drawers slide and ten of them are a staircase (`src/rag.ts`,
`outAt`); here they are all shut, as full-depth solids standing inside the
cabinet, and the shader draws them out.

Nothing here places anything: every box is `layout()` in `src/rag.ts`, run in
node. What the shader needs is that a vertex can be told which drawer it is
in from where it is, so everything that slides stays inside its own cell of
the column and the row. `rag.check.ts` reads the .glb back for that.

Names pick materials: `panel_ragdrawer`, `panel_ragpaper`, `lamp_raglabel` and
`frame_raghandle` slide; `frame_ragcase` is the wall
and `frame_ragwing` the end panel; `panel_ragold` and
`dark_ragseal` are the archives. No UVs, no materials.
"""

from __future__ import annotations

import json
import math
import subprocess
import sys

import bpy  # noqa: F401, I001 — first: it is what puts bmesh on the path
import bmesh
from landmark import T, add_cyl, add_slab, export, finish, mesh_object, preview, start

BOX = (15.6, 5.4, 4.8)  # src/content/projects/rag-lab.en.mdx, frontmatter `size`
GLB = "src/models/rag.glb"
BLEND = "tools/rag.blend"

VIEWS = {
    "approach": ((0.0, 4.0, 16.0), (0.0, 1.6, 0.0)),
    "left": ((-11.0, 4.5, 9.0), (-1.0, 1.4, 0.0)),
    "front": ((0.0, 2.0, 14.0), (0.0, 2.2, 0.0)),
}


def read_layout() -> dict:
    js = "import('./src/rag.ts').then(m => console.log(JSON.stringify(m.layout())))"
    return json.loads(subprocess.check_output(["node", "-e", js], text=True))


def box(bm, x0, y0, z0, x1, y1, z1) -> None:
    add_slab(bm, ((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), (x1 - x0, y1 - y0, z1 - z0))


def front(bm, label, handle, x0, y0, x1, y1, z) -> None:
    """A drawer's front: the plate, a label in its frame, a bar to pull."""
    box(bm, x0, y0, z, x1, y1, z + 0.06)
    cx = (x0 + x1) / 2
    box(label, cx - 0.36, y0 + 0.21, z + 0.06, cx + 0.36, y0 + 0.35, z + 0.085)
    box(handle, cx - 0.24, y0 + 0.07, z + 0.11, cx + 0.24, y0 + 0.12, z + 0.15)
    for s in (-1, 1):
        box(handle, cx + s * 0.21 - 0.025, y0 + 0.07, z + 0.05, cx + s * 0.21 + 0.025, y0 + 0.12, z + 0.12)


def main() -> None:
    out = 2.2 if "--render" in sys.argv else 0.0  # for the preview only, never exported
    L = read_layout()
    start()
    case, drawer, paper, label, handle, old, seal, arm, bulb = (bmesh.new() for _ in range(9))

    for x0, y0, z0, x1, y1, z1 in L["cabinets"]:
        box(case, x0 + 0.01, y0, z0, x1 - 0.01, y1, z1)
        box(case, x0 + 0.01, y1 - 0.02, z0, x1 - 0.01, y1, z1 + 0.1)  # a lip over the top drawer

    wing = bmesh.new()
    box(wing, *L["wing"])

    def build(shift: float) -> None:
        for n, (x0, y0, z0, x1, y1, z1) in enumerate(L["drawers"]):
            z0, z1 = z0 + shift, z1 + shift
            front(drawer, label, handle, x0, y0, x1, y1, z1)
            box(drawer, x0 + 0.04, y0 + 0.02, z0 + 0.02, x1 - 0.04, y0 + 0.07, z1)
            for a in (x0 + 0.04, x1 - 0.07):
                box(drawer, a, y0 + 0.07, z0 + 0.02, a + 0.03, y1 - 0.06, z1)
            box(drawer, x0 + 0.07, y0 + 0.07, z0 + 0.02, x1 - 0.07, y1 - 0.06, z0 + 0.05)
            # The files: a hanging folder every so often, its tab at the top.
            # A little uneven, the same way every time.
            count = 9
            for i in range(count):
                z = z0 + 0.12 + (z1 - z0 - 0.2) * i / (count - 1)
                jig = math.sin(n * 7.1 + i * 3.7)
                box(paper, x0 + 0.09, y0 + 0.08, z, x1 - 0.09, y1 - 0.05 + 0.01 * jig, z + 0.035)
                tx = x0 + 0.28 + (x1 - x0 - 0.56) * ((i * 2 + n) % 5) / 4
                box(paper, tx - 0.13, y1 - 0.08, z, tx + 0.13, y1, z + 0.03)

    build(out)
    for x0, y0, _z0, x1, y1, z1 in L["old"]:
        box(old, x0, y0, z1, x1, y1, z1 + 0.04)
        cx = (x0 + x1) / 2
        box(seal, cx - 0.3, y0 + 0.17, z1 + 0.04, cx + 0.3, y0 + 0.25, z1 + 0.055)

    # The lamp: a foot on the last cabinet, a neck bent forward over the last
    # step, a wide shade and what is under it.
    p = L["lamp"]
    x, foot, head, z = p["x"], p["foot"], p["head"], p["z"]
    add_cyl(arm, (x, foot, -1.4), (x, foot + 0.07, -1.4), 0.38, 20)
    add_cyl(arm, (x, foot + 0.05, -1.4), (x, head - 0.1, -1.0), 0.05, 10)
    add_cyl(arm, (x, head - 0.12, -1.02), (x, head + 0.12, z), 0.05, 10)
    shade = [T(x + math.cos(a) * r, y, z + math.sin(a) * r)
             for r, y in ((0.62, head - 0.3), (0.2, head + 0.2))
             for a in (i * math.tau / 24 for i in range(24))]
    v = [arm.verts.new(q) for q in shade]
    for i in range(24):
        j = (i + 1) % 24
        arm.faces.new([v[i], v[j], v[24 + j], v[24 + i]])
    arm.faces.new([v[24 + i] for i in range(24)])
    bmesh.ops.recalc_face_normals(arm, faces=arm.faces)
    add_cyl(bulb, (x, head - 0.3, z), (x, head - 0.27, z), 0.58, 24)

    for name, bm, bevel in (
        ("frame_ragcase", case, 0.02), ("frame_ragwing", wing, 0.03), ("panel_ragdrawer", drawer, 0.0), ("panel_ragpaper", paper, 0.0),
        ("lamp_raglabel", label, 0.0), ("frame_raghandle", handle, 0.0), ("panel_ragold", old, 0.0),
        ("dark_ragseal", seal, 0.0), ("frame_raglamp", arm, 0.0), ("lamp_ragbulb", bulb, 0.0),
    ):
        finish(mesh_object(name, bm), 30, bevel=bevel)

    if out:
        preview(sys.argv[sys.argv.index("--render") + 1], VIEWS, ortho_scale=17.0, ground=30.0)
    else:
        export("rag-lab", BOX, GLB, BLEND)


if __name__ == "__main__":
    main()
