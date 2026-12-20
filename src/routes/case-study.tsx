import type { ComponentType } from 'react'
import { Link, useOutletContext, useParams } from 'react-router'
import { getProject, linksOf, loadProse, pagesOf, proseOf, type Plate } from '../content'
import { Head } from '../Head'
import { AboutProject } from '../JsonLd'
import { SITE_URL, STRINGS, isLocale, type Locale } from '../i18n'
import { canRenderWorld, useWorld } from '../WorldGate'
import type { Route } from './+types/case-study'
import NotFound from './not-found'
import { Atelier } from '../Atelier'
import { Backtrack } from '../Backtrack'
import { Darkroom } from '../Darkroom'
import { Rack } from '../Rack'
import { Recall } from '../Recall'
import { Score } from '../Score'
import { Sounding } from '../Sounding'
import { Survey } from '../Survey'

/**
 * The flat case study's stage, where a project has one: its plate from the
 * index, pinned beside the prose, played by the reading scroll — one act per
 * heading, off the view timelines `index.css` names on them ("the study").
 * Keyed on `landmark`, like the index's `OVERLAY` and the world's `BUILD`.
 */
const STAGE: Record<string, ComponentType<{ plate: Plate; locale: Locale }>> = {
  mine: Sounding,
  ramp: Darkroom,
  sudoku: Backtrack,
  easel: Atelier,
  board: Rack,
  tablo: Survey,
  keys: Score,
  rag: Recall,
}

const projectAt = ({ lang, slug }: { lang: string; slug: string }) =>
  isLocale(lang) ? getProject(lang, slug) : undefined

/** At build time, so that the page is printed with its words in it. Stripped
 *  from the client, like the front page's. */
export async function loader({ params }: Route.LoaderArgs) {
  const project = projectAt(params)
  if (project) await loadProse(project)
  return null
}

/** On a click, before the page turns. Behind a card in the world there is no
 *  prose to wait for, so it is only sent for: the card's one link is to it. */
export async function clientLoader({ params, request }: Route.ClientLoaderArgs) {
  const project = projectAt(params)
  if (!project) return null
  const coming = loadProse(project).catch(() => {})
  if (!new URL(request.url).searchParams.has('world') || !canRenderWorld()) await coming
  return null
}

/**
 * One route, two presentations of the same project, decided by whether the
 * world is showing behind it.
 *
 * Flying into a landmark pushes this URL, and what opens is a card: enough to
 * know what the thing is, and one link out to the prose. The card is
 * `?world`. The plain URL is the prose, which is what the flat index links to,
 * what a search result opens and what the prerendered document is — so the case study is complete HTML with no JavaScript, with no
 * WebGL, and one click away with both.
 */
export default function CaseStudy() {
  const locale = useOutletContext<Locale>()
  const { slug } = useParams()
  const { active: world } = useWorld()
  const project = getProject(locale, slug)
  if (!project) return <NotFound />
  const t = STRINGS[locale]

  const head = (
    <Head title={project.pageTitle} description={project.description} image={project.slug} />
  )

  const meta = (
    <p className="meta">
      <span>{project.year}</span>
      <span>{project.stack.join(' · ')}</span>
    </p>
  )

  // Demo first, then off the site — `linksOf` in `content.ts` has why each
  // carries the `rel` it does, and why the demo is an `<a>` and never a `<Link>`.
  const links = linksOf(project).map((l) => (
    <a key={l.key} href={l.href} target="_blank" rel={l.rel}>
      {t[l.key]}
    </a>
  ))

  if (world) {
    return (
      <section className="card">
        {head}
        {meta}
        <h1>{project.title}</h1>
        <p className="lede">{project.summary}</p>
        <p className="links">
          {/* The panel does not close and a page open in its place: it grows
              into one. `<main>` is this glass box here and the document itself
              on the other side of the navigation, so one `view-transition-name`
              on it (`index.css`) is the whole animation — `viewTransition` is
              what asks the browser for it.

              `state` is the other half. It says this document was opened from
              the world, which is what puts the cross and the arrow at the top
              of it: the flat index links to the same URL, and a case study
              reached from there has no panel to shrink back into. */}
          <Link
            to={`/${locale}/work/${project.slug}`}
            className="more"
            viewTransition
            state={{ world: true }}
          >
            {t.readCaseStudy}
          </Link>
          {links}
        </p>
      </section>
    )
  }

  const pages = pagesOf(project).map((l) => (
    <a key={l.key} href={l.href}>
      {t[l.key]}
    </a>
  ))

  const Prose = proseOf(project)
  const Stage = project.plate && STAGE[project.landmark]
  const article = (
    <article className="prose">
      {head}
      <AboutProject
        locale={locale}
        slug={project.slug}
        title={project.title}
        description={project.description}
        app={project.app}
        links={linksOf(project).map((l) => new URL(l.href, SITE_URL).href)}
      />

      <header>
        {meta}
        <h1>{project.title}</h1>
        <p className="lede">{project.summary}</p>
        <p className="links">
          {links.length || pages.length ? links : <span className="fine">{t.noLink}</span>}
          {pages}
        </p>
      </header>

      {/* Suspends with no boundary of its own, on purpose: with one, React
          prints a long case study outside the page and moves it in with a
          script, and the page has to have its words without. */}
      <Prose />

      {/* Named by what they are and not only by name: the words of a link are
          what it says about the page it goes to. */}
      {project.related.length > 0 && (
        <nav className="related" aria-label={t.related}>
          <p className="label">{t.related}</p>
          <ul>
            {project.related.map((r) => (
              <li key={r}>
                <Link to={`/${locale}/work/${r}`}>{getProject(locale, r)?.pageTitle}</Link>
              </li>
            ))}
          </ul>
        </nav>
      )}

      <p className="back">
        {/* The same way back as the arrow in the corner (`locale.tsx`): to
            this project's card, not the top of the index. */}
        <Link to={`/${locale}/work`} state={{ card: project.slug }} preventScrollReset viewTransition>
          ← {t.backToWork}
        </Link>
      </p>
    </article>
  )

  return Stage && project.plate ? (
    <div className="study">
      <Stage plate={project.plate} locale={locale} />
      {article}
    </div>
  ) : (
    article
  )
}
