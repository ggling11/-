// 글자와 화면 요소. 게임 상태를 읽어서 그리기만 한다.
import { HINT, nth, count } from './story.js';
import { SASH } from './dancer.js';
const $ = s => document.querySelector(s);
const TYPE = { slam: 1, sweep: 1, charge: 1, double: 1, triple: 1 };

export class UI {
  constructor(input) {
    this.in = input; this.menu = null; this.hintT = 0; this.seen = {}; this.sc = $('#scroll'); this.sx = this.sc.getContext('2d'); this.pipN = 0;
    addEventListener('resize', () => { this.scW = 0; });
  }
  show(id, on) { $('#' + id).hidden = !on; }
  cine(on) { document.body.classList.toggle('cine', on); }
  // 메뉴: 위/아래, 확인, 누르기 모두 된다
  setMenu(el, items, cb, { row = false } = {}) {
    el.textContent = ''; const bs = items.map((it, i) => { const b = document.createElement('button'); b.type = 'button'; b.tabIndex = -1; if (it.html) b.innerHTML = it.html; else { b.append(it.t); if (it.s) { const s = document.createElement('small'); s.textContent = it.s; b.append(s); } } b.onmouseenter = () => this.sel(i); b.onclick = () => { if (this.menu !== m || performance.now() - m.t0 < 180) return; this.sel(i); this.fire(); }; el.append(b); return b; });
    const m = this.menu = { bs, i: 0, cb, row, t0: performance.now() }; this.sel(0);
  }
  sel(i) { const m = this.menu; if (!m) return; m.i = (i + m.bs.length) % m.bs.length; m.bs.forEach((b, k) => b.classList.toggle('sel', k === m.i)); }
  fire() { const m = this.menu; if (!m) return; this.menu = null; m.cb(m.i); }
  nav(n, audio) { const m = this.menu; if (!m) return; const d = (n.down || n.right ? 1 : 0) - (n.up || n.left ? 1 : 0); if (d) { this.sel(m.i + d); audio.play('ui', { v: .5 }); } if (n.ok && performance.now() - m.t0 > 180) { audio.play('ok', { v: .7 }); this.fire(); } }
  opts(el, list, redraw) { el.textContent = ''; for (const o of list) { const b = document.createElement('button'); b.type = 'button'; b.tabIndex = -1; b.append(o.t + ' '); const v = document.createElement('b'); v.textContent = o.v(); b.append(v); b.onclick = () => { o.f(); redraw(); }; el.append(b); } }

  stamp(text, sub = '', cls = '', dur = 1.5) { const d = $('#stamp div'); d.className = cls; d.textContent = text; if (sub) { const s = document.createElement('small'); s.textContent = sub; d.append(s); } d.style.animation = 'none'; void d.offsetWidth; d.style.animation = `stamp ${dur}s cubic-bezier(.2,.9,.2,1) forwards`; }
  narr(text, low = false) { const n = $('#narr'); if (text) { n.textContent = text; n.classList.toggle('low', low); n.classList.add('on'); } else n.classList.remove('on'); }
  name(t, p) { const n = $('#name'); if (!t) return n.classList.remove('on'); n.querySelector('h2').textContent = t; n.querySelector('p').textContent = p; n.classList.add('on'); }
  float(text, x, y, cls = '') { const s = document.createElement('span'); s.className = cls; s.textContent = text; s.style.left = x + 'px'; s.style.top = y + 'px'; $('#floats').append(s); setTimeout(() => s.remove(), 960); }
  hint(key, { times = 2, dur = 4.2, force = false } = {}) { if (!force && (this.seen[key] || 0) >= times) return false; if (this.hintKey === key && this.hintT > 0) return true; this.seen[key] = (this.seen[key] || 0) + 1; this.hintKey = key; $('#hint').innerHTML = HINT[key].replace(/\{(\w+)\}/g, (_, a) => this.in.label(a)); $('#hint').classList.add('on'); this.hintT = dur; return true; }
  clearHint() { this.hintT = 0; $('#hint').classList.remove('on'); }
  update(dt) { if (this.hintT > 0 && (this.hintT -= dt) <= 0) $('#hint').classList.remove('on'); }

  talk(who, line, next = true) { $('#talk').hidden = false; $('#talk .who').textContent = who; $('#talk .line').textContent = line; $('#talk .menu').textContent = ''; $('#next').innerHTML = next ? '<kbd>K</kbd> 다음' : ''; }

  hud(S, songs) {
    $('#nightbox b').textContent = nth(S.night) + ' 밤'; $('#boss b').textContent = S.def.name; const el = $('#sheets'); const tot = S.def.sheets + S.m.sheets; el.textContent = ''; for (let i = 0; i < tot; i++) { const s = document.createElement('i'); if (i >= S.sheets) s.className = 'used'; el.append(s); }
    el.setAttribute('aria-label', `남은 종이 ${S.sheets}장`); this.lifeN = null; this.life(S); $('#songs').textContent = ''; for (const s of songs) { const d = document.createElement('div'); d.textContent = s; $('#songs').append(d); } const p = $('#pips'); p.textContent = ''; for (let i = 0; i < S.need; i++) p.append(document.createElement('i')); this.pipN = -1; this.pips(S);
  }
  // 남은 밤과 겉종이(맞아도 한 번은 버티는 겹)
  life(S) { const L = S.live.map(b => b.st === 5 ? -1 : b.life), k = L.join() + S.sheets; if (k === this.lifeN) return; this.lifeN = k; const w = n => n < 0 ? '쓰러짐' : n ? `겉종이 ${n}겹` : '겉종이 찢어짐'; $('#life').textContent = `남은 밤 ${S.sheets}` + (L.length > 1 ? ` · 1P ${w(L[0])} · 2P ${w(L[1])}` : L.length ? ` · ${w(L[0])}` : ''); }
  coach(t, line, n, goal) { const c = $('#coach'), k = $('#skip'); k.hidden = !t; if (!t) { c.hidden = true; return; } c.hidden = false; k.innerHTML = `${this.in.label('fold')} 건너뛰기`; c.querySelector('b').textContent = t; c.querySelector('p').innerHTML = line.replace(/\{(\w+)\}/g, (_, a) => this.in.label(a)); const d = c.querySelector('.dots'); d.textContent = ''; for (let i = 0; i < goal; i++) { const e = document.createElement('i'); if (i < n) e.className = 'on'; d.append(e); } }
  now(a, x, y) { const e = $('#now'); if (!a) { e.hidden = true; this.nowA = null; return; } if (this.nowA !== a) { this.nowA = a; e.innerHTML = '지금 ' + this.in.label(a); } e.hidden = false; e.style.left = x + 'px'; e.style.top = y + 'px'; }
  pips(S) { const was = S.plan.cracks || 0, k = S.cracks * 1000 + was; if (k === this.pipN) return; this.pipN = k;[...$('#pips').children].forEach((e, i) => { e.className = i < S.cracks ? 'on' : i < was ? 'was' : ''; }); }

  // 두루마리: 이 밤의 장단 전체. ○ 어제의 내가 받는다 / × 어제의 내가 죽는다 / ◆ 합
  scroll(S, tick) {
    const c = this.sc, g = this.sx, dpr = Math.min(devicePixelRatio || 1, 2); if (!this.scW) { const r = c.getBoundingClientRect(); if (!r.width) return; this.scW = r.width; this.scH = r.height; c.width = r.width * dpr; c.height = r.height * dpr; }
    const W = this.scW, H = this.scH; g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H); const L = 20, R = W - 20, end = S.end - 60, X = t => L + (R - L) * Math.min(1, t / end), y = H * .40;
    // 종이
    g.beginPath(); g.moveTo(6, 7); for (let i = 1; i <= 12; i++) g.lineTo(6 + (W - 12) * i / 12, 6 + (i * 37 % 5) * .7); for (let i = 12; i >= 0; i--) g.lineTo(6 + (W - 12) * i / 12, H - 7 + (i * 53 % 5) * .7); g.closePath(); g.fillStyle = 'rgba(233,221,194,.94)'; g.fill();
    const kx = X(Math.max(S.known, tick)); g.save(); g.clip(); g.fillStyle = 'rgba(40,30,44,.86)'; g.beginPath(); g.moveTo(kx, 0); for (let i = 0; i <= 8; i++) g.lineTo(kx + (i % 2 ? 5 : 0) + 4, H * i / 8); g.lineTo(W, H); g.lineTo(W, 0); g.fill(); g.restore();
    g.fillStyle = g.strokeStyle = '#1b1520'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(L, y); g.lineTo(kx, y); g.stroke();
    for (const bt of S.beats) {
      const x = X(bt.t), p = S.plan[bt.i], live = tick >= bt.t - bt.atk.windup - bt.delay, seen = (p && p.seen) || live; if (!seen) { g.fillStyle = 'rgba(233,221,194,.22)'; g.beginPath(); g.ellipse(x, y, 4, 4, 0, 0, 7); g.fill(); continue; }
      const on = live && !bt.done, r = on ? 9.5 : 7.5, blk = bt.atk.block, col = blk ? '#d23a24' : '#6a45d8'; g.fillStyle = col; g.strokeStyle = col; g.lineWidth = 2.6;
      if (bt.type === 'slam') { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }
      else if (bt.type === 'sweep') { g.beginPath(); g.arc(x, y - r * .35, r * 1.15, 0, Math.PI); g.fill(); }
      else if (bt.type === 'charge') { g.beginPath(); g.moveTo(x - r, y - r * .85); g.lineTo(x + r * 1.1, y); g.lineTo(x - r, y + r * .85); g.fill(); }
      else if (bt.type === 'double') { for (const s of [-1, 1]) { g.beginPath(); g.arc(x + s * r * .72, y, r * .66, 0, 7); g.fill(); } }
      else if (bt.type === 'triple') { for (const s of [-1, 0, 1]) g.fillRect(x + s * r * .8 - 2.2, y - r, 4.4, r * 2); }
      else if (bt.type === 'shade') { g.beginPath(); g.arc(x, y, r * .8, 0, 7); g.stroke(); g.beginPath(); g.moveTo(x - r * .5, y + r * .5); g.lineTo(x + r * .5, y - r * .5); g.stroke(); }
      else if (bt.type === 'cross') { g.beginPath(); g.moveTo(x - r * .7, y - r * .7); g.lineTo(x + r * .7, y + r * .7); g.moveTo(x + r * .7, y - r * .7); g.lineTo(x - r * .7, y + r * .7); g.stroke(); }
      else { for (const [a, b] of [[-.6, -.4], [.6, -.4], [0, .6]]) { g.beginPath(); g.arc(x + a * r, y + b * r, r * .34, 0, 7); g.fill(); } }
      if (!p || !p.known) { if (!bt.hap) continue; }
      const yy = H * .75, hap = Math.max(bt.hap, p?.hap || 0); g.lineWidth = 2.4;
      if (hap) { for (let k = 0; k < Math.min(hap, 4); k++) { const xx = x + (k - (Math.min(hap, 4) - 1) / 2) * 9; g.fillStyle = bt.hap || !bt.done ? '#f0a013' : 'rgba(27,21,32,.35)'; g.strokeStyle = '#1b1520'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(xx, yy - 6); g.lineTo(xx + 4.6, yy); g.lineTo(xx, yy + 6); g.lineTo(xx - 4.6, yy); g.closePath(); g.fill(); g.stroke(); } }
      else if (p && blk && p.deaths.length) { g.strokeStyle = '#c22a18'; g.beginPath(); g.moveTo(x - 5, yy - 5); g.lineTo(x + 5, yy + 5); g.moveTo(x + 5, yy - 5); g.lineTo(x - 5, yy + 5); g.stroke(); }
      else if (p && p.recvs.length) { g.strokeStyle = '#1b1520'; g.beginPath(); g.arc(x, yy, 5, 0, 7); g.stroke(); }
      else if (p && !blk && p.deaths.length) { g.strokeStyle = '#6a45d8'; g.beginPath(); g.moveTo(x - 4, yy - 4); g.lineTo(x + 4, yy + 4); g.moveTo(x + 4, yy - 4); g.lineTo(x - 4, yy + 4); g.stroke(); }
    }
    const px = X(tick); g.fillStyle = '#1b1520'; g.fillRect(px - 1.2, 9, 2.4, H - 20); g.fillStyle = '#d23a24'; g.beginPath(); g.moveTo(px - 6.5, 5); g.lineTo(px + 6.5, 5); g.lineTo(px, 14); g.fill();
  }
}
export { $, nth, count, SASH };
