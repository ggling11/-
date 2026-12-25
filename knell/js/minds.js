// KNELL — 기사 한 사람의 머릿속.
//
// 조사에서 가져온 원칙(docs/실험/KNELL-조사.md):
//  · 추리는 행동에 싣는다. 지목·표결·결과가 재료고, 말은 그 위에 얹힌다.
//  · 최선을 계산한 다음, 성격대로 가끔 그걸 하지 않는다("똑똑한 실수"). 약한 계산으로 난이도를 내리지 않는다.
//  · 기사는 이유를 말할 수 있어야 한다. 모든 표와 고발에는 실제 기록에서 나온 사유가 붙는다.
//  · 혈족의 거짓은 언제나 의도된 수다. 계산 실수로 틀린 말을 하지 않는다.
//  · 혈족은 '사람인 척하는 가면'을 따로 굴린다. 가면이 시키는 대로만 하면 완벽한 사람이고,
//    속셈 때문에 가면과 다르게 움직이는 순간에 버릇(망설임)이 샌다.

import { YOU, mulberry32, teamSize, others, leaderId } from './table.js';
import { createBelief, POINTS } from './belief.js';

const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const sig = (x) => 1 / (1 + Math.exp(-x));
const logit = (p) => {
  const q = clamp(p, 0.01, 0.99);
  return Math.log(q / (1 - q));
};

// 조율 손잡이(모의 실험으로 맞춘 값)
export const TUNE = { strict: 0.46, strictTrust: 0.3, objectAt: 0.42, accuseAt: 0.38, accuseAgain: 0.55, floor: { proposal: 0.36, result: 0.26, reply: 0.4 } };

export function combos(arr, k) {
  const out = [];
  const rec = (i, cur) => {
    if (cur.length === k) return void out.push(cur.slice());
    for (let j = i; j < arr.length; j++) {
      cur.push(arr[j]);
      rec(j + 1, cur);
      cur.pop();
    }
  };
  rec(0, []);
  return out;
}

// 기록에서 뽑는 사유. 전부 실제로 있었던 일이다(혈족도 없는 일을 지어내지는 않는다. 고르는 것이 거짓이다).
export function factsAbout(st, t) {
  const f = [];
  for (const e of st.log) {
    if (e.t === 'mission') {
      if (!e.ok && e.team.includes(t)) f.push({ k: 'bled', night: e.night, w: 3 });
      if (!e.ok && e.leader === t) f.push({ k: 'led', night: e.night, w: 2.2 });
      if (e.ok && e.team.includes(t)) f.push({ k: 'held', night: e.night, w: -2 });
      const v = st.log.find((x) => x.t === 'vote' && x.night === e.night && x.pass);
      if (v) {
        if (!e.ok && v.votes[t] && !e.team.includes(t)) f.push({ k: 'yesBlood', night: e.night, w: 1.6 });
        if (e.ok && !v.votes[t]) f.push({ k: 'noClean', night: e.night, w: 1.4 });
      }
    }
  }
  return f;
}
// told: 이 사람이 이미 꺼낸 사실. 같은 말을 두 번 하지 않는다. 꺼낼 사실이 없으면 한 번은 '감'이고, 그다음은 말없이 겨눈다.
const pickFact = (st, t, sign, rand, told) => {
  const key = (f) => t + '|' + f.k + '|' + f.night;
  const fs = factsAbout(st, t).filter((x) => (sign > 0 ? x.w > 0 : x.w < 0) && !told.has(key(x)));
  if (!fs.length) {
    if (sign < 0 || told.has(t + '|gut')) return null;
    told.add(t + '|gut');
    return { k: 'gut' };
  }
  const score = (f) => Math.abs(f.w) + f.night * 0.3 - (f.k === told.lastK ? 1.5 : 0);
  fs.sort((a, b) => score(b) - score(a));
  const f = rand() < 0.75 ? fs[0] : fs[Math.floor(rand() * fs.length)];
  told.add(key(f));
  told.lastK = f.k;
  return f;
};

// P(기질): logic 0.5~1.3, nerve·guile·trust·loud·sway·grudge 0~1
// tell: { vote, card, talk } 버릇. reply: 몰렸을 때 받아치는 꼴의 기본 비율과, 혈족일 때 그 비율이 어떻게 틀어지는가.
export function createMind(st, id, P, pub, seed, personas = {}) {
  const rand = mulberry32(seed);
  const vamp = st.vamp[id];
  const partner = vamp ? st.seats.find((x) => x !== id && st.vamp[x]) : null;
  const view = createBelief(st, id); // 사람의 눈. 혈족에게는 가면.
  // 까닭 없는 의심(송곳니 같은 것). 기록을 잘 읽는 사람일수록 덜 휘둘린다.
  const bias = Object.fromEntries(others(st, id).map((j) => [j, ((personas[j] && personas[j].aura) || 0) * clamp(1.5 - P.logic, 0.1, 1)]));
  const M = { id, vamp, partner, P, view, bias, diary: [], spoke: 0, lastTop: null };
  const told = new Set();
  M.reason = (target, sign) => pickFact(st, target, sign, rand, told);

  M.heat = (j) => (j === id ? 0 : sig(logit(view.p(j)) + bias[j]));
  M.clean = (team) => {
    let p = view.pClean(team);
    for (const j of team) if (j !== id) p *= Math.exp(-0.4 * bias[j]);
    return clamp(p, 0, 1.5);
  };
  M.ranked = () =>
    others(st, id)
      .map((j) => ({ id: j, h: M.heat(j) }))
      .sort((a, b) => b.h - a.h);
  const pubHeat = (j) => pub.p(j);

  // 본 것을 반영한다.
  M.observe = (e) => {
    view.observe(e, P.logic, P.model || undefined);
    if (e.t === 'mission') for (const j in bias) bias[j] *= 0.8; // 밤이 지나면 감정은 조금 식는다
  };
  // 들은 것에 흔들린다. 말한 사람을 믿는 만큼만.
  M.hear = (e) => {
    if (e.who === id) return;
    const cred = 1 - M.heat(e.who);
    const k = P.sway * cred * (e.weight || 1);
    const soft = e.verb === 'name' || e.verb === 'agree' ? 0.6 : 1;
    if (POINTS.has(e.verb)) {
      if (e.target === id) bias[e.who] += (0.45 + P.grudge * 0.9) * soft;
      else if (e.target) bias[e.target] += 0.85 * k * soft;
    } else if (e.verb === 'vouch') {
      if (e.target === id) bias[e.who] -= 0.35;
      else if (e.target) bias[e.target] -= 0.65 * k;
    } else if (e.verb === 'press') {
      if (e.target === id) bias[e.who] += 0.12 + P.grudge * 0.3;
    } else if (e.verb === 'silent') {
      bias[e.who] += 0.25 * (1 - P.trust); // 말이 없는 사람은 의심을 산다
    }
  };

  // ── 지목
  const bestOwn = (n) => {
    let best = null;
    for (const t of combos(st.seats, n)) {
      if (!t.includes(id)) continue;
      const s = M.clean(t);
      if (!best || s > best.s) best = { t, s };
    }
    return best;
  };
  M.proposeTeam = () => {
    const n = teamSize(st);
    const jit = 0.1 * (1.35 - P.logic);
    const humanPick = () => {
      let best = null;
      for (const t of combos(st.seats, n)) {
        if (!t.includes(id)) continue;
        const s = M.clean(t) + rand() * jit;
        if (!best || s > best.s) best = { t, s };
      }
      return best.t;
    };
    if (!vamp) return { team: humanPick(), plan: 'honest' };
    // 혈족: 통과될 만한 조에 송곳니를 숨긴다.
    const my = pubHeat(id), pa = pubHeat(partner);
    const humans = st.seats.filter((x) => !st.vamp[x]).sort((a, b) => pubHeat(a) - pubHeat(b) + (rand() - 0.5) * 0.08);
    const r = rand();
    let plan = 'self';
    if (st.breach === 2) plan = my <= pa ? 'self' : 'partner';
    else if (my > 0.5 && pa < 0.4 && n >= 2) plan = 'partner'; // 내가 뜨거우면 한 발 빠진다
    else if (my > 0.5 && pa > 0.5 && st.hold < 2 && r < 0.5 * P.guile) plan = 'clean'; // 둘 다 뜨거우면 깨끗한 조로 숨을 돌린다
    else if (st.night === 0 && st.hold < 2 && r < 0.3 * P.guile) plan = 'clean'; // 첫 밤에 믿음을 산다
    else if (n >= 3 && pa < 0.3 && r > 1 - (0.08 + 0.22 * P.nerve)) plan = 'both';
    let team;
    if (plan === 'clean') team = humans.slice(0, n);
    else if (plan === 'partner') team = [partner, ...humans.slice(0, n - 1)];
    else if (plan === 'both') team = [id, partner, ...humans.slice(0, n - 2)];
    else team = [id, ...humans.slice(0, n - 1)];
    return { team, plan };
  };

  // ── 표결
  // 사람이라면 이 조를 어떻게 볼까(가면도 이걸 쓴다).
  M.lean = (team) => {
    const best = bestOwn(team.length).s;
    const mine = M.clean(team);
    const strict = TUNE.strict + TUNE.strictTrust * (1 - P.trust);
    const last = st.attempt >= st.rules.maxRejects - 1; // 이번에 부결되면 다음 조는 표결 없이 나간다
    let thr = best * (last ? strict * 0.72 : strict);
    if (st.night === 0 && st.attempt === 0) thr *= 0.88;
    const worst = team.filter((j) => j !== id).sort((a, b) => M.heat(b) - M.heat(a))[0] || null;
    const margin = (mine - thr) / Math.max(0.05, best);
    return { yes: mine >= thr, margin, worst, worstHeat: worst ? M.heat(worst) : 0 };
  };
  M.voteOn = (team) => {
    const L = M.lean(team);
    let yes = L.yes;
    let torn = clamp(1 - Math.abs(L.margin) * 5, 0, 1);
    let honest = true;
    // 똑똑한 실수: 아슬아슬한 판단은 가끔 반대로 간다
    if (torn > 0.55 && rand() < 0.2 * (1.3 - P.logic)) yes = !yes;
    let why = yes ? { k: 'ok' } : L.worstHeat > 0.42 ? { k: 'member', target: L.worst } : { k: 'better' };
    if (vamp) {
      const dirty = team.some((j) => st.vamp[j]);
      const both = team.includes(id) && team.includes(partner);
      let want = dirty;
      if (both && st.breach < 2 && rand() < 0.5 - 0.3 * P.nerve) want = false; // 둘이 한 조면 둘 다 드러난다
      if (want !== yes) {
        const desperate = (st.hold === 2 && !dirty) || (st.breach === 2 && dirty);
        const follow = desperate ? 0.97 : dirty ? 0.9 - 0.35 * P.guile : 0.8 - 0.55 * P.guile - (st.night === 0 ? 0.2 : 0);
        if (rand() < follow) {
          yes = want;
          honest = false;
          torn = Math.max(torn, 0.85);
          if (!yes) {
            const scape = team.filter((j) => j !== id && !st.vamp[j]).sort((a, b) => pubHeat(b) - pubHeat(a))[0];
            why = scape ? { k: 'member', target: scape } : { k: 'better' };
          } else why = { k: 'ok' };
        }
      }
    }
    return { yes, why, torn, honest };
  };

  // ── 패
  // 둘이 한 조에 들었을 때의 눈치: 종줄을 쥔 쪽은 물지 않는다. 아니면 종줄에서 시계 방향으로 먼저 앉은 쪽이 문다.
  M.shouldBite = (team) => {
    if (!team.includes(partner)) return true;
    const L = leaderId(st);
    if (L === id) return false;
    if (L === partner) return true;
    const li = st.seats.indexOf(L), n = st.seats.length;
    const d = (x) => (st.seats.indexOf(x) - li + n) % n;
    return d(id) < d(partner);
  };
  M.playCard = (team) => {
    if (!vamp) {
      const worst = team.filter((j) => j !== id).reduce((m, j) => Math.max(m, M.heat(j)), 0);
      return { card: 'guard', torn: clamp(0.2 + worst, 0, 1), honest: true };
    }
    const must = st.breach === 2 || st.hold === 2;
    const both = team.includes(partner);
    let p;
    if (must) p = 1;
    else {
      p = [0.38, 0.62, 0.82, 0.95, 1][st.night];
      p += (P.nerve - 0.5) * 0.45;
      if (team.length === 2) p -= 0.22; // 둘뿐인 조에서 피가 나면 반반이다
      if (pubHeat(id) < 0.22 && st.night <= 1) p -= 0.28 * P.guile; // 믿음을 사 둔다
      if (pubHeat(id) > 0.6) p += 0.15; // 어차피 의심받는다
    }
    if (both) {
      const mine = M.shouldBite(team);
      const slip = 0.06 + 0.2 * (1 - P.guile); // 눈치가 어긋난다
      p = mine ? (must ? 1 : Math.max(p, 0.75)) : rand() < slip ? 0.8 : 0.03;
    }
    const card = rand() < clamp(p, 0.02, 1) ? 'blood' : 'guard';
    return { card, torn: card === 'blood' ? 0.9 : 0.25, honest: card === 'guard' };
  };

  // ── 말: 누가 입을 여는가는 각자의 '할 말'의 크기로 정한다.
  const loud = () => P.loud * (vamp ? P.tell.talk || 1 : 1);
  const frameTarget = () => {
    const hs = st.seats.filter((x) => x !== id && !st.vamp[x]);
    return hs.sort((a, b) => pubHeat(b) + factsAbout(st, b).filter((f) => f.w > 0).length * 0.05 - (pubHeat(a) + factsAbout(st, a).filter((f) => f.w > 0).length * 0.05))[0];
  };
  // ctx: { when: 'proposal' | 'result' | 'reply', team, leader, last }
  M.urges = (ctx) => {
    const out = [];
    const push = (urge, verb, target, extra = {}) => {
      if (target === id || urge <= 0) return;
      out.push({ who: id, urge: urge * (0.85 + rand() * 0.3), verb, target, reason: null, ...extra });
    };
    const top = M.ranked()[0];
    if (ctx.when === 'proposal' && ctx.leader !== id) {
      const L = M.lean(ctx.team);
      if (!L.yes && L.worst && L.worstHeat >= TUNE.objectAt) push(loud() * (0.3 + L.worstHeat), 'object', L.worst);
    }
    if (ctx.when === 'result') {
      if (top && top.h >= TUNE.accuseAt && top.id !== M.lastTop) push(loud() * top.h * 1.25, 'accuse', top.id);
      else if (top && top.h >= TUNE.accuseAgain) push(loud() * top.h * 0.6, 'accuse', top.id);
    }
    if (ctx.when === 'reply' && ctx.last && ctx.last.target && ctx.last.target !== id && ctx.last.who !== id) {
      const t = ctx.last.target, h = M.heat(t);
      if (ctx.last.verb !== 'vouch') {
        if (h >= 0.5) push(loud() * 0.55 * (0.6 + h), 'agree', t, { to: ctx.last.who });
        else if (h <= 0.2 && M.heat(ctx.last.who) >= h) push(loud() * 0.6, 'vouch', t, { to: ctx.last.who });
      }
    }
    if (!vamp) return out;

    // 혈족의 속셈. 가면의 말 위에 덧쓴다.
    const keep = out.filter((u) => u.target !== partner); // 제 편은 건드리지 않는다
    const pa = pubHeat(partner);
    if (ctx.when === 'proposal' && ctx.leader !== id) {
      const dirty = ctx.team.some((j) => st.vamp[j]);
      if (!dirty) {
        const scape = ctx.team.filter((j) => j !== id).sort((a, b) => pubHeat(b) - pubHeat(a))[0];
        if (scape) keep.push({ who: id, urge: loud() * (0.42 + 0.35 * P.nerve) * (st.hold === 2 ? 1.5 : 1), verb: 'object', target: scape, lie: true });
      }
    }
    if (ctx.when === 'result') {
      const h = frameTarget();
      if (h) keep.push({ who: id, urge: loud() * (0.4 + 0.5 * P.nerve) * (pubHeat(h) + 0.35), verb: 'accuse', target: h, lie: true });
      // 제 편이 끝났다 싶으면 먼저 판다
      if (pa >= 0.6 && rand() < 0.6 * P.guile) keep.push({ who: id, urge: loud() * 0.9, verb: 'accuse', target: partner, lie: true, bus: true });
    }
    if (ctx.when === 'reply' && ctx.last && ctx.last.who !== id && ctx.last.target && ctx.last.target !== id) {
      const t = ctx.last.target;
      if (ctx.last.verb !== 'vouch') {
        if (t === partner) {
          if (pa < 0.6) keep.push({ who: id, urge: loud() * (0.75 - 0.6 * P.guile), verb: 'vouch', target: partner, to: ctx.last.who, lie: true });
        } else if (!st.vamp[t]) {
          // 사람이 사람을 몰면 얼른 거든다. 연기가 서툴수록 너무 얼른.
          keep.push({ who: id, urge: loud() * (0.95 - 0.55 * P.guile), verb: 'agree', target: t, to: ctx.last.who, lie: true });
        }
      }
    }
    return keep;
  };

  // 몰리거나 추궁당했을 때. 꼴(잘라 말하기 / 되받기 / 넘기기)의 비율이 사람일 때와 혈족일 때 다르다 → 배울 수 있는 버릇.
  M.reply = (from, rec) => {
    // 종이 한 번만 울린 밤으로 몰렸다면 '밤의 패' 탓을 할 수 있다. 사람도 혈족도 쓴다.
    const f = rec && rec.reason;
    if (f && (f.k === 'bled' || f.k === 'led')) {
      const m = st.log.find((e) => e.t === 'mission' && e.night === f.night);
      if (m && m.blood === 1 && pub.pNightBlood(f.night) > 0.12 && rand() < 0.4) return { style: 'deck', target: from, night: f.night };
    }
    const b = P.reply;
    let w = [b[0], b[1], b[2]];
    if (vamp && P.replyVamp) w = w.map((x, i) => Math.max(0.02, x + P.replyVamp[i]));
    const s = w[0] + w[1] + w[2];
    let r = rand() * s;
    const style = r < w[0] ? 'deny' : r < w[0] + w[1] ? 'counter' : 'shrug';
    return { style, target: from };
  };
  // "그럼 넌 누굴 의심하냐"에 대한 답. 사람은 속마음을, 혈족은 판에 먹힐 이름을 댄다.
  M.suspect = (asker) => {
    if (!vamp) {
      const r = M.ranked().filter((x) => x.id !== asker);
      const t = r[0];
      return t && t.h >= 0.3 ? { target: t.id, reason: M.reason(t.id, 1), sure: t.h } : { target: null, sure: t ? t.h : 0 };
    }
    const pa = pubHeat(partner);
    if (pa >= 0.62 && rand() < 0.5 * P.guile) return { target: partner, sure: 0.6, lie: true };
    const h = st.seats.filter((x) => x !== id && x !== asker && !st.vamp[x]).sort((a, b) => pubHeat(b) - pubHeat(a))[0];
    return h ? { target: h, sure: 0.55, lie: true } : { target: null, sure: 0 };
  };

  // 버릇: 가면과 속셈이 어긋난 순간에 샌다. 사람도 정말 망설여질 때는 망설인다(잡음).
  M.hesitates = (kind, torn, honest) => {
    const t = P.tell[kind];
    if (t == null) return false;
    if (!honest) return rand() < t;
    return rand() < torn * P.tell.noise;
  };

  // 복기용: 그 밤에 누구를 가장 의심했나
  M.jot = (night) => {
    const r = M.ranked().slice(0, 2);
    M.diary.push({ night, top: r.map((x) => ({ id: x.id, h: +x.h.toFixed(2) })) });
    M.lastTop = r[0] ? r[0].id : null;
  };
  return M;
}

// 원탁 전체를 굴리는 손. 기록을 모두에게 돌리고, 공개 시점의 믿음도 함께 갱신한다.
// proxy: 당신 자리에도 가상의 단장을 앉힌다(모의 실험용).
export function createTableMinds(st, personas, seed, proxy = null) {
  const pub = createBelief(st, null);
  const minds = {};
  let i = 0;
  for (const id of st.seats) {
    i++;
    if (id === YOU && !proxy) continue;
    minds[id] = createMind(st, id, id === YOU ? proxy : personas[id], pub, (seed ^ Math.imul(0x85ebca6b, i)) >>> 0, personas);
  }
  const T = { pub, minds, st };
  T.tell = (e) => {
    if (e.t === 'say' && e.weight == null) e.weight = e.who === YOU ? 1.4 : (personas[e.who] && personas[e.who].weight) || 1;
    pub.observe(e, 1);
    for (const m of Object.values(minds)) {
      m.observe(e);
      if (e.t === 'say') m.hear(e);
    }
  };
  T.list = () => Object.values(minds);
  return T;
}

// 말할 사람 고르기: 할 말이 큰 순서. 한 사람이 연달아 말하지 않게 한다.
export function pickSpeakers(T, ctx, max = 2, floor = TUNE.floor[ctx.when] || 0.4) {
  const all = [];
  for (const m of T.list()) for (const u of m.urges(ctx)) all.push(u);
  all.sort((a, b) => b.urge - a.urge);
  const out = [];
  const used = new Set(ctx.exclude || []);
  for (const u of all) {
    if (out.length >= max) break;
    if (u.urge < floor || used.has(u.who)) continue;
    used.add(u.who);
    if (u.verb !== 'agree') u.reason = T.minds[u.who].reason(u.target, u.verb === 'vouch' ? -1 : 1);
    out.push(u);
  }
  return out;
}

export { clamp, sig, logit };
