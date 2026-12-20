/**
 * No test framework (CLAUDE.md). Locale path juggling is the one bit of Phase 2
 * logic that is not obvious by reading, so it leaves a check behind.
 *
 *   node src/i18n/locales.check.ts
 */
import assert from 'node:assert/strict'
import { canonicalPath, isLocale, isWorldPath, localeOf, slugOf, withLocale } from './locales.ts'

assert.equal(isLocale('fr'), true)
assert.equal(isLocale('de'), false)
assert.equal(isLocale(undefined), false)

assert.equal(localeOf('/fr'), 'fr')
assert.equal(localeOf('/fr/work/sqrubs'), 'fr')
assert.equal(localeOf('/world'), null)
assert.equal(localeOf('/'), null)

// The language switcher: same page, other locale, root included.
assert.equal(withLocale('/fr/work/sqrubs', 'nl'), '/nl/work/sqrubs')
assert.equal(withLocale('/fr', 'en'), '/en')
assert.equal(withLocale('/en/work', 'fr'), '/fr/work')
assert.equal(withLocale('/en/world', 'nl'), '/nl/world')
// hreflang for every prerendered path must round-trip through itself.
for (const p of ['/en', '/en/world', '/en/work', '/en/work/polarsense', '/en/404']) {
  assert.equal(withLocale(p, 'en'), p)
}

assert.equal(canonicalPath('/en/work/'), '/en/work')
assert.equal(canonicalPath('/en/'), '/en')
assert.equal(canonicalPath('/'), '/')
assert.equal(canonicalPath('/en/work'), '/en/work')

// Which routes the world shows behind. Phase 3's one piece of routing that is
// not obvious by reading: get it wrong in the permissive direction and the flat
// index has a scene running behind it; wrong the other way and flying into a
// landmark closes the panel it just opened.
assert.equal(isWorldPath('/en/world'), true)
assert.equal(isWorldPath('/nl/world/'), true)
assert.equal(isWorldPath('/fr/work/sqrubs', '?world'), true)
assert.equal(isWorldPath('/en'), false) // the front page — characters, not the canvas
assert.equal(isWorldPath('/en/work', '?world'), false) // the flat index the skip link points at
assert.equal(isWorldPath('/en/404'), false)
assert.equal(isWorldPath('/en/work/a/b', '?world'), false)
assert.equal(isWorldPath('/en/world/anything'), false)
assert.equal(isWorldPath('/de'), false)
assert.equal(isWorldPath('/'), false)
assert.equal(isWorldPath('/world'), false) // not a locale

// The plain URL of a case study is the article; `?world` is the card.
assert.equal(isWorldPath('/en/work/sqrubs'), false)
assert.equal(isWorldPath('/en/work/sqrubs', '?debug'), false)
assert.equal(isWorldPath('/en/work/sqrubs', '?world&debug'), true)
assert.equal(isWorldPath('/en/work/sqrubs', '?read'), false) // links from before
assert.equal(isWorldPath('/en', '?world'), false)

assert.equal(slugOf('/en/work/sqrubs'), 'sqrubs')
assert.equal(slugOf('/fr/work/sqrubs/'), 'sqrubs')
assert.equal(slugOf('/en/work'), null)
assert.equal(slugOf('/en'), null)
assert.equal(slugOf('/de/work/sqrubs'), null)

console.log('locales: ok')
