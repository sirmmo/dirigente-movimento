// The game on its engine, for the tests: the folder game/ on vendor/opensignalbox.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { loadGame, createEngine } from '../vendor/opensignalbox/src/index.js';

export const ROOT = new URL('..', import.meta.url).pathname;
export const DIR = join(ROOT, 'game/');
let cached = null;
export async function game() {
  if (!cached) {
    const G = await loadGame((n) => readFileSync(join(DIR, n), 'utf8'));
    cached = { G, E: createEngine(G) };
  }
  return cached;
}
export const read = (p) => readFileSync(join(DIR, p), 'utf8');

/** A day's network and timetable options. */
export async function dayOf(id) {
  const { G, E } = await game();
  const day = G.days.find((d) => d.id === id);
  const S = G.stations.find((s) => s.id === day.station);
  const net = E.station(JSON.parse(read(S.bundle)));
  const opts = { day, plan: S.plan };
  if (S.feed) opts.trains = await E.gtfs(S, net, read);
  return { G, E, day, S, net, opts };
}
