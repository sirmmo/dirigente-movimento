// The living station: every bundle has its scene; the panels are tidy (no lines over each other);
// the trains are of their real types and as long as the simulation's; the crowds and the announcer
// only watch the shift (its fingerprint is the same with them or without); day and night follow
// the clock.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT, game, dayOf, read } from './load.mjs';
import { makeNetwork } from '../vendor/opensignalbox/src/network.js';
import { consist, typeOf } from '../vendor/opensignalbox/src/consist.js';
import { createCrowd } from '../vendor/opensignalbox/src/crowd.js';
import { fingerprint } from '../vendor/opensignalbox/src/fingerprint.js';
import { livery } from '../js/liveries.js';
import { createAnnouncer } from '../js/announcer.js';
import { sunLight } from '../js/daylight.js';

const bundle = (id) => JSON.parse(readFileSync(join(ROOT, `stations/${id}.json`), 'utf8'));
const BIG = ['bologna-centrale', 'milano-centrale', 'ny-penn', 'grand-central'];

function overlaps(b) {
  const segs = [];
  for (const [id, pts] of Object.entries(b.schematic.e)) for (let i = 1; i < pts.length; i++) segs.push([Number(id), pts[i - 1], pts[i]]);
  const E = new Map(b.edges.map((e) => [e.id, e]));
  const joined = (a, c) => { const A = E.get(a); const C = E.get(c); return A.a === C.a || A.a === C.b || A.b === C.a || A.b === C.b; };
  let n = 0; let crossings = 0;
  for (let i = 0; i < segs.length; i++) for (let j = i + 1; j < segs.length; j++) {
    const [ea, p1, p2] = segs[i]; const [eb, q1, q2] = segs[j];
    if (ea === eb || joined(ea, eb)) continue;
    if (p1[1] === p2[1] && q1[1] === q2[1] && p1[1] === q1[1]) {
      const lo = Math.max(Math.min(p1[0], p2[0]), Math.min(q1[0], q2[0])); const hi = Math.min(Math.max(p1[0], p2[0]), Math.max(q1[0], q2[0]));
      if (hi - lo > 0.5) n++;
      continue;
    }
    const d = (a, b2, c) => (b2[0] - a[0]) * (c[1] - a[1]) - (b2[1] - a[1]) * (c[0] - a[0]);
    const d1 = d(q1, q2, p1); const d2 = d(q1, q2, p2); const d3 = d(p1, p2, q1); const d4 = d(p1, p2, q2);
    if (((d1 > 0 && d2 < 0) || (d1 < 0 && d2 > 0)) && ((d3 > 0 && d4 < 0) || (d3 < 0 && d4 > 0))) crossings++;
  }
  return { overlaps: n, crossings };
}

test('every station has its scene: platforms, buildings, roofs, roads; small', () => {
  const index = JSON.parse(readFileSync(join(ROOT, 'stations/index.json'), 'utf8'));
  for (const s of index) {
    const b = bundle(s.id);
    assert.equal(b.scene.v, 1, s.id);
    assert.ok(b.scene.platforms.length >= 1, s.id);
    assert.ok(JSON.stringify(b).length < 300 * 1024, `${s.id}: a small bundle`);
  }
  for (const id of BIG) {
    const sc = bundle(id).scene;
    assert.ok(sc.buildings.length > 40, `${id}: buildings around`);
    assert.ok(sc.buildings.some((o) => o.k === 's'), `${id}: a station building`);
    assert.ok(sc.roads.length > 10, `${id}: roads`);
  }
  assert.ok(bundle('milano-centrale').scene.roofs.length > 0, 'the train shed');
});

test('the levels below ground are cutaway bands: Bologna 16-19, Grand Central\'s lower levels', () => {
  const b = bundle('bologna-centrale');
  const net = makeNetwork(b, { approach: 1500 });
  assert.equal(b.scene.levels.length, 1);
  const band = new Set(b.scene.levels[0].edges);
  for (const r of ['16', '17', '18', '19']) assert.ok(net.platformByRef.get(r).edges.every((e) => band.has(e)), r);
  assert.ok(!net.platformByRef.get('1').edges.some((e) => band.has(e)));
  assert.ok(bundle('grand-central').scene.levels.length >= 2, 'the lower level and Madison');
});

test('the panels are tidy: no lines drawn over each other, few crossings', () => {
  const before = { 'bologna-centrale': 215, 'milano-centrale': 736, 'ny-penn': 325 };
  for (const id of [...BIG, 'roma-tiburtina', 'milano-rogoredo', 'san-ruffillo', 'pianoro', 'monterotondo-mentana', 'fara-sabina-montelibretti']) {
    const q = overlaps(bundle(id));
    assert.equal(q.overlaps, 0, `${id}: ${q.overlaps} overlaps`);
    if (before[id]) assert.ok(q.crossings < before[id] / 5, `${id}: ${q.crossings} crossings`);
  }
  // Europe's capitals: none drawn over another; at St Pancras three stubs of a metre or two at
  // High Speed 1's signals touch end to end (nothing to see on the panel).
  const index = JSON.parse(readFileSync(join(ROOT, 'stations/index.json'), 'utf8'));
  for (const id of index.map((x) => x.id).filter((x) => /^(paris|london|berlin)-/.test(x))) {
    const q = overlaps(bundle(id));
    assert.ok(q.overlaps <= (id === 'london-st-pancras' ? 3 : 0), `${id}: ${q.overlaps} overlaps`);
    assert.ok(q.crossings <= 60, `${id}: ${q.crossings} crossings`);
  }
});

test('trains of their real types, exactly as long as the simulation\'s, in their liveries', async () => {
  const { G } = await game();
  const brands = new Set();
  for (const f of ['pianoro', 'san-ruffillo', 'milano-rogoredo', 'roma-tiburtina', 'bologna-centrale', 'milano-centrale', 'monterotondo-mentana', 'fara-sabina-montelibretti']) {
    for (const m of read(`plans/${f}.toml`).matchAll(/^cat = "(\w+)"\s*\nbrand = "([^"]+)"/gm)) brands.add(`${m[1]}|${m[2]}`);
  }
  assert.ok(brands.size >= 8);
  for (const k of brands) {
    const [cat, brand] = k.split('|');
    const len = G.categories[cat].len;
    const c = consist(typeOf(cat, brand, '', '1'), len);
    assert.ok(Math.abs(c.cars.reduce((a, x) => a + x.len, 0) - len) < 1e-6, k);
    assert.ok(Math.abs(c.scale - 1) <= 0.12, `${k}: ${c.type} x${c.scale}`);
    assert.ok(livery({ cat }, { brand }), `${k}: a livery`);
  }
  assert.equal(typeOf('AV', 'Saetta Rossa'), 'hs8');
  assert.equal(consist('hs8', G.categories.AV.len).cars.length, 8);
  // New York: the operators' colours, M8s on the New Haven line.
  assert.ok(livery({ cat: 'COM' }, { brand: 'LIRR' }).band && livery({ cat: 'COM' }, { brand: 'Metro-North' }).band);
  assert.equal(typeOf('COM', 'Metro-North', 'New Haven'), 'm8');
  assert.ok(Math.abs(consist('m8', G.categories.COM.len).scale - 1) < 0.05);
});

test('crowds and the announcer only watch: the same fingerprint with them or without', async () => {
  const { E, net, opts, G } = await dayOf('bologna-mattina');
  const a = E.newShift(net, { seed: 'watch', ...opts }); const b = E.newShift(net, { seed: 'watch', ...opts });
  a.auto = b.auto = true;
  const crowd = createCrowd(net, { level: () => 1 });
  const ann = createAnnouncer(); const ann2 = createAnnouncer();
  const said = []; let people = 0;
  for (let i = 0; i < 90; i++) {
    E.run(net, a, 20); E.run(net, b, 20);
    const c = crowd.at(a, a.t + 0.5); people = Math.max(people, c.n);
    const x = ann.check(a, crowd.expected(a)); const y = ann2.check(b, createCrowd(net).expected(b));
    assert.deepEqual(x, y, 'the same announcements for the same shift');
    said.push(...x);
  }
  assert.equal(fingerprint(a), fingerprint(b));
  assert.ok(people > 50, `people on the platforms: ${people}`);
  const kinds = new Set(said.map((s) => s.key));
  assert.ok(kinds.has('announce.approach') || kinds.has('announce.approach_end'), [...kinds].join(' '));
  assert.ok(kinds.has('announce.departure'));
  // Every announcement in the Italian formula, with its English subtitle.
  const it = E.texts('it'); const en = E.texts('en');
  for (const s of said) { assert.ok(!it(s.key, s.args).includes('{'), it(s.key, s.args)); assert.ok(en(s.key, s.args) !== s.key); }
  assert.match(it('announce.delay', { train: 'Regionale', number: '17501', time: '08:12', dest: 'Prato', delay: 7 }), /^Si avvisano i signori passeggeri che il treno Regionale 17501 delle ore 08:12 per Prato è in ritardo di 7 minuti/);
  void G;
});

test('New York speaks English, plainly', async () => {
  const { E, net, opts } = await dayOf('penn-mattina');
  const st = E.newShift(net, { seed: 'ny', ...opts });
  st.auto = true;
  const ann = createAnnouncer({ english: true }); const crowd = createCrowd(net);
  const said = [];
  for (let i = 0; i < 60; i++) { E.run(net, st, 30); said.push(...ann.check(st, crowd.expected(st))); }
  assert.ok(said.length > 0);
  assert.ok(said.every((s) => s.key.startsWith('announce.us_')));
  assert.match(E.texts('en')(said[0].key, said[0].args), /track|train/);
});

test('day and night follow the clock at the station', () => {
  // Bologna on an October day: night at six, day at noon, dusk after six in the evening.
  assert.equal(sunLight(44.506, 11.343, '20261020', 6 * 3600), 0);
  assert.equal(sunLight(44.506, 11.343, '20261020', 12 * 3600), 1);
  const dusk = sunLight(44.506, 11.343, '20261020', 18 * 3600 + 15 * 60);
  assert.ok(dusk > 0 && dusk < 1, `dusk ${dusk}`);
  assert.equal(sunLight(44.506, 11.343, '20261020', 21 * 3600), 0);
  // New York in December: dark by five; Ferragosto still light at eight.
  assert.equal(sunLight(40.75, -73.99, '20261209', 17 * 3600 + 30 * 60), 0);
  assert.ok(sunLight(44.506, 11.343, '20260815', 20 * 3600) > 0.3);
});
