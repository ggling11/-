// KNELL — 장면들: 서막, 패 받기, 이름을 부른다, 결말.
// 화면을 누르면 기다림을 건너뛴다. 단추는 장면이 다 펼쳐진 뒤에 나온다.
import { audio } from './audio.js';
import { fx } from './fx.js';
import { KNIGHT, SQUIRE, img, nameOf, YOU } from './cast.js';
import { INTRO, ENDINGS } from './text.js';
import { createRose } from './rose.js';

const $ = (id) => document.getElementById(id);
let skip = false;
let waiter = null;
export let instant = false; // 검사용: 기다림을 없앤다
export const setInstant = (v) => (instant = v);

function wait(ms) {
  if (skip || instant) return Promise.resolve();
  return new Promise((res) => {
    const t = setTimeout(() => {
      waiter = null;
      res();
    }, ms);
    waiter = () => {
      clearTimeout(t);
      waiter = null;
      res();
    };
  });
}

function h(tag, cls, html) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (html != null) e.innerHTML = html;
  return e;
}

function open() {
  const body = $('sceneBody');
  const foot = $('sceneFoot');
  body.replaceChildren();
  foot.replaceChildren();
  body.className = 'scene-body';
  body.scrollTop = 0;
  skip = false;
  body.onclick = () => {
    skip = true;
    if (waiter) waiter();
  };
  return { body, foot };
}

function buttons(foot, list) {
  return new Promise((res) => {
    skip = false;
    foot.replaceChildren();
    for (const b of list) {
      const el = h('button', 'btn fade-in ' + (b.cls || ''), b.label);
      el.dataset.v = b.value;
      el.onclick = (e) => {
        e.stopPropagation();
        audio.unlock();
        audio.ui();
        res(b.value);
      };
      foot.appendChild(el);
    }
  });
}

function medal(id, cls) {
  const m = h('div', 'medal ' + (cls || ''));
  const i = h('i');
  if (id !== YOU) i.style.backgroundImage = `url(${img(id, 'face')})`;
  m.append(i, h('span', null, nameOf(id)));
  return m;
}

function flash(body, red) {
  const f = h('div', 'flash go' + (red ? ' red' : ''));
  body.appendChild(f);
  setTimeout(() => f.remove(), 600);
}

// ───────────────────────── 서막
export async function intro() {
  const { body, foot } = open();
  for (let i = 0; i < INTRO.length; i++) {
    body.replaceChildren();
    if (i === 2) body.appendChild(medal(SQUIRE.id, 'big fade-in'));
    body.appendChild(h('p', 'scene-text fade-in', INTRO[i]));
    if (i === 0) audio.tollLow();
    const last = i === INTRO.length - 1;
    const list = [{ label: last ? '패를 받는다' : '다음', value: 'next', cls: last ? 'btn-primary' : '' }];
    if (!last) list.push({ label: '건너뛴다', value: 'skip', cls: 'btn-quiet' });
    if ((await buttons(foot, list)) === 'skip') break;
  }
}

// ───────────────────────── 패 받기: 이번 판에 당신은 누구인가
export async function role(vamp, partner) {
  const { body, foot } = open();
  body.appendChild(h('p', 'scene-kicker fade-in', 'SORS'));
  body.appendChild(h('p', 'scene-text dim fade-in', '아이가 패를 한 장씩 돌린다.\n당신 앞에도 한 장.'));
  await buttons(foot, [{ label: '패를 뒤집는다', value: 1, cls: 'btn-primary' }]);
  body.replaceChildren();
  body.appendChild(h('p', 'scene-kicker', 'SORS'));
  const card = h('div', 'rolecard fade-in' + (vamp ? ' vamp' : ''), vamp ? '혈족<small>피를 낼 수 있다</small>' : '사람<small>지킴만 낼 수 있다</small>');
  body.appendChild(card);
  if (vamp) {
    audio.tollSour();
    flash(body, true);
    const row = h('div', 'medals fade-in');
    row.appendChild(medal(partner, 'blood'));
    body.appendChild(row);
    body.appendChild(h('p', 'scene-text fade-in', `또 하나는 <span class="hot">${nameOf(partner)}</span>.\n성문을 세 번 열면 된다.\n들키지 않고.`));
  } else {
    audio.pick();
    body.appendChild(h('p', 'scene-text fade-in', '둘이 누군지는 모른다.\n세 밤을 지키면 된다.\n그리고 이름 둘.'));
  }
  await wait(400);
  await buttons(foot, [{ label: '원탁에 앉는다', value: 1, cls: vamp ? 'btn-blood' : 'btn-primary' }]);
}

// ───────────────────────── 이름을 부른다: 초상이 깨진다
export async function verdict(id, vamp, more) {
  const { body, foot } = open();
  const kd = KNIGHT[id];
  body.appendChild(h('p', 'scene-kicker', 'NOMEN'));
  const frame = h('div', 'verdict-frame fade-in');
  const art = h('div', 'art');
  art.style.backgroundImage = `url(${img(id, 'full')})`;
  frame.appendChild(art);
  body.appendChild(frame);
  const image = new Image();
  image.src = img(id, 'full');
  const name = h('p', 'scene-title', kd.name);
  body.appendChild(name);
  const text = h('p', 'quote');
  text.style.visibility = 'hidden';
  text.textContent = vamp ? kd.lastVamp : kd.lastHuman;
  body.appendChild(text);

  audio.heartbeat();
  await wait(1300);
  if (vamp) {
    frame.classList.add('vamp');
    audio.tollSour();
  } else audio.heartbeat();
  text.style.visibility = '';
  text.classList.add('fade-in');
  await wait(2600);
  skip = false;
  const rect = frame.getBoundingClientRect();
  if (!instant) fx.shatter(image, rect, vamp ? { tint: 'rgba(0,0,0,.72)', edge: 'rgba(255,74,92,.9)' } : { tint: 'rgba(179,18,42,.4)', edge: 'rgba(242,220,156,.9)' });
  frame.classList.add('gone');
  audio.shatter();
  flash(body, !vamp);
  await wait(1100);
  if (!vamp) audio.tollLow();
  text.remove();
  name.innerHTML = vamp ? `<span class="gold">혈족이었다.</span>` : `<span class="hot">사람이었다.</span>`;
  name.classList.add('fade-in');
  await wait(500);
  await buttons(foot, [{ label: more ? '다음 이름' : '동이 튼다', value: 1 }]);
}

// ───────────────────────── 결말
// e: { key, seats, fate:{id:'vamp'|'human'}, vamps:[id], rows:[[label, value]], good }
export async function ending(e) {
  const { body, foot } = open();
  const E = ENDINGS[e.key];
  body.classList.add('is-ending');
  body.appendChild(h('p', 'scene-kicker fade-in', E.sub));
  body.appendChild(h('h2', 'scene-title fade-in', E.title));
  if (e.good) audio.dawn();
  else audio.tollLow();
  const box = h('div', 'final-rose fade-in');
  body.appendChild(box);
  const rose = createRose(box, { seats: e.seats, plain: true, bottom: YOU });
  rose.update({ fate: e.fate });
  if (!e.good) rose.dark(true);
  body.appendChild(h('p', 'scene-text fade-in', E.text));
  await wait(1600);
  const reveal = h('p', 'scene-text dim fade-in');
  reveal.innerHTML = `혈족은 <span class="hot">${e.vamps.map(nameOf).join(', ')}</span>.`;
  body.appendChild(reveal);
  const dl = h('dl', 'stats fade-in');
  for (const [a, b] of e.rows) {
    dl.appendChild(h('dt', null, a));
    dl.appendChild(h('dd', null, b));
  }
  body.appendChild(dl);
  await wait(300);
  return buttons(foot, [
    { label: '복기한다', value: 'review', cls: 'btn-primary' },
    { label: '다시 앉는다', value: 'again' },
    { label: '표지로', value: 'title', cls: 'btn-quiet' },
  ]);
}

export async function endingButtons() {
  return buttons($('sceneFoot'), [
    { label: '복기한다', value: 'review', cls: 'btn-primary' },
    { label: '다시 앉는다', value: 'again' },
    { label: '표지로', value: 'title', cls: 'btn-quiet' },
  ]);
}
