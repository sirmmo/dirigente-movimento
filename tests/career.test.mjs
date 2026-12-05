// The career: every day loads its timetable, the bot plays it to the end without leaving trains
// stuck, the star thresholds rise, levels open in order.
import test from 'node:test';
import assert from 'node:assert/strict';
import { game, dayOf } from './load.mjs';

test('the career: levels in order, each day once, thresholds that rise', async () => {
  const { G } = await game();
  assert.equal(G.levels[0].unlock, 0);
  const seen = new Set();
  for (const L of G.levels) {
    assert.ok(L.days.length >= 2);
    for (const d of L.days) { assert.ok(!seen.has(d)); seen.add(d); }
  }
  for (const d of G.days) {
    assert.ok(seen.has(d.id), `${d.id} is in a level`);
    assert.ok(d.stars[0] < d.stars[1] && d.stars[1] < d.stars[2], d.id);
    assert.ok(d.end > d.start);
  }
});

test('every day: the bot plays it to the end', async () => {
  const { G } = await game();
  for (const d of G.days) {
    const { E, net, opts } = await dayOf(d.id);
    const st = E.newShift(net, { seed: `career-${d.id}`, ...opts });
    assert.ok(st.tt.length >= 8, `${d.id}: ${st.tt.length} trains`);
    st.auto = true;
    E.run(net, st, st.t1 - st.t0 + 1);
    assert.ok(st.end, d.id);
    assert.ok(st.stats.trains >= st.tt.length * 0.5, `${d.id}: ${st.stats.trains} of ${st.tt.length}`);
    assert.ok(Number.isFinite(st.end.score));
  }
});

test('disturbances: fog slows everything, the strike cancels regionals, a switch breaks at +20', async () => {
  const fog = await dayOf('pianoro-nebbia');
  const st = fog.E.newShift(fog.net, { seed: 'fog', ...fog.opts });
  fog.E.run(fog.net, st, 5);
  assert.ok(st.mods.speed < 1);
  const strike = await dayOf('tiburtina-sciopero');
  const s2 = strike.E.newShift(strike.net, { seed: 'strike', ...strike.opts });
  strike.E.run(strike.net, s2, 5);
  assert.ok(s2.stats.cancelled > 3);
  const sw = await dayOf('san-ruffillo-guasto');
  const s3 = sw.E.newShift(sw.net, { seed: 'switch', ...sw.opts });
  sw.E.run(sw.net, s3, 20 * 60 + 5);
  assert.equal(Object.values(s3.il.points).filter((p) => p.failed).length, 1);
});

test('a career day replays to the same fingerprint', async () => {
  const { E, net, opts } = await dayOf('rogoredo-punta');
  const st = E.newShift(net, { seed: 'replay', ...opts });
  E.run(net, st, 400);
  for (const c of E.decide(net, st)) E.command(net, st, c);
  E.command(net, st, { t: 'auto', on: true });
  E.run(net, st, 900);
  const again = E.load(net, JSON.parse(JSON.stringify(E.save(st))), opts);
  assert.equal(E.fingerprint(again), E.fingerprint(st));
});

test('New York runs on the real GTFS timetables, with the operators named', async () => {
  const { opts } = await dayOf('penn-mattina');
  assert.ok(opts.trains.length > 300);
  const ops = new Set(opts.trains.map((t) => t.brand));
  assert.deepEqual([...ops].sort(), ['LIRR']);
  assert.ok(opts.trains.every((t) => t.src === 'gtfs'));
});

test('the FL1 line: Monterotondo-Mentana and Fara Sabina-Montelibretti, where half the FL1 trains turn back', async () => {
  const { G } = await game();
  const L = G.levels.find((x) => x.id === 'fl1');
  assert.ok(L && G.levels.indexOf(L) === G.levels.findIndex((x) => x.id === 'san-ruffillo') + 1, 'after San Ruffillo');
  for (const d of L.days) assert.ok(L.stations.includes(G.days.find((x) => x.id === d).station), d);
  const { E, net, opts } = await dayOf('fara-sabina-mattina');
  const st = E.newShift(net, { seed: 'fl1', ...opts });
  st.auto = true;
  E.run(net, st, st.t1 - st.t0 + 1);
  const turned = st.done.filter((r) => r.how === 'turned');
  assert.ok(turned.length >= 2, `${turned.length} turned`);
  assert.ok(turned.every((r) => r.dest === 'Fara Sabina-Montelibretti'));
  assert.ok(st.done.some((r) => r.origin === 'Fara Sabina-Montelibretti' && r.departed !== null), 'a turned train left for Fiumicino');
});
