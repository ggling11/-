// KNELL — 합(合) 전투 엔진. 화면·소리와 무관한 순수 로직이다.
//
// 한 명이 받고, 다른 한 명이 벤다.
//   · 짐승이 한 기사를 노리면 그 기사의 카드로 고리가 닫혀 온다. 닫히는 순간 누르면 "받기".
//   · 받아내면 짐승에게 틈이 열린다. 받은 기사는 반동으로 못 친다. 다른 기사가 베면 "합".
//   · 받기와 거의 동시에 칼이 닿으면 "완벽한 합". 칼은 누른 뒤 조금 있다가 닿으므로,
//     받아낼 거라 믿고 먼저 휘둘러야 한다.
//   · 짐승은 마지막으로 자기를 벤 기사를 노린다(시선). 받는 쪽과 베는 쪽이 저절로 교대된다.
//
// 시간은 update(dt) 로만 흐른다. 입력은 tap(i). 일어난 일은 events 배열에 쌓인다.

export const CFG = {
  perfectW: 100, // 정확한 받기 ±ms
  goodW: 200, // 받기 ±ms
  whiffLock: 240, // 너무 일찍 눌렀을 때 굳는 시간
  recovery: 230, // 벤 뒤 굳는 시간
  stun: 380, // 맞은 뒤 굳는 시간
  gapPerfect: 1350, // 정확히 받았을 때 틈의 길이
  gapGood: 800, // 버텨 받았을 때
  gapHowl: 1000, // 포효를 숨죽여 넘겼을 때
  gapTwin: 1700, // 쌍격을 둘 다 받았을 때
  perfectHap: 290, // 받기 뒤 이 안에 칼이 닿으면 완벽한 합
  simul: 80, // 받기 직전 이 안에 닿은 칼도 "동시"로 쳐 준다
  mulChip: 0.3, // 틈 밖
  mulHap: 2,
  mulSolo: 1.3, // 되받아치기: 벨 사람이 따로 없을 때 받은 기사가 직접
  mulPerfect: 3.2,
  mulTwin: 4,
  howlGrace: 300, // 포효가 보이고 나서 이만큼은 눌러도 된다
  introMs: 2200,
  // 혈족이 분대에 있으면 짐승이 머뭇거린다 (혈족 한 명당)
  easeWin: 0.18, // 판정이 넓어진다
  easeHp: 0.12, // 짐승 체력이 깎인다
  easeFlinch: 0.2, // 공격을 거두는 확률
  // 사람을 심판하면 손이 떨린다 (한 명당 판정이 좁아진다)
  tremor: 0.13,
};

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// squad: [{ id, name, hp, maxHp, power, windup, parry, trait:{id} }]
// beast: data.js 의 짐승 정의.   ease: 분대 안 혈족 수.   tremor: 심판한 사람 수.
export function createBattle({ squad, beast, ease = 0, tremor = 0, seed = 1, tutorial = false }) {
  const rand = mulberry32(seed);
  const baseBeat = 60000 / beast.bpm;
  const hpMax = Math.max(6, beast.hp * (1 - CFG.easeHp * ease));
  const winMul = (1 + CFG.easeWin * ease) * Math.max(0.55, 1 - CFG.tremor * tremor);

  const b = {
    t: 0,
    phase: 'intro', // intro → fight → won | lost
    beast,
    ease,
    tremor,
    tempo: 1,
    beat: baseBeat,
    hp: hpMax,
    hpMax,
    kn: squad.map((k, i) => ({
      ...k,
      i,
      trait: k.trait ? k.trait.id : null,
      ko: false,
      lockUntil: 0,
      stunUntil: 0,
      swing: null,
      fury: 0,
      endured: false,
      coverAt: 0,
    })),
    attacks: [], // 화면에 보이는 공격
    queue: [], // 아직 예고되지 않은 음표
    howl: null,
    gap: null,
    aggro: -1,
    nextHitAt: 0,
    lastPhrase: -1,
    lastChip: null,
    combo: 0,
    maxCombo: 0,
    perfects: 0,
    enraged: false,
    freeze: null, // 길잡이가 시간을 멈춘 상태
    tutorial: tutorial ? { step: 0, resumeAt: 0 } : null,
    stats: { hap: 0, perfect: 0, twin: 0, riposte: 0, parry: 0, perfectParry: 0, hits: 0, flinch: 0, chips: 0, hesitate: 0 },
    events: [],
    uid: 1,
  };
  const emit = (type, d = {}) => b.events.push({ type, t: b.t, ...d });
  const alive = () => b.kn.filter((k) => !k.ko);
  const noFreeHand = (g) => alive().every((k) => g.parriers.has(k.i));
  const leadMs = () => beast.lead * b.beat;

  // ── 판정 창
  function windows(k) {
    const m = winMul * (k.parry || 1);
    return {
      perfect: CFG.perfectW * m,
      early: CFG.goodW * m,
      late: CFG.goodW * m * (k.trait === 'iron' ? 1.6 : 1),
    };
  }
  b.windows = (i) => windows(b.kn[i]);

  // ── 악구
  function pickPhrase() {
    const al = alive().length;
    let pool = beast.phrases.map((p, idx) => ({ w: p[0], notes: p[1], idx }));
    if (al < 3) pool = pool.filter((p) => !p.notes.some((n) => n[1] === 't' && al < 2));
    if (b.tutorial && b.tutorial.step < 3) pool = pool.slice(0, 1);
    if (pool.length > 1) pool = pool.filter((p) => p.idx !== b.lastPhrase);
    let r = rand() * pool.reduce((s, p) => s + p.w, 0);
    for (const p of pool) {
      r -= p.w;
      if (r <= 0) return p;
    }
    return pool[pool.length - 1];
  }

  function schedulePhrase() {
    const p = pickPhrase();
    b.lastPhrase = p.idx;
    const first = Math.max(b.nextHitAt, b.t + leadMs());
    const phraseId = b.uid++;
    let last = first;
    p.notes.forEach(([beatAt, kind, target], n) => {
      const tHit = first + beatAt * b.beat;
      b.queue.push({ phraseId, n, kind, target, tHit, tShow: tHit - leadMs() });
      last = Math.max(last, tHit);
    });
    b.queue.sort((x, y) => x.tShow - y.tShow);
    b.nextHitAt = last + beast.rest * b.beat;
  }

  function resolveTarget(note) {
    const al = alive();
    if (!al.length) return -1;
    const ag = b.aggro >= 0 && !b.kn[b.aggro].ko ? b.aggro : -1;
    const others = al.filter((k) => k.i !== ag);
    switch (note.target) {
      case 'A':
        return ag >= 0 ? ag : al[Math.floor(rand() * al.length)].i;
      case 'N':
        return (others.length ? others : al)[Math.floor(rand() * (others.length ? others.length : al.length))].i;
      case 'L':
        return al[note.n % al.length].i;
      case 'X':
        return al[al.length - 1 - (note.n % al.length)].i;
      default:
        return al[Math.floor(rand() * al.length)].i;
    }
  }

  function spawn(note) {
    const al = alive();
    if (!al.length) return;
    if (note.kind === 'w') {
      b.howl = { tShow: b.t, t0: b.t + CFG.howlGrace, t1: note.tHit, flinched: false };
      emit('howl', { t1: note.tHit });
      return;
    }
    const hesitate = b.ease > 0 && b.stats.parry + b.stats.hits > 0 && rand() < CFG.easeFlinch * b.ease;
    const mk = (target, twin) => {
      const a = { id: b.uid++, kind: note.kind, target, tHit: note.tHit, tShow: b.t, twin, hesitate, state: 'pending' };
      b.attacks.push(a);
      emit('telegraph', { id: a.id, i: target, kind: a.kind, tHit: a.tHit, twin: !!twin });
      return a;
    };
    if (note.kind === 't' && al.length >= 2) {
      const first = resolveTarget(note);
      const rest = al.filter((k) => k.i !== first);
      const second = rest[Math.floor(rand() * rest.length)].i;
      const g = { id: b.uid++, members: [first, second], parried: [] };
      mk(first, g);
      mk(second, g);
    } else {
      mk(resolveTarget(note), null);
    }
  }

  // ── 틈
  function openGap(kind, parriers, len) {
    b.gap = { kind, openedAt: b.t, until: b.t + len, parriers: new Set(parriers), struck: {} };
    emit('gap', { kind, until: b.gap.until, parriers: [...parriers] });
  }

  function doParry(k, a, quality) {
    a.state = 'parried';
    b.attacks = b.attacks.filter((x) => x !== a);
    b.stats.parry++;
    if (quality === 'perfect') b.stats.perfectParry++;
    emit('parry', { i: k.i, quality, kind: a.kind, id: a.id });
    const long = quality === 'perfect' || k.trait === 'iron';
    let len = (long ? CFG.gapPerfect : CFG.gapGood) * (k.trait === 'command' ? 1.5 : 1) * (a.kind === 'h' ? 1.2 : 1);
    if (a.twin) {
      a.twin.parried.push(k.i);
      if (a.twin.parried.length === a.twin.members.length) {
        openGap('twin', a.twin.members, CFG.gapTwin);
        emit('twinParry', { members: a.twin.members.slice() });
        return;
      }
      // 한쪽만 받은 동안에는 짧은 틈. 짝이 마저 받으면 쌍격의 틈으로 바뀐다.
      len = Math.min(len, CFG.gapGood);
    }
    openGap(quality, [k.i], len);
    // 받기 직전에 닿은 칼은 "동시" — 완벽한 합으로 올려 준다
    const c = b.lastChip;
    if (c && c.i !== k.i && b.t - c.t <= CFG.simul && !a.twin) {
      b.lastChip = null;
      b.gap.struck[c.i] = 1;
      const s = b.kn[c.i];
      const dmg = strikeDamage(s, 'perfect') - c.dmg;
      scoreHap(s, 'perfect', dmg, k.i);
    }
  }

  function strikeDamage(k, kind) {
    let mul = CFG.mulChip;
    if (kind === 'hap') mul = CFG.mulHap;
    else if (kind === 'perfect') mul = k.trait === 'execute' ? 4.2 : CFG.mulPerfect;
    else if (kind === 'twin') mul = CFG.mulTwin;
    else if (kind === 'riposte') mul = CFG.mulSolo;
    else if (k.trait === 'hunt') mul = 0.9;
    const fury = k.trait === 'fang' ? 1 + Math.min(6, k.fury) * 0.14 : 1;
    return k.power * mul * fury;
  }

  function hurtBeast(dmg) {
    b.hp = Math.max(0, b.hp - dmg);
    if (!b.enraged && b.hp > 0 && b.hp <= b.hpMax * 0.45) {
      b.enraged = true;
      b.tempo = 0.9;
      b.beat = baseBeat * b.tempo;
      emit('enrage');
    }
    if (b.hp <= 0 && b.phase === 'fight') {
      b.phase = 'won';
      b.attacks = [];
      b.queue = [];
      b.howl = null;
      emit('won');
    }
  }

  function scoreHap(k, kind, dmg, parrier) {
    b.combo++;
    b.maxCombo = Math.max(b.maxCombo, b.combo);
    if (kind === 'perfect') {
      b.stats.perfect++;
      b.perfects++;
    } else if (kind === 'twin') b.stats.twin++;
    else if (kind === 'riposte') b.stats.riposte++;
    else b.stats.hap++;
    if (k.trait === 'fang') k.fury++;
    b.aggro = k.i;
    emit('strike', { i: k.i, kind, dmg, combo: b.combo, parrier });
    // 성가: 완벽한 합 세 번마다 가장 다친 동료를 고친다
    if (kind === 'perfect' && b.perfects % 3 === 0 && b.kn.some((x) => x.trait === 'hymn' && !x.ko)) {
      const hurt = alive().filter((x) => x.hp < x.maxHp).sort((x, y) => x.hp / x.maxHp - y.hp / y.maxHp)[0];
      if (hurt) {
        hurt.hp++;
        emit('heal', { i: hurt.i });
      }
    }
    hurtBeast(dmg);
  }

  function land(k) {
    k.swing = null;
    k.lockUntil = b.t + CFG.recovery;
    if (b.phase !== 'fight') return;
    const g = b.gap;
    const maxStrikes = k.trait === 'vanguard' ? 2 : 1;
    // 벨 사람이 따로 없으면(홀로 남았거나, 둘이 쌍격을 함께 받았거나) 받은 손으로 되받아친다.
    // 합보다 약하고, 완벽한 합은 없다.
    const lone = !!g && g.parriers.has(k.i) && noFreeHand(g);
    if (g && b.t <= g.until && (!g.parriers.has(k.i) || lone) && (g.struck[k.i] || 0) < maxStrikes) {
      g.struck[k.i] = (g.struck[k.i] || 0) + 1;
      let kind = 'hap';
      if (lone) kind = 'riposte';
      else if (g.kind === 'twin') kind = 'twin';
      else if (g.kind !== 'howl') {
        const withJulian = k.trait === 'breath' || [...g.parriers].some((p) => b.kn[p].trait === 'breath');
        if (b.t - g.openedAt <= CFG.perfectHap * (withJulian ? 1.6 : 1)) kind = 'perfect';
      }
      scoreHap(k, kind, strikeDamage(k, kind), [...g.parriers][0]);
    } else {
      const dmg = strikeDamage(k, 'chip');
      b.stats.chips++;
      b.lastChip = { i: k.i, t: b.t, dmg };
      b.aggro = k.i;
      emit('strike', { i: k.i, kind: 'chip', dmg, combo: b.combo });
      hurtBeast(dmg);
    }
  }

  function damage(k, dmg, why) {
    if (k.ko) return;
    k.hp -= dmg;
    k.swing = null;
    k.stunUntil = b.t + CFG.stun;
    if (k.hp <= 0) {
      if (k.trait === 'sleepless' && !k.endured) {
        k.endured = true;
        k.hp = 1;
        emit('hit', { i: k.i, dmg, why });
        emit('endure', { i: k.i });
        return;
      }
      k.hp = 0;
      k.ko = true;
      emit('hit', { i: k.i, dmg, why });
      emit('ko', { i: k.i });
      // 쓰러진 기사를 노리던 공격은 흩어진다
      for (const a of b.attacks) if (a.target === k.i) a.state = 'void';
      b.attacks = b.attacks.filter((a) => a.state !== 'void');
      if (!alive().length) {
        b.phase = 'lost';
        b.attacks = [];
        b.queue = [];
        b.howl = null;
        emit('lost');
      }
      return;
    }
    emit('hit', { i: k.i, dmg, why });
  }

  function resolveHit(a) {
    b.attacks = b.attacks.filter((x) => x !== a);
    let victim = b.kn[a.target];
    let dmg = a.kind === 'h' ? 2 : 1;
    const w = b.kn.find((k) => k.trait === 'shield' && !k.ko && k.i !== a.target && k.hp > 1 && b.t >= k.coverAt);
    if (w) {
      w.coverAt = b.t + 5000;
      victim = w;
      dmg = Math.max(1, dmg - 1);
      emit('cover', { i: w.i, from: a.target });
    }
    b.stats.hits++;
    b.combo = 0;
    emit('miss', { i: a.target, id: a.id });
    damage(victim, dmg, 'strike');
  }

  // ── 입력
  b.tap = function (i) {
    const k = b.kn[i];
    if (!k || k.ko || b.phase !== 'fight') return;

    if (b.freeze) {
      const f = b.freeze;
      if (f.kind === 'parry' && i === f.i) {
        b.freeze = null;
        const a = b.attacks.find((x) => x.id === f.attack);
        if (a) doParry(k, a, 'perfect');
        b.tutorial.step = 1;
        b.tutorial.resumeAt = b.t + 420;
      } else if (f.kind === 'strike' && i !== f.not) {
        b.freeze = null;
        b.tutorial.step = 2;
        k.swing = { tLand: b.t + k.windup, t0: b.t };
        k.lockUntil = b.t + k.windup;
        emit('swing', { i, tLand: k.swing.tLand });
      }
      return;
    }

    if (b.t < k.stunUntil) return void emit('locked', { i });

    // 포효 중에는 누르면 안 된다
    if (b.howl && b.t >= b.howl.t0 && b.t <= b.howl.t1) {
      b.howl.flinched = true;
      b.stats.flinch++;
      b.combo = 0;
      emit('flinch', { i });
      damage(k, 1, 'howl');
      return;
    }

    const w = windows(k);
    const a = b.attacks.filter((x) => x.target === i && x.state === 'pending').sort((x, y) => x.tHit - y.tHit)[0];
    if (a) {
      const dt = b.t - a.tHit;
      if (dt >= -w.early) {
        if (b.t < k.lockUntil && !k.swing) return void emit('locked', { i });
        if (k.swing) return void emit('locked', { i });
        return void doParry(k, a, Math.abs(dt) <= w.perfect ? 'perfect' : 'good');
      }
      // 아직 멀었다. 한 번 베고도 받을 시간이 남는가?
      const need = k.windup + CFG.recovery + w.early + 40;
      if (-dt < need) {
        if (b.t >= k.lockUntil) {
          k.lockUntil = b.t + CFG.whiffLock;
          emit('whiff', { i });
        }
        return;
      }
    }

    if (k.swing || b.t < k.lockUntil) return void emit('locked', { i });
    if (b.gap && b.gap.parriers.has(i) && b.t <= b.gap.until && !noFreeHand(b.gap)) return void emit('recoil', { i });
    k.swing = { tLand: b.t + k.windup, t0: b.t };
    k.lockUntil = b.t + k.windup;
    emit('swing', { i, tLand: k.swing.tLand });
  };

  // ── 시간
  b.update = function (dt) {
    if (b.freeze || b.phase === 'won' || b.phase === 'lost') return;
    b.t += dt;
    if (b.phase === 'intro') {
      if (b.t < CFG.introMs) return;
      b.phase = 'fight';
      b.nextHitAt = b.t + leadMs() + b.beat;
      emit('fight');
    }

    // 길잡이: 처음 받은 뒤 틈이 열려 있을 때 시간을 멈추고 "다른 기사를 누르라"고 한다
    if (b.tutorial && b.tutorial.step === 1 && b.t >= b.tutorial.resumeAt) {
      b.freeze = { kind: 'strike', not: b.gap ? [...b.gap.parriers][0] : -1 };
      if (b.gap) b.gap.until += 100000; // 멈춘 동안 틈은 닫히지 않는다
      emit('tutor', { step: 'strike', not: b.freeze.not });
      return;
    }
    if (b.tutorial && b.tutorial.step === 2 && b.gap && b.gap.until > b.t + 50000) b.gap.until = b.t + 700;

    // 예고
    while (b.queue.length && b.queue[0].tShow <= b.t) spawn(b.queue.shift());
    if (!b.queue.length && b.t >= b.nextHitAt - leadMs()) schedulePhrase();

    // 포효의 끝
    if (b.howl && b.t >= b.howl.t1) {
      const ok = !b.howl.flinched;
      b.howl = null;
      emit('howlEnd', { ok });
      if (ok) openGap('howl', [], CFG.gapHowl);
    }

    // 칼이 닿는다
    for (const k of b.kn) if (k.swing && b.t >= k.swing.tLand && !k.ko) land(k);

    // 공격이 닿는다
    for (const a of b.attacks.slice()) {
      if (a.state !== 'pending') continue;
      const k = b.kn[a.target];
      if (a.hesitate && b.t >= a.tShow + (a.tHit - a.tShow) * 0.6) {
        // 혈족 앞에서 짐승이 머뭇거린다
        const group = a.twin ? b.attacks.filter((x) => x.twin === a.twin) : [a];
        for (const x of group) {
          x.state = 'void';
          emit('hesitate', { i: x.target, id: x.id });
        }
        b.attacks = b.attacks.filter((x) => x.state !== 'void');
        b.stats.hesitate++;
        continue;
      }
      // 길잡이: 첫 공격이 닿는 바로 그 순간에 시간을 멈춘다
      if (b.tutorial && b.tutorial.step === 0 && b.t >= a.tHit) {
        b.t = a.tHit;
        b.freeze = { kind: 'parry', i: a.target, attack: a.id };
        emit('tutor', { step: 'parry', i: a.target });
        return;
      }
      if (b.t > a.tHit + windows(k).late) resolveHit(a);
    }

    if (b.gap && b.t > b.gap.until) {
      b.gap = null;
      emit('gapClose');
    }
  };

  // 결과: 분대의 남은 체력과 쓰러진 기사
  b.result = function () {
    const hp = {};
    const ko = [];
    for (const k of b.kn) {
      hp[k.id] = k.hp;
      if (k.ko) ko.push(k.id);
    }
    return { won: b.phase === 'won', hp, ko, stats: { ...b.stats, maxCombo: b.maxCombo }, time: b.t };
  };

  return b;
}

// ───────────────────────── 자동 연주 (시험·밸런스용)
// skill: { parry: 받아낼 확률, jitter: 타이밍 흔들림(ms), perfect: 완벽한 합을 노릴 확률, restraint: 포효를 참을 확률 }
export function createBot(b, skill, seed = 7) {
  const rand = mulberry32(seed);
  const gauss = () => (rand() + rand() + rand() + rand() - 2) * 0.87;
  const plans = new Map(); // attack id → { at, striker, strikeAt }
  let pending = []; // { at, i }
  let howlDecided = null;
  return function step() {
    if (b.freeze) {
      if (b.freeze.kind === 'parry') b.tap(b.freeze.i);
      else b.tap(b.kn.find((k) => !k.ko && k.i !== b.freeze.not).i);
      return;
    }
    for (const a of b.attacks) {
      if (plans.has(a.id) || a.state !== 'pending') continue;
      const will = rand() < skill.parry;
      const at = a.tHit + gauss() * skill.jitter;
      const p = { at: will ? at : Infinity };
      plans.set(a.id, p);
      if (will) {
        pending.push({ at, i: a.target, parry: true });
        const cand = b.kn.filter((k) => !k.ko && k.i !== a.target && !(a.twin && a.twin.members.includes(k.i)));
        if (cand.length) {
          const s = cand[Math.floor(rand() * cand.length)];
          const early = rand() < skill.perfect;
          pending.push({ at: early ? at - s.windup + 60 + gauss() * skill.jitter * 0.5 : at + 260 + rand() * 200, i: s.i });
        } else {
          pending.push({ at: at + 280 + rand() * 160, i: a.target }); // 벨 사람이 없다: 되받아치기
        }
      }
    }
    if (b.howl && howlDecided !== b.howl.t1) {
      howlDecided = b.howl.t1;
      if (rand() > skill.restraint) pending.push({ at: b.howl.t0 + 150, i: b.kn.find((k) => !k.ko).i });
    }
    const due = pending.filter((p) => p.at <= b.t);
    pending = pending.filter((p) => p.at > b.t);
    for (const p of due) {
      if (b.howl && b.t >= b.howl.t0 && b.t <= b.howl.t1 && rand() < skill.restraint) continue;
      b.tap(p.i);
    }
    // 포효를 넘긴 틈은 아무나 벤다
    if (b.gap && b.gap.kind === 'howl' && !b.howl) {
      const s = b.kn.find((k) => !k.ko && !k.swing && b.t >= k.lockUntil && !(b.gap.struck[k.i] > 0));
      if (s) b.tap(s.i);
    }
  };
}
