// KNELL — 기사단 명부. 얼굴, 기질, 버릇, 말씨.
//
// P(기질)는 minds.js가 읽는다. 겉으로 보이는 것은 eye·nerve·mouth·ear·mask 다섯 가지 눈금(1~3)이고,
// 버릇(tell)과 몰렸을 때의 꼴(reply)은 숨겨져 있다. 판이 끝날 때마다 수첩에 쌓여서 배울 수 있다.
//   logic  기록을 얼마나 곧이곧대로 읽는가      nerve  배짱(혈족일 때 얼마나 일찍 무는가)
//   guile  연기(사람인 척을 얼마나 오래 지키는가)  trust  남의 조를 얼마나 쉽게 보내 주는가
//   loud   입을 여는 정도                      sway   남의 말에 흔들리는 정도
//   grudge 자기를 몬 사람을 얼마나 오래 미워하는가
//   tell.vote / tell.card  속과 다르게 표를 던지거나 피를 낼 때 손이 늦는 비율
//   tell.noise             사람일 때도 정말 망설여지면 손이 늦는 비율(가짜 신호)
//   tell.talk              혈족일 때 말수가 몇 배가 되는가
//   reply [잘라 말한다, 되받는다, 넘긴다]  replyVamp 혈족일 때 그 비율이 틀어지는 정도
//   weight 이 사람의 말이 남에게 먹히는 정도   aura 까닭 없이 사는 의심

import { YOU } from './table.js';
export { YOU };

export const KNIGHTS = [
  {
    id: 'isolde', name: '이졸데', order: '심문소', title: '흉터의 집행관', color: '#b04bd0',
    bio: '심문소에서 온 집행관. 묻는 쪽에만 앉아 봤다.',
    P: { logic: 1.15, nerve: 0.7, guile: 0.75, trust: 0.25, loud: 0.75, sway: 0.3, grudge: 0.5, weight: 1.1,
      tell: { vote: 0.35, card: 0.3, talk: 0.55, noise: 0.12 }, reply: [0.2, 0.6, 0.2], replyVamp: [0.3, -0.35, 0.05] },
    lv: 'yo', hon: true,
    lastHuman: '틀렸어요. 조서에 그렇게 적으세요.',
    lastVamp: '몇째 밤에 아셨어요? 그것만 알려 주고 가요.',
  },
  {
    id: 'leonora', name: '레오노라', order: '백의단', title: '흰담비 백작영애', color: '#e8d48a',
    bio: '북부 백작가의 영애. 기사단 살림은 이 사람 지갑에서 나온다.',
    P: { logic: 0.9, nerve: 0.4, guile: 0.85, trust: 0.75, loud: 0.5, sway: 0.6, grudge: 0.2, weight: 1,
      tell: { vote: 0.25, card: 0.65, talk: 1, noise: 0.1 }, reply: [0.5, 0.1, 0.4], replyVamp: [-0.25, 0.3, -0.05] },
    lv: 'yo', hon: true,
    lastHuman: '제 방 서랍에 편지가 있어요. 수신인은 다 적어 놨어요.',
    lastVamp: '차 한 잔 더 하고 가면 안 될까요.',
  },
  {
    id: 'cassian', name: '카시안', order: '백의단', title: '잠 못 드는 기사', color: '#9fb0b8',
    bio: '삼 년째 못 잤다고 한다. 야간 경계는 늘 이 사람 차지.',
    P: { logic: 1.2, nerve: 0.35, guile: 0.5, trust: 0.4, loud: 0.35, sway: 0.35, grudge: 0.3, weight: 1,
      tell: { vote: 0.6, card: 0.5, talk: 1, noise: 0.5 }, reply: [0.3, 0.2, 0.5], replyVamp: [0.1, 0, -0.1] },
    lv: 'yo', hon: true,
    lastHuman: '아. 이제 좀 자겠네요.',
    lastVamp: '삼 년을 버텼습니다. 그건 좀 쳐 주시죠.',
  },
  {
    id: 'vivienne', name: '비비안', order: '백의단', title: '은방울', color: '#c9b6ff',
    bio: '검술 대회 삼 연패. 져 본 적이 없어서 사과할 줄 모른다.',
    P: { logic: 0.85, nerve: 0.9, guile: 0.35, trust: 0.3, loud: 0.85, sway: 0.15, grudge: 0.8, weight: 0.9,
      tell: { vote: 0.3, card: 0.1, talk: 1.3, noise: 0.08 }, reply: [0.15, 0.75, 0.1], replyVamp: [0, -0.1, 0.1] },
    lv: 'yo', hon: true,
    lastHuman: '이런 식으로 지는 건 처음이네요.',
    lastVamp: '어쩐지. 오늘은 검이 무겁더라고요.',
  },
  {
    id: 'charlotte', name: '샬롯', order: '흑의단', title: '붉은 망토', color: '#ff5a6e',
    bio: '최연소 선봉장. 웃으면서 맨 앞으로 뛰어든다.',
    P: { logic: 0.7, nerve: 0.8, guile: 0.3, trust: 0.7, loud: 0.8, sway: 0.7, grudge: 0.25, weight: 0.85,
      tell: { vote: 0.7, card: 0.4, talk: 1.2, noise: 0.2 }, reply: [0.4, 0.3, 0.3], replyVamp: [0.3, -0.2, -0.1] },
    lv: 'ban', hon: false,
    lastHuman: '어, 진짜 하네. 단장님 바보.',
    lastVamp: '아깝다. 한 밤만 더 놀고 싶었는데.',
  },
  {
    id: 'brunhild', name: '브륀힐트', order: '흑의단', title: '무쇠 교관', color: '#f2a23a',
    bio: '기사단의 교관. 여기 앉은 절반은 이 사람한테 맞으면서 검을 배웠다.',
    P: { logic: 1.1, nerve: 0.6, guile: 0.55, trust: 0.5, loud: 0.55, sway: 0.2, grudge: 0.4, weight: 1.15,
      tell: { vote: 0.2, card: 0.2, talk: 1, noise: 0.06 }, reply: [0.6, 0.25, 0.15], replyVamp: [-0.3, 0.05, 0.25] },
    lv: 'da', hon: false,
    lastHuman: '고개 들어. 끝까지 보는 게 단장 일이다.',
    lastVamp: '잘 배웠군. 누가 가르쳤는지는 잊지 마라.',
  },
  {
    id: 'freya', name: '프레야', order: '흑의단', title: '송곳니', color: '#ff7a2e',
    bio: '송곳니는 날 때부터 있었다. 그 덕에 평생 의심받았고 평생 싸웠다.',
    P: { logic: 0.9, nerve: 0.75, guile: 0.4, trust: 0.2, loud: 0.7, sway: 0.25, grudge: 0.9, weight: 0.85, aura: 0.45,
      tell: { vote: 0.5, card: 0.45, talk: 1, noise: 0.15 }, reply: [0.2, 0.7, 0.1], replyVamp: [0.05, -0.05, 0] },
    lv: 'ban', hon: false,
    lastHuman: '봐. 이빨은 그냥 이빨이었잖아.',
    lastVamp: '하. 평생 아니라고 했는데. 목만 아팠네.',
  },
  {
    id: 'seraphina', name: '세라피나', order: '백의단', title: '기수 성녀', color: '#ffd76a',
    bio: '기사단의 깃발을 든다. 이 사람이 웃으면 병사들이 덜 무서워한다.',
    P: { logic: 0.8, nerve: 0.3, guile: 0.9, trust: 0.85, loud: 0.4, sway: 0.5, grudge: 0.1, weight: 1.1,
      tell: { vote: 0.4, card: 0.35, talk: 1, noise: 0.1 }, reply: [0.3, 0.05, 0.65], replyVamp: [0.35, 0, -0.35] },
    lv: 'yo', hon: true,
    lastHuman: '깃발은 발터 경에게 주세요. 팔이 기니까요.',
    lastVamp: '기도는 진짜였어요. 그건 믿어 주세요.',
  },
  {
    id: 'walter', name: '발터', order: '흑의단', title: '말 없는 방패', color: '#7fa7d9',
    bio: '말수가 적다. 방패를 든 뒤로 그의 뒤에서 죽은 사람이 없다.',
    P: { logic: 1.0, nerve: 0.5, guile: 0.45, trust: 0.55, loud: 0.14, sway: 0.3, grudge: 0.2, weight: 1.5,
      tell: { vote: 0.45, card: 0.6, talk: 3.2, noise: 0.1 }, reply: [0.6, 0.05, 0.35], replyVamp: [-0.2, 0.2, 0] },
    lv: 'sip', hon: true,
    lastHuman: '……방패는, 벽에 걸어 주십시오.',
    lastVamp: '……배가 고팠습니다. 오래.',
  },
  {
    id: 'julian', name: '율리안', order: '흑의단', title: '미소의 기사', color: '#6fd0ff',
    bio: '누구한테나 웃는다. 안 웃는 얼굴을 본 사람이 없다.',
    P: { logic: 1.0, nerve: 0.55, guile: 0.95, trust: 0.6, loud: 0.6, sway: 0.45, grudge: 0.15, weight: 1,
      tell: { vote: 0.1, card: 0.1, talk: 1, noise: 0.08 }, reply: [0.25, 0.15, 0.6], replyVamp: [0, 0, 0] },
    lv: 'yo', hon: true,
    lastHuman: '괜찮습니다. 웃으면서 가는 건 자신 있어요.',
    lastVamp: '웃느라 턱이 아팠어요. 이제 좀 쉬겠네.',
  },
  {
    id: 'cain', name: '카인', order: '심문소', title: '사냥개', color: '#e23b3b',
    bio: '혈족 사냥으로 이름을 얻었다. 사냥감하고 너무 오래 지냈다는 말이 돈다.',
    P: { logic: 1.3, nerve: 0.8, guile: 0.7, trust: 0.15, loud: 0.65, sway: 0.1, grudge: 0.45, weight: 1.2,
      tell: { vote: 0.55, card: 0.4, talk: 1, noise: 0.1 }, reply: [0.1, 0.4, 0.5], replyVamp: [0.3, -0.2, -0.1] },
    lv: 'ban', hon: false,
    lastHuman: '네 코가 내 코만 못하군.',
    lastVamp: '냄새로 찾았나. 그럼 됐어.',
  },
];
export const KNIGHT = Object.fromEntries(KNIGHTS.map((k) => [k.id, k]));
export const PERSONAS = Object.fromEntries(KNIGHTS.map((k) => [k.id, k.P]));

// 당신 자리에 앉혀 보는 가상의 단장(모의 실험용). 평범한 눈, 평범한 배짱.
export const PROXY = {
  logic: 1.0, nerve: 0.6, guile: 0.6, trust: 0.45, loud: 0.5, sway: 0.35, grudge: 0.3, weight: 1.1,
  tell: { vote: 0.3, card: 0.3, talk: 1, noise: 0.1 }, reply: [0.4, 0.4, 0.2], replyVamp: [0, 0, 0],
};

// 종지기 아이. 패를 돌리고 종을 친다. 의심의 대상이 아니다.
export const SQUIRE = { id: 'lucia', name: '루치아', title: '종지기 수습' };

export const img = (id, kind) => `img/${id}-${kind}.jpg`;
export const nameOf = (id) => (id === YOU ? '단장' : id === SQUIRE.id ? SQUIRE.name : KNIGHT[id].name);

// 겉으로 보이는 눈금(1~3)
const pip = (x, a, b) => (x < a ? 1 : x < b ? 2 : 3);
export function traits(id) {
  const p = KNIGHT[id].P;
  return [
    ['눈', pip(p.logic, 0.88, 1.12), '기록을 읽는 눈'],
    ['배짱', pip(p.nerve, 0.45, 0.72), '판돈을 일찍 거는 정도'],
    ['입', pip(p.loud, 0.4, 0.68), '말수'],
    ['귀', pip(p.sway, 0.28, 0.48), '남의 말에 흔들리는 정도'],
    ['낯', pip(p.guile, 0.48, 0.78), '표정을 지키는 정도'],
  ];
}

// 받침에 맞춰 조사를 고른다. josa('발터', '이/가') → '발터가'
export function josa(word, pair) {
  const [a, b] = pair.split('/');
  const c = word.charCodeAt(word.length - 1);
  if (c < 0xac00 || c > 0xd7a3) return word + a;
  const jong = (c - 0xac00) % 28;
  if (pair === '으로/로') return word + (jong === 0 || jong === 8 ? b : a);
  return word + (jong ? a : b);
}

export const ORD = ['첫째', '둘째', '셋째', '넷째', '다섯째'];
export const ROMAN = ['Ⅰ', 'Ⅱ', 'Ⅲ', 'Ⅳ', 'Ⅴ'];
export const NUM = ['영', '한', '두', '세', '네', '다섯', '여섯', '일곱'];
export const NUMS = ['없음', '하나', '둘', '셋', '넷', '다섯', '여섯', '일곱'];
