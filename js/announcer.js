// The station's announcer: what it says, and when. Arrivals ("in arrivo al binario..."), departures,
// delays and platform changes at the station the player runs, in the Italian formula of Binario
// XVI's announcer ("Si avvisano i signori passeggeri...") at the Italian stations and in a plain,
// factual English at New York's. The voice and the chime are Binario XVI's (js/xvi-sound.js);
// this file only decides the announcements, from the shift's state, once each, and never changes
// the state.
//
//   const a = createAnnouncer({ english: true })   // New York
//   a.check(st, expected) -> [{ key, args, id }]   // the new announcements, oldest first
// expected: Map(timetable id -> platform) from the station view (the route set ahead of a train).
import { hhmm } from '../vendor/opensignalbox/src/timetable.js';

const clock12 = (s) => { const m = Math.round(s / 60); const h = Math.floor(m / 60) % 24; return `${h % 12 || 12}:${String(m % 60).padStart(2, '0')}`; };

export function createAnnouncer(opts = {}) {
  const said = new Set();
  const en = !!opts.english;
  const pre = en ? 'announce.us_' : 'announce.';
  function args(x, extra = {}) {
    const due = x.dep ?? x.arr;
    return { train: x.brand || '', number: x.num, time: en ? clock12(due) : hhmm(due), dest: x.dest || '', origin: x.origin || '', route: x.route || '', ...extra };
  }
  function check(st, expected = new Map()) {
    const out = [];
    const once = (id, key, a) => { if (said.has(id)) return; said.add(id); out.push({ id, key: pre + key, args: a }); };
    const trainOf = new Map(st.trains.map((tr) => [tr.tt, tr]));
    for (const x of st.tt) {
      if (x.stop === false || x.cat === 'MERCI' || x.state === 'cancelled') continue;
      const due = x.dep ?? x.arr;
      if (due === null || due === undefined || due > st.t + 25 * 60 || (x.departed !== undefined)) continue;
      const tr = trainOf.get(x.id);
      const planned = x.plat?.[0] !== undefined ? String(x.plat[0]) : null;
      const exp = x.platform !== undefined ? String(x.platform) : expected.get(x.id) ?? null;
      // Delays, announced once a train is due within the quarter of an hour and five minutes late or more.
      const late = x.arrived === undefined ? Math.round((x.delay0 || 0) / 60) : 0;
      if (late >= 5 && x.from && due <= st.t + 15 * 60 && x.arrived === undefined) once(`${x.id}|delay`, 'delay', args(x, { delay: late }));
      // A platform change: the route set for it leads elsewhere.
      if (planned && exp && exp !== planned && x.arrived === undefined) once(`${x.id}|platform`, x.dep !== null ? 'platform' : 'platform_arr', args(x, { platform: exp, old_platform: planned }));
      // Arriving: once its route into the platform is set.
      if (tr && x.from && x.arrived === undefined && expected.has(x.id)) once(`${x.id}|approach`, x.dep !== null ? 'approach' : 'approach_end', args(x, { platform: expected.get(x.id) }));
      // Leaving: its stop over.
      if (tr && x.dep !== null && tr.state === 'ready' && tr.plat !== null && !tr.hold) once(`${x.id}|departure`, 'departure', args(x, { platform: tr.plat }));
    }
    return out;
  }
  return { check, said };
}
