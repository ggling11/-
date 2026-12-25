/* 밤바늘 — 규칙 엔진.
   화면과 무관한 순수 규칙. 상태는 전부 JSON이라 복제해서 앞날을 미리 돌려 볼 수 있다.
   문자판은 12칸(0 = XII). 큰바늘이 한 똑딱에 한 칸 시계 방향으로 가고,
   닿은 칸의 유닛이 한 번 행동한다. 이 한 줄이 규칙의 전부고 나머지는 거기서 나온다. */
(function (root) {
  'use strict';
  const NH = (root.NH = root.NH || {});
  const N = 12;
  const AGE_MAX = 3; // 손아귀가 닫힌 뒤 세 번째 바퀴에 아이들은 재가 된다
  const mod = (a) => ((a % N) + N) % N;
  const dist = (a, b) => { const d = mod(a - b); return Math.min(d, N - d); };
  // a에서 b로 가는 짧은 쪽. 양수면 시계 방향. 정반대(6)는 시계 방향으로 친다.
  const delta = (a, b) => { const d = mod(b - a); return d <= 6 ? d : d - N; };

  function rand(s) { // mulberry32, 상태는 s.rng 하나
    s.rng = (s.rng + 0x6d2b79f5) | 0;
    let t = s.rng;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  const pick = (s, arr) => arr[Math.floor(rand(s) * arr.length)];
  const clone = (s) => JSON.parse(JSON.stringify(s));
  const log = (s, e) => { s.log.push(e); return e; };

  const unit = (s, id) => s.units.find((u) => u.id === id);
  const unitAt = (s, slot) => s.units.find((u) => u.alive && u.pos === mod(slot)) || null;
  const heroes = (s) => s.units.filter((u) => u.alive && u.side === 'hero');
  const enemies = (s) => s.units.filter((u) => u.alive && u.side === 'enemy');
  const has = (s, relic) => s.relics.indexOf(relic) >= 0;
  const defOf = (u) => (u.side === 'hero' ? NH.C.heroes[u.kind] : NH.C.enemies[u.kind]);

  /* ---------- 전투 만들기 ---------- */
  function createBattle(enc, party, relics, seed, opt) {
    opt = opt || {};
    const s = {
      enc: enc.id, name: enc.name, boss: !!enc.boss,
      rng: (seed | 0) || 1,
      hand: 0, tick: 0, prog: 0, lapProg: 0, rot: 1,
      hour: mod(enc.hourStart), hourSpent: false, graspAt: null, graspClosed: false,
      units: [], marks: [], snag: null,
      age: 0, acted: [], quest: null,
      events: (enc.quirks || []).map((q) => Object.assign({}, q)), // 미리 정해진 시계의 변덕
      relics: (relics || []).slice(),
      phase: 'run', active: null, result: null,
      log: [], nextId: 1,
      stats: { dealt: 0, taken: 0, kills: 0, hourActs: 0, chain: 0, bestChain: 0 },
    };
    let graspIn = Math.max(1, enc.graspIn + (has(s, 'longnight') ? 1 : 0) + (opt.graspDelta || 0));
    if (opt.quest) s.quest = { k: opt.quest.k, n: opt.quest.n || 0, state: 'open' };
    s.graspAt = mod(enc.hourStart + graspIn);
    s.graspIn = graspIn;
    party.forEach((p, i) => {
      if (p.hp <= 0) return;
      const d = NH.C.heroes[p.key];
      s.units.push({
        id: s.nextId++, side: 'hero', kind: p.key, name: d.name,
        pos: mod(enc.heroes[i]), hp: p.hp, max: p.max, alive: true,
        atk: p.atk || 0, cdr: p.cdr || 0, cd: 0, stun: 0,
        ward: has(s, 'feather'), momentum: false, backstep: has(s, 'backshoes'),
      });
    });
    enc.enemies.forEach((e) => spawn(s, e.k, e.pos, e));
    s.units.filter((u) => u.side === 'enemy').forEach((u) => { u.intent = plan(s, u); });
    if (enc.boss && NH.C.bossSetup) NH.C.bossSetup(s);
    return s;
  }

  function spawn(s, kind, pos, extra) {
    const d = NH.C.enemies[kind];
    const u = {
      id: s.nextId++, side: 'enemy', kind, name: d.name,
      pos: mod(pos), hp: (extra && extra.hp) || d.hp, max: (extra && extra.hp) || d.hp, alive: true,
      stun: 0, phase: 0, intent: null, kin: d.kin || null,
    };
    s.units.push(u);
    return u;
  }

  function plan(s, u) {
    const it = NH.C.enemies[u.kind].plan(s, u);
    return it || { k: 'idle', name: '숨 고르기' };
  }

  /* ---------- 기본 동작 ---------- */
  function move(s, u, to, how) {
    const from = u.pos;
    u.pos = mod(to);
    log(s, { t: 'move', id: u.id, from, to: u.pos, how: how || 'step' });
  }

  function damage(s, u, n, by, kind) {
    if (!u || !u.alive || n <= 0) return 0;
    if (u.ward) { u.ward = false; log(s, { t: 'ward', id: u.id, slot: u.pos }); return 0; }
    u.hp -= n;
    if (u.side === 'enemy') s.stats.dealt += n; else s.stats.taken += n;
    log(s, { t: 'hit', id: u.id, dmg: n, hp: Math.max(0, u.hp), by: by ? by.id : 0, slot: u.pos, kind: kind || 'cut' });
    if (u.hp <= 0) kill(s, u, by);
    return n;
  }

  function kill(s, u, by) {
    u.alive = false;
    const slot = u.pos;
    u.pos = -1;
    u.hp = 0;
    log(s, { t: 'die', id: u.id, slot, side: u.side });
    if (u.side === 'enemy') {
      s.stats.kills++;
      if (by && by.side === 'hero') {
        by.kills = (by.kills || 0) + 1;
        if (has(s, 'secondoil') && by.cd > 0) { by.cd--; log(s, { t: 'cd', id: by.id, cd: by.cd }); }
      }
      const d = NH.C.enemies[u.kind];
      if (d.onDeath) d.onDeath(s, u, slot);
    }
  }

  // 한 칸 밀기. 막혀 있으면 둘이 부딪혀 피해를 입는다.
  function shove(s, u, dir, by) {
    if (!u.alive) return false;
    const to = mod(u.pos + dir);
    const o = unitAt(s, to);
    if (!o) { move(s, u, to, 'push'); return true; }
    const n = 1 + (has(s, 'heavyweight') ? 1 : 0);
    log(s, { t: 'bump', a: u.id, b: o.id, slot: to });
    damage(s, u, n, by, 'bump');
    damage(s, o, n, by, 'bump');
    return false;
  }

  function swap(s, a, b, how) {
    const pa = a.pos, pb = b.pos;
    a.pos = pb; b.pos = pa;
    log(s, { t: 'swap', a: a.id, b: b.id, pa, pb, how: how || 'skill' });
  }

  // 문자판이 한 칸 밀린다: 선 것들이 모두 한 칸씩 실려 간다. 하늘의 칼과 노려 둔 칸은 그대로다.
  function slip(s, dir) {
    s.units.forEach((u) => { if (u.alive) u.pos = mod(u.pos + dir); });
    log(s, { t: 'slip', dir });
  }

  // 부탁(퀘스트)의 성패
  function questCheck(s, ev) {
    const q = s.quest; if (!q || q.state !== 'open') return;
    let to = null;
    if (ev === 'lost') to = 'failed';
    else if (q.k === 'fast') { if (ev === 'rot' && s.rot > q.n) to = 'failed'; else if (ev === 'won') to = 'done'; }
    else if (q.k === 'hourkill') { if (ev === 'hourkill') to = 'done'; else if (ev === 'won') to = 'failed'; }
    if (to) { q.state = to; log(s, { t: 'quest', state: to }); }
  }

  function stun(s, u, n) {
    if (!u.alive) return;
    u.stun = Math.max(u.stun, n || 1);
    log(s, { t: 'stun', id: u.id, slot: u.pos });
  }

  function addMark(s, m) { s.marks.push(m); log(s, { t: 'mark', slot: m.slot, kind: m.kind, by: m.by }); }

  // 큰바늘을 n칸 되돌린다. 되돌아간 칸들은 바늘이 다시 지나며 한 번 더 닿는다.
  function rewind(s, n, why) {
    const from = s.hand;
    s.hand = mod(s.hand - n);
    s.prog -= n;
    log(s, { t: 'rewind', from, to: s.hand, n, why: why || 'skill' });
  }

  /* ---------- 흐름 ---------- */
  // 정각은 한 바퀴에 한 번뿐이다. 되감아서 다시 닿아도 두 번 울리지 않는다.
  function isHour(s) { return s.hand === s.hour && !s.hourSpent; }
  function spendHour(s) { if (s.hand === s.hour && !s.hourSpent) { s.hourSpent = true; log(s, { t: 'hourSpent' }); } }

  function newRotation(s) {
    s.rot++;
    s.hour = mod(s.hour + 1); s.hourSpent = false;
    log(s, { t: 'rot', rot: s.rot, hour: s.hour });
    questCheck(s, 'rot');
    s.events.forEach((e) => { if (e.rot === s.rot && e.k === 'slip') slip(s, e.dir || 1); });
    s.units.forEach((u) => {
      if (u.alive && u.side === 'hero' && u.cd > 0) { u.cd--; log(s, { t: 'cd', id: u.id, cd: u.cd }); }
    });
    if (!s.graspClosed && s.hour === s.graspAt) { s.graspClosed = true; log(s, { t: 'grasp' }); }
    if (s.graspClosed) {
      // 쥐어짜인 시간은 아이들에게서 샌다: 한 바퀴에 한 번 늙고, 세 번째엔 재가 된다.
      s.age++;
      log(s, { t: 'age', age: s.age });
      if (s.age >= AGE_MAX) heroes(s).forEach((u) => kill(s, u, null));
      else {
        heroes(s).forEach((u) => damage(s, u, 1, null, 'grasp'));
        if (has(s, 'crackedbell')) enemies(s).forEach((u) => damage(s, u, 1, null, 'grasp'));
      }
    }
    if (s.boss && NH.C.bossRotation && s.phase === 'run') NH.C.bossRotation(s);
  }

  function resolveMarks(s) {
    const due = s.marks.filter((m) => m.slot === s.hand);
    if (!due.length) return;
    s.marks = s.marks.filter((m) => m.slot !== s.hand);
    due.forEach((m) => {
      const by = unit(s, m.by) || null;
      const k0 = s.stats.kills;
      log(s, { t: 'markFall', slot: m.slot, kind: m.kind });
      const c = unitAt(s, m.slot);
      if (c) damage(s, c, m.dmg, by, 'fall');
      if (m.splash) [m.slot - 1, m.slot + 1].forEach((sl) => { const o = unitAt(s, sl); if (o) damage(s, o, m.splash, by, 'fall'); });
      if (m.hour && s.stats.kills > k0) questCheck(s, 'hourkill');
    });
  }

  function checkEnd(s) {
    if (s.phase === 'won' || s.phase === 'lost') return true;
    if (!enemies(s).length) { s.phase = 'won'; s.result = 'won'; s.active = null; questCheck(s, 'won'); log(s, { t: 'end', result: 'won' }); return true; }
    if (!heroes(s).length) { s.phase = 'lost'; s.result = 'lost'; s.active = null; questCheck(s, 'lost'); log(s, { t: 'end', result: 'lost', aged: s.age >= AGE_MAX }); return true; }
    return false;
  }

  function enemyAct(s, u) {
    const it = u.intent || { k: 'idle', name: '숨 고르기' };
    const hour = isHour(s) && !has(s, 'crackedglass');
    const bonus = hour ? 1 : 0;
    spendHour(s);
    log(s, { t: 'act', id: u.id, kind: 'enemy', k: it.k, name: it.name, slot: u.pos, area: intentSlots(s, u), hour });
    if (it.k === 'move') {
      const to = mod(u.pos + it.dir);
      if (!unitAt(s, to)) move(s, u, to, 'step'); else log(s, { t: 'blocked', id: u.id, slot: to });
    } else if (it.k === 'hit' || it.k === 'shot') {
      intentSlots(s, u).forEach((sl) => {
        const o = unitAt(s, sl);
        if (!o || o === u) return;
        if (u.kin && o.kin === u.kin) return; // 한 몸인 것들은 서로 다치지 않는다
        damage(s, o, it.dmg + bonus, u, it.fx || 'cut');
        if (it.stun && o.alive) stun(s, o, 1);
        if (it.push && o.alive) shove(s, o, it.push, u);
      });
    } else if (it.k === 'pull') {
      const o = unit(s, it.target);
      if (o && o.alive) {
        const dir = delta(o.pos, u.pos) > 0 ? 1 : -1;
        for (let i = 0; i < it.n; i++) { if (dist(o.pos, u.pos) <= 1 || !o.alive) break; const to = mod(o.pos + dir); if (unitAt(s, to)) break; move(s, o, to, 'pull'); }
        if (o.alive) damage(s, o, it.dmg + bonus, u, 'cut');
      }
    }
    if (u.alive) { u.phase++; u.intent = plan(s, u); log(s, { t: 'intent', id: u.id, intent: u.intent }); }
  }

  // 적이 지금 자리에서 수를 쓰면 맞는 칸들
  function intentSlots(s, u) {
    const it = u.intent;
    if (!it || !u.alive) return [];
    if (it.k === 'hit') return it.offs.map((o) => mod(u.pos + o));
    if (it.k === 'shot') return [it.slot];
    if (it.k === 'pull') { const o = unit(s, it.target); return o && o.alive ? [o.pos] : []; }
    return [];
  }

  function touch(s, opt) {
    const u = unitAt(s, s.hand);
    if (u) {
      if (u.stun > 0) { u.stun--; log(s, { t: 'skip', id: u.id, slot: u.pos }); }
      else if (u.side === 'hero') {
        if (opt && opt.auto) { u.momentum = false; }
        else { s.phase = 'await'; s.active = u.id; log(s, { t: 'turn', id: u.id, hour: isHour(s) }); return; }
      } else enemyAct(s, u);
    }
    afterTouch(s);
  }

  function afterTouch(s) {
    if (checkEnd(s)) return;
    if (s.snag != null && s.snag === s.hand) { s.snag = null; rewind(s, 3, 'snag'); }
  }

  function stepTick(s, opt) {
    s.tick++; s.prog++;
    s.acted = [];
    s.hand = mod(s.hand + 1);
    log(s, { t: 'tick', h: s.hand });
    if (s.hand === 0 && s.prog >= s.lapProg + N) { s.lapProg = s.prog; newRotation(s); if (checkEnd(s)) return; }
    resolveMarks(s);
    if (checkEnd(s)) return;
    touch(s, opt);
  }

  // 아이의 입력이 필요해지거나 전투가 끝날 때까지 바늘을 돌린다.
  function advance(s, opt) {
    let guard = 0, ticks = 0;
    // 앞날을 볼 때는 차례를 받은 아이가 가만히 있는다고 친다
    if (opt && opt.auto) while (s.phase === 'await' && guard++ < 50) act(s, { type: 'wait' });
    while (s.phase === 'run' && guard++ < 2000) {
      if (opt && opt.maxTicks != null && ticks >= opt.maxTicks) break;
      stepTick(s, opt); ticks++;
    }
    return s;
  }

  /* ---------- 아이의 행동 ---------- */
  function ctxFor(s, u, isStrike) {
    const hour = isHour(s);
    const mult = hour ? (has(s, 'lume') ? 3 : 2) : 1;
    const bonus = isStrike ? (u.atk || 0) + (u.momentum ? 1 : 0) : 0;
    return { hour, mult, dmg: (n) => (n + bonus) * mult };
  }

  function legal(s) {
    const u = unit(s, s.active);
    if (!u || s.phase !== 'await') return null;
    const d = defOf(u);
    // 걸을 수 있는 칸: 빈칸, 그리고 아군이 선 칸(자리를 바꾼다). 적이 선 칸으로는 못 걷는다.
    const steps = [mod(u.pos + 1), mod(u.pos - 1)].filter((sl) => { const o = unitAt(s, sl); return !o || o.side === 'hero'; });
    return {
      id: u.id, hour: isHour(s),
      strike: { name: d.strike.name, targets: d.strike.targets(s, u) },
      skill: { name: d.skill.name, cd: u.cd, ready: u.cd <= 0, targets: u.cd <= 0 ? d.skill.targets(s, u) : [] },
      step: { targets: steps, swaps: steps.filter((sl) => unitAt(s, sl)) },
    };
  }

  function areaOf(s, a) {
    const u = unit(s, s.active);
    if (!u) return [];
    const d = defOf(u);
    if (a.type === 'strike') return d.strike.area(s, u, a.slot);
    if (a.type === 'skill') return d.skill.area(s, u, a.slot);
    if (a.type === 'step') return [a.slot];
    return [];
  }

  function act(s, a) {
    if (s.phase !== 'await') return false;
    const u = unit(s, s.active);
    const d = defOf(u);
    const L = legal(s);
    const cNow = ctxFor(s, u, a.type === 'strike');
    const hand0 = s.hand;
    if (a.type === 'strike' || a.type === 'skill') {
      const part = L[a.type];
      if (a.type === 'skill' && !part.ready) return false;
      if (part.targets.indexOf(a.slot) < 0) return false;
      const ab = d[a.type];
      const c = cNow;
      spendHour(s);
      log(s, { t: 'act', id: u.id, kind: a.type, name: ab.name, slot: a.slot, from: u.pos, area: ab.area(s, u, a.slot), hour: c.hour });
      const killsBefore = s.stats.kills;
      ab.run(s, u, a.slot, c);
      if (a.type === 'skill') u.cd = Math.max(1, ab.cd - (u.cdr || 0));
      if (c.hour) { s.stats.hourActs++; if (u.alive) u.cd = 0; if (s.stats.kills > killsBefore) questCheck(s, 'hourkill'); }
      if (a.type === 'skill' || c.hour) log(s, { t: 'cd', id: u.id, cd: u.cd });
      u.momentum = false;
      if (s.stats.kills > killsBefore) { s.stats.chain += s.stats.kills - killsBefore; s.stats.bestChain = Math.max(s.stats.bestChain, s.stats.chain); }
      else s.stats.chain = 0;
    } else if (a.type === 'step') {
      if (L.step.targets.indexOf(a.slot) < 0) return false;
      const cw = delta(u.pos, a.slot) > 0;
      const o = unitAt(s, a.slot);
      // 아군과 자리를 바꾸면 정각은 바늘 칸에 들어온 아이의 몫으로 남는다
      if (!(o && s.acted.indexOf(o.id) < 0)) spendHour(s);
      log(s, { t: 'act', id: u.id, kind: 'step', name: o ? '자리 바꿈' : '걸음', slot: a.slot, from: u.pos, area: [a.slot], cw, swap: o ? o.id : 0 });
      if (o) swap(s, u, o, 'walk'); else move(s, u, a.slot, 'step');
      u.momentum = cw && has(s, 'sidehand');
      if (!o && !cw && u.backstep) { // 거꾸로 신: 전투마다 한 번, 거슬러 걸어도 바늘이 다시 닿는다
        u.backstep = false;
        s.acted.push(u.id);
        s.phase = 'run'; s.active = null;
        rewind(s, 2, 'backshoes');
        return true;
      }
    } else {
      spendHour(s);
      log(s, { t: 'act', id: u.id, kind: 'wait', name: '기다림', slot: u.pos, area: [] });
      u.momentum = false;
      s.stats.chain = 0;
    }
    s.acted.push(u.id);
    s.phase = 'run'; s.active = null;
    if (checkEnd(s)) return true;
    // 선 자리가 곧 차례다: 자리를 바꿔 바늘 칸에 들어온 아이는 그 자리에서 바로 움직인다. 한 똑딱에 한 아이가 한 번씩만.
    const o = unitAt(s, s.hand);
    if (s.hand === hand0 && o && o.id !== u.id && o.side === 'hero' && s.acted.indexOf(o.id) < 0) {
      if (o.stun > 0) { o.stun--; s.acted.push(o.id); log(s, { t: 'skip', id: o.id, slot: o.pos }); }
      else { s.phase = 'await'; s.active = o.id; log(s, { t: 'turn', id: o.id, hour: isHour(s), baton: true }); return true; }
    }
    afterTouch(s);
    return true;
  }

  /* ---------- 앞날 ---------- */
  // 지금 상태에서 (행동 a를 하고) 아이들이 모두 가만히 있을 때 한 바퀴 동안 벌어질 일.
  function forecast(s, a) {
    const f = clone(s);
    f.log = [];
    f.sim = true;
    if (a) { if (!act(f, a)) return null; }
    const cut = f.log.length;
    advance(f, { auto: true, maxTicks: N });
    return { state: f, now: f.log.slice(0, cut), later: f.log.slice(cut) };
  }

  // 한 바퀴 안에 떨어질 피해를 칸별로 모은다. [{slot, dmg, ticks, by}]
  function threats(s) {
    const f = forecast(s, null);
    const out = [];
    let ticks = 0;
    const all = f.now.concat(f.later);
    all.forEach((e) => {
      if (e.t === 'tick') ticks++;
      if (e.t === 'hit' && e.kind !== 'grasp') {
        const src = unit(s, e.by);
        if (src && src.side === 'hero') return;
        out.push({ slot: e.slot, dmg: e.dmg, ticks, by: e.by, id: e.id });
      }
    });
    return out;
  }

  NH.E = {
    N, AGE_MAX, mod, dist, delta, rand, pick, clone, log,
    unit, unitAt, heroes, enemies, has, defOf,
    createBattle, spawn, plan, move, damage, kill, shove, swap, slip, stun, addMark, rewind,
    isHour, advance, legal, areaOf, act, forecast, threats, intentSlots, checkEnd,
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = NH;
})(typeof globalThis !== 'undefined' ? globalThis : this);
