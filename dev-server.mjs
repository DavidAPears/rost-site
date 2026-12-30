/**
 * The site, locally, with the function actually running.
 *
 * `python3 -m http.server` serves files and nothing else, so /r/<id> is a
 * 404 on it: that path is a Vercel function, not a file on disk. This is the
 * same two rules vercel.json describes, in about thirty lines, so the share
 * page can be opened locally without the Vercel CLI or an account.
 *
 *   node dev-server.mjs            then http://localhost:8123
 *
 * 8123 rather than 8000, because 8000 on this machine belongs to another
 * project and starting this there silently served that one instead.
 *
 * Development only. Nothing imports it and it is not part of the deploy.
 */
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';

const ROOT = new URL('.', import.meta.url).pathname;
const PORT = Number(process.env.PORT) || 8123;

const TYPES = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json', '.webp': 'image/webp', '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg', '.png': 'image/png', '.svg': 'image/svg+xml',
  '.mp4': 'video/mp4', '.m4a': 'audio/mp4', '.txt': 'text/plain; charset=utf-8',
  '.xml': 'application/xml', '.ico': 'image/x-icon',
};

/* Re-imported per request, with a changing query so Node cannot serve the
   cached module. Editing api/share.mjs and seeing the old page until you
   remember to restart is a waste of the ten minutes it takes to notice. */
const share = async (req, res) =>
  (await import('./api/share.mjs?t=' + Date.now())).default(req, res);

createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost');
  let path = decodeURIComponent(url.pathname);

  /* The share card, which is a function too. Same contract as /r/<id>:
     Vercel routes /api/* to the matching file, so this does the same. */
  const og = /^\/api\/og\/?$/.exec(path);
  if (og) {
    const card = (await import('./api/og.mjs?t=' + Date.now())).default;
    await card({ query: { id: url.searchParams.get('id') || '' } }, {
      setHeader(k, v) { res.setHeader(k, v); return this; },
      status(code) { res.statusCode = code; return this; },
      send(body) { res.end(body); return this; },
    });
    return;
  }

  /* A room invite. No lookup, so no database and no secrets. */
  const invite = /^\/j\/([^/]+)\/?$/.exec(path);
  if (invite) {
    const join = (await import('./api/join.mjs?t=' + Date.now())).default;
    await join({ query: { code: invite[1] } }, {
      setHeader(k, v) { res.setHeader(k, v); return this; },
      status(code) { res.statusCode = code; return this; },
      send(body) { res.end(body); return this; },
    });
    return;
  }

  /* A campaign link. Resolves in the database and redirects. */
  const campaign = /^\/l\/([^/]+)\/?$/.exec(path);
  if (campaign) {
    const link = (await import('./api/link.mjs?t=' + Date.now())).default;
    await link({ method: req.method, query: { token: campaign[1] } }, {
      setHeader(k, v) { res.setHeader(k, v); return this; },
      status(code) { res.statusCode = code; return this; },
      send(body) { res.end(body); return this; },
    });
    return;
  }

  /* The rewrites in vercel.json. */
  const shared = /^\/r\/([^/]+)\/?$/.exec(path);
  if (shared) {
    await share({ query: { id: shared[1] } }, {
      setHeader(k, v) { res.setHeader(k, v); return this; },
      status(code) { res.statusCode = code; return this; },
      send(body) { res.end(body); return this; },
    });
    return;
  }

  /* Everything else is a file, with /thing meaning /thing/index.html. */
  const safe = normalize(path).replace(/^(\.\.[/\\])+/, '');
  let file = join(ROOT, safe);
  try {
    if ((await stat(file)).isDirectory()) file = join(file, 'index.html');
  } catch {
    file = join(ROOT, safe.replace(/\/$/, ''), 'index.html');
  }
  try {
    const body = await readFile(file);
    res.setHeader('Content-Type', TYPES[extname(file)] || 'application/octet-stream');
    /* So an edit shows up on reload rather than three reloads later. */
    res.setHeader('Cache-Control', 'no-store');
    res.end(body);
  } catch {
    /* The same page Vercel serves for an unmatched path, so a 404 can be
       looked at locally rather than only in production. */
    res.statusCode = 404;
    res.setHeader('Content-Type', TYPES['.html']);
    res.setHeader('Cache-Control', 'no-store');
    try {
      res.end(await readFile(join(ROOT, '404.html')));
    } catch {
      res.end('Not found: ' + path);
    }
  }
}).listen(PORT, () => console.log(`rost.fyi on http://localhost:${PORT}  (/r/<id> runs the function)`));
