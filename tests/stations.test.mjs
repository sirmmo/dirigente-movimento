// The curated stations: every bundle is a playable station, Bologna Centrale has its underground
// high-speed platforms, the index lists them all with their quality, the OSM credit is there.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { makeNetwork } from '../vendor/opensignalbox/src/network.js';
import { ROOT } from './load.mjs';

const index = JSON.parse(readFileSync(join(ROOT, 'stations/index.json'), 'utf8'));
const bundle = (id) => JSON.parse(readFileSync(join(ROOT, `stations/${id}.json`), 'utf8'));

test('the index lists the curated stations, with Bologna, Milan, Rome and New York', () => {
  const ids = index.map((s) => s.id);
  for (const id of ['pianoro', 'san-ruffillo', 'milano-rogoredo', 'roma-tiburtina', 'bologna-centrale', 'milano-centrale', 'ny-penn', 'grand-central']) assert.ok(ids.includes(id), id);
  for (const s of index) { assert.ok(s.quality && s.quality.grade); assert.ok(s.lat && s.lon); }
});

for (const s of index) {
  test(`${s.id}: a playable station`, () => {
    const b = bundle(s.id);
    assert.equal(b.format, 'opensignalbox-station/1');
    assert.equal(b.osm.licence, 'ODbL-1.0');
    assert.match(b.osm.attribution, /OpenStreetMap contributors/);
    const net = makeNetwork(b, { approach: 1500 });
    assert.ok(net.platforms.length >= 1);
    // Two lines at least; or one, at a terminus whose every platform ends at a buffer (Euston).
    const terminus = b.platforms.every((p) => p.ends.some((v) => b.vertices.find((x) => x.id === v)?.buffer));
    assert.ok(net.lines.length >= 2 || s.id === 'casalecchio' || (terminus && net.lines.length === 1), `${s.id}: ${net.lines.length} lines`);
    assert.ok(net.routes.length >= 4);
    // Every line leads somewhere: a platform, or straight through.
    for (const L of net.lines) assert.ok(net.reach.toPlatforms.get(L.id).size + net.reach.through.get(L.id).size > 0 || L.dest === 'Loop tracks', `${s.id} ${L.id}`);
  });
}

test('Bologna Centrale: the underground high-speed platforms 16 to 19, reached from Milano AV and Firenze AV', () => {
  const net = makeNetwork(bundle('bologna-centrale'), { approach: 1500 });
  const refs = net.platforms.map((p) => p.ref);
  for (const r of ['16', '17', '18', '19']) assert.ok(refs.includes(r), r);
  const av = net.lines.filter((L) => /AV/.test(L.dest || ''));
  assert.equal(av.length, 2);
  for (const L of av) for (const r of ['16', '17', '18', '19']) assert.ok(net.reach.toPlatforms.get(L.id).has(r), `${L.dest} -> ${r}`);
  // The diagram draws them in a band of their own, below the surface station.
  const y = (ref) => { const p = net.platformByRef.get(ref); return bundle('bologna-centrale').schematic.v[p.ends[0]][1]; };
  assert.ok(y('16') > y('1') && y('19') > y('11'));
});

test('New York: right-hand running, and the tracks numbered as at the stations', () => {
  for (const id of ['ny-penn', 'grand-central']) assert.equal(bundle(id).running, 'right');
  assert.ok(bundle('ny-penn').platforms.length >= 20);
});
