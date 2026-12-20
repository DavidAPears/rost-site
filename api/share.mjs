/**
 * The shared voice note page, rendered per request.
 *
 * Everything else on rost.fyi is a static file. This is the one page that
 * cannot be, and the reason is the link preview rather than the audio: a
 * static page could fetch the note in the browser and play it perfectly
 * well, but WhatsApp, iMessage and Instagram do not run JavaScript. They
 * read the HTML they are handed. So a static page gives every voice note on
 * the platform the same preview, and the preview is most of the reason
 * anybody taps.
 *
 * No dependencies. The Supabase client would be a package.json, a lockfile
 * and an install step on a repository that has none of those, and all it
 * would do here is wrap two POSTs.
 */

const SUPABASE_URL = 'https://mdjzwodsczqtqvpeoymd.supabase.co';

/* The publishable key, which is already in assets/supabase.js and served to
   every visitor. It is constrained by row level security and is meant to be
   public; this is not a second copy of a secret. */
const ANON_KEY = process.env.SUPABASE_ANON_KEY || 'sb_publishable_m4XTSUoc-1UZgcKUs-QxKg_f4Iw5lFv';

const AUDIO_BUCKET = 'profile-audio';
const AVATAR_BUCKET = 'avatars';
const SIGN_SECONDS = 3600;

/* Titles and display names are written by people. Everything that reaches
   the page goes through here, including the values inside meta content
   attributes, or the first person to call themselves `"><script>` owns the
   page. */
function esc(s) {
  return String(s == null ? '' : s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function sb(path, body) {
  const r = await fetch(SUPABASE_URL + path, {
    method: 'POST',
    headers: {
      apikey: ANON_KEY,
      Authorization: 'Bearer ' + ANON_KEY,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
  });
  if (!r.ok) return null;
  return r.json();
}

function mmss(ms) {
  /* Floor, not round, because the app's formatDuration floors and the
     client-side clock below floors. Three formatters disagreeing by a
     second is how a page renders 0:06 and then repaints itself 0:05. */
  const t = Math.max(0, Math.floor((ms || 0) / 1000));
  return Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0');
}

/* The ribbon is drawn by assets/ribbon.js, the same one on the home page,
   so nothing is rendered here. What the page does need from the server is
   the envelope itself. See the script at the foot of playerPage. */

/* src/lib/time-ago.ts in the app, ported rather than reinvented, so a note
   that reads "9w ago" on a phone reads "9w ago" when somebody shares it.
   Deliberately coarse: eleven minutes and fourteen minutes are the same
   thing to a reader. Anything in the future reads as "just now", because a
   clock skewed by a few seconds is likelier than a post from tomorrow. */
const MINUTE = 60000, HOUR = 60 * MINUTE, DAY = 24 * HOUR;
const WEEK = 7 * DAY, YEAR = 365 * DAY;

function timeAgo(iso) {
  const then = Date.parse(iso);
  if (Number.isNaN(then)) return '';
  const elapsed = Date.now() - then;
  if (elapsed < MINUTE) return 'just now';
  if (elapsed < HOUR) return Math.floor(elapsed / MINUTE) + 'm ago';
  if (elapsed < DAY) return Math.floor(elapsed / HOUR) + 'h ago';
  if (elapsed < WEEK) return Math.floor(elapsed / DAY) + 'd ago';
  if (elapsed < YEAR) return Math.floor(elapsed / WEEK) + 'w ago';
  return Math.floor(elapsed / YEAR) + 'y ago';
}

const CSS_V = '2026-12-20i';

function shell(head, body, status) {
  return `<!doctype html>
<html lang="en-GB">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
${head}
    <link rel="icon" href="/assets/icon.png" />
    <link rel="apple-touch-icon" href="/assets/icon.png" />
    <meta name="theme-color" content="#040B0A" />
    <link rel="preconnect" href="https://fonts.googleapis.com" />
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
    <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Space+Grotesk:wght@500;700&display=swap" rel="stylesheet" />
    <link rel="stylesheet" href="/assets/site.css?v=${CSS_V}" />
    <style>
      .listen{min-height:100svh;display:flex;flex-direction:column;
              align-items:center;justify-content:center;
              padding:clamp(28px,5vw,64px) var(--pad);text-align:center;
              gap:clamp(36px,5.5vw,60px)}
      .listen .mark img{width:clamp(104px,10vw,142px);height:auto;display:block}
      /* No card. The box was a surface holding a sphere, and on a page
         whose only subject is that sphere it was one frame too many: a
         rounded rectangle a shade off the background, drawing a line
         around the thing instead of letting it sit on the black.

         It keeps the width, because a measure is not a box. The ribbon
         spans this, so the column is also how far the strands reach. */
      .note{width:min(100%,560px)}
      /* The app's portrait and the app's type, laid across rather than
         down. Stacked, the header cost about 150px of card before the orb
         got any, and on a share page the orb is the thing somebody came
         for. The portrait keeps its 72px; the name and the age go beside
         it, which is two lines of text in the height the portrait was
         already taking. */
      .who{display:flex;flex-direction:row;align-items:center;justify-content:center;
           gap:16px;margin:0 0 clamp(4px,0.8vw,8px);text-align:left}
      .who img,.who .initial{width:72px;height:72px;border-radius:16px;display:block;
                             flex:none;object-fit:cover}
      .who .initial{display:flex;align-items:center;justify-content:center;
                    background:rgba(230,255,77,0.12);color:var(--lime);
                    font-family:"Space Grotesk",Inter,sans-serif;font-weight:700;
                    font-size:1.75rem}
      .who .said{display:flex;flex-direction:column;gap:2px;min-width:0}
      .who b{font-family:"Space Grotesk",Inter,sans-serif;font-weight:700;
             font-size:clamp(1.5rem,3.6vw,1.95rem);line-height:1.15;
             letter-spacing:-0.02em;color:var(--text)}
      .who time{font-size:0.875rem;color:var(--muted)}
      .note h1{font-size:clamp(1.25rem,2.2vw,1.65rem);line-height:1.2;
               letter-spacing:-0.02em;margin:0 0 clamp(16px,2vw,24px);color:var(--text)}
      /* The gaps are sized for the orb at full voice, not at rest. It
         reaches 135% of its button, which is 0.175 of the button's width
         past each edge, about 24px on a phone and 37px on a desktop,
         and without the room it sits on the name above and buries the
         left third of the ribbon below. */
      .deck{position:relative;display:flex;justify-content:center;
            margin:clamp(34px,5vw,54px) 0 clamp(18px,2.8vw,28px)}
      /* The orb is the button. Press it to listen, and it answers while it
         plays, which is the whole idea: a thing you talk to rather than a
         control you operate. */
      .orb{position:relative;width:clamp(150px,36vw,248px);aspect-ratio:1;
           border:0;background:none;padding:0;cursor:pointer;border-radius:50%;
           display:flex;align-items:center;justify-content:center;
           transition:transform 180ms cubic-bezier(.16,1,.3,1)}
      .orb:active{transform:scale(0.96)}
      /* The canvas overflows its button by a fifth on every side. The orb
         rests at the same size it always did and now has somewhere to swell
         to when somebody is talking; without the room it would simply clip
         itself against the edge of its own canvas. */
      .orb canvas{position:absolute;inset:-20%;width:140%;height:140%;display:block}
      /* Until the shader has a context, the button is still a button. */
      .orb:not([data-orb="on"])::before{content:"";position:absolute;inset:14%;
        border-radius:50%;background:radial-gradient(circle at 34% 30%,
          var(--lime), #2F6F66 58%, #07100E)}
      /* White rather than ink: the surface moves, so a dark glyph is legible
         on one frame and gone on the next. */
      /* 42px of box for a mark that fills 62.5% of its 512 canvas, which is the ink
         the old triangle laid down at 26px, in the app's rounded outline. */
      .orb svg{position:relative;z-index:3;width:42px;height:42px;fill:#fff;
               margin-left:4px;filter:drop-shadow(0 2px 6px rgba(4,11,10,0.75))}
      .orb[data-playing="true"] svg{opacity:0;margin-left:0}
      /* The ribbon crosses the orb rather than sitting under it. It clears
         to transparent every frame, so the sphere shows through the gaps
         between the motes and the strands read as light passing in front
         of it. The canvas is wider than the orb on purpose: the taper at
         each end has to happen over the card, not over the sphere. */
      /* In front of the sphere, behind the glyph. The orb deliberately has
         no z-index of its own: giving it one makes a stacking context, and
         the glyph inside it can then never climb above the ribbon no matter
         what number it carries. */
      .tape{position:absolute;left:0;right:0;top:50%;transform:translateY(-50%);
            z-index:2;pointer-events:none}
      /* Taller than the orb at every width, so the strands have somewhere
         to go above and below it rather than being clipped into a band the
         width of the sphere. The orb is clamp(150px,36vw,248px); this is
         that plus room. */
      .tape canvas{display:block;width:100%;height:clamp(186px,45vw,310px)}
      /* A countdown, not a scrubber. Every recording is thirty seconds or
         less, so the useful number is how much is left, and at this size it
         is readable from across a room. */
      .countdown{display:block;text-align:center;
                 font-family:"Space Grotesk",Inter,sans-serif;font-weight:700;
                 font-size:clamp(2.4rem,8vw,3.4rem);line-height:1;color:var(--lime);
                 font-variant-numeric:tabular-nums;letter-spacing:-0.02em;
                 margin:clamp(14px,2vw,22px) 0 0}
      .after{display:flex;flex-direction:column;align-items:center;gap:12px}
      .after p{margin:0;color:var(--muted);font-size:0.9375rem}
      .gone h1{font-size:clamp(1.4rem,2.6vw,1.9rem);margin:0 0 12px}
      .gone p{margin:0 0 clamp(20px,3vw,28px);color:var(--muted)}
    </style>
  </head>
  <body>
${body}
  </body>
</html>`;
}

function playerPage(post, audioUrl, avatarUrl, canonical) {
  const title = (post.title || '').trim();
  const name = post.author_name || 'Someone';
  /* The handle is deliberately not shown. The app's note screen does not
     show one either, and a name plus a face is enough for a stranger who
     followed a link. It stays in the RPC for whoever wants it next. */
  /* The untitled case has to read as a sentence. Plenty of notes have no
     title and "undefined by Maya" in somebody's WhatsApp is worse than
     saying nothing clever at all. */
  const ogTitle = title ? `“${title}” by ${name}` : `A voice note by ${name}`;
  const when = post.published_at
    ? new Date(post.published_at).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })
    : '';

  const head = `    <title>${esc(ogTitle)} | R&Ouml;ST</title>
    <meta name="description" content="${esc(ogTitle)}. Listen on R&Ouml;ST." />
    <link rel="canonical" href="${esc(canonical)}" />
    <!-- Voice notes are somebody's own words and can be taken down by their
         author or a moderator at any moment. A search engine holding a copy
         of one after that is a problem nobody wants to answer for, so these
         pages are shared, not indexed. The link preview below does not
         depend on indexing. -->
    <meta name="robots" content="noindex, follow" />
    <meta property="og:type" content="music.song" />
    <meta property="og:site_name" content="R&Ouml;ST" />
    <meta property="og:url" content="${esc(canonical)}" />
    <meta property="og:title" content="${esc(ogTitle)}" />
    <meta property="og:description" content="A voice note on R&Ouml;ST. Less scrolling. More listening." />
    <!-- Drawn per post: this person's photograph, their name and the shape
         of this recording. Every shared note used to carry the same landing
         page screenshot, which told a chat thread nothing about whose voice
         it was. See api/og.mjs. -->
    <meta property="og:image" content="https://rost.fyi/api/og?id=${esc(post.post_id)}" />
    <meta property="og:image:type" content="image/png" />
    <meta property="og:image:width" content="1200" />
    <meta property="og:image:height" content="630" />
    <meta property="og:image:alt" content="${esc(ogTitle)}" />
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:image" content="https://rost.fyi/api/og?id=${esc(post.post_id)}" />
    <!-- og:audio is deliberately absent. The only URL we can put in it is a
         signed one, a preview can be cached for longer than the signature
         lives, and a link that plays nothing is worse than one that simply
         does not offer to. -->`;

  const avatar = avatarUrl
    ? `<img src="${esc(avatarUrl)}" alt="" width="72" height="72" />`
    : `<span class="initial" aria-hidden="true">${esc(name.trim().charAt(0).toUpperCase() || '?')}</span>`;
  /* Shown as "9w ago", kept as a real date in the attribute. A stranger
     who followed a link wants to know roughly how old this is; a machine,
     and anybody who hovers, can still have the exact day. */
  const age = post.published_at ? timeAgo(post.published_at) : '';

  const body = `    <main class="listen">
      <a class="mark" href="/"><img src="/assets/wordmark.png" alt="R&Ouml;ST" width="420" height="111" /></a>

      <article class="note">
        <div class="who">
          ${avatar}
          <span class="said">
            <b>${esc(name)}</b>
            ${age ? `<time datetime="${esc(post.published_at)}" title="${esc(when)}">${esc(age)}</time>` : ''}
          </span>
        </div>

        ${title ? `<h1>${esc(title)}</h1>` : ''}

        <div class="deck">
          <button type="button" id="play" class="orb" aria-label="Play this voice note">
            <canvas id="orbc" aria-hidden="true"></canvas>
            <svg viewBox="0 0 512 512" id="glyph" aria-hidden="true"></svg>
          </button>
          <div class="tape"><canvas id="ribbon" aria-hidden="true"></canvas></div>
        </div>
        <span class="countdown" id="time" data-playing="false"
              aria-label="Time remaining">${mmss(post.duration_ms)}</span>


      </article>

      <div class="after">
        <p>R&Ouml;ST. Vocal media, not social media.</p>
        <!-- Not "/". Somebody who has just listened to a stranger's voice
             note and pressed this is asking for one thing, and the home
             page's job is then to not make them look for it. Every other
             page on the site already links to #early; this one did not. -->
        <a class="pill" id="want" href="/#early">Get early access</a>
      </div>
    </main>

    <script src="/assets/supabase.js?v=${CSS_V}"></script>
    <script src="/assets/glyphs.js?v=${CSS_V}"></script>
    <script src="/assets/ribbon.js?v=${CSS_V}"></script>
    <script src="/assets/orb.js?v=${CSS_V}"></script>
    <script>
      (function () {
        var audio = new Audio(${JSON.stringify(audioUrl)});
        var btn = document.getElementById('play');
        var glyph = document.getElementById('glyph');
        var time = document.getElementById('time');
        var total = ${Number(post.duration_ms) || 0};
        var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

        function clock(sec) {
          if (!isFinite(sec) || sec < 0) sec = 0;
          var r = Math.floor(sec % 60);
          return Math.floor(sec / 60) + ':' + (r < 10 ? '0' : '') + r;
        }
        function span() {
          return (total ? total / 1000 : 0) || (isFinite(audio.duration) ? audio.duration : 0);
        }

        /* ---------- what this share actually did ----------
           Four numbers, and nothing else. No identifier is sent and none
           is asked for: the database column list is the whole of it, and
           migration 179 has an assertion that fails if that ever changes.

           Reported from here rather than from the function because the
           function is cached at the edge for five minutes and would miss
           most visits. It also means a WhatsApp preview fetching this page
           for its card is not counted as somebody opening it, which is the
           answer you want.

           Fire and forget. keepalive so the one fired on the way to the
           home page survives the navigation, and a dead network is not
           allowed to break a page whose job is playing a voice note. */
        var cfg = window.ROST || {};
        function report(event) {
          if (!cfg.supabaseUrl || !cfg.supabaseAnonKey) return;
          try {
            fetch(cfg.supabaseUrl + '/rest/v1/rpc/record_share_event', {
              method: 'POST',
              keepalive: true,
              headers: {
                'content-type': 'application/json',
                apikey: cfg.supabaseAnonKey,
                authorization: 'Bearer ' + cfg.supabaseAnonKey
              },
              body: JSON.stringify({ p_post_id: ${JSON.stringify(post.post_id)}, p_event: event })
            }).catch(function () {});
          } catch (e) { /* nothing here is worth a broken page */ }
        }
        report('opened');

        var toldPlayed = false, toldFinished = false, toldWanted = false;
        var want = document.getElementById('want');
        if (want) {
          want.addEventListener('click', function () {
            if (toldWanted) return;
            toldWanted = true;
            report('wanted');
          });
        }

        /* Ionicons, the same marks the app draws. See assets/glyphs.js. */
        var marks = window.ROST_GLYPHS || {};
        function paint(on) {
          glyph.innerHTML = (on ? marks.pause : marks.play) || '';
          btn.setAttribute('data-playing', on ? 'true' : 'false');
          btn.setAttribute('aria-label', on ? 'Pause this voice note' : 'Play this voice note');
        }
        paint(false);

        /* How much is left, counting down, because every recording here is
           thirty seconds or less and the useful number is not how far in
           you are but how much more there is. Rounded up, so a note does
           not read 0:00 while it is still talking. */
        function paintTime() {
          var d = span();
          var left = Math.max(0, d - audio.currentTime);
          /* Rounded up at rest as well as while running. Flooring one and
             rounding up the other made the clock jump from 0:05 to 0:06 the
             instant somebody pressed play, which reads as a fault. Up is
             right for a countdown anyway: it shows 0:01 through the final
             second rather than sitting on 0:00 while somebody is talking. */
          time.textContent = clock(Math.ceil(audio.paused && !audio.currentTime ? d : left));
          time.setAttribute('data-playing', audio.paused ? 'false' : 'true');
        }
        audio.addEventListener('loadedmetadata', paintTime);
        audio.addEventListener('timeupdate', paintTime);
        paintTime();

        btn.addEventListener('click', function () {
          if (audio.paused) { audio.play().catch(function () {}); } else { audio.pause(); }
        });
        audio.addEventListener('play', function () {
          paint(true);
          decide();
          /* Once per page. Pausing and carrying on is the same listen. */
          if (!toldPlayed) { toldPlayed = true; report('played'); }
        });
        audio.addEventListener('pause', function () { paint(false); paintTime(); });
        audio.addEventListener('ended', function () {
          paint(false);
          /* Back to the top. Without this the clock settles on 0:01 rather
             than 0:00 or the duration, because currentTime lands a few
             milliseconds short of the end and the countdown rounds up. */
          audio.currentTime = 0;
          paintTime();
          if (!toldFinished) { toldFinished = true; report('finished'); }
        });

        /* The scrubber went with the progress bar. Nothing hidden was put
           in its place: a seek zone you cannot see, on top of a sphere that
           is already a play button, is worse than no seek at all. */

        /* ---------- how loud it is, right now ----------
           Read from the envelope the recorder stored rather than from an
           AnalyserNode. The audio is a signed URL on another origin, and an
           analyser on a cross-origin element reads silence unless the
           storage host sends the right CORS header. This cannot fail, needs
           no AudioContext, and is the same shape the recorder saw.

           Read *between* the samples, which is what the app's PlaybackWave
           does and for the same reason: a hundred samples across a long
           recording is one every second or two, and easing between two
           points that far apart is a swell rather than speech. */
        var env = ${JSON.stringify(Array.isArray(post.waveform) ? post.waveform.map(Number) : [])};
        var peak = env.length ? Math.max.apply(null, env) || 1 : 1;

        function level() {
          if (!env.length || audio.paused) return 0;
          var d = span();
          if (!d) return 0;
          var at = Math.min(Math.max(audio.currentTime / d, 0), 1) * (env.length - 1);
          var i = Math.floor(at), next = Math.min(i + 1, env.length - 1);
          var between = at - i;
          var v = (env[i] + (env[next] - env[i]) * between) / peak;
          return Math.max(0, Math.min(1, v));
        }

        /* ---------- the ribbon ---------- */
        var canvas = document.getElementById('ribbon');
        var ribbon = canvas && window.makeRibbon
          ? window.makeRibbon(canvas, { quiet: 14, guides: false })
          : null;
        if (ribbon && ribbon.size()) ribbon.draw();

        var frame = 0, last = null;
        function tick(now) {
          frame = requestAnimationFrame(tick);
          var elapsed = last === null ? 0.033 : Math.min(0.1, (now - last) / 1000);
          last = now;
          ribbon.advance(elapsed, level());
          ribbon.draw();
        }
        /* Idling costs frames for a band nobody is looking at. */
        var onScreen = true, visible = true;
        function decide() {
          var on = ribbon && !reduce && onScreen && visible;
          if (on && !frame) { last = null; frame = requestAnimationFrame(tick); }
          if (!on && frame) { cancelAnimationFrame(frame); frame = 0; }
        }
        if (ribbon && window.IntersectionObserver) {
          new IntersectionObserver(function (e) { onScreen = e[0].isIntersecting; decide(); },
            { threshold: 0 }).observe(canvas);
        }
        document.addEventListener('visibilitychange', function () {
          visible = document.visibilityState === 'visible'; decide();
        });
        decide();

        var rt = 0;
        window.addEventListener('resize', function () {
          clearTimeout(rt);
          rt = setTimeout(function () { if (ribbon && ribbon.size()) ribbon.draw(); }, 150);
        });

        /* ---------- the orb ---------- */
        /* It reads the ribbon's smoothed level, so the sphere and the band
           swell on the same syllable instead of each easing the same
           envelope slightly differently. The fallback is only for a page
           where the ribbon never loaded. */
        var fallback = 0;
        function activity() {
          if (ribbon) return ribbon.smoothed;
          var now = level();
          fallback += (now - fallback) * (now > fallback ? 0.35 : 0.08);
          return fallback;
        }

        var orbc = document.getElementById('orbc');
        if (orbc && window.createOrbRenderer) {
          try {
            var orb = window.createOrbRenderer(orbc, function () {
              return {
                activity: activity(),
                colors: ['#2F6F66', '#E6FF4D', '#07100E'],
                speed: 1,
                /* Somebody who has asked their machine to stop moving
                   things gets a still sphere, the same answer the home
                   page gives its backdrop video. The button still works. */
                animated: !reduce
              };
            }, function () {
              btn.removeAttribute('data-orb');
            });
            btn.setAttribute('data-orb', 'on');
            audio.addEventListener('play', function () { orb.requestDraw(); });
          } catch (e) {
            /* No WebGL. The button keeps its painted sphere and the ribbon
               under it still moves to the recording. */
          }
        }
      })();
    </script>`;

  return shell(head, body);
}

function gonePage() {
  const head = `    <title>Voice note unavailable | R&Ouml;ST</title>
    <meta name="robots" content="noindex" />
    <meta property="og:title" content="Voice note unavailable" />
    <meta property="og:description" content="This voice note is not available any more." />`;
  const body = `    <main class="listen gone">
      <a class="mark" href="/"><img src="/assets/wordmark.png" alt="R&Ouml;ST" width="420" height="111" /></a>
      <div>
        <h1>This voice note isn&rsquo;t available any more.</h1>
        <p>It may have been taken down, or the account may have been closed.</p>
        <a class="pill" href="/">Go to R&Ouml;ST</a>
      </div>
    </main>`;
  return shell(head, body);
}

/**
 * Ask the card renderer to warm up, and do not wait for it.
 *
 * A crawler fetches this page first and the image a moment later. Kicking
 * the renderer now means the container is already up, and often the CDN
 * already holds the PNG, by the time the image is asked for. Without this
 * the crawler's one and only fetch is the 3.7 second cold one, and a
 * crawler that times out caches the failure permanently.
 *
 * Deliberately not awaited and deliberately unable to throw. This runs on
 * the path that serves somebody a voice note, and nothing about a picture
 * is allowed to slow that down or break it.
 */
function warmCard(id) {
  try {
    fetch(`https://rost.fyi/api/og?id=${encodeURIComponent(id)}`, { method: 'GET' })
      .catch(() => {});
  } catch { /* nothing here is worth a failed page */ }
}

export default async function handler(req, res) {
  const id = (req.query && req.query.id) || '';

  res.setHeader('Content-Type', 'text/html; charset=utf-8');

  /* A malformed id is the same answer as a missing post. It is not worth a
     different page and it keeps a junk path from reaching the database. */
  if (!UUID.test(id)) {
    res.setHeader('Cache-Control', 'public, max-age=0, s-maxage=300');
    res.status(404).send(gonePage());
    return;
  }

  let post = null;
  try {
    const rows = await sb('/rest/v1/rpc/get_shared_post', { p_post_id: id });
    post = Array.isArray(rows) && rows.length ? rows[0] : null;
  } catch {
    post = null;
  }

  /* No row is the ordinary outcome, not a failure: unpublished, deleted by
     its author, removed by a moderator, author unlisted, author suspended.
     A link lives in somebody's chat forever and four of those five can
     happen long after it was sent. */
  if (!post || !post.storage_key) {
    res.setHeader('Cache-Control', 'public, max-age=0, s-maxage=60');
    res.status(404).send(gonePage());
    return;
  }

  /* The crawler is here for the page and will want the card next. */

  warmCard(id);


  let audioUrl = null;
  try {
    const signed = await sb(
      `/storage/v1/object/sign/${AUDIO_BUCKET}/` +
        String(post.storage_key).split('/').map(encodeURIComponent).join('/'),
      { expiresIn: SIGN_SECONDS }
    );
    const path = signed && (signed.signedURL || signed.signedUrl);
    if (path) audioUrl = SUPABASE_URL + '/storage/v1' + (path.startsWith('/') ? path : '/' + path);
  } catch {
    audioUrl = null;
  }

  /* The storage policy grants anon exactly the objects behind a shareable
     post, under the same five conditions as the function. If the row came
     back and this did not, something is wrong rather than withdrawn, but
     the visitor gets the same honest page either way. */
  if (!audioUrl) {
    res.setHeader('Cache-Control', 'public, max-age=0, s-maxage=60');
    res.status(404).send(gonePage());
    return;
  }

  const canonical = 'https://rost.fyi/r/' + id;

  let avatarUrl = null;
  if (post.author_avatar) {
    avatarUrl = `${SUPABASE_URL}/storage/v1/object/public/${AVATAR_BUCKET}/` +
      String(post.author_avatar).split('/').map(encodeURIComponent).join('/');
  }

  /* Held at the edge for five minutes: long enough that a link doing the
     rounds in a group chat is not a request each, short enough that a note
     taken down stops being served within the time it takes to notice. The
     signed URL inside lives an hour, so a cached copy is never handed out
     with a signature close to expiring. */
  res.setHeader('Cache-Control', 'public, max-age=0, s-maxage=300, stale-while-revalidate=60');
  res.status(200).send(playerPage(post, audioUrl, avatarUrl, canonical));
}
