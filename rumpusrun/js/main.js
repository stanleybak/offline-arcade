// Rumpus Run: start-up, the frame loop, steering, sounds, rewards, and the test hook.
import { level, WORLDS } from './levels.js';
import { Game, botSteer, CAREFUL, ORDINARY, troopR, gateLines, WEAPONS, landingPay, goldPay_ } from './game.js';
import { World } from './world.js';
import { initUI, store, prizeInfo, PRIZES } from './ui.js';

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

/* ------------------------------------------------------------------ state --------------------------------------- */
const canvas = document.getElementById('c');
const world = new World(canvas);
let ready = false, game = null, mode = 'title';      // title, map, shop, coll, run, down (boss beaten), stairs, result, lost
let levelIndex = 0, paused = false, auto = false, res = null, info = null, downT = 0, coinsRun = 0, starT = 0, starK = 0, coinT = 0, lostT = 0;
let steer = null, tutorMove = 0, shots = 0, autoSkill = CAREFUL, canHint = 0;      // canHint: where the first canister of the first level stands, until its hint has shown
const ptr = { down: false, id: -1, x0: 0, tx0: 0 }, keys = new Set(), sp = { x: 0, y: 0 };

const app = {
  sfx: (n, o) => A.sfx(n, o),
  setSound: on => A.call('setMuted', !on),
  levelIndex: () => levelIndex,
  play: i => startLevel(i),
  go: name => toScreen(name),
  pause: () => { if ((mode === 'run' || mode === 'down') && !paused) { paused = true; ui.setOverlay('pause'); } },
  resume: () => { paused = false; ui.setOverlay(null); last = performance.now(); },
  thumb: (n, px, o) => world.thumb(n, px, o),
  skin: () => { world.setSkin(store.data.colour, store.data.hat); },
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
// Drag anywhere: the troop moves sideways as far as the finger does (a full screen width is a little more than the track).
canvas.addEventListener('pointerdown', e => {
  A.unlock();
  if (mode === 'stairs') { if (world.st) world.st.fast = true; return; }
  if (mode !== 'run' || paused || !game) return;
  ptr.down = true; ptr.id = e.pointerId; ptr.x0 = e.clientX; ptr.tx0 = game.tx;
  try { canvas.setPointerCapture(e.pointerId); } catch (er) { /* fine */ } e.preventDefault();
});
canvas.addEventListener('pointermove', e => {
  if (!ptr.down || e.pointerId !== ptr.id || !game) return;
  const dx = e.clientX - ptr.x0, span = Math.min(world.w, world.h * .9);
  steer = ptr.tx0 + dx / span * 13; tutorMove += Math.abs(e.movementX || 0) + 1;
});
const pointerUp = e => { if (e.pointerId === ptr.id) ptr.down = false; };
addEventListener('pointerup', pointerUp); addEventListener('pointercancel', pointerUp);
addEventListener('pointerdown', () => A.unlock(), true);
addEventListener('contextmenu', e => e.preventDefault());
const KEYMAP = { ArrowLeft: 'l', a: 'l', A: 'l', ArrowRight: 'r', d: 'r', D: 'r' };
addEventListener('keydown', e => {
  A.unlock();
  if (KEYMAP[e.key]) { keys.add(KEYMAP[e.key]); e.preventDefault(); }
  else if (e.key === 'Escape' || e.key === 'p' || e.key === 'P') { if (paused) app.resume(); else app.pause(); }
  else if (e.key === 'Enter' || e.key === ' ') { if (mode === 'title') startLevel(store.data.reached); else if (mode === 'stairs' && world.st) world.st.fast = true; }
});
addEventListener('keyup', e => { if (KEYMAP[e.key]) keys.delete(KEYMAP[e.key]); });
addEventListener('blur', () => { keys.clear(); ptr.down = false; });
document.addEventListener('visibilitychange', () => { if (document.hidden) app.pause(); });
addEventListener('pagehide', () => store.save());

/* ------------------------------------------------------------------ screens and rounds -------------------------- */
function toScreen(name) {
  paused = false; game = null; mode = name; res = null;
  if (ready) world.buildTitle();
  ui.setScreen(name); A.music('title');
}
function startLevel(i, force) {
  if (!ready) return;
  i = Math.max(0, i | 0); if (!force && !store.open(i)) i = store.data.reached;
  levelIndex = i; paused = false; res = null; info = null; coinsRun = 0; steer = null; tutorMove = 0; shots = 0; ptr.down = false;
  const lv = level(i), U = store.upgrades();
  game = new Game(lv, { start: U.start, fire: U.fire, power: U.power });
  world.setSkin(store.data.colour, store.data.hat); world.build(game);
  mode = 'run'; ui.setScreen('game'); ui.startHud(lv, lv.tutor && !store.data.stars[0]); ui.banner(lv.name);
  const can = lv.tutor && lv.rows.find(r => r.gates.some(g => g.can)); canHint = can ? can.d : 0;
  A.music(lv.worldKey); last = performance.now();
}

// What a finished run earns; writes it to the save. Returns the result with the prize and trophy, if any.
function settle() {
  const lv = game.lv, D = store.data, U = store.upgrades();
  const r = game.result(U.coin); r.lv = lv; r.prize = null; r.trophy = null;
  if (r.top && D.prizes < PRIZES.length) {
    const p = prizeInfo(PRIZES[D.prizes]); D.prizes++;
    if (p.kind === 'hat') { if (!D.hats.includes(p.key)) D.hats.push(p.key); } else if (!D.colours.includes(p.key)) D.colours.push(p.key);
    r.prize = { name: p.name, img: world.thumb('dab', 160, p.kind === 'hat' ? { colour: D.colour, hat: p.key, yaw: .35 } : { colour: p.key, yaw: .35 }) };
  }
  const rank = lv.boss.grand ? 2 : 1, W = WORLDS[lv.world];
  if ((D.trophies[lv.boss.kind] | 0) < rank) { D.trophies[lv.boss.kind] = rank; r.trophy = { name: lv.boss.name, img: world.thumb('boss_' + lv.boss.kind, 160, { arm: true, crown: lv.boss.grand, yaw: .3 }) }; }
  D.coins += r.coins;
  D.stars[lv.index] = (D.stars[lv.index] | 0) | (r.stars[0] ? 1 : 0) | (r.stars[1] ? 2 : 0) | (r.stars[2] ? 4 : 0);
  D.best[lv.index] = Math.max(D.best[lv.index] | 0, r.steps);
  if (lv.index === D.reached) D.reached = lv.index + 1;
  for (let k = 0; k < D.stars.length; k++) if (D.stars[k] == null) D.stars[k] = 0;
  store.save(); r.nextOk = true; r.world = W.name;
  return r;
}
function showResult() {
  mode = 'result'; ui.result(res); starT = .5; starK = 0; coinT = 0; A.music(null);
}
function beginStairs() {
  res = settle(); coinsRun = Math.round((res.bossPay + res.goldPay) * store.upgrades().coin);
  world.startStairs(game, res); mode = 'stairs'; ui.stairsStart(game.lv.stairs); ui.setCoins(coinsRun); A.music('stairs');
}

/* ------------------------------------------------------------------ what happens in a run ----------------------- */
function floatAt(text, x, y, d, cls) { world.screenOf(x, y, -d, sp); ui.floater(text, sp.x, sp.y, cls); }
function handle(ev) {
  for (const e of ev) {
    switch (e.t) {
      case 'gate': {
        const g = e.shown, names = { f: 'Flick rate ', p: 'Paint power ', r: 'Reach ' }, lines = gateLines(g).map((t, i) => (names[g.steps[i].op] || '') + t);
        const up = e.after > e.before || (e.after === e.before && g.steps.some(q => 'fpr'.includes(q.op) && q.n > 0));
        floatAt(lines.join('  '), game.x, 2.4, game.d, (lines.join('').length > 9 ? '' : 'big ') + (e.stat ? 'gold' : up ? 'good' : 'bad'));
        if (e.myst) A.sfx('mystery');
        if (e.stat && up) A.sfx('rate'); else if (up) A.sfx('gate_good', { n: clamp((e.after - e.before) / Math.max(20, e.before), 0, 1) }); else A.sfx('gate_bad');
        break;
      }
      case 'canhit': A.sfx('hit'); break;
      case 'canbreak': A.sfx('cage'); break;
      case 'clonk': A.sfx('deny'); break;
      case 'weapon': A.sfx('equip'); A.sfx('rate'); ui.weapon(e.key, e.tier, world.weaponIcon(e.key, e.tier)); ui.banner(WEAPONS[e.key].name + (e.tier > 1 ? ' \u00d7' + e.tier : '')); break;
      case 'lose': floatAt('\u2212' + e.n, e.x, 1.6, e.d, 'bad'); A.sfx(e.why === 'gap' ? 'fall' : e.why === 'stomp' || e.why === 'sweep' ? 'ouch' : 'ouch'); break;
      case 'clash': A.sfx('clash'); break;
      case 'rhit': A.sfx('hit'); break;
      case 'grow': A.sfx('gate_grow'); break;
      case 'swap': A.sfx('swap'); break;
      case 'slick': if (e.on) A.sfx('rate'); break;
      case 'pop': A.sfx('hit'); break;
      case 'join': floatAt('+' + e.n, e.x, 2.6, e.d, 'big join'); A.sfx('cage'); A.sfx('join', { n: e.n }); break;
      case 'gold': { const pay = Math.round(goldPay_(game.lv) * store.upgrades().coin); coinsRun += pay; floatAt('+' + pay, e.x, 2.2, e.d, 'big gold'); A.sfx('gold'); break; }
      case 'bossIn': ui.bossBar(game.lv.boss.name); ui.banner(game.lv.boss.name); A.music('boss'); break;
      case 'warn': A.sfx(e.atk === 'summon' ? 'boss_summon' : 'boss_warn'); break;
      case 'strike': A.sfx(e.atk === 'stomp' ? 'boss_stomp' : 'boss_sweep'); break;
      case 'bhit': A.sfx('boss_hit'); break;
      case 'bossDown': mode = 'down'; downT = 0; ptr.down = false; A.sfx('boss_down'); A.music(null); ui.banner('Splat!'); break;
      case 'lost': mode = 'lost'; lostT = .9; A.sfx('lose'); A.music(null); break;
    }
  }
}

/* ------------------------------------------------------------------ the frame ----------------------------------- */
let last = performance.now(), fAcc = 0, fN = 0, fAvg = 16, fMax = 0, qWait = 3;
const lockQ = params.get('q') === 'lock';
function frame(now) {
  requestAnimationFrame(frame);
  const raw = (now - last) / 1000; last = now;
  let dt = clamp(raw, 0, .05);
  A.call('tick', dt);
  if (!ready) return;
  if (mode === 'title' || mode === 'map' || mode === 'shop' || mode === 'coll') {
    if (mode !== 'title') return;                       // the other menus cover the whole screen
    world.stepTitle(dt); world.render();
  } else if (mode === 'run' || mode === 'down' || mode === 'lost') {
    if (!paused) {
      if (mode === 'run') {
        const k = (keys.has('r') ? 1 : 0) - (keys.has('l') ? 1 : 0); if (k) { steer = game.tx + k * 14 * dt; tutorMove += 3; }
        if (auto) steer = botSteer(game, autoSkill, dt);
      }
      const gdt = dt * world.slow;
      game.step(gdt, mode === 'run' ? steer : null); steer = null;
      const ev = game.ev; handle(ev); world.update(game, gdt, ev); ev.length = 0;
      if (game.shots !== shots) { shots = game.shots; A.sfx('shoot'); }
      if (tutorMove > 60) { tutorMove = -1e9; ui.tutorOff(); }
      if (canHint && game.d > canHint - 34) { canHint = 0; ui.banner('Shoot the can!'); }
      world.screenOf(game.x, 1.25 + troopR(Math.min(game.count, world.cap)) * .32, -game.d, sp); ui.hud(game, sp, coinsRun);
      if (mode === 'down') { downT += dt; world.slow = downT < .9 ? .22 : Math.min(1, .22 + (downT - .9) * 2); if (downT > 2.3) { world.slow = 1; beginStairs(); } }
      else if (mode === 'lost') { lostT -= dt; if (lostT <= 0 && ui.overlay !== 'lost') ui.lost(); }
    }
    world.render();
  } else if (mode === 'stairs') {
    for (const e of world.stepStairs(dt)) {
      if (e.t === 'tower') A.sfx('tower');
      else if (e.t === 'step') { ui.stairStep(e.n); A.sfx('step', { n: e.n }); }
      else if (e.t === 'landing') { const pay = Math.round(landingPay(e.k) * store.upgrades().coin); coinsRun += pay; ui.setCoins(coinsRun); ui.floater('+' + pay, world.w * .5, world.h * .42, 'gold big'); A.sfx('landing', { n: e.k }); A.sfx('coin'); }
      else if (e.t === 'top') { A.sfx('chest'); A.sfx('confetti'); ui.banner('Top!'); }
      else if (e.t === 'stop') A.sfx('confetti');
      else if (e.t === 'end') showResult();
    }
    world.render();
  } else if (mode === 'result') {
    world.stepStairs(dt); world.render();
    if (res && starK < 3) { starT -= dt; if (starT <= 0) { if (res.stars[starK]) { ui.lightStar(starK); A.sfx('star', { n: starK }); } starK++; starT = .38; if (starK === 3) A.sfx('win'); } }
    if (res && coinT < 1) { coinT = Math.min(1, coinT + dt / 1.1); ui.resCoins(Math.round(res.coins * coinT)); if (Math.random() < .5) A.sfx('coin'); }
  }
  // Slow frames lower the drawing cost a step at a time.
  if (!document.hidden && (mode === 'run' || mode === 'stairs') && !paused && raw < .5) {
    fAcc += raw; fN++; if (raw > fMax) fMax = raw;
    if (fN >= 60) { fAvg = fAcc / fN * 1000; fAcc = 0; fN = 0; if (qWait > 0) qWait--; else if (fAvg > 24 && !lockQ) { if (world.lowerQuality()) qWait = 2; } }
  }
}

/* ------------------------------------------------------------------ test hook ----------------------------------- */
// Runs the game forward without drawing. bot: steer like a sensible player. Finishes the level at once if the boss falls.
function fast(seconds, bot) {
  if (!game || (mode !== 'run' && mode !== 'down')) return;
  const dt = 1 / 60, keep = ['bossIn', 'bossDown', 'lost'];
  for (let t = 0; t < seconds && game.phase !== 'won' && game.phase !== 'lost'; t += dt) {
    game.step(dt, bot ? botSteer(game, bot === 'ordinary' ? ORDINARY : CAREFUL, dt) : null);
    const ev = game.ev.filter(e => keep.includes(e.t)); game.ev.length = 0;
    for (const e of ev) { if (e.t === 'bossIn') { ui.bossBar(game.lv.boss.name); world.onEvent(game, e); } else if (e.t === 'lost') { mode = 'lost'; lostT = 0; } }
  }
  world.dabs.length = 0; world.syncTroop(game, 0, true); world.camSnap = true;
  if (game.phase === 'won' && mode !== 'result') { res = settle(); ui.stairsStart(game.lv.stairs); ui.stairStep(res.steps); coinsRun = res.coins; ui.setCoins(coinsRun); world.startStairs(game, res); world.st.phase = 'end'; world.st.step = res.steps; world.st.pos = res.steps; world.st.done = true; world.faceCam = true; showResult(); starT = 0; }
}
window.__rr = {
  state() {
    const g = game, b = g && g.boss;
    return {
      ready, mode, paused, level: levelIndex, name: g ? g.lv.name : '', world: g ? g.lv.worldKey : '', phase: g ? g.phase : '', count: g ? g.count : 0, x: g ? g.x : 0, d: g ? g.d : 0, len: g ? g.lv.len : 0, t: g ? g.t : 0,
      fireMul: g ? g.fireMul : 1, powMul: g ? g.powMul : 1, range: g ? g.range() : 0, weapon: g ? { ...g.weapon } : null, dps: g ? g.dps() : 0, fireRate: g ? g.fireRate() : 0, power: g ? g.power : 1, start: store.upgrades().start, arrive: g ? g.arrive : 0, freed: g ? g.freed : 0, cages: g ? g.cages.length : 0, lost: g ? g.lost : 0, gold: g ? g.goldGot : false,
      boss: b ? { kind: b.kind, hp: b.hp, hpMax: b.hpMax, st: b.st, atk: b.atk } : null, onRoute: g ? g.onRoute : 0,
      result: res ? { steps: res.steps, top: res.top, coins: res.coins, stars: res.stars, nStars: res.nStars, stairCoins: res.stairCoins, prize: res.prize && res.prize.name, trophy: res.trophy && res.trophy.name } : null,
      stairs: world.st ? { phase: world.st.phase, step: world.st.step, total: world.st.total } : null, coinsRun,
      save: JSON.parse(JSON.stringify(store.data)), settings: { ...store.set }, overlay: ui.overlay, screen: ui.screen,
    };
  },
  start(i) { startLevel(i, true); return this.state(); },
  bot(seconds, kind) { fast(seconds, kind === 'ordinary' ? 'ordinary' : true); return this.state(); },       // kind: 'careful' (default) or 'ordinary'
  skip(seconds) { fast(seconds, false); return this.state(); },
  auto(on, kind) { auto = on !== false; autoSkill = kind === 'ordinary' ? ORDINARY : CAREFUL; return auto; },                         // the bot steers while the game is drawn at normal speed
  // Jumps to just before the boss with n Dabs (default: the count now).
  toBoss(n) { if (!game) return; for (const r of game.rows) r.done = true; for (const r of game.rivals) r.gone = true; for (const h of game.haz) h.done = true; if (game.gold) game.gold.st = 'gone'; game.pel.length = 0; if (n) game.count = n; game.d = game.lv.len - 2; world.dabs.length = 0; world.syncTroop(game, 0, true); world.camSnap = true; return this.state(); },
  // Beats the boss now with n Dabs and starts the staircase show.
  toStairs(n) { if (!game) return; if (game.phase === 'run') { this.toBoss(n); game.step(.4, null); } if (n) game.count = n; world.update(game, 0, game.ev.splice(0)); game.hitBoss(1e9, 0); handle(game.ev); world.update(game, 0, game.ev.splice(0)); downT = 2; return this.state(); },
  set(o) { if (!game) return; if (o.count != null) game.count = o.count; if (o.x != null) { game.x = game.tx = o.x; if (game._bot) game._bot.out = o.x; } if (o.d != null) { game.d = o.d; for (const r of game.rows) if (r.d < o.d) r.done = true; for (const r of game.rivals) if (r.d < o.d + 4) r.gone = true; for (const h of game.haz) if (h.d < o.d + 14) h.done = true; for (const c of game.cages) if (c.d < o.d) c.open = true; } world.dabs.length = 0; world.syncTroop(game, 0, true); world.camSnap = true; return this.state(); },
  weapon(key, tier) { if (!game || !WEAPONS[key]) return; game.weapon = { key, tier: tier || 1 }; ui.weapon(key, tier || 1, world.weaponIcon(key, tier || 1)); return this.state().weapon; },
  pelletPx(key) { return game ? world.pelletPx(game, key) : null; },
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
  ui.loadNote('Mixing paint\u2026');
  try { await world.load(); } catch (e) { console.error('models failed to load', e); ui.loadNote('The models did not load'); return; }
  ready = true; ui.loadNote('');
  world.setSkin(store.data.colour, store.data.hat);
  const lvParam = params.get('level');
  if (lvParam !== null && lvParam !== '' && isFinite(+lvParam)) startLevel(Math.max(0, (+lvParam | 0) - 1), true);
  else toScreen('title');
  requestAnimationFrame(frame);
})();
