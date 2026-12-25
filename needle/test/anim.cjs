// 움직임 눈으로 보기: 걸음, 자리 바꿈, 문자판 밀림, 늙음의 장면을 이어 찍는다. (연출을 켠 채로)
const { chromium } = require('playwright');
const path = require('path');
const OUT = path.join(__dirname, 'shots');
require('fs').mkdirSync(OUT, { recursive: true });
const URL = process.env.URL || 'http://localhost:8765/index.html';
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 390, height: 800 }, deviceScaleFactor: 2 });
  const errs = [];
  page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
  page.on('pageerror', (e) => errs.push('PAGEERROR ' + e.message));
  await page.goto(URL); await page.waitForTimeout(500);
  await page.click('#b-new'); if (await page.isVisible('#b-intro')) await page.click('#b-intro');
  await page.evaluate(() => NH.app.setPicks(['noeul', 'choseung', 'jaturi']));
  await page.click('#b-go');
  await page.evaluate(() => {
    const enc = { id: 'swing', name: '시험', hourStart: 9, graspIn: 1, heroes: [1, 2, 6], enemies: [{ k: 'pend', pos: 9 }, { k: 'rust', pos: 11 }], quirks: [{ rot: 2, k: 'slip', dir: 1 }] };
    NH.app.toBattle(NH.E.createBattle(enc, NH.app.run.party, [], 3));
  });
  const idle = async () => { for (let i = 0; i < 400; i++) { if (await page.evaluate(() => NH.B.idle())) return; await page.waitForTimeout(25); } throw new Error('not idle'); };
  const box = await page.evaluate(() => { const r = document.getElementById('dial').getBoundingClientRect(); return { x: r.left, y: r.top, width: r.width, height: r.height }; });
  const dial = (n) => page.screenshot({ path: `${OUT}/anim-${n}.png`, clip: box });
  const strip = async (n, clip, frames, gap) => { for (let i = 0; i < frames; i++) { await page.screenshot({ path: `${OUT}/anim-${n}-${i}.png`, clip }); await page.waitForTimeout(gap); } };
  const top = { x: box.x + box.width * 0.42, y: box.y, width: box.width * 0.5, height: box.height * 0.36 };
  await idle();
  await dial('0-idle');
  // 노을(1)이 초승(2)과 자리를 바꾼다
  await page.evaluate(() => NH.B.choose({ type: 'step', slot: 2 })); await page.waitForTimeout(150);
  await page.screenshot({ path: `${OUT}/anim-1-swap-preview.png` });
  await page.evaluate(() => NH.B.confirm());
  await strip('2-swap', top, 6, 55);
  await idle();
  const who = await page.evaluate(() => NH.E.unit(NH.B.state(), NH.B.state().active).kind);
  // 넘겨받은 초승이 빈칸으로 걷는다 … 는 막혀 있으니 기다리고, 노을이 3으로 걷는다
  await page.evaluate(() => NH.B.doAct({ type: 'wait' })); await idle();
  await page.evaluate(() => { NH.B.choose({ type: 'step', slot: 3 }); NH.B.confirm(); });
  await strip('3-walk', top, 6, 55);
  await idle();
  // 한 바퀴를 넘긴다: 밀림과 첫 늙음
  let ages = [];
  for (let i = 0; i < 12; i++) {
    const st = await page.evaluate(() => ({ ph: NH.B.state().phase, age: NH.B.state().age, rot: NH.B.state().rot }));
    if (st.ph !== 'await') break;
    if (ages.indexOf(st.age) < 0) { ages.push(st.age); await dial('4-age' + st.age); }
    await page.evaluate(() => NH.B.doAct({ type: 'wait' }));
    await page.waitForTimeout(300);
    await idle().catch(() => {});
  }
  await page.waitForTimeout(2200);
  await page.screenshot({ path: `${OUT}/anim-5-end.png` });
  console.log(JSON.stringify({ who, ages, screen: await page.evaluate(() => NH.app.screen), errs }));
  await browser.close();
  if (errs.length) process.exit(1);
})();
