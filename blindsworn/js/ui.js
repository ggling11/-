/* 글자 — 뜬 눈의 말과 감은 눈의 말 */
const UI = (() => {
  const $ = id => document.getElementById(id); let el = {}, cur = null, tapWait = null;
  function init() { ['say', 'who', 'lie', 'truth', 'hint', 'narr', 'narrLie', 'narrTruth', 'menu', 'hub', 'title', 'end', 'pause', 'dead', 'choice', 'oathCard'].forEach(k => el[k] = $(k)); }
  const pair = l => Array.isArray(l) ? l : [l, null];
  const wrap = (node, text) => { node.textContent = ''; [...text].forEach(ch => { const s = document.createElement('i'); s.textContent = ch; node.append(s); }); };
  function show(node, on) { node.hidden = !on; }
  /* 결투 중 대사. o.need = 감고 들어야 하는 시간 */
  function say(line, o = {}) { const [a, b] = pair(line); cur = { a, b, k: 0, heard: false, o }; el.who.textContent = o.who || ''; el.lie.textContent = a; wrap(el.truth, b || a); el.say.className = 'say' + (b ? ' two' : ''); show(el.say, true); void el.say.offsetWidth; el.say.classList.add('in'); }
  function unsay() { cur = null; el.say.classList.remove('in'); show(el.say, false); }
  function sayTick(dt, closed) { // 감고 있는 동안만 진실이 한 글자씩 새어 나온다
    if (!cur) return false; el.say.classList.toggle('shut', closed); if (!cur.b) return false;
    if (closed && cur.k < 1) { const before = Math.floor(cur.k * 6); cur.k = Math.min(1, cur.k + dt / (cur.o.need || 1.2)); if (Math.floor(cur.k * 6) !== before) SND.whisper(); const n = el.truth.children.length, m = Math.ceil(cur.k * n); for (let i = 0; i < n; i++) el.truth.children[i].className = i < m ? 'on' : ''; if (cur.k >= 1 && !cur.heard) { cur.heard = true; el.say.classList.add('heard'); return true; } }
    return false;
  }
  function hint(t, cls = '') { if (!t) { show(el.hint, false); el.hint.dataset.t = ''; return; } if (el.hint.dataset.t === t) return; el.hint.dataset.t = t; el.hint.innerHTML = ''; t.split('\n').forEach(q => { const p = document.createElement('p'); p.textContent = q; el.hint.append(p); }); el.hint.className = 'hint ' + cls; show(el.hint, true); }
  /* 가운데 서술. 한 줄씩, 누르면 다음 */
  function narrate(line, cls = '') { const [a, b] = pair(line); el.narrLie.textContent = a || ''; el.narrTruth.textContent = b || a || ''; el.narr.className = 'narr ' + cls + (b ? ' two' : ''); show(el.narr, !!(a || b)); void el.narr.offsetWidth; el.narr.classList.add('in'); }
  function unnarrate() { show(el.narr, false); el.narr.classList.remove('in'); }
  function eyes(closed) { document.body.classList.toggle('shut', closed); }
  function wait(ms) { return new Promise(r => setTimeout(r, ms)); }
  function tap(timeout) { return new Promise(r => { let to; const f = () => { clearTimeout(to); tapWait = null; r('tap'); }; tapWait = f; if (timeout) to = setTimeout(() => { tapWait = null; r('time'); }, timeout); }); }
  function onTap() { if (tapWait) { SND.page(); tapWait(); return true; } return false; }
  async function lines(arr, o = {}) { for (const l of arr) { narrate(l, o.cls); await wait(o.min || 350); await tap(o.auto ? 1400 + pair(l)[0].length * 95 : 0); } if (!o.keep) unnarrate(); }
  const touch = () => matchMedia('(pointer: coarse)').matches;
  return { init, el, $, show, say, unsay, sayTick, hint, narrate, unnarrate, lines, wait, tap, onTap, eyes, pair, touch, get cur() { return cur; }, cancelTap() { tapWait = null; } };
})();
