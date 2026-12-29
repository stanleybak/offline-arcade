'use strict';
// game.js : Bushelby's engine. One walk-about loop shared by every place in data.js:
//   sources (garden beds, stockroom pallets) -> the pannier on somebody's back -> sinks (market counter, shop shelves)
//   -> customers -> coins on the tray -> the purse -> pads that buy the next thing.
// Layout of this file: helpers and pictures, save, sound, building a place, finding a way, the simulation (step),
// drawing (draw), input and the page's buttons, and the test hook window.__b.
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
  const ICONS = ['coin', 'storage', 'check', 'lock'].concat(Object.keys(GOODS));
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
  function icon(name, mx, my, size) {
    if (name[0] === '@') {                                  // a sprite used as an icon: fitted into the box, centred
      const s = AT.sprites[name.slice(1)]; if (!s) return; const f = size / Math.max(s[3], s[4]);
      g.drawImage(AT.sheets[s[0]], s[1], s[2], s[3], s[4], mx - s[3] * f / 2, my - s[4] * f / 2, s[3] * f, s[4] * f); return;
    }
    const im = ICON[name]; if (im && im.complete && im.naturalWidth) g.drawImage(im, mx - size / 2, my - size / 2, size, size);
  }

  // ------------------------------------------------------------------------------------------------ save
  const KEY = 'bushelby.save.v1';
  function fresh() { return { v: 1, coins: 0, cap: 0, spd: 0, place: 'garden', mute: false, hint: 0, hint2: 0, sold: 0, earned: 0, time: 0, fin: false, stack: [], places: { garden: { done: [], paid: {}, pile: 0, stock: [] }, shop: { done: [], paid: {}, pile: 0, stock: {} } } }; }
  // Copies what is usable out of a stored save, field by field, so an older or damaged save keeps what it can.
  function sanitize(o) {
    const s = fresh(); if (!o || typeof o !== 'object') return s;
    const int = (v, a, b, d) => { v = Math.floor(+v); return isFinite(v) ? clamp(v, a, b) : d; };
    s.coins = int(o.coins, 0, 1e9, 0); s.cap = int(o.cap, 0, CAPS.length - 1, 0); s.spd = int(o.spd, 0, SPEEDS.length - 1, 0);
    s.place = PLACES[o.place] ? o.place : 'garden'; s.mute = !!o.mute; s.hint = int(o.hint, 0, 9, 0); s.hint2 = int(o.hint2, 0, 9, 0);
    s.sold = int(o.sold, 0, 1e9, 0); s.earned = int(o.earned, 0, 1e9, 0); s.time = int(o.time, 0, 1e9, 0); s.fin = !!o.fin;
    if (Array.isArray(o.stack)) s.stack = o.stack.filter(x => GOODS[x]).slice(0, CAPS[s.cap]);
    for (const p in PLACES) {
      const a = o.places && o.places[p], b = s.places[p]; if (!a || typeof a !== 'object') continue;
      const ids = PLACES[p].unlocks.map(u => u.id);
      if (Array.isArray(a.done)) b.done = ids.filter(i => a.done.includes(i));
      if (a.paid && typeof a.paid === 'object') for (const i of ids) if (a.paid[i] > 0) b.paid[i] = int(a.paid[i], 0, 1e7, 0);
      b.pile = int(a.pile, 0, 1e7, 0);
      if (p === 'garden' && Array.isArray(a.stock)) b.stock = a.stock.filter(x => GOODS[x]).slice(0, 40);
      if (p === 'shop' && a.stock && typeof a.stock === 'object') for (const k in GOODS) if (a.stock[k] > 0) b.stock[k] = int(a.stock[k], 0, 20, 0);
    }
    if (s.place === 'shop' && !s.places.garden.done.includes('shop')) s.place = 'garden';
    return s;
  }
  let S = fresh();
  function load() { try { S = sanitize(JSON.parse(localStorage.getItem(KEY) || 'null')); } catch (e) { S = fresh(); } }
  function save() {
    if (!W) return;
    S.stack = player.stack.map(i => i.g);
    for (const p in W) { const P = W[p], sp = S.places[p]; sp.pile = Math.floor(P.pile.n); if (P.counter) sp.stock = P.counter.stock.slice(); if (P.shelves) { sp.stock = {}; for (const s of P.shelves) if (s.stock) sp.stock[s.good] = s.stock; } }
    try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* private mode or full: the game goes on unsaved */ }
  }

  // ------------------------------------------------------------------------------------------------ sound
  let AC = null, quiet = false;
  function audio() { if (!AC) { try { AC = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { AC = null; } } if (AC && AC.state === 'suspended') AC.resume().catch(() => { }); }
  function tone(f, dur, type, vol, slide, delay) {
    if (!AC || S.mute || quiet || AC.state !== 'running') return;
    const t = AC.currentTime + (delay || 0), o = AC.createOscillator(), v = AC.createGain();
    o.type = type || 'sine'; o.frequency.setValueAtTime(f, t); if (slide) o.frequency.exponentialRampToValueAtTime(f * slide, t + dur);
    v.gain.setValueAtTime(0, t); v.gain.linearRampToValueAtTime(vol || .12, t + .008); v.gain.exponentialRampToValueAtTime(.0008, t + dur);
    o.connect(v); v.connect(AC.destination); o.start(t); o.stop(t + dur + .02);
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
    door() { tone(300, .25, 'sine', .08, 1.8); },
    full() { tone(200, .12, 'sine', .08, .8); }
  };

  // ------------------------------------------------------------------------------------------------ building the world
  // W[place] holds everything that moves or changes in a place; the fixed description stays in PLACES[place].
  let W = null, player = null, cur = null;
  const STEP = .2;                    // height of one carried thing in a stack
  const R_BODY = .3, FX = [], FLY = [], TXT = [];
  function mkActor(who, x, y, cap, speed) { return { who, x, y, dir: 1, moving: false, dist: 0, vx: 0, vy: 0, swx: 0, swy: 0, stack: [], cap, speed, pickT: 0, putT: 0, alpha: 1, stepT: 0 }; }
  function has(P, id) { return !id || S.places[P.key].done.includes(id); }
  function build() {
    W = {};
    for (const key in PLACES) {
      const D = PLACES[key], sp = S.places[key], P = W[key] = { key, def: D, t: 0, customers: [], helpers: [], pile: { x: D.tray[0], y: D.tray[1], n: sp.pile, show: sp.pile }, custT: 1, serveT: 0, pads: [], nav: null, fields: {} };
      if (D.beds) P.beds = D.beds.map(b => ({ def: b, plants: [0, 1, 2, 3, 4, 5].map(i => ({ x: b.x + (i % 3 - 1) * .75, y: b.y + (i < 3 ? -.4 : .4), t: 999, pop: 0, shake: 0 })), born: 0 }));
      if (D.counter) P.counter = { def: D.counter, stock: sp.stock.slice(0, D.counter.cap), incoming: 0 };
      if (D.shelves) P.shelves = D.shelves.map(s => ({ def: s, good: s.good, stock: Math.min(sp.stock[s.good] || 0, 10), incoming: 0, born: 0, ax: s.x, ay: s.y + .95 }));
      if (D.pallets) P.pallets = D.pallets.map(p => ({ def: p, good: p.good, n: p.cap, t: 0 }));
      refresh(P);
    }
    cur = W[S.place]; player = mkActor('hand', cur.def.start[0], cur.def.start[1], CAPS[S.cap], SPEEDS[S.spd]);
    player.stack = S.stack.map(gd => ({ g: gd, t: 1 }));
    cam.x = MX(player.x, player.y); cam.y = MY(player.x, player.y);
  }
  // Called after every unlock: which things exist, what is solid, who works here, which pads show.
  function refresh(P) {
    const D = P.def, sol = P.solids = [];
    for (const p of D.props) if (p[3] && p[3].solid && has(P, p[3].need)) { const s = p[3].solid; sol.push([p[1] + s[0], p[2] + s[1], p[1] + s[2], p[2] + s[3]]); }
    if (P.shelves) for (const s of P.shelves) { s.on = has(P, s.def.need); s.cap = has(P, 'deep') ? 10 : s.def.cap; if (s.on) sol.push([s.def.x - .92, s.def.y - .34, s.def.x + .92, s.def.y + .34]); }
    if (P.pallets) for (const p of P.pallets) { p.on = has(P, p.def.need); if (p.on) sol.push([p.def.x - .55, p.def.y - .55, p.def.x + .55, p.def.y + .55]); }
    if (D.till) sol.push([D.till.x - .85, D.till.y - .32, D.till.x + .85, D.till.y + .32]);
    if (P.beds) for (const b of P.beds) b.on = has(P, b.def.need);
    P.nav = null; P.fields = {};
    // helpers
    const want = [];
    if (P.key === 'garden') { if (has(P, 'keeper')) want.push('keeper'); if (has(P, 'picker')) want.push('picker'); if (has(P, 'picker2')) want.push('picker2'); }
    else { if (has(P, 'cashier')) want.push('cashier'); if (has(P, 'stocker')) want.push('stocker'); if (has(P, 'stocker2')) want.push('stocker2'); }
    for (const job of want) if (!P.helpers.some(h => h.job === job)) {
      const post = job === 'keeper' ? D.counter.keeper : job === 'cashier' ? D.till.cashier : D.start;
      const h = mkActor('help', post[0], post[1], job.startsWith('picker') ? 6 : 4, 3.4); h.job = job; h.post = post; h.dir = 6; h.st = 'idle'; h.born = P.t; P.helpers.push(h);
    }
    // pads: the next two things to buy, in order
    const todo = D.unlocks.filter(u => !S.places[P.key].done.includes(u.id)).slice(0, 2);
    P.pads = todo.map(u => {
      const old = P.pads.find(p => p.u === u); if (old) return old;
      let x = u.x, y = u.y;
      if (u.at) { const b = (D.beds || []).find(b => b.id === u.at), s = (D.shelves || []).find(s => s.id === u.at); if (b) { x = b.x; y = b.y; } if (s) { x = s.x; y = s.y + 1.35; } }
      return { u, x, y, armed: false, t: 0, acc: 0, born: P.t, flyT: 0 };
    });
  }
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
    const c = DIRX[a.dir], s = DIRY[a.dir], front = a.who !== 'hand' && a.who !== 'help', off = front ? .25 : -.27, two = n > 10, col = Math.floor(i / 10), row = i % 10;
    const side = two ? (col ? -.19 : .19) : 0, k = Math.pow((row + 1) / 10, 1.4);
    const bob = a.moving ? Math.abs(Math.sin(a.dist / 1.3 * TAU)) * .03 : 0;
    return [a.x + c * off - s * side + a.swx * k, a.y + s * off + c * side + a.swy * k, (front ? .5 : .7) + row * STEP + bob];
  }
  function flyTo(P, sprite, from, to, dur, arc, done) { FLY.push({ P, sprite, from, to, t: 0, dur, arc, done }); }   // P: the place it is seen in
  function take(a, gd, from) {                              // a thing leaves `from` [x, y, z] and lands on a's stack
    a.stack.push({ g: gd, t: 0, from });
  }
  // Picks one thing if a source is in reach. only: a good the carrier is after (helpers), or null.
  function tryPick(P, a, dt, only, limit) {
    a.pickT -= dt; if (a.pickT > 0 || a.stack.length >= (limit || a.cap)) return false;
    if (P.beds) for (const b of P.beds) {
      if (!b.on || Math.abs(a.x - b.def.x) > 2 || Math.abs(a.y - b.def.y) > 1.7) continue;
      for (const p of b.plants) if (p.t >= GOODS[b.def.good].t * P.grow && hyp(p.x - a.x, p.y - a.y) < .62) {
        p.t = 0; p.pop = 1; take(a, b.def.good, [p.x, p.y, .3]); a.pickT = .07; if (P === cur) { puff(p.x, p.y, '#8fd04a', 5); if (a === player) SFX.pick(); } return true;
      }
    }
    if (P.pallets) for (const p of P.pallets) {
      if (!p.on || p.n < 1 || (only && only !== p.good) || hyp(p.def.x - a.x, p.def.y - a.y) > 1.3) continue;
      if (a === player && !wanted(P, p.good)) continue;
      p.n--; take(a, p.good, [p.def.x, p.def.y, .2 + p.n * .1]); a.pickT = .11; if (P === cur && a === player) SFX.pick(); return true;
    }
    return false;
  }
  // The player takes a crate only if its shelf still has room for it (counting what is already on the way).
  function wanted(P, gd) { const s = P.shelves.find(s => s.good === gd); return s && s.on && s.stock + s.incoming + player.stack.filter(i => i.g === gd).length < s.cap; }
  function tryPut(P, a, dt) {
    a.putT -= dt; if (a.putT > 0 || !a.stack.length) return false;
    if (P.counter) {
      const C = P.counter, z = C.def.zone; if (a.x < z[0] || a.x > z[2] || a.y < z[1] || a.y > z[3] || C.stock.length + C.incoming >= C.def.cap) return false;
      const it = a.stack[a.stack.length - 1]; if (it.t < 1) return false;
      a.stack.pop(); C.incoming++; const n = C.stock.length + C.incoming - 1, from = stackPos(a, a.stack.length, a.stack.length + 1);
      flyTo(P, 'i_' + it.g, from, counterSlot(C, n), .26, .7, () => { C.incoming--; C.stock.push(it.g); if (P === cur) SFX.put(); }); a.putT = .08; return true;
    }
    if (P.shelves) for (const s of P.shelves) {
      if (!s.on || s.stock + s.incoming >= s.cap || hyp(s.ax - a.x, s.ay - a.y) > 1.05) continue;
      let k = -1; for (let i = a.stack.length - 1; i >= 0; i--) if (a.stack[i].g === s.good && a.stack[i].t >= 1) { k = i; break; }
      if (k < 0) continue;
      const from = stackPos(a, k, a.stack.length); a.stack.splice(k, 1); s.incoming++;
      flyTo(P, 'i_' + s.good, from, shelfSlot(s, s.stock + s.incoming - 1), .28, .6, () => { s.incoming--; s.stock++; if (P === cur) SFX.put(); }); a.putT = .1; return true;
    }
    return false;
  }
  function counterSlot(C, n) { const k = n % 12, r = Math.floor(n / 12); return [C.def.x - 1.02 + (k % 6) * .5 + r * .12, C.def.y + (k < 6 ? -.14 : .16), .59 + r * .2]; }
  function shelfSlot(s, n) { const per = s.cap > 6 ? 5 : 3, tier = Math.floor(n / per) % 2, k = n % per; return [s.def.x + (k - (per - 1) / 2) * (per === 5 ? .34 : .56), s.def.y + .06, tier ? .68 : .22]; }

  // ------------------------------------------------------------------------------------------------ small effects
  function puff(x, y, col, n) { for (let i = 0; i < n; i++) FX.push({ x: x + (Math.random() - .5) * .3, y: y + (Math.random() - .5) * .3, z: .1 + Math.random() * .2, vx: (Math.random() - .5) * 1.2, vy: (Math.random() - .5) * 1.2, vz: .8 + Math.random() * 1.4, t: 0, life: .45 + Math.random() * .2, col, r: 2 + Math.random() * 2 }); }
  function dust(a) { FX.push({ x: a.x - DIRX[a.dir] * .12, y: a.y - DIRY[a.dir] * .12, z: .03, vx: -a.vx * .08, vy: -a.vy * .08, vz: .25, t: 0, life: .5, col: '#f3e6c0', r: 3.2, dust: 1 }); }
  function burst(x, y) { const C = ['#ffd23f', '#ff7fb0', '#4db8ff', '#fff8e6', '#8fd04a', '#ff9a3c']; for (let i = 0; i < 36; i++) { const a = Math.random() * TAU, v = 1.5 + Math.random() * 2.5; FX.push({ x, y, z: .3, vx: Math.cos(a) * v, vy: Math.sin(a) * v, vz: 3 + Math.random() * 3.5, t: 0, life: .9 + Math.random() * .5, col: C[i % C.length], r: 2.4 + Math.random() * 2, conf: 1, grav: 9 }); } }
  function floatText(text, x, y, z, col) { TXT.push({ text, x, y, z, t: 0, col: col || '#fff8e6' }); }
  let toastT = 0;
  function toast(msg, secs) { const e = $('toast'); e.textContent = msg; e.classList.add('show'); toastT = secs || 3.5; }

  // ------------------------------------------------------------------------------------------------ the simulation
  const joy = { on: false, id: -1, ox: 0, oy: 0, x: 0, y: 0 }, keys = {};
  let auto = null, travel = null, doorT = 0, moved = 0, fullT = 0;
  function step(dt) {
    S.time += dt; comboT -= dt;
    for (const key in W) { const P = W[key]; if (key !== 'garden' && !has(W.garden, 'shop')) continue; quiet = P !== cur; tickPlace(P, dt); }
    quiet = false;
    tickPlayer(dt);
    for (let i = FLY.length - 1; i >= 0; i--) { const f = FLY[i]; f.t += dt / f.dur; if (f.t >= 1) { FLY.splice(i, 1); if (f.done) f.done(); } }
    for (let i = FX.length - 1; i >= 0; i--) { const p = FX[i]; p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; if (p.grav) { p.vz -= p.grav * dt; if (p.z < 0) { p.z = 0; p.vz *= -.3; p.vx *= .5; p.vy *= .5; } } if (p.t > p.life) FX.splice(i, 1); }
    for (let i = TXT.length - 1; i >= 0; i--) { TXT[i].t += dt; if (TXT[i].t > 1.1) TXT.splice(i, 1); }
  }
  function tickPlayer(dt) {
    const P = cur, a = player; a.cap = CAPS[S.cap]; a.speed = SPEEDS[S.spd];
    let vx = 0, vy = 0;
    if (travel) { travel.t += dt; if (travel.t >= .3 && !travel.done) { travel.done = true; enter(travel.to); } if (travel.t >= .6) travel = null; }
    else if (auto) { const dx = auto.x - a.x, dy = auto.y - a.y, d = hyp(dx, dy); if (d < .12) auto = null; else { vx = dx / d; vy = dy / d; } }
    else {
      let sx = 0, sy = 0;
      if (joy.on) { sx = joy.x - joy.ox; sy = joy.y - joy.oy; const m = hyp(sx, sy), R = 46; if (m < 7) sx = sy = 0; else { const k = Math.min(1, m / R) / m; sx *= k; sy *= k; } }
      else { sx = (keys.ArrowRight || keys.d ? 1 : 0) - (keys.ArrowLeft || keys.a ? 1 : 0); sy = (keys.ArrowDown || keys.s ? 1 : 0) - (keys.ArrowUp || keys.w ? 1 : 0); }
      if (sx || sy) { const wx = sx / 32 + sy / 16, wy = sy / 16 - sx / 32, m = hyp(wx, wy), f = Math.min(1, hyp(sx, sy)); vx = wx / m * f; vy = wy / m * f; }
    }
    const sp = a.speed; a.vx = vx * sp; a.vy = vy * sp; a.moving = hyp(vx, vy) > .05;
    if (a.moving) {
      let nx = a.x + a.vx * dt, ny = a.y + a.vy * dt; const b = P.def.bounds;
      for (let it = 0; it < 2; it++) for (const s of P.solids) {
        const cx = clamp(nx, s[0], s[2]), cy = clamp(ny, s[1], s[3]), dx = nx - cx, dy = ny - cy, d2 = dx * dx + dy * dy;
        if (d2 >= R_BODY * R_BODY) continue;
        if (d2 > 1e-9) { const d = Math.sqrt(d2); nx = cx + dx / d * R_BODY; ny = cy + dy / d * R_BODY; }
        else { const l = nx - s[0], r = s[2] - nx, t = ny - s[1], bt = s[3] - ny, m = Math.min(l, r, t, bt); if (m === l) nx = s[0] - R_BODY; else if (m === r) nx = s[2] + R_BODY; else if (m === t) ny = s[1] - R_BODY; else ny = s[3] + R_BODY; }
      }
      nx = clamp(nx, b[0], b[2]); ny = clamp(ny, b[1], b[3]);
      const st = hyp(nx - a.x, ny - a.y); a.dist += st; moved += st; a.x = nx; a.y = ny; face(a, a.vx, a.vy, dt);
      a.stepT -= dt; if (a.stepT <= 0 && st > .01) { a.stepT = .16; dust(a); }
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
      if (!p.armed) continue;
      p.t += dt; if (p.t < .25 || S.coins < 1) continue;
      const sp2 = S.places[P.key], paid = sp2.paid[p.u.id] || 0, left = p.u.cost - paid;
      p.acc += Math.max(24, p.u.cost / 1.4) * dt; let n = Math.min(Math.floor(p.acc), left, S.coins); if (n < 1) continue;
      p.acc -= n; S.coins -= n; sp2.paid[p.u.id] = paid + n; p.flyT -= dt;
      if (p.flyT <= 0) { p.flyT = .06; flyTo(P, 'coin', [a.x, a.y, .8], [p.x + (Math.random() - .5) * .4, p.y + (Math.random() - .5) * .4, .1], .22, .8, null); SFX.pay((paid + n) / p.u.cost); }
      if (paid + n >= p.u.cost) { unlock(P, p); break; }
    }
    // the way to the other place
    const dr = P.def.door;
    if (has(W.garden, 'shop') && has(P, dr.need) && hyp(dr.x - a.x, dr.y - a.y) < .55) { doorT += dt; if (doorT > .45 && doorArmed) { travel = { t: 0, to: dr.to }; doorT = 0; SFX.door(); } }
    else { doorT = 0; doorArmed = true; }
    hints();
  }
  let doorArmed = true;
  function enter(key) { S.place = key; cur = W[key]; const st = cur.def.arrive || cur.def.start; player.x = st[0]; player.y = st[1]; player.dir = 5; doorArmed = false; FX.length = 0; cam.x = MX(player.x, player.y); cam.y = MY(player.x, player.y); auto = null; $('place').textContent = cur.def.name; save(); }
  function sway(a, dt) { const tx = -a.vx * .045, ty = -a.vy * .045, k = 1 - Math.exp(-dt * 7); a.swx += (tx - a.swx) * k; a.swy += (ty - a.swy) * k; for (const it of a.stack) if (it.t < 1) it.t = Math.min(1, it.t + dt / .22); }
  function unlock(P, pad) {
    const u = pad.u, sp = S.places[P.key]; sp.done.push(u.id); delete sp.paid[u.id];
    if (u.id.startsWith('cap')) S.cap = Math.max(S.cap, +u.id[3]); if (u.id.startsWith('spd')) S.spd = Math.max(S.spd, +u.id[3]);
    refresh(P); P.grow = has(P, 'soil') ? .65 : 1;
    if (P.beds) for (const b of P.beds) if (b.def.need === u.id) { b.born = P.t; for (const pl of b.plants) pl.t = 0; }
    if (P.shelves) for (const s of P.shelves) if (s.def.need === u.id) s.born = P.t;
    burst(pad.x, pad.y); SFX.unlock(); toast(u.id === 'shop' ? 'The grocery is open. Walk through the gate.' : u.n + (u.note ? ': ' + u.note.toLowerCase() : '') + '!');
    if (!S.fin && Object.keys(PLACES).every(k => S.places[k].done.length === PLACES[k].unlocks.length)) { S.fin = true; setTimeout(() => toast('Everything in Bushelby is yours. Enjoy the rounds!', 6), 2500); }
    save();
  }

  function tickPlace(P, dt) {
    P.t += dt; if (P.grow == null) P.grow = has(P, 'soil') ? .65 : 1;
    if (P.beds) for (const b of P.beds) if (b.on) for (const p of b.plants) { const T = GOODS[b.def.good].t * P.grow, was = stage(p.t, T); p.t += dt; if (stage(p.t, T) !== was) p.pop = .6; if (p.pop > 0) p.pop = Math.max(0, p.pop - dt * 3); }
    if (P.pallets) for (const p of P.pallets) if (p.on && p.n < p.def.cap) { p.t += dt; if (p.t >= p.def.every) { p.t = 0; p.n++; } }
    for (const h of P.helpers) tickHelper(P, h, dt);
    if (P.counter) tickStall(P, dt); else tickShop(P, dt);
    const pl = P.pile; pl.show += (pl.n - pl.show) * Math.min(1, dt * 10);
  }
  const stage = (t, T) => t >= T ? 3 : t >= T * .55 ? 2 : t >= T * .18 ? 1 : 0;

  function tickHelper(P, h, dt) {
    sway(h, dt);
    if (h.job === 'keeper' || h.job === 'cashier') { if (walkTo(P, h, h.post[0], h.post[1], dt)) h.dir = 6; return; }
    if (h.job.startsWith('picker')) {
      const C = P.counter, dp = C.def.drop, off = h.job === 'picker2' ? .9 : 0;
      tryPick(P, h, dt, null);
      if (h.st !== 'haul') {
        let best = null, bd = 1e9;
        for (const b of P.beds) if (b.on) for (const p of b.plants) if (p.t >= GOODS[b.def.good].t * P.grow) { const d = hyp(p.x - h.x, p.y - h.y) + (P.helpers.some(o => o !== h && o.aim === p) ? 4 : 0); if (d < bd) { bd = d; best = p; } }
        h.aim = best;
        if (h.stack.length >= h.cap || (!best && h.stack.length)) h.st = 'haul';
        else if (best) walkTo(P, h, best.x, best.y, dt); else { h.moving = false; h.vx = h.vy = 0; }
      } else {
        if (walkTo(P, h, dp[0] + off, dp[1], dt)) { h.dir = 6; tryPut(P, h, dt); }
        if (!h.stack.length) h.st = 'pick';
      }
      return;
    }
    // shelf stocker
    if (h.st === 'idle' || !h.shelf) {
      let best = null, bf = 1;
      for (const s of P.shelves) if (s.on) { const f = (s.stock + s.incoming + (P.helpers.some(o => o !== h && o.shelf === s) ? 4 : 0)) / s.cap; if (f < bf) { bf = f; best = s; } }
      if (best) { h.shelf = best; h.st = 'fetch'; } else { if (walkTo(P, h, 3.2, 6.4 + (h.job === 'stocker2' ? 1 : 0), dt)) h.dir = 1; return; }
    }
    const s = h.shelf, pal = P.pallets.find(p => p.good === s.good);
    if (h.st === 'fetch') {
      const need = Math.min(h.cap, s.cap - s.stock - s.incoming);
      if (need <= 0 && !h.stack.length) { h.st = 'idle'; h.shelf = null; return; }
      if (h.stack.length >= need) { h.st = 'carry'; return; }
      if (walkTo(P, h, pal.def.x + 1.0, pal.def.y, dt)) { h.dir = 4; tryPick(P, h, dt, s.good, need); }
    } else {
      if (walkTo(P, h, s.ax + (h.job === 'stocker2' ? .4 : -.4), s.ay + .05, dt)) { h.dir = 6; tryPut(P, h, dt); if (!h.stack.length || s.stock + s.incoming >= s.cap) { if (!h.stack.length) { h.st = 'idle'; h.shelf = null; } } }
    }
  }

  const WHO = ['c1', 'c2', 'c3'];
  function tickStall(P, dt) {
    const C = P.counter, D = C.def, cs = P.customers, cfg = P.def.customers;
    P.custT -= dt;
    if (P.custT <= 0 && cs.length < cfg.max) { P.custT = cfg.every * (.7 + Math.random() * .6); const c = mkActor(WHO[Math.floor(Math.random() * 3)], D.from[0], D.from[1], 9, 2.9); c.st = 'queue'; c.slot = -1; c.want = 2 + Math.floor(Math.random() * (2.2 + S.cap * 1.4)); c.got = 0; c.pay = 0; c.dir = 0; cs.push(c); }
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
        P.serveT = .17; const n = C.stock.length - 1, gd = C.stock.pop(); c.got++; c.pay += GOODS[gd].v; S.sold++;
        take(c, gd, counterSlot(C, n)); if (P === cur) SFX.serve();
        if (c.got >= c.want) payOut(P, c, c.pay);
      }
    }
  }
  function payOut(P, c, pay) {
    const pl = P.pile, k = clamp(Math.ceil(pay / 3), 1, 7); c.st = 'out'; c.slot = -1; c.leaveT = .35; S.earned += pay;
    if (P === cur) for (let i = 0; i < k; i++) setTimeout(() => flyTo(P, 'coin', [c.x, c.y, .9], [pl.x + (Math.random() - .5) * .5, pl.y + (Math.random() - .5) * .5, .12], .42, 1.5, null), i * 60);
    pl.n = Math.min(pl.n + pay, 9999);
  }

  function tickShop(P, dt) {
    const cs = P.customers, cfg = P.def.customers, T = P.def.till, on = P.shelves.filter(s => s.on);
    P.custT -= dt;
    if (P.custT <= 0 && cs.length < cfg.max + on.length) {
      P.custT = Math.max(1.6, cfg.every - on.length * .42) * (.7 + Math.random() * .6);
      const c = mkActor(WHO[Math.floor(Math.random() * 3)], cfg.in[0], cfg.in[1], 9, 2.6); c.st = 'shelf'; c.dir = 2; c.alpha = 0; c.got = 0; c.pay = 0; c.takeT = 0;
      const a = on[Math.floor(Math.random() * on.length)], wants = [{ s: a, n: 1 + Math.floor(Math.random() * 3) }];
      if (on.length > 1 && Math.random() < .5) { let b = a; while (b === a) b = on[Math.floor(Math.random() * on.length)]; wants.push({ s: b, n: 1 + Math.floor(Math.random() * 2) }); }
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
      } else {
        if (walkTo(P, c, cfg.out[0], cfg.out[1], dt)) { c.alpha -= dt * 4; if (c.alpha <= 0) cs.splice(i, 1); }
      }
    }
  }

  // ------------------------------------------------------------------------------------------------ first-time hints
  let hintAt = null;
  function hints() {
    const G = W.garden; let msg = '', at = null;
    if (cur === G) {
      if (S.hint === 0) { msg = 'Drag anywhere to walk'; if (moved > 1.5) S.hint = 1; }
      else if (S.hint === 1) { msg = 'Walk through the ripe wheat to pick it'; at = [7.4, 5.6]; if (player.stack.length >= 3) S.hint = 2; }
      else if (S.hint === 2) { msg = 'Carry it to the striped stall'; at = [8.5, 1.9]; if (S.sold > 0) S.hint = 3; }
      else if (S.hint === 3) { msg = 'Step on the coins to pocket them'; at = G.def.tray; if (S.coins > 0) S.hint = 4; if (G.pile.n < 1 && S.coins < 1) { msg = 'Stay by the stall while the customers are served'; at = [8.5, 1.9]; } }
      else if (S.hint === 4) { const p = G.pads[0]; if (p && S.places.garden.done.length === 0) { if (S.coins >= 5) { msg = 'Stand on the roped square to buy a new bed'; at = [p.x, p.y]; } } else S.hint = 5; }
    } else if (S.hint2 < 2) {
      const sh = cur.shelves[0];
      if (S.hint2 === 0) { if (!player.stack.some(i => i.g === 'bread') && sh.stock + sh.incoming < 1) { msg = 'Crates wait on the pallets. Take some bread'; at = [1.9, 2.3]; } else { msg = 'Carry the bread to its shelf'; at = [sh.ax, sh.ay]; } if (sh.stock > 0) S.hint2 = 1; }
      else { msg = 'Stand behind the till to take the money'; at = [10, 6.5]; if (cur.pile.n > 0 || S.places.shop.done.length) S.hint2 = 2; }
    }
    hintAt = at; const e = $('hint'); if (e.textContent !== msg) e.textContent = msg; e.classList.toggle('show', !!msg);
  }

  // ------------------------------------------------------------------------------------------------ drawing
  const cam = { x: 0, y: 0 }; let VW = 0, VH = 0, DPR = 1, Z = 1.4, now = 0;
  function fit() {
    DPR = Math.min(3, +QS.get('dpr') || window.devicePixelRatio || 1); const r = cv.getBoundingClientRect(); VW = Math.max(50, Math.round(r.width)); VH = Math.max(50, Math.round(r.height));
    cv.width = Math.round(VW * DPR); cv.height = Math.round(VH * DPR); Z = clamp(Math.min(VW, VH) / 300, 1.15, 1.9);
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
  function bubble(mx, my, ic, str, dim) {
    const w = str ? 34 : 22, h = 19; g.globalAlpha = dim ? .75 : 1;
    g.fillStyle = 'rgba(40,30,60,.22)'; rrect(mx - w / 2 + .6, my - h + 1.6, w, h, 7); g.fill();
    g.fillStyle = '#fffaf0'; rrect(mx - w / 2, my - h, w, h, 7); g.fill(); g.beginPath(); g.moveTo(mx - 4, my - .5); g.lineTo(mx, my + 4.5); g.lineTo(mx + 4, my - .5); g.fill();
    icon(ic, mx - (str ? 7.5 : 0), my - h / 2, 16); if (str) text(str, mx + 8, my - h / 2 + .5, 10.5, '#5a3a22');
    g.globalAlpha = 1;
  }
  function diamond(x, y, hw) { g.beginPath(); g.moveTo(MX(x - hw, y - hw), MY(x - hw, y - hw)); g.lineTo(MX(x + hw, y - hw), MY(x + hw, y - hw)); g.lineTo(MX(x + hw, y + hw), MY(x + hw, y + hw)); g.lineTo(MX(x - hw, y + hw), MY(x - hw, y + hw)); g.closePath(); }
  function quad(x0, y0, x1, y1) { g.beginPath(); g.moveTo(MX(x0, y0), MY(x0, y0)); g.lineTo(MX(x1, y0), MY(x1, y0)); g.lineTo(MX(x1, y1), MY(x1, y1)); g.lineTo(MX(x0, y1), MY(x0, y1)); g.closePath(); }

  function draw(dt) {
    const P = cur, D = P.def, a = player;
    // camera: eases after the player, a little ahead of the walk
    const tx = MX(a.x, a.y) + (a.vx - a.vy) * 5, ty = MY(a.x, a.y) + (a.vx + a.vy) * 2.5 - 26, k = 1 - Math.exp(-dt * 5.5);
    cam.x += (tx - cam.x) * k; cam.y += (ty - cam.y) * k;
    const ZD = Z * DPR * (VH > VW && D.tall ? D.tall : 1), V = D.view, hw = cv.width / 2 / ZD, hh = cv.height / 2 / ZD;
    if (V) {                                                // keep the view on the place; centre it when the whole place fits
      const bx0 = (V[0] - V[3]) * 32, bx1 = (V[2] - V[1]) * 32, by0 = (V[0] + V[1]) * 16 - V[4], by1 = (V[2] + V[3]) * 16;
      cam.x = bx1 - bx0 < 2 * hw ? (bx0 + bx1) / 2 : clamp(cam.x, bx0 + hw, bx1 - hw); cam.y = by1 - by0 < 2 * hh ? (by0 + by1) / 2 : clamp(cam.y, by0 + hh, by1 - hh);
    }
    const ox = Math.round(cv.width / 2 - cam.x * ZD), oy = Math.round(cv.height / 2 - cam.y * ZD);
    g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = D.back; g.fillRect(0, 0, cv.width, cv.height);
    if (D.glow) { const gr = g.createRadialGradient(cv.width / 2, cv.height / 2, 0, cv.width / 2, cv.height / 2, Math.max(cv.width, cv.height) * .62); gr.addColorStop(0, D.glow); gr.addColorStop(1, D.back); g.fillStyle = gr; g.fillRect(0, 0, cv.width, cv.height); }
    g.setTransform(ZD, 0, 0, ZD, ox, oy); g.imageSmoothingQuality = 'high';
    const vx0 = cam.x - cv.width / 2 / ZD - 90, vx1 = cam.x + cv.width / 2 / ZD + 90, vy0 = cam.y - cv.height / 2 / ZD - 60, vy1 = cam.y + cv.height / 2 / ZD + 190;
    const vis = (x, y) => { const mx = MX(x, y), my = MY(x, y); return mx > vx0 && mx < vx1 && my > vy0 && my < vy1; };
    if (D.lawn) {                                           // mown stripes inside the fence
      const L = D.lawn; g.fillStyle = '#86cf4c'; quad(L[0], L[1], L[2], L[3]); g.fill();
      g.fillStyle = 'rgba(255,255,170,.17)'; for (let x = L[0]; x < L[2]; x += 2) { quad(x, L[1], Math.min(x + 1, L[2]), L[3]); g.fill(); }
      g.fillStyle = 'rgba(40,90,20,.10)'; quad(L[0], L[1], L[2], L[1] + .5); g.fill();
    }
    if (D.room) spr(D.room, 0, 0);
    for (const o of D.ground) if (vis(o[1], o[2])) spr(o[0], MX(o[1], o[2]), MY(o[1], o[2]));
    if (P.key === 'garden' && has(P, 'shop')) spr('mat', MX(D.door.x, D.door.y), MY(D.door.x, D.door.y));
    spr('tray', MX(P.pile.x, P.pile.y), MY(P.pile.x, P.pile.y));
    if (P.beds) for (const b of P.beds) { const mx = MX(b.def.x, b.def.y), my = MY(b.def.x, b.def.y); if (b.on) { const s = P.t - b.born < .4 ? backOut((P.t - b.born) / .4) : 1; spr('bed', mx, my, s); } else spr('plot', mx, my); }
    for (const p of P.pads) drawPad(P, p);
    if (hintAt) { const t = now * 3 % 1; g.strokeStyle = 'rgba(255,255,255,' + (.9 * (1 - t)) + ')'; g.lineWidth = 2.2; g.beginPath(); g.ellipse(MX(hintAt[0], hintAt[1]), MY(hintAt[0], hintAt[1]), 14 + t * 22, 7 + t * 11, 0, 0, TAU); g.stroke(); }
    for (const p of FX) if (p.dust) { const t = p.t / p.life; g.globalAlpha = .5 * (1 - t); g.fillStyle = p.col; g.beginPath(); g.ellipse(MX(p.x, p.y), MY(p.x, p.y, p.z), p.r * (1 + t * 1.6), p.r * (.6 + t), 0, 0, TAU); g.fill(); g.globalAlpha = 1; }

    // everything that stands up, back to front
    const L = [];
    for (const o of D.props) {
      const q = o[3] || {}; if (!has(P, q.need) || !vis(o[1], o[2])) continue;
      if (q.strip) {
        const n = Math.ceil(q.len), x0 = q.x0 || 0;
        for (let i = 0; i < n; i++) {
          const a0 = x0 + i, a1 = Math.min(x0 + i + 1, x0 + q.len), first = i === 0, last = i === n - 1;
          if (q.strip === 'x') L.push({ d: o[1] + (a0 + a1) / 2 + o[2] + (q.d || 0), f: () => sprCols(o[0], MX(o[1], o[2]), MY(o[1], o[2]), first ? null : a0 * 32, last ? null : a1 * 32) });
          else L.push({ d: o[1] + o[2] + (a0 + a1) / 2 + (q.d || 0), f: () => sprCols(o[0], MX(o[1], o[2]), MY(o[1], o[2]), last ? null : -a1 * 32, first ? null : -a0 * 32) });
        }
      } else L.push({ d: o[1] + o[2] + (q.d || 0), f: () => spr(o[0], MX(o[1], o[2]), MY(o[1], o[2]), q.s) });
    }
    if (P.beds) for (const b of P.beds) if (b.on) for (const p of b.plants) {
      const st = stage(p.t, GOODS[b.def.good].t * P.grow), near = hyp(p.x - a.x, p.y - a.y) < .5 && a.moving;
      p.shake = near ? Math.min(1, p.shake + dt * 8) : Math.max(0, p.shake - dt * 4);
      L.push({ d: p.x + p.y, f: () => { const mx = MX(p.x, p.y), my = MY(p.x, p.y), w = 1 + Math.sin(now * 2.2 + p.x * 3 + p.y) * .025, sq = p.pop * .28; g.save(); g.translate(mx, my); g.rotate(Math.sin(now * 14 + p.x) * .09 * p.shake + Math.sin(now * 1.7 + p.x * 2 + p.y * 3) * .02); spr(st ? 'p_' + b.def.good + '_' + st : 'sprout', 0, 0, (1 + sq) * w, (1 - sq * .6) / w * (1 + sq * .4)); g.restore(); } });
    }
    if (P.counter) { const C = P.counter; C.stock.forEach((gd, i) => { const s = counterSlot(C, i); L.push({ d: s[0] + s[1] + .25, f: () => spr('i_' + gd, MX(s[0], s[1]), MY(s[0], s[1], s[2])) }); }); }
    if (P.shelves) for (const s of P.shelves) if (s.on) {
      const X = s.def.x, Y = s.def.y, sc = P.t - s.born < .4 ? backOut((P.t - s.born) / .4) : 1;
      L.push({ d: X + Y - .2, f: () => { spr('shelf', MX(X, Y), MY(X, Y), sc); for (let i = 0; i < s.stock; i++) { const q = shelfSlot(s, i); spr('i_' + s.good, MX(q[0], q[1]), MY(q[0], q[1], q[2]), .92); } } });
    }
    if (P.pallets) for (const p of P.pallets) if (p.on) {
      const X = p.def.x, Y = p.def.y;
      L.push({ d: X + Y, f: () => { spr('pallet', MX(X, Y), MY(X, Y)); for (let i = 0; i < p.n; i++) { const qx = X + (i % 2 ? .23 : -.23), qy = Y + (i % 2 ? -.05 : .05) + (Math.floor(i / 2) % 2 ? .04 : 0), qz = .14 + Math.floor(i / 2) * .2; spr('i_' + p.good, MX(qx, qy), MY(qx, qy, qz), 1.08); } } });
    }
    if (D.till) L.push({ d: D.till.x + D.till.y, f: () => spr('till', MX(D.till.x, D.till.y), MY(D.till.x, D.till.y)) });
    { const pl = P.pile, n = Math.min(45, Math.round(pl.show)); if (n > 0) L.push({ d: pl.x + pl.y, f: () => { for (let i = 0; i < n; i++) { const k = i % 9, x = pl.x + (k % 3 - 1) * .3, y = pl.y + (Math.floor(k / 3) - 1) * .3; spr('coin_s', MX(x, y), MY(x, y, .075 + Math.floor(i / 9) * .046)); } } }); }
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
    // speech bubbles and labels
    for (const p of P.pads) drawPad(P, p, true);
    for (const c of P.customers) {
      if (c.st === 'out' || c.alpha < 1) continue; const mx = MX(c.x, c.y), my = MY(c.x, c.y, 1.42 + Math.max(0, Math.min(c.stack.length, 10) * STEP - .6));
      if (P.counter) bubble(mx, my, '@i_tray', '' + (c.want - c.got), c.st === 'queue');
      else if (c.st === 'shelf') bubble(mx, my, c.wants[0].s.good, '' + c.wants[0].n, c.moving);
      else bubble(mx, my, 'coin', '', c.moving);
    }
    if (P.shelves) for (const s of P.shelves) if (s.on) { const mx = MX(s.def.x, s.def.y), my = MY(s.def.x, s.def.y, 1.52); icon(s.good, mx, my, 17); }
    for (const t of TXT) { const k = easeOut(clamp(t.t / .8, 0, 1)); g.globalAlpha = t.t > .8 ? (1.1 - t.t) / .3 : 1; text(t.text, MX(t.x, t.y), MY(t.x, t.y, t.z + k * .6), 12, t.col, '#5a3418'); g.globalAlpha = 1; }
    if (a.stack.length >= a.cap) { const n = Math.min(a.stack.length, 10), mx = MX(a.x, a.y), my = MY(a.x, a.y, 1.0 + n * STEP + .25) + Math.sin(now * 5) * 1.2; text('Full', mx, my, 9.5, '#fff', '#d8433c'); }
    // joystick
    g.setTransform(DPR, 0, 0, DPR, 0, 0);
    if (joy.on) {
      const dx = joy.x - joy.ox, dy = joy.y - joy.oy, m = hyp(dx, dy) || 1, k2 = Math.min(1, 46 / m);
      g.fillStyle = 'rgba(255,255,255,.16)'; g.strokeStyle = 'rgba(255,255,255,.75)'; g.lineWidth = 3; g.beginPath(); g.arc(joy.ox, joy.oy, 46, 0, TAU); g.fill(); g.stroke();
      g.fillStyle = 'rgba(255,255,255,.9)'; g.beginPath(); g.arc(joy.ox + dx * k2, joy.oy + dy * k2, 19, 0, TAU); g.fill();
    }
    if (travel) { g.fillStyle = 'rgba(30,22,40,' + (1 - Math.abs(travel.t - .3) / .3) + ')'; g.fillRect(0, 0, VW, VH); }
  }
  function drawPad(P, p, top) {
    const u = p.u, paid = S.places[P.key].paid[u.id] || 0, f = paid / u.cost, mx = MX(p.x, p.y), my = MY(p.x, p.y), ap = clamp((P.t - p.born) / .35, 0, 1), sc = backOut(ap);
    if (!top) { spr('pad', mx, my, sc); if (ap < 1) return;
    g.save(); diamond(p.x, p.y, .5); g.clip();                                         // the pad fills up from its near corner
    g.fillStyle = 'rgba(255,200,40,.78)'; g.fillRect(mx - 40, my + 16 - 32 * f - 2, 80, 40); g.fillStyle = 'rgba(255,245,170,.9)'; g.fillRect(mx - 40, my + 16 - 32 * f - 2, 80, f > 0 && f < 1 ? 1.6 : 0);
    g.restore();
    return; }
    if (ap < 1) return;
    const bob = Math.sin(now * 2.4 + p.x) * 1.5, iy = my - 25 + bob;
    icon(u.icon, mx, iy, u.icon[0] === '@' ? 24 : 27);
    const str = '' + (u.cost - paid); g.font = '800 10px ' + FONT; const w = g.measureText(str).width + 21;
    g.fillStyle = 'rgba(60,36,20,.86)'; rrect(mx - w / 2, my - 7.5, w, 15, 7.5); g.fill(); icon('coin', mx - w / 2 + 8, my, 12); text(str, mx + 6, my + .5, 10, S.coins > 0 ? '#fff6d8' : '#e8c9a0');
    text(u.n, mx, iy - 21, 8.5, '#fffaf0', 'rgba(60,36,20,.9)');
  }

  // ------------------------------------------------------------------------------------------------ the page
  let last = 0, running = false, paused = true, saveT = 0, shownCoins = -1, shownCarry = '';
  function hud() {
    if (S.coins !== shownCoins) { shownCoins = S.coins; $('ncoins').textContent = S.coins >= 100000 ? Math.floor(S.coins / 1000) + 'k' : S.coins; }
    const c = player.stack.length + '/' + player.cap; if (c !== shownCarry) { shownCarry = c; $('ncarry').textContent = c; $('carry').classList.toggle('full', player.stack.length >= player.cap); }
    if (toastT > 0) { toastT -= 1 / 60; if (toastT <= 0) $('toast').classList.remove('show'); }
  }
  function bump(id) { const e = $(id); e.classList.remove('bump'); void e.offsetWidth; e.classList.add('bump'); }
  function frame(t) {
    requestAnimationFrame(frame); if (!running) return;
    let dt = Math.min(.05, (t - last) / 1000 || 0); last = t; now = t / 1000;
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
  addEventListener('keydown', e => { keys[e.key] = true; if (e.key.startsWith('Arrow')) e.preventDefault(); if (e.key === 'Escape') openMenu(!$('menu').classList.contains('show')); audio(); });
  addEventListener('keyup', e => { keys[e.key] = false; });
  addEventListener('blur', () => { for (const k in keys) keys[k] = false; joy.on = false; });
  document.addEventListener('visibilitychange', () => { if (document.hidden) { save(); joy.on = false; } else last = performance.now(); });
  addEventListener('pagehide', save);

  function setMute() { $('bsound').textContent = S.mute ? 'Sound is off' : 'Sound is on'; $('bsound').classList.toggle('off', S.mute); }
  function openMenu(on) { if ($('home').classList.contains('show')) return; $('menu').classList.toggle('show', on); paused = on; joy.on = false; if (on) { save(); const m = Math.floor(S.time / 60); $('mstats').textContent = S.sold + ' things sold · ' + S.earned + ' coins earned · ' + m + ' min played'; } else last = performance.now(); }
  $('bmenu').onclick = () => { audio(); openMenu(true); };
  $('bresume').onclick = () => openMenu(false);
  $('bsound').onclick = () => { S.mute = !S.mute; setMute(); save(); audio(); if (!S.mute) SFX.coin(); };
  $('breset').onclick = () => { const b = $('breset'); if (b.dataset.sure) { delete b.dataset.sure; b.textContent = 'Start over'; S = fresh(); FX.length = FLY.length = TXT.length = 0; build(); moved = 0; $('place').textContent = cur.def.name; save(); openMenu(false); } else { b.dataset.sure = 1; b.textContent = 'Really start over? Tap again'; setTimeout(() => { delete b.dataset.sure; b.textContent = 'Start over'; }, 3500); } };
  $('play').onclick = () => { audio(); $('home').classList.remove('show'); paused = false; last = performance.now(); setVh(); };
  const fsRoot = document.documentElement, fsOn = () => !!(document.fullscreenElement || document.webkitFullscreenElement);
  if (!(fsRoot.requestFullscreen || fsRoot.webkitRequestFullscreen)) $('fs').style.display = 'none';
  $('fs').onclick = () => { try { if (fsOn()) (document.exitFullscreen || document.webkitExitFullscreen).call(document); else { const p = (fsRoot.requestFullscreen || fsRoot.webkitRequestFullscreen).call(fsRoot, { navigationUI: 'hide' }); if (p && p.catch) p.catch(() => { }); } } catch (e) { } };
  for (const k of ['fullscreenchange', 'webkitfullscreenchange']) addEventListener(k, () => { $('fs').textContent = fsOn() ? 'Leave full screen' : 'Full screen'; });
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === '127.0.0.1' || location.hostname === 'localhost')) navigator.serviceWorker.register('../sw.js').catch(() => { });

  load(); setMute(); setVh();
  loadArt().then(() => {
    build(); $('place').textContent = cur.def.name; running = true; last = performance.now(); requestAnimationFrame(frame);
    const s = AT.sprites.hand_1_0, c = $('hero'); if (s && c) { const x = c.getContext('2d'); c.width = s[3]; c.height = s[4]; x.drawImage(AT.sheets[s[0]], s[1], s[2], s[3], s[4], 0, 0, s[3], s[4]); }
    $('play').disabled = false; $('play').textContent = S.time > 5 ? 'Carry on' : 'Play'; document.title = 'Bushelby';
  });

  // ------------------------------------------------------------------------------------------------ test hook
  // __b.play() leaves the title page; go(x, y) walks the player there; skip(s) runs s seconds of the game at once;
  // state() reports; give(n) adds coins; place(key) changes place; save(), reset().
  window.__b = {
    play() { $('play').onclick(); return true; },
    go(x, y) { auto = { x, y }; return true; },
    jump(x, y) { player.x = x; player.y = y; auto = null; return true; },
    skip(sec) { const n = Math.round(sec * 30); for (let i = 0; i < n; i++) step(1 / 30); return this.state(); },
    give(n) { S.coins += n; return S.coins; },
    place(key) { enter(key); return key; },
    buy(id) { for (const k in W) { const u = PLACES[k].unlocks.find(u => u.id === id); if (u && !S.places[k].done.includes(id)) { unlock(W[k], { u, x: player.x, y: player.y }); return true; } } return false; },
    save() { save(); return localStorage.getItem(KEY); },
    reset() { S = fresh(); FX.length = FLY.length = TXT.length = 0; build(); moved = 0; save(); return true; },
    menu(on) { openMenu(on); return true; },
    state() {
      const P = cur, sp = S.places[P.key];
      return JSON.stringify({ ready: running, place: P.key, x: +player.x.toFixed(2), y: +player.y.toFixed(2), coins: S.coins, carry: player.stack.length, cap: player.cap, speed: player.speed, goods: player.stack.map(i => i.g).join(','),
        pile: Math.floor(P.pile.n), done: sp.done, paid: sp.paid, pads: P.pads.map(p => p.u.id + '@' + p.x + ',' + p.y), customers: P.customers.length, helpers: P.helpers.map(h => h.job), sold: S.sold, earned: S.earned,
        stock: P.counter ? P.counter.stock.length : P.shelves.filter(s => s.on).map(s => s.good + ':' + s.stock).join(','), hint: $('hint').textContent, time: Math.round(S.time), fin: S.fin, view: VW + 'x' + VH, zoom: Z });
    },
    get S() { return S; }, get W() { return W; }, get player() { return player; }
  };
})();
