// KNELL — 원탁 모의 실험. 일곱 자리를 전부 기사들의 머리로 굴린다(당신 자리에는 가상의 단장).
//   node test/sim-table.mjs [판수] [--rules '{"nightDeck":{"guard":4,"blood":1}}'] [--you human|vamp|any] [-v]
import { newTable, RULES, YOU, mulberry32, shuffle } from '../js/table.js';
import { createTableMinds } from '../js/minds.js';
import { newGame, playGame } from '../js/director.js';
import { KNIGHTS, PERSONAS, PROXY } from '../js/cast.js';
import { MODEL } from '../js/belief.js';

const args = process.argv.slice(2);
const N = +(args.find((a) => /^\d+$/.test(a)) || 2000);
const ri = args.indexOf('--rules');
const rules = ri >= 0 ? { ...RULES, ...JSON.parse(args[ri + 1]) } : RULES;
const yi = args.indexOf('--you');
const youRole = yi >= 0 ? args[yi + 1] : 'any';
const verbose = args.includes('-v');
const mi = args.indexOf('--model');
if (mi >= 0) Object.assign(MODEL, JSON.parse(args[mi + 1]));
const pi = args.indexOf('--proxy');
const proxy = pi >= 0 ? { ...PROXY, ...JSON.parse(args[pi + 1]) } : PROXY;
if (proxy.sharp) proxy.model = { ...MODEL, wVote: 0.7, wPropose: 0.6 };

const nullIo = new Proxy({}, { get: () => async () => null });

export async function oneGame(seed, { rules: R = RULES, you = 'any', log = false } = {}) {
  const rand = mulberry32(seed);
  const six = shuffle(rand, KNIGHTS.map((k) => k.id)).slice(0, R.seats - 1);
  const seats = shuffle(rand, [YOU, ...six]);
  let vamps;
  for (;;) {
    vamps = shuffle(rand, seats).slice(0, R.vamps);
    if (you === 'any' || (you === 'vamp') === vamps.includes(YOU)) break;
  }
  const st = newTable({ seed: seed ^ 0xabc, seats, vamps, rules: R });
  const T = createTableMinds(st, PERSONAS, seed ^ 0x777, proxy);
  const G = newGame({ st, T, seed });
  const io = log
    ? new Proxy({}, { get: (_, k) => async (g, rec) => (k === 'say' || k === 'proposal' || k === 'votes' || k === 'cards') && rec && console.log(k, JSON.stringify(rec)) })
    : nullIo;
  await playGame(G, io);
  return G;
}

const stat = { vamp: 0, human: 0, nights: 0, rejects: 0, forced: 0, says: 0, lies: 0, nightBloodHit: 0, bloods: [0, 0, 0, 0, 0], miss: [0, 0, 0, 0, 0], topHit2: 0, topHit1: 0, top0: 0, ent: [0, 0, 0, 0, 0], entN: [0, 0, 0, 0, 0], dirtyPass: 0, pass: 0, tellV: [0, 0], tellH: [0, 0], youV: [0, 0], youH: [0, 0], bus: 0, deck: 0, verbs: {}, sayPerNight: 0, cleanSweep: 0, doubleBlood: 0 };
const by = {}; // 기사별: 혈족일 때 승률, 사람일 때 승률
let errors = 0;
for (let i = 0; i < N; i++) {
  let G;
  try {
    G = await oneGame(1000 + i * 7919, { rules, you: youRole, log: verbose && i < 2 });
  } catch (e) {
    errors++;
    if (errors < 4) console.error('판', i, e);
    continue;
  }
  const st = G.st;
  stat[st.winner]++;
  const ms = st.log.filter((e) => e.t === 'mission');
  stat.nights += ms.length;
  stat.rejects += st.log.filter((e) => e.t === 'vote' && !e.pass).length;
  stat.forced += st.log.filter((e) => e.t === 'propose' && e.forced).length;
  const says = st.log.filter((e) => e.t === 'say');
  stat.says += says.length;
  for (const s of says) stat.verbs[s.verb + (s.style ? ':' + s.style : '')] = (stat.verbs[s.verb + (s.style ? ':' + s.style : '')] || 0) + 1;
  stat.lies += G.said.filter((s) => s.lie).length;
  stat.bus += G.said.filter((s) => s.bus).length;
  for (const m of ms) {
    stat.miss[m.night]++;
    if (!m.ok) stat.bloods[m.night]++;
    stat.pass++;
    if (m.team.some((id) => st.vamp[id])) stat.dirtyPass++;
    if (m.blood >= 2) stat.doubleBlood++;
  }
  for (const t of st.truth) if (t.nightCard === 'blood') stat.nightBloodHit++;
  if (st.winner === 'human' && st.breach === 0) stat.cleanSweep++;
  // 사람들이 끝에 가서 혈족을 얼마나 맞히는가
  for (const m of T_list(G)) {
    if (m.vamp) continue;
    const top = m.ranked().slice(0, 2).map((x) => x.id);
    const hit = top.filter((id) => st.vamp[id]).length;
    stat[hit === 2 ? 'topHit2' : hit === 1 ? 'topHit1' : 'top0']++;
  }
  // 버릇: 혈족과 사람의 손이 늦은 횟수 / 기회
  for (const v of st.log.filter((e) => e.t === 'vote')) for (const id of st.seats) (st.vamp[id] ? stat.tellV : stat.tellH)[1]++;
  for (const t of G.tells) if (t.kind === 'vote') (st.vamp[t.id] ? stat.tellV : stat.tellH)[0]++;
  (st.vamp[YOU] ? stat.youV : stat.youH)[st.winner === (st.vamp[YOU] ? 'vamp' : 'human') ? 0 : 1]++;
  for (const id of st.seats) {
    if (id === YOU) continue;
    by[id] = by[id] || { v: [0, 0], h: [0, 0] };
    const r = st.vamp[id] ? by[id].v : by[id].h;
    r[1]++;
    if (st.winner === (st.vamp[id] ? 'vamp' : 'human')) r[0]++;
  }
}
function T_list(G) {
  return G.T.list();
}
const done = stat.vamp + stat.human;
const pct = (a, b) => (b ? ((100 * a) / b).toFixed(1) + '%' : '-');
console.log(`판 ${done} (오류 ${errors})  규칙 ${JSON.stringify({ teamSize: rules.teamSize, nightDeck: rules.nightDeck, maxRejects: rules.maxRejects })}`);
console.log(`혈족 승 ${pct(stat.vamp, done)} · 사람 승 ${pct(stat.human, done)} · 평균 ${(stat.nights / done).toFixed(2)}밤 · 부결 ${(stat.rejects / done).toFixed(2)}회/판 · 강제 지목 ${(stat.forced / done).toFixed(3)}회/판`);
console.log(`밤별 뚫린 비율 ${stat.bloods.map((b, i) => pct(b, stat.miss[i])).join(' ')} · 혈족이 낀 조 ${pct(stat.dirtyPass, stat.pass)} · 밤의 피가 실제로 나온 판 ${pct(stat.nightBloodHit, done)} · 피 두 장 ${pct(stat.doubleBlood, stat.pass)}`);
console.log(`말 ${(stat.says / stat.nights).toFixed(1)}마디/밤 · 거짓 ${(stat.lies / done).toFixed(1)}회/판 · 제 편 팔기 ${(stat.bus / done).toFixed(2)}회/판 · 사람이 한 번도 안 뚫리고 이긴 판 ${pct(stat.cleanSweep, done)}`);
console.log('말의 종류', Object.entries(stat.verbs).map(([k, v]) => `${k} ${(v / done).toFixed(1)}`).join(' · '));
const tops = stat.topHit2 + stat.topHit1 + stat.top0;
console.log(`끝에 사람들이 꼽은 둘: 둘 다 맞음 ${pct(stat.topHit2, tops)} · 하나 ${pct(stat.topHit1, tops)} · 없음 ${pct(stat.top0, tops)}`);
console.log(`표결에서 손이 늦은 비율: 혈족 ${pct(stat.tellV[0], stat.tellV[1])} · 사람 ${pct(stat.tellH[0], stat.tellH[1])}`);
console.log(`가상 단장: 사람일 때 승 ${pct(stat.youH[0], stat.youH[0] + stat.youH[1])} (${stat.youH[0] + stat.youH[1]}판) · 혈족일 때 승 ${pct(stat.youV[0], stat.youV[0] + stat.youV[1])} (${stat.youV[0] + stat.youV[1]}판)`);
console.log('기사별 승률  혈족일 때 / 사람일 때');
for (const id of Object.keys(by).sort()) console.log(`  ${id.padEnd(10)} ${pct(by[id].v[0], by[id].v[1]).padStart(6)} (${by[id].v[1]})  ${pct(by[id].h[0], by[id].h[1]).padStart(6)} (${by[id].h[1]})`);
if (errors) process.exit(1);
