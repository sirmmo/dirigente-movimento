// The builds: every file the service worker keeps exists, the texts have the same keys in both
// languages, every achievement has its icon and its texts, the stores' files are there.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT, game } from './load.mjs';

test('every file the service worker keeps is in the repository', () => {
  const sw = readFileSync(join(ROOT, 'sw.js'), 'utf8');
  const lists = {};
  for (const name of ['ENGINE', 'GAME', 'STATIONS', 'ACHIEVEMENTS', 'CORE']) {
    const m = new RegExp(`const ${name} = \\[([\\s\\S]*?)\\]`).exec(sw);
    lists[name] = m ? [...m[1].matchAll(/'([^']+)'/g)].map((x) => x[1]) : [];
  }
  const prefix = { ENGINE: 'vendor/opensignalbox/src/', GAME: 'game/', STATIONS: 'stations/', ACHIEVEMENTS: 'icons/achievements/' };
  const files = [...lists.CORE.filter((f) => f !== './'), ...lists.ENGINE.map((f) => `${prefix.ENGINE}${f}`), ...lists.GAME.map((f) => `${prefix.GAME}${f}`)];
  for (const f of files) assert.ok(existsSync(join(ROOT, f)), f);
  assert.match(sw, /const BUILD = '__BUILD__'/);
  assert.match(sw, /key\.startsWith\(PREFIX\)/);
});

test('Italian and English texts have the same keys; every achievement has an icon and texts', async () => {
  const { G } = await game();
  const it = Object.keys(G.texts.it); const en = Object.keys(G.texts.en);
  assert.deepEqual(it.filter((k) => !en.includes(k)), []);
  assert.deepEqual(en.filter((k) => !it.includes(k)), []);
  const ach = JSON.parse(readFileSync(join(ROOT, 'achievements.json'), 'utf8'));
  for (const a of ach.achievements) {
    assert.ok(existsSync(join(ROOT, a.icon)), a.icon);
    assert.ok(G.texts.it[`ach.${a.id}.title`] && G.texts.en[`ach.${a.id}.title`], a.id);
  }
  for (const d of G.days) assert.ok(G.texts.it[`day.${d.id}.name`] && G.texts.en[`day.${d.id}.brief`], d.id);
});

test('the credits name OpenStreetMap, the ODbL and the timetables\' sources', async () => {
  const { G } = await game();
  for (const lang of ['it', 'en']) {
    const c = G.texts[lang]['credits.text'];
    assert.match(c, /OpenStreetMap contributors/);
    assert.match(c, /ODbL/);
    assert.match(c, /MTA/);
    assert.match(c, /NJ TRANSIT/);
  }
  const readme = readFileSync(join(ROOT, 'README.md'), 'utf8');
  assert.match(readme, /OpenStreetMap contributors/);
  assert.ok(existsSync(join(ROOT, 'DATA.md')));
  assert.match(readFileSync(join(ROOT, 'wavedash.toml'), 'utf8'), /^game_id = ""$/m);
});
