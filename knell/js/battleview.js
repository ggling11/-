// KNELL — 성문 앞 전투의 화면. battle.js 의 엔진을 그리고, 손가락과 키를 엔진에 전한다.
import { audio } from './audio.js';
import { img, KNIGHT } from './data.js';

const F_HEAD = '"Song Myung", "Noto Serif KR", "Noto Serif CJK KR", "Nanum Myeongjo", serif';
const F_DISP = '"Grenze Gotisch", "Song Myung", "Noto Serif KR", serif';
const KEYS = [
  ['KeyA', 'KeyS', 'KeyD'],
  ['KeyJ', 'KeyK', 'KeyL'],
  ['ArrowLeft', 'ArrowDown', 'ArrowRight'],
  ['Digit1', 'Digit2', 'Digit3'],
];
const COL = { strike: '#f08a2b', heavy: '#ff3b4f', twin: '#f2dc9c', howl: '#8a4fd0', gold: '#f2dc9c', bone: '#ebe3d0', blood: '#ff4a5c' };

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const ease = (t) => 1 - Math.pow(1 - clamp(t, 0, 1), 3);

function loadImage(src) {
  const im = new Image();
  im.decoding = 'async';
  im.src = src;
  return im;
}

function cubic(p0, p1, p2, p3, t) {
  const u = 1 - t;
  return u * u * u * p0 + 3 * u * u * t * p1 + 3 * u * t * t * p2 + t * t * t * p3;
}

// opts: { canvas, battle, nightLabel, eclipse, banner(html|null), hints:{howl,twin}, onEnd(result, info) }
export function createBattleView(opts) {
  const { canvas, battle: b } = opts;
  const c = canvas.getContext('2d');
  const boss = b.beast.boss ? loadImage(img(b.beast.boss, 'card')) : null;
  const cards = b.kn.map((k) => loadImage(img(k.id, 'card')));
  let W = 0, H = 0, dpr = 1;
  let L = null; // 배치
  let bg = null; // 미리 그려 둔 배경
  let raf = 0, lastT = 0, running = true, paused = false, ended = false, endAt = 0;
  let hitstop = 0, shake = 0, flash = 0, flashCol = '#fff', redVig = 0, zoom = 0;
  let hpShown = b.hp, hpLag = b.hp;
  const A = { stagger: 0, staggerDir: 1, flash: 0, lean: 0, leanTo: 0, gazeX: 0, gazeY: 0.6, jaw: 0, raise: [0, 0], dead: 0, hurt: 0, inhale: 0 };
  const K = b.kn.map(() => ({ lunge: 0, flash: 0, hit: 0, jolt: 0, label: null, veil: 0 }));
  let slashes = [], rings = [], sparks = [], stamps = [], claws = [], scars = [], fog = [];
  const ticked = new Set();
  let comboShown = 0, comboPop = 0;
  let bannerUntil = 0, bannerHold = false;
  let hesitated = 0;
  const touch = 'ontouchstart' in window || navigator.maxTouchPoints > 0;

  for (let i = 0; i < 16; i++) fog.push({ x: Math.random(), y: 0.35 + Math.random() * 0.4, r: 0.2 + Math.random() * 0.3, v: (Math.random() - 0.5) * 0.012, a: 0.03 + Math.random() * 0.05 });

  // ── 배치
  function layout() {
    const r = canvas.getBoundingClientRect();
    dpr = Math.min(2, window.devicePixelRatio || 1);
    W = Math.max(200, r.width);
    H = Math.max(300, r.height);
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    const n = b.kn.length;
    const gap = clamp(W * 0.025, 8, 18);
    const cw = Math.min((W - gap * 4) / 3, H * 0.27, 210);
    const ch = cw * 1.33;
    const total = n * cw + (n - 1) * gap;
    const x0 = (W - total) / 2;
    const y = H - ch - (touch ? 22 : 40);
    const top = 58;
    const bottom = y - 26;
    L = {
      cards: b.kn.map((_, i) => ({ x: x0 + i * (cw + gap), y, w: cw, h: ch, cx: x0 + i * (cw + gap) + cw / 2, cy: y + ch * 0.44 })),
      cw, ch, top, bottom,
      bx: W / 2, by: top + (bottom - top) * 0.56, s: Math.min(W * 0.27, (bottom - top) * 0.3),
    };
    paintBg();
  }

  function archPath(g, inset) {
    // 넓은 화면에서는 문이 가로로 퍼지지 않게 가운데에 세운다
    const half = (Math.min(W, (L.bottom - L.top) * 1.05 + 200) / 2) * 0.86;
    const xl = W / 2 - half + inset, xr = W / 2 + half - inset;
    const ys = L.top + (L.bottom - L.top) * 0.42;
    const yt = Math.max(6, L.top - 30) + inset;
    g.beginPath();
    g.moveTo(xl, L.bottom + 40);
    g.lineTo(xl, ys);
    g.quadraticCurveTo(xl, yt + (ys - yt) * 0.25, W / 2, yt);
    g.quadraticCurveTo(xr, yt + (ys - yt) * 0.25, xr, ys);
    g.lineTo(xr, L.bottom + 40);
    g.closePath();
  }

  function paintBg() {
    bg = document.createElement('canvas');
    bg.width = canvas.width;
    bg.height = canvas.height;
    const g = bg.getContext('2d');
    g.scale(dpr, dpr);
    g.fillStyle = '#0a0810';
    g.fillRect(0, 0, W, H);
    // 돌벽의 줄눈
    g.strokeStyle = 'rgba(255,255,255,.025)';
    g.lineWidth = 1;
    for (let y = 20; y < L.bottom + 40; y += 34) {
      g.beginPath();
      g.moveTo(0, y);
      g.lineTo(W, y);
      g.stroke();
    }
    // 성문 너머의 밤
    g.save();
    archPath(g, 0);
    g.clip();
    const sky = g.createLinearGradient(0, 0, 0, L.bottom + 40);
    if (opts.eclipse) {
      sky.addColorStop(0, '#12060c');
      sky.addColorStop(0.6, '#2a0a14');
      sky.addColorStop(1, '#0a0508');
    } else {
      sky.addColorStop(0, '#0c1030');
      sky.addColorStop(0.6, '#241a4a');
      sky.addColorStop(1, '#0a0812');
    }
    g.fillStyle = sky;
    g.fillRect(0, 0, W, H);
    // 달
    const mx = W * 0.5, my = L.top + (L.bottom - L.top) * 0.2, mr = L.s * 0.62;
    const halo = g.createRadialGradient(mx, my, mr * 0.6, mx, my, mr * 2.6);
    halo.addColorStop(0, opts.eclipse ? 'rgba(255,60,80,.5)' : 'rgba(220,210,255,.28)');
    halo.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = halo;
    g.fillRect(0, 0, W, H);
    g.beginPath();
    g.arc(mx, my, mr, 0, 7);
    g.fillStyle = opts.eclipse ? '#07040a' : '#e9e4d2';
    g.fill();
    if (opts.eclipse) {
      g.lineWidth = 3;
      g.strokeStyle = '#ff4a5c';
      g.stroke();
    } else {
      g.fillStyle = 'rgba(120,110,150,.25)';
      for (const [dx, dy, rr] of [[-0.3, -0.2, 0.22], [0.25, 0.1, 0.3], [-0.1, 0.4, 0.16]]) {
        g.beginPath();
        g.arc(mx + dx * mr, my + dy * mr, rr * mr, 0, 7);
        g.fill();
      }
    }
    // 마른 나무
    g.strokeStyle = 'rgba(5,4,8,.9)';
    for (let i = 0; i < 7; i++) {
      const x = W * (0.1 + i * 0.135) + (i % 2) * 9;
      const h = (L.bottom - L.top) * (0.3 + ((i * 37) % 10) * 0.03);
      g.lineWidth = 3 + (i % 3);
      g.beginPath();
      g.moveTo(x, L.bottom + 40);
      g.lineTo(x + (i % 2 ? 6 : -5), L.bottom - h);
      g.stroke();
      g.lineWidth = 1.5;
      for (let j = 1; j < 4; j++) {
        g.beginPath();
        g.moveTo(x, L.bottom - h * j * 0.25);
        g.lineTo(x + (j % 2 ? 1 : -1) * (14 + j * 5), L.bottom - h * j * 0.25 - 18);
        g.stroke();
      }
    }
    const gr = g.createLinearGradient(0, L.bottom - 80, 0, L.bottom + 40);
    gr.addColorStop(0, 'rgba(5,4,8,0)');
    gr.addColorStop(1, 'rgba(5,4,8,1)');
    g.fillStyle = gr;
    g.fillRect(0, L.bottom - 80, W, 130);
    g.restore();
    // 문틀
    archPath(g, 0);
    g.lineWidth = 7;
    g.strokeStyle = '#050408';
    g.stroke();
    archPath(g, -7);
    g.lineWidth = 1.5;
    g.strokeStyle = 'rgba(200,165,90,.55)';
    g.stroke();
    // 아래 어둠
    const fl = g.createLinearGradient(0, L.bottom, 0, H);
    fl.addColorStop(0, 'rgba(8,7,11,0)');
    fl.addColorStop(0.35, 'rgba(8,7,11,1)');
    g.fillStyle = fl;
    g.fillRect(0, L.bottom, W, H - L.bottom);
  }

  // ── 입력
  function catchUp(ts) {
    if (!lastT) lastT = ts;
    const dt = clamp(ts - lastT, 0, 50);
    lastT = Math.max(lastT, ts);
    if (!paused && hitstop <= 0 && dt > 0) b.update(dt);
  }
  function press(i, ts) {
    if (paused || ended || i < 0 || i >= b.kn.length) return;
    audio.unlock();
    catchUp(ts);
    b.tap(i);
    drain();
  }
  function onPointer(e) {
    e.preventDefault();
    const r = canvas.getBoundingClientRect();
    const x = e.clientX - r.left, y = e.clientY - r.top;
    if (!L || y < L.cards[0].y - 30) return;
    let best = -1, bd = 1e9;
    L.cards.forEach((cd, i) => {
      const d = Math.abs(x - cd.cx);
      if (d < bd && d < cd.w * 0.5 + 12) {
        bd = d;
        best = i;
      }
    });
    if (best >= 0) press(best, e.timeStamp || performance.now());
  }
  function onKey(e) {
    if (e.repeat) return;
    for (const set of KEYS) {
      const i = set.indexOf(e.code);
      if (i >= 0) {
        e.preventDefault();
        const n = b.kn.length;
        press(n === 3 ? i : n === 2 ? (i === 0 ? 0 : i === 2 ? 1 : -1) : 0, e.timeStamp || performance.now());
        return;
      }
    }
  }
  canvas.addEventListener('pointerdown', onPointer);
  window.addEventListener('keydown', onKey);
  window.addEventListener('resize', layout);

  // ── 엔진이 알려 준 일
  function label(i, text, color, big) {
    K[i].label = { text, color, t: 0, big };
  }
  function spark(x, y, color, n, speed) {
    for (let j = 0; j < n; j++) {
      const a = Math.random() * Math.PI * 2;
      const v = speed * (0.25 + Math.random());
      const life = 0.25 + Math.random() * 0.5;
      sparks.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - speed * 0.2, life, max: life, color, r: 1 + Math.random() * 2.2 });
    }
  }
  function say(html, ms, hold) {
    opts.banner(html);
    bannerHold = !!hold;
    bannerUntil = hold ? Infinity : b.t + ms;
  }

  function drain() {
    const evs = b.events.splice(0);
    for (const e of evs) {
      switch (e.type) {
        case 'fight':
          if (!b.tutorial) opts.banner(null);
          break;
        case 'telegraph': {
          audio.telegraph((e.tHit - b.t) / 1000, e.kind);
          A.leanTo = (L.cards[e.i].cx - L.bx) / (W * 0.5);
          if (e.twin && opts.hints && (opts.hints.twin | 0) < 2 && !ticked.has('twin')) {
            ticked.add('twin');
            opts.hints.twin = (opts.hints.twin | 0) + 1;
            say('<b>쌍격.</b> 두 기사를 <b>동시에</b> 받으세요. 남은 한 명이 크게 벱니다.', 2600);
          }
          break;
        }
        case 'parry': {
          const cd = L.cards[e.i];
          K[e.i].flash = 1;
          K[e.i].jolt = 1;
          audio.clang(e.quality === 'perfect', e.kind === 'h');
          spark(cd.cx, cd.y + cd.h * 0.2, e.quality === 'perfect' ? '#fff' : COL.strike, e.quality === 'perfect' ? 26 : 14, 420);
          rings.push({ x: cd.cx, y: cd.cy, r0: cd.w * 0.42, r1: cd.w * 1.1, t: 0, life: 0.35, color: e.quality === 'perfect' ? '#fff' : COL.strike, w: 4 });
          label(e.i, e.quality === 'perfect' ? '받기' : '버팀', e.quality === 'perfect' ? COL.gold : COL.bone);
          hitstop = Math.max(hitstop, e.quality === 'perfect' ? 55 : 30);
          shake = Math.max(shake, 5);
          break;
        }
        case 'gap':
          A.stagger = 1;
          A.staggerDir = e.parriers.length ? (L.cards[e.parriers[0]].cx > L.bx ? -1 : 1) : 1;
          break;
        case 'twinParry':
          flash = 0.35;
          flashCol = COL.gold;
          break;
        case 'swing':
          K[e.i].lunge = 1;
          audio.swing();
          break;
        case 'strike': {
          const cd = L.cards[e.i];
          const col = KNIGHT[b.kn[e.i].id] ? KNIGHT[b.kn[e.i].id].color : '#fff';
          const dir = cd.cx < L.bx ? 1 : -1;
          const span = L.s * (e.kind === 'chip' ? 0.7 : e.kind === 'riposte' ? 1.2 : e.kind === 'hap' ? 1.5 : 2.4);
          const ang = (Math.random() - 0.5) * 0.9 - 0.25 * dir;
          slashes.push({ x: L.bx, y: L.by - L.s * 0.1, ang, span, dir, color: col, t: 0, life: e.kind === 'chip' ? 0.22 : 0.42, kind: e.kind });
          audio.strike(e.kind === 'riposte' ? 'hap' : e.kind, e.combo ? e.combo - 1 : 0);
          A.flash = e.kind === 'chip' ? 0.35 : 1;
          A.hurt = e.kind === 'chip' ? 0.3 : 1;
          if (e.kind === 'chip') {
            spark(L.bx, L.by, '#9a93a6', 6, 200);
          } else {
            scars.push({ ang, span: span * 0.55, t: 0 });
            spark(L.bx, L.by - L.s * 0.1, col, 22, 520);
            spark(L.bx, L.by - L.s * 0.1, '#fff', 12, 380);
            comboShown = e.combo;
            comboPop = 1;
            if (e.kind === 'riposte') {
              stamps.push({ text: '獨', sub: '되받아치기', t: 0, life: 0.7, color: COL.bone, size: 0.7 });
              hitstop = Math.max(hitstop, 50);
              shake = Math.max(shake, 6);
            } else if (e.kind === 'hap') {
              stamps.push({ text: '合', sub: '합', t: 0, life: 0.8, color: COL.bone, size: 0.9 });
              hitstop = Math.max(hitstop, 70);
              shake = Math.max(shake, 9);
              zoom = Math.max(zoom, 0.4);
            } else {
              const twin = e.kind === 'twin';
              stamps.push({ text: '合', sub: twin ? '맞받기' : '완벽한 합', t: 0, life: 1.1, color: twin ? COL.blood : COL.gold, size: 1.35, rays: true });
              slashes.push({ x: L.bx, y: L.by - L.s * 0.1, ang: ang + 1.3, span: span * 1.1, dir: -dir, color: '#fff', t: -0.05, life: 0.45, kind: e.kind });
              rings.push({ x: L.bx, y: L.by, r0: L.s * 0.3, r1: L.s * 2.6, t: 0, life: 0.5, color: twin ? COL.blood : COL.gold, w: 6 });
              hitstop = Math.max(hitstop, twin ? 190 : 150);
              shake = Math.max(shake, 18);
              flash = 0.5;
              flashCol = '#fff';
              zoom = 1;
              if (e.parrier >= 0 && K[e.parrier]) K[e.parrier].flash = 1;
              K[e.i].flash = 1;
            }
          }
          break;
        }
        case 'miss':
          claws.push({ i: e.i, t: 0 });
          break;
        case 'hit':
          K[e.i].hit = 1;
          audio.hurt();
          redVig = 1;
          shake = Math.max(shake, 14);
          if (e.why !== 'howl') label(e.i, '피격', COL.blood);
          break;
        case 'cover':
          label(e.i, '대신 막음', '#7fa7d9');
          break;
        case 'endure':
          label(e.i, '버텼다', COL.gold, true);
          break;
        case 'ko':
          audio.down();
          break;
        case 'whiff':
          K[e.i].jolt = 0.6;
          label(e.i, '빠름', '#8d8698');
          audio.whiff();
          break;
        case 'locked':
          K[e.i].jolt = Math.max(K[e.i].jolt, 0.3);
          break;
        case 'recoil':
          K[e.i].jolt = 0.5;
          label(e.i, '반동', '#8d8698');
          break;
        case 'howl':
          audio.howl((e.t1 - b.t) / 1000);
          if (opts.hints && (opts.hints.howl | 0) < 2) {
            opts.hints.howl = (opts.hints.howl | 0) + 1;
            say('<em>포효.</em> 보랏빛이 차오르는 동안에는 <b>누르지 마세요.</b>', e.t1 - b.t);
          }
          break;
        case 'flinch':
          label(e.i, '움찔', COL.howl, true);
          break;
        case 'howlEnd':
          audio.howlEnd(e.ok);
          rings.push({ x: L.bx, y: L.by, r0: L.s * 0.4, r1: Math.max(W, H), t: 0, life: 0.6, color: COL.howl, w: 8 });
          shake = Math.max(shake, 10);
          if (e.ok) stamps.push({ text: '', sub: '숨죽임', t: 0, life: 0.7, color: COL.howl, size: 1 });
          break;
        case 'hesitate': {
          hesitated++;
          const cd = L.cards[e.i];
          label(e.i, '머뭇…', '#b79be0', true);
          spark(cd.cx, cd.cy, '#b79be0', 14, 160);
          audio.hesitate();
          break;
        }
        case 'heal':
          label(e.i, '성가 +1', COL.gold, true);
          audio.heal();
          break;
        case 'enrage':
          say('짐승이 날뛴다. <b>박자가 빨라진다.</b>', 1700);
          flash = 0.3;
          flashCol = COL.blood;
          break;
        case 'tutor':
          if (e.step === 'parry') say('고리가 닿았다. 노려진 기사를 <b>지금</b> 누르세요. 이것이 <b>받기</b>.', 0, true);
          else say('틈이 열렸다. 받은 기사는 반동으로 못 칩니다. <b>다른 기사</b>를 눌러 베세요. 이것이 <b>합</b>.', 0, true);
          break;
        case 'won':
          endAt = performance.now() + 1700;
          ended = true;
          audio.tollLow();
          flash = 0.6;
          flashCol = '#fff';
          opts.banner(null);
          break;
        case 'lost':
          endAt = performance.now() + 1500;
          ended = true;
          opts.banner(null);
          break;
      }
    }
    // 길잡이 문구의 끝맺음
    if (b.tutorial && b.tutorial.step === 2 && bannerHold) {
      say('받는 것과 <b>거의 동시에</b> 베면 <b>완벽한 합</b>. 엄지 둘로 “타-닥”. 받아낼 거라 믿고 먼저 휘두르세요.', 6500);
      b.tutorial.step = 3;
    }
    if (!bannerHold && bannerUntil && b.t > bannerUntil) {
      bannerUntil = 0;
      opts.banner(null);
    }
  }

  // ── 그리기: 짐승
  function eyeColor() {
    if (b.howl) return COL.howl;
    if (b.gap) return '#6d7fa8';
    const soon = b.attacks.some((a) => (b.t - a.tShow) / (a.tHit - a.tShow) > 0.6);
    return soon || b.enraged ? '#ff3b4f' : '#f0a030';
  }

  function drawEye(x, y, r, col) {
    c.fillStyle = '#050408';
    c.beginPath();
    c.ellipse(x, y, r * 1.25, r * 1.05, 0, 0, 7);
    c.fill();
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, '#fff');
    g.addColorStop(0.25, col);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = g;
    c.beginPath();
    c.arc(x, y, r, 0, 7);
    c.fill();
    c.fillStyle = '#050408';
    c.beginPath();
    c.ellipse(x + A.gazeX * r * 0.38, y + A.gazeY * r * 0.3, r * 0.16, r * 0.5, 0, 0, 7);
    c.fill();
  }

  function drawHorns(kind, tint) {
    c.strokeStyle = tint;
    c.fillStyle = tint;
    c.lineCap = 'round';
    for (const sd of [-1, 1]) {
      if (kind === 'antler') {
        const seg = (x0, y0, x1, y1, w) => {
          c.lineWidth = w;
          c.beginPath();
          c.moveTo(sd * x0, y0);
          c.lineTo(sd * x1, y1);
          c.stroke();
        };
        seg(0.26, -0.5, 0.5, -0.82, 0.075);
        seg(0.5, -0.82, 0.86, -1.02, 0.06);
        seg(0.86, -1.02, 1.02, -1.42, 0.045);
        seg(0.5, -0.82, 0.5, -1.2, 0.045);
        seg(0.7, -0.93, 0.78, -1.3, 0.035);
        seg(0.86, -1.02, 1.2, -1.0, 0.035);
      } else if (kind === 'ram') {
        c.lineWidth = 0.11;
        c.beginPath();
        c.moveTo(sd * 0.3, -0.48);
        c.bezierCurveTo(sd * 0.95, -0.9, sd * 1.15, -0.1, sd * 0.68, 0.0);
        c.bezierCurveTo(sd * 0.45, 0.04, sd * 0.45, -0.3, sd * 0.66, -0.3);
        c.stroke();
      } else if (kind === 'crown') {
        for (const [a, len] of [[0.35, 0.62], [0.8, 0.8], [1.2, 0.55]]) {
          const dx = Math.sin(a) * sd, dy = -Math.cos(a);
          c.beginPath();
          c.moveTo(sd * 0.1 + dx * 0.36 - dy * 0.05, -0.2 + dy * 0.36 + dx * 0.05);
          c.lineTo(sd * 0.1 + dx * (0.4 + len), -0.2 + dy * (0.4 + len));
          c.lineTo(sd * 0.1 + dx * 0.36 + dy * 0.05, -0.2 + dy * 0.36 - dx * 0.05);
          c.fill();
        }
      } else {
        c.lineWidth = 0.07;
        c.beginPath();
        c.moveTo(sd * 0.28, -0.5);
        c.quadraticCurveTo(sd * 0.5, -0.8, sd * 0.42, -1.02);
        c.stroke();
      }
    }
    if (kind === 'crown') {
      c.beginPath();
      c.moveTo(-0.05, -0.55);
      c.lineTo(0, -1.25);
      c.lineTo(0.05, -0.55);
      c.fill();
    }
  }

  // 머리뼈. 원점은 머리 가운데, 단위는 s.
  function drawSkull(look, col, kscale) {
    const tint = look.tint || '#d8c9a8';
    c.save();
    c.scale(kscale, kscale);
    drawHorns(look.horns === 'twin' ? 'stub' : look.horns, '#8f8672');
    // 아래턱
    c.save();
    c.translate(0, A.jaw * 0.16);
    c.fillStyle = '#a79c84';
    c.beginPath();
    c.moveTo(-0.15, 0.36);
    c.lineTo(0.15, 0.36);
    c.lineTo(0.1, 0.56);
    c.lineTo(-0.1, 0.56);
    c.closePath();
    c.fill();
    c.restore();
    const g = c.createLinearGradient(0, -0.6, 0, 0.5);
    g.addColorStop(0, tint);
    g.addColorStop(1, '#7d735f');
    c.fillStyle = g;
    c.beginPath();
    c.moveTo(-0.36, -0.34);
    c.bezierCurveTo(-0.38, -0.64, 0.38, -0.64, 0.36, -0.34);
    c.bezierCurveTo(0.34, -0.05, 0.2, 0.12, 0.16, 0.42);
    c.lineTo(0, 0.5);
    c.lineTo(-0.16, 0.42);
    c.bezierCurveTo(-0.2, 0.12, -0.34, -0.05, -0.36, -0.34);
    c.fill();
    c.strokeStyle = '#1a1622';
    c.lineWidth = 0.02;
    c.stroke();
    // 코와 금
    c.fillStyle = '#1a1622';
    c.beginPath();
    c.moveTo(-0.04, 0.24);
    c.lineTo(0.04, 0.24);
    c.lineTo(0, 0.36);
    c.fill();
    c.beginPath();
    c.moveTo(0.02, -0.56);
    c.lineTo(-0.03, -0.44);
    c.lineTo(0.04, -0.36);
    c.stroke();
    // 이빨
    c.fillStyle = '#ebe3d0';
    for (let i = -2; i <= 2; i++) {
      c.beginPath();
      c.moveTo(i * 0.055 - 0.025, 0.42);
      c.lineTo(i * 0.055 + 0.025, 0.42);
      c.lineTo(i * 0.055, 0.5 + (i % 2 ? 0.02 : 0.05));
      c.fill();
    }
    const n = look.horns === 'twin' ? 2 : look.eyes || 2;
    const big = look.big ? 1.25 : 1;
    if (n === 1) drawEye(0, -0.2, 0.19 * big, col);
    if (n >= 2 && n !== 1) {
      drawEye(-0.17, -0.2, 0.095, col);
      drawEye(0.17, -0.2, 0.095, col);
    }
    if (n >= 4) {
      drawEye(-0.11, 0.0, 0.055, col);
      drawEye(0.11, 0.0, 0.055, col);
    }
    if (n >= 6) {
      drawEye(-0.24, -0.4, 0.045, col);
      drawEye(0.24, -0.4, 0.045, col);
    }
    c.restore();
  }

  function drawBeast(now) {
    const s = L.s;
    const look = b.beast.look || {};
    const col = eyeColor();
    c.save();
    const hurtX = A.hurt * (Math.random() - 0.5) * s * 0.12;
    c.translate(L.bx + hurtX, L.by + Math.sin(now * 0.0017) * s * 0.03 + A.stagger * s * 0.12);
    c.rotate(A.lean * 0.11 + A.staggerDir * A.stagger * 0.2);
    c.scale(s, s);
    if (A.dead > 0) c.globalAlpha = Math.max(0, 1 - A.dead);

    // 몸
    const bodyG = c.createLinearGradient(0, -0.6, 0, 2.2);
    bodyG.addColorStop(0, '#191424');
    bodyG.addColorStop(1, '#050408');
    c.fillStyle = bodyG;
    c.beginPath();
    c.moveTo(-1.95, 2.4);
    c.bezierCurveTo(-1.95, 0.9, -1.5, 0.05, -0.75, -0.18);
    c.bezierCurveTo(-0.5, -0.26, -0.34, -0.4, -0.26, -0.62);
    c.lineTo(0.26, -0.62);
    c.bezierCurveTo(0.34, -0.4, 0.5, -0.26, 0.75, -0.18);
    c.bezierCurveTo(1.5, 0.05, 1.95, 0.9, 1.95, 2.4);
    c.closePath();
    c.fill();
    // 털
    for (const sd of [-1, 1]) {
      for (let i = 0; i < 12; i++) {
        const t = i / 11;
        const x = cubic(-1.95, -1.95, -1.5, -0.75, t) * -sd * -1;
        const y = cubic(2.4, 0.9, 0.05, -0.18, t);
        const len = 0.1 + ((i * 7) % 5) * 0.035 + Math.sin(now * 0.003 + i) * 0.012;
        c.beginPath();
        c.moveTo(sd * -x - 0.07, y + 0.05);
        c.lineTo(sd * -x * 1.04, y - len);
        c.lineTo(sd * -x + 0.07, y + 0.05);
        c.fill();
      }
    }
    c.strokeStyle = opts.eclipse ? 'rgba(255,90,110,.4)' : 'rgba(170,150,255,.35)';
    c.lineWidth = 0.02;
    c.beginPath();
    c.moveTo(-1.5, 0.35);
    c.bezierCurveTo(-1.3, 0.05, -1.0, -0.1, -0.75, -0.18);
    c.moveTo(1.5, 0.35);
    c.bezierCurveTo(1.3, 0.05, 1.0, -0.1, 0.75, -0.18);
    c.stroke();

    // 팔과 발톱: 노린 쪽 팔을 치켜든다
    for (const [k, sd] of [[0, -1], [1, 1]]) {
      const r = A.raise[k];
      const hx = sd * lerp(1.5, 1.25, r), hy = lerp(1.35, -0.7, r);
      c.strokeStyle = '#0b0910';
      c.lineWidth = 0.2;
      c.lineCap = 'round';
      c.beginPath();
      c.moveTo(sd * 1.05, 0.05);
      c.quadraticCurveTo(sd * lerp(1.75, 1.8, r), lerp(0.6, -0.5, r), hx, hy);
      c.stroke();
      c.strokeStyle = '#d8c9a8';
      c.lineWidth = 0.045;
      for (let j = -1; j <= 1; j++) {
        c.beginPath();
        c.moveTo(hx + j * 0.09, hy);
        c.lineTo(hx + j * 0.13 - sd * 0.06 * r, hy + lerp(0.28, 0.34, r));
        c.stroke();
      }
    }

    // 틈: 가슴의 금
    if (b.gap) {
      const left = clamp((b.gap.until - b.t) / 1300, 0, 1);
      const pulse = 0.7 + Math.sin(now * 0.02) * 0.3;
      const g = c.createRadialGradient(0, 0.42, 0, 0, 0.42, 0.75);
      g.addColorStop(0, `rgba(255,240,190,${0.75 * pulse})`);
      g.addColorStop(0.4, 'rgba(240,170,60,.35)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      c.fillStyle = g;
      c.beginPath();
      c.arc(0, 0.42, 0.75, 0, 7);
      c.fill();
      c.strokeStyle = '#fff6d8';
      c.lineWidth = 0.035;
      c.beginPath();
      c.moveTo(-0.05, 0.05);
      c.lineTo(0.08, 0.28);
      c.lineTo(-0.1, 0.45);
      c.lineTo(0.06, 0.66);
      c.lineTo(-0.03, 0.86);
      c.stroke();
      c.strokeStyle = COL.gold;
      c.lineWidth = 0.03;
      c.beginPath();
      c.arc(0, 0.42, 0.5, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * left);
      c.stroke();
    }
    // 벤 자국
    for (const sc of scars) {
      c.save();
      c.translate(0, 0.1);
      c.rotate(sc.ang);
      c.globalAlpha *= Math.max(0, 1 - sc.t / 0.9);
      c.strokeStyle = '#ff4a5c';
      c.lineWidth = 0.03;
      c.beginPath();
      c.moveTo(-sc.span / s, 0);
      c.lineTo(sc.span / s, 0);
      c.stroke();
      c.restore();
    }

    // 머리
    if (look.horns === 'twin') {
      for (const sd of [-1, 1]) {
        c.save();
        c.translate(sd * 0.44, -0.72);
        c.rotate(sd * 0.16);
        drawSkull(look, col, 0.82);
        c.restore();
      }
    } else {
      c.save();
      c.translate(0, -0.78 - A.inhale * 0.08);
      drawSkull(look, col, look.big ? 1.25 : 1);
      c.restore();
    }

    if (A.flash > 0) {
      c.globalCompositeOperation = 'lighter';
      c.fillStyle = `rgba(255,255,255,${A.flash * 0.5})`;
      c.beginPath();
      c.arc(0, 0, 1.6, 0, 7);
      c.fill();
      c.globalCompositeOperation = 'source-over';
    }
    c.restore();
  }

  // 월식의 혈족: 초상화가 그대로 적이 된다
  function drawBoss(now) {
    const s = L.s;
    c.save();
    const hurtX = A.hurt * (Math.random() - 0.5) * s * 0.12;
    c.translate(L.bx + hurtX, L.by - s * 0.1 + Math.sin(now * 0.0017) * s * 0.04 + A.stagger * s * 0.1);
    c.rotate(A.lean * 0.07 + A.staggerDir * A.stagger * 0.14);
    if (A.dead > 0) c.globalAlpha = Math.max(0, 1 - A.dead);
    const aura = c.createRadialGradient(0, 0, s * 0.3, 0, 0, s * 2.4);
    aura.addColorStop(0, b.howl ? 'rgba(138,79,208,.45)' : 'rgba(179,18,42,.5)');
    aura.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = aura;
    c.fillRect(-s * 2.5, -s * 2.5, s * 5, s * 5);
    // 날개
    const flap = 1 + Math.sin(now * 0.004) * 0.05 - A.stagger * 0.2;
    for (const sd of [-1, 1]) {
      c.save();
      c.scale(sd * flap, 1);
      c.fillStyle = '#07050a';
      c.strokeStyle = 'rgba(255,74,92,.55)';
      c.lineWidth = 2;
      c.beginPath();
      c.moveTo(s * 0.4, -s * 0.5);
      c.quadraticCurveTo(s * 1.3, -s * 1.9, s * 2.35, -s * 1.35);
      c.quadraticCurveTo(s * 2.0, -s * 0.7, s * 2.1, -s * 0.05);
      c.quadraticCurveTo(s * 1.7, -s * 0.5, s * 1.5, s * 0.25);
      c.quadraticCurveTo(s * 1.2, -s * 0.3, s * 0.9, s * 0.5);
      c.quadraticCurveTo(s * 0.7, 0, s * 0.4, s * 0.2);
      c.closePath();
      c.fill();
      c.stroke();
      c.restore();
    }
    // 초상
    const w = s * 1.86, h = s * 2.48;
    const path = () => {
      c.beginPath();
      c.moveTo(0, -h / 2);
      c.lineTo(w / 2, -h / 2 + h * 0.22);
      c.lineTo(w / 2, h / 2);
      c.lineTo(-w / 2, h / 2);
      c.lineTo(-w / 2, -h / 2 + h * 0.22);
      c.closePath();
    };
    c.save();
    path();
    c.clip();
    if (boss && boss.complete && boss.naturalWidth) {
      const ir = boss.naturalWidth / boss.naturalHeight;
      const dw = Math.max(w, h * ir), dh = dw / ir;
      c.drawImage(boss, -dw / 2, -h / 2, dw, dh);
    } else {
      c.fillStyle = '#1b1823';
      c.fillRect(-w / 2, -h / 2, w, h);
    }
    c.globalCompositeOperation = 'multiply';
    c.fillStyle = b.gap ? '#b8b0c8' : '#d05068';
    c.fillRect(-w / 2, -h / 2, w, h);
    c.globalCompositeOperation = 'source-over';
    const vg = c.createRadialGradient(0, -h * 0.12, w * 0.2, 0, 0, h * 0.75);
    vg.addColorStop(0, 'rgba(0,0,0,0)');
    vg.addColorStop(1, 'rgba(10,0,4,.85)');
    c.fillStyle = vg;
    c.fillRect(-w / 2, -h / 2, w, h);
    if (A.flash > 0) {
      c.fillStyle = `rgba(255,255,255,${A.flash * 0.6})`;
      c.fillRect(-w / 2, -h / 2, w, h);
    }
    for (const sc of scars) {
      c.save();
      c.rotate(sc.ang);
      c.globalAlpha *= Math.max(0, 1 - sc.t / 0.9);
      c.strokeStyle = '#fff';
      c.lineWidth = 2.5;
      c.beginPath();
      c.moveTo(-sc.span, 0);
      c.lineTo(sc.span, 0);
      c.stroke();
      c.restore();
    }
    c.restore();
    path();
    c.lineWidth = 3;
    c.strokeStyle = eyeColor();
    c.stroke();
    if (b.gap) {
      const left = clamp((b.gap.until - b.t) / 1300, 0, 1);
      c.strokeStyle = COL.gold;
      c.lineWidth = 4;
      c.beginPath();
      c.arc(0, h * 0.2, s * 0.42, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * left);
      c.stroke();
      c.fillStyle = `rgba(255,240,190,${0.25 + Math.sin(now * 0.02) * 0.1})`;
      c.beginPath();
      c.arc(0, h * 0.2, s * 0.38, 0, 7);
      c.fill();
    }
    c.restore();
  }

  // ── 그리기: 카드
  function rr(x, y, w, h, r) {
    c.beginPath();
    c.moveTo(x + r, y);
    c.arcTo(x + w, y, x + w, y + h, r);
    c.arcTo(x + w, y + h, x, y + h, r);
    c.arcTo(x, y + h, x, y, r);
    c.arcTo(x, y, x + w, y, r);
    c.closePath();
  }

  function drawCard(i, now) {
    const k = b.kn[i], cd = L.cards[i], a = K[i];
    const targeted = b.attacks.some((x) => x.target === i);
    const canStrike = b.gap && !b.gap.parriers.has(i) && !k.ko && !(b.gap.struck[i] >= (k.trait === 'vanguard' ? 2 : 1));
    c.save();
    const jx = (a.hit + a.jolt * 0.5) * (Math.random() - 0.5) * 12;
    const lift = ease(a.lunge) * cd.h * 0.16 + (a.flash > 0 ? a.flash * 6 : 0);
    c.translate(cd.cx + jx, cd.y + cd.h / 2 - lift);
    if (k.ko) c.rotate(0.05 * (i - 1 || 1));
    const sc = 1 + ease(a.lunge) * 0.05;
    c.scale(sc, sc);
    const x = -cd.w / 2, y = -cd.h / 2;
    // 그림자
    c.fillStyle = 'rgba(0,0,0,.6)';
    rr(x + 3, y + 6, cd.w, cd.h, 6);
    c.fill();
    c.save();
    rr(x, y, cd.w, cd.h, 6);
    c.clip();
    const im = cards[i];
    if (im.complete && im.naturalWidth) c.drawImage(im, x, y, cd.w, cd.h);
    else {
      c.fillStyle = '#1b1823';
      c.fillRect(x, y, cd.w, cd.h);
    }
    const g = c.createLinearGradient(0, y + cd.h * 0.55, 0, y + cd.h);
    g.addColorStop(0, 'rgba(8,7,11,0)');
    g.addColorStop(0.75, 'rgba(8,7,11,.92)');
    c.fillStyle = g;
    c.fillRect(x, y + cd.h * 0.5, cd.w, cd.h * 0.5);
    if (b.gap && b.gap.parriers.has(i) && !k.ko) {
      c.fillStyle = 'rgba(8,7,11,.45)';
      c.fillRect(x, y, cd.w, cd.h);
    }
    if (b.howl) {
      const p = clamp((b.t - b.howl.t0) / 200, 0, 1);
      c.fillStyle = `rgba(110,50,190,${0.42 * p})`;
      c.fillRect(x, y, cd.w, cd.h);
    }
    if (k.ko) {
      c.fillStyle = 'rgba(8,7,11,.78)';
      c.fillRect(x, y, cd.w, cd.h);
    }
    if (a.hit > 0) {
      c.fillStyle = `rgba(255,40,60,${a.hit * 0.55})`;
      c.fillRect(x, y, cd.w, cd.h);
    }
    if (a.flash > 0) {
      c.fillStyle = `rgba(255,246,216,${a.flash * 0.5})`;
      c.fillRect(x, y, cd.w, cd.h);
    }
    c.restore();
    // 테두리
    rr(x, y, cd.w, cd.h, 6);
    c.lineWidth = targeted ? 3 : 1.5;
    c.strokeStyle = k.ko ? '#3a3444' : targeted ? COL.strike : canStrike ? COL.gold : 'rgba(200,165,90,.6)';
    if (canStrike) {
      c.shadowColor = COL.gold;
      c.shadowBlur = 14 + Math.sin(now * 0.015) * 6;
    }
    c.stroke();
    c.shadowBlur = 0;
    // 이름과 촛불(체력)
    const fs = clamp(cd.w * 0.15, 13, 22);
    c.font = `${fs}px ${F_HEAD}`;
    c.textAlign = 'center';
    c.textBaseline = 'alphabetic';
    c.fillStyle = k.ko ? '#6d6676' : COL.bone;
    c.fillText(k.name, 0, y + cd.h - fs * 1.05);
    const pr = clamp(cd.w * 0.032, 3, 5), gapx = pr * 2.9;
    for (let j = 0; j < k.maxHp; j++) {
      const px = (j - (k.maxHp - 1) / 2) * gapx, py = y + cd.h - fs * 0.45;
      c.beginPath();
      c.arc(px, py, pr, 0, 7);
      if (j < k.hp) {
        c.fillStyle = '#f08a2b';
        c.shadowColor = '#f08a2b';
        c.shadowBlur = 6;
      } else c.fillStyle = '#3a3440';
      c.fill();
      c.shadowBlur = 0;
    }
    // 벨 수 있다는 표시
    if (canStrike) {
      const up = (now * 0.004) % 1;
      c.strokeStyle = `rgba(242,220,156,${1 - up})`;
      c.lineWidth = 3;
      c.beginPath();
      c.moveTo(-cd.w * 0.16, y - 6 - up * 12);
      c.lineTo(0, y - 18 - up * 12);
      c.lineTo(cd.w * 0.16, y - 6 - up * 12);
      c.stroke();
    }
    if (k.ko) {
      c.strokeStyle = '#5a5364';
      c.lineWidth = 2;
      c.beginPath();
      c.moveTo(x + cd.w * 0.2, y + cd.h * 0.1);
      c.lineTo(x + cd.w * 0.55, y + cd.h * 0.45);
      c.lineTo(x + cd.w * 0.4, y + cd.h * 0.7);
      c.moveTo(x + cd.w * 0.55, y + cd.h * 0.45);
      c.lineTo(x + cd.w * 0.85, y + cd.h * 0.3);
      c.stroke();
    }
    c.restore();
    // 시선: 짐승이 다음에 노릴 기사
    if (b.aggro === i && !k.ko && b.phase === 'fight') {
      const ex = cd.cx, ey = cd.y - 30 - lift * 0.3;
      c.fillStyle = '#0b0910';
      c.strokeStyle = COL.blood;
      c.lineWidth = 1.5;
      c.beginPath();
      c.moveTo(ex - 13, ey);
      c.quadraticCurveTo(ex, ey - 11, ex + 13, ey);
      c.quadraticCurveTo(ex, ey + 11, ex - 13, ey);
      c.fill();
      c.stroke();
      c.fillStyle = COL.blood;
      c.beginPath();
      c.arc(ex, ey, 3.6, 0, 7);
      c.fill();
    }
    // 키 안내 (손가락이 없는 화면)
    if (!touch && b.phase !== 'won') {
      const n = b.kn.length;
      const key = n === 3 ? 'ASD'[i] : n === 2 ? 'AD'[i] : 'A';
      c.font = `13px ${F_HEAD}`;
      c.fillStyle = '#6d6676';
      c.textAlign = 'center';
      c.fillText(key + ' · ' + (n === 3 ? 'JKL'[i] : n === 2 ? 'JL'[i] : 'J'), cd.cx, cd.y + cd.h + 22);
    }
    // 말풍선 없는 짧은 표식
    if (a.label) {
      const t = a.label.t;
      const al = t < 0.1 ? t / 0.1 : Math.max(0, 1 - (t - 0.45) / 0.4);
      c.globalAlpha = clamp(al, 0, 1);
      c.font = `${a.label.big ? clamp(cd.w * 0.2, 18, 28) : clamp(cd.w * 0.17, 15, 24)}px ${F_HEAD}`;
      c.textAlign = 'center';
      c.lineWidth = 4;
      c.strokeStyle = '#08070b';
      const ly = cd.y - 46 - t * 26;
      c.strokeText(a.label.text, cd.cx, ly);
      c.fillStyle = a.label.color;
      c.fillText(a.label.text, cd.cx, ly);
      c.globalAlpha = 1;
    }
  }

  function drawTelegraphs(now) {
    const twinDone = new Set();
    for (const a of b.attacks) {
      const cd = L.cards[a.target];
      const p = clamp((b.t - a.tShow) / (a.tHit - a.tShow), 0, 1.15);
      const col = a.kind === 'h' ? COL.heavy : a.kind === 't' ? COL.twin : COL.strike;
      const w = b.windows(a.target);
      const near = Math.abs(b.t - a.tHit) <= w.perfect;
      const seal = cd.w * 0.4;
      // 과녁
      c.strokeStyle = near ? '#fff' : col;
      c.globalAlpha = 0.55 + 0.45 * p;
      c.lineWidth = 2;
      c.beginPath();
      c.arc(cd.cx, cd.cy, seal, 0, 7);
      c.stroke();
      // 닫혀 오는 고리
      const r = lerp(cd.w * 1.35, seal, Math.min(1, p));
      c.lineWidth = a.kind === 'h' ? 7 : 4.5;
      c.strokeStyle = near ? '#fff' : col;
      c.shadowColor = col;
      c.shadowBlur = near ? 22 : 10;
      c.beginPath();
      c.arc(cd.cx, cd.cy, r, 0, 7);
      c.stroke();
      if (a.kind === 'h') {
        c.lineWidth = 2;
        c.beginPath();
        c.arc(cd.cx, cd.cy, r + 9, 0, 7);
        c.stroke();
      }
      c.shadowBlur = 0;
      // 짐승의 시선이 꽂힌다
      const g = c.createLinearGradient(L.bx, L.by - L.s * 0.9, cd.cx, cd.y);
      g.addColorStop(0, 'rgba(0,0,0,0)');
      g.addColorStop(1, col);
      c.strokeStyle = g;
      c.globalAlpha = 0.15 + 0.55 * p * p;
      c.lineWidth = 1.5 + 5 * p * p;
      c.beginPath();
      c.moveTo(L.bx + A.lean * L.s * 0.2, L.by - L.s * 0.9);
      c.lineTo(cd.cx, cd.y + 4);
      c.stroke();
      c.globalAlpha = 1;
      // 쌍격: 두 과녁을 잇는 사슬
      if (a.twin && !twinDone.has(a.twin.id)) {
        twinDone.add(a.twin.id);
        const o = b.attacks.find((x) => x !== a && x.twin === a.twin);
        if (o) {
          const od = L.cards[o.target];
          c.strokeStyle = COL.twin;
          c.lineWidth = 3;
          c.setLineDash([7, 6]);
          c.beginPath();
          c.moveTo(cd.cx, cd.cy);
          c.quadraticCurveTo((cd.cx + od.cx) / 2, cd.cy - cd.h * 0.5, od.cx, od.cy);
          c.stroke();
          c.setLineDash([]);
        }
      }
    }
  }

  function drawHud(now) {
    // 짐승의 피
    const x = 14, y = 16, w = W - 14 - 64, h = 9;
    hpShown = lerp(hpShown, b.hp, 0.25);
    hpLag = lerp(hpLag, b.hp, 0.05);
    c.fillStyle = '#1b1823';
    c.fillRect(x, y, w, h);
    c.fillStyle = '#f2dc9c';
    c.fillRect(x, y, w * clamp(hpLag / b.hpMax, 0, 1), h);
    const g = c.createLinearGradient(x, 0, x + w, 0);
    g.addColorStop(0, '#7c0e1f');
    g.addColorStop(1, '#ff4a5c');
    c.fillStyle = g;
    c.fillRect(x, y, w * clamp(hpShown / b.hpMax, 0, 1), h);
    c.strokeStyle = 'rgba(200,165,90,.7)';
    c.lineWidth = 1;
    c.strokeRect(x - 0.5, y - 0.5, w + 1, h + 1);
    c.fillStyle = 'rgba(200,165,90,.9)';
    c.fillRect(x + w * 0.45 - 0.5, y - 3, 1, h + 6);
    c.font = `15px ${F_HEAD}`;
    c.textAlign = 'left';
    c.textBaseline = 'alphabetic';
    c.fillStyle = COL.bone;
    c.fillText(b.beast.name, x, y + h + 19);
    c.textAlign = 'right';
    c.fillStyle = '#a59e8f';
    c.fillText(opts.nightLabel || '', x + w, y + h + 19);
    // 이어진 합
    if (comboShown > 1 && b.combo > 1) {
      const sc = 1 + comboPop * 0.35;
      c.save();
      c.translate(18, L.top + 50);
      c.scale(sc, sc);
      c.textAlign = 'left';
      c.font = `600 44px ${F_DISP}`;
      c.fillStyle = COL.gold;
      c.fillText(String(b.combo), 0, 0);
      const tw = c.measureText(String(b.combo)).width;
      c.font = `15px ${F_HEAD}`;
      c.fillStyle = COL.bone;
      c.fillText('연속 합', tw + 6, -2);
      c.restore();
    }
    // 포효: 숨죽일 시간
    if (b.howl) {
      const p = clamp((b.t - b.howl.tShow) / (b.howl.t1 - b.howl.tShow), 0, 1);
      c.font = `26px ${F_HEAD}`;
      c.textAlign = 'center';
      c.fillStyle = '#d9c4ff';
      c.strokeStyle = '#08070b';
      c.lineWidth = 5;
      const ty = L.cards[0].y - 44;
      c.strokeText('숨을 죽여라', W / 2, ty);
      c.fillText('숨을 죽여라', W / 2, ty);
      c.fillStyle = 'rgba(138,79,208,.35)';
      c.fillRect(W * 0.2, ty + 10, W * 0.6, 5);
      c.fillStyle = COL.howl;
      c.fillRect(W * 0.2, ty + 10, W * 0.6 * (1 - p), 5);
    }
  }

  function draw(now, dt) {
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.clearRect(0, 0, W, H);
    c.save();
    const sx = (Math.random() - 0.5) * shake, sy = (Math.random() - 0.5) * shake;
    const z = 1 + zoom * 0.035;
    c.translate(W / 2 + sx, H / 2 + sy);
    c.scale(z, z);
    c.translate(-W / 2, -H / 2);
    if (bg) c.drawImage(bg, 0, 0, W, H);

    // 안개
    c.save();
    archPath(c, 4);
    c.clip();
    for (const f of fog) {
      f.x += f.v * dt;
      if (f.x < -0.3) f.x = 1.3;
      if (f.x > 1.3) f.x = -0.3;
      const g = c.createRadialGradient(f.x * W, L.top + f.y * (L.bottom - L.top), 0, f.x * W, L.top + f.y * (L.bottom - L.top), f.r * W);
      g.addColorStop(0, `rgba(170,160,210,${f.a})`);
      g.addColorStop(1, 'rgba(170,160,210,0)');
      c.fillStyle = g;
      c.fillRect(0, L.top - 40, W, L.bottom - L.top + 80);
    }
    if (b.howl) {
      const p = clamp((b.t - b.howl.tShow) / (b.howl.t1 - b.howl.tShow), 0, 1);
      c.fillStyle = `rgba(110,50,190,${0.1 + 0.35 * p})`;
      c.fillRect(0, 0, W, H);
      c.strokeStyle = `rgba(200,170,255,${0.25 + 0.4 * p})`;
      c.lineWidth = 2;
      for (let i = 0; i < 9; i++) {
        const a = i * 0.7 + now * 0.002, r1 = L.s * (2.6 - ((now * 0.002 + i * 0.37) % 1) * 2.2);
        c.beginPath();
        c.arc(L.bx, L.by - L.s * 0.6, r1, a, a + 0.5);
        c.stroke();
      }
    }
    if (boss) drawBoss(now);
    else drawBeast(now);
    c.restore();

    drawTelegraphs(now);
    for (let i = 0; i < b.kn.length; i++) drawCard(i, now);

    // 발톱 자국
    for (const cl of claws) {
      const cd = L.cards[cl.i];
      const al = Math.max(0, 1 - cl.t / 0.45);
      c.strokeStyle = `rgba(255,74,92,${al})`;
      c.lineWidth = 4;
      c.lineCap = 'round';
      for (let j = -1; j <= 1; j++) {
        c.beginPath();
        c.moveTo(cd.cx - cd.w * 0.3 + j * 12, cd.y + cd.h * 0.1);
        c.lineTo(cd.cx + cd.w * 0.25 + j * 12, cd.y + cd.h * 0.75);
        c.stroke();
      }
    }
    // 베는 선
    c.globalCompositeOperation = 'lighter';
    for (const s of slashes) {
      if (s.t < 0) continue;
      const p = s.t / s.life;
      const grow = ease(p * 3);
      const al = p < 0.3 ? 1 : Math.max(0, 1 - (p - 0.3) / 0.7);
      c.save();
      c.translate(s.x, s.y);
      c.rotate(s.ang);
      c.scale(s.dir, 1);
      const len = s.span * grow, th = (s.kind === 'chip' ? 5 : s.kind === 'riposte' ? 10 : s.kind === 'hap' ? 13 : 22) * (1 - p * 0.7);
      c.fillStyle = s.color;
      c.globalAlpha = al * 0.9;
      c.shadowColor = s.color;
      c.shadowBlur = 18;
      c.beginPath();
      c.moveTo(-s.span, 0);
      c.quadraticCurveTo(-s.span + len, -th * 2.2, -s.span + len * 2, 0);
      c.quadraticCurveTo(-s.span + len, th * 0.2, -s.span, 0);
      c.fill();
      c.fillStyle = '#fff';
      c.globalAlpha = al;
      c.beginPath();
      c.moveTo(-s.span, 0);
      c.quadraticCurveTo(-s.span + len, -th * 1.1, -s.span + len * 2, 0);
      c.quadraticCurveTo(-s.span + len, -th * 0.2, -s.span, 0);
      c.fill();
      c.restore();
    }
    c.shadowBlur = 0;
    for (const r of rings) {
      const p = r.t / r.life;
      c.globalAlpha = Math.max(0, 1 - p);
      c.strokeStyle = r.color;
      c.lineWidth = r.w * (1 - p * 0.6);
      c.beginPath();
      c.arc(r.x, r.y, lerp(r.r0, r.r1, ease(p)), 0, 7);
      c.stroke();
    }
    for (const s of sparks) {
      c.globalAlpha = Math.max(0, s.life / s.max);
      c.fillStyle = s.color;
      c.beginPath();
      c.arc(s.x, s.y, s.r, 0, 7);
      c.fill();
    }
    c.globalAlpha = 1;
    c.globalCompositeOperation = 'source-over';

    // 合
    for (const st of stamps) {
      const p = st.t / st.life;
      const pop = p < 0.12 ? lerp(2.2, 1, ease(p / 0.12)) : 1 + (p - 0.12) * 0.08;
      const al = p < 0.6 ? 1 : Math.max(0, 1 - (p - 0.6) / 0.4);
      c.save();
      c.translate(L.bx, L.by - L.s * 0.25);
      c.globalAlpha = al;
      if (st.rays) {
        c.rotate(st.t * 0.5);
        c.strokeStyle = st.color;
        c.lineWidth = 2;
        for (let i = 0; i < 16; i++) {
          const a = (i / 16) * Math.PI * 2;
          const r0 = L.s * 0.9 * st.size, r1 = L.s * (1.25 + (i % 2) * 0.35) * st.size * (0.7 + p * 0.6);
          c.beginPath();
          c.moveTo(Math.cos(a) * r0, Math.sin(a) * r0);
          c.lineTo(Math.cos(a) * r1, Math.sin(a) * r1);
          c.stroke();
        }
        c.rotate(-st.t * 0.5);
      }
      c.scale(pop, pop);
      const fs = L.s * 1.25 * st.size;
      if (st.text) {
        c.font = `${fs}px ${F_HEAD}`;
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.lineWidth = fs * 0.09;
        c.strokeStyle = '#08070b';
        c.strokeText(st.text, 0, 0);
        c.fillStyle = st.color;
        c.shadowColor = st.color;
        c.shadowBlur = 24;
        c.fillText(st.text, 0, 0);
        c.shadowBlur = 0;
      }
      c.font = `${clamp(L.s * 0.26, 16, 30)}px ${F_HEAD}`;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.lineWidth = 5;
      c.strokeStyle = '#08070b';
      const sy2 = st.text ? fs * 0.72 : 0;
      c.strokeText(st.sub, 0, sy2);
      c.fillStyle = st.color;
      c.fillText(st.sub, 0, sy2);
      c.restore();
    }
    c.restore();

    drawHud(now);

    if (redVig > 0) {
      const g = c.createRadialGradient(W / 2, H / 2, H * 0.3, W / 2, H / 2, H * 0.75);
      g.addColorStop(0, 'rgba(180,10,30,0)');
      g.addColorStop(1, `rgba(180,10,30,${redVig * 0.55})`);
      c.fillStyle = g;
      c.fillRect(0, 0, W, H);
    }
    if (flash > 0) {
      c.globalAlpha = flash;
      c.fillStyle = flashCol;
      c.fillRect(0, 0, W, H);
      c.globalAlpha = 1;
    }
    // 서두: 짐승의 이름
    if (b.phase === 'intro') {
      const p = b.t / 2200;
      const al = p < 0.15 ? p / 0.15 : p > 0.8 ? Math.max(0, 1 - (p - 0.8) / 0.2) : 1;
      c.globalAlpha = al;
      c.fillStyle = 'rgba(8,7,11,.55)';
      c.fillRect(0, L.by - 70, W, 130);
      c.textAlign = 'center';
      c.textBaseline = 'alphabetic';
      c.font = `600 22px ${F_DISP}`;
      c.fillStyle = COL.gold;
      c.fillText(opts.nightLabel || '', W / 2, L.by - 30);
      c.font = `${clamp(W * 0.09, 28, 46)}px ${F_HEAD}`;
      c.fillStyle = COL.bone;
      c.fillText(b.beast.name, W / 2, L.by + 22);
      c.globalAlpha = 1;
    }
  }

  // ── 시간
  function tickAnims(dt) {
    const d = dt / 1000;
    A.stagger = b.gap ? Math.min(1, A.stagger + d * 6) : Math.max(0, A.stagger - d * 4);
    A.flash = Math.max(0, A.flash - d * 5);
    A.hurt = Math.max(0, A.hurt - d * 5);
    A.lean = lerp(A.lean, b.gap ? 0 : A.leanTo, 0.12);
    A.jaw = lerp(A.jaw, b.howl ? 1 : b.attacks.length ? 0.4 : 0, 0.15);
    A.inhale = lerp(A.inhale, b.howl ? 1 : 0, 0.1);
    // 시선
    const tgt = b.attacks[0] ? L.cards[b.attacks[0].target] : b.aggro >= 0 ? L.cards[b.aggro] : null;
    A.gazeX = lerp(A.gazeX, tgt ? clamp((tgt.cx - L.bx) / (W * 0.3), -1, 1) : 0, 0.15);
    for (const sd of [0, 1]) {
      const want = b.attacks.some((a) => {
        const cx = L.cards[a.target].cx;
        return sd === 0 ? cx <= L.bx : cx >= L.bx;
      });
      A.raise[sd] = lerp(A.raise[sd], want && !b.gap ? 1 : 0, 0.12);
    }
    if (b.phase === 'won') A.dead = Math.min(1, A.dead + d * 0.8);
    for (const k of K) {
      k.lunge = Math.max(0, k.lunge - d * 4.5);
      k.flash = Math.max(0, k.flash - d * 4);
      k.hit = Math.max(0, k.hit - d * 3);
      k.jolt = Math.max(0, k.jolt - d * 6);
      if (k.label) {
        k.label.t += d;
        if (k.label.t > 0.9) k.label = null;
      }
    }
    for (const s of slashes) s.t += d;
    slashes = slashes.filter((s) => s.t < s.life);
    for (const r of rings) r.t += d;
    rings = rings.filter((r) => r.t < r.life);
    for (const s of stamps) s.t += d;
    stamps = stamps.filter((s) => s.t < s.life);
    for (const s of claws) s.t += d;
    claws = claws.filter((s) => s.t < 0.45);
    for (const s of scars) s.t += d;
    scars = scars.filter((s) => s.t < 0.9);
    for (const s of sparks) {
      s.life -= d;
      s.vy += 700 * d;
      s.x += s.vx * d;
      s.y += s.vy * d;
    }
    sparks = sparks.filter((s) => s.life > 0);
    if (b.phase === 'won' && Math.random() < 0.6) spark(L.bx + (Math.random() - 0.5) * L.s * 2, L.by + (Math.random() - 0.5) * L.s * 2, '#8d7cc0', 2, 120);
    shake = Math.max(0, shake - d * 60);
    flash = Math.max(0, flash - d * 2.6);
    redVig = Math.max(0, redVig - d * 2.2);
    zoom = Math.max(0, zoom - d * 5);
    comboPop = Math.max(0, comboPop - d * 5);
  }

  function frame(ts) {
    if (!running) return;
    raf = requestAnimationFrame(frame);
    if (!lastT) lastT = ts;
    const real = clamp(ts - lastT, 0, 50);
    if (ts > lastT) lastT = ts;
    if (!paused) {
      if (hitstop > 0) hitstop -= real;
      else if (real > 0) b.update(real);
      // 닿기 한 박 전의 북
      for (const a of b.attacks) {
        if (!ticked.has(a.id) && b.t >= a.tHit - b.beat) {
          ticked.add(a.id);
          audio.drum(a.kind === 'h' || a.kind === 't');
        }
      }
      drain();
      tickAnims(real);
    }
    draw(ts, real / 1000);
    if (ended && performance.now() >= endAt) {
      ended = false;
      running = false;
      cancelAnimationFrame(raf);
      opts.onEnd(b.result(), { hesitated });
    }
  }

  layout();
  raf = requestAnimationFrame(frame);

  return {
    pause(on) {
      paused = !!on;
      lastT = 0;
    },
    get paused() {
      return paused;
    },
    relayout: layout,
    // 시험용: 화면 좌표 없이 기사 번호로 누른다
    press: (i) => press(i, performance.now()),
    destroy() {
      running = false;
      cancelAnimationFrame(raf);
      canvas.removeEventListener('pointerdown', onPointer);
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('resize', layout);
      opts.banner(null);
    },
  };
}
