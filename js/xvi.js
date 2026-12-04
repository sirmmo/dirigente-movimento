// The code for Binario XVI (https://ingmmo.com/binario-xvi/): at the end of a shift at Bologna
// Centrale, the delays the high-speed trains left with, by destination, in a short code that
// Binario XVI's title menu takes ("Codice del dirigente"); that run's board starts from them.
// The same few lines live in Binario XVI's js/dirigente.js; the tests of both games check it.
//
//   payload: version (4 bits) + six delays, one per destination (6 bits each, minutes 0..63)
//   + a check (8 bits, FNV-1a of the payload) = 48 bits, written in Crockford's base 32 as
//   "XVI-" and two groups of five characters.
export const DESTS = ['venezia', 'milano', 'torino', 'roma', 'napoli', 'firenze'];
const ALPHA = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';

/** Which of Binario XVI's destinations a train's destination is (or null). */
export function destId(name) {
  const s = String(name || '').toLowerCase();
  return DESTS.find((d) => s.includes(d)) || null;
}

const check = (bits) => {
  let h = 0x811c9dc5;
  for (const b of bits) h = Math.imul(h ^ b, 0x01000193) >>> 0;
  return h & 0xff;
};

/** The code for delays { venezia: 12, roma: 25, ... } (minutes; missing ones are 0). */
export function encode(delays) {
  const bits = [];
  const push = (v, n) => { for (let i = n - 1; i >= 0; i--) bits.push((v >> i) & 1); };
  push(1, 4);
  for (const d of DESTS) push(Math.max(0, Math.min(63, Math.round(delays[d] || 0))), 6);
  push(check(bits), 8);
  let s = '';
  for (let i = 0; i < bits.length; i += 5) {
    let v = 0;
    for (let k = 0; k < 5; k++) v = (v << 1) | (bits[i + k] ?? 0);
    s += ALPHA[v];
  }
  return `XVI-${s.slice(0, 5)}-${s.slice(5, 10)}`;
}

/** The delays in a code, or null when it is not one (typos, a wrong check). */
export function decode(code) {
  const clean = String(code || '').toUpperCase().replace(/^XVI/, '').replace(/[^0-9A-Z]/g, '').replace(/O/g, '0').replace(/[IL]/g, '1');
  if (clean.length !== 10) return null;
  const bits = [];
  for (const c of clean) {
    const v = ALPHA.indexOf(c);
    if (v < 0) return null;
    for (let i = 4; i >= 0; i--) bits.push((v >> i) & 1);
  }
  const read = (from, n) => bits.slice(from, from + n).reduce((a, b) => a * 2 + b, 0);
  if (read(0, 4) !== 1) return null;
  if (read(40, 8) !== check(bits.slice(0, 40))) return null;
  const out = {};
  DESTS.forEach((d, i) => { out[d] = read(4 + i * 6, 6); });
  return out;
}

/** From a finished shift's trains (st.done): each destination's worst departure delay among high-speed trains. */
export function shiftDelays(done) {
  const out = {};
  for (const r of done) {
    if (r.cat !== 'AV' || r.depLate === null || r.depLate === undefined) continue;
    const d = destId(r.dest);
    if (!d) continue;
    out[d] = Math.max(out[d] || 0, Math.round(r.depLate / 60));
  }
  return out;
}
