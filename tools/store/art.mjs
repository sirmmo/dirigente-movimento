// The store's art and screenshots (Playwright, against a local server of the game):
//   docker run --rm --network host -v $PWD:/w -w /w mcr.microsoft.com/playwright:v1.49.1-noble \
//     sh -c 'npm i --no-save playwright@1.49.1 >/dev/null && BASE=http://127.0.0.1:8931/ node tools/store/art.mjs store/'
// cover.png (1920 x 1080), itch-cover.png (630 x 500), itch-banner.png (1920 x 600) and
// itch-banner-960.png: Milano Centrale at night in the station view, its train shed lit, trains in
// the throat, with the title over it. screenshot-1..5: the title; Bologna Centrale with the station
// view above the panel; Milano Centrale's platforms close up with the departures board; New York
// Penn Station; three phone screens.
const { chromium } = await import(process.env.PLAYWRIGHT || 'playwright');
const BASE = process.env.BASE || 'http://127.0.0.1:8931/';
const OUT = process.argv[2] || 'store/';
const b = await chromium.launch();

async function game(viewport, extra = {}) {
  const ctx = await b.newContext({ viewport, ...extra });
  const page = await ctx.newPage();
  await page.goto(`${BASE}?unlock`);
  await page.waitForFunction(() => window.__dm && window.__dm.engine, null, { timeout: 30000 });
  await page.evaluate(() => document.fonts.ready);
  return page;
}
async function shift(page, day, seed, run = 0, view = 'panel') {
  await page.evaluate(([d, s]) => window.__dm.openDay(d, { seed: s, go: true }), [day, seed]);
  await page.waitForFunction(() => window.__dm.S && !document.querySelector('#game').hidden, null, { timeout: 30000 });
  await page.evaluate(([n, v]) => { window.__dm.setSpeed(0); if (n) { window.__dm.cmd({ t: 'auto', on: true }); window.__dm.run(n); window.__dm.cmd({ t: 'auto', on: false }); } window.__dm.setView(v); }, [run, view]);
  await page.waitForTimeout(500);
  await quiet(page);
}
// No toasts on the store's pictures.
const quiet = (page) => page.evaluate(() => { const t = document.querySelector('#toast'); t.hidden = true; t.style.visibility = 'hidden'; });
const frame = (page, sig, z) => page.evaluate(([s, zz]) => { const S = window.__dm.S; const p = S.r.vpos(S.net.sigById.get(s).v); S.r.cam.x = p[0]; S.r.cam.y = p[1]; S.r.cam.z = zz * S.r.dpr; }, [sig, z]);
// The station view on a platform's middle (or a train's), at a zoom in CSS pixels a metre.
const look = (page, ref, z, du = 0, dv = 0) => page.evaluate(([r, zz, a, c]) => {
  const S = window.__dm.S; const P = S.sv.geo.get(String(r)) || [...S.sv.geo.values()][0];
  const q = P.pts[Math.floor(P.pts.length / 2)];
  S.sv.centreOn(q[0] + a, q[1] + c); S.sv.cam.z = zz * S.sv.dpr; S.sv.dirty = true; S.moved = true;
}, [ref, z, du, dv]);
void frame;

// Art: the station view alone, at dusk, the title on it.
for (const [file, w, h, z, size] of [['cover.png', 1920, 1080, 2.1, 150], ['itch-cover.png', 630, 500, 1.3, 64], ['itch-banner.png', 1920, 600, 1.9, 120], ['itch-banner-960.png', 960, 300, 1.0, 60]]) {
  const page = await game({ width: w, height: h });
  await shift(page, 'centrale-sera', 'cover', 3300, 'station');
  await page.evaluate(([zz, fs]) => {
    for (const el of ['#topbar', '#side', '.zoom', '#hint', '#toast', '#subtitle']) document.querySelector(el)?.setAttribute('hidden', '');
    document.querySelector('.game-body').style.gridTemplateColumns = '1fr';
    const S = window.__dm.S; S.sv.resize();
    const P = S.sv.geo.get('12'); const q = P.pts[P.pts.length - 1];
    S.sv.centreOn(q[0], q[1]); S.sv.cam.z = zz * S.sv.dpr; S.sv.dirty = true; S.moved = true;
    const t = document.createElement('div');
    t.innerHTML = '<span style="color:#ece6d2">DIRIGENTE</span> <span style="color:#ffb22e">MOVIMENTO</span>';
    Object.assign(t.style, { position: 'absolute', left: '0', right: '0', top: '6%', textAlign: 'center', font: `700 ${fs}px "Barlow Condensed", sans-serif`, letterSpacing: '0.04em', textShadow: '0 4px 0 #000, 0 0 30px rgba(0,0,0,.8)', pointerEvents: 'none' });
    document.querySelector('#stage').append(t);
  }, [z, size]);
  await page.waitForTimeout(800);
  await page.screenshot({ path: `${OUT}${file}` });
  await page.context().close();
}

// Screenshots, 1920 x 1080 (1280 x 720 at 1.5x: wide enough for the station view and the panel together).
const page = await game({ width: 1280, height: 720 }, { deviceScaleFactor: 1.5 });
await page.screenshot({ path: `${OUT}screenshot-1-title.png` });
await shift(page, 'bologna-mattina', 'shot', 900, 'split');
await page.click('#z-fit'); await page.waitForTimeout(400);
await page.screenshot({ path: `${OUT}screenshot-2-bologna.png` });
await shift(page, 'centrale-sera', 'shot', 1200, 'station');
await page.evaluate(() => window.__dm.setTab('dep'));
await look(page, '14', 3.2, 0, 0);
await page.waitForTimeout(600);
await page.screenshot({ path: `${OUT}screenshot-3-station-board.png` });
await shift(page, 'penn-mattina', 'shot', 900, 'station');
await page.evaluate(() => window.__dm.setTab('arr'));
await page.waitForTimeout(600);
await page.screenshot({ path: `${OUT}screenshot-4-penn.png` });
await page.context().close();
// Three phones.
const shots = [];
for (const [day, run, view] of [['san-ruffillo-mattina', 600, 'panel'], ['bologna-mattina', 900, 'station'], ['bologna-mattina', 700, 'board']]) {
  const p = await game({ width: 390, height: 844 }, { deviceScaleFactor: 2, hasTouch: true, isMobile: true });
  await shift(p, day, 'phone', run, view === 'station' ? 'station' : 'panel');
  if (view === 'board') await p.evaluate(() => window.__dm.setTab('dep'));
  if (view === 'station') await look(p, '4', 2.6);
  await p.waitForTimeout(600);
  shots.push(await p.screenshot());
  await p.context().close();
}
const page2 = await b.newPage({ viewport: { width: 1920, height: 1080 } });
await page2.setContent(`<body style="margin:0;background:#121a17;display:flex;gap:60px;justify-content:center;align-items:center;height:1080px">${shots.map((s) => `<img src="data:image/png;base64,${s.toString('base64')}" style="height:1000px;border-radius:24px;box-shadow:0 10px 40px #000">`).join('')}</body>`);
await page2.waitForTimeout(500);
await page2.screenshot({ path: `${OUT}screenshot-5-phone.png` });
await b.close();
console.log('store art written');
