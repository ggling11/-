// 봇으로 수백 판을 돌려 규칙이 성립하는지 본다: 이길 수 있는가, 몇 밤이 걸리는가, 기록이 어긋나지 않는가.
//   node test/balance.mjs [판 수=40]      (코어 수만큼 나눠서 동시에 돈다)
import { Worker, isMainThread, parentPort, workerData } from 'worker_threads';
import os from 'os';
import { Stage } from '../src/sim.js';
import { Bot } from '../src/bot.js';
import { BOSSES } from '../src/charts.js';

export function playStage(boss, skill, seed, duo = false, mods = {}) {
  const S = new Stage({ boss, duo, mods }), bots = [new Bot(0, skill, seed), new Bot(1, skill, seed + 99)];
  const nights = []; let ticks = 0, drift = 0;
  while (true) {
    const kinds = {};
    while (!S.over) { for (const e of S.step(bots.map(b => b.think(S)))) { kinds[e.type] = (kinds[e.type] || 0) + 1; if (e.type === 'hap' && e.saved) kinds.savedHap = (kinds.savedHap || 0) + 1; } ticks++; }
    nights.push({ c: S.cracks, len: S.tick, kinds });
    if (S.won) return { won: true, nights, ticks, drift };
    // 결정론: 이번 밤에 난 금보다 다음 밤 예측(아무것도 안 했을 때)이 적으면 기록이 어긋난 것
    const c = S.cracks; S.commitNight(); if (S.plan.cracks < c) drift++;
    if (S.sheets <= 0) return { won: false, nights, ticks, drift };
    S.startNight();
  }
}
const run = ({ duo, b, skill, N }) => {
  const rs = Array.from({ length: N }, (_, i) => playStage(b, skill, i * 13 + 5, duo));
  const w = rs.filter(r => r.won), avg = a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0;
  const drift = rs.reduce((a, r) => a + r.drift, 0), sv = avg(rs.map(r => r.nights.reduce((a, n) => a + (n.kinds.saved || 0), 0)));
  return { drift, line: `${duo ? '둘이' : '혼자'} ${BOSSES[b].name}\t실력 ${skill}\t승 ${(w.length / N * 100).toFixed(0)}%\t밤 ${avg(w.map(r => r.nights.length)).toFixed(1)}\t${avg(w.map(r => r.ticks / 60)).toFixed(0)}초\t구함 ${sv.toFixed(1)}\t어긋남 ${drift}` };
};
if (!isMainThread && workerData?.balance) parentPort.on('message', j => parentPort.postMessage({ k: j.k, ...run(j) }));
else if (import.meta.url === `file://${process.argv[1]}`) {
  const N = +process.argv[2] || 40, jobs = [];
  for (const duo of [false, true]) for (let b = 0; b < BOSSES.length; b++) for (const skill of [0.2, 0.4, 0.65, 0.85, 1]) jobs.push({ k: jobs.length, duo, b, skill, N });
  const res = [], q = [...jobs].reverse();
  await Promise.all(Array.from({ length: Math.min(os.availableParallelism(), 8) }, () => new Promise((ok, no) => {
    const w = new Worker(new URL(import.meta.url), { workerData: { balance: true } });
    const next = () => q.length ? w.postMessage(q.pop()) : (w.terminate(), ok());
    w.on('message', m => { res[m.k] = m; next(); }); w.on('error', no); next();
  })));
  for (const r of res) console.log(r.line);
  const bad = res.reduce((a, r) => a + r.drift, 0);
  if (bad) { console.error('기록이 어긋났다:', bad); process.exit(1); }
  console.log('기록 어긋남 0');
}
