// KNELL — 브라우저 검사.
//   node test/play.mjs [출력 폴더]
// 1) 손으로 누르듯 한 판을 끝까지(화면 갈무리 포함)  2) 자동으로 여러 판(사람/혈족)  3) 이어 하기
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import { serve } from './serve.mjs';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const out = process.argv[2] || '/tmp/knell-shots';
fs.mkdirSync(out, { recursive: true });
const { srv, url } = await serve(0);
const browser = await chromium.launch();
const errors = [];
let fails = 0;
const ok = (cond, msg) => {
  if (!cond) fails++;
  console.log((cond ? '  통과  ' : '  실패  ') + msg);
};

async function newPage(w, hgt, scale = 1) {
  const ctx = await browser.newContext({ viewport: { width: w, height: hgt }, deviceScaleFactor: scale });
  const page = await ctx.newPage();
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto(url);
  await page.waitForFunction(() => window.__knell);
  await page.evaluate(() => document.fonts.ready);
  return page;
}

// ── 1) 손으로 한 판
async function manual(w, hgt, tag, opts) {
  const page = await newPage(w, hgt, 1);
  const shot = (name) => page.screenshot({ path: path.join(out, `${tag}-${name}.png`) });
  await page.waitForTimeout(400);
  await shot('01-title');
  await page.evaluate((o) => void window.__knell.start(o), opts);
  const seen = new Set();
  const once = async (name) => {
    if (seen.has(name)) return;
    seen.add(name);
    await page.waitForTimeout(120);
    await shot(name);
  };
  let turn = 0;
  let done = false;
  const t0 = Date.now();
  while (!done && Date.now() - t0 < 170000) {
    const state = await page.evaluate(() => {
      const vis = (id) => !document.getElementById(id).hidden;
      const dock = [...document.querySelectorAll('#dock button')].map((b) => ({ t: b.firstChild ? b.firstChild.textContent : '', chip: b.classList.contains('chip2'), pressed: b.getAttribute('aria-pressed'), dis: b.disabled }));
      return {
        scene: vis('scene'),
        hub: vis('hub'),
        foot: [...document.querySelectorAll('#sceneFoot button')].map((b) => b.dataset.v),
        dock,
        tray: !document.getElementById('tray').hidden,
        open: document.querySelectorAll('.pcard.open').length,
        stones: document.querySelectorAll('#hubRose .pane.vote-yes, #hubRose .pane.vote-no').length,
        late: document.getElementById('note').textContent,
        next: !document.getElementById('sayNext').hidden,
        say: document.getElementById('sayText').textContent,
      };
    });
    if (state.scene) {
      if (state.foot.includes('review')) {
        await once('90-ending');
        done = true;
        break;
      }
      if (state.foot.length) {
        if (state.foot.includes('next') && !seen.has('02-intro')) await once('02-intro');
        else if (!state.foot.includes('skip') && !seen.has('03-role') && (await page.locator('.rolecard').count())) await once('03-role');
        else if (await page.locator('.verdict-frame').count()) await once('80-verdict');
        await page.locator('#sceneFoot button').first().click();
      } else await page.locator('#sceneBody').click();
      await page.waitForTimeout(150);
      continue;
    }
    if (state.tray && state.open >= 2) await once('40-cards');
    if (state.stones >= 7) await once('30-stones');
    if (state.late) await once('35-late');
    const live = state.dock.filter((b) => !b.dis);
    if (live.length) {
      const labels = live.map((b) => b.t);
      const chips = state.dock.filter((b) => b.chip);
      if (labels.includes('흰 돌')) {
        await once('20-vote');
        await page.locator('#dock button', { hasText: turn % 5 === 3 ? '검은 돌' : '흰 돌' }).click();
      } else if (labels.includes('몰아세운다')) {
        await once('10-talk');
        const pickVerb = ['몰아세운다', '캐묻는다', '지켜본다', '감싼다', '지켜본다'][turn % 5];
        await page.locator('#dock button', { hasText: pickVerb }).click();
      } else if (chips.length && chips[0].pressed !== null) {
        // 조 짜기 / 이름 부르기
        await once(labels.some((x) => x.includes('이 둘')) || state.dock.some((b) => b.t === '이 둘이다') ? '70-naming' : '15-propose');
        const confirm = state.dock.find((b) => !b.chip);
        if (confirm && !confirm.dis) await page.locator('#dock button:not(.chip2)').click();
        else {
          const i = state.dock.findIndex((b) => b.chip && b.pressed === 'false');
          await page.locator('#dock button.chip2').nth(i).click();
        }
      } else if (chips.length) {
        await once('12-target');
        await page.locator('#dock button.chip2').nth(turn % chips.length).click();
      } else if (labels.some((x) => x.includes('아니네'))) {
        await once('18-reply');
        await page.locator('#dock button').nth(turn % 2).click();
      } else await page.locator('#dock button').first().click();
      turn++;
      await page.waitForTimeout(120);
      continue;
    }
    if (state.next) {
      if (state.say.length > 3 && !seen.has('05-line')) await once('05-line');
      await page.locator('#say').click();
    }
    await page.waitForTimeout(90);
  }
  ok(done, `${tag}: 손으로 한 판을 끝까지 (${Math.round((Date.now() - t0) / 1000)}초)`);
  if (done) {
    await page.locator('#sceneFoot button[data-v="review"]').click();
    await page.waitForTimeout(300);
    await shot('95-review');
    const reviewLen = await page.evaluate(() => document.getElementById('sheetBody').textContent.length);
    ok(reviewLen > 200, `${tag}: 복기 내용 ${reviewLen}자`);
    await page.locator('#sheetClose').click();
  }
  // 넘침 검사
  const over = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
  ok(!over, `${tag}: 가로 넘침 없음`);
  await page.context().close();
}

// ── 2) 자동으로 여러 판
async function autoRuns() {
  const page = await newPage(390, 760);
  const res = await page.evaluate(async () => {
    const K = window.__knell;
    K.instant(true);
    const out = [];
    for (let i = 0; i < 24; i++) {
      let r = i * 7 + 3;
      const rnd = () => ((r = (r * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
      K.auto((kind, ctx) => {
        if (kind === 'propose') return ctx.seats.slice().sort(() => rnd() - 0.5).slice(0, ctx.n);
        if (kind === 'vote') return rnd() < 0.7;
        if (kind === 'card') return ctx.vamp && rnd() < 0.6 ? 'blood' : 'guard';
        if (kind === 'talk') return rnd() < 0.5 ? null : { verb: ['accuse', 'press', 'vouch'][Math.floor(rnd() * 3)], target: ctx.others[Math.floor(rnd() * ctx.others.length)] };
        if (kind === 'reply') return ['deny', 'counter', 'shrug'][Math.floor(rnd() * 3)];
        if (kind === 'suspect') return rnd() < 0.3 ? null : ctx.others[Math.floor(rnd() * ctx.others.length)];
        if (kind === 'name') return ctx.others.slice().sort(() => rnd() - 0.5).slice(0, 2);
      });
      K.start({ seed: 5000 + i * 131, you: i % 2 ? 'vamp' : 'human' });
      // 결말 화면이 뜰 때까지
      const t0 = Date.now();
      for (;;) {
        await new Promise((r2) => setTimeout(r2, 5));
        const foot = [...document.querySelectorAll('#sceneFoot button')].map((b) => b.dataset.v);
        if (!document.getElementById('scene').hidden && foot.includes('review')) break;
        if (!document.getElementById('scene').hidden && foot.length) document.querySelector('#sceneFoot button').click();
        if (Date.now() - t0 > 8000) break;
      }
      const L = K.S.last;
      out.push(L ? { key: L.key, nights: L.G.st.night, you: L.G.st.vamp.you, says: L.G.st.log.filter((e) => e.t === 'say').length, title: document.querySelector('.scene-title').textContent } : { key: 'TIMEOUT' });
      K.S.last = null;
    }
    K.auto(null);
    K.instant(false);
    return { out, meta: K.store.data.meta };
  });
  const keys = {};
  for (const r of res.out) keys[r.key] = (keys[r.key] || 0) + 1;
  console.log('  결말 분포', JSON.stringify(keys));
  ok(!keys.TIMEOUT, '자동 24판 모두 결말에 닿음');
  ok(res.meta.games === 24, `판 수 기록 ${res.meta.games}`);
  ok(Object.keys(res.meta.book).length >= 10, `수첩에 쌓인 기사 ${Object.keys(res.meta.book).length}명`);
  // 수첩과 규칙 종이
  await page.evaluate(() => window.__knell.S.gen++);
  await page.reload();
  await page.waitForFunction(() => window.__knell);
  await page.locator('#btnBook').click();
  await page.waitForTimeout(300);
  await page.screenshot({ path: path.join(out, 'phone-97-book.png') });
  await page.locator('#sheetClose').click();
  await page.locator('#btnRules').click();
  await page.waitForTimeout(200);
  await page.screenshot({ path: path.join(out, 'phone-98-rules.png') });
  await page.context().close();
}

// ── 3) 이어 하기: 중간에 새로 고쳐도 같은 판이 같은 자리에서 이어진다
async function resume() {
  const page = await newPage(390, 760);
  const snap = () => page.evaluate(() => ({ log: window.__knell.S.G.st.log.length, night: window.__knell.S.G.st.night, inputs: window.__knell.store.data.run.inputs.length, seats: window.__knell.S.G.st.seats.join() }));
  await page.evaluate(() => {
    const K = window.__knell;
    K.instant(true);
    let n = 0;
    K.auto((kind, ctx) => {
      if (++n > 9) throw new Error('STOP');
      if (kind === 'propose') return ctx.seats.slice(0, ctx.n);
      if (kind === 'vote') return true;
      if (kind === 'card') return 'guard';
      if (kind === 'talk') return null;
      if (kind === 'reply') return 'deny';
      if (kind === 'suspect') return null;
      return null;
    });
    return K.start({ seed: 424242, you: 'human' }).catch(() => 0);
  });
  await page.waitForTimeout(300);
  const before = await snap();
  await page.reload();
  await page.waitForFunction(() => window.__knell);
  ok(await page.locator('#btnContinue').isVisible(), '새로 고친 뒤 "이어서 한다"가 보인다');
  await page.locator('#btnContinue').click();
  // 마지막 선택 뒤의 말은 다시 들려준다. 다음 선택이 나올 때까지 넘긴다.
  for (let i = 0; i < 80; i++) {
    await page.waitForTimeout(120);
    if (await page.locator('#dock button').count()) break;
    await page.locator('#say').click();
  }
  const after = await snap();
  ok(after.seats === before.seats && after.inputs === before.inputs && after.night === before.night && after.log === before.log, `이어 하기: 밤 ${before.night}→${after.night}, 선택 ${before.inputs}→${after.inputs}, 기록 ${before.log}→${after.log}`);
  await page.screenshot({ path: path.join(out, 'phone-99-resumed.png') });
  await page.context().close();
}

if (!process.argv.includes('--quick')) {
  await manual(390, 760, 'phone', { seed: 20261225, you: 'human' });
  await manual(1280, 800, 'wide', { seed: 777, you: 'vamp' });
}
await autoRuns();
await resume();
ok(errors.length === 0, `콘솔 오류 ${errors.length}건` + (errors.length ? '\n' + errors.slice(0, 5).join('\n') : ''));
await browser.close();
srv.close();
console.log(fails ? `실패 ${fails}건` : '전부 통과', '· 갈무리:', out);
process.exit(fails ? 1 : 0);
