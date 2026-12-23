// 어젯밤의 나 — 결정론적 전투 시뮬레이션.
// 화면/소리/DOM을 모른다. Node에서도 그대로 돈다 (test/balance.mjs).
//
// 핵심 규칙
//  1. 받기 성공 → 받은 사람 반대편에 틈이 열린다. 틈을 치면 합(금 1), 0.25초 안이면 완벽한 합(금 2).
//  2. 밤이 끝나면(죽거나 장단이 끝나면) 그 밤의 내가 기록으로 남아 다음 밤에 똑같이 춤춘다.
//  3. 보스는 기록이 있는 구간에서는 어젯밤과 똑같이 움직인다. 기록이 끊긴 뒤부터 살아 있는 나를 노린다.
//  4. 어젯밤 내가 죽은 자리에서 대신 받으면, 죽었어야 할 내가 살아나 틈을 친다(구함).
//  5. 보스의 움직임은 받기·합의 결과에 영향받지 않는다 → 기록이 절대 어긋나지 않는다.
import { ATTACKS, SHAPE, BOSSES, chartEnd } from './charts.js';

export const TPS = 60, ARENA = 11, GRACE = 2;
export const ST = { free: 0, dash: 1, recv: 2, recoil: 3, strike: 4, dead: 5, saved: 6, gone: 7, wait: 8 };

export const BASE = {
  speed: 6.4,
  dash: 13, dashSpeed: 15.5, dashIF: 11, dashCD: 13,
  recvWin: 18, exactWin: 8, recvTail: 13,
  recoilExact: 24, recoilNorm: 38,
  gapExact: 70, gapNorm: 48, perfect: 15,
  strikeHit: 8, strikeEnd: 22, reach: 2.2, lunge: 3.0, gapArc: 1.45,
  extraLife: 0, rescueBonus: 0, chainBonus: 0, sheets: 0, buffer: 9,
};

const TAU = Math.PI * 2;
export const wrap = a => { a = (a + Math.PI) % TAU; if (a < 0) a += TAU; return a - Math.PI; };
const hyp = Math.hypot;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const yawTo = (ax, az, bx, bz) => Math.atan2(bx - ax, bz - az);
export const rng = seed => { let s = (seed * 2654435761) >>> 0 || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; };

class Rec {
  constructor() { this.x = []; this.z = []; this.yaw = []; this.st = []; this.t = []; this.ra = []; this.iff = []; }
  push(b) { this.x.push(b.x); this.z.push(b.z); this.yaw.push(b.yaw); this.st.push(b.st); this.t.push(b.t); this.ra.push(b.ra); this.iff.push(b.iff); }
  get n() { return this.x.length; }
}

const mkBody = (o) => ({
  x: 0, z: 0, yaw: Math.PI, st: ST.free, t: 0, ra: -1, iff: 0, cd: 0, vx: 0, vz: 0, dx: 0, dz: 1,
  live: true, seat: 0, night: 0, echo: -1, buf: { recv: 0, strike: 0, dash: 0 }, life: 0, ...o,
});

// 공격 하나가 덮는 자리. parts[k]는 따로 받아야 하는 구역.
export function attackParts(beat, aim) {
  const S = SHAPE;
  switch (beat.type) {
    case 'slam': return [{ k: 'circle', x: aim.x, z: aim.z, r: S.slamR }];
    case 'sweep': return [{ k: 'fan', x: aim.bx, z: aim.bz, r: S.sweepR, yaw: aim.yaw, a: S.sweepA }];
    case 'charge': return [{ k: 'line', x: aim.bx, z: aim.bz, x2: aim.x + Math.sin(aim.yaw) * 1.4, z2: aim.z + Math.cos(aim.yaw) * 1.4, w: S.chargeW }];
    case 'shade': return [{ k: 'circle', x: aim.bx, z: aim.bz, r: S.shadeR }];
    case 'triple': return [{ k: 'circle', x: aim.bx, z: aim.bz, r: S.tripleR }];
    case 'cross': return [0, 1].map(i => {
      const y = aim.yaw + i * Math.PI / 2, sx = Math.sin(y) * 14, cz = Math.cos(y) * 14;
      return { k: 'line', x: aim.bx - sx, z: aim.bz - cz, x2: aim.bx + sx, z2: aim.bz + cz, w: S.crossW };
    });
    case 'rain': return aim.spots.map(p => ({ k: 'circle', x: p.x, z: p.z, r: S.rainR }));
    case 'double': return [
      { k: 'circle', x: aim.x, z: aim.z, r: S.doubleR },
      { k: 'circle', x: 2 * aim.bx - aim.x, z: 2 * aim.bz - aim.z, r: S.doubleR }];
  }
  return [];
}
export function inPart(p, x, z, pad = 0.25) {
  if (p.k === 'circle') return hyp(x - p.x, z - p.z) <= p.r + pad;
  if (p.k === 'fan') {
    const d = hyp(x - p.x, z - p.z);
    return d <= p.r + pad && (d < 1.4 || Math.abs(wrap(yawTo(p.x, p.z, x, z) - p.yaw)) <= p.a);
  }
  const dx = p.x2 - p.x, dz = p.z2 - p.z, L = dx * dx + dz * dz || 1;
  const u = clamp(((x - p.x) * dx + (z - p.z) * dz) / L, 0, 1);
  return hyp(x - p.x - dx * u, z - p.z - dz * u) <= p.w + pad;
}

// 밤마다 서는 자리가 조금씩 옆으로 밀린다 → 시작할 때 어젯밤의 나들이 한 줄로 선다
const slot = k => (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 1.35;

export const NOINPUT = { mx: 0, mz: 0, recv: false, strike: false, dash: false };

export class Stage {
  constructor({ boss = 0, mods = {}, duo = false, needMul = 1, finale = false } = {}) {
    this.def = BOSSES[boss]; this.bossIndex = boss; this.duo = duo;
    this.m = { ...BASE };
    for (const k in mods) this.m[k] = (this.m[k] || 0) + mods[k];
    this.need = Math.round(this.def.need * needMul * (duo ? 1.5 : 1));
    this.sheets = this.def.sheets + this.m.sheets;
    this.echoes = []; this.track = { x: [], z: [], yaw: [] }; this.aims = [];
    this.end = chartEnd(this.def); this.night = 0; this.plan = []; this.finale = finale;
    if (finale) { this.def = { ...this.def, chart: [{ i: 0, type: 'slam', t: 330, delay: 0 }] }; this.need = 1; this.end = 560; }
    this.startNight();
  }
  get known() { return this.track.x.length; }

  startNight(dry = false) {
    if (!dry) this.night++;
    this.tick = 0; this.cracks = 0; this.gap = null; this.won = false; this.over = false; this.overT = 0; this.chain = 0;
    this.boss = { x: 0, z: 0, yaw: Math.PI * 0, beat: null, vx: 0, vz: 0 };
    this.beats = this.def.chart.map(b => ({ ...b, atk: this.finale ? { ...ATTACKS[b.type], windup: 150, lock: 44 } : ATTACKS[b.type], aim: this.aims[b.i] || null, done: false, sub: 0, recvs: [], subOk: 0, hap: 0, hapBy: -1, deaths: [], gap: null, saved: false }));
    this.bodies = this.echoes.map((e, i) => mkBody({ live: false, seat: e.seat, night: e.night, echo: i, rec: e.rec, end: e.end, cause: e.cause }));
    this.live = [];
    if (!dry) {
      for (let s = 0; s < (this.duo ? 2 : 1); s++) {
        const b = mkBody({ seat: s, night: this.night, x: slot(this.duo ? (this.night - 1) * 2 + s : this.night - 1), z: this.duo ? 6.6 : 6.4, yaw: Math.PI, life: this.m.extraLife, rec: new Rec(), recvN: 0, hapN: 0 });
        this.live.push(b); this.bodies.push(b);
      }
    }
    this.focus = 0; this.ev = [];
  }

  emit(type, o = {}) { this.ev.push({ type, tick: this.tick, ...o }); }

  // 한 틱. inputs[seat] = {mx,mz,recv,strike,dash} (recv/strike/dash는 눌린 순간만 true)
  step(inputs = []) {
    this.ev = [];
    if (this.over) { this.overT++; this.tickDead(); return this.ev; }
    this.stepBoss();
    for (const b of this.bodies) b.live ? this.stepLive(b, inputs[b.seat] || NOINPUT) : this.stepEcho(b);
    // 기록은 충돌보다 먼저 남긴다. 뒤에 남기면 받는 순간의 자세가 반동으로 덮여 어젯밤의 내가 받지 못한다
    for (const b of this.live) if (b.st !== ST.dead) b.rec.push(b);
    for (const bt of this.beats) if (!bt.done && this.tick === bt.t + GRACE + (bt.atk.subs ? bt.atk.subs[bt.sub] : 0)) this.impact(bt);
    if (this.gap && this.tick - this.gap.t0 > this.gap.dur) { if (!this.gap.used) this.emit('gapMiss', { gap: this.gap }); this.gap = null; }
    for (const b of this.bodies) {
      if (b.st === ST.strike && b.t === this.m.strikeHit) this.strikeHit(b);
      if (b.st === ST.saved) this.stepSaved(b);
    }
    if (!this.dry && this.tick >= this.known) {
      this.track.x.push(this.boss.x); this.track.z.push(this.boss.z); this.track.yaw.push(this.boss.yaw);
    }
    const alive = this.live.some(b => b.st !== ST.dead);
    if (this.won) { this.over = true; }
    else if (!this.dry && !alive) { this.over = true; this.emit('nightEnd', { cause: 'dead' }); }
    else if (this.tick >= this.end) { this.over = true; if (!this.dry) this.emit('nightEnd', { cause: 'dawn' }); }
    this.tick++;
    return this.ev;
  }
  tickDead() { for (const b of this.bodies) if (b.st === ST.dead || b.st === ST.saved) b.t++; }

  // ── 보스 ──
  target() {
    const L = this.live.filter(b => b.st !== ST.dead);
    if (!L.length) return null;
    return L.find(b => b.seat === this.focus) || L[0];
  }
  stepBoss() {
    const B = this.boss, T = this.tick;
    const bt = this.beats.find(b => !b.done && T >= b.t - b.atk.windup - b.delay);
    if (bt && B.beat !== bt) { B.beat = bt; this.emit('windup', { beat: bt }); }
    if (!bt && B.beat && T > B.beat.t + 40) B.beat = null;
    const lockT = bt ? bt.t - bt.atk.lock : 0;
    if (T < this.known) {
      B.x = this.track.x[T]; B.z = this.track.z[T]; B.yaw = this.track.yaw[T];
      if (bt && !bt.aim && T >= lockT) bt.aim = this.aims[bt.i];
      return;
    }
    if (this.dry) return;
    const tg = this.target(); if (!tg) return;
    const d = hyp(tg.x - B.x, tg.z - B.z), want = yawTo(B.x, B.z, tg.x, tg.z);
    const turn = (rate) => { const dy = wrap(want - B.yaw); B.yaw = wrap(B.yaw + clamp(dy, -rate, rate)); };
    const walk = (sp, keep) => { if (d > keep) { const s = Math.min(sp / TPS, d - keep); B.x += (tg.x - B.x) / d * s; B.z += (tg.z - B.z) / d * s; } };
    if (!bt) {
      const last = this.beats.filter(b => b.done).pop();
      const rest = last ? T - (last.t + (last.atk.subs ? 64 : 0)) : 999;
      if (rest > 48) { turn(0.09); walk(this.def.speed, 3.2); }
    } else if (T < lockT) {
      turn(0.12); walk(bt.type === 'charge' ? 0 : this.def.speed * 0.45, 2.7);
    } else if (!bt.aim) {
      bt.aim = this.makeAim(bt, tg); this.aims[bt.i] = bt.aim; B.yaw = bt.aim.yaw;
      this.emit('lock', { beat: bt });
    } else if (bt.type === 'charge' && T > bt.t - 9 && T <= bt.t) {
      const u = (T - (bt.t - 9)) / 9, e = u * u;
      B.x = bt.aim.bx + (bt.aim.ex - bt.aim.bx) * e; B.z = bt.aim.bz + (bt.aim.ez - bt.aim.bz) * e;
    }
    const r = hyp(B.x, B.z); if (r > ARENA - 2) { B.x *= (ARENA - 2) / r; B.z *= (ARENA - 2) / r; }
  }
  makeAim(bt, tg) {
    const B = this.boss; let yaw = yawTo(B.x, B.z, tg.x, tg.z), d = hyp(tg.x - B.x, tg.z - B.z);
    if (d < 0.01) yaw = B.yaw;
    const a = { bx: B.x, bz: B.z, x: tg.x, z: tg.z, yaw };
    const at = k => { a.x = B.x + Math.sin(yaw) * k; a.z = B.z + Math.cos(yaw) * k; };
    if (bt.type === 'slam') at(clamp(d, 1.6, 5.4));
    if (bt.type === 'double') at(clamp(d, 2.6, 4.2));
    if (bt.type === 'charge') {
      at(clamp(d, 2.5, 13));
      const L = hyp(a.x - B.x, a.z - B.z), k = Math.max(0, L - 1.9);
      a.ex = B.x + Math.sin(yaw) * k; a.ez = B.z + Math.cos(yaw) * k;
    }
    if (bt.type === 'rain') {
      const R = rng(this.bossIndex * 101 + bt.i * 7 + 3);
      a.spots = [{ x: tg.x, z: tg.z }];
      for (const b of this.live) if (b !== tg && b.st !== ST.dead) a.spots.push({ x: b.x, z: b.z });
      for (let i = 0; i < 7; i++) { const y = i / 7 * TAU + R() * 0.8, k = 2.5 + R() * 7; a.spots.push({ x: Math.sin(y) * k, z: Math.cos(y) * k }); }
    }
    return a;
  }

  // ── 살아 있는 나 ──
  stepLive(b, inp) {
    if (b.st === ST.dead) { b.t++; return; }
    const m = this.m, B = this.boss;
    b.t++; if (b.cd > 0) b.cd--; if (b.iff > 0) b.iff--;
    for (const k of ['recv', 'strike', 'dash']) { if (inp[k]) b.buf[k] = m.buffer; else if (b.buf[k] > 0) b.buf[k]--; }
    let L = hyp(inp.mx, inp.mz), mx = inp.mx, mz = inp.mz; if (L > 1) { mx /= L; mz /= L; L = 1; }
    const canAct = b.st === ST.free || (b.st === ST.strike && b.t > m.strikeHit + 3) || (b.st === ST.recv && b.t > m.recvWin + 4);
    if (canAct) {
      if (b.buf.recv > 0 && b.st !== ST.recv) { b.buf.recv = 0; b.st = ST.recv; b.t = 0; b.ra = 0; if (hyp(B.x - b.x, B.z - b.z) < 9) b.yaw = yawTo(b.x, b.z, B.x, B.z); this.emit('recvStart', { body: b }); }
      else if (b.buf.dash > 0 && b.cd <= 0) {
        b.buf.dash = 0; b.st = ST.dash; b.t = 0; b.ra = -1; b.iff = m.dashIF;
        if (L > 0.2) { b.dx = mx / L; b.dz = mz / L; } else { b.dx = Math.sin(b.yaw); b.dz = Math.cos(b.yaw); }
        b.yaw = Math.atan2(b.dx, b.dz); this.emit('dash', { body: b });
      } else if (b.buf.strike > 0 && b.st !== ST.strike) {
        b.buf.strike = 0; b.st = ST.strike; b.t = 0; b.ra = -1;
        const d = hyp(B.x - b.x, B.z - b.z);
        if (d < this.def.radius + m.reach + m.lunge + 0.8) { b.yaw = yawTo(b.x, b.z, B.x, B.z); b.ls = clamp(d - this.def.radius - 0.9, 0, m.lunge) / m.strikeHit; }
        else { if (L > 0.2) b.yaw = Math.atan2(mx, mz); b.ls = 0.16; }
        this.emit('strikeStart', { body: b });
      }
    }
    switch (b.st) {
      case ST.free:
        b.x += mx * m.speed / TPS; b.z += mz * m.speed / TPS;
        if (L > 0.15) { const w = Math.atan2(mx, mz); b.yaw = wrap(b.yaw + clamp(wrap(w - b.yaw), -0.28, 0.28)); }
        b.mv = L; break;
      case ST.dash: {
        const sp = m.dashSpeed * (1 - 0.5 * b.t / m.dash) / TPS; b.x += b.dx * sp; b.z += b.dz * sp;
        if (b.t >= m.dash) { b.st = ST.free; b.t = 0; b.cd = m.dashCD; } break;
      }
      case ST.recv:
        b.ra = b.t <= m.recvWin ? b.t : -1;
        if (b.t >= m.recvWin + m.recvTail) { b.st = ST.free; b.t = 0; b.ra = -1; } break;
      case ST.recoil: {
        const k = Math.max(0, 1 - b.t / 12) * 0.13; b.x += b.kx * k; b.z += b.kz * k;
        if (b.t >= b.rl) { b.st = ST.free; b.t = 0; } break;
      }
      case ST.strike:
        if (b.t <= m.strikeHit) { b.x += Math.sin(b.yaw) * b.ls; b.z += Math.cos(b.yaw) * b.ls; }
        if (b.t >= m.strikeEnd) { b.st = ST.free; b.t = 0; } break;
    }
    const r = hyp(b.x, b.z); if (r > ARENA) { b.x *= ARENA / r; b.z *= ARENA / r; }
    const d = hyp(b.x - B.x, b.z - B.z), min = this.def.radius + 0.45;
    if (d < min) { const y = d > 0.01 ? Math.atan2(b.x - B.x, b.z - B.z) : b.yaw + Math.PI; b.x = B.x + Math.sin(y) * min; b.z = B.z + Math.cos(y) * min; }
  }

  stepEcho(b) {
    if (b.st === ST.saved || b.st === ST.gone) return;
    if (b.st === ST.dead) { b.t++; return; }
    const T = this.tick, r = b.rec;
    if (T > b.end) { if (b.cause) { b.st = ST.dead; b.t = 0; } else { b.st = ST.gone; b.t = 0; } return; }
    b.x = r.x[T]; b.z = r.z[T]; b.yaw = r.yaw[T]; b.st = r.st[T] === ST.dead ? ST.free : r.st[T]; b.t = r.t[T]; b.ra = r.ra[T]; b.iff = r.iff[T];
  }

  // ── 충돌: 공격이 닿는 순간 ──
  impact(bt) {
    const parts = attackParts(bt, bt.aim || (bt.aim = this.aims[bt.i])), m = this.m;
    if (!bt.aim) { bt.done = true; return; }
    const subs = bt.atk.subs, sub = bt.sub, last = !subs || sub === subs.length - 1;
    const active = this.bodies.filter(b => b.st !== ST.dead && b.st !== ST.gone && b.st !== ST.saved);
    const got = [];           // 구역마다 받은 사람
    const hit = new Set();
    for (const p of parts) {
      const inside = active.filter(b => inPart(p, b.x, b.z));
      let rc = null;
      if (bt.atk.block) for (const b of inside) if (b.st === ST.recv && b.ra >= 0 && (!rc || b.ra < rc.ra)) rc = b;
      got.push(rc);
      if (!rc) for (const b of inside) {
        // 어젯밤 여기서 죽은 나는 이 순간 다시 죽는다
        if (b.iff > 0) continue;
        hit.add(b);
      }
      if (rc) for (const b of inside) if (!b.live && this.diesHere(b, bt, sub)) { b.st = ST.saved; b.t = 0; b.savedAt = this.tick; b.wait = 200; b.sx = b.x; b.sz = b.z; bt.saved = true; b.savedBy = rc; this.emit('saved', { body: b, by: rc, beat: bt }); }
    }
    this.emit('impact', { beat: bt, parts, sub, received: got.some(Boolean), last });
    const seen = new Set();
    for (const rc of got) if (rc && !seen.has(rc)) {
      seen.add(rc);
      const exact = rc.ra <= m.exactWin;
      rc.exact = exact; bt.recvs.push({ body: rc, exact, sub, x: rc.x, z: rc.z, live: rc.live });
      if (rc.live) {
        rc.recvN++; rc.st = ST.recoil; rc.t = 0; rc.ra = -1; rc.rl = exact ? m.recoilExact : m.recoilNorm;
        const y = yawTo(this.boss.x, this.boss.z, rc.x, rc.z); rc.kx = Math.sin(y); rc.kz = Math.cos(y);
        if (subs) rc.rl = Math.min(rc.rl, exact ? 14 : 36);
      }
      this.emit('received', { body: rc, exact, beat: bt, sub });
    }
    for (const b of hit) if (b.live) this.kill(b, bt, sub);
      else if (this.diesHere(b, bt, sub)) { b.st = ST.dead; b.t = 0; this.emit('echoDead', { body: b, beat: bt }); bt.deaths.push({ echo: b.echo, x: b.x, z: b.z, sub }); }
    if (got.every(Boolean) && got.length) bt.subOk++;
    if (!last) { bt.sub++; return; }
    bt.done = true; this.boss.beat = bt;
    if (bt.atk.block && bt.subOk === (subs ? subs.length : 1)) {
      const rc = got[0], all = bt.type === 'double', exact = bt.recvs.some(r => r.exact);
      const g = { t0: this.tick, dur: exact ? m.gapExact : m.gapNorm, all, dir: yawTo(rc.x, rc.z, this.boss.x, this.boss.z), beat: bt, used: false, bonus: all || subs ? 1 : 0, by: rc, exact };
      this.gap = g; bt.gap = g; this.emit('gap', { gap: g });
      if (this.finale) { // 마지막 합: 저편에서 짝이 들어온다
        const a = g.dir, p = mkBody({ live: false, partner: true, st: ST.saved, x: this.boss.x + Math.sin(a) * 8, z: this.boss.z + Math.cos(a) * 8, wait: 200, rec: new Rec(), end: 9e9 });
        p.sx = p.x; p.sz = p.z; this.bodies.push(p); this.emit('partner', { body: p });
      }
    }
    if (this.duo) { this.focus = 1 - this.focus; }
  }
  // 이 기록이 바로 이 박에 죽은 기록인가
  diesHere(b, bt, sub) { return !!b.cause && b.cause.beat === bt.i && b.cause.sub === sub; }

  kill(b, bt, sub) {
    if (b.life > 0) { b.life--; b.iff = 50; this.emit('tear', { body: b }); return; }
    b.st = ST.dead; b.t = 0; b.cause = { beat: bt.i, type: bt.type, sub, block: bt.atk.block }; b.endT = this.tick;
    this.emit('dead', { body: b, beat: bt });
  }

  stepSaved(b) {
    b.t++;
    const g = this.gap, B = this.boss;
    if (!b.leap) {
      if (g && !g.used) { b.leap = this.tick; b.lx = b.x; b.lz = b.z; b.gdir = g.all ? yawTo(b.x, b.z, B.x, B.z) : g.dir; b.t = 0; this.emit('leap', { body: b }); }
      else if (b.t > b.wait) { b.st = ST.gone; b.t = 0; }
      return;
    }
    const R = this.def.radius + 1.0, tx = B.x + Math.sin(b.gdir) * R, tz = B.z + Math.cos(b.gdir) * R;
    const u = clamp((this.tick - b.leap) / 11, 0, 1);
    b.x = b.lx + (tx - b.lx) * u; b.z = b.lz + (tz - b.lz) * u; b.yaw = yawTo(b.x, b.z, B.x, B.z); b.air = Math.sin(u * Math.PI);
    if (this.tick - b.leap === 11 && this.gap && !this.gap.used) this.doHap(b, true);
    if (this.tick - b.leap > 60) { b.st = ST.gone; b.t = 0; }
  }

  // ── 치기 ──
  strikeHit(b) {
    const B = this.boss, m = this.m, d = hyp(b.x - B.x, b.z - B.z);
    if (d > this.def.radius + m.reach) { if (b.live) this.emit('whiff', { body: b }); return; }
    const g = this.gap, side = yawTo(B.x, B.z, b.x, b.z);
    if (g && !g.used && (g.all || Math.abs(wrap(side - g.dir)) <= m.gapArc)) return this.doHap(b, false);
    let why = 'closed';
    if (g && g.used) why = 'used';
    else if (g) why = 'side';
    else { const nx = this.beats.find(x => !x.done); if (nx && nx.atk.block && nx.t + GRACE - this.tick <= 14 && nx.t + GRACE - this.tick >= 0) why = 'early'; }
    if (b.live) this.emit('clink', { body: b, why, early: why === 'early' ? this.beats.find(x => !x.done).t + GRACE - this.tick : 0 });
  }
  doHap(b, saved) {
    const g = this.gap, m = this.m, late = this.tick - g.t0, perfect = saved || late <= m.perfect;
    g.used = true; this.chain = perfect ? this.chain + 1 : 0;
    let v = (perfect ? 2 : 1) + g.bonus + (saved ? m.rescueBonus : 0) + (perfect && m.chainBonus && this.chain % 3 === 0 ? m.chainBonus : 0);
    g.beat.hap = v; g.beat.hapBy = b.echo; g.beat.hapLive = b.live; g.beat.perfect = perfect; g.beat.hapSaved = saved;
    if (b.live) { b.hapN++; if (this.duo) this.focus = b.seat; }
    this.cracks += v;
    this.emit('hap', { body: b, by: g.by, perfect, value: v, late, saved, beat: g.beat, dir: g.all ? yawTo(this.boss.x, this.boss.z, b.x, b.z) : g.dir });
    if (this.cracks >= this.need && !this.won && !this.dry) { this.won = true; this.emit('break', { body: b }); }
  }

  // ── 밤을 접고 기록으로 남긴다 ──
  commitNight(free = false) {
    for (const b of this.live) {
      const end = b.cause ? b.endT : b.rec.n - 1;
      this.echoes.push({ seat: b.seat, night: this.night, rec: b.rec, end, cause: b.cause || null, recvN: b.recvN, hapN: b.hapN });
    }
    if (!free) this.sheets--;
    this.plan = this.dryRun();
  }
  // 밤을 스스로 접는다 (여기까지의 내가 남는다)
  fold() { if (!this.over) { this.over = true; this.emit('nightEnd', { cause: 'fold' }); return this.ev; } return []; }
  // 되감기용: 어느 순간의 모든 나와 보스
  poseAt(T) {
    const bodies = []; for (const e of this.echoes) { const r = e.rec, i = Math.min(T, e.end); const dead = T > e.end; if (dead && !e.cause) continue; bodies.push({ x: r.x[i], z: r.z[i], yaw: r.yaw[i], st: dead ? ST.dead : r.st[i], t: dead ? T - e.end : r.t[i], night: e.night, seat: e.seat, live: false }); }
    const k = Math.min(T, this.known - 1), bt = this.def.chart.find(b => T >= b.t - ATTACKS[b.type].windup - b.delay && T < b.t + 40);
    return { bodies, boss: { x: this.track.x[k], z: this.track.z[k], yaw: this.track.yaw[k], beat: bt ? { ...bt, atk: ATTACKS[bt.type] } : null } };
  }
  // 살아 있는 내가 아무것도 안 하면 다음 밤이 어떻게 흘러가는가 → 두루마리와 바닥 표식의 근거
  dryRun() {
    const keep = this.night; this.dry = true; this.startNight(true);
    while (!this.over && this.tick < this.known) this.step();
    const plan = this.beats.map(bt => ({
      i: bt.i, type: bt.type, t: bt.t, known: bt.t + GRACE < this.known + 1 && !!bt.aim, seen: bt.t - bt.atk.windup < this.known, done: bt.done,
      recvs: bt.recvs.map(r => ({ echo: r.body.echo, x: r.x, z: r.z, exact: r.exact, sub: r.sub })),
      deaths: bt.deaths.slice(), hap: bt.hap, perfect: !!bt.perfect, hapBy: bt.hapBy, saved: bt.saved,
      gap: bt.gap && { dir: bt.gap.dir, all: bt.gap.all }, bx: bt.aim ? (bt.type === 'charge' ? bt.aim.ex : bt.aim.bx) : 0, bz: bt.aim ? (bt.type === 'charge' ? bt.aim.ez : bt.aim.bz) : 0, aim: bt.aim,
    }));
    plan.cracks = this.cracks;
    this.dry = false; this.night = keep; return plan;
  }
}
