# Launch

Written 20 December 2026, from the files and from measurements rather
than from memory. `TODO.md` is the long list of everything outstanding.
This is only what stands between today and a Play submission, in the
order it has to happen.

---

## The two things only you can do, and nothing starts without them

### 1. Pay the £25

`play.google.com/console/signup`, signed in as **contact@rost.fyi**.
Personal, not organisation. Developer name **RÖST**. Non-trader.
Passport or driving licence to hand.

You reached "Link a payments profile" on 14 December and stopped. ID
verification takes days, and the clock below cannot start until it
clears.

### 2. Collect twelve Gmail addresses

A personal developer account created after 13 November 2023 cannot
release publicly until **twelve testers have been opted in continuously
for fourteen days**. Nothing else on any list takes a fortnight.

Twelve people with Google accounts, willing to install and leave it
installed. If one drops out on day ten, that slot restarts.

**This costs nothing and is blocked on nothing. It is the single most
useful thing you can do before the account exists.**

---

## The shape of the fortnight

| | |
| --- | --- |
| Day 0 | Pay. Collect testers. The listing is written and waiting. |
| Day 2 to 5 | Verification clears. Forms, upload, invite the twelve. |
| **Day 5 to 19** | **The clock. Nothing makes this faster.** |
| Day 19 | Apply for production. Google reviews. |

About four weeks, most of it waiting, which is why starting the clock
is the only thing that matters.

---

## Waiting on somebody else

- **go.cam** approval, signed up 20 December, they said 24 hours.
  Connect ships open, so this is a gate rather than a nice-to-have. No
  SLA and no way to chase it, which is worth knowing before it is a
  Thursday and nobody has replied.
- **Google's ID verification**, once you pay.

Two external dependencies in series, neither in our hands. That is the
shape of the risk and there is nothing clever to do about it except
start both as early as possible.

---

## Ready and waiting, needs nothing from anybody

- **Store listing.** `docs/store/play-listing.md`. App name, both
  descriptions, every content declaration with its answer. The icon and
  the feature graphic are drawn, to spec, in `docs/store/`.
- **The go.cam policy copy.** Written, deliberately unpublished.
  `docs/age-check-copy-ready.md`, applied by
  `scripts/publish-age-check.py`, which refuses rather than guesses if
  the page has moved. **Publish it before the key goes into secrets,
  not after.**
- **Privacy, terms, child safety.** Published, no placeholder text, no
  draft banner, indexed. Seven questions remain for a solicitor and
  they are in `docs/privacy-publication-checklist.md`. None of them
  blocks a submission.

---

## Deep links: no rost.fyi link has ever opened the app

Worth reading properly rather than as a checklist item, because it is
not what it looks like from the outside.

You shared a voice note today and the web page opened. That reads like
the fallback working. It is currently the **only** thing that can
happen, and it will stay that way until two files exist on this server.

The app has declared the links correctly for weeks: Android
`autoVerify` on `rost.fyi/r/*` and `/j/*`, iOS `associatedDomains` for
both hosts. **A declaration by the app is a request. The file on the
server is the permission.** Both files are 404 today, so Android asks
to verify a domain that does not answer, verification fails, and the
link goes to the browser.

So we are in the worse half rather than neither half: the app is
already asking, and nothing is answering.

### The two values only you can fetch

| Value | Where |
| --- | --- |
| **App signing SHA-256** | Play Console, Setup, App integrity, **App signing key** |
| **Apple Team ID** | developer.apple.com, Membership. Ten characters. |

**The one that catches everybody.** Play App Signing is on by default
for every new app, which means Google re-signs your build with its own
certificate. The upload key EAS holds is *not* what reaches the phone.
Use the upload key and Android simply never verifies, with no error
reported anywhere, and you will spend an afternoon wondering why.

### Then it is one command

```
python3 scripts/write-deep-link-files.py --sha256 <FINGERPRINT> --team-id <TEAMID>
git add .well-known && git commit && git push
```

It refuses a malformed value rather than writing a file. The files are
deliberately **not** in the repository with placeholders in them: a
file containing `<TEAMID>` is worse than a 404, because it looks like
it works and fails silently forever.

Afterwards, check the Apple one comes back as `application/json` with
**no redirect**. Apple follows none, and a redirect kills it silently.

### What is already done

- **`rost.fyi/r/<id>`**, the shared voice note page. Live.
- **`rost.fyi/j/<CODE>`**, where a room invite lands. Live. It shows
  the code large and selectable and tells somebody what to do with it,
  because the app shares invites as words and that fallback has to
  survive. It does not look the code up: a join code is a capability,
  and resolving it here would confirm whether any eight character
  string is a live room.
- The app side, on branch `room-invite-links`, waiting on the files.

The app's invite message still reads as instructions rather than
carrying a link, on purpose. It gains the link the day these files go
live, not before, because an invite carrying a 404 is worse than one
carrying instructions.

---

## Also mine, blocked on you

- Store links in the footer, once there is a listing.

---

## Two decisions I have not taken for you

**ACCESS_FINE_LOCATION.** The built manifest declares it, pulled in by
`expo-location` rather than asked for, while the product is coarse by
design: rounded on the phone, rounded again on the server, two decimal
places, and no function anywhere returns a distance as a number.

Declared, the Data safety form has to say **precise location** while
`rost.fyi/privacy` says about a kilometre. A reviewer reads both. One
line of `app.json` blocks it and a device test proves nothing breaks.

**The App Store.** £99 a year, and iOS cannot ship Connect at all until
App Attest exists. Android first is not a preference. I would hold the
£99 until the closed test is actually running.

---

## Before you push anything

```
./scripts/preflight.sh
```

Twenty seconds. Every file parses, one stylesheet version across all
thirteen pages, the share card survives nine shapes people can type,
145 internal links resolve, every page answers and an unknown path
404s, room invites accept real codes and refuse four near misses, and
nothing published calls itself a draft.

There is no CI here and no framework to catch anything. This is the
safety net.

---

## What changed today, so it does not get re-litigated

Privacy policy rewritten from the code and dated 20 December, with the
app's `policies.ts` moved in step. Draft banners off all three
documents. Policy pages indexed and in the sitemap. The admin dashboard
rebuilt around the shape of each number rather than six identical bar
charts. A share funnel that counts opens without counting people. A
share card drawn per voice note. A 404 page. The backdrop video no
longer costs a phone 1.5MB. Em dashes gone from the repository. The
card around the share page gone, so the orb sits on black. A page for
room invites. And `preflight.sh`, which is the only thing standing in
for CI.
