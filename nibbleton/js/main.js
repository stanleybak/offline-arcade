// Nibbleton: start-up, the frame loop, steering, sounds, the end-of-round count, and the test hook.
import { LEVELS, makeCatalog, radiusOf, MAX_LEVEL, TIER_NAMES, tierOf } from './levels.js';
import { Game } from './game.js';
import { World } from './world.js';
import { initUI, store, metricText, starLabels } from './ui.js';

const params = new URLSearchParams(location.search);
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;

/* ------------------------------------------------------------------ sound (optional) ---------------------------- */

// audio.js belongs to another author and may be missing: every call goes through here and can never throw.
let audioMod = null, unlocked = false, musicKey = null;
const A = {
  errors: 0, calls: 0,
  call(fn, ...a) { try { if (audioMod && typeof audioMod[fn] === 'function') { this.calls++; return audioMod[fn](...a); } } catch (e) { this.errors++; } },
  sfx(name, opts) { this.call('sfx', name, opts); },
  music(key) { musicKey = key; if (unlocked) this.call('music', key); },
  unlock() { if (unlocked) return; unlocked = true; this.call('unlock'); this.call('setMuted', !store.data.sound); this.call('music', musicKey); },
};
const audioReady = import('./audio.js').then(m => { audioMod = m && m.audio ? m.audio : null; if (audioMod) { A.call('setMuted', !store.data.sound); if (unlocked) { A.call('unlock'); A.call('music', musicKey); } } }).catch(() => { audioMod = null; });
const MUSIC = { market: 'market', orchard: 'orchard', harbour: 'harbour', fairground: 'fair', hilltop: 'hilltop' };

/* ------------------------------------------------------------------ state --------------------------------------- */

const canvas = document.getElementById('c');
const world = new World(canvas);
let cat = makeCatalog(null), ready = false;
let game = null, mode = 'title';          // title (a demo town behind the menu), play, ending, count, result, map
let levelIndex = 0, paused = false, endT = 0, countFast = false, countN = 0, resultInfo = null, starT = 0, starK = 0;
const input = { x: 0, z: 0 }, keys = new Set(), ptr = { down: false, x: 0, y: 0, id: -1 };
const sp = { x: 0, y: 0, on: true };

const app = {
  sfx: (n, o) => A.sfx(n, o),
  setSound: on => { A.call('setMuted', !on); },
  catalog: () => cat,
  levelIndex: () => levelIndex,
  play: i => startLevel(i),
  pause: () => { if (mode === 'play' && !paused) { paused = true; ui.setOverlay('pause'); } },
  resume: () => { paused = false; ui.setOverlay(null); last = performance.now(); },
  toMap: () => { paused = false; world.endCount(); mode = 'map'; game = null; ui.setScreen('map'); A.music('title'); },
  toTitle: () => { startDemo(); },
  skipCount: () => { if (mode === 'count') countFast = true; },
};
const ui = initUI(app);

/* ------------------------------------------------------------------ page size ----------------------------------- */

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

canvas.addEventListener('pointerdown', e => { A.unlock(); if (mode !== 'play' || paused) return; ptr.down = true; ptr.id = e.pointerId; ptr.x = e.clientX; ptr.y = e.clientY; try { canvas.setPointerCapture(e.pointerId); } catch (er) { /* fine */ } e.preventDefault(); });
canvas.addEventListener('pointermove', e => { if (ptr.down && e.pointerId === ptr.id) { ptr.x = e.clientX; ptr.y = e.clientY; } });
const pointerUp = e => { if (e.pointerId === ptr.id) ptr.down = false; };
addEventListener('pointerup', pointerUp); addEventListener('pointercancel', pointerUp);
addEventListener('pointerdown', () => A.unlock(), true);
addEventListener('contextmenu', e => e.preventDefault());
const KEYMAP = { ArrowLeft: 'l', a: 'l', A: 'l', ArrowRight: 'r', d: 'r', D: 'r', ArrowUp: 'u', w: 'u', W: 'u', ArrowDown: 'd', s: 'd', S: 'd' };
addEventListener('keydown', e => {
  A.unlock();
  if (KEYMAP[e.key]) { keys.add(KEYMAP[e.key]); e.preventDefault(); }
  else if (e.key === 'Escape' || e.key === 'p' || e.key === 'P') { if (mode === 'play') { if (paused) app.resume(); else app.pause(); } }
  else if (e.key === 'Enter' || e.key === ' ') { if (ui.overlay === 'card') app.play(ui.cardLevel); else if (mode === 'count') countFast = true; }
});
addEventListener('keyup', e => { if (KEYMAP[e.key]) keys.delete(KEYMAP[e.key]); });
addEventListener('blur', () => { keys.clear(); ptr.down = false; });
document.addEventListener('visibilitychange', () => { if (document.hidden) app.pause(); });

function readInput() {
  let x = (keys.has('r') ? 1 : 0) - (keys.has('l') ? 1 : 0), z = (keys.has('d') ? 1 : 0) - (keys.has('u') ? 1 : 0);
  if (x || z) { const m = Math.hypot(x, z); input.x = x / m; input.z = z / m; return; }
  if (ptr.down && game) {
    // Toward the finger: full speed once it is a fair way from the Nibble, slower close in.
    const P = game.player; world.screenOf(P.x, 0, P.z, sp);
    const dx = ptr.x - sp.x, dy = ptr.y - sp.y, d = Math.hypot(dx, dy), full = Math.min(world.w, world.h) * .17;
    if (d < 6) { input.x = input.z = 0; return; }
    const k = Math.min(1, d / full) / d; input.x = dx * k; input.z = dy * k; return;
  }
  input.x = input.z = 0;
}

/* ------------------------------------------------------------------ rounds -------------------------------------- */

function startDemo() {
  paused = false; world.endCount(); mode = 'title';
  game = new Game(LEVELS[3], cat, { rivals: true }); world.wide = 2.1; world.build(game);
  ui.setScreen('title'); A.music('title');
}
function startLevel(i) {
  if (!ready) return;
  levelIndex = clamp(i | 0, 0, LEVELS.length - 1); paused = false; world.endCount();
  const lv = LEVELS[levelIndex];
  game = new Game(lv, cat, { rivals: store.data.rivals }); world.wide = 1; world.build(game);
  mode = 'play'; resultInfo = null; tierSeen = 0; ptr.down = false;
  ui.setScreen('game'); ui.startHud(game); ui.banner(lv.name);
  A.music(MUSIC[lv.district] || lv.district);
  last = performance.now();
}

let tierSeen = 0, swT = 0;
function handleEvents() {
  const P = game.player, ev = game.ev;
  if (!ev.length) return;
  if (mode !== 'play' && mode !== 'ending') { ev.length = 0; return; }
  for (const e of ev) {
    if (e.t === 'swallow') {
      if (e.hole !== P) continue;
      const now = performance.now();
      if (now - swT > 35) { swT = now; A.sfx('swallow', { size: clamp(Math.sqrt(e.obj.fit / 8), 0, 1), combo: e.combo - 1 }); }
      world.screenOf(e.obj.px, .3, e.obj.pz, sp); ui.floater('+' + e.gain, sp.x, sp.y, e.combo >= 8 ? 'c3' : e.combo >= 3 ? 'c2' : '');
    } else if (e.t === 'grow') {
      if (e.hole !== P) continue;
      A.sfx('grow'); world.shake = Math.max(world.shake, .5);
      const on = tierOf(P.rT);
      if (on > tierSeen) { tierSeen = on; ui.banner('Now eating ' + TIER_NAMES[on].toLowerCase() + '!'); }
      else { world.screenOf(P.x, .5, P.z - P.r, sp); ui.floater('Bigger!', sp.x, sp.y, 'up'); }
    } else if (e.t === 'bump') { if (e.a === P || e.b === P) { A.sfx('bump'); world.shake = Math.max(world.shake, .7); } }
    else if (e.t === 'wobble') { if (e.hole === P) A.sfx('wobble'); }
    else if (e.t === 'toobig') { world.screenOf(e.obj.x, e.obj.h + .3, e.obj.z, sp); ui.floater('Too big!', sp.x, sp.y, 'big'); }
    else if (e.t === 'clock') { A.sfx('clock'); world.screenOf(e.obj.px, 1, e.obj.pz, sp); ui.floater('+' + e.secs + ' s', sp.x, sp.y - 20, 'time'); ui.timePlus(); }
    else if (e.t === 'eaten') {
      if (e.who === P) { A.sfx('eaten'); world.shake = 1; ui.banner(e.by.name + ' swallowed you!', true); ptr.down = false; }
      else if (e.by === P) { A.sfx('swallow', { size: 1, combo: 0 }); ui.banner('You swallowed ' + e.who.name + '!'); }
    } else if (e.t === 'respawn') { if (e.hole === P) ui.banner('Back again, a little smaller'); }
    else if (e.t === 'end') {
      mode = 'ending'; endT = 1.3; ptr.down = false;
      ui.banner(game.early ? 'Three stars!' : 'Time!');
    }
  }
  ev.length = 0;
}

function beginCount() {
  const P = game.player;
  const list = P.order.map(name => ({ name, n: P.eaten[name] })).sort((a, b) => cat[a.name].fit - cat[b.name].fit);
  world.startCount(list, cat, P.color);
  mode = 'count'; countFast = false; countN = 0;
  ui.setScreen('count'); ui.tallyStart('The haul');
  A.music(null);
}
function beginResult() {
  const lv = game.lv, i = lv.index, S = store.data, stars = game.stars(), P = game.player;
  const newBest = P.score > S.best[i];
  if (stars > S.stars[i]) S.stars[i] = stars;
  if (newBest) S.best[i] = P.score;
  store.save();
  const g = lv.goal, m = metricText(game), labels = starLabels(lv, game.solo);
  let text = g.type === 'size' ? `Your Nibble grew to ${m}.` : g.type === 'collect' ? `You swallowed ${m} ${g.kind.toLowerCase()}.`
    : g.type === 'clear' ? `You cleared ${m} of the district.` : game.solo ? `You scored ${m}.` : `You finished ${m} of ${game.holes.length}.`;
  if (stars < 3) text += ` ${'★'.repeat(stars + 1)} at ${labels[stars]}.`;
  const last = i === LEVELS.length - 1;
  resultInfo = { stars, score: P.score, best: S.best[i], newBest };
  ui.tallyDone();
  ui.result({ lv, stars, text, score: P.score, best: S.best[i], newBest, count: P.eatenN, nextOk: last || store.levelOpen(i + 1), last });
  mode = 'result'; starT = .45; starK = 0;
}

/* ------------------------------------------------------------------ the frame ----------------------------------- */

let last = performance.now(), fAcc = 0, fN = 0, fAvg = 16, qWait = 3;
const lockQ = params.get('q') === 'lock', slow = +params.get('slow') || 1;   // dev aids: ?q=lock keeps full quality, ?slow=0.2 is slow motion
function frame(now) {
  requestAnimationFrame(frame);
  const raw = (now - last) / 1000; last = now;
  const dt = clamp(raw, 0, .05) * slow;
  A.call('tick', dt);
  if (!game) { return; }
  if (mode === 'title') {
    const P = game.player;
    if (P.alive) game.think(P, dt);
    game.step(dt, { x: P.ix, z: P.iz }); game.ev.length = 0;
    if (game.over) startDemo();
    world.update(game, dt);
  } else if (mode === 'play' || mode === 'ending') {
    if (!paused) {
      readInput();
      game.step(dt, mode === 'play' ? input : null);
      handleEvents();
      if (mode === 'ending') { endT -= dt; if (endT <= 0) { beginCount(); world.render(); return; } }
      world.update(game, dt);
      ui.hud(game, world, dt);
    }
  } else if (mode === 'count') {
    const landed = world.stepCount(dt, countFast);
    for (const it of landed) { countN += it.worth; ui.tallyAdd(it.kind, it.worth); }
    if (landed.length) A.sfx('count', { n: countN });
    if (world.count.done) beginResult();
  } else if (mode === 'result') {
    world.stepCount(dt, false);
    if (resultInfo && starK < resultInfo.stars) { starT -= dt; if (starT <= 0) { ui.lightStar(starK); A.sfx('star', { n: starK }); starK++; starT = .42; if (starK === resultInfo.stars) starT = .5; } }
    else if (resultInfo && starK === resultInfo.stars) { starT -= dt; if (starT <= 0) { A.sfx(resultInfo.stars ? 'win' : 'lose'); starK = 9; } }
  }
  if (mode !== 'map') world.render();
  // Slow frames lower the drawing cost a step at a time.
  if (!document.hidden && (mode === 'play' || mode === 'title') && !paused && raw < .5) {
    fAcc += raw; fN++;
    if (fN >= 80) { fAvg = fAcc / fN * 1000; fAcc = 0; fN = 0; if (qWait > 0) qWait--; else if (fAvg > 27 && !lockQ) { if (world.lowerQuality()) qWait = 2; } }
  }
}

/* ------------------------------------------------------------------ test hook ----------------------------------- */

window.__n = {
  state() {
    const P = game && game.player;
    return {
      ready, mode, paused, level: levelIndex, solo: game ? game.solo : null, time: game ? game.time : 0, over: game ? game.over : false,
      radius: P ? P.r : 0, targetRadius: P ? P.rT : 0, sizeLevel: P ? P.lvl : 0, score: P ? P.score : 0, swallowed: P ? P.eatenN : 0, eaten: P ? { ...P.eaten } : {},
      x: P ? P.x : 0, z: P ? P.z : 0, alive: P ? P.alive : false, stars: game ? game.stars() : 0, metric: game ? game.metric() : 0, thresholds: game ? game.thresholds() : [],
      total: game ? game.total : 0, left: game ? game.left : 0, falling: game ? game.falling.length : 0,
      holes: game ? game.holes.map(h => ({ name: h.name, cpu: h.cpu, x: h.x, z: h.z, r: h.r, score: h.score, alive: h.alive })) : [],
      result: resultInfo, countDone: world.count ? world.count.done : null, save: { ...store.data }, models: world.modelReport || null,
    };
  },
  start(i) { startLevel(i); return this.state(); },
  // Sets the size level whose radius is the first at or above r.
  setRadius(r) { if (!game) return 0; const P = game.player; let l = 0; while (l < MAX_LEVEL && radiusOf(l) < r - 1e-6) l++; P.lvl = l; P.pts = 0; P.r = P.rT = radiusOf(l); return P.r; },
  warp(x, z) { if (!game) return; const P = game.player, lim = game.half - 1; P.x = clamp(x, -lim, lim); P.z = clamp(z, -lim, lim); P.vx = P.vz = 0; world.target.set(P.x, 0, P.z); },
  // Runs the round forward without drawing (the player's Nibble stands still).
  skip(seconds, bot) {
    if (!game || (mode !== 'play' && mode !== 'ending')) return this.state();
    const P = game.player, g = game.lv.goal;
    for (let t = 0; t < seconds && !game.over; t += 1 / 30) {
      if (bot && P.alive) game.think(P, 1 / 30, g.type === 'collect' ? g.kind : null);
      game.step(1 / 30, bot ? { x: P.ix, z: P.iz } : null);
      for (const e of game.ev) if (e.t === 'end') { mode = 'ending'; endT = .3; }
      game.ev.length = 0;
    }
    return this.state();
  },
  // Extra, for tests: the same, with the rivals' steering code driving the player's Nibble.
  bot(seconds) { return this.skip(seconds, true); },
  end() { if (game && mode === 'play') game.time = 0; },
  perf() { return { ...world.perf(), frameMs: fAvg, mode, audio: { loaded: !!audioMod, unlocked, calls: A.calls, errors: A.errors } }; },
  // Extras for tests: the resting things nearest the player (optionally of one model), and a bot step.
  near(count, name) { if (!game) return []; const P = game.player; return game.objs.filter(o => o.st === 0 && (!name || o.m.name === name)).map(o => ({ name: o.m.name, fit: o.fit, x: o.x, z: o.z, d: Math.hypot(o.x - P.x, o.z - P.z) })).sort((a, b) => a.d - b.d).slice(0, count || 5); },
  game: () => game, world: () => world,
};

/* ------------------------------------------------------------------ start --------------------------------------- */

(async function boot() {
  ui.loadNote('Loading the town…');
  let json = null;
  try { const r = await fetch('models/models.json', { cache: 'no-cache' }); if (r.ok) json = await r.json(); } catch (e) { json = null; }
  cat = makeCatalog(json);
  try { await world.loadModels(cat); } catch (e) { /* boxes will do */ }
  ready = true; ui.loadNote('');
  const lvParam = params.get('level');
  if (lvParam !== null && lvParam !== '' && isFinite(+lvParam)) startLevel(Math.max(0, (+lvParam | 0) - 1));
  else startDemo();
  requestAnimationFrame(frame);
})();
