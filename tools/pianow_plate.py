"""
Pianow's /work plate — not a landmark: the stage's picture, rendered in Cycles.

    python3 tools/pianow_plate.py           # src/content/projects/pianow.{base,down}.avif
    python3 tools/pianow_plate.py --fast    # 16 samples, for looking

An octave of a real keyboard, C4 to C5, seen from the player's seat, and
behind it the roll the notes come down: a dark plane going away at the keys'
height, the way the app draws its falling notes in the keyboard's own
perspective. Rendered twice — every key up (`base`), every key down (`down`) —
so the overlay can press any one key by drawing that key's patch of the
second picture over the first.

Nothing is placed here. The keys, the felt, the roll and the camera are
`plateLayout()` in `src/pianow.ts`, run in node, and the last thing this
script does is project every key's corners through the Blender camera and
assert they land within a pixel of where `project()` says — so the notes the
canvas draws (`Keys.tsx`) and the stage's (`Score.tsx`) fall onto the keys
this picture shows.
"""

from __future__ import annotations

import json
import math
import subprocess
import sys

import bpy  # noqa: I001
import bmesh
from bpy_extras.object_utils import world_to_camera_view
from mathutils import Matrix, Vector

W, H = 900, 1162
SCALE = 1.5
OUT = "src/content/projects/pianow"


def T(x: float, y: float, z: float) -> Vector:
    """three-space (x, y, z) -> Blender (x, -z, y), as `landmark.py`."""
    return Vector((x, -z, y))


def layout() -> dict:
    js = "import('./src/pianow.ts').then(m => console.log(JSON.stringify(m.plateLayout())))"
    return json.loads(subprocess.check_output(["node", "-e", js], text=True))


def mat(name: str, rgb, rough: float, coat: float = 0.0, sheen: float = 0.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = (*rgb, 1)
    b.inputs["Roughness"].default_value = rough
    b.inputs["Coat Weight"].default_value = coat
    b.inputs["Sheen Weight"].default_value = sheen
    return m


def srgb(h: str):
    c = [int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return tuple(v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4 for v in c)


def solid(name: str, pts: list[tuple[float, float, float]], m, bevel: float = 0.0):
    """A convex solid from its eight corners in three-space: bottom four
    front-left, front-right, back-right, back-left, then the top four."""
    bm = bmesh.new()
    v = [bm.verts.new(T(*p)) for p in pts]
    for f in ((0, 1, 2, 3), (4, 7, 6, 5), (0, 4, 5, 1), (1, 5, 6, 2), (2, 6, 7, 3), (3, 7, 4, 0)):
        bm.faces.new([v[i] for i in f])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    ob = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(ob)
    me.materials.append(m)
    if bevel:
        mod = ob.modifiers.new("b", "BEVEL")
        mod.width = bevel
        mod.segments = 3
    for p in me.polygons:
        p.use_smooth = True
    return ob


def box(name, x0, x1, y0, y1, z0, z1, m, bevel=0.0):
    return solid(name, [(x0, y0, z1), (x1, y0, z1), (x1, y0, z0), (x0, y0, z0),
                        (x0, y1, z1), (x1, y1, z1), (x1, y1, z0), (x0, y1, z0)], m, bevel)


def build(L: dict, down: bool) -> None:
    kb = L["KB"]
    ivory = mat("ivory", srgb("#f1ece1"), 0.32, coat=0.25)
    ink = mat("ink", srgb("#141a2e"), 0.18, coat=0.8)
    bed = mat("bed", srgb("#0b0e18"), 0.7)
    felt = mat("felt", srgb("#8e1f22"), 0.95, sheen=0.6)
    roll = mat("roll", srgb("#161c30"), 0.55)
    cheek = mat("cheek", srgb("#141a2e"), 0.25, coat=0.6)

    for k in L["keys"]:
        x0, x1, z0 = k["x0"], k["x1"], k["z0"]
        if k["black"]:
            front = -kb["len"] + kb["black"]["len"]
            top = kb["black"]["h"]
            t = 0.07
            ob = solid(f"black{k['slot']}", [
                (x0, -0.5, front), (x1, -0.5, front), (x1, -0.5, z0), (x0, -0.5, z0),
                (x0 + t, top, front - 0.18), (x1 - t, top, front - 0.18), (x1 - t, top, z0), (x0 + t, top, z0),
            ], ink, bevel=0.03)
        else:
            ob = box(f"white{k['slot']}", x0, x1, -kb["depth"], 0.0, z0, 0.0, ivory, bevel=0.05)
        if down:
            # Pivot at the back, front down by `dip`.
            length = (kb["black"]["len"] if k["black"] else kb["len"])
            a = math.atan2(kb["dip"], length)
            piv = T(0, 0, z0)
            ob.matrix_world = Matrix.Translation(piv) @ Matrix.Rotation(-a, 4, "X") @ Matrix.Translation(-piv)

    # The key bed, dark in every slot between two keys; the cheeks at either end.
    box("bed", -0.7, kb["n"] + 0.7, -1.4, -0.95, -kb["len"] - 0.2, 0.15, bed)
    box("cheekL", -0.75, -0.08, -1.4, 0.75, -kb["len"] - 0.6, 0.15, cheek, bevel=0.08)
    box("cheekR", kb["n"] + 0.08, kb["n"] + 0.75, -1.4, 0.75, -kb["len"] - 0.6, 0.15, cheek, bevel=0.08)
    box("felt", -0.08, kb["n"] + 0.08, -0.2, kb["felt"]["h"], kb["felt"]["z1"], kb["felt"]["z0"], felt)
    # The roll: from the felt to well past the far end, at the keys' height.
    box("roll", -0.75, kb["n"] + 0.75, -0.6, 0.0, kb["far"] - 30, kb["line"], roll)


def light_and_camera(L: dict, fast: bool):
    s = bpy.context.scene
    world = bpy.data.worlds.new("w")
    world.use_nodes = True
    bg = world.node_tree.nodes["Background"]
    bg.inputs[0].default_value = (*srgb("#0b0c12"), 1)
    bg.inputs[1].default_value = 1.0
    s.world = world

    # A soft key from above and in front of the player, warm; a cool fill.
    bpy.ops.object.light_add(type="AREA", location=T(4, 16, 8))
    key = bpy.context.object
    key.data.energy = 9000
    key.data.size = 14
    key.data.color = (1.0, 0.93, 0.84)
    key.rotation_euler = (T(4, 0, -4) - key.location).to_track_quat("-Z", "Y").to_euler()
    bpy.ops.object.light_add(type="AREA", location=T(-10, 6, -20))
    fill = bpy.context.object
    fill.data.energy = 2500
    fill.data.size = 20
    fill.data.color = (0.62, 0.72, 1.0)
    fill.rotation_euler = (T(4, 0, -12) - fill.location).to_track_quat("-Z", "Y").to_euler()

    cam_d = L["CAM"]
    bpy.ops.object.camera_add(location=T(*cam_d["eye"]))
    cam = bpy.context.object
    s.camera = cam
    cam.rotation_euler = (T(*cam_d["at"]) - cam.location).to_track_quat("-Z", "Y").to_euler()
    cam.data.sensor_fit = "VERTICAL"
    cam.data.sensor_height = 24
    cam.data.lens = 12 / math.tan(math.radians(cam_d["fovY"]) / 2)

    s.render.engine = "CYCLES"
    s.cycles.device = "CPU"
    s.cycles.samples = 16 if fast else 64
    s.cycles.use_denoising = True
    s.render.resolution_x = round(W * SCALE)
    s.render.resolution_y = round(H * SCALE)
    s.view_settings.view_transform = "AgX"
    s.view_settings.look = "AgX - Medium High Contrast"
    s.render.image_settings.file_format = "PNG"
    return cam


def check(L: dict, cam) -> None:
    """Every key's top corners through Blender's camera against `project()`."""
    bpy.context.view_layer.update()
    worst = 0.0
    for k, quad in zip(L["keys"], L["check"]):
        kb = L["KB"]
        front = -kb["len"] + kb["black"]["len"] if k["black"] else 0.0
        top = kb["black"]["h"] if k["black"] else 0.0
        pts = [(k["x0"], top, front), (k["x1"], top, front), (k["x1"], top, k["z0"]), (k["x0"], top, k["z0"])]
        for p, q in zip(pts, quad):
            v = world_to_camera_view(bpy.context.scene, cam, T(*p))
            worst = max(worst, abs(v.x * W - q[0]), abs((1 - v.y) * H - q[1]))
    print(f"[pianow plate] project() against Blender's camera: worst {worst:.3f} px")
    assert worst < 1.0, "the canvas's projection is not the render's"


def fade(im):
    """The picture's edges into the page's own ink (`--ink`, `#0b0c0f`), so
    the stage shows a keyboard and not a dark rectangle round one."""
    from PIL import Image, ImageDraw, ImageFilter

    m = Image.new("L", im.size, 0)
    ImageDraw.Draw(m).rectangle((46, 40, W - 46, H - 40), fill=255)
    m = m.filter(ImageFilter.GaussianBlur(34))
    return Image.composite(im, Image.new("RGB", im.size, (11, 12, 15)), m)


def main() -> None:
    fast = "--fast" in sys.argv
    L = layout()
    from PIL import Image

    for down in (False, True):
        bpy.ops.wm.read_factory_settings(use_empty=True)
        build(L, down)
        cam = light_and_camera(L, fast)
        check(L, cam)
        path = f"/tmp/pianow-plate-{'down' if down else 'up'}.png"
        bpy.context.scene.render.filepath = path
        bpy.ops.render.render(write_still=True)
        im = fade(Image.open(path).convert("RGB").resize((W, H), Image.LANCZOS))
        layer = "down" if down else "base"
        im.save(f"{OUT}.{layer}.avif", quality=82)
        im.save(f"/tmp/pianow-plate-{layer}-{W}.png")
        print(f"[pianow plate] wrote {OUT}.{layer}.avif")


if __name__ == "__main__":
    main()
