// 규칙 검증: 핵심 규칙이 문장 그대로 동작하는지.
const assert = require('assert');
const { NH, E, C } = require('./bot.cjs');
let n = 0; const ok = (name, fn) => { fn(); n++; console.log('  ok  ' + name); };
const P = (keys) => keys.map(k => ({ key: k, hp: C.heroes[k].hp, max: C.heroes[k].hp }));
const mk = (heroes, enemies, o = {}) => E.createBattle(Object.assign({ id: 't', name: 't', hourStart: 9, graspIn: 9, heroes: heroes.map(h => h[1]), enemies: enemies.map(e => ({ k: e[0], pos: e[1] })) }, o), P(heroes.map(h => h[0])), o.relics || [], 5);
const H = (s, kind) => s.units.find(u => u.kind === kind);

ok('바늘이 닿은 아이가 움직인다', () => {
  const s = mk([['noeul', 3]], [['pend', 8]]); E.advance(s);
  assert.equal(s.phase, 'await'); assert.equal(s.hand, 3); assert.equal(E.unit(s, s.active).kind, 'noeul');
});
ok('시계 방향으로 걸으면 곧 한 번 더 움직인다', () => {
  const s = mk([['noeul', 3]], [['pend', 8]]); E.advance(s);
  E.act(s, { type: 'step', slot: 4 }); E.advance(s);
  assert.equal(s.hand, 4); assert.equal(s.phase, 'await'); assert.equal(s.tick, 4);
});
ok('거슬러 걸으면 이번 바퀴 차례는 끝난다', () => {
  const s = mk([['noeul', 3]], [['pend', 8]]); E.advance(s);
  E.act(s, { type: 'step', slot: 2 }); E.advance(s);
  assert.equal(s.hand, 2); assert.equal(s.rot, 2); assert.equal(s.tick, 14);
});
ok('밀려난 적이 막히면 서로 부딪힌다', () => {
  const s = mk([['noeul', 3]], [['cog', 4], ['pend', 5]]); E.advance(s);
  E.act(s, { type: 'strike', slot: 4 });
  assert.equal(H(s, 'cog').alive, false); assert.equal(H(s, 'pend').hp, 2); // 톱니는 3 피해 뒤 부딪혀 쓰러지고, 추도 1 피해
  const s2 = mk([['noeul', 3]], [['bell', 4], ['pend', 5]]); E.advance(s2);
  E.act(s2, { type: 'strike', slot: 4 });
  assert.equal(H(s2, 'bell').hp, 2); assert.equal(H(s2, 'pend').hp, 2); assert.equal(H(s2, 'bell').pos, 4);
});
ok('정각이면 아이의 피해가 2배, 기술 대기가 풀린다', () => {
  const s = mk([['noeul', 3]], [['bell', 4]], { hourStart: 3 }); E.advance(s);
  assert.ok(E.legal(s).hour);
  E.act(s, { type: 'strike', slot: 4 });
  assert.equal(s.units.find(u => u.kind === 'bell').alive, false);
});
ok('찰나는 쓰러뜨리면 파고들어 사슬을 잇는다', () => {
  const s = mk([['chalna', 2]], [['rust', 3], ['rust', 4], ['rust', 5], ['pend', 10]]); E.advance(s);
  E.act(s, { type: 'strike', slot: 3 }); E.advance(s); assert.equal(H(s, 'chalna').pos, 3); assert.equal(s.phase, 'await');
  E.act(s, { type: 'strike', slot: 4 }); E.advance(s); assert.equal(H(s, 'chalna').pos, 4);
  E.act(s, { type: 'strike', slot: 5 }); E.advance(s); assert.equal(H(s, 'chalna').pos, 5);
  assert.equal(s.stats.bestChain, 3); assert.equal(s.tick, 5);
});
ok('초승이 바늘 앞의 적과 자리를 바꾸면 그 적은 차례를 잃는다', () => {
  const s = mk([['choseung', 3]], [['pend', 5]]); E.advance(s);
  const before = s.log.filter(e => e.t === 'act' && e.kind === 'enemy').length;
  E.act(s, { type: 'skill', slot: 5 }); E.advance(s);
  assert.equal(H(s, 'choseung').pos, 5); assert.equal(H(s, 'pend').pos, 3);
  assert.equal(s.hand, 5); // 초승이 다시 움직인다
  assert.equal(s.log.filter(e => e.t === 'act' && e.kind === 'enemy').length, before);
});
ok('자투리의 칼은 바늘이 닿는 순간, 적이 움직이기 전에 떨어진다', () => {
  const s = mk([['jaturi', 2]], [['pend', 6], ['bell', 10]]); E.advance(s);
  E.act(s, { type: 'skill', slot: 6 }); E.advance(s);
  assert.equal(H(s, 'pend').alive, false);
  assert.equal(s.log.filter(e => e.t === 'act' && e.kind === 'enemy' && e.name === '똑').length, 0);
});
ok('새벽이 되감으면 뒤의 두 칸과 자신이 다시 움직인다', () => {
  const s = mk([['noeul', 4], ['saebyeok', 5]], [['bell', 9]]); E.advance(s);
  E.act(s, { type: 'wait' }); E.advance(s);
  assert.equal(E.unit(s, s.active).kind, 'saebyeok');
  E.act(s, { type: 'skill', slot: 5 }); E.advance(s);
  assert.equal(E.unit(s, s.active).kind, 'noeul'); assert.equal(s.hand, 4);
  E.act(s, { type: 'wait' }); E.advance(s);
  assert.equal(E.unit(s, s.active).kind, 'saebyeok'); assert.equal(H(s, 'saebyeok').cd, 2);
});
ok('되감아 XII를 다시 지나도 바퀴는 한 번만 센다', () => {
  const s = mk([['saebyeok', 1]], [['bell', 6]]);
  E.advance(s); E.act(s, { type: 'wait' }); E.advance(s); // 2바퀴째 1시
  assert.equal(s.rot, 2); const hour = s.hour;
  E.act(s, { type: 'skill', slot: 1 }); E.advance(s);
  assert.equal(s.rot, 2); assert.equal(s.hour, hour); assert.equal(s.hand, 1);
});
ok('달무리의 멈춤 살은 적의 다음 차례를 건너뛰게 한다', () => {
  const s = mk([['dalmuri', 2]], [['pend', 6]]); E.advance(s);
  E.act(s, { type: 'skill', slot: 6 }); E.advance(s);
  assert.equal(s.log.filter(e => e.t === 'skip').length, 1);
  assert.equal(s.log.filter(e => e.t === 'act' && e.kind === 'enemy').length, 0);
});
ok('톱니는 바늘을 타고 굴러와 부딪힌 아이를 간다', () => {
  const s = mk([['noeul', 8]], [['cog', 2]]); E.advance(s);
  assert.equal(H(s, 'cog').pos, 7); assert.equal(H(s, 'noeul').hp, 5); assert.equal(s.tick, 8);
});
ok('추는 그 자리에 선 적도 친다', () => {
  const s = mk([['noeul', 10]], [['pend', 2], ['rust', 5]]); E.advance(s);
  assert.equal(H(s, 'rust').alive, false);
});
ok('손아귀가 닫히면 바퀴마다 모두 1 피해', () => {
  const s = mk([['noeul', 6]], [['bell', 0]], { hourStart: 2, graspIn: 1 }); E.advance(s);
  E.act(s, { type: 'wait' }); E.advance(s);
  assert.ok(s.graspClosed); assert.equal(H(s, 'noeul').hp, 6);
});
ok('앞날 미리 보기는 실제와 같다', () => {
  const s = mk([['noeul', 3], ['chalna', 9]], [['cog', 11], ['pend', 0], ['rust', 5]]); E.advance(s);
  const th = E.threats(s);
  const c = E.clone(s); c.log = []; E.act(c, { type: 'wait' }); E.advance(c, { auto: true, maxTicks: 12 });
  const real = c.log.filter(e => e.t === 'hit' && e.kind !== 'grasp').map(e => e.slot + ':' + e.dmg).join();
  assert.equal(th.map(t => t.slot + ':' + t.dmg).join(), real); assert.ok(th.length > 0);
});
ok('왼손은 손가락이 셋 남으면 큰바늘을 붙잡는다', () => {
  const s = mk([['noeul', 5]], [['index', 11], ['middle', 0], ['pinky', 2]], { boss: true }); E.advance(s);
  E.act(s, { type: 'wait' }); E.advance(s);
  assert.ok(s.log.some(e => e.t === 'snag')); assert.equal(s.snag, 5);
  E.act(s, { type: 'wait' }); E.advance(s); // 붙잡힌 칸의 아이가 움직인 뒤 바늘이 세 칸 튕겨 돌아온다
  assert.ok(s.log.some(e => e.t === 'rewind' && e.why === 'snag')); assert.equal(s.hand, 5); assert.equal(s.phase, 'await');
});
ok('정각은 한 바퀴에 한 번만 울린다 (되감아도)', () => {
  const s = mk([['saebyeok', 5]], [['bell', 9]], { hourStart: 5 }); E.advance(s);
  assert.ok(E.legal(s).hour);
  E.act(s, { type: 'skill', slot: 5 }); E.advance(s);
  assert.equal(s.hand, 5); assert.equal(E.legal(s).hour, false); assert.equal(E.legal(s).skill.ready, true); // 정각에 썼으니 대기는 풀렸지만
  E.act(s, { type: 'skill', slot: 5 }); E.advance(s);
  assert.equal(E.legal(s).skill.ready, false); // 두 번째는 정각이 아니라 대기가 걸린다
});
console.log(n + '개 규칙 통과');
