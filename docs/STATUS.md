`# Status

Single source of truth for what is built. Update the boxes in the same commit as
the work — a status file that lags is worse than none.

Phases and their exit tests are in `BUILD-PLAN.md`. This file only tracks state.

## Phase 0 — Baseline

- [x] Vite 7 + React 19 + TypeScript
- [x] `WebGPURenderer` with automatic WebGL2 fallback
- [x] TSL node materials
- [x] Backend readout in the HUD
- [x] `.gitignore` reviewed, repo initialised, first push

## Phase 1 — Gates (both block Phase 3)

### Track A — Writing  · Seb
- [x] PolarSense case study (EN)
- [x] Arts by Sandra case study (EN)
- [x] Scrubble case study (EN)
- [x] One-line bio + footer links — `src/i18n/index.ts`, three locales
- [x] FR translations — `*.fr.mdx`, reviewed and approved
- [x] NL translations — `*.nl.mdx`, reviewed and approved

### Track B — Blockout  · Seb
- [x] World layout as data — `src/world.ts`
- [x] Placeholder landmarks at true scale, in engine
- [x] Island geometry under each landmark — `src/Islands.tsx`, lathe + coastline wobble
- [ ] Layout judged by flying it: is traversal interesting or a chore?
- [x] Landmark blockout, in code — `src/Landmarks.tsx`, primitives + TSL, no assets
  - [x] Mine — benches, adit, head-frame with sheave, spoil heap
  - [x] Easel and canvas — A-frame, ledge, blank canvas
  - [x] Scrabble board — slab, rim, 15×15 grid in the shader, played tiles, rack
- [ ] Blender models replacing the code blockout *(moved to Phase 4 — they drop
      in behind `<Landmarks />` without touching `App`)*

## Built ahead of schedule

Needed to run Track B's exit test, so built before Phase 2.

- [x] `useInput()` — invariant 8, keyboard
- [x] Flight controller: damped velocity, shortest-arc yaw, bank on turn
- [x] Held-Space climb to a ceiling and sink back; held-Shift speed boost
- [x] Acceleration-driven spring: lean, pitch and suspension bounce on any change
- [x] Follow camera *(fixed-offset then; it swings round to stay astern of the
      heading now — see "The camera turns" at the end of this file)*
- [x] Proximity detection, landmark in range surfaced in the HUD
- [x] `src/Scenery.tsx` — sky, sun, ocean and clouds in TSL, golden hour, zero assets

## Phase 2 — Flat site

- [x] React Router **8**, framework mode, `ssr: false` + `prerender`
      *(v8, not the plan's v7 — see CLAUDE.md, Stack)*
- [x] MDX via `@mdx-js/rollup` + `remark-frontmatter` + `remark-mdx-frontmatter`
- [x] Locale routing `/en /fr /nl` + `hreflang` + canonical (root redirect in nginx)
- [x] `src/i18n/` typed strings per locale — English defines the shape, so a
      missing key in `fr` or `nl` is a type error
- [x] Routes: `/{lang}`, `/{lang}/work`, `/{lang}/work/{slug}`, `/{lang}/404`
      *(`/{lang}/world` joined them with the landing page — last section)*
- [x] Typography and layout — system stack, one rhythm unit, dark
- [x] Footer — name, one line, email, GitHub
- [x] Deploy tooling — `deploy.sh` (build + rsync + smoke test) and
      `deploy/nginx.conf`, self-hosted instead of Cloudflare Pages
- [ ] First deploy run: `./deploy.sh` *(Seb — server setup steps in README)*
- [ ] DNS A records for `pinchs.be` and `www` → the server
- [ ] TLS via `certbot --nginx`
- [ ] Exit: Lighthouse 100, usable with JS off, live in three languages

### Verified, on a throwaway install in Claude's container

Not on Seb's machine — `npm install` there is forbidden. Re-run after installing.

- [x] `tsc -b` clean under `"strict": true`, which the config had never set
- [x] 19 routes prerendered: 3 locales × (home, work, 3 case studies, 404) + `/world`
- [x] Case studies render in full with JavaScript disabled, styled, no console errors
- [x] `<html lang>`, `hreflang`, `x-default` and canonical correct per locale,
      and canonicals carry no trailing slash
- [x] First-route JS **127 kB gz** (budget 200) · canvas chunk **427 kB gz**
      (budget 600) · CSS 1.6 kB gz
- [x] `three` is in no prerendered document and in no first-route chunk
- [ ] Lighthouse — needs the real deploy

### No webfont

Deliberate, against the plan's "one variable font, subset per locale": zero bytes,
zero requests, no swap, nothing to subset three ways. The craft here is measure,
rhythm and colour. A typeface can land in Phase 4 with the shaders if it earns it.

### Deviations to know about

- `/world` existed, prerendered but unlinked and `noindex`, so Track B's exit
  test was runnable while the flat site shipped. **Retired in Phase 3** — the
  scene is behind `/{lang}` now and an unlinked route had nothing left to hold.
  *(Un-retired with the landing page — it is `/{lang}/world`, and linked.)*
- `src/Scenery.tsx` and `src/Landmarks.tsx` were type-broken against
  `@types/three` 0.185.4 (`Vec3` was aliased to what `vec3()` returns, which is
  narrower than what every operator returns). Fixed, because `npm run build` now
  type-checks first.
- `index.html`, `src/main.tsx` and `src/App.css` are gone — framework mode owns
  the document.
- `@vitejs/plugin-react` removed: React Router's Vite plugin does refresh itself.

### New dependencies

| Package | Why | Runtime cost |
|---|---|---|
| `react-router` | the router, and Phase 3's push-without-remount | in the 127 kB gz above |
| `@react-router/dev` | typegen, build, prerender | build only |
| `@mdx-js/rollup` | content is files | build only |
| `remark-frontmatter`, `remark-mdx-frontmatter` | frontmatter as an export | build only |
| `@types/mdx` | types for `*.mdx` | none |

## Phase 3 — The world

- [x] Canvas moved into the root layout, mounts once — `src/WorldGate.tsx`,
      rendered by `root.tsx` above every route. `/world` is retired
- [x] Landmarks mapped from content, not hardcoded — `src/world.ts` reads
      `PROJECTS`, and the placement is English frontmatter
- [x] Proximity opens a panel and pushes the URL without remounting
- [x] Deep link spawns beside the landmark with its panel open
- [x] Skip link, first in tab order — and it goes to the flat index when the
      world is showing, because there is no "content" below the fold to skip to
- [x] Full keyboard path to every landmark — tab order on the world's home page
      is skip · wordmark · work · FR · NL · the three landmarks · contact
- [x] No-WebGL path: canvas never mounts
- [x] `prefers-reduced-motion` honoured
- [x] Canvas and models behind a dynamic `import()`
- [x] `?debug`: proximity radii, blockout wireframes, waypoints, backend, fps
- [ ] Exit: walk every route twice, canvas on and canvas forced off, on real
      hardware *(Seb — verified headless below, but 1fps under swiftshader is
      not a judgement of how it feels)*

### How it fits together

`WorldGate` is the whole seam, and it is a function of the URL:

- `isWorldPath()` (`src/i18n/locales.ts`) says the world shows behind `/{lang}`
  and `/{lang}/work/{slug}`, and behind nothing else. *(`/{lang}` became the
  landing page — it is `/{lang}/world` now; see the last section.)* The flat index the skip
  link points at, and the 404, are reading surfaces with nothing moving.
- The canvas mounts the first time a route wants it and then never unmounts
  (invariant 3). Routes with no world set `frameloop="never"`, disable
  `useInput` and hide the layer — verified by tagging the `<canvas>` element and
  finding the same one after a round trip through `/en/work`.
- Proximity is an event, not state: `Ship` pushes `/{lang}/work/{slug}` and
  everything else — the panel, the landmark highlight, the ship's own spawn —
  reads the URL back. There is no second copy of "which panel is open".
- Flying out pops the pushed entry rather than adding one, so a lap of the world
  leaves history at two entries, not eight.

### Decisions taken in this phase

- **The panel is a card, not the case study.** Flying into a landmark opens
  title, year, stack, summary and a link out. Seb's call, over rendering the
  full prose in the panel.
- **`?read` is the way out**, and a query rather than client state so it
  survives a reload, a share and the back button. The flat index links carry it.
  A visitor who arrives from a search result on a machine that can run the world
  therefore gets the card first — that is the cost of the choice above, and the
  prerendered document is still the full article for everything without JS.
- **Touch gets no world.** `(pointer: fine)` is part of the mount test. Mobile
  is Phase 6, and a world you cannot steer is worse than no world.
  *(Superseded in Phase 6 — touch can steer now, and the pointer test is gone.)*
- **The capability probe asks for WebGL2**, not `navigator.gpu`: the property
  existing is not the adapter working, and three's own fallback is WebGL2. An
  earlier version trusted `navigator.gpu` and mounted a canvas that then threw.
- **The HUD lost the landmark label** — the panel says which landmark this is,
  in the right language — and the renderer backend moved behind `?debug`.
- `src/App.tsx` is now `src/Scene.tsx`. `src/routes/world.tsx` is gone; 18
  routes prerender instead of 19.
- **`/` redirects in dev too**, via a four-line `apply: 'serve'` plugin in
  `vite.config.ts`. `/` matches the root route with no child and renders an
  empty document; nginx has always redirected it in production, so the dev
  server was the only place that showed a black screen. Pre-existing, and
  only noticed once `/world` stopped being the URL you type.

### Content gained the world's geometry

`{slug}.en.mdx` now carries `order`, `pos`, `size`, `radius` and `waypoint`
alongside `landmark`, and `src/world.ts` maps them. `pos` and `waypoint` are XZ
only — the plateau height is one constant and does not belong in three files.
PolarSense's waypoint moved from `[-10, 0, -4]` to `[-10.5, -6]`: the old one
was 5.66 out with a radius of 5, so a deep link would have spawned the ship just
outside the landmark it had just opened, and the panel would have closed itself
one frame later. `world.ts` now asserts that in dev, both for the waypoint and
for two islands overlapping.

`Landmarks.tsx` keys its shapes off `landmark`, not off the slug: a slug is a
URL, not a model name, and two projects may want the same shape.

### Needs Seb

- **`worldControls` in `fr` and `nl` is unreviewed** (`src/i18n/index.ts`) — the
  one new UI string this phase added, machine-drafted, and CLAUDE.md says those
  do not ship unreviewed. The French line says ZQSD on purpose: `useInput` reads
  physical key codes, so it is the same three keys under the same fingers.
- Track B's last gate, *is traversal interesting or a chore*, is still open.
  Phase 3 was built over it on Seb's go-ahead; landmark positions are data, so
  moving them touches none of the above.

### Verified, on a throwaway install in Claude's container

Not on Seb's machine — `npm install` there is forbidden. Note that
`react-router typegen` and `oxlint` cannot run from Claude's Linux VM at all:
both ship native bindings built for macOS arm64. `tsc -b` and the checks do run
there, against the types typegen last wrote.

- [x] `tsc -b` clean, `node src/i18n/locales.check.ts` green
- [x] 18 routes prerendered; production build walked at `/en /fr /nl`
- [x] First-route JS **126.8 kB gz** (budget 200) · canvas chunk **422 kB gz**
      (budget 600) · CSS 2.0 kB gz. No `WebGPURenderer` and no scene chunk in
      any prerendered document
- [x] Canvas element identity survives `/en` → `/en/work/polarsense` →
      `/en/work` → back
- [x] Flying into Scrubble pushed `/en/work/scrubble` and opened the card;
      flying out popped back to `/en` with history at the same depth
- [x] Deep link to `/en/work/scrubble` spawned the ship inside the radius with
      the card open, and did not close it
- [x] Card → *read the case study* → `?read`, 964 words of prose, canvas still
      mounted and switched off; back returns to the card
- [x] WebGL2 unavailable: canvas never mounts, the case study is the full
      article, console clean
- [x] Coarse pointer (Pixel 7 profile): no world, full article
- [x] `prefers-reduced-motion`: world mounts, nothing drifts
- [x] Tab order and Enter on a landmark link both correct; Space on a focused
      link does not fly the ship
- [ ] Lighthouse — still needs the real deploy

## Phase 4 — Craft

- [x] Detailed models replacing blockout, one at a time
  - [x] Mine — PolarSense. `tools/mine.py`, `src/models/mine.glb`
  - [x] Easel — Arts by Sandra. `tools/easel.py`, `src/models/easel.glb`
  - [x] Board — Scrubble. `tools/board.py`, `src/models/board.glb`
- [x] TSL shaders derived from what each project does
  - [x] The mine's veins are PolarSense's columns — `src/Landmarks.tsx`
  - [x] The easel's canvas resolves on approach
  - [x] The Scrabble tiles settle into the move that was there
  - [x] The sudoku's rain settles into the repository's own puzzle — a
        hologram, since the tray was replaced; "The sudoku is a hologram" below
- [x] The sun swung round, so the visitor sees lit faces — `src/Scenery.tsx`
      *(the finding below, and Seb's call between the two honest fixes)*
- [x] Post-processing — FXAA and an emissive-only bloom — `src/Post.tsx`
- [x] GPU compute particles where WebGPU is available — the spray under the
      ship, `src/Particles.tsx`. Nothing at all on WebGL2, on purpose
- [x] Ambient sound, off by default — synthesised, `src/Sound.tsx`

### Post-processing

Two effects, in `src/Post.tsx`, and the argument for each is why there are only
two. Seb's call between three chains; this was the middle one.

**FXAA**, because rendering through a target is exactly what costs the
anti-aliasing the plain canvas got for free — so a chain with no AA in it is a
net loss before its first effect. And this world is the worst case for it: the
mine's head-frame is a lattice of thin diagonals against a smooth gradient sky,
which is the shape that aliases worst. Side by side at 1000 × 640, the staircase
on those diagonals is gone.

**Bloom off the emissive buffer, at threshold zero.** BUILD-PLAN says "bloom is
not a personality", and the way it becomes one is a luminance threshold:
everything the sun hits hard enough starts to glow and the frame turns to soup.
Instead the pass renders `emissive` to its own MRT target and blooms only that,
so nothing can glow unless a material declares it emits. Here that is exactly two
things — the ship's pulsing lamp, and the ore in the mine's veins, which is the
whole claim that you can read PolarSense's schema without going into the adit.
The sky, the sun's glow, the glitter on the water and every lit surface go to
`output` and cannot reach the bloom however bright they get. There is no
threshold to tune and no way for a new bright material to start blooming by
accident; `strength` and `radius` are the only two numbers, and how bright a
thing glows stays the emissive value its material already chose.

Order is not free: bloom belongs in linear HDR before tone mapping, FXAA wants
sRGB after it. Hence `outputColorTransform = false` on the pipeline and an
explicit `renderOutput` between the two. A sky patch measured across both builds
came back within noise, so the committed golden hour is unchanged — this pass
adds a halo and takes away jaggies, and does nothing else.

**On both backends.** TSL compiles the one graph to WGSL and to GLSL and MRT is
native to WebGL2, so supporting the fallback costs a line of nothing; one look
was worth more than the frames a branch might have saved. If it turns out to cost
too much on WebGL2 that becomes a measured decision, not a guess made here.

`Post` renders at `useFrame` priority 1, which is what takes the frame away from
r3f. `frameloop` still decides whether it runs at all, so a route with no world
costs nothing, and `PassNode` and `BloomNode` both resize themselves off the
renderer — there is no resize handler.

#### Verified, on a throwaway install in Claude's container

- [x] `tsc -b` clean, `node src/i18n/locales.check.ts` green, 18 routes
      prerendered. `oxlint` and `typegen` still cannot run from the Linux VM
- [x] Canvas chunk **447 kB gz**, up 25 from 422 (budget 600). First-route JS
      **127 kB gz**, unchanged (budget 200). No `WebGPURenderer` and no scene
      chunk in any prerendered document
- [x] Walked headless under swiftshader at `/en` and at
      `/en/work/polarsense`, WebGL2 backend: no page errors, no shader
      compilation failures, console clean
- [x] Screenshotted with and against a build with `<Post />` removed. The
      head-frame's diagonals are anti-aliased; the ship's lamps have a halo and
      bleed onto the hull; the veins pick up a wash. Nothing else glows
- [x] A sky patch measured on both builds came back within cloud-drift noise —
      no double colour transform, no shift in the committed look
- [ ] 60fps with the chain on, and whether the halo is the strength Seb wants —
      real hardware only. Swiftshader renders this at about 1fps and has no
      opinion about either

### The pipeline

Seb's call, over detailing in code: the models are **Blender, scripted**.
One script per landmark — `tools/mine.py`, `tools/easel.py`, `tools/board.py` — running Blender
headless as a Python module (`pip install "bpy==4.5.13"`, which wants Python
3.11). Each writes both a `.blend` to open and sculpt and the `.glb` the site
loads. Re-running rebuilds both, so the script stays the source and the .blend
stays an output rather than a second thing to keep in sync.

`tools/landmark.py` holds what all of them need: the three-space-to-Blender
conversion, a box or cylinder between two points, a slab with three rotations, a
stone, the box-and-triangle gate, and the export and preview steps. Not an
abstraction over landmarks — no base class, no `Landmark` type — just the
fifteen functions each script would otherwise carry a copy of. Extracting it
left `mine.glb` byte-identical.

Nothing about the pipeline in BUILD-PLAN survived contact except its shape:

- **No Draco, no KTX2, no gltf-transform, no gltfjsx.** The raw export is 381 kB
  and **163 kB gzipped**, against a 300 kB budget — so the whole compression
  stage would buy nothing and cost a decoder fetched at runtime. `deploy/nginx.conf`
  gained `model/gltf-binary` in `gzip_types`; that is the entire asset pipeline.
- **The glTF carries geometry and nothing else** — `export_materials='NONE'`, no
  UVs, no tangents. Every surface is still shaded by the TSL in `Landmarks.tsx`.
  The strata are PolarSense's schema and they read world Y, which a baked texture
  cannot; and it keeps the proximity highlight working on a model exactly as it
  works on a blockout, because both ask the same two material sets for their
  colours.
- **Mesh names are the material keys.** `rock_cut`, `frame_easel`,
  `panel_canvases` → the `rock`, `frame` and `panel` materials. Checked twice: an
  unknown prefix is an assertion at build time in `landmark.py` and a
  `console.assert` in dev in the browser, rather than a black mesh found later.
- The adit is a real hole, cut with a boolean, because the saucer hovers at 0.45
  and the portal is 0.92 high: a visitor will fly at it, and a painted-on mouth
  is a promise the world breaks on the first try. The tunnel walls belong to the
  rock mesh, so the strata run from the hillside into the hole.

`tools/mine.py --render out.png` writes three views. Its light is deliberately
**not** the scene's — see the finding below.

### The mine — PolarSense

A terraced cut with a bored adit, a head-frame over the shaft, and the spoil.
The adit is a real hole, cut with a boolean, because the saucer hovers at 0.45
and the portal is 0.92 high: a visitor will fly at it, and a painted-on mouth is
a promise the world breaks on the first try. The tunnel walls belong to the rock
mesh, so the strata run from the hillside into the hole.

### The easel — Arts by Sandra

**Not one easel.** Sandra teaches, sells her own work and rents the studio, and
the case study's own line is "three different conversations, funnelled into one
form she can actually answer". So the landmark is a working corner: a canvas on
the easel, a stretched one waiting on the table, a small finished one leaning on
its end, and the brushes and palette where they were put down. Three canvases,
one place.

**The frontmatter box grew, 2 × 3 × 2 → 3 × 2.7 × 1.6.** A single easel at two
metres, alone on an island of nearly eight, reads as an ornament dropped on a
lawn — the mine fills its box and this filled a fifth of its island. `radius` is
deliberately untouched: it sets both the proximity trigger and the island, and
`waypoint` is 3.6 out, so shrinking it would have moved two more numbers and
changed how the landmark feels to fly into. Undoing all of it is deleting the
`build_table` and `build_props` calls in `main` and putting `size` back.

The canvas on the easel is **blank on purpose**. What resolves on it as the
visitor approaches is the next Phase 4 item — a TSL shader — and anything
legible painted into the model runs straight into invariant 2.

### The board — Scrubble

A board is flat, and that was the problem: the frontmatter box was 6 × 0.4 × 6
and the saucer hovers at 0.45, so the visitor flew over a rug. The mine is three
and a half metres of silhouette, the easel two and a half; this was four hundred
millimetres of nothing.

**The box grew, 6 × 0.4 × 6 → 6 × 1 × 6**, and what fills it is the case study's
own first line — *"the move you played is not the move that was there."* Seven
tiles hang above the empty squares they would have gone in: the bingo nobody at
the table saw, hooked under the played column and running out to the edge. It is
what Scrubble does, it is the only thing that gives this landmark a shape against
the sky, and it is the geometry the *tiles settle into a real word* item
animates. They are stepped and tipped rather than level, because with no shadow
maps height alone does not say "in the air" — a rank of tiles at one height reads
as a plank.

Kept from the blockout, deliberately: the grid and the premium squares stay in
the shader rather than becoming geometry, so the plate is one slab and has to
stay centred on the group origin — the shader reads `positionLocal.xz`. Tiles
are blank; letters are text and text belongs in the DOM (invariant 2), and the
crossword reads from the shape of the cluster. The found tiles are their own
mesh, `panel_found`, so a shader can single them out later without a second
model.

### Measured

| | mine | easel | board |
|---|---|---|---|
| built | 4.90 × 3.29 × 4.78 | 2.94 × 2.61 × 1.25 | 5.96 × 0.98 × 5.96 |
| frontmatter box | 5 × 3.5 × 5 | 3 × 2.7 × 1.6 | 6 × 1 × 6 |
| triangles (budget 25k) | 15,412 | 2,012 | 1,464 |
| gzipped (budget 300 kB) | 163 kB | 24 kB | 11 kB |

All three sit at y −0.06 or above, inside the −0.08 `Landmarks.tsx` allows.
**198 kB gz for the whole world's models**, against a 3 MB budget — the mine is
five sixths of it, and it is a heightfield.
- Canvas chunk **449 kB gz** (budget 600, was 422 — `useGLTF` and `GLTFLoader`
  are the +27; the second and third models added nothing to it). First-route JS
  **unchanged at ~130 kB gz**; no `.glb` is referenced by any prerendered
  document
- `npx tsc -b` clean, `locales.check.ts` green; 18 routes still prerender
- Walked headless under swiftshader at all three case-study URLs: every model
  loads (200) and renders with the TSL materials — including the board's grid
  and premium squares, which are still shader and still line up with the tiles.
  No page errors, console clean but for three's own WebGPU-unavailable notice.
  In dev the box-fit and material-key assertions are silent

### Two frontmatter boxes grew

`size` is a contract, not a description — the island, the proximity radius and
the ship's clearance are sized from it — so both changes are here rather than
quiet: the easel 2 × 3 × 2 → 3 × 2.7 × 1.6, the board 6 × 0.4 × 6 → 6 × 1 × 6.
Neither touches `radius`, so no waypoint moved and nothing about how a landmark
feels to fly into changed. The mine's box is untouched.

### New dependency: none, but drei is now actually used

`@react-three/drei` has been in `package.json` since Phase 0 and imported
nowhere. `useGLTF` is the first thing to use it — caching, Suspense and the
loader for 27 kB gz inside the canvas chunk, against hand-rolling a loader for
one file.

### The three shaders

Each one is the project, not a texture. All three live in `makeMats` in
`src/Landmarks.tsx`, which is now the only file Phase 4's craft touches besides
the sun.

**The mine — veins as columns.** The strata were already the file's rows. The
veins are its columns: dead straight, vertical, cut through every bench and on
into the adit, where a faint emissive keeps them readable in a hole the sun
cannot reach — the claim PolarSense makes is that you can see the schema without
running the file. Rows bend and columns do not, which is why the strata carry the
lateral wobble and the veins carry none. Their axis is set across the mine's cut
face, because rock is the mine's material and nothing else uses it; vein planes
parallel to that face would have washed it instead of striping it.

*Also changed here:* the strata wobble came down from 0.14 to 0.06. At 0.14 the
lateral bend was most of a band's own period, so the layers read as camouflage
rather than as strata — and a vein crossing camouflage reads as nothing at all.

**The easel — the canvas resolves.** Three colour fields: scattered, soft and
pale from across the island, drawn together and saturated by the time the ship is
parked. Sandra teaches, sells her own work and rents the studio, and the case
study's line is "three different conversations, funnelled into one form she can
actually answer" — so what resolves is three things becoming one composition.
Nothing legible is painted (invariant 2). The field is measured in the landmark's
own space, `x` across and `y + z` up, so one expression serves a canvas standing
on the easel and one lying flat on a table; it is anchored on the easel's canvas
and reaches the finished one leaning on the table, while the stretched one
waiting on the table falls outside it and stays primed, which is what
`tools/easel.py` says that canvas is.

The painting is the one thing in the world that does **not** take the proximity
tint. The highlight washes a landmark 72% toward cyan exactly when the visitor is
close enough for the painting to have resolved, and a painting the colour of the
highlight is not a painting. It reads as paint on a tinted ground instead.

**The board — the tiles settle.** The seven that hang over the squares they
belong in come down as the visitor arrives, the tile nearest the played word
first, so the hook lands before what hangs off it. The tip goes as each one
falls: a tile is tipped to say it is in the air, and a tipped tile lying on a
board buries a corner in it. Each tile is identified in the shader by its own x,
which is what keeps this one material over one mesh instead of seven of anything;
the constants it lands them on mirror `tools/board.py` and are commented as such
in both files.

Under `prefers-reduced-motion` the tiles stay up. Settling is the only thing in
Phase 4 that moves geometry, and hanging is the pose the model was built for —
collapsing them flat would take the landmark's silhouette with it (invariant 6).

**How "approach" is measured.** From the ship, not from the camera — `CAM_OFFSET`
is now exported from `src/Ship.tsx` for exactly this. The camera sits 7.2 behind
the ship in *world* Z and never turns, so the board (at +Z) is always nearer the
camera than the ship is, and the easel (at -Z) always further: a camera-distance
shader resolves the board from the middle of the world and the easel only when
you are sitting on it. From the ship, approach means the same thing at all three
— about 13 units out at the world's centre, about 4 parked at a waypoint.

### Two things the screenshots turned up

- **Mesh names now pick a material by their whole name first, prefix second.**
  `panel_canvases` and `panel_found` needed their own shaders and would otherwise
  have dragged the Scrabble tiles and the easel's canvases along with them. No
  model changed and no mesh was renamed; `landmark.py`'s prefix assertion still
  holds.
- **`board_palette` was drawing Scrabble grid lines across a paint palette.**
  `tools/easel.py` gives the palette the board material on purpose — it wants a
  different colour — but the board material has carried the 15x15 grid since
  Phase 4's models. It has its own flat material now.

### The finding is fixed, and it cost the golden hour in frame

Phase 4 recorded this and left it for Seb: the camera never turns, so it only
ever sees surfaces facing +Z, and the sun was at -Z. Every landmark showed its
shadow side, lit by fill alone, and a benched rock face and a smooth one were
the same flat grey.

**Seb chose the swing** over a second light. `SUN` is now `(-0.66, 0.27, 0.70)`
— the same 16 degrees up, round to port and behind, so it rakes the faces the
visitor is actually looking at and the shadow sides fall to the right of frame
where they model the shape instead of hiding it. Fill came down 2.8 to 2.1 to buy
the contrast back; at 1.7 the mine's shadow side crushed to navy.

The cost, paid knowingly: the sun disc, its glow and the glitter path on the
water are all behind the camera now, so none of them is in frame. The sky in view
is the anti-solar half. The haze warmth was wrapped right round the horizon
rather than clamped to the sun's side, which keeps a warm band low and to the
left, but the frame is a cool blue afternoon where it used to be a hazy gold.
Side by side, the old frame is flatter and hazier and the mine is a silhouette in
it; the new one has form. **If the trade reads wrong on real hardware, the whole
of it is three numbers in `Scenery.tsx`.**

### Verified for the shaders, on a throwaway install in Claude's container

Not on Seb's machine. Same caveats as before: `npm install` is forbidden in the
project folder, and `react-router typegen` and `oxlint` cannot run from Claude's
Linux VM at all.

- [x] `npx tsc -b` clean, `node src/i18n/locales.check.ts` green; 18 routes still
      prerender; `oxlint` clean on the three files touched
- [x] Canvas chunk **444 kB gz** (budget 600), everything else **131 kB gz**
      (budget 200). No `.glb` and no `WebGPURenderer` in any prerendered document
- [x] Walked headless under swiftshader at `/en` and all three case studies, with
      the world on: no page errors, console clean
- [x] The tiles settle. Screenshotted with the drop forced to 0 and to 1: they
      come down from the stepped cascade and land flat, in their squares, on the
      grid, hooked under the played column
- [x] The veins read as gold seams down the benches, not as a wash
- [x] The painting resolves on the easel's canvas and keeps its own colours
      inside the proximity highlight; the canvas on the table stays primed
- [x] The sun swing screenshotted before and after at `/en` and at the mine
- [ ] 60fps, and whether the new frame is the one Seb wants — real hardware only.
      Swiftshader renders it at about 1fps and has no opinion about either

### Two things worth Seb's eye while he is in there

- **The easel is behind the panel when you arrive.** Its waypoint sits to the
  landmark's left, the card is on the right of the screen, and the camera does
  not turn — so flying to Arts by Sandra parks the visitor looking at open water
  with the easel hidden under the card. The mine and the board are both clear of
  it. It is one number in `arts-by-sandra.en.mdx` (`waypoint`), and it is a
  layout judgement, so it is here rather than changed.
- **The board is only visible from close.** It sits at +Z and the camera is 7.2
  behind the ship in world Z, so the board only crosses into frame at about 7
  units out. The settle window was pulled in to 8.5 to 4.2 to fit inside that,
  but it does mean the tiles are already coming down when the board appears.

## The spray — Phase 4's compute particles

The saucer hovers, it points a beam at the water, and until now the water did
not notice. `src/Particles.tsx` is 2048 droplets of sea spray thrown off the
downwash: one compute dispatch, one draw call, no assets, and the CPU sends five
uniforms a frame whatever the count is.

It also does a job nothing else in the world does. The open sea has no landmarks
in it, so at 7.5 units per second over water nothing moves but the horizon and
the ship reads as parked. The plume is the speedometer.

**Density follows the ship, and that is a choice, not physics.** A hover's worth
of downwash is constant, but 2048 droplets piled into one ring 0.95 across read
as cotton wool — screenshotted, and it was worse than nothing. So `emit` runs
from 0.22 of full density at a stop to all of it at cruise, where the plume
smears over eight units and reads as a wake. `emit` is a *density* rather than a
switch: each droplet draws against it at respawn and sits the lifetime out under
the sea if it loses, so the spray thins instead of cutting. That is also what
stops it at a shoreline and what dries it up as the ship climbs — Space lifts
past the top of the fade, so rising takes the spray with it.

**Where the sea is now lives in `world.ts`.** `overWater()` and `ISLAND_SPREAD`
moved there out of `Islands.tsx`: two files guessing separately at one coastline
is one file too many, and spray over a beach is the failure that would have
looked like a shader bug.

**`Ship` publishes its hull position and velocity** as a module-level `SHIP`,
next to the `CAM_OFFSET` that `Landmarks` already reads. The alternative is
lifting the ship's state into `Scene` and threading it through a component that
has no other interest in it.

### WebGL2 gets nothing, and that is the decision

BUILD-PLAN allows "a cheaper path or nothing where it is not", and this is the
nothing. What makes these particles worth having is that their state never
leaves the GPU. WebGL2 has no compute stage, so the cheaper path is not a
cheaper version of this effect — it is a *second* effect, with the state in a
texture or on the CPU, written and tuned and debugged separately, to put foam
under a saucer. The world without it is the world as it shipped in Phase 4, and
`?debug` names the backend, so which one you are on is never a guess.

Not mounted at all under `prefers-reduced-motion` either (invariant 6): spray is
idle motion by definition and there is no still version of it.

### Verified, on a throwaway install in Claude's container

Same caveats as the last pass, and one new one — see below.

- [x] `npx tsc -b` clean, `node src/i18n/locales.check.ts` green; 18 routes still
      prerender; `oxlint` adds no new warning (`Ship.tsx`'s
      `only-export-components` predates this — `CAM_OFFSET` was already there)
- [x] Canvas chunk **437.7 kB gz** against 436.8 without the file — **+0.9 kB**,
      budget 600. First-route JS **128.2 kB gz** (budget 200), unchanged. No
      `Scene` chunk and no `WebGPURenderer` in any of the 20 prerendered
      documents
- [x] **Ran on the WebGPU backend**, not only the fallback: headless Chromium
      with SwiftShader's Vulkan adapter, HUD reading `WebGPU`. The compute pass
      compiles to WGSL and dispatches, the sprites draw from the storage buffer,
      console clean and no page errors
- [x] Screenshotted hovering (a light disturbance under the hull), at cruise (a
      trailing wake), climbing on Space (gone), and parked at the mine's
      waypoint (gone — the ship is over an island)
- [x] WebGL2 backend, same walk: the world stands, no spray, and the only
      console output is three's own WebGPU-unavailable notice
- [x] `prefers-reduced-motion` on both backends: no particles, no errors
- [ ] 60fps with the plume up, and whether the density and droplet size read
      right — real hardware only. Swiftshader draws this at 1fps and has no
      opinion about either. The knobs are the constants at the top of
      `Particles.tsx`, and `COUNT`, `OPACITY` and `SIZE` are the three that
      matter

**One caveat that is new.** To get a WebGPU run at all, three 0.185's
`GPUTextureViewDescriptor` had to be patched *in the container's own
`node_modules`* — it sends `swizzle: 'rgba'`, which the container's Chromium 141
rejects because the spec changed shape after it shipped. Nothing in this repo
was touched for it, and the same code runs unpatched on a current browser. It
does mean the WebGPU walk above proves the shaders and the plumbing, not that
this exact three-plus-Chromium pair is happy everywhere.

## The sound — Phase 4's last item

BUILD-PLAN gated this one on *only if it earns its place*. `src/Sound.tsx` is
the argument: every layer is a function of something the world already knows,
and one of them does a job nothing else in the world does.

**Synthesised, not sampled.** Web Audio and nothing else — no dependency, no
files, **+1.4 kB gz** in the canvas chunk. Two ambience loops would have been
the first bytes in this world that are not geometry, plus a licence to keep
track of, against a sky, an ocean and a set of clouds that are all TSL and cost
nothing. There was no case for sound being the exception.

**Off by default, and the toggle is the gesture.** No browser starts audio
without one, so the constraint and the courtesy want the same thing. Nothing is
constructed until the visitor clicks: no `AudioContext`, no noise buffer, no tab
marked as playing, no cost at all to a visitor who never asks. It is also
deliberately **not remembered** between visits — a returning visitor cannot be
given sound before they have clicked anything, so a stored *on* would only ever
be a toggle that lies about its own state.

### Four layers, and each one is already in the world

| | what it is | driven by |
|---|---|---|
| sea | pink noise, lowpass 420 Hz, two swells that never line up | `overWater()` — half level parked on an island |
| wind | the same noise, bandpass 1150 Hz | altitude, opening as Space lifts the ship |
| hum | two triangles 7 cents apart, beating at about 0.2 Hz | speed: 52 Hz idle → 74 Hz at full boost |
| voice | one per landmark | proximity, full inside `radius`, gone at 3 × it |

**The hum is what earns the feature.** The spray is WebGPU-only, on purpose, so
on the WebGL2 fallback nothing in the frame says how fast you are crossing
featureless water. The hum says it on both backends — the only part of Phase 4's
craft that reaches the fallback at all. The wind opens exactly where the spray
dries up, so one hands over to the other.

**The voices are the projects, the way the shaders are.** Keyed off `landmark`
and not off the slug, the same convention `Landmarks.tsx` keys its meshes on.
The mine is the head-frame's sheave turning — two sines a fifth apart through a
lowpass, a knock with a body, and a winch is what a shaft sounds like when
something is being brought up out of it. The easel is one stroke and then the
pause where she stands back and looks at it — noise through a bandpass swept
650 → 2300 Hz, slow enough never to settle into a hiss. The board is tiles going
down, two quick and one after a thought: the shader's seven settling, heard from
the other side of the table. An ambient pad under all three would have said
nothing about any of them.

Envelopes are **scheduled** in the audio thread rather than driven frame by
frame — a five-millisecond attack is a third of a frame at 60fps, and a knock
without its attack is a thud. Nothing is scheduled while it is inaudible, so
arriving at a landmark never fires everything it missed at once.

### The control

One button, in the HUD, last in the tab order — behind the skip link and every
link on the page. The label is one word (`sound` in `src/i18n/index.ts`) and
`aria-pressed` carries the state; the filled or open dot in front of it is CSS,
so there is nothing in the DOM for a screen reader to read twice. It is the
world's only focusable element, and `useInput` already ignores keys aimed at a
button, so Space on it toggles sound rather than flying the ship.

**It is hidden under 54rem**, because `.hud` is — the same rule that hides the
controls hint on a half-screened laptop. Sound is opt-in and optional, so losing
the toggle costs a narrow window nothing it had; worth knowing rather than
worth fixing.

**Not gated on `prefers-reduced-motion`.** Invariant 6 is about motion, and this
is the one thing in the world that only exists because someone asked for it out
loud. Silencing an opt-in on a motion preference would be guessing.

### Needs Seb

- **The mix, on real speakers.** Levels, the sea's swell depth, how loud a knock
  is against the surf — all of it is the constants at the top of `Sound.tsx`,
  and a container with a null audio sink has no opinion about any of it.
- **`sound` in `fr` and `nl` is unreviewed** — 'Son' and 'Geluid'. One word each
  and hard to get wrong, but CLAUDE.md says unreviewed translations do not ship,
  and this is the second one waiting (`worldControls` from Phase 3 is the other).

### Verified, on a throwaway install in Claude's container

Same caveats as the earlier passes: not on Seb's machine, and `typegen` and
`oxlint` cannot run from Claude's Linux VM. Swiftshader draws this world at
about 1.5 fps, which is also why the flight readings below were taken over
20-second holds.

- [x] `npx tsc -b` clean, `node src/i18n/locales.check.ts` green, 18 routes
      prerendered. No `<button>`, no `AudioContext` and no `.glb` in any
      prerendered document; `AudioContext` appears in the canvas chunk and
      nowhere else
- [x] Canvas chunk **449.6 kB gz** against 448.2 with the file stubbed out —
      **+1.4 kB**, budget 600. Everything else **131.3 kB gz** (budget 200),
      unchanged. CSS 2.1 kB gz
- [x] **No `AudioContext` exists on a loaded page.** Constructed on the first
      click, `running`, and the button reads `aria-pressed="true"`
- [x] The drive, read straight off the graph: idle `hum 0.050 @ 52 Hz, wind 0`;
      W held `0.077 @ 61.1 Hz`; W and Shift `0.115 @ 73.8 Hz` — the top of the
      range exactly; Space `wind 0.100`, full; everything released, back to
      `0.050 @ 52 Hz, wind 0`. Sea swells between 0.215 and 0.305 around 0.26
- [x] Parked at each landmark: that landmark's voice at full and the other two
      at exactly zero, the sea pulled back to half over the island, and the
      output pulsing — peak to floor 19× at the mine, 4× at the easel and the
      board, where the envelopes are softer and shorter
- [x] `/en/work` suspends the context and coming back resumes it; toggling off
      fades and suspends. Console clean on every walk, but for three's own
      WebGPU-unavailable notice
- [ ] The mix on real speakers, and 60fps with the graph running — real
      hardware only

## Phase 5 — Hardening

- [ ] Budgets in CI
- [ ] Lighthouse CI
- [ ] Keyboard audit in all three locales
- [ ] Browser matrix incl. WebGL disabled
- [x] OG images per case study — one for three locales, with no words on it but
      the title (`tools/og.py`)

## Phase 6 — Mobile

- [x] Touch feeds `useInput()` — a thumb stick, `src/stick.ts`
- [x] The mount test stops rejecting a coarse pointer — `src/WorldGate.tsx`
- [x] The world's layout on a phone — `src/index.css`, `@media (pointer: coarse)`
- [x] The controls hint says what a thumb does — `worldControlsTouch`
- [ ] Exit: fly it on a real phone. 60fps, the stick's feel, the framing

BUILD-PLAN offered two options and **Seb chose drag-to-fly**, the faithful one,
over tap-to-move. Tap-to-move is less code in the input hook and more code
everywhere else — it needs an autopilot in `Ship`, a raycast layer over the
canvas, and a second way for a landmark to become the URL. Drag-to-fly is one
gesture read into the vector the keyboard already writes, and `Ship.tsx`,
`Particles.tsx` and `Sound.tsx` did not change a line for it.

**Everything is on, on a phone.** No effect is cut and the pixel ratio is not
capped — Seb's call, and an honest one: swiftshader has no opinion about frame
rate, so cutting the post-processing chain here would have been a guess dressed
up as a budget. The particles are already WebGPU-only, which most phones are
not, so the phone's frame is the landmarks, the shaders, the FXAA and the bloom.
If it is a slideshow on real hardware, `<Post />` is one line in `Scene.tsx` and
`dpr` is one prop on the `<Canvas>`.

### The stick

A drag anywhere on the world is a thumb stick measured **from where the finger
went down**, not from the middle of the screen or from a ring drawn somewhere —
so there is nothing to aim at, nothing to draw, and nothing to label. Full
deflection is 72px of travel, a constant rather than a fraction of the viewport
because a thumb is the same size on a phone and on a tablet.

**Boost is the same push, further** — past 1.7 × that travel. It is the one
control that teaches itself, because pushing further has already made the ship
faster before it makes it boost, which is why it is also the one control the
hint does not name. **Rise is a second finger**, anywhere. Neither needs a
button over the world, and the HUD stays one line of text and one toggle.

The arithmetic lives in `src/stick.ts`, on its own and importing nothing, so
`node src/stick.check.ts` can run it — a sign flip, a clamp and a threshold are
exactly what is wrong in one direction and invisible in a screenshot.

**A drag only starts on `.stage`.** A finger that goes down on the panel is
scrolling the case study and one on the header is following a link; once
started, the drag keeps steering wherever the finger goes, which is the reason
the listeners are on `window` and the origin is the finger's own. The mouse is
excluded on purpose — it has a keyboard next to it, and a click-drag over the
world would fight text selection for nothing. `touch-action: none` on `.stage`
is what stops the browser panning and double-tap-zooming underneath all of it.

### Two things the phone changed that the desktop did not ask for

- **`AIM_DOWN` in `Ship.tsx`.** The panel is a sheet across the bottom on touch,
  and a ship the camera centres in the viewport is a ship centred behind that
  sheet — the visitor could not see the thing they were steering. The camera now
  aims 1.15 units below the hull on a coarse pointer, which lifts the ship about
  18% of the screen into the band above the panel and brings the landmarks it is
  flying at up with it. `CAM_OFFSET` is untouched, so no approach distance and
  no proximity radius moved. It costs sky at the top of the frame. Zero on a
  fine pointer, so the committed desktop framing is exactly as it was.
- **The hint lost a control.** Naming boost cost a third line of the HUD in
  Dutch on a 320px screen, and the third line went through the panel. Measured,
  not guessed — see the comment on the panel's `bottom` in `index.css`.

### The layout, and what it costs

The panel is the same card, moved to the bottom, sized to its content up to
40dvh, capped at the site's own measure and centred in what is left — full width
on a phone, a column on a tablet where edge to edge would be a 45em line. The
HUD comes back below it, because on touch it is both the only place the controls
are named and the only way to reach the sound; the world's footer is hidden, the
same trade the narrow-window rule already makes, and its links are on every flat
page.

Two costs worth knowing: **the skip link is keyboard-only**, so on a phone the
way to the flat index is the *Work* link in the header and the project links in
the panel — invariant 5 holds by the second and third of its three routes, not
the first. And **a landscape phone is cramped**: 89px of world between the
header and the panel at 863 × 360. The flat site is one tap away and it is the
same complete article.

### Verified, on a throwaway install in Claude's container

Not on Seb's machine — `npm install` is forbidden in the project folder. This
pass could run `react-router typegen` as well, on the container copy.

- [x] `npx tsc -b` clean, `node src/stick.check.ts` and
      `node src/i18n/locales.check.ts` green, 18 routes still prerender.
      `oxlint src/` adds no new warning
- [x] **Cost of the whole phase: +528 bytes gz**, measured against a build of
      `git archive HEAD` with the same `node_modules`. First-route JS
      129,857 → 129,918 (+61, **126.9 kB**, budget 200) · canvas chunk
      448,297 → 448,645 (+348, **438.1 kB**, budget 600) · CSS 2,034 → 2,153
      (+119, **2.1 kB**)
- [x] No `.hud`, no `WebGPURenderer`, no `.glb` and no `pointerdown` in any of
      the 18 prerendered documents; the touch strings live in the i18n chunk
- [x] **19 input checks, driven as real touch events** through CDP on a Pixel 7
      profile: deadzone at 5px; 72px up is full forward and 72px right is full
      strafe; half deflection is half speed; past the ring is boost; the drag
      keeps steering when the finger slides over the panel; a second finger
      rises and lifting it stops; `touchcancel` mid-drag stops the ship; a drag
      begun on the header or on the panel is ignored; a mouse drag over the
      world is ignored; W, shift and space still work on the same object; and on
      `/en/work` the layer takes no pointers at all
- [x] Screenshotted at Pixel 7 portrait and landscape, iPhone SE, iPad portrait,
      1280 desktop and a 780px window, in EN and FR: the ship clears the panel
      everywhere, the HUD clears it by 22px in the worst case (a two-line hint
      on a 320px screen), and desktop is pixel-for-pixel what it was
- [x] Phone with WebGL2 unavailable: no canvas, and the case study is the full
      941-word article. `?read` and `/en/work` the same. Console clean
- [x] `prefers-reduced-motion` on a phone: world mounts, nothing drifts
- [ ] 60fps on a phone, whether 72px is the right travel, and whether
      `AIM_DOWN` is the right lift — real hardware only. Swiftshader draws this
      at about 1fps and has no opinion about any of them. On a portrait tablet
      the same 1.15 leaves a wide empty band between the ship and the panel,
      which is the one composition where a second number might be worth it

### Needs Seb

- **`worldControlsTouch` in `fr` and `nl` is unreviewed** — machine-drafted, and
  CLAUDE.md says those do not ship. That makes three waiting, with
  `worldControls` from Phase 3 and `sound` from Phase 4.
- **The feel, on a phone.** The stick's travel, the boost ring, whether a second
  finger for rise is discoverable enough to keep. All of them are the three
  constants at the top of `src/stick.ts` and one line in `useInput.ts`.

## The landing page — `/{lang}` is the ocean, `/{lang}/world` is the world

`/{lang}` used to be the world: the canvas mounted on the first route anyone
loaded, and the panel behind it was the bio and the three projects. It is a
landing page now — the sea, the name, one button — and the world has moved one
URL deeper.

### The route came back

Phase 3 retired `/world` because the scene was behind `/{lang}` and an unlinked
route had nothing left to hold. The landing page has taken `/{lang}`, so the
world needs an address again — and this one is linked, shareable and survives a
reload. One line in `routes.ts`, 21 prerendered documents instead of 18.

`isWorldPath()` moved with it: the world shows behind `/{lang}/world` and
`/{lang}/work/{slug}` and behind nothing else. So did the one navigation that
named the home page — flying away from a landmark with nothing to pop now
replaces with `/{lang}/world`, because leaving a landmark is not a reason to
leave the world. The page itself is `src/routes/world.tsx`, the old home
unchanged except for its title, so with no renderer or no JavaScript
`/{lang}/world` is the flat bio and project list it has always been. That is why
the button asks the visitor's hardware nothing: the address it points at is a
complete page either way.

### The ocean was sampled, not picked

The background is two CSS gradients, and every stop was read off a rendered
frame — the median of 210 columns per row, down `Claude outputs/
mobile-desktop-unchanged.png` — rather than eyeballed. A sky of three stops, a
sea of twelve, meeting at `--horizon`.

`--horizon` is 25dvh because the camera's 45° **vertical** field of view puts
the waterline there whatever the window size: a wider window sees more sea, not
a different horizon. `AIM_DOWN` in `Ship.tsx` tips the camera down on a coarse
pointer, which lifts the waterline, and one media query moves the variable to
6dvh — fitted against a phone render, not derived: the analytic 5.7° and the
best-fitting 5dvh agree, and 6 is within noise of both.

The same gradient is on `.stage`, the canvas layer, so it is also what the world
shows while the scene chunk loads and the renderer initialises. Pressing the
button therefore changes nothing on screen until there is a frame to show.

**Measured against the world, same viewport, same build:** worst channel
difference 6/255 over the whole desktop column, apart from two rows at 39–42%
where the world's own frame has an island and the ship's spray in it. On a phone
the far-haze band below the waterline is longer than the desktop's, which one
scale factor cannot reproduce; the residual there is up to 18/255 across about a
sixth of the screen, and it is the one place the still frame is visibly a still
frame.

### The hero centres in the water, not in the window

`padding-top: var(--horizon)` on `main`, so the name, the bio and the button sit
in the middle of everything below the waterline — and move up with it on a
phone. That band is also the darkest water on the page, which is what pays for
the text: `--paper` on it is 4.7:1 at the worst row, so there is no card and no
scrim, and the ocean is left alone. `--paper-dim` would have been 2.4:1, so the
second link is smaller rather than dimmer.

The button is the world's panel shrunk: same glass, same border, same 10px
radius, and gold on hover like every other link on the site. It is an `<a>` —
it goes somewhere, it has a URL, and it works before the JavaScript has loaded.

The footer is the world's: `.landing` joins `.world` on the same four rules, so
the chrome is one set of declarations, not two. One deliberate difference — the
world hides its footer on a narrow window and on touch, where the panel and the
HUD are already there; the landing page has neither, so it keeps it.

`.landing` is written on `<html>` in `root.tsx` rather than toggled in an
effect the way `.world` is, because it has to be in the prerendered document:
with JavaScript off, `/{lang}` is still the ocean.

### Verified, on a throwaway install in Claude's container

Not on Seb's machine — `npm install` is forbidden in the project folder.

- [x] `npm run typecheck` clean, `node src/i18n/locales.check.ts` and
      `node src/stick.check.ts` green, 21 routes prerender
- [x] **Cost: +380 bytes gz, all of it CSS** (2.16 → 2.54 kB). No new
      dependency, no new component, no JavaScript on the landing page beyond the
      router that was already there
- [x] **First-route JS is 23.6 kB gz lighter on `/{lang}`**: 130,224 → 106,601
      bytes gz, because the landing page imports no content and the MDX chunk
      left its first route. `/{lang}/world` and `/{lang}/work` are unchanged at
      130 kB gz (budget 200). The canvas chunk is untouched and still unasked
      for until the button is pressed
- [x] Colour match to the rendered world, 1280×720 and 390×844 — the numbers
      above
- [x] JavaScript off: `/en` is the ocean, the button, and both links;
      `/en/world` is the full flat page
- [x] WebGL2 unavailable: no canvas mounts, `/en/world` is the flat page, and
      the landing page is unchanged — it never asked
- [x] Pressing the button, sampled every ~70ms across the transition: the pixel
      under the water never leaves the water. No flash of the flat site's ink
- [x] Tab order on `/en`: skip · wordmark · Work · FR · NL · **Enter the
      world** · Or read the work · email · GitHub
- [x] `/en/world` → FR keeps the world (`/fr/world`), canonical and `hreflang`
      correct for the new route, `deploy.sh` smoke test probes it

### Needs Seb

- **`enterWorld` and `enterWorldAlt` in `fr` and `nl` are unreviewed** —
  machine-drafted, and CLAUDE.md says those do not ship. That makes five
  waiting, with `worldControls`, `worldControlsTouch` and `sound`.
- **Whether the horizon is in the right place on your screen.** It is measured,
  but it was measured under swiftshader, and the one thing that would give it
  away is the waterline jumping when the canvas takes over.
- **Whether the landing page should hold the eye at all.** It is deliberately
  four things on an empty sea; a visitor who wanted the case studies is two taps
  from them and no words on the page say so twice.

## The menu — one button instead of a header

The header is gone from every route. In its place, one square in the top right
of the screen, and behind it what the header carried: the wordmark's link, the
work index, the three languages — and the world's sound, which moved out of the
HUD, because it is the only thing on the site that is actually a setting.

### `<details>`, not a button and a piece of state

The disclosure is the platform's. That is the whole reason for it: with
JavaScript off the menu still opens, still closes and still takes the keyboard,
so the language switcher survives there — and it had to, because it was in the
prerendered header until now and invariant 4 says the flat site is complete.

Two effects add what the element does not do by itself: Escape closes it and
gives the focus back to the button, and a pointer down anywhere else closes it.
A third line closes it when the pathname changes, which is one line instead of a
handler on each of the six links.

### It is rendered by the layout, not by `WorldGate`

The first version hung it above the routes in `WorldGate`, next to the HUD.
That put it in front of the skip link in the DOM, and the skip link is first in
the tab order by invariant 5 — so it moved into `src/routes/locale.tsx`, exactly
where the header was, and the order is what it always was: **skip · menu ·
content · footer**.

The sound follows it: `useWorld()` used to return a boolean and now returns
`{ active, sound, toggleSound }`, so the two routes that ask whether the world is
showing read `.active` and the menu reads the rest. `WorldGate` still owns the
state — it is what feeds `Scene` — and still resets it on every load, because a
returning visitor cannot be given sound before they have clicked anything.

### What that changes in the world

The world now has **no focusable element of its own**. The HUD is a line of text
naming the controls and nothing else: no button, no `pointer-events: auto`, and
one less thing between a drag and the water. On touch it keeps its place — it is
still the only thing that names the controls — but it is no longer the only way
to reach the sound, which is now on every route including the ones with no
world behind them.

The header's dark top gradient went with it. Nothing needs it any more: the
button is its own glass, and the sky at the top of the world is the sky.

### The button

Three lines drawn in CSS — two borders and one gradient for the middle — on the
same glass, border and 10px radius as the landing page's button, with the
current locale code beside them so the language switcher is not invisible now
that it is behind a click. No icon file, no sprite, no request. `aria-label` is
the word *Menu*, which is the same word in all three locales and is therefore
the one new string here that nobody has to review.

The flat pages lost about 3rem of height off the top with the header, so
`main`'s top padding went from 1.5 to 2.75 rhythm units — measured against the
button, not the header, so the first heading clears it on a window too narrow
for the button to sit beside the measure.

### Verified, on a throwaway install in Claude's container

- [x] `npm run typecheck` clean, both checks green, 21 routes prerender, no
      console errors on any of them
- [x] **Cost: +575 bytes gz** — CSS 2,539 → 2,708 and first-route JS 106,601 →
      107,007 — and that is net of deleting the header, its gradient and the
      HUD's button. `/{lang}` 104.5 kB gz, `/{lang}/world` and `/{lang}/work`
      127.6 kB (budget 200)
- [x] Tab order on `/en`: **skip · Menu · Enter the world · Or read the work ·
      email · GitHub**
- [x] Opens on click, closes on Escape with the focus back on the button,
      closes on a click outside, closes after a link has navigated — and the
      canvas is the same element afterwards, so invariant 3 still holds through
      a menu navigation
- [x] **JavaScript off: the menu opens and the three languages work.** Also
      prerendered into all 21 documents, closed
- [x] The sound toggles from the menu in the world, `aria-pressed` follows, the
      menu stays open across the toggle, and there is no `button` in the HUD
- [x] Space on the button opens the menu instead of flying the ship —
      `useInput`'s `INTERACTIVE` selector already listed `summary` — and with
      nothing focused the world still takes W
- [x] `aria-current="page"` on the route you are on, `aria-current` on the
      locale you are in, and FR from `/en/world` lands on `/fr/world`
- [x] Screenshotted at 1280 and at 390 × 844, open and closed, on the landing
      page, in the world, on the flat index and on a case study

### Needs Seb

- **Whether it should say *Settings*.** It says *Menu*, which is the same word
  in EN, FR and NL and needs no review; *Settings* would be `Paramètres` and
  `Instellingen`, and those two would join the five already waiting.
- **The wordmark is only in the footer now.** On a case study, nothing at the
  top of the page says whose site it is until you open the menu.
- **The menu sheet overlaps the world's panel** when it is open on a wide
  screen — it is a popover over a card, and it looked right in the screenshot,
  but it is the one place two pieces of glass sit on top of each other.

## The boat — a second craft, and the first thing in the world with water under it

The visitor picks what they steer. **Craft** in the menu, above the sound:
*Saucer* or *Boat*. The saucer is unchanged. The boat is the same ship with its
altitude pinned to the sea, a coastline it cannot cross, and a wider circle to
call arrival — no second controller, no second frame loop, no second camera.

### Not the Going Merry

Seb asked for the *Going Merry* from One Piece. That is a specific, protected
design — the figurehead, the hull, the whole silhouette are the recognisable
thing — and generating a model of it is copying it whichever tool draws it. So
this is an original: a small single-masted boat with a square sail, sized and
coloured for this world rather than for that one.

### Procedural, like the saucer

CLAUDE.md says the character stays procedural and that a model file needs a
reason first. There isn't one here. A hull is the **bottom half of a squashed
sphere** with the forward sections pinched to a stem, and the deck is the same
unit circle in XZ with the same pinch applied — so the two rims agree by
construction rather than by two sets of numbers being kept in step. Everything
else is six sticks and a box: mast, yard, boom, bowsprit, rudder, cabin. Zero
asset bytes, and the export pipeline it would otherwise need is bigger than the
sixty lines that build it.

Seb chose *procedural now, a Blender script after*. `tools/boat.py` is **not
written** — the boat is worth looking at moving before anyone sculpts it.

The waterline is the model's own y = 0, so `Ship` puts the group on the swell
and the hull's numbers decide how much of it is wet: 18 cm of draft under, 20 cm
of freeboard over. The beam is 50 cm, which is **wider than a real boat of this
length and deliberately so** — the camera sits behind the ship and never turns,
so the view you get almost all the time is from astern, a boat's narrowest. At a
true beam the hull came out the same width as its own sail and the two read as
one slab.

### The sea is one set of numbers, read twice

`Scenery` has always had `SWELL`: three crossing sine waves whose **gradient**
the water shader turns into normals, on a plane that stays geometrically flat.
Its **height field** is the term those normals are the derivative of — so
`swell(x, z, t)` is a new export beside it that returns both, on the CPU, from
the same array. The boat rides the sea the visitor can see, rather than a second
sea that nearly matches. A dev-only finite-difference assert in that file is
what catches the day someone adds a fourth wave and gets one of the two wrong.

The noise ripple is deliberately not in the CPU version: it is a slope detail at
a scale no hull reacts to, and the one term with no cheap twin. The clock is
`clock.elapsedTime` rather than three's `time` node, so the phase is off by
however long the renderer took to come up — not observable on a flat plane
shaded by these normals, and threading the node's clock back to the CPU would be
a uniform read per frame to fix nothing.

Height is lagged into the hull (`BUOY`), and that lag is the whole of the
buoyancy. The gradient is read in the boat's own frame, so a swell on the bow
pitches it and one on the beam rolls it — added on top of the acceleration
spring, which is untouched, so the boat banks into a turn exactly as the saucer
does and wallows on the sea besides.

`WAVE_TILT` is 3, and it is a knob, not a measurement. The swell is 12 cm of
water at its steepest; a hull heeling by its true slope heels three degrees and
reads as dead flat. The water is a flat plane wearing painted-on waves, so this
is a lie on top of a lie and the only way to judge it is to look at it.

### Space does nothing, and the hint stops naming it

A boat floats. There is nowhere to climb to, so the altitude target is sea level
and Space and the second finger are inert. Rather than leave a key in the hint
doing nothing, there are two more control strings — one for keys, one for a
thumb — and the boat's are shorter, not apologetic.

The camera does **not** follow the heave. It follows the altitude, which for the
boat never leaves zero. A camera that bobs with the sea is a camera nobody
wants.

### A coastline, and what it cost the proximity radius

`world.ts` gained `offshore()`: a push out of every island's mooring circle,
in place, on a `{x, z}`. A push rather than a stop, so a boat leaning on a coast
keeps whatever part of its motion runs along it and slides round the island.

The circle is the island's shoreline — which `overWater` already knew, and which
is now `shoreOf()` so the two cannot disagree — plus half a hull, so the boat
stops with its side off the sand rather than in it.

**That shoreline is 1.77× the proximity radius**, which means a hull can never
reach the circle the saucer triggers on. So `landmarkAt` took a `moored` flag:
arriving *alongside* an island is what counts as arriving when you cannot fly
over it. The mooring circle a boat is stopped on is a hair narrower than the one
that opens the panel, because `offshore` puts the hull exactly on the first and
a strict `<` on the second would open or not open a panel on the last bit of a
float.

Two consequences, both checked in `world.ts`'s dev block beside the waypoint
assert it already had:

- **Mooring circles must not overlap.** Two that do leave a pocket where being
  pushed out of one puts you inside the other, and the hull buzzes between them
  forever. The three islands clear it comfortably — the tightest pair is the
  easel and the board, 22.5 apart against 18.2 needed.
- **A deep link must land inside the trigger.** Every waypoint is inside its own
  island, which is fine for something that flies and is dry land for something
  that floats, so the same `offshore` that keeps the boat off a coast is what
  puts the deep link on the water. It lands on the mooring circle, which is
  inside the circle that opens the panel — otherwise the deep link opens a panel
  and closes it one frame later, which is the Phase 3 bug wearing a hull.

The yaw a deep link faces is now measured from where the ship actually ended up
rather than from the waypoint it was aimed at. Identical for the saucer.

### The setting is remembered, and it is the only one that is

`localStorage`, read in the same after-mount effect as the renderer probe and
the pointer probe — before the canvas can mount, so there is no frame of the
wrong ship. Both the read and the write are in a `try`, because that effect is
also what decides whether there is a world at all and site data can be blocked
outright by policy.

The sound still is not remembered, and the reason is unchanged: the autoplay
policy would refuse to honour a stored *on*, so it would be a toggle that lies
about its own state. Nothing refuses a returning visitor the hull they picked.

### The control is a native `<select>`

Two options today. A pair of radios or a second toggle would be the same size
and would hand back the keyboard, the screen reader and the phone's own picker,
all of which come free here. `color-scheme: dark` at the top of `index.css` is
what keeps the popup from coming back white. `useInput`'s `INTERACTIVE`
selector already listed `select`, so nothing had to change for a focused
dropdown to stop flying the ship.

Like the sound, it renders only where there is a world, so it is in none of the
21 prerendered documents and does nothing with JavaScript off — which is the
same bargain the sound made, on a control that only exists to change something
that needs a GPU.

### All the craft stay mounted

`<Saucer visible={model === 'saucer'} />` and its two siblings, inside the same
`body` group that carries the bank and the spring. Toggling `visible` costs a
culled node. Unmounting would hand back a question about who disposes geometry
the renderer no longer has, for a tree that is two meshes deep.

### Verified, on a throwaway install in Claude's container

- [x] `npm run typecheck` clean, `npm run check` green, `oxlint src` adds no new
      class of warning, **21 routes prerender**, no page errors
- [x] **Cost: about +0.4 kB gz on the first route** — `/en` totals 107.4 kB gz
      against the 200 kB budget, and CSS 2.71 → 2.76 kB. Canvas chunk **457 kB
      gz against the 600 kB budget** — the boat is sixty lines of geometry in a
      chunk that is almost entirely three.js, and by the same `gzip -9` the
      Phase 3 entry above used it still measures the same 449 kB it did then
- [x] The pure arithmetic, asserted: the gradient `Ship` heels to is the finite
      difference of the height it rides, at three points; `offshore` lands
      exactly on the circle, is idempotent, leaves anything already clear
      untouched, never lands on dry land, and every waypoint pushed through it
      still reads as its own landmark under `moored` — and no longer reads as
      one without it, which is the pair that proves the wider circle is doing
      the work
- [x] In the built site: the select appears only in the world, changes the ship,
      the HUD hint follows it, the choice survives a reload, and switching back
      to the saucer works and stores
- [x] **A deep link to `/en/work/scrubble` on the boat keeps the panel open** —
      the boat spawns on the mooring circle and the very next proximity read
      agrees with the URL it came from
- [x] Screenshotted at rest, under way and mid-turn: the hull is cut by the
      waterline where it should be, and the saucer is untouched
- [x] Rendered offscreen from four views (broadside, bow-on, plan, and the
      camera's own quarter) before it ever went in the scene, which is what
      caught a hull too dark to read against this sea and a deckhouse that
      looked like a crate

### Needs Seb

- **The sign of the heel.** `WAVE_TILT` is applied as roll `+` and pitch `−` in
  the boat's own frame. It is self-consistent and it is arithmetic; whether the
  hull leans *into* the wave or *over* it is a screenshot at 60 fps, not a
  proof. Both signs are one character.
- **How much it should wallow.** `BUOY` 6 and `WAVE_TILT` 3 are the two feel
  numbers. Swiftshader ran the world at about one frame a second, which has no
  opinion about either.
- **Five new FR/NL strings**, joining the three already waiting: the boat's two
  control hints, and *Craft / Engin / Vaartuig* with *Saucer / Soucoupe /
  Schotel* and *Boat / Bateau / Boot*. *Craft* is the word doing the most work —
  it has to cover a flying saucer and a sailing boat in three languages.
- **`tools/boat.py`**, if the hull is worth sculpting once he has seen it move.
  It would be the first character with a model file, so it needs the reason
  CLAUDE.md asks for first.
- **The boat sits lower in frame than the saucer did.** The camera aims at the
  waterline instead of at a hover, which tips it further down and lifts the
  horizon. It looked right at 1280; the phone's `AIM_DOWN` was tuned against a
  saucer 90 cm higher and is worth a second look on real glass.

## The shore — the landing page grows a foreground, and flies through it

*Replaced: the route and its CSS are gone, and the same things stand on the
front page as characters. See "The beach moves onto the front page".*

`/{lang}` was four things on an empty sea, and the open question at the end of
the landing-page section above was whether that was enough. It was not: an empty
sea says nothing about whether the thing behind the button is worth pressing.
So the landing page now has a foreground — two palm crowns leaning in over the
camera and a fainter pair behind them, cloud on the sky, the sun's glint on the
water, sand and a wash at our feet — and pressing the button flies the whole
thing past us.

Everything below is `src/index.css` under **"the shore"** and `src/routes/home.tsx`.
It is only on `/{lang}`. The world's own sky is the world's.

### One SVG path, used 44 times

`FROND` in `home.tsx` is a single palm frond: the rachis arcing out along +x,
34 leaflets alternating sides, each falling under its own weight. It was
generated rather than drawn — the shape is arithmetic, and arithmetic is what
gets a leaflet's droop consistent across 34 of them — and then it is the only
geometry on the page. Both crowns, both sides, near and far, the rim copies:
all of it is that path under a `<use>` transform. 1.7 kB of path data, no
request, no image, no dependency, and it is in the prerendered document, so the
shore is there with JavaScript off and with no renderer (invariant 4).

Everything else is gradients: six ellipses for the cloud, three for the sun and
what it throws on the water, two repeating gradients under an elliptical mask
for the glint, five stops from wet sand to dry for the beach.

### The flight is one dolly, not eight animations

Moving a camera forward projects every point *away from the vanishing point*.
The vanishing point of this picture is the middle of the horizon —
`50vw var(--horizon)`, the same constant the ocean gradient is built on — so
every layer scales about that one place and differs only in `--k`, which is how
near it is. The clouds barely move at 1.14; the crowns overhead go to 3.8 and
leave through the top corners; the sand goes to 2.7, which drops the waterline
below the bottom of the frame, because that is what a beach does when you walk
into the sea.

That is why the layers stay in register the whole way through, and it is why
there are no keyframes: one transition on `transform` and `opacity`, one curve,
and the numbers are depths rather than choreography. The `transform-origin`
lines look arbitrary and are not — each is that same viewport point written in
that layer's own box, which is why `.beach` reads `calc(var(--horizon) - 87dvh)`.

The mirrored crowns are flipped *inside* their `viewBox`, not with `scaleX(-1)`
on the element: the element's transform is the dolly and has to scale about the
vanishing point, and a flip on the element would move the point it scales about.

### The button holds the route back, and only when there is something to watch

`FLIGHT` is 560 ms; the CSS is 640, so nothing is still on screen at the cut.
The delay is a `setTimeout` held in an effect rather than in the handler, so
leaving the page cancels it — clicking through to the flat index mid-flight must
not drag the visitor into the world half a second later.

Two ways out of the delay, both of them the link doing what it says: a modified
click (new tab, new window) is handed straight to the browser, and
`prefers-reduced-motion` returns before `preventDefault` at all, so the
navigation is immediate and the CSS below it has nothing to play (invariant 6).
With JavaScript off there is no handler and the link is a link.

### Warmth, and where it comes from

The first pass was cold: the ocean gradient is twelve stops sampled off a
rendered frame, and those stops are blue. Rather than re-sample them — which
would put the landing page out of step with `.stage`, the one background both
share — the warmth is a wash inside `.sun`, which was already a full-frame
layer: a wider glow, a warm band lying on the water at the horizon, and a
linear tint over the whole frame with no gap in the middle, because a gap is
what made the water read as a cold stripe between two warm ends. Haze, cloud,
sand, wash, vignette and both silhouette colours went warm with it. No new
element, no new layer, and the sampled ocean underneath is untouched.

### Two things the foreground broke

- **The footer stands on the sand.** `--paper-dim` on lit sand is about a 1.6:1
  line. `.landing .foot` turns the ink over — dark on light, the one place on
  the site where the ground is brighter than the text. A scrim was the
  alternative, and a scrim over a beach is a stain.
- **A crown sized off `vw` alone eats a short window.** At 1024 × 640 — a
  half-screened laptop — the near fronds reached the headline. `width` now has a
  third cap in `dvh`.

### Idle motion, and what it is allowed to cost

The first version had none — nothing drifted at rest, and the only animation was
the one the visitor asked for. That was too still for a beach. There are three
loops now, and they are the neighbours of `transform` rather than `transform`
itself: `rotate`, `translate` and `scale` are separate properties, so each
composes with the dolly's `transform: scale(var(--k))` and the flight needs no
knowledge that any of them is running.

- **Wind**, `.sway`: a group inside each crown, rotating about where the crown
  meets its trunk. `will-change: transform` on that group is not decoration —
  it rasterises 44 filled paths once and hands the rotation to the compositor,
  instead of re-filling roughly nine thousand quadratic subpaths every frame.
  Four periods, none of them equal, because a gust does not reach two trees at
  once.
- **Surf**, `.wash` twice: the same shape at 8.5s and 12.5s, five seconds out of
  phase, so the two never line up into a pulse.
- **Birds**, two `<use>` of one 60-byte path. Each crossing takes about a fifth
  of its cycle, which is the difference between *at times* and *a loop*, and the
  flap is a `scale` on the same element the `translate` is flying — which is why
  the bird keeps its own `transform-origin` and does not get the vanishing
  point's, and why it flies on through the flight instead of being faded by a
  rule an animation outranks.

`prefers-reduced-motion` stops all three for nothing: the rule at the foot of
`index.css` already zeroes every duration on the page (invariant 6).

### Verified, in the container against the real stylesheet

Not on Seb's machine — the dev server cannot run from Claude's Linux VM, and
`npm install` there is forbidden.

- [x] `npx tsc -b` clean, `node src/i18n/locales.check.ts` green
- [x] The real `src/index.css` and the real markup, screenshotted at
      1440 × 900, 1024 × 640 and 390 × 844, at rest and mid-flight
- [x] The dolly holds: at 40% through, the crowns are streaming out of the top
      corners, the waterline has dropped below the frame, and the horizon has
      not moved a pixel — which is the test that says it is a camera and not
      eight separate fades
- [x] Footer legible on sand at all three sizes
- [x] No new class collides with anything already in `src`
- [x] Cost: **+1.7 kB of path data and about 90 lines of CSS**, no dependency,
      no image, no request, no JavaScript beyond one `useState` and one
      `setTimeout`

### Needs Seb

- **The build numbers.** First-route JS and the CSS gz figure both move, and
  neither can be measured here. The path data is markup in three prerendered
  documents per locale rather than a chunk, so the first-route JS should be
  near-flat and the HTML should grow by roughly 1.7 kB × 3.
- **Whether the idle loops hold 60 fps on your machine.** The wind is the one
  worth watching — four composited crown layers is the bet, and swiftshader in
  the container has no opinion about whether it paid off. Every period is one
  number in `index.css`.
- **Whether 560 ms is the right length.** It was judged on a screenshot at 40%,
  which has no opinion about how long a wait feels with a finger still on the
  mouse. It is one constant in `home.tsx`, and the CSS duration beside it.
- **Whether the canvas is ready when the flight ends.** The scene chunk is not
  requested until the route changes, so the flight buys it nothing today. If the
  world arrives late, starting the `import()` on the button's `pointerenter` is
  a two-line change in `WorldGate` — proposed, not built.
- **The sun is at 26% of the width.** The scene's own sun was swung round to
  port; 26% is where that looked right against the sampled gradient, not a
  number read out of `Scenery.tsx`.
- **Lighthouse, once it is deployed.** The shore is markup and gradients, so
  nothing here should touch LCP, but the flat-site 100 is a Phase 2 exit test
  and this is the first thing to land on that page since it was written.

---

## The map, and the panel that went away

The world's own route no longer opens with a card listing three projects. It
opens with the world, and the index moved into the bottom right corner as a top
view: three islands, a letter on each, and the character's arrow moving across
it.

### What it is

`src/MiniMap.tsx` — DOM, not canvas (invariant 2), and outside the canvas chunk.

- **Scale is measured, not written.** The box covers every island's coastline
  (`radius × ISLAND_SPREAD`, the same number `Islands` revolves out to) plus
  16%, one span for both axes so a circle stays a circle. A project moving in
  its frontmatter moves on the map, and nothing here knows there are three.
- **The letter is the slug's first character** — `P`, `A`, `S`. The title would
  have been the obvious source and is the wrong one: it is translated, so the
  map would change letters with the language.
- **Each island is a `<Link>`**, which is invariant 5 surviving the panel going
  away: the letters are a keyboard path to every landmark and they take focus in
  order. The menu's work index is still the other path.
- **The arrow reads `VIEW`**, three plain numbers in `src/world.ts` that `Ship`
  writes once a frame. Not `SHIP` — that is a `Vector3` in the canvas chunk, and
  a value import from it would pull three into the first-route bundle. One rAF
  loop writes `left`, `top` and `rotate` on one element; no React state moves at
  60 fps. Past the last coast the arrow is held at the edge rather than clipped.
- **The panel is hidden, not deleted.** `WorldGate` puts `.roam` on `<html>`
  when the world is showing and no landmark is open, and one CSS rule hides
  `main`. The prerendered document is untouched, so the visitor with JavaScript
  off, the visitor with no renderer, and every crawler still get the bio and the
  three projects as a page.

### The panel changed sides so the map could stay

`.world main` was a column down the right, which is the map's corner. It is a
column down the left now, and the map is up at a landmark as well as while
roaming — the one whose case study is open carries `aria-current` and goes gold,
which is the only place that state is visible while flying.

The HUD and the footer were already down the left and are untouched: both sit
below this column's bottom edge.

Where the panel is a sheet across the bottom rather than a column down one side
— a narrow window, and touch — it is back in the map's corner and the map gives
way. Roaming there is no sheet, so it stays, lifted 4.6rem to clear the HUD.

### Cost

One lazy chunk beside the canvas, about 110 lines of TSX and 70 of CSS, no
dependency, no asset. `npx tsc -b` clean, `node src/i18n/locales.check.ts`
green.

### Two waypoints moved with it

Where a landmark lands on the screen is arithmetic, not taste: the camera never
yaws — it is always `CAM_OFFSET` from the ship, +z and above — so `pos` against
`waypoint` says it outright. Lower z is in front of the ship; higher x is the
right half of the frame, which is the half the panel no longer covers. Both
survive `offshore`, which moves the boat further out along the same direction
without flipping either sign, so one pair of rules frames both hulls.

`world.ts` asserts them in dev now, beside the waypoint-inside-its-radius check
that has been there since Phase 3.

- **PolarSense**, `[-10.5, -6]` → `[-17.1, -4.9]`. It arrived left of the mine,
  which put the mine in the left half — under the new panel. Mirrored round to
  the other side and pulled south: the saucer now frames the mine about three
  quarters across, and the boat, which is pushed out to `moorRadius` and so
  further off-axis than the saucer, stays inside the frame instead of past its
  edge. A straight mirror to `[-17.5, -6]` framed the saucer better and put the
  boat about a degree outside it.
- **Scrubble**, `[0, 14]` → `[-3, 17.5]`. This one was already wrong and the
  panel is not why. The waypoint was *south* of the board — lower z — so the
  camera, 7.2 further south again, sat between the ship and nothing, with the
  board behind them both. Arriving at Scrubble by deep link framed a board that
  was behind the camera. It comes in from the north now, and the assert above is
  what would have caught it.

Arts by Sandra was already right on both counts and is untouched.

### Needs Seb

- **The two moved waypoints, flown.** The arithmetic says three quarters across
  for the saucer and something like 85% for the boat, on a 16:10 window. A
  narrower window is a narrower field of view, and this is the kind of number a
  screenshot settles and a calculator does not.
- **`worldMap` in FR and NL** — "Carte du monde" / "Kaart van de wereld", the
  map's accessible name. Unreviewed, and it joins the eight already waiting.
- **Whether the map is the right size.** `min(11rem, 34vw)`, and the letters are
  sized against it — one number in `.map` in `index.css`.
- **Whether losing the panel loses the bio.** `/{lang}/world` was where a
  visitor who flew in read who you are; now that sentence is only on the flat
  routes. Putting it back as a line of chrome, or on first arrival only, is a
  proposal and not built.
- **Whether the arrow reads as facing.** It is drawn from `yaw`, not from the
  hull's roll, so it does not swing on a wave — which is right for a map and is
  a thing a screenshot cannot settle.
### Two waypoints moved with it

Where a landmark lands on the screen is arithmetic, not taste: the camera never
yaws — it is always `CAM_OFFSET` from the ship, +z and above — so `pos` against
`waypoint` says it outright. Lower z is in front of the ship; higher x is the
right half of the frame, which is the half the panel no longer covers. Both
survive `offshore`, which moves the boat further out along the same direction
without flipping either sign, so one pair of rules frames both hulls.

`world.ts` asserts them in dev now, beside the waypoint-inside-its-radius check
that has been there since Phase 3.

- **PolarSense**, `[-10.5, -6]` → `[-17.1, -4.9]`. It arrived left of the mine,
  which put the mine in the left half — under the new panel. Mirrored round to
  the other side and pulled south: the saucer now frames the mine about three
  quarters across, and the boat, which is pushed out to `moorRadius` and so
  further off-axis than the saucer, stays inside the frame instead of past its
  edge. A straight mirror to `[-17.5, -6]` framed the saucer better and put the
  boat about a degree outside it.
- **Scrubble**, `[0, 14]` → `[-3, 17.5]`. This one was already wrong and the
  panel is not why. The waypoint was *south* of the board — lower z — so the
  camera, 7.2 further south again, sat between the ship and nothing, with the
  board behind them both. Arriving at Scrubble by deep link framed a board that
  was behind the camera. It comes in from the north now, and the assert above is
  what would have caught it.

Arts by Sandra was already right on both counts and is untouched.

### Needs Seb

- **The two moved waypoints, flown.** The arithmetic says three quarters across
  for the saucer and something like 85% for the boat, on a 16:10 window. A
  narrower window is a narrower field of view, and this is the kind of number a
  screenshot settles and a calculator does not.
- **`worldMap` in FR and NL**

## The sea has two states, and the agitated one is real geometry

**Sea** in the menu, under the craft and above the sound: a native `<select>`
with two options, *Calm* and *Agitated*. It is the world's third setting and the
second one that is remembered.

This replaced a continuous slider, built first and thrown away after Seb flew
it. Two named states beat a dial here for the reason two named states usually
do: there is nothing between them worth steering to, and a control with two
stops and no labels is worse than a control with two words on it.

### Calm is the old sea, a little bigger

`SWELL` still holds the three crossing swells the world shipped with, and `CHOP`
is the scale over them — ×1.5625 on height, ×1.1 on frequency, ×1.12 on speed.
Those are the numbers the discarded slider produced at half travel, which is
where Seb stopped it. Keeping the shipped array and a scale beside it rather
than folding the two together is what keeps the provenance readable; both are
constants, so the shader folds them at graph-build time and neither costs a
uniform.

The agitated sea is **that same chop, unchanged**, with something under it.

### The rollers, and why the plane is no longer flat

Three trains of big swells, `ROLLERS`, at headings 20°, 112° and 218° with
wavelengths 96, 74 and 60 and heights 2.6, 1.7 and 1.1 against a 1.9 m mast.
Each crest is a sine raised to the ninth or higher rather than a sine, which is
what makes them *few* — about a sixth of the wavelength is above half height and
the rest is the water that was already there — and a second, much longer wave
along each crest line takes a roller between 0.65 and 1.0 of its height, so the
sea runs big in places and slack in others and that drifts across the world over
half a minute.

**Three and not one, and that was Seb's correction to the first build.** One
train is a corrugated roof: every crest parallel to every other, from here to
the horizon, for as long as you sail — the shape is unmistakable the moment you
turn. Three at spread headings, with wavelengths and speeds sharing no factor,
cross into something with no readable direction: long ridges where two agree,
short pyramids where three do, flat water in between. They are summed, not
maxed, because a sum has the gradient of a sum and that is what keeps the hull
on the water the shader drew.

Summing three peaked trains does not make three times the water, because the
crests are narrow and rarely coincide. Over open water the height sits under
half a metre half the time, reaches 1.8 at the 90th percentile, 3.1 at the 99th,
and peaks near 4 where all three happen to agree — which is the rogue one, and
worth waiting for.

The heights fall off with the wavelength, which is what a real sea does, and the
first attempt at three trains kept the old 52-unit wavelength: that made the
faces steep enough to throw the boat into the air at cruising speed, which lost
the distinction the whole thing is built on. Longer and lower fixed it.

**The water plane is displaced now, and that reverses a decision this file has
carried since Phase 3.** The old note said a displaced mesh buys a silhouette
the horizon hides anyway, and at 15 cm of swell that was plainly right. At 2.8 m
it is not: a wave taller than the ship that is only a painted normal has nothing
to ride and nothing to be thrown off, and the hull would climb an invisible
hill. So the plane is 240 × 240 segments — a vertex every 3.75 units, fourteen
across a roller, 58k vertices and one draw call — and `positionNode` raises it
by the roller term in the vertex stage. The chop is still not displaced and
still does not need to be.

The frame-rate consequence is Seb's to judge on real hardware: the water went
from two triangles to 115k, each vertex evaluating one roller and three
smoothsteps.

### The islands sit in their own calm water

A 2.8 m swell running over a plateau 45 cm above the sea would put the mine
underwater twice a minute. So the rollers are damped to nothing across every
island's shallows: `shoal()` in `world.ts` is a product of one smoothstep per
island, and it lives there rather than in `Scenery` for the reason `shoreOf`
does — the water shader and the hull must not be two files guessing at one
coastline.

It returns the **gradient** as well as the factor, and that is not decoration.
The water is displaced by `roller × shoal`, so its slope is the product rule; a
version that faded the height and not the slope would shade a flat ring around
each island that visibly slopes. The dev finite-difference assert in `Scenery`
now runs calm and agitated, in open water and inside that ring, which is exactly
where a dropped term would hide.

`SHOAL` is 7 units and was 10 in the first pass. The three islands are close
enough that three overlapping ten-unit fades multiplied out to a quarter of the
swell **at the world's origin**, which is where the visitor arrives — so the
setting appeared to do nothing until you had sailed for five seconds. At seven
they clear each other and the sea is running where the ship starts.

### The hull rides it, and at speed it leaves it

`BUOY`'s first-order lag is gone. The boat's vertical is now one spring toward
the surface, damped against the surface's **own** vertical speed, with gravity
instead of the spring the moment the water drops away faster than the hull can
follow. Which is to say the hull can be in the air, and the air is ballistic.

The nice part is that "if it has enough speed" needed no rule of its own. The
surface is sampled under the hull each frame, so what the spring reads is
`dh/dt + v·∇h` — the wave's own motion plus the hull's run up the face. Standing
still, a roller lifts you. Meeting one at fourteen units a second, it throws you.
Simulated against the real wave train, over a minute of sailing straight at it:

| Speed | What happens |
|---|---|
| 7.5 (cruise) | rides. Under a metre of daylight at most, and rarely. |
| 13 | 1.1 to 2.9 m of air. |
| 18 (full sail) | 2.3 to 4.9 m, depending on the heading. |

Measured over 90 seconds of sailing at each of three headings, because with
three crossing trains the answer is no longer the same in every direction — and
that spread is the point of having three. Logged from the running world, the
biggest launches leave the water at the `LAUNCH` cap of 10 units a second, which
is 5.6 m of air.

**`POP` is what makes those numbers what they are, and it is a lie.** Buoyancy
alone tops out around three metres off the biggest roller at full sail — a
respectable hop off something taller than the mast, and not what Seb asked for.
So the hull's upward speed is multiplied by 1.45 at the instant it leaves the
water, which takes the same jump to five. It is the same class of lie as the
spray's gravity, and for the same reason: what a visitor judges is the arc, and
the arc is not improved by being correct. `POP_MIN` keeps it off the small
stuff, so a hull drifting over a crest in a calm sea is not launched for it.

Cruise is 7.5 and full sail is 18, so the threshold sits inside the boost range:
holding shift into a roller is the jump, and that is a thing a visitor finds
rather than a thing the hint has to tell them.

Three bounds keep it from becoming a catapult. `LAUNCH` caps what the water may
throw the hull off at — a crest crossed in one frame, or the island fade taken
at full sail, is a *step* in the surface, and a spring chasing a step launches
whatever sits on it. `SINK` stops a landing driving the hull under displaced
water it would disappear behind. `SURF_MAX` caps how fast the surface may appear
to be moving. Falling is not capped; only being thrown.

Leaving the water and landing are now the only two events in the flight
controller — everything else in it is still a rate. Between them the hull's own
vertical acceleration is fed into the bounce spring that has been there since
Phase 0, the one that already turns acceleration into squash, so the wave face
and the drop off a crest arrive through it bounded by `JOLT` with no second path
to tune. The landing adds to that spring directly (`LAND_SQUASH`), because
`JOLT` bounds the bounce at exactly the moment a landing should not be bounded.

### The splash

An impact writes `SPLASH` in `world.ts` — where, how hard, how long ago — and
two things read it. It is a level with an age rather than an event, so any
number of readers can have it and none of them consumes it.

**A ring of foam on the water**, in the water shader: a circle opening at 5.2
units a second from where the hull hit, thinning over 0.9 s, plus white water
under the hull itself for the first quarter second — the ring alone arrives from
nowhere; the flash is what makes it a landing. Both are torn up by the same
noise field the whitecaps use, so it is foam rather than a decal.

**A burst of spray**, in the existing compute particles: for a third of a second
every droplet that comes up for reuse is respawned whatever the density says,
out of a ring 2.4× as wide and thrown 2.2× as hard. 2048 droplets on a 1.1 s
stagger is about thirty a frame, so a burst is six or seven hundred of them —
enough to read as water going up, and no second particle system to own, seed and
dispose.

The ring is on the water rather than in the particles **on purpose**: the spray
is WebGPU-only and always has been (see the Phase 4 argument), so without it a
landing on the WebGL2 fallback would be a hull stopping and nothing else.

### Two things the displaced water quietly broke, now fixed

Both were introduced when the rollers arrived and neither was visible in a still:

- **The spray spawned at sea level**, which stopped being the sea. `SEA` is
  0.03 above y = 0, and the water is now three metres up as often as not, so the
  plume was spawning under the surface on every crest. `SHIP.sea` — the height
  of the water under the ship, published by `Ship` each frame for both hulls —
  is what it spawns on now.
- **The spray's ceiling and the wind's fade were measured from the origin.** A
  saucer hovering 0.9 over a 3 m crest read as 3.9 up: no spray, full wind, on
  water it was nearly touching. Both are `SHIP.pos.y - SHIP.sea` now.

The chop's slope is still exaggerated by `WAVE_TILT` and the roller's is not:
one is 15 cm of painted water that would heel a hull four degrees, the other is
a 24-degree face you can see. And the hull stops heeling to a wave it has left —
`wet` fades over about a tenth of a second, so a boat in the air holds its
attitude instead of banking to water it is no longer touching.

### The camera got a second lag

"A camera that bobs with the sea is a camera nobody wants" still holds for the
chop, and stops holding when the hull goes three metres up: a camera that
ignored that would lose the thing the visitor is steering off the top of the
frame — which is exactly what the first build did, and the screenshots caught.

So there are two lags. The camera's **height** follows slowly, so the chop never
moves it; its **aim** follows quickly, so the boat stays in the middle of the
frame. The gap between them is a tilt, and the tilt is what a jump looks like
from behind. The saucer's framing is untouched.

### The sound

The surf is the one layer already a function of the water, so it is the one the
rollers belong in: +85% on the sea bed at a full train, riding the same ramp the
water does. Switching seas ramps over about a second and a half rather than
popping two and a half metres of water into existence under the hull, and the
uniform and the CPU twin are moved by one function, as they have always been.

### Cost

No dependency, no asset. The canvas chunk went from 456.68 to 457.61 kB gz —
under a kilobyte for all of it, because it is arithmetic. The first-route JS is
untouched.

### Verified, on a throwaway install in Claude's container

- `npx tsc -b` clean and `node src/i18n/locales.check.ts` green, on Seb's copy.
- Full `npm install` + `npm run build` on a copy in the container: typegen,
  build and all 22 prerenders clean.
- The analytic gradients checked against finite differences — 1e-11 agreement,
  in open water and inside an island's fade, calm and agitated, and again after
  the sea became three trains.
- The height and slope distribution sampled over a 180-unit patch of open water,
  which is where the percentiles above come from.
- The hull dynamics simulated against the real wave field at three speeds and
  three headings, which is the table above.
- The launch and landing events logged out of the running world over two and a
  half minutes of sailing at full sail: launches from 2.4 to the 10-unit cap,
  impacts from 6.2 to 10, splash force 0.89 to 1.0 on the big ones.
- The foam ring photographed by driving `SPLASH` on a loop in the container copy
  — swiftshader runs the world twenty times slower than wall time, so a real
  landing and a splash that fades in 0.9 s of wall time cannot both be caught in
  one screenshot. The ring in `Claude outputs/sea-splash.png` is therefore a
  forced one; what it shows is that the shader draws what it should.
- **Not verified anywhere: the burst of spray.** It is WebGPU-only and headless
  Chromium here has no WebGPU adapter, so it has been read and not seen.
- Rendered headless on swiftshader: both seas, both hulls, the menu open, and
  nine frames sailing all four ways under full sail. No console errors anywhere.
  Screenshots in `Claude outputs/`.

### Needs Seb

- **The frame rate**, which is the one thing that changed shape here. 115k
  triangles of water, each vertex evaluating three trains and three smoothsteps,
  on a 2022 mid-tier laptop. `SEGMENTS` in `Scenery.tsx` is the dial; the
  shortest train needs about twelve vertices across it and has sixteen, so there
  is room under 240 before a crest starts to shimmer.
- **Whether the jump is a jump or a launch.** `POP` 1.45 with `GRAV` 9 and
  `LAUNCH` 10 gives up to 5.6 m of air and about two seconds of hang, which at
  full sail into the wave train means the hull is off the water a good part of
  the time. That is what "higher" asked for and it is one number from being
  calmer.
- **The burst of spray, on a machine with WebGPU.** `BURST_RING`, `BURST_KICK`
  and `BURST_LIFE` in `Particles.tsx` have never been seen doing anything.
- **Whether the camera's two lags feel right**, especially whether the horizon
  swinging as the aim follows a jump reads as drama or as seasickness. `CAM_RISE`
  and `CAM_AIM` in `Ship.tsx`.
- **Whether the shelter around each island is welcome or annoying.** It is what
  keeps the mine dry, but it also means the sea goes quiet exactly where the
  case studies are.
- **`seaCalm` and `seaAgitated` in FR and NL** — "Calme"/"Agitée",
  "Kalm"/"Bewogen". Unreviewed, and with `sea` they join the nine waiting.

## The surfer — a third craft, and the first one that is a person

**Craft** in the menu now has three entries: *Saucer*, *Boat*, *Surfer*. The
surfer floats, so it is the boat's machinery — altitude pinned to the sea, a
coastline it cannot cross, the wider circle that calls arrival — carrying a
different thing on top of it and a different column of numbers underneath.

Still one flight controller, one frame loop, one camera.

### `boat` became `floats`

Every branch in `Ship` that used to ask *is this the boat* now asks *does this
float*. That is the whole structural change: `const floats = model !== 'saucer'`
and eighteen call sites that read better for it. Nothing about the saucer or the
boat moved.

What is per-craft lives in two tables at the top of the file rather than in a
branch beside each constant:

- **`AGILITY`** — speed and turn rate, read for all three. The saucer and the
  boat are 1 and `TURN`, exactly what they were. The surfer is **1.18× and 16**:
  barely quicker in a straight line (the sea is the same sea and the landmarks
  are where they are) and **nearly twice as sharp into a turn**, because a board
  turns by leaning and a board that turned like a hull would be a hull.
- **`CRAFT_WATER`** — the nine numbers the buoyancy, the crest and the landing
  read. The boat's column *is* the existing constants, by reference, so the boat
  is provably unchanged. The surfer's says "lighter" nine ways: `buoyK` 105 to
  the boat's 70 and `buoyC` 11 to its 15 (bobs faster, damped less), `pop` 1.95
  and `popMin` 1 against 1.45 and 1.5 (leaves crests harder, and leaves much
  smaller ones), `tilt` 4.6 and `heel` 0.95 against 3 and 0.6 (leans further
  into a face), `launch` 12 against 10, `sink` **0.12 against 0.3** — a board
  rides on the surface where a hull sits in it — and `squash` 0.34 against 0.5,
  because there is less of it to compress on landing.

The whole point of a third craft is that it leaves the water, so the numbers
that decide that are the ones that moved most.

### The model: two ellipsoids, eleven cylinders, eight spheres

Procedural, like the other two. It is the one that most looks like it should
have been a model file, so, concretely: the board is the hull's trick again — an
ellipsoid pinched in plan, nose harder than tail, with a rocker bent into both
ends — and the **stringer is a clone of that geometry scaled to a fifth of its
beam**, so it follows the rocker by construction and pinches to a point at the
nose. A straight box laid on a curved deck sinks into both ends.

The rider is a pose: nineteen points in board space and a `Bone` that draws a
tapered cylinder between two of them. Changing the crouch is moving points.
Spheres at the knees, shoulders, fists and head, because two cylinders meeting
at an angle is a corner where a person has a joint. Shorty wetsuit — torso,
thighs and upper arms in it, shins, forearms and head bare — which is two
materials doing the work of a texture, and the thing that makes a figure this
small read as a person rather than a mannequin.

**The stance is read off what the camera can see.** It sits astern and never
yaws, so the visitor spends the session looking at this thing's back. The rider
is turned toe-side and crouched with **both arms out** — the one surfing pose
that is still a pose from directly behind — and those arms are most of the
silhouette's width, because a figure this size head-on with its arms down is a
post. The ponytail is the only detail here that is not structural: it is also
the only thing that says which way the craft is facing at a hundred units.

**The board rides high on purpose.** The first pass floated it with 2 cm of
keel under the waterline and the calm chop — 15 cm at its steepest — washed
straight over the deck; the board disappeared under its own rider. It now sits
with the keel *on* the waterline, which is what a board under a rider does.

### The wake is the surfer's share of the bloom

The other two craft carry running lights. This one carries the only thing a
board leaves behind: one strip of foam behind the tail, widening and fading aft,
its brightness multiplied by a `WAKE_SPEED` uniform that follows the board's own
speed. At rest there is nothing there. At full speed it peaks at 0.6 emissive
against the lamp's 1.

It fades **twice**, and the second one is not optional: `Post` blooms the
emissive buffer and not the alpha, so a strip that stops dead at its own rails
blooms as a rectangle with corners however transparent it is. Along the length
from `positionLocal.z`, across it from `uv().x` — which is the only one of the
two that survives the taper baked into the geometry.

The material and its uniform are at module scope, for the reason `LAMP` is: this
module is the canvas chunk, so nothing constructs it until the world mounts.

### Cost

No dependency, no asset. **1.15 kB gz** in the canvas chunk — the same chunk
built with the surfer stripped out measures 451,267 B gz against 452,440 B with
it. The chunk is **441.8 kB gz against the 600 kB budget**; the first route is
**106 kB gz against 200 kB**, and its share of this is six locale strings and a
third `<option>`.

### Verified, on a throwaway install in Claude's container

- `npx tsc -b` clean and `node src/i18n/locales.check.ts` green on Seb's copy.
- Full `npm install` + `npm run build` on a copy in the container: typegen,
  build and all 22 prerenders clean. `oxlint src` adds no warning that Ship.tsx
  did not already have — the first draft held the wake uniform in a `useMemo`
  and picked up a `react(immutability)` warning for writing to it in the frame
  loop, which is why it is at module scope now.
- **The TSL graph, compiled and drawn in isolation** before it went near the
  world: the wake material built exactly as `Ship.tsx` builds it, rendered
  through `WebGPURenderer` on its WebGL2 fallback, which is the path a machine
  without WebGPU takes. It compiles, and the fade runs the right way — brightest
  at the tail.
- **The model, rendered and looked at** rather than reasoned about. The
  geometry was ported to a standalone three.js page and screenshot from astern,
  the quarter, the side and close, and the pose went through three rounds on
  what those showed: the first rider was spindly and stood upright, the second
  had no feet and no crouch.
- **The built site driven headless**, surfer selected out of `localStorage`, on
  a calm sea and an agitated one: no console errors, the menu carries three
  craft, the HUD reads *WASD or arrows to surf · shift to charge*.
- The waterline checked with a probe on `SHIP` rather than by eye — the board
  settles to within a few centimetres of the sea it is riding.

### Not verified, and one of them is a trap

- **Nothing here has been seen at a real frame rate.** Swiftshader runs this
  world at about half a frame a second, and at that timestep the water under the
  hull appears to jump: `surfVel` sits on its ±11 cap, the buoyancy spring reads
  a step, and the board gets thrown metres into the air. *The boat does exactly
  the same thing under the same conditions* — probing both is what proved it was
  the frame rate and not the new craft — but it means every "airborne" frame in
  the screenshots below is an artifact, not a jump.
- **The wake at full strength.** Its uniform smooths at 0.12 a frame, so at half
  a frame a second it needs forty seconds of wall time to come up. `Claude
  outputs/surfer-wake.png` catches it partway.
- **The spray**, which is WebGPU-only and has never been seen by anyone here.

### Needs Seb

- **Whether the surfer is too jumpy.** `pop` 1.95 and `popMin` 1 in
  `CRAFT_WATER` are the two numbers; on an agitated sea it should be off the
  water a good part of the time, and that is the intent, but the intent has
  never been watched at 60 fps.
- **Whether 16 is too sharp a turn.** It is nearly twice the boat's, and a
  camera that never yaws is the thing that has to keep up with it.
- **The wake on real water.** It is a flat strip at the waterline behind a board
  that is riding displaced geometry; on a roller it will cut into the wave face
  behind it. Two units long and fading was chosen to keep that cheap, and it has
  only ever been seen on a calm sea.
- **`modelSurfer` and the two control hints in FR and NL** — "Surfeur"/"Surfer",
  and *ZQSD ou flèches pour surfer · maj pour foncer* / *WASD of pijltjes om te
  surfen · shift om te knallen*. Unreviewed, and they join the eleven waiting.



## The rider — the first character with a model file

Seb pointed at a picture of a surfer and asked for that man on the board. The
procedural rider could not become him: it was eleven tapered cylinders and eight
spheres, and what the picture has is a face, a beard, curls, and a wetsuit with
neon ribbons running across black. So `tools/surfer.py` exists, and it is the
first time anything in this world that moves has come out of a file.

### The reason CLAUDE.md asks for

Every other craft here is a **hull** — a solid of revolution with things bolted
to it. Code is good at those: the saucer is a lathe, the boat is half a squashed
sphere with six sticks on it, and the board still is. A **person** is one skin
over a skeleton, and the seam where a cylinder arm met a sphere shoulder was
never going to close no matter how the arithmetic was arranged.

So the skin is a **metaball field**: capsules and ellipsoids laid along the
pose, converted to a mesh, decimated to 20k triangles. Joints are blends. The
pose is still one list of points at the top of the file — the same contract the
procedural rider had, so deepening the crouch is moving points, not editing
thirty elements.

Two things came out of building it that are not obvious and are written down in
the file so nobody measures them twice:

- A metaball's `radius` is where its **influence** dies, not where the surface
  is. At the default stiffness of 2 a lone ball's surface sits at **0.574** of
  it. Everything in the script is written in real centimetres and converted.
- A **capsule**'s `size_x` is a length in object units; an **ellipsoid**'s
  `size_x/y/z` are *multipliers on its radius*. The two helpers convert
  differently for that reason, and both take real half-extents.

### Colour is in the file, and it is the second half of the reason

The landmark pipeline is geometry only: a mesh's name prefix picks a TSL
material. That has no way to say "magenta ribbon fading across a black panel"
without a texture or twenty meshes. The rider bakes colour into **COLOR_0**
instead — one attribute, one `vertexColors` material in `Ship.tsx`, linear in
the file and linear in the shader (glTF says COLOR_0 is linear and three uses it
as-is, so the sRGB conversion happens once, in Blender).

The suit is one scalar field sampled per vertex, and the bands are **ramps
between stops rather than thresholds**: a hard threshold on a mesh this coarse
gives a zigzag edge a centimetre deep, because the only place colour can change
is at a vertex. Ramps put two or three vertices in each transition and read as
airbrushed panels, which is what the reference has anyway.

### The face is geometry, because paint could not hold it

The first pass painted eyes and a smile as vertex colour and got two white stars
and a smear — the skin around an eye is about a centimetre a vertex. Eyes,
irises, brows, nose and a smile with teeth in it are now five small ellipsoids
each **aimed** rather than positioned: a ray from the head centre along the
feature's direction, and the feature sits where it comes out of the skin. That
was not a nicety — guessing the depth put the smile *inside* the jaw, because a
head with a jaw hung off the front of it is not a sphere and its surface is not
at a radius you can write down.

Curls are a second metaball field, so they pile on each other without inflating
the head to meet them. None of them crosses the face; the first pass grew a
fringe over both eyes.

### What changed in `Ship.tsx`

- `Surfer` keeps the board, the stringer, the fin and the wake. It gains a
  **traction pad** — a grid laid on `deckY`, not a slab on the deck, because the
  deck curves both ways and a flat box either floats at the middle or sinks at
  the corners — and the board is now lime with a magenta stringer, the
  reference's colours.
- `deckY(x, z)` is new and is the board's own three steps in order: plan pinch,
  ellipsoid, rocker. `tools/surfer.py` has the same function and uses it to put
  the soles on the deck and to draw the board in its previews. **Change one and
  change the other.**
- `Bone`, `Joint` and the twenty-point pose list are gone. So are the suit, skin
  and hair materials.
- `<Rider />` loads `src/models/surfer.glb` through `useGLTF` and flattens it the
  way `Landmarks.tsx` flattens a landmark. It is wrapped in `Suspense` on its
  own, not with the craft: the board should be on the water the frame the surfer
  is chosen, whether or not 420 kB of rider has landed yet.

### Not verified

- **Nothing has been seen in the browser.** The sandbox this was built in is
  Linux/arm64 and `node_modules` here is a macOS install, so `oxlint` and
  `react-router build` cannot run — both die on a native binding, not on
  anything in the source. `tsc -b` passes. Running `npm run lint && npm run
  build` on the Mac is the first thing to do.
- **The colour under the world's own light.** The previews use a hard key from
  the front; the scene's sun comes from behind and to the right of the rider,
  which is exactly the half a visitor astern is looking at.
- **The tri count against the frame budget.** 19k triangles, one draw call, one
  material — in the same order as `mine.glb` at 381 kB, but that one does not
  move.

### Needs Seb

- **Whether the face is worth it at all.** The camera sits astern and never
  yaws, so a visitor sees the back of this man's head for the whole session. The
  face is about 900 triangles and it exists for the model, the previews, and any
  future shot that is not from behind.
- **Whether the crouch is deep enough.** It is deeper than the procedural
  rider's and it was judged against a board drawn in Blender, not against a
  board moving on real water.
- **The board's new colours against this sea.** Lime and magenta were read off
  the reference, not chosen for a golden-hour sun on blue water.

## The sky and the sea — the reference palette, and the cut into the world

Two passes. The first repainted the landing page from a reference frame Seb
supplied — a tropical evening, saturated — and carried the world's shader
constants with it. The second brought the world's *sky* to the landing page's
and took the step out of the cut between them.

### The palette

`--sky` and `--water` in `index.css` and the eight constants at the top of
`Scenery.tsx` are the same three colours: **#1a68a8** overhead, a pale band
under it, **#f9c884** on the waterline, over water that runs turquoise at the
horizon. The shader's copies are those sRGB values pushed back through the
ACES curve, which is why `HAZE_WARM` is 2.77 in red — gold that survives tone
mapping has to go in hotter than it comes out.

The sun did not move. It is still low and over the visitor's left shoulder, so
the world's frame is still the anti-solar half of the sky, and the way the gold
got round to it is `WARM_FLOOR = 0.92`: the horizon is warm everywhere and a
hair warmer to port, rather than warm on one side and a fog bank on the other.
`sky()` also stopped spending half its vertical travel above the top edge of the
frame — `SKY_TOP` is the sine of the highest elevation the camera can see, 10.73
degrees, and the whole gradient is compressed into it. That is what took the
world from pale to the landing page's blue.

### What it cost elsewhere

- The world's water is much brighter than it was, and the HUD's pale cyan read
  1.2:1 on it. The readout and the footer under it turn over to ink (`#04343a`),
  the same move `.landing .foot` makes on the sand.
- The hero: worst case across the block, measured off a rendered frame, is
  **3.4:1 for the display size and 4.6:1 for the lede** — above AA for each, and
  better than the 4.2:1 the lede had before. The `.hero` text-shadow is two
  shadows now, for the glint crossing that band.

### The cut

Three things were moving that should not have been.

1. **The camera swooped in.** `snap` was only set by the deep-link effect, so
   entering `/{lang}/world` with no slug left the camera wherever `Scene` had
   parked it — off to one side — chasing its mark with a lag of 3.5 for about a
   second. It now starts true, and `Scene`'s initial camera is the settled
   position, so frame one is the frame.
2. **The horizon sat at a different height per craft.** `_cam.y` subtracted
   `hover` for the saucer and not for anything that floats, so the camera was
   1.5 over a saucer and 2.4 over a boat — 11.8 degrees of pitch against 18.4,
   and the horizon a tenth of the way down the frame instead of a quarter. The
   craft is remembered between visits, so anyone who had once picked the boat
   got a different world every time. Subtracted for all three now. **This lowers
   the boat's and the surfer's camera by 0.9 and is a framing change; it wants
   Seb's eye on real water, particularly with the agitated sea's rollers.**
3. **`--horizon` was a round 25dvh.** It is `atan(1.5 / 7.2)` against the 45
   degree field of view — 24.85% — and the media query for `AIM_DOWN` is the
   same sum, 5.57%. A dev assert beside `CAM_OFFSET` recomputes it and shouts if
   the offset moves, since the other two copies live in another file and in CSS.

The water layer is also drawn 1px taller than its gap so it runs up behind the
sky. `--horizon` lands mid-pixel at most window heights, and without the overlap
that fractional row is the sky at partial alpha over `--deep` — a dark hairline
along the horizon.

Measured on a headless render of the last frame of the flight against the first
frame of the world: **identical from the waterline down to 40% of the water**,
and within about 20 levels per channel in the sky above it.

### Not verified

- **Nothing has been seen in the browser**, and the world's frame has never been
  rendered — the palette was fitted against an offline model of `sky()`, the
  water and the ACES curve, validated by reproducing the gradient the original
  was sampled from. It is a model, not a frame. `npm run lint && npm run build`
  on the Mac is still the first thing to do.
- **The foam and the spray against the brighter sea.** Both are near-white on
  what is now bright turquoise rather than dark blue-grey.
- **The bottom edge of the frame at the cut.** The two seas part below 40% by
  design — the landing page's darkens for the headline, the world's opens out —
  so the very bottom of the frame still steps, behind a vignette that is three
  quarters closed and a shore flying past. Closing it means either a lighter
  landing page or a darker world.

## The isle — an island that is not a project

The world had three islands, all of them 17 metres across, all of them flat, and
all of them a project. From the water it read as three rocks in an empty sea:
the camera never yaws, so every frame looks down -Z, and there was nothing out
there. This is what is out there now — a tropical island at human scale, 70
metres of coast, a 13 m ridge, thirty-eight palm trees, and no case study.

The reference was an illustration: a surfer inside a wave at golden hour, palms
on a beach behind him. What was taken from it is the light and the palette, not
the picture.

### It carries no project, and that is a second list in the world

A landmark here *is* a project — `src/content.ts` reads `content/projects/*.mdx`,
`react-router.config.ts` prerenders one route per slug, and `/work` lists them.
An island with palm trees on it has no year, no stack and no case study, and
giving it a fake one to get a coastline would have put it in the index beside
three real ones.

So `src/isles.ts` is a second list beside `LANDMARKS`: islands that are places.
They have ground, a coastline, a mooring circle and a lagoon; they have no slug,
no panel, no URL and no row on `/work`. `overWater`, `offshore` and the shoal
damping all read both lists. Nothing else in the world learned a new concept —
`Scene` mounts `<Isle />` and passes it nothing.

**This bends invariant 7** ("content is data — never new scene components"). The
invariant is about *projects*, and it holds for them: a fourth project is still
one MDX file. But an island that is scenery is a new component, and that is the
first time anything in this world has been added to the scene without being
added to the content. Written here rather than done quietly.

`isles.ts` and not `isle.ts`, because `Isle.tsx` sits beside it and macOS cannot
tell the two apart — the same trap `Scenery.tsx` is named around, and this time
TypeScript caught it rather than a blank screen.

### One height function, a mesh and a flight controller

`isleHeight(isle, x, z)` is the island: a beach berm, an apron, a jungle slope,
a squeezed-axis ridge, gullies as a multiplier that vanishes at the waterline,
and a lagoon shelf that drops away to the seabed. `Isle.tsx` evaluates it on a
polar grid to build the mesh. `Ship.tsx` evaluates it to know where the ground
is. It is the rule the water and the hull already live by — one function, two
readers — and for the same reason: two surfaces that merely agree will stop.

`node src/isles.check.ts` asserts the parts a screenshot cannot: the ground is
exactly zero at the coastline the hull is pushed out of, land is above water on
one side of it and sea below on the other, the profile climbs monotonically the
whole way in (a dip is a hole the saucer would dive into), the summit is where
the ridge says, along the ridge is 2.5 m higher than across it, and `ground()`
is sea level everywhere else in the world.

The rings of the mesh are spaced by hand, not evenly: the ground does everything
interesting in the twenty metres either side of the waterline, so that is where
they are. 152 segments, ~14k triangles, no heightmap and no asset.

### The saucer follows the ground now

`GROUND` in `world.ts` says a taller island is one the saucer flies through, and
that raising it means teaching `Ship` to follow the ground first. That is done.

`ride` — the value the camera has always followed for a hull — is now the land
under the saucer, lagged by `FOLLOW` (3.2, about a third of a second). Two
details make it a change nobody can see anywhere except on the isle:

1. It is measured **above `GROUND`**, not above the water: `max(0, ground - 0.45)`.
   The saucer has always flown 0.9 over the sea and 0.45 over a landmark's flat
   plateau, and both of those frames are bit-for-bit what they were. Only ground
   *higher than a plateau* moves it, and the only ground higher than a plateau
   is this ridge.
2. The camera's two lagged copies now serve every craft: `alt + camY - hover`.
   A hull holds `alt` at zero, the saucer held `camY` at zero until there was a
   hill, so the sum is what both of them always were — one expression instead of
   a branch.

A lag and not a spring, deliberately: the one thing worse than flying through a
hill is bouncing over it. Reduced motion snaps instead of lagging.

### And it flies over the ridge rather than through it

One height query a frame under the centre of the hull was not enough of one, and
flying the isle showed it: the saucer clipped into the island, worst on the
jungle slope and the ridge, worst again under boost. Three things were wrong,
and each is one number or one line in `Ship.tsx`:

1. **One sample, for a disc two metres across.** A ridge flank is steeper than
   1:1, so 90 cm of clearance under the centre is the uphill rim already buried.
   `clearance()` now reads the ground at five points — four at `FEEL` (2.2 m)
   round the hull, one at `LOOK` (0.35 s) along its own velocity — and takes the
   highest. The look-ahead is deliberately the same third of a second `FOLLOW`
   lags by: the climb starts as the slope arrives instead of once it is inside.
2. **The lag was symmetric.** A slope met at boost is ~10 m/s of terrain coming
   up, and a third of a second of that is three metres of hull inside the hill.
   Rising now uses `RISE` (10, about a tenth of a second) and sinking still uses
   `FOLLOW`. Still a lag, still nothing to bounce on — the fast direction is the
   one that moves *away* from the ground, so the asymmetry can only remove
   overshoot.
3. **The clearance itself was a plateau's.** Over land the saucer now flies
   `CLEAR` (1.4 m) higher than the ground it is reading, smoothstepped in over
   the first `CLEAR_IN` (2.5 m) of land so the beach is a climb and not a step.

Measured by simulating the controller over `ground()` — straight passes on 36
headings across every offset of the island, at cruise and at boost, checking the
whole rim of the hull rather than its centre. Worst clearance under the hull was
**-4.1 m at cruise and -6.2 m at boost** (that is 6 m of saucer inside the
island); it is now **+0.45 m** at both. Over the summit the saucer sits 2.2 m up
instead of 0.45 m.

Sea level and the three plateaus are untouched by construction: `ground()` is
sea level everywhere but the isle, `clearance()` is measured above `GROUND`, and
every term of it is zero when there is no land — so the frames that shipped are
still arithmetically the frames that shipped.

### The lagoon, and the surf on the beach

The water gained two terms, and they apply to **all four islands**, so this is a
change to the committed look of the three that were already there:

- **Shallows.** `LAGOONS` in `world.ts` is each island's own coastline (not the
  wider circle the swell is sheltered inside — turquoise starting eight metres
  offshore is a ring, not a lagoon), and the water's body colour ramps to
  turquoise and then to pale aqua across a third of that radius. Proportional
  and not a fixed width, or a 9 m rock wears the same skirt as a 70 m island and
  the world loses its sense of scale in the one place it is trying to show it.
- **Surf.** The last few metres of every shore break white, on a slow beat
  running along the coast, torn up by the same noise the whitecaps use. In both
  sea states, because a calm sea still breaks on sand.

### The palms

`tools/palm.py` — the second model file in this world, and the second argument
for one. A palm is a curve with a hundred and forty leaflets hung off it, each a
quad at its own angle; the same case `surfer.py` makes about a person. Built
once it costs bytes, built in `Isle.tsx` it costs bytes *and* a frame budget on
something that never changes and is drawn thirty-eight times.

It exports a library rather than a landmark: three palms (old and leaning, 11.6 m;
upright, 8.9 m; young, 6.1 m), a fern clump and a boulder, each at its own
origin. 6.2k triangles, 262 kB. `landmark.py` gained three material keys —
`bark`, `frond`, `bush` — read by `Isle.tsx` the way `Landmarks.tsx` reads the
other five.

`Isle.tsx` plants them by rejection sampling against `isleHeight`: palms between
0.8 and 9.4 m and off anything steeper than 33 degrees, turned so their lean
faces the water; ferns higher and on steeper ground; boulders at the waterline
where the surf breaks on them and a few on the ridge they came from. One
`InstancedMesh` per part, eight draw calls, matrices written once on mount.
Deterministic — the island is the same island on every load.

Three numbers were found by rendering rather than by thinking: leaflets at
18 stations and half a spacing wide (at 11 and a third of that, a frond is a
fish bone); a boulder's origin at 0.40 and not 0.62, which is where `lump`'s
flattened underside actually lands after scaling — at 0.62 twenty-six boulders
floated up the hillside; and an edge split at 62 degrees rather than the
landmarks' 34, which was turning every boulder into a cut gemstone.

### Where it is, and what it is not on

`[-52, -58]`, 78 units from the world's origin — beyond the mine, in the half of
the frame the camera looks into, and clear of every mooring circle by more than
its own radius (asserted in dev). From the spawn point it is a headland filling
the top-left; from the mine it is the horizon.

**It is not on the map** — *was*: the map is a window round the character
now, and the isle's coastline is drawn in it. See "The map follows the
character", below. What the paragraph here used to say: the minimap was
bounded by the projects, and fitting an island four times the size of
everything on it would have shrunk every project target from 38% of the box to
15%; sailing out to it pinned the arrow at the edge. That trade was the
reason the map could not follow the character either, and the two went
together.

### Verified

- `npx tsc -b`, `node src/isles.check.ts`, `node src/i18n/locales.check.ts`.
- A real `npm install && npm run build` on a throwaway copy in the cloud
  container: builds and prerenders. **Canvas chunk 444 kB gz** against the
  600 kB budget, first-route JS ~127 kB gz against 200 kB, models 1.2 MB
  uncompressed against the 3 MB world budget.
- Rendered in headless Chromium on swiftshader (WebGL2 backend) from the spawn
  point, from the lagoon, from the beach and from the summit — which is how the
  floating boulders and the fish-bone fronds were found.

### Not verified — Seb's eye

- **Frame rate.** Swiftshader has no opinion about it, and this adds ~90k
  triangles in eight instanced draw calls plus a 14k-triangle terrain mesh. If
  it costs, the cheap cuts in order are: ferns 110 → 60, palms 38 → 24, terrain
  segments 152 → 112.
- **The turquoise on the three project islands.** They were never meant to have
  lagoons and now do. It suits them; it is still a change to a committed look.
- **The isle from the spawn point.** It is large and close to the left edge on a
  16:9 frame. `pos` is one line in `src/isles.ts`.
- **The saucer over the ridge**, which is the one place the new flight code can
  look wrong, and the one place `FOLLOW` can feel slow or floaty.
- **The palms and the water at real scale.** Everything here is metres against a
  1.8 m rider: 12 m trunks, a 13 m ridge, 70 m of beach. Whether the world still
  reads at that scale beside three 17 m islands is a judgement, not a number.

## The camera turns — it stays astern of the heading now

Phase 0's "fixed-offset follow camera" is gone, and with it the sentence that
had been load-bearing in five files: *the camera never yaws*. It sits the same
7.2 back and 1.5 up, and it swings round the hull to stay behind whichever way
the hull is pointed.

**The one number that did not change is the pitch.** Swinging round changes the
bearing and not the 7.2 or the 1.5, so `atan(1.5 / 7.2)` is still 11.77 degrees
at every heading, the horizon is still 24.85% down the frame, and `--horizon` in
`index.css`, `SKY_TOP` in `Scenery.tsx` and the dev assert in `Ship.tsx` are all
untouched. The cut from the landing page still does not step.

### Steering moved with it, and that closes a loop

`move` is read against where the camera points rather than against the world:
forward is into the frame and right is right, at every heading. That is the loop
the fixed camera existed to avoid — steer left, the ship turns, the camera comes
round, and *left* is somewhere else — and it is now a bounded thing rather than
an avoided one. `CAM_SWING_MAX` caps the camera at 0.9 rad/s, so the worst a
sustained sideways push can do is carve: seven seconds a revolution, a circle
8.3 units in radius at cruise and 20 at full boost. Simulated against the real
flight constants, a full-right hold settles 77 degrees off the camera's bearing
and comes round at exactly the cap; W holds the camera dead astern. Tapped, it turns and settles;
`CAM_SWING` is 2.6, about a third of a second of lag.

*(Both of those numbers are per **second** here, and they are not any more —
the swing is spent out of distance travelled now. See "The camera waits for the
craft to get somewhere" at the end of this file.)*

The arithmetic — the screen-to-world basis and the capped swing — is `src/camera.ts`,
its own module importing nothing, and `node src/camera.check.ts` asserts the
things a screenshot cannot show: that forward is the camera's own bearing and
right is starboard at eight headings, that a push keeps its length, that the
swing takes the short way round without overshooting, and that a full-left hold
turns the camera at exactly the cap and no faster.

### Three things it changed that were not asked for

- **The ship spawns pointed the other way.** `yaw` starts at pi rather than 0.
  It has to: the camera is astern of the heading, and a hull spawned at 0 would
  put the camera on the far side of the world looking at empty sea. Pi is the
  heading every visitor has flown on every frame — forward is -z — so the camera
  lands exactly where `Scene.tsx` parks it and the frame is the one the landing
  page already cut to, with the stern of the craft in it rather than the bow.
  The first press of W no longer spins the hull through 180 degrees to start
  moving, which was a Phase 0 oddity nobody had written down.
- **A deep link now centres its landmark.** Arriving parks the ship facing the
  thing it named, and the camera is behind the ship, so the landmark is dead
  ahead instead of three quarters across the frame. `world.ts` still asserts
  `pos[2] < waypoint[2]` and `pos[0] > waypoint[0]` — they still fix which side
  the world is approached from, which is the composition the sun was swung for —
  but the second one no longer decides which half of the frame anything lands
  in. **Whether a centred landmark reads well against a panel down the left is
  Seb's eye, not an assert.** Every waypoint is one line of frontmatter.
- **The landmarks' approach shader stopped reading the camera.** It recovered
  the ship's position by subtracting a constant `CAM_OFFSET` from
  `cameraPosition`, which stops being a constant the moment the camera turns.
  `Ship.tsx` publishes `SHIP_XZ`, a uniform written in the same block as `SHIP`,
  and `Landmarks.tsx` measures from that — the hull's own position, which is
  what the subtraction was reconstructing all along.

Under `prefers-reduced-motion` the camera still comes round and takes four times
as long about it — `CAM_SWING` 0.7, capped at 0.22 rad/s (invariant 6). A
rotating world is the one thing on this page that can make somebody ill, and the
alternative — no rotation at all for those visitors — would have left them
steering against a camera that no longer agrees with the ship.

### Verified

- `npx tsc -b`, `node src/camera.check.ts`, `node src/i18n/locales.check.ts`,
  `node src/stick.check.ts`.

### Not verified — Seb's eye

- **The feel of the carve.** 0.9 rad/s and 2.6 of lag are two numbers in
  `Ship.tsx` and they were chosen by arithmetic, not by flying. A held sideways
  push circling is deliberate; whether the circle is the right size is a thumb's
  judgement and a thumb's alone.
- **Where a deep-linked landmark now sits against the panel**, above.
- **The world's composition off-axis.** The sun is at -z and the islands were
  laid out for a camera that only ever looked that way. Flying north now turns
  the frame round to face an empty sea and an anti-solar sky, which is a view of
  this world nobody has ever had.

## The rider moves — seventeen bones, and the legs do the work

The skin was finished and the man was still a figurine. Everything under him
already moved — the swell, the bank, the three metres of air off a roller — and
he held one crouch through all of it, which made him *more* wrong the better the
water got. He is rigged now, and what bends him is the physics that was already
there.

### The rest pose is the shipped model, to the vertex

`tools/surfer.py` grew an armature and skin weights. Every bone is two points
that were already in the pose list the metaballs were laid along — `HIP_F` to
`KNEE_F`, `CHEST` to `NECK` — so the rig is that list read a second time rather
than an anatomy invented beside it. Deepening the crouch is still moving a
point, and the rig follows it.

The runtime writes rotations *relative* to rest, so with no input every sum is
zero and every vertex is where Blender put it. That is the property that made
this safe to do at all, and it is also what made the arms fixable later by
moving four points rather than by fighting the runtime.

Seventeen bones: hips, spine, chest, neck, head, three a side in the arms and
three a side in the legs. No clavicle, no forearm twist, no toe. A figure whose
whole screen presence is ninety pixels of back does not spend a joint on a
collarbone.

Weights were Blender's bone heat and are not any more, and the reason is the
arms. With them out wide, heat worked on the first try and left nothing
unweighted. With them **down**, hanging five centimetres off the thighs they
pass, it refuses outright: heat shoots rays from each bone and takes what it can
see, and a forearm and a thigh that close can each see the other. It reports
that as a *warning* on one bone and a cancelled operator — never an exception —
and leaves the whole mesh with no group at all, which at runtime is not a soft
failure but every unweighted vertex pinned to the origin.

So the count is the test rather than the return code, and more than a stray
vertex throws the result away and runs `diffuse` instead. Half a mesh weighted
one way and half the other is a seam down the middle.

`diffuse` is two steps. Every vertex claims the bone whose *segment* it is
nearest, at weight 1 — correct and completely unusable, a paper doll with a
crease at every boundary. Then those weights are averaged with their neighbours'
along the mesh's own edges, twenty-six times, which turns every step into a ramp
about eight centimetres wide. It comes out at 2.87 bones a vertex, trimmed to
glTF's four and renormalised.

Diffusing along *edges* rather than through space is the whole point, and it is
exactly the thing that defeated heat: a forearm is five centimetres from the
thigh beside it and half a metre away across the surface — up the arm, over the
shoulder, down the torso, along the leg. Weights cannot cross that gap, so the
arm keeps its own and no solver has to decide. Its weakness is this model's
shape.

The hair and the seven face parts are given to neither: a curl and an eyeball
belong wholly to the head, and one group at weight 1 says so faster and better
than an opinion about a sphere floating inside a skull. Rigged before the join,
so joining merges the groups by name and what comes out is one skin with one set
of weights.

`python3 tools/surfer.py --render out.png --flex` is new: it renders a stress
pose rather than the rest pose, because the rest pose is the one pose that
cannot tell you whether the skinning works.

### The hull's attitude arrives split in three, and that is the whole design

The first pass rigged him and he was still stiff, and the reason was structural
rather than a matter of amplitudes. The rider is a child of `body` — the group
that carries the hull's bank, its pitch and the swell — so a board heeled thirty
degrees to a wave face rolled the whole man thirty degrees with it, head
included, before a single bone moved. Bones on top of that are a figurine with
joints.

A surfer is a suspension unit with a person balanced on top. So the frame loop
now names the three things that make up `body.rotation` instead of writing them
straight in, and the rider owes each one a different answer:

| | | |
|---|---|---|
| `tilt`, `slope` | what the **water** is doing to the deck (`roll`, `heel`) | stand up against it |
| `bank` | what the **craft** is doing — the bounce spring's lean into a turn | mostly go with it |
| `heave` | the deck's vertical acceleration, over `SHOCK` = 25 | get shorter |

Against `tilt` the joints sum to **0.95** — 0.58 at the hips, then 0.18, 0.11,
0.03, 0.05 up the spine — so nearly all of the wave's heel is subtracted back
out and the torso stands where the horizon is. Not all of it: a rider who
cancelled the deck exactly would be a gimbal, and the twentieth left over is the
wave still reaching him. Against `bank` the same joints sum to **0.34**, which
is the other half of the idea — a third of the carve resisted, two thirds
ridden, because a rider who stood upright through a turn would read as a
passenger.

And it pays for itself twice, because both ankles are nailed to the deck. The
pelvis cannot rotate without one hip rising and the other dropping, which is one
leg extending and one folding, with no line of code saying so. That is the whole
reason the legs are worth a solver, and it is what "the legs absorb the wave"
actually is here.

`heave` is the same idea one derivative up and it is what keeps the knees
working in ordinary chop rather than only on a landing. All five of the
attitude terms are multiplied by `1 - air`: off the water there is nothing to
brace against, and a man holding himself level against a board that is no longer
on anything is a man doing arithmetic.

Measured, in the headless pass below: a deck heeled **17.2deg** in chop leaves the
neck axis at **-2.5deg** off vertical, against **12.8deg** for a rigid rider. On a
**37deg** face it is **-11.8deg** against **32.8deg**. Through a full carve he leans
**less** than his own board.

### No clip, no mixer, no animation in the glb

`export_animations` is still `False`. What the rider does is a sum of eight
numbers the flight controller writes every frame — the four attitude terms
above, plus `speed`, `turn` (the heading's rate over `CARVE` = 2.2 rad/s), `air`
and `slam` (the landing impact, spent linearly over about a third of a second).

So he is *reacting* and not playing back. He folds on a landing because the hull
just took an impact, and a wave nobody has ridden before is ridden correctly the
first time. It is the same argument the shaders make about generic noise: the
motion derives from what the thing does.

They are smoothed once, where they are written, at `REACT` = 9 — about 110 ms,
which is a person's reaction time. A body's lag is one lag and not seventeen,
and here that lag is doing real work: the board snaps to the wave and the man
arrives a tenth of a second later, which is most of what absorbing a shock looks
like from outside.

### Two mechanisms, because a foot is not a hand

**The upper body is forward kinematics.** Hips, spine, chest, neck, head and both
arms are told how far to rotate about board space's own axes, and their children
come with them. That is right for a limb whose end is in the air.

What is left after the subtraction is deliberately quiet — about a third of the
first pass's `turn` amplitudes in the spine and chest. With the legs carrying
the sea, a torso that also swings reads as loose rather than as balanced. The
head is the exception and still leads the turn at 0.22, because it is the cue
that most reliably reads as alive at this size.

### The arms came down, and the raise became a gesture

The first two passes left the arms out wide, because that is how the model was
sculpted: leading one low over the rail, trailing one high. That is a
*photograph* of a surfer — the frame a photographer waits for — and held
permanently by a figure that now moves, it read as a man stuck mid-gesture,
which is what it was. No amplitude fixes a rest pose.

So the arm points moved in `tools/surfer.py`: both arms hang, elbows well
outboard of the knees, the leading hand carrying on forward past the front knee
and the trailing one down past the hip. Hands went from |x| 0.70-0.78 to
0.46-0.49 and the figure from 1.39 units across to 1.01. The old note in that
file was right that a body this size head-on is a post — the answer is just no
longer width held forever. It is width that arrives when the board changes
direction.

**Both elbows fold forward,** and that took a second pass. The first arms-down
attempt sent the trailing forearm *aft*, chasing the idea that a trailing hand
belongs past the back knee — which is a joint bending the wrong way, and the one
anatomical error a viewer spots instantly without being able to name it. An
elbow has one direction. The forearm now comes forward and down past the hip at
about fifty degrees off straight, matching the leading arm's sixty, and the
clearances that keep each forearm from welding itself to the thigh it passes are
written out beside the points: nothing closer than 25 cm, against about 20 cm of
metaball field.

Which arm rises is the part worth stating precisely, because it is the request
and it is easy to get backwards. **It is the arm on the outside of the circle**:
turning to the visitor's right the rider throws up his left, turning left his
right, while the inside hand drops toward the face. `side` is +1 for the leading
arm, which is his left because the model faces its open side; the camera sits
astern looking down +z, so the visitor's right is the world's -x and a turn that
way runs the heading negative. `Math.max(0, -c * side)` is therefore positive
for exactly the arm that should rise, on both sides, with one expression and no
branch — and zero for the other, which is left to a small shared roll that drops
it.

0.55 of shoulder, about thirty-five degrees, with the elbow folding 0.30 and the
arm swinging forward as it goes: an arm thrown up rather than levitated. There
is still no `bank` term on the arms — the chest has already handed them two
thirds of the carve, and a fourth counter-rotation on the end of the longest
lever in the silhouette was the single thing that read as flailing.

**The legs are inverse kinematics,** because a foot is not in the air. `Ship.tsx`
builds the board and `tools/surfer.py` puts the soles against it, so both ankles
are *constants in board space* and the only honest way to move the hips is to
solve the knees for them. Two bones to a fixed target has a closed form — one
triangle, no iteration, no solver — and it is what turns every counter-rotation
above into a leg that bends.

The knee's plane comes from the rest pose's own knee offset, which is what makes
the solve exact at rest, and the reach is clamped a millimetre short of straight
so a nearly-extended leg has a plane left to bend in. That millimetre is the
difference between a knee and the classic pop.

`prefers-reduced-motion` switches off the idle layer — breath, a weight shift, a
drift of the head, the hands riding the air, four sines at rates that share no
common multiple — and nothing else. Everything else is a response to something
the visitor did or something the sea did, and stopping *those* would be a rider
who ignores the wave.

### What changed in `Ship.tsx`

- `RIDE`, module-local beside `SHIP` and not exported, because only `Surfer`
  reads it. Written for every craft rather than only the surfer: they are facts
  about the hull, the branch would save a few multiplies, and a value that only
  updates while you are looking at it jumps the moment you switch craft.
- `bank` and `nose` are named before they are used, so `body.rotation.z` is now
  `bank + roll` rather than a clamp inline. Same value, and the two halves are
  separable, which is the only reason the rider can answer them differently.
- `Rider` stopped flattening the model. Every landmark is flattened with its
  transform baked in; this one cannot be, because the hierarchy *is* the
  skeleton.
- The outline is a second `SkinnedMesh` on the **same geometry and the same
  skeleton** — one set of bone matrices, computed once, read by both draws. It
  is added beside the rider so the two share a parent and a bind matrix, and
  `renderOrder` keeps the ordering the two JSX meshes used to carry.
- `OUTLINE.positionNode` did not change and did not need to.
  `NodeMaterial.setupPosition` runs the skinning node *before* it reads
  `positionNode`, and the skinning node assigns into `positionLocal` and
  `normalLocal` themselves — so both names in that expression are already the
  deformed values, and the outline follows every bone. Worth writing down
  because it looks like luck and is not.
- Both meshes are `frustumCulled = false`. A bounding sphere measured in the
  rest pose is a sphere a posed rider can leave.

### Cost

- **`src/models/surfer.glb`: 264 kB gz -> 343 kB gz.** All of it is `JOINTS_0`
  and `WEIGHTS_0`. The last 20 kB of that is `diffuse` rather than bone heat:
  2.87 bones a vertex is more non-zero weights, and they compress less well. The joints are already `UNSIGNED_BYTE`;
  the weights are `FLOAT` and Blender's exporter has no option to quantise them,
  so halving that would mean a post-process or meshopt — **a dependency, which
  is Seb's call and has not been taken.** Triangles, vertices and the whole
  colour pipeline are unchanged.
- **`src/Ship.tsx`: about 320 lines**, all of it below the material block.
- **Runtime: seventeen bone quaternions and one 4x4 a frame**, and only while
  the surfer is the craft being drawn. No allocation in the loop.

### Verified

- `npx tsc -b`, `npm run check`.
- **The rig solves back to its own rest pose.** A dev-only assert in `rigOf`
  runs the leg solver with the hips exactly where Blender left them and requires
  every bone to come back to the rotation it already has. It is the closed
  form's own identity, so a failure is a real one — a renamed chain, a bone that
  stopped being connected to its parent, a scale in the export. Measured
  0.019deg and 0.008deg against a 0.057deg threshold.
- **The soles do not move.** Eight drive states rendered in a headless Chromium
  in the container — rest, chop, a wave face, a turn each way, an easy turn,
  airborne, a landing, each with the deck actually heeled — and each foot bone
  measured in board space afterwards. 0.00 mm in every one.
- **The right arm goes up.** The same pass reports which hand is higher in
  world space: turning left it is his right (0.91 against 0.14), turning right
  it is his left (0.63 against 0.12). At rest they are 0.53 and 0.42, both at
  hip height. The two directions are now within five centimetres of being each
  other's mirror, which they were not before the elbow was fixed — the trailing
  arm's bad fold was worth 28 cm of asymmetry.
- **The absorption is real, not a look.** The neck-axis numbers above, against
  what a rigid rider would give in the same state.
- **The skinning holds at the extremes.** `--flex` renders every joint bent well
  past anything the runtime asks for: no shear at the shoulder, no collapse at
  the waist, hair and face riding the head.

### Not verified

- **Nothing has run under WebGPU.** The container's pass is WebGL with a
  stand-in material, which proves the bones and not the pipeline. The two things
  it cannot see are whether the skinned outline really does track the pose in
  TSL — the reasoning above says it must — and what skinning costs the frame
  rate on real hardware.
- **Nothing has run in motion.** Every number here was chosen against a still
  frame, and absorption is a thing you judge by watching, not by looking.

### Needs Seb

- **The two gains, 0.95 and 0.34.** They are the whole design and they are two
  lines' worth of constants spread over five joints. If he still reads as stiff
  the first is too low; if he reads as a gyroscope on a stick it is too high.
- **`SHOCK` = 25 and `CARVE` = 2.2.** They decide how much of the range ordinary
  water and an ordinary turn actually use, which is a thing only sailing it can
  say.
- **The sign of `push`.** Leaning back under power is the guess; it is one minus
  sign and it is a screenshot question, not an arithmetic one.
- **Whether the idle layer is felt or noticed.** It is meant to be the first and
  never the second.
- **The lift at 0.55, and the rest pose it lifts from.** The arms are down now
  and the gesture is the only thing putting width back in the silhouette, so
  these two numbers trade against each other and only motion can settle them.
- **The 82 kB gz**, and whether it is worth a quantisation dependency.

## The beach — the surfer gets off and walks

The isle was a wall with a beach painted on it. `offshore` pushes anything that
floats back onto the water at the coastline, which is right for a boat — it has
nowhere to go once the water runs out — and which meant the one craft in this
world whose vehicle is *portable* was stopped at the sand like the others.

He crosses now. Ride onto the beach and the board comes up under his arm and he
walks; walk back into the sea and he is riding again. It is one number,
`RIDE.land`, 0 on the board and 1 on foot, ramped over 1.25 s at a constant
rate rather than eased — a change of mode is a thing that finishes — and it runs
both ways, so **putting the board down is picking it up backwards** and the
return transition is not a second piece of code.

### What decides it is the ground, and that is why nothing else moved

The trigger is `ground(x, z)` between 6 cm and 34 cm, which is the first metre
of sand above the waterline. `ground()` is sea level everywhere but the isle, so
the boat, the saucer and every frame in open water read this and get zero: the
whole feature is arithmetically invisible to the two craft and the three
islands it does not concern. It is also why the crossing is not a step —
`isles.check.ts` already asserts the ground is zero at the coastline to a
millionth, and `shoal()` already damps the rollers to nothing there, so both
sides of the blend are near zero at the moment it starts.

The landmark islands are *not* his to walk on, and `offshore` grew one optional
argument to say so. Arriving alongside one is what opens its panel, and their
mooring circles are nearly twice the radius that does it, so walking up the mine
would be a hull inside a trigger the world was laid out to keep it outside of.

### Three things happen at once, and none of them is a state machine

- **The craft.** Speed blends from 1.18 to 0.24 of `SPEED`, `offshore` stops
  pushing him off the isle, the buoyancy spring keeps running underneath (he is
  going back to it) and the altitude blends from the swell to `ground()` minus
  16 cm. The water's heel, its pitch and its vertical throw fade out with the
  same number; the splash stops firing.
- **The board.** Its four meshes moved into a group of their own and the rider
  came out of it — a man parented to the thing he is carrying is a man who
  cannot put it down. The group lerps to `CARRY_POS` on a curve that *lags the
  crouch*, so the dip is him reaching for it rather than a board that rose on
  its own, with a hand's width of arc through the middle so it leaves the sand.
- **The man.** `pick`, one sine over the whole ramp, folds him over it — hips,
  spine, chest, neck, head and both arms — and the walk fades in behind it.

`CARRY_ROT` is the one number chosen against the camera rather than against the
model. The camera sits astern and never yaws, so a board carried along the
heading is 2.3 units of board seen end-on, hidden behind its own rider. A
quarter radian of yaw and an eighth of pitch put it diagonally across the frame,
which is where it reads and is also how anybody carries one.

The carry cost the arms very little pose of their own, and that is luck worth
recording: the model faces +z, so `armB` at x -0.09 is his **right** arm, and
the arms-down rest pose already hangs that elbow at very nearly the height and
the offset a board's outer rail wants. It took one number — 0.20 of inward
roll — to put the elbow *on* the rail rather than 12 cm outboard of it. The
pose was almost the pose; it mostly had to be given something to hold.

Both carry numbers were then measured rather than guessed, by replaying the
bone math on the glb's own hierarchy: the board's inner face lands at x -0.160,
against his hip, its outer face at -0.295, his elbow at -0.292 — on it — and his
hand 4.6 cm outboard of it. Move `CARRY_POS.x` and the 0.20 moves with it.

The leading arm needed the opposite. Its rest pose puts the hand 0.40 forward of
its own shoulder and 0.24 outboard, which is an arm reaching over the rail — a
surfer's arm, and on a walking man an arm held out at nothing. It comes back and
in (0.30 each) before it starts swinging at all.

### The finding: the two legs are not the same length

This is the important paragraph and it is not about the beach.

`tools/surfer.py` sculpts the front leg with a 0.498 thigh and a 0.287 shin —
0.785 of reach — and the back leg with a **0.238 thigh** and a 0.273 shin, which
is 0.511. The back thigh is a little under half the front one. Standing in the
surf crouch the back leg is already at **87% of its own reach**; the front one
is at 68%.

Nothing on a board ever straightens either leg, which is why it has never shown
in a screenshot or in the `--flex` render. A stride is the first thing that
asks, and it asks immediately: the first pass dropped both soles 16 cm to put
them on the sand, which needs 0.56 out of a leg that has 0.51, and the solver
clamped every frame — which on screen is a man skating.

What the walk does about it:

- **The 16 cm comes out of the craft's altitude, not out of his feet.** Dropping
  what he stands on asks nothing of either leg. This is the load-bearing
  decision and everything else is sized after it.
- **Each foot swings about the point under its own hip** (`Leg.sweep`, read off
  the model). That is the cheapest place along the board for each leg, and
  because the two hips are 12 cm apart it also produces the stagger a walking
  stance has, without a number for it.
- **`STRIDE_MAX` is 0.15**, a 30 cm step, which puts the back leg at 89% at the
  end of its swing against `reach`'s own clamp at 99.8%. It is a short step and
  it is the longest one this rig can take.
- **He does not stand up out of the crouch.** There is no `STAND` term, because
  the back leg has 13% of its reach left and standing spends all of it. He walks
  in the stance he surfs in.
- **`TERRAIN_DOWN` is 4 cm against `TERRAIN_UP`'s 18.** He can lift a foot onto
  a step and he cannot reach down into a hollow, for the same reason.

A dev assert in `rigOf` sweeps the whole cycle at `STRIDE_MAX`, with the lift
and the downhill clamp on, and requires both legs to stay under 97% — measured
55% and 89%. It exists because all five numbers above are measurements of *this
file*: fix the model and they are wrong in the safe direction, but a re-sculpt
that shortens something is a foot that slides, and a sliding foot reads as a bug
in the walk rather than as a limit of the rig.

**The fix is one point in `tools/surfer.py`.** `KNEE_B` at `(-0.21, 0.42,
-0.20)` is 0.238 from `HIP_B`; moving it to about 0.44 from the hip along the
same line gives the back leg a 0.72 reach and lets the stride roughly double,
the crouch stand up, and the walk stop being sized by an accident. It changes
the sculpted riding silhouette and it means rebuilding the model, so **it is
Seb's call and it has not been taken.**

### The knees needed one more thing

Both knees in the sculpted stance point *outward* — a surf crouch is a wide
stance, and `reach` takes the rest knee's own offset as its pole vector, which
is what makes the riding solve exact to the last decimal. Walking with an
outward pole is bow-legged. So `reach` grew a second optional argument and the
pole swings round to straight ahead with `RIDE.land`; at 0 it is `leg.pole`
unchanged, so nothing about riding moved.

### The walk itself

Distance drives the phase, not time — so a rider who stops stops mid-step, and
there is no way to moonwalk out of a halt. Speed buys stride first at a held
3.6 steps/s; past the stride's cap the rate rises instead, to `CADENCE_MAX` = 5;
past *that* the feet slide, which only happens under boost and is invisible at
90 pixels of back where legs going round like a cartoon's would not be.

On top of the feet: the pelvis turns with the stride and the shoulders
counter-rotate against it, the hips rise and fall twice a stride (lowest at
double support, where a real one is lowest) and sway over the standing leg, the
leading arm swings against its own leg — his left arm and his left leg, both on
the +x side — and the trailing arm keeps 8% of the swing because it is holding a
board. The hillside is read as two finite differences in the hull's own frame
and put into the feet, so the uphill foot is higher instead of both feet in the
slope.

### Cost

- **`src/Ship.tsx`: about 260 lines**, and `src/world.ts`: one optional
  argument and an `if`.
- **No new dependency, no new asset, no change to the model.**
- **Runtime: five height queries a frame, and only while he is on sand.** The
  four for the hillside plus the one for his altitude; `ground()`'s cheap reject
  is a squared distance against one circle. Nothing new is allocated.
- **Every other craft and every other frame is arithmetically unchanged** —
  `RIDE.land` is zero and every term it scales is a multiply by one or a branch
  not taken.

### Verified

- `npx tsc -b`, `npm run check`.
- **The walk fits inside the legs.** The dev assert above, and the same sweep
  run standalone against the bone positions read out of `surfer.glb` itself
  (not out of `tools/surfer.py`): front leg 17%–55%, back leg 30%–89%.
- **The bone lengths above are measured from the shipped `surfer.glb`**, by
  composing the node hierarchy out of the glTF JSON — not from the script that
  generated it.
- **The carry was measured the same way**, by replaying `bend()`'s arithmetic on
  that hierarchy and comparing the arm to the board's rotated volume. The four
  numbers are in the section above. It is geometry and not a render: it says the
  arm is on the board, not that the shot reads.
- **Invariant 6.** `prefers-reduced-motion` snaps the mode change instead of
  ramping it, which is the existing rule for transitions; the walk cycle itself
  is a response to movement the visitor asked for, so it stays.

### Not verified

- **Nothing has been looked at.** Not one frame of this has been rendered. Every
  number that is not a measurement of the model is reasoning about a shape, and
  the four that are pure judgement are `CARRY_POS`, `CARRY_ROT`, the 1.25 s and
  `WALK_SPEED`.
- **Nothing has run under WebGPU**, same as the rig.

### Needs Seb

- **Whether to fix the back thigh.** Everything cramped about the walk is
  downstream of it, and it is one point in a file. See the finding above.
- **`CARRY_POS` and `CARRY_ROT`.** Whether the board sits under the arm or
  through his hip, and whether a quarter radian of yaw is enough to read it as a
  board from astern. This is a screenshot question and it is the first one.
- **1.25 s, and where the crouch sits inside it.** The board starts rising at
  0.32 of the ramp and is settled at 0.94; if the pickup reads as him lifting a
  board that is already floating, the first number goes up.
- **`WALK_SPEED` = 0.24.** 70 m of island is about 40 seconds on foot and 16
  under boost. The isle carries no project, so walking it is a thing to enjoy
  rather than a thing to get through — but only sailing it says whether 40
  seconds is exploring or waiting.
- **Whether the walk reads at all at this size**, given the back leg. It may be
  that the bob, the arm and the lean carry it and nobody looks at the knees,
  which is what these amplitudes are betting on.

## The beach, second pass — the clip, the step and the jump

Three things asked for, and the first of them turned into four.

### He was walking through the island, and the fix is a floor

Riding onto the beach put the surfer *under* the sand for the whole change of
mode, and popped him out on top when the animation finished. The cause is one
line: the altitude was blended from the swell to the ground **weighted by the
ramp**, so the height arrived in step with the choreography — and the
choreography is 1.25 s long while the approach is nine units a second up a beach
that climbs 1.25 m in three.

It is a floor now and not a fade. The ground wins the frame it is higher,
which is the first frame of the change and not the last, and the ramp that is
left only ever runs the other way — walking back down into a sea that is by then
the higher of the two, where a quarter-second hand-off keeps him from being
dropped onto the water. Two asymmetries and both of them one-directional,
because the two directions are not the same problem.

The sand under his feet stopped being lagged upward at the same time. The
saucer's ground following is a pair of rates because it is a machine two metres
across holding a height over a hill; a sole is on the ground, the height field
is smooth already, and any lag going up is a foot inside it. Up exactly, down
lagged. The clipping is now zero by construction rather than small by tuning.

### `src/beach.ts` and `src/beach.check.ts`

The vertical came out of `Ship.tsx` into a module of its own, for exactly the
reason `isles.ts` is a module of its own: `Ship.tsx` imports three and TSL, node
can load neither, and this was a bug that *arithmetic could have caught and a
screenshot could not*. What moved is the ramp, the ground follow, the altitude
floor and the constants they read. What stayed is everything a check in node
could have no opinion about — the speed, the pose, the board and the walk cycle.

`beach.check.ts` rides a real approach onto the real isle: eight bearings, 120
Hz, from open water over the summit and out the far side, at a flat nine units a
second the whole way in — harsher than the craft, which is decelerating from the
moment the ramp starts. It asserts that the board's keel is never under the
sand, that the altitude never moves more than 25 cm in a frame (so that "never
under" is not bought with a jump cut), and that the mode change takes the 1.25 s
it says it does. It reports **0.0 cm into the sand, 8.7 cm the biggest step**.

### And then it found the isle's summit

The first run of that check failed at 44 cm — on the peak, at r = 0.0, with the
ground rising at 87 units a second.

The isle's gullies are an angular term: `0.075 · sin(4.3θ) · S(1, 0.45, u)`,
faded out at the waterline and at **full strength at the axis**. But `theta` is
undefined at r = 0 and flips by π across it, so the summit was not a summit — it
was **a four-lobed crown 2.1 m tall with a step down the middle of it**, at every
radius in to a millimetre of the centre. `Isle.tsx` draws its mesh from the same
function, so it has been drawing that crown; the saucer flies 1.4 m over it
behind a third of a second of lag, so it read as shape. Putting a man's own feet
on the ridge is what turned it into a 2.1 m teleport.

**This is a change to the isle's committed look, and it is small.** The gully
term now fades at the axis as well as at the coast, and it is subtractive where
it used to be signed — a term that *adds* height on some bearings makes the
profile rise on the way out of the axis fade, which is the terrace
`isles.check.ts` already refuses. So:

- The multiplier ran 0.925 to 1.075 and now runs 0.925 to 1.0. **The gullies are
  exactly as deep as they were; the spurs between them are gone**, flattened to
  the profile they were standing proud of.
- The island is about 4% lower on the flanks. Its summit *reads* 14.00 m where
  it read 13.15, because the peak is no longer whichever side of a crown θ = 0
  landed on.
- 0.075 is the most it can be. `isles.check.ts` rejects 0.10 and passes 0.075,
  and the flat spot it catches is at u 0.62, where the apron's smoothstep runs
  out of slope. That is a measured ceiling and not a taste.
- Every existing isle assert still passes, including the two this could have
  broken: the profile climbs the whole way in on every bearing, and the summit
  is at or under its own stated peak — 14.000 against 14.

Water running off a peak cuts gullies down the flanks and not across the summit,
so the fix is also the more honest island. **But it is Seb's isle and this
changes what it looks like, so it is called out rather than buried.**

### `npm run check` was running one check out of four

`camera.check.ts`, `isles.check.ts` and `stick.check.ts` have been in the tree
and out of the script. All three pass; all five run now. Nothing was wrong with
them — they simply were not being asked.

### The step is twice as long, and it came out of the crouch

`STRIDE_MAX` went 0.15 → 0.30, a 60 cm step against 30, and the cadence went
3.6 → 2.8 steps a second with it — because the stride is derived from speed and
raising the ceiling alone would have kept the same step and made him faster. At
`WALK_SPEED` he now runs 0.30 of stride at 3.0 steps a second, planted, no slide.

What paid for it is `CROUCH` = 0.09: nine centimetres lower than the surf
stance. That is not a mood. The back leg is the one with 13% of its reach left
(see the first pass), and every centimetre the hips come down is reach it can
spend going forward instead of going up. Nine centimetres doubles the step and
still leaves that leg at **89%** at the end of its swing, measured by the same
sweep the dev assert runs. There is still no rise: he goes *further* into the
crouch to get off the board, which is what carrying something three metres long
does to a person anyway. `CARRY_POS.y` came down 9 cm with him so the board's
top rail stays at the armpit.

### The jump — space, on the water and on the sand

The surfer alone, and the argument is not that he is the newest craft: **a person
can jump and a hull cannot.** He is the one craft in this world that is a body
rather than a boat, so he is the one that gets it. The boat's Space still does
nothing and its hint still does not name it.

- **On the water** the launch is added to the buoyancy spring's own velocity
  rather than replacing it, so a jump taken off the face of a roller is a bigger
  jump than one taken in a trough and nothing had to say so — the sea is already
  moving him. `flew` is set with it so `POP` does not compound it on the next
  frame: that kick is what a *crest* gives you and this is what his legs do.
  Everything downstream is the machinery that was already there — the arc, the
  ring of foam, the burst of spray, the compression on landing.
- **On land** it is the only place in this world that integrates gravity for
  something that is not water: 5.2 up against a stylised 14 down is 0.97 units
  of air, about three quarters of his own height, and 0.74 s of it. The same
  launch into the water's own gravity of 9 goes half as high again, which is
  right — a board pops. Landing is spent in the same currency as the hull's:
  into the bounce spring, and into his knees.
- **It is an edge and not a hold.** The saucer's Space is a held climb to a
  ceiling; this is a press. One `held` ref is what tells them apart, and on a
  phone the second finger is already Space, so the jump is on touch for free.
- `RIDE.air` now measures both — the hull off the surface, or the hop off the
  sand — because what the rider does about it is the same thing. Both feet come
  up 14 cm, the arms go where they went, and the walk cycle freezes in the air
  instead of running in it.

### Cost

- **`src/beach.ts`: 131 lines**, of which about 90 are the argument.
  `src/beach.check.ts`: 100. `src/Ship.tsx`: net about 100 lines added and 30
  moved out. `src/isles.ts`: one term. `package.json`: one line.
- **No new dependency, no new asset, no change to the model.**
- **Runtime: unchanged for every craft but the surfer**, and for him one extra
  height query a frame and a two-line ballistic integration while he is on sand.

### Verified

- `npx tsc -b`, and `npm run check` — which now means all five.
- **The clip is gone, measured**: 0.0 cm at worst over eight bearings at nine
  units a second, against 44 cm before the fix and 80 cm before that.
- **The summit is a point**: the height around a circle at r = 0.001, 0.05 and
  0.2 spans 0.000 m, against 2.100 m before.
- **The stride fits the legs**: the dev assert in `rigOf`, re-measured with the
  crouch — front leg 57%, back leg 90%, against the solver's clamp at 99.8%.
- **The jump's numbers are arithmetic**, not judgement: 0.97 units and 0.74 s
  fall straight out of 5.2 and 14.

### Not verified

- **Still nothing has been rendered.** Everything above is measurement and
  reasoning; none of it says the shot reads.
- **The isle's new summit has not been looked at.** The mesh loses a 2.1 m crown
  and gains a point. It should look better and it is a change to a committed
  frame, so it wants an eye before it wants agreement.

### Needs Seb

- **The isle's gullies at 0.075.** They are half the spread they were and the
  ceiling is a measurement, so if the flanks now read as smooth the fix is a
  different shape of gully rather than a bigger number.
- **`CROUCH` = 0.09 against the stride it buys.** They trade directly: less
  crouch is a shorter step, and there is no third option until the back thigh is
  fixed.
- **`JUMP` = 5.2.** Three quarters of his own height on land and half again as
  much off the water. It is the one number here chosen for how it should feel.
- **The three surfer hint strings**, EN, FR and NL, which now name Space.
  The FR and NL are mine and unreviewed, like the eight already on that list.

## The legs — the model was wrong, and the walk is what asked

Three adjustments were asked for: a bigger stride, legs that stop looking like
he is walking on his knees, and feet that stop sinking into the sand. The first
two are the same defect pulling in opposite directions, and neither could be
won in `Ship.tsx`.

### The finding, confirmed and fixed

The rider shipped with **two legs of different lengths.** The front one ran a
0.498 thigh on a 0.287 shin — 0.785 of reach. The back one ran a **0.238** thigh
on a 0.273 shin — 0.511. The back thigh was a shade under half the front.

It was called out in "The beach", first pass, as the thing capping the stride.
What it actually caused is worse than a short step: two legs of different lengths
have **no hip height in common.** Raise the pelvis until the long leg straightens
and the short one cannot reach the ground. Lower it until the short one has
stride to spend — which is exactly what the 9 cm `CROUCH` did to buy the last
step — and the long leg folds to 57% of its reach, which on screen is a man
walking on his knees. There is no tuning out of it. It is not a pose problem, it
is a skeleton problem, and the first pass's numbers were all measurements of the
defect.

Both legs are one anatomy now: **a 0.43 thigh on a 0.25 shin, 0.68 of reach**, in
the front leg's own 63/37 proportions. The length is set by what a walk needs
rather than by either leg's history. Both ankles, both hips and every other point
in `tools/surfer.py` are untouched — only the two knees moved, onto the circle
those bone lengths put them on, along the direction each knee was already
pointing:

| | thigh | shin | reach | on the board |
|---|---|---|---|---|
| front, was | 0.498 | 0.287 | 0.785 | 68% |
| front, now | 0.430 | 0.250 | 0.680 | 78% |
| back, was | 0.238 | 0.273 | 0.511 | 87% |
| back, now | 0.430 | 0.250 | 0.680 | 65% |

### It changes the stance on the board

**This is a change to a silhouette that was reviewed, and it is not small.** The
front leg straightens a little, 68% to 78%. The back leg goes the other way, 87%
to 65% — its knee 10 cm further outboard and 14 cm lower, out over the rail. A
surfer's back leg *is* the bent one, so the new stance is the more honest one as
well as the workable one, but it is a change and it wants an eye. Renders of both
are in the conversation and in `Claude outputs/`.

The model itself is otherwise unmoved: 17,222 triangles against the old count,
same COLOR_0 pipeline, same seventeen bones, same names. Bone heat found every
vertex this time (`0 verts unweighted`), which the old geometry did not manage —
the diffuse fallback `docs/STATUS.md` describes under "The rider moves" was
needed because a forearm hung beside a thigh, and the thigh moved.

### The walk that came out of it

With the legs equal there is a hip height that suits both, so the crouch inverted:

- **`STAND` = +0.16** where `CROUCH` was −0.09. He stands *up* out of the surf
  crouch to walk, which is what the first pass could not afford.
- **`BOB` = 0.06**, up from 0.012, and it is what makes two numbers possible at
  once. The pelvis rises and falls twice a stride — highest at mid-stance where
  the leg is under him and wants to be straight, lowest at double support where
  the legs are apart and want the room. It is what a real walk does; without it
  the same stride either clamps at the extremes or crouches through the middle.
- **`STRIDE_MAX` = 0.38**, a 76 cm step against 60, and `WALK_SPEED` = 0.32
  against 0.24. **He covers 33% more ground and takes 27% longer steps**, at
  3.16 paces a second, planted — the step is what makes it faster, not the feet
  going round quicker.
- Measured over the whole cycle, both legs now run **45%–92%** and **48%–95%**
  of their reach, at **88%** and **91%** at mid-stance. The low end is the swing
  leg with its knee up, which is a leg swinging. Before, the front leg never left
  the 45–57% band, which is a leg kneeling.

`TERRAIN_DOWN` came in from −0.04 to −0.02: with a walk running at 96% at the end
of a stride, a hollow met there is the one place the solver would clamp. The cost
is a foot that floats slightly on a steep descent, which nobody sees because the
whole body is descending with it.

### The feet were sinking, and it was a wrong measurement

`FOOT_DROP` was 16 cm, taken from `deckY` — the deck his soles stand on. But the
*lowest* thing on the rider is the underside of a foot, and `tools/surfer.py`
reports that at **y 0.11**. Dropping the craft by the deck's 16 put five
centimetres of foot through the sand, which is exactly what it looked like.

It is 0.10 now: the model's own 0.11, less a centimetre so a sole still clears.
On flat ground he stands 1 cm proud of it; on a slope the terrain term only ever
floats a foot, never buries it, because it clamps at 2 cm against real slopes
that drop further.

`CARRY_POS.y` went 0.41 → 0.66, which is the 16 cm he stands up plus the 9 cm he
no longer crouches: the board's top rail stays at his armpit and his elbow stays
on its outer rail, re-measured on the rebuilt hierarchy.

### Verified

- `npx tsc -b`, `npm run check` — all five.
- **The bone lengths are read back out of the shipped `surfer.glb`**, not out of
  the script: both legs 0.430 / 0.250 / 0.680.
- **The walk fits**: the dev assert in `rigOf`, re-measured — 92% and 95%
  against its 97% threshold, and against the solver's own clamp at 99.8%.
- **It was rendered, and this is the first thing in this whole line of work that
  was.** `bpy==4.5.13` in the container, the rig posed by Blender's own IK into
  the walk at `STAND`/`BOB`/`STRIDE_MAX`, from the side and from astern, at full
  stride and at mid-stance. The legs are long, the stance leg is straight, the
  swing knee is up. It is a walk.
- The build's own asserts passed, including `lo.z > 0.05` — the rider's feet are
  not through the deck.

### Not verified

- **Nothing has run in the browser.** The renders are Blender's, in a flat
  material, with no toon shading, no outline and no rim.
- **The new riding stance has been rendered but not judged in the world**, where
  it is 90 px of back under a golden-hour sun.

### Needs Seb

- **The back knee.** It is the whole visible cost of the fix and it is a change
  to a committed frame. If the wider, lower back leg reads badly on the board,
  the lever is the pole direction in `tools/surfer.py` — the knee can go anywhere
  on a circle without changing a single bone length or anything about the walk.
- **`STAND` = 0.16 against the crouch he came from.** He is visibly taller on
  foot than on the board now, which is correct and is also a bigger change than
  it sounds.
- **`WALK_SPEED` = 0.32.** 70 m of island is half a minute on foot, 13 s at boost.
- **Whether bone heat holding is worth anything.** The weights are back to what
  `tools/surfer.py` asks for first, and the note under "The rider moves" about
  the diffuse fallback is now describing a geometry that no longer exists.

## The gait — running is less time on the ground, not faster legs

The walk had a cadence and a stride cap, and past walking speed everything went
into the *rate*: at boost the legs span at five steps a second, the stride stayed
at the 0.38 the reach allowed, and **the feet slid a third of the way** — a man
running on a treadmill somebody else was pulling.

The fix is not a bigger number. It is the **duty factor** — the fraction of the
cycle a foot spends on the ground — and it replaces the cadence entirely.

The body advances at the same speed the whole time, so a foot that is down for
less of the cycle has to cover more ground between one footfall and the next.
**Step length is `stride / duty`.** Lowering duty lengthens the step without
moving a leg any further, which is not a trick: it is what running *is*. A walk
keeps a foot down more than half the time — both are down through the overlap. A
run keeps one down less than half, and the gap where neither is, is flight.

So `WALK_DUTY` is 0.46 and `RUN_DUTY` is 0.24, and the stride barely moves
between them: 0.39 to 0.41. That is the counterintuitive part and it is correct —
**a runner's legs do not swing much further than a walker's.** What changes is
how long they stay down.

### The rate is no longer chosen

It falls out of the one thing that has to be true:

> the planted foot travels backward at exactly the speed the body travels forward

which pins the cycle at `pace · duty / (2 · stride)`. Sliding is now impossible
by construction rather than tolerable under a cap; `CYCLE_MAX` is a guard on a
division and not a design. The foot trajectory changed with it — the stance is
*linear* now where it was half a cosine, because a cosine's velocity varies
across the stance and a planted foot's cannot.

| | step | steps/s | feet |
|---|---|---|---|
| walk, was | 0.76 | 3.16 | planted |
| walk, now | 0.85 | 3.18 | planted |
| **run, was** | **0.76** | **5.00** | **sliding 34%** |
| **run, now** | **1.71** | **3.79** | **planted** |

A running step is **125% longer** and the legs go round **24% slower** than they
used to at the same speed. `WALK_SPEED` went 0.32 → 0.36 on top of that, so he
also covers 13% more ground: 70 m of island is 26 s walking and 11 s running.

### The bob had to be re-phased, and that is the subtle part

The pelvis oscillation used to be a plain twice-a-stride cosine, low at double
support and high at mid-stance. That is right when duty is a half and **wrong the
moment it is not**: at a run's 0.24 the cycle's high point lands *inside* the
stance, near the back of it, and puts the hips up exactly where the leg is most
stretched. The first version of this gait measured **114%** of leg length there,
which is a solver clamp, which is a sliding foot.

It is driven by the stance now, not by the cycle: **the pelvis vaults over
whichever leg is carrying him.** Nothing at footfall and at toe-off, everything
over the middle of the step, nothing through flight — `1.5·max(vault) − 0.5` of
`BOB`. That is what a hip actually does, and it happens to be exactly where the
reach needs it: the leg is longest when the foot is furthest out, and that is
when the hips are lowest.

`STAND` came down 0.16 → 0.12 to pay for it, because the vault now carries the
height: the hips run from +0.06 at footfall to +0.20 over the stance.

`BOB` is 6.5 cm walking and 8 running — a couple of centimetres more than a real
person, and **a fifth of what the legs would happily spend.** The search said 14
cm buys a 0.49 stride; it was capped by taste, because 21 cm of bounce on a
1.5-unit figure is a cartoon.

### The arms

The free arm's swing grows 0.50 → 0.90 with the gait and its elbow folds another
0.55 — measured on the rebuilt hierarchy, its hand travels **0.54 units fore and
aft at a walk and 0.93 at a run**, and rises from hip height to mid-torso. A
runner's bent elbow is the clearest single cue for the gait from directly behind,
which is the only angle this world ever has on him. The other arm is holding a
board and keeps a seventh of the swing, which is a body absorbing the stride
rather than an arm doing nothing. The forward lean goes 0.10 → 0.36 rad with it.

### Verified

- `npx tsc -b`, `npm run check` — all five.
- **Nothing clamps, swept whole**: peak leg extension 94% walking and 95%
  running, mid-stance 86–88%, over the full cycle at five speeds from a creep to
  full boost, with the terrain allowance on.
- **The dev assert in `rigOf` now sweeps the run** rather than a worst case
  picked by hand — 92.9% and 95.2% against its 97% threshold. It had to change:
  with duty under a half the reach and the bob no longer peak together, and
  assuming they do is exactly how the first attempt got 114%.
- **Both gaits were rendered.** The legs are Blender's own IK on the shipped
  trajectory, so the stride, the lift and the vault in those frames are the ones
  in the code. The arms in them are *not* — the render drives local Euler where
  `bend()` works in board space — so the arm swing above was measured on the
  bone hierarchy instead, not judged from the picture.

### Not verified

- **Nothing has run in the browser**, still.
- **The walk-to-run transition.** `gait` ramps between 1.15× and 2.1× cruise, and
  the cadence peaks at 4.0/s in the middle of that band before settling back to
  3.79 at full run. A real gait transition does something like that, but whether
  this one reads as a change of gait or as a hitch is a thing only motion says.

### Needs Seb

- **`RUN_DUTY` = 0.24.** It is the single number that sets how far a running step
  goes. A sprinter's is about 0.22 and a jogger's 0.35, so this is a fast run;
  lower it and the steps get longer and the flight gaps get longer with them.
- **`BOB` against the stride.** The one place taste was allowed to overrule the
  search, and the trade is legible: more bounce is a longer step.
- **The band `gait` ramps over**, and whether the mid-band cadence bump reads.
- **`WALK_SPEED` = 0.36**, again — 26 s to cross the island on foot, 11 running.

## The camera waits for the craft to get somewhere

The swing was driven by the clock: the heading moved, and from that instant the
camera came round at up to 0.9 rad/s whether or not the craft had gone anywhere.
Turning is nearly free — `AGILITY.turn` is 9 for a hull and 16 for a board — so
a change of direction was, in practice, an immediate camera move. Flicking left
and right on the spot swung the world about; leaning on a coastline that the
hull was sliding along swung it too.

It is spent out of **distance advanced along the heading** now. `swing` takes
`ds` instead of reading `dt` for its lag, and both of its numbers are per unit
travelled rather than per second:

| | was (per second) | now (per unit) | at cruise |
|---|---|---|---|
| `CAM_SWING` (lag) | 2.6 | 0.18 | e-folds over 5.6 units ≈ 0.74 s |
| `CAM_SWING_MAX` (cap) | 0.9 rad/s | 0.09 rad/unit | 0.675 rad/s |
| `CAM_SWING_SPIN` | — | 0.9 rad/s | never binds |

`ds` is the velocity **projected onto the heading**, floored at zero, times
`dt`. Projected rather than the raw speed so that the three ways this world
moves a craft sideways — `offshore` pushing a hull off a shoreline, a roller
sliding it down its own back, and the lag between the heading and the velocity
during a turn — do not turn the frame. Floored at zero so that going backwards
does not turn it the other way.

### What it changes about the feel

- **A direction change on its own does nothing.** The hull swings round under a
  camera that holds still, and the view follows as the craft actually covers
  ground in the new direction. This is the whole request and the rest is
  consequence.
- **The carve is one radius at every speed.** `speed / (max · speed)` is
  `1 / max` — **11.1 units**, cruise and boost alike, where the per-second cap
  gave 8.3 at cruise and 20 under boost. A held sideways push draws the same
  circle however hard you are pushing forward, which is what a lean *is*.
- **Boost is the exception, and that is what `CAM_SWING_SPIN` is for.** 0.09 a
  unit at 18 units a second is 1.6 rad/s, a world revolving about the hull. The
  old 0.9 rad/s survives as a ceiling rather than a lag; it binds above 10 units
  a second and nowhere below.
- **Reduced motion keeps its ratio** — 0.048 and 0.022, the same quarter of the
  full numbers it always had, and the 0.22 rad/s ceiling unchanged (invariant 6).
- **A stationary craft can now hold the camera off its heading indefinitely.**
  That is deliberate, and it is bounded by the fact that `yaw` itself only moves
  while `vel` is above 0.05 — so nothing can wind the two apart without moving.

### Verified

- `npm run check` (all five) and `npx tsc -b`. `camera.check.ts` gained the
  assertion the change exists for — ten seconds of a quarter-turn error with
  `ds` at zero leaves `camYaw` bit-identical — plus the carve radius at cruise
  and the ceiling binding under boost.

### Not verified — Seb's eye

- **0.18 and 0.09.** They are a reading of "gradually", not a measurement. The
  lag is about twice as slow as the old one at cruise and the carve is a third
  wider. If the camera now feels like it is dragging behind a turn rather than
  waiting for it, `CAM_SWING` is the number; if the circle is too lazy,
  `CAM_SWING_MAX` is.
- **The surfer, who turns at 16.** He is the craft that can put the biggest gap
  between hull and camera before the camera answers, and he is the one to judge
  it on.
- **Coming to a stop mid-turn.** The camera stays wherever the last metre of
  travel left it, which is new, and whether that reads as a held frame or as an
  unfinished one is a thumb's judgement.

## The rider, second pass — an athlete, a haircut and a sewn suit

Seb asked for the surfer to look more like a person: athletic proportions,
curly hair, a wetsuit and a board that read as made of something. Nothing about
how he moves changed — same seventeen bones, same names, same pose list to the
point, same solver — and everything about what he is made of did. Both are in
`tools/surfer.py`, and the board's half is in `Ship.tsx`.

### The body

The first body was right in its parts and soft in all of them: every limb a
tube of one radius, a chest as deep as it was wide, and nothing between one
muscle and the next but blend. What reads as *athletic* is not bigger muscles
but the ratios between them and the grooves that separate them, so the second
pass thins every joint and widens the top of the frame:

| | was | now |
|---|---|---|
| wrist / elbow / shoulder radius | 3.8 / 5.0 / 7.2 cm | 3.1 / 4.9 / 6.6 cm |
| ankle / knee / hip radius | 5.2 / 7.6 / 11.2 cm | 4.4 / 6.4 / 9.8 cm |
| chest half-width × depth | 18.5 × 11.8 cm | 18.0 × 10.8, plus a 19.8 cm shelf under the clavicles |
| waist half-width | 11.8 cm | 10.0 cm, carved deeper at the flanks |
| head radius | 9.8 cm | 9.4 cm, on a skull that is longer than it is wide |

And it carves: the sternum, the fold under each pec, a spinal groove from the
neck to the pelvis with a shoulder blade either side of it, the line where the
deltoid tucks into the arm, and the temples. The calf is two heads and the quad
is three, the forearm is a club that is widest a third of the way down, and the
jaw has corners. All of it is negative elements and short spindles on the same
metaball field, at the same resolution, and none of it moved a bone.

### The hair

Thirty arcs were a felt cap. It is eighty-four **helices** now on a scalp cap of
their own — each curl a short corkscrew around an axis that tips away from the
scalp the way weight takes it — long on the crown, cropped at the sides and
nape, stopping above the ears and at the hairline `head_colour` paints, which
was extended down the back of the skull because from astern the first pass had
a bald band between the curls and the collar. Because the cap makes the hair one
shell, it goes through Quadriflow like the body instead of a decimate, and the
triangles land on the scallops between curls, which is where the silhouette is.

### The suit

A wetsuit is panels of neoprene sewn together, and what says so is the
stitching. These are all **regions in `region()`** — the same function the
ribbons come from, so `crisp()` cuts the mesh along every one of them and the
boundary is a real edge:

- **Flatlock seams**, 8 mm and a grey a shade up from the rubber: down the
  outside and inside of each sleeve and each leg (`on_seam` — one plane through
  the limb's axis, which is where a sleeve's two seams actually are), down both
  flanks, and once round the trunk under the pecs. Seams stop short of the
  joints and stay off the ribbons, which have their own edge.
- **The ribbons are inked**: a 6 mm band of the suit's own black either side of
  each neon panel, which is what turns two neons butted together into two sewn
  panels.
- **Knee pads**: a disc of darker, textured neoprene on the front of each knee
  with its own seam round it.
- **Cuffs and collar**: the hem at each wrist and ankle, and a collar that is a
  *height* on the neck — two centimetres above the shoulders — rather than the
  sphere the first pass used, which put it on the collarbones.
- **A back zip** from the collar to the small of the back, painted, with a
  stitched flap either side, and a slider and pull tab as geometry, found the way
  the eyes are — a ray out of the chest through the back — because the back
  under the collar is traps blended into a chest blob and its depth is not a
  number anyone can write down.

`crisp()` had to change to hold this. An 8 mm seam on a 12 mm edge can start and
end inside the edge with both ends the same colour, and the old end-to-end test
never saw it — the seams came out dashed. It walks each edge in sixteen samples
now, and from the second round on it **triangulates any face that still has two
colours at its corners** before cutting again: `connect_verts` declines a quad
the band enters and leaves through the same edge, and a triangle has no such
case. Five rounds instead of two; the ribbons' edges, which were always a little
stepped, came out clean for the first time as a side effect.

### The board, and what it is made of

- **Glassed resin**: the hull and the stripe are `MeshPhysicalNodeMaterial` with
  a clearcoat, the canopy's material without its transmission.
- **A pinline** along the rail, where the deck lamination overlaps the bottom's.
- **Wax** on the deck forward of the pad: the colour lifts toward chalk, the
  roughness goes up and the clearcoat goes out under a wax mask, combed in a
  crosshatch of two sines crossed at 45 degrees — a wax comb's mark, not noise.
- **A timber stringer** the width of a finger down the middle of the magenta
  inlay.
- **A pad that is diced foam**: grooves both ways at 15 mm, matte, with a kick
  at the tail end raised 22 mm out of the deck grid.
- **Three fins** — a thruster — as extruded foils with a fin's proportions, canted
  and toed in a few degrees, in smoked fibreglass. The first cut of these was
  a stick and the headless walk is what showed it.
- **A leash** from a plug at the tail to a lime cuff round the back shin. Both
  ends are constants because the ankle is fixed to the deck, so the curve is
  built once, with its slack lying on the deck. It is hidden while the board is
  carried.

And the neoprene itself, at runtime: a toon material has no specular, and a
wetsuit's whole look is specular. `RIDER.emissiveNode` gains a **Blinn
half-vector glint** at a high exponent, masked by COLOR_0's brightness the way
the neon is masked by its chroma — everything darker than a sixth is rubber or
hair and takes it, everything lighter is skin, teeth or neon and does not.

### Cost

- **Triangles: 17.2k → 32.5k**, and `TRIS_MAX` is 38k to absorb Quadriflow's
  variance (it returns 8.1k–10.2k quads for the same 10k target run to run). That
  is over CLAUDE.md's 25k *landmark* budget on purpose — Seb raised it for the
  rider, the one model in the world that is looked at rather than walked past —
  and it is still one draw call, drawn twice for the outline.
- **`surfer.glb`: 326 kB gz → 547 kB gz.** It would have been 630: the new
  `squeeze()` rewrites `WEIGHTS_0` and `COLOR_0` as normalised unsigned bytes
  after export, which glTF allows without an extension and Blender will not do.
  Positions and normals stay float; they are 60% of what is left, and the lever
  on them is meshopt — a decoder, a dependency, **Seb's call, not taken**.
- **Canvas chunk 465.1 kB gz**, budget 600. Lint: the same 14 pre-existing
  warnings, none new.
- **Runtime: nothing measurable in the loop** — one more `visible` write a frame
  for the leash, four more materials at rest.

### Verified, on a throwaway install in Claude's container

- `npx tsc -b`, `npm run check` (all five), `oxlint` with no new warnings,
  `react-router build` clean.
- **The rig still solves back to its own rest pose** and **both soles stay on
  the deck**: the dev asserts in `rigOf` are silent through a headless WebGL2
  walk at rest, through a held turn and through a straight run, with a clean
  console — no missing bone, no missing COLOR_0, no scale on a joint.
- **The quantised file loads** — the byte-normalised weights and colours come
  through `GLTFLoader` as the same skin and the same bands.
- **`--flex` holds**: every joint bent past anything the runtime asks, no shear
  at the shoulder, no collapse at the waist, hair and face and zip pull riding
  the head and the back. `Claude outputs/surfer-v2-flex.png`.
- **In the world, from the camera's real distance**, the curls, the suit's
  construction, the zip and the fins all read.
  `Claude outputs/surfer-v2-in-world.png`; the model on its own in
  `surfer-v2-{astern,front,quarter,face}.png` and before/after in
  `surfer-v2-before-after.png`.

### Not verified

- **WebGPU.** The container's Chromium loses the WebGPU device ("a valid
  external Instance reference no longer exists") before it draws a frame — on
  this change *and on HEAD without it*, which is how it was told apart from
  the work. The `clearcoatNode`, the `smoothstep`/`fract`/`step` TSL and the
  `unorm8x4` vertex formats for the two quantised attributes are all standard,
  but the first WebGPU frame with them is Seb's.
- **Frame rate** at 32.5k triangles drawn twice, on the 2022 laptop. It should
  not be measurable; it has not been measured.

### Needs Seb

- **The look under the golden hour**, from astern, on real hardware — in
  particular whether the neoprene glint reads as wet rubber or as noise, and
  whether the seams survive the toon quantisation at all. The glint's strength
  is the `0.5` on the last line of `RIDER.emissiveNode`; the seams' colour is
  `SEAM` in `tools/surfer.py`.
- **The file size.** 547 kB gz for the one model that moves, against 300 for a
  landmark. Meshopt would roughly third it and costs a 20 kB decoder.
- **The wax.** It is the deck's most visible material change and the camera
  sees the deck at a grazing angle from astern; it may only ever show when he
  jumps.


## The panel opens — the case study is the same box, grown

"Read the case study" used to be a navigation and looks like a movement now. It
is the same navigation: `?read` still turns the world off, the document is still
the prerendered one, and a browser with no View Transitions still gets exactly
what it always got. What changed is that `<main>` is the glass panel down the
left with the world showing and the document itself without it — the **same
element on both sides of the navigation** — so one `view-transition-name: study`
on it is the whole animation. The browser snapshots that element before and
after and morphs the box between them; React Router's `viewTransition` on the
three links that cross the boundary is what asks for it. No FLIP, no measuring,
no library, and nothing in the bundle: 60 lines of CSS and a prop.

### What the snapshots had to be told

By default each snapshot is drawn at its own aspect ratio, and the two states
here are a four-line card and a metre of prose. Scaling an image that tall into
a box that short is what makes an expanding card look like a rubber sheet — so
both are given `block-size: 100%` and `object-fit: cover`, cropped from the top,
which is the part the two states have in common: the same line of metadata, the
same title, the same summary, in that order and at nearly the same measure. The
panel's copy leaves over 150ms and the prose arrives over 300 after a 120ms
delay, so the middle of the animation is one box travelling rather than two
documents lying on top of each other. 420ms and one easing for the box, for the
ocean going out behind it, and for the whole thing run backwards on the way out.

Invariant 6 needed its own rule. The blanket `prefers-reduced-motion` rule at the
foot of `index.css` is written against `*`, and the view transition's
pseudo-elements are not in the tree for `*` to match — so they are named and
given `animation: none`, which is the swap the site made before there was an
animation on it. `none` rather than a duration, because one of the four has a
delay and a transition ends only when its animations do.

### The way back is two controls, and they exist for one state

The expanded view gets an arrow in the top left and a cross in the top right,
and both do the same thing: back to the panel, with the same transition running
the other way. They are rendered by the locale layout, not by the route, because
they are chrome — which also keeps them out of the snapshot that is being
stretched, and puts them after the skip link in the tab order. Walked with a
keyboard the reading view is now **skip → back → close → menu → the prose**.

They are not shown on every `?read`. `useWorld().reading` is set from a flag in
the *history entry* that the panel's own link writes, so a case study reached
from the flat index — whose links carry `?read` too — or from a URL somebody
sent is a page with nothing to close and no panel to shrink back into. History
state survives a reload, the back button and a restored tab, which is exactly as
long as the claim stays true. Both controls navigate with `replace`: `reading`
means the world is one entry back, and going back to it should not leave a third
entry behind.

The top right had one thing in it and has two now, so `.menu`'s `position:
fixed` moved out to a `.topbar` row and `align-items: stretch` is what makes the
cross and the menu square the same height — a number for how wide or tall that
square is would have been a number to keep in step with the locale code inside
it.

### Off-site links open in a new tab

`Visit the site` and `View the source` are `target="_blank"` now. In the panel
that is the point: following one in the same tab tears down the world, the
ship's position and the scene, to show somebody else's page. They are the same
fragment on the flat case study, so the flat one changed with it — **that half
is a choice, not a consequence**, and it is one line to undo if a new tab from a
reading page reads as presumptuous. `rel="noreferrer"` was already there and
implies `noopener`, which is what makes handing a tab over safe.

### The cost, and the one trade

- **First-route JS: unchanged to the byte on the animation** — it is CSS and a
  prop. The two controls and the `reading` derivation add 0.4 kB gz across
  `locale`, `WorldGate` and `i18n`; the stylesheet grows 1.1 kB raw.
- **The trade: the navigation now waits for a frame.** A view transition
  captures at the next rendering opportunity, so "Read the case study" opens one
  frame later than it used to. At 60fps that is 16ms. It is worth writing down
  because the click happens with a WebGL scene on the screen — the one moment
  the site is not cheap — and because the container proved the pathological end
  of it: swiftshader renders this world at about **2fps**, and there the browser
  gave up on the capture and fell back to a plain navigation after its own
  timeout. Chromium's fallback is the navigation, never a stuck page.

### Verified, on a throwaway install in Claude's container

- `npx tsc -b` and `npm run check` (all five) on the working tree;
  `react-router build` clean, all 21 routes prerendered.
- **The transition runs and the right rules attach to it.** Driven in Chromium,
  the transition's `ready` resolves listing exactly eight animations —
  `::view-transition-group(root)` and `(study)` at 420ms, the root's fade pair,
  and `panel-out` / `panel-in` on `::view-transition-old(study)` and
  `::view-transition-new(study)` — and then `finished`.
- **The `.world` class comes off before the new snapshot is taken.** This was
  the one real risk: the panel's geometry is a class on `<html>` written by an
  effect, and a snapshot taken before that effect runs would morph the panel
  into the panel. React Router resolves its update promise from a `useEffect`
  that is an *ancestor* of `WorldGate`'s, so the class is already off — and the
  end state after a driven transition is `<html>` with no class, `article.prose`
  rendered, and the canvas hidden.
- **The controls are only there when the panel opened it**: from the panel,
  `.leave` × 2 with `Back to the world` and `Close the case study`; from
  `/en/work`'s own link to the same URL, zero.
- **The cross closes it**: back to `/en/work/polarsense`, `<html class="world">`,
  the panel showing, no controls.
- **The row lines up**: arrow, cross and menu square all 32 × 32 at y 13.6 — the
  1px the `<summary>` was short is what `height: 100%` on it fixed.
- **Keyboard**: skip → back → close → menu → the prose, and the focus ring is the
  site's gold on both new controls.
- **`prefers-reduced-motion: reduce`**: the case study still arrives, with zero
  animations left on the document.
- Phone (390 × 780) and desktop (1280 × 800) both clear the controls with the
  prose's own top padding. `Claude outputs/` has the frames.

### Not verified

- **What it looks like in flight.** The container renders this world at about
  two frames a second, so a 420ms animation cannot be photographed here — the
  browser's own timeout fires before a mid-flight frame exists. The crop, the
  easing and the two fade windows are arithmetic and a guess about taste until
  Seb watches one.
- **Firefox and Safari.** Both ship View Transitions; neither was run. The
  failure mode if one of them disagrees is a plain navigation, which is what the
  site did last week.

### Needs Seb

- **Watch it once.** In particular whether the box should travel faster than
  420ms, and whether cropping from the top is right at a window height where the
  panel is nearly as tall as the page.
- **The tap targets.** Both controls are 32px, which is the menu square's size
  and under the 44px a thumb wants. Raising them raises the menu with them,
  which is why it was not done quietly.
- **Two unreviewed strings per locale** — `closeStudy` and `backToWorld` in
  `fr` and `nl`. That makes ten unreviewed FR/NL UI strings, not eight.
- **The flat case study's off-site links** now open in a new tab too. Say if
  only the panel's should.


## The rider, third pass — a generated man, a generated board, and a rig laid over both

Seb brought two AI-generated models in (Tripo): a man in an A-pose with a
painted face and a 4096² basecolour, and a shortboard with two pads and a
graphic, and asked for them to be the playable surfer. So the third rider is
the first one that was not sculpted in `tools/surfer.py`, and the script is a
different thing now: it rigs, poses, slims and exports somebody else's mesh.
The sources are `tools/surfer-tripo.glb` and `tools/surfboard-tripo.glb`
beside it, as CLAUDE.md asks; the metaball rider and the procedural board are
in git.

Four decisions were Seb's, asked before anything was built: the board is a
file too (not only the man); he is **unlit** — texture and ink outline,
no toon, no rim; fidelity over the ~600 kB guideline; and the originals move
to `tools/` with `surfer.py` rewritten rather than a second script beside it.

### The joints, then the rig, then the pose, then the rest pose

A generated mesh arrives with no skeleton. `joints()` finds the seventeen
joints on it: the *heights* are anthropometry — a hip at 0.51 of stature, a
knee at 0.285, a shoulder at 0.815, an elbow at 0.60 — and only the across
and fore-aft of each is read off the mesh, as the centre of the limb's own
cross-section at that height, the arm told from the body by the largest gap
in |x| across the slab. The first cut tried to find the heights on the mesh
too (crotch, armpit, narrowest ring) and put the hip in the thigh and the
shoulder in the armpit; the fractions are the same on every adult and the
mesh has no opinion on them, so they are constants. Checked by drawing them
on him.

The rig is the same seventeen bones by name and parent, laid on the A-pose.
**Bone heat worked** — 0 of 45.5k vertices unweighted — which is the A-pose's
whole gift: the arms hang clear of the thighs, so the solver that could not
separate a forearm from a leg on the crouched second rider has nothing to
confuse. `diffuse` is still there as the fallback and was not needed.

Then the second rider's stance, to the number, on the new man: the torso,
head and arms are *aimed* along the old pose list's own bone directions with
the new bone lengths (`aim()` builds a frame for each bone from its direction
and a "front" — the elbow's tip, the kneecap — in the A-pose and in the
target, and maps one to the other, so the twist of every limb is decided
rather than left to the shortest rotation), and the legs are solved by the
runtime's own two-bone closed form to the two ankles. Then `bake()`: the
armature modifier is applied to the mesh, the pose is applied as the rest
pose, and a fresh modifier ties them back together. **What ships is a
crouching man whose skeleton has never known anything else**, which is the
runtime contract, and `Ship.tsx` did not change a line of how he moves.

The legs are longer — 0.383 thigh, 0.411 shin, 0.79 of reach against the old
0.68 — so with the same hips and the same ankles the knees are further out
(front knee at x 0.29, back at −0.38) and the reach fractions are the old
ones exactly: 0.77 front, 0.63 back.

### What moved: the stance is aft, on the pads

The generator drew a board with a kick pad at the tail (z −0.95…−0.65 on the
shipped board) and a second pad amidships (−0.20…+0.10), 0.73 apart, and the
reviewed stance is 0.68 wide. `STANCE = −0.50` slides the whole man aft so
that his back foot is on the kick pad and his front foot on the other, which
is where a surfer's feet are. It is the one change to the reviewed pose, and
it shows from astern: he is half a metre nearer the camera than he was, and
the board's nose is what is ahead of him now rather than most of the board.
`CARRY_POS.z` moved with him (0.02 → −0.48) so the carried board's centre
still comes to his hip; the leash was re-laid from the plug over the pad's
kick to the cuff, which is a short run now.

### The board

`fit_board()` turns it nose-forward (the generator laid it along x), scales it
to **2.0 long** (the procedural one was 2.3 and read long against a 1.7 m
man; this is a shortboard), and puts the *hull's* keel on the waterline —
measured amidships, because the lowest point of the whole thing is a fin.
Beam 0.63, deck at 0.10 under the front foot and 0.11 under the back, fins to
−0.16. Decimated 94.6k → 10k triangles by collapse, UVs kept; 1024² texture.
The wax comb, stringer, pinline, diced pad and foil fins that `Ship.tsx`
built are gone with the geometry they dressed. The leash, the cuff and the
wake stay: they run between the two files.

`FOOT_DROP` is 0.09, re-measured: the lowest thing on him is 0.097 in board
space now (a thinner deck), against the second rider's 0.11.

### Lit, after a pass unlit

The first cut of this pass drew both files with `MeshBasicNodeMaterial` — the
texture and nothing else, on the reasoning that a generator's basecolour has
its shading painted in and lighting it would light a drawing twice. Seb's
first look said what the reasoning missed: a black wetsuit with no light on it
does not sit in a world that has one. So `lit()` — `MeshStandardNodeMaterial`
with the texture, roughness 0.55 because neoprene is wet, under the same sun
and fill as every hull — for the rider and the board, and the inverted-hull
`OUTLINE` round each. The toon quantisation, sunward fresnel, neon chroma mask
and neoprene glint of the second rider are still gone with COLOR_0.

### Seb's first look, and the three other things it found

- **He walked on bent knees, twice.** `STAND` was sized for 0.68 m legs and
  these are 0.79, so the first answer was 0.12 → 0.24, the most the reach
  sweep in `rigOf` allowed with the old strides, and Seb saw the same crouch.
  Two things were wrong, and the height was the smaller one. **The trunk:**
  the rest pose is a surf crouch with the pelvis-to-neck line pitched 22°
  forward, and `ride()` scaled the sea out on foot and scaled the walk in,
  but nothing ever took that lean out — he walked bent over a board he was
  carrying under his arm. `rigOf` reads the pitch off the file (`lean`) and
  `ride()` subtracts it through the hips on foot, with the neck and head
  putting the gaze back on the horizon. **The height:** the sweep runs the
  stance foot `TERRAIN_DOWN` under the hip plane and the hips `BOB` over it
  at mid-stance, so the ceiling is `0.44 + STAND + BOB ≤ 0.985 × 0.794`, and
  the ends of the stance cost `sqrt(h² + STRIDE²)` on top. So **`STAND`
  0.28, both bobs 0.05 (from 6.5 and 8), both strides 0.33 (from 0.39 and
  0.41), the assert at 98.5% (from 97%)** — worst reach 97.1% in both gaits.
  A taller man takes the same ground in shorter, quicker steps; the rate is
  derived, so it went up on its own: 0.72 a step walking and 1.38 running,
  from 0.85 and 1.71. Seen this time, not inferred: the throwaway copy was
  given a `?spawn=` on the isle's beach and photographed walking.
  `Claude outputs/surfer-v3-walk.png`.
- **The back knee pointed out and back.** `KNEE_B` only sets the *direction*
  the back leg bends in now, and the second rider's — level with its own
  ankle, straight out over the rail — sent a longer leg out and aft.
  `KNEE_B` is `(-0.25, 0.30, -0.10)`: the knee drives forward and out toward
  the front knee, which is where a surfer's back knee goes. It lands at
  z −0.49 against an ankle at −0.78, 29 cm forward of it, where it was 10.
- **The seat split.** Bone heat gives the back of the pelvis to whichever
  thigh is nearer, which is right for a thigh and wrong for a buttock: spread
  the legs into a surf stance and the two cheeks went with the two femurs.
  `seat()` hands thigh weight to `hips` over the band from where the legs
  part up to a little above the hip joint, on the back half of the body, on a
  smooth ramp — 3,326 vertices — so the seat rides the pelvis as one piece
  and the fold where a leg meets it is where a leg actually meets it.

### The stance, off a photograph — and what standing up out of it took

Seb sent a picture: a regular-footer deep in a barrel, and what it says that
neither of the first two crouches did is that **a surfer stands across his
board**. The third stance in `tools/surfer.py` is that picture: the trunk
faces the toe-side rail and the wave (`TORSO_F` toward −x — his left is
up × facing, so a man with his left foot forward faces −x); the head is
turned down the line (`GAZE`); the front foot is turned 45° to the toe side
and the front knee bends over it, not out over the rail; the back foot is
near square to the stringer and its knee drives forward and in; the seat is
at knee height (`PELVIS` y 0.47, knees at 0.45 and 0.28); the chest is over
the front thigh; the leading arm reaches down the line and the trailing one
hangs aft over the tail. Reach fractions 0.58 front, 0.42 back — a deep
crouch, as the picture is.

Everything that had been standing him up on the sand assumed the crouch was
a forward-facing one, and none of it survived:

- **The trunk.** The un-lean was a pitch. The stance is a yaw, a fold and a
  lean at once, so it is one quaternion now: every bone the script exports
  has its local Y along the bone and its local Z the way it faces (the hips'
  Z is the trunk's facing, the head's Z is the gaze — checked on the file),
  so "upright, facing the way he walks" is the identity for the hips, and
  `stand` in `rigOf` is the hips' rest orientation inverted. `ride()` bends
  the hips from `based(rest, slerp(I, stand, onFoot))` — the water's terms
  bend the crouch, the walk's terms bend the man standing in it.
- **The head.** With the trunk stood up the head is still turned 40° down
  the line, which on the sand is a man walking with his head over his
  shoulder. `gaze` is half the way back, laid on the neck and again on the
  head. Its two factors are in the order `based` needs — the rotation is
  applied to the rest *and then carried by the parent's motion* — which the
  first cut had backwards.
- **The arms.** A surfer's arms stood up and turned to face forward are a
  man in a T. `hangUp` and `hangFore` per arm take the upper arm to straight
  down and the forearm straight below it, in the frame the trunk will be
  in, and the walk swings and folds them from hanging as it always did. The
  0.30 bias that used to bring the leading hand back from 0.40 forward went
  with the pose it was measured against.
- **The feet.** `reach` kept each foot's board-space rest orientation, which
  is now yawed 45° and 70°. `walk` per leg is that orientation with the yaw
  taken out — same sole, same pitch, pointed where he is going — and the
  solver is handed the slerp.
- **`STAND` 0.40** (from 0.28): the seat dropped 12–14 cm at rest and the
  sweep is run against absolute heights, so the same 96.9% worst reach.

Photographed on the isle, as before: upright, arms at his sides, board under
the trailing arm. `Claude outputs/surfer-v3-walk.png`.

### Seb's third look: the seat, the step, and the board under his arm

- **The seat stuck out, riding and walking.** Riding, it was the pelvis:
  `WAIST − PELVIS` was pitched 32° with the trunk, and a pelvis pitched with
  the trunk is a seat out over the heel rail. The fold is at the waist now —
  the pelvis 12° off vertical, the chest still over the front thigh
  (`WAIST`, `CHEST` in `tools/surfer.py`). Walking, it was `stand`: it stood
  the *hips bone* up to the identity, and a pelvis at the identity under a
  chest that leans is a man walking stooped with his seat behind him. `stand`
  is built from the trunk line now — pelvis to the base of the neck vertical,
  the hips' Z forward — so the pelvis tucks under a vertical trunk. `gaze`
  and the arms' `hang*` are solved against the same `stand`.
- **The steps were too short, and the run's should be longer than the
  walk's.** `WALK_STRIDE` 0.33 → 0.40 (0.87 a step, what the second rider
  had) and `RUN_STRIDE` 0.33 → 0.48 (2.0 a step, longer than he ever had),
  bobs back to 6 and 8. The stride, the stand and the bob are one budget
  under the reach sweep, and the run's extra is paid by **`RUN_SINK`**: a
  runner carries his hips 4 cm lower than a walker, which is what runners
  do. `STAND` 0.37; the sweep is 97.1% walking and 97.7% running, and
  `rigOf` now sweeps the run at `STAND − RUN_SINK`.
- **The carried board floated beside him.** It was parked at a fixed point
  in the *craft's* frame while the man bobbed, swayed and turned his pelvis
  with every stride next to it. `CARRY_POS` is in the **hips bone's frame**
  now — `-0.25` his right side, `0.13` above the hip joints so the top rail
  of a 0.63 board is under his armpit — and `Rider` reads the pelvis after
  `ride()` has moved it and writes the board's transform into `CARRY`, which
  `Surfer` applies to the group it owns, the way `RIDE` already crosses
  between the two. The board goes up over the stance leg and round with the
  stride, which is what a thing under an arm does. `LIFT_ARC` and the leash
  rule are unchanged.

### Seb's fourth look: room for the board, and a man standing still

- **The trailing arm hung through the board.** `hangUp` and `hangFore` are
  built from *frames* now, not directions — the upper arm to straight down
  with the elbow's tip sent straight back, the forearm below it the same —
  which is the twist the A-pose was weighted in, so the palm faces his thigh
  and, once the arm is out over the board, the board. On foot the trailing
  arm is then abducted 0.38 rad (`CARRY_POS` puts the board's outer face
  0.30 out; the arm hangs outside that) and its elbow bent 0.35 rather than
  0.18, which is what lifts the hand. The leading arm hangs where `hangUp`
  leaves it, at his side (`-0.04`, from `-0.30` — that number was measured
  against a rest pose that no longer exists).
- **Standing, the knees were bent.** A man who has stopped is not a man
  walking at zero, and the walk's numbers are a budget for striding: hips
  low enough that the leg reaches the ends of the stance and the top of the
  vault. Stopped, the stride is already nothing (`RIDE.stride` goes to 0.06
  with the pace), so the same reach buys height: **`STILL` 0.10** of hips
  and **`SPREAD` 0.05** of foot width come in as `RIDE.speed / WALK_SPEED`
  goes to zero, and the bob goes out by the same measure. 0.30 + 0.37 + 0.10
  is 97% of the leg on the flat — a knee a shade off straight — with no
  vault on top of it to overrun. Photographed standing on the isle's beach:
  `Claude outputs/surfer-v3-walk.png`.

### Seb's fifth look: the foot rolls, the arc lands, the keys keep working

- **Still too much knee, walking and more so running.** The reach budget
  had been spent to its limit twice, so the answer was new reach, and it is
  the foot: a sole held flat through the stance means the leg can never be
  longer than hip-to-ankle, and at the ends of a 0.40 stride that line is 31°
  off vertical. A real step lands heel first with the toes up and leaves
  toes last with the heel high, and the ankle rides up by the foot's lever
  at both ends. **`HEEL_ON` 0.04, `HEEL_OFF` 0.08, `HEEL_PITCH` 0.45**: the
  ankle target rises `t²` through the stance (`t` −1 at the strike, +1 at
  toe-off), the swing carries the toe-off heel out and the strike heel in so
  the height is continuous round the cycle, and the foot pitches with it —
  toes down leaving, up landing — about board x, on top of `walk`. With
  that, **`STAND` 0.43** (from 0.37), `WALK_BOB` 0.05, `RUN_BOB` 0.08,
  `STILL` 0.05: 97.0% worst at a walk with the knee 98% straight at
  mid-stance on the flat, 96.8% at a run with `RUN_SINK` 0.04. The sweep in
  `rigOf` runs *both* gaits now, with the heel in it, and no longer charges
  `TERRAIN_DOWN` — a 2 cm downhill step at the top of the vault is a straight
  leg with the sole 6 mm short of the sand, the float on a descent the
  `TERRAIN_DOWN` note already accepts, and insuring against it cost 2.5% of
  the leg on every flat step. `Claude outputs/surfer-v3-walk.png`.
- **And slightly straighter again**, at Seb's sixth look: `STAND` 0.45,
  `WALK_BOB` 0.04, `RUN_BOB` 0.07, `HEEL_ON` 0.05, `HEEL_OFF` 0.10,
  `STILL` 0.03. Both gaits sweep to 98.3% — 0.2% under the assert — with the
  walking knee 12° off straight at mid-stance and the running knee 22°. This
  is where the margin for the pelvis's sway runs out; past it the foot slides
  at the ends of the stride.
- **The board clipped the shoulder, and the arm did not hold it.** Seventh
  look. `CARRY_POS` y 0.13 → 0.05 — the top rail a hand under the armpit
  rather than in the deltoid — and the trailing forearm folds 0.60 on foot
  (from 0.35), with the upper arm out 0.34 (from 0.38), so the elbow sits on
  the board's outer face and the hand comes round the rail in front.
- **Still clipping, eighth look — and two real bugs under it.** The board
  hung off the *pelvis*, which turns with the stride, while the arm hangs off
  the *chest*, which turns against it: a hand's width of relative motion
  every step. The board hangs off the **chest** now, from the trailing
  shoulder (`carryAt`, `carryRot` in `rigOf`; `CARRY_POS` is the centre from
  that shoulder, stood up: 0.064 out, 0.54 down). And `bend()`'s axes are
  board axes *in the parent's rest frame*, carried by whatever the parent has
  done since — which was a few degrees until `stand` started un-yawing the
  trunk by 66° on foot, after which "about z" below the hips was mostly
  "about x": the abduction was a forward swing and the arm swing was partly
  sideways. `bend` takes the trunk's motion (`carried`) now and turns its
  axes back first, for every joint below the hips. Then the wrap: the
  trailing arm's elbow hinge is set to point *outboard* in `hangUp` (the
  leading arm's still points back), the upper arm is abducted 0.62 so it
  passes the rail's outer corner with 2 cm to spare, and the forearm folds
  0.82 in and down the outer face to a hand 8 cm outside it just below the
  middle — measured on the standing rig, not eyeballed, because every side
  camera on the isle ends up in a palm. The leading arm's swing is halved
  (0.25 + 0.30·gait from 0.50 + 0.40·gait): it read as marching.
- **Crossing the coast in the air pulled him down.** `altitude()` lerps the
  craft from the water's altitude to the sand over the first fifth of the
  ashore ramp, which is right for walking back into the sea and wrong when
  the "water" altitude is a hull mid-jump: a man yanked out of the sky. Now:
  **airborne, the sand is a floor under the arc and nothing else** —
  `altitude(…, airborne)` returns `max(sand, water)` — and the arc ends on
  the sand the way a hop's does, into the bounce spring and `RIDE.slam`,
  once (`overSand` remembers he was above it). And the pickup fits inside
  the fall: `ashore()` takes a `within`, and over the sand in the air it is
  the time the arc has left, out of last frame's hull height and velocity,
  so `beached` reaches 1 as he touches down and he lands on foot with the
  board under his arm. `RIDE.air` counts that flight too (`aloft`), so he
  reads as airborne until he lands rather than as walking at a height.
- **The keys stopped after a click on a link or the mini-map.** `useInput`
  ignored any keydown whose target was an interactive element, and a click
  leaves the focus there. Split in two: a field (`input`, `select`,
  `textarea`, `contenteditable`) owns every key; a link owns Enter, a button
  or `summary` owns Enter and Space, and every other key goes on flying the
  ship with the focus wherever the last click left it.

### Seb's ninth look: the arm on the board

- **The arm hung five centimetres off the board, bent 47°, palm aft.** The
  eighth look's wrap was measured to *clear* the board, and it did — by a
  hand's width all the way down, with the elbow 14 cm off the underside and
  the forearm folding back in to a hand that hovered beside the face. Seb
  asked for the arm against the board, less elbow, and the palm on it.
- **What the board's thickness dictates.** The file's board is **0.095
  thick** at the middle (the deck is "thinner" than the generator's, not
  thin), its origin is on the *underside*, and the top rail sits a hand
  under the armpit with the deck on his ribs. So the shoulder joint is
  2.5 cm *inboard* of the underside's plane and a straight arm cannot lie
  on it: the upper arm has to go out over the rail and the forearm come
  back in, and the bend between them is the thickness. A straight arm was
  tried — the board rolled to lie along it — and it takes 35° of roll, a
  board hanging off the forearm rather than under the arm.
- **The hold, three numbers and a solve.** `CARRY_POS` is (−0.13, −0.535):
  the board 6.5 cm further out, the top rail where it was; **`CARRY_LEAN`
  0.17** rolls the bottom rail 10° out from under his hip, which is what a
  board pinned in an armpit does. **`HOLD_OUT` 0.49** abducts the upper arm
  28° — the elbow 7.5 cm off the underside, its own radius — and
  **`HOLD_FOLD` 0.40** bends it 23°, the wrist coming in to 5.5 cm, the
  forearm pressing. The trailing arm's elbow tip now points down the
  board's *tail* swung **`HOLD_SWING`** 42° toward outboard, so one fold
  both comes in onto the face and runs along it toward the nose; it was
  outboard, which folds across the face, and straight back would run a
  forearm into a face that the yaw swings in to meet it. The palm is a new
  `hold()`: the underside's normal is read off the chest each frame, the
  hand is set to run on down the forearm's line bent **`HOLD_FLEX`** 0.45
  toward the board with its palm square to the normal, and the 27° of
  pronation that takes is split — **`HOLD_TWIST`** 0.5 — between the
  forearm bone and the wrist, 13° each, which neither joint shows. A
  runner's fold bonus (`0.15 * gait`) went: his free elbow bends, his
  carrying one is holding a board.
- **The carrying arm's swing runs along the face.** It swung fore and aft
  with the stride, and against a board yawed a quarter radian that put the
  hand 2 cm into the face at one end of a running stride and 3 cm off at
  the other. It swings about the board's normal now (`HOLD_ALONG`: a z bend
  of tan 0.44 per unit of x), and the clearance is the same number at every
  phase of both gaits.
- **Measured, not eyeballed.** The rig was stood up in a harness page in the
  container — the real `Ship.tsx`, the real two files — and every arm vertex
  was tested against a heightfield rasterised from the board's own
  triangles (its vertices alone are too sparse on the flat underside; the
  first version of the check measured the elbow against nothing). Standing,
  walking and running at both ends of the stride: the upper arm 0–0.5 cm
  *into* the rail (skin against a rounded edge), the forearm within 0.4 cm
  either side of the surface, the closest point of the hand 1 cm off it,
  and the palm within 30° of the normal — the flex tips the fingers onto
  the board and leaves the heel of the hand up, because the wrist behind
  it is 4 cm thick. Before and after from five angles: `Claude
  outputs/surfer-v3-hold.png`.
- **Still there, and older than this pass:** the top rail sits about 3 cm
  into the soft skin behind the armpit — bone-heat weights give that strip
  to the spine — and was 2.6 cm before. From astern it reads as a board
  tucked under an arm. Moving the board out costs the arm what it just
  gained; the honest fix is a rail-shaped dent in the skin, which is a
  model change.

### Cost

- **Triangles: 32.5k → 91k** on the rider, every one of the generator's,
  drawn twice for the outline. The board is 10k, from 95k.
- **`surfer.glb`: 547 kB gz → 964 kB (809 kB gz)**, of which 265 kB is the
  2048² JPEG — the basecolour is flat colour and compresses to almost nothing
  — and the rest is 60.8k vertices of position, normal, UV, joints and
  weights. Blender wrote 3.98 MB of float32; **meshopt** (`gltfpack`, pinned
  through `npx` at the end of the script, the lever the second pass named
  and did not pull) is what made it 0.96. `-vpf -vtf`: float positions and
  UVs, because integer positions put a dequantising scale on the mesh node —
  in whose units the outline's centimetre is nothing — and quantised UVs come
  with a texture transform; both cost ~1%. The decoder was already in the
  bundle: drei's `useGLTF` sets `MeshoptDecoder` on every loader.
- **`surfboard.glb`: 178 kB**, new. The procedural board was ~0 bytes of file
  and a few hundred bytes of code.
- **Canvas chunk 465.1 → 464.3 kB gz**: five node materials and their TSL
  left. Lint: the same 14 pre-existing warnings, none new.
- **`tools/surfer.blend`: 3.4 → 8.8 MB**, compressed on save; it carries both
  meshes and both textures.

### Verified, on a throwaway install in Claude's container

- `npx tsc -b`, `npm run check` (all five), `oxlint` with no new warnings,
  `react-router build` clean.
- **The world, headless WebGL2**, surfer chosen, calm sea: at rest, through a
  straight run, through a held turn and off a jump, **with a clean console** —
  the rig solves back to its rest pose, no missing bone, no scale on a joint,
  the reach sweep passes (longer legs make it looser, not tighter), both
  meshopt files load. `Claude outputs/surfer-v3-in-world.png`.
- **`--flex` holds**: every joint bent past anything the runtime asks — no
  shear at the shoulder, no collapse at the waist, the head's hair and face
  riding the head. `Claude outputs/surfer-v3-flex-*.png`.
- **The stance from astern**, and on the board's own pads, with the leash and
  cuff where the ankle is: `Claude outputs/surfer-v3-{astern,front,quarter,face}.png`.
- **The hold, ninth look:** `npx tsc -b`, `npm run check` (all five) on
  Seb's copy; `react-router typegen`, `tsc -b` and `oxlint` (clean) on a
  throwaway install. The carry measured on the standing rig against the
  board's mesh, standing, walking and running, and rendered from astern,
  the side, low, the front and above — `Claude outputs/surfer-v3-hold.png`.
  Not seen: the pickup itself at a real frame rate — `hold()` blends by
  `RIDE.land`, so the hand turns to the board over the same ramp the board
  rises on, but that has only been reasoned about.

### Not verified

- **WebGPU**, as every pass before it: the container has no device. Nothing
  here is exotic — `MeshBasicNodeMaterial` with a map and a skinned mesh — but
  the first WebGPU frame is Seb's.
- **The run's 2.0 m step and 4 cm sink**, at a real frame rate — the sweep
  says the foot holds; whether it reads as a run or a bound is Seb's.
- **Frame rate** at 91k triangles skinned and drawn twice, on the 2022 laptop.
  It is the one number this pass moved by 3× and it has not been measured.

### Needs Seb

- **The look, lit, under the golden hour** on real hardware — the suit's
  roughness (`0.55` in `lit()`) is the one number, and whether the outline
  still earns its place now that the sun does the edge's work on the lit side.
- **The stance aft.** Half a metre is a composition change from the only
  angle the visitor gets. `STANCE` in `tools/surfer.py`, and `CARRY_POS.z`
  follows it by hand.
- **The feet point forward.** They did on the second rider too and it did not
  show on metaballs; on painted toes it may. There is no foot yaw in the pose
  list — it would be one rotation in `pose()`.
- **`gltfpack` via `npx`** is a new build-time tool (not a package.json
  dependency). Pin it in `devDependencies` if you would rather not have npx
  fetch it.
- **`src/assets/`** is empty of models again: the two originals moved to
  `tools/`, and `portfolio-src.tgz` in the root was Claude's transfer and can
  go.

## The world begins on the beach — the spawn, the opening run, and a camera that stays out of the sand

Seb asked for the entrance to be a shot rather than a spawn: press *enter
world*, and the surfer is standing on the isle's shore looking out to sea with
the camera behind him, and the moment his file has arrived he sprints into the
water on his own and is riding by the time the visitor touches a key. Every
craft used to appear at the world's origin, on open water, facing −z.

### Where: `spawn()` in `src/isles.ts`

- [x] **`SPAWN = { bearing: 0.15, sand: 0.85, sea: 1.25 }`** and `spawn(ashore)`,
  re-exported by `world.ts`. The bearing is the line from the isle's centre to
  the origin — the direction the three islands are in — turned 0.15 rad to
  starboard, and the two distances are fractions of the shore radius on it.
  On the sand he stands 1.41 m up with four units of beach in front of him;
  the sea point is seven units off the beach on the lagoon shelf, inside the
  circle `shoal()` damps the rollers out of. The heading is straight out to
  sea; the origin ends up 9° left of centre, all three islands in frame.
- [x] **Who starts where.** The surfer starts on the sand, on foot
  (`beached` is 1 from the first frame — or the first second and a quarter
  of the world was him standing on his board on the beach, picking it up).
  The boat and the saucer start at the sea point, and so does the surfer
  under `prefers-reduced-motion`: invariant 6, the change of mode is already
  instant for that visitor, and a sprint nobody pressed for is exactly the
  choreography they asked not to watch. `model` is read once at mount, the
  way the deep link reads it — the ship mounts once and this is its spawn,
  not its state.
- [x] **Why 0.15 to starboard.** On the line itself the camera stood in a
  fern. The isle's slope is planted (`plant()` in `Isle.tsx`: 38 palms, 110
  ferns, 26 boulders, from the isle's own seed), and the first render had the
  beach seen through a fern's nine blades. The planting needs three, so the
  bearing was chosen by *replaying* `plant()` in node and scoring every
  bearing ±0.5 rad of the origin line: the camera's way down the slope clear
  of every fern, palm crowns (as spheres) eight units off the line of sight,
  and 0.15 is the one gap. The nearest crown is a young palm eight units to
  the right of the camera; the one big leaning palm is at the water's edge,
  right of frame. **This is the one number here that no check holds** — it
  moves if the seed or the planting does — and `SPAWN`'s comment says so.
- [x] Asserted in `isles.check.ts`: the sand point is a good stride above
  `WALK_FULL` (on foot by `beach.ts`'s own numbers, with room to run from),
  the sea point is over water, the two share a heading, and the line between
  them runs downhill and crosses the coast exactly once.

### The run: `dash` in `Ship.tsx`

- [x] **Scripted input, nothing else.** While `dash` holds, the frame writes
  `move = (0, 1)` and `boost` into the same two values the keys write, so the
  run, the board going down and the ride out are the walk-in the visitor could
  have done, and nothing in the controller knows it was not them. Boost — the
  sprint, `RIDE.gait` 1 — comes off the moment the board starts going down
  (`afoot < 1`), so the ride out is at the surfer's cruise rather than full
  sail; then `afoot` reaching 0 is the board down and him on it, and the run
  is over. He coasts to a stop the way a released key coasts.
- [x] **It waits for the man.** `Rider` sits past its own `Suspense`; it
  calls `onLoad` from a layout effect once the file is there, and the run does
  not start before. Until then he is standing on the beach with the board
  under his arm — or, on a slow link, the board is: the board is its own
  `Suspense` too and arrives first, so for a moment there may be a board
  hanging under an arm that is not there yet. Not fixed; noted below.
- [x] **Anything ends it.** A key, a thumb, Space, Shift: the visitor takes
  over from wherever he is, on foot or on the board, and the run never comes
  back. A deep link (`useLayoutEffect` on `slug`) is a teleport to the water
  and cancels it. A craft picked in the menu mid-run ends it too, because
  `afoot` is 0 for anything that is not the surfer.
- [x] **The timeline**, from `spawn()` through the real `ashore()` and the
  controller's own numbers at 120 Hz: the ramp starts at 0.66 s (four units
  of sand, two running strides), he is riding at 1.90 s, stopped at 2.63 s,
  11.4 units from where he stood — `u` 1.24 of the shore, which is where the
  sea spawn was then put.

### The camera: `CAM_CLEAR` and `CAM_LIFT`

Nothing in the camera needed this while the world was sea and plateaus; the
isle's beach is steeper than the camera's pitch. 1.25 m over three units of
sand is 23°, the camera looks down 11.8°, so a man walking down to the water
had his camera inside the beach behind him from the first step — the first
render of this pass was the surfer seen from inside the hill — and the opening
shot *is* that step.

- [x] **A floor.** After the lag, the camera is lifted to `ground() +
  CAM_CLEAR` under its own position — where it is, not where it is going, so
  the lag behind a run up a hill cannot put it under the hill. 2.0 m, because
  the slope is planted: the ferns stand up to 2.4 m, and at 0.6 the beach was
  seen through one. `ground()` is sea level everywhere but the isle, so
  elsewhere this is one early reject a frame.
- [x] **The pitch does not move.** Lifting the camera and still aiming at the
  hull tips the frame down, and on the beach that is 31° — the horizon 23% off
  the *top* of the frame, no sky, and the cut from the landing page (whose
  gradient puts the horizon at `--horizon`, 24.85%) stepping by half a screen.
  So the aim goes *ahead* instead, along the camera's bearing, by lift ×
  `CAM_OFFSET.z / (CAM_OFFSET.y − hover)` = 4.8 per metre: the slope from the
  camera to the aim point stays exactly what `CAM_OFFSET` makes it, the pitch
  and the horizon stay where they were at every lift, and the hull sits lower
  in the frame — the over-the-shoulder shot the landing page is drawn as, and
  the same horizon. The "same pitch at every heading" note on `CAM_OFFSET` now
  holds at every lift too, and the `HORIZON` assert is untouched.
- [x] **Capped at 3 m of lift** (`CAM_LIFT`): past it the frame tips, which
  is what it would have done anyway, and the man stays in it. The sand spawn
  lifts it 2.84; the ridge's flanks can lift it more.
- [x] **The opening frame, by the arithmetic and by the render**: horizon at
  24.9%, his head at 66% of the frame, his feet at 92%. As he runs the camera
  comes down the slope behind him, the lift shrinks to nothing at the
  waterline, and he rises to the middle of the frame — a camera move, and the
  one the shot is.

### Two things it found

- [x] **Every floating hull spawned 0.9 m in the air.** `alt` — the saucer's
  hover — started at `hover` for every craft and decayed to zero at `CLIMB`,
  so a boat or a board appeared 0.9 up and sank for most of a second, and the
  camera (`+ alt − hover`) sank with it. Nearly invisible over open water;
  on the sand it was a man lowered onto the beach. `alt` starts at 0 for
  anything that floats now.
- [x] **The first frame after a snap was a hull's altitude too low.** `camY`
  and `aimY` were reset to `ride` *after* `_cam` had been built from their
  old values, so the camera was placed at the old height and climbed into
  position over the next third of a second. On a sea spawn `ride` is
  centimetres; on the sand it is 1.4 m. Reset before `_cam` is built now.

### Cost

Nothing new in the bundle worth naming: one `ground()` call a frame that early
rejects everywhere but the isle, one `useMemo`, two refs, a callback.

### Verified, on a throwaway install in Claude's container

- `npx tsc -b` and `npm run check` (all five) on Seb's copy; `react-router
  typegen`, `tsc -b`, `oxlint` (no new warning — the first draft's ref-through-props
  earned one, and became `onLoad`) and `react-router build` clean on the
  throwaway.
- **The world, headless WebGL2, surfer**: the opening frame on the beach with
  the board under his arm, ferns either side, the mine and the easel across the
  water, horizon a quarter down — `asset_history/opening-shore.png`. Then the
  run and the board down, riding out through the surf line with the camera
  coming down the beach behind him — `asset_history/opening-ride.png`. Clean
  console.
- **The boat** starts on the water at the sea point, facing the mine, no lift
  — `asset_history/opening-boat.png`.
- **A deep link** (`/en/work/polarsense`) still parks him at the mine on the
  board with the panel open, and no run.

### Not verified

- **The run at a real frame rate.** swiftshader draws this world at under a
  frame a second, so the run was seen as five stills, not as motion: whether
  two strides and the pickup-in-reverse read as a sprint into the sea is Seb's.
- **Taking over mid-run** — a key at 0.4 s should leave him on foot facing
  wherever the key points; only reasoned about.
- **WebGPU**, as every pass.

### Needs Seb

- **The cut.** The landing page's dolly flies its shore past the camera and
  lands on — another shore, seen from behind a man. The horizon is the same
  number, and the composition is the page's own, but whether the cut reads as
  *the same beach* or as two beaches is a thing to look at.
- **How low he sits in the opening frame.** Head at 66%, feet at 92%, under
  the HUD's first line for the first frame. Raising him is `SPAWN.sand` up
  the beach (less run) or `CAM_CLEAR` down (ferns in the bottom of the frame);
  the camera cannot get lower without the ferns, and the man cannot stand
  higher in the frame without the horizon moving.
- **The board before the man**, on a slow connection: a board under nobody's
  arm for as long as the 809 kB rider takes after the 180 kB board. One
  `Suspense` round both would fix it and hold the leash and the wake with
  them, which the note in `Surfer` argues against.
- **`CAM_CLEAR` on the ridge.** The floor is not only for the beach: walking
  down any slope of the isle, the camera now rides two metres over the
  undergrowth behind him instead of inside the hill, and looks down the hill
  past him. That is a change to how the isle is seen from on foot, and it has
  only been seen on the beach.

## The map follows the character — the isle on it, and the projects held at the edge

The minimap was a fixed frame round the three project islands, scaled to fit
them and nothing else, with the arrow pinned to the border once the character
flew past the last coast. It is a window now: `SPAN` world units across,
centred on the character every frame, the arrow turning in the middle, the
isle's real coastline drawn in it, and any project island outside the window
held on the box's edge in the direction it lies — so the map is the way to a
project as well as the index of them. Seb's three calls, asked before it was
written: 120 units across, north-up (the map does not turn with the heading;
the arrow does), and the project islands stay circles.

### What changed in `src/MiniMap.tsx`

- **The frame.** `bounds()` and `PAD` are gone; `SPAN = 120` is the one number
  left, and it is taste: a project island is a sixth of the box (about 28 px
  on desktop, 22 for the smaller one), the isle is two thirds of it when you
  are on it, and from the spawn beach the mine is in the window with the
  easel and the board held on its edge, a hair past it — their centres are at
  0.92 and 0.93 of the box, and a disc's radius plus the gap is what pushes
  them onto the hold. 140 would bring all three in from the beach at the
  cost of every disc on a phone being the floor size. One constant to move.
- **The window.** The `.coast` SVG's `viewBox` is the window in world units —
  `VIEW.x - 60, VIEW.z - 60, 120, 120` — and the rAF loop rewrites it every
  frame. Top view, +x right, +z down: the SVG's own axes, so the isle's path
  is written straight in world units with no transform.
- **The isle.** `isleShore` walked round in 96 steps, once, at module load —
  the same function the hull is pushed out of and `Isle.tsx` lathes from, so
  the coast on the map is the coast in the world to the harmonic. Scenery,
  not a link: `aria-hidden`, no route. `vector-effect: non-scaling-stroke`
  keeps its line one pixel whatever the viewBox does.
- **The edge hold.** `place()` works in fractions of the box from its centre,
  which is the character. While the whole disc fits it is exact; past that
  the offset is scaled by `lim / max(|dx|, |dz|)` — the Chebyshev clamp,
  which is where a ray from the centre meets a square. The *direction* is
  preserved exactly (replayed in node from 60 units west of the isle: bearing
  error 1e-16), which is the point of holding rather than clipping: a project
  that is north-east reads north-east and not "somewhere up". The old
  `held()` clamped each axis on its own, which put anything diagonal in a
  corner. A held disc carries `data-far`, and the CSS draws it dashed and
  fainter, so a disc at the border reads as *out that way* and not as an
  island at the border.
- **The floor.** `.map .isle` has `min-width: 1.5rem` now — at this zoom an
  island is 25 px across, and on a 320 px phone the map is 109 px wide and
  the island would be 17. The disc is still the island's size where that is
  bigger. `DISC_MIN` (0.1 of the box) is that floor as the radius the hold
  reads, taken at the narrowest phone; on desktop it is generous by a few
  pixels, which is the safe direction for a disc that must stay inside the
  border.
- **The arrow** is centred by the CSS (`left: 50%; top: 50%`) and the loop
  writes only its `rotate`. Same sign convention as before.
- **The discs** are looked up by slug from a ref map, not by index, so the
  loop reads `PROJECTS[SOURCE_LOCALE]` for positions whichever locale rendered
  the letters; `React` re-applying `style` on a re-render (the `aria-current`
  change) writes the current frame's values, which is the same thing the loop
  would have written.

### Cost

About 50 lines of TSX and 25 of CSS more than the fixed map. No dependency, no
asset. One `setAttribute`, six style writes and three `toggleAttribute`s a
frame. `npx tsc -b` clean, `npm run check` green (five checks). The placement
was replayed in node against the real `spawn()` and `isleShore` — the script is
not kept: it is twenty lines that restate `place()`, and a check that restates
the thing it checks holds nothing.

### Verified, and what the render caught

A real `npm ci` and `react-router dev` on a throwaway copy in the cloud
container, headless Chromium on swiftshader, `/en/world` at 1280×800: the
window opens at `-98.6 -97.6 120 120` — the spawn beach, to the number the
node replay gave — with the isle's coast drawn round the arrow, the mine in
the window at 70%/75% and the easel and the board held dashed on the right
and bottom edges. Steering left turned the arrow from -0.58 to -1.44 rad and
the window moved with the craft (slowly: swiftshader draws this world at a
frame a second or worse, so the run and the ride were seen as stills).

It caught one bug that `tsc` cannot: the first draft rendered the `<svg>`
without its `ref`, so the loop's first frame read `null.setAttribute`, threw,
and — because the next `requestAnimationFrame` is the last line of `tick` —
never ran again. A dead loop is a map that draws once and stops, with no
error after the first, which is exactly the kind of thing a typecheck passes.
Fixed by the one attribute; the render is why it was found.

### Needs Seb

- **`SPAN`.** 120 was chosen from the numbers; whether a sixth of the box is
  a letter you can read while steering is a screenshot's call, and 140 is the
  other number worth one look (all three project islands in from the beach).
- **The isle's fill.** The same sand tone as the discs, at the same alpha. Two
  thirds of the box in that tone when you are on the isle may want to be
  fainter than a disc — `.map .coast` in `index.css`, one colour.
- **The dashed held disc**, at 24 px. Dashed at that size is a texture rather
  than a border on some screens; a plain fainter disc is the fallback, one
  line.
- **On a phone**, the map is 34vw wide and the `min-width` floor decides every
  disc's size. Whether three 24 px discs at the edge of a 109 px box are a
  navigation aid or clutter is a thumb's call — the phone render timed out
  under swiftshader before the world had placed the craft, so this one was
  not seen at all.
## The boat is a ship — a generated galleon where two solids of revolution were

The visitor's second craft is a file now. `Boat` used to build a hull out of the
bottom half of a squashed sphere, a circle for a deck, six cylinders for the rig
and a box for the cabin; it builds nothing, and draws `src/models/pirate_ship.glb`
instead — a three-masted galleon with cannon, a stern gallery and skulls on the
sails.

**This is the second break of "the character stays procedural", and a weaker
case than the first.** The surfer's argument was structural: a person is one skin
over a skeleton, and code is bad at those. This one is not. A single-masted boat
is genuinely two solids of revolution and six sticks, and the procedural one
worked. What happened is that Seb had a ship and wanted it in the world. That is
a legitimate reason and it is also exactly the reason the rule exists to slow
down, so it is written here in the plainest terms available: **the rule now has
two exceptions and neither of them was forced.** A third should have to answer
why `Landmarks.tsx` gets to stay a blockout while the character does not.

### The file, and the 20 MB that went

The source is `tools/pirate_ship.glb`, generated by Tripo — the same generator
the rider and his board came from — and kept in `tools/` beside the scripted
models the way `surfer-tripo.glb` is. It arrived at **21.65 MB**, which is seven
times the entire world budget, and `tools/pirate_ship.py` is what makes it
shippable. Seb's call was *keep the geometry, squeeze the textures*, and the
numbers say that was the right way round: the geometry was never the problem.

| | bytes |
|---|---|
| Out of the generator | 21.65 MB |
| Less the metallicRoughness map | 6.22 MB |
| Less three quarters of the basecolour's edge (4096 → 1024) | 4.67 MB |
| Through `gltfpack`, the same five flags the rider uses | **1.15 MB** — 1.00 gzipped |

All **117,342 triangles** survive that, to the triangle, and so do all 100,457
vertices; `-vpf` keeps positions at full float and only the normals are
quantised. The 20 MB that left were almost entirely two texture maps this site
cannot look at: `lit()` builds a `MeshStandardNodeMaterial` and keeps exactly one
thing off the loader's material, `map`. Roughness and metalness are numbers in
code. So the 15.6 MB metallicRoughness PNG and the 0.57 MB normal map were bytes
the browser would have fetched, decoded and never sampled — **two thirds of the
file was dead on arrival**, and finding that is what made "keep every triangle"
affordable rather than reckless.

The basecolour drop from 4096 to 1024 is the one genuinely lossy choice. Both
were rendered at the size the world draws this ship and nothing told them apart;
`--texture 2048` is in the script for when that judgement is revisited. It is
worth 500 kB gzipped.

### It fits the old boat's envelope almost exactly

The happiest accident here. Scaling the model so its length matches the hull it
replaces — `HULL.len * 2`, 2.7 units — lands its other two dimensions on top of
the numbers the world was already built around:

| | old boat | the ship |
|---|---|---|
| Length | 2.70 | 2.70 (fitted) |
| Beam | 1.00 | 1.03 |
| Height above water | 1.90 to the masthead | 1.71 |

So the camera framing, the mooring circles, the shoal fades and the sense of
scale the rollers were tuned against are all still true, and **not one number the
water reads has moved** — `CRAFT_WATER.boat`, `POP`, `LAUNCH`, `SINK`, `HEEL`,
`WAVE_TILT` are untouched, as is the surfer's column beside them.

`HULL` survives as the envelope rather than as geometry. `len` and `draft` place
the file, `freeboard` went with the bulwark it positioned, and `beam` is kept as
the width the camera was framed around — asserted in dev against the fitted
model, because the view from astern is the one the visitor gets almost all the
time and it is the one a re-export could quietly ruin.

The fit is read off the file rather than written down as a scale factor, so a
re-export at different units is not a silent change to how big the boat is. It
clears the transform before measuring, because `useGLTF` caches the scene and
fitting an already-fitted model is how a boat ends up a third of its size on the
second visit.

`draft` stayed at 0.18. That was not reasoning — three drafts were rendered
against a water plane and looked at, and 0.18 puts the waterline just under the
lower gunport row, which is where a laden galleon sits.
`asset_history/pirate-ship-waterline.png` is that sheet.

### The two things that changed around it

**The file is behind its own `Suspense`.** All three craft stay mounted — the
note in `Ship` argues for that and it still holds — but a mounted `useGLTF` with
no boundary suspends the whole rig, so a visitor who picked the saucer would
have waited on a megabyte of galleon, and the rider's opening run, which already
waits on his own file, would have waited on this one too. The boundary is the
one the board already uses.

**The running lights moved up.** Two at the taffrail at y 1.21 where the old
pair sat on a rail at 0.39, and the masthead one at 1.72 under a mast top of
1.71. The file has lanterns of its own modelled on the stern; these sit with
them. Same pulse as the saucer's, same emissive-only bloom.

`pinch()` is gone with the hull it shaped. `lit()`'s dev error stopped naming
`tools/surfer.py`, since two files now go through it.

### Cost

- `src/models/pirate_ship.glb`, 1.15 MB — **1.00 MB gzipped**, which is what a
  visitor pays.
- `tools/pirate_ship.glb`, 21.65 MB, in the repo and not in the build, the way
  the rider's two sources are.
- `src/Ship.tsx` is 11 lines shorter: the procedural hull was 87 lines and what
  replaced it is 76, most of that the fit and the argument above it.
- No new dependency. `tools/pirate_ship.py` fetches gltf-transform into a cache
  outside the project and reuses the `gltfpack@0.24.0` the rider is packed with;
  nothing is added to `package.json` and nothing is installed into
  `node_modules`.

**The world's models are now 2.26 MB gzipped against a 3 MB budget**, up from
1.26 MB. Still inside it, with 740 kB of headroom, and the ship is now the
largest single thing in the world — bigger than the rider.

### Verified, on the mounted checkout

- **`npx tsc -b`** clean, and **`npm run check`** — all five, `beach` included,
  which is the surfer's own arithmetic walked onto the real island.
- **The diff touches nothing of the surfer's.** The only edit outside `Boat` and
  `HULL` is one dev error string in `lit()`; `ride()`, the rig, the solver,
  `CRAFT_WATER.surfer`, `offshore`, `src/beach.ts` and `RIDE` are untouched.
- **The model loads, fits and lights correctly** under a real WebGL renderer,
  through the same meshopt decoder and the same `lit()` material the site uses —
  `asset_history/pirate-ship-views.png`, astern, bow quarter and beam.
- **The generator's material is metalness 1, roughness 1**, which with no
  environment map is a black ship. `lit()` already fixes it, but it is the
  reason the first previews looked like a silhouette and it is worth knowing
  before the next generated model arrives.

### Not verified

- **In the world.** The ship has never been rendered inside `Scene.tsx` — not on
  the swell, not against the sun, not with the spray under it, not with the
  bloom on its lamps. Everything above was seen in a standalone harness with the
  same renderer and the same material, which is not the same thing.
- **Frame rate.** 117k static triangles is more than the rest of the world put
  together, and swiftshader has no opinion about it.
- **The lamp positions** are measured off the model's bounding bands, not looked
  at. The two taffrail ones at 1.21 may be inside the sterncastle rather than on
  it.
- **WebGPU**, as every pass.

### Needs Seb

- **The palette.** This is the big one. The ship is bright blue, red and gold,
  and the world it sails in is a muted golden hour over a nearly black sea. The
  old boat was `#7a5233` and `#b98d5c` and belonged to that palette by
  construction. This one does not, and no amount of `lit()` will make it —
  the colour is painted into the basecolour. Whether it reads as *the pirate
  ship in this world* or as *a toy dropped into it* is a look, not an argument.
- **Whether it wants the ink outline.** The rider has one and it is what keeps
  his shadow side legible. The ship is bright enough that it may not need it,
  and it would cost a second 117k-triangle pass every frame, so it is off.
- **Whether every visitor should pay 1.00 MB for a craft they may not pick.**
  All three stay mounted, so they do. Gating the mount on `model === 'boat'` is
  the lever, and the disposal question in `Ship`'s note is the reason it has not
  been pulled.
- **The masthead is 1.71 where the old one was 1.90.** The rollers were written
  against "a 2.6 m sea and a 1.9 m mast". The sea did not change; the mast came
  down 19 cm, so an agitated sea is now a little bigger relative to the boat
  than the words in this file say.

## A second isle, and a way inside it — the crescent, the hidden strand, and the stair up the spire

`src/isles.ts` grew a second island and it is not another `palm-isle`. It is a
crescent wrapped round an almost-closed lagoon, with a 23 m crag standing over
the lagoon's far shore, a waterfall coming off it into the water, a strand
hidden at the foot of that fall, and a spiral stair cut up the inside of the
rock from a doorway at the back of the strand to a way out on the flank
seventeen metres up.

`palm-isle` is untouched, and that is checked rather than claimed: it runs
through all of the new arithmetic and comes out with its coast 3.55e-28 off the
water and its summit at 14.00, the numbers it has always had. Every new term is
an optional field it does not carry.

### Four terms, and one of them broke an invariant

`spire` moves the crown off the island's centre and spends `share` of the
shoulder-to-peak climb over a much shorter run. `gorge` cuts the fall's chute
in its lagoon-facing side. `crag` is three crossing sine pairs in **XZ** — never
in `theta`, which is the four-lobed crown this file already grew once — faded
out at the summit so `peak` stays the number it says. `strand` caps the ground
flat inside a disc at the foot of the chute, which takes a bite out of the base
of the cliff and leaves an alcove.

`lagoon` is the one that cost something. **An island with one is not
star-convex**, and one coast per bearing is what this whole file was built on:
it is why `offshore` could push a hull out along the bearing it was already on.
A crescent has two coasts on most bearings — a ray from the middle crosses
water, land, then water again.

So the lagoon is a **signed distance** and not an angle: a circle for the basin,
a corridor for the entrance, joined with a smooth minimum so the throat is a
throat. Angles are measured from a centre and this island has two of them. Two
earlier drafts fought that mismatch — a gaussian notch that came to a cusp at
its head, then a bay forced to widen seaward — and neither could be the shape
the reference photograph has. In a distance field the shape is just the shape.

`offshore` grew `pushOut` for it: a walk down the ground's own gradient, which
knows which of the two coasts the hull is behind because the ground does. Four
height samples a step against the radial push's none, so the star-convex
islands keep the radial one. It also ends the star-convex constraint for good,
which is worth more than it costs.

### What `isles.check.ts` could no longer say

Two of its asserts cannot be written for this shape:

- *"the ground is zero at its own waterline, on every bearing"* — the lagoon's
  shoreline is not on any bearing's list. It is exact by construction instead:
  the carve returns `min(h, 0)` at a signed distance of zero.
- *"the profile climbs the whole way in"* — the lagoon is a dip on every bearing
  that crosses it, and that is the feature.

What the second one was *for* was the saucer diving into a hole it then has to
climb out of. So that is what is asserted now — **no dry basin in the land** —
along with the two things this shape can get wrong that the old one could not:
**the entrance is open to the sea** (9.0 m at its narrowest against a 2 m hull)
and **`pushOut` always reaches water** (1,440 starts on the land, every one).

`world.ts`'s dev asserts are guarded the same way, and say why.

### The cave is not a heightfield, and the stair is a rail

`ground(x, z)` has room for one height per point and a cave needs two: the
floor underfoot and the mountain overhead. Nothing in this world can hold that
— the collision, the mesh, the walk and the camera floor are all that one
function.

So `src/stairs.ts` is not a heightfield. It is a **rail**: a parametric
centreline through the rock with a half-width and a headroom, and a character
who, while he is inside it, takes his position from the curve instead of from
the ground. Which is the shape of answer `beach.ts` already is — a mode with
its own vertical, pure arithmetic, no `three` — so `node src/stairs.check.ts`
walks a man up it and asserts every tread.

(Plural, and for the reason `isles.ts` is plural: `Stair.tsx` is the component
beside it and macOS cannot tell the two apart. Walked into again by somebody
who knew about it, and caught by `tsc` rather than by a deploy.)

**The stair hugs the skin.** Its radius at every turn is solved, sample by
sample, as the distance from the spire's axis at which the island's own surface
stands `roof` above where the ceiling would be — so retuning the island moves
the stair with it instead of leaving it hanging out of a cliff. Two things had
to be bolted onto that idea, and both were found by the check:

- **a cap on the radius.** Down at the bottom the mountain is only five metres
  tall, so "as deep as the roof wants" is fifteen metres out from the axis, and
  the stair came out a 99 m coast path at 10 degrees. A smaller radius is
  deeper rock, so a cap can only ever make it safer.
- **less than one full turn.** A spiral of more than one comes back over its
  own mouth, and its own mouth is a hollow: the strand's alcove is cut out of
  the rock exactly where the passage wanted to pass at fifteen metres up, and
  the cover check found a metre and a half of window onto the beach.

**And the climb is paced by the going, not by the parameter**, which is the
difference between a stair and a ramp with a kink in it. Where the passage
dives in through the wall it barely moves in plan, and a climb handed out
evenly spent a metre and a half of rise in half a metre of going — the check
read 45 degrees there, and a 45-degree stair is a ladder. The radius depends on
the height and the height now depends on the radius, so it is a fixed point:
three passes, and the third moves nothing by more than a millimetre.

### The numbers

| | |
|---|---|
| the lagoon | 27 m across, 3.4 m deep, entrance 9.0 m at its narrowest |
| the crescent | 5 m of land at the entrance, 13 at the horns, 27–36 round the back |
| the summit | 23.000 of 23, over the spire's axis 11 m back from `pos` |
| the strand | 4 m of sand, 5 m wide, under a 14 m cliff, behind the fall |
| the stair | 33.1 m of going for 16.8 m of climb, 93 treads at 18 cm |
| its grade | 30.4 degrees, the same at every point |
| the passage | 2.30 m wide, 2.35 m of headroom for a 1.8 m rider |
| rock over it | 1.42 m at the thinnest, portals excepted; 5.85 m between turns |
| to walk it | 12.3 seconds |

### What it cost the controller, and it is three places

Inside the stair, **the velocity is projected onto the rail and written back**.
So the yaw, the gait, the stride, the step rate and the speed all come out of
the code that was already there, reading a velocity that happens to point along
a corridor. Nothing else in `Ship.tsx` knows he is underground except:

- the altitude, which reads the rail's floor instead of `ground()` — and needs
  no `follow` lag, because the lag exists for a beach met at riding speed and
  the rail has no steps in it. The treads are the mesh's; his feet are on the
  smooth line under them, which is what a stair's collision is everywhere.
- the hillside read, which is skipped: `ground()` in there is the mountain's
  *outside*, ten metres over his head, and reading a slope through a hill is a
  man walking up a corridor leaning thirty degrees.
- the camera, which rides the rail 3.4 m behind him — astern of a heading in a
  passage 2.3 m wide is inside a wall — and skips the `CAM_CLEAR` floor, which
  under a mountain is two metres above the summit.

Going in is `atDoor`: on foot, not mid-jump, not in the water, within 2.2 m of
a door and facing into it. The sign is the whole point — a door you can only
walk in through is a door a wave cannot shove you through, and the mouth is on
a beach.

### The doorways are holes in the shading

A polar grid cannot easily have a hole cut in it, so `Isle.tsx`'s ground
material discards fragments within `PORTAL` of either door's centre, and what
is behind them is the tunnel's own mesh. The cost is honest and worth writing
down: it puts the island's material on the alpha-tested path. It buys a hole
that moves when the stair moves, which is the bargain every other number on
this island is made on.

`Isle.tsx` also lays 18 more rings on an isle with a lagoon. The ring list is
spaced for a cone — flat across the apron, busy either side of the waterline —
and a crescent has a second waterline in the middle of it.

### Cost

Zero bytes of assets. The island, the strand, the fall's chute and the stair
are all arithmetic; the passage is 5k triangles built at runtime from the same
curve the walk is held to. `Stair.tsx` is the first thing in the world with a
`lit` vertex attribute: daylight falling off from each portal, because a cave
lit only by this world's one sun is black in the middle, and a black corridor
is one nobody walks up twice.

### Verified

`npx tsc -b` clean. `npm run check` — all six, `stairs.check.ts` among them:

```
locales: ok
camera: ok
isle: ok — summit 14.00 m, coast 70 m across
crag-isle: ok — lagoon 27 m across, summit 23.00 m
stick: ok
beach: ok — 0.0 cm into the sand at worst, 8.7 cm the biggest step
stair: ok — 33.1 m of going for 16.8 m of climb, 93 treads, 12.3 s at a walk
```

The shape was drawn before it was written down — a software raymarch of the
same height function, and an unrolled section of the spiral against the
mountain's own surface. Both agree with the shipped module to four decimals.

### Not verified

No build, no bundle, no frame rate, and **nothing has been seen moving**. In
particular:

- the entry snap. `atDoor` reaches 2.2 m, so walking into a door can move him
  up to two metres onto the rail in one frame. It may want projecting onto the
  nearest arc length instead of jumping to the end.
- the camera through the doorway. The hand-over between the follow camera and
  the rail camera is a cut, not a blend.
- whether the passage is legible at all. `DEEP` is 0.16 and `REACH` is 7.5 m,
  and both are guesses about a cave nobody has stood in.
- the alpha-tested island. It typechecks; whether it reads at a distance, and
  what it costs, is a frame away from being known.
- the saucer over a 23 m crag with a 3.4 m hole in it. `RISE` and `FOLLOW` were
  tuned on a 13 m ridge.

### Needs Seb

The lagoon is ringed by cliffs at up to 83 degrees and **`beach.ts` still gates
nothing**: the surfer walks up the inside of a cliff and up the waterfall, the
same open question the isle had before and now with more cliff to prove it. The
lever is either a maximum grade in `beach.ts` with an assert beside it — the
honest one, and new arithmetic rather than a number — or a gentler lagoon
shore, which costs the forest at the water's edge.

### The cave could not be entered, and why

Seb walked at the doorway and the character climbed the mountain over it. Two
things were wrong, and the first was not the one it looked like.

**`wet` does not mean "not swimming".** The door's condition was
`afoot > 0.9 && hop <= 0 && wet < 0.5`, and `wet` is 1 in the water and 0 in
the air — which on a beach is 1, because the buoyancy spring is still floating
at sea level under the sand he is standing on. The condition could never be
true on land. The door never opened, in any circumstance, and the reason it
took a person to find it is that every assert in `stairs.check.ts` tested
`atDoor` and none of them tested the frame loop's own gate.

**And nothing stopped him climbing an 83-degree wall.** This is the gap that
has been in "Needs Seb" since the isle: `beach.ts` gated no slope at all. It
was invisible while the only land was `palm-isle`, whose steepest flank is 55.1
degrees — a man who can climb anything and a man who can climb sixty walk that
island identically. The crag isle has cliffs, and a man with no limit walks
straight up the one with the doorway in it.

So `beach.ts` grew `MAX_CLIMB` (60 degrees) and `scarp`, which takes the
climbing part out of a step and leaves the part that runs along the slope. A
projection and not a stop, for the reason `offshore` is a push: walked straight
at a cliff he arrives and stays, walked at it on the slant he follows it round
— which on this island is how a person finds a door. `beach.check.ts` asserts
that **no step anywhere on `palm-isle` is refused by it**, which is what keeps
that island exactly the island it was.

### Three more, found by walking a man in

With those fixed, walking in still worked only from dead ahead, so the approach
was simulated on eleven bearings across the alcove's mouth. It found:

- **`atDoor` tested his heading against the RAIL's.** The rail starts turning
  the moment it is through the wall, so at the mouth its tangent is 76 degrees
  off the way anybody walks in — it passed by four hundredths from dead ahead
  and refused everything else. It tests against the way the *doorway faces*
  now, which is radially out of the spire, and the test is generous: anything
  but walking away opens it.
- **the nearest-point search was in XZ.** The balcony hangs almost over the
  strand, seventeen metres up, so a man walking up the sand was put at the top
  of the stairs. Height counts double in it now.
- **stepping on was a teleport.** The trigger has to be a metre wide to catch a
  man who came at the wall on the slant, and a metre is a very visible jump. So
  the rail runs out to meet him at both ends — a `porch` on the sand and the
  `balcony` at the top — he keeps the offset he walked in with rather than
  being snapped to the centreline, and it is walked off over a third of a
  second. The door also refuses him while he is still short of the rail's end,
  because that gap is the one thing he cannot keep. Eleven bearings now step on
  with between 2 and 26 cm of correction, and `stairs.check.ts` asserts it.

The balcony earned its keep twice over: the flank at the exit stands at 66
degrees and the face below it at 80, so with `MAX_CLIMB` in place a man who
stepped off the top could never have got back to the door. The top of the stair
is a ledge and a stop — you come out into the open air, and the way down is the
way you came.

### Verified

`npx tsc -b` clean, all six checks pass, and the thing that was broken is now
asserted three ways: `atDoor` answers from eleven approaches, none of them is
put at the wrong end of the rail, and a man walked up the strand by `scarp`
stops within reach of the door instead of over the top of it. Driven end to
end outside the app, the walk is: on the sand, through the door at about a
second, on the ledge at 17.40 m fourteen seconds later.

Still not seen moving.

### Stuck at the top — and the way down

The stair could be entered and climbed, and then he stood on the balcony and
could not get off it. That was deliberate and it was wrong: the note above says
"the top is a stop and not a door", and a stop is not an exit.

The reasoning behind the stop was sound — the flank at the exit stands at 66
degrees and the face below it at 80, so with `MAX_CLIMB` in place a man who
stepped off could walk down and never climb back. The conclusion was the wrong
one. **The stair needed somewhere to come out to.**

### The terrace, and why it is ground rather than rail

The first attempt kept it as rail: extend the centreline out of the lookout and
spiral it down the outside, with its radius solved from the flank's own height
so the path would lie on the surface. It does not work, and the reason is worth
keeping. `radiusAtHeight` answers the **first** crossing on a bearing, and the
crag term puts bumps in the flank: the answer jumps from 4.6 m of radius to 13
and back inside a quarter turn. The path lurched in and out of the mountain and
came out 97 m long at nine degrees. **A shelf cut at a chosen grade is a shelf;
a line laid on a cliff is a scribble.**

So the descent is `terrace` in `src/isles.ts` — ground, cut into the flank,
and he walks down it with the legs he already has. Nothing in `Ship.tsx` knows
it is there. One bearing has one place on it, so there is no nearest-point
search: the angle *is* the parameter, which keeps the whole term to six lines
and no iteration. It cuts **and** fills, because a path across a sixty-degree
face is a cut on its uphill side and a built-out lip on its downhill one.

144 degrees of sweep, 17.4 m down to 6.0, at a mean 29 degrees — and the four
numbers were searched for rather than chosen. Every shallower descent ended on
ground too steep to leave and every steeper one was a ramp rather than a path;
this one ends on a 50-degree flank, which is under `MAX_CLIMB`, so he walks off
the end of it onto the mountain instead of arriving at a second dead end.

It also has to go **round the thick side**, which is the opposite hand to the
stair's own. Run the other way it walked out over the lagoon within twenty
degrees, because the flank between 40 and 120 degrees off the fall is the only
one that spreads as it falls — 17 m of height at 6 m of radius and 5 m at 18 —
and every other bearing is a face.

### Three things it took to make the two meet

- **It is cut last.** Before the lagoon, the lagoon's own shore ramp pulled the
  first six metres of the path down by up to ten metres: the top of the stair
  overlooks the lagoon, so the shelf leaves the ledge within a couple of metres
  of its rim.
- **It has an inner limit.** `stairs.ts` solves the stair's exit from the
  flank's height, so a shelf whose inner edge reached the doorway *moved* the
  doorway, which moved the balcony, which moved the shelf. Four hand-iterations
  and the numbers were still crawling. Held off the doorway at `inner`, the two
  stop arguing and the fixed point is reached in one pass.
- **No fade at its near end.** The shelf begins with a face across it, and that
  face is under the balcony — which is what the balcony is for. Faded, the first
  metre was not shelf, and a man stepping off the ledge fell ten metres onto the
  part that was.

`terrace.from` and `r0` are the balcony's own bearing and radius, written down
in `isles.ts` because `stairs.ts` imports it and not the other way round.
`stairs.check.ts` asserts the two agree to six centimetres, so they cannot
drift quietly — the same bargain `SPAWN.bearing` is kept by.

### Verified

Two new asserts, and the second is the bug in the form it was reported:
stepping off the ledge is a 39 cm step onto the terrace and not a drop, and a
man who walks downhill from there gets off the crag rather than stopping on it.
All six checks pass; `tsc -b` clean.

Driven end to end outside the app, the whole journey is: up the strand, through
the door at 1.0 s, out of the portal at 17.40 m at 13.6 s, off the ledge onto
the terrace at 14.6 s, and down at the water's edge at 26.9 s. Nowhere stuck.

Still not seen moving. Two things for the eye when it is: the shelf's outboard
lip is a sheer face where it fills, which reads more quarry than path, and the
cut at its top end is a big one.

### The fall, at last — and it has a job

There has never been water on this island. `gorge` cut a chute for one and the
notes have said "the fall itself is scenery, not geometry" since the crag
arrived; the chute was there and nothing came down it.

`src/falls.ts` and `src/Fall.tsx` are that water, and it comes off the landing
pad at the top of the stair — 17.3 m of it, into the bay. (Plural, for the
third time on this island and for the same reason: `Fall.tsx` sits beside it
and macOS cannot tell the two apart. `isles.ts`, `stairs.ts`, and now this.
Caught by `tsc` each time rather than by a deploy, which is the only reason it
is an annoyance rather than an outage.)

**It is not decoration, and that is what fixes its shape.** The doorway at the
back of the alcove is a hole in a cliff and reads as one from anywhere on the
water. A curtain in front of it is what turns the cave into something you find
rather than something you spot. So:

- The pad is 25 degrees round the spire from the alcove and two and a half
  metres further out. A sheet hanging straight off it comes down three and a
  half metres to one side of the door and hides nothing. What hangs instead is
  a curtain whose lip **leaves the pad and settles onto the rim** within a
  fifth of its sweep, carrying round in front of the alcove — and the rim is
  solved from the island (`radiusAtHeight`, now exported from `stairs.ts`),
  never written down, so the water stays on the cliff when the cliff moves.
- It **leans out as it falls**, on the square root of the drop, because that is
  what a parabola is: half the drift is spent in the first quarter of the fall.
  It leaves the lip at 3.9 m from the axis and lands at 7.0, on the wet sand
  and in the shallows — which is also what puts it *between* a viewer on the
  water and the door rather than flat against the wall behind it.
- It **widens on one side only.** Spread evenly, its near edge swung round into
  the hill as it fell, and what is round the hill at that bearing is the
  terrace: the check found the water pouring fourteen metres into a shelf. The
  far edge opens out over the bay and the near edge tucks the other way, which
  is also what water thrown off a ledge does.

### The assert that makes it worth having

`falls.check.ts` is mostly one claim: **the doorway cannot be seen from the
water.** Every eye on the bay, over a fan of 41 bearings, five distances and
three heights, against four points across the opening — its middle, both jambs
and its lintel, because a curtain that covers a point and not an opening would
pass a lazier test. Lines already cut by rock are thrown out, since the
alcove's own side walls do most of the work and the question is about the fan
they leave open.

67 lines of sight reach the doorway at all. Every one of them is cut.

The rest of it holds the water to the mountain: the lip starts on the pad's own
corner, the rest of it is on the rim to within half a metre (this face stands
at more than eighty degrees — a hand's breadth of radius is a metre of height),
the sheet is in the air rather than inside the rock below the lip, and 33 of 37
samples of its foot come down on the water or the wet sand.

### The material

Two scales of noise scrolling down the sheet at different rates: the fine one
is water, the coarse one is the fact that a fall is not one thing but a dozen
ropes of it side by side. Two things about it are deliberate:

**It is nearly opaque down the middle.** The fall has a job, and a pretty
translucent veil would do the geometry's work and then undo it in the shader.
The sides are thin and the middle is not.

**It is unlit.** Falling water is lit by the sky more than by the sun, and a
lit sheet here goes dark on its shadow side — which is the side you see it
from, because the alcove faces the lagoon and the sun is round to port. So it
is `MeshBasicNodeMaterial` with the light in the colour ramp, the way the sky
already is.

The plunge is a patch of foam laid on whatever the water lands on, which across
this foot is wet sand at one end and the bay at the other — so it follows
`ground()` rather than sitting at sea level, five centimetres up with
`depthWrite` off so it never argues with the sand.

### Cost and what is not done

About 2,700 triangles and no assets. Nothing is added to the height field: the
fall is not collidable, which is right — walking through it is how you get to
the door.

Not done, and both are `Particles.tsx`'s to answer if they are ever wanted: no
spray thrown off the foot, and no sound. The spray system is WebGPU only, so
anything built there has to read without it — which is the same rule the rest
of this island was drawn under.

### Verified

`npx tsc -b` clean, all seven checks:

```
locales / camera / isle / crag-isle / stick / beach / climb / stair
fall: ok — 17.3 m from the landing pad, 6.7 m of foot,
           67 clear lines of sight to the doorway and every one of them cut
```

Drawn before it was written down, in the same raymarch the island was: from
inside the lagoon it is a white curtain filling the alcove's mouth, and the
doorway behind it is a ghost at most. Still not seen moving.

## The stair, second pass — a gate instead of a door, and a man who stops turning round

Two bugs, reported together, and they turned out to be the same bug twice: the
stair was built as a piece of geometry that happens to be walkable, and what a
person actually meets is furniture. Furniture is forgiving.

### "It requires a lot of precision to aim for the entrance"

The doorway was 2.3 m across with a trigger 1.15 m wide, at the back of an
alcove five metres across. The rider fits through a 2.3 m door easily — that
was never the problem. The problem is that a trigger a metre wide at the back
of a five-metre hollow means every approach that is not square ends with him
walking into the rock *beside* the door and climbing it, because the rock
beside the door is climbable and the door is not there.

Three things changed, and only one of them is the opening:

- **`half` 1.15 → 1.45, `head` 2.35 → 2.75.** 2.9 m across and 2.75 high — a
  gate rather than a door. This is so that what he walks into *looks* like what
  caught him; it is not what made walking in easy.
- **`reach` 1.15 → 2.6.** This is what made walking in easy. It covers the
  whole back of the alcove. What stops it catching a man merely walking past is
  not its size but the two tests under it: he has to be facing into the hill,
  and he has to be beside the rail rather than short of the end of it.
- **`atDoor` stopped testing distance to the rail's *ends*.** The nearest point
  to a man walking up the porch's own line is its outer tip at whatever
  distance he still has to go, so a plain distance test stepped him on a metre
  early — a metre of teleport — *and* refused him whenever he came at the door
  from the side. It is now a projection **along** the rail (`past > 0.35`),
  which is the difference between "he is off to one side of the door" and "he
  has not got to it yet". The heading test also went slack, from
  `cos ≥ -0.15` to `cos ≥ 0.2`: sideways along the back of the alcove now
  counts as going in, because sideways along the back of an alcove is what a
  person does when they are looking for the way in.

`PORTAL` in `Isle.tsx` follows `STAIR.half + 0.8`, so the hole in the mountain
grew with the passage rather than being a second number to keep in step.

### "The character turns around near the top"

A separate mechanism with the same symptom. Inside the cave the rider's
position comes off the rail, and his facing was read from the sign of his
velocity along it. Near the top the rail is nearly level and the stick's
forward component crosses zero constantly — so he span, every few frames, and
exiting meant holding a direction precisely enough to keep the sign steady.

Facing now comes from the rail itself, through a latch with a deadband:
`caveBack` flips only past ±0.45 along the going, and `caveFace` is the rail's
yaw plus π when it is set. `camYaw` is pinned to the rail too, so the camera
stops arguing with him. Both doors set `caveWait = 0.7` s and `snap = true`, so
stepping through cannot immediately re-trigger the door behind him.

### What moved to keep it consistent

Widening the passage moved `EXIT_R`, which moved the landing pad, which left
the carved `terrace` a few centimetres off its own doorway. The fixed point was
re-run: `terrace.from` → `CRAG_BEARING + 0.4463`, `r0` → 7.109. The fall's near
edge tucks 6° instead of 4°, because a wider pad puts its lip closer to the
terrace it must not pour onto.

### Verified

`npx tsc -b` clean, all eight checks green. `stairs.check.ts` gained two blocks
written the way the failure happened:

- **Fifteen bearings, ±56° across the alcove's mouth.** Each walks in under
  `scarp`, has to reach a door, has to be put on the rail's *lower* end, and
  has to step on with less than 35 cm of gap along the rail.
- **Eleven lateral offsets, ±2.25 m, walking straight at the back wall.** This
  is the shape the bug actually took — he came ashore off to one side, walked
  into the rock, and climbed it. Every one of them now gets in.

And out of the app, 15 sloppy approaches (±2 m of offset, ±18° of aim error)
through the whole journey:

```
 offset  aim     in      top     out    re-entries  spins
   -2.0    0 deg    1.4s    14.0s    15.0s          0       0
    ...
    2.0  -18 deg    1.4s    14.1s    15.1s          0       0
```

Every one enters at ~1.4 s, tops out at ~14 s, steps off at ~15 s, with zero
re-entries and zero spins. Still not seen moving — `npm run dev` is Seb's.


## The project islands are ridden — tiles that fly, a studio that goes over, a mine that rings

Seb's brief: the surfer crosses the three landmark islands the way he crosses
the isle, but stays on the board; the Scrabble tiles and the studio furniture
are knocked the way they were hit; the mine does not move, and a board that
hits it bounces off with a bang. Asked, and answered: the seven found tiles
are knockable once the shader has put them down; knocked things ease back
after a pause, whether or not the visitor is still there; a piece that reaches
the water floats; tiles and furniture make a wooden sound, the mine a metal
one, when sound is on.

- [x] The surfer rides up onto the three landmark islands — `plateau()` in
      `src/world.ts`, the same profile the island mesh is revolved from,
      moved to `src/plateau.ts` so node can load it
- [x] He stays on the board there, and jumps there — no walking transition
- [x] Every tile is a loose prop; the easel, the table and the leaning canvas
      are three more — `tools/board.py`, `tools/easel.py`, re-exported
- [x] Contacts: board against prop, prop against prop, prop off a step, prop
      in the sea, and the tidy-up — `src/plateau.ts`, `src/plateau.check.ts`
- [x] The mine is a wall built from its own model; the board bounces
- [x] Three knocks in `src/Sound.tsx` — tile, wood, metal — off `HITS`
- [x] `?debug` draws the discs and the wall
- [ ] Judged on real hardware: the feel of a hit, how far a tile goes, whether
      the easel should topple rather than slide — Seb

### The floor, and why the beach code never hears about it

The surfer was held off the landmark islands by `offshore` like every hull. He
is not any more: `Ship.tsx` no longer calls `offshore` for him at all, and
what he gets instead is a **floor** — `plateau(x, z)`, which is `GROUND` on
the flat top, `Islands.tsx`'s own profile down the beach (the profile and the
rim moved to `plateau.ts` so both the mesh and the floor are one function),
and the Scrabble board's plinth on top of that (`DECKS`). In the vertical he
is still *riding*: `bed` is the higher of the plateau and the swell, gravity
acts over it exactly as it does in the air, and the buoyancy spring keeps
running underneath — so a jump off the deck is the same jump as one off a
crest, a landing on the grass is the same landing (spent at the floor, since
the fall is stopped dead there and there is no next frame to read it off; no
foam, that ring is the water's), and riding down the beach is a skim rather
than a lowering, because the ground falls away a hair faster than he does.
The water's heel fades out over the first `DRY_IN` = 0.2 m of ground above the
sea, so a board on the grass does not lean to the chop under the island.

He does not get off, and nothing had to say so: `ashore()` reads `ground()`,
which is the isles', and is zero on a plateau. The beach code never learns
these islands exist. `SIT` = 0.05 is how far over the plateau the hull's
origin rides — keel a hair clear of the grass, fins in it.

`RIDE.dry` is the one new number the rider's interface carries: 1 with the
plateau under the board, and only the wake reads it (no water to leave one
in). The spray and the sea in the mix already stopped at a coastline.

### The props, and what is deliberately not a physics engine

`src/plateau.ts` — pure arithmetic, no three — is the whole of it. A prop is
one rigid thing in its landmark's own space: XZ, a height offset from where
it rested, a yaw, and the four velocities. **The board is a capsule** (2.0 by
0.63: a spine of 1.37 with 0.315 of radius) and **every prop is a disc** of
its own footprint's half-width. Contact is closest-point-on-spine against
disc centre; the impulse is the usual one-dimensional rigid-body impulse with
the rider at eighty tiles of mass, `BOUNCE` 0.35, and a friction share of
`GRIP` 0.35 along the contact — which is the whole of a disc's spin, because
a disc struck through its centre would otherwise leave without turning. The
board's own yaw rate is in the contact velocity, so a board swept round into a
tile hits it without moving anywhere. Props hit props the same way; a row of
tiles taken end-on hands the motion down the row. A light thing hit hard hops.

On the floor a prop slides under a fixed deceleration (`DRAG` 10 — a tile
slapped at nine units a second stops about four metres on), drops the step
when it leaves the plinth, and if it reaches ground below the sea it
**floats**: a spring to the surface and the water's drag, on `Scenery`'s own
swell, so a tile in the lagoon bobs on the water the visitor can see. The
model's own overlaps — the leaning canvas is a disc through the table's — are
measured once at rest (`slack`) and kept, so nothing pushes apart on load.

The **tidy-up**: five seconds after everything out of place has stopped
(`TIDY_AFTER`), it all eases home over 1.2 s (`TIDY_FOR`), a smoothstep from
where each thing lay. A hit during the ease stops the ease where it has got
to and the rest is physics.

**What was decided against**, and each is one decision away: a table that
topples (props keep their tilt; the easel goes over sideways as a slider), a
tile landing on its edge, the board plinth's rim as a wall to a slow tile (it
is 5 cm; tiles cross it), and tiles hit by the saucer or the boat (Seb said
the board).

### Props in the model, not in a list

A mesh named `<material>_<part>~<prop>` is one piece of a loose prop, and
every piece sharing a `~prop` is one rigid thing: `panel_tile~t00` … `t17`
(the eleven played and the seven in the rack), `panel_found~f0` … `f6`, and
on the studio island `~easel` (the A-frame, the canvas on it, its stretchers,
the tray's brushes and tube, the palette), `~table` (the table, the flat
canvas, the jar and its brushes) and `~lean` (the canvas on the ground
against the table's end). `Landmarks.tsx` reads the suffix, keeps every
geometry exactly where the file put it, and gives each prop two nested groups
— turned about the footprint's centre, offset by the physics. `matFor` strips
the suffix, so `panel_canvases~easel` still gets the painting shader and
`panel_found~f3` the settle. The material-name contract and the blockout-box
check are untouched (`fits` traverses now).

The two scripts split what they used to join. `board.py`'s tiles are one
object each, `easel.py`'s three canvases each carry their prop, and its
timber is joined per prop rather than per landmark. Rebuilt in the cloud
container with `bpy 4.5.13`: **board.glb 44 → 49 kB, 1464 tris; easel.glb 62
→ 65 kB, 2012 tris.** Both well under the landmark row. Draw calls: +25 on the
board, +7 on the studio.

**The found tiles.** The settle shader keys each tile on its own x and on the
ship's distance, and it does not know a tile has been knocked: one lying on
the grass twenty metres off would float back up to where it hung. So each
found tile is drawn twice — the file's geometry under the settle material,
and a copy with the shader's own transform at `w = 1` baked in
(`landedGeometry`, the CPU twin) under the plain tile material — and
`loose` picks which is visible. The physics may only have a found tile once
its `w` has reached 1, which `Detailed` computes each frame the same way the
shader does (`settled`). Change the shader and change both; no check can see
either.

### The wall

`WALLED` says which landmark shapes are a wall (the mine), and the band of
height the wall is read from: 0.02 to 1.2 m, the rock and the head-frame's
legs and not a strut crossing overhead. `Detailed` takes every vertex in the
band from the loaded model and `hull2d` makes one convex polygon of them —
so the adit gets a wall across its mouth, which is right for a surfboard.
Board against wall is spine against polygon: an end inside is pushed out
through the nearest edge, a spine nearer than the board's radius is pushed
out along the closest pair of points, the velocity's share into the wall is
reflected at `WALL_BOUNCE` 0.55, and that share is the bang.

### The knocks

Three one-shots in `Sound.tsx`, built once and gated like the voices, played
off `HITS` — a list `Ship` empties at the top of its frame and fills, read by
`Sound` later in the same frame, two in one frame a hair apart. A **tile** is
the board voice's own click, one at a time. **Wood** is lower and longer,
noise with a 96 Hz knock under it. **Metal** is five triangle partials at
ratios that are not harmonics of anything (1, 1.58, 2.27, 3.05, 4.1 × 185 Hz)
through a highpass, with the noise bed's own click on the front; the ring's
length and level are the hit's force. `KNOCK` 0.55 is the bus.

### Cost

`plateau.ts` and the two model changes are the whole of it. Canvas chunk:
not measured (no build here); the module is about 3 kB gz by eye and `Ship`
grew a hundred lines. Per frame at sea: one `PROP_SETS` loop of three
early-outs. Near an island with things moving: N props against the capsule,
N² / 2 disc pairs (N ≤ 25), one terrain read per moving prop.

### Verified

`npx tsc -b` clean on the device and in the container; `npm run check` green,
nine checks now. `plateau.check.ts` builds the mine's polygon from the real
`mine.glb` the way the browser does and rides a board at it on eight bearings
and from the side: never a frame inside, the approach speed reversed, a bang
over 0.5 each time. A tile hit square leaves along the board's heading at
1.2–1.45 × the closing speed and the board keeps 97% of its own; one clipped
leaves at an angle and spins; a row taken end-on moves at least three; a tile
pushed off the plinth ends 0.21 lower, on the ground under it to a
millimetre; one pushed off the island ends floating with its base at the
water; and five seconds later everything is back to the millimetre with
nothing loose.

Seen moving, at a frame a second under swiftshader, in `Claude outputs/`:
the surfer riding up onto the Scrabble board and across it with tiles
knocked off the far side (`plateau-board-*.png`); into the mine and off it,
twice, sliding along the wall (`plateau-mine-*.png`); through the studio,
easel one way and table the other, and a jump off the far edge
(`plateau-easel-*.png`). No assertion fired: the blockout-box check passed
on both re-exported models.

### Not verified

Frame rate with N² pairs running — trivially cheap on paper, unmeasured. How
far a tile *should* go, and whether `BOUNCE`, `GRIP` and `DRAG` are the
numbers; those are the feel and they are Seb's. The knocks on real speakers.
Whether a knocked found tile reads right in the moment it swaps from the
settle material to the plain one (same geometry, same colour; the warm tint
the settle adds is 30% and goes).

### Needs Seb

- Ride into everything and say what is wrong: too light, too far, too slow to
  tidy. Every number named above is one constant.
- Whether the easel should topple. A slider reads as a sled; a topple is a
  tilt axis, a pivot at the downhill feet and about forty lines.
- Whether the tidy-up should also wait for the visitor to leave: as built it
  runs under him if he stands still five seconds.
- The board's plinth rim: a wall to tiles, or not. Not, as built.
- The work is uncommitted. The two by-products of making it are deleted: the
  patch that brought the container's clone up to this checkout's HEAD was
  `git diff 71ed542 36d793d` and is reproducible from either end, and the
  fragment of this section was this section.

## A fourth project — Memojo, a ramp to leave by and a camera that watches it

Seb's brief: a new project in the world; its island carries a ramp the surfer
can ride and jump off, and a giant camera aimed at the end of that ramp; its
panel carries a summary of the Play Store description and links to both
stores. Asked, and answered: the two store links are **two new frontmatter
keys** with their own labels rather than a reused `site`; the lens **fires** —
a shutter when sound is on and a flash off the bloom pass — when the rider is
in the air in front of it; and FR and NL are written, unreviewed, and join the
pile.

The panel went through two shapes. It shipped as a **stub** — a condensed
store description saying in its own prose that the decisions were not written
down yet — and a day later became what it is now: the App Store's own
promotional line as the summary, and a **description of the app** in place of
a case study, because the source is private and there are no technical
decisions to publish. The second shape is the one to read below.

- [x] `src/content/projects/memojo.{en,fr,nl}.mdx` — the fourth project, at
      `pos: [24, 18]`, `order: 4`, `landmark: ramp`
- [x] `play` and `appStore` frontmatter keys, through `src/content.ts` into
      the case study's link row, with `linkPlay` and `linkAppStore` per locale
- [x] The ramp is ridden: `RAMPS` and `rampLift` in `src/plateau.ts`, read by
      `climb()` in `src/world.ts` and applied at the floor in `Ship.tsx`
- [x] The camera is a wall — its tripod only — and a lens: `LENSES`,
      `inShot`, and `WALLED` grown a `part` filter
- [x] `tools/memojo.py` builds `src/models/memojo.glb` — 1508 triangles, 71 kB
- [x] A shutter in `src/Sound.tsx`, and the lens's emissive in `Landmarks.tsx`
- [x] `src/plateau.check.ts` holds the shape, the file, the ride and the shot
- [ ] Judged on real hardware: whether the jump is the right size, whether the
      flash is a flash or a strobe, whether the shutter sits in the mix — Seb
- [x] The page is a **feature description**, not a case study — six sections
      off the two store listings, and a closing paragraph that says why this
      one is not a case study
- [x] FR and NL translated from it, and `workIntro` / `workDescription`
      reworded in all three: five projects now, and four of them case studies
- [ ] The FR and NL prose, and the six new or reworded UI strings — Seb

### The page describes the app, because there is no build to describe

The other four say what was chosen, rejected and cost. Memojo's source is
private, so that page could only ever have been a stub or a fake. It is
neither now: the summary is the App Store's promotional line verbatim, and the
body is six sections of what the app *does* — search in plain language, albums
that build themselves, the diary, phone-to-phone album sharing over local
Wi-Fi, private-by-architecture, and what is here and what is not. Every claim
in it traces to one of the two store listings. The two that do not are read
rather than copied: that indexing can be scheduled (from 1.2.24's "auto-run
scheduling options") and the first-launch walkthrough.

It closes by saying out loud that it is not a case study and why, because the
alternative is a page that quietly breaks the promise the work index makes.
That promise is reworded to match: `workIntro` said "Four case studies", which
was wrong twice over once Sudoku landed, and now says five projects, four of
which say what was chosen, rejected and cost, and one of which is closed
source and says what it does instead.

**The stack line was a guess and is not one now.** It read
`[Flutter, Dart, on-device ML, peer-to-peer sync]` — Seb's knowing assumption,
flagged here as the one line in the repo asserted on a public page with no
source behind it. With the page's whole premise being that the technical
detail is not ours to publish, the guess had to go with it: it is
`[iOS, Android, on-device, peer-to-peer]` now, and every item is stated on the
store pages.

### The jump comes out of the ramp, not out of a rule

`plateau()` already gave the board a floor and gravity over it. A ramp is
therefore only a floor that climbs — `RAMPS.ramp`, a run 3.9 long that rises
1.55 — and the whole of the launch is one line at the clamp that holds the
board on that floor: `hullVel = max(hullVel, 0, up)`. A floor coming up under
a board carries the board with it, so by the lip he is already going up at the
run's own rate; past the lip there is no floor left and he keeps it. Nothing
anywhere says "launch".

The slope is what makes that a number. It comes on over the first 0.28 of the
run and is constant after it, so the foot is a curve the board meets without a
step and the lip is a straight line it leaves by. A smoothstep — the obvious
first shape — is flat at *both* ends, and a lip with no slope on it is a ledge
to fall off. What that gives, measured in node:

| Speed | Off the lip | Air over the lip | Comes down |
|---|---|---|---|
| 5 (drifting) | 2.24 up | 0.28 m | 4.4 m past the lip |
| 7.5 (cruise) | 3.39 up | 0.64 m | 8.4 m past — in the water |
| 9 | 4.08 up | 0.93 m | 11.4 m past |
| 13 (boost) | 5.93 up | 1.98 m | 21 m past |

So at cruise he clears the island and lands in the sea, and at full sail he is
most of two metres over a lip that is already 1.55 up. Space on the way up is
added to that the way it is anywhere else.

**`rampLift` is analytic, and that is not a detail.** The first version read
the lift as a frame difference — how far the floor had come up since last
frame — which is the same number on a ramp and *turns every beach in the world
into a kicker*, because a beach also rises under a board doing nine units a
second. Read as slope-times-speed and confined to a ramp's own deck, the three
existing islands ride exactly as they did. `plateau.check.ts` holds both
halves: the ramp launches him, and the same line at the same speed with the
ramp taken out never hands him anything upward.

### The deck the board rides and the deck the eye sees are one curve

`RAMPS.ramp` in `src/plateau.ts` and `RUN` in `tools/memojo.py` are the same
profile written twice, in two languages, which is exactly the kind of pair
that drifts. So the check reads `src/models/memojo.glb` back and asserts the
deck mesh's own vertices sit on `deckAt` **to a millimetre at all 25
stations**. Change either side alone and `npm run check` fails. It is the
first time a check in this repo has held a model's *surface* rather than its
extents, and it is the only reason writing the numbers twice is safe.

### The wall had to learn which meshes it is made of

`WALLED` was a height band, and the hull of everything in it. That works for
the mine, whose every vertex is rock. Here the tripod's legs and the ramp's
own deck stand in the same band, and a convex hull round both is a polygon
that swallows the ramp — the island would have become unridable the moment the
model loaded. So the entry is `{ band, part? }` now, and `WALLED.ramp` names
`frame_tripod`: the wall is the hull of three legs, which is a triangle, and
the ramp is not in it. The model puts all three legs and their braces in one
object for that reason. It is the same `<material>_<part>` convention
`matFor` already reads, used for a second purpose rather than a second
convention.

### The lens

`LENSES.ramp` is a point, a direction, a cosine and a reach — (0.95, 2.62,
-0.30) looking down (-0.574, -0.092, -0.814), 26 degrees of half-angle, 13
units. `inShot()` does the world-to-landmark transform itself, so `Ship.tsx`
holds no second copy of it, and the check can aim it at a rider who is not
there. It fires when the rider is **off the deck** and inside the cone, which
in practice is about half a metre past the lip: at the lip itself he is 0.80
against a cone of 0.90 and the shutter holds.

`SHUTTER_GAP` = 1.1 s is what makes it an event rather than a level — one
crossing is one photograph. `FLASH` in `world.ts` is the age of the last one,
decayed to a uniform in `Landmarks.tsx` over `FLASH_FOR` = 0.16 s. The lens
declares **no emissive at rest**, so it costs the bloom pass nothing until it
goes off; `Post` blooms the emissive buffer at threshold zero, so when it does
go off it is the only real light source in the world. Under
`prefers-reduced-motion` the flash is zero and the shutter still sounds, which
is the same trade the settle and the spray already make.

The shutter itself is two clicks 55 ms apart — mirror and front curtain
together, rear curtain behind them — over a lowpassed 128 Hz body. One click
is a switch; two clicks that far apart are a camera.

### The island moved 2.8 units after the first screenshot

`pos` was `[24, 18]`, and it was `[22, 16]` for an hour. At 22,16 there were
4.1 m of water between its shore and Scrabble's, against 6.6 m at the tightest
existing pair, and the minimap drew M and S as two discs touching. Moved out
along its own bearing: 6.3 m now, which is the family it belongs to, and the
two letters come apart. Nothing else changed — the waypoint moved with it and
both composition asserts still hold (`pos[0] > waypoint[0]`,
`pos[1] < waypoint[1]`).

### Sizes

The model is 1508 triangles and 71 kB — a twentieth of the landmark triangle
budget and a quarter of its size budget, before any packing, because it is
eight boxes, four cylinders and one extruded curve. The canvas chunk is 467 kB
gz against a 600 kB budget and the first route is 128 kB gz against 200,
both measured on a real `npm run build` in the container. The whole world is
2.33 MB compressed against 3.

### Not verified

Everything that needs a screen. The jump's *feel* — 0.64 m at cruise is a
number, not a judgement. Whether the flash reads as a camera or as a glitch,
and whether 0.16 s is too long at 60 fps. Whether the shutter cuts through the
sea. Whether a landmark that looks *at* the visitor is pleasant or unnerving
from the water. And whether the ramp wants a second approach — as built there
is exactly one line onto it, up the island's +Z beach.

### Needs Seb

- The FR and NL prose, the two store-link strings and the reworded
  `workIntro` / `workDescription`, unreviewed like the ten before them.
- Whether `iOS · Android · on-device · peer-to-peer` is the right meta row, or
  whether the toolchain should be named after all. Nothing in the row is a
  guess any more; naming Flutter would be one word and a decision.
- Ride it and say whether the jump is right. `RAMPS.ramp.h` and `.ease` are
  the two levers; `SHUTTER_GAP` and `FLASH_FOR` are the other two.
- The work is uncommitted, and the folder it was written in has no
  `node_modules`, so `npx tsc -b` and `npm run check` were run on a throwaway
  copy in the container, on a real `npm install`, along with `npm run build`.

## A fifth project — Sudoku Solver, a tray where the fourth grid would have been

`https://github.com/Shambels/sudoku`, 2019: two solvers for the same puzzle,
one Python and one in a browser, six commits, the last of them called "Transfer
Lenovo 330s". It is the oldest thing on this site by seven years and the only
one whose case study is mostly about what is wrong with it.

### The page says where the code is wrong, and what the fix is

Seb's call, and it is the one that made the page worth writing. The three
defects are read out of the source and named: neither version returns a success
value, so both keep walking the tree after they have solved the board and the
JavaScript leaves the *last* solution on the screen rather than the first; the
JavaScript's scan for the first empty cell `break`s only the inner loop, so it
recurses on whichever empty cell the outer loop last overwrote `i` and `j`
with — which still terminates, still returns correct grids, and is exactly why
nobody noticed; and the solve runs on the main thread behind a "Wait for It…"
the browser never gets an opportunity to paint. Each one is given its fix in a
line. The Python version gets the second one right, and what saves it is
`for … else: continue` / `break` — two languages, one algorithm, and the
difference between them was not the algorithm. That is the sentence the page
exists for.

Nothing in the repository was changed. Leaving the defects and pointing at them
is the position, and the page says so. *(That held until September 2026, when
Seb fixed all three and added an optical reader — "The sudoku was fixed" at the
end of this file has what changed and how the page was rewritten. The position
above is not abandoned; it is what the rewrite ends on.)*

### A second square board of blank tiles, which is the whole difficulty

Scrubble is already a 15×15 grid of blank tiles on a plinth. Built the same way
this would be one landmark seen twice, and two discs of the same size on the
minimap. So the two are separated by the thing a sudoku has and a crossword does
not — **structure in the holes**. Scrabble stays a flat plate with its grid
painted on by a shader and tiles standing on it; this is a *tray*: a lattice
standing 30 cm off the plinth with eighty-one wells sunk into it, thirty-one of
them holding a tile and fifty left open. Scrubble reads as things on a surface,
this reads as holes in one.

Tiles are blank here for the reason they are blank there (invariant 2). What
makes it a sudoku rather than a nine-by-nine anything is the line weight: a
three-by-three divider is `BOX_RIB` 0.10 against a cell line's `RIB` 0.035, and
it stands `BOX_PROUD` 0.03 taller as well. Wider alone was not enough, and the
render is what said so — from the air the two weights read, but from the deck,
which is where the rider is, every line is the same edge until one of them
stands up. `Claude outputs/sudoku-approach.png` is the frame that settled both
that and the stacks below.

### The puzzle is the repository's, and the relief is the solver's first move

The board is not invented. It is the position hard-coded into `main()` in the
repository's own `sudoku.py` as eighty-one separate assignments: 31 clues, 50
open cells, one solution (checked). `CLUES` and `DIGITS` in `tools/sudoku.py`
are that board written twice, as a mask and as digits, and `main()` asserts they
are the same board before it builds anything.

And one thing is derived rather than drawn: **an open cell's well is as deep as
the cell is open.** `candidates()` is the repository's own `possibleEntries`,
counted instead of returned — how many digits could legally still go in that
cell on the starting position. It runs 2 to 6 across this board, and that count
is the well's depth, `WELL_MIN` 0.12 to `WELL_MAX` 0.24. So the relief across
the tray is the puzzle's own constraint, which is to say it is the first thing
the solver in that repository computes, and the only thing about a solver that
has a shape at all.

`Landmarks.tsx` shades the well floors by that depth and by nothing else: read
`positionLocal.y` back off the floor it is drawing and mix from `dark` at the
bottom of the deepest well to half the tray's own colour at the top of the
shallowest. A nearly-decided cell sits almost level with the lines and takes the
board's colour; one with six candidates left is a pit. No digit is written
anywhere, and nothing generic is: this is the fourth shader in the world and the
fourth to come out of what its project does.

### The clues do not move, and that is thirteen props instead of forty-four

A tile seated in a well is held by the well. So the thirty-one clues are one
fixed mesh (`panel_clue`, no `~prop`) and what is loose is what has not been
placed: six stacks and seven tiles lying flat on the plinth's border, fifty in
all, one for every open cell. A stack is one mesh and therefore one rigid thing
to `plateau.ts` — the board sends the whole column skidding rather than
scattering it, which is the decision this world already made about a table that
will not topple. `DECKS.sudoku` is `{ half: 2.45, h: 0.21 }`, the same plinth
Scrabble has, so the island rides exactly as the other three do.

`plateau.check.ts` gained the assert that holds all of that together: read
`sudoku.glb` the way `Detailed` reads it, and every one of the thirteen props
must stand at exactly the deck's height, over the deck, and clear of the tray —
because `Landmarks` gives each prop a `rest` of `GROUND + deckAt(...)` and then
treats that as the floor under it. A tile modelled a centimetre off floats or
sinks the first time it is touched, and nothing in the browser would say so: a
prop at rest is drawn exactly where the file put it.

### Where it went, and why the stacks are there at all

`pos [-19, 27]`, `waypoint [-22, 30]`, `radius 5`, `size [5.4, 1.8, 5.4]`. The
tightest gap is 23.0 units to Scrabble against 20.0 needed by the mooring
circles, which is the roomiest of the three candidates that passed, and the
composition asserts hold by construction. It is the far side of the world from
Memojo, and beyond Scrabble from the spawn beach.

The stacks are not decoration. Scrabble's own note says it: a board is flat, the
saucer hovers at 0.45, and a landmark 40 cm tall is a rug flown over. Scrubble
solved that by hanging seven tiles in the air; doing that again would be the
same trick twice, so here the height is the fifty tiles that are not down yet —
six columns, no two the same, 9 / 7 / 8 / 6 / 7 / 6, the tallest 1.56 m. The
first build had five equal columns in a row down one side and read as a
colonnade; varied, split across two sides, and jittered a centimetre and three
degrees a tile, they read as a job half done.

### The minimap ran out of letters

`scrubble` and `sudoku` are both S, and the disc on the map is the slug's first
letter. Two identical discs on the one thing whose whole job is to be the way to
a project is worse than a busier disc, so `LABEL` in `MiniMap.tsx` now takes as
many letters of the slug as it takes to be unambiguous — SC and SU here, one
letter for the other three — with a dev assert that the labels are still
distinct and a `[data-wide]` rule that brings the type down rather than growing
the tap target. Derived from the slugs, so a sixth project starting with an S
gets three letters instead of a collision.

### Sizes

5,516 triangles and 183 kB, 41 kB gzipped — a fifth of the landmark triangle
budget and a seventh of its size budget. The world's models are now 2.31 MB
gzipped against 3 MB (gzip of each `src/models/*.glb`, summed). The canvas chunk
is 467 kB gz against 600 and the first route 147 kB gz against 200 — the three
new MDX files are most of the 19 kB the first route gained, because the content
module carries every project's prose in every locale.

### Verified, on a throwaway install in a copy of the folder

`npx tsc -b` after `react-router typegen`, all eight checks in `npm run check`,
and a real `npm run build` — 15 project routes prerendered, five slugs by three
locales. The model was built and rendered by `tools/sudoku.py` and the three
preview views looked at; the box gate, the triangle gate and the floor gate in
`landmark.py` all pass.

### Not verified

Everything that needs a screen, as usual, and one thing more than usual: **the
landmark has never been seen in the world.** The Blender previews are flat grey
under a hard key, which is where the line-weight decision was made and where it
stops being useful — whether the wells read as holes under the golden-hour sun,
whether the depth shading reads as relief or as dirt, and whether a tray of
dark pits sits well beside the isle's turquoise are all things only the real
renderer can answer.

### Needs Seb

- Look at it in the world. The two levers are `WELL_MIN`/`WELL_MAX` (how much
  relief) and the `mix` in the `wells` material (how much the shallow end
  lightens). The blockout and the model share `SU_*` in `Landmarks.tsx` and
  `tools/sudoku.py`, and those are written down twice on purpose.
- The stacks against the sun. Six columns up to 1.56 m will throw six shadows
  across the tray, and the sun is astern and to port.
- The FR and NL prose, unreviewed like every translation before it — and this
  one is longer than most, because the page is an argument.
- `year: 2019` and `stack: [Python, JavaScript, HTML, CSS]` are read off the
  repository rather than guessed, unlike Memojo's.
- The work is uncommitted.

## The sudoku is a hologram — the tray replaced, and the puzzle drawn as light

**This replaces a committed look.** "A fifth project" above argued a tray —
eighty-one wells sunk into a lattice, a well as deep as its cell had
candidates, and fifty loose tiles stacked on the plinth for height. It was the
right argument for keeping a second grid off Scrabble's board and it was never
seen in the world, and when it was, from the deck, the relief that separated
the two boards read as one dark plate beside a light one. Seb's call: the
tray goes, the plinth stays as a projector, and the puzzle is drawn — digits,
in the canvas, as rain that settles into the board.

### What a visitor sees

A square panel 3.6 m on a side standing 0.3 m off the plinth, its plane a
little behind the deck's centre, a puck on the deck in front of it with a lit
disc on top and a faint fan of light running from the puck to the panel's
foot. From across the water the panel is green rain: thirty-six columns of
small digits falling at their own speeds, a white head on each stream, a tail
dimming behind it, every slot's digit changing on its own clock. Inside the
radius — the same signal that opens the reading panel — the rain settles cell
by cell in the order the repository's solver scans them, row-major from the
top left, into the board hard-coded in its `main()`: a clue is one large steady
digit, an open cell is small and dim and keeps cycling through the candidates
it has left, so a cell with two flips and a cell with six walks through six.
The lattice draws itself in under the settle, thin between cells and thicker
between boxes, the tray's two weights kept. Over all of it a hologram's
scanlines, a slow rolling band, and edges that fade rather than cut. Walk
away and the cells let go in the same order.

Under reduced motion the clock does not run and `reveal` is pinned at 1: a
lit, static, resolved grid.

### Where the line is on invariant 2

Digits are drawn into the canvas, and that is deliberate rather than an
oversight. They are the puzzle — the repository's input, a picture of it,
the same thing the well depths were drawn the other way up — and not a word
of the case study. Nothing a screen reader needs is on the panel; every
sentence about the project is in the MDX. If the puzzle itself should be
readable, the place for it is a `<pre>` in the case study, not a change here.

### The puzzle moved to where the shader reads it — `src/sudoku.ts`

The board left `tools/sudoku.py`, which no longer needs to know it, for a
pure module with no three in it: `PUZZLE` and `BOARD` (the repository's
position, 31 clues, 50 open); `candidates()`, which is the repository's
`possibleEntries` ported a second time, returning the set this time because
the shader cycles through it where the tray only counted it; `solve()`, the
same backtracking search with the three defects the case study names taken
out — it returns on success, it takes the *first* empty cell, and it is a
function that returns rather than one that paints — in twelve lines; and
`table()`, the bytes of an 81 × 7 texture, the clue on row 0 and six flicker
slots above it holding that cell's candidates repeated round.

`src/sudoku.check.ts` is the tenth check: 31 clues and 50 open; every clue
consistent with every other; every open cell with 2..6 candidates and every
count in that range present, which is what the tray sank its wells by; the
fixed solver finds exactly one solution, keeps every clue, and every cell of
it is forced; the scan's first move is cell 0; and every slot of the texture
is drawn from its own cell's candidates and covers all of them.

### The shader — one material, keyed by the `holo_` prefix

No font and no atlas asset. The nine glyphs are nine 3×5 bitmaps as
fifteen-bit constants, written at load into a 27×5 R8 texture with nearest
filtering; a glyph is one fetch. The puzzle is `table()` in an 81×7 texture; a
cell's digit is one more. The flicker slot is `1 + floor(t·f + phase) mod 6`,
so there is no loop and no bit arithmetic in the fragment — the same graph
on WebGL2 and WebGPU. About ten fetches a fragment on one quad.

The glb carries no UVs, as no landmark's does, so the panel's `u, v` are read
off `positionLocal` against `HOLO` in `Landmarks.tsx` — the panel's side, its
plane and its foot, mirrored from `tools/sudoku.py` — and `u` is flipped on
the back face so the digits read the right way round from both sides. The
blockout's quad is therefore the same quad, translated to the same place,
with the rain already on it while the file is on the wire.

`MeshBasicNodeMaterial`, black, additive, double-sided, no depth write, and
everything it shows in the emissive so the bloom — which is off emissive only
— gives it its halo for free. `emissiveNode` is read by every node material's
lighting setup and typed only on the standard one, so that assignment is the
one narrow cast in the file. The material is one object shared by both
material sets: the proximity tint is for things the sun lights.

One thing found on the way: three's TSL `hash` reads its seed as an integer.
The prototype seeded it with fractions of a column index and would have given
neighbouring streams the same speed; every seed in the shipped graph is an
integer — the slot's index, the cell's index, and the tick.

`reveal` is one uniform, ramped in `useFrame` from whether the sudoku is the
landmark that is `near`: up over 3 s, down over 1.5 s, one number both ways
like `RIDE.land`. Per cell the settle weight is
`smoothstep(t0, t0 + 0.35, reveal · 1.35)` with `t0 = index / 81`, so the scan
order is the reveal order.

### The model — `tools/sudoku.py` is a different script

A plinth, a puck (`frame_emitter`), the lit disc on it (`holo_eye`), the
panel (`holo_panel`, one quad, wound to face +Z) and the fan (`holo_cone`,
one quad from the puck's top to the panel's foot, faded along its length in
the shader). 484 triangles, 20.6 kB, 5.6 kB gzipped, against the tray's
5,516 and 183 kB. The box gate is `size: [5.4, 4.2, 5.4]` now — the panel's
top is at 4.11.

Nothing on the island is loose any more. The fifty tiles went with the tray,
`DECKS.sudoku` stays so the deck rides as the other two do, and the board
goes straight through the light. The sudoku case in `plateau.check.ts` turned
around: it used to hold thirteen props to the deck, and now holds that there
is no `~prop` in the file, that `holo_panel` is one quad of exactly
`HOLO.side` in the plane `HOLO.z` standing on `HOLO.foot`, that the fan runs
from `HOLO.z` to `HOLO.emitZ`, and that the puck stands on the deck — because
the shader derives the cells from those numbers and a quad that moved would
put every digit in the wrong cell with nothing in the browser to say so.

### It can be pierced

Seb's call, the same day: the board rides straight through the light, so the
light should know. Where the hull goes through the panel the cells it passes
through are scrambled — back to rain — while the rest of the board stands;
they stay rain while the hull is in the plane and for a moment after, and
then the rain settles again, cell by cell in the solver's scan order across
most of a second, and the board is whole — mending behind the rider as he
leaves it rather than waiting for him to be gone.

The arithmetic is in `src/sudoku.ts` because it is arithmetic: `pierce()`
takes the hull's position in the panel's plane as a standing capsule
(`PIERCE.r` 0.45 round, `h` 1.9 up from the hull's origin — a man on a board,
near enough, and a saucer through its middle) and writes a strength into
every cell it reaches, 1 inside and feathered to 0 over `soft` 0.3 beyond,
stamping the time; `holes()` turns strength and age into the byte the shader
reads — full for `hold` 0.6 s after the last touch (2 s at first; Seb
wanted the mending to start sooner), then down over `resettle`
1.5 s, later by `stagger` 0.8 s × the cell's scan index — and clears a cell
once it has closed so the next touch is fresh. `sudoku.check.ts` holds it: a
hull on the deck at the middle scrambles the bottom of the middle column,
reaches the middle row, feathers the one over his head and does not touch
the one above that; a hull beside the panel touches nothing; a touched cell
is rain at once, still rain a hair before its hold is up, half-settled
halfway through, closes in scan order against the cell under it, and leaves
nothing behind.

`Landmarks.tsx` runs it in the same `useFrame` as the reveal: the hull
(`SHIP.pos`, which carries altitude) into the sudoku landmark's frame,
`pierce` when it is within `PIERCE.reach` 1.0 — half the board's length — of
the panel's plane, `holes` every frame into an 81 × 1 byte texture that is
uploaded only while something is open and once more to clear. The shader
takes the lesser of the scan settle and `1 − hole`. One thing worth knowing
about the lookup: the settle's `idx` is mirrored on the back face so the
board reads from behind, but a hole is a hole from either side, so it is
looked up by the cell's *place* on the panel — the front-face column — and
not by `idx`. `PANEL` (side, plane, foot) moved into `sudoku.ts` on the way,
so `Landmarks.tsx`, the piercing and `plateau.check.ts` now read one copy
and only `tools/sudoku.py` mirrors it.

Under reduced motion nothing pierces: the panel is a static resolved grid,
and a patch of frozen rain in it would be a patch of noise. No sound on the
crossing — it is light — which is a decision Seb may want to revisit.

`Claude outputs/sudoku-hologram-pierced.png` is the resolved panel with a
hull held standing in it at the deck, just right of the middle: a column of
rain from the foot up to the middle row, feathered at its edges, the rest of
the board intact. Taken with the same headless WebGL2 run as the other two
frames, the hull's position scripted in a scratch patch that did not ship.
The hold and the re-settle are held by the check, not by a frame — at one
frame a second nothing here can be seen as motion.

### Sizes

Canvas chunk 469 kB gz against 600 — up about 2 kB for the shader and the
puzzle module, and a few hundred bytes more for the piercing. First route unchanged. The world's models sum to 2.39 MB gz
by gzip of each `src/models/*.glb` (the earlier figure was measured with
the tray at 41 kB; the sudoku is 5.6 kB now, so the world is 35 kB lighter
than it was).

### Verified, on a throwaway install in a copy of the folder

`npx tsc -b` after `react-router typegen`, all ten checks in `npm run
check`, and a real `npm run build` — 15 project routes prerendered. The model
was built and rendered by `tools/sudoku.py` with `bpy` 4.5.13 and the three
preview views looked at; the box, triangle and floor gates pass.

And, for the first time for this landmark, **it was seen in the world**: the
dev server run headless in Chromium on SwiftShader, which is the WebGL2
backend at one frame a second. `Claude outputs/sudoku-hologram-settled.png`
is the deep link `/en/work/sudoku`, the ship parked at the waypoint on the
far side, the panel fully resolved and read from its back face: row 0 is
`_ _ 8 7 3 4 1 6 _`, row 4 is `_ 2 _ 5 _ _ 9 1 3`, every clue in its cell
and the right way round, the candidates dim between them, the lattice's two
weights showing, the eye lit under it. `Claude outputs/sudoku-hologram-rain.png`
is the same view with the settle held at zero: thirty-six streams of digits
with heads and tails. Both frames are through the bloom.

### Not verified

WebGPU. SwiftShader has none, so the graph has only compiled to GLSL here;
nothing in it is backend-specific — `frontFacing`, `hash`, two texture
fetches — but the WGSL side has not been run. Frame rate, as ever: one quad
and ten fetches should be nothing, and SwiftShader has no opinion. The settle
as motion: at one frame a second the ramp jumps rather than runs, so the
3 s / 1.5 s and the scan-order reveal have been seen as end states, not as
an animation.

### Needs Seb

- Look at it in the world, on hardware, and on WebGPU. The levers are all in
  `HOLO` in `Landmarks.tsx`: `glow` (how much of the panel reaches the bloom
  — the whole panel is emissive, and on SwiftShader it reads bright), the
  three greens, `cols` and `tail` for the rain, `flicker` for the open cells,
  `settle` and `HOLO_UP` / `HOLO_DOWN` for the resolve.
- Whether the settle should be the scan order or a random sprinkle — the
  scan order is the case study's own point, but it is a judgement.
- The piercing on hardware: `PIERCE.r` and `h` (how big a hole the rider
  makes), `hold` and `resettle` (how long it stays open and how fast it
  closes), and whether the crossing wants a sound.
- Whether the fan of light is worth its pixels, and whether the eye should
  be brighter than the panel or dimmer.
- Whether a plinth deck with nothing on it but a puck still reads as a
  landmark to ride over, or should shrink.
- The work is uncommitted.

## The camera moved, and it prints

Memojo's island was rearranged and its camera now gives you the photograph.
Three things, in the order they had to happen: the ramp went out to the edge
of the plateau on the side the rider comes from; the camera went round to the
far side of the lip, out to his right, looking back across the arc instead of
along it; and the shutter, which used to be a click and a glow, now also fires
a flash and feeds a print out of a slot under the body.

**This replaces the committed arrangement of the fourth landmark.** Nothing
about the run's own shape changed — same 3.9 of length, same 1.55 of rise,
same `ease` — but everything about where the two things stand did, and the
landmark's `size` frontmatter with it: `[5.4, 4.0, 4.2]` is now
`[6.2, 3.2, 7.2]`, because the machine is no longer beside the ramp, it is
behind it.

### The ramp is at the edge, and 4.1 is what "the edge" means

`RAMPS.ramp.foot` was 2.9 and is 4.1; the lip follows it from -1.0 to 0.2.
The number is not a taste: the island's flat top runs out to 0.52 of its
radius, bent by `rim`, and on this island's bearing that is about 4.5 on the
run's centre line and about 4.0 at the outer edge of the deck. At 4.1 all
three corners of the foot are on ground `profileAt` calls flat, so the model's
own floor can sit at y 0 the full width of the deck. At 4.6 the outer corner
is 5 cm down the beach and the foot floats. `plateau.check.ts` holds both
halves of that — every corner flat at the foot, and half a metre further out
not flat, so the claim "at the edge" is a measurement and not a word.

The ride is unchanged where it matters and better where it does not: off the
lip at 4.0 up, 0.88 over the lip, down in the water 11.1 past it. He still
lands in the sea rather than on the grass, which is the assert that was
already there.

### The camera stands past the lip, and that is what gets his face

It was at (0.95, 2.62, -0.30) looking down (-0.574, -0.092, -0.814) — on the
approach side of the ramp, aimed the same way the rider flies. Two things
were wrong with that and the second is the one that matters. It stood in the
way: the tripod was between the water and the foot on the only line onto the
deck. And it photographed his back.

It is at (1.45, 2.45, -2.2) now, looking (-0.9416, 0.3013, -0.1506): past the
lip, 2.5 out to the rider's right — the run climbs the landmark's -Z and a
rider facing that way has +X on his right — and turned back across the arc.
The clearance from the flight line is 2.7 m at the nearest tripod foot, and
every foot, the body and its back plate are on flat ground.

The face comes out of the stance rather than out of the aim. `tools/surfer.py`
puts the trunk across the board, facing the board's -X — he rides regular and
the toe side is where he looks — and the board's -X on this heading is this
side of the island. So a camera that stands to his right and looks across at
him is square to his chest. `GAZE` turns his head a further 24 degrees toward
it. Turning the machine round was not enough on its own; standing it on the
correct side of the man was the whole thing.

### The cone is the timing, and there is still no rule

`Ship.tsx`'s condition is what it was — in the air, in the cone, and
`SHUTTER_GAP` since the last one. What changed is that the cone no longer
contains the deck. A rider standing on the lip is 61 degrees off the axis
against a 26-degree cone; halfway up the run he is further out still; at the
foot he is nowhere near it. The first frame that can fire is therefore one
with air under the board, and the simulation says where: 2.2 m past the lip,
0.69 m over it, near the top of the arc. `plateau.check.ts` rides the real
ramp and asserts both of those, and separately asserts that the four places a
rider can stand on this island are all outside the cone.

That is the second time on this landmark that pointing something somewhere has
done the work a rule would have done badly. The jump is the floor's slope, not
a jump rule; the photograph is where the lens looks, not a wait-for-it rule.

### The lens's own height was 45 cm out, and now it is not

`Lens.y` was read as a world height while `x` and `z` were landmark-local, so
the cone's mouth sat 45 cm below the glass the model draws. It never mattered
while the lens was only a trigger. It matters the moment a *camera* stands at
that point and hands back a picture, so `y` is landmark-local like the other
two, `inShot` subtracts the landmark's floor, and `GROUND` moved from
`world.ts` to `plateau.ts` — re-exported from `world.ts`, so nothing that
imports it changed — because the file that has to tell a local height from a
world one is the one node can load. The check aims a point at the glass itself
and asserts it is in the cone's mouth.

### The flash

In-world, and only in-world: a much brighter lens, a beam, and a light.

- The glass's emissive went from 3.2 to 9 on the same `flashLevel` uniform.
  It still declares nothing at rest, so it still costs the bloom pass nothing
  until it goes off.
- The beam is a cone mesh from the glass down the lens's own axis, 4.6 long
  and the cone's own half-angle wide, additive, brightest at the glass and
  gone by the far end. No emissive, so `Post` never blooms it — the halo is
  the lens's and this is the air in front of it.
- The light is a `pointLight` at the glass at 45 W with quadratic decay, which
  is about twice the sun at the range the rider is photographed from and
  nothing at all by the time it reaches the water. It is what puts the flash
  on *him* rather than only on the camera.

`FLASH_FOR` is still 0.16 s and reduced motion still gets none of it.

### The photograph is a real photograph

`src/Shutter.tsx` is new, and it is the one thing in this world that renders
the world twice. A `PerspectiveCamera` sits at `LENSES.ramp`'s own point
inside the landmark's own group — not at a copy of it computed somewhere else
— and on the frame the shutter fires, one frame is rendered through it into a
512-square target. That is a render pass, which the plan says to ask about
first; it was asked about and it is bounded: one extra scene render per
shutter, never oftener than `SHUTTER_GAP`, and nothing at all in between.

Two things it took two goes to get right, both of them visible in the picture
rather than in any assert:

- **Far plane.** At 420 the sky dome — a 520-unit sphere about the origin —
  was clipped, and the first photograph came back with a perfectly round dark
  hole in the sky the shape of the far plane. 1400 now.
- **Half float.** The target holds *linear* radiance, because the card is
  drawn back into the same scene and `Post` tone maps the whole frame at the
  end. Eight bits clipped the sun off the water before the picture ever
  reached the paper.

The lens's `frame` — half the angle of what it takes in — is 0.76 rad, wider
than the 0.45 of the cone it fires on. That difference is the margin round the
rider: the cone's edge is where the shutter goes, so a frame the same width as
the cone would put him on the edge of every picture. At 0.76 he sits about a
third of the way out from the middle, against the sky, with the sea and the
far isle under him. `Claude outputs/memojo-photograph.png` is one, taken in
the browser and tone mapped the way the card tone maps it.

### The print

A card fed out of a slot under the body, blank, developing as it comes, left
hanging until the next shot pulls it back in and puts a new one out.

`PRINTS.ramp` in `plateau.ts` is where the slot is, how big the card is and
how long both take; `printAt` is the two numbers a frame needs. The feed is
linear because a roller is a motor at one speed; the development is a
smoothstep because a chemical is not. Out in 2.4 s, up between 0.7 and 3.2, so
the picture is still arriving after the card has stopped.

The card is a quad hanging from its own top edge, so scaling it *is* feeding
it out, and it reads the picture at the height the paper has reached — which
is what makes it come out bottom-first the way a print does. A polaroid's
shape falls out of three numbers: a square picture, a thin border on three
sides, and whatever is left at the foot. The back of it is paper, not a
mirrored picture (`frontFacing`).

**It is 1.20 wide**, four fifths of the body it comes out of, which is what
Seb asked for and as wide as a print can be before it is a poster. The height
is the machine's to give: the slot is 1.54 over the plateau — the body's
front-bottom edge is the highest point on it with nothing but air underneath —
so a card that wide at a Polaroid 600's 1.22 proportion would end 8 cm off the
grass. 1.36 is where that landed: squarer than a real polaroid, with a foot a
fifth of the picture rather than a quarter, hanging 18 cm clear. The check
holds both ends of it — at least four fifths of the body, and not into the
ground — so the next person to widen it has to answer the same question. The
mouth in the model widened with it, 0.92 to 1.32.

**And the picture was upside down.** A render target's first row is the *top*
of the frame rendered into it and a texture's v = 0 is the bottom of whatever
samples it, so the first prints came out of the machine with the rider's head
at the foot of the card. One `oneMinus` on the v it reads. Worth writing down
because it is not a backend quirk: it was reported on WebGPU and then seen on
WebGL2 in the container, so the flip is unconditional and a `isWebGPUBackend`
test here would have been wrong on half the machines that run this.

`tools/memojo.py` cuts the mouth and its two rollers at the body's own
front-bottom edge — the lowest point of the face the lens is in, and the one
place on the machine with nothing but air under it — and `plateau.check.ts`
reads `dark_slot` back out of the .glb and holds it to `PRINTS.ramp` to a
centimetre, exactly as it already holds the deck to `deckAt`.

It faces where the camera faces, which is where the photograph was taken from.
A rider in the air and anyone standing off the end of the run sees the
picture; from the waypoint, where a deep link parks you, you see the back of
the card and the machine that made it. `Claude outputs/memojo-print.png` is
the card hanging in the world, seen from the waypoint with the card turned
round for the look, because from that side it is white paper.

Under reduced motion there is no flash, no beam and no feed: the print is
simply out and developed. The shutter still sounds, as it always did.

### Sizes

The model is 1592 triangles and 77 kB, against 1508 and 71 kB before the slot
and the rollers — a twentieth of the triangle budget and a quarter of the size
budget. `Shutter.tsx` is 238 lines and the canvas chunk went from 467 to
470 kB gz against 600; the first route is unchanged at about 145 kB gz against
200. The render target is 512 square at half float, 2 MB of video memory, and
it exists whenever the ramp landmark is mounted.

### Verified, on a throwaway install in a copy of the folder

`npx tsc -b`, all ten checks in `npm run check`, and a real
`npm run build` — 15 project routes prerendered. The model was rebuilt and
rendered by `tools/memojo.py` with `bpy` 4.5.13 and the three preview views
looked at.

And it was **seen in the world**: the build served and driven headless in
Chromium on SwiftShader, which is the WebGL2 backend at about a frame every
ten seconds. The shutter was fired from a temporary key in that copy — at one
frame per ten seconds there is no driving a rider up a ramp — and the capture,
the target read-back, the card and the flash were all watched through it. The
two pictures cited above came out of that run.

One thing was fixed on the way in that belongs to nobody's feature:
`src/sudoku.ts` had a stray `g` at the start of line 115, committed, which
made every check after `locales` fail to parse. One character.

### Not verified

WebGPU. SwiftShader has none, so the capture has only been run through the
WebGL2 path — `setRenderTarget`, `render`, `setRenderTarget(null)` around
`Post`'s own pipeline. Nothing in it is backend-specific and three's WebGPU
backend takes the same three calls, but the WGSL side has not been run, and
this is the one change in the world that touches the renderer rather than a
material.

Frame rate, for the same reason: the cost is one scene render at 512 square,
at most once every 1.1 s, and SwiftShader has no opinion about what that
costs on a 2022 laptop.

And every judgement: whether 45 W is a flash or a floodlight, whether 0.16 s
still reads now that there is a beam, whether 2.4 s is the right speed for a
print, whether the picture wants the ramp in it (at 0.76 rad it does not —
the lip is 55 degrees off the axis), and whether the card should face the
camera's own direction or the approach.

### Needs Seb

- Ride it. The levers: `LENSES.ramp.frame` (how much the picture takes in),
  `.cos` (when it fires), `FLASH_WATTS` and `CONE_GAIN` in `Shutter.tsx`
  (the flash), `PRINTS.ramp.out` and `.dev` (the print's two speeds).
- Whether the print should hang until the next shot, fall on the grass as a
  loose prop, or fade. It hangs, on his say-so; the other two are a day's work
  each and the props already exist.
- Whether 1.20 x 1.36 is the right card. It is as wide as the ask and as tall
  as the slot's height allows; going wider means either a print that touches
  the island or a slot cut higher up the body's front face, which the barrel
  is in the way of.
- Whether the rearrangement reads from the water — the machine is now the
  first thing you see on that island and the ramp is the second.
- The work is uncommitted, and the folder it was written in has a
  `node_modules` built for macOS, so `npm install`, `npm run build` and the
  browser run were done on a throwaway copy in the container. `npx tsc -b` and
  `npm run check` were run in the folder itself — both are pure JS and both
  pass there, once the stray character above was out of `sudoku.ts`.


## The sudoku was fixed, and the case study is now then-and-now

`https://github.com/Shambels/sudoku` gained seventeen commits on 13–14 September
2026, against the six it had carried since 2019. The case study said none of it
was fixed. That sentence is now false in three places, so all three locales are
rewritten.

### What changed in the repository

Read out of the source, not out of the commit messages:

- **Defects 1 and 2, one commit.** `findEmptySpot` is lifted out of `solve` and
  *returns* the pair — which is the thing the inner `break` could never do — and
  `solve` returns `true` at the first full board with the candidate loop
  returning on it. The same change in both languages. The page now shows a
  solution because the search said it had one rather than because the recursion
  happened to stop.
- **Defect 3, the free fix.** `start()` paints the status, disables the button
  and defers the search thirty milliseconds on a `setTimeout`. The page named
  this as the free one and the Web Worker as the real one; the Worker is still
  not written, and the rewrite says so rather than quietly claiming the defect
  is gone.
- **The fourth, funnier one.** The status-line variable called `alert` is
  `setAlert`; `window.alert` is unshadowed.
- **Not on the list:** both versions check for contradictory clues before
  searching (`findConflicts`, highlighted on the page and listed in the
  terminal); the page has undo/redo over whole-board snapshots rather than an
  edit list, so undoing a photo import works like undoing a keystroke; and
  `sudoku.py`'s `main()` takes an 81-character string through `parseBoard`
  instead of eighty-one separate assignments — which is the seam the photo
  reader needed.
- **Still not fixed:** the board is still 162 hand-typed elements. The rewrite
  keeps that paragraph and adds one clause saying they are still there, which is
  a better sentence than the original because it now has seven years of evidence
  behind it.

### The optical reader, which is the larger half

`vision.js` (~1,600 lines) and `digit-model.js` (37 kB, 26,698 int8 parameters)
read a photograph of a puzzle into the grid, with **zero runtime dependencies**
and still openable from `file://` — adaptive threshold, largest-blob detection
with several candidates scored by measured evidence, a homography onto a 432 px
square, cells cut on the ten strongest lines found by dynamic programming rather
than on exact ninths, MNIST-style normalisation, and a ~27k-parameter CNN with a
tenth "background" class, trained offline in numpy with no PyTorch. About 130 ms
a photo. Confidence flags, the existing rule check and solver-assisted repair
sit behind it; the last of those was called the highest-leverage item in its own
plan and measured 1 wrong cell of 7 against confidence flagging's 7 of 7.

Measured across 26 labelled fixtures (21 generated, 5 real): **9 wrong cells,
19/25 grids exact, every wrong cell flagged, no false ink, 136 ms per photo**,
with one photo *refused* rather than guessed at — counted in its own column, and
offering four clicks to place the corners by hand.

### What the page does with all that

Seb's call out of four options: **reframe as then-and-now**, with the reader
given a full section including the numbers.

- The 2019 half is kept nearly verbatim and moved into the past tense, because
  it is the best writing on the page and the defects are now history rather than
  a to-do list. One clause added about the 162 elements still being typed out.
- Two new sections: "Going back to it" (the fixes, and the two things that were
  not on the list) and "Reading a puzzle from a photo" (the four separable
  problems, what was rejected and why — tesseract.js, opencv.js, a cloud API —
  the pipeline, the classifier, and the three verification layers).
- A third, "What the photographs taught me", carries the findings that reverse
  something: synthetic fixtures stopped discriminating; three attempts to remove
  a grid line each measured worse because the right framing was that the digit
  is clipped; the solver-repair ranking was backwards; and the refusal.
- "The outcome" keeps the old closing position and turns it into the argument
  for having gone back: the reading came first and the fixes came out of it,
  seven years and two days apart.

Frontmatter: `summary` rewritten in all three locales, and English `stack` gains
`NumPy`. `year` stays **2019** — it is typed `number` in `src/content.ts`, the
project is a 2019 project, and the prose carries the return. The page is now
~2,600 words against ~1,270 before, which makes it by some distance the longest
on the site; **Seb's judgement** whether that is right, and the obvious lever is
the "What the photographs taught me" section, which could lose half its length
without losing a claim.

### Needs Seb

- Whether the page should be that long, and whether the reader deserves equal
  billing with the solver or should stay the second half.
- The FR and NL rewrites are unreviewed, like the ones they replace.
- Nothing in the world changed. The hologram still settles into the same board
  (`src/sudoku.ts` holds it, and its solver was already the fixed one), and no
  check moved.

## The camera comes round sooner — the swing, retuned

"The camera waits for the craft to get somewhere" left two numbers behind as
Seb's to judge, and said which lever was which: *if the camera feels like it is
dragging behind a turn rather than waiting for it, `CAM_SWING` is the number;
if the circle is too lazy, `CAM_SWING_MAX` is.* Flown, it was both — the frame
took too much ground and too many changes of direction to come astern — so both
moved.

| | first pass | now | what it is |
|---|---|---|---|
| `CAM_SWING` (lag) | 0.18 /unit | **0.45 /unit** | e-folds over 2.2 units, not 5.6 |
| `CAM_SWING_MAX` (cap) | 0.09 rad/unit | **0.20 rad/unit** | the sustained carve is 5 units of radius, not 11.1 |
| `CAM_SWING_SPIN` | 0.9 rad/s | **1.7 rad/s** | still a ceiling and not a lag; still binds only above cruise |

Nothing about the mechanism changed: the swing is still spent out of distance
advanced *along the heading*, so a craft that turns on the spot, gets shoved off
a shoreline or slides down a roller still holds its frame, and the carve is
still one radius at every speed.

### What the numbers cost before

A quarter turn is 1.57 rad, and at 0.09 a unit that is **17.5 units of ground** —
most of the way from one island to the next. On foot it is worse than it sounds,
because the per-unit cap makes the wait a distance and the surfer walks at 2.7
units a second: **six and a half seconds** of walking to get the camera round a
right-angle, which is what "too many manoeuvres" was. At 0.20 the same quarter
turn is **7.9 units**, 2.9 s on foot and 1.0 s at cruise.

The lag moved with it because the cap only governs while the error is large —
below about half a radian the `1 - exp(-rate · ds)` term is the smaller of the
two, and it was the part that made the last thirty degrees of a turn take as
long as the first sixty. At 0.45 the tail e-folds over 2.2 units.

### Why the ceiling moved too

`CAM_SWING_SPIN` exists so that boost is not a pirouette, and it is only honest
as a ceiling if the per-unit cap is what governs everywhere below it. 0.20 × 7.5
is 1.5 rad/s at cruise, so the old 0.9 would have bound *at* cruise and the
carve would have started opening out with speed again — the exact thing the
per-unit cap was written to remove. 1.7 keeps the ordering: per-unit from a
standstill to cruise, ceiling above it, and the worst case under boost is held
to 1.7 rad/s instead of 3.6.

### Reduced motion is untouched

0.048, 0.022 and the 0.22 rad/s ceiling are exactly what they were (invariant
6). A visitor who asked for less motion did not ask for this retune, so the
reduced swing is now about a ninth of the full one where it used to be a
quarter — and it still ends up astern.

### Verified

- `camera.check.ts` at the new numbers: the carve radius assert is now "over
  4.5 units", the ceiling asserts still hold in both directions (it binds under
  boost, it does not bind at cruise), and the assertion the first pass exists
  for — ten seconds of a quarter-turn error with `ds` at zero leaves `camYaw`
  bit-identical — is unchanged and still passes.

### Needs Seb

- **Whether 0.20 is now too eager.** The carve is 5 units of radius, which is
  about one landmark's proximity radius: a held sideways push circles inside the
  space a landmark occupies. That reads as a tight turn or as a swivel, and only
  motion says which.
- **The surfer on foot**, who is still the slowest thing here and therefore the
  craft the distance-spent swing is hardest on.

## Memojo's island is made of something

The camera the size of a house and the kicker under it were `frame`, `dark`,
`panel` and `glass` — the world's two greys and a hole — which is the right
answer for a mine and the wrong one for the project about photographs. A
house-sized camera in the same grey as a head-frame reads as a blockout of a
camera. So Memojo is now the one landmark shaded by **what it is made of**:
leatherette, chrome, brass, coated glass, felt, oxide-painted steel, birch ply
and varnished ash.

**No model changed.** `src/models/memojo.glb` is byte-for-byte the file it was,
`tools/memojo.py` was not run, and nothing was added to `MATERIAL_KEYS`. It is
all `makeMemojo(hi)` in `src/Landmarks.tsx`: ten materials in `byName`, one per
mesh the script already writes, each one drawn off the mesh's own
`positionLocal` the way the Scrabble grid and the mine's veins are. A chrome top
plate, a knurled focus ring, a brass seam and a lens coating cost no geometry
and no bytes.

What made that possible is that `tools/memojo.py` measured every part of the
machine back down the lens's own axis. Rebuilding that axis here from
`LENSES.ramp` — `back()`, `RIGHT`, `UP`, to the number — puts a shader exactly
where the modeller put a slab, so there is no third place for those numbers to
drift. `CAM_D` (back down the axis) and `CAM_R` (off it) tell the hood from the
focus ring from the housing; `CAM_UPQ` and `CAM_SIDE`, in the body's own tilted
frame, tell the top plate from the leather and the film crank from both.

### Three things the renders decided, not the thinking

- **Metal is black here.** `Scenery.tsx` is one directional and one ambient and
  nothing else — there is no environment map — so a metal has nothing to
  reflect. The first pass had chrome at `metalness` 0.8 and the whole top of the
  machine rendered as a silhouette. Every "metal" in the set is now a light
  value at a low roughness with a *little* metalness, which is the same trick
  `PALETTE`'s own `frame` (0.15) has always used. Nothing here goes over 0.3.
- **"Black" leather is `#58504a`.** The sun is behind every landmark, so the
  face the visitor sees is lit by the cool fill alone. At `#211c19` the body was
  a hole in the sea; it took two passes to get it up to where the pebble grain
  reads at all.
- **The hood is capped, so the lens was a black disc.** The glass sits 5 cm
  behind a solid cap and is never seen from the front. Rather than reopen the
  model, the cap *is* the glass: the same coating gradient, a dark rim where the
  hood's wall stands, and one highlight off the axis. The first version of that
  was a blue-and-gold bullseye — a target, not a lens — and is now dark glass
  with the coating *added* to it.

### The proximity tint is a fifth, not three quarters

`shade()` grew a strength argument; `MEMOJO_HI` is **0.14** against the usual
0.72. At 0.72 the leather, the brass and the ply are all cyan by the time the
visitor is near enough to see them, which is exactly the problem Sandra's canvas
has and this takes her answer. The landmark still announces itself on approach.
It stays made of something while it does.

### What is deliberately not there

**A red shutter release.** `tools/memojo.py` puts a button on the body at +0.66
to +0.84 and the finder hump sits at +0.82 and is 0.36 deep, so that button is
*inside* the hump and has never been visible from any angle, in any render,
since the day it was written. Shading a knob nobody can see is how a material
set starts lying about the model, so the branch came out and the comment stayed.
It is two lines in the script if it should be out where a hand could reach it.

### The blockout keeps its greys

These are `byName` and not prefixes on purpose. They shade the *model*, whose
vertices are in the landmark's own space; the blockout is unit boxes with a
transform each, where `positionLocal` means something else entirely. So the
fallback is unchanged and nothing pops when the file lands.

### Verified

`npx tsc -b` and `npm run check` (all ten) on a throwaway copy in Claude's
container with a real `npm install` — nothing here is read by a check, but the
plateau check still reads the same `.glb` and still passes, which is the point:
the model did not move. Judged by headless swiftshader renders of `/en/world`
and `/en/work/memojo` on that copy, with a temporary `?eye=/at=` camera override
in `Ship.tsx` that was **not** brought back. `Claude outputs/memojo-colour-quarter.png`
(the cold set, from the deck's open side), `memojo-colour-front.png` (the lens)
and `memojo-colour-near.png` (the hot set, the frame the case study actually
opens on).

### Needs Seb

- **The whole call**, on hardware and in motion. Swiftshader has no opinion
  about how a coating reads when the camera swings past it.
- **`MEMOJO_HI` at 0.14.** It was 0.22 for one pass and the near frame was
  washed; 0.14 may now be too quiet a "you are here" for the one landmark that
  is already the loudest thing on its island.
- **The kerbs.** `paint` `#8f5541` reads as stained timber rather than as
  painted steel, and the rust mottling under it does not show at the size the
  ribs are drawn. Either is fine; only one of them is what the comment says.
- **The back of the machine**, which is the side the case study frames, and
  which the model gives as a plain slab with a chrome plate on top. No material
  fixes that — it is `tools/memojo.py`'s to answer if it should be answered.

## The first photograph no longer stops the world

The world froze for a moment the first time the giant camera went off. It was
not the flash, the point light, the burst or the click — it was the shader
compiler.

### What it was

`shoot()` renders the scene through the lens into its own target: one
half-float attachment, no MRT. `Post`'s scene pass renders into two
(`output` and `emissive`). A program built for one cannot be used for the
other, so on the first shutter every material in the lens's view was compiled
from nothing, synchronously, inside `shoot()`, on the frame the rider was in
the air. Measured on a throwaway copy (WebGL2, swiftshader), with
`linkProgram` counted and the shot fired by hand:

| | programs linked on the shot frame | CPU in `shoot()` |
|---|---|---|
| first shot, before | 22 | 1,730–3,400 ms |
| second and third shot, before | 0 | ~1 ms |
| first shot, after | 0 | 1.6 ms |

Swiftshader is slow at everything, so the milliseconds are only a ratio; the
program count is the finding. On real hardware 22 blocking compiles is a
visible hitch of a few hundred milliseconds, once per visit.

The rest was ruled out: light intensity is not part of three's lights cache key
(`LightsNode.customCacheKey` hashes ids and `castShadow`), so the 45 W flash
recompiles nothing; the burst and the glass read `flashLevel`, a uniform; and
the shutter sound is three `strike()`s on nodes built when sound was switched
on, scheduled on the audio thread — and it was off in every measurement. The
card was the twenty-second program: it was invisible until the first print, so
its material compiled on that frame too.

### What changed — `src/Shutter.tsx` only

- **The photograph's pass is compiled on approach.** Within `WARM_AT` (45) of
  the lens, `warmUp()` sets the target and calls `compileAsync` with the lens's
  own camera, so the render objects it builds are the ones `shoot()` looks up.
  three generates the shaders a stage at a time and yields to the frame between
  them, and links on the driver's threads where the browser allows it
  (`KHR_parallel_shader_compile`, async pipelines on WebGPU). Culling is off for
  the call's synchronous stretch, because the rider is not in the lens yet.
- **It re-checks while the visitor is near.** A deep link to `/work/memojo`
  parks him in range on frame one, before his own file has loaded — the first
  measurement of the fix still compiled 12 programs, all of them the surfer, his
  outline and meshes that arrived after the warm-up. So the scene is counted
  once a second while in range (`RECHECK`) and a changed count compiles again;
  what is already built is found, not rebuilt. `REARM_AT` (70) re-arms it after
  he leaves. A failed compile is not retried every frame.
- **The card is drawn from the first frame at zero height** — no area, no
  pixels — so its material compiles with the rest of the world at load.
- `without()` holds the hide-the-card-and-burst dance both passes share.

### Verified

`npx tsc -b` and `npm run check` on the throwaway copy; the table above, with
the ship parked at Memojo and the shutter fired three times. **Not verified on
WebGPU:** the headless Chromium in Claude's container rejects three's
`createView({ swizzle })` on every frame with or without this change, so that
backend could not be exercised here.

### Needs Seb

- **The first jump on real hardware**, on both backends — the hitch should be
  gone; any frame that still drops on the shutter is the second scene render
  itself, which is a whole frame's worth of draw calls into 512² and is the one
  cost here that cannot be moved off the frame the picture is of.
- **Whether the approach itself hitches** on a browser without
  `KHR_parallel_shader_compile`. On one, the links are still synchronous, and
  swiftshader (which has no such extension) showed up to 19 in a single frame
  of the warm-up — though that run was a deep link, so the world's own first
  compile was landing in the same frames. Either way it is before the ramp and
  not on the jump; if it shows, `compileAsync` takes one object at a time as
  well, and that is the next lever.

## The index is a chart

`/{lang}/work` was an `<ol>` of headings and paragraphs. It is two columns now
that answer each other, and still the page the skip link lands on, still
complete with JS off and with no WebGL.

- [x] **The chart** — the archipelago from above, inline SVG drawn in
  `routes/work.tsx` from each project's `pos`, `radius` and `order`: the coast
  at `radius * 1.9` (`ISLAND_SPREAD`, copied rather than imported — see the
  comment on `SPREAD`), the minimap's letter on each island, the route between
  them in world order, a rose and a 10 m bar. A label goes on the side of its
  island facing away from the group's middle, so none meets another. Sticky
  beside the ledger with room; a strip over it on a phone. Hidden from a
  screen reader — the ledger says all of it in words — and its islands are
  links for a pointer only, scrolling to the entry.
- [x] **The ledger** — one card per project: order in gold, title, summary,
  year and the stack as chips, the ways out, and the whole card the case
  study's link (`h2 a::after`), with the ways out on a layer above it.
- [x] **Hover lights both** — an entry hovered or focused lights its island, an
  island hovered lights its entry. CSS only: one `--lit` custom property that
  every lit colour is a `color-mix` on, and a `:has()` rule per slug that
  `routes/work.tsx` writes from the content into a `<style>`, so a sixth project
  lights up without the stylesheet being touched.
- [x] **Signatures** — `{slug}.svg` beside the MDX, inlined by `content.ts`
  (`?raw` glob, optional per project): a drawing of what the project does,
  carrying its own `<style>` and a short animation keyed off
  `.entry:is(:hover, :focus-within)`. Final frame at rest; no motion at all
  under reduced motion (a rule in `index.css`, because the global one keeps
  animation delays). The sudoku's is the repository's puzzle with every
  candidate as a pencil mark, and `sudoku.check.ts` holds every digit in it to
  `PUZZLE` and `candidates()`.
- [x] **The card grows into the case study** — `<Link viewTransition>` and
  `useViewTransitionState`, which names the clicked card `study` for the length
  of the transition; `/work`'s own `<main>` gives the name up
  (`main:has(.atlas)`). The same morph the world's panel makes.
- [x] `linksOf()` in `content.ts` — the demo / site / source / stores list and
  its `rel` reasoning, moved out of `case-study.tsx` because two pages draw it
  now. `LABEL` moved there from `MiniMap.tsx` for the same reason.
- [x] `react-router.config.ts` reads only `.mdx` for slugs, since the directory
  holds other files now.

### Invariant 7, bent a second time

A new project is an MDX file plus a model **and, if it wants one, a signature
SVG**. That is data rather than a scene component — a file beside the content,
no code keyed on its slug — but it is one more thing a project can carry, and
the site's only per-project artwork outside the world. A project without one
gets an entry without a panel.

### Costs

No dependency, no new route, no new string. The work route chunk is 3.6 kB
(1.4 kB gz); the five signatures ride in the content, about 6 kB gz together;
the stylesheet grew by about 1 kB gz.

### Verified

`npx tsc -b`, `npm run check` and `npm run build` on the throwaway copy;
screenshots at 1440 and 390 wide, hover both ways, a click through to the case
study with no console errors, and `/en/work/` with JavaScript disabled.

### Needs Seb

- **Three signatures are illustrations, not data.** PolarSense's columns are
  the case study's `sales.parquet` with made-up names, Scrubble's move is a
  position for the picture (RETAINS on a triple word, 71 — the arithmetic is
  right, the game is invented), and Sandra's three channels are drawn as
  ☎ / @ / “” in FR / NL / EN. Replace any of them with the real thing.
- **The card growing into the prose** on a real Chrome and Safari — headless
  shows the navigation, not the morph.
- Whether the chart earns its column once scrolled past, and whether the gold
  is too loud.

## The mark

- [x] **The logo is an asset** — `tools/logo-source.jpg` is Seb's file (2766 ×
  3320, a mark on a flat charcoal ground) and `tools/logo.py` turns it into
  `src/assets/logo/logo-{24,29,48,58,72,87}.webp` plus a 512 master nothing
  references yet. The ground comes out by colour-to-alpha against its own
  median, so the edge stays soft on the site's darker ink instead of carrying
  a grey halo; resized premultiplied. 1–5 kB each.
- [x] **Top left of `/work` and of the world, linking to the landing page** —
  `.brand` in `routes/locale.tsx`, one `<img srcset sizes>` so a screen fetches
  the one width it draws: 24 or 29 CSS px wide (2rem on a phone, 2.4rem from
  40rem) on the index, bare on the ink and scrolling with the page — fixed, it
  would sit over the sticky chart; 18 px over the world, fixed, in the menu's
  glass tile at the menu's height, because a cyan mark on a cyan sky is not a
  mark. Absent on a case study the world opened (that corner is its arrow's)
  and on the landing page itself. Labelled "{name} — {navHome}", both strings
  that exist already.
- [x] `?no-inline` on the imports: without it Vite base64s the four files
  under 4 kB into the first-route chunk and every visitor downloads all four.

### Verified

`npm run build` on the throwaway copy; the index at 1440 and at 390 × 3 (it
picks `logo-29` and `logo-72`), the world with the tile over the sky (picks
`logo-24`), and a click on it landing on `/en`.

### Needs Seb

- ~~Whether the mark wants a favicon and a social card from the same master.~~ It
  has the favicon since "Found by a search"; the card is the front page's beach.
- The sizes: 2.4rem on the index, 1.45rem in the world's tile.

## The order is reversed

`order` in the five English frontmatters runs the other way now — Sudoku
Solver 1, Memojo 2, Scrubble 3, Arts by Sandra 4, PolarSense 5 — so the index,
its numbers, the chart's labels and the route between the islands all read in
that sequence. No `pos` moved: every island is where it was.

## Frame cost

A pass at what the world costs to draw, with the rule that the look does not
move. Four changes, one of them the whole of the win, and one tried and taken
back.

### What was measured, and how far to trust it

A throwaway copy in Claude's container, built for real, driven by headless
Chromium on the WebGL2 backend over swiftshader, 640×360, the spawn frame
under reduced motion (a frozen sea, so the frames can be diffed). Swiftshader
is a CPU rasteriser: the milliseconds are ratios between builds of the same
scene, not a frame rate, and one finding below is flagged where it is plainly
not what a GPU would do.

| | spawn, 1x | spawn, 2x display |
|---|---|---|
| before | 1,683 ms | 5,533 ms |
| after | 750 ms | 1,825 ms |

### What changed

- **MSAA is off — `src/Scene.tsx`.** r3f creates the renderer with
  `antialias: true`, and a `WebGPURenderer` hands its sample count to every
  `pass()` that does not name one. So `Post`'s scene pass has been rendering
  4× MSAA into both half-float targets (`output` and `emissive`) and then
  running FXAA over the resolve — two anti-aliasers, where `Post.tsx` says
  FXAA is the one. The renderer is created with `antialias: false` now, which
  takes it off the pass and off the canvas (which only ever receives one
  full-screen quad). About 40% of the frame on its own.
- **The canvas's pixel ratio is capped at 1.5** (`dpr={[1, 1.5]}`); r3f's
  default was the display's own, up to 2. 44% fewer pixels on a retina panel,
  a 1x screen untouched. With the MSAA change, this is the 3× in the right-hand
  column.
- **The water reflects the cheap sky** — `sky(bounce, { lit: false })` in
  `Scenery.tsx`: no clouds and no sun disc in the reflection. The clouds were
  three octaves of 3D noise per pixel of sea; with them and without them the
  frames could not be told apart at 3× zoom. The disc is behind the camera.
  About 10%. `disc`, the option that dimmed it, had no caller left and went.
- **The isle's treeline noise is per vertex** — `blotch` in `Isle.tsx` is
  wrapped in `vertexStage`. A ~20 m field on a ~1.5 m grid interpolates to the
  same field, and it was three octaves per pixel on the biggest surface in
  frame. No visible change; the gain is inside the noise of this harness.
- **The galleon is not downloaded until the boat is chosen** — `Boat` in
  `Ship.tsx` latches `wanted` on the first `visible` and mounts `Hull` from
  then on. Load, not frame: the default visit fetches 2.00 MB of models
  instead of 3.21 MB. Switching to the boat for the first time now shows its
  running lights for as long as the file takes before the hull appears.

### Tried and taken back

**The rollers per vertex.** `rollerNode` runs in the vertex stage (to
displace) and again per pixel (to shade), so the obvious cut was to pass its
slope down as a varying. It measured nothing — swiftshader could not tell the
two apart — and it cost the look: interpolated over the 3.75-unit grid, the
gold streaks down the back of a roller came out thinner and fewer. Reverted.

### Not changed, and worth knowing

- **`mrt()` is most of what is left on swiftshader**: 33 ms a frame with a
  plain pass, 600 ms with the two-target MRT and nothing else. That is almost
  certainly swiftshader's half-float MRT path and not a GPU's, where the
  second target is an extra 8 bytes a pixel. `?debug`'s fps on hardware is the
  way to know.
- **The isle's `alphaTest`** puts the whole of the largest mesh on the
  discard path for two door-sized holes. Splitting the triangles near the
  doors into their own mesh would give the rest back early depth.
- **The saucer's glass** is `transmission: 0.9`, which copies the framebuffer
  every frame the saucer is drawn. Only for visitors who pick it.
- **Adaptive pixel ratio** — drei's `PerformanceMonitor` is already in the
  bundle and could drop the ratio to 1 on a machine that cannot hold 60.
- **Bloom** already runs at half resolution; a quarter is the next step and
  would change the glow's width, so it is a look decision.

### Verified

`npx tsc -b`, `npm run check` and `npm run build` on the throwaway copy;
screenshots before and after at 1x and 2x diffed by eye at 3× zoom; the boat
switched to from the menu, fetched on the switch and drawn.

### Needs Seb

- **The softness at 1.5x on a retina screen**, the palm fronds first — FXAA
  alone at 1.5 is a touch softer than 4× MSAA plus FXAA at 2. If it reads
  badly, `2` in `dpr` puts the pixels back and keeps the MSAA saving.
- **The frame rate on real hardware**, both backends, which swiftshader
  cannot give.

## The index counts down, and its islands are sized for the chart

- [x] The ledger lists the highest number first (`reversed` on the `<ol>`, so a
  screen reader counts down too). The chart's route still runs in world order.
- [x] `mapScale` — optional English frontmatter, 1 by default: how big an
  island is drawn on the index's chart as a fraction of its coast in the world.
  Arts by Sandra, Scrubble and the Sudoku Solver are 0.7, PolarSense 0.88,
  Memojo 1. The world does not read it.

## The phone tier

The desktop pass ("Frame cost") left phones where they were: the same shader
work, the same post chain, on a GPU a fraction of a laptop's and a panel with
three device pixels to the CSS pixel. `src/device.ts` is the whole of the
answer — `PHONE`, a primary pointer that is a finger with no hover, and
`octaves()`, which picks a noise field's octave count off it.

**What differs on a phone is only what a frame costs.** Every landmark, both
hulls and the rider, the sound, the spray, the physics and every number the
world is built on are the same. Nothing here is a feature that is missing on
a phone.

| Spawn frame, 390×844 at 3x | |
|---|---|
| before | 1,367 ms |
| after | 800 ms |

Same harness as "Frame cost": a built copy, headless Chromium on swiftshader,
reduced motion, ratios and not frame rates. **The desktop build is unchanged
to the pixel** — the same page rendered in a desktop context before and after
is byte-identical, and its frame time is the same 967 ms either way.

### What the tier changes

- **Pixel ratio 1.25 rather than 1.5** (`Scene.tsx`). On a 3x panel held at a
  hand's length this is the cheapest quality there is to buy: 487 device
  pixels across instead of 585. Most of the win.
- **Bloom at a quarter of the frame rather than half** (`Post.tsx`). It blurs
  a lamp, a flash and a vein of ore. The mips are a fraction of the screen,
  so the glow comes out a little wider on a phone — the one difference that
  can be seen at all, on a lamp the size of a thumbnail.
- **One octave off five noise fields.** The clouds (3→2), the water's whitecap
  breakup (3→2) and its ripple (2→1) in `Scenery.tsx`; the isle's canopy
  clump, its grain, the bark, the fronds and the boulders in `Isle.tsx`. Each
  octave is a 3D noise lookup per pixel, and the ones dropped are the finest —
  detail below what a 400-point screen resolves.

### Tried and not kept

**A coarser water mesh on a phone** (240 → 160 segments, 58k vertices to 26k):
783 ms against 800, which is inside the harness's noise, for a change to the
silhouette of every roller. A CPU rasteriser is the wrong instrument for
vertex cost — a phone's tiler is not — so this is worth a second look on real
hardware before it is ruled out, not after.

### The next lever, if a phone still struggles

**Pixel ratio 1 on a phone** — one character in `Scene.tsx`. It measured 600 ms
against 800, a further quarter. At 1.0 the mine's head-frame lattice and the
rigging go soft in a way 1.25 does not; on a 3x panel that may well be
invisible, and it cannot be judged from a screenshot of an upscaled emulator.

### Verified

`npx tsc -b`, `npm run check`, `npm run build`; the flag read back in the page
(`(hover: none) and (pointer: coarse)` true, canvas 487×1055 on the emulated
phone, 960×540 unchanged on the desktop context); the desktop frame compared
pixel for pixel against the build before this.

### Needs Seb

- **A real phone.** Which one, and whether 1.25 reads as soft on it.
- **A tablet is in this tier too** — the media query does not distinguish one
  from a phone, and an iPad's GPU could carry the desktop settings. If that
  matters, the query gains a width.

## The rider, fourth pass — the drawing on his face, and captured motion on foot

Seb, after the ninth look: the walk, the run, the jump and the stand on
land were weird — arms and legs bending in ways a person's do not — and the
face and the build were approximations of the drawing he had generated the
model from, not the drawing. Both are addressed, and both are in
`tools/surfer.py`; riding is untouched.

Four decisions were Seb's, asked first: motion capture rather than another
retune of the procedural walk; **keep the on-foot speed** (2.7 m/s, which
is a jog for a real person) rather than slow him to a walking pace; the
model may be regenerated in Tripo *or* reworked; and Chrome's Mixamo and
Tripo sessions were his to use, downloads allowed.

### On foot he plays motion capture

The procedural walk was a stride, a bob, a heel roll and a vault on two IK
legs, out of a surf crouch that `stand` un-yawed by 66° every frame, with
arms hung from frames — every number argued and the sum still a man walking
on his knees and running in a lunge. A gait is not five sines.

- **Six Mixamo clips** (Adobe's free library, on its stock X Bot, no skin):
  a breathing idle, a walk, a jog, a run, a sprint and a jump in place, in
  `tools/mixamo/`. `retarget()` samples each on its own skeleton and lays it
  onto these seventeen bones: every bone takes the rotation its Mixamo
  counterpart makes away from Mixamo's T-pose, applied to *this* man's
  A-pose (the arms hang in an A where his are out in a T, so that is
  aligned per bone first); the hips' travel is scaled by the ratio of the
  two men's hip heights (0.889); and each leg is then solved to where
  Mixamo's ankle went, scaled the same, so the feet land where a foot lands
  rather than where two different thigh-to-shin ratios put them. Held as
  matrices across `bake()` — which makes the crouch the rest pose — and
  written as actions afterwards (`animate()`), so the file's rest is still
  the reviewed crouch and every riding number is unchanged.
- **One cycle each, heel strike first.** The loops are resampled to one
  cycle starting where the left ankle is furthest ahead of the pelvis, so
  one phase drives all four; a cycle that starts late wraps round the
  action and carries its ground with it. The jump is cut in two: the flight
  (from full extension to just before touch) and the landing.
- **Root motion stays in the file.** The hips' track still travels; the
  runtime reads the distance a cycle covers off it (`travel`) and takes it
  back out. Walk 1.19 m a cycle at 0.97 m/s, jog 1.48 at 1.70, run 2.88 at
  3.93, sprint 2.68 at 5.03.
- **`afoot()` in `Ship.tsx` is a blend space.** The pace over the ground
  picks the two gaits either side and how far between — below the walk it
  is the idle and the walk — and **the phase is still advanced by distance,
  not time**: the cycle goes round at the pace over the blended stride, so
  the planted foot is still whatever the blend, and a man who stops stops
  mid-step. At the 2.7 m/s cruise that is 45% of the way from a jog to a
  run, 2.1 m a cycle at 1.3 cycles a second; shift is the sprint.
- **The jump** is the air clip played by the arc's own progress —
  `RIDE.lift`, new, the hop's vertical speed over the launch speed — and
  weighted by `RIDE.air`; the landing clip starts the frame `RIDE.slam`
  rises, as deep as the landing was hard, and fades out as the legs come
  back up, less of it the faster he is going.
- **The board under his arm**, which no clip knows about. It hangs off the
  trailing shoulder and a third of the chest's turn (`boardAt`,
  `CARRY_FOLLOW`) — hung off the chest outright it swung sixty degrees a
  stride on the run clip — and the runner's shoulder counter-rotation is
  cut to a third at the spine (`untwist`, `SQUARE`), because a man with a
  board clamped under his arm runs square. The arm is then **solved**, not
  posed (`carry`): the wrist on the underside and the elbow toward a point
  by the top rail, both in the board's own frame and both *measured* off
  the ninth look's hold (`HOLD_WRIST`, `HOLD_ELBOW`), the twist decided from
  the elbow's hinge; and `hold()` lays the palm on it as before.
- **The hillside** still moves each foot by `RIDE.rise` and `RIDE.cant`,
  now as a correction on the clip's own foot (`reach` re-solves the knee,
  the sole keeps the clip's orientation).
- **The change of mode is the blend** between the board's pose and the
  clips', by `RIDE.land`, with a bend at the spine through the middle of it
  where he reaches for the board. Harness frames at 0, 0.2 … 1: crouch,
  reaching down, the board coming up, jogging.
- **What went:** `STAND`, `STILL`, `SPREAD`, the bobs, the strides, the
  duties, the heels, `RUN_SINK`, `CYCLE_MAX`, `PICK`, the reach sweep that
  policed them, `stand`, `gaze`, `hangUp`/`hangFore`, `HOLD_OUT`,
  `HOLD_FOLD`, `HOLD_SWING`, `HOLD_ALONG`, the foot's `walk`, `based()` and
  `bend`'s `carried` — about 450 lines of `Ship.tsx`. `RIDE.step`,
  `stride`, `gait` and `duty` went with them; `RIDE.pace` and `RIDE.lift`
  came in. Reduced motion holds the idle on its first frame.

### The drawing is painted back onto his front

The generator's mesh is the drawing's *shape* almost exactly — the rendered
A-pose and the drawing's silhouette have 0.917 of their area in common, the
head 0.955 — but the face it painted was generic: a ginger beard, a pale
brow, eyes set lower, a helmet of hair. `look()` bakes each texel of the
generator's own atlas out with where it is on the body, which way it faces
and whether the front view sees it at all (a ray from in front of each
vertex: the inside of the arm, the gap between the legs, under the chin),
and a texel facing the viewer takes its colour from the drawing where it
lands in it; the sides and the back keep the generator's paint, blended over
the grazing band (`FACING`) and held off the drawing's own outline, so there
is no seam and no white fringe. 24% of the atlas is the drawing's now.

- **The frame** (`REF_FRAME`) was found by matching the two silhouettes,
  not by eye. **The face** needed one more thing: the generator put the
  eyes, brows and mouth 3–4 cm lower on the head than the drawing has them,
  so the drawing's mouth landed on the mesh's upper lip. `FACE_WARP` is an
  affine found once by registering the generator's own painted face onto
  the drawing's (OpenCV's ECC, 0.77 correlation), applied from the chin to
  the brow and ramped out over the hair (`FACE_BAND`) so the outline stays
  put. OpenCV was used to find six numbers; the script does not import it.
- **The build is the drawing's**: broad shoulders, the chest and abdominal
  panels, the seams and the lighter side panels of the suit, the knee pads
  — all painted on the front now, where the generator's suit was flat black.
  The suit's drawn highlights are paint, which CLAUDE.md says a basecolour
  should not carry; it is the drawing's look, and it reads right under the
  world's light because the sun is behind him and the front is lit by the
  fill alone. The first place to look if it reads wrong.
- **Not regenerated.** Tripo was open and has credits, but the reference is
  15.6 MB and the browser tool uploads at most 10 MB and only from files the
  session was handed, so a new generation from the drawing could not be
  started from here. With the silhouettes already agreeing to 0.92, a new
  mesh was a lesser lever than the paint; worth a run by hand if the side
  profile ever needs more nose or more curl.
- The source is in the repo now: `tools/surfer-reference.jpg`, the drawing
  as JPEG q92 (2.0 MB, from the 15.6 MB PNG).

### Cost

- **`surfer.glb`: 967 kB → 1.09 MB (813 → 914 kB gz).** Seven animations,
  18 channels each, 450 keys between them (the idle is 299), meshopt
  compresses them with the mesh; the rest is a texture with more in it.
  Whole world ≈ 2.41 MB of the 3 MB.
- **Canvas chunk** — see Verified.
- **`tools/`**: the six FBX sources, 3.2 MB; `surfer.blend` 8.8 → 10.1 MB.
- **Build time** of `tools/surfer.py`: about 2½ minutes, most of it three
  Cycles bakes at 4096².

### Verified, on a throwaway install in Claude's container

- `npx tsc -b`, `npm run check` (all nine), `oxlint` (the same 17 warnings,
  none new), `npm run build` clean.
- **A harness page** — the real `Surfer` and `Rider`, the real files, a
  driven `RIDE` and a pinned phase — photographed from the side, the front,
  astern and the quarter: standing, walking at 1 m/s, the 2.7 m/s cruise,
  the 6.5 m/s sprint, the whole hop and landing, and the change of mode at
  six steps. Before and after: `Claude outputs/surfer-v4-gait.png`; the
  look: `Claude outputs/surfer-v4-look.png`.
- **Measured on the standing rig:** the carrying wrist and elbow land on
  `HOLD_WRIST` and `HOLD_ELBOW` to the millimetre; stance ankles 6–9 cm
  over the sand (the joint is 7.7 cm up a foot); riding pose unchanged.
- **The world, headless WebGL2**, surfer, agitated sea: the opening run off
  the beach into the lagoon and onto the board, with no assertion from the
  rider (the one assert on the console is `arts-by-sandra`'s, which was
  there before).

### Not verified

- **At a real frame rate.** Every frame above is a pinned phase or a
  swiftshader crawl. Whether the blend between the jog and the run shimmers
  at cruise, and whether the phase-locked cadence reads, is a thing to
  watch, not a thing to photograph.
- **WebGPU**, as always.
- **The stair**: `RIDE.rise` is zero on it by design (see `stairs.ts`), so
  the clip's feet are level on a 31° rail, as the procedural walk's were.

### Needs Seb

- **The run at cruise.** 2.7 m/s is 45% of the way from a jog to a run;
  if that reads too hurried, the lever is the on-foot `WALK_SPEED`, not the
  clips.
- **`CARRY_FOLLOW` 0.35 and `SQUARE` 0.65** — how much of the torso's turn
  the board rides, and how square he runs. Both were chosen against the
  harness, not against a person.
- **The suit's painted highlights** under the golden hour, and the face at
  the size the world draws it.
- **A regeneration**, if wanted: upload `tools/surfer-reference.jpg` to Tripo
  by hand, drop the result in as `tools/surfer-tripo.glb`, rerun
  `tools/surfer.py` — `look()` and `retarget()` are written against any mesh
  generated from that drawing, but `REF_FRAME` and `FACE_WARP` would want
  refitting.
- `tools/mixamo/` is Adobe's content; the Mixamo terms allow it in a
  project like this one, and it is written down here so nobody wonders.

### Seb's first look: legs swung out behind him on the sand

On land his legs bent backwards at the hips and stepped in the air behind
him. The clips were fine — the harness had only ever been driven on flat
ground. The hillside correction in `afoot()` asked `restOf` to write the
hips' matrix into `_step`, which is the scratch matrix `restOf` builds every
link of the chain in, so the "hip" it solved the legs from was garbage — and
on the isle every step is on a slope, so every frame on land ran it. It has
its own matrix now (`_pelvis`). Checked in the harness with `RIDE.rise` 0.15
and `RIDE.cant` 0.1 at the cruise, before and after, and in the world running
along the isle's beach: feet on the sand.

### Seb's second look: the legs turned over too fast running

At the boost the pace (6.5 m/s) outran every clip's stride, and a phase
locked to the ground made up the difference in rate: the sprint clip at 2.4
strides a second, nearly five steps. A faster runner does not cycle faster;
he spends less time on the ground and more in the air. So `afoot()` now
knows where in each gait a foot is down (`rigOf` reads both ankles round the
cycle, `CONTACT` steps: the walk is down throughout, the jog 71% of it, the
run and the sprint 52%), and past `CADENCE` — 1.4 strides a second, 2.8
steps, a runner's 168 a minute — the phase goes at the planted rate only
while a foot is down, so it still does not slide, and slows through the
flight until the cycle takes `1 / CADENCE`. At the boost that is a 0.25 s
float between footfalls. Nothing changes at or below the run: the 2.7 m/s
cruise is 1.28 strides a second, under the cap, as before.


## The index is a stage

`/{lang}/work` was a chart beside a ledger. It is a stage, a ledger and a
chart now, at Seb's direction: the chart small in the bottom-right corner,
and the left third of the screen a stage with a picture per project that
swipes out to one side as the next comes in from the other. The first
picture done is the sudoku's, and it is the only one that moves; the other
four stand on their signatures until they get theirs.

- [x] **The stage** — `Stage` in `routes/work.tsx`: the title's slide (the
  mark, `logo-512.webp`, for now) and one per project in ledger order.
  Sticky, full height, down the left third from 60rem; a strip pinned over
  the ledger on a phone, swiping the same way. Which slide is on is which of
  the title and the cards is across the middle of the screen — an
  `IntersectionObserver` on a line at half height, so exactly one holds it.
  Scrolling down sends the current slide out left and brings the next in
  from the right (0.75 s), up runs it backwards, and only the two changing
  places move, so a jump from the chart does not sweep the others across.
  The inner edge of the stage fades rather than cuts.
- [x] **One project to a screen** — `scroll-snap-type: y mandatory` on the
  page from 60rem and only where the window is at least 34rem tall, so a
  card is never taller than the screen it snaps into. Each card centres; the
  title is a screen of its own.
- [x] **The chart** — the same SVG, fixed at 11rem in the bottom-right
  corner, letters only. It still lights with the ledger on hover, and now
  lights the island on stage as well (`data-on` on `.atlas`, one more
  selector per slug in the rules `work.tsx` writes). On a phone it follows the
  ledger. `.atlas` lost `container-type`: containment makes an element the
  containing block of everything fixed inside it, and the chart is fixed.
- [x] **The cards** lose their signature panel wherever the stage shows it
  bigger — beside them, and in the phone strip.
- [x] **Plates** — `{slug}.base.avif` and `{slug}.light.avif` beside the MDX,
  optional, read by `content.ts` as URLs. `tools/plate.py` cuts them out of
  `tools/art/{slug}-source.png`, a picture generated on OpenArt against pure
  black: the hardware by its silhouette (grey, lit, short of white-hot, row
  by row), the light by unpremultiplying what is left — so it lays over the
  page the way it lay over black, with no blend mode. `--check` recomposes
  the two and holds them to the source (mean error 1.2/255). AVIF because the
  light is 55 kB in it and 196 kB in WebP. The sudoku's pair is 83 kB.
- [x] **The sudoku's panel** — `src/Hologram.tsx`, drawn into the plate's
  empty square (`PANEL`, measured off the source; it moves if the source is
  regenerated). A 2D canvas, digits stamped from glyph atlases drawn once
  per size, so a frame is ~120 stamps: rain on every arrival that settles in
  the solver's scan order with a flare per cell; clues bright, open cells
  cycling their candidates; a flicker every 2.4–7 s — dip, a torn band, a
  colour split — that dips the beam in the picture with it (`--flick`);
  motes rising up the beam; a slow band down the panel.
- [x] **The beam is alive** (Seb's second and third looks) — sixteen faint
  rays over the picture's beam (`HOLO.rayLit`), the whole fan turning about
  1.2 degrees either way about the lens (`HOLO.turn`), and all of it on a
  slow irregular pulse — one shared swell of three clocks that never line
  up, a little of each ray's own on top — with a lens glow on the same
  swell. Beads of light float up it, 3.8–6.2 s each, breathing as they go:
  one for some of the digits that change in the panel (a candidate turning
  over at rest, a cell settling on arrival, a write while it solves), from
  the lens to the foot of that cell's column and on up into it, never more
  than 36 in the air (`HOLO.beads`, `HOLO.odds`). The second look's fast
  streaks went for these. The beam in the picture breathes too, through
  `--flick`. None of it under reduced motion. The cursor scrambles
  what it passes back to rain, resettling in scan order. Held over the panel
  half a second, it solves: `trace()` in `sudoku.ts` is the fixed solver's
  search recorded, all 8,950 writes, replayed on an ease-in over 2.1 s with a
  readout of the step count, and leaving fades the solution back out.
  `sudoku.check.ts` replays the trace and holds it to the solution, to the
  candidates at every write, and to its length.
- [x] **Invariant 6** — under reduced motion the swipe is instant, and the
  panel draws once: no rain, flicker, cycling, motes or band. Hover still
  solves, at once rather than animated, because it answers something the
  visitor did. The canvas loop runs only while its slide is on stage, on
  screen, and the tab is visible.
- [x] **Invariant 4** — with JS off the stage stands on the mark, the SVG
  fallback draws the sudoku's grid and clues, and the ledger is the page.
- [x] **Invariant 7, bent a third time** — a project may bring a plate, a
  file beside its content like its signature. What draws *into* a plate is
  code, keyed on `landmark` the way the world's `BUILD` is (`OVERLAY` in
  `work.tsx`); the sudoku is the only entry, and a plate without one is a
  still picture.
- [x] **Cost** — the `/work` route chunk 2.2 → 5.3 kB gz. Images load on
  that route only: 83 kB of plates and the 73 kB mark.

- [x] **PolarSense's plate** — Seb's logo, an iceberg of data bars, rendered
  as glowing ice by OpenArt from the mark itself (`tools/art/polarsense-logo.png`
  in, `polarsense-source.png` out — GPT Image 2.5, image-to-image) and cut by
  `tools/plate.py` as light only (`split: None`: no hardware under it). 118 kB.
  `src/Iceberg.tsx` puts it in water, in raw WebGL — one quad, one shader,
  no three, so the flat index still never loads the world:
  - **the sea** from the gap between the bars down: dark blue water the
    submerged bars are seen through, dimmer and bluer with depth, lit just
    under a thin bright surface line, the part above broken up in it as a
    reflection, fading out at the sides and foot;
  - **the cursor stirs it** — over the bottom half, the pointer's path is
    pushed into a 96 × 72 height field, harder the faster it moves (`SEA.push`,
    capped at `SEA.most`), a damped wave equation carries it out, and
    everything under the line is refracted through that field; the surface
    line heaves on it, and the caustics are its curvature. A drop falls
    somewhere on its own every 2–4 s, so the water is never quite dead;
  - **the iceberg rides it** (Seb's fifth look: it should react as long as
    the water does, and settle the way a floating thing does) — a roll and a
    heave, each a lightly damped oscillator with its own slow period (3.8 s
    and 2.9 s, damping ratio 0.1), so whatever pushes it, it answers at its
    own pace and swings back through level several times, each swing
    smaller, before it settles. What pushes it is read off the water near it
    every step: the wave energy either side of its centreline (waves on the
    right lift the right — energy, because heights cancel and energy does
    not), the level under it, and a shove that grows with how rough the water
    is, in a direction that wanders on the body's half-period. So it keeps
    rocking for as long as there are ripples — about three seconds after a
    stroke — and then takes ten or fifteen more to come to rest. Measured in
    the harness: a hard, sustained stir is about 1–1.6 degrees of roll and
    ±8 plate units of heave; a slow stroke about half a degree. Drawn through
    a soft cap (`tanh`, `most`), so it never goes over. `SEA.tilt`, `SEA.bob`,
    `SEA.feel`. The earlier passes — a stiff spring on the water's slope
    (twitchy), then that slope double-filtered into a soft spring (slow, but
    dead once the lean averaged out) — are what this replaces.
  The field is a half-float texture on WebGL2 and bytes on WebGL1. With JS
  off, without WebGL, or before the ice has decoded, the plate is the picture
  under a CSS sea (`.sea`); under reduced motion it is the sea, flat and still.
- [x] **Fixed: `/work` reached by a link showed the error page** (Seb). In
  development React mounts every effect twice; the iceberg's cleanup lost
  its WebGL context, the second mount got that dead context back from the
  same canvas, its shader failed to compile, and the throw took the route to
  root's error boundary ("Nothing here"). A full load dodged it, so "All work"
  seemed to fix it. Now the cleanup frees what it made and leaves the context
  alive, a run that was cleaned up ignores its late image decode, and any
  WebGL failure — none, lost, a shader or link that fails — returns to the
  still plate and never throws. Checked in dev and in the build: home, the
  link, `/work`, the iceberg live.
- [x] `plate.base` is optional now, in `content.ts` and the stage; overlays get
  the plate's URLs (`OVERLAY` passes `plate`).

- [x] **Arts by Sandra's plate: the visitor paints** — the one stage where
  the cursor makes something. Three images, all at Seb's direction:
  - **the scene** (`tools/art/arts-by-sandra-source.png`, GPT Image 2.5): an
    easel with a blank primed canvas, a palette of six oils in a row and a
    rag over its edge, in a dark studio — opaque, so `plate.py` cuts nothing
    and feathers its edges into the page (`split: 'opaque'`), 73 kB;
  - **the painting** (`tools/art/arts-by-sandra-painting.png`, Nano Banana
    Pro): a still life — jug, pears, a halved lemon, a bottle, a draped cloth,
    a window — cropped to the canvas's proportions, 60 kB. Nobody sees it
    whole;
  - **the underdrawing**, made by `plate.py` (`studio()`) from the painting
    rather than generated, because it has to lie over it to the pixel and an
    image model never gives a composition back exactly: XDoG contours on the
    big forms, loose hatching in the shadows crossed only in the darkest,
    graphite on white so it multiplies straight onto the canvas, 34 kB.

  `src/Studio.tsx` draws it in raw WebGL, the canvas found in the plate by its
  four corners through a projective map (`src/easel.ts`, the canvas leans a
  hair in the photograph). Pointing at a blob loads the brush with that
  pigment — cadmium red, cadmium yellow, ultramarine, viridian, titanium
  white, burnt umber, the paints' colours and not the photograph's — and the
  cursor becomes a dab of it. Moving over the canvas lays filbert-shaped
  bristle strokes into a 576 × 706 paint layer, thinning and drying as the
  load runs out and thinner for a fast stroke. Each stroke is modelled by the
  hidden painting: deep in its shadows, the pigment in its half-tones, lifting
  toward white in its lights, lit by the scene's own lamp, with a sheen off
  the painting's brushwork — so the still life comes out of the canvas in
  whatever colours the visitor paints it with. The rag wipes it, swept from
  the rag's side (instant under reduced motion); otherwise the paint stays,
  across a swipe away and back, because it is the visitor's. Nothing moves on
  its own, and it draws only when something changes. With JS off or no
  WebGL, the sketch sits on the canvas as a multiplied image. Phones: a tap on
  a blob or the rag works; painting wants a drag, which on the strip scrolls
  the page instead — left that way on purpose rather than trap the scroll.
  *Since: by press and not by hover.* Painting takes the button held down on
  the canvas; a colour takes a click on its blob, and the rag's
  wipe a click on the rag. A stroke may run off the canvas and come back, and
  ends wherever the button is let go. A finger's drag still scrolls.
  `easel.check.ts` holds the map to the four corners and every blob clear of
  the canvas, the rag and each other; `npm run check` runs it (eleven checks).
- [x] Plates carry any named layer now — `{slug}.{layer}.avif` rides along
  by its name (`Plate` in `content.ts`), which is how the painting and the
  sketch reach `Studio`.

- [x] **Memojo's plate: an instant camera that prints** — the island's camera
  (leatherette, chrome, brass, a coated lens) on a walnut table, turned
  three-quarters to us (`tools/art/memojo-source.png`, GPT Image 2.5; opaque,
  62 kB), and twelve snapshots cut out of a generated contact sheet into one
  4 × 3 atlas by `plate.py` (`photos()`, 115 kB): the case study's own four
  sentences first — a baby laughing in the garden, a ski trip, dinner near
  the sea, red trees in autumn — then a dog, a birthday cake, a lake, a city
  at night, a beach, bicycles, a snowman, coffee. `src/Instant.tsx`, a 2D
  canvas over the photograph (not `Camera.tsx`: `camera.ts` is the follow
  camera, and macOS would not tell them apart):
  - **point at the lens** and the flash window warms over half a second, then
    the shutter goes — a burst from the flash and the room lit white;
  - **a print feeds out of the slot**, square to the camera's face and clipped
    at the lip, blank grey-green, developing over five seconds as it comes and
    after; it tips off the lip onto the table in an arc and lands on a pile,
    lying flat in the table's perspective, nearer ones larger, with shadows;
  - **the pile sorts itself** once three have landed: into four stacks by what
    is in them — people, food, outdoors, places — the app's albums nobody had
    to make. The next print lands on the pile and the table sorts again.
  One shot per visit to the lens, and none while a print is still coming out.
  The prints stay on the table across a swipe away and back; the thirteenth
  takes the oldest's place. Never the visitor's own camera — a photo app
  whose point is privacy does not ask for the webcam to make a joke. Under
  reduced motion: no flash, and a print is simply there, developed, sorted.
  Without a script: the camera on an empty table. Draws only while something
  moves.

- [x] **Scrubble's plate: the move you missed** — a board in the middle of a
  game on a wooden table, seen from the player's chair, and the rack in front
  of it (`tools/art/scrubble-source.png`; opaque, 79 kB). The picture is the
  board and the rack *empty*: every letter is drawn, so every letter and point
  value is right. The position is `src/scrubble.ts` — nine words (HAZY,
  PAPER, SCREW, WASP, PEPPER, SCORE, FRY, GLAZE, RAFT) and the rack
  R E T A I N S — found by a seeded search for a position with a good story
  and checked by `tools/moves.py`, a brute-force move generator against
  ENABLE (the public-domain tournament list) that does what Scrubble does:
  anchors, cross-checks, premiums on new tiles only, fifty for a full rack.
  It finds **1,755 legal moves**. The board's grid is a homography fitted to
  the eight triple-word centres in the picture (within 3 px), and its
  premiums are the standard layout, which the picture follows.
  `src/Tiles.tsx`, a 2D canvas over the photograph:
  - **hover the rack** and the board wakes: the anchors — the empty squares
    next to a tile, where any move has to start — glow for a moment; then the
    tiles lift off the rack one by one, arc across and set down as the best
    move on the board: **RETAINS** down the right-hand edge, turning PEPPER
    into PEPPERS on a double word, 94 with the fifty-point bingo. The word and
    the words it crosses light up;
  - **under the rack** a readout: `#1 OF 1,755 LEGAL MOVES`, the word, the
    score counting up, the crosswords and `BINGO +50`;
  - **leave and hover again** and the tiles fly home, and the next hover
    plays the next one down the list — NITRATES through the T of RAFT (#11,
    68), AIRSCREWS round SCREW (#20, 56), TRAINS, the six a person would
    probably have found (#23, 42) — then the best again. Tied moves share a
    rank.
  Phones: a tap on the rack plays it. Under reduced motion: no glow, no
  flight, the move is simply there. Without a script: the position and the
  rack, standing still, in SVG. Draws only while something moves.
  `scrubble.check.ts` plays every move again on the board and holds its
  score, crosswords and rank count; `npm run check` runs it (twelve checks).

Open, and Seb's:

- **The camera on hardware** — the flash's strength, the develop's five
  seconds, where the four stacks lie (`STACKS`, `PILE`, `TIME` in
  `Instant.tsx`).
- **The easel on hardware** — the brush's size, how far a load goes, and how
  strongly the painting models the strokes (`BRUSH` in `Studio.tsx`, the
  value curve in its shader).
- **The iceberg's water on hardware** — how hard a stroke should hit
  (`SEA.push`), how far the view bends (`SEA.bend`), how heavy the ice is.
  Swiftshader draws it, but not at a speed worth judging.
- **The board on hardware** — the flight's pace, the anchors' glow, the
  readout's size under the rack (`TIME` in `Tiles.tsx`).
- **The title's slide** is the mark redrawn as geometry —
  `src/assets/logo/logo-vector.svg`, written by `tools/logo-vector.py`, which
  says at its top what it changed from the generated master (exact 45s and
  band widths, true half-circle ends, one gap, opaque, one gradient). Only
  the stage draws it; the corner `.brand` and everything else still draw
  `logo.py`'s webps. `Mark.tsx` reads its shapes out of the file by class and
  answers the cursor two ways, which replaced the dither: **the cursor is a
  light** in front of the picture — each face has a direction it faces
  (`FACE`) and is lit or shaded by how much more or less it faces the light
  than at rest, so at rest it is the drawing exactly, with a sheen sliding
  after it — and **a slight tilt**, the stem, the top stroke and the folded
  flap on three layers 0, 22 and 40 px deep turned up to 7 degrees towards
  the cursor, the flap casting its shadow away from the light. Both are
  weighted by how near the cursor is — all of it over the mark, none of it
  half the mark's width away (`REACH`) — and read off the window, not the
  slide: following the cursor anywhere on the slide made the light jump
  back to rest at its edge. Shade is
  capped lower than light and both are tinted (`MOST`): shading cyan reads
  as dirt, and white over the blue end goes milky. The fly-in stayed — the
  two strokes from opposite corners along the diagonal on every arrival,
  CSS, from first paint and with JS off — and **the ribbon folds into shape**
  on top of it, every angle in the mark. The strokes fly in as straight
  ribbons — the top one a bar running off to the right, the stem a post
  running up — and are cut, out of the drawing's own silhouettes, into the
  pieces they bend at. The corner is a true fold: everything past the
  crease is a two-sided leaf that turns 180 degrees about it, its other
  side the ribbon mirrored over the crease and straight (0.75 s from
  0.3 s, while the strokes are still flying). The two elbows are mitred, which no single fold of a straight
  strip makes, so they are bends: each band swings in the plane about the
  point where its axis meets its stroke's, band B over the stem with the
  fold (from 0.35 s) and band A out once the fold is past edge-on
  (from 0.75 s, landing about 1.4 s in, a quarter-second after the
  strokes). Band A carries a wedge that fills
  the notch a mitre opens when straight and sits under the strip once bent.
  Pivots, axes and angles are all read off the drawing. Two things found on
  the way: open, the leaf lies at the top stroke's depth so the crease
  edges meet (at different depths perspective parted them into a dark
  line), and each band is an `<svg>` of its own rather than a group in one
  — Chrome draws an animated transform on an SVG group inside a turning 3D
  leaf squashed to a sliver. The fade stays off the 3D wrappers, because
  opacity flattens what is inside it. Under reduced motion no flight and
  no tilt, no fold, and the light follows rather than eases. Seb's eye:
  `FACE`, `GAIN`, `TILT`, the depths in `index.css`, the fold's timing, and whether the corner mark
  should become the vector too.
- **Frame rate on hardware** — 16.5 ms a frame in headless Chromium at 2x,
  where the vsync is the ceiling; a 2022 laptop is the real test.
- **The pacing** — `HOLO` in `Hologram.tsx`: the rain and settle, the
  flicker's interval, the half-second before a solve and its 2.1 s.

## The case study is a stage — PolarSense first

The flat case study was one column of prose, and the rest of the site had
moved past it. PolarSense's is the prototype for all five: its plate from the
index, pinned in a column beside the prose (≥ 60rem), played by the reading
scroll — one act per heading, and each act is what that section argues.
`src/Sounding.tsx`, `STAGE` in `case-study.tsx` (keyed on `landmark`, like
`OVERLAY`), and "the study" in `index.css`.

The logo is a bar chart of columns, a little above the line and most of it
under; a parquet file keeps its schema in the footer, at the *end*. So:

- **Top of the page** — the plate as the index showed it. The editor
  (`df.filter(pl.col("re▍`, *No suggestions*) comes in on the page's first
  scroll, not on its heading, which is already in the window when it opens.
- **What I chose** — a sounding line drops past every row group ("never
  read") to the berg's lowest tip, the footer lights (2 byte ranges), and
  `region`, `revenue`, `returned` rise through the water into the completion
  list, which opens from one line to full.
- **What I rejected** — `python -c "import polars"… starting kernel`, struck
  through, "runs nothing". It holds for the whole section and goes when the
  next heading comes (two timelines, so two boxes: in on `--s3`, out on `--s4`).
- **What it cost** — `…pivot` joins the list as a *guess*, and the preview's
  "transforms not applied".
- **The outcome** — the file goes 200 → 40,000 → 400,000 → 4,000,000 rows;
  the footer, and what is read, stay the same size.

**No script drives any of it.** Every `h2` of the prose is a named view
timeline (`--s1`…`--s5` by `nth-of-type`), `timeline-scope` on `.study` lifts
the names to the stage beside the article, and each act is CSS
scroll-driven animation over a slice of `cover` — it plays as its heading
rises from the foot of the window to the middle, holds while the section is
read, and runs backwards scrolling up. The one piece of JavaScript added:
`Iceberg.tsx` now publishes the roll and heave it draws (`--ang`, `--bob` on
the plate), so the line and the footer, which are fixed to the ice, ride it.
The iceberg itself is the index's, cursor-stirred as there.

**Shared by every case study already**: the gold rule over each heading fills
as the heading comes up the window (`--fill`, a registered property, off the
heading's own `view()`). That, the five heading timelines and the pinned
column are the common grammar the other four stages would reuse.

**What the stage is with less.** What is drawn with no animation at all is the
last act, so without scroll timelines (Firefox stable, still behind a flag),
under `prefers-reduced-motion`, and with no script, it is the outcome
standing still beside the complete prose. Under 60rem there is no stage — a
pinned strip would sit on the reading. The completion list opens with a
`grid-template-rows` 0fr → 1fr, inside a fixed-height slot, so the ice never
moves or resizes between acts.

Invariant 2: the figure is `aria-hidden` decoration; its words are code and
labels (`footer`, `never read`, `runs nothing`), in English on all three
locales, as the index's signature already is. The prose says all of it.

Verified on a throwaway install in Claude's container: `tsc -b`, all twelve
checks, `npm run build`, and Chromium renders at every act (swiftshader). The
case-study chunk is 1.56 kB gz; `Iceberg` was already in the index's.

Open, and Seb's:

- **The pacing** — where in each heading's `cover` an act plays (the
  `animation-range`s in "the study"); whether act 1 belongs on the first
  scroll; whether the kernel should stay the whole section.
- **The phone** — no stage under 60rem. A strip that plays and then scrolls
  away is the other choice.
- **Firefox** — gets the outcome, still. Stepping per section there with an
  `IntersectionObserver` is ~20 lines if it matters.
- **The other four** — Arts by Sandra (strokes that converge into one form),
  Scrubble (1,755 moves counted, the ranked moves dropped), Memojo (the roll
  sorting itself), Sudoku (scroll *is* the search, `trace()` scrubbed).

### Corrected on 30 Sep: the committed PolarSense stage was the first draft

`241fa5f` carries the first version of `Sounding.tsx` and its CSS, not the one
this section describes: a write-back from Claude's container delivered a stale
copy. The fixes are in now — the completion list opens from one line (a
`grid-template-rows` 0fr → 1fr) inside a fixed-height slot so the ice never
resizes, the kernel card is opaque and holds for its whole section. The
figure's class is `pinned sounding`: `.pinned` is the shared column now.

## Memojo's stage — the darkroom

`src/Darkroom.tsx`, `ramp` in `STAGE`, and "Memojo: the darkroom" in
`index.css`. The index's instant camera on its table, and the twelve prints of
`memojo.photos.avif` doing what each section says the app does:

- **Before the first heading** the flash goes and the prints land anyhow on
  the table — the camera roll, unsorted. On the page's first 7rem of scroll:
  on a tall window the first heading is at 70% when the page opens.
- **Search** — the prose's own four sentences type into a search box, one
  after another; each finds its print (the atlas's first four *are* those
  sentences), shown in the box and ringed where it lies on the table.
- **Albums** — the prints glide into four named stacks as the index fills.
- **Diary** — dealt into two rows in the order they were taken, dated
  `dd.mm` (the same in three languages).
- **Phone to phone** — two phones on the table; the rest go home, and
  "Outdoors" goes onto the first and across to the second over a dashed line
  with nothing in the middle.
- **Private** — aeroplane mode switches on, `↑ 0 bytes uploaded`, and *Not a
  backup*.
- **What is here** — the phones go, the album comes home: the table as the
  index shows it, with the app's facts in the box. This is also what the
  stage is with no animation (reduced motion, no scroll timelines, no JS).

**One element per print.** Each carries six animations — one per move, each
on its own heading's timeline — with `animation-composition: add`: a move is
the difference between two places, the print sits where it ends, and however
far the page is scrolled the legs already run sum to where it should be
(`scale` multiplies under `add`, measured in Chromium before relying on it).
The same trick lets a label or a card come and go on several headings:
opacity that adds. The prints lie on a plane tilted into the photograph
(`.table`: 900 × 1650 table units, `rotateX(62deg)` from its near edge), so
they move, turn and shrink in the table's own space.

**When.** Memojo's sections are short — the diary is 248px — so every act
plays in one band, while its heading rises from about 60% of the window to 35%
(`cover` ≈ 40–65%), which fits between one heading and the next from 800 to
1080 tall (measured: headings at 754, 1405, 1880, 2128, 2547, 2996). The
search spreads its four sentences over the first heading's `cover` 38–84%,
because that section is long. The timelines now go to `--s8` (the sudoku has
eight headings).

**Words.** The stage's labels are per locale in `WORDS` beside it, not in
`src/i18n` — the queries are the prose's own lines, copied from each
language's MDX. FR and NL are unreviewed.

Verified in Claude's container: `tsc -b`, `npm run check`, `npm run build`,
Chromium renders through every band at 1440 × 900, one at 1920 × 1080 in
French, reduced motion (the outcome), and PolarSense after the `.pinned`
rename. The case-study chunk is 3.7 kB gz with both stages.

Open, and Seb's:

- **The pacing**, on a real scroll wheel and trackpad — the bands, and
  whether the search's four sentences go by too fast.
- **The table's tilt and the prints' size** (`.table` in `index.css`,
  `STACK_*`, `SCATTER`, `diaryAt`, `PHONES` in `Darkroom.tsx`).
- **The FR/NL labels** in `WORDS`.


## The way back from a case study

Every case study read on the flat site has the world's arrow in the top-left
corner now — the same `.leave.prev` glass, fixed, so it is there however far
down the page is read — and it goes back to the index *where the visitor left
it*: the project's card across the middle, its slide on stage. The "All work"
link at the foot does the same. A case study the world opened keeps its own
arrow and cross, which go back to the world. `locale.tsx` (first in the tab
order after the skip link), `case-study.tsx`, `Work` in `routes/work.tsx`.

How: both links go to `/{lang}/work` with `state.card` set to the project and
`preventScrollReset`, and `Work` puts that card where the snap had it in a
layout effect — before the first paint, so the view transition captures it in
place and the page shrinks back into the card it grew out of (the index names
the card `study` while a transition to or from its case study runs). Not a
`#p-` hash: the router scrolls a hash with a plain `scrollIntoView()`, top-
aligned and — then — smooth, the whole ledger swept past. Deep links work the
same way (straight into a case study, then the arrow, lands on its card), and
so does the browser's back button, which the router restores itself. Without
JavaScript the arrow is a link to the top of the index.

The stage no longer swipes on arrival: a slide moves only when `on` and `was`
differ, and the index's first sighting of where the page is — back, forward,
reload — is placed rather than travelled to.

**Found on the way: the document's `scroll-behavior: smooth` is gone.** It
was there for the chart's anchors and reached every scroll the router makes.
Chrome reads smooth-or-not off the style it last computed, which at the
router's `scrollTo(0, 0)` is still the page before's — so a case study opened
from the foot of the index arrived scrolled to its end and slid up for a
second, its stage rewinding every act on the way. Scoping it to the index with
`:has()` was not enough, for the same reason. The chart's islands glide by
script (`glide` in `routes/work.tsx`, instant under reduced motion) and every
page arrival is instant. The one thing that went with it: an island click no
longer writes `#p-slug` into the address bar.

Verified in Claude's container (Chromium): back by the arrow lands on the
exact scroll position the visitor left from (3260 of 3260), by the foot link
and by the browser's back button on the project's card with its slide on
stage, a deep link then the arrow on its card, a case study entered from the
bottom of the index in one scroll event to 0 (was five, over a second), no
slide moving on any arrival, tab order skip → arrow → menu.

## The Sudoku Solver's stage — the scroll is the search

`src/Backtrack.tsx`, `sudoku` in `STAGE`, and "The Sudoku Solver: the search"
in `index.css`. The index's projector beside the prose, the board drawn into
its panel with `Hologram.tsx`'s own geometry and glyphs (`GRID`, `atlas`, and
`Still` for the page with no script, all exported for it). Eight acts:

1. **The problem** — the first empty cell's row, column and box light in turn,
   then what is left for it, then what is left for every open cell.
2. **What I chose** — the scroll is `trace()`: the search itself, 8,950
   writes, the one being tried in white, and scrolling up takes them back.
   The box counts the move and the take-backs.
3. **What it got wrong**, in three, at its three bold paragraphs: the 2019
   search reaching the full board and carrying on — `enumerate()`, 3,742 more
   writes, every one of them taking a digit back until the puzzle is empty
   again — with the frame gone red; the JavaScript's scan passing the first
   empty cell and keeping the last; "Wait for It…", struck through on a
   dimmed panel over a spinner that has stopped.
4. **What it cost** — 162 elements counted onto the grid, 81 inputs and 81
   divs.
5. **Going back to it** — the fixed search, a gold frame at `return true`, and
   the board as the 81 characters `parseBoard` reads, under the grid.
6. **Reading a puzzle from a photo** — the same puzzle printed on newsprint
   tilts in as a phone would see it, is rectified onto the panel, its ten
   lines each way found, its 31 digits read in scan order, two in amber.
7. **What the photographs taught me** — a read of 42 digits that is not a
   sudoku, its 21 conflicts red (the seed is the first that gives exactly the
   impostor's 21), refused, and four corners placed by hand.
8. **The outcome** — the solved board.

**The one stage with a script,** because it scrubs 8,950 moves, and because
this page's sections run from one paragraph to eight, so each act spans its
whole section rather than a band of its heading: a section is read from when
its heading crosses 60% of the window (`LINE`) to when the next one does, and
the last act ends at the foot of the page. Drawn only when the scroll moves;
nothing moves on its own. Under reduced motion it is the last act, standing;
with no script the index's panel, standing (`Still`), with the outcome's card.

`sudoku.ts` gained `enumerate()` (the 2019 search that never says it has won)
and `conflicts()` (the rule check a photo read is judged by);
`sudoku.check.ts` holds both — the same writes as `trace()` up to 8,950, the
solution there, the puzzle again after all 12,692, 3,742 after the win, and a
duplicate caught in a row, a column and a box.

The words in the box are per locale in `WORDS`; FR and NL unreviewed. The
case-study chunk is 9.8 kB gz with all three stages (it was 3.7): this one
and `Hologram`'s glyphs.

Verified in Claude's container (Chromium): every act at three points through
its section at 1440 × 900, French at 1920 × 1080, Dutch, reduced motion, no
JavaScript, no page errors; `npm run check`, `tsc -b`, `npm run build`.

Open, and Seb's: the pacing on a real trackpad (the search's `p ** 2.2`, the
sub-act splits), whether act 1's pencil marks are too busy, and whether the
outcome should be the solved board or the index's puzzle.

## Arts by Sandra's stage — the atelier

`src/Atelier.tsx`, `easel` in `STAGE`, and "Arts by Sandra: the atelier" in
`index.css`. The index's easel beside the prose, and the case study's own
argument painted on its canvas: three businesses arriving three ways in three
languages, funnelled into one form.

- **Before the first heading** — the canvas as the index shows it, primed,
  with its underdrawing (`sketch.avif`, multiplied, as the index does with no
  WebGL).
- **The problem** — three strokes from three corners, cadmium red, cadmium
  yellow and ultramarine: classes, artworks, the studio. Beside each, the
  question it keeps bringing in the language it arrives in — French, English,
  Dutch, the same on every locale's page, because that is the point. They do
  not meet. On the page's first 9rem of scroll: the first heading is half way
  up the window when the page opens.
- **What I chose** — they run on and meet in front of the jug, and one broad
  stroke — the form — sweeps down from there through the pears. Wherever
  paint has been, the painting shows through the drawing: every stroke is
  drawn twice, as a mask over `painting.avif` and in colour on top while it is
  wet, and the colour dries off.
- **What I rejected** — viridian and umber, a shop and a calendar, laid down,
  named, struck through and wiped.
- **What it cost** — a placeholder hatch and three "content to complete"
  notes pinned to the canvas: the structure finished, the content not.
- **The outcome** — the notes come off. The painting where the funnel ran,
  the drawing everywhere else — where the project honestly is, and also what
  the stage is under reduced motion or without scroll timelines.

CSS only, like PolarSense's and Memojo's. A stroke's two legs are two
animations on two timelines that add (`animation-composition`), as Memojo's
prints do; the bristle edge is one `feTurbulence` displacement shared by the
mask and the colour. Timing measured, not guessed: headings at 397, 845, 1293,
2287, 3109, so acts 2–4 play while their heading rises from 62% of the window
to 38%, and the last early, because the page ends with its heading half way up.

Found on the way: `.studio` is a global rule (the index easel's WebGL canvas,
`position: absolute; inset: 0`), and a stroke keyed `studio` inherited it —
the Dutch question stretched into a slab down the canvas. The key is `rental`.

The box's words are per locale in `WORDS`, FR and NL unreviewed; the three
questions and "content to complete" are the same on every page on purpose.

Verified in Claude's container (Chromium): every heading's band at 1440 × 900,
the first scroll, French at 1920 × 1080, Dutch, reduced motion, no JavaScript
(the CSS still plays), no page errors; `npm run check`, `tsc -b`, `npm run
build`.

Open, and Seb's: the strokes' paths against the painting (the red and yellow
legs reveal mostly its dark ground), the bristle's roughness
(`#atelier-bristle`), and the pacing on a real trackpad.

## Scrubble's stage — the review

`src/Rack.tsx`, `board` in `STAGE`; its box shares the Sudoku stage's styles
(`:is(.backtrack, .rackstage)` in `index.css`). The index's board and rack
beside the prose, and the review the app is for:

- **Before the first heading** — the position and the rack, as the index has
  them.
- **The problem** — TRAINS goes down, 42, number 23 of 1,755: the move a
  person finds. Then the seven squares of RETAINS, the move that was there,
  outlined in gold.
- **What I chose** — TRAINS back on the rack; the anchors light; the across
  pass sweeps the rows and the down pass the columns while the count climbs
  to 1,755.
- **What I rejected** — the rack shuffled through its orderings, counted to
  5,040: the permutation solver the prose turns down.
- **What it cost** — the board cleared and entered again word by word, a tap
  and a dialog a tile, 33 of them; then the values turn French, and the two
  tiles that change — W and Y, to 10 — take the gold edge.
- **The outcome** — RETAINS, number 1, 94, PEPPERS, bingo +50.

A script, like the sudoku's, because every letter and value is drawn — so
every one is right: `Tiles.tsx`'s tile, readout and rack lip moved out of its
effect into `drawTile` and `drawReadout` (with an optional value, for the
French), and both stages draw with them. The positions and moves are
`scrubble.ts`'s, the ones `scrubble.check.ts` scores.

Found on the way, and fixed in both scripted stages: the first heading sits
above the 60% line before the page is scrolled, so the first act opened half
played — TRAINS in mid-air, the sudoku's row already lit. The first act
starts on the first scroll now (`marks[0]` in `read()`).

The case-study chunk is 14.7 kB gz with all five stages (9.8 before this
one): `Tiles`' drawing and the stage.

Verified in Claude's container (Chromium): every act at three points at
1440 × 900, the unscrolled page, French at 1920 × 1080, Dutch, reduced
motion, no JavaScript, no page errors; the index's own plate still plays;
`npm run check`, `tsc -b`, `npm run build`.

Open, and Seb's: the pacing on a trackpad, whether the French values want to
be larger than the tile's own corner digit, and the card words in FR and NL.

## Scrubble reads the board

The app gained an optical reader (v1.1.0, `lib/services/board_import/` in
its repository, `docs/board-import.md` there): a screenshot or a photo in,
corners found or dragged, warped and snapped to the grid, occupancy from
pixels, ML Kit text recognition on the phone with a glyph-matching fallback,
and the result validated against the dictionary before a review screen.

- [x] **The case study says so, in all three locales.** "What it cost" no
  longer calls photographing the board a different project: three new
  paragraphs say how the reader works, how it refuses to trust itself, the
  numbers from the repository's own accuracy run (96.5% of letters raw, 98%
  validated, 175/177 on real screenshots, 12 boards, 1–3 s), and what it
  costs — mobile only, parallax, physical blanks, and that a screenshot of an
  online game blurs the analysis-board-not-assistant line the page is built
  on. The summary and the English `stack` (`ML Kit`) say so too.
- [x] **Still five headings**, so `Rack.tsx`'s acts land where they did. The
  "What it cost" act still enters the board tap by tap, which the prose now
  calls the cost the reader was built to pay — true, but the act could show
  an import instead.

Open, and Seb's: the FR and NL paragraphs are unreviewed; "I built it
anyway" is a position written in his voice and is his to keep or cut; "The
outcome" now says the icon, the privacy policy and the word list are done and
the Play Store review is what is left — when the listing is live it wants the
link (`play` in the English frontmatter, as Memojo has it) and that paragraph
rewritten; and the privacy policy does not mention
camera or photo access, which the store review may ask about.

## Scrubble is Sqrubs

The app is **Sqrubs** now, and so is its slug: the case study is
`/{lang}/work/sqrubs`, the privacy policy `/sqrubs/privacy`, and the files,
`src/sqrubs.ts`, its check and the plate's source all moved with it. The old
addresses are not redirected, by Seb's call — `/…/work/scrubble` and
`/scrubble/privacy` are 404s from the next deploy, so the Play Console's
privacy-policy URL has to change with it. One thing did not move: the board's
island. Its coastline is detuned by `seedOf`, the slug's letters summed, and
`sqrubs` would have reshaped the rim by up to ±22%; `CUT_AS` in `plateau.ts`
keeps the seed it was cut from. The headings above keep the old name; they are
history.

## Measuring

Phase 0 of the anime-look plan (the "Smoother world, anime look" doc). Every
number above this section came from swiftshader, a CPU, and the one lever
that measured nothing there — the coarser water mesh — was never tried on a
phone. This is what lets a phone say what each part of the world costs it.

### The readout

`?debug` now prints four lines top left, twice a second, over the last 240
frames (four seconds at 60 fps):

```
58 fps · 17.1 ms median · 31.4 ms worst 1%
gpu 9.2 ms · 146 calls · 500k tris · 2 compute
1170×2532 @ 1.25 · phone tier · WebGPU
off: noise
```

- **median and worst 1%** — frame to frame, so it is what the visitor gets.
  No average: an average hides exactly the frames that are felt. The worst 1%
  is the stutter.
- **gpu** — WebGPU timestamp queries, turned on only when the page is loaded
  with `?debug` (`trackTimestamp` in `Scene.tsx`). `n/a` where the device has
  none, which today is most phones and Safari.
- **calls, tris** — the whole frame, every pass of `Post` included. The
  renderer resets its counters before r3f draws, so `Profiler.tsx` resets them
  itself instead.
- The line under it is the drawing buffer, the pixel ratio, the tier and the
  backend. The old `?debug` fps counter is gone; this replaces it.

### The switches

Read once at load, like everything in `device.ts`:

| Query | What it does |
|---|---|
| `?tier=phone` / `?tier=desktop` | either tier on any machine; works without `?debug` |
| `?debug&off=post` | renders straight to the canvas (`Direct` in `Post.tsx`) |
| `off=dome` | hides the sky dome |
| `off=water` | hides the sea surface |
| `off=noise` | every fractal noise field returns zero — `noise.ts`, the one door they all go through now |
| `off=isle`, `islands`, `landmarks` | hides that group |
| `off=rider` | hides his body; the rig, the board and the behaviour stay |
| `off=spray` | unmounts the particles, compute and draw |

Several at once: `?debug&off=post,noise`. A part is hidden rather than
unmounted wherever something else reads it, so what is timed is the drawing.
`off` is ignored without `?debug`. A part's cost on a device is its frame time
with and without it.

### What the container could say

The same harness as "Frame cost" (a built copy, headless Chromium,
swiftshader, WebGL2 — the WebGPU adapter there fails on texture-view swizzle,
which is the browser and not this change), 1280×800, ten frames or so per
run, so only the large differences mean anything:

| `off=` | Median frame | Triangles |
|---|---|---|
| nothing | 2,307 ms | 500k |
| noise | 1,090 ms | 500k |
| water | 1,614 ms | 385k |
| rider | 2,167 ms | 318k |
| isle | 2,060 ms | 346k |

- **Noise is half the frame** on a CPU rasteriser. That is what the baked noise
  texture in Phase 1 goes after, and `fractal()` is already the place it lands.
- **Hiding the rider takes 182k triangles off, twice his 91k**, because his
  outline (`OUTLINE` in `Ship.tsx`) is an inverted hull over the whole skinned
  mesh — the same technique the anime look will use everywhere. Every triangle
  taken off him is taken off twice.
- `post`, `dome`, `islands`, `landmarks` and `spray` were inside the noise of
  ten frames here. The phone is what decides those.

### Verified, on a throwaway install in Claude's container

- [x] `npm run typecheck`, `npm run check` and `npm run build` pass; `oxlint`
      adds no warnings
- [x] Canvas chunk 478 kB gz (budget 600); `stats.ts` is all the first route gains
- [x] Readout renders on a desktop viewport and an emulated phone, clear of the
      logo and the menu button; every `off=` value takes its part out
- [x] Without `?debug` nothing changes: no timestamps, no `off`, `Profiler`
      not mounted

### Needs Seb

- [x] Run it on a real phone — an iPhone SE and a Pixel 10a, 6 Oct — and fill
      in the table below. Roam rather than open a
      landmark: flying into one navigates without the query string, and
      `?debug` goes with it.
- [x] The same on a laptop — a MacBook Pro M3.
- [x] One more baseline run on the Pixel — 8.1 ms.

GPU time per frame, ms, with each part taken out (`off=`). Spawn view,
standing still, 6 Oct 2026, measured on the deployed build:

| Device, browser | Backend, buffer | nothing | post | noise | water | dome | rider |
|---|---|---|---|---|---|---|---|
| MacBook Pro M3, Chrome | WebGPU, 2268×1293 @ 1.5 | 8.1 | 4.9 | 3.6 | 5.0 | 7.3 | 8.8 |
| Pixel 10a, Chrome | WebGPU, 514×981 @ 1.25 | 8.1 | 7.7 | 5.0 | 5.6 | 7.8 | 7.1 |
| iPhone SE, Firefox (WebKit) | WebGPU, 468×673 @ 1.25 | 22.7 | 15.2 | 14.0 | 21.1 | 21.0 | 20.9 |

- **Every device holds its refresh rate at spawn**: 120 fps on the Mac, 60 on
  both phones. The slowest 1% of frames is 9.4 ms on the Mac and 17–21 ms on
  the phones — a dropped frame now and then, not a slow world.
- **The Mac has no headroom.** 8.1 ms of GPU against an 8.3 ms frame at 120 Hz:
  anything heavier than the spawn view drops it to 60.
- **Noise is the largest cost on every device** — 56% of the Mac's GPU time, 38%
  of the iPhone's, 38% of the Pixel's. Post is second (40%, 33%, 5%). Those are the two things the
  plan goes after first: the baked noise texture and the phone frame without
  post.
- **The rider's triangles cost next to nothing.** Taking away 182k of them
  changed the GPU time within the noise of the measurement on all three. His
  repaint is art direction; there is no performance case for decimating him.
- The water is a real cost on the Mac and the Pixel (3 ms of 8); the dome is not
  (under 1 ms anywhere).
- The iPhone's GPU times add up to more than its 17 ms frame, which a tiled GPU
  can do when passes overlap; read them against each other, not as absolutes.
  It also showed no waves, which is invariant 6 doing its job if the phone has
  Reduce Motion on — the shader cost is the same, the spawn point is not.

## Phase 1 — baked noise, and a pixel ratio that follows the frame rate

The two things "Measuring" pointed at that keep the look exactly as it is.

### Baked noise

`fractal()` (`noise.ts`) no longer computes MaterialX Perlin noise per pixel.
One tile of the same noise is baked at load into a 128³ single-channel 3D
texture (2 MB of GPU memory, nothing downloaded) and every octave is one
filtered read of it.

- **Same field.** `noiseBake.ts` is Perlin's improved noise — the twelve edge
  gradients, the quintic fade and the 0.982 scale `mx_perlin_noise_float`
  uses. Only the hash differs, so the features fall in different places with
  the same size and spread: mean 0.000, standard deviation 0.264.
- **Tiles at 32 noise units**, four texels to a lattice cell. The smallest
  repeat in the world is 10 m, on the whitecaps; side by side with the computed
  noise, no repeat could be seen on the water, the isle or the clouds.
- **Baked in a worker** (`noise.worker.ts`), about 0.1 s on a laptop, more on a
  phone, while the models load. Until it lands the texture reads as zero; if a
  worker cannot be made it bakes on the main thread.
- **The fields are not the same pixels.** Clouds, foam and the isle's clumps
  are where the new hash puts them. Nothing else moved.
- `?debug&off=baked` puts the computed noise back, to compare on a device.

Container, swiftshader WebGL2, `off=adapt` on both, median frame:

| | computed noise | baked | noise off |
|---|---|---|---|
| 1280×800 @ 1 | 2,183 ms | 1,122 ms | 1,090 ms (Phase 0) |
| phone, 487×1055 @ 1.25 | 1,039 ms | 569 ms | — |

Baked noise costs almost exactly what no noise did. On the real devices that
should be most of the 4.5 ms the MacBook spent on it and most of the 3 ms the
Pixel did — which is the measurement to make next.

### The pixel ratio follows the frame rate

`Resolution.tsx`. The world starts at the ratio it always had and stays there
while the frame rate holds — which is everywhere measured so far. Two seconds
under 80% of the refresh rate steps the ratio down a quarter of its range
(computer 1.5 → 1, phone 1.25 → 0.75); five seconds back at the refresh rate
steps it up. After four changes of direction it settles at the lowest it went.
Its own controller rather than drei's `PerformanceMonitor`, which counts a rise
at the top of the range as a change of direction and so gives up after ten
seconds on any device that was already fine. `?debug&off=adapt` holds it.

### Not done, and why

- **Shader warm-up.** `compileAsync` compiles for the canvas, not for `Post`'s
  MRT targets, so it would not warm what is drawn; the alternative is one frame
  with culling off, heavy, and it would land on the opening run. Worth doing
  only if flying shows hitches: watch the worst 1% while flying past landmarks.
- **Lighter rider and ship.** The rider's 182k drawn triangles measured as
  nothing on all three devices.
- **A camera-following water mesh.** The water's cost is its shader, and most of
  that was the whitecap noise, now baked.
- **Merged landmark meshes, fewer spray sprites.** 100–150 draw calls and one
  compute pass are not where the time is.

### Verified, on a throwaway install in Claude's container

- [x] `npm run typecheck`, `npm run check`, `npm run build` pass; the worker is
      its own 1.6 kB chunk; canvas chunk 480 kB gz (budget 600)
- [x] Baked and computed noise side by side, desktop and phone viewports: same
      water, isle and sky, no visible repeat
- [x] Baked noise frame ≈ noise-off frame on swiftshader

### Needs Seb

- [ ] The six links from "Measuring" again on the three devices — and
      `?debug&off=baked` once on each, to see the saving directly
- [ ] Fly around for a minute on each phone with `?debug` and note the worst 1%
      near the landmarks: that decides the shader warm-up

## Phase 2a — the anime look, the pilot

Seb's call on 6 Oct: the anime direction is approved, the render pipeline may
change, the rider and the ship are repainted before anything is regenerated,
and the model-budget rows may be overridden where needed.

Behind a switch for now: **`?look=anime`** (`ANIME` in `device.ts`). Without
it nothing has changed. The pilot covers what the plan said it would — the
isle, its palms, the project islands' ground, the water and the clouds — so
it can be judged in place before the landmarks, the rider and the ship follow.

### What is drawn differently

- **`toon.ts`** — the light every cel-shaded material ends in, in place of
  `MeshStandardNodeMaterial`: three tones (shadow, a half-tone past the
  terminator, full sun) with edges a few hundredths of N·L wide, a shadow
  pulled toward violet, and a warm rim on the sun's side of a silhouette. Its
  full-sun brightness is the old sun plus fill, so a lit surface is as bright
  as it was. `MeshBasicNodeMaterial` plus this; the scene's lights are not read.
- **The isle** — the same bands in the same places as edges rather than ramps,
  pushed about by one short noise (`brush`) so they read as brushwork and not
  contour lines; canopy shade in patches; two-tone bark rings; fronds bottle
  green in shadow and leaf green where the sun comes through; violet basalt.
- **The project islands** — their four bands as edges, cel-lit.
- **The water** — three blues by depth with edges between them, the lagoon's two
  greens, the sky's reflection in patches where the chop tilts it, foam that is
  white or not, and thin pale contour lines drifting on the near water.
- **The clouds** — shapes with an edge, a lit body and a warm shaded belly.

### `?debug&turn`

Spawns on the water looking back at the isle — the view a screenshot needs
and the spawn never gives. Diagnostic only.

### Cost

Swiftshader, 1280×800, `off=adapt`: the spawn view 1,122 → 1,058 ms, the turned
view 1,382 → 1,087 ms (−21%). Cheaper as well as different, but the real
saving in this phase was always going to be the landmarks' and the post
chain's, which the pilot does not touch.

### Needs Seb

- [ ] Look at it — `pinchs.be/en/world?look=anime` on a phone and the laptop,
      and `?look=anime&debug&turn` for the isle face on — and say whether this
      is the direction, and what to push: the cloud shapes and the water lines
      are the two places most open to taste.

## Phase 2b — the anime look, everywhere

Still behind `?look=anime`; without it nothing has changed. The pilot drew
the isle, the water and the sky; this draws the rest of the world the same
way.

### Every lit material, in one place

The landmarks, the three hulls, the rider, the board, the stair and the fall
are forty-odd `MeshStandardNodeMaterial`s, many with colour, emissive and
opacity graphs of their own. They are not rewritten. Under `?look=anime`,
`toon.ts` replaces the lighting model on the class — `CelLightingModel`
instead of the physically based one — so every one of them lights itself in
the same three bands, violet fill and warm rim that `toon()` gives the isle,
from the scene's own two lights. The ore still glows, the lens still flashes,
the proximity tint still lands: only the light changed.

### Ink

`Ink.tsx` outlines every lit, opaque, one-sided mesh under it — the
landmarks, the hulls, the stair — with the inverted hull the rider and the
board already had, its push grown with distance so a landmark sixty metres
off is inked as thick on screen as the board. Skinned, instanced, transparent
and double-sided meshes are left alone, and so is anything that already draws
its own (`OUTLINE` in `Ship.tsx`). It looks again every half second, because
models arrive behind `Suspense`, and inks a mesh once; the outline is the
mesh's child, so it moves and hides with it. +50 draw calls, +21k triangles
at the spawn.

### The repaint

Seb's call: repaint first, regenerate only if it still looks out of place.
`tools/flatten.py` reduces each generated texture to a dozen flat colours on
the same UVs — k-means, then a mode filter over the labels so the generator's
baked shading becomes regions with edges — and writes `*.flat.png` beside the
model. `Ship.tsx` swaps it in under `?look=anime`; the meshes, the rig and all
seven clips are untouched.

| Model | Colours | Size | File |
|---|---|---|---|
| `surfer.flat.png` | 14 | 2048² | 365 kB |
| `surfboard.flat.png` | 8 | 512² | 8 kB |
| `pirate_ship.flat.png` | 12 | 1024² | 136 kB |

The rider's is at the source's full size: his texture is an atlas of
hundreds of small islands, skin beside wetsuit, and at half size the filter
bled skin into the suit along every seam. A few flecks are still there. They
are fetched only under `?look=anime` — 510 kB on top of the world's 2.41 MB,
inside the 3 MB budget — and until one lands the model wears its own texture.

### The spray

Under `?look=anime` a droplet is a disc with an edge rather than a soft dot.

### Tuned from the pilot

The water's contour lines are thinner, fainter and out of the lagoons, the
deep blue is lighter, and less of the sky's gold comes back off the chop.

### Cost

Swiftshader, 1280×800, `off=adapt`: the spawn 1,062 ms drawn the old way,
1,012 ms in the anime look with every outline. Cheaper than the world it
replaces, with fifty more draw calls.

### Not done

- **Speed lines while charging.** A nice-to-have from the plan; nothing in
  the look needs it.
- **Painted cloud cards.** The pilot's cel clouds hold up.
- **The case-study stages** (`Darkroom`, `Atelier`, …) are their own canvases
  and keep their look.

### Needs Seb

- [ ] `pinchs.be/en/world?look=anime` on the phones and the laptop: the
      landmarks up close (`/en/work/polarsense?look=anime` and the others), the
      rider, and the boat from the menu
- [ ] Decide whether the rider's repaint is enough, or he is regenerated
- [ ] Re-run the measurements with `?look=anime` — then Phase 3, the phone
      frame without post, and making the anime look the default

## Phase 3 — the anime look is the world, and a phone frame without post

### The anime look is the default

`ANIME` (`device.ts`) is on unless the page is loaded with **`?look=classic`**,
which keeps the lit world for comparing the two on a device. Deleting the
classic paths is Seb's call, once nobody wants the comparison.

### A phone draws straight to the canvas

`POST` (`device.ts`): a computer keeps `Post` — bloom off the emissive buffer,
then FXAA. A phone renders the scene straight to the canvas (`Direct` in
`Post.tsx`) with the canvas's own 4× MSAA as its anti-aliasing.

- **Why:** the chain writes the whole frame into two half-float targets and
  reads it back, and bandwidth is what a phone's tiled GPU is worst at. On the
  iPhone SE it was a third of the GPU time (22.7 → 15.2 ms, "Measuring").
- **Why MSAA and not nothing:** the ink outlines and the band edges alias
  without it, and on a tiled GPU 4× MSAA is resolved in tile memory before
  anything is written out — close to free there, unlike a desktop GPU, which
  is why the computer keeps FXAA instead.
- **What a phone loses:** the glow round the saucer's lamp, the ore and the
  camera's flash. They still are the brightest things in the frame; they only
  stop spilling. On a screen that size that is a few pixels.
- **Not done from the plan's phone table:** trimming the ink to the rider and
  board, and halving the spray. Neither measured as a cost.

`?debug&post` puts the chain back on a phone; `?debug&off=msaa` takes the
MSAA off; the readout's fourth line says which frame it is (`post`,
`direct + msaa`, `direct`) and which look.

### What the container can and cannot say

Swiftshader, phone viewport, `off=adapt`:

| Frame | Median |
|---|---|
| post | 525 ms |
| direct + msaa | 699 ms |
| direct | 370 ms |

Straight to the canvas is 30% cheaper on a CPU. MSAA there costs four
times the shading, which is exactly what a tiled GPU does not pay — so this
table cannot say whether the phone default is right. The phones can.

### Needs Seb

- [ ] On each phone, three loads: `?debug` (direct + MSAA), `?debug&post`, and
      `?debug&off=msaa`. If MSAA costs a phone more than a millisecond or two,
      it comes off and the edges go without.
- [ ] Re-run the laptop's six links: the desktop frame is the anime look now.

## Cleanup — one look, and nothing that does not ship

Seb's call on 6 Oct: the classic look goes, and so does anything in the repo
that is not used.

### The classic look, deleted

`ANIME` and `?look=classic` are gone, with every path they guarded: the lit
isle and its palette, the lit project islands, the Fresnel-blended sea, the
soft clouds, the soft spray. `toon.ts` lights every standard material in
bands unconditionally and `Ink` inks unconditionally. One palette per
surface, named plainly (`SAND`, `DEEP`…) rather than beside a second one.

### The repaint is in the models

`tools/flatten.py` now writes the flat texture into the glb in place of the
generator's JPEG, instead of a `*.flat.png` beside it that `Ship.tsx` swapped
in at runtime. The three PNGs, the loader and the swap are gone; the mesh,
rig and clips in each glb are byte for byte what they were. It has to be run
after `tools/surfer.py` or `tools/pirate_ship.py`, which write the
generator's texture back.

| Model | Before (glb + flat PNG) | After |
|---|---|---|
| `surfer.glb` | 1,063 + 380 kB | 1,097 kB |
| `surfboard.glb` | 174 + 15 kB | 99 kB |
| `pirate_ship.glb` | 1,174 + 146 kB | 1,049 kB |

The default load is about 330 kB lighter, and the ship another 270 kB when
it is chosen.

### Removed

- `?debug&off=baked` and the computed-noise path it switched to: Phase 1 is
  measured and done.
- `src/assets/hero.png`, `react.svg`, `vite.svg` and `public/icons.svg` — the
  Vite template's, imported by nothing.
- `LOCALE_LABELS` (`i18n/locales.ts`) and the `FALL_PAD` alias (`falls.ts`),
  exported and read nowhere.

### Kept, on purpose

- **Everything in `tools/`.** Each `.blend`, generator `.glb`, Mixamo `.fbx`
  and `tools/art/` image is read by a script that builds something in `src/`
  — the 22 MB `pirate_ship.glb` is `pirate_ship.py`'s input — and
  `polarsense-logo.png` is the input the PolarSense plate was generated from.
  Deleting them now would make the shipped assets unrebuildable; it would not
  make the repository smaller either, because they stay in its history.
- **`?debug` and every `off=` switch** — the phone measurements of Phase 3 are
  still to come.
- **`src/mdx.d.ts`** — flagged by `knip` as unused, but it is what lets
  TypeScript import an `.mdx` file.

### Verified, on a throwaway install in Claude's container

- [x] `npm run typecheck`, `npm run check`, `npm run build` pass; `oxlint`
      reports nothing new
- [x] The spawn, the ship and a landmark render as before, textures from the
      rewritten glbs


## PolarSense is an iceberg — a frozen mountain, an ice shore, and an island that floats

PolarSense's logo is a bar chart standing in water: seven bars above the
line, the middle one tallest, and most of the chart under it. The index
already puts it in water (`Iceberg.tsx`); the world now does too. Its island
is a floating iceberg, which **replaces the committed look of the mine** —
the terraced outcrop, the benches and the spoil are gone.

**The berg.** `src/berg.ts`, pure, with `berg.check.ts` beside it.
`BERG_PROFILE` replaces `PROFILE` for the one landmark shape that floats
(`FLOATS = 'mine'`, keyed on shape like `DECKS` and `RAMPS`): flat snow to
0.47 of the radius, a short roll-off, then the **ice shore** — a 10° run of
bare ice to the water at 0.86, steepening to 28° for its last stretch so the
berg has an edge at its waterline instead of a beach — and the skirt. It
stands `LIFT` = 35 cm higher than a plateau (80 cm out of the water). The
water round it is darker and bluer than a lagoon for 40% of its radius past
the shore (`underIce` in `Scenery.tsx`): the part of the logo under the line.

**It floats.** Three lightly damped oscillators — heave, and the surface's
slope along world X and Z — 2.4 s and 3.4 s, damping 0.14 and 0.12, so a hit
takes several swings to settle; drawn through soft caps of 30 cm and 4°
(Seb's "readable" choice). What moves it:

- **His weight**: standing on it sinks it 5 cm and leans it his way, up to
  0.7° at the snow's edge.
- **A landing**: a kick at the point he came down, sized by the fall —
  a cruise landing at the snow's edge is ~20 cm and ~3°.
- **Riding up the shore**: an arrival counts 0.35 of his speed as a fall
  (`ARRIVE` in `Ship.tsx`), so coming up fast dips the edge he came up and
  coming up slowly does nothing.
- **The mountain**: what its wall takes out of the board's velocity is a
  shove on the berg, which rolls along it.
- **The boat**: a shove when its hull first touches the mooring circle, as
  hard as it came in, and a steady lean for as long as it keeps pushing.
- **The swell**: a slow idle bob and roll with nobody there.

Under `prefers-reduced-motion` none of it runs: the berg is a still island.
`Afloat` in `Islands.tsx` rides the island mesh and the landmark group on
the pose, and `bergLift` — the same three numbers — lifts the floor the
board rides in `plateau()`, so the board stays on what is drawn. Small-angle
throughout; at 4° that is a quarter of a millimetre out at the waterline.

**The glide.** On the ice shore the board has no grip (`iced` in `Ship.tsx`,
`glide` in `berg.ts`). The velocity it came on with is kept — the lerp toward
the input is skipped — and the input only **turns** him: the board faces
where he is told to while the glide goes on where it was going. The ice
takes 4% a second. Two things still act on it, both on purpose:

- **The slope.** Gravity along the ground's gradient, which is the shore's
  fall *and* the berg's tilt — so a dipped berg slides him toward the low
  side. A man stopped halfway up the shore slides back into the sea; one
  riding in at cruise reaches the snow with most of his speed (both held by
  the check). Without it a board at rest on a slope would stand there.
- **A faint skate**, Seb's choice for a man stopped on the ice: below
  1.1 u/s the input pushes at 1.4 u/s², and above it nothing — so it is a
  way off the ice and never a way to steer on it (the check steers hard
  across a glide for a second: under a degree).

The snow on top grips as before. In the air nothing changed.

**The mountain.** `tools/mine.py`, rewritten. Seven ridges in the logo's
order of height — 1.15, 1.9, 2.9, 3.85, 2.75, 1.75 and 0.95 m — each the
lowest of five planes (steep flanks, a steep face, a fall behind, and a top
cut on a slant, which is all that is left of a bar), unioned with a soft max
over a low skirt: a massif whose skyline steps. The first pass was seven
hexagonal prisms and read as a city of crystal towers; the second, one
smooth peak, and read as nothing. The adit is cut into the foot of the
tallest ridge with a boolean as before, with square sets, a dark liner,
rails out across the snow and icicles off the cap; the head-frame stands on
the lowest ridge, cut flat for it. One material key, `ice_`, for the whole
massif (`Landmarks.tsx`): snow on anything that faces the sky, ice on the
walls going from white high on a face to the logo's cyan at its foot, faint
strata, and the veins kept as columns of clearer ice — the schema still in
it. Proximity tint 0.3, not 0.72, for Memojo's reason. 14.4k triangles,
316 kB (192 kB gz, was 166) — the whole world is ~26 kB gz heavier. The
frontmatter `size` grew to 6.8 × 4.4 × 4.6.

**The wall** is the mountain from 15 cm up (`WALLED.mine`: `part: 'ice_'`),
so the drift round its foot is ridden over and the rails and head-frame are
not walls; it knocks as **ice** — a new synthesised knock in `Sound.tsx`, a
lowpassed thud with a bright crack on it, instead of the steel bang.
`plateau.check.ts` changed with it: the massif is wider than the benches
were, so a board aimed at its centre grazes a corner on some bearings, and
the check now holds the bounce to the speed that went into the ice rather
than to a reversal. Never ending a frame inside the wall is held as before.

**Found on the way, and fixed: every project island was inside out.**
`PROFILE` is written axis-first, top-down, and a `LatheGeometry` winds its
faces by the order of its points — top-down winds every face *into* the
island. So the top faced the sea floor and was culled, and all three
project islands drew only the insides of their own underwater skirts: the
easel, the board, the ramp and the hologram stood on the water, over a
lagoon, and the surfer rode up a beach that was not drawn. It showed when
the berg's snow would not. `island()` now hands the lathe its profile
bottom-up — one line — and the plateaus, beaches and sand are back. **That
is a visible change to the other four islands**, back to what `Islands.tsx`
always described; if it was liked the way it was, that line is the revert.

### Verified, on a throwaway install in Claude's container

- [x] `tsc -b`, all thirteen checks (`berg` is the thirteenth), `oxlint`
      (nothing new), `npm run build`
- [x] Rendered headless (swiftshader, WebGL2): the berg from the approach
      and from beside it, the mountain in Blender's preview, a ride up the
      shore from the deep link — the berg dips on arrival, the board slides
      turned against its glide, and back into the sea when it stops
- [x] The Arts by Sandra island, drawn again

### Open, and Seb's

- **The feel of the glide and the rock, on hardware.** Swiftshader runs this
  twenty times slower than wall time, so the numbers are the check's and not
  a thumb's: `HEAVE`, `TILT`, `KICK_*`, `SHOVE_*` and `ARRIVE`; whether the
  slope should pull at all; whether the skate is too faint.
- **The colours.** Snow is pushed over white because the sun is low and
  behind every landmark, and at 0.9 it read lavender; the ice shore's cyan
  against it; the deep water ring.
- **The mountain's likeness to the logo** — three passes in Blender's
  preview and two in the world; the ridge table at the top of `mine.py` is
  where to push it.

## The archipelago is spread out — the world follows the chart

The five project islands were 24–43 units apart centre to centre, which is
5–15 m of water between two coasts and a second or two at cruise. Every `pos`
in the English frontmatter is now **2.5×** what it was, scaled about the
origin, and every `waypoint` keeps its old offset from its `pos` — so each
landmark's yaw (`landmarkYaw` faces the origin), its approach side and both
of `world.ts`'s waypoint asserts are exactly what they were.

| | pos | next leg, centre to centre |
|---|---|---|
| 05 PolarSense | [-35, -20] | 65 to Arts by Sandra |
| 04 Arts by Sandra | [30, -12.5] | 56 to Sqrubs |
| 03 Sqrubs | [0, 35] | 61 to Memojo |
| 02 Memojo | [60, 45] | 110 to the Sudoku Solver |
| 01 Sudoku Solver | [-47.5, 67.5] | 150 to `crag-isle` |

That is the route the `/work` chart draws and the order its ledger reads, so a
visitor can sail it in the same order: the beach, PolarSense, and on down to
01. At cruise (7.5 u/s) a crossing is now 5–12 s instead of under 2.

**The chart did not change.** `STRETCH` in `work.tsx` divides every `pos` by
the same 2.5 before drawing, and leaves the coasts alone — at true scale the
islands would be specks on a route. The scale bar now reads 25 m, which is
true of the water and not of the islands, the same licence `mapScale` already
took.

**`palm-isle`** moved outward along its own bearing from the origin
(×1.65, `[-85.8, -95.7]`), because PolarSense at 2.5× would have overlapped
it. Same bearing, so `spawn()`'s heading and `SPAWN.bearing`'s gap in the
ferns are unchanged; PolarSense is 91 units off the spawn beach, 46 m of
crossing. **`crag-isle`** moved from `[58, -54]` to `[-194, 98]`: 150 units on
past the Sudoku Solver, along the Memojo → Sudoku leg, the longest crossing in
the world. It was not rotated — its lagoon opens on `CRAG_BEARING`, which used
to face the archipelago and now faces away from it, so a visitor arrives at
the crag's back and sails round to the entrance. Rotating it moves the fall
against the sun and every check `stairs`/`falls` hold, which was not asked for.

`npm run check` (all thirteen) and `npx tsc -b` pass. `world.ts`'s dev asserts
were worked by hand: the tightest isle-to-mooring gap is `palm-isle` to
PolarSense, 91 against roughly 57 needed.

### Open, and Seb's

- **The water's edge.** The sea is a fixed 900-unit plane centred on the
  origin (`EXTENT`, `Scenery.tsx`); `crag-isle`'s far coast is now ~235 units
  out, ~215 from the edge where it was ~330. Nothing stops a hull sailing to
  the edge either way, but this is closer to where people now go.
- **The spawn shot.** `SPAWN`'s comment says the origin sits 9° left of centre
  "with all three islands still in the frame". The bearing is unchanged; how
  many islands are in that frame at 1.65× the distance is a look, not a check.
- **The minimap** (`SPAN` 120) now sees one or two islands at a time and pins
  the rest to its edge — intended, but worth a glance.

## The berg's apron — flat ice in front of the adit

*Since made a rink, all the way round and three times as long. The shape below
is how it works; the numbers are in "The ice is a rink", at the end.*

The ice shore was the same 10° ring all the way round, 3.4 m of it from the
snow to the water. On the side the adit faces — the world's centre, where the
visitor comes from — it is now run out: **an apron of nearly flat ice** half
the radius long (~4.3 m at the bearing the adit looks along) is spliced in
after the roll-off, and the shore beyond it is moved out by the same run. So
the coast stands that much further out there, and between the snow and the sea
there is a floe's worth of glassy ice to glide across before the slope takes
the board down into the water.

**Where it is.** `APRON` in `src/berg.ts`: full over ±20° of the facing
bearing (`BERG_FACING` in `world.ts` — `atan2` of the berg's position toward
the origin, because `landmarkYaw` turns the mountain to face it and the mouth
is on the model's +Z), gone by ±57°, smoothstepped between. Round the back the
berg is `BERG_PROFILE` to the millimetre.

**Nearly flat, not flat.** It drops 5 cm over its whole run, a 1% grade toward
the sea, so a man stopped on it drifts off the way the shore would take him —
0.1 u/s² against the skate's 1.4, so the skate always wins. The tilt of a
rider standing out on it (`LEAN`) is steeper than the apron's own grade, so it
is the berg dipping under him that decides which way he drifts, not the ice.

**One profile, three readers.** `bergProfile(w)` is `BERG_PROFILE` with the run
spliced in at weight `w`, one point longer for every `w` (at 0 the spliced
point sits on the hinge), so:

- `Islands.tsx` bends the berg's lathe by it per bearing (`island()` took an
  optional `shape`);
- `plateau()` reads it through `profileAt`, which now stops at the profile's
  last ring rather than at 1;
- `iceAt` and `overBerg` know the berg reaches past 1 there.

The boat, the spray and the sound read the coast through `apronOut`:
`moorRadius` takes an optional bearing, and `offshore`, `landmarkAt` (moored),
`overWater` and the hull's shove on the berg in `Ship.tsx` pass it, so a boat
is held off the apron's edge and still opens the panel from that side. The
berg's `SHOALS` circle is widened by the full run, so the rollers are damped
over the apron as they are over the rest of the shore. `LAGOONS` and the
spacing asserts still use the round shore — the nearest coast in front of the
adit is Sqrubs', 65 units away.

### Verified, on a throwaway install in Claude's container

- [x] `tsc -b`, all thirteen checks, `npm run build`
- [x] `berg.check.ts` holds the apron: the back is unchanged; the run never
      climbs, is all ice and stays within `drop`; the coast moves out by the
      run; the skate beats its grade; and a cruise ride from the sea across
      the whole apron reaches the snow without stalling
- [x] Rendered headless (swiftshader, WebGL2) from a waypoint in front of the
      adit with each craft: the apron is drawn, the boat stops at its edge

### Open, and Seb's

- **How long and how wide.** `APRON.width` 0.5, `full` 0.35, `gone` 1.0.
- **Its colour.** The apron sits 7–12 cm under the snow line, which is where
  the ice gradient is at its palest, so it reads as pale blue ice with streaks
  rather than the shore's cyan. If it should read as obviously ice from a
  distance, that is the mix in `Islands.tsx`, not the shape.

## PolarSense's summary is the extension's

The one-line summary in all three locales is now what the extension does
rather than its first feature: rows, column statistics and charts, plus
column completion, typo checks and hover statistics for polars, pandas and
duckdb. EN is Seb's wording; **FR and NL are unreviewed**.

## The saucer comes down to the islands

Seven changes to the saucer, asked for together. Every one is the saucer's
alone: the board, the boat and the surfer ride, collide and photograph exactly
as they did.

**It hovers low over the islands, and nothing on them is a ghost any more.**
It flew every project island at its sea hover — 45 cm over a plateau and
straight through the plinths, the ramp, the berg, the easel and the camera's
tripod. Now `saucerRide` in `Ship.tsx` reads `plateau()`, the board's own
floor, over the hull's rim and a third of a second ahead, and hovers `LOW`
(0.3 m) over it. It comes down from its 0.9 sea hover over the first
`LOW_IN` (0.25 m) of beach, so a plateau is *lower* than the sea, which is
the opposite of the isle's `CLEAR` and on purpose. It rides up the ramp and
over the plinths. And it is a body to `stepProps` now: a 0.85 m disc, twice
the rider's weight, so the mountain and the tripod are walls it slides along
(a hit on the berg's mountain shoves the berg, as the board's does) and the
easel and the table are props it pushes. The isle is unchanged — `clearance`
still decides there, and is the higher of the two.

**Space lets go slowly.** `DESCEND` 1.3 against `CLIMB` 4: back from the
ceiling to the hover in about two seconds instead of under one.

**It parts the sea.** `PART` in `Scenery.tsx`: four points of its path,
newest first, each healing over `LANE_HEAL` (2.4 s). Inside `PART_IN` (2.2)
of that path every wave — chop and rollers — is scaled to nothing, back by
`PART_OUT` (5), so the water under the hull is always at sea level whatever
the sea is doing. The shader displaces and shades with it (glassy water in
the lane, its slope left out of the normal) and draws white lips along both
edges where the moved water stands; `swell()` multiplies by it with the
product rule, so a tile floating in the lane floats on the water the visitor
sees, and the dev finite-difference assert now runs with a lane as well.
`PART_IN` is wider than the hull because the water mesh has a vertex every
3.75 units, and a narrower lane is one it cannot draw. In a calm sea it is
shading only; in an agitated one a roller visibly splits round it.

**Light under it.** `Glow` in `Ship.tsx`: a pool and rings walking out of it,
on an 11×11 grid laid over `max(sea level, plateau(), ground())` every frame,
so the one mesh lies on the sea, the islands and the isle. The beam cone is
stretched to reach whatever is under it, and widens as it goes.

**The tiles go up the beam.** `BEAM` and the beam pass in `stepProps`
(`plateau.ts`): a tile under the hull and within a metre of its axis is drawn
to the axis, lifted at 1.4 u/s and spun; `Landmarks.tsx` stretches and twists
it by how long it has been held (`held`); and the moment it reaches the
underside it comes apart. It is put back at home, unseen (`gone`), with a
`zap` for the sound (a swept saw over a crackle in `Sound.tsx`) and a dozen
chips thrown from where it touched (`Dust`, one instanced mesh, none under
reduced motion). The tidy-up that puts every loose prop back is what
reassembles it, growing it back over `TIDY_FOR`. At the hover the taking is
quick; held up on Space it is a slow float up three metres of beam. Only
tiles; the found tiles still in the air are left alone.

**Memojo takes a sighting.** The lens's cone is framed on the air over the
lip and the saucer is never there, so `inFront` is a wedge on the ground
instead: same bearing and reach, any height, `cos` 0.8, not within 1.5 m.
Passing it at more than 1.5 u/s fires the shutter (`FLASH.ufo`), not more
often than every three seconds. `Shutter.tsx` then swings the lens onto the
saucer for that one frame, a hand's breadth off, through a 34° lens, into a
**44-pixel** target of the same format as the real one (so every program
`warmUp` built is reused), and the card draws it smeared along a shake,
drained toward green, grainy, lifted and vignetted — a blurred black disc
over grey water, which is every UFO photograph ever taken.

**The hologram gets a crop circle.** A saucer through the panel
(`throughPanel` in `sudoku.ts`) does not scramble it the way the board does:
it leaves a formation — a centre, two rings, three satellites on a path with
spokes, six marks round the edge, laid crop bright in a swirl and standing
crop as dim stalks with two tramlines — spreading out from the middle over
`CROP.draw` (1.4 s), holding `CROP.hold` (6 s) after the saucer was last
through, and taken back in over `CROP.fade`. Under reduced motion it is all
at once.

### Verified, on a throwaway install in Claude's container

- [x] `tsc -b`, all thirteen checks, `npm run build`
- [x] `plateau.check.ts`: a saucer parked over the row takes every tile in
      its beam and only those, a zap each, at the hull, never the heavy prop;
      the tidy-up brings every one back; and a pass in front of the lens fires
      while behind it, against the tripod and past its reach do not
- [x] `sudoku.check.ts`: what is through the panel and what is not, and the
      formation's draw, hold and fade
- [x] Rendered headless (swiftshader, WebGL2) with the saucer from each
      island's waypoint: low over Sqrubs with tiles stretching up into it;
      along Memojo's ramp past the lens, and the print it put out; through
      the sudoku's panel with the crop circle spreading over it; against the
      berg's mountain, sliding along it; and the lane and its lips behind it
      at sea. The sighting itself was read back off its render target on a
      throwaway build: the saucer, central, at 44 pixels

### Open, and Seb's

- **How low.** `LOW` 0.3. Lower and the rim's shadowless underside reads as
  sitting on the plinth.
- **How quickly the tiles go.** `BEAM.rise` 1.4 and `r` 1.0. Slower is more
  to watch from a hover and fewer taken on a pass.
- **The sighting's murk.** Grain, drain and vignette in `Shutter.tsx`; the
  saucer should still be guessable.
- **The lane's width** (`PART_IN`, `PART_OUT`) against the mesh's 3.75.
- Frame cost on hardware: the lane is three segment distances per water
  fragment and vertex, and `Glow` 121 height reads a frame.

## The boat rides the rollers, not the ripples

The boat bobbed and heeled on the chop — the small, fast water both sea states
share — lifting about 16 cm and heeling three times the ripple's slope
(`WAVE_TILT`) on every one, so it was riding a "wave" all the time. That water
is painted normals on a flat mesh; nothing under the hull actually moves
except the rollers. So `swell()` now also returns `cy`, the chop's share of
the height, and the boat's column in `CRAFT_WATER` has `chop: 0`: its surface
is `y - cy` and its heel takes no chop slope. On a calm sea it floats level
and still; on an agitated one every roller lifts, heels, throws and lands it
exactly as before, because the roller terms are untouched. The surfer has
`chop: 1` and is unchanged.

### Open, and Seb's

- Whether a dead-still boat on a calm sea reads as moored rather than afloat.
  If it wants a little life back, `chop` takes a fraction — 0.15 is a gentle
  sway, nowhere near the old bob.

## A sixth project — Tablo, a house drawn as its own plan

Tablo draws and checks the diagrams of Belgian installations, and its one idea
is that the single-line diagram and the position plan are one model drawn
twice, every point tagged the same on both (A1, A2… as on the board). Its
island is that model standing up, its plate on `/work` is a real board with
the diagram pinned under it, and its page is a description rather than a
case study, as Memojo's is: the repository is private.

**Where.** `pos: [-20, -80]`, `order: 6` — first on the route from the spawn,
62 m from PolarSense, which is the spacing the other crossings have (56–65 m;
Memojo to the Sudoku Solver is the long one). It is 56 m ahead of the spawn
and 38 m to the right of its sightline, so it is in the opening shot without
standing in front of PolarSense, and 11.5 m of water clear of the isle's
mooring. `radius: 6.5`, the biggest island yet, because a house needs a flat
top: every corner of every wall, the cabinet and the door's far end are on
`profileAt == 0` for the real seed, and the check says so. The chart grows
north to take it; `mapScale: 0.6` keeps it from dominating.

**The island** (`tools/tablo.py`, `src/models/tablo.glb`, 5,600 triangles,
45 kB gz):

- [x] **The plan is the floor.** A paper slab with a half-metre grid
      (`plan_floor`), four rooms walled by graphite kerbs 32 cm high with
      2.4 m doorways, a lamp on a post in the middle of each room and Belgian
      socket outlets against the walls — the earth pin standing in the cup.
- [x] **The board is at the door.** A cabinet ten times life size outside the
      front wall, door open 160° with the diagram's sheet on its inside, and
      on its rails the main switch, the house RCD (300 mA), three breakers,
      the bathroom's RCD (30 mA, downstream of the 300 mA as on a Belgian
      board) and its breaker, a terminal row and the ducts.
- [x] **Every point is wired.** A conductor on the floor per point, straight
      back from the board on its circuit's trunk then across to it
      (`route()`): every run only moves away from the board, so the shader
      reads "how far along the wire" as Manhattan distance from the trunk's
      foot and the model carries no coordinate for it. The deeper rooms take
      the inner trunks, so no two circuits cross.
- [x] **Riding into a room is current going to it.** `live`, one number per
      circuit (`stepWiring` in `tablo.ts`): the conductors light from the
      board outward as a front, then carry dashes moving away from it; the
      room's paper washes signal yellow; the lamp lights; the breaker's LED
      glows. A circuit stays live for 45 s after its room was left, so riding
      the house through draws the whole diagram.
- [x] **A hard knock trips the RCD upstream.** A kerb hit at `force ≥ 0.5`
      trips the bathroom's 30 mA in the bathroom and the house's 300 mA
      anywhere else (the 300 mA takes the bathroom with it). The lever is
      thrown in the shader about its own pivot (`panel_rcd0`, `panel_rcd1`),
      the circuits go out at once, and 3.5 s later it re-arms and they come
      back. A new knock, `trip` in `Sound.tsx`: a spring-loaded snap over the
      mechanism's knock in its case, half the force coming back in.
- [x] **Walls from the numbers, not the mesh.** `WALLED` builds one convex
      hull per landmark, and a hull round the kerbs is a hull round the house.
      So `FIXTURES` in `tablo.ts` carries the island's walls — every kerb run,
      the cabinet, the open door, each post and each socket — and `Detailed`
      adds them to the prop set beside any hull. Knock: `wood`.
- [x] **A voice.** `VOICES.tablo`: a board under load hums at 100 Hz, so two
      triangles an octave apart, lowpassed, breathing in long swells.
- [x] Reduced motion: no dashes, no front — lit or not, at once — and the
      lever is where it is going.

**The plate** (`tools/tablo_plate.py`, `Switchboard.tsx`). There is no
OpenArt access any more, so this one is not generated: it is Blender's,
Cycles at the plate's proportions in the light the others asked for — one
warm lamp from the upper left, the room dark — a life-size board on a plaster
wall, and an A3 sheet taped up under it, blank.

- [x] Rendered twice from the same camera, every lever up (`tablo.base.avif`)
      and every lever down (`tablo.off.avif`); a device switched off is its
      patch of the second render, so the lever that moves is the renderer's.
- [x] The script prints where everything landed in plate units — device
      boxes, label strips, the enclosure, the sheet's corners — and that is
      `PLATE` in `tablo.ts`. Re-render, re-paste.
- [x] The sheet is drawn by the overlay from `sheet()` in `tablo.ts`: the
      single-line diagram (supply, Q1, Q2 300 mA, the bus, Q3–Q5, Q6 30 mA,
      Q7, every point with its tag) over the 1:50 position plan of the very
      house on the island, and a title block — through the affine map of the
      sheet's corners, multiplied onto the paper so the light is still on it.
      In the page's locale; the labels on the board's strips too.
- [x] **Hover a device** and everything it feeds lights on the sheet;
      **hover a room** on the plan and its breaker lights on the board;
      **click** and it switches — downstream goes grey and broken on the
      diagram, the lamps go out on the plan, the indicator goes out with Q1.
- [x] With JS off, `Still` draws the same sheet in SVG, everything on.
- [x] The signature, `tablo.svg`: the single-line diagram beside the plan of
      the same four rooms, and on hover the current goes down each branch in
      turn and the same lamp lights on both — A with A.

**The page** (`tablo.{fr,en,nl}.mdx`, `Survey.tsx`). French first, as asked;
English and Dutch follow it. Summaries are the store listings' promotional
lines in each language (`docs/app-store-listing.md` in the repo). Facts are
the repository's own — the README, the changelog, the store listing — and
the page says nothing about how long it took.

- [x] Seven sections: on site, the board in a photo, one model two drawings,
      the checks, what comes out, as a team, what there is and is not. The
      last says it is a description because the source is private, that the
      phone apps are waiting for their store listings, and that the other
      countries' rule packs are marked as in preparation.
- [x] Only `site` is a link; no `repo`, no `play`, no `appStore` until the
      listings are live.
- [x] **The stage**, CSS only, off the headings' view timelines: the plan
      draws on the first scroll; a scan runs down the board and the label
      strips fill in; the single-line diagram draws itself off the same
      points; the checker's red ring on the bathroom — *30 mA required* —
      until the 30 mA RCD draws in above it and the ring goes green; the
      title block. The paths are `Still`'s, so the stage, the plate and the
      fallback are one drawing. No animation is the finished sheet.

### Verified, on a throwaway install in Claude's container

- [x] `tsc -b`, all fourteen checks (`tablo` is the fourteenth), `oxlint`
      (nothing new), `npm run build` — 30 routes and the SPA fallback,
      `/{lang}/work/tablo` in all three
- [x] `tablo.check.ts`: the rooms tile the house and every point is in its
      own; every doorway is 2.4 m and every room has one; all of it on the
      flat top for the real seed and radius, inside the frontmatter box; every
      run is monotone and none crosses another; the kerbs, conductors and RCD
      levers in the .glb are where `tablo.ts` says; a board ridden at the
      bedroom wall on eight headings never ends a frame inside a wall and
      knocks; the deep link parks the board clear of every wall; and the
      circuits — a room lights its own, a bathroom knock trips only the
      30 mA, a soft one nothing, it re-arms by itself, the 300 mA takes
      everything, and 45 s after leaving a room it goes out
- [x] Dev asserts in the browser: no overlap with any island or mooring, the
      waypoint inside its radius and on the side the others are approached
      from, the model inside its box
- [x] Rendered headless (swiftshader, WebGL2): the island from its waypoint,
      from above, and from behind with the circuits forced live — the
      conductors lit on the plan; the `/work` plate hovered and switched;
      the stage at every act
- [x] Cost: the home route's JS unchanged (+6 bytes); the canvas chunk
      +1.4 kB gz; `/work` +14 kB gz, of which 8.7 kB is Tablo's three MDX
      bodies in the shared content chunk and the rest the overlay and its
      data; the world +45 kB gz (2.49 MB of 3)

### Open, and Seb's

- **The French, Dutch and English prose, and the stage's cards** — written
  here, French first; Dutch and English unreviewed like the rest.
- **The circuits on hardware**: `WIRING.hold` (45 s), `trip` (0.5), `reset`
  (3.5 s); whether the lamps (2.4 emissive) bloom too much; whether the
  floor's yellow wash reads from the water. The lit look was only seen
  forced, from behind, at swiftshader's frame rate.
- **The door.** Open 160° it stands in front of the living room's front
  doorway; a rider gets past it, but not straight in. Hinged on the other
  side it would do the same to the kitchen's.
- **The plate's light.** More frontal than the others' so the board's shadow
  stays off the diagram, and so a little flatter; the key is one number in
  `light_and_camera`.
- **The chart.** It grows north to take the sixth island.
- Not Tablo's, noticed while rendering: two dev asserts that fail already on
  `main` — `arts-by-sandra` built 2.74 tall in a 2.7 box, and `polarsense`
  4.72 deep in a 4.6 box.

## Tablo's island is a rail

The house drawn as its own plan was the island for an evening. Seb wanted
something to *do* on it, and the idea that came back is better: the
single-line diagram is a circuit, so the island is that circuit, closed and
stood up as a rail the surfer grinds. **This replaces the house** — the
kerbs, the floor plan, the board at the door and the RCD that tripped are
gone. The sheet's house survives where it belongs: on the plate and the
stage, which draw the document Tablo produces, not the island.

**The circuit** (`NODES`, `EDGES` in `tablo.ts`). Seven nodes and ten edges:
the feed out of the board north to a split; each side snakes west or east to
a fork; each fork's outer path stays at 0.6 m and its inner path climbs to
1.05; the two join; both sides meet at the bottom and the return runs back up
the middle, under the board, into the feed. Every corner is filleted to
0.9 m and every edge leaves its node and arrives at the next on the node's
own line, so a fork and a join are Ys and the grind never turns faster than
the fillet. Four routes a lap, about 38 m and seven or eight seconds.

- [x] **Catching it.** A board coming *down* through the rail's top within
      half a metre of it in plan is on it — `catchRail`. Coming up through it
      (riding under it, or a jump started under it) never is, and landing a
      metre beside it is not. A jump from under a rail comes down onto it,
      which is how it reads anyway.
- [x] **On it.** `stepGrind`: along at the rail's own speed — what he landed
      with along it, held between 4 and 8 and drifting to 5 — round every
      corner, through whichever edge `chooseOut` picks at a fork: the branch
      on his right if he is steering right, on his left if left, the first
      out of the node if neither. He faces along the rail exactly. In
      `Ship.tsx` the rail is the floor (`bed`) while he is on it, so the
      landing, the knees and the camera are what they are on any plateau.
- [x] **Faster on it.** Shift is the boost it is on the water — 2.4 times
      the cruise, so 12 u/s, past `max` — reached at `surge` 3 a second
      (about a second to get there) and let go of at `drift`, so he coasts
      back down over a few seconds rather than braking. On a phone it is the
      same `boost` the stick already writes. `tablo.check.ts` holds both ways.
- [x] **Off it.** Space: the grind's own vertical plus a pop of 4.2, so it is
      a jump. There is no other way off and no way to fall off; a closed
      circuit has no end.
- [x] **What it lights.** Eleven appliances, one on every stretch: the board
      (on a gantry, its cabinet over his head), three lamps, two sockets, a
      washing machine, a heat pump, an EV charger, solar panels and their
      inverter, a roller shutter. Each switches on the moment he passes it —
      `LIT`, the time, written by `Ship`; `litAt` in `Landmarks`: on for 45 s
      and out over three — with a breaker's snap (`trip`). Each lights its own
      way: the lamps glow, the socket's ring, the washer's door, the charger's
      five bars fill bottom-up and loop, the heat pump's fan spins up, the
      roller shutter rolls up into its box and the room behind the window is
      lit. Every route lights a different set and the four together light all
      of them.
- [x] **The rail itself** is copper, with a glow that rides with him two
      metres either side while he is on it; the grind has a sound — the edge
      on the tube and a 100 Hz buzz under it — and the landing a struck-tube
      ring (`rail`).
- [x] **The island is bigger and flatter.** `radius: 9` (coast 17 m), and the
      first island with its own profile — `PROFILES.tablo` in `plateau.ts`,
      flat to 0.72 instead of 0.52 — so every post, appliance and rail point
      stands on level ground. `Islands.tsx` revolves it and `plateau()` rides
      it. The appliances are walls on the ground (`ISLAND_WALLS`, `metal`
      knock), skipped while he is grinding; the rail and its posts are not —
      he rides under it, and his legs go through a 0.6 m rail if he does.
- [x] Reduced motion: the appliances still light, but the fan does not turn
      and the charge does not loop.

### Verified, on a throwaway install in Claude's container

- [x] `tsc -b`, all fourteen checks, `oxlint` (nothing new), `npm run build`
- [x] `tablo.check.ts`: every edge on its nodes' lines and heights; no turn
      tighter than the fillet; no dead end and every edge leads back to the
      board; three forks, and steering right takes the branch on his right;
      the catch from above, not from below or beside, at the high rail's
      height and not the low one's; each of the four routes through the board
      every lap, each lighting its own set, all four lighting all eleven;
      every post, rail point and appliance on the flat top and inside the box;
      every appliance clear of a grinding board; the deep link clear of every
      wall; a board ridden into the washing machine stops and knocks; the
      conductor in the .glb on the rail's line
- [x] Rendered headless (swiftshader, WebGL2), with a probe on the rider's
      state: jumped from under the return, came down, caught it on edge 9,
      ground through the board into the feed and on round the west side at
      4–4.7 m/s, 1.08 over the sea (plateau + rail + sit); the cabinet's LEDs
      and a lamp lit as he passed; steering right took the east side
- [x] Cost: `tablo.glb` 11,700 triangles, 105 kB gz (the house was 45); the
      world 2.55 MB of 3; the canvas chunk +1.9 kB gz; the home route
      unchanged

### Open, and Seb's

- **The feel, on hardware**: the grind speed (`GRIND.cruise` 5, `min` 4,
  `max` 8, Shift ×2.4 at `surge` 3), the pop (4.2), the catch window (`CATCH.reach` 0.5,
  `above` 0.3), and whether steering at a fork should be the arrow across
  or something else on a phone. Swiftshader ran it at about two frames a
  second, which says nothing about feel.
- **A lap is 7–8 s**, not the 15–20 I guessed in the sketch: the circuit is
  38 m. Slower is `cruise`; longer is the layout.
- **Riding under the rail** puts it through his legs. Making it a wall would
  shut him inside the loops; making it higher would put it out of a jump.
- **What faces the water.** Every appliance faces the rail, so from the
  approach some show their backs.
- The lamps (2.6 emissive) on a computer with bloom, which the phone tier
  the renders used does not have.

## Coming near Memojo no longer stops the world

The world froze once, the first time the visitor came near Memojo's island,
and never again. Same family as the first photograph: the shader compiler.

### What it was

Every landmark is tinted on approach by swapping its whole material set —
`Landmarks` hands each one `near === l.slug ? hot : cold`. A set drawn for the
first time is compiled on that frame, synchronously. For the shared prefixes
(`frame`, `panel`, `dark`…) that is a handful of plain programs, and only the
first landmark visited pays it. Memojo's ten `byName` materials are its own and
noise-heavy (`fractal` on the deck, the kerbs, the leather and the tripod), so
the first approach built ten fresh, heavy programs in one frame — in `Post`'s
MRT pass, and again on the next shutter, because `Shutter`'s warm-up had
compiled the cold set.

### The fix (`Landmarks.tsx` only)

Memojo has one material set, built once (`makeMemojo()` memoises it), and the
proximity tint is a uniform, `memojoNear`, set every frame from `near`. Every
colour is `mix(color(hex), color(HI), memojoNear * MEMOJO_HI)` — the same lerp
`shade()` did on the CPU, so the colours near and far are unchanged. The
programs the island is drawn with from across the sea are the ones it is drawn
with up close; coming near changes a number, not a shader. The three plain
materials that took `color:` (lip, slot, roller) take `colorNode` instead.

### Verified

`npx tsc -b` on Seb's working copy. Not measured in a browser this time.

### Open, and Seb's

- The approach on real hardware, both backends.
- Tablo's `makeTablo(hi)` set is built the same way as Memojo's was and is also
  its own; if its first approach hitches, the same uniform treatment applies.

## The front page — `/{lang}` is a name, `/{lang}/shore` is the beach

*`/{lang}/shore` is gone: the beach is on the front page. See "The beach moves
onto the front page", at the end.*

The landing page was the beach: palms, a lounger, a sunset and one button into
the world. It is a good door into the world and a poor first page for someone
who came to hire or read, so it moved one door in and kept everything it had.

- [x] **`/{lang}/shore`** is the old landing page, unchanged — `routes/home.tsx`
      renamed `routes/shore.tsx`, the same shore, the same dolly, the same
      button into `/{lang}/world`. Its `<title>` is "3D world — name" now, so
      the two pages do not share one. `.landing` on `<html>` moved with it
      (`root.tsx`). Prerendered in all three locales; `deploy.sh` probes it.
- [x] **`/{lang}`** is the front page (`routes/home.tsx`, direction C of three
      Seb was shown): the mark, the name, the role as a small cyan label over
      one line, four links — Work, GitHub, Email, 3D world → the shore — and the
      work by title, each opening its case study with `?read`. Under it, full
      bleed, a horizon drawn in hairlines: the sea as one line, the sun on it in
      gold, its glint, three lines of swell in the mark's cyan. The shore's
      picture with everything else taken away. `.home` on `<html>`; the footer
      is hidden there because the page is its contents.
- [x] **Motion, invariant 6**: the column comes up once, the sun rises once,
      the glint breathes and the swell drifts — all CSS, all inside
      `prefers-reduced-motion: no-preference`. With reduced motion it is the
      same picture standing still. With JS off it is the whole page.
- [x] *(Gone since 20 December, with the titles.)* **The titles are read at build time.** Importing `content.ts` from the
      front page put the whole MDX chunk (62 kB gz) on the first route, which
      the old landing never loaded. A `loader` on a prerendered route runs at
      build time and is stripped from the client, so the page carries six
      titles: the route chunk is 1.5 kB gz. It is the first `loader` on the
      site, and it writes `build/client/{en,fr,nl}.data`, which a client-side
      navigation to `/{lang}` fetches. nginx serves them as plain files by the
      existing `try_files`; tested against a static server that sends them as
      `application/octet-stream`, as nginx will — navigation from `/work` to
      the front page loads all six titles, no console errors.
- [x] Screenshotted at 1440 × 900, 1280 × 760 (FR) and iPhone 13 (NL), with
      and without JS.
- [ ] **Seb's**: the line under the name is his choice since December (`bio`);
      its FR and NL, with `exploreWorld`, join the unreviewed strings. Whether the
      front page should be dark like every other page (as built) or light like
      the mockup it was chosen from: a palette swap, not a layout change.

## A seventh project — Pianow, keys that ring

Pianow is Seb's piano app (Flutter, iOS and Android, `Shambels/pianow`,
private): songs as falling notes over a keyboard, a Learn mode where the song
waits for the right note, input from the screen, a MIDI keyboard or an
acoustic piano through the microphone, and import from MIDI, MusicXML or a
photo of sheet music read on the device. It is built and not yet in the
stores, so the frontmatter has no links.

- [x] **The page** (`pianow.{en,fr,nl}.mdx`). A description, as Memojo's and
      Tablo's are — the source is private — written English first by Claude
      from the app's README, `docs/STORE_LISTING.md`, `docs/OMR.md` and
      `docs/AUDIO.md`, and says what is untested as plainly as what works: the
      microphone on one real piano, MIDI keyboards through fakes, the sheet
      reader on engraved scores and not on real photographs. `order: 7`, the
      last on the route, past Tablo; `pos: [45, -70]`, about 26 m of water at the nearest
      from every other coast.
- [x] **The signature** (`pianow.svg`): an octave, and on hover C, E, G and
      the C above falling down their lanes, each key lighting coral as its
      note lands.
- [x] **The island** (`src/pianow.ts`, `tools/pianow.py`). Fifteen white
      keys from middle C to C6, 0.82 m centre to centre and 4.6 m long, and
      ten black ones standing 0.3 m proud of them at the back, in a sunflower
      case with a 1 m fallboard behind. The keys are the floor: `deckAt('keys')`
      is `keyDeck`, each key's top less how far it is down, pivoting under the
      fallboard so the front goes furthest (0.1 m). `radius: 8.5` and its own
      profile, `PROFILES.keys`, flat to 0.68, so the case and a board's length
      round it are on level ground.
- [x] **The press.** `Ship` hands `stepKeys` the key under the board each
      frame — on it means riding, not grinding, within `KEY_ON` (0.2 m) of the
      floor, which is deeper than a key goes so a key going down never comes
      back up under a board that is catching it up; for the saucer, within
      1.1 m, so Space lifts it off. That key goes down in 50 ms, every other
      comes up in 110 ms — the app's own numbers — and reduced motion makes it
      instant. Arriving on a key strikes it once: `HITS` gets `{ kind: 'key',
      note, force }`, force from his speed and, off a jump, the landing.
- [x] **What it looks like.** Two materials for twenty-five keys: each vertex
      finds its key by `positionLocal.x` (a white's slot is which white, a
      black's which gap) and reads its press and glow out of a `uniformArray`.
      Cream and ink keys, a sunflower case with a little of its own yellow
      back out against the sun, coral on a key while it is held and for 0.9 s
      after. A light proximity tint (0.12), because at Tablo's 0.3 the ink
      keys went slate blue.
- [x] **What it sounds like** (`Sound.tsx`). The key's knock is the felt and
      the key bed, a soft low thump; the note is `piano()`, one string per key
      — an oscillator with a piano's partials through a lowpass that closes
      from eight harmonics to two — built with the rest of the rig and silent
      until struck. Held, it dies over a couple of seconds; let go, the damper
      takes it in a third of one, so a scale ridden at speed is a scale and not
      a cluster. The island's voice is a metronome at 100 with the first of
      four higher, not a tune, because the keys are the visitor's to play.
- [x] **The wall.** The fallboard, `WALLED.keys`, knocks as wood. Everything
      else on the island is floor.

### Verified, on a throwaway install in Claude's container

- [x] `tsc -b`, all fifteen checks, `oxlint` (nothing new), `npm run build`
      (every `/…/work/pianow` prerendered)
- [x] `pianow.check.ts`: fifteen whites C4–C6 and ten blacks in the right
      gaps, no two overlapping; every key found at its own front, middle and
      back; ridden across 2 cm at a time the front is C major and the back
      all twenty-five semitones in order; every key's top its floor, the lip
      and nothing past the case; a pressed key down 0.1 at the front and
      pivoting; 50 ms down, 110 ms up, one strike per arrival and another
      after a jump; instant under reduced motion; the glow's fade; the whole
      case and a metre round it on the flat top for the real seed and
      radius, inside the box; the deep link in front of the keys on the flat;
      every vertex in the .glb inside the box of the key the shader's slot
      arithmetic gives it, and the fallboard as tall as its wall
- [x] Rendered headless (swiftshader, WebGL2) from the deep link, with a
      probe on the keys: rode onto C5, up the black keys and whites to B5,
      off, turned and came back across — strikes in that order, the keys
      going coral and fading behind him. Twice, in four long runs, the canvas
      went black after a minute out at sea, with no error or context loss
      logged; it did not happen at Tablo's island in the same run, nor in two
      repeats here. Worth a look on hardware.
- [x] Cost: `pianow.glb` 1,188 triangles, 13 kB gz; the world 2.56 MB of 3;
      the canvas chunk +1.5 kB gz; the content chunk +8 kB gz (three pages
      and the signature); the home route unchanged

### Open, and Seb's

- **The prose**, in all three languages — drafted, not his. Whether to say
  the app is not in the stores yet; whether to say it was built in three
  days (4–6 December, 61 commits), which the page does not.
- **The feel, on hardware**: the step up onto a black key (0.3 m), whether
  the press depth reads from behind the rider, the piano's level against the
  sea and the knocks, and the metronome's.
- **The links**, once the store listings are live: `play` and `appStore`.

## Pianow's plate and stage — the song waits, and the sheet becomes notes

Seb picked two of the three directions offered: the waiting keyboard for the
`/work` plate, and the sheet that becomes notes for the case study's stage.
They share one camera, one keyboard and one song — `project`, `PLATE_KEYS`
and `SONG` at the end of `src/pianow.ts` — so the stage ends on the plate.

- [x] **The plate** (`tools/pianow_plate.py`, `pianow.{base,down}.avif`). An
      octave of a real keyboard, C4 to C5, from the player's seat, with a red
      felt strip and behind it the roll: a dark plane going away at the keys'
      height, the app's falling notes in the keyboard's own perspective.
      Rendered in Cycles twice, every key up and every key down; its edges
      fade into the page's ink. Nothing is placed in the script — it reads
      `plateLayout()` from node — and it asserts that Blender's camera puts
      every key's corners where `project()` does (0.000 px).
- [x] **The waiting keyboard** (`Keys.tsx`). The right hand of the Ode to
      Joy — one of the app's starter songs, two phrases, eight bars, all
      inside C position — comes down the roll at 100 bpm, and each note stops
      at the felt: the key it wants pulses until it is played. Click or tap a
      key, or type it (A–K the whites from C, W E T Y U the blacks): the right
      one goes down — its patch of the down render — and lights coral, the
      note goes pale and into the key, and the song moves on; a wrong one goes
      down and flashes red, and the song waits on. Measure lines cross the
      roll; the white keys carry their names, letters or solfège in French, as
      the app does. At the end it goes round again. Typing only works while
      the slide is on stage, never in a field, never with a modifier.
- [x] **Each key sounds** — a short piano note, made at the press. That is a
      decision: the world's sound is off until asked for, and a key pressed
      on purpose is the visitor asking. The AudioContext is not made before
      the first press. One line to take out if Seb disagrees (`sound(i)` in
      `press`).
- [x] Reduced motion: no falling and no pulse — the next note is simply at
      its key, steadily lit, and a key is coral only while held. With JS off,
      `Still` stands the song at its first note in SVG.
- [x] **The sheet that becomes notes** (`Score.tsx`, CSS only). The plate
      pinned beside the prose and, over its roll, a printed page of the same
      eight bars — engraved here from `SONG`: two treble staves, a drawn clef,
      heads, stems, a dot, a flag, a ledger line for the Cs. Played by the
      reading scroll, one act a heading: a tilted, sepia photograph of it
      before the first; its four corners found (*The song waits*); straightened
      (*On your own piano*); the staff lines traced and every head ringed in
      turn (*Bring your own music*); the page gone and each note dropping from
      its head into its lane (*Starting from nothing*); the E key lit, the song
      waiting (*Practising*); and the mastery strip under the keys filling bar
      by bar (*What is here*). A card over the plate for each, in three
      languages. The last act is what stands without animation. The cards'
      CSS is now shared with Tablo's (`:is(.survey, .score)`).

### Verified, on a throwaway install in Claude's container

- [x] `tsc -b`, all fifteen checks, `npm run build`
- [x] `pianow.check.ts` gained the plate: the keyboard and the roll on the
      plate with room round them; every key found under the pointer at the
      middle of its top and its front, the blacks before the whites; the song
      eight bars of four inside C position, ending on C; the first note
      waiting exactly at the felt and nothing past it
- [x] Screenshotted in Chrome: the song waiting on E with E pulsing; C
      clicked (red), E clicked (coral, the note going pale into it, the song
      on to the next E); typed keys; French under reduced motion (solfège,
      the song standing at its key); a phone, tapped. The stage at every act
      in English and French, the notes caught mid-drop from their heads; and
      with JS off, where the scroll timelines still play it.
- [x] Cost: the two plates 22 kB each; the `/work` route chunk 13.2 kB gz
      with the canvas in it, the case study's 18.3 kB gz with the stage

### Open, and Seb's

- The sound on a key press, and its level.
- Whether the plate's keyboard should be the app's own drawn keyboard (its
  painter, at its angle) rather than a rendered one.
- The cards' FR and NL, with the rest of the page's.
- `workIntro` reworded in all three languages, drafted by Claude: no count,
  so it does not go stale at the eighth project, and it says that the pages
  where the code is not public describe the thing instead of arguing it —
  "What I've built. For most, what I chose, what I rejected and what it cost;
  where the code isn't public, what the thing does." Joins the unreviewed
  strings.

## Pianow's privacy policy

- [x] `public/pianow/privacy/index.html`, served at `/pianow/privacy` — the
      URL both stores ask for (Pianow's `docs/PUBLISHING.md`, step 4). Plain
      HTML like Sqrubs' beside it: not a route, not per locale, English then
      French, light and dark. Written from the app's own `docs/PRIVACY.md`,
      with its two blanks filled the way Sqrubs' page fills them: no
      publisher name, and `pinchetti.dev@gmail.com` as the contact; plus a
      paragraph on the App Store and Google Play, which the app's draft did
      not have. The French names the app's settings in English, because the
      app is in English.
- [x] `deploy.sh` probes it for a 200, as it does Sqrubs'.
- [x] `public/pianow/support/index.html`, at `/pianow/support` — the
      support URL App Store Connect requires beside the privacy URL (Play
      asks only for an email). Same plain page: what the app is, the
      contact address, and the four things a player is most likely to get
      stuck on — the microphone not hearing the piano (calibration, then a
      diagnostic clip to send), connecting a MIDI keyboard, importing music
      and what the reader cannot read yet, moving to a new phone by backup.
      Every menu name was checked against the app's source; the French
      quotes them in English, because the app is in English. Probed by
      `deploy.sh`.
- [ ] Seb: put the privacy URL in App Store Connect and the Play Console and
      the support URL in App Store Connect, check both pages against the
      build that ships, and point the app's own settings at the support
      page (Google also wants the privacy policy linked or shown in the
      app — its Privacy row may already do that).

## Pianow's store pages, one per locale

The two pages were English and French on one page each. Now each is one
page per locale, under the locale like the rest of the site:
`/{en,fr,nl}/pianow/privacy` and `/{en,fr,nl}/pianow/support`
(`public/{lang}/pianow/…`, plain HTML still, nginx serves them before the
app ever sees the path). Dutch is new — drafted by Claude, unreviewed.

- [x] **Without a locale it is English.** `/pianow/privacy` and
      `/pianow/support` are what the store listings point at, so they must
      not move: the build copies `build/client/en/pianow` to
      `build/client/pianow` (`package.json`, beside the 404 copy). One source
      per language, no second English file to drift.
- [x] **From the site, the reader's own language.** The case study's links
      gained the two pages, from two new frontmatter keys, `privacy` and
      `support` — a path without its locale — and `pagesOf` in `content.ts`
      puts the reader's locale in front: a French reader on
      `/fr/work/pianow` gets `/fr/pianow/privacy`. Plain `<a>`s, same tab:
      the router would match `:lang` and answer `pianow` with its 404. Only
      the case study shows them; the index's cards keep to the project. A
      project with these two and nothing else no longer says "Not deployed".
- [x] Each page names its language in `<html lang>`, carries `hreflang`
      alternates (x-default the locale-less English), a language switch to
      the same page in the other two, and links to its sibling in its own
      language.
- [x] Verified on a build in Claude's container: all six and the two
      locale-less URLs served with the right `lang`; from
      `/{en,fr,nl}/work/pianow` the links lead to that locale's policy and on
      to that locale's support page. `deploy.sh` probes the locale-less pair
      and two of the localised ones.
- `vite preview` wants a trailing slash for these (`/fr/pianow/privacy/`);
  nginx's `try_files $uri/index.html` does not, which is the one that
  matters. `react-router dev` does not serve them at all.

## The mark on Pianow's store pages, and the language switch on a case study

- [x] The six store pages carry the site's mark top right, a link to the
      home page in their own locale (`/fr` from the French ones). Inline SVG
      — `src/assets/logo/logo-vector.svg` with its comments taken out — so
      the pages stay one file each and need no asset the build fingerprints.
      The language switch moved into the same row, top left.
- [x] **Fixed: switching language on a case study flew to the world.** The
      menu's language links kept the path and dropped the query, and `?read`
      is what makes `/{lang}/work/{slug}` the page rather than the island
      (`isWorldPath`). They keep `search` and `state` now, so
      `/fr/work/tablo?read` → NL is `/nl/work/tablo?read`, still the page, and
      a case study the world opened keeps its way back to it. Checked in
      Chrome on a build: FR → NL → EN on Tablo's page stays the page.

## An eighth project — RAG Lab, a cabinet that is searched

Two chatbots over a fictional company's data (`Shambels/rag_lab`, public): a
RAG over 393 documents and a text-to-SQL agent over three databases. Seb picked
the filing cabinet for the island and the drawer and the highlighter for the
plate, out of three of each.

- [x] **The page** (`rag-lab.{en,fr,nl}.mdx`). A case study, since the source
      is public. Written by Claude, English first; every figure is from the
      repository's `RAPPORT.md`, `RAPPORT_T2SQL.md` or `ROADMAP.md`. It says the
      company and the first 158 questions are course material, and which scores
      are flattering and why.
- [x] **Its place**: `order: 8`, `pos: [100, -8]`, `radius: 9`, its own wider
      flat top (`PROFILES.rag`).
- [x] **The island** (`src/rag.ts`, `tools/rag.py`). Ten cabinets, each 26 cm
      taller than the last, three drawers of each the search's. The question is
      asked 3.5 m before the radius: thirty slide out in 0.85 s, twenty go home,
      it is over in 2.05 s. The ten left are one a column, bottom row to top: a
      step of 26 cm is ridden, one a row higher (72 cm) has to be jumped, two or
      three times a climb. Each one stood on lights its label and rings a note
      higher; the tenth lights the lamp. Back on the grass, or back from the
      sea, it is another question. Every fourth has no answer: all thirty go
      home and the lamp goes red. The drawers under the thirty, sealed red, are
      the drafts and archives the search may not see.
- [x] **A floor with an underneath.** See CLAUDE.md. The saucer hovers over
      whatever is out and cites it too; the boat sees the search from its
      mooring; reduced motion has the staircase simply there.
- [x] **The sound**: a steel drawer on its runners (a fifth of them are heard),
      a pentatonic bell per step, and paper being leafed through as its voice.
- [x] **The plate** (`Drawer.tsx`, `tools/rag_plate.py`). Four of the
      project's own test questions, with the real lines that answer three of
      them; the pages stay in French because the documents are. It asks the
      first itself when it comes on stage.
- [x] **The stage** (`Recall.tsx`), CSS only, and **the signature**
      (`rag-lab.svg`): the staircase of question 0.

### Verified, on a throwaway install in Claude's container

- [x] `tsc -b`, all the checks, `oxlint` (only fast-refresh notes on
      `Drawer.tsx`'s exports), `npm run build`
- [x] `rag.check.ts`: 300 staircases walked; a board with the world's gravity and
      jump reaches the lamp on every one tried, and does not without jumping;
      a drawer overhead is not a floor; every sliding vertex in the cell the
      shader looks for it in; the plate's camera to 0.000 px of Blender's
- [x] Rendered headless (swiftshader, WebGL2): the search from the grass, the
      climb to the lit lamp by the real flight controller with a scripted
      rider, a refusal, and the saucer over the same staircase
- [x] The plate and the stage in Chrome, EN, FR and NL, on a phone's width,
      under reduced motion and with no script
- [x] Cost: `rag.glb` 11.5k triangles, 111 kB gz; the world 2.67 MB of 3; the
      canvas chunk 483 kB gz of 600; the plate's three layers 58 kB

### Open, and Seb's

- **The feel, on hardware**: whether a climb at cruise is too quick to read (two
  seconds, end to end), the 72 cm jumps, being stopped by a drawer, and the
  lamp's brightness. `DRAWER.rise`, `REACH` and `ASK` are the levers.
- **The sound**, which nobody has heard: the drawers against the sea, the bell.
- **The prose**, the stage's cards and the plate's answers, in all three
  languages: drafted, not his. The page and the plate say what came from a
  course and that an AI assistant wrote the newer test set.
- The repository's last commit tracks `data/`, the converted text of the course
  corpus, which its own notes decided to keep out; the page links there.

## The front page's sea is characters, and it breaks

Seb asked for the sea at the foot of the front page to move, with waves
crashing, in a modern ASCII style. It replaces the hairline horizon (the sun's
circle, its glint and three drifting lines of swell).

- [x] **`src/waves.ts`**, pure. A height field seen from the beach: every column
      of characters walks out to the horizon, and a stretch of water shows where
      it stands above everything nearer. Waves come every 5.5 s, in sets of
      three with one big one, stand up over the bar, go white from the lip down
      and by parts along their length, throw drops, and run up the sand and
      back. Water is strokes that lie down, a wave's face strokes that stand,
      foam dense marks, sand a scatter: it reads with no colour at all.
- [x] **`src/Sea.tsx`**: thirty-eight rows on a 2D canvas, from a sheet of every
      character in every colour, at 20 fps. It stops when the tab is hidden or
      the sea is off the screen. No dependency; the route's chunk is 4 kB gz.
- [x] **Invariants 4 and 6**: with no script the page carries one printed frame
      (`print`, in the `loader`, at build time), so the sea is there; under
      reduced motion the canvas draws that same frame once.
- [x] **One screen still**: the sea takes what the column leaves, 11 to 23 rem,
      and tucks its empty sky under the last links. Under about 775 px of window
      height the sand runs past the fold.
- [x] Verified in Claude's container: `tsc -b`, the seventeen checks, a build;
      Chrome at 1440 × 900, 1920 × 1080, 1280 × 720 (FR) and 390 × 844 (NL),
      with reduced motion and with no script, no console errors. A frame costs
      about 11 ms at 401 columns there, of the 50 it has.

### Open, and Seb's

- The pace and the size, on hardware: `WAVE` in `waves.ts` has `speed`, `every`
  and `tall`. And whether it is too busy under the links; `COLOURS` in
  `Sea.tsx` is the lever for how loud it is.

## Day and night

Seb asked for a light mode with the same sea by day, in the shore's and the
world's colours, and a textured swipe out of the sun to get there. The site as
it was is the dark one, unchanged.

- [x] **The state** (`src/theme.ts`): `data-theme` on `<html>`, written by one
      inline line in the head, so there is no flash. A visitor who has not
      chosen gets their system's setting and follows it; a choice is kept
      (`pinchs.theme`). With no script the site is dark, as before.
- [x] **The switch**: a sun or a moon in the top bar, left of the menu, on
      every flat page. Not in the world, which has its own light and keeps its
      dark glass.
- [x] **The palette** is custom properties on `:root` (`index.css`): `--ink`
      and `--paper` change places, the day's from the shore's sky and deep
      water. The stages are the deep, below.
- [x] **The sea by day** (`Sea.tsx`, `waves.ts`): the same frame, with every
      cell that is water, sand or sun filled behind its character (`Grid.on`),
      a higher sun, and spray dark enough to see on the sky.
- [x] **Daybreak**, second pass. The first was a view transition: the day page
      masked over the night one in ASCII cells, with the sea frozen under it.
      Seb wanted the hour to change instead. So there is one number, `--day`,
      a registered custom property the stylesheet takes from 0 to 1 over two
      seconds (`[data-turning]` in `index.css`), and everything is read off it:
      the page's colours, the sky, the chart, the sun's height, and the sea,
      which never stops. Both ways pass through dawn. Text does not go by grey:
      it turns over in about an eighth of a second near the middle. Pressed
      again halfway, it turns round from where it is. `dawn.ts` is gone. Under
      reduced motion it is still instant.
- [x] **The sea's colours** (`Sea.tsx`): a character sheet for night, dawn and
      day, mixed into one each frame by the same weights as the sky. The sun
      stands higher by day (`SUNSET` and `MIDDAY` in `waves.ts`).
- [x] **The deep.** The stages were black by day, and on `/work` that was a
      slab against a pale page. They are a panel of deep water now, inset with
      round corners, on the index and in the case studies; a full-width strip
      on a phone. The plates are laid into it with `mix-blend-mode: lighten`,
      so the black they were rendered on is the water. No plate was rendered
      again. Tablo's has a wall to its edges, which a filter takes down until it
      is under the water too. The panel is clipped out of the column and the
      slides scaled in it, so no live plate is laid out again mid-turn. All
      sixteen stages looked at; the dark index and three dark case studies are
      the same to the pixel as before it.
- [x] Verified in Claude's container, in Chrome: both directions on the front
      page, the index and a case study; the colours at each end of the turn
      equal to the still ones, so nothing jumps; the sea moving in every sample
      of a turn; a turn reversed halfway; 390 x 844; reduced motion; the checks
      and a build.

### Open, and Seb's

- Whether a first visit should follow the system, as built, or always be dark:
  `THEME_SCRIPT` in `theme.ts`.
- Safari and Firefox, which nothing here has opened. Where a custom property
  cannot be animated the switch is instant.
- The frame rate of a turn on a phone: in software it drew 26 frames a second
  against 38 at rest.
- The FR and NL of `lightMode`, and the day's colours on a real screen.

## The beach moves onto the front page

`/{lang}/shore` was a page between two others: the front page already had a sea
and a sun. Seb asked for it to go and for what was on it to come forward, with
its flight, remade where it clashed with a sea made of characters. All of it
clashed, so all of it is characters.

- [x] **The route is gone**, its stylesheet with it (about 500 lines), and the two
      strings of its button. `deploy/nginx.conf` sends `/{lang}/shore` to
      `/{lang}`, 301, and `deploy.sh` no longer probes it.
- [x] **The grove** (`Grove.tsx`): two pairs of palms, cloud, the two birds, the
      lounger, the man and his board. They are still shapes. Each frame they are
      drawn one pixel to a cell and read back: how much of a cell is covered
      picks its character. So they sway, and stay on the sea's own cells.
      The fronds have fewer, wider leaves than the old ones, whose gaps were
      narrower than a character; the man is redrawn, because the projection made
      him a lump. He has the board's colour on his shorts.
- [x] **One sheet** (`sheet.ts`), taken out of `Sea.tsx`: both draw from it, so
      both go through night, dawn and day by the same weights.
- [x] **The flight.** "3D world" holds the route back for 780 ms and flies
      through the beach, as the old button did. `--fly` goes 0 to 1 in the
      stylesheet and everything is read off it. The front page's horizon is low
      and the world's is high, so the camera tilts as it goes (`--rise`), and
      the world's own placeholder (`.passage`, the same gradients as `.stage`)
      comes up behind to where the canvas will be. `--near` is as much nearer as
      keeps sand under the bottom edge on the way. The trees are redrawn nearer
      rather than scaled, so a character stays a character.
- [x] **A flash at the cut**, older than this and made white by light mode: the
      world's page painted for two frames before `.world` was on `<html>`.
      `WorldGate` does both before the paint now.
- [x] Verified in Claude's container, in Chrome: night, dawn and day; 390 x 844,
      768 x 1024, 844 x 390, 1024 x 640, 1440 x 900, 1920 x 1080, 2560 x 1300;
      the flight in both modes, cancelled halfway, and come back from; reduced
      motion (one still frame, no flight); no script (the printed sea and a plain
      link); the checks and a build. In software, 43 frames a second at
      1440 x 900 against 51 with the grove hidden.

### Open, and Seb's

- Without a script there is the sea and no trees: they are read off a canvas,
  which the build has not got.
- `deploy/nginx.conf` has to be copied to the server for the redirect; until it
  is, `/en/shore` is a 404.
- The flight and the sway on a real phone, and Safari and Firefox.

## The ice is a rink

Seb asked for more room to glide on PolarSense's berg. The apron gave a second
and a half of it at cruise, and only in front.

- [x] **The shape** (`APRON` in `berg.ts`): the nearly flat run is 1.4 radii in
      front of the adit (13 m, it was 4.75) and 0.4 of that behind the mountain,
      eased between by a cosine, so a glide can go all the way round. 915 square
      metres of ice against 211. Crossing the front at cruise takes 4 s and
      35 m where it took 1.5 s and 13.
- [x] **The water fits it.** With a cosine the coast is nearly a circle, off the
      mountain's centre: `BERG_COAST` in `world.ts`, which the turquoise and the
      swell's shelter are drawn round. The berg's mesh has twice the segments.
- [x] **The rock is gentler**: capped at 2 degrees, from 4, and no lever on it is
      longer than a radius. The flat's far edge is twice as far out, and at four
      degrees it would be under the sea.
- [x] **It looks like ice** (`Islands.tsx`). Flat and facing an orange sun, the
      old blues came out the grey of snow, which has grip. It is two depths of
      blue now with white cracks, the sky in it at a low eye, and the shore is
      bluer with it, so the only white on the berg is the snow. `toon()` takes a
      `glance`, for a surface wide enough that its far half is all edge on.
- [x] Verified in Claude's container: `berg.check.ts` holds the glide's length,
      the ride in from the sea, and the far edge dry at the cap and under a man;
      in the world, headless, the surfer crossed it with the stick held hard
      over and his heading did not move, and the boat stops at the new coast and
      opens the panel.

### Open, and Seb's

- How it feels with a thumb or a key, and the softer rock: `APRON.width`,
  `APRON.back` and `MAX_TILT`, which go together.
- The ice's two noise fields on a phone's frame.

## The headings have a face

Chosen by Seb off five pairings set on the real pages. The site had no webfont
on purpose; this is one, for the headings and nothing else, because the page is
made of characters and the type should pull the other way.

- [x] **Young Serif** (`src/assets/fonts/`, with its licence): `h1` to `h3`,
      through `--serif`. 27 kB, one weight, the Latin subset, which has every
      character in the titles, headings and strings of the three languages. The
      body, the mono and the stages' own lettering are as they were, and "Selected
      work" on the front page stays a label in the sans.
- [x] **It does not jump.** Preloaded, `font-display: swap`, over a stand-in that
      is the reader's Georgia at Young Serif's width and line (`size-adjust` and
      the overrides, from the two fonts' metrics). With the file held back 1.2 s
      a case study shifts by 0.0002.
- [x] Looked at in Chrome: the front page, the index, a case study, the world
      with no script and the 404, wide and at 390 px, in the three languages.

## The dark front page is the end of a sunset

Seb found it gloomy: characters on black. It has a sky now, and the sun is
further down it.

- [x] **The sky** (`--sky-1` to `--sky-4` on `.home`): indigo, plum, and an ember
      along the horizon, dark enough to write on. The glow hangs on the horizon
      and not on the window, a third of the sea tall, so the links never reach it
      at any height. Day and dawn are the same four, at the same places. Only the
      front page: the rest of the dark site is the ink it was.
- [x] **The sea is painted at night too**, dark blue under the same characters,
      because the sky has to stop at the water; the sand, the sun and its road
      with it. The palms are silhouettes, the clouds catch the last of the pink,
      and the lounger and the board have their own colours, low.
- [x] **The sun** is most of the way down, a quarter of its height lower than it
      was (`SUNSET`). By day it stands where it did.
- [x] Verified in Claude's container, in Chrome: five sizes, with the smallest
      text at 4.5 to 1 or better in the dark; the turn both ways and its two
      ends; the flight; and no script, where the printed sea stands on its own
      dark water.

## A performance pass

Chosen by Seb out of fourteen proposed, from an audit of the live
site on his MacBook and a build in Claude's container. One commit each, so any
of them can go on its own.

- [x] **Models travel compressed** (`deploy.sh`, `deploy/nginx.conf`). They never
      had: `gzip_types` named `model/gltf-binary`, and nothing on the server
      calls a `.glb` that. The eleven a first visit to the world loads were
      3.15 MB on the wire and are 1.66. Scripts and pages were at gzip's level 1
      and are at 9. Compressed once, at deploy. **The config has to be copied to
      the server by hand**; until it is, the deploy warns and the site is as it
      was.
- [x] **The beach is drawn by what changed** (`Sea.tsx`, `waves.ts`, `Grove.tsx`).
      Three quarters of the sea's cells are the same from one frame to the next
      and were drawn again anyway. `paint` leaves out waves that cannot reach
      and water already covered, and the man in the lounger is worked out once.
      31% less JavaScript a frame, and the canvases are the same to the pixel.
- [x] **The sky is drawn last** (`renderOrder` in `Scenery.tsx`), and the sea just
      before it, so neither is worked out where something stands in front. 8% of
      the frame at the spawn and 15% facing the isle, on swiftshader; the same
      picture. A GPU that sorts hidden surfaces itself, as Apple's do, may
      already have been saving this.
- [x] **The world starts loading at the link** (`fetchWorld` in `WorldGate.tsx`):
      on hover, on focus, or with the finger down, where it used to wait for the
      flight to end. Nothing is fetched by a visitor who does not go near it.
- [x] **The rider's files come first** (`AfterSpawn` in `Landmarks.tsx`). Twelve
      files used to start together, and he is the largest and the one thing in
      front of the visitor. The eight landmarks wait for him, his board and the
      palms, as their blockouts; the one a deep link opened on does not wait.
- [x] **A page carries its own prose** (`loadProse` and `proseOf` in `content.ts`).
      One chunk held every case study in three languages, and the world and the
      index both loaded it for the titles. It holds the frontmatter now, and the
      prose is a chunk a file: 104 kB on the wire before, 18 after at the same
      compression, and 3 to 8 more for the study being read. The
      prerendered pages have all their words with no script, and while the chunk
      is on its way those words stay where they are.
- [x] **The glow is blurred at a quarter of the frame on a computer too**
      (`Post.tsx`), as it was on a phone: 12 to 14% of the frame on swiftshader.
      It can be seen, and barely: a lamp's glow is
      a little wider. At RAG Lab 0.04% of the pixels moved by more than 10 in 255.
- [x] **Foam is worked out where there can be foam** (`onlyWhere` in
      `Scenery.tsx`). Its noise is three texture reads a pixel and the drawn
      lines' is one, and both were read over the whole sea and then multiplied by
      nothing. Same picture. 2 to 4% of the frame on swiftshader, where reads are
      cheap; a phone's GPU is where it might be more, and has not been asked.
- [x] **A frame has a most number of pixels** (`pixelRatio` in `device.ts`): 4.4
      million, a 16-inch MacBook's whole screen at 1.5. The ratio was the only
      cap, and says nothing about the window: 2560 x 1440 at 1.5 was 8.3 million,
      and had to stutter its way down. It starts at 1.09 there now, and a 4K
      screen at 1x at 0.75. Both are softer for it. A laptop and a phone never
      reach it.
- [x] **Stepping the ratio down lasts** (`Resolution.tsx`). r3f puts the canvas's
      `dpr` back whenever it renders, which is whenever a landmark opens or
      closes, and it was handed a constant: a slow machine that had stepped down
      went back to the top and stuttered down again. It is handed what was held.

Audited and not done: the front page's drawing in a worker, the stylesheet split
by page, the landmarks' approach colours compiled ahead, `/work`'s images
as they are reached, and the rider's texture at half. Tried, for nothing: the
shoreline baked into a texture, no ink, and the isle without its `alphaTest`.

### Verified, on a throwaway install in Claude's container

- [x] `tsc -b`, the seventeen checks and a build; a deep link to a study, one
      opened from the index, from a card and in another language; with no script,
      and with its prose never arriving; the front page into the world; the
      models arriving in order; the compressed files out of a real nginx 1.24.

### Open, and Seb's

- **Copy `deploy/nginx.conf` to the server**, or the models stay uncompressed.
- `?debug` on the MacBook and a phone: every percentage here is swiftshader's.
- The glow, on a real screen: Tablo's lamps and Memojo's flash first.
- The world on a large monitor: `MOST_PIXELS` in `device.ts` is how soft.

## Found by a search (20 December 2026)

Lighthouse gave the SEO 100, which is a score for the tags a page has and not
for what a search opens. What it does not look at, one commit each:

- [x] **A case study's plain URL is the article.** It was the card in the world,
      with the article on `?read`: the canonical URL had 3,000 words in its HTML
      and 55 once the script had run. The card is `?world` now (`isWorldPath`),
      and an old `?read` link still opens the article. What changes: a shared
      `/en/work/sqrubs` opens the words, and `?world` is what flies there.
- [x] **A sitemap and a `robots.txt`.** The sitemap is written by the build from
      the same list it prerenders (`react-router.config.ts`), so a new project is
      in it without anybody adding it. Three languages a page, each naming the
      others.
- [x] **A shared link has a card** (`Head.tsx`, `tools/og.py`). Open Graph tags on
      every page and a 1200 x 630 picture for each project and the front page:
      screenshots of the stage's own plates, so nothing was drawn twice. The
      build stops if a project has none.
- [x] **A title says what the thing is** (`pageTitle`, per locale). "Tablo —
      Sebastien Pinchetti" is only a result for somebody who knows both names.
- [x] **A description fits in a result** (`description`, per locale, 155
      characters at most). The summaries ran to 247 and were cut off in French
      and Dutch. The index's had counted seven projects over eight, so it does not
      count any more; the world's was "Software developer."
- [x] **Structured data** (`JsonLd.tsx`): the person and the site on the front
      page, the trail and the project on a case study, as an application where it
      is one (`app`, in the English frontmatter).
- [x] **The front page says where he is and what he does**, in one sentence Seb
      picked: from the first sketch to the app store. No list of languages, which
      is longer than a line, and no offline-first. And one trade in three
      languages: it was a software developer in English and a web developer in
      French and Dutch.
- [x] **Headings that say something, and somewhere to go next.** Five case studies
      had the same five ("The problem", "What I chose"), which is a template
      showing. Same sections, same number of them, because the stages play one act
      a heading. And each ends on two others (`related`, English frontmatter).
- [x] **`www` redirects** (`deploy/nginx.conf`) rather than serving a second copy.
- [x] **`/index.html` redirects to `/en`.** It was the router's empty fallback,
      answered with a 200.
- [x] **The apps' policy and support pages have a canonical**, and whole URLs for
      their other languages. `/pianow/…`, the stores' address, is a copy of
      `/en/pianow/…` and now says so.
- [x] **The 404 names no canonical and no other languages.**
- [x] **The menu button's name has the letters it shows in it** ("Menu, EN"): the
      one check Lighthouse failed, and does not count.
- [x] **The favicon is the mark** (`tools/logo.py`). It was the bolt the project
      was started with, as an SVG only. An `.ico`, a 192 px PNG, and one on the
      site's ink for an iPhone's home screen.

### Open, and Seb's

- **Copy `deploy/nginx.conf` to the server**, for the two redirects.
- The French and Dutch of the titles, descriptions, headings and the front page's
  sentence: drafted by Claude.
- Search Console: submit `https://pinchs.be/sitemap.xml`, then see what it has
  indexed.

### The work came off the front page (20 December 2026)

- [x] **No "Selected work", and no titles under it**, at Seb's direction: the
      name, the sentence, the four links, the beach. The work is one click away,
      behind the first of them. The column is five rem shorter and the sea has
      most of that (`--sea-h`), so the page is one screen on a phone 360 wide too,
      where it scrolled before. The case studies lose a link each from the front
      page: the index, the sitemap and each other are what leads to them now.

### The man in the lounger went under, in Firefox (20 December 2026)

- [x] **`.sea` has no `contain` any more.** Hovering a link on the front page in
      Firefox made the man, his chair and the part of the board in front of the
      sea flicker, and sometimes stay gone until the next hover. They were drawn,
      and the sea was drawn over them: Firefox keeps the page's drawing order from
      one frame to the next and patches what changed, and with `contain: strict`
      on the sea it patched the two canvases in the wrong order. Seen in Firefox
      162 under Xvfb, off the screen and not off WebDriver, whose screenshots
      paint the page afresh and show nothing wrong: 66 captures of 320 while links
      were hovered, none with `layout.display-list.retain` off, none without
      `contain`. A different `z-index` for each did not help. Nothing is lost: the
      box has a fixed size and `overflow: hidden`.

## Phones, second pass

Seb: the world still stutters on a phone, and the three crafts are nearly black
there. One commit each. Everything here is behind `PHONE` (`device.ts`), which a
tablet is too, and leaves a computer's frame alone, except the saucer's hull.

- [x] **The saucer's hull is not black** (`Saucer` in `Ship.tsx`), anywhere. It was
      wound inside out, as the islands were: its faces were culled and what was
      left was the inside of its ink. It is the light grey it was always written
      as, so this changes a computer's picture too, with Seb's yes.
- [x] **The rider and the boat are legible** (`lit` and `OUTLINE` in `Ship.tsx`):
      their darks lifted and their outline half as thick. Their textures and the
      shadow on them are the same on a computer, where there are enough pixels to
      see a fold in. This was not why they were black: see below.
- [x] **They were black because their textures never arrived** (`asBytes` in
      `texture.ts`). Two screenshots off Seb's iPhone: the board is green and was
      black, and the cuff on his ankle, which has no texture, was the right
      yellow. Safari, and every browser on an iPhone, gets a glb's picture as an
      `<img>`, WebKit's WebGPU will not copy one into a texture, and three
      catches that and says nothing. It goes over as bytes there now. Safari on a
      Mac takes the same road and should have had the same bug.
- [x] **A far landmark has no outline** on a phone (`FAR` in `Ink.tsx`): past 110
      units, looked at twice a second. One draw call in ten at the spawn, more
      out among the islands.
- [x] **A phone's sea is fine only round the craft** (`phoneSea` in
      `Scenery.tsx`): a quarter of the triangles, and the same water under the
      hull. It was proposed as a mesh half as fine everywhere, which would have
      put three vertices on a crest and the boat beside its own wave.
- [x] **The world's panels are solid on a phone** (`index.css`), not blurred glass.
- [x] **The phone's frame goes straight to the canvas** (`straight.ts`). It was meant
      to since Phase 3 and did not: with tone mapping left to it, three draws into
      a half-float multisampled target of its own and copies that across. Every
      material does its own tone mapping there now. And the saucer's dome is
      tinted and not refracting on a phone, which was another copy of the frame.
- [x] **A phone's rider and boat have a fifth of the triangles**
      (`tools/phone_models.py`): 18 thousand for 91, and 23 for 117, each drawn
      twice because of the ink. Same rig, same clips, same textures. 1.10 MB of
      rider is 0.65 and 1.05 MB of boat is 0.46, before compression.
- [x] **Reaching a landmark no longer stops the world on a phone** (`Warm.tsx`). Its
      shaders were built on the frame it was first drawn, and the highlighted set
      on the frame it was reached. All of them are built out of sight,
      once the models are in, and so is the page the card is on. On WebGPU with
      the processor held to a quarter, the longest the thread was held on
      arriving went from 130 to 555 ms, at six of the eight, to 190 at the most.

### Verified, on a throwaway install in Claude's container

- [x] `tsc -b`, the checks and a build. Both backends, WebGPU with its canvas
      swapped for a texture, since the container cannot present one: every craft,
      and the landmarks with light of their own. A computer's frame before and
      after, the saucer's hull apart.

### Open, and Seb's

- A real phone: everything above was measured on an emulated one.
- 4x MSAA is still on there. It is half the frame on swiftshader and nearly free
  on a tiled GPU: `?debug&off=msaa` says which, and it is the next lever.
- Memojo's first photograph still builds its own set on the way in (`Shutter`).

### And the first load

Seb, off the same iPhone: still long. Timed on an emulated one, 10 Mbit/s and the
processor held to a quarter, straight to `/en/world`: the canvas first drawn at
3.1 s and the rider in it at 5.5.

- [x] **One three** (`vite.config.ts`, `gltf.ts`). The canvas chunk carried the
      WebGL renderer as well, which nothing uses, because react-three-fiber and
      drei's loader import it. `three` is `three/webgpu` for everybody now and
      the loader is three's own: 398 kB gz for 484, and a fifth less to start up.
      `@react-three/drei` has no import left and can be uninstalled.
- [x] **The rider's files start with the world's code** (`WorldGate`). They were
      asked for by the scene once it was running. A `<link rel=preload>` each, by
      hand, because React's own `preload()` does nothing until React has started.
- [x] **On a phone he comes first** (`Later`, in `Warm.tsx`). The sea, his isle and
      him; then the other isle, the islands, the landmarks and the spray, mounted
      one at a time out of sight, their shaders built there, and shown together.
      For a second or two the horizon is empty. A link to a landmark waits for
      nothing. Two things it found on the way: the isle's waterfall measured its
      rim some thousands of times while the page loaded (`falls.ts`, kept now),
      and the print's lamp is gone on a phone, because one more light in the
      scene rebuilds every lit shader in it.

Same phone, same line, old build and new: the rider on the screen at 4.1 s and
then 3.4, straight to the address; 5.6 s and then 3.7 from the front page's
button. Nothing over 110 ms on arriving at any of the eight. A computer's
frame is the same to the pixel, and the 44 pages' HTML too.

Open: all of it on a real iPhone, and Safari on a Mac, which should have had the
black textures as well.

### Fewer shaders

Seb, off the iPhone again: the colours are right, and for fifteen to twenty
seconds it stutters, and then it is smooth. Drawing was never it. Once the rider
was on the screen the rest of the world's shaders were built behind him, 78 of
them, with `compileAsync`, which Chrome does on the side. WebKit's release
branches do not (`Device::createRenderPipelineAsync`, `safari-7624` and `-7625`):
they build in the middle of whatever else the GPU process is doing, and only
call back later. So resolution and frame rate were no help, and fewer shaders was.

- [x] **What differs by a colour is one shader** (`tone()` in `Landmarks.tsx`). TSL
      writes a `color()` into the shader's text, so Tablo's lamps were ten
      shaders and every landmark was another lot once highlighted. They are handed
      their colours now. 104 built to load the world, then 56.
      Every device; a computer's frame is the same to the pixel.
- [x] **One for every palm** (`straight.ts`, a phone). three keeps few instances in
      a uniform buffer, whose length is in the text; they go as an attribute.
- [x] **See-through and two-sided is one pass** (`forceSinglePass`): the wake, the
      fall, the beams, the hologram. It was two shaders, and a third that the
      preparing built and nothing drew.- [x] **A landmark is a colour until he is on his way to it** (`standIns`,
      `useBuilt`, a phone). From 40 units its own shaders are built one by one and
      worn as they arrive. 46 off, the two can hardly be told apart, but for the
      hologram, a pale square until 65. The far isle has its stair and its fall
      from 130. 22 to load the world, seven of them after he is there; and on
      the way to each landmark between none and twelve, once.- [x] **Memojo's photograph is taken in the screen's own format** (`plate` in
      `Shutter.tsx`, a phone). Any other is the whole world's shaders built a second
      time on the way there: 76, and 12 now. It is tone mapped already, so
      the print is drawn as it is (`asIs`).

On the emulated phone the building ends at 7 s where it ended at 13, and the
pixel ratio no longer drops twice on the way. Open: the iPhone itself, which is
the one that counts; nothing here can time WebKit.

### The curtain

Seb, off the iPhone: smooth after five to ten seconds now. Those seconds are the
shaders that are left, and each still stops an iPhone for a moment. So a phone
does not watch them being built.

- [x] **Nothing is shown until all of it is ready** (`Opening` in `Warm.tsx`,
      `Curtain.tsx`). He used to come first and the rest after him (`Later`, above:
      gone). Now every file comes in, one frame of everything is drawn unseen, the
      GPU says it has finished it, and then the curtain goes up and he runs. At
      15 seconds it goes up whatever is missing.
- [x] **And the wait is shorter for it.** Nothing is drawn meanwhile, and the
      shaders are built in that one frame instead of with a pause between each.
      The landmarks' files are asked for with the rest (`WorldGate`).
- [x] **What is waited behind does not stop.** The sky and water the flight ends on,
      his board on a swell, a line that fills: all `transform` on HTML, which the
      compositor moves by itself. No words in it, so nothing to translate.

On the emulated phone, straight to the address: he was on the screen at 3.3 to
4.0 s and it stopped for up to 0.7 s at a time until about 7. Now it opens at 4.9 to
6.1 s and the longest stop after it is 0.1. A computer is let straight in, as it
was, and its frame is the same to the pixel.

Open: the iPhone. Seb's eye on the picture, and on whether the wait is too long.

## Logos on the two maps (20 December 2026)

Seb: the projects' logos on the minimap where there is one, and on the map on
`/work` too.

- [x] **`{slug}.logo.svg` beside the MDX** (`logo` in `content.ts`), and nothing else
      to say: both maps draw it where it is and `LABEL` where it is not. Six have
      one. The Sudoku Solver and RAG Lab have no logo anywhere, so they keep SU and R
      — until "Two logos drawn from their islands", below.
- [x] **Redrawn, not shrunk.** Each is its own project's icon on a disc, drawn for
      20-odd pixels: Sqrubs' is traced and Tablo's is its own small icon; Pianow
      lost two notches, PolarSense four of its nine bars, Memojo's line is two and
      a half times as heavy. Arts by Sandra's is fine ink over watercolour and was
      nothing at that size, so it is the wing, one stroke of bird and three colours.
      4.6 kB for the six, written into the bundle as data URLs.
- [x] **The chart's discs are bigger**: 4.6 units for 2.6, which is 20 pixels on the
      chart in the corner where it was 11. The two letters left are drawn up with them.
- [x] On the minimap an island held at the edge has its logo smaller and fainter, so
      the dashes still say "out that way".

Open, and Seb's: Sandra's bird, the only one that is a drawing rather than a reduction.

## The second jump is a trick (20 December 2026)

Seb: jump again while already in the air, and he does a trick.

- [x] **Once each time he is in the air**, off a jump, a crest, Memojo's ramp or
      Tablo's rail, on the water and on the sand. It pushes him up again as well
      (`AIR_JUMP` 4.2 against the first jump's 5.2), so he goes to 2.3 m where one
      jump is 1.5.
- [x] **Steer sideways and it is a spin, that way round.** Otherwise they take turns:
      a backflip, a kickflip (the board alone, over under his feet), a spin. With
      the board under his arm it is the backflip.
- [x] **He is always round before he is down** (`src/trick.ts`). What is left of the
      trick is spread over what is left of the air, every frame, so a roller or an
      island coming up under him only makes it quicker. `trick.check.ts` presses the
      second jump at every moment of both jumps.
- [x] **Drawn and not flown.** The man and the board turn; the heading, the camera,
      the props and the rail read a craft that is flying straight.
- [x] Reduced motion has the push and no trick.
- [x] The hint on a computer says so. The one on a phone does not, because a third
      line there puts it through the panel: it works, a second finger twice.

Verified on a throwaway copy, stepped a sixtieth at a time: the three on the water,
and the two on the sand. Open, and Seb's: how it feels; whether 2.3 m makes RAG Lab's
drawers too easy, since he can now skip some; and the hint in French and Dutch.

## Arriving at a big island, the camera shows it (20 December 2026)

Seb: pan out on arrival to show the island, the big ones first, and cut it short,
smoothly, if he moves off before it is done, sooner the faster he is going.

- [x] **Tablo, Pianow, RAG Lab and the two isles** (`VISTAS` in `world.ts`). `BIG` is
      the radius that picks them: at 5 it is every project island but Arts by Sandra's.
- [x] **Out in two seconds, there for one and a half, and home** (`stepPan` in
      `camera.ts`). It is one spring with two ends, so being cut short is the camera
      slowing and turning round and never a cut.
- [x] **Nine units is what cuts it short** (`PAN.far`): a second at cruise, which gets
      it three quarters of the way out, and 0.4 s charging, which gets it a third. Home
      takes 5.4 s standing still, 2.4 at cruise and 1.2 charging.
- [x] **The whole island and him, in what the panel leaves** (`wide`): to the right of
      the column, above a phone's sheet. A phone held upright loses the sides of it.
- [x] **On the bearing the camera already had.** The keys are read against it, so a
      shot that swung round would change what ahead is under his thumb.
- [x] Once an arrival: he has to be 30 units off before it is one again. Choosing an
      island on the map is arriving at it. The first beach, a link from outside, the
      inside of the stair and reduced motion have none.

`camera.check.ts` holds the spring at three speeds and three frame rates, and that the
coast, the top and he are all in the frame from every side. Looked at on a throwaway
copy, on both tiers. Open, and Seb's: the nine units, and the frame rate of a whole
island on a phone, which nothing here can time.

## The rider, fifth pass — a haircut, a suit the light can be seen on, and weight (20 December 2026)

Seb: review the surfer, in texture, shape and movement, and make him more natural
without leaving the world's look. And then: cut his hair shorter.

What the review found, worst first. **The suit was a hole in the picture.** Its
colour was about one per cent, this world lights by multiplying, and three bands of
nearly nothing are one band: from astern, which is nearly always, he was a black
cut-out with a hand's width of tan down the sunlit edge. **The hair was a helmet**,
five centimetres thick. **On the board he was in one piece**, in one crouch folded
to half the length of his legs whether parked or charging, with every joint
answering on the same frame. His face, his build, the rig and the motion on foot
were good, and are as they were.

- [x] **Shorter hair** (`haircut` in `tools/surfer.py`). Cut on the mesh: every vertex
      of it drawn in toward the skull, 2 cm deep on top and nothing at the nape, the
      waves kept. 16 mm off on average. The locks over the forehead went back to the
      hairline. Topology and UVs are the generator's still.
- [x] **The suit painted again** (`paint`), slate blue in flat panels: a lighter yoke
      over the shoulders, dark sides from the armpit to the ankle, knee pads, a pale
      line where the yoke ends, a zip up the back with a cord in the cuff's green.
      Each texel is coloured by where on the standing man it is, so no island of the
      atlas takes a neighbour's skin along its edge, which is what the flecks were.
      His skin and his face are the ones he had, in fewer tones.
- [x] **Next to no rim on him** (`rimless` in `toon.ts`). The rim is sun added to
      whatever is under it: the tan patches. Everything else keeps its own.
- [x] **The ridge at the small of his back is smoothed** (`mend`): it folded under
      itself and the outline came through it as black dashes.
- [x] **He stands up when nothing is happening**: 13 cm taller than the crouch parked,
      5 at cruise, all the way down for a charge, a carve or a landing.
- [x] **A turn goes down him** (`BODY`): hips, then chest, then the arms, which come
      late, go past and settle. A landing sinks, comes up a little high, and is over.
- [x] **He pumps at cruise**, 0.85 times a second, when he is going straight; and
      looks round when he is standing, on the board and on the sand.
- [x] Reduced motion: no pump, no looking round, and nothing overshoots.
- [x] The phone's darks are no longer lifted for him, only for the boat.

`surfer.glb` 1,123 kB to 925, `surfer.phone.glb` 649 to 452. Looked at on a throwaway
copy in stills, stepped: from eight sides, on both tiers, at rest, cruising, charging,
carving both ways, in the tricks and running into the sea. Open, and Seb's: the pump
and the springs in motion, and the blue.

## The curtain, on a computer too (20 December 2026)

Seb: the first load still stutters, and on a larger screen nothing hides it. A
computer was let straight in, on the reasoning that it is fast enough. It is fast
enough to draw the world and not to build it: every shader was made after the
visitor was looking.

- [x] **Everyone waits behind it** (`Opening`, `Curtain`). Same picture, half as big
      again on a wide window. Every file, the noise tile, every shader and one whole
      frame first; then it goes up and he runs. 15 seconds and it goes up regardless.
- [x] **The frame behind it is the real one** (`FRAME` in `Post.tsx`): through the post
      chain, whose targets the shaders are written for. Drawn plain they would all have
      been built for nothing.
- [x] **On a computer the shaders are built on the side first** (`FRAME.build`,
      `compileAsync`), or the whole lot lands on Chrome's GPU process at once and the
      picture that is there so as not to stop stops. A phone keeps the one frame.
- [x] **All the models are asked for with the code.** The landmarks used to wait for
      the rider so as not to get in his way (`AfterSpawn`, gone): nobody sees him first now.
- [x] Memojo's photograph waits for the curtain before it warms up: the two would
      have set the same renderer for different things.

Built for production and run in software, a 960 x 600 window:

| | Before | After |
|---|---|---|
| Shaders built once it is showing, WebGL2 | 54 | 0 |
| The same, WebGPU | not measured | 0, of 102 |
| Stops over 0.4 s once it is showing | 3, the longest 1.1 s | none |
| The world is on show at | 0.6 s, half made | 3.6 s, whole |

Open, and Seb's: how long the wait is on a real computer, which this cannot say, and
whether it is worth it there when everything is in the cache.

## His face, off the A-pose (20 December 2026)

Seb, with a screenshot: right on the A-pose sheet, and stretched in the world.

- [x] **The head is one bone's** (`skull` in `tools/surfer.py`). It was shared out by
      nearness, so the chin was a sixth the head's and the nose half, and the rest the
      neck's and the chest's. Standing that is nothing; in the crouch he looks sixty
      degrees round from his chest, and the face was sheared by up to 6 cm. It has been
      so since the third pass. `solid` fits the crouch's head to the standing one on
      every build and stops it if anything is a millimetre off: it is 0.00.
- [x] **The two joints are where a neck has them.** The head's was at the height of his
      nose. Half of the turn is in the neck now and half over it.
- [x] **The outline is set two centimetres back** (`OUTLINE`), for him and the board: it
      came through the folds beside his nose as two black slits.

Looked at through a long lens in the world, eight ways round: parked, from above,
carving, standing and sprinting, beside the A-pose. And on both tiers in the open.

## Darker hair, and the first grey in it (20 December 2026)

Seb: the hair a shade darker, with a very few grey ones starting to show.

- [x] Both tones of it darker (`HAIR` in `tools/surfer.py`), and a grey (`GREY`) on 1.7%
      of it: picked a centimetre at a time along the lit strands, so a grey one is a short
      length of a strand, one in twenty-five on the crown and one in three at the temples
      (`GREYING`), where it starts.

## He walks the project islands (20 December 2026)

Seb: the surfer on foot on the smaller islands, as on the isles — except the
PolarSense ice, Memojo's ramp and the way up to it, and Tablo's rails.

- [x] **`stride()` in `world.ts` is what `ashore()` reads now**, and on the isles it is
      `ground()` exactly, so the beach he first got off on is unchanged. On a project
      island it is `plateau()`, and the same 1.25 s ramp picks the board up once he is
      up the beach.
- [x] **Where the board stays down**, `stride()` is zero: the berg's ice shore
      (`iceAt`), so he walks only the ground in round the mountain; Memojo's deck and
      the corridor from its foot to the sea, 1.2 m wider each side and widening half a
      metre a metre down the beach (`rampRun` in `plateau.ts`); and within 2 m of
      Tablo's rail in plan (`railDistance` in `tablo.ts`, `BOARD_ONLY`) — and on the
      rail itself, wherever. Walking into one puts the board down.
- [x] **On foot his floor is `footing()`**: every deck the board rides — plinths,
      keys, drawers. The project islands have edges the isles do not, so `scarp` takes a
      `lift`: a step of `STEP` (0.25 m) he takes, so the plinths and the white keys are
      walked; the black keys and every drawer are a hop, so the cabinet is still a
      staircase you jump. In the air his height is kept over whatever is under him,
      and off a ledge over `LEDGE` (12 cm) he falls under the hop's gravity.
- [x] **The hull is pinned under him on foot** (`bed`), so a ledge is one landing and
      not two; `FOOT` is his soles, so RAG Lab's drawers are under or over him as they
      are for the board, and `blocked` stops him at one; the props and the walls — the
      mountain, the tripod, the appliances, the fallboard — take him as they take the
      board; Pianow's keys play under his feet and RAG Lab cites the drawer he stands on.
- [x] Held: `rampRun` in `plateau.check.ts`, `railDistance` in `tablo.check.ts`, the
      step in `beach.check.ts`. `npx tsc -b` and `npm run check` pass.

Not seen on hardware, and Seb's: whether 2 m round the rail leaves enough of Tablo's
island to walk, whether a walk-in onto the tiles is kicking them too far (the board's
capsule is what hits them, at walking pace), and the shape of the ramp's funnel.

## Two logos drawn from their islands (20 December 2026)

Seb: a small icon for the Sudoku Solver and for RAG Lab on the minimap.

- [x] **Neither project has an icon anywhere**, so each is drawn from its island:
      `sudoku.logo.svg` is a box of the hologram's light — nine cells, the diagonal
      three settled bright as clues, the rest dim, the rain coming into it from above,
      in the hologram's own cyans on deep blue; `rag-lab.logo.svg` is three of the
      cabinet's drawers pulled out into a staircase with the brass lamp at the top, in
      `RAG_LOOK`'s office green, manila and lamp light on `Drawer.tsx`'s ink.
- [x] Nothing in code changed: `logo` in `content.ts` finds them, so the chart on
      `/work` draws them too, and SU and R are gone from both maps. 2 kB for the two.
      Looked at beside Tablo's and Pianow's at 24 and 128 pixels.

Open, and Seb's: both are invented rather than reduced from something the project
already had, so whether they read as the project is his eye.

## His body, measured: the arms (20 December 2026)

Seb: make his position and movement anatomically right, round by round, against
two clips of surfers at trim, until a list of checks passes — every joint in a
human range, knees over the toes, hips level unless carving, a spine that curves
rather than hinges, the head over his mass, planted feet still, nothing through
the board or himself, and the limbs the same length left and right. What he saw
first: arms held up and stiff, bumps between the shoulders and the neck, and an
upper back curved the wrong way.

- [x] **He is measured now, not looked at** (`src/body.ts`). A pose is the seventeen
      bones where the world drew them; out of it come the back's bend at each of its
      three joints, the trunk's pitch, the hips' level, each arm's raise off the trunk
      and its elbow, each knee and how far it is off the plane of its own foot, the
      head over his centre of mass by Dempster's shares, and his feet in the board's
      frame. `HUMAN` is what a body can do at all; `RIDING` is what the two clips do
      at trim — trunk 18–50° over, upper back rounded, upper arms 12–62° off the
      trunk, elbows 35–120°, hands at the hips.
- [x] **`tools/poses.py` records him from the running world** — parked, cruising,
      carving each way, a jump and its landing, standing, jogging and running with
      the board — as pairs of consecutive frames, so a foot's speed is a frame's. In
      development `watch` in `Ship.tsx` measures every pose a few times a second and
      says each new fault once in the console.
- [x] **`body.check.ts` holds the recording to the limits**, and holds `body.ts` to
      poses built wrong — a knee and an elbow bent backwards, a shoulder in the ear,
      a hand through the chest, a hinge, hips off level, a knee off its toes, a hollow
      back, a stretched leg, a sliding foot. What is not fixed yet is listed in `OPEN`,
      and a fault that leaves the recording without leaving the list fails too, so
      the list can only get shorter.
- [x] **The arms hang.** The leading arm was held out at 80–98° off the trunk with the
      elbow nearly straight, which is what lifted the deltoid into the bumps by his
      neck. Each hand is now put somewhere — by the hip, a little ahead, a little out —
      and the arm solved to it (`armTo`, the closed form `carry()` already had). At trim
      the upper arms are 20–52° off the trunk and the elbows 96–118°. On a wave the
      hands give (`BODY.hands`, a spring on the heave and the landing), so they are
      never twice in the same place; in a turn the outside arm swings out and up and
      the inside one tucks, a fifth of a metre at most; in the air they open.

Open after this round, by the measures: the upper back is hollow (−2 to −7° at the
chest, where the clips have it rounded) in every riding pose; the hips are 11–13° off
level parked, cruising and landing; the front knee is up to 13 cm off its toes in a
right carve; the hips swing 9–13° jogging and running.

## His body, measured: the upper back (21 December 2026)

Second round, on the worst of what was left.

- [x] **The upper back is rounded** (`ROUND` in `Ship.tsx`, 0.3 rad forward at the
      chest). The crouch the file came with had all its bend in the small of the back
      and the chest 2–7° *hollow* over it, which is what Seb saw: a back arched like a
      man lifting with it, where both reference clips have it curled over the board.
      The chest is 9–14° forward of the spine at trim now, the trunk 28–47° over, and
      the neck and head give back what the chest took so that he still looks where he
      looked; the neck is 25–28° extended over it, the way a surfer's is looking down
      the line. No joint of the back has more than 46% of its bend.
- [x] **What measures him was made honest in three places.** A foot is where its ball
      is, 12 cm down from the ankle, since the ankle rises and rolls forward over a
      planted foot as the heel comes up; the ground under it is `stride()`'s, so a foot
      on a slope is planted at its own height; and a pair of frames more than a
      thirtieth apart is not asked whether a foot slid on the sand, since such a pair
      has the foot coming in and the foot stood still in it. In software here the world
      draws at about twenty frames a second, so that question is answered by stepping
      it at sixty instead: walking, jogging and running, the planted ball moves 0.1–0.3
      m/s, and a foot settles by at most a centimetre as it comes down (`settle`).
      On Seb's machine `tools/poses.py` records at the frame rate, and asks it itself.
- [x] **A hinge is a bend worth the name**: the share is only asked of a back with more
      than 15° at one joint — a man standing straight has ten of lordosis and next to
      nothing above it — and a knee over its toes only of a leg with weight on it.

Open: the hips, 10–13° off level at rest and up to 14° in a run; the front knee 13 cm
off its toes in a right carve.

## His body, measured: the hips and the knees (21 December 2026)

Third round. All of `OPEN` is empty after it.

- [x] **The hips are level on the board.** The line between his hip joints followed
      the nose up and down at half its pitch, and sat 5° low at the front with the deck
      flat — up to 13° off in a calm sea. What is left after the hips' bend is now
      measured against gravity each frame and taken back out about the same axis, the
      spine given back four fifths of it so the trunk does not swing with it (`level`
      in `ride()`): 0° at trim. A turn fades it out, because a carve is the one thing
      allowed to put a hip down.
- [x] **And level enough on foot.** Motion capture drops a runner's hip 10–16° a
      stride on a pelvis narrower than the actor's, which reads as a limp. `levelHips`
      takes two thirds of the roll back out and gives it back to the thighs and the
      spine, so the legs and the trunk are where the clip had them and the hip joints
      move a centimetre: 0–5° now. Stepped at sixty frames a second, a planted foot
      still moves 0.1–0.3 m/s walking, jogging and running.
- [x] **The knees go over the toes.** The board's leg solve pointed each knee where the
      sculpted crouch had it, and in a right carve the front one wandered 12–13 cm off
      the plane of its own foot. `reach` now draws the pole toward the toes (`TOES`, on
      the board only; on foot the clips place the knees): 2–8 cm.
- [x] **The bend of the back is shared.** 0.10 rad more of it at the chest and less in
      the small of the back (`LOWER`): lumbar 17–29°, chest 15–19°, neck 24–28°
      extended, no joint over 46% of it.

## His body, measured: the arms let down (21 December 2026)

Fourth round, against the reference rather than the limits: every check passed
after the third, and beside the two clips his hands were still up at his chest with
the elbows folded past 100°, a guard and not a rest.

- [x] **The hands are about the hips** — half a metre under the shoulders and a little
      wider (`down`, `ahead`, `out` in `ride()`): elbows 56–87° at trim, upper arms
      15–53° off the trunk, as the clips have them. `RIDING` holds it now: an elbow at
      trim folds no more than 100°, and a hand hangs at least 30 cm under its shoulder.

Seen beside the references (`Claude outputs/` was not used; the sheets went to Seb in
the conversation). What still differs, and is a judgement rather than a measure: he
crouches deeper than either clip's rider at trim — the file's crouch, knees at 90–130°
against their 60–100° — so he reads lower over the board; the clips' arms are livelier,
a hand thrown forward or back for balance every second or so, where his move only with
the water and the turn; and Video 1's back knee folds in toward the front foot, which
`TOES` now argues against.

## A trick on a phone (21 December 2026)

Seb could not get the trick on a phone. It was there — a second finger was Space, so
tapping it again in the air was the trick — but three things lost it, and the hint
never said so.

- [x] **A press is counted, not read off a level** (`taps` in `useInput`). Ship looked
      at `ascend` once a frame, so a finger down and up between two frames — a quick
      tap on a phone dropping frames — was never seen. Keys go through the same count,
      one per keydown and none on repeat.
- [x] **Every other finger is a press.** Only one was tracked, so a jump with the
      second finger still held made a third finger's tap nothing.
- [x] **One hand jumps**: the steering finger alone, down and up inside 220 ms and
      inside the stick's dead zone (`isTap` in `stick.ts`), is a press. Read on the
      lift, since until then it may be a drag. It was nothing before.
- [x] **A flick picks the trick**: the other finger moved `FLICK` (20 px) before it
      lifts is the way it went — across is the spin that way, up the backflip, down
      the kickflip (on foot the flip). The push comes on the press; which trick waits
      for the flick, the lift, or `SETTLE` (0.15 s) held still, so a tap is never late
      by more than that and a key is never late at all (`gesture`, `pending` in Ship).
- [x] The surfer's touch hint says it, in three languages: "Drag to surf · tap to
      jump, tap or flick in the air for a trick". **FR and NL unreviewed.**
- [x] Held: `flick` and `isTap` in `stick.check.ts`, the flick's tricks in
      `trick.check.ts`. And `useInput` itself was driven outside the repo with fingers
      that tap, hold, overlap, flick, drag and are cancelled, and keys that repeat.

Seb's, on a phone: whether 20 px is a flick a thumb makes without meaning to, and
whether 0.15 s is a wait anyone feels on a short hop.

## The world comes alive (23 December 2026)

Seven small things, none with a new dependency or a change to the render
pipeline. The arithmetic is `src/alive.ts` (held by `alive.check.ts`; it was
`life.ts`, which on macOS is `Life.tsx`, and the world did not open), the drawing
`src/Life.tsx`.

- [x] **Gulls** on the berg, the beaches and the islands, and one flock wheeling
      over the home isle. They take off as he comes within 7 m and settle once he
      has been 16 m away for 4 s. One instanced draw; the flap is in the vertex
      shader.
- [x] **Dolphins** join at cruise in open water, leap beside him with a splash
      ring, and leave near land.
- [x] **Buoys and crates** moored on the ways out from the spawn, knocked by the
      hull and home again 9 s later. Their own few lines of physics rather than
      `plateau.ts`'s props, which are built for ground and tidy up differently.
      Instanced, with `INSTANCE_INK` (`toon.ts`) for the outline: four draws.
- [x] **Island passport**: a gold ring round a visited logo on the minimap and a
      tally, kept in `localStorage` (`pinchs.visited`). All eight: fireworks and
      a note; the tally then replays them. No fireworks under reduced motion.
- [x] **Palms, ferns and fronds sway**; still under reduced motion.
- [x] **Footprints** on the isles' sand, fading over 14 s.
- [x] **Keep your Memojo photo**: once the print has developed, a button saves it
      as a polaroid PNG (`Shutter.tsx` → `pinchs:print` → `WorldGate.tsx`).
- [x] **Sounds**, synthesised as before: footsteps, gulls, splashes, surf near the
      isles, the camera's self-timer, the hologram's blips.
- [x] Reduced motion: gulls stand, no dolphins, no sway, no fireworks.

Cost, read off `?debug` in a software renderer at 900 × 560, before → after:
spawn 198 → 204 draw calls, 503k → 507k triangles; the isle's beach 35 → 41;
a crossing 38 → 44. Frame rate is not measured: swiftshader has no opinion.

Seb's: the sounds by ear; the frame rate on the laptop and a phone; the photo
download on WebGPU (only WebGL2 was tried) and in iOS Safari; **FR and NL
unreviewed** (`islandsSeen`, `allSeen`, `savePhoto`).

## A buoy slalom (23 December 2026)

Six flagged marks 10 m apart on the nearest straight of open water off the spawn
(`COURSE` in `world.ts`, found rather than written down), dotted on the minimap.

- [x] Passing the first mark, on either side, starts the clock; each after it
      wants the other side, shown by a ring on the water. A miss is 3 s.
- [x] Turning back, straying 14 m off or jumping across the map abandons the run.
- [x] Best time per craft in `localStorage` (`pinchs.slalom.<craft>`).
- [x] The marks bend out of the way and knock; a bell for a mark rounded, a low
      note for a miss. Held in `alive.check.ts`.

Seb's: whether 10 m gaps are fair on each craft by hand (it was run by moving
him along the weave, not by steering), and the **unreviewed FR and NL** strings
(`slalom`, `slalomMissed`, `slalomBest`, `slalomRecord`).

## The map's discs lose their dashes (23 December 2026)

- [x] A project held on the edge of the minimap had a dashed ring. It has none now:
      the smaller, fainter logo already says "out that way". The gold ring of a
      visited island stays.

## The slalom goes both ways (23 December 2026)

- [x] A run starts at whichever end he passes first, going in, and counts the marks
      from there (`reversed` in `alive.ts`). Both end marks stand tall until one is
      taken. Turning round after the finish is the next run.
- [x] One best time per craft, both ways together: it is the same course.
- [x] Held in `alive.check.ts`: woven clean and ridden straight from the far end,
      and back again straight after a run.

## The project islands are lived on (23 December 2026)

Each of the eight had its landmark and bare grass. Each has things of its own now,
out of what the project is about. `src/habitat.ts` says what stands where and what
the animals do; `src/Wildlife.tsx` draws it, all in code: no model, no texture.

- [x] **PolarSense**: penguins that waddle, and go off on their bellies when he comes
      close; seals, an igloo, ice, a hole somebody is fishing in, a snowman in a
      miner's helmet. One penguin has a surfboard and shades.
- [x] **Arts by Sandra**: brushes planted like bulrushes, puddles and pots of paint,
      flowers, butterflies, snails with painted shells.
- [x] **Sqrubs**: toadstools, bushes, rabbits, and a bookworm in glasses who goes down
      his hole when anyone comes.
- [x] **Memojo**: flamingos that look round at him, crabs on the sand, agaves, a
      parasol, a towel and a cool box.
- [x] **Sudoku Solver**: a field of wheat round the crop circle, bales, cows, and a
      saucer with one of them. It puts her down while somebody is looking.
- [x] **Tablo**: light bulbs coming up like flowers, a wind turbine, hedges, sheep —
      and an electric one.
- [x] **Pianow**: sunflowers, flowers, butterflies, and a cat whose tail keeps the
      metronome's hundred a minute.
- [x] **RAG Lab**: parrots on piles of books, ferns, loose pages with a line marked,
      paper planes.
- [x] The grass is in patches, and the sand has a wet line.
- [x] Laid out the same every visit, off the rail, the ramp's run and flight, the
      keys and the drawers. The igloo, the bales, the mast, the books and the pots
      stop a board (`walls`); the rest is ridden through.
- [x] Reduced motion: all of it there, none of it moving.

The outline is the world's with a limit on it: drawn as wide at a hundred metres as
at five, small things were blots on the horizon. None past 85 m.

Cost, `?debug` in a software renderer at 900 × 560, before → after: spawn 224 → 253
draw calls and 530k → 608k triangles, beside Tablo 102 → 125 and 483k → 522k, beside
the Sudoku Solver 53 → 77 and 467k → 540k.

Seb's: the frame rate on the laptop and a phone, and whether any island is now too busy.

## The world has a sunset (23 December 2026)

- [x] The site's dark reaches the world. By day it is the golden hour it was, to the
      number; in the dark the sun goes from 15.7 degrees up to 4.5, the sky is the
      front page's night (#171a3c, #5d3154, #e2734a on the water, brought back through
      the tone map), the sea is dark blue with the horizon in it, the shadows are violet
      and there are stars above. Ice, foam, the fall and the clouds follow.
- [x] The switch in the top bar is shown in the world, and turns it in two seconds,
      as it does the front page. At once under reduced motion.
- [x] `src/hour.ts`: every colour with two ends is one uniform, moved on the CPU while
      the hour turns. The shaders have no second palette in them; what was added is
      the stars.
- [x] The curtain, the flight in and the text over the water follow it.

**A change to what a visitor sees first**: one whose system is in dark mode, or
who has no preference, arrives at dusk now.

Seb's: whether dusk is bright enough on a phone outdoors.

## Over an island is not on it (23 December 2026)

- [x] Jumping toward land, he began getting off the board the moment there was ground
      under him, however far down it was; half way off, the project islands took the
      fall away and stood him on the grass, at a walk, with the camera after him.
- [x] Now he stays on the board, at its speed, until he is `TOUCHDOWN` (0.35 s) from
      landing. From the top of a jump that is the last half metre. A jump that crosses
      an island never slows, and a second jump taken as he is coming down puts him back
      on the board. The fall is always finished; nothing is snapped to the ground.
- [x] Space in the first half second up the home isle's beach did nothing: the hull was on
      the sea the beach stands over, and jumped from there. It jumps from the sand.
- [x] The camera's arrival shot waits for the landing too.
- [x] Riding up a beach is as it was.
- [x] Held in `beach.check.ts`, and run in the world: over the edge of Sqrubs' island,
      onto it, across it on two jumps, and onto and over the home isle's sand.

Seb's: whether 0.35 s feels right by hand. Longer is a softer step off; shorter is
later.

## The map's logos are one size (23 December 2026)

- [x] A project on the minimap is its logo and nothing else, 1.6 rem for all eight. It
      was a disc as big as its island with the logo standing in it, so the four big
      islands wore a margin. A visited one has the gold ring on the logo's own edge.
      The home isles and the lagoon are still drawn to scale.

## The islands calm down (23 December 2026)

The first pass at the islands' wildlife was toy-coloured, busy and pleased with its
own jokes. This replaces most of it. They are one archipelago with the home isle now:
its palms, ferns and boulders in clumps, long grass, open ground between, linen,
driftwood and terracotta, and one quiet thing each.

- [x] **PolarSense**: kept the penguins, the igloo and the fishing hole. Ice floes with
      a seal on one, snow blowing along the ice, an aurora at dusk. The snowman is laid
      back in a lounger with his sunglasses on, one arm behind his head, and smokes: a
      drag every ten seconds or so, and he nods to something.
- [x] **Arts by Sandra**: bougainvillea and its petals, linen on a line, a heron.
- [x] **Sqrubs**: two rattan chairs and a table under thatch, frangipani, a shoal in the
      shallows, a bottle on the sand with something in it.
- [x] **Memojo**: a faded parasol, a palm leaning over the beach, a string of bulbs, a
      few flamingos and crabs, a board stood in the sand with SEB down it.
- [x] **Sudoku Solver**: tall pale grass pressed into a ring, five standing stones in it.
- [x] **Tablo**: thirteen paper lanterns by the rail, each lit by whoever grinds past it
      for as long as the rail is; the turbine; and seven sheep. Two that run into each
      other, or one that runs into the rail, stick there crackling for a second or so
      and are thrown apart (`stepStatic`). The blue one went: they are all electric now.
- [x] **Pianow**: a bamboo grove, chimes, a small still pool, a heron.
- [x] **RAG Lab**: a hammock between two palms with a rag doll in it, in a red, gold and
      green tam; a mop and bucket; a heron, a turtle.
- [x] At dusk the lanterns and bulbs come on, there are fireflies, and every so often a
      whale, a long way out.
- [x] Gone: rabbits, bookworm, toadstools, cows and saucer, bales, sunflowers, cat,
      parrots, books, planes, snails, butterflies, giant brushes, paint, bulb flowers.
- [x] `habitat.check.ts` runs the flock for three minutes: they do stick, to each other
      and to the rail, they land well apart, and none leaves its ground.

Seb's: how often the sheep go off, and the frame rate on real hardware.

## A dolphin in the air goes straight on (23 December 2026)

- [x] They were drawn beside him every frame, so one that was out of the water when he
      turned swung round in mid-air. It keeps the heading and speed it left with now
      (`stepLeaper` in `alive.ts`), and finds its place beside him again under water.

## A cabin on the home isle (23 December 2026)

- [x] A boarded cabin on posts at the back of the first beach, a little round from where
      he starts: thatch, a teal door ajar, shutters, a porch to the sea with a bench,
      his other board, a stack of wood. The windows are dark by day and lit at dusk.
- [x] Solid, and he walks up its steps onto the porch (`hut.check.ts`). The camera goes
      over the roof rather than through it (`hutOver`).
- [x] The plants on its plot were taken out after the planting and not planted round, so
      every other palm and fern is where it was and the opening shot is unchanged.
- [x] `pen.ts` is the drawing half of `Wildlife.tsx`, moved out to be shared.

## Every place has a sound (23 December 2026)

`src/ambience.ts`, off the same noise `Sound.tsx` already runs: palms rustling
over any planted shore and crickets there once the sun is down, wind finding its
way round the iceberg, the hammock's ropes at each end of its swing, Pianow's
bamboo chimes when a gust runs along them. The last two come from their side of
the frame. In the crag's stair the sea goes away, his steps are on stone, and
everything rings off an impulse made at start-up. Grass and the cabin's boards
have steps now too; only sand had. No files and no dependency.

The sound is still off until asked for, so it is offered once: four seconds after
the world is first shown, a pill says "Better with sound", for fourteen seconds
and never again (`pinchs.heard`). FR and NL of it are unreviewed.

Rendered offline, a place at a time, to see that each is there and none is loud;
nobody has listened to it. The mix is Seb's.

## Shadows, and lamps on the water (23 December 2026)

Nothing in this world threw a shadow. `src/cast.ts` paints them: once, before the
curtain, every triangle under a group marked `userData.casts` is laid flat away
from the sun into one 1024² map, a tile an island, and the ground's `toon()` takes
the sun off by it. No shadow pass and nothing drawn twice; it costs one texture
read a pixel of land. They are as long as the thing is tall, not the three and a
half times a sun sixteen degrees up would give. The map's second channel is the
lamps' pools, which only come up at dusk.

What moves gets a soft patch instead (`src/Glimmer.tsx`): the rider, longer afoot
than riding and gone as he goes up, and every animal on the ground. Loose props,
and the drawers that slide, have none. The same file lays each lamp on the water at
dusk, at the point a mirror would show it, drawn out toward the camera and broken
by the chop.

`LIGHTS` in `cast.ts` is the one list of what is lit; anything that pushes itself
there gets a pool and a streak.

## You can see the bottom (23 December 2026)

The shallows were two flat greens. `under()` in `Scenery.tsx` paints what is under
them: ripples in the sand, beds of coral off the beach, and the net of light the
waves throw on the bottom, moving. The water is still opaque. It is drawn on the
surface, read off the point on the bottom the eye would reach, so it slides under
the water as he goes by. Only where the water is shallow, within fifty metres, and
only looking down into it; everywhere else it is a branch not taken. Four reads of
the noise tile where it is.

The lagoons' outer edge was a drawn circle, and wanders now.

## A shower goes over (23 December 2026)

`src/weather.ts`: a little over a minute in, and every three to six after that, a
shower comes over the sea from some side and passes over where he was when it set
out. About thirteen seconds of rain, less if he rides at it, and it is dry nine
minutes in ten where he is. Behind it, by day, a rainbow, opposite the sun as one is.

`src/Rain.tsx` draws it: a grey cloud on legs of rain from a distance, streaks past
the camera from inside, eight hundred of them in one mesh the shader moves. The sea
darkens under it and is pocked with rings (`waterColour`), the sky greys, half the
sun goes (`SUNNY` in `hour.ts`), and `ambience.ts` has the hiss of it. It is all
colour and one uniform each: no light and no pass added. None of it under reduced
motion. In development `__rain(20)` is a shower twenty seconds in.

Found on the way: a cloud low in the sky came down to the horizon as a pink block
with straight sides, by day and at dusk. `clouds` stops above where its projection
does now.

## Something on the horizon (23 December 2026)

A sloop sails round the archipelago, seven minutes or so a turn, two hundred metres
off the middle where the home isle is in the way and a hundred and fifty elsewhere
(`src/passing.ts`; the check sails her round and holds her clear of every coast).
Four pelicans in a line cross low in front of him every minute or two, where there
is nothing but water the whole way. And there is a lighthouse on a rock in the
north-east, whose two beams come round at dusk and catch the eye as they pass.

All drawn with the pen (`src/Offing.tsx`), no model. The boat and the rock are solid
to every craft, which is the first thing at sea the pirate ship can run into that is
not a coast (`AT_SEA` in `Ship.tsx`). Neither is on the map: they are for whoever
goes to see.

## The grass gives way, and the fish scatter (23 December 2026)

Grass, reeds, ferns and the washing on its line lean away from him within a metre
and a quarter and stand up again behind him: `parted` in `pen.ts`, in the vertex
shader the wind is already in, off one uniform (`PRESS`) that `Life.tsx` writes and
takes away while he is in the air.

And at speed over open water a school of nine flying fish goes up off his bow every
five to eleven seconds, away to one side, on stiff wings, and back in with a ring
each (`stepSchool` in `alive.ts`). Like the dolphins they fly straight: nothing
turns in the air. Not for the saucer, which is not in the water to frighten them.

## Somewhere to sit (23 December 2026)

On foot, whoever stops beside a seat for most of a second sits down on it, his board
on the ground next to him, and any key gets him up. There are six: two logs at a new
fire on the beach in front of the cabin, the bench on its porch, the two chairs in
the shade by the Scrabble board, and the end of the hammock the rag doll is not in
(his book has moved over). While he sits the camera goes slowly round in front of
him, one way and then the other; with less motion asked for it stays where it was.

`src/seat.ts` is where they are and the sitting down; `settle` in `Ship.tsx` is the
pose, solved on top of whatever the idle clip has him doing, so he still breathes
and looks about: hips on the seat, feet found by the legs' own solve, hands on his
thighs. He stays ashore while he sits, whatever the chair stands on: one of the two
is lower down the beach than he gets his board out at.

The fire burns by day and shows by night, throws the largest pool of light in the
world, and crackles.

## There is a wave (23 December 2026)

*Replaced the same day by "The big wave", below: size, place and ride are all different now.*

Off the home isle's north side the water shoals over a reef, and every twenty-three
seconds a wave stands up on it, 3.8 m, seventy-odd wide, and breaks from its west end
to its east. `src/barrel.ts` is all of it: where the crest is, how far along it is
breaking, the face, the lip thrown off the top as anything thrown goes. `swell()`
adds the face to the sea, so the board rides it by the rules it already had, and the
boat and the crates ride it too. `Break.tsx` fills two meshes from the same functions
each frame while anybody is near.

It has hold of him on the front of it (`surf`): it carries him in with it, and if he
goes along the face it helps him keep the line, half way down and level with the
breaking. Forward and nothing else is seven and a half seconds in the barrel, which
is the wave at its easiest on purpose; pushed up, down or away, he goes. The camera
keeps clear of the water and stays under the lip with him. Out of it, a pill says how
long he was in there and his best (`pinchs.barrel`).

It is on the map as three lines of swell. The rollers of the agitated sea lie down
over it (`SHOALS`). None of it under reduced motion: `waveAt(0)` is flat water, which
is the time a still sea is asked for.

How it feels is Seb's to say. What moves it: `PEEL` against his 8.85 at cruise,
`SET`, `HIGH`, and the two pulls in `surf`. FR and NL of the pill are unreviewed.

## Two secrets on the crag (23 December 2026)

The stair inside it glows. Where daylight does not reach, threads of something blue
green run along the seams of the rock and specks of it hang overhead, breathing;
faint by day and bright at dusk. It is emission on the walls' own material
(`Stair.tsx`), so it has the world's bloom and costs no light.

And at the foot of the path that comes down round the outside from the balcony there
is a telescope. Whoever stops at it for a moment is looking through it: it goes round
the horizon from island to island, five seconds on each, with the name under it, and
any key looks up again (`src/spy.ts`). Seven of the eight are in sight from there;
the hill hides Tablo's. The palms that stood in front of them are gone from the crag.
An island it is on is as awake as if he were on it, and the outlines thin with the
zoom (`ZOOMED` in `toon.ts`), or they would be drawn for the distance and then
magnified. The name is in the page and not in the canvas.

Neither is mentioned anywhere on the site. That is the idea.

## A splash that is water, and a wind that is his (23 December 2026)

Seb's ear on the first mix. The dolphins' splash was the fireworks' burst, a hiss
cut off, too loud and as loud from anywhere. `src/splash.ts` makes one out of what a
splash is: a sheet of water that goes dull in a tenth of a second, the bubble that
closes behind whatever went in, and drops, each with a note going up. Three of each
are worked out when the sound is turned on. Coming out is half of going in, both
fall off with distance, and three dolphins no longer cut each other's short.
The flying fish use the one for coming out; the fireworks kept theirs, as `burst`.

The wind was altitude and nothing else, and what sounded like wind to somebody
standing still was the sea's own bed of noise and the palms. Now the wind is his
speed: next to nothing at rest, up by the power of a half more than his pace and
brighter with it, taking most of a second to follow. The sea, the palms and the
berg's wind all sit back while he is still. Measured on the whole mix, calm sea,
surfer: at rest on the water 0.035 before and 0.021 now, at cruise 0.043 and 0.039,
flat out 0.054 and 0.051. `WIND` and `SEA_STILL` in `Sound.tsx` are the two to turn.

## The big wave (23 December 2026)

Seb asked for the wave far bigger, further out, and a sequence of its own inside it.
It is 16 m now (`HIGH`), out west of the archipelago at `BREAK` with 53 m of open
water between it and any land, and it stands up every 36 s (`SET`), peaks in the middle and
breaks both ways. On the map it is a badge that waits at the edge when it is out of view.

**The ride.** Caught along the face, the surfer is on the wall of the pipe and
nowhere else (`Ride`, `stepRide`), going the way he was going when it took him. Left
and right are up and down the wall. Up costs speed and down gives it back; slower
than the pipe and the white water behind comes up on him, faster and he runs on to
the mouth. Twenty seconds of the visitor's own (`LASTS`), about six of the wave's:
`PACE` slows the one clock everything reads, so the sea, the birds and the rain slow with
it. Hands off, he makes it, only just. He falls if he goes over the top with the lip,
hangs about up there, or sits on the flat; then it is a tumble, white water over the
glass, and up behind the wave with the board to try the next one. The pill says how
long either way.

**Bigger from inside** is Seb's own trick: he is drawn at `SMALL` (0.62) in there, and
there is nothing else in the pipe to measure it by. The camera is behind him, the lens
opens from 62 to 85 degrees over the ride, and the shake grows with the time, the speed and
how near the white water is. Speed is streaks past the lens and a radial blur in
`Post`, clear in the middle where he is. A phone has no `Post`, so there its edges are
blurred by CSS; held upright, the camera is straighter behind him, or he is out of frame.

The map and the hints go while he is in it. Leaving for a project, or changing
craft, lets go of him and of the clock. The boat goes over the wave as a hill
and the saucer over the top; neither rides. None of it under reduced motion, where there is no wave at all.

What `barrel.check.ts` holds: the size, the distance, that both ways catch him at cruise,
that hands off gets out and up, down and hanging do not, and that pumping is faster than
sitting still.

**Seb's to judge, on hardware:** the frame rate in the pipe (only software rendering has
seen it), how much shake is too much, and how hard it is. The numbers: `PEEL`, `LASTS`, and
the drift at the end of `stepRide`. FR and NL of `wipeout` are unreviewed.

## Smooth among the islands (24 December 2026)

Seb, on a phone: since the last additions it stutters now and then, mostly among the
islands in the middle. Four things, a commit each, on every device unless it says so.
Measured in a software renderer: the counts are exact, the times are ratios.

- [x] **An island is outlined once** (`INKED` in `Ink.tsx`). The mark that says a mesh
      has its outline was in its `userData`, and `Wildlife.tsx` writes that as a prop, so
      each time the scene rendered again (a landmark opening or closing, the slalom's
      clock, `?debug`'s readout) every island got another, for good. From the middle of
      the islands a phone drew 363 thousand triangles, 926 after one lap of the eight and
      1,480 after two. Now 290, however many laps. `?debug` read since the shadows went in
      (23 December) is too high.
- [x] **The big wave is only worked out where it can be seen** (`Break.tsx`). It is up
      nearly half the time, and was filled in every frame from anywhere in the world,
      behind him or not: 7.4 ms of the main thread for 3.1 without it. Out of the frame
      it costs nothing now. In it, and more than 200 m off, a phone draws it with 40 ribs
      for 110 (`FAR_RIBS`): 7.0 ms to 4.2. Not through the telescope.
- [x] **A phone builds the landmarks' shaders behind the curtain**, as a computer does.
      They wore plain stand-ins until he was 40 units off, from before there was a
      curtain ("Fewer shaders", above), and each shader then stops an iPhone for a
      moment. 86 are built to open for 52, and 3 on a tour of every island for 32.
      `standIns`, `useBuilt` and `useClose` are gone. Seb's: whether the wait on the
      iPhone is noticeably longer.
- [x] **What is on an island out of the frame is not drawn** (`Wildlife.tsx`). Its
      animals, lamps and blown bits are culled by the island they are on (`mid`, `own`),
      and its palms, ferns and boulders are a draw an island and not one for all eight.
      A tenth to a third fewer triangles on a phone from most places among them.
- [x] **Instances are attributes on a computer too** (`straight.ts`), as they were on a
      phone, or the line above would have been 56 more shaders there. 98 built to open
      for 247, and 69 on the way to Memojo for 121.

Before and after are the same picture, frozen under reduced motion, from ten places on
both tiers, but for one thing, which it found:

- [x] **The animals wear their own outlines** (`Wildlife.tsx`). They were drawn at the
      world's origin, a black bird standing in the sea at 0, 0, and there was no line
      round the crabs, the flamingos or the penguins. The outline was given its animals'
      matrices when he first came near, and by then it had been drawn once, behind the
      curtain, and keeps to what it was drawn with. It has them from the start now.
      The buoys, the crates and the slalom's marks were always right.

Seb's: all of it on the iPhone, and WebGPU, which the test machine does not draw.

## The index is on the beach (24 December 2026)

Seb: `/work` looked simple and empty, by day most of all, and nothing like the front
page. It is on the front page's beach now. A dark panel in front of it looked out of
place, and so did a wave made of the same characters; the stage has no ground at all.

- [x] **The same sky, sea and clouds** (`.shore`), fixed behind the ledger, by `Sea` and
      `Grove`. One smaller palm, and no man in a lounger: he is the front page's.
- [x] **The sun is the scroll**: along the horizon and down, title to last project
      (`along` in `waves.ts`, `sun` in `Sea.tsx`).
- [x] **The pictures are cut out** (`tools/cut.py`, six `{slug}.cut.avif`, 252 kB, loaded
      instead of `base` and not as well as it). Four stand on the sand by `--foot`, four are
      in the air. The hologram has a pane of the sea behind it, the iceberg no water of its
      own (`open`), Sqrubs' score a label, Pianow's lanes a colour for the day.
- [x] **Case studies are as they were**: `.pinned` keeps "the deep" and the dark plates.
- [x] **The map gives way** in a small window: 7.5rem, then gone (under 72rem or 40rem tall).
- [x] **The footer is a card** there, as it lands on the sea and the sand, and **the mark in
      the top left stays** however far down the page is (`.brand`).
- [x] **No loader on `/work`.** With one, as the front page has, Back came back to the top
      and not to the card. The build prints the sea into the page and the browser leaves it.

Verified on a throwaway install, on origin's main, five world commits behind this one: build,
every check, both themes, a phone, reduced motion, no script, a card opened and Back.

**Seb's:** the frame rate, with the sea beside a live plate (only software rendering has
seen it; the clouds and the palm are the first thing to stop); Safari and Firefox; whether
the camera should float; and the jump from a cut-out to the dark plate when a card opens.
`public/og/*.jpg` still show the dark plates, and `tools/og.py` would now photograph these.

## The crag is roomier, and there is a garden at the top (24 December 2026)

- [x] The passage is 4.4 m across and 3.6 high (2.9 and 2.75), the strand's alcove
      wider with it (`strand.rad` 3.1), and the plan is averaged (`soften` in
      `stairs.ts`), because it had corners of half a metre's radius that a passage this
      wide folds through. `stairs.check.ts` holds it to turning in more than it is wide.
- [x] **A change to the crag's look**: the spire is stouter under the same 23 m
      summit (`spread` 0.36, `sharp` 1), or there is not the rock for it.
- [x] It comes out at 15.6 m (17.4) into a garden, not onto a balcony: `garden` in
      `isles.ts`, `src/garden.ts`, `src/Spring.tsx`. A spring that runs over the edge and
      is the waterfall; a bench to the open sea and the big wave; two lanterns, a tree;
      and eight flat stones, one an island, lit once it has been visited, that ring when
      they are stood on. The path down starts from its rim.
- [x] The camera comes in behind him up there (`roomBehind`), or he would step out of the
      stair and be looked for from over the summit.
- [x] The telescope is on the shoulder past the foot of the path, 12 m up, and has all
      eight islands in sight (it was seven).
- [x] The stair's steps were black: an open sheet, outlined by `Ink` from underneath.
      They are stone now, paler than the walls.
- [x] The two doors cut the ground over their floor and not under it, and the grid is put
      on the edges of the garden and the strand (`edges` in `Isle.tsx`).

## There is a night (24 December 2026)

- [x] A third hour. In the dark it is sunset for four minutes and then night falls, over
      45 s (`EVENING`, `FALLS` in `hour.ts`); the menu's "Time of day" picks one and it
      stays, remembered (`pinchs.night`). The switch in the top bar is still day and dark.
- [x] `tone(day, dusk, night)`: left out, the night is what is left of the dusk. Whatever
      is lit by itself has to give one. Still one uniform a colour.
- [x] The moon is out past the islands from where he starts, with its road on the water.
      The light changes from the sun's to the moon's while there is none (`CHANGE`).
- [x] A constellation over each island (`stars.ts`, `Night.tsx`), one draw call: bright
      and not joined up until it has been visited. Plankton in his wake, a ribbon on the
      water. Shadows on the land stay the sun's: they are painted once.

## Mist, a bell and a horn (24 December 2026)

- [x] A bank of it every five to seven minutes, for 80 s, never with the shower
      (`stepMist` in `weather.ts`). `scene.fogNode` (`mist` in `Scenery.tsx`), so it is in
      every shader that takes fog, always: a layer 11 m deep that the crag's garden is over
      the top of. What is additive has `fog: false`.
- [x] The lighthouse is lit in it at any hour and blows its horn. A bell buoy in the middle
      of the islands (`BELL` in `passing.ts`), rung by the sea.

## The islands play a tune (24 December 2026)

- [x] Eight bars in eight parts, one an island: silent until the first is visited, whole
      when they all have been (`music.ts` is the notes and its check, `band.ts` plays
      them). A part is louder on its own island; all of it is quiet round Pianow, whose keys
      are his to play. Under the one Sound switch.
- [x] A phone that can is made to buzz for landings, the rail, keys and knocks (`buzz.ts`):
      Android only, there is no such thing in Safari. Not under reduced motion.

Canvas chunk 459 kB gz of 600. Looked at in WebGL2 in software only. The odd black frame
there is that machine's: the code before this has it as often.

Seb's: the frame rate on a Mac and a phone, which has the mist in every shader now; the
tune, by ear; whether four minutes is the right evening; the FR and NL of `hour`,
`hourDay`, `hourSunset`, `hourNight`. Development: `__mist(t)`, as `__rain(t)`.

## One step, one sound (24 December 2026)

- [x] The steps were timed by distance, every 0.42 m on sand and 0.78 elsewhere, and a
      run is a metre a step: over six sounds a second for 2.6 steps. `rigOf` finds where in
      each gait each foot comes down (`strikes`), and `afoot` counts them as the phase
      passes (`SHIP.falls`), so a sound is a foot landing: sand, grass, boards and stone.
- [x] The prints are where that foot landed, and as far apart as his steps are.

## High definition (24 December 2026)

Seb: a mode with everything on, off by default, in the world's menu. It is "Detail" there
(`src/hd.ts`), remembered (`pinchs.hd`), and `?hd=1` and `?hd=0` whatever is remembered.
**Without it the world is the one it was, to the pixel**: eight views, day on a computer and
night on a phone, frozen, against the commit before.

- [x] **Choosing it loads the page again.** Every material is built once, and these are other
      materials. He is put back where he was, on foot or on the board. The sound goes off, as it
      does on every load.
- [x] **Displacement**: the crag's cliffs are carved up to 0.75 m deep by a relief baked in a
      worker (`carve.ts`), and never where the ground can be walked on, or he would stand on air.
      Boulders and palm trunks as well. The home isle has next to nothing too steep to walk,
      so it has outcrops instead, and both isles have stacks in the shallows. They are walls
      (`PROP_SETS`), to the boat too, and clear of the run-out, the slalom, the fire's view and
      the lagoon's mouth.
- [x] **Cut-outs** (`leaves.ts`, `flora.ts`): one sheet painted at load. The palms are
      `palm.py`'s by the same numbers, so every tree is where it was. New: broad leaves, banana,
      grass, and vines down the cliffs, off the garden's rim and up the trunks.
- [x] **Procedural**: rock, moss, sand, turf, bark, and grain in whatever the pen draws in a
      brown, by its colour (`grainOf` in `pen.ts`).
- [x] **Soft shadows** (`shade.ts`): 3072 square over 84 m, following what he looks at, as long
      as the painted ones and from their direction rather than the sun's sixteen degrees. The
      painted ones past it.
- [x] **Ambient occlusion**, toward violet and not black; **light in the air** walked through
      the shadow map (`shafts.ts`); **glow** off half the frame's width, and off the lamps, the
      fire and the windows, which only had a colour before (`gleam`).
- [x] **Reflection**: everything on the sea, in it, less the more of a roller there is.
      **Flow**: a map an isle of which way the water goes, which carries the foam; and the fall
      is ropes of water.
- [x] **Particles** (`Mists.tsx`): spray off the fall and the stacks, mist in the bay and the
      trees, a halo round every lamp. On WebGL2 as well: nothing is kept between frames.
- [x] Toadstools that glow from dusk.
- [x] `three` asks a material's colour for its shadow. Ours has the shadows in it, which is a
      map read while it is drawn: `shadows` in `shade.ts` keeps it out. And r3f turns the
      renderer's shadows off by its own `shadows` prop, whatever `gl` has set.

Canvas chunk 475 kB gz of 600 (459) without it, and 11 kB more with it, in two chunks of their own.
A phone that asks for it gets the computer's world.

The glow is guarded against a pixel that is not a number (`sound` in `PostFine.tsx`): one is
enough to turn the frame black, by way of the blur. That is probably the odd black frame noted
above, too. `Post.tsx` has no such guard and was left alone.

Looked at in WebGL2 in software; WebGPU compiled and ran without an error and could not be
looked at. **Seb's:** the frame rate, which only real hardware can say (`?debug&hd=1`): the
world is drawn three times a frame there, five and a half million triangles at the lagoon. The pixel ratio
goes down to 0.75 if it has to. If that is not enough, the levers in order are the reflection
(`resolutionScale` in `Scenery.tsx`), the shaft's `STEPS`, the shadow map's `SIZE`. And the
FR and NL of `detail`, `detailStandard`, `detailHigh`.

## RAG Lab is a field of lanterns (25 December 2026)

Seb wanted another idea for RAG Lab: the cabinet had to be explained. He tried this beside it
and chose it. **A change to the committed look**: the cabinet, its thirty drawers and its
staircase are gone from the world, with `rag.glb`, `tools/rag.py` and the floor with an
underneath. The plate on `/work` and the case study's stage are still a drawer (`rag.ts`).

- [x] **Its 379 documents are lanterns on the water** (`src/documents.ts`, written by
      `tools/lanterns.py`), each near what it is about, a colour a folder. The 14 the search may
      not see are not there. The places are worked out from the French lines the project wrote
      about every part of every document, so a Dutch file is beside the French one on the same
      thing. They are **not its own vectors**, which are not in the repository: 77% of each
      one's ten nearest by meaning are among its thirty nearest on the water.
- [x] **He is the question** (`src/field.ts`, pure, `field.check.ts`). The thirty nearest
      light, the ten nearest hold a thread to him. Stopped, they come round him and the nearest
      opens; its folder and name are in the page, as the slalom's time is (invariant 2). Ten come
      in 70% of the field. In 26% there is nothing near enough: "Je ne sais pas".
- [x] The big one on the island warms for an answer and goes red for none. The board parts them.
- [x] Under reduced motion they light and open and do not move.
- [x] What went with it: the logo on the maps, the constellation, the signature on the index
      (all 379, and the recall asked on hover) and the world's description are lanterns.
- [x] 620 kB less to download before the world opens.

**Seb's:** the feel of the gathering (`STILL`, `OPENS`, `RING` in `field.ts`), the notes by ear,
the frame rate, and the FR and NL of `worldDescription`.

## The gulls are birds, and high definition is the default on a large screen (26 December 2026)

Seb: the gulls were simple shapes, and they are one of the first things anybody sees. **A change
to the committed look**, with and without high definition.

- [x] **A herring gull** (`src/Gulls.tsx`, out of `Life.tsx`): built in code, no model to
      download. Chest and neck, a hooked bill with its red spot, a ringed eye, webbed feet, a
      fanned tail, a grey back with its feathers on it, black wingtips with white in them. One in
      seven is young and brown. Outlined, as the rest of the world is, which they were not.
- [x] **Two shapes and not one with its wings moved.** Standing it is chest up with the wings
      shut down its sides and the tips over the tail; flying it is level with its feet tucked in.
      The wing bends at the wrist and the hand comes after the arm.
- [x] **What they do** (`bird` in `alive.ts`): standing they look about, one or two sit, and on
      the water they float; up, they bank into the turn, and beat for a while and then glide. They
      used to turn round in one frame on the way up.
- [x] A phone's have fewer sides. Only the flocks within 90 m are drawn, and lined within 45.
- [x] **High definition by default** (`large` in `hd.ts`): a screen of 1280 or more with a mouse or
      a trackpad. What the menu was set to comes first, and is still remembered. Tablets and
      phones do not get it unless they ask.
- [x] Where it was not asked for and cannot hold 40 frames a second at the fewest pixels it
      draws, the next visit is without it (`tooMuch`). Nothing changes during the one he is on.

**Seb's:** the frame rate again, which matters more now it is what most computers open with.
