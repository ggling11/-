// 난이도 재기. 노련한 봇(실수 0)과 서툰 봇(셋 중 한 번은 아무 수)으로 밤 전체를 돌린다.
const { NH, E, C, best, actions, playBattle } = require('./bot.cjs');
const Run = NH.Run;
function combos(arr, k) { if (k === 0) return [[]]; if (arr.length < k) return []; const [h, ...t] = arr; return combos(t, k - 1).map(c => [h, ...c]).concat(combos(t, k)); }
const parties = combos(C.heroOrder, 3);
function policy(eps, rnd) { return (s) => { if (eps && rnd() < eps) { const a = actions(s).filter(x => x.type !== 'wait'); if (a.length) return a[Math.floor(rnd() * a.length)]; } return best(s, 0).a; }; }
function lcg(seed) { let x = seed >>> 0; return () => { x = (Math.imul(x, 1664525) + 1013904223) >>> 0; return x / 4294967296; }; }
function night(eps, label, seeds, npc) {
  const per = {}, reach = {}; let clear = 0, total = 0; const dmg = {}, rots = {}, cnt = {};
  parties.forEach((p, pi) => {
    for (let seed = 1; seed <= seeds; seed++) {
      const rnd = lcg(seed * 977 + pi * 31 + 7);
      const run = Run.start(p, seed * 101 + pi);
      while (!run.done && !run.lost) {
        const node = Run.node(run);
        if (node.kind === 'rest') { Run.take(run, { type: 'heal', n: 3 }); Run.next(run); continue; }
        const road = Run.road(run); // 길에서 만난 이: npc가 켜져 있으면 첫 선택지(할 수 있을 때), 아니면 그냥 지나간다
        if (road) { const cs = C.npcs[road].choices; const i = npc && (!cs[0].ok || cs[0].ok(run)) ? 0 : cs.length - 1; Run.answer(run, road, i); }
        const s = Run.battle(run); playBattle(s, policy(eps, rnd));
        dmg[node.id] = (dmg[node.id] || 0) + s.stats.taken; rots[node.id] = (rots[node.id] || 0) + s.rot; cnt[node.id] = (cnt[node.id] || 0) + 1;
        Run.settle(run, s);
        if (run.lost) break;
        const r = Run.rewards(run); Run.take(run, r[(seed + run.node) % 3]); Run.next(run);
      }
      total++; if (run.done) clear++;
      reach[run.node] = (reach[run.node] || 0) + 1;
      p.forEach(k => { per[k] = per[k] || [0, 0]; per[k][1]++; if (run.done) per[k][0]++; });
    }
  });
  console.log(`[${label}] 끝까지 ${clear}/${total} (${(clear / total * 100).toFixed(0)}%)  멈춘 곳:`, JSON.stringify(reach));
  console.log('   전투별 받은 피해/바퀴:', Object.keys(cnt).map(k => `${k} ${(dmg[k] / cnt[k]).toFixed(1)}/${(rots[k] / cnt[k]).toFixed(1)}`).join('  '));
  console.log('   아이별:', Object.entries(per).map(([k, v]) => C.heroes[k].name + ' ' + (v[0] / v[1] * 100).toFixed(0) + '%').join('  '));
}
night(0, '노련', 3);
night(0.34, '서툼', 3);
night(0, '노련 · 부탁을 다 받음', 3, true);
night(0.34, '서툼 · 부탁을 다 받음', 3, true);
