// 한 판을 끝까지 돌린다. node test/playthrough.mjs <out> <policy:none|truth|wrong> [skill:sharp|clumsy] [w] [h]
import { createRequire } from 'node:module';
import fs from 'node:fs';
import { serve } from './serve.mjs';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const out = process.argv[2] || 'out';
const policy = process.argv[3] || 'none';
const skillName = process.argv[4] || 'sharp';
const W = +process.argv[5] || 390, H = +process.argv[6] || 760;
const SK = { sharp: { parry: 0.97, jitter: 30, perfect: 0.8, restraint: 1 }, clumsy: { parry: 0.45, jitter: 120, perfect: 0.05, restraint: 0.3 } }[skillName];
fs.mkdirSync(out, { recursive: true });
const { srv, url } = await serve(0);
const browser = await chromium.launch();
const page = await (await browser.newContext({ viewport: { width: W, height: H }, hasTouch: W < 700, isMobile: W < 700 })).newPage();
const errors = [];
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
page.on('pageerror', (e) => errors.push('PAGEERROR ' + e.message + '\n' + e.stack));
let n = 0;
const shot = async (name) => page.screenshot({ path: `${out}/${policy}-${String(++n).padStart(2, '0')}-${name}.png` });
const sleep = (ms) => page.waitForTimeout(ms);
const vis = (sel) => page.evaluate((s) => { const e = document.querySelector(s); return !!e && !e.hidden && e.offsetParent !== null; }, sel);
const state = () => page.evaluate(() => { const S = window.__knell.S; return { phase: S.st && S.st.phase, night: S.st && S.st.night, ending: S.st && S.st.ending && S.st.ending.key, battle: !!S.battle && S.battle.phase, gate: S.st && S.st.gate }; });

await page.goto(url); await sleep(800);
await page.evaluate(() => { window.__knell.store.data.hints = { tutorial: 9, howl: 9, twin: 9 }; });
await page.click('#btnStart'); await sleep(300);
await page.click('#sceneFoot .btn:last-child'); await sleep(700);

const log = [];
let guard = 0, shotBattle = new Set(), shotScene = new Set();
while (guard++ < 2000) {
  const st = await state();
  if (await vis('#title')) break;
  if (await vis('#battle')) {
    if (await vis('#battleResult')) { if (!shotBattle.has('r' + st.night)) { shotBattle.add('r' + st.night); if (st.night >= 6) await shot('result-n' + st.night); } await page.click('#btnAfter'); await sleep(400); continue; }
    const started = await page.evaluate(([sk]) => window.__knell.autoBattle(sk, 6), [SK]);
    if (started && st.night >= 6) { await sleep(1500); await shot('boss'); }
    await sleep(300); continue;
  }
  if (await vis('#scene')) {
    const key = await page.evaluate(() => (document.querySelector('#sceneBody .scene-kicker') || {}).textContent || '');
    if (!(await page.$('#sceneFoot .btn'))) { await page.click('#sceneBody', { position: { x: 20, y: 20 } }).catch(() => {}); await sleep(250); continue; }
    await sleep(700);
    const k2 = key + '@' + st.night + '/' + (await page.evaluate(() => document.querySelector('#sceneBody').textContent.length));
    if (!shotScene.has(key) || st.ending || key === 'ECLIPSIS') { shotScene.add(key); await shot('scene-' + (key || 'x').replace(/\s+/g, '')); }
    if (st.ending) { log.push('ending: ' + st.ending + ' ' + (await page.evaluate(() => JSON.stringify(window.__knell.S.st.ending)))); await page.click('#sceneFoot .btn:last-child'); await sleep(600); break; }
    await page.click('#sceneFoot .btn'); await sleep(300); continue;
  }
  if (await vis('#hub')) {
    if (st.phase === 'vespers') {
      const pick = await page.evaluate(() => { const { S, L } = window.__knell; const st = S.st; const able = st.seats.filter((id) => L.canSortie(st, id)); const squad = able.slice(0, 3); const keeper = st.seats.find((id) => st.k[id].alive && !squad.includes(id)); return { squad, keeper, ecl: st.night >= st.nights }; });
      for (const id of pick.squad) { await page.click(`#hubRose .pane[data-id="${id}"]`, { force: true }); await sleep(60); }
      if (!pick.ecl && pick.keeper) { await page.click(`#hubRose .pane[data-id="${pick.keeper}"]`, { force: true }); await sleep(60); }
      if (st.night === 3 || pick.ecl) await shot('vespers-n' + st.night);
      log.push(`night ${st.night}: squad ${pick.squad.join(',')} keeper ${pick.keeper}` + (pick.ecl ? ' | ' + (await page.evaluate(() => { const st = window.__knell.S.st; return 'vamps alive: ' + st.seats.filter((id) => st.k[id].vamp && st.k[id].alive).join(',') + ' | hp: ' + st.seats.filter((id) => st.k[id].alive).map((id) => id + ':' + st.k[id].hp).join(' ') + ' | gate ' + st.gate; })) : ''));
      await page.click('#btnGo'); await sleep(500); continue;
    }
    if (st.phase === 'lauds') {
      const target = await page.evaluate((policy) => { const { S, L } = window.__knell; const st = S.st; const alive = L.aliveIds(st); if (policy === 'truth') return alive.find((id) => st.k[id].vamp) || null; if (policy === 'wrong') return alive.find((id) => !st.k[id].vamp) || null; return null; }, policy);
      if (st.night === 3) { await shot('lauds-n3'); await page.click('#btnLedger'); await sleep(350); await shot('ledger-n3'); await page.click('#sheetClose'); await sleep(200); }
      if (target) { await page.click(`#hubRose .pane[data-id="${target}"]`, { force: true }); await sleep(350); await page.click('#btnJudge'); log.push(`night ${st.night}: execute ${target}`); await sleep(400); continue; }
      await page.click('#btnPass'); await sleep(400); continue;
    }
  }
  await sleep(200);
}
console.log(log.join('\n'));
console.log('final:', JSON.stringify(await state()), 'guard', guard);
console.log('errors:', errors.length ? errors : 'none');
await browser.close(); srv.close();
