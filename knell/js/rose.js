// KNELL — 장미창. 원탁에 앉은 얼굴들이 유리 조각으로 둘러앉은 창이 곧 화면이다.
// 종줄(가운데 종에서 뻗는 금줄)은 지금 조를 짜는 사람을, 바깥 테의 돌은 표를 보여 준다.
import { KNIGHT, img, YOU } from './cast.js';

const NS = 'http://www.w3.org/2000/svg';
let uid = 0;

function el(tag, attrs, parent) {
  const e = document.createElementNS(NS, tag);
  if (attrs) for (const k in attrs) e.setAttribute(k, attrs[k]);
  if (parent) parent.appendChild(e);
  return e;
}

const R_C = 318; // 조각 중심까지
const R_P = 84; // 조각 반지름
const GLASS = ['#1b2f78', '#5c1228', '#2e1f66', '#143e5c'];
const GLASS_HI = ['#2c49a8', '#8a1c3a', '#4a3496', '#1f5f86'];

const ICON = {
  sword: 'M0,-15 L3,-11 L3,5 L9,5 L9,9 L3,9 L3,15 L-3,15 L-3,9 L-9,9 L-9,5 L-3,5 L-3,-11 Z',
  candle: 'M0,-16 C5,-10 5,-6 0,-4 C-5,-6 -5,-10 0,-16 Z M-4,-1 L4,-1 L4,14 L-4,14 Z',
  drop: 'M0,-14 C7,-4 9,1 9,5 A9,9 0 0 1 -9,5 C-9,1 -7,-4 0,-14 Z',
  cross: 'M-3,-13 h6 v10 h10 v6 h-10 v10 h-6 v-10 h-10 v-6 h10 z',
  bell: 'M0,-15 C-7,-13 -9,-6 -9,2 L-9,6 L-13,11 L13,11 L9,6 L9,2 C9,-6 7,-13 0,-15 Z M-3,13 a3,3 0 0 0 6,0 Z',
  crest: 'M0,-46 L9,-34 L9,10 L30,10 L30,22 L9,22 L9,46 L-9,46 L-9,22 L-30,22 L-30,10 L-9,10 L-9,-34 Z',
};
const BELL_PATH = 'M-8,-109 C-22,-104 -26,-88 -26,-67 L-26,-57 L-36,-45 L36,-45 L26,-57 L26,-67 C26,-88 22,-104 8,-109 C8,-116 -8,-116 -8,-109 Z';

function sector(r1, r2, a0, a1) {
  const p = (r, a) => `${(r * Math.cos(a)).toFixed(1)},${(r * Math.sin(a)).toFixed(1)}`;
  return `M${p(r1, a0)} L${p(r2, a0)} A${r2},${r2} 0 0 1 ${p(r2, a1)} L${p(r1, a1)} A${r1},${r1} 0 0 0 ${p(r1, a0)} Z`;
}

// seats: 자리 순서대로의 기사 id.  onTap(id): 조각을 눌렀을 때.
// bottom: 이 자리가 창의 맨 아래에 오도록 돌린다(당신의 자리).
export function createRose(container, { seats, onTap, plain = false, bottom = null }) {
  const u = 'r' + ++uid;
  const n = seats.length;
  const step = (Math.PI * 2) / n;
  const base = bottom != null && seats.includes(bottom) ? Math.PI / 2 - seats.indexOf(bottom) * step : -Math.PI / 2;
  const ang = (i) => base + i * step;
  const svg = el('svg', { class: 'rose', viewBox: '-500 -500 1000 1000', role: 'img', 'aria-label': '기사단의 장미창' });

  const defs = el('defs', null, svg);
  el('circle', { r: R_P }, el('clipPath', { id: u + 'clip' }, defs));
  const lg = el('radialGradient', { id: u + 'light' }, defs);
  el('stop', { offset: '0', 'stop-color': '#fff6d8', 'stop-opacity': '.28' }, lg);
  el('stop', { offset: '1', 'stop-color': '#fff6d8', 'stop-opacity': '0' }, lg);
  const cg = el('radialGradient', { id: u + 'ctr' }, defs);
  el('stop', { offset: '0', 'stop-color': '#231d3d' }, cg);
  el('stop', { offset: '1', 'stop-color': '#0b0910' }, cg);
  const vg = el('radialGradient', { id: u + 'vig' }, defs);
  el('stop', { offset: '.55', 'stop-color': '#000', 'stop-opacity': '0' }, vg);
  el('stop', { offset: '1', 'stop-color': '#000', 'stop-opacity': '.55' }, vg);

  el('circle', { r: 494, fill: '#0c0a12' }, svg);

  // 유리
  const glass = el('g', { class: 'glass' }, svg);
  for (let i = 0; i < n; i++) {
    const a0 = ang(i) - step / 2;
    const a1 = ang(i) + step / 2;
    el('path', { d: sector(158, 470, a0, a1), fill: GLASS[i % 4] }, glass);
    el('path', { d: sector(404, 470, a0, a1), fill: GLASS_HI[i % 4], opacity: '.8' }, glass);
    el('path', { d: sector(158, 236, a0, a1), fill: GLASS_HI[(i + 2) % 4], opacity: '.55' }, glass);
    const deg = (ang(i) * 180) / Math.PI;
    el('path', { d: 'M162,0 Q196,-27 230,0 Q196,27 162,0 Z', fill: '#d49a35', stroke: '#07060a', 'stroke-width': 5, transform: `rotate(${deg})` }, glass);
    const b = ang(i) + step / 2;
    el('circle', { cx: 252 * Math.cos(b), cy: 252 * Math.sin(b), r: 15, fill: '#b3122a', stroke: '#07060a', 'stroke-width': 5 }, glass);
    el('circle', { cx: 446 * Math.cos(b), cy: 446 * Math.sin(b), r: 13, fill: '#d49a35', stroke: '#07060a', 'stroke-width': 5 }, glass);
  }
  el('circle', { r: 470, fill: `url(#${u}vig)` }, glass);
  if (!plain) el('circle', { class: 'light', r: 330, fill: `url(#${u}light)` }, svg);

  // 납틀
  for (let i = 0; i < n; i++) {
    const b = ang(i) + step / 2;
    el('line', { x1: 158 * Math.cos(b), y1: 158 * Math.sin(b), x2: 470 * Math.cos(b), y2: 470 * Math.sin(b), stroke: '#07060a', 'stroke-width': 9 }, svg);
  }
  el('circle', { r: 470, fill: 'none', stroke: '#07060a', 'stroke-width': 16 }, svg);
  el('circle', { r: 482, fill: 'none', stroke: '#c8a55a', 'stroke-width': 2.5, opacity: '.8' }, svg);
  el('circle', { r: 236, fill: 'none', stroke: '#07060a', 'stroke-width': 6 }, svg);
  el('circle', { r: 404, fill: 'none', stroke: '#07060a', 'stroke-width': 6 }, svg);

  // 가운데: 종
  const center = el('g', { class: 'center' }, svg);
  el('circle', { r: 158, fill: '#07060a' }, center);
  el('circle', { r: 148, fill: `url(#${u}ctr)`, stroke: '#c8a55a', 'stroke-width': 2.5 }, center);
  const bellG = el('g', { class: 'bell' }, center);
  el('path', { d: BELL_PATH, fill: '#c8a55a' }, bellG);
  el('circle', { cx: 0, cy: -38, r: 7, fill: '#c8a55a' }, bellG);
  const tTop = el('text', { class: 'ctr-top', y: 8, 'text-anchor': 'middle' }, center);
  const tMain = el('text', { class: 'ctr-main', y: 66, 'text-anchor': 'middle' }, center);
  const tSub = el('text', { class: 'ctr-sub', y: 106, 'text-anchor': 'middle' }, center);

  // 조각. 일곱 자리 이하면 조각을 키운다.
  const K = n <= 7 ? 1.3 : 1;
  const panes = {};
  seats.forEach((id, i) => {
    const a = ang(i);
    const you = id === YOU;
    const ox = Math.cos(a);
    const oy = Math.sin(a);
    const g = el('g', { class: 'pane', 'data-id': id, transform: `translate(${(R_C * ox).toFixed(1)},${(R_C * oy).toFixed(1)}) scale(${K})` }, svg);
    // 종줄: 가운데 종에서 이 자리까지
    el('line', { class: 'rope', x1: (-ox * 96).toFixed(1), y1: (-oy * 96).toFixed(1), x2: (-ox * (R_C - 150) / K).toFixed(1), y2: (-oy * (R_C - 150) / K).toFixed(1) }, g);
    el('circle', { r: 95, fill: '#07060a' }, g);
    if (you) {
      el('circle', { r: R_P, fill: '#16121f' }, g);
      el('path', { d: ICON.crest, fill: '#c8a55a', opacity: '.9', transform: 'translate(0,-14) scale(.9)' }, g);
    } else {
      const im = el('image', { x: -R_P, y: -R_P, width: R_P * 2, height: R_P * 2, 'clip-path': `url(#${u}clip)`, preserveAspectRatio: 'xMidYMid slice' }, g);
      im.setAttribute('href', img(id, 'face'));
    }
    el('circle', { class: 'tint', r: R_P }, g);
    el('path', { class: 'crack', d: 'M-62,-52 L-18,-12 L-40,34 M-18,-12 L26,-24 L62,-56 M26,-24 L42,36 L8,74 M-40,34 L-64,58' }, g);
    if (!plain) {
      el('rect', { class: 'plate', x: -R_P, y: 44, width: R_P * 2, height: 42, 'clip-path': `url(#${u}clip)` }, g);
      el('text', { class: 'name', y: 73 }, g).textContent = you ? '단장' : KNIGHT[id].name;
    }
    el('circle', { class: 'lead', r: 86 }, g);
    el('circle', { class: 'rim', r: 91 }, g);
    el('circle', { class: 'sel', r: 100 }, g);
    const badge = (cls, x, y, icon) => {
      const b = el('g', { class: 'badge ' + cls, transform: `translate(${x},${y})` }, g);
      el('circle', { r: 23 }, b);
      if (icon) el('path', { d: ICON[icon] }, b);
      return b;
    };
    badge('b-sword', 62, -62, 'sword');
    badge('b-bell', (-ox * 104).toFixed(1), (-oy * 104).toFixed(1), 'bell');
    const mark = badge('b-mark', -62, -62, null);
    const markT = el('text', { y: 12 }, mark);
    // 표: 바깥 테에 놓이는 돌
    const stone = el('g', { class: 'stone', transform: `translate(${(ox * 104).toFixed(1)},${(oy * 104).toFixed(1)})` }, g);
    el('circle', { r: 19 }, stone);
    const dots = el('g', { class: 'dots', transform: `translate(${(ox * 104).toFixed(1)},${(oy * 104).toFixed(1)})` }, g);
    for (let j = -1; j <= 1; j++) el('circle', { r: 4.2, cx: j * 12, cy: 0, style: `animation-delay:${(j + 1) * 0.18}s` }, dots);
    const hit = el('circle', { r: 98, fill: 'transparent' }, g);
    if (onTap) hit.addEventListener('click', () => onTap(id));
    panes[id] = { g, markT };
  });

  container.replaceChildren(svg);

  const MARKS = ['', '?', '', '✕']; // 2 = 흰 돌(글자 없음)
  return {
    el: svg,
    pane: (id) => panes[id].g,
    // view: { leader, team:[], pick:Set, votes:{id:true|false|'down'}, late:Set, marks:{id:0..3},
    //         speaking, target, dim:Set, fate:{id:'vamp'|'human'} }
    update(view) {
      for (const id of seats) {
        const p = panes[id];
        const c = ['pane'];
        if (id === YOU) c.push('is-you');
        if (view.leader === id) c.push('is-leader');
        if ((view.team && view.team.includes(id)) || (view.pick && view.pick.has(id))) c.push('in-squad');
        const v = view.votes ? view.votes[id] : undefined;
        if (v === 'down') c.push('vote-down');
        else if (v === true) c.push('vote-yes');
        else if (v === false) c.push('vote-no');
        if (view.late && view.late.has(id)) c.push('is-late');
        const f = view.fate ? view.fate[id] : null;
        const m = (view.marks && view.marks[id]) || 0;
        if (f) c.push('sure-' + f);
        else if (m) c.push('mark-' + m);
        if (view.speaking === id) c.push('is-speaking');
        if (view.target === id) c.push('is-target');
        if (view.dim && view.dim.has(id)) c.push('is-dim');
        p.g.setAttribute('class', c.join(' '));
        p.markT.textContent = f === 'vamp' ? '✕' : f === 'human' ? '' : MARKS[m];
      }
    },
    center(top, main, sub) {
      tTop.textContent = top || '';
      tMain.textContent = main || '';
      tSub.textContent = sub || '';
    },
    toll() {
      svg.classList.remove('toll');
      void svg.getBoundingClientRect();
      svg.classList.add('toll');
    },
    dark(on) {
      svg.classList.toggle('is-dark', !!on);
    },
  };
}
