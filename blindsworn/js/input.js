/* 입력 — 하나의 몸짓: 누르면 눈을 감고, 그으면 눈을 뜨며 벤다.
   터치·마우스·펜은 모두 같은 길로 온다. 키보드는 스페이스(감기) + 방향키/WASD(긋기). */
const IN = (() => {
  const S = { down: false, x: 0, y: 0, px: .5, py: .4, t0: 0, flicked: false };
  let onFlick = () => {}, onTap = () => {}, onDown = () => {}, onUp = () => {}, hist = [], pid = null, last = null, keys = {}, combo = null, comboT = 0, kHold = false;
  const thr = () => Math.max(20, Math.min(innerWidth, innerHeight) * .052), now = () => performance.now();
  function init(el) {
    el.addEventListener('pointerdown', e => { if (pid !== null || e.button > 0) return; pid = e.pointerId; try { el.setPointerCapture(pid); } catch (_) {} S.down = true; S.flicked = false; S.x = e.clientX; S.y = e.clientY; S.t0 = now(); look(e); hist = [[e.clientX, e.clientY, now()]]; last = null; onDown(); });
    el.addEventListener('pointermove', e => { look(e); if (e.pointerId !== pid) return; const ev = e.getCoalescedEvents ? e.getCoalescedEvents() : [e]; (ev.length ? ev : [e]).forEach(q => move(q.clientX, q.clientY)); });
    const up = e => { if (e.pointerId !== pid) return; pid = null; const tap = !S.flicked && now() - S.t0 < 320 && Math.hypot(e.clientX - S.x, e.clientY - S.y) < thr(); S.down = false; onUp(); if (tap && e.type === 'pointerup') onTap(); };
    el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up); el.addEventListener('contextmenu', e => e.preventDefault());
    addEventListener('keydown', kd); addEventListener('keyup', ku); addEventListener('blur', () => { if (S.down) { pid = null; kHold = false; keys = {}; S.down = false; onUp(); } });
  }
  function look(e) { S.px = e.clientX / innerWidth; S.py = e.clientY / innerHeight; }
  function move(x, y) {
    const t = now(); hist.push([x, y, t]); while (hist.length > 2 && t - hist[0][2] > 120) hist.shift();
    if (last) { // 한 번 그은 뒤에는, 멈추거나 꺾어야 다시 긋는다
      const q = hist[Math.max(0, hist.length - 3)], vx = x - q[0], vy = y - q[1], v = Math.hypot(vx, vy), turn = v > 3 && (vx * last[0] + vy * last[1]) / v < .35, idle = t - last[2] > 90 && v < 3;
      if (turn || idle || t - last[2] > 260) { last = null; hist = [[x, y, t]]; } return;
    }
    const [ax, ay] = hist[0], dx = x - ax, dy = y - ay, d = Math.hypot(dx, dy); if (d < thr()) return;
    last = [dx / d, dy / d, t]; hist = [[x, y, t]]; S.flicked = true; onFlick(Math.atan2(dy, dx), t);
  }
  const KD = { ArrowRight: [1, 0], ArrowLeft: [-1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1], KeyD: [1, 0], KeyA: [-1, 0], KeyW: [0, -1], KeyS: [0, 1] };
  function kd(e) {
    if (e.target && /INPUT|SELECT|TEXTAREA/.test(e.target.tagName)) return;
    if (e.code === 'Space') { if (e.target && e.target.tagName === 'BUTTON' && e.target.offsetParent) return; e.preventDefault(); if (e.repeat || S.down) return; kHold = true; S.down = true; S.flicked = false; S.t0 = now(); onDown(); return; }
    if (e.code === 'Enter' && !(e.target && e.target.tagName === 'BUTTON')) { if (!e.repeat) onTap(); return; }
    const k = KD[e.code]; if (!k) return; e.preventDefault(); if (e.repeat) return; keys[e.code] = [k[0], k[1], now()];
    if (!combo) { comboT = keys[e.code][2]; combo = setTimeout(fire, 38); } else { clearTimeout(combo); fire(); }
  }
  function fire() { combo = null; let x = 0, y = 0; for (const k in keys) if (keys[k][2] >= comboT) { x += keys[k][0]; y += keys[k][1]; } if (x || y) { S.flicked = true; onFlick(Math.atan2(Math.sign(y), Math.sign(x)), comboT); } }
  function ku(e) { if (e.code === 'Space' && kHold) { kHold = false; const tap = !S.flicked && now() - S.t0 < 260; S.down = false; onUp(); if (tap) onTap(); } if (keys[e.code]) { if (combo) { clearTimeout(combo); fire(); } delete keys[e.code]; } }
  return { init, S, bind(h) { onFlick = h.flick || (() => {}); onTap = h.tap || (() => {}); onDown = h.down || (() => {}); onUp = h.up || (() => {}); } };
})();
