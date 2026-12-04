// Builds the curated station bundles: node tools/build-stations.mjs [id ...] [--fetch]
// For each station in stations/stations.toml: the Overpass answer from data/osm/<osm>.json (or,
// with --fetch, asked of Overpass once, politely, and cached there), built into a bundle by the
// engine's importer (vendor/opensignalbox/src/bundle.js) and written to stations/<id>.json, with
// stations/index.json listing them all with their data-quality report.
// Overpass needs the network: run it in Docker with --network host.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { parseToml } from '../vendor/opensignalbox/src/toml.js';
import { stationQuery, overpass } from '../vendor/opensignalbox/src/osm.js';
import { buildStation } from '../vendor/opensignalbox/src/bundle.js';

const root = new URL('..', import.meta.url).pathname;
const args = process.argv.slice(2);
const fetchMissing = args.includes('--fetch');
const only = args.filter((a) => !a.startsWith('--'));
const { value } = parseToml(readFileSync(`${root}stations/stations.toml`, 'utf8'), 'stations.toml');
const index = [];
for (const s of value.station) {
  const cache = `${root}data/osm/${s.osm || s.id}.json`;
  if (only.length && !only.includes(s.id)) {
    if (existsSync(`${root}stations/${s.id}.json`)) { const b = JSON.parse(readFileSync(`${root}stations/${s.id}.json`, 'utf8')); index.push(entry(s, b)); }
    continue;
  }
  if (!existsSync(cache)) {
    if (!fetchMissing) { console.error(`${s.id}: no ${cache} (run with --fetch)`); continue; }
    console.log(`${s.id}: asking Overpass...`);
    const json = await overpass(stationQuery(s.lat, s.lon, s.radius), { retries: 6, wait: 8000, onRetry: (i, w) => console.log(`  busy, again in ${w / 1000} s`) });
    writeFileSync(cache, JSON.stringify(json));
    await new Promise((r) => setTimeout(r, 5000));
  }
  const json = JSON.parse(readFileSync(cache, 'utf8'));
  const spec = { ...s, platformRadius: s.platform_radius ?? 450, lines: (s.line || []).map((l) => ({ ...l })) };
  const b = buildStation(json, spec);
  writeFileSync(`${root}stations/${s.id}.json`, JSON.stringify(b));
  const q = b.quality;
  console.log(`${s.id}: grade ${q.grade}, ${q.platforms} platforms, ${q.points} points, ${q.signals} signals (${q.signalsReal} from OSM), ${q.lines} lines, ${Math.round(JSON.stringify(b).length / 1024)} KB`);
  for (const L of b.lines) console.log(`   ${L.id} ${L.bearing}° ${L.portals.length} tracks: ${L.name}${L.dest ? ` -> ${L.dest}` : ''}`);
  if (q.notes.length) console.log(`   notes: ${q.notes.join('; ')}`);
  index.push(entry(s, b));
}
function entry(s, b) {
  return { id: s.id, name: s.name, city: s.city, country: s.country, lat: s.lat, lon: s.lon, platforms: b.platforms.map((p) => p.ref), quality: b.quality, timestamp: b.osm.timestamp };
}
if (!only.length || index.length) writeFileSync(`${root}stations/index.json`, JSON.stringify(index, null, 1));
