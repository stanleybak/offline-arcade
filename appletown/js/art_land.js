'use strict';
/* =====================================================================================================================
   art_land.js: the land of Appletown, drawn with K (js/isokit.js) to the rules of dev/STYLE.md.
   Test page with a sample map, pan, zoom and a frame-time readout: dev/land.html.

   LAND.drawGround(g, v)   Grass, forest, river, banks, roads and bridge decks for the visible area, under everything.
                           Kept in rectangular blocks of 384 x 256 map pixels (at 0.5, 1, 1.5 or 2 canvas pixels per map
                           pixel, chosen from the transform on g), so a frame is a few drawImage calls plus the moving
                           water (streaks, eddies, the foam along the banks, wakes and rings: a handful of batched strokes).
                           The first call makes every block in view (this is the loading). After that at most one block
                           is worked on in a frame, in slices of about 3 ms, and the blocks round the view are made ahead.
   LAND.prebuild(v, scale) Optional: make the ground for a view before it is first shown (behind a loading screen).
                           scale = canvas pixels per map pixel (zoom x device pixel ratio).
   LAND.sprites(v, out)    Pushes {d, draw(g)} in map pixels for the engine to sort by depth d = tx + ty:
                             - gardens round houses and civic buildings: per tile a far fence piece (d = tx+ty+0.56),
                               what grows on it (d = tx+ty+1) and a near fence piece (d = tx+ty+1.44);
                             - bridge railings (far side d = tx+ty+0.56, near side d = tx+ty+1.44), reeds, for-sale signs,
                               the tubs and bollards of paved squares, bushes on the boundary of the land;
                             - the forest trees that stand just behind the owned land (the "far row"), one sprite each;
                             - the tops of forest trees that reach over owned land in front of them, one narrow band for
                               each tile of the land's two front edges (d = the edge's nearer corner), so that a house
                               or a walker at the edge of the land is hidden behind them correctly;
                             - the drifting cloud shadows, with d = 1e9 so that they come last.
                           The objects are made once and reused; draw() only blits cached pictures (leaning with K.sway).
   LAND.invalidate()       Call when land, roads or buildings change. Only blocks whose own tiles changed are redrawn.
                           (LAND also re-reads the map twice a second by itself, so a missed call heals.)
   LAND.garden(tx, ty)     true if that tile is dressed as part of a garden (for walkers that would rather go round).
   LAND.zebra(tx, ty, jx, jy)  true if the straight road tile (tx, ty) has a zebra crossing painted at its end towards
                           the junction tile (jx, jy). About one junction arm in three has a give-way line instead.
   LAND.clouds = false     switches the cloud shadows off.
   LAND.dpr = n            canvas pixels per CSS pixel, if that is not window.devicePixelRatio. LAND uses it only to tell
                           how large the map appears: at a zoom of 1 CSS pixel per map pixel or less, a for-sale sign is
                           drawn without its words, as a coin and the price in large figures, and somewhat larger than life.

   ART.tree (4 variants), pine (3), flowers (4), bench (3), lamp (3), fountain (3), pond (3)
       = { variants, sprite(variant) -> K sprite (cached), dyn(g, e, t, now) }.
   dyn draws the treetops and flower heads leaning in the wind, falling leaves, a visiting bird, butterflies, the lamp's
   light and the banner of lamp 2, the fountain's water, and the pond's ducks.
   The paving under a bench or a lamp is not in its sprite: it is part of the ground (see "paving under street furniture").

   How the land is made:
     - The river's outline is traced from v.water, smoothed along its length (a step of one tile becomes an S-curve some
       three tiles long) and drawn 0.14 tile narrower than its tiles. So the water's edge can lie up to about a third of
       a tile from a tile edge where the river turns. The far bank shows an earth face: the water lies below the land.
       The far bank, its trees and reeds and each bridge deck are mirrored darkly in the water under them. The streaks
       that show the current each follow a track traced along the stream from the directions of the banks near it, so
       they turn with the river; eddies turn behind stones and reeds; wakes end before they reach a bank.
       A road tile on water is a timber bridge with a slight rise, stone abutments and a shadow on the water.
     - Roads are one path of centre lines stroked three times (pavement, kerb, carriageway), so every combination of
       neighbours joins up with rounded corners, inside a bend as well as outside it (a quadrant kerb stone turns each
       inside corner). A junction has a stop bar or a give-way line on every arm that has no crossing, and a manhole,
       a seam or a worn patch in its middle. Road tiles in a block of 2 x 2 or more are a paved square with tubs,
       bollards and an inlaid apple; a road tile that stands alone is a short stub of street with rounded ends.
     - Everything outside the owned land is forest: one tree, bush or patch of flowers for each tile, chosen by fixed
       hashes. Trees get shorter in front of the river, in front of a for-sale clearing and in front of owned land.
       At a larger scale it has stands of tall and of young trees, glades of meadow, outcrops of rock and a few great
       trees; and the further from the owned land (and beyond the edge of the map), the darker and flatter its trees
       are drawn, in four tones, so that the town stays the brightest thing in view.
       The boundary of the owned land wanders in scallops, with long grass, bushes and the odd tree standing across it.
     - Every plot that can be bought has a clearing of its own shape and size, of one of five kinds: rough meadow,
       freshly felled, stony, wild flowers, or (seldom) a mown lawn. The three nearest the town carry the big for-sale
       board, the others a small one on a stake.
     - Open grass on the owned land has footpaths worn between buildings that no road serves, patches of mown lawn,
       long grass and clover, molehills and stones.
     - A garden takes the free tiles next to a house: fences on its open edges, a path and a gate towards the nearest
       road within three tiles, and one thing growing on each tile, all chosen from the building's id. Nothing is put
       on an occupied tile, a road or water, and it is all remade when the town changes.
   Everything is generated from tile positions and building ids with fixed seeds, so the land looks the same every time.

   Rendered pictures (js/art_render.js, img/sprites.json). Everything above is what LAND draws by itself. Where a rendered
   picture is in use, LAND follows it:
     - A house or civic building that shows its rendered picture gets no code-drawn garden (see dressRendered).
     - ART.tree, pine, flowers, bench, lamp, fountain and pond keep their dyn, but for a building that shows a rendered
       picture the dyn draws only what moves, placed by that picture's named points (see def and each rdyn).
     - Once the pictures of types forest, pine2, bush, rock, reed and filler have all loaded, the forest, the bushes on
       the boundary, the reeds, rock outcrops, boulders and some of the small things on the forest floor are drawn from
       them, at the same places, sizes and depths as the code-drawn ones (see rPic and forestPic).
   The land round a building is remade when its picture arrives, and all of it when the forest pictures have arrived.
   Every design in this file is our own.
   ===================================================================================================================== */
(() => {
  if (typeof K === 'undefined') return;
  let A; try { A = (typeof ART !== 'undefined' && ART) ? ART : null; } catch (e) { A = null; }
  if (!A) A = window.ART = window.ART || {};
  const P = K.PAL, G = P.ground, LF = P.leaf, AC = P.accent, PI = Math.PI, pt = K.pt;
  const mkc = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h)); return c; };
  // hash of a tile position: a fixed number in 0..1
  const hash = (x, y, s) => { let n = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul((s | 0) + 1, 1274126177); n = Math.imul(n ^ n >>> 13, 1103515245); n ^= n >>> 16; n = Math.imul(n, 2246822519); return ((n ^ n >>> 15) >>> 0) / 4294967296; };
  const rngAt = (x, y, s) => K.rng(((Math.imul(x | 0, 73856093) ^ Math.imul(y | 0, 19349663) ^ Math.imul((s | 0) + 1, 83492791)) >>> 0) % 1000003 + 1);
  // smooth noise over tiles (bilinear between hashed lattice points `cell` tiles apart)
  const noise = (x, y, cell, s) => { const fx = x / cell, fy = y / cell, ix = Math.floor(fx), iy = Math.floor(fy), u = fx - ix, w = fy - iy, a = hash(ix, iy, s), b = hash(ix + 1, iy, s), c = hash(ix, iy + 1, s), d = hash(ix + 1, iy + 1, s), su = u * u * (3 - 2 * u), sw = w * w * (3 - 2 * w); return a + (b - a) * su + (c - a) * sw + (a - b - c + d) * su * sw; };
  const TT = g => g.transform(1, .5, -1, .5, 0, 0);       // after this, (tx * 32, ty * 32) lands on the tile point (tx, ty)
  const el = (g, x, y, rx, ry, col) => { g.fillStyle = col; g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, 7); g.fill(); };

  // ===================================================================================================================
  // THE MAP AS THE LAND SEES IT. A copy of what the engine reports, kept over the map plus a wide margin (beyond the
  // map there is only forest, and the river carries on straight). Everything below reads this copy.
  // ===================================================================================================================
  const WATER = 1, OWN = 2, ROAD = 4, GARD = 8, BUY = 16, GLADE = 32, PLAZA = 64, TRAIL = 128, MG = 32, BANK = 5;
  let N = 48, CHN = 8, D = N + 2 * MG, F = new Uint8Array(D * D), EI = new Int32Array(D * D), ET = new Int32Array(D * D), TONE = new Uint8Array(D * D), ents = new Map();
  let LANDAPI = null, V = null, dirty = true, frame = 0, snapHash = -1, epoch = 0, lastCost = -1;
  const flag = (x, y) => { x += MG; y += MG; return (x < 0 || y < 0 || x >= D || y >= D) ? 0 : F[y * D + x]; };
  const entId = (x, y) => (x < 0 || y < 0 || x >= N || y >= N) ? 0 : EI[(y + MG) * D + x + MG];
  const kindOf = t => { try { return (typeof B !== 'undefined' && B[t] && B[t].kind) || ''; } catch (e) { return ''; } };
  const sizeOf = t => { try { const d = B[t]; return [d.w, d.h]; } catch (e) { return [1, 1]; } };
  const strHash = s => { let h = 7; for (let i = 0; i < s.length; i++) h = Math.imul(h, 31) + s.charCodeAt(i) | 0; return h; };
  // free for dressing: owned grass with nothing on it
  const freeTile = (x, y) => (flag(x, y) & (WATER | OWN | ROAD)) === OWN && !entId(x, y);

  // ---- rendered pictures (js/art_render.js) ----
  // rGot(type, id): the rendered picture the engine shows for a building of that type and id ({c, ax, ay, w, h} in map
  // pixels, anchor at the footprint's north corner), or null while the code-drawn picture is still the one in use.
  const rGot = (type, id) => { const a = A[type], st = a && a._render; if (!st) return null; const n = a.variants > 0 ? a.variants | 0 : 1; return st.got[(((id | 0) % n) + n) % n] || null; };
  const RMARK = 0x5bd1e995;
  // The forest and what is scattered over the land (trees, bushes, rocks, reeds, small things on the forest floor) are
  // drawn from rendered pictures once every one of these has loaded (RF); until then, and without them, they are drawn in code.
  const RNEED = { forest: 5, pine2: 3, bush: 3, rock: 3, reed: 2, filler: 6 }; let RF = false;
  const rAll = () => { for (const t in RNEED) { const a = A[t], st = a && a._render; if (!st) return false; for (let i = 0; i < RNEED[t]; i++) if (!st.got[i]) return false; } return true; };
  // rPic(type, v, f, tone, wash): rendered picture v of a type as a sprite to be drawn the way a K sprite of a 1 x 1 tile
  // is (its foot, the middle of the tile, at (ax, ay + 16)), f times its natural size; tone 1..3: washed with the dark
  // blue-green of the distant forest; wash: [colour, strength] laid over it first (a darker or a yellower tree from the
  // same picture). With neither it is the loaded picture itself; otherwise a copy, made once.
  const rpics = {};
  function rPic(type, v, f, tone, wash) {
    const key = type + v + '@' + f + '~' + (tone | 0) + (wash ? wash[0] + wash[1] : ''); let s = rpics[key]; if (s) return s;
    const b = A[type]._render.got[v]; let c = b.c;
    if (tone || wash) { spriteMade++; c = mkc(b.c.width, b.c.height); const q = c.getContext('2d'); q.drawImage(b.c, 0, 0); q.globalCompositeOperation = 'source-atop'; if (wash) { q.fillStyle = K.alpha(wash[0], wash[1]); q.fillRect(0, 0, c.width, c.height); } if (tone) { q.fillStyle = K.alpha(TONEC, TONEA[tone]); q.fillRect(0, 0, c.width, c.height); } }
    return rpics[key] = { c, ax: b.ax * f, ay: (b.ay + 16) * f - 16, w: b.w * f, h: b.h * f };
  }
  const drawPic = (g, s, x, y, k) => g.drawImage(s.c, x - s.ax * k, y - (s.ay + 16) * k, s.w * k, s.h * k);

  let sF = null, sI = null, sT = null;
  function snapshot() {
    const v = V; if (!v) return;
    try { if (typeof MAP !== 'undefined' && MAP !== N) { N = MAP; D = N + 2 * MG; F = new Uint8Array(D * D); EI = new Int32Array(D * D); ET = new Int32Array(D * D); TONE = new Uint8Array(D * D); sF = null; snapHash = -1; } if (typeof CH !== 'undefined') CHN = CH; } catch (e) {}
    if (!sF) { sF = new Uint8Array(D * D); sI = new Int32Array(D * D); sT = new Int32Array(D * D); }
    const nf = sF, ni = sI, nt = sT, cl = n => n < 0 ? 0 : n >= N ? N - 1 : n, types = new Map(); let h = 17;
    nf.fill(0); ni.fill(0); nt.fill(0);
    for (let y = -MG + 1; y < N + MG - 1; y++) for (let x = -MG + 1; x < N + MG - 1; x++) {
      const i = (y + MG) * D + x + MG, inside = x >= 0 && y >= 0 && x < N && y < N; let f = 0, w = false;
      try { w = v.water(x, y); } catch (e) { w = v.water(cl(x), cl(y)); } if (w) f |= WATER;
      if (inside) {
        if (v.land(x, y)) f |= OWN; if (v.road(x, y)) f |= ROAD;
        const e = v.ent(x, y);
        if (e && e.type !== 'path') { ni[i] = e.id; let th = types.get(e.type); if (th === undefined) types.set(e.type, th = strHash(e.type)); nt[i] = rGot(e.type, e.id) ? th ^ RMARK : th; }
      }
      h = Math.imul(h ^ f ^ (ni[i] << 3) ^ nt[i], 16777619);
      nf[i] = f;
    }
    const rf = RF || rAll(); if (rf) h = Math.imul(h ^ 0x2f, 16777619);
    const pn = Math.ceil(N / CHN), buys = [];
    for (let cy = 0; cy < pn; cy++) for (let cx = 0; cx < pn; cx++) if (v.buyable && v.buyable(cx, cy)) { buys.push([cx, cy]); h = Math.imul(h ^ (cx * 31 + cy + 5), 16777619); }
    const cost = v.cost == null ? 0 : (typeof v.cost === 'function' ? v.cost() : v.cost);
    dirty = false;
    if (h === snapHash && cost === lastCost) return;
    snapHash = h; lastCost = cost; sF = F; sI = EI; sT = ET; F = nf; EI = ni; ET = nt; epoch++; RF = rf;
    ents = new Map();
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const id = EI[(y + MG) * D + x + MG]; if (id && !ents.has(id)) { const e = v.ent(x, y); if (e) { const sz = sizeOf(e.type); ents.set(id, { id, type: e.type, x: e.x, y: e.y, w: sz[0], h: sz[1], kind: kindOf(e.type) }); } } }
    for (const [cx, cy] of buys) for (let y = cy * CHN; y < (cy + 1) * CHN; y++) for (let x = cx * CHN; x < (cx + 1) * CHN; x++) F[(y + MG) * D + x + MG] |= BUY;
    derive(buys, cost);
  }

  // ===================================================================================================================
  // SHAPES TRACED FROM THE TILES: the river with smoothed banks, and the scalloped edge of the owned land.
  // ===================================================================================================================
  let riverPath = null, riverLow = null, riverSoft = null, softLow = null, sandPath = null, landPath = null, landEdges = [], glints = [], foamRuns = [], bankSites = [], rings = [], wakes = [], eddies = [], flow = null;
  // closed outlines (lists of tile corners, clockwise) around every group of tiles for which isIn is true
  function traceLoops(isIn) {
    const S = D + 1, out = new Map(), DX = [1, 0, -1, 0], DY = [0, 1, 0, -1], loops = [];
    const add = (vx, vy, d) => { const k = (vy + MG) * S + vx + MG, a = out.get(k); a ? a.push(d) : out.set(k, [d]); };
    for (let y = -MG; y < N + MG; y++) for (let x = -MG; x < N + MG; x++) {
      if (!isIn(x, y)) continue;
      if (!isIn(x, y - 1)) add(x, y, 0); if (!isIn(x + 1, y)) add(x + 1, y, 1); if (!isIn(x, y + 1)) add(x + 1, y + 1, 2); if (!isIn(x - 1, y)) add(x, y + 1, 3);
    }
    for (const [k0, a0] of out) while (a0.length) {
      let d = a0.pop(), vx = k0 % S - MG, vy = (k0 / S | 0) - MG; const loop = [];
      for (let guard = 0; guard < 100000; guard++) {
        loop.push([vx, vy]); vx += DX[d]; vy += DY[d];
        const a = out.get((vy + MG) * S + vx + MG); if (!a || !a.length) break;
        let pick = 0; for (const want of [(d + 1) & 3, d, (d + 3) & 3]) { const i = a.indexOf(want); if (i >= 0) { pick = i; break; } }
        d = a.splice(pick, 1)[0];
      }
      loops.push(loop);
    }
    return loops;
  }
  // Every point of a closed outline averaged with its neighbours along the outline, so that a step of one tile turns
  // into an S-curve some three tiles long.
  const W5 = [1, 4, 6, 4, 1], W3 = [1, 2, 1], INSET = 4.5;
  function smoothPts(Q, W) {
    const n = Q.length, h = W.length >> 1, out = new Array(n); let s = 0; for (const w of W) s += w;
    for (let i = 0; i < n; i++) { let x = 0, y = 0; for (let k = -h; k <= h; k++) { const p = Q[((i + k) % n + n) % n], w = W[k + h]; x += p[0] * w; y += p[1] * w; } out[i] = [x / s, y / s]; }
    return out;
  }
  // a curve through the middles of consecutive points, bending round each point; part(i) says whether to draw the piece round point i + 1
  function curveThrough(p, Q, part) {
    const n = Q.length; if (n < 3) return; let pen = false;
    for (let i = 0; i < n; i++) {
      const a = Q[i], b = Q[(i + 1) % n], c = Q[(i + 2) % n]; if (part && !part(i)) { pen = false; continue; }
      if (!pen) { p.moveTo((a[0] + b[0]) / 2, (a[1] + b[1]) / 2); pen = true; }
      p.quadraticCurveTo(b[0], b[1], (b[0] + c[0]) / 2, (b[1] + c[1]) / 2);
    }
    if (!part) p.closePath();
  }
  const wet = (x, y) => (flag(x, y) & (WATER | ROAD)) === WATER;
  const isBr = (x, y) => (flag(x, y) & (WATER | ROAD)) === (WATER | ROAD);
  const nearBridge = (x, y) => { for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) if (isBr(x + i, y + j)) return true; return false; };
  // true where a point (in tiles) is open water: well clear of the banks as they are drawn, and of bridges
  function openAt(px, py) {
    const x = Math.floor(px), y = Math.floor(py); if (!wet(x, y)) return false; const u = px - x, w = py - y;
    if (!wet(x, y - 1) && w < .66) return false; if (!wet(x - 1, y) && u < .66) return false; if (!wet(x, y + 1) && w > .5) return false; if (!wet(x + 1, y) && u > .5) return false;
    if (u < .5 && w < .5 && !wet(x - 1, y - 1)) return false; if (u > .5 && w < .5 && !wet(x + 1, y - 1)) return false; if (u < .5 && w > .5 && !wet(x - 1, y + 1)) return false; if (u > .5 && w > .5 && !wet(x + 1, y + 1)) return false;
    return true;
  }
  // a point by a bank site: dIn tiles out from the water's edge into the water (negative: up the bank), along tiles along the bank
  const siteAt = (s, dIn, along) => { const d = dIn > 0 ? dIn + s.e : dIn; return pt(s.mx + s.nx * d + s.tx * (along || 0), s.my + s.ny * d + s.ty * (along || 0), 0); };
  // true where a ground point (in ground pixels, 32 to the tile) lies on the water's surface as it is drawn
  const probe = mkc(1, 1).getContext('2d');
  const onWater = (gx, gy) => !!riverPath && probe.isPointInPath(riverPath, gx, gy) && probe.isPointInPath(riverLow, gx, gy);
  // which way the stream runs at a point (in tiles): the directions of the banks near it, blended. Writes a unit vector into out.
  function flowAt(px, py, out) {
    const fx = px - .5, fy = py - .5, ix = Math.floor(fx), iy = Math.floor(fy), u = fx - ix, w = fy - iy; let a = 0, b = 0;
    if (flow && ix > -MG && iy > -MG && ix < N + MG - 2 && iy < N + MG - 2) for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) { const k = ((iy + j + MG) * D + ix + i + MG) * 2, q = (i ? u : 1 - u) * (j ? w : 1 - w); a += flow[k] * q; b += flow[k + 1] * q; }
    const l = Math.hypot(a, b); if (l < 1e-4) { out[0] = 1; out[1] = 0; } else { out[0] = a / l; out[1] = b / l; } return out;
  }
  const reedSpot = s => { const inn = .13 + (s.r * 37 % 1) * .08, al = ((s.r * 91 % 1) - .5) * .5; return [s.mx + s.nx * (inn + s.e) + s.tx * al, s.my + s.ny * (inn + s.e) + s.ty * al]; };
  const hasReed = s => s.r >= .44 && s.r < .6 && !s.nb;
  // the river and everything on it; made again only when the water or a bridge changes
  function deriveRiver() {
    const isW = (x, y) => (flag(x, y) & WATER) !== 0;
    riverPath = new Path2D(); riverSoft = new Path2D(); sandPath = new Path2D(); foamRuns = []; bankSites = []; rings = []; wakes = []; glints = []; eddies = []; const stones = [];
    const inRange = c => c[0] > -MG + 2 && c[1] > -MG + 2 && c[0] < N + MG - 2 && c[1] < N + MG - 2;
    for (const L of traceLoops(isW)) {
      const n = L.length; if (n < 4) continue; const small = n < 12, raw = L.map(p => [p[0] * 32, p[1] * 32]);
      let Bk = small ? raw : smoothPts(raw, W5);
      const T = Bk.map((p, i) => { const a = Bk[(i + n - 1) % n], b = Bk[(i + 1) % n], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; });
      if (!small) Bk = Bk.map((p, i) => [p[0] - T[i][1] * INSET, p[1] + T[i][0] * INSET]);        // the water is drawn a little narrower than its tiles
      curveThrough(riverPath, Bk); curveThrough(riverSoft, small ? Bk : smoothPts(smoothPts(Bk, W5), W5));
      curveThrough(sandPath, Bk, i => noise(L[(i + 1) % n][0], L[(i + 1) % n][1], 5, 41) > .52);
      // one site for each tile edge of the bank: where it lies on the curve, which way the bank runs, which way the water is
      for (let i = 0; i < n; i++) {
        const a = Bk[i], b = Bk[(i + 1) % n], c0 = L[i], c1 = L[(i + 1) % n], dx = c1[0] - c0[0], dy = c1[1] - c0[1]; if (!inRange(c0)) continue;
        const wx = dx > 0 || dy < 0 ? c0[0] : c0[0] - 1, wy = dx > 0 || dy > 0 ? c0[1] : c0[1] - 1;
        let tx = b[0] - a[0], ty = b[1] - a[1]; const l = Math.hypot(tx, ty) || 1; tx /= l; ty /= l; const nx = -ty, ny = tx;
        const s = { mx: (a[0] + b[0]) / 64, my: (a[1] + b[1]) / 64, tx, ty, nx, ny, e: Math.max(0, BANK * (nx + ny)) / 32, h1: c0[0] * 4 + dx + 1, h2: c0[1] * 4 + dy + 1, r: 0, road: isBr(wx, wy), nb: nearBridge(wx, wy) };
        s.r = hash(s.h1, s.h2, 78); bankSites.push(s);
        if (!s.nb && s.r >= .44 && s.r < .6) { const q = siteAt(s, .16, 0); rings.push({ x: q.x, y: q.y, ph: hash(s.h1, s.h2, 79), sp: .28 + hash(s.h1, s.h2, 80) * .2 }); }
        if (!s.road && s.r < .16) stones.push(s);
      }
      // the line of foam at the water's edge, in runs of a few tiles; g: the run is traced downstream
      const O = Bk.map((p, i) => { const nx = -T[i][1], ny = T[i][0], e = Math.max(0, BANK * (nx + ny)) + 2; return [p[0] + nx * e, p[1] + ny * e]; });
      const blocked = i => { const c = L[i]; return !inRange(c) || isBr(c[0], c[1]) || isBr(c[0] - 1, c[1]) || isBr(c[0], c[1] - 1) || isBr(c[0] - 1, c[1] - 1); };
      const grp = i => Math.abs(T[i][0]) >= Math.abs(T[i][1]) ? T[i][0] > 0 : T[i][1] > 0;
      let run = null;
      const flush = () => { const q = run && run.q; run = null; if (!q || q.length < 3) return; const p = new Path2D(); let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
        p.moveTo((q[0][0] + q[1][0]) / 2, (q[0][1] + q[1][1]) / 2); for (let j = 1; j < q.length - 1; j++) p.quadraticCurveTo(q[j][0], q[j][1], (q[j][0] + q[j + 1][0]) / 2, (q[j][1] + q[j + 1][1]) / 2);
        for (const c of q) { const X = c[0] - c[1], Y = (c[0] + c[1]) / 2; x0 = Math.min(x0, X); x1 = Math.max(x1, X); y0 = Math.min(y0, Y); y1 = Math.max(y1, Y); }
        foamRuns.push({ p, g: q.g, x0: x0 - 4, y0: y0 - 4, x1: x1 + 4, y1: y1 + 4, off: foamRuns.length * 7 }); };
      for (let i = 0; i <= n + 1; i++) {
        const k = i % n; if (blocked(k)) { flush(); continue; } const gk = grp(k);
        if (run && (run.q.g !== gk || run.q.length >= 9)) { const q = run.q, tail = [q[q.length - 2], q[q.length - 1]]; flush(); run = { q: tail }; run.q.g = gk; }
        if (!run) { run = { q: [] }; run.q.g = gk; } run.q.push(O[k]);
      }
      flush();
    }
    riverLow = new Path2D(); softLow = new Path2D();
    try { const m = new DOMMatrix([1, 0, 0, 1, BANK, BANK]); riverLow.addPath(riverPath, m); softLow.addPath(riverSoft, m); } catch (e) { riverLow = riverPath; softLow = riverSoft; }
    // the stream's direction at every tile on or by the water: the banks near it, each pointing downstream, weighed by nearness
    flow = new Float32Array(D * D * 2);
    { const bk = new Map(); for (const s of bankSites) { const k = (Math.floor(s.my) + MG) * D + Math.floor(s.mx) + MG, a = bk.get(k); a ? a.push(s) : bk.set(k, [s]); }
      for (let y = -MG + 2; y < N + MG - 2; y++) for (let x = -MG + 2; x < N + MG - 2; x++) {
        let near = false; for (let j = -1; j <= 1 && !near; j++) for (let i = -1; i <= 1; i++) if (isW(x + i, y + j)) { near = true; break; } if (!near) continue;
        let fx = 0, fy = 0; const cx = x + .5, cy = y + .5;
        for (let j = -3; j <= 3; j++) for (let i = -3; i <= 3; i++) { const a = bk.get((y + j + MG) * D + x + i + MG); if (!a) continue; for (const s of a) { const dx = s.mx - cx, dy = s.my - cy, w = 1 / (dx * dx + dy * dy + .4); let sx = s.tx, sy = s.ty; if (Math.abs(sx) >= Math.abs(sy) ? sx < 0 : sy < 0) { sx = -sx; sy = -sy; } fx += sx * w; fy += sy * w; } }
        if (!fx && !fy) { let rx = 0, ry = 0; for (let k = 1; k <= 5; k++) { rx += isW(x + k, y) + isW(x - k, y); ry += isW(x, y + k) + isW(x, y - k); } fx = rx >= ry ? 1 : 0; fy = rx >= ry ? 0 : 1; }
        const l = Math.hypot(fx, fy) || 1, k = ((y + MG) * D + x + MG) * 2; flow[k] = fx / l; flow[k + 1] = fy / l;
      } }
    // moving water: streaks of two tones that slide downstream at two speeds. Each has a track of its own, traced along
    // the stream from where it starts for as long as the water is open, so that on a bend the streaks turn with the river.
    const fv = [0, 0], STEP = .12;
    for (let y = -MG + 2; y < N + MG - 2; y++) for (let x = -MG + 2; x < N + MG - 2; x++) {
      if (!wet(x, y)) continue; const r = rngAt(x, y, 60);
      for (let k = 0; k < 7; k++) {
        const px = x + r(), py = y + r(), l0 = r(), ph = r(), sv = r(), tone = k & 1; if (!openAt(px, py)) continue;
        const fw = [], bw = [], reach = (tone ? 9 : 14) + (l0 * 7 | 0);
        let ax = px, ay = py; for (let i = 0; i < reach; i++) { flowAt(ax, ay, fv); const nx = ax + fv[0] * STEP, ny = ay + fv[1] * STEP; if (!openAt(nx, ny)) break; ax = nx; ay = ny; fw.push(ax, ay); }
        ax = px; ay = py; for (let i = 0; i < reach; i++) { flowAt(ax, ay, fv); const nx = ax - fv[0] * STEP, ny = ay - fv[1] * STEP; if (!openAt(nx, ny)) break; ax = nx; ay = ny; bw.push(ax, ay); }
        const n = (fw.length + bw.length) / 2 + 1; if (n < 5) continue;
        const pts = new Float32Array(n * 2); let j = 0, x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
        const add = (qx, qy) => { const X = (qx - qy) * 32, Y = (qx + qy) * 16; pts[j++] = X; pts[j++] = Y; x0 = Math.min(x0, X); x1 = Math.max(x1, X); y0 = Math.min(y0, Y); y1 = Math.max(y1, Y); };
        for (let i = bw.length - 2; i >= 0; i -= 2) add(bw[i], bw[i + 1]); add(px, py); for (let i = 0; i < fw.length; i += 2) add(fw[i], fw[i + 1]);
        const px4 = 4.2, len = tone ? 3 + l0 * l0 * 13 : 7 + l0 * 24;          // a track step is about 4.2 px on the screen
        glints.push({ pts, n, x0, y0, x1, y1, half: len / px4 / 2, ph, sp: (tone ? 15 + sv * 9 : 7 + sv * 4) / ((n - 1) * px4), tone });
      }
    }
    // a wake of two lines trailing downstream from a stone or a bridge pile at ground point (gx, gy), and a slow eddy
    // turning in its lee. Both are measured against the water as drawn: a wake is shortened to end before the bank.
    const wakeAt = (gx, gy, sc, ph, eddy) => {
      flowAt(gx / 32, gy / 32, fv); const a = fv[0], b = fv[1]; if (!onWater(gx + a * 3, gy + b * 3)) return;
      const ok = d => { for (const sd of [-.36, 0, .36]) if (!onWater(gx + (a - b * sd) * d, gy + (b + a * sd) * d)) return false; return true; };
      let reach = 0; while (reach < 26 * sc && ok(reach + 5)) reach += 2;
      if (reach >= 8) wakes.push({ x: gx - gy, y: (gx + gy) / 2, ax: a - b, ay: (a + b) / 2, bx: -b - a, by: (a - b) / 2, s: sc * Math.min(1, reach / (24 * sc)), ph });
      if (eddy) { const R = 3.2 + ph * 2.4, d = 9 * sc + 3, ex = gx + a * d + b * eddy * 3, ey = gy + b * d - a * eddy * 3; let fits = true; for (const [i, j] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) if (!onWater(ex + i * (R + 3), ey + j * (R + 3))) fits = false; if (fits) eddies.push({ x: ex - ey, y: (ex + ey) / 2, r: R, ph: ph * 6.283, dir: eddy }); }
    };
    for (const s of stones) { const q = s.mx + s.nx * (.2 + s.e), w = s.my + s.ny * (.2 + s.e); wakeAt(q * 32, w * 32 + 1.5, .62, hash(s.h1, s.h2, 79), hash(s.h1, s.h2, 83) < .7 ? (s.nx * 1 + s.ny > 0 ? 1 : -1) : 0); }
    for (const s of bankSites) if (hasReed(s) && hash(s.h1, s.h2, 84) < .5) { const q = reedSpot(s); flowAt(q[0], q[1], fv); const R = 3 + hash(s.h1, s.h2, 85) * 2, ex = (q[0] + fv[0] * .3 + s.nx * .12) * 32, ey = (q[1] + fv[1] * .3 + s.ny * .12) * 32; let fits = true; for (const [i, j] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) if (!onWater(ex + i * (R + 3), ey + j * (R + 3))) fits = false; if (fits) eddies.push({ x: ex - ey, y: (ex + ey) / 2, r: R, ph: s.r * 50, dir: s.nx + s.ny > 0 ? 1 : -1 }); }
    // behind each bridge pile that stands in the water
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (isBr(x, y)) {
      const bx = bridgeAlongX(x, y, rdAt);
      for (const u of [.2, .8]) { const gx = (bx ? x + u : x + 1) * 32 + BANK + 1, gy = (bx ? y + 1 : y + u) * 32 + BANK + 1; wakeAt(gx + (bx ? 0 : 2), gy + (bx ? 2 : 0), 1, hash(x, y, 5 + u * 10), 0); }
    }
  }
  // the outline of the owned land; made again only when land is bought
  function deriveLandShape() {
    const isL = (x, y) => (flag(x, y) & OWN) !== 0;
    // it wanders a few pixels either side of the tile edges, in scallops
    landPath = new Path2D(); landEdges = [];
    for (const L of traceLoops((x, y) => x >= 0 && y >= 0 && x < N && y < N && isL(x, y))) {
      const n = L.length, Q = [];
      for (let i = 0; i < n; i++) {
        const a = L[i], b = L[(i + 1) % n], dx = b[0] - a[0], dy = b[1] - a[1], h = k => (hash(a[0] * 3 + dx, a[1] * 3 + dy, 140 + k) - .5) * 2;
        Q.push([a[0] * 32 + h(0) * 2, a[1] * 32 + h(1) * 2]);
        for (let k = 1; k < 3; k++) Q.push([(a[0] + dx * k / 3) * 32 + dx * h(k * 2) * 2.5 - dy * h(k * 2 + 1) * 3.4, (a[1] + dy * k / 3) * 32 + dy * h(k * 2) * 2.5 + dx * h(k * 2 + 1) * 3.4]);
      }
      curveThrough(landPath, Q);
    }
    // How far each tile is from the owned land (two sweeps, 5 for a step and 7 for a diagonal one), and from that the
    // tone of the forest there: 0 by the town, to 3 far off and beyond the edge of the map. The steps between tones
    // are broken up with noise so that they do not show as rings.
    { const dist = new Uint16Array(D * D).fill(60000), at = (x, y) => (y + MG) * D + x + MG;
      for (let y = -MG; y < N + MG; y++) for (let x = -MG; x < N + MG; x++) { const i = at(x, y); if (F[i] & OWN) { dist[i] = 0; continue; } let d = dist[i]; if (x > -MG) d = Math.min(d, dist[i - 1] + 5); if (y > -MG) { d = Math.min(d, dist[i - D] + 5); if (x > -MG) d = Math.min(d, dist[i - D - 1] + 7); if (x < N + MG - 1) d = Math.min(d, dist[i - D + 1] + 7); } dist[i] = d; }
      for (let y = N + MG - 1; y >= -MG; y--) for (let x = N + MG - 1; x >= -MG; x--) { const i = at(x, y); let d = dist[i]; if (x < N + MG - 1) d = Math.min(d, dist[i + 1] + 5); if (y < N + MG - 1) { d = Math.min(d, dist[i + D] + 5); if (x < N + MG - 1) d = Math.min(d, dist[i + D + 1] + 7); if (x > -MG) d = Math.min(d, dist[i + D - 1] + 7); } dist[i] = d;
        const dd = d / 5 + (noise(x, y, 5, 17) - .5) * 6, edge = Math.min(x, y, N - 1 - x, N - 1 - y) + (noise(x, y, 4, 18) - .5) * 4; let t = dd < 3.6 ? 0 : dd < 7.6 ? 1 : dd < 13 ? 2 : 3; if (edge < -3) t = 3; else if (edge < 2 && t < 2) t = 2; TONE[i] = d ? t : 0; } }
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      if (!isL(x, y)) continue; const e = (x0, y0, x1, y1, front) => landEdges.push([x0, y0, x1, y1, front]);
      if (!isL(x, y - 1)) e(x, y, x + 1, y, 0); if (!isL(x - 1, y)) e(x, y, x, y + 1, 0); if (!isL(x + 1, y)) e(x + 1, y, x + 1, y + 1, 1); if (!isL(x, y + 1)) e(x, y + 1, x + 1, y + 1, 2);
    }
  }

  // ===================================================================================================================
  // GROUND BLOCKS
  // ===================================================================================================================
  const CW = 384, CHH = 256, PAD = 1, MAXPX = 15e6;
  const blocks = new Map(), spare = []; let scratchA = null, scratchB = null, usedPx = 0, tick = 0, job = null, everBuilt = false;
  // every tile whose diamond may touch the rectangle (in map pixels), back to front
  function tilesIn(x0, y0, x1, y1, fn) {
    const u0 = Math.floor(y0 / 16) - 2, u1 = Math.ceil(y1 / 16), w0 = Math.floor(x0 / 32) - 1, w1 = Math.ceil(x1 / 32) + 1;
    for (let u = u0; u <= u1; u++) for (let w = w0; w <= w1; w++) { if ((u + w) & 1) continue; fn((u + w) >> 1, (u - w) >> 1); }
  }
  function blockSig(b) {
    let h = RF ? 5 : 3; tilesIn(b.x0 - 200, b.y0 - 110, b.x1 + 200, b.y1 + 110, (x, y) => { const i = (y + MG) * D + x + MG; if (x < -MG || y < -MG || x >= N + MG || y >= N + MG) return; h = Math.imul(h ^ F[i] ^ (EI[i] << 6) ^ ET[i] ^ (TONE[i] << 9), 16777619); }); return h;
  }
  const GRASS = G.grass, FLOOR = K.mix(LF.dark, LF.deep, .32), ROUGH = K.mix(G.grassDark, LF.dark, .5);
  const BLOTL = [G.grassLight, K.mix(G.grassDark, G.grass, .25), '#b9e45f', K.mix(G.grass, '#48b86a', .5)], BLOTF = [LF.deep, K.mix(LF.dark, G.grassDark, .5), LF.pineDark];
  // a round soft dot of one colour, strongest in the middle (mid: how strong half-way out), made once
  const dots = {};
  const softDot = (col, mid, inner) => { const k = col + (mid || '') + (inner || ''); let c = dots[k]; if (!c) { c = dots[k] = mkc(96, 96); const q = c.getContext('2d'), gr = q.createRadialGradient(48, 48, 48 * (inner || 0), 48, 48, 48); gr.addColorStop(0, K.alpha(col, 1)); if (mid) gr.addColorStop(.55, K.alpha(col, mid)); gr.addColorStop(1, K.alpha(col, 0)); q.fillStyle = gr; q.fillRect(0, 0, 96, 96); } return c; };

  // The picture of one block is made in stages, and every stage that goes over many tiles or trees in slices: it works
  // through them a row at a time and stops when it has had SLICE ms, to carry on where it left off the next time it is
  // called. So a block made while the map is being panned never takes more than a few ms from any one frame.
  // Each stage is a generator; "yield" is where it may be interrupted. A stage is called until it reports that it is done.
  const SLICE = 3.2; let sliceT = 0, spriteMade = 0;
  const over = () => performance.now() - sliceT > SLICE;
  // fn(tx, ty) for every tile whose diamond may touch the rectangle, back to front, pausing between rows when time is up.
  // setup() is called before the first row and after every pause, end() before every pause and after the last row.
  function* rowsG(X0, Y0, X1, Y1, fn, setup, end) {
    const u0 = Math.floor(Y0 / 16) - 2, u1 = Math.ceil(Y1 / 16), w0 = Math.floor(X0 / 32) - 1, w1 = Math.ceil(X1 / 32) + 1; if (setup) setup();
    for (let u = u0; u <= u1; u++) { for (let w = w0; w <= w1; w++) { if ((u + w) & 1) continue; fn((u + w) >> 1, (u - w) >> 1); } if (u < u1 && over()) { if (end) end(); yield; if (setup) setup(); } }
    if (end) end();
  }
  function blockSteps(b, c) {
    const cs = b.cs, g = c.getContext('2d'), x0 = b.x0 - PAD, y0 = b.y0 - PAD, x1 = b.x1 + PAD, y1 = b.y1 + PAD;
    const base = q => q.setTransform(cs, 0, 0, cs, -x0 * cs, -y0 * cs);
    const begin = () => { base(g); g.imageSmoothingQuality = 'high'; g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; g.lineJoin = g.lineCap = 'round'; g.setLineDash([]); };
    const stage = f => { let it = null; return () => { begin(); sliceT = performance.now(); if (!it) it = f(); return !it.next().done; }; };
    // tonal patches: soft blots of a few fixed colours, each a ready-made picture turned and squashed
    const blot = land => (tx, ty) => {
      if (tx % 3 || ty % 3) return; const r = rngAt(tx, ty, land ? 5 : 6);
      for (let k = 0; k < 4; k++) {
        const cx = (tx + r() * 3) * 32, cy = (ty + r() * 3) * 32, rad = (26 + r() * 52), t = r(), a = land ? .34 + r() * .3 : .3 + r() * .25;
        const col = land ? (t < .42 ? BLOTL[0] : t < .7 ? BLOTL[1] : t < .88 ? BLOTL[2] : BLOTL[3]) : (t < .4 ? BLOTF[0] : t < .8 ? BLOTF[1] : BLOTF[2]);
        g.save(); g.translate(cx, cy); g.rotate(r() * 3); g.scale(1, .55 + r() * .4); g.globalAlpha = a; g.drawImage(softDot(col, .62), -rad, -rad, rad * 2, rad * 2); g.restore();
      }
    };
    const inLand = () => { g.save(); TT(g); g.clip(landPath); }, outLand = () => { g.globalAlpha = 1; g.restore(); };
    return [
      stage(function* () {             // forest floor
        g.fillStyle = FLOOR; g.fillRect(x0, y0, x1 - x0, y1 - y0);
        yield* rowsG(x0 - 130, y0 - 70, x1 + 130, y1 + 70, blot(false), () => { g.save(); TT(g); }, outLand);
      }),
      stage(function* () {             // a band of rough grass where the owned land ends, then the land itself
        g.save(); TT(g); g.strokeStyle = K.alpha(LF.deep, .2); g.lineWidth = 17; g.stroke(landPath); g.strokeStyle = K.alpha(ROUGH, .9); g.lineWidth = 7; g.stroke(landPath);
        g.clip(landPath); g.fillStyle = GRASS; g.fillRect(-MG * 32, -MG * 32, D * 32, D * 32); g.restore();
        yield* rowsG(x0 - 130, y0 - 70, x1 + 130, y1 + 70, blot(true), inLand, outLand);
      }),
      stage(function* () {             // its paler rim, patches of lawn and long grass, and the footpaths worn into it
        inLand(); g.strokeStyle = K.alpha(G.grassLight, .55); g.lineWidth = 9; g.stroke(landPath);
        tilesIn(x0 - 80, y0 - 50, x1 + 80, y1 + 50, (tx, ty) => { if (!(tx & 3) && !(ty & 3)) lawnPatch(g, tx, ty, 0); });
        for (const tr of trails) if (tr.x1 >= x0 - 8 && tr.x0 <= x1 + 8 && tr.y1 >= y0 - 8 && tr.y0 <= y1 + 8) trailGround(g, tr);
        outLand();
      }),
      stage(function* () {             // small things in the grass
        yield* rowsG(x0 - 8, y0 - 8, x1 + 8, y1 + 8, (tx, ty) => { const f = flag(tx, ty); if (f & (WATER | ROAD)) return; if (f & OWN) { const id = entId(tx, ty); if (!id || (ents.get(id) || {}).kind === 'decor') grassTile(g, tx, ty, (f & GARD) && !bareGarden.has(tkey(tx, ty))); } });
      }),
      stage(function* () {             // drifts of flowers, what grows on the patches, and what breaks up the boundary of the land
        yield* rowsG(x0 - 80, y0 - 50, x1 + 80, y1 + 50, (tx, ty) => { if (tx % 4 === 0 && ty % 4 === 0) { drift(g, tx, ty); lawnPatch(g, tx, ty, 1); } });
        if (over()) yield;
        for (const e of landEdges) { const p = pt(e[0], e[1], 0); if (p.x > x0 - 40 && p.x < x1 + 40 && p.y > y0 - 30 && p.y < y1 + 30) edgeDress(g, e); }
        tilesIn(x0 - 40, y0 - 30, x1 + 40, y1 + 10, (tx, ty) => { const e = ents.get(entId(tx, ty)); if (e && (e.type === 'tree' || e.type === 'pine') && !rGot(e.type, e.id)) pool(g, tx + .5, ty + .5, e.type === 'tree' ? .8 : .62, .26); });          // (a rendered tree has its shadow in the picture)
      }),
      stage(function* () { yield* forestGroundG(g, x0, y0, x1, y1); }),
      stage(function* () { drawRiver(g, x0, y0, x1, y1, 0); yield; drawRiver(g, x0, y0, x1, y1, 1); }),
      stage(function* () { gardenGround(g, x0, y0, x1, y1); yield* drawRoadsG(g, c, base, x0, y0, x1, y1); yield; decorGround(g, x0, y0, x1, y1); }),
      stage(function* () { yield* drawForestG(g, x0, y0, x1, y1); })
    ];
  }
  const blockCanvas = cs => { const W = Math.ceil((CW + 2 * PAD) * cs), H = Math.ceil((CHH + 2 * PAD) * cs); for (let i = 0; i < spare.length; i++) if (spare[i].width === W && spare[i].height === H) return spare.splice(i, 1)[0]; const c = mkc(W, H); usedPx += W * H; return c; };
  const dropCanvas = c => { if (!c) return; if (spare.length < 3) spare.push(c); else { usedPx -= c.width * c.height; c.width = c.height = 0; } };
  const startJob = b => { const c = blockCanvas(b.cs); job = { b, c, steps: blockSteps(b, c), i: 0, epoch }; };
  // work on the block in hand for up to `budget` ms (always at least one step)
  function stepJob(budget, t0) {
    const j = job; if (!j) return;
    if (j.epoch !== epoch || blocks.get(j.b.key) !== j.b) { dropCanvas(j.c); job = null; return; }
    do { const a = performance.now(), i = j.i; if (!j.steps[i]()) j.i++; LANDAPI.prof[i] = Math.max(LANDAPI.prof[i] || 0, performance.now() - a); } while (j.i < j.steps.length && performance.now() - t0 < budget);
    if (j.i < j.steps.length) return;
    const b = j.b; dropCanvas(b.c); b.c = j.c; b.sig = blockSig(b); b.epoch = epoch; b.built = true; job = null; everBuilt = true;
  }
  const buildNow = b => { if (job) { dropCanvas(job.c); job = null; } startJob(b); stepJob(1e9, 0); };
  const blockAt = (cs, i, j) => { const key = cs + ':' + i + ':' + j; let b = blocks.get(key); if (!b) { b = { key, cs, i, j, x0: i * CW, y0: j * CHH, x1: (i + 1) * CW, y1: (j + 1) * CHH, c: null, built: false, sig: 0, epoch: -1, used: 0 }; blocks.set(key, b); }
    if (b.built && b.epoch !== epoch) { if (blockSig(b) === b.sig) b.epoch = epoch; else b.built = false; } return b; };
  const pool = (g, tx, ty, r, a) => { const p = pt(tx, ty, 0), R = r * 45; g.globalAlpha = a; g.drawImage(softDot(LF.deep, 0, .2), p.x - R, p.y - R / 2, R * 2, R); g.globalAlpha = 1; };

  // ---- grass details ----
  const FLOWERC = [AC.white, AC.sun, AC.pink, AC.violet, AC.white, AC.poppy, AC.sky];
  function blade(g, x, y, s, col) { g.strokeStyle = col; g.lineWidth = 1; g.beginPath(); g.moveTo(x - 2 * s, y); g.quadraticCurveTo(x - 2.2 * s, y - 2 * s, x - 3.4 * s, y - 3.4 * s); g.moveTo(x, y); g.lineTo(x + .2 * s, y - 4.6 * s); g.moveTo(x + 2 * s, y); g.quadraticCurveTo(x + 2.2 * s, y - 2 * s, x + 3.6 * s, y - 3 * s); g.stroke(); }
  function tinyFlower(g, x, y, col, s) { g.strokeStyle = LF.dark; g.lineWidth = .8; g.beginPath(); g.moveTo(x, y); g.lineTo(x, y - 2.6 * s); g.stroke(); g.fillStyle = col; g.beginPath(); for (let k = 0; k < 5; k++) { const a = k * 1.257; g.moveTo(x + Math.cos(a) * 1.1 * s + .95 * s, y - 3.2 * s + Math.sin(a) * 1.1 * s); g.arc(x + Math.cos(a) * 1.1 * s, y - 3.2 * s + Math.sin(a) * 1.1 * s, .95 * s, 0, 7); } g.fill(); g.fillStyle = col === AC.sun ? AC.orange : AC.sun; g.beginPath(); g.arc(x, y - 3.2 * s, .8 * s, 0, 7); g.fill(); }
  function clover(g, x, y, r) { g.fillStyle = K.mix(G.grassDark, LF.dark, .5); g.beginPath(); for (let k = 0; k < 6; k++) { const cx = x + (r() - .5) * 11, cy = y + (r() - .5) * 5.5; for (let j = 0; j < 3; j++) { const a = j * 2.094 + k; g.moveTo(cx + Math.cos(a) * 1.1 + 1, cy + Math.sin(a) * .7); g.arc(cx + Math.cos(a) * 1.1, cy + Math.sin(a) * .7, 1, 0, 7); } } g.fill(); }
  function pebble(g, x, y, s, col) { col = col || P.wall.stone; el(g, x + .8 * s, y + .5 * s, 2.6 * s, 1.5 * s, K.alpha(P.shadow, .22)); el(g, x, y, 2.4 * s, 1.6 * s, K.shade(col, -.2)); el(g, x - .3 * s, y - .5 * s, 2 * s, 1.15 * s, K.shade(col, .12)); el(g, x - .8 * s, y - .8 * s, .8 * s, .45 * s, K.alpha(P.light, .7)); }
  function grassTile(g, tx, ty, lawn) {
    const r = rngAt(tx, ty, 11), at = () => pt(tx + .06 + r() * .88, ty + .06 + r() * .88, 0);
    if (lawn) { g.save(); TT(g); g.beginPath(); g.rect(tx * 32, ty * 32, 32, 32); g.clip(); g.fillStyle = K.alpha(G.grassLight, .5); g.fillRect(tx * 32, ty * 32, 32, 32); g.fillStyle = K.alpha('#c4ec6a', .4); for (let k = 0; k < 4; k++) g.fillRect(tx * 32 + k * 8, ty * 32, 4, 32); g.restore(); }
    const n = lawn ? 1 : 2 + (r() * 3 | 0);
    for (let i = 0; i < n; i++) { const p = at(), t = r(); blade(g, p.x, p.y, .7 + r() * .5, t < .55 ? K.shade(G.grassDark, -.04) : t < .8 ? K.mix(G.grassDark, LF.dark, .5) : G.grassLight); }
    if (lawn) return;
    if (r() < .26) { const p = at(); clover(g, p.x, p.y, r); }
    if (r() < .2) { const p = at(), c = FLOWERC[r() * FLOWERC.length | 0], m = 1 + (r() * 3 | 0); for (let i = 0; i < m; i++) tinyFlower(g, p.x + (r() - .5) * 12, p.y + (r() - .5) * 6, c, .8 + r() * .3); }
    if (r() < .05) { const p = at(); pebble(g, p.x, p.y, .7 + r() * .5); if (r() < .5) pebble(g, p.x + 4, p.y + 1.5, .5); }
    if (r() < .1) { const p = at(); g.fillStyle = K.alpha(G.grassLight, .8); for (let i = 0; i < 5; i++) { g.beginPath(); g.ellipse(p.x + (r() - .5) * 14, p.y + (r() - .5) * 7, 1.6, .7, 0, 0, 7); g.fill(); } }
    // now and then a molehill or two, or a stone standing out of the turf
    const k = hash(tx, ty, 14); if (entId(tx, ty) || (flag(tx, ty) & TRAIL)) return;
    if (k < .015) { for (let i = 0, m = 1 + (r() * 2.2 | 0); i < m; i++) { const p = pt(tx + .25 + r() * .5, ty + .25 + r() * .5, 0), q = .8 + r() * .5; molehill(g, p.x, p.y, q); } }
    else if (k < .032 && RF) { const p = pt(tx + .5, ty + .5, 0); drawPic(g, rPic('rock', (k * 9999 | 0) % 3, ROCKF), p.x, p.y, .5 + r() * .25); }
    else if (k < .032) { const p = pt(tx + .5, ty + .5, 0); boulder(g, p.x, p.y, .5 + r() * .4, r() < .5 ? P.wall.stone : P.wall.stoneWarm, (k * 9999) | 0); if (r() < .6) pebble(g, p.x + 8, p.y + 2.5, .8, P.wall.stone); }
  }
  function molehill(g, x, y, s) {
    el(g, x + 1.4 * s, y + .8 * s, 5.4 * s, 2.2 * s, K.alpha(P.shadow, .2)); g.fillStyle = G.soilDark; g.beginPath(); g.moveTo(x - 5 * s, y + .6 * s); g.quadraticCurveTo(x - 2.6 * s, y - 4.6 * s, x, y - 4.4 * s); g.quadraticCurveTo(x + 2.8 * s, y - 4.4 * s, x + 5 * s, y + .6 * s); g.quadraticCurveTo(x, y + 2.4 * s, x - 5 * s, y + .6 * s); g.fill();
    g.fillStyle = G.soil; g.beginPath(); g.moveTo(x - 4 * s, y - .2 * s); g.quadraticCurveTo(x - 2.4 * s, y - 4 * s, x - .4 * s, y - 3.9 * s); g.quadraticCurveTo(x + 1 * s, y - 2 * s, x - .6 * s, y + .9 * s); g.quadraticCurveTo(x - 2.6 * s, y + 1 * s, x - 4 * s, y - .2 * s); g.fill();
    g.fillStyle = G.soilLight; g.fillRect(x - 2.2 * s, y - 2.8 * s, 1.1, .9); g.fillRect(x - 3.4 * s, y - .6 * s, .9, .8); g.fillStyle = G.soilDark; g.fillRect(x + 5.4 * s, y + 1.2 * s, 1, .8); g.fillRect(x - 6.2 * s, y + 1 * s, 1, .8); g.fillRect(x + 3.2 * s, y + 2.4 * s, .9, .8);
  }
  // In about half of every 4 x 4 tiles of open land: a patch of lawn that has been mown in stripes, a patch left to
  // grow long with seed heads, or a patch of clover and daisies. part 0: its colour on the ground, 1: what stands on it.
  function lawnPatch(g, tx, ty, part) {
    const h = k => hash(tx, ty, 150 + k); if (h(0) > .52) return; const cx = tx + .8 + h(1) * 2.4, cy = ty + .8 + h(2) * 2.4, fx = Math.floor(cx), fy = Math.floor(cy);
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const f = flag(fx + i, fy + j); if ((f & (OWN | WATER | ROAD | GARD)) !== OWN || (!i && !j && entId(fx, fy))) return; }
    const kind = h(3) < .4 ? 0 : h(3) < .75 ? 1 : 2, R = (kind === 0 ? 22 : 17) + h(4) * 14, sd = tx * 91 + ty, open = (x, y) => freeTile(Math.floor(x), Math.floor(y)) && !(flag(Math.floor(x), Math.floor(y)) & (GARD | TRAIL));
    if (!part) {                       // called with the ground transform set and the land as the clip
      if (kind === 0) { patch(g, cx * 32, cy * 32, R * 1.06, sd, K.alpha(G.grassDark, .28)); patchPath(g, cx * 32, cy * 32, R, sd); g.fillStyle = K.alpha(K.mix(G.grass, G.grassLight, .7), .75); g.fill(); g.save(); g.clip(); g.translate(cx * 32, cy * 32); g.rotate(h(5) < .5 ? 0 : PI / 2); g.fillStyle = K.alpha('#c4ec6a', .34); for (let k = -8; k < 8; k += 2) g.fillRect(-60, k * 6, 120, 6); g.restore(); }
      else if (kind === 1) { patch(g, cx * 32, cy * 32, R, sd, K.alpha(K.mix(G.grassDark, LF.dark, .3), .5)); patch(g, cx * 32 - 2, cy * 32 - 2, R * .7, sd + 3, K.alpha(G.grassDark, .4)); }
      else patch(g, cx * 32, cy * 32, R, sd, K.alpha(K.mix(G.grassDark, LF.mid, .5), .42));
      return;
    }
    const r = rngAt(tx, ty, 151), list = [], spot = lim => { const a = r() * 6.283, q = Math.sqrt(r()) * R / 32 * lim; return [cx + Math.cos(a) * q, cy + Math.sin(a) * q]; };
    if (kind === 1) { for (let i = 0; i < 34; i++) { const q = spot(.95), t = r(); if (open(q[0], q[1])) list.push([q, 0, t]); } for (let i = 0; i < 9; i++) { const q = spot(.8), t = r(); if (open(q[0], q[1])) list.push([q, 1, t]); } }
    else if (kind === 2) { for (let i = 0; i < 7; i++) { const q = spot(.9), t = r(); if (open(q[0], q[1])) list.push([q, 2, t]); } for (let i = 0; i < 12; i++) { const q = spot(.9), t = r(); if (open(q[0], q[1])) list.push([q, 3, t]); } }
    else for (let i = 0; i < 5; i++) { const q = spot(1.05), t = r(); if (open(q[0], q[1])) list.push([q, 0, t * .3]); }
    list.sort((a, b) => a[0][0] + a[0][1] - b[0][0] - b[0][1]);
    for (const [q, what, t] of list) { const p = pt(q[0], q[1], 0);
      if (what === 0) blade(g, p.x, p.y, 1.3 + t * 1.1, t < .45 ? K.mix(G.grassDark, LF.dark, .5) : t < .8 ? K.shade(G.grassDark, -.03) : G.grassLight);
      else if (what === 1) { const hh = 6 + t * 4, l = (t - .5) * 3; g.strokeStyle = K.mix(G.grassDark, P.roof.straw, .45); g.lineWidth = .9; g.beginPath(); g.moveTo(p.x, p.y); g.quadraticCurveTo(p.x, p.y - hh * .6, p.x + l, p.y - hh); g.stroke(); g.fillStyle = P.roof.straw; g.beginPath(); g.ellipse(p.x + l, p.y - hh - 1, 1.1, 2.1, l * .15, 0, 7); g.fill(); }
      else if (what === 2) clover(g, p.x, p.y, r); else tinyFlower(g, p.x, p.y, AC.white, .8 + t * .3); }
  }
  // a footpath worn into the grass: a pale band, bare earth along the middle where it is walked most, and a few stones
  function trailGround(g, tr) {
    const P0 = tr.pts, line = () => { g.beginPath(); g.moveTo(P0[0][0] * 32, P0[0][1] * 32); for (let i = 1; i < P0.length; i++) g.lineTo(P0[i][0] * 32, P0[i][1] * 32); };
    g.lineCap = g.lineJoin = 'round'; line(); g.strokeStyle = K.alpha(K.mix(G.grassLight, G.dirt, .35), .5); g.lineWidth = 8.5; g.stroke();
    g.strokeStyle = K.alpha(K.mix(G.grass, G.dirt, .62), .62); g.lineWidth = 4.6; g.setLineDash([17, 3, 9, 2, 24, 4]); g.lineDashOffset = tr.seed % 31; g.stroke();
    g.strokeStyle = K.alpha(G.dirt, .6); g.lineWidth = 2.1; g.setLineDash([7, 6, 13, 9, 4, 8]); g.stroke(); g.setLineDash([]); g.lineDashOffset = 0;
    const r = K.rng(tr.seed + 2); for (let i = 2; i < P0.length - 2; i += 3) { if (r() < .5) continue; const q = P0[i]; g.fillStyle = r() < .5 ? K.alpha(K.shade(G.dirt, .2), .8) : K.alpha(K.shade(G.dirt, -.2), .6); g.fillRect(q[0] * 32 + (r() - .5) * 5, q[1] * 32 + (r() - .5) * 5, 1.3, 1.3); }
  }
  let trails = [];
  // Footpaths between buildings that no road serves: from each building's door (or the end of its garden path) to the
  // nearest other one, and to the next nearest if that is close. A path bends a little, keeps to open grass and is left
  // out if it cannot. Tiles it crosses are flagged, so that a block of ground is redrawn when a path through it changes.
  function deriveTrails() {
    trails = []; const ends = [], nearRoad = (x, y) => { for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) if (flag(Math.floor(x) + i, Math.floor(y) + j) & ROAD) return true; return false; };
    const open = (x, y) => { const fx = Math.floor(x), fy = Math.floor(y); return freeTile(fx, fy) && !(flag(fx, fy) & GARD); };
    const gp = new Map(); for (const p of gpaths) gp.set(p.seed, p);
    for (const e of [...ents.values()].sort((a, b) => a.id - b.id)) { if (!e.kind || e.kind === 'decor') continue; let q = null; const p = gp.get(e.id);
      if (p) { const l = Math.hypot(p.x1 - p.x0, p.y1 - p.y0) || 1; q = [p.x1 + (p.x1 - p.x0) / l * .3, p.y1 + (p.y1 - p.y0) / l * .3]; }
      else for (const c of e.kind === 'field' ? [[e.x + e.w / 2, e.y + e.h + .3], [e.x + e.w + .3, e.y + e.h / 2], [e.x + e.w / 2, e.y - .3], [e.x - .3, e.y + e.h / 2]] : [[e.x + e.w * .5, e.y + e.h + .35], [e.x + e.w + .35, e.y + e.h * .5]]) if (open(c[0], c[1])) { q = c; break; }
      if (q && open(q[0], q[1]) && !nearRoad(q[0], q[1])) ends.push({ x: q[0], y: q[1], id: e.id, field: e.kind === 'field' }); }
    const done = new Set();
    const tryPath = (a, b) => { const key = Math.min(a.id, b.id) + ':' + Math.max(a.id, b.id); if (done.has(key)) return; done.add(key);
      const dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy), sgn = hash(a.id, b.id, 160) < .5 ? 1 : -1;
      for (const bend of [sgn * .16, -sgn * .16, 0, sgn * .34, -sgn * .34]) { const mx = (a.x + b.x) / 2 - dy * bend, my = (a.y + b.y) / 2 + dx * bend, n = Math.max(8, Math.ceil(len * 4)), pts = []; let ok = true;
        for (let i = 0; i <= n && ok; i++) { const t = i / n, u = 1 - t, x = u * u * a.x + 2 * u * t * mx + t * t * b.x + Math.sin(t * 9 + a.id) * .05, y = u * u * a.y + 2 * u * t * my + t * t * b.y + Math.cos(t * 7 + b.id) * .05; if (!open(x, y)) ok = false; pts.push([x, y]); }
        if (!ok) continue; let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const q of pts) { const X = (q[0] - q[1]) * 32, Y = (q[0] + q[1]) * 16; x0 = Math.min(x0, X); x1 = Math.max(x1, X); y0 = Math.min(y0, Y); y1 = Math.max(y1, Y); F[tkey(Math.floor(q[0]), Math.floor(q[1]))] |= TRAIL; }
        trails.push({ pts, x0, y0, x1, y1, seed: (a.id * 31 + b.id * 17) & 1023 }); return; } };
    for (const a of ends) { const o = ends.filter(b => b.id !== a.id && !(a.field && b.field)).map(b => [Math.hypot(b.x - a.x, b.y - a.y), b]).sort((p, q) => p[0] - q[0]);
      if (o[0] && o[0][0] < 10 && o[0][0] > .8) tryPath(a, o[0][1]); if (o[1] && o[1][0] < 6.5 && o[1][0] > .8) tryPath(a, o[1][1]); }
  }
  // a drift of one kind of wild flower, or a patch of long grass, a few to every 4 x 4 tiles
  function drift(g, tx, ty) {
    const r = rngAt(tx, ty, 13);
    for (let d = 0; d < 2; d++) {
      const cx = tx + r() * 4, cy = ty + r() * 4, kind = r(), col = FLOWERC[r() * FLOWERC.length | 0], n = 7 + (r() * 9 | 0), sp = .5 + r() * .7, list = [];
      for (let i = 0; i < n; i++) { const a = r() * 6.283, q = Math.sqrt(r()) * sp, x = cx + Math.cos(a) * q * 1.3, y = cy + Math.sin(a) * q; const f = flag(Math.floor(x), Math.floor(y)); if ((f & (OWN | WATER | ROAD)) !== OWN || entId(Math.floor(x), Math.floor(y))) continue; list.push([x, y]); }
      list.sort((a, b) => a[0] + a[1] - b[0] - b[1]);
      for (const [x, y] of list) { const p = pt(x, y, 0); if (kind < .7) tinyFlower(g, p.x, p.y, col, .85 + r() * .35); else blade(g, p.x, p.y, 1.1 + r() * .5, r() < .5 ? K.mix(G.grassDark, LF.dark, .4) : K.shade(G.grassDark, -.03)); }
    }
  }
  // the boundary of the owned land: clumps of long grass, stones, flowers and tongues of turf that straddle it
  function edgeDress(g, e) {
    const r = rngAt(e[0] * 3 + e[2], e[1] * 3 + e[3], 17), n = 5 + (r() * 3 | 0), dx = e[2] - e[0], dy = e[3] - e[1];
    for (let i = 0; i < n; i++) {
      const t = (i + r()) / n, off = (r() - .5) * .3, x = e[0] + dx * t - dy * off, y = e[1] + dy * t + dx * off, fx = Math.floor(x), fy = Math.floor(y), f = flag(fx, fy), k = r(), u = r(), w = r();
      if (f & (WATER | ROAD | GLADE) || entId(fx, fy) || (flag(Math.floor(x + .2), Math.floor(y + .2)) | flag(Math.floor(x - .2), Math.floor(y - .2))) & (WATER | ROAD)) continue;
      const p = pt(x, y, 0), own = f & OWN;
      if (k < .3) { el(g, p.x, p.y, 4.5 + u * 4, 2.2 + w * 1.6, own ? ROUGH : (u < .5 ? GRASS : K.mix(G.grass, G.grassLight, .5))); blade(g, p.x - 1, p.y + .6, 1 + w * .5, own ? LF.dark : G.grassDark); }
      else if (k < .62) { const c = own ? (u < .5 ? K.mix(G.grassDark, LF.dark, .45) : K.shade(G.grassDark, -.03)) : (u < .5 ? G.grassDark : K.mix(G.grass, G.grassLight, .4)); blade(g, p.x, p.y, 1.25 + w * .7, c); if (u > .3) blade(g, p.x + 3.6, p.y + .9, 1 + w * .5, c); }
      else if (k < .76) pebble(g, p.x, p.y, .8 + u * .7, w < .5 ? P.wall.stoneWarm : P.wall.stone);
      else if (k < .9) { tinyFlower(g, p.x, p.y, FLOWERC[u * 7 | 0], 1); if (w < .5) tinyFlower(g, p.x + 3.4, p.y + 1.2, FLOWERC[u * 7 | 0], .85); }
      else { blade(g, p.x, p.y, 1.7, K.mix(G.grassDark, LF.dark, .6)); blade(g, p.x + 2.4, p.y - .8, 1.3, LF.dark); }
    }
  }

  // ---- river ----
  // part 0: the banks and the water; part 1: what is mirrored in it, and the stones and lilies at its edge
  function drawRiver(g, x0, y0, x1, y1, part) {
    let any = false; tilesIn(x0 - 40, y0 - 30, x1 + 40, y1 + 30, (tx, ty) => { if (flag(tx, ty) & WATER) any = true; }); if (!any) return;
    g.save(); TT(g); g.lineJoin = 'round'; g.lineCap = 'round';
    if (part) { g.save(); g.clip(riverPath); g.clip(riverLow); } else {
    // banks: a grassy lip all round, sandy beaches here and there
    g.strokeStyle = K.mix(G.grassDark, LF.dark, .45); g.lineWidth = 9; g.stroke(riverPath);
    g.strokeStyle = K.shade(G.bank, -.08); g.lineWidth = 17; g.stroke(sandPath); g.strokeStyle = G.sand; g.lineWidth = 13.5; g.stroke(sandPath);
    g.strokeStyle = K.shade(G.grassLight, .1); g.lineWidth = 2; g.setLineDash([7, 9, 3, 6]); g.stroke(riverPath); g.setLineDash([]);
    g.save(); g.clip(riverPath);
    g.fillStyle = K.shade(G.bank, -.3); g.fillRect(-MG * 32, -MG * 32, D * 32, D * 32);                     // the far bank's earth face
    g.strokeStyle = K.shade(G.bank, -.12); g.lineWidth = 3.4; g.stroke(riverPath);
    g.clip(riverLow);
    g.fillStyle = G.water3; g.fillRect(-MG * 32, -MG * 32, D * 32, D * 32);
    // depth: the wide bands follow a smoother line than the bank, so they do not repeat each of its turns
    const band = (a, b, w, col) => { g.strokeStyle = col; g.lineWidth = w; g.stroke(a); g.stroke(b); };
    band(riverSoft, softLow, 50, K.mix(G.water3, G.water2, .5)); band(riverSoft, softLow, 38, G.water2); band(riverPath, riverLow, 22, K.mix(G.water2, G.water1, .55)); band(riverPath, riverLow, 13, G.water1); band(riverPath, riverLow, 6, K.mix(G.water1, G.sand, .5));
    band(riverPath, riverLow, 1.8, K.alpha(G.foam, .5));
    // What stands over the water shows in it. The far bank is mirrored as a soft dark strip lying under it (the path
    // moved down the screen puts the strip inside the water at the far bank and outside it at the near one), broken by
    // two lines of ripples; then the trees and reeds of that bank, each a stack of dark slices.
    g.save(); g.translate(7.5, 7.5); g.strokeStyle = K.alpha(REFL, .26); g.lineWidth = 15; g.stroke(riverLow); g.translate(-3, -3); g.strokeStyle = K.alpha(REFL, .3); g.lineWidth = 7.5; g.stroke(riverLow);
    g.strokeStyle = K.alpha(G.water2, .6); g.lineWidth = 1.1; g.setLineDash([6, 5, 2, 8]); g.translate(1.5, 1.5); g.stroke(riverLow); g.translate(4.5, 4.5); g.lineDashOffset = 7; g.strokeStyle = K.alpha(G.water2, .45); g.stroke(riverLow); g.setLineDash([]); g.lineDashOffset = 0; g.restore();
    g.restore(); g.restore(); return; }
    g.transform(.5, -.5, 1, 1, 0, 0);                       // back to screen directions, still cut to the water
    reflections(g, x0, y0, x1, y1);
    g.restore(); g.restore();
    // stones, lily pads and pebbles at the banks
    for (const s of bankSites) {
      const c = siteAt(s, 0, 0); if (c.x < x0 - 30 || c.x > x1 + 30 || c.y < y0 - 30 || c.y > y1 + 30 || s.road) continue;
      const r = rngAt(s.h1, s.h2, 81), at = (dIn, along) => siteAt(s, dIn, along);
      if (s.r < .16) { const p = at(.14 + r() * .08, (r() - .5) * .3), col = r() < .5 ? P.wall.stone : P.wall.stoneBlue, k = 1.5 + r() * 1.1; el(g, p.x, p.y + 1.4, 3.6 * k, 1.5 * k, K.alpha(G.foam, .8)); pebble(g, p.x, p.y - k * .6, k, col); if (r() < .6) { const q = at(.1, .22); pebble(g, q.x, q.y, .8, col); } }
      else if (s.r < .3) { const n = 2 + (r() * 3 | 0); for (let i = 0; i < n; i++) { const p = at(.14 + r() * .22, (r() - .5) * .5), k = .8 + r() * .5; lily(g, p.x, p.y, k, r() * 6.283, r() < .35 ? (r() < .5 ? AC.pink : AC.white) : null); } }
      else if (s.r < .42) { for (let i = 0; i < 3; i++) { const p = at(-.1 - r() * .1, (r() - .5) * .6); pebble(g, p.x, p.y, .55 + r() * .5, r() < .5 ? P.wall.stoneWarm : P.wall.stone); } }
      else if (s.r > .9) { const p = at(-.16, (r() - .5) * .5); blade(g, p.x, p.y, 1.4, K.mix(G.grassDark, LF.dark, .6)); tinyFlower(g, p.x + 4, p.y + 1, AC.sun, 1); }
    }
  }
  // the mirror image of one standing thing in the water below it: slices of dark with water between them, narrowing
  // towards the far end for a fir. (x, y): its foot on the screen, h: its height, R: its half width.
  const REFL = K.mix(LF.deep, G.water3, .42);
  function mirror(g, x, y, h, R, taper, seed) {
    const n = Math.max(3, Math.round(h / 6.5)), r = K.rng(seed), th = h / n;
    for (let k = 0; k < n; k++) { const v = (k + .5) / n, wd = (taper ? R * (1.05 - v * .9) : R * Math.sqrt(Math.max(.05, 1 - Math.pow(v * 2.1 - 1.25, 2) * .8)) * (v < .22 ? .35 : 1)) * (.86 + r() * .28), dx = (r() - .5) * 3;
      g.fillStyle = K.alpha(REFL, (.5 - v * .26)); g.beginPath(); g.ellipse(x + dx, y + (k + .5) * th + 1, wd, Math.max(.9, th * (.44 - v * .1)), 0, 0, 7); g.fill(); }
  }
  // The image of a thing on the bank starts where the water starts below it (found by stepping down the screen from
  // its foot), and is the shorter the further back from the water the thing stands.
  function reflections(g, x0, y0, x1, y1) {
    const nearW = (tx, ty) => { for (let j = 0; j <= 2; j++) for (let i = 0; i <= 2; i++) if (flag(tx + i, ty + j) & WATER) return true; return false; };
    const cast = (tx, ty, h, R, taper, seed) => { const gx = tx * 32, gy = ty * 32; let e = -1; for (let k = 2; k <= 50; k += 3) if (onWater(gx + k, gy + k)) { e = k; break; } if (e < 0) return; const hh = h - e * .55; if (hh < 7) return; const p = pt(tx, ty, 0); mirror(g, p.x, p.y + e - 1, hh, R * (.75 + .25 * hh / h), taper, seed); };
    tilesIn(x0 - 30, y0 - 80, x1 + 30, y1 + 4, (tx, ty) => {
      const f = flag(tx, ty); if (f & WATER) return;
      if (f & OWN) { const e = ents.get(entId(tx, ty)); if (e && (e.type === 'tree' || e.type === 'pine') && nearW(tx, ty)) cast(tx + .5, ty + .5, e.type === 'pine' ? 56 : 54, e.type === 'pine' ? 13 : 18, e.type === 'pine', e.id); return; }
      const it = forestItem(tx, ty); if (!it || it.low || !nearW(tx, ty)) return; const pine = it.kind === 'pine';
      cast(it.tx, it.ty, it.h * (it.kind === 'bush' ? 1.3 : 1), (pine ? 12 : it.kind === 'bush' ? 10 : it.kind === 'tall' || it.kind === 'birch' ? 13 : 17) * it.s, pine, tx * 31 + ty);
    });
    for (const s of bankSites) if (hasReed(s)) { const q = reedSpot(s), p = pt(q[0], q[1], 0); if (p.x > x0 - 20 && p.x < x1 + 20 && p.y > y0 - 30 && p.y < y1 + 10) mirror(g, p.x + 1, p.y + 1.5, 17, 6, false, (s.r * 977) | 0); }
  }
  function lily(g, x, y, k, a, flower) { el(g, x + .6, y + .8, 3.4 * k, 1.75 * k, K.alpha(G.water3, .35)); g.fillStyle = K.shade(LF.mid, -.06); g.beginPath(); g.ellipse(x, y, 3.3 * k, 1.7 * k, 0, a + .5, a + 6.283 - .15); g.lineTo(x, y); g.fill(); g.fillStyle = K.shade(LF.light, .05); g.beginPath(); g.ellipse(x - .3 * k, y - .3 * k, 2.4 * k, 1.1 * k, 0, a + .7, a + 5.2); g.lineTo(x, y); g.fill(); if (flower) { for (let j = 0; j < 5; j++) el(g, x + Math.cos(j * 1.257) * 1.3 * k, y - 1.2 * k + Math.sin(j * 1.257) * .8 * k, 1.1 * k, .8 * k, flower); el(g, x, y - 1.3 * k, .8 * k, .6 * k, AC.sun); } }

  // ---- roads ----
  // A road tile: 0.18 tile of pavement and kerb on every side with no road beyond it, then the carriageway. In front of a
  // building or its garden the pavement is a row of slabs wider. Four road tiles round a corner make a paved square.
  const HWID = 10.3, KERB = 1.3, FIL = 5.2, PFIL = 5, APRON = 2.6, STUB = 4;
  const rdAt = (x, y) => (flag(x, y) & ROAD) ? 1 : 0, plazaAt = (x, y) => (flag(x, y) & PLAZA) !== 0;
  const junction = (x, y, rd) => rd(x, y) && (plazaAt(x, y) || rd(x, y - 1) + rd(x + 1, y) + rd(x, y + 1) + rd(x - 1, y) >= 3);
  const zebraSeed = (tx, ty, k) => hash(tx, ty, 300 + k) > .3;          // about one junction arm in three has no crossing
  const builtAt = (x, y) => { const f = flag(x, y); if (f & (WATER | ROAD)) return false; if (f & GARD) return true; const e = ents.get(entId(x, y)); return !!e && e.kind !== 'decor' && e.kind !== 'field' && e.kind !== 'pen'; };
  // (a generator: it may be interrupted after the pavement and again after the carriageway)
  function* drawRoadsG(g, cv, base, x0, y0, x1, y1) {
    const list = [], bridges = []; tilesIn(x0 - 34, y0 - 20, x1 + 34, y1 + 20, (tx, ty) => { const f = flag(tx, ty); if (f & ROAD) (f & WATER ? bridges : list).push([tx, ty]); });
    if (!list.length && !bridges.length) return;
    const rd = rdAt;
    if (list.length) {
      const line = new Path2D(), caps = [], lone = new Path2D(), fil0 = new Path2D(), fil1 = new Path2D(), sq = new Path2D(), apron = new Path2D(), info = [], corners = [];
      for (const [tx, ty] of list) {
        const n = rd(tx, ty - 1), e = rd(tx + 1, ty), s = rd(tx, ty + 1), w = rd(tx - 1, ty), c = n + e + s + w, ox = tx * 32, oy = ty * 32, cx = ox + 16, cy = oy + 16;
        info.push([tx, ty, n, e, s, w, c]);
        const E = [[cx, oy - .4], [ox + 32.4, cy], [cx, oy + 32.4], [ox - .4, cy]], on = [n, e, s, w];
        if (c === 0) { lone.moveTo(cx - STUB, cy); lone.lineTo(cx + STUB, cy); continue; }          // a road tile by itself: a short stub of street, rounded at both ends
        if (c > 1 || n || s) { if (!w && builtAt(tx - 1, ty)) apron.rect(ox - APRON, oy, APRON + .5, 32); if (!e && builtAt(tx + 1, ty)) apron.rect(ox + 31.5, oy, APRON + .5, 32); }
        if (c > 1 || e || w) { if (!n && builtAt(tx, ty - 1)) apron.rect(ox, oy - APRON, 32, APRON + .5); if (!s && builtAt(tx, ty + 1)) apron.rect(ox, oy + 31.5, 32, APRON + .5); }
        if (c === 1) { const k = on.indexOf(1); line.moveTo(E[k][0], E[k][1]); line.lineTo(cx, cy); caps.push([cx, cy]); continue; }
        if (n && s) { line.moveTo(E[0][0], E[0][1]); line.lineTo(E[2][0], E[2][1]); } if (e && w) { line.moveTo(E[1][0], E[1][1]); line.lineTo(E[3][0], E[3][1]); }
        if (c === 2 && !(n && s) && !(e && w)) { const k = on.indexOf(1), k2 = on.lastIndexOf(1); line.moveTo(E[k][0], E[k][1]); line.lineTo(cx, cy); line.lineTo(E[k2][0], E[k2][1]); }
        if (c === 3) { const k = (n && s) ? (e ? 1 : 3) : (n ? 0 : 2); line.moveTo(E[k][0], E[k][1]); line.lineTo(cx, cy); }
        for (let k = 0; k < 4; k++) if (on[k] && on[(k + 1) & 3]) {         // the rounded kerb inside a corner
          const sx = k === 0 || k === 1 ? 1 : -1, sy = k === 1 || k === 2 ? 1 : -1;
          if (rd(tx + sx, ty + sy)) { const qx = sx > 0 ? cx + HWID - 1 : ox - .4, qy = sy > 0 ? cy + HWID - 1 : oy - .4; fil0.rect(qx, qy, 16 - HWID + 1.4, 16 - HWID + 1.4); fil1.rect(qx, qy, 16 - HWID + 1.4, 16 - HWID + 1.4); sq.rect(qx - 1.2, qy - 1.2, 16 - HWID + 3.8, 16 - HWID + 3.8); continue; }   // four road tiles round a corner: an open square
          // carriageway and kerb turn the corner on one centre; the pavement's own corner against the grass is rounded too
          for (const [p, hw, r] of [[fil0, HWID, FIL], [fil1, HWID + KERB, FIL - KERB], [apron, 16, PFIL]]) { const vx = cx + sx * hw, vy = cy + sy * hw; p.moveTo(vx, vy + sy * r); p.lineTo(vx - sx, vy + sy * r); p.lineTo(vx - sx, vy - sy); p.lineTo(vx + sx * r, vy - sy); p.lineTo(vx + sx * r, vy); p.arcTo(vx, vy, vx, vy + sy * r, r); p.closePath(); }
          corners.push([cx + sx * (HWID + FIL), cy + sy * (HWID + FIL), sx, sy]);
        }
      }
      const shape = (q, hw, fil) => { q.lineCap = 'butt'; q.lineJoin = 'round'; q.lineWidth = hw * 2; q.strokeStyle = q.fillStyle; q.stroke(line); q.beginPath(); for (const c of caps) { q.moveTo(c[0] + hw, c[1]); q.arc(c[0], c[1], hw, 0, 7); } q.fill(); q.lineCap = 'round'; q.lineWidth = Math.min(hw, 14) * 2; q.stroke(lone); q.lineCap = 'butt'; if (fil) q.fill(fil); };
      const W = cv.width, H = cv.height;
      if (!scratchA || scratchA.width !== W || scratchA.height !== H) { scratchA = mkc(W, H); scratchB = mkc(W, H); }
      const layer = (c, fn) => { const q = c.getContext('2d'); q.setTransform(1, 0, 0, 1, 0, 0); q.globalCompositeOperation = 'source-over'; q.clearRect(0, 0, W, H); q.setLineDash([]); fn(q); g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(c, 0, 0); base(g); };
      // the pavement stands a little proud of the grass
      g.save(); g.translate(0, 1.7); TT(g); g.fillStyle = K.mix(K.shade(G.pavementEdge, -.3), LF.deep, .3); shape(g, 16, apron); g.restore();
      layer(scratchA, q => {
        base(q); TT(q); q.fillStyle = G.pavement; shape(q, 16, apron);
        q.globalCompositeOperation = 'source-atop';
        // slabs: some paler, some darker, with joints between them
        for (const [tx, ty] of list) { const r = rngAt(tx, ty, 21), ox = tx * 32, oy = ty * 32; for (let k = 0; k < 9; k++) { const i = r() * 6 | 0, j = r() * 6 | 0, t = r(); q.fillStyle = K.alpha(t < .4 ? K.shade(G.pavement, .22) : t < .8 ? K.shade(G.pavementEdge, -.04) : P.wall.stoneWarm, .55); q.fillRect(ox + (i - 1) * 8 + .4, oy + (j - 1) * 8 + .4, 7.2, 7.2); } }
        q.strokeStyle = K.alpha(K.shade(G.pavementEdge, -.1), .8); q.lineWidth = .75; q.lineCap = 'butt'; q.beginPath();
        for (const [tx, ty] of list) { const ox = tx * 32, oy = ty * 32; for (let k = 0; k <= 4; k++) { q.moveTo(ox + k * 8, oy - APRON); q.lineTo(ox + k * 8, oy + 32 + APRON); q.moveTo(ox - APRON, oy + k * 8); q.lineTo(ox + 32 + APRON, oy + k * 8); } }
        q.stroke();
        q.fillStyle = K.shade(G.pavement, .16); shape(q, HWID + KERB, fil1);                                   // kerb stones
        q.strokeStyle = K.alpha(G.pavementEdge, .7); q.lineWidth = .6; q.beginPath();
        for (const [tx, ty, n, e, s, w, c] of info) { if (!c) continue; const ox = tx * 32, oy = ty * 32, a = 16 - HWID - KERB, z = 16 + HWID; for (let k = 0; k < 4; k++) { const u = 4 + k * 8; if (!n) { q.moveTo(ox + u, oy + a); q.lineTo(ox + u, oy + a + KERB); } if (!s) { q.moveTo(ox + u, oy + z); q.lineTo(ox + u, oy + z + KERB); } if (!w) { q.moveTo(ox + a, oy + u); q.lineTo(ox + a + KERB, oy + u); } if (!e) { q.moveTo(ox + z, oy + u); q.lineTo(ox + z + KERB, oy + u); } } }
        q.stroke();
        // a quadrant stone carries the kerb round each inside corner: one curved piece, paler than its neighbours, a joint at each end
        for (const [X, Y, sx, sy] of corners) { const a0 = sx > 0 ? PI : 0, a1 = sy > 0 ? -PI / 2 : PI / 2, ccw = (sx > 0) === (sy > 0) ? false : true, rm = FIL - KERB / 2;
          q.lineCap = 'butt'; q.strokeStyle = K.shade(G.pavement, .34); q.lineWidth = KERB + .5; q.beginPath(); q.arc(X, Y, rm, a0, a1, ccw); q.stroke();
          q.strokeStyle = K.alpha(P.light, .6); q.lineWidth = .5; q.beginPath(); q.arc(X, Y, rm + .3, a0, a1, ccw); q.stroke();
          q.strokeStyle = K.alpha(K.shade(G.pavementEdge, -.15), .9); q.lineWidth = .7; q.beginPath(); q.moveTo(X - sx * (FIL - KERB - .3), Y); q.lineTo(X - sx * (FIL + .3), Y); q.moveTo(X, Y - sy * (FIL - KERB - .3)); q.lineTo(X, Y - sy * (FIL + .3)); q.stroke(); }
      });
      yield;
      layer(scratchB, q => {
        base(q); TT(q); q.fillStyle = K.shade(G.pavementEdge, -.22); shape(q, HWID, fil0);                    // the kerb's face
        q.globalCompositeOperation = 'source-atop';
        base(q); q.translate(0, 1.5); TT(q); q.fillStyle = G.roadDark; shape(q, HWID, fil0);
        base(q); q.translate(0, 1.5); TT(q); q.fillStyle = G.road; shape(q, HWID - 1.5, null); q.fill(sq);
        for (const [tx, ty, n, e, s, w, c] of info) if (c && plazaAt(tx, ty)) plazaTile(q, tx, ty, rd);
        for (const m of plazas) { const p = pt(m.x, m.y, 0); if (p.x > x0 - 40 && p.x < x1 + 40 && p.y > y0 - 30 && p.y < y1 + 30) medallion(q, m.x * 32, m.y * 32, m.r); }
        base(q); TT(q);
        for (const [tx, ty, n, e, s, w, c] of info) if (!c || !plazaAt(tx, ty)) roadMarks(q, tx, ty, n, e, s, w, c, rd);
      });
    }
    if (bridges.length) {
      if (list.length) yield;
      // the shadow of the decks on the water, down-right, then the decks back to front
      g.save(); TT(g); g.clip(riverPath); g.clip(riverLow); g.fillStyle = K.alpha(P.shadow, .27); g.beginPath(); for (const [tx, ty] of bridges) g.rect(tx * 32 + BANK, ty * 32 + BANK, 32 + 12, 32); g.fill();
      // the deck mirrored in the water on the viewer's side: lines of its timber colour lying along it, broken by the
      // ripples and thinning out with distance; and each pile as a short dark streak straight down the screen
      for (const [tx, ty] of bridges) {
        const ax = bridgeAlongX(tx, ty, rd), r = rngAt(tx, ty, 30), ox = tx * 32 + BANK, oy = ty * 32 + BANK;
        for (let k = 0; k < 7; k++) { const off = 32.6 + k * 3.3 + k * k * .2, th = 2.7 - k * .26; g.fillStyle = K.alpha(k < 2 ? K.mix(P.wall.woodDark, G.water3, .12) : K.mix(P.wall.wood, G.water2, .22), .86 - k * .1);
          let pos = -2 + r() * 3; while (pos < 32) { const len = Math.min(32 - pos, 4.5 + r() * (12 - k)); if (ax) g.fillRect(ox + pos, oy + off, len, th); else g.fillRect(ox + off, oy + pos, th, len); pos += len + .9 + r() * (.8 + k * 1.1); } }
        g.fillStyle = K.alpha(K.mix(P.wall.woodDark, G.water3, .4), .5);
        for (const u of [.2, .8]) { const fx = ax ? ox + u * 32 : ox + 32, fy = ax ? oy + 32 : oy + u * 32; for (const [a, b] of [[1.5, 6], [7.5, 11], [12.5, 14.5]]) { g.beginPath(); g.moveTo(fx - 1.2 + a, fy + 1.2 + a); g.lineTo(fx + 1.2 + a, fy - 1.2 + a); g.lineTo(fx + 1.2 + b, fy - 1.2 + b); g.lineTo(fx - 1.2 + b, fy + 1.2 + b); g.fill(); } }
      }
      g.restore();
      for (const [tx, ty] of bridges) bridgeDeck(g, tx, ty, rd);
    }
  }
  // a tile of a paved square: setts in courses, a border of pale slabs
  function plazaTile(q, tx, ty, rd) {
    const ox = tx * 32, oy = ty * 32, r = rngAt(tx, ty, 27), c0 = G.cobble, S = 4, I = 16 - HWID + .2, B = 3.2;
    q.save(); q.beginPath(); q.rect(ox, oy, 32, 32); q.clip();
    q.fillStyle = K.shade(c0, -.2); q.fillRect(ox, oy, 32, 32);
    for (let j = 0; j < 8; j++) for (let i = -1; i < 8; i++) { const t = r(); q.fillStyle = t < .46 ? c0 : t < .7 ? K.shade(c0, .11) : t < .88 ? K.mix(c0, P.wall.stoneWarm, .55) : K.shade(c0, -.09); q.fillRect(ox + i * S + (j & 1 ? 2 : 0) + .3, oy + j * S + .3, S - .6, S - .6); }
    const band = (x, y, w, h) => { q.fillStyle = K.shade(G.pavementEdge, -.2); q.fillRect(x, y, w, h); q.fillStyle = K.shade(G.pavement, -.01); const al = w > h; for (let k = 0; k < 5; k++) al ? q.fillRect(x + k * 6.4 + .3, y + .35, 5.8, h - .7) : q.fillRect(x + .35, y + k * 6.4 + .3, w - .7, 5.8); };
    const side = (nx, ny) => plazaAt(nx, ny) ? 0 : rd(nx, ny) ? 2 : 1;        // 1: a kerb on that side, 2: an ordinary road
    const a = side(tx, ty - 1), b = side(tx + 1, ty), c = side(tx, ty + 1), d = side(tx - 1, ty);
    if (a) band(ox, oy + (a === 1 ? I : 0), 32, B); if (c) band(ox, oy + 32 - B - (c === 1 ? I : 0), 32, B); if (d) band(ox + (d === 1 ? I : 0), oy, B, 32); if (b) band(ox + 32 - B - (b === 1 ? I : 0), oy, B, 32);
    q.restore();
  }
  // a round inlay with the town's apple in red and green stone, drawn upright as the player sees it
  function medallion(q, cx, cy, R) {
    q.save(); q.translate(cx, cy);
    q.fillStyle = K.shade(G.cobble, -.26); q.beginPath(); q.arc(0, 0, R + 1.1, 0, 7); q.fill();
    const n = R > 8 ? 16 : 10, st = PI * 2 / n;
    for (let k = 0; k < n; k++) { q.fillStyle = k & 1 ? K.mix(P.roof.terracotta, G.cobble, .35) : K.shade(G.pavement, -.02); q.beginPath(); q.arc(0, 0, R, k * st + .04, (k + 1) * st - .04); q.arc(0, 0, R * .74, (k + 1) * st - .04, k * st + .04, true); q.fill(); }
    q.fillStyle = K.shade(G.pavement, .05); q.beginPath(); q.arc(0, 0, R * .69, 0, 7); q.fill();
    q.rotate(PI / 4); q.transform(0, -1, 1, 0, 0, 0); const s = R / 11; q.scale(s, s);          // now x runs right and y runs down the screen
    const red = K.mix(AC.poppy, G.cobble, .18);
    q.fillStyle = K.shade(red, -.22); q.beginPath(); q.arc(-1.7, 1.5, 3.5, 0, 7); q.arc(1.9, 1.5, 3.5, 0, 7); q.fill();
    q.fillStyle = red; q.beginPath(); q.arc(-1.9, 1.1, 3.2, 0, 7); q.arc(1.5, 1.1, 3.2, 0, 7); q.fill();
    q.fillStyle = K.shade(red, .3); q.beginPath(); q.arc(-2.6, .2, 1.1, 0, 7); q.fill();
    q.strokeStyle = LF.trunkDark; q.lineWidth = 1; q.lineCap = 'round'; q.beginPath(); q.moveTo(-.1, -1.6); q.lineTo(.5, -4.2); q.stroke();
    q.fillStyle = K.mix(LF.dark, G.cobble, .15); q.beginPath(); q.ellipse(2.5, -3.9, 2.2, 1.1, -.5, 0, 7); q.fill();
    q.restore();
  }
  function roadMarks(q, tx, ty, n, e, s, w, c, rd) {
    const r = rngAt(tx, ty, 23), ox = tx * 32, oy = ty * 32, LINE = K.alpha(G.roadLine, .92), HW = HWID - 1.5;
    // wear: speckles, a pale patch
    for (let k = 0; k < 16; k++) { q.fillStyle = K.alpha(r() < .5 ? K.shade(G.road, .2) : K.shade(G.roadDark, -.15), .45); q.fillRect(ox + r() * 32, oy + r() * 32, .6 + r() * .9, .6 + r() * .9); }
    if (r() < .5) { q.fillStyle = K.alpha(K.shade(G.road, .25), .22); q.beginPath(); q.ellipse(ox + 6 + r() * 20, oy + 6 + r() * 20, 4 + r() * 6, 3 + r() * 4, r() * 3, 0, 7); q.fill(); }
    q.save(); q.translate(ox + 16, oy + 16);
    const straightNS = c === 2 && n && s, straightEW = c === 2 && e && w, dash = x => { K.rr(q, x, -.8, 4.4, 1.6, .5); q.fill(); };
    if (straightNS || straightEW) {
      if (straightNS) q.rotate(PI / 2);                    // now the road runs along x, from -16 (west, or north) to 16
      const jA = straightNS ? junction(tx, ty - 1, rd) : junction(tx - 1, ty, rd), jB = straightNS ? junction(tx, ty + 1, rd) : junction(tx + 1, ty, rd), zA = jA && zebraSeed(tx, ty, 0), zB = jB && zebraSeed(tx, ty, 1);
      q.fillStyle = LINE;
      const zebra = sgn => { for (let yy = -HW + 1; yy < HW - 2; yy += 3.5) { K.rr(q, sgn < 0 ? -14.5 : 7.5, yy, 7, 2, .5); q.fill(); } q.fillRect(sgn < 0 ? -6 : 5, -HW + .6, 1, HW * 2 - 1.2); };
      const giveWay = sgn => { for (let yy = -HW + 1.2; yy < HW - 2; yy += 3.1) q.fillRect(sgn < 0 ? -14.6 : 13.4, yy, 1.2, 1.8); };      // no crossing here: a broken line across the road
      if (zA) zebra(-1); else if (jA) giveWay(-1); if (zB) zebra(1); else if (jB) giveWay(1);
      const worn = r() < .22 ? (r() * 4 | 0) : -1;
      for (let x = -14, k = 0; x < 14; x += 8, k++) { if ((zA && x < -4) || (zB && x > 0) || k === worn) continue; dash(x); }
      if (!jA && !jB) {
        const d = r(), u = r(), v = r(), side = v < .5 ? -1 : 1;
        if (d < .13) { const mx = -8 + u * 14, my = side * 4.6; q.fillStyle = K.shade(G.roadDark, -.22); q.beginPath(); q.arc(mx, my, 3, 0, 7); q.fill(); q.fillStyle = K.shade(G.road, .06); q.beginPath(); q.arc(mx, my, 2.3, 0, 7); q.fill(); q.strokeStyle = K.shade(G.roadDark, -.2); q.lineWidth = .6; q.beginPath(); for (let k = -1; k <= 1; k++) { q.moveTo(mx - 1.6, my + k * 1.1); q.lineTo(mx + 1.6, my + k * 1.1); } q.stroke(); }                 // a manhole
        else if (d < .27) { const mx = -10 + u * 18, my = side < 0 ? -HW + .5 : HW - 2.1; q.fillStyle = K.shade(G.roadDark, -.3); q.fillRect(mx, my, 4.6, 1.6); q.fillStyle = K.shade(G.road, .1); for (let k = 0; k < 3; k++) q.fillRect(mx + .6 + k * 1.4, my + .3, .5, 1); }                      // a drain by the kerb
        else if (d < .4) { q.fillStyle = K.alpha(G.roadLine, .7); const y0 = side < 0 ? -HW + .4 : HW - 4.6; for (const x of [-13, -2.4, 8.2]) q.fillRect(x, y0, .8, 4.2); q.fillRect(-13, side < 0 ? y0 + 3.6 : y0, 22, .7); }                                                                       // a bay marked along the kerb
        else if (d < .5) { q.fillStyle = K.alpha(G.roadDark, .6); const px = -11 + u * 12, py = side < 0 ? -6.6 : 1.6; q.fillRect(px, py, 6 + v * 5, 4.6); q.fillStyle = K.alpha(K.shade(G.roadDark, -.2), .5); q.fillRect(px, py, 6 + v * 5, .5); }                                                // a square of newer tar
        else if (d < .6) { q.strokeStyle = K.alpha(K.shade(G.roadDark, -.28), .6); q.lineWidth = .7; q.lineJoin = 'round'; q.beginPath(); let y = side * 2; q.moveTo(-15, y); for (let x = -11; x <= 15; x += 4.4) { y += (r() - .5) * 4.4; y = Math.max(-HW + 1.5, Math.min(HW - 1.5, y)); q.lineTo(x, y); } q.stroke(); }   // a sealed crack
      }
    } else if (c === 2 && !rd(tx + (e ? 1 : -1), ty + (s ? 1 : -1))) {     // a bend: the dashes follow the curve
      const ax = e ? 16 : -16, ay = s ? 16 : -16; q.strokeStyle = LINE; q.lineWidth = 1.6; q.lineCap = 'round'; q.setLineDash([3.6, 4.6]); q.lineDashOffset = -2; q.beginPath(); q.moveTo(ax, 0); q.quadraticCurveTo(0, 0, 0, ay); q.stroke(); q.setLineDash([]);
    } else if (c === 1) {
      // a dead end. Only a street of two tiles or more that ends here gets a turning circle, and not every one of those.
      const nb = n ? [tx, ty - 1] : s ? [tx, ty + 1] : w ? [tx - 1, ty] : [tx + 1, ty], deg = rd(nb[0], nb[1] - 1) + rd(nb[0] + 1, nb[1]) + rd(nb[0], nb[1] + 1) + rd(nb[0] - 1, nb[1]), kind = deg === 2 && !plazaAt(nb[0], nb[1]) ? (hash(tx, ty, 310) < .6 ? 2 : 1) : 0;
      q.rotate(n ? -PI / 2 : s ? PI / 2 : w ? PI : 0); q.fillStyle = LINE;
      if (kind === 2) { dash(4); dash(12); q.strokeStyle = K.alpha(G.roadLine, .5); q.lineWidth = .9; q.beginPath(); q.arc(0, 0, 5.2, 0, 7); q.stroke(); }
      else if (kind === 1) { dash(4); dash(12); q.fillStyle = K.alpha(G.roadLine, .75); q.fillRect(-4.4, -HW + 1.4, 1.1, HW * 2 - 2.8); q.fillRect(-1.6, -HW + 2.6, .8, HW * 2 - 5.2); }
      else { dash(7.6); q.fillStyle = K.alpha(G.roadLine, .6); q.fillRect(2.2, -HW + 1.6, 1, HW * 2 - 3.2); const d = r(); if (d < .4) { q.fillStyle = K.shade(G.roadDark, -.3); q.fillRect(-4.6, 3.2, 4.6, 1.6); q.fillStyle = K.shade(G.road, .1); for (let k = 0; k < 3; k++) q.fillRect(-4 + k * 1.4, 3.5, .5, 1); } }
    } else if (c === 0) {
      // a stub of street by itself: two dashes of centre line and a drain, so that it reads as road waiting to be carried on
      q.fillStyle = LINE; dash(-7.6); dash(3.2); q.fillStyle = K.shade(G.roadDark, -.3); q.fillRect(-2.2, HW - 2.3, 4.6, 1.6); q.fillStyle = K.shade(G.road, .1); for (let k = 0; k < 3; k++) q.fillRect(-1.6 + k * 1.4, HW - 2, .5, 1);
    } else {
      // A junction. The side road of a T ends at a stop bar, and a broken line carries the edge of the through road across
      // its mouth while the through road keeps its centre line; at a crossroads one road has stop bars and the other
      // broken give-way lines. (An arm that is a straight tile paints its own crossing or give-way line, so none here.)
      // The middle always has something: a manhole, a square of newer tar with a sealed seam, or a worn patch; and the
      // dark arcs that turning wheels leave from arm to arm.
      const arms = [n, e, s, w], ROT = [-PI / 2, 0, PI / 2, PI], NB = [[0, -1], [1, 0], [0, 1], [-1, 0]];
      const ownLine = k => { const x = tx + NB[k][0], y = ty + NB[k][1], a = rd(x, y - 1), b = rd(x + 1, y), cc = rd(x, y + 1), d = rd(x - 1, y); return !plazaAt(x, y) && a + b + cc + d === 2 && ((a && cc) || (b && d)); };
      const bar = (k, solid) => { if (ownLine(k)) return; q.fillStyle = LINE; if (solid) q.fillRect(13.3, -HW + .7, 1.7, HW * 2 - 1.4); else for (let y = -HW + 1; y < HW - 1.6; y += 3.1) q.fillRect(13.5, y, 1.3, 1.9); };
      const centre = (x, y) => { const d = hash(tx, ty, 320);
        if (d < .4) { q.fillStyle = K.shade(G.roadDark, -.24); q.beginPath(); q.arc(x, y, 3.3, 0, 7); q.fill(); q.fillStyle = K.shade(G.road, .08); q.beginPath(); q.arc(x, y, 2.6, 0, 7); q.fill(); q.strokeStyle = K.shade(G.roadDark, -.2); q.lineWidth = .6; q.beginPath(); for (let k = -1; k <= 1; k++) { q.moveTo(x - 1.8, y + k * 1.2); q.lineTo(x + 1.8, y + k * 1.2); } q.moveTo(x + 2.6, y); q.arc(x, y, 2.6, 0, 7); q.stroke(); }
        else if (d < .7) { q.fillStyle = K.alpha(G.roadDark, .62); q.fillRect(x - 4.4, y - 3.6, 8.8, 7.2); q.strokeStyle = K.alpha(K.shade(G.roadDark, -.3), .7); q.lineWidth = .7; q.lineJoin = 'round'; q.strokeRect(x - 4.4, y - 3.6, 8.8, 7.2); q.beginPath(); q.moveTo(x - 7.4, y + 1); q.lineTo(x - 4.4, y + .2); q.moveTo(x + 4.4, y - .6); q.lineTo(x + 7.6, y - 1.6); q.stroke(); }
        else { q.fillStyle = K.alpha(K.shade(G.road, .26), .34); q.beginPath(); q.ellipse(x, y, 6.4, 4.8, .5, 0, 7); q.fill(); q.fillStyle = K.alpha(K.shade(G.road, .3), .3); q.beginPath(); q.ellipse(x - .6, y - .4, 3.4, 2.4, .5, 0, 7); q.fill(); q.strokeStyle = K.alpha(K.shade(G.roadDark, -.28), .55); q.lineWidth = .7; q.beginPath(); q.moveTo(x - 6, y + 2.6); q.lineTo(x - 2, y + 1.2); q.lineTo(x + 1.4, y + 2.4); q.lineTo(x + 5.6, y + .4); q.stroke(); } };
      q.strokeStyle = K.alpha(K.shade(G.roadDark, -.3), .26); q.lineWidth = 1.5; q.lineCap = 'round'; q.beginPath();
      for (let k = 0; k < 4; k++) if (arms[k] && arms[(k + 1) & 3]) { const a = NB[k], b = NB[(k + 1) & 3]; for (const o of [4.2, 6.6]) { q.moveTo(a[0] * 15 + b[0] * o, a[1] * 15 + b[1] * o); q.quadraticCurveTo((a[0] + b[0]) * o, (a[1] + b[1]) * o, b[0] * 15 + a[0] * o, b[1] * 15 + a[1] * o); } }
      q.stroke();
      if (c === 3) {
        const k = n && s ? (e ? 1 : 3) : (n ? 0 : 2); q.save(); q.rotate(ROT[k]);                    // now the side road runs out along +x
        q.fillStyle = LINE; for (let y = -14; y < 14; y += 8) { K.rr(q, -.8, y, 1.6, 4.4, .5); q.fill(); }
        q.fillStyle = K.alpha(G.roadLine, .85); for (let y = -HW + .9; y < HW - 1.6; y += 3.1) q.fillRect(9.2, y, 1.1, 1.9);
        bar(k, true); centre(-4.9, hash(tx, ty, 322) < .5 ? -5.4 : 5.4);
        q.restore();
      } else {
        const ns = hash(tx, ty, 321) < .5;
        for (let k = 0; k < 4; k++) { q.save(); q.rotate(ROT[k]); bar(k, (k & 1) === (ns ? 0 : 1)); q.fillStyle = LINE; K.rr(q, 9.2, -.8, 3.2, 1.6, .5); q.fill(); q.restore(); }
        centre(0, 0);
      }
    }
    q.restore();
  }
  // ---- paving under street furniture ----
  // A bench or a lamp stands on paving. Next to a road, or to another bench or lamp, its tile is paved from edge to edge
  // on those sides, so that a row of them along a street makes one strip of pavement; a flower bed between them, or a
  // tree with the road on one side and paving on another, is taken into the strip (the tree in a pit of earth). A bench
  // or a lamp with none of these beside it gets a few worn flagstones or setts that break up into the grass.
  const typeAt = (x, y) => { const e = ents.get(entId(x, y)); return e ? e.type : ''; }, padType = t => t === 'bench' || t === 'lamp', dryRoad = (x, y) => (flag(x, y) & (ROAD | WATER)) === ROAD;
  const NB4 = [[0, -1], [1, 0], [0, 1], [-1, 0]];
  const flowerPaved = (x, y) => { for (const [i, j] of NB4) if (dryRoad(x + i, y + j) || padType(typeAt(x + i, y + j))) return true; return false; };
  function pavedAt(x, y) {
    const t = typeAt(x, y); if (!t) return false; if (padType(t)) return true; if (t === 'flowers') return flowerPaved(x, y);
    if (t === 'tree' || t === 'pine') { let road = false, pad = false; for (const [i, j] of NB4) { const u = typeAt(x + i, y + j); if (dryRoad(x + i, y + j)) road = true; else if (padType(u) || (u === 'flowers' && flowerPaved(x + i, y + j))) pad = true; } return road && pad; }
    return false;
  }
  const joinAt = (x, y) => dryRoad(x, y) || pavedAt(x, y);
  function decorGround(g, x0, y0, x1, y1) {
    tilesIn(x0 - 34, y0 - 20, x1 + 34, y1 + 20, (tx, ty) => {
      if (!(flag(tx, ty) & OWN) || !pavedAt(tx, ty)) return; const t = typeAt(tx, ty), id = entId(tx, ty), ox = tx * 32, oy = ty * 32, r = rngAt(tx, ty, 25);
      const n = joinAt(tx, ty - 1), e = joinAt(tx + 1, ty), s = joinAt(tx, ty + 1), w = joinAt(tx - 1, ty), c = n + e + s + w;
      if (!c) {
        if (rGot(t, id)) return;          // a rendered bench stands on a slab of its own, a rendered lamp on its plinth
        // by itself: worn earth, then stones that thin out towards the edge
        g.save(); TT(g); g.globalAlpha = .8; g.drawImage(softDot(K.mix(G.dirt, G.grass, .25), .7), ox - 7, oy - 7, 46, 46); g.globalAlpha = 1;
        if (t === 'lamp') {
          g.translate(ox + 16, oy + 16); const R = 8.4; g.fillStyle = K.shade(G.cobble, -.22); g.beginPath(); g.arc(.6, .6, R + .8, 0, 7); g.fill(); g.fillStyle = G.cobble; g.beginPath(); g.arc(0, 0, R, 0, 7); g.fill();
          g.strokeStyle = K.alpha(P.dark, .17); g.lineWidth = .7; g.beginPath(); g.arc(0, 0, R * .36, 0, 7); g.moveTo(R * .7, 0); g.arc(0, 0, R * .7, 0, 7); for (let k = 0; k < 10; k++) { const a = k * .628; g.moveTo(Math.cos(a) * R * .36, Math.sin(a) * R * .36); g.lineTo(Math.cos(a) * R, Math.sin(a) * R); } g.stroke();
          g.fillStyle = K.alpha(P.light, .22); g.beginPath(); g.arc(-R * .3, -R * .3, R * .42, 0, 7); g.fill();
          for (let k = 0; k < 9; k++) { const a = k * .7 + r() * .5, d = R + 1.8 + r() * 3, sz = 1.9 + r() * 1.3; if (r() < .25) continue; g.globalAlpha = .9 - (d - R) * .1; g.fillStyle = K.shade(G.cobble, -.24); K.rr(g, Math.cos(a) * d - sz / 2 + .4, Math.sin(a) * d - sz / 2 + .4, sz, sz, .7); g.fill(); g.fillStyle = K.shade(G.cobble, (r() - .4) * .2); K.rr(g, Math.cos(a) * d - sz / 2, Math.sin(a) * d - sz / 2, sz, sz, .7); g.fill(); } g.globalAlpha = 1;
        } else {
          const tone = ents.get(id) && (id % 3 + 3) % 3 === 2 ? G.cobble : G.pavement;
          for (let j = 0; j < 5; j++) for (let i = 0; i < 5; i++) { const rim = i === 0 || j === 0 || i === 4 || j === 4, corner = (i === 0 || i === 4) && (j === 0 || j === 4), u = r(), v = r(), k = r(); if (corner || (rim && u < .22)) continue;
            const sz = rim ? 3.6 + v * 1.5 : 5.2, x = ox + 2.2 + i * 5.6 + (rim ? (k - .5) * 1.4 : 0) + (5.2 - sz) / 2, y = oy + 2.2 + j * 5.6 + (rim ? (v - .5) * 1.4 : 0) + (5.2 - sz) / 2;
            g.globalAlpha = rim ? .86 : 1; g.fillStyle = K.shade(G.pavementEdge, -.24); K.rr(g, x + .5, y + .5, sz, sz, 1.2); g.fill(); g.fillStyle = K.shade(tone, (k - .5) * .16); K.rr(g, x, y, sz, sz, 1.2); g.fill(); }
          g.globalAlpha = 1;
        }
        g.restore();
        for (let k = 0; k < 5; k++) { const a = r() * 6.283, d = t === 'lamp' ? .36 + r() * .1 : .44 + r() * .08, q = pt(tx + .5 + Math.cos(a) * d, ty + .5 + Math.sin(a) * d, 0); blade(g, q.x, q.y, .8 + r() * .4, r() < .5 ? G.grassDark : K.mix(G.grassDark, LF.dark, .4)); }
        return;
      }
      // part of a strip: slabs to the tile's edge on every side that has paving or road beyond it, a narrow margin of grass elsewhere
      const I = 2.4, ax = ox + (w ? 0 : I), ay = oy + (n ? 0 : I), bx = ox + 32 - (e ? 0 : I), by = oy + 32 - (s ? 0 : I), R = 3.4;
      const shape = () => { g.beginPath(); g.moveTo(ax + (n || w ? 0 : R), ay); g.lineTo(bx - (n || e ? 0 : R), ay); if (!(n || e)) g.arcTo(bx, ay, bx, ay + R, R); g.lineTo(bx, by - (s || e ? 0 : R)); if (!(s || e)) g.arcTo(bx, by, bx - R, by, R); g.lineTo(ax + (s || w ? 0 : R), by); if (!(s || w)) g.arcTo(ax, by, ax, by - R, R); g.lineTo(ax, ay + (n || w ? 0 : R)); if (!(n || w)) g.arcTo(ax, ay, ax + R, ay, R); g.closePath(); };
      g.save(); TT(g); g.beginPath(); g.rect(ox - 6, oy - 6, 38 + (e ? 0 : 6), 38 + (s ? 0 : 6)); g.clip();
      g.save(); g.transform(.5, -.5, 1, 1, 0, 0); g.translate(0, 1.7); TT(g); shape(); g.fillStyle = K.mix(K.shade(G.pavementEdge, -.3), LF.deep, .3); g.fill(); g.restore();
      shape(); g.fillStyle = G.pavement; g.fill(); g.clip();
      for (let k = 0; k < 9; k++) { const i = r() * 4 | 0, j = r() * 4 | 0, u = r(); g.fillStyle = K.alpha(u < .4 ? K.shade(G.pavement, .22) : u < .8 ? K.shade(G.pavementEdge, -.04) : P.wall.stoneWarm, .55); g.fillRect(ox + i * 8 + .4, oy + j * 8 + .4, 7.2, 7.2); }
      g.strokeStyle = K.alpha(K.shade(G.pavementEdge, -.1), .8); g.lineWidth = .75; g.lineCap = 'butt'; g.beginPath(); for (let k = 0; k <= 4; k++) { g.moveTo(ox + k * 8, oy); g.lineTo(ox + k * 8, oy + 32); g.moveTo(ox, oy + k * 8); g.lineTo(ox + 32, oy + k * 8); } g.stroke();
      g.strokeStyle = K.alpha(P.light, .4); g.lineWidth = 1; g.beginPath(); if (!n) { g.moveTo(ax, ay + .5); g.lineTo(bx, ay + .5); } if (!w) { g.moveTo(ax + .5, ay); g.lineTo(ax + .5, by); } g.stroke();
      if (t === 'lamp' && rGot(t, id)) { /* its plinth is in the picture */ }
      else if (t === 'lamp') { g.translate(ox + 16, oy + 16); const Rr = 6.6; g.fillStyle = K.shade(G.cobble, -.22); g.beginPath(); g.arc(0, 0, Rr + .9, 0, 7); g.fill(); g.fillStyle = G.cobble; g.beginPath(); g.arc(0, 0, Rr, 0, 7); g.fill(); g.strokeStyle = K.alpha(P.dark, .17); g.lineWidth = .7; g.beginPath(); g.arc(0, 0, Rr * .45, 0, 7); for (let k = 0; k < 8; k++) { const a = k * .785; g.moveTo(Math.cos(a) * Rr * .45, Math.sin(a) * Rr * .45); g.lineTo(Math.cos(a) * Rr, Math.sin(a) * Rr); } g.stroke(); }
      else if (t === 'tree' || t === 'pine') { g.fillStyle = K.shade(G.pavementEdge, -.2); K.rr(g, ox + 6.4, oy + 6.4, 19.2, 19.2, 2); g.fill(); g.fillStyle = K.shade(G.pavement, .2); K.rr(g, ox + 7, oy + 7, 18, 18, 1.8); g.fill(); g.fillStyle = G.soilDark; K.rr(g, ox + 8.6, oy + 8.6, 14.8, 14.8, 1.4); g.fill(); g.fillStyle = G.soil; K.rr(g, ox + 8.6, oy + 8.6, 13.6, 13.6, 1.4); g.fill(); g.fillStyle = K.alpha(G.grass, .8); for (let k = 0; k < 6; k++) { g.beginPath(); g.ellipse(ox + 10.5 + r() * 11, oy + 10.5 + r() * 11, 1.8, 1.4, 0, 0, 7); g.fill(); } }
      g.restore();
    });
  }

  // ---- the bridge: a timber deck that rises a little towards the middle, on piles, between two stone abutments ----
  const bridgeAlongX = (tx, ty, rd) => (rd(tx - 1, ty) || rd(tx + 1, ty)) ? true : !(rd(tx, ty - 1) || rd(tx, ty + 1));
  // the run of bridge tiles that (tx, ty) belongs to: [its first tile along the bridge, how many tiles]
  function bridgeSpan(tx, ty, ax) {
    const ok = a => { const x = ax ? a : tx, y = ax ? ty : a; return isBr(x, y) && bridgeAlongX(x, y, rdAt) === ax; };
    let a = ax ? tx : ty, b = a; while (ok(a - 1)) a--; while (ok(b + 1)) b++; return [a, b - a + 1];
  }
  const HUMP = 3, ABUT = .25, humpZ = u => HUMP * Math.pow(Math.sin(PI * Math.max(0, Math.min(1, u))), .8);
  function bridgeDeck(g, tx, ty, rd) {
    const ax = bridgeAlongX(tx, ty, rd), sp = bridgeSpan(tx, ty, ax), s0 = sp[0], n = sp[1], a0 = ax ? tx : ty, wood = P.wall.wood, stone = P.wall.stone, r = rngAt(tx, ty, 29), Z = BANK + 1;
    const landA = a0 === s0 && !(flag(ax ? s0 - 1 : tx, ax ? ty : s0 - 1) & WATER), landB = a0 === s0 + n - 1 && !(flag(ax ? s0 + n : tx, ax ? ty : s0 + n) & WATER);
    const zOf = a => humpZ((a - s0) / n), V3 = (a, c, z) => ax ? [a, ty + c, z] : [tx + c, a, z], side = ax ? -.16 : -.36;
    const quad = (aa, ab, ca, cb, col, dz) => K.face(g, [V3(aa, ca, zOf(aa) + (dz || 0)), V3(ab, ca, zOf(ab) + (dz || 0)), V3(ab, cb, zOf(ab) + (dz || 0)), V3(aa, cb, zOf(aa) + (dz || 0))], col);
    const pa = a0 + (landA ? ABUT : 0), pb = a0 + 1 - (landB ? ABUT : 0);
    // piles and their foam, then the near side of the deck
    for (const u of [.2, .8]) { if ((landA && u < .5) || (landB && u > .5)) continue; const p = pt.apply(null, V3(a0 + u, 1, 0)), top = p.y - zOf(a0 + u) + 3; el(g, p.x, p.y + Z + .6, 4.6, 2.1, K.alpha(G.foam, .85)); g.fillStyle = K.shade(P.wall.woodDark, -.22); g.fillRect(p.x - 2.1, top, 4.2, p.y + Z - top); g.fillStyle = K.shade(P.wall.woodDark, .12); g.fillRect(p.x - 2.1, top, 1.4, p.y + Z - top); }
    for (let k = 0; k < 4; k++) { const aa = Math.max(pa, a0 + k / 4), ab = Math.min(pb, a0 + (k + 1) / 4); if (ab <= aa) continue;
      K.face(g, [V3(aa, 1, zOf(aa)), V3(ab, 1, zOf(ab)), V3(ab, 1, zOf(ab) - 3.6), V3(aa, 1, zOf(aa) - 3.6)], K.shade(wood, side));
      K.line(g, [V3(aa, 1, zOf(aa) - 3.2), V3(ab, 1, zOf(ab) - 3.2)], K.shade(wood, side - .22), 1); }
    for (let k = 0; k < 8; k++) { const a = a0 + (k + .5) / 8; if (a > pa && a < pb) K.line(g, [V3(a, 1, zOf(a) - .9), V3(a, 1, zOf(a) - 2.6)], K.shade(wood, side - .2), .8); }
    // planks across, kerb timbers along both edges, the wear of wheels
    for (let k = 0; k < 8; k++) { const aa = a0 + k / 8, ab = aa + 1 / 8, t = r(); if (aa < pa - .01 || ab > pb + .01) continue; quad(aa, ab + .004, 0, 1, K.shade(K.tone(wood, 'T'), (t - .5) * .2 + (k & 1 ? -.03 : .03))); K.line(g, [V3(aa, .09, zOf(aa)), V3(aa, .91, zOf(aa))], K.alpha(P.dark, .26), .6); }
    for (let k = 0; k < 4; k++) { const aa = Math.max(pa, a0 + k / 4), ab = Math.min(pb, a0 + (k + 1) / 4); if (ab <= aa) continue;
      quad(aa, ab, .22, .33, K.alpha(P.dark, .1)); quad(aa, ab, .61, .72, K.alpha(P.dark, .1));
      for (const c of [0, .905]) { quad(aa, ab, c, c + .095, K.shade(P.wall.woodDark, .06), .7); K.line(g, [V3(aa, c, zOf(aa) + .7), V3(ab, c, zOf(ab) + .7)], K.alpha(P.light, .4), .7); } }
    g.fillStyle = K.alpha(P.dark, .45); for (let k = 0; k < 8; k++) { const a = a0 + (k + .5) / 8; if (a < pa || a > pb) continue; for (const c of [.14, .86]) { const p = pt.apply(null, V3(a, c, zOf(a))); g.fillRect(p.x - .4, p.y - .4, .8, .8); } }
    // abutments: a block of dressed stone at each end, its face going down to the water, and a threshold board
    const abut = (aa, ab, inner) => {
      K.face(g, [V3(aa, 1, .6), V3(ab, 1, .6), V3(ab, 1, -2.2), V3(aa, 1, -2.2)], K.shade(stone, side + .04)); K.line(g, [V3(aa, 1, -2), V3(ab, 1, -2)], K.alpha(P.dark, .25), .7);
      K.face(g, [V3(aa, 0, .6), V3(ab, 0, .6), V3(ab, 1, .6), V3(aa, 1, .6)], K.shade(stone, .12));
      for (const c of [.2, .4, .6, .8]) K.line(g, [V3(aa, c, .6), V3(ab, c, .6)], K.alpha(P.dark, .2), .6); K.line(g, [V3((aa + ab) / 2, 0, .6), V3((aa + ab) / 2, 1, .6)], K.alpha(P.dark, .13), .6);
      K.line(g, [V3(aa, 0, .6), V3(aa, 1, .6)], K.alpha(P.light, .35), .7); K.line(g, [V3(ab, 0, .6), V3(ab, 1, .6)], K.alpha(P.light, .35), .7);
      K.line(g, [V3(inner, .1, zOf(inner) + .3), V3(inner, .9, zOf(inner) + .3)], K.shade(P.wall.woodDark, -.1), 1.6);
    };
    if (landA) abut(a0, a0 + ABUT, a0 + ABUT); if (landB) abut(a0 + 1 - ABUT, a0 + 1, a0 + 1 - ABUT);
  }


  // ===================================================================================================================
  // TREES. One way of drawing a leafy crown, used by the forest, the planted trees and the garden shrubs.
  // ===================================================================================================================
  function crown(g, cx, cy, R, c, rnd, o) {
    o = o || {}; const sy = o.sy || .9, n = o.n || 7, dk = K.shade(c, -.3), lt = K.shade(c, .2), hl = K.shade(c, .4), bl = [];
    for (let i = 0; i < n; i++) { const a = i / n * 6.283 + rnd() * .5; bl.push([Math.cos(a) * R * .52, Math.sin(a) * R * .44 * sy, R * (.46 + rnd() * .15)]); }
    const lay = (col, dx, dy, k) => { g.fillStyle = col; g.beginPath(); g.ellipse(cx + dx, cy + dy, R * .74 * k, R * .7 * k * sy, 0, 0, 7); g.fill(); for (const b of bl) { g.beginPath(); g.arc(cx + b[0] + dx, cy + b[1] + dy, b[2] * k, 0, 7); g.fill(); } };
    lay(dk, 0, 0, 1); lay(c, -R * .07, -R * .1, .9);
    g.fillStyle = lt; for (const b of bl) if (b[0] < R * .22 && b[1] < R * .14) { g.beginPath(); g.arc(cx + b[0] - R * .12, cy + b[1] - R * .14, b[2] * .62, 0, 7); g.fill(); }
    g.beginPath(); g.arc(cx - R * .18, cy - R * .3 * sy, R * .46, 0, 7); g.fill();
    g.fillStyle = hl; g.beginPath(); g.ellipse(cx - R * .3, cy - R * .5 * sy, R * .27, R * .16, -.5, 0, 7); g.fill();
    for (let i = 0; i < R * 1.3; i++) { const a = rnd() * 6.283, r = Math.sqrt(rnd()) * R * .95, x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r * .85 * sy, up = (x - cx) + (y - cy) < 0; g.strokeStyle = up ? hl : K.alpha(P.dark, .2); g.lineWidth = 1.1; g.beginPath(); g.arc(x, y, 1.9, PI * 1.05, PI * 1.75); g.stroke(); }
    if (o.fruit) for (let i = 0, m = o.nf || 9; i < m; i++) { const a = rnd() * 6.283, r = Math.sqrt(rnd()) * R * .82, x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r * .8 * sy, q = o.fr || 2; g.fillStyle = K.shade(o.fruit, -.3); g.beginPath(); g.arc(x + .4, y + .5, q + .1, 0, 7); g.fill(); g.fillStyle = o.fruit; g.beginPath(); g.arc(x, y, q, 0, 7); g.fill(); g.fillStyle = 'rgba(255,255,255,.75)'; g.fillRect(x - q * .55, y - q * .6, .8, .8); }
  }
  function trunk(g, x, y, h, w, col) { col = col || LF.trunk; const q = g.createLinearGradient(x - w, 0, x + w, 0); q.addColorStop(0, K.shade(col, .16)); q.addColorStop(1, K.shade(col, -.3)); g.fillStyle = q; g.beginPath(); g.moveTo(x - w * 1.6, y + 1); g.quadraticCurveTo(x - w * .8, y - 2, x - w * .7, y - h); g.lineTo(x + w * .7, y - h); g.quadraticCurveTo(x + w * .8, y - 2, x + w * 1.6, y + 1); g.quadraticCurveTo(x, y + 2.4, x - w * 1.6, y + 1); g.fill(); }
  function boughs(g, x, y, s, col) { g.strokeStyle = K.shade(col || LF.trunk, -.2); g.lineWidth = 1.8 * s; g.lineCap = 'round'; g.beginPath(); g.moveTo(x, y - 12 * s); g.lineTo(x - 6 * s, y - 20 * s); g.moveTo(x, y - 13 * s); g.lineTo(x + 6 * s, y - 19 * s); g.stroke(); }
  // a fir: skirts of drooping boughs one above the other. Each skirt has bowed sides and a hem of rounded lobes that
  // hangs lowest in the middle, and is shaded the way a leafy crown is: a dark shape, the colour over it a little up
  // and to the left, a soft patch of light on the lit side, and the same small strokes scribbled over it.
  // inf: draw only the boughs, that many px larger (the copy that leans with the wind over the still one)
  function fir(g, x, y, s, c, tiers, inf) {
    tiers = tiers || 4; inf = inf || 0; if (!inf) trunk(g, x, y, 9 * s, 2.1 * s, LF.trunkDark);
    const rnd = K.rng(31 + tiers * 7 + Math.round(s * 50)), hl = K.shade(c, .4);
    for (let i = 0; i < tiers; i++) {
      const f = i / (tiers - 1 || 1), w = (19 - 11 * f) * s + inf * (.4 + .8 * f), yb = y - (6 + i * 44 / tiers) * s, h = (22 - 5 * f) * s + inf * 1.6 * f, cc = K.shade(c, f * .1), n = f > .7 ? 3 : f > .3 ? 4 : 5, rim = w * .2, dr = w * .1 + 1.2;
      const hemY = (u, by, k) => by + rim * k * (1 - (2 * u - 1) * (2 * u - 1));
      const skirt = (dx, dy, k) => { const W = w * k, H = h * (k + (1 - k) * .4), by = yb + dy, cx = x + dx; g.beginPath(); g.moveTo(cx, by - H); g.quadraticCurveTo(cx + W * .3, by - H * .52, cx + W, by - 1);
        for (let j = 0; j < n; j++) { const u0 = j / n, u1 = (j + 1) / n, xa = cx + W - 2 * W * u0, xb = cx + W - 2 * W * u1; g.quadraticCurveTo((xa + xb) / 2, Math.max(hemY(u0, by, k), hemY(u1, by, k)) + dr * k * 1.8, xb, hemY(u1, by, k) - (j === n - 1 ? 1 : 0)); }
        g.quadraticCurveTo(cx - W * .3, by - H * .52, cx, by - H); g.closePath(); };
      if (i) el(g, x + .5 * s, yb + rim * 1.05, w * .8, w * .24, K.alpha(K.shade(c, -.5), .78));           // the shade this skirt throws on the one below
      skirt(0, 0, 1); g.fillStyle = K.shade(cc, -.3); g.fill();
      g.save(); skirt(0, 0, 1); g.clip();
      skirt(-w * .06, -1.3 * s, .93); g.fillStyle = cc; g.fill();
      g.fillStyle = K.shade(cc, -.13); g.beginPath(); g.ellipse(x + w * .52, yb - h * .12, w * .46, h * .62, -.3, 0, 7); g.fill();
      g.fillStyle = K.shade(cc, .2); g.beginPath(); g.ellipse(x - w * .34, yb - h * .36, w * .4, h * .5, .42, 0, 7); g.fill(); g.beginPath(); g.ellipse(x - w * .08, yb - h * .74, w * .2, h * .24, .3, 0, 7); g.fill();
      g.fillStyle = hl; g.beginPath(); g.ellipse(x - w * .4, yb - h * .4, w * .2, h * .2, .6, 0, 7); g.fill();
      for (let k = 0, m = Math.round(w * 1.25); k < m; k++) { const v = .22 + .78 * Math.sqrt(rnd()), uu = rnd() * 2 - 1, px = x + uu * w * v * .86, py = yb - h * (1 - v) + rim * (1 - uu * uu) * v - 1.5, up = uu < .12 && (uu < -.2 || v < .7);
        g.strokeStyle = up ? hl : K.alpha(P.dark, .2); g.lineWidth = 1.1; g.beginPath(); g.arc(px, py, 1.9, PI * 1.05, PI * 1.75); g.stroke(); }
      g.restore();
      // tips of the boughs along the hem, catching the light on the lit side
      g.lineCap = 'round'; g.lineWidth = 1; for (let j = 0; j < n; j++) { const u = (j + .5) / n, px = x + w - 2 * w * u, py = hemY(u, yb, 1) + dr * .62; g.strokeStyle = u > .45 ? K.shade(cc, .3) : K.shade(cc, -.42); g.beginPath(); g.moveTo(px - 1.6, py - 1.1); g.quadraticCurveTo(px, py + .9, px + 1.6, py - 1.1); g.stroke(); }
    }
  }
  // one tree of a kind, rooted at the sprite point (x, y). Returns nothing; H[kind] says how tall it is.
  const TREEH = { oak: 56, tall: 66, pine: 56, birch: 60, autumn: 54, blossom: 50, bush: 17 };
  function treeArt(g, kind, v, x, y, rnd) {
    if (kind === 'pine') return fir(g, x, y, .96, [LF.pine, LF.pineDark, K.mix(LF.pine, '#2a7d86', .5)][v % 3], v === 1 ? 5 : 4);
    if (kind === 'bush') return crown(g, x, y - 9, 11, [LF.mid, LF.hedge, LF.dark, K.mix(LF.light, LF.mid, .5)][v % 4], rnd, { sy: .78, n: 6, fruit: v === 1 ? AC.poppy : v === 3 ? AC.white : null, nf: 5, fr: 1.3 });
    if (kind === 'tall') { const c = [LF.deep, K.mix(LF.dark, LF.mid, .4)][v % 2]; trunk(g, x, y, 16, 2.6); crown(g, x, y - 26, 15, K.shade(c, -.08), rnd, { sy: 1 }); crown(g, x - 1, y - 44, 14, c, rnd, { sy: 1.1 }); return; }
    if (kind === 'birch') { const c = [LF.light, K.mix(LF.light, LF.mid, .55)][v % 2]; trunk(g, x, y, 30, 1.7, '#f1ecdf'); g.fillStyle = '#5a4a44'; for (const [a, b, w] of [[-1.2, 5, 2], [-.2, 11, 1.6], [-1, 17, 1.8], [0, 23, 1.4]]) g.fillRect(x + a, y - b, w, 1); crown(g, x + 3, y - 30, 11, K.shade(c, -.1), rnd, { sy: .95, n: 6 }); crown(g, x - 2, y - 43, 13, c, rnd, { sy: 1, n: 6 }); return; }
    const c = kind === 'autumn' ? [LF.autumn, '#e8b637'][v % 2] : kind === 'blossom' ? LF.blossom : [LF.dark, LF.mid, K.mix(LF.dark, LF.deep, .55)][v % 3];
    trunk(g, x, y, 18, 2.9); boughs(g, x, y, 1); crown(g, x, y - 33, 19, c, rnd, { fruit: kind === 'blossom' ? AC.white : null, nf: 12, fr: 1.4 });
  }
  // Each forest tree is drawn once, and then again in three quieter tones for the trees far from the town: a wash of
  // dark blue-green over the picture, which darkens it and takes contrast out of it, so that the distant forest sits back.
  const forestSpr = {}, TONEC = K.mix(LF.deep, '#17485c', .55), TONEA = [0, .17, .31, .44];
  // Which rendered picture stands for each kind of forest tree, by its variant number: [type, picture, wash]. Each is
  // scaled so that it stands as tall as the code-drawn tree of that kind (TREEH), measured from its foot to its point
  // `top`, so everything that goes by a tree's height (what it may hide, the bands along the land's front edges) holds.
  const RDARK = [LF.deep, .2], RWARM = ['#d9e23c', .17];
  const RTREE = { oak: [['forest', 0], ['forest', 0, RDARK], ['forest', 0, RWARM], ['forest', 0]], tall: [['forest', 1], ['forest', 1, RDARK]], birch: [['forest', 4], ['forest', 4, RWARM]], autumn: [['forest', 3]], blossom: [['forest', 2]],
    pine: [['pine2', 1], ['pine2', 2], ['pine2', 1, RDARK], ['pine2', 0]], bush: [['bush', 0], ['bush', 1], ['bush', 2], ['filler', 5]] };
  const RBUSHF = .8;
  function forestPic(kind, v, tone) {
    const list = RTREE[kind], q = list[v % list.length];
    if (!q[3]) { if (kind === 'bush') q[3] = q[0] === 'filler' ? 1 : RBUSHF; else { const b = A[q[0]]._render.got[q[1]], pts = A[q[0]].points[q[1]], top = pts && pts.top ? pts.top.y : 4 - b.ay; q[3] = Math.round(TREEH[kind] / (16 - top) * 1000) / 1000; } }
    return rPic(q[0], q[1], q[3], tone, q[2]);
  }
  function forestSprite(kind, v, tone) {
    if (RF) return forestPic(kind, v, tone);
    const k = kind + v; if (!forestSpr[k]) { spriteMade++; forestSpr[k] = K.sprite(1, 1, kind === 'bush' ? 24 : 74, g => treeArt(g, kind, v, 0, 16, K.rng(strHash(k) & 4095)), { pad: 4 }); }
    if (!tone) return forestSpr[k]; const kt = k + '~' + tone; let s = forestSpr[kt];
    if (!s) { const b = forestSpr[k], c = mkc(b.c.width, b.c.height), q = c.getContext('2d'); q.drawImage(b.c, 0, 0); q.globalCompositeOperation = 'source-atop'; q.fillStyle = K.alpha(TONEC, TONEA[tone]); q.fillRect(0, 0, c.width, c.height); s = forestSpr[kt] = { c, ax: b.ax, ay: b.ay, w: b.w, h: b.h }; }
    return s;
  }

  // ---- the forest: what stands on one tile outside the owned land ----
  // Trees never hide the river or a for-sale clearing, and reach at most a little way over owned land in front of them.
  // A tile with owned land straight in front of it (down the screen) is in the "far row": its tree is drawn as a sprite
  // of its own, so that it can sway, and whatever stands in front of a far-row tree is kept low.
  const farRow = (tx, ty) => !(flag(tx, ty) & (OWN | WATER | GLADE | ROAD)) && ((flag(tx + 1, ty) | flag(tx, ty + 1) | flag(tx + 1, ty + 1)) & OWN) !== 0;
  const itemCache = new Map();
  function forestItem(tx, ty) { const k = (ty + MG) * D + tx + MG; let it = itemCache.get(k); if (it === undefined) { it = forestItem0(tx, ty); itemCache.set(k, it); } return it; }
  function forestItem0(tx, ty) {
    const f = flag(tx, ty); if (f & (OWN | WATER | GLADE | ROAD)) return null;
    const r = rngAt(tx, ty, 31), far = farRow(tx, ty), st = hash(tx, ty, 33), su = hash(tx, ty, 34); let ox = .26 + r() * .48, oy = .26 + r() * .48, cap = 999;
    // now and then a tree stands right on the boundary of the land
    if (far) { if (st < .42) { if (flag(tx, ty + 1) & OWN) oy = .84 + su * .13; else if (flag(tx + 1, ty) & OWN) ox = .84 + su * .13; } }
    else if (st < .34) { if (flag(tx, ty - 1) & OWN) oy = .03 + su * .1; else if (flag(tx - 1, ty) & OWN) ox = .03 + su * .1; }
    for (const [a, b] of [[1, 0], [0, 1], [1, 1], [2, 1], [1, 2], [2, 2], [3, 2], [2, 3], [3, 3]]) { const q = flag(tx - a, ty - b); if (q & (WATER | GLADE)) cap = Math.min(cap, 16 * (a + b) - 6); else if (q & OWN) cap = Math.min(cap, 16 * (a + b) + 5); }      // (a field at the very edge of a plot must not be hidden by the forest in front of it)
    cap += (ox + oy - 1) * 16;
    for (const [a, b] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) if (flag(tx + a, ty + b) & WATER) cap = Math.min(cap, 30);
    if (!far && (farRow(tx - 1, ty) || farRow(tx, ty - 1) || farRow(tx - 1, ty - 1))) cap = Math.min(cap, 20);
    const bio = noise(tx, ty, 7, 3), t = r(); let kind = bio < .34 ? (t < .86 ? 'pine' : 'birch') : bio < .46 ? (t < .4 ? 'pine' : t < .7 ? 'oak' : t < .88 ? 'tall' : 'birch') : (t < .5 ? 'oak' : t < .78 ? 'tall' : t < .9 ? 'birch' : t < .95 ? 'pine' : t < .98 ? 'autumn' : 'blossom');
    // Structure at the scale of many trees: stands of older, taller trees and stands of young ones; glades of meadow
    // with no trees in them; outcrops of rock; and here and there one great tree that stands above the rest.
    let v = r() * 4 | 0, s = (.8 + r() * .26) * (.84 + .36 * noise(tx, ty, 9, 12)), big = 0; const gap = r() < .05, mn = noise(tx, ty, 5, 9), mead = mn > .76, rock = !mead && noise(tx, ty, 4, 15) > .85, tone = TONE[(ty + MG) * D + tx + MG] | 0;
    if (gap) cap = Math.min(cap, 20); if (mead) cap = Math.min(cap, mn > .81 ? 8 : r() < .4 ? 18 : 8); if (rock) cap = Math.min(cap, r() < .25 ? 16 : 6);
    if (cap >= 999 && !far && (kind === 'oak' || kind === 'tall' || kind === 'pine') && hash(tx, ty, 35) < .034) { big = 1.42 + r() * .2; s = big; }
    if (TREEH[kind] * s > cap) { const u = r(); if (cap >= 30 && u < .8) s = cap / TREEH[kind]; else if (cap >= 12 && u < .9) { kind = 'bush'; s = Math.min(1.3, cap / TREEH.bush) * (.72 + r() * .28); } else return { low: 1, mead, rock, tone, tx: tx + ox, ty: ty + oy, r }; }
    return { kind, v, s, tx: tx + ox, ty: ty + oy, h: TREEH[kind] * s, far, mead, tone, big };
  }
  // an irregular rounded patch round (cx, cy) in ground units: flat colour, crisp edge
  function patchPath(g, cx, cy, R, seed) {
    const p1 = hash(seed, 1, 50) * 6.283, p2 = hash(seed, 2, 50) * 6.283, p3 = hash(seed, 3, 50) * 6.283; g.beginPath();
    for (let i = 0; i < 28; i++) { const a = i / 28 * 6.283, rr = R * (1 + .17 * Math.sin(2 * a + p1) + .11 * Math.sin(3 * a + p2) + .07 * Math.sin(5 * a + p3)), x = cx + Math.cos(a) * rr, y = cy + Math.sin(a) * rr; i ? g.lineTo(x, y) : g.moveTo(x, y); }
    g.closePath();
  }
  function patch(g, cx, cy, R, seed, col) { patchPath(g, cx, cy, R, seed); g.fillStyle = col; g.fill(); }
  // the outline of a for-sale clearing, k times its size, shifted by (dx, dy)
  const GLN = 48;
  function gladePath(g, c, k, dx, dy) { g.beginPath(); for (let i = 0; i < GLN; i++) { const a = i / GLN * 6.283, rr = c.rad[i] * k * 32, x = c.x * 32 + Math.cos(a) * rr + (dx || 0), y = c.y * 32 + Math.sin(a) * rr + (dy || 0); i ? g.lineTo(x, y) : g.moveTo(x, y); } g.closePath(); }
  const gladeR = (c, a) => c.rad[((Math.round(a / 6.283 * GLN) % GLN) + GLN) % GLN];
  function stump(g, x, y, s, axe) {
    const c = LF.trunk; el(g, x + 2 * s, y + 1.2 * s, 5.4 * s, 2.6 * s, K.alpha(P.shadow, .22));
    g.fillStyle = K.shade(c, -.24); g.beginPath(); g.ellipse(x, y, 4.4 * s, 2.3 * s, 0, 0, PI); g.lineTo(x - 4 * s, y - 4.4 * s); g.lineTo(x + 4 * s, y - 4.4 * s); g.closePath(); g.fill();
    g.fillStyle = K.shade(c, .02); g.fillRect(x - 4 * s, y - 4.4 * s, 3 * s, 4.6 * s);
    el(g, x, y - 4.4 * s, 4 * s, 2.1 * s, K.shade(c, .42)); g.strokeStyle = K.shade(c, .12); g.lineWidth = .7; g.beginPath(); g.ellipse(x, y - 4.4 * s, 2.5 * s, 1.3 * s, 0, 0, 7); g.moveTo(x + 1 * s, y - 4.4 * s); g.ellipse(x, y - 4.4 * s, 1 * s, .5 * s, 0, 0, 7); g.stroke();
    g.fillStyle = K.shade(c, -.3); g.beginPath(); g.moveTo(x - 4.2 * s, y - .6 * s); g.lineTo(x - 6.4 * s, y + 1 * s); g.lineTo(x - 3 * s, y + 1.4 * s); g.fill(); g.beginPath(); g.moveTo(x + 3.4 * s, y + .2 * s); g.lineTo(x + 6 * s, y + 1.8 * s); g.lineTo(x + 2 * s, y + 1.9 * s); g.fill();
    if (axe) { g.strokeStyle = P.wall.woodPale; g.lineWidth = 1.5; g.lineCap = 'round'; g.beginPath(); g.moveTo(x + .6, y - 5.4 * s); g.lineTo(x + 7.4, y - 12.6 * s); g.stroke(); g.fillStyle = '#9aa3b5'; g.beginPath(); g.moveTo(x - 1.8, y - 6.4 * s); g.lineTo(x + 1.6, y - 8.2 * s); g.lineTo(x + 2.6, y - 5.2 * s); g.lineTo(x - .2, y - 3.9 * s); g.fill(); g.fillStyle = K.alpha(P.light, .7); g.fillRect(x - 1.2, y - 6.4 * s, 1.8, .7); }
  }
  // three sawn logs: two on the ground and one on top, lying along +x (dir 1) or +y (dir -1)
  function logPile(g, x, y, dir) {
    const c = LF.trunk, L = 8.5, log = (cx, cy, col) => { g.lineCap = 'butt'; g.strokeStyle = K.shade(col, -.2); g.lineWidth = 5.2; g.beginPath(); g.moveTo(cx - dir * L, cy - L * .5); g.lineTo(cx + dir * L, cy + L * .5); g.stroke(); g.strokeStyle = K.shade(col, .12); g.lineWidth = 2; g.beginPath(); g.moveTo(cx - dir * L, cy - L * .5 - 1.3); g.lineTo(cx + dir * L, cy + L * .5 - 1.3); g.stroke();
      el(g, cx + dir * L, cy + L * .5, 2.1, 2.6, K.shade(col, .44)); g.strokeStyle = K.shade(col, .1); g.lineWidth = .6; g.beginPath(); g.ellipse(cx + dir * L, cy + L * .5, 1, 1.3, 0, 0, 7); g.stroke(); };
    g.fillStyle = K.alpha(P.shadow, .22); g.beginPath(); g.ellipse(x + 3, y + 3.4, 14, 5, dir * .46, 0, 7); g.fill();
    log(x - dir * 2.6, y + 1.4, c); log(x + dir * 2.8, y - 1.3, K.shade(c, -.06)); log(x + dir * .3, y - 4, LF.trunkDark);
    for (const [dx, dy] of [[-9, 5], [-5, 7], [8, 7.6]]) { g.fillStyle = K.shade(c, .5); g.fillRect(x + dx, y + dy, 1.6, .8); }
  }
  // a surveyor's peg with a ribbon
  function peg(g, x, y, col) { el(g, x + 1.4, y + .5, 2.4, 1, K.alpha(P.shadow, .22)); g.fillStyle = K.shade(P.wall.woodPale, -.12); g.fillRect(x - .9, y - 7, 1.8, 7.4); g.fillStyle = P.wall.woodPale; g.fillRect(x - .9, y - 7, .8, 7.4); g.fillStyle = K.shade(col, -.2); g.beginPath(); g.moveTo(x + .9, y - 6.8); g.lineTo(x + 5.6, y - 5.4); g.lineTo(x + 4.2, y - 4.4); g.lineTo(x + 5.4, y - 3.2); g.lineTo(x + .9, y - 4.2); g.fill(); g.fillStyle = col; g.beginPath(); g.moveTo(x + .9, y - 6.8); g.lineTo(x + 4.4, y - 5.7); g.lineTo(x + .9, y - 5); g.fill(); }
  // a boulder: a dark body, a lit top and left face, a seam, and moss on its crown
  function boulder(g, x, y, s, col, seed) {
    const r = K.rng(seed + 3), w = (6.5 + r() * 3) * s, h = (6 + r() * 3.5) * s, t1 = .9 + r() * .12, t2 = .82 + r() * .2, poly = (pts, c) => { g.fillStyle = g.strokeStyle = c; g.lineWidth = 1.4; g.lineJoin = 'round'; g.beginPath(); pts.forEach((q, i) => i ? g.lineTo(x + q[0], y + q[1]) : g.moveTo(x + q[0], y + q[1])); g.closePath(); g.fill(); g.stroke(); };
    el(g, x + 3 * s, y + 1.4 * s, w * 1.2, w * .42, K.alpha(P.shadow, .26));
    poly([[-w, 0], [-w * .86, -h * .55], [-w * .38, -h * t1], [w * .3, -h * t2], [w * .9, -h * .45], [w, 0], [w * .5, w * .28], [-w * .5, w * .3]], K.shade(col, -.26));
    poly([[-w, 0], [-w * .86, -h * .55], [-w * .3, -h * .3], [-w * .2, w * .26], [-w * .5, w * .3]], K.shade(col, -.04));
    poly([[-w * .86, -h * .55], [-w * .38, -h * t1], [w * .3, -h * t2], [w * .46, -h * .36], [-w * .3, -h * .3]], K.shade(col, .16));
    g.strokeStyle = K.alpha(P.light, .55); g.lineWidth = 1; g.beginPath(); g.moveTo(x - w * .8, y - h * .56); g.lineTo(x - w * .38, y - h * t1 + .4); g.lineTo(x + w * .1, y - h * (t1 + t2) / 2 + .6); g.stroke();
    g.strokeStyle = K.alpha(P.dark, .28); g.lineWidth = .8; g.beginPath(); g.moveTo(x + w * .46, y - h * .36); g.lineTo(x + w * .34, y + w * .2); g.moveTo(x - w * .3, y - h * .3); g.lineTo(x + w * .46, y - h * .36); g.stroke();
    if (r() < .7) { el(g, x - w * .1, y - h * (t1 - .1), w * .36, h * .12, K.alpha(LF.mid, .85)); el(g, x - w * .22, y - h * (t1 - .06), w * .16, h * .07, K.alpha(LF.light, .9)); }
    blade(g, x - w * .9, y + 1.2, .9, LF.dark); blade(g, x + w * .8, y + 1.8, .8, K.mix(G.grassDark, LF.dark, .5));
  }
  // a felled tree left where it fell: the trunk lying along +x (dir 1) or +y (dir -1), stubs of boughs, its top still in leaf
  function felled(g, x, y, dir) {
    const c = LF.trunk, L = 15, ex = dir * L, ey = L * .5;
    g.fillStyle = K.alpha(P.shadow, .22); g.beginPath(); g.ellipse(x + 3, y + 3.6, 20, 5.4, dir * .46, 0, 7); g.fill();
    crown(g, x - ex * 1.12, y - ey * 1.12 - 3, 7.5, LF.mid, K.rng(5), { sy: .7, n: 5 });
    g.lineCap = 'round'; g.strokeStyle = K.shade(c, -.2); g.lineWidth = 1.6; g.beginPath(); for (const [u, hx, hy] of [[-.5, 3, -6], [-.1, -4, -5], [.3, 2.5, -5.5]]) { g.moveTo(x + ex * u, y + ey * u - 2); g.lineTo(x + ex * u + hx * dir, y + ey * u + hy); } g.stroke();
    g.lineCap = 'butt'; g.strokeStyle = K.shade(c, -.24); g.lineWidth = 6.6; g.beginPath(); g.moveTo(x - ex, y - ey); g.lineTo(x + ex, y + ey); g.stroke();
    g.strokeStyle = K.shade(c, .1); g.lineWidth = 2.6; g.beginPath(); g.moveTo(x - ex, y - ey - 1.7); g.lineTo(x + ex, y + ey - 1.7); g.stroke();
    g.strokeStyle = K.alpha(P.dark, .22); g.lineWidth = .7; g.beginPath(); for (const u of [-.6, -.2, .2, .55]) { g.moveTo(x + ex * u, y + ey * u - 2.6); g.lineTo(x + ex * u + dir * 1.2, y + ey * u + 2.4); } g.stroke();
    el(g, x + ex, y + ey, 2.7, 3.3, K.shade(c, .46)); g.strokeStyle = K.shade(c, .1); g.lineWidth = .6; g.beginPath(); g.ellipse(x + ex, y + ey, 1.4, 1.8, 0, 0, 7); g.stroke();
    for (const [dx, dy] of [[10, 7], [14, 9.5], [-4, 8], [3, 10.5], [18, 6.5]]) { g.fillStyle = K.shade(c, .5); g.fillRect(x + dx * dir, y + dy, 1.7, .9); }
  }
  // A for-sale clearing, pegged out for the buyer. Each is one of five kinds, by c.kind:
  //   0 a rough meadow of long grass, 1 a patch where trees have just been felled, 2 stony ground with boulders,
  //   3 a patch of wild flowers, 4 a mown lawn in stripes (the only one with stripes, and the rarest).
  const GLBASE = [K.mix(G.grass, G.grassDark, .4), K.mix(G.grass, G.grassDark, .16), K.mix(G.grass, G.grassDark, .28), K.mix(G.grass, G.grassLight, .25), G.grass];
  function gladeGround(g, c) {
    const kind = c.kind, r = K.rng(c.seed), X = c.x * 32, Y = c.y * 32, at = (a, k) => pt(c.x + Math.cos(a) * gladeR(c, a) * k, c.y + Math.sin(a) * gladeR(c, a) * k, 0), inside = lim => at(r() * 6.283, Math.sqrt(r()) * (lim || .86));
    g.save(); TT(g);
    gladePath(g, c, 1.07); g.fillStyle = ROUGH; g.fill();
    gladePath(g, c, 1); g.fillStyle = GLBASE[kind]; g.fill();
    g.save(); g.clip();
    const blob = (col, lim, R0, R1) => { const a = r() * 6.283, k = Math.sqrt(r()) * lim, rr = gladeR(c, a) * k * 32; patch(g, X + Math.cos(a) * rr, Y + Math.sin(a) * rr, R0 + r() * (R1 - R0), (r() * 9999) | 0, col); };
    if (kind === 4) {
      gladePath(g, c, .82, -1.5, -1.5); g.fillStyle = K.mix(G.grass, G.grassLight, .45); g.fill();
      g.save(); g.clip(); g.translate(X, Y); g.rotate(c.turn); g.fillStyle = K.alpha('#c4ec6a', .3); for (let k = -11; k < 11; k += 2) g.fillRect(-90, k * 7, 180, 7); g.restore();
    } else if (kind === 0) { for (let i = 0; i < 5; i++) blob(K.alpha(G.grassDark, .5), .8, 12, 24); for (let i = 0; i < 3; i++) blob(K.alpha(G.grassLight, .32), .7, 9, 17); for (let i = 0; i < 2; i++) blob(K.alpha(P.roof.straw, .2), .6, 8, 14); }
    else if (kind === 1) { for (let i = 0; i < 4; i++) blob(K.alpha(G.dirt, .5), .7, 9, 19); for (let i = 0; i < 3; i++) blob(K.alpha(G.soil, .3), .6, 6, 12); for (let i = 0; i < 2; i++) blob(K.alpha(G.grassLight, .3), .8, 9, 15); }
    else if (kind === 2) { for (let i = 0; i < 3; i++) blob(K.alpha(P.wall.stone, .5), .62, 9, 18); for (let i = 0; i < 3; i++) blob(K.alpha(P.wall.stoneWarm, .34), .7, 6, 12); for (let i = 0; i < 3; i++) blob(K.alpha(G.grassDark, .4), .85, 9, 16); }
    else { for (let i = 0; i < 4; i++) blob(K.alpha(G.grassLight, .42), .75, 11, 20); for (let i = 0; i < 3; i++) blob(K.alpha(G.grassDark, .3), .85, 8, 15); }
    g.restore(); g.restore();
    // round the rim: long grass, flowers and stones where the clearing meets the forest floor
    for (let i = 0; i < 26; i++) { const a = i / 26 * 6.283 + r() * .2, k = .96 + r() * .12, p = at(a, k), t = r(); if (t < .62) blade(g, p.x, p.y, 1.1 + r() * .7, t < .3 ? LF.dark : K.mix(G.grassDark, LF.dark, .4)); else if (t < .8) tinyFlower(g, p.x, p.y, FLOWERC[r() * 7 | 0], .95); else if (t < .9) pebble(g, p.x, p.y, .8 + r() * .6, P.wall.stoneWarm); }
    const small = [];
    if (kind === 0) {
      for (let i = 0; i < 54; i++) { const p = inside(.9), t = r(); small.push([p.y, () => blade(g, p.x, p.y, 1.3 + t * 1.1, t < .4 ? K.mix(G.grassDark, LF.dark, .45) : t < .75 ? K.shade(G.grassDark, -.02) : G.grassLight)]); }
      for (let i = 0; i < 16; i++) { const p = inside(.84), h = 6 + r() * 4, l = (r() - .5) * 3; small.push([p.y, () => { g.strokeStyle = K.mix(G.grassDark, P.roof.straw, .45); g.lineWidth = .9; g.beginPath(); g.moveTo(p.x, p.y); g.quadraticCurveTo(p.x, p.y - h * .6, p.x + l, p.y - h); g.stroke(); g.fillStyle = P.roof.straw; g.beginPath(); g.ellipse(p.x + l, p.y - h - 1, 1.1, 2.1, l * .15, 0, 7); g.fill(); }]); }
      for (let i = 0; i < 9; i++) { const p = inside(.8), col = FLOWERC[r() * 7 | 0]; small.push([p.y, () => tinyFlower(g, p.x, p.y, col, 1)]); }
    } else if (kind === 1) {
      for (let i = 0; i < 40; i++) { const p = inside(.8), t = r(); small.push([p.y - 100, () => { g.fillStyle = t < .6 ? K.shade(LF.trunk, .5) : P.wall.woodPale; g.fillRect(p.x, p.y, 1.2 + t * 1.2, .9); }]); }
      for (let i = 0; i < 9; i++) { const p = inside(.8), a = r() * 3; small.push([p.y - 100, () => { g.strokeStyle = K.shade(LF.trunkDark, -.05); g.lineWidth = 1; g.lineCap = 'round'; g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(p.x + Math.cos(a) * 6, p.y + Math.sin(a) * 2.6); g.moveTo(p.x + Math.cos(a) * 3, p.y + Math.sin(a) * 1.3); g.lineTo(p.x + Math.cos(a + 1) * 3 + 2, p.y - 1.8); g.stroke(); }]); }
      for (let i = 0; i < 12; i++) { const p = inside(.9); small.push([p.y, () => blade(g, p.x, p.y, 1 + r() * .5, G.grassDark)]); }
    } else if (kind === 2) {
      for (let i = 0; i < 22; i++) { const p = inside(.84), k = .6 + r() * 1, col = [P.wall.stone, P.wall.stoneWarm, P.wall.stoneBlue][r() * 3 | 0]; small.push([p.y, () => pebble(g, p.x, p.y, k, col)]); }
      for (let i = 0; i < 16; i++) { const p = inside(.9), t = r(); small.push([p.y, () => blade(g, p.x, p.y, 1.1 + t * .7, t < .5 ? LF.dark : G.grassDark)]); }
      for (let i = 0; i < 4; i++) { const p = inside(.8); small.push([p.y, () => tinyFlower(g, p.x, p.y, AC.white, .9)]); }
    } else if (kind === 3) {
      for (let d = 0; d < 4; d++) { const a = r() * 6.283, k = .15 + r() * .5, col = FLOWERC[(c.seed + d * 3) % 7], q0 = [c.x + Math.cos(a) * gladeR(c, a) * k, c.y + Math.sin(a) * gladeR(c, a) * k], sp = .32 + r() * .3;
        for (let i = 0, m = 13 + (r() * 9 | 0); i < m; i++) { const b = r() * 6.283, q = Math.sqrt(r()) * sp, tx = q0[0] + Math.cos(b) * q * 1.4, ty = q0[1] + Math.sin(b) * q, da = Math.atan2(ty - c.y, tx - c.x); if (Math.hypot(tx - c.x, ty - c.y) > gladeR(c, da) * .9) continue; const p = pt(tx, ty, 0), k2 = .9 + r() * .4; small.push([p.y, () => tinyFlower(g, p.x, p.y, col, k2)]); } }
      for (let i = 0; i < 18; i++) { const p = inside(.9), t = r(); small.push([p.y, () => blade(g, p.x, p.y, 1 + t * .7, t < .5 ? G.grassDark : K.shade(G.grassLight, -.05))]); }
    } else for (let i = 0; i < 8; i++) { const p = inside(.95); small.push([p.y, () => blade(g, p.x, p.y, 1, G.grassDark)]); }
    for (const q of c.props) { const p = at(q[0], q[1]); small.push([p.y, () => { if (q[2] === 0) stump(g, p.x, p.y, .85 + q[3] * .4, q[3] > .7); else if (q[2] === 1) logPile(g, p.x, p.y, q[3] < .5 ? 1 : -1); else if (q[2] === 3) felled(g, p.x, p.y, q[3] < .5 ? 1 : -1); else if (q[2] === 4 && RF) drawPic(g, rPic('rock', (q[3] * 30 | 0) % 3, ROCKF), p.x, p.y, .6 + q[3] * .5); else if (q[2] === 4) boulder(g, p.x, p.y, .75 + q[3] * .75, [P.wall.stone, P.wall.stoneBlue, P.wall.stoneWarm][(q[3] * 30 | 0) % 3], (q[3] * 997) | 0); else peg(g, p.x, p.y, q[3] < .5 ? AC.poppy : AC.orange); }]); }
    small.sort((a, b) => a[0] - b[0]); for (const q of small) q[1]();
  }
  // what lies on the forest floor: meadows and outcrops, the dark ground under each tree, the clearings, and the small things
  function* forestGroundG(g, x0, y0, x1, y1) {
    const inG = () => { g.save(); TT(g); }, outG = () => g.restore();
    yield* rowsG(x0 - 60, y0 - 40, x1 + 60, y1 + 60, (tx, ty) => { const it = forestItem(tx, ty); if (!it) return;
      if (it.mead) { const sd = Math.floor(it.tx) * 131 + Math.floor(it.ty), q = 1 - it.tone * .17; patch(g, it.tx * 32, it.ty * 32, 25, sd, K.alpha(K.mix(G.grassDark, G.grass, .35), .5 * q)); patch(g, it.tx * 32 - 1, it.ty * 32 - 1, 17, sd + 7, K.alpha(G.grass, .6 * q)); }
      else if (it.rock && it.low) { const sd = Math.floor(it.tx) * 57 + Math.floor(it.ty); patch(g, it.tx * 32, it.ty * 32, 21, sd, K.alpha(K.mix(P.wall.stone, FLOOR, .6), .36)); } }, inG, outG);
    yield* rowsG(x0 - 60, y0 - 40, x1 + 60, y1 + 60, (tx, ty) => { const it = forestItem(tx, ty); if (it && !it.low) pool(g, it.tx, it.ty, (it.kind === 'bush' ? .42 : .7) * (it.big || 1), .5); });
    for (const c of glades) { const p = pt(c.x, c.y, 0); if (p.x > x0 - 150 && p.x < x1 + 150 && p.y > y0 - 90 && p.y < y1 + 90) { if (over()) yield; gladeGround(g, c); } }
    if (over()) yield;
    yield* rowsG(x0 - 60, y0 - 40, x1 + 60, y1 + 60, (tx, ty) => {
      if (flag(tx, ty) & GLADE) return gladeTile(g, tx, ty); const it = forestItem(tx, ty); if (!it || !it.low) return; const p = pt(it.tx, it.ty, 0), r = rngAt(tx, ty, 39), k = r();
      if (RF) {             // rendered: one rock picture for an outcrop; a stump, a log, toadstools or a patch of flowers for the rest, with the small code-drawn things between
        if (it.rock) { const u = r(); drawPic(g, rPic('rock', (r() * 3) | 0, ROCKF, it.tone), p.x, p.y, .75 + u * .6); return; }
        if (k < .3) pebble(g, p.x, p.y, 1 + r() * .9, r() < .5 ? P.wall.stone : P.wall.stoneWarm); else if (k < .55) { blade(g, p.x, p.y, 1.5, K.mix(G.grassDark, LF.dark, .5)); blade(g, p.x + 5, p.y + 2, 1.2, LF.dark); }
        else if (k < .85) { if (it.mead || r() < .4) drawPic(g, rPic('filler', r() < .5 ? 0 : 1, FILLF, it.tone), p.x, p.y, .8 + r() * .3); else for (let i = 0; i < 3; i++) tinyFlower(g, p.x + (r() - .5) * 14, p.y + (r() - .5) * 7, FLOWERC[r() * 7 | 0], 1); }
        else drawPic(g, rPic('filler', 2 + ((r() * 3) | 0), FILLF, it.tone), p.x, p.y, .9 + r() * .25);
        return; }
      if (it.rock) { const col = K.mix([P.wall.stone, P.wall.stoneBlue, P.wall.stoneWarm][r() * 3 | 0], TONEC, TONEA[it.tone] * .8), n = 1 + (r() * 2.4 | 0); const bs = []; for (let i = 0; i < n; i++) bs.push([p.x + (r() - .5) * 20, p.y + (r() - .5) * 9, .7 + r() * 1.05, (r() * 999) | 0]); bs.sort((a, b) => a[1] - b[1]); for (const q of bs) boulder(g, q[0], q[1], q[2], col, q[3]); for (let i = 0; i < 3; i++) pebble(g, p.x + (r() - .5) * 26, p.y + (r() - .5) * 12, .7 + r() * .6, col); }
      else if (k < .3) pebble(g, p.x, p.y, 1 + r() * .9, r() < .5 ? P.wall.stone : P.wall.stoneWarm); else if (k < .55) { blade(g, p.x, p.y, 1.5, K.mix(G.grassDark, LF.dark, .5)); blade(g, p.x + 5, p.y + 2, 1.2, LF.dark); } else if (k < .85) for (let i = 0; i < (it.mead ? 6 : 3); i++) tinyFlower(g, p.x + (r() - .5) * 14, p.y + (r() - .5) * 7, FLOWERC[r() * 7 | 0], 1); else stump(g, p.x, p.y, .7, false); });
  }
  // The trees themselves, back to front (not those of the far row, which are sprites). A great tree can stand 110 px
  // high, so the rows go that far below the rectangle.
  const forestTree = (g, tx, ty, skipFar) => { const it = forestItem(tx, ty); if (!it || it.low || (skipFar && it.far)) return; const p = pt(it.tx, it.ty, 0), s = forestSprite(it.kind, it.v, it.tone), k = it.s; g.drawImage(s.c, p.x - s.ax * k, p.y - (s.ay + 16) * k, s.w * k, s.h * k); };
  const forestRows = (x0, y0, x1, y1) => [Math.floor((y0 - 12) / 16) - 2, Math.ceil((y1 + 116) / 16), Math.floor((x0 - 56) / 32) - 1, Math.ceil((x1 + 56) / 32) + 1];
  function drawForest(g, x0, y0, x1, y1, skipFar) { const [u0, u1, w0, w1] = forestRows(x0, y0, x1, y1); for (let u = u0; u <= u1; u++) for (let w = w0; w <= w1; w++) if (!((u + w) & 1)) forestTree(g, (u + w) >> 1, (u - w) >> 1, skipFar); }
  // the same for a block of ground: it may pause after any row, and after any tree whose picture had to be made first
  function* drawForestG(g, x0, y0, x1, y1) {
    const [u0, u1, w0, w1] = forestRows(x0, y0, x1, y1);
    for (let u = u0; u <= u1; u++) { for (let w = w0; w <= w1; w++) { if ((u + w) & 1) continue; const m = spriteMade; forestTree(g, (u + w) >> 1, (u - w) >> 1, true); if (m !== spriteMade && over()) yield; } if (over()) yield; }
  }
  function gladeTile(g, tx, ty) {
    const r = rngAt(tx, ty, 37);
    for (let i = 0; i < 2; i++) { const p = pt(tx + r(), ty + r(), 0); r() < .5 ? tinyFlower(g, p.x, p.y, FLOWERC[r() * 7 | 0], 1) : blade(g, p.x, p.y, 1.1, G.grassDark); }
  }
  // the wind at a place on the map: one slow wave for everything, so that neighbours lean together
  const windSeed = (X, Y) => X * .003 + Y * .005;

  // Tops of forest trees that reach over owned land in front of them: redrawn as sprites so that they hide what stands
  // behind them. One narrow band for each tile of such an edge, cut along the edge itself. A band leans with the wind
  // about that edge, so the treetops sway while their feet, which are part of the ground picture, stay put.
  const bands = new Map();
  function bandFor(e) {
    const key = e[0] + ',' + e[1] + ',' + e[4]; let b = bands.get(key); if (b) return b;
    const A0 = pt(e[0], e[1], 0), B0 = pt(e[2], e[3], 0), hi = A0.y < B0.y ? A0 : B0, lo = A0.y < B0.y ? B0 : A0, ex = (lo.x - hi.x) * .375, ey = (lo.y - hi.y) * .375;
    const a = { x: hi.x - ex, y: hi.y - ey }, c = { x: lo.x + ex, y: lo.y + ey }, bx0 = Math.min(a.x, c.x), bx1 = Math.max(a.x, c.x), by0 = a.y - 62, by1 = c.y, m = (c.y - a.y) / (c.x - a.x || 1), ws = windSeed((a.x + c.x) / 2, (a.y + c.y) / 2);
    b = { d: Math.max(e[0] + e[1], e[2] + e[3]) + .02, x0: bx0 - 3, y0: by0, x1: bx1 + 3, y1: by1, c: null, cs: 0, empty: false, draw: null };
    b.draw = g => { if (!b.c) return; const k = K.sway(V ? V.t || 0 : 0, ws, .024); g.save(); g.transform(1 + k * m, 0, -k, 1, k * (a.y - m * a.x), 0); g.drawImage(b.c, bx0, by0, bx1 - bx0, by1 - by0); g.restore(); };
    b.make = cs => {
      b.cs = cs; let any = false; tilesIn(bx0 - 40, by0, bx1 + 40, by1 + 84, (tx, ty) => { const it = forestItem(tx, ty); if (it && !it.low && !it.far) { const p = pt(it.tx, it.ty, 0), yl = a.y + (p.x - a.x) * (c.y - a.y) / (c.x - a.x || 1); if (p.y - it.h < Math.max(a.y, Math.min(c.y, yl)) + 4 && p.x > bx0 - 38 && p.x < bx1 + 38) any = true; } });
      if (!any) { b.empty = true; b.c = null; return; }
      b.c = mkc((bx1 - bx0) * cs, (by1 - by0) * cs); const g = b.c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.setTransform(cs, 0, 0, cs, -bx0 * cs, -by0 * cs);
      g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(c.x, c.y); g.lineTo(c.x, by0); g.lineTo(a.x, by0); g.closePath(); g.clip(); drawForest(g, bx0, by0, bx1, by1, true);
    };
    bands.set(key, b); return b;
  }



  // ===================================================================================================================
  // SMALL SPRITES, made when first needed and kept: fence pieces, garden things, reeds, railings, signs.
  // ===================================================================================================================
  const bits = {};
  const bit = (key, up, fn, o) => bits[key] || (bits[key] = K.sprite(1, 1, up, fn, Object.assign({ pad: 7 }, o)));
  const FLOWERSETS = [[AC.pink, AC.white, AC.violet], [AC.sun, AC.orange, AC.white], [AC.poppy, AC.sun, AC.white], [AC.violet, AC.sky, AC.white], [AC.pink, AC.poppy, AC.sun, AC.white]];
  const post = (g, x, y, up, col, cap) => { K.box(g, { x: x - .035, y: y - .035, w: .07, h: .07, up, col, ao: false }); if (cap) K.ball(g, x, y, up + 1.6, 2, cap); };
  // one tile edge of fence. edge 0: far right, 1: far left, 2: near left, 3: near right. gate leaves an opening.
  function fenceBit(style, edge, gate) {
    return bit('f' + style + edge + (gate ? 'g' : ''), 16, g => {
      const ins = style === 'hedge' ? .11 : style === 'wall' ? .09 : .05, along = edge === 0 || edge === 2, c = edge === 0 || edge === 1 ? ins : 1 - ins;
      const seg = (a, b) => { const x0 = along ? a : c, y0 = along ? c : a, x1 = along ? b : c, y1 = along ? c : b;
        if (style === 'hedge') K.hedge(g, x0, y0, x1, y1, { up: 9, thick: .17, seed: edge * 7 + a * 10, flower: edge === 2 ? AC.pink : null });
        else if (style === 'wall') K.lowWall(g, x0, y0, x1, y1, { up: 7.5, thick: .13, seed: edge + 3, col: P.wall.stoneWarm });
        else K.fence(g, x0, y0, x1, y1, style === 'rail' ? { kind: 'rail', up: 9 } : style === 'iron' ? { kind: 'iron', up: 11 } : { kind: 'picket', up: 9 }); };
      if (!gate) return seg(0, 1);
      const pc = style === 'hedge' || style === 'wall' ? P.wall.stoneWarm : style === 'iron' ? P.trim.iron : style === 'rail' ? P.wall.woodDark : P.trim.cream, cap = style === 'iron' ? P.trim.gold : style === 'picket' ? P.trim.cream : P.trim.stone;
      seg(0, .3); post(g, along ? .3 : c, along ? c : .3, 12.5, pc, cap); post(g, along ? .7 : c, along ? c : .7, 12.5, pc, cap); seg(.7, 1);
    });
  }
  // a gold coin and a price after it, centred on (cx, cy) of a board: letters fs px high, made smaller if wider than maxW
  function priceLine(q, txt, cx, cy, fs, maxW, cr) {
    q.font = '800 ' + fs + 'px ' + K.FONT; let tw = q.measureText(txt).width; const gap = cr * .5, all = () => cr * 2 + gap + tw;
    if (all() > maxW) { const k = (maxW - cr * 2 - gap) / tw; fs *= k; q.font = '800 ' + fs + 'px ' + K.FONT; tw = q.measureText(txt).width; }
    const x0 = cx - all() / 2;
    q.fillStyle = K.shade(P.trim.gold, -.34); q.beginPath(); q.arc(x0 + cr + .3, cy + .6, cr, 0, 7); q.fill(); q.fillStyle = P.trim.gold; q.beginPath(); q.arc(x0 + cr, cy, cr * .94, 0, 7); q.fill();
    q.strokeStyle = K.shade(P.trim.gold, -.2); q.lineWidth = cr * .14; q.beginPath(); q.arc(x0 + cr, cy, cr * .62, 0, 7); q.stroke(); q.fillStyle = K.shade(P.trim.gold, .5); q.beginPath(); q.arc(x0 + cr * .72, cy - cr * .3, cr * .3, 0, 7); q.fill();
    q.fillStyle = P.trim.wood; q.textAlign = 'left'; q.textBaseline = 'middle'; q.fillText(txt, x0 + cr * 2 + gap, cy + fs * .06);
  }
  const ITEMS = {
    bush: v => bit('bush' + v, 22, g => { K.bush(g, .5, .5, { r: 7.5 + (v % 3), col: [LF.mid, LF.hedge, LF.dark, K.mix(LF.light, LF.mid, .5)][v % 4], flower: [null, AC.pink, AC.white, AC.sun, AC.poppy][v % 5], seed: v + 3 }); if (v & 1) K.flowers(g, .78, .62, { n: 3, r: .1, seed: v }); }),
    bush2: v => bit('bush2' + v, 22, g => { K.bush(g, .34, .4, { r: 7, col: LF.hedge, seed: v + 11 }); K.bush(g, .66, .64, { r: 8.5, col: LF.mid, flower: [AC.pink, AC.white, AC.violet][v % 3], seed: v + 12 }); }),
    flw: v => bit('flw' + v, 12, g => K.flowers(g, .5, .5, { n: 9, r: .26, cols: FLOWERSETS[v % 5], seed: v + 5 })),
    bed: v => bit('bed' + v, 14, g => { K.ground(g, q => { K.face(q, [[.14, .3, 0], [.86, .3, 0], [.86, .7, 0], [.14, .7, 0]], K.shade(G.soilDark, -.05)); K.face(q, [[.17, .33, 0], [.83, .33, 0], [.83, .67, 0], [.17, .67, 0]], G.soil); }); K.flowers(g, .5, .42, { n: 6, r: .1, cols: FLOWERSETS[v % 5], seed: v + 8 }); for (let i = 0; i < 5; i++) K.flowers(g, .24 + i * .13, .5, { n: 2, r: .07, cols: FLOWERSETS[(v + 1) % 5], seed: v * 9 + i }); K.flowers(g, .5, .6, { n: 6, r: .1, cols: FLOWERSETS[(v + 2) % 5], seed: v + 28 }); }),
    veg: v => bit('veg' + v, 12, g => { K.ground(g, q => { K.face(q, [[.14, .16, 0], [.86, .16, 0], [.86, .84, 0], [.14, .84, 0]], G.soilDark); for (let k = 0; k < 4; k++) K.face(q, [[.17, .2 + k * .165, 0], [.83, .2 + k * .165, 0], [.83, .31 + k * .165, 0], [.17, .31 + k * .165, 0]], k & 1 ? G.soil : G.soilLight); }); const r = K.rng(v + 40); for (let k = 0; k < 4; k++) for (let i = 0; i < 5; i++) { const x = .23 + i * .135, y = .255 + k * .165; if ((k + v) % 3 === 0) { K.ball(g, x, y, 2.2, 2.6, K.shade(LF.light, (r() - .5) * .2)); } else if ((k + v) % 3 === 1) { K.tuft(g, x, y, { col: LF.mid, s: .8 }); const p = pt(x, y, 1); el(g, p.x, p.y, 1.1, 1, AC.orange); } else { K.ball(g, x, y, 2.6, 2.2, LF.dark); const p = pt(x, y, 2.4); el(g, p.x + .6, p.y, 1.1, 1.1, AC.poppy); } } }),
    topiary: v => bit('top' + v, 26, g => { K.pot(g, .3, .5, { plant: 'topiary', s: 1.05, col: v & 1 ? P.wall.stoneBlue : P.roof.terracotta }); K.pot(g, .7, .5, { plant: v & 1 ? 'flowers' : 'topiary', s: 1.05, flower: AC.pink, col: v & 1 ? P.wall.stoneBlue : P.roof.terracotta }); }),
    pots: v => bit('pots' + v, 18, g => { K.pot(g, .36, .4, { flower: FLOWERSETS[v % 5][0], seed: v }); K.pot(g, .62, .5, { flower: FLOWERSETS[(v + 1) % 5][0], s: 1.2, seed: v + 1 }); K.pot(g, .42, .68, { plant: 'bush', s: .9, seed: v + 2 }); }),
    bath: v => bit('bath' + v, 22, g => { const c = v & 1 ? P.wall.stoneBlue : P.wall.stone; K.cyl(g, { x: .5, y: .5, r: .1, r2: .07, up: 3, col: c, shadow: true }); K.cyl(g, { x: .5, y: .5, r: .045, up: 9, z: 3, col: c, top: false, ao: false }); K.cyl(g, { x: .5, y: .5, r: .1, r2: .2, z: 11, up: 3.4, col: c, top: G.water1, ao: false }); const p = pt(.5, .5, 14.4); el(g, p.x - 1.5, p.y - .4, 3, 1.2, K.alpha(G.foam, .8)); el(g, p.x + 4, p.y - 2.6, 2.2, 1.7, '#8a5a3c'); el(g, p.x + 5.6, p.y - 3.9, 1.3, 1.2, '#8a5a3c'); el(g, p.x + 4.2, p.y - 2, 1.5, 1, '#f1b98a'); g.fillStyle = AC.orange; g.fillRect(p.x + 6.6, p.y - 4, 1.4, .8); K.flowers(g, .26, .7, { n: 3, r: .08, seed: v }); }),
    tree: v => bit('gtree' + v, 44, g => { K.shadowRound(g, .5, .5, .24, 22); const p = pt(.5, .5, 0); trunk(g, p.x, p.y, 13, 2); crown(g, p.x, p.y - 22, 12.5, [LF.mid, LF.blossom, K.mix(LF.light, LF.mid, .5), LF.dark][v % 4], K.rng(v + 70), { fruit: [AC.poppy, AC.white, AC.sun, AC.orange][v % 4], nf: 7, fr: 1.6, n: 6 }); K.tuft(g, .36, .56); K.tuft(g, .66, .54); }),
    sunfl: v => bit('sunfl' + v, 26, g => { const r = K.rng(v + 90); for (let i = 0; i < 4; i++) { const x = .26 + i * .16 + (r() - .5) * .05, y = .5 + (r() - .5) * .16, h = 13 + r() * 7, p = pt(x, y, 0); g.strokeStyle = LF.dark; g.lineWidth = 1.3; g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(p.x + .6, p.y - h); g.stroke(); el(g, p.x - 2.2, p.y - h * .45, 2.4, 1.1, LF.mid); el(g, p.x + 2.6, p.y - h * .62, 2.4, 1.1, LF.mid); for (let k = 0; k < 8; k++) el(g, p.x + .6 + Math.cos(k * .785) * 2.9, p.y - h + Math.sin(k * .785) * 2.9, 1.5, 1.5, AC.sun); el(g, p.x + .6, p.y - h, 2.1, 2.1, '#7a4a22'); el(g, p.x + .2, p.y - h - .5, .9, .9, '#a3672f'); } }),
    rocks: v => bit('rocks' + v, 12, g => { const p = pt(.5, .5, 0); pebble(g, p.x - 5, p.y - 1, 2.2, P.wall.stone); pebble(g, p.x + 4, p.y + 2, 1.5, P.wall.stoneWarm); pebble(g, p.x + 1, p.y - 4, 1.1, P.wall.stoneBlue); K.flowers(g, .62, .34, { n: 4, r: .1, cols: FLOWERSETS[v % 5], seed: v }); K.tuft(g, .3, .62); K.tuft(g, .7, .7, { s: 1.2 }); }),
    wash: v => bit('wash' + v, 26, g => { K.shadowRound(g, .2, .5, .04, 12); K.shadowRound(g, .8, .5, .04, 12); K.line(g, [[.2, .5, 0], [.2, .5, 19]], P.wall.woodDark, 1.8); K.line(g, [[.8, .5, 0], [.8, .5, 19]], P.wall.woodDark, 1.8); K.line(g, [[.2, .5, 18], [.5, .5, 16.4], [.8, .5, 18]], '#f5f0e0', .7); const cols = [[AC.white, AC.sky, AC.poppy, AC.sun], [AC.pink, AC.white, AC.lime, AC.violet]][v & 1]; cols.forEach((c, i) => K.on(g, 'L', .27 + i * .14, .5, 17 - Math.sin((i + .5) / 4 * PI) * 1.4, q => { q.fillStyle = c; if (i & 1) { q.fillRect(-1.8, 0, 3.6, 7); } else { q.beginPath(); q.moveTo(-2.4, 0); q.lineTo(2.4, 0); q.lineTo(3.4, 2.4); q.lineTo(1.8, 3); q.lineTo(1.8, 6.4); q.lineTo(-1.8, 6.4); q.lineTo(-1.8, 3); q.lineTo(-3.4, 2.4); q.fill(); } q.fillStyle = K.alpha(P.dark, .14); q.fillRect(-1.8, 4.6, 3.6, 1.8); })); }),
    shed: v => bit('shed' + v, 34, g => { const c = [P.wall.boardGreen, P.wall.boardBlue, P.wall.wood, P.wall.barnRed][v % 4]; K.shadow(g, { x: .2, y: .2, w: .58, h: .54, up: 22 }); K.box(g, { x: .2, y: .2, w: .58, h: .54, up: 15, col: c, tex: 'plank', top: false, eave: 3, seed: v }); K.door(g, 'L', .49, .74, { w: 7, h: 12, col: K.shade(c, -.25), steps: 0 }); const roof = K.roofGable(g, { x: .14, y: .14, w: .7, h: .66, z: 15, rise: 9, axis: 'x', col: v & 1 ? P.roof.cocoa : P.roof.slate, tex: 'plank', wall: c, wallTex: 'plank' }); K.window(g, 'R', .78, .47, 6, { w: 6, h: 6 }); K.barrel(g, .9, .86, { s: .7 }); }),
    kennel: v => bit('kennel' + v, 22, g => { const c = [P.wall.woodPale, P.wall.boardWhite][v & 1]; K.shadow(g, { x: .3, y: .3, w: .4, h: .4, up: 14 }); K.box(g, { x: .3, y: .3, w: .4, h: .4, up: 8, col: c, tex: 'plank', top: false, seed: v }); K.on(g, 'L', .5, .7, 0, q => { q.fillStyle = K.shade(P.dark, -.1); q.beginPath(); q.moveTo(-2.8, 0); q.lineTo(-2.8, -4); q.arc(0, -4, 2.8, PI, 0); q.lineTo(2.8, 0); q.fill(); }); K.roofGable(g, { x: .26, y: .26, w: .48, h: .48, z: 8, rise: 6, axis: 'y', col: v & 1 ? P.roof.poppy : P.roof.teal, tex: 'plank', wall: c }); const p = pt(.86, .8, 0); el(g, p.x, p.y, 2.8, 1.5, P.accent.poppy); el(g, p.x, p.y - .5, 2, 1, '#c98a52'); }),
    bench: v => bit('gbench' + v, 20, g => { K.bench(g, .5, .5, { dir: v & 1 ? 'R' : 'L', col: [P.wall.wood, P.wall.boardTeal, P.wall.boardWhite][v % 3] }); K.pot(g, v & 1 ? .5 : .88, v & 1 ? .88 : .5, { flower: AC.pink, s: .8 }); }),
    mail: v => bit('mail' + v, 22, g => { const c = [AC.poppy, P.door.blue, P.door.green, P.door.yellow][v % 4]; K.shadowRound(g, .5, .5, .05, 10); K.line(g, [[.5, .5, 0], [.5, .5, 10]], P.wall.woodDark, 2); K.box(g, { x: .41, y: .44, w: .18, h: .12, z: 10, up: 5, col: c, ao: false }); K.on(g, 'L', .5, .56, 10, q => { q.fillStyle = K.shade(c, -.3); q.fillRect(-2, -3.6, 4, 1); q.fillStyle = P.trim.cream; q.fillRect(-1.4, -2, 2.8, 1.2); }); K.line(g, [[.6, .47, 12], [.6, .47, 18]], P.trim.cream, 1); K.on(g, 'L', .6, .47, 18, q => { q.fillStyle = AC.poppy; q.fillRect(0, 0, 3.4, 2.4); }); K.tuft(g, .42, .56); }),
    reed: v => bit('reed' + v, 30, g => { const r = K.rng(v + 50), p = pt(.5, .5, 0); K.ground(g, q => { el(q, p.x, p.y + .6, 9, 3.6, K.alpha(G.foam, .55)); el(q, p.x, p.y + .4, 6.5, 2.4, K.alpha(G.water3, .35)); }); const n = 9 + v * 2, st = [];
      for (let i = 0; i < n; i++) st.push([(r() - .5) * 13, (r() - .5) * 4, 12 + r() * 13, (r() - .5) * 7, r() < .36]); st.sort((a, b) => a[1] - b[1]);
      for (const [dx, dy, h, lean, cat] of st) { g.strokeStyle = cat ? K.shade(LF.dark, -.1) : r() < .5 ? LF.mid : K.shade(LF.light, -.05); g.lineWidth = cat ? 1.1 : 1.5; g.beginPath(); g.moveTo(p.x + dx, p.y + dy); g.quadraticCurveTo(p.x + dx + lean * .2, p.y + dy - h * .6, p.x + dx + lean, p.y + dy - h); g.stroke(); if (cat) { g.strokeStyle = '#7a4a2a'; g.lineWidth = 2.6; g.beginPath(); g.moveTo(p.x + dx + lean * .86, p.y + dy - h + 2.2); g.lineTo(p.x + dx + lean * .64, p.y + dy - h + 7); g.stroke(); g.strokeStyle = K.alpha(P.light, .4); g.lineWidth = .7; g.beginPath(); g.moveTo(p.x + dx + lean * .86 - .7, p.y + dy - h + 2.6); g.lineTo(p.x + dx + lean * .64 - .7, p.y + dy - h + 6.4); g.stroke(); } } }),
    // bridge railing along one tile: dir 'x' or 'y'; ends: 1 = a stone pier at the start, 2 = at the end; z0, z1: the height of the deck at its two ends
    rail: (dir, ends, z0, z1) => bit('rail' + dir + ends + '_' + z0 + '_' + z1, 30, g => {
      const X = dir === 'x', wd = P.wall.wood, col = X ? wd : K.shade(wd, -.18), dk = K.shade(col, -.28), at = (t, z) => X ? [t, .5, z + z0 + (z1 - z0) * t] : [.5, t, z + z0 + (z1 - z0) * t], t0 = ends & 1 ? ABUT * .5 : 0, t1 = ends & 2 ? 1 - ABUT * .5 : 1;
      { const A = at(t0, 0), B = at(t1, 0); K.line(g.sh || g, [[A[0] + .05, A[1], 0], [B[0] + .05, B[1], 0]], g.sh ? P.shadow : K.alpha(P.shadow, .2), 2.4); }
      const pier = t => { const q = at(t, 0), s = P.wall.stone; K.box(g, { x: q[0] - .075, y: q[1] - .075, w: .15, h: .15, z: 0, up: 12.5, col: s, tex: 'stone', ao: false, seed: 3 }); K.box(g, { x: q[0] - .095, y: q[1] - .095, w: .19, h: .19, z: 12.5, up: 1.8, col: K.shade(s, .1), ao: false }); K.ball(g, q[0], q[1], 16.4, 2.5, P.wall.stoneWarm); };
      const postAt = t => { K.line(g, [at(t, .4), at(t, 10.6)], dk, 3); K.line(g, [at(t, .8), at(t, 10.6)], col, 1.6); };
      if (ends & 1) pier(t0);
      for (const t of [0, .5, 1]) if (t > t0 + .1 && t < t1 - .1) postAt(t);
      for (const h of [4.4, 8.4]) { K.line(g, [at(t0, h), at(t1, h)], dk, 2.5); K.line(g, [at(t0, h + .3), at(t1, h + .3)], col, 1.5); }
      K.line(g, [at(t0, 11.2), at(t1, 11.2)], dk, 2.8); K.line(g, [at(t0, 11.5), at(t1, 11.5)], K.shade(wd, X ? .2 : .02), 1.7);
      if (!(ends & 1)) postAt(0); if (!(ends & 2)) postAt(1);
      if (ends & 2) pier(t1);
    }),
    // The big for-sale board, facing down-left ('L') or down-right ('R'). compact: the version for when the map is
    // seen small (a phone at zoom 1 or less): no words, only a coin and the price, as large as the board allows.
    sign: (cost, side, compact) => bit('sign' + cost + side + (compact ? 'c' : ''), 54, g => { cost = shortPrice(cost); const L = side !== 'R', px = t => L ? [t, .5] : [.5, 1 - t]; K.shadowRound(g, .5, .5, .34, 20);
      for (const t of [-.12, 1.12]) { const q = px(t); K.line(g, [[q[0], q[1], 0], [q[0], q[1], 36]], P.wall.woodDark, 3); K.line(g, [[q[0], q[1], 1], [q[0], q[1], 36]], K.alpha(P.light, .25), .9); K.ball(g, q[0], q[1], 37.5, 2.3, P.trim.gold); }
      K.sign(g, L ? 'L' : 'R', .5, .5, 9, { w: 46, h: 29, col: P.trim.cream, frame: P.trim.wood, draw: (q, w, h) => { const txt = String(cost); q.textBaseline = 'middle';
        if (compact) { q.fillStyle = AC.poppy; K.rr(q, -w / 2 + 1.3, -h / 2 + 1.3, w - 2.6, 3.6, 1.2); q.fill(); K.rr(q, -w / 2 + 1.3, h / 2 - 4.9, w - 2.6, 3.6, 1.2); q.fill(); priceLine(q, txt, 0, .4, 19.5, w - 5, 7); }
        else { q.fillStyle = AC.poppy; K.rr(q, -w / 2 + 1.3, -h / 2 + 1.3, w - 2.6, 10, 1.6); q.fill(); q.fillStyle = '#fff'; q.font = '800 8px ' + K.FONT; q.textAlign = 'center'; q.fillText('FOR SALE', 0, -h / 2 + 6.7); priceLine(q, txt, 0, 5.6, 13.5, w - 6, 5); } } });
      const a = px(-.14), b = px(1.14); K.tuft(g, a[0], a[1] + .06); K.tuft(g, b[0] + (L ? 0 : .06), b[1] + (L ? .06 : 0)); K.flowers(g, L ? .3 : .64, L ? .66 : .7, { n: 4, r: .14, seed: 3 }); K.flowers(g, L ? .74 : .66, L ? .64 : .3, { n: 3, r: .1, seed: 5, cols: [AC.sun, AC.white] }); }, { pad: 18 }),
    // a small board on one stake, a little askew, for the plots that do not carry the big one
    // cost null: a plain stake with no price, for a plot that cannot be bought yet
    stake: (cost, v, compact) => bit('stake' + cost + '_' + v + (compact ? 'c' : ''), 36, g => { const plain = cost == null; cost = shortPrice(cost); const L = !(v & 1), tilt = [-.09, .07, .11, -.05][v & 3]; K.shadowRound(g, .5, .5, .12, 14); K.line(g, [[.5, .5, 0], [.5, .5, 23]], P.wall.woodDark, 2.6); K.line(g, [[.5, .5, 1], [.5, .5, 23]], K.alpha(P.light, .25), .8);
      K.sign(g, L ? 'L' : 'R', .5, .5, plain ? 12 : 11, { w: plain ? 19 : 29, h: plain ? 11.5 : 15.5, col: P.trim.cream, frame: P.trim.wood, draw: (q, w, h) => { q.rotate(tilt); q.textBaseline = 'middle'; const txt = String(cost);
        if (plain) { q.fillStyle = AC.poppy; K.rr(q, -w / 2 + 1.2, -h / 2 + 1.2, w - 2.4, 2.6, .8); q.fill(); q.fillStyle = K.alpha(P.trim.wood, .5); K.rr(q, -w / 2 + 3, -.2, w - 6, 1.3, .6); q.fill(); K.rr(q, -w / 2 + 3, 2.4, w - 9, 1.3, .6); q.fill(); }
        else if (compact) { q.fillStyle = AC.poppy; K.rr(q, -w / 2 + 1.2, -h / 2 + 1.2, w - 2.4, 2.4, .8); q.fill(); priceLine(q, txt, 0, .9, 11.5, w - 4, 4); }
        else { q.fillStyle = AC.poppy; K.rr(q, -w / 2 + 1.2, -h / 2 + 1.2, w - 2.4, 6, 1); q.fill(); q.fillStyle = '#fff'; q.font = '800 4.9px ' + K.FONT; q.textAlign = 'center'; q.fillText('FOR SALE', 0, -h / 2 + 4.5); priceLine(q, txt, 0, 3.5, 7.2, w - 4, 2.7); } } });
      K.tuft(g, .42, .56); K.tuft(g, .6, .52, { s: .9 }); if (v & 2) K.flowers(g, L ? .7 : .56, L ? .58 : .3, { n: 3, r: .09, seed: v, cols: [AC.sun, AC.white, AC.pink] }); }, { pad: 14 }),
    // the furniture of a paved square: a stone tub of flowers for a corner, and stone bollards along a kerb
    tub: v => bit('tub' + v, 22, g => { const s = v & 1 ? P.wall.stoneWarm : P.wall.stone; K.shadow(g, { x: .39, y: .39, w: .22, h: .22, up: 8 }); K.box(g, { x: .39, y: .39, w: .22, h: .22, up: 5.4, col: s, tex: 'stone', top: G.soilDark, seed: v }); K.box(g, { x: .375, y: .375, w: .25, h: .25, z: 4.4, up: 1.4, col: K.shade(s, .1), top: false, ao: false });
      g.save(); g.translate(0, -5.5); if (v % 3 === 0) { K.bush(g, .5, .5, { r: 5.6, col: LF.hedge, seed: v + 2 }); } else { K.bush(g, .5, .5, { r: 4.6, col: LF.mid, flower: [AC.pink, AC.sun, AC.white, AC.poppy][v % 4], seed: v + 2 }); K.flowers(g, .5, .52, { n: 6, r: .09, cols: FLOWERSETS[v % 5], seed: v }); } g.restore(); }),
    bollards: (dir, m) => bit('boll' + dir + m, 14, g => { for (const t of [.25, .75]) { if (!(m & (t < .5 ? 1 : 2))) continue; const x = dir === 'x' ? t : .5, y = dir === 'x' ? .5 : t; K.cyl(g, { x, y, r: .042, r2: .034, up: 6.4, col: P.wall.stone, shadow: true }); K.ball(g, x, y, 7.4, 1.9, P.wall.stoneBlue); K.line(g, [[x - .03, y + .03, 4.6], [x + .03, y + .03, 4.6]], K.alpha(P.dark, .25), .7); } }),
  };

  // ===================================================================================================================
  // WHAT CHANGES WITH THE TOWN: clearings and signs, squares, far-row trees, bridge railings, reeds, gardens.
  // ===================================================================================================================
  let glades = [], plazas = [], sprs = [], gpaths = [], gardenTiles = new Map(), bandList = [], bareGarden = new Set(), forestHash = -1, riverHash = -1, landHash = -1;
  const tkey = (x, y) => (y + MG) * D + x + MG;
  // list: [[getSprite, tileX, tileY, sway], ...], drawn in order; an entry with sway leans in the wind about its foot
  const spriteAt = (list, d) => {
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9, got = null; const pos = list.map(l => { const p = pt(l[1], l[2], 0); x0 = Math.min(x0, p.x - 50); x1 = Math.max(x1, p.x + 60); y0 = Math.min(y0, p.y - 50); y1 = Math.max(y1, p.y + 50); return p; });
    return { d, x0, y0, x1, y1, draw(g) { if (!got) got = list.map(l => l[0]()); for (let i = 0; i < got.length; i++) { const s = got[i], p = pos[i], sw = list[i][3];
      if (sw) { const k = K.sway(V ? V.t || 0 : 0, windSeed(p.x, p.y) + i * .4, sw); g.save(); g.transform(1, 0, k, 1, p.x, p.y + 16); g.drawImage(s.c, -s.ax, -s.ay - 16, s.w, s.h); g.restore(); } else g.drawImage(s.c, p.x - s.ax, p.y - s.ay, s.w, s.h); } } };
  };
  // one sprite standing at a ground point, scaled by k, leaning with the wind by up to amp
  const swaySprite = (get, x, y, k, amp, jit) => { const p = pt(x, y, 0), ws = windSeed(p.x, p.y) + (jit || 0); let s = null;
    return { d: x + y, x0: p.x - 44 * k, y0: p.y - 86 * k, x1: p.x + 44 * k, y1: p.y + 12, draw(g) { s = s || get(); const w = K.sway(V ? V.t || 0 : 0, ws, amp); g.save(); g.transform(1, 0, w, 1, p.x, p.y); g.drawImage(s.c, -s.ax * k, -(s.ay + 16) * k, s.w * k, s.h * k); g.restore(); } }; };
  const REEDF = .7, ROCKF = .7, FILLF = .62;
  const SWAYS = { flw: .07, sunfl: .055, bed: .045, tree: .03, bush: .02, bush2: .02 };
  function derive(buys, cost) {
    sprs = []; glades = []; plazas = []; itemCache.clear();
    // for-sale clearings: each its own shape and size, somewhere near the middle of its plot, kept off the water
    let ocx = 0, ocy = 0, on = 0;
    for (let cy = 0; cy * CHN < N; cy++) for (let cx = 0; cx * CHN < N; cx++) if (flag(cx * CHN, cy * CHN) & OWN) { ocx += cx + .5; ocy += cy + .5; on++; }
    if (on) { ocx /= on; ocy /= on; }
    for (const [cx, cy] of buys) {
      const h = k => hash(cx, cy, 200 + k), mx = cx * CHN + CHN / 2 - .5 + (h(0) - .5) * 2.2, my = cy * CHN + CHN / 2 - .5 + (h(1) - .5) * 2.2; let best = null, bd = 1e9;
      for (let y = cy * CHN + 2; y < (cy + 1) * CHN - 2; y++) for (let x = cx * CHN + 2; x < (cx + 1) * CHN - 2; x++) { let wetN = 0; for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) if (flag(x + i, y + j) & WATER) wetN++; const dd = Math.hypot(x - mx, y - my) + wetN * 1.2 + (flag(x, y) & WATER ? 50 : 0); if (dd < bd) { bd = dd; best = [x, y]; } }
      if (!best || (flag(best[0], best[1]) & WATER)) continue;
      let kind = (cx * 2 + cy * 3 + (h(11) < .35 ? 1 : 0)) % 5; if (kind === 4 && h(12) < .55) kind = h(13) < .5 ? 0 : 3;          // neighbours differ; few are mown
      const c = { x: best[0] + .5 + (h(2) - .5) * .5, y: best[1] + .5 + (h(3) - .5) * .5, rad: new Float32Array(GLN), seed: cx * 37 + cy * 11 + 5, turn: h(4) < .5 ? 0 : PI / 2, props: [], rank: Math.hypot(cx + .5 - ocx, cy + .5 - ocy) + h(5) * .9, cx, cy, kind };
      const R0 = [1.95, 1.7, 1.35, 1.6, 1.7][kind] + h(6) * [.6, .5, .5, .55, .35][kind], long = .1 + h(14) * .26, p1 = h(7) * 6.283, p2 = h(8) * 6.283, p3 = h(9) * 6.283; let rad = [];
      for (let i = 0; i < GLN; i++) {
        const a = i / GLN * 6.283, ca = Math.cos(a), sa = Math.sin(a); let rr = R0 * (1 + long * Math.sin(2 * a + p1) + .13 * Math.sin(3 * a + p2) + .07 * Math.sin(5 * a + p3));
        for (let d = .2; d < rr + .5; d += .12) { const f = flag(Math.floor(c.x + ca * d), Math.floor(c.y + sa * d)); if (f & WATER) { rr = Math.min(rr, d - .5); break; } if (f & OWN) { rr = Math.min(rr, d - .12); break; } }
        rad.push([Math.max(.55, rr), 0]);
      }
      rad = smoothPts(smoothPts(rad, W3), W3); for (let i = 0; i < GLN; i++) c.rad[i] = rad[i][0];
      for (let j = -4; j <= 4; j++) for (let i = -4; i <= 4; i++) { const x = Math.floor(c.x) + i, y = Math.floor(c.y) + j, dx = x + .5 - c.x, dy = y + .5 - c.y; if (Math.hypot(dx, dy) < gladeR(c, Math.atan2(dy, dx)) * .96 && !(flag(x, y) & (WATER | OWN))) F[tkey(x, y)] |= GLADE; }
      // the sign stands a little off the middle; what else is on the clearing depends on its kind
      // (prop kinds: 0 a stump, 1 stacked logs, 2 a surveyor's peg, 3 a felled tree, 4 a boulder)
      const sa = h(10) * 6.283, sx = c.x + Math.cos(sa) * .35, sy = c.y + Math.sin(sa) * .35; c.sign = [sx, sy]; const placed = [];
      const r = K.rng(c.seed + 9), prop = (a, k, pk) => { const px = c.x + Math.cos(a) * gladeR(c, a) * k, py = c.y + Math.sin(a) * gladeR(c, a) * k, dd = (px + py) - (sx + sy), room = pk === 3 ? .95 : pk === 2 ? .25 : .55; if (Math.hypot(px - sx, py - sy) < .75 || (dd < .45 && dd > -1.6 && Math.abs((px - py) - (sx - sy)) < 1.1)) return; for (const q of placed) if (Math.hypot(px - q[0], py - q[1]) < Math.max(room, q[2])) return; placed.push([px, py, room]); c.props.push([a, k, pk, r()]); };
      const a0 = r() * 6.283;
      if (kind === 1) { prop(a0 + 2 + r(), .34 + r() * .2, 3); prop(a0 + 4.6 + r(), .5 + r() * .15, 1); if (r() < .5) prop(a0 + .4 + r() * .5, .6, 1); }
      else if (kind === 4 || (kind === 0 && r() < .6)) prop(a0 + 1 + r() * 4, .5 + r() * .2, 1);
      if (kind === 2) for (let i = 0, m = 4 + (r() * 3 | 0); i < m; i++) prop(a0 + i * 6.283 / m + r() * 1.2, .16 + r() * .6, 4); else if (kind === 3 && r() < .6) prop(r() * 6.283, .5 + r() * .2, 4);
      for (let i = 0, m = [1, 4, 1, 1, 2][kind] + (r() * [2, 3, 1.6, 1.6, 2][kind] | 0); i < m; i++) prop(a0 + i * 6.283 / m + r() * .9, .3 + r() * .48, 0);
      for (let i = 0, m = [3, 2, 3, 2, 4][kind]; i < m; i++) prop(a0 + .6 + i * 6.283 / m + r() * .5, .86, 2);
      glades.push(c);
    }
    // the full board with the price on the three plots nearest the town, a small one on a stake elsewhere
    const ranked = glades.slice().sort((a, b) => a.rank - b.rank);
    // Seen small, a sign is drawn in its compact form and somewhat larger than life about its foot, so that the price can be read.
    // The board with the price stands only while the land can be bought (the engine says so in v.afford: the level is
    // reached and the coins are there or nearly), and only on the three nearest plots; every other plot has a plain stake.
    // A board grows as the view shrinks, as the bubbles do, so that its price can always be read.
    ranked.forEach((c, i) => { const side = hash(c.cx, c.cy, 215) < .5 ? 'L' : 'R', v = (hash(c.cx, c.cy, 216) * 4 | 0), big = i < 3, p = pt(c.sign[0], c.sign[1], 0);
      sprs.push({ d: c.sign[0] + c.sign[1], x0: p.x - 110, y0: p.y - 190, x1: p.x + 110, y1: p.y + 40, draw(g) { const z = cssZoom, compact = z <= 1.05, board = big && (!V || V.afford !== false), k = !board ? (z >= 1 ? 1 : Math.min(1.3, Math.pow(1 / z, .5))) : z >= 1 ? 1 : Math.min(2.2, Math.max(1, .86 / z)), s = board ? ITEMS.sign(cost, side, compact) : ITEMS.stake(null, v, false); g.drawImage(s.c, p.x - s.ax * k, p.y - (s.ay + 16) * k, s.w * k, s.h * k); } }); });
    // paved squares: every road tile that is part of a block of 2 x 2 (not on water)
    const dry = (x, y) => (flag(x, y) & (ROAD | WATER)) === ROAD;
    for (let y = 0; y < N - 1; y++) for (let x = 0; x < N - 1; x++) if (dry(x, y) && dry(x + 1, y) && dry(x, y + 1) && dry(x + 1, y + 1)) { F[tkey(x, y)] |= PLAZA; F[tkey(x + 1, y)] |= PLAZA; F[tkey(x, y + 1)] |= PLAZA; F[tkey(x + 1, y + 1)] |= PLAZA; }
    { const seen = new Set();
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { if (!plazaAt(x, y) || seen.has(tkey(x, y))) continue; let ax = x, bx = x, ay = y, by = y; const st = [[x, y]]; seen.add(tkey(x, y));
        while (st.length) { const [px, py] = st.pop(); ax = Math.min(ax, px); bx = Math.max(bx, px); ay = Math.min(ay, py); by = Math.max(by, py); for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (plazaAt(px + i, py + j) && !seen.has(tkey(px + i, py + j))) { seen.add(tkey(px + i, py + j)); st.push([px + i, py + j]); } }
        const mx = (ax + bx + 1) / 2, my = (ay + by + 1) / 2; if (plazaAt(Math.floor(mx - .01), Math.floor(my - .01)) && plazaAt(Math.floor(mx), Math.floor(my))) plazas.push({ x: mx, y: my, r: Math.min(bx - ax, by - ay) >= 2 ? 13.5 : 10.4 }); } }
    let fh = 5, wh = 7, lh = 9; for (let i = 0; i < F.length; i++) { const f = F[i]; fh = Math.imul(fh ^ (f & (WATER | OWN | GLADE)), 16777619); wh = Math.imul(wh ^ (f & WATER ? f & (WATER | ROAD) : 0), 16777619); lh = Math.imul(lh ^ (f & OWN), 16777619); }
    if (wh !== riverHash) { riverHash = wh; deriveRiver(); } if (lh !== landHash) { if (landHash !== -1) landJump = true; landHash = lh; deriveLandShape(); }
    if (RF) fh = ~fh; if (fh !== forestHash) { forestHash = fh; bands.clear(); bandList = landEdges.filter(e => e[4]).map(bandFor); }
    // furniture of the squares: a tub of flowers at each outer corner, bollards along each kerb
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (plazaAt(x, y)) {
      const n = rdAt(x, y - 1), e = rdAt(x + 1, y), s = rdAt(x, y + 1), w = rdAt(x - 1, y), I = .085, v = (hash(x, y, 230) * 6 | 0);
      if (!n && !w) sprs.push(spriteAt([[() => ITEMS.tub(v), x + I - .5, y + I - .5]], x + y + 2 * I)); if (!n && !e) sprs.push(spriteAt([[() => ITEMS.tub(v + 1), x + .5 - I, y + I - .5]], x + y + 1));
      if (!s && !w) sprs.push(spriteAt([[() => ITEMS.tub(v + 2), x + I - .5, y + .5 - I]], x + y + 1)); if (!s && !e) sprs.push(spriteAt([[() => ITEMS.tub(v + 3), x + .5 - I, y + .5 - I]], x + y + 2 - 2 * I));
      const K0 = (16 - HWID - KERB * .5) / 32;
      const mx = (w ? 1 : 0) | (e ? 2 : 0), my = (n ? 1 : 0) | (s ? 2 : 0);          // no bollard beside a tub
      if (!n && mx) sprs.push(spriteAt([[() => ITEMS.bollards('x', mx), x, y + K0 - .5]], x + y + .5 + K0)); if (!s && mx) sprs.push(spriteAt([[() => ITEMS.bollards('x', mx), x, y + .5 - K0]], x + y + 1.5 - K0));
      if (!w && my) sprs.push(spriteAt([[() => ITEMS.bollards('y', my), x + K0 - .5, y]], x + y + .5 + K0)); if (!e && my) sprs.push(spriteAt([[() => ITEMS.bollards('y', my), x + .5 - K0, y]], x + y + 1.5 - K0));
    }
    // the far row of the forest: each tree a sprite that sways
    for (let y = -1; y < N; y++) for (let x = -1; x < N; x++) if (farRow(x, y)) { const it = forestItem(x, y); if (!it || it.low) continue; const kind = it.kind, v = it.v; sprs.push(swaySprite(() => forestSprite(kind, v, 0), it.tx, it.ty, it.s, kind === 'pine' ? .016 : kind === 'bush' ? .02 : .027, hash(x, y, 240) * .5)); }
    // bushes that sit across the boundary of the land
    for (const e of landEdges) {
      const h = k => hash(e[0] * 3 + e[2], e[1] * 3 + e[3], 250 + k); if (h(0) > .3) continue;
      const dx = e[2] - e[0], dy = e[3] - e[1], t = .2 + h(1) * .6, out = (e[4] ? 1 : -1) * (.05 + h(2) * .1), x = e[0] + dx * t + (dy ? out : 0), y = e[1] + dy * t + (dx ? out : 0);
      let bad = 0; for (const [i, j] of [[0, 0], [.3, .3], [-.3, -.3], [.3, -.3], [-.3, .3]]) { const fx = Math.floor(x + i), fy = Math.floor(y + j); if (flag(fx, fy) & (WATER | ROAD | GLADE | GARD) || entId(fx, fy)) bad = 1; } if (bad) continue;
      const v = h(3) * 4 | 0, k = .62 + h(4) * .42; sprs.push(swaySprite(() => forestSprite('bush', v), x, y, k, .022, h(5)));
    }
    // bridge railings and reeds
    const rd = rdAt, br = isBr;
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (br(x, y)) {
      const ax = bridgeAlongX(x, y, rd), sp = bridgeSpan(x, y, ax), a0 = ax ? x : y, q = z => Math.round(z * 5) / 5, z0 = q(humpZ((a0 - sp[0]) / sp[1])), z1 = q(humpZ((a0 + 1 - sp[0]) / sp[1]));
      const ends = (a0 === sp[0] && !(flag(ax ? x - 1 : x, ax ? y : y - 1) & WATER) ? 1 : 0) | (a0 === sp[0] + sp[1] - 1 && !(flag(ax ? x + 1 : x, ax ? y : y + 1) & WATER) ? 2 : 0);
      if (ax) { sprs.push(spriteAt([[() => ITEMS.rail('x', ends, z0, z1), x, y - .44]], x + y + .56)); sprs.push(spriteAt([[() => ITEMS.rail('x', ends, z0, z1), x, y + .44]], x + y + 1.44)); }
      else { sprs.push(spriteAt([[() => ITEMS.rail('y', ends, z0, z1), x - .44, y]], x + y + .56)); sprs.push(spriteAt([[() => ITEMS.rail('y', ends, z0, z1), x + .44, y]], x + y + 1.44)); }
    }
    for (const s of bankSites) if (hasReed(s)) {          // no reeds on a bridge's own tiles or the tiles next to them
      const q = reedSpot(s), x = q[0], y = q[1], v = (s.r * 1000 | 0) % 3;
      sprs.push(swaySprite(RF ? () => rPic('reed', v % 2, REEDF) : () => ITEMS.reed(v), x, y, 1, .05, s.r * 40));
    }
    deriveGardens(); deriveTrails();
  }
  const pickW = (r, list) => { let t = 0; for (let i = 1; i < list.length; i += 2) t += list[i]; let x = r() * t; for (let i = 0; i < list.length; i += 2) { x -= list[i + 1]; if (x <= 0) return list[i]; } return list[0]; };
  function deriveGardens() {
    gardenTiles = new Map(); gpaths = []; bareGarden.clear(); const used = new Set();
    const houses = [...ents.values()].filter(e => e.kind === 'house' || e.kind === 'civic').sort((a, b) => a.id - b.id);
    for (const e of houses) {
      if (rGot(e.type, e.id)) { dressRendered(e); continue; }
      const r = K.rng(e.id * 7 + 3), civic = e.kind === 'civic', mine = [], x = e.x, y = e.y, w = e.w, h = e.h;
      const style = civic ? pickW(r, ['hedge', 3, 'iron', 3, 'wall', 2]) : pickW(r, ['picket', 4, 'hedge', 2, 'wall', 1.5, 'rail', 1.5, 'mix', 2]);
      const b1 = r() < .62, b2 = r() < .62, variant = r() * 97 | 0;
      const own = (tx, ty) => { const t = gardenTiles.get(tkey(tx, ty)); return t && t.id === e.id ? t : null; };
      const claim = (tx, ty, side) => { if (!freeTile(tx, ty) || gardenTiles.has(tkey(tx, ty))) return; const t = { x: tx, y: ty, side, id: e.id, gate: -1 }; gardenTiles.set(tkey(tx, ty), t); mine.push(t); };
      for (let i = 0; i < w; i++) claim(x + i, y + h, 'L'); for (let j = 0; j < h; j++) claim(x + w, y + j, 'R');
      if (b1) for (let i = 0; i < w; i++) claim(x + i, y - 1, 'B'); if (b2) for (let j = 0; j < h; j++) claim(x - 1, y + j, 'B');
      if (own(x + w - 1, y + h) && own(x + w, y + h - 1)) claim(x + w, y + h, 'C');
      if (b2 && own(x, y + h) && own(x - 1, y + h - 1)) claim(x - 1, y + h, 'C'); if (b1 && own(x + w, y) && own(x + w - 1, y - 1)) claim(x + w, y - 1, 'B'); if (b1 && b2 && own(x, y - 1) && own(x - 1, y)) claim(x - 1, y - 1, 'B');
      // the front path: straight out from a wall to the nearest road within three tiles
      const i0 = (w - 1) >> 1, j0 = (h - 1) >> 1, reach = (sx, sy, dx, dy) => { for (let k = 0; k < 4; k++) { const tx = sx + dx * k, ty = sy + dy * k; if (flag(tx, ty) & ROAD) return k; const t = gardenTiles.get(tkey(tx, ty)); if (!freeTile(tx, ty) || (t && t.id !== e.id)) return -1; } return -1; };
      const cands = [[x + i0, y + h, 0, 1, 2], [x + w, y + j0, 1, 0, 3], [x + i0, y - 1, 0, -1, 0], [x - 1, y + j0, -1, 0, 1]]; let best = null, bk = 9;
      cands.forEach((c, i) => { const k = reach(c[0], c[1], c[2], c[3]); if (k >= 0 && k + (i > 1 ? 1.5 : 0) < bk) { bk = k + (i > 1 ? 1.5 : 0); best = [c, k]; } });
      if (!best && own(x + i0, y + h)) best = [cands[0], 1, true];
      if (best && best[1] > 0) { const c = best[0], k = best[1], t = own(c[0], c[1]); if (t) { t.gate = c[4]; t.path = 1; }
        const ex = c[2] > 0 ? 0 : c[2] < 0 ? 1 : .5, ey = c[3] > 0 ? 0 : c[3] < 0 ? 1 : .5, len = k - (best[2] ? .02 : -.2);
        gpaths.push({ x0: c[0] + ex - c[2] * .12, y0: c[1] + ey - c[3] * .12, x1: c[0] + ex + c[2] * len, y1: c[1] + ey + c[3] * len, kind: civic ? 'paved' : style === 'rail' ? 'dirt' : style === 'wall' || style === 'iron' ? 'paved' : 'stones', seed: e.id }); }
      // fences on the open edges, then what grows on each tile
      for (const t of mine) {
        F[tkey(t.x, t.y)] |= GARD; const far = [], mid = [], near = [], rr = rngAt(t.x, t.y, e.id + 7);
        const NB = [[0, -1], [-1, 0], [0, 1], [1, 0]];
        for (let k = 0; k < 4; k++) { const nx = t.x + NB[k][0], ny = t.y + NB[k][1]; if (own(nx, ny) || entId(nx, ny)) continue;
          const ek = (k === 0 || k === 2 ? 'h' : 'v') + (k === 3 ? t.x + 1 : t.x) + ',' + (k === 2 ? t.y + 1 : t.y); if (used.has(ek)) continue; used.add(ek);
          const st = style === 'mix' ? (k < 2 ? 'hedge' : 'picket') : style, gate = t.gate === k; (k < 2 ? far : near).push([() => fenceBit(st, k, gate), t.x, t.y]); }
        if (t.path) { const al = t.gate === 0 || t.gate === 2; if (!civic) mid.push([() => ITEMS.mail(variant % 4), t.x + (al ? .28 : (t.gate === 3 ? .3 : -.3)), t.y + (al ? (t.gate === 2 ? .3 : -.3) : .28)]); mid.push([() => ITEMS.flw(variant % 5), t.x + (al ? -.3 : 0), t.y + (al ? 0 : -.3), SWAYS.flw]); mid.push([() => ITEMS.flw((variant + 2) % 5), t.x + (al ? .3 : 0), t.y + (al ? -.06 : .3), SWAYS.flw]); }
        else {
          const v = rr() * 8 | 0, kind = t.side === 'B' ? pickW(rr, ['tree', 4, 'sunfl', 1.5, 'bush2', 2.5, 'wash', 1.6, 'shed', 1.4, 'veg', 1.5]) : pickW(rr, ['bush', 2.4, 'bed', 2, 'veg', 1, 'topiary', 1, 'bath', .8, 'tree', 1.3, 'bench', .7, 'sunfl', .8, 'rocks', .6, 'pots', .8, 'bush2', 1.2, 'kennel', .5, 'flw', 1]);
          const jx = kind === 'shed' || kind === 'veg' || kind === 'bed' || kind === 'wash' ? 0 : (rr() - .5) * .2, jy = kind === 'shed' || kind === 'veg' || kind === 'bed' || kind === 'wash' ? 0 : (rr() - .5) * .2;
          mid.push([() => ITEMS[kind](v), t.x + jx, t.y + jy, SWAYS[kind] || 0]);
          if (kind === 'bush' || kind === 'tree' || kind === 'bath' || kind === 'rocks') mid.push([() => ITEMS.flw((v + variant) % 5), t.x + (rr() < .5 ? -.24 : .24), t.y + (rr() - .5) * .3, SWAYS.flw]);
        }
        if (far.length) sprs.push(spriteAt(far, t.x + t.y + .56)); if (mid.length) sprs.push(spriteAt(mid, t.x + t.y + 1)); if (near.length) sprs.push(spriteAt(near, t.x + t.y + 1.44));
      }
    }
  }
  // A house or civic building that shows its rendered picture has its garden, fence and path inside the picture, so
  // none of the code-drawn garden above is made for it: no fence, no lawn, no path, nothing on the tiles against it.
  // What it gets instead is the odd rendered garden thing (pictures of type `dress`) standing by itself in the middle
  // of a free tile behind or beside a house, and only where the tiles round that tile are empty too: a washing line, a
  // vegetable bed, a log pile, a wheelbarrow, a kennel, a bird bath. A tile that holds one is a garden tile for walkers and footpaths (GARD) but gets no square of lawn.
  // Nothing is put in front of the house, where its door and path are, and nothing round a civic building.
  const DRESS_BACK = [6, 2, 7, 1.5, 9, 1.5, 8, 1, 10, 1], DRESS_SIDE = [11, 1.2, 8, 1, 7, 1.5, 10, 1, 9, .8];
  function dressRendered(e) {
    if (e.kind !== 'house') return; const x = e.x, y = e.y, w = e.w, h = e.h;
    const put = (tx, ty, list) => {
      const k = tkey(tx, ty); if (!freeTile(tx, ty) || gardenTiles.has(k)) return; const rr = rngAt(tx, ty, e.id + 7); if (rr() > .45) return;
      // only in open space: every tile round it is free grass or part of this house (no road, water, other building or garden)
      for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { if (!i && !j) continue; const nx = tx + i, ny = ty + j; if (nx >= x && nx < x + w && ny >= y && ny < y + h) continue; if (!freeTile(nx, ny) || gardenTiles.has(tkey(nx, ny))) return; }
      const v = pickW(rr, list); if (!rGot('dress', v)) return;
      gardenTiles.set(k, { x: tx, y: ty, side: 'B', id: e.id, gate: -1 }); F[k] |= GARD; bareGarden.add(k);
      sprs.push(spriteAt([[() => rGot('dress', v), tx, ty]], tx + ty + 1));
    };
    for (let i = 0; i < w; i++) put(x + i, y - 1, DRESS_BACK); for (let j = 0; j < h; j++) put(x - 1, y + j, DRESS_BACK);
    for (let j = 0; j < h; j++) put(x + w, y + j, DRESS_SIDE);
  }
  // garden paths, flat on the ground
  function gardenGround(g, x0, y0, x1, y1) {
    for (const p of gpaths) {
      const a = pt(p.x0, p.y0, 0), b = pt(p.x1, p.y1, 0); if (Math.max(a.x, b.x) < x0 - 20 || Math.min(a.x, b.x) > x1 + 20 || Math.max(a.y, b.y) < y0 - 20 || Math.min(a.y, b.y) > y1 + 20) continue;
      const r = K.rng(p.seed + 5), len = Math.hypot(p.x1 - p.x0, p.y1 - p.y0) * 32, ux = (p.x1 - p.x0) * 32 / len, uy = (p.y1 - p.y0) * 32 / len;
      g.save(); TT(g); g.translate(p.x0 * 32, p.y0 * 32); g.transform(ux, uy, -uy, ux, 0, 0);
      if (p.kind === 'paved') { g.fillStyle = K.shade(G.pavementEdge, -.12); g.fillRect(0, -5.6, len, 11.2); g.fillStyle = G.pavement; g.fillRect(0, -4.6, len, 9.2); g.strokeStyle = K.alpha(G.pavementEdge, .8); g.lineWidth = .7; g.beginPath(); for (let s = 4; s < len; s += 6) { g.moveTo(s, -4.6); g.lineTo(s, 4.6); } g.moveTo(0, 0); g.lineTo(len, 0); g.stroke(); }
      else if (p.kind === 'dirt') { g.fillStyle = K.shade(G.dirt, -.1); for (let s = 0; s < len; s += 4) { g.beginPath(); g.ellipse(s + 2, (r() - .5) * 2, 4.4, 4.6 + r() * 1.6, 0, 0, 7); g.fill(); } g.fillStyle = G.dirt; for (let s = 0; s < len; s += 4) { g.beginPath(); g.ellipse(s + 2, (r() - .5) * 2, 3.6, 3.4 + r() * 1.4, 0, 0, 7); g.fill(); } g.fillStyle = K.shade(G.dirt, .2); for (let s = 3; s < len; s += 5) g.fillRect(s, (r() - .5) * 5, 1.2, 1.2); }
      else for (let s = 3.5, k = 0; s < len - 2; s += 7.4, k++) { const oy = (k & 1 ? 1.3 : -1.3) + (r() - .5), c = K.shade(r() < .5 ? G.pavement : P.wall.stoneWarm, (r() - .5) * .14); g.fillStyle = K.shade(G.grassDark, -.22); g.beginPath(); g.ellipse(s + .5, oy + .5, 3.5, 4.3, 0, 0, 7); g.fill(); g.fillStyle = K.shade(c, -.18); g.beginPath(); g.ellipse(s + .3, oy + .3, 3.1, 3.9, 0, 0, 7); g.fill(); g.fillStyle = c; g.beginPath(); g.ellipse(s, oy, 2.9, 3.7, 0, 0, 7); g.fill(); }
      g.restore();
    }
  }

  // ===================================================================================================================
  // CLOUD SHADOWS
  // ===================================================================================================================
  let cloudImg = null;
  function cloudShape() { const c = mkc(256, 160), g = c.getContext('2d'), r = K.rng(77); for (let i = 0; i < 9; i++) { const x = 60 + r() * 136, y = 52 + r() * 56, R = 30 + r() * 28, q = g.createRadialGradient(x, y, R * .25, x, y, R); q.addColorStop(0, K.alpha(P.shadow, .75)); q.addColorStop(1, K.alpha(P.shadow, 0)); g.fillStyle = q; g.fillRect(0, 0, 256, 160); } return c; }
  const CLOUDS = [[0, 0, 620, 330], [900, 420, 760, 400], [380, 820, 540, 300], [1500, 120, 600, 340], [1300, 900, 700, 360]], CPX = 2200, CPY = 1400;
  const cloudSprite = { d: 1e9, draw(g) {
    const v = V; if (!v || LANDAPI.clouds === false) return; cloudImg = cloudImg || cloudShape(); const t = v.t || 0, a = g.globalAlpha; g.globalAlpha = a * .17;
    for (const c of CLOUDS) { const px = c[0] + t * 13, py = c[1] + t * 5.5, w = c[2], h = c[3];
      for (let x = px - Math.floor((px + w - v.x0) / CPX) * CPX; x < v.x1; x += CPX) for (let y = py - Math.floor((py + h - v.y0) / CPY) * CPY; y < v.y1; y += CPY) g.drawImage(cloudImg, x, y, w, h); }
    g.globalAlpha = a; } };

  // ===================================================================================================================
  // LAND
  // ===================================================================================================================
  let curCs = 1, bandsShown = false, cssZoom = 1, landJump = false;
  const shortPrice = n => typeof n !== 'number' ? n : n >= 10000 ? Math.round(n / 1000) + 'k' : n >= 1000 ? String(Math.round(n / 100) / 10) + 'k' : String(n);
  function waterAnim(g, v) {
    const t = v.t || 0, x0 = v.x0 - 16, x1 = v.x1 + 16, y0 = v.y0 - 8, y1 = v.y1 + 8; let n = 0;
    // streaks of two tones sliding downstream past each other, each along its own track: wide pale ones slowly, thin white ones fast
    for (let tone = 0; tone < 2; tone++) {
      g.beginPath(); n = 0;
      for (const q of glints) {
        if (q.tone !== tone || q.x1 < x0 || q.x0 > x1 || q.y1 < y0 || q.y0 > y1) continue; let f = (t * q.sp + q.ph) % 1; if (f < 0) f += 1;
        const P = q.pts, m = q.n - 1, c = f * m, h = q.half * Math.min(1, f * 5, (1 - f) * 5), a = Math.max(0, c - h), b = Math.min(m, c + h); if (b - a < .15) continue;
        let i = Math.floor(a), u = a - i; if (i >= m) { i = m - 1; u = 1; } g.moveTo(P[i * 2] + (P[i * 2 + 2] - P[i * 2]) * u, P[i * 2 + 1] + (P[i * 2 + 3] - P[i * 2 + 1]) * u);
        for (let k = i + 1; k <= b; k++) g.lineTo(P[k * 2], P[k * 2 + 1]);
        i = Math.floor(b); u = b - i; if (u > .01 && i < m) g.lineTo(P[i * 2] + (P[i * 2 + 2] - P[i * 2]) * u, P[i * 2 + 1] + (P[i * 2 + 3] - P[i * 2 + 1]) * u); n++;
      }
      if (n) { g.strokeStyle = tone ? K.alpha(G.foam, .72) : K.alpha(K.shade(G.water1, .12), .5); g.lineWidth = tone ? 1.1 : 1.8; g.lineCap = 'round'; g.lineJoin = 'round'; g.stroke(); }
    }
    if (v.slow && cssZoom < .7) {          // a device that is struggling, seeing the river small: the streaks and the foam line only
      g.save(); TT(g); g.lineCap = 'round'; g.strokeStyle = K.alpha(G.foam, .92); g.lineWidth = 2.1; g.setLineDash([10, 7, 4, 9, 15, 6]);
      for (const f of foamRuns) { if (f.x1 < x0 || f.x0 > x1 || f.y1 < y0 || f.y0 > y1) continue; g.lineDashOffset = (f.g ? -1 : 1) * t * 11 + f.off; g.stroke(f.p); }
      g.setLineDash([]); g.lineDashOffset = 0; g.restore(); return;
    }
    // eddies turning slowly in the lee of stones and reeds: two broken rings, one inside the other
    g.beginPath(); n = 0;
    for (const q of eddies) { if (q.x < x0 || q.x > x1 || q.y < y0 || q.y > y1) continue; const a = q.dir * t * .9 + q.ph, r = q.r * (1 + .08 * Math.sin(t * 1.3 + q.ph));
      g.moveTo(q.x + Math.cos(a) * r, q.y + Math.sin(a) * r * .5); g.ellipse(q.x, q.y, r, r * .5, 0, a, a + 3.5); g.moveTo(q.x + Math.cos(a + 3.4) * r * .5, q.y + Math.sin(a + 3.4) * r * .25); g.ellipse(q.x, q.y, r * .5, r * .25, 0, a + 3.4, a + 6.4); n++; }
    if (n) { g.strokeStyle = K.alpha(G.foam, .55); g.lineWidth = 1; g.lineCap = 'round'; g.stroke(); }
    // the foam at the water's edge travels along the bank with the stream
    g.save(); TT(g); g.lineCap = 'round'; g.strokeStyle = K.alpha(G.foam, .92); g.lineWidth = 2.1; g.setLineDash([10, 7, 4, 9, 15, 6]);
    for (const f of foamRuns) { if (f.x1 < x0 || f.x0 > x1 || f.y1 < y0 || f.y0 > y1) continue; g.lineDashOffset = (f.g ? -1 : 1) * t * 11 + f.off; g.stroke(f.p); }
    g.setLineDash([]); g.lineDashOffset = 0; g.restore();
    for (let k = 0; k < 3; k++) {
      // rings spreading from the reeds, and a wake of two lines trailing from every stone and bridge pile; both fade as they grow
      g.beginPath(); n = 0;
      for (const q of rings) { if (q.x < x0 || q.x > x1 || q.y < y0 || q.y > y1) continue; const f = (t * q.sp + q.ph) % 1; if ((f * 3 | 0) !== k) continue; const r = 3.5 + f * 9; g.moveTo(q.x + r, q.y); g.ellipse(q.x, q.y, r, r * .5, 0, 0, 6.283); n++; }
      for (const w of wakes) { if (w.x < x0 || w.x > x1 || w.y < y0 || w.y > y1) continue;
        for (let j = 0; j < 3; j++) { const f = (t * .5 + w.ph + j / 3) % 1; if ((f * 3 | 0) !== k) continue; const d = (2.5 + f * 15) * w.s, e = d + (3 + f * 3) * w.s;
          for (const sd of [-.36, .36]) { g.moveTo(w.x + w.ax * d + w.bx * sd * d, w.y + w.ay * d + w.by * sd * d); g.lineTo(w.x + w.ax * e + w.bx * sd * e, w.y + w.ay * e + w.by * sd * e); } n++; } }
      if (n) { g.strokeStyle = K.alpha(G.foam, [.62, .4, .18][k]); g.lineWidth = 1.05; g.lineCap = 'round'; g.stroke(); }
    }
  }
  // draw one block's picture, or the best stand-in there is
  function showBlock(g, b) {
    if (b.c) return g.drawImage(b.c, b.x0 - PAD, b.y0 - PAD, CW + 2 * PAD, CHH + 2 * PAD);
    for (const c2 of [2, 1.5, 1, .5]) { const o = blocks.get(c2 + ':' + b.i + ':' + b.j); if (o && o.c) return g.drawImage(o.c, b.x0 - PAD, b.y0 - PAD, CW + 2 * PAD, CHH + 2 * PAD); }
    g.fillStyle = FLOOR; g.fillRect(b.x0, b.y0, CW + .5, CHH + .5);
  }
  const csFor = eff => eff > 1.72 ? 2 : eff > 1.15 ? 1.5 : eff > .58 ? 1 : .5;
  LANDAPI = {
    clouds: true,
    dpr: 0,                                  // canvas pixels per CSS pixel, if the engine's differs from window.devicePixelRatio (0: use that)
    prof: [],                                // the longest single slice of each stage of making a block so far, in ms (for dev/land.html)
    readMs: 0,                               // how long the last re-reading of a changed town took, in ms
    invalidate() { dirty = true; },
    garden(tx, ty) { if (dirty && V) snapshot(); return !!(flag(tx, ty) & GARD); },      // (asked right after a change, before the next frame: read the town again first)
    // true if the straight road tile (tx, ty) has a zebra crossing painted at its end towards the junction tile (jx, jy)
    zebra(tx, ty, jx, jy) {
      if ((flag(tx, ty) & (ROAD | WATER | PLAZA)) !== ROAD || !junction(jx, jy, rdAt)) return false; const n = rdAt(tx, ty - 1), e = rdAt(tx + 1, ty), s = rdAt(tx, ty + 1), w = rdAt(tx - 1, ty);
      if (n + e + s + w !== 2 || !((n && s) || (e && w))) return false; return zebraSeed(tx, ty, jx < tx || jy < ty ? 0 : 1);
    },
    // Make the ground for a view before it is first shown (for a loading screen). v as for drawGround; scale = canvas
    // pixels per map pixel (zoom x device pixel ratio). drawGround does the same by itself the first time it is called.
    prebuild(v, scale) {
      V = v; snapshot(); const cs = csFor(scale || 1); curCs = cs;
      for (let j = Math.floor(v.y0 / CHH); j <= Math.floor(v.y1 / CHH); j++) for (let i = Math.floor(v.x0 / CW); i <= Math.floor(v.x1 / CW); i++) { const b = blockAt(cs, i, j); if (!b.built) buildNow(b); }
      for (const b of bandList) if (b.x1 >= v.x0 && b.x0 <= v.x1 && b.y1 >= v.y0 && b.y0 <= v.y1 && !b.empty && (!b.c || b.cs !== cs)) b.make(cs);
    },
    drawGround(g, v) {
      V = v; frame++; const ep = epoch; if (dirty || frame % 30 === 0 || snapHash === -1) { const a = performance.now(); snapshot(); if (ep !== epoch) LANDAPI.readMs = performance.now() - a; }
      const m = g.getTransform ? g.getTransform() : { a: 1, b: 0 }, eff = Math.hypot(m.a, m.b), cs = csFor(eff); curCs = cs; tick++; cssZoom = eff / (LANDAPI.dpr || window.devicePixelRatio || 1);
      const i0 = Math.floor(v.x0 / CW), i1 = Math.floor(v.x1 / CW), j0 = Math.floor(v.y0 / CHH), j1 = Math.floor(v.y1 / CHH), t0 = performance.now(), first = !everBuilt;
      // When the owned land has changed (a plot was bought), the ground and the forest edge in view are re-made in this
      // same frame, and the pictures kept for other zooms are dropped, so that no block of old ground is ever shown beside new.
      const jump = landJump; landJump = false;
      if (jump) { bandsShown = false; for (const b of [...blocks.values()]) if (b.cs !== cs) { if (b.c) { usedPx -= b.c.width * b.c.height; b.c.width = b.c.height = 0; } blocks.delete(b.key); } }
      // The first time, everything in view is made at once (this is the loading). After that at most one block is worked on
      // in a frame, a step or two at a time: first a block in view with no picture, then one whose picture is out of date,
      // then the blocks round the view, so that panning seldom meets a block that is not ready.
      let want = null, rank = 9;
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
        const b = blockAt(cs, i, j); b.used = tick;
        if (!b.built) { if (first || jump) buildNow(b); else { const k = b.c ? 2 : 1; if (k < rank) { rank = k; want = b; } } }
        showBlock(g, b);
      }
      if (!first) {
        if (job && (job.b.cs !== cs || (want && job.b.used !== tick))) { dropCanvas(job.c); job = null; }           // something in view comes before a block beside it
        if (!job && want) startJob(want);
        if (!job && usedPx < MAXPX * .72) { out: for (let j = j0 - 1; j <= j1 + 1; j++) for (let i = i0 - 1; i <= i1 + 1; i++) if (i < i0 || i > i1 || j < j0 || j > j1) { const b = blockAt(cs, i, j); if (!b.built) { b.used = tick - 1; startJob(b); break out; } } }
        if (job) { if (job.b.used !== tick) job.b.used = tick - 1; if (ep === epoch) stepJob(job.b.used === tick ? 4.5 : 2, t0); }       // not in a frame that has just re-read the town
      }
      if (usedPx > MAXPX) { const old = [...blocks.values()].filter(b => b.c && b.used < tick - 1).sort((a, b) => a.used - b.used); for (const b of old) { if (usedPx <= MAXPX * .7) break; usedPx -= b.c.width * b.c.height; b.c.width = b.c.height = 0; blocks.delete(b.key); } }
      waterAnim(g, v);
    },
    sprites(v, out) {
      V = v; if (snapHash === -1) snapshot();
      for (const s of sprs) if (s.x1 >= v.x0 && s.x0 <= v.x1 && s.y1 >= v.y0 && s.y0 <= v.y1) out.push(s);
      let made = 0; const lim = bandsShown ? 2 : 1e9;
      for (const b of bandList) if (b.x1 >= v.x0 && b.x0 <= v.x1 && b.y1 >= v.y0 && b.y0 <= v.y1 && !b.empty) { if ((!b.c || b.cs !== curCs) && made < lim) { b.make(curCs); made++; } if (b.c) out.push(b); }
      bandsShown = true;
      if (LANDAPI.clouds !== false) out.push(cloudSprite);
    }
  };
  window.LAND = LANDAPI;


  // ===================================================================================================================
  // DECORATIONS: ART.tree, pine, flowers, bench, lamp, fountain, pond.
  // ===================================================================================================================
  // rdyn(g, e, t, v, s, pts): the moving parts for a rendered picture (js/art_render.js). It is used for a building
  // whose rendered picture s = variant v is the one the engine shows; pts are that picture's named points, in map pixels
  // from the same origin. Until that picture has loaded the engine shows the code-drawn picture number v % n, and the
  // code-drawn dyn is called for that one.
  const NOPTS = {};
  function def(type, n, w, h, up, draw, dyn, o, rdyn) {
    const c = [], norm = v => (((v | 0) % n) + n) % n;
    const me = A[type] = { variants: n, sprite(v) { v = norm(v); return c[v] || (c[v] = K.sprite(w, h, up, g => draw(g, v), o)); }, dyn: dyn ? (g, e, t, now) => {
      e = e || {}; const st = me._render;
      if (st) { const m = me.variants > 0 ? me.variants | 0 : 1, v = (((e.id | 0) % m) + m) % m, s = st.got[v]; if (s) { if (rdyn) rdyn(g, e, t || 0, v, s, (me.points && me.points[v]) || NOPTS); return; } return dyn(g, e, t || 0, v % n, now); }
      dyn(g, e, t || 0, norm(e.id || 0), now); } : undefined };
  }
  const idPh = (e, k) => hash((e && e.id) | 0, k | 0, 91);
  const apple = (g, x, y, r, c) => { el(g, x + .4, y + .4, r, r, K.shade(c, -.3)); el(g, x, y, r, r, c); g.fillStyle = 'rgba(255,255,255,.75)'; g.fillRect(x - r * .5, y - r * .6, .8, .8); };
  const cobblePad = (q, cx, cy, r, col) => K.on(q, 'T', cx, cy, 0, s => { s.fillStyle = K.shade(col, -.2); s.beginPath(); s.arc(.6, .6, r * 32 + 1, 0, 7); s.fill(); s.fillStyle = col; s.beginPath(); s.arc(0, 0, r * 32, 0, 7); s.fill(); s.strokeStyle = K.alpha(P.dark, .16); s.lineWidth = .7; for (let k = 1; k < 3; k++) { s.beginPath(); s.arc(0, 0, r * 32 * k / 3, 0, 7); s.stroke(); } s.beginPath(); for (let k = 0; k < 10; k++) { const a = k * .628; s.moveTo(Math.cos(a) * r * 10.6, Math.sin(a) * r * 10.6); s.lineTo(Math.cos(a) * r * 32, Math.sin(a) * r * 32); } s.stroke(); s.fillStyle = K.alpha(P.light, .25); s.beginPath(); s.arc(-r * 9, -r * 9, r * 13, 0, 7); s.fill(); });
  // a small bird: dir 1 faces right
  function bird(g, x, y, dir, col, belly, flap) { g.save(); g.translate(x, y); g.scale(dir, 1); el(g, 0, -2, 2.7, 2, col); el(g, .6, -1.6, 1.8, 1.3, belly); el(g, 2.2, -3.8, 1.6, 1.5, col); g.fillStyle = AC.orange; g.beginPath(); g.moveTo(3.6, -4); g.lineTo(5.2, -3.5); g.lineTo(3.6, -3.1); g.fill(); g.fillStyle = '#2a1a4a'; g.fillRect(2.5, -4.4, .7, .7); g.fillStyle = K.shade(col, -.25); g.beginPath(); if (flap) { g.moveTo(-1.6, -2.6); g.lineTo(-.6, -6.4); g.lineTo(1, -2.8); } else { g.moveTo(-2.6, -2.8); g.lineTo(-4.6, -1.2); g.lineTo(-.6, -1.6); } g.fill(); g.restore(); }

  // A top is the part of a planted thing that leans with the wind. It is in the picture already (which also serves as
  // the building's icon and tap shape), so dyn draws it again on top, a pixel larger all round, leaning by K.sway about
  // the foot of the trunk: the still copy underneath never shows.
  const tops = {}, noFx = mkc(1, 1).getContext('2d');
  const topSprite = (key, up, fn) => tops[key] || (tops[key] = K.sprite(1, 1, up, g => { g.sh = noFx; fn(g); }));
  const lean = (g, e, t, amp, py, s) => { const k = K.sway(t, windSeed((e.x - e.y) * 32 || 0, (e.x + e.y) * 16 || 0) + idPh(e, 9) * .5, amp); g.save(); g.transform(1, 0, k, 1, -k * py, 0); g.drawImage(s.c, -s.ax, -s.ay, s.w, s.h); g.restore(); return k; };

  // The same for a rendered picture s: the part of it above the line y = yc (map pixels from the origin; a line through
  // the trunk) is drawn again, leaning about that line, where the still picture and the leaning one agree.
  const leanPic = (g, e, t, amp, yc, s) => { const k = K.sway(t, windSeed((e.x - e.y) * 32 || 0, (e.x + e.y) * 16 || 0) + idPh(e, 9) * .5, amp), hh = yc + s.ay, q = s.c.width / s.w; g.save(); g.transform(1, 0, k, 1, -k * yc, 0); g.drawImage(s.c, 0, 0, s.c.width, hh * q, -s.ax, -s.ay, s.w, hh); g.restore(); return k; };

  // ---- apple tree ----
  const TREEC = [LF.mid, LF.dark, K.mix(LF.light, LF.mid, .45), K.mix(LF.mid, LF.dark, .5)], TREEF = [AC.poppy, AC.sun, AC.poppy, '#ff8f5a'];
  function appleCrown(g, v, inf) {
    const p = pt(.5, .5, 0), r = K.rng(v * 13 + 77), fr = TREEF[v], c = TREEC[v];
    if (v === 1) { crown(g, p.x + 3, p.y - 30, 16 + inf, K.shade(c, -.06), r, { fruit: fr, nf: 6 }); crown(g, p.x - 2, p.y - 43, 17 + inf, c, r, { fruit: fr, nf: 9 }); }
    else if (v === 3) { crown(g, p.x, p.y - 34, 20 + inf, c, r, { fruit: fr, nf: 11, sy: .86 }); for (let i = 0; i < 16; i++) { const a = r() * 6.283, q = Math.sqrt(r()) * 17; el(g, p.x + Math.cos(a) * q, p.y - 34 + Math.sin(a) * q * .75, 1.3, 1.1, i % 3 ? AC.white : LF.blossom); } }
    else crown(g, p.x, p.y - 34, (v === 2 ? 18.5 : 20) + inf, c, r, { fruit: fr, nf: v === 2 ? 10 : 13, fr: 2.2 });
  }
  def('tree', 4, 1, 1, 76, (g, v) => {
    const p = pt(.5, .5, 0), r = K.rng(v * 13 + 5), fr = TREEF[v];
    K.ground(g, q => { for (let i = 0; i < 4; i++) { const a = pt(.2 + r() * .6, .25 + r() * .55, 0); blade(q, a.x, a.y, .9, G.grassDark); } });
    K.shadowRound(g, .5, .5, .3, 30);
    if (v === 1) { K.line(g, [[.8, .62, 0], [.62, .5, 30]], P.wall.woodDark, 1.5); K.line(g, [[.93, .55, 0], [.75, .43, 30]], P.wall.woodDark, 1.5); for (let k = 1; k < 7; k++) K.line(g, [[.8 - .18 * k / 7.5, .62 - .12 * k / 7.5, k * 4], [.93 - .18 * k / 7.5, .55 - .12 * k / 7.5, k * 4]], P.wall.wood, 1.1); }
    trunk(g, p.x, p.y, 19, 3.1); boughs(g, p.x, p.y, 1.05);
    appleCrown(g, v, 0);
    const dropped = [[.24, .62], [.7, .76], [.36, .82]]; for (let i = 0; i < (v === 2 ? 1 : 3); i++) { const a = pt(dropped[i][0], dropped[i][1], 1.6); apple(g, a.x, a.y, 1.7, fr); }
    if (v === 2) { K.cyl(g, { x: .26, y: .72, r: .1, r2: .13, up: 5, col: P.wall.woodPale, hoops: [.5], hoopCol: K.shade(P.wall.wood, -.2), hoopW: .8, top: K.shade(P.wall.wood, -.3), shadow: true }); for (const [dx, dy] of [[-2, -5.4], [1.5, -5], [-.2, -6.6], [3, -6]]) { const a = pt(.26, .72, 0); apple(g, a.x + dx, a.y + dy, 1.7, fr); } }
    K.tuft(g, .36, .58); K.tuft(g, .64, .6, { s: .9 });
  }, (g, e, t, v) => {
    const p = pt(.5, .5, 0), col = v === 3 ? LF.blossom : LF.light;
    lean(g, e, t, .03, p.y, topSprite('tree' + v, 76, q => appleCrown(q, v, 1.7)));
    for (let i = 0; i < 2; i++) { const f = (t * (.13 + i * .04) + idPh(e, i)) % 1, k = Math.floor(t * (.13 + i * .04) + idPh(e, i)), x0 = (hash(e.id | 0, k, i + 3) - .5) * 30, a = Math.min(1, f * 8) * Math.min(1, (1 - f) * 4); if (f > .75) continue; const x = p.x + x0 + Math.sin(f * 14 + i) * 3.5 + f * 8, y = p.y - 30 + f / .75 * 31; g.save(); g.globalAlpha *= a; g.translate(x, y); g.rotate(f * 16); el(g, 0, 0, 1.7, .9, i ? col : K.shade(col, -.1)); g.restore(); }
  }, null, (g, e, t, v, s, P) => {
    // rendered: the crown leans about a line through the trunk; a leaf flutters down from the crown, and now and then an apple drops
    const top = P.top ? P.top.y : 6 - s.ay, tx = P.trunk ? P.trunk.x : 0, ty = P.trunk ? P.trunk.y : 16, H = ty - top, ga = g.globalAlpha;
    leanPic(g, e, t, .03, top + H * .76, s);
    { const ph = t * .13 + idPh(e, 0), f = ph % 1; if (f < .75) { const x0 = (hash(e.id | 0, Math.floor(ph), 3) - .5) * 30, x = tx + x0 + Math.sin(f * 14) * 3.5 + f * 8, y = top + H * .45 + f / .75 * H * .56; g.save(); g.globalAlpha = ga * Math.min(1, f * 8) * Math.min(1, (.75 - f) * 6); g.translate(x, y); g.rotate(f * 16); el(g, 0, 0, 1.7, .9, LF.light); g.restore(); } }
    { const ph = t * .09 + idPh(e, 1), f = ph % 1; if (f < .3) { const u = f / .3, x = tx + (hash(e.id | 0, Math.floor(ph), 4) - .5) * 26, y0 = top + H * .5, yg = ty + 1 + (hash(e.id | 0, Math.floor(ph), 5) - .5) * 5; g.globalAlpha = ga * Math.min(1, u * 6, (1 - u) * 5);
      const fall = Math.min(1, u / .62), b = u > .62 ? Math.abs(Math.sin((u - .62) / .38 * PI)) * 3 * (1 - (u - .62) / .38) : 0; apple(g, x, y0 + (yg - y0) * fall * fall - b, 1.5, AC.poppy); g.globalAlpha = ga; } }
  });

  // ---- pine ----
  const PINEC = [LF.pine, LF.pine, K.mix(LF.pine, '#2a7d86', .55)];
  function pineFirs(g, v, inf) {
    const p = pt(.5, .5, 0);
    if (v === 1) { const q = pt(.3, .36, 0); fir(g, q.x, q.y, .6, LF.pineDark, 4, inf * .7); fir(g, p.x + 5, p.y + 2, 1, LF.pine, 4, inf); }
    else fir(g, p.x, p.y, v === 2 ? .95 : 1, PINEC[v], 5, inf);          // 55 and 58 px tall: no taller than the eaves of a two-storey house
  }
  def('pine', 3, 1, 1, 72, (g, v) => {
    K.shadowRound(g, .5, .5, .22, 34); if (v === 1) K.shadowRound(g, .3, .36, .14, 18);
    pineFirs(g, v, 0);
    if (v === 0) { const a = pt(.76, .66, 0); pebble(g, a.x, a.y, 1.6, P.wall.stone); pebble(g, a.x - 5, a.y + 2, .8, P.wall.stoneBlue); }
    if (v === 2) for (const [x, y, s] of [[.26, .66, 1], [.36, .74, .7], [.74, .7, .85]]) { const a = pt(x, y, 0); g.fillStyle = '#f4ead6'; g.fillRect(a.x - .8 * s, a.y - 3 * s, 1.6 * s, 3 * s); g.fillStyle = AC.poppy; g.beginPath(); g.ellipse(a.x, a.y - 3 * s, 3 * s, 2.2 * s, 0, PI, 0); g.fill(); g.fillStyle = '#fff'; g.fillRect(a.x - 1.4 * s, a.y - 4.4 * s, .9, .9); g.fillRect(a.x + .7 * s, a.y - 4 * s, .8, .8); }
    K.tuft(g, .3, .6, { col: LF.dark }); K.tuft(g, .66, .56, { col: LF.dark, s: .9 });
  }, (g, e, t, v) => {
    const p = pt(.5, .5, 0), k = lean(g, e, t, .019, p.y, topSprite('pine' + v, 72, q => pineFirs(q, v, 1.5)));
    // a bird that comes to the top now and then
    const cyc = (t * .07 + idPh(e, 1)) % 1; if (cyc > .45) return; const hgt = v === 1 ? 55 : v === 2 ? 56 : 59, top = [(v === 1 ? p.x + 5 : p.x) - k * hgt, p.y - hgt], f = cyc / .45, dir = idPh(e, 2) < .5 ? 1 : -1;
    if (f < .12 || f > .9) { const q = f < .12 ? 1 - f / .12 : (f - .9) / .1; bird(g, top[0] - dir * q * 46, top[1] - q * 26, f < .12 ? dir : -dir, '#c0563a', '#f3d9b0', Math.floor(t * 12) & 1); }
    else bird(g, top[0], top[1] + (Math.sin(t * 9) > .93 ? -1 : 0), Math.sin(t * .9 + e.id) > 0 ? dir : -dir, '#c0563a', '#f3d9b0', false);
  }, null, (g, e, t, v, s, P) => {
    // rendered: the boughs lean about a line near the foot; the bird comes to the tip (points.top, kept inside the picture)
    const ty = Math.max(P.top ? P.top.y : -1e9, 4 - s.ay), tx = P.top ? P.top.x : 0, yc = ty + (16 - ty) * .82, k = leanPic(g, e, t, .019, yc, s);
    const cyc = (t * .07 + idPh(e, 1)) % 1; if (cyc > .45) return; const X = tx + k * (ty - yc), f = cyc / .45, dir = idPh(e, 2) < .5 ? 1 : -1;
    if (f < .12 || f > .9) { const q = f < .12 ? 1 - f / .12 : (f - .9) / .1; bird(g, X - dir * q * 46, ty - q * 26, f < .12 ? dir : -dir, '#c0563a', '#f3d9b0', Math.floor(t * 12) & 1); }
    else bird(g, X, ty + (Math.sin(t * 9) > .93 ? -1 : 0), Math.sin(t * .9 + e.id) > 0 ? dir : -dir, '#c0563a', '#f3d9b0', false);
  });

  // ---- flower bed ----
  const butterfly = (g, x, y, t, col) => { const w = Math.abs(Math.sin(t * 16)) * 2.4 + .5; g.fillStyle = col; g.beginPath(); g.ellipse(x - w * .55, y, w * .6, 1.9, -.3, 0, 7); g.ellipse(x + w * .55, y, w * .6, 1.9, .3, 0, 7); g.fill(); g.fillStyle = '#3b3550'; g.fillRect(x - .3, y - 1.4, .7, 2.8); };
  // what stands in each bed and sways: inf makes the heads a touch larger; from: only the part of each stem above that share of its height
  function bedPlants(g, v, inf, from) {
    const r = K.rng(v * 7 + 31);
    if (v === 0) for (let j = 0; j < 4; j++) for (let i = 0; i < 5; i++) { const x = .2 + i * .15 + (j & 1) * .03, y = .25 + j * .165, p = pt(x, y, 3.4), c = [AC.poppy, AC.sun, AC.pink, AC.white][(j + (i === 2 ? 1 : 0)) % 4], h = 6.5 + r() * 2; g.strokeStyle = LF.dark; g.lineWidth = 1; g.beginPath(); g.moveTo(p.x, p.y - h * from); g.lineTo(p.x, p.y - h); g.stroke(); if (!from) { el(g, p.x - 1.6, p.y - h * .4, 1.8, .8, LF.mid); el(g, p.x + 1.6, p.y - h * .5, 1.8, .8, LF.mid); } g.fillStyle = K.shade(c, -.14); g.beginPath(); g.ellipse(p.x, p.y - h, 2 + inf, 2.5 + inf, 0, 0, 7); g.fill(); g.fillStyle = c; g.beginPath(); g.ellipse(p.x - .4, p.y - h - .3, 1.4 + inf * .7, 2.1 + inf * .7, 0, 0, 7); g.fill(); }
    else if (v === 1) { K.flowers(g, .5, .42, { n: 9, r: .22, cols: FLOWERSETS[4], seed: 4 }); K.bush(g, .5, .5, { r: 6.5 + inf, col: LF.mid, flower: AC.pink, seed: 9 }); K.flowers(g, .52, .62, { n: 9, r: .22, cols: FLOWERSETS[0], seed: 6 }); }
    else if (v === 2) for (let i = 0; i < 5; i++) { const x = .2 + i * .15, y = .3 + (i & 1) * .08, h = 17 + r() * 6, p = pt(x, y, 0); g.strokeStyle = LF.dark; g.lineWidth = 1.4; g.beginPath(); g.moveTo(p.x + .6 * from, p.y - h * from); g.lineTo(p.x + .6, p.y - h); g.stroke(); if (!from) el(g, p.x - 2.4, p.y - h * .45, 2.6, 1.2, LF.mid); el(g, p.x + 2.8, p.y - h * .62, 2.6, 1.2, LF.mid); for (let k = 0; k < 9; k++) el(g, p.x + .6 + Math.cos(k * .7) * 3.2, p.y - h + Math.sin(k * .7) * 3.2, 1.6 + inf, 1.6 + inf, AC.sun); el(g, p.x + .6, p.y - h, 2.4, 2.4, '#7a4a22'); el(g, p.x + .1, p.y - h - .6, 1, 1, '#a3672f'); }
    else { const cs = [AC.poppy, AC.pink, AC.white, '#ff8f5a'];
      [[.3, .34], [.68, .36], [.5, .52], [.3, .7], [.7, .7]].forEach(([x, y], i) => { const p = pt(x, y, 3), c = cs[i % 4], rr = K.rng(i + 3); g.save(); g.translate(0, -3); K.bush(g, x, y, { r: 6 + inf, col: K.shade(LF.dark, .04), seed: i + 20 }); g.restore(); for (let k = 0; k < 5; k++) { const a = rr() * 6.283, q = Math.sqrt(rr()) * 4.6, fx = p.x + Math.cos(a) * q, fy = p.y - 5.5 + Math.sin(a) * q * .7; el(g, fx, fy, 1.9, 1.7, K.shade(c, -.18)); el(g, fx - .3, fy - .3, 1.4, 1.2, c); el(g, fx - .2, fy - .2, .6, .5, K.shade(c, .3)); } }); }
  }
  def('flowers', 4, 1, 1, 30, (g, v) => {
    if (v === 0) K.box(g, { x: .12, y: .16, w: .76, h: .68, up: 3.4, col: P.wall.wood, tex: 'siding', top: G.soilDark, shadow: true });                    // tulips in a timber bed
    else if (v === 1) {             // a round bed ringed with stones
      K.ground(g, q => K.on(q, 'T', .5, .5, 0, s => { s.fillStyle = G.soilDark; s.beginPath(); s.arc(0, 0, 13, 0, 7); s.fill(); s.fillStyle = G.soil; s.beginPath(); s.arc(-.6, -.6, 11.4, 0, 7); s.fill(); }));
      for (let k = 0; k < 6; k++) { const a = k * 1.047 + 3.6, p = pt(.5 + Math.cos(a) * .41, .5 + Math.sin(a) * .41, 0); if (Math.cos(a) + Math.sin(a) < .2) pebble(g, p.x, p.y, 1.25, k & 1 ? P.wall.stone : P.wall.stoneWarm); }
    } else if (v === 2) {           // sunflowers behind, lavender in front, a low picket edge
      K.ground(g, q => K.face(q, [[.1, .14, 0], [.9, .14, 0], [.9, .86, 0], [.1, .86, 0]], G.soil));
      K.fence(g, .1, .12, .9, .12, { up: 5 }); K.fence(g, .1, .12, .1, .88, { up: 5 });
    } else K.box(g, { x: .1, y: .14, w: .8, h: .72, up: 3, col: P.wall.brick, tex: 'brick', top: G.soilDark, shadow: true });                               // roses in a brick-edged bed
    bedPlants(g, v, 0, 0);
    if (v === 1) for (let k = 0; k < 7; k++) { const a = k * 1.047 + .35, p = pt(.5 + Math.cos(a) * .41, .5 + Math.sin(a) * .41, 0); if (Math.cos(a) + Math.sin(a) >= .2) pebble(g, p.x, p.y, 1.25, k & 1 ? P.wall.stone : P.wall.stoneWarm); }
    if (v === 2) { const r = K.rng(61); for (let j = 0; j < 2; j++) for (let i = 0; i < 6; i++) { const p = pt(.18 + i * .125 + j * .04, .58 + j * .16, 0); el(g, p.x, p.y - 2, 3, 2.2, K.shade(LF.hedge, .1)); g.strokeStyle = AC.violet; g.lineWidth = 1.5; g.lineCap = 'round'; g.beginPath(); for (const dx of [-2, 0, 2]) { g.moveTo(p.x + dx * .6, p.y - 3); g.lineTo(p.x + dx, p.y - 8 - r() * 2); } g.stroke(); }
      K.fence(g, .9, .12, .9, .88, { up: 5 }); K.fence(g, .1, .88, .9, .88, { up: 5 }); }
  }, (g, e, t, v) => {
    const b = pt(.5, .5, 0), p = pt(.5, .5, 12);
    lean(g, e, t, [.09, .05, .05, .045][v], b.y - (v === 0 ? 3.4 : 0), topSprite('bed' + v, 30, q => bedPlants(q, v, v === 1 || v === 3 ? .5 : .7, v === 2 ? .5 : v === 0 ? .25 : 0)));
    for (let i = 0; i < 2; i++) { const ph = idPh(e, i) * 6.283, tt = t * (.5 + i * .17) + ph, x = p.x + Math.sin(tt) * 13 + Math.sin(tt * 2.3) * 4, y = p.y + Math.cos(tt * 1.3) * 5 - (v === 2 ? 8 : 0) + Math.sin(tt * 3.1) * 2; butterfly(g, x, y, t + ph, [AC.sky, AC.white, AC.orange, AC.violet][(e.id + i) & 3]); }
  }, null, (g, e, t, v, s, P) => {
    // rendered: the bed and its flowers are the picture; only the butterflies, over the flower heads (the taller the picture, the higher)
    const cy = 16 - (s.ay + 16) * .6;
    for (let i = 0; i < 2; i++) { const ph = idPh(e, i) * 6.283, tt = t * (.5 + i * .17) + ph, x = Math.sin(tt) * 13 + Math.sin(tt * 2.3) * 4, y = cy + Math.cos(tt * 1.3) * 5 + Math.sin(tt * 3.1) * 2; butterfly(g, x, y, t + ph, [AC.sky, AC.white, AC.orange, AC.violet][(e.id + i) & 3]); }
  });

  // ---- bench ----
  const BENCHRUN = [1, -1], NOSEAT = { x: 0, y: 10 };
  def('bench', 3, 1, 1, 30, (g, v) => {
    // (the paving under a bench is part of the ground, drawn by LAND: see decorGround)
    if (v === 0) { K.bench(g, .5, .42, { dir: 'L', col: P.wall.wood, len: .6 }); K.pot(g, .2, .74, { flower: AC.pink }); K.pot(g, .82, .74, { plant: 'bush', s: .9 }); }
    else if (v === 1) { K.bush(g, .22, .26, { r: 6.5, flower: AC.white }); K.bench(g, .42, .52, { dir: 'R', col: P.wall.boardTeal, len: .6 }); K.pot(g, .76, .28, { plant: 'topiary', col: P.wall.stoneBlue }); const p = pt(.44, .44, 8); g.fillStyle = AC.poppy; g.fillRect(p.x - 2.6, p.y - 1.4, 4.4, 2.2); g.fillStyle = '#fff'; g.fillRect(p.x - 2.2, p.y - 1, 3.6, .6); }
    else { const c = P.wall.stone; K.shadow(g, { x: .2, y: .34, w: .6, h: .2, up: 7 }); K.box(g, { x: .24, y: .36, w: .08, h: .16, up: 5, col: K.shade(c, -.1) }); K.box(g, { x: .68, y: .36, w: .08, h: .16, up: 5, col: K.shade(c, -.1) }); K.box(g, { x: .2, y: .34, w: .6, h: .2, z: 5, up: 2.4, col: c, tex: 'stone', ao: false }); K.pot(g, .2, .72, { plant: 'topiary' }); K.pot(g, .8, .72, { plant: 'topiary' }); K.flowers(g, .5, .76, { n: 4, r: .12, seed: 2 }); }
  }, (g, e, t, v) => {
    const cyc = (t * .06 + idPh(e, 1)) % 1; if (cyc > .5) return; const f = cyc / .5, a = pt(.3, .8, 0), b = pt(.72, .66, 0), hop = Math.abs(Math.sin(t * 7)) * (Math.sin(t * 1.3 + e.id) > 0 ? 2 : 0), k = .5 + .5 * Math.sin(f * 9);
    if (f < .1 || f > .9) { const q = f < .1 ? 1 - f / .1 : (f - .9) / .1; bird(g, a.x - q * 40, a.y - q * 34, f < .1 ? 1 : -1, '#6b5a4a', '#e9967a', Math.floor(t * 12) & 1); }
    else bird(g, a.x + (b.x - a.x) * k, a.y + (b.y - a.y) * k - hop, Math.cos(f * 9) > 0 ? 1 : -1, '#6b5a4a', '#e9967a', false);
  }, null, (g, e, t, v, s, P) => {
    // rendered: the bird comes down on the seat (points.seat) and hops along it. BENCHRUN: which way each picture's seat runs on the screen.
    const cyc = (t * .06 + idPh(e, 1)) % 1; if (cyc > .5) return; const c = P.seat || NOSEAT, d = BENCHRUN[v] || 1, f = cyc / .5, ax = c.x - d * 5, ay = c.y - 2.5, bx = c.x + d * 5, by = c.y + 2.5, hop = Math.abs(Math.sin(t * 7)) * (Math.sin(t * 1.3 + e.id) > 0 ? 2 : 0), k = .5 + .5 * Math.sin(f * 9);
    if (f < .1 || f > .9) { const q = f < .1 ? 1 - f / .1 : (f - .9) / .1; bird(g, ax - q * 40, ay - q * 34, f < .1 ? 1 : -1, '#6b5a4a', '#e9967a', Math.floor(t * 12) & 1); }
    else bird(g, ax + (bx - ax) * k, ay + (by - ay) * k - hop, Math.cos(f * 9) * d > 0 ? 1 : -1, '#6b5a4a', '#e9967a', false);
  });

  // ---- street lamp ----
  const P_LIGHT = P.light;
  // The banner of lamp 2: a swallow-tailed pennant hung by two rings from the bracket's arm, lying in the plane of the
  // arm. A wave runs down it as on K.flag, growing towards the free tails. Dark edge all round, a pale band and a disc.
  const BANNERC = [AC.poppy, P.roof.teal, AC.violet];
  function banner(g, t, col, ph) {
    const A = pt(.58, .5, 29), B = pt(.9, .5, 29), N = 6, H = 17, L = [], R = [], dk = K.shade(col, -.42);
    for (let i = 0; i <= N; i++) { const k = i / N, d = Math.sin(t * 3.8 - i * .95 + ph) * 1.9 * k * k + Math.sin(t * 1.3 + ph) * .9 * k; L.push([A.x + d, A.y + H * k]); R.push([B.x + d * 1.12, B.y + H * k]); }
    const tail = [(L[N][0] + R[N][0]) / 2, (L[N][1] + R[N][1]) / 2 - 5], out = () => { g.beginPath(); g.moveTo(L[0][0], L[0][1]); for (let i = 1; i <= N; i++) g.lineTo(L[i][0], L[i][1]); g.lineTo(tail[0], tail[1]); for (let i = N; i >= 0; i--) g.lineTo(R[i][0], R[i][1]); g.closePath(); };
    g.strokeStyle = P.trim.iron; g.lineWidth = .9; g.beginPath(); for (const q of [A, B]) { g.moveTo(q.x + .8, q.y - 1.6); g.lineTo(q.x + .8, q.y + .4); } g.stroke();
    g.lineJoin = 'round'; out(); g.strokeStyle = dk; g.lineWidth = 1.7; g.stroke(); g.fillStyle = col; g.fill();
    g.save(); out(); g.clip();
    const band = (k0, k1, c) => { const q = k => { const i = Math.min(N - 1, Math.floor(k * N)), u = k * N - i; return [L[i][0] + (L[i + 1][0] - L[i][0]) * u, L[i][1] + (L[i + 1][1] - L[i][1]) * u, R[i][0] + (R[i + 1][0] - R[i][0]) * u, R[i][1] + (R[i + 1][1] - R[i][1]) * u]; }, a = q(k0), b = q(k1); g.fillStyle = c; g.beginPath(); g.moveTo(a[0] - 1, a[1]); g.lineTo(a[2] + 1, a[3]); g.lineTo(b[2] + 1, b[3]); g.lineTo(b[0] - 1, b[1]); g.fill(); };
    for (let i = 0; i < N; i++) band(i / N, (i + 1) / N + .01, K.shade(col, Math.sin(t * 3.8 - i * .95 + ph) * .13 - (i > N - 3 ? .05 : 0)));
    band(0, .1, dk); band(.16, .27, K.alpha(AC.white, .92)); band(.8, .86, K.alpha(AC.white, .8));
    g.restore();
    const m = [(L[3][0] + R[3][0]) / 2, (L[3][1] + R[3][1]) / 2 + .6]; el(g, m[0] + .3, m[1] + .4, 2.9, 2.9, dk); el(g, m[0], m[1], 2.6, 2.6, AC.white); el(g, m[0], m[1] + .2, 1.3, 1.25, col);
  }
  def('lamp', 3, 1, 1, 52, (g, v) => {
    // the lamp's pool of light on the ground, in two flat tones (the light itself is in dyn, at the lantern only; the
    // setts under the lamp are part of the ground, drawn by LAND: see decorGround)
    K.ground(g, q => { K.on(q, 'T', .5, .5, 0, s => { s.fillStyle = K.alpha(AC.glow, .15); s.beginPath(); s.arc(0, 0, 15, 0, 7); s.fill(); s.fillStyle = K.alpha(AC.glow, .22); s.beginPath(); s.arc(-.5, -.5, 9.6, 0, 7); s.fill(); }); });
    const c = v === 1 ? '#2f5d50' : P.trim.iron, fx = g.fx; g.fx = noFx; K.lampPost(g, .5, .5, { up: 38, col: c }); g.fx = fx;
    if (v === 1) { K.line(g, [[.3, .5, 27], [.7, .5, 27]], c, 1.4); for (const x of [.3, .7]) { K.line(g, [[x, .5, 27], [x, .5, 23]], c, .7); const p = pt(x, .5, 20.5); g.fillStyle = P.wall.woodDark; g.beginPath(); g.ellipse(p.x, p.y + 1.2, 3.2, 2.4, 0, 0, PI); g.fill(); el(g, p.x, p.y, 3.8, 2.6, LF.mid); el(g, p.x - 1, p.y - .8, 2.2, 1.5, LF.light); for (const [dx, dy, cc] of [[-2, -.6, AC.pink], [1.6, -1.2, AC.white], [.2, .8, AC.poppy], [2.6, .6, AC.pink]]) el(g, p.x + dx, p.y + dy, 1, 1, cc); } }
    if (v === 0) { K.flowers(g, .3, .66, { n: 3, r: .08, seed: 4 }); K.tuft(g, .72, .6); }
    if (v === 2) {               // a wrought bracket for the banner (which is drawn in dyn): an arm, a scroll under it, a gilt ball at its end
      const a = pt(.5, .5, 22.5), b = pt(.74, .5, 30.2); g.lineCap = 'round'; g.strokeStyle = K.shade(c, -.1); g.lineWidth = 1.2; g.beginPath(); g.moveTo(a.x + 1, a.y); g.quadraticCurveTo(b.x + 1, a.y - .5, b.x, b.y + .6); g.stroke(); g.beginPath(); g.arc(a.x + 3.4, a.y - 2.6, 1.7, .6, 5.4); g.stroke();
      K.line(g, [[.5, .5, 30.4], [.93, .5, 30.4]], K.shade(c, -.3), 2.8); K.line(g, [[.5, .5, 30.9], [.93, .5, 30.9]], K.shade(c, .12), 1.3); K.ball(g, .95, .5, 30.6, 1.9, P.trim.gold);
      K.pot(g, .26, .66, { s: .8, flower: AC.sun }); }
  }, (g, e, t, v) => {
    // the lantern's panes are at 38 to 44 px up the post. Its light stays round the lantern: nothing is drawn over the post.
    const p = pt(.5, .5, 38), k = .82 + .12 * Math.sin(t * 2.1 + idPh(e, 1) * 6) + .06 * Math.sin(t * 7.3 + e.id), cy = p.y - 3.6;
    g.save(); g.beginPath(); g.rect(p.x - 11, cy - 9, 22, 9 + 4.6); g.clip();
    const q = g.createRadialGradient(p.x, cy, 1.5, p.x, cy, 9.5); q.addColorStop(0, K.alpha(AC.glow, .55 * k)); q.addColorStop(.5, K.alpha(AC.glow, .2 * k)); q.addColorStop(1, K.alpha(AC.glow, 0)); g.fillStyle = q; g.fillRect(p.x - 11, cy - 10, 22, 20); g.restore();
    g.fillStyle = K.alpha('#fff', .45 + .45 * k); g.fillRect(p.x - 1.1, p.y - 5.2, 1.6, 3.8);
    for (let i = 0; i < 2; i++) { const a = t * (2.3 + i) + i * 3 + e.id; g.fillStyle = K.alpha(P.light, .8); g.fillRect(p.x + Math.cos(a) * (7 + i * 3), cy + Math.sin(a * 1.3) * 4 - 2, 1, 1); }
    if (v === 2) banner(g, t, BANNERC[((e.id | 0) % 3 + 3) % 3], idPh(e, 4) * 6);
  }, null, (g, e, t, v, s, P) => {
    // rendered: the light is at points.light. A soft glow round the lantern (only its upper part, so that nothing is drawn
    // over the post), a bright core that flickers, and two specks circling. The post, the basket and the plinth are the picture.
    const x = P.light ? P.light.x : 0, y = P.light ? P.light.y : 8 - s.ay, k = .82 + .12 * Math.sin(t * 2.1 + idPh(e, 1) * 6) + .06 * Math.sin(t * 7.3 + e.id), ga = g.globalAlpha, d = softDot(AC.glow, .3), R = 11;
    g.globalAlpha = ga * .62 * k; g.drawImage(d, 0, 0, 96, 66, x - R, y - R, R * 2, R * 2 * 66 / 96);
    g.globalAlpha = ga * (.35 + .4 * k); el(g, x, y, 1.5, 2.1, '#fff');
    g.globalAlpha = ga * .8; g.fillStyle = P_LIGHT; for (let i = 0; i < 2; i++) { const a = t * (2.3 + i) + i * 3 + e.id; g.fillRect(x + Math.cos(a) * (7 + i * 3), y + Math.sin(a * 1.3) * 4 - 2, 1, 1); }
    g.globalAlpha = ga;
  });

  // ---- fountain ----
  // The streams of the rendered fountain, measured on the picture, as ellipses round points.basin (map pixels):
  // [how many, angle of the first, height of the rim they leave, its radii x and y, height of the water they land in,
  //  its radii x and y, how far round the back a landing can still be seen]. Those that fall behind the bowls are left out.
  const FSTREAMS = [[8, .07, -18.5, 15, 7.1, .3, 21.5, 9.7, -.85], [6, .07, -29, 8.7, 4, -20, 12.8, 6, -.95]], FDASH = [2.2, 3.6], NODASH = [];
  const FN = [{ st: P.wall.stoneWarm, fin: AC.poppy, pad: G.cobble }, { st: P.wall.stoneBlue, fin: P.trim.gold, pad: G.pavement }, { st: P.wall.white, fin: P.roof.verdigris, pad: K.shade(P.wall.brickTan, .2) }];
  def('fountain', 3, 2, 2, 58, (g, v) => {
    const o = FN[v], st = o.st, wtr = G.water2;
    K.ground(g, q => cobblePad(q, 1, 1, .97, o.pad));
    K.cyl(g, { x: 1, y: 1, r: .74, up: 8.5, col: st, tex: 'stone', top: K.shade(st, .14), shadow: true });
    const c = pt(1, 1, 8.5), rx = .61 * K.RX; g.save(); g.beginPath(); g.ellipse(c.x, c.y, rx, rx / 2, 0, 0, 7); g.clip(); g.fillStyle = K.shade(st, -.34); g.fillRect(c.x - rx, c.y - rx, rx * 2, rx * 2); el(g, c.x, c.y + 2.6, rx, rx / 2, G.water3); el(g, c.x, c.y + 2.6, rx * .86, rx * .43, wtr); el(g, c.x - 2, c.y + 1.8, rx * .5, rx * .22, K.mix(wtr, G.water1, .6)); g.restore();
    g.strokeStyle = K.alpha(P.light, .5); g.lineWidth = .8; g.beginPath(); g.ellipse(c.x, c.y, rx, rx / 2, 0, 0, PI); g.stroke();
    K.cyl(g, { x: 1, y: 1, r: .15, r2: .1, z: 6, up: 14, col: st, top: false, ao: false, hoops: [.2, .85], hoopCol: K.shade(st, -.2), hoopW: 1 });
    K.cyl(g, { x: 1, y: 1, r: .14, r2: .38, z: 20, up: 5.5, col: st, top: G.water1, ao: false }); { const p = pt(1, 1, 25.5); g.strokeStyle = K.shade(st, .2); g.lineWidth = 1.6; g.beginPath(); g.ellipse(p.x, p.y, .38 * K.RX, .19 * K.RX, 0, 0, 7); g.stroke(); }
    K.cyl(g, { x: 1, y: 1, r: .07, r2: .055, z: 25, up: 10, col: st, top: false, ao: false });
    K.cyl(g, { x: 1, y: 1, r: .06, r2: .2, z: 35, up: 3.6, col: st, top: G.water1, ao: false }); { const p = pt(1, 1, 38.6); g.strokeStyle = K.shade(st, .2); g.lineWidth = 1.3; g.beginPath(); g.ellipse(p.x, p.y, .2 * K.RX, .1 * K.RX, 0, 0, 7); g.stroke(); }
    K.cyl(g, { x: 1, y: 1, r: .035, z: 38, up: 4, col: st, top: false, ao: false });
    if (v === 0) { K.ball(g, 1, 1, 46, 4.4, o.fin); const p = pt(1, 1, 50); g.strokeStyle = LF.trunkDark; g.lineWidth = 1; g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(p.x + .8, p.y - 2.4); g.stroke(); el(g, p.x + 2.6, p.y - 2.4, 2.2, 1.1, LF.mid); }
    else if (v === 1) { K.ball(g, 1, 1, 45.4, 3.6, o.fin); K.cone(g, { x: 1, y: 1, r: .03, z: 48, up: 5, col: o.fin }); }
    else { const p = pt(1, 1, 42); g.fillStyle = o.fin; g.beginPath(); g.moveTo(p.x - 4.6, p.y - 3); g.quadraticCurveTo(p.x, p.y - 9.5, p.x + 4.4, p.y - 3.6); g.lineTo(p.x + 7.4, p.y - 6.6); g.lineTo(p.x + 7, p.y - .6); g.lineTo(p.x + 4.4, p.y - 2.4); g.quadraticCurveTo(p.x, p.y + 1.6, p.x - 4.6, p.y - 3); g.fill(); g.fillStyle = K.shade(o.fin, .3); g.beginPath(); g.ellipse(p.x - 1, p.y - 5, 2.6, 1.2, -.2, 0, 7); g.fill(); g.fillStyle = '#2a1a4a'; g.fillRect(p.x - 3, p.y - 4.4, .9, .9); }
    // pots at the four corners
    for (const [x, y, k] of [[.17, .17, 0], [1.83, .17, 1], [.17, 1.83, 2], [1.83, 1.83, 3]]) v === 1 ? K.pot(g, x, y, { plant: 'topiary', col: P.wall.stoneBlue }) : K.pot(g, x, y, { flower: [AC.pink, AC.sun, AC.poppy, AC.violet][(k + v) % 4], s: 1.1, col: v === 2 ? P.wall.stone : P.roof.terracotta, seed: k });
  }, (g, e, t, v) => {
    const jet = (r0, z0, r1, z1, a, w, al) => { const A0 = pt(1 + Math.cos(a) * r0, 1 + Math.sin(a) * r0, z0), B0 = pt(1 + Math.cos(a) * r1, 1 + Math.sin(a) * r1, z1); g.moveTo(A0.x, A0.y); g.quadraticCurveTo(A0.x + (B0.x - A0.x) * .85, A0.y - 3, B0.x, B0.y); };
    g.lineCap = 'round';
    for (const [r0, z0, r1, z1, n, w] of [[.2, 38.6, .27, 25.5, 6, 1.1], [.38, 25.5, .52, 6.5, 9, 1.4]]) {
      g.beginPath(); for (let k = 0; k < n; k++) { const a = k / n * 6.283 + .4; if (Math.cos(a) + Math.sin(a) < -.5) continue; jet(r0, z0, r1, z1, a); }
      g.strokeStyle = K.alpha(G.water1, .55); g.lineWidth = w + 1; g.stroke(); g.setLineDash([3, 2.4]); g.lineDashOffset = -t * 22; g.strokeStyle = K.alpha('#fff', .85); g.lineWidth = w; g.stroke(); g.setLineDash([]);
      for (let k = 0; k < n; k++) { const a = k / n * 6.283 + .4; if (Math.cos(a) + Math.sin(a) < -.5) continue; const B0 = pt(1 + Math.cos(a) * r1, 1 + Math.sin(a) * r1, z1), s = .6 + .4 * Math.sin(t * 9 + k * 2); g.fillStyle = K.alpha('#fff', .75); g.beginPath(); g.ellipse(B0.x, B0.y, 2 * s + .6, s + .3, 0, 0, 7); g.fill(); }
    }
    const c = pt(1, 1, 6); g.lineWidth = .9;
    for (let k = 0; k < 3; k++) { const f = (t * .35 + k / 3) % 1, r = (.3 + f * .28) * K.RX; g.strokeStyle = K.alpha(G.foam, .55 * (1 - f)); g.beginPath(); g.ellipse(c.x, c.y, r, r / 2, 0, .1, PI - .1); g.stroke(); }
    for (let k = 0; k < 4; k++) { const f = (t * .6 + k * .37 + idPh(e, k)) % 1, p = pt(1 + Math.cos(k * 2.1 + 1) * .2, 1 + Math.sin(k * 2.1 + 1) * .2, 40 + k * 2); if (f < .3) { g.fillStyle = K.alpha('#fff', (.3 - f) * 3); g.fillRect(p.x - .6, p.y - 2 + f * 8, 1.2, 1.2); } }
  }, null, (g, e, t, v, s, P) => {
    // rendered: the bowls and the falling water are in the picture. Here only what moves: light sliding down each stream
    // that can be seen, the splash where it lands, rings spreading over the basin, and drops off the top.
    const bx = P.basin ? P.basin.x : 0, by = P.basin ? P.basin.y : 26, jx = P.jet ? P.jet.x : bx, jy = P.jet ? P.jet.y : by - 37, ga = g.globalAlpha;
    g.lineCap = 'round'; g.beginPath();
    for (const F of FSTREAMS) for (let k = 0; k < F[0]; k++) { const a = F[1] + k * 6.283 / F[0], ca = Math.cos(a), sa = Math.sin(a); if (sa < -.5) continue; const ex = bx + ca * F[6], ey = by + F[5] + sa * F[7]; g.moveTo(bx + ca * F[3], by + F[2] + sa * F[4]); g.quadraticCurveTo(ex, by + F[2] + sa * F[4] - 3.5, ex, ey); }
    g.setLineDash(FDASH); g.lineDashOffset = -t * 21; g.strokeStyle = '#fff'; g.globalAlpha = ga * .8; g.lineWidth = 1; g.stroke(); g.setLineDash(NODASH); g.lineDashOffset = 0;
    g.fillStyle = '#fff'; g.globalAlpha = ga * .7; g.beginPath();
    for (const F of FSTREAMS) for (let k = 0; k < F[0]; k++) { const a = F[1] + k * 6.283 / F[0], sa = Math.sin(a); if (sa < F[8]) continue; const q = .55 + .45 * Math.sin(t * 9 + k * 2 + F[0]), ex = bx + Math.cos(a) * F[6], ey = by + F[5] + sa * F[7]; g.moveTo(ex + 1.5 * q + .5, ey); g.ellipse(ex, ey, 1.5 * q + .5, .75 * q + .25, 0, 0, 6.283); }
    g.fill();
    g.lineWidth = .9; g.strokeStyle = G.foam;
    for (let k = 0; k < 3; k++) { const f = (t * .35 + k / 3) % 1, r = 9 + f * 15; g.globalAlpha = ga * .5 * (1 - f); g.beginPath(); g.ellipse(bx, by + .3, r, r * .45, 0, .25, PI - .25); g.stroke(); }
    g.fillStyle = '#fff';
    for (let k = 0; k < 4; k++) { const f = (t * .6 + k * .37 + idPh(e, k)) % 1; if (f < .3) { g.globalAlpha = ga * (.3 - f) * 3; g.fillRect(jx + Math.cos(k * 2.1 + 1) * 5 - .6, jy + 4 + k + f * 9, 1.2, 1.2); } }
    g.globalAlpha = ga;
  });

  // ---- duck pond ----
  const DUCKS = [[.36, .12, 0, 1, '#f6f1e2', '#2f8a57'], [.27, -.1, 2.4, .96, '#a8794d', '#8a5d38'], [.2, .16, 4.4, .62, AC.sun, AC.sun]], DUCKL = [[0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0]], PONDW = ['water0', 'water1', 'water2', 'water3'];
  const pondR = (v, a) => .84 + .06 * Math.sin(2 * a + v * 1.7) + .04 * Math.sin(3 * a + v * 2.9 + 1);
  const pondPath = (s, v, k) => { s.beginPath(); for (let i = 0; i <= 48; i++) { const a = i / 48 * 6.283, r = pondR(v, a) * k * 32; i ? s.lineTo(Math.cos(a) * r, Math.sin(a) * r) : s.moveTo(Math.cos(a) * r, Math.sin(a) * r); } s.closePath(); };
  def('pond', 3, 2, 2, 34, (g, v) => {
    K.ground(g, q => K.on(q, 'T', 1, 1, 0, s => {
      pondPath(s, v, 1.1); s.fillStyle = K.mix(G.grassDark, LF.dark, .4); s.fill(); pondPath(s, v, 1.04); s.fillStyle = v === 1 ? G.sand : K.shade(G.bank, -.06); s.fill();
      s.save(); pondPath(s, v, .97); s.clip(); s.fillStyle = K.shade(G.bank, -.3); s.fillRect(-40, -40, 80, 80); s.translate(2.6, 2.6); pondPath(s, v, .97); s.fillStyle = K.mix(G.water1, G.sand, .4); s.fill(); pondPath(s, v, .9); s.fillStyle = G.water1; s.fill(); pondPath(s, v, .8); s.fillStyle = K.mix(G.water1, G.water2, .6); s.fill(); pondPath(s, v, .64); s.fillStyle = G.water2; s.fill(); pondPath(s, v, .4); s.fillStyle = K.mix(G.water2, G.water3, .5); s.fill();
      s.strokeStyle = K.alpha(G.foam, .8); s.lineWidth = 1.2; s.setLineDash([9, 5, 4, 6]); pondPath(s, v, .94); s.stroke(); s.setLineDash([]); s.restore(); }));
    const r = K.rng(v * 31 + 4), at = (a, k, z) => pt(1 + Math.cos(a) * pondR(v, a) * k, 1 + Math.sin(a) * pondR(v, a) * k, z || 0);
    K.ground(g, q => { for (let i = 0; i < 6; i++) { const a = r() * 6.283, p = at(a, .3 + r() * .5); if (Math.cos(a) + Math.sin(a) < 1.1) lily(q, p.x + 1.6, p.y + 2.6, .9 + r() * .5, r() * 6, r() < .4 ? (r() < .5 ? AC.pink : AC.white) : null); } });
    const rocks = []; for (let i = 0; i < 9; i++) rocks.push(i / 9 * 6.283 + r() * .5); rocks.sort((a, b) => Math.cos(a) + Math.sin(a) - Math.cos(b) - Math.sin(b));
    const back = rocks.filter(a => Math.cos(a) + Math.sin(a) < 0), front = rocks.filter(a => Math.cos(a) + Math.sin(a) >= 0);
    for (const a of back) { const p = at(a, 1.04); pebble(g, p.x, p.y, 1.5 + r() * 1.3, r() < .5 ? P.wall.stone : P.wall.stoneWarm); }
    { const k = .72; for (const [a, rv] of [[3.9, 1], [5.3, 0]]) { const p = at(a, .93), s = ITEMS.reed(rv); g.drawImage(s.c, p.x - s.ax * k, p.y - (s.ay + 16) * k, s.w * k, s.h * k); } }
    if (v === 1) { K.box(g, { x: .2, y: .9, w: .6, h: .22, z: 0, up: 3, col: P.wall.wood, tex: 'siding', topTex: 'siding', ao: false }); for (const [x, y] of [[.78, .92], [.78, 1.1]]) K.line(g, [[x, y, -3], [x, y, 5]], P.wall.woodDark, 2); }
    if (v === 2) { K.shadowRound(g, .42, .42, .14, 14); K.line(g, [[.42, .42, 0], [.42, .42, 8]], P.wall.woodDark, 2.4); K.box(g, { x: .28, y: .28, w: .28, h: .28, z: 8, up: 7, col: P.wall.boardWhite, tex: 'plank', top: false, ao: false }); K.on(g, 'L', .42, .56, 8, q => { q.fillStyle = '#3b3550'; q.beginPath(); q.arc(0, -3, 2.2, 0, 7); q.fill(); }); K.roofGable(g, { x: .24, y: .24, w: .36, h: .36, z: 15, rise: 6, axis: 'y', col: P.roof.poppy, tex: 'plank', wall: P.wall.boardWhite }); }
    for (const a of front) { const p = at(a, 1.05); pebble(g, p.x, p.y, 1.5 + r() * 1.3, r() < .5 ? P.wall.stone : P.wall.stoneBlue); }
    K.flowers(g, 1.72, 1.62, { n: 4, r: .12, seed: v + 2 }); K.tuft(g, .32, 1.6); K.tuft(g, 1.62, .34, { s: 1.2 }); K.bush(g, 1.78, .5, { r: 6, flower: AC.white, seed: v });
  }, (g, e, t, v) => {
    const c = pt(1 + 2.6 / 32, 1 + 2.6 / 32, 0);
    // ripples
    g.lineWidth = .9; for (let k = 0; k < 2; k++) { const ph = t * .3 + k * .5 + idPh(e, k), f = ph % 1, n = Math.floor(ph), a = hash(n, k, e.id | 0) * 6.283, q = hash(n, k + 5, e.id | 0) * .36, x = c.x + Math.cos(a) * q * 45, y = c.y + Math.sin(a) * q * 22, r = 2 + f * 9; g.strokeStyle = K.alpha(G.foam, .6 * (1 - f)); g.beginPath(); g.ellipse(x, y, r, r / 2, 0, 0, 7); g.stroke(); }
    pondDucks(g, e, t, v === 0 ? 3 : 2 + (e.id & 1), c.x, c.y, .9);
  }, null, (g, e, t, v, s, P) => {
    // rendered: the ducks keep to the open water round points.centre, inside the lily pads; a ring spreads now and then
    // from one of the open places points.water0..3
    const cx = P.centre ? P.centre.x : 0, cy = P.centre ? P.centre.y : 31, ga = g.globalAlpha;
    g.lineWidth = .9; g.strokeStyle = G.foam;
    for (let k = 0; k < 2; k++) { const ph = t * .3 + k * .5 + idPh(e, k), f = ph % 1, n = Math.floor(ph), w = P[PONDW[(hash(n, k, e.id | 0) * 4) & 3]], x = w ? w.x : cx, y = w ? w.y : cy, r = 1.5 + f * 7; g.globalAlpha = ga * .6 * (1 - f); g.beginPath(); g.ellipse(x, y, r, r / 2, 0, 0, 7); g.stroke(); }
    g.globalAlpha = ga;
    pondDucks(g, e, t, 2 + (e.id & 1), cx, cy, .68);
  });
  // ducks paddling round (cx, cy), each with its own pace; now and then one dabbles. k: the size of their rounds.
  function pondDucks(g, e, t, n, cx, cy, k) {
    for (let i = 0; i < n; i++) { const d = DUCKS[i], a = t * d[1] + d[2] + idPh(e, i + 7) * 6, rr = d[0] * (1 + .18 * Math.sin(a * 2.3 + i)), x = Math.cos(a) * rr, y = Math.sin(a) * rr * .9, vx = (-Math.sin(a) - Math.cos(a)) * Math.sign(d[1]), L = DUCKL[i]; L[0] = cx + (x - y) * 32 * k; L[1] = cy + (x + y) * 16 * k; L[2] = vx < 0 ? -1 : 1; L[3] = i; }
    for (let i = 1; i < n; i++) for (let j = i; j > 0 && DUCKL[j][1] < DUCKL[j - 1][1]; j--) { const q = DUCKL[j]; DUCKL[j] = DUCKL[j - 1]; DUCKL[j - 1] = q; }          // back to front
    for (let m = 0; m < n; m++) {
      const L = DUCKL[m], x = L[0], y0 = L[1], dir = L[2], i = L[3], d = DUCKS[i], s = d[3], y = y0 + Math.sin(t * 3 + i * 2) * .5, dab = i < 2 && ((t * .11 + i * .37 + idPh(e, i)) % 1) < .12;
      g.strokeStyle = K.alpha(G.foam, .6); g.lineWidth = .9; g.beginPath(); g.moveTo(x - dir * 4 * s, y + .6); g.lineTo(x - dir * 10 * s, y - 1.4 * s); g.moveTo(x - dir * 4 * s, y + 1.2); g.lineTo(x - dir * 10 * s, y + 3 * s); g.stroke();
      g.save(); g.translate(x, y); g.scale(dir * s, s);
      el(g, 0, .6, 5.2, 1.7, K.alpha(G.water3, .4));
      if (dab) { g.fillStyle = d[4]; g.beginPath(); g.moveTo(-3, 0); g.quadraticCurveTo(-1, -7.5, 1.4, -6.4); g.quadraticCurveTo(3.4, -3, 3, 0); g.fill(); el(g, 0, 0, 3.4, 1.3, K.alpha(G.foam, .8)); }
      else { g.fillStyle = K.shade(d[4], -.16); g.beginPath(); g.ellipse(0, -1.6, 4.8, 2.9, 0, 0, 7); g.fill(); g.fillStyle = d[4]; g.beginPath(); g.ellipse(-.3, -2.1, 4.3, 2.4, 0, 0, 7); g.fill(); g.beginPath(); g.moveTo(-3.6, -3.4); g.lineTo(-6.4, -5.2); g.lineTo(-4.4, -1.6); g.fill();
        g.fillStyle = K.shade(d[4], -.22); g.beginPath(); g.ellipse(-.8, -2, 2.6, 1.4, -.2, 0, 7); g.fill();
        el(g, 3.6, -5.4, 2.1, 2, d[5]); if (i === 0) { g.fillStyle = '#fff'; g.fillRect(2.2, -3.9, 2.6, .8); } g.fillStyle = AC.orange; g.beginPath(); g.moveTo(5.2, -5.6); g.lineTo(7.6, -4.9); g.lineTo(5.2, -4.2); g.fill(); g.fillStyle = '#2a1a4a'; g.fillRect(3.9, -6.1, .8, .8); }
      g.restore();
    }
  }

  // ==== MORE ====

})();
