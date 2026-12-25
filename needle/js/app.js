/* 밤바늘 — 화면 흐름: 타이틀 → 머리말 → 아이 고르기 → 밤의 문자판 → 전투 → 보상 → … → 끝. */
(function (root) {
  'use strict';
  const NH = root.NH;
  const E = NH.E, C = NH.C, D = NH.D, A = NH.A, B = NH.B, Run = NH.Run, P = D.P;
  const $ = (id) => document.getElementById(id);
  const SCREENS = ['title', 'intro', 'select', 'map', 'battle', 'reward', 'rest', 'end'];
  const THEME = { gate: 'ember', alley: 'brass', swing: 'dusk', belfry: 'frost', lefthand: 'grasp' };
  const SAVE = 'nighthand.save.v3', TIPS = 'nighthand.tips.v1', PREF = 'nighthand.pref.v1';
  const SAVE_V = 3; // 규칙이 바뀌면 올린다: 옛 저장으로 전투 중간을 잇지 않게

  let cur = 'title', run = null, rewards = null, picks = [], focus = 'noeul', battle = null;
  let titleTimer = 0, titleIdx = 0, mapRaf = 0, tips = {}, restMode = false, roadRaf = 0;
  let pups = {}; // 숨 쉬는 큰 그림들
  let pref = {};
  // 걸음 규칙 두 가지: 처음 판(아군이 막는다)과 그다음 판(자리를 바꾼다). 언제든 바꿀 수 있다.
  const MOVES = {
    swap: '자리 바꿈: 아군이 선 칸으로 걸으면 자리를 바꾼다. 바늘 칸에 들어온 아이가 그 자리에서 바로 움직인다.',
    block: '막힘: 아군이 선 칸으로는 걸을 수 없다. 돌아가거나, 다른 수를 둔다. (처음 판의 규칙)',
  };
  const moveRule = () => (pref.move === 'block' ? 'block' : 'swap');
  function syncMove() {
    const m = moveRule();
    document.querySelectorAll('.mv button').forEach((b) => b.classList.toggle('on', b.dataset.mv === m));
    document.querySelectorAll('.mv-note').forEach((n) => { n.textContent = MOVES[m]; });
  }
  function setMove(m) {
    pref.move = m === 'block' ? 'block' : 'swap'; store.set(PREF, pref);
    if (run) run.move = pref.move;
    if (battle) { battle.move = pref.move; B.refresh(); }
    syncMove();
  }

  const store = {
    get(k) { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* 저장이 안 되는 곳에서도 그냥 돈다 */ } },
    del(k) { try { localStorage.removeItem(k); } catch (e) { /* 같음 */ } },
  };

  function show(name) {
    SCREENS.forEach((n) => { $('s-' + n).hidden = n !== name; });
    cur = name;
    if (name !== 'battle') B.stop();
    if (name !== 'title') { clearInterval(titleTimer); titleTimer = 0; }
    if (name !== 'map') cancelAnimationFrame(mapRaf);
    ['title', 'select', 'end'].forEach((k) => { if (pups[k]) { if (k === name) pups[k].start(); else pups[k].stop(); } });
  }

  /* ---------- 저장 ---------- */
  function blob() {
    if (!run || run.lost || run.done) return {};
    const o = { v: SAVE_V, at: cur, run, rewards, restMode };
    if (cur === 'battle' && battle) { const b = E.clone(battle); b.log = []; o.battle = b.phase === 'await' ? b : null; }
    return o;
  }
  function save() { const b = blob(); if (b.v) store.set(SAVE, b); else store.del(SAVE); }
  function resume(b) {
    if (!b || b.v !== SAVE_V || !b.run) return false;
    run = b.run; rewards = b.rewards || null; restMode = !!b.restMode;
    run.move = moveRule(); if (b.battle) b.battle.move = run.move; // 걸음 규칙은 지금 골라 둔 것을 따른다
    if (b.at === 'battle') toBattle(b.battle || null);
    else if (b.at === 'reward' && rewards) toReward();
    else if (b.at === 'rest') toRest();
    else toMap();
    return true;
  }

  /* ---------- 타이틀 ---------- */
  function toTitle() {
    show('title');
    $('b-cont').hidden = (store.get(SAVE) || {}).v !== SAVE_V;
    const order = C.heroOrder;
    pups.title.set('art/' + order[titleIdx % order.length] + '.webp');
    clearInterval(titleTimer);
    titleTimer = setInterval(() => { titleIdx++; pups.title.set('art/' + order[titleIdx % order.length] + '.webp'); }, 3600);
  }

  function toIntro() {
    show('intro');
    const ps = Array.from($('s-intro').querySelectorAll('p'));
    ps.forEach((p) => p.classList.remove('on'));
    ps.forEach((p, i) => setTimeout(() => { if (cur === 'intro') p.classList.add('on'); }, 200 + i * 1100));
  }

  /* ---------- 아이 고르기 ---------- */
  function toSelect() {
    show('select');
    if (!picks.length) picks = ['noeul', 'chalna', 'dalmuri']; // 처음엔 다루기 쉬운 셋을 미리 골라 둔다
    const row = $('sel-row');
    row.innerHTML = C.heroOrder.map((k) => '<button type="button" class="pick" data-k="' + k + '" aria-label="' + C.heroes[k].name + (C.heroes[k].rank === 'S' ? ' (S급)' : '') + '"><img src="art/' + k + '-face.webp" alt=""></button>').join('');
    renderSelect();
  }
  function renderSelect() {
    const d = C.heroes[focus];
    pups.select.set('art/' + focus + '.webp');
    const at = d.skill.at.map((h) => D.ROMAN[h % 12] + '시').join('·');
    $('sel-info').innerHTML = '<p class="ti">' + (d.rank === 'S' ? '<i class="rk">S급</i>' : '') + d.title + ' · 체력 ' + d.hp + '</p><h3>' + d.name + '</h3><p class="bl">' + d.blurb + '</p>' +
      '<div class="ab"><b>베기 · ' + d.strike.name + '</b>' + d.strike.desc + '</div>' +
      '<div class="ab sk"><b>기술 · ' + d.skill.name + ' <span class="dim" style="font-weight:600;font-size:12px">' + at + '에 돌아온다</span></b>' + d.skill.desc + '</div>' +
      (d.rank === 'S' ? '<div class="ab hk"><b>해킹 · S급</b>태엽으로 건다. 차례는 쓰지 않는다. ' + C.hackOrder.map((k) => C.hacks[k].name + ' ' + C.hacks[k].cost).join(' · ') + '</div>' : '');
    Array.from($('sel-row').children).forEach((el) => {
      const k = el.dataset.k, i = picks.indexOf(k);
      el.className = 'pick' + (k === focus ? ' focus' : '') + (i >= 0 ? ' in' : '') + (C.heroes[k].rank === 'S' ? ' s' : '');
      el.dataset.n = i >= 0 ? i + 1 : '';
    });
    $('sel-n').textContent = picks.length + ' / 3';
    const inP = picks.indexOf(focus) >= 0;
    $('b-toggle').textContent = inP ? NH.josa(d.name, '을', '를') + ' 뺀다' : picks.length >= 3 ? '셋이 찼다' : NH.josa(d.name, '을', '를') + ' 고른다';
    $('b-go').disabled = picks.length !== 3;
  }
  function togglePick(k) {
    const i = picks.indexOf(k);
    if (i >= 0) picks.splice(i, 1); else if (picks.length < 3) picks.push(k); else { A.deny(); return; }
    A.select(); renderSelect();
  }

  /* ---------- 밤의 문자판 ---------- */
  function partyHtml() {
    return run.party.map((p) => '<div class="pm' + (p.hp <= 2 ? ' low' : '') + '"><img src="art/' + p.key + '-face.webp" alt=""><span>' + C.heroes[p.key].name + ' <b>' + p.hp + '</b>/' + p.max + '</span></div>').join('');
  }
  function toMap() {
    show('map');
    const node = Run.node(run);
    $('map-n').textContent = D.ROMAN[node.hour] + '시';
    let extra = '';
    (node.quirks || []).forEach((qk) => { extra += '<p class="q">이 방의 시계: ' + qk.rot + '바퀴째에 ' + C.quirks[qk.k].name + '</p>'; });
    if (run.quest) extra += '<p class="q">부탁: ' + C.quests[run.quest.k].name(run.quest) + '</p>';
    if (run.graspDelta && node.kind !== 'rest') extra += '<p class="q">손아귀가 ' + Math.abs(run.graspDelta) + '바퀴 ' + (run.graspDelta > 0 ? '늦게' : '빨리') + ' 닫힌다</p>';
    $('stop').innerHTML = '<p class="eyebrow">' + (node.boss ? '손' : node.kind === 'rest' ? '쉼' : node.elite ? '센 적' : '전투') + '</p><h3>' + D.ROMAN[node.hour] + '시 · ' + node.name + '</h3><p>' + node.line + '</p>' + extra;
    $('map-party').innerHTML = partyHtml();
    $('map-relics').innerHTML = run.relics.map((k) => '<span title="' + C.relics[k].text + '">' + C.relics[k].name + '</span>').join('');
    $('b-enter').textContent = node.kind === 'rest' ? '앉는다' : '들어간다';
    save();
    const cv = $('mapc'), ctx = cv.getContext('2d');
    const loop = (ts) => {
      if (cur !== 'map') return;
      const wrap = cv.parentElement;
      const S = Math.max(200, Math.floor(Math.min(wrap.clientWidth, wrap.clientHeight, 520)));
      const dpr = Math.min(3, root.devicePixelRatio || 1);
      if (cv.width !== Math.round(S * dpr)) { cv.style.width = S + 'px'; cv.style.height = S + 'px'; cv.width = cv.height = Math.round(S * dpr); }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, S, S);
      const g = D.geom(S);
      D.base(ctx, g, D.THEMES.ember, ts, { dimFrom: C.night.length });
      for (let h = 1; h <= 12; h++) {
        const sl = h % 12, p = D.at(g, sl, g.rt), n = C.night[h - 1];
        if (!n) { ctx.globalAlpha = 0.5; D.socket(ctx, g, sl, null, { col: 'rgba(90,63,166,0.5)' }); ctx.globalAlpha = 1; continue; }
        const idx = h - 1, done = idx < run.node, here = idx === run.node;
        ctx.save(); ctx.translate(p.x, p.y);
        const r = g.tr * (here ? 1.12 : 0.95);
        if (here) { ctx.beginPath(); ctx.arc(0, 0, r * (1.3 + Math.sin(ts * 0.005) * 0.06), 0, D.TAU); ctx.lineWidth = 2; ctx.strokeStyle = P.cream; ctx.stroke(); }
        D.disc(ctx, 0, 0, r, done ? P.goldD : n.boss ? P.plumDD : '#160a1c');
        ctx.beginPath(); ctx.arc(0, 0, r, 0, D.TAU); ctx.lineWidth = 2; ctx.strokeStyle = done ? P.gold : n.boss ? P.lilac : P.crimD; ctx.stroke();
        ctx.beginPath(); ctx.arc(0, 0, r * 0.96, 0, D.TAU); ctx.clip();
        if (done) { D.star4(ctx, 0, 0, r * 0.6, P.goldL, 0); }
        else if (n.kind === 'rest') { // 찻잔
          D.poly(ctx, [-r * 0.5, -r * 0.2, r * 0.4, -r * 0.2, r * 0.26, r * 0.42, -r * 0.36, r * 0.42], P.cream);
          ctx.beginPath(); ctx.arc(r * 0.46, r * 0.08, r * 0.2, -1.4, 1.4); ctx.lineWidth = r * 0.1; ctx.strokeStyle = P.cream; ctx.stroke();
          ctx.fillStyle = P.gold; ctx.fillRect(-r * 0.6, r * 0.46, r * 1.1, r * 0.1);
        } else {
          const kind = n.boss ? 'finger' : n.elite ? 'bell' : n.enemies.map((e) => e.k).sort((a, b2) => C.enemies[b2].tier - C.enemies[a].tier)[0];
          ctx.globalAlpha = here ? 1 : 0.6;
          D.ICON[kind](ctx, r * 0.84, ts, { id: h, intent: null });
        }
        ctx.restore();
      }
      D.shortHand(ctx, g, node.hour % 12, D.THEMES.ember);
      D.longHand(ctx, g, 0, D.THEMES.ember, ts, 0);
      D.hub(ctx, g);
      mapRaf = requestAnimationFrame(loop);
    };
    cancelAnimationFrame(mapRaf); mapRaf = requestAnimationFrame(loop);
  }

  /* ---------- 전투 ---------- */
  // 처음 한 번만 보여 주는 도움말. 아래 판의 말 자리에 뜬다.
  function tip(key, text) {
    if (tips[key]) return '';
    tips[key] = 1; store.set(TIPS, tips);
    return text;
  }
  function toBattle(saved) {
    show('battle');
    const node = Run.node(run);
    battle = saved || Run.battle(run);
    B.start(battle, node, {
      theme: THEME[node.id] || 'ember',
      onEnd: afterBattle,
      hooks: {
        onTurn(s, L, th) {
          s.log = []; save();
          const any = Object.keys(th.byId).some((id) => { const u = E.unit(s, +id); return u && u.side === 'hero'; });
          return tip('touch', '큰바늘이 닿은 아이가 움직인다. 빛나는 칸을 눌러 수를 고르고, 같은 칸을 한 번 더 눌러 둔다.')
            || (L.rc && tip('rc', '태엽이 절반 넘게 감겼다. 수를 고른 뒤 ‘끊기’를 누르면 태엽 절반을 쓰고, 그 수를 둔 자리에서 한 번 더 움직인다. 바늘은 가지 않는다.'))
            || (L.hack && L.hack.some((h) => h.ok) && tip('hack', 'S급은 태엽으로 적을 해킹한다. 태엽 줄 옆의 ‘해킹’을 누르고, 걸 것과 적을 고른다. 차례는 쓰지 않는다. 건 다음 똑딱부터 켜진다.'))
            || (!L.skill.ready && tip('mark', '쓴 기술은 제 시각에 돌아온다. 테 바깥에서 밝게 뛰는 얼굴이 그 자리다. 큰바늘이 거기 닿으면 돌아온다.'))
            || (L.step.swaps.length && tip('swap', '아군이 선 칸으로 걸으면 자리를 바꾼다. 바늘 칸에 들어온 아이가 그 자리에서 바로 움직인다.'))
            || (s.graspClosed && tip('age', '손아귀가 닫혔다. 바퀴마다 아이들이 한 번씩 늙고 1 피해를 입는다. 세 번째에는 재가 된다. 위쪽에 다음에 올 일이 적혀 있다.'))
            || (s.events.some((e) => e.rot > s.rot) && tip('quirk', '이 방의 시계는 변덕을 부린다. 위쪽 딱지를 누르면 언제 무슨 일이 벌어지는지 나온다. 붉은 숫자에는 이미 셈해져 있다.'))
            || (!L.strike.targets.length && L.step.targets.length && tip('step', '시계 방향(금빛 화살)으로 걸으면 바늘이 곧 다시 닿아 한 번 더 움직인다. 거슬러 걸으면 이번 바퀴 차례가 끝난다.'))
            || (any && tip('threat', '붉은 숫자는 아이들이 가만히 있을 때 한 바퀴 안에 그 칸에 떨어질 피해다. 수를 고르면 그 뒤의 앞날로 바뀐다.'))
            || (L.hour && tip('hour', '정각이다. 작은바늘이 가리키는 칸에서 움직이는 아이는 피해가 2배가 되고 쓴 기술이 바로 돌아온다.'))
            || (s.boss && tip('boss', '손가락 다섯을 모두 펴면 이긴다. 손가락끼리는 서로 다치지 않는다. 셋이 남으면 손이 큰바늘을 붙잡기 시작한다.'))
            || '';
        },
      },
    });
  }
  function afterBattle(s) {
    Run.settle(run, s);
    battle = null;
    if (run.lost) { store.del(SAVE); toEnd(false); return; }
    if (run.node >= C.night.length - 1) { Run.next(run); store.del(SAVE); toEnd(true); return; }
    rewards = Run.rewards(run); restMode = false;
    toReward();
  }

  /* ---------- 길에서 만나는 이 ---------- */
  // 치를 값과 얻을 것은 단추에 그대로 적혀 있다. 고르면 한마디 듣고 간다.
  function openRoad(key) {
    const npc = C.npcs[key];
    $('road').hidden = false;
    $('road-name').textContent = npc.name;
    $('road-lines').innerHTML = npc.lines.map((l) => '<p class="ln">' + l + '</p>').join('');
    Array.from($('road-lines').children).forEach((p, i) => setTimeout(() => p.classList.add('on'), 250 + i * 800));
    $('road-cards').hidden = false; $('road-note').hidden = true; $('b-road-go').hidden = true;
    $('road-cards').innerHTML = npc.choices.map((c, i) => '<button type="button" class="card" data-i="' + i + '"' + (c.ok && !c.ok(run) ? ' disabled' : '') + '><b>' + c.label + '</b><p>' + c.text + '</p></button>').join('');
    $('road-cards').dataset.k = key;
    const cv = $('road-c'), ctx = cv.getContext('2d');
    const dpr = Math.min(3, root.devicePixelRatio || 1); cv.width = cv.height = Math.round(96 * dpr);
    const loop = (ts) => {
      if ($('road').hidden) return;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, 96, 96);
      ctx.save(); ctx.translate(48, 50); D.NPC[npc.icon](ctx, 34, Math.floor(ts / D.FRAME) * D.FRAME); ctx.restore();
      roadRaf = requestAnimationFrame(loop);
    };
    cancelAnimationFrame(roadRaf); roadRaf = requestAnimationFrame(loop);
  }
  function answerRoad(i) {
    const key = $('road-cards').dataset.k;
    const r = Run.answer(run, key, i);
    $('road-cards').hidden = true;
    $('road-lines').innerHTML = '<p class="ln re on">' + r.reply + '</p>';
    $('road-note').textContent = r.note; $('road-note').hidden = !r.note;
    $('b-road-go').hidden = false;
    save();
  }

  /* ---------- 보상과 찻자리 ---------- */
  const GLYPH = {
    relic: '<svg class="gl" viewBox="-22 -22 44 44" aria-hidden="true"><g fill="#e9a53c">' + Array.from({ length: 8 }, (_, i) => '<rect x="-4" y="-21" width="8" height="10" transform="rotate(' + i * 45 + ')"/>').join('') + '<circle r="14"/></g><circle r="6" fill="#0d0818"/></svg>',
    upgrade: '<svg class="gl" viewBox="-22 -22 44 44" aria-hidden="true"><path d="M0-21 4-4 21 0 4 4 0 21-4 4-21 0-4-4Z" fill="#b7a2ff"/></svg>',
    heal: '<svg class="gl" viewBox="-22 -22 44 44" aria-hidden="true"><path d="M-14-8H12L8 12H-10Z" fill="#fff3dc"/><path d="M12-4a6 6 0 0 1 0 12" fill="none" stroke="#fff3dc" stroke-width="3"/><rect x="-17" y="14" width="30" height="3" fill="#e9a53c"/></svg>',
  };
  function cardHtml(r, i) {
    return '<button type="button" class="card' + (r.type === 'upgrade' ? ' up' : '') + '" data-i="' + i + '">' + GLYPH[r.type] + '<b>' + r.name + '</b><p>' + r.text + '</p></button>';
  }
  function toReward() {
    show('reward');
    const node = Run.node(run);
    $('rw-title').textContent = restMode ? '태엽을 감는다' : '톱니 하나를 고른다';
    $('rw-sub').textContent = D.ROMAN[node.hour] + '시';
    $('rw-line').textContent = restMode ? '찻잔 옆에 굴러다니던 것들.' : NH.josa(node.name, '을', '를') + ' 지났다. 바닥에 떨어진 것 가운데 하나를 줍는다.';
    $('cards').innerHTML = rewards.map(cardHtml).join('');
    $('rw-notes').innerHTML = restMode ? '' : (run.notes || []).map((n) => '<span>' + n + '</span>').join('');
    $('rw-party').innerHTML = partyHtml();
    save();
  }
  function toRest() {
    show('rest');
    $('rest-n').textContent = D.ROMAN[Run.node(run).hour] + '시';
    $('rest-cards').innerHTML = cardHtml({ type: 'heal', name: '차를 마신다', text: '아이 모두 체력 3 회복.' }, 0) + cardHtml({ type: 'relic', name: '태엽을 감는다', text: '톱니 하나를 고른다. 회복은 없다.' }, 1);
    $('rest-party').innerHTML = partyHtml();
    save();
  }

  /* ---------- 끝 ---------- */
  function toEnd(won) {
    show('end');
    A.music(false);
    const st = run.stats;
    $('end-eye').textContent = won ? 'VI시 · 첫 밤의 끝' : D.ROMAN[Run.node(run) ? Run.node(run).hour : 6] + '시에서';
    $('end-title').textContent = won ? '왼손이 풀렸다.' : run.aged ? '아이들이 재가 되었다.' : '바늘이 멈췄다.';
    $('end-line').textContent = won ? '밤은 아직 여섯 시간이 남았다. 오른손이 기다린다.' : run.aged ? '손아귀 안에서는 세 바퀴가 한평생이다. 다음엔 더 빨리.' : '멈춘 바늘은 부러지지 않는다. 다시 감으면 된다.';
    const rows = [['돌린 바퀴', st.rot], ['쓰러뜨린 것', st.kills], ['준 피해', st.dealt], ['받은 피해', st.taken], ['정각에 둔 수', st.hourActs], ['가장 긴 사슬', st.bestChain]];
    $('end-stats').innerHTML = rows.map((r) => '<dt>' + r[0] + '</dt><dd>' + r[1] + '</dd>').join('');
    pups.end.set('art/' + run.party[0].key + '.webp');
    if (won) A.win();
  }

  /* ---------- 묶기 ---------- */
  function openRules() { A.ui(); $('rules').hidden = false; }
  function boot(data) {
    tips = store.get(TIPS) || {};
    pref = store.get(PREF) || {};
    A.setMute(!!pref.mute);
    syncMove();
    document.addEventListener('click', (ev) => { const b = ev.target.closest('.mv button'); if (!b) return; A.init(); A.ui(); setMove(b.dataset.mv); });
    B.mount();
    pups = { title: D.Puppet($('t-art'), { fade: 0.08 }), select: D.Puppet($('sel-art'), { fade: 0.34 }), end: D.Puppet($('end-art'), { align: 'left', alpha: 0.9 }) };
    $('b-snd').style.opacity = pref.mute ? 0.4 : 1;

    $('b-new').onclick = () => { A.init(); A.music(true); A.ui(); store.del(SAVE); run = null; picks = []; if (tips.intro) toSelect(); else { tips.intro = 1; store.set(TIPS, tips); toIntro(); } };
    $('b-cont').onclick = () => { A.init(); A.music(true); A.ui(); if (!resume(store.get(SAVE))) toSelect(); };
    $('b-how').onclick = openRules; $('b-rules').onclick = openRules; $('b-rules2').onclick = openRules;
    $('b-rules-x').onclick = () => { A.ui(); $('rules').hidden = true; };
    $('rules').addEventListener('click', (ev) => { if (ev.target.id === 'rules') $('rules').hidden = true; });
    $('b-intro').onclick = () => { A.ui(); toSelect(); };
    $('sel-row').addEventListener('click', (ev) => { const b = ev.target.closest('.pick'); if (!b) return; const k = b.dataset.k; if (focus === k) togglePick(k); else { focus = k; A.ui(); renderSelect(); } });
    $('b-toggle').onclick = () => togglePick(focus);
    $('b-go').onclick = () => { if (picks.length !== 3) return; A.select(); run = Run.start(picks, (Date.now() % 100000) + 1); run.move = moveRule(); toMap(); };
    $('b-enter').onclick = () => { A.select(); const n = Run.node(run); if (n.kind === 'rest') { toRest(); return; } const k = Run.road(run); if (k) openRoad(k); else toBattle(null); };
    $('road-cards').addEventListener('click', (ev) => { const c = ev.target.closest('.card'); if (!c || c.disabled) return; A.select(); answerRoad(+c.dataset.i); });
    $('b-road-go').onclick = () => { A.select(); $('road').hidden = true; toBattle(null); };
    $('cards').addEventListener('click', (ev) => {
      const c = ev.target.closest('.card'); if (!c) return;
      A.select(); Run.take(run, rewards[+c.dataset.i]); rewards = null; restMode = false; Run.next(run); toMap();
    });
    $('rest-cards').addEventListener('click', (ev) => {
      const c = ev.target.closest('.card'); if (!c) return;
      A.select();
      if (+c.dataset.i === 0) { Run.take(run, { type: 'heal', n: 3 }); Run.next(run); toMap(); }
      else { rewards = Run.rewards(run).filter((r) => r.type !== 'heal'); restMode = true; toReward(); }
    });
    $('b-snd').onclick = () => { A.init(); const m = !A.muted; A.setMute(m); pref.mute = m; store.set(PREF, pref); $('b-snd').style.opacity = m ? 0.4 : 1; if (!m) A.music(true); };
    $('b-title').onclick = () => { A.ui(); toTitle(); };
    $('b-again').onclick = () => { A.init(); A.music(true); A.ui(); picks = run ? run.party.map((p) => p.key) : []; run = null; toSelect(); };

    if (root.claude && root.claude.hot && root.claude.hot.snapshot) root.claude.hot.snapshot(() => blob());
    if (!(data && data.v === SAVE_V && resume(data))) toTitle();
  }

  NH.app = { toTitle, toSelect, toMap, toBattle, setMove, get move() { return moveRule(); }, get run() { return run; }, get screen() { return cur; }, setPicks(p) { picks = p.slice(); focus = p[0] || focus; if (cur === 'select') renderSelect(); } };
  const hot = root.claude && root.claude.hot;
  if (hot && hot.ready) hot.ready(boot); else boot((hot && hot.data) || {});
})(typeof globalThis !== 'undefined' ? globalThis : this);
