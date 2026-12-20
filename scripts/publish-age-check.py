#!/usr/bin/env python3
"""Publish the go.cam age check copy into /privacy, all three sections at once.

Run this ONLY after go.cam confirms the account, and BEFORE the key goes into
Edge Function secrets. See docs/age-check-copy-ready.md.

It refuses rather than guesses: if any of the three anchors has moved since
this was written, nothing is changed and it says which one. A privacy policy
half-updated by a script is worse than one updated by hand.
"""
import sys, pathlib

PAGE = pathlib.Path(__file__).resolve().parent.parent / 'privacy' / 'index.html'

EDITS = [
    ("§2, the age check", """        <p>A stronger check is built but not switched on. It reads the age band your app store already holds, from Google Play or from Apple, and those return a band and how it was established rather than the underlying evidence. Even once it ships, RÖST sees a band, never a face. <strong>Until it ships, Connect is closed to everybody</strong>, because it requires a passed check that nobody can currently obtain. That is the correct way for a child-safety gate to fail.</p>""",
     """        <p><strong>Connect is closed until you pass an age check.</strong> The check is run by <strong>go.cam</strong>, operated by GSI Development SAS, which is certified under the UK Age Check Certification Scheme for face age estimation.</p>
        <p><strong>The estimate happens on your phone and the photograph never leaves it.</strong> We never receive it, and neither does go.cam. What go.cam receives is the result of the check, and what we receive from them is whether you passed and how the answer was reached.</p>
        <p>We keep the fact of the check: the method, how strong the evidence was, the result, an opaque reference and the dates. We do not keep the image, because we never had it.</p>"""),


    ("§2, the sentence that becomes false", """        <p><strong>No selfies. No identity documents. No third-party age-estimation service.</strong> RÖST never receives, transmits or stores a photograph of a face for age purposes, an identity document or a card number. There is nowhere in the system to put one.</p>""",
     """        <p><strong>No selfies and no identity documents reach us.</strong> RÖST never receives, transmits or stores a photograph of a face, an identity document or a card number. There is nowhere in the system to put one. The age check in the next paragraph runs on your own phone and the image never leaves it, so this stays true with a third party involved.</p>"""),
    ("§9, the provider list", """            <li><strong>Cloudflare</strong> forwards mail sent to our contact and safety addresses.</li>""",
     """            <li><strong>go.cam</strong>, operated by GSI Development SAS, runs the age check described in Section 2. Based in <strong>France</strong>. It receives the result of a check, never the photograph, which does not leave your phone.</li>
            <li><strong>Cloudflare</strong> forwards mail sent to our contact and safety addresses.</li>"""),

    ("§11, where data goes", """Crash reports go to <strong>Germany</strong>. The only thing that leaves""",
     """Crash reports go to <strong>Germany</strong>. The age check result is handled in <strong>France</strong>. The only thing that leaves"""),
]

# The sentence that becomes false. Refuse if it is still somewhere else.
STALE = "No third-party age-estimation service"


def main():
    s = PAGE.read_text()
    missing = [name for name, old, _ in EDITS if old not in s]
    if missing:
        print("REFUSED. These anchors have moved since the copy was written:")
        for m in missing:
            print("  -", m)
        print("\nEdit by hand from docs/age-check-copy-ready.md, then delete this script.")
        return 1

    for _, old, new in EDITS:
        s = s.replace(old, new, 1)
    PAGE.write_text(s)

    print("Published all four edits.")
    if STALE in s:
        print("\nSTILL TO DO BY HAND: the page says %r in another place." % STALE)
        print("That sentence is now false. Find it and fix it before deploying.")
        return 1
    print("The 'no third-party age-estimation service' claim is gone, as it must be.")
    print("\nNext, in this order:")
    print("  1. commit and push, and wait for it to be live")
    print("  2. tell the app side to set the key and deploy the functions")
    return 0


if __name__ == '__main__':
    sys.exit(main())
