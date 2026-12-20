# pinchs.be — Build Plan

## What this is

A portfolio for a software developer. Case studies only, plus a minimal
footer. The site is itself the portfolio piece.

**The concept.** A navigable 3D world, in the spirit of
[messenger.abeto.co](https://messenger.abeto.co/). The visitor controls a
character and walks around. Each project is a physical thing in that world — a
mine, an easel, a Scrabble board. Approach one and a panel opens with the case
study.

No backend, no database. Static build, self-hosted at **pinchs.be**.
Trilingual: EN / FR / NL.

## Non-negotiables

1. Every case study is readable with WebGL disabled and with JavaScript off.
2. All prose is DOM text. Nothing readable is rendered into the canvas.
3. The world is a layer over a working flat site, never a prerequisite for it.
4. 60fps on a mid-tier 2022 laptop, or the effect gets cut.
5. Every landmark is reachable without walking to it — keyboard, skip link, and
   a direct URL.

Breaking one is allowed. Doing it quietly is not.

---

## The world

### Projects and their landmarks

| Project | Landmark | What it is |
|---|---|---|
| **PolarSense** | A mine | VS Code extension: column autocompletion for Polars / pandas / DuckDB, read from file schemas without executing code. TypeScript, tree-sitter, hyparquet. Released on the Marketplace. [Repo](https://github.com/Shambels/polarSense) |
| **Arts by Sandra** | An easel and canvas | Artist Website — Courses, artwork sales, studio rental. [Live](https://artsbysandra.be/) |
| **Scrubble** | A Scrabble board | Scrabble game analysis app. **Not deployed** — no live URL, no store listing. The case study carries it on the writing alone |

### The shape of the world — islands

**Decided: islands, not one continuous space.** Each landmark sits on its own
island; the visitor flies between them over open water or sky. Easier to
art-direct — one island, one look, one lighting setup at a time — and a fourth
project is a fourth island rather than a re-pacing of the whole map. It also
suits a saucer, which already flies.

The cost, stated: there is no walking-distance pacing to design, so the space
between islands has to earn its charm from atmosphere rather than from
incident. Keep the crossings short enough that traversal never becomes a
loading screen you fly through.

The mine is the strongest of the three, because the metaphor is not decorative:
PolarSense extracts structure from files without running them. Seams, strata,
ore that is already there before you dig. Lean on that in the scene — visible
rock layers as schema, veins as columns — rather than adding a generic mine cart
because mines have carts.

### Entry and navigation

- `/` spawns the visitor in the world, with a **skip link** to a flat list —
  first thing in the tab order, visible on focus. Recruiters are in a hurry.
- Walking within a landmark's radius opens its panel and pushes
  `/{lang}/work/{slug}` to history without remounting anything. Walking away
  pops back.
- Hitting `/{lang}/work/{slug}?world` cold (the plain URL is the article): if the world loads, spawn beside that
  landmark with the panel open. If it does not, the prerendered flat page is
  already there and complete.
- `/{lang}/work` is the flat index the skip link points at.

That is the whole reconciliation between "a world you explore" and "a site
Google can read". Both are real; neither is a fallback stub.

### Character controller

The character is a **cartoon flying saucer hovering above the ground**, built
procedurally in `src/Ship.tsx`. Third-person, ship plus follow camera.

Because it floats, there is no walk cycle, no foot planting and no ground
following. Movement is XZ translation plus a sine bob, turning is a bank angle,
and landmark collision is circle-vs-circle against 3–8 positions. Hover height is
a constant over flat ground; only if the terrain gains hills does it need a
raycast. That is a few dozen lines and no dependency.

Add `@react-three/rapier` only when the world genuinely needs slopes, stacking,
or thrown objects — and note the ~200 kB when you do.

### Input abstraction — the one permitted abstraction

Mobile is deferred, not cancelled. All input goes through a single
`useInput()` hook returning `{ move: Vector2, look: Vector2, interact: boolean }`.
Keyboard and gamepad feed it now; touch feeds it later.

This is the one place the "no abstraction before the third use" rule is
suspended, deliberately. Retrofitting touch input into a camera rig and a
character controller that both read `keydown` directly is a rewrite, and the cost
is known in advance. One hook now is cheaper than that later.

---

## Asset pipeline

You are modelling these yourself, which makes Blender a **parallel workstream**,
not a Phase 3 task. It starts on day one alongside the writing, because neither
blocks the other and both are gates.

```
Blender  →  glTF export  →  gltf-transform (Draco + KTX2)  →  gltfjsx  →  typed component
```

The character is **not** part of this track. It is procedural code, already
built, and it needs no modelling, no rig and no export.

Budgets per landmark: **≤ 300 kB** compressed, **≤ 25k triangles**, one material
where possible. The whole world including the character stays under **3 MB**
compressed, loaded progressively — ground and character first, landmarks after.

Blocking-out comes first: grey primitives at true scale for every landmark, so
the world's layout, walking distances and camera framing are proven before a
single thing is detailed. A world that is fun to walk around in grey boxes will
be good detailed. One that is boring in grey boxes will be a beautiful, boring
world.

---

## Internationalisation

Locale is a route prefix: `/en/…`, `/fr/…`, `/nl/…`. `/` redirects via a
Cloudflare `_redirects` rule. `hreflang` on every page.

**Content:** `src/content/projects/{slug}.{lang}.mdx`. English is the source of
truth. FR and NL are machine-translated from it and then human-reviewed before
publish — never published unreviewed. Your French and Dutch readers are local;
machine-translation artefacts will read as carelessness, in a document whose
entire job is demonstrating care.

**UI strings:** one typed object per locale in `src/i18n/`. No i18n library.
Three locales and roughly thirty strings do not justify `react-i18next` and its
runtime.

---

## Phases

Two tracks run in parallel from the start. Both are gates on Phase 3.

### Track A, Phase 1 — Writing — GATE

Nothing is written yet. This phase decides whether the site is good, and it is
the one that reliably loses to the fun part.

Three case studies in English, plain markdown, no styling and no code. Each one:

- The problem, in the user's words — not the ticket title
- What you chose, **and what you rejected, and why**
- What it cost: what broke, what constraint you hit, what tradeoff still annoys
  you
- The outcome, with a number if one honestly exists

The rejected-alternatives section is the only part that demonstrates judgement
rather than output. It is what separates a case study from a README.

**Deliverable:** three `.en.mdx` files, 600–900 words each, with frontmatter
(`title`, `slug`, `year`, `stack`, `summary`, `landmark`, `waypoint`). Plus a
one-line bio and footer links. FR and NL follow after Phase 2, once the English
is settled — translating drafts twice is wasted work.

**Exit test:** read them aloud. If you would send them to someone hiring, done.
If a case study is dull as plain text, no shader will rescue it.

### Track B, Phase 1 — Blocking out — GATE

In parallel with the writing, in Blender. Grey primitives, true scale, no
detail: ground, the three landmarks, a character-height reference.

**Exit test:** export it, drop it in the Phase 0 scene, and walk around. Is
getting from the mine to the easel interesting, or is it a chore? Fix that now,
while everything is still a box.

### Phase 2 — The flat site

A complete, fast, typographic trilingual site with zero 3D. It ships on its own
and stays the permanent fallback and SEO surface.

- React Router 7 in framework mode, `prerender` on → static HTML for every route
  in every locale
- MDX via `@mdx-js/rollup`. Content is files; git is the CMS
- Routes: `/{lang}`, `/{lang}/work`, `/{lang}/work/{slug}`, 404
- Typography: one variable font, subset per locale, dark by default, real
  vertical rhythm. The craft signal starts here, not in Phase 4
- Footer: name, one line, email, GitHub, LinkedIn
- Deploy to nginx on Seb's own Ubuntu server, with a server block for the locale
  root redirect and the 404

**Exit test:** Lighthouse 100 across the board, fully usable with JS off, live on
the real domain in all three languages.

### Phase 3 — The world

Requires both Phase 1 gates. Data-driven, so it scales from three landmarks to
eight without touching scene code.

- One `<Canvas>` in the root layout. Mounts once, never unmounts on navigation
- Landmarks built by mapping the content array — a new project is a new MDX file
  and a new model, and zero new scene code
- Character controller and follow camera, per above
- Proximity → panel opens, URL pushed, no remount
- `?debug` renders waypoint gizmos, collision radii, wireframes, frame stats

Fallbacks built here, not bolted on in Phase 5:

- No WebGPU and no WebGL2 → canvas never mounts, Phase 2 site stands
- `prefers-reduced-motion` → no idle motion, no camera sway, instant panel
  transitions
- Canvas and models are a dynamic `import()`, loaded after first paint
- Full keyboard path to every landmark that does not require walking

**Exit test:** every route walked twice, once with the canvas on and once with it
forced off. Both must be coherent experiences — not one experience and one
apology.

### Phase 4 — Craft

Only once Phase 3 is stable. Every item independently cuttable.

- Detailed models replacing the blockout, one landmark at a time
- TSL shaders derived from what each project does. The mine's strata are
  PolarSense's schema; the easel's canvas resolves as you approach; the Scrabble
  tiles settle into a real word. Generic noise does not ship
- Post-processing, sparingly. Bloom is not a personality
- GPU compute particles where WebGPU is available, cheaper path or nothing where
  it is not
- Ambient sound, off by default, only if it earns its place

### Phase 5 — Hardening

- Budgets enforced in CI (see CLAUDE.md)
- Lighthouse CI on every push
- Keyboard path through every landmark and link, in all three locales
- Matrix: Safari macOS + iOS, Chrome, Firefox, mid-tier Android, WebGL disabled
- Per-case-study OG images, per locale

### Phase 6 — Mobile — deferred

Decide after Phase 3. Tap-to-move is the cheap option: tap a landmark, the
character walks there, the panel opens. No joystick, no free camera. Full touch
controls are the faithful option and will constrain the art direction across all
devices, because mobile GPUs set the ceiling.

Deferring this is a real choice with a real cost: roughly half of recruiter
traffic is on a phone, and until this phase they get the flat site. The
`useInput()` abstraction is what keeps the door open.

---

## Decisions

**Rails + Postgres — cut.** Around fifteen pages of content that change
quarterly. A database adds a server to keep alive and demonstrates nothing a
visitor can see. Backend skill belongs in the projects you link to.

**Next.js — cut.** RSC buys little for a site that is one persistent client
canvas, and brings a build model and hosting bias for no return.

**Astro — considered, rejected.** Better for per-page scenes, worse for a
persistent canvas with a character walking between routes. The single mounted
`<Canvas>` is the concept.

**React over Svelte.** Your fluency, and R3F + drei is why 3D on React is
tractable.

**WebGPU via three's `WebGPURenderer`.** Automatic WebGL2 fallback, and TSL
compiles one shader source to both WGSL and GLSL.

**React Router 7 over TanStack Start.** Simpler prerender story for a handful of
static routes across three locales. **Shipped on React Router 8** — v8 was
current when Phase 2 was built, the config files are identical, and starting a
new project one major behind buys nothing. `ssr: false` plus a `prerender` list
writes every route to disk; there is no server anywhere.

**No webfont, for now.** Against this document's "one variable font, subset per
locale". A system stack costs zero bytes, zero requests and no swap, and removes
the per-locale subsetting job entirely. The cost is real and stated: the site
looks like the platform it is read on rather than like itself. Revisit in Phase 4,
where a typeface competes against shaders for the same attention budget.

**No physics engine, initially.** See Character controller.

**No i18n library.** See Internationalisation.

**Self-hosted over Cloudflare Pages.** Decided at deploy time. The build is a
directory of static files, so the server needs nginx and nothing else — no Node,
no runtime, no process to keep alive. It costs a box that has to be patched, in
exchange for owning the thing the site is a demonstration of. `_redirects` is
gone; `deploy/nginx.conf` does the root redirect and the 404.

**Golden hour, committed.** Sun at 15 degrees off to port, warm haze at the
horizon, deep teal water, cumulus lit from underneath. Chosen because a low sun
does the modelling for you: it rakes across geometry and flatters a blockout,
where a midday sun flattens it. Everything is generated in TSL — sky, sun disc
and glow, ocean and clouds — so the whole atmosphere costs zero asset bytes and
nothing to export. The cost: with the follow camera fixed behind the ship, the
sun is always in the same part of the frame, and landmarks show the camera their
shadow side. Fill light carries them until Phase 4 gives them real materials.

**Islands over one continuous world.** See The shape of the world.

**Scrubble ships undeployed.** It has no live URL and no store listing, and
deploying it is not on this project's critical path. So its case study has to do
the work the other two get from a link: the problem, the rejected alternatives,
the tradeoff that still annoys you. If that write-up is thin, cut the project to
two landmarks rather than shipping a filler island — a repo link alone is not a
substitute, and three landmarks is not a requirement.

**The character is a procedural flying saucer.** `LatheGeometry` plus a few
primitives in `src/Ship.tsx` — no model file, no rig, no walk cycle, no loader,
no Draco, roughly zero bytes. Hovering removes ground-following and foot-planting
outright. This is the single biggest de-risking decision in the project: it
deletes the one asset that would have needed a skill (character rigging and
animation) neither the plan nor the timeline had room for.

---

## Open questions

None outstanding. The last one — time of day — is settled below.

---

## Risk register

**1. Track A never finishes.** Still the most likely failure. Nine documents
eventually, three before anything else. Mitigation: it is a gate, and FR/NL are
explicitly deferred until the English is settled.

**2. The models look like a first Blender project.** Now the largest remaining
asset risk, and the one that most determines whether the site reads as
accomplished or as ambitious. The saucer decision removed the hardest asset;
these three landmarks are static props, which is the easiest category to model
well. A world
of grey blockout with excellent lighting and one beautifully finished landmark
beats four mediocre models. Mitigation: finish landmarks one at a time in Phase
4, and keep the blockout shippable at every point.

**3. The world is charming and unusable.** Mitigation: skip link in the tab
order, full keyboard path, flat pages that are complete documents.

**4. Bundle bloat.** `three/webgpu` is ~490 kB gz before a single model.
Mitigation: budgets in CI from Phase 2, canvas and assets always lazy.

**5. Mobile deferral becomes permanent.** Mitigation: `useInput()` from day one,
and Phase 6 stays in this document rather than in a note somewhere.

**6. Cliché.** A dark scene with a distorted sphere is this stack's default
output. The character-world concept already avoids most of it — the remaining
risk is generic assets. Mitigation: the Phase 4 rule.

**7. Scrubble reads as filler.** No live link and no listing, so it rests
entirely on its case study. Mitigation: write it first, judge it by the Track A
exit test, and drop to two landmarks if it does not hold.
