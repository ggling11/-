// 배우기를 처음부터 끝까지, 화면의 안내만 보고 따라 하는 손으로 해 본다. 누르는 때는 일부러 0.12초쯤 흔든다.  node test/learn.mjs
import { open, out } from './shots.mjs'; import path from 'path'; let bad = 0; const ok = (n, v, x = '') => { console.log(v ? '  통과' : '  실패', n, x); if (!v) bad++; };
const { p, errors, close } = await open(5341, { width: 1280, height: 720 }); const shot = n => p.waitForTimeout(60).then(() => p.screenshot({ path: path.join(out, `t_${n}.png`) })), adv = (s, u) => p.evaluate(([s, u]) => __game.adv(s, u ? new Function('g', 'return ' + u) : null), [s, u]);
// 안내를 따르는 손: 갈 곳으로 걷고, 멈춰서 기다려 주면 조금 있다 누르고, 고리가 닿을 때 (흔들리며) 누른다
await p.evaluate(() => { const g = __game; let hold = 0, plan = null, seed = 7; const R = () => (seed = (seed * 16807) % 2147483647) / 2147483647, G = () => Math.sqrt(-2 * Math.log(1 - R())) * Math.cos(6.283 * R()); g.log = [];
  g.hand = () => { const S = g.stage, T = g.tut; if (!T || g.mode !== 'fight') return; const b = S.live[0], bt = S.beats.find(x => !x.done); let to = null;
    if (T.k === 'walk') to = T.spot; else if (T.k === 'strike') to = [2.6, -.65]; else if (T.k === 'rescue') to = [3.4, 1.2]; else if (T.k === 'recv') to = [0, 4]; else if (T.k === 'shade') to = bt && bt.t - S.tick < 60 ? [0, 9.5] : [0, 3.6];
    const d = g.in.down; for (const k of ['KeyA', 'KeyD', 'KeyW', 'KeyS']) d.delete(k); if (to) { const x = to[0] - b.x, z = to[1] - b.z; if (x < -.3) d.add('KeyA'); if (x > .3) d.add('KeyD'); if (z < -.3) d.add('KeyW'); if (z > .3) d.add('KeyS'); }
    if (g.holding) { if (++hold === 1) g.log.push('hold ' + T.k); if (hold > 50) { g.in.edge[0][g.holding] = true; hold = 0; } return; } hold = 0;
    if (T.n < 1 || !bt) return; const id = T.k + bt.i; if (T.k === 'recv' && plan?.id !== id) plan = { id, at: bt.t - 3 + G() * 7.2 }; if (T.k === 'strike' && plan?.id !== id && S.tick < bt.t) plan = { id, at: bt.t + 5 + G() * 7.2 };
    if (plan && !plan.done && S.tick >= plan.at) { plan.done = true; g.in.edge[0][T.k] = true; } };
  const t = g.tickFrame.bind(g); g.tickFrame = dt => { g.hand(); t(dt); }; });
await p.evaluate(() => [...document.querySelectorAll('#title .menu button')].find(b => b.textContent.includes('배우기')).click());
for (const [k, s] of [['walk', 20], ['recv', 30], ['strike', 40], ['rescue', 60], ['shade', 30]]) {
  const t0 = await adv(8, `g.tut&&g.tut.k==='${k}'&&g.mode==='fight'&&g.fade<.05`); await adv(.4); await shot(k + '0');
  if (k !== 'walk' && k !== 'shade') { const t = await adv(12, 'g.holding'); ok(`${k}: 처음엔 멈춰서 기다린다`, t < 11.9); await adv(.3); await shot(k + '1'); if (k === 'recv') { await adv(3, 'g.tut.n>=1'); await adv(1); await adv(5, `g.stage.beats.some(b=>!b.done&&b.t-g.stage.tick<16)`); await shot('recv2'); } }
  if (k === 'shade') { await adv(4, `g.stage.beats.some(b=>!b.done&&b.t-g.stage.tick<40)`); await shot('shade1'); }
  const t = await adv(s, `!g.tut||g.tut.n>=g.tut.goal`); ok(`${k}: 해낸다`, t < s - .02, t.toFixed(1) + '초'); await adv(.5); await shot(k + '9');
}
ok('할미 말로 끝난다', await adv(8, `!document.querySelector('#talk').hidden`) < 7.9); await adv(.4); await shot('done'); for (let i = 0; i < 8 && await p.evaluate(() => __game.mode !== 'title'); i++) { await p.evaluate(() => { __game.in.nav.ok = true; __game.tickFrame(1 / 60); }); await adv(.8); } await adv(2, `g.mode==='title'`); ok('첫 화면으로 돌아온다', await p.evaluate(() => __game.mode === 'title'));
ok('배운 것이 저장된다', await p.evaluate(() => JSON.parse(localStorage.getItem('last-night-me.v1')).save?.learned === true)); ok('배우기 표시가 남지 않는다', await p.evaluate(() => document.querySelector('#coach').hidden && document.querySelector('#now').hidden));
console.log(await p.evaluate(() => __game.log.join(', '))); if (errors.length) { bad++; console.log([...new Set(errors)].slice(0, 5)); } await close(); console.log(bad ? `문제 ${bad}건` : '모두 통과'); process.exit(bad ? 1 : 0);
