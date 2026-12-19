import { useEffect, useRef, useState, type CSSProperties } from 'react'
import type { Plate } from './content'
import type { Locale } from './i18n'
import { ARCHIVED, FOLDER, FOLDER_CELL, PH, PW, cardAt, cardQuad, folderBox, search } from './rag'

/**
 * RAG Lab's plate on the flat index's stage: a drawer of the cabinet, and four
 * questions on its front. Point at one and the drawer is searched, the way
 * the project does it: thirty folders stand up, twenty go back down, the ten
 * that are kept are numbered, and the first one's page comes out with the line
 * that holds the answer highlighted. One of the four has no answer in there,
 * and then everything goes back down and it says so.
 *
 * The questions are four of the project's own test questions and the pages are
 * what is in its documents, in French because they are; only the question and
 * the answer are in the reader's language. The six folders with a red corner
 * never stand up: the drafts and the archives are out of the search.
 *
 * The cabinet, the drawer's front and the folder are three Cycles renders
 * (`tools/rag_plate.py`); this stands thirty-six of the third between the
 * first two, where `folderBox` in `rag.ts` says, and writes on them. A 2D
 * canvas; it runs while something is moving and stops. It asks the first
 * question itself when it comes on stage. Under reduced motion each answer is
 * simply there. With JS off, `Still` is the drawer with its questions on it.
 */

export type Page = {
  kind: string
  date: string
  head: string
  /** The passage, and the part of it under the highlighter: `[before, marked,
   *  after]`. A plate is a photograph: rows, and which one is marked. */
  text?: readonly [string, string, string]
  rows?: readonly (readonly [string, string])[]
  marked?: number
}

export const PAGES: readonly (Page | null)[] = [
  {
    kind: 'PV du CODIR', date: '2 mars 2026', head: '4. Aéris 12 : clôture du rappel',
    text: ['', '211 unités sur 214 ont été réparées.', 'Les 3 unités restantes sont introuvables : l’installateur a cessé ses activités.'],
  },
  {
    kind: 'Politique de télétravail', date: 'version 3, 1er mai 2026', head: 'Indemnité de bureau',
    text: ['Le télétravailleur reçoit une indemnité forfaitaire de bureau', 'de 40 € par mois, versée avec le salaire.', 'Elle remplace l’indemnité de 20 € prévue par la version 2.'],
  },
  {
    kind: 'Four_de_brasage.jpg', date: 'photo du 12 mars 2026', head: 'Thermolux Industrie',
    rows: [['Type', 'FBC-1200'], ['Année', '2017'], ['Température max.', '1120 °C'], ['Puissance', '96 kW'], ['Atmosphère', 'azote']],
    marked: 2,
  },
  null,
]

type Ask = { q: string; a: string }
export const ASKS: Record<Locale, readonly Ask[]> = {
  en: [
    { q: 'How is the Aéris\u00a012 recall going?', a: '211 of 214 repaired. The other three were never found.' },
    { q: 'How much is the telework allowance?', a: '€40 a month, paid with the salary. It used to be €20.' },
    { q: 'How hot can the brazing furnace get?', a: '1,120 °C, read off a photo of its nameplate.' },
    { q: 'How many places are there in the Seneffe crèche?', a: '“Je ne sais pas.” It is in none of the 393 files, so it says it does not know.' },
  ],
  fr: [
    { q: 'Où en est le rappel des Aéris\u00a012\u00a0?', a: '211 sur 214 réparées. Les trois autres sont introuvables.' },
    { q: 'À combien s’élève l’indemnité de télétravail\u00a0?', a: '40 € par mois, versés avec le salaire. C’était 20 € avant.' },
    { q: 'Quelle température atteint le four de brasage\u00a0?', a: '1120 °C au maximum, lus sur une photo de sa plaque.' },
    { q: 'Combien de places compte la crèche de Seneffe\u00a0?', a: '« Je ne sais pas. » Aucun des 393 fichiers n’en parle, alors il le dit.' },
  ],
  nl: [
    { q: 'Hoe staat het met de terugroepactie Aéris\u00a012?', a: '211 van de 214 hersteld. De andere drie zijn onvindbaar.' },
    { q: 'Hoeveel bedraagt de vergoeding voor telewerk?', a: '€ 40 per maand, samen met het loon. Vroeger was het € 20.' },
    { q: 'Hoe heet kan de soldeeroven worden?', a: 'Hoogstens 1120 °C, gelezen op een foto van de typeplaat.' },
    { q: 'Hoeveel plaatsen telt de crèche van Seneffe?', a: '"Je ne sais pas." Het staat in geen van de 393 bestanden, dus zegt hij dat.' },
  ],
}

/** Words into lines of at most `n` characters. By count and not by measure,
 *  so the SVG that stands in for the canvas breaks where the canvas does. */
export function wrap(s: string, n: number): string[] {
  const out: string[] = []
  for (const w of s.split(' ')) {
    const last = out[out.length - 1]
    if (last !== undefined && last.length + w.length < n) out[out.length - 1] = `${last} ${w}`
    else out.push(w)
  }
  return out
}

export const INK = '#22302b'
const PAPER = '#f4efe2'
const MARK = '#ffd34d'
const AMBER = '#ffb52e'
const RED = '#d8402c'
const SANS = 'system-ui, sans-serif'
const CARD_PX = 30
const CARD_CH = 18

/** Where the page stands when it is out, in plate pixels. */
export const SHEET = { x: 150, y: 46, w: 600, h: 372 }
/** When each thing happens, in seconds from the question. */
const AT = { rise: 0.35, sort: 1.15, page: 1.75, mark: 2.4, answer: 2.7 }

/** Which of the sprite's three tabs a folder has, and where that tab's middle
 *  is across the folder. */
export const tabOf = (i: number) => (i * 2 + (i % 5 === 0 ? 1 : 0)) % 3
export const TAB_X = [-2.9, 0, 2.9].map((x) => (x + FOLDER.w / 2) / FOLDER.w)
export const TAB_H = FOLDER.tab / (FOLDER.h + FOLDER.tab)

const clamp = (t: number) => Math.min(Math.max(t, 0), 1)
const ease = (t: number) => { const k = clamp(t); return k * k * (3 - 2 * k) }

export function Drawer({ on, plate, locale }: { on: boolean; plate: Plate; locale: Locale }) {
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
    if (!cv || !plate.front || !plate.folder) return
    const ctx = cv.getContext('2d')
    if (!ctx) return
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches
    const asks = ASKS[locale]
    const front = new Image()
    const folder = new Image()
    front.src = plate.front
    folder.src = plate.folder
    let ready = false
    let dead = false
    let raf = 0
    let last = 0
    let k = 1

    /** The question in hand and how long ago it was asked; -1 is nothing yet. */
    let n = -1
    let t = 0
    let found = search(0)
    /** How far up each folder stands, and the page out of the first of them. */
    const lift = new Float64Array(FOLDER.n)
    let out = 0
    /** Which page is drawn: the last one, while it goes back in. */
    let shown = -1
    let waited = 0

    // ---- the folder in each light it is drawn in: deep in the drawer, up in
    // the lamp, kept, and never to be opened. Made once.
    const CW = FOLDER_CELL.w, CH = FOLDER_CELL.h
    const sheet = (fill: string, a: number) => {
      const c = document.createElement('canvas')
      c.width = CW * 3
      c.height = CH + 8
      const g = c.getContext('2d')!
      // A dark edge first, or thirty-six of one colour are one shape.
      g.drawImage(folder, 0, 2, CW * 3, CH)
      g.globalCompositeOperation = 'source-in'
      g.fillStyle = '#2a1c08'
      g.fillRect(0, 0, c.width, c.height)
      g.globalCompositeOperation = 'source-over'
      g.drawImage(folder, 0, 8, CW * 3, CH)
      g.globalCompositeOperation = 'source-atop'
      const shade = g.createLinearGradient(0, 0, 0, CH)
      shade.addColorStop(0, 'rgba(60,34,4,0)')
      shade.addColorStop(1, 'rgba(60,34,4,0.5)')
      g.fillStyle = shade
      g.fillRect(0, 0, c.width, c.height)
      g.globalAlpha = a
      g.fillStyle = fill
      g.fillRect(0, 0, c.width, c.height)
      return c
    }
    let deep: HTMLCanvasElement[] = []
    let kept: HTMLCanvasElement | null = null

    const ask = (i: number) => {
      if (i < 0 || i === n) return
      n = i
      t = still ? 99 : 0
      found = search(i)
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

    /** Where a folder is going: up with the thirty, and down unless kept. */
    const wants = (i: number) => {
      if (n < 0 || ARCHIVED.includes(i)) return 0
      const stays = !!PAGES[n] && found.best.includes(i)
      return t > AT.rise * ((i * 7) % 30) / 30 && (t < AT.sort + 0.3 * ((i * 11) % 30) / 30 || stays) ? 1 : 0
    }

    /** One frame; returns whether anything is still on its way. */
    const step = (dt: number): boolean => {
      t += dt
      let moving = n >= 0 && t < AT.answer + 0.6
      for (let i = 0; i < FOLDER.n; i++) {
        const w = wants(i)
        lift[i] = still ? w : lift[i]! + (w - lift[i]!) * (1 - Math.exp(-dt * 9))
        if (Math.abs(w - lift[i]!) > 0.002) moving = true
        else lift[i] = w
      }
      const w = n >= 0 && t > AT.page ? 1 : 0
      if (w) shown = n
      out = still ? w : w ? Math.min(out + dt / 0.5, 1) : Math.max(out - dt / 0.22, 0)
      return moving || (out > 0 && out < 1)
    }

    const draw = () => {
      ctx.setTransform(1, 0, 0, 1, 0, 0)
      ctx.clearRect(0, 0, cv.width, cv.height)
      ctx.setTransform(k, 0, 0, k, 0, 0)

      // ---- the folders, back to front
      for (let i = FOLDER.n - 1; i >= 0; i--) {
        const b = folderBox(i, lift[i]!)
        const rank = n >= 0 && PAGES[n] && t > AT.sort ? found.best.indexOf(i) : -1
        const src = rank >= 0 && lift[i]! > 0.5 ? kept! : deep[Math.max(0, Math.min(7, Math.round((i / FOLDER.n) * 5 + 2 - 2 * lift[i]!)))]!
        const tab = tabOf(i)
        const sy = b.h / CH
        ctx.drawImage(src, tab * CW, 0, CW, CH + 8, b.x, b.y - 8 * sy, b.w, b.h + 8 * sy)
        const tx = b.x + b.w * TAB_X[tab]!
        const th = b.h * TAB_H
        if (ARCHIVED.includes(i)) {
          ctx.fillStyle = RED
          ctx.fillRect(tx - b.w * 0.075, b.y + th * 0.3, b.w * 0.15, Math.max(2, th * 0.3))
        } else if (rank >= 0) {
          ctx.globalAlpha = ease((t - AT.sort - 0.2) / 0.3)
          ctx.fillStyle = INK
          ctx.font = `700 ${th * 0.95}px ${SANS}`
          ctx.textAlign = 'center'
          ctx.textBaseline = 'middle'
          ctx.fillText(String(rank + 1), tx, b.y + th * 0.66)
          ctx.globalAlpha = 1
        }
      }
      ctx.drawImage(front, 0, 0, PW, PH)

      // ---- the questions on the drawer's front
      ctx.textAlign = 'left'
      ctx.textBaseline = 'alphabetic'
      for (let i = 0; i < 4; i++) {
        const q = cardQuad(i)
        const x = Math.max(q[0]![0], q[3]![0]) + 18
        if (i === n) {
          ctx.fillStyle = 'rgba(255,181,46,0.42)'
          ctx.beginPath()
          q.forEach(([px, py], j) => (j ? ctx.lineTo(px, py) : ctx.moveTo(px, py)))
          ctx.fill()
        }
        ctx.fillStyle = INK
        ctx.font = `600 ${CARD_PX}px ${SANS}`
        wrap(asks[i]!.q, CARD_CH).forEach((line, l) => ctx.fillText(line, x, q[0]![1] + 48 + l * CARD_PX * 1.28, 316))
      }

      // ---- and what came out
      if (out > 0 && shown >= 0) page(ctx, shown, asks[shown]!.a, ease(out), still ? 1 : ease((t - AT.mark) / 0.5),
        shown === n ? ease((t - AT.answer) / 0.35) : 0, folderBox(found.best[0]!, 1))
    }

    const frame = (now: number) => {
      raf = 0
      if (dead || !ready) return
      const dt = last ? Math.min((now - last) / 1000, 0.05) : 0
      last = now
      // Nobody has asked: it asks the first one itself.
      if (n < 0 && onRef.current) {
        waited += dt
        if (still || waited > 0.9) ask(0)
      }
      const more = step(dt) || (n < 0 && onRef.current)
      draw()
      if (more && onRef.current && !document.hidden) raf = requestAnimationFrame(frame)
      else last = 0
    }
    const kick = () => {
      if (!raf && !dead && ready) raf = requestAnimationFrame(frame)
    }
    wake.current = kick

    Promise.all([front.decode(), folder.decode()])
      .then(() => {
        if (dead) return
        deep = Array.from({ length: 8 }, (_, i) => sheet('#0a1512', i * 0.085))
        kept = sheet(AMBER, 0.34)
        ready = true
        setLive(true)
        kick()
      })
      .catch(() => {})

    const at = (ev: PointerEvent) => {
      const r = cv.getBoundingClientRect()
      return cardAt(((ev.clientX - r.left) / r.width) * PW, ((ev.clientY - r.top) / r.height) * PH)
    }
    const point = (ev: PointerEvent) => {
      const i = at(ev)
      cv.style.cursor = i >= 0 ? 'pointer' : ''
      if (ev.pointerType !== 'touch' || ev.type === 'pointerdown') ask(i)
    }
    const vis = () => kick()
    cv.addEventListener('pointermove', point)
    cv.addEventListener('pointerdown', point)
    document.addEventListener('visibilitychange', vis)
    const ro = new ResizeObserver(() => { size(); kick() })
    ro.observe(cv)
    return () => {
      dead = true
      wake.current = () => {}
      cancelAnimationFrame(raf)
      ro.disconnect()
      cv.removeEventListener('pointermove', point)
      cv.removeEventListener('pointerdown', point)
      document.removeEventListener('visibilitychange', vis)
    }
  }, [plate, locale])

  return (
    <>
      {!live && <Still plate={plate} locale={locale} />}
      <canvas ref={canvas} className="drawer" />
    </>
  )
}

/** The page: out of its folder (`from`) to where it is read, `grow` of the
 *  way, with `mark` of its line highlighted and the answer under it. */
function page(ctx: CanvasRenderingContext2D, n: number, answer: string, grow: number, mark: number, say: number,
  from: { x: number; y: number; w: number; h: number }) {
  const p = PAGES[n]
  const { x, y, w, h } = SHEET
  ctx.save()
  if (p) {
    const s = 0.5 + 0.5 * grow
    const cx = from.x + from.w / 2 + (x + w / 2 - from.x - from.w / 2) * grow
    const cy = from.y + from.h / 2 + (y + h / 2 - from.y - from.h / 2) * grow
    ctx.globalAlpha = clamp(grow * 4)
    ctx.translate(cx, cy)
    ctx.rotate(-0.018 * grow)
    ctx.scale(s, s)
    ctx.translate(-x - w / 2, -y - h / 2)
    ctx.shadowColor = 'rgba(0,0,0,0.55)'
    ctx.shadowBlur = 34
    ctx.shadowOffsetY = 14
    ctx.fillStyle = p.rows ? '#b9c0c4' : PAPER
    ctx.fillRect(x, y, w, h)
    ctx.shadowColor = 'transparent'
    ctx.textAlign = 'left'
    ctx.textBaseline = 'alphabetic'
    ctx.fillStyle = INK
    ctx.font = `700 30px ${SANS}`
    ctx.fillText(p.kind, x + 34, y + 56, w - 68)
    ctx.font = `400 23px ${SANS}`
    ctx.globalAlpha *= 0.7
    ctx.fillText(p.date, x + 34, y + 88, w - 68)
    ctx.globalAlpha = clamp(grow * 4)
    ctx.fillRect(x + 34, y + 106, w - 68, 2)
    ctx.font = `600 27px ${SANS}`
    ctx.fillText(p.head, x + 34, y + 148, w - 68)
    ctx.font = `400 27px ${SANS}`
    if (p.rows) p.rows.forEach(([a, b], i) => {
      const ry = y + 186 + i * 38
      if (i === p.marked) {
        ctx.fillStyle = MARK
        ctx.fillRect(x + 28, ry - 28, (w - 56) * mark, 38)
      }
      ctx.fillStyle = INK
      ctx.fillText(a, x + 34, ry)
      ctx.fillText(b, x + 320, ry)
    })
    if (p.text) {
      let ly = y + 190
      const marked = wrap(p.text[1], 38)
      p.text.forEach((part, j) => part && wrap(part, 38).forEach((line, l) => {
        if (j === 1) {
          // The pen goes along the lines in order, one after the other.
          const here = clamp(mark * marked.length - l)
          ctx.fillStyle = MARK
          ctx.fillRect(x + 28, ly - 27, (ctx.measureText(line).width + 12) * here, 36)
        }
        ctx.fillStyle = INK
        ctx.fillText(line, x + 34, ly, w - 68)
        ly += 38
      }))
    }
  }
  ctx.restore()
  if (say <= 0) return
  // The answer, and the number of the folder it is from.
  const lines = wrap(answer, 40)
  const ah = 34 + lines.length * 37
  const ay = p ? y + h + 22 : 150
  ctx.save()
  ctx.globalAlpha = say
  ctx.fillStyle = '#0d1614'
  ctx.strokeStyle = p ? AMBER : RED
  ctx.lineWidth = 2.5
  ctx.beginPath()
  ctx.roundRect(x - 14, ay, w + 28, ah, 14)
  ctx.fill()
  ctx.stroke()
  ctx.textAlign = 'left'
  ctx.textBaseline = 'alphabetic'
  ctx.font = `500 29px ${SANS}`
  ctx.fillStyle = PAPER
  lines.forEach((line, l) => ctx.fillText(line, x + 14, ay + 42 + l * 37, w - 28))
  if (p) {
    const lw = ctx.measureText(`${lines[lines.length - 1]} `).width
    ctx.fillStyle = AMBER
    ctx.font = `700 29px ${SANS}`
    ctx.fillText('[1]', Math.min(x + 18 + lw, x + w - 36), ay + 42 + (lines.length - 1) * 37)
  }
  ctx.restore()
}

/** The thirty-six folders as SVG, back to front, for the two places with no
 *  canvas: this plate before its script, and the case study's stage, which
 *  moves them by the `--up` each carries. */
export function Folders({ href, n }: { href: string; n: number }) {
  const { found, best } = search(n)
  return (
    <g className="folders">
      {Array.from({ length: FOLDER.n }, (_, j) => FOLDER.n - 1 - j).map((i) => {
        const b = folderBox(i, 0)
        const rank = best.indexOf(i)
        const tab = tabOf(i)
        return (
          <g key={i} className={rank >= 0 ? 'f kept' : found.includes(i) ? 'f' : 'f old'}
            style={{ '--up': `${(folderBox(i, 1).y - b.y).toFixed(1)}px`, '--n': (i * 7) % 30, '--r': rank } as CSSProperties}>
            <svg x={b.x} y={b.y} width={b.w} height={b.h} viewBox={`${tab * FOLDER_CELL.w} 0 ${FOLDER_CELL.w} ${FOLDER_CELL.h}`}
              preserveAspectRatio="none">
              <image href={href} width={FOLDER_CELL.w * 3} height={FOLDER_CELL.h} preserveAspectRatio="none" />
            </svg>
            {rank >= 0 && (
              <text x={b.x + b.w * TAB_X[tab]!} y={b.y + b.h * TAB_H * 0.98} fontSize={b.h * TAB_H * 0.95} textAnchor="middle">
                {rank + 1}
              </text>
            )}
          </g>
        )
      })}
    </g>
  )
}

/** What is written on one of the four cards on the drawer's front. */
export function Card({ i, children, className }: { i: number; children: string; className?: string }) {
  const q = cardQuad(i)
  const x = Math.max(q[0]![0], q[3]![0]) + 18
  return (
    <text className={className ?? 'ask'} x={x} y={q[0]![1] + 48} fontSize={CARD_PX}>
      {wrap(children, CARD_CH).map((line, l) => (
        <tspan key={l} x={x} dy={l ? CARD_PX * 1.28 : 0}>{line}</tspan>
      ))}
    </text>
  )
}

function Still({ plate, locale }: { plate: Plate; locale: Locale }) {
  if (!plate.folder || !plate.front) return null
  return (
    <svg className="drawer" viewBox={`0 0 ${PW} ${PH}`} aria-hidden="true">
      <Folders href={plate.folder} n={0} />
      <image href={plate.front} width={PW} height={PH} />
      {ASKS[locale].map((a, i) => <Card key={i} i={i}>{a.q}</Card>)}
    </svg>
  )
}
