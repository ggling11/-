// 특정 상대와의 전투 화면을 찍는다. node test/bossshot.mjs <out> <w> <h> boss:vivienne beast:twinhead ...
import { createRequire } from 'node:module';
import fs from 'node:fs';
import { serve } from './serve.mjs';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const [out, w, h, ...foes] = process.argv.slice(2);
fs.mkdirSync(out, { recursive: true });
const { srv, url } = await serve(0);
const browser = await chromium.launch();
const errors = [];
for (const foe of foes) {
  const [kind, id] = foe.split(':');
  const page = await (await browser.newContext({ viewport: { width: +w, height: +h }, hasTouch: +w < 700, isMobile: +w < 700 })).newPage();
  page.on('pageerror', (e) => errors.push(foe + ' PAGEERROR ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(foe + ' ' + m.text()); });
  await page.goto(url); await page.waitForTimeout(900);
  await page.evaluate(() => { window.__knell.store.data.hints = { tutorial: 9, howl: 9, twin: 9 }; });
  await page.click('#btnStart'); await page.waitForTimeout(300);
  await page.click('#sceneFoot .btn:last-child'); await page.waitForTimeout(700);
  await page.evaluate(([kind, id]) => { window.__knell.fight({ [kind]: id }); }, [kind, id]);
  await page.waitForTimeout(1200); await page.screenshot({ path: `${out}/${id}-0intro.png` });
  // 첫 예고가 화면에 있을 때
  await page.waitForFunction(() => { const b = window.__knell.S.battle; return b && b.attacks.some((a) => a.tHit - b.t < 420 && a.tHit - b.t > 250); }, null, { timeout: 15000, polling: 16 });
  await page.screenshot({ path: `${out}/${id}-1telegraph.png` });
  await page.evaluate(() => window.__knell.autoBattle({ parry: 1, jitter: 20, perfect: 0, restraint: 1 }, 1));
  await page.waitForFunction(() => window.__knell.S.battle.gap, null, { timeout: 15000, polling: 16 });
  await page.waitForTimeout(120); await page.screenshot({ path: `${out}/${id}-2gap.png` });
  await page.waitForFunction(() => window.__knell.S.battle.howl || window.__knell.S.battle.attacks.filter((a) => a.twin).length, null, { timeout: 40000, polling: 16 }).catch(() => {});
  await page.waitForTimeout(350); await page.screenshot({ path: `${out}/${id}-3special.png` });
  await page.close();
}
console.log('errors:', errors.length ? errors : 'none');
await browser.close(); srv.close();
