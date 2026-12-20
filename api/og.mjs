/**
 * The picture WhatsApp shows when somebody shares a voice note.
 *
 * Every shared link used to point at one landing-page screenshot, so a note
 * by David and a note by anybody else looked identical in a chat thread. The
 * thing being shared is a person's voice, and the card now says whose: their
 * photograph, their name, and the actual shape of the recording.
 *
 * ## Why this is a function and not a file
 *
 * There is one of these per post and they cannot be made in advance without
 * somewhere to put them. Rendering on demand and letting the CDN keep the
 * answer costs nothing until a link is shared.
 *
 * ## The thing that actually matters here: the first request is the slow one
 *
 * A cold container has to boot, load the renderer and its WASM, and warm its
 * font cache. Measured locally: about 3.7s cold, about 0.8s warm. The first
 * fetch of any given card is a crawler's, and a crawler that times out
 * caches the failure, so a link can end up showing nothing for good.
 *
 * Three things answer that, in order of how much they matter:
 *
 * 1. **api/share.mjs warms this.** When the crawler fetches the page it kicks
 *    a request at this endpoint without waiting for it. The crawler then
 *    fetches the image a moment later, by which time the container is warm
 *    and the CDN may already hold the answer.
 * 2. **The CDN keeps it for a year.** Only the first fetch per post ever
 *    reaches this code.
 * 3. **Nothing here is allowed to return an error.** Every failure path
 *    redirects to the old static card instead. A plain share image is a bad
 *    outcome; a missing one is a worse one, and it is permanent.
 */

const SUPABASE_URL = 'https://mdjzwodsczqtqvpeoymd.supabase.co';
const ANON_KEY = process.env.SUPABASE_ANON_KEY || 'sb_publishable_m4XTSUoc-1UZgcKUs-QxKg_f4Iw5lFv';
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const FALLBACK = '/assets/share.jpg';
const W = 1200, H = 630, PAD = 64;
const GROUND = '#040B0A', TEXT = '#F7F7F1', MUTED = '#A9BDB8', LIME = '#E6FF4D';

/* Lime at one end to aqua at the other, the same sweep the waveform uses on
   the page and in the app. */
function sweep(t) {
  const a = [0xE6, 0xFF, 0x4D], b = [0x37, 0xDC, 0xCB];
  return 'rgb(' + a.map((v, i) => Math.round(v + (b[i] - v) * t)).join(',') + ')';
}

/* Unchained on purpose. `res.setHeader()` returns the response object, not
   a builder, so `res.status(302).setHeader(...).send('')` only works where
   those two happen to live on the same object. This is the path that must
   never fail, so it does not rely on that. */
function fallback(res) {
  res.setHeader('location', FALLBACK);
  res.setHeader('cache-control', 'public, max-age=300');
  return res.status(302).send('');
}

const el = (type, props) => ({ type, props });

/* Exported so the shapes it has to survive can be rendered without a
   database or a network: see scripts/check-share-card.mjs. */
export function card({ name, line, avatar, waveform }) {
  const BARS = 60, GAP = 7, SPAN = W - PAD * 2;
  const BW = Math.floor(((SPAN - GAP * (BARS - 1)) / BARS) * 10) / 10;
  const peak = Math.max(1, ...waveform);

  const bars = Array.from({ length: BARS }, (_, i) => {
    const v = waveform.length
      ? waveform[Math.min(waveform.length - 1, Math.floor((i / BARS) * waveform.length))]
      : peak * 0.12;
    return el('div', { style: {
      width: BW, height: Math.max(12, (v / peak) * 260), borderRadius: BW / 2,
      background: sweep(i / (BARS - 1)),
    }});
  });

  /* Names are whatever somebody typed. A long one wrapped to two lines,
     pushed out of its row into the waveform, and squeezed the portrait to a
     sliver because flex gave the text everything it asked for. The portrait
     cannot shrink, the text column has a ceiling, and the size steps down
     rather than wrapping. */
  const SIZE = name.length > 26 ? 40 : name.length > 18 ? 52 : name.length > 12 ? 62 : 76;

  return el('div', {
    style: { width: W, height: H, display: 'flex', flexDirection: 'column',
             background: GROUND, padding: PAD, fontFamily: 'Inter', overflow: 'hidden' },
    children: [
      el('div', { style: { display: 'flex', alignItems: 'center', gap: 30, height: 150,
                           width: SPAN, overflow: 'hidden' }, children: [
        avatar
          ? el('img', { src: avatar, width: 150, height: 150,
                        style: { borderRadius: 32, objectFit: 'cover', flexShrink: 0 } })
          : el('div', { style: { width: 150, height: 150, borderRadius: 32, display: 'flex',
                                 flexShrink: 0, alignItems: 'center', justifyContent: 'center',
                                 background: 'rgba(230,255,77,0.12)', color: LIME,
                                 fontFamily: 'Space Grotesk', fontSize: 72 },
                        children: (name.trim()[0] || '?').toUpperCase() }),
        el('div', { style: { display: 'flex', flexDirection: 'column', gap: 4,
                             maxWidth: SPAN - 150 - 30, overflow: 'hidden' }, children: [
          el('div', { style: { fontFamily: 'Space Grotesk', fontSize: SIZE, color: TEXT,
                               lineHeight: 1.05, whiteSpace: 'nowrap', overflow: 'hidden',
                               textOverflow: 'ellipsis' }, children: name }),
          el('div', { style: { fontSize: 30, color: MUTED, whiteSpace: 'nowrap',
                               overflow: 'hidden', textOverflow: 'ellipsis' }, children: line }),
        ]}),
      ]}),
      el('div', { style: { display: 'flex', alignItems: 'center', justifyContent: 'center',
                           gap: GAP, height: 302, width: SPAN }, children: bars }),
      el('div', { style: { display: 'flex', alignItems: 'flex-end',
                           justifyContent: 'space-between', height: 50, width: SPAN }, children: [
        el('div', { style: { fontFamily: 'Space Grotesk', fontSize: 52, color: LIME,
                             letterSpacing: -2, lineHeight: 1 }, children: 'RÖST' }),
        el('div', { style: { fontSize: 27, color: MUTED, lineHeight: 1 },
                    children: 'Vocal media, not social media.' }),
      ]}),
    ],
  });
}

async function sb(path, body) {
  const r = await fetch(SUPABASE_URL + path, {
    method: 'POST',
    headers: { apikey: ANON_KEY, authorization: `Bearer ${ANON_KEY}`,
               'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
  return r.ok ? r.json() : null;
}

export default async function handler(req, res) {
  const id = String((req.query && req.query.id) || '');

  try {
    if (!UUID.test(id)) return fallback(res);

    const rows = await sb('/rest/v1/rpc/get_shared_post', { p_post_id: id });
    const post = Array.isArray(rows) ? rows[0] : null;
    /* Gone, unpublished, removed by a moderator or the author suspended. The
       same five conditions the page itself honours, because a card that
       outlives the note it advertises is the thing nobody wants. */
    if (!post) return fallback(res);

    const [{ default: satori }, { Resvg }, { readFileSync }] = await Promise.all([
      import('satori'), import('@resvg/resvg-js'), import('node:fs'),
    ]);
    const at = (f) => new URL('../assets/fonts/' + f, import.meta.url);

    const title = (post.title || '').trim();
    const svg = await satori(card({
      name: post.author_name || 'Someone',
      line: title || 'sent a voice note',
      avatar: post.author_avatar
        ? `${SUPABASE_URL}/storage/v1/object/public/avatars/${encodeURIComponent(post.author_avatar)}`
        : null,
      waveform: Array.isArray(post.waveform) ? post.waveform.map(Number) : [],
    }), {
      width: W, height: H,
      fonts: [
        { name: 'Space Grotesk', data: readFileSync(at('SpaceGrotesk_700Bold.ttf')), weight: 700, style: 'normal' },
        { name: 'Inter', data: readFileSync(at('Inter_500Medium.ttf')), weight: 500, style: 'normal' },
      ],
    });

    const png = new Resvg(svg, { fitTo: { mode: 'width', value: W } }).render().asPng();

    res.setHeader('content-type', 'image/png');
    /* A year at the edge. Only the first fetch of any card reaches this
       code, which is the whole reason the cold start is survivable. */
    res.setHeader('cache-control', 'public, max-age=86400, s-maxage=31536000, stale-while-revalidate=86400');
    return res.status(200).send(png);
  } catch (err) {
    /* Never an error page. A crawler caches what it is given, so a failure
       here would make one link permanently blank. The old card is a worse
       picture and a far better outcome. */
    return fallback(res);
  }
}
