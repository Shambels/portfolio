"""The rider's poses, recorded from the world: `src/body.poses.json`.

    npm run dev                       # in one terminal
    python3 tools/poses.py [url]      # url defaults to http://localhost:5173

Not a landmark and not Blender: Playwright, as `tools/og.py` is. It loads the
world in a development build, which is what has `__pose()` and `__put()` on the
window (`watch` in `Ship.tsx`), stands him in the sea and on the beach, holds the
keys a visitor would, and keeps a few poses of each thing he does. What it keeps
is what `body.check.ts` holds to `body.ts`'s limits on every `npm run check`, so
run it again whenever the rig, the clips or the riding pose change — the check
fails on a pose that is wrong, and is only as current as this file.

The poses are taken as the frames come, not stepped, so a slow machine records
fewer frames between two and nothing else changes. Nothing here is drawn for a
person: the window is small and the world is software-rendered if it has to be.
"""
import json
import sys
import time
from pathlib import Path

from playwright.sync_api import sync_playwright

URL = (sys.argv[1] if len(sys.argv) > 1 else "http://localhost:5173").rstrip("/")
OUT = Path(__file__).resolve().parent.parent / "src" / "body.poses.json"
ARGS = ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"]
# Out at sea, clear of every island, and the isle's beach (`spawn()`), side on.
SEA = (20.0, 140.0, 0.6)

# name, where, keys held, seconds before the first pose, poses, seconds between,
# and a key pressed once, as the first pose is taken (a jump).
MOTIONS = [
    ("parked", "sea", [], 1.5, 8, 0.35, None),
    ("cruising", "sea", ["KeyW"], 2.5, 8, 0.15, None),
    ("carve left", "sea", ["KeyW", "KeyA"], 0.8, 8, 0.12, None),
    ("carve right", "sea", ["KeyW", "KeyD"], 0.8, 8, 0.12, None),
    ("jump and landing", "sea", ["KeyW"], 2.5, 14, 0.06, "Space"),
    ("standing with the board", "sand", [], 1.5, 8, 0.3, None),
    ("jogging with the board", "sand", ["KeyW"], 0.8, 10, 0.07, None),
    ("running with the board", "sand", ["KeyW", "ShiftLeft"], 0.8, 10, 0.05, None),
]


def round_pose(p):
    """To the tenth of a millimetre: the fixture is read by a person in a diff."""
    return {k: [round(x, 4) for x in v] if isinstance(v, list) else v for k, v in p.items()}


def main() -> None:
    with sync_playwright() as pw:
        browser = pw.chromium.launch(args=ARGS)
        context = browser.new_context(viewport={"width": 120, "height": 90})
        # A calm sea: a roller under him is a jump nobody asked for.
        context.add_init_script("localStorage.setItem('pinchs.sea', 'calm')")
        page = context.new_page()
        # The parts of the frame that cost and that he is not: so that two frames
        # running are a sixtieth apart and not a tenth, even in software.
        page.goto(f"{URL}/en/world?debug&hd=0&off=post,water,dome,spray,landmarks,isle,islands,adapt")
        page.wait_for_function("() => window.__pose && window.__put", timeout=120_000)
        page.wait_for_selector(".curtain", state="detached", timeout=60_000)
        sand = page.evaluate(
            "() => import('/src/isles.ts').then((m) => { const s = m.spawn(true); return [s.x, s.z, s.yaw + Math.PI / 2] })")
        page.locator("canvas").first.click(position={"x": 10, "y": 10})
        runs = []
        for name, where, keys, settle, n, every, tap in MOTIONS:
            x, z, yaw = SEA if where == "sea" else sand
            page.evaluate("([x, z, y, a]) => window.__put(x, z, y, a)", [x, z, yaw, 0 if where == "sea" else 1])
            time.sleep(1.0)
            for k in keys:
                page.keyboard.down(k)
            time.sleep(settle)
            if tap:
                page.keyboard.press(tap)
            frames = []
            for _ in range(n):
                frames.append(page.evaluate("() => window.__pose()"))  # a pose and the next frame's
                time.sleep(every)
            for k in keys:
                page.keyboard.up(k)
            for f in frames:
                f["pose"] = round_pose(f["pose"])
                f["next"] = round_pose(f["next"])
                f["dt"] = round(f["dt"], 4)
            runs.append({"motion": name, "frames": frames})
            print(f"{name}: {len(frames)} poses")
        browser.close()
    OUT.write_text(json.dumps(runs, separators=(",", ":")) + "\n")
    print(f"wrote {OUT.relative_to(Path.cwd()) if OUT.is_relative_to(Path.cwd()) else OUT}, {OUT.stat().st_size // 1024} kB")


if __name__ == "__main__":
    main()
