/* 장면 — 눈들, 첫 밤, 열두 자리, 마지막 종 */
const SC = (() => {
  const { clamp, lerp, ease } = FX; let cur = null, token = 0;
  const go = s => { token++; UI.cancelTap(); UI.unnarrate(); UI.unsay(); UI.hint(); ['title', 'hub', 'end', 'choice', 'dead', 'oathCard'].forEach(k => UI.show(UI.el[k], false)); FX.clear(); EYE.reset(); cur = s; UI.show(UI.$('gear'), s !== null && s.gear !== false); return token; };
  const alive = k => k === token;
  const holdWant = () => IN.S.down && performance.now() - IN.S.t0 > 150;

  /* ---- 눈 띠 배치: 열한 명은 내려다보고, 하나는 감고 있다 ---- */
  function slits(W, H) {
    const r = [], tall = W < H * .9, g = tall ? 3 : 4; if (tall) { const band = H * .215, y0 = 0, foot = H * .115, h = (H - band - foot) / 12; for (let i = 0; i < 12; i++) r.push([0, y0 + i * h + (i >= 6 ? band : 0) + g / 2, W, h - g]); r.band = [y0 + 6 * h, band]; } else { const band = H * .30, foot = H * .09, h = (H - band - foot) / 4, w = W / 3; for (let i = 0; i < 12; i++) { const row = Math.floor(i / 3); r.push([i % 3 * w + g / 2, row * h + (row >= 2 ? band : 0) + g / 2, w - g, h - g]); } r.band = [2 * h, band]; } return r;
  }
  const ORDER = ['konrad', 'sibyl', 'laszlo', 'eleonore', 'berka', 'lucia', 'joachim', 'nebel', 'cedric', 'lisette', 'grete', 'squire'];
  function eyesWall(st, dt, o = {}) {
    const W = FX.W, H = FX.H, R = slits(W, H); GLR.begin();
    ORDER.forEach((id, i) => {
      const r = R[i], e = st.e[i] || (st.e[i] = { b: 1, open: 0, n: 1 + Math.random() * 5, bl: 0, g: [0, .3] }), op = o.open ? o.open(id, i) : 1; e.open = lerp(e.open, op, 1 - Math.exp(-dt * 5)); if (e.open < .01) return;
      e.n -= dt; if (e.n < 0) { e.n = 2 + Math.random() * 6; e.bl = .2; } e.bl = Math.max(0, e.bl - dt); const cx = r[0] + r[2] / 2, cy = r[1] + r[3] / 2; let gx = (IN.S.px * W - cx) / (W * .5), gy = (IN.S.py * H - cy) / (H * .5); if (o.look) [gx, gy] = o.look; e.g[0] = lerp(e.g[0], clamp(gx, -1.2, 1.2), 1 - Math.exp(-dt * 7)); e.g[1] = lerp(e.g[1], clamp(gy, -1, 1), 1 - Math.exp(-dt * 7));
      const shut = id === 'squire' && !o.wake ? 1 : 0, b = Math.max(shut, e.bl > 0 ? Math.sin(e.bl / .2 * Math.PI) : 0, 1 - e.open), h = r[3] * ease(e.open);
      GLR.slit(id, [r[0], cy - h / 2, r[2], h], { gaze: e.g, blink: b, time: st.t + i, dark: EYE.dark, ink: EYE.ink, breath: Math.sin(st.t * 1.2 + i) * .4, span: W < H * .9 ? .30 : .34, tall: 50, bri: (o.dim && o.dim !== id ? .35 : .95), glow: 1.25, fade: 40 });
    });
    return R;
  }

  /* ==== 타이틀 ==== */
  function title() {
    const st = { t: 0, e: [] }; const k = go({ gear: true, update(dt) { st.t += dt; EYE.update(dt, holdWant()); UI.eyes(EYE.dark > 0); }, draw(dt) { const R = eyesWall(st, dt, { open: (id, i) => st.t > .25 + i * .13 ? 1 : 0 }); FX.begin(); FX.vignette(.35); if (!EYE.dark) FX.lids(EYE.lid); FX.drawParts(dt); FX.end(); const b = R.band; if (st.b !== b[0]) { st.b = b[0]; UI.el.title.style.setProperty('--y', b[0] + 'px'); UI.el.title.style.setProperty('--h', b[1] + 'px'); } }, down() { SND.init(); } });
    UI.show(UI.el.title, true); const has = SAVE.d.first; UI.$('go').textContent = has ? '이어서' : '시작'; UI.show(UI.$('anew'), has); document.body.classList.remove('shut');
    UI.$('go').onclick = async () => { SND.init(); if (!alive(k)) return; SND.bell(147, .4); SAVE.d.cold ? hub() : cold(); };
    UI.$('anew').onclick = () => ask('처음부터 다시 시작할까?\n열두 자리의 기록이 지워진다.', () => { SAVE.reset(); SND.init(); cold(); });
  }
  function ask(q, yes) { const m = UI.$('ask'); UI.$('askQ').textContent = q; UI.show(m, true); UI.$('askY').onclick = () => { UI.show(m, false); yes(); }; UI.$('askN').onclick = () => UI.show(m, false); UI.$('askN').focus(); }

  /* 예배당 — 인물 없는 배경에 촛불만 */
  function chapel(dt, st, o = {}) {
    const W = FX.W, H = FX.H; GLR.begin(); const s = Math.max(H / 798, W / 955) * 1.25; GLR.draw('lisette', { rect: [-2, -2, W + 4, H + 4], anchor: [W / 2 + Math.sin(st.t * .4) * 5, H * .40 + Math.sin(st.t * .7) * 4], focus: [477, 250], scale: s, char: 0, bg: (o.bri || .5) * 2.6 * (1 - EYE.dark), sat: .7, tint: [1.0, .86, .80], time: st.t, bot: .7, top: .3, fade: 5 });
    FX.begin(); const c = FX.ctx; if (!EYE.dark) { c.save(); c.globalCompositeOperation = 'lighter'; for (let i = 0; i < 9; i++) { const x = W * (.08 + .84 * ((i * .37) % 1)), y = H * (.55 + .16 * ((i * .61) % 1)), r = FX.U * (.09 + .05 * ((i * .27) % 1)) * (1 + Math.sin(st.t * (5 + i)) * .06); FX.spark(x, y, r * 1.6, '255,140,50', .35 * (o.bri || .5) * 1.6); FX.spark(x, y, r * .3, '255,220,160', .6); } c.restore(); FX.drawMotes(st.t, .4, '255,190,120'); FX.vignette(.9); }
    if (st.man && !EYE.dark) man(st, W, H);
  }

  /* 베르너 — 무릎을 굽혀, 눈높이를 맞추고 있다. 얼굴은 끝까지 보이지 않는다 */
  function man(st, W, H) {
    const c = FX.ctx, u = FX.U * (W > H ? 1.15 : 1.06), x = W / 2 + Math.sin(st.t * .5) * u * .006, y = H * (W > H ? .60 : .52) + Math.sin(st.t * .9) * u * .006, P = (...a) => a.map((v, i) => i % 2 ? y + v * u : x + v * u);
    const body = () => { c.beginPath(); c.moveTo(...P(-.80, 1.5)); for (const b of [[-.77, .66, -.74, .24, -.52, .105], [-.41, .045, -.30, .03, -.215, -.045], [-.225, -.09, -.225, -.135, -.205, -.185], [-.185, -.175, -.165, -.17, -.142, -.17], [-.158, -.205, -.168, -.25, -.172, -.295], [-.196, -.30, -.205, -.375, -.178, -.392], [-.196, -.44, -.186, -.49, -.168, -.515], [-.172, -.53, -.180, -.538, -.19, -.545], [-.165, -.55, -.15, -.565, -.135, -.578], [-.10, -.612, -.045, -.632, .012, -.628], [.03, -.64, .048, -.645, .07, -.645], [.066, -.634, .072, -.624, .08, -.616], [.125, -.598, .158, -.56, .172, -.505], [.188, -.47, .19, -.43, .178, -.392], [.205, -.375, .196, -.30, .172, -.295], [.168, -.25, .158, -.205, .142, -.17], [.165, -.17, .185, -.175, .205, -.185], [.225, -.135, .225, -.09, .215, -.045], [.30, .03, .41, .045, .52, .105], [.74, .24, .77, .66, .80, 1.5]]) c.bezierCurveTo(...P(...b)); c.closePath(); };
    c.save(); c.globalAlpha = st.man; body(); const g = c.createLinearGradient(0, y - u * .6, 0, y + u); g.addColorStop(0, '#0b090d'); g.addColorStop(1, '#050406'); c.fillStyle = g; c.fill(); body(); c.clip(); c.globalCompositeOperation = 'lighter';
    for (const [w, a] of [[.10, .05], [.05, .10], [.018, .30], [.006, .75]]) { body(); const q = c.createLinearGradient(x - u * .7, 0, x + u * .7, 0), f = 1 + Math.sin(st.t * 7) * .12; q.addColorStop(0, `rgba(255,150,64,${a * f})`); q.addColorStop(.42, `rgba(255,130,60,${a * .25})`); q.addColorStop(.62, `rgba(150,170,210,${a * .12})`); q.addColorStop(1, `rgba(150,175,220,${a * .7})`); c.strokeStyle = q; c.lineWidth = u * w; c.stroke(); }
    // 가슴의 십자 문장, 옅은 금빛
    if (W > H) { c.restore(); return; } c.strokeStyle = 'rgba(226,189,120,.32)'; c.lineWidth = u * .008; c.beginPath(); c.moveTo(...P(0, .10)); c.lineTo(...P(0, .27)); c.moveTo(...P(-.055, .155)); c.lineTo(...P(.055, .155)); c.stroke(); c.beginPath(); c.arc(...P(0, .155), u * .022, 0, 7); c.stroke(); c.restore();
  }

  /* ==== 첫 밤 ==== */
  const TUNE = [62, 65, 69, 74, 72, 69, 65, 67, 70, 74, 79, 77, 74, 70, 69, 73, 76, 81, 79, 76, 73, 69];
  function cold() {
    const st = { t: 0, man: 1, i: 0, line: 0, wait: 0, org: 0, on: 0, early: 0, done: false, fade: 1 };
    const L = TEXT.cold, gap = [0, 1.9, 2.3, 2.3, 1.7, 1.7, 1.9, 1.8, 2.2];
    const k = go({ gear: false, update(dt) {
      st.t += dt; st.fade = Math.max(0, st.fade - dt * .6); EYE.update(dt, holdWant() && st.t > 1.2, .5); UI.eyes(EYE.dark > 0);
      if (st.done) return;
      if (EYE.dark) { st.wait += dt; if (st.i === 0) { st.i = 1; st.wait = 0; UI.hint(); UI.narrate(L[1], 'brush'); } else if (st.wait > gap[st.i] + .3) { st.wait = 0; st.i++; if (st.i >= L.length) { st.done = true; UI.narrate(TEXT.after[0], 'brush small'); UI.hint('이제, 손을 떼라.', 'dark pulse'); wakeUp(); return; } UI.narrate(L[st.i], 'brush'); if (st.i === 5) { SND.thump(); setTimeout(() => SND.clang(true), 260); } if (st.i === 6) { SND.organ(SND.mtof(82), 1.7, .13); SND.organ(SND.mtof(81), 1.2, .05); setTimeout(() => SND.thump(), 900); } if (st.i === 7) SND.thump(); }
        if (st.i < 7) { st.org -= dt; if (st.org <= 0) { const v = .035 + st.i * .012; st.org = .30; const n = TUNE[st.on++ % TUNE.length]; SND.organ(SND.mtof(n), .26, v); if (st.on % 4 === 1) SND.organ(SND.mtof(n - 24), 1.1, v * .9); } } }
      else if (st.i > 0 && !EYE.closed && EYE.since > .2 && !st.told) { st.told = true; UI.narrate(TEXT.early[Math.min(2, st.early++)], 'under'); UI.hint('누르고 있어라.', 'foot pulse'); } if (EYE.closed && st.told) { st.told = false; UI.hint(); UI.narrate(L[Math.max(1, st.i)], 'brush'); }
    }, draw(dt) { chapel(dt, st, { bri: .55 }); FX.lids(EYE.dark ? 0 : Math.max(EYE.lid, .16)); FX.veil('#060406', st.fade); FX.end(); } });
    SND.init(); (async () => { await UI.wait(1500); if (!alive(k)) return; if (!EYE.closed) { UI.narrate(L[0], 'under'); UI.hint(UI.touch() ? '화면을 누르고 있어라' : '화면(또는 스페이스)을 누르고 있어라', 'foot pulse'); } })();
    async function wakeUp() { while (IN.S.down && alive(k)) await UI.wait(60); if (!alive(k)) return; UI.unnarrate(); UI.hint(); st.man = 0; SAVE.d.cold = true; SAVE.d.first = true; SAVE.put(); await UI.wait(500); if (!alive(k)) return; await UI.lines(TEXT.threeYears); if (!alive(k)) return; await UI.lines(TEXT.hubFirst); if (alive(k)) hub('cedric'); }
  }

  /* ==== 열두 자리 ==== */
  let sel = 'cedric';
  const canSelf = () => SAVE.heard().length === 11;
  const seatOpen = id => id === 'squire' ? canSelf() : KNIGHTS[id].stage <= SAVE.stage();
  function hub(focus, msg) {
    const st = { t: 0, e: { g: [0, 0], b: 1 }, step: -1, look: 0, force: false }; SND.music('hub'); if (SAVE.d.sound) SND.init();
    const stage = SAVE.stage(); if (focus && seatOpen(focus)) sel = focus; else if (!seatOpen(sel) || SAVE.d.seats[sel]) sel = ELEVEN.find(k => KNIGHTS[k].stage === stage && !SAVE.d.seats[k]) || (canSelf() ? 'squire' : sel);
    const k = go({ gear: true, update(dt) { st.t += dt; EYE.update(dt, st.force || holdWant()); UI.eyes(EYE.dark > 0); const q = 60 / MUSIC.hub.bpm / 4, i = Math.floor((st.t + .05) / q); while (st.step < i) { st.step++; SND.tick(st.step, st.step * q - st.t, 0, q * 4); } },
      draw(dt) {
        const W = FX.W, H = FX.H; GLR.begin(); const r = UI.$('ring').getBoundingClientRect(), w = r.width * .46, h = w * .27, x = r.left + r.width / 2, y = r.top + r.height / 2, c = SAVE.d.seats[sel] === 'cut', open = seatOpen(sel);
        const f = GLR.faceOf(sel), s = Math.max(H * 1.05 / 820, W / 1000); GLR.draw(sel, { rect: [0, 0, W, H], anchor: [W / 2, H * .36], focus: f, scale: s, dark: EYE.dark, ink: EYE.ink * .35, bri: .13, sat: .5, blink: 1, time: st.t, breath: Math.sin(st.t) * .6, bg: .5, glow: .0, bot: .7, headFade: 170 });
        st.e.b = lerp(st.e.b, c ? 1 : open ? (Math.sin(st.t * .9) > .985 ? 1 : 0) : .86, 1 - Math.exp(-dt * 9)); st.e.g = [lerp(st.e.g[0], clamp((IN.S.px * W - x) / (W * .5), -1, 1), .1), lerp(st.e.g[1], clamp((IN.S.py * H - y) / (H * .4), -.8, 1), .1)];
        if (!EYE.dark) GLR.slit(sel, [x - w / 2, y - h / 2, w, h], { gaze: st.e.g, blink: st.e.b, time: st.t, dark: EYE.dark, ink: EYE.ink, span: .42, tall: 54, sat: c ? 0 : 1, bri: c ? .4 : open ? 1 : .4, glow: c ? 0 : 1.2, fade: 30 });
        FX.begin(); FX.drawMotes(st.t, EYE.dark ? .15 : .35); FX.vignette(.5); if (!EYE.dark) FX.lids(EYE.lid); else FX.eyesInDark(SAVE.cuts(), st.t, EYE.ink); FX.end();
      } });
    build(); pick(sel, true); UI.show(UI.el.hub, true); UI.$('nightBtn').onclick = () => { st.force = !st.force; UI.$('nightBtn').setAttribute('aria-pressed', st.force); }; UI.$('nightBtn').setAttribute('aria-pressed', false);
    const done = stage >= 5; UI.$('hubLine').textContent = msg || (canSelf() && !SAVE.d.endings.includes('open') ? TEXT.hubOpen[5] : done ? '시곗바늘을 되돌려, 다시 마주 앉을 수 있다.' : TEXT.hubOpen[stage]);
    UI.$('sit').onclick = () => { if (!seatOpen(sel)) return; SND.init(); SND.bell(110, .4); const id = sel; if (id === 'squire') return self(); duel(id); };
  }
  function build() {
    const ring = UI.$('ring'); ring.querySelectorAll('.seat').forEach(n => n.remove());
    SEATS.forEach(id => { const n = KNIGHTS[id], b = document.createElement('button'), a = (n.hour / 12) * Math.PI * 2 - Math.PI / 2, st = SAVE.d.seats[id] || ''; b.className = 'seat ' + st + (seatOpen(id) ? ' open' : ' lock') + (seatOpen(id) && !st ? ' fresh' : ''); b.style.left = 50 + Math.cos(a) * 41.5 + '%'; b.style.top = 50 + Math.sin(a) * 41.5 + '%'; b.dataset.id = id; const lab = seatOpen(id) ? `${n.title} ${n.name}` : '잠긴 자리'; b.setAttribute('aria-label', `${HOURS[n.hour - 1]} 자리, ${lab}${st === 'cut' ? ', 베었다' : st === 'heard' ? ', 들었다' : ''}`); const i = document.createElement('i'), e = document.createElement('em'); i.style.backgroundImage = `url(${ART[id].thumb})`; e.textContent = ROMAN[n.hour - 1]; b.append(i, e); b.onclick = () => { SND.init(); SND.bell(98 * Math.pow(2, n.hour / 12), .13); pick(id); }; ring.append(b); });
    const N = UI.$('night'); N.textContent = ''; SEATS.forEach(id => { const n = KNIGHTS[id], st = SAVE.d.seats[id], li = document.createElement('li'), b = document.createElement('b'), s = document.createElement('span'); b.textContent = HOURS[n.hour - 1]; const h = st === 'heard' || (id === 'squire' && SAVE.d.endings.includes('open')); s.textContent = h ? n.record : st === 'cut' ? '아무도 증언하지 못한다.' : '……'; li.className = h ? 'h' : st || ''; li.append(b, s); N.append(li); });
  }
  function pick(id, quiet) {
    sel = id; const n = KNIGHTS[id], st = SAVE.d.seats[id], op = seatOpen(id); UI.$('ring').querySelectorAll('.seat').forEach(b => b.classList.toggle('sel', b.dataset.id === id)); UI.$('hand').style.transform = `rotate(${n.hour * 30}deg)`;
    UI.$('pName').textContent = op ? n.name || '……' : '아직'; UI.$('pTitle').textContent = op ? n.title : HOURS[n.hour - 1] + ' 자리'; UI.$('pRumor').textContent = op ? n.rumor[0] : '눈을 감고 있다.'; UI.$('pTruth').textContent = op ? n.rumor[1] : '눈을 감고 있다.';
    const p = st === 'cut' && n.power ? `벤 눈 — ${n.power[0]}. ${n.power[1]}` : st === 'heard' ? '들었다. 그날 밤의 한 시간을.' : st === 'spared' ? '아직 하지 못한 말이 있다.' : id === 'lucia' && op && SAVE.heard().length >= 3 ? `들어 준 이들이 촛불 ${Math.min(3, Math.floor(SAVE.heard().length / 3))}개를 켜 둔다` : op && n.power && id !== 'lucia' ? `베면 ${n.power[1]}\n들으면 그날 밤 ${HOURS[n.hour - 1]} 종이 돌아온다` : ''; UI.$('pState').textContent = p; UI.$('pState').className = st || ''; const b = UI.$('sit'); b.disabled = !op; b.textContent = !op ? '잠겨 있다' : st ? '다시 마주 앉는다' : '마주 앉는다';
  }

  /* ==== 결투 ==== */
  async function duel(id, quick) {
    const k = go({ duel: true, gear: true, update: dt => { DUEL.update(dt); UI.eyes(EYE.dark > 0); }, draw: dt => DUEL.draw(dt), flick: a => DUEL.flick(a) }); const r = await DUEL.start(id, quick); if (!alive(k)) return; if (!r) return hub(id);
    const old = SAVE.d.seats[id], v = r.r === 'spared' && old === 'heard' ? 'heard' : r.r; const before = SAVE.stage(); SAVE.d.seats[id] = v; SAVE.put();
    const pool = v === 'cut' ? TEXT.cutHub : v === 'heard' ? TEXT.hearHub : TEXT.spareHub; let m = pool[Math.floor(Math.random() * pool.length)];
    if (id === 'lucia') { const c = SAVE.cuts().length, h = SAVE.heard().length; if (h < 11) return ending(c >= 6 || (v === 'cut' && c >= 4) ? 'down' : 'shut'); }
    if (canSelf() && old !== 'heard') return hub('squire', '열한 번의 종이 모두 돌아왔다. 열두째 자리에, 누가 앉아 있다.'); hub(null, SAVE.stage() !== before ? m + ' ' + (TEXT.hubOpen[SAVE.stage()] || '') : m);
  }

  /* ==== 열두째 — 아무것도 하지 않는 싸움 ==== */
  function self() {
    const st = { t: 0, candles: 3, i: -1, ready: false, bk: 0, hurt: 0, g: [0, -.4], over: false, need: 0, zoom: 0 }; const K = KNIGHTS.squire;
    const k = go({ gear: true, update(dt) { st.t += dt; const w = IN.S.down && !st.held && performance.now() - IN.S.t0 > 90 && !st.over; if (!IN.S.down) st.held = 0; EYE.update(dt, w); UI.eyes(EYE.dark > 0); st.hurt = Math.max(0, st.hurt - dt * 1.4); if (EYE.closed && Math.floor(st.t) !== st.hb) { st.hb = Math.floor(st.t); SND.heart(.45); } if (UI.sayTick(dt, EYE.dark > 0)) { SND.truth(); next(1900); } },
      draw(dt) {
        const W = FX.W, H = FX.H, tall = W < H * .8, s = (tall ? Math.max(H * 1.34 / 957, W / 480) : H * 1.6 / 957) * (1 + st.zoom), f = GLR.faceOf('squire'); st.g = [lerp(st.g[0], clamp((IN.S.px - .5) * 1.2, -.8, .8), .1), lerp(st.g[1], -.45, .1)]; const bl = Math.sin(st.t * .8) > .985 ? 1 : 0; st.bk = lerp(st.bk, Math.max(bl, st.hurt * .8), .3);
        GLR.begin(); GLR.draw('squire', { rect: [-2, -2, W + 4, H + 4], anchor: [W / 2 + FX.cam.x, H * (tall ? .36 : .42) + FX.cam.y], focus: f, scale: s, gaze: st.g, blink: st.bk, breath: Math.sin(st.t * 1.3), time: st.t, dark: EYE.dark, ink: EYE.ink, cam: [(IN.S.px - .5) * -14, 0], bg: .7, bri: .9, sat: .85, top: .6, bot: .92, flash: st.hurt * .25, flashC: [.7, .02, .05], ab: st.hurt * 8 });
        FX.begin(); if (!EYE.dark) { FX.drawMotes(st.t, .5, '220,240,255'); FX.vignette(.6); FX.lids(EYE.lid); } FX.drawSlashes(dt); FX.drawParts(dt); FX.scars(3 - st.candles); FX.candles(st.candles, 3, st.t, W / 2, H - Math.max(18, H * .028) - FX.U * .035, 1); FX.drawStamps(dt); if (st.fade) FX.veil('#060406', st.fade = Math.min(1, st.fade + dt)); FX.end();
      },
      flick(a) { if (st.over || !st.ready) return; if (EYE.closed) EYE.snap(); st.held = 1; st.candles--; st.hurt = 1; FX.slash(0, { ang: a, w: 1.6, col: '255,60,70' }); SND.slash(); SND.hurt(); FX.cam.shake = 1; buzz([50, 30, 80]); FX.stamp(['…아파.', '왜 그래.', ''][3 - st.candles - 1] || '', { size: .42, y: .62, life: 1.2 }); if (st.candles <= 0) { st.over = true; UI.unsay(); (async () => { await UI.wait(900); if (!alive(k)) return; UI.narrate('당신은, 스스로를 벴다.'); st.fade = .01; await UI.wait(2600); if (alive(k)) self(); })(); } else UI.hint('아이는 공격하지 않는다.', 'low'); } });
    SND.music(null);
    async function next(ms) { await UI.wait(ms); if (!alive(k) || st.over) return; UI.unsay(); await UI.wait(500); if (!alive(k) || st.over) return; st.i++; if (st.i < 3) { UI.say(K.talk[st.i], { who: '', need: 1.5 }); if (st.i === 0) UI.hint('아이가 올려다본다.', 'low'); else UI.hint(); return; } st.over = true; st.fade = .01; await UI.wait(1500); if (alive(k)) last(); }
    (async () => { await UI.wait(900); if (!alive(k)) return; await UI.lines([['열두째 자리.', '눈을 감고 있는 아이.'], '아이가 앉아 있다. 검을 쥐고 있지만, 들지 않는다.'], { min: 500 }); if (!alive(k)) return; st.ready = true; next(200); })();
  }

  /* ==== 마지막 종 — 이번에는, 감지 않는다 ==== */
  function last(tries = 0) {
    const place = () => { const b = slits(FX.W, FX.H).band; UI.el.narr.style.setProperty('--ny', b[0] + b[1] / 2 + 'px'); }; const st = { t: 0, man: 1, press: false, watch: false, wall: null, shown: -1, dim: null, fade: 1, bri: .55 };
    const k = go({ gear: false, update(dt) { st.t += dt; st.fade = Math.max(0, st.fade - dt * .7); const w = holdWant() && !st.end; EYE.update(dt, w, .4); UI.eyes(EYE.dark > 0); if (EYE.closed) st.press = true; st.clk = (st.clk || 0) + (EYE.closed ? 0 : dt); },
      draw(dt) { if (st.wall) { st.wall.t += dt; eyesWall(st.wall, dt, { open: (id) => id === 'squire' ? (st.wake ? 1 : 0) : KNIGHTS[id].hour <= st.shown ? 1 : 0, look: [0, st.wake ? 1 : .6], wake: st.wake, dim: st.dim }); FX.begin(); FX.vignette(.5); if (!EYE.dark) FX.lids(EYE.lid); FX.end(); } else { chapel(dt, st, { bri: st.bri }); FX.lids(EYE.dark ? 0 : Math.max(EYE.lid, .10)); FX.veil('#060406', st.fade); FX.end(); } } });
    const hold = async s => { const t0 = st.clk || 0; while (alive(k) && (st.clk || 0) - t0 < s) { await UI.wait(50); if (st.press && !st.watch) return false; } return alive(k); };
    const org = async () => { for (let i = 0; alive(k) && !st.watch; i++) { const n = TUNE[i % TUNE.length]; SND.organ(SND.mtof(n), .3, .045); if (i % 4 === 0) SND.organ(SND.mtof(n - 24), 1.2, .045); await UI.wait(330); } };
    (async () => {
      await UI.wait(1500); if (!alive(k)) return; org(); UI.narrate('눈을 감아.', 'under'); UI.hint(tries ? TEXT.finalHint : UI.touch() ? '화면을 누르고 있어라' : '화면(또는 스페이스)을 누르고 있어라', 'foot pulse');
      let ok = await hold(tries ? 4.2 : 6); if (ok) { UI.hint(); for (const l of TEXT.finalWait) { UI.narrate(l, 'under'); ok = await hold(1.5 + l.length * .11); if (!ok) break; } } if (!alive(k)) return;
      if (!ok) { UI.hint(); while (IN.S.down && !EYE.dark && alive(k)) await UI.wait(40); for (const l of TEXT.finalFail) { UI.narrate(l, 'brush'); await UI.wait(1900); if (!alive(k)) return; } return last(tries + 1); }
      st.watch = true; UI.unnarrate(); st.wall = { t: 0, e: [] }; place(); await UI.wait(900);
      for (let h = 1; h <= 11; h++) { if (!alive(k)) return; const id = SEATS[h - 1]; st.shown = h; st.dim = id; SND.bell(98 * Math.pow(2, h / 24), .5); UI.narrate(HOURS[h - 1] + ' 종.\n' + KNIGHTS[id].record, 'mid'); if (!await hold(3.3)) return; }
      st.dim = null; UI.unnarrate(); await UI.wait(700); if (!alive(k)) return; st.wake = true; SND.bell(196, .6); UI.narrate('열두째 종.\n' + KNIGHTS.squire.record, 'mid'); SAVE.d.endings.includes('open') || SAVE.d.endings.push('open'); SAVE.put(); if (!await hold(4.6)) return;
      for (const l of TEXT.finalEnd) { UI.narrate(l, 'mid'); if (!await hold(1.7 + l.length * .1)) return; } UI.unnarrate(); iris();
    })();
  }
  function iris() {
    const st = { t: 0, bk: 1, y: 0 }; const k = go({ gear: false, update(dt) { st.t += dt; EYE.update(dt, holdWant() && st.t > 9); UI.eyes(EYE.dark > 0); }, draw(dt) { portrait(st, dt); } });
    (async () => { SND.bell(294, .5); await UI.wait(1700); if (!alive(k)) return; UI.narrate(TEXT.name, 'big'); SND.bell(392, .5); await UI.wait(2600); if (!alive(k)) return; UI.hint(TEXT.nameNote, 'low'); await UI.wait(3600); if (!alive(k)) return; UI.hint(); UI.narrate('이번에는, 같은 높이에서.'); st.level = 1; await UI.wait(3800); if (!alive(k)) return; ending('open', st); })();
  }
  /* 아이의 초상 — 올려다보던 눈이, 같은 높이로 */
  function portrait(st, dt, o = {}) { const W = FX.W, H = FX.H, tall = W < H * .8, f = GLR.faceOf('squire'); st.y = lerp(st.y || 0, st.level ? 1 : 0, 1 - Math.exp(-dt * .9)); st.bk = lerp(st.bk ?? 1, o.shut ? 1 : (Math.sin(st.t * .7) > .985 ? 1 : 0), 1 - Math.exp(-dt * (st.t < 3 ? 1.3 : 14))); const s = (tall ? Math.max(H * 1.34 / 957, W / 480) : H * 1.6 / 957) * (1 + st.y * .32);
    GLR.begin(); GLR.draw('squire', { rect: [0, 0, W, H], anchor: [W / 2, H * (tall ? .36 : .42) + st.y * H * .05], focus: f, scale: s, gaze: [0, lerp(-.6, .1, st.y)], blink: st.bk, breath: Math.sin(st.t * 1.2), time: st.t, bg: o.bg ?? .95, bri: (o.bri ?? 1) * clamp(st.t / 2.2), sat: o.sat ?? 1.05, tint: o.tint || [1, 1, 1], dark: EYE.dark, ink: EYE.ink, cam: [Math.sin(st.t * .3) * 8, 0], top: .45, bot: .9 });
    FX.begin(); FX.drawMotes(st.t, .8, '255,246,220'); FX.vignette(.4); if (o.light) { const c = FX.ctx; c.save(); c.globalCompositeOperation = 'lighter'; FX.spark(W / 2, H * .08, Math.max(W, H) * .75, '255,226,160', .55 * clamp(st.t / 6)); c.restore(); } if (!EYE.dark) FX.lids(EYE.lid); FX.end(); }

  /* ==== 결말 ==== */
  function ending(kind, carry) {
    const E = TEXT.endings[kind], st = carry || { t: 0 }; if (kind === 'open') st.level = 1; const look = { down: { light: true, tint: [1.15, 1.0, .72], sat: .45, bri: .9, shut: false }, shut: { shut: true, sat: .25, bri: .6 }, open: {} }[kind];
    const k = go({ gear: false, update(dt) { st.t += dt; EYE.update(dt, false); UI.eyes(false); }, draw(dt) { portrait(st, dt, look); } }); SND.music(null); if (!SAVE.d.endings.includes(kind)) SAVE.d.endings.push(kind); SAVE.put();
    (async () => {
      await UI.wait(kind === 'open' ? 300 : 1800); if (!alive(k)) return; await UI.lines(E.lines, { min: 600 }); if (!alive(k)) return; if (kind === 'down') st.level = 1; SND.bell(kind === 'open' ? 294 : 98, .5);
      UI.$('endT').textContent = E.title; const n = SAVE.d.endings.length; UI.$('endS').textContent = `벤 자리 ${SAVE.cuts().length} · 들은 종 ${SAVE.heard().length} · 개안 ${SAVE.d.stats.gae}번`; UI.$('endN').textContent = kind === 'open' ? '끝. 눈을 뜬 채로.' : `결말 ${n} / 3. 듣지 못한 말이 남아 있다.`; UI.show(UI.el.end, true); UI.$('endB').onclick = () => hub();
    })();
  }
  return { title, hub, duel, cold, self, last, iris, ending, get cur() { return cur; }, pick };
})();
