// 시험용 봇의 두뇌. 노드와 브라우저 양쪽에서 쓴다: makeBot(NH) → { best, actions }
(function (root) {
  function makeBot(NH) {
    const E = NH.E;
    function evalState(before, f) {
      let v = 0;
      const hpOf = (s, side) => s.units.filter((u) => u.side === side).reduce((a, u) => a + Math.max(0, u.hp), 0);
      const alive = (s, side) => s.units.filter((u) => u.side === side && u.alive).length;
      v += (hpOf(before, 'enemy') - hpOf(f, 'enemy')) * 2;
      v += (alive(before, 'enemy') - alive(f, 'enemy')) * 3;
      v -= (hpOf(before, 'hero') - hpOf(f, 'hero')) * 3;
      v -= (alive(before, 'hero') - alive(f, 'hero')) * 25;
      if (f.phase === 'won') v += 100;
      if (f.phase === 'lost') v -= 500;
      E.heroes(f).forEach((h) => {
        const o = E.unitAt(f, h.pos + 1); if (o && o.side === 'enemy') v += 0.6;
        const d = Math.min.apply(null, E.enemies(f).map((e) => E.dist(e.pos, h.pos)).concat([9])); v -= d * 0.15;
      });
      v += f.marks.length * 2;
      return v;
    }
    function actions(s) {
      const L = E.legal(s), out = [];
      L.strike.targets.forEach((t) => out.push({ type: 'strike', slot: t }));
      if (L.skill.ready) L.skill.targets.forEach((t) => out.push({ type: 'skill', slot: t }));
      L.step.targets.forEach((t) => out.push({ type: 'step', slot: t }));
      out.push({ type: 'wait' });
      return out;
    }
    function best(s, depth) {
      let bv = -1e9, ba = null;
      const me = s.active;
      for (const a of actions(s)) {
        const c = E.clone(s); c.log = [];
        E.act(c, a);
        const probe = E.clone(c); probe.log = [];
        E.advance(probe, { maxTicks: 3 });
        let v;
        // 자리를 바꿔 차례를 넘겼으면, 넘겨받은 아이가 가장 잘 두는 수까지 본다
        if (c.phase === 'await' && c.active !== me && (depth || 0) < 2) v = best(c, (depth || 0) + 1).v - 0.05;
        else if (probe.phase === 'await' && probe.active === me && (depth || 0) < 2) v = best(probe, (depth || 0) + 1).v - 0.05;
        else { const f = E.clone(c); f.log = []; E.advance(f, { auto: true, maxTicks: 12 }); v = evalState(s, f); }
        if (a.type === 'wait') v -= 0.2;
        if (v > bv) { bv = v; ba = a; }
      }
      return { v: bv, a: ba };
    }
    return { best, actions, evalState };
  }
  root.makeBot = makeBot;
  if (typeof module !== 'undefined' && module.exports) module.exports = makeBot;
})(typeof globalThis !== 'undefined' ? globalThis : this);
