import { useEffect, useState, type MouseEvent } from 'react'
import { Link, useNavigate, useOutletContext } from 'react-router'
import { Grove } from '../Grove'
import { Sea } from '../Sea'
import { CONTACT, SOURCE_LOCALE, STRINGS, isLocale, type Locale } from '../i18n'
import { HORIZON, ROWS, STILL, print } from '../waves'
import { fetchWorld } from '../WorldGate'
import type { Route } from './+types/home'
import logo48 from '../assets/logo/logo-48.webp?no-inline'
import logo72 from '../assets/logo/logo-72.webp?no-inline'
import logo87 from '../assets/logo/logo-87.webp?no-inline'

/**
 * The work, by title, in world order — read at build time. A `loader` on a
 * prerendered route runs once per locale during the build and is stripped from
 * the client bundle, so the front page carries six titles and none of the MDX
 * that `content.ts` compiles in. Importing it here instead put the whole
 * content chunk (62 kB gz) on the first route, which nothing here
 * needs. Still the content directory, and nothing listing projects by hand.
 */
export async function loader({ params }: Route.LoaderArgs) {
  const { PROJECTS } = await import('../content')
  const locale = isLocale(params.lang) ? params.lang : SOURCE_LOCALE
  return {
    work: PROJECTS[locale].map((p) => ({ slug: p.slug, title: p.title })),
    // The sea, as it stands with no script: printed here because it is
    // arithmetic with sines in it, and a browser's last digit is not node's.
    still: print(301, STILL),
  }
}

/** How long "3D world" holds the navigation back, so that the beach has time to
 *  go past the camera. The same 780ms as `--fly`'s in the stylesheet. */
const FLIGHT = 780

/**
 * The front page: a name, one line, four links and the work by title, on a
 * beach made of characters. The sea comes in and breaks (`Sea.tsx`), and round
 * it stand the palms, the clouds and somebody in a lounger (`Grove.tsx`).
 *
 * "3D world" flies through it. Everything scales about one point, the middle of
 * the horizon, and differs only in how fast: the clouds barely, the crowns
 * overhead out through the top corners, the sand down under us. That is a
 * dolly, and it tilts down as it goes, because this horizon is low and the
 * world's is high: `--rise` is how far apart they are, and behind it all the
 * world's own sky and water (`.passage`) come up into place, so the route
 * changes onto the picture that is already there.
 *
 * Every word is in the DOM and prerendered (invariant 2) and the beach is
 * `aria-hidden`. Without JavaScript the sea is one printed frame and the link
 * is a link; with reduced motion nothing moves and nothing is flown through
 * (invariant 6).
 */
export default function Home({ loaderData: { work, still } }: Route.ComponentProps) {
  const locale = useOutletContext<Locale>()
  const t = STRINGS[locale]
  const navigate = useNavigate()
  const world = `/${locale}/world`
  const [leaving, setLeaving] = useState(false)

  // Held here rather than in the handler so that leaving the page cancels it:
  // clicking through to the work mid-flight must not drag the visitor into the
  // world half a second later.
  useEffect(() => {
    if (!leaving) return
    const html = document.documentElement
    const sea = document.querySelector('.sea')!.getBoundingClientRect()
    const here = sea.top + (sea.height * HORIZON) / ROWS
    // The world's horizon, which the stylesheet has in `dvh`, in pixels.
    const there = parseFloat(getComputedStyle(document.querySelector('.passage')!).paddingTop)
    html.style.setProperty('--rise', `${here - there}px`)
    // Near enough that the sand is still under the bottom edge on the way: the
    // further the horizon has to rise, the more of it that takes.
    html.style.setProperty('--near', `${Math.max(1.7, (1.1 * (here - there)) / (sea.bottom - here))}`)
    html.dataset.flying = ''
    const id = setTimeout(() => navigate(world), FLIGHT)
    return () => {
      clearTimeout(id)
      delete html.dataset.flying
      html.style.removeProperty('--rise')
      html.style.removeProperty('--near')
    }
  }, [leaving, navigate, world])

  const fly = (e: MouseEvent<HTMLAnchorElement>) => {
    // A modified click belongs to the browser: new tab, new window, download.
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
    e.preventDefault()
    setLeaving(true)
  }

  return (
    <>
      <title>{`${t.name} — ${t.role}`}</title>
      <meta name="description" content={t.tagline} />

      <div className="intro">
        <img
          className="mark"
          srcSet={`${logo48} 48w, ${logo72} 72w, ${logo87} 87w`}
          sizes="42px"
          src={logo48}
          alt=""
          width={42}
          height={56}
        />
        <h1>{t.name}</h1>
        <p className="tagline">
          <span className="role">{t.role}</span>
          {t.tagline}
        </p>

        <ul className="reach">
          <li>
            <Link to={`/${locale}/work`}>{t.navWork}</Link>
          </li>
          <li>
            <a href={CONTACT.github} target="_blank" rel="me noreferrer">
              GitHub
            </a>
          </li>
          <li>
            <a href={`mailto:${CONTACT.email}`}>{t.emailLabel}</a>
          </li>
          <li>
            {/* A pointer over it, the keyboard on it or a finger down on it: the
                world starts loading then, and not when the flight is over. */}
            <Link
              to={world}
              className="to-world"
              prefetch="intent"
              onClick={fly}
              onPointerEnter={fetchWorld}
              onFocus={fetchWorld}
              onPointerDown={fetchWorld}
            >
              {t.exploreWorld}
              <span aria-hidden="true"> →</span>
            </Link>
          </li>
        </ul>

        <h2 className="label">{t.homeWorkHeading}</h2>
        <ul className="shelf">
          {work.map(({ slug, title }) => (
            <li key={slug}>
              {/* `?read`, as on the index: a case study opened from here is
                  read, not flown to (`isWorldPath`). */}
              <Link to={`/${locale}/work/${slug}?read`}>{title}</Link>
            </li>
          ))}
        </ul>
      </div>

      <div className="passage" aria-hidden="true" />
      <Sea still={still} />
      <Grove />
    </>
  )
}
