/*!
 * The play and pause marks, so the web and the app draw the same button.
 *
 * These are Ionicons `play` and `pause` — the set the app uses, through
 * @expo/vector-icons — read out of the shipped font with opentype.js rather
 * than redrawn. The site had a bare `<polygon points="1,0 12,6 1,12"/>`,
 * which is a mathematically correct triangle and reads as a razor next to
 * the app's rounded one. The outlines below are the app's, to the curve.
 *
 * Ionicons is MIT licensed, Copyright (c) Ionic (https://ionic.io).
 *
 * The 512 canvas and the baseline are the font's. Glyph outlines sit above
 * the baseline, so these are shifted down by the descender (448) to land
 * centred in `viewBox="0 0 512 512"`.
 *
 * One file because there are two players on this site — the home page's and
 * the shared note page's — and two copies of an icon is how they stop being
 * the same icon.
 */
window.ROST_GLYPHS = {
  play:
    '<path d="M128 73Q128 73 128 73Q139 71 148 76Q152 78 276 152Q400 226 405 230' +
    'Q416 240 416 255.50Q416 271 405 281Q401 286 275.50 361Q150 436 147 437' +
    'Q126 446 108 430Q101 422 98 412Q96 407 96 256Q96 105 98 100Q101 90 108 82' +
    'Q117 74 128 73"/>',
  pause:
    '<path d="M154 82Q157 80 184.50 80Q212 80 215 82Q222 85 224 93Q224 98 224 258.50' +
    'Q224 419 222.50 422.50Q221 426 217 429L214 431L186 432Q158 432 155 431' +
    'Q149 429 146 423Q144 420 144 256Q144 92 146 89Q148 84 154 82' +
    'M297 82Q297 82 297 82Q300 80 327.50 80Q355 80 358 82Q364 84 366 89' +
    'Q368 93 368 256Q368 419 366 422Q364 428 359 430Q355 432 327.50 432' +
    'Q300 432 298 431Q290 428 289 419Q288 414 288 256Q288 98 289 93Q290 85 297 82"/>',
};

/**
 * Fills every `<svg data-glyph="play">` on the page.
 *
 * The decorative players inside the mocked-up phone screens have no script
 * of their own and no state to track — they just need the right triangle.
 */
window.ROST_GLYPHS.paint = function (root) {
  var marks = window.ROST_GLYPHS;
  (root || document).querySelectorAll('[data-glyph]').forEach(function (el) {
    el.innerHTML = marks[el.getAttribute('data-glyph')] || '';
  });
};

window.ROST_GLYPHS.paint();
document.addEventListener('DOMContentLoaded', function () { window.ROST_GLYPHS.paint(); });
