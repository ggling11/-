// 춤꾼(나). 어젯밤의 나도 같은 모델이다 — 전부 나니까. 부위마다 인스턴스 한 묶음.
import * as THREE from 'three';
import { merge, lathe, TR, triple, seenAs, seeThrough, PAL, col } from './gfx.js';
import { ST } from './sim.js';

const MAX = 32;
export const SASH = ['#e4432b', '#2f7fd6', '#35a06a', '#e8892b', '#b04fd0', '#e0567f', '#3bb3b8', '#c9b23a', '#7c8cf0', '#d8703a', '#5fb84e', '#a0a0b8'];
const S = (r, a = 14, b = 10) => new THREE.SphereGeometry(r, a, b);

function geos() {
  const W = '#f1ead9', K = '#1c1a26', skin = '#f3d7b8';
  const torso = merge([
    [lathe([[0, .02], [.40, 0], [.42, .05], [.31, .30], [.25, .50], [.17, .60], [0, .62]], 18), W],
    [new THREE.TorusGeometry(.325, .052, 8, 20), '#fff', TR(0, .26, 0, Math.PI / 2), 1],
    [new THREE.TorusGeometry(.30, .038, 8, 22), PAL.blue, TR(0, .36, 0, Math.PI / 2 - .95, 0, 0, 1, 1.02, 1)],
    [new THREE.TorusGeometry(.30, .038, 8, 22), PAL.yellow, TR(0, .36, 0, Math.PI / 2 + .95, 0, 0, 1, 1.02, 1)],
    [new THREE.BoxGeometry(.13, .34, .05), '#fff', TR(.13, .08, -.36, .28, 0, .12), 1], [new THREE.BoxGeometry(.13, .30, .05), '#fff', TR(-.11, .10, -.36, .28, 0, -.16), 1],
  ]);
  const eye = (x) => [S(.052, 8, 8), '#15121c', TR(x, .015, .335, 0, 0, 0, .8, 1.25, .5)];
  const head = merge([
    [S(.36, 20, 14), skin, TR(0, 0, 0, 0, 0, 0, 1, .95, .97)],
    [S(.372, 18, 10), K, TR(0, .05, -.055, -.25, 0, 0, 1, .93, 1)],
    eye(-.125), eye(.125),
    [S(.062, 10, 6), '#e2553f', TR(-.215, -.095, .27, 0, -.6, 0, 1, .8, .35)], [S(.062, 10, 6), '#e2553f', TR(.215, -.095, .27, 0, .6, 0, 1, .8, .35)],
    [S(.03, 8, 6), '#8e2f28', TR(0, -.12, .335, 0, 0, 0, 1.4, .7, .5)],
    // 전립: 넓은 챙, 낮은 정수리, 상모 꼭지
    [lathe([[0, .19], [.20, .20], [.56, .145], [.60, .16], [.57, .20], [.30, .25], [.27, .33], [.20, .42], [0, .45]], 22), K],
    [new THREE.TorusGeometry(.285, .035, 6, 20), '#fff', TR(0, .265, 0, Math.PI / 2), 1],
    [new THREE.CylinderGeometry(.022, .03, .20, 6), '#d8cdb4', TR(0, .53, 0)], [S(.055, 8, 6), PAL.red, TR(0, .64, 0)],
    [S(.09, 8, 6), '#f1ead9', TR(.50, .20, .10, 0, 0, 0, 1, .7, 1)], [S(.09, 8, 6), '#f1ead9', TR(-.50, .20, .10, 0, 0, 0, 1, .7, 1)],
  ]);
  const sleeve = [lathe([[.0, .03], [.085, .02], [.10, -.10], [.135, -.33], [.125, -.36], [0, -.36]], 12), W];
  // 소고: 앞뒤에 삼태극
  const tae = p => { if (Math.hypot(p.x, p.z) > .215) return '#e9dcbf'; const a = Math.atan2(p.z, p.x) + Math.hypot(p.x, p.z) * 9; const k = ((a / (Math.PI * 2) * 3) % 3 + 3) % 3 | 0; return ['#d8402c', '#2b5fb4', '#e9a92c'][k]; };
  const face = new THREE.RingGeometry(.001, .255, 66, 12); face.rotateX(-Math.PI / 2);
  const armL = merge([sleeve, [S(.075, 8, 6), skin, TR(0, -.40, 0)],
    [new THREE.CylinderGeometry(.28, .28, .10, 24, 1, true), '#a23a2c', TR(0, -.50, .16, Math.PI / 2)], [new THREE.TorusGeometry(.28, .028, 6, 24), '#5a2a22', TR(0, -.50, .21)], [new THREE.TorusGeometry(.28, .028, 6, 24), '#5a2a22', TR(0, -.50, .11)],
    [face, '#fff', TR(0, -.50, .213, Math.PI / 2), 0, tae], [face, '#fff', TR(0, -.50, .107, -Math.PI / 2), 0, tae]]);
  const armR = merge([sleeve, [S(.075, 8, 6), skin, TR(0, -.40, 0)], [new THREE.CylinderGeometry(.028, .036, .46, 7), '#8a5a34', TR(0, -.46, .14, 1.2)], [S(.055, 8, 6), PAL.red, TR(0, -.38, .36)]]);
  const leg = merge([[lathe([[0, .02], [.13, 0], [.145, -.14], [.12, -.27], [.085, -.31], [0, -.31]], 12), W], [new THREE.CylinderGeometry(.098, .098, .06, 10), '#fff', TR(0, -.285, 0), 1], [S(.105, 10, 6), K, TR(0, -.36, .04, 0, 0, 0, .95, .62, 1.45)]]);
  return { torso, head, armL, armR, legL: leg, legR: leg.clone() };
}

const NAMES = ['torso', 'head', 'armL', 'armR', 'legL', 'legR'];
export class Dancers {
  constructor(scene, ribbons) {
    this.rb = ribbons; const g = geos(); this.parts = {};
    for (const n of NAMES) { const t = triple(g[n], { inst: MAX, key: 'dancer', lineW: .82 }); this.parts[n] = t; scene.add(t.group); seenAs(t.body.material, 2); seenAs(t.line.material, 2); t.see = seeThrough(t, MAX); scene.add(...t.see); }
    const O = () => new THREE.Object3D(), r = this.rig = { root: O(), hip: O(), torso: O(), neck: O(), aL: O(), aR: O(), lL: O(), lR: O(), tip: O() };
    r.root.add(r.hip); r.hip.add(r.torso, r.lL, r.lR); r.torso.add(r.neck, r.aL, r.aR); r.neck.add(r.tip);
    r.hip.position.y = .44; r.torso.position.y = -.04; r.neck.position.set(0, .86, 0); r.aL.position.set(.24, .53, 0); r.aR.position.set(-.24, .53, 0); r.lL.position.set(.14, 0, 0); r.lR.position.set(-.14, 0, 0); r.tip.position.set(0, .66, 0);
    this.map = { torso: r.torso, head: r.neck, armL: r.aL, armR: r.aR, legL: r.lL, legR: r.lR }; this.n = 0; this.tails = []; this.v = new THREE.Vector3();
  }
  begin() { this.n = 0; }
  // v: 보이는 상태 {key,x,z,yaw,st,t,mv,phase,sash,echo,glow,burn,flash,air,pose,scale,beat}
  draw(v) {
    if (this.n >= MAX) return; const i = this.n++, r = this.rig, s = Math.sin, c = Math.cos, PI = Math.PI;
    const R = (o, x = 0, y = 0, z = 0) => o.rotation.set(x, y, z);
    let y = v.y || 0, hipY = .44, lean = 0, roll = 0, spin = 0, flat = 1;
    const bt = v.beat || 0, bounce = Math.abs(s(bt * PI));
    R(r.torso); R(r.neck); R(r.lL); R(r.lR); r.neck.position.y = .86;
    // 기본: 오금질과 어깨춤
    hipY += -.05 + bounce * .06; const sh = s(bt * PI) * .12;
    R(r.aL, -.35 + sh, 0, .55 + bounce * .22); R(r.aR, -.35 - sh, 0, -.55 - bounce * .22); R(r.lL, -.1 + (1 - bounce) * -.18, 0, .06); R(r.lR, -.1 + (1 - bounce) * -.18, 0, -.06); r.neck.rotation.z = s(bt * PI * .5) * .06;
    const t = v.t, pose = v.pose;
    if (pose === 'sit') { hipY = .20 + bounce * .01; R(r.lL, -1.45, .5, 0); R(r.lR, -1.45, -.5, 0); R(r.aL, -.8, 0, .25); R(r.aR, -.8, 0, -.25); lean = .08; r.neck.rotation.x = v.nod || 0; }
    else if (pose === 'bow') { lean = .9 * (v.k || 0); R(r.aL, -.9, 0, .15); R(r.aR, -.9, 0, -.15); }
    else if (pose === 'arms') { R(r.aL, -2.6 + sh, 0, .7); R(r.aR, -2.6 - sh, 0, -.7); y += bounce * .22; }
    else switch (v.st) {
      case ST.free: case ST.wait: if (v.mv > .1) {
        const p = v.phase, a = Math.min(1, v.mv); hipY = .44 + Math.abs(s(p)) * .09 * a; R(r.lL, s(p) * .95 * a); R(r.lR, -s(p) * .95 * a); R(r.aL, -s(p) * .7 * a - .25, 0, .4); R(r.aR, s(p) * .7 * a - .25, 0, -.4); lean = .20 * a; r.neck.rotation.z = s(p) * .08; r.neck.rotation.x = -.1;
      } break;
      case ST.dash: { const u = Math.min(1, t / 13); lean = .95 * (1 - u * .6); hipY = .34; R(r.lL, .9); R(r.lR, -.7); R(r.aL, 1.2, 0, .3); R(r.aR, 1.2, 0, -.3); y = s(u * PI) * .12; break; }
      case ST.recv: { const u = Math.min(1, t / 4), k = t > 28 ? Math.max(0, 1 - (t - 28) / 8) : 1; hipY = .44 - .14 * u * k; lean = -.10 * u * k; R(r.lL, -.65 * k, 0, .28); R(r.lR, .45 * k, 0, -.28); R(r.aL, -1.75 * u * k - .2, -.35 * u, .25); R(r.aR, -1.45 * u * k - .2, .75 * u, -.35); r.torso.rotation.y = .2 * u * k; break; }
      case ST.recoil: { const u = Math.max(0, 1 - t / 24); lean = -.42 * u; hipY = .44 - .16 * u; R(r.lL, -.8 * u, 0, .2); R(r.lR, .5 * u, 0, -.2); R(r.aL, -1.5 * u - .3, 0, .5 + .4 * u); R(r.aR, -.5 * u - .3, 0, -.6 - .9 * u); r.neck.rotation.x = .25 * u; break; }
      case ST.strike: { // 자반뒤집기: 비스듬히 누워 한 바퀴
        const u = Math.min(1, t / 20), e = u < .4 ? u / .4 : 1, w = s(Math.min(1, u * 1.05) * PI); spin = (1 - Math.pow(1 - u, 2)) * PI * 2; roll = w * 1.05; y = w * .85; hipY = .44; R(r.lL, -.9 * w, 0, .5 * w); R(r.lR, .7 * w, 0, -.35 * w); R(r.aL, -1.6 * e, 0, 1.0); R(r.aR, -2.2 * w - .3, 0, -.9); break;
      }
      case ST.saved: { const w = v.air || 0; y = w * 2.6; spin = (v.spin || 0); roll = w * .8; R(r.aL, -2.2, 0, .8); R(r.aR, -2.2, 0, -.8); R(r.lL, -.8 * w); R(r.lR, .6 * w); break; }
      case ST.dead: { const u = Math.min(1, t / 26), e = 1 - Math.pow(1 - u, 3); lean = -e * 1.5; flat = 1 - .84 * e; y = .10 + s(u * PI) * .75 - .02 * e; hipY = .44 * (1 - e) + .02; roll = s(u * 9) * .4 * (1 - u); R(r.aL, -.3, 0, 1.25 * e); R(r.aR, -.3, 0, -1.25 * e); R(r.lL, 0, 0, .3 * e); R(r.lR, 0, 0, -.3 * e); break; }
    }
    const sc = v.scale || 1.12;
    r.root.position.set(v.x, y, v.z); r.root.rotation.set(0, v.yaw + spin, 0); r.root.scale.setScalar(sc);
    r.hip.position.y = hipY; r.hip.rotation.set(lean, 0, roll, 'YXZ'); r.hip.scale.set(1, 1, flat);
    r.root.updateMatrixWorld(true);
    const sash = v.sashC || (v.sashC = col(v.sash));
    for (const n of NAMES) { const p = this.parts[n]; this.map[n].matrixWorld.toArray(p.body.instanceMatrix.array, i * 16); const T = p.body.geometry.attributes.iTint.array, F = p.body.geometry.attributes.iFx.array; T[i * 4] = sash.r; T[i * 4 + 1] = sash.g; T[i * 4 + 2] = sash.b; T[i * 4 + 3] = v.echo || 0; F[i * 4] = v.glow || 0; F[i * 4 + 1] = v.burn || 0; F[i * 4 + 2] = 0; F[i * 4 + 3] = v.flash || 0; }
    // 상모 끈
    let tail = this.tails[i]; if (!tail) tail = this.tails[i] = this.rb.add({ len: 3.3, w: .15, w2: .11, grav: 3.2, drag: .955, thin: 0 });
    if (tail.key !== v.key) { tail.key = v.key; tail.fresh = true; }
    this.v.setFromMatrixPosition(r.tip.matrixWorld); tail.x = this.v.x; tail.y = this.v.y; tail.z = this.v.z; tail.on = (v.burn || 0) < .4;
    const strike = v.st === ST.strike && t < 18 || v.st === ST.saved && (v.air || 0) > .05, live = !v.echo;
    tail.len = 3.3; tail.color = live ? [.98, .95, .88] : [sash.r * .55 + .42, sash.g * .55 + .40, sash.b * .55 + .38]; tail.self = live ? .35 : .55; if (v.glow > .3) { tail.color = [1, .80, .32]; tail.self = 1; }
    // 돌 때는 끈이 원을 그린다
    const ph = v.yaw + spin * 1.0 + PI; tail.push = strike ? (q, k, dt) => { const a = ph - k * .24, rr = k * .22, tx = tail.x + s(a) * rr, tz = tail.z + c(a) * rr, ty = tail.y - .15 - k * .03; q.x += (tx - q.x) * .55; q.z += (tz - q.z) * .55; q.y += (ty - q.y) * .4; }
      : v.st === ST.free && v.mv < .1 && !pose || pose === 'arms' ? (q, k, dt) => { const a = bt * PI * .9 - k * .33, rr = Math.min(1.05, k * .13), g = Math.min(1, dt * 6); q.x += (tail.x + s(a) * rr - q.x) * g; q.z += (tail.z + c(a) * rr - q.z) * g; q.y += (tail.y + .1 - k * .075 - q.y) * g; } : null;
    if (tail.fresh) { tail.fresh = false; this.rb.reset(tail); }
    v.tipX = tail.x; v.tipY = tail.y; v.tipZ = tail.z;
  }
  end() {
    for (let i = this.n; i < this.tails.length; i++) { this.tails[i].on = false; this.tails[i].key = null; }
    for (const n of NAMES) { const p = this.parts[n]; for (const m of [...p.meshes, ...p.see]) m.count = this.n; p.body.instanceMatrix.needsUpdate = true; p.body.geometry.attributes.iTint.needsUpdate = true; p.body.geometry.attributes.iFx.needsUpdate = true; }
  }
}
