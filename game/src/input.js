// 입력: 키보드(혼자/둘이), 게임패드, 마우스. 눌린 순간(edge)은 시뮬레이션이 가져갈 때까지 남는다.
const MOVE = [{ KeyW: [0, -1], KeyS: [0, 1], KeyA: [-1, 0], KeyD: [1, 0] }, { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }];
const ACT = [{ KeyF: 'strike', KeyG: 'recv', Space: 'dash', ShiftLeft: 'dash' }, { KeyK: 'strike', KeyL: 'recv', KeyJ: 'dash', ShiftRight: 'dash' }];
export class Input {
  constructor() {
    this.down = new Set(); this.edge = [{}, {}]; this.nav = {}; this.duo = false; this.dev = 'key'; this.fast = false; this.any = false; this.padPrev = [];
    addEventListener('keydown', e => {
      if (e.metaKey || e.ctrlKey || e.altKey) return; if (/^(Arrow|Space|Tab)/.test(e.code)) e.preventDefault(); if (e.repeat) return; this.dev = 'key'; this.down.add(e.code); this.any = true; if (MOVE[0][e.code]) this.hand = 'wasd'; else if (MOVE[1][e.code]) this.hand = 'arrow';
      for (const s of [0, 1]) { const a = ACT[s][e.code]; if (a) this.edge[this.duo ? s : 0][a] = true; }
      const n = { ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down', ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', Enter: 'ok', Space: 'ok', KeyF: 'ok', KeyK: 'ok', Escape: 'esc', KeyR: 'fold', KeyM: 'mute', KeyP: 'esc' }[e.code]; if (n) this.nav[n] = true;
    });
    addEventListener('keyup', e => this.down.delete(e.code)); addEventListener('blur', () => { this.down.clear(); this.blur = true; });
    const view = document.getElementById('view');
    view.addEventListener('pointerdown', e => { this.any = true; if (e.pointerType !== 'mouse') { this.nav.tap = true; return; } this.dev = 'key'; if (e.button === 0) { this.edge[0].strike = true; this.nav.tap = true; } if (e.button === 2) this.edge[0].recv = true; });
    view.addEventListener('contextmenu', e => e.preventDefault());
  }
  pads() {
    const P = (navigator.getGamepads ? [...navigator.getGamepads()] : []).filter(Boolean).slice(0, 2); this.stick = [null, null]; this.padFast = false;
    P.forEach((p, i) => {
      const s = this.duo ? (P.length > 1 ? i : 1) : 0, pr = this.padPrev[i] || [], b = k => !!p.buttons[k]?.pressed, hit = k => b(k) && !pr[k]; let x = p.axes[0] || 0, y = p.axes[1] || 0; if (Math.hypot(x, y) < .22) x = y = 0; if (b(14)) x = -1; if (b(15)) x = 1; if (b(12)) y = -1; if (b(13)) y = 1; if (x || y) { this.stick[s] = [x, y]; this.dev = 'pad'; }
      if (hit(2)) this.edge[s].strike = true; if (hit(1) || hit(4) || hit(5)) this.edge[s].recv = true; if (hit(0)) this.edge[s].dash = true; if (b(7)) this.padFast = true;
      if (hit(0) || hit(2)) this.nav.ok = true; if (hit(9)) this.nav.esc = true; if (hit(8)) this.nav.fold = true; const py = pr.y || 0, px = pr.x || 0; if (y < -.5 && py >= -.5) this.nav.up = true; if (y > .5 && py <= .5) this.nav.down = true; if (x < -.5 && px >= -.5) this.nav.left = true; if (x > .5 && px <= .5) this.nav.right = true;
      const now = p.buttons.map(q => q.pressed); if (now.some((v, k) => v && !pr[k])) { this.any = true; this.dev = 'pad'; } now.x = x; now.y = y; this.padPrev[i] = now;
    });
    this.fast = this.down.has('Tab') || this.padFast;
  }
  get(seat) {
    let x = 0, z = 0; for (const s of [0, 1]) if (!this.duo || s === seat) for (const k in MOVE[s]) if (this.down.has(k)) { x += MOVE[s][k][0]; z += MOVE[s][k][1]; }
    const st = this.stick?.[seat]; if (st) { x += st[0]; z += st[1]; } const e = this.edge[seat]; this.edge[seat] = {}; return { mx: x, mz: z, recv: !!e.recv, strike: !!e.strike, dash: !!e.dash };
  }
  clear() { this.edge = [{}, {}]; }
  endFrame() { this.nav = {}; this.any = false; this.blur = false; }
  label(a) { const p = this.dev === 'pad', ar = this.hand === 'arrow'; if (a === 'move') return p ? '왼쪽 스틱' : '<kbd>WASD</kbd> 또는 <kbd>화살표</kbd>'; const K = { strike: p ? 'X' : this.duo ? 'F · K' : ar ? 'F' : 'K', recv: p ? 'B' : this.duo ? 'G · L' : ar ? 'G' : 'L', dash: p ? 'A' : this.duo ? 'Space · J' : 'Space', fast: p ? 'RT' : 'Tab', fold: p ? 'Back' : 'R' }, W = { strike: ' 치기', recv: ' 받기', dash: ' 회피', fast: '', fold: '' }; return `<kbd>${K[a]}</kbd>${W[a]}`; }
}
