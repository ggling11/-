/* 밤바늘 — 내용물: 아이 여섯, 적, 왼손, 여섯 시간의 밤, 톱니(보상). */
(function (root) {
  'use strict';
  const NH = (root.NH = root.NH || {});
  const E = NH.E;
  const { mod, dist, delta } = E;
  const C = (NH.C = {});

  const foeAt = (s, sl) => { const o = E.unitAt(s, sl); return o && o.side === 'enemy' ? o : null; };
  const adjFoes = (s, u) => [mod(u.pos + 1), mod(u.pos - 1)].filter((sl) => foeAt(s, sl));
  const one = (s, u, t) => [t];

  /* ================= 아이들 ================= */
  C.heroes = {
    noeul: {
      key: 'noeul', rank: 'A', name: '노을', title: '시침의 대검', hp: 7, hue: 'crimson',
      blurb: '가장 무거운 바늘. 벤 것을 밀어내 자리와 차례를 함께 빼앗는다.',
      strike: {
        name: '내려베기', short: '옆 칸 3 피해, 한 칸 밀어냄',
        desc: '옆 칸의 적을 3 피해로 벤다. 맞은 적은 한 칸 밀려나고, 막혀 있으면 서로 부딪혀 1 피해를 더 입는다.',
        targets: adjFoes, area: one,
        run(s, u, t, c) {
          const o = E.unitAt(s, t); if (!o) return;
          const dir = delta(u.pos, t) > 0 ? 1 : -1;
          E.damage(s, o, c.dmg(3), u);
          if (o.alive) E.shove(s, o, dir, u);
        },
      },
      skill: {
        name: '노을 가르기', at: [6], short: '시계 방향 세 칸에 2 피해',
        desc: '시계 방향으로 이어진 세 칸을 한꺼번에 벤다. 각 2 피해. 그 안에 선 아군도 맞는다.',
        targets: (s, u) => { const a = [1, 2, 3].map((o) => mod(u.pos + o)); return a.some((sl) => foeAt(s, sl)) ? a : []; },
        area: (s, u) => [1, 2, 3].map((o) => mod(u.pos + o)),
        run(s, u, t, c) { [1, 2, 3].forEach((o) => { const x = E.unitAt(s, u.pos + o); if (x) E.damage(s, x, c.dmg(2), u); }); },
      },
    },

    choseung: {
      key: 'choseung', rank: 'A', name: '초승', title: '두 자루의 달', hp: 6, hue: 'gold',
      blurb: '양쪽을 한 번에 벤다. 자리를 바꿔 남의 차례를 훔친다.',
      strike: {
        name: '엇베기', short: '양옆 같은 거리 두 칸에 2 피해',
        desc: '자기 양쪽으로 같은 거리(한 칸 또는 두 칸)에 있는 두 칸을 동시에 벤다. 각 2 피해. 아군도 맞는다.',
        targets(s, u) {
          const out = [];
          [1, 2].forEach((d) => { const a = mod(u.pos + d), b = mod(u.pos - d); if (foeAt(s, a) || foeAt(s, b)) { out.push(a); if (b !== a) out.push(b); } });
          return out;
        },
        area: (s, u, t) => { const d = dist(u.pos, t); return [mod(u.pos + d), mod(u.pos - d)]; },
        run(s, u, t, c) { const d = dist(u.pos, t); [mod(u.pos + d), mod(u.pos - d)].forEach((sl) => { const x = E.unitAt(s, sl); if (x) E.damage(s, x, c.dmg(2), u); }); },
      },
      skill: {
        name: '달돌이', at: [8], short: '세 칸 안의 누구와든 자리 바꿈',
        desc: '세 칸 안에 있는 아무와 자리를 바꾼다. 적이면 1 피해. 바늘 앞의 적을 바늘 뒤로 보내면 그 적은 이번 바퀴 차례를 잃는다.',
        targets: (s, u) => s.units.filter((o) => o.alive && o !== u && dist(o.pos, u.pos) <= 3).map((o) => o.pos),
        area: one,
        run(s, u, t, c) { const o = E.unitAt(s, t); if (!o) return; E.swap(s, u, o); if (o.side === 'enemy') E.damage(s, o, c.dmg(1), u); },
      },
    },

    chalna: {
      key: 'chalna', rank: 'A', name: '찰나', title: '초침의 세검', hp: 5, hue: 'plum',
      blurb: '쓰러뜨리면 그 자리로 파고든다. 시계 방향으로 이으면 멈추지 않는다.',
      strike: {
        name: '찌르기', short: '옆 칸 2 피해, 쓰러뜨리면 파고듦',
        desc: '옆 칸의 적을 2 피해로 찌른다. 쓰러뜨리면 그 칸으로 파고든다. 시계 방향이었다면 바늘이 곧 다시 닿아 한 번 더 움직인다.',
        targets: adjFoes, area: one,
        run(s, u, t, c) { const o = E.unitAt(s, t); if (!o) return; E.damage(s, o, c.dmg(2), u); if (!o.alive && u.alive) E.move(s, u, t, 'lunge'); },
      },
      skill: {
        name: '앞지르기', at: [3, 9], short: '앞의 무리를 뛰어넘으며 각 2 피해',
        desc: '시계 방향으로 붙어 선 무리를 뛰어넘어 첫 빈칸에 선다. 뛰어넘은 적마다 2 피해. 아군은 다치지 않는다.',
        land(s, u) { let k = 1; while (k <= 5 && E.unitAt(s, u.pos + k)) k++; return k >= 2 && k <= 5 && !E.unitAt(s, u.pos + k) ? k : 0; },
        targets(s, u) { const k = this.land(s, u); return k ? [mod(u.pos + k)] : []; },
        area(s, u) { const k = this.land(s, u); const a = []; for (let i = 1; i <= k; i++) a.push(mod(u.pos + i)); return a; },
        run(s, u, t, c) {
          const k = this.land(s, u); const from = u.pos;
          for (let i = 1; i < k; i++) { const x = E.unitAt(s, from + i); if (x && x.side === 'enemy') E.damage(s, x, c.dmg(2), u); }
          E.move(s, u, from + k, 'leap');
        },
      },
    },

    jaturi: {
      key: 'jaturi', rank: 'A', name: '자투리', title: '꼬마와 큰 칼', hp: 5, hue: 'gold',
      blurb: '칼을 하늘로 던져 둔다. 바늘이 그 칸에 닿는 순간 떨어진다.',
      strike: {
        name: '콩', short: '옆 칸 2 피해',
        desc: '옆 칸의 적을 2 피해로 친다.',
        targets: adjFoes, area: one,
        run(s, u, t, c) { const o = E.unitAt(s, t); if (o) E.damage(s, o, c.dmg(2), u); },
      },
      skill: {
        name: '쾅', at: [11], short: '고른 칸에 예약, 바늘이 닿으면 5 피해',
        desc: '아무 칸이나 하나 고른다. 큰바늘이 그 칸에 닿는 순간 칼이 떨어져 5 피해, 양옆 칸에 1 피해. 그 칸의 적은 움직이기 전에 맞는다. 아군도 맞는다.',
        targets: (s, u) => { const a = []; for (let i = 1; i < 12; i++) a.push(mod(u.pos + i)); return a; },
        area: (s, u, t) => [mod(t - 1), t, mod(t + 1)],
        run(s, u, t, c) { E.addMark(s, { slot: t, kind: 'kwang', dmg: 5 * c.mult, splash: 1 * c.mult, by: u.id, hour: c.hour }); },
      },
    },

    saebyeok: {
      key: 'saebyeok', rank: 'S', name: '새벽', title: '회중시계', hp: 5, hue: 'blue',
      blurb: '큰바늘을 되돌린다. 방금 움직인 아이들이 한 번 더 움직인다.',
      strike: {
        name: '시곗줄', short: '두 칸 안의 적 2 피해',
        desc: '두 칸 안에 있는 적 하나를 2 피해로 후려친다. 사이에 누가 서 있어도 닿는다.',
        targets: (s, u) => E.enemies(s).filter((o) => dist(o.pos, u.pos) <= 2).map((o) => o.pos),
        area: one,
        run(s, u, t, c) { const o = E.unitAt(s, t); if (o) E.damage(s, o, c.dmg(2), u); },
      },
      skill: {
        name: '되감기', at: [4], short: '큰바늘을 세 칸 되돌림',
        desc: '큰바늘을 세 칸 되돌린다. 바늘이 다시 지나오며 뒤쪽 두 칸의 유닛과 새벽 자신이 한 번 더 움직인다. 그 자리에 적이 있으면 적도 한 번 더 움직인다.',
        targets: (s, u) => [u.pos],
        area: (s, u) => [mod(u.pos - 2), mod(u.pos - 1), u.pos],
        run(s, u) { E.rewind(s, 3, 'skill'); },
      },
    },

    dalmuri: {
      key: 'dalmuri', rank: 'S', name: '달무리', title: '바늘 화살', hp: 5, hue: 'plum',
      blurb: '문자판을 가로질러 쏜다. 맞힌 적의 다음 차례를 멈춘다.',
      strike: {
        name: '쏘기', short: '세 칸 넘게 떨어진 적 2 피해, 정반대면 3',
        desc: '세 칸 이상 떨어진 적 하나를 쏜다. 2 피해. 문자판 정반대에 선 적이면 3 피해.',
        targets: (s, u) => E.enemies(s).filter((o) => dist(o.pos, u.pos) >= 3).map((o) => o.pos),
        area: one,
        run(s, u, t, c) { const o = E.unitAt(s, t); if (o) E.damage(s, o, c.dmg(dist(u.pos, t) === 6 ? 3 : 2), u, 'shot'); },
      },
      skill: {
        name: '멈춤 살', at: [12], short: '아무 적 1 피해, 다음 차례를 멈춤',
        desc: '어디에 있든 적 하나를 맞혀 1 피해를 주고 멈춘다. 멈춘 적은 다음 차례를 건너뛴다.',
        targets: (s) => E.enemies(s).map((o) => o.pos),
        area: one,
        run(s, u, t, c) { const o = E.unitAt(s, t); if (!o) return; E.damage(s, o, c.dmg(1), u, 'shot'); if (o.alive) E.stun(s, o, 1); },
      },
    },
  };
  C.heroOrder = ['noeul', 'choseung', 'chalna', 'jaturi', 'saebyeok', 'dalmuri'];

  /* ================= 적 ================= */
  // 가장 가까운 아이. 거리가 같으면 시계 방향 쪽(앞)에 있는 아이.
  function nearestHero(s, u) {
    let best = null, bd = 99;
    E.heroes(s).forEach((h) => { const d = dist(h.pos, u.pos); const cw = delta(u.pos, h.pos) > 0; const key = d * 2 + (cw ? 0 : 1); if (key < bd) { bd = key; best = h; } });
    return best;
  }

  C.enemies = {
    rust: {
      name: '녹벌레', dmg: 1, hp: 2, tier: 1,
      lore: '멈춘 시간에 슨 녹. 가까운 아이에게 기어가 문다.',
      plan(s, u) {
        const h = nearestHero(s, u); if (!h) return null;
        const dir = delta(u.pos, h.pos) > 0 ? 1 : -1;
        if (dist(u.pos, h.pos) === 1) return { k: 'hit', name: '깨물기', offs: [dir], dmg: 1, text: '옆 칸을 1 피해로 문다.' };
        return { k: 'move', name: '기어가기', dir, text: (dir > 0 ? '시계' : '반시계') + ' 방향으로 한 칸 기어간다.' };
      },
    },
    cog: {
      name: '톱니', dmg: 2, hp: 4, tier: 2,
      lore: '바늘을 타고 구른다. 빈칸이 이어지는 한 멈추지 않고, 부딪힌 아이를 간다.',
      plan(s, u) {
        const o = E.unitAt(s, u.pos + 1);
        if (o && o.side === 'hero') return { k: 'hit', name: '들이받기', offs: [1], dmg: 2, text: '앞 칸을 2 피해로 들이받는다.' };
        if (o) return { k: 'idle', name: '덜컹', text: '앞이 막혀 헛돈다.' };
        return { k: 'move', name: '구르기', dir: 1, text: '시계 방향으로 한 칸 구른다. 바늘이 곧 다시 닿아 또 구른다.' };
      },
    },
    pend: {
      name: '추', dmg: 2, hp: 3, tier: 2,
      lore: '제자리에서 흔들린다. 한 번은 세 칸 앞을, 한 번은 세 칸 뒤를 친다. 그 자리에 누가 있든.',
      plan(s, u) {
        const off = u.phase % 2 === 0 ? 3 : -3;
        return { k: 'hit', name: off > 0 ? '똑' : '딱', offs: [off], dmg: 2, text: (off > 0 ? '시계' : '반시계') + ' 방향 세 칸째를 2 피해로 친다.' };
      },
    },
    cuckoo: {
      name: '뻐꾸기', dmg: 2, hp: 2, tier: 2,
      lore: '아이가 선 자리를 노려 둔다. 차례가 오면 그 칸에 누가 있든 쫀다.',
      plan(s, u) {
        const hs = E.heroes(s); if (!hs.length) return null;
        const h = E.pick(s, hs);
        return { k: 'shot', name: '뻐꾹', slot: h.pos, dmg: 2, fx: 'shot', text: '노려 둔 칸을 2 피해로 쫀다.' };
      },
    },
    bell: {
      name: '종', dmg: 2, hp: 7, tier: 3,
      lore: '한 번 숨을 고르고, 한 번 운다. 울면 두 칸 안의 모두가 다친다.',
      plan(s, u) {
        if (u.phase % 2 === 0) return { k: 'idle', name: '숨 고르기', text: '다음 차례에 운다.' };
        return { k: 'hit', name: '댕', offs: [-2, -1, 1, 2], dmg: 2, fx: 'ring', text: '두 칸 안의 모두에게 2 피해.' };
      },
    },

    /* ---- 왼손 ----
       검지와 소지는 양쪽 길목을 지키고, 중지는 아이 하나를 노리고, 약지는 끌어당기고, 엄지는 한 번 들고 한 번 누른다.
       전부 미리 보이고, 전부 피할 길이 있다. */
    index: {
      name: '검지', dmg: 2, hp: 6, tier: 4, kin: 'hand', finger: 1,
      lore: '반시계 쪽 길목을 할퀸다.',
      plan: () => ({ k: 'hit', name: '할퀴기', offs: [-1, -2], dmg: 2, text: '반시계 방향 두 칸을 2 피해로 할퀸다.' }),
    },
    middle: {
      name: '중지', dmg: 2, hp: 7, tier: 4, kin: 'hand', finger: 2,
      lore: '아이가 선 자리를 가리켜 둔다. 차례가 오면 그 칸을 찌른다.',
      plan(s, u) {
        const hs = E.heroes(s); if (!hs.length) return null;
        const h = E.pick(s, hs);
        return { k: 'shot', name: '가리키기', slot: h.pos, dmg: 2, fx: 'shot', text: '가리켜 둔 칸을 2 피해로 찌른다.' };
      },
    },
    ringf: {
      name: '약지', dmg: 1, hp: 6, tier: 4, kin: 'hand', finger: 3,
      lore: '가장 가까운 아이를 감아 끌어당긴다.',
      plan(s, u) {
        const h = nearestHero(s, u); if (!h) return null;
        return { k: 'pull', name: '감아쥐기', target: h.id, n: 2, dmg: 1, text: '가장 가까운 아이를 두 칸 끌어당기고 1 피해.' };
      },
    },
    pinky: {
      name: '소지', dmg: 1, hp: 5, tier: 4, kin: 'hand', finger: 4,
      lore: '시계 쪽 길목을 할퀸다. 다섯 가운데 가장 여리다.',
      plan: () => ({ k: 'hit', name: '할퀴기', offs: [1, 2], dmg: 1, text: '시계 방향 두 칸을 1 피해로 할퀸다.' }),
    },
    thumb: {
      name: '엄지', dmg: 3, hp: 10, tier: 4, kin: 'hand', finger: 0,
      lore: '한 번 들고, 한 번 누른다. 누르면 두 칸 안의 모두가 다친다.',
      plan(s, u) {
        if (u.phase % 2 === 0) return { k: 'idle', name: '치켜들기', text: '다음 차례에 짓누른다.' };
        return { k: 'hit', name: '짓누르기', offs: [-2, -1, 1, 2], dmg: 3, fx: 'ring', text: '두 칸 안의 모두에게 3 피해.' };
      },
    },
  };

  // 왼손은 손가락이 셋 이하로 남으면 큰바늘을 붙잡기 시작한다.
  C.bossSetup = function () {};
  C.bossRotation = function (s) {
    const fingers = E.enemies(s).filter((u) => u.kin === 'hand');
    if (fingers.length > 3 || !fingers.length) return;
    const hs = E.heroes(s); if (!hs.length) return;
    // 아이가 선 칸 가운데 하나를 붙잡는다: 그 아이가 움직인 뒤 바늘이 세 칸 튕겨 돌아간다.
    const h = E.pick(s, hs);
    s.snag = h.pos;
    E.log(s, { t: 'snag', slot: s.snag });
  };

  /* ================= 여섯 시간의 밤 ================= */
  C.night = [
    { id: 'gate', hour: 1, kind: 'battle', name: '녹슨 문턱', line: '멈춘 지 오래된 것들은 녹부터 슨다.',
      hourStart: 5, graspIn: 5, heroes: [1, 5, 9],
      enemies: [{ k: 'rust', pos: 3 }, { k: 'rust', pos: 6 }, { k: 'rust', pos: 7 }, { k: 'rust', pos: 11 }] },
    { id: 'alley', hour: 2, kind: 'battle', name: '톱니 골목', line: '구르는 것은 바늘을 타고 온다. 길을 막으면 멈춘다.',
      hourStart: 3, graspIn: 5, heroes: [2, 6, 10],
      enemies: [{ k: 'cog', pos: 11 }, { k: 'rust', pos: 4 }, { k: 'rust', pos: 8 }, { k: 'cuckoo', pos: 0 }] },
    { id: 'swing', hour: 3, kind: 'battle', name: '추의 방', line: '추는 누구 편도 아니다. 세 칸 앞, 세 칸 뒤.',
      hourStart: 8, graspIn: 5, heroes: [3, 6, 10],
      quirks: [{ rot: 2, k: 'slip', dir: 1 }],
      enemies: [{ k: 'pend', pos: 0 }, { k: 'pend', pos: 7 }, { k: 'rust', pos: 1 }, { k: 'rust', pos: 5 }, { k: 'cog', pos: 8 }] },
    { id: 'tea', hour: 4, kind: 'rest', name: '찻자리', line: '식지 않는 차가 한 주전자. 시간이 멈춘 덕이다.' },
    { id: 'belfry', hour: 5, kind: 'battle', elite: true, name: '종지기', line: '종은 숨을 고른 다음에 운다. 그 사이가 전부다.',
      hourStart: 1, graspIn: 6, heroes: [1, 5, 8],
      quirks: [{ rot: 3, k: 'slip', dir: 1 }],
      enemies: [{ k: 'bell', pos: 3 }, { k: 'cuckoo', pos: 10 }, { k: 'cuckoo', pos: 6 }, { k: 'cog', pos: 11 }, { k: 'rust', pos: 2 }, { k: 'pend', pos: 9 }] },
    { id: 'lefthand', hour: 6, kind: 'battle', boss: true, name: '왼손', line: '시계를 쥔 손가락은 다섯. 하나씩 편다.',
      hourStart: 3, graspIn: 6, heroes: [4, 6, 9],
      enemies: [{ k: 'index', pos: 11 }, { k: 'middle', pos: 0 }, { k: 'ringf', pos: 1 }, { k: 'pinky', pos: 2 }, { k: 'thumb', pos: 7 }] },
  ];

  /* ================= 해킹 (S급) =================
     태엽을 써서 건다. 차례는 쓰지 않는다. 올린 순서대로 한 똑딱에 하나씩 켜진다. 한 적에게 넷까지. */
  C.hacks = {
    rust: { name: '녹 옮기기', cost: 20, left: 2, short: '바늘이 닿을 때마다 1 피해, 두 번', text: '그 적은 큰바늘이 닿을 때마다 움직이기 전에 1 피해를 입는다. 두 번.' },
    glitch: { name: '결 흐트리기', cost: 25, span: 12, short: '한 바퀴 동안 받는 피해 +1', text: '켜진 뒤 한 바퀴 동안 그 적이 받는 피해가 1씩 는다.' },
    turn: { name: '오작동', cost: 50, left: 1, short: '다음 수를 가장 가까운 제 편에게', text: '그 적의 다음 수가 아이들이 아니라 가장 가까운 다른 적에게 간다. 한 몸인 손가락끼리도 가리지 않는다.' },
  };
  C.hackOrder = ['rust', 'glitch', 'turn'];

  /* ================= 시계의 변덕 ================= */
  // 전투 안에서 정해진 바퀴에 벌어지는 일. 처음부터 보이고, 앞날 미리 보기에도 들어간다.
  C.quirks = {
    slip: { name: '문자판 밀림', text: (q) => q.rot + '바퀴째가 시작될 때 문자판이 한 칸 밀린다. 선 것들이 모두 시계 방향으로 한 칸씩 실려 간다. XI에 섰던 이는 XII에서 곧바로 한 번 더 움직인다.' },
  };

  /* ================= 길에서 만나는 이들 ================= */
  // 선택지에는 치를 값과 얻을 것을 그대로 적는다. 숨기는 결과는 없다.
  const sturdiest = (run) => run.party.slice().sort((a, b) => b.hp - a.hp)[0];
  const freeRelic = (run) => { const pool = shuffled(run, Object.keys(C.relics).filter((k) => run.relics.indexOf(k) < 0)); if (!pool.length) return null; run.relics.push(pool[0]); return pool[0]; };
  C.quests = {
    fast: { name: (q) => q.n + '바퀴 안에 끝내기', done: '할멈이 톱니 하나를 굴려 보냈다', failed: '내기에 졌다. 다음 싸움의 손아귀가 한 바퀴 빨리 닫힌다.' },
    hourkill: { name: () => '정각에 하나 쓰러뜨리기', done: '뻐꾸기가 집을 찾았다. 모두 체력 2 회복.', failed: '뻐꾸기는 아직 길을 못 찾았다.' },
  };
  C.npcs = {
    tinker: {
      name: '태엽 할멈', icon: 'key',
      lines: ['저 골목? 세 바퀴면 돼.', '나 젊을 땐 두 바퀴였다.'],
      choices: [
        { label: '건다', text: '세 바퀴 안에 끝내면 톱니 하나. 못 끝내면 다음 싸움의 손아귀가 한 바퀴 빨리 닫힌다.', quest: { k: 'fast', n: 3 }, reply: '바늘은 말보다 빨라야지.' },
        { label: '안 건다', text: '그냥 지나간다.', reply: '겁은 많아 가지고.' },
      ],
    },
    chick: {
      name: '길 잃은 뻐꾸기', icon: 'chick',
      lines: ['지금 몇 시야?', '종이 쳐야 집을 찾아. 정각에 하나만 쳐 줘.'],
      choices: [
        { label: '쳐 준다', text: '정각에 둔 수로 적을 하나 쓰러뜨리면 모두 체력 2 회복. 못 해도 잃는 것은 없다.', quest: { k: 'hourkill' }, reply: '뻐꾹.' },
        { label: '바쁘다', text: '그냥 지나간다.', reply: '…뻐꾹.' },
      ],
    },
    sandman: {
      name: '모래시계 장수', icon: 'glass',
      lines: ['시간 사려.', '값은 피로 받는다. 깎아 달란 말은 마.'],
      choices: [
        { label: '두 바퀴 산다', text: '체력이 가장 많은 아이가 체력 2를 낸다. 이번 싸움의 손아귀가 두 바퀴 늦게 닫힌다.', ok: (run) => sturdiest(run).hp > 2,
          apply(run) { const p = sturdiest(run); p.hp -= 2; run.graspDelta = (run.graspDelta || 0) + 2; return C.heroes[p.key].name + '의 체력 -2. 손아귀가 두 바퀴 늦춰졌다.'; }, reply: '모래는 거짓말을 안 해.' },
        { label: '한 살 판다', text: '체력이 가장 많은 아이의 최대 체력 -2. 톱니 하나를 받는다.', ok: (run) => sturdiest(run).max > 3,
          apply(run) { const p = sturdiest(run); p.max -= 2; p.hp = Math.min(p.hp, p.max); const k = freeRelic(run); return C.heroes[p.key].name + '의 최대 체력 -2.' + (k ? ' 톱니: ' + C.relics[k].name + '.' : ''); }, reply: '젊음이 제일 비싸게 팔려.' },
        { label: '됐다', text: '그냥 지나간다.', reply: '다음엔 값이 올라.' },
      ],
    },
  };
  // 어느 시간으로 가는 길에 누가 서 있는가
  C.roads = { alley: 'tinker', swing: 'chick', belfry: 'sandman' };

  /* ================= 톱니 (보상) ================= */
  C.relics = {
    lume: { name: '야광 눈금', text: '정각의 피해가 2배에서 3배가 된다.' },
    feather: { name: '뻐꾸기 깃', text: '전투마다 아이들이 각자 처음 받는 피해를 흘린다.' },
    heavyweight: { name: '무거운 추', text: '부딪힘 피해가 1에서 2가 된다.' },
    longnight: { name: '긴 밤', text: '손아귀가 한 바퀴 늦게 닫힌다.' },
    crackedglass: { name: '금 간 유리', text: '적은 정각에 서도 강해지지 않는다.' },
    sidehand: { name: '곁바늘', text: '시계 방향으로 걸은 다음의 베기는 피해 +1.' },
    backshoes: { name: '거꾸로 신', text: '전투마다 아이 하나당 한 번, 거슬러 걸어도 바늘이 다시 닿는다.' },
    secondoil: { name: '초침 기름', text: '적을 쓰러뜨린 아이의 기술은 제 시각을 기다리지 않고 바로 돌아온다.' },
    crackedbell: { name: '깨진 종', text: '손아귀가 닫힌 뒤의 피해를 적도 함께 입는다.' },
    snack: { name: '새참', text: '전투가 끝날 때마다 모두 1 회복한다.' },
  };
  C.upgrades = {
    edge: { name: '날 갈기', text: (h) => h + '의 베기 피해 +1.', apply(p) { p.atk = (p.atk || 0) + 1; } },
    spring: { name: '태엽 감기', text: (h) => h + '의 최대 체력 +2, 그만큼 회복.', apply(p) { p.max += 2; p.hp = Math.min(p.max, p.hp + 2); } },
    oil: { name: '기름칠', text: (h) => h + '의 기술이 제 시각의 맞은편에서도 돌아온다.', apply(p) { p.cdr = (p.cdr || 0) + 1; }, ok: (p) => (p.cdr || 0) < 1 },
  };

  /* ================= 밤(런) ================= */
  const Run = (NH.Run = {});
  Run.start = function (keys, seed) {
    return {
      seed: seed | 0 || 1, rng: (seed | 0 || 1) ^ 0x9e3779b9,
      party: keys.map((k) => ({ key: k, hp: C.heroes[k].hp, max: C.heroes[k].hp, atk: 0, cdr: 0 })),
      relics: [], node: 0, done: false, lost: false,
      stats: { rot: 0, dealt: 0, taken: 0, kills: 0, hourActs: 0, bestChain: 0, battles: 0 },
    };
  };
  Run.node = (run) => C.night[run.node];
  Run.battle = function (run) {
    const enc = C.night[run.node];
    return E.createBattle(enc, run.party, run.relics, (run.seed * 7919 + run.node * 104729) | 0, { quest: run.quest || null, graspDelta: run.graspDelta || 0, move: run.move });
  };
  // 이번 시간으로 가는 길에 아직 만나지 않은 이가 있으면 그 열쇠를 돌려준다.
  Run.road = function (run) {
    const n = C.night[run.node]; if (!n) return null;
    const k = C.roads[n.id];
    return k && !(run.roads || {})[n.id] ? k : null;
  };
  Run.answer = function (run, key, i) {
    const n = C.night[run.node], ch = C.npcs[key].choices[i];
    run.roads = run.roads || {}; run.roads[n.id] = true;
    let note = '';
    if (ch.quest) { run.quest = Object.assign({ npc: key }, ch.quest); note = '부탁: ' + C.quests[ch.quest.k].name(ch.quest); }
    if (ch.apply) note = ch.apply(run) || '';
    return { reply: ch.reply, note };
  };
  // 전투 결과를 밤에 반영한다. 쓰러진 아이는 체력 1로 다시 선다.
  Run.settle = function (run, s) {
    const st = run.stats;
    st.rot += s.rot; st.dealt += s.stats.dealt; st.taken += s.stats.taken; st.kills += s.stats.kills;
    st.hourActs += s.stats.hourActs; st.bestChain = Math.max(st.bestChain, s.stats.bestChain); st.battles++;
    run.notes = [];
    if (s.result !== 'won') { run.lost = true; run.aged = s.age >= E.AGE_MAX; return; }
    run.party.forEach((p) => {
      const u = s.units.find((x) => x.side === 'hero' && x.kind === p.key);
      p.hp = u && u.alive ? u.hp : 1;
      if (run.relics.indexOf('snack') >= 0) p.hp = Math.min(p.max, p.hp + 1);
    });
    // 길에서 맡은 부탁과 내기의 끝
    const q = run.quest; run.quest = null; run.graspDelta = 0;
    if (q && s.quest) {
      const ok = s.quest.state === 'done', def = C.quests[q.k];
      if (q.k === 'fast') { if (ok) { const k = freeRelic(run); run.notes.push(def.done + (k ? ': ' + C.relics[k].name : '') + '.'); } else { run.graspDelta = -1; run.notes.push(def.failed); } }
      else if (q.k === 'hourkill') { if (ok) run.party.forEach((p) => { p.hp = Math.min(p.max, p.hp + 2); }); run.notes.push(ok ? def.done : def.failed); }
    }
  };
  Run.next = function (run) { run.node++; if (run.node >= C.night.length) run.done = true; };
  function rnd(run) { const o = { rng: run.rng }; const v = E.rand(o); run.rng = o.rng; return v; }
  function shuffled(run, arr) { const a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd(run) * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
  // 보상 셋: 톱니 둘, 아이 하나를 고쳐 주는 것 하나.
  Run.rewards = function (run) {
    const pool = shuffled(run, Object.keys(C.relics).filter((k) => run.relics.indexOf(k) < 0));
    const out = pool.slice(0, 2).map((k) => ({ type: 'relic', key: k, name: C.relics[k].name, text: C.relics[k].text }));
    const p = shuffled(run, run.party)[0];
    const ups = shuffled(run, Object.keys(C.upgrades).filter((k) => !C.upgrades[k].ok || C.upgrades[k].ok(p)));
    const uk = ups[0];
    out.push({ type: 'upgrade', key: uk, hero: p.key, name: C.upgrades[uk].name, text: C.upgrades[uk].text(C.heroes[p.key].name) });
    return out;
  };
  Run.take = function (run, r) {
    if (r.type === 'relic') run.relics.push(r.key);
    else if (r.type === 'upgrade') C.upgrades[r.key].apply(run.party.find((p) => p.key === r.hero));
    else if (r.type === 'heal') run.party.forEach((p) => { p.hp = Math.min(p.max, p.hp + r.n); });
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = NH;
})(typeof globalThis !== 'undefined' ? globalThis : this);
