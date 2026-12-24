// 어젯밤의 나 — 흐름과 연출. 규칙은 sim.js, 여기서는 규칙이 뱉는 사건(event)을 보여 주기만 한다.
import * as THREE from 'three';
import { U, Post, Ribbons, PAL } from './gfx.js';
import { World } from './world.js';
import { Dancers, SASH } from './dancer.js';
import { Mask } from './mask.js';
import { Fx } from './fx.js';
import { Audio } from './audio.js';
import { Input } from './input.js';
import { UI, $, nth, count } from './ui.js';
import { Bot } from './bot.js';
import { Stage, ST, HARD, attackParts, inPart, wrap } from './sim.js';
import { LESSONS, lessonStage, ripe } from './lesson.js';
import { BOSSES, ATTACKS } from './charts.js';
import { INTRO, YARD, FACE, FIRE, SONGS, songFor, lastWords, LAST, WATCH, LEARN, many } from './story.js';

const STEP = 1 / 60, KEY = 'last-night-me.v1', RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
const lerp = (a, b, k) => a + (b - a) * k, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), ease = u => u * u * (3 - 2 * u);
const alerp = (a, b, k) => a + (((b - a + Math.PI) % 6.28318 + 6.28318) % 6.28318 - Math.PI) * k;

const WATCHERS = [[.2, 122], [.4, 148], [.4, 138], [.3, 20]];      // 구경하기 봇 [실력, 씨앗]: test/watchseed.mjs로 고른다

class Game {
  constructor() {
    const r = this.r = new THREE.WebGLRenderer({ canvas: $('#view'), antialias: false, powerPreference: 'high-performance' }); r.outputColorSpace = THREE.LinearSRGBColorSpace; r.autoClear = false; r.setClearColor('#0d0b14');
    this.scene = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(32, 1, .1, 220); this.post = new Post(r); this.rb = new Ribbons(110); this.scene.add(this.rb.group); this.world = new World(this.scene); this.dan = new Dancers(this.scene, this.rb); this.fx = new Fx(this.scene); this.world.bonfire(false); this.world.granny(null);
    this.audio = new Audio(); this.in = new Input(); this.ui = new UI(this.in); this.views = new Map(); this.V = new THREE.Vector3();
    this.set = { sound: true, shake: !RM, flash: !RM, slow: false, ring: true }; this.save = {}; try { const s = JSON.parse(localStorage.getItem(KEY) || '{}'); this.save = s.save || {}; Object.assign(this.set, s.set || {}); } catch { /* 저장소가 막혀 있으면 그냥 한 판만 */ }
    this.c = { px: 0, py: 3, pz: 12, lx: 0, ly: 2, lz: 0, fov: 32, roll: 0 }; this.punch = 0; this.shake = 0; this.stop = 0; this.slow = 1; this.slowT = 0; this.acc = 0; this.beatT = 0; this.list = []; this.mode = 'none'; this.inv = 0; this.fade = 1; this.fadeTo = 0; this.dim = 0;
    addEventListener('resize', () => this.resize()); this.resize(); $('#leave').onclick = () => this.title();
    document.addEventListener('visibilitychange', () => { if (document.hidden && this.mode === 'fight' && !this.watch) this.pause(true); });
    this.setBoss('empty'); this.last = performance.now(); this.slowF = 0; requestAnimationFrame(t => this.frame(t));
  }
  store() { try { localStorage.setItem(KEY, JSON.stringify({ save: this.save, set: this.set })); } catch { /* 무시 */ } }
  resize() { const w = innerWidth, h = innerHeight, d = Math.min(devicePixelRatio || 1, 2) * (this.q || 1); this.r.setPixelRatio(d); this.r.setSize(w, h, false); this.post.size(w * d, h * d); this.cam.aspect = w / h; this.asp = w / h; }

  // ── 대본(제너레이터): 숫자를 내면 그 초만큼, 함수를 내면 참이 될 때까지 기다린다 ──
  run(gen) { this.script = gen; this.wait = 0; this.until = null; }
  stepScript(dt) { let n = 0; while (this.script && n++ < 30) { if (this.wait > 0) { this.wait -= dt; if (this.wait > 0) return; } if (this.until) { if (!this.until()) return; this.until = null; } const s = this.script, r = s.next(); if (this.script !== s) continue; if (r.done) { this.script = null; return; } if (typeof r.value === 'number') this.wait = r.value; else if (typeof r.value === 'function') this.until = r.value; dt = 0; } }
  key() { return () => this.in.nav.ok || this.in.nav.tap || (this.watch && (this.autoT = (this.autoT || 0) + 1) > 110 && !(this.autoT = 0)); }
  timed(sec) { const t = U.uTime.value; return () => this.in.nav.ok || this.in.nav.tap || U.uTime.value - t > sec; }

  // ── 첫 화면 ──
  title() {
    document.body.classList.remove('watching'); this.run(null); this.watch = false; this.paused = false; this.ui.show('pause', false); this.ui.show('hud', false); this.ui.show('watch', false); this.ui.show('leave', false); this.ui.show('talk', false); this.ui.show('cards', false); this.ui.show('credits', false); this.endLesson(); this.ui.cine(false); this.ui.narr(''); this.ui.name(); this.clearFight(); this.world.bonfire(false); this.world.granny(null); this.world.dawn = 0; U.uMem.value = 0; this.mode = 'title'; this.fade = Math.max(this.fade, .6); this.fadeTo = 0; this.in.duo = false; this.stage = null; this.dim = 0; this.world.torchK = 1;
    this.setBoss(this.save.deep ? 'lion' : 'empty'); this.mask.setCracks(this.save.deep ? .4 : .32); this.views.clear();
    const s = this.save, items = []; if (s.yard > 0 && s.yard < 4) items.push({ t: '이어서 추기', s: `${BOSSES[s.yard].sub} · ${BOSSES[s.yard].name}`, f: () => this.start({ resume: true }) });
    items.push({ t: '혼자 추기', s: '어젯밤의 나와', f: () => this.start({}) }, { t: '둘이 추기', s: '한 키보드, 또는 게임패드', f: () => this.start({ duo: true }) }, { t: '구경하기', s: '손대지 않아도 흘러간다', f: () => this.startWatch() }, { t: '배우기', s: '받기, 치기, 구하기를 천천히', f: () => { this.audio.start(); this.in.duo = false; this.run(this.learn(true)); } }); if (s.deep) items.push({ t: '깊은 밤', s: '판정이 빡빡하고 한 대면 죽는다', f: () => this.start({ deep: true }) });
    this.ui.setMenu($('#title .menu'), items, i => { this.audio.start(); this.ui.show('title', false); items[i].f(); }); this.drawOpts($('#title .opts')); this.ui.show('title', true);
    const coarse = matchMedia('(pointer: coarse)').matches; $('#keys').innerHTML = coarse ? '키보드나 게임패드를 이으면 직접 출 수 있다.' : '<kbd>WASD</kbd> 걸음 + <kbd>K</kbd> 치기 <kbd>L</kbd> 받기, 또는<br><kbd>화살표</kbd> 걸음 + <kbd>F</kbd> 치기 <kbd>G</kbd> 받기. <kbd>Space</kbd> 비켜서기';
  }
  drawOpts(el) { const S = this.set, yn = v => v ? '켬' : '끔'; this.ui.opts(el, [{ t: '소리', v: () => yn(S.sound), f: () => { S.sound = !S.sound; this.audio.mute(!S.sound); } }, { t: '흔들림', v: () => yn(S.shake), f: () => { S.shake = !S.shake; } }, { t: '번쩍임', v: () => yn(S.flash), f: () => { S.flash = !S.flash; } }, { t: '누를 때 알림', v: () => yn(S.ring), f: () => { S.ring = !S.ring; } }, { t: '장단', v: () => S.slow ? '느긋하게' : '보통', f: () => { S.slow = !S.slow; } }], () => { this.store(); this.drawOpts(el); }); }
  pause(on) { if (on === this.paused || (on && !['fight', 'rewind'].includes(this.mode))) return; this.paused = on; this.ui.show('pause', on); if (on) { this.keepMenu = this.ui.menu; const it = [{ t: '계속 추기', f: () => {} }, this.tut ? { t: '배우기 건너뛰기', f: () => { this.tut && (this.tut.skip = true); } } : { t: '이 밤 접기', s: '여기까지의 내가 남는다', f: () => this.fold() }, { t: '첫 화면으로', f: () => this.title() }]; this.ui.setMenu($('#pause .menu'), it, i => { this.pause(false); it[i].f(); }); this.drawOpts($('#pause .opts')); } else { this.ui.menu = null; this.in.clear(); } }

  // ── 한 판 시작 ──
  start({ duo = false, resume = false, deep = false } = {}) {
    const s = this.save; if (!resume) { s.yard = 0; s.songs = []; s.dead = []; s.ans = []; s.duo = duo; s.deepRun = deep; s.nights = 0; } this.in.duo = !!s.duo; this.ui.seen = {}; this.audio.start(); this.audio.mute(!this.set.sound); this.store(); this.watch = false; this.run(resume ? this.yard(s.yard) : this.intro());
  }
  startWatch() { document.body.classList.add('watching'); this.audio.start(); this.watch = true; this.in.duo = false; this.ui.seen = {}; this.ui.show('leave', true); this.w = { yard: 0, songs: [], dead: [], ans: [], nights: 0 }; this.run(this.yard(0)); }
  get hard() { return !!this.S.deepRun && !this.tut; }
  get S() { return this.watch ? this.w : this.save; }
  mods() { const m = {}; for (const k of this.S.songs) for (const j in SONGS[k].mods) m[j] = (m[j] || 0) + SONGS[k].mods[j]; if (this.S.deepRun) { m.sheets = (m.sheets || 0) - 3; for (const j in HARD) m[j] = (m[j] || 0) + HARD[j]; } if (this.watch) m.extraLife = (m.extraLife || 0) - 1; return m; }
  clearFight() { this.fx.telegraph(0, null); this.fx.telegraph(1, null); this.fx.telegraph(2, null); this.fx.gapFan(this.fx.fan, null); this.fx.gapFan(this.fx.ghostFan, null); this.fx.beginMarks(); this.fx.endMarks(); this.ui.clearHint(); this.stop = 0; this.slow = 1; this.slowT = 0; this.inv = 0; this.acc = 0; this.audio.muffle(false); this.post.u.uRew.value = 0; }
  setBoss(id) { if (this.mask) this.mask.dispose(); this.mask = new Mask(this.scene, this.rb, id); this.bs = { x: 0, z: 0, yaw: 0, tick: 0, beat: null, gap: null }; }

  *intro() {
    this.introT = 0; this.mode = 'intro'; this.clearFight(); this.setBoss('empty'); this.mask.setVisible(false); this.fadeTo = 1; yield .7; this.introT = 0; this.world.torchK = .25; this.fade = 1; this.fadeTo = 0;
    for (const l of INTRO) { this.ui.narr(l); yield .8; yield this.timed(2.0); this.ui.narr(''); yield .55; } this.world.torchK = 1; if (!this.save.learned && !this.save.duo) yield* this.learn(false); yield* this.yard(0);
  }
  // ── 배우기: 하나씩 해 본다. 처음 한 번은 누를 순간에 시간이 멈춰 기다린다 ──
  *learn(back) {
    this.ui.show('title', false); this.clearFight(); this.world.bonfire(false); this.world.granny({ x: -8.4, z: -5.2, yaw: .7 }); this.world.torchK = 1; this.world.dawn = 0; this.dim = 0; this.setBoss('chatter'); this.ui.cine(false); this.ui.show('hud', false);
    for (const L of LESSONS) {
      const T = this.tut = { L, k: L.k, n: 0, goal: L.goal, skip: this.tut?.skip, again: false, spot: null }; if (T.skip) break; let fresh = true;
      while (T.n < T.goal && !T.skip) {
        this.fade = Math.max(this.fade, fresh ? .9 : .5); this.fadeTo = 0; T.again = false; this.clearFight(); this.stage = lessonStage(L); this.views.clear(); this.mode = 'fight'; this.acc = 0; this.in.clear(); this.mask.setCracks(0); this.coachUp(); if (fresh) this.audio.play('night'); fresh = false;
        yield () => T.n >= T.goal || T.skip || T.again; if (T.again && T.n < T.goal && !T.skip) { this.ui.stamp(LEARN.again, '', 'tip', 1.5); yield .5; this.audio.play('rewind', { d: .7 }); this.fadeTo = .9; yield .8; }
      }
      if (T.skip) break; this.audio.play('cheer'); this.world.cheer(.8); this.ui.stamp('됐다', '', 'tip', .95); yield 1.15; this.fadeTo = 1; yield .42;
    }
    const skipped = this.tut.skip; this.endLesson(); this.mode = 'still'; this.save.learned = true; this.store(); if (!skipped) { this.fadeTo = .55; for (const l of LEARN.done) { this.ui.talk('불지기 할미', l); this.audio.play('note', { n: 2 }); yield .25; yield this.key(); } this.ui.show('talk', false); }
    this.fadeTo = 1; yield .5; if (back) this.title();
  }
  endLesson() { this.tut = null; this.ui.coach(); this.ui.now(); }
  coachUp() { const T = this.tut, [t, l] = LEARN[T.k]; this.ui.coach(t, l, T.n, T.goal); }
  passed(b) { const T = this.tut; if (T.n >= T.goal) return; T.n++; this.coachUp(); this.audio.play('ok'); if (b) this.fx.ring(b.x, b.z, 2.2, '#ffffff', .5); }
  why(e) { return e.beat && !e.beat.atk.block ? LEARN.shadeHit : e.by != null ? LEARN.early.replace('{s}', (e.by / 60).toFixed(2)) : LEARN.none; }
  *yard(i) {
    const S = this.S, d = BOSSES[i]; S.yard = i; if (!this.watch) this.store(); this.clearFight(); this.world.bonfire(false); this.world.granny(null); this.world.dawn = 0; U.uMem.value = 0; this.dim = 0; this.views.clear(); this.stage = null;
    this.setBoss(d.id); this.bossIndex = i; this.mode = 'meet'; this.meetT = 0; this.fade = 1; this.fadeTo = 0; this.ui.cine(true); this.ui.show('hud', false); this.audio.play('night'); yield .5; this.ui.name(d.name, `${d.sub}. ${YARD[i].line}`); yield .4; yield this.timed(this.watch ? 2.2 : 2.9); this.ui.name(); this.ui.cine(false);
    this.stage = new Stage({ boss: i, duo: !!S.duo, mods: this.mods() }); this.bots = [new Bot(0, ...(this.watch ? WATCHERS[i] : [1, 1])), new Bot(1, 1, 2)]; this.beginNight(true);
  }
  beginNight(first) {
    const S = this.stage; this.mode = 'fight'; this.acc = 0; this.in.clear(); this.views.clear(); this.ui.show('hud', true); this.ui.scW = 0; this.ui.hud(S, this.S.songs.map(k => SONGS[k].name)); this.mask.setCracks(0); this.edgeSaid = false; this.ui.stamp(nth(S.night) + ' 밤', '', '', 1.35); this.audio.play('night');
    if (this.watch) this.say(S.night === 1 ? 'n1' : S.night === 2 ? 'n2' : 'n3'); else if (S.night === 1 && this.bossIndex === 0) this.ui.hint('move', { dur: 6 }); else if (S.night === 2 && this.bossIndex === 0) this.ui.hint('echo', { dur: 4 });
  }
  say(k) { const w = $('#watch'); if (!this.watch) return; w.textContent = WATCH[k] || ''; w.hidden = !WATCH[k]; }
  fold() { if (this.tut) { this.tut.skip = true; return; } const s = this.stage; if (this.mode === 'fight' && s && !s.over && s.tick > 90 && !s.finale) { for (const b of s.live) b.fold = true; this.handle(s.fold()); } }

  // ── 밤이 끝났다 ──
  *afterNight(cause) {
    const S = this.stage; this.ui.clearHint();
    if (cause === 'dead') { this.stop = .16; this.slow = .25; this.slowT = .7; const b = S.live.filter(q => q.cause).pop(); yield .3; const late = b?.cause.block && this.deadWhy === LEARN.none && this.in.edge[b.seat]?.recv; if (b) this.ui.stamp('죽었다', `${nth(b.cause.beat + 1)} 박, ${ATTACKS[b.cause.type].name}. ${late ? LEARN.lateHit : this.deadWhy}`, 'red', 1.7); this.audio.muffle(true); yield 1.15; }
    else if (cause === 'dawn') { this.ui.stamp('밤이 끝나지 않는다', '', '', 1.7); yield 1.2; } else yield .35;
    const lv = S.live; S.commitNight(); lv.forEach((b, i) => { const e = S.echoes[S.echoes.length - lv.length + i]; e.fold = b.fold; }); this.S.nights++; this.audio.muffle(false);
    if (this.watch) this.say('rew'); this.ui.scW = 0; this.ui.hud(S, this.S.songs.map(k => SONGS[k].name));
    this.rw = { from: S.tick, t: 0, d: clamp(.75 + S.tick / 2400, .8, 1.55) }; this.mode = 'rewind'; this.clearFight(); this.audio.play('rewind', { d: this.rw.d }); if (this.mask.cracked > 0) this.mask.setCracks(0); yield () => this.rw.t >= this.rw.d; this.post.u.uRew.value = 0;
    if (S.sheets <= 0) { yield* this.noPaper(); return; } S.startNight(); this.beginNight();
  }
  *noPaper() { // 종이가 떨어지면 이 마당은 처음부터
    this.mode = 'still'; this.fadeTo = .72; this.ui.show('hud', false); this.ui.narr('종이가 다 떨어졌다. 이 마당의 나는 모두 흩어진다.'); yield .8; yield this.timed(3.2); this.ui.narr(''); yield .5; this.fade = 1; yield* this.yard(this.bossIndex);
  }

  // ── 탈이 깨진다 ──
  *victory() {
    this.say();
    const S = this.stage, d = S.def; this.ui.clearHint(); this.stop = .34; this.slow = .16; this.slowT = 1.5; if (this.set.flash) this.inv = .16; this.shake = 1; this.audio.play('break'); this.world.cheer(1.6); this.mask.setCracks(1); this.ui.cine(true); this.ui.show('hud', false); this.mode = 'broken'; this.brokeT = 0;
    this.ui.stamp(S.finale ? '' : '탈이 깨졌다', '', 'gold', 2.1); for (let i = 0; i < 5; i++) { yield .22; const h = this.mask.headPos(this.V); this.fx.paper(h.x, h.y, h.z, 26, ['#efe4cb', '#ffc23d', '#e4432b', '#fff6df'], 8, 7); this.fx.burst(h.x, h.y, h.z, 3 + i * .8, '#ffc23d', .4); this.audio.play('crack'); } this.burnBoss = 1; this.audio.play('cheer'); yield 1.5; this.fadeTo = 1; yield .45;
    const T = S.tick; S.commitNight(true); this.S.nights++; const names = S.echoes; const saved = new Set(); for (const p of S.plan) if (p.saved) for (const e of S.echoes) if (e.cause?.beat === p.i) saved.add(e); for (const e of S.echoes) e.wasSaved = saved.has(e);
    for (const e of names) this.S.dead.push({ y: this.bossIndex, n: e.night, seat: e.seat, c: e.cause && { beat: e.cause.beat, type: e.cause.type }, s: e.wasSaved, w: e === names[names.length - 1] && !e.cause });
    if (this.S.dead.length > 60) this.S.dead.splice(0, this.S.dead.length - 60);
    // 한 판 다시 보기: 모든 밤이 한꺼번에
    this.burnBoss = 0; this.mask.fx.burn = 0; this.mask.setCracks(0); this.clearFight(); S.startNight(true); S.dry = true; this.views.clear(); this.mode = 'replay'; this.rpT = 0; this.rpEnd = T; this.rpDone = false; this.fade = 1; this.fadeTo = 0; const n = S.echoes.length;
    this.ui.narr(n > 1 ? `${many(S.night)} 밤, ${many(n)} 명의 내가 한 판을 췄다` : '한 밤에 끝냈다', true); const t0 = U.uTime.value; let cut = false; const skip = () => cut = cut || this.in.nav.ok || this.in.nav.tap; yield () => skip() || U.uTime.value - t0 > 3.2; this.ui.narr(''); yield () => skip() || this.rpDone; this.ui.cine(false);
    if (!this.rpDone) { this.fadeTo = 1; yield .4; } else { this.ui.cine(true); this.mask.setCracks(1); this.stop = .3; this.slow = .2; this.slowT = 1; this.audio.play('break'); this.world.cheer(1.4); const h = this.mask.headPos(this.V); this.fx.paper(h.x, h.y, h.z, 60, ['#efe4cb', '#ffc23d', '#e4432b'], 8, 7); this.burnBoss = 1; yield 1.7; this.ui.narr(FACE[this.bossIndex] || '', true); if (FACE[this.bossIndex]) { yield .8; yield this.timed(3.4); } this.ui.narr(''); this.fadeTo = 1; yield .6; this.ui.cine(false); }
    yield* this.fire();
  }

  // ── 불가: 죽은 나들이 둘러앉는다 ──
  *fire() {
    const S = this.stage, i = this.bossIndex, F = FIRE[i]; this.clearFight(); this.burnBoss = 0; this.mask.setVisible(false); this.views.clear(); this.mode = 'fire'; this.world.bonfire(true); this.world.granny({ x: -2.9, z: -1.5, yaw: 1.0 }); this.fireT = 0; this.world.torchK = .55; U.uMem.value = 0;
    const es = this.sit = S.echoes.slice(-11).map((e, k) => ({ e, k, burn: 0, y: 0 })); this.speaker = null; this.fade = 1; this.fadeTo = 0; this.audio.muffle(true, .2); yield 1.1; const n = S.echoes.length, fill = s => s.replace('{n}이로', count(n).endsWith('하나') ? count(n) + '로' : '{n}이로').replace('{n}', count(n));
    if (!this.watch) for (const l of F.talk) { this.ui.talk('불지기 할미', fill(l)); this.audio.play('note', { n: 1 + (l.length % 5), v: .7 }); yield .25; yield this.key(); }
    if (!this.watch) { let pick = -1; $('#next').textContent = ''; this.ui.setMenu($('#talk .menu'), F.ask.map(a => ({ t: a[0] })), k => { pick = k; }); yield () => pick >= 0; this.S.ans[i] = pick; this.ui.talk('불지기 할미', F.ask[pick][1]); this.audio.play('note', { n: 3 }); yield .3; yield this.key(); }
    // 나들의 마지막 말
    const show = es.filter(s => s.e.cause || s.e.fold || es.length < 4).slice(0, 3); for (const s of show) { this.speaker = s; this.ui.talk(`${nth(s.e.night)} 밤의 나`, lastWords(s.e, i)); this.audio.play('note', { n: 4 + s.k, v: .8 }); yield .3; yield this.key(); } this.speaker = null; this.ui.show('talk', false);
    // 노래 하나를 이어받는다
    const taken = new Set(this.S.songs), offer = []; for (const s of [...es].reverse()) { if (offer.length >= 3) break; const k = songFor(s.e, taken); if (k) { taken.add(k); offer.push({ s, k }); } } while (offer.length < 3) { const s = es[0], k = songFor(s.e, taken); if (!k) break; taken.add(k); offer.push({ s, k }); }
    let pick = this.watch ? 0 : -1; $('#cards h2').textContent = '누구의 가락을 이어받을까'; this.ui.setMenu($('#cards .row'), offer.map(o => { const g = SONGS[o.k]; return { html: `<b>${g.name}</b><span>${g.desc}</span><em>${nth(o.s.e.night)} 밤의 내가 남긴다</em>` }; }), k => { pick = k; }, { row: true }); this.ui.show('cards', true); this.pickRef = () => offer[this.ui.menu?.i ?? 0]?.s; if (this.watch) { yield 2.6; this.ui.menu = null; } else yield () => pick >= 0; this.pickRef = null; this.ui.show('cards', false); const got = offer[pick]; this.S.songs.push(got.k);
    // 하나씩 태운다. 고른 내가 마지막
    const order = [...es.filter(s => s !== got.s), got.s]; for (let k = 0; k < order.length; k++) { const s = order[k]; s.on = true; s.gold = s === got.s; this.audio.play('burn', { n: k }); yield s === got.s ? .3 : clamp(1.6 / order.length, .12, .4); } yield 1.5; this.audio.muffle(false); this.fadeTo = 1; yield .7; this.world.torchK = 1; this.world.bonfire(false); this.world.granny(null); this.S.yard = i + 1; if (!this.watch) this.store(); yield* this.yard(i + 1);
  }

  // ── 큰마당 끝: 혼자 남아 마지막으로 받는다 ──
  *finale() {
    this.say();
    const S = this.stage; this.ui.clearHint(); this.stop = .3; this.slow = .2; this.slowT = 1.2; if (this.set.flash) this.inv = .14; this.shake = .8; this.audio.play('perfect'); this.mask.setCracks(.9); this.ui.show('hud', false); this.ui.cine(true); this.mode = 'broken'; this.brokeT = 0; yield 1.3;
    const T = S.tick; S.commitNight(true); this.S.nights++; const last = S.echoes.length - 1; S.echoes.forEach((e, k) => { e.wasSaved = S.plan.some(p => p.saved && e.cause?.beat === p.i); this.S.dead.push({ y: 3, n: e.night, seat: e.seat, c: e.cause && { beat: e.cause.beat, type: e.cause.type }, s: e.wasSaved, w: k === last && !e.cause }); });
    this.lastEchoes = S.poseAt(T).bodies.slice(0, last + 1).map((b, k) => ({ ...b, night: S.echoes[k].night, burn: 0 })); this.mode = 'alone'; this.audio.muffle(true, .3); for (const l of LAST.alone.slice(0, 2)) { this.ui.narr(l, true); for (const b of this.lastEchoes) if (!b.on) { b.on = true; this.audio.play('burn', { n: b.night }); yield .22; } yield .5; yield this.timed(2.2); this.ui.narr(''); yield .45; }
    const f = this.stage = new Stage({ boss: 3, finale: true, duo: !!this.S.duo }); for (;;) {
      f.sheets = 9; this.bots = [new Bot(0, 1, 7), new Bot(1, 1, 8)]; this.views.clear(); this.mode = 'fight'; this.acc = 0; this.in.clear(); this.ui.show('hud', false); this.mask.setCracks(.9); this.finalOver = null; this.audio.muffle(true, .3); const line = f.night === 1 ? LAST.alone.slice(2).join(' ') : LAST.retry; this.ui.narr(line, true); yield 2.6; this.ui.narr(''); yield () => this.finalOver; if (this.finalOver === 'won') break;
      this.fadeTo = 1; yield .9; f.echoes = []; f.track = { x: [], z: [], yaw: [] }; f.aims = []; f.plan = []; f.startNight(); this.clearFight(); this.fade = 1; this.fadeTo = 0;
    }
    // 저편에서 짝이 쳤다
    this.stop = .5; this.slow = .12; this.slowT = 2.2; if (this.set.flash) this.inv = .22; this.audio.muffle(false); this.audio.play('perfect'); this.audio.play('break'); this.world.cheer(1.6); this.mask.showPartner(); this.mode = 'broken'; this.brokeT = 0; yield 2.4; const h = this.mask.headPos(this.V); this.fx.paper(h.x, h.y, h.z, 80, ['#efe4cb', '#fff6df', '#ffc23d'], 7, 7); this.burnBoss = 1; yield 1.6; this.fadeTo = 1; yield .7; yield* this.ending();
  }
  *ending() {
    this.clearFight(); this.burnBoss = 0; this.mask.setVisible(false); this.views.clear(); this.mode = 'pair'; this.pairT = 0; this.ui.cine(true); this.fade = 1; this.fadeTo = 0; this.world.bonfire(true); this.world.torchK = .6; yield 1.2;
    for (const l of LAST.face) { this.ui.talk('짝', l); this.audio.play('note', { n: l.length % 6 }); yield .3; yield this.key(); }
    let pick = -1; this.ui.talk('', LAST.ask, false); this.ui.setMenu($('#talk .menu'), [{ t: LAST.burn }, { t: LAST.keep }], k => { pick = k; }); if (this.watch) { yield 2.8; pick = 0; this.ui.menu = null; } else yield () => pick >= 0; this.ui.show('talk', false); const keep = this.watch ? {} : this.save; keep.deep = true; keep.yard = 0;
    if (pick === 1) { // 태우지 않는다
      for (const l of LAST.night) { this.ui.narr(l); yield .8; yield this.timed(2.4); this.ui.narr(''); yield .6; } keep.end = 'keep'; this.store(); this.fadeTo = 1; yield 1; this.world.bonfire(false); this.title(); return;
    }
    // 태운다: 모든 마당의 나들이 다 모여 추고, 하나씩 탄다
    keep.end = 'burn'; const D = this.S.dead; this.all = D.slice(-28).map((d, k, a) => ({ d, k, n: a.length, burn: 0 })); this.mode = 'dawn'; this.dawnT = 0; this.audio.muffle(false); this.ui.narr(LAST.dawn[0], true); yield 2.6; this.ui.narr(''); yield .4; this.credits(D); this.ui.narr(LAST.dawn[1], true); yield 2.8; this.ui.narr('');
    const per = clamp(26 / this.all.length, .55, 3.2); for (const a of this.all) { yield per; a.on = true; this.world.dawn = Math.min(1, (a.k + 1) / a.n); this.audio.play('burn', { n: a.k % 8 }); } yield 2; this.partnerBurn = true; this.audio.play('burn', { n: 9 }); yield 2; this.audio.play('rooster'); this.ui.narr(LAST.dawn[2], true); yield 2.6; this.ui.narr(''); yield .8; this.ui.show('credits', false); this.ui.narr(LAST.morning, true); yield 5; this.ui.narr(''); this.fadeTo = 1; yield 1.4; this.partnerBurn = false; this.world.bonfire(false); this.store(); this.title();
  }
  credits(D) {
    const r = $('#roll'); r.textContent = ''; const add = (t, x, c) => { const e = document.createElement(t); e.textContent = x; if (c) e.className = c; r.append(e); }; add('h3', '함께 춘 이'); let y = -1; for (const d of D) { if (d.y !== y) { y = d.y; add('h3', `${BOSSES[y].sub} · ${BOSSES[y].name}`); } add('div', `${nth(d.n)} 밤의 나${this.S.duo ? (d.seat ? ' (2P)' : ' (1P)') : ''}${d.c ? `, ${nth(d.c.beat + 1)} 박 ${ATTACKS[d.c.type].name}에` : d.w ? ', 탈을 깼다' : ', 끝까지'}${d.s ? '. 구해졌다' : ''}`, d.s || d.w ? 'gold' : ''); } add('h3', `모두 ${D.length}명, 전부 나`); add('div', '그리고 짝');
    this.ui.show('credits', true); const H = r.scrollHeight + innerHeight * 1.1, dur = clamp(26 + 6, 24, 60); r.animate([{ transform: 'translateY(0)' }, { transform: `translateY(${-H}px)` }], { duration: dur * 1000, easing: 'linear', fill: 'forwards' });
  }

  // ── 사건 → 연출 ──
  screen(x, y, z) { this.V.set(x, y, z).project(this.cam); return [(this.V.x * .5 + .5) * innerWidth, (-this.V.y * .5 + .5) * innerHeight]; }
  float(t, b, cls, dy = 2.6) { const p = this.screen(b.x, dy, b.z); this.ui.float(t, clamp(p[0], 60, innerWidth - 60), clamp(p[1], 60, innerHeight - 90), cls); }
  view(b) { return this.vw(this.bkey(b)); } vw(k) { let v = this.views.get(k); if (!v) this.views.set(k, v = { phase: 0, mv: 0, glow: 0, flash: 0, burn: 0 }); return v; } bkey(b) { return b.partner ? 'partner' : `${b.night}-${b.seat}`; }
  handle(evs, quiet = false) {
    const S = this.stage, A = this.audio, fx = this.fx; for (const e of evs) {
      const b = e.body, live = b?.live; switch (e.type) {
        case 'windup': A.play('wind', { shade: !e.beat.atk.block, v: quiet ? .4 : 1 }); if (!quiet && !this.watch) { if (!e.beat.atk.block) this.ui.hint('shade', { times: 3 }); if (e.beat.type === 'double') this.ui.hint('double', { times: 2, dur: 5 }); if (e.beat.type === 'triple') this.ui.hint('triple', { times: 2, dur: 5 }); } break;
        case 'recvStart': A.play('stance'); break;
        case 'dash': A.play('dash'); fx.paper(b.x, .3, b.z, 4, ['#8a7470', '#b9a79a'], 2, 2, null, .6); break;
        case 'strikeStart': A.play('whoosh'); fx.slash(b.x, .95, b.z, b.yaw, live ? '#fff6df' : '#e8dcc4'); break;
        case 'received': { const v = this.view(b), h = this.stage.boss; v.flash = .55; fx.ring(b.x, b.z, e.exact ? 2.7 : 1.9, '#fff3d6', .42); fx.paper(b.x, 1.2, b.z, e.exact ? 12 : 6, ['#fff6df', '#efe4cb', '#e4432b'], 5, 4, { x: (h.x - b.x) * -.12, z: (h.z - b.z) * -.12 }); A.play('recv', { exact: e.exact, v: live ? 1 : .8 }); if (live) { this.stop = Math.max(this.stop, e.exact ? .085 : .05); this.shake = Math.max(this.shake, e.exact ? .34 : .2); this.punch = Math.max(this.punch, .25); const f = this.recvSaid = (this.recvSaid || 0) + 1; if (f < 5 || (e.exact && f < 14)) this.float(e.exact ? '정확히 받았다' : '받았다', b, 'sm'); if (this.tut?.k === 'recv') this.passed(b); } break; }
        case 'land': { const rc = S.bodies.some(q => q.st === ST.recv && q.ra >= 0); A.play('impact', { v: quiet ? .5 : rc ? .55 : .9 }); this.shake = Math.max(this.shake, quiet ? .08 : rc ? .18 : .28); for (const p of e.parts.slice(0, 3)) { const x = p.k === 'line' ? p.x2 : p.x, z = p.k === 'line' ? p.z2 : p.z; if (e.beat.atk.block) fx.paper(x, .3, z, 9, ['#6b5550', '#8d7468', '#4b3a40'], 6, 5, null, .9); else fx.paper(x, .3, z, 6, ['#7a4dff', '#4a2f9a', '#1b1626'], 5, 5, null, .8); fx.ring(x, z, p.r ? p.r * 1.15 : 2.4, e.beat.atk.block ? '#b89a86' : '#a98bff', .45); } break; }
        case 'gap': if (e.gap.by.live && !this.watch && !S.finale) { if (this.bossIndex === 0 && S.night === 1) this.ui.hint('opened', { times: 2, dur: 4 }); } break;
        case 'saved': { const by = e.by; this.view(b).glow = 1.2; fx.burst(b.x, 1.3, b.z, 2.6, '#fff0c0', .4); if (by.live) { this.stop = Math.max(this.stop, .15); this.float('구했다', by, 'gold'); A.play('saved'); this.world.cheer(.7); if (this.watch) this.say('saved'); } break; }
        case 'leap': fx.slash(b.x, 1.6, b.z, b.yaw, '#ffd56a', 2.3); break;
        case 'partner': this.slow = .3; this.slowT = .4; A.play('saved'); break;
        case 'hap': this.hap(e, quiet); if (this.tut && (this.tut.k === 'rescue' ? e.saved : this.tut.k === 'strike' && b.live)) this.passed(b); break;
        case 'clink': A.play('clink'); fx.paper(b.x, 1.3, b.z, 3, ['#b9ad99'], 3, 3, null, .5); if (e.why === 'early') this.float('아무도 받지 않았다', b, 'sm'); else if (e.why === 'side') this.float('반대편이다', b, 'sm'); else if (e.why === 'closed' && !(this.clinkN = ((this.clinkN || 0) + 1) % 4)) this.float('틈이 없다', b, 'sm'); break;
        case 'tear': A.play('tear'); this.stop = .12; this.shake = .6; this.float(this.why(e), b, 'red'); if (!this.tut) this.later(.26, () => this.mode === 'fight' && this.float('겉종이가 찢어졌다', b, 'sm', 1.1)); fx.paper(b.x, 1, b.z, 22, ['#f1ead9', '#fff'], 5, 5); break;
        case 'settled': if (this.tut?.k === 'shade' && !e.hurt) this.passed(S.live[0]); break;
        case 'dead': this.deadWhy = this.why(e); A.play('dead'); this.shake = 1; fx.paper(b.x, .9, b.z, 34, ['#f1ead9', '#fff', '#e4432b'], 6, 6); fx.burst(b.x, 1, b.z, 2.4, '#e4432b', .35); if (S.duo && S.live.some(q => q.st !== ST.dead)) this.float('쓰러졌다', b, 'red'); break;
        case 'echoDead': if (this.tut) { const t = this.tut; this.later(.7, () => { t.again = true; }); } A.play('tear'); fx.paper(b.x, .9, b.z, 14, ['#f1ead9', '#fff'], 4, 4); break;
        case 'break': if (S.finale) this.finalOver = 'won'; else this.run(S.def.final ? this.finale() : this.victory()); break;
        case 'nightEnd': if (this.tut) this.tut.again = true; else if (S.finale) { this.finalOver = 'lost'; if (e.cause === 'dead') { this.stop = .16; this.slow = .25; this.slowT = .7; } } else this.run(this.afterNight(e.cause)); break;
      }
    }
  }
  hap(e, quiet) {
    const b = e.body, S = this.stage, B = S.boss, fx = this.fx, A = this.audio, mine = !quiet && (b.live || e.by?.live), big = e.perfect; const y = e.dir, hx = B.x + Math.sin(y) * 1.2, hz = B.z + Math.cos(y) * 1.2;
    this.mask.setCracks(this.tut ? 0 : Math.min(.86, S.cracks / S.need * .86)); this.mask.hit(y, big ? 1.5 : 1); this.view(b).glow = big ? 1.1 : .7; if (e.by && e.by !== b) { this.view(e.by).glow = big ? 1.1 : .6; fx.link(b, e.by, big ? '#ffd56a' : '#f3e6c8', big ? .6 : .4); }
    const rp = this.mode === 'replay' ? .55 : 1; fx.burst(hx, 1.9, hz, (big ? (mine ? 4.6 : 3) : 2.4) * rp, '#ffb72e', big ? .42 : .3); fx.ring(B.x, B.z, (big ? 6 : 3.6) * rp, '#ffc23d', .5); fx.paper(hx, 1.9, hz, mine ? (big ? 34 : 18) : 10, ['#ffc23d', '#ffe39a', '#fff6df', '#e4432b'], big ? 8 : 5, big ? 7 : 5); A.play('crack', { v: mine ? 1 : .5 });
    if (mine) { A.play(big ? 'perfect' : 'hap'); this.world.cheer(big ? 1.1 : .55); if (big) A.play('cheer'); this.stop = Math.max(this.stop, big ? .17 : .09); this.shake = Math.max(this.shake, big ? .7 : .4); this.punch = big ? 1 : .55; if (big) { if (this.set.flash) this.inv = .11; this.slow = .38; this.slowT = .32; } if (!S.finale) { this.float(big ? '완벽한 합' : '합', { x: hx, z: hz }, big ? 'gold' : '', 4.4); if (!big && e.late < S.m.perfect + 24) setTimeout(() => this.mode === 'fight' && this.float(`${((e.late - S.m.perfect) / 60).toFixed(2)}초 늦음`, { x: hx, z: hz }, 'sm', 3.4), 160); } if (e.saved && !this.watch) this.ui.hint('saved', { times: 2 }); }
    else { A.play('hap', { v: .5 }); this.world.cheer(.35); }
  }

  // ── 한 프레임 ──
  frame(now) {
    requestAnimationFrame(t => this.frame(t)); if (this.mode === 'none') { this.last = now; return; } let dt = Math.min(.05, (now - this.last) / 1000); this.last = now; if (dt <= 0) return; this.adapt(dt); this.tickFrame(dt);
  }
  adapt(dt) { if (document.hidden || this.noAdapt) return; this.slowF = lerp(this.slowF, dt, .04); this.ad = (this.ad || 0) + 1; if (this.ad > 150 && this.slowF > .024 && (this.q || 1) > .55) { this.q = (this.q || 1) * .82; this.ad = 0; this.resize(); } }
  later(s, f) { (this.due ??= []).push({ t: U.uTime.value + s, f }); }      // 게임 시계로 재는 예약 (멈추면 같이 멈춘다)
  tickFrame(dt) {
    this.in.pads(); const N = this.in.nav; if (N.mute) { this.set.sound = !this.set.sound; this.audio.mute(!this.set.sound); this.store(); }
    if (this.watch && N.esc) { this.title(); this.in.endFrame(); return; } if (this.watch && this.in.any && !N.tap && !N.esc && this.mode !== 'fire') { this.title(); this.in.endFrame(); return; }
    if (this.in.blur && this.mode === 'fight' && !this.watch) this.pause(true); if (N.esc && !this.watch) this.pause(!this.paused); this.ui.nav(N, this.audio);
    if (!this.paused) { if (N.fold && !this.watch) this.fold(); U.uTime.value += dt; if (this.due?.length) { const d = this.due.filter(q => q.t <= U.uTime.value); if (d.length) { this.due = this.due.filter(q => q.t > U.uTime.value); d.forEach(q => q.f()); } } this.stepScript(dt); this.sim(dt); this.ui.update(dt); }
    this.draw(this.paused ? 0 : dt); this.in.endFrame();
  }
  sim(dt) {
    if (this.slowT > 0) { this.slowT -= dt; if (this.slowT <= 0) this.slow = 1; } let sd = dt * this.slow; if (this.stop > 0) { this.stop -= dt; sd = 0; } this.vdt = this.stop > 0 ? dt * .04 : dt * this.slow; const S = this.stage;
    if (this.mode === 'fight' || this.mode === 'broken') {
      if (this.set.slow && !this.watch) sd *= .84; if (this.S.deepRun) sd *= 1.07; const ff = this.mode === 'fight' && this.in.fast && S.tick < S.known - 50; if (ff) sd *= 3; this.ff = ff;
      const hold = this.tutStep(S); if (hold) { sd = 0; this.vdt = dt * .06; } else if (this.mode === 'fight' && !this.hard && !this.watch && (this.tut || this.bossIndex === 0) && this.brink(S)) { sd *= .45; this.vdt *= .45; }      // 닿은 뒤 아직 늦지 않은 찰나
      this.acc += sd; let n = 0; while (this.acc >= STEP && n++ < 8) {
        this.acc -= STEP; for (const b of S.bodies) { b.px = b.x; b.pz = b.z; } S.boss.px = S.boss.x; S.boss.pz = S.boss.z;
        const inp = this.watch ? this.bots.map(b => b.think(S)) : [this.in.get(0), this.in.get(1)]; const was = S.tick; const ev = S.step(inp); if (this.mode === 'fight' && !S.over) this.audio.seq(S.def.id, was, S.def.beat, S.finale ? -1 : this.tut ? 0 : S.echoes.length, was >= S.known); this.beatT = S.tick / S.def.beat; this.cue(S); this.handle(ev); if (this.mode !== 'fight' && this.mode !== 'broken') break;
        if (this.mode === 'fight' && S.tick === S.known && S.night > 1 && !this.tut && !this.edgeSaid && !S.over) { this.edgeSaid = true; this.audio.play('night'); if (!this.watch) this.ui.hint('edge', { times: 2, dur: 3.4 }); }
      }
      if (this.mode === 'fight' && !this.watch && S.night > 1 && !S.finale && !this.tut) this.coach(S);
    } else if (this.mode === 'rewind') { this.rw.t += dt; this.beatT -= dt * 6; }
    else if (this.mode === 'replay') { const left = this.rpEnd - S.tick, sp = left < 100 ? .55 : left < 200 ? 1.2 : 2.3; this.acc += (this.stop > 0 ? 0 : dt) * sp; let n = 0; while (this.acc >= STEP && n++ < 8) { this.acc -= STEP; if (S.tick >= this.rpEnd || S.over) { this.rpDone = true; this.acc = 0; break; } for (const b of S.bodies) { b.px = b.x; b.pz = b.z; } S.boss.px = S.boss.x; S.boss.pz = S.boss.z; const was = S.tick; this.handle(S.step(), left > 100); this.audio.seq(S.def.id, was, S.def.beat, 5, true); this.beatT = S.tick / S.def.beat; } }
    else this.beatT += dt * 1.45;
  }
  // 배우기의 한 틱: 고리 밟기, 그리고 처음 한 번 멈춰서 기다리기
  tutStep(S) {
    const T = this.tut; if (!T || this.mode !== 'fight') return null; const b = S.live[0];
    if (T.k === 'walk') { T.spot = T.L.spots[T.n] || null; if (T.spot && Math.hypot(b.x - T.spot[0], b.z - T.spot[1]) < 1.1) { this.passed(b); T.spot = T.L.spots[T.n] || null; } return null; }
    let h = T.n < 1 && ripe(S, T.k); if (h && this.in.edge[0][h]) { this.in.edge[0] = { [h]: true }; h = null; } this.holding = h || null; if (h) { const p = this.screen(b.x, 3.1, b.z); this.ui.now(h, p[0], p[1]); } else this.ui.now(); return h;
  }
  brink(S) { const bt = S.beats.find(b => !b.done); return !!bt?.open && bt.atk.block && S.live.some(b => b.st === ST.free && !bt.open.safe.has(b) && bt.open.parts.some((p, k) => !bt.open.got[k] && inPart(p, b.x, b.z, 0))); }
  // 이 박을 지금의 내가 받아야 하는가 / 쳐야 하는가
  duty(S, b) {
    const T = S.tick, bt = S.beats.find(x => !x.done), g = S.gap, near = Math.hypot(b.x - S.boss.x, b.z - S.boss.z) < S.def.radius + S.m.reach + S.m.lunge - .4, side = (dir, all) => near && (all || Math.abs(wrap(Math.atan2(b.x - S.boss.x, b.z - S.boss.z) - dir)) < S.m.gapArc - .1);
    if (g && !g.used && g.by !== b && side(g.dir, g.all)) return { act: 'strike', p: 1 }; if (!bt || !bt.atk.block) return null;
    const w0 = bt.t + (bt.atk.subs ? bt.atk.subs[bt.sub] : 0), left = w0 - T; if (left > 58) return null; const p = S.plan[bt.i], k = clamp(1 - left / 58, 0, 1);
    const aim = bt.aim || S.makeAim(bt, S.target() || b), parts = attackParts(bt, aim), mine = parts.findIndex((q, i) => inPart(q, b.x, b.z, .3) && !(bt.open && bt.open.got[i]));
    if (mine >= 0 && !(p?.known && p.recvs.some(r => r.sub === bt.sub && inPart(parts[mine], r.x, r.z, .9)))) return { act: 'recv', p: k };
    if (p?.known && p.gap && !p.hap && side(p.gap.dir, p.gap.all)) return { act: 'strike', p: k }; return null;
  }
  cue(S) { if (!this.set.ring || this.hard || this.mode !== 'fight') return; const bt = S.beats.find(x => !x.done); if (bt && bt.atk.block) { if (S.tick === bt.t - 40) this.audio.play('cue', { n: 0 }); else if (S.tick === bt.t - 20) this.audio.play('cue', { n: 1 }); } }
  // 처음 몇 번만, 필요한 순간에만 말해 준다
  coach(S) { const n = S.plan.find(p => p.known && p.t > S.tick && p.t - S.tick < 130); if (!n || this.ui.hintT > .1) return; const blk = ATTACKS[n.type].block; if (blk && n.recvs.length && !n.hap && n.type !== 'double' && n.type !== 'triple') this.ui.hint('strike', { times: 3, dur: 3 }); else if (blk && n.deaths.length) this.ui.hint('rescue', { times: 3, dur: 3.4 }); else if (S.night > 2 && !this.ui.seen.fast) this.ui.hint('fast', { times: 1, dur: 5 }); }

  // ── 그리기 ──
  body(b, o = {}, dt = 0, al = 1) {
    const v = this.vw(o.key || this.bkey(b)), x = b.px !== undefined && !o.raw ? lerp(b.px, b.x, al) : b.x, z = b.pz !== undefined && !o.raw ? lerp(b.pz, b.z, al) : b.z; if (v.x === undefined) { v.x = x; v.z = z; v.yaw = b.yaw; }
    if (dt > 0) { const sp = Math.hypot(x - v.x, z - v.z) / dt; v.mv = lerp(v.mv, clamp(sp / 6.4, 0, 1.2), 1 - Math.exp(-dt * 16)); v.phase += Math.min(sp, 9) * dt * 1.75; v.glow *= Math.exp(-dt * 3.4); v.flash *= Math.exp(-dt * 13); v.yaw = alerp(v.yaw, b.yaw, 1 - Math.exp(-dt * 26)); } v.x = x; v.z = z;
    if (b.st === ST.gone) { v.burn = Math.min(1, v.burn + dt * 1.6); } else if (b.st === ST.dead && !b.live && b.t > 90) v.burn = Math.min(1, v.burn + dt * .9); const burn = Math.max(v.burn, o.burn || 0); if (burn >= 1) return;
    const sash = o.sash || (b.partner ? '#e8dfe8' : b.live ? (b.seat ? '#2f7fd6' : '#e4432b') : SASH[(b.night * (this.stage?.duo ? 2 : 1) + b.seat) % SASH.length]); if (v.sash !== sash) { v.sash = sash; v.sashC = null; }
    this.dan.draw(Object.assign(v, { key: o.key || this.bkey(b), x, z, st: b.st, t: b.t + (b.live && !this.stage?.over ? al - 1 : 0), echo: b.live ? 0 : b.partner ? .55 : 1, burn, pose: o.pose, k: o.k, nod: o.nod, air: b.air || 0, spin: b.st === ST.saved && b.leap ? (this.stage.tick - b.leap) * .5 : 0, beat: this.beatT, y: o.y || 0, glow: Math.max(v.glow, o.glow || 0), scale: o.scale })); if (burn > .02 && burn < .95 && Math.random() < dt * 30) this.fx.ember(x, .4, z, 1);
  }
  draw(dt) {
    const S = this.stage, D = this.dan, fx = this.fx, m = this.mode, vd = dt > 0 ? this.vdt ?? dt : 0; D.begin(); fx.beginMarks(); let mem = 0;
    if ((m === 'fight' || m === 'broken' || m === 'replay') && S) {
      const al = this.stop > 0 ? 1 : clamp(this.acc / STEP, 0, 1), B = S.boss; this.bs = { x: lerp(B.px ?? B.x, B.x, al), z: lerp(B.pz ?? B.z, B.z, al), yaw: B.yaw, tick: S.tick + al - 1, beat: B.beat, gap: S.gap && !S.gap.used ? S.gap : null };
      for (const b of S.bodies) { this.body(b, {}, vd, al); if (b.live && b.st !== ST.dead) fx.markSeen(this.view(b).x, this.view(b).z, .78, b.seat ? '#6db4ff' : '#ffffff', 0); if (b.st === ST.recv && b.ra >= 0) fx.mark(b.x, b.z, 1.02, b.ra <= S.m.exactWin ? '#ffffff' : '#f0c9a8', 1); } if (m === 'fight') { this.telegraphs(S); this.forecast(S); if ((this.set.ring || this.tut) && !this.hard) for (const b of S.live) if (b.st !== ST.dead && b.st !== ST.recoil) { const q = this.duty(S, b); if (q) fx.markSeen(this.view(b).x, this.view(b).z, 2.35, q.act === 'strike' ? '#ffc23d' : q.p > .64 ? '#ffffff' : '#ffb59a', 4, q.p); } if (this.tut?.spot) { fx.mark(this.tut.spot[0], this.tut.spot[1], 1.25, '#ffffff', 1); } mem = S.night > 1 && S.tick < S.known ? 1 : 0; } else if (m === 'replay') { this.telegraphs(S); fx.gapFan(fx.ghostFan, null); } const g = S.gap; fx.gapFan(fx.fan, g && !g.used ? { x: this.bs.x, z: this.bs.z, dir: g.dir, all: g.all, r: S.def.radius + 4.6, k: clamp((g.dur - (S.tick - g.t0)) / 14, 0, 1) } : null); if (m === 'broken') { for (let i = 0; i < 3; i++) fx.telegraph(i, null); }
      if (this.burnBoss) this.mask.fx.burn = Math.min(1, this.mask.fx.burn + dt * .62);
    } else if (m === 'rewind') { const u = clamp(this.rw.t / this.rw.d, 0, 1), T = Math.round(this.rw.from * (1 - (u < .5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2))), P = S.poseAt(T); for (const b of P.bodies) this.body(b, { raw: 1 }, dt); this.bs = { ...P.boss, tick: T, gap: null }; this.post.u.uRew.value = Math.sin(u * Math.PI) * (this.set.flash ? 1 : .5); mem = 1; this.ui.scroll(S, T); }
    else if (m === 'title') { const n = 7, port = this.asp < 1; this.titleT = (this.titleT || 0) + dt; this.body({ x: port ? 0 : 3.0, z: 3.0, yaw: -.25, st: 0, t: 0, live: true, seat: 0, night: 99 }, { key: 'me', raw: 1 }, dt); for (let i = 0; i < n; i++) { const a = (i - (n - 1) / 2) * (port ? .34 : .36); this.body({ x: (port ? 0 : 3.9) + Math.sin(a) * 4.6, z: 1.6 - Math.cos(a) * 3.0, yaw: -.12, st: 0, t: 0, night: i + 1, seat: 0 }, { key: 'e' + i, raw: 1, pose: i % 2 ? 'arms' : undefined }, dt); } this.bs = { x: port ? 0 : 3.9, z: -5.6, yaw: -.18, tick: 0, beat: null }; }
    else if (m === 'intro') { this.introT += dt; this.bs = { x: 0, z: -4, yaw: 0, tick: 0 }; this.body({ x: 0, z: 1.5, yaw: Math.PI, st: 0, t: 0, live: true, seat: 0, night: 99 }, { key: 'me', raw: 1, pose: 'sit' }, dt); }
    else if (m === 'meet') { this.meetT += dt; this.bs = { x: 0, z: 0, yaw: 0, tick: 0, beat: null }; this.body({ x: 0, z: 6.4, yaw: Math.PI, st: 0, t: 0, live: true, seat: 0, night: 99 }, { key: 'me', raw: 1 }, dt); if (this.S.duo) this.body({ x: 1.5, z: 6.4, yaw: Math.PI, st: 0, t: 0, live: true, seat: 1, night: 99 }, { key: 'me2', raw: 1 }, dt); }
    else if (m === 'fire') { this.fireT += dt; const L = this.sit, ref = this.pickRef?.(); L.forEach((s, i) => { const a = lerp(-1.55, 1.85, L.length > 1 ? i / (L.length - 1) : .5), r = 3.5; if (s.on) s.burn = Math.min(1, s.burn + dt * .75); const hot = this.speaker === s || ref === s; s.g = lerp(s.g || 0, hot ? .55 : 0, 1 - Math.exp(-dt * 8)); this.body({ x: Math.sin(a) * r + .3, z: -Math.cos(a) * r * .82, yaw: -a, st: 0, t: 0, night: s.e.night, seat: s.e.seat }, { key: 's' + i, raw: 1, pose: 'sit', burn: s.burn, glow: Math.max(s.g, s.gold ? .9 : 0), nod: hot ? Math.sin(this.fireT * 5) * .10 : .12, y: s.on ? s.burn * .5 : 0 }, dt); }); this.body({ x: -.9, z: 3.5, yaw: Math.PI - .25, st: 0, t: 0, live: true, seat: 0, night: 99 }, { key: 'me', raw: 1, pose: 'sit' }, dt); if (this.S.duo) this.body({ x: .7, z: 3.6, yaw: Math.PI + .2, st: 0, t: 0, live: true, seat: 1, night: 99 }, { key: 'me2', raw: 1, pose: 'sit' }, dt); if (Math.random() < dt * 5) fx.ember(0, 1.2, 0, 1); }
    else if (m === 'alone') { for (const b of this.lastEchoes) { if (b.on) b.burn = Math.min(1, b.burn + dt * .8); this.body({ ...b, st: b.st === ST.dead ? ST.dead : 0, t: b.st === ST.dead ? 60 : 0 }, { raw: 1, burn: b.burn }, dt); } this.dim = lerp(this.dim, .25, dt); }
    else if (m === 'pair') { this.pairT += dt; this.dim = lerp(this.dim, 0, dt * 2); this.body({ x: -1.5, z: 1.7, yaw: 1.35, st: 0, t: 0, live: true, seat: 0, night: 99 }, { key: 'me', raw: 1 }, dt); this.body({ x: 1.5, z: 1.7, yaw: -1.35, st: 0, t: 0, partner: true }, { raw: 1, glow: .18 }, dt); if (Math.random() < dt * 4) fx.ember(0, 1.2, 0, 1); }
    else if (m === 'dawn') { this.dawnT += dt; const A = this.all; A.forEach((a, i) => { if (a.on) a.burn = Math.min(1, a.burn + dt * .55); const ring = i < 12 ? 0 : 1, n = ring ? A.length - 12 : Math.min(12, A.length), k = ring ? i - 12 : i, an = k / n * 6.283 + (ring ? -.12 : .16) * this.dawnT, r = ring ? 7.4 : 4.7; this.body({ x: Math.sin(an) * r, z: Math.cos(an) * r * .9, yaw: an + (ring ? -1.57 : 1.57), st: 0, t: 0, night: a.d.n + a.d.y * 3, seat: a.d.seat }, { key: 'd' + i, raw: 1, pose: a.on ? 'bow' : 'arms', k: Math.min(1, a.burn * 3), burn: Math.max(0, a.burn * 1.4 - .4) }, dt); }); if (this.partnerBurn) this.pb = Math.min(1, (this.pb || 0) + dt * .5); else this.pb = 0; this.body({ x: -1.5, z: 1.7, yaw: this.partnerBurn ? 1.35 : .3, st: 0, t: 0, live: true, seat: 0, night: 99 }, { key: 'me', raw: 1 }, dt); this.body({ x: 1.5, z: 1.7, yaw: this.partnerBurn ? -1.35 : -.3, st: 0, t: 0, partner: true }, { raw: 1, glow: .2, burn: Math.max(0, this.pb * 1.3 - .3), pose: this.partnerBurn ? 'bow' : undefined, k: Math.min(1, this.pb * 3) }, dt); this.audioDawn(dt); }
    D.end(); fx.endMarks(); this.mask.update(this.bs, Math.max(vd, 1e-4), this.beatT); U.uMem.value = lerp(U.uMem.value, mem, 1 - Math.exp(-dt * 5)); U.uDim.value = this.dim;
    this.rb.step(vd, 5); this.world.update(dt, this.beatT); fx.update(vd, this.cam); this.camera(dt); this.rb.write(this.cam);
    this.inv = Math.max(0, this.inv - dt); const P = this.post.u; P.uInv.value = this.inv > 0 ? 1 : 0; this.fade += clamp(this.fadeTo - this.fade, -dt * 2.2, dt * 2.6); P.uFade.value = this.fade; if (S && (m === 'fight')) { this.ui.scroll(S, S.tick); this.ui.pips(S); this.ui.life(S); }
    this.post.render(this.scene, this.cam);
  }
  audioDawn() { const t = Math.floor(this.dawnT * 60), n = this.all.filter(a => !a.on).length; for (let k = (this.dt0 ?? t); k < t; k++) this.audio.seq('chatter', k, 34, clamp(Math.ceil(n / Math.max(1, this.all.length) * 5), 0, 5) - (n ? 0 : 9), true); this.dt0 = t; if (this.dawnT < .1) this.dt0 = 0; }
  telegraphs(S) {
    const T = S.tick, act = S.beats.filter(b => T >= b.t - b.atk.windup - b.delay && T < b.t + (b.atk.subs ? 64 : 0) + 12).slice(-3); for (let i = 0; i < 3; i++) {
      const b = act[i]; if (!b) { this.fx.telegraph(i, null); continue; } let aim = b.aim; if (!aim) { const tg = S.target(); if (!tg) { this.fx.telegraph(i, null); continue; } aim = S.makeAim(b, tg); } const parts = attackParts(b, aim), wu = b.atk.windup + b.delay; let p = clamp((T - (b.t - wu)) / wu, 0, 1), out = 0; if (b.atk.subs && b.sub > 0 && !b.done) p = clamp(1 - (b.t + b.atk.subs[b.sub] - T) / 32, 0, 1); if (b.done) { out = clamp((T - (b.t + (b.atk.subs ? 64 : 0))) / 12, 0, 1); p = 1; } this.fx.telegraph(i, parts, p, b.atk.block, out, ['line'].includes(parts[0].k) ? 2 : 0);
    }
  }
  // 어젯밤을 기억한다: 곧 내가 받을 자리의 반대편(금빛)과 내가 죽을 자리(×)를 미리 보여 준다
  forecast(S) {
    const T = S.tick, far = this.tut?.k === 'rescue' ? 420 : 170; let g = null; for (const p of S.plan) {
      const bt = S.beats[p.i]; if (!p.known || bt.done || p.t - T > far || !bt.atk.block) continue; const k = clamp((far - (p.t - T)) / 40, 0, 1), prog = clamp(1 - (p.t - T) / 170, 0, 1); if (p.gap && p.hap < 2 + (p.gap.all || p.type === 'triple' ? 1 : 0) && !g) g = { x: p.bx, z: p.bz, dir: p.gap.dir, all: p.gap.all, r: S.def.radius + 4.2, k: k * .75 };
      if (p.gap) continue; if (p.type === 'double' && p.aim) { for (const q of attackParts(bt, p.aim)) if (!p.recvs.some(r => Math.hypot(r.x - q.x, r.z - q.z) < q.r + .4)) this.fx.mark(q.x, q.z, 1.15, '#ffd0a0', 2, prog, k); } else if (p.deaths.length) { const d = p.deaths[0]; this.fx.mark(d.x, d.z, 1.15, '#ffd0a0', 2, prog, k); }
    } this.fx.gapFan(this.fx.ghostFan, S.gap && !S.gap.used ? null : g);
  }
  camera(dt) {
    const c = this.c, S = this.stage, m = this.mode, t = U.uTime.value, A = this.asp, far = A < 1.5 ? Math.min(2.35, 1.5 / A) : 1; let px, py, pz, lx = 0, ly = .6, lz = 0, fov = 32, k = 4, roll = 0; this.punch *= Math.exp(-dt * 3.2); this.shake *= Math.exp(-dt * 6.5); const V = [0, .62, .785];
    if (m === 'fight' || m === 'rewind') { const L = S.live?.filter(b => b.st !== ST.dead) || [], n = L.length || 1, ax = L.reduce((a, b) => a + b.x, 0) / n, az = L.reduce((a, b) => a + b.z, 0) / n, B = this.bs; let cx = lerp(ax, B.x, .5) * .34, cz = lerp(az, B.z, .5) * .30 - .35, d = 30.5; const q = this.punch; cx = lerp(cx, B.x * .7 + ax * .3, q * .5); cz = lerp(cz, B.z * .7 + az * .3, q * .5); d *= 1 - q * .22; if (S.finale) { d = 21; cz += .6; } if (this.tut) { d = 24.5; cx *= .6; cz = this.tut.k === 'walk' ? .2 : cz + .9; } if (m === 'rewind') { const u = this.rw.t / this.rw.d; d = 30.5 + Math.sin(u * Math.PI) * 5; cx = 0; cz = -.35; roll = Math.sin(u * Math.PI) * -.09; } d *= far; lx = cx; lz = cz; px = cx; py = V[1] * d; pz = cz + V[2] * d; k = q > .2 ? 11 : 4.5; }
    else if (m === 'broken') { this.brokeT += dt; const B = this.bs, d = 13 * Math.sqrt(far), a = .35 + this.brokeT * .12; lx = B.x; lz = B.z; ly = 2.7; px = B.x + Math.sin(a) * d; py = 5.2; pz = B.z + Math.cos(a) * d; k = 5; roll = .04; }
    else if (m === 'replay') { this.rpT += dt; const B = this.bs, a = Math.sin(this.rpT * .22) * .95, d = (this.rpEnd - S.tick < 200 ? 15 : 20) * far; lx = B.x * .7; lz = B.z * .7; ly = 1.4; px = lx + Math.sin(a) * d * .86; py = d * .50; pz = lz + Math.cos(a) * d * .86; k = 2.6; }
    else if (m === 'title') { const w = Math.sin(t * .16) * .35, p = A < 1; px = (p ? 0 : -.2) + w; py = p ? 3.6 : 2.5; pz = p ? 15 : 11.6; lx = p ? 0 : -.35; ly = p ? 1.0 : 2.75; lz = -2; fov = p ? 40 : 36; k = 3; }
    else if (m === 'intro') { px = 0; py = 2.3 + this.introT * .10; pz = 13.5 - this.introT * .25; ly = 3.4; lz = -8; fov = 38; k = 9; }
    else if (m === 'meet') { const u = ease(clamp(this.meetT / 3.4, 0, 1)); px = 2.6 - u * 1.4; py = 2.6 + u * 1.4; pz = (10.2 + u * 1.2) * Math.sqrt(far); lx = -2.1 / far; ly = 3.0; fov = 34; k = 30; }
    else if (m === 'fire' || m === 'pair' || m === 'dawn') { const dw = m === 'dawn', a = Math.sin(t * .11) * .10; const d = (dw ? 18.5 : m === 'pair' ? 10.5 : 12.6) * (A < 1.3 ? Math.min(m === 'pair' ? 1.5 : 2.2, 1.3 / A) : 1); px = Math.sin(a) * d + (dw ? 2.6 : 0); py = dw ? 8.2 : m === 'pair' ? 3.0 : 5.2; pz = Math.cos(a) * d; lx = dw && A > 1.2 ? 4.2 : 0; ly = dw ? 1.2 : m === 'pair' ? .95 : A < 1 ? -.6 : .1; lz = dw ? -1 : 0; fov = 34; k = 2.4; }
    else if (m === 'alone') { const B = this.bs; lx = B.x * .7; lz = B.z * .7 + .6; ly = .8; px = lx; py = 13 * far; pz = lz + 17 * far; k = 1.6; }
    else { px = 0; py = 17.5 * far; pz = 23 * far; lz = -.9; k = 3; }
    const first = this.camMode !== m && ['title', 'meet', 'fire', 'intro', 'pair', 'replay'].includes(m); this.camMode = m; const f = first ? 1 : 1 - Math.exp(-dt * k); for (const [n, v] of [['px', px], ['py', py], ['pz', pz], ['lx', lx], ['ly', ly], ['lz', lz], ['fov', fov], ['roll', roll]]) c[n] = Number.isFinite(c[n]) ? lerp(c[n], v, f) : v;
    const s = this.set.shake ? this.shake * .22 : 0, C = this.cam; C.fov = c.fov; C.position.set(c.px + Math.sin(t * 61) * s, c.py + Math.sin(t * 53 + 1) * s, c.pz); C.up.set(Math.sin(c.roll), Math.cos(c.roll), 0); C.lookAt(c.lx + Math.sin(t * 57) * s * .6, c.ly + Math.cos(t * 67) * s * .6, c.lz); C.updateProjectionMatrix(); C.updateMatrixWorld(); U.uCenter.value.set(0, 0, 0);
  }
}

const game = window.__game = new Game(); game.ST = ST; game.Bot = Bot; game.BOSSES = BOSSES;
Promise.race([document.fonts?.ready ?? Promise.resolve(), new Promise(r => setTimeout(r, 2500))]).then(() => { game.title(); $('#load').classList.add('off'); });
