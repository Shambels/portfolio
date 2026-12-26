/**
 * High definition: the world with everything a good graphics card can do turned on. It is how
 * a large screen gets it, and off on a small one, until somebody says otherwise in the menu
 * ("Detail").
 *
 * What it adds is listed at the top of `Fine.tsx`. Nothing of it is in the world without it: the
 * materials are built once, and which ones is settled as the page loads (`HD` in
 * `device.ts`), so choosing the other loads the page again. He is put back where he was.
 *
 * No imports, because the menu is on the first route and the rest of it is not.
 */
const KEY = 'pinchs.hd'
/** Where he was, for the page that comes after this one. */
const PLACE = 'pinchs.place'

/** `?hd=1` and `?hd=0` whatever is remembered, for looking at one beside the other. */
export function hdPicked(): boolean {
  const asked = new URLSearchParams(window.location.search).get('hd')
  if (asked !== null) return asked !== '0'
  try {
    const said = localStorage.getItem(KEY)
    if (said !== null) return said === '1'
  } catch { /* nothing is remembered here: by the screen, then */ }
  return large()
}

/** A laptop's screen or more, with a mouse or a trackpad to it: a tablet is as wide, and has a
 *  phone's graphics. The screen and not the window, or it would be another world in half of one. */
const large = () => window.screen.width >= 1280 && window.matchMedia('(hover: hover) and (pointer: fine)').matches

/** It cannot keep up here, at the fewest pixels it draws: the next visit is without it. Nothing
 *  changes under him now, and what somebody chose for himself is left alone. */
export function tooMuch(): void {
  try { if (localStorage.getItem(KEY) === null) localStorage.setItem(KEY, '0') } catch { /* asked again next time */ }
}

export type Place = { x: number; z: number; yaw: number; ashore: boolean }
/** How he is asked where that is: the canvas answers, and the menu is not in it. */
export const WHERE = 'pinchs:where'

export function pickHd(on: boolean): void {
  try { localStorage.setItem(KEY, on ? '1' : '0') } catch { return } // it could not last the reload
  const ask = new CustomEvent<{ at?: Place }>(WHERE, { detail: {} })
  window.dispatchEvent(ask)
  try { if (ask.detail.at) sessionStorage.setItem(PLACE, JSON.stringify(ask.detail.at)) } catch { /* the beach, then */ }
  const url = new URL(window.location.href)
  if (url.searchParams.has('hd')) {
    url.searchParams.delete('hd')
    window.location.replace(url)
  } else window.location.reload()
}

/** Once: the page after that is an ordinary one, and begins on the beach. */
export function placeKept(): Place | null {
  try {
    const kept = sessionStorage.getItem(PLACE)
    sessionStorage.removeItem(PLACE)
    const p = kept && (JSON.parse(kept) as Place)
    return p && Number.isFinite(p.x) && Number.isFinite(p.z) && Number.isFinite(p.yaw) ? p : null
  } catch { return null }
}
