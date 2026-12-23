// KNELL — 밤의 흐름. 표지 → 서막 → [저녁기도 → 전투 → 종 → 한밤 → 새벽기도] × 5 → 월식 → 결말
import { KNIGHTS, KNIGHT, SQUIRE, img, ROMAN, HOURS, RULES_TEXT, BATTLE_RULES, BEASTS, beastForNight, bossBeast, countWord } from './data.js';
import * as L from './logic.js';
import { createBattle, createBot } from './battle.js';
import { createBattleView } from './battleview.js';
import { createRose } from './rose.js';
import { audio } from './audio.js';
import { fx } from './fx.js';
import { store } from './store.js';
import * as scenes from './scenes.js';

const $ = (id) => document.getElementById(id);
const S = {
  st: null, // 런 상태 (logic.js)
  rose: null,
  sel: { squad: [], keeper: null, mode: 'squad' },
  marking: false,
  lastPick: null,
  battle: null,
  view: null,
  busy: false,
};

function h(tag, cls, html) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (html != null) e.innerHTML = html;
  return e;
}
const chip = (id, st) => `<span class="chip${st && !st.k[id].alive ? ' dead' : ''}"><i style="background-image:url(${img(id, 'face')})"></i>${KNIGHT[id].name}</span>`;
const chips = (ids, st) => ids.map((id) => chip(id, st)).join('');

function show(id) {
  for (const s of document.querySelectorAll('.screen')) s.hidden = s.id !== id;
}

// ───────────────────────── 표지
function initTitle() {
  const rose = createRose($('titleRose'), { seats: KNIGHTS.map((k) => k.id), plain: true });
  const k = {};
  for (const kd of KNIGHTS) k[kd.id] = { alive: true, hp: kd.hp, maxHp: kd.hp };
  rose.update({ k });
  $('btnStart').onclick = () => {
    audio.unlock();
    audio.tollLow();
    startRun(true);
  };
  $('btnContinue').onclick = () => {
    audio.unlock();
    audio.ui();
    resumeRun();
  };
  $('btnRules').onclick = () => {
    audio.unlock();
    audio.ui();
    openRules();
  };
  $('btnAssist').onclick = () => {
    store.data.settings.assist = !store.data.settings.assist;
    store.save();
    audio.unlock();
    audio.ui();
    syncTitle();
  };
  $('btnSound').onclick = () => {
    store.data.settings.sound = !store.data.settings.sound;
    store.save();
    audio.setMuted(!store.data.settings.sound);
    audio.unlock();
    audio.ui();
    syncTitle();
  };
  syncTitle();
}

function syncTitle() {
  const s = store.data.settings;
  $('btnAssist').textContent = '종지기의 귀 ' + (s.assist ? '켜짐' : '꺼짐');
  $('btnAssist').setAttribute('aria-pressed', String(s.assist));
  $('btnSound').textContent = '소리 ' + (s.sound ? '켜짐' : '꺼짐');
  $('btnSound').setAttribute('aria-pressed', String(s.sound));
  const run = store.data.run;
  $('btnContinue').hidden = !(run && run.phase !== 'end');
  if (run && run.phase !== 'end') $('btnContinue').textContent = `이어서 한다 · 제 ${ROMAN[run.night]} 야`;
}

function toTitle() {
  S.st = null;
  audio.ambient('off');
  syncTitle();
  show('title');
}

// ───────────────────────── 런
async function startRun(withIntro) {
  S.st = L.newRun({ seed: (Date.now() ^ Math.floor(Math.random() * 1e9)) >>> 0, knights: KNIGHTS, assist: store.data.settings.assist });
  store.data.meta.runs++;
  S.rose = null;
  audio.ambient('hall');
  if (withIntro) {
    show('scene');
    await scenes.intro();
  }
  enterVespers();
}

function resumeRun() {
  S.st = JSON.parse(JSON.stringify(store.data.run));
  S.rose = null;
  audio.ambient('hall');
  if (S.st.phase === 'lauds') enterLauds();
  else enterVespers();
}

function save() {
  store.data.run = JSON.parse(JSON.stringify(S.st));
  store.save();
}

const isEclipse = () => S.st.night >= S.st.nights;

function enterVespers() {
  const st = S.st;
  st.phase = 'vespers';
  S.sel = { squad: [], keeper: null, mode: 'squad' };
  S.marking = false;
  S.lastPick = null;
  save();
  show('hub');
  audio.ambient('hall');
  refreshHub();
}

function enterLauds() {
  const st = S.st;
  st.phase = 'lauds';
  S.marking = false;
  const d = L.deduce(st);
  if (d.worlds === 1 && !st.solvedNight) st.solvedNight = st.night;
  save();
  show('hub');
  audio.ambient('hall');
  refreshHub();
}

// ───────────────────────── 장미창 화면
function knowledge() {
  const st = S.st;
  const d = L.deduce(st);
  const plain = L.plainFacts(st);
  const sure = {};
  for (const id of st.seats) sure[id] = st.assist ? d.k[id].sure || plain[id] || null : plain[id] || null;
  return { d, sure };
}

function refreshHub() {
  const st = S.st;
  if (!S.rose) S.rose = createRose($('hubRose'), { seats: st.seats, onTap: onPane });
  // 밤의 표시줄
  const nights = $('nights');
  nights.replaceChildren();
  for (let i = 1; i <= st.nights; i++) {
    const m = h('span', 'moon' + (i < st.night ? ' past' : i === st.night ? ' now' : '') + (i === st.nights ? ' ecl' : ''));
    m.title = i === st.nights ? '월식' : `제 ${ROMAN[i]} 야`;
    nights.appendChild(m);
  }
  const gate = $('gate');
  gate.replaceChildren();
  for (let i = 0; i < 2; i++) gate.appendChild(h('span', 'seal' + (i < st.gate ? '' : ' broken')));
  gate.title = `성문의 봉인 ${st.gate} / 2`;

  const { sure } = knowledge();
  const dim = new Set();
  if (st.phase === 'vespers' && !S.marking) {
    for (const id of st.seats) {
      if (!st.k[id].alive) continue;
      if (S.sel.mode === 'squad' && !L.canSortie(st, id) && !S.sel.squad.includes(id)) dim.add(id);
    }
  }
  S.rose.update({ k: st.k, squad: st.phase === 'vespers' ? S.sel.squad : [], keeper: st.phase === 'vespers' ? S.sel.keeper : null, sure, dim });
  const hour = HOURS[st.phase] || HOURS.vespers;
  S.rose.center(isEclipse() && st.phase === 'vespers' ? 'ECLIPSIS' : 'NOX ' + ROMAN[st.night], hour.name, hour.sub);
  renderPanel();
}

function guideText() {
  const st = S.st;
  const { squad, keeper } = S.sel;
  if (S.marking) return '표시할 분을 창에서 눌러 주세요. <i>? 의심 → ○ 결백 → ✕ 혈족</i> 순서로 바뀌어요. 표시는 단장님만의 메모예요.';
  if (st.phase === 'vespers') {
    const able = st.seats.filter((id) => L.canSortie(st, id));
    if (!able.length) return '출정할 수 있는 분이 없어요… 오늘 밤은 문을 걸어 잠그고 버텨야 해요. <em>봉인 하나를 잃어요.</em>';
    if (S.lastPick && squad.includes(S.lastPick)) {
      const k = KNIGHT[S.lastPick];
      const need = squad.length < Math.min(3, able.length) ? '' : !keeper && !isEclipse() ? ' <i>이제 남는 분께 종 조각을 맡겨 주세요.</i>' : '';
      return `<i>${k.name}</i> — “${k.go}”${need}`;
    }
    if (isEclipse()) return '여섯 번째 밤이에요. 달이 가려지면 혈족은 더 숨지 않아요. <em>등을 맡길 세 분</em>을 골라 주세요. 오늘은 불침번이 없어요.';
    if (!squad.length) {
      if (st.night === 1) return '단장님, 출정할 <i>세 분</i>을 창에서 골라 주세요. 돌아오시면 제가 종을 울릴게요. 종은 <em>분대 안의 혈족 수만큼</em> 울어요.';
      return '오늘 밤은 누구에게 등을 맡기시겠어요? <i>물방울</i>은 피를 잃은 분, <i>십자</i>는 쓰러졌던 분이에요. 오늘은 쉬어야 해요.';
    }
    if (!keeper) return '남는 분 중 한 분께 <i>종 조각</i>을 맡겨 주세요. 사람이라면 곁자리 두 분 중 혈족의 수를 정확히 세요. 혈족이라면… <em>틀린 수</em>를 말해요.';
    return `불침번은 <i>${KNIGHT[keeper].name}</i>. 준비가 되면 출정하세요.`;
  }
  // 새벽기도
  const { d } = knowledge();
  const found = st.evidence.filter((e) => e.t === 'exec' && e.vamp).length;
  if (found >= st.vampCount) return '종이 조용해요. 성당 안의 혈족은 모두 드러났어요. 이제 남은 밤을 버티기만 하면 돼요.';
  let tail = '';
  if (st.assist) tail = d.worlds === 1 ? ' <i>이제 확실해요. 가능한 경우는 하나뿐이에요.</i>' : ` 아직 가능한 경우가 <i>${d.worlds}가지</i> 남았어요.`;
  else if (d.worlds === 1) tail = ' <i>장부에 적힌 것만으로 이제 둘을 가려낼 수 있어요.</i>';
  const dawns = st.nights - 1 - st.night;
  const hurry = dawns <= 0 ? ' <em>월식 전 마지막 새벽이에요.</em>' : dawns === 1 ? ' <em>월식까지 새벽이 한 번 더 남았어요.</em>' : '';
  return `새벽이에요. 심판대에 세울 분이 있다면 창에서 골라 주세요. 사람을 심판하면 모두의 손이 떨려요.${tail}${hurry}`;
}

function renderPanel() {
  const st = S.st;
  const p = $('panel');
  const { squad, keeper, mode } = S.sel;
  const hour = HOURS[st.phase] || HOURS.vespers;
  const eclipse = isEclipse();
  let html = `<div class="hour"><b>${hour.name}</b><span>${eclipse ? '월식' : `제 ${ROMAN[st.night]} 야`} · ${hour.sub}</span>`;
  if (st.phase === 'vespers') html += `<span class="threat">${eclipse ? '달이 가려진다' : '성문 밖: ' + beastForNight(st.night).name}</span>`;
  html += `</div><div class="guide"><img src="${img(SQUIRE.id, 'face')}" alt="${SQUIRE.title} ${SQUIRE.name}"><p>${guideText()}</p></div>`;

  if (st.phase === 'vespers') {
    const able = st.seats.filter((id) => L.canSortie(st, id));
    const slot = (id) => `<i class="slot${id ? ' filled' : ''}"${id ? ` style="background-image:url(${img(id, 'face')})"` : ''}></i>`;
    html += `<div class="slots">
      <button class="slot-group squad${mode === 'squad' ? ' active' : ''}" data-mode="squad" aria-pressed="${mode === 'squad'}"><span class="cap">출정</span>${[0, 1, 2].map((i) => slot(squad[i])).join('')}</button>`;
    if (!eclipse) html += `<button class="slot-group keeper${mode === 'keeper' ? ' active' : ''}" data-mode="keeper" aria-pressed="${mode === 'keeper'}"><span class="cap">불침번</span>${slot(keeper)}</button>`;
    html += '</div>';
    const stayers = L.aliveIds(st).filter((id) => !squad.includes(id));
    const ready = able.length ? squad.length >= 1 && (eclipse || keeper || !stayers.length) : true;
    html += `<div class="actions"><button class="btn btn-quiet btn-narrow" id="btnMark" aria-pressed="${S.marking}">표시</button>
      <button class="btn btn-primary" id="btnGo"${ready ? '' : ' disabled'}>${able.length ? (squad.length && squad.length < Math.min(3, able.length) ? `${countWord(squad.length)} 명으로 출정한다` : '출정한다') : '문을 잠그고 버틴다'}</button></div>`;
  } else {
    html += `<div class="actions"><button class="btn btn-quiet btn-narrow" id="btnMark" aria-pressed="${S.marking}">표시</button>
      <button class="btn" id="btnPass">심판 없이 밤을 넘긴다</button></div>`;
  }
  p.innerHTML = html;

  $('btnMark').onclick = () => {
    S.marking = !S.marking;
    audio.ui();
    refreshHub();
  };
  for (const b of p.querySelectorAll('.slot-group')) {
    b.onclick = () => {
      S.sel.mode = b.dataset.mode;
      S.marking = false;
      audio.ui();
      refreshHub();
    };
  }
  if ($('btnGo')) $('btnGo').onclick = depart;
  if ($('btnPass')) $('btnPass').onclick = () => {
    if (S.busy) return;
    audio.ui();
    nextNight();
  };
}

function onPane(id) {
  const st = S.st;
  const k = st.k[id];
  audio.unlock();
  if (S.marking) {
    if (!k.alive) return;
    k.mark = ((k.mark || 0) + 1) % 4;
    audio.ui();
    save();
    return refreshHub();
  }
  if (!k.alive) return openKnight(id);
  if (st.phase === 'lauds') return openTribunal(id);
  if (st.phase !== 'vespers') return;
  const sel = S.sel;
  const eclipse = isEclipse();
  if (sel.squad.includes(id)) {
    sel.squad = sel.squad.filter((x) => x !== id);
    sel.mode = 'squad';
  } else if (sel.keeper === id) {
    sel.keeper = null;
    sel.mode = 'keeper';
  } else if (sel.mode === 'squad' && sel.squad.length < 3 && L.canSortie(st, id)) {
    sel.squad.push(id);
    S.lastPick = id;
    if (sel.squad.length === 3 && !eclipse && !sel.keeper) sel.mode = 'keeper';
  } else if (sel.mode === 'squad' && !L.canSortie(st, id)) {
    // 쉬어야 하는 기사는 불침번만 설 수 있다
    if (!eclipse) {
      sel.keeper = id;
    } else return openKnight(id);
  } else if (!eclipse) {
    sel.keeper = id;
  } else return;
  audio.pick();
  refreshHub();
}

// ───────────────────────── 출정
async function depart() {
  if (S.busy) return;
  const st = S.st;
  const squad = S.sel.squad.slice();
  const keeper = S.sel.keeper;
  S.busy = true;
  try {
    if (isEclipse()) return await eclipseNight(squad);
    st.phase = 'battle';
    let result;
    if (squad.length) {
      const ease = squad.filter((id) => st.k[id].vamp).length;
      result = await runBattle({ beast: beastForNight(st.night), squad, ease, label: `제 ${ROMAN[st.night]} 야` });
      tally(result);
    } else {
      result = { won: false, hp: {}, ko: [] };
      show('scene');
      await scenes.notice('CLAUSTRUM', '문을 잠갔다', '성문을 지킬 기사가 없다.\n밤이 문을 두드렸고, 봉인 하나가 깨졌다.', '밤이 깊어진다');
    }
    const rec = L.resolveNight(st, { squad, keeper, battle: result });
    st.phase = 'bell';
    show('scene');
    audio.ambient('hall');
    if (squad.length) await scenes.bell(st, rec);
    await scenes.matins(st, rec);
    if (st.gate <= 0) return await finish(false, 0);
    enterLauds();
  } finally {
    S.busy = false;
  }
}

function tally(result) {
  const s = S.st.stats;
  s.hap += result.stats.hap;
  s.perfect += result.stats.perfect + result.stats.twin;
  s.hits += result.stats.hits + result.stats.flinch;
}

function runBattle({ beast, squad, ease, label, eclipse }) {
  return new Promise((resolve) => {
    const st = S.st;
    show('battle');
    audio.ambient('field');
    $('battleResult').hidden = true;
    const defs = squad.map((id) => ({ ...KNIGHT[id], hp: st.k[id].hp, maxHp: st.k[id].maxHp }));
    const tutorial = !beast.boss && squad.length >= 2 && (store.data.hints.tutorial | 0) < 1;
    const battle = createBattle({ squad: defs, beast, ease, tremor: st.guilt, seed: (st.seed + st.night * 101 + st.rngCalls * 13) >>> 0, tutorial });
    const banner = $('battleBanner');
    const setBanner = (html) => {
      banner.hidden = !html;
      if (html) banner.innerHTML = html;
    };
    setBanner(tutorial ? '짐승이 한 기사를 노립니다. <b>고리가 닫히는 순간</b>을 기다리세요.' : null);
    S.battle = battle;
    S.view = createBattleView({
      canvas: $('arena'),
      battle,
      nightLabel: label,
      eclipse: !!eclipse,
      hints: store.data.hints,
      banner: setBanner,
      onEnd: (result, info) => {
        if (tutorial) store.data.hints.tutorial = 1;
        store.save();
        showResult(result, info, beast).then(() => {
          S.view.destroy();
          S.view = null;
          S.battle = null;
          resolve(result);
        });
      },
    });
  });
}

function showResult(result, info, beast) {
  return new Promise((res) => {
    const box = $('battleResult');
    const s = result.stats;
    box.className = 'battle-result' + (result.won ? '' : ' lost');
    let html = `<p class="scene-kicker">${result.won ? 'VICTORIA' : 'CLADES'}</p><h2>${result.won ? (beast.boss ? '참했다' : '격퇴') : '패퇴'}</h2>`;
    if (result.won) {
      html += `<dl class="tally"><dt>합</dt><dd>${s.hap}</dd><dt>완벽한 합</dt><dd>${s.perfect}</dd>${s.twin ? `<dt>맞받기</dt><dd>${s.twin}</dd>` : ''}${s.riposte ? `<dt>되받아치기</dt><dd>${s.riposte}</dd>` : ''}<dt>가장 길게 이어진 합</dt><dd>${s.maxCombo}</dd><dt>받지 못한 공격</dt><dd>${s.hits + s.flinch}</dd></dl>`;
      if (info.hesitated > 0) html += `<p class="omen">짐승이 ${countWord(info.hesitated)} 번 머뭇거렸다.<br>밤의 짐승은 혈족 앞에서만 머뭇거린다.</p>`;
    } else {
      html += `<p class="scene-text">${beast.boss || S.st.night >= S.st.nights ? '분대가 모두 쓰러졌다.' : '분대가 모두 쓰러졌다.\n성문의 봉인이 하나 깨진다.'}</p>`;
    }
    html += `<button class="btn ${result.won ? 'btn-primary' : ''}" id="btnAfter">${result.won ? (beast.night >= S.st.nights ? '달이 물러간다' : '귀환한다') : '물러난다'}</button>`;
    box.innerHTML = html;
    box.hidden = false;
    $('btnAfter').onclick = () => {
      audio.ui();
      box.hidden = true;
      res();
    };
  });
}

// ───────────────────────── 월식
async function eclipseNight(squad) {
  const st = S.st;
  st.phase = 'battle';
  const vamps = L.aliveVamps(st);
  show('scene');
  await scenes.eclipse(st, squad, vamps);
  const fighters = squad.filter((id) => !st.k[id].vamp);
  if (!fighters.length) {
    await scenes.notice('ECLIPSIS', '아무도 남지 않았다', '분대에 사람이 없다.\n성문 앞에는 혈족만이 서 있다.', '…');
    return finish(false, vamps.length);
  }
  const beasts = vamps.length ? vamps.map((v, i) => bossBeast(KNIGHT[v], st.feeds, i)) : [BEASTS.find((b) => b.id === 'eye')];
  let won = true;
  for (const beast of beasts) {
    const live = fighters.filter((id) => st.k[id].hp > 0);
    // 두 번째 혈족 앞에서: 서 있는 기사는 숨을 고른다
    if (beast !== beasts[0]) for (const id of live) st.k[id].hp = Math.min(st.k[id].maxHp, st.k[id].hp + 1);
    if (!live.length) {
      won = false;
      break;
    }
    const result = await runBattle({ beast, squad: live, ease: 0, label: '월식', eclipse: true });
    tally(result);
    for (const id of live) st.k[id].hp = Math.max(0, result.hp[id]);
    if (!result.won) {
      won = false;
      break;
    }
    if (beast.boss) {
      st.k[beast.boss].alive = false;
      st.k[beast.boss].fate = 'slain';
    }
  }
  return finish(won, vamps.length);
}

async function finish(won, bossesFaced) {
  const st = S.st;
  L.judgeEnding(st, { eclipseWon: won, bossesFaced });
  store.data.meta.endings[st.ending.key] = (store.data.meta.endings[st.ending.key] | 0) + 1;
  store.data.run = null;
  store.save();
  show('scene');
  audio.ambient(won ? 'hall' : 'off');
  const solved = st.solvedNight ? `제 ${ROMAN[st.solvedNight]} 야` : '없었다';
  const next = await scenes.ending(st, solved);
  if (next === 'again') startRun(false);
  else toTitle();
}

// ───────────────────────── 심판
function nextNight() {
  L.advanceNight(S.st);
  enterVespers();
}

async function judge(id) {
  if (S.busy) return;
  S.busy = true;
  try {
    closeSheet();
    const r = L.execute(S.st, id);
    show('scene');
    await scenes.execution(S.st, id, r.vamp);
    nextNight();
  } finally {
    S.busy = false;
  }
}

// ───────────────────────── 종이(시트)
let sheetOnClose = null;
function openSheet(title, body, onClose) {
  $('sheetTitle').textContent = title;
  const b = $('sheetBody');
  b.replaceChildren(body);
  b.scrollTop = 0;
  $('sheetBack').hidden = false;
  sheetOnClose = onClose || null;
}
function closeSheet() {
  $('sheetBack').hidden = true;
  const f = sheetOnClose;
  sheetOnClose = null;
  if (f) f();
}

function evidenceLine(st, e) {
  if (e.t === 'bell') return `<div class="ev"><span class="tag">종</span><div class="body">${chips(e.squad, st)}</div><span class="n${e.n ? '' : ' zero'}">${e.n}</span></div>`;
  if (e.t === 'feed') {
    if (e.where === 'home') {
      const nb = L.seatNeighbors(st, e.victim).filter((x) => e.stayers.includes(x));
      return `<div class="ev"><span class="tag blood">피</span><div class="body">${chip(e.victim, st)} 성당에서 피를 잃음<br>그 밤 곁자리에 남은 이: ${nb.length ? chips(nb, st) : '없음'}</div></div>`;
    }
    return `<div class="ev"><span class="tag blood">피</span><div class="body">${chip(e.victim, st)} 출정 중 피를 잃음<br>함께 나간 이: ${chips(e.squad.filter((x) => x !== e.victim), st)}</div></div>`;
  }
  if (e.t === 'nofeed') return `<div class="ev"><span class="tag blood">피</span><div class="body">조용한 밤. 아무도 피를 잃지 않았다.<br>남은 이: ${chips(e.stayers, st)}</div></div>`;
  if (e.t === 'report') return `<div class="ev"><span class="tag pale">조각</span><div class="body">${chip(e.keeper, st)}의 말: 곁의 ${chips(e.neighbors, st)} 중 혈족</div><span class="n${e.n ? '' : ' zero'}">${e.n}</span></div>`;
  if (e.t === 'exec') return `<div class="ev"><span class="tag">심판</span><div class="body">${chip(e.id, st)} ${e.vamp ? '<span style="color:var(--gold-hi)">혈족이었다</span>' : '<span style="color:var(--blood-hi)">사람이었다</span>'}</div></div>`;
  return '';
}

function openLedger() {
  const st = S.st;
  const box = h('div');
  const { d } = knowledge();
  const found = st.evidence.filter((e) => e.t === 'exec' && e.vamp).length;
  let html = `<p>혈족은 ${countWord(st.vampCount)}. 드러난 혈족 ${found}. 조용한 밤이 아니면 매 밤 한 명이 피를 잃는다.</p>`;
  if (st.assist) {
    html += `<p style="color:var(--gold)">종지기의 귀: 지금까지의 증거에 맞는 경우는 ${d.worlds}가지.</p>`;
    if (d.worlds > 1 && d.worlds <= 6) {
      const ws = L.consistentWorlds(st);
      html += '<p style="font-size:13.5px;color:var(--bone-dim)">' + ws.map((w) => w.map((id) => KNIGHT[id].name).join(' + ')).join(' / ') + '</p>';
    }
  }
  if (!st.evidence.length) html += '<p style="margin-top:12px;color:var(--bone-dim)">아직 적힌 것이 없다. 첫 출정이 끝나면 종과 피와 조각의 기록이 여기에 쌓인다.</p>';
  const nights = [...new Set(st.evidence.map((e) => e.night))];
  for (const n of nights.reverse()) {
    html += `<h3>제 ${ROMAN[n]} 야</h3>`;
    for (const e of st.evidence.filter((x) => x.night === n)) html += evidenceLine(st, e);
  }
  box.innerHTML = html;
  openSheet('장부', box);
}

function knightBlock(st, id, withMarks) {
  const kd = KNIGHT[id];
  const k = st.k[id];
  const { sure } = knowledge();
  const state = [];
  if (!k.alive) {
    state.push({ 'executed-human': '<span class="bad">심판됨 · 사람이었다</span>', 'executed-vamp': '심판됨 · 혈족이었다', drained: '<span class="pale">피를 두 번 잃고 죽었다</span>', slain: '월식에 베었다' }[k.fate] || '죽음');
  } else {
    state.push(`체력 ${k.hp}/${k.maxHp}`);
    if (k.weak > 0) state.push('<span class="pale">피를 잃음 · 이번 밤 출정 불가</span>');
    else if (k.pale > 0) state.push('<span class="pale">피를 한 번 잃었다</span>');
    if (k.hurt > 0) state.push('<span class="bad">쓰러짐 · 이번 밤 출정 불가</span>');
    if (sure[id] === 'human') state.push('사람으로 확인됨');
    if (sure[id] === 'vamp') state.push('<span class="bad">혈족으로 확인됨</span>');
  }
  const nb = L.seatNeighbors(st, id).map((x) => KNIGHT[x].name).join(', ');
  let html = `<div class="who${k.alive ? '' : ' dead'}"><div class="face" style="background-image:url(${img(id, 'face')})"></div><div>
    <h4>${kd.name}<small>${kd.title} · ${kd.order}</small></h4>
    <div class="state">${state.join(' · ')}</div>
    <p><b>${kd.trait.name}</b> ${kd.trait.desc}</p>
    <p>${kd.bio}</p><p>곁자리: ${nb}</p>`;
  if (withMarks && k.alive && !sure[id]) {
    html += `<div class="marks" data-id="${id}">${[['?', 1, '의심'], ['○', 2, '결백'], ['✕', 3, '혈족']].map(([g, v, t]) => `<button data-v="${v}" aria-pressed="${k.mark === v}" aria-label="${t}">${g} ${t}</button>`).join('')}</div>`;
  }
  return html + '</div></div>';
}

function wireMarks(box, redraw) {
  for (const m of box.querySelectorAll('.marks button')) {
    m.onclick = () => {
      const k = S.st.k[m.parentElement.dataset.id];
      const v = +m.dataset.v;
      k.mark = k.mark === v ? 0 : v;
      audio.ui();
      save();
      redraw();
      if (!$('hub').hidden) refreshHub();
    };
  }
}

function openRoster() {
  const st = S.st;
  const box = h('div');
  const draw = () => {
    box.innerHTML = '<p style="color:var(--bone-dim);font-size:13.5px">창의 자리 순서대로. 맨 끝과 맨 처음은 서로 곁자리다.</p>' + st.seats.map((id) => knightBlock(st, id, true)).join('');
    wireMarks(box, draw);
  };
  draw();
  openSheet('명부', box);
}

function openKnight(id) {
  const st = S.st;
  const box = h('div');
  const draw = () => {
    box.innerHTML = knightBlock(st, id, true);
    wireMarks(box, draw);
  };
  draw();
  openSheet(KNIGHT[id].name, box);
}

function openRules(onClose) {
  const box = h('div');
  box.innerHTML =
    '<h3>밤의 규칙</h3>' + RULES_TEXT.map(([a, b]) => `<div class="rule"><b>${a}</b><span>${b}</span></div>`).join('') +
    '<h3>성문 앞의 규칙</h3>' + BATTLE_RULES.map(([a, b]) => `<div class="rule"><b>${a}</b><span>${b}</span></div>`).join('') +
    '<p style="margin-top:12px;color:var(--bone-dim);font-size:13.5px">건반: 왼쪽·가운데·오른쪽 기사 = A S D 또는 J K L 또는 ← ↓ →</p>';
  openSheet('규칙', box, onClose);
}

function openTribunal(id) {
  const st = S.st;
  const kd = KNIGHT[id];
  const { d, sure } = knowledge();
  const box = h('div', 'tribunal');
  let know = '';
  if (sure[id] === 'vamp') know = '<p class="know bad">종지기: 틀림없어요. 이분은 혈족이에요.</p>';
  else if (sure[id] === 'human') know = '<p class="know bad">종지기: 이분은 사람이에요. 확실해요. 그래도 세우시겠어요?</p>';
  else if (st.assist) know = `<p class="know">종지기: 아직 몰라요. 가능한 ${d.worlds}가지 경우 중 ${Math.round(d.k[id].p * d.worlds)}가지에서 이분이 혈족이에요.</p>`;
  else know = '<p class="know">확실한 것은 없다. 판단은 단장의 몫이다.</p>';
  const mine = st.evidence.filter((e) => (e.t === 'bell' && e.squad.includes(id)) || (e.t === 'feed' && (e.victim === id || (e.where === 'home' && L.seatNeighbors(st, e.victim).includes(id) && e.stayers.includes(id)))) || (e.t === 'report' && (e.keeper === id || e.neighbors.includes(id))));
  box.innerHTML = `<div class="verdict-frame"><div class="art" style="background-image:url(${img(id, 'full')})"></div></div>
    <h3>${kd.name}</h3><p class="sub">${kd.title} · ${kd.order}</p>
    <p class="quote">${kd.plea}</p>${know}
    <div class="evlist">${mine.length ? '<h3 style="font-size:15px;color:var(--gold);border-bottom:1px solid #3a3444;padding-bottom:4px;margin-top:8px">이 기사가 얽힌 기록</h3>' + mine.map((e) => `<div style="font-size:12px;color:var(--bone-dim);margin-top:6px">제 ${ROMAN[e.night]} 야</div>` + evidenceLine(st, e)).join('') : ''}</div>
    <div class="dock" style="width:100%"><button class="btn" id="btnSpare">거둔다</button><button class="btn btn-blood" id="btnJudge">심판한다</button></div>`;
  openSheet('심판대', box);
  $('btnSpare').onclick = () => {
    audio.ui();
    closeSheet();
  };
  $('btnJudge').onclick = () => judge(id);
}

function openMenu(inBattle) {
  const box = h('div', 'menu-list');
  const s = store.data.settings;
  const add = (label, cls, fn) => {
    const b = h('button', 'btn ' + (cls || ''), label);
    b.onclick = () => {
      audio.ui();
      fn(b);
    };
    box.appendChild(b);
  };
  if (inBattle) add('계속 싸운다', 'btn-primary', () => closeSheet());
  add('소리 ' + (s.sound ? '끄기' : '켜기'), '', (b) => {
    s.sound = !s.sound;
    store.save();
    audio.setMuted(!s.sound);
    b.textContent = '소리 ' + (s.sound ? '끄기' : '켜기');
  });
  if (!inBattle && S.st) {
    add('종지기의 귀 ' + (S.st.assist ? '끄기' : '켜기'), '', (b) => {
      S.st.assist = !S.st.assist;
      s.assist = S.st.assist;
      store.save();
      b.textContent = '종지기의 귀 ' + (S.st.assist ? '끄기' : '켜기');
      refreshHub();
    });
  }
  add('규칙', '', () => openRules(inBattle ? () => S.view && S.view.pause(false) : null));
  if (!inBattle) {
    add('표지로 돌아간다 (이 밤은 저장된다)', 'btn-quiet', () => {
      closeSheet();
      toTitle();
    });
  }
  if (!inBattle && S.st) box.appendChild(h('p', null, '<span style="font-size:13px;color:var(--bone-dim)">종지기의 귀: 켜면 증거만으로 확실해진 정체를 루치아가 창에 표시해 준다. 꺼 두면 장부를 읽고 직접 추리한다.</span>'));
  openSheet(inBattle ? '멈춤' : '차림', box, inBattle ? () => S.view && S.view.pause(false) : null);
}

// ───────────────────────── 시작
function boot(hot) {
  fx.init($('fx'));
  if (hot && hot.run && !store.data.run) store.data.run = hot.run;
  audio.setMuted(!store.data.settings.sound);
  initTitle();
  $('btnLedger').onclick = () => {
    audio.ui();
    openLedger();
  };
  $('btnRoster').onclick = () => {
    audio.ui();
    openRoster();
  };
  $('btnMenu').onclick = () => {
    audio.ui();
    openMenu(false);
  };
  $('btnPause').onclick = () => {
    if (!S.view) return;
    S.view.pause(true);
    openMenu(true);
  };
  $('sheetClose').onclick = () => {
    audio.ui();
    closeSheet();
  };
  $('sheetBack').addEventListener('click', (e) => {
    if (e.target === $('sheetBack')) closeSheet();
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && S.view && !S.view.paused && $('sheetBack').hidden) {
      S.view.pause(true);
      openMenu(true);
    }
  });
  document.addEventListener('contextmenu', (e) => e.preventDefault());
  show('title');

  // 시험과 밸런스 확인용 손잡이
  window.__knell = {
    S,
    store,
    L,
    // 봇이 대신 싸운다. skill 예: { parry: .95, jitter: 40, perfect: .7, restraint: 1 }
    // 시험용: 원하는 상대와 바로 싸운다. { boss:'vivienne' } 또는 { beast:'twinhead' }
    fight({ boss, beast, squad, feeds = 4 } = {}) {
      const st = S.st;
      const who = squad || L.aliveIds(st).filter((id) => id !== boss).slice(0, 3);
      const foe = boss ? bossBeast(KNIGHT[boss], feeds, 0) : BEASTS.find((x) => x.id === beast) || BEASTS[0];
      return runBattle({ beast: foe, squad: who, ease: 0, label: boss ? '월식' : '시험', eclipse: !!boss });
    },
    // speed: 한 프레임에 전투 시간을 몇 배로 돌릴지(시험용).
    autoBattle(skill = { parry: 0.95, jitter: 40, perfect: 0.7, restraint: 1 }, speed = 1) {
      const b = S.battle;
      if (!b || b.__auto) return false;
      b.__auto = true;
      const bot = createBot(b, skill, 11);
      const orig = b.update;
      b.update = (dt) => {
        for (let i = 0; i < speed; i++) {
          bot();
          orig(dt);
        }
      };
      return true;
    },
  };
}

const hot = window.claude && window.claude.hot;
if (hot && hot.snapshot) hot.snapshot(() => ({ run: store.data.run }));
if (hot && hot.ready) hot.ready((d) => boot(d || {}));
else boot((hot && hot.data) || {});
