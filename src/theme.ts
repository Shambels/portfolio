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
 * The world is in it too: the dark is its sunset, and then its night (`hour.ts`).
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
  eye.observe(document.documentElement, { attributeFilter: ['data-theme', 'data-night'] })
  return () => eye.disconnect()
}

export const useTheme = (): Theme => useSyncExternalStore(onTheme, themeNow, () => 'dark')

/**
 * The world's hour, which is the theme and one thing more: in the dark it is sunset,
 * and `data-night` on `<html>` is that it has got past it. Left alone the night falls
 * by itself after a while (`hour.ts`); picked in the menu, either stays, and is
 * remembered.
 */
export type Hour = 'day' | 'sunset' | 'night'
const NIGHT_KEY = 'pinchs.night'
export const hourNow = (): Hour => (themeNow() === 'light' ? 'day' : 'night' in document.documentElement.dataset ? 'night' : 'sunset')
export const useHour = (): Hour => useSyncExternalStore(onTheme, hourNow, () => 'sunset')
let picked: boolean | null | undefined
/** Which of the two he picked, if he has. Asked every frame, so read once. */
export function nightPicked(): boolean | null {
  if (picked !== undefined) return picked
  try {
    const v = localStorage.getItem(NIGHT_KEY)
    return (picked = v === '1' ? true : v === '0' ? false : null)
  } catch { return (picked = null) }
}
export function setNight(on: boolean): void {
  if (on) document.documentElement.dataset.night = ''
  else delete document.documentElement.dataset.night
}
export function pickHour(h: Hour): void {
  if (h !== 'day') {
    picked = h === 'night'
    try { localStorage.setItem(NIGHT_KEY, h === 'night' ? '1' : '0') } catch { /* for this visit */ }
    setNight(h === 'night')
  }
  if ((h === 'day') !== (themeNow() === 'light')) void switchTheme()
}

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
