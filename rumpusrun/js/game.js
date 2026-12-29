// Rumpus Run: the run itself, with no drawing. One Game is one attempt at a level: the troop, pellets, gates, rivals,
// hazards, cages, the golden Dab, side routes and the boss. The view (world.js) reads this state and the event list.
// Distances are metres; d runs forward along the track, x across it (the track is HALF metres wide on each side).

export const HALF = 5;            // half the width of the main track
export const SP = 0.23;           // formation spacing: Dab i stands SP * sqrt(i) from the middle of the troop
export const SPEED = 9;           // metres a second forward
export const ROUTE_X = 7.5, ROUTE_HALF = 1.5, ROUTE_RAMP = 7;   // a side route: a strip beside the track, open at both ends
export const PEL_SPEED = 30, PEL_RANGE = 24;
export const MAX_COUNT = 999;
export const BOSS_GAP = 20;       // the boss stands this far beyond the line where the troop stops

const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const GOLDEN = 2.39996323;

export function mulberry(a) {
  return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}
export function slot(i, out) { const r = SP * Math.sqrt(i + .4), a = i * GOLDEN; out.x = Math.cos(a) * r; out.z = Math.sin(a) * r; return out; }
export const troopR = n => Math.min(4.4, SP * Math.sqrt(Math.max(n, 1)) + .15);
// Share of a disc (radius 1, centred on 0) that lies left of the line x = u.
const discLeft = u => { u = clamp(u, -1, 1); return (u * Math.sqrt(1 - u * u) + Math.asin(u)) / Math.PI + .5; };

// What each boss family does, in order, over and over.
export const FAMILY = {
  gloop: { pat: ['stomp', 'summon', 'stomp', 'stomp', 'summon'], sway: 1.6 },
  clatter: { pat: ['sweep', 'stomp', 'sweep', 'summon', 'sweep'], sway: 2.2 },
  whistler: { pat: ['stomp', 'stomp', 'summon', 'sweep', 'stomp'], sway: 1.2 },
  prickle: { pat: ['summon', 'sweep', 'summon', 'stomp', 'sweep'], sway: .8 },
  coo: { pat: ['sweep', 'stomp', 'summon', 'stomp', 'sweep', 'summon'], sway: 2.6 },
};

export function gateText(g) {
  if (g.op === '?') return '?';
  if (g.op === 'F') return 'F';
  return (g.op === '-' ? '\u2212' : g.op === '/' ? '\u00f7' : g.op === 'x' ? '\u00d7' : '+') + g.n;
}
// The head count after a gate. Gates never take the last Dab.
export function applyGate(g, c) {
  let r = c;
  if (g.op === '+') r = c + g.n; else if (g.op === '-') r = c - g.n; else if (g.op === 'x') r = c * g.n; else if (g.op === '/') r = Math.ceil(c / g.n);
  else if (g.op === 'F') r = c - Math.floor(c * .25);
  return clamp(Math.round(r), 1, MAX_COUNT);
}

export class Game {
  // o: { start, fire, power } from the upgrades.
  constructor(lv, o = {}) {
    this.lv = lv; this.rng = mulberry((lv.seed || 7) * 7919 + 11);
    this.x = 0; this.tx = 0; this.d = 0; this.t = 0;
    this.count = Math.max(1, o.start || 5); this.fire = o.fire || 1; this.power = o.power || 1; this.fireMul = 1;
    this.speed = lv.speed || SPEED;
    this.phase = 'run';                               // run, boss, won, lost
    this.rows = lv.rows.map(r => ({ ...r, gates: r.gates.map(g => ({ ...g, hits: 0 })), order: r.gates.map((_, i) => i), from: r.gates.map((_, i) => i), swaps: 0, swapT: 1, done: false, picked: -1 }));
    this.rivals = lv.rivals.map(r => this.block(r.n, r.x, r.d, r));
    this.haz = lv.haz.map(h => ({ ...h, done: false, d0: h.d }));
    this.cages = lv.cages.map(c => ({ ...c, hp: 4, open: false }));
    this.gold = lv.gold ? { d: lv.gold.d, x: 0, ph: this.rng() * 6, st: 'idle', run: 0 } : null;
    this.routes = lv.routes;
    this.pel = []; this.ev = []; this.fireAcc = 0; this.clashAcc = 0;
    this.boss = null; this.arrive = 0; this.freed = 0; this.strays = 0; this.goldGot = false; this.lost = 0; this.peak = this.count;
    this.onRoute = 0;                                 // -1 or 1 while the troop is on a side route
  }

  block(n, x, d, o = {}) {
    const hpEach = o.helm ? 3 : 1, cols = clamp(Math.round(Math.sqrt(n * 1.7)), 2, 13);
    return { n, n0: n, hp: n * hpEach, hpEach, x, d, cols, w: cols * .52, helm: !!o.helm, hunt: !!o.hunt, speed: o.speed || 2.6, awake: !!o.awake, gone: false, clash: false, id: (this.bid = (this.bid || 0) + 1) };
  }

  hw() { const r = troopR(this.count); return this.onRoute ? Math.min(r, ROUTE_HALF) : r; }

  route() { for (const r of this.routes) if (this.d >= r.d0 - 1 && this.d <= r.d1 + 1) return r; return null; }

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

  // Share of the troop standing between x = a and x = b.
  share(a, b) { const h = this.hw(); return discLeft((b - this.x) / h) - discLeft((a - this.x) / h); }

  lose(n, why, x, d) {
    n = Math.min(n, this.count); if (n <= 0) return 0;
    this.count -= n; this.lost += n; this.ev.push({ t: 'lose', n, why, x, d }); return n;
  }

  hasTarget() {
    const far = this.d + PEL_RANGE + 6;
    if (this.boss && this.boss.st !== 'intro') return true;
    for (const b of this.rivals) if (!b.gone && b.n > 0 && b.d > this.d && b.d - b.n / b.cols * .52 < far) return true;
    for (const c of this.cages) if (!c.open && c.d > this.d && c.d < far) return true;
    for (const r of this.rows) if (!r.done && r.d > this.d && r.d < far) for (const g of r.gates) if (g.grow) return true;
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
      this.d += this.speed * dt;
      if (this.d >= this.lv.len) { this.phase = 'boss'; this.arrive = this.count; this.startBoss(); }
    } else if (this.d < this.lv.len + 6) this.d = Math.min(this.lv.len + 6, this.d + this.speed * dt * clamp((this.lv.len + 6.4 - this.d) / 4, .1, 1));
    this.stepFire(dt); this.stepPellets(dt); this.stepRows(); this.stepRivals(dt); this.stepHaz(dt); this.stepCages(); this.stepGold(dt);
    if (this.boss) this.stepBoss(dt);
    if (this.count > this.peak) this.peak = this.count;
    if (this.count <= 0 && this.phase !== 'won') { this.count = 0; this.phase = 'lost'; this.ev.push({ t: 'lost' }); }
  }

  fireRate() { return 2.1 * this.fire * this.fireMul * Math.sqrt(Math.min(this.count, 400)); }

  stepFire(dt) {
    if (!this.hasTarget()) { this.fireAcc = Math.min(this.fireAcc, .5); return; }
    this.fireAcc += this.fireRate() * dt;
    const h = this.hw();
    while (this.fireAcc >= 1) {
      this.fireAcc -= 1;
      const a = this.rng() * 6.283, r = Math.sqrt(this.rng()) * h * .9;
      this.pel.push({ x: this.x + Math.cos(a) * r, d: this.d + Math.abs(Math.sin(a)) * r * .8, d0: this.d });
      this.shots = (this.shots || 0) + 1;
    }
  }

  stepPellets(dt) {
    const P = this.pel, pw = this.power; let w = 0;
    for (let i = 0; i < P.length; i++) {
      const p = P[i], was = p.d; p.d += PEL_SPEED * dt;
      let hit = false;
      for (const b of this.rivals) {
        if (b.gone || b.n <= 0) continue;
        const front = b.d - Math.ceil(b.n / b.cols) * .52;
        if (p.d >= front && was <= b.d + .5 && Math.abs(p.x - b.x) <= b.w / 2 + .2) {
          b.hp -= pw; const n = Math.max(0, Math.ceil(b.hp / b.hpEach - 1e-9)), k = b.n - n; b.n = n;
          this.ev.push({ t: 'rhit', x: p.x, d: front, k, helm: b.helm }); if (n <= 0) b.gone = true; hit = true; break;
        }
      }
      if (!hit && this.boss && this.boss.hp > 0 && this.boss.st !== 'intro') {
        const b = this.boss;
        if (p.d >= b.d - 1.3 && Math.abs(p.x - b.x) < b.hw) { this.hitBoss(pw, p.x); hit = true; }
      }
      if (!hit) for (const c of this.cages) {
        if (c.open || was > c.d || p.d < c.d - .6 || Math.abs(p.x - c.x) > 1) continue;
        c.hp -= pw; this.ev.push({ t: 'chit', x: c.x, d: c.d }); hit = true; if (c.hp <= 0) this.openCage(c); break;
      }
      if (!hit) for (const r of this.rows) {
        if (r.done || was > r.d || p.d < r.d) continue;
        const k = r.gates.length, li = Math.floor((p.x - r.x0) / (r.x1 - r.x0) * k);
        if (li < 0 || li >= k) continue;
        const g = r.gates[r.order[li]];
        if (g.grow && g.n < g.max) { g.n = Math.min(g.max, g.n + g.grow); g.hits++; this.ev.push({ t: 'grow', row: r, g, x: p.x, d: r.d }); hit = true; }
        else if (g.grow) hit = true;
        break;
      }
      if (!hit && p.d - p.d0 < PEL_RANGE + (p.d0 - this.d < -1 ? 0 : 0)) P[w++] = p;
    }
    P.length = w;
  }

  stepRows() {
    for (const r of this.rows) {
      if (r.done) continue;
      const gap = r.d - this.d;
      if (r.swapT < 1) r.swapT = Math.min(1, r.swapT + 1 / 36);
      if (r.swap > r.swaps && gap < (r.swaps === 0 ? (r.swap > 1 ? 24 : 17) : 11) && gap > 0) {
        r.swaps++; r.from = r.order.slice(); r.order = r.order.length === 2 ? [r.order[1], r.order[0]] : [r.order[1], r.order[2], r.order[0]]; r.swapT = 0;
        this.ev.push({ t: 'swap', row: r });
      }
      if (gap > 0) continue;
      r.done = true;
      const k = r.gates.length, f = (this.x - r.x0) / (r.x1 - r.x0);
      if (f < -.12 || f > 1.12) continue;                          // the troop is on the other strip
      const li = clamp(Math.floor(f * k), 0, k - 1), g = r.gates[r.order[li]];
      r.picked = li; this.passGate(g, r, li);
    }
  }

  passGate(g, r, li) {
    const before = this.count; let shown = g, kind = g.op;
    if (g.op === '?') {
      const pool = this.lv.mystery || MYSTERY; shown = { ...pool[Math.floor(this.rng() * pool.length)] }; g.rev = shown;
      if (shown.op === 'F') this.fireMul *= 1.5;
    } else if (g.op === 'F') this.fireMul *= 1.5;
    this.count = applyGate(shown, before);
    const x = r.x0 + (li + .5) * (r.x1 - r.x0) / r.gates.length;
    this.ev.push({ t: 'gate', op: kind, shown, before, after: this.count, x, d: r.d, row: r, li, good: this.count >= before || shown.op === 'F' });
  }

  stepRivals(dt) {
    const h = this.hw(); let any = false;
    for (const b of this.rivals) {
      if (b.gone) continue;
      if (b.n <= 0) { b.gone = true; continue; }
      const depth = Math.ceil(b.n / b.cols) * .52, gap = b.d - depth - this.d;
      if (!b.awake && gap < 46) b.awake = true;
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
          this.clashAcc -= 1; b.n--; b.hp -= b.hpEach; this.count--; this.lost++;
          this.ev.push({ t: 'clash', x: clamp(b.x, this.x - h, this.x + h), d: this.d + h * .85 });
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
      if (h.type === 'pin') { if (h.d - this.d < 42) h.d -= h.v * dt; a = h.x - h.hw; b = h.x + h.hw; at = h.d; }
      else if (h.type === 'brush') { const x = this.hazX(h); a = x - h.hw; b = x + h.hw; at = h.d; }
      else { a = h.a; b = h.b; at = h.d + h.len / 2; }
      if (this.d < at) continue;
      h.done = true;
      const f = this.share(a, b);
      if (f < .03) continue;
      const cap = Math.max(3, Math.round(this.count * .3));
      const n = clamp(Math.round(f * this.count * (h.type === 'gap' ? .5 : .42)), 1, cap);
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
      zone: null, atk: null, pi: 0, pat: F.pat, sway: F.sway, tempo: B.tempo || 1, sum: B.sum || 8, hitT: 0, swayT: 0 };
    this.ev.push({ t: 'bossIn' });
  }

  hitBoss(pw, x) {
    const b = this.boss; b.hp -= pw; b.hitT = .12; this.ev.push({ t: 'bhit', x, d: b.d - 1.3 });
    if (b.hp <= 0) { b.hp = 0; b.st = 'down'; this.phase = 'won'; this.pel.length = 0; for (const r of this.rivals) r.gone = true; this.ev.push({ t: 'bossDown' }); }
  }

  stepBoss(dt) {
    const b = this.boss; if (b.st === 'down') return;
    b.t += dt; b.hitT = Math.max(0, b.hitT - dt); b.stT -= dt;
    if (b.st === 'idle' || b.st === 'intro') { if (b.st === 'idle') b.swayT += dt; b.x = Math.sin(b.swayT * .7) * b.sway; }
    if (b.stT > 0) return;
    const h = this.hw();
    if (b.st === 'intro') { b.st = 'idle'; b.stT = 1.1 / b.tempo; }
    else if (b.st === 'idle') {
      const a = b.pat[b.pi % b.pat.length]; b.pi++; b.atk = a;
      if (a === 'stomp') { const w = b.grand ? 2.2 : 1.9, c = clamp(this.x, -HALF + w, HALF - w); b.zone = { a: c - w, b: c + w }; b.st = 'warn'; b.stT = 1.15 / b.tempo; }
      else if (a === 'sweep') { b.zone = this.x < 0 ? { a: -HALF - .3, b: 1 } : { a: -1, b: HALF + .3 }; b.st = 'warn'; b.stT = 1.3 / b.tempo; }
      else { b.zone = null; b.st = 'call'; b.stT = .8; }
      this.ev.push({ t: 'warn', atk: a, zone: b.zone });
    } else if (b.st === 'warn') {
      const f = this.share(b.zone.a, b.zone.b), z = b.zone;
      let n = 0;
      if (f > .03) n = this.lose(clamp(Math.round(f * this.count * (b.atk === 'sweep' ? .3 : .26)), 1, Math.max(3, Math.round(this.count * .3))), b.atk, clamp(this.x, z.a, z.b), this.d);
      this.ev.push({ t: 'strike', atk: b.atk, zone: z, n });
      b.st = 'strike'; b.stT = .55;
    } else if (b.st === 'call') {
      const two = b.grand || b.sum >= 16, n = two ? Math.ceil(b.sum / 2) : b.sum;
      for (const sx of two ? [-2.6, 2.6] : [clamp(this.x, -3, 3)]) this.rivals.push(this.block(n, sx, b.d - 2.5, { awake: true, hunt: true, speed: 4.2 }));
      this.ev.push({ t: 'summon', n: b.sum });
      b.st = 'strike'; b.stT = .4;
    } else { b.st = 'idle'; b.zone = null; b.atk = null; b.stT = (1.5 + this.rng() * .5) / b.tempo; }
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

// Coins for reaching the k-th landing of the staircase (every tenth step): they rise as you climb.
export const goldPay_ = lv => 30 + lv.index * 3;
export const landingPay = k => 2 + Math.floor(k / 2);

export const MYSTERY = [{ op: '+', n: 40 }, { op: 'x', n: 2 }, { op: '+', n: 25 }, { op: 'x', n: 2 }, { op: '-', n: 15 }, { op: '/', n: 2 }, { op: 'F', n: 0 }, { op: '+', n: 60 }];

/* ------------------------------------------------------------------ the bot ------------------------------------- */

function gateValue(g, c, pump) {
  if (g.op === '?') return c * 1.12 + 6;
  if (g.op === 'F') return c >= 40 ? c * .98 : c * .7;
  if (g.grow) return applyGate({ op: '+', n: Math.min(g.max, g.n + pump) }, c);
  return applyGate(g, c);
}

// Where a sensible player would put the middle of the troop right now.
export function botSteer(g) {
  const h = g.hw(), L = g.limits({}), c = g.count;
  let tx = g.tx, why = '';
  if (g.phase === 'boss' && g.boss) {
    const b = g.boss; tx = clamp(b.x, -3.6, 3.6);
    let near = null; for (const r of g.rivals) if (!r.gone && (!near || r.d < near.d)) near = r;
    if (near && near.d - g.d < 14) tx = clamp(near.x, -4, 4);
    if (b.zone && b.st === 'warn') {
      const z = b.zone, m = h * .8;
      if (tx + m > z.a && tx - m < z.b) {
        const left = z.a - m, right = z.b + m, okL = left >= L.lo - .01, okR = right <= L.hi + .01;
        if (okL && okR) tx = Math.abs(left - g.x) < Math.abs(right - g.x) ? left : right;
        else if (okL) tx = left; else if (okR) tx = right;
        else tx = (z.a - L.lo) > (L.hi - z.b) ? L.lo : L.hi;
      }
    }
    return clamp(tx, L.lo, L.hi);
  }
  const route = g.route(), on = g.onRoute;
  let row = null;
  for (const r of g.rows) { if (r.done || r.d <= g.d) continue; const side = r.x0 > HALF ? 1 : r.x1 < -HALF ? -1 : 0; if (side !== on && !(side && route && g.d < route.d0 + ROUTE_RAMP)) { if (side === 0 && on === 0) { row = r; break; } continue; } row = r; break; }
  const rowGap = row ? row.d - g.d : 1e9;
  const growRow = row && row.gates.some(q => q.grow && q.n < q.max);
  if (row && row.gates.length > 1 && (rowGap < 15 || (growRow && rowGap < 40) || (row.swap && rowGap < 26))) {
    let order = row.order;
    for (let s = row.swaps; s < row.swap; s++) order = order.length === 2 ? [order[1], order[0]] : [order[1], order[2], order[0]];
    const k = row.gates.length, pump = g.fireRate() * Math.max(0, rowGap - 4) / g.speed * .8;
    let best = -1, bv = -1e9;
    for (let li = 0; li < k; li++) { const q = row.gates[order[li]]; const v = gateValue(q, c, q.grow ? pump * q.grow : 0); if (v > bv) { bv = v; best = li; } }
    tx = row.x0 + (best + .5) * (row.x1 - row.x0) / k; why = 'gate';
  } else {
    // nearest other thing worth steering for
    let pick = null, pd = 1e9;
    for (const cg of g.cages) { const gap = cg.d - g.d; if (!cg.open && gap > -1 && gap < 24 && gap < pd && (Math.abs(cg.x) > HALF + .5 ? on !== 0 : on === 0) && rowGap - gap > 4) { pd = gap; pick = { x: cg.x - Math.sign(cg.x) * Math.min(h, .9), why: 'cage' }; } }
    if (g.gold && g.gold.st !== 'caught' && g.gold.st !== 'gone' && on === 0) { const gap = g.gold.d - g.d; if (gap < 12 && gap < pd && rowGap > 8) { pd = gap; pick = { x: g.gold.x, why: 'gold' }; } }
    for (const b of g.rivals) {
      if (b.gone) continue; const gap = b.d - Math.ceil(b.n / b.cols) * .52 - g.d; if (gap < -1 || gap > 30 || gap >= pd) continue;
      if ((Math.abs(b.x) > HALF + .5) !== (on !== 0)) continue;
      const kills = g.fireRate() * g.power / b.hpEach * Math.max(0, gap - 2) / (g.speed + b.speed) * .7, left = b.n - kills;
      if (b.hunt || left < Math.max(2, c * .12)) { pd = gap; pick = { x: b.x, why: 'fight' }; }
      else { const away = (b.x >= g.x ? -1 : 1), x = b.x + away * (b.w / 2 + h + .7); pd = gap; pick = { x: (x < L.lo - .3 || x > L.hi + .3) ? b.x - away * (b.w / 2 + h + .7) : x, why: 'dodge' }; }
    }
    for (const r of g.routes) { const gap = r.d0 - g.d; if (on === 0 && gap < 6 && gap > -ROUTE_RAMP + 2 && r.take !== false && h < 2.6) { pick = { x: r.side * ROUTE_X, why: 'route' }; pd = 0; } }
    if (on !== 0 && !pick) pick = { x: on * ROUTE_X, why: 'route' };
    if (pick) { tx = pick.x; why = pick.why; }
    else if (row && row.gates.length > 1 && rowGap < 40 && !on) tx = g.x * .98;
  }
  // hazards close ahead come first
  if (why !== 'gate' || rowGap > 6) {
    for (const z of g.haz) {
      if (z.done) continue;
      let a, b, gap;
      if (z.type === 'pin') { gap = (z.d - g.d) * g.speed / (g.speed + z.v); a = z.x - z.hw; b = z.x + z.hw; }
      else if (z.type === 'brush') { gap = z.d - g.d; const x = z.cx + z.amp * Math.sin(z.w * (g.t + gap / g.speed) + z.ph); a = x - z.hw; b = x + z.hw; }
      else { gap = z.d - g.d; a = z.a; b = z.b; }
      if (gap < -1 || gap > (z.type === 'brush' ? 7 : 12)) continue;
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
