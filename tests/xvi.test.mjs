// The code for Binario XVI: it round-trips, refuses typos, and is the same code Binario XVI reads
// (the known vectors below are in its tests too).
import test from 'node:test';
import assert from 'node:assert/strict';
import { encode, decode, destId, shiftDelays, DESTS } from '../js/xvi.js';
import { dayOf } from './load.mjs';

test('known codes (the same in Binario XVI)', () => {
  assert.equal(encode({ venezia: 12, milano: 0, torino: 63, roma: 25, napoli: 7, firenze: 40 }), 'XVI-2C0FV-4F8D8');
  assert.equal(encode({}), 'XVI-20000-000M8');
  assert.equal(encode({ roma: 30 }), 'XVI-20003-R00YR');
});

test('round trip, and typos fail (but for the check\'s one in 256)', () => {
  let passed = 0;
  for (let i = 0; i < 200; i++) {
    const d = Object.fromEntries(DESTS.map((k, j) => [k, (i * 7 + j * 13) % 64]));
    const c = encode(d);
    assert.deepEqual(decode(c), d);
    const k = 4 + (i % 11); const ch = c[k] === '-' ? 4 : k;
    const typo = c.slice(0, ch) + (c[ch] === 'Z' ? 'Y' : 'Z') + c.slice(ch + 1);
    if (decode(typo) !== null) passed++;
  }
  assert.ok(passed <= 4, `${passed} typos passed`);
  assert.equal(destId('Venezia S. Lucia'), 'venezia');
  assert.equal(destId('Roma Termini'), 'roma');
  assert.equal(destId('Prato Centrale'), null);
});

test('a Bologna Centrale shift gives a code from its high-speed trains', async () => {
  const { E, net, opts, S } = await dayOf('bologna-mattina');
  assert.equal(S.crossover, 'binario-xvi');
  const st = E.newShift(net, { seed: 'xvi', ...opts });
  st.auto = true;
  E.run(net, st, st.t1 - st.t0 + 1);
  const d = shiftDelays(st.done);
  assert.ok(Object.keys(d).length >= 4, JSON.stringify(d));
  const code = encode(d);
  const back = decode(code);
  for (const k of DESTS) assert.equal(back[k], Math.min(63, d[k] || 0));
});
