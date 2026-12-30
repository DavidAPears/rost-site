This is **rost.fyi**: static HTML, one stylesheet, a handful of plain
scripts, and four serverless functions on Vercel. There is no build step,
no framework and no bundler, on purpose. `package.json` carries two
dependencies and they exist so that `api/og.mjs` can draw a share card;
nothing else in the site imports anything.

Write the code the rest of the site is written in. Plain ES5-flavoured
functions in `assets/`, no classes, no modules in the browser, comments
that say why rather than what.

## This repository, and nothing else

The website is one of three lanes and the only one that is yours:

| Lane | Owns |
| --- | --- |
| Website agent (you) | this repository |
| Mobile app agent | `../rost`, including every migration and Edge Function |
| GTM agent | go to market strategy |

**The database is not yours.** The website calls Postgres functions over
PostgREST, and every one of them is defined by a migration in the app
repository. When a function the site needs does not exist, or returns the
wrong shape, you do not write the migration. You write a self-contained
prompt for David to pass to the app agent, naming the exact signature and
the exact column names the website reads, and you say plainly that the
website half will not work until it lands.

This split exists because of 30 December 2026. Working across both repos in
one session shipped three faults into production: a function whose name the
website was already calling with a different shape, a duplicated dashboard
panel, and a whole schema the website had been calling that nobody had ever
written. One pair of eyes on each side of a contract catches that; one pair
of eyes on both does not.

Before changing anything that calls an RPC, check the function actually
exists:

```bash
curl -s -X POST "$SUPABASE_URL/rest/v1/rpc/<name>" \
  -H "apikey: $ANON" -H "Authorization: Bearer $ANON" \
  -H 'Content-Type: application/json' -d '{}'
```

`401 permission denied` means it exists and is correctly locked to staff.
`404 Could not find the function` means it does not exist, or not with that
signature. Those two answers look similar and mean opposite things.

## Before you push

```bash
./scripts/preflight.sh
```

There is no CI on this repository and no framework to catch anything. That
script is the entire safety net, it takes about twenty seconds, and it runs
before every push without exception. It checks that every JavaScript file
parses, that the stylesheet version matches across all pages, that the share
card survives nine awkward shapes of name and title, that internal links
resolve, that every page answers and an unknown path 404s, that `/j/<code>`
accepts real codes and refuses near misses, and that nothing published
calls itself a draft.

A green run says "Ready to push." Anything else, stop.

## The stylesheet version, which is not optional

Every page carries `site.css?v=YYYY-MM-DD`, and `api/share.mjs` and
`api/join.mjs` carry the same string in a `CSS_V` constant because they
render their own HTML. **Change `site.css` and every one of them moves together.**

```bash
find . -name '*.html' -not -path './node_modules/*' \
  -exec sed -i '' 's|site\.css?v=OLD|site.css?v=NEW|g' {} +
sed -i '' "s|CSS_V = 'OLD'|CSS_V = 'NEW'|g" api/*.mjs
python3 scripts/check-css-version.py
```

Miss one and that page serves cached CSS against new markup for as long as
the cache lives. The check is in preflight, so it will catch you, but it is
quicker to do it as you go. The admin page's own modules carry the same
version on their `<script src>` tags for the same reason.

## Styling

Every colour is a token in `:root` in `assets/site.css`. Never a hex, never
an `rgb()`, in markup or in a script that writes markup. The palette is
`--ground --surface --edge --ink --lime --aqua --text --muted --dim
--danger`, and the only raw colours in the stylesheet are low-alpha whites
for hover states.

Three things that have each cost an afternoon:

**`background:` is a shorthand and it resets `background-image`.** A rule
setting `background: var(--surface)` later in the cascade silently wipes an
earlier `background-image`, which is how the dropdown chevron disappeared
while every selector involved still looked correct. Use `background-color:`
whenever an image might be in play.

**`color-scheme: dark` on `:root` is load bearing.** It is what makes the
browser draw scrollbars, focus rings, autofill and date pickers dark. It is
not decoration and it is not redundant with the palette.

**It does not fix the list a `<select>` opens on macOS.** That list is drawn
by AppKit, follows the system appearance and ignores the page entirely, so a
light-mode Mac opens a grey sheet over a black panel however much CSS is
pointed at it. `assets/admin/select.js` draws its own list and keeps the
real `<select>` underneath holding the value. It is progressive enhancement:
if the script fails to load the native control is still there and still
works, which is the only reason it is safe to hide something somebody needs.

## The admin page

`admin/index.html` is a shell. `assets/admin/core.js` holds the Supabase
client, the tab registry and the shared helpers; then one file per tab
(`stats.js`, `reports.js`, `growth.js`); then `boot.js`, which is the one
that runs. `select.js` enhances every `<select>` on the page, including the
ones `reports.js` renders later, via a MutationObserver.

Adding a tab is a file, a button and a panel. Nothing in `core.js` learns
its name.

A panel whose data is missing says so in a sentence. It does not spin, and
it does not draw an empty chart: a funnel with nothing in it still renders
its minimum bar width and reads as a shape that means something when it
means nothing.

## Serverless functions

`api/*.mjs`, one default-exported handler each, wired up by `rewrites` in
`vercel.json`. They use `res.status().send()` rather than `statusCode` and
`end()`, because that is the contract `dev-server.mjs` shims, and the local
server is the only way to test them before they are live.

The Supabase **anon** key is public and appears in this repository on
purpose. The **service role** key must never appear here, in any file, in
any form.

## Writing

**No em dashes and no en dashes, anywhere.** Not in copy, not in comments,
not in commit messages. A full stop, a colon, a comma or brackets.

```bash
grep -rn '[—–]' --include='*.html' --include='*.css' --include='*.js' \
  --include='*.mjs' --include='*.md' . --exclude-dir=node_modules
```

Page copy is in the product's voice: plain, specific, no marketing adverbs.
Commit messages say what changed and why, and name the thing that went
wrong if something did.

Every commit carries an agent trailer, next to `Co-Authored-By`:

```
Agent: website
Co-Authored-By: Claude Opus 5 <noreply@anthropic.com>
```

The app agent uses `Agent: mobile-app`, GTM uses `Agent: gtm`. Every commit
in both repositories is authored "David Pears" with an identical
`Co-Authored-By` line, and two of the three agents share one working tree
and one index, so nothing in git tells them apart. An evening went on
working out who wrote one commit, and it was never settled from the history.
With the trailer it is one `git log --grep`. It fixes nothing retroactively;
it only stops making more of the problem.

## Deep link files

`.well-known/apple-app-site-association` and `.well-known/assetlinks.json`
are **deliberately absent** from this repository. They are written by
`scripts/write-deep-link-files.py` once the real values exist. A file
containing `<TEAMID>` is worse than a 404: it looks like it works and fails
silently forever. Never commit one with a placeholder in it.

The Android value is the **App signing key** certificate from Play Console,
not the upload key. With Play App Signing on, Google re-signs the build with
its own key, so the upload key EAS holds is not what reaches the phone. Use
the wrong one and verification simply never happens, with no error reported
anywhere.

**`/age-check-done` is not ours to build, and must not be.** The path turns
up in the app's own spec and returns 404 here, which looks like a gap and is
not one. go.cam now returns somebody to `rost://age-check-done`, a custom
scheme the app handles itself. An https link back would put the App Links
dependency straight back: Android can only hand an https redirect to the app
once `assetlinks.json` is verified, and that file is blocked on cost. The
custom scheme sidesteps it. Repointing it at a page that does exist, such as
`/connect`, would work as a web page and would hand the user back to the
browser, which is the thing that change removed.

It was a real 404 once. Somebody finished a check and landed on it. The app
agent fixed it from their side on 30 December 2026.

## Local

```bash
node dev-server.mjs     # http://localhost:8123
```

Port 8123 rather than 8000, because 8000 on this machine belongs to a
different project. The dev server runs the `api/` functions too, so
`/r/<id>`, `/j/<code>` and `/l/<token>` work locally.

Deploying is `git push origin main`. Vercel builds from `main`, and it takes
a minute or two: check the live stylesheet version before reporting that
something is live.

```bash
curl -s https://rost.fyi/admin/ | grep -o 'site.css?v=[0-9a-z-]*' | head -1
```
