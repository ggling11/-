/* 페이지 안에서 도는 봇. 사람 흉내: 반응 오차 sd(초), 방향 실수 확률 miss */
window.runBot = (id, { sd = .045, miss = .03, listen = true, seats = {}, diff = 'normal', limit = 400, lag = 0 } = {}) => {
  const { DUEL, SAVE, EYE, IN, UI } = window.__bs, dt = 1 / 60, gauss = () => (Math.random() + Math.random() + Math.random() - 1.5) * 1.15; SAVE.d.seats = seats; SAVE.d.diff = diff; SAVE.d.tut = true; DUEL.start(id, true); const S0 = DUEL.S;
  let T = 0, aim = new Map(), nextCut = 0, hits = 0, last = DUEL.S.candles, deaths = 0, phrases = 0, opens = 0, prev = '', causes = {}; const press = v => { if (v && !IN.S.down) { IN.S.down = true; IN.S.t0 = -1e9; } if (!v) IN.S.down = false; };
  while (T < limit) {
    const S = DUEL.S; T += dt; if (S.mode === 'dead') { deaths++; DUEL.retry(); last = DUEL.S.candles; press(false); aim.clear(); continue; } if (S.mode !== 'fight') break; const a = S.act || {}; if (a.type !== prev) { prev = a.type; if (a.type === 'phrase') phrases++; if (a.type === 'open') opens++; }
    const n = DUEL.nextS(), half = S.strikes.find(s => s.st === 'half'); let close = false;
    if (a.type === 'open') { press(false); if (a.w && a.w.t > .22 && T > nextCut) { nextCut = T + .3 + Math.random() * .12; DUEL.flick(a.w.dir * Math.PI / 4 + gauss() * .25); } }
    else if (half) { if (!half.at) half.at = T + .12 + Math.random() * .08; if (T >= half.at) { DUEL.flick(half.left[0] * Math.PI / 4); half.at = T + .2; } }
    else if (n && n.dir != null) {
      if (!aim.has(n)) aim.set(n, { e: gauss() * sd * 2 + lag, wrong: Math.random() < miss }); const m = aim.get(n), left = n.t - S.t;
      if (n.kind === 'f') { if (!S.clear) close = left < .8 && left > .1; }
      else { const early = id === 'joachim' ? .36 : id === 'konrad' ? .22 : id === 'nebel' ? .7 : .85; if (!S.clear || (S.strikes.filter(s => s.st !== 'done').length > 1 && S.breath > .6 && !['konrad'].includes(id) && left > .5)) close = left < early && S.breath > .06; if (left <= m.e) { DUEL.flick((n.dir + (m.wrong ? 2 : 0)) * Math.PI / 4 + gauss() * .2); m.e = -9; close = false; } }
    }
    if (n && n.kind === 'c' && n.t - S.t < .55) close = true; if (n && n.kind === 'g' && n.t - S.t < .5) close = false; if (id === 'nebel' && S.near > .75) close = false; if (id === 'lucia' && S.glare > .62 && !(n && n.t - S.t < .4)) close = true;
    if (listen && a.type === 'talk' && !S.heard[a.i] && !(n && n.kind === 'g')) close = close || !(n && n.t - S.t < .25); press(close && a.type !== 'open'); window.__bs.FX.step(dt, false); DUEL.update(dt); if (DUEL.S.candles < last) { hits += last - DUEL.S.candles; } last = DUEL.S.candles;
  }
  const S = DUEL.S; press(false); return { id, mode: S.mode, sec: Math.round(T), phrases, opens, hits, deaths, gae: S.gae, heard: S.heard.filter(Boolean).length, hp: Math.round(S.hp) };
};
