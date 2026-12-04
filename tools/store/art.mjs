// The store's art and screenshots (Playwright, against a local server of the game):
//   docker run --rm --network host -v $PWD:/w -w /w mcr.microsoft.com/playwright:v1.49.1-noble \
//     sh -c 'npm i --no-save playwright@1.49.1 >/dev/null && BASE=http://127.0.0.1:8931/ node tools/store/art.mjs store/'
// cover.png (1920 x 1080), itch-cover.png (630 x 500), itch-banner.png (1920 x 600) and
// itch-banner-960.png: Bologna Centrale's panel in play, the underground high-speed platforms,
// with the title over it. screenshot-1..5: the panel with a route set, the boards, the map, New
// York, three phone screens.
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
async function shift(page, day, seed, run = 0) {
  await page.evaluate(([d, s]) => window.__dm.openDay(d, { seed: s, go: true }), [day, seed]);
  await page.waitForFunction(() => window.__dm.S && !document.querySelector('#game').hidden, null, { timeout: 30000 });
  await page.evaluate((n) => { window.__dm.setSpeed(0); if (n) { window.__dm.cmd({ t: 'auto', on: true }); window.__dm.run(n); window.__dm.cmd({ t: 'auto', on: false }); } }, run);
  await page.waitForTimeout(500);
}
const frame = (page, sig, z) => page.evaluate(([s, zz]) => { const S = window.__dm.S; const p = S.r.vpos(S.net.sigById.get(s).v); S.r.cam.x = p[0]; S.r.cam.y = p[1]; S.r.cam.z = zz * S.r.dpr; }, [sig, z]);

// Art: the panel alone, the title on it.
for (const [file, w, h, z, size] of [['cover.png', 1920, 1080, 2.6, 150], ['itch-cover.png', 630, 500, 1.6, 64], ['itch-banner.png', 1920, 600, 2.4, 120], ['itch-banner-960.png', 960, 300, 1.2, 60]]) {
  const page = await game({ width: w, height: h });
  await shift(page, 'bologna-mattina', 'cover', 1500);
  await page.evaluate(([zz, fs]) => {
    for (const el of ['#topbar', '#side', '.zoom', '#hint', '#toast']) document.querySelector(el)?.setAttribute('hidden', '');
    document.querySelector('.game-body').style.gridTemplateColumns = '1fr';
    window.__dm.S.r.resize();
    const S = window.__dm.S; const p = S.r.vpos(S.net.platformByRef.get('18').ends[0]);
    S.r.cam.x = p[0] + 60; S.r.cam.y = p[1] - 10; S.r.cam.z = zz * S.r.dpr;
    const t = document.createElement('div');
    t.innerHTML = '<span style="color:#ece6d2">DIRIGENTE</span> <span style="color:#ffb22e">MOVIMENTO</span>';
    Object.assign(t.style, { position: 'absolute', left: '0', right: '0', top: '6%', textAlign: 'center', font: `700 ${fs}px "Barlow Condensed", sans-serif`, letterSpacing: '0.04em', textShadow: '0 4px 0 #000, 0 0 30px rgba(0,0,0,.8)', pointerEvents: 'none' });
    document.querySelector('#stage').append(t);
    const c = document.createElement('div');
    c.textContent = '© OpenStreetMap contributors';
    Object.assign(c.style, { position: 'absolute', right: '10px', bottom: '6px', font: '13px "Barlow Condensed", sans-serif', color: '#9fae9f' });
    document.querySelector('#stage').append(c);
  }, [z, size]);
  await page.waitForTimeout(600);
  await page.screenshot({ path: `${OUT}${file}` });
  await page.context().close();
}

// Screenshots, 1920 x 1080 (960 x 540 at 2x).
const page = await game({ width: 960, height: 540 }, { deviceScaleFactor: 2 });
await page.screenshot({ path: `${OUT}screenshot-1-title.png` });
await shift(page, 'bologna-mattina', 'shot', 600);
await page.click('#z-fit'); await page.waitForTimeout(300);
await page.screenshot({ path: `${OUT}screenshot-2-bologna.png` });
await page.evaluate(() => { window.__dm.setTab('dep'); window.__dm.toggleView(); });
await page.waitForTimeout(400);
await page.screenshot({ path: `${OUT}screenshot-3-map-board.png` });
await shift(page, 'penn-mattina', 'shot', 900);
await page.evaluate(() => window.__dm.setTab('arr'));
await page.waitForTimeout(400);
await page.screenshot({ path: `${OUT}screenshot-4-penn.png` });
await page.context().close();
// Three phones.
const shots = [];
for (const [day, run, view] of [['san-ruffillo-mattina', 600, 'panel'], ['milano-rogoredo', 0, 'career'], ['bologna-mattina', 700, 'board']]) {
  const p = await game({ width: 390, height: 844 }, { deviceScaleFactor: 2, hasTouch: true, isMobile: true });
  if (view === 'career') { await p.click('#btn-career'); await p.waitForTimeout(700); } else {
    await shift(p, day, 'phone', run);
    if (view === 'board') await p.evaluate(() => window.__dm.setTab('dep'));
    await p.waitForTimeout(400);
  }
  shots.push(await p.screenshot());
  await p.context().close();
}
const page2 = await b.newPage({ viewport: { width: 1920, height: 1080 } });
await page2.setContent(`<body style="margin:0;background:#121a17;display:flex;gap:60px;justify-content:center;align-items:center;height:1080px">${shots.map((s) => `<img src="data:image/png;base64,${s.toString('base64')}" style="height:1000px;border-radius:24px;box-shadow:0 10px 40px #000">`).join('')}</body>`);
await page2.waitForTimeout(500);
await page2.screenshot({ path: `${OUT}screenshot-5-phone.png` });
await b.close();
console.log('store art written');
