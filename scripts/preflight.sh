#!/usr/bin/env bash
# Everything worth checking before pushing. About twenty seconds.
#
#   ./scripts/preflight.sh
#
# There is no CI on this repository and no framework to catch anything, so
# this is the whole safety net. It starts the dev server, walks every page,
# and stops it again.
set -u
cd "$(dirname "$0")/.."
fail=0
say() { printf '\n\033[1m%s\033[0m\n' "$1"; }

say "JavaScript parses"
# assets/admin/*.js too, or a subdirectory escapes the only check there is.
for f in assets/*.js assets/*/*.js api/*.mjs dev-server.mjs; do
  node --check "$f" 2>/dev/null || { echo "  SYNTAX ERROR  $f"; fail=1; }
done
[ $fail -eq 0 ] && echo "  every file parses"

say "One stylesheet version across every page"
python3 scripts/check-css-version.py || fail=1

say "The share card survives the shapes people type"
node scripts/check-share-card.mjs || fail=1

say "Internal links resolve"
python3 - <<'PY' || fail=1
import re, pathlib, sys
root = pathlib.Path('.')
bad = []
for p in root.rglob('*.html'):
    if '.git' in p.parts or 'node_modules' in p.parts: continue
    for href in set(re.findall(r'href="(/[^"#?]*)"', p.read_text())):
        h = href.rstrip('/')
        cands = [root/href.lstrip('/'), root/(h.lstrip('/')+'/index.html'), root/(h.lstrip('/')+'.html')]
        if href == '/': cands.append(root/'index.html')
        if not any(c.exists() for c in cands): bad.append((str(p), href))
for s, h in bad: print(f"  BROKEN  {h}  (from {s})")
print("  all resolve" if not bad else f"  {len(bad)} broken")
sys.exit(1 if bad else 0)
PY

say "Every page answers"
# A free port the kernel picks, not 8000. Port 8000 is another project's
# backend on this machine, and when it is up every check below hit that
# server instead and reported thirteen pages missing that were all fine.
port=$(node -e "const s=require('net').createServer();s.listen(0,'127.0.0.1',()=>{console.log(s.address().port);s.close()})")
PORT=$port node dev-server.mjs >/tmp/preflight.log 2>&1 &
pid=$!
sleep 2
for u in / /discover/ /connect/ /create/ /about/ /delete/ /privacy/ /terms/ \
         /child-safety/ /community-guidelines/ /admin/ /robots.txt /sitemap.xml; do
  code=$(curl -s -o /dev/null -w '%{http_code}' "http://localhost:$port$u")
  [ "$code" = "200" ] || { printf '  %-34s %s\n' "$u" "$code"; fail=1; }
done
for c in ABCD2345 abcd2345; do
  code=$(curl -s -o /dev/null -w '%{http_code}' "http://localhost:$port/j/$c")
  [ "$code" = "200" ] || { echo "  /j/$c returned $code, expected 200"; fail=1; }
done
# I, O and 0 are not in the code alphabet, and a short code is not a code
for c in ABCD234 ABCDI234 ABCDO234 ABCD0123; do
  code=$(curl -s -o /dev/null -w '%{http_code}' "http://localhost:$port/j/$c")
  [ "$code" = "404" ] || { echo "  /j/$c returned $code, expected 404"; fail=1; }
done
echo "  room invites accept real codes and refuse the rest"
code=$(curl -s -o /dev/null -w '%{http_code}' "http://localhost:$port/definitely-not-a-page")
[ "$code" = "404" ] || { echo "  unknown path returned $code, expected 404"; fail=1; }
echo "  13 pages and a 404"
kill $pid 2>/dev/null
wait $pid 2>/dev/null

say "Nothing calls itself a draft"
if grep -rl "Not yet approved\|INSERT ACTUAL\|CONFIRM:" --include=*.html . 2>/dev/null | grep -v node_modules | head -1 | grep -q .; then
  echo "  placeholder text is still published"; fail=1
else
  echo "  no placeholder text on any page"
fi

if [ $fail -eq 0 ]; then printf '\n\033[32mReady to push.\033[0m\n'; else printf '\n\033[31mFix the above first.\033[0m\n'; fi
exit $fail
