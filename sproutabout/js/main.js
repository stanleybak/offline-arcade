// Sproutabout: start-up, the frame loop, steering, sounds, rewards, and the test hook.
import { level, WORLDS, PRIZES, POTS, BLOOMS } from './levels.js';
import { Game, botSteer, botFire, CAREFUL, ORDINARY, STILL, fmt, sizeOf, stageOf, AIM_HALF, THROWS } from './game.js';
import { World, PEST_Z } from './world.js';
import { initUI, store, prizeInfo } from './ui.js';

const params = new URLSearchParams(location.search);
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;

/* ------------------------------------------------------------------ sound (never allowed to break the game) ----- */
let audioMod = null, unlocked = false, musicKey = null;
const A = {
  errors: 0, calls: 0,
  call(fn, ...a) { try { if (audioMod && typeof audioMod[fn] === 'function') { this.calls++; return audioMod[fn](...a); } } catch (e) { this.errors++; } },
  sfx(name, opts) { this.call('sfx', name, opts); },
  music(key) { musicKey = key; if (unlocked) this.call('music', key); },
  unlock() { if (unlocked) return; unlocked = true; this.call('unlock'); this.call('setMuted', !store.set.sound); this.call('music', musicKey); },
};
import('./audio.js').then(m => { audioMod = m && m.audio ? m.audio : null; if (audioMod) { A.call('setMuted', !store.set.sound); if (unlocked) { A.call('unlock'); A.call('music', musicKey); } } }).catch(() => { audioMod = null; });
const buzz = ms => { if (ms && unlocked && navigator.userActivation && navigator.userActivation.hasBeenActive && store.set.vibe && navigator.vibrate) try { navigator.vibrate(ms); } catch (e) { /* no motor */ } };

/* ------------------------------------------------------------------ state --------------------------------------- */
const canvas = document.getElementById('c');
const world = new World(canvas);
let ready = false, game = null, mode = 'title';      // title, map, shop, coll, run (the path and the duel), trellis, result, lost
let levelIndex = 0, paused = false, auto = false, autoSkill = CAREFUL, res = null, coinsRun = 0, starT = 0, starK = 0, coinT = 0, lostT = 0;
let steer = null, fire = false, tutorMove = 0, hopT = 0;
const ptr = { down: false, id: -1, x0: 0, tx0: 0, phase: '' }, keys = new Set(), sp = { x: 0, y: 0 };

const app = {
  sfx: (n, o) => A.sfx(n, o),
  setSound: on => A.call('setMuted', !on),
  levelIndex: () => levelIndex,
  play: i => startLevel(i),
  go: name => toScreen(name),
  pause: () => { if (mode === 'run' && !paused) { paused = true; ui.setOverlay('pause'); } },
  resume: () => { paused = false; ui.setOverlay(null); last = performance.now(); },
  thumb: (n, px, o) => world.thumb(n, px, o),
  skin: () => { world.setSkin(store.data.pot, store.data.bloom); },
};
const ui = initUI(app);

function setVh() {
  const v = window.visualViewport, h = Math.round(v ? v.height : innerHeight), w = Math.round(v ? v.width : innerWidth);
  document.documentElement.style.setProperty('--vh', h + 'px'); window.scrollTo(0, 0);
  if (w && h) world.resize(w, h);
}
for (const k of ['resize', 'orientationchange', 'pageshow', 'fullscreenchange', 'webkitfullscreenchange']) addEventListener(k, () => { setVh(); setTimeout(setVh, 250); setTimeout(setVh, 800); });
if (window.visualViewport) visualViewport.addEventListener('resize', setVh);
for (const ms of [0, 100, 400, 1000, 2500]) setTimeout(setVh, ms);
setVh();

/* ------------------------------------------------------------------ steering ------------------------------------ */
// Drag anywhere: the Sprout moves sideways as far as the finger does. At the gate the same drag aims; letting go throws.
const base = () => (game && game.phase !== 'run' ? game.aimX : game ? game.tx : 0);
canvas.addEventListener('pointerdown', e => {
  A.unlock();
  if (mode === 'trellis') { if (world.tr) world.tr.fast = true; return; }
  if (mode !== 'run' || paused || !game) return;
  ptr.down = true; ptr.id = e.pointerId; ptr.x0 = e.clientX; ptr.tx0 = base(); ptr.phase = game.phase;
  try { canvas.setPointerCapture(e.pointerId); } catch (er) { /* fine */ } e.preventDefault();
});
canvas.addEventListener('pointermove', e => {
  if (!ptr.down || e.pointerId !== ptr.id || !game) return;
  if ((game.phase === 'run') !== (ptr.phase === 'run')) { ptr.x0 = e.clientX; ptr.tx0 = base(); ptr.phase = game.phase; }
  const dx = e.clientX - ptr.x0, span = Math.min(world.w, world.h * .9);
  steer = ptr.tx0 + dx / span * (game.phase === 'run' ? 9.5 : 8); tutorMove += Math.abs(e.movementX || 0) + 1;
});
const pointerUp = e => { if (e.pointerId !== ptr.id || !ptr.down) return; ptr.down = false; if (game && game.phase === 'aim' && mode === 'run' && !paused) fire = true; };
addEventListener('pointerup', pointerUp); addEventListener('pointercancel', e => { if (e.pointerId === ptr.id) ptr.down = false; });
addEventListener('pointerdown', () => A.unlock(), true);
addEventListener('contextmenu', e => e.preventDefault());
const KEYMAP = { ArrowLeft: 'l', a: 'l', A: 'l', ArrowRight: 'r', d: 'r', D: 'r' };
addEventListener('keydown', e => {
  A.unlock();
  if (KEYMAP[e.key]) { keys.add(KEYMAP[e.key]); e.preventDefault(); }
  else if (e.key === 'Escape' || e.key === 'p' || e.key === 'P') { if (paused) app.resume(); else app.pause(); }
  else if (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowUp') { if (mode === 'title') startLevel(store.data.reached); else if (mode === 'trellis' && world.tr) world.tr.fast = true; else if (mode === 'run' && game && game.phase === 'aim') fire = true; e.preventDefault(); }
});
addEventListener('keyup', e => { if (KEYMAP[e.key]) keys.delete(KEYMAP[e.key]); });
addEventListener('blur', () => { keys.clear(); });
document.addEventListener('visibilitychange', () => { if (document.hidden) app.pause(); });
addEventListener('pagehide', () => store.save());

/* ------------------------------------------------------------------ screens and rounds -------------------------- */
function toScreen(name) {
  paused = false; game = null; mode = name; res = null;
  if (ready) world.buildTitle(Math.min(4, Math.floor(Math.min(store.data.reached, 39) / 8)));
  ui.setScreen(name); A.music('title');
}
function startLevel(i, force) {
  if (!ready) return;
  i = Math.max(0, i | 0); if (!force && !store.open(i)) i = store.data.reached;
  levelIndex = i; paused = false; res = null; coinsRun = 0; steer = null; fire = false; tutorMove = 0; ptr.down = false;
  const lv = level(i), U = store.upgrades();
  game = new Game(lv, { roots: U.roots, aim: U.aim, shields: U.lady, pouch: U.pouch });
  world.setSkin(store.data.pot, store.data.bloom); world.build(game);
  mode = 'run'; ui.setScreen('game'); ui.startHud(lv, lv.tutor && !store.data.stars[0]); ui.banner(lv.name);
  A.music(lv.worldKey); last = performance.now();
}
// What a finished run earns; writes it to the save.
function settle() {
  const lv = game.lv, D = store.data, r = game.result(); r.lv = lv; r.prize = null; r.world = WORLDS[lv.world].name;
  if (r.top && !D.tops[lv.index]) {
    D.tops[lv.index] = 1; const n = D.tops.filter(Boolean).length;
    if (n % 4 === 0 && D.prizes < PRIZES.length) { const p = prizeInfo(PRIZES[D.prizes++]), own = p.kind === 'pot' ? D.pots : D.blooms; if (!own.includes(p.key)) own.push(p.key); r.prize = { name: p.name, img: world.thumb('sprout', 160, p.kind === 'pot' ? { pot: p.key, bloom: D.bloom, stage: 2, yaw: .35 } : { pot: D.pot, bloom: p.key, stage: 3, yaw: .35 }) }; }
    else { r.sack = 20 + lv.world * 10; r.coins += r.sack; }
  }
  const rank = lv.pest.crowned ? 2 : 1; if ((D.pests[lv.pest.kind] | 0) < rank) D.pests[lv.pest.kind] = rank;
  D.coins += r.coins; D.stars[lv.index] = Math.max(D.stars[lv.index] | 0, r.nStars);
  for (let k = 0; k < D.stars.length; k++) if (D.stars[k] == null) D.stars[k] = 0;
  for (let k = 0; k < D.tops.length; k++) if (D.tops[k] == null) D.tops[k] = 0;
  if (lv.index === D.reached) D.reached = lv.index + 1;
  store.save(); return r;
}
function showResult() { mode = 'result'; ui.result(res); starT = .4; starK = 0; coinT = 0; }

/* ------------------------------------------------------------------ what happens in a run ----------------------- */
function floatAt(text, x, y, d, cls) { world.screenOf(x, y, -d, sp); ui.floater(text, sp.x, sp.y, cls); }
function handle(ev) {
  for (const e of ev) {
    switch (e.t) {
      case 'merge': A.sfx('merge', { n: Math.round(Math.log2(e.v)) }); buzz(e.chain ? 18 : 10); break;
      case 'pmerge': A.sfx('pmerge', { n: Math.round(Math.log2(e.v)) }); break;
      case 'collect': A.sfx('collect'); break;
      case 'swap': A.sfx('swap'); break;
      case 'stage': A.sfx('grow', { n: e.n }); buzz(30); break;
      case 'bump': A.sfx('bump'); buzz(60); floatAt('\u00f72', e.x, 2, e.d, 'bad big'); break;
      case 'snip': A.sfx('snip'); buzz(50); floatAt('\u00f72', e.x, 2, e.d, 'bad big'); break;
      case 'splash': A.sfx('splash'); buzz(60); floatAt('\u00f72', e.x, 2, e.d, 'bad big'); break;
      case 'block': A.sfx('block'); buzz(20); break;
      case 'shield': A.sfx('shield'); break;
      case 'packet': coinsRun = Math.round(game.packets * game.opt.pouch); A.sfx('packet'); break;
      case 'gate': { const up = e.after > e.before, c = e.cell, t = (c.op === 'x' ? '\u00d7' : c.op === '/' ? '\u00f7' : c.op === '-' ? '\u2212' : '+') + fmt(c.n); floatAt(t, e.x, 2.4, e.d, 'big ' + (up ? 'good' : 'bad')); A.sfx(up ? 'gate_good' : 'gate_bad', { n: clamp((e.after - e.before) / e.before, 0, 1) }); if (!up) buzz(40); break; }
      case 'can': A.sfx('water'); floatAt('\u00d72', e.x, 2.6, e.d, 'big good'); buzz(15); break;
      case 'slime': A.sfx('slime'); break;
      case 'snail': A.sfx('snail'); floatAt('\u2212' + fmt(e.v), e.x, 1.8, e.d, 'bad'); break;
      case 'wind': A.sfx('wind'); break;
      case 'plant': A.sfx('plant'); ui.tutorOff(); break;
      case 'pestIn': ui.pestBar(game.lv); ui.banner(game.lv.pest.name); A.sfx('pest_in'); A.music('finale'); break;
      case 'root': A.sfx('root', { n: e.n }); break;
      case 'aim': if (e.n === 0 && (store.data.aimHint | 0) < 2 && !auto) ui.aimHint(true); break;
      case 'throw': A.sfx('throw'); ui.aimHint(false); if (!e.auto && (store.data.aimHint | 0) < 2) store.data.aimHint = (store.data.aimHint | 0) + 1; ui.pestHp(game.pest.hp, game.pest.hpMax, e.n + 1); break;
      case 'hit': {
        if (e.k) A.sfx('hit', { n: e.k }); else A.sfx('miss'); buzz(e.k === 3 ? 70 : e.k ? 30 : 0);
        ui.pestHp(game.pest.hp, game.pest.hpMax, e.n); if (e.k) floatAt(fmt(e.dmg), e.x, 3.4, game.lv.len + PEST_Z - 1.5, e.k === 3 ? 'huge' : e.k === 2 ? 'big gold' : ''); break;
      }
      case 'pestDown': A.sfx('pest_down'); break;
      case 'won': res = settle(); coinsRun = res.found + res.bounty; world.startTrellis(game, res); mode = 'trellis'; ui.rungs(0); ui.setCoins(coinsRun); A.music('trellis'); break;
      case 'lost': mode = 'lost'; lostT = 1.5; A.sfx('pest_laugh'); A.sfx('lose'); A.music(null); break;
    }
  }
}

/* ------------------------------------------------------------------ the frame ----------------------------------- */
let last = performance.now(), fAcc = 0, fN = 0, fAvg = 16, fMax = 0, qWait = 3;
const lockQ = params.get('q') === 'lock';
function frame(now) {
  requestAnimationFrame(frame);
  const raw = (now - last) / 1000; last = now;
  const dt = clamp(raw, 0, .05);
  A.call('tick', dt);
  if (!ready) return;
  if (mode === 'title' || mode === 'map' || mode === 'shop' || mode === 'coll') {
    if (mode !== 'title') return;
    world.stepTitle(dt); world.render();
  } else if (mode === 'run' || mode === 'lost') {
    if (!paused) {
      if (mode === 'run') {
        const k = (keys.has('r') ? 1 : 0) - (keys.has('l') ? 1 : 0); if (k) { steer = base() + k * 12 * dt * (game.phase === 'run' ? 1.2 : .7); tutorMove += 3; }
        if (auto) { steer = botSteer(game, autoSkill, dt); fire = botFire(game, autoSkill); }
      }
      const gdt = dt * world.slow;
      game.step(gdt, mode === 'run' ? steer : null, fire); if (game.phase !== 'run') steer = null; fire = false;
      const ev = game.ev; if (mode === 'run') handle(ev); world.update(game, gdt, ev); ev.length = 0;
      if (game.phase === 'run') { hopT += gdt; if (hopT > .34) { hopT = 0; A.sfx('hop'); } }
      if (tutorMove > 60 && game.phase === 'run') { tutorMove = -1e9; ui.tutorOff(); }
      const me = world.me; world.screenOf(me.x, me.y + (.62 + [.36, .58, .8, 1, 1.15, 1.5, 1.9][me.stage]) * me.s, me.grp.position.z, sp); ui.hud(game, sp, coinsRun, dt);
      if (mode === 'lost') { lostT -= dt; if (lostT <= 0 && ui.overlay !== 'lost') ui.lost(game.lv, world.thumb('pest_' + game.lv.pest.kind, 256, { yaw: .2, crown: game.lv.pest.crowned })); }
    }
    world.render();
  } else if (mode === 'trellis') {
    for (const e of world.stepTrellis(dt * world.slow)) {
      if (e.t === 'open') A.sfx('gate_open');
      else if (e.t === 'rung') { const pay = Math.round(e.n * game.lv.rungPay * game.opt.pouch); coinsRun += pay; ui.setCoins(coinsRun); ui.rungs(e.n); ui.floater('+' + pay, world.w * .5, world.h * .4, 'gold big'); A.sfx('rung', { n: e.n }); buzz(8); }
      else if (e.t === 'top') { A.sfx('top'); ui.banner(res.prize ? res.prize.name : '+' + (res.sack || 0)); buzz(80); }
      else if (e.t === 'end') showResult();
    }
    world.render();
  } else if (mode === 'result') {
    world.stepTrellis(dt); world.render();
    if (res && starK < 3) { starT -= dt; if (starT <= 0) { if (res.stars[starK]) { ui.lightStar(starK); A.sfx('star', { n: starK }); } starK++; starT = .36; if (starK === 3) A.sfx('win'); } }
    if (res && coinT < 1) { coinT = Math.min(1, coinT + dt / 1.1); ui.resCoins(Math.round(res.coins * coinT)); if (Math.random() < .4) A.sfx('tick'); }
  }
  // Slow frames lower the drawing cost a step at a time.
  if (!document.hidden && (mode === 'run' || mode === 'trellis') && !paused && raw < .5) {
    fAcc += raw; fN++; if (raw > fMax) fMax = raw;
    if (fN >= 60) { fAvg = fAcc / fN * 1000; fAcc = 0; fN = 0; if (qWait > 0) qWait--; else if (fAvg > 24 && !lockQ) { if (world.lowerQuality()) qWait = 2; } }
  }
}

/* ------------------------------------------------------------------ test hook ----------------------------------- */
// Runs the game forward without drawing. kind: 'careful', 'ordinary', 'still' (no touch) or 'hold' (a finger held down and never lifted).
function fast(seconds, kind) {
  if (!game || mode !== 'run') return;
  const dt = 1 / 60, S = kind === 'ordinary' ? ORDINARY : kind === 'still' || kind === 'hold' ? STILL : CAREFUL;
  for (let t = 0; t < seconds && game.phase !== 'won' && game.phase !== 'lost'; t += dt) {
    game.step(dt, kind === 'hold' ? (game.phase === 'run' ? game.tx : game.aimX) : botSteer(game, S, dt), botFire(game, S));
    for (const e of game.ev) { if (e.t === 'row') world.spawnRow(game, e.row); else if (e.t === 'pestIn') ui.pestBar(game.lv); else if (e.t === 'packet') coinsRun = Math.round(game.packets * game.opt.pouch); else if (e.t === 'won' || e.t === 'lost') handle([e]); }
    game.ev.length = 0;
  }
  world.camSnap = true;
  if (mode === 'trellis') { const T = world.tr; T.phase = 'done'; T.grown = res.rungs; T.t = 9; T.ended = true; world.pest.grp.visible = false; world.gateDoors[0].rotation.y = 1.9; world.gateDoors[1].rotation.y = -1.9; T.vines.forEach((v, i) => { if (i < res.rungs) { v.visible = true; v.userData.g = 1; v.scale.y = 1.5; } }); T.pks.forEach((p, i) => { if (i < res.rungs) p.visible = false; }); world.me.grp.position.set(0, 0, T.z + 2.2); ui.rungs(res.rungs); coinsRun = res.coins; ui.setCoins(coinsRun); showResult(); starT = 0; }
}
window.__sp = {
  state() {
    const g = game;
    return {
      ready, mode, paused, level: levelIndex, name: g ? g.lv.name : '', world: g ? g.lv.worldKey : '', phase: g ? g.phase : '', L: g ? g.T.L : 0, posy: g ? g.T.posy.slice() : [], x: g ? g.x : 0, d: g ? g.d : 0, len: g ? g.lv.len : 0, t: g ? g.t : 0,
      shields: g ? g.shields : 0, packets: g ? g.packets : 0, bumps: g ? g.bumps : 0, P: g ? g.P : 0, total: g ? g.total : 0, throwN: g ? g.throwN : 0, aimX: g ? g.aimX : 0, pest: g ? { kind: g.pest.kind, hp: g.pest.hp, hpMax: g.pest.hpMax, x: g.pest.x } : null,
      result: res ? { won: res.won, rungs: res.rungs, top: res.top, coins: res.coins, nStars: res.nStars, shots: res.shots, prize: res.prize && res.prize.name } : null,
      trellis: world.tr ? { phase: world.tr.phase, grown: world.tr.grown } : null, coinsRun,
      save: JSON.parse(JSON.stringify(store.data)), settings: { ...store.set }, overlay: ui.overlay, screen: ui.screen,
    };
  },
  start(i) { startLevel(i, true); return this.state(); },
  bot(seconds, kind) { fast(seconds, kind || 'careful'); return this.state(); },
  skip(seconds) { fast(seconds, 'still'); return this.state(); },
  hold(seconds) { fast(seconds, 'hold'); return this.state(); },
  auto(on, kind) { auto = on !== false; autoSkill = kind === 'ordinary' ? ORDINARY : kind === 'still' ? STILL : CAREFUL; return auto; },      // the bot plays while the game is drawn
  // Jumps to d metres along the path (default: just before the gate), optionally with the number n.
  to(d, n) { if (!game) return; if (n) { game.T.L = n; game.stage = stageOf(n); } game.d = d == null ? game.lv.len - 6 : d; game.next = 0; for (const r of game.rows) if (r.d < game.d + 2) for (const th of r.things) { th.gone = true; th.done = true; } game.resolveAhead(); world.update(game, 0, game.ev.splice(0)); world.camSnap = true; return this.state(); },
  press(down) { if (down === false) { if (ptr.down) { ptr.down = false; if (game && game.phase === 'aim') fire = true; } } else { ptr.down = true; ptr.id = -99; } return ptr.down; },
  aim(x) { steer = x; return x; },
  give(coins) { store.data.coins += coins; store.save(); ui.coins(); return store.data.coins; },
  unlock(n) { store.data.reached = Math.max(store.data.reached, n); store.save(); return store.data.reached; },
  go(name) { toScreen(name); return mode; },
  back() { if (mode === 'title') return false; if (mode === 'map' || mode === 'shop' || mode === 'coll') { toScreen('title'); return true; } toScreen('map'); return true; },
  perf() { return { ...world.perf(), frameMs: fAvg, maxMs: fMax * 1000, mode, audio: { loaded: !!audioMod, unlocked, calls: A.calls, errors: A.errors } }; },
  quality(q) { world.quality = q; world.applyQuality(); return world.perf(); },
  game: () => game, world: () => world, store: () => store, level,
};

/* ------------------------------------------------------------------ start --------------------------------------- */
(async function boot() {
  ui.loadNote('Watering\u2026');
  try { await world.load(); } catch (e) { console.error('models failed to load', e); ui.loadNote('The models did not load'); return; }
  ready = true; ui.loadNote('');
  world.setSkin(store.data.pot, store.data.bloom);
  const lvParam = params.get('level');
  if (lvParam !== null && lvParam !== '' && isFinite(+lvParam)) startLevel(Math.max(0, (+lvParam | 0) - 1), true);
  else toScreen('title');
  requestAnimationFrame(frame);
})();
