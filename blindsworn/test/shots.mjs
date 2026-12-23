// 장면별 화면 확인. node shots.mjs [p|l] 
import { open } from './lib.mjs';
const land = process.argv[2] === 'l', only = process.argv[3], sz = land ? { w: 1280, h: 720, touch: false } : {}; const T = land ? 'l_' : 'p_';
const jobs = {
  tell: ['cedric', '0n', async (g, run) => { await run(s => s.left < .26); }],
  dark: ['berka', '0n 1n 2n', async (g, run) => { await run(s => s.left < .9); await run(s => s.left < .35, true); }],
  gae: ['laszlo', '0n', async (g, run) => { await run(s => s.left < .6); await run(s => s.left < .02, true); await g.p.evaluate(() => { const n = __bs.DUEL.nextS(); __bs.DUEL.flick(n.dir * Math.PI / 4); }); for (let i = 0; i < 6; i++) await g.p.evaluate(() => { __bs.step(1 / 60); __bs.draw(); }); }],
  gap: ['konrad', '0h', async (g) => { await g.p.evaluate(() => { const S = __bs.DUEL.S; S.strikes.forEach(s => s.st = 'done'); S.clear = true; }); await g.p.evaluate(() => { for (let i = 0; i < 60; i++) { __bs.step(1 / 60); } }); await g.p.evaluate(() => { const a = __bs.DUEL.S.act; if (a.w) __bs.DUEL.flick(a.w.dir * Math.PI / 4); for (let i = 0; i < 9; i++) { __bs.step(1 / 60); __bs.draw(); } }); }],
  decoy: ['lisette', '0d 1d', async (g, run) => { await run(s => s.left < .8); await run(s => s.left < .3, true); }],
  twin: ['grete', '0x', async (g, run) => { await run(s => s.left < .25); }],
  light: ['lucia', '0c', async (g, run) => { await g.p.evaluate(() => { __bs.DUEL.S.glare = .7; }); await run(s => s.left < .5); }],
  near: ['nebel', '0n', async (g, run) => { await run(s => s.left < .8); await g.p.evaluate(() => { __bs.DUEL.S.near = .6; }); await run(s => s.left < .3, true); }],
  peek: ['joachim', '0n', async (g, run) => { await run(s => s.left < .6); await run(s => s.left < .35, true); }],
  talk: ['eleonore', null, async g => { await g.p.evaluate(() => { const S = __bs.DUEL.S; S.act = { type: 'talk', i: 0, until: S.t + 9 }; S.strikes = []; __bs.UI.say(KNIGHTS.eleonore.talk[0], { who: '엘레오노르', need: 1.2 }); for (let i = 0; i < 50; i++) __bs.step(1 / 60); __bs.draw(); }); }],
  talkshut: ['sibyl', null, async g => { await g.p.evaluate(() => { const S = __bs.DUEL.S; S.act = { type: 'talk', i: 1, until: S.t + 9 }; S.strikes = []; __bs.UI.say(KNIGHTS.sibyl.talk[0], { who: '시빌', need: 1.2 }); __bs.IN.S.down = true; __bs.IN.S.t0 = -9e9; for (let i = 0; i < 95; i++) __bs.step(1 / 60); __bs.draw(); }); }],
};
const run1 = async ([name, [id, ph, fn]]) => {
  const g = await open({ ...sz, manual: true, save: { seats: {} } });
  await g.p.evaluate(([id, ph]) => { __bs.SC.duel(id, true); __bs.IN.S.px = .5; __bs.IN.S.py = .4; for (let i = 0; i < 20; i++) __bs.step(1 / 60); if (ph) __bs.DUEL._force(ph); }, [id, ph]);
  const run = (cond, down) => g.p.evaluate(([c, d]) => { const f = eval(c); if (d) { __bs.IN.S.down = true; __bs.IN.S.t0 = -9e9; } for (let i = 0; i < 900; i++) { __bs.step(1 / 60); const n = __bs.DUEL.nextS(); if (!n || f({ left: n.t - __bs.DUEL.S.t })) break; } __bs.draw(); }, [cond.toString(), down]);
  await fn(g, run); await g.shot(T + name); if (g.errors.length) console.log(name, g.errors); await g.b.close();
};
const L = Object.entries(jobs).filter(([k]) => !only || only.split(',').includes(k)); const q = [...L]; await Promise.all([0, 1, 2, 3].map(async () => { while (q.length) await run1(q.shift()); }));
