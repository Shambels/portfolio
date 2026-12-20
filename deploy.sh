#!/usr/bin/env bash
# Build and push the static site to the server. See README.md for first-time setup.
set -euo pipefail
cd "$(dirname "$0")"

HOST="${DEPLOY_HOST:-deploy@pinchs.be}"
DIR="${DEPLOY_DIR:-/var/www/pinchs.be}"
BASE="${DEPLOY_URL:-https://pinchs.be}"

npm run build

# Compressed here, once and as hard as it goes, rather than by nginx on every
# request at level 1: `gzip_static` in `deploy/nginx.conf` sends the `.gz` when
# it is there. `-n` keeps the date out of it, so the same file is the same
# bytes. Fonts, images and AVIFs are compressed already.
find build/client -type f \( -name '*.js' -o -name '*.css' -o -name '*.html' -o -name '*.svg' -o -name '*.xml' \
  -o -name '*.data' -o -name '*.glb' \) -exec gzip -9 -n -k -f {} +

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
for probe in "/ 302" "/en 200" "/en/world 200" "/robots.txt 200" "/sitemap.xml 200" "/fr/work/sqrubs 200" "/nl/work 200" "/nope 404" \
             "/sudoku 301" "/sudoku/ 200" "/sqrubs/privacy 200" "/pianow/privacy 200" \
             "/pianow/support 200" "/fr/pianow/privacy 200" "/nl/pianow/support 200"; do
  set -- $probe
  code=$(curl -sS -o /dev/null -w '%{http_code}' "$BASE$1")
  [ "$code" = "$2" ] || { echo "smoke: $1 -> $code, wanted $2"; exit 1; }
done

# And that a model goes out compressed, which needs `gzip_static` on the server.
# A warning and not a failure: the site works without it, only heavier, and the
# server's config is copied up by hand (README, "Deploying a new version").
glb=$(cd build/client && ls assets/surfer-*.glb | head -1)
curl -sS -o /dev/null -D - -H 'Accept-Encoding: gzip' "$BASE/$glb" | grep -qi '^content-encoding: gzip' \
  || echo "warning: /$glb is not compressed — copy deploy/nginx.conf to the server"

# One address for the site, which is the server's config too, so a warning too.
curl -sS -o /dev/null -w '%{redirect_url}' "${BASE/:\/\//://www.}/en" | grep -qx "$BASE/en" \
  || echo "warning: www does not redirect to $BASE — copy deploy/nginx.conf to the server"

echo "deployed to $HOST:$DIR — smoke ok"
