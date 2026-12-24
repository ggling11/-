// 탈(보스). 얼굴 그림(캔버스) + 굴곡 있는 곡면 + 도포 + 소매 + 한삼.
import * as THREE from 'three';
import { merge, lathe, smooth, TR, triple, seenAs, finishGeo, PAL, col, U } from './gfx.js';
import { rng } from './sim.js';

const W = 640, H = 800;
const cv = () => { const c = document.createElement('canvas'); c.width = W; c.height = H; return c; };
const P = (g, d, fill, stroke, w = 7) => { const p = new Path2D(d); if (fill) { g.fillStyle = fill; g.fill(p); } if (stroke) { g.strokeStyle = stroke; g.lineWidth = w; g.lineCap = g.lineJoin = 'round'; g.stroke(p); } };
const INK = '#17111a';
// 목판 결: 형태를 따라 도는 가는 칼자국
function grain(g, color, seed, n = 46) {
  const R = rng(seed); g.strokeStyle = color; g.lineCap = 'round';
  for (let i = 0; i < n; i++) { const y = 30 + i / n * (H - 60), a = 18 + R() * 26; g.lineWidth = 1.5 + R() * 2.4; g.beginPath(); for (let x = 0; x <= W; x += 32) { const yy = y + Math.sin(x / W * Math.PI) * a * (y < H / 2 ? -1 : 1) + (R() - .5) * 2.5; x ? g.lineTo(x, yy) : g.moveTo(x, yy); } g.setLineDash([60 + R() * 160, 14 + R() * 50]); g.stroke(); }
  g.setLineDash([]);
}
const wrinkle = (g, x, y, w, n, dir, c = INK) => { for (let i = 0; i < n; i++) P(g, `M${x - w + i * 6} ${y + i * 20 * dir} Q${x} ${y + (i * 20 - 26) * dir} ${x + w - i * 6} ${y + i * 20 * dir}`, null, c, 8 - i); };
const brow = (g, x, y, s, tilt, c) => { g.save(); g.translate(x, y); g.scale(s, 1); g.rotate(tilt); P(g, 'M-92 18 C-60 -34 30 -46 96 -2 C70 0 40 4 10 10 C-20 16 -60 26 -92 18Z', c, INK, 6); for (let i = 0; i < 6; i++) P(g, `M${-60 + i * 25} 4 l8 -26`, null, INK, 3); g.restore(); };

const FACES = {
  chatter(g) { // 떠버리: 흙빛 나무에 쉬지 않는 큰 입
    g.fillStyle = '#c9803f'; g.fillRect(0, 0, W, H); grain(g, 'rgba(90,42,18,.38)', 5);
    P(g, 'M0 0 H640 V150 C520 96 120 96 0 150Z', '#7c4422'); wrinkle(g, 320, 196, 170, 3, 1);
    for (const s of [1, -1]) { g.save(); g.translate(320, 0); g.scale(s, 1); P(g, 'M60 352 C96 300 196 292 238 350 C200 336 110 340 60 352Z', '#fff4df', INK, 9); P(g, 'M70 352 C110 322 190 318 232 350', null, INK, 15); P(g, 'M52 380 C100 398 180 396 236 376', null, INK, 5); brow(g, 150, 268, 1, -.16, '#f0e6d2'); P(g, 'M206 420 C262 440 268 520 216 540 C176 536 168 440 206 420Z', '#d9522f'); g.restore(); }
    P(g, 'M278 330 C262 420 236 470 262 494 C290 512 350 512 378 494 C404 470 378 420 362 330 Z', '#b56a30', INK, 8); P(g, 'M268 486 q16 -18 34 0 M340 486 q16 -18 34 0', null, INK, 8);
    P(g, 'M112 556 C200 598 440 598 528 556 C520 700 430 748 320 748 C210 748 120 700 112 556Z', '#2a0f14', INK, 12); P(g, 'M138 574 C220 606 420 606 502 574 L494 616 C420 640 220 640 146 616Z', '#f6ead0', INK, 5);
    for (let i = 0; i < 8; i++) P(g, `M${172 + i * 42} 588 v44`, null, INK, 5); P(g, 'M220 716 C270 660 370 660 420 716 C380 744 260 744 220 716Z', '#d43f2b', INK, 6); P(g, 'M320 676 v44', null, '#8c1f1c', 6);
  },
  drunk(g) { // 취발이: 붉은 얼굴, 처진 눈, 비뚤어진 입
    g.fillStyle = '#b72a22'; g.fillRect(0, 0, W, H); grain(g, 'rgba(70,6,14,.45)', 9);
    for (let i = 0; i < 5; i++) P(g, `M${96 + i * 8} ${150 + i * 26} C200 ${108 + i * 26} 440 ${108 + i * 26} ${544 - i * 8} ${150 + i * 26}`, null, i % 2 ? '#f0dcc0' : INK, i % 2 ? 5 : 11);
    g.save(); g.translate(320, 0); P(g, 'M70 392 C110 336 204 332 246 396 C214 436 110 436 70 392Z', '#f7ecd2', INK, 10); g.fillStyle = INK; g.beginPath(); g.arc(176, 404, 20, 0, 7); g.fill(); P(g, 'M58 388 C110 372 204 372 258 398', null, INK, 24); g.restore();
    g.save(); g.translate(320, 0); g.scale(-1, 1); P(g, 'M66 366 C120 300 210 310 240 372 C204 424 104 420 66 366Z', '#f7ecd2', INK, 10); g.fillStyle = INK; g.beginPath(); g.arc(136, 372, 26, 0, 7); g.fill(); P(g, 'M58 350 C120 304 208 314 250 362', null, INK, 15); g.restore();
    for (const s of [1, -1]) { P(g, `M${320 + s * 190} 470 c${s * 40} 14 ${s * 44} 74 0 88 c${-s * 40} -14 ${-s * 40} -74 0 -88Z`, '#e8745a'); for (let i = 0; i < 7; i++) { g.fillStyle = '#f0dcc0'; g.beginPath(); g.arc(320 + s * (170 + (i % 3) * 34), 456 + (i * 29) % 110, 7, 0, 7); g.fill(); } }
    P(g, 'M276 360 C270 440 220 490 250 528 C290 556 366 548 392 520 C412 486 366 440 360 360Z', '#cf3b2a', INK, 9);
    P(g, 'M150 632 C240 580 400 622 512 588 C520 650 430 700 330 698 C230 700 150 690 150 632Z', '#25090f', INK, 12); P(g, 'M300 612 l40 4 l-4 40 l-34 -4Z M404 612 l36 -4 l2 34 l-34 6Z', '#f6ead0', INK, 5);
    P(g, 'M210 722 C260 748 390 748 440 716', null, INK, 8); P(g, 'M286 752 l-16 48 M320 756 v44 M356 752 l14 48', null, INK, 9);
  },
  lion(g) { // 사자: 부릅뜬 방울눈, 들창코, 이빨
    g.fillStyle = '#d9512c'; g.fillRect(0, 0, W, H); grain(g, 'rgba(90,16,10,.4)', 13);
    P(g, 'M0 0 H640 V210 C560 130 430 190 320 120 C210 190 80 130 0 210Z', '#1f5f59', INK, 9); P(g, 'M320 30 l34 60 l-34 60 l-34 -60Z', '#f4ead4', INK, 8);
    for (const s of [1, -1]) { g.save(); g.translate(320, 0); g.scale(s, 1); g.fillStyle = '#f7efdc'; g.strokeStyle = INK; g.lineWidth = 12; g.beginPath(); g.ellipse(148, 330, 98, 92, 0, 0, 7); g.fill(); g.stroke(); g.fillStyle = '#c33422'; g.beginPath(); g.arc(136, 338, 52, 0, 7); g.fill(); g.fillStyle = INK; g.beginPath(); g.arc(130, 342, 32, 0, 7); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(142, 326, 10, 0, 7); g.fill();
      P(g, 'M36 236 C80 176 220 170 282 262 C240 236 120 226 36 262Z', '#f4ead4', INK, 9); P(g, 'M214 470 c60 -20 90 30 60 74 c-30 30 -84 6 -60 -74Z', '#1f5f59', INK, 7); P(g, 'M232 496 q26 -8 28 22', null, '#f4ead4', 7); g.restore(); }
    P(g, 'M212 470 C230 400 410 400 428 470 C440 530 380 540 320 520 C260 540 200 530 212 470Z', '#1f5f59', INK, 10); g.fillStyle = INK; for (const s of [1, -1]) { g.beginPath(); g.ellipse(320 + s * 52, 486, 26, 20, 0, 0, 7); g.fill(); }
    P(g, 'M70 580 C170 548 470 548 570 580 C566 720 460 786 320 786 C180 786 74 720 70 580Z', '#250b10', INK, 13);
    for (let i = 0; i < 9; i++) { const x = 104 + i * 54, big = i === 1 || i === 7; P(g, `M${x - 24} ${572 - Math.sin(i / 8 * 3.14) * 14} l24 ${big ? 92 : 48} l24 ${big ? -92 : -48}Z`, '#f7efdc', INK, 6); }
    for (let i = 0; i < 6; i++) P(g, `M${176 + i * 58} 762 l-20 -44 l-20 38`, '#f7efdc', INK, 5); P(g, 'M230 740 C270 660 370 660 410 740 C370 772 270 772 230 740Z', '#e0573f', INK, 6);
  },
  empty(g) { // 빈 탈: 아무것도 그려지지 않은 종이
    g.fillStyle = '#ece3cf'; g.fillRect(0, 0, W, H); grain(g, 'rgba(120,104,90,.26)', 21, 56);
    const v = g.createRadialGradient(320, 380, 120, 320, 400, 470); v.addColorStop(0, 'rgba(70,60,90,0)'); v.addColorStop(1, 'rgba(60,50,84,.55)'); g.fillStyle = v; g.fillRect(0, 0, W, H);
    for (const s of [1, -1]) P(g, `M${320 + s * 78} 372 C${320 + s * 120} 344 ${320 + s * 190} 344 ${320 + s * 226} 376 C${320 + s * 190} 400 ${320 + s * 120} 400 ${320 + s * 78} 372Z`, '#141019', '#141019', 4);
    P(g, 'M306 420 C300 480 286 512 304 524 C316 532 332 530 342 520', null, 'rgba(60,50,70,.55)', 7); P(g, 'M262 634 C300 626 340 626 378 634', null, 'rgba(40,30,50,.8)', 9);
    P(g, 'M536 404 C528 470 540 520 530 566', null, 'rgba(228,67,43,.0)', 8);
  },
  // 마지막에 드러나는 얼굴 (짝)
  partner(g) {
    g.fillStyle = '#f0d2ae'; g.fillRect(0, 0, W, H); grain(g, 'rgba(160,100,70,.16)', 31, 40);
    P(g, 'M0 0 H640 V190 C540 140 460 236 320 176 C200 236 110 140 0 200Z', '#1c1622'); for (const s of [1, -1]) { g.save(); g.translate(320, 0); g.scale(s, 1); P(g, 'M74 390 C110 416 190 416 226 384', null, INK, 15); P(g, 'M214 398 l22 14 M196 410 l16 18', null, INK, 6); P(g, 'M80 300 C120 276 190 276 226 306', null, INK, 13); g.fillStyle = 'rgba(226,85,63,.62)'; g.beginPath(); g.ellipse(196, 492, 52, 40, 0, 0, 7); g.fill(); g.restore(); }
    P(g, 'M304 430 C296 480 288 506 306 514 C318 520 332 518 340 510', null, 'rgba(90,40,30,.7)', 8); P(g, 'M250 610 C290 652 350 652 390 610 C350 626 290 626 250 610Z', '#c2402f', INK, 9);
  },
};

// 굴곡 있는 탈 곡면
function maskGeo(kind) {
  const nu = 34, nv = 42, lion = kind === 'lion', P0 = [], UVs = [], at = (u, v) => {
    const y = v * 2 - 1, x = u * 2 - 1; let w = lion ? .98 * Math.pow(1 - Math.pow(Math.abs(y), 3.2), .5) : .80 * Math.pow(1 - Math.pow(Math.abs(y), 2.6), .5) * (y < 0 ? 1 - .20 * y * y : 1); w = Math.max(w, .05);
    const X = x * w, Y = y * 1.0; const G = (a, b, r, q = r) => Math.exp(-((x - a) ** 2) / (r * r) - ((y - b) ** 2) / (q * q));
    let Z = .46 * Math.sqrt(Math.max(0, 1 - x * x * .92)) * Math.sqrt(Math.max(0, 1 - y * y * .80));
    if (kind === 'empty') Z += .10 * G(0, -.12, .13, .22) - .06 * (G(.46, .07, .2, .1) + G(-.46, .07, .2, .1)); else Z += (lion ? .22 : .27) * G(0, lion ? -.2 : -.12, lion ? .28 : .16, lion ? .12 : .20) + .12 * (G(.55, -.2, .22) + G(-.55, -.2, .22)) + .10 * (G(.46, .32, .3, .1) + G(-.46, .32, .3, .1)) - .09 * (G(.45, .10, .2, .1) + G(-.45, .10, .2, .1)) - .06 * G(0, -.62, .4, .14) + .08 * G(0, -.9, .3, .14);
    return [X, Y, Z];
  };
  const p = [], uv = []; const quad = (a, b, c, d, ta, tb, tc, td) => { p.push(...a, ...b, ...c, ...a, ...c, ...d); uv.push(...ta, ...tb, ...tc, ...ta, ...tc, ...td); };
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const u0 = i / nu, u1 = (i + 1) / nu, v0 = j / nv, v1 = (j + 1) / nv; quad(at(u0, v0), at(u1, v0), at(u1, v1), at(u0, v1), [u0, v0], [u1, v0], [u1, v1], [u0, v1]); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  // 매끈한 법선: 같은 자리 평균
  g.computeVertexNormals(); const n = g.attributes.normal.array, m = new Map(), key = i => `${p[i * 3].toFixed(4)},${p[i * 3 + 1].toFixed(4)},${p[i * 3 + 2].toFixed(4)}`;
  for (let i = 0; i < p.length / 3; i++) { const k = key(i), a = m.get(k) || [0, 0, 0]; a[0] += n[i * 3]; a[1] += n[i * 3 + 1]; a[2] += n[i * 3 + 2]; m.set(k, a); }
  const N = []; for (let i = 0; i < p.length / 3; i++) { const a = m.get(key(i)), L = Math.hypot(...a) || 1; N.push(a[0] / L, a[1] / L, a[2] / L); }
  return finishGeo(p, N, new Array(p.length).fill(1), new Array(p.length / 3).fill(0), uv);
}

// 금: 얼굴 가운데에서 바깥으로 뻗는 갈래. 합이 쌓일수록 길어진다
function crackPaths(seed) {
  const R = rng(seed), out = [], cx = 300 + R() * 60, cy = 330 + R() * 80;
  for (let i = 0; i < 9; i++) { let a = i / 9 * 6.283 + R() * .5, x = cx, y = cy; const pts = [[x, y]]; for (let k = 0; k < 11; k++) { a += (R() - .5) * 1.1; const L = 30 + R() * 34; x += Math.cos(a) * L; y += Math.sin(a) * L * 1.15; pts.push([x, y]); if (R() < .3 && k > 1) { let b = a + (R() < .5 ? 1 : -1) * (.6 + R() * .6), u = x, v = y; const q = [[u, v]]; for (let j = 0; j < 4; j++) { b += (R() - .5); u += Math.cos(b) * 26; v += Math.sin(b) * 26; q.push([u, v]); } out.push({ s: .25 + k / 11 * .7, pts: q, w: .55 }); } } out.push({ s: i % 3 * .12, pts, w: 1 }); }
  return out;
}

const SPEC = {
  chatter: { robe: '#2b4f8f', robe2: '#203c70', inner: '#e8dcc2', sleeve: '#2b4f8f', cuff: '#e4432b', strip: [.95, .90, .80], ms: 1.02, h: 1, back: '#6b3d20', hood: '#241c22', trim: '#e9a92c' },
  drunk: { robe: '#2c2430', robe2: '#1f1922', inner: '#a62a22', sleeve: '#2c2430', cuff: '#d8a24a', strip: [.93, .87, .76], ms: 1.08, h: 1.06, back: '#5a1512', hood: '#15101a', trim: '#a62a22' },
  lion: { robe: '#8a6a34', robe2: '#6d5128', inner: '#1f5f59', sleeve: '#8a6a34', cuff: '#1f5f59', strip: [.80, .62, .30], ms: 1.32, h: .94, back: '#7a2a18', hood: '#5a4420', trim: '#d9512c' },
  empty: { robe: '#d9cfba', robe2: '#bdb29d', inner: '#8f8699', sleeve: '#d9cfba', cuff: '#efe6d3', strip: [.97, .94, .88], ms: 1.0, h: 1.12, back: '#a89c88', hood: '#8d8494', trim: '#5c5470' },
};

export class Mask {
  constructor(scene, rb, id) {
    this.rb = rb; this.id = id; this.scene = scene; const sp = this.sp = SPEC[id]; this.root = new THREE.Object3D(); scene.add(this.root);
    this.fx = { gold: 0, flash: 0, burn: 0 }; this.objs = []; this.cracked = 0; this.breaking = 0;
    const add = (parent, geo, o = {}) => { const t = triple(geo, { key: 'boss-' + id, lineW: 1.25, ...o }); parent.add(t.group); this.objs.push(t); seenAs(t.body.material, 1); seenAs(t.line.material, 1); return t; };
    const O = (p) => { const o = new THREE.Object3D(); p.add(o); return o; };
    this.body = O(this.root); this.skirt = O(this.body); this.chest = O(this.body); this.head = O(this.chest);
    // 도포: 주름진 치마
    const folded = (pts, folds, amp, seg = 64) => { const g = lathe(pts, seg), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), y = p.getY(i), a = Math.atan2(x, z), r = Math.hypot(x, z), k = 1 + Math.cos(a * folds) * amp * Math.max(0, 1 - y / 2.4); p.setX(i, x * k); p.setZ(i, z * k); } g.computeVertexNormals(); return smooth(g); };
    const lion = id === 'lion';
    add(this.skirt, merge([[folded([[0, .12], [1.36, .10], [1.44, .16], [1.12, .9], [.84, 1.7], [.62, 2.4], [0, 2.45]], 12, .07), sp.robe], [folded([[0, .02], [1.12, .0], [1.05, .5], [0, .55]], 9, .08, 48), sp.inner], [new THREE.TorusGeometry(.80, .10, 8, 30), sp.trim, TR(0, 1.86, 0, Math.PI / 2)], [new THREE.BoxGeometry(.34, 1.5, .07), sp.trim, TR(.16, 1.12, .98, -.36, .1, 0)], [new THREE.BoxGeometry(.28, 1.2, .07), sp.trim, TR(-.2, 1.24, .95, -.36, -.12, 0)]]));
    add(this.chest, merge([[lathe([[0, -.55], [.74, -.5], [.86, 0], [.78, .35], [.42, .62], [0, .66]], 26), sp.robe2], [S(.26), sp.hood, TR(0, .66, -.10)], [new THREE.BoxGeometry(.16, 1.0, .06), sp.inner, TR(.18, .02, .76, -.18, .1, .42)], [new THREE.BoxGeometry(.16, 1.0, .06), sp.inner, TR(-.18, .02, .76, -.18, -.1, -.42)]]));
    this.chest.position.y = 2.5; this.head.position.set(0, id === 'lion' ? 1.62 : 1.46, .34);
    // 탈
    this.canvas = cv(); this.ctx = this.canvas.getContext('2d'); this.base = cv(); FACES[id](this.base.getContext('2d')); this.tex = new THREE.CanvasTexture(this.canvas); this.tex.anisotropy = 4;
    const ms = sp.ms; this.faceO = O(this.head); this.faceO.scale.setScalar(ms); this.faceO.rotation.x = -.20;
    this.faceT = add(this.faceO, maskGeo(id), { map: this.tex, double: true, key: 'mask-' + id });
    const hood = [[S(.80, 22, 14), sp.hood, TR(0, .05, -.16, 0, 0, 0, lion ? 1.12 : .98, 1.16, .62)]];
    if (id === 'drunk') hood.push([S(.2), '#15101a', TR(0, 1.12, .1)], [new THREE.ConeGeometry(.16, .6, 8), '#15101a', TR(.1, 1.42, .08, 0, 0, -.5)], [new THREE.TorusGeometry(.16, .05, 6, 12), '#d8a24a', TR(0, 1.17, .1, Math.PI / 2)]);
    if (id === 'chatter') hood.push([lathe([[0, .8], [.62, .74], [1.02, .66], [1.05, .70], [.60, .86], [.50, 1.20], [.40, 1.30], [0, 1.32]], 26), '#1a1620', TR(0, .18, -.02, -.12)]);
    if (id === 'empty') hood.push([lathe([[.0, .86], [.74, .62], [.80, .66], [.42, 1.28], [.06, 1.62], [0, 1.62]], 24), '#e6dcc6', TR(0, .06, -.06, -.1)]);
    if (lion) for (const s of [1, -1]) hood.push([new THREE.ConeGeometry(.26, .5, 10), '#d9512c', TR(s * .92, .86, -.06, -.1, 0, -s * .7)]);
    add(this.faceO, merge(hood));
    // 소매: 어깨-팔꿈치-손 (두 마디)
    const upG = merge([[lathe([[0, .06], [.30, .04], [.34, -.5], [.32, -1.06], [0, -1.08]], 16), sp.sleeve]]), loG = merge([[lathe([[0, .04], [.33, .02], [.42, -.55], [.56, -1.12], [.50, -1.18], [.18, -1.06], [0, -1.05]], 18), sp.sleeve], [new THREE.TorusGeometry(.54, .07, 8, 22), sp.cuff, TR(0, -1.12, 0, Math.PI / 2)], [S(.16), sp.id === 'empty' ? '#fff' : '#d9b48c', TR(0, -1.2, 0)]]);
    this.arms = [1, -1].map(s => { const u = O(this.scene), l = O(this.scene); add(u, upG.clone()); add(l, loG.clone()); return { s, u, l, hand: new THREE.Vector3(s * 1.5, 1.6, .6), vel: new THREE.Vector3(), tgt: new THREE.Vector3(), strips: [] }; });
    // 한삼과 술
    this.rbs = []; const strip = o => { const r = rb.add({ n: 16, len: 3.6, w: .55, w2: .74, grav: 7, drag: .93, self: id === 'empty' ? .35 : .12, color: sp.strip, ...o }); this.rbs.push(r); return r; };
    for (const a of this.arms) a.strips.push(strip({}), strip({ len: 2.7, w: .34, w2: .42, color: lion ? [.12, .37, .35] : id === 'drunk' ? [.65, .16, .13] : id === 'empty' ? [.86, .82, .80] : [.89, .27, .18] }));
    this.mane = []; const nM = lion ? 20 : 5; for (let i = 0; i < nM; i++) { const a = lion ? (i / nM) * Math.PI * 2 : -1.9 + i / 4 * 3.8 + Math.PI / 2 + Math.PI; const c = lion ? [[.80, .62, .30], [.85, .32, .17], [.12, .37, .35], [.95, .90, .80]][i % 4] : id === 'empty' ? [.95, .92, .86] : id === 'drunk' ? [.65, .16, .13] : [.95, .90, .80]; this.mane.push({ a, r: strip({ n: lion ? 9 : 8, len: lion ? 1.9 : 1.5, w: lion ? .34 : .13, w2: lion ? .2 : .10, color: c, drag: .9 }) }); }
    this.paths = crackPaths(id.length * 31 + 7); this.setCracks(0, true); this.v = new THREE.Vector3(); this.w = new THREE.Vector3(); this.q = new THREE.Quaternion(); this.down = new THREE.Vector3(0, -1, 0); this.lean = { x: 0, z: 0, y: 0, sq: 0 }; this.shake = 0; this.hx = 0; this.hz = 0;
  }
  // 금의 양(0~1)만큼 얼굴에 금빛 금을 긋는다. 빈 탈은 금 사이로 짝의 얼굴이 비친다
  setCracks(k, force) {
    if (!force && Math.abs(k - this.cracked) < .001) return; this.cracked = k; const g = this.ctx; g.drawImage(this.base, 0, 0);
    if (this.id === 'empty' && k > .25) { if (!this.under) { this.under = cv(); FACES.partner(this.under.getContext('2d')); } g.save(); g.globalAlpha = Math.min(1, (k - .25) * 1.1); g.beginPath(); const R = rng(77), n = Math.floor((k - .2) * 34); for (let i = 0; i < n; i++) { const a = i * 2.4, r = 40 + Math.sqrt(i) * 74, x = 320 + Math.cos(a) * r * .9, y = 380 + Math.sin(a) * r * 1.15; g.moveTo(x + 50, y); for (let j = 1; j < 6; j++) { const b = j / 6 * 6.283, q = 38 + R() * 34; g.lineTo(x + Math.cos(b) * q, y + Math.sin(b) * q); } } g.clip(); g.drawImage(this.under, 0, 0); g.restore(); }
    if (k > 0) for (const pass of [0, 1, 2]) { g.lineCap = g.lineJoin = 'round'; for (const c of this.paths) { const u = Math.max(0, Math.min(1, (k * 1.25 - c.s) / .55)); if (u <= 0) continue; const n = (c.pts.length - 1) * u; g.beginPath(); g.moveTo(...c.pts[0]); for (let i = 1; i <= Math.ceil(n); i++) { const f = Math.min(1, n - i + 1), a = c.pts[i - 1], b = c.pts[Math.min(i, c.pts.length - 1)]; g.lineTo(a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f); } g.strokeStyle = [INK, '#ff9d1e', '#ffe9a6'][pass]; g.lineWidth = [22, 13, 5][pass] * c.w * (.7 + k * .6); g.stroke(); } }
    this.tex.needsUpdate = true;
  }
  showPartner() { const g = this.ctx; FACES.partner(g); this.tex.needsUpdate = true; this.cracked = -1; }
  // s: {x,z,yaw,beat,tick,hit(최근 합 방향/세기),gap} — 자세는 전부 시간에서 바로 계산한다(되감기에서도 그대로 돈다)
  update(s, dt, beatT) {
    const sin = Math.sin, cos = Math.cos, L = this.lean, sp = this.sp; let ty = s.yaw, lx = 0, lz = 0, dy = 0, sq = 0, spin = 0, headX = 0;
    const H = this.arms.map(a => [a.s * 1.55, 1.55 + sin(beatT * Math.PI + a.s) * .16, .55 + cos(beatT * Math.PI * .5 + a.s) * .18]);
    const bob = Math.abs(sin(beatT * Math.PI)) * .10, sway = sin(beatT * Math.PI * .5) * .07; let quick = 9;
    const b = s.beat; if (b) {
      const T = s.tick, wu = b.atk.windup + b.delay, t0 = b.t - wu, p = Math.max(0, Math.min(1, (T - t0) / wu)), after = T - b.t, hold = b.delay ? sin(T * .35) * .10 * (p > .4 ? 1 : 0) : 0;
      const ez = 1 - Math.pow(1 - Math.min(1, p * 1.5), 3), snap = after >= 0 ? Math.min(1, after / 5) : p > .93 ? (p - .93) / .07 : 0, rel = after > 0 ? Math.max(0, 1 - after / 34) : 1; quick = p > .9 || after >= 0 && after < 10 ? 34 : 11;
      const [A, B] = H, set = (h, x, y, z, k) => { h[0] += (x - h[0]) * k; h[1] += (y - h[1]) * k; h[2] += (z - h[2]) * k; };
      const up = ez * (1 - snap) * rel, dn = snap * rel;
      if (b.type === 'slam') { set(A, .9, 5.2 + hold, -.5, up); set(B, -.9, 5.2 + hold, -.5, up); set(A, .55, .5, 2.7, dn); set(B, -.55, .5, 2.7, dn); lx = -.26 * up + .42 * dn; dy = .25 * up - .25 * dn; headX = -.25 * up + .2 * dn; }
      if (b.type === 'sweep') { set(A, 2.5, 3.0 + hold, -1.4, up); set(B, 1.5, 3.5, -1.2, up); set(A, -2.2, 1.5, 1.9, dn); set(B, -2.7, 1.3, .3, dn); ty += -.95 * up + .85 * dn; lz = .16 * up - .2 * dn; }
      if (b.type === 'charge') { set(A, 1.1, 1.3, -2.1, up); set(B, -1.1, 1.3, -2.1, up); set(A, 1.0, 2.0, 2.4, dn); set(B, -1.0, 2.0, 2.4, dn); lx = -.32 * up + .62 * dn; dy = -.22 * up; headX = .3 * up; if (up > .5) lz = sin(T * .9) * .03; }
      if (b.type === 'shade' || b.type === 'cross' || b.type === 'rain') { const c = b.type === 'rain'; set(A, .3, c ? 5.4 : 2.2, c ? .2 : 1.1, up); set(B, -.3, c ? 5.4 : 2.2, c ? .2 : 1.1, up); set(A, 2.9, 2.5, 0, dn); set(B, -2.9, 2.5, 0, dn); lx = (c ? -.3 : .30) * up - .25 * dn; dy = -.38 * up + .4 * dn; sq = .13 * up - .12 * dn; headX = (c ? -.5 : .5) * up - .5 * dn; }
      if (b.type === 'double') { set(A, 3.1, 3.7, 0, up); set(B, -3.1, 3.7, 0, up); set(A, .4, .6, 2.8, dn); set(B, -.4, .6, -2.8, dn); dy = .3 * up - .3 * dn; spin = 0; lz = sin(T * .4) * .04 * up; }
      if (b.type === 'triple') { const k = after < 0 ? 0 : after / 32, w = after >= 0 && after < 90; set(A, 2.6, 2.6, -.8, up); set(B, 2.0, 2.9, -.8, up); if (w) { set(A, 2.9, 1.4, .4, 1); set(B, -2.9, 1.7, -.4, 1); spin = k * Math.PI * 2; quick = 40; lz = .12; } }
    }
    if (s.gap) { lx += cos(s.gap.dir - s.yaw) * -.18; dy -= .12; headX += .22; }
    const k = 1 - Math.exp(-dt * 14); L.x += (lx - L.x) * k; L.z += (lz + sway - L.z) * k; L.y += (dy - L.y) * k; L.sq += (sq - L.sq) * k; this.hx *= Math.exp(-dt * 7); this.hz *= Math.exp(-dt * 7); this.shake *= Math.exp(-dt * 9);
    if (this.yaw === undefined) this.yaw = ty; let d = ((ty - this.yaw + Math.PI) % 6.28318 + 6.28318) % 6.28318 - Math.PI; this.yaw += d * (1 - Math.exp(-dt * 16));
    const jx = sin(U.uTime.value * 71) * this.shake, jz = cos(U.uTime.value * 83) * this.shake;
    this.root.position.set(s.x + this.hx + jx, 0, s.z + this.hz + jz); this.root.rotation.y = this.yaw + spin; this.root.scale.setScalar(1.0 * sp.h); this.body.rotation.set(L.x * .55, 0, L.z); this.body.position.y = 0; this.skirt.scale.set(1 + L.sq, 1 - L.sq + L.y * .10, 1 + L.sq); this.chest.position.y = 2.42 + L.y + bob; this.chest.rotation.set(L.x * .6, 0, L.z * .6); this.head.rotation.x = headX + sin(beatT * Math.PI) * .05; this.head.rotation.z = -L.z * 1.2 + sin(beatT * Math.PI * .5) * .10;
    this.root.updateMatrixWorld(true);
    // 팔: 손 목표는 몸 기준 → 세계로. 스프링으로 따라가며 휘두른다
    this.arms.forEach((a, i) => {
      a.tgt.set(H[i][0], H[i][1] + L.y, H[i][2]).multiplyScalar(1).applyMatrix4(this.root.matrixWorld); if (!a.init) { a.hand.copy(a.tgt); a.init = 1; } a.hand.lerp(a.tgt, 1 - Math.exp(-dt * quick)); if (a.hand.distanceTo(a.tgt) > 6) a.hand.copy(a.tgt);
      const sh = this.v.set(a.s * .74, .28, 0).applyMatrix4(this.chest.matrixWorld), to = this.w.copy(a.hand).sub(sh), sc = sp.h; let D = to.length(); const U1 = 1.02 * sc, U2 = 1.12 * sc; const st = Math.max(1, D / ((U1 + U2) * .98)); const l1 = U1 * st, l2 = U2 * st; D = Math.min(D, (l1 + l2) * .999); to.normalize();
      const ca = Math.max(-1, Math.min(1, (l1 * l1 + D * D - l2 * l2) / (2 * l1 * D))), ang = Math.acos(ca), side = new THREE.Vector3(Math.cos(this.root.rotation.y) * a.s, -.5, -Math.sin(this.root.rotation.y) * a.s); const ax = side.sub(to.clone().multiplyScalar(side.dot(to))).normalize(); const el = sh.clone().addScaledVector(to, Math.cos(ang) * l1).addScaledVector(ax, Math.sin(ang) * l1);
      const put = (o, from, dir, len, w) => { o.position.copy(from); o.quaternion.setFromUnitVectors(this.down, dir); o.scale.set(w, len, w); }; const d1 = el.clone().sub(sh).normalize(), hd = sh.clone().addScaledVector(to, D), d2 = hd.clone().sub(el).normalize(); put(a.u, sh, d1, l1 / 1.02, sc); put(a.l, el, d2, l2 / 1.12, sc);
      a.strips.forEach((r, j) => { r.x = hd.x + (j ? .15 : 0); r.y = hd.y; r.z = hd.z; });
    });
    for (const m of this.mane) { const lion = this.id === 'lion', p = lion ? this.v.set(Math.cos(m.a) * 1.02, Math.sin(m.a) * 1.06 + .02, -.08) : this.v.set(Math.cos(m.a) * .72, -.1 + Math.sin(m.a) * .2, -.42); p.applyMatrix4(this.faceO.matrixWorld); m.r.x = p.x; m.r.y = p.y; m.r.z = p.z; }
    if (this.id === 'lion') for (const m of this.mane) { const c = Math.cos(m.a), ss = Math.sin(m.a), yw = this.root.rotation.y; m.r.push = (q, i, h) => { const g = h * 9 * (1 - i / 12); q.x += c * Math.cos(yw) * g * .1; q.z -= c * Math.sin(yw) * g * .1; q.y += ss * g * .09; }; }
    const F = this.fx; for (const t of this.objs) for (const m of t.mats) m.uniforms.uFx.value.set(F.gold, F.burn, 0, F.flash);
    F.flash *= Math.exp(-dt * 14); F.gold += ((s.gap ? .28 : 0) - F.gold) * (1 - Math.exp(-dt * 8));
  }
  hit(dir, k) { this.hx = -Math.sin(dir) * .55 * k; this.hz = -Math.cos(dir) * .55 * k; this.shake = .10 * k; this.fx.flash = Math.min(.8, .5 * k); }
  headPos(v) { return v.setFromMatrixPosition(this.faceO.matrixWorld); }
  setVisible(on) { this.root.visible = on; for (const a of this.arms) a.u.visible = a.l.visible = on; for (const r of this.rbs) r.on = on; }
  dispose() { for (const r of this.rbs) this.rb.remove(r); this.scene.remove(this.root); for (const a of this.arms) this.scene.remove(a.u, a.l); for (const t of this.objs) t.body.geometry.dispose(); this.tex.dispose(); }
}
const S = (r, a = 16, b = 12) => new THREE.SphereGeometry(r, a, b);
