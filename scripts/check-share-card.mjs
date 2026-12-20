/**
 * Render the share card in the shapes it actually has to survive.
 *
 * The card is drawn from whatever somebody typed into their profile, and
 * the failure mode is silent: a card that overflows or throws becomes a
 * blank preview in a chat thread, and the crawler caches that. None of
 * these need a database or a network.
 *
 *   node scripts/check-share-card.mjs          check them
 *   node scripts/check-share-card.mjs --write  and save the PNGs to /tmp
 */
import satori from 'satori';
import { Resvg } from '@resvg/resvg-js';
import { readFileSync, writeFileSync } from 'node:fs';
import { card } from '../api/og.mjs';

const at = (f) => new URL('../assets/fonts/' + f, import.meta.url);
const fonts = [
  { name: 'Space Grotesk', data: readFileSync(at('SpaceGrotesk_700Bold.ttf')), weight: 700, style: 'normal' },
  { name: 'Inter', data: readFileSync(at('Inter_500Medium.ttf')), weight: 500, style: 'normal' },
];

const wave = Array.from({ length: 40 }, (_, i) => 5 + Math.round(25 * Math.abs(Math.sin(i / 3))));
const CASES = {
  'ordinary':        { name: 'David', line: 'sent a voice note', avatar: null, waveform: wave },
  'long name':       { name: 'Bartholomew Fitzgerald-Wainwright', line: 'sent a voice note', avatar: null, waveform: wave },
  'long title':      { name: 'Maya', line: 'The worst flat viewing I have ever been to in my whole life and I have seen some things', avatar: null, waveform: wave },
  'no avatar':       { name: 'Jess', line: 'sent a voice note', avatar: null, waveform: wave },
  'no waveform':     { name: 'Sam', line: 'sent a voice note', avatar: null, waveform: [] },
  'flat waveform':   { name: 'Alex', line: 'sent a voice note', avatar: null, waveform: new Array(40).fill(0) },
  'accents + emoji': { name: 'Zoë 🎤', line: 'sent a voice note', avatar: null, waveform: wave },
  'one character':   { name: 'A', line: 'sent a voice note', avatar: null, waveform: wave },
  'empty name':      { name: '', line: 'sent a voice note', avatar: null, waveform: wave },
};

/* Enough PNG reading to answer one question: what colour is this pixel.
   resvg hands back a real PNG, so this inflates the IDAT and undoes the
   per-row filters rather than guessing. */
async function rowPixels(png, y) {
  const { inflateSync } = await import('node:zlib');
  let i = 8, w = 0, h = 0, idat = [];
  while (i < png.length) {
    const len = png.readUInt32BE(i);
    const type = png.toString('ascii', i + 4, i + 8);
    if (type === 'IHDR') { w = png.readUInt32BE(i + 8); h = png.readUInt32BE(i + 12); }
    if (type === 'IDAT') idat.push(png.subarray(i + 8, i + 8 + len));
    i += len + 12;
  }
  const raw = inflateSync(Buffer.concat(idat));
  const bpp = 4, stride = w * bpp + 1;
  const prev = Buffer.alloc(w * bpp);
  let line = Buffer.alloc(w * bpp);
  for (let r = 0; r <= y; r++) {
    const f = raw[r * stride];
    const cur = Buffer.from(raw.subarray(r * stride + 1, r * stride + 1 + w * bpp));
    for (let x = 0; x < w * bpp; x++) {
      const a = x >= bpp ? cur[x - bpp] : 0, b = prev[x], c = x >= bpp ? prev[x - bpp] : 0;
      if (f === 1) cur[x] = (cur[x] + a) & 255;
      else if (f === 2) cur[x] = (cur[x] + b) & 255;
      else if (f === 3) cur[x] = (cur[x] + ((a + b) >> 1)) & 255;
      else if (f === 4) {
        const p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c);
        cur[x] = (cur[x] + (pa <= pb && pa <= pc ? a : pb <= pc ? b : c)) & 255;
      }
    }
    prev.set(cur); line = cur;
  }
  const out = [];
  for (let x = 0; x < w; x++) out.push([line[x * 4], line[x * 4 + 1], line[x * 4 + 2]]);
  return out;
}

/* The card's ground is #040B0A. Anything meaningfully lighter is content. */
const isNotBackground = ([r, g, b]) => r + g + b > 40;

const write = process.argv.includes('--write');
let failed = 0;

for (const [label, props] of Object.entries(CASES)) {
  try {
    const svg = await satori(card(props), { width: 1200, height: 630, fonts });
    const png = new Resvg(svg, { fitTo: { mode: 'width', value: 1200 } }).render().asPng();
    if (png.length < 5000) throw new Error('suspiciously small, probably blank');

    /* Rendering without throwing is not the same as rendering correctly.
       A long name used to wrap, overflow its row and squeeze the portrait
       to a sliver, and every one of those cases passed as "ok" because
       satori was perfectly happy to draw it. So: look at the pixels.

       The portrait sits at x 64..214, y 64..214. Its middle row must be
       the portrait for most of its width, whether that is a photograph or
       the lime square with an initial in it. */
    const { width, height } = png.length ? { width: 1200, height: 630 } : {};
    const row = await rowPixels(png, 139);               // middle of the portrait
    const solid = row.slice(70, 210).filter(isNotBackground).length;
    if (solid < 110) throw new Error(`portrait collapsed: only ${solid}/140px of it survived`);

    if (write) writeFileSync('/tmp/card-' + label.replace(/\W+/g, '-') + '.png', png);
    console.log('  ok      %s (%d KB, portrait %dpx)', label.padEnd(16), Math.round(png.length / 1024), solid);
  } catch (err) {
    failed++;
    console.log('  FAILED  %s %s', label.padEnd(16), err.message.slice(0, 80));
  }
}

console.log(failed ? `\n${failed} shape(s) would produce a broken preview.` : '\nEvery shape renders.');
process.exit(failed ? 1 : 0);
