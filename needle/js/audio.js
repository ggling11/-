/* 밤바늘 — 소리. 전부 WebAudio로 그 자리에서 만든다. 첫 손짓 뒤에 켜진다. */
(function (root) {
  'use strict';
  const NH = (root.NH = root.NH || {});
  let ac = null, master = null, musicGain = null, muted = false, musicTimer = null, tk = 0;

  function init() {
    if (ac) { if (ac.state === 'suspended') ac.resume().catch(() => {}); return; }
    try {
      const AC = root.AudioContext || root.webkitAudioContext;
      if (!AC) return;
      ac = new AC();
      master = ac.createGain(); master.gain.value = muted ? 0 : 0.9;
      const comp = ac.createDynamicsCompressor();
      comp.threshold.value = -14; comp.ratio.value = 6;
      master.connect(comp); comp.connect(ac.destination);
      musicGain = ac.createGain(); musicGain.gain.value = 0.5; musicGain.connect(master);
    } catch (e) { ac = null; }
  }

  function tone(f, dur, o) {
    if (!ac) return;
    o = o || {};
    const t = ac.currentTime + (o.at || 0);
    const osc = ac.createOscillator(), g = ac.createGain();
    osc.type = o.type || 'sine';
    osc.frequency.setValueAtTime(f, t);
    if (o.to) osc.frequency.exponentialRampToValueAtTime(o.to, t + dur);
    const v = o.v == null ? 0.2 : o.v;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(v, t + (o.a || 0.004));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g); g.connect(o.out || master);
    osc.start(t); osc.stop(t + dur + 0.02);
  }

  let noiseBuf = null;
  function noise(dur, o) {
    if (!ac) return;
    o = o || {};
    if (!noiseBuf) {
      noiseBuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    const t = ac.currentTime + (o.at || 0);
    const src = ac.createBufferSource(); src.buffer = noiseBuf;
    src.playbackRate.value = o.rate || 1;
    const f = ac.createBiquadFilter(); f.type = o.type || 'bandpass';
    f.frequency.setValueAtTime(o.f || 2000, t);
    if (o.fto) f.frequency.exponentialRampToValueAtTime(o.fto, t + dur);
    f.Q.value = o.q || 1;
    const g = ac.createGain(); const v = o.v == null ? 0.2 : o.v;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(v, t + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f); f.connect(g); g.connect(master);
    src.start(t, Math.random() * 0.5); src.stop(t + dur + 0.02);
  }

  // 종소리: 배음 몇 개를 겹친다
  function bell(f, v, dur, at) {
    [[1, 1], [2.01, 0.5], [2.76, 0.32], [5.4, 0.12]].forEach(([m, a]) => tone(f * m, (dur || 1.4) / Math.sqrt(m), { v: (v || 0.16) * a, at: at || 0, a: 0.002 }));
  }

  const A = {
    init,
    get on() { return !!ac; },
    get muted() { return muted; },
    setMute(m) { muted = !!m; if (master) master.gain.value = muted ? 0 : 0.9; },
    tick() { tk ^= 1; noise(0.03, { f: tk ? 5200 : 3400, q: 4, v: 0.16 }); tone(tk ? 2100 : 1500, 0.035, { v: 0.05, type: 'square' }); },
    tickBack() { noise(0.03, { f: 2400, q: 5, v: 0.12 }); tone(900, 0.04, { v: 0.05, type: 'square', to: 1500 }); },
    step() { noise(0.07, { f: 900, fto: 500, q: 1.2, v: 0.12 }); },
    // 차자자작: 발소리 네 번. 초당 열두 장으로 걷는 그림과 박자가 맞는다.
    patter() { [0, 1, 2, 3].forEach((i) => tone(i % 2 ? 520 : 680, 0.035, { v: 0.09, type: 'square', to: 300, at: i * 0.105 })); },
    // 끊기: 시간이 한 박 멎는 소리. 색에 따라 음이 다르다.
    rc(col) { noise(0.28, { f: 5200, fto: 380, q: 0.8, v: 0.26 }); tone(col === 'red' ? 196 : col === 'blue' ? 262 : 220, 0.5, { v: 0.2, type: 'sawtooth', to: 98 }); tone(1568, 0.3, { v: 0.1, type: 'triangle', at: 0.02 }); },
    hack() { [1319, 988, 1319, 1760].forEach((f, i) => tone(f, 0.05, { v: 0.08, type: 'square', at: i * 0.055 })); },
    hackOn() { tone(1760, 0.08, { v: 0.09, type: 'square' }); tone(880, 0.16, { v: 0.09, type: 'square', at: 0.06, to: 440 }); },
    ready() { bell(1047, 0.09, 0.9); },
    clunk() { tone(120, 0.22, { v: 0.32, to: 55, type: 'triangle' }); tone(880, 0.05, { v: 0.08, type: 'square', at: 0.02 }); tone(660, 0.05, { v: 0.08, type: 'square', at: 0.11 }); },
    age(n) { [0, 1, 2].forEach((i) => tone(880 / (i + 1) / (n || 1), 0.22, { v: 0.1, type: 'triangle', to: 300 / (i + 1), at: i * 0.12 })); },
    ui() { tone(880, 0.06, { v: 0.07, type: 'triangle' }); },
    select() { tone(660, 0.05, { v: 0.08, type: 'triangle' }); tone(990, 0.08, { v: 0.06, type: 'triangle', at: 0.04 }); },
    deny() { tone(180, 0.12, { v: 0.1, type: 'sawtooth', to: 120 }); },
    turn() { bell(1320, 0.05, 0.5); },
    slash(n) { noise(0.16, { type: 'highpass', f: 1800, fto: 7000, q: 0.7, v: 0.22 }); tone(520 * Math.pow(1.06, n || 0), 0.09, { v: 0.05, type: 'sawtooth', to: 1400 }); },
    shot() { noise(0.1, { f: 3000, fto: 800, q: 2, v: 0.16 }); tone(1400, 0.12, { v: 0.06, to: 500, type: 'triangle' }); },
    hit(heavy) { tone(heavy ? 110 : 160, 0.16, { v: 0.3, to: 50, type: 'triangle' }); noise(0.08, { type: 'lowpass', f: 1400, v: 0.2 }); },
    hurt() { tone(220, 0.22, { v: 0.2, to: 90, type: 'sawtooth' }); noise(0.12, { type: 'lowpass', f: 900, v: 0.18 }); },
    kill(n) {
      noise(0.28, { type: 'highpass', f: 2500, fto: 600, v: 0.2 });
      const base = 700 * Math.pow(1.122, Math.min(n || 0, 8));
      [0, 0.05, 0.1].forEach((d, i) => tone(base * (1 + i * 0.5), 0.14, { v: 0.09, at: d, type: 'triangle' }));
    },
    fall() { tone(90, 0.4, { v: 0.4, to: 35, type: 'triangle' }); noise(0.3, { type: 'lowpass', f: 2200, fto: 200, v: 0.35 }); },
    chime(strong) { bell(strong ? 523 : 784, strong ? 0.2 : 0.09, strong ? 2 : 1.1); if (strong) bell(784, 0.1, 1.6, 0.08); },
    hourStrike() { bell(392, 0.22, 2.2); bell(587, 0.14, 1.8, 0.03); bell(784, 0.1, 1.5, 0.06); },
    toll() { bell(196, 0.3, 2.6); noise(0.2, { type: 'lowpass', f: 500, v: 0.2 }); },
    ring() { bell(330, 0.26, 1.8); bell(495, 0.12, 1.4, 0.02); },
    rewind() { tone(300, 0.45, { v: 0.12, to: 1200, type: 'sawtooth' }); noise(0.45, { f: 600, fto: 4000, q: 3, v: 0.14 }); },
    grab() { tone(140, 0.5, { v: 0.3, to: 60, type: 'sawtooth' }); noise(0.3, { type: 'lowpass', f: 700, v: 0.25 }); },
    stun() { tone(1200, 0.08, { v: 0.1, type: 'square' }); tone(600, 0.2, { v: 0.1, type: 'square', at: 0.08 }); },
    ward() { tone(1500, 0.2, { v: 0.1, to: 2400, type: 'triangle' }); },
    swap() { tone(500, 0.18, { v: 0.1, to: 900, type: 'triangle' }); tone(900, 0.18, { v: 0.08, to: 500, type: 'triangle' }); },
    throwUp() { tone(400, 0.3, { v: 0.1, to: 1600, type: 'triangle' }); },
    win() { [523, 659, 784, 1047].forEach((f, i) => bell(f, 0.16, 1.6, i * 0.14)); },
    lose() { [392, 330, 262, 196].forEach((f, i) => bell(f, 0.16, 2, i * 0.22)); },

    // 태엽 오르골. 느린 단조 아르페지오가 조금씩 달라지며 돈다.
    music(on) {
      if (musicTimer) { clearInterval(musicTimer); musicTimer = null; }
      if (!on || !ac) return;
      const scale = [293.66, 349.23, 392, 440, 523.25, 587.33, 698.46, 783.99];
      const bars = [[0, 3, 5, 3, 1, 3, 4, 3], [0, 2, 5, 2, 1, 4, 6, 4], [1, 3, 5, 7, 5, 3, 4, 2], [0, 3, 4, 3, 2, 3, 1, 0]];
      let step = 0, next = ac.currentTime + 0.2;
      const beat = 0.42;
      musicTimer = setInterval(() => {
        if (!ac || ac.state !== 'running') return;
        while (next < ac.currentTime + 0.3) {
          const bar = bars[Math.floor(step / 8) % bars.length];
          const at = Math.max(0, next - ac.currentTime);
          if (Math.random() < 0.82) {
            const f = scale[bar[step % 8]] * (Math.random() < 0.12 ? 2 : 1);
            tone(f, 1.3, { v: 0.05, at, out: musicGain, a: 0.003 });
            tone(f * 3.01, 0.4, { v: 0.012, at, out: musicGain, a: 0.002 });
          }
          if (step % 8 === 0) tone(73.42 * (Math.floor(step / 8) % 4 === 2 ? 0.89 : 1), 3.2, { v: 0.09, at, out: musicGain, a: 0.4 });
          step++; next += beat;
        }
      }, 100);
    },
  };
  NH.A = A;
})(typeof globalThis !== 'undefined' ? globalThis : this);
