import { useEffect, useRef, useState } from 'react'
import { themeNow } from './theme'
import type { Plate } from './content'
import type { Locale } from './i18n'
import {
  BEAT, KB, LETTERS, PH, PLATE_KEYS, PW, SOLFEGE, SONG, SONG_BEATS, hz, keyFront, keyQuad, noteQuad, plateKeyAt,
  project, type PlateKey,
} from './pianow'

/**
 * Pianow's plate on the flat index's stage: a keyboard from the player's
 * seat and the roll behind it, and on the roll a song coming down — Learn
 * mode, in one octave. The song is the right hand of the Ode to Joy, one of
 * the app's starter songs.
 *
 * - **The song waits.** Each note comes down its lane and stops at the felt,
 *   and the key it wants pulses until it is played — the whole idea of the
 *   app, in the one place a visitor can try it without installing anything.
 * - **Play it**: click or tap the key, or type it — A to K are the white keys
 *   from C, W E T Y U the black ones, as in most music software. The right key
 *   goes down and lights coral and the song moves on; a wrong one goes down
 *   and flashes red, and the song waits on. Each key sounds its note: a press
 *   is the visitor asking for a sound, which the world's ambience never
 *   assumes. The names on the keys are the app's: letters, or solfège in
 *   French.
 * - At the end of the phrase it goes round again.
 *
 * The plate is a Cycles render (`tools/pianow_plate.py`) twice — keys up, keys
 * down — and a pressed key is its patch of the second over the first, as
 * Tablo's levers are. Everything on the roll is drawn here through
 * `project()` in `pianow.ts`, the camera the render was made with. A 2D
 * canvas; it runs only while the slide is on stage. Under reduced motion the
 * notes do not fall — the next one is simply at the felt — and nothing pulses.
 * With JS off, `Still` stands the first note at its key.
 */

const TEMPO = 100 / 60 // beats a second
/** Where the song starts each time round: the first note just past the far end. */
const START = -11
const CORAL = '#ff5a3c'
const WRONG = '#e0263a'
const FLASH = 0.38
/** The keys a computer keyboard plays, as `PLATE_KEYS` orders them. */
const TYPED = ['a', 's', 'd', 'f', 'g', 'h', 'j', 'k', 'w', 'e', 't', 'y', 'u']

const path = (ctx: CanvasRenderingContext2D, q: [number, number][], k: number) => {
  ctx.beginPath()
  q.forEach(([x, y], i) => (i ? ctx.lineTo(x * k, y * k) : ctx.moveTo(x * k, y * k)))
  ctx.closePath()
}

/** A key's whole silhouette at rest and pressed: what its patch of the down
 *  render must cover. */
const patch = (key: PlateKey): [number, number][] => {
  const top = keyQuad(key)
  const up = keyFront(key)
  const down = keyFront(key, 1)
  return [top[3]!, top[2]!, up[2]!, down[1]!, down[0]!, up[3]!]
}

export function Keys({ on, plate, locale }: { on: boolean; plate: Plate; locale: Locale }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const [live, setLive] = useState(false)
  const onRef = useRef(on)
  const wake = useRef<() => void>(() => {})
  useEffect(() => {
    onRef.current = on
    wake.current()
  }, [on])

  useEffect(() => {
    const cv = canvas.current
    if (!cv || !plate.base || !plate.down) return
    const ctx = cv.getContext('2d')
    if (!ctx) return
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches
    const names = locale === 'fr' ? SOLFEGE : LETTERS
    const base = new Image()
    const downImg = new Image()
    base.src = plate.base
    downImg.src = plate.down
    let ready = false
    let dead = false
    let raf = 0
    let k = 1
    let last = 0

    // ---- the song
    let t = START
    let next = 0 // the note the song is waiting for
    const played = new Float64Array(SONG.length).fill(-1) // when each note was played, in song beats
    /** Per key: held down by the pointer or a typed key, and when it last
     *  flashed right or wrong, in seconds. */
    const held = new Set<number>()
    /** Whether each key's last press was the note the song wanted, and when
     *  it was let go — its colour fades from then. */
    const wasRight = new Array<boolean>(PLATE_KEYS.length).fill(false)
    const upAt = new Float64Array(PLATE_KEYS.length).fill(-9)
    let clock = 0

    // ---- the sound, made on the first press and not before
    let audio: AudioContext | null = null
    const sound = (i: number) => {
      audio ??= new AudioContext()
      const a = audio
      const f = hz(PLATE_KEYS[i]!.note)
      const now = a.currentTime
      const g = new GainNode(a, { gain: 0 })
      const lp = new BiquadFilterNode(a, { type: 'lowpass', frequency: f * 7, Q: 0.4 })
      lp.frequency.setTargetAtTime(f * 2, now + 0.02, 0.3)
      const wave = new PeriodicWave(a, {
        real: new Float32Array(7), imag: new Float32Array([0, 1, 0.5, 0.3, 0.2, 0.1, 0.06]),
      })
      const o = new OscillatorNode(a, { frequency: f, periodicWave: wave })
      o.connect(lp).connect(g).connect(a.destination)
      g.gain.setValueAtTime(0, now)
      g.gain.linearRampToValueAtTime(0.18, now + 0.006)
      g.gain.setTargetAtTime(0, now + 0.006, 0.55)
      o.start(now)
      o.stop(now + 3)
    }

    const press = (i: number) => {
      if (i < 0) return
      held.add(i)
      sound(i)
      const want = SONG[next]
      // Right only once the note is at its key: the song waits for a note, it
      // does not take one early.
      wasRight[i] = !!want && want.key === i && t >= want.beat - 0.02
      if (wasRight[i]) {
        played[next] = t
        next++
      }
      kick()
    }
    const release = (i: number) => {
      held.delete(i)
      upAt[i] = clock
      kick()
    }

    const size = () => {
      const r = cv.getBoundingClientRect()
      const dpr = Math.min(devicePixelRatio || 1, 2)
      cv.width = Math.max(1, Math.round(r.width * dpr))
      cv.height = Math.max(1, Math.round(r.height * dpr))
      k = cv.width / PW
    }
    size()

    const step = (dt: number) => {
      clock += dt
      const want = SONG[next]
      if (!want) {
        // Round again, a bar after the last note has gone.
        t += dt * TEMPO
        if (t > SONG_BEATS + 4) {
          t = START
          next = 0
          played.fill(-1)
        }
        return
      }
      if (still) t = want.beat
      else t = Math.min(t + dt * TEMPO, want.beat)
    }

    const draw = () => {
      ctx.setTransform(1, 0, 0, 1, 0, 0)
      ctx.clearRect(0, 0, cv.width, cv.height)

      // ---- the roll: a lane per white key, and a line at every bar
      ctx.lineWidth = Math.max(1, 1.1 * k)
      const line = themeNow() === 'light' ? '11,47,56' : '255,255,255'
      ctx.strokeStyle = `rgba(${line},0.13)`
      for (let i = 1; i < KB.n; i++) {
        const a = project(i, 0, KB.line)
        const b = project(i, 0, KB.far)
        ctx.beginPath()
        ctx.moveTo(a[0] * k, a[1] * k)
        ctx.lineTo(b[0] * k, b[1] * k)
        ctx.stroke()
      }
      ctx.strokeStyle = `rgba(${line},0.2)`
      for (let bar = 0; bar <= SONG_BEATS; bar += 4) {
        const z = KB.line - (bar - t) * BEAT
        if (z > KB.line || z < KB.far) continue
        const a = project(0, 0, z)
        const b = project(KB.n, 0, z)
        ctx.beginPath()
        ctx.moveTo(a[0] * k, a[1] * k)
        ctx.lineTo(b[0] * k, b[1] * k)
        ctx.stroke()
      }

      // ---- the notes, coral; a played one paler, going into its key
      for (let n = 0; n < SONG.length; n++) {
        const q = noteQuad(SONG[n]!, t)
        if (!q) continue
        const done = played[n]! >= 0
        const near = q[0]![1] / PH
        ctx.globalAlpha = done ? 0.55 : 0.55 + 0.45 * Math.min(1, Math.max(0, (near - 0.1) / 0.45))
        ctx.fillStyle = done ? '#ffd0c4' : CORAL
        path(ctx, q, k)
        ctx.fill()
      }
      ctx.globalAlpha = 1

      // ---- the keys, whites then blacks: a pressed one is its patch of the
      // down render; a black key beside a white one that is down or lit was
      // drawn over with it, so it is put back; and each lit coral if it
      // was the note the song wanted, red if not, fading once let go
      const down = (i: number) => held.has(i)
      const glowOf = (i: number) =>
        down(i) ? 1 : still ? 0 : Math.max(0, 1 - (clock - upAt[i]!) / (wasRight[i] ? 0.6 : FLASH))
      for (let pass = 0; pass < 2; pass++) {
        for (let i = 0; i < PLATE_KEYS.length; i++) {
          const key = PLATE_KEYS[i]!
          if (key.black !== (pass === 1)) continue
          const isDown = down(i)
          const beside = key.black && (glowOf(key.slot) > 0 || glowOf(key.slot + 1) > 0)
          if (isDown || beside) {
            ctx.save()
            path(ctx, patch(key), k)
            ctx.clip()
            ctx.drawImage(isDown ? downImg : base, 0, 0, cv.width, cv.height)
            ctx.restore()
          }
          const p = isDown ? 1 : 0
          const glow = glowOf(i)
          if (glow > 0) {
            ctx.save()
            ctx.globalAlpha = glow * (wasRight[i] ? 0.62 : 0.7)
            ctx.fillStyle = wasRight[i] ? CORAL : WRONG
            path(ctx, keyQuad(key, p), k)
            ctx.fill()
            path(ctx, keyFront(key, p), k)
            ctx.fill()
            ctx.restore()
          }
        }
      }
      const want = SONG[next]
      if (want && t >= want.beat - 0.02 && !held.has(want.key)) {
        const key = PLATE_KEYS[want.key]!
        const pulse = still ? 0.6 : 0.45 + 0.4 * Math.sin(clock * 5.5)
        ctx.save()
        ctx.globalAlpha = Math.max(0, pulse)
        ctx.strokeStyle = CORAL
        ctx.lineWidth = 3 * k
        ctx.lineJoin = 'round'
        ctx.shadowColor = CORAL
        ctx.shadowBlur = 14 * k
        path(ctx, keyQuad(key), k)
        ctx.stroke()
        ctx.restore()
      }

      // ---- the names, on the white keys' fronts
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      for (let i = 0; i < KB.n; i++) {
        const key = PLATE_KEYS[i]!
        const f = keyFront(key, down(i) ? 1 : 0)
        const cx = (f[0]![0] + f[1]![0]) / 2
        const cy = (f[0]![1] + f[3]![1]) / 2
        const h = f[0]![1] - f[3]![1]
        ctx.fillStyle = 'rgba(20,26,46,0.62)'
        ctx.font = `600 ${h * 0.4 * k}px system-ui, sans-serif`
        ctx.fillText(names[i]!, cx * k, cy * k)
      }
    }

    const frame = (now: number) => {
      raf = 0
      if (dead || !ready) return
      const dt = last ? Math.min((now - last) / 1000, 0.1) : 0
      last = now
      step(dt)
      draw()
      // Keep going while anything moves: the song, a flash, the pulse.
      if (onRef.current && !document.hidden && !still) raf = requestAnimationFrame(frame)
      else last = 0
    }
    const kick = () => {
      if (!raf && !dead && ready) raf = requestAnimationFrame(frame)
    }
    wake.current = kick

    Promise.all([base.decode(), downImg.decode()])
      .then(() => {
        if (dead) return
        ready = true
        setLive(true)
        kick()
      })
      .catch(() => {})

    // ---- input: the pointer on a key, or a typed one while on stage
    const at = (ev: PointerEvent) => {
      const r = cv.getBoundingClientRect()
      return plateKeyAt(((ev.clientX - r.left) / r.width) * PW, ((ev.clientY - r.top) / r.height) * PH)
    }
    let pointerKey = -1
    const pdown = (ev: PointerEvent) => {
      pointerKey = at(ev)
      if (pointerKey < 0) return
      ev.preventDefault()
      cv.setPointerCapture(ev.pointerId)
      press(pointerKey)
    }
    const pup = () => {
      if (pointerKey >= 0) release(pointerKey)
      pointerKey = -1
    }
    const pmove = (ev: PointerEvent) => {
      cv.style.cursor = at(ev) >= 0 ? 'pointer' : ''
    }
    const typedKey = (ev: KeyboardEvent) => {
      if (ev.metaKey || ev.ctrlKey || ev.altKey) return -1
      const el = ev.target as HTMLElement | null
      if (el && (el.isContentEditable || /^(input|textarea|select)$/i.test(el.tagName))) return -1
      return TYPED.indexOf(ev.key.toLowerCase())
    }
    const kdown = (ev: KeyboardEvent) => {
      if (!onRef.current || ev.repeat) return
      const i = typedKey(ev)
      if (i >= 0) press(i)
    }
    const kup = (ev: KeyboardEvent) => {
      const i = typedKey(ev)
      if (i >= 0) release(i)
    }
    const vis = () => kick()
    cv.addEventListener('pointerdown', pdown)
    cv.addEventListener('pointerup', pup)
    cv.addEventListener('pointercancel', pup)
    cv.addEventListener('pointermove', pmove)
    addEventListener('keydown', kdown)
    addEventListener('keyup', kup)
    document.addEventListener('visibilitychange', vis)
    const ro = new ResizeObserver(() => {
      size()
      kick()
    })
    ro.observe(cv)

    return () => {
      dead = true
      wake.current = () => {}
      cancelAnimationFrame(raf)
      ro.disconnect()
      cv.removeEventListener('pointerdown', pdown)
      cv.removeEventListener('pointerup', pup)
      cv.removeEventListener('pointercancel', pup)
      cv.removeEventListener('pointermove', pmove)
      removeEventListener('keydown', kdown)
      removeEventListener('keyup', kup)
      document.removeEventListener('visibilitychange', vis)
      void audio?.close()
    }
  }, [plate, locale])

  return (
    <>
      {!live && <Still />}
      <canvas ref={canvas} className="keys" />
    </>
  )
}

/** The roll with no script: the song as it stands with its first note at
 *  its key, in SVG — the canvas's own quads at the same moment. Also what
 *  the case study's stage ends on (`Score.tsx`). */
export function Still({ className }: { className?: string }) {
  const t = SONG[0]!.beat
  return (
    <svg className={className ?? 'keys'} viewBox={`0 0 ${PW} ${PH}`} aria-hidden="true">
      {SONG.map((n, i) => {
        const q = noteQuad(n, t)
        return q && <polygon key={i} className="note" points={q.map((p) => p.join(',')).join(' ')} fill={CORAL} />
      })}
    </svg>
  )
}
