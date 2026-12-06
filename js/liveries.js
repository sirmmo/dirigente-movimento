// The trains' colours in the station view: liveries for the game's fictional Italian brands
// (never a real operator's), New York's trains in their operators' general colours only
// (stainless steel with a coloured band, no logos, no names on them), and Europe's capitals' in
// their services' general colours (below: no logos, no lettering). The kinds of train and their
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
// Europe's capitals: the services' general colours only, as anyone on the platform would describe
// them (no logos, no names or markings drawn on the trains). Paris and Berlin by the services their
// open timetables name; London's trains carry the game's generic descriptions (its timetables are
// generated), coloured after the main lines' usual trains.
const EU = {
  // France
  'TGV INOUI': { body: '#e4e7ea', roof: '#9aa1a8', stripe: '#33415c', nose: '#4a5a78', band: 'rgba(51,65,92,0.85)' },
  OUIGO: { body: '#eef3f6', roof: '#a1abb2', stripe: '#00a1de', nose: '#e5007d', band: 'rgba(0,161,222,0.85)' },
  Lyria: { body: '#e8e9eb', roof: '#9da2a7', stripe: '#b3121b', nose: '#2c2f35' },
  ICE: { body: '#f2f2ef', roof: '#a3a8ac', stripe: '#d0101b', nose: '#2b2e33', band: 'rgba(208,16,27,0.9)' },
  'Intercités': { body: '#e9edf0', roof: '#8d959b', stripe: '#1e5d8c', loco: '#3c4a57', band: 'rgba(30,93,140,0.8)' },
  'Intercités de nuit': { body: '#2f3f57', roof: '#6d7782', stripe: '#c9d3dd', loco: '#3c4a57' },
  TER: { body: '#e6e9eb', roof: '#87909a', stripe: '#5a6b7c', nose: '#3e4c5a', band: 'rgba(90,107,124,0.8)' },
  // Île-de-France: silver and dark blue, the line's colour as the stripe.
  'Transilien H': { body: '#dde1e5', roof: '#8a9197', stripe: '#6e491e', nose: '#2a3a5c' },
  'Transilien K': { body: '#dde1e5', roof: '#8a9197', stripe: '#6e6e00', nose: '#2a3a5c' },
  'Transilien P': { body: '#dde1e5', roof: '#8a9197', stripe: '#f05a00', nose: '#2a3a5c' },
  'Transilien R': { body: '#dde1e5', roof: '#8a9197', stripe: '#f28cb9', nose: '#2a3a5c' },
  'Transilien N': { body: '#dde1e5', roof: '#8a9197', stripe: '#00a092', nose: '#2a3a5c' },
  'Transilien J': { body: '#dde1e5', roof: '#8a9197', stripe: '#cfcf00', nose: '#2a3a5c' },
  'Transilien L': { body: '#dde1e5', roof: '#8a9197', stripe: '#c27bb3', nose: '#2a3a5c' },
  'Transilien U': { body: '#dde1e5', roof: '#8a9197', stripe: '#a50034', nose: '#2a3a5c' },
  // Germany: long-distance white with a red band, regional red, the S-Bahn red and ochre.
  IC: { body: '#f2f2ef', roof: '#a3a8ac', stripe: '#d0101b', loco: '#c8101e', band: 'rgba(208,16,27,0.9)' },
  EC: { body: '#f2f2ef', roof: '#a3a8ac', stripe: '#d0101b', loco: '#c8101e', band: 'rgba(208,16,27,0.9)' },
  RE: { body: '#c8101e', roof: '#7d8085', stripe: '#f0f0ee', nose: '#3a3c40' },
  RB: { body: '#c8101e', roof: '#7d8085', stripe: '#f0f0ee', nose: '#3a3c40' },
  FEX: { body: '#c8101e', roof: '#7d8085', stripe: '#f0f0ee', nose: '#3a3c40' },
  'S-Bahn': { body: '#e2b23a', roof: '#6e5a3a', stripe: '#9b1c20', nose: '#9b1c20', band: 'rgba(155,28,32,0.95)' },
  FlixTrain: { body: '#7ac943', roof: '#5f6b5a', stripe: '#f39200', loco: '#7ac943' },
  Nightjet: { body: '#1f2a44', roof: '#555d6b', stripe: '#c9a86a', loco: '#c8101e' },
  // London (generic descriptions).
  'Intercity East Coast': { body: '#f1f1f1', roof: '#9ea4a8', stripe: '#c0141e', nose: '#2c2c2e', band: 'rgba(192,20,30,0.85)' },
  'Intercity West Coast': { body: '#0b4954', roof: '#5f6d70', stripe: '#e9e9e4', nose: '#0b4954' },
  'Intercity Great Western': { body: '#0f4d3f', roof: '#59665f', stripe: '#e5e1d3', nose: '#0f4d3f' },
  'Intercity Midland': { body: '#4c2e6b', roof: '#6c6575', stripe: '#e8e4ee', nose: '#4c2e6b' },
  'Intercity Anglia': { body: '#e9ecef', roof: '#8f969c', stripe: '#3c6fb6', nose: '#2b2f36' },
  'Intercity South West': { body: '#d9dde2', roof: '#868d94', stripe: '#1f3d78', nose: '#b2232c' },
  International: { body: '#eceef0', roof: '#9aa0a6', stripe: '#f0c419', nose: '#1d2a48', band: 'rgba(29,42,72,0.85)' },
  'High Speed': { body: '#1d3a5c', roof: '#5c6670', stripe: '#c9d2da', nose: '#1d3a5c' },
  'Airport Express': { body: '#e8e8ea', roof: '#8e949a', stripe: '#c4122f', nose: '#2b2e33' },
  Thameslink: { body: '#eef0f2', roof: '#8c9298', stripe: '#d4157e', nose: '#2e2f33' },
  Suburban: { body: '#d9dde2', roof: '#868d94', stripe: '#1f5aa0', nose: '#20252b' },
  'Suburban South': { body: '#e5ebe6', roof: '#869089', stripe: '#3a8f4d', nose: '#20252b' },
  'Suburban South West': { body: '#d9dde2', roof: '#868d94', stripe: '#b2232c', nose: '#1f3d78' },
  'Suburban South East': { body: '#e8e9ea', roof: '#878d93', stripe: '#1e4f8f', nose: '#f2c400' },
  'Suburban West': { body: '#d9dde2', roof: '#868d94', stripe: '#6b2c91', nose: '#20252b' },
  'Suburban North': { body: '#dfe2e6', roof: '#868d94', stripe: '#f08a00', nose: '#20252b' },
  Regional: { body: '#e3e6e9', roof: '#858c93', stripe: '#43566b', nose: '#2b3138' },
};

/** The livery of a train: its brand's (the Italian ones by the start of the brand's name). */
export function livery(tr, row) {
  const brand = row?.brand || '';
  if (NY[brand]) return { ...NY[brand], ...(/diesel/.test(row?.__type || '') ? DIESEL : {}) };
  if (EU[brand]) return EU[brand];
  if (/^Transilien /.test(brand)) return EU['Transilien H'];
  const key = Object.keys(IT).sort((a, b) => b.length - a.length).find((k) => brand.startsWith(k));
  if (key) return IT[key];
  if (tr.cat === 'MERCI') return IT.Merci;
  return null;
}
