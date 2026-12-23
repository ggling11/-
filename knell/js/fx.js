// KNELL — 화면 위에 덧그리는 효과: 유리가 깨지는 장면과 불티.
// #fx 캔버스 하나를 쓰고, 그릴 것이 있을 때만 돈다.

let canvas, ctx, raf = 0, last = 0;
let shards = [];
let sparks = [];

function fit() {
  const r = canvas.getBoundingClientRect();
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  if (canvas.width !== Math.round(r.width * dpr) || canvas.height !== Math.round(r.height * dpr)) {
    canvas.width = Math.round(r.width * dpr);
    canvas.height = Math.round(r.height * dpr);
  }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return r;
}

function loop(t) {
  const dt = Math.min(0.05, (t - last) / 1000 || 0.016);
  last = t;
  const r = fit();
  ctx.clearRect(0, 0, r.width, r.height);
  for (const s of shards) {
    s.life -= dt;
    s.vy += 900 * dt;
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    s.rot += s.vr * dt;
    const a = Math.max(0, Math.min(1, s.life / 0.5));
    ctx.save();
    ctx.globalAlpha = a;
    ctx.translate(s.x, s.y);
    ctx.rotate(s.rot);
    ctx.beginPath();
    ctx.moveTo(s.p[0], s.p[1]);
    ctx.lineTo(s.p[2], s.p[3]);
    ctx.lineTo(s.p[4], s.p[5]);
    ctx.closePath();
    ctx.clip();
    if (s.img) ctx.drawImage(s.img, s.sx, s.sy, s.sw, s.sh, -s.cx, -s.cy, s.w, s.h);
    ctx.fillStyle = s.tint;
    ctx.fillRect(-s.w, -s.h, s.w * 2, s.h * 2);
    ctx.restore();
    ctx.save();
    ctx.globalAlpha = a * 0.8;
    ctx.translate(s.x, s.y);
    ctx.rotate(s.rot);
    ctx.strokeStyle = s.edge;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(s.p[0], s.p[1]);
    ctx.lineTo(s.p[2], s.p[3]);
    ctx.lineTo(s.p[4], s.p[5]);
    ctx.closePath();
    ctx.stroke();
    ctx.restore();
  }
  shards = shards.filter((s) => s.life > 0 && s.y < r.height + 200);
  ctx.globalCompositeOperation = 'lighter';
  for (const p of sparks) {
    p.life -= dt;
    p.vy += p.g * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    const a = Math.max(0, p.life / p.max);
    ctx.globalAlpha = a;
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r * (0.4 + a * 0.6), 0, 7);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
  sparks = sparks.filter((p) => p.life > 0);
  raf = shards.length || sparks.length ? requestAnimationFrame(loop) : 0;
}

function kick() {
  if (!raf) {
    last = performance.now();
    raf = requestAnimationFrame(loop);
  }
}

export const fx = {
  init(el) {
    canvas = el;
    ctx = canvas.getContext('2d');
  },
  // 화면 좌표의 사각형(rect)에 그려진 그림이 유리처럼 깨져 떨어진다.
  //   image: HTMLImageElement (cover 로 맞춘다, 위쪽 기준)   tint: 조각에 덧씌울 색
  shatter(image, rect, { tint = 'rgba(179,18,42,.35)', edge = 'rgba(242,220,156,.8)', arch = true } = {}) {
    if (!canvas) return;
    const host = canvas.getBoundingClientRect();
    const x0 = rect.left - host.left;
    const y0 = rect.top - host.top;
    const w = rect.width;
    const h = rect.height;
    // cover 맞춤
    let sx = 0, sy = 0, sw = 1, sh = 1;
    if (image && image.naturalWidth) {
      const ir = image.naturalWidth / image.naturalHeight;
      const rr = w / h;
      if (ir > rr) {
        sh = image.naturalHeight;
        sw = sh * rr;
        sx = (image.naturalWidth - sw) / 2;
      } else {
        sw = image.naturalWidth;
        sh = sw / rr;
        sy = 0;
      }
    }
    const cols = 6, rows = 8;
    const pts = [];
    for (let j = 0; j <= rows; j++) {
      for (let i = 0; i <= cols; i++) {
        const jx = i === 0 || i === cols ? 0 : (Math.random() - 0.5) * (w / cols) * 0.7;
        const jy = j === 0 || j === rows ? 0 : (Math.random() - 0.5) * (h / rows) * 0.7;
        pts.push([(i / cols) * w + jx, (j / rows) * h + jy]);
      }
    }
    const P = (i, j) => pts[j * (cols + 1) + i];
    const inArch = (x, y) => !arch || y > h * 0.24 || Math.abs(x - w / 2) < (y / (h * 0.24)) * (w / 2);
    for (let j = 0; j < rows; j++) {
      for (let i = 0; i < cols; i++) {
        const quads = Math.random() < 0.5 ? [[P(i, j), P(i + 1, j), P(i, j + 1)], [P(i + 1, j), P(i + 1, j + 1), P(i, j + 1)]] : [[P(i, j), P(i + 1, j), P(i + 1, j + 1)], [P(i, j), P(i + 1, j + 1), P(i, j + 1)]];
        for (const tri of quads) {
          const cx = (tri[0][0] + tri[1][0] + tri[2][0]) / 3;
          const cy = (tri[0][1] + tri[1][1] + tri[2][1]) / 3;
          if (!inArch(cx, cy)) continue;
          const dx = cx - w / 2;
          const dy = cy - h * 0.45;
          const d = Math.hypot(dx, dy) || 1;
          const force = 140 + Math.random() * 260;
          shards.push({
            img: image && image.naturalWidth ? image : null,
            sx, sy, sw, sh, w, h, cx, cy,
            p: [tri[0][0] - cx, tri[0][1] - cy, tri[1][0] - cx, tri[1][1] - cy, tri[2][0] - cx, tri[2][1] - cy],
            x: x0 + cx, y: y0 + cy,
            vx: (dx / d) * force + (Math.random() - 0.5) * 80,
            vy: (dy / d) * force - 120 - Math.random() * 140,
            rot: 0, vr: (Math.random() - 0.5) * 9,
            life: 1.1 + Math.random() * 0.9,
            tint, edge,
          });
        }
      }
    }
    kick();
  },
  burst(x, y, color = '#f2dc9c', n = 30, speed = 320) {
    if (!canvas) return;
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const v = speed * (0.3 + Math.random() * 0.9);
      const life = 0.4 + Math.random() * 0.8;
      sparks.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60, g: 380, r: 1.2 + Math.random() * 2.4, life, max: life, color });
    }
    kick();
  },
  // 요소의 가운데에서 불티
  burstAt(elm, color, n, speed) {
    if (!canvas || !elm) return;
    const host = canvas.getBoundingClientRect();
    const r = elm.getBoundingClientRect();
    this.burst(r.left - host.left + r.width / 2, r.top - host.top + r.height / 2, color, n, speed);
  },
  clear() {
    shards = [];
    sparks = [];
  },
};
