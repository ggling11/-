/* 시작 */
(async () => {
  const $ = id => document.getElementById(id); UI.init(); let paused = false, prev = 0;
  const fail = m => { $('load').textContent = m; };
  let ok = false; try { ok = GLR.init($('gl')); } catch (e) { console.error(e); } if (!ok) return fail('이 기기에서는 그림을 움직일 수 없다. 다른 브라우저로 열어 주세요.');
  FX.init($('fx')); const size = () => { const w = innerWidth, h = innerHeight; GLR.resize(w, h, window.__cap || 2); FX.resize(w, h); const s = getComputedStyle(document.documentElement); window.SAFE_T = parseFloat(s.getPropertyValue('--st')) || 0; window.SAFE_B = parseFloat(s.getPropertyValue('--sb')) || 0; }; size(); addEventListener('resize', size);
  let n = 0; const ids = Object.keys(ART); $('load').textContent = '눈을 뜨는 중 0 / 12';
  try { await Promise.all(ids.map(id => GLR.load(id).then(() => { $('load').textContent = `눈을 뜨는 중 ${++n} / ${ids.length}`; }))); } catch (e) { console.error(e); return fail('그림을 불러오지 못했다. 새로 고쳐 주세요.'); }
  try { await Promise.race([Promise.all(['Song Myung', 'East Sea Dokdo', 'Gowun Batang'].map(f => document.fonts.load(`20px "${f}"`, '맹목눈개안틈'))), new Promise(r => setTimeout(r, 1800))]); } catch (e) { /* 글꼴 없이도 된다 */ }
  $('load').remove(); IN.init($('stage'));
  IN.bind({ flick: a => { if (!paused && SC.cur && SC.cur.flick) SC.cur.flick(a); }, tap: () => { if (!paused) UI.onTap(); }, down: () => { SND.init(); if (SC.cur && SC.cur.down) SC.cur.down(); } });
  /* 멈춤과 설정 */
  const set = () => { const d = SAVE.d; document.querySelectorAll('[data-diff]').forEach(b => b.setAttribute('aria-pressed', b.dataset.diff === d.diff)); $('diffNote').textContent = DIFF[d.diff].note; [['sSound', 'sound'], ['sCalm', 'calm'], ['sVib', 'vib']].forEach(([i, k]) => $(i).setAttribute('aria-pressed', d[k])); SND.setOn(d.sound); };
  const pause = v => { paused = v; UI.show($('pause'), v); if (v) { set(); UI.show($('leave'), !!(SC.cur && SC.cur.duel)); SND.suspend(); $('resume').focus(); } else SND.resume(); };
  $('gear').onclick = () => { SND.init(); pause(true); }; $('resume').onclick = () => pause(false); $('leave').onclick = () => { pause(false); DUEL.abort(); };
  document.querySelectorAll('[data-diff]').forEach(b => b.onclick = () => { SAVE.d.diff = b.dataset.diff; SAVE.put(); set(); }); [['sSound', 'sound'], ['sCalm', 'calm'], ['sVib', 'vib']].forEach(([i, k]) => $(i).onclick = () => { SAVE.d[k] = !SAVE.d[k]; SAVE.put(); set(); });
  $('again').onclick = () => DUEL.retry(); $('flee').onclick = () => DUEL.abort();
  addEventListener('keydown', e => { if (e.code === 'Escape' && !$('gear').hidden) pause(!paused); if (e.code === 'Enter' && !$('dead').hidden && !e.repeat) { e.preventDefault(); DUEL.retry(); } });
  document.addEventListener('visibilitychange', () => { if (document.hidden && SC.cur && SC.cur.duel && DUEL.S && DUEL.S.mode === 'fight') pause(true); });
  set(); let slow = 0, seen = 0, cap = 2;
  function loop(ms) { requestAnimationFrame(loop); const dt = Math.min(.05, (ms - prev) / 1000 || .016); const raw = ms - prev; prev = ms; if (paused || !SC.cur || window.__manual) return; FX.step(dt, SAVE.d.calm); SC.cur.update(dt); SC.cur.draw(dt); SAVE.d.stats.time += dt;
    // 느린 기기에서는 그림 해상도를 한 단계씩 낮춘다
    if (raw < 200) { seen++; if (raw > 26) slow++; if (seen >= 90) { if (slow > 45 && cap > 1) { cap -= .5; window.__cap = cap; GLR.resize(innerWidth, innerHeight, cap); } seen = slow = 0; } } }
  requestAnimationFrame(loop); window.__bs = { SC, DUEL, SAVE, EYE, IN, UI, FX, GLR, SND, step(dt) { FX.step(dt, false); SC.cur.update(dt); }, draw() { SC.cur.draw(.016); } };
  SC.title();
})();
