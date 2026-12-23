// KNELL — 장면들: 서막, 귀환의 종, 밤사이, 심판, 월식, 결말.
// 화면을 누르면 기다림을 건너뛴다. 단추는 장면이 다 펼쳐진 뒤에 나온다.
import { audio } from './audio.js';
import { fx } from './fx.js';
import { KNIGHT, SQUIRE, img, josa, INTRO, ENDINGS, reportLine, countWord } from './data.js';
import { seatNeighbors } from './logic.js';
import { createRose } from './rose.js';

const $ = (id) => document.getElementById(id);
let skip = false;
let waiter = null;

function wait(ms) {
  if (skip) return Promise.resolve();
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
  i.style.backgroundImage = `url(${img(id, 'face')})`;
  m.append(i, h('span', null, id === SQUIRE.id ? SQUIRE.name : KNIGHT[id].name));
  return m;
}

function flash(body, red) {
  const f = h('div', 'flash go' + (red ? ' red' : ''));
  body.appendChild(f);
  setTimeout(() => f.remove(), 600);
}

const BELL_SVG = `<svg viewBox="0 0 200 200" aria-hidden="true">
  <rect x="58" y="10" width="84" height="12" fill="#3b3542"/><rect x="94" y="18" width="12" height="14" fill="#c8a55a"/>
  <g class="bell-body">
    <path d="M100,30 C78,36 64,60 62,104 L60,128 L44,150 L156,150 L140,128 L138,104 C136,60 122,36 100,30 Z" fill="#c8a55a"/>
    <path d="M100,30 C86,36 78,60 76,104 L74,128 L62,150 L44,150 L60,128 L62,104 C64,60 78,36 100,30 Z" fill="#f2dc9c" opacity=".55"/>
    <rect x="48" y="132" width="104" height="5" fill="#8d7440"/>
    <circle cx="100" cy="162" r="11" fill="#8d7440"/>
  </g></svg>`;

// ───────────────────────── 서막
export async function intro() {
  const { body, foot } = open();
  for (let i = 0; i < INTRO.length; i++) {
    body.replaceChildren();
    if (i === 2) body.appendChild(medal(SQUIRE.id, 'big fade-in'));
    body.appendChild(h('p', 'scene-text fade-in', INTRO[i]));
    if (i === 0) audio.tollLow();
    const list = [{ label: i === INTRO.length - 1 ? '첫 번째 밤으로' : '다음', value: 'next', cls: i === INTRO.length - 1 ? 'btn-primary' : '' }];
    if (i < INTRO.length - 1) list.push({ label: '건너뛴다', value: 'skip', cls: 'btn-quiet' });
    if ((await buttons(foot, list)) === 'skip') break;
  }
}

// ───────────────────────── 귀환: 종이 분대 안의 혈족 수만큼 운다
export async function bell(st, rec) {
  const { body, foot } = open();
  body.appendChild(h('p', 'scene-kicker', 'REDITUS'));
  const stage = h('div', 'bell-stage', BELL_SVG);
  body.appendChild(stage);
  const row = h('div', 'medals');
  for (const id of rec.squad) row.appendChild(medal(id, st.k[id].hurt > 0 ? 'down' : ''));
  body.appendChild(row);
  const tolls = h('div', 'tolls');
  body.appendChild(tolls);
  const text = h('p', 'scene-text', rec.won ? '분대가 문을 지난다.' : '분대는 쓰러진 채 실려 왔다.\n성문의 봉인이 하나 깨졌다.');
  body.appendChild(text);

  await wait(900);
  stage.classList.add('tremble');
  audio.heartbeat();
  await wait(1500);
  stage.classList.remove('tremble');
  for (let i = 0; i < rec.bell; i++) {
    stage.classList.remove('swing');
    void stage.offsetWidth;
    stage.classList.add('swing');
    audio.toll();
    flash(body, true);
    tolls.appendChild(h('span', null, 'I'));
    await wait(1700);
  }
  const size = rec.squad.length;
  if (rec.bell === 0) {
    audio.silence();
    text.innerHTML = `종은 울리지 않았다.\n<span class="gold">${size === 1 ? '그는' : countWord(size) + ' 사람 모두'} 사람이다.</span>`;
  } else {
    const who = rec.bell === size ? (size === 1 ? '그는' : '모두가') : `${countWord(rec.bell)} 명은`;
    text.innerHTML = `종이 ${countWord(rec.bell)} 번 울었다.\n<span class="hot">이 가운데 ${who} 사람이 아니다.</span>`;
  }
  text.classList.add('fade-in');
  await wait(500);
  await buttons(foot, [{ label: '밤이 깊어진다', value: 1 }]);
}

// ───────────────────────── 한밤: 누가 피를 잃었는가, 불침번은 무엇을 세었는가
export async function matins(st, rec) {
  const { body, foot } = open();
  body.appendChild(h('p', 'scene-kicker', 'MATUTINUM'));
  if (rec.feed) {
    const v = rec.feed.victim;
    const name = KNIGHT[v].name;
    const m = medal(v, 'big fade-in');
    body.appendChild(m);
    const text = h('p', 'scene-text fade-in');
    body.appendChild(text);
    audio.heartbeat();
    await wait(700);
    m.classList.add(rec.feed.died ? 'down' : 'pale');
    if (rec.feed.where === 'home') {
      const nb = seatNeighbors(st, v).filter((x) => rec.stayers.includes(x));
      const nbText = nb.length ? `그 밤, 곁자리에 남아 있던 이는 ${nb.length > 1 ? josa(KNIGHT[nb[0]].name, '과/와') + ' ' + KNIGHT[nb[1]].name : KNIGHT[nb[0]].name}.` : '';
      text.innerHTML = `밤사이, 성당에 남은 ${josa(name, '이/가')} 피를 잃었다.\n<span class="hot">${nbText}</span>`;
    } else {
      text.innerHTML = `돌아오는 길에 ${josa(name, '이/가')} 쓰러졌다.\n목에 두 개의 자국.\n<span class="hot">함께 나간 분대 안에 혈족이 있다.</span>`;
    }
    await wait(900);
    const more = h('p', 'scene-text dim fade-in');
    more.textContent = rec.feed.died ? `두 번째였다. ${josa(name, '은/는')} 깨어나지 못했다.` : `피를 잃은 자는 사람이다. ${josa(name, '은/는')} 다음 밤을 쉬어야 한다. 한 번 더 잃으면 죽는다.`;
    if (rec.feed.died) audio.tollLow();
    body.appendChild(more);
  } else {
    body.appendChild(h('p', 'scene-title fade-in', '조용한 밤'));
    body.appendChild(h('p', 'scene-text fade-in', '아무도 피를 잃지 않았다.'));
    body.appendChild(h('p', 'scene-text dim fade-in', '혈족은 오늘 밤 마실 사람을 찾지 못했다. 분대에도, 곁자리에도.'));
    audio.silence();
  }
  await wait(400);
  await buttons(foot, [{ label: rec.keeper ? '불침번을 부른다' : '새벽을 기다린다', value: 1 }]);

  if (rec.keeper) {
    body.replaceChildren();
    body.appendChild(h('p', 'scene-kicker', 'VIGILIA'));
    const k = rec.keeper;
    if (rec.report) {
      body.appendChild(medal(k, 'big fade-in'));
      await wait(500);
      audio.pick();
      body.appendChild(h('p', 'quote fade-in', reportLine(k, rec.report.neighbors, rec.report.n)));
      body.appendChild(h('p', 'scene-text dim fade-in', '사람이라면 참말이다.\n혈족이라면 반드시 틀린 수를 말한다.'));
    } else {
      body.appendChild(medal(k, 'big down fade-in'));
      body.appendChild(h('p', 'scene-text fade-in', st.k[k].alive ? `${KNIGHT[k].name}의 곁자리는 비어 있다.\n조각이 셀 숨결이 없다.` : `불침번 ${josa(KNIGHT[k].name, '은/는')} 보고하지 못했다.`));
    }
    await wait(400);
    await buttons(foot, [{ label: '새벽을 기다린다', value: 1 }]);
  }
}

// ───────────────────────── 심판
export async function execution(st, id, vamp) {
  const { body, foot } = open();
  const kd = KNIGHT[id];
  body.appendChild(h('p', 'scene-kicker', 'IUDICIUM'));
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
  fx.shatter(image, rect, vamp ? { tint: 'rgba(0,0,0,.72)', edge: 'rgba(255,74,92,.9)' } : { tint: 'rgba(179,18,42,.4)', edge: 'rgba(242,220,156,.9)' });
  frame.classList.add('gone');
  audio.shatter();
  flash(body, !vamp);
  await wait(1100);
  if (!vamp) audio.tollLow();
  text.remove();
  name.innerHTML = vamp ? `<span class="gold">혈족이었다.</span>` : `<span class="hot">사람이었다.</span>`;
  name.classList.add('fade-in');
  body.appendChild(
    h(
      'p',
      'scene-text dim fade-in',
      vamp
        ? `장미창의 조각 하나가 검게 꺼졌다.\n${st.vampCount - st.evidence.filter((e) => e.t === 'exec' && e.vamp).length > 0 ? '아직 남아 있다.' : '종이 처음으로 조용해졌다.'}`
        : '남은 기사들의 손이 떨린다.\n받기와 합의 판정이 좁아진다.',
    ),
  );
  await wait(500);
  await buttons(foot, [{ label: '다음 밤으로', value: 1 }]);
}

// ───────────────────────── 월식: 남은 혈족이 본색을 드러낸다
export async function eclipse(st, squad, vamps) {
  const { body, foot } = open();
  body.appendChild(h('p', 'scene-kicker', 'ECLIPSIS'));
  const moon = h('div', 'eclipse');
  body.appendChild(moon);
  const text = h('p', 'scene-text fade-in', '여섯 번째 밤.\n달이 가려진다.');
  body.appendChild(text);
  await wait(900);
  moon.classList.add('dark');
  audio.howl(3);
  await wait(3400);
  if (!vamps.length) {
    audio.silence();
    text.innerHTML = '종은 울리지 않았다.\n<span class="gold">성당 안에 혈족은 없다.</span>\n\n남은 것은 문 밖의 밤뿐.';
    await wait(600);
    await buttons(foot, [{ label: '성문을 연다', value: 1, cls: 'btn-primary' }]);
    return;
  }
  moon.remove();
  text.remove();
  const row = h('div', 'medals');
  body.appendChild(row);
  for (const v of vamps) {
    const m = medal(v, 'big fade-in');
    row.appendChild(m);
    audio.tollSour();
    flash(body, true);
    await wait(500);
    m.classList.add('blood');
    const q = h('p', 'quote fade-in', KNIGHT[v].boss);
    body.appendChild(q);
    body.appendChild(h('p', 'scene-text dim fade-in', squad.includes(v) ? `${josa(KNIGHT[v].name, '이/가')} 분대를 등지고 섰다.\n당신이 등을 맡긴 기사였다.` : `성당 안에서 ${josa(KNIGHT[v].name, '이/가')} 걸어 나온다.`));
    await wait(2200);
  }
  await wait(300);
  await buttons(foot, [{ label: '검을 든다', value: 1, cls: 'btn-blood' }]);
}

// ───────────────────────── 결말
export async function ending(st, deduced) {
  const { body, foot } = open();
  const e = ENDINGS[st.ending.key];
  const good = st.ending.key !== 'fall';
  body.classList.add('is-ending');
  body.appendChild(h('p', 'scene-kicker fade-in', e.sub));
  body.appendChild(h('h2', 'scene-title fade-in', e.title));
  if (good) audio.dawn();
  else audio.tollLow();
  const box = h('div', 'final-rose fade-in');
  body.appendChild(box);
  const rose = createRose(box, { seats: st.seats, plain: true });
  rose.update({ k: st.k });
  if (!good) rose.dark(true);
  body.appendChild(h('p', 'scene-text fade-in', e.text));
  await wait(1800);
  const vamps = st.seats.filter((id) => st.k[id].vamp).map((id) => KNIGHT[id].name);
  const reveal = h('p', 'scene-text dim fade-in');
  reveal.innerHTML = `혈족은 <span class="hot">${vamps.join(', ')}</span>였다.`;
  body.appendChild(reveal);
  const s = st.stats;
  const dl = h('dl', 'stats fade-in');
  const rows = [
    ['살아남은 기사', `${st.ending.alive} / ${st.seats.length}`],
    ['잘못 심판한 사람', String(st.guilt)],
    ['합 · 완벽한 합', `${s.hap} · ${s.perfect}`],
    ['받지 못한 공격', String(s.hits)],
  ];
  if (deduced) rows.push(['장부만으로 풀 수 있던 밤', deduced]);
  for (const [a, b] of rows) {
    dl.appendChild(h('dt', null, a));
    dl.appendChild(h('dd', null, b));
  }
  body.appendChild(dl);
  await wait(300);
  return buttons(foot, [
    { label: '다시, 첫 번째 밤으로', value: 'again', cls: 'btn-primary' },
    { label: '표지로', value: 'title', cls: 'btn-quiet' },
  ]);
}

// 한 줄짜리 알림 장면 (성문이 뚫렸을 때 등)
export async function notice(kicker, title, text, label) {
  const { body, foot } = open();
  body.appendChild(h('p', 'scene-kicker fade-in', kicker));
  body.appendChild(h('h2', 'scene-title fade-in', title));
  body.appendChild(h('p', 'scene-text fade-in', text));
  await wait(400);
  await buttons(foot, [{ label, value: 1 }]);
}
