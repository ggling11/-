// 소리: 전부 WebAudio로 합성한다. 장단은 시뮬레이션 틱에 맞춰 울린다(박자 맞추기는 판정과 무관).
// 밤이 하나 쌓일 때마다 악기가 하나 는다: 북 → 장구 → 꽹과리 → 징 → 태평소. 죽을수록 합주가 완성된다.
const PENTA = [0, 2, 5, 7, 9]; // 평조
const hz = (n, base = 196) => base * Math.pow(2, n / 12);
const deg = d => { const o = Math.floor(d / 5); return PENTA[((d % 5) + 5) % 5] + o * 12; };

// 16칸 장단. 숫자는 세기
const PAT = {
  chatter: { buk: '3..1..2.3.1.2...', jg: '2.1.21.12.1.2.12', kk: '2..12.1.2..121..', mel: [0, 2, 3, 2, 4, 3, 2, 0] },
  drunk: { buk: '3.....2..3..1...', jg: '2..1.1..2.1..1.1', kk: '..2..1....2..12.', mel: [4, 3, 1, 0, 1, 3, 2, 0] },
  lion: { buk: '3.1.3..13.1.2.31', jg: '21.121.121.12112', kk: '2.112.112.1.2121', mel: [5, 4, 5, 7, 5, 4, 2, 4] },
  empty: { buk: '3...1.3...1.2...', jg: '1..11..11.1.1..1', kk: '2...1..12..1..1.', mel: [2, 1, 0, 2, 3, 2, 0, -2] },
};

export class Audio {
  constructor() { this.on = true; this.ctx = null; }
  start() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {}); return; }
    const C = window.AudioContext || window.webkitAudioContext; if (!C) return; const c = this.ctx = new C();
    this.out = c.createGain(); this.out.gain.value = this.on ? .8 : 0; const comp = c.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 5; comp.release.value = .16; this.out.connect(comp);
    // 마지막 문: 아무리 겹쳐도 찢어지지 않게 부드럽게 눌러 막는다
    const pre = c.createGain(), soft = c.createWaveShaper(), cv = new Float32Array(1025); for (let i = 0; i < 1025; i++) cv[i] = Math.tanh((i / 512 - 1) * 2.5) * .96; pre.gain.value = .4; soft.curve = cv; comp.connect(pre); pre.connect(soft); soft.connect(c.destination);
    this.lp = c.createBiquadFilter(); this.lp.type = 'lowpass'; this.lp.frequency.value = 18000; this.music = c.createGain(); this.music.gain.value = .55; this.music.connect(this.lp); this.sfx = c.createGain(); this.sfx.connect(this.out); this.lp.connect(this.out);
    const n = c.sampleRate * 2, b = this.noise = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    const L = c.sampleRate * 1.9, ir = c.createBuffer(2, L, c.sampleRate); for (let k = 0; k < 2; k++) { const q = ir.getChannelData(k); for (let i = 0; i < L; i++) q[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / L, 3.4); } this.rev = c.createConvolver(); this.rev.buffer = ir; const rg = c.createGain(); rg.gain.value = .34; this.rev.connect(rg); rg.connect(this.out);
  }
  mute(v) { this.on = !v; if (this.out) this.out.gain.setTargetAtTime(v ? 0 : .8, this.ctx.currentTime, .03); }
  muffle(v, t = .05) { if (this.lp) this.lp.frequency.setTargetAtTime(v ? 340 : 18000, this.ctx.currentTime, t); }
  env(g, t, a, peak, d) { g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(Math.max(.0002, peak), t + a); g.gain.exponentialRampToValueAtTime(.0001, t + a + d); }
  osc(type, f0, f1, t, dur, v, to, a = .003) { const c = this.ctx, o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(18, f1), t + dur); this.env(g, t, a, v, dur); o.connect(g); g.connect(to); o.start(t); o.stop(t + dur + a + .05); return { o, g }; }
  hiss(type, f, q, t, dur, v, to, f1) { const c = this.ctx, s = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.noise; s.loop = true; b.type = type; b.frequency.setValueAtTime(f, t); if (f1) b.frequency.exponentialRampToValueAtTime(f1, t + dur); b.Q.value = q; this.env(g, t, .002, v, dur); s.connect(b); b.connect(g); g.connect(to); s.start(t, Math.random()); s.stop(t + dur + .05); return g; }
  bell(freqs, t, dur, v, to, rev = .5) { const g = this.ctx.createGain(); g.gain.value = 1; g.connect(to); if (rev) { const r = this.ctx.createGain(); r.gain.value = rev; g.connect(r); r.connect(this.rev); } freqs.forEach(([f, a, d]) => this.osc('sine', f, f * .998, t, dur * d, v * a, g, .004)); return g; }
  // ── 악기 ──
  buk(t, v, to = this.music) { this.osc('sine', 132, 54, t, .34, .85 * v, to); this.hiss('lowpass', 900, .5, t, .06, .30 * v, to); }
  jang(t, v, hi, to = this.music) { hi ? (this.osc('triangle', 540, 380, t, .07, .26 * v, to), this.hiss('bandpass', 2600, 1.6, t, .05, .22 * v, to)) : this.osc('sine', 205, 128, t, .18, .42 * v, to); }
  kk(t, v, to = this.music) { for (const [f, a] of [[1180, .5], [1766, .36], [2411, .26], [3380, .16]]) this.osc('square', f, f * .985, t, .10 + .05 * a, .050 * a * v, to); this.hiss('highpass', 5200, .6, t, .05, .05 * v, to); }
  jing(t, v, to = this.music, dur = 3.2) { this.bell([[98, .8, 1], [147.5, .5, .8], [196.8, .42, .9], [264, .22, .6], [391, .12, .4]], t, dur, .30 * v, to, .5); }
  pyeong(t, n, dur, v, to = this.music) { // 태평소: 겹리드 떨림
    const c = this.ctx, f = hz(n, 392), o = c.createOscillator(), o2 = c.createOscillator(), g = c.createGain(), bp = c.createBiquadFilter(), l = c.createOscillator(), lg = c.createGain(); o.type = 'sawtooth'; o2.type = 'square'; bp.type = 'bandpass'; bp.frequency.value = 1500; bp.Q.value = .8; o.frequency.setValueAtTime(f * .94, t); o.frequency.exponentialRampToValueAtTime(f, t + .07); o2.frequency.setValueAtTime(f * .945, t); o2.frequency.exponentialRampToValueAtTime(f * 1.003, t + .07); l.frequency.value = 5.7; lg.gain.setValueAtTime(0, t); lg.gain.linearRampToValueAtTime(f * .018, t + dur * .6); l.connect(lg); lg.connect(o.frequency); lg.connect(o2.frequency); g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.085 * v, t + .03); g.gain.setValueAtTime(.075 * v, t + dur * .75); g.gain.exponentialRampToValueAtTime(.0001, t + dur); const o2g = c.createGain(); o2g.gain.value = .35; o.connect(bp); o2.connect(o2g); o2g.connect(bp); bp.connect(g); g.connect(to); const r = c.createGain(); r.gain.value = .4; g.connect(r); r.connect(this.rev); for (const q of [o, o2, l]) { q.start(t); q.stop(t + dur + .05); }
  }
  gayageum(t, n, v, to = this.music) { const f = hz(n, 196); this.osc('triangle', f, f * .997, t, .9, .20 * v, to); this.osc('sine', f * 2, f * 2, t, .4, .07 * v, to); const r = this.osc('triangle', f, f, t, 1.2, .08 * v, this.rev); return r; }
  // 한 틱. beat = 한 박(틱), layers = 무대에 선 나의 수, live = 아직 기록이 없는 구간
  seq(id, tick, beat, layers, live) {
    if (!this.ctx || !this.on) return; const step = beat / 4; const k = Math.floor(tick / step); if (Math.floor((tick - 1) / step) === k && tick) return; const p = PAT[id], i = k % 16, t = this.ctx.currentTime + .005, h = Math.random() * .006, V = (s, j) => s[j] === '.' ? 0 : +s[j] / 3;
    let v; if ((v = V(p.buk, i))) this.buk(t + h, v * (live ? 1 : .8) * (.62 + Math.min(layers, 5) * .08)); if (layers >= 1 && (v = V(p.jg, i))) this.jang(t + h, v * 1.5, i % 4 !== 0 && i % 3 !== 0); if (layers >= 2 && (v = V(p.kk, i))) this.kk(t + h, v * 2.3); if (layers >= 3 && i === 0) this.jing(t, 1.05);
    if (k % 4 === 0) { const b = Math.floor(k / 4); if (layers < 4 ? b % 2 === 0 : true) this.gayageum(t, deg(p.mel[(b >> (layers < 4 ? 1 : 0)) % 8] - (id === 'empty' ? 5 : 0)), layers ? .8 : .5); if (layers >= 4 && b % 2 === 0) this.pyeong(t, deg(p.mel[(b >> 1) % 8] + 2), beat / 60 * 1.7, 2.1); }
  }
  // ── 효과음 ──
  play(n, o = {}) {
    if (!this.ctx || !this.on) return; const t = this.ctx.currentTime + .002, S = this.sfx, v = o.v ?? 1;
    switch (n) {
      case 'whoosh': this.hiss('bandpass', 700, 1.1, t, .16, .55 * v, S, 2600); break;
      case 'dash': this.hiss('bandpass', 1600, .8, t, .18, .45 * v, S, 420); break;
      case 'stance': this.osc('sine', 330, 392, t, .09, .16 * v, S); break;
      case 'wind': this.hiss('bandpass', o.shade ? 210 : 320, 2.2, t, .7, .85 * v, S, o.shade ? 520 : 900); if (o.shade) this.osc('sawtooth', 62, 92, t, .7, .13, S, .2); break;
      case 'impact': this.osc('sine', 96, 30, t, .42, .9 * v, S); this.hiss('lowpass', 620, .6, t, .22, .5 * v, S, 120); break;
      case 'recv': this.osc('sine', 180, 88, t, .30, .85 * v, S); this.bell([[hz(12), .55, .8], [hz(19), .25, .5], [hz(24) * 1.01, .15, .35]], t, o.exact ? 1.3 : .6, .30 * v, S); if (o.exact) this.kk(t, 1.6, S); break;
      case 'clink': this.osc('square', 880, 700, t, .05, .09, S); this.osc('triangle', 310, 240, t, .09, .24, S); break;
      case 'hap': this.kk(t, 2.4 * v, S); this.osc('sine', 150, 50, t, .4, .8 * v, S); this.bell([[hz(7), .6, .8], [hz(12), .5, .8], [hz(16), .3, .6]], t, 1.1, .26 * v, S); break;
      case 'perfect': this.osc('sine', 170, 36, t, .7, 1.0 * v, S); this.hiss('highpass', 3000, .4, t, .30, .20 * v, S, 800); this.kk(t, 3 * v, S); this.jing(t, 1.6 * v, S, 3.6); this.bell([[hz(0), .5, 1], [hz(7), .6, 1], [hz(12), .5, 1], [hz(16), .35, .8], [hz(24), .3, .6]], t + .01, 2.4, .26 * v, S, .8); break;
      case 'saved': [0, 3, 5, 7].forEach((d, i) => this.gayageum(t + i * .045, deg(d + 5), 1.4, S)); break;
      case 'dead': this.hiss('bandpass', 1900, .8, t, .34, .5, S, 300); this.osc('sine', 120, 28, t, .9, .7, S); this.jing(t + .04, .9, S, 2.6); break;
      case 'tear': this.hiss('bandpass', 2600, 1.4, t, .22, .5, S, 900); break;
      case 'rewind': { const g = this.hiss('bandpass', 240, 2.4, t, o.d || 1.2, .30, S, 3600); for (let i = 0; i < 9; i++) this.buk(t + (o.d || 1.2) * (1 - Math.pow(1 - i / 9, 1.8)), .25 + i * .05, S); this.osc('sawtooth', 60, 420, t, o.d || 1.2, .05, S, .3); break; }
      case 'crack': this.hiss('highpass', 2200, .7, t, .14, .34 * v, S); this.osc('triangle', 1500, 380, t, .10, .16 * v, S); break;
      case 'break': this.osc('sine', 120, 24, t, 1.8, 1, S); this.hiss('highpass', 1200, .5, t, .9, .5, S, 260); this.jing(t, 2.6, S, 5); for (let i = 0; i < 6; i++) this.kk(t + i * .07, 2 - i * .2, S); break;
      case 'night': this.jing(t, 1.1, S, 3.4); this.buk(t, .9, S); break;
      case 'ui': this.jang(t, .8, true, S); break;
      case 'cue': this.osc('triangle', o.n ? 980 : 735, o.n ? 900 : 690, t, .06, .20, S); this.hiss('bandpass', 2400, 2, t, .03, .16, S); break;     // 딱, 딱, (쿵)
      case 'ok': this.buk(t, .8, S); this.jang(t + .06, .7, true, S); break;
      case 'burn': this.hiss('bandpass', 900, .7, t, .9, .22, S, 2600); this.gayageum(t + .05, deg(o.n || 0), 1.1, S); break;
      case 'cheer': for (let i = 0; i < 5; i++) { const f = 220 + Math.random() * 260; this.osc('sawtooth', f, f * 1.25, t + Math.random() * .08, .34, .07 * v, this.rev, .06); } this.hiss('bandpass', 1100, .6, t, .55, .34 * v, S, 1500); break;
      case 'rooster': [[660, 880, .14], [880, 1180, .22], [1180, 760, .5]].reduce((q, [a, b, d]) => { this.osc('sawtooth', a, b, q, d, .22, S, .02); this.osc('sawtooth', a, b, q, d, .16, this.rev, .02); return q + d * .9; }, t); break;
      case 'note': this.gayageum(t, deg(o.n || 0), o.v ?? 1, S); break;
    }
  }
}
