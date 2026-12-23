// KNELL — 장미창. 열한 기사의 초상이 유리 조각으로 둘러앉은 창이 곧 화면이다.
// 곁자리(좌우로 붙은 조각)가 흡혈과 종 조각의 규칙을 그대로 보여 준다.
import { KNIGHT, img } from './data.js';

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
};
const BELL_PATH = 'M-8,-109 C-22,-104 -26,-88 -26,-67 L-26,-57 L-36,-45 L36,-45 L26,-57 L26,-67 C26,-88 22,-104 8,-109 C8,-116 -8,-116 -8,-109 Z';

function sector(r1, r2, a0, a1) {
  const p = (r, a) => `${(r * Math.cos(a)).toFixed(1)},${(r * Math.sin(a)).toFixed(1)}`;
  return `M${p(r1, a0)} L${p(r2, a0)} A${r2},${r2} 0 0 1 ${p(r2, a1)} L${p(r1, a1)} A${r1},${r1} 0 0 0 ${p(r1, a0)} Z`;
}

// seats: 자리 순서대로의 기사 id.  onTap(id): 조각을 눌렀을 때.
export function createRose(container, { seats, onTap, plain = false }) {
  const u = 'r' + ++uid;
  const n = seats.length;
  const step = (Math.PI * 2) / n;
  const ang = (i) => -Math.PI / 2 + i * step;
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

  // 조각
  const panes = {};
  seats.forEach((id, i) => {
    const a = ang(i);
    const g = el('g', { class: 'pane', 'data-id': id, transform: `translate(${(R_C * Math.cos(a)).toFixed(1)},${(R_C * Math.sin(a)).toFixed(1)})` }, svg);
    el('circle', { r: 95, fill: '#07060a' }, g);
    const im = el('image', { x: -R_P, y: -R_P, width: R_P * 2, height: R_P * 2, 'clip-path': `url(#${u}clip)`, preserveAspectRatio: 'xMidYMid slice' }, g);
    im.setAttribute('href', img(id, 'face'));
    el('circle', { class: 'tint', r: R_P }, g);
    el('path', { class: 'crack', d: 'M-62,-52 L-18,-12 L-40,34 M-18,-12 L26,-24 L62,-56 M26,-24 L42,36 L8,74 M-40,34 L-64,58' }, g);
    if (!plain) {
      el('rect', { class: 'plate', x: -R_P, y: 44, width: R_P * 2, height: 42, 'clip-path': `url(#${u}clip)` }, g);
      el('text', { class: 'name', y: 73 }, g).textContent = KNIGHT[id].name;
    }
    el('circle', { class: 'lead', r: 86 }, g);
    el('circle', { class: 'rim', r: 91 }, g);
    const doubt = el('circle', { class: 'doubt', r: 100, pathLength: 100, 'stroke-dasharray': '0 100', transform: 'rotate(-90)' }, g);
    el('circle', { class: 'sel', r: 100 }, g);
    // 체력: 창 바깥쪽으로 놓인 불씨
    const pips = el('g', { class: 'pips' }, g);
    const ox = Math.cos(a);
    const oy = Math.sin(a);
    const max = KNIGHT[id].hp;
    const pipEls = [];
    if (!plain) {
      for (let j = 0; j < max; j++) {
        const off = (j - (max - 1) / 2) * 15;
        pipEls.push(el('circle', { class: 'pip', r: 5.2, cx: (ox * 112 - oy * off).toFixed(1), cy: (oy * 112 + ox * off).toFixed(1) }, pips));
      }
    }
    const badge = (cls, x, y, icon) => {
      const b = el('g', { class: 'badge ' + cls, transform: `translate(${x},${y})` }, g);
      el('circle', { r: 23 }, b);
      if (icon) el('path', { d: ICON[icon] }, b);
      return b;
    };
    badge('b-sword', 60, -60, 'sword');
    badge('b-candle', 60, -60, 'candle');
    badge('b-drop', 60, -60, 'drop');
    badge('b-cross', 60, -60, 'cross');
    const mark = badge('b-mark', -60, -60, null);
    const markT = el('text', { y: 12 }, mark);
    const hit = el('circle', { r: 98, fill: 'transparent' }, g);
    if (onTap) hit.addEventListener('click', () => onTap(id));
    panes[id] = { g, doubt, pipEls, markT };
  });

  container.replaceChildren(svg);

  const MARKS = ['', '?', '', '✕']; // 2 = 흰 돌(글자 없음)
  return {
    el: svg,
    pane: (id) => panes[id].g,
    // view: { k:{id:{alive,fate,hp,maxHp,weak,hurt,pale,mark}}, squad:[], keeper, sure:{}, doubt:{}, dim:Set, focus }
    update(view) {
      for (const id of seats) {
        const p = panes[id];
        const k = view.k[id];
        const sure = view.sure ? view.sure[id] : null;
        const c = ['pane'];
        if (!k.alive) c.push('is-dead', 'fate-' + k.fate);
        else {
          if (k.weak > 0) c.push('is-weak');
          if (k.pale > 0) c.push('is-pale');
          if (k.hurt > 0) c.push('is-hurt');
          if (view.squad && view.squad.includes(id)) c.push('in-squad');
          if (view.keeper === id) c.push('is-keeper');
          if (sure) c.push('sure-' + sure);
          else if (k.mark) c.push('mark-' + k.mark);
          if (view.dim && view.dim.has(id)) c.push('is-dim');
          if (view.focus === id) c.push('is-focus');
        }
        const d = view.doubt && k.alive && !sure ? view.doubt[id] : 0;
        if (d > 0) c.push('has-doubt');
        p.doubt.setAttribute('stroke-dasharray', `${(d * 100).toFixed(1)} 100`);
        p.g.setAttribute('class', c.join(' '));
        p.markT.textContent = !k.alive ? '' : sure === 'human' ? '' : sure === 'vamp' ? '✕' : MARKS[k.mark || 0];
        p.pipEls.forEach((e, j) => e.setAttribute('class', j < k.hp ? 'pip' : 'pip off'));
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
