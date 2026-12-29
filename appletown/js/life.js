'use strict';
/* =====================================================================================================================
   life.js: everything on the angled map that moves and is not a building.
     townsfolk   small characters drawn in code, who walk on pavements and grass, chat, sit, wave, sweep and carry crates
     vehicles    a delivery van, small cars, a tractor with a trailer and a cyclist, on the roads
     river       a rowing boat, a sailing boat, duck families and leaping fish
     air         birds with ground shadows, butterflies, bees and drifting petals
   Nothing here is saved; it is rebuilt from the town whenever the town changes.

   Contract: LIFE.push({ update(dt), sprites(v, out) }). sprites pushes {d, draw(g)} for the engine's depth sort, where
   d = tx + ty of the thing's feet and draw works in map pixels (X = (tx - ty) * 32, Y = (tx + ty) * 16).
   Every moving thing owns one such object for its whole life, so a frame allocates nothing.

   Where things may go (LIFE.debug() checks all of it against the live map):
     people    road tiles: the pavement strips (the outer 0.16 of a road tile on every side that has no road beyond it,
               and its four corners). They cross the carriageway straight over, by a zebra crossing where one is near
               (art_land.js paints one at the end of a straight road tile that meets a junction), and traffic waits.
               Open grass on owned land, but not the fenced gardens that LAND.garden(tx, ty) reports.
               Never a building, field, pen or water tile; over water only on a bridge (a road tile on water).
               The one exception is a person sitting on a bench, who is drawn on the bench's own tile.
     vehicles  the carriageway of road tiles, on the right-hand side of their direction of travel.
     boats, ducks, fish   river tiles that are not bridges.

   Test page: dev/life.html (a stand-in town; ?art=1 for the real art; ?sim=180 runs the checks; ?sheet=1 shows every model).
   Every design here is our own.
   ===================================================================================================================== */
(function () {
if (typeof LIFE === 'undefined' || typeof MAP === 'undefined' || typeof K === 'undefined') return;   // tolerate a missing engine or toolkit

const N = MAP * MAP, M = MAP * 3, NN = M * M, PI = Math.PI, TAU = PI * 2, HW = 32, HH = 16;
const rnd = (a, b) => a + Math.random() * (b - a), irnd = n => Math.random() * n | 0, clamp = (x, a, b) => x < a ? a : x > b ? b : x;
const DX = [1, 0, -1, 0], DY = [0, 1, 0, -1];          // directions: 0 = +x (down-right on screen), 1 = +y (down-left), 2 = -x, 3 = -y
const SUB = [.1, .5, .9];                            // where the three walking lines of a tile lie: pavement, middle, pavement
const PAVE = .16;                                      // width of a pavement strip, in tiles (as drawn in dev/kit.html)
const PAL = K.PAL, A = PAL.accent, SHADOW_FILL = K.alpha(PAL.shadow, .2), TOP_D = 1e6;
let T = 0;                                             // our own clock, in seconds
const view = { x0: -1e9, y0: -1e9, x1: 1e9, y1: 1e9, ok: false };
const inView = (X, Y, m) => X > view.x0 - m && X < view.x1 + m && Y > view.y0 - m && Y < view.y1 + m;

// =====================================================================================================================
// THE WORLD, as the moving things see it. Rebuilt when the town changes.
// =====================================================================================================================
const tk = new Uint8Array(N);          // per tile: 0 blocked, 1 road (a bridge is a road), 2 open grass, 3 river water
const rmask = new Uint8Array(N);       // road tiles: bit d is set when the neighbour in direction d is a road too
const rdeg = new Uint8Array(N);        // road tiles: how many road neighbours
const walk = new Uint8Array(NN);       // per walking point (3 x 3 in a tile): 0 blocked, 1 pavement, 2 grass, 3 carriageway, 4 zebra crossing
const nearLand = new Uint8Array(N);    // 1 where owned land lies within a few tiles (river life stays where it can be seen)
const roads = new Int16Array(N), waters = new Int16Array(N); let roadN = 0, waterN = 0;
let roadAt = null, waterAt = null, gardenAt = null;
const kind = (x, y) => x < 0 || y < 0 || x >= MAP || y >= MAP ? 0 : tk[y * MAP + x];
const nodeOf = (tx, ty, sx, sy) => (ty * 3 + sy) * M + tx * 3 + sx;
const nodeX = n => { const c = n % M; return (c / 3 | 0) + SUB[c % 3]; };
const nodeY = n => { const r = n / M | 0; return (r / 3 | 0) + SUB[r % 3]; };
const nodeTile = n => ((n / M | 0) / 3 | 0) * MAP + ((n % M) / 3 | 0);

const IL = n => ({ a: new Int32Array(n), n: 0 }), ilPush = (l, v) => { if (l.n < l.a.length) l.a[l.n++] = v; }, ilPick = l => l.a[irnd(l.n)];
// places people go: a walking point, what is there, which building, and which way to face to look at it
const DMAX = 700, dNode = new Int32Array(DMAX), dCode = new Uint8Array(DMAX), dEnt = new Int32Array(DMAX), dFace = new Uint8Array(DMAX); let dN = 0;
const C_HOUSE = 1, C_SHOP = 2, C_MARKET = 3, C_SOFT = 4, C_FARM = 5, C_OTHER = 6;
const shopD = IL(64), marketD = IL(8), houseD = IL(160), farmD = IL(96);
const BMAX = 24, benchX = new Float32Array(BMAX), benchY = new Float32Array(BMAX), benchNode = new Int32Array(BMAX), benchDir = new Uint8Array(BMAX), benchWho = new Array(BMAX).fill(null); let benchN = 0;
const spots = new Float32Array(160), hives = new Float32Array(16), trees = new Float32Array(240); let spotN = 0, hiveN = 0, treeN = 0;
const vanStops = IL(24), farmStops = IL(24);
let wantW = 4, wantV = 0, popNow = 0;
// Where a bench's seat is inside its tile, how high, and which way a sitter faces. Matches K.bench(g, .5, .5) (dir 'L').
// Where one sits on a bench: the seat's centre inside its tile, its height, and the way it faces (1 = towards +y, as
// K.bench dir 'L'; 0 = towards +x, dir 'R'). SEATS3 matches the three bench variants of art_land.js (variant = id % 3);
// any other bench art is taken to be K.bench(g, .5, .5).
const SEAT_OUT = .07, SEAT0 = [.5, .5, 6.4, 1], SEATS3 = [[.5, .42, 6.6, 1], [.42, .52, 6.6, 0], [.5, .44, 7.4, 1]];
const benchSX = new Float32Array(BMAX), benchSY = new Float32Array(BMAX), benchSZ = new Float32Array(BMAX);
function benchSeat(e) { const a = typeof ART !== 'undefined' && ART ? ART.bench : null; return a && a.variants === 3 ? SEATS3[((e.id % 3) + 3) % 3] : SEAT0; }
function addDest(tx, ty, sx, sy, code, id, face, list) {
  if (tx < 0 || ty < 0 || tx >= MAP || ty >= MAP || dN >= DMAX) return false;
  const n = nodeOf(tx, ty, sx, sy), w = walk[n]; if (w !== 1 && w !== 2) return false;
  dNode[dN] = n; dCode[dN] = code; dEnt[dN] = id; dFace[dN] = face; if (list) ilPush(list, dN); dN++; return true;
}
function roadBeside(e, d, list) {              // the first road tile that touches the building's footprint
  for (let i = 0; i < d.w; i++) if (kind(e.x + i, e.y + d.h) === 1) return ilPush(list, (e.y + d.h) * MAP + e.x + i);
  for (let j = 0; j < d.h; j++) if (kind(e.x + d.w, e.y + j) === 1) return ilPush(list, (e.y + j) * MAP + e.x + d.w);
  for (let i = 0; i < d.w; i++) if (kind(e.x + i, e.y - 1) === 1) return ilPush(list, (e.y - 1) * MAP + e.x + i);
  for (let j = 0; j < d.h; j++) if (kind(e.x - 1, e.y + j) === 1) return ilPush(list, (e.y + j) * MAP + e.x - 1);
}
function rebuild() {
  roadAt = typeof isRoad === 'function' ? isRoad : (x, y) => { const e = E.get(occ[y * MAP + x]); return !!(e && e.type === 'path'); };
  waterAt = typeof isWater === 'function' ? isWater : () => false;
  gardenAt = typeof LAND !== 'undefined' && LAND && typeof LAND.garden === 'function' ? LAND.garden : null;      // fenced gardens round houses: keep out
  roadN = waterN = 0;
  for (let y = 0, i = 0; y < MAP; y++) for (let x = 0; x < MAP; x++, i++) {
    let k = 0; if (roadAt(x, y)) k = 1; else if (waterAt(x, y)) k = 3; else if (landOK(x, y) && !occ[i] && !(gardenAt && gardenAt(x, y))) k = 2;
    tk[i] = k; if (k === 1) roads[roadN++] = i; else if (k === 3) waters[waterN++] = i;
    let nl = 0; for (let b = -6; b <= 6 && !nl; b += 3) for (let a = -6; a <= 6; a += 3) if (landOK(x + a, y + b)) { nl = 1; break; } nearLand[i] = nl;
  }
  for (let n = 0; n < roadN; n++) { const i = roads[n], x = i % MAP, y = i / MAP | 0; let m = 0, c = 0; for (let d = 0; d < 4; d++) if (kind(x + DX[d], y + DY[d]) === 1) { m |= 1 << d; c++; } rmask[i] = m; rdeg[i] = c; }
  walk.fill(0);
  for (let y = 0, i = 0; y < MAP; y++) for (let x = 0; x < MAP; x++, i++) {
    const k = tk[i]; if (k !== 1 && k !== 2) continue; const m = rmask[i];
    for (let sy = 0; sy < 3; sy++) for (let sx = 0; sx < 3; sx++) { let w;
      if (k === 2) w = (sx === 0 && kind(x - 1, y) === 3) || (sx === 2 && kind(x + 1, y) === 3) || (sy === 0 && kind(x, y - 1) === 3) || (sy === 2 && kind(x, y + 1) === 3) ? 0 : 2;   // keep off the bank
      else if (sx === 1 && sy === 1) w = 3; else if (sx !== 1 && sy !== 1) w = 1;
      else w = (sx === 2 ? m & 1 : sx === 0 ? m & 4 : sy === 2 ? m & 2 : m & 8) ? 3 : 1;
      walk[nodeOf(x, y, sx, sy)] = w; }
    // a zebra crossing lies at the end of a straight road tile that meets a junction (art_land.js paints it there)
    if (k === 1 && m === 5) { if (rdeg[i + 1] >= 3) walk[nodeOf(x, y, 2, 1)] = 4; if (rdeg[i - 1] >= 3) walk[nodeOf(x, y, 0, 1)] = 4; }
    if (k === 1 && m === 10) { if (rdeg[i + MAP] >= 3) walk[nodeOf(x, y, 1, 2)] = 4; if (rdeg[i - MAP] >= 3) walk[nodeOf(x, y, 1, 0)] = 4; }
  }
  dN = 0; shopD.n = marketD.n = houseD.n = farmD.n = 0; spotN = hiveN = treeN = 0; vanStops.n = farmStops.n = 0;
  const oldWho = benchWho.slice(0, benchN), oldX = Array.from(benchX.subarray(0, benchN)), oldY = Array.from(benchY.subarray(0, benchN)); benchN = 0; benchWho.fill(null);
  let p = 0, fields = 0;
  for (let n = 0; n < S.ents.length; n++) { const e = S.ents[n], d = B[e.type]; if (!d) continue; const k = d.kind, t = e.type;
    if (k === 'house') p += d.pop;
    if (k === 'field') fields++;
    if ((t === 'flowers' || t === 'park' || t === 'fountain' || (k === 'field' && e.crop)) && spotN < spots.length / 2) { spots[spotN * 2] = e.x + d.w / 2; spots[spotN * 2 + 1] = e.y + d.h / 2; spotN++; }
    if (t === 'apiary' && hiveN < hives.length / 2) { hives[hiveN * 2] = e.x + d.w / 2; hives[hiveN * 2 + 1] = e.y + d.h / 2; hiveN++; }
    if ((t === 'tree' || t === 'park') && treeN < trees.length / 2) { trees[treeN * 2] = e.x + d.w / 2; trees[treeN * 2 + 1] = e.y + d.h / 2; treeN++; }
    if (t === 'bench' && benchN < BMAX) {
      let nd = -1; const st = benchSeat(e), dir = st[3];
      // they step onto the seat from the tile it faces, or failing that from a tile beside it
      const tryAt = (tx, ty, sx, sy) => { if (nd < 0 && tx >= 0 && ty >= 0 && tx < MAP && ty < MAP && okStand(nodeOf(tx, ty, sx, sy))) nd = nodeOf(tx, ty, sx, sy); };
      if (dir === 1) { tryAt(e.x, e.y + 1, 1, 0); tryAt(e.x + 1, e.y, 0, 1); tryAt(e.x - 1, e.y, 2, 1); } else { tryAt(e.x + 1, e.y, 0, 1); tryAt(e.x, e.y + 1, 1, 0); tryAt(e.x, e.y - 1, 1, 2); }
      if (nd >= 0) { benchX[benchN] = e.x; benchY[benchN] = e.y; benchNode[benchN] = nd; benchDir[benchN] = dir; benchSX[benchN] = e.x + st[0] + (dir === 0 ? SEAT_OUT : 0); benchSY[benchN] = e.y + st[1] + (dir === 1 ? SEAT_OUT : 0); benchSZ[benchN] = st[2];
        for (let b = 0; b < oldWho.length; b++) if (oldWho[b] && oldX[b] === e.x && oldY[b] === e.y) benchWho[benchN] = oldWho[b];
        benchN++; }
    }
    if (k === 'market' || k === 'shop' || k === 'barn') roadBeside(e, d, vanStops);
    if (k === 'field' || k === 'barn' || t === 'mill' || k === 'pen') roadBeside(e, d, farmStops);
    const soft = t === 'park' || t === 'fountain' || t === 'pond' || t === 'flowers';
    const code = k === 'house' ? C_HOUSE : k === 'shop' ? C_SHOP : k === 'market' ? C_MARKET : soft ? C_SOFT : k === 'barn' || k === 'field' || k === 'pen' ? C_FARM : k === 'civic' || k === 'hall' || k === 'mini' ? C_OTHER : 0;
    if (!code) continue;
    const list = code === C_HOUSE ? houseD : code === C_SHOP ? shopD : code === C_MARKET ? marketD : code === C_FARM ? farmD : null;
    let got = 0;
    for (let i = 0; i < d.w; i++) { const gd = gardenAt && gardenAt(e.x + i, e.y + d.h) ? 1 : 0; if (addDest(e.x + i, e.y + d.h + gd, 1, 0, code, e.id, 3, list)) got++; }            // in front of the left wall (or of its garden)
    for (let j = 0; j < d.h; j++) { const gd = gardenAt && gardenAt(e.x + d.w, e.y + j) ? 1 : 0; addDest(e.x + d.w + gd, e.y + j, 0, 1, code, e.id, 2, got ? null : list); }           // beside the right wall
    if (soft) { for (let i = 0; i < d.w; i++) addDest(e.x + i, e.y - 1, 1, 2, code, e.id, 1, null); for (let j = 0; j < d.h; j++) addDest(e.x - 1, e.y + j, 2, 1, code, e.id, 0, null); }
  }
  for (let n = 0; n < walkers.length; n++) { const w = walkers[n]; if (w.bench >= 0) { let f = -1; for (let b = 0; b < benchN; b++) if (benchWho[b] === w) f = b; w.bench = f; } }
  popNow = p;
  // more people and vehicles for a long road network, so that the streets of a large town are not empty
  wantW = clamp(4 + Math.round(p / 5), 4, clamp(26 + Math.round((roadN - 80) / 5), 26, 40));
  wantV = roadN < 4 ? 0 : Math.min(roadN > 150 ? 12 : roadN > 110 ? 10 : 8, 1 + (roadN / 7 | 0), 2 + (p / 10 | 0));
  hasFields = fields > 0;
  buildRiver();
}
let hasFields = false;
let landN = 0, landT = 0;
function sig() { let h = S.ents.length * 7 + landN * 131; for (let n = 0; n < S.ents.length; n++) { const e = S.ents[n]; h = (h * 31 + e.id * 7 + e.x * MAP + e.y + (e.crop ? 3 : 0)) | 0; } return h; }

// =====================================================================================================================
// ROUTES for people: cheapest way over the walking points. Pavement is cheap, grass dearer, the carriageway dearest,
// so people follow pavements and cross a road straight over.
// =====================================================================================================================
const BUDGET = 5200, PMAX = 220, HMAX = 60000, FC = [0, 2, 5, 34, 7];
const gCost = new Float32Array(NN), gPrev = new Int32Array(NN), gMark = new Uint32Array(NN), seen = new Int32Array(BUDGET + 4); let gEpoch = 0, seenN = 0;
const hK = new Float32Array(HMAX), hN = new Int32Array(HMAX); let hn = 0, hTop = 0;
function hpush(k, n) { if (hn >= HMAX) return; let i = hn++; while (i > 0) { const p = (i - 1) >> 1; if (hK[p] <= k) break; hK[i] = hK[p]; hN[i] = hN[p]; i = p; } hK[i] = k; hN[i] = n; }
function hpop() { const top = hN[0]; hTop = hK[0]; hn--; if (hn > 0) { const k = hK[hn], n = hN[hn]; let i = 0; for (;;) { let c = 2 * i + 1; if (c >= hn) break; if (c + 1 < hn && hK[c + 1] < hK[c]) c++; if (hK[c] >= k) break; hK[i] = hK[c]; hN[i] = hN[c]; i = c; } hK[i] = k; hN[i] = n; } return top; }
function relax(n, c, ck, fc, len) { const w = walk[n]; if (!w) return; const nk = ck + len * (fc + FC[w]); if (gMark[n] !== gEpoch || nk < gCost[n]) { gMark[n] = gEpoch; gCost[n] = nk; gPrev[n] = c; hpush(nk, n); } }
function route(s, goal) {
  gEpoch++; hn = 0; seenN = 0; gMark[s] = gEpoch; gCost[s] = 0; gPrev[s] = -1; hpush(0, s);
  while (hn) { const c = hpop(), ck = hTop; if (ck > gCost[c]) continue; if (c === goal) return true; if (seenN >= BUDGET) return false; seen[seenN++] = c;
    const x = c % M, y = c / M | 0, fc = FC[walk[c]];
    if (x > 0) relax(c - 1, c, ck, fc, x % 3 ? 41 : 18); if (x < M - 1) relax(c + 1, c, ck, fc, x % 3 === 2 ? 18 : 41);
    if (y > 0) relax(c - M, c, ck, fc, y % 3 ? 41 : 18); if (y < M - 1) relax(c + M, c, ck, fc, y % 3 === 2 ? 18 : 41); }
  return false;
}
function setPath(w, s, goal) { let L = 0; for (let c = goal; c !== s; c = gPrev[c]) L++; let c = goal; for (let k = L; k > PMAX; k--) c = gPrev[c];
  const n = Math.min(L, PMAX); for (let k = n - 1; k >= 0; k--) { w.path[k] = c; c = gPrev[c]; } w.pn = n; w.pi = 0; return L <= PMAX; }
function nearestNode(x, y) {
  const cx = clamp(Math.floor(x), 0, MAP - 1) * 3 + 1, cy = clamp(Math.floor(y), 0, MAP - 1) * 3 + 1;
  for (let r = 0; r < M; r++) for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) { if (Math.max(Math.abs(i), Math.abs(j)) !== r) continue; const a = cx + i, b = cy + j; if (a >= 0 && b >= 0 && a < M && b < M) { const w = walk[b * M + a]; if (w === 1 || w === 2) return b * M + a; } }
  return -1;
}

// =====================================================================================================================
// PEOPLE: how they look. Each is drawn in code and cached as K.sprite frames (so they get the town's outline).
// =====================================================================================================================
const SKIN = ['#f8d3b0', '#eebd92', '#d39a6a', '#a86f45', '#7d4f33', '#fbe2c8'];
const HAIR = ['#4a3020', '#2e2430', '#8a5a34', '#e0aa48', '#b9553a', '#e9e4da', '#6b4a2b', '#f2d27a'];
const TOPS = [A.poppy, A.sky, A.sun, A.pink, A.violet, A.orange, A.lime, A.white, PAL.roof.teal, PAL.roof.sky, PAL.roof.rose, '#3ba55d'];
const PANTS = ['#4b5b8c', '#6b4a3a', '#3f6f6a', '#7a5a8c', '#59657a', '#b07a4a', '#3d4a5c'];
const WALK = 0, IDLE = 1, WAVE = 2, TALK = 3, CARRY = 4, HOLD = 5, SWEEP = 6, SIT = 7, PICK = 8;
const LOOKS = [];
(function () {
  const add = o => { LOOKS.push(Object.assign({ id: LOOKS.length, k: 1, skin: SKIN[0], hair: HAIR[0], hs: 0, top: TOPS[0], pants: PANTS[0], skirt: null, hat: 0, hatC: A.poppy, apron: null, bib: null, prop: 0, beard: null, shoes: '#5a3d2e', role: '' }, o)); };
  add({ role: 'farmer', skin: SKIN[1], hair: HAIR[2], top: '#f06a4f', bib: '#4f74b8', pants: '#4f74b8', hat: 1, hatC: A.poppy, prop: 1, shoes: '#7a4a2a' });
  add({ role: 'baker', skin: SKIN[0], hair: HAIR[0], top: '#fffaf0', pants: '#6b7690', hat: 3, apron: '#ffffff', beard: 1 });
  add({ role: 'child', k: .72, skin: SKIN[2], hair: HAIR[1], top: A.sun, pants: '#4b6fb8', hat: 2, hatC: A.poppy, prop: 2 });
  add({ role: 'child', k: .7, skin: SKIN[5], hair: HAIR[3], hs: 4, top: A.pink, skirt: '#ff5f9a', shoes: '#c04a6a' });
  add({ role: 'elder', k: .95, skin: SKIN[0], hair: HAIR[5], hs: 2, top: PAL.roof.plum, skirt: '#6f5aa8', prop: 3 });
  add({ role: 'keeper', skin: SKIN[3], hair: HAIR[1], top: A.white, pants: '#59657a', apron: '#3ba55d', hs: 0 });
  const r = K.rng(4711), pk = a => a[r() * a.length | 0], HAIR2 = [HAIR[0], HAIR[1], HAIR[2], HAIR[3], HAIR[4], HAIR[6], HAIR[7], HAIR[0], HAIR[2], HAIR[5]];
  for (let i = 0; i < 12; i++) { const hs = pk([0, 0, 0, 1, 1, 2]), fem = hs > 0, hat = r() < .3 ? pk([1, 2, 4, 4]) : 0;
    add({ skin: pk(SKIN), hair: pk(HAIR2), hs: hat === 2 || hat === 4 ? Math.min(hs, 1) : hs, top: TOPS[(i * 5 + 1) % TOPS.length], pants: pk(PANTS), skirt: fem && r() < .6 ? pk([A.poppy, PAL.roof.teal, A.violet, '#f6c453', '#4db8ff', '#ff7fb0']) : null,
      hat, hatC: pk([A.poppy, A.sky, A.violet, PAL.roof.teal, A.orange]), beard: !fem && r() < .25 ? pk(HAIR) : null, k: .94 + r() * .1, prop: r() < .12 ? 2 : 0 }); }
})();
const limb = (g, x0, y0, x1, y1, w, c) => { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); };
const disc = (g, x, y, r, c) => { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
const oval = (g, x, y, rx, ry, c) => { g.fillStyle = c; g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, 7); g.fill(); };
const rrect = (g, x, y, w, h, r, c) => { K.rr(g, x, y, w, h, r); g.fillStyle = c; g.fill(); };
// a tiny crate seen from the angle: centre (x, y), half-width a
function miniCrate(g, x, y, a, c) {
  const h = a * 1.25, k = a * .5; c = c || PAL.wall.woodPale;
  g.fillStyle = K.tone(c, 'T'); g.beginPath(); g.moveTo(x, y - h - k); g.lineTo(x + a, y - h); g.lineTo(x, y - h + k); g.lineTo(x - a, y - h); g.fill();
  g.fillStyle = c; g.beginPath(); g.moveTo(x - a, y - h); g.lineTo(x, y - h + k); g.lineTo(x, y + k); g.lineTo(x - a, y); g.fill();
  g.fillStyle = K.tone(c, 'R'); g.beginPath(); g.moveTo(x + a, y - h); g.lineTo(x, y - h + k); g.lineTo(x, y + k); g.lineTo(x + a, y); g.fill();
  g.strokeStyle = K.alpha(PAL.dark, .3); g.lineWidth = .5; g.beginPath(); g.moveTo(x - a, y - h * .5); g.lineTo(x, y - h * .5 + k); g.lineTo(x + a, y - h * .5); g.stroke();
  disc(g, x - a * .35, y - h - k * .15, a * .32, A.poppy); disc(g, x + a * .3, y - h + k * .1, a * .32, A.sun); disc(g, x, y - h - k * .5, a * .3, A.lime);
}
// One person, feet at (0, 0), about 19 px tall. dir: the way they face (0..3). pose and frame f: see WALK..PICK.
function drawPerson(g, L, dir, pose, f) {
  const front = dir < 2, sx = dir === 0 || dir === 3 ? 1 : -1, fy = front ? 1 : -1;
  const tx = sx * .9, ty = fy * .45;                    // the way they face, on screen
  const qx = -sx * fy * .8, qy = .4;                    // from the body's middle towards the shoulder nearer the viewer
  const ph = f / 8 * TAU, moving = pose === WALK || pose === CARRY, sit = pose === SIT;
  let sw = 0, by = 0, lean = 0, drop = 0;
  if (moving) { sw = Math.sin(ph); by = -(1 - Math.abs(sw)) * .8; lean = .5; }
  else if (pose === IDLE || pose === HOLD) by = f ? -.35 : 0;
  else if (pose === TALK) by = f === 1 ? -.4 : 0;
  else if (pose === SWEEP) { lean = .9; by = .3; }
  else if (pose === PICK) { drop = [7, 3.6, .6][f]; by = drop * .32; lean = drop * .22; }
  else if (pose === WAVE) by = f & 1 ? -.3 : 0;
  const hipY = (sit ? -1.6 : -5.6) + by, shY = hipY - 5.6, cx = lean * tx, hx = cx + tx * .3 + (pose === TALK && f === 2 ? tx * .35 : 0), hy = shY - 4.4, R = 3.9;
  const dk = c => K.shade(c, -.2), legC = L.skirt ? L.skin : L.pants, sleeve = L.top;
  g.save(); g.scale(L.k, L.k); g.lineCap = 'round'; g.lineJoin = 'round';
  // hands
  const snx = cx + qx * 3.5, sny = shY + 1 + qy * .9, sfx = cx - qx * 3.5, sfy = shY + 1 - qy * .9;
  let nhx = snx + tx * -sw * 2.9, nhy = sny + 5.3 + ty * -sw * 2.9 - Math.abs(sw) * .8, fhx = sfx + tx * sw * 2.9, fhy = sfy + 5.3 + ty * sw * 2.9 - Math.abs(sw) * .8;
  let crx = 0, cry = 0, hasCrate = false, bx = 0, byy = 0, hasBroom = false;
  if (pose === CARRY || pose === HOLD || pose === PICK) { hasCrate = true; crx = cx + tx * 4.6; cry = shY + 5.6 + ty * 2.2 + drop * .55; nhx = crx + qx * 2; nhy = cry - 2.2 + qy; fhx = crx - qx * 2; fhy = cry - 2.2 - qy; }
  else if (pose === WAVE) { nhx = snx + qx * 2.4 + [-1.5, 0, 1.5, 0][f]; nhy = sny - 6.6 + (f & 1 ? 0 : .4); }
  else if (pose === TALK) { nhx = snx + tx * 3.3; nhy = sny + [2.6, .6, 1.6, 3.2][f]; if (f === 2) { fhx = sfx + tx * 2.6; fhy = sfy + 2.4; } }
  else if (pose === SWEEP) { const s = [0, 1, 0, -1][f]; hasBroom = true; bx = tx * (6.6 + s * 2.4) + qx * 1.2; byy = ty * (6.6 + s * 2.4) + 1; nhx = cx + tx * 2.6 + s * tx * .8; nhy = shY + 4.6; fhx = cx + tx * 1.2 + s * tx * .5; fhy = shY + 2.2; }
  else if (sit) { nhx = snx + tx * 2.6; nhy = sny + 4.2; fhx = sfx + tx * 2.6; fhy = sfy + 4.2; }
  else if (L.prop === 1) { nhx = snx + tx * .6; nhy = sny + 5.2; }
  else if (L.prop === 3) { nhx = snx + tx * 2.2 - tx * sw * .8; nhy = sny + 4.4; }
  const arm = (x0, y0, x1, y1, far) => { const mx = (x0 + x1) / 2, my = (y0 + y1) / 2 + .2; limb(g, x0, y0, mx, my, 2.1, far ? dk(sleeve) : sleeve); limb(g, mx, my, x1, y1, 1.7, far ? dk(L.skin) : L.skin); disc(g, x1, y1, 1.05, far ? dk(L.skin) : L.skin); };
  const crate = () => miniCrate(g, crx, cry + 2.4, 3.3);
  const broom = () => { const hx0 = fhx - tx * .6, hy0 = fhy - 1.6; limb(g, hx0, hy0, bx, byy - 1, .9, PAL.trim.woodLight); g.fillStyle = PAL.roof.straw; g.beginPath(); g.moveTo(bx - 2.2, byy + .6); g.lineTo(bx + 2.2, byy + .6); g.lineTo(bx + 1.4, byy - 2.4); g.lineTo(bx - 1.4, byy - 2.4); g.fill(); g.fillStyle = PAL.roof.poppy; g.fillRect(bx - 1.5, byy - 3, 3, 1); };
  if (!front && hasCrate) crate();
  if (!front && hasBroom) broom();
  if (front && L.prop === 2) rrect(g, cx - tx * 2.4 - 2.2, shY + .6, 4.4, 5.6, 1.4, dk(L.hatC));   // rucksack seen past the shoulder
  if (front && L.hs === 1) rrect(g, hx - 4.4, hy - 1, 8.8, 7.4, 2.6, L.hair);                       // long hair falls behind the shoulders
  arm(sfx, sfy, fhx, fhy, true);
  // legs
  if (sit) { if (front) { for (const s of [-1, 1]) { const x0 = cx + qx * 1.5 * s, y0 = hipY + .4 + (s > 0 ? .4 : -.2), kx = x0 + tx * 3.6, ky = y0 + ty * 3.6, dg = (f ? .5 : -.3) * s;
      limb(g, x0, y0, kx, ky, 2.5, s < 0 ? dk(legC) : legC); limb(g, kx, ky, kx + tx * dg, ky + 4.2, 2.2, s < 0 ? dk(legC) : legC); oval(g, kx + tx * (dg + .6), ky + 4.6, 1.5, 1, L.shoes); } } }
  else for (const s of [-1, 1]) { const a = sw * s, lift = moving ? Math.max(0, Math.cos(ph) * s) * 1.9 : 0, x0 = cx * .4 + qx * 1.5 * s, fx = qx * 1.6 * s + tx * 3.1 * a, fyy = (s > 0 ? .4 : -.4) + ty * 3.1 * a - lift;
    limb(g, x0, hipY, fx, fyy - .9, 2.4, s < 0 ? dk(legC) : legC); oval(g, fx + tx * .7, fyy - .6, 1.6, 1.05, s < 0 ? dk(L.shoes) : L.shoes); }
  if (L.skirt) { g.fillStyle = L.skirt; g.beginPath(); g.moveTo(cx - 3.2, hipY - 1.6); g.lineTo(cx + 3.2, hipY - 1.6); g.lineTo(cx * .4 + 4.7, hipY + 3.4); g.quadraticCurveTo(cx * .4, hipY + 4.6, cx * .4 - 4.7, hipY + 3.4); g.fill();
    g.fillStyle = K.alpha(PAL.dark, .16); g.beginPath(); g.moveTo(cx + 1, hipY - 1.6); g.lineTo(cx + 3.2, hipY - 1.6); g.lineTo(cx * .4 + 4.7, hipY + 3.4); g.lineTo(cx * .4 + 1.6, hipY + 4.1); g.fill(); }
  // body
  const tyTop = shY - 1.1, tH = hipY + 1 - tyTop;
  K.rr(g, cx - 3.4, tyTop, 6.8, tH, 2.6); g.fillStyle = L.top; g.fill();
  g.save(); K.rr(g, cx - 3.4, tyTop, 6.8, tH, 2.6); g.clip();
  if (L.bib) { g.fillStyle = L.bib; g.fillRect(cx - 3.4, tyTop + tH * .48, 6.8, tH); if (front) { g.fillRect(cx + tx * .5 - 2, tyTop + tH * .22, 4, tH); limb(g, cx + tx * .5 - 1.7, tyTop + tH * .3, cx - 2.6, tyTop, .9, L.bib); limb(g, cx + tx * .5 + 1.7, tyTop + tH * .3, cx + 2.6, tyTop, .9, L.bib); }
    else { limb(g, cx - 2.2, tyTop + tH * .5, cx + 2, tyTop, .9, L.bib); limb(g, cx + 2.2, tyTop + tH * .5, cx - 2, tyTop, .9, L.bib); } }
  if (L.apron) { if (front) { g.fillStyle = L.apron; g.fillRect(cx + tx * .7 - 2.4, tyTop + 1.9, 4.8, tH); limb(g, cx + tx * .7 - 2.2, tyTop + 2.2, cx - 2.4, tyTop, .7, L.apron); limb(g, cx + tx * .7 + 2.2, tyTop + 2.2, cx + 2.4, tyTop, .7, L.apron); }
    else { g.fillStyle = L.apron; g.fillRect(cx - 3.4, tyTop + tH * .56, 6.8, .9); disc(g, cx, tyTop + tH * .6, 1, L.apron); } }
  if (!front && L.prop === 2) rrect(g, cx - 2.5, tyTop + .9, 5, 5.4, 1.5, L.hatC);
  if (front && L.prop === 2) { limb(g, cx - 2.2, tyTop + .3, cx - 2.4, tyTop + 4.6, .8, dk(L.hatC)); limb(g, cx + 2.2, tyTop + .3, cx + 2.4, tyTop + 4.6, .8, dk(L.hatC)); }
  g.fillStyle = K.alpha(PAL.dark, .15); g.fillRect(cx + 1.1, tyTop, 3, tH); g.fillStyle = K.alpha(PAL.light, .16); g.fillRect(cx - 3.4, tyTop, 1.5, tH * .7);
  g.restore();
  if (L.apron && front && !sit) { g.fillStyle = L.apron; g.beginPath(); g.moveTo(cx + tx * .7 - 2.4, hipY + .6); g.lineTo(cx + tx * .7 + 2.4, hipY + .6); g.lineTo(cx * .4 + tx * .9 + 2.5, hipY + 3.2); g.lineTo(cx * .4 + tx * .9 - 2.5, hipY + 3.2); g.fill(); }
  if (front && hasCrate) crate();
  if (front && hasBroom) broom();
  const nearArm = () => { arm(snx, sny, nhx, nhy, false);
    if (L.prop === 1 && !hasCrate && !hasBroom && !sit && pose !== WAVE && pose !== TALK) { const X = nhx, Y = nhy + 3.2; g.strokeStyle = PAL.wall.woodDark; g.lineWidth = .7; g.beginPath(); g.arc(X, Y - 1.4, 2.3, PI, TAU); g.stroke(); disc(g, X - 1.1, Y - 1.5, 1.1, A.poppy); disc(g, X + 1, Y - 1.7, 1.1, A.poppy); disc(g, X, Y - 2.1, 1, A.lime); g.fillStyle = PAL.wall.wood; g.beginPath(); g.moveTo(X - 2.8, Y - 1.3); g.lineTo(X + 2.8, Y - 1.3); g.lineTo(X + 2, Y + 1.5); g.lineTo(X - 2, Y + 1.5); g.fill(); g.fillStyle = K.alpha(PAL.light, .35); g.fillRect(X - 2.5, Y - .5, 5, .5); }
    if (L.prop === 3 && !hasCrate && !hasBroom && !sit && pose !== WAVE) limb(g, nhx, nhy - .4, nhx + tx * 1.8, .6, .9, PAL.trim.wood); };
  if (pose !== WAVE) nearArm();
  // head
  if (front) {
    disc(g, hx - tx * .45, hy - .5, R + .35, L.hair);
    if (L.hs === 4) { disc(g, hx - 4.3, hy + 1.2, 1.7, L.hair); disc(g, hx + 4.3, hy + 1.2, 1.7, L.hair); disc(g, hx - 3.6, hy + .2, .7, A.poppy); disc(g, hx + 3.6, hy + .2, .7, A.poppy); }
    disc(g, hx + tx * .25, hy + .35, R - .3, L.skin);
    g.fillStyle = K.alpha(PAL.dark, .1); g.beginPath(); g.arc(hx + tx * .25, hy + .35, R - .3, -.9, 1.3); g.fill();
    if (L.beard === 1) rrect(g, hx + sx * 1.05 - 2, hy + 1.9, 4, 1.25, .6, L.hair); else if (L.beard) { g.fillStyle = L.beard; g.beginPath(); g.arc(hx + tx * .25, hy + 1.2, R - .5, .5, PI - .5); g.fill(); }
    g.fillStyle = L.hair; g.beginPath(); g.arc(hx, hy - .3, R + .35, PI + (L.hs === 3 ? .7 : .12) - sx * .2, TAU - (L.hs === 3 ? .7 : .12) - sx * .2); g.fill();
    disc(g, hx + sx * 1.05 - 1.4, hy + .95, .62, '#3b2a2a'); disc(g, hx + sx * 1.05 + 1.4, hy + .95, .62, '#3b2a2a');
    g.fillStyle = 'rgba(255,120,120,.35)'; g.fillRect(hx + sx * 1.05 - 3, hy + 1.8, 1.2, .8); g.fillRect(hx + sx * 1.05 + 1.8, hy + 1.8, 1.2, .8);
    if (L.hs === 2) disc(g, hx - tx * 1.6, hy - 3.9, 1.9, K.shade(L.hair, -.1));
  } else {
    if (L.hs === 1) rrect(g, hx - 4.3, hy - 1, 8.6, 7, 2.6, L.hair);
    disc(g, hx, hy + .55, R - .3, L.skin); disc(g, hx, hy - .45, R + .25, L.hair);
    if (L.hs === 4) { disc(g, hx - 4.3, hy + 1.4, 1.7, L.hair); disc(g, hx + 4.3, hy + 1.4, 1.7, L.hair); }
    if (L.hs === 2) disc(g, hx, hy - 2.6, 2, K.shade(L.hair, -.1));
    g.fillStyle = K.alpha(PAL.light, .18); g.beginPath(); g.arc(hx - 1.2, hy - 1.6, 1.8, 0, 7); g.fill();
  }
  if (L.hat === 1) { oval(g, hx, hy - 2.1, 6.4, 2.5, PAL.roof.straw); rrect(g, hx - 3.3, hy - 6.5, 6.6, 4.6, 2.2, K.shade(PAL.roof.straw, .22)); g.fillStyle = L.hatC; g.fillRect(hx - 3.3, hy - 3.5, 6.6, 1.1); g.fillStyle = K.alpha(PAL.dark, .14); g.fillRect(hx + 1, hy - 6.5, 2.3, 4.2); }
  else if (L.hat === 2) { if (front) oval(g, hx + tx * 3.5, hy - .9, 2.8, 1.2, dk(L.hatC)); g.fillStyle = L.hatC; g.beginPath(); g.arc(hx, hy - .9, R + .45, PI, TAU); g.fill(); disc(g, hx, hy - 5.2, .7, K.shade(L.hatC, .3)); }
  else if (L.hat === 3) { g.fillStyle = '#f1ece0'; g.fillRect(hx - 3.5, hy - 5, 7, 3); disc(g, hx - 2.3, hy - 6.6, 2.6, '#ffffff'); disc(g, hx + 2.3, hy - 6.6, 2.6, '#f4efe4'); disc(g, hx, hy - 7.6, 2.9, '#ffffff'); }
  else if (L.hat === 4) { g.fillStyle = L.hatC; g.beginPath(); g.arc(hx, hy - .7, R + .5, PI, TAU); g.fill(); g.fillStyle = K.shade(L.hatC, .3); g.fillRect(hx - 4.4, hy - 1.7, 8.8, 1.5); disc(g, hx, hy - 5.4, 1.5, A.white); }
  if (pose === WAVE) nearArm();
  g.restore();
}
const pCache = [];
function personSprite(L, dir, pose, f) {
  const key = ((L.id * 4 + dir) * 9 + pose) * 8 + f; let s = pCache[key];
  if (!s) s = pCache[key] = K.sprite(0, 0, 30, g => drawPerson(g, L, dir, pose, f), { pad: 13 });
  return s;
}

// =====================================================================================================================
// PEOPLE: what they do.
// =====================================================================================================================
const T_IDLE = 0, T_PICK = 1, T_DROP = 2, T_SWEEP = 3, T_SIT = 4, T_CHAT = 5, T_HOME = 6;      // what to do on arriving
const A_NONE = 0, A_WAVE = 1, A_TALK = 2, A_SWEEP = 3, A_SIT = 4, A_PICK = 5, A_DROP = 6;      // what they are doing on the spot
const walkers = []; let routed = false;
const okStand = n => { const w = walk[n]; return w === 1 || w === 2; };
function mkWalker() {
  const w = { node: 0, nnode: 0, p: 0, slen: .41, x: 0, y: 0, ox: rnd(-.035, .035), oy: rnd(-.035, .035), moving: false, dir: 0, speed: .6, cad: 12, ph: rnd(0, 8), seed: rnd(0, 9),
    path: new Int16Array(PMAX), pi: 0, pn: 0, wait: rnd(0, 2), task: T_IDLE, tFace: 0, code: 0, act: A_NONE, actT: 0, partner: null, carry: false, bench: -1, sitK: 0,
    look: LOOKS[0], alpha: 0, dying: false, bub: '', bubT: 0, bubMax: 1, say: 0, kerb: 0, cross: false,
    spr: { d: 0, draw: null }, bspr: { d: TOP_D, draw: null } };
  w.spr.draw = g => drawWalker(g, w); w.bspr.draw = g => drawBubble(g, w); return w;
}
function pos(w) {
  const ax = nodeX(w.node), ay = nodeY(w.node);
  if (w.moving) { const bx = nodeX(w.nnode), by = nodeY(w.nnode); w.x = ax + (bx - ax) * w.p + w.ox; w.y = ay + (by - ay) * w.p + w.oy; } else { w.x = ax + w.ox; w.y = ay + w.oy; }
  if (w.sitK > 0 && w.bench >= 0) { const k = w.sitK * w.sitK * (3 - 2 * w.sitK); const b = w.bench; w.x += (benchSX[b] - w.x) * k; w.y += (benchSY[b] - w.y) * k; }
}
function pickLook() {
  for (let i = 0; i < 6; i++) { let used = false; for (let n = 0; n < walkers.length; n++) if (walkers[n].look === LOOKS[i] && !walkers[n].dying) used = true; if (!used && (i !== 0 || hasFields || walkers.length > 2)) return LOOKS[i]; }
  for (let t = 0; t < 8; t++) { const L = LOOKS[6 + irnd(LOOKS.length - 6)]; let used = false; for (let n = 0; n < walkers.length; n++) if (walkers[n].look === L) used = true; if (!used) return L; }
  return LOOKS[irnd(LOOKS.length)];
}
function spawnWalker() {
  let n = -1, face = 0;
  // from a door, most often a house's; of three doors tried, one in view is taken if there is one, so that the part of town being looked at fills first
  for (let tr = 0; tr < 3; tr++) { let m = -1, f = 0; if (houseD.n && Math.random() < .8) { const di = ilPick(houseD); m = dNode[di]; f = dFace[di]; } else if (dN) m = dNode[irnd(dN)];
    if (m < 0) break; if (n < 0 || !okStand(n)) { n = m; face = f; } if (!view.ok || !okStand(m)) continue; const cx = (m % M + .5) / 3, cy = ((m / M | 0) + .5) / 3; if (inView((cx - cy) * HW, (cx + cy) * HH, 30)) { n = m; face = f; break; } }
  if (n < 0 || !okStand(n)) n = nearestNode(24, 20); if (n < 0) return false;
  const w = mkWalker(); w.look = pickLook(); const L = w.look;
  w.speed = (L.role === 'elder' ? .46 : L.role === 'child' ? .78 : rnd(.58, .72)); w.cad = 8 / (.62 * L.k);
  w.node = w.nnode = n; w.dir = (face + 2) & 3; pos(w); walkers.push(w); return true;
}
function release(w) {
  const o = w.partner; if (o) { w.partner = null; if (o.partner === w) { o.partner = null; if (o.act === A_TALK) { o.act = A_NONE; o.wait = rnd(.5, 1.5); } else if (!o.moving && o.wait > 3) o.wait = rnd(1, 3); } }
  if (w.bench >= 0) { if (benchWho[w.bench] === w) benchWho[w.bench] = null; w.bench = -1; }
  w.task = T_IDLE;
}
const GLYPH = ['#heart', '#note', '#sun', '#flower', '#zzz', '#coin'];
function goodEmoji() { let a = null; try { if (typeof availGoods === 'function') a = availGoods(); } catch (e) {} if (a && a.length) return GOODS[a[irnd(a.length)]].e; return GOODS.wheat ? GOODS.wheat.e : '#heart'; }
function think(w, what, secs) { w.bub = what; w.bubT = w.bubMax = secs; }
function arrive(w) {
  const t = w.task; w.task = T_IDLE; w.pi = w.pn = 0;
  if (t === T_PICK) { w.act = A_PICK; w.actT = 0; w.wait = .9; w.dir = irnd(2); return; }
  if (t === T_DROP) { w.act = A_DROP; w.actT = 0; w.wait = .9; w.dir = irnd(2); return; }
  if (t === T_SWEEP) { w.act = A_SWEEP; w.actT = 0; w.wait = rnd(7, 12); w.dir = irnd(2); return; }
  if (t === T_SIT) { const b = w.bench; if (b >= 0 && benchWho[b] === w) { w.act = A_SIT; w.actT = 0; w.wait = rnd(9, 18); w.dir = benchDir[b]; if (Math.random() < .5) think(w, GLYPH[irnd(5)], 3); return; } w.bench = -1; }
  if (t === T_CHAT) { const o = w.partner, d = o ? o.node - w.node : 0;
    if (o && o.partner === w && !o.moving && !o.dying && !o.act && (d === 1 || d === -1 || d === M || d === -M)) { w.dir = d === 1 ? 0 : d === M ? 1 : d === -1 ? 2 : 3; o.dir = (w.dir + 2) & 3; const tt = rnd(5, 9); w.act = o.act = A_TALK; w.actT = o.actT = 0; w.wait = o.wait = tt; w.say = 0; o.say = 1; return; }
    release(w); }
  if (t === T_HOME) { w.dying = true; w.dir = w.tFace; return; }
  w.wait = rnd(2, 6); w.dir = Math.random() < .8 ? irnd(2) : w.tFace;
  const c = w.code, r = Math.random(); w.code = 0;
  if (c && r < .4) think(w, c === C_SHOP || c === C_MARKET || c === C_FARM ? goodEmoji() : c === C_SOFT ? GLYPH[[0, 3, 2, 1][irnd(4)]] : c === C_HOUSE ? GLYPH[[4, 0, 1][irnd(3)]] : GLYPH[[2, 1, 0][irnd(3)]], Math.min(w.wait, 3.2));
  else if (r < .62) { w.act = A_WAVE; w.actT = 0; w.wait = 1.7; }
}
function endAct(w) {
  const a = w.act; w.act = A_NONE; w.wait = rnd(.4, 1.2);
  if (a === A_PICK) { w.carry = true; w.wait = 0; }
  else if (a === A_DROP) { w.carry = false; think(w, Math.random() < .6 ? goodEmoji() : '#coin', 2.2); w.wait = rnd(1.5, 3); }
  else if (a === A_TALK) { const o = w.partner; w.partner = null; if (o && o.partner === w) { o.partner = null; if (o.act === A_TALK) { o.act = A_WAVE; o.actT = 0; o.wait = 1.4; } } w.act = A_WAVE; w.actT = 0; w.wait = 1.4; }
  else if (a === A_SIT) { if (w.bench >= 0 && benchWho[w.bench] === w) benchWho[w.bench] = null; w.wait = .7; }
  else if (a === A_WAVE) w.wait = rnd(.5, 3);
}
function go(w, s, di, task) {
  const goal = dNode[di]; w.tFace = dFace[di]; w.code = dCode[di];
  if (goal === s) { w.task = task; arrive(w); return true; }
  if (!route(s, goal)) return false;
  w.task = setPath(w, s, goal) ? task : T_IDLE; return true;
}
function plan(w) {
  const s = w.node; if (w.partner || w.bench >= 0) release(w);
  if (!walk[s]) { w.wait = 1; return; }
  if (w.carry) { if (marketD.n && go(w, s, ilPick(marketD), T_DROP)) return; w.carry = false; }
  const L = w.look, adult = L.k > .8, r = Math.random(); let nCarry = 0, nSweep = 0, alive = 0;
  for (let n = 0; n < walkers.length; n++) { const o = walkers[n]; if (o.dying) continue; alive++; if (o.carry || o.task === T_PICK) nCarry++; if (o.task === T_SWEEP || o.act === A_SWEEP) nSweep++; }
  if (adult && shopD.n && marketD.n && nCarry < 2 && r < (L.role === 'baker' || L.role === 'keeper' ? .38 : .14)) { if (go(w, s, ilPick(shopD), T_PICK)) return; }
  else if (adult && r < .26 && nSweep < 2 && (shopD.n || houseD.n)) { if (go(w, s, shopD.n && (!houseD.n || Math.random() < .7) ? ilPick(shopD) : ilPick(houseD), T_SWEEP)) return; }
  else if (r < .42 && benchN) { const b = irnd(benchN); if (!benchWho[b]) { const g = benchNode[b];
      if (g === s) { benchWho[b] = w; w.bench = b; w.task = T_SIT; arrive(w); return; }
      if (route(s, g) && setPath(w, s, g)) { benchWho[b] = w; w.bench = b; w.task = T_SIT; return; } } }
  else if (r < .58) {
    for (let n = 0, k = irnd(walkers.length); n < walkers.length; n++) { const o = walkers[(n + k) % walkers.length];
      if (o === w || o.dying || o.moving || o.act || o.partner || o.pi < o.pn || o.wait < 1 || o.carry || o.bench >= 0 || !okStand(o.node)) continue; if (Math.abs(o.x - w.x) + Math.abs(o.y - w.y) > 14) continue;
      const c = o.node % M % 3, rr = (o.node / M | 0) % 3; let g = -1;
      if (c < 2 && okStand(o.node + 1)) g = o.node + 1; else if (c > 0 && okStand(o.node - 1)) g = o.node - 1; else if (rr < 2 && okStand(o.node + M)) g = o.node + M; else if (rr > 0 && okStand(o.node - M)) g = o.node - M;
      if (g < 0 || g === s) continue;
      if (route(s, g) && setPath(w, s, g)) { w.task = T_CHAT; w.partner = o; o.partner = w; o.wait = Math.max(o.wait, 30); return; } break; } }
  else if (r < .64 && houseD.n && alive > 3) { if (go(w, s, ilPick(houseD), T_HOME)) return; }
  // a stroll: to some place in town, or just somewhere near
  if (dN && Math.random() < .85) { const di = L.role === 'farmer' && farmD.n && Math.random() < .7 ? ilPick(farmD) : irnd(dN); if (dNode[di] !== s && go(w, s, di, T_IDLE)) return; }
  if (!seenN || seen[0] !== s) route(s, -1);
  const m = Math.min(seenN, 260); w.code = 0; w.tFace = irnd(2);
  for (let t = 0; t < 6 && m > 1; t++) { const g = seen[1 + irnd(m - 1)]; if (okStand(g)) { setPath(w, s, g); return; } }
  w.wait = rnd(2, 4);
}
// May a person step onto the carriageway point n now? Not while something is rolling towards it or standing on it.
function clearToCross(w, n) {
  const cx = nodeX(n), cy = nodeY(n);
  for (let i = 0; i < vehicles.length; i++) { const v = vehicles[i]; if (!v.on) continue;
    let dx = cx - v.x, dy = cy - v.y; if (dx * dx + dy * dy < .2) return false;
    if (v.tail && (cx - v.trx) * (cx - v.trx) + (cy - v.try) * (cy - v.try) < .2) return false;
    const f = dx * v.hx + dy * v.hy, l = Math.abs(dx * v.hy - dy * v.hx);
    if (v.sp > .12 ? f > -.3 && f < 1.5 + v.sp * .7 && l < .8 : f > 0 && f < v.hl + .3 && l < .5) return false; }      // rolling this way, or too near to wait for us
  return true;
}
function stepWalker(w, dt) {
  if (w.dying) w.alpha -= dt * 2; else if (w.alpha < 1) w.alpha = Math.min(1, w.alpha + dt * 2);
  if (w.bubT > 0) w.bubT -= dt;
  let left = dt;
  for (let guard = 0; left > 0 && guard < 5; guard++) {
    if (w.moving) { const need = (1 - w.p) * w.slen / w.speed;
      if (need > left) { w.p += left * w.speed / w.slen; w.ph += left * w.speed * w.cad; left = 0; }
      else { left -= need; w.ph += need * w.speed * w.cad; w.node = w.nnode; w.p = 0; w.moving = false; if (w.pi >= w.pn) { arrive(w); left = 0; } } }
    else if (w.pi < w.pn && !w.act) {
      const n = w.path[w.pi], wn = walk[n], d = n - w.node;
      if (!wn || !(d === 1 || d === -1 || d === M || d === -M)) { w.pi = w.pn = 0; w.wait = rnd(.3, 1); release(w); break; }
      if (wn >= 3 && walk[w.node] < 3 && !clearToCross(w, n)) { w.kerb += left; if (w.kerb > 8) { w.kerb = 0; w.pi = w.pn = 0; w.wait = rnd(.5, 2); release(w); } break; }
      w.kerb = 0; w.pi++; w.nnode = n; w.moving = true; w.dir = d === 1 ? 0 : d === M ? 1 : d === -1 ? 2 : 3;
      const c = d === 1 || d === -1 ? w.node % M % 3 : (w.node / M | 0) % 3; w.slen = (d > 0 ? c === 2 : c === 0) ? .18 : .41;
    } else {
      if (w.act) { w.actT += left; w.wait -= left; if (w.wait <= 0) endAct(w); }
      else if (w.wait > 0) w.wait -= left;
      else if (!routed && !w.dying) { routed = true; plan(w); }
      left = 0;
    }
  }
  w.cross = walk[w.node] >= 3 || (w.moving && walk[w.nnode] >= 3);
  if (w.act === A_SIT) w.sitK = Math.min(1, w.sitK + dt * 3); else if (w.sitK > 0) { w.sitK = Math.max(0, w.sitK - dt * 3); if (w.sitK === 0) w.bench = -1; }
  pos(w);
}
// after the town changes: nobody may be left standing in a building or walking into one
function settle() {
  for (let n = walkers.length - 1; n >= 0; n--) { const w = walkers[n];
    if (w.act === A_SIT && (w.bench < 0 || benchWho[w.bench] !== w)) { w.act = A_NONE; w.sitK = 0; w.bench = -1; w.wait = .5; }
    if (!walk[w.node]) { release(w); const f = nearestNode(w.x, w.y); if (f < 0) { walkers.splice(n, 1); continue; } w.node = w.nnode = f; w.p = 0; w.moving = false; w.pi = w.pn = 0; w.act = A_NONE; w.sitK = 0; w.carry = false; w.alpha = 0; w.wait = rnd(.5, 2); }
    else if (w.moving && !walk[w.nnode]) {      // the way ahead has gone: turn back, or step back at once if already over the line
      const k = kind(Math.floor(w.x), Math.floor(w.y)); w.pi = w.pn = 0; release(w);
      if (k === 1 || k === 2) { const a = w.node; w.node = w.nnode; w.nnode = a; w.p = 1 - w.p; w.dir = (w.dir + 2) & 3; } else { w.moving = false; w.p = 0; w.wait = rnd(.3, 1); } }
    pos(w); }
  let alive = 0; for (let n = 0; n < walkers.length; n++) if (!walkers[n].dying) alive++;
  while (alive < wantW && spawnWalker()) alive++;
  for (let n = walkers.length - 1; n >= 0 && alive > wantW; n--) if (!walkers[n].dying) { release(walkers[n]); walkers[n].dying = true; alive--; }
}
const FONT_Z = '800 8px ' + K.FONT, FONT_z = '800 5.5px ' + K.FONT, NOOPT = {};
function glyph(g, name, x, y) {
  if (name === '#heart') { g.fillStyle = A.poppy; g.beginPath(); g.moveTo(x, y + 4.2); g.bezierCurveTo(x - 7.5, y - 1, x - 3.4, y - 6.4, x, y - 2.2); g.bezierCurveTo(x + 3.4, y - 6.4, x + 7.5, y - 1, x, y + 4.2); g.fill(); g.fillStyle = 'rgba(255,255,255,.55)'; g.beginPath(); g.arc(x - 2.2, y - 2, 1, 0, 7); g.fill(); }
  else if (name === '#note') { g.fillStyle = A.violet; g.beginPath(); g.ellipse(x - 1.6, y + 3, 2.5, 1.9, -.4, 0, 7); g.fill(); g.fillRect(x + .1, y - 4.6, 1.3, 7.8); g.beginPath(); g.moveTo(x + .1, y - 4.6); g.quadraticCurveTo(x + 5, y - 4, x + 4.4, y - .2); g.quadraticCurveTo(x + 3.6, y - 2.4, x + .1, y - 2.2); g.fill(); }
  else if (name === '#sun') { g.strokeStyle = A.orange; g.lineWidth = 1.4; g.lineCap = 'round'; g.beginPath(); for (let i = 0; i < 8; i++) { const a = i * PI / 4; g.moveTo(x + Math.cos(a) * 4.2, y + Math.sin(a) * 4.2); g.lineTo(x + Math.cos(a) * 5.8, y + Math.sin(a) * 5.8); } g.stroke(); disc(g, x, y, 3.2, A.sun); }
  else if (name === '#flower') { for (let i = 0; i < 5; i++) { const a = i * TAU / 5 - PI / 2; disc(g, x + Math.cos(a) * 2.9, y + Math.sin(a) * 2.9, 2.2, A.pink); } disc(g, x, y, 1.9, A.sun); }
  else if (name === '#zzz') { g.fillStyle = PAL.roof.sky; g.font = FONT_Z; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('Z', x - 2, y + 1.6); g.font = FONT_z; g.fillText('z', x + 2.8, y - 2.4); }
  else if (name === '#coin') { disc(g, x, y, 4.6, PAL.roof.honey); disc(g, x, y, 3.4, A.sun); g.fillStyle = 'rgba(255,255,255,.6)'; g.fillRect(x - 1.8, y - 2.2, 1.2, 3); }
}
function drawWalker(g, w) {
  const X = (w.x - w.y) * HW, Y = (w.x + w.y) * HH, z = w.bench >= 0 ? benchSZ[w.bench] * w.sitK : 0; let pose = IDLE, f = (T * 1.2 + w.seed | 0) & 1;
  if (w.moving) { pose = w.carry ? CARRY : WALK; f = (w.ph | 0) & 7; }
  else if (w.act === A_WAVE) { pose = WAVE; f = (w.actT * 7 | 0) & 3; }
  else if (w.act === A_TALK) { if (((w.actT / 1.7 | 0) & 1) === w.say) { pose = TALK; f = (w.actT * 4.5 | 0) & 3; } }
  else if (w.act === A_SWEEP) { pose = SWEEP; f = (w.actT * 4.5 | 0) & 3; }
  else if (w.act === A_SIT) { if (w.sitK > .5) pose = SIT; f = (T * .7 + w.seed | 0) & 1; }
  else if (w.act === A_PICK) { pose = PICK; f = Math.min(2, w.actT / .3 | 0); }
  else if (w.act === A_DROP) { pose = PICK; f = 2 - Math.min(2, w.actT / .3 | 0); }
  else if (w.carry) pose = HOLD;
  const a = w.alpha, k = w.look.k; if (a < 1) g.globalAlpha = Math.max(0, a);
  if (w.sitK < .5) { g.fillStyle = SHADOW_FILL; g.beginPath(); g.ellipse(X + 1.8, Y + .7, 5.4 * k, 2.4 * k, 0, 0, 7); g.fill(); }
  if (w.act === A_SWEEP) { const sx = w.dir === 0 ? 1 : -1, u = (w.actT * 1.1) % 1; g.fillStyle = '#fffaeb'; g.globalAlpha = Math.max(0, a) * .5 * (1 - u); g.beginPath(); g.arc(X + sx * (9 + u * 7), Y + 3 - u * 4, 1.4 + u * 2.2, 0, 7); g.arc(X + sx * (7 + u * 4), Y + 5 - u * 2, 1 + u * 1.6, 0, 7); g.fill(); g.globalAlpha = Math.max(0, Math.min(1, a)); }
  const s = personSprite(w.look, w.dir, pose, f); g.drawImage(s.c, X - s.ax, Y - z - s.ay, s.w, s.h);
  if (a < 1) g.globalAlpha = 1;
}
function drawBubble(g, w) {
  const X = (w.x - w.y) * HW, Y = (w.x + w.y) * HH - (w.bench >= 0 ? benchSZ[w.bench] * w.sitK : 0) - 23 * w.look.k - (w.look.hat ? 3 : 0);
  if (w.act === A_TALK) { if (((w.actT / 1.7 | 0) & 1) !== w.say) return; const u = (w.actT / 1.7) % 1, k = Math.min(1, u * 6, (1 - u) * 6), sx = w.dir === 0 || w.dir === 3 ? 1 : -1, x = X + sx * 7, y = Y - 5;
    g.globalAlpha = k * Math.max(0, w.alpha); g.fillStyle = 'rgba(40,24,60,.2)'; K.rr(g, x - 7.5, y - 4, 15, 10, 4.5); g.fill();
    g.fillStyle = PAL.accent.white; K.rr(g, x - 7.5, y - 5, 15, 10, 4.5); g.fill(); g.beginPath(); g.moveTo(x - sx * 4, y + 4); g.lineTo(x - sx * 6.5, y + 8.5); g.lineTo(x - sx * .5, y + 4.6); g.fill();
    for (let i = 0; i < 3; i++) disc(g, x - 3.6 + i * 3.6, y - (((w.actT * 6 | 0) % 3) === i ? 1.2 : 0), 1.15, PAL.roof.slate);
    g.globalAlpha = 1; return; }
  if (w.bubT <= 0) return;
  const k = Math.min(1, w.bubT * 3, (w.bubMax - w.bubT) * 5); if (k <= 0) return; const x = X + 8, y = Y - 9 - k * 2 + Math.sin(T * 3 + w.seed) * .8;
  g.globalAlpha = k * Math.max(0, w.alpha);
  g.fillStyle = 'rgba(40,24,60,.2)'; g.beginPath(); g.arc(x, y + 1.6, 9.4, 0, 7); g.fill();
  g.fillStyle = PAL.accent.white; g.beginPath(); g.arc(x, y, 9.2, 0, 7); g.arc(x - 6.4, y + 9.6, 2.3, 0, 7); g.arc(x - 8, y + 13.6, 1.3, 0, 7); g.fill();
  if (w.bub[0] === '#') glyph(g, w.bub, x, y); else K.icon(g, w.bub, x, y + .5, 11.5);
  g.globalAlpha = 1;
}

// =====================================================================================================================
// VEHICLES: how they look. Chunky toy models built from lit boxes, with real wheels; four headings each.
// A model is described in its own frame: u runs forward along its length, v to its right, both in tiles.
// =====================================================================================================================
const LR = { x: 0, y: 0, w: 0, h: 0 };
function lrect(head, u0, u1, v0, v1) {
  if (head === 0) { LR.x = u0; LR.y = v0; LR.w = u1 - u0; LR.h = v1 - v0; } else if (head === 2) { LR.x = -u1; LR.y = -v1; LR.w = u1 - u0; LR.h = v1 - v0; }
  else if (head === 1) { LR.x = -v1; LR.y = u0; LR.w = v1 - v0; LR.h = u1 - u0; } else { LR.x = v0; LR.y = -u1; LR.w = v1 - v0; LR.h = u1 - u0; }
  return LR;
}
const lpt = (head, u, v) => head === 0 ? { x: u, y: v } : head === 2 ? { x: -u, y: -v } : head === 1 ? { x: -v, y: u } : { x: v, y: -u };      // (only while a sprite is built)
const visSide = head => head === 0 || head === 3 ? 1 : -1;      // which side of a vehicle faces the viewer: 1 its right, -1 its left
// one box of a model. p: {u0, u1, v0, v1, z, up, col, top, tex, side(q, W, H, fwd, shade), front(q, W, H, shade), rear(q, W, H, shade)}
function vbox(g, head, p) {
  const r = lrect(head, p.u0, p.u1, p.v0, p.v1), x = r.x, y = r.y, w = r.w, h = r.h;
  K.box(g, { x, y, w, h, z: p.z, up: p.up, col: p.col, top: p.top, tex: p.tex || 'none', topTex: p.topTex, ao: false, seed: 5 });
  const lf = head === 0 || head === 2 ? p.side : head === 1 ? p.front : p.rear, rf = head === 1 || head === 3 ? p.side : head === 0 ? p.front : p.rear;
  if (lf) K.on(g, 'L', x, y + h, p.z, q => lf(q, w * 32, p.up, head === 0 ? 1 : -1, false));
  if (rf) K.on(g, 'R', x + w, y + h, p.z, q => rf(q, h * 32, p.up, head === 3 ? 1 : -1, true));
}
const TYRE = '#3b3550', TYRE2 = '#2c2740', GLASS = '#bfe9fb', GLASS2 = '#7cc3ea';
function vwheel(g, head, u, v, r, wf, th, hub, near) {
  const sg = v > 0 ? 1 : -1, side = head === 0 || head === 2 ? 'L' : 'R', n = 3;
  for (let i = 0; i <= n; i++) { const vv = near ? v - sg * th * (1 - i / n) : v - sg * th * (i / n), p = lpt(head, u, vv), last = i === n;
    K.on(g, side, p.x, p.y, 0, q => { q.fillStyle = last && near ? TYRE : TYRE2; q.beginPath(); q.arc(0, -r, r, 0, 7); q.fill();
      if (last && near) { disc(q, 0, -r, r * .56, hub); disc(q, 0, -r, r * .2, K.shade(hub, -.35)); q.fillStyle = K.shade(hub, -.4); for (let k = 0; k < 4; k++) { const a = wf * PI / 6 + k * PI / 2; q.beginPath(); q.arc(Math.cos(a) * r * .37, -r + Math.sin(a) * r * .37, r * .1, 0, 7); q.fill(); }
        q.strokeStyle = K.alpha(PAL.light, .3); q.lineWidth = .6; q.beginPath(); q.arc(0, -r, r - .5, PI * 1.05, PI * 1.5); q.stroke(); } }); }
}
const glass = (q, x, y, w, h, shade) => { const gr = q.createLinearGradient(0, y, 0, y + h); gr.addColorStop(0, shade ? K.shade(GLASS, -.14) : GLASS); gr.addColorStop(1, shade ? K.shade(GLASS2, -.14) : GLASS2); K.rr(q, x, y, w, h, Math.min(1.2, h / 3)); q.fillStyle = gr; q.fill();
  q.save(); K.rr(q, x, y, w, h, 1); q.clip(); q.fillStyle = 'rgba(255,255,255,.5)'; q.beginPath(); q.moveTo(x + w * .2, y + h); q.lineTo(x + w * .2 + h * .7, y); q.lineTo(x + w * .2 + h * .7 + 1.3, y); q.lineTo(x + w * .2 + 1.3, y + h); q.fill(); q.restore(); };
const lamps = (q, W, H, col, r, yy) => { for (const x of [1.7, W - 1.7]) { disc(q, x, yy, r + .5, K.alpha(PAL.dark, .35)); disc(q, x, yy, r, col); disc(q, x - .3, yy - .3, r * .4, 'rgba(255,255,255,.8)'); } };
const arch = (q, x, zc, r) => { q.fillStyle = K.alpha(TYRE2, .7); q.beginPath(); q.arc(x, zc, r, PI, TAU); q.fill(); };
const head2 = (q, x, y, skin, hair) => { disc(q, x, y, 1.9, skin); q.fillStyle = hair; q.beginPath(); q.arc(x, y - .2, 2, PI, TAU); q.fill(); };

const CARS = [
  { col: A.poppy, roof: A.white, hub: A.white, stripe: A.white, kind: 0 },
  { col: PAL.roof.teal, roof: PAL.roof.teal, hub: PAL.accent.sun, stripe: null, kind: 1 },
  { col: A.sun, roof: A.white, hub: A.white, stripe: null, kind: 2 },
  { col: A.sky, roof: A.sky, hub: A.white, stripe: A.sun, kind: 0 },
  { col: A.violet, roof: A.white, hub: A.sun, stripe: null, kind: 2 }
];
function drawCar(g, head, wf, sp) {
  const hu = .29, hw = .145, vs = visSide(head), fw = head < 2, c = sp.col, pick = sp.kind === 1;
  const fr = u => (u + hu) / (2 * hu);
  vwheel(g, head, .175, -vs * hw, 3.3, wf, .05, sp.hub, false); vwheel(g, head, -.175, -vs * hw, 3.3, wf, .05, sp.hub, false);
  const bodySide = (q, W, H, fwd, sh) => { const X = f => fwd > 0 ? f * W : (1 - f) * W;
    q.fillStyle = K.alpha(PAL.dark, .2); q.fillRect(0, -1.3, W, 1.3);
    if (sp.stripe) { q.fillStyle = sh ? K.shade(sp.stripe, -.16) : sp.stripe; q.fillRect(0, -H + 2.1, W, 1.1); }
    arch(q, X(fr(.175)), 1.1, 4.3); arch(q, X(fr(-.175)), 1.1, 4.3);
    q.fillStyle = K.alpha(PAL.dark, .28); q.fillRect(X(.36) - .25, -H + .6, .5, H - 2); q.fillRect(X(.62) - .25, -H + .6, .5, H - 2);
    q.fillStyle = K.alpha(PAL.light, .75); q.fillRect(X(.56) - .8, -H + 1.3, 1.6, .6);
    q.fillStyle = A.orange; q.fillRect(X(.97) - .5, -H + 1.2, 1, 1); q.fillStyle = '#ff4b3e'; q.fillRect(X(.02) - .4, -H + 1.2, .9, 1.2); };
  const bumper = (q, W) => { q.fillStyle = '#dfe5ee'; q.fillRect(-.3, -1.9, W + .6, 1.5); q.fillStyle = K.alpha(PAL.dark, .25); q.fillRect(-.3, -.7, W + .6, .5); };
  const front = (q, W, H, f, sh) => { rrect(q, 3, -H + 1.2, W - 6, 2, .8, TYRE); q.fillStyle = K.alpha(PAL.light, .35); q.fillRect(3.4, -H + 2, W - 6.8, .4); lamps(q, W, H, '#fff6c2', 1.25, -H + 2.2); bumper(q, W); rrect(q, W / 2 - 1.6, -1.9, 3.2, 1.3, .3, PAL.trim.cream); };
  const rear = (q, W, H, f, sh) => { q.fillStyle = '#ff4b3e'; q.fillRect(.6, -H + 1.3, 2, 1.5); q.fillRect(W - 2.6, -H + 1.3, 2, 1.5); q.fillStyle = A.orange; q.fillRect(.6, -H + 2.8, 2, .6); q.fillRect(W - 2.6, -H + 2.8, 2, .6); bumper(q, W); rrect(q, W / 2 - 1.7, -H + 1.8, 3.4, 1.5, .3, PAL.trim.cream); };
  const body = { u0: -hu, u1: hu, v0: -hw, v1: hw, z: 2.3, up: pick ? 6.6 : 6.2, col: c, side: bodySide, front, rear };
  const cu0 = pick ? -.03 : sp.kind === 2 ? -.2 : -.23, cu1 = pick ? .16 : sp.kind === 2 ? .12 : .09, cz = body.z + body.up, ch = sp.kind === 2 ? 6.2 : 5.6;
  const cabSide = (q, W, H, fwd, sh) => { const X = f => fwd > 0 ? f * W : (1 - f) * W, a = Math.min(X(.08), X(.92)), b = Math.max(X(.08), X(.92)); glass(q, a, -H + 1, b - a, H - 1.5, sh);
    head2(q, X(pick ? .5 : .68), -2.1, SKIN[1], HAIR[0]); if (!pick) { q.fillStyle = sh ? K.shade(c, -.16) : c; q.fillRect(X(.47) - .6, -H + .8, 1.2, H - 1); } };
  const cabFront = (q, W, H, f, sh) => { glass(q, 1, -H + 1, W - 2, H - 1.6, sh); head2(q, W * .68, -2, SKIN[1], HAIR[0]); };
  const cabRear = (q, W, H, f, sh) => glass(q, 1.4, -H + 1.2, W - 2.8, H - 2.4, sh);
  const cabin = { u0: cu0, u1: cu1, v0: -hw + .018, v1: hw - .018, z: cz, up: ch, col: c, top: sp.roof, side: cabSide, front: cabFront, rear: cabRear };
  vbox(g, head, body);
  const load = () => { if (!pick) return; vbox(g, head, { u0: -.26, u1: -.07, v0: -.1, v1: .1, z: cz, up: 4.2, col: PAL.wall.woodPale, tex: 'crate', topTex: 'crate' });
    for (const [u, v, col] of [[-.21, -.04, A.poppy], [-.14, .03, A.poppy], [-.2, .05, A.lime], [-.12, -.05, A.sun], [-.17, 0, A.poppy]]) { const p = lpt(head, u, v); K.ball(g, p.x, p.y, cz + 5.2, 1.7, col); } };
  if (fw) { load(); vbox(g, head, cabin); } else { vbox(g, head, cabin); load(); }
  if (sp.kind === 0 && sp.stripe) { const r = lrect(head, cu0 + .03, cu1 - .03, -.03, .03); K.top(g, { x: r.x, y: r.y, w: r.w, h: r.h, z: cz + ch + .1, col: sp.stripe, raw: true, rim: false }); }
  vwheel(g, head, .175, vs * (hw + .012), 3.3, wf, .05, sp.hub, true); vwheel(g, head, -.175, vs * (hw + .012), 3.3, wf, .05, sp.hub, true);
}
// our own emblem: a red apple with a leaf
function appleMark(q, x, y, r) { disc(q, x - r * .28, y, r * .78, A.poppy); disc(q, x + r * .28, y, r * .78, K.shade(A.poppy, -.08)); q.fillStyle = PAL.leaf.mid; q.beginPath(); q.ellipse(x + r * .45, y - r * .95, r * .5, r * .24, -.6, 0, 7); q.fill(); q.fillStyle = PAL.trim.wood; q.fillRect(x - .25, y - r * 1.1, .5, r * .5); q.fillStyle = 'rgba(255,255,255,.6)'; q.beginPath(); q.arc(x - r * .5, y - r * .3, r * .2, 0, 7); q.fill(); }
function drawVan(g, head, wf) {
  const hw = .155, vs = visSide(head), fw = head < 2, cream = '#fff3d6', col = PAL.roof.teal, U0 = -.38, U1 = .38, UC = .12, hub = A.sun;
  vwheel(g, head, .22, -vs * hw, 3.5, wf, .05, hub, false); vwheel(g, head, -.22, -vs * hw, 3.5, wf, .05, hub, false);
  const X_ = (fwd, W) => f => fwd > 0 ? f * W : (1 - f) * W;
  const cargoSide = (q, W, H, fwd, sh) => { const X = X_(fwd, W), s = cc => sh ? K.shade(cc, -.16) : cc;
    q.fillStyle = s(col); q.fillRect(0, -5.2, W, 5.2); q.fillStyle = s(A.sun); q.fillRect(0, -6.3, W, 1.1);
    q.fillStyle = K.alpha(PAL.dark, .2); q.fillRect(0, -1.3, W, 1.3); arch(q, X((-.22 - U0) / (UC - U0)), 1.2, 4.5);
    q.fillStyle = K.alpha(PAL.dark, .22); q.fillRect(X(.52) - .25, -H + 1, .5, H - 2.4);
    appleMark(q, X(.3), -H + 5.2, 2.7);
  };
  const cargoRear = (q, W, H, f, sh) => { const s = cc => sh ? K.shade(cc, -.16) : cc; q.fillStyle = s(col); q.fillRect(0, -5.2, W, 5.2); q.fillStyle = s(A.sun); q.fillRect(0, -6.3, W, 1.1);
    q.fillStyle = K.alpha(PAL.dark, .25); q.fillRect(W / 2 - .25, -H + 1.2, .5, H - 2.6); q.strokeStyle = K.alpha(PAL.dark, .22); q.lineWidth = .5; q.strokeRect(1, -H + 1.2, W - 2, H - 2.6);
    q.fillStyle = '#dfe5ee'; q.fillRect(W / 2 - 1.5, -H * .5, 1, 1.6); q.fillRect(W / 2 + .5, -H * .5, 1, 1.6);
    q.fillStyle = '#ff4b3e'; q.fillRect(.5, -4.6, 1.5, 2.2); q.fillRect(W - 2, -4.6, 1.5, 2.2); q.fillStyle = '#dfe5ee'; q.fillRect(-.3, -1.8, W + .6, 1.4); };
  const cabSide = (q, W, H, fwd, sh) => { const X = X_(fwd, W), s = cc => sh ? K.shade(cc, -.16) : cc, a = Math.min(X(.16), X(.86)), b = Math.max(X(.16), X(.86));
    q.fillStyle = K.alpha(PAL.dark, .2); q.fillRect(0, -1.3, W, 1.3); arch(q, X((.22 - UC) / (U1 - UC)), 1.2, 4.5);
    glass(q, a, -H + 1.4, b - a, 5, sh); head2(q, X(.5), -H + 4.4, SKIN[2], HAIR[1]); q.fillStyle = s(A.poppy); q.fillRect(X(.5) - 2, -H + 2, 4, 1);
    q.fillStyle = K.alpha(PAL.light, .75); q.fillRect(X(.3) - .8, -H + 7.6, 1.6, .6); q.fillStyle = A.orange; q.fillRect(X(.96) - .5, -4.6, 1, 1.1); };
  const cabFront = (q, W, H, f, sh) => { glass(q, 1, -H + 1.2, W - 2, 5.2, sh); head2(q, W * .68, -H + 4.6, SKIN[2], HAIR[1]); q.fillStyle = sh ? K.shade(A.poppy, -.16) : A.poppy; q.fillRect(W * .68 - 2, -H + 2.1, 4, 1);
    rrect(q, 3, -4.8, W - 6, 1.8, .7, TYRE); lamps(q, W, H, '#fff6c2', 1.3, -3.8); q.fillStyle = '#dfe5ee'; q.fillRect(-.3, -1.9, W + .6, 1.5); rrect(q, W / 2 - 1.6, -1.9, 3.2, 1.3, .3, PAL.trim.cream); };
  const cargo = { u0: U0, u1: UC, v0: -hw, v1: hw, z: 2.5, up: 15.5, col: cream, top: K.shade(cream, .2), side: cargoSide, rear: cargoRear };
  const cab = { u0: UC, u1: U1, v0: -hw, v1: hw, z: 2.5, up: 12, col, top: K.shade(col, .1), side: cabSide, front: cabFront };
  const rack = () => { vbox(g, head, { u0: -.3, u1: -.1, v0: -.09, v1: .09, z: 18, up: 3.6, col: PAL.wall.woodPale, tex: 'crate', topTex: 'crate' }); vbox(g, head, { u0: -.06, u1: .06, v0: -.07, v1: .07, z: 18, up: 2.8, col: A.poppy, top: K.shade(A.poppy, .2) }); };
  if (fw) { vbox(g, head, cargo); rack(); vbox(g, head, cab); } else { vbox(g, head, cab); vbox(g, head, cargo); rack(); }
  vwheel(g, head, .22, vs * (hw + .012), 3.5, wf, .05, hub, true); vwheel(g, head, -.22, vs * (hw + .012), 3.5, wf, .05, hub, true);
}
function drawTractor(g, head, wf) {
  const vs = visSide(head), fw = head < 2, red = PAL.roof.poppy, hub = A.sun;
  vwheel(g, head, -.11, -vs * .17, 6.2, wf, .075, hub, false); vwheel(g, head, .19, -vs * .14, 3.5, wf, .05, hub, false);
  const hoodSide = (q, W, H, fwd, sh) => { const X = f => fwd > 0 ? f * W : (1 - f) * W; q.fillStyle = K.alpha(PAL.dark, .3); for (let i = 0; i < 3; i++) q.fillRect(X(.45 + i * .14) - .35, -H + 1.6, .7, H - 3.2); q.fillStyle = sh ? K.shade(A.sun, -.16) : A.sun; q.fillRect(0, -H + .2, W, .9); };
  const hoodFront = (q, W, H, f, sh) => { rrect(q, 1, -H + 1.3, W - 2, H - 2.6, .6, TYRE); q.fillStyle = K.alpha(PAL.light, .3); for (let i = 0; i < 3; i++) q.fillRect(1.4, -H + 2 + i * 1.2, W - 2.8, .35); disc(q, .9, -H + 1.1, .9, '#fff6c2'); disc(q, W - .9, -H + 1.1, .9, '#fff6c2'); };
  const hood = { u0: -.02, u1: .27, v0: -.075, v1: .075, z: 4.6, up: 6.6, col: red, side: hoodSide, front: hoodFront };
  const base = { u0: -.22, u1: -.02, v0: -.095, v1: .095, z: 5, up: 4.2, col: red };
  const axle = { u0: .15, u1: .23, v0: -.12, v1: .12, z: 2.6, up: 2, col: PAL.trim.iron };
  const driver = () => { vbox(g, head, { u0: -.17, u1: -.08, v0: -.05, v1: .05, z: 9.2, up: 6.2, col: '#4f74b8' }); const p = lpt(head, -.125, 0); K.ball(g, p.x, p.y, 18.4, 3, SKIN[1]);
    const s = K.pt(p.x, p.y, 20); oval(g, s.x, s.y, 5, 2, PAL.roof.straw); rrect(g, s.x - 2.5, s.y - 3.6, 5, 3.6, 1.6, K.shade(PAL.roof.straw, .2)); const w = lpt(head, .0, 0); K.line(g, [[p.x, p.y, 13], [w.x, w.y, 12]], '#4f74b8', 1.6); const d = lpt(head, .02, 0); K.ball(g, d.x, d.y, 12.2, 1.5, TYRE); };
  const post = (u, v) => { const p = lpt(head, u, v); K.line(g, [[p.x, p.y, 9], [p.x, p.y, 23]], PAL.trim.iron, 1.1); };
  const pipe = () => { const p = lpt(head, .17, -.04); K.line(g, [[p.x, p.y, 11], [p.x, p.y, 18]], PAL.trim.iron, 1.6); K.line(g, [[p.x, p.y, 17.4], [p.x, p.y, 18.6]], TYRE, 2.2); };
  const roof = { u0: -.25, u1: .0, v0: -.115, v1: .115, z: 23, up: 1.8, col: A.sun, top: K.shade(A.sun, .2) };
  const fender = s => vbox(g, head, { u0: -.23, u1: .0, v0: s > 0 ? .09 : -.2, v1: s > 0 ? .2 : -.09, z: 12.6, up: 1.4, col: red });
  if (fw) { vbox(g, head, base); vbox(g, head, axle); vbox(g, head, hood); } else { vbox(g, head, axle); vbox(g, head, hood); vbox(g, head, base); }
  fender(-vs); post(-.23, -vs * .1); post(-.02, -vs * .1);
  if (!fw) pipe(); driver(); if (fw) pipe();
  post(-.23, vs * .1); post(-.02, vs * .1); vbox(g, head, roof);
  vwheel(g, head, .19, vs * .14, 3.5, wf, .05, hub, true); vwheel(g, head, -.11, vs * .17, 6.2, wf, .075, hub, true); fender(vs);
}
function drawTrailer(g, head, wf) {
  const vs = visSide(head), fw = head < 2, wood = PAL.wall.wood;
  vwheel(g, head, -.04, -vs * .15, 3.6, wf, .05, A.sun, false);
  const bar = () => { const a = lpt(head, .2, 0), ax = a.x, ay = a.y, b = lpt(head, .38, 0); K.line(g, [[ax, ay, 5], [b.x, b.y, 5.4]], PAL.trim.iron, 1.5); };
  if (!fw) bar();
  vbox(g, head, { u0: -.24, u1: .22, v0: -.14, v1: .14, z: 4.2, up: 4.6, col: wood, tex: 'plank', top: PAL.wall.woodDark });
  const hay = (u0, u1, z) => { vbox(g, head, { u0, u1, v0: -.115, v1: .115, z, up: 5.6, col: PAL.roof.straw, tex: 'siding', topTex: 'siding' }); };
  const pump = (u, v) => { const p = lpt(head, u, v); K.ball(g, p.x, p.y, 11.2, 2.9, A.orange); const s = K.pt(p.x, p.y, 14.2); g.fillStyle = PAL.leaf.dark; g.fillRect(s.x - .5, s.y - .8, 1, 1.4); };
  if (fw) { hay(-.21, -.01, 8.8); pump(.07, -.05); pump(.14, .05); pump(.06, .07); } else { pump(.14, -.05); pump(.07, .05); pump(.06, -.06); hay(-.21, -.01, 8.8); }
  if (fw) bar();
  vwheel(g, head, -.04, vs * .155, 3.6, wf, .05, A.sun, true);
}
const RIDERS = [{ col: A.poppy, top: A.sky, helm: A.sun, skin: SKIN[0], pants: '#4b5b8c' }, { col: PAL.roof.teal, top: A.pink, helm: A.white, skin: SKIN[3], pants: '#6b4a3a' }];
function drawBike(g, head, f, sp) {
  const side = head === 0 || head === 2 ? 'L' : 'R', fwd = head === 0 || head === 3 ? 1 : -1, ir = TYRE;
  K.on(g, side, 0, 0, 0, q => { q.lineCap = 'round'; q.lineJoin = 'round'; const L = (x0, y0, x1, y1, w, c) => limb(q, x0 * fwd, y0, x1 * fwd, y1, w, c);
    const a = f * PI / 2, cxk = 0, cyk = -4.2, f1x = cxk + Math.cos(a) * 2.2, f1y = cyk + Math.sin(a) * 2.2, f2x = cxk - Math.cos(a) * 2.2, f2y = cyk - Math.sin(a) * 2.2, hipX = -2.2, hipY = -11.4;
    const leg = (fx, fy, c) => { const kx = (hipX + fx) / 2 + 2, ky = (hipY + fy) / 2 - 1; L(hipX, hipY, kx, ky, 2.3, c); L(kx, ky, fx, fy, 2, c); L(fx - .6, fy + .5, fx + 1.2, fy + .5, 1.4, '#5a3d2e'); };
    leg(f2x, f2y, K.shade(sp.pants, -.2));
    for (const x of [-6.2, 6.2]) { q.fillStyle = 'rgba(255,255,255,.3)'; q.strokeStyle = ir; q.lineWidth = 1.3; q.beginPath(); q.arc(x * fwd, -4.2, 3.9, 0, 7); q.fill(); q.stroke(); q.strokeStyle = 'rgba(255,255,255,.6)'; q.lineWidth = .45; q.beginPath(); for (let k = 0; k < 3; k++) { const b = f * PI / 6 * fwd + k * PI / 3; q.moveTo(x * fwd - Math.cos(b) * 3.3, -4.2 - Math.sin(b) * 3.3); q.lineTo(x * fwd + Math.cos(b) * 3.3, -4.2 + Math.sin(b) * 3.3); } q.stroke(); }
    L(-6.2, -4.2, -2.4, -9.6, 1.4, sp.col); L(-2.4, -9.6, 3.6, -9.4, 1.4, sp.col); L(3.6, -9.4, 0, -4.2, 1.4, sp.col); L(0, -4.2, -6.2, -4.2, 1.4, sp.col); L(0, -4.2, -2.4, -9.6, 1.4, sp.col); L(6.2, -4.2, 3.6, -11.2, 1.3, ir);
    L(3.2, -11.4, 5, -11.8, 1.5, ir); L(-3.8, -10.5, -.8, -10.5, 1.8, ir);
    leg(f1x, f1y, sp.pants);
    L(hipX + .4, hipY, 1.8, -16.4, 4.6, sp.top); L(1.6, -16, 4.6, -12, 1.7, sp.top); disc(q, 4.6 * fwd, -12, 1, sp.skin);
    disc(q, 3 * fwd, -19.6, 2.9, sp.skin); q.fillStyle = sp.helm; q.beginPath(); q.arc(3 * fwd, -20, 3.1, PI, TAU); q.fill(); q.fillStyle = K.shade(sp.helm, -.25); q.fillRect(3 * fwd - 3.1, -20.3, 6.2, .8); disc(q, (3 + 1.5) * fwd, -19, .55, '#3b2a2a');
  });
}
const VAN = 0, CAR = 1, BIKE = 2, TRACTOR = 3, TRAILER = 4;
const VDIM = [[.38, .155, 18], [.29, .145, 14], [.2, .03, 14], [.26, .17, 22], [.24, .15, 12]];      // half length, half width, height: for shadows
const vCache = [], sCache = [];
function vehSprite(kind, look, head, wf) {
  const key = ((kind * 8 + look) * 4 + head) * 4 + wf; let s = vCache[key];
  if (!s) s = vCache[key] = K.sprite(0, 0, 30, g => { if (kind === VAN) drawVan(g, head, wf); else if (kind === CAR) drawCar(g, head, wf, CARS[look]); else if (kind === BIKE) drawBike(g, head, wf, RIDERS[look]); else if (kind === TRACTOR) drawTractor(g, head, wf); else drawTrailer(g, head, wf); }, { pad: 24 });
  return s;
}
function vehShadow(kind, head) {
  const key = kind * 4 + head; let s = sCache[key];
  if (!s) { const d = VDIM[kind]; s = sCache[key] = K.sprite(0, 0, 8, g => { const r = lrect(head, -d[0], d[0], -d[1], d[1]); K.shadow(g, { x: r.x, y: r.y, w: r.w, h: r.h, up: d[2] }); }, { pad: 26, outline: false }); }
  return s;
}

// =====================================================================================================================
// VEHICLES: how they drive. A vehicle crosses one road tile at a time along a curve from the edge it enters by to the
// edge it leaves by, on the right-hand side of its direction of travel.
// =====================================================================================================================
const HN = 48, HSTEP = .04, TRAIL = 15;                         // the tractor remembers where it has been, for its trailer
const VSPEC = [{ vmax: 1.2, hl: .38, lane: .17 }, { vmax: 1.45, hl: .29, lane: .17 }, { vmax: .9, hl: .2, lane: .235 }, { vmax: .78, hl: .26, lane: .17 }];
const ROSTER = [[VAN, 0], [CAR, 0], [BIKE, 0], [TRACTOR, 0], [CAR, 1], [CAR, 2], [BIKE, 1], [CAR, 3], [CAR, 0], [BIKE, 0], [CAR, 2], [CAR, 1]];   // the last four only in a town with long roads
const bq = new Int16Array(N);
function mkVeh(r, idx) {
  const sp = VSPEC[r[0]], v = { idx, kind: r[0], look: r[1], on: false, cool: idx * 1.3, ti: 0, din: 0, dout: 0, turn: 0, s: 0, len: 1, b: new Float32Array(8), x: 0, y: 0, hx: 1, hy: 0, head: 0,
    sp: 0, vmax: sp.vmax * rnd(.92, 1.08), hl: sp.hl, lane: sp.lane, tail: r[0] === TRACTOR, alpha: 0, dying: false, wph: 0, bph: rnd(0, 6), stop: 0, wait: 0, pwait: 0, rude: 0, why: 0, goal: -1,
    dist: r[0] === VAN || r[0] === TRACTOR ? new Int16Array(N) : null, hist: new Float32Array(HN * 2), hh: new Uint8Array(HN), hi: 0, acc: 0, trx: 0, try: 0, trh: 0,
    spr: { d: 0, draw: null }, spr2: { d: 0, draw: null } };
  v.spr.draw = g => drawVeh(g, v); v.spr2.draw = g => drawTrail(g, v); return v;
}
const vehicles = ROSTER.map(mkVeh);
function setGoal(v) {
  v.goal = -1; if (!v.dist) return; const list = v.kind === VAN ? vanStops : farmStops; if (!list.n) return;
  let gl = ilPick(list); if (gl === v.ti) gl = ilPick(list); if (gl === v.ti || tk[gl] !== 1) return;
  const ds = v.dist; ds.fill(32767); ds[gl] = 0; let qh = 0, qt = 0; bq[qt++] = gl;
  while (qh < qt) { const c = bq[qh++], m = rmask[c], dd = ds[c] + 1; for (let d = 0; d < 4; d++) if (m >> d & 1) { const n = c + DX[d] + DY[d] * MAP; if (ds[n] > dd) { ds[n] = dd; bq[qt++] = n; } } }
  if (ds[v.ti] < 32767) v.goal = gl;
}
function enter(v, ti, din) {
  const tx = ti % MAP, ty = ti / MAP | 0, m = rmask[ti], back = (din + 2) & 3; let dout = -1;
  if (v.goal >= 0 && v.dist[ti] > 0 && v.dist[ti] < 32767) { let best = 32767; for (let d = 0; d < 4; d++) if ((m >> d & 1) && d !== back) { const dd = v.dist[ti + DX[d] + DY[d] * MAP]; if (dd < best) { best = dd; dout = d; } } }
  if (dout < 0) { let n = 0; for (let d = 0; d < 4; d++) if ((m >> d & 1) && d !== back) { const wg = d === din ? 3 : 1; n += wg; if (Math.random() * n < wg) dout = d; } }
  if (dout < 0 && (m >> back & 1)) dout = back;
  if (dout < 0) return false;
  const turn = (dout - din + 4) & 3, ln = v.lane, cx = tx + .5, cy = ty + .5, b = v.b;       // turn: 0 straight on, 1 right, 3 left, 2 back the way it came
  const k = turn === 0 ? .33 : turn === 1 ? .56 * (.5 - ln) : turn === 3 ? .56 * (.5 + ln) : .62;
  b[0] = cx - .5 * DX[din] - ln * DY[din]; b[1] = cy - .5 * DY[din] + ln * DX[din]; b[6] = cx + .5 * DX[dout] - ln * DY[dout]; b[7] = cy + .5 * DY[dout] + ln * DX[dout];
  b[2] = b[0] + k * DX[din]; b[3] = b[1] + k * DY[din]; b[4] = b[6] - k * DX[dout]; b[5] = b[7] - k * DY[dout];
  v.ti = ti; v.din = din; v.dout = dout; v.turn = turn; v.len = turn === 0 ? 1 : turn === 1 ? PI / 2 * (.5 - ln) : turn === 3 ? PI / 2 * (.5 + ln) : 1.3;
  return true;
}
function vpos(v) {
  const b = v.b, s = v.s, m = 1 - s;
  v.x = m * m * m * b[0] + 3 * m * m * s * b[2] + 3 * m * s * s * b[4] + s * s * s * b[6]; v.y = m * m * m * b[1] + 3 * m * m * s * b[3] + 3 * m * s * s * b[5] + s * s * s * b[7];
  const dx = m * m * (b[2] - b[0]) + 2 * m * s * (b[4] - b[2]) + s * s * (b[6] - b[4]), dy = m * m * (b[3] - b[1]) + 2 * m * s * (b[5] - b[3]) + s * s * (b[7] - b[5]), l = Math.hypot(dx, dy);
  if (l > 1e-4) { v.hx = dx / l; v.hy = dy / l; }
  v.head = v.turn === 0 ? v.din : v.turn === 2 ? (s < .3 ? v.din : s < .7 ? (v.din + 3) & 3 : v.dout) : s < .5 ? v.din : v.dout;
}
function spawnVeh(v) {
  for (let tries = 0; tries < 14; tries++) { const ti = roads[irnd(roadN)], m = rmask[ti]; if (!m) continue;
    let din = irnd(4); if (!(m >> din & 1)) { din = -1; for (let d = 0; d < 4; d++) if (m >> d & 1) din = d; }
    const cx = ti % MAP + .5, cy = (ti / MAP | 0) + .5; if (tries < 9 && view.ok && inView((cx - cy) * HW, (cx + cy) * HH, 50)) continue;      // come in where nobody is looking
    let near = false; for (let n = 0; n < vehicles.length; n++) { const o = vehicles[n]; if (o.on && o !== v && Math.abs(o.x - cx) + Math.abs(o.y - cy) < 1.7) near = true; }
    for (let n = 0; n < walkers.length; n++) { const w = walkers[n]; if ((w.cross || w.kerb > 0) && Math.abs(w.x - cx) + Math.abs(w.y - cy) < 1.5) near = true; } if (near) continue;
    v.goal = -1; if (!enter(v, ti, din)) continue;
    v.s = (m >> ((din + 2) & 3) & 1) ? .15 : .5; v.sp = 0; v.alpha = 0; v.dying = false; v.on = true; v.stop = 0; v.wait = 0; v.acc = 0; vpos(v);
    for (let k = 0; k < HN; k++) { const j = (v.hi - k + HN) % HN; v.hist[j * 2] = v.x - v.hx * HSTEP * k; v.hist[j * 2 + 1] = v.y - v.hy * HSTEP * k; v.hh[j] = v.head; }
    trail(v); setGoal(v); return true; }
  return false;
}
function trail(v) { const j = (v.hi - TRAIL + HN) % HN; v.trx = v.hist[j * 2]; v.try = v.hist[j * 2 + 1]; v.trh = v.hh[j]; }
// Somebody on the carriageway ahead always stops a vehicle. Somebody waiting at the kerb stops it only while it still has
// room to pull up short of them (otherwise it drives on and they wait), and not for ever: after five seconds it moves off.
function peopleAhead(v) {
  for (let n = 0; n < walkers.length; n++) { const w = walkers[n]; if (!(w.cross || (w.kerb > 0 && v.rude <= 0))) continue;
    const dx = w.x - v.x, dy = w.y - v.y, f = dx * v.hx + dy * v.hy; if (f < (w.cross ? 0 : v.hl + .3) || f > v.hl + (w.cross ? .6 : .8) + v.sp * .5) continue;
    if (Math.abs(dx * v.hy - dy * v.hx) < (w.cross ? .36 : .62)) return true; }
  return false;
}
let why = 0;      // why the vehicle being stepped is held up: 1 a person, else a kind (16 behind, 32 behind a trailer, 48 junction busy, 64 giving way, 80 no room) + the other vehicle's number
function vehAhead(v, nt) {
  const junction = v.wait < 6 && v.s > .5 && tk[nt] === 1 && (rdeg[nt] >= 3 || rdeg[nt] === 1);      // a junction, or a dead end where one turns round: one at a time
  for (let n = 0; n < vehicles.length; n++) { const o = vehicles[n]; if (o === v || !o.on) continue;
    const need = v.hl + o.hl + .14 + v.sp * .3, facing = v.hx * o.hx + v.hy * o.hy > -.3;
    let dx = o.x - v.x, dy = o.y - v.y, f = dx * v.hx + dy * v.hy;
    if (facing && f > 0 && f < need && Math.abs(dx * v.hy - dy * v.hx) < .2) { why = 16 + n; return true; }
    if (o.tail) { dx = o.trx - v.x; dy = o.try - v.y; f = dx * v.hx + dy * v.hy; if (facing && f > 0 && f < need && Math.abs(dx * v.hy - dy * v.hx) < .2) { why = 32 + n; return true; } }
    if (junction) { if (o.ti === nt) { why = 48 + n; return true; } if (o.tail && (Math.floor(o.try) * MAP + Math.floor(o.trx)) === nt) { why = 48 + n; return true; }
      if (n < v.idx && o.s > .5 && o.ti + DX[o.dout] + DY[o.dout] * MAP === nt) { why = 64 + n; return true; } }
    if (o.ti === nt && o.din === v.dout && v.s > .55 && o.s * o.len + (1 - v.s) * v.len < need + (o.tail ? .6 : 0)) { why = 80 + n; return true; }      // room behind the one in front
  }
  return false;
}
function stepVeh(v, dt) {
  if (v.dying) { v.alpha -= dt * 2.5; v.sp = 0; if (v.alpha <= 0) { v.on = false; v.dying = false; v.cool = rnd(1, 3); } return; } else if (v.alpha < 1) v.alpha = Math.min(1, v.alpha + dt * 2);
  const nt = v.ti + DX[v.dout] + DY[v.dout] * MAP; let want = v.vmax;
  if (v.turn === 2) want *= .42; else if (v.turn) want *= .6; else if (rdeg[v.ti] >= 3 || (v.s > .4 && tk[nt] === 1 && rdeg[nt] >= 3)) want *= .7;
  if (v.goal === v.ti) want = Math.min(want, .55);
  if (v.stop > 0) { want = 0; if (v.sp < .03) { v.stop -= dt; if (v.stop <= 0) { v.stop = 0; setGoal(v); } } }
  why = 0; const pb = peopleAhead(v), vb = !pb && vehAhead(v, nt); v.why = pb ? 1 : why;
  if (v.rude > 0) v.rude -= dt; if (pb) { v.pwait += dt; if (v.pwait > 5) { v.pwait = 0; v.rude = 3; } } else if (v.pwait > 0) v.pwait = Math.max(0, v.pwait - dt);
  if (vb) v.wait += dt; else if (v.wait > 0) v.wait = Math.max(0, v.wait - dt * 3);
  if (pb || vb) want = 0;
  if (want > v.sp) v.sp = Math.min(want, v.sp + 1.3 * dt); else v.sp = Math.max(want, v.sp - (pb || vb ? 6 : 2.4) * dt);
  const s0 = v.s, step = v.sp * dt; v.s += step / v.len;
  if (v.goal === v.ti && s0 < .5 && v.s >= .5) { v.goal = -1; v.stop = rnd(3, 5.5); }
  if (v.s >= 1) { const over = (v.s - 1) * v.len; if (tk[nt] !== 1 || !enter(v, nt, v.dout)) { v.s = 1; v.dying = true; } else v.s = Math.min(.9, over / v.len); }
  vpos(v);
  v.wph += step * 9; v.bph += dt * (3 + v.sp * 7);
  v.acc += step; while (v.acc >= HSTEP) { v.acc -= HSTEP; v.hi = (v.hi + 1) % HN; v.hist[v.hi * 2] = v.x; v.hist[v.hi * 2 + 1] = v.y; v.hh[v.hi] = v.head; }
  if (v.tail) trail(v);
}
function drawVeh(g, v) {
  const X = (v.x - v.y) * HW, Y = (v.x + v.y) * HH, a = v.alpha; if (a < 1) g.globalAlpha = Math.max(0, a);
  const sh = vehShadow(v.kind, v.head); g.drawImage(sh.c, X - sh.ax, Y - sh.ay, sh.w, sh.h);
  const mv = Math.min(1, v.sp * 1.4), bob = Math.abs(Math.sin(v.bph)) * (v.kind === BIKE ? .3 : .35 + .75 * mv);
  const s = vehSprite(v.kind, v.look, v.head, v.kind === BIKE ? (v.wph * .5 | 0) & 3 : (v.wph | 0) % 3); g.drawImage(s.c, X - s.ax, Y - s.ay - bob, s.w, s.h);
  if (v.kind === TRACTOR) { const px = v.x + v.hx * .17 + v.hy * .04, py = v.y + v.hy * .17 - v.hx * .04, PX = (px - py) * HW, PY = (px + py) * HH - 19 - bob; g.fillStyle = '#fffdf5';
      for (let i = 0; i < 3; i++) { const u = (T * .9 + i / 3) % 1; g.globalAlpha = Math.max(0, a) * .55 * (1 - u); g.beginPath(); g.arc(PX + u * u * 7 - v.hx * u * 6, PY - u * 13, 1.4 + u * 2.6, 0, 7); g.fill(); } g.globalAlpha = Math.max(0, Math.min(1, a)); }
  if (v.kind === VAN && v.stop > 0 && v.sp < .03) { const k = Math.min(1, v.stop * 3); g.globalAlpha = Math.max(0, a) * k; K.bubble(g, X, Y - 40 + Math.sin(T * 3) * 1.5, 8, '📦', NOOPT); }
  g.globalAlpha = 1;
}
function drawTrail(g, v) {
  const X = (v.trx - v.try) * HW, Y = (v.trx + v.try) * HH, a = v.alpha; if (a < 1) g.globalAlpha = Math.max(0, a);
  const sh = vehShadow(TRAILER, v.trh); g.drawImage(sh.c, X - sh.ax, Y - sh.ay, sh.w, sh.h);
  const s = vehSprite(TRAILER, 0, v.trh, (v.wph | 0) % 3); g.drawImage(s.c, X - s.ax, Y - s.ay - Math.abs(Math.sin(v.bph + 1.3)) * (.3 + .8 * Math.min(1, v.sp * 1.4)), s.w, s.h);
  if (a < 1) g.globalAlpha = 1;
}
function syncVehicles(dt) {
  for (let i = 0; i < vehicles.length; i++) { const v = vehicles[i], should = i < wantV && roadN >= 4 && (v.kind !== TRACTOR || hasFields);
    if (should && !v.on) { v.cool -= dt; if (v.cool <= 0 && !spawnVeh(v)) v.cool = 1.5; } else if (!should && v.on && !v.dying) v.dying = true;
    if (v.on) stepVeh(v, dt); }
}

// =====================================================================================================================
// THE RIVER: boats that drift along the middle of each open stretch, duck families near the banks, a leaping fish.
// =====================================================================================================================
const RPMAX = 420, RMAXR = 6, RP = new Float32Array(RPMAX * 2), reachA = new Int16Array(RMAXR), reachN = new Int16Array(RMAXR), reachW = new Uint8Array(RMAXR); let reachCount = 0, rpN = 0, riverSig = -1;
const wdt = new Uint8Array(N), comp = new Int16Array(N), bd = new Int16Array(N), bp = new Int16Array(N), bv = new Int32Array(N), pondT = IL(600); let bstamp = 0;
function bfsFar(start, c) {
  let qh = 0, qt = 0, far = start; bstamp++; bd[start] = 0; bp[start] = -1; bv[start] = bstamp; bq[qt++] = start; comp[start] = c;
  while (qh < qt) { const i = bq[qh++], x = i % MAP, y = i / MAP | 0; far = i;
    for (let d = 0; d < 4; d++) { const nx = x + DX[d], ny = y + DY[d]; if (nx < 0 || ny < 0 || nx >= MAP || ny >= MAP) continue; const n = ny * MAP + nx; if ((comp[n] === -1 || comp[n] === c) && bv[n] !== bstamp) { comp[n] = c; bv[n] = bstamp; bd[n] = bd[i] + 1; bp[n] = i; bq[qt++] = n; } } }
  return far;
}
// Open water in a line through tile (x, y): along y when ay, else along x. Sets runA (first tile) and runB (one past the last).
let runA = 0, runB = 0;
function waterRun(x, y, ay) { let a = ay ? y : x, b = a + 1; if (ay) { while (a > 0 && tk[(a - 1) * MAP + x] === 3) a--; while (b < MAP && tk[b * MAP + x] === 3) b++; } else { while (a > 0 && tk[y * MAP + a - 1] === 3) a--; while (b < MAP && tk[y * MAP + b] === 3) b++; } runA = a; runB = b; }
function buildRiver() {
  reachCount = 0; rpN = 0; pondT.n = 0; wdt.fill(0); comp.fill(0);
  let qh = 0, qt = 0, sg = waterN * 31;
  for (let n = 0; n < waterN; n++) { const i = waters[n], x = i % MAP, y = i / MAP | 0; let edge = false, bridge = false;
    for (let d = 0; d < 4; d++) { const nx = x + DX[d], ny = y + DY[d]; if (nx < 0 || ny < 0 || nx >= MAP || ny >= MAP) continue; const k = tk[ny * MAP + nx]; if (k !== 3) edge = true; if (k === 1) bridge = true; }
    if (edge) { wdt[i] = 1; bq[qt++] = i; } if (nearLand[i]) { ilPush(pondT, i); if (!bridge) comp[i] = -1; } }
  while (qh < qt) { const i = bq[qh++], x = i % MAP, y = i / MAP | 0; for (let d = 0; d < 4; d++) { const nx = x + DX[d], ny = y + DY[d]; if (nx < 0 || ny < 0 || nx >= MAP || ny >= MAP) continue; const n = ny * MAP + nx; if (tk[n] === 3 && !wdt[n]) { wdt[n] = wdt[i] + 1; bq[qt++] = n; } } }
  // each stretch of open water between bridges: its longest way through, pulled to the middle of the stream and smoothed
  let c = 0;
  for (let n = 0; n < waterN && reachCount < RMAXR; n++) { const i = waters[n]; if (comp[i] !== -1) continue; c++;
    const a = bfsFar(i, c), b = bfsFar(a, c), len = bd[b] + 1; if (len < 6 || rpN + len > RPMAX) continue;
    const a0 = rpN; let wmin = 99, lx = -9, ly = -9;
    for (let t = b; t >= 0; t = bp[t]) { const x = t % MAP, y = t / MAP | 0; sg = (sg * 31 + t) | 0;
      waterRun(x, y, false); const xa = runA, xb = runB; waterRun(x, y, true); const acrossY = runB - runA <= xb - xa;      // the stream is narrower across than along
      const wd = acrossY ? runB - runA : xb - xa, px = acrossY ? x + .5 : (xa + xb) / 2, py = acrossY ? (runA + runB) / 2 : y + .5;
      if (Math.abs(px - lx) + Math.abs(py - ly) < .45) continue; if (wd < wmin) wmin = wd; RP[rpN * 2] = lx = px; RP[rpN * 2 + 1] = ly = py; rpN++; }
    for (let pass = 0; pass < 2; pass++) { let px = RP[a0 * 2], py = RP[a0 * 2 + 1]; for (let k = a0 + 1; k < rpN - 1; k++) { const x = RP[k * 2], y = RP[k * 2 + 1]; RP[k * 2] = (px + 2 * x + RP[k * 2 + 2]) / 4; RP[k * 2 + 1] = (py + 2 * y + RP[k * 2 + 3]) / 4; px = x; py = y; } }
    if (rpN - a0 < 6) { rpN = a0; continue; }
    reachA[reachCount] = a0; reachN[reachCount] = rpN - a0; reachW[reachCount] = wmin; reachCount++; }
  if (sg !== riverSig) { riverSig = sg; placeRiverLife(); }
}
const ROW = 0, SAIL = 1;
function mkBoat(kind) { const b = { kind, on: false, r: 0, u: 0, dirn: 1, sp: 0, vmax: kind === ROW ? .34 : .46, head: 0, x: 0, y: 0, hx: 1, hy: 0, pause: 0, off: 0, idle: 0, alpha: 0, ph: rnd(0, 6), row: 0, spr: { d: 0, draw: null } }; b.spr.draw = g => drawBoat(g, b); return b; }
const boats = [mkBoat(ROW), mkBoat(SAIL)];
const DH = 40;
function mkDucks(kind) { const d = { on: false, kind, n: 2 + kind, ti: 0, nt: 0, p: 0, din: 0, sp: .2, pause: 0, x: 0, y: 0, ox: 0, oy: 0, head: 0, hist: new Float32Array(DH * 2), hh: new Uint8Array(DH), hi: 0, acc: 0, mx: new Float32Array(4), my: new Float32Array(4), mh: new Uint8Array(4), sprs: [] };
  for (let k = 0; k < 4; k++) { const s = { d: 0, draw: null }; s.draw = g => drawDuck(g, d, k); d.sprs.push(s); } return d; }
const ducks = [mkDucks(0), mkDucks(1)];
// The rowing boat takes the longest stretch; the sailing boat the next one, or the far end of the same if it is long.
function placeBoat(b) {
  let r0 = -1, r1 = -1; for (let r = 0; r < reachCount; r++) { if (r0 < 0 || reachN[r] > reachN[r0]) { r1 = r0; r0 = r; } else if (r1 < 0 || reachN[r] > reachN[r1]) r1 = r; }
  const r = b.kind === ROW ? r0 : r1 >= 0 && reachN[r1] >= 8 ? r1 : r0 >= 0 && reachN[r0] >= 16 ? r0 : -1; b.on = r >= 0; b.idle = 0; if (!b.on) return;
  const n = reachN[r]; b.r = r; b.u = b.kind === SAIL && r === r0 && boats[0].on ? (boats[0].u + n / 2) % (n - 2) + 1 : rnd(1, n - 2); b.dirn = b.kind === ROW ? 1 : -1; b.off = reachW[r] >= 2 ? .27 : 0; b.sp = 0; b.pause = 0; b.alpha = 0; boatPos(b, 9);
  if (tk[Math.floor(b.y) * MAP + Math.floor(b.x)] !== 3) b.on = false;
}
function placeRiverLife() {
  placeBoat(boats[0]); placeBoat(boats[1]);
  for (let k = 0; k < ducks.length; k++) { const d = ducks[k]; d.on = false; if (pondT.n < 4 + k * 10) continue;
    for (let t = 0; t < 30; t++) { const i = ilPick(pondT); if (wdt[i] > 2 || tk[i] !== 3) continue; d.on = true; d.ti = d.nt = i; d.p = 0; d.pause = rnd(0, 2); d.ox = rnd(-.18, .18); d.oy = rnd(-.18, .18); d.x = i % MAP + .5 + d.ox; d.y = (i / MAP | 0) + .5 + d.oy;
      for (let j = 0; j < DH; j++) { d.hist[j * 2] = d.x; d.hist[j * 2 + 1] = d.y; d.hh[j] = 0; } for (let m = 0; m < 4; m++) { d.mx[m] = d.x; d.my[m] = d.y; } break; } }
}
function boatPos(b, k) {
  const a = reachA[b.r], n = reachN[b.r], i = clamp(b.u | 0, 0, n - 2), f = b.u - i, j = (a + i) * 2, x0 = RP[j], y0 = RP[j + 1], x1 = RP[j + 2], y1 = RP[j + 3];
  let tx = x1 - x0, ty = y1 - y0; const l = Math.hypot(tx, ty) || 1; tx = tx / l * b.dirn; ty = ty / l * b.dirn;
  b.hx += (tx - b.hx) * Math.min(1, k); b.hy += (ty - b.hy) * Math.min(1, k);
  const hl = Math.hypot(b.hx, b.hy) || 1; b.x = x0 + (x1 - x0) * f - b.hy / hl * b.off; b.y = y0 + (y1 - y0) * f + b.hx / hl * b.off;
  const ax = Math.abs(b.hx), ay = Math.abs(b.hy), alongX = (b.head & 1) === 0 ? ay < ax * 1.3 : ax > ay * 1.3; b.head = alongX ? (b.hx >= 0 ? 0 : 2) : (b.hy >= 0 ? 1 : 3);
}
function stepBoat(b, dt) {
  if (!b.on) { if (reachCount && (b.idle += dt) > 5) placeBoat(b); return; } const n = reachN[b.r]; if (b.alpha < 1) b.alpha = Math.min(1, b.alpha + dt * 1.5);
  if (b.pause > 0) { b.pause -= dt; b.sp = Math.max(0, b.sp - dt * .4); if (b.pause <= 0) b.dirn = -b.dirn; }
  else { const end = (b.dirn > 0 ? n - 1 - b.u : b.u) - Math.min(1, n * .1), want = b.vmax * clamp(end / 1.6, .12, 1); b.sp += clamp(want - b.sp, -dt * .4, dt * .25); b.u += b.dirn * b.sp * dt; const mg = Math.min(1, n * .1); if (b.u >= n - 1 - mg || b.u <= mg) { b.u = clamp(b.u, mg, n - 1 - mg); b.pause = rnd(1.5, 3.5); } }
  b.ph += dt; b.row += dt * (.6 + b.sp * 3.2); boatPos(b, dt * 1.6);
  if (tk[Math.floor(b.y) * MAP + Math.floor(b.x)] !== 3) { b.off = 0; boatPos(b, 0); if (tk[Math.floor(b.y) * MAP + Math.floor(b.x)] !== 3) b.on = false; }      // never over a bank or a bridge
}
function stepDucks(d, dt) {
  if (!d.on) return;
  if (d.pause > 0) d.pause -= dt;
  else { d.p += d.sp * dt;
    if (d.ti === d.nt || d.p >= 1) { if (d.ti !== d.nt) { d.ti = d.nt; d.p = 0; if (Math.random() < .3) d.pause = rnd(1.5, 4); }
      const x = d.ti % MAP, y = d.ti / MAP | 0; let pick = -1, cnt = 0;
      for (let pass = 0; pass < 2 && pick < 0; pass++) for (let dd = 0; dd < 4; dd++) { if (!pass && dd === ((d.din + 2) & 3)) continue; const nx = x + DX[dd], ny = y + DY[dd]; if (nx < 0 || ny < 0 || nx >= MAP || ny >= MAP) continue; const n = ny * MAP + nx; if (tk[n] !== 3 || !nearLand[n] || (!pass && wdt[n] > 2)) continue; cnt++; if (Math.random() * cnt < 1) pick = dd; }
      if (pick < 0) { d.pause = 2; } else { d.din = pick; d.nt = d.ti + DX[pick] + DY[pick] * MAP; d.head = pick; } } }
  const ax = d.ti % MAP + .5, ay = (d.ti / MAP | 0) + .5, bx = d.nt % MAP + .5, by = (d.nt / MAP | 0) + .5, px = d.x, py = d.y;
  d.x = ax + (bx - ax) * d.p + d.ox; d.y = ay + (by - ay) * d.p + d.oy;
  d.acc += Math.abs(d.x - px) + Math.abs(d.y - py); while (d.acc >= .05) { d.acc -= .05; d.hi = (d.hi + 1) % DH; d.hist[d.hi * 2] = d.x; d.hist[d.hi * 2 + 1] = d.y; d.hh[d.hi] = d.head; }
  d.mx[0] = d.x; d.my[0] = d.y; d.mh[0] = d.head;
  for (let m = 1; m <= d.n; m++) { const j = (d.hi - m * 6 + 1 + DH * 2) % DH; d.mx[m] += (d.hist[j * 2] - d.mx[m]) * Math.min(1, dt * 4); d.my[m] += (d.hist[j * 2 + 1] - d.my[m]) * Math.min(1, dt * 4); d.mh[m] = d.hh[j]; }
}
// ---- boat and duck art ----
const HULL = [[-1, -.78], [-.35, -1], [.45, -.84], [1, 0], [.45, .84], [-.35, 1], [-1, .78]];
function drawHull(g, head, hl, hw, up, outer, inner, band, contents, deck) {
  const n = HULL.length, top = [], low = [];
  for (let i = 0; i < n; i++) { const a = lpt(head, HULL[i][0] * hl, HULL[i][1] * hw), b = lpt(head, HULL[i][0] * hl * .84, HULL[i][1] * hw * .72); top.push([a.x, a.y, up]); low.push([b.x, b.y, 0]); }
  K.face(g, low.map(p => [p[0], p[1], .9]), K.shade(inner, -.25));
  const seg = near => { for (let i = 0; i < n; i++) { const j = (i + 1) % n, mx = top[i][0] + top[j][0], my = top[i][1] + top[j][1], isNear = mx + my > 0; if (isNear !== near) continue;
      if (!near) { K.face(g, [low[i], low[j], top[j], top[i]], K.shade(inner, mx > my ? -.05 : -.2)); continue; }
      const c = K.shade(outer, mx > my ? -.2 : .02); K.face(g, [low[i], low[j], top[j], top[i]], c);
      const f = .62, m0 = [low[i][0] + (top[i][0] - low[i][0]) * f, low[i][1] + (top[i][1] - low[i][1]) * f, up * f], m1 = [low[j][0] + (top[j][0] - low[j][0]) * f, low[j][1] + (top[j][1] - low[j][1]) * f, up * f];
      K.face(g, [m0, m1, top[j], top[i]], K.shade(band, mx > my ? -.2 : 0)); } };
  seg(false); if (deck) K.face(g, top, deck); if (contents) contents(); seg(true);
  g.lineJoin = 'round'; K.line(g, top.concat([top[0]]), K.shade(PAL.wall.woodPale, .1), 1);
}
function drawRowboat(g, head, f) {
  const hl = .3, hw = .125, vs = visSide(head), s = [-1, 0, 1, 0][f], lift = [0, 4.5, 0, 0][f];
  const oar = side => { const a = lpt(head, .0, side * hw), b = lpt(head, -s * .2, side * (hw + .3)); K.line(g, [[a.x, a.y, 5], [b.x, b.y, .6 + lift]], PAL.wall.woodDark, 1.1); const c = lpt(head, -s * .22, side * (hw + .34)); K.line(g, [[b.x, b.y, .6 + lift], [c.x, c.y, .4 + lift]], PAL.trim.cream, 2.2); };
  oar(-vs);
  drawHull(g, head, hl, hw, 4.6, A.white, PAL.wall.wood, A.poppy, () => {
    const a = lpt(head, -.02, -hw * .9), b = lpt(head, -.02, hw * .9); K.line(g, [[a.x, a.y, 3.4], [b.x, b.y, 3.4]], PAL.wall.woodPale, 2);
    const p = lpt(head, .02, 0), s2 = K.pt(p.x, p.y, 3.6); g.save(); g.translate(s2.x, s2.y); g.scale(.92, .92); drawPerson(g, LOOKS[8], (head + 2) & 3, SIT, 0); g.restore();
    const c = lpt(head, -.2, 0); miniCrate(g, K.pt(c.x, c.y, 2).x, K.pt(c.x, c.y, 2).y, 2.6);
  });
  oar(vs);
}
function drawSailboat(g, head) {
  const hl = .44, hw = .165, up = 5.6, fw = head < 2, sail = '#fffaf0';
  const tri = (pts, col) => K.face(g, pts.map(p => { const q = lpt(head, p[0], p[1]); return [q.x, q.y, p[2]]; }), col);
  const rig = () => { const m = lpt(head, .06, 0); K.line(g, [[m.x, m.y, up], [m.x, m.y, 40]], PAL.trim.wood, 1.5);
    tri([[.04, .0, 38], [.04, .0, up + 5], [-.2, .05, up + 5.5], [-.36, 0, up + 6]], sail); tri([[.04, 0, 26], [.04, 0, 21], [-.19, .03, 15.6], [-.15, .03, 20.2]], A.poppy);
    tri([[.09, 0, 35], [.09, 0, up + 4], [.26, -.04, up + 3.4], [.39, 0, up + 3]], K.shade(sail, -.1));
    const b = lpt(head, -.36, 0); K.line(g, [[m.x, m.y, up + 5], [b.x, b.y, up + 6]], PAL.trim.wood, 1.1); };
  drawHull(g, head, hl, hw, up, PAL.roof.sky, PAL.wall.wood, A.white, () => {
    const cabin = () => vbox(g, head, { u0: -.02, u1: .2, v0: -.075, v1: .075, z: up, up: 4.4, col: PAL.wall.boardWhite, top: PAL.roof.terracotta, side: (q, W, H) => { disc(q, W * .3, -H * .5, 1.2, GLASS2); disc(q, W * .7, -H * .5, 1.2, GLASS2); } });
    const crew = () => { const p = lpt(head, -.3, 0), s = K.pt(p.x, p.y, up - 4.2); g.save(); g.translate(s.x, s.y); g.scale(.86, .86); g.beginPath(); g.rect(-9, -32, 18, 26.6); g.clip(); drawPerson(g, SAILOR, head, IDLE, 0); g.restore(); };
    if (fw) { crew(); rig(); cabin(); } else { cabin(); rig(); crew(); }
  }, K.shade(PAL.wall.woodPale, .12));
}
const SAILOR = Object.assign({}, LOOKS[6], { skin: SKIN[1], hair: HAIR[4], hs: 0, top: '#fffdf5', hat: 2, hatC: '#3d5fa8', beard: HAIR[4], prop: 0, apron: null, bib: null, skirt: null, k: 1 });
const bCache = [];
function boatSprite(kind, head, f) { const key = (kind * 4 + head) * 4 + f; let s = bCache[key]; if (!s) s = bCache[key] = K.sprite(0, 0, 44, g => kind === ROW ? drawRowboat(g, head, f) : drawSailboat(g, head), { pad: 26 }); return s; }
function drawBoat(g, b) {
  const X = (b.x - b.y) * HW, Y = (b.x + b.y) * HH, hl = b.kind === ROW ? .3 : .44, hn = Math.hypot(b.hx, b.hy) || 1, hx = b.hx / hn, hy = b.hy / hn, k = Math.min(1, b.sp / b.vmax);
  // the wake: foam lines that open out behind the stern, and rings left on the water
  g.lineCap = 'round'; g.strokeStyle = PAL.ground.foam; g.fillStyle = PAL.ground.foam;
  const al = b.alpha;
  for (let s = -1; s <= 1; s += 2) { g.globalAlpha = (.2 + .5 * k) * al; g.lineWidth = 1.2; g.beginPath();
    const ax = b.x + hx * hl * .5 - hy * .1 * s, ay = b.y + hy * hl * .5 + hx * .1 * s, bx = b.x - hx * (hl + .1) - hy * .2 * s, by = b.y - hy * (hl + .1) + hx * .2 * s, cx = b.x - hx * (hl + .55 + k * .3) - hy * .36 * s, cy = b.y - hy * (hl + .55 + k * .3) + hx * .36 * s;
    g.moveTo((ax - ay) * HW, (ax + ay) * HH); g.quadraticCurveTo((bx - by) * HW, (bx + by) * HH, (cx - cy) * HW, (cx + cy) * HH); g.stroke(); }
  for (let i = 0; i < 3; i++) { const u = (T * .5 + i / 3) % 1, d = hl + .15 + u * (.6 + k * .5), px = b.x - hx * d, py = b.y - hy * d; g.globalAlpha = (.15 + .4 * k) * (1 - u) * al; g.lineWidth = 1; g.beginPath(); g.ellipse((px - py) * HW, (px + py) * HH, 3 + u * 7, 1.5 + u * 3.5, 0, 0, 7); g.stroke(); }
  g.globalAlpha = .28 * al; g.fillStyle = PAL.shadow; g.beginPath(); g.ellipse(X + 4, Y + 2, hl * 40, hl * 17, (b.head & 1) ? -.46 : .46, 0, 7); g.fill();
  g.globalAlpha = al;
  const s = boatSprite(b.kind, b.head, b.kind === ROW ? (b.row | 0) & 3 : 0), bob = Math.sin(b.ph * 1.8) * .7; g.drawImage(s.c, X - s.ax, Y - s.ay + bob, s.w, s.h);
  if (b.kind === SAIL) { const mx = DX[b.head] * .06, my = DY[b.head] * .06, fx = X + (mx - my) * HW, fy = Y + (mx + my) * HH - 40 + bob; g.fillStyle = A.poppy; g.beginPath(); g.moveTo(fx, fy - 4); for (let i = 1; i <= 4; i++) g.lineTo(fx + i * 2.4, fy - 4 + Math.sin(T * 6 - i) * 1.1 * i / 4 + i * .35); for (let i = 4; i >= 1; i--) g.lineTo(fx + i * 2.4, fy - 1 + Math.sin(T * 6 - i) * 1.1 * i / 4 - i * .35); g.lineTo(fx, fy); g.fill(); }
  g.globalAlpha = 1;
}
function drawDuckArt(g, kind, dir, f) {      // kind: 0 brown duck with a green head, 1 white duck, 2 duckling
  const front = dir < 2, sx = dir === 0 || dir === 3 ? 1 : -1, tx = sx * .9, ty = front ? .45 : -.45, k = kind === 2 ? .62 : 1;
  const body = kind === 0 ? '#a8774a' : kind === 1 ? '#fffdf5' : '#ffe066', hd = kind === 0 ? PAL.leaf.pine : body, wing = kind === 0 ? '#8a5c36' : kind === 1 ? '#ece6d8' : '#f6c84a';
  g.save(); g.scale(k, k);
  const dab = f === 1;
  g.fillStyle = K.shade(body, -.1); g.beginPath(); g.moveTo(-tx * 3.6, -2.2 - ty * 1.6); g.lineTo(-tx * 6.4, -5 - ty * 2.6 - (dab ? 2.4 : 0)); g.lineTo(-tx * 2.2, -4 - ty); g.fill();
  oval(g, 0, -2.4, 4.9, 3.1, body); g.fillStyle = wing; g.beginPath(); g.ellipse(-tx * .9, -2.9, 3.2, 1.9, sx * (front ? .25 : -.25), 0, 7); g.fill();
  g.fillStyle = K.alpha(PAL.dark, .14); g.beginPath(); g.ellipse(1.2, -1.6, 3.6, 2.2, 0, -.6, 1.6); g.fill();
  const hx = tx * 3.5, hy = dab ? -1.6 + ty * 2 : -6.2 + ty * 1.3;
  if (!dab) { limb(g, tx * 2.4, -3.4 + ty, hx, hy + 1, 2.2, kind === 0 ? '#fffdf5' : body); }
  if (front && !dab) oval(g, hx + tx * 2.3, hy + .7 + ty * .6, 1.6, .9, A.orange);
  disc(g, hx, hy, 2.25, hd);
  if (!front && !dab) oval(g, hx + tx * 1.9, hy - .2, 1.3, .8, K.shade(A.orange, -.1));
  if (front && !dab) disc(g, hx + tx * .9 + .3, hy - .5, .5, '#2c2740');
  g.restore();
}
const dCache = [];
function duckSprite(kind, dir, f) { const key = (kind * 4 + dir) * 2 + f; let s = dCache[key]; if (!s) s = dCache[key] = K.sprite(0, 0, 12, g => drawDuckArt(g, kind, dir, f), { pad: 10 }); return s; }
function drawDuck(g, d, m) {
  const x = d.mx[m], y = d.my[m], X = (x - y) * HW, Y = (x + y) * HH, kind = m === 0 ? d.kind : 2, u = (T * .8 + m * .37) % 1, bob = Math.sin(T * 2.6 + m * 1.7) * .5;
  g.strokeStyle = PAL.ground.foam; g.lineWidth = .9; g.globalAlpha = .55 * (1 - u); g.beginPath(); g.ellipse(X, Y - .5, (4 + u * 5) * (m ? .6 : 1), (2 + u * 2.4) * (m ? .6 : 1), 0, 0, 7); g.stroke(); g.globalAlpha = 1;
  const dab = d.pause > .4 && m === 0 && ((T * .5 | 0) & 1) === 1, s = duckSprite(kind, d.mh[m], dab ? 1 : 0); g.drawImage(s.c, X - s.ax, Y - s.ay + 1.2 + bob, s.w, s.h);
}
const fish = { t: -1, x: 0, y: 0, dir: 1, next: 5, spr: { d: 0, draw: null } };
fish.spr.draw = g => {
  const u = fish.t, X = (fish.x - fish.y) * HW, Y = (fish.x + fish.y) * HH, px = X + (u - .5) * 16 * fish.dir, z = Math.sin(PI * clamp(u, 0, 1)) * 13, ang = Math.atan2(-Math.cos(PI * u) * 13 * PI, 16) * fish.dir;
  g.strokeStyle = PAL.ground.foam; g.lineWidth = 1;
  for (let e = 0; e < 2; e++) { const t0 = e ? .82 : 0, v = (u - t0) / .5; if (v <= 0 || v >= 1) continue; const ex = X + (e ? 8 : -8) * fish.dir; g.globalAlpha = .8 * (1 - v); g.beginPath(); g.ellipse(ex, Y, 2 + v * 8, 1 + v * 4, 0, 0, 7); g.stroke();
    g.fillStyle = PAL.ground.foam; for (let i = -1; i <= 1; i++) { g.beginPath(); g.arc(ex + i * (2 + v * 5), Y - Math.sin(PI * Math.min(1, v * 1.6)) * (5 + (i & 1) * 2), 1 - v * .5, 0, 7); g.fill(); } }
  g.globalAlpha = 1;
  if (u > .03 && u < .97) { g.save(); g.translate(px, Y - z); g.rotate(ang); g.scale(fish.dir, 1);
    g.fillStyle = PAL.roof.honey; g.beginPath(); g.moveTo(-3.5, 0); g.lineTo(-6.6, -2.4); g.lineTo(-6, 0); g.lineTo(-6.6, 2.4); g.fill(); g.beginPath(); g.ellipse(0, 0, 4.4, 2.2, 0, 0, 7); g.fill();
    g.fillStyle = '#fff3c4'; g.beginPath(); g.ellipse(.4, .9, 3.2, 1.1, 0, 0, 7); g.fill(); g.fillStyle = A.orange; g.beginPath(); g.moveTo(-1, -2); g.lineTo(1.4, -3.4); g.lineTo(1.6, -1.8); g.fill(); g.fillStyle = '#2c2740'; g.beginPath(); g.arc(2.6, -.5, .55, 0, 7); g.fill(); g.restore(); }
};
function stepFish(dt) {
  if (fish.t >= 0) { fish.t += dt * .95; if (fish.t > 1.4) fish.t = -1; return; }
  fish.next -= dt; if (fish.next > 0 || !pondT.n || !view.ok) return; fish.next = rnd(4, 10);
  for (let t = 0; t < 12; t++) { const i = ilPick(pondT); if (tk[i] !== 3) continue; const x = i % MAP + .5, y = (i / MAP | 0) + .5; if (!inView((x - y) * HW, (x + y) * HH, -20)) continue; fish.x = x; fish.y = y; fish.dir = Math.random() < .5 ? 1 : -1; fish.t = 0; return; }
}

// =====================================================================================================================
// THE AIR: birds with shadows on the ground, butterflies by the flowers, bees by the hives, drifting petals and leaves.
// =====================================================================================================================
const BIRDC = [['#fffdf5', '#d9dde6'], ['#5b86cf', '#3d5fa8'], ['#f09a36', '#b9652a']];
const flock = { on: false, x: 0, y: 0, vx: 0, vy: 0, z: 90, n: 3, ph: 0, col: 0, next: rnd(3, 8), spr: { d: TOP_D + 2, draw: null } };
flock.spr.draw = g => { const dir = flock.vx > 0 ? 1 : -1, c = BIRDC[flock.col];
  for (let i = 0; i < flock.n; i++) { const row = (i + 1) >> 1, sd = i & 1 ? 1 : -1, x = flock.x - dir * row * 13, gy = flock.y + sd * row * 9, y = gy - flock.z + Math.sin(flock.ph * 1.3 + i) * 4, fl = Math.sin(flock.ph * 9 + i * 1.3);
    g.fillStyle = SHADOW_FILL; g.beginPath(); g.ellipse(x + 10, gy, 5.5 - fl, 2.2, 0, 0, 7); g.fill();
    g.fillStyle = c[1]; g.beginPath(); g.moveTo(x - dir * 1, y); g.quadraticCurveTo(x - dir * 3, y - 7 * fl - 2, x - dir * 7.5, y - 8.5 * fl); g.quadraticCurveTo(x - dir * 4, y - 3 * fl, x + dir * 2, y); g.fill();
    g.fillStyle = c[0]; g.beginPath(); g.ellipse(x, y, 5.2, 2.5, dir * .12, 0, 7); g.fill(); g.beginPath(); g.moveTo(x - dir * 4, y - .6); g.lineTo(x - dir * 8, y - 1.6); g.lineTo(x - dir * 7.4, y + 1.2); g.fill();
    g.beginPath(); g.moveTo(x - dir * 2, y); g.quadraticCurveTo(x - dir * 2.5, y + 5 * fl + 3, x - dir * 6, y + 6.5 * fl + 4); g.quadraticCurveTo(x - dir * 2, y + 2 * fl + 1, x + dir * 2.4, y); g.fill();
    g.beginPath(); g.arc(x + dir * 4.4, y - 1.2, 2.2, 0, 7); g.fill();
    g.fillStyle = A.orange; g.beginPath(); g.moveTo(x + dir * 6.2, y - 1.9); g.lineTo(x + dir * 9, y - .8); g.lineTo(x + dir * 6.2, y - .1); g.fill(); g.fillStyle = '#2c2740'; g.fillRect(x + dir * 4.9 - .5, y - 2.1, 1, 1); } };
function stepFlock(dt) {
  if (flock.on) { flock.x += flock.vx * dt; flock.y += flock.vy * dt; flock.ph += dt; if (flock.x > view.x1 + (flock.vx > 0 ? 140 : 500) || flock.x < view.x0 - (flock.vx > 0 ? 500 : 140)) flock.on = false; return; }
  flock.next -= dt; if (flock.next > 0 || !view.ok) return; flock.next = rnd(9, 22);
  const dir = Math.random() < .5 ? 1 : -1; flock.on = true; flock.n = 1 + irnd(4); flock.col = irnd(BIRDC.length); flock.z = rnd(70, 110); flock.vx = dir * rnd(72, 104); flock.vy = rnd(-14, 16); flock.ph = 0;
  flock.x = dir > 0 ? view.x0 - 60 : view.x1 + 60; flock.y = rnd(view.y0 + flock.z + 30, view.y1 - 10);
}
const WING = [A.sun, A.pink, A.white, A.sky, A.orange, A.violet];
const flies = []; for (let i = 0; i < 7; i++) { const b = { on: false, ax: 0, ay: 0, ph: i * 1.7 + rnd(0, 1), col: WING[i % WING.length], life: i * .7, max: 1, x: 0, y: 0, spr: { d: 0, draw: null } };
  b.spr.draw = g => { const fl = .2 + .8 * Math.abs(Math.sin(T * 12 + b.ph)), x = b.x, y = b.y; g.globalAlpha = clamp(Math.min(b.life, b.max - b.life), 0, 1);
    g.fillStyle = SHADOW_FILL; g.beginPath(); g.ellipse(x + 3, y + 11, 2.4, 1, 0, 0, 7); g.fill();
    g.fillStyle = b.col; g.beginPath(); g.ellipse(x - 2.7 * fl, y - .6, 2.7 * fl, 3.1, -.2, 0, 7); g.ellipse(x + 2.7 * fl, y - .6, 2.7 * fl, 3.1, .2, 0, 7); g.fill();
    g.fillStyle = K.shade(b.col, -.22); g.beginPath(); g.ellipse(x - 2 * fl, y + 1.9, 1.8 * fl, 1.8, 0, 0, 7); g.ellipse(x + 2 * fl, y + 1.9, 1.8 * fl, 1.8, 0, 0, 7); g.fill();
    g.fillStyle = '#4a3020'; g.fillRect(x - .55, y - 2.6, 1.1, 5.2); g.globalAlpha = 1; };
  flies.push(b); }
function stepFlies(dt) {
  const n = Math.min(flies.length, spotN * 2);
  for (let i = 0; i < flies.length; i++) { const b = flies[i]; b.life -= dt;
    if (b.life <= 0) { if (i < n) { const k = irnd(spotN); b.ax = spots[k * 2] + rnd(-.3, .3); b.ay = spots[k * 2 + 1] + rnd(-.3, .3); b.max = b.life = rnd(12, 24); b.on = true; } else { b.on = false; b.life = 3; } }
    if (b.on) { b.x = (b.ax - b.ay) * HW + Math.sin(T * .7 + b.ph) * 24 + Math.sin(T * 1.9 + b.ph * 2) * 7; b.y = (b.ax + b.ay) * HH - 12 + Math.cos(T * .9 + b.ph * 1.3) * 9 + Math.sin(T * 2.3 + b.ph) * 4; } }
}
const bees = []; for (let i = 0; i < 8; i++) { const b = { on: false, hx: 0, hy: 0, fx: 0, fy: 0, far: false, ph: rnd(0, 6), x: 0, y: 0, gx: 0, gy: 0, spr: { d: 0, draw: null } };
  b.spr.draw = g => { const x = b.x, y = b.y; g.fillStyle = SHADOW_FILL; g.beginPath(); g.ellipse(b.gx + 2, b.gy, 1.6, .8, 0, 0, 7); g.fill();
    g.fillStyle = 'rgba(255,255,255,.7)'; g.beginPath(); g.ellipse(x - .8, y - 1.7, 1.7, 1 + Math.abs(Math.sin(T * 40 + b.ph)) * .5, -.5, 0, 7); g.ellipse(x + 1, y - 1.7, 1.7, 1 + Math.abs(Math.cos(T * 40 + b.ph)) * .5, .5, 0, 7); g.fill();
    g.fillStyle = A.sun; g.beginPath(); g.ellipse(x, y, 2.2, 1.6, 0, 0, 7); g.fill(); g.fillStyle = '#4a3020'; g.fillRect(x - .7, y - 1.5, .8, 3); g.fillRect(x + .7, y - 1.3, .7, 2.6); };
  bees.push(b); }
function syncBees() {
  for (let i = 0; i < bees.length; i++) { const b = bees[i]; b.on = hiveN > 0 && i < hiveN * 3; if (!b.on) continue; const h = i % hiveN; b.hx = hives[h * 2]; b.hy = hives[h * 2 + 1]; b.far = false;
    if (i % 3 === 2 && spotN) { let best = 1e9; for (let k = 0; k < spotN; k++) { const d = Math.abs(spots[k * 2] - b.hx) + Math.abs(spots[k * 2 + 1] - b.hy); if (d < best && d < 12) { best = d; b.fx = spots[k * 2]; b.fy = spots[k * 2 + 1]; b.far = true; } } } }
}
function stepBees() {
  for (let i = 0; i < bees.length; i++) { const b = bees[i]; if (!b.on) continue; const t = T + b.ph * 3; let tx = b.hx, ty = b.hy, r = 15 + (i % 3) * 5, z = 15 + (i % 4) * 4;
    if (b.far) { const u = .5 - .5 * Math.cos(t * .45); tx += (b.fx - b.hx) * u; ty += (b.fy - b.hy) * u; r = 7; z = 12 + Math.sin(u * PI) * 14; }
    b.gx = (tx - ty) * HW + Math.cos(t * 1.9 + i) * r + Math.sin(t * 5.3) * 2.5; b.gy = (tx + ty) * HH + Math.sin(t * 2.3 + i * 2) * r * .5; b.x = b.gx; b.y = b.gy - z + Math.sin(t * 7) * 2; }
}
const PETC = [PAL.leaf.blossom, A.white, PAL.leaf.light, PAL.leaf.autumn, A.pink, PAL.leaf.mid];
const petals = []; for (let i = 0; i < 12; i++) { const p = { on: false, x: 0, y: 0, z: 0, vx: 0, life: 0, lie: 0, ph: rnd(0, 6), col: PETC[i % PETC.length], next: i * .6, spr: { d: TOP_D + 1, draw: null } };
  p.spr.draw = g => { const a = clamp(Math.min(p.life * 2, p.lie), 0, 1), x = p.x + Math.sin(T * 2.2 + p.ph) * 4 * (p.z > 0 ? 1 : 0), y = p.y - p.z; g.globalAlpha = a * .95; g.fillStyle = p.col; g.beginPath(); g.ellipse(x, y, 2.3, 1.1 + Math.abs(Math.sin(T * 3 + p.ph)) * .7, p.z > 0 ? T * 2.4 + p.ph : p.ph, 0, 7); g.fill(); g.globalAlpha = 1; };
  petals.push(p); }
function stepPetals(dt) {
  for (let i = 0; i < petals.length; i++) { const p = petals[i];
    if (p.on) { p.life += dt; if (p.z > 0) { p.z = Math.max(0, p.z - dt * (9 + (i % 3) * 3)); p.x += p.vx * dt; p.y += p.vx * .22 * dt; } else { p.lie -= dt * .7; if (p.lie <= 0) p.on = false; } continue; }
    p.next -= dt; if (p.next > 0 || !view.ok) continue; p.next = rnd(1.5, 5);
    if (treeN && Math.random() < .75) { for (let t = 0; t < 5; t++) { const k = irnd(treeN), x = trees[k * 2], y = trees[k * 2 + 1], X = (x - y) * HW, Y = (x + y) * HH; if (!inView(X, Y, 30)) continue; p.x = X + rnd(-12, 12); p.y = Y + rnd(-4, 6); p.z = rnd(28, 46); p.on = true; break; } }
    else { p.x = rnd(view.x0, view.x1 - 60); p.y = rnd(view.y0 + 70, view.y1); p.z = rnd(60, 90); p.on = true; }
    if (p.on) { p.vx = rnd(8, 18); p.life = 0; p.lie = 1; } }
}

// =====================================================================================================================
// The part the engine sees.
// =====================================================================================================================
let lastS = null, lastSig = 0, sinceBuild = 0;
// true when a point of a road tile lies on its pavement (so a vehicle there has lost the road beside it)
function offLane(x, y) { const tx = Math.floor(x), ty = Math.floor(y), fx = x - tx, fy = y - ty, m = rmask[ty * MAP + tx], l = fx < PAVE, r = fx > 1 - PAVE, u = fy < PAVE, d = fy > 1 - PAVE;
  return ((l || r) && (u || d)) || (l && !(m & 4)) || (r && !(m & 1)) || (u && !(m & 8)) || (d && !(m & 2)); }
function sync(dt) {
  if (!S) return false; sinceBuild += dt;
  if (S !== lastS || (landT -= dt) <= 0) { landT = .5; landN = 0; for (const k in S.land) landN++; }      // (land is bought rarely: count it twice a second)
  if (S !== lastS) { lastS = S; walkers.length = 0; benchN = 0; benchWho.fill(null); for (let i = 0; i < vehicles.length; i++) { vehicles[i].on = false; vehicles[i].cool = i * 1.3; } riverSig = -1; lastSig = sig(); sinceBuild = 2.2; rebuild(); settle(); syncBees(); for (let i = 0; i < flies.length; i++) flies[i].life = Math.min(flies[i].life, i * .5); return true; }
  const h = sig();
  if (h !== lastSig || sinceBuild > 3) { const changed = h !== lastSig; lastSig = h; sinceBuild = 0; rebuild(); settle(); syncBees();
    if (changed) sinceBuild = 2.2;      // and once more shortly, when the land art has re-read the map too
    if (changed) for (let i = 0; i < vehicles.length; i++) { const v = vehicles[i]; if (!v.on) continue; if (tk[v.ti] !== 1 || offLane(v.x, v.y)) { v.on = false; v.dying = false; v.cool = rnd(1, 3); } else if (!(rmask[v.ti] >> v.dout & 1)) v.dying = true; else if (v.dist) setGoal(v); } }
  return true;
}
function show(out, spr, x, y, d, mx, my) { const X = (x - y) * HW, Y = (x + y) * HH; if (X < view.x0 - mx || X > view.x1 + mx || Y < view.y0 - 14 || Y > view.y1 + my) return false; spr.d = d; out.push(spr); return true; }
LIFE.push({
  update(dt) {
    if (!sync(dt)) return; dt = Math.min(dt, .1); T += dt; routed = false;
    for (let n = walkers.length - 1; n >= 0; n--) { const w = walkers[n]; stepWalker(w, dt); if (w.dying && w.alpha <= 0) { release(w); walkers.splice(n, 1); } }
    let alive = 0; for (let n = 0; n < walkers.length; n++) if (!walkers[n].dying) alive++; const cap = view.slow ? Math.min(wantW, 26) : wantW;       // a device that is struggling (the engine says so in v.slow) keeps to the smaller crowd
    if (alive < cap && Math.random() < dt * .8) spawnWalker(); else if (alive > cap && Math.random() < dt * .5) for (let n = walkers.length - 1; n >= 0; n--) if (!walkers[n].dying) { release(walkers[n]); walkers[n].dying = true; break; }
    syncVehicles(dt);
    stepBoat(boats[0], dt); stepBoat(boats[1], dt); stepDucks(ducks[0], dt); stepDucks(ducks[1], dt); stepFish(dt);
    stepFlock(dt); stepFlies(dt); stepBees(); stepPetals(dt);
  },
  sprites(v, out) {
    if (!S) return; if (S !== lastS) sync(0);
    view.x0 = v.x0; view.y0 = v.y0; view.x1 = v.x1; view.y1 = v.y1; view.ok = true; view.slow = !!v.slow;
    for (let n = 0; n < walkers.length; n++) { const w = walkers[n], sit = w.sitK > .5 && w.bench >= 0;
      if (show(out, w.spr, w.x, w.y, sit ? benchX[w.bench] + benchY[w.bench] + SIT_D : w.x + w.y, 24, 44) && (w.bubT > 0 || w.act === A_TALK)) out.push(w.bspr); }
    for (let i = 0; i < vehicles.length; i++) { const c = vehicles[i]; if (!c.on) continue; show(out, c.spr, c.x, c.y, c.x + c.y, 60, 60); if (c.tail) show(out, c.spr2, c.trx, c.try, c.trx + c.try, 60, 60); }
    for (let i = 0; i < 2; i++) { const b = boats[i]; if (b.on) show(out, b.spr, b.x, b.y, b.x + b.y, 80, 70); }
    for (let i = 0; i < 2; i++) { const d = ducks[i]; if (d.on) for (let m = 0; m <= d.n; m++) show(out, d.sprs[m], d.mx[m], d.my[m], d.mx[m] + d.my[m], 16, 16); }
    if (fish.t >= 0) show(out, fish.spr, fish.x, fish.y, fish.x + fish.y + .2, 30, 30);
    if (flock.on && flock.x > v.x0 - 80 && flock.x < v.x1 + 80) out.push(flock.spr);
    for (let i = 0; i < flies.length; i++) { const b = flies[i]; if (b.on && b.x > v.x0 - 8 && b.x < v.x1 + 8 && b.y > v.y0 - 8 && b.y < v.y1 + 20) { b.spr.d = b.ax + b.ay + 2.6; out.push(b.spr); } }
    for (let i = 0; i < bees.length; i++) { const b = bees[i]; if (b.on && b.x > v.x0 - 8 && b.x < v.x1 + 8 && b.y > v.y0 - 8 && b.y < v.y1 + 30) { b.spr.d = b.gy / HH + 2.2; out.push(b.spr); } }
    for (let i = 0; i < petals.length; i++) { const p = petals[i]; if (p.on && p.x > v.x0 - 8 && p.x < v.x1 + 8 && p.y - p.z > v.y0 - 8 && p.y < v.y1 + 90) out.push(p.spr); }
  }
});
const SIT_D = 1.06;      // a sitter is sorted just after the bench (the engine sorts a 1 x 1 building at x + y + 1)

// ---- for tests ----
// LIFE.poke(): a flock crosses now, a fish leaps, everyone thinks of something.
LIFE.poke = () => { flock.on = false; flock.next = 0; fish.next = 0; for (const w of walkers) think(w, Math.random() < .5 ? GLYPH[irnd(GLYPH.length)] : goodEmoji(), 3); };
// LIFE.debug(): where everything is, and counts of anything that stands where it must not (checked against the live map).
LIFE.debug = () => {
  const r = { want: wantW, wantV, people: walkers.length, roads: roadN, water: waterN, reaches: reachCount, dests: dN, benches: benchN,
    inBuilding: 0, inGarden: 0, inWater: 0, offLand: 0, onCarriageway: 0, crossing: 0, sitting: 0, vehicles: 0, vehOffRoad: 0, vehOnPavement: 0, vehHitPerson: 0, vehOverlap: 0, boats: 0, boatOffWater: 0, ducks: 0, duckOffWater: 0,
    acts: {}, kinds: [], walkers: [], cars: [] };
  const rd = typeof isRoad === 'function' ? isRoad : (x, y) => { const e = E.get(occ[y * MAP + x]); return !!(e && e.type === 'path'); }, wa = typeof isWater === 'function' ? isWater : () => false;
  const isR = (x, y) => x >= 0 && y >= 0 && x < MAP && y < MAP && !!rd(x, y);
  const onPave = (x, y) => { const tx = Math.floor(x), ty = Math.floor(y), fx = x - tx, fy = y - ty, l = fx < PAVE, rr = fx > 1 - PAVE, u = fy < PAVE, d = fy > 1 - PAVE;
    return ((l || rr) && (u || d)) || (l && !isR(tx - 1, ty)) || (rr && !isR(tx + 1, ty)) || (u && !isR(tx, ty - 1)) || (d && !isR(tx, ty + 1)); };
  for (const w of walkers) { const tx = Math.floor(w.x), ty = Math.floor(w.y), sit = w.sitK > 0, road = isR(tx, ty); let bad = '';
    if (sit) r.sitting++;
    else if (tx < 0 || ty < 0 || tx >= MAP || ty >= MAP || !landOK(tx, ty)) { r.offLand++; bad = 'offLand'; }
    else if (road) { if (!onPave(w.x, w.y)) { if (w.cross) r.crossing++; else { r.onCarriageway++; bad = 'carriageway'; } } }
    else if (wa(tx, ty)) { r.inWater++; bad = 'water'; }
    else if (occ[ty * MAP + tx]) { r.inBuilding++; bad = 'building:' + (E.get(occ[ty * MAP + tx]) || {}).type; }
    else if (gardenAt && gardenAt(tx, ty)) { r.inGarden++; bad = 'garden'; }
    const an = ['', 'wave', 'talk', 'sweep', 'sit', 'pick', 'drop'][w.act] || (w.moving ? (w.carry ? 'carry' : 'walk') : 'idle'); r.acts[an] = (r.acts[an] | 0) + 1;
    r.walkers.push({ x: +w.x.toFixed(2), y: +w.y.toFixed(2), look: w.look.role || w.look.id, act: an, bad, cross: w.cross, kerb: +w.kerb.toFixed(1), thought: w.bubT > 0 ? w.bub : '' }); }
  const act = vehicles.filter(v => v.on);
  for (const v of act) { r.vehicles++; r.kinds.push(['van', 'car', 'bike', 'tractor'][v.kind]); const tx = Math.floor(v.x), ty = Math.floor(v.y); let bad = '';
    if (!isR(tx, ty)) { r.vehOffRoad++; bad = 'offRoad'; } else if (onPave(v.x, v.y)) { r.vehOnPavement++; bad = 'pavement'; }
    for (const w of walkers) if (w.cross && v.sp > .15 && v.alpha > .5 && w.alpha > .5 && Math.hypot(w.x - v.x, w.y - v.y) < .2) { r.vehHitPerson++; bad = 'hit'; }
    for (const o of act) if (o !== v && o.idx > v.idx && v.alpha > .5 && o.alpha > .5 && Math.hypot(o.x - v.x, o.y - v.y) < .2) { r.vehOverlap++; bad = 'overlap'; }
    r.cars.push({ kind: r.kinds[r.kinds.length - 1], x: +v.x.toFixed(2), y: +v.y.toFixed(2), sp: +v.sp.toFixed(2), head: v.head, stop: +v.stop.toFixed(1), bad, why: v.why === 1 ? 'person' : v.why ? ['', 'behind', 'trailer', 'junction', 'after', 'room'][v.why >> 4] + ' ' + (v.why & 15) : '', i: v.idx, s: +v.s.toFixed(2), tile: (v.ti % MAP) + ',' + (v.ti / MAP | 0), din: v.din, dout: v.dout }); }
  for (const b of boats) if (b.on) { r.boats++; if (!wa(Math.floor(b.x), Math.floor(b.y)) || isR(Math.floor(b.x), Math.floor(b.y))) r.boatOffWater++; }
  for (const d of ducks) if (d.on) for (let m = 0; m <= d.n; m++) { r.ducks++; if (!wa(Math.floor(d.mx[m]), Math.floor(d.my[m])) || isR(Math.floor(d.mx[m]), Math.floor(d.my[m]))) r.duckOffWater++; }
  r.boatAt = boats.filter(b => b.on).map(b => ({ x: +b.x.toFixed(2), y: +b.y.toFixed(2), kind: b.kind ? 'sail' : 'row' }));
  r.butterflies = flies.filter(b => b.on).length; r.bees = bees.filter(b => b.on).length; r.birds = flock.on ? flock.n : 0; r.fish = fish.t >= 0; r.petals = petals.filter(p => p.on).length;
  r.bad = r.inBuilding + r.inGarden + r.inWater + r.offLand + r.onCarriageway + r.vehOffRoad + r.vehOnPavement + r.vehHitPerson + r.boatOffWater + r.duckOffWater;
  return r;
};
LIFE.sheet = { LOOKS, personSprite, vehSprite, boatSprite, duckSprite, CARS, RIDERS };      // dev/life.html draws every frame of every model from this
})();
