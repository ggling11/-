// KNELL — 원탁. 화면과 손.
// 판의 진행은 director.js가 굴리고, 여기는 그 진행이 부르는 손(io)을 화면으로 채운다.
import { audio } from './audio.js';
import { fx } from './fx.js';
import { store } from './store.js';
import { YOU, newTable, mulberry32, shuffle, teamSize } from './table.js';
import { createTableMinds } from './minds.js';
import { newGame, playGame } from './director.js';
import { KNIGHTS, KNIGHT, PERSONAS, SQUIRE, img, nameOf, traits, ORD, ROMAN, NUMS } from './cast.js';
import { lineFor, reactionFor, youLine, LUCIA } from './lines.js';
import { RULES_TEXT } from './text.js';
import { createRose } from './rose.js';
import * as scenes from './scenes.js';

const $ = (id) => document.getElementById(id);
const ABORT = Symbol('abort');
const S = {
  G: null,
  rose: null,
  view: {},
  used: new Set(),
  lrand: Math.random,
  run: null,
  queue: [], // 이어 하기: 다시 흘려보낼 지난 선택들
  gen: 0,
  onTap: null,
  pickTap: null,
  auto: null, // 검사용: 손을 대신 채우는 함수
  instant: false,
  sheetDone: null,
  last: null,
  hinted: new Set(),
};

function h(tag, cls, html) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (html != null) e.innerHTML = html;
  return e;
}
function show(id) {
  for (const s of document.querySelectorAll('.screen')) s.hidden = s.id !== id;
}
const fast = () => S.queue.length > 0;
const sleep = (ms) => (fast() || S.instant ? Promise.resolve() : new Promise((r) => setTimeout(r, ms)));
const sirName = (id) => (id === YOU ? '단장님' : KNIGHT[id].name + ' 경');

// ───────────────────────── 말 상자
function setSay(who, text, to) {
  const face = $('sayFace');
  face.className = 'say-face' + (who === YOU ? ' you' : '');
  face.style.backgroundImage = who === YOU ? '' : `url(${img(who, 'face')})`;
  $('sayName').innerHTML = (who === SQUIRE.id ? SQUIRE.name : nameOf(who)) + (to ? `<small>→ ${nameOf(to)}</small>` : '');
  $('say').classList.toggle('narr', who === SQUIRE.id);
  $('sayText').textContent = text;
}
function typeAndWait(text) {
  return new Promise((res) => {
    const el = $('sayText');
    const next = $('sayNext');
    if (S.auto || S.instant) {
      el.textContent = text;
      return void setTimeout(res, 0);
    }
    let i = 0;
    let done = false;
    el.textContent = '';
    next.hidden = true;
    const finish = () => {
      clearInterval(timer);
      el.textContent = text;
      done = true;
      next.hidden = false;
    };
    const timer = setInterval(() => {
      i += 2;
      el.textContent = text.slice(0, i);
      if (i >= text.length) finish();
    }, 24);
    S.onTap = () => {
      if (!done) return finish();
      S.onTap = null;
      next.hidden = true;
      audio.ui();
      res();
    };
  });
}
async function speak(who, text, target) {
  if (fast() || !text) return;
  S.view.speaking = who === SQUIRE.id ? null : who;
  S.view.target = target || null;
  render();
  setSay(who, '', target);
  await typeAndWait(text);
  S.view.speaking = null;
  S.view.target = null;
  render();
}
const lucia = (text) => speak(SQUIRE.id, text);
function note(html) {
  $('note').innerHTML = html || '';
}

// ───────────────────────── 손(단추)
function setDock(...nodes) {
  $('dock').className = 'dock2';
  $('dock').replaceChildren(...nodes.filter(Boolean));
}
// 첫 판에만 보이는 한 줄 길잡이
const HINT = {
  night: '얼굴을 누르면 그 사람의 수첩이 열린다.',
  talk: '기사들은 당신 말을 듣고 생각을 바꾼다. 당신을 믿는 만큼만.',
  vote: '흰 돌이 넷이면 나간다. 누가 무슨 돌을 냈는지는 장부에 남는다.',
  card: '패는 섞여서 뒤집힌다. 누가 낸 패인지는 남지 않는다.',
  propose: '얼굴이나 이름을 눌러 고른다. 자기를 넣어도 되고 빼도 된다.',
};
function hint(k) {
  if (!S.run || !S.run.first || S.hinted.has(k)) return;
  S.hinted.add(k);
  note(HINT[k]);
}
function btn(label, cls, fn, small) {
  const b = h('button', 'btn ' + (cls || ''));
  b.appendChild(document.createTextNode(label));
  if (small) b.appendChild(h('small', null, small));
  b.onclick = () => {
    audio.unlock();
    audio.ui();
    fn();
  };
  return b;
}
function chip(id, fn, pressed) {
  const c = h('button', 'chip2' + (id === YOU ? ' plain' : ''));
  if (id !== YOU) {
    const i = h('i');
    i.style.backgroundImage = `url(${img(id, 'face')})`;
    c.appendChild(i);
  }
  c.appendChild(document.createTextNode(nameOf(id)));
  c.dataset.id = id;
  if (pressed != null) c.setAttribute('aria-pressed', String(pressed));
  c.onclick = () => {
    audio.unlock();
    audio.pick();
    fn();
  };
  return c;
}

// 당신의 선택을 받는다. 이어 하기 때는 적어 둔 것을 그대로 돌려준다.
async function input(kind, ctx, live) {
  let v;
  if (S.queue.length) v = S.queue.shift().v;
  else {
    render();
    updateTop();
    v = S.auto ? S.auto(kind, ctx) : await live();
    setDock();
  }
  S.run.inputs.push({ k: kind, v });
  store.save();
  return v;
}

// ───────────────────────── 장미창과 위 줄
function render() {
  if (S.rose) S.rose.update({ ...S.view, marks: S.run ? S.run.marks : {} });
}
function updateTop() {
  const st = S.G.st;
  const ms = st.log.filter((e) => e.t === 'mission');
  const nights = $('nights');
  nights.replaceChildren();
  for (let i = 0; i < st.rules.nights; i++) {
    const m = ms[i];
    const d = h('span', 'moon' + (m ? (m.ok ? ' held' : ' breach') : i === st.night && st.phase !== 'over' ? ' now' : ''));
    d.title = `${ORD[i]} 밤` + (m ? (m.ok ? ' · 지켰다' : ` · 종 ${m.blood}번`) : '');
    nights.appendChild(d);
  }
  const rj = $('rejects');
  rj.replaceChildren();
  for (let i = 0; i < st.rules.maxRejects; i++) rj.appendChild(h('span', 'seal' + (i < st.attempt ? ' broken' : '')));
  const tag = $('roleTag');
  const v = st.vamp[YOU];
  tag.className = 'role-tag' + (v ? ' vamp' : '');
  tag.textContent = v ? `혈족 · 동족 ${nameOf(st.seats.find((x) => x !== YOU && st.vamp[x]))}` : '사람';
  if (S.rose) S.rose.center('NOX', ROMAN[Math.min(st.night, st.rules.nights - 1)], `지킴 ${st.hold} · 뚫림 ${st.breach}`);
}

// ───────────────────────── 진행이 부르는 손
const PREVIEW = { accuse: '누구를 몰아세울까.', press: '누구에게 물을까.', vouch: '누구를 감쌀까.' };

function makeIo() {
  const used = S.used;
  const io = {
    async night(G) {
      const st = G.st;
      const L = st.seats[st.leader];
      S.view = { leader: L, team: [], votes: null, late: new Set() };
      note('');
      render();
      updateTop();
      if (!fast()) audio.tollLow();
      hint('night');
      await lucia(LUCIA.night(st.night, teamSize(st)) + '\n' + LUCIA.leader(sirName(L), L === YOU));
    },

    youPropose(G, { forced }) {
      const st = G.st;
      const n = teamSize(st);
      return input('propose', { n, seats: st.seats }, () =>
        new Promise((res) => {
          const pick = new Set();
          S.view = { ...S.view, leader: YOU, team: [], pick, votes: null };
          setSay(SQUIRE.id, `종줄은 단장님 손에 있어요. ${NUMS[n]}을 고르세요.` + (forced ? '\n이 조는 표 없이 나가요.' : ''));
          const chips = h('div', 'chips');
          const ok = btn('', 'btn-primary', () => {
            if (pick.size !== n) return;
            S.pickTap = null;
            S.view.pick = null;
            res([...pick]);
          });
          const refresh = () => {
            for (const c of chips.children) c.setAttribute('aria-pressed', String(pick.has(c.dataset.id)));
            ok.disabled = pick.size !== n;
            ok.firstChild.textContent = pick.size === n ? '이 조로 간다' : `${NUMS[n]}을 고른다 (${pick.size}/${n})`;
            render();
          };
          const toggle = (id) => {
            if (pick.has(id)) pick.delete(id);
            else if (pick.size < n) pick.add(id);
            refresh();
          };
          for (const id of st.seats) chips.appendChild(chip(id, () => toggle(id), false));
          S.pickTap = toggle;
          setDock(chips, ok);
          hint('propose');
          refresh();
        }),
      );
    },

    async proposal(G, rec) {
      S.view = { ...S.view, leader: rec.leader, team: rec.team.slice(), pick: null, votes: null, late: new Set() };
      note('');
      render();
      updateTop();
      if (rec.forced) await lucia(LUCIA.forced);
      await speak(rec.leader, lineFor(rec, used, S.lrand));
      if (!rec.forced && rec.attempt === G.st.rules.maxRejects - 1) await lucia(LUCIA.lastChance);
    },

    async say(G, rec) {
      await speak(rec.who, lineFor(rec, used, S.lrand), rec.target);
    },

    youTalk(G, ctx) {
      const others = G.st.seats.filter((x) => x !== YOU);
      return input('talk', { others, when: ctx.when }, () =>
        new Promise((res) => {
          const choose = (verb) => {
            setSay(YOU, PREVIEW[verb]);
            const chips = h('div', 'chips');
            for (const id of others) chips.appendChild(chip(id, () => res({ verb, target: id })));
            setDock(chips, btn('돌아간다', 'btn-quiet', home));
          };
          function home() {
            setSay(SQUIRE.id, ctx.when === 'proposal' ? '돌을 쥐기 전에, 한마디 하실래요?' : '패가 뒤집혔어요. 한마디 하실래요?');
            setDock(
              btn('몰아세운다', '', () => choose('accuse'), '의심을 원탁에 올린다'),
              btn('캐묻는다', '', () => choose('press'), '누굴 보는지 묻는다'),
              btn('감싼다', '', () => choose('vouch'), '보증을 선다'),
              btn('지켜본다', 'btn-quiet', () => res(null), '말하지 않는다'),
            );
            $('dock').classList.add('four');
            hint('talk');
          }
          home();
        }),
      );
    },

    youReply(G, rec) {
      return input('reply', { from: rec.who }, () =>
        new Promise((res) => {
          setDock(
            btn(youLine('reply', null, { style: 'deny' }), '', () => res('deny')),
            btn(youLine('counter', rec.who), '', () => res('counter')),
            btn('……', 'btn-quiet', () => res('shrug'), '대꾸하지 않는다'),
          );
          $('dock').classList.add('stack');
        }),
      );
    },

    youSuspect(G, asker) {
      const others = G.st.seats.filter((x) => x !== YOU);
      return input('suspect', { others, asker }, () =>
        new Promise((res) => {
          const chips = h('div', 'chips');
          for (const id of others) chips.appendChild(chip(id, () => res(id)));
          setDock(chips, btn(youLine('none', null), 'btn-quiet', () => res(null)));
        }),
      );
    },

    youVote(G, rec) {
      return input('vote', { team: rec.team }, () =>
        new Promise((res) => {
          setSay(SQUIRE.id, `돌을 쥐세요.\n${rec.team.map(nameOf).join(', ')}.`);
          setDock(btn('흰 돌', 'btn-white', () => res(true), '이 조를 내보낸다'), btn('검은 돌', 'btn-black', () => res(false), '이 조를 엎는다'));
          hint('vote');
        }),
      );
    },

    async votes(G, rec, hes) {
      const st = G.st;
      const start = st.seats.indexOf(rec.leader);
      const order = st.seats.map((_, i) => st.seats[(start + i) % st.seats.length]);
      const votes = {};
      const late = new Set(order.filter((id) => hes[id]));
      S.view.votes = votes;
      S.view.late = new Set();
      for (const id of order) {
        if (late.has(id)) continue;
        votes[id] = 'down';
        render();
        await sleep(110);
      }
      if (late.size) {
        S.view.late = new Set(late);
        render();
        await sleep(1250);
        for (const id of late) {
          votes[id] = 'down';
          S.view.late.delete(id);
          render();
          if (!fast()) audio.pick();
          await sleep(260);
        }
        note(`<b>${[...late].map(nameOf).join(', ')}</b> — 돌이 늦었다`);
      }
      await sleep(700);
      for (const id of order) votes[id] = rec.votes[id];
      render();
      if (!fast()) audio.pick();
      if (S.rose) S.rose.center(rec.pass ? '나간다' : '엎어졌다', `${rec.yes} : ${st.seats.length - rec.yes}`, '흰 돌 : 검은 돌');
      await lucia(rec.pass ? LUCIA.pass(rec.yes, st.seats.length - rec.yes) : LUCIA.fail(rec.yes, st.seats.length - rec.yes));
      updateTop();
    },

    youCard(G, team) {
      const st = G.st;
      const v = st.vamp[YOU];
      const partner = st.seats.find((x) => x !== YOU && st.vamp[x]);
      return input('card', { vamp: v }, () =>
        new Promise((res) => {
          setSay(
            SQUIRE.id,
            v
              ? '패를 엎어 내세요.' + (team.includes(partner) ? `\n${sirName(partner)}도 같은 조예요. 둘 다 피를 내면 종이 두 번 울어요.` : '')
              : '패를 엎어 내세요.\n사람은 지킴만 낼 수 있어요.',
          );
          if (v) setDock(btn('지킴', 'btn-white', () => res('guard'), '이 밤은 넘긴다'), btn('피', 'btn-blood', () => res('blood'), '성문을 연다'));
          else setDock(btn('지킴을 낸다', 'btn-white', () => res('guard')));
          hint('card');
        }),
      );
    },

    async cards(G, rec, hes, faces) {
      const st = G.st;
      const after = () => {
        S.view = { ...S.view, team: [], votes: null, late: new Set(), leader: st.phase === 'over' ? null : st.seats[st.leader] };
        render();
      };
      if (fast()) return after();
      const tray = $('tray');
      tray.replaceChildren();
      tray.hidden = false;
      setDock();
      setSay(SQUIRE.id, LUCIA.cards(rec.cards));
      const cards = [];
      const put = (id) => {
        const c = h('div', 'pcard');
        const who = h('div', 'who' + (id === 'night' ? ' night' : ''));
        if (id === 'night') who.textContent = '밤';
        else if (id !== YOU) who.style.backgroundImage = `url(${img(id, 'face')})`;
        const flip = h('div', 'flip');
        flip.append(h('div', 'face back'), h('div', 'face front'));
        c.append(who, flip);
        tray.appendChild(c);
        cards.push(c);
        return c;
      };
      const lateNames = [];
      for (const id of rec.team) {
        const c = put(id);
        if (hes[id]) {
          c.classList.add('late');
          await sleep(1300);
          c.classList.remove('late');
          lateNames.push(nameOf(id));
        }
        audio.pick();
        await sleep(300);
      }
      if (lateNames.length) note(`<b>${lateNames.join(', ')}</b> — 패가 늦었다`);
      put('night');
      await sleep(650);
      for (const c of cards) c.classList.add('mixed');
      tray.classList.add('shuffle');
      await sleep(700);
      tray.classList.remove('shuffle');
      // 한 장씩. 같은 손짓, 같은 소리. 마지막 장 앞에서만 숨을 고른다.
      let tolls = 0;
      for (let i = 0; i < faces.length; i++) {
        const last = i === faces.length - 1;
        if (last) audio.heartbeat();
        await sleep(last ? 1500 : 620 + i * 90);
        const c = cards[i];
        const blood = faces[i] === 'blood';
        c.querySelector('.front').textContent = blood ? '피' : '지킴';
        c.classList.add('open');
        if (blood) {
          c.classList.add('blood');
          tolls++;
          audio.toll();
          if (S.rose) S.rose.toll();
          const f = h('div', 'flash go red');
          $('hub').appendChild(f);
          setTimeout(() => f.remove(), 600);
          await sleep(500);
        } else audio.pick();
      }
      await sleep(600);
      if (!tolls) audio.silence();
      updateTop();
      await lucia(LUCIA['toll' + Math.min(3, rec.blood)]);
      tray.hidden = true;
      const npc = rec.team.filter((x) => x !== YOU);
      const who = npc.length ? npc[Math.floor(S.lrand() * npc.length)] : null;
      if (who) await speak(who, reactionFor(who, rec.blood > 0, used, S.lrand));
      after();
    },

    async over(G) {
      await finish(G);
    },
  };
  // 판을 접었으면 남은 진행은 멈춘다
  const gen = S.gen;
  for (const k of Object.keys(io)) {
    const fn = io[k];
    io[k] = async (...a) => {
      if (gen !== S.gen) throw ABORT;
      const r = await fn(...a);
      if (gen !== S.gen) throw ABORT;
      return r;
    };
  }
  return io;
}

// ───────────────────────── 끝
function askNaming(G) {
  const others = G.st.seats.filter((x) => x !== YOU);
  return new Promise((res) => {
    const pick = new Set();
    S.view = { leader: null, team: [], pick, votes: null, late: new Set() };
    setSay(SQUIRE.id, '성문은 버텼어요.\n동이 트기 전에, 이름 둘을 부르세요.');
    note('');
    const chips = h('div', 'chips');
    const ok = btn('이 둘이다', 'btn-blood', () => {
      if (pick.size !== 2) return;
      S.pickTap = null;
      res([...pick]);
    });
    const refresh = () => {
      for (const c of chips.children) c.setAttribute('aria-pressed', String(pick.has(c.dataset.id)));
      ok.disabled = pick.size !== 2;
      render();
    };
    const toggle = (id) => {
      if (id === YOU) return;
      if (pick.has(id)) pick.delete(id);
      else if (pick.size < 2) pick.add(id);
      refresh();
    };
    for (const id of others) chips.appendChild(chip(id, () => toggle(id), false));
    S.pickTap = toggle;
    setDock(chips, ok);
    refresh();
  });
}

function updateBook(G) {
  const st = G.st;
  const book = store.data.meta.book;
  for (const id of st.seats) {
    if (id === YOU) continue;
    const b = (book[id] = book[id] || { g: 0, v: 0, vl: [0, 0], hl: [0, 0], vc: [0, 0], hc: [0, 0], vr: [0, 0, 0], hr: [0, 0, 0] });
    const v = st.vamp[id];
    b.g++;
    if (v) b.v++;
    const L = v ? b.vl : b.hl;
    const C = v ? b.vc : b.hc;
    const R = v ? b.vr : b.hr;
    L[1] += st.log.filter((e) => e.t === 'vote').length;
    C[1] += st.log.filter((e) => e.t === 'mission' && e.team.includes(id)).length;
    for (const t of G.tells) if (t.id === id) (t.kind === 'vote' ? L : C)[0]++;
    for (const e of st.log) {
      if (e.t !== 'say' || e.who !== id) continue;
      if (e.verb === 'reply' && e.style === 'deny') R[0]++;
      else if (e.verb === 'accuse' && e.counter) R[1]++;
      else if (e.verb === 'reply' && e.style === 'shrug') R[2]++;
    }
  }
}

async function finish(G) {
  const st = G.st;
  const youV = st.vamp[YOU];
  const vamps = st.seats.filter((id) => st.vamp[id]);
  let key;
  let named = [];
  S.view = { leader: null, team: [], votes: null, late: new Set() };
  render();
  updateTop();
  if (!youV && st.winner === 'human') {
    named = await input('name', { others: st.seats.filter((x) => x !== YOU) }, () => askNaming(G));
    S.pickTap = null;
    show('scene');
    for (let i = 0; i < named.length; i++) await scenes.verdict(named[i], st.vamp[named[i]], i < named.length - 1);
    const hit = named.filter((id) => st.vamp[id]).length;
    key = hit === 2 ? 'dawn' : hit === 1 ? 'half' : 'blind';
  } else if (!youV) {
    await lucia('…세 번째예요. 성문이 열려요.');
    key = 'fall';
  } else {
    named = G.T.pub.top(2).map((x) => x.id);
    const seen = named.includes(YOU);
    if (st.winner === 'vamp') {
      await lucia('…세 번째예요. 단장님, 문이.');
      key = seen ? 'eclipse' : 'eclipse-clean';
    } else {
      await lucia(`성문은 버텼어요. 원탁이 이름 둘을 불러요.\n${named.map(sirName).join(', ')}.`);
      key = seen ? 'caught' : 'slipped';
    }
  }
  const won = youV ? st.winner === 'vamp' : st.winner === 'human';
  const meta = store.data.meta;
  meta.games++;
  if (won) meta.won++;
  if (youV) meta.asVamp++;
  meta.endings[key] = (meta.endings[key] || 0) + 1;
  updateBook(G);
  store.data.run = null;
  store.save();
  S.last = { G, key, named };

  const fate = Object.fromEntries(st.seats.filter((id) => id !== YOU || youV).map((id) => [id, st.vamp[id] ? 'vamp' : 'human']));
  const ms = st.log.filter((e) => e.t === 'mission');
  const rows = [
    ['당신의 패', youV ? '혈족' : '사람'],
    ['밤', ms.map((m) => (m.ok ? '지킴' : `종 ${m.blood}`)).join(' · ')],
    ['엎어진 조', String(st.log.filter((e) => e.t === 'vote' && !e.pass).length)],
  ];
  if (!youV && named.length) rows.push(['부른 이름', named.map((id) => nameOf(id) + (st.vamp[id] ? ' ○' : ' ✕')).join(' · ')]);
  if (youV) rows.push(['원탁이 꼽은 둘', named.map(nameOf).join(' · ')]);
  rows.push(['앉은 판 · 이긴 판', `${meta.games} · ${meta.won}`]);
  show('scene');
  audio.ambient('off');
  let act = await scenes.ending({ key, seats: st.seats, fate, vamps, rows, good: won });
  while (act === 'review') {
    await openSheet('복기', reviewNode(G));
    act = await scenes.endingButtons();
  }
  if (act === 'again') startGame();
  else toTitle();
}

// ───────────────────────── 종이: 장부, 인물, 수첩, 규칙, 복기
function openSheet(title, node) {
  if (S.sheetDone) closeSheet();
  $('sheetTitle').textContent = title;
  $('sheetBody').replaceChildren(node);
  $('sheetBody').scrollTop = 0;
  $('sheetBack').hidden = false;
  return new Promise((res) => (S.sheetDone = res));
}
function closeSheet() {
  $('sheetBack').hidden = true;
  if (S.sheetDone) {
    const f = S.sheetDone;
    S.sheetDone = null;
    f();
  }
}

const WHY = {
  bled: (n) => `${ORD[n]} 밤 조에 있었다`,
  led: (n) => `${ORD[n]} 밤 조를 짰다`,
  yesBlood: (n) => `${ORD[n]} 밤 조에 찬성했다`,
  noClean: (n) => `${ORD[n]} 밤 조에 반대했다`,
  held: (n) => `${ORD[n]} 밤에 함께 지켰다`,
  gut: () => '근거 없이',
};
function summary(e) {
  const t = e.target ? nameOf(e.target) : '';
  const why = e.reason && WHY[e.reason.k] ? ` (${WHY[e.reason.k](e.reason.night)})` : '';
  switch (e.verb) {
    case 'object':
      return `→ ${t} · 조에서 빼라고 했다${why}`;
    case 'accuse':
      return e.counter ? `→ ${t} · 되받았다` : `→ ${t} · 몰아세웠다${why}`;
    case 'agree':
      return `→ ${t} · 거들었다`;
    case 'vouch':
      return `→ ${t} · 감쌌다${why}`;
    case 'press':
      return `→ ${t} · 누굴 보느냐고 물었다`;
    case 'name':
      return `→ ${t} · 의심하는 이름으로 댔다${why}`;
    case 'none':
      return '이름을 대지 않았다';
    case 'reply':
      return e.style === 'deny' ? '아니라고 했다' : e.style === 'deck' ? '밤의 패 탓일 수 있다고 했다' : '대꾸하지 않았다';
    default:
      return '';
  }
}

function ledgerNode(G, withTruth) {
  const st = G.st;
  const box = h('div');
  const tb = h('table', 'ledger');
  const head = h('tr');
  head.appendChild(h('th'));
  for (const id of st.seats) {
    const th = h('th');
    const i = h('i');
    if (id !== YOU) i.style.backgroundImage = `url(${img(id, 'face')})`;
    th.append(i, document.createTextNode(nameOf(id)));
    head.appendChild(th);
  }
  head.appendChild(h('th', null, '종'));
  tb.appendChild(head);
  for (const p of st.log.filter((e) => e.t === 'propose')) {
    const v = st.log.find((e) => e.t === 'vote' && e.night === p.night && e.attempt === p.attempt);
    const m = st.log.find((e) => e.t === 'mission' && e.night === p.night && e.attempt === p.attempt);
    const tr = h('tr', v && !v.pass ? 'rejected' : '');
    tr.appendChild(h('td', 'night', `${ROMAN[p.night]}${p.attempt ? '·' + (p.attempt + 1) : ''}`));
    for (const id of st.seats) {
      const td = h('td');
      const c = h('span', 'cell ' + (v ? (v.votes[id] ? 'y' : 'n') : 'none'));
      if (p.team.includes(id)) c.classList.add('team');
      if (p.leader === id) c.classList.add('lead');
      if (G.tells.some((t) => t.night === p.night && t.attempt === p.attempt && t.id === id)) c.classList.add('late');
      td.appendChild(c);
      tr.appendChild(td);
    }
    tr.appendChild(h('td', 'res ' + (m ? (m.ok ? 'ok' : 'bad') : 'no'), m ? (m.ok ? '지킴' : `${m.blood}번`) : v ? (v.pass ? '…' : '엎어짐') : '…'));
    tb.appendChild(tr);
  }
  box.appendChild(tb);
  box.appendChild(h('p', 'legend', '흰 원 찬성 · 검은 원 반대 · 금테 조원 · ‘종’ 종줄을 쥔 사람 · 푸른 테 손이 늦었던 사람 · 점선 표 없이 나간 조'));
  const talk = h('div', 'talklog');
  let night = -1;
  for (const e of st.log) {
    if (e.t !== 'say' || e.verb === 'silent') continue;
    if (e.night !== night) {
      night = e.night;
      talk.appendChild(h('h3', null, `${ORD[night]} 밤의 말`));
    }
    const lie = withTruth && G.said.find((s) => s.night === e.night && s.attempt === e.attempt && s.who === e.who && s.verb === e.verb && s.target === e.target && s.lie);
    talk.appendChild(h('p', null, `<b>${nameOf(e.who)}</b> ${summary(e)}` + (lie ? ` <span class="lie">— ${lie.bus ? '동족을 팔았다' : '속셈이 있는 말'}</span>` : '')));
  }
  box.appendChild(talk);
  return box;
}

const pips = (n) => '●'.repeat(n) + '○'.repeat(3 - n);
function bookRows(id) {
  const b = store.data.meta.book[id];
  const box = h('div');
  if (!b || !b.g) {
    box.appendChild(h('p', 'bookrow', '<i>아직 같은 원탁에 앉아 본 적이 없다.</i>'));
    return box;
  }
  const f = (a) => (a[1] ? `${a[0]}/${a[1]}` : '—');
  const r = (a) => (a[0] + a[1] + a[2] ? `아니다 ${a[0]} · 되받음 ${a[1]} · 넘김 ${a[2]}` : '—');
  box.appendChild(h('p', 'bookrow', `같이 앉은 판 ${b.g} · 그중 혈족 <em>${b.v}</em>`));
  box.appendChild(h('p', 'bookrow', `돌이 늦은 적 <i>사람일 때</i> ${f(b.hl)} · <em>혈족일 때</em> ${f(b.vl)}`));
  box.appendChild(h('p', 'bookrow', `패가 늦은 적 <i>사람일 때</i> ${f(b.hc)} · <em>혈족일 때</em> ${f(b.vc)}`));
  box.appendChild(h('p', 'bookrow', `몰렸을 때 <i>사람일 때</i> ${r(b.hr)}`));
  box.appendChild(h('p', 'bookrow', `몰렸을 때 <em>혈족일 때</em> ${r(b.vr)}`));
  return box;
}
function whoNode(id, withMarks) {
  const k = KNIGHT[id];
  const box = h('div');
  const row = h('div', 'who2');
  const face = h('div', 'face');
  face.style.backgroundImage = `url(${img(id, 'face')})`;
  const main = h('div');
  main.appendChild(h('h4', null, `${k.name}<small>${k.order} · ${k.title}</small>`));
  main.appendChild(h('p', null, k.bio));
  main.appendChild(h('div', 'traits', traits(id).map(([n, v, tip]) => `<span title="${tip}">${n}<b>${pips(v)}</b></span>`).join('')));
  row.append(face, main);
  box.appendChild(row);
  if (withMarks && S.run) {
    const marks = h('div', 'marks');
    const cur = S.run.marks[id] || 0;
    ['표시 없음', '? 모르겠다', '○ 믿는다', '✕ 의심한다'].forEach((label, i) => {
      const b = h('button', null, label);
      b.setAttribute('aria-pressed', String(cur === i));
      b.onclick = () => {
        S.run.marks[id] = i;
        store.save();
        render();
        for (const x of marks.children) x.setAttribute('aria-pressed', String(x === b));
      };
      marks.appendChild(b);
    });
    box.appendChild(marks);
  }
  box.appendChild(bookRows(id));
  return box;
}
function bookNode() {
  const box = h('div');
  const m = store.data.meta;
  box.appendChild(h('p', 'legend', `앉은 판 ${m.games} · 이긴 판 ${m.won} · 혈족으로 앉은 판 ${m.asVamp}<br>눈금: 눈(기록을 읽는 눈) · 배짱 · 입(말수) · 귀(남의 말에 흔들림) · 낯(표정을 지킴). 버릇은 판이 끝날 때마다 쌓인다.`));
  for (const k of KNIGHTS) box.appendChild(whoNode(k.id, false));
  return box;
}
function rulesNode() {
  const box = h('div');
  for (const [a, b] of RULES_TEXT) box.appendChild(h('p', 'rule', `<b>${a}</b>${b}`));
  return box;
}
const PLAN = { self: '자기를 끼워 넣었다', partner: '자기는 빠지고 동족을 넣었다', both: '둘이 함께 들어갔다', clean: '일부러 깨끗한 조를 짰다' };
function reviewNode(G) {
  const st = G.st;
  const box = h('div', 'review');
  box.appendChild(h('p', 'legend', `혈족: ${st.seats.filter((id) => st.vamp[id]).map(nameOf).join(', ')}.<br>아래는 이 판에서 실제로 있었던 일과, 기사들이 밤마다 누구를 가장 의심했는지다. 기사들은 서로의 패를 모른 채 장부와 말만으로 따졌다.`));
  for (const t of st.truth) {
    const m = st.log.find((e) => e.t === 'mission' && e.night === t.night);
    const plan = G.plans.find((p) => p.night === t.night && p.attempt === m.attempt);
    box.appendChild(h('h3', null, `${ORD[t.night]} 밤 — ${m.ok ? '지켰다' : `종 ${m.blood}번`}`));
    const bit = Object.keys(t.plays).filter((id) => t.plays[id] === 'blood');
    const held = m.team.filter((id) => st.vamp[id] && t.plays[id] !== 'blood');
    const lines = [`조: ${m.team.map(nameOf).join(', ')} (종줄 ${nameOf(m.leader)})`];
    if (bit.length) lines.push(`<span class="truth">피를 낸 사람: ${bit.map(nameOf).join(', ')}</span>`);
    if (t.nightCard === 'blood') lines.push('<span class="truth">밤의 패가 피였다.</span>');
    if (held.length) lines.push(`<span class="truth">${held.map(nameOf).join(', ')}: 혈족인데 지킴을 냈다.</span>`);
    if (plan && plan.plan && plan.plan !== 'honest') lines.push(`<span class="truth">종줄의 속셈: ${PLAN[plan.plan]}</span>`);
    const late = G.tells.filter((x) => x.night === t.night);
    if (late.length) lines.push(`손이 늦은 사람: ${late.map((x) => `${nameOf(x.id)}(${x.kind === 'vote' ? '돌' : '패'}, ${st.vamp[x.id] ? '혈족' : '사람'})`).join(', ')}`);
    box.appendChild(h('p', 'bookrow', lines.join('<br>')));
    const seen = G.T.list()
      .filter((mm) => !mm.vamp)
      .map((mm) => {
        const d = mm.diary.find((x) => x.night === t.night);
        return d && d.top[0] ? `${nameOf(mm.id)} → ${nameOf(d.top[0].id)} ${Math.round(d.top[0].h * 100)}%` : null;
      })
      .filter(Boolean);
    if (seen.length) box.appendChild(h('p', 'mind', '이 밤이 끝났을 때 가장 의심한 사람: ' + seen.join(' · ')));
  }
  box.appendChild(h('h3', null, '장부'));
  box.appendChild(ledgerNode(G, true));
  return box;
}

function menuNode() {
  const box = h('div', 'menu-list');
  box.appendChild(btn('규칙', '', () => openSheet('규칙', rulesNode())));
  box.appendChild(btn('수첩', '', () => openSheet('수첩', bookNode())));
  const snd = btn(store.data.settings.sound ? '소리 켜짐' : '소리 꺼짐', '', () => {
    toggleSound();
    snd.firstChild.textContent = store.data.settings.sound ? '소리 켜짐' : '소리 꺼짐';
  });
  box.appendChild(snd);
  box.appendChild(
    btn('판을 접고 표지로', 'btn-quiet', () => {
      closeSheet();
      toTitle();
    }),
  );
  return box;
}

// ───────────────────────── 판을 연다
function deal(run) {
  const rand = mulberry32(run.seed);
  const six = shuffle(rand, KNIGHTS.map((k) => k.id)).slice(0, 6);
  const seats = shuffle(rand, [YOU, ...six]);
  let vamps = shuffle(rand, seats).slice(0, 2);
  const want = run.force || (run.first ? 'human' : null);
  for (let i = 0; want && i < 200 && (want === 'vamp') !== vamps.includes(YOU); i++) vamps = shuffle(rand, seats).slice(0, 2);
  return { seats, vamps };
}

async function startGame(opts = {}) {
  const gen = ++S.gen;
  const resume = !!opts.resume && !!store.data.run;
  const run = resume
    ? store.data.run
    : { seed: opts.seed != null ? opts.seed : (Date.now() ^ Math.floor(Math.random() * 2 ** 31)) >>> 0, first: store.data.meta.games === 0, force: opts.you || null, inputs: [], marks: {} };
  store.data.run = run;
  S.run = run;
  S.queue = resume ? run.inputs.slice() : [];
  run.inputs = [];
  store.save();
  const { seats, vamps } = deal(run);
  const st = newTable({ seed: (run.seed ^ 0xabc) >>> 0, seats, vamps });
  const T = createTableMinds(st, PERSONAS, (run.seed ^ 0x777) >>> 0);
  const G = newGame({ st, T, seed: run.seed });
  S.G = G;
  S.used = new Set();
  S.lrand = mulberry32((run.seed ^ 0x1234) >>> 0);
  S.view = { leader: null, team: [], votes: null, late: new Set() };
  S.onTap = null;
  S.pickTap = null;
  S.hinted = new Set();
  closeSheet();

  if (!resume && !S.auto) {
    show('scene');
    if (!store.data.meta.seenIntro) {
      await scenes.intro();
      if (gen !== S.gen) return;
      store.data.meta.seenIntro = true;
      store.save();
    }
    await scenes.role(st.vamp[YOU], st.seats.find((x) => x !== YOU && st.vamp[x]));
    if (gen !== S.gen) return;
  }
  show('hub');
  $('tray').hidden = true;
  setDock();
  note('');
  setSay(SQUIRE.id, '');
  S.rose = createRose($('hubRose'), {
    seats,
    bottom: YOU,
    onTap: (id) => {
      if (S.pickTap) return S.pickTap(id);
      if (id !== YOU) openSheet(KNIGHT[id].name, whoNode(id, true));
    },
  });
  render();
  updateTop();
  audio.ambient('hall');
  try {
    await playGame(G, makeIo());
  } catch (e) {
    if (e !== ABORT) throw e;
  }
}

function toTitle() {
  S.gen++;
  S.onTap = null;
  S.pickTap = null;
  audio.ambient('off');
  show('title');
  $('btnContinue').hidden = !store.data.run;
  const m = store.data.meta;
  $('titleNote').textContent = m.games ? `앉은 판 ${m.games} · 이긴 판 ${m.won}` : '다섯 밤. 지목하고, 돌을 던지고, 패를 엎는다.';
}
function toggleSound() {
  const s = store.data.settings;
  s.sound = !s.sound;
  audio.setMuted(!s.sound);
  store.save();
  const b = $('btnSound');
  b.textContent = s.sound ? '소리 켜짐' : '소리 꺼짐';
  b.setAttribute('aria-pressed', String(s.sound));
}

function init() {
  fx.init($('fx'));
  createRose($('titleRose'), { seats: KNIGHTS.map((k) => k.id), plain: true });
  audio.setMuted(!store.data.settings.sound);
  $('btnSound').textContent = store.data.settings.sound ? '소리 켜짐' : '소리 꺼짐';
  $('btnSound').setAttribute('aria-pressed', String(store.data.settings.sound));
  $('btnStart').onclick = () => {
    audio.unlock();
    audio.ui();
    startGame();
  };
  $('btnContinue').onclick = () => {
    audio.unlock();
    audio.ui();
    startGame({ resume: true });
  };
  $('btnRules').onclick = () => openSheet('규칙', rulesNode());
  $('btnBook').onclick = () => openSheet('수첩', bookNode());
  $('btnSound').onclick = () => {
    audio.unlock();
    toggleSound();
  };
  $('btnLedger').onclick = () => S.G && openSheet('장부', ledgerNode(S.G, false));
  $('btnMenu').onclick = () => openSheet('차림', menuNode());
  $('sheetClose').onclick = closeSheet;
  $('sheetBack').onclick = (e) => {
    if (e.target === $('sheetBack')) closeSheet();
  };
  $('panel').addEventListener('click', (e) => {
    if (e.target.closest('button')) return;
    audio.unlock();
    if (S.onTap) S.onTap();
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !$('sheetBack').hidden) return closeSheet();
    if ((e.key === ' ' || e.key === 'Enter') && S.onTap && $('sheetBack').hidden && !(e.target instanceof HTMLButtonElement)) {
      e.preventDefault();
      S.onTap();
    }
  });
  toTitle();
}

// 검사용 손잡이
window.__knell = {
  S,
  store,
  start: (opts) => startGame(opts),
  auto(fn) {
    S.auto = fn;
  },
  instant(v) {
    S.instant = v;
    scenes.setInstant(v);
  },
  sheets: {
    ledger: () => openSheet('장부', ledgerNode(S.G, false)),
    review: () => openSheet('복기', reviewNode(S.last ? S.last.G : S.G)),
    book: () => openSheet('수첩', bookNode()),
    who: (id) => openSheet(KNIGHT[id].name, whoNode(id, true)),
    close: closeSheet,
  },
};

init();
