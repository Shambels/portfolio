#!/usr/bin/env bash
# Build and push the static site to the server. See README.md for first-time setup.
set -euo pipefail
cd "$(dirname "$0")"

HOST="${DEPLOY_HOST:-deploy@pinchs.be}"
DIR="${DEPLOY_DIR:-/var/www/pinchs.be}"
BASE="${DEPLOY_URL:-https://pinchs.be}"

npm run build

# macOS ships openrsync, which has neither --chmod nor -z. Fix the modes here
# instead: files in public/ are mode 600 in the repo, and rsync -a preserves
# that, which nginx serves as a 403.
chmod -R a+rX build/client
rsync -a --delete build/client/ "$HOST:$DIR/"

# Smoke test the routing nginx does that `_redirects` used to — a deploy that
# serves 404s for every page is the failure worth catching automatically.
#
# The last two are the Sudoku Solver's demo, which this deploy does not push:
# it is five static files under `/var/www/demos/sudoku`, deployed from its own
# repository, and all that lives here is the `location /sudoku/` block in
# `deploy/nginx.conf`. Which is the reason to probe it from here — this is the
# deploy that can break it, and the case study links to that URL, so a site
# that ships with the block missing ships a dead link. It does mean the demo
# has to be deployed once before this script passes; README says so.
#
# `/sqrubs/privacy` is the Sqrubs app's privacy policy, the URL its Play
# Store listing points at: a plain HTML file in `public/sqrubs/privacy/`,
# outside the app and its locales. A deploy that loses it breaks the listing.
# Pianow's are per locale — `public/{en,fr,nl}/pianow/{privacy,support}/` —
# and the build copies the English pair to `/pianow/…`, the locale-less URLs
# both stores' listings point at, which must stay English.
for probe in "/ 302" "/en 200" "/en/shore 200" "/en/world 200" "/fr/work/sqrubs 200" "/nl/work 200" "/nope 404" \
             "/sudoku 301" "/sudoku/ 200" "/sqrubs/privacy 200" "/pianow/privacy 200" \
             "/pianow/support 200" "/fr/pianow/privacy 200" "/nl/pianow/support 200"; do
  set -- $probe
  code=$(curl -sS -o /dev/null -w '%{http_code}' "$BASE$1")
  [ "$code" = "$2" ] || { echo "smoke: $1 -> $code, wanted $2"; exit 1; }
done

echo "deployed to $HOST:$DIR — smoke ok"
