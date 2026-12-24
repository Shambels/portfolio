import { Suspense, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three/webgpu'
import { abs, cameraPosition, color, fract, modelWorldMatrixInverse, normalLocal, oneMinus, positionLocal, sin, smoothstep, texture, time, uniform, uv, vec3, vec4 } from 'three/tsl'
import { useFrame } from '@react-three/fiber'
import { useGLTF } from './gltf'
import { useInput } from './useInput'
import { panFrom, steer, stepPan, swing, wide, type Pan } from './camera'
import { PART, swell } from './Scenery'
import {
  BEACH, FOOT_DROP, STEP, WALK_SPEED, altitude, ashore, carried, follow, scarp,
} from './beach'
import {
  BERG_AT, BERG_R, FLASH, GROUND, HITS, LANDMARKS, SPLASH, VIEW, VISTAS, climb, footing, ground, iceAt, landmarkAt,
  landmarkOf, landmarkYaw, moorRadius, offshore, overBerg, plateau, spawn, stride, vistaAt,
} from './world'
import { GRIND, LIT, RIDING, catchRail, startGrind, stepGrind, type Grind } from './tablo'
import { HELD, keyAt, stepKeys } from './pianow'
import { FOOT, blocked, stepRag } from './rag'
import { glide, kick, shove, stepBerg } from './berg'
import {
  BOARD, PROP_SETS, RIDER_MASS, inFront, inShot, stepProps, type Beam, type Board, type Terrain, type Zap,
} from './plateau'
import { SETTLE } from './stick'
import { hutOver } from './hut'
import { SPY, clear, inOrder, makeSpy, stepSpy, through, type Sight } from './spy'
import { ZOOMED } from './toon'
import { BREAK, LASTS, OUT, PACE, RIDE_IN, breaker, danger, enter, inside, local as onWave, room, shape, stepRide, surf, waveAt, world as fromWave, type Shape, type Surf } from './barrel'
import { ALONG, CORE, EYE, GONE_BY, RUSH } from './rush'
import { LIGHT } from './passing'
import { inGarden, roomBehind } from './garden'
import { SEATS, makeSit, sitting, stepSit } from './seat'
import { SLING, habitat } from './habitat'
import { AIR_CLEAR, AIR_JUMP, AIR_PUSH, airLeft, pickTrick, stepTrick, tucked, turned, type Trick } from './trick'
import { STAIR_LATERAL, atDoor, stairAt, stairLength, stairNearest, stairStepOff } from './stairs'
import { glow } from './straight'
import { asBytes } from './texture'
import { THIN_INK, rimless } from './toon'
import type { ShipModel } from './WorldGate'
import { faults, measure, type Pose } from './body'
import { PHONE, STAGE, TURN as TURN_AROUND, off } from './device'
import { WHERE, placeKept, type Place } from './hd'
import surferFull from './models/surfer.glb?url'
import surferPhone from './models/surfer.phone.glb?url'
import surfboardUrl from './models/surfboard.glb?url'
export { surfboardUrl }
import pirateFull from './models/pirate_ship.glb?url'
import piratePhone from './models/pirate_ship.phone.glb?url'

/** A phone's two have a fifth of the triangles (`tools/phone_models.py`). */
export const surferUrl = PHONE ? surferPhone : surferFull
export const pirateUrl = PHONE ? piratePhone : pirateFull

// Saucer silhouette, rotated around Y. [radius, height]
const PROFILE: [number, number][] = [
  [0, 0.10], [0.34, 0.09], [0.68, 0.05], [1, 0],
  [0.68, -0.07], [0.34, -0.10], [0, -0.09],
]
const LIGHTS = 8

/**
 * The running light both hulls wear: the saucer's ring of eight, the boat's two
 * at the transom and one at the masthead. One material, at module scope — this
 * module is in the canvas chunk, so nothing constructs it until the world
 * mounts, and the pulse is the same pulse either way.
 */
const LAMP = new THREE.MeshStandardNodeMaterial({ color: '#0b1220' })
LAMP.emissiveNode = color('#7dd3fc').mul(sin(time.mul(4)).mul(0.4).add(0.6))

const SPEED = 7.5     // units/sec
const BOOST = 2.4     // Shift multiplier. Same ACCEL ramps in and out of it.
const ACCEL = 7       // higher = twitchier
const LIFT = 2.6      // ceiling above hover altitude, held with Space
const CLIMB = 4       // altitude catch-up rate, going up
// And coming back down once Space is let go — a third of the rate up, so the
// saucer settles back to its hover rather than dropping to it: two seconds,
// near enough, from the ceiling to the hover it left.
const DESCEND = 1.3
const TURN = 9        // yaw catch-up rate
const BANK = 0.5      // max lean, radians. Flip the sign to lean the other way.
const PITCH = 0.32    // max nose-up on acceleration, radians

// The boat. 2.7 units of hull, which puts it between the saucer and the
// smallest landmark: big enough to read at the camera's distance, small enough
// that its mooring circle does not swallow the island it is moored to.
// Beamier than a real boat of this length, on purpose: the camera sits behind
// the ship and never turns, so the view you get almost all the time is the one
// from astern — a boat's narrowest. At a true beam the hull was the same width
// as its own sail and the two read as one slab.
//
// Since the ship arrived these stopped describing geometry built here and
// started describing the envelope a file is fitted into: `len` is the length
// `pirate_ship.glb` is scaled to, and `draft` is how far its keel goes under
// this group's y = 0. `freeboard` went with the bulwark it positioned.
// `beam` is no longer built from — the model brought its own, 1.03 against
// the 1.00 this asked for — and is kept as the width the camera was framed
// around, asserted against the file in `Hull` so a re-export cannot quietly
// change the one dimension the view from astern depends on.
const HULL = { beam: 0.5, len: 1.35, draft: 0.18 }
// The chop is 15 cm of water at its steepest, so a hull heeling by its true
// slope heels four degrees and reads as dead flat. That part of the water is a
// flat plane wearing normals — the sea it is heeling to is painted on — so this
// is a lie told on top of a lie, and the only honest way to judge it is to look.
//
// The rollers get no such multiplier. Their face is twenty degrees of real
// displaced geometry, and a hull leaning three times that is a hull upside down.
const WAVE_TILT = 3
// And the boat no longer answers to any of it. A galleon heeling three times
// the slope of a ripple and lifting 16 cm on every one of them was riding a
// "wave" all the time, on a sea whose geometry is flat everywhere but under a
// roller — so it now floats on the rollers alone (`chop` 0 in `CRAFT_WATER`):
// flat on calm water, and every roller exactly as it was. The surfer keeps the
// chop; a board two metres long does feel it.
const HEEL = 0.6 // radians, about 34 degrees — a big sea, not a capsize

// The surfer. Same controller, same water, a lighter thing on it: 2 units of
// board, no keel, and the whole reason for a third craft is that it leaves the
// surface. Faster round a turn and quicker off a crest, which is what a board
// is; the numbers are below, beside the boat's, so the difference between the
// two floating craft is one table rather than a branch per constant.
//
// The board is `src/models/surfboard.glb` since the third rider, and these
// are measured off it by `tools/surfer.py` rather than built here: the keel
// sits on the waterline, the deck under the two pads is at 0.10 forward and
// 0.11 aft, the fins reach 0.16 below. `deckY` went with the geometry it
// described — the one thing that still needs a deck height is the leash, and
// its three points are written out below where it is built. 2.0 by 0.63.

const soft = (v: number, m: number) => m * Math.tanh(v / m)

// The hull in the water, which since the rollers arrived is a real thing that
// happens rather than a height with a lag on it. One vertical spring toward the
// surface, damped against the surface's *own* vertical speed — so a hull sitting
// on water that is rising is not fighting it — and gravity instead of the spring
// the moment the water drops away faster than the hull can follow.
//
// That is the whole of the jump, and it is why speed is what buys one: the
// surface is sampled under the hull each frame, so what the spring sees is
// dh/dt + v·grad h. Standing still, a roller lifts you. Meeting one at fourteen
// units a second, it throws you.
const BUOY_K = 70    // spring, per second squared. sqrt is the bob rate, ~1.3 Hz.
const BUOY_C = 15    // damping toward the water's own vertical speed
const GRAV = 9       // stylised, like the spray's: real gravity makes a twitch
const SKIN = 0.06    // how far clear of the surface counts as airborne
const SINK = 0.3     // deepest a landing may drive the hull under the surface
const SURF_MAX = 11  // cap on the surface's apparent vertical speed, units/sec
// Leaving the water is an event, not just the frame the spring stopped pushing,
// and it is where the height of a jump is bought. The buoyancy alone tops out at
// about three metres of air off the biggest roller at full sail, which is a hop
// off something taller than the mast; `POP` multiplies the hull's upward speed
// as it goes, which takes the same jump to five. It is a lie, and it is the same
// lie the spray's gravity is: what the visitor is judging is the arc, and the
// arc is not improved by being correct.
//
// `POP_MIN` keeps it off the small stuff — a hull drifting over a crest in a
// calm sea separates from the water at a few centimetres a second and should
// not be launched for it.
const POP = 1.45
const POP_MIN = 1.5
// And a cap on the whole of it, which also catches the case `POP` does not: a
// crest crossed in a single frame, or the fade at an island's edge taken at full
// sail, is a *step* in the surface, and a spring that chases a step launches
// whatever is sitting on it. Ten units a second is 5.5 of air under gravity, and
// nothing goes higher whatever the water does. Falling is not capped; only being
// thrown.
const LAUNCH = 10
// The landing. Impacts run to about eight units a second, so `SPLASH_FULL` is
// where the ring of foam and the burst of spray are at full strength, and
// `LAND_SQUASH` is what the same impact puts into the bounce spring — the hull
// visibly compressing is half of what makes a landing land.
const SPLASH_FULL = 7
const SPLASH_MIN = 1.2 // below this it is a hull settling, not a hull landing
const LAND_SQUASH = 0.5
const WET = 9        // how fast the hull starts heeling to a wave again
const DRY = 14       // and stops, once it is off one. Faster: it left in an instant.

/** How hard each craft turns, and how fast it goes — the flight controller's
 *  share of the difference. The saucer and the boat are 1 and `TURN`, which is
 *  what they have always been. */
const AGILITY: Record<ShipModel, { speed: number; turn: number }> = {
  saucer: { speed: 1, turn: TURN },
  boat: { speed: 1, turn: TURN },
  // Not much quicker in a straight line — the sea is the same sea and the
  // landmarks are where they are — but nearly twice as sharp into a turn. A
  // board turns by leaning, and a board that turned like a hull would be a hull.
  surfer: { speed: 1.18, turn: 16 },
}

/**
 * And the water's share: the numbers the buoyancy, the crest and the landing
 * read, per floating craft. The boat's column is every constant above,
 * unchanged and still commented where it is defined — a third craft is not a
 * reason to renumber the second.
 *
 * The surfer is the light one, and every entry says that in its own units: it
 * bobs faster (`buoyK`) and is damped less (`buoyC`), it leaves a crest half
 * again as hard and leaves much smaller ones (`pop`, `popMin`), it leans
 * further into a wave face (`tilt`, `heel`), it cannot be driven under (`sink`
 * — a board rides on the surface where a hull sits in it), and it lands with
 * less to compress (`squash`). `chop` is how much of the small, painted water
 * a craft feels at all — height and heel both: the board all of it, the boat
 * none, so the boat rides the rollers and nothing smaller.
 */
const CRAFT_WATER = {
  boat: {
    buoyK: BUOY_K, buoyC: BUOY_C, pop: POP, popMin: POP_MIN, launch: LAUNCH,
    tilt: WAVE_TILT, heel: HEEL, sink: SINK, squash: LAND_SQUASH, chop: 0,
  },
  surfer: {
    buoyK: 105, buoyC: 11, pop: 1.95, popMin: 1, launch: 12,
    tilt: 4.6, heel: 0.95, sink: 0.12, squash: 0.34, chop: 1,
  },
}

/* ----------------------------------------------------------- coming ashore
 *
 * Every other craft in this world stops at a coastline. `offshore` pushes a
 * hull back onto the water, which is right for a boat — it has nowhere to go
 * once the water runs out — and which made the isle a wall with a beach painted
 * on it. The surfer is the one craft that is wrong for: a man standing on a
 * plank he can pick up is the only vehicle here that is portable.
 *
 * So he crosses. The board comes up under his arm, he walks, and walking back
 * into the sea puts him on it again. `RIDE.land` is the whole of it — 0 riding,
 * 1 on foot — and it runs both ways, so putting the board down is picking it up
 * backwards and the return needed no code of its own.
 *
 * **The vertical of it lives in `src/beach.ts`**, with the constants it reads,
 * because `beach.check.ts` walks a real approach over the real isle with it and
 * node cannot load this file. What stays here is everything a check could have
 * no opinion about: the speed, the pose, the board and the walk cycle. The
 * split earned itself the first time it ran — see `isles.ts`.
 */
/**
 * How high he jumps, in units a second of launch — the same number in the water
 * and on the sand, because it is the same pair of legs.
 *
 * In the water it is added to the buoyancy spring's own velocity, so a jump
 * taken off a crest is a bigger jump than one taken in a trough and neither
 * needed a rule: the sea is already moving him. It is capped by the craft's
 * `launch` like everything else that throws a hull upward.
 */
const JUMP = 5.2
/**
 * A drop he falls rather than steps down, on a project island: a drawer's
 * edge, the plinth's. Less than this is a slope, and `follow` takes it.
 */
const LEDGE = 0.12
/**
 * And the gravity the land hop falls under. Stylised like `GRAV` and a shade
 * heavier, because a hop with no water under it has nothing to catch it and the
 * failure mode here is a float that reads as a moon jump: 5.2 up against 14
 * down is 0.97 units of air — about three quarters of his own height — and
 * 0.74 s of it. The same launch into the water's own `GRAV` of 9 goes half as
 * high again, which is right: a board pops.
 */
const HOP_G = 14
/* ------------------------------------------------------ the project islands
 *
 * The board rides up onto them. Every hull was held off the three landmark
 * islands by `offshore`, the surfer included; he is not any more, and what he
 * gets instead is a floor — `plateau()` in `world.ts`, the same profile the
 * island mesh is revolved from, with the Scrabble board's plinth on top. On
 * it he is still *riding*: the water's own vertical keeps running (`bed` is
 * simply the higher of the two surfaces, and gravity is what acts over it,
 * the way it does in the air), so a jump is the same jump and a landing the
 * same landing.
 *
 * And then he gets off and walks, as he does on the isles: `stride()` in
 * `world.ts` is the height the beach code reads, and on a project island it
 * is `plateau()` — except where the island is the board's: the berg's ice
 * shore, Memojo's ramp and its run-up, and the ground round Tablo's rail.
 * On foot his floor is `footing()`, every deck the board rides; a step up to
 * `STEP` he takes, a higher one he jumps, and a ledge he falls off.
 *
 * What is on them is `plateau.ts`'s: the tiles and the furniture the board
 * — or the man carrying it — knocks about, and the mine, which is a wall.
 */
/** How far over a plateau the hull's origin rides — the keel a hair clear of
 *  the grass, the fins in it, which nobody sees. In the water the origin is
 *  at the surface with the fins 0.16 under, so this is the same board a
 *  little higher, not a different board. */
const SIT = 0.05

/**
 * Tablo's island, as the rail sees it: its centre and the turn into its own
 * frame, worked out once — the rail (`src/tablo.ts`) is in landmark space,
 * and he is in the world. `RAIL_SIT` is how far over the conductor's top the
 * board's underside rides, as `SIT` is over a plateau.
 */
const TABLO_L = LANDMARKS.find((l) => l.landmark === 'tablo')
const TABLO_RAIL = TABLO_L
  ? { cx: TABLO_L.pos[0], cz: TABLO_L.pos[2], c: Math.cos(landmarkYaw(TABLO_L)), s: Math.sin(landmarkYaw(TABLO_L)) }
  : null
const RAIL_SIT = 0.03

/**
 * Pianow's island, as its keys see it: the same centre and turn as Tablo's
 * rail above, worked out once. `KEY_ON` is how far over a key's top a board
 * may be and still be on it — deeper than a key goes down, or a key would
 * come back up under a board that has not caught up with it yet, and play
 * again; `KEY_HOVER` is the same for the saucer, which presses what it hovers
 * over unless Space has it up and away.
 */
const PIANOW_L = LANDMARKS.find((l) => l.landmark === 'keys')
const PIANOW_KEYS = PIANOW_L
  ? { cx: PIANOW_L.pos[0], cz: PIANOW_L.pos[2], c: Math.cos(landmarkYaw(PIANOW_L)), s: Math.sin(landmarkYaw(PIANOW_L)) }
  : null
const KEY_ON = SIT + 0.15
const KEY_HOVER = 1.1

/** RAG Lab's island, as its drawers see it: the same again. A question is
 *  asked `RAG_ASK` before the radius, so he watches the search from the
 *  beach and the stairs are there when he is, and put away `RAG_LEAVE` past
 *  that, so a rider skirting the edge does not flick the drawers in and out. */
const RAG_L = LANDMARKS.find((l) => l.landmark === 'rag')
const RAG_AT = RAG_L
  ? { cx: RAG_L.pos[0], cz: RAG_L.pos[2], r: RAG_L.radius, c: Math.cos(landmarkYaw(RAG_L)), s: Math.sin(landmarkYaw(RAG_L)) }
  : null
const RAG_ASK = 3.5
const RAG_LEAVE = 3
const _rag = { x: 0, z: 0, vx: 0, vz: 0 }
/**
 * Seconds between one frame of the giant camera's and the next. A shutter is
 * an event and an event that can happen every frame is a level, so this is
 * what makes it one: a rider crossing the lens on one jump is one photograph,
 * and coming back round for another is another.
 */
const SHUTTER_GAP = 1.1
/** Metres of ground above the water over which the water's heel fades out of
 *  the deck: a board on the grass does not lean to the chop under the island. */
const DRY_IN = 0.2
/* ------------------------------------------------------------------ the gait
 *
 * On foot he plays captured motion — a walk, a jog, a run, a sprint, an idle
 * and a jump, out of `surfer.glb` — and `afoot()` below is where it is
 * played. What stays here is the one number the ground still asks of him.
 *
 * How high the walking foot may be picked up or set down against the plane
 * the clip put it on, by the hillside `Ship` reads under him: eighteen
 * centimetres up and two down. The small number is on purpose — a leg
 * reaching down into a hollow at the end of a stride is the one place the
 * solver would clamp — and its cost is a foot that floats a little on a
 * steep descent, which nobody sees, because the whole body is descending with
 * it.
 */
const TERRAIN_UP = 0.18
const TERRAIN_DOWN = -0.02

/**
 * And the land's, which is the saucer's alone. It flies `hover` over the water
 * and `hover - GROUND` over a landmark's flat top — the frames that shipped —
 * and this much more over anything standing higher than a plateau, which is the
 * isle and nothing else. Ramped in over the first `CLEAR_IN` metres of it, so
 * the beach is a climb rather than a step, and worth having at all because a
 * ridge is steeper than the hull is wide: 90 cm of clearance measured under the
 * centre of a disc two metres across is no clearance whatever on the uphill
 * side, which is what flying over the isle had been showing.
 */
const CLEAR = 1.4
const CLEAR_IN = 2.5
/**
 * And where the ground is read. Not one sample under the middle of the hull but
 * five: four at arm's length round it, which is the rim the ridge was coming up
 * through, and one a third of a second along the ship's own velocity — the same
 * third of a second the follow below lags by, so the climb starts as the slope
 * arrives instead of once it is already inside it.
 */
const FEEL = 2.2
const FEELERS = 4
const LOOK = 0.35

/**
 * And over the project islands, which the saucer used to fly across at its
 * sea hover — 45 cm over a plateau and straight through anything standing
 * proud of one: the plinths, the ramp, the berg. It reads their ground now,
 * `plateau()`, the board's own floor, and hovers `LOW` over it: almost on the
 * ground, lower than over the sea, which is the opposite of the isle's
 * `CLEAR` and on purpose — a saucer skimming a landmark is close enough to
 * take its tiles. Read over the hull's rim and a little ahead of it, like
 * the isle, so the rim never cuts a plinth's edge.
 *
 * `LOW_IN` is the height of ground over the sea across which it comes down
 * from its sea hover to `LOW`, so the beach is a descent and not a step.
 */
const LOW = 0.3
const LOW_IN = 0.25
/** The hull's radius as the props and the walls see it — the lights' ring. */
const SAUCER_R = 0.85
/** How far under the hull's origin its underside is: where the beam ends. */
const UNDERSIDE = 0.1
/** Seconds between two photographs of the saucer. Longer than the board's
 *  `SHUTTER_GAP`: a saucer can hang in front of the lens, and a sighting is
 *  one blurred frame, not a contact sheet. */
const UFO_GAP = 3
/** How fast it has to be going for the lens to notice it, units a second —
 *  passing, not parked. */
const UFO_PASS = 1.5

/** The lane it parts in the sea (`PART` in `Scenery.tsx`): a new point every
 *  `LANE_STEP` units, and a point's strength gone over `LANE_HEAL` seconds. */
const LANE_STEP = 2
const LANE_HEAL = 2.4

/**
 * Where the saucer is for everything it touches that is not this file: the
 * height of whatever is under it (sea, island or isle), its own height over
 * that, and whether it is the craft at all. `Saucer` reads the gap for the
 * beam's length, `Glow` the level for the light on the ground.
 */
export const UFO = { on: false, level: 0, gap: 0.9 }

/** Pieces of tile the beam took, waiting to be thrown — `Dust` drains it. */
const ZAPS: Zap[] = []

function islandFloor(x: number, z: number, vx: number, vz: number) {
  let h = plateau(x, z)
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2
    h = Math.max(h, plateau(x + Math.cos(a) * SAUCER_R, z + Math.sin(a) * SAUCER_R))
  }
  return Math.max(h, plateau(x + vx * LOOK, z + vz * LOOK))
}

/** The saucer's ride, as `clearance` was: the isle's, or the islands', the
 *  higher — over the hover, which `alt` adds. Zero at sea. */
function saucerRide(x: number, z: number, vx: number, vz: number, hover: number) {
  const pl = islandFloor(x, z, vx, vz)
  const w = THREE.MathUtils.smoothstep(pl, 0, LOW_IN)
  return Math.max(clearance(x, z, vx, vz), w * (pl + LOW - hover))
}

/**
 * How high the saucer wants to be above the plateau datum at an XZ, given the
 * velocity it is carrying. Zero at sea and zero over a landmark's flat top:
 * `ground()` is sea level everywhere but the isle, so every frame those two
 * ever had is arithmetically unchanged.
 */
function clearance(x: number, z: number, vx: number, vz: number) {
  let land = Math.max(0, ground(x, z) - GROUND)
  for (let i = 0; i < FEELERS; i++) {
    const a = (i / FEELERS) * Math.PI * 2
    land = Math.max(land, ground(x + Math.cos(a) * FEEL, z + Math.sin(a) * FEEL) - GROUND)
  }
  land = Math.max(land, ground(x + vx * LOOK, z + vz * LOOK) - GROUND)
  return land + CLEAR * THREE.MathUtils.smoothstep(land, 0, CLEAR_IN)
}

/** Saturating limit: `soft(v, m)` is v for small v and never leaves ±m. */
// The camera's two lags. Its height follows slowly, so the chop never moves it;
// its aim follows quickly, so a hull that has just been thrown three metres in
// the air is still in the middle of the frame. The gap between them is the
// tilt, and the tilt is what a jump looks like from behind.
/* ------------------------------------------------------------------ the cave
 *
 * The stair up the inside of the crag isle's spire. `src/stair.ts` is the
 * whole of it: a rail with a half-width, because a cave is two surfaces over
 * one XZ and `ground()` has room for one.
 *
 * What is here is the three places the flight controller has to know about it,
 * and there are deliberately only three. **Inside, the velocity is projected
 * onto the rail and written back** — so the yaw, the gait, the stride, the
 * step rate and the speed all come out of the code that was already there,
 * reading a velocity that happens to point along a corridor. Nothing below
 * knows he is underground except the altitude, the hillside read and the
 * camera, and each of those is one line.
 */

/** How far behind him the camera rides, in metres along the rail. Shorter than
 *  `CAM_OFFSET.z`: seven metres astern in a passage that turns this tightly is a
 *  camera inside a wall, and the corridor is what frames him here. */
const CAVE_BACK = 4.4

/** And how high above the floor, against `CAM_OFFSET.y`'s 2.4 over open water.
 *  The ceiling is `STAIR.head` up. */
const CAVE_EYE = 1.75

/** How much of the passage he may drift across, per second, per unit of
 *  sideways push. He is on a rail; this is the width of it. */
const CAVE_SWAY = 0.8

/** And how fast he is drawn back into the middle of it when a doorway has let
 *  him in off the centreline — metres a second. */
const CAVE_DRAW = 3

const CAM_RISE = 1.8
const CAM_AIM = 4

// The bounce. One spring driven by the ship's own acceleration — horizontal,
// vertical and any mix — read back as lean, pitch and suspension travel. The
// hull reacts; the flight path stays exactly as damped as it was, so changing
// how bouncy it looks never makes it harder to steer.
const SPRING = 55     // stiffness. sqrt(SPRING) is the wobble rate, ~1.2 Hz.
const DAMP = 8        // below 2*sqrt(SPRING) = overshoot. That overshoot is the bounce.
const LEAN = 0.55     // spring travel -> radians of roll / pitch. ~20 deg on a full reversal.
const SQUASH = 0.35   // spring travel -> metres of vertical give. ~0.12 m starting a climb.
// The altitude target is a step, so its derivative spikes by whatever the frame
// rate is. Capping the drive keeps the bounce bounded and the same at 30 or 144.
const JOLT = 60       // units/sec^2
/** Where the camera sits relative to the hull: `z` astern of it and `y` above,
 *  in the hull's own frame rather than the world's — the camera comes round
 *  behind the heading now, so +z is "behind" whichever way the ship is pointed
 *  rather than a fixed world direction. Its x is zero and `camYaw`'s arithmetic
 *  in the frame loop assumes it. Neither number changes when the camera turns,
 *  which is why the pitch below, and everything derived from it, is untouched. */
export const CAM_OFFSET = new THREE.Vector3(0, 2.4, 7.2) // flat enough to keep the horizon in frame
/**
 * Where the horizon lands, and the reason the number below is not decoration.
 *
 * The camera sits `CAM_OFFSET` behind the hull and `hover` above it — 1.5 up
 * over 7.2 back, so it looks down 11.77deg. It yaws, and that is exactly why
 * this still holds: swinging round behind the hull changes the bearing and not
 * the 7.2 or the 1.5, so the pitch, and the horizon it puts on the screen, are
 * the same at every heading. Only a change to the offset itself moves it. A perspective
 * frame is linear in tangents, so the horizon sits at tan(11.77) / tan(22.5) =
 * 0.503 of the half-height above centre, which is 24.85% of the way down the
 * frame. `--horizon` in `index.css` is that number, `SKY_TOP` in `Scenery.tsx`
 * is the sine of what is left above it, and the gradient behind the canvas is
 * the frame the canvas draws. Change the offset and all three move — which is
 * what the assert below is for, because two of the three are in other files and
 * one of them is CSS, where nothing can reach in and check.
 */
const HORIZON = 0.2485

if (import.meta.env.DEV) {
  const drop = CAM_OFFSET.y - 0.9 // the default `hover`; see the prop below
  const at = (1 - Math.tan(Math.atan(drop / CAM_OFFSET.z)) / Math.tan((45 / 2) * (Math.PI / 180))) / 2
  console.assert(
    Math.abs(at - HORIZON) < 0.002,
    `the camera puts the horizon at ${(at * 100).toFixed(2)}% of the frame, not ${(HORIZON * 100).toFixed(2)}% — ` +
      'update `--horizon` in index.css and `SKY_TOP` in Scenery.tsx to match, or the flight in from the front page steps at the cut',
  )
}

const CAM_LAG = 3.5

/**
 * How much of the frame the reading panel has, from the left and from the
 * bottom: `.world main` in `index.css`, which is a column down the one side on a
 * wide window and a sheet across the bottom on a narrow one or a phone. The wide
 * shot of an island (`wide` in `camera.ts`) is put in the middle of the rest.
 */
function panelOf(w: number): [left: number, low: number] {
  if (AIM_DOWN > 0 || w <= 864) return [0, 0.4]
  return [(Math.min(Math.max(w * 0.05, 20), 48) + Math.min(w * 0.46, 448)) / w, 0]
}

/**
 * The camera is never under the ground. Nothing needed this while the world was
 * sea and plateaus — the camera was 1.5 over anything the hull could be over —
 * and the isle's beach is steeper than the camera's pitch: 1.25 m over three
 * units of sand is 23deg, the camera looks down 11.8deg, so a man walking down
 * to the water had his camera in the beach behind him from the first step, and
 * the opening shot (see `spawn`) *is* that step. So: a floor, this far over the
 * ground under the camera's own position. `ground()` is sea level everywhere
 * but the isle, so away from it this costs one early reject a frame. Two
 * metres because the slope is planted: the ferns stand up to 2.4 m, and a
 * camera at 0.6 looked at the beach through one.
 */
const CAM_CLEAR = 2.0
/**
 * And what the floor does to the frame. Lifting the camera and still aiming at
 * the hull would tip the frame down, and on the beach that is the horizon at the
 * top edge and no sky — the cut from the front page, whose gradient puts the
 * horizon at `--horizon`, would step by a quarter of the screen. So the aim goes
 * *ahead* instead, along the camera's bearing, by exactly the run that keeps the
 * slope from the camera to the aim point what `CAM_OFFSET` makes it: the pitch
 * does not move, the horizon stays where `.stage` put it, and the hull
 * sits lower in the frame — which is the over-the-shoulder beach shot the
 * `.stage` is drawn as. Capped: 3 of lift is his feet on the bottom edge,
 * and the ridge's flanks can lift the camera more than that. Past it the frame
 * tips, which is what it would have done anyway, and the man stays in it. The
 * sand spawn lifts it 2.75.
 */
const CAM_LIFT = 3

/**
 * How far below the hull the camera aims, in world units. Zero everywhere the
 * panel is a column beside the world, and Phase 6's one change to the framing
 * where it is a sheet across the bottom of a phone: a ship the camera centres
 * in the viewport is a ship centred behind that sheet, and the visitor cannot
 * see the thing they are steering.
 *
 * Aiming low tips the camera down, which lifts the ship — about 18% of the
 * screen at this distance and field of view — into the band above the panel,
 * and brings the landmarks it is flying at up with it. `CAM_OFFSET` is
 * untouched, so no approach distance and no proximity radius moves; what
 * changes is where the frame is pointed, and it costs sky at the top.
 */
const AIM_DOWN = window.matchMedia('(pointer: coarse)').matches ? 1.15 : 0

/**
 * Where the hull is this frame, and how fast. Written once per frame, read by
 * `Particles`, which spawns spray under the saucer and so has to know both —
 * the position to put it, and the velocity to trail it.
 *
 * A module-level object rather than a ref, because a ref means lifting the
 * ship's state into `Scene` and threading it through a component that has no
 * other interest in it. `CAM_OFFSET` above is exported for the same kind of
 * reason. Nothing writes to this but the frame loop below.
 */
export const SHIP = {
  pos: new THREE.Vector3(), vel: new THREE.Vector3(), sea: 0, saucer: false,
  /** The surfer with his soles on the ground, on foot: what leaves prints. */
  walking: false,
  /** Up the stair in the crag. */
  inside: false,
  /** How many times a foot of his has come down, on foot; and where the last one did,
   *  from him: `x` to his side and `z` ahead. Counted off the clip (`afoot`), so what is
   *  heard and what is printed is what is seen. */
  falls: 0,
  fall: { x: 0, z: 0 },
  /** How hard he has just come down, fading. */
  slam: 0,
  /** Under the lip of the reef break. */
  tube: false,
  /** Looking through the telescope, and at which island: '' between two, null not. */
  spying: null as string | null,
}

/** Which way the input points on the ice, as a unit vector — `glide`'s. */
const _want = { x: 0, z: 0 }

/**
 * The iceberg's two numbers that are about the craft rather than the berg.
 * `ARRIVE`: how much of his speed riding up onto it counts as a fall — at
 * cruise, about a third of a hard landing, so coming up the shore fast is a
 * dip you can see and coming up it slowly is nothing. `BOAT_LEAN`: how hard a
 * hull kept against its side leans it, per second, on top of the first bump.
 */
const ARRIVE = 0.35
const BOAT_LEAN = 1.2

/** The board as `plateau.ts` sees it, filled once a frame — see `SIT`. */
/** What stands in open water, which the boat can get to as well (`Offing.tsx`). */
const AT_SEA = new Set(['light', 'sloop', 'bell', 'crags-palm-isle', 'crags-crag-isle'])
const _board: Board = {
  x: 0, y: 0, z: 0, yaw: 0, vx: 0, vz: 0, spin: 0, len: BOARD.len, r: BOARD.r, m: RIDER_MASS,
}
/** And the saucer, which is a disc: a capsule with no length. Twice his
 *  weight, so a table it runs into goes where it is pushed. `y` is the ground
 *  under it rather than the hull — it hovers `LOW` over what it would hit. */
const _saucer: Board = {
  x: 0, y: 0, z: 0, yaw: 0, vx: 0, vz: 0, spin: 0, len: 0.01, r: SAUCER_R, m: RIDER_MASS * 2,
}
const _beam: Beam = { x: 0, z: 0, y: 0 }
/** And what a prop stands on: the island's ground and the sea, at this
 *  frame's clock. The swell is `Scenery`'s, so a tile in the lagoon bobs on
 *  the water the visitor can see. */
const _terrain = { t: 0 }
const _here = { land: 0, water: 0 }
const terrain: Terrain = (wx, wz) => {
  _here.land = plateau(wx, wz)
  _here.water = swell(wx, wz, _terrain.t).y
  return _here
}

/**
 * The same hull, as the vec2 the landmarks' shaders measure an approach from.
 * They used to recover it by subtracting a constant `CAM_OFFSET` from the
 * camera, which stopped being a constant the moment the camera started turning
 * with the ship. One uniform, written in the same block of the frame loop as
 * `SHIP` above, and it is a smaller thing to read than the subtraction was.
 */
export const SHIP_XZ = uniform(new THREE.Vector2())

/**
 * What the rider is riding, as thirteen numbers a frame — eight about the hull
 * under him and five about not being on it. `Surfer` reads them and nothing
 * else does, which is why they are module-local where `SHIP` above is
 * exported — same reason, one file smaller.
 *
 * They are the whole interface between the physics and the man on the board.
 * There is no clip, no state machine and no animation graph: every joint below
 * is a sum of these, so the rider is *reacting* rather than playing back, and a
 * jump he has never taken before still lands. The walk is the same claim on
 * land: the phase is distance travelled, not a clip, so he cannot walk faster
 * than he is moving and he cannot moonwalk out of a stop.
 *
 * The last three are the important ones and they are the reason the first pass
 * read as a figurine with joints. The rider is a child of `body`, so the hull's
 * bank and its pitch are *already* applied to him by the scene graph — which
 * means a board heeled thirty degrees to a wave face rolled the man thirty
 * degrees with it, head and all. That is not what a person does. A person keeps
 * his head where the horizon is and spends the difference in his ankles, his
 * knees and his hips.
 *
 * So the hull's attitude arrives split in two. `tilt` and `slope` are the
 * water's share and `ride` takes nearly all of it back out; `bank` is the
 * craft's own lean into a turn, which is a decision the visitor made and which
 * he should mostly *go with* — a rider who stood upright through a carve would
 * read as a passenger. Nearly all of one and a third of the other, out of the
 * same joints. `heave` is the same idea one derivative up: the sea pushing the
 * deck at him, which a standing person meets by getting shorter.
 *
 * `turn`, `push`, `tilt`, `slope` and `heave` are signed; the rest are not. The
 * eight are smoothed here rather than at the joints, because a body's own lag is
 * one lag and not seventeen — and here that lag is doing real work: the board
 * snaps to the wave and the man arrives a tenth of a second later, which is
 * most of what absorbing a shock looks like from outside.
 */
const RIDE = {
  speed: 0, // 0 at rest, 1 at cruise. Boost pushes it past 1; nothing clamps it down.
  turn: -0, // -1 to 1, the heading's rate. Positive is round toward his open side.
  air: 0,   // 1 with the board clear of the water
  slam: 0,  // a landing, decaying. Set by the impact, spent over about a third of a second.
  push: 0,  // -1 to 1: leaning back under acceleration, forward under the brake
  tilt: 0,  // radians: how far the water has the deck heeled across, the turn's bank excluded
  slope: 0, // radians: and how far it has it pitched fore and aft
  bank: 0,  // radians: and how far the *craft's* own lean into a turn has it over
  heave: 0, // -1 to 1: the deck's vertical acceleration, over `SHOCK`
  // And the ones that are only about being off it — see `beach.ts`. They are
  // zero on every frame he is riding, which is every frame the world had
  // before the beach, so the pose above is untouched by their arrival.
  land: 0,   // 0 on the board, 1 on foot, ramped over `BEACH` seconds
  pace: 0,   // how fast he is going over the ground, units/sec: what the clips are played by
  lift: 0,   // off the ground on foot, the vertical speed over the launch speed: +1 leaving, -1 arriving
  rise: 0,   // the ground's slope along his heading, and across it: what puts
  cant: 0,   // one foot higher than the other on a hillside
  // And one for being on a project island: 1 with the plateau under the
  // board instead of the sea. The wake reads it — there is no water to
  // leave one in — and nothing about the pose does, because he is riding.
  dry: 0,
  // And for having sat down (`seat.ts`): how far, how high what he is on is over
  // his feet, and which side of him the board is lying.
  // How far into the barrel he is (`barrel.ts`), which he crouches for.
  tube: 0,
  sit: 0, seat: 0.4, aside: 1, fore: 0.2, hung: false,
}

// The islands' seats: the chairs in the shade by the board, and the hammock, at the
// end of it nobody is in.
for (const l of LANDMARKS) for (const i of habitat(l).items) {
  if (i.kind !== 'chair' && i.kind !== 'hammock') continue
  const rot = landmarkYaw(l), c = Math.cos(rot), s = Math.sin(rot)
  const along = i.kind === 'hammock' ? 0.82 : 0
  const x = i.x + Math.cos(i.yaw) * along, z = i.z - Math.sin(i.yaw) * along
  SEATS.push({
    x: l.pos[0] + x * c + z * s, z: l.pos[2] - x * s + z * c, yaw: rot + i.yaw,
    ...(along ? { h: 1.35 - 0.82 * (1 - (along / SLING) ** 2) + 0.02, side: 0.75, fore: 1.25, round: 1.7, hung: true } : { h: 0.47, side: 0.85, round: 1.5 }),
  })
}
/**
 * The trick he is doing, for the two that draw it (`trick.ts`): `Surfer` turns
 * him and the board by `turn`, `ride` folds him up by `tuck`. Both are 0 in
 * every frame without one. Not in `RIDE`, because it is not something the hull
 * did to him, and not smoothed, because where a somersault is up to is exact.
 */
const TRICK: { kind: Trick['kind']; turn: number; tuck: number } = { kind: 'air', turn: 0, tuck: 0 }
/** What `RIDE.heave` is 1 at, units/sec^2. A hull settling onto calm water runs
 *  a few of these; a roller taken at full sail is well over it and clamps. */
const SHOCK = 25
/** The yaw rate a full carve reaches, radians/sec — what `RIDE.turn` is 1 at. */
const CARVE = 2.2
/** How fast the body answers a change in any of the eight. A person is not a
 *  spring here: this is reaction time, and 9 is about 110 ms of it. */
const REACT = 9

const REDUCED = window.matchMedia('(prefers-reduced-motion: reduce)').matches
// Invariant 6: the ship still responds, it just does not oscillate about it.
const DAMPING = REDUCED ? 2 * Math.sqrt(SPRING) : DAMP

/**
 * How the camera comes round behind the hull.
 *
 * It chases `yaw` — the heading, not the roll — and it spends the chase out of
 * *distance travelled* rather than out of the clock. Changing direction is not
 * by itself a reason to move the camera: the hull swings round under it and
 * the frame holds still, and the camera only comes round as the craft actually
 * gets somewhere in the new direction. Turn on the spot, lean on a coastline,
 * slide off a roller — the view stays where it was.
 *
 * The cap is still the part that matters, and it is per unit now: steering is
 * measured against where the camera points, so a held sideways push turns the
 * ship, which turns the camera, which re-aims the push. That loop is what a
 * sustained sideways hold is *for* — it carves a circle rather than sliding
 * across the frame — and 0.20 rad a unit makes that circle 5 units in radius
 * at *every* speed, cruise and boost alike.
 *
 * Retuned from 0.18 and 0.09 on Seb's eye, which is the lever the first pass
 * wrote down for exactly this. At those numbers a quarter turn cost 17 units
 * of ground — on foot, at 2.7 units a second, six seconds of walking and a
 * couple of changes of direction before the frame agreed. The cap is doubled,
 * which halves the carve to about a landmark's own radius and brings the
 * quarter turn down to eight units, and the lag is raised with it: it e-folds
 * over 2.2 units rather than 5.6, so the camera answers a turn instead of
 * arriving after it. Both are still per unit, so all of that holds at a walk
 * and under boost alike. `docs/STATUS.md`, "The camera comes round sooner".
 *
 * `CAM_SWING_SPIN` is the one number still in seconds and it is a ceiling, not
 * a lag. 0.20 a unit at full boost is 3.6 rad/s, which is a world revolving
 * about the hull; 1.7 holds it to something a head can follow, and it binds
 * nowhere at or below cruise, where the per-unit cap is what should govern.
 *
 * Invariant 6: a rotating world is the one thing on this page that can make
 * somebody ill, so a visitor who asked for less motion keeps the camera they
 * had — 0.048 and 0.022 are untouched by this retune, which leaves the reduced
 * swing about a ninth of the full one rather than a quarter.
 */
const CAM_SWING = REDUCED ? 0.048 : 0.45     // per unit advanced: e-folds over 2.2
const CAM_SWING_MAX = REDUCED ? 0.022 : 0.20 // rad per unit advanced
const CAM_SWING_SPIN = REDUCED ? 0.22 : 1.7  // rad/sec, whatever the speed

const _target = new THREE.Vector3()
const _cam = new THREE.Vector3()
const _look = new THREE.Vector3()
const _wide = { x: 0, y: 0, z: 0, ax: 0, ay: 0, az: 0 }
const _accel = new THREE.Vector3()

/** Read once, and gone from the store when it is. */
const KEPT = placeKept()

/** `spawn()`, or under `?debug&turn` (`device.ts`) off the beach and
 *  looking back at the isle — the one view of it a screenshot can get. */
function startAt(ashore: boolean): { x: number; z: number; yaw: number; ashore?: boolean } {
  // Where he was, if the page was loaded again to change how it is drawn (`hd.ts`).
  if (KEPT) return KEPT
  if (!TURN_AROUND) return spawn(ashore)
  const s = spawn(false)
  return { ...s, yaw: s.yaw + Math.PI }
}

export function Ship({ hover = 0.9, enabled, model, slug, onNear }: {
  hover?: number
  /** False on every route with no world showing. The ship stops reading keys. */
  enabled: boolean
  /** Which craft the visitor picked in the menu. One flight controller for all
   *  three: anything that floats is the same ship with its altitude pinned to
   *  the sea, a coastline it cannot cross, and a bigger circle to call arrival.
   *  What separates the boat from the surfer is `AGILITY` and `CRAFT_WATER`. */
  model: ShipModel
  /** The case study the URL is showing — the URL is the state, and this is the
   *  ship's copy of it. Null on the home page. */
  slug: string | null
  onNear: (slug: string | null) => void
}) {
  const rig = useRef<THREE.Group>(null!)   // position + yaw
  const body = useRef<THREE.Group>(null!)  // bob + roll
  const vel = useRef(new THREE.Vector3())
  /**
   * Where the world begins, and it is read once: the isle's beach, facing the
   * sea and the three islands across it, with the camera astern — the shot the
   * `.stage` is drawn as, and what the front page flies into. The surfer stands
   * on the sand with the board under his arm and *runs*, on his own, into the
   * water, and is riding by the time the visitor touches a key (`dash` below).
   * A craft that cannot walk starts where that run ends, on the water, and so
   * does the surfer for a visitor who asked for less motion — invariant 6: the
   * change of mode is instant for them already, and a sprint nobody pressed
   * for is the choreography they asked not to watch.
   *
   * `model` is read once, deliberately: the ship mounts once (invariant 3) and
   * this is its spawn, not its state. Switching craft in the menu later does
   * not move anything, the same as the deep link below.
   */
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const start = useMemo(() => startAt(model === 'surfer' && !REDUCED), [])
  // Pointed the way the camera looks, not the way it sits: the camera is astern
  // of the heading, so a hull spawned facing the island would put the camera on
  // the far side of it, looking back at the sea over a hill. `spawn` faces the
  // water, so the first press of W walks him into it rather than turning him
  // round first.
  const yaw = useRef(start.yaw)
  const near = useRef<string | null>(null)
  // The saucer's hover, and nothing for anything that floats — it starts at
  // its own altitude rather than decaying to it. It was `hover` for every
  // craft, which put a hull 0.9 m in the air on its first frame and let it sink
  // for most of a second, camera and all; on a sea spawn that was nearly
  // invisible, and on the sand spawn it was a man lowered onto the beach.
  const alt = useRef(model === 'saucer' ? hover : 0)
  const altVel = useRef(0)
  // What the craft is standing on, as a world Y rather than an offset: the one
  // value the camera follows for every craft. For a hull it is the buoyancy
  // spring's, written by it and by gravity; for the saucer it is the ground
  // under it, lagged by `FOLLOW`. One value and not two because it is the same
  // question — how high is the thing the craft is riding — and the camera
  // should not have to ask it twice.
  const hull = useRef(0)
  const hullVel = useRef(0)
  // The saucer's lane: four points, x, z and the time each was left, newest
  // first — a time under zero is a point not yet laid. See `PART`.
  const trail = useRef(new Float32Array(12).fill(-1))
  const lastSurface = useRef(0)
  const wet = useRef(1)   // 1 in the water, 0 in the air, smoothed between
  const flew = useRef(false) // last frame's answer, so leaving and landing are events
  // The iceberg (`berg.ts`): last frame's answers to "is the board on its ice
  // shore", "is it standing on the berg at all", and "is the boat against it".
  const iced = useRef(false)
  const onBerg = useRef(false)
  /** Whether a question is being asked at RAG Lab's cabinet. */
  const ragNear = useRef(false)
  const bump = useRef(false)
  const bergLoad = useRef(false)
  // Where the camera is round the hull, chasing `yaw` — see `CAM_SWING`. Its
  // own value rather than `yaw` read late, because the lag between the two *is*
  // the turn, and steering is measured against this one.
  const camYaw = useRef(start.yaw)
  const lastYaw = useRef(start.yaw) // last frame's heading, for `RIDE.turn`
  const camY = useRef(0)  // the camera's lagged share of the hull's rise
  const aimY = useRef(0)  // and the faster one it points at
  const reset = useRef(true) // next frame: sit the hull on the water, do not fall to it
  /**
   * Where he is on the stair, in metres of going from the doorway — or null,
   * which is everywhere else in the world and almost always.
   *
   * A number and not a boolean because the rail is a length: his position, his
   * heading, the floor under him and the camera behind him are all `stairAt`
   * of this one value.
   */
  const caveS = useRef<number | null>(null)
  // On Tablo's rail: where on it, and the height and yaw it gives him this
  // frame — see `TABLO_RAIL` below. Null off it, which is nearly always.
  const grind = useRef<Grind | null>(null)
  const railY = useRef(0)
  const railVy = useRef(0)
  const railYaw = useRef(0)
  /** And how far across the passage, in metres either side of the centreline. */
  const caveLat = useRef(0)
  /**
   * Which way he faces on the rail, with a deadband — true is back down it.
   *
   * On the rail his heading is the rail's, and the rail's heading comes out of
   * the sign of how hard he is pushing along it. Without a deadband a push a
   * hair either side of sideways flips him a hundred and eighty degrees, and
   * the place that happens is the top, where the balcony swings sixty degrees
   * from tangential to radial in two and a half metres. He spun on the spot.
   */
  const caveBack = useRef(false)
  /** Where the rail says he should be looking, which is not always where he is
   *  going: standing still in a corridor, a man faces up it. */
  const caveFace = useRef(0)
  /** Seconds before a door will take him again. Stepping out of one puts him
   *  within its reach, facing the way he came out — and `reach` is wide now. */
  const caveWait = useRef(0)
  // 0 riding, 1 walking — `ashore` in `beach.ts`. 1 from the first frame on
  // the sand spawn, or the first second and a quarter of the world would be
  // him standing on his board on the beach, picking it up.
  const beached = useRef(model === 'surfer' && (KEPT ? KEPT.ashore : !REDUCED) ? 1 : 0)
  /**
   * The opening run: from the sand spawn, straight down the beach into the
   * sea, at a sprint, until he is riding. Scripted input and nothing else —
   * written into the same `move` and `boost` the keys write, so the run, the
   * board going down and the ride out are the walk-in the visitor could have
   * done, with nothing in the controller that knows it was not them.
   *
   * It waits for the man: the rider is a file with its own `Suspense`, and a
   * run that started before he arrived would be a board sprinting down a
   * beach on its own (`ready`). It ends the moment the board is down, or the
   * moment the visitor touches anything — a key during the run takes over
   * from wherever he is, on foot or on the board, and the run never comes
   * back. A deep link is a teleport to the water and cancels it the same way.
   */
  const dash = useRef(beached.current > 0 && !KEPT)
  const ready = useRef(false) // the rider's file has arrived — `Rider` says so
  const onRider = useCallback(() => { ready.current = true }, [])
  const groundY = useRef(0)  // the sand under his feet — `follow` in `beach.ts`
  const hop = useRef(0)      // how far off the sand a jump has him, and how fast
  const hopVel = useRef(0)
  /** The count of Space presses last frame — `taps` in `useInput`. Null until
   *  the first frame, so presses from before this craft was picked are not
   *  one now. */
  const seenTaps = useRef<number | null>(null)
  /** A trick pressed for and not yet picked: the push has happened, and which
   *  trick it is waits on whether the finger flicks (`SETTLE`). */
  const pending = useRef<{ n: number; afoot: boolean; at: number } | null>(null)
  const overSand = useRef(false)  // in the air off the water, above the sand
  /** In the air on the board's own arc — off the water, a crest, the ramp, the
   *  rail — and not come down yet, whatever is under him and however far he has
   *  got off it. A hop on foot is not this: that is `hop`. */
  const arcing = useRef(false)
  // The second jump (`trick.ts`): the trick under way, whether this time in
  // the air has had its one, and how many there have been, which picks the next.
  const trick = useRef<Trick | null>(null)
  const spent = useRef(false)
  const tricks = useRef(0)
  const lastVel = useRef(new THREE.Vector3()) // for acceleration; velocity is damped, not raw input
  const spring = useRef(new THREE.Vector3())
  const springVel = useRef(new THREE.Vector3())
  // True on the first frame as well as after a deep link: the camera starts
  // wherever `Scene` parked it, and a lag of 3.5 turns that into a second of
  // swooping into position — which is a camera move the visitor did not ask
  // for, over the cut from a page whose horizon was already in the right place.
  // Arriving at a big island (`stepPan` in `camera.ts`): the pan, which of
  // `VISTAS` he is at, and where the follow camera is meanwhile. That one goes
  // on following underneath, so there is always somewhere right to come home to.
  const pan = useRef<Pan | null>(null)
  /** Where he is sitting, and for how long. */
  const sit = useRef(makeSit())
  const satFor = useRef(0)
  const shot = useRef({ eye: new THREE.Vector3(), look: new THREE.Vector3(), up: new THREE.Vector3(0, 1, 0), core: new THREE.Vector3() })
  const spy = useRef(makeSpy())
  /** The ride in the big wave (`barrel.ts`), and where the camera was when it began. */
  const barrel = useRef({ ...RIDE_IN }).current
  const entry = useRef(new THREE.Vector3())
  const entryQ = useRef(new THREE.Quaternion())
  const held = useRef(new THREE.Quaternion())
  const smallK = useRef(0)
  const wasAlone = useRef(false)
  /** Fallen, and come up again. */
  const risen = useRef(false)
  useEffect(() => () => document.documentElement.classList.remove('barrel'), [])
  const vista = useRef(-1)
  const began = useRef(false) // a frame has been seen: what he is at now, he was put at
  const chase = useRef(new THREE.Vector3())
  const snap = useRef(true) // next frame: place the camera, do not chase it
  const input = useInput(enabled)
  // Everything below asks "does it float", not "is it the boat" — the surfer
  // does the same thing in the same water, with its own column of numbers.
  const floats = model !== 'saucer'
  const agile = AGILITY[model]
  const water = model === 'surfer' ? CRAFT_WATER.surfer : CRAFT_WATER.boat

  /**
   * Deep link, or a click in the world's own project list: put the ship beside
   * the landmark the URL names, facing it. A layout effect, so it lands before
   * the first frame and the very next proximity read already agrees with the
   * URL it came from — otherwise the panel a visitor followed a link to read
   * closes itself one frame later.
   *
   * Skipped when the ship is the reason the URL says what it says: a proximity
   * push must never yank the ship back to the waypoint it just flew past. The
   * reverse — the URL going home while the ship is still parked — leaves it
   * parked, because closing a panel is not a request to be moved.
   */
  useLayoutEffect(() => {
    const l = landmarkOf(slug)
    if (!l || near.current === l.slug) return
    rig.current.position.set(l.waypoint[0], 0, l.waypoint[2])
    // Every waypoint is inside its own island, which is fine for something that
    // flies and is dry land for something that floats. The same push that keeps
    // the boat off a coast puts the deep link on the water — onto the mooring
    // circle exactly, which `world.ts` asserts is inside the circle that opens
    // the panel. `floats` is read here and deliberately not a dependency: this
    // effect answers the URL changing, and changing a setting in the menu is
    // not a reason to pick the ship up and move it. True for the surfer too:
    // both floating craft are held off the same coastline.
    if (floats) offshore(rig.current.position)
    // From where it actually ended up, not from the waypoint it was aimed at.
    const p = rig.current.position
    yaw.current = Math.atan2(l.pos[0] - p.x, l.pos[2] - p.z)
    rig.current.rotation.y = yaw.current
    vel.current.set(0, 0, 0)
    lastVel.current.set(0, 0, 0)
    spring.current.set(0, 0, 0)
    springVel.current.set(0, 0, 0)
    reset.current = true
    // And the lane does not stretch from where it was to where it is now.
    trail.current.fill(-1)
    // A deep link is a teleport and not a walk: every waypoint is out at sea,
    // so arriving at one is arriving on the board, however he left.
    beached.current = 0
    dash.current = false
    grind.current = null
    trick.current = null
    near.current = l.slug
    snap.current = true
    // `floats` is read above and is deliberately not a dependency — see the
    // note beside it. Nothing here goes stale: the effect only runs on a URL
    // change, and at that point it is whatever this render says it is.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slug])

  // Asked where he is, by whoever is about to load the page again.
  useEffect(() => {
    const tell = (e: Event) => {
      const p = rig.current.position
      ;(e as CustomEvent<{ at?: Place }>).detail.at = { x: p.x, z: p.z, yaw: yaw.current, ashore: beached.current > 0.5 }
    }
    window.addEventListener(WHERE, tell)
    return () => window.removeEventListener(WHERE, tell)
  }, [])

  // Development: `__put(x, z, yaw, ashore)` stands him there, for `tools/poses.py`.
  const put = useRef<[number, number, number, number] | null>(null)
  useEffect(() => {
    if (!import.meta.env.DEV) return
    ;(window as unknown as { __put: (x: number, z: number, yaw: number, ashore: number) => void }).__put =
      (x, z, y, a) => { put.current = [x, z, y, a] }
  }, [])

  // Moved somewhere else, or put in another craft, in the middle of the wave: it
  // lets go of him, and of the clock.
  useLayoutEffect(() => () => {
    if (barrel.mode === 'off') return
    barrel.mode = 'off'
    PACE.k = 1
    RUSH.value = 0
    smallK.current = 0
    body.current?.scale.setScalar(1)
    body.current?.rotation.set(0, 0, 0)
    reset.current = snap.current = true
  }, [slug, model, barrel])

  useFrame((state, delta) => {
    if (import.meta.env.DEV && put.current) {
      const [x, z, y, a] = put.current
      put.current = null
      rig.current.position.set(x, 0, z)
      yaw.current = camYaw.current = y
      vel.current.set(0, 0, 0)
      beached.current = a
      dash.current = false
      grind.current = null
      sit.current = makeSit()
      reset.current = snap.current = true
    }
    // Floored as well as capped: a backgrounded tab returns with a huge delta, and
    // two frames inside one clock tick give delta 0 — which the acceleration
    // divides by, and one NaN frame hides the ship for the rest of the session.
    const dt = THREE.MathUtils.clamp(delta, 1 / 240, 0.05)
    const g = rig.current
    // Last frame's hits have been heard. `Sound` runs after this in the same
    // frame, so whatever is pushed below is what it plays.
    HITS.length = 0

    // Coming ashore, and it is read before anything else because it decides how
    // fast he is going: the speed below is his on the board or his on foot, and
    // this is the ramp between them. Last frame's position, deliberately —
    // nothing here is worth reordering the frame for.
    const walks = model === 'surfer'
    if (!walks) iced.current = false
    // How long the change ashore has, when it has to be quicker than the
    // beach's own second and a quarter: a hull in the air over the sand lands
    // when its arc meets it, and the pickup has to be done by then — so it is
    // given the time the fall has left, out of last frame's arc.
    const groundHere = footing(g.position.x, g.position.z)
    const drop = Math.max(hull.current - (groundHere - FOOT_DROP), 0)
    // Off it by a hand, or the hill has come up to him and he is on it.
    const high = walks && arcing.current && drop > 0.05
    const within = high
      ? (hullVel.current + Math.sqrt(hullVel.current * hullVel.current + 2 * GRAV * drop)) / GRAV
      : BEACH
    // What he walks on is `footing`, and whether he does is `stride`: the
    // same thing, but for the parts of the project islands the board keeps —
    // and the rail, wherever he is on it.
    const strideHere = grind.current ? 0 : stride(g.position.x, g.position.z)
    // Sat down, he stays ashore: a chair may be lower on the beach than he gets off at.
    beached.current = !walks ? 0 : sit.current.at >= 0 ? 1 : ashore(beached.current, strideHere, dt, REDUCED, within, high)
    const afoot = beached.current
    if (afoot <= 0) overSand.current = false

    // Space. The saucer's is a *held* climb to a ceiling — one damped value,
    // nothing to time and nothing to land on — and this is the opposite: an
    // edge, once, and then a ballistic arc. So they read the same key and only
    // one of them reads it this way: a count of presses (`taps`), so a tap that
    // went down and up between two frames is still a jump.
    //
    // The surfer alone, and the argument is not that he is the newest craft: a
    // person can jump and a hull cannot. It is the one craft in this world that
    // is a body rather than a boat.
    let tapped = seenTaps.current !== null && input.taps !== seenTaps.current
    seenTaps.current = input.taps
    // Sat down, any of it is only getting up.
    const asked = input.move.x !== 0 || input.move.y !== 0 || input.boost || input.ascend || tapped
    const wasSat = sit.current.at >= 0
    stepSit(sit.current, SEATS, dt, g.position.x, g.position.z, yaw.current,
      Math.hypot(vel.current.x, vel.current.z), asked || dash.current,
      walks && afoot >= 1 && !arcing.current && hop.current <= 0 && caveS.current === null, REDUCED)
    // And at the telescope, any of it is only looking up.
    const spying = spy.current.on
    stepSpy(spy.current, dt, g.position.x, g.position.z, Math.hypot(vel.current.x, vel.current.z), asked || dash.current,
      walks && afoot >= 1 && !arcing.current && hop.current <= 0 && caveS.current === null, REDUCED)
    if (wasSat || spying || barrel.mode !== 'off') tapped = false
    const jump = walks && tapped
    // The same press, until something has used it: the one that takes him off
    // Tablo's rail has him in the air already, and is not his second.
    let press = jump

    // Movement is measured against where the camera points, not against the
    // world: forward is into the screen and right is right, at every heading,
    // which is the whole reason the camera turns at all. It is the loop the
    // fixed camera was avoiding — steer left, the ship turns, the camera comes
    // round, and left is somewhere else — and `CAM_SWING_MAX` is what bounds
    // it. Held sideways it carves; tapped, it turns and settles.
    //
    // The hull's own frame. Up here rather than beside the bounce spring it also
    // serves, because the sea below reads a wave's slope in it first.
    const sy = Math.sin(yaw.current) // `sin` is TSL's, imported above
    const cy = Math.cos(yaw.current)

    // The opening run — see `dash`. Full ahead and boost, which on foot is the
    // sprint; the boost comes off the moment the board starts going down, so
    // the ride out is at cruise rather than at full sail. `afoot` reaching 0
    // is the board down and him on it, which is the end of it; `afoot` 0 on
    // any other craft is the first frame, which is why `dash` is never set for
    // one — and a craft picked in the menu mid-run ends it the same way.
    let moveX = input.move.x
    let moveY = input.move.y
    let boost = input.boost
    const push = moveX
    if (sit.current.at >= 0 || spying || barrel.mode !== 'off') { moveX = moveY = 0; boost = false }
    if (dash.current) {
      const taken = moveX !== 0 || moveY !== 0 || boost || input.ascend || tapped
      if (taken || afoot <= 0) dash.current = false
      else if (ready.current && STAGE.open) {
        moveX = 0
        moveY = 1
        boost = afoot >= 1
      }
    }

    // Last frame's bearing, deliberately: the camera has not turned yet this
    // frame, and steering against a camera that moves inside the same tick is
    // the loop above with the lag taken out of it.
    steer(moveX, moveY, camYaw.current, _target)
    _target.y = 0
    _target.multiplyScalar((boost ? SPEED * BOOST : SPEED) *
      (agile.speed + (WALK_SPEED - agile.speed) * afoot))
    if (iced.current) {
      // On the berg's ice shore there is nothing to push against. The glide
      // keeps the velocity it came on with, the slope of the ice pulls it
      // downhill — which is the berg's tilt as much as the shore's own fall —
      // and the input does not steer it: it turns the board (see `heading`
      // below) and, only for a man nearly stopped, gives a faint skate so
      // the ice is never a trap. `glide` in `berg.ts`, held by its check.
      const len = Math.hypot(_target.x, _target.z)
      _want.x = len > 1e-6 ? _target.x / len : 0
      _want.z = len > 1e-6 ? _target.z / len : 0
      const e = 0.05
      const px = g.position.x
      const pz = g.position.z
      glide(vel.current, _want,
        (plateau(px + e, pz) - plateau(px - e, pz)) / (2 * e),
        (plateau(px, pz + e) - plateau(px, pz - e)) / (2 * e), GRAV, dt)
    } else {
      vel.current.lerp(_target, 1 - Math.exp(-ACCEL * dt))
    }

    if (caveS.current !== null) {
      // Inside the stair. The wish is whatever the keys and the camera say it
      // is; what he gets is its component along the rail, and a little of its
      // component across. Then the rail's own direction is written BACK into
      // `vel` — so the yaw below turns him up the passage, the gait reads the
      // pace he is actually making, and none of it needed a second case.
      const here = stairAt(caveS.current)
      const fx = Math.sin(here.yaw)
      const fz = Math.cos(here.yaw)
      const along = vel.current.x * fx + vel.current.z * fz
      const across = vel.current.x * fz - vel.current.z * fx
      // Which way he is facing, with the deadband — see `caveBack`.
      if (along > 0.45) caveBack.current = false
      else if (along < -0.45) caveBack.current = true
      caveLat.current += across * CAVE_SWAY * dt
      // Drawn back inside the passage rather than snapped to it: on the frame
      // he comes through a door he may be a metre wide of the centreline.
      const over = Math.abs(caveLat.current) - STAIR_LATERAL
      if (over > 0) {
        caveLat.current -= Math.sign(caveLat.current) * Math.min(over, CAVE_DRAW * dt)
      }
      const want = caveS.current + along * dt
      const len = stairLength()
      if (want <= 0 && along < 0) {
        // Back out onto the strand. He leaves facing out, a step clear of the
        // door, and the ground he lands on is the sand the door opens onto —
        // `stair.check.ts` asserts those are the same height, so there is no
        // step to hand him down.
        caveS.current = null
        caveLat.current = 0
        caveWait.current = 0.7
        snap.current = true
        g.position.x = here.x - fx * 1.1
        g.position.z = here.z - fz * 1.1
      } else if (want >= len && along > 0) {
        // And off the doorstep into the garden, which is level with it.
        caveS.current = null
        caveLat.current = 0
        caveWait.current = 0.7
        // A cut and not a lerp: the camera is inside a mountain and the one it
        // is handing to is seven metres astern of a man in a garden. Whatever
        // route it would take between those two runs through the rock.
        snap.current = true
        const off = stairStepOff()
        g.position.x = off.x
        g.position.z = off.z
      } else {
        caveS.current = THREE.MathUtils.clamp(want, 0, len)
        const at = stairAt(caveS.current)
        const ax = Math.sin(at.yaw)
        const az = Math.cos(at.yaw)
        g.position.x = at.x + az * caveLat.current
        g.position.z = at.z - ax * caveLat.current
        vel.current.set(ax * along, 0, az * along)
        caveFace.current = at.yaw + (caveBack.current ? Math.PI : 0)
        // And the frame he steers in is the rail's, not a camera chasing him
        // round a corner. In a corridor the camera is on rails too, so "ahead"
        // should mean "up the passage" on every frame — the lag that makes a
        // follow camera feel like a camera makes a tunnel feel like a fight.
        camYaw.current = at.yaw
      }
    } else {
      const wasX = g.position.x
      const wasZ = g.position.z
      // On Tablo's rail he goes where it goes. The keys do not move him —
      // across the rail they choose at the next fork, and Shift is the boost
      // it is on the water — and Space is the way off: the grind's own
      // vertical plus a pop, so leaving it is a jump.
      if (grind.current && (!walks || !TABLO_RAIL)) grind.current = null
      if (grind.current && TABLO_RAIL) {
        if (jump) {
          press = false
          grind.current = null
          hullVel.current = railVy.current + GRIND.pop
          flew.current = true
        } else {
          const passed: number[] = []
          const r = stepGrind(grind.current, dt, moveX, passed, boost)
          const { cx, cz, c, s: sn } = TABLO_RAIL
          g.position.x = cx + r.x * c + r.z * sn
          g.position.z = cz - r.x * sn + r.z * c
          const wtx = r.tx * c + r.tz * sn
          const wtz = -r.tx * sn + r.tz * c
          vel.current.set(wtx * grind.current.v, 0, wtz * grind.current.v)
          railY.current = GROUND + r.y + RAIL_SIT
          railVy.current = r.vy
          railYaw.current = Math.atan2(wtx, wtz)
          for (const a of passed) {
            LIT[a] = state.clock.elapsedTime
            HITS.push({ kind: 'trip', force: 0.45 })
          }
        }
      }
      // And carried by the reef break, if it has hold of him: in with it, and along
      // it, a push of the water's and not of his. Not in the air over it.
      if (model !== 'saucer' && afoot < 0.5 && !flew.current) {
        const b = surf(g.position.x, g.position.z, vel.current.x, vel.current.z, REDUCED ? 0 : state.clock.elapsedTime, _surf)
        g.position.x += b.vx * dt
        g.position.z += b.vz * dt
        // Under the lip, he is in it, and what happens in there is further down. Under
        // what has come down already, or with none of it left to ride, it has him.
        if (walks && barrel.mode === 'off' && (b.in || b.hit)) {
          const t = state.clock.elapsedTime
          risen.current = false
          enter(barrel, g.position.x, g.position.z, vel.current.x, vel.current.z, t)
          entry.current.copy(state.camera.position)
          entryQ.current.copy(state.camera.quaternion)
          if (b.hit || room(t) < 2.2) { barrel.mode = 'fell'; barrel.m = 0 }
          if (barrel.mode === 'fell') window.dispatchEvent(new CustomEvent('pinchs:wipe'))
        }
      }
      if (!grind.current) g.position.addScaledVector(vel.current, dt)
      // And the part of that step which tried to climb a wall, taken back out.
      // On his feet only: a hull is held off a coast by `offshore` and the
      // saucer flies over it. `scarp` is a projection, so walking at a cliff on
      // the slant follows it round — which on the crag isle is how a man finds
      // the doorway at the back of the strand instead of walking over the top
      // of it.
      if (walks && afoot > 0.5) {
        // On a project island the floor has edges, and he is reckoned from his
        // soles plus a step: up a plinth, up a key, and onto a drawer only
        // from the air.
        const plat = plateau(wasX, wasZ) > ground(wasX, wasZ)
        const slid = scarp(wasX, wasZ, g.position.x, g.position.z, plat ? footing : ground,
          plat ? Math.max(0, groundY.current + hop.current - footing(wasX, wasZ)) + STEP : 0)
        g.position.x = slid.x
        g.position.z = slid.z
      }
      // A hull cannot climb a beach. Pushed back onto the mooring circle rather
      // than stopped dead, so a boat leaning on a coast keeps whatever part of its
      // motion runs along it and slides round the island instead of sticking.
      // No coast is a wall for the surfer any more: he walks up the isles and
      // rides up the landmark islands (`SIT`), so `offshore` is the boat's.
      if (floats && !walks) {
        // A hull against the iceberg rocks it: a shove when it first touches,
        // harder the faster it came in, and a steady lean for as long as it
        // keeps pushing. Read before `offshore` takes the hull back out.
        if (BERG_AT && !REDUCED) {
          const dx = g.position.x - BERG_AT.pos[0]
          const dz = g.position.z - BERG_AT.pos[2]
          const d = Math.hypot(dx, dz)
          const into = d > 1e-6 ? -(vel.current.x * dx + vel.current.z * dz) / d : 0
          const touching = d < moorRadius(BERG_AT, Math.atan2(dz, dx))
          if (touching && into > 0) {
            const k = bump.current ? BOAT_LEAN * dt : 1
            shove((-dx / d) * into * k, (-dz / d) * into * k)
          }
          bump.current = touching
        }
        offshore(g.position)
      }
      // What stands on the landmark islands, against the board. Stepped for
      // every craft — a tile floating in the lagoon keeps floating while the
      // visitor is in the boat — and *hitting* for the board, riding, and
      // for the saucer, which hovers low enough over them now to run into a
      // table and to take the tiles (`BEAM` in `plateau.ts`) — and for him
      // on foot, the board under his arm, since he walks the islands too.
      // The boat cannot get there, only to what is at sea. The mine's wall
      // writes the position and the velocity straight back.
      const ufo = model === 'saucer'
      const b = ufo ? _saucer : _board
      b.x = g.position.x
      b.z = g.position.z
      // Last frame's height, for the saucer: the vertical has not run yet.
      b.y = ufo ? SHIP.pos.y - alt.current + hover - LOW : hull.current
      b.yaw = yaw.current
      b.vx = vel.current.x
      b.vz = vel.current.z
      b.spin = Math.atan2(Math.sin(yaw.current - lastYaw.current),
        Math.cos(yaw.current - lastYaw.current)) / dt
      _beam.x = b.x
      _beam.z = b.z
      _beam.y = SHIP.pos.y - UNDERSIDE
      _terrain.t = REDUCED ? 0 : state.clock.elapsedTime
      for (const set of PROP_SETS.values()) {
        const wasVx = b.vx
        const wasVz = b.vz
        stepProps(set, dt, b, ufo || (walks && !grind.current) || AT_SEA.has(set.slug), terrain, HITS, ufo ? _beam : null, ZAPS)
        // The board off the berg's mountain: what the wall took out of his
        // velocity is what it put into the berg, which rolls along it.
        if (BERG_AT && set.slug === BERG_AT.slug && !REDUCED) {
          const dvx = b.vx - wasVx
          const dvz = b.vz - wasVz
          if (dvx !== 0 || dvz !== 0) shove(-dvx, -dvz)
        }
        // And the giant camera, which does the opposite of the wall above: it
        // touches nothing and only looks. It fires when the rider is off the
        // deck and inside the cone — `flew` and not this frame's answer,
        // because the vertical has not run yet and last frame's is the one
        // every other event here is timed off.
        if (set.lens && walks && afoot < 0.5 && flew.current && FLASH.age > SHUTTER_GAP &&
          inShot(set, b.x, b.y, b.z)) {
          FLASH.age = 0
          FLASH.ufo = false
          HITS.push({ kind: 'shutter', force: 1 })
        }
        // The saucer it sees from the ground: anywhere in front of it, at
        // any height, as long as it is going somewhere. The photograph is
        // the other half of the joke and it is `Shutter.tsx`'s.
        if (set.lens && ufo && FLASH.age > UFO_GAP && Math.hypot(b.vx, b.vz) > UFO_PASS &&
          inFront(set, b.x, b.z)) {
          FLASH.age = 0
          FLASH.ufo = true
          HITS.push({ kind: 'shutter', force: 1 })
        }
      }
      // RAG Lab's drawers: out of the way of them, where he cannot get onto
      // them (`blocked`). Not a wall in the set above, because they move, and
      // because what he does next is jump from where he was stopped.
      if (RAG_AT && ragNear.current && (ufo || walks)) {
        const { cx, cz, c, s: sn } = RAG_AT
        const dx = b.x - cx
        const dz = b.z - cz
        _rag.x = dx * c - dz * sn
        _rag.z = dx * sn + dz * c
        _rag.vx = b.vx * c - b.vz * sn
        _rag.vz = b.vx * sn + b.vz * c
        const hit = blocked(_rag)
        b.x = cx + _rag.x * c + _rag.z * sn
        b.z = cz - _rag.x * sn + _rag.z * c
        b.vx = _rag.vx * c + _rag.vz * sn
        b.vz = -_rag.vx * sn + _rag.vz * c
        if (hit > 1.5) HITS.push({ kind: 'metal', force: Math.min(hit / 12, 0.6) })
      }
      g.position.x = b.x
      g.position.z = b.z
      vel.current.x = b.vx
      vel.current.z = b.vz
      // And in through a door, if he is on his feet in front of one and facing
      // it. On foot only — a board does not go up a staircase — and not in the
      // air, because a man landing on a doorway is a man who did not choose to
      // go in. `atDoor` is what refuses the wrong side: the mouth is on a
      // beach, and a beach is a place a wave can put you.
      //
      // `wet` was in this condition and had no business being: it is 1 in the
      // water and 0 in the air, and on a beach it is 1, because the buoyancy
      // spring is still floating at sea level under the sand he is standing
      // on. The door could never open. What was meant by it is `afoot`, which
      // already says he is on his feet on land, and that is the whole test.
      caveWait.current = Math.max(0, caveWait.current - dt)
      if (walks && afoot > 0.9 && !arcing.current && hop.current <= 0 && caveWait.current <= 0) {
        const door = atDoor(g.position.x, g.position.z, yaw.current, groundHere)
        if (door) {
          // Onto the rail where he already is, rather than at the end of it.
          // The porch and the balcony run the rail out to the ground he walks
          // on at each end, and this is what stops him being slid along it
          // anyway the moment the trigger answers.
          const s = stairNearest(g.position.x, g.position.z, groundHere)
          const on = stairAt(s)
          caveS.current = s
          caveBack.current = door === 'exit'
          snap.current = true
          // NOT clamped to the passage's width. He keeps exactly the offset he
          // walked in with, and the clamp below draws him into the middle over
          // the next third of a second — so stepping through a doorway is a
          // step and not a jump. The trigger has to be a metre wide to catch a
          // man who came at the wall on the slant, and a metre is a very
          // visible teleport.
          caveLat.current =
            (g.position.x - on.x) * Math.cos(on.yaw) - (g.position.z - on.z) * Math.sin(on.yaw)
        }
      }
    }

    // On the rail he faces the way the passage runs, and off it he faces the
    // way he is going. The rail's is not read off `vel`, because `vel` there is
    // the rail's direction times a signed push — and a push that crosses zero
    // is a man spinning on a staircase.
    // On the rail he faces along it, exactly: it is filleted, so that is a
    // turn and not a snap, and a lag would put the board across the rail.
    if (grind.current) yaw.current = railYaw.current
    RIDING.on = !!grind.current
    const heading = grind.current ? null : caveS.current !== null
      ? caveFace.current
      // On the ice he faces where he is told to and the glide goes where it
      // was going — the one place the two come apart. No input, no turn.
      : iced.current
        ? _target.lengthSq() > 1e-6 ? Math.atan2(_target.x, _target.z) : null
      : vel.current.lengthSq() > 0.0025
        ? Math.atan2(vel.current.x, vel.current.z)
        : null
    if (heading !== null) {
      const diff = Math.atan2(Math.sin(heading - yaw.current), Math.cos(heading - yaw.current))
      yaw.current += diff * (1 - Math.exp(-agile.turn * dt))
    }
    g.rotation.y = yaw.current

    /**
 * How fast the saucer's altitude answers the ground under it. Ten metres of
 * ridge arriving at cruise is a step as far as a hovercraft is concerned, and
 * one that answered a step instantly would be a cut. At 3.2 the climb lags the
 * beach by about a third of a second, which reads as a machine holding its
 * height — and it is a lag and not a spring, because the one thing worse than
 * flying through a hill is bouncing over it.
 */
const FOLLOW = 3.2

/**
 * Except upward, where a third of a second is three metres. A slope met at boost
 * is ten metres a second of terrain arriving, and a lag that answered it at
 * `FOLLOW` put the hull inside the hill and let it out again on the far side.
 * So: up quickly, down at its own pace. Still a lag and not a spring, and still
 * nothing to bounce on — the asymmetry only ever removes overshoot, because the
 * fast direction is the one that runs away from the ground.
 */
const RISE = 10

// Space climbs to hover + LIFT and holds there; releasing sinks back. One
    // damped value, so there is no jump arc to time and nothing to land on.
    // The boat's is pinned to sea level: it floats, so there is nowhere to climb
    // to and nothing for Space to do. `WorldGate`'s hint stops naming the key
    // rather than leaving it in the sentence doing nothing.
    const wasAlt = alt.current
    const wantAlt = floats ? 0 : input.ascend ? hover + LIFT : hover
    alt.current += (wantAlt - alt.current) *
      (1 - Math.exp(-(wantAlt > alt.current ? CLIMB : DESCEND) * dt))
    const climbVel = (alt.current - wasAlt) / dt

    // The sea under the ship, and this one is read for both hulls: the boat
    // rides it, and the saucer hovers *over* it — which was the same as hovering
    // over zero until the rollers made the water move. `SHIP.sea` publishes it
    // for the spray, which spawns on the surface rather than at sea level, and
    // for the wind, which opens with height above the water and not above the
    // origin.
    //
    // `Scenery` owns the waves and the shader reads the same ones, so this is
    // the water the visitor can see rather than a second sea that nearly
    // matches — and now that the rollers are displaced geometry, "nearly" would
    // be visible.
    // The lane the saucer parts (`PART` in `Scenery.tsx`), written before the
    // sea is read so the saucer's own sample is the level water under it.
    // Point 0 is the hull, always; the other three are where it was, a
    // `LANE_STEP` apart, each healing on its own clock. Not the saucer: all
    // four at nothing, which is the sea as it always was.
    const now = state.clock.elapsedTime
    const tr = trail.current
    if (!floats) {
      if (Math.hypot(g.position.x - tr[3], g.position.z - tr[4]) > LANE_STEP || tr[5] < 0) {
        tr.copyWithin(3, 0, 9)
        tr[3] = g.position.x
        tr[4] = g.position.z
        tr[5] = now
      }
      tr[0] = g.position.x
      tr[1] = g.position.z
      tr[2] = now
      for (let i = 0; i < 4; i++) {
        PART[i * 3] = tr[i * 3]!
        PART[i * 3 + 1] = tr[i * 3 + 1]!
        PART[i * 3 + 2] = tr[i * 3 + 2]! < 0 ? 0 : Math.max(0, 1 - (now - tr[i * 3 + 2]!) / LANE_HEAL)
      }
    } else if (PART[2]! > 0) {
      PART.fill(0)
      tr.fill(-1)
    }
    const s = swell(g.position.x, g.position.z, REDUCED ? 0 : now)
    SHIP.sea = s.y
    SHIP.saucer = UFO.on = !floats
    // The splash's clock is wall time, not the physics' clamped `dt`: it is a
    // thing the visitor watches fade rather than a thing that is integrated, and
    // on a slideshow it should still be gone in a second.
    if (SPLASH.age < 9) SPLASH.age += Math.min(delta, 0.25)
    // The iceberg, a step: its idle swell, and the weight of a man standing
    // on it, read off last frame's answer. Nothing moves it under reduced
    // motion — not the swell, not him — so it is a still island there.
    if (BERG_AT && !REDUCED) {
      stepBerg(dt, state.clock.elapsedTime, BERG_R, bergLoad.current
        ? { dx: g.position.x - BERG_AT.pos[0], dz: g.position.z - BERG_AT.pos[2] }
        : null)
    }
    if (FLASH.age < 9) FLASH.age += Math.min(delta, 0.25)

    // What the craft is riding: the sea for anything that floats, and for the
    // saucer the land, which until the isle arrived was always sea level.
    //
    // `clearance` is built on the isle's own height function — the same one its
    // mesh is built from (`src/isles.ts`), so the saucer clears the geometry the
    // visitor can see rather than a second island that nearly matches. Measured
    // *above the plateau the three project islands sit on*, not above the water,
    // which is what keeps the sea and a landmark's flat top exactly as they
    // shipped. Only ground higher than a plateau moves it, and the only ground
    // higher than a plateau is the isle — where it now buys the extra `CLEAR`
    // as well, read over the hull's rim and a little way ahead of it.
    // How high he is over the plateau, which is what decides whether one of
    // RAG Lab's drawers is under him or over him. Last frame's height, and
    // written before anything below reads a floor.
    // On foot it is his soles, not the hull's keel.
    FOOT.y = model !== 'surfer' ? 1e9
      : beached.current > 0.5 && !arcing.current ? groundY.current + hop.current - GROUND
        : hull.current - GROUND - SIT
    let ride = 0
    let roll = 0
    let heel = 0
    let landK = 0
    let vertAccel = (climbVel - altVel.current) / dt
    if (!floats) {
      const land = saucerRide(g.position.x, g.position.z, vel.current.x, vel.current.z, hover)
      // A deep link, or the first frame: arrive at that height rather than
      // climbing to it from the sea, exactly as a hull arrives floating.
      if (reset.current) {
        reset.current = false
        hull.current = land
      }
      hull.current += (land - hull.current) *
        (REDUCED ? 1 : 1 - Math.exp(-(land > hull.current ? RISE : FOLLOW) * dt))
      ride = hull.current
    }
    if (floats) {
      // The rollers, and only as much of the chop as this craft feels.
      const surface = s.y - (1 - water.chop) * s.cy
      // And the ground of a project island under the board — see `SIT`. A
      // long way under the sea for the boat, and everywhere there is no
      // island, so that `max` against the water is the water.
      // On Tablo's rail the rail is the floor — the same floor every other
      // rule here already knows how to stand on.
      // Coming down with the board already on its way to his arm, it is his soles
      // that land: the floor is as much lower as they are, and he does not drop
      // onto it a frame later.
      const sit = arcing.current ? SIT - (SIT + FOOT_DROP) * carried(afoot) : SIT
      const bed = walks ? Math.max(plateau(g.position.x, g.position.z) + sit, grind.current ? railY.current : -1e9) : -1e9
      const dry = bed > surface
      if (reset.current) {
        // A deep link puts the hull down beside a landmark. It arrives floating,
        // not falling from wherever the last one was.
        reset.current = false
        hull.current = Math.max(surface, bed)
        groundY.current = footing(g.position.x, g.position.z)
        hop.current = hopVel.current = 0
        hullVel.current = 0
        lastSurface.current = surface
        wet.current = 1
        camY.current = aimY.current = surface
      }
      // How fast the water under the hull is moving: dh/dt plus the hull's own
      // run up the face, because the sample follows the hull. The second term is
      // what turns speed into height. Capped, or a frame that crosses a crest
      // reads as an impulse.
      const surfVel = THREE.MathUtils.clamp((surface - lastSurface.current) / dt, -SURF_MAX, SURF_MAX)
      lastSurface.current = surface

      // Never, on foot on an island: the hull is under his arm then, and his
      // air is the hop's. Unless he is still coming down on it (`arcing`), and
      // then the fall is the hull's to the end. It used to be stopped where it
      // was, half way off the board, and a man over an island was put down on it.
      let flying = !(walks && dry && afoot >= 0.5 && !arcing.current) && hull.current > Math.max(surface, bed) + SKIN
      let arc = walks && flying && (afoot < 0.5 || arcing.current)
      // Off the top of a crest: the kick that turns a hop into a jump. A
      // crest's, and not a beach's — riding up onto an island is a climb.
      if (flying && !flew.current && hullVel.current > water.popMin && !dry) {
        hullVel.current = Math.min(hullVel.current * water.pop, water.launch)
      }
      // And back into it. The impact is last frame's fall, before the spring
      // has had a chance to answer it — which is the number a splash is the
      // size of, and the number the hull compresses by.
      if (!flying && flew.current && -hullVel.current > SPLASH_MIN && afoot < 0.5) {
        const impact = Math.min(-hullVel.current, water.launch)
        SPLASH.x = g.position.x
        SPLASH.z = g.position.z
        SPLASH.force = Math.min(impact / SPLASH_FULL, 1)
        SPLASH.age = 0
        springVel.current.y += impact * water.squash
        // The same impact the hull compresses by, and the rider absorbs it in
        // his knees. Set rather than accumulated: a second landing during the
        // first is one landing, not a rider driven through the deck.
        RIDE.slam = SPLASH.force
      }
      flew.current = flying

      // And the jump. Added to the spring's own velocity rather than replacing
      // it, so one taken off the face of a roller is a bigger jump than one
      // taken in a trough and nothing had to say so — the sea is already moving
      // him. `flew` goes with it so `POP` does not compound it next frame:
      // that kick is what a *crest* gives you, and this is what his legs do.
      // Off the isles' sand with the board still under him, the hull is on the sea
      // the beach stands over, and a jump from down there never came up through it.
      // It starts from the sand.
      const sandHere = groundHere - FOOT_DROP * carried(afoot)
      if (jump && afoot > 0 && afoot < 0.5 && !dry && groundHere > 0.05 && hull.current < sandHere + SKIN) {
        hull.current = sandHere + 1e-3
        hullVel.current = JUMP
        flew.current = flying = arc = true
      } else if (jump && !flying && afoot < 0.5) {
        hullVel.current = Math.min(hullVel.current + JUMP, water.launch)
        flew.current = true
      }
      // And the second, pressed in the air: one more push off nothing, and a
      // trick with it. Off a jump, a crest, the ramp or the rail alike, once
      // until he is down again.
      const start = (afootNow: boolean) => {
        spent.current = true
        // The push and no somersault for whoever asked for less motion.
        if (!REDUCED) pending.current = { n: input.gesture.n, afoot: afootNow, at: state.clock.elapsedTime }
      }
      // The sand as well, or he could push off the air just over a beach.
      const over = Math.max(surface, bed, arc && groundHere > 0.05 ? groundHere - FOOT_DROP : -1e9)
      if (!flying && hop.current <= 0) {
        spent.current = false
        pending.current = null
      }
      else if (press && arc && !spent.current && hull.current - over > AIR_CLEAR) {
        hullVel.current = Math.min(Math.max(hullVel.current + AIR_PUSH, AIR_JUMP), water.launch)
        start(afoot > 0.5)
      } else if (press && afoot > 0.9 && hop.current > AIR_CLEAR && !spent.current && caveS.current === null) {
        hopVel.current = Math.max(hopVel.current + AIR_PUSH, AIR_JUMP)
        start(true)
      }
      // Which trick: a key has said already, and a finger says when it
      // flicks, lifts, or has been held still for `SETTLE` — or when another
      // press has come since, which settles this one as a tap.
      const want = pending.current
      if (want) {
        const g = input.gesture
        const mine = g.n === want.n
        if (!mine || g.settled || state.clock.elapsedTime - want.at > SETTLE) {
          trick.current = { ...pickTrick(tricks.current++, moveX, want.afoot, mine ? g.x : 0, mine ? g.y : 0), p: 0 }
          pending.current = null
        }
      }
      if (trick.current) {
        // What is left of the air, over whichever he will come down on: the
        // water, an island, or the sand he is crossing the coast above.
        const left = hop.current > 0 ? airLeft(hopVel.current, hop.current, HOP_G)
          : flying ? airLeft(hullVel.current, hull.current - Math.max(over, groundHere - FOOT_DROP), GRAV) : 0
        if (!stepTrick(trick.current, dt, left)) trick.current = null
      }

      const wasVel = hullVel.current
      // Over an island there is no spring: gravity, and a floor. That is what
      // makes a jump off the deck the same jump as one off the water, and a
      // slope down the beach a thing he skims down rather than is lowered
      // down — the ground falls away a little faster than he does.
      hullVel.current += dt * (flying || dry
        ? -GRAV
        : (surface - hull.current) * water.buoyK - (hullVel.current - surfVel) * water.buoyC)
      hullVel.current = Math.min(hullVel.current, water.launch)
      const wasHull = hull.current
      hull.current += hullVel.current * dt
      // What the deck under him is doing to him, in units a second. Zero
      // everywhere but on Memojo's ramp (`climb` in `world.ts`), which is the
      // one floor in this world that is going up fast enough to matter — and
      // it is applied at the floor and nowhere else, so it can only ever act
      // on a board that is actually on the deck.
      const up = walks ? climb(g.position.x, g.position.z, vel.current.x, vel.current.z) : 0
      if (dry && walks && afoot >= 0.5 && !flying) {
        // On foot on an island the hull is the board under his arm, and it
        // stays on the floor under him: his vertical is the hop's, and one
        // landing is one landing.
        hull.current = bed
        hullVel.current = 0
      } else if (dry) {
        if (hull.current < bed) {
          // The floor, and a landing on it is spent here — the fall is
          // stopped dead, so there is no next frame to read it off. No foam:
          // that ring is the water's.
          if (flew.current && -hullVel.current > SPLASH_MIN) {
            const impact = Math.min(-hullVel.current, water.launch)
            springVel.current.y += impact * water.squash
            RIDE.slam = Math.min(impact / SPLASH_FULL, 1)
            // Coming down on the berg: it sinks under him and dips his way,
            // as hard as he landed. Counted as his arrival, so riding on
            // from here does not kick it a second time.
            if (BERG_AT && !REDUCED && overBerg(g.position.x, g.position.z)) {
              kick(g.position.x - BERG_AT.pos[0], g.position.z - BERG_AT.pos[2], impact, BERG_R)
              onBerg.current = true
            }
          }
          hull.current = bed
          // The ramp. A floor climbing under the board carries the board up
          // with it, so by the lip he is already going up at the run's own
          // rate — and past the lip there is no floor left to hold him, which
          // is the whole of the jump. No case says "launch": the deck simply
          // stops being there, and he keeps the vertical it gave him.
          hullVel.current = Math.max(hullVel.current, 0, up)
        }
      } else if (hull.current < surface - water.sink) {
        // A hull landing at six units a second would otherwise be a metre under
        // before the spring caught it, which on displaced water is a hull that
        // disappeared. It stops at the draft it has, and the spring floats it back.
        hull.current = surface - water.sink
        hullVel.current = Math.max(hullVel.current, 0)
      }
      // Tablo's rail. On it, he is at its height and moving at its rate.
      // Off it, coming down through its top from above inside `CATCH` of it
      // in plan, he is on it: the board lands on the conductor, his knees
      // take it, and the grind starts at the speed he came in with along it.
      if (grind.current) {
        hull.current = railY.current
        hullVel.current = railVy.current
      } else if (TABLO_RAIL && walks && afoot < 0.5 && hullVel.current < 0) {
        const { cx, cz, c, s: sn } = TABLO_RAIL
        const dx = g.position.x - cx
        const dz = g.position.z - cz
        const lx = dx * c - dz * sn
        const lz = dx * sn + dz * c
        const caught = catchRail(lx, lz, wasHull - GROUND - RAIL_SIT, hull.current - GROUND - RAIL_SIT)
        if (caught) {
          const vlx = vel.current.x * c - vel.current.z * sn
          const vlz = vel.current.x * sn + vel.current.z * c
          grind.current = startGrind(caught, vlx, vlz)
          const r = stepGrind(grind.current, 0, 0, [])
          g.position.x = cx + r.x * c + r.z * sn
          g.position.z = cz - r.x * sn + r.z * c
          railY.current = GROUND + r.y + RAIL_SIT
          railVy.current = r.vy
          const impact = Math.min(-hullVel.current, water.launch)
          springVel.current.y += impact * water.squash
          RIDE.slam = Math.min(impact / SPLASH_FULL, 1)
          HITS.push({ kind: 'rail', force: Math.min(impact / 6, 1) })
          hull.current = railY.current
          hullVel.current = railVy.current
        }
      }
      // The landing, the wave face and the drop off a crest all reach the body
      // through the bounce spring below rather than through a case of their own:
      // that spring is already the thing that turns vertical acceleration into
      // squash, and `JOLT` already bounds it.
      vertAccel = (hullVel.current - wasVel) / dt
      ride = hull.current

      // On the berg, and on its ice. Standing means on the floor and not in
      // the air over it — a man jumping on the ice is not gliding on it, and
      // he lands to the same rule. Riding on from the sea is an arrival, and
      // an arrival at speed is a shove of its own: the faster he comes up the
      // shore, the harder the berg dips at the edge he came up.
      const standing = walks && dry && (afoot < 0.5 || arc ? hull.current <= bed + 0.02 : hop.current <= 0)
      const there = standing && overBerg(g.position.x, g.position.z)
      if (there && !onBerg.current && BERG_AT && !REDUCED) {
        kick(g.position.x - BERG_AT.pos[0], g.position.z - BERG_AT.pos[2],
          Math.hypot(vel.current.x, vel.current.z) * ARRIVE, BERG_R)
      }
      // Off it is only off it once he is in the sea or ashore somewhere else;
      // a hop on the ice is still on the berg, or every landing would double.
      if (there) onBerg.current = true
      else if (!dry || !overBerg(g.position.x, g.position.z)) onBerg.current = false
      iced.current = standing && afoot < 0.5 && iceAt(g.position.x, g.position.z)
      bergLoad.current = there

      wet.current += ((flying ? 0 : 1) - wet.current) * (1 - Math.exp(-(flying ? DRY : WET) * dt))
      // Flip either sign if the hull leans into the wave rather than over it —
      // this is the pair of numbers a screenshot settles and arithmetic does not.
      // The chop's slope is exaggerated and the roller's is not: one is 15 cm of
      // painted water, the other is a thirty-degree face you can see.
      const ct = water.tilt * water.chop
      roll = soft((s.dx * cy - s.dz * sy) * ct + (s.rx * cy - s.rz * sy), water.heel) * wet.current
      heel = soft(-((s.dx * sy + s.dz * cy) * ct + (s.rx * sy + s.rz * cy)), water.heel) * wet.current
      // On an island the sea is still under the ground and its chop is still
      // in `s`; a board on the grass does not heel to it. Faded over the
      // first `DRY_IN` of beach so the waterline is not a step.
      landK = THREE.MathUtils.smoothstep(bed - surface, 0, DRY_IN)
      roll *= 1 - landK
      heel *= 1 - landK

      // And the beach. The buoyancy above keeps running underneath — the water
      // is still there and he is going back to it — so this is a blend and not
      // a branch, and coming off it needs no state at all. Crossing the
      // waterline is not a step because both sides of it are near zero there:
      // the ground is zero at the coast by construction (`isles.check.ts`
      // asserts it) and the swell is damped to the chop by `shoal`.
      if (afoot > 0) {
        // The rail's floor when he is on it, and the island's when he is not.
        // No `follow` inside: its lag exists because a beach met at riding
        // speed is a step, and the stair has no steps in it — the treads are
        // the mesh's, his feet are on the smooth line under them, and
        // `stair.check.ts` holds that line to under 3 cm a frame at a walk.
        //
        // On a project island the floor has edges the isles do not, so up
        // is a step and off one is a fall: in the air his height is kept and
        // the hop is measured from whatever is under him now, and walked off
        // a ledge he drops off it under the hop's gravity.
        const fl = footing(g.position.x, g.position.z)
        if (caveS.current !== null) groundY.current = stairAt(caveS.current).y
        else if (arc) {
          // The arc is the hull's, and there is no hop in it.
          groundY.current = fl
          hop.current = hopVel.current = 0
        } else if (plateau(g.position.x, g.position.z) > ground(g.position.x, g.position.z) &&
          (hop.current > 0 || hopVel.current !== 0 || groundY.current - fl > LEDGE)) {
          hop.current += groundY.current - fl
          groundY.current = fl
          // Come up onto a ledge on the way up: still on the way up.
          if (hop.current < 0 && hopVel.current > 0) hop.current = 0
        } else groundY.current = follow(groundY.current, fl, dt)

        // The hop, and this is the only place in the world that integrates
        // gravity for something that is not water. Landing is spent the way the
        // hull's is — into the bounce spring, and into his knees — because it
        // is the same landing and the rider should not have to know which
        // surface he came down on.
        if (jump && !arc && afoot > 0.5 && hop.current <= 0) hopVel.current = JUMP
        if (hop.current > 0 || hopVel.current !== 0) {
          hopVel.current -= HOP_G * dt
          hop.current += hopVel.current * dt
          if (hop.current <= 0) {
            springVel.current.y += -hopVel.current * water.squash
            RIDE.slam = Math.min(-hopVel.current / SPLASH_FULL, 1)
            hop.current = 0
            hopVel.current = 0
          }
        }

        // And the altitude. A floor and not a fade — see `WALK_LAND` — so the
        // ground wins the frame it is higher, which is the first frame of the
        // change and not the last. The ramp beside it only ever runs the other
        // way, walking back down into a sea that is by then the higher of the
        // two, and it is what hands him to the swell over a quarter of a second
        // instead of dropping him onto it.
        //
        // `FOOT_DROP` follows the *board* and not `ashore`: his soles are on
        // the deck while the deck is on the sand, and on the sand once the
        // board is in his arms. Same curve as the board's own lift, or he walks
        // 16 cm above the thing he is standing on.
        const sand = groundY.current - FOOT_DROP * carried(afoot) + hop.current
        // Coming down out of a jump onto the sand: the arc ends here, on his
        // knees and into the bounce spring the way a hop's does, and the
        // hull's own fall under him — on to a sea that is under the island —
        // is no longer his. Landing is a thing that happens once.
        // On a project island the floor above has already spent it.
        if (flying && overSand.current && ride <= sand && hullVel.current < 0) {
          springVel.current.y += -hullVel.current * water.squash
          RIDE.slam = Math.min(-hullVel.current / SPLASH_FULL, 1)
          hullVel.current = 0
        }
        overSand.current = flying && ride > sand
        ride = altitude(ride, sand, afoot, flying)
        // A man walking does not heel to a wave, and the deck is not throwing
        // him anywhere: what is left of the water fades out of all three.
        roll *= 1 - afoot
        heel *= 1 - afoot
        vertAccel *= 1 - afoot
      }
      // Up for as long as the hull is over whatever he would land on.
      arcing.current = arc && hull.current > Math.max(surface, bed, footing(g.position.x, g.position.z) - FOOT_DROP) + 1e-3
    }

    // Acceleration this frame, all three axes at once — so a diagonal that also
    // climbs bounces once, in the direction it actually changed.
    _accel.subVectors(vel.current, lastVel.current).divideScalar(dt)
    _accel.y = vertAccel
    _accel.clampLength(0, JOLT)
    lastVel.current.copy(vel.current)
    altVel.current = climbVel

    springVel.current.addScaledVector(_accel, dt)
      .addScaledVector(spring.current, -SPRING * dt)
      .addScaledVector(springVel.current, -DAMPING * dt)
    spring.current.addScaledVector(springVel.current, dt)

    // Read the spring in the ship's own frame: sideways travel leans it, travel
    // along the heading pitches the nose, vertical travel is suspension give.
    const lateral = spring.current.x * cy - spring.current.z * sy
    const along = spring.current.x * sy + spring.current.z * cy

    // The hull's attitude is two things added together and the rider owes them
    // different answers, so they are named here and summed a few lines down
    // rather than written straight into the rotation. `bank` and `nose` are
    // what the *craft* is doing — the bounce spring's lean, which is a decision
    // the visitor made — and `roll` and `heel` are what the *water* is doing to
    // it. He leans with the first and stands up against the second.
    const bank = THREE.MathUtils.clamp(-lateral * LEAN, -BANK, BANK)
    const nose = THREE.MathUtils.clamp(-along * LEAN, -PITCH, PITCH)

    // And the rider's eight, read off the same frame the hull was just built
    // from. Written for every craft rather than only for the surfer: they are
    // facts about the hull, the branch would save four multiplies, and a value
    // that only updates while you are looking at it is a value that jumps the
    // moment you switch craft in the menu.
    const spin = Math.atan2(Math.sin(yaw.current - lastYaw.current),
      Math.cos(yaw.current - lastYaw.current)) / dt
    lastYaw.current = yaw.current
    const react = 1 - Math.exp(-REACT * dt)
    RIDE.turn += (THREE.MathUtils.clamp(spin / CARVE, -1, 1) - RIDE.turn) * react
    RIDE.speed += (vel.current.length() / SPEED - RIDE.speed) * react
    RIDE.push += (THREE.MathUtils.clamp(-along * 2.2, -1, 1) - RIDE.push) * react
    // Airborne, and the two modes measure it differently — the hull off the
    // surface, or the hop off the sand. One number out of it, because what the
    // rider does about it is the same thing.
    // Off the ground on land: a hop, or a jump off the water that has not
    // come down yet — `overSand` is that second one, so that a man crossing
    // the coast in the air stays a man in the air rather than a man walking
    // at a height.
    const aloft = Math.max(Math.min(hop.current / 0.3, 1), overSand.current ? 1 : 0)
    RIDE.air += ((1 - wet.current) * (1 - afoot) + aloft * afoot - RIDE.air) * react
    // Spent over about a third of a second, and linearly: a landing is a thing
    // that finishes, where an exponential leaves the knees half bent forever.
    RIDE.slam = Math.max(0, RIDE.slam - dt * 3.2)
    RIDE.tilt += (roll - RIDE.tilt) * react
    RIDE.slope += (heel - RIDE.slope) * react
    RIDE.bank += (bank - RIDE.bank) * react
    RIDE.heave += (THREE.MathUtils.clamp(vertAccel / SHOCK, -1, 1) - RIDE.heave) * react
    RIDE.dry += (landK - RIDE.dry) * react

    // And the three the clips are played by. Not smoothed through `react`
    // like the eight above: these are not a body's answer to the hull, they
    // are where his feet are — the pace over the ground, which `afoot()`
    // turns into a blend and a phase, and the hop's vertical speed, which it
    // turns into a place in the jump.
    if (!walks) trick.current = pending.current = null
    const doing = trick.current
    if (doing) TRICK.kind = doing.kind
    TRICK.turn = doing ? doing.way * turned(doing.p) : 0
    TRICK.tuck = doing ? tucked(doing.p) : 0
    RIDE.land = afoot
    RIDE.pace = Math.hypot(vel.current.x, vel.current.z)
    RIDE.lift = hop.current > 0 || hopVel.current !== 0 ? hopVel.current / JUMP
      : overSand.current ? THREE.MathUtils.clamp(hullVel.current / JUMP, -1, 1) : 0
    // The hillside, in the hull's own frame: the ground a stride ahead against
    // the ground a stride behind, and the same across him. It is what puts the
    // uphill foot higher instead of both of them in the slope, and it is four
    // height queries that only happen while he is on one.
    // ...and not on the stair, where `ground()` is the mountain's OUTSIDE, ten
    // metres over his head. Reading a hillside through a hill is a man walking
    // up a corridor leaning thirty degrees.
    if (afoot > 0.01 && caveS.current === null) {
      const e = 0.6
      const gx = g.position.x
      const gz = g.position.z
      RIDE.rise = (afoot * (footing(gx + sy * e, gz + cy * e) -
        footing(gx - sy * e, gz - cy * e))) / (2 * e)
      RIDE.cant = (afoot * (footing(gx + cy * e, gz - sy * e) -
        footing(gx - cy * e, gz + sy * e))) / (2 * e)
    } else RIDE.rise = RIDE.cant = 0

    // Sat down, or on the way: put there, whatever stands round it had to say.
    const q = sit.current
    if (q.at >= 0) {
      const o = sitting(q, SEATS, _sat)
      const k = q.k * q.k * (3 - 2 * q.k)
      // It is his hips that go on it, and they are behind where the craft is.
      g.position.x = o.x - Math.sin(o.yaw) * HIPS.z * k
      g.position.z = o.z - Math.cos(o.yaw) * HIPS.z * k
      g.rotation.y = yaw.current = lastYaw.current = o.yaw
      vel.current.set(0, 0, 0)
      const seat = SEATS[q.at]!
      RIDE.seat = seat.h
      RIDE.aside = seat.side
      RIDE.fore = seat.fore ?? 0.2
      RIDE.hung = !!seat.hung
      RIDE.sit = k
    } else RIDE.sit = 0

    body.current.rotation.z = bank + roll
    body.current.rotation.x = nose + heel
    body.current.position.y =
      alt.current + ride - spring.current.y * SQUASH +
      // The saucer's idle hover. The boat already has one and it is the sea's.
      (REDUCED || floats ? 0 : Math.sin(state.clock.elapsedTime * 1.2) * 0.05)

    // In the big wave he is on its wall and nowhere else.
    if (barrel.mode !== 'off') {
      const real = Math.min(delta / Math.max(PACE.k, 0.05), 0.05)
      const was = barrel.mode
      const w = waveAt(state.clock.elapsedTime)
      // Which way is up the wall, for a push to his right: the wall is behind the
      // wave's own direction, on whichever hand that leaves it.
      const hand = barrel.dir * (BREAK.ax * BREAK.dz - BREAK.az * BREAK.dx)
      stepRide(barrel, real, THREE.MathUtils.clamp(push * -hand, -1, 1))
      const r = barrel
      if (r.mode !== was && r.mode === 'fell') window.dispatchEvent(new CustomEvent('pinchs:wipe'))
      if (r.mode !== was && (r.mode === 'fell' || r.mode === 'out')) {
        window.dispatchEvent(new CustomEvent('pinchs:barrel', { detail: { time: r.t, fell: r.mode === 'fell' } }))
        HITS.push(r.mode === 'out' ? { kind: 'gate', force: 1 } : { kind: 'splash', force: 1.6 })
      }
      const riding = r.mode === 'in' ? 1 : r.mode === 'out' ? 1 - THREE.MathUtils.smoothstep(r.m, 0.7, 2.4) : 0
      const slow = r.mode === 'in' ? r.slow : r.mode === 'out' ? r.slow + (1 - r.slow) * THREE.MathUtils.smoothstep(r.m, 0.4, 2.2) : 1
      PACE.k += (slow - PACE.k) * (1 - Math.exp(-(r.mode === 'in' ? 3.2 : 6) * real))
      smallK.current += (riding - smallK.current) * (1 - Math.exp(-2.4 * real))
      const late = Math.min(r.t / LASTS, 1)
      const near = danger(r)
      RUSH.value += (riding * THREE.MathUtils.clamp(0.35 + 0.35 * late + 0.55 * (r.v - 1) + 0.2 * near, 0.15, 1) - RUSH.value) * (1 - Math.exp(-2.5 * real))
      GONE_BY.value += real * riding * r.v * (17 + 16 * late)
      RIDE.tube = 1
      if (r.mode === 'fell') {
        // Over and over in the white of it, and then up, behind it, with the board.
        RUSH.value *= Math.exp(-5 * real)
        const u = r.m
        if (u > 0.85 && was === 'fell' && !risen.current) {
          risen.current = true
          const l = onWave(w, g.position.x, g.position.z).l
          fromWave(w, THREE.MathUtils.clamp(l, -100, 100), -58, _xz)
          g.position.x = _xz.x
          g.position.z = _xz.z
          vel.current.set(0, 0, 0)
          PACE.k = 1
          smallK.current = 0
          body.current.scale.setScalar(1)
          reset.current = snap.current = true
          trail.current.fill(-1)
        }
        if (!risen.current) {
          body.current.rotation.set(u * 9, u * 5, u * 7)
          body.current.position.y = SHIP.pos.y - 3 * real
          hull.current = lastSurface.current = Math.max(SHIP.pos.y, 0)
          hullVel.current = 0
          vel.current.set(0, 0, 0)
        }
      } else if (was !== 'fell') {
        const dir = r.dir
        const l = dir * (w.b + r.u)
        const c = shape(w, l, _pipe)
        inside(c, r.f, _in)
        inside(c, r.f + 0.02, _in2)
        // Up the wall, and off it: the section's own tangent and its normal.
        let ts = _in2.s - _in.s, ty = _in2.y - _in.y
        const len = Math.hypot(ts, ty) || 1
        ts /= len
        ty /= len
        const up = _by.set(BREAK.dx * ty, -ts, BREAK.dz * ty).normalize()
        const climb = Math.sin(r.turn), on = Math.cos(r.turn)
        const ax = BREAK.ax * dir, az = BREAK.az * dir
        const fwd = _bz.set(ax * on + BREAK.dx * ts * climb, ty * climb, az * on + BREAK.dz * ts * climb).normalize()
        fromWave(w, l, _in.s, _xz)
        const size = 1 - (1 - SMALL) * smallK.current
        // From where he came in to the line he is on, over the first moment of it.
        const k = r.mode === 'in' ? 1 - Math.exp(-3.5 * r.t) : 1
        const y = _in.y + up.y * SIT * size
        g.position.x += (_xz.x + up.x * SIT * size - g.position.x) * k
        g.position.z += (_xz.z + up.z * SIT * size - g.position.z) * k
        body.current.position.y += (y - body.current.position.y) * k
        yaw.current = lastYaw.current = Math.atan2(ax, az)
        g.rotation.y = yaw.current
        // He leans into a turn, over what the wall already has him at.
        _side.crossVectors(up, fwd).normalize()
        _bodyM.makeBasis(_side, up, fwd)
        _bodyQ.setFromRotationMatrix(_bodyM)
        _rigQ.setFromAxisAngle(_AY, yaw.current).invert()
        body.current.quaternion.slerpQuaternions(body.current.quaternion, _rigQ.multiply(_bodyQ), k)
        body.current.scale.setScalar(size)
        vel.current.set(ax, 0, az).multiplyScalar(9 + 5 * r.v)
        hull.current = lastSurface.current = Math.max(y, 0)
        hullVel.current = 0
        RIDE.tilt = RIDE.slope = RIDE.heave = RIDE.air = 0
        RIDE.bank = -r.turn * 0.5
        RIDE.tube = 1 - 0.55 * THREE.MathUtils.smoothstep(r.m, 0, 2) * (r.mode === 'out' ? 1 : 0)

        // Where the camera is: behind him in the pipe, a part of the way to its middle.
        // On a phone held upright there is no room beside him, so it is more behind.
        const tall = THREE.MathUtils.clamp((1 - state.size.width / state.size.height) / 0.45, 0, 1)
        const beside = 0.27 * (1 - 0.7 * tall), ahead = 0.32 * (1 - 0.65 * tall)
        const cl = l - dir * (4.4 + 1.2 * (1 - smallK.current))
        shape(w, cl, _pipe)
        inside(_pipe, Math.max(r.f, 0) * 0.88 + 0.05, _in)
        const ms = _pipe.r, my = _pipe.h * 0.42
        const cs = _in.s + (ms - _in.s) * beside, cy2 = Math.max(_in.y + (my - _in.y) * 0.27, 1.1)
        fromWave(w, cl, cs, _xz)
        shot.current.eye.set(_xz.x, cy2, _xz.z)
        shot.current.core.set(BREAK.dx * (ms - cs), my - cy2, BREAK.dz * (ms - cs))
        const l2 = l + dir * 9
        shape(w, l2, _pipe)
        fromWave(w, l2, _pipe.r * ahead + inside(_pipe, Math.max(r.f, 0), _in).s * (1 - ahead), _xz)
        shot.current.look.set(_xz.x, _in.y * 0.72 + 1.1, _xz.z)
        shot.current.up.set(0, 1, 0).lerp(up, 0.28).normalize()
        ALONG.value.set(ax, 0, az)
      }
      if ((barrel.mode as string) === 'off') {
        // Out, and riding: the sea has him again, at the pace he left it.
        PACE.k = 1
        RUSH.value = 0
        smallK.current = 0
        body.current.scale.setScalar(1)
        body.current.rotation.set(0, 0, 0)
        if (was === 'out') chase.current.copy(state.camera.position)
      }
    } else RIDE.tube *= Math.exp(-4 * dt)

    // Nothing else on the page while he is in there.
    const alone = barrel.mode === 'in' || (barrel.mode === 'out' && barrel.m < 1.2)
    if (alone !== wasAlone.current) document.documentElement.classList.toggle('barrel', wasAlone.current = alone)

    // The rig carries XZ and the body carries altitude, so the hull's world
    // position is one from each. Published here, after both have settled.
    SHIP.pos.set(g.position.x, body.current.position.y, g.position.z)
    SHIP.vel.copy(vel.current)
    SHIP.inside = caveS.current !== null
    SHIP.tube = RIDE.tube > 0.5
    SHIP.slam = RIDE.slam
    SHIP.walking = walks && afoot > 0.9 && !arcing.current && hop.current <= 0 && caveS.current === null
    // Pianow's keys. The one under the board goes down and stays down while
    // he is on it; arriving on one strikes it — riding onto it as hard as he
    // is going, and landing on it from a jump harder. On foot it is the key
    // his soles are on; in the air, on the rail or in the boat, nothing is.
    if (PIANOW_KEYS) {
      const { cx, cz, c, s: sn } = PIANOW_KEYS
      const dx = g.position.x - cx
      const dz = g.position.z - cz
      const floor = plateau(g.position.x, g.position.z)
      const on = floats
        ? walks && !grind.current && (afoot < 0.5 || arcing.current ? hull.current - floor <= KEY_ON
          : hop.current <= 0 && groundY.current - floor <= KEY_ON - SIT)
        : SHIP.pos.y - floor <= KEY_HOVER
      const under = on ? keyAt(dx * c - dz * sn, dx * sn + dz * c) : -1
      const wasHeld = HELD.key
      const struck = stepKeys(dt, under, state.clock.elapsedTime, REDUCED)
      if (struck >= 0) {
        const speed = Math.hypot(vel.current.x, vel.current.z) / SPEED
        HITS.push({ kind: 'key', note: struck,
          force: Math.min(0.35 + 0.45 * speed + (wasHeld < 0 ? 0.4 * RIDE.slam : 0), 1) })
      }
    }
    // RAG Lab's search: asked as he arrives, and the drawers slid, whichever
    // craft he came in. Standing on one of the ten cites it.
    if (RAG_AT) {
      const { cx, cz, r, c, s: sn } = RAG_AT
      const dx = g.position.x - cx
      const dz = g.position.z - cz
      ragNear.current = Math.hypot(dx, dz) < r + RAG_ASK + (ragNear.current ? RAG_LEAVE : 0) + (model === 'boat' ? r : 0)
      const floor = plateau(g.position.x, g.position.z)
      const on = floats
        ? walks && (afoot < 0.5 || arcing.current ? hull.current - floor <= SIT + 0.02 : hop.current <= 0 && groundY.current - floor <= 0.05)
        : SHIP.pos.y - floor <= KEY_HOVER
      stepRag(dt, ragNear.current, dx * c - dz * sn, dx * sn + dz * c, on, HITS, REDUCED)
    }
    // What is under the saucer, and how far: the beam reaches it and the
    // glow lies on it. The sea there is level (the lane), so it is the higher
    // of that and the ground.
    if (!floats) {
      UFO.level = Math.max(s.y, plateau(g.position.x, g.position.z), ground(g.position.x, g.position.z))
      UFO.gap = Math.max(SHIP.pos.y - UNDERSIDE - UFO.level, 0)
    }
    // And the map's share of the same frame: XZ and heading, no altitude. The
    // arrow is drawn from `yaw`, not from the body's roll, so a hull leaning
    // into a wave does not swing the map.
    VIEW.x = g.position.x
    VIEW.z = g.position.z
    VIEW.yaw = yaw.current
    SHIP_XZ.value.set(g.position.x, g.position.z)

    // Proximity is an event, not a state: it pushes a URL and the URL is what
    // everything else reads back (invariant 3 — nothing here remounts a tree).
    const hit = landmarkAt(g.position.x, g.position.z, floats)?.slug ?? null
    if (hit !== near.current) { near.current = hit; onNear(hit) }

    // A camera that bobs with the chop is a camera nobody wants, and that is
    // still true — but a hull that rides a roller and leaves it goes three
    // metres up, and a camera that ignored *that* would lose the thing the
    // visitor is steering off the top of the frame. So it follows a heavily
    // lagged copy: a second of time constant filters the chop out entirely and
    // still keeps most of a jump in shot. Aim and position use the same value,
    // so the boat holds its place in the frame and the horizon is what moves.
    // On a snap, both start where the craft is — before `_cam` is built from
    // them, or the first frame after a cut is a camera a hull's altitude too
    // low that then climbs into place, which on the sand spawn is a metre.
    if (snap.current) camY.current = aimY.current = ride
    camY.current += (ride - camY.current) * (1 - Math.exp(-CAM_RISE * dt))
    aimY.current += (ride - aimY.current) * (1 - Math.exp(-CAM_AIM * dt))

    // Round behind the heading, capped so the loop steering closes cannot spin.
    // On a snap it is simply astern already: a deep link arrives facing the
    // landmark it named, and the camera has no swing to make.
    // How far the craft advanced *along its heading* this frame, which is what
    // the swing is spent out of — see `CAM_SWING`. Projected rather than the
    // raw speed, and floored at zero, so being pushed sideways out of a
    // shoreline or sliding down a roller does not turn the frame.
    const ds = Math.max(0,
      vel.current.x * Math.sin(yaw.current) + vel.current.z * Math.cos(yaw.current)) * dt
    camYaw.current = snap.current
      ? yaw.current
      : swing(camYaw.current, yaw.current, ds, dt, CAM_SWING, CAM_SWING_MAX, CAM_SWING_SPIN)
    // And once he has sat down it has nothing to follow, so it goes slowly round in
    // front of him, one way and then the other.
    if (q.at >= 0 && !q.up && !REDUCED) {
      const seat = SEATS[q.at]!
      satFor.current += dt * q.k
      const to = seat.yaw + (seat.view ?? Math.PI) + seat.round * Math.sin(satFor.current * 0.13 + 0.5)
      const err = Math.atan2(Math.sin(to - camYaw.current), Math.cos(to - camYaw.current))
      camYaw.current += THREE.MathUtils.clamp(err * 0.7, -0.5, 0.5) * dt * q.k
    } else satFor.current = 0
    // `CAM_OFFSET.z` is a distance astern of the hull's heading rather than a
    // world +z, and `.x` is zero — see the note on it. The height is the same
    // number it always was, so the pitch and the horizon do not move.
    // Inside the stair the camera rides the rail too, because astern of a
    // heading in a passage that curves is inside a wall. `CAVE_BACK` metres
    // back along the going and `CAVE_EYE` up off the floor, which is the same
    // shot the follow camera makes outside — just measured along a corridor
    // instead of across open water.
    const rail = caveS.current
    if (rail !== null) {
      const back = stairAt(Math.max(0, rail - CAVE_BACK))
      _cam.set(back.x, back.y + CAVE_EYE, back.z)
    } else {
      const { x, z } = g.position
      const back = SHIP.walking && inGarden(x, z, groundY.current) ? roomBehind(x, z, camYaw.current, CAM_OFFSET.z, ground) : CAM_OFFSET.z
      _cam.set(x - Math.sin(camYaw.current) * back, g.position.y + CAM_OFFSET.y, z - Math.cos(camYaw.current) * back)
    }
    // Rise with the ship, or the ceiling puts it out of frame. `- hover` is the
    // hull's own altitude coming back out, and it is subtracted for every craft
    // rather than the saucer alone: without it the camera sat 2.4 over a boat
    // and 1.5 over a saucer, which is 18.4deg of pitch against 11.8deg and put
    // the horizon a tenth of the way down the frame instead of a quarter. The
    // craft is remembered between visits, so that was a different world every
    // time somebody who had once picked the boat came back to the front page.
    // `alt` is the hover and the climb, `camY` the lagged copy of whatever the
    // craft is riding — the sea for a hull, the ground for the saucer. A hull
    // holds `alt` at zero and the saucer held `camY` at zero until the isle
    // gave it a hill to climb, so this sum is what both of them always were.
    // The hull's own altitude coming back out — and none of it on the rail,
    // where `_cam` is already a world position off the stair's own floor.
    if (rail === null) _cam.y += alt.current + camY.current - hover
    const cut = snap.current
    if (cut) {
      snap.current = false
      chase.current.copy(_cam)
    } else chase.current.lerp(_cam, 1 - Math.exp(-CAM_LAG * dt))
    // The floor — see `CAM_CLEAR` — on the camera where it actually is rather
    // than where it is going, so the lag behind a run up a hill cannot put it
    // under the hill. `lift` is how far over its own offset that leaves it,
    // and the aim goes ahead by that lift times the offset's run over its
    // rise, which is the run that keeps the pitch what `CAM_OFFSET` says.
    const cam = chase.current
    if (rail !== null) {
      // No floor and no lift: the floor is `ground()` + CAM_CLEAR, and under a
      // mountain that is two metres above the summit. The aim is simply him,
      // at head height, up the passage.
      const look = stairAt(rail)
      _look.set(look.x, look.y + CAVE_EYE, look.z)
    } else {
      cam.y = Math.max(cam.y, ground(cam.x, cam.z) + CAM_CLEAR, hutOver(cam.x, cam.z))
      const ahead = Math.min(Math.max(cam.y - _cam.y, 0), CAM_LIFT) *
        (CAM_OFFSET.z / (CAM_OFFSET.y - hover))
      _look.set(
        g.position.x + Math.sin(camYaw.current) * ahead,
        g.position.y + alt.current + aimY.current - AIM_DOWN,
        g.position.z + Math.cos(camYaw.current) * ahead,
      )
    }
    // Not through the wave: clear of the face of it.
    if (rail === null && !REDUCED) {
      const t = state.clock.elapsedTime
      cam.y = Math.max(cam.y, breaker(cam.x, cam.z, t) + 0.45)
    }
    state.camera.position.copy(cam)
    // And the whole island, when he gets to a big one. Where the
    // world begins is not somewhere he arrived, and a visitor who asked for
    // less motion gets none of it. A disc on the map is an arrival, and the one
    // that has him standing still for all of it.
    // Not from the air: jumped over, an island is not somewhere he has got to, and
    // landed on, he gets there as he lands.
    const at = arcing.current ? vista.current : vistaAt(g.position.x, g.position.z, vista.current)
    if (cut) pan.current = null
    if (at !== vista.current && at >= 0 && !pan.current && began.current && rail === null && !REDUCED) {
      pan.current = panFrom(g.position.x, g.position.z)
    }
    vista.current = at
    // A phone's world is built behind a curtain, and this is not for behind one.
    if (STAGE.open) began.current = true
    const p = pan.current
    if (p) {
      if (rail !== null || at < 0) p.mode = 'back'
      stepPan(p, g.position.x, g.position.z, Math.hypot(vel.current.x, vel.current.z), dt)
      if (p.mode === 'off' || rail !== null) pan.current = null
      else {
        const lens = state.camera as THREE.PerspectiveCamera
        if (at >= 0) {
          const [left, low] = VISTAS[at]!.panel ? panelOf(state.size.width) : [0, 0]
          wide(VISTAS[at]!, g.position.x, g.position.z, camYaw.current,
            Math.tan(THREE.MathUtils.degToRad(lens.fov / 2)), lens.aspect, _wide, left, low)
        }
        state.camera.position.lerp(_v.set(_wide.x, _wide.y, _wide.z), p.k)
        _look.lerp(_v.set(_wide.ax, _wide.ay, _wide.az), p.k)
        // Coming home over an isle, it is the same floor as anywhere else.
        const c = state.camera.position
        c.y = Math.max(c.y, ground(c.x, c.z) + CAM_CLEAR)
      }
    }
    state.camera.lookAt(_look)

    // And in the barrel it is in there behind him, shaken about, more the longer it
    // goes on, the faster he is, and the nearer the white water has got.
    if (barrel.mode === 'in' || barrel.mode === 'out') {
      const r = barrel, late = Math.min(r.t / LASTS, 1)
      const k = r.mode === 'in' ? THREE.MathUtils.smoothstep(r.t, 0, 0.9) : 1 - THREE.MathUtils.smoothstep(r.m, 1.3, OUT)
      const at = shot.current
      const T = r.t * (1 + late * 0.35)
      const shake = (0.012 + 0.075 * late ** 1.4 + 0.05 * Math.max(r.v - 1, 0) + 0.09 * danger(r)) * k
      const jit = (a: number, b: number) => Math.sin(T * a) * 0.6 + Math.sin(T * b + a) * 0.4
      _v.copy(at.eye)
      _v.x += jit(17, 29) * shake
      _v.y += jit(21, 37) * shake
      _v.z += jit(19, 31) * shake
      _qSpy.setFromRotationMatrix(_mat.lookAt(_v, _aim.set(at.look.x + jit(13, 27) * shake * 3, at.look.y + jit(15, 33) * shake * 3, at.look.z + jit(11, 25) * shake * 3), at.up))
      _qSpy.multiply(_bodyQ.setFromAxisAngle(_AZ, jit(9, 23) * shake * 0.35))
      if (r.mode === 'in') {
        // In from where it was, as a move and not a cut.
        state.camera.position.lerpVectors(entry.current, _v, k)
        state.camera.quaternion.slerpQuaternions(entryQ.current, _qSpy, k)
      } else {
        state.camera.position.lerp(_v, k)
        state.camera.quaternion.slerp(_qSpy, k)
      }
      EYE.value.copy(state.camera.position)
      CORE.value.copy(at.core)
    }

    // Fallen, it goes under where it was, and does not come up till he does.
    if (barrel.mode === 'fell' && !risen.current) {
      if (barrel.m < 0.05) { entry.current.copy(EYE.value.lengthSq() > 0 && barrel.t > 0.1 ? EYE.value : state.camera.position); entryQ.current.copy(held.current) }
      const jit = Math.max(1 - barrel.m, 0) * 0.3
      state.camera.position.copy(entry.current)
      state.camera.position.y = Math.max(entry.current.y - barrel.m * 1.2, 0.6)
      state.camera.quaternion.copy(entryQ.current).multiply(_bodyQ.setFromAxisAngle(_AZ, Math.sin(barrel.m * 31) * jit + barrel.m * 0.5))
    }
    held.current.copy(state.camera.quaternion)

    // Put to the telescope: from wherever it was to the eyepiece, and in.
    const lensOf = state.camera as THREE.PerspectiveCamera
    const sp = spy.current
    const seeing = sp.k > 0.5 ? through(SIGHTS, sp.t, _spy).at : -1
    const said = sp.k > 0.5 ? SIGHTS[seeing]?.slug ?? '' : null
    if (said !== SHIP.spying) {
      SHIP.spying = said
      window.dispatchEvent(new CustomEvent('pinchs:spy', { detail: said }))
    }
    if (sp.k > 0) {
      const k = sp.k * sp.k * (3 - 2 * sp.k)
      through(SIGHTS, sp.t, _spy)
      const out = Math.hypot(_spy.x, _spy.z)
      _v.set(SPY.x + (_spy.x / out) * 0.75, SPY.y + SPY.up, SPY.z + (_spy.z / out) * 0.75)
      _qSpy.setFromRotationMatrix(_mat.lookAt(_ZERO, _aim.set(_spy.x, _spy.y, _spy.z), _AY))
      state.camera.position.lerp(_v, k)
      state.camera.quaternion.slerp(_qSpy, k)
      // Wide till it is there, and then in: halfway would be a zoom at a cliff.
      lensOf.fov = 45 + (_spy.fov - 45) * THREE.MathUtils.smoothstep(sp.k, 0.45, 1)
      ZOOMED.value = lensOf.fov / 45
      // Nothing near to see, and at four hundred metres a sail and its outline want
      // the depth buffer to themselves.
      lensOf.near = sp.k > 0.9 ? 4 : 0.1
      lensOf.updateProjectionMatrix()
    } else if (barrel.mode === 'in' || barrel.mode === 'out' || lensOf.fov !== 45) {
      // The faster, the wider: the pipe runs away from him.
      const to = barrel.mode === 'in' ? 62 + 14 * Math.min(barrel.t / LASTS, 1) + 9 * (barrel.v - 1) : 45
      lensOf.fov = Math.abs(to - lensOf.fov) < 0.05 ? to : lensOf.fov + (to - lensOf.fov) * (1 - Math.exp(-2.2 * Math.min(delta / PACE.k, 0.05)))
      lensOf.near = 0.1
      ZOOMED.value = 1
      lensOf.updateProjectionMatrix()
    }
  })

  return (
    <>
      <group ref={rig} position={[start.x, 0, start.z]} rotation-y={start.yaw}>
        <group ref={body} position-y={hover}>
          {/* All three stay mounted and one of them is drawn. Toggling
              `visible` costs a culled node; unmounting would hand back a
              question about who disposes geometry the renderer no longer has,
              for a tree that is two meshes deep. */}
          <Saucer visible={model === 'saucer'} />
          <Boat visible={model === 'boat'} />
          <Surfer visible={model === 'surfer'} onRider={onRider} />
        </group>
      </group>
      {/* In the world rather than on the hull: the glow lies on whatever is
          under the saucer, and the pieces of a tile fly where they fly. */}
      <Glow visible={model === 'saucer'} />
      <Dust />
    </>
  )
}

/** The Phase 0 character: a hovering saucer, revolved from `PROFILE`. */
function Saucer({ visible }: { visible: boolean }) {
  const { hull, dome, glass, beam, cone } = useMemo(() => {
    const hull = new THREE.MeshStandardNodeMaterial({ color: '#cfd8e3', roughness: 0.35, metalness: 0.6 })

    // Glass that bends what is behind it copies the frame so far to read it
    // back, every frame. A phone's is tinted and see-through, and that is all.
    const glass = PHONE
      ? new THREE.MeshStandardNodeMaterial({ color: '#8ee8ff', roughness: 0.05, transparent: true, opacity: 0.9 })
      : new THREE.MeshPhysicalNodeMaterial({
        color: '#8ee8ff', roughness: 0.05, transmission: 0.9, thickness: 0.3, transparent: true,
      })

    const beam = glow(new THREE.MeshBasicNodeMaterial({
      color: new THREE.Color('#7dd3fc'), transparent: true,
      blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true, fog: false,
    }))
    // Brightest where it leaves the hull, fading toward the ground. The cone
    // is a unit long, apex at 0 and base at -1, and stretched to the ground
    // every frame — so the fade is along the beam whatever its length.
    beam.opacityNode = positionLocal.y.add(1).clamp().mul(0.3)
    const cone = new THREE.ConeGeometry(0.6, 1, 32, 1, true).translate(0, -0.5, 0)

    const dome = new THREE.SphereGeometry(0.36, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2)
    return { hull, dome, glass, beam, cone }
  }, [])

  // The beam reaches the ground, wherever the ground is: a plinth a third of a
  // metre under it, or the sea three metres down with Space held. It widens as
  // it goes, so a long beam is a wide one.
  const shaft = useRef<THREE.Mesh>(null!)
  useFrame(() => {
    const len = Math.max(UFO.gap, 0.05)
    const w = 0.55 + len * 0.3
    shaft.current.scale.set(w / 0.6, len, w / 0.6)
  })


  return (
    <group visible={visible}>
      <mesh material={hull}>
        {/* Bottom up: a lathe winds its faces by the order of its points, and the
            way `PROFILE` is written winds them into the hull. The grey faced
            inward and was culled, and the black disc this was for months was
            the inside of its own outline. The islands had the same
            (`island` in `Islands.tsx`). */}
        <latheGeometry args={[[...PROFILE].reverse().map(([x, y]) => new THREE.Vector2(x, y)), 48]} />
      </mesh>

      <mesh material={glass} geometry={dome} position-y={0.08} />

      {Array.from({ length: LIGHTS }, (_, i) => {
        const a = (i / LIGHTS) * Math.PI * 2
        return (
          <mesh key={i} material={LAMP} position={[Math.cos(a) * 0.78, -0.045, Math.sin(a) * 0.78]}>
            <sphereGeometry args={[0.07, 12, 8]} />
          </mesh>
        )
      })}

      {/* Apex sits under the hull, base on the ground. No rotation needed. */}
      <mesh ref={shaft} material={beam} geometry={cone} position-y={-UNDERSIDE} />
    </group>
  )
}

/** The glow under the saucer: how far it reaches, and how finely it follows
 *  the ground — a vertex every 40 cm, lifted onto whatever is there. */
const GLOW_R = 2.1
const GLOW_N = 10
const GLOW_LIFT = 0.04

/**
 * The light the saucer puts on what is under it: a pool, and rings walking
 * out of it. One mesh for the sea and the land both, because the sea under
 * the saucer is level (the lane, `PART` in `Scenery.tsx`) and the land is
 * `plateau()` and `ground()` — so a grid laid over the higher of those, eleven
 * vertices a side and re-laid every frame, sits on all three without a
 * shader in any of their materials knowing it exists. Fainter the higher the
 * saucer is; under reduced motion the rings stand still.
 */
function Glow({ visible }: { visible: boolean }) {
  const mesh = useRef<THREE.Mesh>(null!)
  const { geo, mat, strength } = useMemo(() => {
    const geo = new THREE.PlaneGeometry(GLOW_R * 2, GLOW_R * 2, GLOW_N, GLOW_N).rotateX(-Math.PI / 2)
    const strength = uniform(1)
    const mat = glow(new THREE.MeshBasicNodeMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
      polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    }))
    const r = uv().sub(0.5).length().mul(2)
    const t = time.mul(REDUCED ? 0 : 1)
    const pool = oneMinus(smoothstep(0, 1, r)).pow(2)
    const ring = oneMinus(smoothstep(0, 0.1, abs(fract(r.mul(2.6).sub(t.mul(0.9))).sub(0.5))))
      .mul(oneMinus(smoothstep(0.35, 1, r))).mul(smoothstep(0.05, 0.25, r))
    mat.colorNode = color('#7dd3fc').mul(pool.mul(0.55).add(ring.mul(0.4))).mul(strength)
    return { geo, mat, strength }
  }, [])
  useEffect(() => () => { geo.dispose(); mat.dispose() }, [geo, mat])

  useFrame(() => {
    const m = mesh.current
    m.visible = visible
    if (!visible) return
    const x = SHIP.pos.x
    const z = SHIP.pos.z
    m.position.set(x, 0, z)
    const p = geo.attributes.position as THREE.BufferAttribute
    for (let i = 0; i < p.count; i++) {
      const wx = x + p.getX(i)
      const wz = z + p.getZ(i)
      p.setY(i, Math.max(0, plateau(wx, wz), ground(wx, wz)) + GLOW_LIFT)
    }
    p.needsUpdate = true
    strength.value = 1.15 - THREE.MathUtils.smoothstep(UFO.gap, 0.3, 3.4) * 0.8
  })

  return <mesh ref={mesh} geometry={geo} material={mat} frustumCulled={false} renderOrder={1} />
}

/** How many pieces a tile comes apart into, how many can be in the air at
 *  once, and how long one lasts. */
const DUST_EACH = 12
const DUST_MAX = 96
const DUST_LIFE = 0.7

/**
 * A tile coming apart at the hull: a dozen chips of it thrown out from where
 * it touched, spinning, shrinking, and gone in under a second. One instanced
 * mesh, drawn only while something is flying. Under reduced motion the tile
 * simply goes, and nothing is thrown.
 */
function Dust() {
  const mesh = useRef<THREE.InstancedMesh>(null!)
  const pool = useMemo(() => ({
    p: new Float32Array(DUST_MAX * 3),
    v: new Float32Array(DUST_MAX * 3),
    age: new Float32Array(DUST_MAX).fill(DUST_LIFE),
    size: new Float32Array(DUST_MAX),
    next: 0,
    live: 0,
  }), [])
  const { geo, mat } = useMemo(() => {
    const geo = new THREE.BoxGeometry(0.07, 0.03, 0.07)
    const mat = new THREE.MeshBasicNodeMaterial({ color: '#f1e4c3' })
    return { geo, mat }
  }, [])
  useEffect(() => () => { geo.dispose(); mat.dispose() }, [geo, mat])
  const m4 = useMemo(() => new THREE.Matrix4(), [])
  const q = useMemo(() => new THREE.Quaternion(), [])
  const e = useMemo(() => new THREE.Euler(), [])
  const v3 = useMemo(() => new THREE.Vector3(), [])
  const sc = useMemo(() => new THREE.Vector3(), [])

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05)
    for (const z of ZAPS) {
      if (REDUCED) continue
      for (let k = 0; k < DUST_EACH; k++) {
        const i = pool.next
        pool.next = (pool.next + 1) % DUST_MAX
        const a = Math.random() * Math.PI * 2
        const out = 1 + Math.random() * 2.2
        pool.p.set([z.x, z.y, z.z], i * 3)
        pool.v.set([Math.cos(a) * out, Math.random() * 1.6 - 0.4, Math.sin(a) * out], i * 3)
        pool.age[i] = 0
        pool.size[i] = 0.6 + Math.random() * 0.8
      }
    }
    ZAPS.length = 0
    const im = mesh.current
    let live = 0
    for (let i = 0; i < DUST_MAX; i++) {
      const age = pool.age[i]!
      if (age >= DUST_LIFE) {
        if (pool.live) { m4.makeScale(0, 0, 0); im.setMatrixAt(i, m4) }
        continue
      }
      live++
      pool.age[i] = age + dt
      const k = i * 3
      pool.v[k + 1]! -= 2.5 * dt
      pool.p[k]! += pool.v[k]! * dt
      pool.p[k + 1]! += pool.v[k + 1]! * dt
      pool.p[k + 2]! += pool.v[k + 2]! * dt
      const life = 1 - age / DUST_LIFE
      e.set(age * 11 + i, age * 7 + i * 2, 0)
      q.setFromEuler(e)
      const s = pool.size[i]! * life
      im.setMatrixAt(i, m4.compose(v3.set(pool.p[k]!, pool.p[k + 1]!, pool.p[k + 2]!), q, sc.set(s, s, s)))
    }
    if (live || pool.live) im.instanceMatrix.needsUpdate = true
    pool.live = live
    im.visible = live > 0
  })

  return <instancedMesh ref={mesh} args={[geo, mat, DUST_MAX]} frustumCulled={false} visible={false} />
}

/**
 * The other one: a three-masted ship, sitting in the water rather than over it.
 *
 * Not procedural, and that is a break with CLAUDE.md's rule that the character
 * stays that way — the second break, after the surfer, and a weaker case than
 * his. His was that a person is one skin over a skeleton and code is bad at
 * those. This one is only that Seb had a ship and the boat it replaces was two
 * solids of revolution and six sticks. `docs/STATUS.md`, "The boat is a ship",
 * has what it cost, which is the part worth reading before it is done a third
 * time.
 *
 * What did not change is the water. `HULL` still describes the envelope the
 * camera, the swell and the spray were tuned around, and the file is fitted
 * *into* it rather than the other way round. Every number the buoyancy reads —
 * `CRAFT_WATER.boat`, `POP`, `LAUNCH`, `SINK` — is untouched, and so is the
 * surfer's column beside it.
 *
 * The waterline is this group's y = 0, so `Ship` puts the group on the swell
 * and the hull's own numbers decide how much of it is wet.
 */
function Boat({ visible }: { visible: boolean }) {
  // The file is not asked for until the boat is. It is the largest thing in
  // the world — a megabyte of galleon and 117k triangles to upload — and the
  // world opens on the surfer, so most visits never draw it and every one of
  // them used to download it. Latched rather than tied to `visible`: once it
  // is here it stays mounted, which is the arrangement the comment in `Ship`
  // argues for, and a second switch to the boat costs nothing.
  const [wanted, setWanted] = useState(visible)
  if (visible && !wanted) setWanted(true)
  return (
    <group visible={visible}>
      {/* The file behind its own `Suspense`, the way the board is. All three
          craft stay mounted, so without this boundary a visitor who picked the
          saucer would have the whole rig waiting on a megabyte of galleon —
          and the rider's opening run, which is already waiting on his own
          file, would wait on this one too. */}
      <Suspense fallback={null}>
        {wanted && <Hull />}
      </Suspense>

      {/* Running lights, on the same pulse as the saucer's — the bloom pass
          picks up emissive only, so this is the ship's share of it. The file
          has lanterns of its own on the taffrail; these two sit up there with
          them at 1.21, where the old boat's sat on a rail at 0.39, and the
          third goes to the mainmast head. */}
      {[-1, 1].map((side) => (
        <mesh key={side} material={LAMP} position={[side * 0.2, 1.21, -1]}>
          <sphereGeometry args={[0.055, 10, 8]} />
        </mesh>
      ))}
      <mesh material={LAMP} position={[0, 1.72, -0.1]}>
        <sphereGeometry args={[0.04, 10, 8]} />
      </mesh>
    </group>
  )
}

/**
 * The ship itself, out of `tools/pirate_ship.py`.
 *
 * Fitted rather than scaled by a number written down here: the generator's
 * units are its own, and a re-export at a different size would otherwise be a
 * silent change to how big the boat is. So the two numbers that place this file
 * are read off the file — its length becomes `HULL.len` either side of the
 * mast, and its keel goes `HULL.draft` under the water — and the model is free
 * to come back at any scale it likes.
 */
function Hull() {
  const { scene } = useGLTF(pirateUrl)

  const ship = useMemo(() => {
    const mesh = scene.getObjectByProperty('isMesh', true) as THREE.Mesh | undefined
    if (!mesh) throw new Error('pirate_ship.glb: no mesh — rebuild it with tools/pirate_ship.py')
    mesh.material = lit(mesh.material as THREE.Material)

    // Measured with the transform cleared, because `useGLTF` caches the scene
    // and this runs again on a remount: fitting a model that is already fitted
    // is how a boat ends up a third of its size on the second visit.
    scene.scale.setScalar(1)
    scene.position.set(0, 0, 0)
    const box = new THREE.Box3().setFromObject(scene)
    const size = new THREE.Vector3()
    box.getSize(size)

    const fit = (HULL.len * 2) / size.z
    scene.scale.setScalar(fit)
    scene.position.set(
      (-(box.min.x + box.max.x) / 2) * fit,
      -box.min.y * fit - HULL.draft,
      (-(box.min.z + box.max.z) / 2) * fit,
    )

    // The beam is the one dimension the camera was designed around — it sits
    // astern and never turns, so the view the visitor gets almost all the time
    // is the narrowest one a hull has. A model whose width is far off
    // `HULL.beam` is a model that reads wrong from the only angle that matters.
    console.assert(
      Math.abs(size.x * fit - HULL.beam * 2) < 0.15,
      `pirate_ship.glb: ${(size.x * fit).toFixed(2)} across where the camera was framed ` +
      `for ${(HULL.beam * 2).toFixed(2)} — look at it from astern before keeping it`,
    )
    return scene
  }, [scene])

  return <primitive object={ship} />
}


/** The wake strip: where it starts behind the tail, how long, and how wide at
 *  each end. Read by the geometry that draws it and by the fade in `FOAM`. */
const WAKE = { gap: 0.85, len: 1.9, near: 0.26, far: 0.72 }

/**
 * How much of a wake there is, 0 to 1 — the board's speed, smoothed. At module
 * scope for the same reason `LAMP` is: this module is the canvas chunk, so
 * nothing here is constructed until the world mounts, and one uniform written
 * by one frame loop is not state a component should be holding.
 */
const WAKE_SPEED = uniform(0)

/**
 * Foam, not neon. `Post` blooms the emissive buffer at threshold zero, so what
 * a material declares here is exactly how much halo it gets: this peaks at 0.6
 * against the lamp's 1, and only at full speed. It is the surfer's whole share
 * of the bloom, and was again once the third rider went unlit — the second
 * one's rim light and ribbon glow claimed a slice of it for a pass.
 *
 * Two fades, and the second is not optional: bloom reads the emissive buffer
 * and not the alpha, so a strip that stops dead at its own rails blooms as a
 * rectangle with corners however transparent it is. Along the length from
 * `positionLocal`, across it from `uv` — which is the only one of the two that
 * survives the taper baked into the geometry.
 */
const FOAM = new THREE.MeshStandardNodeMaterial({
  color: '#0b1220', transparent: true, depthWrite: false, side: THREE.DoubleSide,
  // Flat: there is no far side to draw first, and the two are two shaders.
  forceSinglePass: true,
})
const WAKE_ALONG = positionLocal.z.add(WAKE.gap + WAKE.len).div(WAKE.len).clamp()
const WAKE_ACROSS = uv().x.mul(2).sub(1).abs().oneMinus().pow(1.5)
FOAM.emissiveNode = color('#cfeaff').mul(WAKE_ALONG.mul(WAKE_ACROSS).mul(0.6)).mul(WAKE_SPEED)
FOAM.opacityNode = WAKE_ALONG.mul(WAKE_ACROSS).mul(0.55).mul(WAKE_SPEED)

/**
 * And the third one: somebody on a board. Both are model files now — the only
 * two any craft in this world has — and `tools/surfer.py` is the reason and
 * the argument for it. The board was built here for as long as the rider was
 * metaballs: two solids of revolution, a grid for the pad, three extruded
 * foils. Both came back from the same generator in the third pass, and a
 * modelled rider on a procedural board was two drawing styles on one craft.
 * What is still built here is what is built *between* them: the leash from
 * the plug to his ankle, and the wake, which is the sea's and not the board's.
 *
 * The stance is read off what the camera can see. It sits astern and never
 * yaws, so the visitor spends the whole session looking at this thing's back:
 * the rider is crouched, hands low and near him, one carried on forward of the
 * front knee and one aft of the back one — the trim a surfer holds between
 * turns, and a shape that still reads from directly behind.
 *
 * That is the *rest* pose and since the rig it is only where he starts, which
 * is also why the arms came down out of the wide pose the model first shipped
 * with. Width held permanently is a photograph; width that arrives when the
 * board changes direction is a rider. `ride()` below is where it arrives.
 *
 * The waterline is this group's y = 0, same as the boat, so `Ship` puts the
 * group on the swell and the board's own numbers decide what is wet. What the
 * rider stands on is the board's own deck, and his soles are placed against
 * it in Blender — on its two pads, which is half a metre further aft than the
 * second rider stood, and the one thing about the stance that moved.
 */
/**
 * Where the board goes when nobody is standing on it: on its rail against his
 * right side, its top rail at the armpit, its nose swung out and up.
 *
 * The swing is not decoration and it is the only number here chosen against the
 * camera rather than against the man. The camera sits astern and never yaws, so
 * a board carried along the heading is a board seen end-on — 2 units of it
 * reduced to an ellipse hidden behind its own rider. A quarter of a radian of
 * yaw and an eighth of pitch put it diagonally across the frame, which is both
 * where it reads and how anybody actually carries one.
 *
 * His right is -x: the model faces +z (`GAZE` in `tools/surfer.py`), so the
 * trailing arm at x -0.09 is his right one, and it is the arm that holds the
 * board — see `carry()` and `hold()`.
 *
 * The roll is a quarter turn and a tenth more. The quarter turn's sign is the
 * one that puts the deck against his ribs and the fin outboard, clear of his
 * leg; the tenth (`CARRY_LEAN`) swings the bottom rail out from under his
 * hip, so the underside runs along an arm that hangs from a shoulder and
 * not from the ribs. It is what the arm needs to lie flat on the board,
 * and it is also what a carried board does: the top rail is pinned in the
 * armpit and the rest of it hangs off the forearm.
 *
 * Since the third rider the offset is on the *man* and not in the craft's
 * frame, and `Rider` places the board, not `Surfer`: a board parked at a
 * fixed point in the craft while the man bobbed and swayed beside it was a
 * board floating next to him, which is what Seb saw. It hung off the pelvis
 * first, and that clipped the arm: the pelvis turns with the stride and the
 * shoulders turn against it, so a board on the pelvis and an arm on the
 * chest moved against each other by a hand's width every step. It hung off
 * the chest next, and since the clips it hangs off the trailing shoulder
 * and a third of the chest's turn (`boardAt`): a runner's shoulders swing
 * further than a clamped board does. `CARRY_POS` is the board's
 * origin from that shoulder, in the frame he stands up into: x his left, y
 * up his trunk, z the way he faces — and the file puts that origin on the
 * *underside*, at the middle of a board that is 0.095 thick there, which is
 * the number every distance below is measured from. 0.535 down and 0.13
 * out puts the top rail 0.225 under the shoulder joint — a hand under the
 * armpit — with the deck on his ribs and the underside 0.13 outboard of the
 * joint; the arm that lies on that underside is `carry()`'s.
 *
 * `Rider` writes the board's transform into `CARRY` each frame, after `ride`
 * has moved the chest, and `Surfer` — which owns the board's group — reads
 * it, the way `RIDE` already crosses between the two. Before the rider has
 * loaded nothing writes it, and the board sits on the water.
 */
const CARRY_POS = new THREE.Vector3(-0.13, -0.535, 0.0)
/** How far the bottom rail swings out from vertical, radians. See `CARRY_ROT`. */
const CARRY_LEAN = 0.17
const CARRY = { pos: new THREE.Vector3(), rot: new THREE.Quaternion() }
/** The nose swung out, radians — the number chosen against the camera. */
const CARRY_YAW = -0.44
const CARRY_ROT = new THREE.Quaternion().setFromEuler(
  new THREE.Euler(-0.20, CARRY_YAW, -Math.PI / 2 - CARRY_LEAN, 'YXZ'))
const CARRY_REST = new THREE.Quaternion()
/** A hand's width of arc through the middle of the lift, so the board leaves
 *  the sand rather than sliding up out of it. */
const LIFT_ARC = 0.12

/** A kickflip's room: how far he goes up off the board and it down from him.
 *  The board is 0.63 across, so 0.32 of it comes up past its own middle. */
const KICK_UP = 0.3
const KICK_DOWN = 0.2
/** How far over a spin lies, radians. */
const SPIN_LEAN = 0.38
/** How far up him the middle is that he turns about: crouched, and standing. */
const MIDDLE = 0.55
const MIDDLE_AFOOT = 0.95

function Surfer({ visible, onRider }: { visible: boolean; onRider: () => void }) {
  // The board alone, so it can be picked up. The rider is its sibling and not
  // its child: he is what walks away with it, and a man parented to the thing
  // he is carrying is a man who cannot put it down.
  const board = useRef<THREE.Group>(null!)
  const leash = useRef<THREE.Group>(null!)
  // The man alone, and the two of them together: what a trick turns.
  const man = useRef<THREE.Group>(null!)
  const pair = useRef<THREE.Group>(null!)
  const kit = useMemo(() => {
    // The leash: a cord from the plug at the tail to a cuff on the back
    // ankle. Both ends are constants — the plug is on the board and the ankle
    // is fixed to the deck (`tools/surfer.py` puts the sole there and the rig
    // never moves it) — so the curve is built once, with the slack lying on
    // the deck between them the way a leash lies when nobody is pulling it.
    // The cuff goes round the back shin a hand above the ankle, at the shin's
    // own angle, which in this stance is well out over the rail. The three
    // numbers are the back ankle, the back knee and the deck heights `tools/
    // surfer.py` prints; the back foot is on the tail pad now, so the run is
    // short and the slack rides over the pad's kick rather than lying flat.
    const ankle = new THREE.Vector3(-0.07, 0.189, -0.78)
    const shin = new THREE.Vector3(-0.383, 0.437, -0.684).sub(ankle).normalize()
    const cuffAt = ankle.clone().addScaledVector(shin, 0.045)
    const cuffGeo = new THREE.TorusGeometry(0.050, 0.009, 6, 18)
    cuffGeo.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), shin))
    cuffGeo.translate(cuffAt.x, cuffAt.y, cuffAt.z)
    const leashGeo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.00, 0.125, -0.99),
      new THREE.Vector3(-0.02, 0.160, -0.91),
      new THREE.Vector3(-0.05, 0.150, -0.85),
      cuffAt.clone().add(new THREE.Vector3(0, -0.03, -0.042)),
    ]), 16, 0.006, 5, false)

    // The wake: one strip of water behind the tail, widening and fading aft.
    // It is the surfer's share of the bloom — the other two craft carry running
    // lights and this one carries the only thing a board leaves behind.
    const wakeGeo = new THREE.PlaneGeometry(1, 1, 1, 10)
    wakeGeo.rotateX(-Math.PI / 2)
    wakeGeo.scale(1, 1, WAKE.len)
    wakeGeo.translate(0, 0, -(WAKE.gap + WAKE.len / 2))
    const w = wakeGeo.attributes.position as THREE.BufferAttribute
    for (let i = 0; i < w.count; i++) {
      const t = (-WAKE.gap - w.getZ(i)) / WAKE.len // 0 at the tail, 1 at the end
      w.setX(i, w.getX(i) * (WAKE.near + (WAKE.far - WAKE.near) * t))
    }

    // The board's colours are in its file now, and so is what it is made of:
    // the resin, the pad and the fins that used to be three node materials
    // here are one basecolour, drawn the way the rider is. What is left is
    // the leash — urethane cord — and the cuff, the one neon thing on it.
    const cord = new THREE.MeshStandardNodeMaterial({ color: '#14171d', roughness: 0.35 })
    const cuff = new THREE.MeshStandardNodeMaterial({ color: '#a8ec2b', roughness: 0.7 })

    return { wakeGeo, leashGeo, cuffGeo, cord, cuff }
  }, [])

  // One number a frame, and only while this craft is the one being drawn. The
  // wake is a thing the board does, not a thing it wears: at rest there is
  // nothing behind it, and it is the only cue in open water that says how fast
  // you are actually going now that the plume belongs to the saucer.
  useFrame(() => {
    if (!visible) return
    if (import.meta.env.DEV) SEEN.board = board.current
    // The wake goes before the board does, and that ordering is the point: it
    // is water the board left behind, so it has to be gone by the time the
    // board is in the air. It fades over the first sand rather than over the
    // whole change of mode.
    WAKE_SPEED.value += (Math.min(SHIP.vel.length() / SPEED, 1) *
      (1 - THREE.MathUtils.smoothstep(RIDE.land, 0.02, 0.28)) * (1 - RIDE.dry) * (1 - TRICK.tuck) - WAKE_SPEED.value) * 0.12

    // The board goes where `Rider` put it, off his pelvis — see `CARRY_POS`.
    // The leash is drawn only while both its ends are where it was built for
    // — the plug on a board on the water and the cuff on an ankle on its deck.
    board.current.position.copy(CARRY.pos)
    board.current.quaternion.copy(CARRY.rot)
    // A board going over on its own has no leash either, for the same reason.
    const kick = TRICK.kind === 'kickflip' && TRICK.turn !== 0
    leash.current.visible = carried(RIDE.land) < 0.02 && !kick

    // The trick (`trick.ts`). A spin and a flip turn the pair of them about his
    // middle, so his feet never leave the pads and nothing has to be solved. A
    // kickflip turns the board about its own length and needs the room: half
    // its width, which he gives it by going up and it by going down.
    const round = TRICK.turn * Math.PI * 2
    man.current.position.y = kick ? KICK_UP * TRICK.tuck : 0
    if (kick) {
      board.current.position.y -= KICK_DOWN * TRICK.tuck
      board.current.quaternion.multiply(_q.setFromAxisAngle(_AZ, round))
    }
    const g = pair.current
    if (TRICK.kind === 'flip') g.quaternion.setFromAxisAngle(_AX, -round)
    else if (TRICK.kind === 'air') {
      // Laid over a little as it goes round, or it is a man on a turntable.
      g.quaternion.setFromAxisAngle(_AZ, SPIN_LEAN * TRICK.tuck * Math.sign(TRICK.turn))
        .multiply(_q.setFromAxisAngle(_AY, round))
    } else g.quaternion.identity()
    const mid = MIDDLE + (MIDDLE_AFOOT - MIDDLE) * RIDE.land
    g.position.set(0, mid, 0).sub(_v.set(0, mid, 0).applyQuaternion(g.quaternion))
  })

  return (
    <group visible={visible}>
      <group ref={pair}>
      {/* Everything the board is, in one group, because all of it is picked
          up together — hull, pads, fins and the leash. */}
      <group ref={board}>
        {/* The board itself. Its own `Suspense`, so that the leash and the
            wake — geometry this file builds — are there the frame the surfer
            is chosen, and the two files arrive when they arrive. */}
        <Suspense fallback={null}>
          <Surfboard />
        </Suspense>

        {/* The leash, and the cuff it ends in. In the board's group because it
            is the board's: when he picks the board up the whole thing goes with
            it, and `useFrame` above hides it for the walk — a leash trailing
            from a carried board to nothing is worse than no leash. */}
        <group ref={leash} userData={{ soon: true }}>
          <mesh geometry={kit.leashGeo} material={kit.cord} />
          <mesh geometry={kit.cuffGeo} material={kit.cuff} />
        </group>
      </group>

      {/* And the man. Outside the group above, because he is the one who
          carries it. */}
      {/* `?debug&off=rider` hides his body and nothing else: the rig still
          runs, so the board is still carried and the leash still knows
          where his ankle is. See `device.ts`. */}
      <group ref={man} visible={!off('rider')}>
        <Suspense fallback={null}>
          <Rider visible={visible} onLoad={onRider} />
        </Suspense>
      </group>
      </group>

      {/* The wake stays on the water, where it belongs: it is the sea's mark
          and not a thing the board wears. */}
      <mesh geometry={kit.wakeGeo} material={FOAM} position-y={0.015} />
    </group>
  )
}

/**
 * The rider, and the only character in this world that comes out of a file —
 * and since the third pass, his board with him. `tools/surfer.py` argues the
 * case; the short version is that every other craft here is a hull — a solid
 * of revolution with things bolted to it, which is what code is good at — and
 * a person is one skin over a skeleton, which is what eleven cylinders and
 * eight spheres could not close a shoulder seam on.
 *
 * One mesh, and — unlike every landmark, which is flattened with its transform
 * baked in — its node hierarchy is kept, because the hierarchy is the skeleton
 * and flattening it would be throwing the rig away. The material is where the
 * two pipelines part: a landmark asks for its material by name prefix and gets
 * TSL, and this asks for nothing — the colour is a basecolour texture in the
 * file, and the file's own UVs say where it goes. It is a wetsuit with a face
 * above it and a board with a graphic on it, and no prefix was going to say
 * either.
 *
 * How the rider is lit: like the rest of the world, and it took three passes
 * to get there. The second rider was drawn — toon steps, a sunward rim, a
 * neoprene glint — because his colour was painted flat into COLOR_0 and the
 * sun is ahead of the ship, so the visitor got his shadow side with no edge
 * of its own. The third rider shipped unlit first, on the reasoning that a
 * generator's basecolour already has its shading in it; and Seb's eye said
 * what the reasoning missed, which is that a black wetsuit with no light on
 * it does not sit in a world that has one. So: `MeshStandardNodeMaterial`
 * with the texture, under the same sun and the same fill as every hull and
 * every island, roughness a little under a hull's because neoprene is wet.
 * The ink outline stays — it is the one thing that kept the shadow side
 * legible on every rider, and it costs the bloom nothing.
 *
 * One material a file, built from the one the loader made: the loader's own
 * `MeshStandardMaterial` is what carries the texture, colour space set, and
 * the swap keeps that and drops the rest. The cast is the narrow one at a
 * library boundary that CLAUDE.md allows — `map` is on every material the
 * loader can produce for a textured primitive and on none of the types.
 *
 * The texture is the anime repaint — the generator's own, reduced to a dozen
 * flat colours by `tools/flatten.py` and written back into the glb — and the
 * light on it is `toon.ts`'s cel bands, like every standard material here.
 */
const lit = (loaded: THREE.Material, dark = true): THREE.MeshStandardNodeMaterial => {
  const own = (loaded as THREE.Material & { map?: THREE.Texture | null }).map ?? null
  const map = own && asBytes(own)
  if (import.meta.env.DEV && !map) throw new Error(`${loaded.name}: no basecolour — rebuild it with its tools/ script`)
  const mat = new THREE.MeshStandardNodeMaterial({ map, roughness: 0.55, metalness: 0 })
  // A phone draws the boat small and from behind, in timbers that are nearly
  // black under a violet fill a quarter as bright: a hole in the picture. The
  // darks are lifted there and leaned toward blue, and the lights hardly move.
  // `dark` is the boat's alone since he was painted in colours that are not.
  if (PHONE && dark && map) {
    mat.colorNode = texture(map).rgb.pow(0.72).mul(1.15).add(vec3(0.02, 0.025, 0.04))
    mat.userData.ink = THIN_INK
  }
  return mat
}

/**
 * The outline: the same geometry again, inside out, grown a centimetre along
 * its own normals. Back faces only, so what survives the depth test is the
 * sliver that pokes out past the silhouette of the real mesh — a line that is
 * thick where the surface turns away and absent where it faces you, which is
 * how an inked drawing weights its own outline.
 *
 * A centimetre is chosen against the model and not against the screen: the
 * camera sits at a fixed distance astern and never dollies, so a fixed offset
 * in metres is a near-enough-fixed offset in pixels, and the alternative —
 * scaling the push by view depth — is arithmetic for a problem this world does
 * not have. It is `MeshBasicNodeMaterial` because an outline is not lit, and it
 * declares no emissive, so it costs nothing at the bloom.
 *
 * It skins for free, and that is not luck. `NodeMaterial.setupPosition` runs
 * the skinning node *before* it reads `positionNode`, and the skinning node
 * assigns into `positionLocal` and `normalLocal` themselves — so the two names
 * below are already the deformed position and the deformed normal by the time
 * this expression is built, and the outline follows every bone the rider has.
 */
const OUTLINE = new THREE.MeshBasicNodeMaterial({ color: '#0a0d14', side: THREE.BackSide })
// Half of it on a phone, where a centimetre is a pixel and every fold has two.
// And all of it two centimetres further off. Where the skin folds, beside his
// nose and under his arm, the far side of the fold came out through the near one
// as a black slit; an edge with nothing close behind it is where it was.
const grown = positionLocal.add(normalLocal.mul(PHONE ? 0.005 : 0.011))
const eye = modelWorldMatrixInverse.mul(vec4(cameraPosition, 1)).xyz
OUTLINE.positionNode = grown.add(grown.sub(eye).normalize().mul(0.02))

/* ------------------------------------------------------------ the rider moves
 *
 * Seventeen bones out of `tools/surfer.py`, bent every frame from `RIDE`.
 *
 * The problem this solves is that a man welded to his board reads as a figurine
 * of a surfer. Everything under him already moved — the sea, the bank, the
 * three metres of air off a roller — and he held one crouch through all of it,
 * which is the one thing in the world that could be *more* wrong the better the
 * water got.
 *
 * What it is not: there is no clip and no animation mixer in the file, and the
 * glb carries no animation either. Every angle below is a sum of the numbers
 * in `RIDE`, so what the rider does is a response and not a playback —
 * he leans into a carve because the heading is turning, he folds on a landing
 * because the hull just took an impact, and a wave nobody has ridden before is
 * ridden correctly the first time. It also means the rest pose is the shipped
 * model exactly: with no input, every sum is zero and every bone is where
 * Blender put it, to the vertex.
 *
 * Two halves, and they are not the same mechanism.
 *
 * *The upper body is forward kinematics.* Hips, spine, chest, neck, head and
 * both arms are told how far to rotate about board space's own axes — x across
 * the deck, y up, z out the nose — and their children come along. That is the
 * right model for a limb whose end is in the air: an arm counterweighting a
 * turn does not have a target, it has a swing.
 *
 * *The legs are inverse kinematics,* because a foot is not in the air. It is on
 * the deck, and it stays there: `Ship.tsx` builds the board and
 * `tools/surfer.py` puts the soles against it, so both ankles are constants in
 * board space and the only honest way to move the hips is to solve the knees
 * for them. Two bones and a fixed target is the case with a closed form — one
 * triangle, no iteration, no solver — and what it buys is that every drop of
 * the hips, every lean over the rail and every landing compression comes out as
 * a leg that bends, rather than as a rider sliding through his own board.
 */

const _v = new THREE.Vector3()
const _hip = new THREE.Vector3()
const _to = new THREE.Vector3()
const _pole = new THREE.Vector3()
const _knee = new THREE.Vector3()
const _foot = new THREE.Vector3()
const _aim = new THREE.Vector3()
const _dir = new THREE.Vector3()
const _q = new THREE.Quaternion()
/** Where along the board his hips are on foot (`_hipsZ`), for what sits him down. */
const HIPS = { z: -0.3 }
/** What the telescope on the crag goes round: every island there is a clear line to,
 *  and the lighthouse. */
const SIGHTS = inOrder([
  ...LANDMARKS.map((l): Sight => ({ slug: l.slug, x: l.pos[0], y: l.pos[1] + 1.4, z: l.pos[2], r: Math.max(l.radius, 5.5) })),
  { slug: null, x: LIGHT.x, y: LIGHT.h / 2, z: LIGHT.z, r: 9 },
].filter(clear))
const _spy = { x: 0, y: 0, z: 0, fov: 45, at: -1 }
const _surf: Surf = { hold: 0, vx: 0, vz: 0, in: false, hit: false }
const _pipe: Shape = { h: 0, r: 0, hollow: 0, over: 0, spent: 0 }
const _in = { s: 0, y: 0 }
const _in2 = { s: 0, y: 0 }
const _xz = { x: 0, z: 0 }
const _bodyM = new THREE.Matrix4()
const _bodyQ = new THREE.Quaternion()
const _rigQ = new THREE.Quaternion()
const _side = new THREE.Vector3()
const _by = new THREE.Vector3()
const _bz = new THREE.Vector3()
/** How big he is in there, of himself: there is nothing in a barrel to tell the size
 *  of it by but him, so he is what is drawn smaller. */
const SMALL = 0.62
const _sat = { x: 0, z: 0, yaw: 0 }
const _qt = new THREE.Quaternion()
const _qSpy = new THREE.Quaternion()
const _qa = new THREE.Quaternion()
const _qb = new THREE.Quaternion()
const _qi = new THREE.Quaternion()
const _qf = new THREE.Quaternion()
const _bx = new THREE.Vector3()
const _qc = new THREE.Quaternion()
const _ZERO = new THREE.Vector3()
const _mat = new THREE.Matrix4()
const _step = new THREE.Matrix4()
const _AX = new THREE.Vector3(1, 0, 0)
const _AY = new THREE.Vector3(0, 1, 0)
const _AZ = new THREE.Vector3(0, 0, 1)
const _ONE = new THREE.Vector3(1, 1, 1)
const _scale = new THREE.Vector3()

/**
 * A node's rest transform in the *model's* frame — board space, the same frame
 * `tools/surfer.py` is written in.
 *
 * Composed up the chain from local transforms rather than read off
 * `matrixWorld`, and that is the whole point: `matrixWorld` also carries the
 * ship's heading, its bank and the swell it is sitting on, none of which is a
 * fact about the rider. This is the same numbers Blender exported, whatever the
 * hull is doing this frame.
 */
function restOf(o: THREE.Object3D, root: THREE.Object3D, out: THREE.Matrix4): THREE.Matrix4 {
  out.identity()
  for (let n: THREE.Object3D | null = o; n && n !== root; n = n.parent) {
    out.premultiply(_step.compose(n.position, n.quaternion, n.scale))
  }
  return out
}

/**
 * One bone, plus what it takes to rotate it about a board-space axis.
 *
 * A bone's `quaternion` is relative to its parent, and every angle in `ride()`
 * is written in board space, because "roll toward the inside of the turn" is a
 * sentence about the world and not about a femur. Converting an axis costs one
 * rotation by the parent's rest orientation inverted, and it is done once here
 * rather than three times a frame.
 *
 * The parent's *rest* orientation and not its current one, which is an
 * approximation and a deliberate one: a bone whose parent has already moved
 * turns about an axis a few degrees stale. At these amplitudes that is
 * invisible, and the alternative is a matrix update between every joint.
 */
type Joint = {
  bone: THREE.Bone
  rest: THREE.Quaternion
  ax: THREE.Vector3
  ay: THREE.Vector3
  az: THREE.Vector3
  from: THREE.Quaternion // the parent's rest rotation, board space
  into: THREE.Quaternion // and its inverse: board space -> the parent's frame
}

function jointOf(bone: THREE.Bone, root: THREE.Object3D): Joint {
  const parent = new THREE.Quaternion()
  restOf(bone.parent!, root, _mat).decompose(_v, parent, _scale)
  // Every axis below is rotated and not transformed, and the hips' offset in
  // `ride` is a distance in metres. Both assume the chain above a bone is a
  // rotation, which is what `tools/surfer.py` exports and what glTF's y-up
  // conversion leaves it as. A scale anywhere in it would quietly shrink the
  // whole pose instead of failing.
  console.assert(
    import.meta.env.PROD || Math.abs(_scale.x - 1) + Math.abs(_scale.y - 1) + Math.abs(_scale.z - 1) < 1e-4,
    `surfer.glb: \`${bone.name}\` sits under a scale of ${_scale.toArray()} — the rig assumes none`,
  )
  const from = parent.clone()
  parent.invert()
  return {
    bone,
    rest: bone.quaternion.clone(),
    ax: _AX.clone().applyQuaternion(parent),
    ay: _AY.clone().applyQuaternion(parent),
    az: _AZ.clone().applyQuaternion(parent),
    from,
    into: parent,
  }
}

/** A rotation whose Y is `dir` and whose Z is as much of `front` as is square
 *  to it — the bone convention, and how a limb's twist is decided rather than
 *  left to the shortest rotation. */
function frameQ(dir: THREE.Vector3, front: THREE.Vector3): THREE.Quaternion {
  const y = dir.clone().normalize()
  const z = front.clone().addScaledVector(y, -front.dot(y))
  if (z.lengthSq() < 1e-8) z.crossVectors(y, _AX)
  z.normalize()
  return new THREE.Quaternion().setFromRotationMatrix(
    new THREE.Matrix4().makeBasis(new THREE.Vector3().crossVectors(y, z), y, z))
}

/**
 * Rotate a joint about board space's x, y and z, on top of its rest pose.
 *
 * `j.ax` and its siblings are board space's axes in the parent's *rest*
 * frame, and a rotation about them is carried by whatever the parent has
 * done since — a fair approximation, because on the board a parent only
 * ever moves a few degrees. (The procedural walk broke that, standing the
 * trunk up 66° out of the stance; the clips never ask it of `bend`.)
 */
function bend(j: Joint, x: number, y: number, z: number, base: THREE.Quaternion = j.rest): void {
  const ax = j.ax, ay = j.ay, az = j.az
  _q.setFromAxisAngle(ax, x)
  _q.multiply(_qt.setFromAxisAngle(ay, y))
  _q.multiply(_qt.setFromAxisAngle(az, z))
  j.bone.quaternion.copy(base).premultiply(_q)
}

/**
 * Fold a joint further the way it is already folded. An elbow has one axis and
 * it is not one of board space's: it is the normal of the plane the arm is bent
 * in, which `rigOf` reads off the rest pose. One number opens and closes the
 * arm, and it stays anatomy rather than becoming a hinge in the wrong plane.
 */
function fold(j: Joint, axis: THREE.Vector3, angle: number, base: THREE.Quaternion = j.rest): void {
  j.bone.quaternion.copy(base).premultiply(_q.setFromAxisAngle(axis, angle))
}

/** An arm: three joints, the plane its elbow and wrist fold in, and — for
 *  the carrying arm's solve — its two lengths and its rest pose in board
 *  space. */
type Arm = {
  upper: Joint
  fore: Joint
  hand: Joint
  elbow: THREE.Vector3 // the fold axis, in the upper arm's frame
  wrist: THREE.Vector3 // the same axis, in the forearm's
  side: number         // +1 for the leading arm, -1 for the trailing one
  up: number           // shoulder to elbow
  low: number          // elbow to wrist
  d1: THREE.Vector3    // shoulder -> elbow at rest, board space
  d2: THREE.Vector3    // elbow -> wrist at rest
  hinge: THREE.Vector3 // the elbow's axis at rest, board space: d1 x d2
  q1: THREE.Quaternion // the upper arm's rest orientation, board space
  q2: THREE.Quaternion // the forearm's
}

/**
 * The carrying arm, on foot: where the wrist goes and which way the elbow
 * points, both in the *board's* own frame — the file's, origin on the
 * underside amidships, x across, y out of the deck, z to the nose.
 *
 * Measured, not chosen. Seb's ninth look settled the hold — the upper arm
 * out over the top rail, the forearm back in along the underside, the palm
 * flat on it — on the procedural stand the clips replaced, and these are
 * that arm's wrist and elbow read off the board it was holding: the wrist
 * 6.7 cm off the underside a little below the middle and 19 cm toward the
 * nose, the elbow 8.5 cm off it, up by the top rail. Held in the board's
 * frame and solved every frame, the hold no longer depends on how the chest
 * stands — which is the point, because the chest is a clip's now.
 */
const HOLD_WRIST = new THREE.Vector3(0.082, -0.067, 0.194)
const HOLD_ELBOW = new THREE.Vector3(-0.191, -0.085, 0.087)
/** The wrist bent toward the board, radians: a forearm is thicker than a
 *  hand, so a hand that continued the forearm's line would hover. */
const HOLD_FLEX = 0.45
/** How much of the pronation the forearm bone takes; the wrist takes the
 *  rest. All of it on one joint is a twisted elbow or a twisted wrist. */
const HOLD_TWIST = 0.5

/**
 * A leg, as the triangle the solver needs. `ankle` is where the sole is in
 * board space and it never changes — that is the constraint the whole thing
 * exists to honour on the board.
 */
type Leg = {
  thigh: THREE.Bone
  shin: THREE.Bone
  foot: THREE.Bone
  at: THREE.Vector3     // the hip joint, inside the hips bone's own frame
  ankle: THREE.Vector3  // the sole, in board space, fixed
  up: number            // thigh length
  low: number           // shin length
  pole: THREE.Vector3   // which way the knee points, in board space
  d1: THREE.Vector3     // hip -> knee at rest, normalised
  d2: THREE.Vector3     // knee -> ankle at rest, normalised
  q1: THREE.Quaternion  // and the three rest orientations, in board space
  q2: THREE.Quaternion
  q3: THREE.Quaternion
}

/**
 * One captured clip out of the file, ready to sample: an interpolant per
 * bone, the hips' track, and what one pass through it covers.
 *
 * `travel` is read off the hips' own track — the clips keep their root
 * motion (`tools/surfer.py`) — and it is the whole of what ties a clip to
 * the ground: a cycle that covers 1.5 m is played at whatever rate covers
 * the ground the craft covers, so the planted foot is still.
 */
type Clip = {
  dur: number
  rot: { i: number; at: THREE.Interpolant }[]
  pos: THREE.Interpolant
  travel: number // board units along +z, one pass
  speed: number  // travel / dur: the pace it was captured at
  z0: number     // where along z the hips start, board space: the stand-in's own spot
  down: Float32Array // per `CONTACT` step through the cycle, 1 with a foot on the ground
  duty: number   // and the share of the cycle that is
  /** When in the cycle each foot comes down, and where it is then, a leg each. */
  strikes: { at: number; x: number; z: number }[]
}

type Rig = {
  root: THREE.Object3D    // the model's root, the frame `restOf` composes in
  bones: THREE.Bone[]     // all seventeen, in the order `rest` and the poses keep them
  rest: THREE.Quaternion[]
  hips: Joint
  hipsHome: THREE.Vector3   // the hips bone's rest position, in its parent's frame
  hipsInto: THREE.Quaternion // board space -> that frame, for the offset below
  hipsFrom: THREE.Matrix4   // the hips bone's parent, in board space. Constant.
  hipsTurn: THREE.Quaternion // and that parent's rotation alone
  chestIdle: THREE.Quaternion // the chest's orientation standing in the idle clip, inverted — see `boardAt`
  spine: Joint
  chest: Joint
  neck: Joint
  head: Joint
  arms: Arm[]
  legs: Leg[]
  clips: Record<string, Clip>
  gaits: Clip[]  // walk, jog, run, sprint: the locomotion blend, slowest first
  // What the clips need to remember from frame to frame.
  phase: number  // 0..1 through a stride cycle, heel strike of his left foot at 0
  landing: number // seconds since his feet last met the ground, or past the clip
  slam: number    // last frame's RIDE.slam, to see a landing arrive
  ride: THREE.Quaternion[] // the riding pose, this frame, to blend from
  rideAt: THREE.Vector3
}

/** Every bone, and the order the pose arrays keep them in. */
const BONES = [
  'hips', 'spine', 'chest', 'neck', 'head',
  'armF_upper', 'armF_fore', 'armF_hand', 'armB_upper', 'armB_fore', 'armB_hand',
  'legF_thigh', 'legF_shin', 'legF_foot', 'legB_thigh', 'legB_shin', 'legB_foot',
] as const
/** The clips `tools/surfer.py` writes, and the four the locomotion blends. */
const CLIP_NAMES = ['idle', 'walk', 'jog', 'run', 'sprint', 'air', 'land'] as const
const GAITS = ['walk', 'jog', 'run', 'sprint'] as const

function rigOf(scene: THREE.Object3D, animations: THREE.AnimationClip[]): Rig {
  const bone = (name: string) => {
    const b = scene.getObjectByName(name) as THREE.Bone | undefined
    if (!b) throw new Error(`surfer.glb: no bone \`${name}\` — rebuild it with tools/surfer.py`)
    return b
  }
  const at = (name: string) => new THREE.Vector3().setFromMatrixPosition(restOf(bone(name), scene, _mat))
  const spin = (name: string) => {
    const q = new THREE.Quaternion()
    restOf(bone(name), scene, _mat).decompose(_v, q, _scale)
    return q
  }

  const hips = jointOf(bone('hips'), scene)
  const hipsFrom = restOf(hips.bone.parent!, scene, new THREE.Matrix4())
  const hipsTurn = new THREE.Quaternion()
  hipsFrom.decompose(_v, hipsTurn, _scale)

  const arm = (tag: string, side: number): Arm => {
    const upper = jointOf(bone(`${tag}_upper`), scene)
    const fore = jointOf(bone(`${tag}_fore`), scene)
    const hand = jointOf(bone(`${tag}_hand`), scene)
    // The plane the arm is already bent in. A nearly straight arm makes a short
    // cross product but never a zero one — the rider's are both bent — and the
    // fallback is there because a rig is a file and files change.
    const a = new THREE.Vector3().subVectors(at(`${tag}_fore`), at(`${tag}_upper`))
    const b = new THREE.Vector3().subVectors(at(`${tag}_hand`), at(`${tag}_fore`))
    const up = a.length()
    const low = b.length()
    a.normalize()
    b.normalize()
    const axis = new THREE.Vector3().crossVectors(a, b)
    if (axis.lengthSq() < 1e-8) axis.crossVectors(b, _AY)
    axis.normalize()
    return {
      upper, fore, hand, side, up, low, d1: a, d2: b, hinge: axis.clone(),
      q1: spin(`${tag}_upper`), q2: spin(`${tag}_fore`),
      elbow: axis.clone().applyQuaternion(spin(`${tag}_upper`).invert()),
      wrist: axis.clone().applyQuaternion(spin(`${tag}_fore`).invert()),
    }
  }

  const leg = (tag: string): Leg => {
    const hip = at(`${tag}_thigh`)
    const knee = at(`${tag}_shin`)
    const ankle = at(`${tag}_foot`)
    const span = new THREE.Vector3().subVectors(ankle, hip).normalize()
    const pole = new THREE.Vector3().subVectors(knee, hip)
    pole.addScaledVector(span, -pole.dot(span)).normalize()
    return {
      thigh: bone(`${tag}_thigh`), shin: bone(`${tag}_shin`), foot: bone(`${tag}_foot`),
      at: bone(`${tag}_thigh`).position.clone(),
      ankle, pole,
      up: hip.distanceTo(knee),
      low: knee.distanceTo(ankle),
      d1: new THREE.Vector3().subVectors(knee, hip).normalize(),
      d2: new THREE.Vector3().subVectors(ankle, knee).normalize(),
      q1: spin(`${tag}_thigh`), q2: spin(`${tag}_shin`), q3: spin(`${tag}_foot`),
    }
  }

  const bones = BONES.map(bone)
  const index = new Map<string, number>(BONES.map((n, i) => [n, i]))
  const hipsHome = hips.bone.position.clone()
  const hipsInto = hipsTurn.clone().invert()

  /**
   * The clips, out of the file's animations, each track bound to its bone
   * by index. The hips' track carries the root motion `tools/surfer.py`
   * left in, measured here along board z and taken back out when sampled.
   */
  const clips = {} as Record<string, Clip>
  for (const name of CLIP_NAMES) {
    const anim = animations.find((a) => a.name === name)
    if (!anim) throw new Error(`surfer.glb: no \`${name}\` clip — rebuild it with tools/surfer.py`)
    const rot: Clip['rot'] = []
    let pos: THREE.Interpolant | null = null
    for (const track of anim.tracks) {
      const [node, prop] = track.name.split('.')
      const i = index.get(node)
      if (i === undefined) continue
      if (prop === 'quaternion') {
        rot.push({ i, at: new THREE.QuaternionLinearInterpolant(track.times, track.values, 4, new Float32Array(4)) })
      } else if (prop === 'position' && i === 0) {
        pos = new THREE.LinearInterpolant(track.times, track.values, 3, new Float32Array(3))
      }
    }
    if (import.meta.env.DEV) {
      console.assert(rot.length === BONES.length, `surfer.glb: \`${name}\` moves ${rot.length} of ${BONES.length} bones`)
    }
    if (!pos) throw new Error(`surfer.glb: \`${name}\` has no hips track — rebuild it with tools/surfer.py`)
    const a = new THREE.Vector3().fromArray(pos.evaluate(0)).applyQuaternion(hipsTurn)
    const b = new THREE.Vector3().fromArray(pos.evaluate(anim.duration)).applyQuaternion(hipsTurn)
    const travel = b.z - a.z
    clips[name] = {
      dur: anim.duration, rot, pos, travel, speed: travel / anim.duration,
      z0: _v.fromArray(pos.evaluate(0)).applyMatrix4(hipsFrom).z, down: new Float32Array(CONTACT), duty: 1, strikes: [],
    }
  }
  const gaits = GAITS.map((n) => clips[n])
  if (import.meta.env.DEV) {
    // Slowest first, or the blend below picks the wrong pair.
    for (let i = 1; i < gaits.length; i++) {
      console.assert(gaits[i].speed > gaits[i - 1].speed, `surfer.glb: \`${GAITS[i]}\` is not faster than \`${GAITS[i - 1]}\``)
    }
  }

  const rig: Rig = {
    root: scene, bones, rest: bones.map((b) => b.quaternion.clone()),
    hips, hipsHome, hipsInto, hipsFrom, hipsTurn,
    chestIdle: new THREE.Quaternion(),
    spine: jointOf(bone('spine'), scene),
    chest: jointOf(bone('chest'), scene),
    neck: jointOf(bone('neck'), scene),
    head: jointOf(bone('head'), scene),
    arms: [arm('armF', 1), arm('armB', -1)],
    legs: [leg('legF'), leg('legB')],
    clips, gaits,
    phase: 0, landing: 1e3, slam: 0,
    ride: bones.map(() => new THREE.Quaternion()), rideAt: new THREE.Vector3(),
  }

  /**
   * The chest as the idle clip stands it, which is the posture `CARRY_POS`
   * and `CARRY_ROT` describe: see `boardAt`.
   */
  {
    sample(rig, clips.idle, 0, 1)
    pose(rig)
    restOf(rig.chest.bone, scene, _mat).decompose(_v, rig.chestIdle, _scale)
    rig.chestIdle.invert()
    // And where in each gait a foot is on the ground: both ankles read off
    // the posed clip at `CONTACT` steps round the cycle, down where the
    // lower of the two is within a few centimetres of its lowest.
    for (const c of gaits) {
      const low = new Float32Array(CONTACT)
      const ankles = rig.legs.map(() => [] as THREE.Vector3[])
      for (let i = 0; i < CONTACT; i++) {
        sample(rig, c, (i / CONTACT) * c.dur, 1)
        pose(rig)
        rig.legs.forEach((l, k) => ankles[k]!.push(new THREE.Vector3().setFromMatrixPosition(restOf(l.foot, scene, _mat))))
        low[i] = Math.min(...ankles.map((a) => a[i]!.y))
      }
      // And each foot's own footfall: the start of the longest it is down for.
      c.strikes = ankles.map((a) => {
        const floor = Math.min(...a.map((p) => p.y)) + 0.03
        const on = (i: number) => a[(i + CONTACT) % CONTACT]!.y < floor
        let at = 0, most = 0
        for (let i = 0; i < CONTACT; i++) {
          if (!on(i) || on(i - 1)) continue
          let n = 1
          while (n < CONTACT && on(i + n)) n++
          if (n > most) { most = n; at = i }
        }
        return { at: at / CONTACT, x: a[at]!.x, z: a[at]!.z }
      })
      const floor = Math.min(...low)
      let n = 0
      for (let i = 0; i < CONTACT; i++) n += c.down[i] = low[i] < floor + 0.03 ? 1 : 0
      c.duty = n / CONTACT
    }
    bones.forEach((b, i) => b.quaternion.copy(rig.rest[i]))
    hips.bone.position.copy(hipsHome)
  }

  /**
   * The one claim the riding legs rest on, checked against the file it was
   * just read from: solve the legs with the hips exactly where Blender left
   * them and every bone must come back to the rest rotation it already has.
   *
   * It is the closed form's own identity — the triangle that produced `pole`
   * has to be the triangle `reach` reconstructs from it — so a failure here is
   * a real one: a leg chain renamed, a bone that stopped being connected to its
   * parent, a scale in the export. All three would otherwise show up as a rider
   * whose legs are subtly, permanently in the wrong place, which is exactly the
   * kind of wrong nobody spots in a screenshot.
   */
  if (import.meta.env.DEV) {
    for (const l of rig.legs) {
      const was = [l.thigh, l.shin, l.foot].map((b) => b.quaternion.clone())
      reach(l, restOf(l.thigh.parent!, scene, new THREE.Matrix4()), spin('hips'))
      const off = Math.max(...[l.thigh, l.shin, l.foot]
        .map((b, i) => b.quaternion.angleTo(was[i])))
      console.assert(off < 1e-3, `surfer.glb: the ${l.thigh.name} chain solves ` +
        `${(off * 180 / Math.PI).toFixed(2)}deg off its own rest pose`)
      ;[l.thigh, l.shin, l.foot].forEach((b, i) => b.quaternion.copy(was[i]))
    }
  }
  return rig
}

/**
 * Two bones to a fixed foot, in closed form.
 *
 * The hip has moved and the ankle has not, so the knee is wherever it has to be
 * to make the two lengths meet — one intersection of two spheres, which is a
 * circle, and `pole` picks the point on it. Taking the rest knee's own offset
 * as the pole is what makes this exact at rest: with the hips home the triangle
 * solves back to the pose Blender sculpted, to the last decimal, so the rider
 * standing still is the model and not an approximation of it.
 *
 * The reach is clamped short of straight. A leg at full extension has no plane
 * left to bend in and the knee snaps to wherever the pole happens to point,
 * which is the classic pop; a millimetre of slack costs nothing and there is no
 * pop.
 *
 * This is the board's solve: the soles on the deck, the knees paying for
 * everything the hips do. On foot the clips place the legs and `ground` only
 * moves the feet the few centimetres the hillside asks.
 */
/** How hard a knee on the board is drawn over its toes, against the pose's
 *  own pole. Riding only: on foot the clips put the knees where people do. */
const TOES = 0.6
const _toe = new THREE.Vector3()
function reach(leg: Leg, from: THREE.Matrix4, turn: THREE.Quaternion,
  ankle: THREE.Vector3 = leg.ankle, aim: THREE.Vector3 = leg.pole,
  foot: THREE.Quaternion = leg.q3, toes = 0): void {
  const hip = _hip.copy(leg.at).applyMatrix4(from)
  const to = _to.subVectors(ankle, hip)
  const span = THREE.MathUtils.clamp(
    to.length(), Math.abs(leg.up - leg.low) + 1e-3, leg.up + leg.low - 1e-3)
  to.normalize()

  const along = (span * span + leg.up * leg.up - leg.low * leg.low) / (2 * span)
  const out = Math.sqrt(Math.max(leg.up * leg.up - along * along, 0))
  // The knee goes where the sculpted pose pointed it, drawn toward where the
  // toes point: a knee over its toes is a knee that can take weight, and the
  // pose's own pole alone let the front one wander 12 cm off them in a carve.
  const pole = _pole.copy(aim).addScaledVector(_toe.set(0, 1, 0).applyQuaternion(foot), toes)
  pole.addScaledVector(to, -pole.dot(to))
  if (pole.lengthSq() < 1e-8) pole.set(0, 1, 0).addScaledVector(to, -to.y)
  pole.normalize()
  const knee = _knee.copy(hip).addScaledVector(to, along).addScaledVector(pole, out)

  // Each bone: the rotation that takes its rest direction to its new one, laid
  // on its rest orientation, then expressed in whatever its parent now is.
  _qa.setFromUnitVectors(leg.d1, _dir.subVectors(knee, hip).normalize()).multiply(leg.q1)
  leg.thigh.quaternion.copy(_qa).premultiply(_qi.copy(turn).invert())
  _qb.setFromUnitVectors(leg.d2, _dir.subVectors(ankle, knee).normalize()).multiply(leg.q2)
  leg.shin.quaternion.copy(_qb).premultiply(_qi.copy(_qa).invert())
  // And the foot keeps the board-space orientation it was sculpted with, which
  // is flat on the deck. Everything above it has moved; a sole has not.
  leg.foot.quaternion.copy(foot).premultiply(_qi.copy(_qb).invert())
}

const _gy = new THREE.Vector3()
const _gx = new THREE.Vector3()
const _gz = new THREE.Vector3()
const _gn = new THREE.Vector3()
const _gp = new THREE.Vector3()
const _gX = new THREE.Vector3()
const _gY = new THREE.Vector3()
const _gZ = new THREE.Vector3()
const _qg = new THREE.Quaternion()
const _qh = new THREE.Quaternion()
const _qw = new THREE.Quaternion()

/**
 * The carrying hand, laid on the board.
 *
 * `carry()` puts the arm where `HOLD_WRIST` and `HOLD_ELBOW` say and hands it
 * here; this is the palm. It cannot be a constant, because the palm has to
 * face the *board*, and where the board's underside faces is a fact about the
 * board, and where the board's underside faces is `boardAt`'s, not the
 * wrist's. So it is solved: the
 * underside's normal is read off the chest as it stands this frame, the
 * forearm's line off the forearm, and the hand is set to run on down that
 * line — bent `HOLD_FLEX` toward the board — with its palm square to the
 * normal.
 *
 * The twist that takes is a pronation, and a real one happens along the
 * forearm, between an elbow that does not turn and a wrist that does. There
 * is one forearm bone, so `HOLD_TWIST` of the angle goes on it and the rest
 * lands at the wrist when the hand is set.
 */
function hold(r: Rig, a: Arm): void {
  // The underside's normal, out toward the arm, in the frame the bones are read in.
  boardAt(r, _gp, _qg)
  _gn.set(0, -1, 0).applyQuaternion(_qg)
  // The forearm's line, and the palm as the fold left it.
  restOf(a.fore.bone, r.root, _mat).decompose(_v, _qf, _scale)
  _gy.copy(_AY).applyQuaternion(_qf)
  restOf(a.hand.bone, r.root, _mat).decompose(_v, _qh, _scale)
  _gx.copy(_AX).applyQuaternion(_qh)
  // The pronation: from where the palm faces to the board, about the forearm.
  _gz.copy(_gn).negate()
  _gz.addScaledVector(_gy, -_gz.dot(_gy)).normalize()
  _gp.copy(_gx).addScaledVector(_gy, -_gx.dot(_gy)).normalize()
  const psi = Math.atan2(_gy.dot(_bx.copy(_gp).cross(_gz)), _gp.dot(_gz))
  a.fore.bone.quaternion.multiply(_qt.setFromAxisAngle(_AY, HOLD_TWIST * psi))
  // The hand: along the forearm as it is now, tipped toward the board, palm on it.
  restOf(a.fore.bone, r.root, _mat).decompose(_v, _qf, _scale)
  _gy.copy(_AY).applyQuaternion(_qf)
  _gp.copy(_gn).addScaledVector(_gy, -_gn.dot(_gy)).normalize()
  _gY.copy(_gy).multiplyScalar(Math.cos(HOLD_FLEX)).addScaledVector(_gp, -Math.sin(HOLD_FLEX)).normalize()
  _gX.copy(_gn).negate()
  _gX.addScaledVector(_gY, -_gX.dot(_gY)).normalize()
  _gZ.copy(_gX).cross(_gY)
  a.hand.bone.quaternion.setFromRotationMatrix(_mat.makeBasis(_gX, _gY, _gZ)).premultiply(_qf.invert())
}

/**
 * Where the carried board is this frame, in board space: its origin and its
 * orientation. `CARRY_POS` and `CARRY_ROT` are written in the frame of a man
 * standing up and facing the way he walks — x his left, y up, z ahead —
 * which on foot is board space itself, hung off his trailing shoulder; that
 * is the idle clip's posture, and `chestIdle` is its chest.
 *
 * The board goes with the shoulder wherever it goes, and with only
 * `CARRY_FOLLOW` of what the chest does since that posture. Hung off the
 * chest outright, it swung through sixty degrees a stride on the run clip
 * — a board under an arm is clamped between the arm and the ribs, and it
 * rides the torso's turn much less than the torso does.
 */
const CARRY_FOLLOW = 0.35
function boardAt(r: Rig, pos: THREE.Vector3, rot: THREE.Quaternion): void {
  restOf(r.chest.bone, r.root, _mat).decompose(_v, rot, _scale)
  rot.multiply(r.chestIdle)
  rot.slerpQuaternions(_ID, rot, CARRY_FOLLOW)
  pos.setFromMatrixPosition(restOf(r.arms[1].upper.bone, r.root, _mat))
    .add(_cp.copy(CARRY_POS).applyQuaternion(rot))
  rot.multiply(CARRY_ROT)
}
const _ID = new THREE.Quaternion()

/**
 * The carrying arm: shoulder where the chest has it, wrist on the board's
 * underside, elbow toward `HOLD_ELBOW` — two bones in closed form, like a
 * leg, but with the twist decided rather than left to the shortest arc: each
 * bone's frame is rebuilt from its new direction and the elbow's new hinge,
 * and mapped from the same two things at rest, so the elbow folds the way it
 * folded in the A-pose the skin was weighted in.
 */
function carry(r: Rig, a: Arm): void {
  boardAt(r, _foot, _qw)
  armTo(r, a, _to.copy(HOLD_WRIST).applyQuaternion(_qw).add(_foot),
    _aim.copy(HOLD_ELBOW).applyQuaternion(_qw).add(_foot))
  hold(r, a)
}

/** An arm's two bones to put its wrist at `wrist`, its elbow out toward
 *  `elbowAt`, both in board space — `carry`'s solve, and the riding arms'. */
function armTo(r: Rig, a: Arm, wrist: THREE.Vector3, elbowAt: THREE.Vector3): void {
  const shoulder = _hip.setFromMatrixPosition(restOf(a.upper.bone, r.root, _mat))
  const d = _dir.subVectors(wrist, shoulder)
  const span = THREE.MathUtils.clamp(d.length(), Math.abs(a.up - a.low) + 1e-3, a.up + a.low - 1e-3)
  d.normalize()
  const along = (span * span + a.up * a.up - a.low * a.low) / (2 * span)
  const out = Math.sqrt(Math.max(a.up * a.up - along * along, 0))
  _pole.subVectors(elbowAt, shoulder)
  _pole.addScaledVector(d, -_pole.dot(d)).normalize()
  const elbow = _knee.copy(shoulder).addScaledVector(d, along).addScaledVector(_pole, out)
  const d1 = _gy.subVectors(elbow, shoulder).normalize()
  const d2 = _gx.copy(shoulder).addScaledVector(d, span).sub(elbow).normalize()
  const hinge = _gz.crossVectors(d1, d2).normalize()
  _qa.copy(frameQ(d1, hinge)).multiply(frameQ(a.d1, a.hinge).invert()).multiply(a.q1)
  _qb.copy(frameQ(d2, hinge)).multiply(frameQ(a.d2, a.hinge).invert()).multiply(a.q2)
  restOf(r.chest.bone, r.root, _mat).decompose(_v, _qc, _scale)
  a.upper.bone.quaternion.copy(_qa).premultiply(_qc.invert())
  a.fore.bone.quaternion.copy(_qb).premultiply(_qa.invert())
}

/**
 * A clip, onto the pose arrays: its rotations slerped in by `w` over what is
 * already there, and the hips' position lerped the same, with the ground the
 * clip covers taken back out and the whole of it moved from where the A-pose
 * stood — the origin — to where the rider stands on the craft: the crouch's
 * own spot along the board, and `FOOT_DROP` up, which is the sand.
 */
const POSE = BONES.map(() => new THREE.Quaternion())
const POSE_AT = new THREE.Vector3()
const _cq = new THREE.Quaternion()
const _cp = new THREE.Vector3()
function sample(r: Rig, c: Clip, t: number, w: number): void {
  if (w <= 0) return
  for (const { i, at } of c.rot) {
    _cq.fromArray(at.evaluate(t))
    if (w >= 1) POSE[i].copy(_cq)
    else POSE[i].slerp(_cq, w)
  }
  // Into board space, the root motion out, the stand-in's spot moved to his.
  _cp.fromArray(c.pos.evaluate(t)).applyMatrix4(r.hipsFrom)
  _cp.z += _hipsZ(r) - c.z0 - c.travel * (t / c.dur)
  _cp.y += FOOT_DROP
  _cp.applyMatrix4(_mat.copy(r.hipsFrom).invert())
  if (w >= 1) POSE_AT.copy(_cp)
  else POSE_AT.lerp(_cp, w)
}
/** Where along the board his hips are at rest — the crouch's spot, and
 *  the one the camera, the carry and the leash were all composed on. */
const _hipsZ = (r: Rig) => _v.copy(r.hipsHome).applyMatrix4(r.hipsFrom).z

/** The pose arrays onto the bones. */
function pose(r: Rig): void {
  r.bones.forEach((b, i) => b.quaternion.copy(POSE[i]))
  r.hips.bone.position.copy(POSE_AT)
}

/**
 * On foot, and it is played rather than solved. See `tools/surfer.py`,
 * "the clips", for where the motion comes from and why.
 *
 * **The locomotion is one blend, and the ground drives it.** Four gaits,
 * slowest first — a walk, a jog, a run and a sprint — each with the pace it
 * was captured at, and the pace he is moving at picks the two either side
 * and how far between them, the way a blend space does. Below the walk it
 * is the idle and the walk. Then the one thing the procedural walk had right
 * and this keeps: **the phase is advanced by distance, not by time** — the
 * cycle goes round at the pace over the blended stride — so the planted
 * foot travels backward at the speed the body goes forward, whatever blend
 * is playing, and a man who stops, stops mid-step. At the default cruise of
 * 2.7 m/s that is a jog most of the way to a run; shift is a sprint.
 *
 * **The jump is its flight and its landing.** Off the ground, the air
 * clip is played by the arc's own progress (`RIDE.lift`, the vertical speed
 * over the launch speed: +1 leaving, 0 at the top, -1 arriving), weighted by
 * `RIDE.air`; and the frame the feet meet the ground again, the landing clip
 * starts, as deep as the landing was hard, fading out as the legs come back
 * up — less of it the faster he is going, because a runner lands running.
 *
 * Then two corrections the clips cannot know about: the hillside, which
 * lifts the uphill foot and lowers the other by what `RIDE.rise` and
 * `RIDE.cant` measure; and the board under his arm, which the trailing arm
 * holds whatever the clip was doing with it (`carry`).
 */
const LAND_FADE = 0.55
/**
 * How many strides a second the legs may turn over, and it is the one
 * number in the locomotion that is not the capture's. Up to the run the
 * rate that keeps a planted foot still is a natural one — 1.28 strides a
 * second at the 2.7 m/s cruise, 2.6 steps — but past it the pace outruns
 * every clip's stride and the legs spun: the sprint clip at the 6.5 m/s
 * boost was 2.4 strides a second, nearly five steps, which Seb saw.
 *
 * A faster runner does not cycle faster, he flies further: the time his
 * foot is down shrinks with the pace and the time he is off the ground
 * grows. So that is what happens here. While a foot is down the phase goes
 * at the planted rate, so it still does not slide; while none is, it goes
 * as slowly as it has to for the whole cycle to take `1 / CADENCE`. At the
 * boost that is 1.4 strides a second — 2.8 steps, a runner's 168 a minute —
 * with a longer float between the footfalls.
 */
const CADENCE = 1.4
/** How finely `rigOf` reads each gait's footfalls round its cycle. */
const CONTACT = 48
/** Slower than this, units a second, his feet are not heard. */
const SHUFFLE = 0.35
const _pelvis = new THREE.Matrix4()
function afoot(r: Rig, t: number, dt: number): void {
  const pace = RIDE.pace
  const g = r.gaits
  // The pair, and how far between them.
  let lo = r.clips.idle
  let hi = g[0]
  let k = 0
  if (pace <= g[0].speed) k = pace / g[0].speed
  else if (pace >= g[g.length - 1].speed) { lo = hi = g[g.length - 1]; k = 1 }
  else {
    for (let i = 1; i < g.length; i++) {
      if (pace <= g[i].speed) {
        lo = g[i - 1]
        hi = g[i]
        k = (pace - lo.speed) / (hi.speed - lo.speed)
        break
      }
    }
  }
  // The stride the blend covers, and the phase advanced over it — at the
  // rate that keeps a planted foot planted, and past `CADENCE` only while
  // one is: see `CADENCE`.
  const stride = lo === r.clips.idle ? hi.travel : lo.travel + (hi.travel - lo.travel) * k
  if (RIDE.air < 0.5) {
    const planted = pace / stride
    let rate = planted
    if (planted > CADENCE && lo !== r.clips.idle) {
      const at = Math.floor(r.phase * CONTACT) % CONTACT
      const down = lo.down[at] + (hi.down[at] - lo.down[at]) * k
      const duty = lo.duty + (hi.duty - lo.duty) * k
      // The cycle takes 1 / CADENCE: the stance at the planted rate, and the
      // flight at whatever is left over, but never faster than planted.
      const left = 1 / CADENCE - duty / planted
      const flying = left > 1e-3 ? Math.min((1 - duty) / left, planted) : planted
      rate = down * planted + (1 - down) * flying
    }
    const was = r.phase
    r.phase = (r.phase + rate * dt) % 1
    // A foot down, if the cycle has just gone past where one lands. Not for the shuffle
    // that is mostly the idle.
    if (pace > SHUFFLE) hi.strikes.forEach((b, i) => {
      const a = lo === r.clips.idle ? b : lo.strikes[i]!
      // Between the two gaits' own, the short way round.
      const turn = b.at - a.at
      const at = (a.at + (turn - Math.round(turn)) * k + 1) % 1
      if ((at - was + 1) % 1 > (r.phase - was + 1) % 1 || r.phase === was) return
      SHIP.falls++
      SHIP.fall.x = a.x + (b.x - a.x) * k
      SHIP.fall.z = a.z + (b.z - a.z) * k
    })
  }
  // Standing still is the idle, and invariant 6 holds it on its first frame.
  const idle = r.clips.idle
  if (lo === idle) sample(r, idle, REDUCED ? 0 : t % idle.dur, 1)
  else sample(r, lo, r.phase * lo.dur, 1)
  sample(r, hi, r.phase * hi.dur, k)

  // The hop.
  const air = r.clips.air
  sample(r, air, THREE.MathUtils.clamp((1 - RIDE.lift) / 2, 0, 1) * air.dur, RIDE.air)
  if (RIDE.slam > r.slam + 0.05) r.landing = 0
  r.slam = RIDE.slam
  r.landing += dt
  const land = r.clips.land
  const u = r.landing / land.dur
  if (u < 1) {
    sample(r, land, r.landing, Math.min(1, r.slam * 1.6 + 0.4) *
      (1 - THREE.MathUtils.smoothstep(u, LAND_FADE, 1)) *
      (1 - 0.7 * Math.min(pace / g[1].speed, 1)))
  }
  pose(r)
  untwist(r)

  // The hillside: each foot moved up or down by the ground under it, the
  // knee re-solved, the sole's orientation kept.
  if (RIDE.rise !== 0 || RIDE.cant !== 0) {
    for (const l of r.legs) {
      const ankle = _foot.setFromMatrixPosition(restOf(l.foot, r.root, _mat))
      const lift = THREE.MathUtils.clamp(RIDE.rise * ankle.z + RIDE.cant * ankle.x, TERRAIN_DOWN, TERRAIN_UP)
      if (lift === 0) continue
      restOf(l.foot, r.root, _mat).decompose(_v, _qf, _scale)
      const knee = _aim.setFromMatrixPosition(restOf(l.shin, r.root, _mat))
      const hip = _hip.setFromMatrixPosition(restOf(l.thigh, r.root, _mat))
      const pole = _pole.subVectors(knee, hip)
      ankle.y += lift
      // Its own matrix: `restOf` builds each step in `_step`, so handing it
      // `_step` as the result as well composed garbage — a hip somewhere
      // else, and legs solved from it swung out behind him.
      restOf(l.thigh.parent!, r.root, _pelvis).decompose(_v, _qt, _scale)
      reach(l, _pelvis, _qt, ankle, pole, _qf)
    }
  }
  carry(r, r.arms[1])
}

/**
 * How much of the shoulders' turn against the pelvis a man keeps when one of
 * his arms is clamped round a board. A runner's shoulders counter the stride
 * by thirty degrees and more, and the board, hung off the chest, swung with
 * them from under his arm to out behind him; with the arm locked a real one
 * runs square. Taken out at the spine, so the chest, the head and the free
 * arm all come with it.
 */
const SQUARE = 0.65
const _fh = new THREE.Vector3()
const _fc = new THREE.Vector3()
function untwist(r: Rig): void {
  restOf(r.hips.bone, r.root, _mat).decompose(_v, _qg, _scale)
  _fh.set(0, 0, 1).applyQuaternion(_qg)
  restOf(r.chest.bone, r.root, _mat).decompose(_v, _qh, _scale)
  _fc.set(0, 0, 1).applyQuaternion(_qh)
  const turn = Math.atan2(_fc.x, _fc.z) - Math.atan2(_fh.x, _fh.z)
  const yaw = Math.atan2(Math.sin(turn), Math.cos(turn))
  // About board y, laid on the spine in its parent's frame as it stands.
  restOf(r.spine.bone.parent!, r.root, _mat).decompose(_v, _qg, _scale)
  _qw.setFromAxisAngle(_AY, -SQUARE * yaw)
  r.spine.bone.quaternion.premultiply(_qg.clone().invert().multiply(_qw).multiply(_qg))
}

/**
 * The pose, and every number in it is an amplitude rather than an angle: what
 * arrives is `RIDE`, and what leaves is seventeen sums. This is the board;
 * on foot it is blended out toward `afoot`'s clips by `RIDE.land`, and the
 * change between them is that blend: the crouch rises into a man standing,
 * with a dip through the middle where he reaches for the board.
 *
 * The shape of it is two ideas, and the first one is the load-bearing one.
 *
 * **The legs work and the torso does not.** A surfer is a suspension unit with
 * a person balanced on top: the board goes where the water sends it, the head
 * stays where the horizon is, and everything between them is spent. The rider
 * is a child of `body`, so the hull's heel to a wave face is applied to him by
 * the scene graph before a single bone moves — the whole man, head included,
 * which is exactly the figurine the rig was supposed to stop being. The `tilt`
 * and `slope` terms below rotate that straight back *out* of him, most of it at
 * the hips and a diminishing share at each joint up the spine, so a rider
 * standing upright over a heeled board is not a pose. It is a subtraction.
 *
 * And it pays for itself twice, because both ankles are nailed to the deck: the
 * pelvis cannot rotate without one hip rising and the other dropping, which is
 * one leg extending and one folding, with no line of code saying so. That is
 * the whole reason the legs are worth a solver.
 *
 * `heave` is the same idea one derivative up — a deck accelerating upward at a
 * standing man makes him shorter — and it is what keeps the knees working in
 * ordinary chop instead of only on a landing.
 *
 * **The second idea is that what is left is graduated.** What the rider
 * *chooses* — leaning into a carve, looking through it — is a stack of
 * counter-rotations: the hips go with the turn, the chest goes less far, the
 * head goes further and rolls back to level the eyes, and the arms go the other
 * way to pay for all of it. Rotate them by the same amount and you get a plank
 * on a turntable.
 *
 * The idle layer is the last of it and it is smaller than it looks: breath, a
 * weight shift, a drift of the head, the hands riding the air. Four sines at
 * rates that share no common multiple, so a visitor parked on flat water never
 * sees it repeat. Invariant 6 switches all four off — `idle` is the only place
 * `REDUCED` reaches in here, because everything else is a response to something
 * the visitor did and stopping *those* would be a rider who ignores the sea.
 */
/**
 * What gives him weight. Everything in `RIDE` arrives at every joint on the
 * same frame, and a body where it does is a body in one piece: a turn is
 * started by the hips, the chest comes after, and the arms come last, go past
 * and settle. So the turn goes down him through three springs, each looser than
 * the one above, and the knees have one of their own, which is what makes a
 * landing sink, come back up a little high and then be over.
 *
 * `[where it is, how fast it is going]`, stepped toward its target. `give` is
 * the damping ratio: 1 arrives and stops, 0.3 swings twice. Nothing overshoots
 * for a visitor who asked for less motion (invariant 6).
 */
type Sway = [at: number, v: number]
const BODY: Record<'chest' | 'arms' | 'knees' | 'crouch' | 'hands', Sway> = {
  chest: [0, 0], arms: [0, 0], knees: [0, 0], crouch: [0, 0], hands: [0, 0],
}
const _aF = new THREE.Vector3()
const _aL = new THREE.Vector3()
const _aC = new THREE.Vector3()
const _aS = new THREE.Vector3()
const _aW = new THREE.Vector3()
const _aE = new THREE.Vector3()
function follow1(s: Sway, to: number, rate: number, give: number, dt: number): number {
  // In steps short enough for the stiffest of them on a slow frame.
  const n = Math.ceil(dt / 0.02)
  const h = dt / n
  for (let i = 0; i < n; i++) {
    s[1] += ((to - s[0]) * rate * rate - 2 * (REDUCED ? 1 : give) * rate * s[1]) * h
    s[0] += s[1] * h
  }
  return s[0]
}

/** How much taller he stands on a board that is going nowhere than in the
 *  crouch the file has, in metres, and at cruise. A charge, a carve and a
 *  landing take him back down to it: a man does not hold a squat to wait. */
const TALL = 0.13
/**
 * The upper back's round, in radians forward at the chest, and given back over
 * the neck and the head so that he still looks where he looked. The file's
 * crouch came with the whole bend in the small of the back and the chest a
 * few degrees *hollow* over it — a back arched like a man lifting with it —
 * where both of Seb's reference clips have it rounded over the board. With it
 * the chest is 9–13° forward of the spine at trim and the bend is shared out:
 * no joint of the back takes half of it (`body.ts`).
 */
const ROUND = 0.3
/** And this much of the small of the back's bend moved up to the chest, so
 *  that the lumbar joint is not the one taking a third of a right angle. */
const LOWER = 0.10
const TALL_CRUISE = 0.05
/** The pump: how often he works the board, a second, and how far his hips go. */
const PUMP_RATE = 0.85
const PUMP = 0.034

/**
 * Looking about: where his head has got to, -1 to 1. Holds and quick turns and
 * not a sine, because that is how a head moves: it goes to a thing and stays on
 * it. A new one every `LOOK_FOR` seconds, off the clock and nothing else.
 */
const LOOK_FOR = 2.6
function glance(t: number): number {
  const at = (n: number) => {
    const x = Math.sin(n * 127.1) * 43758.5453
    const u = x - Math.floor(x)
    // Two in five are straight ahead.
    return u < 0.4 ? 0 : ((u - 0.4) / 0.6) * 2 - 1
  }
  const n = Math.floor(t / LOOK_FOR)
  return at(n) + (at(n + 1) - at(n)) * THREE.MathUtils.smoothstep(t / LOOK_FOR - n, 0.84, 1)
}

/**
 * On foot: take `share` of the clip's pelvic roll back out. Motion capture has a
 * runner's hip dropping 10–16° each stride, retargeted onto a pelvis narrower
 * than the actor's, and from behind that read as a limp. The hips are turned
 * about the way they face by what is left, and the thighs and the spine are
 * given it back, so the legs and the trunk are where the clip had them and only
 * the pelvis between them has moved: the hip joints by a centimetre.
 */
/** How much of a stride's pelvic roll goes: about two thirds, which leaves the
 *  5° or so that a person running does drop a hip. */
const LEVEL_AFOOT = 0.65
const _lU = new THREE.Vector3()
const _lF = new THREE.Vector3()
const _lH = new THREE.Vector3()
const _lQ = new THREE.Quaternion()
const _lR = new THREE.Quaternion()
const _lK: THREE.Quaternion[] = [new THREE.Quaternion(), new THREE.Quaternion(), new THREE.Quaternion()]
function levelHips(r: Rig, share: number): void {
  if (share <= 0) return
  r.root.getWorldQuaternion(_lQ).invert()
  const up = _lU.copy(_AY).applyQuaternion(_lQ)
  const [f, b] = r.legs
  const line = _lH.setFromMatrixPosition(restOf(f!.thigh, r.root, _mat))
    .sub(_lF.setFromMatrixPosition(restOf(b!.thigh, r.root, _mat)))
  const tilt = Math.asin(THREE.MathUtils.clamp(line.dot(up) / line.length(), -1, 1))
  restOf(r.hips.bone, r.root, _mat).decompose(_v, _lQ, _scale)
  const facing = _lF.set(0, 0, 1).applyQuaternion(_lQ).projectOnPlane(up).normalize()
  // Which way about `facing` lifts the front hip: the sign of (facing × line)·up.
  const sign = Math.sign(_lH.crossVectors(facing, line).dot(up)) || 1
  _lR.setFromAxisAngle(facing, -sign * tilt * share)
  // The three that are to stay where they were, in board space, before.
  const keep = [f!.thigh, b!.thigh, r.spine.bone]
  keep.forEach((k, i) => restOf(k, r.root, _mat).decompose(_v, _lK[i]!, _scale))
  // The hips turned about their own origin, in board space:
  // local' = parent⁻¹ · R · parent · local.
  restOf(r.hips.bone.parent!, r.root, _mat).decompose(_v, _cq, _scale)
  r.hips.bone.quaternion.premultiply(_cq).premultiply(_lR).premultiply(_cq.invert())
  // …and the rest given back: local = hips'⁻¹ · before.
  restOf(r.hips.bone, r.root, _mat).decompose(_v, _lQ, _scale)
  _lQ.invert()
  keep.forEach((k, i) => k.quaternion.copy(_lK[i]!).premultiply(_lQ))
}

function ride(r: Rig, t: number, dt: number): void {
  const onFoot = RIDE.land
  const pick = Math.sin(Math.PI * onFoot)
  const s = Math.min(RIDE.speed, 1)
  const c = RIDE.turn
  const air = RIDE.air
  const slam = RIDE.slam
  // What the sea is doing to the deck, and what the rider is about to undo. On
  // the water only: airborne there is nothing to brace against, and a man
  // holding himself level against a board that is no longer on anything is a
  // man doing arithmetic.
  const grip = (1 - RIDE.air) * (1 - onFoot)
  const tilt = RIDE.tilt * grip
  const slope = RIDE.slope * grip
  const heave = RIDE.heave * grip
  // The craft's own lean gets the opposite treatment and a third of the gain:
  // enough that he is visibly more upright than his board through a carve,
  // nowhere near enough to look like he is not in it.
  const bank = RIDE.bank * grip
  // A trick: folded up for the middle of it, arms out for a spin and in for a
  // somersault, which is how either is turned at all.
  const tuck = TRICK.tuck
  const wide = TRICK.kind === 'flip' ? -0.25 * tuck : 0.45 * tuck
  const idle = REDUCED ? 0 : 1
  const breath = Math.sin(t * 1.7) * idle
  const sway = Math.sin(t * 1.19) * idle
  const drift = Math.sin(t * 0.71) * idle
  const flutter = Math.sin(t * 1.43) * idle

  // The turn as the chest has it, and as the arms do.
  const cc = follow1(BODY.chest, c, 9, 0.7, dt)
  const ca = follow1(BODY.arms, c, 6.5, 0.34, dt)
  const give = follow1(BODY.knees, 0.075 * heave + 0.10 * slam, 15, 0.42, dt)
  // How low: all the way up at rest, all the way down at a charge or a carve.
  const low = follow1(BODY.crouch, Math.min(Math.max(
    THREE.MathUtils.smoothstep(RIDE.speed, 0.15, 0.9) * (1 - TALL_CRUISE / TALL) +
    THREE.MathUtils.smoothstep(RIDE.speed, 1.2, 2) * (TALL_CRUISE / TALL),
    Math.abs(c) * s, air * 0.5, RIDE.tube * 1.25), 1.25), 4, 0.8, dt)
  const tall = (1 - low) * (1 - TRICK.tuck)
  // The pump, which is cruising's: under way, on the water, going straight.
  const pumping = idle * grip * THREE.MathUtils.smoothstep(RIDE.speed, 0.45, 0.95) *
    (1 - THREE.MathUtils.smoothstep(RIDE.speed, 1.3, 2)) * (1 - Math.min(Math.abs(c) * 1.6, 1)) * (1 - RIDE.dry)
  const beat = t * PUMP_RATE * Math.PI * 2
  const press = Math.sin(beat) * pumping
  const after = Math.sin(beat - 0.9) * pumping
  // And at rest he has a look round.
  const gaze = glance(t) * idle * (1 - THREE.MathUtils.smoothstep(Math.max(RIDE.speed, Math.abs(c)), 0.1, 0.5))

  // The hips, and they carry the ride. Two thirds of the wave's heel comes back
  // out here — the joint with the most travel under it and the one a person
  // actually uses — and the rest is spread up the spine below. What is left of
  // `turn` is small on purpose: the lean into a carve is the only thing this
  // joint does that is a decision rather than a reflex.
  const hipsX = -0.58 * slope + 0.13 * heave + 0.10 * slam + 0.03 * breath
  const hipsY = 0.13 * c + 0.05 * press, hipsZ = -0.58 * tilt - 0.18 * bank
  // And level. Taking out two thirds of the deck's pitch still left the line
  // between his hip joints following the board's nose up and down, and 5° low
  // at the front with the deck flat — the file's crouch, front knee higher than
  // the back — so with the nose up he stood with one hip in his ribs. What is
  // left after the bend is measured against gravity and taken back out about
  // the same axis, all of it at trim and less of it the harder he turns: a carve
  // is the one thing that is allowed to put a hip down (`body.ts`).
  const level = (1 - Math.min(Math.abs(cc) * 1.4, 1)) * (1 - onFoot)
  let even = 0
  if (level > 0) {
    r.root.getWorldQuaternion(_qa).invert()
    const up = _aS.copy(_AY).applyQuaternion(_qa)
    const off = (x: number) => {
      bend(r.hips, x, hipsY, hipsZ)
      _mat.multiplyMatrices(r.hipsFrom, _step.compose(r.hips.bone.position, r.hips.bone.quaternion, _ONE))
      const [f, b] = r.legs
      _aW.copy(f!.at).applyMatrix4(_mat).sub(_aE.copy(b!.at).applyMatrix4(_mat))
      return Math.asin(THREE.MathUtils.clamp(_aW.dot(up) / _aW.length(), -1, 1))
    }
    const t0 = off(hipsX), rate = (off(hipsX + 0.05) - t0) / 0.05
    if (Math.abs(rate) > 0.2) even = THREE.MathUtils.clamp(-t0 / rate, -0.5, 0.5) * level
  }
  bend(r.hips, hipsX + even, hipsY, hipsZ)
  // And the drop, which is everything that asks a person to get low: the deck
  // coming up at him, a landing, the wave's heel (which costs the legs slack
  // before it costs them anything else), a hard carve, then just going fast.
  r.hips.bone.position.copy(r.hipsHome).add(_v.set(
    0.060 * c + 0.012 * sway,
    TALL * tall - PUMP * press - give - 0.050 * Math.abs(tilt) - 0.045 * s * Math.abs(c)
      - 0.020 * s + 0.030 * air + 0.006 * breath - 0.14 * tuck,
    -0.035 * RIDE.push + 0.010 * drift + 0.022 * after,
  ).applyQuaternion(r.hipsInto))

  // The rest of the subtraction, thinning as it goes up. By the head it sums to
  // 0.58 + 0.18 + 0.11 + 0.03 + 0.05 = 0.95 of the *water's* heel taken back out
  // — most of it and not all of it. A rider who cancelled the deck exactly would
  // be a gimbal, and one who cancelled more than it would be falling off the
  // high rail; the twentieth left over is the wave still reaching him. Against
  // `bank` the same joints sum to 0.34, which is the other half of the idea: a
  // third of the carve resisted, two thirds ridden.
  bend(r.spine, -0.18 * slope - 0.8 * even + 0.05 * heave + 0.10 * slam + 0.05 * s + 0.030 * breath + 0.28 * tuck - 0.10 * tall + 0.06 * press,
    0.08 * cc - 0.05 * after, -0.18 * tilt - 0.07 * bank - LOWER)
  bend(r.chest, -0.11 * slope + 0.06 * slam + 0.040 * breath + 0.18 * tuck - 0.06 * tall,
    0.11 * cc - 0.05 * after, -0.11 * tilt - 0.05 * bank + ROUND + LOWER)
  bend(r.neck, -0.03 * slope + 0.03 * slam - 0.04 * air,
    0.06 * c, -0.03 * tilt - 0.02 * bank - 0.4 * ROUND)
  // The head leads the turn and levels itself against everything else. It is
  // the cue that most reliably reads as alive at this size, and it is the one
  // joint whose share of `turn` was not cut.
  bend(r.head, -0.05 * slope + 0.05 * slam - 0.10 * air + 0.04 * drift,
    0.26 * c + 0.05 * drift + 0.42 * gaze, -0.05 * tilt - 0.02 * bank + 0.03 * sway - 0.6 * ROUND)

  // The arms. They hang: from the shoulders, under their own weight, the
  // elbows soft and the hands about the hips and a little in front — which is
  // what both of Seb's reference clips show at trim, and what a body does when
  // nothing is asking its arms for anything. They used to be held out, the
  // leading one level with the shoulder, and that was also what put a lump of
  // deltoid either side of his neck.
  //
  // So each arm is solved to a place for the hand rather than bent joint by
  // joint (`armTo`): the hand is put where it belongs and the elbow follows.
  // The place is built in the frame he stands in — down the way gravity is,
  // forward where his hips face, out to the side the arm is on — so it holds
  // whatever the trunk is doing above the hips.
  //
  // On top of hanging, three things move them. The water: a sprung lag on
  // the deck's vertical, so a bump sends the hands down, past and back
  // (`BODY.hands`). A turn: the arm on the outside of it swings out and up
  // and the inside one drops, by a third of the way to the shoulder and no
  // more. And the air: both come up and out, for balance.
  const bounce = follow1(BODY.hands, 0.085 * heave + 0.11 * slam, 7.5, 0.26, dt)
  restOf(r.hips.bone, r.root, _mat).decompose(_v, _qa, _scale)
  _aF.set(0, 0, 1).applyQuaternion(_qa).setY(0).normalize()
  const midX = _aC.setFromMatrixPosition(restOf(r.chest.bone, r.root, _mat))
  for (const a of r.arms) {
    const shoulder = _aS.setFromMatrixPosition(restOf(a.upper.bone, r.root, _mat))
    // Out: across his front, toward the side this shoulder is on.
    _aL.crossVectors(_AY, _aF)
    if (_aL.dot(_v.subVectors(shoulder, midX)) < 0) _aL.negate()
    const lead = a.side > 0
    const swing = Math.max(0, -ca * a.side)
    const inside = Math.max(0, ca * a.side)
    // Half a metre down, about the hips: at 0.35 the elbows were folded past
  // 100° and the fists up at his chest, a guard and not a rest.
  const down = (lead ? 0.50 : 0.52) + bounce * (lead ? 1 : 0.8) - 0.20 * swing + 0.06 * inside
      - 0.12 * air + 0.01 * flutter - 0.16 * wide + 0.08 * tuck
    const ahead = (lead ? 0.17 : 0.09) + 0.03 * after + 0.05 * swing - 0.05 * inside + 0.04 * RIDE.push
      + 0.10 * tuck
    const out = (lead ? 0.17 : 0.14) + 0.15 * swing - 0.02 * inside + 0.10 * air + 0.25 * wide
    const wrist = _aW.copy(shoulder).addScaledVector(_AY, -down).addScaledVector(_aF, ahead).addScaledVector(_aL, out)
    // The elbow back and a little out, as a hanging arm's is.
    const elbowAt = _aE.copy(shoulder).addScaledVector(_AY, -0.2).addScaledVector(_aF, -0.35).addScaledVector(_aL, 0.25)
    armTo(r, a, wrist, elbowAt)
    fold(a.hand, a.wrist, 0.18 + 0.10 * swing + 0.14 * slam)
  }

  // And the legs answer wherever the hips ended up. `hipsFrom` is constant —
  // the chain above the hips bone never moves — so this is the one matrix the
  // frame composes, and both legs read it.
  _mat.multiplyMatrices(r.hipsFrom,
    _step.compose(r.hips.bone.position, r.hips.bone.quaternion, _ONE))
  _qt.copy(r.hipsTurn).multiply(r.hips.bone.quaternion)
  for (const l of r.legs) reach(l, _mat, _qt, l.ankle, l.pole, l.q3, TOES)

  if (onFoot <= 0) return
  // On foot: the board's pose kept, the clips' pose built, and the one
  // blended into the other by how far through the change he is.
  r.bones.forEach((b, i) => r.ride[i].copy(b.quaternion))
  r.rideAt.copy(r.hips.bone.position)
  afoot(r, t, dt)
  levelHips(r, LEVEL_AFOOT)
  if (RIDE.sit > 0) settle(r, RIDE.sit)
  // His head goes first into a turn, and has a look round when he is standing.
  const turn = 0.30 * c + 0.45 * gaze
  // About the neck's own length: board space's up is not his, standing.
  if (tuck > 0) bend(r.head, 0.35 * tuck, 0, 0, r.head.bone.quaternion)
  r.neck.bone.quaternion.multiply(_q.setFromAxisAngle(_AY, 0.4 * turn))
  r.head.bone.quaternion.multiply(_q.setFromAxisAngle(_AY, 0.6 * turn))
  if (onFoot < 1) {
    r.bones.forEach((b, i) => b.quaternion.copy(_cq.copy(r.ride[i]).slerp(b.quaternion, onFoot)))
    r.hips.bone.position.lerpVectors(r.rideAt, r.hips.bone.position, onFoot)
    // The dip: bent over the board he is reaching for, and back up with it.
    bend(r.spine, 0.35 * pick, 0, 0, r.spine.bone.quaternion)
    bend(r.chest, 0.20 * pick, 0, 0, r.chest.bone.quaternion)
  }
}

/**
 * Sitting: `k` of the way from however the clip has him to sat. The hips go down on
 * to the seat and tip back a little, the back rounds over them, the feet go out in
 * front of the knees — or hang, off something they do not reach the ground from —
 * and his hands come to rest on his thighs, the one that had the board as well.
 */
const _sitAt = new THREE.Vector3()
function settle(r: Rig, k: number): void {
  HIPS.z = _hipsZ(r)
  const feet = r.legs.map((l) => new THREE.Vector3().setFromMatrixPosition(restOf(l.foot, r.root, _mat)))
  const turned = r.legs.map((l) => { const q = new THREE.Quaternion(); restOf(l.foot, r.root, _mat).decompose(_v, q, _scale); return q })
  const wrists = r.arms.map((a) => new THREE.Vector3().setFromMatrixPosition(restOf(a.hand.bone, r.root, _mat)))
  // The hips: where they are, in board space, to where the seat is.
  _sitAt.copy(r.hips.bone.position).applyMatrix4(r.hipsFrom)
  _sitAt.lerp(_aim.set(0, FOOT_DROP + RIDE.seat + 0.1, HIPS.z), k)
  r.hips.bone.position.copy(_sitAt).applyMatrix4(_mat.copy(r.hipsFrom).invert())
  bend(r.hips, -0.22 * k, 0, 0, r.hips.bone.quaternion)
  bend(r.spine, 0.2 * k, 0, 0, r.spine.bone.quaternion)
  bend(r.chest, 0.12 * k, 0, 0, r.chest.bone.quaternion)
  _pelvis.multiplyMatrices(r.hipsFrom, _step.compose(r.hips.bone.position, r.hips.bone.quaternion, _ONE))
  _pelvis.decompose(_v, _qt, _scale)
  const turn = _qt.clone(), pelvis = _pelvis.clone()
  r.legs.forEach((l, i) => {
    const e = Math.sign(_v.copy(l.at).applyMatrix4(pelvis).x) || (i ? -1 : 1)
    const out = RIDE.hung ? 0.36 : 0.42 + (i ? -0.07 : 0.05)
    const y = RIDE.hung ? FOOT_DROP + RIDE.seat - 0.36 : Math.min(feet[i]!.y, FOOT_DROP + 0.09)
    _aW.copy(feet[i]!).lerp(_aim.set(e * 0.17, y, HIPS.z + out), k)
    reach(l, pelvis, turn, _aW.clone(), new THREE.Vector3(e * 0.18, 1, 0.55), turned[i])
  })
  r.arms.forEach((a, i) => {
    const e = Math.sign(_v.setFromMatrixPosition(restOf(a.upper.bone, r.root, _mat)).x) || 1
    const shoulder = _aS.copy(_v)
    const wrist = wrists[i]!.lerp(_aW.set(e * 0.16, FOOT_DROP + RIDE.seat + 0.23, HIPS.z + 0.27), k).clone()
    armTo(r, a, wrist, _aE.copy(shoulder).add(_v.set(e * 0.28, -0.25, -0.22)))
    fold(a.hand, a.wrist, 0.3 * k)
  })
}

/**
 * Development only: the rider measured as he is drawn (`body.ts`), a few times
 * a second, and each new way he is not a person said once in the console. And
 * `__pose()`, the same pose for `tools/poses.py` to record into
 * `body.poses.json`, which `body.check.ts` holds to the same faults.
 */
type Pair = { pose: Pose; next: Pose; dt: number; doing: ReturnType<typeof doing> }
const SEEN: {
  board: THREE.Object3D | null; said: Set<string>; next: number
  /** `__pose()` waiting: the pose of one frame, then the next one's. */
  want: ((p: Pair) => void) | null; first: { pose: Pose; t: number } | null
} = { board: null, said: new Set(), next: 0, want: null, first: null }
const POSE_BONES = BONES
function poseOf(r: Rig): Pose {
  r.root.updateWorldMatrix(true, true)
  const p: Record<string, number[]> = {}
  for (const b of r.bones) p[b.name] = b.getWorldPosition(_v).toArray()
  for (const n of ['hips', 'chest', 'head', 'legF_foot', 'legB_foot'] as const) {
    const b = r.bones[POSE_BONES.indexOf(n)]!
    b.getWorldQuaternion(_qa)
    p[`${n}_y`] = _v.set(0, 1, 0).applyQuaternion(_qa).toArray()
    p[`${n}_z`] = _v.set(0, 0, 1).applyQuaternion(_qa).toArray()
  }
  for (const a of r.arms) {
    a.upper.bone.getWorldQuaternion(_qa)
    p[`hinge${a.side > 0 ? 'F' : 'B'}`] = a.elbow.clone().applyQuaternion(_qa).toArray()
  }
  // And the ground under the ball of each foot (`measure` reads the same point).
  const under = (n: 'legF_foot' | 'legB_foot') => {
    const [x, , z] = p[n]!, [dx, , dz] = p[`${n}_y`]!
    const k = 0.12 / (Math.hypot(dx!, p[`${n}_y`]![1]!, dz!) || 1)
    return stride(x! + dx! * k, z! + dz! * k)
  }
  p.ground = [under('legF_foot'), under('legB_foot'), 0]
  const pose = p as unknown as Pose
  if (SEEN.board) {
    SEEN.board.updateWorldMatrix(true, false)
    pose.board = SEEN.board.matrixWorld.toArray()
  }
  return pose
}
/** What he is doing, which decides what is asked of him. */
const doing = () => ({
  riding: RIDE.land < 0.05,
  turning: Math.abs(RIDE.turn) > 0.25,
  aloft: RIDE.air > 0.3 || TRICK.turn !== 0 || RIDE.slam > 0.05,
})
function watch(r: Rig, t: number): void {
  // Two drawn frames running, so that a foot's speed is a frame's and not a
  // guess across however long the recorder took to ask again.
  const w = window as unknown as { __pose?: () => Promise<Pair> }
  w.__pose ??= () => new Promise((res) => { SEEN.want = res; SEEN.first = null })
  if (SEEN.want) {
    const now = performance.now() / 1000
    if (!SEEN.first) SEEN.first = { pose: poseOf(r), t: now }
    else if (now > SEEN.first.t) {
      SEEN.want({ pose: SEEN.first.pose, next: poseOf(r), dt: now - SEEN.first.t, doing: doing() })
      SEEN.want = null
    }
  }
  if (t < SEEN.next) return
  SEEN.next = t + 0.25
  for (const f of faults(measure(poseOf(r)), doing())) {
    const key = f.replace(/-?[\d.]+/g, '#')
    if (SEEN.said.has(key)) continue
    SEEN.said.add(key)
    console.warn(`[rider] ${f}`)
  }
}

function Rider({ visible, onLoad }: { visible: boolean; onLoad: () => void }) {
  const { scene, animations } = useGLTF(surferUrl)
  // Past the `Suspense`, so the file is here: the opening run (`dash`) waits
  // on this, and on nothing else in the file.
  useLayoutEffect(onLoad, [onLoad])
  const rig = useMemo(() => {
    const mesh = scene.getObjectByProperty('isSkinnedMesh', true) as THREE.SkinnedMesh | undefined
    if (!mesh) throw new Error('surfer.glb: not skinned — rebuild it with tools/surfer.py')
    mesh.material = rimless(lit(mesh.material as THREE.Material, false))
    // The outline is the same geometry and the *same skeleton*, not a copy of
    // either: one set of bone matrices, computed once, read by both draws. It
    // is added beside the rider rather than under it so the two share a parent
    // and therefore a bind matrix, and `renderOrder` keeps the intent the two
    // JSX meshes used to carry — the outline first, the rider over it.
    if (!scene.getObjectByName('outline')) {
      const edge = new THREE.SkinnedMesh(mesh.geometry, OUTLINE)
      edge.name = 'outline'
      edge.position.copy(mesh.position)
      edge.quaternion.copy(mesh.quaternion)
      edge.scale.copy(mesh.scale)
      edge.bind(mesh.skeleton, mesh.bindMatrix)
      edge.renderOrder = -1
      // A bounding sphere measured in the rest pose is a sphere a posed rider
      // can leave, and a culled rider is a rider who vanishes at the edge of
      // the frame. He is one small object that is always in shot; the cull is
      // not worth the bug.
      edge.frustumCulled = mesh.frustumCulled = false
      mesh.parent!.add(edge)
    }
    return rigOf(scene, animations)
  }, [scene, animations])

  useFrame((state, dt) => {
    if (!visible) return
    ride(rig, state.clock.elapsedTime, Math.min(dt, 0.1))
    if (import.meta.env.DEV && RIDE.sit === 0) watch(rig, state.clock.elapsedTime)
    // And the board comes up with him. It lags the crouch deliberately — the
    // dip in `ride()` is him reaching for it, and a board that started rising
    // with his hips would be one he never touched. One eased number for the
    // whole of it, so the reverse is the same movement backwards: he sets it
    // down, steps on, and rides away. Where it goes is `boardAt`'s, read off
    // the bones *after* `ride` has moved them, so it carries every step and
    // sway of the clip — with the arm.
    const t = carried(RIDE.land)
    boardAt(rig, _v, _qc)
    if (RIDE.sit > 0) {
      // Put down beside him, on its fins, a little over on one rail.
      const k = THREE.MathUtils.smoothstep(RIDE.sit, 0, 0.75)
      _v.lerp(_aim.set(RIDE.aside, FOOT_DROP + 0.13, HIPS.z + RIDE.fore), k)
      _qc.slerp(_qb.setFromAxisAngle(_AZ, -0.1 * Math.sign(RIDE.aside)), k)
    }
    CARRY.pos.lerpVectors(_ZERO, _v, t)
    CARRY.pos.y += LIFT_ARC * Math.sin(Math.PI * t)
    CARRY.rot.slerpQuaternions(CARRY_REST, _qc, t)
  })

  return <primitive object={scene} />
}

/**
 * The board, out of its file, drawn the way the rider is: the texture lit
 * and the same ink outline round it, one mesh grown a centimetre along its
 * normals and drawn inside out. Nothing moves on it, so no skeleton and no
 * `useFrame` — `Surfer` moves the group it sits in.
 */
function Surfboard() {
  const { scene } = useGLTF(surfboardUrl)
  const board = useMemo(() => {
    const mesh = scene.getObjectByProperty('isMesh', true) as THREE.Mesh | undefined
    if (!mesh) throw new Error('surfboard.glb: no mesh — rebuild it with tools/surfer.py')
    mesh.material = lit(mesh.material as THREE.Material, false)
    if (!scene.getObjectByName('outline')) {
      const edge = new THREE.Mesh(mesh.geometry, OUTLINE)
      edge.name = 'outline'
      edge.position.copy(mesh.position)
      edge.quaternion.copy(mesh.quaternion)
      edge.scale.copy(mesh.scale)
      edge.renderOrder = -1
      mesh.parent!.add(edge)
    }
    return scene
  }, [scene])
  return <primitive object={board} />
}
