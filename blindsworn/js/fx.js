/* 덧그리기 — 눈꺼풀, 붉은 실, 칼날, 불꽃, 촛불. 전부 2D 캔버스. */
const FX = (() => {
  let cv, c, W = 1, H = 1, U = 1, dpr = 1, glow = {}, lashes = [];
  const parts = [], slashes = [], stamps = [];
  const cam = { x: 0, y: 0, shake: 0, zoom: 0 };
  const TAU = Math.PI * 2, clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a) * t;
  const dirv = i => [Math.cos(i * Math.PI / 4), Math.sin(i * Math.PI / 4)];
  const ease = t => 1 - Math.pow(1 - clamp(t), 3);
  function glowOf(col) {
    if (glow[col]) return glow[col]; const s = document.createElement('canvas'); s.width = s.height = 64; const x = s.getContext('2d');
    const g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, `rgba(${col},1)`); g.addColorStop(.25, `rgba(${col},.45)`); g.addColorStop(1, `rgba(${col},0)`); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return glow[col] = s;
  }
  const spark = (x, y, r, col, a = 1) => { c.globalAlpha = a; c.drawImage(glowOf(col), x - r, y - r, r * 2, r * 2); c.globalAlpha = 1; };
  function init(canvas) { cv = canvas; c = cv.getContext('2d'); for (let i = 0; i < 34; i++) lashes.push([(i + .5 + (Math.random() - .5) * .5) / 34, .6 + Math.random() * .7, (Math.random() - .5) * .5]); }
  function resize(w, h) { W = w; H = h; U = Math.min(w, h * .62); dpr = Math.min(devicePixelRatio || 1, 2); cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
  const center = () => [W / 2, H * (W > H ? .54 : .5)];
  function reach(i) { const [dx, dy] = dirv(i), [x, y] = center(); const m = 14; let r = 1e9; if (Math.abs(dx) > .01) r = Math.min(r, (dx > 0 ? W - x - m : x - m) / Math.abs(dx)); if (Math.abs(dy) > .01) r = Math.min(r, (dy > 0 ? H * .9 - y : y - H * .1) / Math.abs(dy)); return Math.min(r, U * .82); }

  /* ---- 눈꺼풀 ---- */
  function lids(k) {
    if (k <= .002) return; const cy = H * .5, A = (1 - k) * 1.25 * H, N = 26;
    const yT = u => cy + H * .03 - A * (1 - .5 * u * u), yB = u => cy + H * .03 + A * (.92 - .5 * u * u);
    c.fillStyle = '#060406'; c.beginPath(); c.moveTo(-2, -2); for (let i = 0; i <= N; i++) { const u = i / N * 2 - 1; c.lineTo(i / N * W, yT(u)); } c.lineTo(W + 2, -2); c.fill();
    c.beginPath(); c.moveTo(-2, H + 2); for (let i = 0; i <= N; i++) { const u = i / N * 2 - 1; c.lineTo(i / N * W, yB(u)); } c.lineTo(W + 2, H + 2); c.fill();
    if (k < .995) { // 속눈썹
      c.strokeStyle = '#060406'; c.lineCap = 'round'; const L = H * .06 * (.5 + k * .5);
      for (const [p, l, b] of lashes) { const u = p * 2 - 1, x = p * W, y = yT(u) - 2; c.lineWidth = Math.max(1.5, U * .007); c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + u * L * .35 * l, y + L * .6 * l, x + (u * .9 + b * .3) * L * l, y + L * l); c.stroke(); }
      c.globalAlpha = .35; c.lineWidth = U * .02; c.beginPath(); for (let i = 0; i <= N; i++) { const u = i / N * 2 - 1; i ? c.lineTo(i / N * W, yT(u)) : c.moveTo(0, yT(u)); } c.stroke(); c.globalAlpha = 1;
    }
  }
  /* ---- 붉은 실 ---- */
  function thread(o) {
    const [cx, cy] = center(), [dx, dy] = dirv(o.dir), R = reach(o.dir), nx = -dy, ny = dx, t = o.time, hot = clamp(o.hot || 0);
    const col = o.col || '255,34,44', a = o.alpha; if (a <= .01) return;
    const amp = (o.still ? .6 : 2.2 + hot * 5) * (U / 420), N = 22, seed = o.seed || 0;
    const pt = k => { const r = lerp(U * .07, R, k), env = Math.sin(Math.min(1, k * 1.02) * Math.PI), w = (Math.sin(k * 19 + t * 23 + seed) + Math.sin(k * 41 - t * 31 + seed * 2) * .5) * amp * env; return [cx + dx * r + nx * w, cy + dy * r + ny * w]; };
    c.save(); c.globalCompositeOperation = 'lighter'; c.lineCap = 'round'; if (o.dash) c.setLineDash([U * .022, U * .03]);
    const path = () => { c.beginPath(); for (let i = 0; i <= N; i++) { const p = pt(i / N); i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]); } };
    for (const [w, al] of [[.040, .07], [.018, .16], [.0065, .95]]) { path(); c.strokeStyle = `rgba(${col},${al * a})`; c.lineWidth = U * w * (.8 + hot * .7); c.stroke(); }
    c.setLineDash([]);
    const s = pt(1); spark(s[0], s[1], U * (.06 + hot * .03), col, a * .8);
    if (o.bead != null) { const k = clamp(1 - o.bead), p = pt(k), q = pt(Math.min(1, k + .09)); c.strokeStyle = `rgba(255,235,225,${a})`; c.lineWidth = U * .013; c.beginPath(); c.moveTo(p[0], p[1]); c.lineTo(q[0], q[1]); c.stroke(); spark(p[0], p[1], U * .055, '255,150,130', a); spark(p[0], p[1], U * .022, '255,255,255', a); }
    c.restore();
    if (o.order) { const p = pt(.985), r = U * .036; c.globalAlpha = Math.min(1, a * 1.25); c.fillStyle = '#0a0506'; c.beginPath(); c.arc(p[0], p[1], r, 0, TAU); c.fill(); c.strokeStyle = `rgba(${col},1)`; c.lineWidth = 1.5; c.stroke(); c.fillStyle = '#ffe9e0'; c.font = `${U * .046}px "Song Myung",serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(o.order, p[0], p[1] + 1); c.globalAlpha = 1; }
  }
  /* 가운데 감은 눈 / 뜬 눈 표식 */
  function heartEye(open, tight, a, col = '255,34,44') {
    const [x, y] = center(), w = U * .062; c.save(); c.globalAlpha = a; c.translate(x, y); c.strokeStyle = `rgb(${col})`; c.lineWidth = Math.max(1.5, U * .006); c.lineCap = 'round';
    const h = w * .62 * open; c.beginPath(); c.moveTo(-w, 0); c.quadraticCurveTo(0, w * .62, w, 0); c.stroke(); c.beginPath(); c.moveTo(-w, 0); c.quadraticCurveTo(0, w * .62 - h * 2, w, 0); c.stroke();
    if (open < .5) for (let i = -2; i <= 2; i++) { const u = i / 2.6; c.beginPath(); c.moveTo(u * w, w * .31 * (1 - u * u)); c.lineTo(u * w * 1.28, w * .31 * (1 - u * u) + w * .26); c.stroke(); } else { c.beginPath(); c.arc(0, 0, w * .2, 0, TAU); c.fillStyle = `rgb(${col})`; c.fill(); }
    if (tight > 0) { c.globalAlpha = a * tight; c.beginPath(); c.arc(0, 0, w * (1.35 + (1 - tight) * 3.4), 0, TAU); c.lineWidth = Math.max(1.2, U * .0045); c.stroke(); }
    c.restore();
  }
  function ring(k, col, a, solid) { // 빛/응시 고리
    const [x, y] = center(), r = lerp(U * .62, U * .11, clamp(k)); c.save(); c.globalCompositeOperation = 'lighter'; c.strokeStyle = `rgba(${col},${a})`; c.lineWidth = U * lerp(.004, .02, clamp(k)); c.beginPath(); c.arc(x, y, r, 0, TAU); c.stroke(); c.strokeStyle = `rgba(${col},${a * .18})`; c.lineWidth = U * .07; c.stroke();
    if (solid) { c.strokeStyle = `rgba(${col},${a * .9})`; c.lineWidth = U * .006; for (let i = 0; i < 24; i++) { const g = i / 24 * TAU, q = r * (1.05 + .05 * (i % 2)); c.beginPath(); c.moveTo(x + Math.cos(g) * q, y + Math.sin(g) * q); c.lineTo(x + Math.cos(g) * q * 1.12, y + Math.sin(g) * q * 1.12); c.stroke(); } } c.restore();
  }
  /* ---- 뜬 눈에 보이는 칼 ---- phase 0..1 = 들어 올림, 1..2 = 내리침 */
  function blade(dir, phase, accent, glint, a = 1) {
    const [cx, cy] = center(), [dx, dy] = dirv(dir), nx = -dy, ny = dx, D = Math.max(W, H);
    const up = ease(Math.min(1, phase)), st = clamp(phase - 1), rim = Math.min(reach(dir) * 1.1, U * .9), hold = Math.min(rim * .62, U * .34);
    const tip = lerp(rim * 1.25, hold, up) + (phase < 1 ? Math.sin(phase * 9) * 2 : 0) - ease(st) * (hold + D * .55);
    const L = D * 1.0, bw = U * .052, sway = (1 - up) * U * .1; const ox = cx + nx * sway, oy = cy + ny * sway;
    const P = (r, w) => [ox + dx * r + nx * w, oy + dy * r + ny * w];
    c.save(); c.globalAlpha = a * clamp(phase * 2.2) * (1 - clamp((st - .7) / .3));
    const A = P(tip, 0), B = P(tip + U * .12, bw * .55), C2 = P(tip + L, bw), D2 = P(tip + L, -bw), E = P(tip + U * .12, -bw * .55);
    const g = c.createLinearGradient(...P(tip, bw), ...P(tip, -bw)); g.addColorStop(0, '#0d0f14'); g.addColorStop(.38, '#3b414c'); g.addColorStop(.49, '#dfe6ee'); g.addColorStop(.52, '#6a717d'); g.addColorStop(.8, '#20242c'); g.addColorStop(1, '#a8b2bf');
    c.fillStyle = g; c.beginPath(); c.moveTo(...A); c.lineTo(...B); c.lineTo(...C2); c.lineTo(...D2); c.lineTo(...E); c.closePath(); c.fill();
    c.strokeStyle = `rgba(${accent.join()},.9)`; c.lineWidth = 1.4; c.stroke();
    if (st > 0) { c.globalCompositeOperation = 'lighter'; const t0 = P(tip, 0), t1 = P(rim * 1.2, 0); const g2 = c.createLinearGradient(...t0, ...t1); g2.addColorStop(0, `rgba(${accent.join()},.85)`); g2.addColorStop(1, `rgba(${accent.join()},0)`); c.strokeStyle = g2; c.lineWidth = bw * 2.4 * (1 - st); c.beginPath(); c.moveTo(...t0); c.lineTo(...t1); c.stroke(); }
    if (glint > 0) { c.globalCompositeOperation = 'lighter'; const q = P(tip + U * .1, 0), r = U * .34 * glint; c.globalAlpha = glint; spark(q[0], q[1], r * .55, '255,255,255', glint); c.strokeStyle = `rgba(255,255,255,${glint})`; for (const [ax, ay, l] of [[1, 0, 1], [0, 1, .62]]) { c.lineWidth = U * .006 * glint; c.beginPath(); c.moveTo(q[0] - ax * r * l, q[1] - ay * r * l); c.lineTo(q[0] + ax * r * l, q[1] + ay * r * l); c.stroke(); } }
    c.restore();
  }
  /* ---- 베기 ---- */
  function slash(dir, o = {}) { const ang = o.ang != null ? o.ang : dir * Math.PI / 4, p = o.at || center(); slashes.push({ x: p[0], y: p[1], a: ang, t: 0, life: o.life || .34, len: (o.len || 1) * U * 1.15, w: (o.w || 1) * U * .045, col: o.col || '255,250,240', core: o.core || '255,255,255', bend: (Math.random() - .5) * .18 }); }
  function drawSlashes(dt) {
    for (let i = slashes.length - 1; i >= 0; i--) {
      const s = slashes[i]; s.t += dt; const k = s.t / s.life; if (k >= 1) { slashes.splice(i, 1); continue; }
      const dx = Math.cos(s.a), dy = Math.sin(s.a), nx = -dy, ny = dx, h = ease(k * 3.4), tl = ease((k - .18) * 1.5), w = s.w * (1 - k) * (1 - k * .4), L = s.len;
      const a0 = lerp(-L, L, tl), a1 = lerp(-L, L, h), b = s.bend * L; const Q = (r, o) => { const u = r / L; return [s.x + dx * r + nx * (o + b * (1 - u * u)), s.y + dy * r + ny * (o + b * (1 - u * u))]; };
      c.save(); c.globalCompositeOperation = 'lighter';
      for (const [m, col, al] of [[3.2, s.col, .16], [1.5, s.col, .45], [.62, s.core, 1]]) { c.fillStyle = `rgba(${col},${al * (1 - k * k)})`; c.beginPath(); const N = 12; for (let j = 0; j <= N; j++) { const u = j / N, r = lerp(a0, a1, u), q = Q(r, Math.sin(u * Math.PI) * w * m * .5); j ? c.lineTo(...q) : c.moveTo(...q); } for (let j = N; j >= 0; j--) { const u = j / N, r = lerp(a0, a1, u), q = Q(r, -Math.sin(u * Math.PI) * w * m * .5); c.lineTo(...q); } c.fill(); }
      c.restore();
    }
  }
  /* 틈에 드러난 금 */
  function wound(x, y, dir, k, a, time) {
    const g = dir * Math.PI / 4, dx = Math.cos(g), dy = Math.sin(g), nx = -dy, ny = dx, L = U * .3 * ease(k); c.save(); c.globalCompositeOperation = 'lighter'; c.lineCap = 'round'; c.lineJoin = 'round';
    for (const [w, al] of [[.05, .1], [.02, .3], [.007, 1]]) { c.strokeStyle = `rgba(255,${w < .01 ? 236 : 190},${w < .01 ? 180 : 80},${al * a})`; c.lineWidth = U * w; c.beginPath(); for (let i = 0; i <= 9; i++) { const u = i / 9 * 2 - 1, j = ((i * 7919) % 13 / 13 - .5) * U * .028 * (1 - Math.abs(u)); const px = x + dx * u * L + nx * j, py = y + dy * u * L + ny * j; i ? c.lineTo(px, py) : c.moveTo(px, py); } c.stroke(); }
    // 어느 쪽으로 긋는지 흐르는 빛
    const p = (time * 1.5) % 1, u = p * 2 - 1; spark(x + dx * u * L, y + dy * u * L, U * .05, '255,240,200', a * Math.sin(p * Math.PI)); c.restore();
  }
  /* ---- 입자 ---- */
  function burst(x, y, n, o = {}) { for (let i = 0; i < n; i++) { const g = o.ang != null ? o.ang + (Math.random() - .5) * (o.cone || 1) : Math.random() * TAU, v = (o.v || 1) * U * (.4 + Math.random() * 1.6); parts.push({ x, y, vx: Math.cos(g) * v, vy: Math.sin(g) * v, t: 0, life: (o.life || .5) * (.5 + Math.random()), r: (o.r || 1) * U * .008 * (.5 + Math.random()), col: o.col || '255,220,170', kind: o.kind || 'spark', g: o.g == null ? 1.2 : o.g }); } if (parts.length > 420) parts.splice(0, parts.length - 420); }
  const motes = Array.from({ length: 26 }, () => ({ x: Math.random(), y: Math.random(), z: .3 + Math.random() * .7, p: Math.random() * 9 }));
  function drawMotes(t, a, col = '255,240,214') { c.save(); c.globalCompositeOperation = 'lighter'; for (const m of motes) { const x = ((m.x + t * .008 * m.z + Math.sin(t * .3 + m.p) * .02) % 1 + 1) % 1 * W, y = ((m.y - t * .012 * m.z) % 1 + 1) % 1 * H; spark(x, y, U * .012 * m.z, col, a * (.35 + .35 * Math.sin(t * 1.3 + m.p))); } c.restore(); }
  function drawParts(dt) {
    c.save(); for (let i = parts.length - 1; i >= 0; i--) { const p = parts[i]; p.t += dt; if (p.t > p.life) { parts.splice(i, 1); continue; } p.vx *= Math.exp(-dt * 2.6); p.vy = p.vy * Math.exp(-dt * 2.6) + p.g * U * dt; p.x += p.vx * dt; p.y += p.vy * dt; const k = 1 - p.t / p.life; if (p.kind === 'ink') { c.globalCompositeOperation = 'source-over'; c.globalAlpha = Math.min(1, k * 2); c.fillStyle = `rgb(${p.col})`; c.beginPath(); c.arc(p.x, p.y, p.r * (1 + (1 - k) * 1.2), 0, TAU); c.fill(); } else { c.globalCompositeOperation = 'lighter'; c.globalAlpha = k; c.strokeStyle = `rgb(${p.col})`; c.lineWidth = p.r; c.beginPath(); c.moveTo(p.x, p.y); c.lineTo(p.x - p.vx * .03, p.y - p.vy * .03); c.stroke(); } } c.restore(); c.globalAlpha = 1;
  }
  /* ---- 글자 도장 ---- */
  function stamp(text, o = {}) { stamps.push({ text, t: 0, life: o.life || .8, size: o.size || 1, col: o.col || '#fff5ea', y: o.y == null ? .5 : o.y, sp: o.sp || .1, sub: o.sub }); while (stamps.length > 2) stamps.shift(); }
  function drawStamps(dt) {
    for (let i = stamps.length - 1; i >= 0; i--) { const s = stamps[i]; s.t += dt; const k = s.t / s.life; if (k >= 1) { stamps.splice(i, 1); continue; } const inn = ease(k * 7), a = k > .6 ? 1 - (k - .6) / .4 : 1, z = U * .2 * s.size * lerp(1.45, 1, inn); c.save(); c.globalAlpha = a * inn; c.font = `${z}px "Song Myung",serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; const ch = [...s.text], gap = z * (1 + s.sp), x0 = W / 2 - gap * (ch.length - 1) / 2, y = H * s.y; c.lineJoin = 'round'; c.strokeStyle = 'rgba(8,4,6,.85)'; c.lineWidth = z * .1; ch.forEach((q, j) => c.strokeText(q, x0 + j * gap, y)); c.fillStyle = s.col; ch.forEach((q, j) => c.fillText(q, x0 + j * gap, y)); c.restore(); }
  }
  /* ---- 촛불 ---- */
  function candles(n, max, t, x, y, a = 1) {
    const g = U * .072; c.save(); c.globalAlpha = a; for (let i = 0; i < max; i++) { const px = x + (i - (max - 1) / 2) * g, h = U * (.05 - .006 * ((i * 5) % 3)); c.fillStyle = '#cfc4ae'; c.globalAlpha = a * (i < n ? .9 : .28); c.beginPath(); c.roundRect ? c.roundRect(px - U * .0105, y - h, U * .021, h, 2) : c.rect(px - U * .0105, y - h, U * .021, h); c.fill(); if (i < n) { const f = Math.sin(t * 9 + i * 2.1) * .12 + Math.sin(t * 17 + i) * .08; c.globalCompositeOperation = 'lighter'; spark(px, y - h - U * .016, U * (.075 + f * .1), '255,150,50', a * .55); c.globalAlpha = a; c.fillStyle = '#ffd58a'; c.beginPath(); c.moveTo(px - U * .008, y - h - U * .008); c.quadraticCurveTo(px - U * .012, y - h - U * .02, px + f * U * .02, y - h - U * .042); c.quadraticCurveTo(px + U * .012, y - h - U * .02, px + U * .008, y - h - U * .008); c.closePath(); c.fill(); c.globalCompositeOperation = 'source-over'; } } c.restore(); }
  /* 숨 — 가운데서 양쪽으로 줄어드는 실 한 가닥 */
  function breath(k, x, y, a, dark, warn) { const w = U * .3; c.save(); c.globalAlpha = a; c.lineCap = 'round'; c.strokeStyle = 'rgba(255,255,255,.14)'; c.lineWidth = 2; c.beginPath(); c.moveTo(x - w, y); c.lineTo(x + w, y); c.stroke(); c.strokeStyle = warn ? '#ff2f3c' : dark ? '#ffe9df' : 'rgba(255,240,225,.7)'; c.lineWidth = dark ? 3.5 : 2; c.beginPath(); c.moveTo(x - w * k, y); c.lineTo(x + w * k, y); c.stroke(); c.restore(); }
  /* 서약 — 이름 아래 금줄. 깎일수록 끊어진다 */
  function oath(k, x, y, w, col, t) { c.save(); c.strokeStyle = 'rgba(255,255,255,.13)'; c.lineWidth = 1; c.beginPath(); c.moveTo(x - w, y); c.lineTo(x + w, y); c.stroke(); c.strokeStyle = `rgb(${col.join()})`; c.lineWidth = 2.5; c.beginPath(); c.moveTo(x - w * k, y); c.lineTo(x + w * k, y); c.stroke(); if (k > 0) for (const s of [-1, 1]) { c.save(); c.translate(x + s * w * k, y); c.rotate(Math.PI / 4); c.fillStyle = `rgb(${col.join()})`; c.fillRect(-3, -3, 6, 6); c.restore(); } c.restore(); }
  function eyesInDark(list, t, a) { // 벤 자들의 눈이 어둠에 남는다
    list.forEach((id, i) => { const col = KNIGHTS[id].eye.join(), s = i * 2.399, x = W * (.5 + .44 * Math.cos(s + t * .05)), y = H * (.5 + .40 * Math.sin(s * 1.7 + t * .04)), bl = Math.sin(t * .7 + i * 1.9) > .93 ? .1 : 1, r = U * .02; for (const d of [-1, 1]) { c.save(); c.translate(x + d * U * .034, y); c.scale(1, .42 * bl); spark(0, 0, r * 1.8, col, a * .6); spark(0, 0, r * .6, '255,255,255', a * .6); c.restore(); } });
  }
  function scars(n) { if (!n) return; c.save(); c.strokeStyle = 'rgba(150,8,18,.55)'; c.lineCap = 'round'; for (let i = 0; i < n; i++) { const x = W * (i % 2 ? .97 : .03), y = H * (.3 + .19 * i), g = (i % 2 ? 2.4 : .7); for (let j = 0; j < 3; j++) { c.lineWidth = U * (.012 - j * .003); c.beginPath(); c.moveTo(x + j * 9, y + j * 12); c.quadraticCurveTo(x + Math.cos(g) * U * .12, y + Math.sin(g) * U * .1, x + Math.cos(g) * U * .22, y + Math.sin(g) * U * .26 + j * 9); c.stroke(); } } c.restore(); }
  function veil(col, a) { if (a <= 0) return; c.globalAlpha = Math.min(1, a); c.fillStyle = col; c.fillRect(-60, -60, W + 120, H + 120); c.globalAlpha = 1; }
  function vignette(a, col = '6,3,5') { if (a <= .01) return; const g = c.createRadialGradient(W / 2, H * .45, Math.min(W, H) * .25, W / 2, H * .5, Math.hypot(W, H) * .56); g.addColorStop(0, `rgba(${col},0)`); g.addColorStop(1, `rgba(${col},${a})`); c.fillStyle = g; c.fillRect(-60, -60, W + 120, H + 120); }
  function begin() { c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, W, H); c.save(); c.translate(cam.x, cam.y); }
  function end() { c.restore(); }
  function step(dt, calm) { cam.shake = Math.max(0, cam.shake - dt * 3.2); const s = cam.shake * cam.shake * U * .05 * (calm ? .35 : 1), t = performance.now() / 1000; cam.x = Math.sin(t * 71) * s; cam.y = Math.cos(t * 83) * s; cam.zoom *= Math.exp(-dt * 7); }
  return { init, resize, lids, thread, heartEye, ring, blade, slash, drawSlashes, wound, burst, drawParts, drawMotes, stamp, drawStamps, candles, breath, oath, eyesInDark, scars, veil, vignette, begin, end, step, cam, center, reach, dirv, spark, clear() { parts.length = slashes.length = stamps.length = 0; cam.shake = cam.zoom = 0; }, get U() { return U; }, get W() { return W; }, get H() { return H; }, get ctx() { return c; }, clamp, lerp, ease };
})();
