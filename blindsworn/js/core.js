/* 공용 — 저장, 난이도, 눈꺼풀 상태 */
const SAVE = (() => {
  const KEY = 'blindsworn.v1', base = () => ({ v: 1, tut: false, cold: false, first: false, seats: {}, diff: 'normal', sound: true, calm: matchMedia('(prefers-reduced-motion: reduce)').matches, vib: true, endings: [], stats: { gae: 0, death: 0, time: 0 } });
  let d = base();
  try { const s = JSON.parse(localStorage.getItem(KEY)); if (s && s.v === 1) d = Object.assign(base(), s); } catch (e) { /* 저장이 막힌 곳에서도 돌아간다 */ }
  const api = { get d() { return d; }, put() { try { localStorage.setItem(KEY, JSON.stringify(d)); } catch (e) { /* 무시 */ } },
    reset() { const k = { sound: d.sound, calm: d.calm, vib: d.vib, diff: d.diff, endings: d.endings }; d = Object.assign(base(), k); api.put(); },
    has: id => d.seats[id] === 'cut', cuts: () => ELEVEN.filter(k => d.seats[k] === 'cut'), heard: () => ELEVEN.filter(k => d.seats[k] === 'heard'),
    /* 지금 열려 있는 층. 앞 층의 자리를 모두 지나야 다음 층이 열린다 */
    stage() { for (let s = 0; s < 5; s++) if (ELEVEN.some(k => KNIGHTS[k].stage === s && !d.seats[k])) return s; return 5; } };
  return api;
})();
const DIFF = {
  story:  { name: '이야기', note: '느긋하게. 실이 뜬 눈에도 옅게 보인다', slow: .30, win: 1.5, breath: 1.5, candle: 2, ghost: true, hp: .8 },
  normal: { name: '기본', note: '처음이라면 여기부터', slow: .42, win: 1, breath: 1, candle: 0, hp: 1 },
  blind:  { name: '맹목', note: '촛불 하나. 실수는 없다', slow: .55, win: .8, breath: .85, candle: -2, hp: 1.1 },
};
const buzz = p => { if (SAVE.d.vib && navigator.vibrate) try { navigator.vibrate(p); } catch (e) { /* 무시 */ } };
const EYE = {
  closed: false, lid: 0, dark: 0, ink: 0, since: 0,
  /* want: 감고 싶은가 */
  update(dt, want, slowLid) {
    if (want) {
      if (!this.closed) { this.closed = true; this.since = 0; if (!slowLid) SND.close(); }
      this.since += dt; if (!this.dark) { this.lid = Math.min(1, this.lid + dt / (slowLid || .09)); if (this.lid >= 1) { this.dark = 1; this.ink = 0; SND.dark(1); } } else this.ink = Math.min(1, this.ink + dt / .14);
    } else {
      if (this.closed) { this.closed = false; this.since = 0; if (this.dark) { this.lid = .82; SND.open(); } this.dark = 0; this.ink = 0; SND.dark(0); }
      this.since += dt; this.lid = Math.max(0, this.lid - dt / .17);
    }
  },
  snap() { if (this.dark) this.lid = .55; this.closed = false; this.dark = 0; this.ink = 0; this.since = 0; SND.dark(0); },
  reset() { this.closed = false; this.lid = this.dark = this.ink = this.since = 0; SND.dark(0); },
};
