// Europe's capitals: Berlin Hauptbahnhof on two levels with the S-Bahn on the Stadtbahn, the six
// Paris termini without the RER, London's termini; their real timetables (Paris and Berlin, open
// GTFS) sorted into kinds of train by line and platform; the career's stage after New York; the
// announcer in French, German and British English.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT, game, dayOf, read } from './load.mjs';
import { makeNetwork } from '../vendor/opensignalbox/src/network.js';
import { createAnnouncer, announcerLang } from '../js/announcer.js';
import { livery } from '../js/liveries.js';

const bundle = (id) => JSON.parse(readFileSync(join(ROOT, `stations/${id}.json`), 'utf8'));
const PARIS = ['paris-nord', 'paris-est', 'paris-lyon', 'paris-austerlitz', 'paris-montparnasse', 'paris-saint-lazare'];
export const LONDON = JSON.parse(readFileSync(join(ROOT, 'stations/index.json'), 'utf8')).filter((s) => s.id.startsWith('london-')).map((s) => s.id);

test('Berlin Hauptbahnhof: the Stadtbahn on top with the S-Bahn, the tunnel below in a band of its own', () => {
  const b = bundle('berlin-hbf');
  assert.equal(b.running, 'right');
  assert.equal(b.country, 'DE');
  const net = makeNetwork(b, { approach: 1500 });
  const refs = net.platforms.map((p) => p.ref);
  for (const r of ['1', '2', '3', '4', '5', '6', '7', '8', '11', '12', '13', '14', '15', '16']) assert.ok(refs.includes(r), r);
  assert.ok(!refs.includes('22'), 'the S21 tunnel is not this station\'s');
  for (const r of ['1', '8', '11', '14']) assert.ok(net.platformByRef.get(r).len > 350, `${r}: a whole platform`);
  const band = new Set(b.scene.levels[0].edges);
  for (const r of ['1', '4', '8']) assert.ok(net.platformByRef.get(r).edges.every((e) => band.has(e)), `${r} below`);
  assert.ok(!net.platformByRef.get('11').edges.some((e) => band.has(e)));
  // The S-Bahn's lines reach only 15 and 16; the main lines never do.
  const sb = net.lines.filter((L) => /S-Bahn/.test(L.dest));
  assert.equal(sb.length, 2);
  for (const L of sb) assert.deepEqual([...net.reach.toPlatforms.get(L.id)].sort(), ['15', '16']);
  for (const L of net.lines.filter((x) => !/S-Bahn/.test(x.dest))) assert.ok(![...net.reach.toPlatforms.get(L.id)].some((r) => r === '15' || r === '16'), L.dest);
});

test('Paris: six termini, keeping left, without the RER\'s underground platforms', () => {
  for (const id of PARIS) {
    const b = bundle(id);
    assert.equal(b.country, 'FR'); assert.equal(b.running, 'left');
    assert.ok(b.platforms.length >= 14, `${id}: ${b.platforms.length}`);
    assert.equal(b.scene.levels.length, 0, `${id}: no level below ground`);
    assert.ok(b.scene.roofs.length > 0, `${id}: its train shed`);
  }
  const nord = bundle('paris-nord').platforms.map((p) => p.ref);
  for (const r of ['41', '42', '43', '44']) assert.ok(!nord.includes(r), `the RER's voie ${r}`);
  assert.ok(bundle('paris-lyon').platforms.some((p) => p.ref === 'A'), 'Hall 1\'s lettered tracks');
});

test('London: the termini keep left; no Underground, no Elizabeth line', () => {
  assert.ok(LONDON.length >= 6, LONDON.join(','));
  for (const id of LONDON) {
    const b = bundle(id);
    assert.equal(b.country, 'GB'); assert.equal(b.running, 'left');
    assert.ok(b.platforms.length >= 6, `${id}: ${b.platforms.length}`);
    for (const p of b.platforms) assert.ok(!/^[A-D]$/.test(p.ref) || id === 'london-st-pancras', `${id}: platform ${p.ref}`);
  }
});

test('the real timetables: Paris without the RER, kinds of train by the services the feeds name', async () => {
  const { G, E } = await game();
  for (const id of [...PARIS, 'berlin-hbf']) {
    const S = G.stations.find((s) => s.id === id);
    const net = E.station(JSON.parse(read(S.bundle)));
    const trains = await E.gtfs(S, net, read);
    assert.ok(trains.length > 80, `${id}: ${trains.length}`);
    assert.ok(trains.every((t) => t.from === null || net.lineById.get(t.from)), `${id}: every train comes by a line of the station`);
    assert.ok(trains.every((t) => !/^RER/.test(t.brand) && t.brand), `${id}: brands`);
    // A train that comes by a line leaves by one a platform joins to it.
    for (const t of trains.filter((x) => x.from && x.to)) assert.ok([...net.reach.toPlatforms.get(t.from)].some((p) => net.reach.fromPlatform.get(p)?.has(t.to)), `${id} ${t.num}`);
  }
  const { opts } = await dayOf('berlin-mattina');
  const brands = new Set(opts.trains.map((t) => t.brand));
  for (const b of ['ICE', 'RE', 'S-Bahn']) assert.ok(brands.has(b), b);
  assert.ok(opts.trains.filter((t) => t.brand === 'S-Bahn').every((t) => ['15', '16'].includes(t.plat[0])), 'the S-Bahn at 15 and 16');
  assert.ok(opts.trains.every((t) => !/^S(3|9|15) /.test(t.num)), 'the S3, S9 and S15 left out');
});

test('the career: Paris, London and Berlin after New York; a level open stays open', async () => {
  const { G } = await game();
  const ids = G.levels.map((L) => L.id);
  const ny = ids.indexOf('newyork');
  assert.deepEqual(ids.slice(ny, ny + 4), ['newyork', 'parigi', 'londra', 'berlino']);
  for (const id of ['parigi', 'londra', 'berlino']) {
    const L = G.levels.find((x) => x.id === id);
    assert.ok(L.city && L.days.length >= 2, id);
    for (const d of L.days) assert.ok((L.stations || [L.station]).includes(G.days.find((x) => x.id === d).station), d);
  }
  for (const id of ['lyon-mattina', 'nord-sciopero', 'berlin-mattina']) {
    const { E, net, opts } = await dayOf(id);
    const st = E.newShift(net, { seed: `eu-${id}`, ...opts });
    st.auto = true;
    E.run(net, st, st.t1 - st.t0 + 1);
    assert.ok(st.end && st.stats.trains >= 10, `${id}: ${st.stats.trains}`);
  }
});

test('the announcer speaks the station\'s language: French in Paris, German in Berlin, English in London', async () => {
  assert.equal(announcerLang('FR'), 'fr'); assert.equal(announcerLang('DE', 'right'), 'de');
  assert.equal(announcerLang('GB'), 'gb'); assert.equal(announcerLang('US', 'right'), 'us'); assert.equal(announcerLang('IT'), 'it');
  const { E } = await game();
  const it = E.texts('it'); const en = E.texts('en');
  for (const [lang, id] of [['fr', 'nord-sera'], ['de', 'berlin-mattina']]) {
    const { net, opts, E: E2 } = await dayOf(id);
    const st = E2.newShift(net, { seed: `ann-${lang}`, ...opts });
    st.auto = true;
    const ann = createAnnouncer({ lang });
    const said = [];
    for (let i = 0; i < 60; i++) { E2.run(net, st, 30); said.push(...ann.check(st)); }
    assert.ok(said.length > 0, lang);
    for (const s of said) {
      assert.ok(s.key.startsWith(`announce.${lang}_`) && s.voice === `voice.${lang}_${s.key.slice(`announce.${lang}_`.length)}`, s.key);
      const spoken = en(s.voice, s.args);
      assert.equal(spoken, it(s.voice, s.args), 'the same words whatever the player\'s language');
      assert.ok(!spoken.includes('{') && !it(s.key, s.args).includes('{') && !en(s.key, s.args).includes('{'));
    }
    const words = said.map((x) => en(x.voice, x.args));
    if (lang === 'fr') assert.ok(words.some((w) => /à destination de .* partira voie \w+|va partir voie \w+/.test(w)), words[0]);
    if (lang === 'de') assert.ok(words.some((w) => /^Gleis \d+, /.test(w)), words[0]);
  }
  assert.match(en('announce.gb_departure', { time: '08:12', dest: 'Brighton', platform: '4' }), /^The 08:12 service to Brighton is ready to depart from platform 4/);
  // London speaks English (the British way), with Italian subtitles for an Italian player.
  const { net, opts, E: E3 } = await dayOf('waterloo-punta');
  const st = E3.newShift(net, { seed: 'ann-gb', ...opts });
  st.auto = true;
  const ann = createAnnouncer({ lang: announcerLang(net.bundle.country, net.bundle.running) });
  const said = [];
  for (let i = 0; i < 60; i++) { E3.run(net, st, 30); said.push(...ann.check(st)); }
  assert.ok(said.length > 0 && said.every((s) => s.key.startsWith('announce.gb_') && !s.voice));
  assert.ok(said.some((s) => /platform \d+/.test(en(s.key, s.args))) && said.every((s) => !it(s.key, s.args).includes('{')));
});

test('the European liveries: general colours for every brand the stations use', async () => {
  const { G, E } = await game();
  const brands = new Set();
  for (const S of G.stations.filter((s) => /^(paris|berlin|london)-/.test(s.id))) {
    if (S.feed) { const net = E.station(JSON.parse(read(S.bundle))); for (const t of await E.gtfs(S, net, read)) brands.add(`${t.cat}|${t.brand}`); }
    for (const sv of S.plan?.services || []) brands.add(`${sv.cat}|${sv.brand}`);
  }
  assert.ok(brands.size >= 15, [...brands].join(' '));
  for (const k of brands) { const [cat, brand] = k.split('|'); assert.ok(livery({ cat }, { brand }), `${k}: a livery`); }
});
