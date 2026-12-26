# CLAUDE.md

**pinchs.be** — portfolio for a software developer. Static React site, no
backend. The visitor controls a character in a 3D world; each project is a
landmark they walk up to. Trilingual EN / FR / NL.

Reference for the concept: https://messenger.abeto.co/

Full plan, phase gates and open questions: `docs/BUILD-PLAN.md`. Read it before
starting work.

## Commands

```
npm run dev        # react-router dev
npm run typecheck  # react-router typegen && tsc -b
npm run check      # the assert-based checks — all five of them
npm run build      # typecheck, prerender every route, copy the root 404.html
npm run preview    # serve build/client/
```

Build output is `build/client/` — one directory of static files, which is the
whole deploy. `dist/` is gone.

**Claude must never run `npm install`, `npm ci` or `npm run build` here.**
`node_modules` contains native bindings for the host (macOS arm64), and Claude's
shell is a Linux VM sharing the same folder. Installing from it empties every
platform binding directory and cannot delete them afterwards, which breaks the
build for everyone. Recovery is `rm -rf node_modules package-lock.json && npm
install`, run by Seb on macOS.

Claude verifies with `npx tsc -b` and `npm run check` — pure JS, safe from
either side. That script ran one check out of four for a while; it runs
nine now — `locales`, `camera`, `isles`, `stick`, `beach`, `stairs`, `falls`
and `plateau` — and all of them pass. **As of the fourth project there is no
`node_modules` in this folder at all**, so neither command runs here: both
went to the throwaway copy in the container on a real `npm install`, and
`npm run build` with them. The check script runs ten since the hologram:
`sudoku` is the tenth, `easel` the eleventh, `sqrubs` the twelfth, `berg` the thirteenth, `tablo` the fourteenth `pianow` the fifteenth, `rag` the sixteenth, `waves` the seventeenth and `body` the eighteenth, `alive` the
nineteenth and `habitat` the twentieth, and since then `garden`, `stars`, `music`, `buzz` and `carve` among others: the list is `check` in `package.json`. `react-router typegen` and `oxlint` are *not* safe:
both ship native bindings built for macOS arm64, so they fail outright from
Claude's Linux VM and `tsc` runs against whatever types typegen last wrote.
Anything that needs a real install, a real build, typegen or the linter, Claude
does on a throwaway copy in its own cloud container, never in this folder.
Bundling and deploying are Seb's.

## Stack

Vite 8 · React 19 + TypeScript · React Router 8, framework mode, `ssr: false`
with `prerender` · `three` (WebGPURenderer + TSL) · `@react-three/fiber` ·
`@react-three/drei`. Content as MDX (`@mdx-js/rollup` + `remark-frontmatter`),
locale in the route. Deploy: static build → rsync → nginx on Seb's own Ubuntu
box. No Node and no runtime on the server; `/var/www/pinchs.be` is exactly
`build/client/`. Root redirect and 404 live in `deploy/nginx.conf`, not in a
`_redirects` file.

The plan says "React Router 7"; v8 is what shipped. Same `react-router.config.ts`,
same `routes.ts`, same `root.tsx`, and v7 would have meant starting a new project
one major behind. Noted here rather than done quietly.

## Projects

| Slug | Landmark | Links |
|---|---|---|
| `polarsense` | An iceberg that floats and rocks under the rider: a frozen mountain of stepped ridges with the mine dug into it, and an ice shore with no grip — run out all round into a rink of nearly flat ice, widest in front of the adit | https://github.com/Shambels/polarSense |
| `arts-by-sandra` | An easel and canvas | https://artsbysandra.be/ |
| `sqrubs` | A Scrabble board | — |
| `memojo` | A ramp at the island's near edge, and a giant camera standing past its lip that flashes and prints — a blurred sighting, when it is the saucer | [Play](https://play.google.com/store/apps/details?id=eu.memojo.memojo) · [App Store](https://apps.apple.com/us/app/memojo/id6742910168) |
| `sudoku` | A hologram — digit rain that settles into the repository's own puzzle as you arrive, and a crop circle where the saucer went through | https://github.com/Shambels/sudoku |
| `tablo` | The single-line diagram closed into a loop and stood up as a rail: land on it and grind, steer at the three forks, round and round through the board until you jump — every appliance on the way switching on as you pass | https://tablo-app.be — the repo is private, the store listings pending |
| `pianow` | Two octaves of giant piano keys in a sunflower case: the key under the board goes down in the app's 50 ms and rings, coral while it sounds — across the front a C major scale, across the back every semitone | — the repo (`Shambels/pianow`) is private, not yet in the stores |
| `rag-lab` | Its 379 documents as paper lanterns on the water round the island, each near what it is about: ride among them and the thirty nearest light and ten hold a thread to you, stop and they come round and one opens, stop where there are none and it does not know | https://github.com/Shambels/rag_lab |

Where each one sits in the world — `pos`, `size`, `radius`, `waypoint`, `order`
— is English frontmatter, not a table anywhere in code.

## Invariants

Breaking one is allowed. Doing it without saying so is not.

1. **No backend, no database.** A feature needing a server gets proposed, not
   built.
2. **All prose lives in the DOM.** Never render case-study text into the canvas
   — unselectable, unsearchable, invisible to screen readers.
3. **The `<Canvas>` mounts once** in the root layout and never unmounts on
   navigation. Proximity pushes a URL; it does not remount a tree.
4. **The site works fully with WebGL unavailable and with JS off.** The world is
   an enhancement over a complete site.
5. **Every landmark is reachable without walking to it** — skip link first in tab
   order, full keyboard path, direct URL (`/{lang}/work/{slug}?world`; without
   the query it is the article, which is the canonical page).
6. **`prefers-reduced-motion` is honoured everywhere** — no idle motion, no
   camera sway, instant transitions.
7. **Content is data.** A new project is a new MDX file plus a model. Never new
   scene components. *Bent once, on purpose:* the isle is scenery, not a
   project — no year, no stack, no case study — so it is `ISLES` in
   `src/isles.ts` and a component of its own, rather than a fake MDX file
   sitting in `/work` beside three real ones. `docs/STATUS.md` has the argument.
   *Bent twice:* a project may also carry `{slug}.svg`, its signature on the
   flat index — a file beside the content, not code keyed on a slug, but one
   more thing a project can bring. `docs/STATUS.md`, "The index is a chart".
   *Bent thrice:* and a plate, `{slug}.base.avif` and `{slug}.light.avif`, for
   the index's stage; what draws into one is keyed on `landmark` like the
   world's `BUILD` (`OVERLAY` in `work.tsx`). "The index is a stage".
   Since the index went out on the beach it wants a `{slug}.cut.avif` too, the
   thing without the room it was rendered in (`tools/cut.py`), unless its
   layers are transparent already. Case studies keep `base`.
   *Bent four times:* and its logo, `{slug}.logo.svg`, a disc drawn for twenty
   pixels, which both maps draw instead of the slug's letters.
   *Bent five times:* what lives on an island is `habitat.ts`, a `case` keyed on
   `landmark`; a project without one gets a palm and some grass.
   Keep them mellow: dry colours, few things, one quiet set piece an island.
8. **All input goes through `useInput()`.** The one permitted early abstraction,
   and it paid: Phase 6's touch controls are a thumb stick written into the same
   `move` vector, and the flight controller, the spray and the sound did not
   change a line for them.

## Conventions

- Ponytail: fewest files, shortest working diff, platform and stdlib before
  dependencies. No abstraction before its third use — except invariant 8.
- New dependency needs a one-line justification and its gzipped cost.
- The camera is a follow camera that turns: 7.2 astern of the *heading* and 1.5
  up, swinging round the hull with a lagged, capped chase that is spent out of
  *distance travelled* rather than out of the clock — a change of direction on
  its own moves nothing, and the camera comes round as the craft gets somewhere
  in the new direction. `move` is read against where it points. The bearing changes and the two distances do
  not, so the pitch — and `--horizon`, `SKY_TOP` and the assert that ties them
  together — is the same at every heading. `src/camera.ts` is the arithmetic
  and `src/camera.check.ts` is what holds it. Since the beach spawn it also
  has a floor: never under `ground()` + `CAM_CLEAR`, and when the floor lifts
  it the aim goes *ahead* by the offset's own run over rise, so the pitch and
  the horizon hold at every lift too and the hull sits lower in the frame.
  The one time it leaves the hull is arriving at a big island (`VISTAS` in
  `world.ts`: a `radius` of 8 or more, and the isles): `stepPan` takes it out to
  `wide`, the whole island beside the panel, and home again — early if he has
  gone 9 units, and faster the faster he is going. Same bearing throughout, so
  `steer` means the same, and the follow camera goes on underneath (`chase`).
- No physics engine until the world needs slopes or stacking. The character
  hovers: XZ translation, sine bob, bank on turn, circle-vs-circle landmark
  collision — and, since the isle, a handful of height queries a frame under the
  saucer so it rides the ridge instead of flying through it. Still no engine: a
  lagged read of `ground()` over the hull's rim and a little way ahead of it,
  measured above the plateau the landmark islands sit on, quick to rise and slow
  to sink, plus a metre and a bit of clearance that only exists over land — so
  every frame the sea and the plateaus already had is unchanged. The boat is the same controller with its altitude pinned to the
  swell (`swell()` in `Scenery.tsx`, the CPU twin of the water's own waves) and
  a circle-vs-circle push out of each island's shoreline — still no engine. No ground following over flat terrain — only where the land stands higher than a plateau.
  Since "The saucer comes down to the islands" the saucer reads the project
  islands too: `plateau()` under its rim, hovering `LOW` (0.3 m) over it —
  lower than over the sea — a disc to `stepProps`, so walls stop it and
  props move, and a beam (`BEAM` in `plateau.ts`) that lifts tiles into the
  hull where they come apart. It parts the sea under its path (`PART` in
  `Scenery.tsx`, folded into `swell()` too), so the water under it is level.
  The surfer is the exception to that shoreline, and it is the only one: he
  crosses the isle's coast, picks the board up and walks, following the same
  `ground()` the saucer does with his soles on it instead of a metre above it —
  and jumps, on the sand and on the water alike, because he is the one craft
  here that is a body rather than a boat. His vertical is `src/beach.ts`, which
  is pure arithmetic so that `beach.check.ts` can walk him onto the real island
  in node; it is a *floor* and not a fade, and the difference between those two
  words is a man on the beach against a man inside it.
  Space again in the air — on a phone a tap, or a flick that picks it — is a
  second push and a trick (`src/trick.ts`): a spin
  if he is being steered sideways, otherwise a backflip, a kickflip and a spin
  in turn, and on foot the backflip. It turns the man and the board as drawn,
  never the craft, and its pace is what is left of the air, read every frame.
  Out of the air he starts getting off the board `TOUCHDOWN` (0.35 s) before he
  lands and not before (`arcing` in `Ship.tsx`), so an island can be jumped over at
  a board's speed; no island pans the camera until he is down on it.
  The project islands are not a wall for him either, since the props:
  he rides up their beaches on the board — `plateau()` in `world.ts` is the
  floor, the island mesh's own profile with the Scrabble plinth on top, and
  gravity over it is what the buoyancy spring is under the sea — and, since
  "He walks the project islands", he gets off there too: `ashore()` reads
  `stride()` in `world.ts`, which is the plateau's height except where the
  island is the board's — the berg's ice shore, Memojo's ramp and its run-up
  (`rampRun`), and within `BOARD_ONLY.rail` of Tablo's rail (`railDistance`).
  On foot his floor is `footing()`, every deck included; he steps up `STEP`
  (0.25) and jumps the rest, falls off a ledge over `LEDGE`, and the props
  and walls take him as they take the board. On the isles both are `ground()`
  exactly. `offshore` is the boat's now, and still takes its argument.
- Still no engine for what stands on those islands. `src/plateau.ts` is the
  tiles and the studio furniture as discs in their landmark's space, the
  board as a capsule, one impulse per contact with a friction share for spin,
  a fixed sliding deceleration, a step off the plinth, a float in the sea,
  and a tidy-up five seconds after everything stops. The mine is the convex
  hull of its own model between 2 cm and 1.2 m, and a wall. Pure arithmetic,
  no three, so `plateau.check.ts` rides a board at the real `mine.glb` in
  node. A prop is a mesh name: `<material>_<part>~<prop>`, and every mesh
  sharing a `~prop` is one rigid thing — the scripts write those names, and
  `Landmarks.tsx` reads them. Hits go through `HITS` in `world.ts` to three
  synthesised knocks in `Sound.tsx`. Memojo's ramp is the same idea in the
  vertical: `RAMPS` is a deck that climbs, `rampLift` is the slope times the
  speed up it, and the launch is the floor handing the board the vertical it
  was climbing at — no rule anywhere says "jump". It is analytic and confined
  to a ramp's deck on purpose, because the same number read as a frame
  difference turns every beach into a kicker. Its giant camera is a wall
  (`WALLED` names the meshes now, not just a height band — the tripod, or the
  hull would have swallowed the ramp) and a lens: `LENSES` and `inShot`, a
  cone that fires `FLASH` and a fourth knock when the rider is airborne in it.
- And no engine for the one island that moves. PolarSense's is an iceberg
  (`src/berg.ts`): its own profile (`BERG_PROFILE`, keyed on the shape
  `FLOATS` like `DECKS`), `LIFT` higher than a plateau, and a pose of three
  damped oscillators — heave and two slopes — that his weight leans, a
  landing kicks, riding up the shore at speed kicks, the mountain's wall and
  a boat's hull shove, and an idle swell rocks; none of it under reduced
  motion. `Afloat` in `Islands.tsx` rides the island and the mountain on the
  pose, and `bergLift` puts the same pose under the board in `plateau()`.
  The ring of ice from `ICE_IN` out is the **ice shore**, and on it the board
  has no grip: `glide` keeps the velocity, lets the slope (the shore's and
  the tilt's) pull it, and the input only turns the board — plus a faint
  skate below 1.1 u/s so the ice is never a trap. The
  shore is run out into a rink (`APRON`, `bergProfile`): nearly flat ice
  spliced in after the roll-off, 1.4 radii of it in front of the adit and 0.4 of
  that behind, the coast moved out with it and very nearly a circle off the
  mountain's centre (`BERG_COAST`, for the water's colour and the swell); the
  boat, the spray and the sound are told through `apronOut`. `berg.check.ts` holds it.
- The character stays procedural — *was*, for both hulls. There are two
  exceptions now and the rule is the weaker for it. The **boat** is
  `src/models/pirate_ship.glb` since the ship, a generated galleon fitted into
  the envelope `HULL` used to build — `docs/STATUS.md`, "The boat is a ship",
  argues it and also argues against itself, because unlike the rider's the case
  was not forced. Only the **saucer** is still drawn by code. The **surfer** is
  the older exception, rider and board both, and `tools/surfer.py` is where it says why:
  a hull is a solid of revolution with things bolted to it and code is good at
  those; a person is one skin over a skeleton, and a board a person stands on
  is drawn by the same hand as the person. Anything else that wants a model
  file still has to argue for one first. Since the third pass neither is
  sculpted here: `tools/surfer-tripo.glb` and `tools/surfboard-tripo.glb` are
  AI-generated sources, and the script is what rigs, poses, slims and exports
  them. The rider is still the only thing in the world with bones in it —
  seventeen, laid on the A-pose the generator delivered and then posed into
  the crouch, which is applied as the rest pose. On the board there is still
  no clip: `Ship.tsx` bends him from the flight controller's own numbers
  every frame, the upper body by FK and the legs by a two-bone solve against
  ankles that are fixed to the deck, and before `ride` has run every bone is at rest,
  which is the model exactly. **On foot, since the fourth pass, he plays
  motion capture**: seven clips in the file — idle, walk, jog, run, sprint,
  and the jump's flight and landing — retargeted from Mixamo by
  `tools/surfer.py` and blended by `afoot()` by the pace over the ground,
  the phase still advanced by distance so a planted foot does not slide; the
  board and the arm that holds it are solved on top. The leash, its cuff and the wake are still
  built in `Ship.tsx`, because they run between the two files.
- And no engine for the rail on Tablo's island (`src/tablo.ts`). It is a
  graph — seven nodes, ten edges, every corner filleted to `FILLET` and every
  fork and join a Y on its node's own line — and the grind is a position along
  it: `catchRail` when the board comes *down* through the rail's top within
  half a metre of it (never from below, never beside it), `stepGrind` along it
  at the rail's own speed through whichever edge `chooseOut` picks from the
  steering at a fork, Shift to `GRIND.boost` times cruise as on the water,
  and Space off it with the grind's vertical plus `pop`.
  In `Ship.tsx` the rail is simply the floor (`bed`) while he is on it, so
  every rule that already stands a board on a plateau stands it on the rail.
  Every edge leads back to the board, so whichever way he steers he goes
  round. Appliances light off `LIT`, when he last passed each one, through
  `litAt`. Its island is the first with its own profile (`PROFILES`), a
  wider flat top, because the circuit wants ten metres of level ground.
  `tablo.check.ts` holds the graph, the grind, the island and the file.
- And no engine for Pianow's keys (`src/pianow.ts`). They are a floor —
  `deckAt` reads `keyDeck`, each key's top less how far it is pressed, so a
  key going down lets the board down with it — and the key under the board
  is the one `stepKeys` holds down, at the app's own 50 ms down and 110 ms
  back up. Arriving on a key is what strikes it (`HITS`, kind `key`, with
  the key's index in `note`), harder off a jump; one strike per arrival
  however long he stays. The saucer presses what it hovers over. The shader
  moves twenty-five keys with two materials: which key a vertex is is where
  it is across the keyboard, read off `positionLocal.x` into a `uniformArray`.
  The sound is `piano()` in `Sound.tsx`, one string per key built with the
  rest and damped when the key comes up. `pianow.check.ts` holds it.
- And no engine for RAG Lab's lanterns (`src/field.ts`). Each has a place it belongs
  (`documents.ts`) and is let go toward it: the board pushes the ones by it aside, and
  the ten that are kept are drawn to a ring round whoever has stopped. What is near is
  asked of where they belong and never of where they have drifted to. `field.check.ts`
  asks it about the recall, and about nothing.
- No i18n library. Typed string objects per locale in `src/i18n/`.
- Canvas and models load via dynamic `import()`, never in the first-route chunk.
- TypeScript strict, no `any`. A narrow cast at a library boundary is fine — see
  `extend(THREE as never)` in `src/App.tsx`.
- No test framework. Non-trivial logic leaves one assert-based check behind.
- Models live in `src/models/`. Where one is generated by a script in `tools/`,
  that script is the source: `python3 tools/<name>.py` rebuilds it (`pip install
  "bpy==4.5.13"`, Python 3.11). A model that comes from somewhere else — sculpted
  by hand, or generated elsewhere and retopologised in — is fine, and does not
  have to argue for a script first; keep its `.blend` in `tools/` beside the
  scripted ones so the next pass has something to open, and say at the top of it
  where the geometry came from. The one thing that does not bend: whatever makes
  it, the result still has to meet the contract `Ship.tsx` and the landmark
  pipeline assert on — the rider's seventeen bone names, no scale on a bone,
  his seven named clips with a track on every bone, a basecolour texture on
  him and on his board.
  `tools/palm.py` is the one script that is not a landmark: it exports a library
  of parts `Isle.tsx` instances, and it argues its own case at the top of the
  file the way `surfer.py` does.
  Geometry only: materials stay in TSL, and a mesh's name prefix picks which one
  it gets — `ice_`, the iceberg's mountain, decides snow from ice by the normal;
  `wire_` and `lamp_` are Tablo's rail and whatever lights on it — or, where a mesh wants its own, `byName` in `Landmarks.tsx`, keyed
  on the whole name. Memojo is the one landmark that is a *set* of those rather
  than a handful of exceptions: `makeMemojo(hi)` gives all ten of its meshes a
  material of their own — leatherette, chrome, brass, coated glass, felt, oxide
  steel, birch ply, varnished ash — drawn off each mesh's `positionLocal` in the
  frame `tools/memojo.py` wrote the machine in, rebuilt from `LENSES.ramp`. The
  .glb did not change and no key was added. Two things to know before shading
  anything else here: there is **no environment map** (one directional, one
  ambient), so `metalness` over about 0.3 renders black; and the sun is behind
  every landmark, so the face the visitor sees is lit by the cool fill alone and
  a "black" is about `#58504a`. Memojo also takes a weaker proximity tint —
  `shade()`'s strength argument, `MEMOJO_HI` 0.14 against the usual 0.72 —
  because at 0.72 a colour is cyan by the time anyone is close enough to see it.
  `docs/STATUS.md`, "Memojo's island is made of something". The surfer's two files are the exception and the only one — a face,
  a suit and a board graphic are not materials a prefix can name, so each
  carries a basecolour texture (2048² on him, an indexed PNG `tools/surfer.py`
  paints by where on the man a texel is; 1024² on the board; no lighting painted in) and its own UVs, and both are lit like the world —
  `MeshStandardNodeMaterial` with the texture under the same sun — with an
  inverted-hull ink outline round each, which is the one thing that kept the
  shadow side legible on every rider. The second rider's toon shading, rim
  and glint went with COLOR_0; the third shipped unlit for a pass and Seb's
  eye put the sun back on him.
  For anything with a script behind it, `--render out.png` writes the preview
  views and `--render out.png --flex` writes them in a stress pose, which is the
  only way to see whether a rig's weights hold — a model that arrives without a
  script still needs that second picture taken some other way before it ships.
  The two shipped files are meshopt-compressed by `gltfpack`, pinned and run
  through `npx` at the end of `tools/surfer.py` (`--no-pack` skips it; the
  file is then the same model, four times heavier). The decoder is already in
  `useGLTF` (`src/gltf.ts`).
- High definition is a branch on `HD` and never a change to what is there without it. A
  material of the world's that ends in `toon()` has its shadows there already; a new one that is
  a light goes through `gleam()`; and one that is cut out says so in its `maskNode`, or its
  shadow is a card's.
- A screenshot Claude renders to *look* at the work is not an asset. It goes to
  the session's own scratchpad, not into this repo; a frame earns a file in
  `Claude outputs/` only when `docs/STATUS.md` cites it by name as the evidence
  for something. Nothing in `src/` has ever imported one, and nothing should.
- Shaders derive from what a project does. Generic noise does not ship.

## Budgets

| Metric | Limit |
|---|---|
| First-route JS | ≤ 200 kB gz, excluding canvas chunk |
| Canvas chunk | ≤ 600 kB gz |
| Per landmark model | ≤ 300 kB compressed, ≤ 25k triangles |
| The rider, `surfer.glb` | ~38k triangles, ~600 kB compressed — **a guideline, not a limit.** Its own row since the second pass, and loosened by Seb for the same reason it was raised: it is the one model that is looked at rather than walked past, so it is judged by how it reads at the size it is drawn and not by the number. Going over is a decision to write down, not a gate to fail. Meshopt is the lever if it has to come down. **Over since the third pass, on purpose:** 91k triangles and 964 kB (809 kB gz), all of the generator's mesh kept at Seb's choice of fidelity over size, and meshopt already pulled — `docs/STATUS.md`, "The rider, third pass". **1.09 MB (914 kB gz) since the fourth**, with seven motion-capture clips in it — "The rider, fourth pass". **1.10 MB since the anime repaint**: the generator's JPEG swapped for a 14-colour PNG (`tools/flatten.py`). **925 kB since the fifth**, with a 23-colour one painted by the script — "The rider, fifth pass" |
| The board, `surfboard.glb` | 10k triangles, ~100 kB since the anime repaint — decimated from the generator's 95k; nobody looks at it for long |
| The ship, `pirate_ship.glb` | 117k triangles, 1.05 MB since the anime repaint (1.15 MB before). **Over what a landmark may have, on purpose**, and the largest single thing in the world. Every triangle the generator sent, kept at Seb's choice; the 20 MB that left were two texture maps nothing here samples. `docs/STATUS.md`, "The boat is a ship" |
| Whole world, compressed | ≤ 3 MB, loaded progressively — 2.56 MB of it spent (Tablo's rail +105 kB gz, Pianow's keys +13 kB gz) |
| LCP (4G) | < 2.0s |
| Lighthouse, flat site | 100 / 100 / 100 / 100 |
| Frame rate | 60fps on a 2022 mid-tier laptop, or cut the effect |

## Layout

```
src/root.tsx            the HTML document — <html lang>, stylesheet, Scripts
src/routes.ts           the route table
src/Head.tsx            a page's title, description and share card
src/JsonLd.tsx          and what it is, in schema.org's words: the person and the
                        site on the front page, the project on its own
src/routes/locale.tsx   :lang layout — validates the locale, chrome, hreflang
src/Menu.tsx            the top chrome — a <details> in the top right of the
                        `.topbar` row: home, work, the three languages, and the
                        world's settings: which craft you steer, how rough
                        its sea is, the time of day, its detail, and its sound. Two other things stand in that
                        row, both rendered by `locale.tsx`: the switch between
                        night and day, and the cross that closes a case study
                        the world opened (its arrow is in the other corner)
src/routes/home.tsx     /{lang} — the front page: the mark, the name, one line,
                        four links, on a beach made of
                        characters; and the flight "3D world" makes through it
                        into the world (`--fly`, `--rise`, `.passage`)
src/theme.ts            night and day: `data-theme` on <html>, written in the head
                        before the first paint — the system's until the visitor
                        chooses, then theirs. Dark with no script. The world is
                        in it: dark is its sunset. By day a case study's
                        stage is a panel of deep water ("the deep" in `index.css`)
                        Switching moves the hour: `--day` goes 0 to 1 in CSS, by
                        way of dawn, and the sky, the page and the sea read it
src/hd.ts               high definition: whether it is on (on a large screen it is, until
                        the menu says not or it turned out too slow), and choosing it, which
                        loads the page again. `HD` in `device.ts` is what everything else reads
src/Fine.tsx            and what is only in it, with a list at its top of which file does
                        what: `carve.ts` (the baked reliefs and flow maps, pure, with
                        `carve.check.ts` beside it), `relief.ts`, `ground.ts`, `flora.ts`,
                        `leaves.ts`, `undergrowth.ts` and `Thicket.tsx`, `shade.ts`,
                        `shafts.ts`, `Mists.tsx`, `PostFine.tsx`
src/hour.ts             the same in the world: golden hour by day, the last of the
                        sunset in the dark, and night after four minutes of that or
                        when the menu says so. Where the sun and the moon are, and
                        `tone(day, dusk, night)`, which is what a colour that has to
                        follow them is asked for with
src/sheet.ts            the characters the beach is drawn with: a sheet of them
                        for night, dawn and day, mixed by the hour — shared by
                        the sea and what stands round it
src/Grove.tsx           what stands round it: palms, cloud, birds, the man in the
                        lounger and his board. Shapes drawn one pixel to a cell
                        and read back as characters, on the sea's own cells
src/Sea.tsx             that sea, moving (by day, filled in behind its characters): a 2D canvas at twenty frames a second,
                        one frame under reduced motion, and the `<pre>` the
                        build printed where there is no script
src/waves.ts            and what it draws: a height field in perspective, as
                        plain ASCII — the swell, the break, the spray, the run
                        up the sand. A frame is a function of its time, with
                        `waves.check.ts` beside it (not `sea.ts`: macOS cannot
                        tell it from `Sea.tsx`)
src/routes/world.tsx    /{lang}/world — the world's address, and its flat fallback
src/routes/work.tsx     /{lang}/work — the flat index, never has a world behind it:
                        a stage down the left third (a strip on a phone) that
                        swipes between the title's slide and each project's
                        plate, a ledger of cards one to a screen, and the chart
                        of the islands small in the bottom-right corner. All of
                        it on the front page's beach (`.shore`): the stage has no
                        ground, each plate is a cut-out in the scene, and the sun
                        goes along and down with the ledger
src/Hologram.tsx        the sudoku's plate, live: rain, flicker, a cursor that
                        scrambles cells, and `trace()` replayed on hover — a 2D
                        canvas, not the world's
src/Iceberg.tsx         PolarSense's plate, live: the iceberg in water the
                        cursor stirs and that rocks it — raw WebGL, one shader,
                        no three
src/Studio.tsx          Arts by Sandra's plate, live: a palette that loads the
                        brush on a click and a canvas the visitor paints with
                        the button held, each stroke
                        modelled by a hidden painting — raw WebGL
src/Instant.tsx         Memojo's plate, live: the instant camera that fires
                        when its lens is pointed at, and prints that develop,
                        drop and sort themselves into albums — a 2D canvas
src/field.ts            RAG Lab's island: its documents
                        as lanterns and the search as where he is — pure, with
                        `field.check.ts` beside it; `Lanterns.tsx` draws it, and
                        `documents.ts` is written by `tools/lanterns.py`
src/Drawer.tsx          RAG Lab's plate, live: a drawer searched for whichever of
                        four questions is pointed at — thirty folders up, ten
                        kept, the page out with its line highlighted, or "Je ne
                        sais pas". A 2D canvas over three Cycles renders
src/Keys.tsx            Pianow's plate, live: an octave from the player's seat
                        and the Ode to Joy coming down the roll behind it, each
                        note waiting at its key until the visitor plays it —
                        click, tap or type. A 2D canvas over two Cycles renders
                        (keys up, keys down); the one plate that makes a sound
src/Switchboard.tsx     Tablo's plate, live: hover a device on the board and the
                        sheet under it lights what it feeds — the single-line
                        diagram over the position plan — click and it switches.
                        A 2D canvas over a Blender render; `Still` is the same
                        sheet in SVG, and what the stage draws on
src/tablo.ts            Tablo: the island's rail and the grind on it, the
                        appliances it lights, `layout()` for the model; and the
                        sheet's house, its drawing (`sheet()`) and where
                        everything is in the plate (`PLATE`) — pure, with
                        `tablo.check.ts` beside it
src/Tiles.tsx           Sqrubs' plate, live: hover the rack and it plays the
                        best move on the board, then the runners-up — a 2D
                        canvas that draws every tile
src/sqrubs.ts           the position, the four moves and their scores, and
                        where the grid and the rack are in that plate — pure,
                        with `sqrubs.check.ts` beside it
src/easel.ts            where the canvas, the blobs and the rag are in that
                        plate, and the map onto the canvas — pure, with
                        `easel.check.ts` beside it
src/routes/case-study.tsx  /{lang}/work/{slug} — a card with the world, the prose
                        without, and one `view-transition-name` on <main> that
                        grows the first into the second
                        — and, beside the prose, the project's stage
                        (`STAGE`, keyed on `landmark`) played by the reading
                        scroll off one view timeline per heading; no script
src/Sounding.tsx        PolarSense's stage: a line to the footer at the berg's
                        foot, and the column names coming back up
src/Darkroom.tsx        Memojo's stage: the roll landing on the table, searched,
                        sorted, dealt into a diary, one album sent phone to phone
src/Atelier.tsx         Arts by Sandra's stage: three strokes of paint from three
                        corners — three businesses, three languages — running
                        into one, the form, and the painting showing through
                        wherever paint has been. CSS only, one SVG over the canvas
src/Rack.tsx            Sqrubs' stage: the review — TRAINS, the anchors and the
                        two passes to 1,755, the rack's permutations, a position
                        entered tap by tap in French values, RETAINS. Draws with
                        `Tiles.tsx`'s own `drawTile` and `drawReadout`
src/rag.ts              RAG Lab's drawer, on its plate: the folders, the cards, the camera —
                        pure, with `rag.check.ts` beside it
src/Recall.tsx          RAG Lab's stage: the recall question, wrong at step 4 and
                        right at step 40, on the index's drawer. CSS only
src/pianow.ts           Pianow: the keys, the floor they make, the press and
                        what it strikes, and `layout()` for the model — pure,
                        with `pianow.check.ts` beside it
src/Survey.tsx          Tablo's stage: the plan, the board read, the single-line
                        diagram drawn off the same points, the checker's ring
                        on the bathroom going green, the title block. CSS only
src/Score.tsx           Pianow's stage: a printed page of the same song,
                        photographed, found, straightened, read head by head
                        and dropped into the roll's lanes — ending on the plate.
                        CSS only
src/Backtrack.tsx       the Sudoku Solver's stage: the scroll is the search —
                        `trace()` scrubbed, the 2019 search that never stopped
                        (`enumerate()`), a photo read, a photo refused. The one
                        stage with a script: it scrubs 8,950 moves
src/routes/not-found.tsx   /{lang}/404 — copied to build/client/404.html
src/content.ts          every MDX file, keyed by slug and locale: the frontmatter
                        in one chunk, the prose a chunk a file (`loadProse`)
src/i18n/               locales.ts (routing + isWorldPath) + index.ts (strings) + a check
src/WorldGate.tsx       mounts the canvas once, decides where it shows, owns the
                        HUD and the sound state the menu toggles
src/MiniMap.tsx         the world's index since the panel went away — a top view
                        in the corner, a logo per project or its letter, the
                        ship's arrow
src/Scene.tsx           the <Canvas> and everything in it
src/cast.ts             the shadows on the land and the lamps' pools: painted once
                        into a map, before the curtain goes up
src/weather.ts          the shower that goes over now and then: when, where, how hard,
                        and the rainbow; and the mist — pure, with `weather.check.ts` beside it
src/stars.ts            the constellations, one an island, and each island's colour —
                        pure, with `stars.check.ts` beside it
src/Night.tsx           and hung over them, and the light in his wake
src/garden.ts           the garden at the top of the crag's stair: what is in it and
                        where — pure, with `garden.check.ts` beside it
src/Spring.tsx          and it drawn (not `Garden.tsx`: macOS)
src/music.ts            the tune the islands make, a part each once visited — pure,
                        with `music.check.ts` beside it — and `band.ts`, which plays it
src/buzz.ts             what of it a phone feels — pure, `buzz.check.ts` beside it
src/Rain.tsx            and drawn: the cloud on its legs, the drops, the bow
src/stairs.ts           the crag's passage and stair, as a rail — pure, with its check;
                        `Stair.tsx` draws it and `falls.ts` hides its door
src/spy.ts              the telescope on the crag: where, what is in sight, and going from
                        one to the next — pure, with `spy.check.ts` beside it
src/barrel.ts           the big wave: sixteen metres of it, how it peels both ways, the
                        section of the pipe, the ride inside it, and `PACE`, how fast
                        the world's clock runs — pure, `barrel.check.ts` beside it
src/Break.tsx           and drawn, off the same functions, on the CPU; `Slow`, which
                        holds the clock to `PACE`; and the streaks going past him
src/rush.ts             how fast it looks from in there: the uniforms the wave, the
                        streaks and `Post`'s blur all read
src/passing.ts          what goes by a long way off: the boat under sail, the
                        pelicans, and the bell buoy — pure, with `passing.check.ts` beside it
src/Offing.tsx          and drawn, with the lighthouse on its rock
src/Glimmer.tsx         the shade under what moves, and the lamps on the water
src/Scenery.tsx         sky, sun, ocean, clouds — all TSL, no assets
src/Post.tsx            the render pipeline — FXAA, and bloom off emissive only;
                        `Direct`, the frame without it
src/Particles.tsx       the spray under the ship — GPU compute, WebGPU only
src/splash.ts           a dolphin going through the water, as samples: the sheet, the
                        hole closing, the drops — pure, `splash.check.ts` beside it
src/ambience.ts         what each place sounds like under that: palms, crickets at
                        dusk, the berg's wind, ropes, chimes, the stair's echo
src/Sound.tsx           the ambient layer — Web Audio, synthesised, off by default
src/Islands.tsx         the ground under each landmark — lathed from
                        `plateau.ts`'s profile, no assets — and the iceberg's
                        from `berg.ts`'s, and `Afloat`, which rides it and the
                        mountain on the berg's pose
src/berg.ts             PolarSense's iceberg: its profile, the ice shore, the
                        pose and what moves it, and the glide — pure, with
                        `berg.check.ts` beside it
src/plateau.ts          the project islands as ridden: the ground's profile,
                        the loose props on it, the mine's wall, the two plinth
                        decks, Memojo's ramp, the lens that watches it and the
                        print that comes out of it — and `GROUND`, which moved
                        here from `world.ts` (which re-exports it) so that a
                        landmark-local height and a world one can be told apart
                        in a file node can load — pure arithmetic, no three
src/plateau.check.ts    that, with a board ridden at the real mine, over a
                        row of tiles, and up the real ramp and off it, with the
                        shutter going at him in the air and at nobody on the
                        deck — and
                        the sudoku's file held to `HOLO`, with nothing loose on it
src/sudoku.ts           the Sudoku Solver's puzzle — the repository's board,
                        its `possibleEntries` ported once more, the solver
                        with its three defects fixed and its search recorded
                        (`trace()`, what the index's hologram replays), the bytes the hologram
                        samples, the panel's place (`PANEL`) and what a hull
                        through it does to the picture — pure arithmetic, no three
src/sudoku.check.ts     31 clues, 50 open, one solution, every flicker slot
                        drawn from its own cell's candidates, and the hole a
                        hull leaves through the panel — where, and how it closes
src/beach.ts            coming ashore: the ramp between riding and walking, the
                        sand under his feet and the altitude floor over it —
                        pure arithmetic, no three, so the check runs in node
src/trick.ts            the second jump: which trick, how long he has for it and
                        how far round he is — pure, `trick.check.ts` beside it
src/beach.check.ts      that, ridden onto the real isle on eight bearings
src/isles.ts            the isle: an island that is a place and not a project,
                        the height function that is its shape, and `spawn()` —
                        where the world begins, on its beach — pure arithmetic,
                        no content import, so the check runs in node
src/Isle.tsx            that height function as a mesh, its colours, and where
                        its thirty-eight palms stand (plural filename: macOS
                        cannot tell `isles.ts` from `Isle.tsx` without the s)
src/alive.ts            what else moves: gulls, dolphins, buoys and crates,
                        footprints, fireworks, and the slalom (`COURSE` in
                        `world.ts`) — pure, `alive.check.ts` beside it
                        (not `life.ts`: macOS cannot tell it from `Life.tsx`)
src/Gulls.tsx           the gulls drawn: one herring gull built in code and bent in the
                        shader, between standing and flying
src/Life.tsx            and the rest of it drawn, instanced where there are many.
                        The minimap's passport (`pinchs.visited`) sets the
                        fireworks off through `PARTY` in `world.ts`; the Memojo
                        print is saved through a `pinchs:print` window event
src/habitat.ts          what grows, stands and lives on the project islands, keyed on
                        `landmark` and laid out clear of what is ridden — pure,
                        `habitat.check.ts` beside it
src/Wildlife.tsx        and all of it drawn: the home isle's own palms, ferns and
                        boulders (`foliage` in `Isle.tsx`), the rest from cones,
                        balls and boxes. The lamps, the aurora and the whale are
                        here, and wait for dusk
src/pen.ts              how everything with no model is drawn: cones, balls and boxes
                        with a colour a face, the beach's palette, one set of
                        materials, and an outline that stays a line far off
src/seat.ts             where there is to sit, and sitting down and getting up — pure,
                        with `seat.check.ts` beside it. `Ship.tsx` bends him to it
src/hut.ts              the cabin on the home isle: where, its floor and steps
                        (`hutDeck`, in `plateau()`), its walls — pure, with
                        `hut.check.ts` beside it
src/Cabin.tsx           and it drawn
src/Shutter.tsx         what the giant camera does when it goes off: the
                        burst, the frame it takes — a second camera at the
                        lens, one render into a target — and the print that
                        feeds out of the slot under the body. That target shares
                        no programs with `Post`'s MRT pass, so the pass is
                        compiled on approach (`compileAsync`, `WARM_AT`) and
                        never on the shutter frame
src/Landmarks.tsx       the mine, the easel, the board, the ramp and its
                        camera, the sudoku's hologram, Tablo's rail — blockout in primitives
                        + TSL, and the detailed model where one exists (`MODEL`);
                        reads `~prop` off mesh names into `PROP_SETS`, and the
                        mine's wall off its vertices. The hologram is the one
                        material here that draws digits: rain that settles
                        into `src/sudoku.ts`'s board, keyed by the `holo_` prefix
src/models/             the .glb files — geometry only, no materials, no UVs,
                        except the surfer's two and the ship, which carry a
                        basecolour texture each and nothing else
tools/landmark.py       what every landmark script needs — axes, members, export
tools/mine.py           builds tools/mine.blend and src/models/mine.glb, headless:
                        the frozen mountain — seven ridges in the logo's order
                        of height — with the adit cut into it
tools/easel.py          the same, for the easel
tools/board.py          the same, for the board
tools/moves.py          every legal move on Sqrubs' plate against ENABLE,
                        ranked — where `sqrubs.ts`'s ranks and 1,755 come
                        from
tools/memojo.py         the same, for the ramp, the giant camera and the
                        mouth its prints come out of
tools/sudoku.py         the same, for the sudoku's projector: the plinth, a
                        puck, and the quad the hologram is drawn on — the one
                        landmark that is mostly not geometry
tools/tablo.py          the same, for Tablo's rail: the conductor on its posts,
                        the board on its gantry and the ten appliances — built
                        from `layout()` in `src/tablo.ts`, which it runs in node
tools/pianow.py         the same, for Pianow's keys and their case — built
                        from `layout()` in `src/pianow.ts`, run in node
tools/lanterns.py       not a landmark and not Blender — where RAG Lab's documents float, from
                        the project's own repository, and its signature (scikit-learn)
tools/rag_plate.py      not a landmark — RAG Lab's /work plate in Cycles: the
                        cabinet, the drawer's front and a folder, three layers
tools/pianow_plate.py   not a landmark — Pianow's /work plate in Cycles, keys
                        up and keys down, from `plateLayout()` in
                        `src/pianow.ts`, with its camera asserted against
                        `project()`
tools/tablo_plate.py    not a landmark — Tablo's /work plate, rendered in Cycles
                        rather than generated: the board on a wall and a blank
                        sheet, twice (levers up, levers down), and `PLATE`'s
                        numbers printed
tools/surfer.py         the rider and his surfboard — rigs, poses, slims and
                        exports the two generated sources beside it,
                        tools/surfer-tripo.glb and tools/surfboard-tripo.glb;
                        paints the drawing they came from,
                        tools/surfer-reference.jpg, back onto his front; and
                        retargets the clips in tools/mixamo/ onto his rig
tools/pirate_ship.py    not a landmark either — the boat: strips the two maps
                        this site never samples off the generated source beside
                        it, resizes the third and packs it
tools/logo.py           not a landmark and not Blender — the site's mark:
                        tools/logo-source.jpg, keyed off its ground, out to
                        src/assets/logo/ at the widths `.brand` draws (Pillow)
tools/plate.py          not a landmark and not Blender — the /work stage's plates:
                        tools/art/{slug}-source.png, generated on OpenArt, cut
                        into its hardware and its light — or, for the easel,
                        kept whole, with the painting cropped and its
                        underdrawing drawn from it, and for Memojo the prints'
                        photographs cut into an atlas (Pillow, numpy, scipy)
tools/cut.py            not a landmark and not Blender — the same plates' objects
                        cut out of the dark, {slug}.cut.avif, for /work: outlines
                        by hand, two of them refined on the picture (opencv)
tools/og.py             not a landmark and not Blender — the pictures a shared
                        link shows, public/og/{slug}.jpg: screenshots of this
                        site's own plates (playwright). A new project needs one,
                        and the build stops without it
tools/poses.py          not a landmark and not Blender — the rider's poses, from the
                        running world (playwright, against `npm run dev`): rerun it
                        when the rig, the clips or the riding pose change
tools/palm.py           not a landmark — a library: three palms, a fern and a
                        boulder, instanced across the isle by `Isle.tsx`
src/Debug.tsx           (and `__cam`, `__grab` in development) ?debug — radii, blockout boxes, waypoints, prop discs
                        and the mine's wall
src/Profiler.tsx        ?debug's numbers — frame times, GPU time, draw calls,
                        triangles — written to `stats.ts` for the HUD
src/stats.ts            the bridge: no imports, so the first route can read it
src/noise.ts            `fractal()` — every noise field goes through it, never
                        `mx_fractal_noise_float` directly; reads a baked tile
src/noiseBake.ts        that tile: improved Perlin, periodic, baked to bytes —
                        run by `noise.worker.ts`
src/Resolution.tsx      the pixel ratio, stepping down when the frame rate falls, and
                        kept where it was put
src/texture.ts          a model's texture as bytes where the browser hands over an
                        `<img>`, which Safari's WebGPU drops in silence
src/gltf.ts             `useGLTF`: three's own loader with meshopt, instead of drei's
src/Warm.tsx            `Opening` — the world is made whole, unseen, and then
                        shown
src/Curtain.tsx         what is looked at meanwhile: moved by the compositor
                        alone, so it does not stop while the world is built
src/straight.ts         a phone's frame, straight to the canvas: the tone mapping and
                        the sRGB at the end of every material, so three keeps no
                        buffer of its own
src/toon.ts             the world's light: cel bands — `toon()`, `band()` — and
                        `CelLightingModel`, which every standard material uses
src/Ink.tsx             the outlines — every lit mesh under it, inked
tools/phone_models.py   the rider and the boat for a phone, a fifth of the triangles
                        each: run after flatten.py
tools/flatten.py        the repaint — a glb's texture reduced to a dozen flat
                        colours and written back in, or for the rider the one
                        surfer.py painted (tools/art/surfer-paint.png); run after
                        surfer.py or pirate_ship.py, then phone_models.py
src/Ship.tsx            the character: the flight controller, and the hulls
                        it drives — a hovering saucer and a boat on the water —
                        and the saucer's glow on the ground and the chips of
                        the tiles its beam takes (`Glow`, `Dust`)
src/body.ts             the rider measured as a physiotherapist would: the back's
                        bend joint by joint, the knees, elbows and shoulders, the
                        hips' level, the head over his centre of mass, and what of
                        it is not a person — pure, run in development on the pose
                        just drawn (`watch` in `Ship.tsx`) and by `body.check.ts`
                        on the poses `tools/poses.py` records from the world
                        (`body.poses.json`)
src/useInput.ts         invariant 8 — the only place input is read, keys and touch
src/stick.ts            the thumb stick's arithmetic, and its check beside it
src/camera.ts           the follow camera's two sums — a push read against the
                        camera's bearing, and the capped swing that keeps it
                        astern of the heading — with its check beside it
src/world.ts            landmark layout + proximity, read from the content;
                        coastlines, moorings and lagoons, isles included
src/device.ts           `PHONE` — a finger and no hover, or `?tier=` — and
                        `octaves()`; `pixelRatio()`, the caps on a frame's pixels;
                        `POST` — `Post` on a computer, straight to
                        the canvas with MSAA on a phone; `?debug&off=` to take
                        parts out and time them. The only thing that may differ between a phone
                        and a computer is what a frame costs, never what is in it
docs/STATUS.md          what is built and what is not — update it with the work
src/assets/fonts/       Young Serif, the headings' face and the only webfont —
                        27 kB, OFL, preloaded by `root.tsx`; the rest is the
                        reader's own system stack
src/index.css           global styles — and `.world` / `.landing`, the two
                        classes on <html> that pin the chrome over the sea, and
                        `.home`, the front page's one screen
src/content/projects/   {slug}.{lang}.mdx, and {slug}.svg — the index's signature —
                        and {slug}.{base,light,…}.avif, its plate's layers
src/i18n/               UI strings per locale
docs/BUILD-PLAN.md      phases, gates, decisions, open questions, risks
public/sqrubs/privacy/index.html
                        the Sqrubs app's privacy policy, linked from its Play
                        Store listing at /sqrubs/privacy — plain HTML, not a
                        route, so it is not translated per locale (EN + FR in
                        one page)
public/{en,fr,nl}/pianow/{privacy,support}/index.html
                        Pianow's privacy policy and support page, the two URLs
                        the stores ask for — plain HTML, one per locale, linked
                        from the case study in the reader's own locale
                        (`pagesOf` in `content.ts`, from the frontmatter's
                        `privacy` and `support`). The build copies the English
                        pair to /pianow/…, the locale-less URLs the listings use
deploy.sh               build + rsync to the server, then a routing smoke test
deploy/nginx.conf       the server block — root redirect, 404, caching
```

## Content

`src/content/projects/{slug}.{lang}.mdx`, and nothing lists them anywhere else —
`react-router.config.ts` reads the directory to build its prerender list.

English carries the structural frontmatter (`year`, `stack`, `site`, `repo`,
`play` and `appStore` for a project that ships as an app, `marketplace` for
one that ships as a VS Code extension, and
the world's `landmark`, `order`, `pos`, `size`, `radius`, `waypoint`, and the
index chart's optional `mapScale`); `fr` and
`nl` carry only `title`, `pageTitle`, `description` and `summary` beside their prose. A URL is never written
down three times. A locale with no file for a slug falls back to English rather
than 404ing.

`pos` and `waypoint` are XZ only — the plateau height is one constant, `GROUND`
in `src/world.ts`. A `waypoint` must be inside its own `radius`, or a deep link
spawns the ship outside the landmark it just opened and the panel closes itself;
`world.ts` asserts it in dev.

Two more, asserted beside it. They were written when the camera never yawed —
it was always `CAM_OFFSET` from the ship, +z and above — so where a landmark
landed on the screen was arithmetic on the waypoint: `pos[1] < waypoint[1]` put
it in front of the ship rather than between the ship and the camera, and
`pos[0] > waypoint[0]` put it in the right half of the frame, the half the
reading panel does not cover. The camera stays astern of the heading now and a
deep link parks the ship facing its landmark, so the first is true by
construction and the second no longer picks the half of the frame. Both are kept
because they still fix which side the world is approached from — the composition
the sun was swung for — and both survive `offshore`, so they hold for the boat
too. `docs/STATUS.md`, "The camera turns", has what that left for Seb to look
at.

## Working together

**Ask first:** adding a dependency, adding a route, changing the render pipeline,
publishing an unreviewed translation, or starting a phase the plan gates.

**Just do it:** content edits, shader tweaks, styling, and any refactor that
makes the diff smaller.

## Current state

`docs/STATUS.md` is the source of truth. Update its boxes in the same commit as
the work.

Phases 0 to 4 are built, and Phase 6 with them: the models, the shaders, the
post-processing chain, the GPU particles, the ambient sound, and now touch. The sun was swung round to port in an
earlier pass, which is a change to the committed golden-hour look and is written
up in `docs/STATUS.md`.

Sound is synthesised in `src/Sound.tsx` — Web Audio, no files, no dependency,
+1.4 kB gz — and it is off until the visitor presses the one button in the HUD,
which is also the gesture the autoplay policy wants. Nothing is constructed
before that click.

The particles are WebGPU only and there is deliberately no WebGL2 version —
`docs/STATUS.md` has the argument. That makes them the first thing in the world
a visitor can miss, which is why `?debug` names the backend.

The surfer comes ashore. Riding onto the isle's beach brings the board up under
his arm and puts him on foot; walking back into the sea puts him on it again.
Space is a jump for him and for nothing else, on the water and on the sand
alike. He walks, jogs, runs or sprints, and since the fourth pass that is
motion capture and not a procedural gait: the pace picks two of four clips
and how far between them, and the phase is advanced by the pace over the
blended stride, so the planted foot travels backward at exactly the speed the
body travels forward and sliding is impossible rather than capped — the one
idea the procedural walk (a duty factor, a stride, a bob and a heel roll,
all gone) had right and the clips keep. At the 2.7 m/s cruise he is between
a jog and a run; shift is a sprint. `docs/STATUS.md`, "The rider, fourth
pass". One ramped number, `RIDE.land`, drives the craft, the board and the man,
and it runs both ways — putting the board down is picking it up backwards. It found two things while it was in
there. The first: **the isle's summit was not a point.** Its gully term is
angular and was at full strength at the axis, where `theta` flips by pi, so the
peak was a four-lobed crown 2.1 m tall with a step down the middle — drawn by
the mesh, flown over by the saucer, and only visible once a man's own feet stood
on it. Fixed, and **that is a change to the isle's committed look**: the gullies
are as deep as they were and the spurs between them are gone. `docs/STATUS.md`,
"The beach, second pass", has the numbers and the ceiling.

The second: **the rider's two legs were not the same length** — 0.785 of reach at the front and 0.511 at the back, the back thigh a
shade under half the front one — which nothing on a board ever exposes and which
a stride exposes immediately. Every cramped number in the walk is sized around
it — 0.785 of reach at the front and 0.511 at the back, the back thigh a shade
under half the front. Two legs of different lengths have no hip height in common,
so the first walk had to crouch to find stride and the long leg folded to 57%,
which is a man walking on his knees. **Fixed in the model**: both legs are one
anatomy now, a 0.43 thigh on a 0.25 shin, only the two knees moved, and the walk
stands up 16 cm instead of crouching 9. **It changes the stance on the board** —
the back knee is lower and further outboard — and `docs/STATUS.md`, "The legs",
has the before-and-after and the one lever left if the new stance reads badly.

The rider is rigged, and the point of the rig is that the legs do the work.
Nothing about the model changed — same triangles, same COLOR_0, same rest pose
to the vertex — but the hull's attitude now arrives at him split three ways:
what the *water* is doing to the deck, which he stands up against (95% of it,
subtracted back out through the hips and the spine); what the *craft* is doing,
which he mostly goes with (a third resisted); and the deck's vertical
acceleration, which he meets by getting shorter. Both ankles are fixed to the
deck, so none of that can happen without one leg extending and the other
folding — which is the absorption, and is why the legs have a solver and the
arms do not. A deck heeled 17 degrees leaves his torso 2.5 degrees off vertical.
The rest stance is off a photograph Seb sent, since the third rider: trunk
across the board facing the wave, head down the line, front knee over the
front toes, seat at knee height, one arm down the line and one aft. Since the
fifth pass that is how he rides a charge, a carve and a landing: parked he stands
13 cm taller out of it, at cruise five, and pumps. A turn goes down him through
springs, hips then chest then arms (`BODY` in `Ship.tsx`) — and
on foot the clips take over from it, blended in by `RIDE.land`. Width still comes on every
change of direction: the arm on the *outside* of the turn goes up, so turning
right raises his left and turning left raises his right. Weights are bone
heat again since the third rider — laid on the A-pose the generator delivered,
where the arms hang clear of the thighs — with `diffuse` kept as the fallback.
`docs/STATUS.md`, "The rider moves", has the rig's numbers, and "The rider,
third pass" what the stance did to them.

Touch is drag-to-fly, not tap-to-move: a drag on the world is a thumb stick
(`src/stick.ts`) read into `useInput`'s `move`, boost is the same push further,
rise is a second finger. Nothing is cut on a phone, and the whole phase cost
528 bytes gz. Since "A trick on a phone", every other finger is Space pressed
(`taps`, counted, so a tap between two frames is not lost), a still tap with
the steering finger alone is a jump, and in the air a flick of the other
finger picks the trick (`flick`, `gesture`, and `pickTrick`'s `fx, fy`). `docs/STATUS.md` has the layout it changed and the one camera
number it changed with it.

The surfer rides the three project islands. Up the beach onto the plateau on
the board, over the Scrabble plinth, off the far side into the sea, and a
jump anywhere on the way — and on foot once he is up, as on the isles,
except on the berg's ice, Memojo's run-up and round Tablo's rail, which are
the board's. What is on them moves: every tile
and the studio's three pieces are loose props the board knocks the way it
hit them, with spin off a clipped edge, a row handed down a row, a drop off
the plinth, a float in the lagoon, a wooden clack when sound is on, and a
tidy-up five seconds after the last thing stops; the seven found tiles join
in once the shader has put them down. The mine is a wall, read as the hull
of its own model, and a board that hits it comes off it with a metal bang.
`src/plateau.ts` and `docs/STATUS.md`, "The project islands are ridden".
Not judged on hardware yet: how far a tile should go, and whether the easel
should topple rather than slide.

The visitor picks the craft in the menu, and the sea beside it — **calm** or
**agitated**, two states and not a dial. Both are remembered, and the sound is
not, because nothing in the platform refuses to give a returning visitor the
hull and the weather they chose, while it does refuse them sound before they
have clicked.

Calm is the chop the world shipped with, scaled up by `CHOP`. Agitated is that
same chop with three crossing trains of rollers under it — 96, 74 and 60 units
between crests, at spread headings, the tallest 2.6 against a 1.9 m mast, summed
so that no two crests line up twice. Three rather than one because one train is
a corrugated roof, every crest parallel to the last. They are the **one thing in
this world made of displaced geometry** —
Phase 3's "the surface stays geometrically flat" no longer holds for that term,
because a wave bigger than the ship that is only a painted normal has nothing to
ride and nothing to be thrown off. The rollers are damped to nothing over every
island's shallows (`shoal()` in `world.ts`), or a 2.8 m swell would put a 45 cm
plateau under water.

The boat's vertical is a buoyancy spring against the surface's own motion, and
gravity when the water drops away faster than the hull can follow — so a roller
taken at cruise is a ride and one taken at full sail is a jump, out of the
physics rather than out of a rule. Leaving the water and landing are the two
events on top of it: a kick on the way up (`POP`, which buys the height an
honest spring does not), and on the way down a compression of the bounce spring,
a ring of foam opening on the water and a burst out of the spray particles. One function still writes both the shader's uniform and
the CPU twin `swell()`, and the dev finite-difference assert beside it is what
keeps the water and the hull the same water. `docs/STATUS.md` has the numbers. The boat floats: its altitude is the
swell, it is pushed out of every island's shoreline instead of flying over it,
and arriving *alongside* an island is what opens the panel, because a hull can
never reach the circle the saucer triggers on.

The world gained a fourth island, and it is the only one that is not a project:
70 m of coast at human scale, a 13 m ridge, a turquoise lagoon and thirty-eight
palm trees, 128 units out (78 before the archipelago was spread) in the half
of the frame the camera looks into. It is
what unlocked ground following — the saucer rides the ridge — and it gave every
island a lagoon and a line of surf on its beach, which is a change to the
committed look of the three that were there already. `docs/STATUS.md`, "The
isle", has the whole of it, including the three numbers that were found by
rendering rather than by thinking.

The rider had a second pass: athletic proportions on the same skeleton, a
head of helical curls on a scalp cap, a suit that is *sewn*, and a board that
is made of something. `docs/STATUS.md`, "The rider, second pass", has it.

And a third, which replaced both with AI-generated models Seb brought in: a
man in an A-pose with a painted face and a 4096² basecolour, and a shortboard
with two pads and a graphic. `tools/surfer.py` is a different script now — it
finds the joints on the mesh by anthropometry, lays the same seventeen bones
on the A-pose, weights them by bone heat, poses him into the *second rider's*
stance to the number and applies that as the rest pose, so `Ship.tsx` did not
change how it moves him: same names, same solve, same ankles. What changed:
he stands half a metre further aft, on the board's own pads (`STANCE`); the
board is a file, 2.0 long and 0.63 across with a thinner deck, so the leash
points and `FOOT_DROP` were re-measured; he and the board are lit like the
world, texture plus outline, no toon, no rim; the carried board hangs off
him rather than off the craft, on an arm that lies along its underside with
the palm on it (`hold()`, since the ninth look); and the two files are
meshopt-packed. `docs/STATUS.md`, "The rider, third pass", has the numbers
and what is still Seb's eye.

And a fourth, for the two things Seb still saw: he moved like a figure and
not a man on foot, and his face was the generator's guess at the drawing
rather than the drawing. On foot he plays Mixamo's motion capture now
(above); the procedural stand-up, walk, run and hop are gone, and the arm
round the board is solved to two points measured on the ninth look's hold.
And `look()` in `tools/surfer.py` bakes the generator's atlas out with where
each texel is and which way it faces, and paints every texel the front view
sees from the drawing itself — with the face's features moved up to where
the drawing has them (`FACE_WARP`) — so from the front he is the drawing,
suit panels and all, and from the side and back he is the generator's, joined
over the grazing band. `docs/STATUS.md`, "The rider, fourth pass".

The world begins on the isle's beach. `spawn()` in `src/isles.ts` puts every
craft on the bearing from the isle to the three islands, turned a hair to
starboard into the one gap in the ferns: the surfer on the sand, on foot, with
the board under his arm and the camera astern looking out to sea — the landing
page's own shot — and the boat, the saucer and a reduced-motion visitor's
surfer out on the lagoon shelf where his run ends. The run is `dash` in
`Ship.tsx`: scripted `move` and `boost` written into the same values the keys
write, started once the rider's file has arrived, boost dropped as the board
goes down, over when he is riding or the moment the visitor touches anything.
It is what gave the camera its floor over the ground (above), and it found
that every floating hull had been spawning 0.9 m in the air and sinking.
`docs/STATUS.md`, "The world begins on the beach", has the numbers and the
one that no check holds: `SPAWN.bearing` was chosen against the isle's
planting, replayed in node, and moves if the seed does.

The world has a fourth project. Memojo is an on-device photo app that ships on
both stores, so its island is the one thing here that *watches* — and, since
the second pass, the one thing that gives you something back. The ramp stands
at the near edge of the plateau, where the flat top runs out, so the rider
comes off the beach straight onto the deck; the camera stands past the lip and
out to his right, looking back across the arc rather than along it, which is
both out of the way of the jump and square to his chest — he rides across his
board, facing its -X, and on that heading its -X is that side of the island.
It fires a shutter, a flash and a beam when he is in the air in front of it,
takes an actual photograph — a second camera at the lens, one frame into a
512-square target, the one place this world renders itself twice — and feeds
the print out of a slot under the body over two and a half seconds, developing
as it comes, where it hangs until the next shot. `src/Shutter.tsx`, and
`docs/STATUS.md`, "The camera moved, and it prints", for the arrangement it
replaced and the two numbers that are Seb's eye. The jump is not a
rule — `RAMPS` is a floor that climbs, and the floor hands the board the
vertical it was climbing at (`rampLift`, `climb()` in `world.ts`); past the lip
there is no floor left. At cruise that is 0.64 m over a lip already 1.55 up and
a landing in the sea past the island. Its panel is the only one that is **not a case
study**: the source is private, so the summary is the App Store's own
promotional line and the body describes what the app does rather than what was
chosen, rejected and cost — and it says so, in its last paragraph. `workIntro`
is reworded to match. `docs/STATUS.md`, "A fourth project", has all of it, including the things that
check it: the glb's deck vertices against `deckAt` at every station, the
control that says a beach is still not a kicker, the run's foot held to ground
the profile calls flat, the slot in the glb held to `PRINTS.ramp`, and a ride
up the real ramp that asserts the shutter goes at a man 2.2 m past the lip and
at nobody standing on it. No rule anywhere says "wait until he is up" either:
the cone simply does not contain the deck.

And a fifth, which is the oldest code on the site and the only page that is
mostly an argument against itself. The Sudoku Solver is 2019: the same
backtracking search written twice, once for a terminal and once for a page
with no build step, and the case study names the three things wrong with it —
neither version stops when it has won, the JavaScript's scan for the first
empty cell keeps the last one, and the solve blocks the page behind a message
the browser never paints — and gives each one its fix. **That last part has
changed, and the page is rewritten around it.** In September 2026 Seb went back
to the repository: all three defects are fixed — one commit takes the first two,
and the third yields to a `setTimeout` rather than to the Web Worker the page
called the real fix, which is still not written — `window.alert` is its own
again, both versions now report contradictory clues before searching, and the
page grew an **optical reader**: a dependency-free canvas pipeline plus a 37 kB
embedded digit CNN that fills the grid from a photograph, ~130 ms, still
openable from `file://`. The case study is now then-and-now — the 2019 argument
first, then "Going back to it" and two sections on the reader — and its closing
position is kept rather than dropped: the value was in being able to say where
it was wrong, and going back is what that was for. All three locales rewritten;
FR and NL unreviewed as before, and the English `stack` gained `NumPy` (the
classifier is trained in numpy, no PyTorch). `docs/STATUS.md`, "The sudoku was
fixed", has it. Its landmark was a **tray** — eighty-one wells sunk
into a lattice, a well as deep as its cell had candidates — and is now a
**hologram**, which replaces that committed look: a panel of light standing
off the plinth, digit rain from across the water, and inside the radius the
rain settles cell by cell in the solver's own scan order into the puzzle
that repository's `main()` carries — thirty-one clues large and steady,
fifty open cells small and dim and cycling through the candidates they have
left, which is `possibleEntries` seen rather than counted. The puzzle, the
candidates and a fixed solver are `src/sudoku.ts`; the glyphs are nine
fifteen-bit bitmaps in a texture; the tray's fifty loose tiles went with it,
so the deck rides clean — and the board rides through the light, which
scrambles the cells it passes through back to rain until, a moment after
it has gone, they settle again in the same scan order (`pierce` and `holes`
in `src/sudoku.ts`, held by its check). Digits in the canvas are the puzzle
and not the prose, which is where invariant 2 draws its line. `docs/STATUS.md`, "A fifth
project", "The sudoku is a hologram" and "The sudoku was fixed", have it,
including what the tray did
to the minimap: `sqrubs` and `sudoku` are both S, so a disc's label is now
as much of the slug as it takes to be unambiguous.

PolarSense's island is an iceberg now, which replaces the mine's committed
look: a frozen mountain of seven ridges stepping up and down in the logo's
order of height, the adit dug into the tallest, the head-frame on the
lowest; an ice shore the board glides on without grip, turning but not
steering; and a body that heaves and rolls — under his weight, a landing, a
fast arrival, a hit on the mountain, a boat against its side, and an idle
swell. The same pass found every project island had been drawn inside out
(the lathe wound its faces inward, so only the underwater skirts showed and
the landmarks stood on the water) and fixed it in one line — a visible
change to the other four islands. `docs/STATUS.md`, "PolarSense is an
iceberg", has the numbers and what is Seb's to feel on hardware.

The world has a sixth project, and it is the first on the route from the
spawn. Tablo draws and checks the diagrams of Belgian installations, and its
island is its single-line diagram closed into a loop and stood up as a rail:
a feed out of the board, a split, a fork each side whose inner path stands
higher than its outer, joins, and a return back up through the board. The
surfer lands on it from a jump and grinds — carried at the rail's speed,
steering only at the forks, round until he jumps off — and each of the ten
appliances on the way (lamps, sockets, a washing machine, a heat pump, an EV
charger, solar panels, a roller shutter, the board itself) switches on as he
passes and stays on for 45 s. It replaced the first island, a house drawn as
its own plan, the same evening. Its `/work` plate is a Blender render (no
OpenArt any more) of a real board with a blank sheet under it, which
`Switchboard.tsx` fills with the diagram and lets the visitor switch; its
page is a description, French first, as Memojo's is, because the repository
is private. `docs/STATUS.md`, "A sixth project" and "Tablo's island is a
rail".

The world has a seventh project, and it is the last on the route, past
Tablo. Pianow teaches piano with falling notes, and its island is two octaves
of keys, giant, in the app's sunflower case: ride onto one and it goes down
and rings, coral while it sounds — across the front of the keyboard a C major
scale, across the back between the black keys every semitone, along one key
one note held. The fallboard behind is the one wall. The page is a
description, as Memojo's and Tablo's are, because the repository is private,
and the app is not in the stores yet. Its `/work` plate is a keyboard
from the player's seat with the Ode to Joy coming down the roll, each note
waiting until the visitor plays it (`Keys.tsx`), and its stage is a printed
page of the same song taken through the app's import by the reading scroll
until it is on the roll (`Score.tsx`). `docs/STATUS.md`, "A seventh project"
and "Pianow's plate and stage".

The world has an eighth project, east of Arts by Sandra. RAG Lab is two
chatbots over a fictional company's data, and its island is the search itself: the documents
are lanterns on the water, placed by meaning, and wherever the visitor goes among them is
the question. It was a filing cabinet until 25 December 2026. Its `/work` plate is a drawer you put questions to (`Drawer.tsx`) and its stage
one of those questions over the project's forty steps (`Recall.tsx`). The
repository is public, so the page is a case study. `docs/STATUS.md`, "An
eighth project".

The archipelago is spread out to the chart. Every project `pos` is 2.5× what
it was, about the origin, waypoints keeping their offsets, so the world is the
`/work` chart's shape and a crossing takes 5–12 s at cruise; the chart itself
is unchanged, because `STRETCH` in `work.tsx` divides the same 2.5 back out.
`palm-isle` moved out along its own bearing so the spawn did not move with it,
and `crag-isle` is 150 units past the Sudoku Solver, the last stop on the
route. `docs/STATUS.md`, "The archipelago is spread out".

What is open is Seb's: the first deploy and DNS/TLS (Phase 2's exit), Track B's
*is traversal interesting or a chore* judgement, reviewing the unreviewed
FR/NL UI strings (`worldControls`, `sound`, `worldControlsTouch`, `worldControlsSurferTouch`, the boat's two
control hints, the three craft labels, the reading view's `closeStudy` and
`backToWorld`, and now `linkPlay`, `linkAppStore`, `linkMarketplace`, the two reworded `work`
strings, PolarSense's new FR and NL summaries, the whole of Memojo's FR and NL prose and now the whole of the Sudoku
Solver's, which is the longest translation on the site, Sqrubs' four
new paragraphs on the board reader, and the whole of Tablo's page in all
three languages — written French first — with its stage's cards, the whole of
Pianow's page in all three (written English first, by Claude, from the app's
README and docs), and the
front page's `bio` and `exploreWorld`, drafted by Claude in all three), and judging
the lighting, the post-processing chain, the sound mix, the stick's feel and now
the isle's frame rate, its turquoise on the older islands and the saucer over
its ridge, on real hardware — swiftshader has no opinion about frame rate, a null audio sink
has none about levels, and neither has a thumb.
