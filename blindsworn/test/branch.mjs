// 결말 분기: 루치아를 실제로 끝낸 뒤 무엇으로 이어지는가. 그리고 벤 자리도 다시 앉아 들을 수 있는가
import { open } from './lib.mjs';
const ids = ['joachim', 'sibyl', 'berka', 'cedric', 'konrad', 'eleonore', 'lisette', 'laszlo', 'grete', 'nebel'], mk = n => Object.fromEntries(ids.map((k, i) => [k, i < n ? 'cut' : 'heard']));
const C = [['모두 듣고 루치아도 듣기', 0, true, 'hub'], ['모두 듣고 루치아만 베기', 0, false, '눈감은 자'], ['셋 베고 루치아도 베기', 3, false, '내려다보는 자'], ['여섯 베고 루치아 듣기', 6, true, '내려다보는 자']];
let bad = 0; const run = async ([name, n, hear, want]) => {
  const g = await open({ save: { seats: mk(n) } }), p = g.p; await p.evaluate(() => { __bs.SC.duel('lucia', true); const S = __bs.DUEL.S; S.heard = [true, true, true]; S.phase = 2; S.hp = 0; S.act = { type: 'open', end: 0, i: 5 }; }); await p.waitForFunction(() => __bs.DUEL.S.mode === 'final' && __bs.DUEL.S.final > 1, null, { timeout: 30000 });
  if (hear) { await p.mouse.move(195, 420); await p.mouse.down(); await p.waitForFunction(() => __bs.DUEL.S.mode === 'listen', null, { timeout: 15000 }); await p.mouse.up(); } else await p.evaluate(() => __bs.DUEL.flick(-.5));
  let got = null; for (let i = 0; i < 170 && !got; i++) { got = await p.evaluate(() => !document.querySelector('#hub').hidden ? 'hub' : !document.querySelector('#end').hidden ? document.querySelector('#end h2').textContent : null); if (!got) { await p.mouse.click(195, 300); await p.waitForTimeout(300); } }
  let sq = ''; if (got === 'hub') sq = await p.evaluate(() => document.querySelector('#sit').disabled + ' ' + document.querySelector('#hubLine').textContent); if (got !== want || g.errors.length) bad = 1; console.log(got === want ? '맞음' : '틀림', name, '→', got, sq, g.errors.join()); await g.b.close();
};
await Promise.all(C.map(c => run(c).catch(e => { bad = 1; console.log('실패', c[0], e.message.split('\n')[0]); }))); process.exit(bad);
