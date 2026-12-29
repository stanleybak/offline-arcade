'use strict';
// game.js : Bushelby's engine. One walk-about loop shared by every place in data.js:
//   sources (beds, pallets, shaken trees, pens, ovens) -> the pannier on somebody's back -> sinks (counter, shelves,
//   troughs and ovens, truck, tables, the order van) -> coins on the tray -> the purse -> pads that buy the next thing.
// The green (hub) has a doorway to every area; an area opens when the one before it is beaten (its landmark bought).
// Layout of this file: helpers and pictures, save, sound, building a place, finding a way, carrying, the simulation
// (step), helpers' jobs, customers, orders and cups, drawing (draw), input and the page's buttons, the test hook
// window.__b with its bot.
(function () {
  const $ = id => document.getElementById(id), QS = new URLSearchParams(location.search);
  const cv = $('c'), g = cv.getContext('2d');
  const ZP = 39.19, PI = Math.PI, TAU = PI * 2;
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a) * t, hyp = Math.hypot;
  const easeOut = t => 1 - (1 - t) * (1 - t), backOut = t => { const c = 2.2; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); };
  const MX = (x, y) => (x - y) * 32, MY = (x, y, z) => (x + y) * 16 - (z || 0) * ZP;
  const FONT = 'ui-rounded,"SF Pro Rounded","Nunito","Varela Round","Segoe UI",system-ui,-apple-system,"Helvetica Neue",Arial,sans-serif';
  const DIRX = [], DIRY = []; for (let i = 0; i < 8; i++) { DIRX.push(Math.cos(i * PI / 4)); DIRY.push(Math.sin(i * PI / 4)); }

  // ------------------------------------------------------------------------------------------------ pictures
  const AT = { sheets: [], sprites: {}, ready: false }, ICON = {};
  const ICONS = ['coin', 'storage', 'check', 'lock', 'wheat', 'carrot', 'tomato', 'corn', 'strawberry', 'pumpkin', 'bread', 'milk', 'egg', 'cheese', 'honey', 'pie'];
  function loadArt() {
    for (const n of ICONS) { const im = new Image(); im.decoding = 'async'; im.src = 'img/icons/' + n + '.webp'; ICON[n] = im; }
    return fetch('img/atlas.json').then(r => r.json()).then(d => {
      AT.sprites = d.sprites;
      return Promise.all(d.sheets.map((f, i) => new Promise(res => { const im = new Image(); im.onload = () => res(); im.onerror = () => res(); im.src = 'img/' + f; AT.sheets[i] = im; })));
    }).then(() => { AT.ready = true; });
  }
  // Draws sprite `name` with its anchor at map pixel (mx, my). sx, sy stretch it about the anchor.
  function spr(name, mx, my, sx, sy) {
    const s = AT.sprites[name]; if (!s) return; const k = s[7]; sx = sx || 1; sy = sy || sx;
    g.drawImage(AT.sheets[s[0]], s[1], s[2], s[3], s[4], mx - s[5] / k * sx, my - s[6] / k * sy, s[3] / k * sx, s[4] / k * sy);
  }
  // One vertical slice of a long sprite: columns from map offset a to b (relative to the anchor); null = to the edge.
  function sprCols(name, mx, my, a, b) {
    const s = AT.sprites[name]; if (!s) return; const k = s[7];
    let c0 = a == null ? 0 : clamp(Math.round(s[5] + a * k), 0, s[3]), c1 = b == null ? s[3] : clamp(Math.round(s[5] + b * k), 0, s[3]);
    if (c1 <= c0) return;
    g.drawImage(AT.sheets[s[0]], s[1] + c0, s[2], c1 - c0, s[4], mx - s[5] / k + c0 / k, my - s[6] / k, (c1 - c0) / k, s[4] / k);
  }
  // A picture fitted into a square box: an icon file by name, '@sprite', or a good that only has a carried sprite.
  function icon(name, mx, my, size) {
    const im = ICON[name];
    if (im) { if (im.complete && im.naturalWidth) g.drawImage(im, mx - size / 2, my - size / 2, size, size); return; }
    const s = AT.sprites[name[0] === '@' ? name.slice(1) : 'i_' + name]; if (!s) return; const f = size / Math.max(s[3], s[4]);
    g.drawImage(AT.sheets[s[0]], s[1], s[2], s[3], s[4], mx - s[3] * f / 2, my - s[4] * f / 2, s[3] * f, s[4] * f);
  }
  // The same picture as an address for an <img> on the page.
  const PIC = {};
  function pic(name) {
    if (ICON[name]) return 'img/icons/' + name + '.webp'; if (PIC[name]) return PIC[name];
    const s = AT.sprites[name[0] === '@' ? name.slice(1) : 'i_' + name]; if (!s) return '';
    const c = document.createElement('canvas'), f = Math.min(1, 96 / Math.max(s[3], s[4])); c.width = Math.ceil(s[3] * f); c.height = Math.ceil(s[4] * f);
    c.getContext('2d').drawImage(AT.sheets[s[0]], s[1], s[2], s[3], s[4], 0, 0, c.width, c.height); return PIC[name] = c.toDataURL();
  }
  const img = (name, cls) => '<img class="' + (cls || 'pi') + '" src="' + pic(name) + '" alt="">';
  const ARROW = '<svg class="pa" viewBox="0 0 24 24"><path d="M4 12h13M12 6l6 6-6 6"/></svg>';

  // ------------------------------------------------------------------------------------------------ save
  const KEY = 'bushelby.save.v1', OLD_SHOP = ['sh_milk', 'sh_egg', 'cashier', 'sh_cheese', 'stocker', 'sh_honey', 'deep', 'sh_pie', 'stocker2'];
  const STATS = ['picked', 'stocked', 'shaken', 'juice', 'feed', 'trucked', 'loads', 'baked', 'served', 'orders', 'walked', 'csold'];
  function fresh() {
    const s = { v: 1, v2: 1, coins: 0, cap: 0, spd: 0, place: 'garden', mute: false, hint: 0, hint2: 0, sold: 0, earned: 0, time: 0, fin: false, stack: [], places: {},
      rep: { cap: 0, spd: 0, help: 0, price: 0 }, order: null, olv: 0, stats: {}, cups: {}, shown: {}, seen: {} };
    for (const k in PLACES) s.places[k] = { done: [], paid: {}, pile: 0, stock: k === 'shop' ? {} : [], x: {} };
    for (const k of STATS) s.stats[k] = 0;
    return s;
  }
  // Copies what is usable out of a stored save, field by field, so an older or damaged save keeps what it can.
  // A save from before the green existed (no v2) keeps its pads; if it had opened the grocery the garden counts as
  // beaten, and if it had bought the whole grocery that counts as beaten too.
  function sanitize(o) {
    const s = fresh(); if (!o || typeof o !== 'object') return s;
    const int = (v, a, b, d) => { v = Math.floor(+v); return isFinite(v) ? clamp(v, a, b) : d; };
    s.coins = int(o.coins, 0, 1e12, 0); s.cap = int(o.cap, 0, CAPS.length - 1, 0); s.spd = int(o.spd, 0, SPEEDS.length - 1, 0);
    s.place = PLACES[o.place] ? o.place : 'garden'; s.mute = !!o.mute; s.hint = int(o.hint, 0, 9, 0); s.hint2 = int(o.hint2, 0, 9, 0);
    s.sold = int(o.sold, 0, 1e12, 0); s.earned = int(o.earned, 0, 1e12, 0); s.time = int(o.time, 0, 1e9, 0); s.fin = !!o.fin;
    for (const p in PLACES) {
      const a = o.places && o.places[p], b = s.places[p]; if (!a || typeof a !== 'object') continue;
      const ids = PLACES[p].unlocks.map(u => u.id), all = ids.concat((PLACES[p].repeat || []).map(u => u.id));
      if (Array.isArray(a.done)) b.done = ids.filter(i => a.done.includes(i));
      if (a.paid && typeof a.paid === 'object') for (const i of all) if (a.paid[i] > 0) b.paid[i] = int(a.paid[i], 0, 1e12, 0);
      b.pile = int(a.pile, 0, 1e9, 0);
      if (p === 'shop') { if (a.stock && typeof a.stock === 'object') for (const k in GOODS) if (a.stock[k] > 0) b.stock[k] = int(a.stock[k], 0, 20, 0); }
      else if (Array.isArray(a.stock)) b.stock = a.stock.filter(x => GOODS[x]).slice(0, 40);
      if (a.x && typeof a.x === 'object') b.x = a.x;
    }
    if (!o.v2) {
      const og = o.places && o.places.garden && o.places.garden.done, os = o.places && o.places.shop && o.places.shop.done;
      if (Array.isArray(og) && og.includes('shop') && !s.places.garden.done.includes('g_mill')) s.places.garden.done.push('g_mill');
      if (Array.isArray(os) && OLD_SHOP.every(i => os.includes(i)) && !s.places.shop.done.includes('s_scales')) { s.places.shop.done.push('s_scales'); if (!s.places.garden.done.includes('g_mill')) s.places.garden.done.push('g_mill'); }
      s.fin = false;
    }
    if (o.rep && typeof o.rep === 'object') for (const k in s.rep) s.rep[k] = int(o.rep[k], 0, 999, 0);
    if (o.stats && typeof o.stats === 'object') for (const k of STATS) s.stats[k] = int(o.stats[k], 0, 1e12, 0);
    if (o.cups && typeof o.cups === 'object') for (const c of CUPS) s.cups[c.id] = int(o.cups[c.id], 0, 3, 0);
    for (const f of ['shown', 'seen']) if (o[f] && typeof o[f] === 'object') for (const k in PLACES) if (o[f][k]) s[f][k] = 1;
    s.olv = int(o.olv, 0, 1e6, 0);
    if (o.order && typeof o.order === 'object' && o.order.need && typeof o.order.need === 'object') {
      const od = { need: {}, got: {} }; for (const k in GOODS) if (o.order.need[k] > 0) { od.need[k] = int(o.order.need[k], 1, 99, 1); od.got[k] = int(o.order.got && o.order.got[k], 0, od.need[k], 0); }
      if (Object.keys(od.need).length) s.order = od;
    }
    if (Array.isArray(o.stack)) s.stack = o.stack.filter(x => GOODS[x]).slice(0, 60);
    return s;
  }
  let S = fresh();
  function load() { try { S = sanitize(JSON.parse(localStorage.getItem(KEY) || 'null')); } catch (e) { S = fresh(); } }
  function save() {
    if (!W) return;
    S.stack = player.stack.map(i => i.g);
    for (const p in W) {
      const P = W[p], sp = S.places[p], x = sp.x = {}; sp.pile = Math.floor(P.pile.n);
      if (P.counter) sp.stock = P.counter.stock.slice(); if (P.shelves) { sp.stock = {}; for (const s of P.shelves) if (s.stock) sp.stock[s.good] = s.stock; }
      if (P.beds) x.beds = P.beds.map(b => b.plants.map(q => Math.min(99, Math.round(q.t))));
      if (P.trees) x.trees = P.trees.map(t => t.n);
      if (P.makers) { x.mk = {}; for (const m of P.makers) x.mk[m.def.id] = { s: m.stock, o: m.out }; }
      if (P.truck) x.load = P.truck.load.slice();
    }
    try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* private mode or full: the game goes on unsaved */ }
  }

  // ------------------------------------------------------------------------------------------------ what is owned
  let DONE = new Set();
  function reDone() { DONE = new Set(); for (const k in S.places) for (const id of S.places[k].done) DONE.add(id); }
  const own = id => !id || DONE.has(id);
  const beaten = k => DONE.has(PLACES[k].goal.id);
  const isOpen = k => { const i = AREAS.indexOf(k); return i <= 0 || (beaten(AREAS[i - 1]) && !!S.shown[AREAS[i - 1]]); };
  const capNow = () => CAPS[S.cap] + S.rep.cap, speedNow = () => SPEEDS[S.spd] * (1 + .025 * S.rep.spd), helpSpeed = () => 3.4 * (1 + .04 * S.rep.help), price = () => 1 + .05 * S.rep.price;
  const costOf = u => u.rep ? Math.round(u.cost * Math.pow(u.mult, S.rep[u.rep]) / 50) * 50 : u.cost;
  const padsBought = () => { let n = 0; for (const k in S.places) n += S.places[k].done.length; return n; };
  const stat = k => k === 'earned' ? S.earned : k === 'pads' ? padsBought() : k === 'ups' ? S.rep.cap + S.rep.spd + S.rep.help + S.rep.price : S.stats[k] || 0;

  // ------------------------------------------------------------------------------------------------ sound
  let AC = null, quiet = false, NOISE = null;
  function audio() { if (!AC) { try { AC = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { AC = null; } } if (AC && AC.state === 'suspended') AC.resume().catch(() => { }); }
  function tone(f, dur, type, vol, slide, delay) {
    if (!AC || S.mute || quiet || AC.state !== 'running') return;
    const t = AC.currentTime + (delay || 0), o = AC.createOscillator(), v = AC.createGain();
    o.type = type || 'sine'; o.frequency.setValueAtTime(f, t); if (slide) o.frequency.exponentialRampToValueAtTime(f * slide, t + dur);
    v.gain.setValueAtTime(0, t); v.gain.linearRampToValueAtTime(vol || .12, t + .008); v.gain.exponentialRampToValueAtTime(.0008, t + dur);
    o.connect(v); v.connect(AC.destination); o.start(t); o.stop(t + dur + .02);
  }
  function hiss(f, dur, vol, delay) {                         // a short band of noise: leaves, wheels
    if (!AC || S.mute || quiet || AC.state !== 'running') return;
    if (!NOISE) { NOISE = AC.createBuffer(1, AC.sampleRate * .5, AC.sampleRate); const d = NOISE.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
    const t = AC.currentTime + (delay || 0), n = AC.createBufferSource(), b = AC.createBiquadFilter(), v = AC.createGain(); n.buffer = NOISE; b.type = 'bandpass'; b.frequency.value = f; b.Q.value = 1.2;
    v.gain.setValueAtTime(0, t); v.gain.linearRampToValueAtTime(vol, t + .02); v.gain.exponentialRampToValueAtTime(.0008, t + dur); n.connect(b); b.connect(v); v.connect(AC.destination); n.start(t); n.stop(t + dur + .02);
  }
  const SCALE = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24];
  const note = n => 440 * Math.pow(2, n / 12);
  let combo = 0, comboT = 0;
  const SFX = {
    pick() { combo = comboT > 0 ? Math.min(combo + 1, 10) : 0; comboT = .5; tone(note(SCALE[combo] + 3), .09, 'triangle', .13, 1.02); },
    put() { tone(note(-2 + Math.random() * 2), .07, 'sine', .12, .8); },
    serve() { tone(note(10), .05, 'triangle', .07, 1.2); },
    coin() { tone(note(19 + Math.random() * 3), .09, 'square', .035, 1.01); tone(note(26), .12, 'sine', .05, 1, .03); },
    pay(p) { tone(note(7 + p * 12), .04, 'triangle', .06); },
    unlock() { [3, 7, 10, 15].forEach((n, i) => tone(note(n), .22, 'triangle', .12, 1, i * .08)); tone(note(15), .5, 'sine', .08, 1, .32); },
    beat() { [3, 7, 10, 15, 19, 22, 27].forEach((n, i) => tone(note(n), .3, 'triangle', .12, 1, i * .1)); [15, 19, 22].forEach(n => tone(note(n), .9, 'sine', .07, 1, .75)); },
    cup() { [10, 14, 17, 22].forEach((n, i) => tone(note(n), .18, 'square', .04, 1, i * .07)); tone(note(22), .5, 'sine', .08, 1, .28); },
    door() { tone(300, .25, 'sine', .08, 1.8); },
    full() { tone(200, .12, 'sine', .08, .8); },
    shake() { hiss(2600, .28, .12); hiss(1700, .2, .08, .09); },
    drop() { tone(150 + Math.random() * 50, .07, 'sine', .1, .6); },
    ding() { tone(note(24), .35, 'sine', .08); tone(note(31), .5, 'sine', .04, 1, .02); },
    cluck() { tone(620, .05, 'square', .03, 1.5); tone(540, .07, 'square', .03, .8, .07); },
    moo() { tone(150, .5, 'sawtooth', .04, .75); },
    baa() { tone(380, .12, 'sawtooth', .03, .92); tone(360, .2, 'sawtooth', .03, .9, .12); },
    truck() { hiss(160, .9, .2); tone(70, .8, 'sawtooth', .05, 1.6); tone(392, .16, 'square', .04, 1, .1); tone(392, .22, 'square', .04, 1, .32); },
    order() { [7, 12, 16, 19, 24].forEach((n, i) => tone(note(n), .2, 'triangle', .11, 1, i * .07)); }
  };

  // ------------------------------------------------------------------------------------------------ building the world
  // W[place] holds everything that moves or changes in a place; the fixed description stays in PLACES[place].
  let W = null, player = null, cur = null;
  const STEP = .2;                    // height of one carried thing in a stack
  const R_BODY = .3, FX = [], FLY = [], TXT = [];
  function mkActor(who, x, y, cap, speed) { return { who, x, y, dir: 1, moving: false, dist: 0, vx: 0, vy: 0, swx: 0, swy: 0, stack: [], cap, speed, pickT: 0, putT: 0, alpha: 1, stepT: 0 }; }
  function build() {
    reDone(); W = {};
    for (const key in PLACES) {
      const D = PLACES[key], sp = S.places[key], x = sp.x || {}, P = W[key] = { key, def: D, t: 0, customers: [], helpers: [], pile: { x: D.tray[0], y: D.tray[1], n: sp.pile, show: sp.pile }, custT: 1, serveT: 0, pads: [], nav: null, fields: {}, fx: {}, loose: [], feedT: 0 };
      if (D.beds) P.beds = D.beds.map((b, i) => ({ def: b, plants: [0, 1, 2, 3, 4, 5].map(j => ({ x: b.x + (j % 3 - 1) * .75, y: b.y + (j < 3 ? -.4 : .4), t: x.beds && x.beds[i] && x.beds[i][j] >= 0 ? +x.beds[i][j] || 0 : 999, pop: 0, shake: 0 })), born: -9 }));
      if (D.counter) P.counter = { def: D.counter, stock: Array.isArray(sp.stock) ? sp.stock.slice(0, 40) : [], incoming: 0 };
      if (D.shelves) P.shelves = D.shelves.map(s => ({ def: s, good: s.good, stock: Math.min(sp.stock[s.good] || 0, 10), incoming: 0, born: -9, ax: s.x, ay: s.y + .95 }));
      if (D.pallets) P.pallets = D.pallets.map(p => ({ def: p, good: p.good, n: p.cap, t: 0 }));
      if (D.trees) P.trees = D.trees.map((t, i) => ({ def: t, x: t.x, y: t.y, n: x.trees && x.trees[i] >= 0 ? clamp(+x.trees[i] || 0, 0, 8) : 5, t: 0, shake: 0, wob: 0, born: -9 }));
      if (D.makers) P.makers = D.makers.map(m => {
        const o = { def: m, stock: {}, inc: {}, out: 0, prog: 0, busy: false, born: -9, ax: m.x, ay: m.y + (m.kind === 'pen' ? -.95 : .98), animals: [] }, sv = x.mk && x.mk[m.id];
        for (const k in m.in) { o.stock[k] = sv && sv.s ? clamp(+sv.s[k] || 0, 0, 40) : 0; o.inc[k] = 0; } o.out = sv ? clamp(+sv.o || 0, 0, 12) : 0;
        if (m.kind === 'pen') { o.out = 0; for (let i = 0; i < 5; i++) o.animals.push({ x: lerp(m.rect[0] + .6, m.rect[2] - .6, Math.random()), y: lerp(m.rect[1] + .9, m.rect[3] - .5, Math.random()), dir: i % 4, t: Math.random() * 3, tx: 0, ty: 0, go: false, dist: 0, pop: 0 }); }
        return o;
      });
      if (D.truck) P.truck = { def: D.truck, load: Array.isArray(x.load) ? x.load.filter(q => D.truck.goods.includes(q)).slice(0, D.truck.cap) : [], inc: 0, st: 'park', x: D.truck.x, t: 0 };
      if (D.van) P.van = { def: D.van, inc: 0, st: 'park', x: D.van.x, t: 0 };
      if (D.tables) P.tables = D.tables.map(t => ({ def: t, x: t.x, y: t.y, cust: null, plate: null, inc: 0, born: -9 }));
    }
    for (const key in W) refresh(W[key]);
    { const i = AREAS.indexOf(S.place); if (!PLACES[S.place] || (i > 0 && !beaten(AREAS[i - 1]))) S.place = 'garden'; }
    cur = W[S.place]; player = mkActor('hand', cur.def.start[0], cur.def.start[1], capNow(), speedNow());
    player.stack = S.stack.slice(0, capNow()).map(gd => ({ g: gd, t: 1 }));
    cam.x = MX(player.x, player.y); cam.y = MY(player.x, player.y); S.seen[S.place] = 1;
  }
  // What a pad may do: 0 hidden, 1 shown but locked (the landmark before enough pads are bought), 2 open.
  function padState(P, u) {
    if (u.rep) return own(u.req) && S.rep[u.rep] < u.max ? 2 : 0;
    if (DONE.has(u.id) || !own(u.req) || (u.after && ![].concat(u.after).every(own))) return 0;
    const n = S.places[P.key].done.length;
    if (u.mark) return n >= P.def.goal.need ? 2 : 1;
    return u.min && n < u.min ? 0 : 2;
  }
  // FX: what the unlocks' `fx` change. Multiplied together: grow, treeT, penT, ovenT, truckT, pay, troughCap. The rest replace.
  const MULS = { grow: 1, treeT: 1, penT: 1, ovenT: 1, truckT: 1, pay: 1, troughCap: 1 };
  // Called after every unlock: which things exist, what is solid, who works here, which pads show.
  function refresh(P) {
    const D = P.def, sol = P.solids = [], fx = P.fx = {};
    for (const u of D.unlocks) if (u.fx && DONE.has(u.id)) for (const k in u.fx) { if (k === 'capLv') S.cap = Math.max(S.cap, u.fx[k]); else if (k === 'spdLv') S.spd = Math.max(S.spd, u.fx[k]); else fx[k] = MULS[k] && fx[k] ? fx[k] * u.fx[k] : u.fx[k]; }
    P.grow = fx.grow || 1;
    for (const p of D.props) if (p[3] && p[3].solid && own(p[3].need)) { const s = p[3].solid; sol.push([p[1] + s[0], p[2] + s[1], p[1] + s[2], p[2] + s[3]]); }
    if (P.shelves) for (const s of P.shelves) { s.on = own(s.def.need); s.cap = fx.shelfCap || s.def.cap; if (s.on) sol.push([s.def.x - .92, s.def.y - .34, s.def.x + .92, s.def.y + .34]); }
    if (P.pallets) for (const p of P.pallets) { p.on = own(p.def.need); if (p.on) sol.push([p.def.x - .55, p.def.y - .55, p.def.x + .55, p.def.y + .55]); }
    if (D.till) sol.push([D.till.x - .85, D.till.y - .32, D.till.x + .85, D.till.y + .32]);
    if (P.beds) for (const b of P.beds) b.on = own(b.def.need);
    if (P.trees) for (const t of P.trees) { t.on = own(t.def.need); if (t.on) sol.push([t.x - .26, t.y - .26, t.x + .26, t.y + .26]); }
    if (P.makers) for (const m of P.makers) { m.on = own(m.def.need); if (m.on) { const s = m.def.solid; sol.push([m.def.x + s[0], m.def.y + s[1], m.def.x + s[2], m.def.y + s[3]]); } }
    if (P.tables) for (const t of P.tables) { t.on = own(t.def.need); if (t.on) sol.push([t.x - .4, t.y - .4, t.x + .4, t.y + .4]); }
    for (const w of D.water || []) {                         // a brook is solid except where an owned bridge crosses it
      let y = w[1]; for (const b of (D.bridges || []).filter(b => own(b.id)).sort((a, b) => a.y0 - b.y0)) { sol.push([w[0], y, w[2], b.y0]); y = b.y1; } sol.push([w[0], y, w[2], w[3]]);
    }
    P.nav = null; P.fields = {};
    for (const st of D.staff || []) if (own(st.id) && !P.helpers.some(h => h.id === st.id)) {
      const post = st.job === 'keeper' ? D.counter.keeper : st.job === 'cashier' ? D.till.cashier : st.job === 'porter' ? D.doors[0].land : D.idle || D.start;
      const h = mkActor('help', post[0], post[1], st.job === 'picker' || st.job === 'gather' ? 6 : st.job === 'porter' ? 12 : 4, 3.4); h.id = st.id; h.job = st.job; h.k = st.k || 0; h.post = [post[0] + (st.k || 0) * .9, post[1] + (st.job === 'waiter' ? (st.k || 0) : 0)]; h.dir = 6; h.st = 'idle'; h.born = P.t; h.t = 0; P.helpers.push(h);
    }
    const list = D.unlocks.concat(D.repeat || []);
    P.pads = list.map(u => { const st = padState(P, u); if (!st) return null;
      const old = P.pads.find(p => p.u === u); if (old) { old.locked = st === 1; return old; }
      let x = u.x, y = u.y;
      if (u.at) { const b = (D.beds || []).find(b => b.id === u.at), s = (D.shelves || []).find(s => s.id === u.at), t = (D.trees || []).find(t => t.id === u.at), m = (D.makers || []).find(m => m.id === u.at), tb = (D.tables || []).find(t => t.id === u.at); if (b) { x = b.x; y = b.y; } if (s) { x = s.x; y = s.y + 1.35; } if (t) { x = t.x; y = t.y; } if (m) { x = m.x; y = m.y + 1.4; } if (tb) { x = tb.x; y = tb.y; } }
      return { u, x, y, armed: false, t: 0, acc: 0, born: P.t, flyT: 0, locked: st === 1 };
    }).filter(Boolean);
  }
  function refreshAll() { reDone(); for (const k in W) refresh(W[k]); }
  function staffed(P) {
    const z = P.counter ? P.def.counter.zone : P.def.till.zone, job = P.counter ? 'keeper' : 'cashier';
    return (P === cur && player.x > z[0] && player.x < z[2] && player.y > z[1] && player.y < z[3]) || P.helpers.some(h => h.job === job);
  }

  // ------------------------------------------------------------------------------------------------ finding a way
  // A coarse grid over the walkable rectangle; a distance field per destination, kept until something is unlocked.
  const CS = .4;
  function nav(P) {
    if (P.nav) return P.nav; const b = P.def.bounds, x0 = b[0] - .2, y0 = b[1] - .2, nx = Math.ceil((b[2] - b[0] + .4) / CS), ny = Math.ceil((b[3] - b[1] + .4) / CS), blk = new Uint8Array(nx * ny);
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      const x = x0 + (i + .5) * CS, y = y0 + (j + .5) * CS; let bad = x < b[0] || x > b[2] || y < b[1] || y > b[3];
      for (const s of P.solids) if (x > s[0] - .3 && x < s[2] + .3 && y > s[1] - .3 && y < s[3] + .3) { bad = true; break; }
      blk[j * nx + i] = bad ? 1 : 0;
    }
    return P.nav = { x0, y0, nx, ny, blk };
  }
  function cellOf(N, x, y) { return clamp(Math.floor((y - N.y0) / CS), 0, N.ny - 1) * N.nx + clamp(Math.floor((x - N.x0) / CS), 0, N.nx - 1); }
  function freeCell(N, c) {
    if (!N.blk[c]) return c; const ci = c % N.nx, cj = (c - ci) / N.nx; let best = -1, bd = 1e9;
    for (let j = 0; j < N.ny; j++) for (let i = 0; i < N.nx; i++) if (!N.blk[j * N.nx + i]) { const d = (i - ci) * (i - ci) + (j - cj) * (j - cj); if (d < bd) { bd = d; best = j * N.nx + i; } }
    return best;
  }
  function field(P, tx, ty) {
    const N = nav(P), t = freeCell(N, cellOf(N, tx, ty)); if (P.fields[t]) return P.fields[t];
    const F = new Uint16Array(N.nx * N.ny).fill(65535); F[t] = 0; const q = [t];
    for (let h = 0; h < q.length; h++) {                     // breadth-first with 10/14 costs; cells may be improved more than once
      const c = q[h], ci = c % N.nx, cj = (c - ci) / N.nx, d = F[c];
      for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
        if (!di && !dj) continue; const i = ci + di, j = cj + dj; if (i < 0 || j < 0 || i >= N.nx || j >= N.ny) continue; const n = j * N.nx + i;
        if (N.blk[n] || (di && dj && (N.blk[cj * N.nx + i] || N.blk[j * N.nx + ci]))) continue;
        const nd = d + (di && dj ? 14 : 10); if (nd < F[n]) { F[n] = nd; q.push(n); }
      }
    }
    P.fieldN = (P.fieldN || 0) + 1; if (P.fieldN > 400) { P.fields = {}; P.fieldN = 0; }      // moving targets (rolling fruit) would fill the memory
    return P.fields[t] = F;
  }
  function clear(N, x0, y0, x1, y1) {
    const L = hyp(x1 - x0, y1 - y0), n = Math.ceil(L / .15);
    for (let i = 1; i <= n; i++) { const t = i / n; if (N.blk[cellOf(N, lerp(x0, x1, t), lerp(y0, y1, t))]) return false; }
    return true;
  }
  // Moves actor a towards (tx, ty) round the solids; true once it is there.
  function walkTo(P, a, tx, ty, dt, direct) {
    let ax = tx, ay = ty; const dd = hyp(tx - a.x, ty - a.y);
    if (dd < .08) { a.moving = false; a.vx = a.vy = 0; return true; }
    if (!direct) {
      const N = nav(P);
      if (!clear(N, a.x, a.y, tx, ty)) {
        const F = field(P, tx, ty); let c = freeCell(N, cellOf(N, a.x, a.y));
        if (F[c] === 0 && N.blk[cellOf(N, tx, ty)]) { a.moving = false; a.vx = a.vy = 0; return true; }      // as near as one can get to a blocked spot
        for (let k = 0; k < 7; k++) {
          const ci = c % N.nx, cj = (c - ci) / N.nx; let best = c, bd = F[c];
          for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
            const i = ci + di, j = cj + dj; if (i < 0 || j < 0 || i >= N.nx || j >= N.ny) continue; const n = j * N.nx + i;
            if (N.blk[n] || (di && dj && (N.blk[cj * N.nx + i] || N.blk[j * N.nx + ci]))) continue;
            if (F[n] < bd) { bd = F[n]; best = n; }
          }
          if (best === c) break;
          const bx = N.x0 + (best % N.nx + .5) * CS, by = N.y0 + (Math.floor(best / N.nx) + .5) * CS;
          if (k > 0 && !clear(N, a.x, a.y, bx, by)) break;
          c = best; ax = bx; ay = by;
        }
      }
    }
    const d = hyp(ax - a.x, ay - a.y) || 1, st = Math.min(a.speed * dt, d); a.vx = (ax - a.x) / d * a.speed; a.vy = (ay - a.y) / d * a.speed;
    a.x += (ax - a.x) / d * st; a.y += (ay - a.y) / d * st; a.dist += st; a.moving = true; face(a, a.vx, a.vy, dt);
    return false;
  }
  function face(a, vx, vy, dt) {
    const want = ((Math.round(Math.atan2(vy, vx) / (PI / 4)) % 8) + 8) % 8;
    if (want === a.dir) { a.turnT = 0; return; }
    a.turnT = (a.turnT || 0) + (dt || .016); if (a.turnT > .05) { a.dir = want; a.turnT = 0; }       // a short hold stops flicker between two directions
  }

  // ------------------------------------------------------------------------------------------------ carrying
  function stackPos(a, i, n) {
    const c = DIRX[a.dir], s = DIRY[a.dir], front = a.who !== 'hand' && a.who !== 'help', col = Math.floor(i / 10), row = i % 10, cols = Math.ceil(n / 10);
    const off = (front ? .25 : -.27) - (front ? 0 : (col >> 1) * .36), side = cols > 1 ? (col & 1 ? -.19 : .19) : 0, k = Math.pow((row + 1) / 10, 1.4);
    const bob = a.moving ? Math.abs(Math.sin(a.dist / 1.3 * TAU)) * .03 : 0;
    return [a.x + c * off - s * side + a.swx * k, a.y + s * off + c * side + a.swy * k, (front ? .5 : .7) + row * STEP + bob];
  }
  function flyTo(P, sprite, from, to, dur, arc, done) { FLY.push({ P, sprite, from, to, t: 0, dur, arc, done }); }   // P: the place it is seen in
  function take(a, gd, from) { a.stack.push({ g: gd, t: 0, from }); }       // a thing leaves `from` [x, y, z] and lands on a's stack
  const count = (a, gd) => { let n = 0; for (const i of a.stack) if (i.g === gd) n++; return n; };
  const inKey = (m, gd) => m.def.in[gd] != null ? gd : m.def.in.fruit && FRUIT.includes(gd) ? 'fruit' : null;
  const inCap = (P, m) => Math.round(m.def.cap * (m.def.kind === 'pen' ? P.fx.troughCap || 1 : 1));
  const room = (P, m, k) => inCap(P, m) - m.stock[k] - m.inc[k];
  const outPos = m => [m.def.x + m.def.o[0], m.def.y + m.def.o[1], m.def.o[2]];
  const orderLeft = gd => S.order && S.order.need[gd] ? S.order.need[gd] - S.order.got[gd] : 0;
  // Picks one thing if a source is in reach. only: a good the carrier is after (helpers), or null.
  function tryPick(P, a, dt, only, limit) {
    a.pickT -= dt; if (a.pickT > 0 || a.stack.length >= (limit || a.cap)) return false;
    if (P.beds) for (const b of P.beds) {
      if (!b.on || Math.abs(a.x - b.def.x) > 2 || Math.abs(a.y - b.def.y) > 1.7) continue;
      for (const p of b.plants) if (p.t >= GOODS[b.def.good].t * P.grow && hyp(p.x - a.x, p.y - a.y) < .62) {
        p.t = 0; p.pop = 1; take(a, b.def.good, [p.x, p.y, .3]); a.pickT = .07; S.stats.picked++; if (P === cur) { puff(p.x, p.y, '#8fd04a', 5); if (a === player) SFX.pick(); } return true;
      }
    }
    if (P.pallets) for (const p of P.pallets) {
      if (!p.on || p.n < 1 || (only && only !== p.good) || hyp(p.def.x - a.x, p.def.y - a.y) > 1.3) continue;
      if (a === player && !wanted(P, p.good)) continue;
      p.n--; take(a, p.good, [p.def.x, p.def.y, .2 + p.n * .1]); a.pickT = .11; if (P === cur && a === player) SFX.pick(); return true;
    }
    for (let i = P.loose.length - 1; i >= 0; i--) {
      const o = P.loose[i]; if (o.z > .5 || (only && only !== o.g) || hyp(o.x - a.x, o.y - a.y) > (a === player ? .72 : 1.2)) continue;
      P.loose.splice(i, 1); take(a, o.g, [o.x, o.y, o.z + .1]); a.pickT = .06; if (P === cur && a === player) SFX.pick(); return true;
    }
    if (P.makers) for (const m of P.makers) {
      if (!m.on || m.def.kind === 'pen' || m.out < 1 || (only && only !== m.def.out) || hyp(m.ax - a.x, m.ay - a.y) > 1.15) continue;
      if (a === player && inKey(m, m.def.out) && P.tables && !P.tables.some(t => t.cust && t.cust.st === 'wait' && t.cust.want === m.def.out) && orderLeft(m.def.out) <= count(a, m.def.out)) continue;     // the cooler keeps its bottles till somebody wants one
      m.out--; const q = outPos(m); take(a, m.def.out, [q[0], q[1], q[2] + m.out * .08]); a.pickT = .12; if (P === cur && a === player) SFX.pick(); return true;
    }
    return false;
  }
  // The player takes a crate only if its shelf still has room for it (counting what is already on the way), or the order van wants it.
  function wanted(P, gd) { const s = P.shelves.find(s => s.good === gd), n = count(player, gd); return (s && s.on && s.stock + s.incoming + n < s.cap) || orderLeft(gd) > n; }
  function tryPut(P, a, dt) {
    a.putT -= dt; if (a.putT > 0 || !a.stack.length) return false;
    const st = a.stack, top = st.length - 1;
    const find = ok => { for (let i = top; i >= 0; i--) if (st[i].t >= 1 && ok(st[i].g)) return i; return -1; };
    const send = (k, to, dur, done) => { const it = st[k], from = stackPos(a, k, st.length); st.splice(k, 1); flyTo(P, 'i_' + it.g, from, to, dur, .65, done); return it.g; };
    if (P.makers) for (const m of P.makers) {
      if (!m.on || hyp(m.ax - a.x, m.ay - a.y) > (m.def.kind === 'pen' ? 1.5 : 1.15)) continue;
      const k = find(gd => { const key = inKey(m, gd); return key && room(P, m, key) > 0; }); if (k < 0) continue;
      const key = inKey(m, st[k].g); m.inc[key]++; send(k, [m.def.x, m.def.y, m.def.kind === 'pen' ? .3 : .7], .26, () => { m.inc[key]--; m.stock[key]++; if (m.def.kind === 'pen') S.stats.feed++; if (P === cur) SFX.put(); }); a.putT = .09; return true;
    }
    if (P.tables) for (const t of P.tables) {
      const c = t.cust; if (!t.on || !c || c.st !== 'wait' || t.inc || hyp(t.x - a.x, t.y - a.y) > 1.35) continue;
      const k = find(gd => gd === c.want); if (k < 0) continue;
      t.inc = 1; const gd = send(k, [t.x, t.y, .86], .26, () => { t.inc = 0; t.plate = gd; if (c.st === 'wait') { c.st = 'eat'; c.eatT = 2.4; } if (P === cur) SFX.serve(); }); a.putT = .12; return true;
    }
    const T = P.truck;
    if (T && T.st === 'park' && inZone(a, T.def.zone) && T.load.length + T.inc < truckCap(P)) {
      const k = find(gd => T.def.goods.includes(gd));
      if (k >= 0) { T.inc++; const n = T.load.length + T.inc - 1, gd = send(k, truckSlot(T, n), .28, () => { T.inc--; T.load.push(gd); if (P === cur) SFX.put(); }); a.putT = .08; return true; }
    }
    const V = P.van;
    if (V && S.order && V.st === 'park' && own(V.def.need) && inZone(a, V.def.zone)) {
      const k = find(gd => orderLeft(gd) - (V.incg && V.incg[gd] || 0) > 0);
      if (k >= 0) { V.incg = V.incg || {}; const gd = st[k].g; V.incg[gd] = (V.incg[gd] || 0) + 1; V.inc++; send(k, [V.x - .6, V.def.y, .8], .3, () => { V.inc--; V.incg[gd]--; if (S.order && S.order.need[gd]) S.order.got[gd] = Math.min(S.order.need[gd], S.order.got[gd] + 1); if (P === cur) SFX.put(); }); a.putT = .08; return true; }
    }
    if (P.counter) {
      const C = P.counter, cap = P.fx.stallCap || C.def.cap; if (!inZone(a, C.def.zone) || C.stock.length + C.incoming >= cap) return false;
      const k = top; if (st[k].t < 1) return false;
      C.incoming++; const n = C.stock.length + C.incoming - 1, gd = send(k, counterSlot(C, n), .26, () => { C.incoming--; C.stock.push(gd); if (P === cur) SFX.put(); }); a.putT = .08; return true;
    }
    if (P.shelves) for (const s of P.shelves) {
      if (!s.on || s.stock + s.incoming >= s.cap || hyp(s.ax - a.x, s.ay - a.y) > 1.05) continue;
      const k = find(gd => gd === s.good); if (k < 0) continue;
      s.incoming++; send(k, shelfSlot(s, s.stock + s.incoming - 1), .28, () => { s.incoming--; s.stock++; S.stats.stocked++; if (P === cur) SFX.put(); }); a.putT = .1; return true;
    }
    return false;
  }
  const inZone = (a, z) => a.x > z[0] && a.x < z[2] && a.y > z[1] && a.y < z[3];
  const truckCap = P => P.truck.def.cap;
  function counterSlot(C, n) { const k = n % 12, r = Math.floor(n / 12); return [C.def.x - 1.02 + (k % 6) * .5 + r * .12, C.def.y + (k < 6 ? -.14 : .16), .59 + r * .2]; }
  function shelfSlot(s, n) { const per = s.cap > 6 ? 5 : 3, tier = Math.floor(n / per) % 2, k = n % per; return [s.def.x + (k - (per - 1) / 2) * (per === 5 ? .34 : .56), s.def.y + .06, tier ? .68 : .22]; }
  function truckSlot(T, n) { const k = n % 8, r = Math.floor(n / 8); return [T.x - 1.4 + (k % 4) * .46, T.def.y + (k < 4 ? -.28 : .28), .6 + r * .2]; }

  // ------------------------------------------------------------------------------------------------ small effects
  function puff(x, y, col, n) { for (let i = 0; i < n; i++) FX.push({ x: x + (Math.random() - .5) * .3, y: y + (Math.random() - .5) * .3, z: .1 + Math.random() * .2, vx: (Math.random() - .5) * 1.2, vy: (Math.random() - .5) * 1.2, vz: .8 + Math.random() * 1.4, t: 0, life: .45 + Math.random() * .2, col, r: 2 + Math.random() * 2 }); }
  function dust(a) { FX.push({ x: a.x - DIRX[a.dir] * .12, y: a.y - DIRY[a.dir] * .12, z: .03, vx: -a.vx * .08, vy: -a.vy * .08, vz: .25, t: 0, life: .5, col: '#f3e6c0', r: 3.2, dust: 1 }); }
  function burst(x, y, big) { const C = ['#ffd23f', '#ff7fb0', '#4db8ff', '#fff8e6', '#8fd04a', '#ff9a3c'], n = big ? 90 : 36; for (let i = 0; i < n; i++) { const a = Math.random() * TAU, v = (1.5 + Math.random() * 2.5) * (big ? 1.5 : 1); FX.push({ x, y, z: .3, vx: Math.cos(a) * v, vy: Math.sin(a) * v, vz: 3 + Math.random() * (big ? 6 : 3.5), t: 0, life: .9 + Math.random() * (big ? 1.1 : .5), col: C[i % C.length], r: 2.4 + Math.random() * 2, conf: 1, grav: 9 }); } }
  function floatText(text, x, y, z, col) { TXT.push({ text, x, y, z, t: 0, col: col || '#fff8e6' }); }
  let toastT = 0;
  function toast(html, secs) { const e = $('toast'); e.innerHTML = html; e.classList.add('show'); toastT = secs || 3.5; }

  // ------------------------------------------------------------------------------------------------ the simulation
  const joy = { on: false, id: -1, ox: 0, oy: 0, x: 0, y: 0 }, keys = {};
  let auto = null, travel = null, doorT = 0, moved = 0, cupT = 0, doorArmed = true;
  function step(dt) {
    S.time += dt; comboT -= dt;
    for (const key in W) { if (key !== 'hub' && !isOpen(key) && key !== cur.key) continue; const P = W[key]; quiet = P !== cur; tickPlace(P, dt); }
    quiet = false;
    tickPlayer(dt);
    for (let i = FLY.length - 1; i >= 0; i--) { const f = FLY[i]; f.t += dt / f.dur; if (f.t >= 1) { FLY.splice(i, 1); if (f.done) f.done(); } }
    for (let i = FX.length - 1; i >= 0; i--) { const p = FX[i]; p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; if (p.grav) { p.vz -= p.grav * dt; if (p.z < 0) { p.z = 0; p.vz *= -.3; p.vx *= .5; p.vy *= .5; } } if (p.t > p.life) FX.splice(i, 1); }
    for (let i = TXT.length - 1; i >= 0; i--) { TXT[i].t += dt; if (TXT[i].t > 1.1) TXT.splice(i, 1); }
    cupT -= dt; if (cupT <= 0) { cupT = 1; cups(); }
  }
  function collide(P, nx, ny) {
    for (let it = 0; it < 2; it++) for (const s of P.solids) {
      const cx = clamp(nx, s[0], s[2]), cy = clamp(ny, s[1], s[3]), dx = nx - cx, dy = ny - cy, d2 = dx * dx + dy * dy;
      if (d2 >= R_BODY * R_BODY) continue;
      if (d2 > 1e-9) { const d = Math.sqrt(d2); nx = cx + dx / d * R_BODY; ny = cy + dy / d * R_BODY; }
      else { const l = nx - s[0], r = s[2] - nx, t = ny - s[1], bt = s[3] - ny, m = Math.min(l, r, t, bt); if (m === l) nx = s[0] - R_BODY; else if (m === r) nx = s[2] + R_BODY; else if (m === t) ny = s[1] - R_BODY; else ny = s[3] + R_BODY; }
    }
    const b = P.def.bounds; return [clamp(nx, b[0], b[2]), clamp(ny, b[1], b[3])];
  }
  function tickPlayer(dt) {
    const P = cur, a = player; a.cap = capNow(); a.speed = speedNow();
    let vx = 0, vy = 0, walked = false;
    if (travel) { travel.t += dt; if (travel.t >= .3 && !travel.done) { travel.done = true; enter(travel.to, travel.from); } if (travel.t >= .6) travel = null; }
    else if (auto && auto.nav) { const x0 = a.x, y0 = a.y; if (walkTo(P, a, auto.x, auto.y, dt)) auto = null; const st = hyp(a.x - x0, a.y - y0); moved += st; S.stats.walked += st; walked = true; }
    else if (auto) { const dx = auto.x - a.x, dy = auto.y - a.y, d = hyp(dx, dy); if (d < .12) auto = null; else { vx = dx / d; vy = dy / d; } }
    else {
      let sx = 0, sy = 0;
      if (joy.on) { sx = joy.x - joy.ox; sy = joy.y - joy.oy; const m = hyp(sx, sy), R = 46; if (m < 7) sx = sy = 0; else { const k = Math.min(1, m / R) / m; sx *= k; sy *= k; } }
      else { sx = (keys.ArrowRight || keys.d ? 1 : 0) - (keys.ArrowLeft || keys.a ? 1 : 0); sy = (keys.ArrowDown || keys.s ? 1 : 0) - (keys.ArrowUp || keys.w ? 1 : 0); }
      if (sx || sy) { const wx = sx / 32 + sy / 16, wy = sy / 16 - sx / 32, m = hyp(wx, wy), f = Math.min(1, hyp(sx, sy)); vx = wx / m * f; vy = wy / m * f; }
    }
    if (!walked) {
      const sp = a.speed; a.vx = vx * sp; a.vy = vy * sp; a.moving = hyp(vx, vy) > .05;
      if (a.moving) {
        const n = collide(P, a.x + a.vx * dt, a.y + a.vy * dt), st = hyp(n[0] - a.x, n[1] - a.y); a.dist += st; moved += st; S.stats.walked += st; a.x = n[0]; a.y = n[1]; face(a, a.vx, a.vy, dt);
        a.stepT -= dt; if (a.stepT <= 0 && st > .01) { a.stepT = .16; dust(a); }
      } else { const n = collide(P, a.x, a.y); a.x = n[0]; a.y = n[1]; }                       // something was built where one stands
    }
    sway(a, dt);
    if (travel) return;
    const was = a.stack.length;
    tryPick(P, a, dt); tryPut(P, a, dt);
    if (a.stack.length >= a.cap && was < a.cap) { floatText('Full', a.x, a.y, 1.6 + Math.min(a.cap, 10) * STEP, '#ffe08a'); SFX.full(); }
    // coins on the tray
    const pl = P.pile;
    if (pl.n >= 1 && hyp(pl.x - a.x, pl.y - a.y) < 1.05) {
      const n = Math.min(pl.n, Math.max(1, Math.ceil(pl.n * dt * 7))); pl.n -= n; S.coins += n; pl.got = (pl.got || 0) + n; pl.flyT = (pl.flyT || 0) - dt;
      if (pl.flyT <= 0) { pl.flyT = .045; flyTo(P, 'coin', [pl.x + (Math.random() - .5) * .5, pl.y + (Math.random() - .5) * .5, .15], () => [a.x, a.y, .8], .22, .9, null); SFX.coin(); }
      if (pl.n < 1) { floatText('+' + pl.got, a.x, a.y, 1.7, '#ffe08a'); pl.got = 0; bump('coins'); }
    }
    // pads
    for (const p of P.pads) {
      const onPad = Math.abs(a.x - p.x) < .62 && Math.abs(a.y - p.y) < .62;
      if (!onPad) { p.armed = true; p.t = 0; continue; }
      if (!p.armed || p.locked) continue;
      p.t += dt; if (p.t < .25 || S.coins < 1) continue;
      const sp2 = S.places[P.key], paid = sp2.paid[p.u.id] || 0, cost = costOf(p.u), left = cost - paid;
      p.acc += Math.max(24, cost / 1.4) * dt; const n = Math.min(Math.floor(p.acc), left, S.coins); if (n < 1) continue;
      p.acc -= n; S.coins -= n; sp2.paid[p.u.id] = paid + n; p.flyT -= dt;
      if (p.flyT <= 0) { p.flyT = .06; flyTo(P, 'coin', [a.x, a.y, .8], [p.x + (Math.random() - .5) * .4, p.y + (Math.random() - .5) * .4, .1], .22, .8, null); SFX.pay((paid + n) / cost); }
      if (paid + n >= cost) { unlock(P, p); break; }
    }
    // doorways
    let on = null; for (const d of P.def.doors) if (hyp(d.x - a.x, d.y - a.y) < .6 && (d.to === 'hub' || isOpen(d.to))) on = d;
    if (on) { doorT += dt; if (doorT > .4 && doorArmed) { travel = { t: 0, to: on.to, from: P.key }; doorT = 0; SFX.door(); } } else { doorT = 0; doorArmed = true; }
    hints();
  }
  function enter(key, from) {
    S.place = key; cur = W[key]; const d = cur.def.doors.find(d => d.to === from), st = d ? d.land : cur.def.start; player.x = st[0]; player.y = st[1]; player.dir = d && d.y < 3 ? 2 : 1; doorArmed = false; FX.length = 0;
    cam.x = MX(player.x, player.y); cam.y = MY(player.x, player.y); auto = null; S.seen[key] = 1; shownGoal = ''; save();
  }
  function sway(a, dt) { const tx = -a.vx * .045, ty = -a.vy * .045, k = 1 - Math.exp(-dt * 7); a.swx += (tx - a.swx) * k; a.swy += (ty - a.swy) * k; for (const it of a.stack) if (it.t < 1) it.t = Math.min(1, it.t + dt / .22); }
  function unlock(P, pad) {
    const u = pad.u, sp = S.places[P.key]; delete sp.paid[u.id];
    if (u.rep) { S.rep[u.rep]++; pad.armed = false; pad.t = 0; burst(pad.x, pad.y); SFX.unlock(); refreshAll(); save(); return; }
    sp.done.push(u.id); refreshAll();
    if (P.beds) for (const b of P.beds) if (b.def.need === u.id) { b.born = P.t; for (const pl of b.plants) pl.t = 0; }
    for (const k of ['shelves', 'trees', 'makers', 'tables']) if (P[k]) for (const s of P[k]) if (s.def.need === u.id) s.born = P.t;
    for (const o of P.def.props) if (o[3] && o[3].need === u.id) o[3].born = P.t;
    for (const h of P.helpers) if (h.id === u.id) h.born = P.t;
    shownGoal = '';
    if (u.mark) {
      burst(pad.x, pad.y, true); SFX.beat(); const i = AREAS.indexOf(P.key), nx = PLACES.hub.doors.find(d => d.to === AREAS[i + 1]);
      toast(img(u.icon, 'pb') + ARROW + img('@cup_3', 'pb') + (nx ? ARROW + img(nx.icon, 'pb') : ''), 7);
    } else { burst(pad.x, pad.y); SFX.unlock(); toast(img(u.icon) + '<span>' + u.n + '</span>'); }
    save();
  }

  function tickPlace(P, dt) {
    P.t += dt; const fx = P.fx;
    if (P.beds) for (const b of P.beds) if (b.on) for (const p of b.plants) { const T = GOODS[b.def.good].t * P.grow, was = stage(p.t, T); p.t += dt; if (stage(p.t, T) !== was) p.pop = .6; if (p.pop > 0) p.pop = Math.max(0, p.pop - dt * 3); }
    if (P.pallets) for (const p of P.pallets) if (p.on && p.n < p.def.cap) { p.t += dt; if (p.t >= p.def.every) { p.t = 0; p.n++; } }
    if (P.trees) tickTrees(P, dt);
    if (P.loose.length) tickLoose(P, dt);
    if (P.makers) tickMakers(P, dt);
    if (P.truck) tickTruck(P, P.truck, dt);
    if (P.van && own(P.van.def.need)) tickVan(P, P.van, dt);
    for (const h of P.helpers) { h.speed = helpSpeed(); JOBS[h.job](P, h, dt); sway(h, dt); }
    if (P.counter) tickStall(P, dt); else if (P.shelves) tickShop(P, dt); else if (P.tables) tickCafe(P, dt);
    if (P.key === 'hub') tickHub(P, dt);
    const pl = P.pile; pl.show += (pl.n - pl.show) * Math.min(1, dt * 10);
  }
  const stage = (t, T) => t >= T ? 3 : t >= T * .55 ? 2 : t >= T * .18 ? 1 : 0;

  // Trees: fruit grows one at a time; somebody standing against the trunk shakes it all down; it rolls downhill.
  function tickTrees(P, dt) {
    const max = P.fx.treeMax || 5, T = P.fx.treeT || 1;
    for (const t of P.trees) {
      if (!t.on) continue; if (t.wob > 0) t.wob = Math.max(0, t.wob - dt * 1.6);
      if (t.n < max) { t.t += dt; if (t.t >= t.def.t * T) { t.t = 0; t.n++; } }
      let near = P === cur && !travel && hyp(player.x - t.x, player.y - t.y) < 1.25 && (t.n >= 2 || (t.n && t.shake > 0));
      for (const h of P.helpers) if (h.job === 'shaker' && h.aim === t && hyp(h.x - t.x, h.y - t.y) < 1.3) near = near || t.n > 0;
      if (!near || !t.n || P.loose.length > 70) { t.shake = Math.max(0, t.shake - dt * 2); continue; }
      t.shake += dt / .5; t.wob = Math.max(t.wob, .5);
      if (P === cur && Math.floor(t.shake * 3) !== Math.floor((t.shake - dt / .5) * 3)) SFX.shake();
      if (t.shake < 1) continue;
      for (let i = 0; i < t.n; i++) { const a = Math.random() * TAU, v = .8 + Math.random() * 1.6, q = TREE_FRUIT[i % TREE_FRUIT.length]; P.loose.push({ g: t.def.good, x: t.x + q[0] * .8, y: t.y + q[1] * .8, z: q[2], vx: Math.cos(a) * v, vy: Math.sin(a) * v + .5, vz: Math.random() * 1.5, ox: t.x, oy: t.y, age: 0 }); }
      S.stats.shaken += t.n; t.n = 0; t.t = 0; t.shake = 0; t.wob = 1; if (P === cur) puff(t.x + .3, t.y + .3, '#6fbf3d', 10);
    }
  }
  const TREE_FRUIT = [[.6, .35, 2.0], [-.15, .8, 2.3], [.8, -.25, 2.4], [.25, .25, 2.85], [-.6, .65, 1.85], [.8, .55, 1.6], [.1, .95, 1.65], [.95, .1, 1.95]];
  function tickLoose(P, dt) {
    const b = P.def.bounds, slope = P.def.slope || 0, nets = P.fx.nets;
    for (const o of P.loose) {
      o.age += dt; if (o.rest) continue;
      if (o.z > 0 || o.vz > 0) { o.vz -= 12 * dt; o.z += o.vz * dt; if (o.z <= 0) { o.z = 0; if (o.vz < -2.5) { o.vz *= -.35; if (P === cur) SFX.drop(); } else o.vz = 0; } }
      else {
        const netted = nets && o.ox != null && hyp(o.x - o.ox, o.y - o.oy) < 1.45;
        if (slope && !netted && !o.flat) o.vy += slope * dt;
        const k = Math.exp(-(netted || o.flat ? 6 : 1.3) * dt); o.vx *= k; o.vy *= k;
        if ((netted || o.flat || !slope) && hyp(o.vx, o.vy) < .08) { o.rest = true; continue; }
      }
      let nx = o.x + o.vx * dt, ny = o.y + o.vy * dt;
      for (const s of P.solids) if (nx > s[0] - .15 && nx < s[2] + .15 && ny > s[1] - .15 && ny < s[3] + .15) {     // bounce off whatever is in the way
        if (o.x <= s[0] - .15 || o.x >= s[2] + .15) { o.vx *= -.4; nx = o.x; } else { o.vy *= -.3; ny = o.y; if (o.vy > -.2 && o.y < s[1]) { o.vx += (o.x < (s[0] + s[2]) / 2 ? -1 : 1) * .6 * dt; if (Math.abs(o.vy) < .05 && Math.abs(o.vx) < .05) o.rest = true; } }
      }
      if (nx < b[0] + .1 || nx > b[2] - .1) { o.vx *= -.4; nx = clamp(nx, b[0] + .1, b[2] - .1); }
      if (ny < b[1] + .1) { o.vy = Math.abs(o.vy) * .4; ny = b[1] + .1; }
      if (ny > b[3] - .15) { ny = b[3] - .15; o.vy = 0; if (Math.abs(o.vx) < .1) o.rest = true; }
      o.x = nx; o.y = ny;
    }
  }
  // Ovens, the press and the pens: take what the recipe asks from their stock, work, put out one thing.
  function tickMakers(P, dt) {
    const fx = P.fx;
    if (fx.selfFeed) { P.feedT += dt; if (P.feedT >= fx.selfFeed) { P.feedT = 0; for (const m of P.makers) if (m.on) { let best = null; for (const k in m.def.in) if (SELF[k] && room(P, m, k) > 0 && (!best || m.stock[k] < m.stock[best])) best = k; if (best) m.stock[best]++; } } }
    for (const m of P.makers) {
      if (!m.on) continue; const D = m.def, pen = D.kind === 'pen';
      if (pen) tickAnimals(P, m, dt);
      if (!m.busy) {
        if (pen ? P.loose.reduce((n, o) => n + (o.g === D.out ? 1 : 0), 0) >= D.max : m.out >= D.outCap) continue;
        let ok = true; for (const k in D.in) if (m.stock[k] < D.in[k]) ok = false; if (!ok) continue;
        for (const k in D.in) m.stock[k] -= D.in[k]; m.busy = true; m.prog = 0;
      }
      const n = pen ? fx[D.id] || D.count : 0; m.prog += dt / (D.time * (pen ? (fx.penT || 1) * 3 / n : D.id === 'cooler' ? 1 : fx.ovenT || 1));
      if (m.prog < 1) continue; m.busy = false; m.prog = 0;
      if (pen) { const an = m.animals[Math.floor(Math.random() * n)]; an.pop = 1; P.loose.push({ g: D.out, x: an.x - DIRX[an.dir * 2] * .3, y: an.y - DIRY[an.dir * 2] * .3, z: .25, vx: (Math.random() - .5) * .8, vy: (Math.random() - .5) * .8, vz: 2, flat: 1, age: 0 }); if (P === cur && Math.random() < .5) SFX[D.animal === 'hen' ? 'cluck' : D.animal === 'cow' ? 'moo' : 'baa'](); }
      else { m.out++; if (D.out === 'juice' && D.kind === 'press') S.stats.juice++; if (D.kind === 'oven' && D.id !== 'cooler') S.stats.baked++; if (P === cur) SFX.ding(); }
    }
  }
  const SELF = { wheat: 1, corn: 1, carrot: 1, egg: 1, milk: 1 };         // what a feed bin or a larder can supply by itself
  function tickAnimals(P, m, dt) {
    const r = m.def.rect, n = P.fx[m.def.id] || m.def.count, sp = m.def.animal === 'hen' ? 1.1 : .7;
    for (let i = 0; i < n; i++) {
      const a = m.animals[i]; if (a.pop > 0) a.pop = Math.max(0, a.pop - dt * 3);
      if (!a.go) { a.t -= dt; if (a.t <= 0) { a.go = true; const eat = m.stock[Object.keys(m.def.in)[0]] > 0 && Math.random() < .4; a.tx = eat ? m.def.x + (Math.random() - .5) * 1.4 : lerp(r[0] + .6, r[2] - .6, Math.random()); a.ty = eat ? r[1] + .55 : lerp(r[1] + .9, r[3] - .5, Math.random()); } continue; }
      const dx = a.tx - a.x, dy = a.ty - a.y, d = hyp(dx, dy);
      if (d < .08) { a.go = false; a.t = 1 + Math.random() * 3; continue; }
      const st = Math.min(d, sp * dt); a.x += dx / d * st; a.y += dy / d * st; a.dist += st; a.dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 0 : 2) : (dy > 0 ? 1 : 3);
    }
  }
  // The truck takes a full load, drives off, pays, and comes back empty.
  function tickTruck(P, T, dt) {
    const D = T.def;
    if (T.st === 'park') {
      if (T.load.length >= truckCap(P) && !T.inc) { let pay = 0; for (const gd of T.load) pay += GOODS[gd].v; S.stats.trucked += T.load.length; S.stats.loads++; S.sold += T.load.length; T.st = 'out'; T.v = 0; payOut(P, { x: T.x, y: D.y + 1 }, pay * D.mult); if (P === cur) SFX.truck(); }
    } else if (T.st === 'out') { T.v = Math.min(9, T.v + 7 * dt); T.x += T.v * dt; if (T.x > D.x + 20) { T.st = 'away'; T.t = 4 * (P.fx.truckT || 1); T.load = []; } }
    else if (T.st === 'away') { T.t -= dt; if (T.t <= 0) { T.st = 'in'; T.x = D.x - 20; } }
    else { T.x += Math.max(1.2, (D.x - T.x) * 2.2) * dt; if (T.x >= D.x) { T.x = D.x; T.st = 'park'; } }
  }

  // ------------------------------------------------------------------------------------------------ the order van
  // What can be asked for: whatever the open areas can make right now.
  function orderGoods() {
    const L = [];
    for (const k of AREAS) { if (!isOpen(k)) continue; const P = W[k];
      for (const b of P.beds || []) if (b.on) L.push(b.def.good); for (const s of P.shelves || []) if (s.on) L.push(s.good); for (const t of P.trees || []) if (t.on) L.push(t.def.good);
      for (const m of P.makers || []) if (m.on && m.def.id !== 'cooler') L.push(m.def.out); }
    return [...new Set(L)];
  }
  function newOrder() {
    const L = orderGoods(), lv = S.olv, need = {}, got = {}, kinds = clamp(2 + Math.floor(lv / 4), 2, Math.min(4, L.length));
    const from = {}; for (const k of AREAS) for (const key of ['beds', 'shelves', 'trees', 'makers']) for (const s of W[k][key] || []) from[s.def.out || s.def.good] = k;
    L.sort(() => Math.random() - .5); const pick = []; for (const gd of L) if (pick.length < kinds && !pick.some(q => from[q] === from[gd] && pick.length < 2)) pick.push(gd);       // the first two come from different areas
    for (const gd of L) if (pick.length < kinds && !pick.includes(gd)) pick.push(gd);
    for (const gd of pick) { need[gd] = Math.max(2, Math.round(clamp(4 + lv * .8, 4, 18) * (GOODS[gd].v >= 50 ? .35 : GOODS[gd].v >= 12 ? .7 : 1))); got[gd] = 0; }
    S.order = { need, got };
  }
  const orderPay = () => { let v = 0; for (const k in S.order.need) v += GOODS[k].v * S.order.need[k]; return Math.round(v * PLACES.hub.van.mult + 500 + 300 * S.olv); };
  function tickVan(P, V, dt) {
    const D = V.def;
    if (!S.order && V.st === 'park') newOrder();
    if (V.st === 'park') {
      const o = S.order; let full = !V.inc; for (const k in o.need) if (o.got[k] < o.need[k]) full = false;
      if (full) { const pay = orderPay(); S.olv++; S.stats.orders++; S.order = null; V.st = 'out'; V.v = 0; payOut(P, { x: V.x, y: D.y + 1 }, pay); if (P === cur) { SFX.truck(); SFX.order(); burst(V.x, D.y + 1.6); } }
    } else if (V.st === 'out') { V.v = Math.min(9, V.v + 7 * dt); V.x += V.v * dt; if (V.x > D.x + 20) { V.st = 'away'; V.t = 3; } }
    else if (V.st === 'away') { V.t -= dt; if (V.t <= 0) { V.st = 'in'; V.x = D.x - 20; newOrder(); } }
    else { V.x += Math.max(1.2, (D.x - V.x) * 2.2) * dt; if (V.x >= D.x) { V.x = D.x; V.st = 'park'; } }
  }
  // On the green: a beaten area's trophy lands on its plinth and the next doorway's rope comes down.
  function tickHub(P, dt) {
    if (P !== cur) return;
    for (const k of AREAS) if (beaten(k) && !S.shown[k]) {
      P.cer = P.cer || { k, t: 0 }; if (P.cer.k !== k) break; P.cer.t += dt;
      if (P.cer.t > .9) { const i = AREAS.indexOf(k), pl = P.def.plinths[i], d = P.def.doors.find(d => d.to === AREAS[i + 1]); S.shown[k] = 1; P.shownT = P.shownT || {}; P.shownT[k] = P.t; burst(pl[0], pl[1], true); if (d) burst(d.x, d.y); SFX.beat(); P.cer = null; refreshAll(); save(); }
      break;
    }
  }
  // Cups: counts that never stop, three sizes each, a prize every time.
  function cups() {
    for (const c of CUPS) { const lv = S.cups[c.id] || 0; if (lv < 3 && stat(c.stat) >= c.t[lv]) { S.cups[c.id] = lv + 1; S.coins += CUP_PRIZE[lv]; SFX.cup(); burst(player.x, player.y); toast(img('@cup_' + (lv + 1), 'pb') + img(c.icon) + '<span>+' + CUP_PRIZE[lv] + '</span>' + img('coin'), 5); break; } }
    if (!S.fin && AREAS.every(beaten)) S.fin = true;
  }

  // ------------------------------------------------------------------------------------------------ helpers' jobs
  const idle = (P, h, dt) => { if (walkTo(P, h, h.post[0], h.post[1], dt)) h.dir = 1; };
  const JOBS = {
    keeper(P, h, dt) { if (walkTo(P, h, h.post[0], h.post[1], dt)) h.dir = 6; },
    cashier(P, h, dt) { if (walkTo(P, h, h.post[0], h.post[1], dt)) h.dir = 6; },
    picker(P, h, dt) {
      const C = P.counter, dp = C.def.drop;
      tryPick(P, h, dt, null);
      if (h.st !== 'haul') {
        let best = null, bd = 1e9;
        for (const b of P.beds) if (b.on) for (const p of b.plants) if (p.t >= GOODS[b.def.good].t * P.grow) { const d = hyp(p.x - h.x, p.y - h.y) + (P.helpers.some(o => o !== h && o.aim === p) ? 4 : 0); if (d < bd) { bd = d; best = p; } }
        h.aim = best;
        if (h.stack.length >= h.cap || (!best && h.stack.length)) h.st = 'haul';
        else if (best) walkTo(P, h, best.x, best.y, dt); else { h.moving = false; h.vx = h.vy = 0; }
      } else {
        if (walkTo(P, h, dp[0] + h.k * .9, dp[1], dt)) { h.dir = 6; tryPut(P, h, dt); }
        if (!h.stack.length) h.st = 'pick';
      }
    },
    stocker(P, h, dt) {
      if (h.st === 'idle' || !h.shelf) {
        let best = null, bf = 1;
        for (const s of P.shelves) if (s.on) { const f = (s.stock + s.incoming + (P.helpers.some(o => o !== h && o.shelf === s) ? 4 : 0)) / s.cap; if (f < bf) { bf = f; best = s; } }
        if (best) { h.shelf = best; h.st = 'fetch'; } else { idle(P, h, dt); return; }
      }
      const s = h.shelf, pal = P.pallets.find(p => p.good === s.good);
      if (h.st === 'fetch') {
        const need = Math.min(h.cap, s.cap - s.stock - s.incoming);
        if (need <= 0 && !h.stack.length) { h.st = 'idle'; h.shelf = null; return; }
        if (h.stack.length >= need) { h.st = 'carry'; return; }
        if (walkTo(P, h, pal.def.x + 1.0, pal.def.y, dt)) { h.dir = 4; tryPick(P, h, dt, s.good, need); }
      } else if (walkTo(P, h, s.ax + (h.k ? .4 : -.4), s.ay + .05, dt)) { h.dir = 6; tryPut(P, h, dt); if (!h.stack.length) { h.st = 'idle'; h.shelf = null; } else if (s.stock + s.incoming >= s.cap) h.stack.length = 0; }
    },
    // Stands against the tree that carries the most fruit until it lets go.
    shaker(P, h, dt) {
      const max = P.fx.treeMax || 5;
      if (!h.aim || !h.aim.n) { let best = null, bn = Math.min(3, max) - .5; for (const t of P.trees) if (t.on && t.n > bn && !P.helpers.some(o => o !== h && o.aim === t)) { bn = t.n; best = t; } h.aim = best; }
      if (h.aim) { if (walkTo(P, h, h.aim.x + .7, h.aim.y + .7, dt)) h.dir = 5; } else idle(P, h, dt);
    },
    // Picks up what lies on the ground (and what the press has made) and takes it where it sells.
    gather(P, h, dt) {
      tryPick(P, h, dt, null);
      if (h.st !== 'haul') {
        let best = null, bd = 1e9, bx = 0, by = 0;
        for (const o of P.loose) { if (o.z > .5 || o.bad) continue; const d = hyp(o.x - h.x, o.y - h.y) + (P.helpers.some(q => q !== h && q.aim === o) ? 5 : 0); if (d < bd) { bd = d; best = o; bx = o.x; by = o.y; } }
        for (const m of P.makers || []) if (m.on && m.def.kind !== 'pen' && m.out >= 2) { const d = hyp(m.ax - h.x, m.ay - h.y); if (d < bd) { bd = d; best = m; bx = m.ax + .5; by = m.ay; } }
        h.aim = best;
        if (h.stack.length >= h.cap || (!best && h.stack.length)) { h.st = 'haul'; h.wait = 0; }
        else if (best) { if (walkTo(P, h, bx, by, dt)) { h.stuck = (h.stuck || 0) + dt; if (h.stuck > .6 && best.g) best.bad = true; } else h.stuck = 0; } else idle(P, h, dt);
      } else {
        let sx, sy, m = null;
        for (const q of P.makers || []) if (q.on && q.def.kind !== 'pen' && h.stack.some(i => { const k = inKey(q, i.g); return k && room(P, q, k) > 0; })) m = q;
        if (m) { sx = m.ax - .5; sy = m.ay; } else if (P.truck) { sx = P.truck.def.drop[0] + h.k * .9; sy = P.truck.def.drop[1]; } else { sx = P.counter.def.drop[0] + h.k * .9; sy = P.counter.def.drop[1]; }
        if (walkTo(P, h, sx, sy, dt)) { h.dir = 6; tryPut(P, h, dt); }
        if (!h.stack.length) h.st = 'pick';
      }
    },
    // Takes what a waiting guest asked for from the oven that has it to the guest's table.
    waiter(P, h, dt) {
      const waits = t => t.on && t.cust && t.cust.st === 'wait' && !t.inc;
      if (h.tab && (!waits(h.tab) || (h.tab.claim && h.tab.claim !== h))) { if (h.tab.claim === h) h.tab.claim = null; h.tab = null; }
      if (!h.tab) {
        const have = h.stack.length ? h.stack[0].g : null;
        const t = P.tables.find(t => waits(t) && !t.claim && (have ? t.cust.want === have : P.makers.some(m => m.on && m.def.out === t.cust.want && m.out >= 1)));
        if (!t) { idle(P, h, dt); return; } t.claim = h; h.tab = t;
      }
      const t = h.tab, want = t.cust.want;
      if (!h.stack.length) {
        const m = P.makers.find(m => m.on && m.def.out === want && m.out >= 1); if (!m) { t.claim = null; h.tab = null; return; }
        if (walkTo(P, h, m.ax + (h.k ? .45 : -.45), m.ay, dt)) { h.dir = 6; tryPick(P, h, dt, want, 1); }
      } else if (walkTo(P, h, t.x + .9, t.y + .5, dt)) { h.dir = 5; if (tryPut(P, h, dt)) { t.claim = null; h.tab = null; } }
    },
    // Goes out of the gate, fetches what the troughs or ovens lack from the areas that have it, and fills them.
    porter(P, h, dt) {
      const need = {}; let any = false;
      for (const m of P.makers) if (m.on) for (const k in m.def.in) { if (k === 'fruit') continue; const r = room(P, m, k) - count(h, k); if (r > 0) { need[k] = (need[k] || 0) + r; any = true; } }
      if (h.st === 'away') {
        h.alpha = Math.max(0, h.alpha - dt * 4); h.t -= dt; if (h.t > 0) return;
        const L = Object.keys(need).sort((a, b) => need[b] - need[a]); let left = h.cap - h.stack.length;
        for (let pass = 0; pass < 2; pass++) for (const k of L) { const n = remoteTake(P, k, Math.min(pass ? left : Math.ceil(h.cap / L.length), need[k], left)); for (let i = 0; i < n; i++) h.stack.push({ g: k, t: 1 }); left -= n; need[k] -= n; }
        h.st = h.stack.length ? 'fill' : 'idle'; h.t = 2.5; return;
      }
      h.alpha = Math.min(1, h.alpha + dt * 4);
      if (h.st === 'fill') {
        let m = null, bd = 1e9; for (const q of P.makers) if (q.on && h.stack.some(i => q.def.in[i.g] != null && room(P, q, i.g) > 0)) { const d = hyp(q.ax - h.x, q.ay - h.y); if (d < bd) { bd = d; m = q; } }
        if (!m) { if (!h.stack.length) h.st = 'idle'; else idle(P, h, dt); return; }
        if (walkTo(P, h, m.ax + (m.def.kind === 'pen' ? 0 : .4), m.ay, dt)) { h.dir = m.def.kind === 'pen' ? 2 : 6; tryPut(P, h, dt); }
        return;
      }
      if (!walkTo(P, h, h.post[0], h.post[1], dt)) return; h.dir = 1; h.t -= dt;
      if (h.t <= 0) { h.t = 2; if (any && Object.keys(need).some(k => remoteCount(P, k) > 0)) { h.st = 'away'; h.t = 5; } }
    }
  };
  // What other open areas can hand over of one good, in the order it is taken: off the ground, from a press or
  // oven's shelf, from a counter, then ripe from the beds and trees themselves.
  function remote(P, gd, n, take) {
    let got = 0;
    for (const k of AREAS) {
      const Q = W[k]; if (Q === P || !isOpen(k)) continue;
      for (let i = Q.loose.length - 1; i >= 0 && got < n; i--) if (Q.loose[i].g === gd && Q.loose[i].z < .5) { got++; if (take) Q.loose.splice(i, 1); }
      for (const m of Q.makers || []) if (m.on && m.def.kind !== 'pen' && m.def.out === gd) { const c = Math.min(n - got, Math.floor(m.out)); got += c; if (take) m.out -= c; }
      if (Q.counter) for (let i = Q.counter.stock.length - 1; i >= 0 && got < n; i--) if (Q.counter.stock[i] === gd) { got++; if (take) Q.counter.stock.splice(i, 1); }
      for (const b of Q.beds || []) if (b.on && b.def.good === gd) for (const p of b.plants) if (got < n && p.t >= GOODS[gd].t * Q.grow) { got++; if (take) { p.t = 0; p.pop = 1; S.stats.picked++; } }
      for (const t of Q.trees || []) if (t.on && t.def.good === gd) { const c = Math.min(n - got, t.n); got += c; if (take) t.n -= c; }
    }
    return got;
  }
  const remoteTake = (P, gd, n) => n > 0 ? remote(P, gd, n, true) : 0, remoteCount = (P, gd) => remote(P, gd, 1, false);

  // ------------------------------------------------------------------------------------------------ customers
  const WHO = ['c1', 'c2', 'c3'];
  function tickStall(P, dt) {
    const C = P.counter, D = C.def, cs = P.customers, cfg = P.def.customers;
    P.custT -= dt;
    if (P.custT <= 0 && cs.length < (P.fx.custMax || cfg.max)) { P.custT = (P.fx.custEvery || cfg.every) * (.7 + Math.random() * .6); const c = mkActor(WHO[Math.floor(Math.random() * 3)], D.from[0], D.from[1], 9, 2.9); c.st = 'queue'; c.slot = -1; c.want = 2 + Math.floor(Math.random() * (2.2 + S.cap * 1.4)); c.got = 0; c.pay = 0; c.dir = 0; cs.push(c); }
    let qi = 0;
    for (let i = cs.length - 1; i >= 0; i--) { const c = cs[i]; if (c.st === 'out' && walkTo(P, c, D.to[0], D.to[1], dt, true)) cs.splice(i, 1); }
    for (const c of cs) {
      sway(c, dt);
      if (c.st === 'queue') {
        const free = [0, 1, 2].filter(k => !cs.some(o => o.slot === k));
        if (free.length && qi === 0) { c.slot = free.sort((a, b) => Math.abs(D.slots[a][0] - c.x) - Math.abs(D.slots[b][0] - c.x))[0]; c.st = 'slot'; }
        else { const q = D.queue[Math.min(qi, D.queue.length - 1)]; if (walkTo(P, c, q[0], q[1], dt, true)) c.dir = 0; qi++; }
      }
      if (c.st === 'slot') { const sl = D.slots[c.slot]; c.at = false; if (Math.abs(c.y - D.queue[0][1]) < .05 && Math.abs(c.x - sl[0]) > .1) walkTo(P, c, sl[0], c.y, dt, true); else if (walkTo(P, c, sl[0], sl[1], dt, true)) { c.dir = 2; c.at = true; } }
    }
    P.serveT -= dt;
    if (P.serveT <= 0 && C.stock.length && staffed(P)) {
      const c = cs.find(c => c.st === 'slot' && c.at && c.got < c.want);
      if (c) {
        P.serveT = .17; const n = C.stock.length - 1, gd = C.stock.pop(); c.got++; c.pay += GOODS[gd].v; S.sold++; if (P.key !== 'garden') S.stats.csold++;
        take(c, gd, counterSlot(C, n)); if (P === cur) SFX.serve();
        if (c.got >= c.want) payOut(P, c, c.pay);
      }
    }
  }
  function payOut(P, c, pay) {
    pay = Math.round(pay * price() * (P.fx.pay || 1));
    const pl = P.pile, k = clamp(Math.ceil(pay / 3), 1, 9); c.st = 'out'; c.slot = -1; S.earned += pay;
    if (P === cur) for (let i = 0; i < k; i++) setTimeout(() => flyTo(P, 'coin', [c.x, c.y, .9], [pl.x + (Math.random() - .5) * .5, pl.y + (Math.random() - .5) * .5, .12], .42, 1.5, null), i * 60);
    pl.n = Math.min(pl.n + pay, 999999); P.tot = (P.tot || 0) + pay;
  }
  function tickShop(P, dt) {
    const cs = P.customers, cfg = P.def.customers, T = P.def.till, on = P.shelves.filter(s => s.on), more = P.fx.basket || 0;
    P.custT -= dt;
    if (P.custT <= 0 && cs.length < cfg.max + on.length) {
      P.custT = Math.max(1.6, cfg.every - on.length * .42) * (.7 + Math.random() * .6);
      const c = mkActor(WHO[Math.floor(Math.random() * 3)], cfg.in[0], cfg.in[1], 9, 2.6); c.st = 'shelf'; c.dir = 2; c.alpha = 0; c.got = 0; c.pay = 0; c.takeT = 0;
      const a = on[Math.floor(Math.random() * on.length)], wants = [{ s: a, n: 1 + Math.floor(Math.random() * (3 + more)) }];
      if (on.length > 1 && Math.random() < .5) { let b = a; while (b === a) b = on[Math.floor(Math.random() * on.length)]; wants.push({ s: b, n: 1 + Math.floor(Math.random() * (2 + more)) }); }
      c.wants = wants; c.off = (Math.random() - .5) * 1.1; cs.push(c);
    }
    const line = cs.filter(c => c.st === 'till').sort((a, b) => a.q - b.q);
    for (let i = cs.length - 1; i >= 0; i--) {
      const c = cs[i]; sway(c, dt);
      if (c.st === 'shelf') {
        c.alpha = Math.min(1, c.alpha + dt * 4); const w = c.wants[0];
        if (walkTo(P, c, w.s.ax + c.off, w.s.ay + .1, dt)) {
          c.dir = 6; c.takeT -= dt;
          if (c.takeT <= 0 && w.s.stock > 0) { w.s.stock--; w.n--; c.takeT = .33; c.pay += GOODS[w.s.good].v; S.sold++; take(c, w.s.good, shelfSlot(w.s, w.s.stock)); if (P === cur) SFX.serve(); if (w.n <= 0) { c.wants.shift(); if (!c.wants.length) { c.st = 'till'; c.q = P.t; } } }
        }
      } else if (c.st === 'till') {
        const k = line.indexOf(c), q = T.queue[Math.min(k, T.queue.length - 1)];
        if (walkTo(P, c, q[0], q[1], dt)) { c.dir = 2; if (k === 0 && staffed(P)) { c.ring = (c.ring || 0) + dt; if (c.ring > .55) payOut(P, c, c.pay); } }
      } else if (walkTo(P, c, cfg.out[0], cfg.out[1], dt)) { c.alpha -= dt * 4; if (c.alpha <= 0) cs.splice(i, 1); }
    }
  }
  // A guest walks to a free table, waits for one dish, eats it, pays double and leaves.
  function tickCafe(P, dt) {
    const cs = P.customers, cfg = P.def.customers, menu = P.makers.filter(m => m.on).map(m => m.def.out), free = P.tables.filter(t => t.on && !t.cust);
    P.custT -= dt;
    if (P.custT <= 0 && free.length && menu.length) {
      P.custT = cfg.every * (.6 + Math.random() * .8); const t = free[Math.floor(Math.random() * free.length)];
      const c = mkActor(WHO[Math.floor(Math.random() * 3)], cfg.in[0], cfg.in[1], 9, 2.6); c.st = 'in'; c.dir = 2; c.alpha = 0; c.table = t; t.cust = c;
      const stocked = P.makers.filter(m => m.on && (m.out >= 1 || m.busy || Object.keys(m.def.in).every(k => m.stock[k] >= m.def.in[k]))).map(m => m.def.out);       // mostly what the kitchen can make now
      const L = stocked.length ? stocked : menu; c.want = L[Math.floor(Math.random() * L.length)]; cs.push(c);
    }
    for (let i = cs.length - 1; i >= 0; i--) {
      const c = cs[i], t = c.table; sway(c, dt);
      if (c.st === 'in') { c.alpha = Math.min(1, c.alpha + dt * 4); if (walkTo(P, c, t.x - .15, t.y - .8, dt)) { c.dir = 2; c.st = 'wait'; c.waitT = 0; } }
      else if (c.st === 'wait') { c.moving = false; c.waitT += dt; if (c.waitT > 20 && !t.inc && !t.claim) { const m = P.makers.find(m => m.on && m.out >= 1 && m.def.out !== c.want); if (m && !P.makers.some(q => q.on && q.def.out === c.want && q.out >= 1)) { c.want = m.def.out; c.waitT = 8; } } }
      else if (c.st === 'eat') { c.eatT -= dt; if (c.eatT <= 0) { S.sold++; S.stats.served++; payOut(P, c, GOODS[t.plate || c.want].v * P.def.tablePay); t.plate = null; t.cust = null; t.claim = null; } }
      else if (walkTo(P, c, cfg.out[0], cfg.out[1], dt)) { c.alpha -= dt * 4; if (c.alpha <= 0) cs.splice(i, 1); }
    }
  }

  // ------------------------------------------------------------------------------------------------ first-time hints
  // In the garden and the grocery, a few words. In the newer places a row of pictures and a bouncing arrow.
  let hintAt = null, guideAt = null;
  function hints() {
    const P = cur, st = S.stats; let msg = '', at = null, gd = null;
    const near = (L, f) => { let b = null, bd = 1e9; for (const o of L) { if (f && !f(o)) continue; const d = hyp(o.x - player.x, o.y - player.y); if (d < bd) { bd = d; b = o; } } return b; };
    const exit = P.def.doors[0], carrying = g2 => player.stack.some(i => i.g === g2);
    if (P.key === 'garden') {
      const G = P;
      if (S.hint === 0) { msg = 'Drag anywhere to walk'; if (moved > 1.5) S.hint = 1; }
      else if (S.hint === 1) { msg = 'Walk through the ripe wheat to pick it'; at = [7.4, 5.6]; if (player.stack.length >= 3) S.hint = 2; }
      else if (S.hint === 2) { msg = 'Carry it to the striped stall'; at = [8.5, 1.9]; if (S.sold > 0) S.hint = 3; }
      else if (S.hint === 3) { msg = 'Step on the coins to pocket them'; at = G.def.tray; if (S.coins > 0) S.hint = 4; if (G.pile.n < 1 && S.coins < 1) { msg = 'Stay by the stall while the customers are served'; at = [8.5, 1.9]; } }
      else if (S.hint === 4) { const p = G.pads[0]; if (p && S.places.garden.done.length === 0) { if (S.coins >= 5) { msg = 'Stand on a roped square to buy it'; at = [p.x, p.y]; } } else S.hint = 5; }
      else if (beaten('garden') && !S.shown.garden) gd = [exit.x, exit.y];
    } else if (P.key === 'shop') {
      const sh = P.shelves[0];
      if (S.hint2 === 0) { if (!carrying('bread') && sh.stock + sh.incoming < 1) { msg = 'Crates wait on the pallets. Take some bread'; at = [1.9, 1.9]; } else { msg = 'Carry the bread to its shelf'; at = [sh.ax, sh.ay]; } if (sh.stock > 0) S.hint2 = 1; }
      else if (S.hint2 === 1) { msg = 'Stand behind the till to take the money'; at = P.def.till.cashier; if (P.pile.n > 0 || S.places.shop.done.length) S.hint2 = 2; }
      else if (beaten('shop') && !S.shown.shop) gd = [exit.x, exit.y];
    } else if (P.key === 'orchard') {
      if (!st.shaken) { msg = img('@otree') + ARROW + img('@f_apple') + ARROW + img('@cartroof'); gd = [P.trees[0].x + .8, P.trees[0].y + .8]; }
      else if (!st.csold) { const o = near(P.loose); if (player.stack.length >= 3 || !o) { if (player.stack.length) gd = [13, 2]; } else gd = [o.x, o.y]; msg = img('@f_apple') + ARROW + img('@cartroof') + ARROW + img('coin'); }
      else if (beaten('orchard') && !S.shown.orchard) gd = [exit.x, exit.y];
    } else if (P.key === 'barn') {
      const hens = P.makers[0];
      if (!st.feed) { msg = img('wheat') + ARROW + img('@trough') + ARROW + img('@hen_1_0') + ARROW + img('egg'); gd = carrying('wheat') ? [hens.ax, hens.ay] : [exit.x, exit.y]; }
      else if (!st.loads) { msg = img('egg') + ARROW + img('@truck') + ARROW + img('coin'); const o = near(P.loose); gd = carrying('egg') && (player.stack.length >= 6 || !o) ? P.truck.def.drop : o ? [o.x, o.y] : null; }
      else if (beaten('barn') && !S.shown.barn) gd = [exit.x, exit.y];
    } else if (P.key === 'cafe') {
      const ov = P.makers[0];
      if (!st.baked) { msg = img('wheat') + img('wheat') + ARROW + img('@oven') + ARROW + img('cookie'); gd = carrying('wheat') || ov.stock.wheat >= 2 ? [ov.ax, ov.ay] : [exit.x, exit.y]; }
      else if (!st.served) { msg = img('cookie') + ARROW + img('@btable') + ARROW + img('coin'); const t = P.tables.find(t => t.cust && t.cust.st === 'wait' && carrying(t.cust.want)); gd = t ? [t.x, t.y + .9] : ov.out >= 1 ? [ov.ax, ov.ay] : null; }
      else if (beaten('cafe') && !S.shown.cafe) gd = [exit.x, exit.y];
    } else {
      const nx = AREAS.find(k => isOpen(k) && !S.seen[k]), d = nx && P.def.doors.find(d => d.to === nx); if (d) gd = [d.x, d.y];
      else if (S.order && !st.orders && P.van.st === 'park') { let s = img('@van'); for (const k in S.order.need) s += img(k); msg = s + ARROW + img('coin'); }
    }
    hintAt = at; guideAt = gd; const e = $('hint'); if (e.dataset.m !== msg) { e.dataset.m = msg; e.innerHTML = msg; } e.classList.toggle('show', !!msg);
  }

  // ------------------------------------------------------------------------------------------------ drawing
  const cam = { x: 0, y: 0 }; let VW = 0, VH = 0, DPR = 1, Z = 1.4, now = 0;
  function fit() {
    DPR = Math.min(3, +QS.get('dpr') || window.devicePixelRatio || 1); const r = cv.getBoundingClientRect(); VW = Math.max(50, Math.round(r.width)); VH = Math.max(50, Math.round(r.height));
    cv.width = Math.round(VW * DPR); cv.height = Math.round(VH * DPR); Z = +QS.get('z') || clamp(Math.min(VW, VH) / 300, 1.15, 1.9);
  }
  function actorSprite(a) { const f = a.moving ? 1 + Math.floor(a.dist / 1.25 * 6) % 6 : 0; return a.who + '_' + a.dir + '_' + f; }
  function drawStack(a) {
    const n = a.stack.length;
    for (let i = 0; i < n; i++) {
      const it = a.stack[i]; let p = stackPos(a, i, n), sc = 1;
      if (it.t < 1 && it.from) { const t = easeOut(it.t); p = [lerp(it.from[0], p[0], t), lerp(it.from[1], p[1], t), lerp(it.from[2], p[2], t) + Math.sin(it.t * PI) * .7]; sc = .7 + .3 * t; }
      else if (it.t < 1) sc = it.t;
      spr('i_' + it.g, MX(p[0], p[1]), MY(p[0], p[1], p[2]), sc);
    }
  }
  function drawActor(a) {
    if (a.alpha <= 0) return; if (a.alpha < 1) g.globalAlpha = a.alpha;
    const back = DIRX[a.dir] + DIRY[a.dir] < -.01, front = a.who !== 'hand' && a.who !== 'help', stackFirst = front ? back : !back;
    let sc = 1; if (a.born != null && cur.t - a.born < .5) sc = backOut(clamp((cur.t - a.born) / .5, 0, 1));
    if (stackFirst) drawStack(a);
    spr(actorSprite(a), MX(a.x, a.y), MY(a.x, a.y, 0), sc);
    if (!stackFirst) drawStack(a);
    g.globalAlpha = 1;
  }
  function text(str, mx, my, px, fill, stroke, align) {
    g.font = '800 ' + px + 'px ' + FONT; g.textAlign = align || 'center'; g.textBaseline = 'middle';
    if (stroke) { g.lineWidth = px * .28; g.lineJoin = 'round'; g.strokeStyle = stroke; g.strokeText(str, mx, my); }
    g.fillStyle = fill; g.fillText(str, mx, my);
  }
  function rrect(x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
  // A speech bubble holding pictures with optional numbers: parts = [[icon, text, dim]]
  function bubbleN(mx, my, parts, dim, ring) {
    let w = 6; for (const p of parts) w += p[1] != null && p[1] !== '' ? 31 : 20; const h = 19; g.globalAlpha = dim ? .75 : 1;
    g.fillStyle = 'rgba(40,30,60,.22)'; rrect(mx - w / 2 + .6, my - h + 1.6, w, h, 7); g.fill();
    g.fillStyle = '#fffaf0'; rrect(mx - w / 2, my - h, w, h, 7); g.fill(); g.beginPath(); g.moveTo(mx - 4, my - .5); g.lineTo(mx, my + 4.5); g.lineTo(mx + 4, my - .5); g.fill();
    if (ring > 0) { g.strokeStyle = '#ff9a3c'; g.lineWidth = 2.4; g.lineCap = 'round'; g.beginPath(); g.moveTo(mx - w / 2 + 6, my - h - 2.5); g.lineTo(mx - w / 2 + 6 + (w - 12) * ring, my - h - 2.5); g.stroke(); }
    let x = mx - w / 2 + 3;
    for (const p of parts) { const tx = p[1] != null && p[1] !== ''; if (p[2]) g.globalAlpha = .35; if (p[0] === '@arrow') { g.strokeStyle = '#a8825a'; g.lineWidth = 2; g.lineCap = 'round'; g.lineJoin = 'round'; g.beginPath(); g.moveTo(x + 5, my - h / 2); g.lineTo(x + 15, my - h / 2); g.moveTo(x + 11, my - h / 2 - 4); g.lineTo(x + 15, my - h / 2); g.lineTo(x + 11, my - h / 2 + 4); g.stroke(); } else icon(p[0], x + 10, my - h / 2, 16); g.globalAlpha = dim ? .75 : 1; if (tx) text('' + p[1], x + 24.5, my - h / 2 + .5, 10.5, p[3] || '#5a3a22'); x += tx ? 31 : 20; }
    g.globalAlpha = 1;
  }
  const bubble = (mx, my, ic, str, dim) => bubbleN(mx, my, [[ic, str]], dim);
  function diamond(x, y, hw) { g.beginPath(); g.moveTo(MX(x - hw, y - hw), MY(x - hw, y - hw)); g.lineTo(MX(x + hw, y - hw), MY(x + hw, y - hw)); g.lineTo(MX(x + hw, y + hw), MY(x + hw, y + hw)); g.lineTo(MX(x - hw, y + hw), MY(x - hw, y + hw)); g.closePath(); }
  function quad(x0, y0, x1, y1) { g.beginPath(); g.moveTo(MX(x0, y0), MY(x0, y0)); g.lineTo(MX(x1, y0), MY(x1, y0)); g.lineTo(MX(x1, y1), MY(x1, y1)); g.lineTo(MX(x0, y1), MY(x0, y1)); g.closePath(); }
  const pop = (P, born, d) => P.t - born < (d || .4) ? backOut(clamp((P.t - born) / (d || .4), 0, 1)) : 1;

  function draw(dt) {
    const P = cur, D = P.def, a = player;
    // camera: eases after the player, a little ahead of the walk
    const tx = MX(a.x, a.y) + (a.vx - a.vy) * 5, ty = MY(a.x, a.y) + (a.vx + a.vy) * 2.5 - 26, k = 1 - Math.exp(-dt * 5.5);
    cam.x += (tx - cam.x) * k; cam.y += (ty - cam.y) * k;
    const ZD = Z * DPR, B = D.bounds, V = D.view || [B[0] - 4.5, B[1] - 5.5, B[2] + 4.5, B[3] + 4.5, 0], hw = cv.width / 2 / ZD, hh = cv.height / 2 / ZD;
    {                                                       // keep the view on the place; centre it when the whole place fits
      const bx0 = (V[0] - V[3]) * 32, bx1 = (V[2] - V[1]) * 32, by0 = (V[0] + V[1]) * 16 - V[4], by1 = (V[2] + V[3]) * 16;
      cam.x = bx1 - bx0 < 2 * hw ? (bx0 + bx1) / 2 : clamp(cam.x, bx0 + hw, bx1 - hw); cam.y = by1 - by0 < 2 * hh ? (by0 + by1) / 2 : clamp(cam.y, by0 + hh, by1 - hh);
    }
    const ox = Math.round(cv.width / 2 - cam.x * ZD), oy = Math.round(cv.height / 2 - cam.y * ZD);
    g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = D.back; g.fillRect(0, 0, cv.width, cv.height);
    if (D.glow) { const gr = g.createRadialGradient(cv.width / 2, cv.height / 2, 0, cv.width / 2, cv.height / 2, Math.max(cv.width, cv.height) * .62); gr.addColorStop(0, D.glow); gr.addColorStop(1, D.back); g.fillStyle = gr; g.fillRect(0, 0, cv.width, cv.height); }
    g.setTransform(ZD, 0, 0, ZD, ox, oy); g.imageSmoothingQuality = 'high';
    const vx0 = cam.x - hw - 90, vx1 = cam.x + hw + 90, vy0 = cam.y - hh - 60, vy1 = cam.y + hh + 190;
    const vis = (x, y) => { const mx = MX(x, y), my = MY(x, y); return mx > vx0 && mx < vx1 && my > vy0 && my < vy1; };
    if (D.lawn) {                                           // mown stripes inside the fence
      const L = D.lawn; g.fillStyle = '#86cf4c'; quad(L[0], L[1], L[2], L[3]); g.fill();
      g.fillStyle = 'rgba(255,255,170,.17)'; for (let x = L[0]; x < L[2]; x += 2) { quad(x, L[1], Math.min(x + 1, L[2]), L[3]); g.fill(); }
      g.fillStyle = 'rgba(40,90,20,.10)'; quad(L[0], L[1], L[2], L[1] + .5); g.fill();
    }
    for (const r of D.soil || []) { g.fillStyle = '#d9b676'; quad(r[0], r[1] - .1, r[2], r[3] + .5); g.fill(); g.fillStyle = 'rgba(255,240,190,.35)'; quad(r[0] + .5, r[1] + 1.4, r[2] - .5, r[3] - .3); g.fill(); }
    for (const w of D.water || []) {
      g.fillStyle = '#a8d977'; quad(w[0] - .25, w[1] - .25, w[2] + .25, w[3]); g.fill(); g.fillStyle = '#4db8ff'; quad(w[0], w[1], w[2], w[3]); g.fill();
      g.fillStyle = 'rgba(255,255,255,.5)'; for (let y = w[1] + (now * .7) % 1.6; y < w[3] - .4; y += 1.6) { quad(w[0] + .25 + .25 * Math.sin(y * 2), y, w[0] + .6 + .25 * Math.sin(y * 2), y + .22); g.fill(); quad(w[2] - .55 - .2 * Math.sin(y * 3), y + .8, w[2] - .2 - .2 * Math.sin(y * 3), y + 1); g.fill(); }
    }
    if (D.room) spr(D.room, 0, 0);
    for (const o of D.ground) if (vis(o[1], o[2])) spr(o[0], MX(o[1], o[2]), MY(o[1], o[2]));
    for (const o of D.props) if (o[3] && o[3].flat && own(o[3].need)) spr(o[0], MX(o[1], o[2]), MY(o[1], o[2]), pop(P, o[3].born || -9));
    if (P.fx.nets) { g.globalAlpha = .5; for (const t of P.trees) if (t.on && vis(t.x, t.y)) spr('net', MX(t.x, t.y), MY(t.x, t.y), .92); g.globalAlpha = 1; }
    spr('tray', MX(P.pile.x, P.pile.y), MY(P.pile.x, P.pile.y));
    if (P.beds) for (const b of P.beds) { const mx = MX(b.def.x, b.def.y), my = MY(b.def.x, b.def.y); if (b.on) spr('bed', mx, my, pop(P, b.born)); else if (P.pads.some(p => p.u.at === b.def.id) || b.def.x > 16) spr('plot', mx, my); }
    for (const p of P.pads) if (vis(p.x, p.y)) drawPad(P, p);
    if (hintAt) { const t = now * 3 % 1; g.strokeStyle = 'rgba(255,255,255,' + (.9 * (1 - t)) + ')'; g.lineWidth = 2.2; g.beginPath(); g.ellipse(MX(hintAt[0], hintAt[1]), MY(hintAt[0], hintAt[1]), 14 + t * 22, 7 + t * 11, 0, 0, TAU); g.stroke(); }
    for (const p of FX) if (p.dust) { const t = p.t / p.life; g.globalAlpha = .5 * (1 - t); g.fillStyle = p.col; g.beginPath(); g.ellipse(MX(p.x, p.y), MY(p.x, p.y, p.z), p.r * (1 + t * 1.6), p.r * (.6 + t), 0, 0, TAU); g.fill(); g.globalAlpha = 1; }

    // everything that stands up, back to front
    const L = [], pmx = MX(a.x, a.y), pmy = MY(a.x, a.y), pd = a.x + a.y;
    const hides = (x, y, name, sc) => { const s = AT.sprites[name]; if (!s || x + y < pd + .2) return false; const k = s[7] / (sc || 1), mx = MX(x, y), my = MY(x, y); return pmx > mx - s[5] / k + 8 && pmx < mx + (s[3] - s[5]) / k - 8 && pmy - 20 > my - s[6] / k && pmy - 20 < my; };
    for (const o of D.props) {
      const q = o[3] || {}; if (q.flat || !own(q.need) || !vis(o[1], o[2])) continue;
      if (q.strip) {
        const n = Math.ceil(q.len), x0 = q.x0 || 0;
        for (let i = 0; i < n; i++) {
          const a0 = x0 + i, a1 = Math.min(x0 + i + 1, x0 + q.len), first = i === 0, last = i === n - 1;
          if (q.strip === 'x') L.push({ d: o[1] + (a0 + a1) / 2 + o[2] + (q.d || 0), f: () => sprCols(o[0], MX(o[1], o[2]), MY(o[1], o[2]), first ? null : a0 * 32, last ? null : a1 * 32) });
          else L.push({ d: o[1] + o[2] + (a0 + a1) / 2 + (q.d || 0), f: () => sprCols(o[0], MX(o[1], o[2]), MY(o[1], o[2]), last ? null : -a1 * 32, first ? null : -a0 * 32) });
        }
      } else L.push({ d: o[1] + o[2] + (q.d || 0), f: () => { const see = q.fade && hides(o[1], o[2], o[0], q.s); if (see) g.globalAlpha = .4; spr(o[0], MX(o[1], o[2]), MY(o[1], o[2]), (q.s || 1) * pop(P, q.born || -9, .6)); g.globalAlpha = 1; } });
    }
    if (P.beds) for (const b of P.beds) if (b.on && vis(b.def.x, b.def.y)) for (const p of b.plants) {
      const st = stage(p.t, GOODS[b.def.good].t * P.grow), near = hyp(p.x - a.x, p.y - a.y) < .5 && a.moving;
      p.shake = near ? Math.min(1, p.shake + dt * 8) : Math.max(0, p.shake - dt * 4);
      L.push({ d: p.x + p.y, f: () => { const mx = MX(p.x, p.y), my = MY(p.x, p.y), w = 1 + Math.sin(now * 2.2 + p.x * 3 + p.y) * .025, sq = p.pop * .28; g.save(); g.translate(mx, my); g.rotate(Math.sin(now * 14 + p.x) * .09 * p.shake + Math.sin(now * 1.7 + p.x * 2 + p.y * 3) * .02); spr(st ? 'p_' + b.def.good + '_' + st : 'sprout', 0, 0, (1 + sq) * w, (1 - sq * .6) / w * (1 + sq * .4)); g.restore(); } });
    }
    if (P.counter) { const C = P.counter; C.stock.forEach((gd, i) => { const s = counterSlot(C, i); L.push({ d: s[0] + s[1] + .25, f: () => spr('i_' + gd, MX(s[0], s[1]), MY(s[0], s[1], s[2])) }); }); }
    if (P.shelves) for (const s of P.shelves) if (s.on) {
      const X = s.def.x, Y = s.def.y, sc = pop(P, s.born);
      L.push({ d: X + Y - .2, f: () => { spr('shelf', MX(X, Y), MY(X, Y), sc); for (let i = 0; i < s.stock; i++) { const q = shelfSlot(s, i); spr('i_' + s.good, MX(q[0], q[1]), MY(q[0], q[1], q[2]), .92); } } });
    }
    if (P.pallets) for (const p of P.pallets) if (p.on) {
      const X = p.def.x, Y = p.def.y;
      L.push({ d: X + Y, f: () => { spr('pallet', MX(X, Y), MY(X, Y)); for (let i = 0; i < p.n; i++) { const qx = X + (i % 2 ? .23 : -.23), qy = Y + (i % 2 ? -.05 : .05) + (Math.floor(i / 2) % 2 ? .04 : 0), qz = .14 + Math.floor(i / 2) * .2; spr('i_' + p.good, MX(qx, qy), MY(qx, qy, qz), 1.08); } } });
    }
    if (D.till) L.push({ d: D.till.x + D.till.y, f: () => spr('till', MX(D.till.x, D.till.y), MY(D.till.x, D.till.y)) });
    if (P.trees) for (const t of P.trees) if (vis(t.x, t.y)) {
      if (!t.on) { if (P.pads.some(p => p.u.at === t.def.id)) L.push({ d: t.x + t.y - .6, f: () => spr('otree', MX(t.x, t.y - .1), MY(t.x, t.y - .1), .3) }); continue; }
      L.push({ d: t.x + t.y, f: () => {
        const mx = MX(t.x, t.y), my = MY(t.x, t.y), sc = pop(P, t.born, .6), rot = Math.sin(now * 26) * .035 * t.wob + Math.sin(now * 1.3 + t.x) * .006, see = hides(t.x, t.y, 'otree');
        g.save(); g.translate(mx, my); g.rotate(rot); if (see) g.globalAlpha = .42; spr('otree', 0, 0, sc);
        for (let i = 0; i < t.n; i++) { const q = TREE_FRUIT[i]; spr('f_' + t.def.good, MX(q[0], q[1]), MY(q[0], q[1], q[2]), 1.05); }
        g.restore(); g.globalAlpha = 1;
      } });
    }
    for (const o of P.loose) if (vis(o.x, o.y)) L.push({ d: o.x + o.y, f: () => { const mx = MX(o.x, o.y), my = MY(o.x, o.y, o.z); if (o.z > .05) { g.fillStyle = 'rgba(29,35,64,.2)'; g.beginPath(); g.ellipse(mx, MY(o.x, o.y), 5, 2.5, 0, 0, TAU); g.fill(); } const s = o.age < .25 ? .5 + o.age * 2 : 1; if (o.flat) spr('f_' + o.g, mx, my, s); else { g.save(); g.translate(mx, my - 4); g.rotate((o.x * 2 + o.y) * 1.2); spr('f_' + o.g, 0, 4, s); g.restore(); } } });
    if (P.makers) for (const m of P.makers) {
      const M = m.def, X = M.x, Y = M.y; if (!m.on) continue;
      L.push({ d: X + Y, f: () => {
        const sc = pop(P, m.born, .5), mx = MX(X, Y), my = MY(X, Y); spr(M.sprite, mx, my, sc);
        if (M.kind === 'pen') { const k = Object.keys(M.in)[0], n = Math.min(6, Math.ceil(m.stock[k] / inCap(P, m) * 6)); for (let i = 0; i < n; i++) spr('i_' + k, MX(X - .65 + i * .26, Y), MY(X - .65 + i * .26, Y, .12), .62); }
        else {
          if (m.busy && M.kind === 'oven' && M.id !== 'cooler') { g.globalCompositeOperation = 'lighter'; g.globalAlpha = .35 + .2 * Math.sin(now * 9); g.fillStyle = '#ff9a3c'; g.beginPath(); g.ellipse(MX(X - .3, Y + .5), MY(X - .3, Y + .5, .42), 15, 9, 0, 0, TAU); g.fill(); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; }
          if (m.busy && M.kind === 'press') spr('f_apple', MX(X - .35, Y), MY(X - .35, Y, 1.15 + .08 * Math.sin(now * 12)), .9);
          const q = outPos(m); for (let i = 0; i < Math.floor(m.out); i++) spr('i_' + M.out, MX(q[0] + (i % 2) * .34, q[1] + (i % 2) * .02), MY(q[0] + (i % 2) * .34, q[1], q[2] + Math.floor(i / 2) * .1), .9);
        }
      } });
      if (M.kind === 'pen') { const n = P.fx[M.id] || M.count; for (let i = 0; i < n; i++) { const an = m.animals[i]; L.push({ d: an.x + an.y, f: () => { const sq = an.pop * .25; spr(M.animal + '_' + an.dir + '_' + (an.go ? Math.floor(an.dist * 3.2) % 2 : 0), MX(an.x, an.y), MY(an.x, an.y), 1 + sq, 1 - sq * .7); } }); } }
    }
    if (P.tables) for (const t of P.tables) if (t.on) L.push({ d: t.x + t.y, f: () => { const mx = MX(t.x, t.y), my = MY(t.x, t.y); spr('btable', mx, my, pop(P, t.born)); if (t.plate) spr('i_' + t.plate, mx, MY(t.x, t.y, .86)); } });
    for (const T of [P.truck, own(D.van && D.van.need) ? P.van : null]) if (T && T.st !== 'away') {
      const van = T === P.van; L.push({ d: T.def.x + T.def.y + 1.2, f: () => { const jig = T.st === 'park' ? 0 : Math.sin(now * 40) * .6; spr(van ? 'van' : 'truck', MX(T.x, T.def.y), MY(T.x, T.def.y) + jig); if (!van) T.load.forEach((gd, i) => { const q = truckSlot(T, i); spr('i_' + gd, MX(q[0], q[1]), MY(q[0], q[1], q[2]) + jig, .9); }); } });
    }
    if (P.key === 'hub') {
      AREAS.forEach((k, i) => { if (!S.shown[k]) return; const pl = D.plinths[i], born = P.shownT && P.shownT[k] != null ? P.shownT[k] : -9; L.push({ d: pl[0] + pl[1] + .1, f: () => { const sc = pop(P, born, .7), drop = P.t - born < .5 ? (1 - (P.t - born) / .5) * 60 : 0; spr('cup_3', MX(pl[0], pl[1]), MY(pl[0], pl[1], .7) - drop, sc * 1.25); } }); });
      for (const d of D.doors) if (!isOpen(d.to)) L.push({ d: d.x + d.y + .4, f: () => { g.save(); g.translate(MX(d.x, d.y), MY(d.x, d.y)); if (d.y > 3) g.scale(-1, 1); spr('rope', 0, 0); g.restore(); } });
    }
    { const pl = P.pile, n = Math.min(45, Math.round(pl.show)); if (n > 0) L.push({ d: pl.x + pl.y, f: () => { for (let i = 0; i < n; i++) { const k2 = i % 9, x = pl.x + (k2 % 3 - 1) * .3, y = pl.y + (Math.floor(k2 / 3) - 1) * .3; spr('coin_s', MX(x, y), MY(x, y, .075 + Math.floor(i / 9) * .046)); } } }); }
    for (const c of P.customers) L.push({ d: c.x + c.y, f: () => drawActor(c) });
    for (const h of P.helpers) L.push({ d: h.x + h.y, f: () => drawActor(h) });
    L.push({ d: a.x + a.y, f: () => drawActor(a) });
    L.sort((p, q) => p.d - q.d); for (const o of L) o.f();

    // things in the air
    for (const f of FLY) {
      if (f.P !== P) continue; const to = typeof f.to === 'function' ? f.to() : f.to, t = easeOut(clamp(f.t, 0, 1)), x = lerp(f.from[0], to[0], t), y = lerp(f.from[1], to[1], t), z = lerp(f.from[2], to[2], t) + Math.sin(clamp(f.t, 0, 1) * PI) * f.arc;
      spr(f.sprite, MX(x, y), MY(x, y, z), f.sprite === 'coin' ? .9 : 1);
    }
    for (const p of FX) if (!p.dust) { const t = p.t / p.life; g.globalAlpha = t > .7 ? (1 - t) / .3 : 1; g.fillStyle = p.col; const mx = MX(p.x, p.y), my = MY(p.x, p.y, p.z); if (p.conf) { g.save(); g.translate(mx, my); g.rotate(p.t * 9 + p.r); g.fillRect(-p.r, -p.r * .55, p.r * 2, p.r * 1.1); g.restore(); } else { g.beginPath(); g.arc(mx, my, p.r * (1 - t * .5), 0, TAU); g.fill(); } g.globalAlpha = 1; }
    // speech bubbles and labels; ATT collects what wants attention, for the pointers at the edge of the screen
    const ATT = [];
    for (const p of P.pads) if (vis(p.x, p.y)) drawPad(P, p, true);
    for (const c of P.customers) {
      if (c.st === 'out' || c.alpha < 1) continue; const mx = MX(c.x, c.y), my = MY(c.x, c.y, 1.42 + Math.max(0, Math.min(c.stack.length, 10) * STEP - .6));
      if (P.counter) bubble(mx, my, '@i_tray', '' + (c.want - c.got), c.st === 'queue');
      else if (P.tables) { if (c.st === 'wait') { bubble(mx, my + Math.sin(now * 4 + c.x) * 1.2, c.want, '', false); if (c.waitT > 4) ATT.push([c.x, c.y, c.want]); } }
      else if (c.st === 'shelf') bubble(mx, my, c.wants[0].s.good, '' + c.wants[0].n, c.moving);
      else bubble(mx, my, 'coin', '', c.moving);
    }
    if (P.counter && !P.counter.stock.length && P.customers.some(c => c.st === 'slot' && c.at)) ATT.push([D.counter.x, D.counter.y + 1, '@i_tray']);
    if (D.till && !staffed(P) && P.customers.some(c => c.st === 'till' && !c.moving)) ATT.push([D.till.cashier[0], D.till.cashier[1], 'coin']);
    if (P.shelves) for (const s of P.shelves) if (s.on) { const mx = MX(s.def.x, s.def.y), my = MY(s.def.x, s.def.y, 1.52); icon(s.good, mx, my, 17); if (!s.stock && !s.incoming && P.customers.some(c => c.st === 'shelf' && c.wants[0].s === s && !c.moving)) ATT.push([s.ax, s.ay, s.good]); }
    if (P.makers) for (const m of P.makers) if (m.on) {
      const M = m.def, pen = M.kind === 'pen', parts = []; let lack = false;
      for (const k in M.in) { const low = m.stock[k] < M.in[k]; if (low && !m.busy) lack = true; parts.push([k === 'fruit' ? 'apple' : k, m.stock[k] + '/' + inCap(P, m), false, low ? '#d8433c' : null]); }
      if (!pen) parts.push(['@arrow', null], [M.out, null, m.out < 1]);
      if (M.id === 'cooler') parts.length = 1;
      bubbleN(MX(M.x, M.y), MY(M.x, M.y, pen ? .95 : 2.0) + (lack ? Math.sin(now * 5) * 1.5 : 0), parts, !lack && !m.busy && m.out < 1, m.busy ? m.prog : 0);
      if (lack && M.id !== 'cooler') ATT.push([m.ax, m.ay, Object.keys(M.in).find(k => m.stock[k] < M.in[k]).replace('fruit', 'apple')]);
    }
    if (P.truck && P.truck.st === 'park') { const T = P.truck; bubble(MX(T.x - .6, T.def.y), MY(T.x - .6, T.def.y, 2.0), 'storage', (T.load.length + T.inc) + '/' + truckCap(P)); }
    if (P.van && S.order && P.van.st === 'park' && own(D.van.need)) { const V = P.van, parts = []; for (const k in S.order.need) parts.push([k, S.order.got[k] + '/' + S.order.need[k], S.order.got[k] >= S.order.need[k]]); bubbleN(MX(V.x - .5, D.van.y), MY(V.x - .5, D.van.y, 2.45), parts); bubbleN(MX(V.x + 1.3, D.van.y), MY(V.x + 1.3, D.van.y, 1.9), [['coin', '' + orderPay()]]); }
    if (P.key === 'hub') {
      for (const d of D.doors) { const open = isOpen(d.to), i = AREAS.indexOf(d.to), mx = MX(d.x, d.y), my = MY(d.x, d.y, 2.3) + Math.sin(now * 2 + d.x) * 1.5; if (open) bubbleN(mx, my, [[d.icon, beaten(d.to) ? '' : null]].concat(beaten(d.to) ? [['check', null]] : [])); else bubbleN(mx, my, [['@u_lock', null], [PLACES[AREAS[i - 1]].goal.icon, null], ['@arrow', null], [d.icon, null, true]], true); }
      AREAS.forEach((k, i) => { const pl = D.plinths[i]; icon(D.doors.find(d => d.to === k).icon, MX(pl[0], pl[1]), MY(pl[0], pl[1], S.shown[k] ? 1.75 : 1.0), S.shown[k] ? 15 : 13); });
    }
    if (P.pile.n >= 40 && P.pile.n >= costLeftMin(P) * .25) ATT.push([P.pile.x, P.pile.y, 'coin']);
    for (const t of TXT) { const k2 = easeOut(clamp(t.t / .8, 0, 1)); g.globalAlpha = t.t > .8 ? (1.1 - t.t) / .3 : 1; text(t.text, MX(t.x, t.y), MY(t.x, t.y, t.z + k2 * .6), 12, t.col, '#5a3418'); g.globalAlpha = 1; }
    if (a.stack.length >= a.cap) { const n = Math.min(a.stack.length, 10), mx = MX(a.x, a.y), my = MY(a.x, a.y, 1.0 + n * STEP + .25) + Math.sin(now * 5) * 1.2; text('Full', mx, my, 9.5, '#fff', '#d8433c'); }
    if (guideAt) { const mx = MX(guideAt[0], guideAt[1]), my = MY(guideAt[0], guideAt[1], 1.5) - Math.abs(Math.sin(now * 4)) * 9; g.fillStyle = '#ffd23f'; g.strokeStyle = '#5a3418'; g.lineWidth = 2.2; g.lineJoin = 'round'; g.beginPath(); g.moveTo(mx - 5, my - 20); g.lineTo(mx + 5, my - 20); g.lineTo(mx + 5, my - 9); g.lineTo(mx + 11, my - 9); g.lineTo(mx, my + 3); g.lineTo(mx - 11, my - 9); g.lineTo(mx - 5, my - 9); g.closePath(); g.stroke(); g.fill(); ATT.push([guideAt[0], guideAt[1], '@arrow', 1]); }
    // screen space: pointers to what is off the screen, the order, the joystick
    g.setTransform(DPR, 0, 0, DPR, 0, 0);
    const top = 62, pad = 26; let shown = 0;
    for (const q of ATT) {
      const sx = (MX(q[0], q[1]) * ZD + ox) / DPR, sy = (MY(q[0], q[1], .6) * ZD + oy) / DPR; if (sx > 8 && sx < VW - 8 && sy > top - 10 && sy < VH - 8) continue; if (++shown > 4) break;
      const cx = VW / 2, cy = (VH + top) / 2, dx = sx - cx, dy = sy - cy, f = Math.min((VW / 2 - pad) / Math.abs(dx || 1e-6), ((VH - top) / 2 - pad) / Math.abs(dy || 1e-6)), px = cx + dx * f, py = cy + dy * f, an = Math.atan2(dy, dx), r = 17 + Math.sin(now * 5) * 1.2;
      g.fillStyle = q[3] ? '#ffd23f' : '#fffaf0'; g.strokeStyle = 'rgba(60,36,20,.85)'; g.lineWidth = 2; g.beginPath(); g.moveTo(px + Math.cos(an) * (r + 9), py + Math.sin(an) * (r + 9)); g.lineTo(px + Math.cos(an + .55) * r, py + Math.sin(an + .55) * r); g.arc(px, py, r, an + .55, an - .55 + TAU); g.closePath(); g.stroke(); g.fill();
      if (q[2] === '@arrow') { g.save(); g.translate(px, py); g.rotate(an); g.strokeStyle = '#5a3418'; g.lineWidth = 3; g.lineCap = 'round'; g.beginPath(); g.moveTo(-6, 0); g.lineTo(6, 0); g.moveTo(1, -5); g.lineTo(6, 0); g.lineTo(1, 5); g.stroke(); g.restore(); } else icon(q[2], px, py, 21);
    }
    if (S.order && own(PLACES.hub.van.need)) {              // the van's order, wherever one is
      let x = 10 + (window.matchMedia && matchMedia('(max-width:520px)').matches ? 0 : 0), y = top + 2; const parts = Object.keys(S.order.need).filter(k => S.order.got[k] < S.order.need[k]);
      if (parts.length) { const w = 30 + parts.length * 44; g.fillStyle = 'rgba(60,36,20,.72)'; rrect(x, y, w, 24, 12); g.fill(); icon('@van', x + 17, y + 12, 26); x += 34; for (const k2 of parts) { const have = count(a, k2), left = S.order.need[k2] - S.order.got[k2]; icon(k2, x + 8, y + 12, 18); text('' + left, x + 28, y + 12.5, 11.5, have >= left ? '#9fe870' : '#fff6d8'); x += 44; } }
    }
    if (joy.on) {
      const dx = joy.x - joy.ox, dy = joy.y - joy.oy, m = hyp(dx, dy) || 1, k2 = Math.min(1, 46 / m);
      g.fillStyle = 'rgba(255,255,255,.16)'; g.strokeStyle = 'rgba(255,255,255,.75)'; g.lineWidth = 3; g.beginPath(); g.arc(joy.ox, joy.oy, 46, 0, TAU); g.fill(); g.stroke();
      g.fillStyle = 'rgba(255,255,255,.9)'; g.beginPath(); g.arc(joy.ox + dx * k2, joy.oy + dy * k2, 19, 0, TAU); g.fill();
    }
    if (travel) { g.fillStyle = 'rgba(30,22,40,' + (1 - Math.abs(travel.t - .3) / .3) + ')'; g.fillRect(0, 0, VW, VH); }
  }
  const costLeftMin = P => { let m = 1e9; for (const p of P.pads) if (!p.locked) m = Math.min(m, costOf(p.u) - (S.places[P.key].paid[p.u.id] || 0)); return m === 1e9 ? 200 : m; };
  function drawPad(P, p, top) {
    const u = p.u, cost = costOf(u), paid = S.places[P.key].paid[u.id] || 0, f = paid / cost, mx = MX(p.x, p.y), my = MY(p.x, p.y), ap = clamp((P.t - p.born) / .35, 0, 1), sc = backOut(ap);
    if (!top) { spr('pad', mx, my, sc); if (ap < 1) return;
    g.save(); diamond(p.x, p.y, .5); g.clip();                                         // the pad fills up from its near corner
    g.fillStyle = 'rgba(255,200,40,.78)'; g.fillRect(mx - 40, my + 16 - 32 * f - 2, 80, 40); g.fillStyle = 'rgba(255,245,170,.9)'; g.fillRect(mx - 40, my + 16 - 32 * f - 2, 80, f > 0 && f < 1 ? 1.6 : 0);
    g.restore();
    return; }
    if (ap < 1) return;
    const afford = !p.locked && S.coins >= cost - paid, bob = Math.sin(now * 2.4 + p.x) * (afford ? 2.5 : 1.5), big = u.mark ? 40 : u.icon[0] === '@' ? 24 : 27, iy = my - 25 - (u.mark ? 8 : 0) + bob;
    if (u.mark) { g.globalAlpha = .25 + .15 * Math.sin(now * 3); g.fillStyle = '#ffe08a'; g.beginPath(); g.arc(mx, iy, 25, 0, TAU); g.fill(); g.globalAlpha = 1; }
    if (p.locked) g.globalAlpha = .8; icon(u.icon, mx, iy, big); g.globalAlpha = 1;
    let str = '' + (cost - paid), ic = 'coin'; if (p.locked) { str = S.places[P.key].done.length + '/' + P.def.goal.need; ic = '@u_lock'; }
    if (cost - paid >= 100000) str = Math.round((cost - paid) / 1000) + 'k';
    g.font = '800 10px ' + FONT; const w = g.measureText(str).width + 21;
    g.fillStyle = afford ? 'rgba(46,120,54,.92)' : 'rgba(60,36,20,.86)'; rrect(mx - w / 2, my - 7.5, w, 15, 7.5); g.fill(); icon(ic, mx - w / 2 + 8, my, 12); text(str, mx + 6, my + .5, 10, afford || p.locked ? '#fff6d8' : '#e8c9a0');
    text(u.rep ? u.n + ' ' + (S.rep[u.rep] + 1) : u.n, mx, iy - big / 2 - 8, 8.5, '#fffaf0', 'rgba(60,36,20,.9)');
  }

  // ------------------------------------------------------------------------------------------------ the page
  let last = 0, running = false, paused = true, saveT = 0, shownCoins = -1, shownCarry = '', shownGoal = '';
  const short = n => n >= 1e7 ? Math.floor(n / 1e6) + 'M' : n >= 100000 ? Math.floor(n / 1000) + 'k' : '' + n;
  function hud() {
    if (S.coins !== shownCoins) { shownCoins = S.coins; $('ncoins').textContent = short(S.coins); }
    const c = player.stack.length + '/' + player.cap; if (c !== shownCarry) { shownCarry = c; $('ncarry').textContent = c; $('carry').classList.toggle('full', player.stack.length >= player.cap); }
    // the small progress marker: pads bought towards this area's landmark, then a tick
    const G = cur.def.goal; let gs;
    if (!G) gs = '@cup_3|' + AREAS.filter(k => S.shown[k]).length + '/' + AREAS.length; else if (beaten(cur.key)) gs = G.icon + '|ok'; else gs = G.icon + '|' + Math.min(G.need, S.places[cur.key].done.length) + '/' + G.need;
    if (gs !== shownGoal) { shownGoal = gs; const q = gs.split('|'); $('gimg').src = pic(q[0]); $('ngoal').innerHTML = q[1] === 'ok' ? '<img src="img/icons/check.webp" alt="done">' : q[1]; $('place').textContent = cur.def.name; }
    if (toastT > 0) { toastT -= 1 / 60; if (toastT <= 0) $('toast').classList.remove('show'); }
  }
  function bump(id) { const e = $(id); e.classList.remove('bump'); void e.offsetWidth; e.classList.add('bump'); }
  function frame(t) {
    requestAnimationFrame(frame); if (!running) return;
    const dt = Math.min(.05, (t - last) / 1000 || 0); last = t; now = t / 1000;
    if (!paused) { step(dt); saveT += dt; if (saveT > 5) { saveT = 0; save(); } }
    draw(dt); hud();
  }
  function setVh() { const v = window.visualViewport, h = Math.round(v ? v.height : innerHeight); document.documentElement.style.setProperty('--vh', h + 'px'); window.scrollTo(0, 0); fit(); }
  for (const k of ['resize', 'orientationchange', 'pageshow', 'fullscreenchange', 'webkitfullscreenchange']) addEventListener(k, () => { setVh(); setTimeout(setVh, 250); setTimeout(setVh, 800); });
  if (window.visualViewport) visualViewport.addEventListener('resize', setVh);
  for (const ms of [0, 100, 400, 1000, 2500]) setTimeout(setVh, ms);

  cv.addEventListener('pointerdown', e => { if (paused) return; audio(); if (joy.on) return; joy.on = true; joy.id = e.pointerId; joy.ox = joy.x = e.clientX; joy.oy = joy.y = e.clientY; auto = null; try { cv.setPointerCapture(e.pointerId); } catch (er) { } e.preventDefault(); });
  cv.addEventListener('pointermove', e => { if (joy.on && e.pointerId === joy.id) { joy.x = e.clientX; joy.y = e.clientY; const dx = joy.x - joy.ox, dy = joy.y - joy.oy, m = hyp(dx, dy); if (m > 70) { joy.ox += dx / m * (m - 70); joy.oy += dy / m * (m - 70); } } });
  const up = e => { if (e.pointerId === joy.id) joy.on = false; };
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up); cv.addEventListener('lostpointercapture', up);
  addEventListener('keydown', e => { keys[e.key] = true; if (e.key.startsWith('Arrow')) e.preventDefault(); if (e.key === 'Escape') { if ($('cups').classList.contains('show')) openCups(false); else openMenu(!$('menu').classList.contains('show')); } audio(); });
  addEventListener('keyup', e => { keys[e.key] = false; });
  addEventListener('blur', () => { for (const k in keys) keys[k] = false; joy.on = false; });
  document.addEventListener('visibilitychange', () => { if (document.hidden) { save(); joy.on = false; } else last = performance.now(); });
  addEventListener('pagehide', save);

  function setMute() { $('bsound').textContent = S.mute ? 'Sound is off' : 'Sound is on'; $('bsound').classList.toggle('off', S.mute); }
  function openMenu(on) { if ($('home').classList.contains('show')) return; $('menu').classList.toggle('show', on); paused = on; joy.on = false; if (on) { save(); const m = Math.floor(S.time / 60); $('mstats').textContent = S.sold + ' things sold · ' + short(S.earned) + ' coins earned · ' + m + ' min played'; } else last = performance.now(); }
  // The cups: one row each, the three sizes (won ones in colour), and how far the count has got.
  function openCups(on) {
    $('cups').classList.toggle('show', on); if (!on) { openMenu(true); return; } $('menu').classList.remove('show');
    let h = ''; for (const c of CUPS) { const lv = S.cups[c.id] || 0, v = Math.floor(stat(c.stat)), goal = c.t[Math.min(lv, 2)];
      h += '<div class="cr">' + img(c.icon, 'ci') + '<div class="cb"><i style="width:' + clamp(v / goal * 100, 0, 100) + '%"></i><b>' + short(v) + (lv < 3 ? ' / ' + short(goal) : '') + '</b></div>' + [1, 2, 3].map(i => img('@cup_' + i, 'cc' + (i <= lv ? ' on' : ''))).join('') + '</div>'; }
    $('cuplist').innerHTML = h;
  }
  $('bmenu').onclick = () => { audio(); openMenu(true); };
  $('bresume').onclick = () => openMenu(false);
  $('bcups').onclick = () => openCups(true); $('bcupsx').onclick = () => openCups(false);
  $('bsound').onclick = () => { S.mute = !S.mute; setMute(); save(); audio(); if (!S.mute) SFX.coin(); };
  function reset() { S = fresh(); FX.length = FLY.length = TXT.length = 0; travel = auto = null; build(); moved = 0; shownGoal = ''; save(); }
  $('breset').onclick = () => { const b = $('breset'); if (b.dataset.sure) { delete b.dataset.sure; b.textContent = 'Start over'; reset(); openMenu(false); } else { b.dataset.sure = 1; b.textContent = 'Really start over? Tap again'; setTimeout(() => { delete b.dataset.sure; b.textContent = 'Start over'; }, 3500); } };
  $('play').onclick = () => { audio(); $('home').classList.remove('show'); paused = false; last = performance.now(); setVh(); };
  // The arcade's home button: close a panel, else an area -> the green, the green -> the title card, the title card -> leave.
  window.__bBack = () => {
    if ($('home').classList.contains('show') || !running) return false;
    if ($('cups').classList.contains('show')) { openCups(false); return true; }
    if ($('menu').classList.contains('show')) { openMenu(false); return true; }
    save();
    if (cur.key !== 'hub') { travel = null; enter('hub', cur.key); return true; }
    $('home').classList.add('show'); paused = true; joy.on = false; $('play').textContent = 'Carry on'; return true;
  };
  const fsRoot = document.documentElement, fsOn = () => !!(document.fullscreenElement || document.webkitFullscreenElement);
  if (!(fsRoot.requestFullscreen || fsRoot.webkitRequestFullscreen)) $('fs').style.display = 'none';
  $('fs').onclick = () => { try { if (fsOn()) (document.exitFullscreen || document.webkitExitFullscreen).call(document); else { const p = (fsRoot.requestFullscreen || fsRoot.webkitRequestFullscreen).call(fsRoot, { navigationUI: 'hide' }); if (p && p.catch) p.catch(() => { }); } } catch (e) { } };
  for (const k of ['fullscreenchange', 'webkitfullscreenchange']) addEventListener(k, () => { $('fs').textContent = fsOn() ? 'Leave full screen' : 'Full screen'; });
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === '127.0.0.1' || location.hostname === 'localhost')) navigator.serviceWorker.register('../sw.js').catch(() => { });

  load(); setMute(); setVh();
  loadArt().then(() => {
    build(); running = true; last = performance.now(); requestAnimationFrame(frame);
    const s = AT.sprites.hand_1_0, c = $('hero'); if (s && c) { const x = c.getContext('2d'); c.width = s[3]; c.height = s[4]; x.drawImage(AT.sheets[s[0]], s[1], s[2], s[3], s[4], 0, 0, s[3], s[4]); }
    $('play').disabled = false; $('play').textContent = S.time > 5 ? 'Carry on' : 'Play'; document.title = 'Bushelby';
  });

  // ------------------------------------------------------------------------------------------------ test hook
  // __b.play() leaves the title page; go(x, y) walks the player there (walk: round the solids); skip(s) runs s seconds
  // at once; state() reports; give(n) adds coins; place(key) jumps to a place; buy(id) buys a pad; beat(key) buys an
  // area's landmark and shows its trophy; bot(minutes, opts) plays by itself and reports (see below).
  const sim = sec => { const n = Math.max(1, Math.round(sec * 20)); for (let i = 0; i < n; i++) step(.05); };
  window.__b = {
    play() { $('play').onclick(); return true; },
    go(x, y) { auto = { x, y }; return true; },
    walk(x, y) { auto = { x, y, nav: 1 }; return true; },
    jump(x, y) { player.x = x; player.y = y; auto = null; return true; },
    skip(sec) { const n = Math.round(sec * 30); for (let i = 0; i < n; i++) step(1 / 30); return this.state(); },
    give(n) { S.coins += n; return S.coins; },
    place(key) { travel = null; enter(key, 'hub'); const st = cur.def.start; if (key === 'hub') { player.x = st[0]; player.y = st[1]; } return key; },
    buy(id) { for (const k in W) { const u = PLACES[k].unlocks.concat(PLACES[k].repeat || []).find(u => u.id === id); if (u && (u.rep || !DONE.has(id))) { unlock(W[k], { u, x: player.x, y: player.y }); return true; } } return false; },
    beat(key) { const ok = this.buy(PLACES[key].goal.id); S.shown[key] = 1; refreshAll(); return ok; },
    carry(gd, n) { for (let i = 0; i < n && player.stack.length < player.cap; i++) player.stack.push({ g: gd, t: 1 }); return player.stack.length; },
    save() { save(); return localStorage.getItem(KEY); },
    reset() { reset(); return true; },
    menu(on) { openMenu(on); return true; },
    cups(on) { openCups(on); return true; },
    state() {
      const P = cur, sp = S.places[P.key];
      return JSON.stringify({ ready: running, place: P.key, x: +player.x.toFixed(2), y: +player.y.toFixed(2), coins: S.coins, carry: player.stack.length, cap: player.cap, speed: +player.speed.toFixed(2), goods: player.stack.map(i => i.g).join(','),
        pile: Math.floor(P.pile.n), done: sp.done, paid: sp.paid, pads: P.pads.map(p => p.u.id + (p.locked ? '(locked)' : '') + '@' + p.x + ',' + p.y), customers: P.customers.length, helpers: P.helpers.map(h => h.id), sold: S.sold, earned: S.earned,
        stock: P.counter ? P.counter.stock.length : P.shelves ? P.shelves.filter(s => s.on).map(s => s.good + ':' + s.stock).join(',') : '', loose: P.loose.length, makers: (P.makers || []).filter(m => m.on).map(m => m.def.id + ':' + JSON.stringify(m.stock) + '>' + m.out).join(' '),
        truck: P.truck ? P.truck.st + ':' + P.truck.load.length : '', order: S.order, olv: S.olv, open: AREAS.filter(isOpen), beaten: AREAS.filter(beaten), shown: S.shown, rep: S.rep, cups: S.cups, stats: S.stats,
        hint: $('hint').textContent || ($('hint').innerHTML ? 'pictures' : ''), time: Math.round(S.time), fin: S.fin, view: VW + 'x' + VH, zoom: Z, home: $('home').classList.contains('show') });
    },
    bot(minutes, opt) { return bot(minutes, opt || {}); },
    get S() { return S; }, get W() { return W; }, get player() { return player; }
  };

  // ------------------------------------------------------------------------------------------------ the bot
  // A plain greedy player for timing: it always saves for the cheapest open pad, works the newest area it can, walks
  // every step (doorways included), and collects the other trays on a round every few minutes. After the last pad it
  // fills the van's orders and buys the green's repeating pads. It returns a log with the minute of every purchase.
  function bot(minutes, opt) {
    const t0 = S.time, end = t0 + minutes * 60, log = [], ev = [], T = () => ((S.time - t0) / 60).toFixed(1), P = () => cur, a = player;
    let guard = 0, lastRound = S.time, spentRep = 0, orderPaid = 0;
    const over = () => S.time >= end || ++guard > 400000;
    const go = (x, y, max) => { auto = { x, y, nav: 1 }; let t = 0; while (auto && t < (max || 25)) { step(.05); t += .05; } auto = null; };
    const to = key => {                                     // walk to another place through the green
      if (cur.key === key) return true; if (key !== 'hub' && !isOpen(key)) return false;
      for (let hop = 0; hop < 2 && cur.key !== key; hop++) { const d = cur.def.doors.find(d => d.to === key) || cur.def.doors.find(d => d.to === 'hub'), from = cur.key; go(d.x, d.y, 40); let t = 0; while (cur.key === from && t < 3) { sim(.1); t += .1; } sim(.4); }
      return cur.key === key;
    };
    const tray = () => { const pl = P().pile; if (pl.n >= 1) { go(pl.x, pl.y + .6, 20); sim(.7); } };
    const free = () => a.cap - a.stack.length;
    // fetch up to n of a good from wherever it comes from; best effort
    const fetch = (gd, n) => {
      n = Math.min(n, free()); if (n <= 0) return; const have = count(a, gd), done = () => count(a, gd) - have >= n || free() <= 0;
      for (const k of AREAS) { if (!isOpen(k) || done()) continue; const Q = W[k];
        const beds = (Q.beds || []).filter(b => b.on && b.def.good === gd), trees = (Q.trees || []).filter(t => t.on && t.def.good === gd), pals = (Q.pallets || []).filter(p => p.on && p.good === gd), mks = (Q.makers || []).filter(m => m.on && m.def.out === gd && m.def.id !== 'cooler');
        if (!beds.length && !trees.length && !pals.length && !mks.length) continue; if (!to(k)) continue;
        for (let rep = 0; rep < 3 && !done(); rep++) {
          for (const b of beds) { if (done()) break; go(b.def.x - .9, b.def.y - .4); go(b.def.x + .9, b.def.y - .4); go(b.def.x + .9, b.def.y + .4); go(b.def.x - .9, b.def.y + .4); }
          for (const t of trees) { if (done()) break; if (t.n >= 2) { go(t.x + .8, t.y + .8); sim(.8); } for (let i = 0; i < 12 && !done(); i++) { const o = Q.loose.filter(o => o.g === gd).sort((p, q) => hyp(p.x - a.x, p.y - a.y) - hyp(q.x - a.x, q.y - a.y))[0]; if (!o) break; go(o.x, o.y, 6); sim(.1); } }
          for (const p of pals) { go(p.def.x + 1.05, p.def.y); sim(1.2); }
          for (const m of mks) { if (m.def.kind === 'pen') { for (let i = 0; i < 14 && !done(); i++) { const o = Q.loose.filter(o => o.g === gd).sort((p, q) => hyp(p.x - a.x, p.y - a.y) - hyp(q.x - a.x, q.y - a.y))[0]; if (!o) break; go(o.x, o.y, 6); sim(.1); } } else if (m.out >= 1) { go(m.ax, m.ay); sim(.8); } }
          if (!done() && (beds.length || trees.length)) sim(2); else break;
        }
      }
    };
    const WORK = {
      garden() {
        const Q = W.garden; if (!to('garden')) return;
        const beds = Q.beds.filter(b => b.on).sort((p, q) => GOODS[q.def.good].v - GOODS[p.def.good].v);
        for (const b of beds) { if (free() <= 0) break; if (!b.plants.some(p => p.t >= GOODS[b.def.good].t * Q.grow)) continue; go(b.def.x - .9, b.def.y - .4); go(b.def.x + .9, b.def.y - .4); go(b.def.x + .9, b.def.y + .4); go(b.def.x - .9, b.def.y + .4); }
        go(8.5, 2.0); for (let i = 0; i < 60 && (a.stack.length || (Q.counter.stock.length && !Q.helpers.some(h => h.job === 'keeper'))); i++) sim(.2);
        tray();
      },
      shop() {
        const Q = W.shop; if (!to('shop')) return;
        const sh = Q.shelves.filter(s => s.on).sort((p, q) => (p.stock / p.cap) - (q.stock / q.cap)).slice(0, 3);
        for (const s of sh) { if (s.stock + s.incoming >= s.cap) continue; const pal = Q.pallets.find(p => p.good === s.good); go(pal.def.x + 1.05, pal.def.y); sim(.9); }
        for (const s of sh) { go(s.ax, s.ay); sim(.9); }
        if (!Q.helpers.some(h => h.job === 'cashier')) { const c = Q.def.till.cashier; go(c[0], c[1]); for (let i = 0; i < 25 && Q.customers.some(c2 => c2.st === 'till'); i++) sim(.2); }
        tray();
      },
      orchard() {
        const Q = W.orchard; if (!to('orchard')) return;
        if (!Q.helpers.some(h => h.job === 'shaker')) for (const t of Q.trees) if (t.on && t.n >= 3 && nav(Q) && field(Q, t.x + .8, t.y + .8)[cellOf(nav(Q), a.x, a.y)] < 60000) { go(t.x + .8, t.y + .8); sim(.7); }
        for (let i = 0; i < 40 && free() > 0; i++) { const o = Q.loose.filter(o => o.z < .3).sort((p, q) => hyp(p.x - a.x, p.y - a.y) - hyp(q.x - a.x, q.y - a.y))[0]; if (!o) break; go(o.x, o.y, 8); sim(.1); }
        const pr = Q.makers[0]; if (pr.on) { go(pr.ax, pr.ay); sim(1.2); }
        go(13, 2.0); for (let i = 0; i < 50 && (a.stack.length || (Q.counter.stock.length && !Q.helpers.some(h => h.job === 'keeper'))); i++) sim(.2);
        tray();
      },
      barn() {
        const Q = W.barn; if (!isOpen('barn')) return;
        if (!Q.helpers.some(h => h.job === 'porter')) { const needs = []; for (const m of Q.makers) if (m.on) { const k = Object.keys(m.def.in)[0], r = room(Q, m, k); if (r >= 4) needs.push([k, r]); } if (needs.length) { const share = Math.floor(a.cap / needs.length); for (const q of needs) fetch(q[0], Math.min(q[1], share)); } }
        if (!to('barn')) return;
        for (const m of Q.makers) if (m.on && a.stack.some(i => m.def.in[i.g])) { go(m.ax, m.ay); sim(1.4); }
        for (let i = 0; i < 40 && free() > 0; i++) { const o = Q.loose.sort((p, q) => hyp(p.x - a.x, p.y - a.y) - hyp(q.x - a.x, q.y - a.y))[0]; if (!o) break; go(o.x, o.y, 8); sim(.1); }
        if (a.stack.some(i => Q.truck.def.goods.includes(i.g))) { go(Q.truck.def.drop[0], Q.truck.def.drop[1]); for (let i = 0; i < 40 && a.stack.some(i2 => Q.truck.def.goods.includes(i2.g)); i++) sim(.2); }
        tray(); if (!Q.loose.length) sim(1.5);
      },
      cafe() {
        const Q = W.cafe; if (!isOpen('cafe')) return;
        if (!Q.helpers.some(h => h.job === 'porter')) { const needs = {}; for (const m of Q.makers) if (m.on) for (const k in m.def.in) { const r = room(Q, m, k); if (r >= 3) needs[k] = (needs[k] || 0) + r; } const ks = Object.keys(needs); if (ks.length) { const share = Math.max(2, Math.floor(a.cap / ks.length)); for (const k of ks) fetch(k, Math.min(needs[k], share)); } }
        if (!to('cafe')) return;
        for (let round = 0; round < 3; round++) {
          for (const m of Q.makers) if (m.on && (m.out >= 1 || a.stack.some(i => m.def.in[i.g]))) { go(m.ax, m.ay); sim(1.0); }
          for (const t of Q.tables) if (t.on && t.cust && t.cust.st === 'wait' && count(a, t.cust.want)) { go(t.x + .8, t.y + .6); sim(.5); }
          tray(); sim(1.5);
        }
      }
    };
    const round = () => { for (const k of AREAS.concat('hub')) if ((k === 'hub' || isOpen(k)) && W[k].pile.n >= 60) { to(k); tray(); } lastRound = S.time; };
    const allPads = () => { const L = []; for (const k in W) if (k === 'hub' || isOpen(k)) for (const p of W[k].pads) if (!p.locked && (!p.u.rep || opt.late)) L.push([k, p, costOf(p.u) - (S.places[k].paid[p.u.id] || 0)]); return L.sort((p, q) => p[2] - q[2]); };
    const buy = q => { const id = q[1].u.id, before = q[1].u.rep ? S.rep[q[1].u.rep] : DONE.has(id); if (!to(q[0])) return; go(q[1].x + 1.3, q[1].y + .2, 30); go(q[1].x, q[1].y, 8); for (let i = 0; i < 80 && (q[1].u.rep ? S.rep[q[1].u.rep] === before : !DONE.has(id)) && S.coins > 0; i++) sim(.1);
      if (q[1].u.rep ? S.rep[q[1].u.rep] !== before : DONE.has(id)) { log.push(T() + ' ' + id + (q[1].u.rep ? S.rep[q[1].u.rep] : '')); if (q[1].u.rep) spentRep += q[2]; if (q[1].u.mark) { ev.push(T() + ' min: ' + q[0] + ' beaten'); to('hub'); sim(2.5); } } else go(q[1].x + 1.5, q[1].y + 1.5, 6); };
    const doOrder = () => { if (!S.order) { to('hub'); sim(1); return; } const before = S.stats.orders, e0 = W.hub.pile.n; for (const k in S.order.need) { const left = S.order.need[k] - S.order.got[k] - count(a, k); if (left > 0) fetch(k, left); } to('hub'); const z = W.hub.def.van.zone; go((z[0] + z[2]) / 2, z[1] + .6); sim(2.5); if (S.stats.orders > before) { orderPaid += W.hub.pile.n - e0; tray(); } };
    const total = () => { let n = 0, m = 0; for (const k in PLACES) { n += S.places[k].done.length; m += PLACES[k].unlocks.length; } return [n, m]; };
    if ($('home').classList.contains('show')) $('home').classList.remove('show');
    while (!over()) {
      const L = allPads(), tt = total();
      if (tt[0] >= tt[1] && !opt.late) break;
      const q = L.find(q => !q[1].u.rep) || L[0];
      if (q && S.coins >= q[2]) { buy(q); continue; }
      if (opt.late && tt[0] >= tt[1]) { const r = L[0]; if (r && S.coins >= r[2]) { buy(r); continue; } }
      if (S.time - lastRound > 150) { round(); continue; }
      if (opt.late && tt[0] >= tt[1]) { doOrder(); if (S.time - lastRound > 60) round(); const o = AREAS.filter(isOpen); WORK[o[Math.floor(Math.random() * o.length)]](); continue; }
      const open = AREAS.filter(isOpen), newest = open[open.length - 1];
      WORK[opt.only || newest]();
      if (S.order && isOpen('orchard') && Math.random() < .12) doOrder();
    }
    const tt = total();
    return JSON.stringify({ minutes: +T(), pads: tt[0] + '/' + tt[1], coins: S.coins, earned: S.earned, events: ev, rep: S.rep, repSpent: spentRep, orders: S.stats.orders, orderPaid, by: Object.keys(W).map(k => k + ':' + Math.round(W[k].tot || 0)).join(' '), cups: Object.values(S.cups).reduce((p, q) => p + q, 0), log: log.join(', ') });
  }
})();
