// Rumpus Run: the run itself, with no drawing. One Game is one attempt at a level: the troop, pellets, gates, weapon
// canisters, rivals, hazards, cages, the golden Dab, side routes and the boss. The view (world.js) reads this state and
// the event list. Distances are metres; d runs forward along the track, x across it (HALF metres wide on each side).

export const HALF = 5;            // half the width of the main track
export const SP = 0.23;           // formation spacing: Dab i stands SP * sqrt(i) from the middle of the troop
export const SPEED = 9;           // metres a second forward
export const ROUTE_X = 7.5, ROUTE_HALF = 1.5, ROUTE_RAMP = 7;   // a side route: a strip beside the track, open at both ends
export const PEL_SPEED = 30, PEL_RANGE = 24;
export const MAX_COUNT = 999;
export const BOSS_GAP = 20;       // the boss stands this far beyond the line where the troop stops
export const SLICK = 1.4;          // on a slick of wet paint the troop runs this many times faster
export const REVEAL = 13;         // a late-reveal row shows its labels when the troop is this close

const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const GOLDEN = 2.39996323;

export function mulberry(a) {
  return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}
export function slot(i, out) { const r = SP * Math.sqrt(i + .4), a = i * GOLDEN; out.x = Math.cos(a) * r; out.z = Math.sin(a) * r; return out; }
export const troopR = n => Math.min(4.4, SP * Math.sqrt(Math.max(n, 1)) + .15);
// Share of a disc (radius 1, centred on 0) that lies left of the line x = u.
const discLeft = u => { u = clamp(u, -1, 1); return (u * Math.sqrt(1 - u * u) + Math.asin(u)) / Math.PI + .5; };

/* Weapons. A canister broken and then run through gives its weapon for the rest of the run. A different weapon replaces
   the one held (at tier 1); the same weapon again raises its tier (to 3 at most), and each tier shows: one more pellet a
   shot (tierN), a bigger and harder pellet (tierDmg, tierSize), or a faster stream (tierRate).
   rate and dmg multiply the troop's own fire rate and pellet power; n pellets leave per shot, fanned by `fan` m/s sideways
   or set `gap` metres apart; `pierce` more things can be hit after the first; `block` multiplies damage to rival blocks.
   weave: the pellets of a shot swing from side to side (metres), crossing each other.  shards: what a pellet hits it
   bursts on, and that many small pellets fly on past it, fanned out. */
export const WEAPONS = {
  flick: { name: 'Flick', rate: 1, dmg: 1, n: 1, speed: 30, range: 0, col: null, size: 1 },
  twin: { name: 'Twin flick', rate: 1, dmg: .85, n: 2, gap: .7, tierN: 1, speed: 30, range: 0, col: '#4db8ff', size: 1 },
  spray: { name: 'Wide spray', rate: 1, dmg: .72, n: 3, fan: 6, tierN: 1, speed: 28, range: -2, col: '#c58cff', size: .9 },
  blob: { name: 'Heavy blob', rate: .4, dmg: 4.6, n: 1, tierDmg: .55, tierSize: .3, speed: 19, range: 0, col: '#ff9a2e', size: 2.1 },
  streak: { name: 'Streak', rate: .8, dmg: 2, n: 1, gap: .9, tierN: 1, speed: 46, range: 10, pierce: 2, block: 1.5, col: '#ffe14a', size: .8 },
  drizzle: { name: 'Drizzle', rate: 2.6, dmg: .68, n: 1, tierRate: .45, speed: 34, range: -4, col: '#e8fbff', size: .62 },
  braid: { name: 'Braid', rate: .9, dmg: 1.05, n: 2, weave: 1.5, tierN: 1, speed: 27, range: 2, pierce: 1, col: '#ff6fb5', size: .95 },
  burst: { name: 'Burst', rate: .7, dmg: 1.9, n: 1, shards: 3, tierShards: 2, speed: 26, range: 0, col: '#7ee06a', size: 1.5 },
};
// What a weapon does at a tier: pellets a shot, and what its damage, rate and size are multiplied by.
export function tierOf(key, tier) {
  const W = WEAPONS[key], t = Math.max(0, (tier || 1) - 1);
  return { n: W.n + (W.tierN || 0) * t, dmg: 1 + (W.tierDmg || 0) * t, rate: 1 + (W.tierRate || 0) * t, size: 1 + (W.tierSize || 0) * t, shards: (W.shards || 0) + (W.tierShards || 0) * t };
}
export const WEAPON_KEYS = Object.keys(WEAPONS);

/* What each boss family does, in order, over and over. Each family has one attack of its own:
   flood (Gloop): paint over the whole floor but one lane;  clap (Clatterbot): both arms close on the middle;
   steam (Whistler): a jet where you stand, then one where you ran to;  needles (Prickle): a comb of thin strips;
   dive (Coo): the boss itself swoops down the lane you are in. */
export const FAMILY = {
  gloop: { pat: ['stomp', 'summon', 'flood', 'stomp', 'summon', 'flood'], sway: 1.6 },
  clatter: { pat: ['sweep', 'clap', 'stomp', 'summon', 'clap', 'sweep'], sway: 2.2 },
  whistler: { pat: ['stomp', 'steam', 'summon', 'sweep', 'steam'], sway: 1.2 },
  prickle: { pat: ['summon', 'needles', 'sweep', 'needles', 'summon', 'stomp'], sway: .8 },
  coo: { pat: ['dive', 'sweep', 'summon', 'stomp', 'dive', 'summon'], sway: 2.6 },
};

/* A gate is a list of steps done in order. A step is { op, n }:
   + - x /  change the head count;  %  adds n per cent of it (n may be negative);  =  sets it to n;
   f p      add n per cent to the fire rate / pellet power;  r  adds n metres of range;  ?  a mystery. */
const num = n => Number.isInteger(n) ? String(n) : n === .5 ? '\u00bd' : n === 1.5 ? '1\u00bd' : n === 2.5 ? '2\u00bd' : n === .25 ? '\u00bc' : n === .75 ? '\u00be' : String(n);
export function stepText(s) {
  const sg = s.n < 0 ? '\u2212' : '+', a = Math.abs(s.n);
  switch (s.op) {
    case '+': return '+' + s.n; case '-': return '\u2212' + s.n; case 'x': return '\u00d7' + num(s.n); case '/': return '\u00f7' + s.n;
    case '%': return sg + a + '%'; case '=': return '=' + s.n; case 'f': case 'p': return sg + a + '%'; case 'r': return sg + a + 'm';
    default: return '?';
  }
}
export const gateLines = g => g.steps.map(stepText);
// The head count after a gate (steps that change the weapon's numbers leave it alone). Gates never take the last Dab.
export function applyGate(g, c) {
  let r = c;
  for (const s of g.steps) {
    if (s.op === '+') r += s.n; else if (s.op === '-') r -= s.n; else if (s.op === 'x') r *= s.n; else if (s.op === '/') r = Math.ceil(r / s.n);
    else if (s.op === '%') r += r * s.n / 100; else if (s.op === '=') r = s.n;
    r = Math.max(1, Math.round(r));
  }
  return clamp(r, 1, MAX_COUNT);
}
const G = (...steps) => ({ steps: steps.map(([op, n]) => ({ op, n })) });
const SHAPES = [1.7, 3.2, 1, 1.7, 2.4, .7];      // columns of a block = sqrt(heads x this)
export const MYSTERY = [G(['+', 40]), G(['x', 2]), G(['+', 25]), G(['%', 50]), G(['-', 15]), G(['/', 2]), G(['f', 40]), G(['+', 60]), G(['%', -30]), G(['p', 40])];

export class Game {
  // o: { start, fire, power } from the upgrades.
  constructor(lv, o = {}) {
    this.lv = lv; this.rng = mulberry((lv.seed || 7) * 7919 + 11);
    this.x = 0; this.tx = 0; this.d = 0; this.t = 0;
    this.count = Math.max(1, o.start || 5); this.fire = o.fire || 1; this.power = o.power || 1;
    this.fireMul = 1; this.powMul = 1; this.rangeAdd = 0; this.weapon = { key: 'flick', tier: 1 };
    this.speed = lv.speed || SPEED; this.pace = this.speed / SPEED;      // pace: how much sooner things must show on a faster level
    this.slicks = lv.slicks || []; this.slick = false;
    this.phase = 'run';                               // run, boss, won, lost
    this.rows = lv.rows.map(r => ({ ...r, gates: r.gates.map(g => g.can ? { ...g, hp: g.hp0, broken: false } : { ...g, steps: g.steps.map(s => ({ ...s })), hits: 0 }), order: r.gates.map((_, i) => i), from: r.gates.map((_, i) => i), swaps: 0, swapT: 1, done: false, picked: -1 }));
    const rm = lv.rm || 1;
    // Blocks come in different shapes: broad and shallow, square, or narrow and deep.
    this.rivals = lv.rivals.map((r, k) => this.block(Math.max(1, Math.round(r.n * rm)), r.x, r.d, { ...r, shape: SHAPES[(k + (lv.index || 0)) % SHAPES.length] }));
    this.haz = lv.haz.map(h => ({ ...h, done: false, d0: h.d }));
    this.cages = lv.cages.map(c => ({ ...c, hp: 4, open: false }));
    this.gold = lv.gold ? { d: lv.gold.d, x: 0, ph: this.rng() * 6, st: 'idle', run: 0 } : null;
    this.routes = lv.routes;
    this.pel = []; this.ev = []; this.fireAcc = 0; this.clashAcc = 0; this.shots = 0;
    this.boss = null; this.arrive = 0; this.freed = 0; this.strays = 0; this.goldGot = false; this.lost = 0; this.peak = this.count;
    this.onRoute = 0;                                 // -1 or 1 while the troop is on a side route
  }

  // o.helm: bucket heads (3 hits each). o.brute: big ones (8 hits each, and each takes 3 Dabs with it).
  block(n, x, d, o = {}) {
    const hpEach = o.brute ? 8 : o.helm ? 3 : 1, sp = o.brute ? .9 : .52, cols = clamp(Math.round(Math.sqrt(n * (o.brute ? 1.7 : o.shape || 1.7))), o.brute ? 1 : 2, o.brute ? 8 : 13);
    return { n, n0: n, hp: n * hpEach, hpEach, x, d, cols, sp, w: cols * sp, helm: !!o.helm, brute: !!o.brute, takes: o.brute ? 3 : 1, hunt: !!o.hunt, speed: o.speed || 2.6, awake: !!o.awake, gone: false, clash: false, id: (this.bid = (this.bid || 0) + 1) };
  }

  hw() { const r = troopR(this.count); return this.onRoute ? Math.min(r, ROUTE_HALF) : r; }
  route() { for (const r of this.routes) if (this.d >= r.d0 - 1 && this.d <= r.d1 + 1) return r; return null; }
  revealed(r) { return !r.hide || r.d - this.d < REVEAL * this.pace; }

  // Where the middle of the troop may be.
  limits(out) {
    const m = HALF - .7; let lo = -m, hi = m; this.onRoute = 0;
    const r = this.route();
    if (r) {
      const s = r.side, far = ROUTE_X + ROUTE_HALF - .6, near = ROUTE_X - ROUTE_HALF + .6, xs = this.x * s;
      const inRamp = this.d < r.d0 + ROUTE_RAMP, outRamp = this.d > r.d1 - ROUTE_RAMP;
      let a = -m, b = m;                                  // in the route's own sense: positive is toward the route
      if (inRamp) b = far;
      else if (outRamp) { b = xs > m ? Math.max(m, far - (far - m) * (this.d - (r.d1 - ROUTE_RAMP)) / (ROUTE_RAMP - 1)) : m; }
      else if (xs > HALF + .5) { a = near; b = far; }
      if (xs > HALF + .3 && b > m) this.onRoute = s;
      if (s > 0) { lo = a; hi = b; } else { lo = -b; hi = -a; }
    }
    out.lo = lo; out.hi = hi; return out;
  }

  // Where Dab i of the troop stands across the track when it is in formation (the view draws it there). Off the side routes.
  dabX(i, n = this.count) {
    const R = troopR(n), sq = Math.min(1, (2 * HALF - .5) / (2 * R + .01)), r = SP * Math.sqrt(i + .4);
    return clamp(this.x + Math.cos(i * GOLDEN) * r * sq, -HALF + .25, HALF - .25);
  }
  // The Dabs (their numbers) that stand inside any of the strips.
  dabsIn(zones) { const out = []; for (let i = 0; i < this.count; i++) { const x = this.dabX(i); for (const z of zones) if (x >= z.a && x <= z.b) { out.push(i); break; } } return out; }

  // Share of the troop standing between x = a and x = b.
  share(a, b) { const h = this.hw(); return discLeft((b - this.x) / h) - discLeft((a - this.x) / h); }
  shareAll(zones) { let f = 0; for (const z of zones) f += this.share(z.a, z.b); return Math.min(1, f); }

  lose(n, why, x, d) {
    n = Math.min(n, this.count); if (n <= 0) return 0;
    this.count -= n; this.lost += n; this.ev.push({ t: 'lose', n, why, x, d }); return n;
  }

  range() { return Math.max(10, PEL_RANGE + this.rangeAdd + WEAPONS[this.weapon.key].range); }
  dmg() { return this.power * this.powMul * WEAPONS[this.weapon.key].dmg * tierOf(this.weapon.key, this.weapon.tier).dmg; }
  // Shots a second (a shot may be several pellets).
  fireRate() { return 2.1 * this.fire * this.fireMul * WEAPONS[this.weapon.key].rate * tierOf(this.weapon.key, this.weapon.tier).rate * Math.sqrt(Math.min(this.count, 400)); }
  // Damage a second if every pellet lands on one thing.
  dps() { return this.fireRate() * tierOf(this.weapon.key, this.weapon.tier).n * this.dmg(); }

  hasTarget() {
    const far = this.d + this.range() + 6;
    if (this.boss && this.boss.st !== 'intro') return true;
    for (const b of this.rivals) if (!b.gone && b.n > 0 && b.d > this.d && b.d - b.n / b.cols * b.sp < far) return true;
    for (const c of this.cages) if (!c.open && c.d > this.d && c.d < far) return true;
    for (const r of this.rows) if (!r.done && r.d > this.d && r.d < far) for (const g of r.gates) if (g.grow || (g.can && !g.broken)) return true;
    return false;
  }

  step(dt, steer) {
    if (this.phase === 'won' || this.phase === 'lost') return;
    this.t += dt;
    const L = this.limits(this._lim || (this._lim = {}));
    if (steer != null && isFinite(steer)) this.tx = steer;
    this.tx = clamp(this.tx, L.lo, L.hi);
    this.x += clamp(this.tx - this.x, -16 * dt, 16 * dt); this.x = clamp(this.x, L.lo, L.hi);
    if (this.phase === 'run') {
      let on = false; for (const z of this.slicks) if (this.d >= z.d0 && this.d < z.d1) { on = true; break; }
      if (on !== this.slick) { this.slick = on; this.ev.push({ t: 'slick', on }); }
      this.d += this.speed * (on ? SLICK : 1) * dt;
      if (this.d >= this.lv.len) { this.phase = 'boss'; this.arrive = this.count; this.startBoss(); }
    } else if (this.d < this.lv.len + 6) this.d = Math.min(this.lv.len + 6, this.d + this.speed * dt * clamp((this.lv.len + 6.4 - this.d) / 4, .1, 1));
    this.stepFire(dt); this.stepPellets(dt); this.stepRows(); this.stepRivals(dt); this.stepHaz(dt); this.stepCages(); this.stepGold(dt);
    if (this.boss) this.stepBoss(dt);
    if (this.count > this.peak) this.peak = this.count;
    if (this.count <= 0 && this.phase !== 'won') { this.count = 0; this.phase = 'lost'; this.ev.push({ t: 'lost' }); }
  }

  stepFire(dt) {
    if (!this.hasTarget()) { this.fireAcc = Math.min(this.fireAcc, .5); return; }
    this.fireAcc += this.fireRate() * dt;
    const h = this.hw(), W = WEAPONS[this.weapon.key], key = this.weapon.key, dmg = this.dmg(), rg = this.range(), T = tierOf(key, this.weapon.tier);
    while (this.fireAcc >= 1) {
      this.fireAcc -= 1;
      const a = this.rng() * 6.283, r = Math.sqrt(this.rng()) * h * .9, x = this.x + Math.cos(a) * r, d = this.d + Math.abs(Math.sin(a)) * r * .8;
      for (let k = 0; k < T.n; k++) {
        const u = T.n > 1 ? k / (T.n - 1) * 2 - 1 : 0, x1 = x + u * (W.gap || 0) * (T.n - 1) / 2;
        const p = { x: x1, d, d0: d, vx: u * (W.fan || 0), w: key, dmg, speed: W.speed, range: rg, pierce: W.pierce || 0, last: null, sz: T.size, shards: T.shards };
        if (W.weave) { p.x0 = x; p.wv = W.weave * (k % 2 ? -1 : 1) * (1 + .35 * Math.floor(k / 2)); }
        this.pel.push(p);
      }
      this.shots++; this.muzzle = { x, d };
    }
  }

  stepPellets(dt) {
    const P = this.pel; let w = 0;
    for (let i = 0; i < P.length; i++) {
      const p = P[i], was = p.d; p.d += p.speed * dt;
      if (p.wv) { const q = (p.d - p.d0) * .42; p.x = p.x0 + p.wv * Math.sin(q); p.vx = p.wv * .42 * p.speed * Math.cos(q); } else p.x += p.vx * dt;
      let hit = false, what = null;
      for (const b of this.rivals) {
        if (b.gone || b.n <= 0 || p.last === b) continue;
        const front = b.d - Math.ceil(b.n / b.cols) * b.sp;
        if (p.d >= front && was <= b.d + .5 && Math.abs(p.x - b.x) <= b.w / 2 + .2) {
          b.hp -= p.dmg * (WEAPONS[p.w].block || 1); const n = Math.max(0, Math.ceil(b.hp / b.hpEach - 1e-9)), k = b.n - n; b.n = n;
          this.ev.push({ t: 'rhit', x: p.x, d: front, k, helm: b.helm, w: p.w }); if (n <= 0) b.gone = true; hit = true; what = b; break;
        }
      }
      if (!hit && this.boss && this.boss.hp > 0 && this.boss.st !== 'intro' && p.last !== this.boss) {
        const b = this.boss;
        if (p.d >= b.d - 1.3 && Math.abs(p.x - b.x) < b.hw) { this.hitBoss(p.dmg, p.x, p.w); if (this.phase === 'won') { P.length = 0; return; } hit = true; what = b; }   // the boss fell: hitBoss emptied the list, so stop here
      }
      if (!hit) for (const c of this.cages) {
        if (c.open || was > c.d || p.d < c.d - .6 || Math.abs(p.x - c.x) > 1 || p.last === c) continue;
        c.hp -= p.dmg; this.ev.push({ t: 'chit', x: c.x, d: c.d }); hit = true; what = c; if (c.hp <= 0) this.openCage(c); break;
      }
      if (!hit) for (const r of this.rows) {
        if (r.done || was > r.d || p.d < r.d || p.last === r) continue;
        const k = r.gates.length, li = Math.floor((p.x - r.x0) / (r.x1 - r.x0) * k);
        if (li < 0 || li >= k) continue;
        const g = r.gates[r.order[li]];
        if (g.can) {
          if (!g.broken) { g.hp = Math.max(0, g.hp - p.dmg); hit = true; what = r; this.ev.push({ t: 'canhit', row: r, g, x: p.x, d: r.d, w: p.w }); if (g.hp <= 0) { g.broken = true; this.ev.push({ t: 'canbreak', row: r, g, x: r.x0 + (li + .5) * (r.x1 - r.x0) / k, d: r.d }); } }
        } else if (g.grow && this.revealed(r)) { if (g.steps[0].n < g.max) { g.steps[0].n = Math.min(g.max, g.steps[0].n + g.grow); g.hits++; this.ev.push({ t: 'grow', row: r, g, x: p.x, d: r.d }); } hit = true; what = r; }
        break;
      }
      if (hit && p.shards) {                       // a burst: small pellets fly on past what was hit, fanned out
        for (let k = 0; k < p.shards; k++) { const u = p.shards > 1 ? k / (p.shards - 1) * 2 - 1 : 0; P.push({ x: p.x, d: p.d, d0: p.d, vx: u * 9, w: p.w, dmg: p.dmg * .4, speed: p.speed, range: 11, pierce: 0, last: what, sz: .45, shards: 0 }); }
        this.ev.push({ t: 'pop', x: p.x, d: p.d, w: p.w });
      }
      if (hit) { if (p.pierce > 0) { p.pierce--; p.last = what; hit = false; } }
      if (!hit && p.d - p.d0 < p.range && Math.abs(p.x) < 11) P[w++] = p;
    }
    P.length = w;
  }

  stepRows() {
    for (const r of this.rows) {
      if (r.done) continue;
      const gap = r.d - this.d;
      if (r.swapT < 1) r.swapT = Math.min(1, r.swapT + 1 / 36);
      if (r.swap > r.swaps && gap < (r.swaps === 0 ? (r.swap > 1 ? 24 : 17) : 11) * this.pace && gap > 0) {
        r.swaps++; r.from = r.order.slice(); r.order = r.order.length === 2 ? [r.order[1], r.order[0]] : [r.order[1], r.order[2], r.order[0]]; r.swapT = 0;
        this.ev.push({ t: 'swap', row: r });
      }
      if (gap > 0) continue;
      r.done = true;
      const k = r.gates.length, f = (this.x - r.x0) / (r.x1 - r.x0);
      if (f < -.12 || f > 1.12) continue;                          // the troop is on the other strip
      const li = clamp(Math.floor(f * k), 0, k - 1), g = r.gates[r.order[li]];
      r.picked = li;
      const x = r.x0 + (li + .5) * (r.x1 - r.x0) / k;
      if (g.can) this.passCan(g, r, x); else this.passGate(g, r, li, x);
    }
  }

  passCan(g, r, x) {
    if (!g.broken) { this.ev.push({ t: 'clonk', x, d: r.d, row: r }); return; }
    const W = this.weapon;
    if (W.key === g.weapon) W.tier = Math.min(3, W.tier + 1); else { W.key = g.weapon; W.tier = 1; }
    g.taken = true; this.ev.push({ t: 'weapon', key: W.key, tier: W.tier, x, d: r.d, row: r });
  }

  passGate(g, r, li, x) {
    const before = this.count; let shown = g; const myst = g.steps[0].op === '?';
    if (myst) { const pool = this.lv.mystery || MYSTERY, m = pool[Math.floor(this.rng() * pool.length)]; shown = { steps: m.steps.map(s => ({ ...s })) }; g.rev = shown; }
    this.count = applyGate(shown, before);
    let stat = false;
    for (const s of shown.steps) {
      if (s.op === 'f') { this.fireMul = Math.max(.3, this.fireMul * (1 + s.n / 100)); stat = true; }
      else if (s.op === 'p') { this.powMul = Math.max(.3, this.powMul * (1 + s.n / 100)); stat = true; }
      else if (s.op === 'r') { this.rangeAdd = clamp(this.rangeAdd + s.n, -12, 20); stat = true; }
    }
    this.ev.push({ t: 'gate', myst, shown, before, after: this.count, x, d: r.d, row: r, li, stat });
  }

  stepRivals(dt) {
    const h = this.hw(); let any = false;
    for (const b of this.rivals) {
      if (b.gone) continue;
      if (b.n <= 0) { b.gone = true; continue; }
      const depth = Math.ceil(b.n / b.cols) * b.sp, gap = b.d - depth - this.d;
      if (!b.awake && gap < 46 * this.pace) b.awake = true;
      b.clash = false;
      if (b.awake) {
        b.d -= b.speed * dt;
        const drift = b.hunt ? 3.2 : gap < 16 ? .7 : 0;
        if (drift) b.x += clamp(this.x - b.x, -drift * dt, drift * dt);
      }
      const touchX = Math.abs(b.x - this.x) < b.w / 2 + h * .92;
      if (b.d - depth <= this.d + h * .85 && b.d >= this.d - h && touchX) {
        b.clash = true; any = true;
        b.d = Math.max(b.d, this.d + h * .85 + depth);            // the troop pushes the block along while they fight
        this.clashAcc += (22 + .45 * Math.min(this.count, b.n)) * dt;
        while (this.clashAcc >= 1 && b.n > 0 && this.count > 0) {
          this.clashAcc -= 1; b.n--; b.hp -= b.hpEach; const k = Math.min(b.takes, this.count); this.count -= k; this.lost += k;
          this.ev.push({ t: 'clash', x: clamp(b.x, this.x - h, this.x + h), d: this.d + h * .85, k });
        }
        if (b.n <= 0) b.gone = true;
      } else if (b.d < this.d - h - 3) b.gone = true;
    }
    if (!any) this.clashAcc = Math.min(this.clashAcc, .9);
  }

  hazX(h) { return h.type === 'brush' ? h.cx + h.amp * Math.sin(h.w * this.t + h.ph) : h.x; }

  stepHaz(dt) {
    for (const h of this.haz) {
      if (h.done) { if (h.type === 'pin') h.d -= h.v * dt; continue; }
      let a, b, at;
      if (h.type === 'pin') { if (h.d - this.d < 42 * this.pace) h.d -= h.v * dt; a = h.x - h.hw; b = h.x + h.hw; at = h.d; }
      else if (h.type === 'brush') { const x = this.hazX(h); a = x - h.hw; b = x + h.hw; at = h.d; }
      else { a = h.a; b = h.b; at = h.d + h.len / 2; }
      if (this.d < at) continue;
      h.done = true;
      const f = this.share(a, b);
      if (f < .03) continue;
      const k = this.lv.hazK || 1, cap = Math.max(3, Math.round(this.count * .38));
      const n = clamp(Math.round(f * this.count * (h.type === 'gap' ? .55 : .46) * k), 1, cap);
      h.took = this.lose(n, h.type, clamp(this.x, a, b), at);
    }
  }

  openCage(c) {
    if (c.open) return; c.open = true; this.freed++; this.strays += c.n;
    const before = this.count; this.count = Math.min(MAX_COUNT, this.count + c.n);
    this.ev.push({ t: 'join', n: c.n, x: c.x, d: c.d, before, after: this.count, cage: c });
  }

  stepCages() {
    const h = this.hw();
    for (const c of this.cages) {
      if (c.open) continue;
      if (Math.abs(c.d - this.d) < h * .8 + .6 && Math.abs(c.x - this.x) < h + .75) this.openCage(c);
    }
  }

  stepGold(dt) {
    const g = this.gold; if (!g || g.st === 'caught' || g.st === 'gone') return;
    if (g.st === 'idle') { g.x = 2.6 * Math.sin(this.t * 1.3 + g.ph); if (g.d - this.d < 15) g.st = 'run'; }
    else { g.run += dt; g.d += 6.4 * dt; g.x = 3.3 * Math.sin(this.t * 1.5 + g.ph); if (g.d > this.lv.len - 8) g.d = this.lv.len - 8; }
    const h = this.hw();
    if (Math.abs(g.d - this.d) < h * .8 + .5 && Math.abs(g.x - this.x) < h + .5) { g.st = 'caught'; this.goldGot = true; this.ev.push({ t: 'gold', x: g.x, d: g.d }); }
    else if (g.d < this.d - h - 2) { g.st = 'gone'; this.ev.push({ t: 'goldGone' }); }
  }

  /* ---------------------------------------------------------------- the boss */
  startBoss() {
    const B = this.lv.boss, F = FAMILY[B.kind];
    this.boss = { kind: B.kind, grand: !!B.grand, hp: B.hp, hpMax: B.hp, x: 0, d: this.lv.len + 6 + BOSS_GAP, hw: B.grand ? 2.7 : 2.3, t: 0, st: 'intro', stT: 1.6,
      zone: null, zones: null, next: null, second: false, atk: null, queue: F.pat.map((_, j) => F.pat[(j + (this.lv.index || 0)) % F.pat.length]), last: null, pat: F.pat, sway: F.sway, tempo: B.tempo || 1, sum: B.sum || 8, hitT: 0, swayT: 0, bite: B.bite || 1 };
    this.ev.push({ t: 'bossIn' });
  }

  hitBoss(pw, x, w) {
    const b = this.boss; b.hp -= pw; b.hitT = .12; this.ev.push({ t: 'bhit', x, d: b.d - 1.3, w });
    if (b.hp <= 0) { b.hp = 0; b.st = 'down'; b.zones = b.zone = null; this.phase = 'won'; this.pel.length = 0; for (const r of this.rivals) r.gone = true; this.ev.push({ t: 'bossDown' }); }
  }

  // The boss's next attack. The first round of a fight goes through the family's list from a place that differs by
  // level; every round after that is the same list shuffled, never the same attack twice running.
  nextAttack(b) {
    if (!b.queue.length) {
      const q = b.pat.slice(); for (let j = q.length - 1; j > 0; j--) { const k = Math.floor(this.rng() * (j + 1)); [q[j], q[k]] = [q[k], q[j]]; }
      for (let j = 0; j < q.length; j++) { const prev = j ? q[j - 1] : b.last; if (q[j] === prev) for (let k = j + 1; k < q.length; k++) if (q[k] !== prev) { [q[j], q[k]] = [q[k], q[j]]; break; } }
      b.queue = q;
    }
    return (b.last = b.queue.shift());
  }

  // The strips an attack covers, from where the troop stands now. A strike takes every Dab that stands in a strip and no
  // other, so the strips are narrow enough to get out of; `bite` makes them wider.
  zonesFor(a, b) {
    const x = this.x, E = HALF + .3, k = b.bite || 1, strip = (c, w) => { c = clamp(c, -HALF + w, HALF - w); return [{ a: c - w, b: c + w }]; };
    if (a === 'stomp') return strip(x, (b.grand ? 1.3 : 1.1) * k);
    if (a === 'sweep') return [x < 0 ? { a: -E, b: .5 } : { a: -.5, b: E }];
    if (a === 'flood') { const w = (b.grand ? 1.9 : 2.4) / k, s = x < 0 ? 1 : -1; return [s > 0 ? { a: -E, b: HALF - 2 * w } : { a: -HALF + 2 * w, b: E }]; }   // one dry lane, against the far wall
    if (a === 'clap') return [{ a: -1.6 * k, b: 1.6 * k }];                                                       // the arms meet in the middle
    if (a === 'needles') { const o = this.rng() * 2.6, z = []; for (let c = -HALF - 1 + o; c < HALF + 1; c += 2.6) z.push({ a: c - .2 * k, b: c + .2 * k }); return z; }
    if (a === 'dive') return strip(x, 1.6 * k);
    return strip(x, 1 * k);                                                                                        // steam
  }

  stepBoss(dt) {
    const b = this.boss; if (b.st === 'down') return;
    b.t += dt; b.hitT = Math.max(0, b.hitT - dt); b.stT -= dt;
    const tempo = b.tempo * (1 + Math.min(1, b.t / 45) * .5);              // the longer the fight, the faster the boss
    if (b.st === 'idle' || b.st === 'intro') { if (b.st === 'idle') b.swayT += dt; b.x = Math.sin(b.swayT * .7) * b.sway; }
    if (b.stT > 0) return;
    if (b.st === 'intro') { b.st = 'idle'; b.stT = 1.1 / tempo; }
    else if (b.st === 'idle') {
      const second = !!b.next, a = b.next || this.nextAttack(b); b.atk = a; b.next = null;
      if (a === 'summon') { b.zones = b.zone = null; b.st = 'call'; b.stT = .8; }
      else {
        b.zones = this.zonesFor(a, b); b.zone = b.zones[0]; b.st = 'warn';
        b.stT = (a === 'sweep' ? 1.3 : a === 'flood' ? 1.7 : a === 'clap' ? 1.25 : a === 'needles' ? 1.2 : a === 'dive' ? .95 : a === 'steam' ? (second ? .75 : 1.05) : 1.15) / tempo;
        if (a === 'dive') b.x = (b.zone.a + b.zone.b) / 2;
      }
      this.ev.push({ t: 'warn', atk: a, zones: b.zones, zone: b.zone });
    } else if (b.st === 'warn') {
      // Every Dab standing in a marked strip is lost, and no other.
      const z = b.zone, a = b.atk, hit = this.dabsIn(b.zones), n = hit.length, before = this.count;
      if (n) { this.count -= n; this.lost += n; this.ev.push({ t: 'lose', n, why: a, x: clamp(this.x, z.a, z.b), d: this.d, cut: b.zones, before }); }
      this.ev.push({ t: 'strike', atk: a, zones: b.zones, zone: z, n });
      if (a === 'steam' && !b.second) { b.second = true; b.next = 'steam'; b.st = 'idle'; b.stT = .12; }        // the second jet follows at once
      else { b.second = false; b.st = 'strike'; b.stT = .55; }
    } else if (b.st === 'call') {
      const two = b.grand || b.sum >= 16, n = two ? Math.ceil(b.sum / 2) : b.sum;
      for (const sx of two ? [-2.6, 2.6] : [clamp(this.x, -3, 3)]) this.rivals.push(this.block(n, sx, b.d - 2.5, { awake: true, hunt: true, speed: 4.2 }));
      this.ev.push({ t: 'summon', n: b.sum });
      b.st = 'strike'; b.stT = .4;
    } else { b.st = 'idle'; b.zones = b.zone = null; b.atk = null; b.stT = (1.5 + this.rng() * .5) / tempo; }
  }

  /* ---------------------------------------------------------------- results */
  // Steps climbed, coins for each landing passed, and the stars.
  result(coinMul = 1) {
    const lv = this.lv, steps = Math.min(this.count, lv.stairs), top = steps >= lv.stairs;
    let coins = 0; const landings = [];
    for (let s = 10, k = 1; s <= steps; s += 10, k++) { const pay = landingPay(k); coins += pay; landings.push({ step: s, pay }); }
    const bossPay = 10 + lv.index * 2 + (lv.boss.grand ? 30 : 0), goldPay = this.goldGot ? goldPay_(lv) : 0, chestPay = top ? 30 + lv.index * 2 : 0;
    const stars = [this.arrive >= lv.par, this.cages.length ? this.freed >= this.cages.length : true, steps >= lv.stairStar];
    return { won: this.phase === 'won', count: this.count, arrive: this.arrive, steps, top, landings, stairCoins: coins, bossPay, goldPay, chestPay,
      coins: Math.round((coins + bossPay + goldPay + chestPay) * coinMul), stars, nStars: stars.filter(Boolean).length, freed: this.freed, cages: this.cages.length };
  }
}

export const goldPay_ = lv => 30 + lv.index * 3;
// Coins for reaching the k-th landing of the staircase (every tenth step): they rise as you climb.
export const landingPay = k => 2 + Math.floor(k / 2);

/* ------------------------------------------------------------------ the bots ------------------------------------ */
// Two players for testing. CAREFUL reads every label exactly and reacts at once. ORDINARY misjudges labels (more so the
// harder they are to work out), sometimes picks a lane without thinking, decides late, moves its finger at a human
// speed and does not always see a hazard or a boss's warning in time.
export const CAREFUL = { noise: 0, miss: 0, see: 15, far: 40, hand: 99, blind: 0, lag: 0 };
export const ORDINARY = { noise: .22, miss: .1, see: 10, far: 22, hand: 11, blind: .3, lag: .4 };

// What a lane is worth to the troop, as a head count: Dabs after it, plus a guess at what firepower is worth.
function laneWorth(g, q, gap) {
  const c = g.count;
  if (q.can) {
    if (!q.broken && q.hp > g.dps() * Math.max(0, Math.min(gap, g.range()) - 1) / g.speed * .9) return c * .96;
    const W = g.weapon, gain = (g.wBias || 0) + (W.key === q.weapon ? (W.tier < 3 ? .3 : 0) : W.key === 'flick' ? .6 : W.tier > 1 ? -.1 : .12);
    return c * (1 + gain) + 6;
  }
  if (q.steps[0].op === '?') return c * 1.1 + 6;
  let v = applyGate(q, c), f = 0;
  if (q.grow) v = applyGate({ steps: [{ op: '+', n: Math.min(q.max, q.steps[0].n + g.fireRate() * tierOf(g.weapon.key, g.weapon.tier).n * Math.max(0, gap - 4) / g.speed * .8 * q.grow) }] }, c);
  for (const s of q.steps) { if (s.op === 'f' || s.op === 'p') f += s.n / 100 * .55; else if (s.op === 'r') f += s.n * .012; }
  return v * (1 + f) + (f > 0 ? 4 : 0);
}
const hardness = q => q.can ? .6 : q.steps.length > 1 ? 1.6 : '%x/='.includes(q.steps[0].op) ? 1.2 : 'fpr'.includes(q.steps[0].op) ? 1.5 : .5;

// The x with the least of the troop inside the strips, nearest to where it is now.
function safeX(g, zones, L) {
  let best = g.x, bv = 9; const keep = g.x;
  for (let x = L.lo; x <= L.hi + .01; x += .2) { g.x = x; const f = g.shareAll(zones) + Math.abs(x - keep) * .004; if (f < bv - 1e-6) { bv = f; best = x; } }
  g.x = keep; return best;
}

// Where this player would put the middle of the troop right now. S: CAREFUL or ORDINARY; dt: the time step.
export function botSteer(g, S = CAREFUL, dt = 1 / 60) {
  const B = g._bot || (g._bot = { rng: mulberry((g.lv.seed || 1) * 31 + (g.botSeed || 0) * 977 + 5), rows: new Map(), haz: new Map(), out: g.x, seenT: 0, seenZ: null, sawIt: true });
  const want = botWant(g, S, B), L = g.limits({});
  B.out += clamp(want - B.out, -S.hand * dt, S.hand * dt);
  return clamp(B.out, L.lo, L.hi);
}

function botWant(g, S, B) {
  const h = g.hw(), L = g.limits({}), c = g.count, pc = g.pace || 1;
  let tx = g.tx, why = '';
  if (g.phase === 'boss' && g.boss) {
    const b = g.boss; tx = clamp(b.x, -3.6, 3.6);
    let near = null; for (const r of g.rivals) if (!r.gone && (!near || r.d < near.d)) near = r;
    if (near && near.d - g.d < 14) tx = clamp(near.x, -4, 4);
    if (b.zones && b.st === 'warn') {
      if (B.seenZ !== b.zones) { B.seenZ = b.zones; B.seenT = g.t; B.sawIt = B.rng() >= S.blind * .5; }
      if (g.t - B.seenT >= S.lag && B.sawIt) { const keep = g.x; g.x = tx; const bad = g.shareAll(b.zones) > .02; g.x = keep; if (bad) tx = safeX(g, b.zones, L); }
    }
    return clamp(tx, L.lo, L.hi);
  }
  const on = g.onRoute;
  let row = null;
  for (const r of g.rows) { if (r.done || r.d <= g.d) continue; if ((r.side || 0) === on) { row = r; break; } }
  const rowGap = row ? row.d - g.d : 1e9;
  const early = row && g.revealed(row) && row.gates.some(q => (q.grow && q.steps[0].n < q.max) || (q.can && !q.broken));
  if (row && row.gates.length > 1 && g.revealed(row) && (rowGap < S.see * pc || (early && rowGap < S.far * pc) || (row.swap && rowGap < (S.see + 11) * pc))) {
    let order = row.order;
    if (S.noise === 0) for (let s = row.swaps; s < row.swap; s++) order = order.length === 2 ? [order[1], order[0]] : [order[1], order[2], order[0]];
    const k = row.gates.length;
    let M = B.rows.get(row); if (!M) { M = { miss: B.rng() < S.miss ? Math.floor(B.rng() * k) : -1, n: row.gates.map(q => 1 + (B.rng() - .5) * 2 * S.noise * hardness(q)) }; B.rows.set(row, M); }
    let best = -1, bv = -1e9;
    for (let li = 0; li < k; li++) { const gi = order[li], q = row.gates[gi]; let v = laneWorth(g, q, rowGap); v = c + (v - c) * M.n[gi] + (M.n[gi] - 1) * c * .5; if (M.miss === gi) v = 1e9; if (M.lock === gi && (q.broken || rowGap > 5)) v += c * .5; if (v > bv) { bv = v; best = li; } }
    { const q = row.gates[order[best]]; if (q.can && M.lock == null) M.lock = order[best]; }
    tx = row.x0 + (best + .5) * (row.x1 - row.x0) / k; why = 'gate';
  } else {
    let pick = null, pd = 1e9;
    for (const cg of g.cages) { const gap = cg.d - g.d; if (!cg.open && gap > -1 && gap < 24 && gap < pd && (Math.abs(cg.x) > HALF + .5 ? on !== 0 : on === 0) && rowGap - gap > 4) { pd = gap; pick = { x: cg.x - Math.sign(cg.x) * Math.min(h, .9), why: 'cage' }; } }
    if (g.gold && g.gold.st !== 'caught' && g.gold.st !== 'gone' && on === 0) { const gap = g.gold.d - g.d; if (gap < 12 && gap < pd && rowGap > 8) { pd = gap; pick = { x: g.gold.x, why: 'gold' }; } }
    for (const b of g.rivals) {
      if (b.gone) continue; const gap = b.d - Math.ceil(b.n / b.cols) * b.sp - g.d; if (gap < -1 || gap > 30 || gap >= pd) continue;
      if ((Math.abs(b.x) > HALF + .5) !== (on !== 0)) continue;
      const kills = g.dps() / b.hpEach * Math.max(0, gap - 2) / (g.speed + b.speed) * .7, left = (b.n - kills) * b.takes;
      if (b.hunt || left < Math.max(2, c * .12)) { pd = gap; pick = { x: b.x, why: 'fight' }; }
      else { const away = (b.x >= g.x ? -1 : 1), x = b.x + away * (b.w / 2 + h + .7); pd = gap; pick = { x: (x < L.lo - .3 || x > L.hi + .3) ? b.x - away * (b.w / 2 + h + .7) : x, why: 'dodge' }; }
    }
    for (const r of g.routes) { const gap = r.d0 - g.d; if (on === 0 && gap < 6 && gap > -ROUTE_RAMP + 2 && h < 2.6 && S.noise === 0) { pick = { x: r.side * ROUTE_X, why: 'route' }; pd = 0; } }
    if (on !== 0 && !pick) pick = { x: on * ROUTE_X, why: 'route' };
    if (pick) { tx = pick.x; why = pick.why; }
  }
  // hazards close ahead come first
  if (why !== 'gate' || rowGap > 6) {
    for (const z of g.haz) {
      if (z.done) continue;
      let a, b, gap;
      if (z.type === 'pin') { gap = (z.d - g.d) * g.speed / (g.speed + z.v); a = z.x - z.hw; b = z.x + z.hw; }
      else if (z.type === 'brush') { gap = z.d - g.d; const x = z.cx + z.amp * Math.sin(z.w * (g.t + gap / g.speed) + z.ph); a = x - z.hw; b = x + z.hw; }
      else { gap = z.d - g.d; a = z.a; b = z.b; }
      if (gap < -1 || gap > (z.type === 'brush' ? 7 : S.noise ? 9 : 12) * pc) continue;
      let seen = B.haz.get(z); if (seen === undefined) { seen = B.rng() >= S.blind; B.haz.set(z, seen); }
      if (!seen) break;
      const m = h * .85;
      if (tx + m > a && tx - m < b) {
        const left = a - m - .15, right = b + m + .15, okL = left >= L.lo - .05, okR = right <= L.hi + .05;
        if (okL && okR) tx = Math.abs(left - tx) < Math.abs(right - tx) ? left : right;
        else if (okL) tx = left; else if (okR) tx = right;
        else tx = (a - L.lo) > (L.hi - b) ? L.lo : L.hi;
      }
      break;
    }
  }
  return clamp(tx, L.lo, L.hi);
}
