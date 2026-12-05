// The trains' colours in the station view: liveries for the game's fictional Italian brands
// (never a real operator's), and New York's trains in their operators' general colours only
// (stainless steel with a coloured band, no logos, no names on them). The kinds of train and their
// lengths are the engine's (vendor/opensignalbox/src/consist.js).
const IT = {
  'Saetta Rossa': { body: '#c8231f', roof: '#5c6166', stripe: '#f4f1ea', nose: '#1d1f22', window: 'rgba(25,25,30,0.85)' },
  'Saetta Argento': { body: '#c9ccd0', roof: '#7d8388', stripe: '#3a3f46', nose: '#3a3f46', band: null },
  'Lampo Blu': { body: '#f0efe9', roof: '#8a9197', stripe: '#2a5aa8', loco: '#2a5aa8' },
  Regionale: { body: '#f1f2ee', roof: '#7f8a82', stripe: '#1f8a4c', nose: '#1f8a4c', band: 'rgba(31,138,76,0.85)' },
  'Regionale Veloce': { body: '#f1f2ee', roof: '#7f8a82', stripe: '#1f8a4c', nose: '#c8231f', band: 'rgba(31,138,76,0.85)' },
  Suburbano: { body: '#ecedef', roof: '#858b90', stripe: '#2f8a6a', nose: '#2f8a6a' },
  'Navetta Aeroporto': { body: '#e9ecef', roof: '#808890', stripe: '#d35a1e', nose: '#d35a1e' },
  Merci: { body: '#8b5636', wagon2: '#6f7377', roof: '#5f4430', loco: '#d1a22b' },
};
const NY = {
  LIRR: { body: '#c6cbd0', roof: '#a3a9ae', stripe: '#3b5aa6', band: 'rgba(59,90,166,0.8)', nose: '#3b5aa6' },
  'Metro-North': { body: '#c6cbd0', roof: '#a3a9ae', stripe: '#b8282e', band: 'rgba(184,40,46,0.75)', nose: '#b8282e' },
  'NJ TRANSIT': { body: '#c6cbd0', roof: '#a3a9ae', stripe: '#e66a1f', band: 'rgba(230,106,31,0.8)', nose: '#3a5aa0' },
};
const DIESEL = { body: '#b9bec3', roof: '#8f969c', stripe: '#2c3036', loco: '#3a4048' };

/** The livery of a train: its brand's (the Italian ones by the start of the brand's name). */
export function livery(tr, row) {
  const brand = row?.brand || '';
  if (NY[brand]) return { ...NY[brand], ...(/diesel/.test(row?.__type || '') ? DIESEL : {}) };
  const key = Object.keys(IT).sort((a, b) => b.length - a.length).find((k) => brand.startsWith(k));
  if (key) return IT[key];
  if (tr.cat === 'MERCI') return IT.Merci;
  return null;
}
