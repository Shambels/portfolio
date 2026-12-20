/**
 * The follow camera's two pieces of arithmetic: where a push on the screen
 * points in the world, and how far round the hull the camera comes
 * for the distance the craft has travelled.
 *
 * Its own module for the same reason `stick.ts` is one — it imports nothing, so
 * `camera.check.ts` runs it under plain node, and both of these are wrong in
 * ways a screenshot cannot show. `steer` with a sign flipped is a world that
 * steers into itself, and `swing` without its cap is the feedback loop the
 * fixed camera existed to avoid: steering is measured against the camera, the
 * camera chases the heading, and the heading chases the steering.
 */

/**
 * The camera's own bearing, as a direction: `yaw` is measured the way the ship
 * measures it — atan2(x, z), so zero looks down +z — and the camera looks along
 * it from `CAM_OFFSET.z` behind.
 */
export const forwardX = (yaw: number) => Math.sin(yaw)
export const forwardZ = (yaw: number) => Math.cos(yaw)

/**
 * A push on the screen, in world XZ. `y` is into the frame and `x` is to the
 * right of it, both measured against `camYaw` rather than the world — which is
 * the whole point of turning the camera at all.
 *
 * Writes into `out` because this runs every frame; a `Vector3` is an `out`, and
 * this module stays free of three by never saying so.
 */
export function steer(x: number, y: number, camYaw: number, out: { x: number; z: number }) {
  const s = Math.sin(camYaw)
  const c = Math.cos(camYaw)
  out.x = y * s - x * c
  out.z = y * c + x * s
  return out
}

/**
 * Where the camera's bearing goes this frame: a lagged chase of the heading,
 * the short way round — spent out of the distance the craft covers rather than
 * out of the clock.
 *
 * `ds` is how far the craft advanced *along its heading* this frame. That is
 * the whole idea: a change of direction is not itself a reason to move the
 * camera. Turn on the spot, get shoved along a coastline, drift sideways off a
 * roller, and the camera stays where it was; go somewhere, and it comes round
 * as you go. `rate` and `max` are therefore per *unit travelled*, not per
 * second, which makes the sustained carve a fixed radius — `1 / max` — at
 * cruise and at boost alike, instead of a circle that opens out with speed.
 *
 * `spin` is the one thing still measured in seconds, and it is a ceiling and
 * not a lag: `max` per unit at full boost is over two radians a second, which
 * is a world spinning about the hull. Below cruise it never binds.
 */
export function swing(
  camYaw: number,
  yaw: number,
  ds: number,
  dt: number,
  rate: number,
  max: number,
  spin: number,
): number {
  const err = Math.atan2(Math.sin(yaw - camYaw), Math.cos(yaw - camYaw))
  const step = err * (1 - Math.exp(-rate * ds))
  const perUnit = max * ds
  const perSec = spin * dt
  const cap = perUnit < perSec ? perUnit : perSec
  return camYaw + (step > cap ? cap : step < -cap ? -cap : step)
}

/**
 * Arriving at a big island: the camera goes back and up until the whole of it
 * is in the frame, stays a moment, and comes home to the hull. `k` is how far
 * out it is, 0 the follow camera and 1 the wide shot, and `Ship` mixes the two
 * by it.
 *
 * One critically damped spring, out and back, and that is all the smoothness
 * there is: being cut short is only the place it is going to changing, so the
 * camera slows, turns round and comes back with no step in its speed, whatever
 * moment it happens at.
 */
export type Pan = {
  k: number
  v: number
  /** `out` is going and then staying; `back` is coming home, and it never goes
   *  out again from there; `off` is every other frame. */
  mode: 'off' | 'out' | 'back'
  /** Where he was when it began, which is what "he has moved" is measured from. */
  x: number
  z: number
  /** Seconds it has been all the way out. */
  stay: number
}

export const PAN = {
  /** The spring's rate going out, per second: nearly all of it in two. */
  out: 2.6,
  /** And home for somebody standing still; `gain` more for every unit a second
   *  he is doing, so the faster he leaves the sooner the camera is behind him. */
  back: 1.7,
  gain: 0.24,
  /** How far he may go before it is cut short, in world units. A second at
   *  cruise and under half of one at a charge. */
  far: 9,
  /** Where it counts as out, and how long it stays there. */
  there: 0.97,
  stay: 1.6,
}

export const panFrom = (x: number, z: number): Pan => ({ k: 0, v: 0, mode: 'out', x, z, stay: 0 })

export function stepPan(p: Pan, x: number, z: number, speed: number, dt: number): void {
  if (p.mode === 'off') return
  if (p.mode === 'out') {
    if (p.k > PAN.there) p.stay += dt
    if (p.stay > PAN.stay || Math.hypot(x - p.x, z - p.z) > PAN.far) p.mode = 'back'
  }
  const to = p.mode === 'out' ? 1 : 0
  const w = p.mode === 'out' ? PAN.out : PAN.back + PAN.gain * speed
  // The spring's own solution over the frame rather than a step along its
  // slope, so thirty frames a second and a hundred and forty-four are one move.
  const off = p.k - to
  const run = (p.v + w * off) * dt
  const fade = Math.exp(-w * dt)
  p.k = to + (off + run) * fade
  p.v = (p.v - w * run) * fade
  if (p.mode === 'back' && (p.k <= 0 || (p.k < 1e-3 && Math.abs(p.v) < 1e-2))) {
    p.k = p.v = 0
    p.mode = 'off'
  }
}

/** How far the wide shot looks down, radians. The follow camera is 0.205. */
const DOWN = 0.46
/** And how far short of the island's middle it is aimed, of its radius. */
const LEAN = 0.25

/**
 * The wide shot: where the camera goes and what it looks at, for an island of
 * radius `r` and height `h` at `ix, iz`, with him at `x, z`. Both are in it —
 * the circle framed is the smallest that has the island and him in it.
 *
 * Out along the bearing the camera already has and not round to one the island
 * looks best from: a push on the keys is read against that bearing (`steer`),
 * and a camera that swung would change what "ahead" means under his thumb.
 *
 * `half` is the tangent of half the field of view, `aspect` the frame's shape.
 * A phone held upright would have to stand three times as far off to have the
 * width of it in, so past `most` the sides go out of frame instead.
 *
 * `left` and `low` are how much of the frame a panel has from the left and from
 * the bottom, 0 to 1. The shot is put in the middle of what they leave.
 */
export function wide(
  island: { x: number; z: number; r: number; h: number },
  x: number, z: number, camYaw: number, half: number, aspect: number,
  out: { x: number; y: number; z: number; ax: number; ay: number; az: number },
  left = 0, low = 0,
) {
  const d = Math.hypot(x - island.x, z - island.z)
  const over = Math.max(d + 2 - island.r, 0) / 2
  const r = island.r + over
  const cx = island.x + (d > 1e-6 ? ((x - island.x) / d) * over : 0)
  const cz = island.z + (d > 1e-6 ? ((z - island.z) / d) * over : 0)
  const flat = Math.cos(DOWN)
  const down = Math.sin(DOWN)
  // Aimed short of the middle, because the near half of a disc seen from above
  // is most of the picture of it. Its near edge is then `LEAN` less far down the
  // frame, and that edge is what the bottom has to clear; the sides have to
  // clear its widest, which is a little further off.
  const lift = island.h * 0.35
  const edge = r * (1 - LEAN)
  const most = r * 3.4
  const back = Math.min(1.05 * Math.max(
    r / (half * aspect * (1 - left)) + r * 0.22,
    (edge * down + lift * flat) / (half * (1 - low)) + edge * flat,
    ((island.h - lift) * flat) / (half * (1 - low))), most)
  // The whole rig moved across and down, so that the middle of the frame is
  // off to the side of the island and the island is in the middle of the rest.
  const across = left * half * aspect * back
  const below = low * half * back
  out.ax = cx - forwardX(camYaw) * r * LEAN + forwardZ(camYaw) * across
  out.ay = lift - below * flat
  out.az = cz - forwardZ(camYaw) * r * LEAN - forwardX(camYaw) * across
  // (`below` is along the frame's own up, which leans back by `DOWN`.)
  out.ax -= forwardX(camYaw) * below * down
  out.az -= forwardZ(camYaw) * below * down
  out.x = out.ax - forwardX(camYaw) * back * flat
  out.y = out.ay + back * down
  out.z = out.az - forwardZ(camYaw) * back * flat
  return out
}
