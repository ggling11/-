// 입력 시험: 연출을 켠 채로, 실제로 문자판과 단추를 눌러서 첫 전투를 끝낸다.
const { chromium } = require('playwright');
const path = require('path');
const URL = process.env.URL || 'http://localhost:8765/index.html';
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 390, height: 800 }, hasTouch: true });
  const errs = [];
  page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
  page.on('pageerror', (e) => errs.push('PAGEERROR ' + e.message));
  await page.goto(URL); await page.waitForTimeout(500);
  await page.addScriptTag({ path: path.join(__dirname, 'botcore.js') });
  await page.evaluate(() => { window.__bot = makeBot(NH); });
  await page.click('#b-new'); await page.waitForTimeout(200);
  if (await page.isVisible('#b-intro')) await page.click('#b-intro');
  await page.evaluate(() => NH.app.setPicks(['noeul', 'chalna', 'saebyeok']));
  await page.click('#b-go'); await page.click('#b-enter');
  const slotXY = (slot) => page.evaluate((sl) => { const cv = document.getElementById('dial'); const r = cv.getBoundingClientRect(); const g = NH.D.geom(r.width); const p = NH.D.at(g, sl, g.rt); return { x: r.left + p.x, y: r.top + p.y }; }, slot);
  let turns = 0; const t0 = Date.now(); const kinds = {};
  while (Date.now() - t0 < 120000) {
    const st = await page.evaluate(() => ({ screen: NH.app.screen, idle: NH.B.idle() }));
    if (st.screen !== 'battle') break;
    if (!st.idle) { await page.waitForTimeout(80); continue; }
    const a = await page.evaluate(() => __bot.best(NH.B.state(), 0).a);
    kinds[a.type] = (kinds[a.type] || 0) + 1; turns++;
    if (a.type === 'wait') { await page.click('.act.wait'); await page.click('#b-ok'); }
    else {
      if (a.type === 'skill') await page.click('.act.skill');
      // 고를 것이 없는 기술은 단추만으로 미리 보기가 뜬다
      const pre = await page.isVisible('#b-ok');
      if (!pre) { const p = await slotXY(a.slot); await page.touchscreen.tap(p.x, p.y); await page.waitForTimeout(60); }
      if (turns % 2) { const p = await slotXY(a.slot); await page.touchscreen.tap(p.x, p.y); } else await page.click('#b-ok');
    }
    await page.waitForTimeout(120);
  }
  const fin = await page.evaluate(() => ({ screen: NH.app.screen, party: NH.app.run.party.map((p) => p.key + ':' + p.hp) }));
  console.log(JSON.stringify({ fin, turns, kinds, secs: ((Date.now() - t0) / 1000).toFixed(1) }), 'errors:', errs);
  await browser.close();
  if (fin.screen !== 'reward' || errs.length) process.exit(1);
})();
