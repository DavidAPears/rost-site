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
  const t = Math.max(0, Math.round((ms || 0) / 1000));
  return Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0');
}

/* The band under the play button, drawn from the waveform the recorder
   stored rather than from the audio, so it is there before a byte of the
   file has loaded.

   This is the app's `Waveform` component, in HTML. Same 48 bars, same
   nearest-neighbour resampling, same 0.08 floor so a silent passage still
   reads as part of the signal, and the same gradient — lime at the left
   edge, mint at the right. The gradient runs across the whole row rather
   than across the played part, so a bar keeps its colour as playback
   passes it and the sweep reads as progress instead of as the picture
   rearranging itself.

   Not the ribbon. The ribbon is the app's other waveform, the silky one,
   and it is deliberately memoryless — it says what is happening now and
   nothing about how long this is or how far through it you are. The orb
   above is already doing that job here. This has to be the one you can
   navigate by. */
const BARS = 48;
const BAR_FLOOR = 0.08;
const WAVE_FROM = [0xE6, 0xFF, 0x4D]; /* lime400, theme waveformActive */
const WAVE_TO   = [0x9F, 0xE3, 0xD3]; /* mint300, theme waveformActiveEnd */

function mix(t) {
  const c = WAVE_FROM.map((from, i) => Math.round(from + (WAVE_TO[i] - from) * t));
  return '#' + c.map((v) => v.toString(16).padStart(2, '0')).join('');
}

function bars(waveform) {
  const w = Array.isArray(waveform) && waveform.length ? waveform : null;
  if (!w) return '';
  const peak = Math.max(1, ...w);
  let off = '', on = '';
  for (let i = 0; i < BARS; i++) {
    const v = w[Math.min(w.length - 1, Math.floor((i / BARS) * w.length))] / peak;
    const h = (Math.max(Math.min(v, 1), BAR_FLOOR) * 100).toFixed(1) + '%';
    off += `<i style="height:${h}"></i>`;
    on += `<i style="height:${h};background:${mix(i / (BARS - 1))}"></i>`;
  }
  /* Two identical rows, the coloured one clipped to the playhead. One row
     with bars recoloured individually would step a bar at a time; a clip
     edge can sit mid-bar, which is what makes it travel. */
  return `<span class="wave" role="img" aria-label="Audio waveform">`
       + `<span class="wbars">${off}</span>`
       + `<span class="wbars wplayed" id="wplayed">${on}</span></span>`;
}

const CSS_V = '2026-12-20a';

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
      .deck{display:flex;justify-content:center;margin:0 0 clamp(14px,2vw,20px)}
      /* The orb is the button. Press it to listen, and it answers while it
         plays, which is the whole idea: a thing you talk to rather than a
         control you operate. */
      .orb{position:relative;width:clamp(150px,34vw,210px);aspect-ratio:1;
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
      /* 42px of box for a mark that fills 62.5% of its 512 canvas — the ink
         the old triangle laid down at 26px, in the app's rounded outline. */
      .orb svg{position:relative;z-index:1;width:42px;height:42px;fill:#fff;
               margin-left:4px;filter:drop-shadow(0 2px 6px rgba(4,11,10,0.75))}
      .orb[data-playing="true"] svg{opacity:0;margin-left:0}
      .meter{display:flex;align-items:center;gap:clamp(10px,1.4vw,16px)}
      .wave{position:relative;flex:1;min-width:0;height:40px;display:block}
      .wbars{position:absolute;inset:0;display:flex;align-items:center;gap:3px}
      .wbars i{flex:1;min-height:3px;border-radius:999px;background:var(--dim)}
      /* Clipped to nothing until something plays. Transitioned so the four
         updates a second the audio element gives us arrive as a sweep
         rather than as four jumps. */
      .wplayed{clip-path:inset(0 100% 0 0);transition:clip-path 120ms linear}
      .dur{color:var(--muted);font-size:0.875rem;font-variant-numeric:tabular-nums;
           flex:none;margin-left:auto}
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
        <div class="meter">
          ${bars(post.waveform)}
          <span class="dur" id="dur">${mmss(post.duration_ms)}</span>
        </div>

        ${when ? `<p class="when">${esc(when)}</p>` : ''}
      </article>

      <div class="after">
        <p>R&Ouml;ST. Vocal media, not social media.</p>
        <a class="pill" href="/">Get early access</a>
      </div>
    </main>

    <script src="/assets/glyphs.js?v=${CSS_V}"></script>
    <script src="/assets/orb.js?v=${CSS_V}"></script>
    <script>
      (function () {
        var audio = new Audio(${JSON.stringify(audioUrl)});
        var btn = document.getElementById('play');
        var glyph = document.getElementById('glyph');
        var dur = document.getElementById('dur');
        var total = ${Number(post.duration_ms) || 0};

        function mmss(ms) {
          var t = Math.max(0, Math.round(ms / 1000));
          return Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0');
        }
        /* Ionicons, the same marks the app draws. See assets/glyphs.js. */
        var marks = window.ROST_GLYPHS || {};
        function paint(on) {
          glyph.innerHTML = (on ? marks.pause : marks.play) || '';
          btn.setAttribute('data-playing', on ? 'true' : 'false');
          btn.setAttribute('aria-label', on ? 'Pause this voice note' : 'Play this voice note');
        }
        paint(false);
        btn.addEventListener('click', function () {
          if (audio.paused) { audio.play().catch(function () {}); } else { audio.pause(); }
        });
        audio.addEventListener('play', function () { paint(true); });
        audio.addEventListener('pause', function () { paint(false); });
        audio.addEventListener('ended', function () {
          paint(false); dur.textContent = mmss(total); played.style.clipPath = 'inset(0 100% 0 0)';
        });
        audio.addEventListener('timeupdate', function () {
          dur.textContent = mmss((total || audio.duration * 1000) - audio.currentTime * 1000);
          sweep();
        });

        /* How far through, as a clip on the coloured row. timeupdate fires
           about four times a second, which is why the CSS transition is
           there: the number steps and the edge does not. */
        var played = document.getElementById('wplayed');
        function sweep() {
          if (!played) return;
          var span = (total || audio.duration * 1000) / 1000;
          if (!span) return;
          var at = Math.max(0, Math.min(1, audio.currentTime / span));
          played.style.clipPath = 'inset(0 ' + ((1 - at) * 100).toFixed(2) + '% 0 0)';
        }

        /* The orb reads its level from the waveform the recorder stored,
           indexed by where playback has got to, rather than from an
           AnalyserNode. The audio is a signed URL on another origin, and an
           analyser on a cross-origin element reads silence unless the
           storage host sends the right CORS header. This cannot fail, needs
           no AudioContext, and is the same shape the recorder saw. */
        var wave = ${JSON.stringify(
          Array.isArray(post.waveform) ? post.waveform.map(Number) : []
        )};
        var peak = wave.length ? Math.max.apply(null, wave) || 1 : 1;
        var smooth = 0;

        function level() {
          if (!wave.length || audio.paused) return 0;
          var span = (total || audio.duration * 1000) / 1000;
          if (!span) return 0;
          var i = Math.min(wave.length - 1,
                           Math.floor((audio.currentTime / span) * wave.length));
          return Math.max(0, Math.min(1, wave[i] / peak));
        }

        var canvas = document.getElementById('orbc');
        if (canvas && window.createOrbRenderer) {
          try {
            var orb = window.createOrbRenderer(canvas, function () {
              /* Rises quickly and falls slowly, so a loud syllable shows and
                 the gaps between words do not make it flicker. */
              var now = level();
              smooth += (now - smooth) * (now > smooth ? 0.35 : 0.08);
              return {
                activity: smooth,
                colors: ['#2F6F66', '#E6FF4D', '#07100E'],
                speed: 1,
                animated: true
              };
            }, function () {
              btn.removeAttribute('data-orb');
            });
            btn.setAttribute('data-orb', 'on');
            audio.addEventListener('play', function () { orb.requestDraw(); });
          } catch (e) {
            /* No WebGL. The button keeps its painted sphere and the band
               under it still shows the shape of the recording. */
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
