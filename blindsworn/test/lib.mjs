// 공용: 게임을 열고, 필요하면 시계를 손으로 돌린다
import path from 'path'; import fs from 'fs'; import { fileURLToPath } from 'url';
const { chromium } = await import('playwright').catch(() => import('/opt/node22/lib/node_modules/playwright/index.mjs'));
export const here = path.dirname(fileURLToPath(import.meta.url)), out = path.join(here, 'out'); fs.mkdirSync(out, { recursive: true });
export async function open({ w = 390, h = 844, touch = true, save = null, manual = false, dpr = 1 } = {}) {
  const px = process.env.HTTPS_PROXY || process.env.https_proxy;
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'], ...(px ? { proxy: { server: px } } : {}) });
  const c = await b.newContext({ viewport: { width: w, height: h }, hasTouch: touch, isMobile: touch, deviceScaleFactor: dpr, ignoreHTTPSErrors: true }); const p = await c.newPage(), errors = [];
  p.on('pageerror', e => errors.push(e.message)); p.on('console', m => { if (m.type() === 'error' && !/ERR_|Failed to load/.test(m.text())) errors.push(m.text()); });
  if (save) await p.addInitScript(s => localStorage.setItem('blindsworn.v1', JSON.stringify(s)), Object.assign({ v: 1, tut: true, cold: true, first: true, seats: {}, diff: 'normal', sound: true, calm: false, vib: false, endings: [], stats: { gae: 0, death: 0, time: 0 } }, save));
  await p.goto('file://' + path.join(here, '..', 'index.html')); await p.waitForFunction(() => window.__bs && window.__bs.SC.cur, null, { timeout: 30000 }); if (manual) await p.evaluate(() => { window.__manual = true; });
  return { b, p, errors, shot: n => p.screenshot({ path: path.join(out, n + '.png') }) };
}
