import { Suspense, lazy } from 'react'
import * as THREE from 'three/webgpu'
import { Canvas, extend } from '@react-three/fiber'
import { Ship } from './Ship'
import { Scenery } from './Scenery'
import { Islands } from './Islands'
import { Isle } from './Isle'
import { ISLES } from './isles'
import { Landmarks } from './Landmarks'
import { Particles } from './Particles'
import { Buzz, Sound } from './Sound'
import { Spring } from './Spring'
import { Lanterns } from './Lanterns'
import { Life } from './Life'
import { Cabin } from './Cabin'
import { Glimmer } from './Glimmer'
import { Rain } from './Rain'
import { Night } from './Night'
import { Offing } from './Offing'
import { Break, Slow } from './Break'
import { Wildlife } from './Wildlife'
import { Debug, Held } from './Debug'
import { Direct, Post } from './Post'
import { HD, POST, PROFILE, off } from './device'
import { shadows } from './shade'
import { Profiler } from './Profiler'
import { Resolution, ratioNow } from './Resolution'
import { Ink } from './Ink'
import { straight } from './straight'
import { Opening } from './Warm'
import type { Sea, ShipModel } from './WorldGate'

extend(THREE as never)

/** What is only in high definition (`hd.ts`), and not downloaded without it. */
const Fine = HD ? lazy(() => import('./Fine')) : null
const PostFine = HD ? lazy(() => import('./PostFine')) : null

/** The isle the world begins on (`spawn` in `isles.ts`), and the others. A phone
 *  has them apart: the other one's ground has doors cut in it, which would put
 *  this one's on the same dearer path (`materials` in `Isle.tsx`). */
const HOME = ISLES.slice(0, 1)
const AWAY = ISLES.slice(1)

/**
 * The world. Mounted once by `WorldGate` from the root layout and never
 * unmounted (invariant 3) — routes with no world showing set `active` false,
 * which stops the frame loop and the input, and that is the whole difference.
 *
 * Everything here is a function of the URL: `slug` says which landmark is open,
 * `onNear` says which one the visitor has flown into. Nothing in this tree
 * holds "which panel is showing" of its own.
 */
export default function Scene({
  active, model, sea, slug, debug, sound, onNear, onBackend, open, onFiles, onOpen,
}: {
  active: boolean
  /** Which hull the menu is showing. Passed through rather than read from the
   *  world's context: this tree is inside the canvas and reads the URL and its
   *  props, nothing else. */
  model: ShipModel
  /** Which of the two seas the menu is on. Handed to `Scenery`, which owns the
   *  waves and ramps the rollers in and out of the shader and the hull. */
  sea: Sea
  slug: string | null
  debug: boolean
  /** The HUD's toggle. Off by default, and the click that turns it on is also
   *  the gesture the browser's autoplay policy is waiting for. */
  sound: boolean
  onNear: (slug: string | null) => void
  onBackend: (backend: string) => void
  /** Whether the world is ready yet: until it is, nobody steers. */
  open: boolean
  /** Every file is in, and the world is ready (`Opening`). */
  onFiles: () => void
  onOpen: () => void
}) {
  return (
    <Canvas
      frameloop={active ? 'always' : 'never'}
      // `Ship` snaps it into place on its first frame, astern of the spawn
      // and before anything is drawn, so the first frame is the settled frame
      // — it used to start off to one side and lerp in, which read as a
      // camera move over the cut from the front page. This is only the
      // offset it will have; see `CAM_OFFSET` and `spawn` in `Ship.tsx`.
      camera={{ position: [0, 2.4, 7.2], fov: 45 }}
      // Capped under the display's own ratio. Every pixel here runs a long
      // shader into two HDR targets and through the bloom and FXAA after them,
      // so a 2x display paid four times what a 1x one does. 1.5 is 44% fewer
      // pixels than 2; what it costs is a little softness, and the palm fronds
      // are where it shows. A 1x screen is untouched. `docs/STATUS.md`,
      // "Frame cost".
      //
      // A phone gets 1.25, because its panel is three times a CSS pixel and a
      // hand's length away: the same ratio that is visible on a laptop at
      // arm's length is not on a 400-point screen, and the GPU under it is a
      // fraction of the one it is being asked to feed. `docs/STATUS.md`, "The
      // phone tier".
      //
      // And a window past 4.4 million pixels gets what fits in that. All three
      // are `pixelRatio` in `device.ts`, and `Resolution` keeps it.
      dpr={ratioNow()}
      // Or r3f puts the tone mapping and the sRGB back on it (`straight.ts`).
      // r3f sets the renderer's own switch by this, whatever `gl` below has set.
      shadows={HD ? 'percentage' : false}
      flat={!POST}
      linear={!POST}
      gl={(props) => {
        // No MSAA. r3f asks for `antialias: true` by default, and a
        // WebGPURenderer passes its sample count on to every `pass()` that does
        // not name one — so `Post`'s scene pass was rendering four samples into
        // both of its half-float targets, and then running FXAA over the
        // resolve. Two anti-aliasers, and the one nobody had chosen was the
        // expensive one: four times the colour, emissive and depth storage, at
        // the canvas's full pixel ratio. `Post` says FXAA is what this world
        // uses, and now it is the only one.
        //
        // Except where there is no `Post` (`POST` in `device.ts` — a phone):
        // there the canvas is the only target, and 4× MSAA on a tiled GPU is
        // resolved on the chip, which is the cheapest anti-aliasing a phone has.
        // `trackTimestamp` under `?debug` only: GPU timestamp queries are
        // what `Profiler` reads GPU time from, and they cost a little on
        // every pass. Where the device has none (WebGL2, most phones today)
        // three turns them back off and the readout says so.
        const r = new THREE.WebGPURenderer({ ...props, antialias: !POST && !off('msaa'), trackTimestamp: PROFILE } as never)
        if (!POST) straight(r)
        if (HD) shadows(r)
        return r.init().then(() => {
          onBackend((r.backend as { isWebGPUBackend?: boolean }).isWebGPUBackend ? 'WebGPU' : 'WebGL2')
          return r
        })
      }}
    >
      {/* Seen for one frame before the dome draws, and through it if it ever fails.
          One colour standing in for a whole frame, so it is the middle of the
          palette rather than either end of it — see `.stage` in `index.css`. */}
      <color attach="background" args={['#106e80']} />
      {/* First: it is the clock the rest of them are handed. */}
      <Slow />
      <Scenery sea={sea} />
      {/* The `visible` groups are `?debug&off=…` (`device.ts`): hidden rather
          than unmounted, so what is timed without them is the drawing and
          not a world with less in it. Always true otherwise. */}
      <group visible={!off('islands')}>
        <Islands />
      </group>
      {/* The isle carries no project, so nothing here is passed to it and
          nothing is read back: it is ground, trees and a coastline. */}
      {/* `Ink` outlines what is under it in the anime look (`Ink.tsx`), and
          is a plain group otherwise. */}
      <group visible={!off('isle')}>
        <Ink>
          {POST ? <Isle /> : <><Isle isles={HOME} /><Isle isles={AWAY} /></>}
        </Ink>
      </group>
      <Ink>
        <Ship enabled={active && open} model={model} slug={slug} onNear={onNear} />
      </Ink>
      {/* Reads the ship's position, so it is mounted after it. The one part
          `off` unmounts: nothing reads the spray back, and most of what it
          costs is its compute pass, which hiding would not stop. */}
      {off('spray') ? null : <Particles />}
      <group visible={!off('landmarks')}>
        <Ink>
          <Landmarks near={slug} />
        </Ink>
      </group>
      {/* After `Ship`, whose position it reads, and before `Sound`, which plays
          what it says happened. */}
      <Life />
      <group visible={!off('isle')}>
        <Cabin />
        {/* The garden at the top of the crag. Not in `Isle`: it says what is stood on,
            and `Ship` has to have been first. */}
        <Spring />
      </group>
      {/* What lives on the project islands. It reads him too. */}
      <group visible={!off('islands')}>
        <Wildlife />
      </group>
      {/* RAG Lab: its documents, on the water. After `Ship`, whose place is the question. */}
      <Lanterns />
      {/* The boat under sail, the lighthouse, the bell buoy, the pelicans. */}
      <Offing />
      {/* The big wave, out to the west. */}
      <Break />
      {/* Shade under what moves, and the lamps on the water: after what puts them there. */}
      <Glimmer />
      {/* The constellations, and the light in his wake. */}
      <Night />
      {/* The shower that goes over now and then, and the mist. */}
      <Rain />
      {Fine && <Suspense fallback={null}><Fine /></Suspense>}
      <Opening model={model} onFiles={onFiles} onOpen={onOpen} />
      {/* Reads the ship too, and rides this frame loop rather than one of its own. */}
      <Sound on={sound && active} />
      <Buzz />
      {/* The chain on a computer, a plain render on a phone (`POST`). */}
      {PostFine && POST ? <Suspense fallback={null}><PostFine /></Suspense> : POST ? <Post /> : <Direct />}
      {/* Lowers the pixel ratio when the frame rate falls; holds otherwise. */}
      <Resolution />
      {import.meta.env.DEV && <Held />}
      {debug && <Debug />}
      {debug && <Profiler />}
    </Canvas>
  )
}
