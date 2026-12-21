import { useEffect, useRef } from 'react'
import { Vector2 } from 'three'
import { flick, isTap, stick } from './stick'

/**
 * Invariant 8: all input goes through here. Keyboard and touch feed it; gamepad
 * could later. Nothing downstream reads `keydown` or `pointerdown` directly —
 * the flight controller, the spray and the sound never learn which one it was.
 *
 * Returns a stable object mutated in place — reading it never re-renders.
 */
export type Input = {
  move: Vector2 // x = strafe, y = forward. Length <= 1.
  look: Vector2 // ponytail: still unwired. The camera comes round behind the
  //             heading on its own, so nothing has asked to aim it by hand —
  //             `move` is read against where it points, key or thumb alike.
  ascend: boolean // held: climb to the ceiling. Released: sink back to hover.
  boost: boolean // held: fly faster.
  interact: boolean
  /**
   * Presses of Space, counted — the jump, and in the air the trick. Counted
   * rather than read off `ascend`, because a level is only seen if a frame
   * looks while it is up, and a quick tap on a phone dropping frames goes
   * down and up between two of them. Only ever goes up: the reader keeps the
   * last count it saw.
   */
  taps: number
  /**
   * The latest press, and what it turned out to be. `n` is its count in
   * `taps`; a key is settled the moment it is pressed, a finger when it
   * flicks (`x, y`, the way it went — `flick` in `stick.ts`) or lifts.
   */
  gesture: { n: number; settled: boolean; x: number; y: number }
}

const MOVE: Record<string, [number, number]> = {
  KeyW: [0, 1], ArrowUp: [0, 1],
  KeyS: [0, -1], ArrowDown: [0, -1],
  KeyA: [-1, 0], ArrowLeft: [-1, 0],
  KeyD: [1, 0], ArrowRight: [1, 0],
}
const ASCEND = ['Space']
const BOOST = ['ShiftLeft', 'ShiftRight']
const INTERACT = ['KeyE', 'Enter']
const KEYS = [...ASCEND, ...BOOST, ...INTERACT]

/**
 * Anything that already does something with a key press. The world listens on
 * `window`, so without this Space would never reach a button and a letter
 * would never reach a field.
 *
 * Two kinds, and the difference is what Seb ran into: after a click on a
 * link or on the mini-map, that element keeps the focus, and every key was
 * being left to it — so nothing steered until the world was clicked again.
 * A field owns every key it is given. A link or a button owns only the keys
 * that *do* something to it — Enter follows a link, Space and Enter press a
 * button — and the arrows and the letters can go on flying the ship with the
 * focus wherever the last click left it.
 */
const EDITABLE = 'input,select,textarea,[contenteditable]'
const PRESSABLE = 'button,summary,[role="button"]'
const FOLLOWABLE = 'a[href]'
const ACTIVATES: Record<string, string> = { Enter: `${PRESSABLE},${FOLLOWABLE}`, Space: PRESSABLE }

/**
 * The canvas layer, and the touch equivalent of the selector above: a drag is
 * only a drag if it started on the world. A finger that goes down on the panel
 * is scrolling the case study, and one on the menu is opening it.
 *
 * `.stage.off` takes its pointer events away on every route with no world
 * showing, so this cannot match there either.
 */
const STAGE = '.stage'

/**
 * `enabled` is false wherever the world is not showing — the canvas stays
 * mounted across every route (invariant 3), and a mounted canvas that keeps
 * swallowing arrow keys is a flat page you cannot scroll.
 */
export function useInput(enabled = true): Input {
  const input = useRef<Input>({
    move: new Vector2(), look: new Vector2(), ascend: false, boost: false, interact: false,
    taps: 0, gesture: { n: 0, settled: true, x: 0, y: 0 },
  })

  useEffect(() => {
    const held = new Set<string>()

    // The thumb stick's contribution, written by the pointer handlers below and
    // summed with the keyboard's in `apply`. They never both happen, but adding
    // them costs nothing and needs no rule about which one wins.
    const thumb = { x: 0, y: 0, boost: false }
    /** The finger that is steering, where and when it went down, and the
     *  furthest it has been from there — which is what says it was a tap. */
    let drag: { id: number; x: number; y: number; t: number; far: number } | null = null
    /** Every other finger on the world, and where it went down. Each one is
     *  Space, pressed: the first was the only one once, and a third finger
     *  put down while the second was still held did nothing at all. */
    const others = new Map<number, { x: number; y: number }>()
    /** Which of them the latest press was, so its flick is the one read. */
    let latest: number | null = null

    const press = (settled: boolean) => {
      const i = input.current
      i.taps += 1
      i.gesture = { n: i.taps, settled, x: 0, y: 0 }
    }

    const apply = () => {
      const m = input.current.move.set(thumb.x, thumb.y)
      for (const code of held) {
        const d = MOVE[code]
        if (d) m.set(m.x + d[0], m.y + d[1])
      }
      if (m.lengthSq() > 1) m.normalize()
      input.current.ascend = others.size > 0 || ASCEND.some((c) => held.has(c))
      input.current.boost = thumb.boost || BOOST.some((c) => held.has(c))
      input.current.interact = INTERACT.some((c) => held.has(c))
    }

    // Alt-tab while holding W would otherwise leave the ship flying forever —
    // and so would navigating away mid-press, which is why this is the cleanup.
    // A finger is lost the same way: the phone rings, `pointercancel` may or may
    // not arrive, and a stuck thumb is a ship that never stops.
    const clear = () => {
      held.clear()
      drag = null
      others.clear()
      latest = null
      input.current.gesture.settled = true
      thumb.x = 0
      thumb.y = 0
      thumb.boost = false
      apply()
    }

    if (!enabled) { clear(); return }

    const down = (e: KeyboardEvent) => {
      if (!MOVE[e.code] && !KEYS.includes(e.code)) return
      if (e.target instanceof Element) {
        if (e.target.closest(EDITABLE)) return
        const owner = ACTIVATES[e.code]
        if (owner && e.target.closest(owner)) return
      }
      e.preventDefault() // stop Space/arrows scrolling the page under the canvas
      // A key held down repeats; a press is the first one.
      if (ASCEND.includes(e.code) && !e.repeat && !held.has(e.code)) press(true)
      held.add(e.code)
      apply()
    }
    const up = (e: KeyboardEvent) => { held.delete(e.code); apply() }

    // Touch (Phase 6). The mouse is excluded on purpose: it has a keyboard next
    // to it, and a click-drag over the world would then fight the flat site's
    // text selection for no gain. `touch-action: none` on `.stage` is what stops
    // the browser panning and double-tap-zooming under all of this.
    const pointerDown = (e: PointerEvent) => {
      if (e.pointerType === 'mouse') return
      if (!(e.target instanceof Element) || !e.target.closest(STAGE)) return
      if (drag === null) { drag = { id: e.pointerId, x: e.clientX, y: e.clientY, t: e.timeStamp, far: 0 }; return }
      if (e.pointerId === drag.id || others.has(e.pointerId)) return
      others.set(e.pointerId, { x: e.clientX, y: e.clientY })
      latest = e.pointerId
      press(false)
      apply()
    }

    // On `window`, not on the stage: once the drag has started, the finger is
    // allowed to slide over the panel and keep steering. Which is also why the
    // stick is measured from where the finger went down rather than from the
    // middle of the screen — there is no ring drawn anywhere to aim at.
    const pointerMove = (e: PointerEvent) => {
      // The other finger: the first time it has gone `FLICK` from where it
      // went down, the press is that way, and settled.
      const o = others.get(e.pointerId)
      if (o) {
        const g = input.current.gesture
        const f = e.pointerId === latest && !g.settled ? flick(e.clientX - o.x, e.clientY - o.y) : null
        if (f) input.current.gesture = { n: g.n, settled: true, x: f.x, y: f.y }
        return
      }
      if (!drag || e.pointerId !== drag.id) return
      drag.far = Math.max(drag.far, Math.hypot(e.clientX - drag.x, e.clientY - drag.y))
      const s = stick(e.clientX - drag.x, e.clientY - drag.y)
      thumb.x = s.x
      thumb.y = s.y
      thumb.boost = s.boost
      apply()
    }

    const pointerUp = (e: PointerEvent) => {
      if (others.delete(e.pointerId)) {
        // Lifted without flicking: a tap.
        if (e.pointerId === latest) { latest = null; input.current.gesture.settled = true }
      } else if (drag?.id === e.pointerId) {
        // The steering finger, with nothing else down, touched and lifted
        // without going anywhere: the jump with one hand. Not on a cancel —
        // that is the phone taking the finger, not the visitor lifting it.
        if (e.type === 'pointerup' && others.size === 0 &&
          isTap(e.timeStamp - drag.t, Math.max(drag.far, Math.hypot(e.clientX - drag.x, e.clientY - drag.y)))) press(true)
        drag = null
        thumb.x = 0
        thumb.y = 0
        thumb.boost = false
      } else return
      apply()
    }

    window.addEventListener('keydown', down)
    window.addEventListener('keyup', up)
    window.addEventListener('blur', clear)
    window.addEventListener('pointerdown', pointerDown)
    window.addEventListener('pointermove', pointerMove)
    window.addEventListener('pointerup', pointerUp)
    window.addEventListener('pointercancel', pointerUp)
    return () => {
      window.removeEventListener('keydown', down)
      window.removeEventListener('keyup', up)
      window.removeEventListener('blur', clear)
      window.removeEventListener('pointerdown', pointerDown)
      window.removeEventListener('pointermove', pointerMove)
      window.removeEventListener('pointerup', pointerUp)
      window.removeEventListener('pointercancel', pointerUp)
      clear()
    }
  }, [enabled])

  return input.current
}
