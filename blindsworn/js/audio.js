/* 소리 — 파일 없이 전부 합성한다. 음악은 게임 시계를 따라가서, 눈을 감으면 느려지고 먹먹해진다. */
const SND = (() => {
  let ac, master, comp, sfx, mus, musLP, rev, revSend, noiseBuf, on = true, vol = .8, hb = 0;
  const now = () => ac ? ac.currentTime : 0;
  const mtof = m => 440 * Math.pow(2, (m - 69) / 12);
  function init() {
    if (ac) { if (ac.state !== 'running') ac.resume().catch(() => {}); return; }
    const C = window.AudioContext || window.webkitAudioContext; if (!C) return;
    try { ac = new C(); } catch (e) { return; }
    comp = ac.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 5; comp.attack.value = .004; comp.release.value = .18; comp.connect(ac.destination);
    master = ac.createGain(); master.gain.value = on ? vol : 0; master.connect(comp);
    sfx = ac.createGain(); sfx.gain.value = .9; sfx.connect(master);
    mus = ac.createGain(); mus.gain.value = .5; musLP = ac.createBiquadFilter(); musLP.type = 'lowpass'; musLP.frequency.value = 9000; musLP.Q.value = .6; mus.connect(musLP); musLP.connect(master);
    const n = ac.sampleRate; noiseBuf = ac.createBuffer(1, n, n); const d = noiseBuf.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    // 돌 예배당 울림
    const L = Math.floor(n * 2.8), ir = ac.createBuffer(2, L, n);
    for (let c = 0; c < 2; c++) { const x = ir.getChannelData(c); let lp = 0; for (let i = 0; i < L; i++) { const t = i / L, k = .55 - .45 * t; lp += ((Math.random() * 2 - 1) - lp) * k; x[i] = lp * Math.pow(1 - t, 2.6) * (i < 400 ? i / 400 : 1); } }
    rev = ac.createConvolver(); rev.buffer = ir; revSend = ac.createGain(); revSend.gain.value = .5; revSend.connect(rev); const rg = ac.createGain(); rg.gain.value = .9; rev.connect(rg); rg.connect(master); mus.connect(revSend);
    ac.resume().catch(() => {});
  }
  function out(v, t, a, d, dest, wet = 0, pan = 0) {
    const g = ac.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + a); g.gain.exponentialRampToValueAtTime(.0001, t + a + d);
    let n = g; if (pan && ac.createStereoPanner) { const p = ac.createStereoPanner(); p.pan.value = pan; g.connect(p); n = p; }
    n.connect(dest); if (wet) { const w = ac.createGain(); w.gain.value = wet; n.connect(w); w.connect(revSend); } return g;
  }
  function osc(type, f, t, dur, g, f2) { const o = ac.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + dur); o.connect(g); o.start(t); o.stop(t + dur + .05); return o; }
  function noise(t, dur, type, f, q, g, f2) { const s = ac.createBufferSource(); s.buffer = noiseBuf; s.loop = true; const b = ac.createBiquadFilter(); b.type = type; b.Q.value = q; b.frequency.setValueAtTime(f, t); if (f2) b.frequency.exponentialRampToValueAtTime(f2, t + dur); s.connect(b); b.connect(g); s.start(t, Math.random() * .8); s.stop(t + dur + .05); }
  const S = {
    bell(f = 220, v = .3, t = now()) { [[.5, .7, 5], [1, 1, 4], [1.19, .5, 3], [1.5, .35, 2.4], [2, .5, 2], [2.52, .3, 1.4], [3.01, .22, 1], [4.1, .15, .7]].forEach(([r, a, d]) => osc('sine', f * r, t, d, out(v * a * .5, t, .003, d, sfx, .7))); },
    clang(big, pan = 0, t = now()) {
      const b = big ? 1 : .55, f = big ? 610 : 820;
      [1, 1.51, 2.27, 2.94, 4.18, 5.43].forEach((r, i) => osc(i < 2 ? 'triangle' : 'sine', f * r * (1 + Math.random() * .01), t, (big ? 1.3 : .5) / (1 + i * .5), out(.16 * b / (1 + i * .35), t, .001, (big ? 1.3 : .45) / (1 + i * .5), sfx, .5, pan)));
      noise(t, .09, 'highpass', 3800, .7, out(.5 * b, t, .001, .08, sfx, .3, pan)); if (big) { osc('sine', 130, t, .3, out(.7, t, .002, .28, sfx, .2), 42); }
    },
    slash(pan = 0, v = 1, t = now()) { noise(t, .2, 'bandpass', 900, 1.1, out(.42 * v, t, .012, .17, sfx, .25, pan), 5200); },
    swing(pan = 0, t = now()) { noise(t, .26, 'bandpass', 2600, .9, out(.4, t, .05, .2, sfx, .2, pan), 500); },
    gash(pan = 0, t = now()) { noise(t, .28, 'lowpass', 3200, .8, out(.55, t, .002, .24, sfx, .35, pan), 260); osc('sawtooth', 190, t, .12, out(.16, t, .002, .11, sfx, .2, pan), 60); },
    hurt(t = now()) { osc('sine', 110, t, .5, out(.95, t, .002, .45, sfx, .25), 30); noise(t, .35, 'lowpass', 900, .7, out(.7, t, .002, .3, sfx, .3), 120); [233, 247].forEach(f => osc('sawtooth', f, t, .5, out(.07, t, .01, .45, sfx, .6), f * .7)); },
    glint(pan = 0, t = now()) { [2637, 3951, 5274].forEach((f, i) => osc('sine', f, t, .22, out(.07 / (1 + i), t, .002, .2, sfx, .6, pan))); },
    pluck(f, v = .1, pan = 0, t = now()) { osc('triangle', f, t, .3, out(v, t, .002, .28, sfx, .4, pan)); osc('sine', f * 2, t, .15, out(v * .4, t, .002, .13, sfx, .3, pan)); },
    close(t = now()) { noise(t, .2, 'lowpass', 900, .5, out(.2, t, .02, .17, sfx, .1), 90); osc('sine', 72, t, .3, out(.3, t, .01, .28, sfx), 40); },
    open(t = now()) { noise(t, .12, 'highpass', 1400, .5, out(.07, t, .004, .1, sfx, .2)); },
    heart(v = .5, t = now()) { [0, .19].forEach((d, i) => osc('sine', 62, t + d, .16, out(v * (i ? .7 : 1), t + d, .006, .15, sfx), 38)); },
    crack(t = now()) { for (let i = 0; i < 5; i++) noise(t + i * .018 * Math.random() * 3, .03, 'bandpass', 1800 + Math.random() * 3600, 4, out(.4, t + i * .02, .001, .04, sfx, .5)); osc('sine', 90, t, .6, out(.6, t, .002, .5, sfx, .4), 34); },
    whiff(t = now()) { noise(t, .16, 'bandpass', 1400, .8, out(.14, t, .02, .12, sfx, .1), 500); },
    page(t = now()) { noise(t, .1, 'highpass', 2400, .6, out(.05, t, .01, .08, sfx, .1)); },
    whisper(t = now()) { noise(t, .5, 'bandpass', 2300 + Math.random() * 900, 2.4, out(.055, t, .14, .34, sfx, .7, Math.random() * 1.2 - .6), 1300); },
    truth(t = now()) { S.bell(392, .16, t); S.bell(587, .1, t + .08); },
    burn(t = now()) { noise(t, .7, 'highpass', 2200, .5, out(.3, t, .05, .6, sfx, .4), 6000); },
    gasp(t = now()) { noise(t, .35, 'bandpass', 1100, 1.4, out(.22, t, .12, .2, sfx, .2), 2400); },
    snuff(t = now()) { noise(t, .3, 'lowpass', 2200, .5, out(.25, t, .01, .26, sfx, .4), 200); },
    die(t = now()) { osc('sine', 80, t, 2.2, out(.8, t, .01, 2, sfx, .6), 24); [146.8, 155.6, 220].forEach(f => osc('sawtooth', f, t, 2.4, out(.05, t, .3, 2, sfx, .9), f * .5)); },
    cutdown(t = now()) { S.slash(0, 1.6, t); S.gash(0, t + .03); osc('sine', 55, t, 1.8, out(.9, t, .003, 1.6, sfx, .4), 26); S.bell(147, .22, t + .1); },
    organ(f, dur = 1.6, v = .1, t = now(), dest = sfx) { [1, 2, 3, 4, 6].forEach((r, i) => { const g = ac.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v / (1 + i * .8), t + .03); g.gain.setValueAtTime(v / (1 + i * .8), t + dur); g.gain.linearRampToValueAtTime(0, t + dur + .12); g.connect(dest); const w = ac.createGain(); w.gain.value = .5; g.connect(w); w.connect(revSend); const o = ac.createOscillator(); o.type = i ? 'sine' : 'triangle'; o.frequency.value = f * r; o.connect(g); o.start(t); o.stop(t + dur + .2); }); },
    thump(t = now()) { osc('sine', 88, t, .35, out(.5, t, .003, .32, sfx, .5), 40); noise(t, .08, 'lowpass', 500, .7, out(.4, t, .002, .07, sfx, .5)); },
  };
  /* ---- 음악 ---- */
  let M = null, step = 0, bar = 0;
  const deg = (m, d) => { const n = m.scale.length; return m.root + m.scale[((d % n) + n) % n] + 12 * Math.floor(d / n); };
  function voice(kind, f, t, v, dur) {
    if (kind === 'none') return;
    if (kind === 'organ') return S.organ(f, dur * .8, v * .55, t, mus);
    if (kind === 'choir') { const fl = ac.createBiquadFilter(); fl.type = 'bandpass'; fl.frequency.value = 820; fl.Q.value = 1.2; const g = ac.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v * 1.7, t + .12); g.gain.linearRampToValueAtTime(0, t + dur * 2.2); fl.connect(g); g.connect(mus); [-7, 0, 6].forEach(c => { const o = ac.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.detune.value = c; o.connect(fl); o.start(t); o.stop(t + dur * 2.3); }); return; }
    const g = out(v, t, kind === 'brass' ? .05 : .003, kind === 'glass' ? 1.4 : kind === 'brass' ? dur * 1.8 : .55, mus);
    if (kind === 'harp') { osc('sawtooth', f, t, .6, lp(g, 2600, t, 500)); osc('square', f * 2, t, .25, lp(out(v * .25, t, .002, .22, mus), 4000, t, 900)); }
    if (kind === 'glass') { osc('sine', f, t, 1.4, g); osc('sine', f * 2.76, t, .7, out(v * .3, t, .002, .6, mus)); }
    if (kind === 'saw') { osc('sawtooth', f, t, .5, lp(g, 1500, t, 260)); }
    if (kind === 'brass') { osc('sawtooth', f, t, dur * 2, lp(g, 700, t, 300)); osc('sawtooth', f * 1.004, t, dur * 2, lp(g, 700, t, 300)); }
  }
  function lp(dest, f, t, f2) { const b = ac.createBiquadFilter(); b.type = 'lowpass'; b.Q.value = 1.5; b.frequency.setValueAtTime(f, t); b.frequency.exponentialRampToValueAtTime(f2, t + .4); b.connect(dest); return b; }
  function music(id) { M = id ? MUSIC[id] : null; step = 0; bar = 0; }
  /* s번째 16분음표. at=몇 초 뒤, heat 0..1 */
  function tick(s, at, heat, spb) {
    if (!ac || !M || ac.state !== 'running') return; const m = M, t = now() + Math.max(0, at), N = m.kick.length, i = s % N, b = Math.floor(s / N), sd = spb / 4;
    const ch = m.prog[b % m.prog.length];
    if (m.kick[i] === 'x') { osc('sine', 120, t, .3, out(.75, t, .002, .26, mus), 36); noise(t, .03, 'lowpass', 900, .7, out(.25, t, .001, .03, mus)); }
    if (heat > .25 && m.snare[i] === 'x') { noise(t, .16, 'bandpass', 1500, .7, out(.3, t, .001, .14, mus)); osc('triangle', 190, t, .1, out(.18, t, .001, .09, mus), 110); }
    if (heat > .1 && m.hat[i] === 'x') noise(t, .04, 'highpass', 7000, .7, out(.07 + .05 * heat, t, .001, .035, mus));
    if (i % 8 === 0) { const f = mtof(deg(m, ch) - 12); const g = out(m.soft ? .14 : .26, t, .02, sd * 7, mus); osc('sawtooth', f, t, sd * 8, lp(g, 420, t, 160)); osc('sine', f, t, sd * 8, g); }
    const every = m.bpm ? 4 : heat > .55 ? 2 : 4; // 달아오르면 촘촘해진다
    if (i % every === 0) { const k = Math.floor(s / every); voice(m.lead, mtof(deg(m, ch + m.arp[k % m.arp.length]) + (m.lead === 'brass' ? 0 : 12)), t, m.soft ? .07 : .085 + .035 * heat, sd * every); }
    if (i === 0) [0, 2, 4].forEach(d => { const f = mtof(deg(m, ch + d)); const g = ac.createGain(); const L = sd * N; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.022 + .012 * heat, t + L * .3); g.gain.linearRampToValueAtTime(0, t + L * 1.1); g.connect(mus); [-6, 5].forEach(c => { const o = ac.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.detune.value = c; const b2 = ac.createBiquadFilter(); b2.type = 'lowpass'; b2.frequency.value = 900; o.connect(b2); b2.connect(g); o.start(t); o.stop(t + L * 1.15); }); });
  }
  function dark(k) { if (!ac) return; musLP.frequency.setTargetAtTime(k ? 300 : 9000, now(), k ? .05 : .03); mus.gain.setTargetAtTime(k ? .62 : .5, now(), .05); }
  function duck(v, back = .5) { if (!ac) return; const g = mus.gain, t = now(); g.cancelScheduledValues(t); g.setValueAtTime(v, t); g.linearRampToValueAtTime(.5, t + back); }
  const api = { get _tap() { return { ac, node: comp }; }, init, music, tick, dark, duck, mtof, get ready() { return !!ac && ac.state === 'running'; }, setOn(v) { on = v; if (master) master.gain.setTargetAtTime(on ? vol : 0, now(), .03); }, suspend() { ac && ac.suspend().catch(() => {}); }, resume() { ac && ac.resume().catch(() => {}); } };
  for (const k in S) api[k] = (...a) => { if (!ac || ac.state !== 'running') return; try { S[k](...a); } catch (e) { console.warn('소리', k, e); /* 소리는 게임을 멈추지 않는다 */ } };
  return api;
})();
