import { useSyncExternalStore } from 'react'

/**
 * Night or day. `data-theme` on `<html>` is the state — the stylesheet reads
 * it, and so does the switch in the top bar — and it is written before the first paint by the one line of script
 * `root.tsx` puts in the head, so nobody sees the wrong one first.
 *
 * Until a visitor chooses, it is whatever their system is in, and follows it.
 * Their choice is remembered. With JavaScript off there is nobody to write it,
 * and the site is the dark one it always was.
 *
 * The world and the shore are not in it: they have their own light.
 */
export type Theme = 'dark' | 'light'

const KEY = 'pinchs.theme'

/** In the head, before the stylesheet. A string, because it has to run before
 *  any module does. */
export const THEME_SCRIPT = `(function(d,m){function s(){var v;try{v=localStorage.getItem('${KEY}')}catch(e){}
d.dataset.theme=v==='light'||v==='dark'?v:m.matches?'light':'dark'}s();m.addEventListener('change',s)})(document.documentElement,matchMedia('(prefers-color-scheme: light)'))`

export const themeNow = (): Theme => (document.documentElement.dataset.theme === 'light' ? 'light' : 'dark')

/** Calls back whenever it changes, whoever changed it. */
export function onTheme(fn: () => void): () => void {
  const eye = new MutationObserver(fn)
  eye.observe(document.documentElement, { attributeFilter: ['data-theme'] })
  return () => eye.disconnect()
}

export const useTheme = (): Theme => useSyncExternalStore(onTheme, themeNow, () => 'dark')

let turns = 0

/**
 * Switches, and remembers. The stylesheet does the rest: `--day` goes from 0
 * to 1 or back over two seconds while `data-turning` is on `<html>`, and the
 * sky, the page and the sea (`Sea.tsx`) are all read off it. Pressed again
 * halfway, it turns round from where it is. Under reduced motion, or where a
 * custom property cannot be animated, it is simply the other one.
 */
export async function switchTheme(): Promise<void> {
  const html = document.documentElement
  const to: Theme = themeNow() === 'light' ? 'dark' : 'light'
  const turn = ++turns
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) html.dataset.turning = ''
  html.dataset.theme = to
  try {
    localStorage.setItem(KEY, to)
  } catch { /* it still switches, it just does not last */ }
  await Promise.allSettled(html.getAnimations().map((a) => a.finished))
  if (turn === turns) delete html.dataset.turning
}
