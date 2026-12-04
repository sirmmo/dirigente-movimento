// The departures and arrivals boards: amber dots on black, drawn on a canvas with the dot font of
// Binario XVI (js/board.js there, by the same author, GPL-3.0-or-later; original 5x7 glyphs, not a
// copy of any real board's lettering). Rows: time, train, destination (or origin), delay,
// platform, notes. A row whose platform changed shows it in green; a late train's delay in red.

// 5×7 glyphs, one string of 7 rows of 5 bits per character.
const GLYPHS = {
  A: '01110 10001 10001 11111 10001 10001 10001', B: '11110 10001 10001 11110 10001 10001 11110',
  C: '01110 10001 10000 10000 10000 10001 01110', D: '11110 10001 10001 10001 10001 10001 11110',
  E: '11111 10000 10000 11110 10000 10000 11111', F: '11111 10000 10000 11110 10000 10000 10000',
  G: '01110 10001 10000 10111 10001 10001 01111', H: '10001 10001 10001 11111 10001 10001 10001',
  I: '01110 00100 00100 00100 00100 00100 01110', J: '00111 00010 00010 00010 00010 10010 01100',
  K: '10001 10010 10100 11000 10100 10010 10001', L: '10000 10000 10000 10000 10000 10000 11111',
  M: '10001 11011 10101 10101 10001 10001 10001', N: '10001 11001 10101 10011 10001 10001 10001',
  O: '01110 10001 10001 10001 10001 10001 01110', P: '11110 10001 10001 11110 10000 10000 10000',
  Q: '01110 10001 10001 10001 10101 10010 01101', R: '11110 10001 10001 11110 10100 10010 10001',
  S: '01111 10000 10000 01110 00001 00001 11110', T: '11111 00100 00100 00100 00100 00100 00100',
  U: '10001 10001 10001 10001 10001 10001 01110', V: '10001 10001 10001 10001 10001 01010 00100',
  W: '10001 10001 10001 10101 10101 10101 01010', X: '10001 10001 01010 00100 01010 10001 10001',
  Y: '10001 10001 01010 00100 00100 00100 00100', Z: '11111 00001 00010 00100 01000 10000 11111',
  0: '01110 10001 10011 10101 11001 10001 01110', 1: '00100 01100 00100 00100 00100 00100 01110',
  2: '01110 10001 00001 00010 00100 01000 11111', 3: '11111 00010 00100 00010 00001 10001 01110',
  4: '00010 00110 01010 10010 11111 00010 00010', 5: '11111 10000 11110 00001 00001 10001 01110',
  6: '00110 01000 10000 11110 10001 10001 01110', 7: '11111 00001 00010 00100 01000 01000 01000',
  8: '01110 10001 10001 01110 10001 10001 01110', 9: '01110 10001 10001 01111 00001 00010 01100',
  ' ': '00000 00000 00000 00000 00000 00000 00000', ':': '00000 01100 01100 00000 01100 01100 00000',
  '.': '00000 00000 00000 00000 00000 01100 01100', '-': '00000 00000 00000 11111 00000 00000 00000',
  '+': '00000 00100 00100 11111 00100 00100 00000', '/': '00001 00010 00010 00100 01000 01000 10000',
  "'": '00100 00100 01000 00000 00000 00000 00000', ',': '00000 00000 00000 00000 01100 00100 01000',
  '!': '00100 00100 00100 00100 00100 00000 00100', '>': '01000 00100 00010 00001 00010 00100 01000',
  '(': '00010 00100 01000 01000 01000 00100 00010', ')': '01000 00100 00010 00010 00010 00100 01000',
  '&': '01100 10010 10100 01000 10101 10010 01101', '?': '01110 10001 00001 00010 00100 00000 00100',
};
const PLAIN = { À: 'A', Á: 'A', È: 'E', É: 'E', Ì: 'I', Ò: 'O', Ó: 'O', Ù: 'U', '′': "'", '·': '.' };

/** Draws `text` in dots at (x, y), one dot `d` pixels, gap 1 px between columns of a glyph. */
export function dots(ctx, text, x, y, d, on = '#ffc82a', off = 'rgba(255,200,42,0.07)', maxChars = 99) {
  const step = d + Math.max(1, Math.round(d / 3));
  let cx = x;
  const s = String(text).toUpperCase().slice(0, maxChars);
  for (const raw of s) {
    const ch = PLAIN[raw] || raw;
    const g = (GLYPHS[ch] || GLYPHS['?']).split(' ');
    for (let r = 0; r < 7; r++) {
      for (let c = 0; c < 5; c++) {
        ctx.fillStyle = g[r][c] === '1' ? on : off;
        ctx.fillRect(cx + c * step, y + r * step, d, d);
      }
    }
    cx += 6 * step;
  }
  return cx - x;
}
export const glyphWidth = (d) => 6 * (d + Math.max(1, Math.round(d / 3)));

/**
 * A board on a canvas: `rows` [{ time, train, place, delay, platform, info, changed, hot }],
 * `heads` the column titles, `opts.compact` for a phone, `opts.rows` how many rows fit at most.
 */
export function drawBoard(canvas, rows, heads, opts = {}) {
  const ctx = canvas.getContext('2d');
  const dpr = window.devicePixelRatio || 1;
  const W = Math.round(canvas.clientWidth * dpr); const H = Math.round(canvas.clientHeight * dpr);
  if (!W || !H) return;
  if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
  ctx.fillStyle = '#07070a';
  ctx.fillRect(0, 0, W, H);
  const cols = opts.compact
    ? [['time', 5], ['train', 6], ['place', 12], ['delay', 3], ['platform', 3]]
    : [['time', 5], ['train', 8], ['place', 15], ['delay', 3], ['platform', 4], ['info', 9]];
  const chars = cols.reduce((s, c) => s + c[1] + 1, 0);
  const d = Math.max(1, Math.floor(W / (chars * 6 * 1.34)));
  const step = d + Math.max(1, Math.round(d / 3));
  const lineH = 9 * step;
  const maxRows = Math.max(2, Math.floor((H - lineH * 1.6) / lineH));
  const gw = glyphWidth(d);
  let y = Math.round(step * 1.2);
  let x = Math.round(step);
  ctx.fillStyle = '#16130a';
  ctx.fillRect(0, 0, W, lineH + step);
  for (const [k, n] of cols) { dots(ctx, heads[k] || '', x, y, d, '#ff9a2a', 'rgba(255,154,42,0.05)', n); x += (n + 1) * gw; }
  y += lineH + step;
  for (const r of rows.slice(0, maxRows)) {
    x = Math.round(step);
    if (r.hot) { ctx.fillStyle = 'rgba(255,200,42,0.10)'; ctx.fillRect(0, y - step, W, lineH); }
    for (const [k, n] of cols) {
      const v = r[k] ?? '';
      const col = k === 'delay' && v ? '#ff7a3a' : k === 'platform' && r.changed ? '#7affd0' : k === 'info' && r.infoHot ? '#ffe05a' : '#ffc82a';
      dots(ctx, v, x, y, d, col, 'rgba(255,200,42,0.06)', n);
      x += (n + 1) * gw;
    }
    y += lineH;
  }
  // The empty rows, dark dots.
  while (y + lineH < H) {
    x = Math.round(step);
    for (const [, n] of cols) { dots(ctx, '', x, y, d, '#ffc82a', 'rgba(255,200,42,0.06)', n); x += (n + 1) * gw; }
    y += lineH;
  }
}

/** A short line of dot text (the clock) filling the canvas height. */
export function drawDots(canvas, text, on = '#ffc82a') {
  const ctx = canvas.getContext('2d');
  const dpr = window.devicePixelRatio || 1;
  const W = Math.round(canvas.clientWidth * dpr); const H = Math.round(canvas.clientHeight * dpr);
  if (!W || !H) return;
  if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
  ctx.fillStyle = '#07070a'; ctx.fillRect(0, 0, W, H);
  const d = Math.max(1, Math.floor(Math.min(H / (7 * 1.34 + 1.5), W / (text.length * 6 * 1.34 + 2))));
  const step = d + Math.max(1, Math.round(d / 3));
  const w = text.length * 6 * step;
  dots(ctx, text, Math.round((W - w) / 2), Math.round((H - 7 * step) / 2), d, on, 'rgba(255,200,42,0.07)');
}
