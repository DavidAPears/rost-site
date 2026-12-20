# What is left on rost.fyi

Written 28 October 2026, from the files rather than from memory. Every
count in here was taken by reading the pages.

The site is **eleven pages and all of them resolve**. Nothing here is
broken. What follows is what stands between it and being finished.

---

## Legal, what is left of it

### 1. Privacy and terms still want a read by somebody qualified

The entity gaps are gone. What remains is the part no amount of care
here substitutes for: **17 marks on `/privacy` and 8 on `/terms`**,
each one a question about the product rather than about the operator.

Two of the privacy ones are now sharper than they were. §5 no longer
gestures at special-category data in general: it says that Connect
holds a self-declared gender and who somebody wants to meet, that the
pair reveals sexual orientation, and that the condition relied on is
explicit consent given when Connect is switched on. That is a specific
claim for a solicitor to agree with or not, which is more use than a
general one.

They cluster:

- **Processing questions.** Article 9 conditions for anything
  special-category in Connect, what age assurance is actually deployed
  and what it retains, what the recommendation and matching inputs are,
  whether notification previews can leak Connect content to a lock
  screen.
- **Supplier questions.** Which providers really sit behind hosting,
  audio, notifications, monitoring and analytics, so the list names
  what is used rather than what might be.
- **Product questions.** Whether in-app deletion and export paths match
  what the policy claims, whether Connect separation holds in the app,
  what the moderation process actually is.

Most are answerable from the code in an afternoon. A few are a
solicitor's call. Both documents still carry **Draft, not yet approved
for publication**, which is the honest state.

**One of them is sharper than it looks.** The privacy policy asks
whether a UK representative, an EU representative or a data protection
officer is required. Two facts make that a specific question rather
than a generic one: RÖST is open to adults everywhere, so it processes
EU residents' data from the off, and the operator works part of the
time from a place he keeps in Stockholm. Establishment is in the UK and
the documents say so, which is the right answer. Whether a regular
working arrangement in an EU member state also counts as an
establishment there is the kind of thing to put in front of whoever
reviews this, rather than to decide from a code editor.

`/child-safety` is now clear: no holds, no todos. Its draft banner can
come off whenever you say so, and Play wants that document to exist.

## Blocked on a value only you can fetch

### 2. Deep links

Both files are 404 and both must ship with a matching app change, or
neither does anything:

```
/.well-known/assetlinks.json              needs the app signing key SHA-256
/.well-known/apple-app-site-association   needs the Apple Team ID
```

- The Android fingerprint is the **app signing key**, not the upload
  key. Play Console → Setup → App integrity. The upload key produces a
  file that looks right and verifies nothing.
- `apple-app-site-association` has **no `.json` extension** and must be
  served as `Content-Type: application/json` with no redirect.
- **The app side is done.** `app.json` declares
  `ios.associatedDomains: ["applinks:rost.fyi", "applinks:www.rost.fyi"]`
  and an Android intent filter with `autoVerify: true` for `https://rost.fyi/r/*`
  and the `www` host, package `com.rost.app`. Both hosts resolve and both
  serve the page, so nothing is waiting on them.

  That means the current state is the worse of the two halves: the app is
  asking Android to verify a domain that returns 404 for the file it checks,
  so verification fails and the link opens in a browser. It is the correct
  fallback and nothing is broken, but it is not neutral either. **These two
  files are now the only thing between a shared link and the app opening
  it.**

This is the largest growth lever in the product. Sharing a voice note
today shares a sentence and no link at all.

### 3. Store links, and the account they depend on

The footer and the home page have nowhere to send anybody. Once there
is a listing on either store, the links go in.

Decided since this list was written: the Play account will be
**personal, in David Pears' name, declared non-trader**. $25 once, no
company, and no address published because non-traders do not display
one. Two consequences worth planning around:

- **12 testers opted in continuously for 14 days** before any app
  reaches production, per app, because that applies to personal
  accounts created after 13 November 2023. It gates production only;
  closed testing works from day one.
- **The moment money moves through Create, the non-trader declaration
  has to change.** Same decision as item 4.

Apple is $99 a year against Google's $25 once, so Android first costs
nothing to delay iOS.

---

## Decisions, not work

### 4. "Get paid" against what the terms say

`/create` and `/about` now say creators get paid. `/terms` §Create
currently says the opposite:

> RÖST does not guarantee that any creator will be discovered, hired or
> paid. Unless and until an integrated paid marketplace launches, RÖST
> does not process creator payments or act as an employer or agent.

Both can be true at once (RÖST taking no fee is not the same as
creators not being paid) but the terms line carries a `VERIFY` hold
and whoever reviews it needs to know which story the marketing pages
tell. Worth settling the two together rather than separately.

### 5. The six tags on `/create` are designed but not built

Was: the page advertises Commercial, Narration, Characters, Podcasts,
UGC and Explainer, and the app has no such list.

Now: `docs/voice-discovery.md` in the mobile repo designs fifteen work
categories and **all six of ours are in it verbatim**, alongside a
separate vocabulary for what a voice sounds like. The website is ahead
of the app rather than contradicting it.

Still open because it is a document rather than code. When the schema
lands, the page should use the real slugs.

### 6. `/admin` is linked from the footer of every public page

That was deliberate, and the page is behind two gates. Worth one more
look before launch: it tells anybody reading the footer that there is a
desk and where it is. Removing the link costs nothing: you would still
reach it by typing the path.

### 7. ASMR, and whether R&Ouml;ST wants that audience

A real and large audio search term, and the app has a `Calm` topic it
would sit under. It is also a community with its own expectations and
its own moderation problems. Worth a deliberate yes or no rather than
drifting into it, because the answer changes the topic list, the
moderation load and who the app attracts.

---

## Carried over from the app side

### 8. ~~Public playback at `/r/<code>`~~ - done

Shipped and verified against production. The storage policy bug is
fixed app-side: a policy's `USING` clause runs as the calling role, so
the old one joined three tables `anon` has no policy on and could never
match. The check now lives in a `security definer` function.

### 9. The age check, written and waiting

**Do not publish any of this as live.** The app has built it, the
provider account is still under review, and the policy must not claim
a control that is not switched on.

**go.cam**, operated by **GSI Development SAS**. Certified under the UK
Age Check Certification Scheme: IEEE 2089.1-2024 Annex A, face age
estimation, Basic Level of Confidence, issued 19 October 2026, expires
19 October 2028, active. The register entry is under the company name
rather than the brand, which matters when anybody goes looking.

Three things change the week it ships, and they should be drafted
before rather than after:

- **§2 currently says "No selfies. No identity documents. No
  third-party age-estimation service."** The first two stay true: the
  model runs on the person's own device and no image is uploaded. The
  third becomes false. go.cam is a third party and a processor, because
  it receives the result even though it never receives the picture.
- **§9 and §11 gain a processor in France.** That is a transfer out of
  the UK into the EEA, the same shape as the Supabase hosting in
  Ireland, and §11's CONFIRM hold should be answered at the same time.
- **The DPIA moves from "likely required" to required.**

### 10. The privacy policy has been re-written and its date has not moved

§3, §5 and §6 changed materially on 20 December: Connect now collects a
self-declared gender, who somebody wants to meet, and a coarse
location, and §5 now says so specifically instead of gesturing at
special-category data in general.

The stamp still reads **18 November 2026**, and that is now wrong in
the one direction this project has said it cares about. Moving it is
not a website-only decision: `src/lib/policies.ts` in the app records
the version against every sign-up, so a new date means the app's
constant moves with it and existing acceptances point at a superseded
version.

Worth doing in one go with whoever reviews the document, rather than
twice.

### 11. The share funnel's legal basis

`/r/<id>` now counts four things (opened, played, heard out, wanted
the app) and `/admin` draws them against shares sent. The design is
as thin as it can be: no account, no cookie, no device or session id,
no IP, no user agent, nothing joinable, and migration 179 carries an
assertion that fails if a later migration adds a column to that table
which is not one of the four it already has.

The question for whoever reviews the privacy policy is whether counts
with no identifier are personal data at all. If they are not, nothing
further is needed and §10 says the right thing already. If they are,
this needs a lawful basis and probably a line in the cookie inventory.
It is written up in §10 either way, so the reviewer is not discovering
it.

Worth knowing it undercounts on purpose: the page reports from the
browser, so a WhatsApp link preview fetching the card is not an open.

### 12. The storage purge sweep has never run against a real queue

Deployed and scheduled weekly, Sunday 04:17 UTC. Deleting an account
from `/delete` leaves the audio in the bucket until it runs. Worth one
real deletion and then:

```sql
select count(*) from public.pending_storage_purges where purged_at is null;
```

### 13. Play Console Data safety form

It has to point at `https://rost.fyi/delete`. The page existing is not
the whole requirement.

### 14. A Gmail filter on the `To:` address

So mail to `safety@rost.fyi` labels itself rather than landing in the
same place as everything else.

---

## Done, so it does not get re-litigated

- Eleven pages, all resolving, all linked from one shared footer.
- `/discover`, `/connect` and `/create` built on one structure: the fold
  lands within 4px on all three and the claim cards peek over it by the
  same amount. **That is a thing to preserve.**
- The waitlist writes to the database. An anonymous caller can add an
  address and learn nothing, which was proven from inside the database
  rather than from the form saying thank you.
- The home page is reworked to the designer's brief: one app, three
  sections, said in the hero rather than assembled from card headings.
  The cards moved out of the fold into a section of their own and the
  button in the hero is what takes you to them. The player stayed real,
  the long read stayed, the waitlist form was not touched.
- The tagline is one line again. "Start with a voice." replaced "More
  talking.", so nothing now competes with "Less scrolling. More
  listening." in the title and the footer.
- Getting back into `/admin` is written down. Both gates locked
  everybody out once, and both recoveries are SQL that only works from
  the Supabase dashboard. They were in a conversation and a gitignored
  file, which is to say nowhere. They are in the README now.
- `/about` is finished. The founder story is written and it is the last
  hold on any page outside privacy and terms: Endemol, eight years
  engineering, and why those two halves produce this app. 1,007 words
  to 1,199.
- The operator is named. David Pears, an individual based in England,
  no company, no postal address published, contact@rost.fyi as the
  contact point, England and Wales as governing law. Eight gaps across
  three documents, closed in one pass.
- Policy dates are in step. Privacy, terms and CSAE moved to 18
  November 2026 when their words changed, and `src/lib/policies.ts`
  plus its test moved with them. Community guidelines did not change so
  it still says 27 October: **a date that moves when the words did not
  is noise in the one record that has to be trustworthy.**
- `contact@rost.fyi` and `safety@rost.fyi` both receive and send.
- `/delete` is reachable without signing in and says what is kept,
  including that reports survive the account, which is deliberate in the
  schema rather than an oversight.
- Share previews: one 1200×630 card at `/assets/share.jpg`, on all ten
  public pages with absolute `og:url`, width, height and alt. The home
  page had no `canonical` at all and now has one. `/admin` is left
  without share tags on purpose.
- `robots.txt` and `sitemap.xml`. The policy pages are crawlable on
  purpose: a page blocked in robots.txt cannot be read, so the
  `noindex` in its head is never seen, and it can still be indexed from
  a link somewhere else.
- Structured data: `Organization`, `WebSite` and `SoftwareApplication`
  on the home page, `WebPage` and `BreadcrumbList` on the three feature
  pages, `FAQPage` on `/about`. No invented ratings, which is the
  fastest route to a manual action.
- The long read at the bottom of all four: home 132 to 359, Discover
  231 to 559, Connect 183 to 498, Create 222 to 495, About 538 to
  1,007. Its styles live in `site.css` rather than in four pages,
  because four copies is how four pages stop being identical. **No fold
  moved**: 739, 740, 739, and the home page's cards still show 170px.
- Links have a base colour. The site had none, so every `<a>` without
  an explicit rule fell back to the browser's blue and purple. That is
  what made the three home cards hover in browser colours, and it would
  have done the same to the next link written anywhere without a rule.
