// KNELL — 한 판의 진행. 화면을 모른다.
// 화면(main.js)과 모의 실험(test/sim-table.mjs)이 같은 이 진행을 쓴다. 그래서 실험한 것과 하는 것이 같은 게임이다.
//
// io: 화면 쪽에서 채우는 손. 전부 비동기.
//   night(G)                     밤이 시작된다
//   youPropose(G, {forced})      → [id…]   당신이 종줄을 쥐었다
//   proposal(G, rec)             지목이 나왔다
//   say(G, rec)                  누군가 말했다
//   youTalk(G, ctx)              → {verb, target} | null
//   youReply(G, rec)             → 'deny' | 'counter' | 'shrug'
//   youSuspect(G, asker)         → id | null
//   youVote(G, rec)              → true | false
//   votes(G, rec, hes)           표가 뒤집혔다
//   youCard(G, team)             → 'guard' | 'blood'
//   cards(G, rec, hes, order)    패가 뒤집혔다
//   over(G)

import { YOU, mulberry32, shuffle, leaderId, isForced, propose, vote, mission, say } from './table.js';
import { pickSpeakers } from './minds.js';
import { POINTS } from './belief.js';

export function newGame({ st, T, seed }) {
  return {
    st,
    T,
    rand: mulberry32((seed ^ 0x51ed270b) >>> 0),
    tells: [], // { night, attempt, kind:'vote'|'card', id } 손이 늦은 사람
    said: [], // 말의 속사정(거짓인가, 제 편을 판 것인가). 복기용
    plans: [], // 혈족 종줄의 속셈. 복기용
    quiet: 0, // 당신이 연달아 입을 닫은 밤
    youSpoke: false,
  };
}

const leaderFirst = (st, team) => {
  const L = leaderId(st);
  const t = team.slice().sort((a, b) => st.seats.indexOf(a) - st.seats.indexOf(b));
  return t.includes(L) ? [L, ...t.filter((x) => x !== L)] : t;
};

export async function playGame(G, io) {
  const { st, T } = G;
  const bot = (id) => T.minds[id] || null;

  while (st.phase !== 'over') {
    const night = st.night;
    G.youSpoke = false;
    await io.night(G);

    let passed = false;
    while (!passed) {
      const L = leaderId(st);
      const forced = isForced(st);
      let team;
      let plan = null;
      if (bot(L)) ({ team, plan } = bot(L).proposeTeam());
      else team = await io.youPropose(G, { forced });
      const rec = propose(st, leaderFirst(st, team));
      T.tell(rec);
      G.plans.push({ night, attempt: rec.attempt, leader: L, plan });
      await io.proposal(G, rec);
      await talk(G, io, { when: 'proposal', team: rec.team, leader: L, forced });

      if (forced) break;
      const votes = {};
      const hes = {};
      const why = {};
      for (const id of st.seats) {
        const m = bot(id);
        if (!m) continue;
        const v = m.voteOn(rec.team);
        votes[id] = v.yes;
        why[id] = v.why;
        if (m.hesitates('vote', v.torn, v.honest)) hes[id] = true;
      }
      if (!bot(YOU) && st.seats.includes(YOU)) votes[YOU] = await io.youVote(G, rec);
      const vrec = vote(st, votes);
      T.tell(vrec);
      for (const id in hes) G.tells.push({ night, attempt: vrec.attempt, kind: 'vote', id });
      await io.votes(G, vrec, hes);
      passed = vrec.pass;
      if (!passed) {
        // 부결되면 반대한 사람 하나가 까닭을 댄다. 말하지 않은 판단은 없는 판단이다.
        const noes = st.seats.filter((id) => bot(id) && !votes[id] && why[id] && why[id].k === 'member' && why[id].target !== id);
        const already = new Set(st.log.filter((e) => e.t === 'say' && e.night === night && e.attempt === vrec.attempt).map((e) => e.who));
        const cand = noes.filter((id) => !already.has(id));
        if (cand.length) {
          const who = cand[Math.floor(G.rand() * cand.length)];
          const r = say(st, { who, verb: 'object', target: why[who].target, reason: null, after: true });
          r.night = night;
          r.attempt = vrec.attempt;
          T.tell(r);
          await io.say(G, r);
        }
      }
    }

    // 야경: 조원이 패를 엎어 낸다
    const team = st.team.slice();
    const plays = {};
    const hesC = {};
    for (const id of team) {
      const m = bot(id);
      if (m) {
        const c = m.playCard(team);
        plays[id] = c.card;
        if (m.hesitates('card', c.torn, c.honest)) hesC[id] = true;
      } else plays[id] = await io.youCard(G, team);
    }
    const mrec = mission(st, plays);
    T.tell(mrec);
    for (const id in hesC) G.tells.push({ night, attempt: mrec.attempt, kind: 'card', id });
    // 패는 섞여서 뒤집힌다. 누가 낸 패인지는 남지 않는다.
    const faces = shuffle(G.rand, [...Array(mrec.blood).fill('blood'), ...Array(mrec.cards - mrec.blood).fill('guard')]);
    await io.cards(G, mrec, hesC, faces);
    for (const m of T.list()) m.jot(night);

    if (st.phase !== 'over') await talk(G, io, { when: 'result', rec: mrec });

    // 밤새 한마디도 안 한 단장은 눈에 띈다
    if (!bot(YOU) && st.seats.includes(YOU)) {
      if (G.youSpoke) G.quiet = 0;
      else {
        G.quiet++;
        if (G.quiet >= 2) T.tell(say(st, { who: YOU, verb: 'silent' }));
      }
    }
  }
  await io.over(G);
}

// 말의 차례. 누가 입을 여는가는 각자의 '할 말'의 크기가 정한다.
async function talk(G, io, ctx) {
  const { st, T } = G;
  const bot = (id) => T.minds[id] || null;
  const human = !bot(YOU) && st.seats.includes(YOU);
  const spoke = new Set();
  const answered = new Set();
  let last = null;

  const respond = async (t, rec) => {
    let r;
    if (bot(t)) r = bot(t).reply(rec.who, rec);
    else r = { style: await io.youReply(G, rec) };
    if (!bot(t)) G.youSpoke = G.youSpoke || r.style !== 'shrug';
    const out = say(st, r.style === 'counter' ? { who: t, verb: 'accuse', target: rec.who, counter: true, reason: null } : { who: t, verb: 'reply', style: r.style, target: rec.who, deckNight: r.night });
    T.tell(out);
    await io.say(G, out);
    spoke.add(t);
  };
  const answer = async (t, asker) => {
    let a;
    if (bot(t)) a = bot(t).suspect(asker);
    else {
      a = { target: await io.youSuspect(G, asker) };
      if (a.target) G.youSpoke = true;
    }
    const out = say(st, { who: t, verb: a.target ? 'name' : 'none', target: a.target || null, reason: a.reason || null, to: asker });
    T.tell(out);
    G.said.push({ ...out, lie: !!a.lie });
    await io.say(G, out);
    spoke.add(t);
    if (a.target) last = out;
  };
  const utter = async (u) => {
    const rec = say(st, { who: u.who, verb: u.verb, target: u.target || null, reason: u.reason || null, to: u.to || null });
    T.tell(rec);
    G.said.push({ ...rec, lie: !!u.lie, bus: !!u.bus });
    await io.say(G, rec);
    spoke.add(u.who);
    if (POINTS.has(u.verb) || u.verb === 'vouch') last = rec;
    if ((u.verb === 'accuse' || u.verb === 'object') && u.target && !answered.has(u.target)) {
      answered.add(u.target);
      await respond(u.target, rec);
    }
    if (u.verb === 'press' && u.target) await answer(u.target, u.who);
  };
  const follow = async () => {
    if (!last || !last.target) return;
    for (const u of pickSpeakers(T, { when: 'reply', last, exclude: [...spoke, last.target] }, 1)) await utter(u);
  };

  for (const u of pickSpeakers(T, { ...ctx, exclude: [] }, ctx.when === 'proposal' ? 1 : 2)) await utter(u);
  await follow();

  if (!human) return;

  // 누군가 당신에게 묻는다: 단장은 누굴 보고 있나
  if (ctx.when === 'result' && G.rand() < 0.22 + 0.3 * G.quiet) {
    const cand = T.list().filter((m) => !spoke.has(m.id));
    if (cand.length) {
      cand.sort((a, b) => b.P.loud * (0.6 + G.rand()) - a.P.loud * (0.6 + G.rand()));
      const who = cand[0].id;
      const rec = say(st, { who, verb: 'press', target: YOU });
      T.tell(rec);
      await io.say(G, rec);
      spoke.add(who);
      await answer(YOU, who);
    }
  }

  // 당신의 차례. 한 번에 하나만.
  const a = await io.youTalk(G, ctx);
  if (a) {
    G.youSpoke = true;
    await utter({ who: YOU, verb: a.verb, target: a.target });
    if (a.verb === 'accuse' || a.verb === 'vouch') await follow();
  }
}
