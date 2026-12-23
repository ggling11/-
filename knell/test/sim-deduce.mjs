// 추리 속도 가늠: 무작위로 분대를 짜는 플레이어가 며칠째에 두 혈족을 확정할 수 있는가.
import * as L from '../js/logic.js';
const ids = ['isolde','leonora','cassian','vivienne','charlotte','brunhild','freya','seraphina','walter','julian','cain'];
const knights = ids.map(id => ({ id, hp: 4 }));
const N = +process.argv[2] || 2000;
const policy = process.argv[3] || 'random';
if (process.argv[4]) L.RULES.feedReach = +process.argv[4];
const VC = +process.argv[5] || 2;
const hist = {}; const worldsAfter = [0,0,0,0,0,0]; const cnt=[0,0,0,0,0,0];
let bad = 0, deaths = 0, feeds=0, nofeed=0;
for (let run = 0; run < N; run++) {
  const st = L.newRun({ seed: 1000 + run, knights, vampCount: VC });
  const rand = L.mulberry32(77 + run);
  let solvedAt = 0;
  for (let n = 1; n <= 5; n++) {
    let pool = L.aliveIds(st).filter(id => L.canSortie(st, id));
    let squad;
    if (policy === 'smart') {
      // 가장 의심스러운 사람 하나 + 덜 알려진 사람들로 정보량을 키운다
      const d = L.deduce(st);
      const unk = pool.filter(id => !d.k[id].sure);
      const known = pool.filter(id => d.k[id].sure);
      squad = L.shuffle(rand, unk).slice(0, 3);
      while (squad.length < 3 && known.length) squad.push(known.pop());
    } else squad = L.shuffle(rand, pool).slice(0, 3);
    const stay = L.aliveIds(st).filter(id => !squad.includes(id));
    let keeper;
    if (policy === 'smart') {
      const d = L.deduce(st);
      const asked = new Set(st.evidence.filter(e=>e.t==='report').map(e=>e.keeper));
      const cand = stay.filter(id => !asked.has(id));
      keeper = cand.find(id => d.k[id].sure === 'human') || L.pick(rand, cand.length?cand:stay);
    } else keeper = L.pick(rand, stay);
    const rec = L.resolveNight(st, { squad, keeper, battle: { won: true, hp: {}, ko: [] } });
    if (rec.feed) { feeds++; if (rec.feed.died) deaths++; } else nofeed++;
    const truth = new Set(ids.filter(id => st.k[id].vamp));
    if (!L.worldFits(st, truth, st.evidence)) bad++;
    const d = L.deduce(st);
    worldsAfter[n] += d.worlds; cnt[n]++;
    if (!solvedAt && d.worlds === 1) solvedAt = n;
    L.advanceNight(st);
  }
  hist[solvedAt] = (hist[solvedAt] || 0) + 1;
}
console.log('policy', policy, 'runs', N, 'inconsistent', bad);
console.log('solved at night (0 = not within 5):', hist);
console.log('avg worlds after night:', worldsAfter.slice(1).map((w,i)=> (w/cnt[i+1]).toFixed(1)).join('  '));
console.log('feeds/run', (feeds/N).toFixed(2), 'deaths/run', (deaths/N).toFixed(2), 'quiet nights/run', (nofeed/N).toFixed(2));
