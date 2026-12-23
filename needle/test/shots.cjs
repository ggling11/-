// 화면 확인용: 주요 화면을 폰/넓은 화면 크기로 찍는다.
const { chromium } = require('playwright');
(async () => {
const OUT = process.env.OUT || require('path').join(__dirname, 'shots');
require('fs').mkdirSync(OUT, { recursive: true });
const URL = process.env.URL || 'http://localhost:8765/index.html';
const which = process.argv[2] || 'phone';
const PARTY = (process.env.PARTY || 'noeul,chalna,dalmuri').split(',');
const vp = which === 'wide' ? { width: 1280, height: 800 } : { width: 390, height: 800 };
const browser = await chromium.launch(process.env.HTTPS_PROXY ? { proxy: { server: process.env.HTTPS_PROXY, bypass: 'localhost,127.0.0.1' } } : {});
const page = await browser.newPage({ viewport: vp, deviceScaleFactor: 1 });
const errs = [];
page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
page.on('pageerror', (e) => errs.push('PAGEERROR ' + e.message));
await page.goto(URL);
await page.waitForTimeout(1500);
const shot = (n) => page.screenshot({ path: `${OUT}/${which}-${n}.png` });
await shot('1-title');
await page.click('#b-new'); await page.waitForTimeout(4800); await shot('2-intro');
await page.click('#b-intro'); await page.waitForTimeout(600); await shot('3-select');
await page.evaluate((p) => NH.app.setPicks(p), PARTY);
await page.waitForTimeout(300); await shot('4-select3');
await page.click('#b-go'); await page.waitForTimeout(900); await shot('5-map');
await page.click('#b-enter'); await page.waitForTimeout(3200); await shot('6-battle');
console.log(JSON.stringify(await page.evaluate(() => ({ idle: NH.B.idle(), legal: NH.B.legal(), hand: NH.B.state().hand }))));
console.log('errors:', errs);
await browser.close();
})();
