// 화면 검사: 실제 페이지를 열고 봇으로 진행시키며 순간마다 찍는다.  node test/shots.mjs [이름 일부]
import { serve } from './serve.mjs'; import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
const { chromium } = await import('playwright').catch(() => import('/opt/node22/lib/node_modules/playwright/index.mjs'));
export const out = path.join(path.dirname(fileURLToPath(import.meta.url)), 'out'); fs.mkdirSync(out, { recursive: true });
export async function open(port, vp = { width: 1280, height: 720 }, dsf = 1, live = false) {
  const s = await serve(port), b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] }), p = await b.newPage({ viewport: vp, deviceScaleFactor: dsf, ignoreHTTPSErrors: false }); const errors = []; p.on('pageerror', e => errors.push(e.message + ' ' + (e.stack || '').split('\n')[1])); p.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|ERR_/.test(m.text())) errors.push(m.text().slice(0, 500)); });
  await p.goto(`http://localhost:${port}/`, { waitUntil: 'domcontentloaded' }); await p.waitForFunction(() => window.__game?.mode === 'title', null, { timeout: 40000 });
  if (live) return { p, errors, close: async () => { await b.close(); s.close(); } };
  // 실시간 대신 손으로 프레임을 넘긴다 (헤드리스는 느려서 실시간이 의미가 없다)
  await p.evaluate(() => { const g = window.__game; g.noAdapt = true; g.frame = () => {}; g.adv = (sec, until) => { const n = Math.round(sec * 60), D = g.post.render; let i = 0; g.post.render = () => {}; for (; i < n; i++) { if (until && until(g)) break; g.tickFrame(1 / 60); } g.post.render = D; g.tickFrame(1 / 600); return i / 60; }; });
  return { p, errors, close: async () => { await b.close(); s.close(); } };
}
