/* 밤바늘 — 전투 화면. 엔진이 남긴 기록(log)을 차례로 재생하고, 아이 차례에 입력을 받는다.
   엔진은 수를 두는 즉시 끝까지 계산해 두고, 화면은 그 기록을 따라가며 보여 줄 뿐이다. */
(function (root) {
  'use strict';
  const NH = root.NH;
  const E = NH.E, C = NH.C, D = NH.D, A = NH.A, P = D.P;
  const B = (NH.B = { fast: false });
  const $ = (id) => document.getElementById(id);
  const reduce = root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches;

  let cv, ctx, g = D.geom(360), dpr = 1;
  let s = null, d = null, q = [], wait = 0, fx = [], tw = [];
  let now = 0, last = 0, raf = 0, running = false;
  let mode = 'strike', sel = null, L = null, th = null, pv = null, insp = null;
  let theme = D.THEMES.ember, enc = null, onEnd = null, ended = false, shake = 0, banner = null, lastSay = '';
  let chain = 0, hooks = {}, tipText = '';
  let tq = 0, undoSnap = null, artP = null, hk = null;
  const RCCOL = { red: P.crimL, blue: P.sky, purple: P.lilac }, RCNAME = { red: '붉은 끊기', blue: '푸른 끊기', purple: '보라 끊기' };
  const FRAME = D.FRAME; // 움직이는 것들은 초당 열두 장으로 그린다
  const imgs = {};

  // 받침에 맞춰 조사를 붙인다
  const josa = (w, a, b) => { const c = w.charCodeAt(w.length - 1); return w + (c >= 0xac00 && c <= 0xd7a3 && (c - 0xac00) % 28 ? a : b); };
  NH.josa = josa;
  const T = (ms) => (B.fast ? 0 : ms);
  const easeOut = (p) => 1 - Math.pow(1 - p, 3);
  const easeBack = (p) => { const c = 1.9; return 1 + (c + 1) * Math.pow(p - 1, 3) + c * Math.pow(p - 1, 2); };
  const easeIO = (p) => (p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2);
  function tween(o, k, to, dur, ease, from) {
    if (B.fast || dur <= 0) { o[k] = to; return; }
    tw.push({ o, k, from: from == null ? o[k] : from, to, t0: now, dur, ease: ease || easeOut });
  }
  function bump(o, k, peak, dur) { // 0 → peak → 0
    if (B.fast) { o[k] = 0; return; }
    tw.push({ o, k, from: 0, to: 0, peak, t0: now, dur, ease: (p) => Math.sin(p * Math.PI) });
  }

  function loadImages() {
    C.heroOrder.forEach((k) => { if (!imgs[k]) { const im = new Image(); im.src = 'art/' + k + '-face.webp'; imgs[k] = im; } });
  }

  /* ---------- 화면용 상태 ---------- */
  function mirror() {
    // 이어 하기로 전투 중간에서 시작할 수도 있어서, 엔진 상태를 그대로 옮긴다
    d = { hand: s.hand, hour: s.hour, rot: s.rot, graspAt: s.graspAt, graspClosed: !!s.graspClosed, marks: s.marks.map((m) => ({ slot: m.slot, kind: m.kind, t0: now - 1000 })), snag: s.snag, active: null, units: {}, glow: 0, tint: s.graspClosed ? 0.35 : 0, hourSpent: !!s.hourSpent,
      age: s.age || 0, quest: s.quest ? s.quest.state : null, ten: s.ten || 0, tick: s.tick || 0, freeze: 0, jolt: 0, freezeCol: P.lilac };
    s.units.forEach((u, i) => {
      d.units[u.id] = {
        id: u.id, side: u.side, kind: u.kind, name: u.name, kin: u.kin, pos: u.pos, a: u.pos, off: 0, lx: 0, ly: 0,
        hp: u.hp, max: u.max, alive: u.alive, stun: u.stun || 0, ward: !!u.ward, cd: u.cd || 0, intent: u.intent,
        scale: 1, pulse: 0, flash: 0, jit: 0, born: now + T(120 + i * 70), dead: 0, grow: 1,
        walk: null, walkP: null, face: faceDir(u.pos, 1) || 1, land: 0, spin: 0,
        at: u.at || null, hx: (u.hx || []).map((h) => ({ k: h.k, on: h.on })),
      };
    });
  }
  const du = (id) => d.units[id];
  const duAt = (slot) => Object.values(d.units).find((u) => u.alive && u.pos === E.mod(slot));
  function upos(u) {
    const p = D.at(g, u.a, g.rt + u.off * g.R);
    const jx = u.jit > 0 ? (Math.random() - 0.5) * u.jit * g.tr * 0.5 : 0;
    const jy = u.jit > 0 ? (Math.random() - 0.5) * u.jit * g.tr * 0.5 : 0;
    return { x: p.x + u.lx * g.tr + jx, y: p.y + u.ly * g.tr + jy, a: p.a };
  }
  const spos = (slot, r) => D.at(g, slot, r == null ? g.rt : r);

  /* ---------- 걸음 ----------
     걷는 것은 여섯 장(반 초)에 두 걸음씩 종종거린다. 자리는 장마다 뚝뚝 옮겨 간다. */
  // 화면에서 왼쪽으로 가는가 오른쪽으로 가는가. 거의 위아래로만 움직이면 보던 쪽을 그대로 본다.
  function faceDir(slot, dl) { const x = -Math.sin(D.ang(slot + dl / 2)) * Math.sign(dl); return Math.abs(x) < 0.25 ? 0 : Math.sign(x); }
  function endWalk(u) { const w = u.walk; if (!w) return; u.a = w.from + w.dl; u.off = 0; u.walk = null; u.walkP = null; u.land = tq; }
  function startWalk(u, dl, lane, frames, quiet) {
    if (u.walk) endWalk(u);
    const f = faceDir(u.a, dl); if (f) u.face = f;
    if (B.fast || reduce) { tween(u, 'a', u.a + dl, 190, easeOut); return 180; }
    const n = frames || 6;
    u.walk = { t0: tq, from: u.a, dl, lane: lane || 0, dur: n * FRAME };
    u.walkP = 0;
    if (!quiet) A.patter();
    return (n + 1) * FRAME;
  }
  function stepWalks() {
    Object.values(d.units).forEach((u) => {
      const w = u.walk; if (!w) return;
      const p = (tq - w.t0) / w.dur;
      if (p >= 1) { endWalk(u); return; }
      const k = Math.max(0, p);
      u.walkP = k; u.a = w.from + w.dl * k; u.off = w.lane * Math.sin(k * Math.PI);
    });
  }

  /* ---------- 효과 ---------- */
  function addFx(o) { if (B.fast) return; o.t0 = now; fx.push(o); }
  function say(txt) { lastSay = txt; if (!L) renderPanel(); }
  function showBanner(txt, col, dur) { if (B.fast) return; banner = { txt, col: col || P.cream, t0: now, dur: dur || 1100 }; }
  function shards(x, y, col, n) {
    for (let i = 0; i < (n || 9); i++) {
      const a = Math.random() * D.TAU, v = 0.08 + Math.random() * 0.22;
      addFx({ k: 'shard', x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, rot: Math.random() * 6, sz: g.tr * (0.18 + Math.random() * 0.3), col: Array.isArray(col) ? col[i % col.length] : col, dur: 480 + Math.random() * 260 });
    }
  }

  /* ---------- 기록 재생 ---------- */
  function play(e) {
    switch (e.t) {
      case 'tick': {
        tween(d, 'hand', d.hand + 1, 120, easeBack);
        A.tick(); d.tick++;
        const busy = duAt(e.h) || d.marks.some((m) => m.slot === e.h);
        return busy ? 190 : 110;
      }
      case 'rot': {
        d.rot = e.rot; d.hourSpent = false; tween(d, 'hour', d.hour + 1, 420, easeBack);
        A.chime(false); updateBar();
        addFx({ k: 'pulse', slot: e.hour, col: P.goldL, dur: 700 });
        return 380;
      }
      case 'grasp': d.graspClosed = true; d.tint = 1; tween(d, 'tint', 0.35, 900); A.grab(); A.toll(); showBanner('손아귀가 닫혔다', P.lilac, 1300); shake = 10; updateBar(); return 900;
      case 'snag': d.snag = e.slot; A.grab(); showBanner('손이 큰바늘을 노린다', P.lilac, 1100); addFx({ k: 'pulse', slot: e.slot, col: P.lilac, dur: 800 }); return 620;
      case 'ten': d.ten = e.ten; syncTen(); return 0;
      case 'rc': { // 끊기: 바늘이 한 박 멎고, 같은 아이가 그 자리에서 한 번 더
        const u = du(e.id), p = upos(u), col = RCCOL[e.col];
        d.ten = e.ten; syncTen(); A.rc(e.col); shake = 9;
        d.freezeCol = col; d.freeze = 1; tween(d, 'freeze', 0, 620);
        bump(d, 'jolt', -0.2, 300);
        addFx({ k: 'wave', x: p.x, y: p.y, col, dur: 560, r: g.R * 1.2 }); addFx({ k: 'wave', x: p.x, y: p.y, col: P.cream, dur: 340, r: g.tr * 3 });
        addFx({ k: 'text', x: p.x, y: p.y - g.tr * 1.9, txt: RCNAME[e.col], col, dur: 950, sz: 0.78 });
        say(josa(u.name, '이', '가') + ' 끊었다. 그 자리에서 한 번 더.');
        return 430;
      }
      case 'hack': {
        const o = du(e.id), by = du(e.by), p = upos(o), bp = upos(by), def = C.hacks[e.k];
        d.ten = e.ten; syncTen(); A.hack();
        addFx({ k: 'line', x0: bp.x, y0: bp.y, x1: p.x, y1: p.y, col: P.mint, dur: 320 });
        addFx({ k: 'text', x: p.x, y: p.y - g.tr * 1.6, txt: def.name, col: P.mint, dur: 900, sz: 0.62 });
        say(by.name + ': ' + def.name + ' → ' + o.name + ' (' + e.wait + '똑딱 뒤 켜진다)');
        return 300;
      }
      case 'hx': { const u = du(e.id); if (u) u.hx = e.hx; return 0; }
      case 'hackOn': { const u = du(e.id); if (!u || !u.alive) return 0; const p = upos(u); A.hackOn(); addFx({ k: 'burst', x: p.x, y: p.y, col: P.mint, dur: 320, r: g.tr * 1.7 }); addFx({ k: 'text', x: p.x, y: p.y - g.tr * 1.6, txt: C.hacks[e.k].name, col: P.mint, dur: 700, sz: 0.56 }); return 200; }
      case 'turn': {
        d.active = e.id;
        if (!e.baton) return 0;
        const u = du(e.id), p = upos(u);
        addFx({ k: 'text', x: p.x, y: p.y - g.tr * 1.7, txt: '이어받기', col: P.goldL, dur: 700, sz: 0.6 });
        return 160;
      }
      case 'slip': { // 문자판이 한 칸 밀린다
        showBanner('문자판이 밀린다', P.goldL, 1100); A.clunk(); shake = 12;
        Object.values(d.units).forEach((u) => { if (!u.alive) return; if (u.walk) endWalk(u); u.pos = E.mod(u.pos + e.dir); tween(u, 'a', u.a + e.dir, 380, easeBack); u.land = tq + 4 * FRAME; });
        for (let i = 0; i < 12; i++) addFx({ k: 'pulse', slot: i, col: P.gold, dur: 420, at: i * 18 });
        updateBar();
        return 640;
      }
      case 'age': { // 쥐어짜인 시간이 아이들에게서 샌다
        d.age = e.age; A.age(e.age); updateBar();
        showBanner(e.age === 1 ? '아이들이 훌쩍 자랐다' : e.age === 2 ? '아이들이 늙었다' : '아이들이 재가 되었다', P.lilac, 1300);
        Object.values(d.units).forEach((u) => { if (u.alive && u.side === 'hero') { u.land = tq; const p = upos(u); addFx({ k: 'burst', x: p.x, y: p.y, col: P.lilac, dur: 420, r: g.tr * 1.9 }); } });
        return 820;
      }
      case 'quest': {
        d.quest = e.state; updateBar();
        if (e.state === 'done') { A.chime(true); showBanner('부탁을 들어주었다', P.goldL, 1100); return 520; }
        showBanner('부탁은 틀어졌다', P.crimL, 900); return 380;
      }
      case 'hourSpent': d.hourSpent = true; return 0;
      case 'skip': { const u = du(e.id); u.stun = Math.max(0, u.stun - 1); const p = upos(u); addFx({ k: 'text', x: p.x, y: p.y - g.tr * 1.5, txt: '멈춤', col: P.lilac, dur: 700 }); A.stun(); say(josa(u.name, '은', '는') + ' 멈춰 있다.'); return 380; }
      case 'act': return playAct(e);
      case 'move': {
        const u = du(e.id); const dl = E.delta(e.from, e.to); u.pos = e.to;
        if (u.walk) endWalk(u);
        if (e.how === 'leap') { tween(u, 'a', u.a + dl, 300, easeIO); bump(u, 'off', -0.2, 300); addFx({ k: 'trail', id: u.id, dur: 300 }); A.slash(2); return 300; }
        if (e.how === 'lunge') { tween(u, 'a', u.a + dl, 130, easeOut); addFx({ k: 'trail', id: u.id, dur: 200 }); return 130; }
        if (e.how === 'push' || e.how === 'pull') { tween(u, 'a', u.a + dl, 170, easeOut); A.step(); return 150; }
        if (e.how === 'step' && u.side === 'hero') return startWalk(u, dl, 0, 6);
        if (e.how === 'step' && u.kind === 'rust') return startWalk(u, dl, 0, 4, true);
        if (u.kind === 'cog') tween(u, 'spin', (u.spin || 0) + dl * 1300, 190, easeOut); // 구르는 것은 구른다
        tween(u, 'a', u.a + dl, 190, easeOut); A.step(); return 180;
      }
      case 'swap': {
        const a = du(e.a), b = du(e.b);
        a.pos = e.pb; b.pos = e.pa;
        if (a.walk) endWalk(a); if (b.walk) endWalk(b);
        if (e.how === 'walk') { // 걸어서 비켜 지나간다: 하나는 바깥 길로, 하나는 안쪽 길로
          A.swap(); startWalk(b, E.delta(e.pb, e.pa), 0.075, 6, true);
          return startWalk(a, E.delta(e.pa, e.pb), -0.075, 6);
        }
        tween(a, 'a', a.a + E.delta(e.pa, e.pb), 320, easeIO); tween(b, 'a', b.a + E.delta(e.pb, e.pa), 320, easeIO);
        bump(a, 'off', -0.2, 320); bump(b, 'off', 0.1, 320); A.swap(); return 320;
      }
      case 'hit': return playHit(e);
      case 'ward': { const u = du(e.id); u.ward = false; const p = upos(u); addFx({ k: 'text', x: p.x, y: p.y - g.tr * 1.5, txt: '흘림', col: P.sky, dur: 700 }); addFx({ k: 'burst', x: p.x, y: p.y, col: P.sky, dur: 320, r: g.tr * 1.6 }); A.ward(); return 240; }
      case 'bump': { const p = spos(e.slot, g.rt); addFx({ k: 'burst', x: p.x, y: p.y, col: P.cream, dur: 240, r: g.tr * 1.2 }); return 50; }
      case 'blocked': { const u = du(e.id); u.jit = 1; tween(u, 'jit', 0, 200); return 150; }
      case 'die': {
        const u = du(e.id); const p = upos(u);
        u.alive = false; u.dead = now; u.pos = -1;
        shards(p.x, p.y, u.side === 'hero' ? [P.goldL, P.cream, P.gold] : [P.crim, P.crimD, P.plum, P.gold], 12);
        addFx({ k: 'burst', x: p.x, y: p.y, col: u.side === 'hero' ? P.goldL : P.crimL, dur: 380, r: g.tr * 2.2 });
        if (u.side === 'hero') { A.lose(); showBanner(u.name + ' 쓰러짐', P.crimL, 1200); shake = 12; return 600; }
        A.kill(chain++); shake = Math.max(shake, 5);
        if (chain >= 2) addFx({ k: 'text', x: p.x, y: p.y - g.tr * 2.3, txt: '사슬 ' + chain, col: P.goldL, dur: 1000, sz: 0.8 });
        return 230;
      }
      case 'stun': { const u = du(e.id); u.stun = 1; A.stun(); const p = upos(u); addFx({ k: 'burst', x: p.x, y: p.y, col: P.lilac, dur: 300, r: g.tr * 1.5 }); return 200; }
      case 'intent': { const u = du(e.id); if (u) u.intent = e.intent; return 0; }
      case 'cd': {
        const u = du(e.id); if (!u) return 0;
        u.cd = e.cd;
        if (e.ring == null || !u.alive) return 0;
        // 제 시각이 울렸다: 쓴 기술이 돌아온다
        const p = upos(u), m = D.at(g, e.ring, g.R * 1.052);
        A.ready(); addFx({ k: 'pulse', slot: e.ring, col: P.cream, dur: 520 });
        addFx({ k: 'line', x0: m.x, y0: m.y, x1: p.x, y1: p.y, col: P.cream, dur: 300 });
        addFx({ k: 'text', x: p.x, y: p.y - g.tr * 1.6, txt: C.heroes[u.kind].skill.name, col: P.lilac, dur: 800, sz: 0.56 });
        return 200;
      }
      case 'mark': { d.marks.push({ slot: e.slot, kind: e.kind, t0: now }); A.throwUp(); return 300; }
      case 'markFall': {
        const m = d.marks.find((x) => x.slot === e.slot); if (m) d.marks.splice(d.marks.indexOf(m), 1);
        const p = spos(e.slot); addFx({ k: 'drop', x: p.x, y: p.y, dur: 200 }); addFx({ k: 'burst', x: p.x, y: p.y, col: P.goldL, dur: 420, r: g.tr * 3, at: 150 });
        A.fall(); shake = 14; return 300;
      }
      case 'rewind': {
        tween(d, 'hand', d.hand - e.n, 440, easeIO); A.rewind();
        if (e.why === 'snag') { d.snag = null; showBanner('붙잡혔다', P.lilac, 1000); shake = 8; }
        else if (e.why === 'skill') showBanner('되감기', P.sky, 900);
        for (let i = 0; i < e.n; i++) addFx({ k: 'pulse', slot: E.mod(e.from - i), col: P.sky, dur: 500, at: i * 90 });
        return 520;
      }
      case 'end': return 350;
    }
    return 0;
  }

  function playAct(e) {
    const u = du(e.id); if (!u) return 0;
    d.active = e.id;
    const p = upos(u);
    if (e.kind === 'enemy') {
      chain = 0;
      bump(u, 'pulse', 0.28, 340);
      if (e.k !== 'move') addFx({ k: 'text', x: p.x, y: p.y - g.tr * 1.55, txt: e.name, col: e.k === 'hacked' ? P.mint : e.hour ? P.goldL : P.crimL, dur: 800, sz: 0.62 });
      if (e.hour && e.k === 'hit') { A.hourStrike(); addFx({ k: 'pulse', slot: e.slot, col: P.crimL, dur: 600 }); }
      if (e.k === 'hacked') {
        A.hackOn();
        if (e.area.length) { const tp = spos(e.area[0]); addFx({ k: 'line', x0: p.x, y0: p.y, x1: tp.x, y1: tp.y, col: P.mint, dur: 300 }); }
        say(u.name + ': 오작동. ' + (e.area.length ? '제 편을 친다.' : '칠 것이 없다.'));
        return 330;
      }
      if (e.k === 'idle') { say(u.name + ': ' + e.name); return 260; }
      if (e.k === 'move') { return 60; }
      if (e.name === '댕' || e.name === '짓누르기') { A.ring(); addFx({ k: 'wave', x: p.x, y: p.y, col: P.crimL, dur: 520, r: g.tr * 5 }); }
      say(u.name + ': ' + e.name);
      return 330;
    }
    // 아이
    const def = C.heroes[u.kind];
    if (e.kind === 'wait') { addFx({ k: 'text', x: p.x, y: p.y - g.tr * 1.5, txt: '…', col: P.gold, dur: 500 }); chain = 0; return 140; }
    if (e.kind === 'step') { if (!e.cw) chain = 0; return 0; }
    const tp = spos(e.slot);
    const dx = tp.x - p.x, dy = tp.y - p.y, m = Math.hypot(dx, dy) || 1;
    if (m > 1) { u.lx = 0; u.ly = 0; tw.push({ o: u, k: 'lx', from: 0, to: 0, peak: (dx / m) * 0.55, t0: now, dur: 220, ease: (q2) => Math.sin(q2 * Math.PI) }); tw.push({ o: u, k: 'ly', from: 0, to: 0, peak: (dy / m) * 0.55, t0: now, dur: 220, ease: (q2) => Math.sin(q2 * Math.PI) }); }
    addFx({ k: 'text', x: p.x, y: p.y - g.tr * 1.6, txt: e.name, col: e.hour ? P.goldL : P.cream, dur: 800, sz: 0.66 });
    let w = 150;
    if (e.hour) { A.hourStrike(); d.glow = 1; tween(d, 'glow', 0, 900); addFx({ k: 'pulse', slot: e.from, col: P.goldL, dur: 700 }); showBanner('정각', P.goldL, 900); }
    if (e.kind === 'skill' || e.hour) { cutin(u.kind, e.hour ? '정각 · ' + e.name : e.name); w = Math.max(w, 520); }
    say(def.name + ': ' + e.name + (e.hour ? ' (정각)' : ''));
    return w;
  }

  function playHit(e) {
    const u = du(e.id); if (!u) return 0;
    u.hp = e.hp; u.flash = 1; tween(u, 'flash', 0, 260);
    u.flashCol = u.side === 'hero' ? P.crimL : P.cream;
    u.jit = 1; tween(u, 'jit', 0, 260);
    const p = upos(u);
    const big = e.dmg >= 4;
    addFx({ k: 'text', x: p.x, y: p.y - g.tr * 0.2, txt: '-' + e.dmg, col: u.side === 'hero' ? P.crimL : P.cream, dur: 800, sz: big ? 1.25 : 0.95, rise: 1.6 });
    if (e.kind === 'shot') { const src = du(e.by); if (src) { const sp = upos(src); addFx({ k: 'line', x0: sp.x, y0: sp.y, x1: p.x, y1: p.y, col: src.side === 'hero' ? P.goldL : P.crimL, dur: 240 }); } A.shot(); }
    else if (e.kind === 'grasp') { addFx({ k: 'burst', x: p.x, y: p.y, col: P.lilac, dur: 360, r: g.tr * 1.7 }); }
    else if (e.kind === 'rot') { addFx({ k: 'burst', x: p.x, y: p.y, col: P.mint, dur: 320, r: g.tr * 1.5 }); }
    else if (e.kind === 'bump' || e.kind === 'ring' || e.kind === 'fall') { addFx({ k: 'burst', x: p.x, y: p.y, col: P.cream, dur: 300, r: g.tr * 1.6 }); }
    else { addFx({ k: 'slash', x: p.x, y: p.y, rot: Math.random() * 6, col: u.side === 'hero' ? P.crimL : P.cream, dur: 240, r: g.tr * (big ? 2.2 : 1.6) }); A.slash(chain); }
    if (u.side === 'hero') { A.hurt(); shake = Math.max(shake, 7 + e.dmg * 2); } else { A.hit(big); shake = Math.max(shake, 2 + e.dmg * 1.5); }
    shards(p.x, p.y, u.side === 'hero' ? P.crimL : P.cream, 3 + e.dmg);
    return 170 + (big ? 70 : 0);
  }

  function cutin(key, name) {
    if (B.fast || reduce) return;
    const el = $('cutin'); if (!el) return;
    el.querySelector('img').src = 'art/' + key + '.webp';
    el.querySelector('b').textContent = name;
    el.classList.remove('on'); void el.offsetWidth; el.classList.add('on');
  }

  /* ---------- 차례 ---------- */
  function pump() {
    if (wait > 0) return;
    let guard = 0;
    while (q.length && wait <= 0 && guard++ < 5000) { wait = T(play(q.shift())); }
    if (!q.length && wait <= 0) settle();
  }

  function settle() {
    if (ended) return;
    if (s.phase === 'await') {
      if (!L) {
        L = E.legal(s); d.active = s.active; mode = 'strike'; sel = null; pv = null; insp = null; hk = null;
        th = summarize(E.threats(s));
        A.turn();
        const u = E.unit(s, s.active);
        if (artP) artP.set('art/' + u.kind + '.webp');
        tipText = (hooks.onTurn && hooks.onTurn(s, L, th)) || '';
        renderPanel(); updateBar();
      }
    } else if (s.phase === 'won' || s.phase === 'lost') {
      ended = true; L = null; renderPanel();
      const won = s.phase === 'won';
      if (won) A.win(); else A.lose();
      showBanner(won ? (s.boss ? '손가락이 펴졌다' : '한 시간이 풀렸다') : (s.age >= E.AGE_MAX ? '아이들이 재가 되었다' : '바늘이 멈췄다'), won ? P.goldL : P.crimL, 1800);
      setTimeout(() => { if (onEnd) onEnd(s); }, T(1700));
    }
  }

  // 예고를 칸별·유닛별로 묶는다
  function summarize(list) {
    const bySlot = {}, byId = {};
    list.forEach((x) => { byId[x.id] = (byId[x.id] || 0) + x.dmg; });
    list.forEach((x) => { bySlot[x.slot] = (bySlot[x.slot] || 0) + x.dmg; });
    return { bySlot, byId, list };
  }

  function choose(a) {
    if (!L || q.length || wait > 0) return;
    if (a.type === 'wait') { sel = { type: 'wait' }; }
    else sel = a;
    insp = null;
    const f = E.forecast(s, sel);
    if (!f) { sel = null; pv = null; A.deny(); renderPanel(); return; }
    const nowHits = {}, dies = {};
    f.now.forEach((e) => { if (e.t === 'hit') nowHits[e.id] = (nowHits[e.id] || 0) + e.dmg; if (e.t === 'die') dies[e.id] = true; });
    const later = [], fall = {};
    let ticks = 0, baton = 0; const laterDies = {};
    let hwait = 0;
    f.now.forEach((e) => { if (e.t === 'turn' && e.baton) baton = e.id; if (e.t === 'hack') hwait = e.wait; });
    f.later.forEach((e) => {
      if (e.t === 'tick') ticks++;
      if (e.t === 'hit') { const src = E.unit(s, e.by); if (!(src && src.side === 'hero')) later.push({ slot: e.slot, dmg: e.dmg, ticks, by: e.by, id: e.id }); else if (e.kind === 'fall') fall[e.id] = (fall[e.id] || 0) + e.dmg; }
      if (e.t === 'die') laterDies[e.id] = true;
    });
    pv = { fall, area: sel.type === 'wait' ? [] : sel.type === 'hack' ? [sel.slot] : E.areaOf(s, sel), nowHits, dies, later: summarize(later), laterDies, again: sel.type === 'hack' ? 0 : againAfter(f), baton, hwait };
    A.select(); renderPanel();
  }
  // 이 수를 두면 바늘이 몇 똑딱 뒤에 다시 닿는가 (0이면 이번 바퀴엔 다시 안 닿는다)
  function againAfter(f) {
    const me = s.active; let pos = E.unit(s, me).pos, hand = s.hand, changed = false;
    f.now.forEach((e) => {
      if (e.t === 'move' && e.id === me) { pos = e.to; changed = true; }
      if (e.t === 'swap' && (e.a === me || e.b === me)) { pos = e.a === me ? e.pb : e.pa; changed = true; }
      if (e.t === 'rewind') { hand = e.to; changed = true; }
      if (e.t === 'die' && e.id === me) changed = false;
    });
    const dd = E.mod(pos - hand);
    return changed && dd >= 1 && dd <= 5 ? dd : 0;
  }

  function confirm(rc) {
    if (!L || !sel) return;
    if (rc === true && !(L.rc && sel.type !== 'wait' && sel.type !== 'hack')) { A.deny(); return; }
    const a = rc === true ? Object.assign({ rc: true }, sel) : sel;
    const n0 = s.log.length;
    const snap = (s.undoLeft || 0) > 0 ? E.clone(s) : null;
    if (!E.act(s, a)) { A.deny(); return; }
    if (snap) { snap.log = []; undoSnap = snap; }
    E.advance(s);
    q = q.concat(s.log.slice(n0));
    L = null; sel = null; pv = null; th = null; insp = null; tipText = ''; chain = a.type === 'wait' ? 0 : chain;
    renderPanel();
    if (hooks.onAct) hooks.onAct(a);
    if (B.fast) { let guard = 0; while (q.length && guard++ < 5000) play(q.shift()); wait = 0; settle(); }
  }
  function cancel() { sel = null; pv = null; insp = null; renderPanel(); }
  // 무르기: 전투마다 한 번, 방금 둔 수를 두기 전으로 되돌린다. 규칙이 전부 정해져 있어서 되돌려도 새로 알게 되는 것은 없다.
  function undo() {
    if (!L || !undoSnap || q.length || wait > 0) { A.deny(); return; }
    A.init();
    const snap = undoSnap, left = (s.undoLeft || 0) - 1;
    undoSnap = null;
    Object.keys(s).forEach((k) => { delete s[k]; }); Object.assign(s, snap); s.undoLeft = left; s.log = [];
    q = []; fx = []; tw = []; L = null; sel = null; pv = null; th = null; insp = null; chain = 0; tipText = '';
    mirror(); A.rewind(); showBanner('한 수 물렀다', P.sky, 800); updateBar();
    settle();
  }
  // 그 칸을 누르면 무엇을 하는가: 아군이 선 칸은 자리 바꿈이 먼저다(엇베기는 적 쪽 칸을 눌러 쓴다).
  function typeFor(slot) {
    if (L.step.swaps.indexOf(slot) >= 0) return 'step';
    if (L.strike.targets.indexOf(slot) >= 0) return 'strike';
    return L.step.targets.indexOf(slot) >= 0 ? 'step' : null;
  }

  function tapSlot(slot) {
    if (!L || q.length || wait > 0) { return; }
    A.init();
    if (sel && sel.type !== 'wait' && pv && (sel.slot === slot || pv.area.indexOf(slot) >= 0)) { confirm(); return; }
    const u = E.unitAt(s, slot);
    if (mode === 'hack') { const h = hackOf(hk); if (h && h.ok && h.targets.indexOf(slot) >= 0) { choose({ type: 'hack', k: hk, slot }); return; } }
    if (mode === 'skill' && L.skill.ready && L.skill.targets.indexOf(slot) >= 0) { choose({ type: 'skill', slot }); return; }
    if (mode === 'strike') { const ty = typeFor(slot); if (ty) { choose({ type: ty, slot }); return; } }
    if (u) { sel = null; pv = null; insp = u.id; A.ui(); renderPanel(); return; }
    cancel();
  }
  const hackOf = (k) => (L && L.hack ? L.hack.find((h) => h.k === k) : null);
  function setHack(k) { const h = hackOf(k); if (!h) return; A.init(); if (!h.ok) { A.deny(); return; } A.ui(); hk = k; sel = null; pv = null; insp = null; renderPanel(); }
  function setMode(m) {
    if (!L) return;
    A.init(); A.ui();
    if (m === 'hack') { // 해킹 고르기를 열고 닫는다
      if (!L.hack) return;
      if (mode === 'hack') { mode = 'strike'; hk = null; } else { mode = 'hack'; const first = L.hack.find((h) => h.ok); hk = first ? first.k : null; }
      sel = null; pv = null; insp = null; renderPanel(); return;
    }
    hk = null;
    if (m === 'wait') { mode = 'strike'; choose({ type: 'wait' }); return; }
    if (m === 'skill' && !L.skill.ready) { A.deny(); return; }
    mode = m; sel = null; pv = null; insp = null;
    if (m === 'skill') {
      const def = C.heroes[E.unit(s, s.active).kind];
      const t = L.skill.targets;
      // 고를 것이 없는 기술은 바로 미리 보기로
      if (t.length && (def.skill.area(s, E.unit(s, s.active), t[0]).length === t.length || t.length === 1)) { choose({ type: 'skill', slot: t[0] }); return; }
      if (!t.length) { A.deny(); mode = 'strike'; lastSay = '지금은 닿는 곳이 없다.'; }
    }
    renderPanel();
  }

  /* ---------- 아래 판 ---------- */
  function hpPips(hp, max) { let h = ''; for (let i = 0; i < max; i++) h += '<i class="' + (i < hp ? 'on' : '') + '"></i>'; return '<span class="pips">' + h + '</span>'; }
  function esc(t) { return String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }

  function previewText() {
    const out = [];
    const u = E.unit(s, s.active);
    if (sel.type === 'hack') {
      const o = E.unitAt(s, sel.slot), def = C.hacks[sel.k], due = E.mod(o.pos - s.hand) || 12;
      out.push('<b class="mint">' + def.name + '</b> → ' + o.name + ' · <b>' + pv.hwait + '똑딱 뒤</b> 켜진다. ' + def.text);
      if (sel.k === 'turn' && pv.hwait > due) out.push('<span class="warn">그 적의 차례(' + due + '똑딱 뒤)가 먼저 온다. 그다음 차례에 듣는다.</span>');
    }
    else if (sel.type === 'wait') out.push('기다린다. 바늘이 지나간다. <span class="dim">태엽이 조금 풀린다.</span>');
    else if (sel.type === 'step' && E.unitAt(s, sel.slot)) {
      const o = E.unitAt(s, sel.slot), cw = E.delta(u.pos, sel.slot) > 0;
      out.push('<b>' + josa(o.name, '과', '와') + ' 자리를 바꾼다.</b> ' + (pv.baton ? josa(o.name, '이', '가') + ' 이 칸에서 <b>바로 움직인다</b>.' : josa(o.name, '은', '는') + ' 이번 똑딱엔 이미 움직였다.')
        + ' ' + josa(u.name, '은', '는') + (cw ? ' 다음 칸에서 <b>한 번 더</b> 움직인다.' : ' 바늘 뒤에 남는다.'));
    } else if (sel.type === 'step') {
      const cw = E.delta(u.pos, sel.slot) > 0;
      out.push(cw ? '시계 방향으로 한 칸. 바늘이 곧 다시 닿아 <b>한 번 더</b> 움직인다.' : (u.backstep ? '거슬러 한 칸. <b>거꾸로 신</b> 덕에 바늘이 다시 닿는다.' : '거슬러 한 칸. 바늘 뒤에 남아 <b>이번 바퀴 차례는 끝난다</b>.'));
    } else {
      const def = C.heroes[u.kind][sel.type];
      const hits = Object.keys(pv.nowHits).map((id) => { const x = E.unit(s, +id); return (x.side === 'hero' ? '<em>' + x.name + '</em>' : x.name) + ' ' + pv.nowHits[id] + (pv.dies[id] ? ' · 쓰러짐' : ''); });
      const falls = Object.keys(pv.fall).map((id) => { const x = E.unit(s, +id); return (x.side === 'hero' ? '<em>' + x.name + '</em>' : x.name) + ' ' + pv.fall[id] + (pv.laterDies[id] ? ' · 쓰러짐' : ''); });
      out.push('<b>' + def.name + '</b>' + (L.hour ? ' <span class="hr">정각</span>' : '') + (hits.length ? ' → ' + hits.join(', ') : (u.kind === 'jaturi' && sel.type === 'skill' ? ' → 바늘이 닿으면 ' + (falls.length ? falls.join(', ') : '빈칸에 떨어진다') : '')));
      if (pv.baton) { const o = E.unit(s, pv.baton); out.push('바늘 칸에 들어온 <b>' + josa(o.name, '이', '가') + ' 바로 움직인다</b>.'); }
      if (pv.again) out.push(pv.again === 1 ? '바늘이 곧 다시 닿아 <b>한 번 더</b> 움직인다.' : pv.again + '똑딱 뒤 바늘이 다시 닿는다.');
    }
    const tot = Object.keys(pv.later.byId).reduce((a, id) => { const x = E.unit(s, +id); return a + (x && x.side === 'hero' ? pv.later.byId[id] : 0); }, 0);
    const down = Object.keys(pv.laterDies).filter((id) => { const x = E.unit(s, +id); return x && x.side === 'hero'; }).length;
    out.push(tot ? '<span class="warn">그 뒤 한 바퀴: 아군 피해 ' + tot + (down ? ', ' + down + '명 쓰러짐' : '') + '</span>' : '<span class="safe">그 뒤 한 바퀴: 아군 피해 없음</span>');
    return out.join('<br>');
  }

  function inspectText(u) {
    if (u.side === 'hero') {
      const def = C.heroes[u.kind];
      return '<b>' + def.name + '</b> · ' + (def.rank === 'S' ? 'S급 · ' : '') + def.title + ' · 체력 ' + u.hp + '/' + u.max + '<br>' + def.strike.name + ': ' + def.strike.short + '<br>' + def.skill.name + ': ' + def.skill.short + ' · <b>' + atText(u.at) + '</b>에 돌아온다' + (u.cd > 0 ? ' (지금은 쉬는 중)' : '');
    }
    const def = C.enemies[u.kind]; const it = u.intent || {};
    const dd = E.mod(u.pos - s.hand) || 12;
    const hx = (u.hx || []).map((h) => C.hacks[h.k].name + (h.on > s.tick ? '(' + (h.on - s.tick) + '똑딱 뒤 켜짐)' : '')).join(', ');
    const turned = E.hackedTurn(s, u), tgt = turned ? E.hackTarget(s, u) : null;
    return '<b>' + def.name + '</b> · 체력 ' + u.hp + '/' + u.max + (u.stun ? ' · 멈춤' : '') + (hx ? ' · <span class="mint">' + hx + '</span>' : '') + '<br>' + def.lore + '<br>' + (turned ? '<span class="mint">' + dd + '똑딱 뒤 오작동: ' + (tgt ? josa(tgt.name, '을', '를') + ' 친다.' : '칠 것이 없다.') + '</span>' : '<span class="warn">' + dd + '똑딱 뒤 ' + (it.name || '') + ': ' + (it.text || '') + '</span>');
  }

  // 기술이 돌아오는 시각을 글로
  const atText = (at) => (at || []).map((sl) => D.ROMAN[sl] + '시').join('·');
  // 쓴 기술이 몇 똑딱 뒤에 돌아오는가 (되감겨 다시 지나는 칸은 세지 않는다)
  function ticksToMark(u) {
    for (let k = 1; k <= 24; k++) if (s.prog + k > s.peak && u.at.indexOf(E.mod(s.hand + k)) >= 0) return k;
    return 12;
  }
  // 태엽 게이지: 절반에 눈금이 있다. 절반이 넘으면 끊을 수 있다.
  function tensHtml(u) {
    const ten = d ? Math.round(d.ten) : 0, hack = L && L.hack;
    return '<div class="tens' + (ten >= E.RC_COST ? ' can' : '') + '" id="tens"><span class="tl">태엽</span><div class="tb"><i id="ten-f" style="width:' + ten + '%"></i><em></em></div><span class="tn" id="ten-n">' + ten + '</span>'
      + (hack ? '<button type="button" data-m="hack" class="hkb' + (mode === 'hack' ? ' on' : '') + '">해킹</button>' : '') + '</div>';
  }
  function syncTen() {
    const f = $('ten-f'); if (!f) return;
    const ten = Math.round(d.ten);
    f.style.width = ten + '%'; $('ten-n').textContent = ten; $('tens').classList.toggle('can', ten >= E.RC_COST);
  }
  function renderPanel() {
    const el = $('panel'); if (!el) return;
    if (!s) { el.innerHTML = ''; return; }
    if (!L) {
      el.className = 'panel idle';
      el.innerHTML = '<div class="who"><div class="nm"><b class="dim">똑, 딱.</b></div></div>' + tensHtml() + '<div class="say">' + esc(lastSay || '') + '</div>';
      syncUndo();
      return;
    }
    const u = E.unit(s, s.active), def = C.heroes[u.kind];
    const inc = th && th.byId[u.id];
    let h = '<div class="who"><img class="face" src="art/' + u.kind + '-face.webp" alt=""><div class="nm"><b>' + def.name + '</b><span>' + (def.rank === 'S' ? '<i class="rk">S</i>' : '') + def.title + '</span>' + hpPips(u.hp, u.max) + '</div>';
    h += '<div class="flags">' + (L.hour ? '<span class="flag hr">정각 · 피해 ' + (E.has(s, 'lume') ? 3 : 2) + '배</span>' : '') + (inc ? '<span class="flag warn">한 바퀴 안에 -' + inc + '</span>' : '') + '</div></div>';
    const noStrike = !L.strike.targets.length;
    h += tensHtml(u);
    h += '<div class="acts">';
    h += '<button type="button" data-m="strike" class="act' + (mode === 'strike' && (!sel || sel.type !== 'wait') ? ' on' : '') + '"><b>' + def.strike.name + '</b><small>' + (noStrike ? '닿는 적이 없다 · 옆 칸을 눌러 걷기' : def.strike.short) + '</small></button>';
    h += '<button type="button" data-m="skill" class="act skill' + (mode === 'skill' ? ' on' : '') + (L.skill.ready ? '' : ' off') + '"><b>' + def.skill.name + ' <i class="at">' + atText(u.at) + '</i></b><small>' + (L.skill.ready ? def.skill.short : atText(u.at) + '에 돌아온다 · ' + ticksToMark(u) + '똑딱 뒤') + '</small></button>';
    h += '<button type="button" data-m="wait" class="act wait' + (sel && sel.type === 'wait' ? ' on' : '') + '"><b>기다림</b></button>';
    h += '</div>';
    if (sel && pv) {
      const canRc = L.rc && sel.type !== 'wait' && sel.type !== 'hack';
      h += '<div class="say pv"><p>' + previewText() + '</p><div class="cf"><button type="button" id="b-ok" class="btn gold">' + (sel.type === 'hack' ? '건다' : '확정') + '</button>'
        + (canRc ? '<button type="button" id="b-rc" class="btn rc" aria-label="끊기: 태엽 절반을 쓰고, 이 수를 둔 자리에서 한 번 더 움직인다">끊기</button>' : '') + '<button type="button" id="b-no" class="btn ghost">취소</button></div></div>';
    } else if (mode === 'hack' && L.hack) {
      h += '<div class="hx">' + L.hack.map((x) => { const hd = C.hacks[x.k]; return '<button type="button" data-h="' + x.k + '" class="hkc' + (hk === x.k ? ' on' : '') + (x.ok ? '' : ' off') + '"><b>' + hd.name + ' <i>' + hd.cost + '</i></b><small>' + hd.short + '</small></button>'; }).join('') + '</div>'
        + '<p class="hxn">' + (hk ? '빛나는 적을 눌러 건다. 차례는 쓰지 않는다.' : '태엽이 모자라다.') + '</p>';
    } else if (insp != null && E.unit(s, insp)) {
      h += '<div class="say"><p>' + inspectText(E.unit(s, insp)) + '</p></div>';
    } else {
      const tip = mode === 'skill' ? def.skill.desc + ' ' + atText(u.at) + '에 돌아온다.' : (noStrike ? '빛나는 옆 칸을 눌러 걷는다. 시계 방향(금빛)이면 곧 한 번 더 움직인다. 아군이 선 칸이면 자리를 바꾼다.' : '빛나는 칸을 눌러 수를 고른다. 같은 칸을 한 번 더 누르면 둔다.');
      h += tipText ? '<div class="say tip"><p>' + esc(tipText) + '</p></div>' : '<div class="say"><p class="dim">' + esc(tip) + '</p></div>';
    }
    el.className = 'panel';
    el.innerHTML = h;
    syncUndo();
  }
  function syncUndo() { const b = $('b-undo'); if (!b || !s) return; b.disabled = !(L && undoSnap); b.classList.toggle('spent', !(s.undoLeft > 0) && !undoSnap); }

  function updateBar() {
    if (!s || !enc) return;
    const left = E.mod(d.graspAt - Math.round(d.hour));
    $('b-rot').textContent = d.rot + '바퀴째';
    const gEl = $('b-grasp');
    // 다음 단계가 무엇인지 늘 적어 둔다
    gEl.textContent = !d.graspClosed ? '손아귀까지 ' + left + '바퀴' : d.age >= 2 ? '늙었다 · 다음 바퀴에 재가 된다' : '손아귀 닫힘 · 다음 바퀴에 늙는다';
    gEl.className = 'grasp' + (d.graspClosed ? ' closed' : left <= 1 ? ' near' : '');
    let h = '';
    (s.events || []).forEach((e) => {
      if (e.rot <= d.rot) return;
      const def = C.quirks[e.k], near = e.rot === d.rot + 1;
      h += '<button type="button" class="chip' + (near ? ' near' : '') + '" data-tip="' + esc(def.text(e)) + '">' + (near ? '다음 바퀴' : e.rot + '바퀴째') + ' · ' + def.name + '</button>';
    });
    if (s.quest) {
      const def = C.quests[s.quest.k], st = d.quest || 'open';
      h += '<button type="button" class="chip q ' + st + '" data-tip="' + esc('부탁: ' + def.name(s.quest) + '. ' + (st === 'done' ? '들어주었다.' : st === 'failed' ? '틀어졌다.' : '아직 열려 있다.')) + '">' + (st === 'done' ? '✓ ' : st === 'failed' ? '✕ ' : '부탁 · ') + def.name(s.quest) + '</button>';
    }
    const cEl = $('b-chips'); if (cEl && cEl.dataset.h !== h) { cEl.dataset.h = h; cEl.innerHTML = h; }
  }

  /* ---------- 그리기 ---------- */
  function draw() {
    const S = g.S;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, S, S);
    ctx.save();
    if (shake > 0.3 && !reduce) ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
    const units = Object.values(d.units);
    D.base(ctx, g, theme, now);
    // 손가락은 테를 넘어 들어온다
    units.forEach((u) => { if (u.kin === 'hand' && (u.alive || now - u.dead < 500)) D.fingerBody(ctx, g, u.a, u.alive ? easeOut(Math.min(1, Math.max(0, (now - u.born) / 600))) : 1 - (now - u.dead) / 500, u.alive ? 1 : Math.max(0, 1 - (now - u.dead) / 500)); });
    if (d.tint > 0) { ctx.globalAlpha = d.tint * 0.35; D.ringArc(ctx, g.cx, g.cy, g.R * 0.63, g.R * 0.955, 0, D.TAU, P.plum); ctx.globalAlpha = 1; }
    if (d.freeze > 0) { ctx.globalAlpha = d.freeze * 0.32; D.disc(ctx, g.cx, g.cy, g.R * 0.955, d.freezeCol); ctx.globalAlpha = 1; } // 끊긴 순간, 문자판이 한 박 물든다
    // 제 시각: 테 바깥의 얼굴들
    const seen = {};
    units.forEach((u) => {
      if (u.side !== 'hero' || !u.alive || !u.at) return;
      u.at.forEach((sl) => { const n = (seen[sl] = (seen[sl] || 0) + 1); D.hourMark(ctx, g, sl + (sl === d.graspAt ? 0.3 : 0) + (n - 1) * 0.24, imgs[u.kind], { spent: u.cd > 0, t: now }); });
    });

    // 정각 자리
    const hp = spos(d.hour);
    const pul = 0.5 + Math.sin(now * 0.004) * 0.5;
    ctx.save(); ctx.globalAlpha = d.hourSpent ? 0.22 : 0.5 + pul * 0.3 + d.glow * 0.2;
    ctx.beginPath(); ctx.arc(hp.x, hp.y, g.tr * (1.34 + d.glow * 0.3), 0, D.TAU); ctx.lineWidth = Math.max(1.5, g.tr * 0.08); ctx.strokeStyle = P.goldL; ctx.setLineDash([g.tr * 0.22, g.tr * 0.16]); ctx.lineDashOffset = -now * 0.01; ctx.stroke();
    ctx.restore();
    D.graspMark(ctx, g, d.graspAt, d.graspClosed, now);

    // 빈칸과 고를 수 있는 칸
    const idle = L && !q.length && wait <= 0;
    for (let sl = 0; sl < 12; sl++) { if (!duAt(sl)) D.socket(ctx, g, sl, theme); }
    if (idle) drawTargets(pul);

    // 적의 수
    const hot = (pv ? pv.later : th) || { byId: {}, bySlot: {}, list: [] };
    units.forEach((u) => {
      if (!u.alive || u.side !== 'enemy' || !u.intent || u.stun > 0) return;
      const it = u.intent; let slots = [];
      if (it.k === 'hit') slots = it.offs.map((o) => E.mod(u.pos + o));
      else if (it.k === 'shot') slots = [it.slot];
      else if (it.k === 'pull') { const o = d.units[it.target]; if (o && o.alive) slots = [o.pos]; }
      const focus = insp === u.id;
      const su = E.unit(s, u.id);
      if (su && su.alive && E.hackedTurn(s, su)) { // 오작동: 제 편을 가리킨다
        const o = E.hackTarget(s, su), od = o && du(o.id);
        if (od && od.alive) D.intentLine(ctx, g, u.a, od.pos, 0.9, true, P.mint);
        return;
      }
      if (it.k === 'move') { // 곧 움직일 방향
        const p = spos(u.a + it.dir * 0.5, g.rt); ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.a + (it.dir > 0 ? Math.PI / 2 : -Math.PI / 2));
        ctx.globalAlpha = 0.85; const w = g.tr * 0.26; D.poly(ctx, [-w * 0.5, -w, w * 0.7, 0, -w * 0.5, w], P.crimL); ctx.restore();
      }
      slots.forEach((sl) => { const o = duAt(sl); const strong = focus || (o && o.side === 'hero'); D.intentLine(ctx, g, u.a, sl, focus ? 1 : strong ? 0.8 : 0.3, strong); });
    });

    D.shortHand(ctx, g, d.hour, theme);
    D.longHand(ctx, g, d.hand + (d.jolt || 0), theme, now, d.glow);
    D.hub(ctx, g, theme);

    if (d.snag != null) {
      const p = spos(d.snag, g.R * 0.6);
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.a + Math.PI);
      [-1, 0, 1].forEach((k) => { ctx.save(); ctx.rotate(k * 0.5); D.poly(ctx, [g.tr * 0.2, -g.tr * 0.14, g.tr * 1.2, -g.tr * 0.08, g.tr * 1.35, 0, g.tr * 1.2, g.tr * 0.08, g.tr * 0.2, g.tr * 0.14], P.lilac); ctx.restore(); });
      ctx.restore();
    }

    // 토큰
    units.sort((a, b) => (a.id === d.active ? 1 : 0) - (b.id === d.active ? 1 : 0));
    units.forEach((u) => {
      if (!u.alive) return;
      const appear = Math.min(1, Math.max(0, (now - u.born) / 260));
      if (appear <= 0) return;
      const p = upos(u);
      const act = u.id === d.active;
      const sc = (0.5 + 0.5 * easeBack(appear)) * (1 + u.pulse) * (act && idle ? 1.12 : 1);
      if (act) { ctx.save(); ctx.globalAlpha = 0.55 + pul * 0.35; ctx.beginPath(); ctx.arc(p.x, p.y, g.tr * sc * 1.36, 0, D.TAU); ctx.lineWidth = Math.max(1.5, g.tr * 0.07); ctx.strokeStyle = u.side === 'hero' ? P.cream : P.crimL; ctx.stroke(); ctx.restore(); }
      u.scale = sc;
      const inc = idle && u.side === 'hero' ? hot.byId[u.id] : 0;
      D.token(ctx, g, u, tq, imgs[u.kind], { x: p.x, y: p.y, danger: inc > 0, active: act && idle, age: u.side === 'hero' ? d.age : 0, still: reduce });
      // 걸린 해킹: 켜진 것은 찬 마름모, 올라가는 중인 것은 빈 마름모
      if (u.side === 'enemy' && u.hx && u.hx.length) u.hx.forEach((hh, i) => {
        const z = g.tr * 0.17, on = hh.on <= d.tick;
        ctx.save(); ctx.translate(p.x - g.tr * 0.7 + i * g.tr * 0.46, p.y - g.tr * 1.2); ctx.rotate(Math.PI / 4);
        ctx.fillStyle = P.ink; ctx.fillRect(-z * 1.35, -z * 1.35, z * 2.7, z * 2.7);
        if (on) { ctx.fillStyle = P.mint; ctx.fillRect(-z, -z, z * 2, z * 2); }
        else { ctx.globalAlpha = 0.45 + pul * 0.55; ctx.strokeStyle = P.mint; ctx.lineWidth = 1.5; ctx.strokeRect(-z, -z, z * 2, z * 2); }
        ctx.restore();
      });
    });
    if (idle && !sel && mode === 'strike') drawSwapMarks(pul);
    // 자리를 바꾸면 누가 먼저 움직이는가
    if (idle && sel && sel.type === 'step' && pv && duAt(sel.slot)) {
      const me = du(s.active), o = duAt(sel.slot), pm = upos(me), po = upos(o);
      if (pv.baton) D.label(ctx, po.x, po.y - g.tr * 1.75, '먼저', g.tr * 0.56, P.goldL);
      if (pv.again) D.label(ctx, pm.x, pm.y - g.tr * 1.75, '다음', g.tr * 0.56, P.cream);
    }

    // 하늘의 칼
    d.marks.forEach((m) => { const p = spos(m.slot, g.rt); const k = Math.min(1, (now - m.t0) / 300); D.skySword(ctx, p.x, p.y - g.tr * (1.2 + (1 - k) * 2), g.tr * 0.62, now, 0); });

    // 예고 딱지
    if (idle) {
      Object.keys(hot.bySlot).forEach((k) => {
        const sl = +k, o = duAt(sl);
        if (o && o.side === 'enemy' && !(pv && pv.nowHits[o.id])) { const p = spos(sl, g.rt - g.tr * 1.42); D.badge(ctx, p.x, p.y, g.tr * 0.26, String(hot.bySlot[k]), 'rgba(110,18,38,0.9)', P.crimL); return; }
        const p = spos(sl, g.rt - g.tr * 1.42);
        D.badge(ctx, p.x, p.y, g.tr * (o ? 0.36 : 0.26), String(hot.bySlot[k]), o ? P.crim : 'rgba(110,18,38,0.9)', o ? P.cream : P.crimL);
      });
      if (pv) Object.keys(pv.nowHits).forEach((id) => { const u = d.units[id]; if (!u || !u.alive) return; const p = upos(u); D.label(ctx, p.x, p.y - g.tr * 1.5, (pv.dies[id] ? '✕ ' : '') + '-' + pv.nowHits[id], g.tr * 0.72, u.side === 'hero' ? P.crimL : P.goldL); });
    }

    drawFx();
    ctx.restore();
    drawBanner();
  }

  function drawTargets(pul) {
    const u = E.unit(s, s.active); if (!u) return;
    const ring = (sl, col, w, r) => { const p = spos(sl); ctx.beginPath(); ctx.arc(p.x, p.y, g.tr * (r || 1.36), 0, D.TAU); ctx.lineWidth = w; ctx.strokeStyle = col; ctx.stroke(); };
    const fill = (sl, col, a) => { const p = spos(sl); ctx.save(); ctx.globalAlpha = a; D.disc(ctx, p.x, p.y, g.tr * 1.3, col); ctx.restore(); };
    if (sel && pv) {
      const pc = sel.type === 'hack' ? P.mint : sel.type === 'skill' ? P.lilac : P.goldL;
      pv.area.forEach((sl) => { fill(sl, pc, 0.2 + pul * 0.12); ring(sl, pc, 2.5); });
      return;
    }
    if (mode === 'hack') { const hh = hackOf(hk); if (hh && hh.ok) hh.targets.forEach((sl) => { fill(sl, P.mint, 0.1 + pul * 0.08); ring(sl, P.mint, 2); }); return; }
    if (mode === 'skill') { L.skill.targets.forEach((sl) => { fill(sl, P.lilac, 0.1 + pul * 0.08); ring(sl, P.lilac, 2); }); return; }
    L.strike.targets.forEach((sl) => { if (L.step.swaps.indexOf(sl) >= 0) return; if (!duAt(sl)) { ring(sl, 'rgba(255,217,138,0.5)', 1.5, 1.0); return; } fill(sl, P.goldL, 0.08 + pul * 0.1); ring(sl, P.goldL, 2.5); });
    L.step.targets.forEach((sl) => {
      if (duAt(sl)) { ring(sl, 'rgba(255,217,138,0.75)', 2, 1.42); return; } // 아군이 선 칸: 자리 바꿈 (표시는 토큰 위에 따로 그린다)
      const cw = E.delta(u.pos, sl) > 0; const p = spos(sl);
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.a + (cw ? Math.PI / 2 : -Math.PI / 2));
      ctx.globalAlpha = cw ? 0.75 + pul * 0.25 : 0.4;
      const c = cw ? P.goldL : P.gold, w = g.tr * 0.36, sh = cw ? Math.sin(now * 0.008) * g.tr * 0.08 : 0;
      [-0.42, 0.08].forEach((o) => { const x = o * g.tr + sh; D.poly(ctx, [x, -w, x + w * 0.9, 0, x, w, x - w * 0.32, w, x + w * 0.5, 0, x - w * 0.32, -w], c); });
      ctx.restore();
      ring(sl, cw ? 'rgba(255,217,138,0.6)' : 'rgba(233,165,60,0.25)', 1.5, 1.0);
    });
  }

  // 자리 바꿈 표시: 나와 아군 사이, 토큰 위에 엇갈린 화살 둘
  function drawSwapMarks(pul) {
    const u = E.unit(s, s.active); if (!u) return;
    L.step.swaps.forEach((sl) => {
      const m = spos(u.pos + E.delta(u.pos, sl) * 0.5, g.rt), w = g.tr * 0.2;
      ctx.save(); ctx.translate(m.x, m.y); ctx.rotate(m.a + Math.PI / 2);
      D.disc(ctx, 0, 0, g.tr * 0.46, P.ink);
      ctx.beginPath(); ctx.arc(0, 0, g.tr * 0.46, 0, D.TAU); ctx.lineWidth = 1.5; ctx.strokeStyle = P.goldL; ctx.stroke();
      ctx.globalAlpha = 0.8 + pul * 0.2;
      [1, -1].forEach((k) => { const y = k * w * 0.62; D.poly(ctx, [-k * w * 1.3, y - w * 0.18, k * w * 0.4, y - w * 0.18, k * w * 0.4, y - w * 0.55, k * w * 1.4, y, k * w * 0.4, y + w * 0.55, k * w * 0.4, y + w * 0.18, -k * w * 1.3, y + w * 0.18], P.goldL); });
      ctx.restore();
    });
  }

  function drawFx() {
    fx = fx.filter((f) => now - f.t0 < f.dur + (f.at || 0));
    fx.forEach((f) => {
      const el = now - f.t0 - (f.at || 0); if (el < 0) return;
      const p = Math.min(1, el / f.dur);
      ctx.save();
      if (f.k === 'text') { D.label(ctx, f.x, f.y - p * g.tr * (f.rise || 0.8), f.txt, g.tr * (f.sz || 0.7) * (1 + (1 - Math.min(1, p * 5)) * 0.5), f.col, 1 - Math.pow(p, 3)); }
      else if (f.k === 'slash') {
        ctx.translate(f.x, f.y); ctx.rotate(f.rot + p * 0.5); ctx.globalAlpha = 1 - p;
        ctx.beginPath(); ctx.arc(0, 0, f.r, -1.1, 1.1); ctx.arc(-f.r * 0.35 * (1 - p * 0.5), 0, f.r * 1.05, 0.95, -0.95, true); ctx.closePath(); ctx.fillStyle = f.col; ctx.fill();
      } else if (f.k === 'burst') { ctx.globalAlpha = 1 - p; D.star4(ctx, f.x, f.y, f.r * (0.3 + easeOut(p) * 0.7), f.col, 0.4); }
      else if (f.k === 'wave') { ctx.globalAlpha = (1 - p) * 0.8; ctx.beginPath(); ctx.arc(f.x, f.y, f.r * easeOut(p), 0, D.TAU); ctx.lineWidth = g.tr * 0.3 * (1 - p) + 1; ctx.strokeStyle = f.col; ctx.stroke(); }
      else if (f.k === 'pulse') { const q2 = spos(f.slot); ctx.globalAlpha = (1 - p) * 0.9; ctx.beginPath(); ctx.arc(q2.x, q2.y, g.tr * (1 + easeOut(p) * 1.4), 0, D.TAU); ctx.lineWidth = 3 * (1 - p) + 1; ctx.strokeStyle = f.col; ctx.stroke(); }
      else if (f.k === 'line') { ctx.globalAlpha = 1 - p; ctx.beginPath(); ctx.moveTo(f.x0 + (f.x1 - f.x0) * p * 0.6, f.y0 + (f.y1 - f.y0) * p * 0.6); ctx.lineTo(f.x1, f.y1); ctx.lineWidth = 3 * (1 - p) + 1; ctx.strokeStyle = f.col; ctx.stroke(); }
      else if (f.k === 'shard') { ctx.globalAlpha = 1 - p; ctx.translate(f.x + f.vx * el, f.y + f.vy * el + 0.0003 * el * el); ctx.rotate(f.rot + el * 0.008); D.poly(ctx, [-f.sz, f.sz * 0.6, f.sz, f.sz * 0.3, 0, -f.sz], f.col); }
      else if (f.k === 'drop') { D.skySword(ctx, f.x, f.y - g.tr * 3 * (1 - p * p), g.tr * 0.8, now, p); }
      else if (f.k === 'trail') { const u = d.units[f.id]; if (u) { const q2 = upos(u); ctx.globalAlpha = (1 - p) * 0.5; D.disc(ctx, q2.x, q2.y, g.tr * 1.25, P.cream); } }
      ctx.restore();
    });
  }

  function drawBanner() {
    if (!banner) return;
    const p = (now - banner.t0) / banner.dur;
    if (p >= 1) { banner = null; return; }
    const a = p < 0.12 ? p / 0.12 : p > 0.75 ? (1 - p) / 0.25 : 1;
    ctx.save(); ctx.globalAlpha = a * 0.82; ctx.fillStyle = '#000'; ctx.fillRect(0, g.cy - g.R * 0.13, g.S, g.R * 0.26);
    ctx.globalAlpha = a; ctx.fillStyle = banner.col; ctx.fillRect(0, g.cy - g.R * 0.13, g.S, 1); ctx.fillRect(0, g.cy + g.R * 0.13, g.S, 1);
    ctx.font = `400 ${Math.round(g.R * 0.15)}px "Song Myung", "Nanum Myeongjo", serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(banner.txt, g.cx + (1 - a) * 12, g.cy + g.R * 0.01);
    ctx.restore();
  }

  function frame(ts) {
    if (!running) return;
    now = ts || performance.now();
    tq = Math.floor(now / FRAME) * FRAME;
    const dt = Math.min(64, now - last); last = now;
    tw = tw.filter((t) => {
      const p = Math.min(1, (now - t.t0) / t.dur);
      t.o[t.k] = t.peak != null ? t.peak * t.ease(p) : t.from + (t.to - t.from) * t.ease(p);
      if (p >= 1) { t.o[t.k] = t.to; return false; }
      return true;
    });
    if (d) stepWalks();
    if (shake > 0) shake *= Math.pow(0.86, dt / 16);
    if (wait > 0) wait -= dt;
    pump();
    if (d) draw();
    raf = requestAnimationFrame(frame);
  }

  function resize() {
    if (!cv) return;
    const wrap = cv.parentElement;
    const S = Math.max(240, Math.floor(Math.min(wrap.clientWidth, wrap.clientHeight)));
    dpr = Math.min(3, root.devicePixelRatio || 1);
    cv.style.width = S + 'px'; cv.style.height = S + 'px';
    cv.width = Math.round(S * dpr); cv.height = Math.round(S * dpr);
    g = D.geom(S);
  }

  function slotFromEvent(ev) {
    const r = cv.getBoundingClientRect();
    const x = ev.clientX - r.left - g.cx, y = ev.clientY - r.top - g.cy;
    const rr = Math.hypot(x, y);
    if (rr < g.R * 0.5 || rr > g.R * 1.12) return -1;
    let a = Math.atan2(y, x) + Math.PI / 2; if (a < 0) a += D.TAU;
    return Math.round(a / (D.TAU / 12)) % 12;
  }

  /* ---------- 바깥에서 쓰는 것 ---------- */
  B.mount = function () {
    cv = $('dial'); ctx = cv.getContext('2d');
    loadImages();
    $('cutin').addEventListener('animationend', () => $('cutin').classList.remove('on'));
    cv.addEventListener('pointerup', (ev) => { const sl = slotFromEvent(ev); if (sl >= 0) tapSlot(sl); else if (L) cancel(); });
    $('panel').addEventListener('click', (ev) => {
      const b = ev.target.closest('button'); if (!b) return;
      if (b.id === 'b-ok') { confirm(); return; }
      if (b.id === 'b-rc') { confirm(true); return; }
      if (b.dataset.h) { setHack(b.dataset.h); return; }
      if (b.id === 'b-no') { A.ui(); cancel(); return; }
      if (b.dataset.m) setMode(b.dataset.m);
    });
    $('b-undo').addEventListener('click', undo);
    // 위쪽 딱지를 누르면 그 일이 무엇인지 아래 판에 적힌다
    $('b-chips').addEventListener('click', (ev) => { const c = ev.target.closest('.chip'); if (!c) return; A.init(); A.ui(); sel = null; pv = null; insp = null; tipText = c.dataset.tip; lastSay = c.dataset.tip; renderPanel(); });
    artP = D.Puppet($('b-art'), { alpha: 0.85 });
    root.addEventListener('resize', resize);
    document.addEventListener('keydown', (ev) => {
      if (!running || !L) return;
      if (ev.key === 'Enter' && sel) { ev.preventDefault(); confirm(ev.shiftKey); }
      else if ((ev.key === 'c' || ev.key === 'C') && sel) confirm(true);
      else if (ev.key === '4') setMode('hack');
      else if (ev.key === 'Escape') cancel();
      else if (ev.key === 'ArrowRight' || ev.key === 'ArrowLeft') {
        const hh = mode === 'hack' ? hackOf(hk) : null;
        const c = mode === 'hack' ? (hh && hh.ok ? hh.targets : []) : mode === 'skill' ? L.skill.targets : L.strike.targets.concat(L.step.targets).filter((x, i, arr) => arr.indexOf(x) === i);
        if (!c.length) return;
        ev.preventDefault();
        const i = sel && sel.slot != null ? c.indexOf(sel.slot) : -1;
        const sl = c[(i + (ev.key === 'ArrowRight' ? 1 : c.length - 1) + (i < 0 && ev.key === 'ArrowLeft' ? 1 : 0)) % c.length];
        choose(mode === 'hack' ? { type: 'hack', k: hk, slot: sl } : { type: mode === 'skill' ? 'skill' : typeFor(sl), slot: sl });
      }
      else if (ev.key === 'z' || ev.key === 'Z') undo();
      else if (ev.key === '1') setMode('strike'); else if (ev.key === '2') setMode('skill'); else if (ev.key === '3') setMode('wait');
    });
  };

  B.start = function (state, encounter, o) {
    s = state; enc = encounter; onEnd = o.onEnd; hooks = o.hooks || {};
    theme = D.THEMES[o.theme || 'ember'];
    q = []; fx = []; tw = []; wait = T(700); ended = false; L = null; sel = null; pv = null; th = null; insp = null; banner = null; shake = 0; chain = 0; lastSay = encounter.line || '';
    now = performance.now(); last = now; tipText = ''; tq = Math.floor(now / FRAME) * FRAME;
    undoSnap = null; if (s.undoLeft == null) s.undoLeft = 1;
    if (artP) artP.start();
    $('cutin').classList.remove('on');
    resize(); mirror();
    $('b-hour').textContent = D.ROMAN[encounter.hour % 12] + '시 · ' + encounter.name;
    updateBar(); renderPanel();
    const n0 = s.log.length;
    E.advance(s);
    q = s.log.slice(n0);
    showBanner(encounter.name, P.goldL, 1500);
    if (!running) { running = true; raf = requestAnimationFrame(frame); }
    if (B.fast) { let guard = 0; while (q.length && guard++ < 5000) play(q.shift()); wait = 0; settle(); }
  };
  B.stop = function () { running = false; cancelAnimationFrame(raf); if (artP) artP.stop(); };
  B.undo = undo;
  B.resize = resize;
  B.state = () => s;
  B.legal = () => L;
  B.idle = () => !!L && !q.length && wait <= 0;
  B.choose = choose; B.confirm = confirm; B.tapSlot = tapSlot; B.setMode = setMode; B.setHack = setHack;
  // 걸음 규칙을 전투 중에 바꿨을 때: 지금 차례의 고를 수 있는 칸을 다시 센다
  B.refresh = function () { if (!s || !L) return; d.ten = s.ten; L = E.legal(s); sel = null; pv = null; mode = 'strike'; hk = null; renderPanel(); };
  B.doAct = function (a) { const rc = !!a.rc; if (rc) { a = Object.assign({}, a); delete a.rc; } choose(a); if (sel) confirm(rc); return !!s; };
})(typeof globalThis !== 'undefined' ? globalThis : this);
