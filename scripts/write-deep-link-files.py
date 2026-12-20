#!/usr/bin/env python3
"""Write the two files that let a rost.fyi link open the app.

    python3 scripts/write-deep-link-files.py --sha256 AB:CD:... --team-id ABCDE12345

Either flag alone is fine; it writes what it is given. These files are
deliberately NOT in the repository with placeholders in them, because a
file containing <TEAMID> is worse than a 404: it looks like it works and
fails silently forever.

WHERE THE VALUES COME FROM, and the one that catches everybody:

  --sha256   Play Console, Setup, App integrity, **App signing key**
             certificate. NOT the upload key. With Play App Signing on,
             which is the default for every new app, Google re-signs the
             build with its own key, so the upload key EAS holds is not
             what reaches the phone. Use it and Android simply never
             verifies, with no error reported anywhere.

  --team-id  developer.apple.com, Membership. Ten characters.

The bundle id and package name are both com.rost.app.
"""
import argparse, json, pathlib, sys, re

ROOT = pathlib.Path(__file__).resolve().parent.parent
WELL_KNOWN = ROOT / '.well-known'
APP_ID = 'com.rost.app'
PATHS = ['/r/*', '/j/*']

ap = argparse.ArgumentParser()
ap.add_argument('--sha256', help='Play app signing certificate SHA-256')
ap.add_argument('--team-id', help='Apple Developer Team ID')
args = ap.parse_args()

if not args.sha256 and not args.team_id:
    ap.error('give --sha256, --team-id, or both')

WELL_KNOWN.mkdir(exist_ok=True)
wrote = []

if args.sha256:
    fp = args.sha256.strip().upper().replace(' ', '')
    if not re.fullmatch(r'(?:[0-9A-F]{2}:){31}[0-9A-F]{2}', fp):
        sys.exit('That does not look like a SHA-256 fingerprint. Expected 32 '
                 'hex pairs separated by colons, as Play Console shows it.')
    p = WELL_KNOWN / 'assetlinks.json'
    p.write_text(json.dumps([{
        'relation': ['delegate_permission/common.handle_all_urls'],
        'target': {'namespace': 'android_app', 'package_name': APP_ID,
                   'sha256_cert_fingerprints': [fp]},
    }], indent=2) + '\n')
    wrote.append(p)

if args.team_id:
    team = args.team_id.strip().upper()
    if not re.fullmatch(r'[0-9A-Z]{10}', team):
        sys.exit('An Apple Team ID is ten characters, letters and digits.')
    # No .json extension, on purpose. Apple fetches this exact path.
    p = WELL_KNOWN / 'apple-app-site-association'
    p.write_text(json.dumps({
        'applinks': {'details': [{
            'appIDs': [f'{team}.{APP_ID}'],
            'components': [
                {'/': '/r/*', 'comment': 'a shared voice note'},
                {'/': '/j/*', 'comment': 'a room invite'},
            ],
        }]},
    }, indent=2) + '\n')
    wrote.append(p)

for p in wrote:
    print('wrote', p.relative_to(ROOT))

print("""
Next:
  1. git add .well-known && commit && push
  2. check them live, and check the content type:
       curl -sI https://rost.fyi/.well-known/apple-app-site-association | grep -i content-type
       curl -s  https://rost.fyi/.well-known/assetlinks.json
     The Apple file must come back as application/json with no redirect.
     Apple follows none.
  3. tell the app side, so the invite message can carry a link
""")
