// Builds the app's icons (icons/*.png) and the achievements' icons (icons/achievements/*.png,
// 256 x 256), drawn in code: the panel's colours, a track with a switch and a signal lamp; each
// achievement a round enamel badge with its sign.
//   node tools/build-icons.mjs
import { mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { write, blank } from './lib/png.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const hex = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16), 255];
const set = (img, x, y, c) => { if (x >= 0 && y >= 0 && x < img.width && y < img.height) img.data.set(c, (y * img.width + x) * 4); };
function rect(img, x, y, w, h, col) { const c = hex(col); for (let j = Math.round(y); j < Math.round(y + h); j++) for (let i = Math.round(x); i < Math.round(x + w); i++) set(img, i, j, c); }
function disc(img, cx, cy, r, col) { const c = hex(col); for (let y = Math.floor(cy - r); y <= cy + r; y++) for (let x = Math.floor(cx - r); x <= cx + r; x++) if ((x + 0.5 - cx) ** 2 + (y + 0.5 - cy) ** 2 <= r * r) set(img, x, y, c); }
function ring(img, cx, cy, r, w, col) { const c = hex(col); for (let y = Math.floor(cy - r); y <= cy + r; y++) for (let x = Math.floor(cx - r); x <= cx + r; x++) { const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy); if (d <= r && d >= r - w) set(img, x, y, c); } }
function line(img, x0, y0, x1, y1, w, col) {
  const c = hex(col); const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0));
  for (let i = 0; i <= n; i++) { const x = x0 + (x1 - x0) * i / n; const y = y0 + (y1 - y0) * i / n; for (let dy = -w / 2; dy < w / 2; dy++) for (let dx = -w / 2; dx < w / 2; dx++) set(img, Math.round(x + dx), Math.round(y + dy), c); }
}
function star(img, cx, cy, r, col) {
  const c = hex(col); const pts = [];
  for (let k = 0; k < 10; k++) { const a = -Math.PI / 2 + k * Math.PI / 5; const rr = k % 2 ? r * 0.45 : r; pts.push([cx + Math.cos(a) * rr, cy + Math.sin(a) * rr]); }
  for (let y = Math.floor(cy - r); y <= cy + r; y++) for (let x = Math.floor(cx - r); x <= cx + r; x++) {
    let inside = false;
    for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) { const [xi, yi] = pts[i]; const [xj, yj] = pts[j]; if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside; }
    if (inside) set(img, x, y, c);
  }
}

/** The app icon: the panel's tile, a track that splits at a switch, a signal at clear. */
function appIcon(n, pad = 0) {
  const img = blank(n, n);
  rect(img, 0, 0, n, n, '#16201c');
  const p = pad; const s = (n - 2 * p) / 64;
  rect(img, p, p, n - 2 * p, n - 2 * p, '#26352e');
  for (let k = 0; k < 64; k += 8) { rect(img, p + k * s, p, Math.max(1, s * 0.4), n - 2 * p, '#1f2b26'); rect(img, p, p + k * s, n - 2 * p, Math.max(1, s * 0.4), '#1f2b26'); }
  line(img, p + 6 * s, p + 40 * s, p + 58 * s, p + 40 * s, 5 * s, '#ece6d2');
  line(img, p + 22 * s, p + 40 * s, p + 34 * s, p + 26 * s, 5 * s, '#f2c84b');
  line(img, p + 34 * s, p + 26 * s, p + 58 * s, p + 26 * s, 5 * s, '#f2c84b');
  line(img, p + 44 * s, p + 40 * s, p + 58 * s, p + 40 * s, 5 * s, '#ff4d3d');
  rect(img, p + 30 * s, p + 10 * s, 2 * s, 14 * s, '#9a9583');
  disc(img, p + 31 * s, p + 12 * s, 5 * s, '#47e07a');
  return img;
}

const BADGES = {
  'primo-turno': ['#2f7bd6', (i) => { line(i, 70, 150, 186, 150, 14, '#ece6d2'); disc(i, 128, 96, 26, '#47e07a'); rect(i, 124, 110, 8, 40, '#9a9583'); }],
  'tre-stelle': ['#e99a12', (i) => { star(i, 78, 136, 30, '#fff3c4'); star(i, 128, 104, 38, '#fff3c4'); star(i, 178, 136, 30, '#fff3c4'); }],
  promosso: ['#5b3fb0', (i) => { for (const y of [150, 124, 98]) { line(i, 90, y + 20, 128, y - 4, 14, '#f2c84b'); line(i, 128, y - 4, 166, y + 20, 14, '#f2c84b'); } }],
  coincidenze: ['#2aa36b', (i) => { line(i, 60, 100, 196, 100, 12, '#ece6d2'); line(i, 60, 160, 196, 160, 12, '#ece6d2'); line(i, 128, 100, 128, 160, 10, '#f2c84b'); disc(i, 128, 100, 12, '#f2c84b'); disc(i, 128, 160, 12, '#f2c84b'); }],
  nebbia: ['#5a6b74', (i) => { for (const [y, x0] of [[90, 60], [120, 80], [150, 54], [180, 90]]) line(i, x0, y, x0 + 110, y, 12, '#d8e0e4'); }],
  ferragosto: ['#e0562c', (i) => { disc(i, 128, 112, 40, '#ffd34a'); for (let k = 0; k < 12; k++) { const a = k * Math.PI / 6; line(i, 128 + Math.cos(a) * 52, 112 + Math.sin(a) * 52, 128 + Math.cos(a) * 66, 112 + Math.sin(a) * 66, 8, '#ffd34a'); } line(i, 60, 182, 196, 182, 10, '#ece6d2'); }],
  sciopero: ['#8a2a36', (i) => { line(i, 70, 128, 186, 128, 16, '#ece6d2'); line(i, 84, 84, 172, 172, 18, '#ff4d3d'); line(i, 172, 84, 84, 172, 18, '#ff4d3d'); }],
  'senza-ordini': ['#2b5d8a', (i) => { rect(i, 86, 70, 84, 112, '#ece6d2'); for (const y of [92, 112, 132]) rect(i, 98, y, 60, 6, '#8a8a8a'); line(i, 70, 70, 186, 186, 16, '#ff4d3d'); }],
  puntuale: ['#1f7a63', (i) => { ring(i, 128, 128, 66, 12, '#ece6d2'); line(i, 128, 128, 128, 82, 10, '#ece6d2'); line(i, 128, 128, 162, 128, 10, '#f2c84b'); disc(i, 128, 128, 10, '#ece6d2'); }],
  'tutto-a-mano': ['#6b4a2a', (i) => { rect(i, 104, 70, 48, 90, '#d9c9a8'); disc(i, 128, 168, 30, '#d9c9a8'); rect(i, 112, 50, 32, 30, '#c7b089'); disc(i, 128, 60, 14, '#ff4d3d'); }],
  'new-york': ['#1d2f5a', (i) => { for (const [x, h] of [[64, 70], [92, 110], [120, 150], [150, 96], [178, 124]]) rect(i, x, 196 - h, 22, h, '#ece6d2'); rect(i, 126, 36, 10, 14, '#ece6d2'); }],
  'binario-xvi': ['#1f3f9a', (i) => { rect(i, 52, 88, 152, 80, '#f0ebe0'); rect(i, 58, 94, 140, 68, '#1f3f9a'); const X = [[0, 0], [1, 1], [2, 2], [3, 3], [4, 4], [4, 0], [3, 1], [1, 3], [0, 4]]; for (const [a, b] of X) rect(i, 70 + a * 8, 106 + b * 9, 8, 9, '#ffcd3a'); for (const [a, b] of [[0, 0], [0, 1], [0, 2], [1, 3], [2, 4], [3, 3], [4, 2], [4, 1], [4, 0]]) rect(i, 116 + a * 8, 106 + b * 9, 8, 9, '#ffcd3a'); rect(i, 162, 106, 24, 8, '#ffcd3a'); rect(i, 170, 106, 8, 45, '#ffcd3a'); rect(i, 162, 143, 24, 8, '#ffcd3a'); }],
  'capo-impianto': ['#7a5a1a', (i) => { for (let k = 0; k < 7; k++) line(i, 70, 70 + k * 18, 186, 70 + k * 18, 6, k % 2 ? '#f2c84b' : '#ece6d2'); rect(i, 60, 60, 136, 10, '#c9b98a'); }],
  sandbox: ['#2f6f9a', (i) => { ring(i, 128, 128, 70, 10, '#ece6d2'); line(i, 58, 128, 198, 128, 8, '#ece6d2'); line(i, 128, 58, 128, 198, 8, '#ece6d2'); disc(i, 150, 108, 14, '#ff4d3d'); }],
};

function badge(col, draw) {
  const img = blank(256, 256);
  disc(img, 128, 128, 124, '#0b100e');
  disc(img, 128, 128, 116, col);
  ring(img, 128, 128, 116, 8, '#ece6d2');
  draw(img);
  // Transparent corners.
  for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) if ((x + 0.5 - 128) ** 2 + (y + 0.5 - 128) ** 2 > 124 * 124) img.data.set([0, 0, 0, 0], (y * 256 + x) * 4);
  return img;
}

mkdirSync(join(ROOT, 'icons/achievements'), { recursive: true });
write(join(ROOT, 'icons/icon-192.png'), appIcon(192));
write(join(ROOT, 'icons/icon-512.png'), appIcon(512));
write(join(ROOT, 'icons/maskable-512.png'), appIcon(512, 64));
write(join(ROOT, 'icons/apple-touch-icon.png'), appIcon(180));
write(join(ROOT, 'icons/favicon-32.png'), appIcon(32));
for (const [id, [col, draw]] of Object.entries(BADGES)) write(join(ROOT, `icons/achievements/${id}.png`), badge(col, draw));
console.log('icons written');
