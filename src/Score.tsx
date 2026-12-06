import type { CSSProperties } from 'react'
import type { Plate } from './content'
import type { Locale } from './i18n'
import { PH, PLATE_KEYS, PW, SONG, keyFront, keyQuad, noteQuad } from './pianow'

/**
 * Pianow's description, staged: the sheet that becomes notes. The index's
 * keyboard beside the prose, and over it a page of printed music that the
 * reading scroll takes through the app's import, act by act, until it is the
 * song coming down the roll onto the keys.
 *
 * - **Before the first heading**, a photograph of the page: tilted, as it
 *   was on the music stand.
 * - **The song waits** — the page is found: its four corners.
 * - **On your own piano** — it is straightened.
 * - **Bring your own music** — read: the staff lines found, then every note
 *   head circled, one after another, as the review screen shows them.
 * - **Starting from nothing** — the page goes, and each note drops into its
 *   lane on the roll.
 * - **Practising** — the first note is at its key, and the key it wants is
 *   lit: the song is waiting.
 * - **What is here** — the mastery strip under the keys fills, bar by bar.
 *
 * The music is the index's song — the right hand of the Ode to Joy, two
 * phrases, eight bars — engraved here from `SONG` in `pianow.ts`, and the
 * notes on the roll are the index's own (`noteQuad`, through the render's
 * camera), so the stage ends on the plate the index shows. No script: one
 * SVG over the plate, a class per act. What stands with no animation is the
 * last act, so reduced motion, no scroll timelines and no JS all get the song
 * at its key.
 */

const pts = (q: [number, number][]) => q.map((p) => p.join(',')).join(' ')

/** The page, straightened, in plate pixels. */
const PAGE = { x: 120, y: 96, w: 660, h: 470 }
/** Two staves, four bars each. */
const STAVES = [256, 446]
const GAP = 11 // between two staff lines
const BAR0 = 232
const BAR_W = (PAGE.x + PAGE.w - 40 - BAR0) / 4
/** Steps above the staff's bottom line, E4, for C D E F G. */
const STEP = [-2, -1, 0, 1, 2]

type Head = { x: number; y: number; n: number; beats: number; ledger: boolean }

const HEADS: Head[] = SONG.map((note, n) => {
  const line = Math.floor(note.bar / 4)
  const inBar = note.beat - note.bar * 4
  const x = BAR0 + (note.bar % 4) * BAR_W + 20 + inBar * ((BAR_W - 30) / 4)
  const y = STAVES[line]! + 4 * GAP - STEP[note.key]! * (GAP / 2)
  return { x, y, n, beats: note.beats, ledger: STEP[note.key]! <= -2 }
})

/** The song at its first note, as the index stands it: every bar on the roll. */
const BARS = SONG.map((note, n) => {
  const q = noteQuad(note, SONG[0]!.beat)
  if (!q) return null
  const cx = q.reduce((s, p) => s + p[0], 0) / 4
  const cy = q.reduce((s, p) => s + p[1], 0) / 4
  return { n, q, dx: HEADS[n]!.x - cx, dy: HEADS[n]!.y - cy }
}).filter((b) => b !== null)

/** A treble clef, drawn rather than set, so no font has to have it: its curl
 *  round the G line, the stem, and the hook at the foot. Local units, a staff
 *  space each, the G line at 0. */
const CLEF =
  'M0.6 -0.2 C-0.6 -0.4 -0.9 1.1 0.3 1.3 C1.9 1.5 2.1 -0.9 0.6 -1.5 C-1.2 -2.2 -1.9 0.4 -0.6 1.9 C0.2 2.8 1.4 2.3 1.6 1.4 ' +
  'L0.2 -5.2 C0 -6.4 1.3 -6.6 1.2 -5.4 C1.1 -4.2 -1.6 -2.6 -1.7 -0.4 C-1.8 1.3 -0.6 2.4 0.9 2.3 ' +
  'M1.6 1.4 L2.0 3.6 C2.2 4.6 0.6 5.0 0.4 4.1'

export function Score({ plate, locale }: { plate: Plate; locale: Locale }) {
  const t = WORDS[locale]
  const want = PLATE_KEYS[SONG[0]!.key]!
  return (
    <figure className="pinned score" aria-hidden="true">
      <div className="slot">
        {ACTS.map((key) => (
          <div key={key} className={`card ${key}`}>
            {t[key].map((line, n) => (
              <p key={n} className={n ? 'sub' : undefined}>
                {line}
              </p>
            ))}
          </div>
        ))}
      </div>

      <div className="depth">
        <div className="plate">
          {plate.base && <img src={plate.base} alt="" decoding="async" />}
          <svg className="sheet" viewBox={`0 0 ${PW} ${PH}`}>
            {/* The key the song is waiting for. */}
            {/* Masked round the black keys beside it, which stand over it. */}
            <mask id="pn-want" maskUnits="userSpaceOnUse" x="0" y="0" width={PW} height={PH}>
              <rect width={PW} height={PH} fill="#fff" />
              {PLATE_KEYS.filter((k) => k.black && (k.slot === want.slot || k.slot + 1 === want.slot)).map((k) => (
                <g key={k.slot} fill="#000">
                  <polygon points={pts(keyQuad(k))} />
                  <polygon points={pts(keyFront(k))} />
                </g>
              ))}
            </mask>
            <g className="want" mask="url(#pn-want)">
              <polygon points={pts(keyQuad(want))} />
              <polygon points={pts(keyFront(want))} />
              <polygon className="edge" points={pts(keyQuad(want))} />
            </g>

            {/* The mastery strip: a cell a bar, under the keys. */}
            <g className="strip">
              {Array.from({ length: 8 }, (_, i) => {
                const w = (PW - 2 * 150) / 8
                return <rect key={i} x={150 + i * w + 3} y={1066} width={w - 6} height={16} rx={3}
                  style={{ '--n': i } as CSSProperties} />
              })}
            </g>

            {/* The page: a photograph of it, then straightened, then read. */}
            <g className="page">
              <rect className="paper" x={PAGE.x} y={PAGE.y} width={PAGE.w} height={PAGE.h} rx={2} />
              <text className="title" x={PW / 2} y={PAGE.y + 52} textAnchor="middle">Ode an die Freude</text>
              <text className="by" x={PAGE.x + PAGE.w - 40} y={PAGE.y + 82} textAnchor="end">L. van Beethoven</text>
              {STAVES.map((y, s) => (
                <g key={s}>
                  {[0, 1, 2, 3, 4].map((l) => (
                    <line key={l} className="ink" x1={PAGE.x + 40} x2={PAGE.x + PAGE.w - 40} y1={y + l * GAP} y2={y + l * GAP} />
                  ))}
                  {[0, 1, 2, 3, 4].map((l) => (
                    <line key={`f${l}`} className="found" x1={PAGE.x + 40} x2={PAGE.x + PAGE.w - 40} y1={y + l * GAP} y2={y + l * GAP}
                      pathLength={1} />
                  ))}
                  {[0, 1, 2, 3, 4].map((b) => {
                    const x = b === 4 ? PAGE.x + PAGE.w - 40 : BAR0 + b * BAR_W - 4
                    return b === 0 ? null : <line key={`b${b}`} className="ink" x1={x} x2={x} y1={y} y2={y + 4 * GAP} />
                  })}
                  <path className="clef" d={CLEF} transform={`translate(${PAGE.x + 58} ${y + 3 * GAP}) scale(${GAP})`} />
                  {s === 0 && (
                    <g className="time">
                      <text x={PAGE.x + 92} y={y + 2 * GAP - 1} textAnchor="middle">4</text>
                      <text x={PAGE.x + 92} y={y + 4 * GAP - 1} textAnchor="middle">4</text>
                    </g>
                  )}
                </g>
              ))}
              {HEADS.map((h) => {
                const open = h.beats >= 2
                return (
                  <g key={h.n}>
                    {h.ledger && <line className="ink" x1={h.x - 10} x2={h.x + 10} y1={h.y} y2={h.y} />}
                    <ellipse className={open ? 'head open' : 'head'} cx={h.x} cy={h.y} rx={6.4} ry={4.6}
                      transform={`rotate(-22 ${h.x} ${h.y})`} />
                    <line className="ink stem" x1={h.x + 5.8} x2={h.x + 5.8} y1={h.y - 1.5} y2={h.y - 36} />
                    {h.beats === 1.5 && <circle className="dot" cx={h.x + 11} cy={h.y - 2} r={1.8} />}
                    {h.beats === 0.5 && <path className="ink flag" d={`M${h.x + 5.8} ${h.y - 36} c2 8 10 10 8 20`} />}
                  </g>
                )
              })}
              {/* What the reader finds: a ring round every head. */}
              {HEADS.map((h) => (
                <circle key={h.n} className="ring" cx={h.x} cy={h.y} r={10} style={{ '--n': h.n } as CSSProperties} />
              ))}
              {/* And the corners it found first. */}
              {[[PAGE.x, PAGE.y], [PAGE.x + PAGE.w, PAGE.y], [PAGE.x + PAGE.w, PAGE.y + PAGE.h], [PAGE.x, PAGE.y + PAGE.h]].map(([x, y], i) => (
                <circle key={i} className="corner" cx={x} cy={y} r={9} />
              ))}
              <rect className="outline" x={PAGE.x} y={PAGE.y} width={PAGE.w} height={PAGE.h} />
            </g>

            {/* The song on the roll — over the page, so each note is seen
                leaving its head on the way down. */}
            {BARS.map((b) => (
              <polygon key={b.n} className="bar" points={pts(b.q)}
                style={{ '--n': b.n, '--dx': `${b.dx}px`, '--dy': `${b.dy}px` } as CSSProperties} />
            ))}
          </svg>
        </div>
      </div>
    </figure>
  )
}

const ACTS = ['photo', 'found', 'straight', 'read', 'lanes', 'waits', 'end'] as const
type Words = Record<(typeof ACTS)[number], readonly string[]>

/** English first, as the prose is; French and Dutch follow it, unreviewed
 *  like the rest of the page's translations. */
const WORDS: Record<Locale, Words> = {
  en: {
    photo: ['A photo of the page', 'on the music stand — tilted, keystoned, the light uneven'],
    found: ['The page, found', 'the largest bright area and its four corners — drag them if they are wrong'],
    straight: ['Straightened', 'a perspective warp off those four corners'],
    read: ['Read on the phone', `staff lines, then the heads — ${SONG.length} notes, 8 bars, every one circled to check`],
    lanes: ['Into the library', 'each note into the lane of its key'],
    waits: ['Learn: the song waits', 'for E — and moves on only when you play it'],
    end: ['8 bars of 8', 'right first time, marked bar by bar in the library'],
  },
  fr: {
    photo: ['Une photo de la page', 'sur le pupitre — penchée, de biais, la lumière inégale'],
    found: ['La page, trouvée', 'la plus grande zone claire et ses quatre coins — à déplacer s’ils sont faux'],
    straight: ['Redressée', 'une correction de perspective à partir de ces quatre coins'],
    read: ['Lue sur le téléphone', `les portées, puis les têtes — ${SONG.length} notes, 8 mesures, chacune entourée pour vérifier`],
    lanes: ['Dans la bibliothèque', 'chaque note dans le couloir de sa touche'],
    waits: ['Apprendre : le morceau attend', 'le mi — et ne repart que quand vous le jouez'],
    end: ['8 mesures sur 8', 'justes du premier coup, notées mesure par mesure'],
  },
  nl: {
    photo: ['Een foto van de bladzijde', 'op de lessenaar — scheef, vertekend, het licht ongelijk'],
    found: ['De bladzijde, gevonden', 'het grootste lichte vlak en zijn vier hoeken — sleep ze als ze fout staan'],
    straight: ['Rechtgezet', 'een perspectiefcorrectie vanuit die vier hoeken'],
    read: ['Gelezen op de telefoon', `notenbalken, dan de koppen — ${SONG.length} noten, 8 maten, elk omcirkeld om na te kijken`],
    lanes: ['In de bibliotheek', 'elke noot in de baan van haar toets'],
    waits: ['Leren: het stuk wacht', 'op de E — en gaat pas verder als je die speelt'],
    end: ['8 maten op 8', 'de eerste keer juist, maat per maat bijgehouden'],
  },
}
