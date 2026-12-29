// Needlewend: rules, level generator and solver. No drawing in this file.
// A level is a set of patches on a w x h grid. The player stitches one line through every patch.
//   type[c]  0 gap, 1 patch, 2 crossover patch (stitched twice, straight through, once across and once down)
//   block[c] 0, or 1..4 for a solid thing (pincushion, thimble, spool, button box) standing in a closed-in gap
//   way[c]   -1, or the only direction (0 up, 1 right, 2 down, 3 left) in which a chevron patch may be entered
//   pin[c]   0, or the pin number; pins are passed in order 1, 2, 3...
//   start    the knot patch where the line begins (always given)
//   end      the button patch where the line must finish, or -1
//   wr[c], wd[c]  1 if a piped seam closes the edge between c and its right / lower neighbour
//   rib[c]   0, or 1 / 2 for a corduroy patch whose ribs run up-down / across: the line may only pass along the ribs
//   mate[c]  -1, or the other patch of a pair of buttonholes: a line that enters one goes under and comes up at the other
//   dye[c]   0, or 1 / 2 for a dye pot that colours the thread; tint[c] 0, or the colour the thread must have to sew this patch
//   zr[c], zd[c]  1 if the zip lies on the edge between c and its right / lower neighbour; it is shut until patch `pull` is sewn
//   sol      one full solution (cell indices; a crossover appears twice), kept for hints
// Levels come from the level number alone, with whole-number arithmetic, so every device builds the same ones.
// The whole file is one function so that the hint search can be handed, as text, to a background worker.
function NWLIB(root) {
  'use strict';
  const DX = [0, 1, 0, -1], DY = [-1, 0, 1, 0];
  const now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());
  function hash32(a) { a |= 0; a = Math.imul(a ^ (a >>> 16), 0x85ebca6b); a = Math.imul(a ^ (a >>> 13), 0xc2b2ae35); return (a ^ (a >>> 16)) >>> 0; }
  function RNG(seed) {
    let s = seed >>> 0;
    const f = () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    f.int = n => Math.floor(f() * n);
    f.pick = a => a[f.int(a.length)];
    f.shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = f.int(i + 1), t = a[i]; a[i] = a[j]; a[j] = t; } return a; };
    return f;
  }

  // ---------------- rules (shared by the game, the solver and the generator) ----------------
  function newState(L) { return { L, path: [], cnt: new Uint8Array(L.w * L.h), bax: new Int8Array(L.w * L.h).fill(-1), pins: 0, left: L.total, col: 0, cols: [] }; }
  function stepDir(L, a, b) { const d = b - a; return d === -L.w ? 0 : d === 1 ? 1 : d === L.w ? 2 : d === -1 ? 3 : -1; }
  function walled(L, a, d) { return d === 0 ? L.wd[a - L.w] : d === 1 ? L.wr[a] : d === 2 ? L.wd[a] : L.wr[a - 1]; }   // for a step that stays on the grid
  function zipAt(L, a, d) { return d === 0 ? L.zd[a - L.w] : d === 1 ? L.zr[a] : d === 2 ? L.zd[a] : L.zr[a - 1]; }
  // A step is shut by a piped seam, or by the zip for as long as its pull patch is not sewn.
  function shut(L, st, a, d) { return walled(L, a, d) || (L.pull >= 0 && !st.cnt[L.pull] && zipAt(L, a, d)) ? 1 : 0; }
  function canStart(L, c) { return c >= 0 && L.type[c] === 1 && (L.start < 0 || L.start === c) && L.pin[c] <= 1 && L.mate[c] < 0 && !L.tint[c] && !(L.end === c && L.total > 1); }
  // The line has just gone down a buttonhole: the patch where it must come up, or -1.
  function forced(L, st) { const p = st.path, n = p.length; if (!n) return -1; const m = L.mate[p[n - 1]]; return m >= 0 && !st.cnt[m] ? m : -1; }
  // The patch reached by one step in direction d from the head of the line, or -1 if that step is not allowed.
  // While the line is down a buttonhole every direction gives the same answer: the other buttonhole of the pair.
  function target(L, st, d) {
    const p = st.path, n = p.length; if (!n) return -1;
    const h = p[n - 1], w = L.w, f = L.mate[h]; if (f >= 0 && !st.cnt[f]) return f;
    const x = h % w + DX[d], y = (h / w | 0) + DY[d];
    if (x < 0 || y < 0 || x >= w || y >= L.h) return -1;
    const t = y * w + x, ty = L.type[t]; if (!ty || shut(L, st, h, d)) return -1;
    if (L.type[h] === 2 && stepDir(L, p[n - 2], h) !== d) return -1;            // a crossover is passed straight through
    if (L.rib[h] && L.rib[h] - 1 !== (d & 1)) return -1;                         // corduroy is left along its ribs
    if (ty === 1) {
      if (st.cnt[t]) return -1;
      if (L.way[t] >= 0 && L.way[t] !== d) return -1;
      if (L.rib[t] && L.rib[t] - 1 !== (d & 1)) return -1;                       // and entered along them
      if (L.pin[t] && L.pin[t] !== st.pins + 1) return -1;
      if (L.tint[t] && L.tint[t] !== st.col) return -1;                          // a tinted patch takes thread of its own colour only
      if (t === L.end && st.left !== 1) return -1;                               // the button is sewn on last
      return t;
    }
    if (st.cnt[t] >= 2 || (st.cnt[t] === 1 && st.bax[t] === (d & 1))) return -1;
    const x2 = x + DX[d], y2 = y + DY[d];                                        // and there must be room to come out the far side
    if (x2 < 0 || y2 < 0 || x2 >= w || y2 >= L.h) return -1;
    const u = y2 * w + x2;
    if (L.type[u] !== 1 || st.cnt[u] || shut(L, st, t, d)) return -1;
    if (L.way[u] >= 0 && L.way[u] !== d) return -1;
    if (L.rib[u] && L.rib[u] - 1 !== (d & 1)) return -1;
    if (L.pin[u] && L.pin[u] !== st.pins + 1) return -1;
    if (L.tint[u] && L.tint[u] !== st.col) return -1;
    if (u === L.end && st.left !== 2) return -1;
    return t;
  }
  function push(st, t) {
    const L = st.L, p = st.path;
    if (L.type[t] === 2 && st.cnt[t] === 0) st.bax[t] = stepDir(L, p[p.length - 1], t) & 1;
    p.push(t); st.cnt[t]++; st.left--;
    if (L.pin[t]) st.pins = L.pin[t];
    if (L.dye[t]) st.col = L.dye[t];                                             // a dye pot colours the thread from here on
    st.cols.push(st.col);
  }
  function pop(st) {
    const L = st.L, t = st.path.pop();
    st.cnt[t]--; st.left++;
    if (L.type[t] === 2 && st.cnt[t] === 0) st.bax[t] = -1;
    if (L.pin[t]) st.pins = L.pin[t] - 1;
    st.cols.pop(); st.col = st.cols.length ? st.cols[st.cols.length - 1] : 0;
    return t;
  }
  function stateFrom(L, cells) { const st = newState(L); for (const c of cells) push(st, c); return st; }
  function moves(L, st) { const m = [], nd = forced(L, st) >= 0 ? 1 : 4; for (let d = 0; d < nd; d++) { const t = target(L, st, d); if (t >= 0) m.push(t); } return m; }

  // ---------------- solver ----------------
  // Sound pruning: false only when the line can certainly not be completed.
  // A pair of buttonholes counts as one more neighbour for each of its two patches; a zip counts as open, since it will be.
  const _stack = new Int32Array(160), _seen = new Uint8Array(160);
  function feasible(L, st) {
    if (st.left === 0) return true;
    const w = L.w, h = L.h, N = w * h, p = st.path, head = p[p.length - 1], type = L.type, cnt = st.cnt, mate = L.mate, tint = L.tint;
    let need = 0, ends = 0, bal = 0, par = true; const hc = (head % w + (head / w | 0)) & 1;
    for (let c = 0; c < N; c++) {
      const ty = type[c]; if (!ty) continue;
      const x = c % w, y = c / w | 0, sg = ((x + y) & 1) === hc ? -1 : 1;
      if (ty === 2) { if (cnt[c] < 2) { need++; bal += sg * (2 - cnt[c]); } continue; }
      if (cnt[c]) continue;
      need++; bal += sg;
      if (tint[c] && tint[c] !== st.col && cnt[L.pots[tint[c]]]) return false;   // its colour has been and gone
      let free = 0, adjH = false;
      for (let d = 0; d < 4; d++) {
        const nx = x + DX[d], ny = y + DY[d]; if (nx < 0 || ny < 0 || nx >= w || ny >= h || walled(L, c, d)) continue;
        const u = ny * w + nx;
        if (u === head) { adjH = true; if (type[u] === 2 && cnt[u] < 2) free++; }   // a crossover under the needle will be passed once more
        else if (type[u] === 1 ? !cnt[u] : type[u] === 2 && cnt[u] < 2) free++;
      }
      const m = mate[c];
      if (m >= 0) { if (m === head) adjH = true; else if (!cnt[m]) free++; const mx = m % w, my = m / w | 0; if (((mx + my + x + y) & 1) === 0) par = false; }
      if (free === 0) { if (!(adjH && st.left === 1)) return false; }
      else if (free === 1 && !adjH) { ends++; if (ends > 1 || (L.end >= 0 && c !== L.end)) return false; }
    }
    if (par && bal !== 0 && bal !== 1) return false;            // steps alternate between the two colours of a chessboard (a dive between two alike breaks the count)
    _seen.fill(0, 0, N); let sp = 0, reached = type[head] === 2 && cnt[head] < 2 ? 1 : 0; _stack[sp++] = head; _seen[head] = 1;
    while (sp) {
      const c = _stack[--sp], x = c % w, y = c / w | 0;
      for (let d = 0; d < 4; d++) {
        const nx = x + DX[d], ny = y + DY[d]; if (nx < 0 || ny < 0 || nx >= w || ny >= h || walled(L, c, d)) continue;
        const u = ny * w + nx; if (_seen[u]) continue;
        if (type[u] === 1 ? !cnt[u] : type[u] === 2 && cnt[u] < 2) { _seen[u] = 1; reached++; _stack[sp++] = u; }
      }
      const m = mate[c]; if (m >= 0 && !_seen[m] && !cnt[m]) { _seen[m] = 1; reached++; _stack[sp++] = m; }
    }
    return reached === need;
  }
  // Finishes the line from the given state. Returns the cells to add, null if it cannot be finished, or 'timeout'.
  // ms 0 means no clock; maxNodes bounds the search by a count instead, which is the same on every device.
  function solve(L, st0, ms, maxNodes) {
    if (!st0.path.length) return null;
    const st = stateFrom(L, st0.path), t0 = now(), base = st.path.length; let nodes = 0, timeout = false;
    function rec() {
      if (st.left === 0) return true;
      if (maxNodes ? ++nodes > maxNodes : ((++nodes & 63) === 0 && now() - t0 > ms)) { timeout = true; return false; }
      const opts = [], nd = forced(L, st) >= 0 ? 1 : 4;
      for (let d = 0; d < nd; d++) {
        const t = target(L, st, d); if (t < 0) continue;
        push(st, t);
        if (feasible(L, st)) { let k = 0; for (let e = 0; e < 4; e++) if (target(L, st, e) >= 0) k++; opts.push([k, t]); }
        pop(st);
      }
      opts.sort((a, b) => a[0] - b[0]);
      for (const o of opts) { push(st, o[1]); if (rec()) return true; pop(st); if (timeout) return false; }
      return false;
    }
    if (!feasible(L, st)) return null;
    const ok = rec(); solve.nodes = nodes;
    return ok ? st.path.slice(base) : (timeout ? 'timeout' : null);
  }
  // What to tell a player who asks for help.
  //   {kind:'go', steps}            the next few patches of a way to finish from the current line
  //   {kind:'back', keep, steps}    the line cannot be finished (or no way was found in time): keep the first `keep` patches
  function hint(L, st, ms) {
    ms = ms || 300; const P = st.path, show = 4;
    if (!P.length) return { kind: 'go', steps: L.sol.slice(0, show), fresh: true };
    const r = solve(L, st, ms);
    if (Array.isArray(r)) return { kind: 'go', steps: r.slice(0, show) };
    let lo = 0; while (lo < P.length && lo < L.sol.length && P[lo] === L.sol[lo]) lo++;   // this much of the line is on the stored solution
    let hi = P.length - 1, cont = lo > 0 ? L.sol.slice(lo, lo + show) : L.sol.slice(0, show);
    const t0 = now();
    while (lo < hi && now() - t0 < ms * 2) {
      const mid = (lo + hi + 1) >> 1, s = solve(L, stateFrom(L, P.slice(0, mid)), ms / 2);
      if (Array.isArray(s)) { lo = mid; cont = s.slice(0, show); } else hi = mid - 1;
    }
    if (lo > 1 && L.mate[P[lo - 1]] === P[lo]) { lo--; cont = [P[lo]].concat(cont).slice(0, show); }   // a line cannot rest halfway through a pair of buttonholes
    return { kind: 'back', keep: lo, steps: cont, sure: r === null };
  }

  // ---------------- shapes ----------------
  function largestPart(m, w, h) {
    const N = w * h, lab = new Int32Array(N).fill(-1); let best = -1, bestN = 0, k = 0;
    for (let s = 0; s < N; s++) {
      if (!m[s] || lab[s] >= 0) continue;
      const q = [s]; lab[s] = k; let n = 0;
      while (q.length) { const c = q.pop(); n++; const x = c % w, y = c / w | 0; for (let d = 0; d < 4; d++) { const nx = x + DX[d], ny = y + DY[d]; if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue; const u = ny * w + nx; if (m[u] && lab[u] < 0) { lab[u] = k; q.push(u); } } }
      if (n > bestN) { bestN = n; best = k; } k++;
    }
    for (let c = 0; c < N; c++) if (lab[c] !== best) m[c] = 0;
    return bestN;
  }
  function makeMask(rng, w, h, ops) {
    const m = new Uint8Array(w * h).fill(1);
    const rm = (x, y) => { if (x >= 0 && y >= 0 && x < w && y < h) m[y * w + x] = 0; };
    for (const op of ops) {
      if (op === 'ring3') rm(1, 1);
      else if (op === 'corner') { rm(rng() < .5 ? 0 : w - 1, rng() < .5 ? 0 : h - 1); }
      else if (op === 'notch') {
        const cs = rng.shuffle([0, 1, 2, 3]), k = 1 + rng.int(w >= 5 ? 3 : 2);
        for (let i = 0; i < k; i++) {
          const cw = 1 + rng.int(Math.max(1, (w >> 1) - 1)), ch = 1 + rng.int(Math.max(1, (h >> 1) - 1)), c = cs[i];
          for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) rm(c & 1 ? w - 1 - x : x, c & 2 ? h - 1 - y : y);
        }
      } else if (op === 'holes') {
        const k = 1 + rng.int(1 + (w * h / 18 | 0)), sym = rng() < .6;
        for (let i = 0; i < k; i++) {
          const x = 1 + rng.int(w - 2), y = 1 + rng.int(h - 2), sh = rng.int(3), x2 = sh === 1 ? x + 1 : x, y2 = sh === 2 ? y + 1 : y;
          if (x2 > w - 2 || y2 > h - 2) { rm(x, y); if (sym) rm(w - 1 - x, y); continue; }
          rm(x, y); rm(x2, y2); if (sym) { rm(w - 1 - x, y); rm(w - 1 - x2, y2); }
        }
      } else if (op === 'stairs') {
        const k = 1 + rng.int(Math.min(2, (w - 1) >> 1));
        for (let c = 0; c < 4; c++) { if (rng() < .25) continue; const kk = Math.max(1, k - rng.int(2)); for (let y = 0; y < kk; y++) for (let x = 0; x + y < kk; x++) rm(c & 1 ? w - 1 - x : x, c & 2 ? h - 1 - y : y); }
      } else if (op === 'rooms') {
        const r = 2 + rng.int(Math.max(1, h - 4)), cw = 1 + rng.int(2), cx = rng.int(w - cw + 1);
        for (let x = 0; x < w; x++) if (x < cx || x >= cx + cw) rm(x, r);
        if (rng() < .6) { const top = rng() < .5, side = rng() < .5, k = 1 + rng.int(Math.max(1, (w >> 1) - 1)); for (let y = top ? 0 : r + 1; y < (top ? r : h); y++) for (let x = 0; x < k; x++) { const xx = side ? w - 1 - x : x; if (xx < cx || xx >= cx + cw) rm(xx, y); } }
      } else if (op === 'frame') {
        const x0 = 2, x1 = w - 3, y0 = 2, y1 = h - 3, bar = rng() < .5 ? y0 + rng.int(Math.max(1, y1 - y0 + 1)) : -1;
        for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (y !== bar || y1 - y0 < 2) rm(x, y);
        if (rng() < .5) rm(rng() < .5 ? 0 : w - 1, rng() < .5 ? 0 : h - 1);
      } else if (op === 'sym') {
        const k = Math.max(1, Math.floor(w * h * (.05 + .07 * rng())));
        for (let i = 0; i < k; i++) { const x = rng.int((w + 1) >> 1), y = rng.int(h); rm(x, y); rm(w - 1 - x, y); }
      } else if (op === 'bites') {
        const k = 1 + rng.int(2 + ((w + h) >> 2));
        for (let i = 0; i < k; i++) { const side = rng.int(4), len = 1 + rng.int(2); if (side < 2) { const x = rng.int(w); for (let j = 0; j < len; j++) rm(x + j, side ? h - 1 : 0); } else { const y = rng.int(h); for (let j = 0; j < len; j++) rm(side === 2 ? 0 : w - 1, y + j); } }
      } else if (op === 'slits') {
        let left = rng() < .5; const gap = 1 + rng.int(2);
        for (let y = 2 + rng.int(2); y < h - 1; y += 3) { for (let x = 0; x < w - gap; x++) rm(left ? x : w - 1 - x, y); left = !left; }
      }
    }
    const n = largestPart(m, w, h);
    return { m, n };
  }

  // ---------------- the walk ----------------
  // Grows one self-avoiding walk over the whole shape. When the head is boxed in, the walk is re-joined at a
  // neighbour ("backbite"), which gives a new head without losing any patch. A crossover patch is left out of the
  // graph and replaced by two long edges (left-right and up-down), so a walk that uses both passes over it twice.
  // A pair of buttonholes is one more edge between two patches far apart; it counts only if the walk uses it.
  function buildWalk(rng, w, h, m, nBr, nHole) {
    const N = w * h, type = new Uint8Array(N); for (let c = 0; c < N; c++) type[c] = m[c] ? 1 : 0;
    const br = [];
    if (nBr) {
      const cand = [];
      for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) { const c = y * w + x; if (m[c] && m[c - 1] && m[c + 1] && m[c - w] && m[c + w]) cand.push(c); }
      rng.shuffle(cand);
      for (const c of cand) { if (br.length >= nBr) break; if (br.every(b => Math.abs(b % w - c % w) + Math.abs((b / w | 0) - (c / w | 0)) >= 3)) br.push(c); }
      if (!br.length) return null;
      for (const b of br) type[b] = 2;
    }
    const adj = new Array(N), nodes = [], via = new Map();
    for (let c = 0; c < N; c++) {
      if (type[c] !== 1) continue; nodes.push(c); const a = adj[c] = [], x = c % w, y = c / w | 0;
      for (let d = 0; d < 4; d++) { const nx = x + DX[d], ny = y + DY[d]; if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue; const u = ny * w + nx; if (type[u] === 1) a.push(u); }
    }
    const longs = [], tele = [];
    for (const b of br) for (const [p, q] of [[b - 1, b + 1], [b - w, b + w]]) { adj[p].push(q); adj[q].push(p); via.set(Math.min(p, q) * N + Math.max(p, q), b); longs.push([p, q]); }
    if (nHole) {
      const dist = (a, b) => Math.abs(a % w - b % w) + Math.abs((a / w | 0) - (b / w | 0)), taken = new Set();
      for (let k = 0, tries = 0; k < nHole && tries < 60; tries++) {
        const p = rng.pick(nodes), q = rng.pick(nodes);
        if (taken.has(p) || taken.has(q) || dist(p, q) < 3) continue;
        adj[p].push(q); adj[q].push(p); tele.push([p, q]); taken.add(p); taken.add(q); k++;
      }
      if (!tele.length) return null;
    }
    const T = nodes.length, pos = new Int32Array(N).fill(-1); let path = [rng.pick(nodes)]; pos[path[0]] = 0;
    const flip = () => { path.reverse(); for (let i = 0; i < path.length; i++) pos[path[i]] = i; };
    const bite = () => {
      const n = path.length, head = path[n - 1], prev = n > 1 ? path[n - 2] : -1, c = [];
      for (const u of adj[head]) if (pos[u] >= 0 && u !== prev) c.push(u);
      if (!c.length) return false;
      let i = pos[rng.pick(c)] + 1, j = n - 1;
      while (i < j) { const a = path[i], b = path[j]; path[i] = b; pos[b] = i; path[j] = a; pos[a] = j; i++; j--; }
      return true;
    };
    for (let it = 0, max = T * 250; it < max && path.length < T; it++) {
      if (rng() < .06) flip();
      const head = path[path.length - 1], free = [];
      for (const u of adj[head]) if (pos[u] < 0) free.push(u);
      if (free.length) {
        let u;
        if (free.length === 1 || rng() < .3) u = rng.pick(free);
        else { let bd = 99, bs = []; for (const f of free) { let k = 0; for (const g of adj[f]) if (pos[g] < 0) k++; if (k < bd) { bd = k; bs = [f]; } else if (k === bd) bs.push(f); } u = rng.pick(bs); }
        pos[u] = path.length; path.push(u);
      } else if (!bite()) flip();
    }
    if (path.length < 4 || path.length < Math.min(T - (T > 14 ? 2 : 1), Math.ceil(T * .88))) return null;   // a patch or two the walk could not reach become gaps
    const usedOne = ([p, q]) => pos[p] >= 0 && pos[q] >= 0 && Math.abs(pos[p] - pos[q]) === 1, last = () => path.length - 1;
    const inside = ([p, q]) => usedOne([p, q]) && Math.min(pos[p], pos[q]) > 0 && Math.max(pos[p], pos[q]) < last();   // a dive is never the first or the last stitch
    const used = () => longs.every(usedOne) && tele.every(inside);
    for (let i = rng.int(T * 3); i > 0; i--) { if (rng() < .5) flip(); bite(); }
    for (let i = 0; i < T * 150 && !used(); i++) { if (rng() < .5) flip(); bite(); }
    for (let c = 0; c < N; c++) if (type[c] === 1 && pos[c] < 0) type[c] = 0;
    let made = 0;                                                  // a crossover the walk passes once is an ordinary patch; one it never passes is a gap
    br.forEach((b, i) => { const k = (usedOne(longs[2 * i]) ? 1 : 0) + (usedOne(longs[2 * i + 1]) ? 1 : 0); if (k === 2) made++; else type[b] = k; });
    if (br.length && !made) return null;
    const pairs = tele.filter(inside), isPair = new Set(pairs.map(([p, q]) => Math.min(p, q) * N + Math.max(p, q)));
    if (tele.some(t => usedOne(t) && !inside(t))) return null;
    const sol = [];
    for (let i = 0; i < path.length; i++) {
      sol.push(path[i]);
      if (i + 1 < path.length) { const a = path[i], b = path[i + 1], key = Math.min(a, b) * N + Math.max(a, b); if (!isPair.has(key) && Math.abs(a % w - b % w) + Math.abs((a / w | 0) - (b / w | 0)) !== 1) sol.push(via.get(key)); }
    }
    return { type, sol, nBr: made, pairs };
  }

  // ---------------- level plan ----------------
  // The start is always given (the knot). Everything else is taught one thing at a time, a new one every four to six quilts.
  const INTRO = { 4: 'block', 7: 'button', 11: 'chev', 16: 'hole', 21: 'pins', 26: 'seam', 31: 'dye', 37: 'cross', 43: 'zip', 49: 'cord' };
  const AT = {}; for (const k in INTRO) AT[INTRO[k]] = +k;
  const FEAT = ['chev', 'hole', 'pins', 'seam', 'dye', 'cross', 'zip', 'cord'];
  const TW0 = () => ({ block: 0, button: 0, chev: 0, hole: 0, pins: 0, seam: 0, dye: 0, cross: 0, zip: 0, cord: 0 });
  const SIZES = [[3, 3, 3], [6, 4, 4], [11, 4, 5], [19, 5, 5], [30, 5, 6], [45, 6, 6], [65, 6, 7], [95, 6, 8], [135, 7, 8], [185, 7, 9], [245, 8, 9], [1e9, 8, 10]];
  const ALT = { '5,6': [4, 7], '6,6': [5, 7], '6,7': [5, 8], '6,8': [7, 7], '7,8': [6, 9], '7,9': [8, 8], '8,9': [7, 10] };   // another outline of about the same size
  function sizeIndex(n) { let i = 0; while (SIZES[i][0] < n) i++; return i; }
  function pickOps(rng, w, h) {
    const big = w >= 5 && h >= 5, a = ['notch', 'bites', 'stairs', 'sym', 'holes'];
    if (h >= 6) a.push('rooms', 'rooms'); if (big) a.push('frame', 'holes', 'sym'); if (h >= 7 && w >= 5) a.push('slits');
    if (w * h <= 16) return [rng.pick(['corner', 'notch', 'bites', 'sym'])];
    const ops = [rng.pick(a)];
    if (rng() < (w * h >= 36 ? .7 : .45)) { const b = rng.pick(['bites', 'holes', 'notch', 'corner', 'stairs']); if (b !== ops[0]) ops.push(b); }
    return ops;
  }
  // How many of each thing a quilt of area A gets when that thing is in play.
  function amount(k, A, rng, n) {
    return k === 'chev' ? 2 + rng.int(A >= 40 ? 4 : 2) : k === 'pins' ? 2 + rng.int(A >= 36 ? 3 : 2) : k === 'cross' ? 1 + (A >= 40 && rng() < .5 ? 1 : 0) : k === 'seam' ? 2 + rng.int(A >= 40 ? 5 : 3)
      : k === 'cord' ? 2 + rng.int(A >= 40 ? 4 : 2) : k === 'hole' ? 1 + (A >= 36 && n > 55 && rng() < .45 ? 1 : 0) : k === 'dye' ? 1 + (A >= 30 && n > 45 && rng() < .5 ? 1 : 0) : k === 'block' ? 1 + rng.int(A >= 30 ? 3 : 2) : 1;
  }
  function levelSpec(n) {
    n = Math.max(1, Math.floor(n));
    const seed = hash32(Math.imul(n, 0x9E3779B1) ^ 0x51ed270b), rng = RNG(seed), tw = TW0(), pos = (n - 1) % 10 + 1;
    let w, h, ops = null, intro = INTRO[n] || '', easy = n <= 3 || !!intro;
    if (n === 1) { w = 3; h = 3; ops = ['ring3']; }
    else if (n === 2) { w = 3; h = 3; ops = ['corner']; }
    else if (n === 3) { w = 3; h = 4; ops = ['corner']; }
    else if (intro) {
      const tall = n > 11; w = 4; h = tall ? 5 : 4; ops = intro === 'cross' || intro === 'block' ? [] : ['corner'];
      tw[intro] = intro === 'chev' || intro === 'cord' || intro === 'block' ? 2 : intro === 'pins' || intro === 'seam' ? 3 : 1;
    } else {
      let si = sizeIndex(n);
      if (si > 3 && pos <= 2) si -= 3 - pos; else if (si > 2 && (pos === 5 || pos === 8) && rng() < .6) si--;   // each ten starts small, eases off twice, and builds to a showpiece
      if (pos === 10 && n >= 20 && si < SIZES.length - 1) si++;
      w = SIZES[si][1]; h = SIZES[si][2];
      const alt = ALT[w + ',' + h]; if (alt && rng() < .4) { w = alt[0]; h = alt[1]; }
      ops = pickOps(rng, w, h);
      const A = w * h, dec = (n - 1) / 10 | 0, deck = RNG(hash32(dec * 0x45d9f3b + 77)).shuffle(FEAT.slice()).filter(k => n > AT[k]);   // the order of the ten's deck; quilts deal from it in turn
      let newest = '', age = 99; for (const k in AT) if (n > AT[k] && n - AT[k] < age) { age = n - AT[k]; newest = k; }
      let k = !deck.length ? 0 : n < 22 ? 1 : (n < 50 ? [1, 1, 2, 1, 2, 1, 2, 2, 1, 2] : n < 120 ? [1, 2, 2, 1, 2, 3, 2, 2, 1, 3] : [2, 2, 3, 2, 3, 2, 3, 2, 2, 3])[pos - 1];
      k = Math.min(k, deck.length);
      const feats = [];
      if (age <= 2 && FEAT.includes(newest)) feats.push(newest);                           // a new rule is practised in the two quilts after its lesson
      for (let i = 0, j = pos * 3 + dec; feats.length < k && i < deck.length * 2; i++, j += i === 1 ? 3 : 1) { const f = deck[j % deck.length]; if (!feats.includes(f)) feats.push(f); }
      for (const f of feats) tw[f] = amount(f, A, rng, n);
      if (n > AT.button && (n === AT.button + 1 || pos === 10 || rng() < .38)) tw.button = 1;
      if (n > AT.block && n !== AT.block + 2 && (n === AT.block + 1 || rng() < (feats.length ? .36 : .75))) tw.block = amount('block', A, rng, n);
    }
    return { n, seed, w, h, ops, tw, intro, easy, grade: n, pos };
  }
  function ymdOf(d) { return d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate(); }
  function dailySpec(ymd) {
    const seed = hash32(Math.imul(ymd, 0x2545F491) ^ 0x1b873593), rng = RNG(seed), tw = TW0();
    const [w, h] = rng.pick([[6, 6], [6, 7], [5, 7], [6, 7], [6, 8], [7, 7]]), ops = pickOps(rng, w, h), deck = rng.shuffle(FEAT.slice()), k = 2 + (rng() < .3 ? 1 : 0);
    for (let i = 0; i < k; i++) tw[deck[i]] = amount(deck[i], w * h, rng, 120);
    if (rng() < .4) tw.button = 1; if (rng() < .4) tw.block = amount('block', w * h, rng, 120);
    return { n: 0, ymd, seed, w, h, ops, tw, intro: '', easy: false, grade: 120, pos: 7 };
  }

  // ---------------- building a level from its plan ----------------
  // Takes up to k cells out of the middle of the shape, never cutting it in two. They become the solid things on the quilt.
  function knockOut(rng, w, h, m, k) {
    const cand = []; let n = 0; for (let c = 0; c < w * h; c++) if (m[c]) { n++; const x = c % w, y = c / w | 0; if (x > 0 && y > 0 && x < w - 1 && y < h - 1 && m[c - 1] && m[c + 1] && m[c - w] && m[c + w]) cand.push(c); }
    rng.shuffle(cand);
    for (const c of cand) { if (!k) break; const t = m.slice(); t[c] = 0; if (largestPart(t, w, h) === n - 1) { m[c] = 0; n--; k--; } }
  }
  function makeLevel(spec, w, h, built, rng) {
    const N = w * h, sol = built.sol, type = built.type, tw = spec.tw, U = () => new Uint8Array(N), len = sol.length;
    const way = new Int8Array(N).fill(-1), pin = U(), wr = U(), wd = U(), rib = U(), block = U(), mate = new Int16Array(N).fill(-1), dye = U(), tint = U(), zr = U(), zd = U();
    const L = { n: spec.n, ymd: spec.ymd || 0, w, h, type, way, pin, wr, wd, rib, block, mate, dye, tint, zr, zd, pull: -1, zip: null, pots: [-1, -1, -1], start: sol[0], end: tw.button ? sol[len - 1] : -1, sol, total: len, tw: [], intro: spec.intro, seed: spec.seed, cells: 0 };
    for (let c = 0; c < N; c++) if (type[c]) L.cells++;
    for (const [p, q] of built.pairs || []) { mate[p] = q; mate[q] = p; }
    const plain = []; for (let i = 1; i < len - 1; i++) if (type[sol[i]] === 1 && mate[sol[i]] < 0) plain.push(i);
    rng.shuffle(plain);
    let nChev = Math.min(tw.chev, plain.length >> 2), nPin = Math.min(tw.pins, plain.length >> 2);
    const chev = plain.splice(0, nChev); for (const i of chev) way[sol[i]] = stepDir(L, sol[i - 1], sol[i]);
    if (nPin >= 2) { const ps = plain.splice(0, nPin).sort((a, b) => a - b); ps.forEach((i, k) => { pin[sol[i]] = k + 1; }); } else nPin = 0;
    let nCord = 0;                                              // corduroy goes where the stored line runs straight through a plain patch
    if (tw.cord) for (let k = 0; k < plain.length && nCord < tw.cord; k++) { const i = plain[k]; if (sol[i] - sol[i - 1] === sol[i + 1] - sol[i] && stepDir(L, sol[i - 1], sol[i]) >= 0) { rib[sol[i]] = (stepDir(L, sol[i - 1], sol[i]) & 1) + 1; nCord++; plain.splice(k--, 1); } }
    let nDye = 0;                                               // dye pots sit on the stored line; patches further along it, before the next pot, are tinted to match
    if (tw.dye) {
      const bands = tw.dye > 1 ? [[.08, .4], [.5, .78]] : [[.1, .55]], pi = [], cols = rng() < .5 ? [1, 2] : [2, 1];
      for (const [a, b] of bands) { const k = plain.findIndex(i => i >= len * a && i <= len * b); if (k >= 0) pi.push(plain.splice(k, 1)[0]); }
      pi.sort((a, b) => a - b);
      pi.forEach((p, q) => {
        const hi = q + 1 < pi.length ? pi[q + 1] : len, cand = plain.filter(i => i > p && i < hi), far = cand.filter(i => i > p + 2), use = (far.length >= 2 ? far : cand).slice(0, 2 + rng.int(len >= 30 ? 3 : 2));
        if (!use.length) return;
        dye[sol[p]] = cols[q]; L.pots[cols[q]] = sol[p]; nDye++;
        for (const i of use) { tint[sol[i]] = cols[q]; plain.splice(plain.indexOf(i), 1); }
      });
    }
    const key = (a, b) => Math.min(a, b) * N + Math.max(a, b), at = new Map();   // which stitch of the stored line crosses each edge
    for (let i = 1; i < len; i++) if (stepDir(L, sol[i - 1], sol[i]) >= 0) at.set(key(sol[i - 1], sol[i]), i);
    if (tw.zip) {                                               // a zip lies along a few edges in a row; the stored line crosses it only after sewing the pull patch
      const cand = [], kMax = Math.min(w, h) >= 5 ? 3 : 2;
      for (let v = 0; v < 2; v++) for (let c = 0; c < N; c++) for (let k = 2; k <= kMax; k++) {
        const x = c % w, y = c / w | 0, st = v ? w : 1, o = v ? 1 : w; if (v ? (x >= w - 1 || y + k > h) : (y >= h - 1 || x + k > w)) continue;   // v 0: the zip runs across, between two rows; v 1: up and down, between two columns
        let ok = true, lo = 1e9, n = 0; for (let j = 0; j < k && ok; j++) { const a = c + j * st, b = a + o; if (type[a] !== 1 || type[b] !== 1) ok = false; else { const q = at.get(key(a, b)); if (q !== undefined) { n++; if (q < lo) lo = q; } } }
        if (ok && n && lo >= 4) cand.push([c, v, k, lo]);
      }
      rng.shuffle(cand); cand.sort((a, b) => Math.min(b[3], len * .45 | 0) - Math.min(a[3], len * .45 | 0) || b[2] - a[2]);
      for (const [c, v, k, lo] of cand) {
        const ps = plain.filter(i => i <= lo - 2 && i >= Math.min(2, lo - 2)); if (!ps.length) continue;
        const i = ps.slice(0, 3).sort((a, b) => b - a)[0]; plain.splice(plain.indexOf(i), 1);
        L.pull = sol[i]; L.zip = { c, v, k }; for (let j = 0; j < k; j++) (v ? zr : zd)[c + j * (v ? w : 1)] = 1;
        break;
      }
    }
    let nSeam = 0;
    if (tw.seam) {                                              // piped seams go on edges the stored line does not cross, and never beside a crossover
      const edges = [];
      for (let c = 0; c < N; c++) { if (type[c] !== 1) continue; if (c % w < w - 1 && type[c + 1] === 1 && !zr[c] && !at.has(key(c, c + 1))) edges.push([c, 0]); if (c + w < N && type[c + w] === 1 && !zd[c] && !at.has(key(c, c + w))) edges.push([c, 1]); }
      rng.shuffle(edges);
      for (const [c, v] of edges.slice(0, tw.seam)) { (v ? wd : wr)[c] = 1; nSeam++; }
    }
    const nHole = (built.pairs || []).length;
    if (L.end >= 0) L.tw.push('button'); if (nChev) L.tw.push('chev'); if (nHole) L.tw.push('hole'); if (nPin) L.tw.push('pins'); if (nSeam) L.tw.push('seam'); if (nDye) L.tw.push('dye'); if (built.nBr) L.tw.push('cross'); if (L.pull >= 0) L.tw.push('zip'); if (nCord) L.tw.push('cord');
    L.nPins = nPin;
    return L;
  }
  // Replays the stored solution under the rules; true if every step is allowed and it finishes the quilt.
  function replayOk(L) {
    if (!canStart(L, L.sol[0])) return false;
    const st = newState(L); push(st, L.sol[0]);
    for (let i = 1; i < L.sol.length; i++) { let ok = false; for (let d = 0; d < 4; d++) if (target(L, st, d) === L.sol[i]) ok = true; if (!ok) return false; push(st, L.sol[i]); }
    return st.left === 0;
  }
  // How much there is to think about: steps of the solution where another step was allowed and not plainly a dead end.
  // A trap is such a step that looks fine at first but can be shown, by a short search, to have no way to finish.
  function measure(L) {
    const st = newState(L), s = L.sol; push(st, s[0]); let dec = 0, traps = 0, turns = 0, run = 1, maxRun = 1, budget = 9000;
    for (let i = 1; i < s.length; i++) {
      let alt = false;
      for (let d = 0; d < 4; d++) {
        const t = target(L, st, d); if (t < 0 || t === s[i]) continue; push(st, t);
        if (feasible(L, st)) { alt = true; if (budget > 0) { if (solve(L, st, 0, 220) === null) traps++; budget -= solve.nodes; } }
        pop(st);
      }
      if (alt) dec++;
      if (i >= 2 && s[i] - s[i - 1] !== s[i - 1] - s[i - 2]) { turns++; run = 1; } else { run++; if (run > maxRun) maxRun = run; }
      push(st, s[i]);
    }
    return { dec, traps, turns, turnRatio: turns / Math.max(1, s.length - 2), maxRun };
  }
  // Cuts the grid down to the rows and columns that hold patches, then stands a solid thing in each small closed-in gap.
  function crop(L, noBlocks) {
    const w = L.w, h = L.h; let x0 = w, x1 = -1, y0 = h, y1 = -1;
    for (let c = 0; c < w * h; c++) if (L.type[c]) { const x = c % w, y = c / w | 0; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    const nw = x1 - x0 + 1, nh = y1 - y0 + 1;
    if (nw !== w || nh !== h) {
      const M = nw * nh, map = c => ((c / w | 0) - y0) * nw + c % w - x0;
      for (const k of ['type', 'way', 'pin', 'wr', 'wd', 'rib', 'block', 'mate', 'dye', 'tint', 'zr', 'zd']) {
        const o = L[k], a = new o.constructor(M); if (k === 'way' || k === 'mate') a.fill(-1);
        for (let c = 0; c < w * h; c++) if (L.type[c]) a[map(c)] = k === 'mate' && o[c] >= 0 ? map(o[c]) : o[c];
        L['_' + k] = a;
      }
      for (const k of ['type', 'way', 'pin', 'wr', 'wd', 'rib', 'block', 'mate', 'dye', 'tint', 'zr', 'zd']) { L[k] = L['_' + k]; delete L['_' + k]; }
      L.sol = L.sol.map(map); L.start = map(L.start); if (L.end >= 0) L.end = map(L.end); if (L.pull >= 0) L.pull = map(L.pull); if (L.zip) L.zip.c = map(L.zip.c); L.pots = L.pots.map(c => c >= 0 ? map(c) : -1);
      L.w = nw; L.h = nh;
    }
    if (!noBlocks) {
      const W = L.w, H = L.h, P = W + 2, out = new Uint8Array(P * (H + 2)), q = [0], gap = (x, y) => x < 0 || y < 0 || x >= W || y >= H || !L.type[y * W + x]; out[0] = 1;
      while (q.length) { const c = q.pop(), x = c % P - 1, y = (c / P | 0) - 1; for (let d = 0; d < 4; d++) { const nx = x + DX[d], ny = y + DY[d]; if (nx < -1 || ny < -1 || nx > W || ny > H || !gap(nx, ny)) continue; const u = (ny + 1) * P + nx + 1; if (!out[u]) { out[u] = 1; q.push(u); } } }
      const seen = new Uint8Array(W * H); let any = false, bi = L.intro === 'block' ? 0 : hash32(L.seed ^ 0x5bd1e995) % 4;   // no two alike side by side: the kinds are dealt in turn
      for (let s = 0; s < W * H; s++) {
        if (L.type[s] || seen[s] || out[((s / W | 0) + 1) * P + s % W + 1]) continue;
        const grp = [s], st = [s]; seen[s] = 1;
        while (st.length) { const c = st.pop(), x = c % W, y = c / W | 0; for (let d = 0; d < 4; d++) { const nx = x + DX[d], ny = y + DY[d]; if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue; const u = ny * W + nx; if (!L.type[u] && !seen[u]) { seen[u] = 1; grp.push(u); st.push(u); } } }
        if (grp.length <= 3) { for (const c of grp) L.block[c] = 1 + bi++ % 4; any = true; }
      }
      if (any) L.tw.unshift('block');
    }
    return L;
  }
  function fallback(spec) {                                    // always works: a simple back-and-forth strip with one corner off
    const w = spec.w, h = spec.h, type = new Uint8Array(w * h).fill(1), sol = [];
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) sol.push(y * w + (y & 1 ? w - 1 - x : x));
    type[sol.pop()] = 0;
    const L = makeLevel({ n: spec.n, ymd: spec.ymd, seed: spec.seed, intro: '', tw: TW0() }, w, h, { type, sol, nBr: 0, pairs: [] }, RNG(spec.seed));
    L.fallback = true; L.m = measure(L); return crop(L, true);
  }
  // Wrong turns that are not obvious: more of them as the numbers climb, and within each ten from a gentle first quilt to a showpiece.
  const needTrapsFor = (g, total, pos) => Math.max(1, Math.min(Math.round(Math.min(1 + Math.floor(g / 10), 16) * (pos === 10 ? 1.25 : .5 + .055 * (pos || 9))), total >> 2));
  // One numbered try at a level: a shape, a walk over it, the twists. Null if the walk failed.
  // Most tries insist on everything the plan asked for; every fourth from the tenth on lets a thing go that would not fit.
  function attempt(spec, a) {
    const w = spec.w, h = spec.h, tw = spec.tw, rng = RNG(hash32(spec.seed + Math.imul(a + 1, 0x632BE5AB)));
    const ops = a < 5 ? spec.ops : pickOps(rng, w, h);         // a shape that keeps failing is swapped for another
    const mk = makeMask(rng, w, h, ops);
    if (mk.n < Math.max(6, Math.ceil(w * h * .6))) return null;
    if (tw.block) knockOut(rng, w, h, mk.m, tw.block);
    const built = buildWalk(rng, w, h, mk.m, tw.cross, tw.hole);
    if (!built || (tw.cross && !built.nBr) || (tw.hole && !built.pairs.length)) return null;
    const L = makeLevel(spec, w, h, built, rng);
    if (!replayOk(L)) return null;
    crop(L, spec.n > 0 && spec.n < AT.block);                  // nothing stands on the first three quilts
    let short = 0; for (const k in tw) if (tw[k] && !L.tw.includes(k)) { short++; if (k === spec.intro) return null; }
    if (short && !(a >= 9 && a % 4 === 3)) return null;
    L.short = short; return L;
  }
  // Looks at tries 0..pool-1 and says which to keep: the one whose count of traps is nearest above the target, or failing that the most.
  // Only counts decide, never the clock, so every device chooses the same.
  function choose(spec, pool) {
    let best = null, bestKey = -1e9;
    for (let a = 0; a < pool; a++) {
      const L = attempt(spec, a); if (!L) continue;
      const m = measure(L), g = spec.grade || 0, plainBox = L.cells === L.w * L.h && !spec.easy && g > 12;
      const okTurns = spec.easy || (m.turnRatio >= .3 && m.maxRun <= Math.max(4, Math.max(spec.w, spec.h) - 1)), okDec = spec.easy || m.dec >= Math.max(2, Math.round(L.total / 7));
      const need = spec.easy || g < 5 ? 0 : needTrapsFor(g, L.total, spec.pos), met = m.traps >= need;
      const key = (okTurns && okDec && !plainBox ? 1000 : 0) + (met ? 500 - Math.min(m.traps - need, 400) : m.traps * 5 - need * 5) + m.turnRatio * 2 + Math.min(m.dec, 40) * .02 - L.short * 700 + (spec.easy ? L.cells * 4 : 0);   // a lesson keeps as many of its patches as it can
      if (key > bestKey) { bestKey = key; best = { a, L, m, need, met }; }
      if (pool <= 14 && met && okTurns && okDec && !plainBox && !L.short && m.traps <= need + 2) break;
    }
    return best;
  }
  const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
  // Which try to keep for quilts 1 to TABLE.length, found ahead of time from 64 tries each by dev/table.js. One letter per quilt.
  const TABLE = 'poRH4SEscNCnCIKuSdu7LI6ESww0qNYEXAcsAjU8MNHnGxLalUl5N8LxySAZP/eMCH6LLXR7BuHM0BDLq8dInMdukGpNq+HVzt8YfoZFwEBJIdZh9qaXx/LCNuIZvmDDzI5J7nVVwNdCwqpxlrLbA6Y3k5tRGrMYMoBR+zfal3SYHLdCbVXq1AI64TIhBppdSMTyinROqRC0dnEhEg9QaFsLHcXa4D4jBNEXgcJPBKxhafMgwSqYtLMMKoB8/ZrC4NKLOZJD0Votj7CFuZ0JPfq5+n2Kz5Vtrpk/6v6WMsfXKki+XgKwDowmTGgn4NcJBFacZM2sPLcCQa2NiDrI1xOqTr1Bfi6DPa0baqDDZHsp2Ogk1j1xkrRzDSxbtzuQ/ze0xXwNz0YKVdgthAFNakSwA2WDgRndwd/vKHiDI2pFO7MHLQB5WWYjNMDt5zusuG3yAT9yNXMPqRfLc/bPGNMTQgnGXXCelP3v/gDeJSQtMdq4Hh728QeKuwD0c+1NE9SmoSN8ZQJ1oK6jcSv9rpnQ1zXAVJ32oz3Av+tOh+NShG7Cc4DCabx0Jn0KQFXDhfpZ0nCFRbRDZ8LbSQIHmpLSK2mMrckzwDylpyp1ec9wBpHUcJXBGIxit6UeYwBw3AtBT+4NmBaZ06i+Gef/mWtTvUKLDGVHV1eQY+nathg+cykdkv3K6MwDDhJ0xF1qroGCLUX1M8hv/BMhSwXOX8iQoM5DQcS/y6628g9Az49OIk7f1JnS2FcL2n7F8oFtUWHJnRElEWjU8T1eNRe9axLPELmBgpNyTP3v8c8cUWwDdkB8PEj+NJ816hJJjKa+CErqVmP4fANgTJtnQMOG2BfoXibu/ZsThLqNJBiyso5Cm77cJa4jTj0TGo10vKC07ELu/kkZEnSyK2RIq4ajprUiiMpa+Nhs+Sg0RdTcdoyDCi7ubYlpxRnLty9Cg6BLA+6i3RMxqoQU6NKPngrIM9ZhP630kNru2vmaKfyQ';
  function genLevel(spec) {
    if (spec.n >= 1 && spec.n <= TABLE.length && !spec.live) { const L = attempt(spec, B64.indexOf(TABLE[spec.n - 1])); if (L) { L.tries = 1; return L; } }
    const c = choose(spec, 14); if (!c) return fallback(spec);
    c.L.m = c.m; c.L.tries = c.a + 1; return c.L;
  }
  const cache = new Map();
  function level(n) { if (!cache.has(n)) { if (cache.size > 40) cache.clear(); cache.set(n, genLevel(levelSpec(n))); } return cache.get(n); }
  function daily(ymd) { const k = 'd' + ymd; if (!cache.has(k)) cache.set(k, genLevel(dailySpec(ymd))); return cache.get(k); }

  root.NW = { DX, DY, RNG, hash32, newState, stateFrom, stepDir, canStart, target, forced, shut, push, pop, moves, feasible, solve, hint, levelSpec, dailySpec, genLevel, level, daily, ymdOf, measure, replayOk, INTRO, fallback, walled, needTrapsFor, attempt, choose, B64, tableSize: TABLE.length };
}
NWLIB(typeof window !== 'undefined' ? window : self);
