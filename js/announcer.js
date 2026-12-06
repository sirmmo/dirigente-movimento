// The station's announcer: what it says, and when. Arrivals ("in arrivo al binario..."), departures,
// delays and platform changes at the station the player runs, in each country's own manner:
// the Italian formula of Binario XVI's announcer ("Si avvisano i signori passeggeri...") at the
// Italian stations, a plain, factual English at New York's and at London's (the British way:
// "platform", the 24-hour clock, "the 08:12 service to..."), the SNCF's French at Paris ("Le train
// ... à destination de ... partira voie ...") and Deutsche Bahn's German at Berlin ("Gleis 5,
// Einfahrt ..."). The voice and the chime are Binario XVI's (js/xvi-sound.js); this file only
// decides the announcements, from the shift's state, once each, and never changes the state.
//
//   const a = createAnnouncer({ lang: 'fr' })        // 'it' (default), 'us', 'gb', 'fr', 'de'
//   const a = createAnnouncer({ english: true })     // New York, as before: the same as lang 'us'
//   a.check(st, expected) -> [{ key, args, id, voice?, lang }]   // the new announcements, oldest first
// key: the announcement in the player's language (Italian or English, for the subtitles); voice:
// the text spoken, in the station's language, when it is neither (French and German).
// expected: Map(timetable id -> platform) from the station view (the route set ahead of a train).
import { hhmm } from '../vendor/opensignalbox/src/timetable.js';

const clock12 = (s) => { const m = Math.round(s / 60); const h = Math.floor(m / 60) % 24; return `${h % 12 || 12}:${String(m % 60).padStart(2, '0')}`; };

// The clock as each station says it: "8:12" in New York, "08:12" in London and Italy, "8 h 12"
// in Paris, "8 Uhr 12" in Berlin.
const CLOCK = {
  us: clock12,
  gb: hhmm,
  it: hhmm,
  fr: (s) => { const m = Math.round(s / 60); return `${Math.floor(m / 60) % 24} h ${String(m % 60).padStart(2, '0')}`; },
  de: (s) => { const m = Math.round(s / 60); return `${Math.floor(m / 60) % 24} Uhr ${String(m % 60).padStart(2, '0')}`; },
};
const PREFIX = { it: 'announce.', us: 'announce.us_', gb: 'announce.gb_', fr: 'announce.fr_', de: 'announce.de_' };
/** The language a station's announcer speaks, from its bundle's country (and New York's right-hand running). */
export function announcerLang(country = '', running = 'left') {
  const c = String(country).toUpperCase();
  if (c === 'US') return 'us';
  if (c === 'GB' || c === 'UK') return 'gb';
  if (c === 'FR') return 'fr';
  if (c === 'DE' || c === 'AT') return 'de';
  if (c === 'IT') return 'it';
  return running === 'right' ? 'us' : 'it';
}
/** The speech-synthesis language of an announcer language. */
export const VOICE_LANG = { it: 'it-IT', us: 'en-US', gb: 'en-GB', fr: 'fr-FR', de: 'de-DE' };

export function createAnnouncer(opts = {}) {
  const said = new Set();
  const lang = opts.lang || (opts.english ? 'us' : 'it');
  const pre = PREFIX[lang] || PREFIX.it;
  const clock = CLOCK[lang] || hhmm;
  // French and German are spoken from their own texts (voice.*); the subtitle is the key's.
  const own = lang === 'fr' || lang === 'de';
  function args(x, extra = {}) {
    const due = x.dep ?? x.arr;
    // A train named by its line and time (Berlin's "RE3 0812"): said by its line, "RE 3".
    const byLine = /^([A-Z]+)\s?(\d*) \d{4}$/.exec(String(x.num));
    const train = byLine ? '' : x.brand || '';
    const number = byLine ? `${byLine[1]} ${byLine[2]}`.trim() : x.num;
    // time: as the announcer says it; clock: 08:12, for the subtitles in the player's language.
    return { train, number, time: clock(due), clock: hhmm(due), dest: x.dest || '', origin: x.origin || '', route: x.route || '', ...extra };
  }
  function check(st, expected = new Map()) {
    const out = [];
    const once = (id, key, a) => {
      if (said.has(id)) return;
      said.add(id);
      const o = { id, key: pre + key, args: a, lang };
      if (own) o.voice = `voice.${lang}_${key}`;
      out.push(o);
    };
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
  return { check, said, lang };
}
