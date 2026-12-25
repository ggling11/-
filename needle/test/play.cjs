// 통합 시험: 브라우저에서 봇이 밤 전체를 끝까지 논다. 화면마다 한 장씩 찍는다.
const { chromium } = require('playwright');
const path = require('path');
const OUT = process.env.OUT || require('path').join(__dirname, 'shots');
require('fs').mkdirSync(OUT, { recursive: true });
const URL = process.env.URL || 'http://localhost:8765/index.html';
const which = process.argv[2] || 'phone';
const PARTY = (process.argv[3] || 'noeul,chalna,dalmuri').split(',');
const vp = which === 'wide' ? { width: 1280, height: 800 } : { width: 390, height: 800 };
(async () => {
  const browser = await chromium.launch(process.env.HTTPS_PROXY ? { proxy: { server: process.env.HTTPS_PROXY, bypass: 'localhost,127.0.0.1' } } : {});
  const page = await browser.newPage({ viewport: vp, deviceScaleFactor: 1 });
  const errs = [];
  page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
  page.on('pageerror', (e) => errs.push('PAGEERROR ' + e.message));
  await page.goto(URL); await page.waitForTimeout(800);
  await page.addScriptTag({ path: path.join(__dirname, 'botcore.js') });
  await page.evaluate(() => { window.__bot = makeBot(NH); });
  const shot = (n) => page.screenshot({ path: `${OUT}/${which}-${n}.png` });
  await page.click('#b-new'); await page.waitForTimeout(300);
  if (await page.isVisible('#b-intro')) await page.click('#b-intro');
  await page.evaluate((p) => NH.app.setPicks(p), PARTY);
  await page.click('#b-go');
  let n = 0, guard = 0, lastNode = -1; const seen = {};
  while (guard++ < 2000) {
    const st = await page.evaluate(() => ({ screen: NH.app.screen, node: NH.app.run ? NH.app.run.node : -1, idle: NH.B.idle(), phase: NH.B.state() ? NH.B.state().phase : '' }));
    if (st.screen === 'map') { if (!seen['map' + st.node]) { seen['map' + st.node] = 1; if (st.node === 2) await shot('p-map' + st.node); } await page.click('#b-enter'); await page.waitForTimeout(60);
      // 가는 길에 누가 서 있으면: 할 수 있는 첫 선택지를 고르고 간다
      if (await page.isVisible('#road')) { await page.waitForTimeout(1900); await shot('p-road' + st.node); await page.click('#road-cards .card:not([disabled])'); await page.waitForTimeout(200); await shot('p-road' + st.node + 'b'); await page.click('#b-road-go'); }
      continue; }
    if (st.screen === 'rest') { await shot('p-rest'); await page.click('#rest-cards .card[data-i="0"]'); continue; }
    if (st.screen === 'reward') { if (!seen.rw) { seen.rw = 1; await shot('p-reward'); } await page.click('#cards .card[data-i="' + (guard % 3) + '"]'); continue; }
    if (st.screen === 'end') { await page.waitForTimeout(300); await shot('p-end'); break; }
    if (st.screen === 'battle') {
      if (st.node !== lastNode) { lastNode = st.node; n = 0; }
      if (!st.idle) { await page.waitForTimeout(st.node === 0 && n < 3 ? 120 : 30); continue; }
      n++;
      // 첫 전투의 첫 몇 수는 연출을 켜고, 미리 보기 화면을 찍는다
      if (st.node === 0 && n === 1) { const a = await page.evaluate(() => { const a = __bot.best(NH.B.state(), 0).a; NH.B.choose(a); return a; }); await page.waitForTimeout(250); await shot('p-preview'); await page.evaluate(() => NH.B.confirm()); await page.waitForTimeout(700); await shot('p-anim'); continue; }
      if (st.node === 0 && n === 2) { await page.evaluate(() => { NH.B.fast = true; }); }
      if (n === 2 && st.node > 0) await shot('p-battle' + st.node);
      if (st.node === 5 && (n === 6 || n === 12)) await shot('p-boss-' + n);
      await page.evaluate(() => { const a = __bot.best(NH.B.state(), 0).a; NH.B.doAct(a); });
      continue;
    }
    await page.waitForTimeout(50);
  }
  const fin = await page.evaluate(() => ({ screen: NH.app.screen, run: NH.app.run && { node: NH.app.run.node, done: NH.app.run.done, lost: NH.app.run.lost, stats: NH.app.run.stats, relics: NH.app.run.relics, party: NH.app.run.party } }));
  console.log(JSON.stringify(fin));
  console.log('errors:', errs);
  await browser.close();
  if (errs.length) process.exit(1);
})();
