import { useEffect, useState } from 'react'

/** As long as the stylesheet takes to lift it. */
const LIFT = 700

/**
 * What a phone looks at while the world is made behind it (`Opening` in
 * `Warm.tsx`): the sky and water the flight in ended on, a board riding a swell
 * that goes nowhere, and a line that fills.
 *
 * Everything in it moves by `transform` and `opacity` on an HTML element, and
 * that is the point of it. Those are handed to the browser's compositor, which
 * carries on while this thread builds a world and while the GPU is busy with its
 * shaders. Inside an SVG the same animation is painted by this thread and stops
 * with it, so the two drawings are still and what holds them moves.
 *
 * `at` is how far along it is, 0 to 1: a step for what has happened, which the
 * stylesheet goes to slowly. No word in it, and it is out of the accessibility
 * tree with the canvas: the page itself is complete already.
 */
export function Curtain({ at }: { at: number }) {
  const up = at >= 1
  const [gone, setGone] = useState(false)
  useEffect(() => {
    if (!up) return
    const id = setTimeout(() => setGone(true), LIFT)
    return () => clearTimeout(id)
  }, [up])
  if (gone) return null
  return (
    <div className={up ? 'curtain up' : 'curtain'}>
      <div className="making">
        <div className="swell">
          <svg viewBox="0 0 180 12" width="180" height="12">
            <path d={`M0 6${' q15 -9 30 0 t30 0'.repeat(3)}`} />
          </svg>
        </div>
        <div className="riding">
          <svg viewBox="0 0 44 14" width="44" height="14">
            <path className="fin" d="M9 8 l-3 6 l8 -5 z" />
            <path d="M1 5 Q14 1 43 3 Q32 11 12 10 Q4 9 1 5 Z" />
          </svg>
        </div>
        <div className="made"><i style={{ transform: `scaleX(${at})`, transitionDuration: at > 0.9 && !up ? '6s' : undefined }} /></div>
      </div>
    </div>
  )
}
