// KNELL — 소리. 전부 WebAudio 로 그 자리에서 만든다 (녹음 파일 없음).
// 종은 배음을 쌓아 만들고, 합은 두 음이 겹치는 화음으로 들리게 한다.

let ctx = null;
let master = null;
let wet = null;
let dry = null;
let muted = false;
let amb = null;
const SCALE = [293.66, 349.23, 392.0, 440.0, 523.25, 587.33, 698.46, 783.99, 880.0, 1046.5]; // 라 단조 5음 위로

function ensure() {
  if (ctx) return true;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return false;
  try {
    ctx = new AC();
  } catch (e) {
    return false;
  }
  master = ctx.createGain();
  master.gain.value = muted ? 0 : 0.9;
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -14;
  comp.ratio.value = 5;
  master.connect(comp).connect(ctx.destination);
  dry = ctx.createGain();
  dry.connect(master);
  // 성당의 울림: 잡음을 지수로 줄여 만든 잔향
  const len = Math.floor(ctx.sampleRate * 2.6);
  const ir = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let c = 0; c < 2; c++) {
    const d = ir.getChannelData(c);
    let lp = 0;
    for (let i = 0; i < len; i++) {
      const n = Math.random() * 2 - 1;
      lp += (n - lp) * 0.35;
      d[i] = lp * Math.pow(1 - i / len, 2.6);
    }
  }
  const conv = ctx.createConvolver();
  conv.buffer = ir;
  wet = ctx.createGain();
  wet.gain.value = 0.5;
  wet.connect(conv).connect(master);
  return true;
}

const now = () => ctx.currentTime;

function env(g, t, a, peak, d) {
  g.gain.cancelScheduledValues(t);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t + a);
  g.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
}

function tone(freq, { type = 'sine', t = now(), a = 0.004, d = 0.3, gain = 0.2, rev = 0.3, slide = 0 } = {}) {
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, freq * slide), t + a + d);
  env(g, t, a, gain, d);
  o.connect(g);
  g.connect(dry);
  if (rev) {
    const r = ctx.createGain();
    r.gain.value = rev;
    g.connect(r).connect(wet);
  }
  o.start(t);
  o.stop(t + a + d + 0.05);
}

let noiseBuf = null;
function noise({ t = now(), d = 0.2, gain = 0.2, type = 'bandpass', f0 = 2000, f1 = 0, q = 1, rev = 0.2 } = {}) {
  if (!noiseBuf) {
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const ch = noiseBuf.getChannelData(0);
    for (let i = 0; i < ch.length; i++) ch[i] = Math.random() * 2 - 1;
  }
  const s = ctx.createBufferSource();
  s.buffer = noiseBuf;
  s.loop = true;
  const f = ctx.createBiquadFilter();
  f.type = type;
  f.Q.value = q;
  f.frequency.setValueAtTime(f0, t);
  if (f1) f.frequency.exponentialRampToValueAtTime(f1, t + d);
  const g = ctx.createGain();
  env(g, t, 0.004, gain, d);
  s.connect(f).connect(g);
  g.connect(dry);
  if (rev) {
    const r = ctx.createGain();
    r.gain.value = rev;
    g.connect(r).connect(wet);
  }
  s.start(t, Math.random() * 0.5);
  s.stop(t + d + 0.1);
}

// 종: 험·기음·단3도·5도·옥타브… 낮은 배음일수록 오래 남는다
const BELL = [
  [0.5, 0.5, 1.0],
  [1.0, 1.0, 0.8],
  [1.19, 0.7, 0.6],
  [1.5, 0.45, 0.5],
  [2.0, 0.6, 0.4],
  [2.51, 0.3, 0.28],
  [3.01, 0.25, 0.22],
  [4.1, 0.16, 0.14],
];
function bell(freq, { t = now(), gain = 0.3, dur = 4, rev = 0.6, sour = false } = {}) {
  for (const [ratio, amp, life] of BELL) {
    const r = sour && ratio > 1 ? ratio * 1.045 : ratio;
    tone(freq * r, { t, a: 0.005, d: dur * life, gain: gain * amp, rev });
  }
  noise({ t, d: 0.05, gain: gain * 0.5, f0: 3000, q: 0.6, rev: 0.4 });
}

export const audio = {
  get muted() {
    return muted;
  },
  // 첫 손짓에서 불러야 한다
  unlock() {
    if (!ensure()) return;
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
  },
  setMuted(m) {
    muted = !!m;
    if (master) master.gain.setTargetAtTime(muted ? 0 : 0.9, now(), 0.05);
  },
  ui() {
    if (!ensure()) return;
    tone(1320, { d: 0.05, gain: 0.05, rev: 0.2, type: 'triangle' });
  },
  pick() {
    if (!ensure()) return;
    tone(660, { d: 0.14, gain: 0.08, rev: 0.4, type: 'triangle' });
    tone(990, { t: now() + 0.05, d: 0.2, gain: 0.05, rev: 0.4 });
  },
  // 귀환의 종. 한 번 울 때마다 부른다.
  toll() {
    if (!ensure()) return;
    bell(146.83, { gain: 0.42, dur: 5.5, rev: 0.8 });
  },
  // 사람이 아니었을 때: 음이 어긋난 종
  tollSour() {
    if (!ensure()) return;
    bell(138.59, { gain: 0.36, dur: 4.5, rev: 0.8, sour: true });
    bell(146.83 * 1.414, { t: now() + 0.02, gain: 0.2, dur: 3, rev: 0.8, sour: true });
  },
  tollLow() {
    if (!ensure()) return;
    bell(98, { gain: 0.4, dur: 6, rev: 0.9 });
  },
  silence() {
    if (!ensure()) return;
    noise({ d: 1.2, gain: 0.03, type: 'lowpass', f0: 300, rev: 0.6 });
  },
  // 받기: 쇠가 맞부딪는 소리
  clang(perfect, heavy) {
    if (!ensure()) return;
    const t = now();
    for (const f of [1740, 2637, 3950]) tone(f * (heavy ? 0.8 : 1), { t, type: 'square', d: perfect ? 0.22 : 0.12, gain: 0.05, rev: 0.5 });
    noise({ t, d: 0.07, gain: 0.22, type: 'highpass', f0: 3500, rev: 0.4 });
    if (perfect) tone(2093, { t, d: 0.7, gain: 0.1, rev: 0.7 });
  },
  swing() {
    if (!ensure()) return;
    noise({ d: 0.12, gain: 0.07, f0: 900, f1: 4200, q: 1.2, rev: 0.1 });
  },
  // 칼이 닿는다. step 은 이어진 합의 수 — 합이 이어질수록 음이 올라간다.
  strike(kind, step = 0) {
    if (!ensure()) return;
    const t = now();
    if (kind === 'chip') {
      noise({ t, d: 0.08, gain: 0.1, f0: 2600, f1: 900, q: 2, rev: 0.1 });
      tone(180, { t, d: 0.06, gain: 0.08, type: 'triangle', rev: 0 });
      return;
    }
    noise({ t, d: 0.16, gain: 0.26, f0: 6500, f1: 700, q: 0.9, rev: 0.3 });
    tone(90, { t, d: 0.22, gain: 0.35, slide: 0.45, rev: 0.1 });
    const n = SCALE[Math.min(SCALE.length - 1, step % SCALE.length)];
    if (kind === 'hap') {
      bell(n, { t, gain: 0.16, dur: 1.2, rev: 0.6 });
      bell(n * 1.5, { t: t + 0.03, gain: 0.1, dur: 1.0, rev: 0.6 });
    } else {
      // 완벽한 합 · 맞받기: 두 음이 한 소리로
      bell(n, { t, gain: 0.2, dur: 2.0, rev: 0.8 });
      bell(n * 1.5, { t, gain: 0.16, dur: 1.8, rev: 0.8 });
      bell(n * 2, { t: t + 0.02, gain: 0.12, dur: 1.6, rev: 0.8 });
      if (kind === 'twin') bell(n * 2.5, { t: t + 0.04, gain: 0.1, dur: 1.6, rev: 0.8 });
      noise({ t, d: 0.5, gain: 0.08, type: 'highpass', f0: 6000, rev: 0.8 });
    }
  },
  hurt() {
    if (!ensure()) return;
    const t = now();
    tone(140, { t, d: 0.28, gain: 0.4, slide: 0.35, rev: 0.2 });
    noise({ t, d: 0.2, gain: 0.25, type: 'lowpass', f0: 900, f1: 200, rev: 0.3 });
  },
  down() {
    if (!ensure()) return;
    const t = now();
    tone(196, { t, d: 0.9, gain: 0.25, slide: 0.4, type: 'triangle', rev: 0.6 });
    tone(98, { t: t + 0.1, d: 1.2, gain: 0.3, slide: 0.5, rev: 0.6 });
  },
  whiff() {
    if (!ensure()) return;
    noise({ d: 0.09, gain: 0.05, f0: 500, q: 1.5, rev: 0 });
  },
  // 예고: 닫혀 오는 고리와 함께 올라가는 음. 닿는 순간에 맞춰 끝난다.
  telegraph(sec, kind) {
    if (!ensure() || sec <= 0.05) return;
    const t = now();
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = 'triangle';
    const base = kind === 'h' ? 110 : kind === 't' ? 196 : 165;
    o.frequency.setValueAtTime(base, t);
    o.frequency.exponentialRampToValueAtTime(base * 3, t + sec);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.055, t + sec * 0.85);
    g.gain.exponentialRampToValueAtTime(0.0001, t + sec + 0.03);
    o.connect(g).connect(dry);
    o.start(t);
    o.stop(t + sec + 0.06);
    tone(base * 6, { t: t + sec, d: 0.05, gain: 0.05, rev: 0.2, type: 'square' });
  },
  howl(sec) {
    if (!ensure()) return;
    const t = now();
    for (const f of [58, 61.5, 87]) {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      const lp = ctx.createBiquadFilter();
      o.type = 'sawtooth';
      o.frequency.setValueAtTime(f, t);
      o.frequency.linearRampToValueAtTime(f * 1.5, t + sec);
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(200, t);
      lp.frequency.exponentialRampToValueAtTime(1800, t + sec);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.11, t + sec * 0.9);
      g.gain.exponentialRampToValueAtTime(0.0001, t + sec + 0.25);
      o.connect(lp).connect(g);
      g.connect(dry);
      g.connect(wet);
      o.start(t);
      o.stop(t + sec + 0.3);
    }
  },
  howlEnd(ok) {
    if (!ensure()) return;
    noise({ d: 0.5, gain: 0.22, type: 'lowpass', f0: 1600, f1: 150, rev: 0.7 });
    if (ok) bell(587.33, { gain: 0.1, dur: 1.2 });
  },
  hesitate() {
    if (!ensure()) return;
    tone(330, { d: 0.5, gain: 0.07, slide: 0.5, type: 'triangle', rev: 0.7 });
    noise({ d: 0.4, gain: 0.04, f0: 1200, f1: 300, q: 2, rev: 0.6 });
  },
  heal() {
    if (!ensure()) return;
    const t = now();
    [880, 1108.7, 1318.5].forEach((f, i) => tone(f, { t: t + i * 0.07, d: 0.6, gain: 0.07, rev: 0.8 }));
  },
  drum(accent) {
    if (!ensure()) return;
    tone(accent ? 82 : 70, { d: accent ? 0.22 : 0.16, gain: accent ? 0.3 : 0.16, slide: 0.5, rev: 0.25 });
  },
  shatter() {
    if (!ensure()) return;
    const t = now();
    noise({ t, d: 0.5, gain: 0.3, type: 'highpass', f0: 2500, rev: 0.7 });
    for (let i = 0; i < 14; i++) tone(1800 + Math.random() * 5200, { t: t + Math.random() * 0.45, d: 0.12 + Math.random() * 0.3, gain: 0.04, rev: 0.8 });
    tone(70, { t, d: 0.5, gain: 0.4, slide: 0.5, rev: 0.3 });
  },
  heartbeat() {
    if (!ensure()) return;
    const t = now();
    tone(60, { t, d: 0.14, gain: 0.35, slide: 0.6, rev: 0.1 });
    tone(52, { t: t + 0.26, d: 0.18, gain: 0.28, slide: 0.6, rev: 0.1 });
  },
  dawn() {
    if (!ensure()) return;
    const t = now();
    [293.66, 440, 587.33, 739.99, 880].forEach((f, i) => bell(f, { t: t + i * 0.55, gain: 0.14, dur: 4, rev: 0.9 }));
  },
  // 깔리는 소리: 낮은 지속음과 바람. mode: 'hall' | 'field' | 'off'
  ambient(mode) {
    if (!ensure()) return;
    if (amb && amb.mode === mode) return;
    if (amb) {
      const old = amb;
      old.g.gain.setTargetAtTime(0.0001, now(), 0.6);
      setTimeout(() => old.nodes.forEach((n) => { try { n.stop(); } catch (e) { /* 이미 멈춤 */ } }), 2500);
      amb = null;
    }
    if (mode === 'off') return;
    const g = ctx.createGain();
    g.gain.value = 0.0001;
    g.gain.setTargetAtTime(1, now(), 1.2);
    g.connect(dry);
    const r = ctx.createGain();
    r.gain.value = 0.5;
    g.connect(r).connect(wet);
    const nodes = [];
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = mode === 'field' ? 260 : 340;
    lp.connect(g);
    const freqs = mode === 'field' ? [55, 55.6, 82.4] : [73.42, 73.9, 110, 146.2];
    for (const f of freqs) {
      const o = ctx.createOscillator();
      const og = ctx.createGain();
      o.type = 'sawtooth';
      o.frequency.value = f;
      og.gain.value = 0.028;
      o.connect(og).connect(lp);
      o.start();
      nodes.push(o);
    }
    const lfo = ctx.createOscillator();
    const lg = ctx.createGain();
    lfo.frequency.value = 0.07;
    lg.gain.value = 110;
    lfo.connect(lg).connect(lp.frequency);
    lfo.start();
    nodes.push(lfo);
    // 바람
    if (!noiseBuf) noise({ d: 0.01, gain: 0.0001 });
    const s = ctx.createBufferSource();
    s.buffer = noiseBuf;
    s.loop = true;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 420;
    bp.Q.value = 0.6;
    const wg = ctx.createGain();
    wg.gain.value = mode === 'field' ? 0.05 : 0.022;
    const wl = ctx.createOscillator();
    const wlg = ctx.createGain();
    wl.frequency.value = 0.13;
    wlg.gain.value = 230;
    wl.connect(wlg).connect(bp.frequency);
    wl.start();
    s.connect(bp).connect(wg).connect(g);
    s.start();
    nodes.push(s, wl);
    amb = { mode, g, nodes };
  },
};
