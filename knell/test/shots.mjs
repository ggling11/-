// 화면을 차례로 띄워 찍는다. node test/shots.mjs [out] [w] [h]
import { createRequire } from 'node:module';
import fs from 'node:fs';
import { serve } from './serve.mjs';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const out = process.argv[2] || 'out';
const W = +process.argv[3] || 390, H = +process.argv[4] || 760;
fs.mkdirSync(out, { recursive: true });
const { srv, url } = await serve(0);
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1, hasTouch: W < 700, isMobile: W < 700 });
const page = await ctx.newPage();
const errors = [];
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
page.on('pageerror', (e) => errors.push('PAGEERROR ' + e.message));
if (process.env.NOFONTS) await page.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.abort());
let n = 0;
const shot = async (name) => { await page.screenshot({ path: `${out}/${String(++n).padStart(2, '0')}-${name}.png` }); };
const click = (sel) => page.click(sel);
const sleep = (ms) => page.waitForTimeout(ms);
const sceneNext = async () => { await page.click('#sceneBody'); await page.waitForSelector('#sceneFoot .btn'); await sleep(900); };

await page.goto(url);
await sleep(1800);
console.log('fonts:', await page.evaluate(() => [...document.fonts].filter((f) => f.status === 'loaded').map((f) => f.family).filter((v, i, a) => a.indexOf(v) === i).join(', ')));
await shot('title');
await click('#btnRules'); await sleep(300); await shot('rules'); await click('#sheetClose');
await click('#btnStart'); await sleep(900); await shot('intro1');
for (let i = 0; i < 4; i++) { await sceneNext(); if (i === 2) await shot('intro3'); await page.click('#sceneFoot .btn'); await sleep(200); }
await sleep(400); await shot('vespers-empty');
// 분대 셋 + 불침번
const seats = await page.evaluate(() => window.__knell.S.st.seats);
for (const id of seats.slice(0, 3)) { await page.click(`#hubRose .pane[data-id="${id}"]`, { force: true }); await sleep(120); }
await shot('vespers-squad');
await page.click(`#hubRose .pane[data-id="${seats[5]}"]`, { force: true }); await sleep(200);
await shot('vespers-ready');
await click('#btnRoster'); await sleep(300); await shot('roster'); await click('#sheetClose');
await click('#btnGo'); await sleep(1200); await shot('battle-intro');
await sleep(1500); await shot('battle-telegraph');
// 길잡이: 멈춘 순간
await page.waitForFunction(() => window.__knell.S.battle && window.__knell.S.battle.freeze, null, { timeout: 15000 });
await sleep(200); await shot('battle-tutor-parry');
let fz = await page.evaluate(() => window.__knell.S.battle.freeze.i);
await page.evaluate((i) => window.__knell.S.view.press(i), fz);
await page.waitForFunction(() => window.__knell.S.battle.freeze && window.__knell.S.battle.freeze.kind === 'strike', null, { timeout: 5000 });
await sleep(150); await shot('battle-tutor-strike');
await page.evaluate(() => { const b = window.__knell.S.battle; window.__knell.S.view.press(b.kn.find((k) => k.i !== b.freeze.not).i); });
await sleep(260); await shot('battle-hap');
await page.evaluate(() => window.__knell.autoBattle());
for (let i = 0; i < 4; i++) { await sleep(2300); await shot('battle-auto' + i); }
await page.waitForSelector('#battleResult:not([hidden])', { timeout: 120000 });
await sleep(300); await shot('battle-result');
await click('#btnAfter'); await sleep(1200); await shot('bell-start');
await sceneNext(); await shot('bell-end'); await page.click('#sceneFoot .btn'); await sleep(900);
await sceneNext(); await shot('matins-feed'); await page.click('#sceneFoot .btn'); await sleep(700);
if (await page.$('#scene:not([hidden])')) { await sceneNext(); await shot('matins-report'); await page.click('#sceneFoot .btn'); await sleep(500); }
await shot('lauds');
await click('#btnLedger'); await sleep(300); await shot('ledger'); await click('#sheetClose');
await page.click(`#hubRose .pane[data-id="${seats[1]}"]`, { force: true }); await sleep(400); await shot('tribunal');
await click('#btnJudge'); await sleep(1700); await shot('execution-1'); await sleep(2600); await shot('execution-2'); await sleep(900); await shot('execution-3');
await sceneNext(); await shot('execution-end'); await page.click('#sceneFoot .btn'); await sleep(500);
await shot('vespers-night2');
console.log('errors:', errors.length ? errors : 'none');
await browser.close(); srv.close();
