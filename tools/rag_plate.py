"""
RAG Lab's /work plate — not a landmark: the stage's picture, rendered in Cycles.

    python3 tools/rag_plate.py           # src/content/projects/rag-lab.{base,front,folder}.avif
    python3 tools/rag_plate.py --fast    # 16 samples, for looking

One drawer of a filing cabinet pulled out to its end, seen by whoever is about
to go through it. Three pictures, because what is in the drawer moves: the
cabinet with the drawer empty (`base`), the drawer's front on its own with four
card holders on it (`front`, cut out), and a manila folder on its own, three
times with its tab in three places (`folder`, cut out). The overlay stands
thirty-six of the third between the first two.

Nothing is placed here: the drawer, the cards and the camera are
`plateLayout()` in `src/rag.ts`, run in node, and the script asserts Blender's
camera agrees with `project()` to within a pixel.
"""

from __future__ import annotations

import json
import math
import subprocess
import sys

import bpy  # noqa: I001
import bmesh
from bpy_extras.object_utils import world_to_camera_view
from mathutils import Vector

W, H = 900, 1162
SCALE = 1.5
OUT = "src/content/projects/rag-lab"


def T(x: float, y: float, z: float) -> Vector:
    """three-space (x, y, z) -> Blender (x, -z, y), as `landmark.py`."""
    return Vector((x, -z, y))


def layout() -> dict:
    js = "import('./src/rag.ts').then(m => console.log(JSON.stringify(m.plateLayout())))"
    return json.loads(subprocess.check_output(["node", "-e", js], text=True))


def srgb(h: str):
    c = [int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return tuple(v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4 for v in c)


def mat(name, hexa, rough, metal=0.0, coat=0.0, grain=0.0, grain_scale=60.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    b = nt.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = (*srgb(hexa), 1)
    b.inputs["Roughness"].default_value = rough
    b.inputs["Metallic"].default_value = metal
    b.inputs["Coat Weight"].default_value = coat
    if grain:
        n = nt.nodes.new("ShaderNodeTexNoise")
        n.inputs["Scale"].default_value = grain_scale
        n.inputs["Detail"].default_value = 6
        c = nt.nodes.new("ShaderNodeTexCoord")
        nt.links.new(c.outputs["Object"], n.inputs["Vector"])
        bump = nt.nodes.new("ShaderNodeBump")
        bump.inputs["Strength"].default_value = grain
        bump.inputs["Distance"].default_value = 0.03
        nt.links.new(n.outputs["Fac"], bump.inputs["Height"])
        nt.links.new(bump.outputs["Normal"], b.inputs["Normal"])
    return m


def box(name, x0, y0, z0, x1, y1, z1, m, bevel=0.05):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1)
    for v in bm.verts:
        v.co = T((x0 + x1) / 2 + v.co.x * (x1 - x0), (y0 + y1) / 2 + v.co.z * (y1 - y0), (z0 + z1) / 2 - v.co.y * (z1 - z0))
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    ob = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(ob)
    me.materials.append(m)
    mod = ob.modifiers.new("b", "BEVEL")
    mod.width = bevel
    mod.segments = 3
    for p in me.polygons:
        p.use_smooth = True
    return ob


def materials():
    return {
        "steel": mat("steel", "#2f5c50", 0.38, coat=0.3, grain=0.12, grain_scale=9),
        "inside": mat("inside", "#1d3a33", 0.6),
        "dark": mat("dark", "#0c1513", 0.8),
        "brass": mat("brass", "#c9973f", 0.28, metal=0.9),
        "card": mat("card", "#efe6cf", 0.8, grain=0.25, grain_scale=14),
        "seal": mat("seal", "#b4372a", 0.5),
        "manila": mat("manila", "#dfb96a", 0.82, grain=0.35, grain_scale=3.2),
    }


def cabinet(L, M):
    b = L["BIN"]
    h, d, z1 = b["half"], b["deep"], -b["long"]
    # The drawer: two sides, a floor, a back.
    for s in (-1, 1):
        box("side", s * h + (0 if s > 0 else -0.3), -d, z1, s * h + (0.3 if s > 0 else 0), 0, 0, M["inside"])
        box("runner", s * (h + 0.3) + (0 if s > 0 else -0.22), -2.2, z1, s * (h + 0.3) + (0.22 if s > 0 else 0), -1.5, -0.3, M["brass"])
    box("floor", -h, -d - 0.2, z1, h, -d, 0, M["dark"])
    # The cabinet it came out of: the next drawers up, and the ones beside.
    face = z1 - 0.4
    box("back", -30, -14, face - 1, 30, 22, face - 0.35, M["dark"])
    for cx in (-12.1, 0, 12.1):
        for row in range(-1, 3):
            if cx == 0 and row == 0:
                continue
            y0 = -d - 0.4 + row * 7.4
            box("drawer", cx - 5.85, y0, face - 0.4, cx + 5.85, y0 + 7.1, face, M["steel"], 0.12)
            box("holder", cx - 2.2, y0 + 4.3, face, cx + 2.2, y0 + 5.9, face + 0.1, M["brass"])
            box("label", cx - 2.0, y0 + 4.45, face + 0.06, cx + 2.0, y0 + 5.75, face + 0.13, M["card"], 0.01)
            box("pull", cx - 1.7, y0 + 2.0, face + 0.35, cx + 1.7, y0 + 2.45, face + 0.75, M["brass"], 0.15)


def front(L, M):
    f = L["BIN"]["front"]
    box("front", -f["half"], f["foot"], 0, f["half"], f["top"], f["z"] - 0.06, M["steel"], 0.14)
    for x0, y0, x1, y1 in L["CARDS"]:
        z = f["z"] - 0.06
        box("card", x0, y0, z - 0.05, x1, y1, z + 0.03, M["card"], 0.01)
        t = 0.09
        for a in ((x0, y0, x1, y0 + t), (x0, y1 - t, x1, y1), (x0, y0, x0 + t, y1), (x1 - t, y0, x1, y1)):
            box("rim", a[0], a[1], z, a[2], a[3], z + 0.09, M["brass"], 0.03)


def folders(L, M):
    """Three folders side by side, square to the camera, for the sprite."""
    F = L["FOLDER"]
    w, h, tab = F["w"], F["h"], F["tab"]
    for n, tx in enumerate((-2.9, 0.0, 2.9)):
        ox = n * w
        r = 0.22
        pts = []

        def arc(cx, cy, a0, a1):
            for i in range(7):
                a = math.radians(a0 + (a1 - a0) * i / 6)
                pts.append((ox + cx + math.cos(a) * r, cy + math.sin(a) * r))
        e = w / 2 - 0.04
        pts += [(ox - e, -h), (ox + e, -h)]
        arc(e - r, -r, 0, 90)
        pts += [(ox + tx + 1.45, 0)]
        arc(tx + 1.25 - r, tab - r, 10, 90)
        arc(tx - 1.25 + r, tab - r, 90, 170)
        pts += [(ox + tx - 1.45, 0)]
        arc(-e + r, -r, 90, 180)
        bm = bmesh.new()
        face = bm.faces.new([bm.verts.new(T(x, y, 0)) for x, y in pts])
        g = bmesh.ops.extrude_face_region(bm, geom=[face])
        bmesh.ops.translate(bm, verts=[v for v in g["geom"] if isinstance(v, bmesh.types.BMVert)], vec=T(0, 0, -0.06))
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        me = bpy.data.meshes.new("folder")
        bm.to_mesh(me)
        bm.free()
        ob = bpy.data.objects.new("folder", me)
        bpy.context.collection.objects.link(ob)
        me.materials.append(M["manila"])
        mod = ob.modifiers.new("b", "BEVEL")
        mod.width = 0.03
        mod.segments = 2


def lights():
    s = bpy.context.scene
    world = bpy.data.worlds.new("w")
    world.use_nodes = True
    bg = world.node_tree.nodes["Background"]
    bg.inputs[0].default_value = (*srgb("#12161c"), 1)
    bg.inputs[1].default_value = 1.0
    s.world = world
    for loc, at, energy, size, col in (
        ((-5, 20, 12), (0, -1, -8), 9500, 10, (1.0, 0.9, 0.76)),
        ((14, 8, 14), (0, -2, 0), 2600, 14, (0.7, 0.82, 1.0)),
        ((0, 16, -16), (0, 2, -27), 2600, 8, (1.0, 0.86, 0.66)),
    ):
        bpy.ops.object.light_add(type="AREA", location=T(*loc))
        o = bpy.context.object
        o.data.energy, o.data.size, o.data.color = energy, size, col
        o.rotation_euler = (T(*at) - o.location).to_track_quat("-Z", "Y").to_euler()


def settings(fast, w, h, clear):
    s = bpy.context.scene
    s.render.engine = "CYCLES"
    s.cycles.device = "CPU"
    s.cycles.samples = 16 if fast else 64
    s.cycles.use_denoising = True
    s.render.resolution_x, s.render.resolution_y = round(w), round(h)
    s.render.film_transparent = clear
    s.view_settings.view_transform = "AgX"
    s.view_settings.look = "AgX - Medium High Contrast"
    s.render.image_settings.file_format = "PNG"
    s.render.image_settings.color_mode = "RGBA"


def camera(L):
    c = L["CAM"]
    bpy.ops.object.camera_add(location=T(*c["eye"]))
    cam = bpy.context.object
    bpy.context.scene.camera = cam
    cam.rotation_euler = (T(*c["at"]) - cam.location).to_track_quat("-Z", "Y").to_euler()
    cam.data.sensor_fit = "VERTICAL"
    cam.data.sensor_height = 24
    cam.data.lens = 12 / math.tan(math.radians(c["fovY"]) / 2)
    bpy.context.view_layer.update()
    worst = 0.0
    for p in L["check"]:
        v = world_to_camera_view(bpy.context.scene, cam, T(*p["p"]))
        worst = max(worst, abs(v.x * W - p["at"][0]), abs((1 - v.y) * H - p["at"][1]))
    print(f"[rag plate] project() against Blender's camera: worst {worst:.3f} px")
    assert worst < 1.0, "the canvas's projection is not the render's"


def shoot(path):
    bpy.context.scene.render.filepath = path
    bpy.ops.render.render(write_still=True)


def main():
    from PIL import Image, ImageDraw, ImageFilter

    fast = "--fast" in sys.argv
    L = layout()
    for what in ("base", "front", "folder"):
        bpy.ops.wm.read_factory_settings(use_empty=True)
        M = materials()
        lights()
        if what == "folder":
            folders(L, M)
            F, c = L["FOLDER"], L["cell"]
            settings(fast, c["w"] * 3, c["h"], True)
            tall = F["h"] + F["tab"]
            bpy.ops.object.camera_add(location=T(F["w"], (F["tab"] - F["h"]) / 2, 30))
            cam = bpy.context.object
            cam.rotation_euler = (math.radians(90), 0, 0)
            cam.data.type = "ORTHO"
            cam.data.ortho_scale = F["w"] * 3
            bpy.context.scene.camera = cam
            assert abs(c["w"] / c["h"] - F["w"] / tall) < 0.01, "the sprite's cell is not the folder's shape"
            # Even light across the three, or each would carry its neighbour's.
            for o in [o for o in bpy.data.objects if o.type == "LIGHT"]:
                bpy.data.objects.remove(o)
            bpy.ops.object.light_add(type="SUN", rotation=(math.radians(52), math.radians(-14), 0))
            bpy.context.object.data.energy = 3.4
            bpy.context.object.data.color = (1.0, 0.92, 0.8)
            bpy.context.object.data.angle = 0.3
        else:
            settings(fast, W * SCALE, H * SCALE, what == "front")
            (cabinet if what == "base" else front)(L, M)
            camera(L)
        path = f"/tmp/rag-plate-{what}.png"
        shoot(path)
        im = Image.open(path).convert("RGBA")
        if what != "folder":
            im = im.resize((W, H), Image.LANCZOS)
        if what == "base":
            # The edges into the page's own ink, so the stage shows a cabinet
            # and not a picture of one.
            m = Image.new("L", im.size, 0)
            ImageDraw.Draw(m).rectangle((60, 60, W - 60, H - 30), fill=255)
            m = m.filter(ImageFilter.GaussianBlur(44))
            im = Image.composite(im.convert("RGB"), Image.new("RGB", im.size, (11, 12, 15)), m)
        im.save(f"{OUT}.{what}.avif", quality=80)
        im.save(f"/tmp/rag-plate-{what}-out.png")
        print(f"[rag plate] wrote {OUT}.{what}.avif")


if __name__ == "__main__":
    main()
