// 구경하기에 쓸 봇의 실력과 씨앗을 고른다. 규칙 값(sim.js, charts.js, 노래)이 바뀌면 다시 돌리고 main.js의 WATCHERS에 옮긴다.
//   원하는 그림: 첫 밤에 일찍 죽고, 살아 있는 내가 죽은 나를 한 번은 구하고, 3~4밤 만에 이긴다.   node test/watchseed.mjs
import { Stage } from '../src/sim.js'; import { Bot } from '../src/bot.js'; import { SONGS, songFor } from '../src/story.js';
const songs = [], res = [];
for (let y = 0; y < 4; y++) {
  const mods = { extraLife: -1 }; for (const k of songs) for (const j in SONGS[k].mods) mods[j] = (mods[j] || 0) + SONGS[k].mods[j]; let best = null;
  for (const skill of [.1, .2, .3, .4, .5]) for (let seed = 1; seed <= 160; seed++) {
    const S = new Stage({ boss: y, mods }), b = new Bot(0, skill, seed); let ticks = 0, first = 0, saves = 0, big = 0, folds = 0;
    while (S.night <= 6) { while (!S.over) for (const e of S.step([b.think(S), b.think(S)])) { if (e.type === 'saved' && e.by.live) saves++; if (e.type === 'hap' && e.body?.live) big++; } ticks += S.tick; if (S.night === 1) first = S.live[0].cause ? S.tick : 0; if (S.won) break; S.commitNight(); if (S.sheets <= 0) break; S.startNight(); }
    if (!S.won || !first || !saves || S.night < 3 || S.night > 4) continue;
    const score = Math.abs(first / 60 - 9) + Math.abs(ticks / 60 - 55) * .25 - Math.min(saves, 2) * 3 - big * .2; if (!best || score < best.score) best = { score, skill, seed, nights: S.night, first: +(first / 60).toFixed(1), sec: +(ticks / 60).toFixed(0), saves, big, S };
  }
  if (!best) { console.log(y, '없음'); process.exit(1); } const S = best.S; S.commitNight(true); const saved = new Set(); for (const p of S.plan) if (p.saved) for (const e of S.echoes) if (e.cause?.beat === p.i) saved.add(e); for (const e of S.echoes) e.wasSaved = saved.has(e);
  const taken = new Set(songs); for (const e of [...S.echoes].reverse()) { const k = songFor(e, taken); if (k) { songs.push(k); break; } } delete best.S; console.log(y, JSON.stringify(best), '→', songs.at(-1)); res.push([best.skill, best.seed]);
}
console.log('WATCHERS =', JSON.stringify(res));
