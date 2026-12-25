// 시험용 봇의 두뇌. 노드와 브라우저 양쪽에서 쓴다: makeBot(NH) → { best, actions }
(function (root) {
  function makeBot(NH) {
    const E = NH.E;
    const opt = { rc: true, hack: true }; // 시험에서 끄고 켤 수 있다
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
      v += ((f.ten || 0) - (before.ten || 0)) * 0.03; // 태엽은 아껴 둘 값이 있다
      return v;
    }
    function actions(s, depth) {
      const L = E.legal(s), out = [];
      L.strike.targets.forEach((t) => out.push({ type: 'strike', slot: t }));
      if (L.skill.ready) L.skill.targets.forEach((t) => out.push({ type: 'skill', slot: t }));
      L.step.targets.forEach((t) => out.push({ type: 'step', slot: t }));
      // 끊기: 태엽이 절반 넘게 감겼으면 같은 수를 '끊고 한 번 더'로도 둘 수 있다
      if (opt.rc && L.rc) out.slice().forEach((a) => out.push(Object.assign({ rc: true }, a)));
      // 해킹(S급): 차례를 쓰지 않으니 걸고 나서 둘 수까지 이어서 본다. 가지가 많아 첫 수에서만 따진다.
      if (opt.hack && L.hack && !depth) L.hack.forEach((h) => { if (h.ok) h.targets.forEach((t) => out.push({ type: 'hack', k: h.k, slot: t })); });
      out.push({ type: 'wait' });
      return out;
    }
    // 이어지는 수의 값은 그 수를 두기 직전 상태에서 잰 것이라, 앞 수가 이미 만든 차이를 더해 준다
    function rel(a, b) {
      const hpOf = (s, side) => s.units.filter((u) => u.side === side).reduce((x, u) => x + Math.max(0, u.hp), 0);
      const alive = (s, side) => s.units.filter((u) => u.side === side && u.alive).length;
      return (hpOf(a, 'enemy') - hpOf(b, 'enemy')) * 2 + (alive(a, 'enemy') - alive(b, 'enemy')) * 3 - (hpOf(a, 'hero') - hpOf(b, 'hero')) * 3 - (alive(a, 'hero') - alive(b, 'hero')) * 25 + ((b.ten || 0) - (a.ten || 0)) * 0.03;
    }
    function best(s, depth) {
      let bv = -1e9, ba = null;
      const me = s.active;
      for (const a of actions(s, depth || 0)) {
        const c = E.clone(s); c.log = [];
        E.act(c, a);
        const probe = E.clone(c); probe.log = [];
        E.advance(probe, { maxTicks: 3 });
        let v;
        // 자리를 바꿔 차례를 넘겼으면, 넘겨받은 아이가 가장 잘 두는 수까지 본다
        if (c.phase === 'await' && (c.active !== me || a.rc || a.type === 'hack') && (depth || 0) < 2) v = best(c, (depth || 0) + 1).v - 0.05 + rel(s, c);
        else if (probe.phase === 'await' && probe.active === me && (depth || 0) < 2) v = best(probe, (depth || 0) + 1).v - 0.05 + rel(s, probe);
        else { const f = E.clone(c); f.log = []; E.advance(f, { auto: true, maxTicks: 12 }); v = evalState(s, f); }
        if (a.type === 'wait') v -= 0.2;
        if (v > bv) { bv = v; ba = a; }
      }
      return { v: bv, a: ba };
    }
    return { best, actions, evalState, opt };
  }
  root.makeBot = makeBot;
  if (typeof module !== 'undefined' && module.exports) module.exports = makeBot;
})(typeof globalThis !== 'undefined' ? globalThis : this);
