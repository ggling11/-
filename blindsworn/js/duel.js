/* 결투 — 감으면 읽고, 뜨면서 벤다 */
const DUEL = (() => {
  const { clamp, lerp, ease, dirv } = FX;
  let id, K, A, D, S, P, resolve = null;
  const pow = k => SAVE.has(k) && k !== id;
  const ad = (a, b) => { let d = Math.abs(a - b) % (Math.PI * 2); return d > Math.PI ? Math.PI * 2 - d : d; };
  const rnd = a => a[Math.floor(Math.random() * a.length)];

  function start(knight, quick) {
    id = knight; K = KNIGHTS[id]; A = ART[id]; D = DIFF[SAVE.d.diff];
    const maxC = Math.max(1, 3 + D.candle + (pow('cedric') ? 1 : 0) + (id === 'lucia' ? Math.min(3, Math.floor(SAVE.heard().length / 3)) : 0));
    S = { mode: 'intro', t: 0, rt: 0, ts: 1, hp: Math.round(K.hp * D.hp), max: Math.round(K.hp * D.hp), candles: maxC, maxC, breath: 1, tired: 0, act: null, strikes: [], clear: false, heard: [false, false, false], talks: 0, phase: 1, stop: 0, stag: 0, recover: 0, near: 0, glare: 0, gae: 0, wall: pow('grete'), last: null, lastDir: -1, step16: -1, shield: 0, snapT: 0, fail: '', hudA: 0, final: 0, cutK: 0, cutT: 0, tut: id === 'cedric' && !SAVE.d.tut ? 1 : 0, ck: null, deaths: 0, listenI: -1, invuln: 0, held: 0 };
    P = { gaze: [0, .1], gt: [0, .1], head: 0, ht: 0, off: [0, 0], ot: [0, 0], zoom: 0, blink: 0, bt: 0, nextBlink: 2, talk: 0, ab: 0, flash: 0, flashC: [1, 1, 1], low: 0, sat: 1, bri: 1, roll: 0, recoil: 0 };
    FX.clear(); EYE.reset(); SND.music(null);
    if (quick) { S.mode = 'fight'; S.ck = snap(); rest(1); } else intro(); return new Promise(r => resolve = r);
  }
  const end = r => { UI.unsay(); UI.hint(); UI.show(UI.el.choice, false); UI.show(UI.el.dead, false); SND.music(null); const f = resolve; resolve = null; f && f(r); };

  async function intro() {
    const me = S; UI.unnarrate(); await UI.wait(500);
    for (const l of K.intro) { if (S !== me) return; UI.say(l, { who: K.name, need: .8 }); P.talking = 1; await UI.wait(320); await UI.tap(); }
    if (S !== me) return; UI.unsay(); P.talking = 0;
    UI.el.oathCard.innerHTML = ''; const h = document.createElement('b'), p = document.createElement('p'), s = document.createElement('span'); s.textContent = '서약'; h.textContent = K.oath; p.textContent = K.hint; UI.el.oathCard.append(s, h, p); UI.show(UI.el.oathCard, true); SND.bell(147, .22);
    await UI.wait(500); await UI.tap(6500); if (S !== me) return; UI.show(UI.el.oathCard, false);
    S.mode = 'fight'; S.t = 0; S.step16 = -1; SND.music(id); rest(1.5); S.ck = snap();
  }
  const snap = () => ({ hp: S.hp, phase: S.phase, talks: S.talks });
  const spb = () => 60 / K.bpm;
  function rest(beats) { S.act = { type: 'rest', until: S.t + beats * spb() }; }

  /* ---- 구절 만들기 ---- */
  function pickDir(not = []) { const all = K.diag ? [0, 1, 2, 3, 4, 5, 6, 7] : [0, 2, 4, 6]; const c = all.filter(d => !not.includes(d) && d !== S.lastDir); const d = rnd(c); S.lastDir = d; return d; }
  function phrase(src) {
    let list = S.phase === 1 ? K.p1 : K.p2, p = src || rnd(list.filter(x => x !== S.last || list.length === 1)); S.last = p; const b = spb();
    const lead = Math.max(1.7, 2 * b), t0 = Math.ceil((S.t + lead) / b) * b, out = []; let n = 0;
    for (const tok of p.split(' ')) {
      const m = /^([\d.]+)([a-z])$/.exec(tok), kind = m[2], s = { kind, t: t0 + parseFloat(m[1]) * b, st: 'wait', seed: Math.random() * 9, watch: 0 }; s.t0 = s.t;
      if (kind === 'c' || kind === 'g') { out.push(s); continue; }
      s.dir = pickDir(); s.tell = s.dir;
      if (kind === 'l') { const all = (K.diag ? [0, 1, 2, 3, 4, 5, 6, 7] : [0, 2, 4, 6]).filter(d => d !== s.dir); s.tell = Math.random() < .6 ? (s.dir + 4) % 8 : rnd(all); }
      if (kind === 't') s.t += rnd([.38, .55, .72]);
      if (kind === 'x') { const o = [2, 3, 4, 5, 6].map(k => (s.dir + k) % 8); s.dir2 = rnd(o); s.left = [s.dir, s.dir2]; }
      if (kind === 'd') { const all = [0, 1, 2, 3, 4, 5, 6, 7].filter(d => d !== s.dir); s.decoy = []; for (let i = 0; i < (S.phase === 1 ? 2 : 3); i++) s.decoy.push(all.splice(Math.floor(Math.random() * all.length), 1)[0]); }
      if (kind !== 'f') s.n = ++n; out.push(s);
    }
    if (n < 2) out.forEach(s => s.n = 0);
    S.strikes = out; S.clear = false; S.act = { type: 'phrase', ok: true, start: S.t };
  }
  const pending = () => S.strikes.filter(s => s.st === 'wait');
  const nextS = () => { let b = null; for (const s of S.strikes) if (s.st === 'wait' && (!b || s.t < b.t)) b = s; return b; };

  /* ---- 긋기 ---- */
  function flick(ang) {
    const q = Math.round(ang / (Math.PI / 4)) & 7, d = dirv(q), pan = d[0] * .7;
    if (S.mode === 'final' && S.final > .9) return cut(ang);
    if (S.mode !== 'fight') return;
    const shut = EYE.closed && EYE.since > .12; if (EYE.closed) EYE.snap(); S.held = 1; // 이번 누름은 뜬 채로 간다
    if (S.act && S.act.type === 'open') return slashOpen(ang);
    if (S.rt < S.stag || S.rt < S.recover) { SND.whiff(); return; }
    const Pw = .13 * D.win * (pow('lisette') ? 1.35 : 1), Gw = .27 * D.win, tol = K.diag ? .66 : .80;
    let hit = null; for (const s of S.strikes) { if ((s.st !== 'wait' && s.st !== 'half') || s.kind === 'c' || s.kind === 'g') continue; const dt = (s.st === 'half' ? s.t2 : s.t) - S.t; if (s.st === 'half' ? dt > 0 : (dt < (s.kind === 'f' ? .2 : Gw) && dt > -.15)) { if (!hit || s.t < hit.t) hit = s; } }
    if (S.tut && hit === null) { const n = nextS(); if (n && n.t - S.t < .5) hit = n; }
    if (!hit) { S.recover = S.rt + .14; SND.whiff(); FX.slash(q, { w: .35, len: .6, col: '190,190,200', life: .22 }); const n = nextS(); if (n && n.kind === 't' && n.t - S.t < 1.1) note('성급했다'); return; }
    if (hit.kind === 'f') { S.stag = S.rt + .55; hit.st = 'done'; note('헛칼이었다'); SND.whiff(); FX.slash(q, { w: .4, len: .7, col: '150,150,160' }); P.gt = [d[0] * .5, 0]; return; }
    const dirs = hit.kind === 'x' ? hit.left : [hit.dir], m = dirs.find(x => ad(ang, x * Math.PI / 4) < tol);
    if (m == null) { S.recover = S.rt + .15; note('어긋났다'); SND.whiff(); FX.slash(q, { w: .4, len: .7, col: '190,190,200', life: .22 }); return; }
    if (hit.kind === 'x' && hit.left.length > 1) { hit.left = hit.left.filter(x => x !== m); hit.st = 'half'; hit.t2 = S.t + .6 * D.win; hit.shut = shut || S.clear; if (hit.shut) S.clear = true; SND.clang(false, pan); FX.slash(m, { w: .8 }); sparks(m, 10); S.stop = .05; P.recoil = .5; P.rd = dirv(m); buzz(12); return; }
    if (hit.kind === 'x') return parry(hit, m, hit.shut || shut, true, pan);
    parry(hit, m, shut || S.clear, Math.abs(hit.t - S.t) <= Pw, pan);
  }
  function sparks(dir, n, col) { const [x, y] = FX.center(), d = dirv(dir), U = FX.U; FX.burst(x + d[0] * U * .16, y + d[1] * U * .16, n, { v: 1.5, col: col || '255,226,170', life: .5, ang: dir * Math.PI / 4, cone: 2.6 }); }
  function parry(s, dir, eye, perfect, pan) {
    s.st = 'done'; const d = dirv(dir); P.recoil = 1; P.rd = d; P.ab = perfect ? 7 : 3;
    if (eye && perfect) {
      S.clear = true; S.gae++; SAVE.d.stats.gae++; dmg(3.2 * (pow('laszlo') ? 1.5 : 1)); S.stop = .13; S.breath = pow('nebel') ? 1 : Math.min(1, S.breath + .2); S.near = Math.max(0, S.near - .4); S.glare = Math.max(0, S.glare - .25);
      SND.clang(true, pan); SND.slash(pan); FX.slash(dir, { w: 1.7, len: 1.25, life: .42 }); FX.slash(dir, { w: .5, len: 1.5, ang: dir * Math.PI / 4 + .06, col: '255,60,60', core: '255,120,110', life: .5 }); sparks(dir, 34); FX.stamp('개안', { size: .92, y: .5, life: .62 }); FX.cam.shake = .75; FX.cam.zoom = .07; P.flash = SAVE.d.calm ? .12 : .4; P.flashC = [1, .97, .92]; buzz([22, 20, 34]);
    } else if (eye) { S.clear = true; dmg(1.8); S.stop = .07; S.near = Math.max(0, S.near - .25); SND.clang(true, pan); FX.slash(dir, { w: 1.1 }); sparks(dir, 18); note('받아쳤다', 1); FX.cam.shake = .45; buzz(20); }
    else { dmg(pow('konrad') ? 2.4 : .6); if (pow('konrad')) S.clear = true; S.stop = .035; SND.clang(false, pan); FX.slash(dir, { w: .7, col: '210,215,225' }); sparks(dir, 9); note('막았다', 1); FX.cam.shake = .3; buzz(10); }
    if (S.tut === 2) { S.tut = 3; }
  }
  function note(t, good) { FX.stamp(t, { size: .30, y: .605, life: .75, col: good ? '#f3e9dc' : '#ff8d84', sp: .06 }); }
  function dmg(v) { const need = S.heard.filter(h => !h).length, floor = need && S.talks < 5 ? S.max * .1 * Math.min(need, 5 - S.talks) : 0; S.hp = Math.max(Math.min(S.hp, floor), S.hp - v); if (S.hp < floor) S.hp = floor; }

  /* ---- 틈 ---- */
  function openGap() {
    const [cx, cy] = FX.center(), U = FX.U; S.act = { type: 'open', end: S.rt + (D.ghost ? 4.6 : 3.4), i: 0, n: 5, hits: 0, w: null, x: cx, y: cy }; S.strikes = []; S.breath = 1; S.clear = false;
    FX.stamp('틈', { size: 1.25, y: .5, life: .7, col: '#ffd98c' }); SND.crack(); S.stop = .16; FX.cam.shake = .9; FX.cam.zoom = .1; P.recoil = 1.4; P.rd = [0, -1]; nextWound(); if (S.tut === 3) S.tut = 4;
  }
  function nextWound() { const a = S.act, U = FX.U, all = [0, 1, 2, 3]; let d = rnd(all.filter(x => !a.w || x !== a.w.dir)); a.w = { dir: d, x: a.x + (Math.random() - .5) * U * .3, y: a.y - U * .06 + (Math.random() - .5) * U * .42, t: 0 }; }
  function slashOpen(ang) {
    const a = S.act; if (S.rt < S.recover) return; S.recover = S.rt + .07; const g = a.w.dir * Math.PI / 4, on = Math.min(ad(ang, g), ad(ang, g + Math.PI)) < .55, pan = Math.cos(ang) * .5; P.rd = [Math.cos(ang), Math.sin(ang)];
    if (on) { a.hits++; dmg(5 * (pow('berka') ? 1.5 : 1)); SND.gash(pan); SND.slash(pan, .8); S.stop = .06; P.recoil = 1.1; P.ab = 6; FX.cam.shake = Math.min(1, .5 + a.hits * .1); FX.slash(0, { ang, at: [a.w.x, a.w.y], w: 1.4, col: '255,214,130', life: .4 }); FX.burst(a.w.x, a.w.y, 22, { v: 1.7, col: '255,208,120', ang, cone: 1.3, life: .7 }); FX.burst(a.w.x, a.w.y, 10, { v: 1.2, kind: 'ink', col: '20,8,12', ang, cone: 1.8, life: .8 }); buzz(24); a.i++; if (a.i >= a.n) { dmg(5); a.end = Math.min(a.end, S.rt + .3); a.full = true; if (S.candles < S.maxC) { S.candles++; note('불이 하나 되살아났다', 1); } SND.crack(); S.stop = .15; FX.cam.shake = 1; a.w = null; } else nextWound(); if (S.tut === 4 && a.i >= 2) S.tut = 5; }
    else { dmg(1.6); SND.slash(pan, .6); P.recoil = .4; FX.slash(0, { ang, at: [a.w.x, a.w.y], w: .6, col: '220,220,225' }); buzz(8); }
  }
  function closeGap() {
    if (S.hp <= 0) return toFinal();
    if (S.phase === 1 && S.hp <= S.max * .5) { S.phase = 2; S.ck = snap(); S.candles = Math.min(S.maxC, S.candles + 1); UI.say(K.turn, { who: K.name, need: .8 }); P.talking = 1; S.act = { type: 'turn', until: S.t + 2.4 }; SND.bell(110, .3); return; }
    talk();
  }
  /* ---- 증언 ---- */
  function talk() {
    const left = [0, 1, 2].filter(i => !S.heard[i]); if (!left.length || S.talks >= 5) return rest(1);
    const i = left.find(x => x > (S.lastTalk ?? -1)) ?? left[0]; S.lastTalk = i; S.talks++; S.strikes = []; UI.say(K.talk[i], { who: K.name, need: 1.15 }); P.talking = 1; S.act = { type: 'talk', i, until: S.t + 4.6 };
    if (K.stage >= 2 && S.phase === 2) { const k = { grete: 'n', lucia: 'n', eleonore: 'n' }[id] || (K.p1[0][1]); const s = { kind: k === 'c' || k === 'x' || k === 't' || k === 'f' ? 'n' : k, t: Math.ceil((S.t + 3.3) / spb()) * spb(), st: 'wait', seed: 3, watch: 0, dir: pickDir() }; s.t0 = s.t; s.tell = s.dir; if (s.kind === 'd') s.decoy = [(s.dir + 3) % 8, (s.dir + 5) % 8]; S.strikes = [s]; S.clear = false; S.act.until = s.t + .5; }
  }
  /* ---- 다침 ---- */
  function hurt(why, dir) {
    if (S.invuln > S.rt) { if (S.act && S.act.type === 'phrase') S.act.ok = false; return; } S.invuln = S.rt + .5; S.strikes.forEach(s => s.st = s.st === 'wait' || s.st === 'half' ? 'done' : s.st); if (S.act && S.act.type === 'phrase') S.act.ok = false; S.clear = false;
    if (S.candles <= 1 && S.wall) { S.wall = false; note('불이, 꺼지지 않는다', 1); SND.bell(82, .4); } else { S.candles--; SND.snuff(); }
    SND.hurt(); FX.cam.shake = 1.15; FX.cam.zoom = .14; P.flash = SAVE.d.calm ? .16 : .42; P.flashC = [.72, .02, .06]; S.stop = .16; P.ab = 12; buzz([60, 40, 90]); if (dir != null) FX.slash(dir, { w: 2, len: 1.6, col: '255,40,50', core: '255,210,200', life: .5 }); S.near = 0;
    if (S.candles <= 0) die(why); else if (why) note(why);
  }
  function die() {
    S.mode = 'dead'; S.deaths++; SAVE.d.stats.death++; SAVE.put(); SND.die(); SND.music(null); UI.unsay(); UI.hint(); P.talking = 0; const me = S;
    setTimeout(() => { if (S !== me || S.mode !== 'dead') return; UI.$('deadLine').textContent = rnd(TEXT.death); UI.show(UI.el.dead, true); }, 1300);
  }
  function retry() { UI.show(UI.el.dead, false); const c = S.ck; Object.assign(S, { mode: 'fight', hp: c.hp, phase: c.phase, talks: Math.min(c.talks, 3), candles: S.maxC, breath: 1, strikes: [], near: 0, glare: 0, stag: 0, recover: 0, clear: false, wall: pow('grete'), invuln: S.rt + 1 }); P.flash = 0; EYE.reset(); S.held = 1; FX.clear(); SND.music(id); S.step16 = Math.floor(S.t / spb() * 4); rest(1.2); }

  /* ---- 끝 ---- */
  function toFinal() { S.mode = 'final'; S.final = 0; S.strikes = []; S.act = null; UI.unsay(); UI.hint(); SND.music(null); SND.crack(); SND.bell(98, .4); FX.cam.shake = 1.1; S.stop = .3; S.held = 1; if (S.tut) { S.tut = 0; SAVE.d.tut = true; SAVE.put(); } const me = S; setTimeout(() => { if (S !== me) return; UI.say(K.fall, { who: K.name }); P.talking = 1; }, 1100); setTimeout(() => { if (S !== me || S.mode !== 'final') return; P.talking = 0; UI.$('chCut').textContent = UI.touch() ? '긋는다' : '긋는다 (끌기 · 방향키)'; UI.$('chHear').textContent = UI.touch() ? '누르고 있는다' : '감는다 (누르기 · 스페이스)'; UI.show(UI.el.choice, true); }, 2700); }
  function cut(ang) {
    S.mode = 'cut'; S.cutT = 0; UI.unsay(); UI.show(UI.el.choice, false); EYE.reset(); const f = GLR.faceOf(id), g = ang; S.cutG = { x: f[0], y: f[1] + 26, nx: -Math.sin(g), ny: Math.cos(g) }; SND.cutdown(); S.stop = .0; FX.slash(0, { ang, w: 2.6, len: 2.4, life: .7 }); FX.cam.shake = 1.2; P.flash = SAVE.d.calm ? .3 : .85; P.flashC = [1, .98, .95]; buzz([30, 30, 160]); const me = S;
    setTimeout(() => { if (S === me) { const p = FX.center(); FX.burst(p[0], p[1] - FX.U * .2, 70, { v: 1.8, kind: 'ink', col: '120,6,16', ang, cone: 1.6, life: 1.6, r: 1.5, g: .7 }); } }, 420);
    setTimeout(() => S === me && UI.say(K.cut, { who: K.name, need: .8 }), 1500);
    (async () => { await UI.wait(2300); if (S !== me) return; await UI.tap(6000); if (S !== me) return; UI.unsay(); S.fade = .001; await UI.wait(900); if (S === me) end({ r: 'cut', heard: S.heard.filter(Boolean).length, gae: S.gae }); })();
  }
  async function listen() {
    S.mode = 'listen'; UI.unsay(); UI.show(UI.el.choice, false); UI.hint(); const me = S, full = S.heard.every(Boolean); SND.truth(); await UI.wait(700);
    const L = full ? K.truth : ['……', S.heard.some(Boolean) ? '아직, 하지 못한 말이 있다.' : '그는 아무 말도 하지 않았다.', '싸움 중에 흘린 말을 끝까지 들어야, 입을 연다.'];
    for (const l of L) { if (S !== me) return; UI.narrate(l, 'brush low'); SND.whisper(); P.talking = 1; await UI.wait(450); await UI.tap(2100 + l.length * 120); }
    if (S !== me) return; P.talking = 0;
    if (full) { UI.narrate(HOURS[K.hour - 1] + ' 종.\n' + K.record, 'record low'); SND.bell(110 * Math.pow(2, K.hour / 24), .5); await UI.wait(900); await UI.tap(7000); }
    if (S !== me) return; UI.unnarrate(); S.mode = 'wake'; EYE.snap(); await UI.wait(700); S.fade = .001; await UI.wait(800); if (S === me) end({ r: full ? 'heard' : 'spared', heard: S.heard.filter(Boolean).length, gae: S.gae });
  }

  /* ---- 매 프레임 ---- */
  function update(dt) {
    S.rt += dt; P.flash = Math.max(0, P.flash - dt * 4.5); if (S.stop > 0) { S.stop -= dt; return; }
    const fight = S.mode === 'fight', want = wantClosed(dt);
    EYE.update(dt, want, S.mode === 'final' ? 1.5 : 0);
    if (S.mode === 'final' && EYE.dark) return listen();
    if (fight) breathe(dt);
    let g = 1; if (fight && EYE.closed && EYE.lid > .5) g = D.slow * (pow('eleonore') ? .75 : 1); if (S.act && S.act.type === 'open') g = 1; if (fight && S.tut) g = tutor(g);
    S.ts = g === 0 ? 0 : lerp(S.ts, g, 1 - Math.exp(-dt * 26)); const gd = dt * S.ts, t0 = S.t; if (fight) { S.t += gd; beat(t0, S.t); act(dt); }
    if (UI.sayTick(dt, EYE.dark > 0) && S.act && S.act.type === 'talk') { S.heard[S.act.i] = true; SND.truth(); buzz(30); S.act.until = Math.min(S.act.until, S.t + .5); if (S.strikes.length) S.act.until = S.strikes[0].t + .45; if (S.tut === 6) S.tut = 7; }
    if (S.mode === 'cut') { S.cutT += dt; } if (S.fade) S.fade = Math.min(1, S.fade + dt * 1.5);
    if (S.mode === 'final') S.final += dt; P.low = clamp(P.low + (['final', 'cut', 'listen', 'wake'].includes(S.mode) ? dt * 1.1 : -dt * 2));
    pose(dt);
  }
  function wantClosed(dt) {
    if (!IN.S.down) S.held = 0; const d = IN.S.down && !S.held;
    if (S.mode === 'listen') return true; if (S.mode === 'fight') { if (S.act && S.act.type === 'open') return false; if (S.rt < S.tired) return false; return d; }
    if (S.mode === 'final') return d && S.final > 2.6; if (S.mode === 'intro') return d && performance.now() - IN.S.t0 > 150; if (S.mode === 'cut') return d && performance.now() - IN.S.t0 > 150 && S.cutT > 1.6; return false;
  }
  function breathe(dt) {
    const cap = 3.9 * D.breath * (pow('joachim') ? 1.4 : 1) * (id === 'lucia' ? 1.5 : 1);
    if (EYE.closed) { if (!S.tut) S.breath -= dt / cap; if (S.breath <= 0) { S.breath = 0; S.tired = S.rt + .8; S.held = 1; EYE.snap(); SND.gasp(); note('숨이 찼다'); S.stag = S.rt + .25; } } else if (EYE.since > .15) S.breath = Math.min(1, S.breath + dt / 1.5);
    if (id === 'nebel') { const b = S.near; S.near = clamp(S.near + (EYE.closed ? dt * .40 : -dt * .30)); if (EYE.closed && Math.floor(b * 4) !== Math.floor(S.near * 4)) SND.thump(); if (S.near >= 1) { hurt('너무 가까웠다'); if (EYE.closed) { S.held = 1; EYE.snap(); } } }
    if (id === 'lucia' && !(S.act && S.act.type === 'open')) { S.glare = clamp(S.glare + (EYE.closed ? -dt * .85 : dt * .155)); if (S.glare >= 1) { S.glare = .25; SND.burn(); hurt('눈이 빛에 뎄다'); } }
  }
  function beat(a, b) {
    const q = spb() / 4, look = .05, heat = S.phase === 2 ? 1 : .45 + .3 * (1 - S.hp / S.max); let i = Math.floor((b + look) / q); while (S.step16 < i) { S.step16++; const at = (S.step16 * q - b) / Math.max(.2, S.ts); SND.tick(S.step16, at, heat, spb() / Math.max(.3, S.ts)); if (EYE.closed && S.step16 % 4 === 0) SND.heart(.5); }
    for (const s of S.strikes) if (s.st === 'wait') {
      const L = s.t - .3; if (a < L && b >= L && s.kind !== 'f') { SND.glint(s.dir != null ? dirv(s.tell)[0] * .8 : 0); s.gl = S.rt; } const w = s.t - .07; if (a < w && b >= w && s.dir != null) SND.swing(dirv(s.dir)[0] * .6);
      if (EYE.closed && s.dir != null && s.kind !== 'h' && s.kind !== 'f') for (const k of [.9, .6]) { const u = s.t - k; if (a < u && b >= u) SND.pluck(SND.mtof(62 + (1 - k) * 10 + s.dir), .1, dirv(s.dir)[0] * .8); }
    }
  }
  function act(dt) {
    const a = S.act; if (!a) return;
    if (a.type === 'rest' && S.t >= a.until) return phrase(S.tut && S.tut < 3 ? '0n' : null);
    if (a.type === 'turn' && S.t >= a.until) { UI.unsay(); P.talking = 0; return talk(); }
    if (a.type === 'open') { if (a.w) a.w.t += dt; if (S.rt >= a.end) closeGap(); return; }
    // 칼이 닿는 순간
    for (const s of S.strikes) {
      if (s.st === 'half' && S.t > s.t2) { s.st = 'done'; hurt('한 가닥이 남았다', s.left[0]); break; }
      if (s.st !== 'wait') continue;
      if (id === 'joachim' && EYE.dark && s === nextS() && s.dir != null) { s.watch += dt; if (s.watch > .85 * (D.ghost ? 1.5 : 1) && s.t - S.t > .1) { s.watch = 0; s.dir = pickDir([s.dir]); s.tell = s.dir; S.snapT = .4; SND.pluck(1200, .2); SND.whisper(); note('들켰다'); } }
      if (s.kind === 'c' || s.kind === 'g') { if (S.t >= s.t) { s.st = 'done'; const ok = s.kind === 'c' ? EYE.closed : !EYE.closed; if (ok) { S.clear = true; s.ok = true; SND.bell(s.kind === 'c' ? 440 : 330, .2); note(s.kind === 'c' ? '빛이 지나갔다' : '마주 봤다', 1); dmg(1.5); FX.burst(...FX.center(), 20, { v: 1.6, col: s.kind === 'c' ? '255,240,200' : '200,140,255', g: 0 }); } else { if (s.kind === 'c') SND.burn(); hurt(s.kind === 'c' ? '빛을 봤다' : '눈을 피했다'); break; } } continue; }
      if (s.kind === 'f') { if (S.t > s.t + .1) s.st = 'done'; continue; }
      if (S.t > s.t + .12) { s.st = 'done'; hurt('', s.dir); break; }
    }
    if (S.mode !== 'fight') return;
    if (a.type === 'phrase' && S.strikes.every(s => s.st === 'done')) { if (a.ok && S.clear) { if (!a.g) { a.g = S.t + .16; return; } if (S.t >= a.g) openGap(); } else { if (a.ok && !S.tut) { S.dull = (S.dull || 0) + 1; if (S.dull === 2 || S.dull % 5 === 0) UI.hint('막기만 해서는 틈이 열리지 않는다.\n눈을 감았다가, 뜨면서 베어라.', 'low'); setTimeout(() => UI.hint(), 3600); } rest(.8); } }
    if (a.type === 'talk') { if (S.tut >= 5 && S.tut < 7) return; if (S.t >= a.until && !pending().length) { UI.unsay(); P.talking = 0; rest(.6); } }
  }
  /* ---- 첫 결투의 가르침. 시간을 멈춰 세우고 기다려 준다 ---- */
  function tutor(g) {
    const key = !UI.touch(), n = nextS(), a = S.act;
    if (S.tut <= 2 && n && a.type === 'phrase') {
      if (!EYE.closed) { if (n.t - S.t < 1.15) { UI.hint(key ? '스페이스(또는 화면)를 누르고 있어라.\n눈이 감긴다.' : '화면을 누르고 있어라.\n눈이 감긴다.', 'pulse'); S.tut = 1; return 0; } UI.hint(); return g; }
      S.tut = 2; if (n.t - S.t < .05) { const w = ['오른쪽', '', '아래쪽', '', '왼쪽', '', '위쪽'][n.dir]; UI.hint(`붉은 실이 ${w}에서 온다.\n${w}으로 그어라.`, 'pulse dark'); S.guide = n.dir; return 0; } UI.hint('어둠 속에서는 칼의 길이 보인다.', 'dark'); return .45;
    }
    S.guide = null;
    if (S.tut === 3) { UI.hint('눈을 뜨는 순간이, 베는 순간이다.', 'low'); return g; }
    if (S.tut === 4) { UI.hint('틈이다. 금이 간 결을 따라 그어라.', 'low pulse'); if (a.type === 'open') a.end = Math.max(a.end, S.rt + 1); return g; }
    if (S.tut === 5) { UI.hint(); if (a.type === 'talk') { S.tut = 6; } return g; }
    if (S.tut === 6) { UI.hint(EYE.closed ? '' : '그가 말한다. 눈을 감고 들어라.', 'low pulse'); return g; }
    if (S.tut === 7) { UI.hint(); S.tut = 0; SAVE.d.tut = true; SAVE.put(); return g; } return g;
  }

  /* ---- 몸짓 ---- */
  function pose(dt) {
    const n = S.mode === 'fight' ? nextS() : null, k = 1 - Math.exp(-dt * 13); P.talk = lerp(P.talk, P.talking ? Math.max(0, Math.sin(S.rt * 13) * .6 + Math.sin(S.rt * 21) * .5) : 0, 1 - Math.exp(-dt * 24));
    P.gt = [clamp((IN.S.px - .5) * .8, -.5, .5), clamp((IN.S.py - .3) * .6, -.4, .6)]; P.ot = [0, 0]; P.ht = Math.sin(S.rt * .5) * .012; P.bt = 0;
    if (n && n.dir != null && n.t - S.t < tellWin(n)) { const d = dirv(EYE.dark ? n.dir : n.tell); P.gt = [d[0] * 1.15, d[1] * 1.1]; const near = n.t - S.t < .07; P.ot = near ? [d[0] * -26, d[1] * -10 + 12] : [d[0] * 11, d[1] * 6 - 4]; P.ht = near ? -d[0] * .05 : d[0] * .045; }
    if (S.act && S.act.type === 'open') { P.bt = .82; P.ht = Math.sin(S.rt * 2) * .03 + .05; }
    if (P.low > 0) { P.gt = [0, -1.1]; P.bt = S.mode === 'cut' ? Math.min(1, .3 + S.cutT * .9) : .22; P.ht = .05; }
    if (id === 'joachim' && EYE.dark && S.mode === 'fight') { P.bt = n ? clamp(1 - n.watch / (.85 * (D.ghost ? 1.5 : 1))) : 1; }
    P.nextBlink -= dt; if (P.nextBlink < 0) { P.nextBlink = 1.8 + Math.random() * 3.6; P.bl = .16; } P.bl = Math.max(0, (P.bl || 0) - dt); const b = P.bl > 0 && !(n && n.t - S.t < .7) ? Math.sin(P.bl / .16 * Math.PI) : 0;
    for (const i of [0, 1]) { P.gaze[i] = lerp(P.gaze[i], P.gt[i], 1 - Math.exp(-dt * 22)); P.off[i] = lerp(P.off[i], P.ot[i], k); } P.head = lerp(P.head, P.ht, k); P.blink = lerp(P.blink, Math.max(P.bt, 0), 1 - Math.exp(-dt * 16)); P.bk = Math.max(P.blink, b); P.recoil = Math.max(0, P.recoil - dt * 4.2); P.ab = Math.max(0, P.ab - dt * 26);
  }
  const tellWin = n => (n.kind === 'h' ? .95 : n.kind === 't' ? n.t - n.t0 + .6 : .62);

  function frame() { // 그림이 화면 어디에 앉는가
    const W = FX.W, H = FX.H, f = GLR.faceOf(id), tall = W < H * .8; let s = tall ? Math.max(H * .97 / 820, W / 600) : Math.max(H * 1.32 / 820, W / 1500); let ax = W / 2, ay = H * (tall ? .315 : .375); if (id === 'laszlo') { s *= .88; ay = H * (tall ? .33 : .40); } if (id === 'nebel') { s *= 1.12; ay = H * (tall ? .33 : .42); }
    return { s, ax, ay, f };
  }
  function draw(dt) {
    const W = FX.W, H = FX.H, U = FX.U, F = frame(), dk = EYE.dark, r = P.recoil * P.recoil, rd = P.rd || [0, 0], low = ease(P.low);
    const near = S.near * (dk ? 1.15 : .55), z = 1 + FX.cam.zoom + near + (S.act && S.act.type === 'open' ? .06 : 0) - low * .1 + (S.mode === 'listen' ? .12 : 0);
    const cg = S.mode === 'cut' ? { x: S.cutG.x, y: S.cutG.y, nx: S.cutG.nx, ny: S.cutG.ny, k: S.cutT > .38 ? ease((S.cutT - .38) / 2.4) * 34 : 0.001, gap: S.cutT > .38 ? ease((S.cutT - .38) / 1.6) * 12 : 1.4 } : null;
    GLR.begin(); GLR.draw(id, { rect: [-2, -2, W + 4, H + 4], anchor: [F.ax + FX.cam.x + rd[0] * r * U * .05 * -1, F.ay + FX.cam.y + low * H * .13 + near * H * .04 + rd[1] * r * U * .03], focus: F.f, scale: F.s * z, roll: low * .05 + rd[0] * r * .02,
      gaze: P.gaze, blink: P.bk, head: P.head + rd[0] * r * -.05, headOff: [P.off[0] + rd[0] * r * -14, P.off[1] - r * 5], cam: [(IN.S.px - .5) * -16 + Math.sin(S.rt * .37) * 5 + P.off[0] * .5, (IN.S.py - .5) * -8 + Math.sin(S.rt * .29) * 3], breath: Math.sin(S.rt * 1.5) * .8, talk: P.talk, time: S.rt,
      dark: dk, ink: EYE.ink * (id === 'konrad' && S.mode === 'fight' ? .55 : 1), glow: S.mode === 'cut' ? Math.max(0, 1 - S.cutT * .8) : 1, ab: P.ab, sat: S.mode === 'cut' ? .12 : 1, bri: S.mode === 'cut' ? .62 : 1 - low * .22, flash: P.flash, flashC: P.flashC, bg: .74 - low * .3, top: .82, bot: id === 'nebel' ? .97 : .88, botAt: id === 'nebel' ? .36 : .5, cut: cg, headFade: 60 + low * (id === 'nebel' ? 130 : 90) });
    FX.begin(); const [cx, cy] = FX.center(), n = S.mode === 'fight' ? nextS() : null, t = S.rt;
    if (!dk) { FX.drawMotes(t, .5); FX.vignette(.62); } else { FX.eyesInDark(SAVE.cuts().filter(x => x !== id), t, EYE.ink * .8); FX.vignette(S.breath < .35 ? (.35 - S.breath) * 2.4 : .2, '90,0,8'); }
    if (id === 'lucia' && !dk && S.mode === 'fight') { FX.vignette(-0); if (S.glare > .3) { const c = FX.ctx; c.save(); c.globalCompositeOperation = 'lighter'; FX.spark(cx, H * .2, Math.max(W, H) * (.4 + S.glare * .7), '255,232,180', (S.glare - .3) * .75); c.restore(); } }
    if (S.mode === 'fight') {
      drawStrikes(dk, t, n); const o = S.act; if (o && o.type === 'open' && o.w) FX.wound(o.w.x, o.w.y, o.w.dir, o.w.t * 6, 1, t);
    }
    FX.drawSlashes(dt); FX.drawParts(dt); FX.scars(S.mode === 'fight' || S.mode === 'dead' ? S.maxC - S.candles : 0);
    if (!dk) FX.lids(EYE.lid);
    if (S.guide != null && dk) guide(S.guide, t);
    FX.drawStamps(dt); hud(dk, t);
    if (S.mode === 'dead') FX.lids(clamp((S.deadT = (S.deadT || 0) + dt) * 1.2)); else S.deadT = 0;
    if (S.fade) FX.veil('#060406', S.fade); FX.end();
  }
  function drawStrikes(dk, t, n) {
    const ghost = D.ghost ? .2 : 0, first = pow('sibyl') && S.act.type === 'phrase';
    for (const s of S.strikes) {
      if (s.st !== 'wait' && s.st !== 'half') continue; const left = s.t - S.t;
      if (s.kind === 'c' || s.kind === 'g') { if (left < 1.5) FX.ring(1 - left / 1.5, s.kind === 'c' ? '255,244,214' : '196,120,255', .9, s.kind === 'c'); if (left < 1.5) { const p = FX.center(); FX.ctx.save(); FX.ctx.font = `${FX.U * .078}px "Song Myung",serif`; FX.ctx.textAlign = 'center'; FX.ctx.lineJoin = 'round'; FX.ctx.lineWidth = FX.U * .014; FX.ctx.strokeStyle = 'rgba(8,4,6,.8)'; FX.ctx.strokeText(s.kind === 'c' ? '감아라' : '떠라', p[0], p[1] + FX.U * .026); FX.ctx.fillStyle = s.kind === 'c' ? '#fff2d2' : '#dcb8ff'; FX.ctx.fillText(s.kind === 'c' ? '감아라' : '떠라', p[0], p[1] + FX.U * .026); FX.ctx.restore(); } continue; }
      let bead = clamp(1 - left / 1.15); if (s.kind === 't') { const l0 = s.t0 - S.t; bead = left < .24 ? lerp(.64, 1, 1 - left / .24) : Math.min(.64, clamp(1 - l0 / 1.15)); }
      let a = dk ? EYE.ink : ghost; if (!dk && first && s === S.strikes.find(q => q.dir != null)) a = Math.max(a, .5); if (s.kind === 'h') a = 0; const isN = s === n || s.st === 'half'; if (dk && !isN) a *= .62;
      if (a > 0) {
        if (s.kind === 'f') FX.thread({ dir: s.dir, alpha: a * .5, dash: true, col: '170,176,190', time: t, seed: s.seed, still: true });
        else { if (s.decoy) s.decoy.forEach((d, i) => FX.thread({ dir: d, alpha: a * .62, time: t, seed: s.seed + i * 3, bead: .24 + .08 * Math.sin(t * 5 + i * 2), col: '255,70,120', still: true })); const dirs = s.left || [s.dir]; dirs.forEach(d => FX.thread({ dir: d, alpha: a, bead, hot: clamp(1 - left / .5), time: t, seed: s.seed, order: dk && s.n ? s.n : 0, still: s.kind === 't' && bead === .64 })); }
      }
      if (!dk && isN && left < tellWin(s)) { const w = tellWin(s); let ph = s.kind === 't' ? Math.min(1, (S.t - (s.t0 - .6)) / .5) : clamp((w - left) / (w - .1)); if (left < .08) ph = 1 + clamp(1 - left / .08) * (s.kind === 'f' ? 0 : 1); const gl = s.kind === 'f' ? 0 : clamp(1 - Math.abs(left - .24) / .13); const al = s.kind === 'f' ? clamp(left / .2) * .9 : 1; (s.left && s.kind === 'x' ? s.left : [s.tell]).forEach(d => FX.blade(d, ph, K.accent, gl, al)); }
    }
    const l = n && n.dir != null ? n.t - S.t : 9, tight = l < .5 ? 1 - l / .5 : 0; if (S.act.type === 'phrase' || S.act.type === 'talk') FX.heartEye(dk ? 0 : 1, tight * (n && n.kind === 't' && n.t - S.t > .3 ? 0 : 1), dk ? EYE.ink * .9 : .38 + tight * .5, dk ? '255,60,60' : '255,240,228');
  }
  function guide(d, t) { const [cx, cy] = FX.center(), v = dirv(d), k = (t * .8) % 1, U = FX.U, r = lerp(.04, .46, ease(k)) * U; FX.ctx.save(); FX.ctx.globalCompositeOperation = 'lighter'; FX.spark(cx + v[0] * r, cy + v[1] * r, U * .1, '255,255,255', 1 - k); FX.ctx.restore(); }
  function hud(dk, t) {
    const c = FX.ctx, W = FX.W, H = FX.H, U = FX.U, on = S.mode === 'fight' ? 1 : 0; S.hudA = lerp(S.hudA, on, .08); const a = S.hudA; if (a < .02) return; const top = Math.max(22, H * .034) + (window.SAFE_T || 0);
    c.save(); c.globalAlpha = a; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = dk ? '#ff6a62' : '#f4eadd'; c.font = `${Math.max(17, U * .05)}px "Song Myung",serif`; c.fillText(K.name, W / 2, top); c.restore();
    c.save(); c.globalAlpha = a; FX.oath(S.hp / S.max, W / 2, top + Math.max(17, U * .045), Math.min(U * .36, 190), dk ? [255, 90, 84] : K.accent, t); c.restore();
    for (let i = 0; i < 3; i++) { const x = W / 2 + (i - 1) * U * .07, y = top + Math.max(33, U * .085), w = U * .017; c.save(); c.globalAlpha = a * (S.heard[i] ? 1 : .4); c.strokeStyle = S.heard[i] ? '#ff4a4a' : '#e9ddd0'; c.lineWidth = 1.4; c.beginPath(); c.moveTo(x - w, y); c.quadraticCurveTo(x, y + w * .95, x + w, y); if (S.heard[i]) { c.quadraticCurveTo(x, y - w * .95, x - w, y); } c.stroke(); if (S.heard[i]) { c.fillStyle = '#ff4a4a'; c.beginPath(); c.arc(x, y, w * .3, 0, 7); c.fill(); } c.restore(); }
    const by = H - Math.max(18, H * .028) - (window.SAFE_B || 0); FX.candles(S.candles, S.maxC, t, W / 2, by - U * .035, a); FX.breath(S.breath, W / 2, by, a, dk, S.breath < .3 || S.rt < S.tired);
  }
  return { start, retry, update, draw, flick, get S() { return S; }, get P() { return P; }, get id() { return id; }, end, abort() { const f = resolve; S = Object.assign({}, S, { mode: 'gone' }); if (f) end(null); }, nextS: () => nextS(), dirv,
    _force(p) { phrase(p); } };
})();
