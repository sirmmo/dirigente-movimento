// Dirigente Movimento in the browser: the screens (title, career, sandbox, briefing, the shift,
// its end), the panel's input (tap a signal, then a destination; mouse, keys, touch, pinch), the
// boards, the train list, saving. The rules are the game folder (game/) on the OpenSignalbox
// engine (vendor/opensignalbox); this file shows a shift and sends it the player's commands.
import { loadGame, createEngine, buildStation } from '../vendor/opensignalbox/src/index.js';
import { createRenderer, CAT_COLORS } from '../vendor/opensignalbox/src/render.js';
import { createStationView } from '../vendor/opensignalbox/src/station.js';
import { autoPlan, hhmm } from '../vendor/opensignalbox/src/timetable.js';
import { lookAhead } from '../vendor/opensignalbox/src/trains.js';
import { overpass, stationSearchQuery, stationsAroundQuery, stationQuery, stationsFrom } from '../vendor/opensignalbox/src/osm.js';
import { drawBoard, drawDots } from './board.js';
import { encode as xviEncode, shiftDelays } from './xvi.js';
import { earned, trackAchievements } from './achievements.js';
import { livery } from './liveries.js';
import { createAnnouncer, announcerLang, VOICE_LANG } from './announcer.js';
import * as snd from './xvi-sound.js';
import { sunLight } from './daylight.js';

const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];
const store = {
  get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* private mode, or full */ } },
  del(k) { try { localStorage.removeItem(k); } catch { /* private mode */ } },
};
const KEYS = { settings: 'dm:settings', career: 'dm:career', shift: 'dm:shift', imported: 'dm:imported' };
const params = new URLSearchParams(location.search);
const phone = () => matchMedia('(max-width: 860px)').matches;
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const GAME_BASE = new URL('game/', location.href);

let E; let G; let t; let settings; let career; let index = []; let ach;
// The shift on screen.
let S = null;       // { station (game's [[station]] or sandbox), net, day, st, r (renderer), opts }
let speed = 5; let acc = 0; let lastFrame = 0; let seenLog = 0;
const ui = { origin: null, dests: new Set(), chains: new Map(), selected: null, blink: false, tab: 'trains' };
let attract = null;  // the title screen's panel, played by the bot

// ---------------------------------------------------------------------------------------------
// Boot

async function boot() {
  window.WavedashHook?.progress(0.1);
  settings = { lang: 'it', speed: 5, announcer: true, ...store.get(KEYS.settings, {}) };
  if (params.get('lang')) settings.lang = params.get('lang');
  speed = settings.speed ?? 5;
  career = migrateCareer({ best: {}, ...store.get(KEYS.career, {}) });
  const set = Object.fromEntries((params.get('set') || '').split(',').filter(Boolean).map((kv) => { const [k, v] = kv.split('='); return [k, Number.isFinite(Number(v)) ? Number(v) : v]; }));
  const [game, idx] = await Promise.all([
    loadGame(async (name) => { const r = await fetch(new URL(name, GAME_BASE)); if (!r.ok) throw new Error(`${name}: ${r.status} (ENOENT)`); return r.text(); }, { params: set }),
    fetch('stations/index.json').then((r) => r.json()),
  ]);
  window.WavedashHook?.progress(0.7);
  G = game; E = createEngine(G); index = idx;
  ach = trackAchievements(() => window.openachievements);
  applyLang();
  bindUi();
  $('#btn-continue').hidden = !store.get(KEYS.shift, null);
  show('title');
  window.WavedashHook?.ready();
  requestAnimationFrame(frame);
  exposeHook();
  startAttract();
  if (params.get('day')) openDay(params.get('day'), { seed: params.get('seed') || undefined, go: params.has('play') });
}

function applyLang() {
  t = E.texts(settings.lang);
  document.documentElement.lang = settings.lang;
  window.achText = (v) => {
    const k = `ach.${v.id}`;
    const title = t(`${k}.title`); const description = t(`${k}.desc`);
    return title === `${k}.title` ? null : { title, description };
  };
  const oa = window.openachievements;
  if (oa && oa.opts) { oa.opts.unlockedText = t('ui.ach_unlocked'); oa.opts.listTitle = t('ui.achievements'); }
  for (const el of $$('[data-t]')) el.textContent = t(el.dataset.t);
  $('#btn-lang').textContent = settings.lang === 'it' ? 'English' : 'Italiano';
  $('#sb-q').placeholder = t('ui.search_ph');
  if (S) { refreshSide(true); setHint(); viewButton(); }
  if (!$('#career').hidden) buildCareer();
  if (!$('#sandbox').hidden) buildSandbox();
}

const saveSettings = () => store.set(KEYS.settings, settings);
const saveCareer = () => store.set(KEYS.career, career);

function show(id) {
  for (const s of $$('.screen')) s.hidden = s.id !== id;
  if (id === 'career') buildCareer();
  if (id === 'sandbox') buildSandbox();
  if (id !== 'game') S && (S.paused = true);
  window.scrollTo(0, 0);
}

function bindUi() {
  $('#btn-career').onclick = () => show('career');
  $('#btn-sandbox').onclick = () => show('sandbox');
  $('#btn-continue').onclick = () => continueShift();
  $('#btn-ach').onclick = () => window.openachievements?.showList?.() ?? window.openachievements?.toggleList?.();
  $('#btn-how').onclick = () => dialog(`<h3>${esc(t('ui.how'))}</h3>${paras(t('how.text'))}<p class="note">${esc(t('ui.keys_hint'))}</p>`);
  $('#btn-credits').onclick = () => dialog(`<h3>${esc(t('ui.credits'))}</h3>${paras(t('credits.text'))}`);
  $('#btn-lang').onclick = () => { settings.lang = settings.lang === 'it' ? 'en' : 'it'; saveSettings(); applyLang(); };
  for (const b of $$('[data-go]')) b.onclick = () => show(b.dataset.go);
  $('#btn-again').onclick = () => S && openDay(S.day.id, { sandbox: S.sandbox });
  $('#btn-end-career').onclick = () => show(S?.sandbox ? 'sandbox' : 'career');
  $('#btn-save').onclick = () => downloadSave();
  $('#btn-menu').onclick = () => openMenu();
  $('#btn-view').onclick = () => toggleView();
  $('#btn-voice').onclick = () => setAnnouncer(!settings.announcer);
  $('#btn-auto').onclick = () => S && cmd({ t: 'auto', on: !S.st.auto });
  for (const b of $$('[data-speed]')) b.onclick = () => setSpeed(Number(b.dataset.speed));
  for (const b of $$('[data-tab]')) b.onclick = () => setTab(b.dataset.tab);
  $('#z-in').onclick = () => { if (S) { const r = activeView(); r.zoomAt(1.4, r.canvas.clientWidth / 2, r.canvas.clientHeight / 2); } };
  $('#z-out').onclick = () => { if (S) { const r = activeView(); r.zoomAt(1 / 1.4, r.canvas.clientWidth / 2, r.canvas.clientHeight / 2); } };
  $('#z-fit').onclick = () => { if (S) { fitViews(); S.moved = false; } };
  $('#sb-search').onsubmit = (e) => { e.preventDefault(); searchStations($('#sb-q').value.trim()); };
  bindView($('#panel'), () => S?.r);
  bindView($('#station'), () => S?.sv);
  addEventListener('keydown', onKey);
  addEventListener('resize', () => { if (!S?.r) return; layoutViews(); });
}

const paras = (s) => String(s).trim().split(/\n\s*\n/).map((p) => `<p>${esc(p)}</p>`).join('');

function dialog(html) {
  const d = $('#dlg');
  $('#dlg-body').innerHTML = html;
  for (const el of d.querySelectorAll('[data-t]')) el.textContent = t(el.dataset.t);
  d.showModal();
}

// ---------------------------------------------------------------------------------------------
// Stations and their timetables

const bundles = new Map();
async function bundleOf(station) {
  if (station.bundleData) return station.bundleData;
  if (!bundles.has(station.id)) bundles.set(station.id, await fetch(new URL(station.bundle, GAME_BASE)).then((r) => r.json()));
  return bundles.get(station.id);
}
const gtfsCache = new Map();
async function timetableOf(station, net) {
  if (station.feed) {
    if (!gtfsCache.has(station.id)) gtfsCache.set(station.id, await E.gtfs(station, net, async (p) => { const r = await fetch(new URL(p, GAME_BASE)); if (!r.ok) throw new Error(p); return r.text(); }));
    return { trains: gtfsCache.get(station.id) };
  }
  return { plan: station.plan || autoPlan(net) };
}
const stationName = (id) => index.find((s) => s.id === id)?.name || G.stations.find((s) => s.id === id)?.name || id;

// ---------------------------------------------------------------------------------------------
// The title: a station played by the bot behind the logo

async function startAttract() {
  try {
    const station = G.stations.find((s) => s.id === 'san-ruffillo') || G.stations[0];
    const net = E.station(await bundleOf(station));
    const day = { id: 'attract', station: station.id, start: 7 * 3600 + 1200, end: 12 * 3600, flags: {} };
    const st = E.newShift(net, { seed: 'attract', day, plan: station.plan });
    st.auto = true;
    E.run(net, st, 600);
    const r = createRenderer($('#title-panel'), net, { signalNames: false, label: (tr) => tr.num });
    r.fit(10);
    attract = { net, st, r, acc: 0 };
  } catch (e) { console.warn('attract:', e); }
}

// ---------------------------------------------------------------------------------------------
// The career

function levelStars(L) { return L.days.reduce((s, d) => s + (career.best[d]?.stars || 0), 0); }
// A level is open once the one before has earned its stars; or once any of its days has been
// played (so a level added to the career later never locks what a player has already reached).
function levelOpen(i) {
  if (params.has('unlock')) return true;
  if (i === 0) return true;
  if (G.levels[i].days.some((d) => career.best[d])) return true;
  return levelStars(G.levels[i - 1]) >= (G.levels[i].unlock || 0) && levelOpen(i - 1);
}
// A level's name: its own (a line of several stations), or its station's.
function levelTitle(L) { return t.has(`level_name.${L.id}`) ? t(`level_name.${L.id}`) : stationName(L.station); }
// The promotions already announced were once kept by the level's place in the career; they are
// kept by its id now, so a level added in between does not take another's.
function migrateCareer(c) {
  const before = ['pianoro', 'san-ruffillo', 'rogoredo', 'tiburtina', 'bologna', 'centrale', 'newyork'];
  for (const k of Object.keys(c)) {
    const m = /^seen-(\d+)$/.exec(k);
    if (!m) continue;
    if (before[Number(m[1])]) c[`seen-${before[Number(m[1])]}`] = true;
    delete c[k];
  }
  return c;
}
function currentRank() {
  let rank = G.levels[0].rank;
  G.levels.forEach((L, i) => { if (levelOpen(i)) rank = L.rank; });
  return rank;
}

function buildCareer() {
  $('#rank').textContent = t(`rank.${currentRank()}`);
  const box = $('#levels');
  box.replaceChildren();
  G.levels.forEach((L, i) => {
    const open = levelOpen(i);
    const el = document.createElement('div');
    el.className = `level${open ? '' : ' locked'}`;
    const need = open ? '' : `<p>${esc(t('ui.unlock_need', { stars: L.unlock, prev: levelTitle(G.levels[i - 1]) }))}</p>`;
    el.innerHTML = `<h3>${esc(levelTitle(L))} <small>${esc(t(`rank.${L.rank}`))}</small></h3><p>${esc(t(`level.${L.id}`))}</p>${need}<div class="days"></div>`;
    for (const d of L.days) {
      const day = G.days.find((x) => x.id === d);
      const b = document.createElement('button');
      b.className = 'day';
      b.disabled = !open;
      const best = career.best[d];
      const stars = '★'.repeat(best?.stars || 0) + '☆'.repeat(3 - (best?.stars || 0));
      b.innerHTML = `<span>${esc(t(`day.${d}.name`))}</span><span class="tag">${hhmm(day.start)}–${hhmm(day.end)}</span><span class="st">${stars}</span>`;
      b.onclick = () => openDay(d);
      el.querySelector('.days').append(b);
    }
    box.append(el);
  });
  drawCareerMap();
}

let careerMap = null; let worldRings = null;
async function drawCareerMap() {
  const c = $('#career-map');
  if (!careerMap) careerMap = await fetch('data/world/career-50m.json').then((r) => r.json()).catch(() => ({ countries: {} }));
  const dpr = window.devicePixelRatio || 1;
  const W = Math.round(c.clientWidth * dpr); const H = Math.round(c.clientHeight * dpr);
  c.width = W; c.height = H;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#0f1715'; ctx.fillRect(0, 0, W, H);
  // Italy in the frame; New York in an inset at the top left.
  // With Europe's capitals in the career, Italy takes the upper part and Europe a band below it.
  const europe = G.levels.some((L) => L.city);
  const HI = europe ? Math.round(H * 0.7) : H;
  const it = { lon0: 7.0, lon1: 15.2, lat0: 40.6, lat1: 46.6 };
  const kx = Math.cos(42 * Math.PI / 180);
  const sc = Math.min(W / ((it.lon1 - it.lon0) * kx), HI / (it.lat1 - it.lat0)) * 0.98;
  const ox = (W - (it.lon1 - it.lon0) * kx * sc) / 2; const oy = (HI - (it.lat1 - it.lat0) * sc) / 2;
  const P = (lon, lat) => [ox + (lon - it.lon0) * kx * sc, oy + (it.lat1 - lat) * sc];
  const drawLand = (proj, filter) => {
    for (const [name, rings] of Object.entries(careerMap.countries || {})) {
      if (!filter(name)) continue;
      ctx.fillStyle = name === 'Italy' || name === 'United States of America' ? '#26352e' : '#1b2622';
      ctx.strokeStyle = '#3a4c43'; ctx.lineWidth = dpr;
      for (const r of rings) {
        ctx.beginPath();
        for (let i = 0; i < r.length; i += 2) { const [x, y] = proj(r[i], r[i + 1]); if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y); }
        ctx.closePath(); ctx.fill(); ctx.stroke();
      }
    }
  };
  drawLand(P, (n) => n !== 'United States of America' && n !== 'Canada');
  // The inset: New York.
  const iw = W * 0.34; const ih = HI * 0.22 / (europe ? 0.85 : 1); const ix = W * 0.62; const iy = HI * 0.03;
  ctx.save();
  ctx.beginPath(); ctx.rect(ix, iy, iw, ih); ctx.clip();
  ctx.fillStyle = '#101a18'; ctx.fillRect(ix, iy, iw, ih);
  const ny = { lon0: -75.2, lon1: -72.6, lat0: 39.9, lat1: 41.6 };
  const kn = Math.cos(41 * Math.PI / 180);
  const sn = Math.min(iw / ((ny.lon1 - ny.lon0) * kn), ih / (ny.lat1 - ny.lat0));
  const PN = (lon, lat) => [ix + (lon - ny.lon0) * kn * sn, iy + (ny.lat1 - lat) * sn];
  drawLand(PN, (n) => n === 'United States of America');
  ctx.restore();
  ctx.strokeStyle = '#4a5f54'; ctx.lineWidth = 2 * dpr; ctx.strokeRect(ix, iy, iw, ih);
  ctx.fillStyle = '#9fae9f'; ctx.font = `${13 * dpr}px "Barlow Condensed", sans-serif`; ctx.textAlign = 'left';
  ctx.fillText('NEW YORK', ix + 6 * dpr, iy + ih - 6 * dpr);
  // The band below: Europe's capitals (London, Paris, Berlin), on the 1:110m map (the shipped
  // 1:50m one has only Italy's neighbours).
  const ex = W * 0.02; const ew = W * 0.96; const ey = HI + 4 * dpr; const eh = H - ey - 18 * dpr;
  const eu = { lon0: -3.2, lon1: 15.6, lat0: 47.2, lat1: 54.6 };
  const ke = Math.cos(51 * Math.PI / 180);
  const se = Math.min(ew / ((eu.lon1 - eu.lon0) * ke), eh / (eu.lat1 - eu.lat0));
  const oex = ex + (ew - (eu.lon1 - eu.lon0) * ke * se) / 2;
  const PE = (lon, lat) => [oex + (lon - eu.lon0) * ke * se, ey + (eu.lat1 - lat) * se];
  if (europe) {
    if (!worldRings) worldRings = await fetch('data/world/world-110m.json').then((r) => r.json()).then((j) => j.rings).catch(() => []);
    ctx.save();
    ctx.beginPath(); ctx.rect(ex, ey, ew, eh); ctx.clip();
    ctx.fillStyle = '#101a18'; ctx.fillRect(ex, ey, ew, eh);
    ctx.fillStyle = '#26352e'; ctx.strokeStyle = '#3a4c43'; ctx.lineWidth = dpr;
    for (const r of worldRings) {
      let inside = false;
      for (let i = 0; i < r.length && !inside; i += 2) if (r[i] > eu.lon0 - 8 && r[i] < eu.lon1 + 8 && r[i + 1] > eu.lat0 - 6 && r[i + 1] < eu.lat1 + 6) inside = true;
      if (!inside) continue;
      ctx.beginPath();
      for (let i = 0; i < r.length; i += 2) { const [x, y] = PE(r[i], r[i + 1]); if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y); }
      ctx.closePath(); ctx.fill(); ctx.stroke();
    }
    ctx.restore();
    ctx.strokeStyle = '#4a5f54'; ctx.lineWidth = 2 * dpr; ctx.strokeRect(ex, ey, ew, eh);
    ctx.fillStyle = '#9fae9f'; ctx.font = `${13 * dpr}px "Barlow Condensed", sans-serif`; ctx.textAlign = 'right';
    ctx.fillText(t('ui.europe').toUpperCase(), ex + ew - 6 * dpr, ey + eh - 6 * dpr);
    ctx.textAlign = 'left';
  }
  // The career's stations, joined in order like a line on a route map.
  const pos = (sid) => {
    const s = index.find((x) => x.id === sid);
    if (!s) return null;
    if (s.lat > 47 && s.lon > -11 && s.lon < 20) return PE(s.lon, s.lat);
    return s.lon < 0 ? PN(s.lon, s.lat) : P(s.lon, s.lat);
  };
  // A level along a line (the FL1) has a dot for each of its stations, with the level's number;
  // a city's level (Paris, London, Berlin: its `city`) one dot, at its first station.
  const pts = G.levels.flatMap((L, li) => (L.city ? [L.station] : L.stations || [L.station]).map((sid) => [L, pos(sid), sid, li])).filter(([, p]) => p);

  // Stations a few kilometres apart (Pianoro, San Ruffillo, Bologna) fan out from where they
  // are, on a leader line, so every one can be read.
  const shown = [];
  for (const [, p] of pts) {
    let q = p.slice(); let k = 0;
    while (shown.some((s) => Math.hypot(s[0] - q[0], s[1] - q[1]) < 20 * dpr) && k < 12) { k++; q = [p[0] + 22 * dpr * k * 0.7, p[1] + 22 * dpr * k]; }
    shown.push(q);
  }
  ctx.strokeStyle = '#ffb22e'; ctx.lineWidth = 3 * dpr; ctx.setLineDash([8 * dpr, 6 * dpr]);
  ctx.beginPath(); shown.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]))); ctx.stroke();
  ctx.setLineDash([]);
  ctx.strokeStyle = '#ffb22e'; ctx.lineWidth = 1.5 * dpr;
  pts.forEach(([, p], i) => { const q = shown[i]; if (q[0] !== p[0] || q[1] !== p[1]) { ctx.beginPath(); ctx.moveTo(p[0], p[1]); ctx.lineTo(q[0], q[1]); ctx.stroke(); ctx.fillStyle = '#ffb22e'; ctx.beginPath(); ctx.arc(p[0], p[1], 3 * dpr, 0, Math.PI * 2); ctx.fill(); } });
  const placed = [];
  pts.forEach(([L, p0], i) => {
    const p = shown[i];
    const open = levelOpen(G.levels.indexOf(L));
    ctx.fillStyle = open ? '#ffb22e' : '#4a564e';
    ctx.strokeStyle = '#0b100e'; ctx.lineWidth = 2 * dpr;
    ctx.beginPath(); ctx.arc(p[0], p[1], 8 * dpr, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#0b100e'; ctx.font = `700 ${11 * dpr}px "Barlow Condensed", sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(String(pts[i][3] + 1), p[0], p[1] + 0.5);
    // Labels: right of the dot (or left, at the edge), nudged down when two would touch.
    void p0;
    let ly = p[1];
    for (const q of placed) if (Math.abs(q[0] - p[0]) < 140 * dpr && Math.abs(q[1] - ly) < 18 * dpr) ly = q[1] + 18 * dpr;
    placed.push([p[0], ly]);
    ctx.fillStyle = open ? '#ece6d2' : '#7d8b7d'; ctx.textAlign = 'left'; ctx.font = `600 ${16 * dpr}px "Barlow Condensed", sans-serif`;
    const sid = pts[i][2];
    const stars = L.city ? levelStars(L) : L.days.reduce((s, d) => s + (G.days.find((x) => x.id === d)?.station === sid ? career.best[d]?.stars || 0 : 0), 0);
    const label = `${L.city ? levelTitle(L) : stationName(sid)}${stars ? `  ${'★'.repeat(Math.min(stars, 9))}` : ''}`;
    // Left of the dot when it would run off the map's right edge (a narrow phone).
    const left = p[0] + 13 * dpr + ctx.measureText(label).width > W - 4 * dpr && p[0] - 13 * dpr - ctx.measureText(label).width > 0;
    ctx.textAlign = left ? 'right' : 'left';
    ctx.fillText(label, left ? p[0] - 13 * dpr : p[0] + 13 * dpr, ly);
  });
  ctx.fillStyle = '#7d8b7d'; ctx.font = `${12 * dpr}px "Barlow Condensed", sans-serif`; ctx.textAlign = 'right'; ctx.textBaseline = 'alphabetic';
  ctx.fillText('Natural Earth · © OpenStreetMap contributors', W - 6 * dpr, H - 6 * dpr);
}

// ---------------------------------------------------------------------------------------------
// The briefing, and starting a shift

async function openDay(dayId, opts = {}) {
  const sandbox = opts.sandbox || (dayId === 'sandbox' ? S?.sandbox : null);
  const day = sandbox ? sandbox.day : G.days.find((d) => d.id === dayId);
  const station = sandbox ? sandbox.station : G.stations.find((s) => s.id === day.station);
  const net = E.station(await bundleOf(station));
  const pre = { day, station, net, sandbox };
  $('#brief-title').textContent = sandbox ? station.name : t(`day.${day.id}.name`);
  $('#brief-when').textContent = `${sandbox ? station.name : stationName(station.id)} · ${hhmm(day.start)}–${hhmm(day.end)}`;
  $('#brief-desc').innerHTML = paras(sandbox ? t('sandbox.brief') : t(`day.${day.id}.brief`));
  const q = net.bundle.quality;
  const facts = [
    t('brief.platforms', { n: net.platforms.length }), t('brief.lines', { lines: net.lines.map((L) => L.dest || L.name).join(', ') }),
    t('brief.signals', { n: q.signals, real: q.signalsReal }),
  ];
  for (const f of Object.keys(day.flags || {})) if (t.has(`flag.${f}`)) facts.push(t(`flag.${f}`));
  if (day.stars) facts.push(t('brief.stars', { a: day.stars[0], b: day.stars[1], c: day.stars[2] }));
  $('#brief-facts').innerHTML = facts.map((f) => `<li>${esc(f)}</li>`).join('');
  $('#brief-data').textContent = t(station.feed ? 'brief.data_gtfs' : 'brief.data_plan', { date: net.bundle.osm.timestamp?.slice(0, 10) || '' });
  $('#seed').value = opts.seed || `${day.id}-${Math.floor(Math.random() * 90000 + 10000)}`;
  $('#brief-back').onclick = () => show(sandbox ? 'sandbox' : 'career');
  $('#btn-start').onclick = () => startShift(pre, $('#seed').value.trim() || day.id);
  show('brief');
  const r = createRenderer($('#brief-panel'), net, { signalNames: false });
  r.fit(12); r.draw(null, {});
  if (opts.go) startShift(pre, $('#seed').value.trim());
}

async function startShift(pre, seed, saved = null) {
  const { day, station, net, sandbox } = pre;
  const tt = await timetableOf(station, net);
  const opts = { day, ...tt };
  const st = saved ? E.load(net, saved, opts) : E.newShift(net, { seed, ...opts });
  if (S?.r) S.r.canvas.onpointerdown = null;
  const r = createRenderer($('#panel'), net, { label: (tr) => tr.num, names: lineNames(net) });
  const sv = createStationView($('#station'), net, {
    label: (tr) => tr.num, tagColor: (tr) => catColor(tr.cat), font: '"Barlow Condensed", ui-sans-serif, sans-serif',
    liveries: (tr, row) => livery(tr, row), levelLabel: (L) => t('announce.level', { layer: L.layer }),
    crowdLevel: (ref, s) => crowdLevel(ref, s),
  });
  S = { day, station, net, st, r, sv, opts, sandbox, mode: settings.view || (wide() ? 'split' : 'panel'), paused: false, active: 'panel' };
  // The announcer speaks the station's language: Italian, English (New York, London), French, German.
  S.voice = announcerLang(net.bundle.country || station.country || '', net.bundle.running);
  S.english = S.voice === 'us' || S.voice === 'gb';
  S.announcer = createAnnouncer({ lang: S.voice });
  // Nothing left over from the last station's announcer.
  voiceQ.length = 0; clearTimeout(subTimer); voiceBusy = false;
  // Announce nothing about what happened before the player sat down.
  S.announcer.check(st, sv.crowd.expected(st));
  ui.origin = null; ui.dests = new Set(); ui.selected = null; seenLog = st.nlog || 0;
  $('#log').replaceChildren();
  $('#card').hidden = true;
  ach.reset();
  show('game');
  S.paused = false;
  $('#g-station').textContent = sandbox ? station.name : stationName(station.id);
  $('#g-day').textContent = sandbox ? t('ui.sandbox') : t(`day.${day.id}.name`);
  $('#g-score').textContent = Math.round(st.score.total);
  // The whole station on screen to start with (and again on resize, until the player moves it).
  if (phone() && S.mode === 'split') S.mode = 'panel';
  layoutViews(true);
  requestAnimationFrame(() => fitViews());
  setSpeed(speed);
  setTab(phone() ? 'trains' : ui.tab || 'trains');
  setAnnouncer(settings.announcer, true);
  $('#subtitle').hidden = true;
  setHint();
  refreshSide(true);
  saveShift();
}

function lineNames(net) { const o = {}; for (const L of net.lines) o[L.id] = L.dest || L.name; return o; }

function saveShift() {
  if (!S || S.st.end) return;
  store.set(KEYS.shift, { save: E.save(S.st), day: S.day.id, sandbox: S.sandbox ? { station: S.sandbox.station.bundleData ? { ...S.sandbox.station, bundleData: undefined, osmKey: S.sandbox.station.osmKey } : S.sandbox.station, day: S.sandbox.day } : null });
}

async function continueShift() {
  const saved = store.get(KEYS.shift, null);
  if (!saved) return;
  try {
    let pre;
    if (saved.sandbox) {
      const station = { ...saved.sandbox.station };
      if (station.osmKey) station.bundleData = store.get(KEYS.imported, {})[station.osmKey]?.bundle;
      const net = E.station(await bundleOf(station));
      pre = { day: saved.sandbox.day, station, net, sandbox: { station, day: saved.sandbox.day } };
    } else {
      const day = G.days.find((d) => d.id === saved.day);
      const station = G.stations.find((s) => s.id === day.station);
      pre = { day, station, net: E.station(await bundleOf(station)) };
    }
    await startShift(pre, saved.save.seed, saved.save);
  } catch (e) { console.warn(e); store.del(KEYS.shift); $('#btn-continue').hidden = true; }
}

// ---------------------------------------------------------------------------------------------
// The clock

function setSpeed(s) {
  speed = s;
  settings.speed = s; saveSettings();
  for (const b of $$('[data-speed]')) b.setAttribute('aria-pressed', String(Number(b.dataset.speed) === s));
}

let lastSave = 0;
function frame(now) {
  const dt = Math.min(0.25, (now - (lastFrame || now)) / 1000);
  lastFrame = now;
  ui.blink = Math.floor(now / 400) % 2 === 0;
  if (S && !S.paused && !S.st.end && speed > 0 && !$('#game').hidden) {
    acc += dt * speed;
    const n = Math.floor(acc);
    if (n > 0) {
      acc -= n;
      E.run(S.net, S.st, n);
      afterRun();
    }
  }
  if (S && !$('#game').hidden) {
    const look = { ...ui, names: lineNames(S.net), frac: S.paused || speed === 0 ? 1 : Math.min(1, acc), light: daylight(S), fog: fogLevel(S), crowd: true };
    if (S.mode !== 'station') S.r.draw(S.st, look);
    if (S.mode !== 'panel') S.sv.draw(S.st, look);
    drawDots($('#clock'), phone() ? clockText(S.st.t).slice(0, 5) : clockText(S.st.t));
    if (now - lastSave > 5000) { lastSave = now; saveShift(); refreshSide(); }
  }
  if (attract && !$('#title').hidden) {
    attract.acc += dt * 20;
    const n = Math.floor(attract.acc);
    if (n) { attract.acc -= n; E.run(attract.net, attract.st, n); }
    attract.r.draw(attract.st, { blink: ui.blink });
    if (attract.st.end) { attract = null; startAttract(); }
  }
  requestAnimationFrame(frame);
}

const clockText = (s) => `${String(Math.floor(s / 3600) % 24).padStart(2, '0')}:${String(Math.floor(s / 60) % 60).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;

let sideTick = 0;
function afterRun() {
  const st = S.st;
  // New messages: the log and the toasts.
  const fresh = (st.nlog || 0) - seenLog;
  if (fresh > 0) {
    const items = st.log.slice(-Math.min(fresh, st.log.length));
    seenLog = st.nlog;
    for (const m of items) onMessage(m);
  }
  $('#g-score').textContent = Math.round(st.score.total);
  $('#btn-auto').setAttribute('aria-pressed', String(!!st.auto));
  if (++sideTick % 4 === 0) refreshSide();
  ach.after(st);
  if (S.sv && S.announcer) for (const a of S.announcer.check(st, S.sv.crowd.expected(st))) queueAnnouncement(a);
  if (st.end) endShift();
}

const TOAST_KINDS = { refused: 'err', 'failed.points': 'err', 'failed.signal': 'err', 'too-short': 'err', 'skipped-stop': 'err', 'wrong-line': 'err', 'connection-missed': 'err', 'connection-kept': 'ok', 'msg.fog': 'info', 'msg.strike': 'info', 'msg.peak': 'info', 'msg.late-freight': 'info', 'msg.first-arrival': 'ok', 'msg.fog-lifts': 'info', 'cancel-delayed': 'info' };
function onMessage(m) {
  const li = document.createElement('li');
  const text = logText(m);
  li.innerHTML = `<b>${clockText(m.t).slice(0, 5)}</b> ${esc(text)}`;
  if (TOAST_KINDS[m.k] === 'err') li.className = 'warn';
  const log = $('#log');
  log.prepend(li);
  while (log.children.length > 120) log.lastChild.remove();
  if (TOAST_KINDS[m.k]) toast(text, TOAST_KINDS[m.k]);
}

function logText(m) {
  const a = { ...m.a };
  if (a.why) a.why = t(`why.${a.why}`);
  if (a.route) { const r = S.net.routeById.get(a.route); if (r) a.route = routeName(r); }
  if (a.id !== undefined && m.k.includes('signal')) a.id = a.name || a.id;
  const key = `log.${m.k}`;
  return t.has(key) ? t(key, a) : m.k;
}

let toastTimer = 0;
function toast(text, kind = 'err') {
  const el = $('#toast');
  el.textContent = text;
  el.className = `toast ${kind === 'ok' ? 'ok' : kind === 'info' ? 'info' : ''}`;
  el.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.hidden = true; }, kind === 'err' ? 4200 : 3000);
}

// ---------------------------------------------------------------------------------------------
// The panel: taps and clicks

function cmd(c) {
  const r = E.command(S.net, S.st, c);
  afterRun();
  saveShift();
  return r;
}

function routeName(r) {
  const from = S.net.sigById.get(r.from)?.name;
  return `${from} → ${destName(r.to)}`;
}
function destName(to) {
  if (to.kind === 'signal') return S.net.sigById.get(to.id)?.name;
  if (to.kind === 'line') { const v = S.net.V.get(to.id); const L = S.net.lineById.get(v?.line); return L?.dest || L?.name || t('ui.line'); }
  return t('ui.buffer');
}

/** Destinations from an origin signal: every target reachable by a chain of routes (BFS). */
function destinations(origin) {
  const chains = new Map();
  const q = [[origin, []]]; const seen = new Set([origin]);
  while (q.length) {
    const [sig, chain] = q.shift();
    if (chain.length >= 7) continue;
    for (const r of S.net.routesFrom.get(sig) || []) {
      const key = `${r.to.kind}:${r.to.id}`;
      const c = [...chain, r.id];
      if (!chains.has(key)) chains.set(key, c);
      if (r.to.kind === 'signal' && !seen.has(r.to.id)) { seen.add(r.to.id); q.push([r.to.id, c]); }
    }
  }
  return chains;
}

function selectOrigin(sid) {
  ui.origin = sid;
  ui.chains = sid ? destinations(sid) : new Map();
  ui.dests = new Set(ui.chains.keys());
  setHint();
}

function setHint() {
  if (!S) return;
  const h = $('#hint');
  if (ui.origin) h.textContent = t('hint.dest', { sig: S.net.sigById.get(ui.origin).name });
  else h.textContent = S.st.t - S.st.t0 < 240 ? t('hint.start') : '';
}

function bindView(c, getR) {
  const pts = new Map();
  let drag = null; let pinch = null;
  c.addEventListener('pointerdown', (e) => {
    c.setPointerCapture(e.pointerId);
    pts.set(e.pointerId, { x: e.offsetX, y: e.offsetY });
    if (pts.size === 2) { const [a, b] = [...pts.values()]; pinch = { d: Math.hypot(a.x - b.x, a.y - b.y) }; drag = null; } else drag = { x: e.offsetX, y: e.offsetY, moved: 0 };
  });
  c.addEventListener('pointermove', (e) => {
    if (!S || !pts.has(e.pointerId)) return;
    const p = pts.get(e.pointerId);
    if (pinch && pts.size === 2) {
      p.x = e.offsetX; p.y = e.offsetY;
      const [a, b] = [...pts.values()];
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      if (pinch.d > 0) { getR().zoomAt(d / pinch.d, (a.x + b.x) / 2, (a.y + b.y) / 2); S.moved = true; }
      pinch.d = d;
      return;
    }
    if (drag) {
      const dx = e.offsetX - drag.x; const dy = e.offsetY - drag.y;
      drag.moved += Math.abs(dx) + Math.abs(dy);
      if (drag.moved > 6) { getR().pan(dx, dy); S.moved = true; }
      drag.x = e.offsetX; drag.y = e.offsetY;
    }
  });
  const up = (e) => {
    if (!pts.has(e.pointerId)) return;
    pts.delete(e.pointerId);
    if (pts.size < 2) pinch = null;
    if (S) S.active = getR() === S.sv ? 'station' : 'panel';
    if (drag && drag.moved <= 6 && pts.size === 0) tap(e.offsetX, e.offsetY, getR());
    if (pts.size === 0) drag = null;
  };
  c.addEventListener('pointerup', up);
  c.addEventListener('pointercancel', (e) => { pts.delete(e.pointerId); drag = null; pinch = null; });
  c.addEventListener('wheel', (e) => { if (!S) return; e.preventDefault(); S.active = getR() === S.sv ? 'station' : 'panel'; getR().zoomAt(Math.exp(-e.deltaY * 0.0015), e.offsetX, e.offsetY); S.moved = true; }, { passive: false });
}

function tap(x, y, r = S?.r) {
  if (!S) return;
  hidePop();
  const h = r.hit(x, y, ui, S.st);
  // Pop-ups sit on the stage: the tapped view may be the lower half of it.
  x += r.canvas.offsetLeft; y += r.canvas.offsetTop;
  if (!h) { if (ui.origin) { selectOrigin(null); } return; }
  const key = `${h.kind}:${h.id}`;
  if (ui.origin && ui.dests.has(key)) { setRoute(ui.chains.get(key)); return; }
  if (h.kind === 'signal') {
    if (ui.origin === h.id) { selectOrigin(null); return; }
    const active = Object.keys(S.st.il.routes).find((id) => S.net.routeById.get(id).from === h.id);
    if (active && !ui.origin) { signalPop(h.id, active, x, y); return; }
    selectOrigin(h.id);
    return;
  }
  if (h.kind === 'train') { selectTrain(h.id); return; }
  if (h.kind === 'points') { pointsPop(h.id, x, y); return; }
  if (ui.origin) selectOrigin(null);
}

function setRoute(chain) {
  const r = cmd({ t: 'route', ids: chain });
  if (r.ok) { toast(t('toast.route_set', { route: chain.map((id) => routeName(S.net.routeById.get(id))).join(' · ') }), 'ok'); selectOrigin(null); }
  // A refusal is in the log and the toast already (the engine logged it).
}

function pop(html, x, y) {
  const p = $('#pop');
  p.innerHTML = html;
  p.hidden = false;
  const stage = $('#stage').getBoundingClientRect();
  const w = 230; const hgt = p.offsetHeight || 120;
  p.style.left = `${Math.max(6, Math.min(stage.width - w - 6, x + 10))}px`;
  p.style.top = `${Math.max(6, Math.min(stage.height - hgt - 6, y + 10))}px`;
  return p;
}
const hidePop = () => { $('#pop').hidden = true; };

function signalPop(sid, rid, x, y) {
  const s = S.net.sigById.get(sid);
  const r = S.net.routeById.get(rid);
  const R = S.st.il.routes[rid];
  const waiting = S.st.trains.find((tr) => tr.waitSignal === sid);
  const asp = E.aspect(S.net, S.st, sid);
  const p = pop(`<h4>${esc(t('ui.signal'))} ${esc(s.name)}</h4><p>${esc(t('pop.route', { route: routeName(r) }))}<br>${esc(t(`aspect.${asp.a}`))}${R.state === 'passed' ? ` · ${esc(t('pop.taken'))}` : ''}</p>
    <button class="small" data-a="cancel">${esc(t('ui.cancel_route'))}</button>
    ${waiting && asp.a !== 'green' ? `<button class="small" data-a="order">${esc(t('ui.order', { train: waiting.num }))}</button>` : ''}`, x, y);
  p.querySelector('[data-a="cancel"]').onclick = () => {
    const c = cmd({ t: 'cancel', id: rid });
    toast(c.ok ? t(c.delayed ? 'toast.cancel_delayed' : 'toast.cancelled') : t(`why.${c.why}`), c.ok ? (c.delayed ? 'info' : 'ok') : 'err');
    hidePop();
  };
  const o = p.querySelector('[data-a="order"]');
  if (o) o.onclick = () => { const c = cmd({ t: 'order', train: waiting.id }); toast(c.ok ? t('toast.order', { train: waiting.num }) : t(`why.${c.why}`), c.ok ? 'info' : 'err'); hidePop(); };
}

function pointsPop(vid, x, y) {
  const p = S.st.il.points[vid];
  const v = S.net.V.get(vid);
  const state = p.failed ? t('points.failed') : p.lock ? t('points.locked') : t('points.free');
  const pos = v.kind === 'switch' ? t(p.k === 0 ? 'points.normal' : 'points.reverse') : '';
  const el = pop(`<h4>${esc(t('ui.points'))} ${esc(v.ref || String(vid).slice(-4))}</h4><p>${esc(pos)} · ${esc(state)}${p.crank ? ` · ${esc(t('points.cranking'))}` : ''}</p>
    ${p.failed && !p.crank ? `<button class="small" data-a="crank">${esc(t('ui.crank'))}</button>` : ''}`, x, y);
  const b = el.querySelector('[data-a="crank"]');
  if (b) b.onclick = () => { const c = cmd({ t: 'crank', point: vid }); toast(c.ok ? t('toast.crank') : t(`why.${c.why}`), c.ok ? 'info' : 'err'); hidePop(); };
}

// ---------------------------------------------------------------------------------------------
// The side: trains, boards, log, the selected train

function setTab(tab) {
  ui.tab = tab;
  for (const b of $$('[data-tab]')) b.classList.toggle('on', b.dataset.tab === tab);
  for (const el of $$('.tab')) el.hidden = el.id !== `tab-${tab}`;
  refreshSide(true);
}

const catColor = (c) => CAT_COLORS[c] || '#567';
const SHORT = { 'TGV INOUI': 'TGV', OUIGO: 'OUI', 'Intercités': 'IC', 'Intercités de nuit': 'ICN', 'S-Bahn': 'S', FlixTrain: 'FLX', Nightjet: 'NJ', Lyria: 'TGV',
  International: 'INT', 'High Speed': 'HS', 'Airport Express': 'AX', Thameslink: 'TL', Regional: 'REG' };
const brandShort = (b, cat) => {
  if (!b) return cat;
  if (/^(LIRR|NJ TRANSIT|Metro-North)$/.test(b)) return b === 'NJ TRANSIT' ? 'NJT' : b === 'Metro-North' ? 'MNR' : 'LIRR';
  if (SHORT[b]) return SHORT[b];
  // A service's own short name (ICE, TER, RE) as it is; a Transilien line by its letter.
  if (/^[A-Z]{2,4}$/.test(b)) return b;
  const line = /^Transilien ([A-Z])$/.exec(b);
  if (line) return line[1];
  if (/^Intercity /.test(b)) return 'IC';
  if (/^Suburban/.test(b)) return 'SUB';
  return b.split(/\s+/).map((w) => w[0]).join('').toUpperCase().slice(0, 3);
};
// A train on the boards: its brand and number ("TGV 7104"), or its number alone when it names its
// line already (Berlin's "RE3 0812").
const trainLabel = (x) => (/^[A-Za-z]/.test(String(x.num)) ? String(x.num) : `${brandShort(x.brand, x.cat)} ${x.num}`);

function trainStatus(tr) {
  const x = S.st.tt.find((y) => y.id === tr.tt) || {};
  if (tr.state === 'dwell') return t('st.dwell', { plat: tr.plat, dep: x.dep !== null ? hhmm(x.dep) : '—' });
  if (tr.state === 'ready') return tr.hold ? t('st.held', { plat: tr.plat }) : tr.v > 0 ? t('st.leaving') : t('st.ready', { plat: tr.plat });
  if (tr.v === 0 && tr.waitSignal) return t('st.at_signal', { sig: S.net.sigById.get(tr.waitSignal)?.name });
  if (tr.path[tr.hi] && S.net.E.get(tr.path[tr.hi].e).virtual) return tr.stopped ? t('st.out') : t('st.approach', { line: S.net.lineById.get(x.from)?.dest || '' });
  return t('st.running', { v: Math.round(tr.v * 3.6) });
}

function refreshSide(force = false) {
  if (!S) return;
  const st = S.st;
  if (ui.tab === 'trains' || force) {
    const list = $('#trains');
    const rows = [];
    for (const tr of [...st.trains].sort((a, b) => (b.waitT - a.waitT))) {
      const x = st.tt.find((y) => y.id === tr.tt) || {};
      const late = x.arr !== null && x.arrived === undefined ? Math.round(((x.delay0 || 0)) / 60) : null;
      rows.push(`<li data-train="${esc(tr.id)}" class="${ui.selected === tr.id ? 'sel' : ''}"><span class="num" style="background:${catColor(tr.cat)}">${esc(tr.num)}</span><span class="what">${esc(x.origin || '')} → ${esc(x.dest || '')}</span><span class="${tr.waitT > 60 ? 'late' : 'ok'}">${tr.waitT > 60 ? `+${Math.round(tr.waitT / 60)}′` : late ? `+${late}′` : ''}</span><span class="st">${esc(trainStatus(tr))}</span></li>`);
    }
    // Coming next: trains still on their way, the next half hour.
    const next = st.tt.filter((x) => x.state === 'planned' && x.from && (x.arr ?? x.dep) < st.t + 1800).sort((a, b) => a.spawnAt - b.spawnAt).slice(0, 8);
    for (const x of next) {
      const eta = Math.max(0, Math.round((x.spawnAt + 90 - st.t) / 60));
      rows.push(`<li class="next"><span class="num" style="background:${catColor(x.cat)};opacity:.7">${esc(x.num)}</span><span class="what">${esc(x.origin)} → ${esc(x.dest)}</span><span class="${x.delay0 > 120 ? 'late' : 'ok'}">${x.delay0 > 120 ? `+${Math.round(x.delay0 / 60)}′` : ''}</span><span class="st">${esc(t('st.due', { line: S.net.lineById.get(x.from)?.dest || '', min: eta, plat: x.plat?.[0] ?? '—' }))}</span></li>`);
    }
    list.innerHTML = rows.join('') || `<li class="next"><span class="st">${esc(t('ui.no_trains'))}</span></li>`;
    for (const li of list.querySelectorAll('[data-train]')) li.onclick = () => selectTrain(li.dataset.train);
  }
  if (ui.tab === 'dep') drawBoard($('#board-dep'), boardRows('dep'), heads('dep'), { compact: phone() });
  if (ui.tab === 'arr') drawBoard($('#board-arr'), boardRows('arr'), heads('arr'), { compact: phone() });
  if (ui.selected) trainCard();
}

const heads = (k) => ({ time: t('board.time'), train: t('board.train'), place: t(k === 'dep' ? 'board.to' : 'board.from'), delay: t('board.delay'), platform: t('board.platform'), info: t('board.info') });

function boardRows(kind) {
  const st = S.st;
  const key = kind === 'dep' ? 'dep' : 'arr';
  const rows = st.tt.filter((x) => x[key] !== null && x.cat !== 'MERCI' && x.stop !== false && !(kind === 'dep' ? x.departed !== undefined && x.departed < st.t - 90 : x.arrived !== undefined && x.arrived < st.t - 90) && x[key] > st.t - 3600)
    .sort((a, b) => a[key] - b[key]).slice(0, 14);
  return rows.map((x) => {
    const late = kind === 'dep' ? (x.departed !== undefined ? x.departed - x.dep : Math.max(0, st.t - x.dep, x.arrived !== undefined && x.arr !== null ? x.arrived - x.arr : x.delay0 || 0)) : (x.arrived !== undefined ? x.arrived - x.arr : Math.max(x.delay0 || 0, 0));
    const m = Math.round(Math.max(0, late) / 60);
    const plat = x.platform ?? x.plat?.[0] ?? '';
    let info = '';
    if (x.state === 'cancelled') info = t('board.cancelled');
    else if (kind === 'dep' && x.departed !== undefined) info = t('board.departed');
    else if (kind === 'arr' && x.arrived !== undefined) info = t('board.arrived');
    else if (kind === 'dep' && x.arrived !== undefined) info = t('board.boarding');
    else if (m >= 5) info = t('board.late');
    return { time: hhmm(x[key]), train: trainLabel(x), place: kind === 'dep' ? x.dest : x.origin, delay: m > 0 && x.state !== 'cancelled' ? `+${m}` : '', platform: x.state === 'cancelled' ? '' : String(plat), info, changed: x.platform !== undefined && x.plat?.length && String(x.platform) !== String(x.plat[0]), infoHot: x.arrived !== undefined && x.departed === undefined };
  });
}

function selectTrain(id) {
  ui.selected = ui.selected === id ? null : id;
  trainCard();
  refreshSide(true);
}

function trainCard() {
  const card = $('#card');
  const tr = S.st.trains.find((x) => x.id === ui.selected);
  if (!tr) { card.hidden = true; ui.selected = null; return; }
  const x = S.st.tt.find((y) => y.id === tr.tt) || {};
  const conn = (x.conn || []).map((c) => S.st.tt.find((y) => y.id === c.from)).filter(Boolean);
  card.hidden = false;
  const ahead = lookAhead(S.net, S.st, tr, 3000);
  card.innerHTML = `<h4><span class="num" style="background:${catColor(tr.cat)};padding:0 6px;border-radius:4px">${esc(tr.num)}</span> ${esc(x.brand || tr.cat)}</h4>
    <p>${esc(x.origin)} → <b>${esc(x.dest)}</b> · ${esc(t('card.times', { arr: x.arr !== null ? hhmm(x.arr) : '—', dep: x.dep !== null ? hhmm(x.dep) : '—' }))}</p>
    <p>${esc(t('card.platform', { plan: x.plat?.join(', ') || '—', len: tr.len }))}</p>
    <p>${esc(trainStatus(tr))}</p>
    ${conn.length ? `<p>${esc(t('card.conn', { trains: conn.map((f) => `${f.num}${f.arrived !== undefined ? ' ✓' : ''}`).join(', ') }))}</p>` : ''}
    <div class="acts">
      ${ahead.why === 'signal' ? `<button class="small primary" data-a="route">${esc(t('ui.route_from', { sig: S.net.sigById.get(ahead.signal).name }))}</button>` : ''}
      ${tr.state === 'dwell' || tr.state === 'ready' ? `<button class="small" data-a="hold">${esc(t(tr.hold ? 'ui.release' : 'ui.hold'))}</button>` : ''}
      ${tr.waitSignal && tr.v === 0 && !tr.order ? `<button class="small" data-a="order">${esc(t('ui.order', { train: tr.num }))}</button>` : ''}
    </div>`;
  const b = card.querySelector('[data-a="route"]');
  if (b) b.onclick = () => { selectOrigin(ahead.signal); centreOn(ahead.signal); };
  const hb = card.querySelector('[data-a="hold"]');
  if (hb) hb.onclick = () => { cmd({ t: 'hold', train: tr.id, on: !tr.hold }); trainCard(); };
  const ob = card.querySelector('[data-a="order"]');
  if (ob) ob.onclick = () => { const c = cmd({ t: 'order', train: tr.id }); toast(c.ok ? t('toast.order', { train: tr.num }) : t(`why.${c.why}`), c.ok ? 'info' : 'err'); trainCard(); };
}

function centreOn(sid) {
  const s = S.net.sigById.get(sid);
  const p = S.r.vpos(s.v);
  if (p && S.mode !== 'station') { S.r.cam.x = p[0]; S.r.cam.y = p[1]; if (S.r.cam.z < 1.5) S.r.cam.z = 1.8; }
  const q = S.sv.vpos(s.v);
  if (q && S.mode !== 'panel') S.sv.centreOn(q[0], q[1], 1.2);
}

// ---------------------------------------------------------------------------------------------
// The views: the panel, the station seen from above, or both (on wide screens)

const wide = () => matchMedia('(min-width: 1100px) and (min-height: 640px)').matches;
const activeView = () => (S.mode === 'station' || (S.mode === 'split' && S.active === 'station') ? S.sv : S.r);

function layoutViews(force = false) {
  if (!S) return;
  if (S.mode === 'split' && !wide()) S.mode = 'panel';
  $('#views').classList.toggle('split', S.mode === 'split');
  $('#station').hidden = S.mode === 'panel';
  $('#panel').hidden = S.mode === 'station';
  viewButton();
  if (S.mode !== 'station') S.r.resize();
  if (S.mode !== 'panel') S.sv.resize();
  if (force || !S.moved) fitViews();
}

function viewButton() {
  const next = S.mode === 'panel' ? 'ui.view_station' : S.mode === 'station' ? (wide() ? 'ui.view_split' : 'ui.view_panel') : 'ui.view_panel';
  $('#btn-view').textContent = t(next);
  $('#btn-view').setAttribute('aria-pressed', String(S.mode !== 'panel'));
}

function fitViews() {
  if (!S) return;
  if (S.mode !== 'station') S.r.fit(phone() ? 12 : 40);
  if (S.mode !== 'panel') S.sv.fit(phone() ? 6 : 16);
}

function toggleView() {
  if (!S) return;
  // Panel -> station -> side by side (wide screens) -> panel.
  S.mode = S.mode === 'panel' ? 'station' : S.mode === 'station' && wide() ? 'split' : 'panel';
  S.active = S.mode === 'panel' ? 'panel' : 'station';
  settings.view = S.mode; saveSettings();
  requestAnimationFrame(() => layoutViews(true));
  layoutViews(true);
}

// The day: New York's timetable date; Ferragosto in August; an October day otherwise.
function daylight(s) {
  if (params.get('light')) return Number(params.get('light'));
  const [lat, lon] = s.net.bundle.centre || [44.5, 11.3];
  const date = s.station.date || (s.st.flags?.peak ? '20260815' : '20261020');
  return sunLight(lat, lon, date, s.st.t);
}
// Fog: thick while the day's fog lasts, lifting over five minutes when it goes.
function fogLevel(s) {
  if (!s.st.flags?.fog) return 0;
  const lifted = s.st.ev?.['fog-lifts']?.n > 0;
  if (!lifted) return 1;
  if (s.fogLift === undefined) s.fogLift = s.st.t;
  return Math.max(0, 1 - (s.st.t - s.fogLift) / 300);
}
// How busy a platform is: the GlassBox crowd on it (an ordinary day is about 1).
function crowdLevel(ref, st) {
  const m = G.gb.map('Crowd');
  const i = st.places?.indexOf(String(ref)) ?? -1;
  if (m === null || i < 0) return 1;
  return 0.8 + Math.min(1.2, (st.gb.maps[m][i] || 0) / 160);
}

// ---------------------------------------------------------------------------------------------
// The announcer: Binario XVI's chime and voice (js/xvi-sound.js), subtitles on the stage

const voiceQ = []; let voiceBusy = false; let subTimer = 0;
function setAnnouncer(on, quiet = false) {
  settings.announcer = on; saveSettings();
  snd.setSound(on); snd.setVoice(on);
  $('#btn-voice').setAttribute('aria-pressed', String(on));
  $('#btn-voice').title = t('ui.announcer');
  if (!on) { voiceQ.length = 0; $('#subtitle').hidden = true; }
  if (!quiet) toast(t(on ? 'announce.announcer_on' : 'announce.announcer_off'), 'info');
}
function queueAnnouncement(a) {
  if (!settings.announcer) return;
  a.at = S.st.t;
  voiceQ.push(a);
  // At high speed the station talks less: only the latest few, and none gone stale.
  while (voiceQ.length > 3) voiceQ.shift();
  if (!voiceBusy) nextAnnouncement();
}
function nextAnnouncement() {
  const a = voiceQ.shift();
  if (!a || !S) { voiceBusy = false; return; }
  if (S.st.t - a.at > 240) { nextAnnouncement(); return; }
  voiceBusy = true;
  // Spoken in the station's language; subtitled in the player's when it is another.
  const textLang = S.english ? 'en' : 'it';
  const tidy = (x) => String(x).replace(/\s{2,}/g, ' ').replace(/ ([,.])/g, '$1');
  const spoken = tidy(a.voice ? t(a.voice, a.args) : E.texts(textLang)(a.key, a.args));
  const sub = $('#subtitle');
  const local = a.voice || settings.lang !== textLang ? tidy(t(a.key, a.args)) : '';
  sub.innerHTML = local ? `<span class="it">${esc(spoken)}</span>${esc(local)}` : esc(spoken);
  sub.hidden = false;
  const wait = snd.chime();
  snd.announce(spoken, wait, S.voice === 'us' ? 'en' : VOICE_LANG[S.voice] && S.voice !== 'it' ? VOICE_LANG[S.voice] : 'it');
  clearTimeout(subTimer);
  const len = Math.max(5500, Math.min(12000, spoken.length * 70));
  subTimer = setTimeout(() => { sub.hidden = true; setTimeout(nextAnnouncement, 600); }, len);
}

function openMenu() {
  S.paused = true;
  dialog(`<h3>${esc(t('ui.menu'))}</h3><div class="menu" style="margin:auto">
    <button id="m-resume" class="primary">${esc(t('ui.resume'))}</button>
    <button id="m-how">${esc(t('ui.how'))}</button>
    <button id="m-end">${esc(t('ui.end_now'))}</button>
    <button id="m-quit">${esc(t('ui.quit'))}</button></div>`);
  const close = () => { $('#dlg').close(); S.paused = false; };
  $('#m-resume').onclick = close;
  $('#dlg').onclose = () => { S.paused = false; };
  $('#m-how').onclick = () => { $('#dlg').close(); dialog(`<h3>${esc(t('ui.how'))}</h3>${paras(t('how.text'))}`); };
  $('#m-end').onclick = () => { $('#dlg').close(); E.run(S.net, S.st, S.st.t1 - S.st.t + 1); afterRun(); };
  $('#m-quit').onclick = () => { $('#dlg').close(); saveShift(); $('#btn-continue').hidden = false; show('title'); };
}

function onKey(e) {
  if ($('#game').hidden || !S || e.target.tagName === 'INPUT' || $('#dlg').open) return;
  const k = e.key;
  if (k === ' ') { e.preventDefault(); setSpeed(speed === 0 ? (settings.lastSpeed || 5) : (settings.lastSpeed = speed, 0)); }
  else if (k === '1') setSpeed(1); else if (k === '2') setSpeed(5); else if (k === '3') setSpeed(15); else if (k === '4') setSpeed(60);
  else if (k === 'm' || k === 'M') toggleView();
  else if (k === 'v' || k === 'V') setAnnouncer(!settings.announcer);
  else if (k === 'a' || k === 'A') cmd({ t: 'auto', on: !S.st.auto });
  else if (k === 'Escape') { selectOrigin(null); hidePop(); }
  else if (k === '+' || k === '=') activeView().zoomAt(1.25, activeView().canvas.clientWidth / 2, activeView().canvas.clientHeight / 2);
  else if (k === '-') activeView().zoomAt(0.8, activeView().canvas.clientWidth / 2, activeView().canvas.clientHeight / 2);
  else if (k === 'f' || k === 'F') fitViews();
  else if (k === 'b' || k === 'B') setTab(ui.tab === 'dep' ? 'arr' : 'dep');
  else if (k === 't' || k === 'T') setTab('trains');
  else if (k.startsWith('Arrow')) { const d = 60; activeView().pan(k === 'ArrowLeft' ? d : k === 'ArrowRight' ? -d : 0, k === 'ArrowUp' ? d : k === 'ArrowDown' ? -d : 0); }
}

// ---------------------------------------------------------------------------------------------
// The end of a shift

function endShift() {
  if (S.ended) return;
  S.ended = true;
  const st = S.st;
  store.del(KEYS.shift);
  $('#btn-continue').hidden = true;
  const e = st.end;
  const day = S.day;
  if (!S.sandbox) {
    const best = career.best[day.id];
    if (!best || e.stars > best.stars || (e.stars === best.stars && e.score > best.score)) career.best[day.id] = { stars: e.stars, score: e.score };
    saveCareer();
  }
  const unlocked = ach.ended(st, { day, sandbox: !!S.sandbox, career, levels: G.levels });
  void unlocked;
  $('#end-title').textContent = S.sandbox ? S.station.name : t(`day.${day.id}.name`);
  $('#end-stars').innerHTML = [0, 1, 2].map((i) => `<span class="${i < e.stars ? 'on' : ''}">★</span>`).join('');
  $('#end-score').textContent = t('end.score', { score: e.score });
  const s = st.stats;
  const parts = [
    [t('end.trains'), s.trains], [t('end.added'), `${Math.round(s.added / 60)}′`], [t('end.on_time'), `${Math.round((s.onTime / Math.max(1, s.trains)) * 100)}%`],
    [t('end.conn'), `${s.connKept} / ${s.connKept + s.connMissed}`], [t('end.orders'), s.orders], [t('end.refused'), s.refused],
    ...Object.entries(st.score.parts).map(([k, v]) => [t(`part.${k}`), v > 0 ? `+${v}` : v]),
  ];
  $('#end-parts').innerHTML = parts.map(([k, v]) => `<li><span>${esc(k)}</span><b>${esc(v)}</b></li>`).join('');
  // Binario XVI's code, at Bologna Centrale.
  const xvi = $('#end-xvi');
  if (S.station.crossover === 'binario-xvi') {
    const code = xviEncode(shiftDelays(st.done));
    xvi.hidden = false;
    xvi.innerHTML = `<b>${esc(t('xvi.title'))}</b><code id="xvi-code">${esc(code)}</code><p class="note">${esc(t('xvi.text'))}</p><button class="small" id="xvi-copy">${esc(t('xvi.copy'))}</button>`;
    $('#xvi-copy').onclick = () => { navigator.clipboard?.writeText(code).then(() => toast(t('xvi.copied'), 'ok'), () => {}); };
    window.openachievements?.unlock?.('BINARIO_XVI');
  } else xvi.hidden = true;
  // A level opened?
  const un = $('#end-unlock');
  un.textContent = '';
  if (!S.sandbox) {
    const i = G.levels.findIndex((L) => L.days.includes(day.id));
    const next = G.levels[i + 1];
    if (i >= 0 && next && levelOpen(i + 1) && !career[`seen-${next.id}`]) {
      career[`seen-${next.id}`] = true; saveCareer();
      un.textContent = t('end.promoted', { rank: t(`rank.${next.rank}`), station: levelTitle(next) });
    }
  }
  const worst = [...st.done].sort((a, b) => b.added - a.added).slice(0, 10);
  $('#end-trains').innerHTML = `<tr><th>${esc(t('board.train'))}</th><th>${esc(t('board.to'))}</th><th>${esc(t('board.platform'))}</th><th>${esc(t('end.col_late'))}</th><th>${esc(t('end.col_added'))}</th></tr>${worst.map((r) => `<tr><td>${esc(r.num)}</td><td>${esc(r.dest)}</td><td>${esc(r.platform ?? '—')}</td><td>${r.depLate !== null ? `+${Math.round(r.depLate / 60)}′` : '—'}</td><td>${Math.round(r.added / 60)}′</td></tr>`).join('')}`;
  setTimeout(() => show('end'), 600);
}

function downloadSave() {
  if (!S) return;
  const blob = new Blob([JSON.stringify({ ...E.save(S.st), fingerprint: E.fingerprint(S.st) }, null, 1)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `dirigente-${S.st.day || 'turno'}-${S.st.seed}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

// ---------------------------------------------------------------------------------------------
// The sandbox: any bundled station, or one imported live from OpenStreetMap

function buildSandbox() {
  const box = $('#sb-stations');
  box.replaceChildren();
  const imported = store.get(KEYS.imported, {});
  const list = [...index.map((s) => ({ ...s, kind: 'bundled' })), ...Object.values(imported).map((x) => ({ ...x.entry, kind: 'imported', key: x.key }))];
  for (const s of list) {
    const b = document.createElement('button');
    b.className = 'sb-station';
    const q = s.quality || {};
    b.innerHTML = `<span>${esc(s.name)}</span><span class="grade ${q.grade || 'C'}">${q.grade || '?'}</span><small>${esc(t('sb.facts', { p: q.platforms ?? '?', pts: q.points ?? '?', sig: q.signals ?? '?', real: q.signalsReal ?? 0 }))}${s.kind === 'imported' ? ` · ${esc(t('sb.imported'))}` : ''}</small>`;
    b.onclick = () => sandboxStart(s);
    box.append(b);
  }
  drawWorld();
}

async function sandboxStart(s) {
  let station;
  if (s.kind === 'imported') {
    const x = store.get(KEYS.imported, {})[s.key];
    station = { id: x.bundle.id, name: x.bundle.name, bundleData: x.bundle, osmKey: s.key };
  } else {
    station = G.stations.find((g) => g.id === s.id) || { id: s.id, name: s.name, bundle: `../stations/${s.id}.json` };
    station = { ...station, name: s.name };
    if (!G.stations.some((g) => g.id === s.id)) station.plan = null;
  }
  const start = 8 * 3600;
  const day = { id: 'sandbox', station: station.id, start, end: start + 3600, flags: {}, stars: null };
  await openDay('sandbox', { sandbox: { station, day } });
}

let world = null; let wcam = { lon: 10, lat: 44, z: 2.2 };
async function drawWorld() {
  const c = $('#sb-map');
  if (!world) {
    world = await fetch('data/world/world-110m.json').then((r) => r.json()).catch(() => ({ rings: [] }));
    bindWorld(c);
  }
  const dpr = window.devicePixelRatio || 1;
  const W = Math.round(c.clientWidth * dpr); const H = Math.round(c.clientHeight * dpr);
  c.width = W; c.height = H;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#0c1412'; ctx.fillRect(0, 0, W, H);
  const s = (W / 360) * wcam.z;
  const P = (lon, lat) => [W / 2 + (lon - wcam.lon) * s, H / 2 - (merc(lat) - merc(wcam.lat)) * s];
  ctx.fillStyle = '#26352e'; ctx.strokeStyle = '#3a4c43'; ctx.lineWidth = dpr;
  for (const r of world.rings) {
    ctx.beginPath();
    for (let i = 0; i < r.length; i += 2) { const [x, y] = P(r[i], r[i + 1]); if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y); }
    ctx.closePath(); ctx.fill(); ctx.stroke();
  }
  for (const st of index) { const [x, y] = P(st.lon, st.lat); ctx.fillStyle = '#ffb22e'; ctx.beginPath(); ctx.arc(x, y, 3.5 * dpr, 0, Math.PI * 2); ctx.fill(); }
  for (const st of sbFound) { const [x, y] = P(st.lon, st.lat); ctx.fillStyle = '#5aa2ff'; ctx.beginPath(); ctx.arc(x, y, 3 * dpr, 0, Math.PI * 2); ctx.fill(); }
  ctx.fillStyle = '#7d8b7d'; ctx.font = `${11 * dpr}px "Barlow Condensed", sans-serif`; ctx.textAlign = 'right';
  ctx.fillText('Natural Earth', W - 5 * dpr, H - 5 * dpr);
  c.toLatLon = (cx, cy) => { const x = cx * dpr; const y = cy * dpr; return [unmerc(merc(wcam.lat) - (y - H / 2) / s), wcam.lon + (x - W / 2) / s]; };
}
const merc = (lat) => Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360)) * 180 / Math.PI;
const unmerc = (y) => (Math.atan(Math.exp((y * Math.PI) / 180)) * 360) / Math.PI - 90;

function bindWorld(c) {
  let drag = null;
  c.addEventListener('pointerdown', (e) => { c.setPointerCapture(e.pointerId); drag = { x: e.offsetX, y: e.offsetY, moved: 0 }; });
  c.addEventListener('pointermove', (e) => {
    if (!drag) return;
    const dx = e.offsetX - drag.x; const dy = e.offsetY - drag.y;
    drag.moved += Math.abs(dx) + Math.abs(dy);
    if (drag.moved > 5) {
      const s = (c.clientWidth / 360) * wcam.z;
      wcam.lon -= dx / s; wcam.lat = unmerc(merc(wcam.lat) + dy / s);
      drawWorld();
    }
    drag.x = e.offsetX; drag.y = e.offsetY;
  });
  c.addEventListener('pointerup', (e) => {
    if (drag && drag.moved <= 5) {
      const [lat, lon] = c.toLatLon(e.offsetX, e.offsetY);
      if (wcam.z < 40) { wcam = { lon, lat, z: Math.min(120, wcam.z * 3) }; drawWorld(); }
      if (wcam.z >= 18) stationsNear(lat, lon);
    }
    drag = null;
  });
  c.addEventListener('wheel', (e) => { e.preventDefault(); wcam.z = Math.max(1, Math.min(200, wcam.z * Math.exp(-e.deltaY * 0.002))); drawWorld(); }, { passive: false });
}

let sbFound = [];
async function searchStations(q) {
  if (!q) return;
  status(t('sb.asking'));
  try {
    const json = await overpass(stationSearchQuery(q), { retries: 3, wait: 3000, onRetry: () => status(t('sb.busy')) });
    showFound(stationsFrom(json));
  } catch (e) { status(t('sb.error', { err: e.message })); }
}
async function stationsNear(lat, lon) {
  status(t('sb.asking'));
  try {
    const json = await overpass(stationsAroundQuery(lat, lon, 5000), { retries: 3, wait: 3000, onRetry: () => status(t('sb.busy')) });
    showFound(stationsFrom(json));
  } catch (e) { status(t('sb.error', { err: e.message })); }
}
const status = (s) => { $('#sb-status').textContent = s; };

function showFound(list) {
  sbFound = list;
  const box = $('#sb-results');
  box.replaceChildren();
  status(list.length ? t('sb.found', { n: list.length }) : t('sb.none'));
  for (const s of list.slice(0, 25)) {
    const b = document.createElement('button');
    b.className = 'sb-station';
    b.innerHTML = `<span>${esc(s.name)}</span><span class="grade">?</span><small>${s.lat.toFixed(4)}, ${s.lon.toFixed(4)} · ${esc(s.kind)}</small>`;
    b.onclick = () => importStation(s);
    box.append(b);
  }
  if (list.length) { const s = list[0]; wcam = { lon: s.lon, lat: s.lat, z: Math.max(wcam.z, 30) }; }
  drawWorld();
}

const LEFT_RUNNING = [[-10, 2, 49.8, 61], [-5.5, 9.8, 41.2, 51.2], [6.5, 18.6, 36.5, 47.2], [5.9, 10.6, 45.7, 47.9], [2.5, 6.5, 49.4, 51.6], [10.9, 24.5, 55.2, 69.2], [128, 146, 30, 46]];
const runningAt = (lat, lon) => (LEFT_RUNNING.some(([a, b, c, d]) => lon >= a && lon <= b && lat >= c && lat <= d) ? 'left' : 'right');

async function importStation(s) {
  status(t('sb.importing', { name: s.name }));
  try {
    // One query: the tracks, and the surroundings the station view draws (buildings, roofs, roads).
    const json = await overpass(stationQuery(s.lat, s.lon, 1500, { around: 550 }), { retries: 4, wait: 4000, onRetry: () => status(t('sb.busy')) });
    const spec = { id: `osm-${s.id}`, name: s.name, lat: s.lat, lon: s.lon, radius: 1500, reach: 650, platformRadius: 450, running: runningAt(s.lat, s.lon) };
    const bundle = buildStation(json, spec);
    const q = bundle.quality;
    const entry = { id: spec.id, name: s.name, lat: s.lat, lon: s.lon, quality: q, platforms: bundle.platforms.map((p) => p.ref) };
    const imported = store.get(KEYS.imported, {});
    imported[spec.id] = { key: spec.id, entry, bundle };
    // Keep the last few only: they are big.
    const keys = Object.keys(imported);
    while (keys.length > 4) delete imported[keys.shift()];
    store.set(KEYS.imported, imported);
    window.openachievements?.unlock?.('SANDBOX');
    status(t('sb.imported_ok', { name: s.name, grade: q.grade, p: q.platforms, pts: q.points, notes: q.notes.length }));
    buildSandbox();
    await sandboxStart({ ...entry, kind: 'imported', key: spec.id });
  } catch (e) { status(t('sb.import_failed', { name: s.name, err: e.message })); }
}

// ---------------------------------------------------------------------------------------------
// A hook for tests and the screenshots

function exposeHook() {
  window.__dm = {
    get engine() { return E; }, get S() { return S; }, ui, t: () => t,
    openDay, show, setSpeed, cmd: (c) => cmd(c), run: (n) => { E.run(S.net, S.st, n); afterRun(); },
    tapSignal: (sid) => { const s = S.net.sigById.get(sid); const p = S.r.signalPos(s); return p; },
    screen: (sid) => { const s = S.net.sigById.get(sid); const p = S.r.signalPos(s); const [x, y] = S.r.toScreen(p.x + -p.dy * 9 + p.dx * 4, p.y + p.dx * 9 + p.dy * 4); return [x / S.r.dpr, y / S.r.dpr]; },
    destinations: (sid) => [...destinations(sid).entries()],
    selectOrigin, setTab, toggleView, centreOn, earned: () => earned(S.st, { day: S.day }, true),
    setView: (m) => { S.mode = m; layoutViews(true); }, layoutViews, fitViews, daylight: () => daylight(S), fog: () => fogLevel(S),
    tapAt: (x, y, which) => tap(x, y, which === 'station' ? S.sv : S.r), announce: queueAnnouncement, voiceQ,
    career: () => career, setCareer: (c) => { career = c; saveCareer(); },
    importStation, searchStations, endNow: () => { E.run(S.net, S.st, S.st.t1 - S.st.t + 1); afterRun(); },
  };
}

boot().catch((e) => {
  console.error(e);
  document.body.insertAdjacentHTML('beforeend', `<pre style="color:#f88;padding:16px;white-space:pre-wrap">${esc(e.stack || e.message)}</pre>`);
  window.WavedashHook?.ready();
});
