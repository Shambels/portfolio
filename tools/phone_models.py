"""
The rider and the boat for a phone: the same two files with a fifth of the
triangles.

    python3 tools/phone_models.py

Reads `src/models/{surfer,pirate_ship}.glb` and writes `{name}.phone.glb`
beside each. Run it after anything that rewrites those two: `surfer.py` or
`pirate_ship.py`, and then `flatten.py`.

They are drawn about a hundred pixels tall there, and every triangle twice,
because the outline is the mesh again. gltfpack's simplifier takes the mesh
down and leaves the rest: the seventeen bones and their names, the seven clips
with a track on every bone, the texture at its own size (`flatten.py` says why
his cannot be smaller). The contract `Ship.tsx` asserts on is checked here too.
"""

import json
import struct
import subprocess
from pathlib import Path

MODELS = Path(__file__).resolve().parent.parent / "src" / "models"
# Pinned, and the same flags the originals are packed with.
PACK = ("npx", "--yes", "gltfpack@0.24.0")
FLAGS = ("-cc", "-kn", "-km", "-vpf", "-vtf")
KEEP = 0.2


def read(path: Path) -> dict:
    data = path.read_bytes()
    return json.loads(data[20:20 + struct.unpack("<I", data[12:16])[0]])


def shape(gltf: dict) -> tuple:
    """What has to come through unchanged: bones, clips, and tracks a clip."""
    return (
        [gltf["nodes"][i].get("name") for s in gltf.get("skins", []) for i in s["joints"]],
        sorted((a["name"], len(a["channels"])) for a in gltf.get("animations", [])),
        len(gltf["images"]),
    )


def triangles(gltf: dict) -> int:
    return sum(gltf["accessors"][p["indices"]]["count"] // 3 for m in gltf["meshes"] for p in m["primitives"])


for name in ("surfer", "pirate_ship"):
    src, out = MODELS / f"{name}.glb", MODELS / f"{name}.phone.glb"
    subprocess.run([*PACK, "-i", str(src), "-o", str(out), *FLAGS, "-si", str(KEEP)], check=True, capture_output=True)
    was, now = read(src), read(out)
    assert sorted(shape(was)[0]) == sorted(shape(now)[0]) and shape(was)[1:] == shape(now)[1:], f"{name}: the rig did not survive"
    print(f"{name}: {triangles(was)} -> {triangles(now)} triangles, "
          f"{src.stat().st_size // 1024} -> {out.stat().st_size // 1024} kB")
