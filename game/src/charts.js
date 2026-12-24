// 장단(보스 공격표)과 공격 정의. 화면·소리와 무관한 순수 데이터.
// 시간 단위는 전부 틱(1/60초).

// block: 받을 수 있는가(붉은 자리) / false면 그늘(보라 사선, 피해야 한다)
export const ATTACKS = {
  slam:   { name: '내려찍기', block: true,  windup: 70, lock: 28 },
  sweep:  { name: '휩쓸기',   block: true,  windup: 74, lock: 26 },
  charge: { name: '돌진',     block: true,  windup: 78, lock: 30 },
  shade:  { name: '그늘',     block: false, windup: 84, lock: 42 },
  cross:  { name: '갈래 그늘', block: false, windup: 86, lock: 42 },
  rain:   { name: '그늘비',   block: false, windup: 86, lock: 42 },
  double: { name: '맞받기',   block: true,  windup: 100, lock: 44 },
  triple: { name: '연타',     block: true,  windup: 84, lock: 28, subs: [0, 32, 64] },
};

export const SHAPE = {
  slamR: 2.6, sweepR: 5.2, sweepA: 1.75, chargeW: 1.45, shadeR: 5.0,
  crossW: 1.05, rainR: 2.0, doubleR: 2.5, tripleR: 4.8,
};

const seq = (lead, gap, list) => {
  let t = lead; const out = [];
  for (const it of list) {
    const [type, opt = {}] = Array.isArray(it) ? it : [it];
    t += opt.pre || 0;                       // 앞에 두는 쉼
    out.push({ i: out.length, type, t, delay: opt.delay || 0 });
    t += gap + (opt.delay || 0) + (type === 'triple' ? 64 : 0) + (opt.post || 0);
  }
  return out.map(b => ({ ...b, t: b.t + b.delay }));
};

export const BOSSES = [
  {
    id: 'chatter', name: '떠버리 탈', sub: '첫째 마당', beat: 36, need: 6, sheets: 12,
    speed: 4.4, radius: 1.35,
    chart: seq(168, 144, ['slam', 'slam', 'sweep', 'slam', 'charge', 'sweep', 'slam', 'charge', 'slam', 'sweep', 'charge', 'slam', 'sweep', 'slam']),
  },
  {
    id: 'drunk', name: '취한 탈', sub: '둘째 마당', beat: 40, need: 9, sheets: 13,
    speed: 3.8, radius: 1.45,
    chart: seq(170, 140, ['slam', 'shade', 'sweep', ['slam', { delay: 26 }], 'charge', 'cross', 'slam', 'shade', ['sweep', { delay: 26 }], 'charge', 'rain', ['slam', { delay: 34 }], 'slam', 'cross', 'charge', 'sweep']),
  },
  {
    id: 'lion', name: '사자탈', sub: '셋째 마당', beat: 34, need: 13, sheets: 14,
    speed: 5.0, radius: 1.75,
    chart: seq(170, 140, ['slam', 'double', 'charge', 'triple', 'sweep', 'cross', 'double', 'slam', 'charge', 'shade', 'triple', 'sweep', 'double', 'rain', 'charge', 'triple']),
  },
  {
    id: 'empty', name: '빈 탈', sub: '큰마당', beat: 32, need: 16, sheets: 15, final: true,
    speed: 5.2, radius: 1.4,
    chart: seq(180, 134, ['charge', 'slam', ['slam', { delay: 30 }], 'triple', 'cross', 'sweep', 'double', 'charge', 'rain', ['sweep', { delay: 24 }], 'triple', 'slam', 'shade', 'double', 'charge', 'cross', ['slam', { delay: 34 }], 'triple']),
  },
];

export const chartEnd = b => b.chart[b.chart.length - 1].t + 64 + 110;
