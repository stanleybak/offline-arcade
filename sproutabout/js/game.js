// Sproutabout: the rules. Nothing here draws; world.js shows what this file decides, and the bots play it without drawing.
//
// The Sprout runs down a path 2 * HALF wide. Its number is `L`. Behind it hops a "posy": smaller Sprouts it has picked up.
//   same number      -> merges into the Sprout, which doubles
//   smaller number   -> joins the posy; two equal followers merge with each other, and a follower that reaches the
//                       leader's number merges into it; the biggest always leads
//   bigger number    -> a bump: the Sprout is knocked back and halved (a ladybird on the pot takes the bump instead)
// A level is written in relative terms (levels.js): "the same as you", "half of you", "twice you". The numbers are
// fixed when a row comes within RESOLVE metres, from the number the Sprout would have there if it keeps choosing well.
// At the gate the posy roots into the Sprout (their numbers are added) and three seeds are lobbed at the Pest.

export const HALF = 3.3, XMAX = 2.85, RESOLVE = 46, POSY_MAX = 5;
export const FLY = 0.85, AIM_MAX = 4.5, THROWS = 3, AIM_HALF = 2.9;
export const MULT = [0, 0.5, 1, 1.5];                // miss, graze, hit, bullseye
export const HIT_W = [2.0, 1.25, 0.42];              // graze, hit, bullseye half widths (metres from the Pest's middle)
export const RUNGS = 10;

export const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
export function mulberry(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

// 9999 -> "9999", 16384 -> "16K", 131072 -> "131K", 2097152 -> "2.1M"
export function fmt(n) {
  n = Math.round(n); if (n < 10000) return '' + n;
  const U = ['K', 'M', 'B', 'T', 'Q']; let u = -1, v = n;
  while (v >= 1000 && u < U.length - 1) { v /= 1000; u++; }
  return (v < 10 ? (Math.floor(v * 10) / 10).toFixed(1).replace(/\.0$/, '') : Math.floor(v)) + U[u];
}
const STAGE_AT = [4, 16, 64, 256, 2048, 16384];
export function stageOf(n) { let s = 0; while (s < 6 && n >= STAGE_AT[s]) s++; return s; }
export function auraOf(n) { return n >= 8388608 ? 3 : n >= 1048576 ? 2 : n >= 131072 ? 1 : 0; }
export function sizeOf(n) { return Math.min(1.6, .86 + .05 * Math.log2(Math.max(1, n))); }
export const radOf = n => .36 * sizeOf(n);

// lane centres for a row of n cells
export function laneX(i, n) { const w = 2 * HALF / n; return -HALF + w * (i + .5); }

/* ------------------------------------------------------------------ the troop: leader and posy ------------------ */
export function settle(T, ev) {
  const P = T.posy;
  for (let guard = 0; guard < 60; guard++) {
    let i = P.indexOf(T.L);
    if (i >= 0) { P.splice(i, 1); T.L *= 2; if (ev) ev.push({ t: 'merge', v: T.L, chain: true }); continue; }
    let did = false;
    for (let a = 0; a < P.length && !did; a++) for (let b = a + 1; b < P.length; b++) if (P[a] === P[b]) { P[a] *= 2; P.splice(b, 1); if (ev) ev.push({ t: 'pmerge', v: P[a] }); did = true; break; }
    if (did) continue;
    let m = -1; for (let a = 0; a < P.length; a++) if (P[a] > T.L && (m < 0 || P[a] > P[m])) m = a;
    if (m >= 0) { const old = T.L; T.L = P[m]; P[m] = old; if (ev) ev.push({ t: 'swap', v: T.L }); continue; }
    if (P.length > POSY_MAX) { P.sort((a, b) => b - a); const s = P.pop(); P[P.length - 1] += s; if (ev) ev.push({ t: 'bundle' }); continue; }
    break;
  }
  P.sort((a, b) => b - a);
}
// Touching a Sprout with number v. Returns 'merge', 'collect' or 'bump' (a bump changes nothing here).
export function touch(T, v, ev) {
  if (v > T.L) return 'bump';
  if (v === T.L) { T.L *= 2; if (ev) ev.push({ t: 'merge', v: T.L }); settle(T, ev); return 'merge'; }
  T.posy.push(v); if (ev) ev.push({ t: 'collect', v }); settle(T, ev); return 'collect';
}
export function halve(T, ev) { T.L = Math.max(1, Math.ceil(T.L / 2)); settle(T, ev); }
export function applyOp(L, op, n) {
  if (op === '+') return L + n; if (op === '-') return Math.max(1, L - n);
  if (op === 'x') return L * n; if (op === '/') return Math.max(1, Math.ceil(L / n)); return L;
}
export const power = T => T.L + T.posy.reduce((a, b) => a + b, 0);
const copyT = T => ({ L: T.L, posy: T.posy.slice() });
const scoreT = T => T.L + .55 * T.posy.reduce((a, b) => a + b, 0);

/* ------------------------------------------------------------------ rows ---------------------------------------- */
// The number a relative sprout takes beside a leader of L. Halves, quarters and eighths are exact shares, so that
// they add up to L again; where L does not divide, the next share up is used (a quarter of 6 is 3, like its half).
export function valueFor(th, L) {
  if (th.abs) return th.abs;
  const f = th.f;
  if (f === 'n') return L + Math.max(1, Math.floor(L / 8));          // a near miss: a little bigger than you
  if (f === 1) return L;
  if (f < 1) { let k = Math.round(1 / f); while (k > 2 && L % k) k >>= 1; return Math.max(1, Math.floor(L / k)); }
  return Math.ceil(L * f);
}
// Gates land on round numbers (three binary digits), so that halves and quarters of the result stay whole.
export function nice(v) { if (v < 8) return Math.max(1, Math.round(v)); const p = Math.pow(2, Math.floor(Math.log2(v)) - 2); return Math.round(v / p) * p; }
export function resolveRow(row, L) {
  for (const th of row.things) {
    if (th.k === 'sp') th.v = valueFor(th, L);
    else if (th.k === 'gate') for (const c of th.cells) if (c.op) {
      if (c.abs) c.n = c.abs;
      else if (c.op === '+') c.n = Math.max(1, nice(L * (1 + c.f)) - L);
      else c.n = Math.max(1, Math.min(L - 1, L - nice(L * (1 - c.f))));
    }
  }
  row.res = true;
}
// What each choice in a row would do to troop T. Returns [{th, cell, x, T, score, bad}] (x is the resting place).
export function options(T, row, lo = -9, hi = 9) {
  const out = [], base = scoreT(T);
  for (const th of row.things) {
    if (th.gone) continue;
    if (th.k === 'gate') {
      for (const c of th.cells) { if (c.x < lo || c.x > hi) continue; const N = copyT(T); if (c.op) { N.L = applyOp(N.L, c.op, c.n); settle(N); } out.push({ th, cell: c, x: c.x, T: N, score: scoreT(N), bad: scoreT(N) < base }); }
      continue;
    }
    if (th.x < lo || th.x > hi) continue;
    const N = copyT(T); let bad = false, bonus = 0;
    if (th.k === 'sp') { if (touch(N, th.v) === 'bump') { halve(N); bad = true; } }
    else if (th.k === 'can') { N.L *= 2; settle(N); }
    else if (th.k === 'sh') { halve(N); bad = true; }
    else if (th.k === 'snail') { if (N.posy.length) N.posy.pop(); bad = true; bonus = -.01 * base; }
    else if (th.k === 'pk') bonus = .02 * base + .01;
    else if (th.k === 'lady') bonus = .3 * base;
    out.push({ th, x: th.x, T: N, score: scoreT(N) + bonus, bad });
  }
  return out;
}
export const fullGate = row => row.things.some(th => th.k === 'gate' && th.cells.every(c => c.op));
// The best single choice of a row (or passing it by, when that is possible).
export function best(T, row, lo, hi, marks) {
  let b = null; for (const o of options(T, row, lo, hi)) { if (marks && (o.cell ? o.cell.par : o.th.par)) return o; if (!b || o.score > b.score) b = o; }
  if (!fullGate(row) && (!b || b.score <= scoreT(T))) return null;
  return b;
}
// The power a player who always takes the best choice arrives with: the level's par.
export function virtualPar(lv) {
  const T = { L: lv.start, posy: [] };
  for (const r of lv.rows) {
    const row = { things: r.things.map(th => th.k === 'gate' ? { ...th, cells: th.cells.map(c => ({ ...c })) } : { ...th }) };
    resolveRow(row, T.L); const b = best(T, row, -9, 9, true); if (b) { T.L = b.T.L; T.posy = b.T.posy; }
  }
  return power(T);
}

/* ------------------------------------------------------------------ the Pest's dance ---------------------------- */
// Where the Pest's middle is at finale time t, and whether it can be hit (the mole goes underground).
export function pestAt(p, t) {
  const sp = p.sp, k = p.kind;
  if (k === 'slug') return { x: 1.9 * Math.sin(t * sp * 1.45), up: true };
  if (k === 'aphid') return { x: 1.75 * Math.sin(t * sp * 2.0) + .45 * Math.sin(t * sp * 4.7 + 1), up: true };
  if (k === 'crow') { const f = t * sp * 2.3; return { x: 2.35 * Math.sin(f + .45 * Math.sin(2 * f)), up: true }; }
  const st = p.stations || (p.stations = (() => { const r = mulberry(p.seed || 5), a = []; let x = 0; for (let i = 0; i < 64; i++) { if (k === 'mole') { let n; do n = [-2.2, 0, 2.2][r() * 3 | 0]; while (n === x); x = n; } else { let n; do n = (r() * 2 - 1) * 2.3; while (Math.abs(n - x) < 1.5); x = n; } a.push(x); } return a; })());
  if (k === 'mole') { const up = 1.55 / sp, dn = .65 / sp, c = t / (up + dn), i = Math.floor(c) % 64, f = (c - Math.floor(c)) * (up + dn); return f < up ? { x: st[i], up: true, f: f / up } : { x: st[(i + 1) % 64], up: false, f: (f - up) / dn }; }
  const hold = .95 / sp, dash = .4 / sp, c = t / (hold + dash), i = Math.floor(c) % 64, f = (c - Math.floor(c)) * (hold + dash);       // weevil
  if (f < hold) return { x: st[i], up: true, hold: true };
  const u = (f - hold) / dash, e = u * u * (3 - 2 * u); return { x: st[i] + (st[(i + 1) % 64] - st[i]) * e, up: true };
}

/* ------------------------------------------------------------------ one run ------------------------------------- */
export class Game {
  // opt: { roots: damage multiplier, aim: bullseye width multiplier, shields: ladybirds at the start, pouch: packet multiplier }
  constructor(lv, opt = {}) {
    this.lv = lv; this.opt = { roots: 1, aim: 1, shields: 0, pouch: 1, ...opt };
    this.rows = lv.rows.map((r, i) => ({ i, d: r.d, late: r.late, res: false, things: r.things.map(th => th.k === 'gate' ? { ...th, cells: th.cells.map(c => ({ ...c })) } : { ...th }) }));
    this.zones = lv.zones.map(z => ({ ...z }));
    this.T = { L: lv.start, posy: [] }; this.d = 0; this.x = 0; this.bx = 0; this.tx = 0; this.wo = 0; this.t = 0;
    this.phase = 'run'; this.ev = []; this.inv = 0; this.kb = 0; this.slimeT = 0; this.shields = Math.min(2, this.opt.shields | 0); this.cor = null; this.wind = 0;
    this.packets = 0; this.stage = stageOf(this.T.L); this.peak = this.T.L; this.bumps = 0; this.merges = 0; this.next = 0;
    this.pest = { ...lv.pest, hpMax: lv.pest.hp, x: 0, up: true }; this.total = 0; this.throwN = 0; this.ft = 0; this.aimX = 0; this.aimT = 0; this.flyT = 0; this.restT = 0; this.shots = []; this.down = false; this.P = 0;
    this.resolveAhead();
  }
  get L() { return this.T.L; }
  thingX(th) { return th.mv ? th.x + th.mv.a * Math.sin(th.mv.w * this.t + th.mv.ph) : th.x; }
  thingXAt(th, t) { return th.mv ? th.x + th.mv.a * Math.sin(th.mv.w * t + th.mv.ph) : th.x; }
  zoneAt(d, kinds) { for (const z of this.zones) if (d >= z.d && d <= z.d1 && (!kinds || kinds.includes(z.k))) return z; return null; }

  // Rows coming into view get their numbers from the number a well-played Sprout would bring to them.
  resolveAhead() {
    const R = this.rows;
    for (let i = this.next; i < R.length && R[i].d < this.d + RESOLVE; i++) {
      if (R[i].res) continue;
      const T = copyT(this.T);
      for (let j = this.next; j < i; j++) { if (R[j].d <= this.d) continue; const b = best(T, R[j], -9, 9, true); if (b) { T.L = b.T.L; T.posy = b.T.posy; } }
      resolveRow(R[i], T.L); this.ev.push({ t: 'row', row: R[i] });
    }
    while (this.next < R.length && R[this.next].d < this.d - 3) this.next++;
  }

  hurt(why, x, th) {
    if (this.shields > 0) { this.shields--; this.inv = 1; this.ev.push({ t: 'block', x, d: this.d, why }); if (th) th.gone = true; return false; }
    const before = this.T.L; halve(this.T, this.ev); this.bumps++;
    this.ev.push({ t: why, x, d: this.d, before, after: this.T.L }); return true;
  }

  step(dt, steer, fire) {
    this.t += dt;
    if (this.phase === 'run') this.run(dt, steer); else if (this.phase !== 'won' && this.phase !== 'lost') this.finale(dt, steer, fire);
    const st = stageOf(this.T.L); if (st !== this.stage) { this.ev.push({ t: st > this.stage ? 'stage' : 'wilt', n: st, x: this.x, d: this.d }); this.stage = st; }
    if (this.T.L > this.peak) this.peak = this.T.L;
  }

  run(dt, steer) {
    const lv = this.lv, T = this.T, ev = this.ev, prevD = this.d;
    if (this.inv > 0) this.inv -= dt;
    // forward
    let v = lv.speed; if (this.slimeT > 0) { this.slimeT -= dt; v *= .55; }
    if (this.kb > 0) { this.kb -= dt; v = -9 * Math.max(0, this.kb / .45); }
    this.d = Math.max(0, this.d + v * dt);
    // sideways
    if (steer != null) this.tx = clamp(steer, -XMAX - Math.max(0, this.wo), XMAX - Math.min(0, this.wo));
    const vmax = (this.slimeT > 0 ? 4.5 : 18) * dt; this.bx += clamp(this.tx - this.bx, -vmax, vmax);
    const wz = this.zoneAt(this.d, ['wind']); const wt = wz ? wz.dir * 1.9 : 0; if (wz && !this.wind) ev.push({ t: 'wind', dir: wz.dir }); this.wind = wz ? wz.dir : 0;
    this.wo += clamp(wt - this.wo, -3.2 * dt, 3.2 * dt);
    let px = clamp(this.bx + this.wo, -XMAX, XMAX);
    const rP = radOf(T.L);
    // hedge walls and water
    const hz = this.zoneAt(this.d, ['hedge']);
    if (hz) {
      if (this.cor == null || this.corZ !== hz) { this.corZ = hz; this.cor = corOf(hz, this.x); }
      const c = hz.cors[this.cor], lo = c[0] + .42, hi = c[1] - .42;
      if (px < lo || px > hi) { px = clamp(px, lo, hi); this.bx = px - this.wo; }
    } else this.cor = null;
    const wa = this.zoneAt(this.d, ['water']);
    if (wa && this.d > wa.d + .4 && this.d < wa.d1 - .4 && this.inv <= 0) {
      let ok = false, near = null, nd = 99; for (const c of wa.cors) { if (px >= c[0] - .2 && px <= c[1] + .2) ok = true; const m = clamp(px, c[0] + .5, c[1] - .5), q = Math.abs(m - px); if (q < nd) { nd = q; near = m; } }
      if (!ok) { this.hurt('splash', px); this.inv = Math.max(this.inv, 1.1); px = near; this.bx = px - this.wo; this.tx = this.bx; ev.push({ t: 'rescue', x: px }); }
    }
    this.x = px;
    for (const z of this.zones) if (z.k === 'slime' && this.d >= z.d && this.d <= z.d1 && Math.abs(px - z.x) < z.hw) { if (this.slimeT <= 0) ev.push({ t: 'slime', x: px, d: this.d }); this.slimeT = .22; }
    // things
    for (let i = this.next; i < this.rows.length; i++) {
      const row = this.rows[i]; if (row.d > this.d + 3) break; if (!row.res) continue;
      for (const th of row.things) {
        if (th.gone) continue;
        const td = row.d + (th.dz || 0), dz = Math.abs(td - this.d), crossed = prevD < td && this.d >= td;
        if (th.k === 'gate') {
          if (!crossed || th.done) continue; th.done = true;
          for (const c of th.cells) if (c.op && px >= c.x0 && px < c.x1) { const before = T.L; T.L = applyOp(T.L, c.op, c.n); settle(T, ev); c.used = true; ev.push({ t: 'gate', th, cell: c, x: c.x, d: td, before, after: T.L }); }
          continue;
        }
        const tx = this.thingX(th), dx = Math.abs(px - tx);
        if (th.k === 'sp') {
          const rI = radOf(th.v), big = th.v > T.L;
          if (dz > .55 + (big ? 0 : .25) || dx > (rP + rI) * (big ? .82 : 1.12) + (big ? 0 : .12)) continue;
          if (big) {
            if (this.inv > 0 || th.hit) continue; th.hit = true;
            if (this.hurt('bump', tx, th)) { this.kb = .45; this.inv = 1.35; }
          } else { th.gone = true; const r = touch(T, th.v, ev); if (r === 'merge') this.merges++; ev.push({ t: 'take', th, x: tx, d: td, how: r }); }
        } else if (th.k === 'can') { if (crossed && dx < 1.2) { th.done = true; const before = T.L; T.L *= 2; settle(T, ev); ev.push({ t: 'can', x: tx, d: td, before, after: T.L }); } }
        else if (th.k === 'sh') { if (dz < .5 && dx < .55 + rP * .6 && this.inv <= 0 && !th.hit) { th.hit = true; if (this.hurt('snip', tx, th)) this.inv = .7; } }
        else if (th.k === 'pk') { if (dz < .8 && dx < .7 + rP * .6) { th.gone = true; this.packets++; ev.push({ t: 'packet', x: tx, d: td }); } }
        else if (th.k === 'lady') { if (dz < .8 && dx < .75 + rP * .6) { th.gone = true; this.shields = Math.min(2, this.shields + 1); ev.push({ t: 'shield', x: tx, d: td }); } }
        else if (th.k === 'snail') { if (dz < .6 && dx < .5 + rP * .6 && !th.hit && this.inv <= 0) { th.hit = true; if (this.shields > 0) this.hurt('snail', tx); else if (T.posy.length) { const v = T.posy.pop(); ev.push({ t: 'snail', x: tx, d: td, v }); } } }
      }
    }
    this.resolveAhead();
    if (this.d >= lv.len) { this.d = lv.len; this.phase = 'plant'; this.ft = 0; this.rootT = .9; this.tx = this.bx = this.x = this.x * .0; this.wo = 0; this.aimX = 0; ev.push({ t: 'plant' }); ev.push({ t: 'pestIn' }); }
  }

  finale(dt, steer, fire) {
    const ev = this.ev, T = this.T, p = this.pest; this.ft += dt;
    const q = pestAt(p, this.ft); p.x = q.x; p.up = q.up; p.f = q.f; p.hold = q.hold;
    if (this.phase === 'plant') {
      this.rootT -= dt;
      if (this.rootT <= 0) {
        if (T.posy.length) { const v = T.posy.pop(); T.L += v; this.rootT = .26; ev.push({ t: 'root', v, n: T.posy.length }); }
        else { this.P = T.L; this.phase = 'aim'; this.aimT = 0; ev.push({ t: 'aim', n: 0 }); }
      }
      return;
    }
    if (steer != null) this.aimX += clamp(clamp(steer, -AIM_HALF, AIM_HALF) - this.aimX, -16 * dt, 16 * dt);
    if (this.phase === 'aim') {
      this.aimT += dt;
      if ((fire && this.aimT > .22) || this.aimT > AIM_MAX) { this.phase = 'fly'; this.flyT = 0; this.shotX = this.aimX; ev.push({ t: 'throw', x: this.shotX, n: this.throwN, auto: !fire }); }
    } else if (this.phase === 'fly') {
      this.flyT += dt;
      if (this.flyT >= FLY) {
        const dx = Math.abs(this.shotX - p.x), bw = HIT_W[2] * this.opt.aim;
        const k = !p.up ? 0 : dx < bw ? 3 : dx < HIT_W[1] ? 2 : dx < HIT_W[0] ? 1 : 0;
        const dmg = Math.round(this.P * MULT[k] * this.opt.roots); this.total += dmg; this.shots.push(k); this.throwN++;
        p.hp = Math.max(0, p.hpMax - this.total);
        ev.push({ t: 'hit', k, dmg, x: this.shotX, px: p.x, n: this.throwN });
        if (!this.down && this.total >= p.hpMax) { this.down = true; ev.push({ t: 'pestDown' }); }
        this.phase = 'rest'; this.restT = k === 3 ? .95 : .75;
      }
    } else if (this.phase === 'rest') {
      this.restT -= dt;
      if (this.restT <= 0) {
        if (this.throwN < THROWS) { this.phase = 'aim'; this.aimT = 0; ev.push({ t: 'aim', n: this.throwN }); }
        else { this.phase = this.down ? 'won' : 'lost'; ev.push({ t: this.phase }); }
      }
    }
  }

  // How far up the trellis this much damage climbs: each rung is the same factor more than the one below.
  rungsFor(total) {
    const hp = this.pest.hpMax, top = Math.max(this.lv.top, hp * 1.5); if (total < hp) return 0;
    return clamp(Math.floor(RUNGS * Math.log(total / hp) / Math.log(top / hp) + 1e-9), 0, RUNGS);
  }
  result() {
    const won = this.phase === 'won', rungs = won ? this.rungsFor(this.total) : 0, lv = this.lv;
    const bounty = won ? lv.pest.bounty : 0, climb = rungs * (rungs + 1) / 2 * lv.rungPay, k = this.opt.pouch;
    return { won, total: this.total, hp: this.pest.hpMax, P: this.P, rungs, top: rungs >= RUNGS, stars: [won, rungs >= 5, rungs >= RUNGS], nStars: won ? 1 + (rungs >= 5) + (rungs >= RUNGS) : 0,
      found: Math.round(this.packets * k), bounty: Math.round(bounty * k), climb: Math.round(climb * k), coins: Math.round((this.packets + bounty + climb) * k), shots: this.shots.slice(), bumps: this.bumps, peak: this.peak };
  }
}
export function corOf(z, x) { let b = 0, bd = 99; z.cors.forEach((c, i) => { const m = Math.abs(clamp(x, c[0], c[1]) - x); if (m < bd) { bd = m; b = i; } }); return b; }

/* ------------------------------------------------------------------ the test players ---------------------------- */
// CAREFUL reads every number, looks well ahead and aims true. ORDINARY looks late, sometimes misreads a row or does not
// see a hazard, steers loosely and aims by eye. STILL never touches the screen.
export const CAREFUL = { name: 'careful', look: 30, misread: 0, blind: 0, rate: 30, jit: 0, aimErr: .05, lead: [1, 1], wait: [.45, .6], deep: true };
export const ORDINARY = { name: 'ordinary', look: 14, misread: .06, blind: .08, rate: 9, jit: .2, aimErr: .42, lead: [.35, 1.1], wait: [.7, 2.2], deep: false };
export const STILL = { name: 'still', still: true };

function chooseCor(g, S, b, z) {
  if (z.cors.length < 2) return 0;
  const rows = g.rows.filter(r => r.res && r.d >= z.d - .5 && r.d <= z.d1 + .5);
  if (b.rnd() < S.misread * 1.5 || !rows.length) return rows.length ? (b.rnd() * z.cors.length | 0) : corOf(z, g.x);
  let bi = 0, bs = -1e99;
  z.cors.forEach((c, i) => {
    const T = copyT(g.T); let sc = 0;
    for (const r of (S.deep ? rows : rows.slice(0, 2))) { const o = best(T, r, c[0], c[1]); if (o) { T.L = o.T.L; T.posy = o.T.posy; } else if (fullGate(r)) sc -= 1e6; }
    sc += scoreT(T) - Math.abs((c[0] + c[1]) / 2 - g.x) * 1e-3;
    if (sc > bs) { bs = sc; bi = i; }
  });
  return bi;
}
export function botSteer(g, S, dt) {
  if (S.still) return null;
  const b = g._bot || (g._bot = { rnd: mulberry(977 + (g.botSeed || 0) * 7919), row: -1, pick: null, out: 0, z: null, cor: 0, aim: null });
  if (g.phase !== 'run') return botAim(g, S, b, dt);
  // the corridor to be in (water, hedge)
  let lo = -XMAX, hi = XMAX, zc = null;
  for (const z of g.zones) { if ((z.k !== 'water' && z.k !== 'hedge') || z.d1 < g.d) continue; if (z.d - g.d < S.look + 6) zc = z; break; }
  if (zc) {
    if (b.z !== zc && zc.d - g.d < (S.deep ? 11 : 9)) { b.z = zc; b.cor = chooseCor(g, S, b, zc); }
    if (b.z !== zc) zc = null; else if (g.d > zc.d) b.cor = corOf(zc, g.x);
  }
  const inCor = d => zc && d >= zc.d - 1 && d <= zc.d1 + 1;
  // the next row
  let row = null; for (let i = g.next; i < g.rows.length; i++) { const r = g.rows[i]; if (r.d > g.d - .9) { if (r.res && r.d - g.d < S.look) row = r; break; } }
  let target = b.out;
  if (zc && zc.d - g.d < 9) { const c = zc.cors[b.cor]; lo = c[0] + .55; hi = c[1] - .55; target = clamp(target, lo, hi); if (zc.k === 'water') target = (c[0] + c[1]) / 2; }
  if (row) {
    const cl = inCor(row.d) ? zc.cors[b.cor] : null, tArr = g.t + (row.d - g.d) / g.lv.speed;
    if (b.row !== row.i || S.deep) {
      const first = b.row !== row.i; b.row = row.i;
      const opts = options(g.T, row, cl ? cl[0] : -9, cl ? cl[1] : 9), base = scoreT(g.T);
      let pick = null;
      if (first && b.rnd() < S.misread && opts.length) pick = opts[b.rnd() * opts.length | 0];
      else { for (const o of opts) if (!pick || o.score > pick.score) pick = o; if (pick && pick.score <= base && !fullGate(row)) pick = null; }
      if (first) b.blindRow = b.rnd() < S.blind;
      b.pick = pick; b.opts = opts;
    }
    if (b.pick) target = b.pick.cell ? b.pick.x : g.thingXAt(b.pick.th, tArr);
    else if (!b.blindRow) {
      // pass the row by: the free spot nearest to where the Sprout is
      const rP = radOf(g.T.L), bad = b.opts.filter(o => o.bad || (o.th.k === 'gate' && o.score < scoreT(g.T))).map(o => { if (o.cell) return [o.cell.x0, o.cell.x1]; const x = g.thingXAt(o.th, tArr), w = (o.th.k === 'sp' ? (rP + radOf(o.th.v)) * .82 : .55 + rP * .6) + .22 + (o.th.mv ? .3 : 0); return [x - w, x + w]; });
      let bx = null, bd = 99; const a = cl ? cl[0] + .55 : -XMAX, z = cl ? cl[1] - .55 : XMAX;
      for (let k = 0; k <= 24; k++) { const x = a + (z - a) * k / 24; if (bad.some(q => x > q[0] && x < q[1])) continue; const dd = Math.abs(x - g.x); if (dd < bd) { bd = dd; bx = x; } }
      if (bx != null) target = bx;
    }
    if (cl) target = clamp(target, cl[0] + .5, cl[1] - .5);
  }
  if (zc && g.d > zc.d - 2.2 && g.d < zc.d1 + .4) { const c = zc.cors[b.cor]; target = clamp(target, c[0] + .5, c[1] - .5); }
  if (g.wind && S.deep) target -= 0;        // dragging already sets where the Sprout should be; the wind offset is undone below
  const want = clamp(target, -XMAX, XMAX) - (S.deep ? g.wo : g.wo * .75);
  const j = S.jit ? (b.jx = (b.jx || 0) * .96 + (b.rnd() - .5) * S.jit * .35) : 0;
  b.out += clamp(want + j - b.out, -S.rate * dt, S.rate * dt);
  return b.out;
}
function botAim(g, S, b, dt) {
  if (g.phase !== 'aim') { b.aim = null; return g.aimX; }
  if (!b.aim) b.aim = { lead: S.lead[0] + (S.lead[1] - S.lead[0]) * b.rnd(), err: (b.rnd() + b.rnd() + b.rnd() - 1.5) * 2 * S.aimErr, wait: S.wait[0] + (S.wait[1] - S.wait[0]) * b.rnd() };
  const q = pestAt(g.pest, g.ft + FLY * b.aim.lead + .02);
  return clamp(q.x + b.aim.err, -AIM_HALF, AIM_HALF);
}
export function botFire(g, S) {
  if (S.still || g.phase !== 'aim') return false; const b = g._bot; if (!b || !b.aim) return false;
  if (g.aimT < b.aim.wait) return false;
  const q = pestAt(g.pest, g.ft + FLY), now = pestAt(g.pest, g.ft);
  if (S.deep) return q.up && Math.abs(g.aimX - (q.x + b.aim.err)) < .1 && (g.pest.kind !== 'mole' || (q.f < .8));
  return now.up && (g.aimT > b.aim.wait + .5 || Math.abs(g.aimX - (pestAt(g.pest, g.ft + FLY * b.aim.lead).x + b.aim.err)) < .3);
}
// One whole level without drawing. Returns the Game.
export function simulate(lv, S = CAREFUL, seed = 0, opt) {
  const g = new Game(lv, opt); g.botSeed = seed; const dt = 1 / 60;
  for (let n = 0; n < 60 * 600 && g.phase !== 'won' && g.phase !== 'lost'; n++) { const s = botSteer(g, S, dt); g.step(dt, s, botFire(g, S)); g.ev.length = 0; }
  return g;
}
