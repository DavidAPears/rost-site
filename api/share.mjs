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

const CSS_V = '2026-12-20d';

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
              padding:clamp(28px,5vw,64px) var(--pad);text-align:center;gap:clamp(20px,3vw,34px)}
      .listen .mark img{width:clamp(104px,10vw,142px);height:auto;display:block}
      .note{width:min(100%,520px);background:rgba(10,19,17,0.72);
            border:1px solid var(--edge);border-radius:18px;
            padding:clamp(20px,2.6vw,32px)}
      .who{display:flex;align-items:center;gap:12px;justify-content:center;margin:0 0 clamp(14px,2vw,20px)}
      .who img{width:42px;height:42px;border-radius:50%;object-fit:cover;display:block;flex:none}
      .who .initial{width:42px;height:42px;border-radius:50%;flex:none;display:flex;
                    align-items:center;justify-content:center;background:rgba(230,255,77,0.12);
                    color:var(--lime);font-weight:700}
      .who b{display:block;font-size:0.9375rem;color:var(--text);line-height:1.2}
      .who span{display:block;font-size:0.8125rem;color:var(--dim)}
      .note h1{font-size:clamp(1.25rem,2.2vw,1.65rem);line-height:1.2;
               letter-spacing:-0.02em;margin:0 0 clamp(16px,2vw,24px);color:var(--text)}
      /* The gaps are sized for the orb at full voice, not at rest. It
         reaches 135% of its button, which is 0.175 of the button's width
         past each edge, about 24px on a phone and 37px on a desktop,
         and without the room it sits on the name above and buries the
         left third of the ribbon below. */
      .deck{display:flex;justify-content:center;
            margin:clamp(30px,4.2vw,45px) 0 clamp(30px,4.6vw,45px)}
      /* The orb is the button. Press it to listen, and it answers while it
         plays, which is the whole idea: a thing you talk to rather than a
         control you operate. */
      .orb{position:relative;width:clamp(136px,32vw,210px);aspect-ratio:1;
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
      .orb svg{position:relative;z-index:1;width:42px;height:42px;fill:#fff;
               margin-left:4px;filter:drop-shadow(0 2px 6px rgba(4,11,10,0.75))}
      .orb[data-playing="true"] svg{opacity:0;margin-left:0}
      /* The home page's tape, on the card. Same canvas, same transport, same
         scrubbing. A row of bars was a picture of a waveform; this is the
         one the rest of the site uses, and it moves. */
      .tape canvas{display:block;width:100%;height:clamp(68px,9vw,92px)}
      .transport{display:flex;align-items:center;gap:clamp(10px,1.1vw,14px);
                 margin:clamp(6px,0.8vw,10px) 0 0}
      .bar{flex:1;height:4px;border-radius:2px;background:rgba(247,247,241,0.2);
           position:relative;cursor:pointer}
      .bar span{position:absolute;left:0;top:0;bottom:0;width:0;background:var(--lime);
                border-radius:2px}
      .bar span::after{content:"";position:absolute;right:-5px;top:50%;
                       transform:translateY(-50%);width:10px;height:10px;
                       border-radius:50%;background:var(--lime)}
      .time{color:var(--text);font-size:0.8125rem;font-variant-numeric:tabular-nums;
            flex:none}
      .when{margin:clamp(14px,2vw,20px) 0 0;color:var(--dim);font-size:0.8125rem}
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
  const handle = post.author_handle ? '@' + post.author_handle : '';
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
    <meta property="og:image" content="https://rost.fyi/assets/share.jpg" />
    <meta property="og:image:width" content="1200" />
    <meta property="og:image:height" content="630" />
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:image" content="https://rost.fyi/assets/share.jpg" />
    <!-- og:audio is deliberately absent. The only URL we can put in it is a
         signed one, a preview can be cached for longer than the signature
         lives, and a link that plays nothing is worse than one that simply
         does not offer to. -->`;

  const avatar = avatarUrl
    ? `<img src="${esc(avatarUrl)}" alt="" width="42" height="42" />`
    : `<span class="initial" aria-hidden="true">${esc(name.trim().charAt(0).toUpperCase() || '?')}</span>`;

  const body = `    <main class="listen">
      <a class="mark" href="/"><img src="/assets/wordmark.png" alt="R&Ouml;ST" width="420" height="111" /></a>

      <article class="note">
        <div class="who">
          ${avatar}
          <span>
            <b>${esc(name)}</b>
            ${handle ? `<span>${esc(handle)}</span>` : ''}
          </span>
        </div>

        ${title ? `<h1>${esc(title)}</h1>` : ''}

        <div class="deck">
          <button type="button" id="play" class="orb" aria-label="Play this voice note">
            <canvas id="orbc" aria-hidden="true"></canvas>
            <svg viewBox="0 0 512 512" id="glyph" aria-hidden="true"></svg>
          </button>
        </div>
        <div class="tape">
          <canvas id="ribbon" aria-hidden="true"></canvas>
          <div class="transport">
            <span class="bar" id="bar" role="slider" tabindex="0"
                  aria-label="Position in this voice note"
                  aria-valuemin="0" aria-valuemax="${Number(post.duration_ms) || 0}"
                  aria-valuenow="0" aria-valuetext="0:00"><span id="fill"></span></span>
            <span class="time" id="time">0:00 / ${mmss(post.duration_ms)}</span>
          </div>
        </div>

        ${when ? `<p class="when">${esc(when)}</p>` : ''}
      </article>

      <div class="after">
        <p>R&Ouml;ST. Vocal media, not social media.</p>
        <a class="pill" id="want" href="/">Get early access</a>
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
        var bar = document.getElementById('bar');
        var fill = document.getElementById('fill');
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

        function paintTime() {
          var d = span();
          time.textContent = clock(audio.currentTime) + ' / ' + clock(d);
          fill.style.width = (d ? (audio.currentTime / d) * 100 : 0).toFixed(2) + '%';
          bar.setAttribute('aria-valuenow', Math.round(audio.currentTime * 1000));
          bar.setAttribute('aria-valuetext', clock(audio.currentTime));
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
          paint(false); paintTime();
          if (!toldFinished) { toldFinished = true; report('finished'); }
        });

        /* Scrubbing, which the home page's transport has always had. Worth
           more here than there: somebody who followed a link into a stranger's
           voice note is far likelier to want to hear a bit of it again. */
        function seekTo(clientX) {
          var box = bar.getBoundingClientRect();
          var d = span();
          if (d) audio.currentTime = Math.max(0, Math.min(d, ((clientX - box.left) / box.width) * d));
          paintTime();
        }
        bar.addEventListener('click', function (e) { seekTo(e.clientX); });
        bar.addEventListener('keydown', function (e) {
          var d = span();
          if (!d) return;
          var step = e.key === 'PageUp' || e.key === 'PageDown' ? 5 : 1;
          if (e.key === 'ArrowRight' || e.key === 'ArrowUp' || e.key === 'PageUp') {
            audio.currentTime = Math.min(d, audio.currentTime + step);
          } else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown' || e.key === 'PageDown') {
            audio.currentTime = Math.max(0, audio.currentTime - step);
          } else if (e.key === 'Home') { audio.currentTime = 0;
          } else if (e.key === 'End') { audio.currentTime = d;
          } else { return; }
          e.preventDefault();
          paintTime();
        });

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
