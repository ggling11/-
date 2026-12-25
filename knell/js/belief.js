// KNELL — 믿음. 한 사람의 시점에서 "누가 혈족인가"를 따진다.
//
// 세계 = (혈족 두 명, 밤의 피가 섞여 드는 밤). 본 것마다 각 세계의 그럴듯함을 곱해 간다.
// 여기 있는 것은 "보통 사람이 이 판을 어떻게 읽는가"에 대한 공통 모형이다.
// 기사마다의 성격(고집, 원한, 귀 얇음)은 minds.js가 이 위에 얹는다.

import { others } from './table.js';

// 누군가를 겨누는 말들
export const POINTS = new Set(['accuse', 'object', 'agree', 'name']);

export const MODEL = {
  // 혈족이 조에 들었을 때 피를 낼 것이라고 사람들이 어림하는 비율(밤마다)
  bite: [0.45, 0.62, 0.78, 0.9, 0.96],
  // 표결에 대한 어림: 혈족은 더러운 조에 찬성하고 깨끗한 조에 반대하는 편
  vVampDirty: 0.78,
  vVampClean: 0.36,
  vHumanIn: 0.74, // 사람은 자기가 든 조에 찬성하는 편
  vHumanOut: 0.5,
  // 지목에 대한 어림: 사람 종줄은 (모르면서도) 더러운 조를 덜 짠다
  pHumanDirty: 0.86,
  // 말에 대한 어림
  sayVampOnVamp: 0.55, // 혈족이 제 편을 몰아세우는 일은 드물다
  sayVampOnHuman: 1.18,
  sayHumanOnVamp: 1.12,
  // 사람은 표와 지목과 말을 종소리만큼 무겁게 읽지 않는다. 얼마나 덜 읽는가.
  wVote: 0.18,
  wPropose: 0.24,
  wSay: 0.5,
};

const binom = (n, k, q) => {
  if (k < 0 || k > n) return 0;
  const c = k === 0 || k === n ? 1 : n === 2 ? 2 : n; // n ≤ 2
  return c * q ** k * (1 - q) ** (n - k);
};

// self: 이 믿음의 주인(자기는 사람이라고 안다). null이면 "원탁 전체가 볼 수 있는 것"만으로 따지는 공개 시점.
// known: 혈족이 쓰는 경우. 혈족 둘을 이미 안다(밤의 패만 모른다).
export function createBelief(st, self = null, known = null) {
  const pool = self ? others(st, self) : st.seats.slice();
  const worlds = [];
  const pairs = [];
  if (known) pairs.push(known.slice());
  else for (let i = 0; i < pool.length; i++) for (let j = i + 1; j < pool.length; j++) pairs.push([pool[i], pool[j]]);
  for (const [a, b] of pairs) for (let bn = 0; bn < st.rules.nights; bn++) worlds.push({ a, b, bn, w: 1 });
  const B = { self, worlds, seen: 0 };

  const norm = () => {
    let s = 0;
    for (const w of worlds) s += w.w;
    if (s <= 0) {
      // 모형이 불가능하다고 본 일이 실제로 일어났다. 믿음을 버리지 말고 평평하게 되돌린다.
      for (const w of worlds) w.w = 1 / worlds.length;
      return;
    }
    for (const w of worlds) w.w /= s;
  };
  norm();

  const has = (w, id) => w.a === id || w.b === id;
  const dirty = (w, team) => team.includes(w.a) || team.includes(w.b);
  const count = (w, team) => (team.includes(w.a) ? 1 : 0) + (team.includes(w.b) ? 1 : 0);

  // temper: 0..1.5. 이 사람이 증거를 얼마나 곧이곧대로 반영하는가(논리).
  B.observe = function (e, temper = 1, model = MODEL) {
    B.seen++;
    for (const w of worlds) {
      let L = 1;
      if (e.t === 'mission') {
        const nb = w.bn === e.night ? 1 : 0;
        L = binom(count(w, e.team), e.blood - nb, model.bite[e.night]);
        // 결과는 사실이다. 성격과 상관없이 불가능한 세계는 지운다.
        w.w *= L === 0 ? 0 : L ** Math.max(0.6, temper);
        continue;
      }
      if (e.t === 'vote') {
        const d = dirty(w, e.team);
        for (const j of st.seats) {
          if (j === self) continue;
          const p = has(w, j) ? (d ? model.vVampDirty : model.vVampClean) : e.team.includes(j) ? model.vHumanIn : model.vHumanOut;
          L *= e.votes[j] ? p : 1 - p;
        }
      } else if (e.t === 'propose') {
        if (e.leader !== self && !has(w, e.leader) && dirty(w, e.team)) L = model.pHumanDirty;
      } else if (e.t === 'say' && POINTS.has(e.verb)) {
        if (e.who === self || !e.target) continue;
        const sv = has(w, e.who), tv = has(w, e.target);
        L = sv && tv ? model.sayVampOnVamp : sv && !tv ? model.sayVampOnHuman : !sv && tv ? model.sayHumanOnVamp : 1;
      } else if (e.t === 'say' && e.verb === 'vouch') {
        if (e.who === self || !e.target) continue;
        const sv = has(w, e.who), tv = has(w, e.target);
        L = sv && tv ? 1.15 : 1;
      } else continue;
      w.w *= L ** (temper * (e.t === 'vote' ? model.wVote : e.t === 'propose' ? model.wPropose : model.wSay));
    }
    norm();
  };

  B.p = (id) => {
    if (id === self) return 0;
    let s = 0;
    for (const w of worlds) if (has(w, id)) s += w.w;
    return s;
  };
  B.pClean = (team) => {
    let s = 0;
    for (const w of worlds) if (!dirty(w, team)) s += w.w;
    return s;
  };
  B.pPair = (a, b) => {
    let s = 0;
    for (const w of worlds) if (has(w, a) && has(w, b)) s += w.w;
    return s;
  };
  // 이번 밤에 밤의 피가 섞여 들 확률
  B.pNightBlood = (night) => {
    let s = 0;
    for (const w of worlds) if (w.bn === night) s += w.w;
    return s;
  };
  B.top = (k = 3) =>
    pool
      .map((id) => ({ id, p: B.p(id) }))
      .sort((x, y) => y.p - x.p)
      .slice(0, k);
  // 남은 불확실함(혈족 짝에 대한 엔트로피, 비트)
  B.entropy = () => {
    const m = new Map();
    for (const w of worlds) m.set(w.a + '|' + w.b, (m.get(w.a + '|' + w.b) || 0) + w.w);
    let h = 0;
    for (const v of m.values()) if (v > 0) h -= v * Math.log2(v);
    return h;
  };
  return B;
}
