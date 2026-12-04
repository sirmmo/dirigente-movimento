// The store's preview video (1280 x 720, Playwright's recording, about 30 s): the title, a route
// set by hand at Bologna Centrale (tap a signal, tap a platform), the autopilot running the
// station at speed, the map, the boards, the end with its stars and the Binario XVI code.
//   ... BASE=http://127.0.0.1:8931/ node tools/store/video.mjs store/preview.webm
const { chromium } = await import(process.env.PLAYWRIGHT || 'playwright');
const { mkdirSync, copyFileSync, readdirSync, rmSync } = await import('node:fs');
const BASE = process.env.BASE || 'http://127.0.0.1:8931/';
const OUT = process.argv[2] || 'store/preview.webm';
const WORK = process.env.WORK || '/tmp/dirigente-video';
rmSync(WORK, { recursive: true, force: true });
mkdirSync(WORK, { recursive: true });
const b = await chromium.launch();
const ctx = await b.newContext({ viewport: { width: 1280, height: 720 }, recordVideo: { dir: WORK, size: { width: 1280, height: 720 } } });
const page = await ctx.newPage();
await page.goto(`${BASE}?unlock`);
await page.waitForFunction(() => window.__dm && window.__dm.engine, null, { timeout: 30000 });
await page.waitForTimeout(3000);
await page.evaluate(() => window.__dm.openDay('bologna-mattina', { seed: 'video', go: true }));
await page.waitForFunction(() => window.__dm.S && !document.querySelector('#game').hidden);
await page.evaluate(() => { window.__dm.setSpeed(0); window.__dm.run(240); });
await page.waitForTimeout(1500);
// A route by hand: the first high-speed train at its home signal, into its platform.
const pick = await page.evaluate(() => {
  const S = window.__dm.S;
  for (const tr of S.st.trains) {
    if (!tr.waitSignal) continue;
    const x = S.st.tt.find((y) => y.id === tr.tt);
    for (const [k, chain] of window.__dm.destinations(tr.waitSignal)) {
      const last = S.net.routeById.get(chain[chain.length - 1]);
      if (last.into !== undefined && (x.plat || []).includes(String(last.into))) return [tr.waitSignal, k];
    }
  }
  return null;
});
if (pick) {
  const xy = (k) => page.evaluate((key) => {
    const S = window.__dm.S; const r = S.r; const id = key.slice(key.indexOf(':') + 1);
    const p = r.signalPos(S.net.sigById.get(id)); const [x, y] = r.toScreen(p.x + -p.dy * 9 + p.dx * 4, p.y + p.dx * 9 + p.dy * 4); return [x / r.dpr, y / r.dpr];
  }, k);
  await page.evaluate(([a, bb]) => { const S = window.__dm.S; const p = S.r.signalPos(S.net.sigById.get(a)); const q = S.r.signalPos(S.net.sigById.get(bb.slice(7))); S.r.cam.x = (p.x + q.x) / 2; S.r.cam.y = (p.y + q.y) / 2; S.r.cam.z = 2 * S.r.dpr; }, pick);
  await page.waitForTimeout(800);
  const box = await page.locator('#panel').boundingBox();
  const [x1, y1] = await xy(`signal:${pick[0]}`);
  await page.mouse.click(box.x + x1, box.y + y1); await page.waitForTimeout(1500);
  const [x2, y2] = await xy(pick[1]);
  await page.mouse.click(box.x + x2, box.y + y2); await page.waitForTimeout(1500);
}
await page.evaluate(() => window.__dm.setSpeed(15));
await page.waitForTimeout(4000);
await page.click('#z-fit');
await page.evaluate(() => window.__dm.cmd({ t: 'auto', on: true }));
await page.evaluate(() => window.__dm.setSpeed(60));
await page.waitForTimeout(5000);
await page.evaluate(() => window.__dm.toggleView()); await page.waitForTimeout(3000);
await page.evaluate(() => { window.__dm.toggleView(); window.__dm.setTab('dep'); }); await page.waitForTimeout(3000);
await page.evaluate(() => window.__dm.endNow());
await page.waitForTimeout(4500);
await ctx.close();
await b.close();
const f = readdirSync(WORK).find((x) => x.endsWith('.webm'));
copyFileSync(`${WORK}/${f}`, OUT);
console.log(OUT);
