/**
 * Where a campaign link goes.
 *
 * `/l/<token>` resolves the token in the database, counts that it was
 * followed, and redirects. Nothing is rendered: a page between somebody
 * tapping a link and arriving where they were going is a page that loses
 * some of them.
 *
 * ## It counts opens, and opens are an upper bound
 *
 * `resolve_growth_link` records no identifier at all. No IP, no session, no
 * cookie, no user agent, no referrer, exactly like `share_link_events` and
 * for the same reason: whoever taps this has no account and agreed to
 * nothing. One person opening a link twice and two people opening it once
 * are the same two rows.
 *
 * It is also an upper bound rather than a count of people, in one way the
 * share page avoids. `api/share.mjs` reports from the browser, so a
 * WhatsApp preview fetching the card does not register. A redirect has no
 * browser to report from, so a preview fetcher that follows redirects is
 * counted as an open. HEAD is excluded, which removes the better behaved
 * half of them, and the rest is a known bias rather than a hidden one:
 * read these as "opens, including previews".
 *
 * ## No caching, or the count is whatever the cache felt like
 *
 * A cached 302 is a redirect that happens without this function running.
 * `no-store` keeps every follow arriving here. The cost is one database
 * round trip per tap, against a table with an index on the token.
 *
 * ## The destination is constrained in the database, not here
 *
 * `growth_links.destination` is checked against rost.fyi at the table, so
 * this cannot be turned into an open redirect by anything short of a
 * migration. This file re-checks anyway, because a redirector that trusts
 * its input because something upstream probably checked is how open
 * redirects happen.
 */

const SUPABASE_URL = process.env.SUPABASE_URL || 'https://mdjzwodsczqtqvpeoymd.supabase.co';
const ANON_KEY = process.env.SUPABASE_ANON_KEY || 'sb_publishable_m4XTSUoc-1UZgcKUs-QxKg_f4Iw5lFv';

/** Sixteen hex characters, as `growth_links.token` generates them. */
const TOKEN = /^[0-9a-f]{16}$/;

/** Belt and braces against the table's own check constraint. */
const DESTINATION = /^https:\/\/(www\.)?rost\.fyi(\/|$)/;

const HOME = 'https://rost.fyi/';

async function resolve(token) {
  try {
    const r = await fetch(SUPABASE_URL + '/rest/v1/rpc/resolve_growth_link', {
      method: 'POST',
      headers: {
        apikey: ANON_KEY,
        Authorization: 'Bearer ' + ANON_KEY,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ p_token: token }),
    });
    if (!r.ok) return null;
    return await r.json();
  } catch {
    // A link that cannot be resolved still has to go somewhere. Failing to
    // the home page loses the attribution and keeps the person.
    return null;
  }
}

/* status().send() rather than statusCode and end(), because that is the
   contract dev-server.mjs shims and the one every other function here
   already uses. */
/* The token rides on to the destination.
 *
 * Without this the redirect is a dead end for attribution: the open is
 * counted and nothing ever connects it to an account. The app reads ?l= off
 * the link that opened it, keeps it, and hands it over once somebody has
 * signed in. See src/lib/growth/attribution.ts in the app repository.
 *
 * Only where the app is already installed. Nothing carries a parameter
 * across the app store, which is why signup attribution is reported as a
 * floor rather than a total.
 */
function withToken(destination, token) {
  if (/[?&]l=/.test(destination)) return destination;
  return destination + (destination.includes('?') ? '&' : '?') + 'l=' + token;
}

function go(res, to) {
  res.setHeader('Location', to);
  res.setHeader('Cache-Control', 'no-store');
  res.status(302).send('');
}

export default async function handler(req, res) {
  const token = String(req.query?.token || '');

  // A preview fetcher asking for headers is not somebody following a link.
  if (req.method === 'HEAD') return go(res, HOME);

  if (!TOKEN.test(token)) return go(res, HOME);

  const destination = await resolve(token);

  if (typeof destination !== 'string' || !DESTINATION.test(destination)) {
    return go(res, HOME);
  }

  return go(res, withToken(destination, token));
}
