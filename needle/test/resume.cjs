// 이어 하기 시험: 전투 중간에 새로 고쳐도 같은 자리에서 이어진다.
const { chromium } = require('playwright');
const path = require('path');
const URL = process.env.URL || 'http://localhost:8765/index.html';
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 390, height: 800 } });
  const errs = [];
  page.on('pageerror', (e) => errs.push('PAGEERROR ' + e.message));
  await page.goto(URL); await page.waitForTimeout(300);
  await page.addScriptTag({ path: path.join(__dirname, 'botcore.js') });
  await page.evaluate(() => { window.__bot = makeBot(NH); NH.B.fast = true; });
  await page.click('#b-new'); if (await page.isVisible('#b-intro')) await page.click('#b-intro');
  await page.evaluate(() => NH.app.setPicks(['jaturi', 'choseung', 'dalmuri']));
  await page.click('#b-go'); await page.click('#b-enter');
  // 첫 전투를 끝내고 보상을 고른 뒤, 둘째 전투에서 세 수를 둔다
  for (let i = 0; i < 400; i++) {
    const st = await page.evaluate(() => ({ screen: NH.app.screen, node: NH.app.run.node, idle: NH.B.idle(), turns: NH.B.state() ? NH.B.state().tick : 0 }));
    if (st.screen === 'reward') { await page.click('#cards .card[data-i="0"]'); continue; }
    if (st.screen === 'map') { await page.click('#b-enter'); if (await page.isVisible('#road')) { await page.click('#road-cards .card:last-child'); await page.click('#b-road-go'); } continue; }
    if (st.screen === 'battle' && st.idle) { if (st.node === 1 && st.turns > 14) break; await page.evaluate(() => { const b = __bot.best(NH.B.state(), 0).a; const s = NH.B.state(); const j = s.units.find((u) => u.kind === 'jaturi' && u.id === s.active); const L = NH.B.legal(); NH.B.doAct(j && L.skill.ready && s.enc !== 'gate' ? { type: 'skill', slot: (s.hand + 6) % 12 } : b); }); continue; }
    await page.waitForTimeout(20);
  }
  const snap = (s) => JSON.stringify({ hand: s.hand, rot: s.rot, hour: s.hour, active: s.active, marks: s.marks, units: s.units.map((u) => [u.kind, u.pos, u.hp, u.cd, u.stun]) });
  const before = await page.evaluate('(' + snap.toString() + ')(NH.B.state())');
  await page.reload(); await page.waitForTimeout(400);
  const hasCont = await page.isVisible('#b-cont');
  await page.click('#b-cont'); await page.waitForTimeout(1500);
  const after = await page.evaluate('(' + snap.toString() + ')(NH.B.state())');
  const idle = await page.evaluate(() => NH.B.idle());
  await page.screenshot({ path: path.join(__dirname, 'shots', 'resume.png') });
  console.log(JSON.stringify({ hasCont, same: before === after, idle, errs }));
  if (before !== after) { console.log(before); console.log(after); }
  await browser.close();
  if (!hasCont || before !== after || !idle || errs.length) process.exit(1);
})();
