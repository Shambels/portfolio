import type { CSSProperties } from 'react'
import type { Plate } from './content'
import { Card, Folders, PAGES, SHEET, wrap, type Page } from './Drawer'
import type { Locale } from './i18n'
import { PH, PW } from './rag'

/**
 * RAG Lab's case study, staged: one question, asked of the index's drawer
 * while the page is read, wrong until the cost has been told and right after.
 *
 * - **Before the first heading**, the question on the drawer's first card.
 * - **The problem** — two minutes of the same meeting, months apart, both
 *   about the recall: December's, which the search puts first, and March's,
 *   which has the answer and comes ninth.
 * - **What I chose** — thirty folders stand up, twenty go back, ten are kept.
 * - **What moved the score** — a photograph nothing could read, read; and on
 *   the second card, how much of the evidence is found.
 * - **What I rejected** — four ideas on a slip, struck out one at a time.
 * - **What it cost** — the question again: December's page, wrong, at step 4;
 *   then March's over it at step 40, and the line highlighted.
 * - **The outcome** — the score on the last card.
 *
 * No script: one SVG over the plate, a class per act (`index.css`, ".recall").
 * The folders, the cards and March's page are the index's own (`Drawer.tsx`).
 * What stands with no animation is the last act.
 */

const DECEMBER: Page = {
  kind: 'PV du CODIR', date: '8 décembre 2025', head: '4. Aéris 12 : rappel préventif',
  text: ['', '214 unités Aéris 12 produites entre le 3 et le 21 novembre 2025 sont concernées.', 'Le CODIR décide d’une campagne de rappel préventif.'],
}

/** A page as SVG, as `page` in `Drawer.tsx` draws it on the canvas. */
function Leaf({ p, className, dx = 0, dy = 0, rank, bad }: {
  p: Page; className: string; dx?: number; dy?: number; rank?: string; bad?: boolean
}) {
  const { x, y, w, h } = SHEET
  let ly = y + 190
  return (
    <g className={`leaf ${className}`}>
      <g transform={`translate(${dx} ${dy}) rotate(-1 ${x + w / 2} ${y + h / 2})`}>
        <rect className={p.rows ? 'metal' : 'paper'} x={x} y={y} width={w} height={h} />
        <text className="b" x={x + 34} y={y + 56} fontSize={30}>{p.kind}</text>
        <text className="dim" x={x + 34} y={y + 88} fontSize={23}>{p.date}</text>
        <rect x={x + 34} y={y + 106} width={w - 68} height={2} />
        <text className="b" x={x + 34} y={y + 148} fontSize={27}>{p.head}</text>
        {p.rows?.map(([a, b], i) => (
          <g key={a}>
            {i === p.marked && <rect className="mark" x={x + 28} y={y + 158 + i * 38} width={w - 56} height={38} />}
            <text x={x + 34} y={y + 186 + i * 38} fontSize={27}>{a}</text>
            <text x={x + 320} y={y + 186 + i * 38} fontSize={27}>{b}</text>
          </g>
        ))}
        {p.text?.map((part, j) => part && wrap(part, 38).map((line, l) => {
          const at = ly
          ly += 38
          return (
            <g key={`${j}${l}`}>
              {j === 1 && !bad && <rect className="mark" x={x + 28} y={at - 27} width={line.length * 12.8 + 12} height={36} />}
              <text x={x + 34} y={at} fontSize={27}>{line}</text>
            </g>
          )
        }))}
        {rank && (
          <g className={bad ? 'rank bad' : 'rank'}>
            <circle cx={x + w - 56} cy={y + 54} r={32} />
            <text className="b" x={x + w - 56} y={y + 65} fontSize={30} textAnchor="middle">{rank}</text>
          </g>
        )}
      </g>
    </g>
  )
}

export function Recall({ plate, locale }: { plate: Plate; locale: Locale }) {
  const t = WORDS[locale]
  const { x, y, w, h } = SHEET
  return (
    <figure className="pinned recall" aria-hidden="true">
      <div className="slot">
        {ACTS.map((key) => (
          <div key={key} className={`card ${key}`}>
            {t[key].map((line, n) => (
              <p key={n} className={n ? 'sub' : undefined}>{line}</p>
            ))}
          </div>
        ))}
      </div>

      <div className="depth">
        <div className="plate">
          {plate.base && <img src={plate.base} alt="" decoding="async" />}
          <svg className="drawer" viewBox={`0 0 ${PW} ${PH}`}>
            {plate.folder && <Folders href={plate.folder} n={0} />}
            {plate.front && <image href={plate.front} width={PW} height={PH} />}
            <Card i={0}>{t.q}</Card>
            <Card i={1} className="ask found">{t.evidence}</Card>
            <Card i={2} className="ask step4">{t.wrong}</Card>
            <Card i={2} className="ask step40">{t.right}</Card>
            <Card i={3} className="ask score">{t.score}</Card>

            {/* The problem: both, March's half behind December's. */}
            <g className="duo">
              <Leaf p={PAGES[0]!} className="back" dx={96} dy={74} rank="9" />
              <Leaf p={DECEMBER} className="front" dx={-62} dy={-12} rank="1" bad />
            </g>

            <Leaf p={PAGES[2]!} className="photo" />

            <g className="slip">
              <rect className="paper" x={x} y={y} width={w} height={h} />
              {t.ideas.map((idea, i) => {
                const ly = y + 88 + i * 78
                return (
                  <g key={i}>
                    <text x={x + 40} y={ly} fontSize={29}>{idea}</text>
                    <line className="strike" x1={x + 30} x2={x + 50 + idea.length * 15} y1={ly - 9} y2={ly - 11} pathLength={1}
                      style={{ '--i': i } as CSSProperties} />
                  </g>
                )
              })}
            </g>

            <Leaf p={DECEMBER} className="december" rank="1" bad />
            <Leaf p={PAGES[0]!} className="march" rank="✓" />
          </svg>
        </div>
      </div>
    </figure>
  )
}

const ACTS = ['ask', 'both', 'ten', 'read', 'no', 'cost', 'end'] as const
type Words = Record<(typeof ACTS)[number], readonly string[]> & {
  q: string; evidence: string; wrong: string; right: string; score: string; ideas: readonly string[]
}

/** English first, as the prose is; French and Dutch follow it, unreviewed
 *  like the rest of the page's translations. */
const WORDS: Record<Locale, Words> = {
  en: {
    q: 'How is the Aéris\u00a012 recall going?',
    evidence: 'Evidence found: 78\u00a0%\u00a0→\u00a093\u00a0%',
    wrong: 'Step 4: wrong',
    right: 'Step 40: right',
    score: '0.82 out of 1 on 31 unseen questions',
    ideas: ['Filter by the question’s date', 'The latest decision wins', 'A map of 363 names', 'A bigger vision model'],
    ask: ['One question', 'asked of 393 files'],
    both: ['Two good answers, months apart', 'the search puts December first. The answer is in March, ranked ninth'],
    ten: ['Thirty found, ten kept', 'a second model reads each one against the question'],
    read: ['Reading the pictures', '66 images, scans and charts, transcribed once in about six minutes'],
    no: ['Tried, measured, left out', 'each scored the same or worse'],
    cost: ['From the launch to the end', 'once a document is kept, its other passages are read too, newest first'],
    end: ['211 of 214 repaired', 'with the page it comes from'],
  },
  fr: {
    q: 'Où en est le rappel des Aéris\u00a012\u00a0?',
    evidence: 'Preuves trouvées : 78\u00a0%\u00a0→\u00a093\u00a0%',
    wrong: 'Étape 4 : faux',
    right: 'Étape 40 : juste',
    score: '0,82 sur 1 sur 31 questions jamais vues',
    ideas: ['Filtrer selon la date', 'La dernière décision l’emporte', 'Une carte de 363 noms', 'Un plus gros modèle de vision'],
    ask: ['Une question', 'posée à 393 fichiers'],
    both: ['Deux bonnes réponses, à des mois d’écart', 'la recherche met décembre en tête. La réponse est en mars, neuvième'],
    ten: ['Trente trouvés, dix gardés', 'un second modèle compare chacun à la question'],
    read: ['Lire les images', '66 images, scans et graphiques, transcrits une fois en six minutes environ'],
    no: ['Essayé, mesuré, écarté', 'chacune a fait aussi bien ou moins bien'],
    cost: ['Du lancement à la clôture', 'quand un document est gardé, ses autres passages sont lus aussi, le plus récent d’abord'],
    end: ['211 sur 214 réparées', 'avec la page d’où ça vient'],
  },
  nl: {
    q: 'Hoe staat het met de terugroepactie Aéris\u00a012?',
    evidence: 'Bewijs gevonden: 78\u00a0%\u00a0→\u00a093\u00a0%',
    wrong: 'Stap 4: fout',
    right: 'Stap 40: juist',
    score: '0,82 op 1 op 31 ongeziene vragen',
    ideas: ['Filteren op de datum', 'De laatste beslissing geldt', 'Een kaart van 363 namen', 'Een groter visiemodel'],
    ask: ['Eén vraag', 'aan 393 bestanden'],
    both: ['Twee goede antwoorden, maanden uit elkaar', 'de zoekfunctie zet december vooraan. Het antwoord staat in maart, op plaats negen'],
    ten: ['Dertig gevonden, tien behouden', 'een tweede model legt elk naast de vraag'],
    read: ['De afbeeldingen lezen', '66 afbeeldingen, scans en grafieken, één keer uitgeschreven in zo’n zes minuten'],
    no: ['Geprobeerd, gemeten, weggelaten', 'elk scoorde even goed of slechter'],
    cost: ['Van de start tot het einde', 'als een document behouden blijft, worden ook zijn andere passages gelezen, het recentste eerst'],
    end: ['211 van de 214 hersteld', 'met de pagina waar het staat'],
  },
}
