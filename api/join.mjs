/**
 * Where a room invite lands when the app is not installed.
 *
 * The app shares an invite as words: "Join <room> on RÖST. Open Rooms,
 * press Join with a code, and use ABCD2345." That survives everything,
 * which is why it was written that way, and it is also the fallback this
 * page has to preserve rather than replace. Somebody who taps the link
 * without the app has to leave here still holding the code.
 *
 * ## It does not look the code up, and that is deliberate
 *
 * A join code is a capability: whoever holds it joins. Resolving it here
 * to show the room's name would turn this into an endpoint that confirms
 * whether any eight character string is a live room, which is an
 * enumeration oracle for the price of a loop. Nobody is signed in, nothing
 * rate limits it, and the alphabet is 32 characters, so the whole space is
 * 32^8. Large, but not large enough to hand somebody a free oracle against.
 *
 * So the page is generic. It knows a code was presented and nothing else.
 * If the room's name ever belongs here, that is a trade somebody decides
 * out loud rather than a thing that happened because it was convenient.
 *
 * ## The alphabet
 *
 * ABCDEFGHJKLMNPQRSTUVWXYZ23456789. No I, O, 0 or 1, because the code gets
 * read off one screen and typed into another. The page keeps that promise
 * by setting the code in a face where the remaining characters stay
 * distinct, and by accepting lowercase: somebody typing it back is doing
 * us a favour, not sitting an exam.
 */

const CODE = /^[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{8}$/;
const CSS_V = '2026-12-20i';

function esc(s) {
  return String(s == null ? '' : s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

function shell(head, body) {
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
      .join{min-height:100svh;display:flex;flex-direction:column;align-items:center;
            justify-content:center;padding:clamp(28px,5vw,64px) var(--pad);
            text-align:center;gap:clamp(26px,4vw,44px)}
      .join .mark img{width:clamp(104px,10vw,142px);height:auto;display:block}
      .join h1{font-size:clamp(1.5rem,3.4vw,2.1rem);line-height:1.2;
               letter-spacing:-0.02em;margin:0;max-width:18ch}
      .join p{margin:0;color:var(--muted);max-width:42ch;line-height:1.55}
      /* The code is the point of the page. Big, selectable, and spaced so
         it can be read off one screen and typed into another. */
      .code{
        font-family:"Space Grotesk",Inter,sans-serif;font-weight:700;
        font-size:clamp(2.2rem,8vw,3.4rem);letter-spacing:0.14em;color:var(--lime);
        background:rgba(230,255,77,0.07);border:1px solid var(--edge-hot);
        border-radius:14px;padding:clamp(16px,2.4vw,24px) clamp(20px,3vw,34px);
        user-select:all;-webkit-user-select:all;word-break:break-all;line-height:1.1;
      }
      .copy{background:none;border:1px solid var(--edge);color:var(--muted);
            border-radius:999px;padding:9px 18px;font:600 0.8125rem Inter,sans-serif;
            cursor:pointer}
      .copy:hover{border-color:var(--lime);color:var(--lime)}
      .steps{display:flex;flex-direction:column;gap:10px;text-align:left;
             max-width:34ch;margin:0;padding:0;list-style:none;counter-reset:s}
      /* The number is a flex item, the sentence is one item and not three.
         Without the span the <b> became its own flex child and "Rooms."
         came out as "Rooms ." with the gap in the middle of it. */
      .steps li{display:flex;gap:12px;color:var(--muted);font-size:0.9375rem;
                line-height:1.5;align-items:flex-start}
      .steps li span{flex:1}
      .steps b{color:var(--text);font-weight:600}
      .steps li::before{counter-increment:s;content:counter(s);flex:none;
        width:24px;height:24px;border-radius:50%;background:rgba(230,255,77,0.12);
        color:var(--lime);font-weight:700;font-size:0.75rem;display:flex;
        align-items:center;justify-content:center;margin-top:1px}
      .join .after{display:flex;flex-direction:column;align-items:center;gap:14px}
    </style>
  </head>
  <body>
${body}
  </body>
</html>`;
}

function page(code) {
  const head = `    <title>Join a room on R&Ouml;ST</title>
    <meta name="description" content="You have been invited to a room on R&Ouml;ST, the voice-first social app." />
    <meta name="robots" content="noindex, follow" />
    <meta property="og:type" content="website" />
    <meta property="og:site_name" content="R&Ouml;ST" />
    <meta property="og:title" content="You have been invited to a room on R&Ouml;ST" />
    <meta property="og:description" content="R&Ouml;ST. Vocal media, not social media." />
    <meta property="og:image" content="https://rost.fyi/assets/share.jpg" />
    <meta property="og:image:width" content="1200" />
    <meta property="og:image:height" content="630" />
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:image" content="https://rost.fyi/assets/share.jpg" />`;

  const body = `    <main class="join">
      <a class="mark" href="/"><img src="/assets/wordmark.png" alt="R&Ouml;ST" width="420" height="111" /></a>

      <h1>You have been invited to a room.</h1>
      <p>A room on R&Ouml;ST is a group of people talking out loud. This is the code
      that gets you in.</p>

      <div class="code" id="code">${esc(code)}</div>
      <button type="button" class="copy" id="copy" data-code="${esc(code)}">Copy the code</button>

      <ol class="steps">
        <li><span>Get R&Ouml;ST on your phone.</span></li>
        <li><span>Open <b>Rooms</b>.</span></li>
        <li><span>Press <b>Join with a code</b> and use the code above.</span></li>
      </ol>

      <div class="after">
        <p>R&Ouml;ST. Vocal media, not social media.</p>
        <a class="pill" href="/#early">Get early access</a>
      </div>
    </main>

    <script>
      (function () {
        var btn = document.getElementById('copy');
        if (!btn || !navigator.clipboard) { if (btn) btn.hidden = true; return; }
        btn.addEventListener('click', function () {
          navigator.clipboard.writeText(btn.getAttribute('data-code')).then(function () {
            btn.textContent = 'Copied';
            setTimeout(function () { btn.textContent = 'Copy the code'; }, 2000);
          }).catch(function () {
            /* The code is selectable text either way, which is the reason
               it is on the page rather than behind a button. */
            btn.hidden = true;
          });
        });
      })();
    </script>`;

  return shell(head, body);
}

function notACode() {
  const head = `    <title>That invite did not work | R&Ouml;ST</title>
    <meta name="robots" content="noindex, follow" />`;
  const body = `    <main class="join">
      <a class="mark" href="/"><img src="/assets/wordmark.png" alt="R&Ouml;ST" width="420" height="111" /></a>
      <h1>That invite did not work.</h1>
      <p>A room code is eight characters. Check the message it came in: the
      code is written out beside the link, so you can type it into the app
      even when the link does not do its job.</p>
      <div class="after">
        <a class="pill" href="/">Back to R&Ouml;ST</a>
      </div>
    </main>`;
  return shell(head, body);
}

export default async function handler(req, res) {
  /* Lowercase is accepted and folded up. Somebody retyping a code read off
     another screen is doing us a favour, not sitting an exam. */
  const code = String((req.query && req.query.code) || '').trim().toUpperCase();

  res.setHeader('Content-Type', 'text/html; charset=utf-8');

  if (!CODE.test(code)) {
    res.setHeader('Cache-Control', 'public, max-age=0, s-maxage=300');
    res.status(404).send(notACode());
    return;
  }

  /* Nothing here is looked up, so the answer for a given code never
     changes and can be cached hard. */
  res.setHeader('Cache-Control', 'public, max-age=3600, s-maxage=86400');
  res.status(200).send(page(code));
}
