// 배우기: 본 게임과 똑같은 규칙(sim.js) 위에 장단과 '어젯밤의 나'만 미리 짜 넣는다.
import { Stage, ST, BASE, attackParts, inPart, wrap } from './sim.js';

const beats = (type, t0, gap, n) => Array.from({ length: n }, (_, i) => ({ i, type, t: t0 + i * gap, delay: 0 }));
const boss = (n, x, z, yaw) => ({ x: Array(n).fill(x), z: Array(n).fill(z), yaw: Array(n).fill(yaw) });
// 한자리에 서서 박마다 받는 나 (dies면 받지 못하고 죽는다)
function puppet(x, z, chart, end, dies) {
  const yaw = Math.atan2(-x, -z), r = { x: [], z: [], yaw: [], st: [], t: [], ra: [], iff: [] };
  for (let T = 0; T <= end; T++) {
    const bt = chart.find(b => T >= b.t - 8 && T < b.t + BASE.recoilExact); let st = ST.free, t = 0, ra = -1;
    if (bt && !dies) { if (T <= bt.t) { st = ST.recv; t = ra = T - bt.t + 8; } else { st = ST.recoil; t = T - bt.t; } }
    r.x.push(x); r.z.push(z); r.yaw.push(yaw); r.st.push(st); r.t.push(t); r.ra.push(ra); r.iff.push(0);
  }
  return { seat: 0, night: 1, rec: r, end: dies ? chart[0].t + BASE.late : end, cause: dies ? { beat: 0, type: chart[0].type, sub: 0, block: true } : null, recvN: 0, hapN: 0 };
}
const scripted = (type, x, z, chart, end, dies) => { const yaw = Math.atan2(x, z); return { chart, end, track: boss(end, 0, 0, yaw), aims: chart.map(() => ({ bx: 0, bz: 0, x, z, yaw })), echoes: [puppet(x, z, chart, end, dies)] }; };

export const LESSONS = [
  { k: 'walk', goal: 3, spots: [[-4.2, 3.4], [4.2, 3.4], [0, 1.2]], make: () => ({ chart: [], end: 7200, track: boss(7200, 0, -7.6, 0) }) },
  { k: 'recv', goal: 3, make: () => ({ chart: beats('slam', 210, 200, 30), end: 6400 }) },
  { k: 'strike', goal: 3, make: () => { const c = beats('slam', 300, 250, 14); return scripted('slam', -3.3, .8, c, 3800); }, mods: { gapExact: 60, gapNorm: 60 } },
  { k: 'rescue', goal: 1, make: () => { const c = beats('slam', 420, 200, 1); return scripted('slam', 3.4, 1.2, c, 760, true); } },
  { k: 'shade', goal: 2, make: () => ({ chart: beats('shade', 230, 210, 28), end: 6400 }) },
];
export const lessonStage = L => new Stage({ boss: 0, lesson: L.make(), mods: { extraLife: 9999, ...(L.mods || {}) } });

// 지금 누르면 되는 것. 처음 한 번은 이 순간에 시간이 멈춰서 기다려 준다
export function ripe(S, k) {
  const b = S.live[0]; if (!b || b.st !== ST.free) return null; const bt = S.beats.find(x => !x.done);
  if ((k === 'recv' || k === 'rescue') && bt?.aim && S.tick >= bt.t - 2 && !(bt.open && bt.open.got.every(Boolean)) && attackParts(bt, bt.aim).some(p => inPart(p, b.x, b.z, S.m.recvPad - .2))) return 'recv';
  const g = S.gap; if (k === 'strike' && g && !g.used && Math.hypot(b.x - S.boss.x, b.z - S.boss.z) < S.def.radius + S.m.reach + S.m.lunge - .5 && Math.abs(wrap(Math.atan2(b.x - S.boss.x, b.z - S.boss.z) - g.dir)) < S.m.gapArc - .1) return 'strike';
  return null;
}
