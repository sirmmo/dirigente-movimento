// Builds the curated station bundles: node tools/build-stations.mjs [id ...] [--fetch]
// For each station in stations/stations.toml: the Overpass answers from data/osm/<osm>.json (the
// tracks) and data/osm/<osm>.around.json (the surroundings for the station view: buildings,
// canopies, roads, squares), or, with --fetch, asked of Overpass once each, politely (a generic
// User-Agent, one query at a time, a pause between them, backing off when it is busy), and cached
// there; built into a bundle by the engine's importer (vendor/opensignalbox/src/bundle.js) and
// written to stations/<id>.json, with stations/index.json listing them all with their
// data-quality report. The tracks' answer is kept as long as it is cached, so a rebuild changes
// the drawing and never the network the shifts run on.
// Overpass needs the network: run it in Docker with --network host.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { parseToml } from '../vendor/opensignalbox/src/toml.js';
import { stationQuery, surroundingsQuery, overpass } from '../vendor/opensignalbox/src/osm.js';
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
    const json = await overpass(stationQuery(s.lat, s.lon, s.radius, { lightRail: !!s.light_rail }), { retries: 6, wait: 8000, onRetry: (i, w) => console.log(`  busy, again in ${w / 1000} s`) });
    writeFileSync(cache, JSON.stringify(json));
    await new Promise((r) => setTimeout(r, 5000));
  }
  const json = JSON.parse(readFileSync(cache, 'utf8'));
  const aroundCache = `${root}data/osm/${s.osm || s.id}.around.json`;
  if (!existsSync(aroundCache) && fetchMissing) {
    console.log(`${s.id}: asking Overpass for the surroundings...`);
    const around = await overpass(surroundingsQuery(s.lat, s.lon, s.around ?? 700), { retries: 6, wait: 10000, onRetry: (i, w, e) => console.log(`  busy (${e?.message || e}), again in ${w / 1000} s`) });
    writeFileSync(aroundCache, JSON.stringify(around));
    await new Promise((r) => setTimeout(r, 8000));
  }
  const around = existsSync(aroundCache) ? JSON.parse(readFileSync(aroundCache, 'utf8')) : null;
  if (!around) console.error(`${s.id}: no ${aroundCache}, the station view will have no buildings (run with --fetch)`);
  const spec = { ...s, platformRadius: s.platform_radius ?? 450, lightRail: !!s.light_rail, dropNear: s.drop_near, trackDir: s.track_dir, platformRefs: s.platform_refs, groundLayers: s.ground_layers, aliases: s.aliases, trackRefs: s.track_refs, sameLayer: s.same_layer, lines: (s.line || []).map((l) => ({ ...l })) };
  const b = buildStation(json, spec, { around });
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
