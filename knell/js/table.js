// KNELL — 원탁의 규칙. 화면도 인공지능도 모른다. 순수한 상태와 함수만.
//
// 일곱이 원탁에 앉는다(당신 + 기사 여섯). 그중 둘은 혈족이다.
// 밤마다: 종줄을 쥔 사람이 야경조를 지목 → 모두가 찬반 → 통과되면 조원이 패를 한 장씩 엎어 낸다.
// 엎어 낸 패에 '피'가 한 장이라도 있으면 그 밤은 뚫린다. 세 밤을 먼저 가져가는 쪽이 이긴다.
// 밤의 패: 밤마다 원탁 밖에서 패 한 장이 섞여 든다. 다섯 장 가운데 정확히 한 장이 피다.
//          그래서 "종이 한 번 울렸다"만으로는 조원 중에 혈족이 있다고 단정할 수 없다.

export const YOU = 'you';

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

export const RULES = {
  seats: 7,
  vamps: 2,
  nights: 5,
  toWin: 3,
  teamSize: [2, 3, 3, 4, 4],
  maxRejects: 4, // 연달아 네 번 부결되면 다섯 번째 지목은 표결 없이 나간다(종줄의 권한)
  nightDeck: { guard: 4, blood: 1 }, // 밤의 패
};

// seats: 자리 순서(시계 방향). vamps: 혈족인 id 둘. 당신이 혈족일 수도 있다.
export function newTable({ seed, seats, vamps, rules = RULES }) {
  const rand = mulberry32(seed);
  const deck = shuffle(rand, [...Array(rules.nightDeck.guard).fill('guard'), ...Array(rules.nightDeck.blood).fill('blood')]);
  return {
    seed,
    rules,
    seats: seats.slice(),
    vamp: Object.fromEntries(seats.map((id) => [id, vamps.includes(id)])),
    night: 0, // 0..4
    attempt: 0, // 이 밤의 몇 번째 지목인가
    leader: Math.floor(rand() * seats.length), // 종줄을 쥔 자리
    hold: 0,
    breach: 0,
    phase: 'propose', // propose → vote → mission → (다음 밤) | over
    team: null,
    nightDeck: deck, // 숨은 정보. nightDeck[night]가 그 밤에 섞여 드는 패
    nightSeen: { guard: 0, blood: 0 }, // 공개 정보로는 알 수 없다(패는 섞여서 나온다). 복기용.
    log: [], // 공개 기록
    truth: [], // 숨은 기록(누가 무엇을 냈나). 복기용.
    winner: null,
    rngCalls: 0,
  };
}

export const leaderId = (st) => st.seats[st.leader];
export const teamSize = (st) => st.rules.teamSize[st.night];
export const isForced = (st) => st.attempt >= st.rules.maxRejects;
export const others = (st, id) => st.seats.filter((x) => x !== id);
export const seatRand = (st) => mulberry32((st.seed ^ (0x9e3779b9 * ++st.rngCalls)) >>> 0);

// 밤의 패에서 피가 나올 확률(공개 정보만으로): 지금까지 밤이 k번 지났고 피가 아직 안 나왔다고 "가정"할 수 없으므로
// 단순히 남은 장수 기준의 사전 확률을 준다. 추론 엔진은 세계마다 따로 계산한다.
export const nightBloodPrior = (st) => st.rules.nightDeck.blood / (st.rules.nightDeck.guard + st.rules.nightDeck.blood);

export function propose(st, team) {
  if (st.phase !== 'propose') throw new Error('지목할 때가 아니다');
  if (team.length !== teamSize(st) || new Set(team).size !== team.length) throw new Error('인원이 맞지 않는다');
  st.team = team.slice();
  const forced = isForced(st);
  st.log.push({ t: 'propose', night: st.night, attempt: st.attempt, leader: leaderId(st), team: st.team.slice(), forced });
  st.phase = forced ? 'mission' : 'vote';
  return st.log[st.log.length - 1];
}

// votes: { id: true(찬성) | false(반대) }. 과반이어야 통과. 동수는 부결.
export function vote(st, votes) {
  if (st.phase !== 'vote') throw new Error('표결할 때가 아니다');
  const yes = st.seats.filter((id) => votes[id]).length;
  const pass = yes * 2 > st.seats.length;
  const rec = { t: 'vote', night: st.night, attempt: st.attempt, leader: leaderId(st), team: st.team.slice(), votes: { ...votes }, yes, pass };
  st.log.push(rec);
  if (pass) st.phase = 'mission';
  else {
    st.attempt++;
    st.leader = (st.leader + 1) % st.seats.length;
    st.team = null;
    st.phase = 'propose';
  }
  return rec;
}

// plays: { id: 'guard' | 'blood' } 조원만. 사람은 guard만 낼 수 있다.
export function mission(st, plays) {
  if (st.phase !== 'mission') throw new Error('야경을 나갈 때가 아니다');
  const cards = [];
  for (const id of st.team) {
    const c = st.vamp[id] ? plays[id] || 'guard' : 'guard';
    cards.push(c);
  }
  const night = st.nightDeck[st.night];
  st.nightSeen[night]++;
  const blood = cards.filter((c) => c === 'blood').length + (night === 'blood' ? 1 : 0);
  const ok = blood === 0;
  const rec = { t: 'mission', night: st.night, attempt: st.attempt, leader: leaderId(st), team: st.team.slice(), blood, ok, cards: st.team.length + 1 };
  st.log.push(rec);
  st.truth.push({ night: st.night, plays: Object.fromEntries(st.team.map((id, i) => [id, cards[i]])), nightCard: night });
  if (ok) st.hold++;
  else st.breach++;
  st.night++;
  st.attempt = 0;
  st.leader = (st.leader + 1) % st.seats.length;
  st.team = null;
  if (st.hold >= st.rules.toWin) {
    st.winner = 'human';
    st.phase = 'over';
  } else if (st.breach >= st.rules.toWin) {
    st.winner = 'vamp';
    st.phase = 'over';
  } else st.phase = 'propose';
  return rec;
}

// 공개 발언도 기록에 남는다(추론의 재료).
export function say(st, rec) {
  const r = { t: 'say', night: st.night, attempt: st.attempt, ...rec };
  st.log.push(r);
  return r;
}

export const missions = (st) => st.log.filter((e) => e.t === 'mission');
export const votesOf = (st) => st.log.filter((e) => e.t === 'vote');
