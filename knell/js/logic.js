// KNELL — 밤의 규칙. 화면과 무관한 순수 로직이다. (node 에서도 그대로 돈다)
//
// 열한 기사가 장미창 둘레에 앉아 있고, 그중 V명은 혈족이다.
// 매 밤:
//   1) 분대(최대 3명)가 출정한다. 돌아오면 종이 분대 안의 혈족 수만큼 운다.
//   2) 혈족은 밤마다 한 명의 피를 마신다.
//        - 출정 중인 혈족은 같은 분대의 사람을,
//        - 남은 혈족은 "곁자리에 앉은, 함께 남은" 사람을 마신다.
//      마실 수 있는 상대가 아무도 없으면 조용한 밤이 된다.
//   3) 불침번(남은 사람 중 한 명)은 종 조각을 쥐고 곁자리의 혈족 수를 센다.
//      사람은 정확히 말하고, 혈족은 반드시 틀린 수를 말한다.
//   4) 새벽에 한 명을 심판할 수 있다. 심판받은 자의 정체는 드러난다.

export const SEAT_COUNT = 11;

// 조정값. 추리 속도를 정한다 (test/sim-deduce.mjs 로 잰다).
export const RULES = {
  feedReach: 1, // 남은 혈족이 손을 뻗을 수 있는 자리 수 (1 = 바로 곁자리)
};

// ───────────────────────── 난수
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export const pick = (rand, arr) => arr[Math.floor(rand() * arr.length)];
export function shuffle(rand, arr) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// ───────────────────────── 런 만들기
export function newRun({ seed, knights, vampCount = 2, nights = 6, assist = true }) {
  const rand = mulberry32(seed);
  const seats = shuffle(rand, knights.map((k) => k.id));
  const vamps = shuffle(rand, seats).slice(0, vampCount);
  const st = {
    v: 1,
    seed,
    rngCalls: 0,
    night: 1,
    nights,
    phase: 'vespers', // vespers → battle → bell → matins → lauds → (다음 밤) … → end
    seats,
    vampCount,
    assist,
    gate: 2,
    guilt: 0, // 처형한 사람 수
    feeds: 0, // 혈족이 마신 횟수 (월식 보스의 힘)
    k: {},
    evidence: [],
    nightsLog: [],
    stats: { hap: 0, perfect: 0, hits: 0, battles: 0, flawless: 0 },
    ending: null,
  };
  for (const kd of knights) {
    st.k[kd.id] = {
      id: kd.id,
      seat: seats.indexOf(kd.id),
      vamp: vamps.includes(kd.id),
      alive: true,
      hp: kd.hp,
      maxHp: kd.hp,
      pale: 0, // 피를 잃은 횟수. 2면 죽는다
      weak: 0, // 이 값이 남아 있는 밤에는 출정 불가 (흡혈 직후)
      hurt: 0, // 이 값이 남아 있는 밤에는 출정 불가 (전투에서 쓰러짐)
      mark: 0, // 0 없음 1 의심 2 결백 3 혈족 — 플레이어의 메모
      fate: null, // 'executed-human' | 'executed-vamp' | 'drained' | 'slain'
    };
  }
  return st;
}

// 런 상태는 JSON 으로 저장되므로, 난수는 (seed, 호출 횟수)로 이어 간다.
export function runRand(st) {
  const r = mulberry32((st.seed ^ 0x9e3779b9) + st.rngCalls * 7919);
  st.rngCalls++;
  return r;
}

// ───────────────────────── 자리
export function seatNeighbors(st, id, reach = 1) {
  const n = st.seats.length;
  const s = st.k[id].seat;
  const out = [];
  for (let d = 1; d <= reach; d++) {
    out.push(st.seats[(s + n - d) % n], st.seats[(s + d) % n]);
  }
  return [...new Set(out)].filter((x) => x !== id);
}
export function aliveNeighbors(st, id) {
  return seatNeighbors(st, id).filter((x) => st.k[x].alive);
}
export const aliveIds = (st) => st.seats.filter((id) => st.k[id].alive);
export const canSortie = (st, id) => {
  const k = st.k[id];
  return k.alive && k.weak === 0 && k.hurt === 0 && k.hp > 0;
};
export const aliveVamps = (st) => aliveIds(st).filter((id) => st.k[id].vamp);

// ───────────────────────── 밤의 진행
// 출정 결과를 받아 종·흡혈·불침번 보고를 정한다. 상태를 바꾸고, 연출용 기록을 돌려준다.
//   squad: 출정한 기사 id[]            keeper: 불침번 id 또는 null
//   battle: { won, hp: {id: 남은 체력}, ko: [쓰러진 id] }
export function resolveNight(st, { squad, keeper, battle }) {
  const rand = runRand(st);
  const night = st.night;
  const stayers = aliveIds(st).filter((id) => !squad.includes(id));
  const rec = { night, squad: squad.slice(), stayers: stayers.slice(), keeper, won: !!battle.won };

  // 전투의 상처
  for (const id of squad) {
    const k = st.k[id];
    if (battle.hp && id in battle.hp) k.hp = Math.max(0, Math.min(k.maxHp, battle.hp[id]));
    if ((battle.ko || []).includes(id) || k.hp <= 0) {
      k.hp = 1;
      k.hurt = 2; // 다음 밤은 쉰다
    }
  }
  if (!battle.won) st.gate = Math.max(0, st.gate - 1);
  rec.gate = st.gate;

  // 1) 종
  const bell = squad.filter((id) => st.k[id].vamp).length;
  rec.bell = bell;
  st.evidence.push({ t: 'bell', night, squad: squad.slice(), n: bell });

  // 2) 흡혈 — 혈족 전체가 한 밤에 한 명
  const pairs = feedPairs(st, squad, stayers, (id) => st.k[id].vamp);
  if (pairs.length) {
    const p = pick(rand, pairs);
    const victim = st.k[p.x];
    victim.pale++;
    st.feeds++;
    rec.feed = { victim: p.x, where: p.where, by: p.v, died: false };
    if (victim.pale >= 2) {
      victim.alive = false;
      victim.fate = 'drained';
      rec.feed.died = true;
    } else {
      victim.weak = 2;
    }
    st.evidence.push({ t: 'feed', night, where: p.where, victim: p.x, squad: squad.slice(), stayers: stayers.slice() });
  } else {
    rec.feed = null;
    st.evidence.push({ t: 'nofeed', night, squad: squad.slice(), stayers: stayers.slice() });
  }

  // 3) 불침번의 보고 (흡혈로 죽었다면 보고는 없다)
  rec.report = null;
  if (keeper && st.k[keeper].alive) {
    const nb = aliveNeighbors(st, keeper);
    if (nb.length) {
      const truth = nb.filter((id) => st.k[id].vamp).length;
      let n = truth;
      if (st.k[keeper].vamp) {
        const lies = [];
        for (let i = 0; i <= nb.length; i++) if (i !== truth) lies.push(i);
        n = pick(rand, lies);
      }
      rec.report = { keeper, neighbors: nb, n };
      st.evidence.push({ t: 'report', night, keeper, neighbors: nb.slice(), n });
    }
  }

  // 쉰 사람은 회복한다
  for (const id of stayers) {
    const k = st.k[id];
    if (k.alive && !(rec.feed && rec.feed.victim === id)) k.hp = Math.min(k.maxHp, k.hp + 1);
  }

  st.stats.battles++;
  st.nightsLog.push(rec);
  return rec;
}

// 흡혈이 가능한 (혈족, 사람) 쌍. isVamp 를 바꿔 끼우면 가상의 세계에도 쓸 수 있다.
export function feedPairs(st, squad, stayers, isVamp) {
  const out = [];
  for (const v of squad) {
    if (!isVamp(v)) continue;
    for (const x of squad) if (!isVamp(x)) out.push({ v, x, where: 'field' });
  }
  const stay = new Set(stayers);
  for (const v of stayers) {
    if (!isVamp(v)) continue;
    for (const x of seatNeighbors(st, v, RULES.feedReach)) {
      if (stay.has(x) && !isVamp(x)) out.push({ v, x, where: 'home' });
    }
  }
  return out;
}

// 새벽의 심판. id 가 null 이면 넘어간다.
export function execute(st, id) {
  const k = st.k[id];
  k.alive = false;
  k.fate = k.vamp ? 'executed-vamp' : 'executed-human';
  if (!k.vamp) st.guilt++;
  st.evidence.push({ t: 'exec', night: st.night, id, vamp: k.vamp });
  return { id, vamp: k.vamp };
}

// 다음 밤으로. 쇠약·부상 카운터를 줄인다.
export function advanceNight(st) {
  st.night++;
  for (const id of st.seats) {
    const k = st.k[id];
    if (k.weak > 0) k.weak--;
    if (k.hurt > 0) k.hurt--;
  }
  st.phase = 'vespers';
}

// ───────────────────────── 추리 (가능한 세계 세기)
function combos(arr, k) {
  const out = [];
  const rec = (start, cur) => {
    if (cur.length === k) return void out.push(cur.slice());
    for (let i = start; i < arr.length; i++) {
      cur.push(arr[i]);
      rec(i + 1, cur);
      cur.pop();
    }
  };
  rec(0, []);
  return out;
}

// 증거와 어긋나지 않는 혈족 조합을 모두 돌려준다. 각 원소는 id 배열.
export function consistentWorlds(st, evidence = st.evidence) {
  const worlds = [];
  for (const w of combos(st.seats, st.vampCount)) {
    const W = new Set(w);
    if (worldFits(st, W, evidence)) worlds.push(w);
  }
  return worlds;
}

export function worldFits(st, W, evidence) {
  const isVamp = (id) => W.has(id);
  for (const e of evidence) {
    if (e.t === 'bell') {
      if (e.squad.filter(isVamp).length !== e.n) return false;
    } else if (e.t === 'feed') {
      if (isVamp(e.victim)) return false;
      const ok = feedPairs(st, e.squad, e.stayers, isVamp).some((p) => p.x === e.victim && p.where === e.where);
      if (!ok) return false;
    } else if (e.t === 'nofeed') {
      if (feedPairs(st, e.squad, e.stayers, isVamp).length) return false;
    } else if (e.t === 'report') {
      const c = e.neighbors.filter(isVamp).length;
      if (isVamp(e.keeper) ? c === e.n : c !== e.n) return false;
    } else if (e.t === 'exec') {
      if (isVamp(e.id) !== e.vamp) return false;
    }
  }
  return true;
}

// 각 기사가 혈족인 세계의 비율과, 확정 여부.
export function deduce(st, evidence = st.evidence) {
  const worlds = consistentWorlds(st, evidence);
  const out = { worlds: worlds.length, k: {} };
  for (const id of st.seats) {
    const c = worlds.filter((w) => w.includes(id)).length;
    out.k[id] = {
      p: worlds.length ? c / worlds.length : 0,
      sure: worlds.length ? (c === 0 ? 'human' : c === worlds.length ? 'vamp' : null) : null,
    };
  }
  return out;
}

// 플레이어가 굳이 추리하지 않아도 규칙에서 곧장 나오는 사실만 (돕기 꺼짐 상태에서도 표시).
//   - 피를 잃은 자는 사람이다.  - 종이 울리지 않은 분대는 모두 사람이다.  - 심판으로 드러난 정체.
export function plainFacts(st) {
  const f = {};
  for (const e of st.evidence) {
    if (e.t === 'feed') f[e.victim] = 'human';
    if (e.t === 'bell' && e.n === 0) for (const id of e.squad) f[id] = 'human';
    if (e.t === 'bell' && e.n === e.squad.length) for (const id of e.squad) f[id] = 'vamp';
    if (e.t === 'exec') f[e.id] = e.vamp ? 'vamp' : 'human';
  }
  return f;
}

// ───────────────────────── 결말
export function judgeEnding(st, { eclipseWon, bossesFaced }) {
  const alive = aliveIds(st).length;
  let key;
  if (!eclipseWon) key = 'fall';
  else if (bossesFaced > 0) key = st.guilt ? 'eclipse-stained' : 'eclipse';
  else key = st.guilt ? 'dawn-stained' : 'dawn';
  st.ending = { key, alive, guilt: st.guilt, bossesFaced, night: st.night };
  st.phase = 'end';
  return st.ending;
}
