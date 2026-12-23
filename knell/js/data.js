// KNELL — 기사단 명부, 밤의 짐승, 글.

// 전투 수치의 뜻
//   hp      체력(촛불)            power   한 번 벨 때의 피해
//   windup  누른 뒤 칼이 닿기까지(ms)  parry   받기 판정 배율 (1 = 기본)
//   trait   고유 기술 (battle.js 가 id 로 읽는다)
export const KNIGHTS = [
  {
    id: 'isolde', name: '이졸데', order: '심문소', title: '흉터의 집행관', color: '#b04bd0',
    hp: 4, power: 1.0, windup: 200, parry: 1,
    bio: '심문소에서 파견된 집행관. 가슴의 흉터가 어디서 났는지는 아무도 묻지 못했다.',
    trait: { id: 'execute', name: '집행', desc: '완벽한 합의 피해가 더 크다.' },
    go: '칼 가는 소리, 그리웠어요.',
    plea: '저를요? 후후… 심문하는 쪽은 늘 제 자리였는데. 좋아요, 단장님 눈을 믿어 보죠.',
    lastHuman: '…틀렸어요, 단장님. 그래도 망설이지 않은 건 칭찬해 드릴게.',
    lastVamp: '아아, 들켰네. 흉터를 보고도 한 번을 안 묻더니.',
    boss: '심문을 시작할게요, 단장님. 이번엔 당신 차례.',
  },
  {
    id: 'leonora', name: '레오노라', order: '백의단', title: '흰담비 백작영애', color: '#e8d48a',
    hp: 5, power: 0.95, windup: 210, parry: 1,
    bio: '북부 백작가의 영애. 기사단의 돈줄이자, 누구에게나 다정한 사람.',
    trait: { id: 'command', name: '지휘', desc: '그녀가 받아내면 틈이 오래 열린다.' },
    go: '다녀올게요. 차가 식기 전에.',
    plea: '어머, 저인가요. 서운하지만 원망하진 않겠어요. 단장님도 무서우신 거죠?',
    lastHuman: '…제 방 서랍에 모두에게 쓴 편지가 있어요. 전해 주세요.',
    lastVamp: '다정하게 굴면 아무도 의심하지 않는다고 배웠는데.',
    boss: '차가 다 식었네요. 대신 따뜻한 걸 마셔야겠어요.',
  },
  {
    id: 'cassian', name: '카시안', order: '백의단', title: '잠 못 드는 기사', color: '#9fb0b8',
    hp: 5, power: 1.0, windup: 210, parry: 1,
    bio: '삼 년째 잠을 못 잤다고 한다. 덕분에 야간 경계는 늘 그의 몫.',
    trait: { id: 'sleepless', name: '불면', desc: '전투마다 한 번, 쓰러질 일격을 버틴다.' },
    go: '어차피 못 자니까요. 가죠.',
    plea: '…그러시든가요. 눈 밑이 이 꼴이니 의심받을 만도 하죠.',
    lastHuman: '아. 이제야… 좀 자겠네요.',
    lastVamp: '잠들 수 없는 게 아니라, 잘 필요가 없었던 겁니다.',
    boss: '삼 년을 깨어서 지켜봤습니다. 당신들 목덜미를.',
  },
  {
    id: 'vivienne', name: '비비안', order: '백의단', title: '은방울', color: '#c9b6ff',
    hp: 4, power: 1.05, windup: 200, parry: 1.4,
    bio: '검술 대회 삼 연패. 진 적이 없어서 겸손을 배울 기회도 없었다.',
    trait: { id: 'silver', name: '은방울', desc: '받기 판정이 넓다.' },
    go: '제가 가면 끝나는 거죠. 구경이나 하세요.',
    plea: '하, 저를? 단장님, 눈이 침침하시면 등불을 더 켜 드릴까요.',
    lastHuman: '…한 번도 진 적 없었는데. 이런 식으로 지네.',
    lastVamp: '이길 수밖에 없죠. 사람의 눈으론 제 검이 안 보이니까.',
    boss: '이번에도 제가 이겨요. 늘 그랬듯이.',
  },
  {
    id: 'charlotte', name: '샬롯', order: '흑의단', title: '붉은 망토', color: '#ff5a6e',
    hp: 4, power: 0.8, windup: 130, parry: 1,
    bio: '최연소 선봉장. 웃으면서 맨 앞으로 뛰어드는 버릇이 있다.',
    trait: { id: 'vanguard', name: '선봉', desc: '칼이 빠르다. 한 틈에 두 번 벤다.' },
    go: '오예! 제일 큰 놈은 내 거!',
    plea: '에에? 나? 재밌다, 단장님. 틀리면 어쩌려고?',
    lastHuman: '…어라. 진짜로 하네. 단장님, 바보.',
    lastVamp: '들켰다! 아쉽네. 조금만 더 놀고 싶었는데.',
    boss: '술래잡기 하자, 단장님. 이번엔 내가 술래!',
  },
  {
    id: 'brunhild', name: '브륀힐트', order: '흑의단', title: '무쇠 교관', color: '#f2a23a',
    hp: 6, power: 1.1, windup: 260, parry: 1,
    bio: '기사단의 교관. 살아 있는 기사 절반은 그녀에게 맞으며 검을 배웠다.',
    trait: { id: 'iron', name: '무쇠', desc: '늦게 받아도 버틴다. 체력이 높다.' },
    go: '명령이라면.',
    plea: '판단은 단장의 권한이다. 틀렸을 때의 무게도 단장의 것이고.',
    lastHuman: '…고개를 들어라. 지휘관은 끝까지 본다.',
    lastVamp: '규율을 가르친 건 나다. 너희가 얼마나 잘 따르는지 보려고.',
    boss: '마지막 수업이다. 자세를 잡아라.',
  },
  {
    id: 'freya', name: '프레야', order: '흑의단', title: '송곳니', color: '#ff7a2e',
    hp: 5, power: 0.9, windup: 190, parry: 1,
    bio: '송곳니는 날 때부터 있었다. 그 때문에 평생 의심받았고, 그래서 평생 싸웠다.',
    trait: { id: 'fang', name: '송곳니', desc: '합을 칠수록 사나워진다. 피해가 쌓인다.' },
    go: '쳇. 또 나지. 가자.',
    plea: '그래, 이빨 보고 골랐겠지. 다들 그랬어. 너도 똑같네.',
    lastHuman: '…봐. 이빨은 그냥 이빨이었잖아.',
    lastVamp: '하. 평생 아니라고 소리쳤는데, 결국 맞는 말이었네.',
    boss: '그래, 물어뜯어 줄게. 다들 그걸 바랐잖아!',
  },
  {
    id: 'seraphina', name: '세라피나', order: '백의단', title: '기수 성녀', color: '#ffd76a',
    hp: 4, power: 0.9, windup: 210, parry: 1,
    bio: '기사단의 깃발을 드는 성녀. 그녀가 웃으면 병사들이 죽음을 잊는다.',
    trait: { id: 'hymn', name: '성가', desc: '완벽한 합 세 번마다 가장 다친 동료를 고친다.' },
    go: '깃발은 제가 들겠습니다. 뒤는 보지 마세요.',
    plea: '괜찮아요. 의심도 기도의 한 모양이니까요.',
    lastHuman: '…당신을 용서합니다. 그러니 당신도, 당신을.',
    lastVamp: '빛을 등지고 서면, 얼굴은 늘 그늘이랍니다.',
    boss: '기도하세요. 들어줄 이는 이제 저뿐이니.',
  },
  {
    id: 'walter', name: '발터', order: '흑의단', title: '말 없는 방패', color: '#7fa7d9',
    hp: 6, power: 0.95, windup: 230, parry: 1,
    bio: '말수가 적다. 방패를 든 뒤로 그의 뒤에서 죽은 사람은 없다.',
    trait: { id: 'shield', name: '방패', desc: '동료가 받기에 실패하면 대신 맞는다.' },
    go: '……(고개를 끄덕인다).',
    plea: '……저는, 변명할 말을 모릅니다.',
    lastHuman: '……뒤를, 부탁합니다.',
    lastVamp: '……배가, 고팠습니다. 오래.',
    boss: '……이번엔, 막지 않습니다.',
  },
  {
    id: 'julian', name: '율리안', order: '흑의단', title: '미소의 기사', color: '#6fd0ff',
    hp: 5, power: 1.0, windup: 200, parry: 1,
    bio: '누구에게나 웃는다. 그 미소 뒤를 본 사람은 없다.',
    trait: { id: 'breath', name: '호흡', desc: '그가 낀 완벽한 합은 판정이 넉넉하다.' },
    go: '기꺼이. 단장님이 부르시면 어디든.',
    plea: '하하, 곤란하네요. 웃는 얼굴이 죄라면 달게 받죠.',
    lastHuman: '…괜찮습니다. 웃으면서 가는 게 제 특기라.',
    lastVamp: '웃지 않으면 송곳니가 보이거든요.',
    boss: '끝까지 웃어 드릴게요. 예의니까.',
  },
  {
    id: 'cain', name: '카인', order: '심문소', title: '사냥개', color: '#e23b3b',
    hp: 5, power: 1.0, windup: 190, parry: 1,
    bio: '혈족 사냥으로 이름을 얻은 심문소의 사냥개. 사냥감과 너무 오래 지냈다는 소문이 있다.',
    trait: { id: 'hunt', name: '추적', desc: '틈 밖에서 벤 칼도 깊다.' },
    go: '냄새가 나. 좋은 밤이 되겠어.',
    plea: '사냥개를 의심한다라. 나쁘지 않아. 나라도 그랬을 거야.',
    lastHuman: '…하. 네 코는 내 코보다 못하군.',
    lastVamp: '사냥을 오래 하면 말이지, 사냥감을 닮게 돼.',
    boss: '도망쳐 봐. 그게 더 재밌으니까.',
  },
];
export const KNIGHT = Object.fromEntries(KNIGHTS.map((k) => [k.id, k]));

// 종지기 수습 기사. 용의자가 아니다. 플레이어에게 규칙을 일러 주는 목소리.
export const SQUIRE = { id: 'lucia', name: '루치아', title: '종지기 수습' };

export const img = (id, kind) => `img/${id}-${kind}.jpg`;

// ───────────────────────── 밤의 짐승
// bpm      박자             hp     체력
// lead     예고가 보이는 박 수 (고리가 닫히는 시간)
// phrases  [가중치, 악구].  악구 = 음표 배열. 음표 = [박, 종류, 대상]
//   종류: s 일격 / h 무거운 일격(피해 2) / w 포효(누르면 안 됨) / t 쌍격(둘이 동시에 받아야 함)
//   대상: A 마지막으로 벤 기사(시선) / N 그 밖의 기사 / R 아무나 / L 왼쪽부터 / X 오른쪽부터
export const BEASTS = [
  {
    id: 'famished', name: '굶주린 것', night: 1, bpm: 76, hp: 30, lead: 2, look: { horns: 'antler', eyes: 2, tint: '#d8c9a8' },
    phrases: [
      [5, [[0, 's', 'A']]],
      [3, [[0, 's', 'A'], [2, 's', 'N']]],
      [1, [[0, 's', 'N']]],
    ],
    rest: 3.5,
  },
  {
    id: 'flock', name: '떼지어 우는 것', night: 2, bpm: 84, hp: 40, lead: 2, look: { horns: 'crown', eyes: 4, tint: '#c8d0d8' },
    phrases: [
      [3, [[0, 's', 'A']]],
      [4, [[0, 's', 'A'], [2, 's', 'N']]],
      [3, [[0, 's', 'A'], [1.5, 's', 'N'], [3, 's', 'A']]],
    ],
    rest: 3,
  },
  {
    id: 'hushed', name: '숨죽인 것', night: 3, bpm: 90, hp: 48, lead: 2, look: { horns: 'ram', eyes: 1, tint: '#cfc0e0' },
    phrases: [
      [3, [[0, 's', 'A'], [2, 's', 'N']]],
      [3, [[0, 'w', '-'], [2.5, 's', 'A']]],
      [3, [[0, 's', 'A'], [1.5, 's', 'N'], [3, 'h', 'A']]],
      [2, [[0, 'h', 'A']]],
    ],
    rest: 3,
  },
  {
    id: 'twinhead', name: '머리 둘 달린 것', night: 4, bpm: 96, hp: 56, lead: 2, look: { horns: 'twin', eyes: 4, tint: '#e0c0b0' },
    phrases: [
      [3, [[0, 't', 'A']]],
      [3, [[0, 's', 'A'], [1.5, 's', 'N'], [3, 's', 'A']]],
      [2, [[0, 'w', '-'], [2.5, 't', 'A']]],
      [2, [[0, 'h', 'A'], [2, 's', 'N']]],
      [2, [[0, 's', 'A'], [1, 's', 'A'], [2, 's', 'N']]],
    ],
    rest: 3,
  },
  {
    id: 'knocker', name: '문을 두드리는 것', night: 5, bpm: 102, hp: 64, lead: 2, look: { horns: 'antler', eyes: 6, tint: '#e8b090' },
    phrases: [
      [3, [[0, 's', 'L'], [1, 's', 'L'], [2, 's', 'L']]],
      [3, [[0, 's', 'X'], [1, 's', 'X'], [2, 's', 'X']]],
      [3, [[0, 't', 'A'], [2, 's', 'N']]],
      [2, [[0, 'w', '-'], [2.5, 'h', 'A'], [4, 's', 'N']]],
      [3, [[0, 's', 'A'], [1, 's', 'N'], [2, 's', 'A'], [3, 'h', 'N']]],
    ],
    rest: 3,
  },
  {
    // 혈족이 남지 않은 월식에 오는 마지막 짐승
    id: 'eye', name: '밤의 눈', night: 6, bpm: 104, hp: 72, lead: 2, look: { horns: 'crown', eyes: 1, tint: '#f0e0c0', big: true },
    phrases: [
      [3, [[0, 's', 'L'], [1, 's', 'L'], [2, 's', 'L'], [3.5, 'h', 'A']]],
      [3, [[0, 't', 'A'], [2, 't', 'N']]],
      [2, [[0, 'w', '-'], [2.5, 's', 'A'], [3.5, 's', 'N'], [4.5, 'h', 'A']]],
      [3, [[0, 's', 'A'], [1, 's', 'N'], [2, 's', 'A'], [3, 's', 'N']]],
    ],
    rest: 3,
  },
];

// 월식에 본색을 드러낸 기사. 초상화가 그대로 적이 된다.
export function bossBeast(knight, feeds, index) {
  return {
    id: 'boss-' + knight.id, name: '혈족 ' + knight.name, night: 6, boss: knight.id,
    bpm: 106 + index * 4, hp: 48 + feeds * 3, lead: 2, look: { tint: knight.color },
    phrases: [
      [3, [[0, 's', 'A'], [1, 's', 'N'], [2, 's', 'A']]],
      [3, [[0, 't', 'A'], [2, 'h', 'N']]],
      [2, [[0, 'w', '-'], [2.5, 's', 'A'], [3.5, 's', 'A']]],
      [3, [[0, 'h', 'A'], [1.5, 's', 'N'], [2.5, 's', 'N']]],
      [2, [[0, 's', 'L'], [1, 's', 'L'], [2, 's', 'L']]],
    ],
    rest: 3,
  };
}

export const beastForNight = (night) => BEASTS.find((b) => b.night === night) || BEASTS[BEASTS.length - 1];

// ───────────────────────── 글
export const ROMAN = ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII'];
export const HOURS = {
  vespers: { name: '저녁기도', sub: '출정' },
  battle: { name: '끝기도', sub: '성문 앞' },
  bell: { name: '귀환', sub: '종' },
  matins: { name: '한밤기도', sub: '밤사이' },
  lauds: { name: '새벽기도', sub: '심판' },
};

// 받침에 맞춰 조사를 고른다. josa('발터', '이/가') → '발터가'
export function josa(word, pair) {
  const [a, b] = pair.split('/');
  const c = word.charCodeAt(word.length - 1);
  if (c < 0xac00 || c > 0xd7a3) return word + a;
  const jong = (c - 0xac00) % 28;
  if (pair === '으로/로') return word + (jong === 0 || jong === 8 ? b : a);
  return word + (jong ? a : b);
}

export const INTRO = [
  '성문이 닫힌 지 사흘.\n해는 뜨지 않았다.',
  '성당에 남은 기사는 열하나.\n그리고 종지기 아이 하나.',
  '아이가 말했다.\n"단장님. 종이 울어요.\n이 안에, 사람이 아닌 분이 둘 있어요."',
  '여섯 번째 밤에는 달이 가려진다.\n그때까지 찾아내지 못하면,\n그들이 먼저 우리를 찾는다.',
];

export const RULES_TEXT = [
  ['종', '출정에서 돌아오면 종이 운다. 분대 안의 혈족 수만큼.'],
  ['피', '혈족은 밤마다 한 명의 피를 마신다. 출정 중이면 분대의 사람을, 남았다면 바로 곁자리에 함께 남은 사람을. 피를 잃은 사람은 다음 밤에 쉬어야 하고, 두 번 잃으면 죽는다.'],
  ['조각', '남는 기사 한 명에게 종 조각을 맡긴다. 사람은 곁자리 두 사람 중 혈족의 수를 정확히 말한다. 혈족은 반드시 틀린 수를 말한다.'],
  ['심판', '새벽마다 한 명을 심판할 수 있다. 심판받은 자의 정체는 드러난다. 사람을 심판하면 남은 기사들의 손이 떨린다.'],
  ['머뭇거림', '밤의 짐승은 혈족 앞에서 머뭇거린다. 혈족이 낀 분대의 싸움은 쉽다. 싸움이 쉬웠다면 의심하라.'],
  ['월식', '여섯 번째 밤, 살아남은 혈족은 본색을 드러낸다. 당신이 등을 맡긴 그 기사일 수도 있다.'],
];

export const BATTLE_RULES = [
  ['받기', '노려진 기사의 고리가 닫히는 순간, 그 기사를 누른다.'],
  ['합', '받아내면 짐승에게 틈이 열린다. 받은 기사는 반동으로 못 친다. 다른 기사를 눌러 벤다.'],
  ['완벽한 합', '받는 것과 거의 동시에 벤다. 엄지 둘로 "타-닥". 받아낼 거라 믿고 먼저 휘둘러야 한다.'],
  ['시선', '짐승은 마지막으로 자기를 벤 기사를 노린다. 누가 벨지 고르는 것이 곧 누가 받을지 고르는 것.'],
  ['포효', '보랏빛 포효가 차오르는 동안에는 아무도 누르지 않는다. 숨을 죽이면 틈이 열린다.'],
  ['쌍격', '두 기사를 동시에 노리면 둘 다 받아야 한다. 남은 한 명이 크게 벤다.'],
  ['되받아치기', '벨 사람이 따로 없으면(홀로 남았거나, 둘이서 쌍격을 함께 받았을 때) 받은 기사가 직접 되받아친다. 합보다 약하다.'],
];

export const ENDINGS = {
  dawn: {
    title: '새벽', sub: 'LAUDS',
    text: '종은 울리지 않았다.\n처음으로, 한 번도.\n\n해가 떴다. 장미창이 색을 되찾았다.\n당신은 한 사람도 잘못 보내지 않았다.',
  },
  'dawn-stained': {
    title: '핏빛 새벽', sub: 'LAUDS',
    text: '해가 떴다.\n혈족은 모두 재가 되었다.\n\n깨진 유리 사이로 빛이 든다.\n그 조각 몇은, 사람의 것이었다.',
  },
  eclipse: {
    title: '월식을 베다', sub: 'ECLIPSE',
    text: '가려진 달 아래에서,\n당신은 등을 맡겼던 얼굴을 베었다.\n\n해가 떴다. 종은 조용하다.\n심판대는 끝내 비어 있었다.',
  },
  'eclipse-stained': {
    title: '월식을 베다', sub: 'ECLIPSE',
    text: '가려진 달 아래에서,\n당신은 등을 맡겼던 얼굴을 베었다.\n\n해가 떴다.\n잘못 깨뜨린 유리는 돌아오지 않는다.',
  },
  fall: {
    title: '함락', sub: 'TENEBRAE',
    text: '성문이 열렸다.\n마지막 촛불이 꺼지고,\n종은 스스로 울기 시작했다.\n\n아무도 세지 않았다.',
  },
};

// 불침번의 보고. [곁자리 소개, 조각이 떨리지 않았을 때, n번 떨렸을 때]
const REPORT_TONE = {
  isolde: ['제 곁은 {L}.', '조각은 얌전했어요. 지루할 만큼.', '조각이 {n}번 떨었어요. 후후.'],
  leonora: ['곁자리는 {L}.', '조각은 한 번도 떨리지 않았어요.', '조각이 {n}번 떨렸답니다.'],
  cassian: ['곁은 {L}.', '밤새 봤는데, 조각은 안 떨렸습니다.', '조각은 {n}번 떨렸습니다. 졸지 않았어요, 어차피.'],
  vivienne: ['곁자리는 {L}.', '조각은 떨리지 않았어요. 확실해요.', '{n}번. 틀림없이 {n}번 떨렸어요.'],
  charlotte: ['내 옆은 {L}!', '조각? 한 번도 안 떨렸어. 심심했어.', '{n}번 떨렸어! 진짜야!'],
  brunhild: ['곁자리는 {L}.', '조각은 떨리지 않았다. 이상.', '조각은 {n}번 떨렸다. 이상.'],
  freya: ['옆은 {L}.', '안 떨렸어. 믿든 말든.', '{n}번 떨렸어. 믿든 말든.'],
  seraphina: ['제 곁은 {L}.', '조각은 고요했습니다.', '조각이 {n}번 울었습니다. 기도하겠습니다.'],
  walter: ['……곁은 {L}.', '……떨리지 않았습니다.', '……{n}번.'],
  julian: ['제 곁은 {L}.', '조각은 조용했습니다. 다행이죠.', '{n}번 떨렸습니다. 유감이지만요.'],
  cain: ['옆자리는 {L}.', '조각은 잠잠했어.', '{n}번 떨렸어. 냄새도 났고.'],
};
const NUM = ['', '한', '두', '세'];
export function reportLine(keeper, neighborIds, n) {
  const [head, zero, some] = REPORT_TONE[keeper];
  const names = neighborIds.map((id) => KNIGHT[id].name).join(', ');
  return head.replace('{L}', names) + ' ' + (n === 0 ? zero : some.replaceAll('{n}번', NUM[n] + ' 번').replaceAll('{n}', NUM[n]));
}
export const countWord = (n) => NUM[n] || String(n);
