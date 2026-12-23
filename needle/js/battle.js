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
    d = { hand: s.hand, hour: s.hour, rot: s.rot, graspAt: s.graspAt, graspClosed: !!s.graspClosed, marks: s.marks.map((m) => ({ slot: m.slot, kind: m.kind, t0: now - 1000 })), snag: s.snag, active: null, units: {}, glow: 0, tint: s.graspClosed ? 0.35 : 0, hourSpent: !!s.hourSpent };
    s.units.forEach((u, i) => {
      d.units[u.id] = {
        id: u.id, side: u.side, kind: u.kind, name: u.name, kin: u.kin, pos: u.pos, a: u.pos, off: 0, lx: 0, ly: 0,
        hp: u.hp, max: u.max, alive: u.alive, stun: u.stun || 0, ward: !!u.ward, cd: u.cd || 0, intent: u.intent,
        scale: 1, pulse: 0, flash: 0, jit: 0, born: now + T(120 + i * 70), dead: 0, grow: 1,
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
        A.tick();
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
      case 'turn': d.active = e.id; return 0;
      case 'hourSpent': d.hourSpent = true; return 0;
      case 'skip': { const u = du(e.id); u.stun = Math.max(0, u.stun - 1); const p = upos(u); addFx({ k: 'text', x: p.x, y: p.y - g.tr * 1.5, txt: '멈춤', col: P.lilac, dur: 700 }); A.stun(); say(josa(u.name, '은', '는') + ' 멈춰 있다.'); return 380; }
      case 'act': return playAct(e);
      case 'move': {
        const u = du(e.id); const dl = E.delta(e.from, e.to); u.pos = e.to;
        if (e.how === 'leap') { tween(u, 'a', u.a + dl, 300, easeIO); bump(u, 'off', -0.2, 300); addFx({ k: 'trail', id: u.id, dur: 300 }); A.slash(2); return 300; }
        if (e.how === 'lunge') { tween(u, 'a', u.a + dl, 130, easeOut); addFx({ k: 'trail', id: u.id, dur: 200 }); return 130; }
        if (e.how === 'push' || e.how === 'pull') { tween(u, 'a', u.a + dl, 170, easeOut); A.step(); return 150; }
        tween(u, 'a', u.a + dl, 190, easeOut); A.step(); return 180;
      }
      case 'swap': {
        const a = du(e.a), b = du(e.b);
        a.pos = e.pb; b.pos = e.pa;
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
      case 'cd': { const u = du(e.id); if (u) u.cd = e.cd; return 0; }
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
      if (e.k !== 'move') addFx({ k: 'text', x: p.x, y: p.y - g.tr * 1.55, txt: e.name, col: e.hour ? P.goldL : P.crimL, dur: 800, sz: 0.62 });
      if (e.hour && e.k === 'hit') { A.hourStrike(); addFx({ k: 'pulse', slot: e.slot, col: P.crimL, dur: 600 }); }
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
        L = E.legal(s); d.active = s.active; mode = 'strike'; sel = null; pv = null; insp = null;
        th = summarize(E.threats(s));
        A.turn();
        const u = E.unit(s, s.active);
        const art = $('b-art'); if (art && art.dataset.k !== u.kind) { art.dataset.k = u.kind; art.src = 'art/' + u.kind + '.webp'; }
        tipText = (hooks.onTurn && hooks.onTurn(s, L, th)) || '';
        renderPanel(); updateBar();
      }
    } else if (s.phase === 'won' || s.phase === 'lost') {
      ended = true; L = null; renderPanel();
      const won = s.phase === 'won';
      if (won) A.win(); else A.lose();
      showBanner(won ? (s.boss ? '손가락이 펴졌다' : '한 시간이 풀렸다') : '바늘이 멈췄다', won ? P.goldL : P.crimL, 1800);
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
    let ticks = 0; const laterDies = {};
    f.later.forEach((e) => {
      if (e.t === 'tick') ticks++;
      if (e.t === 'hit') { const src = E.unit(s, e.by); if (!(src && src.side === 'hero')) later.push({ slot: e.slot, dmg: e.dmg, ticks, by: e.by, id: e.id }); else if (e.kind === 'fall') fall[e.id] = (fall[e.id] || 0) + e.dmg; }
      if (e.t === 'die') laterDies[e.id] = true;
    });
    pv = { fall, area: sel.type === 'wait' ? [] : E.areaOf(s, sel), nowHits, dies, later: summarize(later), laterDies, again: againAfter(f) };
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

  function confirm() {
    if (!L || !sel) return;
    const a = sel;
    const n0 = s.log.length;
    if (!E.act(s, a)) { A.deny(); return; }
    E.advance(s);
    q = q.concat(s.log.slice(n0));
    L = null; sel = null; pv = null; th = null; insp = null; tipText = ''; chain = a.type === 'wait' ? 0 : chain;
    renderPanel();
    if (hooks.onAct) hooks.onAct(a);
    if (B.fast) { let guard = 0; while (q.length && guard++ < 5000) play(q.shift()); wait = 0; settle(); }
  }
  function cancel() { sel = null; pv = null; insp = null; renderPanel(); }

  function tapSlot(slot) {
    if (!L || q.length || wait > 0) { return; }
    A.init();
    if (sel && sel.type !== 'wait' && pv && (sel.slot === slot || pv.area.indexOf(slot) >= 0)) { confirm(); return; }
    const u = E.unitAt(s, slot);
    if (mode === 'skill' && L.skill.ready && L.skill.targets.indexOf(slot) >= 0) { choose({ type: 'skill', slot }); return; }
    if (mode === 'strike') {
      if (L.strike.targets.indexOf(slot) >= 0) { choose({ type: 'strike', slot }); return; }
      if (L.step.targets.indexOf(slot) >= 0) { choose({ type: 'step', slot }); return; }
    }
    if (u) { sel = null; pv = null; insp = u.id; A.ui(); renderPanel(); return; }
    cancel();
  }
  function setMode(m) {
    if (!L) return;
    A.init(); A.ui();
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
    if (sel.type === 'wait') out.push('기다린다. 바늘이 지나간다.');
    else if (sel.type === 'step') {
      const cw = E.delta(u.pos, sel.slot) > 0;
      out.push(cw ? '시계 방향으로 한 칸. 바늘이 곧 다시 닿아 <b>한 번 더</b> 움직인다.' : (u.backstep ? '거슬러 한 칸. <b>거꾸로 신</b> 덕에 바늘이 다시 닿는다.' : '거슬러 한 칸. 바늘 뒤에 남아 <b>이번 바퀴 차례는 끝난다</b>.'));
    } else {
      const def = C.heroes[u.kind][sel.type];
      const hits = Object.keys(pv.nowHits).map((id) => { const x = E.unit(s, +id); return (x.side === 'hero' ? '<em>' + x.name + '</em>' : x.name) + ' ' + pv.nowHits[id] + (pv.dies[id] ? ' · 쓰러짐' : ''); });
      const falls = Object.keys(pv.fall).map((id) => { const x = E.unit(s, +id); return (x.side === 'hero' ? '<em>' + x.name + '</em>' : x.name) + ' ' + pv.fall[id] + (pv.laterDies[id] ? ' · 쓰러짐' : ''); });
      out.push('<b>' + def.name + '</b>' + (L.hour ? ' <span class="hr">정각</span>' : '') + (hits.length ? ' → ' + hits.join(', ') : (u.kind === 'jaturi' && sel.type === 'skill' ? ' → 바늘이 닿으면 ' + (falls.length ? falls.join(', ') : '빈칸에 떨어진다') : '')));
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
      return '<b>' + def.name + '</b> · ' + def.title + ' · 체력 ' + u.hp + '/' + u.max + '<br>' + def.strike.name + ': ' + def.strike.short + '<br>' + def.skill.name + ': ' + def.skill.short;
    }
    const def = C.enemies[u.kind]; const it = u.intent || {};
    const dd = E.mod(u.pos - s.hand) || 12;
    return '<b>' + def.name + '</b> · 체력 ' + u.hp + '/' + u.max + (u.stun ? ' · 멈춤' : '') + '<br>' + def.lore + '<br><span class="warn">' + dd + '똑딱 뒤 ' + (it.name || '') + ': ' + (it.text || '') + '</span>';
  }

  function renderPanel() {
    const el = $('panel'); if (!el) return;
    if (!s) { el.innerHTML = ''; return; }
    if (!L) {
      el.className = 'panel idle';
      el.innerHTML = '<div class="who"><div class="nm"><b class="dim">똑, 딱.</b></div></div><div class="say">' + esc(lastSay || '') + '</div>';
      return;
    }
    const u = E.unit(s, s.active), def = C.heroes[u.kind];
    const inc = th && th.byId[u.id];
    let h = '<div class="who"><img class="face" src="art/' + u.kind + '-face.webp" alt=""><div class="nm"><b>' + def.name + '</b><span>' + def.title + '</span>' + hpPips(u.hp, u.max) + '</div>';
    h += '<div class="flags">' + (L.hour ? '<span class="flag hr">정각 · 피해 ' + (E.has(s, 'lume') ? 3 : 2) + '배</span>' : '') + (inc ? '<span class="flag warn">한 바퀴 안에 -' + inc + '</span>' : '') + '</div></div>';
    const noStrike = !L.strike.targets.length;
    h += '<div class="acts">';
    h += '<button type="button" data-m="strike" class="act' + (mode === 'strike' && (!sel || sel.type !== 'wait') ? ' on' : '') + '"><b>' + def.strike.name + '</b><small>' + (noStrike ? '닿는 적이 없다 · 빈칸을 눌러 걷기' : def.strike.short) + '</small></button>';
    h += '<button type="button" data-m="skill" class="act skill' + (mode === 'skill' ? ' on' : '') + (L.skill.ready ? '' : ' off') + '"><b>' + def.skill.name + '</b><small>' + (L.skill.ready ? def.skill.short : '대기 ' + L.skill.cd + '바퀴') + '</small></button>';
    h += '<button type="button" data-m="wait" class="act wait' + (sel && sel.type === 'wait' ? ' on' : '') + '"><b>기다림</b></button>';
    h += '</div>';
    if (sel && pv) {
      h += '<div class="say pv"><p>' + previewText() + '</p><div class="cf"><button type="button" id="b-ok" class="btn gold">확정</button><button type="button" id="b-no" class="btn ghost">취소</button></div></div>';
    } else if (insp != null && E.unit(s, insp)) {
      h += '<div class="say"><p>' + inspectText(E.unit(s, insp)) + '</p></div>';
    } else {
      const tip = mode === 'skill' ? def.skill.desc : (noStrike ? '빛나는 빈칸을 눌러 걷는다. 시계 방향(금빛)이면 곧 한 번 더 움직인다.' : '빛나는 칸을 눌러 수를 고른다. 같은 칸을 한 번 더 누르면 둔다.');
      h += tipText ? '<div class="say tip"><p>' + esc(tipText) + '</p></div>' : '<div class="say"><p class="dim">' + esc(tip) + '</p></div>';
    }
    el.className = 'panel';
    el.innerHTML = h;
  }

  function updateBar() {
    if (!s || !enc) return;
    const left = E.mod(d.graspAt - Math.round(d.hour));
    $('b-rot').textContent = d.rot + '바퀴째';
    const gEl = $('b-grasp');
    gEl.textContent = d.graspClosed ? '손아귀 닫힘 · 바퀴마다 -1' : '손아귀까지 ' + left + '바퀴';
    gEl.className = 'grasp' + (d.graspClosed ? ' closed' : left <= 1 ? ' near' : '');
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
      if (it.k === 'move') { // 곧 움직일 방향
        const p = spos(u.a + it.dir * 0.5, g.rt); ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.a + (it.dir > 0 ? Math.PI / 2 : -Math.PI / 2));
        ctx.globalAlpha = 0.85; const w = g.tr * 0.26; D.poly(ctx, [-w * 0.5, -w, w * 0.7, 0, -w * 0.5, w], P.crimL); ctx.restore();
      }
      slots.forEach((sl) => { const o = duAt(sl); const strong = focus || (o && o.side === 'hero'); D.intentLine(ctx, g, u.a, sl, focus ? 1 : strong ? 0.8 : 0.3, strong); });
    });

    D.shortHand(ctx, g, d.hour, theme);
    D.longHand(ctx, g, d.hand, theme, now, d.glow);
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
      D.token(ctx, g, u, now, imgs[u.kind], { x: p.x, y: p.y, danger: inc > 0 });
    });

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
      pv.area.forEach((sl) => { fill(sl, sel.type === 'skill' ? P.lilac : P.goldL, 0.2 + pul * 0.12); ring(sl, sel.type === 'skill' ? P.lilac : P.goldL, 2.5); });
      return;
    }
    if (mode === 'skill') { L.skill.targets.forEach((sl) => { fill(sl, P.lilac, 0.1 + pul * 0.08); ring(sl, P.lilac, 2); }); return; }
    L.strike.targets.forEach((sl) => { if (!duAt(sl)) { ring(sl, 'rgba(255,217,138,0.5)', 1.5, 1.0); return; } fill(sl, P.goldL, 0.08 + pul * 0.1); ring(sl, P.goldL, 2.5); });
    L.step.targets.forEach((sl) => {
      const cw = E.delta(u.pos, sl) > 0; const p = spos(sl);
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.a + (cw ? Math.PI / 2 : -Math.PI / 2));
      ctx.globalAlpha = cw ? 0.75 + pul * 0.25 : 0.4;
      const c = cw ? P.goldL : P.gold, w = g.tr * 0.36, sh = cw ? Math.sin(now * 0.008) * g.tr * 0.08 : 0;
      [-0.42, 0.08].forEach((o) => { const x = o * g.tr + sh; D.poly(ctx, [x, -w, x + w * 0.9, 0, x, w, x - w * 0.32, w, x + w * 0.5, 0, x - w * 0.32, -w], c); });
      ctx.restore();
      ring(sl, cw ? 'rgba(255,217,138,0.6)' : 'rgba(233,165,60,0.25)', 1.5, 1.0);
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
    const dt = Math.min(64, now - last); last = now;
    tw = tw.filter((t) => {
      const p = Math.min(1, (now - t.t0) / t.dur);
      t.o[t.k] = t.peak != null ? t.peak * t.ease(p) : t.from + (t.to - t.from) * t.ease(p);
      if (p >= 1) { t.o[t.k] = t.to; return false; }
      return true;
    });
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
      if (b.id === 'b-no') { A.ui(); cancel(); return; }
      if (b.dataset.m) setMode(b.dataset.m);
    });
    root.addEventListener('resize', resize);
    document.addEventListener('keydown', (ev) => {
      if (!running || !L) return;
      if (ev.key === 'Enter' && sel) { ev.preventDefault(); confirm(); }
      else if (ev.key === 'Escape') cancel();
      else if (ev.key === 'ArrowRight' || ev.key === 'ArrowLeft') {
        const c = mode === 'skill' ? L.skill.targets : L.strike.targets.concat(L.step.targets);
        if (!c.length) return;
        ev.preventDefault();
        const i = sel && sel.slot != null ? c.indexOf(sel.slot) : -1;
        const sl = c[(i + (ev.key === 'ArrowRight' ? 1 : c.length - 1) + (i < 0 && ev.key === 'ArrowLeft' ? 1 : 0)) % c.length];
        choose({ type: mode === 'skill' ? 'skill' : L.strike.targets.indexOf(sl) >= 0 ? 'strike' : 'step', slot: sl });
      }
      else if (ev.key === '1') setMode('strike'); else if (ev.key === '2') setMode('skill'); else if (ev.key === '3') setMode('wait');
    });
  };

  B.start = function (state, encounter, o) {
    s = state; enc = encounter; onEnd = o.onEnd; hooks = o.hooks || {};
    theme = D.THEMES[o.theme || 'ember'];
    q = []; fx = []; tw = []; wait = T(700); ended = false; L = null; sel = null; pv = null; th = null; insp = null; banner = null; shake = 0; chain = 0; lastSay = encounter.line || '';
    now = performance.now(); last = now; tipText = '';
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
  B.stop = function () { running = false; cancelAnimationFrame(raf); };
  B.resize = resize;
  B.state = () => s;
  B.legal = () => L;
  B.idle = () => !!L && !q.length && wait <= 0;
  B.choose = choose; B.confirm = confirm; B.tapSlot = tapSlot; B.setMode = setMode;
  B.doAct = function (a) { choose(a); if (sel) confirm(); return !!s; };
})(typeof globalThis !== 'undefined' ? globalThis : this);
