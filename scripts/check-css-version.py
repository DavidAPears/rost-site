#!/usr/bin/env python3
"""Every page must ask for the same stylesheet version.

site.css is one file serving thirteen pages, and each page cache-busts it
with ?v=<date>. Bumping that by find-and-replacing the previous value only
touches the pages that already had it, so a page that missed one bump
silently misses every bump after it: on 20 December twelve pages sat on
?v=...d through four stylesheet changes, and the fix for an Android tap
highlight would have reached nobody who had the page cached.

Run before pushing a stylesheet change.
"""
import pathlib, re, sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
found = {}

for path in ROOT.rglob('*'):
    if '.git' in path.parts or 'node_modules' in path.parts or not path.is_file():
        continue
    if path.suffix not in {'.html', '.mjs'}:
        continue
    text = path.read_text(errors='ignore')
    for v in re.findall(r'site\.css\?v=([0-9a-z-]+)', text):
        found.setdefault(v, []).append(str(path.relative_to(ROOT)))
    # the function templates it, so read the constant instead
    for v in re.findall(r"CSS_V\s*=\s*'([0-9a-z-]+)'", text):
        found.setdefault(v, []).append(str(path.relative_to(ROOT)))

if not found:
    print('No stylesheet references found at all. That is not right either.')
    sys.exit(1)

if len(found) == 1:
    v, pages = next(iter(found.items()))
    print('All %d pages on site.css?v=%s' % (len(pages), v))
    sys.exit(0)

print('Stylesheet versions have diverged:\n')
for v in sorted(found):
    print('  %s' % v)
    for p in sorted(set(found[v])):
        print('      %s' % p)
print('\nBring them all to the newest, or a cached page keeps the old CSS.')
sys.exit(1)
