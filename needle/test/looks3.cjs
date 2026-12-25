// 3차 눈으로 보기: 태엽·끊기·제 시각·해킹·걸음 규칙
const { chromium } = require('playwright');
const OUT = '/home/user/-/needle/test/shots';
const URL = 'http://localhost:8765/index.html';
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 390, height: 800 }, deviceScaleFactor: 2 });
  const errs = [];
  page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
  page.on('pageerror', (e) => errs.push('PAGEERROR ' + e.message));
  await page.goto(URL); await page.waitForTimeout(700);
  await page.screenshot({ path: `${OUT}/n3-title.png` });
  await page.click('.mv button[data-mv="block"]'); await page.waitForTimeout(150);
  const noteBlock = await page.textContent('.mv-note');
  await page.click('.mv button[data-mv="swap"]');
  await page.click('#b-new'); if (await page.isVisible('#b-intro')) await page.click('#b-intro');
  await page.evaluate(() => NH.app.setPicks(['saebyeok', 'dalmuri', 'noeul']));
  await page.waitForTimeout(500); await page.screenshot({ path: `${OUT}/n3-select.png` });
  await page.click('#b-go');
  await page.evaluate(() => {
    const enc = { id: 'swing', name: '시험', hourStart: 9, graspIn: 6, heroes: [1, 5, 2], enemies: [{ k: 'pend', pos: 9 }, { k: 'bell', pos: 3 }, { k: 'cog', pos: 7 }] };
    const s = NH.E.createBattle(enc, NH.app.run.party, [], 3); s.ten = 78;
    NH.app.toBattle(s);
  });
  const idle = async () => { for (let i = 0; i < 400; i++) { if (await page.evaluate(() => NH.B.idle())) return; await page.waitForTimeout(25); } throw new Error('not idle'); };
  await idle(); await page.waitForTimeout(1700);
  await page.screenshot({ path: `${OUT}/n3-battle.png` });
  // 해킹 고르기
  await page.click('.hkb'); await page.waitForTimeout(200);
  await page.screenshot({ path: `${OUT}/n3-hackmode.png` });
  await page.click('.hkc[data-h="turn"]');
  await page.evaluate(() => NH.B.tapSlot(3)); await page.waitForTimeout(200);
  await page.screenshot({ path: `${OUT}/n3-hackpv.png` });
  await page.click('#b-ok'); await idle(); await page.waitForTimeout(500);
  const afterHack = await page.evaluate(() => ({ ten: NH.B.state().ten, phase: NH.B.state().phase, who: NH.E.unit(NH.B.state(), NH.B.state().active).kind }));
  // 새벽이 기술(되감기)을 쓰고 넘어가서, 달무리 차례… 대신 그냥 기다린다
  await page.evaluate(() => NH.B.doAct({ type: 'wait' })); await idle();
  // 노을(2): 종(3)을 내려베기 + 끊기
  await page.evaluate(() => { NH.B.state().ten = 64; NH.B.refresh(); NH.B.choose({ type: 'strike', slot: 3 }); }); await page.waitForTimeout(200);
  await page.screenshot({ path: `${OUT}/n3-rcpv.png` });
  await page.click('#b-rc');
  for (let i = 0; i < 6; i++) { await page.waitForTimeout(110); await page.screenshot({ path: `${OUT}/n3-rcfx${i}.png`, clip: { x: 0, y: 70, width: 390, height: 460 } }); } // 끊기 연출을 이어 찍는다
  await idle(); await page.waitForTimeout(300);
  const afterRc = await page.evaluate(() => ({ ten: NH.B.state().ten, hand: NH.B.state().hand, who: NH.E.unit(NH.B.state(), NH.B.state().active).kind }));
  // 노을 가르기를 써서 제 시각 표시를 본다
  const sk = await page.evaluate(() => { const L = NH.B.legal(); return L.skill.ready && L.skill.targets.length ? L.skill.targets[0] : -1; });
  if (sk >= 0) { await page.evaluate((t) => NH.B.doAct({ type: 'skill', slot: t }), sk); } else { await page.evaluate(() => NH.B.doAct({ type: 'wait' })); }
  await idle(); await page.waitForTimeout(400);
  await page.screenshot({ path: `${OUT}/n3-after.png` });
  // 규칙 시트
  await page.click('#b-rules'); await page.waitForTimeout(200);
  await page.screenshot({ path: `${OUT}/n3-rules.png` });
  await page.click('#rules .mv button[data-mv="block"]'); await page.waitForTimeout(100);
  const live = await page.evaluate(() => ({ move: NH.B.state().move, swaps: NH.B.legal() ? NH.B.legal().step.swaps.length : -1 }));
  console.log(JSON.stringify({ noteBlock, afterHack, afterRc, sk, live, errs }));
  await browser.close();
  if (errs.length) process.exit(1);
})();
