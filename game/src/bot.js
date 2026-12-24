// 구경하기 모드와 밸런스 검사에 쓰는 봇. 사람처럼 판단이 틀리기도 한다.
import { ST, GRACE, ARENA, attackParts, inPart, rng, wrap } from './sim.js';

export class Bot {
  // skill 0~1: 받기 성공률·합 정확도
  constructor(seat = 0, skill = 0.75, seed = 1) { this.seat = seat; this.skill = skill; this.R = rng(seed + seat * 17); this.memo = {}; this.night = 0; }
  // 사람 흉내: 맞추려는 순간에서 앞뒤로 흔들린다. 서툴수록 크게 흔들리고(0.4 → 표준편차 0.15초) 가끔 아예 못 누른다
  gauss() { return Math.sqrt(-2 * Math.log(1 - this.R())) * Math.cos(6.28318 * this.R()); }
  roll(bt) {
    const k = bt.i; if (this.memo[k]) return this.memo[k];
    const s = this.skill, sd = 1.5 + (1 - s) * 12.5, miss = (1 - s) * .25;
    return this.memo[k] = {
      ok: [0, 1, 2].map(() => this.R() >= miss), off: [0, 1, 2].map(() => Math.round(-3 + this.gauss() * sd)),      // 받기: 닿는 순간(0) 기준, 음수면 미리
      hit: Math.round(5 + this.gauss() * sd * 1.2), side: this.R() < .5 ? 1 : -1, dodge: this.R() < .5 + .5 * s,       // 치기: 틈이 열리는 순간 기준
    };
  }
  think(S) {
    const b = S.live[this.seat], out = { mx: 0, mz: 0, recv: false, strike: false, dash: false };
    if (!b || b.st === ST.dead) return out;
    if (this.night !== S.night) { this.night = S.night; this.memo = {}; this.did = -1; }
    const B = S.boss, T = S.tick, m = S.m, late = m.late ?? GRACE;
    const go = (x, z, near = 0.25) => { const dx = x - b.x, dz = z - b.z, d = Math.hypot(dx, dz); if (d > near) { const k = Math.min(1, d); out.mx = dx / d * k; out.mz = dz / d * k; } return d; };
    const around = (x, z) => { // 보스를 뚫지 말고 돌아간다
      const a0 = Math.atan2(b.x - B.x, b.z - B.z), a1 = Math.atan2(x - B.x, z - B.z), da = wrap(a1 - a0), r1 = Math.hypot(x - B.x, z - B.z);
      if (Math.abs(da) > 0.7) { const a = a0 + Math.sign(da) * 0.6, r = Math.max(r1, S.def.radius + 1.8); return go(B.x + Math.sin(a) * r, B.z + Math.cos(a) * r, .05); }
      return go(x, z);
    };
    const bt = S.beats.find(x => !x.done);
    if (S.gap && !S.gap.used && S.gap.by !== b) {         // 열린 틈
      const g = S.gap, a = g.all ? Math.atan2(b.x - B.x, b.z - B.z) : g.dir;
      const side = Math.abs(wrap(Math.atan2(b.x - B.x, b.z - B.z) - a));
      if (side < 1.2 && Math.hypot(b.x - B.x, b.z - B.z) < S.def.radius + 4.5) { if (b.st === ST.free && T - g.t0 >= Math.max(0, this.roll(g.beat).hit - m.strikeHit)) out.strike = true; }
      else around(B.x + Math.sin(a) * (S.def.radius + 2), B.z + Math.cos(a) * (S.def.radius + 2));
      return out;
    }
    if (!bt) { go(B.x + 3, B.z + 3); return out; }
    const p = S.plan[bt.i], r = this.roll(bt), left = bt.t + (bt.atk.subs ? bt.atk.subs[bt.sub] : 0) - T;
    const parts = bt.aim ? attackParts(bt, bt.aim) : null;
    const danger = parts && parts.some(q => inPart(q, b.x, b.z, 0.5));
    const key = bt.i * 4 + bt.sub, recvNow = () => { if (r.ok[bt.sub] && -left >= r.off[bt.sub] && -left <= late && this.did !== key && (b.st === ST.free || b.st === ST.strike)) { out.recv = true; this.did = key; } };
    if (!bt.atk.block) {                                   // 그늘: 자리를 비우고, 늦으면 회피로 통과
      if (parts && danger) {
        let best = null, bd = 1e9;
        for (let i = 0; i < 24; i++) for (const k of [1.5, 3, 4.5, 6]) { const a = i / 24 * 6.283, x = b.x + Math.sin(a) * k, z = b.z + Math.cos(a) * k; if (Math.hypot(x, z) < ARENA && !parts.some(q => inPart(q, x, z, 0.6)) && k < bd) { bd = k; best = [x, z]; } }
        if (best && r.dodge) go(best[0], best[1], .05);
        if (left <= 6 && left > 0 && r.dodge) out.dash = true;
      } else if (!parts) go(B.x + Math.sin(b.yaw + 1) * 5, B.z + Math.cos(b.yaw + 1) * 5, 1);
      return out;
    }
    const known = p && p.known, other = known && p.recvs.length > 0;
    if (known && bt.type !== 'double' && bt.type !== 'triple') {
      if (other && !(p.hap >= 2)) {                        // 어젯밤의 내가 받는다 → 반대편에서 친다
        const R = S.def.radius + 2.2, x = p.bx + Math.sin(p.gap ? p.gap.dir : 0) * R, z = p.bz + Math.cos(p.gap ? p.gap.dir : 0) * R;
        const d = around(x, z); if (d < 2.2 && left <= m.strikeHit - r.hit && left > m.strikeHit - r.hit - 4 && b.st === ST.free) out.strike = true;
        return out;
      }
      if (!other && p.deaths.length) {                     // 어젯밤의 내가 죽는다 → 대신 받는다
        const d = p.deaths[0]; go(d.x, d.z, 0.5); if (danger) recvNow(); return out;
      }
      if (other) { go(B.x + Math.sin(B.yaw + 2.2) * 4.5, B.z + Math.cos(B.yaw + 2.2) * 4.5, .8); return out; }
    }
    if (known && bt.type === 'double' && p.aim) {
      const P = attackParts(bt, p.aim), covered = q => p.recvs.some(e => inPart(q, e.x, e.z)), need = P.find(q => !covered(q));
      if (need) { around(need.x, need.z); if (danger) recvNow(); return out; }
      if (!(p.hap >= 3)) { const a = p.aim.yaw + 1.57 * r.side, R = S.def.radius + 2.6; const d = around(p.bx + Math.sin(a) * R, p.bz + Math.cos(a) * R); if (d < 1.6 && left <= m.strikeHit - r.hit && left > m.strikeHit - r.hit - 4 && b.st === ST.free) out.strike = true; return out; }
    }
    if (known && bt.type === 'triple') {
      const have = new Set(p.recvs.map(e => e.sub));
      if (have.size === 3) { if (!(p.hap >= 3)) { const a = p.gap ? p.gap.dir : 0, R = S.def.radius + 2; around(p.bx + Math.sin(a) * R, p.bz + Math.cos(a) * R); } return out; }
      if (danger && !have.has(bt.sub)) recvNow(); else if (!danger) go(B.x, B.z, 4);
      return out;
    }
    // 아무도 모르는 박: 내가 받는다
    if (danger) recvNow();
    else if (!parts) { const d = Math.hypot(b.x - B.x, b.z - B.z); if (d > 4.4) go(B.x, B.z, 3.5); }
    return out;
  }
}
