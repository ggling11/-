/* 밤바늘 — 그리기. 검은 바탕에 평평한 색면. 금, 진홍, 자주, 크림.
   문자판 하나가 화면의 전부라서, 여기 있는 것들은 전부 "시계의 부품"처럼 보여야 한다. */
(function (root) {
  'use strict';
  const NH = (root.NH = root.NH || {});
  const TAU = Math.PI * 2;
  const P = {
    ink: '#000000', night: '#0d0818', face: '#07040f',
    gold: '#e9a53c', goldL: '#ffd98a', goldD: '#9a5a1c', goldDD: '#4d2a0d',
    cream: '#fff3dc', crim: '#c62b40', crimD: '#6e1226', crimL: '#ff6f61',
    plum: '#5a3fa6', plumD: '#2a1b5c', plumDD: '#140c30', lilac: '#b7a2ff',
    blue: '#4f6fe0', sky: '#9cc8ff', mint: '#7ff0c8',
  };
  const THEMES = {
    ember: { rimA: P.goldL, rimB: P.gold, rimC: P.goldD, inner: P.crim, innerD: P.crimD, num: P.gold, track: '#0b0612' },
    brass: { rimA: P.goldL, rimB: P.gold, rimC: P.goldD, inner: P.goldD, innerD: P.goldDD, num: P.goldL, track: '#0c0709' },
    dusk: { rimA: P.goldL, rimB: P.gold, rimC: P.goldD, inner: P.plum, innerD: P.plumD, num: P.gold, track: '#0a0714' },
    frost: { rimA: P.sky, rimB: P.blue, rimC: P.plumD, inner: P.blue, innerD: P.plumD, num: P.lilac, track: '#070818' },
    grasp: { rimA: P.lilac, rimB: P.plum, rimC: P.plumD, inner: P.gold, innerD: P.goldD, num: P.goldL, track: '#0b0718' },
  };
  // 움직이는 것들은 옛 만화처럼 "투스"로 그린다: 초당 열두 장. 박자는 열두 장(반 초)에 한 번.
  const FRAME = 1000 / 12;
  const HUE = { crimson: P.crimL, gold: P.gold, plum: P.lilac, blue: P.sky };
  const ROMAN = ['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'];
  const ang = (slot) => -Math.PI / 2 + (slot * TAU) / 12;

  function geom(S) {
    const R = S * 0.452;
    return { S, cx: S / 2, cy: S / 2, R, rt: R * 0.79, tr: R * 0.15 };
  }
  function at(g, slot, r) { const a = ang(slot); return { x: g.cx + Math.cos(a) * r, y: g.cy + Math.sin(a) * r, a }; }

  function poly(ctx, pts, fill) {
    ctx.beginPath();
    ctx.moveTo(pts[0], pts[1]);
    for (let i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1]);
    ctx.closePath();
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  }
  function disc(ctx, x, y, r, fill) { ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fillStyle = fill; ctx.fill(); }
  function ringArc(ctx, x, y, r0, r1, a0, a1, fill) {
    ctx.beginPath(); ctx.arc(x, y, r1, a0, a1); ctx.arc(x, y, r0, a1, a0, true); ctx.closePath(); ctx.fillStyle = fill; ctx.fill();
  }
  function star4(ctx, x, y, r, fill, rot) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(rot || 0);
    ctx.beginPath();
    for (let i = 0; i < 8; i++) { const rr = i % 2 ? r * 0.22 : r; const a = (i * TAU) / 8; ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); }
    ctx.closePath(); ctx.fillStyle = fill; ctx.fill(); ctx.restore();
  }

  /* 로마 숫자: 굵은 획과 가는 획, 위아래를 잇는 가로 받침. 글꼴 없이 직접 그린다. */
  function numeral(ctx, str, h, col) {
    const W = { I: 0.2, V: 0.6, X: 0.62 }, gap = 0.09;
    let total = 0; for (const ch of str) total += W[ch]; total += gap * (str.length - 1);
    let x = (-total * h) / 2;
    const thick = 0.17 * h, thin = 0.075 * h, top = -h / 2, bot = h / 2;
    ctx.fillStyle = col;
    const stroke = (x0, x1, t) => { ctx.beginPath(); ctx.moveTo(x0 - t / 2, top); ctx.lineTo(x0 + t / 2, top); ctx.lineTo(x1 + t / 2, bot); ctx.lineTo(x1 - t / 2, bot); ctx.closePath(); ctx.fill(); };
    for (const ch of str) {
      const w = W[ch] * h;
      if (ch === 'I') stroke(x + w / 2, x + w / 2, thick);
      else if (ch === 'V') { stroke(x + thick / 2, x + w / 2, thick); stroke(x + w - thin / 2, x + w / 2, thin); }
      else { stroke(x + thick / 2, x + w - thick / 2, thick); stroke(x + w - thin / 2, x + thin / 2, thin); }
      x += w + gap * h;
    }
    const bw = total * h + 0.14 * h, bh = 0.075 * h;
    ctx.fillRect(-bw / 2, top, bw, bh); ctx.fillRect(-bw / 2, bot - bh, bw, bh);
  }

  /* ---------- 문자판 ---------- */
  function base(ctx, g, th, t, o) {
    o = o || {};
    const { cx, cy, R } = g;
    // 바깥 장식: 열두 시와 세·여섯·아홉 시의 뾰족한 끝
    [0, 3, 6, 9].forEach((s, i) => {
      const a = ang(s);
      ctx.save(); ctx.translate(cx, cy); ctx.rotate(a);
      const len = R * (i === 0 ? 0.085 : 0.06);
      poly(ctx, [R * 0.985, -R * 0.03, R + len, 0, R * 0.985, R * 0.03], th.rimB);
      poly(ctx, [R * 0.985, 0, R + len, 0, R * 0.985, R * 0.03], th.rimC);
      ctx.restore();
    });
    // 테: 밝은 면, 중간 면, 어두운 면 세 토막
    ringArc(ctx, cx, cy, R * 0.955, R, 0, TAU, th.rimB);
    ringArc(ctx, cx, cy, R * 0.955, R, -Math.PI * 0.95, -Math.PI * 0.3, th.rimA);
    ringArc(ctx, cx, cy, R * 0.955, R, Math.PI * 0.12, Math.PI * 0.72, th.rimC);
    // 유닛이 서는 길
    ringArc(ctx, cx, cy, R * 0.63, R * 0.955, 0, TAU, th.track);
    ringArc(ctx, cx, cy, R * 0.615, R * 0.632, 0, TAU, th.rimC);
    disc(ctx, cx, cy, R * 0.615, P.face);
    // 분 눈금
    for (let i = 0; i < 60; i++) {
      if (i % 5 === 0) continue;
      const a = -Math.PI / 2 + (i * TAU) / 60;
      disc(ctx, cx + Math.cos(a) * R * 0.925, cy + Math.sin(a) * R * 0.925, R * 0.005, th.rimC);
    }
    // 숫자
    for (let s = 0; s < 12; s++) {
      const p = at(g, s, R * 0.5);
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.a + Math.PI / 2);
      const dim = o.dimFrom != null && ((s === 0 ? 12 : s) > o.dimFrom);
      ctx.globalAlpha = dim ? 0.22 : (o.numAlpha == null ? 0.9 : o.numAlpha);
      numeral(ctx, ROMAN[s], R * 0.115, th.num);
      ctx.restore();
    }
    // 안쪽 고리
    ringArc(ctx, cx, cy, R * 0.335, R * 0.375, 0, TAU, th.inner);
    ringArc(ctx, cx, cy, R * 0.335, R * 0.375, Math.PI * 0.05, Math.PI * 0.8, th.innerD);
    for (let s = 0; s < 12; s++) { const p = at(g, s, R * 0.41); disc(ctx, p.x, p.y, R * 0.008, th.num); }
  }

  // 칸 자리(빈 소켓)
  function socket(ctx, g, s, th, o) {
    const p = at(g, s, g.rt);
    ctx.beginPath(); ctx.arc(p.x, p.y, g.tr * 0.92, 0, TAU);
    ctx.strokeStyle = o && o.col ? o.col : 'rgba(233,165,60,0.16)';
    ctx.lineWidth = (o && o.w) || 1; ctx.stroke();
  }

  /* ---------- 바늘 ---------- */
  // 큰바늘은 칼이다. 칼끝이 유닛이 서는 길 바로 안쪽까지 닿는다.
  function longHand(ctx, g, slot, th, t, glow) { // slot에는 끊길 때의 떨림이 더해져 온다
    const { cx, cy, R } = g;
    ctx.save(); ctx.translate(cx, cy); ctx.rotate(ang(slot));
    const L = R * 0.6, w = R * 0.034;
    if (glow) { ctx.shadowColor = P.goldL; ctx.shadowBlur = R * 0.06 * glow; }
    // 꼬리(평형추)
    poly(ctx, [-R * 0.05, -w * 0.55, -R * 0.15, -w * 0.3, -R * 0.15, w * 0.3, -R * 0.05, w * 0.55], P.goldD);
    ctx.beginPath(); ctx.arc(-R * 0.185, 0, R * 0.04, 0, TAU); ctx.lineWidth = R * 0.016; ctx.strokeStyle = P.gold; ctx.stroke();
    // 날: 위쪽 밝은 면, 아래쪽 어두운 면
    poly(ctx, [R * 0.1, -w, L * 0.86, -w * 0.72, L, 0, R * 0.1, 0], P.goldL);
    poly(ctx, [R * 0.1, 0, L, 0, L * 0.86, w * 0.72, R * 0.1, w], P.gold);
    ctx.shadowBlur = 0;
    poly(ctx, [R * 0.13, -w * 0.25, L * 0.8, -w * 0.12, L * 0.8, w * 0.12, R * 0.13, w * 0.25], P.goldD);
    // 코등이
    poly(ctx, [R * 0.085, -w * 2.6, R * 0.115, -w * 2.1, R * 0.125, 0, R * 0.115, w * 2.1, R * 0.085, w * 2.6, R * 0.07, w * 1.2, R * 0.07, -w * 1.2], P.gold);
    poly(ctx, [R * 0.085, w * 2.6, R * 0.115, w * 2.1, R * 0.125, 0, R * 0.07, 0, R * 0.07, w * 1.2], P.goldD);
    star4(ctx, R * 0.097, 0, w * 0.9, P.crim, 0);
    ctx.restore();
  }
  // 작은바늘: 짧고 넓은 잎, 가운데 구멍
  function shortHand(ctx, g, slot, th) {
    const { cx, cy, R } = g;
    ctx.save(); ctx.translate(cx, cy); ctx.rotate(ang(slot));
    const L = R * 0.33, w = R * 0.05;
    poly(ctx, [0, -w * 0.45, L * 0.55, -w, L, 0, 0, 0], th.inner);
    poly(ctx, [0, 0, L, 0, L * 0.55, w, 0, w * 0.45], th.innerD);
    disc(ctx, L * 0.55, 0, w * 0.42, P.face);
    ctx.restore();
  }
  function hub(ctx, g, th) {
    disc(ctx, g.cx, g.cy, g.R * 0.055, P.gold); disc(ctx, g.cx, g.cy, g.R * 0.03, P.goldDD);
    disc(ctx, g.cx - g.R * 0.012, g.cy - g.R * 0.012, g.R * 0.012, P.goldL);
  }

  /* ---------- 적의 모습 ---------- */
  const ICON = {
    rust(ctx, r, t, u) {
      const wob = Math.sin(t * 0.004 + u.id) * 0.06;
      ctx.beginPath();
      for (let i = 0; i < 14; i++) { const rr = r * (i % 2 ? 0.5 : 0.78 + (i % 4 ? 0.06 : -0.06) + wob); const a = (i * TAU) / 14 + u.id; ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); }
      ctx.closePath(); ctx.fillStyle = '#b4511e'; ctx.fill();
      ctx.beginPath();
      for (let i = 0; i < 14; i++) { const rr = r * (i % 2 ? 0.34 : 0.5); const a = (i * TAU) / 14 + u.id + 0.2; ctx.lineTo(Math.cos(a) * rr - r * 0.06, Math.sin(a) * rr - r * 0.06); }
      ctx.closePath(); ctx.fillStyle = '#e07a2c'; ctx.fill();
      disc(ctx, -r * 0.2, -r * 0.06, r * 0.11, P.cream); disc(ctx, r * 0.16, -r * 0.06, r * 0.11, P.cream);
      disc(ctx, -r * 0.18, -r * 0.05, r * 0.05, P.ink); disc(ctx, r * 0.18, -r * 0.05, r * 0.05, P.ink);
    },
    cog(ctx, r, t) {
      ctx.save(); ctx.rotate(t * 0.0012);
      ctx.beginPath();
      const n = 8;
      for (let i = 0; i < n; i++) {
        const a0 = (i * TAU) / n, d = TAU / n;
        [[0.08, 0.62], [0.2, 0.88], [0.42, 0.88], [0.54, 0.62]].forEach(([f, rr]) => ctx.lineTo(Math.cos(a0 + d * f) * r * rr, Math.sin(a0 + d * f) * r * rr));
      }
      ctx.closePath(); ctx.fillStyle = P.gold; ctx.fill();
      ctx.beginPath(); ctx.arc(0, 0, r * 0.62, 0, Math.PI); ctx.fillStyle = P.goldD; ctx.fill();
      disc(ctx, 0, 0, r * 0.3, P.plumDD);
      for (let i = 0; i < 4; i++) { ctx.rotate(TAU / 4); ctx.fillStyle = P.goldD; ctx.fillRect(-r * 0.04, r * 0.26, r * 0.08, r * 0.3); }
      ctx.restore();
      disc(ctx, 0, 0, r * 0.1, P.goldL);
    },
    pend(ctx, r, t, u) {
      const sw = Math.sin(t * 0.003 + u.id) * 0.5;
      poly(ctx, [-r * 0.5, -r * 0.72, r * 0.5, -r * 0.72, r * 0.36, -r * 0.56, -r * 0.36, -r * 0.56], P.goldD);
      ctx.save(); ctx.translate(0, -r * 0.6); ctx.rotate(sw);
      ctx.fillStyle = P.gold; ctx.fillRect(-r * 0.04, 0, r * 0.08, r * 0.95);
      disc(ctx, 0, r * 1.0, r * 0.34, P.goldL);
      ctx.beginPath(); ctx.arc(0, r * 1.0, r * 0.34, 0.2, Math.PI + 0.2); ctx.fillStyle = P.gold; ctx.fill();
      disc(ctx, 0, r * 1.0, r * 0.12, P.crim);
      ctx.restore();
    },
    cuckoo(ctx, r, t, u) {
      const bob = Math.sin(t * 0.005 + u.id) * r * 0.04;
      ctx.save(); ctx.translate(0, bob);
      poly(ctx, [-r * 0.62, r * 0.5, -r * 0.1, -r * 0.7, r * 0.46, -r * 0.2, r * 0.3, r * 0.62], P.plum);
      poly(ctx, [-r * 0.62, r * 0.5, r * 0.3, r * 0.62, r * 0.0, r * 0.1], P.plumD);
      poly(ctx, [-r * 0.1, -r * 0.7, -r * 0.3, -r * 0.95, r * 0.08, -r * 0.6], P.crim);
      poly(ctx, [r * 0.38, -r * 0.28, r * 0.95, -r * 0.08, r * 0.4, r * 0.08], P.goldL);
      poly(ctx, [r * 0.4, -r * 0.1, r * 0.95, -r * 0.08, r * 0.4, r * 0.08], P.gold);
      disc(ctx, r * 0.1, -r * 0.2, r * 0.13, P.cream); disc(ctx, r * 0.13, -r * 0.2, r * 0.06, P.ink);
      ctx.restore();
    },
    bell(ctx, r, t, u) {
      const charged = u.intent && u.intent.k === 'hit';
      const sw = charged ? Math.sin(t * 0.02) * 0.12 : Math.sin(t * 0.002) * 0.03;
      ctx.save(); ctx.rotate(sw);
      disc(ctx, 0, r * 0.62, r * 0.14, P.crim);
      ctx.beginPath(); ctx.moveTo(-r * 0.72, r * 0.5); ctx.quadraticCurveTo(-r * 0.5, r * 0.3, -r * 0.46, -r * 0.2);
      ctx.quadraticCurveTo(-r * 0.4, -r * 0.72, 0, -r * 0.74); ctx.quadraticCurveTo(r * 0.4, -r * 0.72, r * 0.46, -r * 0.2);
      ctx.quadraticCurveTo(r * 0.5, r * 0.3, r * 0.72, r * 0.5); ctx.closePath(); ctx.fillStyle = P.gold; ctx.fill();
      ctx.beginPath(); ctx.moveTo(0, -r * 0.74); ctx.quadraticCurveTo(r * 0.4, -r * 0.72, r * 0.46, -r * 0.2);
      ctx.quadraticCurveTo(r * 0.5, r * 0.3, r * 0.72, r * 0.5); ctx.lineTo(r * 0.1, r * 0.5); ctx.closePath(); ctx.fillStyle = P.goldD; ctx.fill();
      ctx.fillStyle = P.goldL; ctx.fillRect(-r * 0.76, r * 0.44, r * 1.52, r * 0.12);
      disc(ctx, 0, -r * 0.8, r * 0.1, P.goldL);
      ctx.restore();
    },
    finger(ctx, r, t, u) {
      // 손끝과 손톱. 손가락 몸통은 문자판 밖에서 따로 그린다.
      disc(ctx, 0, 0, r * 0.92, P.plum);
      ctx.beginPath(); ctx.arc(0, 0, r * 0.92, 0.3, Math.PI + 0.3); ctx.fillStyle = P.plumD; ctx.fill();
      ctx.beginPath(); ctx.ellipse(0, -r * 0.12, r * 0.5, r * 0.6, 0, 0, TAU); ctx.fillStyle = P.lilac; ctx.fill();
      ctx.beginPath(); ctx.ellipse(r * 0.06, 0, r * 0.4, r * 0.5, 0, 0, TAU); ctx.fillStyle = '#8d77dd'; ctx.fill();
    },
  };
  ICON.index = ICON.middle = ICON.ringf = ICON.pinky = ICON.thumb = ICON.finger;

  /* ---------- 토큰 ---------- */
  // 체력은 토큰 둘레의 토막 난 고리다. 작은 시계처럼 열두 시에서 시계 방향으로 찬다.
  function hpRing(ctx, r, hp, max, col, colOff) {
    const gapA = max > 6 ? 0.1 : 0.16;
    const seg = TAU / max;
    for (let i = 0; i < max; i++) {
      const a0 = -Math.PI / 2 + i * seg + gapA / 2, a1 = -Math.PI / 2 + (i + 1) * seg - gapA / 2;
      ringArc(ctx, 0, 0, r * 1.06, r * 1.2, a0, a1, i < hp ? col : colOff);
    }
  }

  // 고무호스 다리: 마디 없는 가락 둘과 둥근 신. phase가 없으면 서 있고, 있으면 걷는 그림이다.
  function legs(ctx, r, o) {
    ctx.lineCap = 'round'; ctx.lineWidth = r * (o.w || 0.15); ctx.strokeStyle = o.col || P.cream;
    for (let i = 0; i < 2; i++) {
      const side = i ? 1 : -1;
      let hx, fx, fy, dir, mx;
      if (o.phase == null) {
        hx = side * r * 0.24; fx = side * r * 0.3 - side * (o.knock || 0); fy = o.ground; dir = side;
        mx = (hx + fx) / 2 + side * r * (0.04 + (o.bend || 0) * 1.6); // 몸이 내려앉으면 무릎이 밖으로 휜다
      } else {
        const a = (o.phase + i * 0.5) * TAU;
        hx = side * r * 0.1; dir = o.face || 1;
        fx = dir * Math.cos(a) * r * 0.44; fy = o.ground - Math.max(0, Math.sin(a)) * r * 0.26;
        mx = (hx + fx) / 2 + dir * r * 0.16;
      }
      ctx.beginPath(); ctx.moveTo(hx, o.hipY); ctx.quadraticCurveTo(mx, (o.hipY + fy) / 2, fx, fy); ctx.stroke();
      ctx.beginPath(); ctx.ellipse(fx + dir * r * 0.1, fy - r * 0.02, r * 0.2, r * 0.12, 0, 0, TAU); ctx.fillStyle = o.shoe || P.gold; ctx.fill();
    }
  }

  // 박자에 맞춘 무릎 굽힘: 내려앉고(1), 올라오고, 살짝 튀어 오른 뒤(-) 선다.
  function beat(fr, len) { const k = ((fr % len) + len) % len; return k === 0 ? 1 : k === 1 ? 0.45 : k === 2 ? -0.3 : 0; }

  /* 아이의 토큰: 얼굴이 든 회중시계에 다리가 달렸다.
     가만히 있을 때도 박자에 맞춰 무릎을 굽히고 숨을 쉰다. 걸을 때는 다리가 종종거린다.
     나이(age): 0 아이, 1 훌쩍 자람(다리가 길다), 2 늙음(굽고, 바래고, 지팡이). */
  function heroToken(ctx, r, u, t, img, o) {
    const fr = Math.floor(t / FRAME);
    const age = o.age || 0, still = !!o.still;
    const rb = r * 0.8, ground = r * 1.16;
    const walking = u.walkP != null;
    const hue = HUE[(NH.C && NH.C.heroes[u.kind] && NH.C.heroes[u.kind].hue) || 'gold'];
    // 숨: 주기가 서로 맞지 않게 아이마다 어긋난다
    const br = still ? 0 : Math.sin((t / 3234.5) * TAU + u.id * 1.7);
    const sway = still ? 0 : Math.sin((t / 5534.5) * TAU + u.id * 2.3);
    const dip = still || walking ? 0 : beat(fr, o.active ? 6 : age >= 2 ? 18 : 12) * (o.active ? 0.1 : 0.06);
    const landK = u.land ? Math.floor((t - u.land) / FRAME) : 9;
    const land = landK === 0 ? 0.14 : landK === 1 ? -0.06 : 0; // 내려설 때 한 번 눌렸다 튄다
    const hurt = (u.flash || 0) * 0.16;
    const sy = 1 + br * 0.02 - land - hurt - Math.max(0, dip) * 0.3, sx = 1 - br * 0.012 + land * 0.8 + hurt * 0.8 + Math.max(0, dip) * 0.22;
    const legLen = r * (age === 1 ? 0.66 : 0.44);
    let cy = ground - legLen - rb * 1.2 + dip * r; // 다리는 체력 고리 아래로 드러난다
    let phase = null;
    if (walking) { phase = (u.walkP * 2) % 1; cy -= r * (0.06 + Math.abs(Math.sin(phase * TAU)) * 0.07); }
    const shiver = o.danger && !walking && !still ? (fr % 2 ? 1 : -1) * r * 0.035 : 0;
    const tilt = sway * 0.05 + (age >= 2 ? 0.2 * (u.face || 1) : 0) + (walking ? 0.1 * (u.face || 1) : 0);
    ctx.save();
    ctx.translate(0, ground); ctx.scale(sx, sy); ctx.translate(0, -ground);
    if (age >= 2) { // 지팡이
      const cx = (u.face || 1) * r * 0.78;
      ctx.lineCap = 'round'; ctx.lineWidth = r * 0.09; ctx.strokeStyle = P.goldD;
      ctx.beginPath(); ctx.moveTo(cx, ground); ctx.lineTo(cx, cy + rb * 0.2); ctx.arc(cx - (u.face || 1) * r * 0.12, cy + rb * 0.2, r * 0.12, u.face < 0 ? Math.PI : 0, u.face < 0 ? 0 : Math.PI, u.face >= 0); ctx.stroke();
    }
    legs(ctx, r, { ground, hipY: cy + rb * 0.7, phase, face: u.face || 1, col: age >= 2 ? '#cfc6b8' : P.cream, shoe: hue, knock: shiver, bend: Math.max(0, dip) });
    ctx.translate(shiver * 0.5, cy); ctx.rotate(tilt);
    hpRing(ctx, rb, u.hp, u.max, P.goldL, 'rgba(120,70,20,0.5)');
    disc(ctx, 0, 0, rb, P.plumDD);
    if (img && img.complete && img.naturalWidth) {
      ctx.save(); ctx.beginPath(); ctx.arc(0, 0, rb * 0.98, 0, TAU); ctx.clip();
      ctx.drawImage(img, -rb, -rb, rb * 2, rb * 2);
      if (age > 0) { // 빛이 바랜다
        ctx.globalCompositeOperation = 'saturation';
        if (ctx.globalCompositeOperation === 'saturation') { ctx.globalAlpha = age === 1 ? 0.45 : 0.95; ctx.fillStyle = '#808080'; ctx.fillRect(-rb, -rb, rb * 2, rb * 2); }
        ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = age === 1 ? 0.08 : 0.2; ctx.fillStyle = P.cream; ctx.fillRect(-rb, -rb, rb * 2, rb * 2); ctx.globalAlpha = 1;
      }
      ctx.restore();
    }
    ctx.beginPath(); ctx.arc(0, 0, rb, 0, TAU); ctx.lineWidth = Math.max(1, rb * 0.07); ctx.strokeStyle = P.goldD; ctx.stroke();
    overlays(ctx, rb, u, t);
    ctx.restore();
  }

  function overlays(ctx, r, u, t) {
    if (u.flash > 0) { ctx.globalAlpha = Math.min(1, u.flash); disc(ctx, 0, 0, r * 1.02, u.flashCol || P.cream); ctx.globalAlpha = 1; }
    if (u.stun > 0) { // 멈춤: 토큰 위에 멎은 두 줄
      ctx.globalAlpha = 0.6; disc(ctx, 0, 0, r, P.plumDD); ctx.globalAlpha = 1;
      ctx.fillStyle = P.lilac; ctx.fillRect(-r * 0.3, -r * 0.34, r * 0.2, r * 0.68); ctx.fillRect(r * 0.1, -r * 0.34, r * 0.2, r * 0.68);
    }
    if (u.ward) { star4(ctx, r * 0.78, -r * 0.78, r * 0.3, P.sky, t * 0.002); }
  }

  function token(ctx, g, u, t, img, o) {
    o = o || {};
    const r = g.tr * (u.scale || 1);
    ctx.save();
    ctx.translate(o.x, o.y);
    if (u.side === 'hero') heroToken(ctx, r, u, t, img, o);
    else {
      // 적은 엇박에 들썩인다. 손가락은 들썩이지 않는다.
      const fr = Math.floor(t / FRAME);
      const dip = o.still || u.kin === 'hand' ? 0 : Math.max(0, beat(fr + 6, 12)) * 0.05 + (u.flash || 0) * 0.12;
      const legged = u.kind === 'rust';
      const rb = legged ? r * 0.86 : r, ground = r * 1.16;
      ctx.translate(0, r); ctx.scale(1 + dip * 0.7, 1 - dip); ctx.translate(0, -r);
      if (legged) {
        const walking = u.walkP != null;
        legs(ctx, r, { ground, hipY: r * 0.4, phase: walking ? (u.walkP * 2) % 1 : null, face: u.face || 1, col: '#e07a2c', shoe: '#b4511e', w: 0.12 });
        ctx.translate(0, -r * 0.16 - (walking ? Math.abs(Math.sin(u.walkP * 2 * TAU)) * r * 0.08 : 0));
      }
      hpRing(ctx, rb, u.hp, u.max, P.crimL, 'rgba(110,18,38,0.55)');
      disc(ctx, 0, 0, rb, u.kin === 'hand' ? P.plumDD : '#160a1c');
      ctx.save(); ctx.beginPath(); ctx.arc(0, 0, rb * 0.98, 0, TAU); ctx.clip();
      const ic = ICON[u.kind] || ICON.rust;
      ic(ctx, rb * 0.86, t + (u.spin || 0), u);
      ctx.restore();
      ctx.beginPath(); ctx.arc(0, 0, rb, 0, TAU); ctx.lineWidth = Math.max(1, rb * 0.06); ctx.strokeStyle = P.crimD; ctx.stroke();
      overlays(ctx, rb, u, t);
    }
    ctx.restore();
  }

  /* ---------- 길에서 만나는 이들 ---------- */
  // 셋 다 시계 부품에 다리가 달린 것들이다. 아이들과 같은 박자로 들썩인다.
  const NPC = {
    key(ctx, r, t) { // 태엽 할멈: 나비 모양 태엽 감개
      const fr = Math.floor(t / FRAME), dip = beat(fr, 12) * 0.07;
      legs(ctx, r, { ground: r * 1.05, hipY: r * 0.5, col: P.cream, shoe: P.crim, bend: Math.max(0, dip) });
      ctx.save(); ctx.translate(0, dip * r); ctx.rotate(Math.sin((t / 4200) * TAU) * 0.06);
      ctx.fillStyle = P.goldD; ctx.fillRect(-r * 0.1, -r * 0.05, r * 0.2, r * 0.75);
      ctx.fillStyle = P.gold; ctx.fillRect(-r * 0.2, r * 0.45, r * 0.4, r * 0.16);
      [-1, 1].forEach((sd) => { ctx.beginPath(); ctx.ellipse(sd * r * 0.42, -r * 0.3, r * 0.4, r * 0.3, sd * 0.35, 0, TAU); ctx.fillStyle = sd < 0 ? P.goldL : P.gold; ctx.fill(); disc(ctx, sd * r * 0.44, -r * 0.3, r * 0.15, P.face); });
      disc(ctx, 0, -r * 0.24, r * 0.2, P.gold);
      disc(ctx, -r * 0.07, -r * 0.26, r * 0.035, P.ink); disc(ctx, r * 0.07, -r * 0.26, r * 0.035, P.ink);
      poly(ctx, [-r * 0.3, -r * 0.52, 0, -r * 0.78, r * 0.3, -r * 0.52, 0, -r * 0.42], P.crim); // 머릿수건
      ctx.restore();
    },
    chick(ctx, r, t) { // 길 잃은 뻐꾸기: 아직 작다
      const fr = Math.floor(t / FRAME), dip = beat(fr, 6) * 0.08;
      legs(ctx, r, { ground: r * 1.05, hipY: r * 0.45, col: P.goldL, shoe: P.gold, w: 0.08, bend: Math.max(0, dip) });
      ctx.save(); ctx.translate(0, dip * r + r * 0.05); ctx.rotate(Math.sin((t / 2600) * TAU) * 0.12);
      disc(ctx, 0, 0, r * 0.58, P.plum);
      ctx.beginPath(); ctx.arc(0, 0, r * 0.58, 0.4, Math.PI + 0.4); ctx.fillStyle = P.plumD; ctx.fill();
      poly(ctx, [-r * 0.1, -r * 0.5, -r * 0.24, -r * 0.86, r * 0.08, -r * 0.56], P.crim);
      poly(ctx, [r * 0.4, -r * 0.16, r * 0.92, -r * 0.02, r * 0.4, r * 0.12], P.goldL);
      disc(ctx, r * 0.14, -r * 0.14, r * 0.17, P.cream); disc(ctx, r * 0.18, -r * 0.14, r * 0.08, P.ink);
      ctx.restore();
    },
    glass(ctx, r, t) { // 모래시계 장수
      const fr = Math.floor(t / FRAME), dip = beat(fr, 12) * 0.06;
      legs(ctx, r, { ground: r * 1.05, hipY: r * 0.55, col: P.cream, shoe: P.plum, bend: Math.max(0, dip) });
      ctx.save(); ctx.translate(0, dip * r);
      poly(ctx, [-r * 0.5, -r * 0.6, r * 0.5, -r * 0.6, r * 0.06, 0, r * 0.5, r * 0.6, -r * 0.5, r * 0.6, -r * 0.06, 0], P.plumD);
      const k = (t / 9000) % 1; // 모래가 떨어진다
      poly(ctx, [-r * 0.36 * (1 - k), -r * 0.46 + k * r * 0.4, r * 0.36 * (1 - k), -r * 0.46 + k * r * 0.4, r * 0.04, -r * 0.04, -r * 0.04, -r * 0.04], P.goldL);
      poly(ctx, [-r * 0.4, r * 0.52, r * 0.4, r * 0.52, r * 0.4 * (1 - k * 0.8), r * 0.52 - k * r * 0.34, -r * 0.4 * (1 - k * 0.8), r * 0.52 - k * r * 0.34], P.gold);
      if (fr % 2) { ctx.fillStyle = P.goldL; ctx.fillRect(-r * 0.015, 0, r * 0.03, r * 0.5); }
      ctx.fillStyle = P.gold; ctx.fillRect(-r * 0.6, -r * 0.7, r * 1.2, r * 0.12); ctx.fillRect(-r * 0.6, r * 0.58, r * 1.2, r * 0.12);
      disc(ctx, -r * 0.14, -r * 0.84, r * 0.05, P.cream); disc(ctx, r * 0.14, -r * 0.84, r * 0.05, P.cream);
      poly(ctx, [-r * 0.44, -r * 0.94, r * 0.44, -r * 0.94, r * 0.26, -r * 1.3, -r * 0.26, -r * 1.3], P.crim); // 모자
      ctx.fillStyle = P.crimD; ctx.fillRect(-r * 0.6, -r * 0.98, r * 1.2, r * 0.08);
      ctx.restore();
    },
  };

  /* ---------- 한 장짜리 그림에 숨 불어넣기 ----------
     뼈대를 심을 수 없으니 그림을 가로 띠로 잘라 띠마다 조금씩 다르게 움직인다.
     가슴께 띠가 늘었다 줄고(숨), 위로 갈수록 좌우로 더 흔들린다(머리와 머리카락이 늦게 따라온다). 발은 붙어 있다. */
  function Puppet(canvas, opt) {
    opt = opt || {};
    const out = canvas.getContext('2d');
    // 띠가 겹치는 자리가 두 번 칠해지지 않게, 한 장씩 따로 그린 다음 통째로 얹는다
    const buf = document.createElement('canvas'), ctx = buf.getContext('2d');
    const seed = Math.random() * 9;
    const layers = []; // { img, a, to }
    let raf = 0, on = false, lastFr = -1, lastSrc = '';
    const still = root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches;
    function set(src) {
      if (src === lastSrc) return; lastSrc = src;
      const img = new Image(); img.src = src;
      layers.forEach((l) => { l.to = 0; });
      layers.push({ img, a: layers.length ? 0 : 1, to: 1 });
      lastFr = -1;
    }
    function warp(im, alpha, t, w, h) {
      const iw = im.naturalWidth, ih = im.naturalHeight;
      const sc = Math.min(w / iw, h / ih), dw = iw * sc, dh = ih * sc;
      const x0 = opt.align === 'left' ? 0 : (w - dw) / 2, N = 32, sh = ih / N;
      const br = Math.sin((t / 3234.5) * TAU + seed), sway = Math.sin((t / 5534.5) * TAU + seed * 2);
      let y = (h + dh) / 2;
      for (let i = N - 1; i >= 0; i--) {
        const v = (i + 0.5) / N, up = 1 - v;
        const chest = Math.max(0, 1 - Math.abs(v - 0.5) / 0.22);
        const hgt = (dh / N) * (1 + br * 0.022 * chest);
        y -= hgt;
        const dx = sway * dw * 0.007 * up * up + Math.sin((t / 2134.5) * TAU + v * 5 + seed) * dw * 0.002 * up;
        ctx.drawImage(im, 0, i * sh, iw, sh, x0 + dx, y, dw, hgt + 0.7);
      }
    }
    function frame(ts) {
      if (!on) return;
      raf = requestAnimationFrame(frame);
      const fr = Math.floor(ts / FRAME);
      if (fr === lastFr) return; lastFr = fr;
      const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return;
      const dpr = Math.min(2, root.devicePixelRatio || 1);
      if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) { canvas.width = buf.width = Math.round(w * dpr); canvas.height = buf.height = Math.round(h * dpr); }
      out.setTransform(1, 0, 0, 1, 0, 0); out.clearRect(0, 0, canvas.width, canvas.height);
      for (let i = layers.length - 1; i >= 0; i--) { const l = layers[i]; l.a += Math.sign(l.to - l.a) * Math.min(Math.abs(l.to - l.a), opt.fade || 0.12); if (l.to === 0 && l.a <= 0) layers.splice(i, 1); }
      layers.forEach((l) => {
        if (!(l.img.complete && l.img.naturalWidth)) return;
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, w, h);
        warp(l.img, 1, still ? 0 : fr * FRAME, w, h);
        out.globalAlpha = l.a * (opt.alpha || 1); out.drawImage(buf, 0, 0); out.globalAlpha = 1;
      });
    }
    return {
      set,
      start() { if (!on) { on = true; lastFr = -1; raf = requestAnimationFrame(frame); } },
      stop() { on = false; cancelAnimationFrame(raf); },
    };
  }

  // 손가락 몸통: 문자판 밖에서 테를 넘어 손끝 자리까지 뻗어 온다. 바깥으로 갈수록 어둠에 묻힌다.
  function fingerBody(ctx, g, slot, k, alpha) {
    const { cx, cy, R } = g;
    const a = ang(slot), w = g.tr * 0.98;
    ctx.save(); ctx.translate(cx, cy); ctx.rotate(a); ctx.globalAlpha = alpha == null ? 1 : alpha;
    const r0 = g.rt + (1 - k) * R * 0.9, r1 = R * 1.7;
    const grad = (c) => { const gr = ctx.createLinearGradient(R * 0.95, 0, R * 1.36, 0); gr.addColorStop(0, c); gr.addColorStop(1, 'rgba(0,0,0,0)'); return gr; };
    ctx.fillStyle = grad(P.plumD); ctx.fillRect(r0, -w, r1 - r0, w * 2);
    ctx.fillStyle = grad(P.plumDD); ctx.fillRect(r0, w * 0.1, r1 - r0, w * 0.9);
    ctx.fillStyle = grad(P.plum); ctx.fillRect(r0, -w, r1 - r0, w * 0.3);
    ctx.fillStyle = 'rgba(183,162,255,0.22)'; ctx.fillRect(r0 + R * 0.2, -w, R * 0.016, w * 2);
    ctx.restore();
  }

  /* ---------- 적의 수 표시 ---------- */
  // 적에서 맞을 칸으로 가는 붉은 줄. 가까우면 길을 따라 휘고, 멀면 문자판을 가로지른다.
  function intentLine(ctx, g, from, to, alpha, strong, col) {
    const d = NH.E.delta(Math.round(from), to);
    ctx.save(); ctx.globalAlpha = alpha; ctx.strokeStyle = col || (strong ? P.crimL : P.crim); ctx.lineWidth = strong ? 2 : 1.2;
    ctx.setLineDash(strong ? [] : [4, 4]);
    const rIn = g.rt - g.tr * 1.42;
    if (Math.abs(d) <= 3) {
      const a0 = ang(from), a1 = ang(from + d);
      ctx.beginPath(); ctx.arc(g.cx, g.cy, rIn, a0, a1, d < 0); ctx.stroke();
    } else {
      const p0 = at(g, from, rIn), p1 = at(g, to, rIn);
      ctx.beginPath(); ctx.moveTo(p0.x, p0.y); ctx.lineTo(p1.x, p1.y); ctx.stroke();
    }
    ctx.setLineDash([]);
    const p = at(g, to, rIn);
    ctx.translate(p.x, p.y); ctx.rotate(p.a);
    poly(ctx, [g.tr * 0.34, 0, -g.tr * 0.1, -g.tr * 0.24, -g.tr * 0.1, g.tr * 0.24], col || (strong ? P.crimL : P.crim));
    ctx.restore();
  }

  // 제 시각: 기술이 돌아오는 숫자의 테 바깥에 아이 얼굴이 붙어 있다. 기술을 쓴 아이의 것은 밝게 뛴다.
  function hourMark(ctx, g, slot, img, o) {
    const p = at(g, slot, g.R * 1.052), r = g.R * 0.05;
    ctx.save(); ctx.translate(p.x, p.y);
    ctx.save(); ctx.rotate(p.a); poly(ctx, [-g.R * 0.05, -r * 0.5, -g.R * 0.1, 0, -g.R * 0.05, r * 0.5], o.spent ? P.cream : P.goldD); ctx.restore();
    if (o.spent) { ctx.globalAlpha = 0.35 + 0.45 * (0.5 + Math.sin(o.t * 0.006) * 0.5); ctx.beginPath(); ctx.arc(0, 0, r * 1.55, 0, TAU); ctx.lineWidth = 1.5; ctx.strokeStyle = P.cream; ctx.stroke(); }
    ctx.globalAlpha = o.spent ? 1 : 0.55;
    disc(ctx, 0, 0, r * 1.16, o.spent ? P.cream : P.goldD);
    disc(ctx, 0, 0, r, P.plumDD);
    if (img && img.complete && img.naturalWidth) { ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.clip(); ctx.drawImage(img, -r, -r, r * 2, r * 2); }
    ctx.restore();
  }

  // 피해 예고 딱지: 토큰 안쪽에 붙는 붉은 마름모와 숫자
  function badge(ctx, x, y, r, txt, fill, ink) {
    ctx.save(); ctx.translate(x, y);
    poly(ctx, [0, -r * 1.15, r * 1.15, 0, 0, r * 1.15, -r * 1.15, 0], fill);
    ctx.fillStyle = ink || P.cream; ctx.font = `900 ${Math.round(r * 1.25)}px "Gothic A1", "Apple SD Gothic Neo", sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(txt, 0, r * 0.08);
    ctx.restore();
  }

  function label(ctx, x, y, txt, size, col, alpha, stroke) {
    ctx.save(); ctx.globalAlpha = alpha == null ? 1 : alpha;
    ctx.font = `900 ${Math.round(size)}px "Gothic A1", "Apple SD Gothic Neo", sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round'; ctx.lineWidth = size * 0.28; ctx.strokeStyle = stroke || P.ink; ctx.strokeText(txt, x, y);
    ctx.fillStyle = col; ctx.fillText(txt, x, y);
    ctx.restore();
  }

  // 하늘에 던져 둔 칼(자투리의 쾅)
  function skySword(ctx, x, y, r, t, drop) {
    ctx.save(); ctx.translate(x, y + Math.sin(t * 0.004) * r * 0.08 * (1 - drop)); ctx.scale(1 + drop * 0.6, 1 + drop * 0.6);
    poly(ctx, [0, r * 0.95, -r * 0.2, r * 0.2, -r * 0.2, -r * 0.5, 0, -r * 0.5], P.goldL);
    poly(ctx, [0, r * 0.95, r * 0.2, r * 0.2, r * 0.2, -r * 0.5, 0, -r * 0.5], P.gold);
    ctx.fillStyle = P.goldD; ctx.fillRect(-r * 0.46, -r * 0.62, r * 0.92, r * 0.16);
    ctx.fillStyle = P.crim; ctx.fillRect(-r * 0.09, -r * 1.0, r * 0.18, r * 0.4);
    star4(ctx, 0, -r * 1.08, r * 0.2, P.goldL, 0);
    ctx.restore();
  }

  // 손아귀 표식: 테를 바깥에서 움켜쥔 보라색 손가락 셋
  function graspMark(ctx, g, slot, closed, t) {
    const p = at(g, slot, g.R * 1.0);
    ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.a);
    const s = g.R * 0.062 * (closed ? 1.2 + Math.sin(t * 0.008) * 0.1 : 1);
    const col = closed ? P.lilac : P.plum, colD = closed ? P.plum : P.plumD;
    disc(ctx, s * 1.5, 0, s * 1.25, colD);
    [-1, 0, 1].forEach((k) => {
      ctx.save(); ctx.translate(s * 1.2, k * s * 0.8); ctx.rotate(k * 0.22);
      poly(ctx, [0, -s * 0.36, -s * 2.0, -s * 0.3, -s * 2.5, 0, -s * 2.0, s * 0.3, 0, s * 0.36], col);
      poly(ctx, [0, 0, -s * 2.5, 0, -s * 2.0, s * 0.3, 0, s * 0.36], colD);
      ctx.restore();
    });
    ctx.restore();
  }

  NH.D = { P, THEMES, ROMAN, TAU, FRAME, HUE, legs, beat, NPC, Puppet, hourMark, ang, geom, at, poly, disc, ringArc, star4, numeral, base, socket, longHand, shortHand, hub, ICON, hpRing, token, fingerBody, intentLine, badge, label, skySword, graspMark };
})(typeof globalThis !== 'undefined' ? globalThis : this);
