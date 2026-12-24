// 처음부터 끝까지 한 번 돌려 본다 (봇이 춘다). 흐름이 막히거나 오류가 나면 1로 끝난다.  node test/play.mjs [solo|watch|duo|tall]
import { open, out } from './shots.mjs'; import path from 'path';
const only = process.argv[2]; let bad = 0;
const T0 = Date.now(), say = (n, m) => console.log(`${((Date.now() - T0) / 1000).toFixed(0).padStart(3)}s  ${n.padEnd(6)} ${m}`);
async function session(name, port, vp, fn) {
  if (only && only !== name) return; const { p, errors, close } = await open(port, vp); const adv = (s, u) => p.evaluate(([s, u]) => __game.adv(s, u ? new Function('g', 'return ' + u) : null), [s, u]);
  const shot = async n => { await p.waitForTimeout(60); await p.screenshot({ path: path.join(out, `p_${name}_${n}.png`) }); }; const until = async (s, u, what) => { const t = await adv(s, u); if (t >= s - .02) { bad++; say(name, `막힘: ${what} (${s}초 안에 안 됨) ` + JSON.stringify(await p.evaluate(() => ({ mode: __game.mode, n: __game.stage?.night, t: __game.stage?.tick, y: __game.S.yard })))); throw new Error('막힘'); } return t; };
  try { await fn({ p, adv, shot, until }); say(name, '끝까지 됐다'); } catch (e) { if (e.message !== '막힘') { bad++; say(name, '실패 ' + e.message.slice(0, 300)); } await shot('FAIL').catch(() => {}); } if (errors.length) { bad++; say(name, '오류 ' + [...new Set(errors)].slice(0, 4).join('\n')); } await close();
}
// 사람 손 대신 봇을 입력에 꽂는다
const hands = (p, skill, duo) => p.evaluate(([skill, duo]) => { const g = __game, B = [new g.Bot(0, skill, 1), new g.Bot(1, skill, 2)]; g.in.get = s => g.stage && (s === 0 || duo) ? B[s].think(g.stage) : { mx: 0, mz: 0 }; }, [skill, duo]);
const click = async (p, sel, i = 0) => { await p.waitForTimeout(200); return p.evaluate(([sel, i]) => document.querySelectorAll(sel)[i].click(), [sel, i]); };
const ok = p => p.evaluate(() => { __game.in.nav.ok = true; __game.tickFrame(1 / 60); });
async function toFire({ p, until, adv, shot }, y) { await until(400, `g.mode==='replay'`, `${y + 1}번째 마당을 못 깸`); if (!y) { await adv(2.4); await shot('replay'); } await ok(p); await until(12, `g.mode==='fire'`, '불가로 못 감'); await adv(3); await shot(`fire${y}`); }
async function fire({ p, adv, shot, until }, y, pick) {
  for (let i = 0; i < 24; i++) { const st = await p.evaluate(() => ({ cards: !document.querySelector('#cards').hidden, ask: !document.querySelector('#talk').hidden && document.querySelectorAll('#talk .menu button').length })); if (st.cards) break; if (st.ask) await click(p, '#talk .menu button', pick); else await ok(p); await adv(.5); }
  if (y === 0) { await adv(.6); await shot('cards'); } await click(p, '#cards button', y % 3); await adv(1.2); if (y === 0) await shot('burn'); await until(14, `g.mode==='meet'`, '다음 마당으로 못 감'); await adv(3); await shot(`meet${y + 1}`);
}
async function run(c, end, duo) {
  const { p, adv, shot, until } = c; await hands(p, .86, duo); await click(p, '#title .menu button', duo ? 1 : 0); await adv(2.2); await shot('intro'); await until(30, `g.mode==='fight'`, '시작이 안 됨'); if (!duo) { await adv(1); await p.evaluate(() => { __game.in.nav.fold = true; __game.tickFrame(1 / 60); }); await adv(2); } await until(60, `!g.tut&&g.mode==='fight'`, '첫 마당이 안 옴');
  for (let y = 0; y < 3; y++) { await adv(6); if (duo || y) await shot(`fight${y}`); await toFire(c, y); await fire(c, y, end); await until(12, `g.mode==='fight'`, '마당 시작이 안 됨'); }
  await adv(9); await shot('fight3'); await until(500, `g.mode==='alone'`, '큰마당을 못 깸'); await adv(1.6); await shot('alone'); await until(30, `g.stage.finale`, '마지막 받기로 못 감'); await hands(p, 1, duo); await adv(4.6); await shot('last'); await until(200, `g.finalOver==='won'`, '마지막 합이 안 됨'); await adv(.2); await shot('lasthap'); await adv(2.4); await shot('partner'); await until(10, `g.mode==='pair'`, '결말로 못 감'); await adv(2); await shot('pair');
  for (let i = 0; i < 12 && await p.evaluate(() => document.querySelectorAll('#talk .menu button').length < 2); i++) { await ok(p); await adv(.5); } await shot('choice'); await click(p, '#talk .menu button', end);
  if (!end) { await until(10, `g.mode==='dawn'`, '새벽이 안 옴'); await adv(9); await p.evaluate(() => document.querySelector('#roll').getAnimations()[0].currentTime = 12000); await shot('dawn'); await until(60, `g.partnerBurn`, '다 안 탐'); await adv(4); await shot('dawn2'); } await until(60, `g.mode==='title'`, '첫 화면으로 못 돌아옴'); await adv(1); await shot('title2');
}
await Promise.all([
  session('solo', 5311, { width: 1280, height: 720 }, c => run(c, 0, false)),
  session('duo', 5312, { width: 1280, height: 800 }, c => run(c, 1, true)),
  session('watch', 5313, { width: 844, height: 390 }, async ({ p, adv, shot, until }) => { await click(p, '#title .menu button', 2); for (let y = 0; y < 4; y++) { await until(300, `g.mode==='${y < 3 ? 'fire' : 'alone'}'`, `구경 ${y + 1}번째 마당`); if (y < 3) { await adv(3); await shot('fire' + y); await until(60, `g.mode==='fight'`, '구경 다음 마당'); await adv(7); await shot('fight' + y); } } await until(200, `g.mode==='dawn'||g.mode==='title'`, '구경 결말'); await adv(5); await shot('end'); await until(90, `g.mode==='title'`, '구경 끝'); }),
  session('tall', 5314, { width: 412, height: 890 }, async ({ p, adv, shot, until }) => { await adv(1); await shot('title'); await click(p, '#title .menu button', 2); await adv(3); await shot('meet'); await until(20, `g.mode==='fight'&&g.stage.tick>150`, '시작'); await shot('fight'); await until(90, `g.mode==='fight'&&g.stage.night===2&&g.stage.tick>260`, '둘째 밤'); await shot('n2'); await until(200, `g.mode==='fire'`, '불가'); await adv(3); await shot('fire'); await until(60, `!document.querySelector('#cards').hidden`, '가락'); await shot('cards'); }),
]);
console.log(bad ? `문제 ${bad}건` : '모두 통과'); process.exit(bad ? 1 : 0);
