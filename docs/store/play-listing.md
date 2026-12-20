# Google Play store listing

Everything the console asks for, written out so it can be pasted rather
than invented at the keyboard at eleven at night.

Play will not publish to a closed track without the app icon, the feature
graphic, at least two phone screenshots, both descriptions and a privacy
policy URL. This is on the critical path, not after it.

---

## App name

Play allows 30 characters.

**Use this:**

```
RÖST: Voice-First Social
```

24 characters. Carries the brand and the two words somebody actually types
into the store, "voice" and "social".

**The on-brand alternative**, if you would rather lead with the positioning:

```
RÖST: Vocal Media
```

17 characters, truer to "vocal media, not social media", and invisible to
anybody searching. My recommendation is the first: win the search, make the
argument in the description. The store is not the place to be clever about a
category name.

---

## Short description

Play allows 80 characters. This is what shows under the name in search.

```
Less scrolling. More listening. Meet people by voice, not by photograph.
```

71 characters.

**Alternative:**

```
Hear something unexpected. Meet someone new. Make yourself heard.
```

64 characters.

---

## Full description

Play allows 4000 characters. This is about 1750, which is the right side of
long: the first two lines are all most people read, and the rest is for the
ones who scroll and for the store's own indexing.

```
People are more than pictures.

RÖST is a social app made of voices. No feeds of faces, no photo grids, no
endless scroll. You hear somebody talk, and you decide what you think of
them the way you would anywhere else in life.

LISTEN
Discover is a feed of short voice notes from real people. Stories, opinions,
jokes, confessions, half-formed thoughts at midnight. Nothing is ranked by
an algorithm and nothing is chosen for you by a model that has been watching
what you listen to. It is newest first. That is the whole system.

MEET
Connect is dating without photographs at the start. You hear how somebody
answers a question before you ever see their face, and photos stay private
until you have both exchanged real voice messages and both agreed to show
them. It is for adults, it is age-checked, and it is the half of RÖST that
exists because a dating app built on faces was never going to tell you who
somebody is.

BE HEARD
Create is for people whose voice is their work. Narrators, podcasters,
character actors, voiceover artists. Record what you offer, take requests,
and keep what you earn.

WHAT WE DO NOT DO
No algorithmic feed. No engagement ranking. No advertising. No tracking.
We do not sell your information to anybody, and there is no advertising
network in the app to sell it through.

Your dating profile is never linked to your public one. Private voice
messages stay private, including from us: our own moderators have no access
to your messages or your photographs, which is a property of how the system
is built rather than a promise about how we behave.

You can download everything that is yours as a file, and delete your account
from inside the app, both in about three taps.

RÖST is 18 and over, and age is checked rather than asked.

Less scrolling. More listening.
```

---

## Graphics

| Asset | Spec | Status |
| --- | --- | --- |
| App icon | 512 x 512 PNG, 32-bit | `docs/store/play-icon-512.png` |
| Feature graphic | 1024 x 500 PNG | `docs/store/play-feature-graphic.png` |
| Phone screenshots | 2 to 8, 16:9 or 9:16, min 320px | **App session, from a running build** |
| Tablet screenshots | optional | skip |
| Promo video | optional | skip |

### What the screenshots should show, in this order

Not a tour of the app. Four frames that answer "what is this" before anybody
reads a word.

1. **Discover**, mid-playback, with the waveform moving. The product in one
   image.
2. **A Connect profile** with the photo concealed. The single most
   distinctive thing about the product and the one nobody will believe until
   they see it.
3. **Recording**, with the live ribbon. Shows it is about talking, not typing.
4. **Create**, a voice profile with offers. Shows there is a third product.

Keep the device frame off, or on consistently. Do not add marketing captions
over them unless all four have one.

---

## App content declarations

| Question | Answer |
| --- | --- |
| Privacy policy | `https://rost.fyi/privacy` |
| Ads | No ads |
| App access | **Not all functionality is available without restrictions.** Provide a test account. Sign-up is email and password with no confirmation step, so the reviewer can also create their own. |
| Content rating | 18+. Dating, user-generated content, in-app social features. |
| Target audience | 18 and over only |
| Data safety | Answers in the app repo's `privacy-answers.md`. Deletion URL `https://rost.fyi/delete` |
| News app | No |
| Government app | No |
| Financial features | None. Nothing charges anybody and every price is held at zero. |
| Health | No |

**Restrict Minor Access** must be switched on. Play requires it for dating
apps specifically.

---

## One thing to settle before the Data safety form

The built manifest declares **ACCESS_FINE_LOCATION** as well as coarse,
pulled in by `expo-location` rather than asked for. The product is coarse by
design: the position is rounded on the phone, rounded again on the server,
stored to two decimal places, and no function anywhere returns a distance as
a number.

Declaring fine location would make the Data safety form say "precise
location" while `rost.fyi/privacy` says we keep you to about a kilometre.
A reviewer reads both.

The fix is one line in `app.json`:

```json
"android": {
  "blockedPermissions": ["android.permission.ACCESS_FINE_LOCATION"]
}
```

It needs a build and a device test to prove nothing breaks, which is why it
is a decision rather than a correction.
