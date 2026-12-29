'use strict';
/* =====================================================================================================================
   isokit.js: K, the shared isometric drawing toolkit of Appletown.            (look and palette: dev/STYLE.md)
   Plain canvas 2D, no dependencies. Live demonstration of every helper: dev/kit.html.

   THE THREE RULES OF UNITS
     1. Positions on the ground are in TILES (tx, ty), measured from the art origin, which is the screen position of
        the footprint's north corner (0,0,0). +tx runs down-right, +ty runs down-left.
     2. Heights (z, up, rise) are in PIXELS, upwards. One wall storey is K.STOREY = 26 px.
     3. Sizes of things fixed onto a wall (window w/h, door w/h, sign w/h) are in WALL PIXELS: 32 px = one tile along
        the wall, 26 px = one storey up it.
   A w x h building shows its LEFT wall 'L' (the plane ty = y+h, lit, faces down-left), its RIGHT wall 'R' (the plane
   tx = x+w, in shade, faces down-right) and its top. Anything put on a wall is given as (side, tx, ty, z): a point
   that lies ON that wall plane (its bottom centre) and the side it faces.

   PAINT BACK TO FRONT: ground shadow, things behind (small tx+ty), walls, wall details, roof, chimney, props in front.

   WORKED EXAMPLE: a complete small house on a 2 x 2 footprint.

     const house = K.sprite(2, 2, 70, g => {
       const P = K.PAL;
       K.shadow(g, {x:.15, y:.15, w:1.7, h:1.7, up:40, peak:20});                        // soft ground shadow first
       K.box(g, {x:.15, y:.15, w:1.7, h:1.7, up:28, col:P.wall.cream, tex:'plaster',     // two lit walls (no top:
                 top:false, base:{up:4, col:P.wall.stone}, eave:5});                     // the roof covers it)
       K.door(g, 'L', .65, 1.85, {col:P.door.red, steps:2, arch:true});                  // on the left wall (ty = 1.85)
       K.window(g, 'L', 1.35, 1.85, 9, {shutters:P.door.teal, box:true});                // sill 9 px above the ground
       K.window(g, 'R', 1.85, 1.0, 9, {w:12, shutters:P.door.teal});                     // on the right wall (tx = 1.85)
       const roof = K.roofGable(g, {x:.15, y:.15, w:1.7, h:1.7, z:28, rise:24, axis:'x', // ridge runs along +x, so the
                 col:P.roof.terracotta, tex:'tile', wall:P.wall.cream, wallTex:'plaster'});  // gable end is over 'R'
       K.window(g, 'R', 1.85, 1.0, 31, {w:6, h:6, shape:'round'});                       // attic porthole in the gable
       K.chimney(g, {x:.6, y:.55, roof, up:10, col:P.wall.brick});                       // sits on the roof surface
       K.barrel(g, 1.75, 2.0); K.pot(g, .3, 1.98, {flower:P.accent.pink}); K.bush(g, .05, 1.2, {r:6});
     });
     // each frame:  K.draw(g, house, X, Y)   with X, Y the screen position of the building's north corner.
     // moving parts (in ART[type].dyn):  K.smoke(g, .6, .55, 66, t)
   ===================================================================================================================== */
var K = (() => {
  const K = {}, HW = 32, HH = 16, SS = 2, ZT = 39.2, RX = 45.2548, PI = Math.PI;
  K.TW = 64; K.TH = 32; K.STOREY = 26;
  K.SS = SS;          // sprites are rendered at this scale
  K.ZT = ZT;          // pixels of height that equal one tile of length (for true proportions: a cube is 1 tile x 39 px)
  K.RX = RX;          // screen half-width in px of a circle of radius one tile lying on the ground (its half-height is RX/2)

  // ---------------------------------------------------------------------------------------------------------------
  // PALETTE (the same values as dev/STYLE.md). Use these names instead of inventing new colours.
  // ---------------------------------------------------------------------------------------------------------------
  const INK = '#4a2b22', LIGHT = '#fffbe6', DARK = '#2a1a4a', SHADOW = '#1d2340';
  const PAL = K.PAL = {
    ink: INK, light: LIGHT, dark: DARK, shadow: SHADOW,
    roof: { terracotta:'#e2603a', poppy:'#d8433c', honey:'#eba53a', straw:'#e3ba55', teal:'#2fa69a', sky:'#5b86cf', plum:'#8d5cab',
            moss:'#6ea843', rose:'#e7799b', cocoa:'#8c5a3d', slate:'#636a82', verdigris:'#5bbba2' },
    wall: { cream:'#fff0cc', white:'#fbf6ea', butter:'#ffdf8a', peach:'#ffc79f', pink:'#ffb2b9', mint:'#bde8c5', sky:'#bbe0f5', lilac:'#d8c5f2',
            brick:'#cf6a4b', brickTan:'#dba36c', brickRose:'#e08a7a', stone:'#cbc3b4', stoneWarm:'#dccaa6', stoneBlue:'#aab6c8',
            wood:'#c98a52', woodDark:'#8b5a34', woodPale:'#e3b57c', barnRed:'#c9432f', boardWhite:'#f7f2e4', boardBlue:'#6eaadb',
            boardGreen:'#78b95a', boardYellow:'#f6cf4f', boardTeal:'#4fb8ad' },
    trim: { cream:'#fff8e6', white:'#ffffff', wood:'#6b4630', woodLight:'#a8743f', iron:'#3d4a5c', gold:'#f6c453', stone:'#e2dccd' },
    door: { red:'#e4572e', blue:'#2e86c9', green:'#3ba55d', yellow:'#f2b632', purple:'#7c50a6', teal:'#17a2a2', wood:'#9a6236', pink:'#ef6f9a' },
    ground: { grassLight:'#9dd858', grass:'#7dc845', grassDark:'#5fae38', soil:'#a8703f', soilDark:'#8a5630', soilLight:'#c48f58',
              sand:'#f1dc9c', dirt:'#dbb47c', road:'#858a9c', roadDark:'#6f7488', roadLine:'#f6efd6', pavement:'#e6dac4', pavementEdge:'#c9baa1',
              cobble:'#b9b2a6', water1:'#84e0f0', water2:'#45bfe6', water3:'#2b93d3', foam:'#ecfdff', bank:'#d8ba7d' },
    leaf: { light:'#a9df57', mid:'#6fbf3d', dark:'#3f9338', deep:'#2c7436', pine:'#2f8a57', pineDark:'#1f6b4a', autumn:'#f09a36',
            blossom:'#ff9fc0', hedge:'#4f9f3c', trunk:'#8b5a34', trunkDark:'#6b4226' },
    accent: { sun:'#ffd23f', poppy:'#ff5a4d', sky:'#4db8ff', pink:'#ff7fb0', violet:'#9b6bdf', white:'#fffdf5', gold:'#f6c453',
              glow:'#ffe9a6', orange:'#ff9a3c', lime:'#b6e34a' },
    glass: ['#c8efff', '#62aee0'], glassLit: ['#fff3b0', '#ffc64a']
  };
  const FONT = K.FONT = '"Baloo 2","Fredoka","Nunito","Trebuchet MS","Avenir Next","Segoe UI",system-ui,sans-serif';

  // ---------------------------------------------------------------------------------------------------------------
  // COLOUR HELPERS. All take and return '#rrggbb' (so they chain), except K.alpha which returns 'rgba(...)'.
  // ---------------------------------------------------------------------------------------------------------------
  const _rgb = {};
  function rgb(c) {
    let v = _rgb[c]; if (v) return v; let s = String(c);
    if (s[0] === '#') { if (s.length < 6) s = '#' + s[1] + s[1] + s[2] + s[2] + s[3] + s[3]; const n = parseInt(s.slice(1, 7), 16); v = [n >> 16, n >> 8 & 255, n & 255]; }
    else { const m = s.match(/[\d.]+/g); v = m ? [+m[0], +m[1], +m[2]] : [0, 0, 0]; }
    return _rgb[c] = v;
  }
  const cl = v => v < 0 ? 0 : v > 255 ? 255 : Math.round(v);
  const hex = (r, g, b) => '#' + ((1 << 24) | (cl(r) << 16) | (cl(g) << 8) | cl(b)).toString(16).slice(1);
  // K.mix(a, b, t): colour a moved a fraction t (0..1) towards colour b.
  K.mix = (a, b, t) => { const A = rgb(a), B = rgb(b); return hex(A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t, A[2] + (B[2] - A[2]) * t); };
  // K.shade(col, amt): amt > 0 lightens towards warm sunlight (#fffbe6); amt < 0 darkens towards cool violet shadow
  // (#2a1a4a). Never darken with black or lighten with pure white: this is what keeps the town sunny.
  K.shade = (c, a) => a >= 0 ? K.mix(c, LIGHT, a) : K.mix(c, DARK, -a);
  // K.alpha(col, a): the colour as 'rgba(r,g,b,a)'.
  K.alpha = (c, a) => { const v = rgb(c); return 'rgba(' + v[0] + ',' + v[1] + ',' + v[2] + ',' + a + ')'; };
  // K.tone(col, face): the three-face recipe. face 'T' top = +0.10, 'L' left wall = the base colour, 'R' right wall = -0.22.
  K.tone = (c, f) => f === 'T' ? K.shade(c, .10) : f === 'R' ? K.shade(c, -.22) : c;
  // K.tones(col) -> {top, left, right}: all three at once.
  K.tones = c => ({ top: K.tone(c, 'T'), left: c, right: K.tone(c, 'R') });
  // K.light(nx, ny, nz): shade amount for a surface whose unit normal is (nx, ny, nz) in (tx, ty, up). Agrees with
  // K.tone on the three main faces and gives every roof pitch a consistent tone. Use as K.shade(col, K.light(...)).
  K.light = (nx, ny, nz) => .10 * nz - .08 * Math.hypot(nx, ny) + .08 * ny - .14 * nx;
  // K.rng(seed) -> function returning the next number in [0,1). Same seed, same sequence: textures never flicker.
  K.rng = seed => { let a = (seed * 2654435761 >>> 0) || 1; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };
  const seedOf = (o, a, b, c) => (o && o.seed != null) ? o.seed : (Math.round((a || 0) * 53 + (b || 0) * 97 + (c || 0) * 13) + 7);

  // ---------------------------------------------------------------------------------------------------------------
  // PROJECTION AND PLANES
  // ---------------------------------------------------------------------------------------------------------------
  // K.pt(tx, ty, z) -> {x, y}: screen position, relative to the art origin, of a point at tile (tx, ty), z px up.
  const P = K.pt = (tx, ty, z) => ({ x: (tx - ty) * HW, y: (tx + ty) * HH - (z || 0) });
  const P3 = p => P(p[0], p[1], p[2]);
  function path3(g, pts) { g.beginPath(); for (let i = 0; i < pts.length; i++) { const p = P3(pts[i]); i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y); } g.closePath(); }
  // K.face(g, pts, fill, stroke, lineWidth): fill (and optionally stroke) a polygon given as 3D points [[tx,ty,z],...].
  K.face = (g, pts, fill, stroke, lw) => { path3(g, pts); if (fill) { g.fillStyle = fill; g.fill(); } if (stroke) { g.strokeStyle = stroke; g.lineWidth = lw || 1; g.stroke(); } };
  // K.line(g, pts, stroke, lineWidth): an open line through 3D points [[tx,ty,z],...].
  K.line = (g, pts, stroke, lw) => { g.beginPath(); pts.forEach((q, i) => { const p = P3(q); i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y); }); g.strokeStyle = stroke; g.lineWidth = lw || 1; g.stroke(); };
  // K.on(g, side, tx, ty, z, fn): run fn(g) in the flat 2D space of a plane, with the origin at the given point.
  //   side 'L' (left-wall plane, ty constant): +x runs along +tx (to the right on screen), y is down, so UP IS NEGATIVE y.
  //   side 'R' (right-wall plane, tx constant): +x runs along -ty (to the right on screen), up is negative y.
  //   side 'T' (ground or any flat top): +x runs along +tx and +y along +ty.
  //   In all three, 32 units = one tile. Draw rectangles, text and circles normally; they come out correctly skewed.
  K.on = (g, side, tx, ty, z, fn) => {
    const p = P(tx, ty, z); g.save();
    if (side === 'T') g.transform(1, .5, -1, .5, p.x, p.y); else g.transform(1, side === 'R' ? -.5 : .5, 0, 1, p.x, p.y);
    fn(g); g.restore();
  };
  const len3 = (a, b) => Math.hypot(Math.hypot(a[0] - b[0], a[1] - b[1]) * 32, (a[2] - b[2]) * .82);
  // K.onPlane(g, p0, p1, p2, fn): run fn(g, U, V) in the 2D space of ANY slanted plane (a roof slope, an awning):
  // p0 is the origin, p1 the end of the x axis, p2 the end of the y axis (3D points); U and V are their lengths in px.
  K.onPlane = (g, p0, p1, p2, fn) => {
    const a = P3(p0), b = P3(p1), c = P3(p2), U = len3(p0, p1) || 1, V = len3(p0, p2) || 1;
    g.save(); g.transform((b.x - a.x) / U, (b.y - a.y) / U, (c.x - a.x) / V, (c.y - a.y) / V, a.x, a.y); fn(g, U, V); g.restore();
  };
  function rr(g, x, y, w, h, r) { r = Math.max(0, Math.min(r, w / 2, h / 2)); g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
  K.rr = rr;          // K.rr(g, x, y, w, h, r): rounded-rectangle path (then g.fill()); works in every browser.
  function shp(g, kind, x, y, w, h) {
    g.beginPath();
    if (kind === 'round') g.ellipse(x + w / 2, y + h / 2, w / 2, h / 2, 0, 0, 7);
    else if (kind === 'arch') { const r = w / 2; g.moveTo(x, y + h); g.lineTo(x, y + r); g.arc(x + r, y + r, r, PI, 0); g.lineTo(x + w, y + h); g.closePath(); }
    else g.rect(x, y, w, h);
  }

  // ---------------------------------------------------------------------------------------------------------------
  // SPRITES
  // ---------------------------------------------------------------------------------------------------------------
  // K.sprite(w, h, up, fn, opts) -> {c, ax, ay, w, h}
  //   Makes a cached picture for a w x h tile footprint whose art rises at most `up` px. fn(g) draws with the origin
  //   at the footprint's north corner (0,0,0). The canvas is rendered at 2x; draw it with K.draw, or
  //   g.drawImage(s.c, X - s.ax, Y - s.ay, s.w, s.h) where X, Y is the screen position of the north corner.
  //   Two things happen automatically, so that every sprite in the town matches:
  //     - ground shadows drawn with K.shadow / K.shadowRound / K.shadowPoly go to a separate layer underneath,
  //       composited once at a fixed opacity with a feathered edge (overlapping shadows never double up);
  //     - the silhouette gets a thin outline in a darkened version of its own colours (no lines inside the shape).
  //     - K.ground(g, fn) draws flat things (paving, soil, mats) on a layer UNDER the shadow, with no outline, and
  //       K.over(g, fn) draws glows and other see-through things on a layer on top, with no outline.
  //   Padding leaves room for the shadow (down-right) and for props that poke a little outside the footprint.
  //   opts: {pad: 18, outline: true, left, right, down: extra px of room on a side}
  //   Sharper pictures for close views. A sprite keeps its recipe. When the engine says (K.frame) that the screen shows
  //   more than about 2.3 canvas pixels per map pixel, K.sharpen re-makes the sprites that are being drawn at 3x or 4x,
  //   a few per frame, and `s.c` then gives the sharper canvas; until it is ready, and whenever the view is far again,
  //   `s.c` is the 2x picture. So always draw with an explicit size (K.draw, or drawImage(s.c, x, y, s.w, s.h)), and do
  //   not keep `s.c` in a variable between frames. On a re-make fn gets g.re = true: it must draw the same picture and
  //   leave alone any notes it wrote the first time.
  let FR = 1, TIER = SS, hiPx = 0; const REG = [], HIMAX = 22e6;
  function raster(W, H, L, T, fn, o, S, re) {
    const mk = raw => { const c = document.createElement('canvas'); c.width = Math.ceil(W * S); c.height = Math.ceil(H * S); const g = c.getContext('2d'); if (!raw) g.setTransform(S, 0, 0, S, L * S, T * S); g.lineJoin = g.lineCap = 'round'; return g; };
    const ga = mk(), gs = mk(), gg = mk(), gf = mk(); ga.sh = gs; ga.gr = gg; ga.fx = gf; if (re) ga.re = gs.re = gg.re = gf.re = true; fn(ga);
    const go = mk(true), d = 1.5 * S;
    go.drawImage(gg.canvas, 0, 0);
    go.globalAlpha = .05; for (const [dx, dy] of [[d, 0], [-d, 0], [0, d], [0, -d]]) go.drawImage(gs.canvas, dx, dy);
    go.globalAlpha = .13; go.drawImage(gs.canvas, 0, 0);
    if (o.outline !== false) {
      const gt = mk(true); gt.drawImage(ga.canvas, 0, 0); gt.globalCompositeOperation = 'source-atop'; gt.fillStyle = 'rgba(58,26,36,.66)'; gt.fillRect(0, 0, W * S, H * S);
      const e = .7 * S, f = e * .7; go.globalAlpha = 1;
      for (const [dx, dy] of [[e, 0], [-e, 0], [0, e], [0, -e], [f, f], [-f, f], [f, -f], [-f, -f]]) go.drawImage(gt.canvas, dx, dy);
      gt.canvas.width = 0;
    }
    go.globalAlpha = 1; go.drawImage(ga.canvas, 0, 0); go.drawImage(gf.canvas, 0, 0);
    ga.canvas.width = gs.canvas.width = gg.canvas.width = gf.canvas.width = 0;
    return go.canvas;
  }
  class Sprite {
    constructor(c, L, T, W, H, fn, o) { this.c2 = c; this.hi = null; this.hs = 0; this.u = 0; this.ax = L; this.ay = T; this.w = W; this.h = H; this.fn = fn; this.o = o; }
    get c() { this.u = FR; return this.hi && TIER > SS ? this.hi : this.c2; }
  }
  K.sprite = (w, h, up, fn, o) => {
    o = o || {}; const pad = o.pad == null ? 18 : o.pad, sl = Math.min(up, 140) * .62;
    const L = Math.ceil(h * HW + pad + (o.left || 0)), R = Math.ceil(w * HW + pad + sl + (o.right || 0)), T = Math.ceil(up + pad), Bm = Math.ceil((w + h) * HH + pad + sl * .5 + (o.down || 0));
    const W = L + R, H = T + Bm, s = new Sprite(raster(W, H, L, T, fn, o, SS, false), L, T, W, H, fn, o); REG.push(s); return s;
  };
  // K.frame(scale): the engine calls this once at the start of every frame with the canvas pixels per map pixel
  //   (zoom x device pixel ratio). It picks the sharpness wanted: 2 (the pictures as first made), 3 or 4.
  K.frame = scale => { FR++; TIER = scale > 3.4 ? 4 : scale > 2.3 ? 3 : SS; return TIER; };
  // K.sharpen(ms): re-make, for at most about `ms` milliseconds (always at least one), sprites that were drawn in this
  //   frame and are not yet as sharp as wanted, largest first. Sharp pictures that have not been drawn for longest are
  //   dropped when together they pass a fixed amount of memory. Returns how many are still waiting.
  K.sharpen = ms => {
    if (TIER <= SS) return 0; const t0 = performance.now(), todo = [];
    for (const s of REG) if (s.u === FR && s.hs < TIER && !s.bad) todo.push(s);
    if (!todo.length) return 0; todo.sort((a, b) => b.w * b.h - a.w * a.h); let left = todo.length;
    for (const s of todo) {
      const px = Math.ceil(s.w * TIER) * Math.ceil(s.h * TIER), old = s.hi ? s.hi.width * s.hi.height : 0;
      if (hiPx + px - old > HIMAX) { const idle = REG.filter(q => q.hi && q.u < FR - 1).sort((a, b) => a.u - b.u); for (const q of idle) { if (hiPx + px - old <= HIMAX * .8) break; hiPx -= q.hi.width * q.hi.height; q.hi.width = q.hi.height = 0; q.hi = null; q.hs = 0; } }
      if (hiPx + px - old > HIMAX) break;                                    // everything sharp is on screen: the rest stay as they are
      let c = null; try { c = raster(s.w, s.h, s.ax, s.ay, s.fn, s.o, TIER, true); } catch (e) { s.bad = 1; }
      if (c) { if (s.hi) { s.hi.width = s.hi.height = 0; } hiPx += px - old; s.hi = c; s.hs = TIER; }
      left--; if (performance.now() - t0 >= ms) break;
    }
    return left;
  };
  K.sharpStats = () => ({ tier: TIER, sprites: REG.length, sharp: REG.filter(s => s.hi).length, mpx: +(hiPx / 1e6).toFixed(1) });
  // K.ground(g, fn): run fn(q) on the sprite's ground layer: flat things lying on the ground (a paved apron, a garden
  //   path, a soil bed, a doormat). They get no outline and the building's shadow falls over them. Outside a sprite, q = g.
  K.ground = (g, fn) => fn(g.gr || g);
  // K.over(g, fn): run fn(q) on the sprite's top layer: glows, light beams, glints. No outline. Outside a sprite, q = g.
  K.over = (g, fn) => fn(g.fx || g);
  // K.draw(g, sprite, X, Y): draw a K.sprite with its north-corner anchor at screen (X, Y).
  K.draw = (g, s, X, Y) => g.drawImage(s.c, X - s.ax, Y - s.ay, s.w, s.h);

  // ---------------------------------------------------------------------------------------------------------------
  // GROUND SHADOWS. Light comes from the upper left, so shadows fall along +tx (down-right on screen).
  // Inside K.sprite they go to the shadow layer; outside (in dyn, or straight onto the map) they are drawn directly.
  // ---------------------------------------------------------------------------------------------------------------
  const shG = g => g.sh || g, shC = g => g.sh ? SHADOW : K.alpha(SHADOW, .2);
  const shLen = up => Math.max(.06, Math.min(1, up * .32 / 26));
  // K.shadow(g, {x, y, w, h, up, peak, len}): shadow of a box footprint `up` px high (a third of a tile of shadow per storey, at most one tile).
  //   peak: extra height of a gable whose ridge runs along +tx, giving the shadow a pointed end. len: override, in tiles.
  K.shadow = (g, o) => {
    const x = o.x || 0, y = o.y || 0, w = o.w == null ? 1 : o.w, h = o.h == null ? 1 : o.h, L = o.len == null ? shLen(o.up || 26) : o.len, s = shG(g), e = .05;
    const pts = [[x, y - e * .3, 0], [x + w + L, y - e * .3, 0]];
    if (o.peak) pts.push([x + w + L + shLen(o.peak) * .8, y + h / 2, 0]);
    pts.push([x + w + L, y + h + e, 0], [x - e, y + h + e, 0], [x - e, y, 0]);
    path3(s, pts); s.fillStyle = shC(g); s.fill();
  };
  // K.shadowRound(g, tx, ty, r, up): shadow of something round (tree, barrel, post) of radius r tiles and height up px.
  K.shadowRound = (g, tx, ty, r, up) => {
    const s = shG(g), L = shLen(up == null ? 10 : up) * 32, R = r * 32;
    K.on(s, 'T', tx, ty, 0, q => { q.beginPath(); q.arc(0, 0, R, PI / 2, PI * 1.5); q.lineTo(L, -R * .8); q.arc(L, 0, R * .8, -PI / 2, PI / 2); q.closePath(); q.fillStyle = shC(g); q.fill(); });
  };
  // K.shadowPoly(g, [[tx,ty],...]): a shadow of any shape lying on the ground.
  K.shadowPoly = (g, pts) => { const s = shG(g); path3(s, pts.map(p => [p[0], p[1], 0])); s.fillStyle = shC(g); s.fill(); };

  // ---------------------------------------------------------------------------------------------------------------
  // WALL TEXTURES. Drawn in wall space over the rectangle x 0..W, y -H..0 (already clipped by the caller).
  // c is the face colour after toning. Kinds: 'plaster', 'brick', 'plank' (vertical boards), 'siding' (horizontal
  // boards), 'stone', 'timber' (plaster with a dark frame), 'log', 'crate', 'none'.
  // ---------------------------------------------------------------------------------------------------------------
  function wallTex(g, kind, W, H, c, rnd, o) {
    o = o || {}; const dk = K.shade(c, -.3), lt = K.shade(c, .3);
    if (kind === 'plaster' || kind === 'timber') {
      for (let i = 0, n = W * H / 34; i < n; i++) { g.fillStyle = rnd() < .55 ? K.alpha(dk, .07 + rnd() * .06) : K.alpha(lt, .16 + rnd() * .1); g.fillRect(rnd() * W, -rnd() * H, 1 + rnd() * 2.6, .7 + rnd() * .7); }
      for (let i = 0, n = 1 + W * H / 900; i < n; i++) { g.fillStyle = K.alpha(rnd() < .5 ? dk : lt, .05); g.beginPath(); g.ellipse(rnd() * W, -rnd() * H, 4 + rnd() * 7, 2 + rnd() * 4, 0, 0, 7); g.fill(); }
      if (o.patch && W > 30) {                                // a patch of bare brick showing through, for age and charm
        const bx = 3 + rnd() * (W - 16), by = -3 - rnd() * (H * .5), bc = o.patchCol || K.mix(c, '#c9654a', .55);
        for (let r = 0; r < 2; r++) for (let k = 0; k < 2 + (r ^ 1); k++) { g.fillStyle = K.shade(bc, (rnd() - .5) * .14); g.fillRect(bx + k * 5 + r * 2.5, by - r * 3, 4.2, 2.3); }
      }
      if (kind === 'timber') {
        const bm = o.beam || (o.side === 'R' ? K.shade(PAL.trim.wood, -.18) : PAL.trim.wood), t = 2.6; g.fillStyle = bm;
        g.fillRect(0, -H, W, t); g.fillRect(0, -t, W, t); g.fillRect(0, -H, t, H); g.fillRect(W - t, -H, t, H);
        const nb = Math.max(1, Math.round(H / 26)), np = Math.max(1, Math.round(W / 22)), pw = W / np, ph = H / nb;
        for (let k = 1; k < nb; k++) g.fillRect(0, -k * ph - t / 2, W, t);
        for (let k = 1; k < np; k++) g.fillRect(k * pw - t / 2, -H, t, H);
        g.strokeStyle = bm; g.lineWidth = t * .85; g.lineCap = 'butt';
        for (let k = 0; k < np; k++) if (k === 0 || k === np - 1) for (let b = 0; b < nb; b++) { const x0 = k * pw, y0 = -b * ph; g.beginPath(); if (k === 0) { g.moveTo(x0 + t, y0 - ph * .55); g.lineTo(x0 + pw * .6, y0 - t); } else { g.moveTo(x0 + pw - t, y0 - ph * .55); g.lineTo(x0 + pw * .4, y0 - t); } g.stroke(); }
        g.fillStyle = K.alpha(lt, .25); g.fillRect(0, -H, W, .7);
      }
    } else if (kind === 'brick') {
      const bh = 3.6, bw = 8.4; g.fillStyle = K.shade(c, .26); g.fillRect(0, -H, W, H);
      for (let k = 0, y = -bh; y > -H - bh; y -= bh, k++) for (let x = -(k % 2) * bw / 2; x < W; x += bw) { g.fillStyle = K.shade(c, (rnd() - .55) * .2); g.fillRect(x + .35, y + .35, bw - .7, bh - .7); }
    } else if (kind === 'plank') {
      const bw = o.board || 5.4;
      for (let x = 0; x < W; x += bw) { g.fillStyle = K.shade(c, (rnd() - .5) * .12); g.fillRect(x, -H, bw, H); g.fillStyle = K.alpha(dk, .38); g.fillRect(x, -H, .7, H); g.fillStyle = K.alpha(lt, .22); g.fillRect(x + .7, -H, .6, H);
        if (rnd() < .3) { g.fillStyle = K.alpha(dk, .28); g.beginPath(); g.ellipse(x + bw / 2, -rnd() * H, .9, 1.5, 0, 0, 7); g.fill(); }
        g.fillStyle = K.alpha(dk, .4); g.fillRect(x + bw / 2 - .3, -2.6, .7, .7); g.fillRect(x + bw / 2 - .3, -H + 2, .7, .7); }
    } else if (kind === 'siding') {
      const bh = o.board || 4.4;
      for (let y = 0; y > -H; y -= bh) { g.fillStyle = K.shade(c, (rnd() - .5) * .07); g.fillRect(0, y - bh, W, bh); g.fillStyle = K.alpha(dk, .3); g.fillRect(0, y - .8, W, .8); g.fillStyle = K.alpha(lt, .3); g.fillRect(0, y - bh, W, .6);
        for (let k = 0; k < W / 30; k++) { g.fillStyle = K.alpha(dk, .22); g.fillRect(rnd() * W, y - bh, .6, bh); } }
    } else if (kind === 'stone') {
      g.fillStyle = K.shade(c, -.26); g.fillRect(0, -H, W, H);
      for (let y = 0; y > -H;) { const bh = 5 + rnd() * 2.5; for (let x = -rnd() * 5; x < W;) { const bw = 6 + rnd() * 8; g.fillStyle = K.shade(c, (rnd() - .5) * .24); rr(g, x + .4, y - bh + .4, bw - .8, bh - .8, 1.4); g.fill(); g.fillStyle = K.alpha(lt, .28); g.fillRect(x + 1.2, y - bh + .8, bw - 3, .6); x += bw; } y -= bh; }
    } else if (kind === 'log') {
      const bh = 5.2; for (let y = 0; y > -H; y -= bh) { const q = g.createLinearGradient(0, y - bh, 0, y); q.addColorStop(0, K.shade(c, .2)); q.addColorStop(.45, c); q.addColorStop(1, K.shade(c, -.32)); g.fillStyle = q; g.fillRect(0, y - bh, W, bh);
        for (let k = 0; k < W / 14; k++) { g.fillStyle = K.alpha(dk, .2); g.fillRect(rnd() * W, y - bh + 1 + rnd() * 2.5, 3 + rnd() * 6, .6); } }
    } else if (kind === 'crate') {
      const t = Math.max(1.4, Math.min(W, H) * .16); g.fillStyle = K.alpha(dk, .3); for (let x = t; x < W - t; x += 3) g.fillRect(x, -H, .6, H);
      g.strokeStyle = K.shade(c, .16); g.lineWidth = t; g.lineCap = 'butt'; g.beginPath(); g.moveTo(t, -t); g.lineTo(W - t, -H + t); g.stroke();
      g.fillStyle = K.shade(c, .14); g.fillRect(0, -H, W, t); g.fillRect(0, -t, W, t); g.fillRect(0, -H, t, H); g.fillRect(W - t, -H, t, H);
      g.fillStyle = K.alpha(dk, .3); g.fillRect(t, -H + t, W - 2 * t, .6); g.fillRect(t, -H + t, .6, H - 2 * t);
    }
  }
  // K.wallTex(g, kind, W, H, col, seed, opts): paint a wall texture yourself inside K.on(...): covers x 0..W, y -H..0.
  K.wallTex = (g, kind, W, H, c, seed, o) => wallTex(g, kind, W, H, c, K.rng(seed || 1), o);

  // ---------------------------------------------------------------------------------------------------------------
  // WALLS, TOPS AND BOXES
  // ---------------------------------------------------------------------------------------------------------------
  // K.wall(g, side, {x, y, w, z, up, col, tex, seed, ao, eave, base, raw})
  //   One upright wall, w tiles long, from height z to z+up.
  //   side 'L': on the plane ty = y, running from (x, y) to (x+w, y).
  //   side 'R': on the plane tx = x, running from (x, y) to (x, y+w).
  //   col: BASE colour (toned for the side automatically; raw:true uses col as given). tex: a wall texture kind.
  //   ao: darkening where the wall meets the ground (default on when z = 0). eave: px of shadow under the roof (default 0).
  //   base: {up, col, tex} or a number: a plinth strip along the bottom. patch:true shows a patch of bare brick through
  //   plaster; beam: timber colour; board: board width.
  K.wall = (g, side, o) => {
    const x = o.x || 0, y = o.y || 0, w = o.w == null ? 1 : o.w, z = o.z || 0, up = o.up == null ? 26 : o.up, c = o.raw ? o.col : K.tone(o.col, side);
    const a = side === 'R' ? [x, y + w, z] : [x, y, z], b = side === 'R' ? [x, y, z] : [x + w, y, z];
    const poly = [a, b, [b[0], b[1], z + up], [a[0], a[1], z + up]];
    K.face(g, poly, c);
    g.save(); path3(g, poly); g.clip();
    K.on(g, side, a[0], a[1], z, q => {
      const W = w * 32, H = up;
      if (o.tex && o.tex !== 'none') wallTex(q, o.tex, W, H, c, K.rng(seedOf(o, x, y, z) + (side === 'R' ? 101 : 0)), { beam: o.beam, patch: o.patch, patchCol: o.patchCol, board: o.board, side });
      let gr = q.createLinearGradient(0, -H, 0, 0); gr.addColorStop(0, K.alpha(LIGHT, .1)); gr.addColorStop(.5, K.alpha(LIGHT, 0)); q.fillStyle = gr; q.fillRect(0, -H, W, H);
      const bs = o.base ? (typeof o.base === 'number' ? { up: o.base } : o.base) : null;
      if (bs) { const bh = bs.up || 4, bc = K.tone(bs.col || PAL.wall.stone, side); q.fillStyle = bc; q.fillRect(0, -bh, W, bh); q.save(); q.beginPath(); q.rect(0, -bh, W, bh); q.clip(); wallTex(q, bs.tex || 'stone', W, bh, bc, K.rng(seedOf(o, x, y, 5)), {}); q.restore(); q.fillStyle = K.alpha(LIGHT, .35); q.fillRect(0, -bh, W, .7); }
      if (o.eave) { gr = q.createLinearGradient(0, -H, 0, -H + o.eave); gr.addColorStop(0, K.alpha(DARK, .3)); gr.addColorStop(1, K.alpha(DARK, 0)); q.fillStyle = gr; q.fillRect(0, -H, W, o.eave); }
      if (o.ao == null ? z === 0 : o.ao) { gr = q.createLinearGradient(0, -7, 0, 0); gr.addColorStop(0, K.alpha(DARK, 0)); gr.addColorStop(1, K.alpha(DARK, .26)); q.fillStyle = gr; q.fillRect(0, -7, W, 7); }
    });
    g.restore();
  };
  // K.top(g, {x, y, w, h, z, col, tex, raw, rim}): a flat horizontal rectangle at height z (the top of a box, a deck,
  //   a slab of paving). Toned as a top face (+0.10) unless raw. rim:false leaves out the highlight on its front edges.
  K.top = (g, o) => {
    const x = o.x || 0, y = o.y || 0, w = o.w == null ? 1 : o.w, h = o.h == null ? 1 : o.h, z = o.z || 0, c = o.raw ? o.col : K.tone(o.col, 'T');
    const poly = [[x, y, z], [x + w, y, z], [x + w, y + h, z], [x, y + h, z]]; K.face(g, poly, c);
    if (o.tex && o.tex !== 'none') { g.save(); path3(g, poly); g.clip(); K.on(g, 'T', x, y + h, z, q => wallTex(q, o.tex, w * 32, h * 32, c, K.rng(seedOf(o, x, y, z) + 31), { board: o.board })); g.restore(); }
    if (o.rim !== false) { K.line(g, [[x, y + h, z], [x + w, y + h, z]], K.alpha(LIGHT, .55), .9); K.line(g, [[x + w, y + h, z], [x + w, y, z]], K.alpha(LIGHT, .3), .9); }
  };
  // K.box(g, {x, y, w, h, z, up, col, tex, top, colL, colR, texL, texR, topTex, base, eave, ao, seed, shadow})
  //   A lit box standing anywhere on the footprint: left wall, right wall and top, shaded by the three-face recipe.
  //   x, y: its north corner in tiles; w, h: its size in tiles; z: height of its underside; up: its height in px.
  //   top: a colour for the top face, or false to leave it open (when a roof goes on). shadow:true also casts a ground
  //   shadow. Everything K.wall accepts (tex, base, eave, ao, beam...) is passed on to both walls.
  K.box = (g, o) => {
    const x = o.x || 0, y = o.y || 0, w = o.w == null ? 1 : o.w, h = o.h == null ? 1 : o.h, z = o.z || 0, up = o.up == null ? 26 : o.up;
    if (o.shadow) K.shadow(g, { x, y, w, h, up: z + up });
    if (up > 0) {
      K.wall(g, 'L', Object.assign({}, o, { x, y: y + h, w, z, up, col: o.colL || o.col, tex: o.texL == null ? o.tex : o.texL }));
      K.wall(g, 'R', Object.assign({}, o, { x: x + w, y, w: h, z, up, col: o.colR || o.col, tex: o.texR == null ? o.tex : o.texR }));
      K.line(g, [[x + w, y + h, z + .5], [x + w, y + h, z + up]], K.alpha(LIGHT, .4), .8);
    }
    if (o.top !== false) K.top(g, { x, y, w, h, z: z + up, col: o.top || o.col, tex: o.topTex, seed: o.seed });
  };
  // K.tile(g, tx, ty, col, w, h): fill a flat ground diamond (w x h tiles, default one tile) in exactly this colour.
  K.tile = (g, tx, ty, col, w, h) => K.face(g, [[tx, ty, 0], [tx + (w || 1), ty, 0], [tx + (w || 1), ty + (h || 1), 0], [tx, ty + (h || 1), 0]], col);
  // K.grid(g, w, h, opts): a checked grass tile grid for test pages (the land artist draws the real ground).
  K.grid = (g, w, h, o) => {
    o = o || {}; const a = o.a || PAL.ground.grass, b = o.b || K.mix(PAL.ground.grass, PAL.ground.grassLight, .45), x0 = o.x || 0, y0 = o.y || 0;
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) K.tile(g, x0 + i, y0 + j, (i + j) & 1 ? a : b);
    if (o.lines !== false) for (let i = 0; i <= Math.max(w, h); i++) { if (i <= w) K.line(g, [[x0 + i, y0, 0], [x0 + i, y0 + h, 0]], 'rgba(40,90,20,.18)', .6); if (i <= h) K.line(g, [[x0, y0 + i, 0], [x0 + w, y0 + i, 0]], 'rgba(40,90,20,.18)', .6); }
  };

  // ---------------------------------------------------------------------------------------------------------------
  // ROOF TEXTURES. Drawn in the roof plane: x 0..U along the eave, y 0..V from the eave up to the ridge.
  // Kinds: 'shingle' (staggered flat courses), 'tile' (rounded clay pantiles), 'slate' (fine, varied), 'thatch',
  // 'metal' (standing seams), 'plank', 'none'.
  // ---------------------------------------------------------------------------------------------------------------
  function roofTex(g, kind, U, V, c, rnd) {
    const dk = K.shade(c, -.34), lt = K.shade(c, .3);
    if (kind === 'shingle' || kind === 'slate') {
      const rh = kind === 'slate' ? 3.8 : 5, sw = kind === 'slate' ? 4.6 : 6.2, vr = kind === 'slate' ? .26 : .16;
      for (let k = 0, y = 0; y < V; y += rh, k++) { const off = (k % 2) * sw / 2 + rnd() * .8;
        for (let x = -off; x < U; x += sw) { const t = rnd(); if (t < .5) { g.fillStyle = t < .25 ? K.alpha(dk, vr * (.5 + rnd())) : K.alpha(lt, vr * (.6 + rnd())); g.fillRect(x, y, sw, rh); } g.fillStyle = K.alpha(dk, .3); g.fillRect(x, y, .6, rh); }
        g.fillStyle = K.alpha(dk, .42); g.fillRect(0, y, U, .9); g.fillStyle = K.alpha(lt, .3); g.fillRect(0, y + rh - .7, U, .7); }
    } else if (kind === 'tile') {
      const cw = 4.6, rh = 7.5;
      for (let x = 0; x < U; x += cw) { g.fillStyle = K.alpha(lt, .36); g.fillRect(x + cw * .2, 0, cw * .32, V); g.fillStyle = K.alpha(dk, .36); g.fillRect(x + cw * .74, 0, cw * .26, V); if (rnd() < .3) { g.fillStyle = K.alpha(rnd() < .5 ? dk : lt, .16); g.fillRect(x, (rnd() * V / rh | 0) * rh, cw, rh); } }
      for (let y = 0; y < V; y += rh) { g.fillStyle = K.alpha(dk, .34); g.fillRect(0, y, U, 1); g.fillStyle = K.alpha(lt, .22); g.fillRect(0, y + 1, U, .8); }
    } else if (kind === 'thatch') {
      g.lineCap = 'round';
      for (let i = 0, n = U * V / 5; i < n; i++) { const x = rnd() * U, y = rnd() * V, l = 3 + rnd() * 5; g.strokeStyle = rnd() < .5 ? K.alpha(dk, .2 + rnd() * .14) : K.alpha(lt, .3 + rnd() * .25); g.lineWidth = .6 + rnd() * .5; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (rnd() - .5) * 1.6, y + l); g.stroke(); }
      for (let y = V * .36; y < V - 3; y += V * .34) { g.strokeStyle = K.alpha(dk, .3); g.lineWidth = 1.1; g.beginPath(); for (let x = 0; x <= U + 3; x += 3) g.lineTo(x, y + (x / 3 & 1 ? 1.2 : -.6) + rnd()); g.stroke(); }
      g.fillStyle = K.alpha(dk, .2); g.fillRect(0, V - 4.5, U, 4.5); g.strokeStyle = K.alpha(lt, .45); g.lineWidth = .7; for (let x = 1; x < U; x += 3.4) { g.beginPath(); g.moveTo(x, V - 4.2); g.lineTo(x + 2.4, V - .6); g.moveTo(x + 2.4, V - 4.2); g.lineTo(x, V - .6); g.stroke(); }
      g.fillStyle = K.alpha(dk, .26); for (let x = 0; x < U; x += 2.2) g.fillRect(x, 0, 1.1, 1 + rnd() * 2.2);
    } else if (kind === 'metal') {
      for (let x = 0; x < U; x += 7) { g.fillStyle = K.alpha(dk, .4); g.fillRect(x, 0, .9, V); g.fillStyle = K.alpha(lt, .5); g.fillRect(x + .9, 0, .8, V); if (rnd() < .35) { g.fillStyle = K.alpha(rnd() < .5 ? lt : dk, .1); g.fillRect(x, 0, 7, V); } }
      const q = g.createLinearGradient(0, 0, U, 0); q.addColorStop(.2, K.alpha(LIGHT, 0)); q.addColorStop(.42, K.alpha(LIGHT, .2)); q.addColorStop(.6, K.alpha(LIGHT, 0)); g.fillStyle = q; g.fillRect(0, 0, U, V);
    } else if (kind === 'plank') {
      for (let x = 0; x < U; x += 5.5) { g.fillStyle = K.alpha(rnd() < .5 ? dk : lt, .1 * rnd()); g.fillRect(x, 0, 5.5, V); g.fillStyle = K.alpha(dk, .36); g.fillRect(x, 0, .7, V); }
    }
  }
  // K.roofFace(g, poly, e0, e1, up, col, tex, seed): one textured roof plane of any shape. poly: its 3D outline;
  // e0 -> e1: its eave (lower edge); up: the point straight up the slope from e0 at ridge height; col is used as given.
  K.roofFace = (g, poly, e0, e1, up, c, tex, seed) => {
    K.face(g, poly, c); g.save(); path3(g, poly); g.clip();
    K.onPlane(g, e0, e1, up, (q, U, V) => {
      if (tex && tex !== 'none') roofTex(q, tex, U, V, c, K.rng(seed || 3));
      const gr = q.createLinearGradient(0, 0, 0, V); gr.addColorStop(0, K.alpha(DARK, .16)); gr.addColorStop(.4, K.alpha(DARK, 0)); gr.addColorStop(.7, K.alpha(LIGHT, 0)); gr.addColorStop(1, K.alpha(LIGHT, .16)); q.fillStyle = gr; q.fillRect(-2, -2, U + 4, V + 4);
    });
    g.restore();
  };
  const VX = .612, VZ = .5;                                   // direction towards the viewer, for "can we see this face"

  // ---------------------------------------------------------------------------------------------------------------
  // ROOFS. All take {x, y, w, h, z, rise, col, tex, over, thick, trim, seed}: the wall rectangle they sit on (tiles),
  // the wall-top height z, the roof height `rise` in px, the BASE colour, a roof texture, the overhang in tiles
  // (default .1), the eave board thickness in px and its colour. They shade every slope themselves.
  // All return {zAt(tx, ty), top}: zAt is the height of the roof surface over a ground point (for chimneys, dormers,
  // weathervanes, birds), top is the highest z.
  // ---------------------------------------------------------------------------------------------------------------
  function profRoof(g, o, prof) {
    const ax = o.axis === 'y' ? 'y' : 'x', x = o.x || 0, y = o.y || 0, w = o.w, h = o.h, z = o.z || 0, span = ax === 'x' ? h : w, len = ax === 'x' ? w : h;
    const rise = o.rise == null ? span * 11 : o.rise, ov = o.over == null ? .1 : o.over, vg = o.verge == null ? ov : o.verge, th = o.thick == null ? 2.6 : o.thick;
    const b0 = ax === 'x' ? y : x, a0 = ax === 'x' ? x : y, M = ax === 'x' ? (a, b, zz) => [a, b, zz] : (a, b, zz) => [b, a, zz];
    const endSide = ax === 'x' ? 'R' : 'L', frontSide = ax === 'x' ? 'L' : 'R', seed = seedOf(o, x, y, z);
    const pw = prof.map(p => [b0 + p[0] * span, z + p[1] * rise]), pp = pw.map(p => p.slice()), n = pp.length;
    if (ov > 0) { let f = pw[0], s = pw[1], k = ov / (s[0] - f[0]); pp[0] = [f[0] - ov, f[1] - (s[1] - f[1]) * k]; f = pw[n - 1]; s = pw[n - 2]; k = ov / (f[0] - s[0]); pp[n - 1] = [f[0] + ov, f[1] - (s[1] - f[1]) * k]; }
    const A0 = a0 - vg, AW = a0 + len, A1 = AW + vg, trim = o.trim || K.shade(o.col, -.34), soffit = K.shade(o.trim || o.col, -.5);
    // the wall that fills the end of the roof (the gable), with the shadow of the overhang on it
    if (o.wall) {
      const wc = K.tone(o.wall, endSide), poly = [M(AW, pw[0][0], z)].concat(pw.map(p => M(AW, p[0], p[1])), [M(AW, pw[n - 1][0], z)]);
      K.face(g, poly, wc); g.save(); path3(g, poly); g.clip();
      const og = endSide === 'R' ? [AW, b0 + span] : [b0, AW];
      K.on(g, endSide, og[0], og[1], z, q => { if (o.wallTex && o.wallTex !== 'none') wallTex(q, o.wallTex, span * 32, rise + 2, wc, K.rng(seed + 9), { beam: o.beam, side: endSide }); });
      g.restore();
      for (let i = 0; i < n - 1; i++) K.face(g, [M(AW, pw[i][0], pw[i][1]), M(AW, pw[i + 1][0], pw[i + 1][1]), M(AW, pw[i + 1][0], pw[i + 1][1] - 5), M(AW, pw[i][0], pw[i][1] - 5)], K.alpha(DARK, .2));
    }
    // the slopes, back to front
    let apex = 0; for (let i = 1; i < n; i++) if (pp[i][1] > pp[apex][1]) apex = i;
    for (let i = 0; i < n - 1; i++) {
      const p = pp[i], q = pp[i + 1], db = q[0] - p[0], dz = q[1] - p[1]; let nb = -dz, nz = db * ZT; const l = Math.hypot(nb, nz); nb /= l; nz /= l;
      if (nb * VX + nz * VZ <= 0) { K.face(g, [M(AW, p[0], p[1]), M(A1, p[0], p[1]), M(A1, q[0], q[1]), M(AW, q[0], q[1])], soffit); continue; }
      const c = K.shade(o.col, ax === 'x' ? K.light(0, nb, nz) : K.light(nb, 0, nz)), lo = dz >= 0 ? p : q, hi = dz >= 0 ? q : p;
      K.roofFace(g, [M(A0, p[0], p[1]), M(A1, p[0], p[1]), M(A1, q[0], q[1]), M(A0, q[0], q[1])], M(A0, lo[0], lo[1]), M(A1, lo[0], lo[1]), M(A0, hi[0], hi[1]), c, o.tex == null ? 'shingle' : o.tex, seed + i * 7);
      if (i > 0 && i < n - 1 && i !== apex && dz < 0) K.line(g, [M(A0, p[0], p[1]), M(A1, p[0], p[1])], K.alpha(LIGHT, .4), 1);   // the break of a gambrel
    }
    const last = pp[n - 1];
    if (pp[n - 2][1] > last[1]) {                                                    // eave board along the front
      K.face(g, [M(A0, last[0], last[1]), M(A1, last[0], last[1]), M(A1, last[0], last[1] - th), M(A0, last[0], last[1] - th)], K.tone(trim, frontSide));
      K.line(g, [M(A0, last[0], last[1]), M(A1, last[0], last[1])], K.alpha(LIGHT, .5), .8);
    }
    K.face(g, pp.map(p => M(A1, p[0], p[1])).concat(pp.slice().reverse().map(p => M(A1, p[0], p[1] - th))), K.tone(trim, endSide));   // barge board on the end
    if (apex > 0 && apex < n - 1) { K.line(g, [M(A0, pp[apex][0], pp[apex][1]), M(A1, pp[apex][0], pp[apex][1])], K.shade(o.col, -.3), 2.6); K.line(g, [M(A0, pp[apex][0], pp[apex][1] + .7), M(A1, pp[apex][0], pp[apex][1] + .7)], K.shade(o.col, .3), 1.3); }
    const zAt = (tx, ty) => { const b = ax === 'x' ? ty : tx; let i = 0; while (i < n - 2 && b > pp[i + 1][0]) i++; const p = pp[i], q = pp[i + 1]; return p[1] + (q[1] - p[1]) * (b - p[0]) / (q[0] - p[0]); };
    return { zAt, top: z + rise * Math.max.apply(null, prof.map(p => p[1])), axis: ax };
  }
  // K.roofGable(g, {..., axis, wall, wallTex, verge}): two slopes meeting at a ridge.
  //   axis 'x': the ridge runs along +tx; the triangular gable wall is above the RIGHT wall, the big lit slope faces left.
  //   axis 'y': the ridge runs along +ty; the gable wall is above the LEFT wall, the big slope faces right (in shade).
  //   wall / wallTex: colour and texture of the gable wall (give the same as the box below). verge: overhang at the ends.
  K.roofGable = (g, o) => profRoof(g, o, [[0, 0], [.5, 1], [1, 0]]);
  // K.roofGambrel(g, {...same as gable, knee: .2, kneeZ: .62}): the barn roof, steep below and shallow above.
  K.roofGambrel = (g, o) => { const k = o.knee == null ? .2 : o.knee, kz = o.kneeZ == null ? .62 : o.kneeZ; return profRoof(g, o, [[0, 0], [k, kz], [.5, 1], [1 - k, kz], [1, 0]]); };
  // K.roofShed(g, {...same as gable, low: 'front' | 'back'}): one single slope (lean-tos, porches, stalls).
  //   axis 'x' with low 'front' slopes down towards the left wall; axis 'y' with low 'front' towards the right wall.
  K.roofShed = (g, o) => profRoof(g, o, o.low === 'back' ? [[0, 0], [1, 1]] : [[0, 1], [1, 0]]);
  function frustum(g, o, inset, flat) {
    const x = o.x || 0, y = o.y || 0, w = o.w, h = o.h, z = o.z || 0, rise = o.rise == null ? inset * 30 : o.rise, ov = o.over == null ? .1 : o.over, th = o.thick == null ? 2.6 : o.thick;
    const s = rise / inset, drop = ov * s, run = inset + ov, R = rise + drop, X0 = x - ov, X1 = x + w + ov, Y0 = y - ov, Y1 = y + h + ov, ze = z - drop, zt = z + rise;
    const u0 = x + inset, u1 = x + w - inset, v0 = y + inset, v1 = y + h - inset, tex = o.tex == null ? 'shingle' : o.tex, seed = seedOf(o, x, y, z), trim = o.trim || K.shade(o.col, -.34);
    let nh = R, nz = run * ZT; const l = Math.hypot(nh, nz); nh /= l; nz /= l;
    const F = (poly, e0, e1, up, nx, ny, k) => { if (nx * VX + ny * VX + nz * VZ > 0) K.roofFace(g, poly, e0, e1, up, K.shade(o.col, K.light(nx, ny, nz)), tex, seed + k); };
    F([[X0, Y0, ze], [X1, Y0, ze], [u1, v0, zt], [u0, v0, zt]], [X0, Y0, ze], [X1, Y0, ze], [X0, Y0 + run, zt], 0, -nh, 1);
    F([[X0, Y0, ze], [X0, Y1, ze], [u0, v1, zt], [u0, v0, zt]], [X0, Y0, ze], [X0, Y1, ze], [X0 + run, Y0, zt], -nh, 0, 2);
    F([[X0, Y1, ze], [X1, Y1, ze], [u1, v1, zt], [u0, v1, zt]], [X0, Y1, ze], [X1, Y1, ze], [X0, Y1 - run, zt], 0, nh, 3);
    F([[X1, Y1, ze], [X1, Y0, ze], [u1, v0, zt], [u1, v1, zt]], [X1, Y1, ze], [X1, Y0, ze], [X1 - run, Y1, zt], nh, 0, 4);
    if (flat && u1 > u0 && v1 > v0) K.top(g, { x: u0, y: v0, w: u1 - u0, h: v1 - v0, z: zt, col: o.topCol || K.shade(o.col, -.12), tex: o.topTex });
    K.face(g, [[X0, Y1, ze], [X1, Y1, ze], [X1, Y1, ze - th], [X0, Y1, ze - th]], K.tone(trim, 'L'));
    K.face(g, [[X1, Y1, ze], [X1, Y0, ze], [X1, Y0, ze - th], [X1, Y1, ze - th]], K.tone(trim, 'R'));
    K.line(g, [[X0, Y1, ze], [X1, Y1, ze]], K.alpha(LIGHT, .5), .8);
    const hl = K.shade(o.col, .3), hd = K.shade(o.col, -.3);
    K.line(g, [[X1, Y1, ze], [u1, v1, zt]], hd, 2.4); K.line(g, [[X1, Y1, ze + .6], [u1, v1, zt + .6]], hl, 1.2);
    if (!flat) { K.line(g, [[u0, v0, zt], [u1, v1, zt]], hd, 2.4); K.line(g, [[u0, v0, zt + .6], [u1, v1, zt + .6]], hl, 1.2); K.line(g, [[X0, Y1, ze + .6], [u0, v1, zt + .6]], hl, 1.1); }
    else { K.line(g, [[u0, v1, zt], [u1, v1, zt]], hl, 1.2); K.line(g, [[u1, v1, zt], [u1, v0, zt]], hl, 1); }
    return { zAt: (tx, ty) => Math.min(zt, z + (y + h - ty) * s, z + (ty - y) * s, z + (x + w - tx) * s, z + (tx - x) * s), top: zt };
  }
  // K.prism(g, {...same as gable, profile: [[t, f], ...]}): any shape pushed along the axis: t (0..1) runs across the
  //   span from the far side to the near side, f (0..1) is the fraction of `rise` at that point. A gable is
  //   [[0,0],[.5,1],[1,0]]. Use it for lean-to glasshouses, saw-tooth roofs, tents and troughs.
  K.prism = (g, o) => profRoof(g, o, o.profile || [[0, 0], [.5, 1], [1, 0]]);
  // K.roofHip(g, {...}): four slopes. On a square footprint it is a pyramid; otherwise the ridge runs along the long side.
  K.roofHip = K.roofPyramid = (g, o) => frustum(g, o, Math.min(o.w, o.h) / 2, false);
  // K.roofMansard(g, {..., inset: .3, topCol, topTex}): four steep slopes and a flat top (inset tiles in from the walls).
  K.roofMansard = (g, o) => frustum(g, o, Math.min(o.inset == null ? .3 : o.inset, Math.min(o.w, o.h) / 2 - .02), true);
  // K.roofFlat(g, {x, y, w, h, z, parapet: 5, thick: .1, col, wall, wallTex, cap}): a flat roof with a low wall round it.
  //   col: the roof deck; wall: the parapet colour (same as the building); cap: the colour of the parapet's top.
  K.roofFlat = (g, o) => {
    const x = o.x || 0, y = o.y || 0, w = o.w, h = o.h, z = o.z || 0, p = o.parapet == null ? 5 : o.parapet, t = o.thick == null ? .1 : o.thick, wc = o.wall || PAL.wall.cream;
    K.wall(g, 'L', { x, y: y + h, w, z, up: p, col: wc, tex: o.wallTex, ao: false, seed: o.seed }); K.wall(g, 'R', { x: x + w, y, w: h, z, up: p, col: wc, tex: o.wallTex, ao: false, seed: o.seed });
    K.top(g, { x, y, w, h, z: z + p, col: o.cap || K.shade(wc, .1) });
    const inner = [[x + t, y + t, z + p], [x + w - t, y + t, z + p], [x + w - t, y + h - t, z + p], [x + t, y + h - t, z + p]];
    g.save(); path3(g, inner); g.clip();
    K.top(g, { x: x + t, y: y + t, w: w - 2 * t + .4, h: h - 2 * t + .4, z, col: o.col || PAL.roof.slate, tex: o.tex, rim: false, raw: o.raw });
    K.wall(g, 'L', { x: x + t, y: y + t, w: w - 2 * t, z, up: p, col: wc, ao: true }); K.wall(g, 'R', { x: x + t, y: y + t, w: h - 2 * t, z, up: p, col: wc, ao: true });
    g.restore();
    return { zAt: () => z, top: z + p };
  };
  // cone outline with apex H px above the centre (cx, cy) of its base ellipse (rx, ry)
  function conePath(g, cx, cy, rx, ry, H) {
    g.beginPath();
    if (H <= ry * 1.02) { g.ellipse(cx, cy, rx, ry, 0, 0, 7); return; }
    const a = Math.asin(-ry / H); g.moveTo(cx, cy - H); g.ellipse(cx, cy, rx, ry, 0, a, PI - a, false); g.closePath();
  }
  const roundGrad = (g, x0, x1, c) => { const q = g.createLinearGradient(x0, 0, x1, 0); q.addColorStop(0, K.shade(c, -.04)); q.addColorStop(.26, K.shade(c, .14)); q.addColorStop(.55, K.shade(c, -.06)); q.addColorStop(1, K.shade(c, -.3)); return q; };
  // K.roofCone(g, {x, y, r, z, rise, col, tex, over}): a conical roof centred on (x, y), radius r tiles (a turret, a silo,
  //   a kiosk). tex 'shingle' / 'tile' draws rings of courses, 'metal' / 'thatch' draws lines running to the point.
  K.roofCone = (g, o) => {
    const z = o.z || 0, r = o.r + (o.over == null ? .08 : o.over), p = P(o.x, o.y, z - (o.over == null ? 2 : 0)), rx = r * RX, ry = rx / 2, H = o.rise == null ? rx * 1.2 : o.rise, c = o.col, tex = o.tex == null ? 'shingle' : o.tex, rnd = K.rng(seedOf(o, o.x, o.y, z));
    conePath(g, p.x, p.y + 2.2, rx, ry, H + 2.2); g.fillStyle = K.shade(o.trim || c, -.38); g.fill();
    conePath(g, p.x, p.y, rx, ry, H); g.fillStyle = roundGrad(g, p.x - rx, p.x + rx, c); g.fill();
    g.save(); conePath(g, p.x, p.y, rx, ry, H); g.clip(); const dk = K.shade(c, -.36), lt = K.shade(c, .3);
    if (tex === 'shingle' || tex === 'tile' || tex === 'slate') {
      const st = tex === 'tile' ? 6.5 : 5, nR = Math.max(2, Math.round(Math.hypot(H, rx) / st * .8));
      for (let k = 0; k < nR; k++) { const f = k / nR, f2 = (k + 1) / nR, cy = p.y - H * f, erx = rx * (1 - f), ery = ry * (1 - f);
        g.strokeStyle = K.alpha(dk, .42); g.lineWidth = 1; g.beginPath(); g.ellipse(p.x, cy, erx, ery, 0, -.3, PI + .3); g.stroke();
        g.strokeStyle = K.alpha(dk, .26); g.lineWidth = .7; const m = Math.max(5, Math.round(erx * PI / 6)); g.beginPath();
        for (let j = 0; j <= m; j++) { const an = (j + (k % 2) * .5) / m * PI, ca = Math.cos(an), sa = Math.sin(an); g.moveTo(p.x + erx * ca, cy + ery * sa); g.lineTo(p.x + rx * (1 - f2) * ca, p.y - H * f2 + ry * (1 - f2) * sa); } g.stroke(); }
    } else if (tex === 'metal' || tex === 'thatch' || tex === 'plank') {
      const m = tex === 'thatch' ? 34 : 12; for (let j = 0; j <= m; j++) { const an = (j + (tex === 'thatch' ? rnd() : 0)) / m * PI, f = tex === 'thatch' ? rnd() * .5 : 0; g.strokeStyle = K.alpha(j % 2 && tex === 'thatch' ? lt : dk, tex === 'thatch' ? .3 : .38); g.lineWidth = tex === 'thatch' ? .8 : 1; g.beginPath(); g.moveTo(p.x + rx * Math.cos(an), p.y + ry * Math.sin(an)); g.lineTo(p.x + rx * f * Math.cos(an), p.y - H * (1 - f) + ry * f * Math.sin(an)); g.stroke(); }
    }
    g.restore();
    g.strokeStyle = K.alpha(LIGHT, .45); g.lineWidth = 1; g.beginPath(); g.moveTo(p.x - rx * .45, p.y + ry * .7); g.lineTo(p.x - 1, p.y - H + 3); g.stroke();
    return { zAt: (tx, ty) => z + H * Math.max(0, 1 - Math.hypot(tx - o.x, ty - o.y) / r), top: z + H };
  };
  // K.roofDome(g, {x, y, r, z, rise, col, ribs, finial}): a dome centred on (x, y), radius r tiles. rise defaults to a
  //   true half sphere; ribs: number of raised seams; finial: colour of a small ball and spike on top.
  K.roofDome = (g, o) => {
    const z = o.z || 0, p = P(o.x, o.y, z), rx = o.r * RX, ry = rx / 2, Hd = o.rise == null ? rx : o.rise * 1.155, c = o.col, pole = Hd * .866;
    const pa = () => { g.beginPath(); g.ellipse(p.x, p.y, rx, Hd, 0, PI, 2 * PI); g.ellipse(p.x, p.y, rx, ry, 0, 0, PI); g.closePath(); };
    pa(); const q = g.createRadialGradient(p.x - rx * .38, p.y - Hd * .55, rx * .05, p.x - rx * .1, p.y - Hd * .2, rx * 1.25); q.addColorStop(0, K.shade(c, .34)); q.addColorStop(.35, K.shade(c, .08)); q.addColorStop(.75, K.shade(c, -.14)); q.addColorStop(1, K.shade(c, -.36)); g.fillStyle = q; g.fill();
    if (o.ribs) { g.save(); pa(); g.clip(); for (let j = 0; j <= o.ribs; j++) { const an = j / o.ribs * PI, bx = p.x + rx * Math.cos(an), by = p.y + ry * Math.sin(an); g.beginPath(); g.moveTo(bx, by); g.quadraticCurveTo(p.x + rx * Math.cos(an) * .98, p.y - pole * .72 + ry * Math.sin(an) * .2, p.x, p.y - pole); g.strokeStyle = K.alpha(DARK, .28); g.lineWidth = 1.5; g.stroke(); g.strokeStyle = K.alpha(LIGHT, .4); g.lineWidth = .7; g.stroke(); } g.restore(); }
    g.strokeStyle = K.shade(o.trim || c, -.38); g.lineWidth = 2; g.beginPath(); g.ellipse(p.x, p.y, rx, ry, 0, 0, PI); g.stroke();
    if (o.finial) { g.strokeStyle = o.finial; g.lineWidth = 1.4; g.beginPath(); g.moveTo(p.x, p.y - pole); g.lineTo(p.x, p.y - pole - 8); g.stroke(); K.ball(g, o.x, o.y, z + pole + 3, 2.4, o.finial); }
    return { zAt: (tx, ty) => { const d = Math.hypot(tx - o.x, ty - o.y) / o.r; return z + (d < 1 ? pole * Math.sqrt(1 - d * d) : 0); }, top: z + pole };
  };

  // ---------------------------------------------------------------------------------------------------------------
  // THINGS ON ROOFS
  // ---------------------------------------------------------------------------------------------------------------
  // K.chimney(g, {x, y, w, roof, z, up, col, tex, cap, pot}) -> {x, y, z}: the top, where the smoke starts.
  //   A square stack centred on (x, y), w tiles wide (default .2). Give `roof` (what a K.roof* call returned) and it is
  //   cut to sit on the slope, rising `up` px above its highest contact; or give z (base) and up for a free-standing one.
  K.chimney = (g, o) => {
    const w = o.w == null ? .2 : o.w, x0 = o.x - w / 2, x1 = o.x + w / 2, y0 = o.y - w / 2, y1 = o.y + w / 2, zf = o.roof ? o.roof.zAt : () => (o.z || 0);
    const za = zf(x0, y1), zb = zf(x1, y1), zc = zf(x1, y0), zd = zf(x0, y0), top = Math.max(za, zb, zc, zd) + (o.up == null ? 10 : o.up), col = o.col || PAL.wall.brick, tex = o.tex == null ? 'brick' : o.tex;
    const lo = Math.min(za, zb, zc), fc = (side, poly, ox, oy, k) => { const c = K.tone(col, side); K.face(g, poly, c); g.save(); path3(g, poly); g.clip(); K.on(g, side, ox, oy, lo, q => { wallTex(q, tex, w * 32, top - lo, c, K.rng(seedOf(o, o.x, o.y, k)), {}); const gr = q.createLinearGradient(0, lo - top, 0, lo - top + 4); gr.addColorStop(0, K.alpha(DARK, .25)); gr.addColorStop(1, K.alpha(DARK, 0)); q.fillStyle = gr; q.fillRect(0, lo - top, w * 32, 4); }); g.restore(); };
    fc('L', [[x0, y1, za], [x1, y1, zb], [x1, y1, top], [x0, y1, top]], x0, y1, 1); fc('R', [[x1, y1, zb], [x1, y0, zc], [x1, y0, top], [x1, y1, top]], x1, y1, 2);
    let zt = top;
    if (o.cap !== false) { const e = .035; K.box(g, { x: x0 - e, y: y0 - e, w: w + 2 * e, h: w + 2 * e, z: top, up: 2.4, col: o.capCol || PAL.trim.stone, ao: false }); zt += 2.4; }
    if (o.pot !== false) { K.cyl(g, { x: o.x, y: o.y, r: w * .26, z: zt, up: 3.6, col: o.potCol || PAL.roof.terracotta, top: '#4a2b22' }); zt += 3.6; }
    return { x: o.x, y: o.y, z: zt };
  };
  // K.dormer(g, roof, {side, x, y, w, up, rise, col, tex, roofCol, roofTex, window, trim})
  //   A small gabled window standing out of a roof slope. side 'L' for a slope that faces left (dormer front on the
  //   plane ty = y), 'R' for a slope that faces right (front on the plane tx = x). (x, y): ground point under the middle
  //   of its front; w: width in tiles (default .5); up: front wall height above the roof there; rise: its own roof.
  K.dormer = (g, roof, o) => {
    const sd = o.side === 'R' ? 'R' : 'L', ot = sd === 'L' ? 'R' : 'L', w = o.w == null ? .5 : o.w, up = o.up == null ? 10 : o.up, rise = o.rise == null ? 6 : o.rise, ov = .05;
    const M = sd === 'L' ? (a, b, z) => [a, b, z] : (a, b, z) => [b, a, z], ac = sd === 'L' ? o.x : o.y, bf = sd === 'L' ? o.y : o.x;
    const zA = (a, b) => { const m = M(a, b, 0); return roof.zAt(m[0], m[1]); }, z0 = zA(ac, bf), s = (zA(ac, bf - .1) - z0) / .1; if (s <= 1) return;
    const z1 = z0 + up, zt = z1 + rise, bb = bf - up / s, br = bf - (up + rise) / s, a0 = ac - w / 2, a1 = ac + w / 2, dl = ov * rise / (w / 2), wc = o.col || PAL.wall.cream, rc = o.roofCol || PAL.roof.terracotta;
    let na = rise, nz = w / 2 * ZT; const l = Math.hypot(na, nz); na /= l; nz /= l; const L3 = k => sd === 'L' ? K.light(k * na, 0, nz) : K.light(0, k * na, nz);
    if (-na * VX + nz * VZ > 0) K.roofFace(g, [M(a0 - ov, bf + ov, z1 - dl), M(ac, bf + ov, zt), M(ac, br, zt), M(a0 - ov, bb, z1 - dl)], M(a0 - ov, bf + ov, z1 - dl), M(a0 - ov, bb, z1 - dl), M(ac, bf + ov, zt), K.shade(rc, L3(-1)), o.roofTex || 'none', 5);
    K.face(g, [M(a1, bf, z0), M(a1, bf, z1), M(a1, bb, z1)], K.tone(wc, ot));
    K.face(g, [M(a0, bf, z0), M(a1, bf, z0), M(a1, bf, z1), M(ac, bf, zt), M(a0, bf, z1)], K.tone(wc, sd));
    K.face(g, [M(a0, bf, z1), M(ac, bf, zt), M(a1, bf, z1), M(a1, bf, z1 - 2.5), M(ac, bf, zt - 3), M(a0, bf, z1 - 2.5)], K.alpha(DARK, .2));
    const c = M(ac, bf, 0); K.window(g, sd, c[0], c[1], z0 + 1.6, Object.assign({ w: Math.max(4, w * 32 - 7), h: Math.max(4, up - 3), sill: false }, o.window));
    K.roofFace(g, [M(a1 + ov, bf + ov, z1 - dl), M(ac, bf + ov, zt), M(ac, br, zt), M(a1 + ov, bb, z1 - dl)], M(a1 + ov, bf + ov, z1 - dl), M(a1 + ov, bb, z1 - dl), M(ac, bf + ov, zt), K.shade(rc, L3(1)), o.roofTex || 'none', 6);
    K.line(g, [M(a0 - ov, bf + ov, z1 - dl), M(ac, bf + ov, zt), M(a1 + ov, bf + ov, z1 - dl)], K.tone(o.trim || PAL.trim.cream, sd), 1.7);
    K.line(g, [M(ac, bf + ov, zt), M(ac, br, zt)], K.shade(rc, .3), 1);
  };

  // ---------------------------------------------------------------------------------------------------------------
  // ROUND SOLIDS. Centre (x, y) and radius r in tiles, heights in px. Shaded light on the left, dark on the right.
  // ---------------------------------------------------------------------------------------------------------------
  // K.cyl(g, {x, y, r, r2, z, up, col, top, hoops, staves, tex, shadow}): an upright cylinder (silo, tower, barrel, post,
  //   well, drum). r2: a different radius at the top (taper). top: colour of the top disc, or false for none.
  //   hoops: [fractions of the height] dark bands; staves: number of vertical lines; tex 'stone' or 'brick': courses.
  K.cyl = (g, o) => {
    const z = o.z || 0, up = o.up == null ? 20 : o.up, p = P(o.x, o.y, z), rx = o.r * RX, ry = rx / 2, r2 = (o.r2 == null ? o.r : o.r2) * RX, ty = p.y - up, c = o.col;
    if (o.shadow) K.shadowRound(g, o.x, o.y, o.r, z + up);
    const body = () => { g.beginPath(); g.moveTo(p.x - r2, ty); g.lineTo(p.x - rx, p.y); g.ellipse(p.x, p.y, rx, ry, 0, PI, 0, true); g.lineTo(p.x + r2, ty); g.ellipse(p.x, ty, r2, r2 / 2, 0, 0, PI, true); g.closePath(); };
    body(); g.fillStyle = roundGrad(g, p.x - Math.max(rx, r2), p.x + Math.max(rx, r2), c); g.fill();
    g.save(); body(); g.clip(); const dk = K.shade(c, -.36), lt = K.shade(c, .3), W = f => rx + (r2 - rx) * f;
    if (o.tex === 'stone' || o.tex === 'brick') { const st = o.tex === 'brick' ? 3.8 : 6; for (let k = 0, zz = 0; zz < up + ry; zz += st, k++) { const f = Math.min(1, zz / up), w = W(f); g.strokeStyle = K.alpha(dk, .34); g.lineWidth = .8; g.beginPath(); g.ellipse(p.x, p.y - zz, w, w / 2, 0, 0, PI); g.stroke(); const m = Math.max(4, Math.round(w * PI / (o.tex === 'brick' ? 8 : 10))); g.beginPath(); for (let j = 0; j < m; j++) { const an = (j + (k % 2) * .5) / m * PI; g.moveTo(p.x + w * Math.cos(an), p.y - zz + w / 2 * Math.sin(an)); g.lineTo(p.x + w * Math.cos(an), p.y - zz - st + w / 2 * Math.sin(an)); } g.stroke(); } }
    if (o.staves) for (let j = 1; j < o.staves; j++) { const ca = Math.cos(j / o.staves * PI), sa = Math.sin(j / o.staves * PI); g.strokeStyle = K.alpha(dk, .36); g.lineWidth = .7; g.beginPath(); g.moveTo(p.x + rx * ca, p.y + ry * sa); g.lineTo(p.x + r2 * ca, ty + r2 / 2 * sa); g.stroke(); }
    if (o.hoops) for (const f of o.hoops) { const w = W(f); g.strokeStyle = o.hoopCol || K.shade(PAL.trim.iron, .1); g.lineWidth = o.hoopW || 1.6; g.beginPath(); g.ellipse(p.x, p.y - up * f, w, w / 2, 0, 0, PI); g.stroke(); g.strokeStyle = K.alpha(LIGHT, .4); g.lineWidth = .5; g.beginPath(); g.ellipse(p.x, p.y - up * f - .7, w, w / 2, 0, PI * .55, PI * .8); g.stroke(); }
    if ((o.ao == null ? z === 0 : o.ao) && up > 6) { const gr = g.createLinearGradient(0, p.y + ry - 6, 0, p.y + ry); gr.addColorStop(0, K.alpha(DARK, 0)); gr.addColorStop(1, K.alpha(DARK, .26)); g.fillStyle = gr; g.fillRect(p.x - rx, p.y - 6, rx * 2, ry + 6); }
    g.restore();
    if (o.top !== false) { g.beginPath(); g.ellipse(p.x, ty, r2, r2 / 2, 0, 0, 7); g.fillStyle = o.top ? o.top : K.tone(c, 'T'); g.fill(); g.strokeStyle = K.alpha(LIGHT, .5); g.lineWidth = .8; g.beginPath(); g.ellipse(p.x, ty, r2, r2 / 2, 0, PI * .1, PI * .9); g.stroke(); }
  };
  // K.cone(g, {x, y, r, z, up, col, shadow}): a plain shaded cone (pine tier, tent, spire, pile of grain).
  K.cone = (g, o) => { const z = o.z || 0, p = P(o.x, o.y, z), rx = o.r * RX; if (o.shadow) K.shadowRound(g, o.x, o.y, o.r, (z + (o.up || 20)) * .6); conePath(g, p.x, p.y, rx, rx / 2, o.up == null ? 20 : o.up); g.fillStyle = roundGrad(g, p.x - rx, p.x + rx, o.col); g.fill(); };
  // K.ball(g, tx, ty, z, r, col): a shaded sphere whose CENTRE is z px above ground point (tx, ty); r is in PIXELS.
  K.ball = (g, tx, ty, z, r, c) => { const p = P(tx, ty, z), q = g.createRadialGradient(p.x - r * .38, p.y - r * .42, r * .08, p.x - r * .1, p.y - r * .1, r * 1.15); q.addColorStop(0, K.shade(c, .36)); q.addColorStop(.4, K.shade(c, .06)); q.addColorStop(.8, K.shade(c, -.2)); q.addColorStop(1, K.shade(c, -.36)); g.fillStyle = q; g.beginPath(); g.arc(p.x, p.y, r, 0, 7); g.fill(); };

  // ---------------------------------------------------------------------------------------------------------------
  // THINGS ON WALLS. (side, tx, ty, z) is the bottom centre of the item, a point ON the wall plane.
  //   On the left wall of a box {x, y, w, h}: side 'L', ty = y + h, tx anywhere from x to x + w.
  //   On the right wall:                      side 'R', tx = x + w, ty anywhere from y to y + h.
  // Sizes are in wall pixels. Items on the right wall are darkened automatically.
  // ---------------------------------------------------------------------------------------------------------------
  const wt = (c, side) => side === 'R' ? K.shade(c, -.16) : c;
  const glow = (g, side, tx, ty, z, x, y, r, c) => K.on(g.fx || g, side, tx, ty, z, q => { const g3 = q.createRadialGradient(x, y, 0, x, y, r); g3.addColorStop(0, K.alpha(c || PAL.accent.glow, .5)); g3.addColorStop(1, K.alpha(c || PAL.accent.glow, 0)); q.fillStyle = g3; q.fillRect(x - r, y - r, 2 * r, 2 * r); });
  // K.window(g, side, tx, ty, z, {w: 10, h: 13, shape, frame, glass, lit, mull, shutters, box, sill, lintel, curtain, seed})
  //   z is the height of the sill. shape: 'rect' | 'arch' | 'round'. frame: frame colour. lit:true for a warm lamp-lit
  //   pane. mull: [upright bars, cross bars] (default [1, 1]). shutters: a colour. box: true or a flower colour for a
  //   window box. lintel: a colour for a beam above. curtain: a colour for curtains.
  K.window = (g, side, tx, ty, z, o) => {
    o = o || {}; const w = o.w == null ? 10 : o.w, h = o.h == null ? 13 : o.h, sh = o.shape || 'rect', fr = wt(o.frame || PAL.trim.cream, side), rnd = K.rng(seedOf(o, tx * 7, ty * 5, z)), x0 = -w / 2, y0 = -h, f = 1.5;
    K.on(g, side, tx, ty, z, q => {
      if (o.shutters && sh !== 'round') { const sw = Math.max(3, w * .44), c = wt(o.shutters, side); for (const sx of [x0 - sw - f - .3, x0 + w + f + .3]) { q.fillStyle = K.alpha(DARK, .2); q.fillRect(sx + .7, y0 + .2, sw, h + .8); q.fillStyle = c; q.fillRect(sx, y0 - .5, sw, h + 1); q.fillStyle = K.alpha(DARK, .24); for (let yy = y0 + 1.2; yy < -1.2; yy += 2.2) q.fillRect(sx + .8, yy, sw - 1.6, .7); q.fillStyle = K.alpha(LIGHT, .4); q.fillRect(sx, y0 - .5, .7, h + 1); q.fillRect(sx, y0 - .5, sw, .6); } }
      if (o.lintel) { q.fillStyle = wt(o.lintel, side); q.fillRect(x0 - f - 2, y0 - f - 2.6, w + 2 * f + 4, 2.6); }
      q.fillStyle = K.alpha(DARK, .22); shp(q, sh, x0 - f + .8, y0 - f + .8, w + 2 * f, h + 2 * f); q.fill();
      q.fillStyle = fr; shp(q, sh, x0 - f, y0 - f, w + 2 * f, h + 2 * f); q.fill();
      const gl = o.glass || (o.lit ? PAL.glassLit : PAL.glass), gr = q.createLinearGradient(0, y0, 0, 0); gr.addColorStop(0, wt(gl[0], side)); gr.addColorStop(1, wt(gl[1], side));
      q.fillStyle = gr; shp(q, sh, x0, y0, w, h); q.fill();
      q.save(); shp(q, sh, x0, y0, w, h); q.clip();
      if (o.curtain) { const c = wt(o.curtain, side); q.fillStyle = c; q.beginPath(); q.moveTo(x0, y0); q.lineTo(x0 + w * .46, y0); q.quadraticCurveTo(x0 + w * .3, y0 + h * .5, x0, y0 + h * .82); q.fill(); q.beginPath(); q.moveTo(x0 + w, y0); q.lineTo(x0 + w * .54, y0); q.quadraticCurveTo(x0 + w * .7, y0 + h * .5, x0 + w, y0 + h * .82); q.fill(); }
      q.fillStyle = 'rgba(255,255,255,' + (o.lit ? .3 : .5) + ')'; q.beginPath(); q.moveTo(x0, y0 + h * .62); q.lineTo(x0 + w * .62, y0); q.lineTo(x0 + w * .86, y0); q.lineTo(x0, y0 + h * .86); q.fill();
      q.beginPath(); q.moveTo(x0 + w * .52, 0); q.lineTo(x0 + w, y0 + h * .5); q.lineTo(x0 + w, y0 + h * .62); q.lineTo(x0 + w * .64, 0); q.fill();
      q.fillStyle = K.alpha(DARK, .3); q.fillRect(x0, y0, w, 1.3); q.fillRect(x0, y0, 1, h);
      q.restore();
      const m = o.mull || [1, 1]; q.fillStyle = fr; for (let i = 1; i <= m[0]; i++) q.fillRect(x0 + w * i / (m[0] + 1) - .55, y0, 1.1, h); for (let i = 1; i <= m[1]; i++) q.fillRect(x0, y0 + h * i / (m[1] + 1) - .55, w, 1.1);
      if (o.sill !== false && sh !== 'round') { q.fillStyle = K.alpha(DARK, .22); q.fillRect(x0 - f - 1, 1.5 + f, w + 2 * f + 2.6, 1); q.fillStyle = K.shade(fr, .1); q.fillRect(x0 - f - 1.4, f - .4, w + 2 * f + 2.8, 2); }
      if (o.box) { const bw = w + 2 * f + 2, by = f + 1.2, cols = typeof o.box === 'string' ? [o.box, PAL.accent.white] : [PAL.accent.pink, PAL.accent.sun, PAL.accent.poppy, PAL.accent.white];
        q.fillStyle = wt(PAL.wall.woodDark, side); q.fillRect(-bw / 2, by, bw, 3.6); q.fillStyle = K.alpha(LIGHT, .25); q.fillRect(-bw / 2, by, bw, .7);
        for (let i = 0, n = Math.round(bw / 2.6); i < n; i++) { q.fillStyle = wt(i % 2 ? PAL.leaf.mid : PAL.leaf.dark, side); q.beginPath(); q.arc(-bw / 2 + 1.3 + i * (bw - 2.6) / (n - 1), by - .4 - rnd() * 1.2, 1.9, 0, 7); q.fill(); }
        for (let i = 0, n = Math.round(bw / 2.8); i < n; i++) { q.fillStyle = wt(cols[rnd() * cols.length | 0], side); q.beginPath(); q.arc(-bw / 2 + 1.5 + i * (bw - 3) / (n - 1), by - 1.2 - rnd() * 2, 1.25, 0, 7); q.fill(); } }
    });
  };
  // K.door(g, side, tx, ty, {w: 11, h: 19, z: 0, col, frame, arch, glass, double, panels, knob, steps, stepCol, lamp, mat})
  //   The threshold is at height z on the wall point (tx, ty). arch:true rounds the top with a fanlight. glass:true puts
  //   a pane in the upper half. double:true makes two leaves. steps: n stone steps in front (the door is raised to
  //   match: do not also set z). lamp:true hangs a small lantern beside it. mat: a doormat colour.
  K.door = (g, side, tx, ty, o) => {
    o = o || {}; const w = o.w == null ? 11 : o.w, h = o.h == null ? 19 : o.h, nst = o.steps || 0, sr = 2.6, z = (o.z || 0) + nst * sr, col = wt(o.col || PAL.door.red, side), fr = wt(o.frame || PAL.trim.cream, side), sh = o.arch ? 'arch' : 'rect', x0 = -w / 2, y0 = -h, f = 1.7;
    K.on(g, side, tx, ty, z, q => {
      q.fillStyle = K.alpha(DARK, .22); shp(q, sh, x0 - f + .8, y0 - f + .6, w + 2 * f, h + f); q.fill();
      q.fillStyle = fr; shp(q, sh, x0 - f, y0 - f, w + 2 * f, h + f); q.fill();
      const gr = q.createLinearGradient(0, y0, 0, 0); gr.addColorStop(0, K.shade(col, .1)); gr.addColorStop(1, K.shade(col, -.14)); q.fillStyle = gr; shp(q, sh, x0, y0, w, h); q.fill();
      q.save(); shp(q, sh, x0, y0, w, h); q.clip();
      const top = o.arch ? y0 + w / 2 : y0, lw = o.double ? w / 2 : w, nl = o.double ? 2 : 1;
      if (o.arch) { const g2 = q.createLinearGradient(0, y0, 0, top); g2.addColorStop(0, wt(PAL.glass[0], side)); g2.addColorStop(1, wt(PAL.glass[1], side)); q.fillStyle = g2; q.fillRect(x0, y0, w, w / 2 - .6); q.strokeStyle = fr; q.lineWidth = 1; q.beginPath(); for (let k = 1; k < 4; k++) { q.moveTo(0, top); q.lineTo(Math.cos(PI * k / 4) * w, top - Math.sin(PI * k / 4) * w); } q.stroke(); q.fillStyle = fr; q.fillRect(x0, top - 1.2, w, 1.3); }
      for (let i = 0; i < nl; i++) { const lx = x0 + i * lw, ph = -top, pad = 1.6;
        if (o.glass) { const g2 = q.createLinearGradient(0, top, 0, top + ph * .5); g2.addColorStop(0, wt(PAL.glass[0], side)); g2.addColorStop(1, wt(PAL.glass[1], side)); q.fillStyle = g2; q.fillRect(lx + pad, top + pad, lw - 2 * pad, ph * .46); q.fillStyle = 'rgba(255,255,255,.5)'; q.beginPath(); q.moveTo(lx + pad, top + pad + ph * .3); q.lineTo(lx + lw - pad, top + pad + ph * .06); q.lineTo(lx + lw - pad, top + pad + ph * .16); q.lineTo(lx + pad, top + pad + ph * .4); q.fill(); }
        else if (o.panels !== false) { q.fillStyle = K.alpha(DARK, .2); q.fillRect(lx + pad, top + pad, lw - 2 * pad, ph * .4); q.fillStyle = K.alpha(LIGHT, .22); q.fillRect(lx + pad + .7, top + pad + .7, lw - 2 * pad - .7, ph * .4 - .7); }
        if (o.panels !== false) { q.fillStyle = K.alpha(DARK, .2); q.fillRect(lx + pad, top + ph * .54, lw - 2 * pad, ph * .38); q.fillStyle = K.alpha(LIGHT, .22); q.fillRect(lx + pad + .7, top + ph * .54 + .7, lw - 2 * pad - .7, ph * .38 - .7); }
        if (i) { q.fillStyle = K.alpha(DARK, .4); q.fillRect(lx - .4, top, .8, ph); } }
      q.fillStyle = K.alpha(DARK, .3); q.fillRect(x0, y0, w, 1.2); q.fillRect(x0, y0, 1, h);
      q.restore();
      if (o.knob !== false) { q.fillStyle = PAL.trim.gold; for (let i = 0; i < nl; i++) { q.beginPath(); q.arc(o.double ? (i ? 1.8 : -1.8) : x0 + w - 2.6, -h * .44, 1.1, 0, 7); q.fill(); } }
      q.fillStyle = wt(o.stepCol || PAL.trim.stone, side); q.fillRect(x0 - f - .6, -.4, w + 2 * f + 1.2, 1.6);
      if (o.lamp) { const lx = x0 - f - 4.5, ly = y0 + 3; q.strokeStyle = wt(PAL.trim.iron, side); q.lineWidth = 1; q.beginPath(); q.moveTo(lx, ly - 4); q.lineTo(lx, ly - 2); q.stroke(); q.fillStyle = PAL.accent.glow; q.fillRect(lx - 1.6, ly - 2, 3.2, 4.4); q.fillStyle = wt(PAL.trim.iron, side); q.fillRect(lx - 2.2, ly - 2.8, 4.4, 1.1); q.fillRect(lx - 1.9, ly + 2.2, 3.8, .9); }
    });
    if (o.lamp) glow(g, side, tx, ty, z, x0 - f - 4.5, y0 + 3, 8);
    if (nst) K.steps(g, side, tx, ty, { w: w + 7, n: nst, rise: sr, col: o.stepCol, z: o.z || 0 });
    if (o.mat) { const d = .05 + nst * .09; K.on(g.gr || g, 'T', side === 'L' ? tx : tx + d, side === 'L' ? ty + d : ty, o.z || 0, q => { q.fillStyle = o.mat; side === 'L' ? q.fillRect(-w / 2, 0, w, 5) : q.fillRect(0, -w / 2, 5, w); }); }
  };
  // K.steps(g, side, tx, ty, {w: 18, n: 2, rise: 2.6, run: .09, col, z}): n steps climbing to the wall at (tx, ty),
  //   w wall-px wide, each `rise` px high and `run` tiles deep. They stand on the ground in front of the wall.
  K.steps = (g, side, tx, ty, o) => {
    o = o || {}; const hw = (o.w == null ? 18 : o.w) / 64, n = o.n || 2, rise = o.rise || 2.6, run = o.run || .09, col = o.col || PAL.trim.stone, z = o.z || 0;
    for (let j = 0; j < n; j++) { const up = (n - j) * rise; K.box(g, side === 'L' ? { x: tx - hw, y: ty + j * run, w: hw * 2, h: run, z, up, col, ao: j === n - 1 } : { x: tx + j * run, y: ty - hw, w: run, h: hw * 2, z, up, col, ao: j === n - 1 }); }
  };
  // K.awning(g, side, tx, ty, z, {w: 30, out: .32, drop: 8, col, col2, stripes, valance: 4, plain})
  //   A striped cloth awning. (tx, ty, z) is the middle of the line where it meets the wall; w is its width in wall px;
  //   out: how far it reaches from the wall in tiles; drop: how far its front edge hangs below z. valance: scalloped
  //   front flap height (0 for none). It also darkens the wall beneath itself, so draw it AFTER the windows and
  //   door it shelters.
  K.awning = (g, side, tx, ty, z, o) => {
    o = o || {}; const w = o.w == null ? 30 : o.w, hw = w / 64, out = o.out == null ? .32 : o.out, drop = o.drop == null ? 8 : o.drop, c1 = o.col || PAL.accent.poppy, c2 = o.plain ? c1 : (o.col2 || PAL.accent.white), n = o.stripes || Math.max(3, Math.round(w / 5.5) | 1), val = o.valance == null ? 4 : o.valance;
    const A = side === 'L' ? [tx - hw, ty] : [tx, ty + hw], al = side === 'L' ? [1, 0] : [0, -1], ou = side === 'L' ? [0, 1] : [1, 0];
    const at = (t, k, zz) => [A[0] + al[0] * t * hw * 2 + ou[0] * k * out, A[1] + al[1] * t * hw * 2 + ou[1] * k * out, zz];
    K.on(g, side, A[0], A[1], z, q => { const gr = q.createLinearGradient(0, 0, 0, drop + 9); gr.addColorStop(0, K.alpha(DARK, .34)); gr.addColorStop(.7, K.alpha(DARK, .2)); gr.addColorStop(1, K.alpha(DARK, 0)); q.fillStyle = gr; q.fillRect(side === 'L' ? 0 : 2, 0, w - 2, drop + 9); });
    let nh = drop, nz = out * ZT; const l = Math.hypot(nh, nz); nh /= l; nz /= l; const la = (side === 'L' ? K.light(0, nh, nz) : K.light(nh, 0, nz)) - .02;
    const ck = side === 'L' ? 1 : 0; K.face(g, [at(ck, 0, z), at(ck, 1, z - drop), at(ck, 0, z - drop)], K.shade(c1, side === 'L' ? -.34 : -.12));
    for (let i = 0; i < n; i++) K.face(g, [at(i / n, 0, z), at((i + 1) / n, 0, z), at((i + 1) / n, 1, z - drop), at(i / n, 1, z - drop)], K.shade(i % 2 ? c2 : c1, la));
    K.line(g, [at(0, 0, z), at(1, 0, z)], K.alpha(DARK, .3), 1); K.line(g, [at(0, 1, z - drop), at(1, 1, z - drop)], K.alpha(LIGHT, .5), .8);
    if (val) { const o0 = at(0, 1, z - drop), sw = w / n; K.on(g, side, o0[0], o0[1], o0[2], q => { for (let i = 0; i < n; i++) { q.fillStyle = K.shade(wt(i % 2 ? c2 : c1, side), -.1); q.beginPath(); q.moveTo(i * sw, 0); q.lineTo((i + 1) * sw, 0); q.lineTo((i + 1) * sw, val * .55); q.quadraticCurveTo((i + .5) * sw, val * 1.45, i * sw, val * .55); q.closePath(); q.fill(); } }); }
  };
  // K.sign(g, side, tx, ty, z, {w: 28, h: 9, text, col, ink, frame, shape, size, draw})
  //   A painted board fixed flat on a wall; (tx, ty, z) is its bottom centre. shape 'rect' | 'round' | 'arch'.
  //   text is fitted to the board. draw(q, w, h): paint your own emblem, origin at the board's CENTRE, in wall px.
  //   Keep sign text short and in capitals (one word): it has to read at 9 px tall.
  K.sign = (g, side, tx, ty, z, o) => { o = o || {}; const w = o.w == null ? 28 : o.w, h = o.h == null ? 9 : o.h; K.on(g, side, tx, ty, z, q => { q.translate(0, -h / 2); board(q, side, w, h, o); }); };
  function board(q, side, w, h, o) {
    const sh = o.shape || 'rect', fr = wt(o.frame || PAL.trim.wood, side), bg = wt(o.col || PAL.trim.cream, side), ink = wt(o.ink || PAL.trim.wood, side), S = (x, y, ww, hh) => { if (sh === 'rect') rr(q, x, y, ww, hh, 1.6); else shp(q, sh, x, y, ww, hh); };
    q.fillStyle = K.alpha(DARK, .26); S(-w / 2 + 1, -h / 2 + 1.1, w, h); q.fill();
    q.fillStyle = fr; S(-w / 2, -h / 2, w, h); q.fill(); q.fillStyle = bg; S(-w / 2 + 1.3, -h / 2 + 1.3, w - 2.6, h - 2.6); q.fill();
    q.fillStyle = K.alpha(LIGHT, .5); q.fillRect(-w / 2 + 2.4, -h / 2 + 1.3, w - 4.8, .7);
    if (o.draw) o.draw(q, w, h);
    if (o.text) { let fs = o.size || Math.min(h - 3.2, 8); q.font = '800 ' + fs + 'px ' + FONT; const tw = q.measureText(o.text).width; if (tw > w - 5) { fs *= (w - 5) / tw; q.font = '800 ' + fs + 'px ' + FONT; } q.textAlign = 'center'; q.textBaseline = 'middle'; q.fillStyle = ink; q.fillText(o.text, 0, fs * .07 + (sh === 'arch' ? h * .1 : 0)); }
  }
  // K.hangSign(g, side, tx, ty, z, {len: .36, w: 10, h: 10, ...K.sign options}): a sign hanging from an iron bracket
  //   that sticks straight out of the wall at (tx, ty, z); the board hangs below the bracket, edge-on to the wall.
  K.hangSign = (g, side, tx, ty, z, o) => {
    o = o || {}; const len = o.len == null ? .36 : o.len, w = o.w == null ? 10 : o.w, h = o.h == null ? 10 : o.h, ir = PAL.trim.iron;
    const e = side === 'L' ? [tx, ty + len] : [tx + len, ty], os = side === 'L' ? 'R' : 'L', og = side === 'L' ? e : [tx, ty];
    K.line(g, [[tx, ty, z], [e[0], e[1], z]], ir, 1.5); K.line(g, [[tx, ty, z - 5], [(tx + e[0]) / 2, (ty + e[1]) / 2, z]], ir, 1);
    K.on(g, os, og[0], og[1], z, q => { const cx = len * 32 / 2 + (side === 'L' ? -1 : 1); q.strokeStyle = ir; q.lineWidth = .8; q.beginPath(); q.moveTo(cx - w * .3, 0); q.lineTo(cx - w * .3, 3); q.moveTo(cx + w * .3, 0); q.lineTo(cx + w * .3, 3); q.stroke(); q.translate(cx, 3 + h / 2); board(q, os, w, h, o); });
  };
  // K.text(g, side, tx, ty, z, str, {size: 7, col, weight, align, stroke}): lettering painted straight onto a wall ('L',
  //   'R') or flat on the ground ('T'), correctly skewed. (tx, ty, z) is the CENTRE of the text.
  K.text = (g, side, tx, ty, z, str, o) => { o = o || {}; K.on(g, side, tx, ty, z, q => { q.font = (o.weight || 800) + ' ' + (o.size || 7) + 'px ' + FONT; q.textAlign = o.align || 'center'; q.textBaseline = 'middle'; if (o.stroke) { q.strokeStyle = o.stroke; q.lineWidth = o.strokeW || 2; q.strokeText(str, 0, 0); } q.fillStyle = side === 'T' ? (o.col || PAL.trim.wood) : wt(o.col || PAL.trim.wood, side); q.fillText(str, 0, 0); }); };
  // K.wallLamp(g, side, tx, ty, z): a small glowing lantern on a wall.
  K.wallLamp = (g, side, tx, ty, z) => { glow(g, side, tx, ty, z, 0, -3, 9); K.on(g, side, tx, ty, z, q => { q.fillStyle = PAL.accent.glow; q.fillRect(-1.7, -5, 3.4, 4.6); q.fillStyle = wt(PAL.trim.iron, side); q.fillRect(-2.4, -6, 4.8, 1.2); q.fillRect(-2, -.6, 4, 1); q.fillRect(-.5, -8, 1, 2); }); };
  // K.vine(g, side, tx, ty, z, {w: 14, h: 22, col, flower, seed}): ivy climbing a wall from the bottom-centre point,
  //   spreading about w wall-px wide and h high. flower: a blossom colour.
  K.vine = (g, side, tx, ty, z, o) => {
    o = o || {}; const w = o.w == null ? 14 : o.w, h = o.h == null ? 22 : o.h, rnd = K.rng(seedOf(o, tx * 9, ty * 3, 2)), c = o.col || PAL.leaf.mid;
    K.on(g, side, tx, ty, z, q => { for (let i = 0, n = w * h / 7; i < n; i++) { const f = rnd(), yy = -f * h, sp = w / 2 * (1 - f * .65) * (.5 + rnd() * .5), xx = (rnd() - .5) * 2 * sp + Math.sin(f * 5) * 2; q.fillStyle = wt(K.shade(c, (rnd() - .5) * .4), side); q.beginPath(); q.ellipse(xx, yy, 1.3 + rnd() * 1.3, 1 + rnd(), rnd() * 3, 0, 7); q.fill(); }
      if (o.flower) for (let i = 0; i < w * h / 45; i++) { const f = rnd(); q.fillStyle = wt(o.flower, side); q.beginPath(); q.arc((rnd() - .5) * w * (1 - f * .6), -f * h, 1.2, 0, 7); q.fill(); } });
  };

  // ---------------------------------------------------------------------------------------------------------------
  // EDGES: fences, hedges and low walls between two ground points (normally along tile edges).
  // ---------------------------------------------------------------------------------------------------------------
  // K.fence(g, x0, y0, x1, y1, {kind: 'picket' | 'rail' | 'iron', up: 9, col}): a fence from tile point (x0, y0) to
  //   (x1, y1). Runs along +tx are lit, runs along +ty are in shade. Draw far fences before the building, near ones after.
  K.fence = (g, x0, y0, x1, y1, o) => {
    o = o || {}; const kind = o.kind || 'picket', up = o.up == null ? (kind === 'iron' ? 11 : 9) : o.up, len = Math.hypot(x1 - x0, y1 - y0), lit = Math.abs(x1 - x0) >= Math.abs(y1 - y0);
    const base = o.col || (kind === 'iron' ? PAL.trim.iron : kind === 'rail' ? PAL.wall.wood : PAL.trim.cream), col = lit ? base : K.shade(base, -.18), dk = K.shade(col, -.26), s = shG(g);
    const at = (t, z) => [x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, z], seg = (t0, z0, t1, z1, lw, c) => K.line(g, [at(t0, z0), at(t1, z1)], c, lw);
    K.line(s, [[x0 + .05, y0, 0], [x1 + .05, y1, 0]], shC(g), 2.4);
    g.save(); g.lineCap = 'butt';
    if (kind === 'picket') { seg(0, up * .3, 1, up * .3, 1.5, dk); seg(0, up * .72, 1, up * .72, 1.5, dk); g.lineCap = 'round'; const n = Math.max(2, Math.round(len * 32 / 4.6)); for (let i = 0; i <= n; i++) { const t = i / n, big = i % 5 === 0 || i === n; seg(t, .6, t, up + (big ? 1.6 : 0), big ? 2.8 : 2.1, col); seg(t - .5 / (len * 32), 1, t - .5 / (len * 32), up, .6, K.alpha(LIGHT, .55)); } }
    else if (kind === 'rail') { const n = Math.max(1, Math.round(len / .5)); seg(0, up * .42, 1, up * .42, 1.9, col); seg(0, up * .82, 1, up * .82, 1.9, col); seg(0, up * .82 + .8, 1, up * .82 + .8, .6, K.alpha(LIGHT, .5)); g.lineCap = 'round'; for (let i = 0; i <= n; i++) { seg(i / n, .6, i / n, up, 3, dk); seg(i / n, 1, i / n, up, 1.6, col); } }
    else { seg(0, up * .88, 1, up * .88, 1.3, col); seg(0, 1.6, 1, 1.6, 1.3, col); const n = Math.max(2, Math.round(len * 32 / 3.4)); for (let i = 0; i <= n; i++) { const t = i / n, big = i % 6 === 0 || i === n; seg(t, .6, t, up + (big ? 0 : 1.4), big ? 1.9 : .9, col); if (big) { const a = at(t, up + 1.6); K.ball(g, a[0], a[1], a[2], 1.5, o.knob || PAL.trim.gold); } } }
    g.restore();
  };
  // K.hedge(g, x0, y0, x1, y1, {up: 9, thick: .2, col, flower, seed}): a clipped leafy hedge between two points on the
  //   same tile line (x0 = x1 or y0 = y1). flower: colour of blossom dots.
  K.hedge = (g, x0, y0, x1, y1, o) => {
    o = o || {}; const up = o.up == null ? 9 : o.up, th = o.thick == null ? .2 : o.thick, c = o.col || PAL.leaf.hedge, rnd = K.rng(seedOf(o, x0 * 3 + x1, y0 * 5 + y1, 4)), along = y0 === y1;
    const b = along ? { x: Math.min(x0, x1), y: y0 - th / 2, w: Math.abs(x1 - x0), h: th } : { x: x0 - th / 2, y: Math.min(y0, y1), w: th, h: Math.abs(y1 - y0) };
    K.shadow(g, { x: b.x, y: b.y, w: b.w, h: b.h, up }); K.box(g, { x: b.x, y: b.y, w: b.w, h: b.h, up, col: c });
    const dab = (px, py, pz, cc, r) => { const p = P(px, py, pz); g.fillStyle = cc; g.beginPath(); g.arc(p.x, p.y, r, 0, 7); g.fill(); }, n = (b.w + b.h) * 26;
    for (let i = 0; i < n; i++) dab(b.x + rnd() * b.w, b.y + b.h, 1.5 + rnd() * (up - 2), K.shade(c, rnd() < .5 ? .16 : -.16), 1 + rnd() * 1.3);
    for (let i = 0; i < n; i++) dab(b.x + b.w, b.y + rnd() * b.h, 1.5 + rnd() * (up - 2), K.shade(c, rnd() < .5 ? -.1 : -.34), 1 + rnd() * 1.3);
    for (let i = 0; i < n * 1.3; i++) dab(b.x + rnd() * b.w, b.y + rnd() * b.h, up + rnd() * 1.6, K.shade(c, .1 + rnd() * .26), 1.2 + rnd() * 1.6);
    if (o.flower) for (let i = 0; i < n * .3; i++) rnd() < .5 ? dab(b.x + rnd() * b.w, b.y + b.h, 2 + rnd() * (up - 3), o.flower, 1.1) : dab(b.x + rnd() * b.w, b.y + rnd() * b.h, up + 1, o.flower, 1.2);
  };
  // K.lowWall(g, x0, y0, x1, y1, {up: 8, thick: .16, col, tex: 'stone', cap}): a low garden wall with a cap stone,
  //   between two points on the same tile line.
  K.lowWall = (g, x0, y0, x1, y1, o) => {
    o = o || {}; const up = o.up == null ? 8 : o.up, th = o.thick == null ? .16 : o.thick, c = o.col || PAL.wall.stone, along = y0 === y1, e = .02;
    const b = along ? { x: Math.min(x0, x1), y: y0 - th / 2, w: Math.abs(x1 - x0), h: th } : { x: x0 - th / 2, y: Math.min(y0, y1), w: th, h: Math.abs(y1 - y0) };
    K.shadow(g, { x: b.x, y: b.y, w: b.w, h: b.h, up }); K.box(g, { x: b.x, y: b.y, w: b.w, h: b.h, up: up - 1.6, col: c, tex: o.tex == null ? 'stone' : o.tex, top: false, seed: o.seed });
    K.box(g, { x: b.x - e, y: b.y - e, w: b.w + 2 * e, h: b.h + 2 * e, z: up - 1.6, up: 1.6, col: o.cap || K.shade(c, .12), ao: false });
  };

  // ---------------------------------------------------------------------------------------------------------------
  // PROPS. Small ready-made things to dress a plot (STYLE.md asks for at least three per building). (tx, ty) is the
  // ground point they stand on; each casts its own shadow. Draw them in depth order with everything else.
  // ---------------------------------------------------------------------------------------------------------------
  // K.barrel(g, tx, ty, {s: 1, col, z}): an oak barrel with iron hoops.
  K.barrel = (g, tx, ty, o) => { o = o || {}; const s = o.s || 1, c = o.col || PAL.wall.wood; K.cyl(g, { x: tx, y: ty, r: .125 * s, r2: .11 * s, z: o.z || 0, up: 11 * s, col: c, hoops: [.22, .78], staves: 7, top: K.shade(c, -.12), shadow: !o.z }); };
  // K.crate(g, tx, ty, {s: 1, col, z}): a wooden crate. Stack them by giving the upper one z = 8.5.
  K.crate = (g, tx, ty, o) => { o = o || {}; const s = o.s || 1, d = .26 * s; K.box(g, { x: tx - d / 2, y: ty - d / 2, w: d, h: d, z: o.z || 0, up: 8.5 * s, col: o.col || PAL.wall.woodPale, tex: 'crate', topTex: 'crate', shadow: !o.z, seed: o.seed }); };
  // K.pot(g, tx, ty, {s: 1, col, plant: 'flowers' | 'bush' | 'topiary' | 'none', flower, leaf, seed}): a clay pot with a plant.
  K.pot = (g, tx, ty, o) => {
    o = o || {}; const s = o.s || 1, c = o.col || PAL.roof.terracotta, rnd = K.rng(seedOf(o, tx * 11, ty * 7, 3)), lf = o.leaf || PAL.leaf.mid, pl = o.plant || 'flowers';
    K.cyl(g, { x: tx, y: ty, r: .07 * s, r2: .1 * s, up: 6 * s, col: c, top: K.shade(PAL.ground.soilDark, -.1), shadow: true });
    if (pl === 'none') return;
    if (pl === 'topiary') { K.line(g, [[tx, ty, 6 * s], [tx, ty, 13 * s]], PAL.leaf.trunk, 1.4); K.ball(g, tx, ty, 17 * s, 5.2 * s, lf); return; }
    K.ball(g, tx, ty, 9 * s, 4.6 * s, K.shade(lf, -.12)); K.ball(g, tx - .02, ty - .02, 10.5 * s, 3.6 * s, lf);
    if (pl === 'flowers') { const fc = o.flower || PAL.accent.pink; for (let i = 0; i < 6; i++) { const a = rnd() * 7, r = rnd() * 3.6 * s, p = P(tx, ty, 10 * s); g.fillStyle = i % 3 === 2 ? PAL.accent.white : fc; g.beginPath(); g.arc(p.x + Math.cos(a) * r, p.y + Math.sin(a) * r * .8 - 1, 1.3 * s, 0, 7); g.fill(); g.fillStyle = PAL.accent.sun; g.fillRect(p.x + Math.cos(a) * r - .3, p.y + Math.sin(a) * r * .8 - 1.3, .7, .7); } }
  };
  // K.planter(g, x0, y0, x1, y1, {up: 5, thick: .16, col, flower, leaf, seed}): a long wooden flower trough between two
  //   points on the same tile line.
  K.planter = (g, x0, y0, x1, y1, o) => {
    o = o || {}; const up = o.up == null ? 5 : o.up, th = o.thick == null ? .16 : o.thick, along = y0 === y1, rnd = K.rng(seedOf(o, x0 * 3, y0 * 5, 8)), cols = o.flower ? [o.flower, PAL.accent.white] : [PAL.accent.pink, PAL.accent.sun, PAL.accent.poppy, PAL.accent.violet];
    const b = along ? { x: Math.min(x0, x1), y: y0 - th / 2, w: Math.abs(x1 - x0), h: th } : { x: x0 - th / 2, y: Math.min(y0, y1), w: th, h: Math.abs(y1 - y0) };
    K.box(g, { x: b.x, y: b.y, w: b.w, h: b.h, up, col: o.col || PAL.wall.woodDark, tex: 'siding', top: PAL.ground.soilDark, shadow: true });
    const n = Math.round((b.w + b.h) * 9);
    for (let i = 0; i < n; i++) { const px = b.x + (along ? (i + .5) / n * b.w : b.w / 2), py = b.y + (along ? b.h / 2 : (i + .5) / n * b.h); K.ball(g, px, py, up + 2 + rnd() * 1.5, 2.6 + rnd(), K.shade(o.leaf || PAL.leaf.mid, (rnd() - .5) * .3)); }
    for (let i = 0; i < n * 1.6; i++) { const p = P(b.x + rnd() * b.w, b.y + rnd() * b.h, up + 3 + rnd() * 3); g.fillStyle = cols[rnd() * cols.length | 0]; g.beginPath(); g.arc(p.x, p.y, 1.3, 0, 7); g.fill(); }
  };
  // K.sack(g, tx, ty, {s: 1, col}): a tied sack of grain or flour.
  K.sack = (g, tx, ty, o) => { o = o || {}; const s = o.s || 1, c = o.col || '#e6cf9c', p = P(tx, ty, 0); K.shadowRound(g, tx, ty, .1 * s, 8); const q = g.createLinearGradient(p.x - 5 * s, 0, p.x + 5 * s, 0); q.addColorStop(0, K.shade(c, .1)); q.addColorStop(1, K.shade(c, -.28)); g.fillStyle = q; g.beginPath(); g.moveTo(p.x - 4.6 * s, p.y + 1.5 * s); g.quadraticCurveTo(p.x - 6 * s, p.y - 6 * s, p.x - 1.6 * s, p.y - 9 * s); g.lineTo(p.x - 2.6 * s, p.y - 11.4 * s); g.lineTo(p.x + 2.6 * s, p.y - 11.4 * s); g.lineTo(p.x + 1.6 * s, p.y - 9 * s); g.quadraticCurveTo(p.x + 6 * s, p.y - 6 * s, p.x + 4.6 * s, p.y + 1.5 * s); g.quadraticCurveTo(p.x, p.y + 3.4 * s, p.x - 4.6 * s, p.y + 1.5 * s); g.fill(); g.strokeStyle = K.shade(c, -.45); g.lineWidth = 1; g.beginPath(); g.moveTo(p.x - 1.8 * s, p.y - 9 * s); g.lineTo(p.x + 1.8 * s, p.y - 9 * s); g.stroke(); };
  // K.hay(g, tx, ty, {s: 1, z}): a square straw bale.
  K.hay = (g, tx, ty, o) => { o = o || {}; const s = o.s || 1, w = .36 * s, d = .24 * s, c = PAL.roof.straw; K.box(g, { x: tx - w / 2, y: ty - d / 2, w, h: d, z: o.z || 0, up: 8 * s, col: c, tex: 'siding', board: 2.2, topTex: 'siding', shadow: !o.z, seed: o.seed }); for (const f of [.28, .72]) K.line(g, [[tx - w / 2 + w * f, ty - d / 2, (o.z || 0) + 8 * s], [tx - w / 2 + w * f, ty + d / 2, (o.z || 0) + 8 * s], [tx - w / 2 + w * f, ty + d / 2, o.z || 0]], K.shade(c, -.4), .8); };
  // K.milkCan(g, tx, ty, {s: 1, col}): a metal churn.
  K.milkCan = (g, tx, ty, o) => { o = o || {}; const s = o.s || 1, c = o.col || '#c9d3de'; K.cyl(g, { x: tx, y: ty, r: .075 * s, up: 8 * s, col: c, top: false, shadow: true, hoops: [.3], hoopCol: K.shade(c, -.3), hoopW: .8 }); K.cyl(g, { x: tx, y: ty, r: .075 * s, r2: .045 * s, z: 8 * s, up: 2.6 * s, col: c, top: false }); K.cyl(g, { x: tx, y: ty, r: .055 * s, z: 10.6 * s, up: 1.6 * s, col: K.shade(c, .1) }); };
  // K.bench(g, tx, ty, {dir: 'L' | 'R', col, len: .56}): a garden bench centred on (tx, ty), facing the left ('L') or the
  //   right ('R') side of the screen.
  K.bench = (g, tx, ty, o) => {
    o = o || {}; const L = o.dir !== 'R', len = o.len || .56, d = .18, c = o.col || PAL.wall.wood, ir = PAL.trim.iron, B = (a, b, wa, wb, z, up, col, tex) => K.box(g, L ? { x: tx + a, y: ty + b, w: wa, h: wb, z, up, col, tex, ao: false } : { x: tx + b, y: ty + a, w: wb, h: wa, z, up, col, tex, ao: false });
    K.shadow(g, L ? { x: tx - len / 2, y: ty - d / 2, w: len, h: d, up: 7 } : { x: tx - d / 2, y: ty - len / 2, w: d, h: len, up: 7 });
    B(-len / 2 + .03, -d / 2, .04, .04, 0, 5, ir); B(len / 2 - .07, -d / 2, .04, .04, 0, 5, ir);
    B(-len / 2, -d / 2, len, .035, 6.5, 6, c, 'siding'); B(-len / 2, -d / 2, len, d, 5, 1.6, c, 'none');
    B(-len / 2 + .03, d / 2 - .04, .04, .04, 0, 5, ir); B(len / 2 - .07, d / 2 - .04, .04, .04, 0, 5, ir);
  };
  // K.lampPost(g, tx, ty, {up: 34, col, glow}): an iron street lamp with a glowing lantern.
  K.lampPost = (g, tx, ty, o) => {
    o = o || {}; const up = o.up || 34, c = o.col || PAL.trim.iron, p = P(tx, ty, up); K.shadowRound(g, tx, ty, .05, 16);
    K.cyl(g, { x: tx, y: ty, r: .06, r2: .035, up: 4, col: c, top: false }); K.cyl(g, { x: tx, y: ty, r: .024, up: up - 4, z: 2, col: c, top: false, ao: false });
    K.line(g, [[tx, ty, up * .8], [tx, ty, up * .8 + 1]], K.shade(c, .2), 4);
    const f = g.fx || g, q = f.createRadialGradient(p.x, p.y - 3, 0, p.x, p.y - 3, 13); q.addColorStop(0, K.alpha(o.glow || PAL.accent.glow, .5)); q.addColorStop(1, K.alpha(o.glow || PAL.accent.glow, 0)); f.fillStyle = q; f.fillRect(p.x - 13, p.y - 16, 26, 26);
    g.fillStyle = o.glow || PAL.accent.glow; g.beginPath(); g.moveTo(p.x - 2.2, p.y); g.lineTo(p.x - 3.4, p.y - 6); g.lineTo(p.x + 3.4, p.y - 6); g.lineTo(p.x + 2.2, p.y); g.fill(); g.fillStyle = '#fff'; g.fillRect(p.x - 1, p.y - 5, 1.4, 3.6);
    g.fillStyle = c; g.fillRect(p.x - 2.8, p.y - .6, 5.6, 1.4); g.beginPath(); g.moveTo(p.x - 4.4, p.y - 6); g.lineTo(p.x, p.y - 9.6); g.lineTo(p.x + 4.4, p.y - 6); g.fill(); g.fillRect(p.x - .6, p.y - 11.4, 1.2, 2);
    g.strokeStyle = c; g.lineWidth = .7; g.beginPath(); g.moveTo(p.x - 3.4, p.y - 6); g.lineTo(p.x - 2.2, p.y); g.moveTo(p.x + 3.4, p.y - 6); g.lineTo(p.x + 2.2, p.y); g.stroke();
  };
  // K.bike(g, side, tx, ty, {col}): a bicycle standing in the plane of side 'L' (pointing along +tx) or 'R' (along -ty),
  //   with (tx, ty) under its middle. Lean it against a wall by placing it just in front of the wall plane.
  K.bike = (g, side, tx, ty, o) => {
    o = o || {}; const c = o.col || PAL.accent.poppy, ir = '#3b3550'; K.line(shG(g), side === 'L' ? [[tx - .22, ty + .03, 0], [tx + .26, ty + .03, 0]] : [[tx + .03, ty + .22, 0], [tx + .03, ty - .26, 0]], shC(g), 3);
    K.on(g, side, tx, ty, 0, q => { q.lineCap = 'round'; q.strokeStyle = ir; q.lineWidth = 1; for (const x of [-6.2, 6.2]) { q.fillStyle = 'rgba(255,255,255,.28)'; q.beginPath(); q.arc(x, -4.4, 4.2, 0, 7); q.fill(); q.stroke(); } q.strokeStyle = K.alpha('#ffffff', .5); q.lineWidth = .4; for (const x of [-6.2, 6.2]) for (let k = 0; k < 4; k++) { q.beginPath(); q.moveTo(x - Math.cos(k * .8) * 3.6, -4.4 - Math.sin(k * .8) * 3.6); q.lineTo(x + Math.cos(k * .8) * 3.6, -4.4 + Math.sin(k * .8) * 3.6); q.stroke(); }
      q.strokeStyle = c; q.lineWidth = 1.4; q.beginPath(); q.moveTo(-6.2, -4.4); q.lineTo(-2.6, -9.6); q.lineTo(3.6, -9.6); q.lineTo(-.4, -4.4); q.lineTo(-6.2, -4.4); q.moveTo(-.4, -4.4); q.lineTo(-2.6, -9.6); q.moveTo(6.2, -4.4); q.lineTo(3.4, -11.6); q.stroke();
      q.strokeStyle = ir; q.lineWidth = 1.5; q.beginPath(); q.moveTo(-4.6, -10.6); q.lineTo(-1, -10.6); q.moveTo(2, -12.2); q.lineTo(4.8, -11.4); q.stroke(); q.fillStyle = '#b98a54'; q.fillRect(2.2, -15.4, 4.6, 3); });
  };
  // K.signPost(g, tx, ty, {text, up: 16, w: 16, h: 7, side: 'L', ...K.sign options}): a small board on a wooden stake.
  K.signPost = (g, tx, ty, o) => { o = o || {}; const up = o.up || 16; K.shadowRound(g, tx, ty, .05, 10); K.line(g, [[tx, ty, 0], [tx, ty, up]], PAL.wall.woodDark, 2.2); K.sign(g, o.side || 'L', tx, ty, up - (o.h || 7) + 1, Object.assign({ w: 16, h: 7 }, o)); };

  // ---------------------------------------------------------------------------------------------------------------
  // PLANTS (simple ones, for demonstration and for dressing sprites; the land artist draws the forest).
  // ---------------------------------------------------------------------------------------------------------------
  function canopy(g, cx, cy, R, c, rnd, fruit) {
    const dk = K.shade(c, -.28), md = c, lt = K.shade(c, .2), hl = K.shade(c, .42), blobs = [];
    for (let i = 0; i < 7; i++) { const a = i / 7 * 6.283 + rnd() * .5; blobs.push([Math.cos(a) * R * .52, Math.sin(a) * R * .4, R * (.5 + rnd() * .14)]); }
    const lay = (col, dx, dy, k) => { g.fillStyle = col; g.beginPath(); g.arc(cx + dx, cy + dy, R * .72 * k, 0, 7); g.fill(); for (const b of blobs) { g.beginPath(); g.arc(cx + b[0] + dx, cy + b[1] + dy, b[2] * k, 0, 7); g.fill(); } };
    lay(dk, 0, 0, 1); lay(md, -R * .07, -R * .09, .9);
    g.save(); g.beginPath(); g.arc(cx, cy, R * 1.5, 0, 7); g.clip(); g.fillStyle = lt; for (const b of blobs) if (b[0] < R * .2 && b[1] < R * .12) { g.beginPath(); g.arc(cx + b[0] - R * .12, cy + b[1] - R * .14, b[2] * .62, 0, 7); g.fill(); } g.beginPath(); g.arc(cx - R * .18, cy - R * .3, R * .46, 0, 7); g.fill(); g.restore();
    for (let i = 0; i < R * 1.1; i++) { const a = rnd() * 6.283, r = Math.sqrt(rnd()) * R * .95, x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r * .85, up = (x - cx) + (y - cy) < 0; g.strokeStyle = up ? hl : K.alpha(DARK, .2); g.lineWidth = 1.1; g.beginPath(); g.arc(x, y, 1.8, PI * 1.05, PI * 1.75); g.stroke(); }
    if (fruit) for (let i = 0; i < 7; i++) { const a = rnd() * 6.283, r = Math.sqrt(rnd()) * R * .8, x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r * .8; g.fillStyle = K.shade(fruit, -.25); g.beginPath(); g.arc(x + .4, y + .5, 2, 0, 7); g.fill(); g.fillStyle = fruit; g.beginPath(); g.arc(x, y, 1.9, 0, 7); g.fill(); g.fillStyle = 'rgba(255,255,255,.7)'; g.fillRect(x - 1, y - 1.1, .8, .8); }
  }
  // K.tree(g, tx, ty, {kind: 'round' | 'apple' | 'pine' | 'poplar' | 'blossom', s: 1, col, fruit, seed}): a tree rooted at (tx, ty).
  K.tree = (g, tx, ty, o) => {
    o = o || {}; const s = o.s || 1, kind = o.kind || 'round', rnd = K.rng(seedOf(o, tx * 13, ty * 29, 1)), p = P(tx, ty, 0), tk = PAL.leaf.trunk;
    K.shadowRound(g, tx, ty, (kind === 'pine' || kind === 'poplar' ? .2 : .3) * s, 30 * s);
    const trunk = (h, w) => { const q = g.createLinearGradient(p.x - w, 0, p.x + w, 0); q.addColorStop(0, K.shade(tk, .14)); q.addColorStop(1, K.shade(tk, -.3)); g.fillStyle = q; g.beginPath(); g.moveTo(p.x - w * 1.5, p.y + 1); g.quadraticCurveTo(p.x - w * .8, p.y - 2, p.x - w * .7, p.y - h); g.lineTo(p.x + w * .7, p.y - h); g.quadraticCurveTo(p.x + w * .8, p.y - 2, p.x + w * 1.5, p.y + 1); g.quadraticCurveTo(p.x, p.y + 2.4, p.x - w * 1.5, p.y + 1); g.fill(); };
    if (kind === 'pine') { const c = o.col || PAL.leaf.pine; trunk(9 * s, 2.2 * s); for (let i = 0; i < 4; i++) { const z = (6 + i * 9) * s, r = (.3 - i * .06) * s; const pp = P(tx, ty, z); g.fillStyle = K.shade(c, -.4); g.beginPath(); g.ellipse(pp.x, pp.y, r * RX, r * RX / 2, 0, 0, 7); g.fill(); K.cone(g, { x: tx, y: ty, r, z: z + 1, up: (17 - i * 1.5) * s, col: K.shade(c, i * .05) }); } return; }
    if (kind === 'poplar') { const c = o.col || PAL.leaf.dark, cy = p.y - 30 * s; trunk(10 * s, 2 * s); g.save(); g.translate(p.x, cy); g.scale(.55, 1.25); canopy(g, 0, 0, 17 * s, c, rnd); g.restore(); return; }
    const c = o.col || (kind === 'blossom' ? PAL.leaf.blossom : kind === 'apple' ? PAL.leaf.mid : PAL.leaf.dark);
    trunk(17 * s, 2.8 * s); g.strokeStyle = K.shade(tk, -.2); g.lineWidth = 1.8 * s; g.beginPath(); g.moveTo(p.x, p.y - 12 * s); g.lineTo(p.x - 6 * s, p.y - 20 * s); g.moveTo(p.x, p.y - 13 * s); g.lineTo(p.x + 6 * s, p.y - 19 * s); g.stroke();
    canopy(g, p.x, p.y - 31 * s, 17 * s, c, rnd, kind === 'apple' ? (o.fruit || PAL.accent.poppy) : kind === 'blossom' ? PAL.accent.white : o.fruit);
  };
  // K.bush(g, tx, ty, {r: 7, col, flower, seed}): a round shrub r px across; flower: colour of blossom dots.
  K.bush = (g, tx, ty, o) => { o = o || {}; const r = o.r || 7, rnd = K.rng(seedOf(o, tx * 17, ty * 23, 2)), p = P(tx, ty, 0); K.shadowRound(g, tx, ty, r / 34, r); g.save(); g.translate(p.x, p.y - r * .62); g.scale(1, .8); canopy(g, 0, 0, r, o.col || PAL.leaf.mid, rnd, o.flower); g.restore(); };
  // K.flowers(g, tx, ty, {n: 6, r: .2, cols, seed}): a scatter of small flowers with leaves on the ground around (tx, ty).
  K.flowers = (g, tx, ty, o) => { o = o || {}; const rnd = K.rng(seedOf(o, tx * 19, ty * 31, 6)), cols = o.cols || [PAL.accent.pink, PAL.accent.sun, PAL.accent.white, PAL.accent.violet], r = o.r || .2, a = [];
    for (let i = 0, n = o.n || 6; i < n; i++) a.push([tx + (rnd() - .5) * 2 * r, ty + (rnd() - .5) * 2 * r, cols[rnd() * cols.length | 0]]); a.sort((u, v) => u[0] + u[1] - v[0] - v[1]);
    for (const f of a) { const p = P(f[0], f[1], 0); g.strokeStyle = PAL.leaf.dark; g.lineWidth = 1; g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(p.x, p.y - 4); g.moveTo(p.x, p.y - 1); g.lineTo(p.x - 2, p.y - 2.4); g.moveTo(p.x, p.y - 1.4); g.lineTo(p.x + 2, p.y - 2.8); g.stroke(); g.fillStyle = f[2]; for (let k = 0; k < 5; k++) { g.beginPath(); g.arc(p.x + Math.cos(k * 1.257) * 1.3, p.y - 5 + Math.sin(k * 1.257) * 1.3, 1.05, 0, 7); g.fill(); } g.fillStyle = f[2] === PAL.accent.sun ? PAL.accent.orange : PAL.accent.sun; g.beginPath(); g.arc(p.x, p.y - 5, .9, 0, 7); g.fill(); } };
  // K.tuft(g, tx, ty, {col, s}): a few blades of grass.
  K.tuft = (g, tx, ty, o) => { o = o || {}; const p = P(tx, ty, 0), s = o.s || 1; g.strokeStyle = o.col || PAL.ground.grassDark; g.lineWidth = 1.1; g.lineCap = 'round'; g.beginPath(); for (const [dx, h] of [[-2.4, 3.4], [-.6, 5], [1.2, 4], [2.8, 2.6]]) { g.moveTo(p.x + dx * s, p.y); g.quadraticCurveTo(p.x + dx * s, p.y - h * s * .6, p.x + dx * 1.5 * s, p.y - h * s); } g.stroke(); };

  // ---------------------------------------------------------------------------------------------------------------
  // MOVING THINGS (call from ART[type].dyn each frame; t is the time in seconds).
  // ---------------------------------------------------------------------------------------------------------------
  // K.smoke(g, tx, ty, z, t, {n: 5, col, rise: 26, drift: 9, r: 3.2}): soft puffs rising from a chimney top and drifting right.
  K.smoke = (g, tx, ty, z, t, o) => { o = o || {}; const n = o.n || 5, p = P(tx, ty, z), c = o.col || '#ffffff'; for (let i = 0; i < n; i++) { const f = ((t * .28 + i / n) % 1 + 1) % 1, x = p.x + f * f * (o.drift == null ? 9 : o.drift) + Math.sin(f * 7 + i * 2.1) * 1.8, y = p.y - f * (o.rise || 26); g.fillStyle = K.alpha(c, .62 * (1 - f) * Math.min(1, f * 6)); g.beginPath(); g.arc(x, y, (o.r || 3.2) * (.55 + f * 1.1), 0, 7); g.fill(); } };
  // K.flag(g, tx, ty, z, t, {w: 13, h: 8, col, col2, pole: 0}): a rippling flag flying to the right from the point
  //   (tx, ty, z), which is the TOP of its pole. pole: px of pole to draw below that point (0 = none).
  K.flag = (g, tx, ty, z, t, o) => { o = o || {}; const w = o.w || 13, h = o.h || 8, p = P(tx, ty, z), c = o.col || PAL.accent.poppy, N = 6;
    if (o.pole) { g.strokeStyle = PAL.trim.wood; g.lineWidth = 1.5; g.beginPath(); g.moveTo(p.x, p.y + o.pole); g.lineTo(p.x, p.y - 1); g.stroke(); g.fillStyle = PAL.trim.gold; g.beginPath(); g.arc(p.x, p.y - 1.6, 1.5, 0, 7); g.fill(); }
    const wy = i => Math.sin(t * 5 - i * 1.1) * 2.4 * i / N + i * .3;
    for (let i = 0; i < N; i++) { const x0 = p.x + i * w / N, x1 = x0 + w / N + .4, a = wy(i), b = wy(i + 1); g.fillStyle = K.shade(o.col2 && i >= N / 2 ? o.col2 : c, Math.sin(t * 5 - i * 1.1) * .12); g.beginPath(); g.moveTo(x0, p.y + a); g.lineTo(x1, p.y + b); g.lineTo(x1, p.y + b + h); g.lineTo(x0, p.y + a + h); g.fill(); } };
  // K.sway(t, seed, amp): a gentle wind value in -amp..amp, for leaning crops, washing lines and treetops.
  K.sway = (t, seed, amp) => (Math.sin(t * 1.7 + (seed || 0) * 1.3) * .6 + Math.sin(t * 2.9 + (seed || 0) * .7) * .4) * (amp == null ? 1 : amp);

  // ---------------------------------------------------------------------------------------------------------------
  // DRAWN ICONS for bubbles, the HUD, the buttons and the panels: goods, tools, animals and townsfolk, in the map's
  // palette, lit from the upper left, with the same darkened-silhouette outline as a sprite. Each is drawn in a box
  // of 32 x 32 units centred on (0, 0) (x right, y down) and cached as a 96 px picture.
  //   K.ICONS            the names
  //   K.iconCanvas(name) -> a 96 x 96 canvas, or null if there is no such icon
  //   K.iconURL(name)    -> the same as a data URL (for <img> and CSS)
  //   K.icon(g, key, x, y, size) draws one centred on (x, y); key is a name, or an emoji listed in K.EMO (which
  //                      maps emoji to names, and to which the game adds its goods), or any other emoji (drawn as text).
  // ---------------------------------------------------------------------------------------------------------------
  const IK = {}, sh = K.shade;
  const E = (g, x, y, rx, ry, c, rot) => { g.fillStyle = c; g.beginPath(); g.ellipse(x, y, rx, ry, rot || 0, 0, 7); g.fill(); };
  const PG = (g, p, c) => { g.fillStyle = c; g.beginPath(); for (let i = 0; i < p.length; i += 2) i ? g.lineTo(p[i], p[i + 1]) : g.moveTo(p[i], p[i + 1]); g.closePath(); g.fill(); };
  const LN = (g, p, c, w) => { g.strokeStyle = c; g.lineWidth = w; g.lineCap = g.lineJoin = 'round'; g.beginPath(); for (let i = 0; i < p.length; i += 2) i ? g.lineTo(p[i], p[i + 1]) : g.moveTo(p[i], p[i + 1]); g.stroke(); };
  const RR = (g, x, y, w, h, r, c) => { g.fillStyle = c; rr(g, x, y, w, h, r); g.fill(); };
  const BALL = (g, x, y, rx, ry, c) => { E(g, x, y, rx, ry, sh(c, -.26)); E(g, x - rx * .09, y - ry * .11, rx * .88, ry * .86, c); E(g, x - rx * .4, y - ry * .44, rx * .25, ry * .17, sh(c, .55), -.6); };
  const LEAF = (g, x, y, l, a, c) => { g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = c; g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(l * .5, -l * .42, l, 0); g.quadraticCurveTo(l * .5, l * .42, 0, 0); g.fill(); g.restore(); };
  const CLIP = (g, path, fn) => { g.save(); path(); g.clip(); fn(); g.restore(); };
  const starPath = (g, x, y, R, r) => { g.beginPath(); for (let i = 0; i < 10; i++) { const a = -PI / 2 + i * PI / 5, q = i & 1 ? r : R; g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } g.closePath(); };
  const GRN = '#6fbf3d', GRD = '#4f9f3c', RED = '#ee3b32', CRM = '#fffdf5', EYE = '#3b2a2a';

  // ---- crops ----
  IK.wheat = g => { const st = '#c9952e', gr = '#f5c545';
    for (const [a, l] of [[-.66, 17], [.66, 17], [0, 23]]) { g.save(); g.translate(0, 13.5); g.rotate(a); LN(g, [0, 0, 0, -l], st, 1.7);
      for (let i = 0; i < 4; i++) { const y = -l + 2.5 + i * 4; E(g, -2.4, y + 1, 2.1, 3.2, sh(gr, -.2), -.5); E(g, 2.4, y + 1, 2.1, 3.2, gr, .5); E(g, 2, y + .1, .7, 1.5, sh(gr, .5), .5); }
      E(g, 0, -l - .6, 2, 3.4, gr); E(g, -.5, -l - 1.2, .7, 1.6, sh(gr, .5)); LN(g, [0, -l - 3.4, 0, -l - 6.4], st, .9); g.restore(); }
    RR(g, -3.6, 5.2, 7.2, 3, 1.3, '#e4572e'); RR(g, -3.6, 5.2, 7.2, 1.2, .6, '#ff8a6a'); };
  IK.corn = g => { const y = '#ffd23f'; g.save(); g.rotate(.5);
    E(g, 0, -2.5, 6.4, 11.6, sh(y, -.28)); E(g, -.6, -3, 5.6, 10.9, y);
    g.fillStyle = sh(y, -.2); for (let r = 0; r < 7; r++) for (let c = -1; c <= 1; c++) g.fillRect(c * 3.3 - .9 + (r & 1 ? .9 : -.3), -11.6 + r * 2.9, 1.8, 1.4);
    E(g, -2.6, -8, 1.2, 3.6, sh(y, .55), -.15);
    g.fillStyle = sh(GRN, -.22); g.beginPath(); g.moveTo(0, 13.5); g.quadraticCurveTo(10.5, 9, 7.6, -5); g.quadraticCurveTo(4.6, 4, 0, 5.5); g.fill();
    g.fillStyle = GRN; g.beginPath(); g.moveTo(0, 13.5); g.quadraticCurveTo(-10.5, 9, -7.6, -5); g.quadraticCurveTo(-4.6, 4, 0, 5.5); g.fill();
    g.fillStyle = sh(GRN, .22); g.beginPath(); g.moveTo(-3.6, 12.5); g.quadraticCurveTo(0, 1, 3.6, 12.5); g.quadraticCurveTo(0, 15, -3.6, 12.5); g.fill(); g.restore(); };
  IK.carrot = g => { const o = '#ff8a2a'; g.save(); g.translate(1, 1); g.rotate(.72);
    LEAF(g, 0, -7, 9.5, -1.57 - .55, GRD); LEAF(g, 0, -7, 9.5, -1.57 + .55, GRD); LEAF(g, 0, -7, 10.5, -1.57, '#8fd14f');
    g.fillStyle = sh(o, -.24); g.beginPath(); g.moveTo(-5.4, -7); g.quadraticCurveTo(0, -10.4, 5.4, -7); g.quadraticCurveTo(4.4, 6, 0, 14.5); g.quadraticCurveTo(-4.4, 6, -5.4, -7); g.fill();
    g.fillStyle = o; g.beginPath(); g.moveTo(-5.4, -7); g.quadraticCurveTo(-1.4, -10, 2.6, -8); g.quadraticCurveTo(2.2, 5, 0, 13.4); g.quadraticCurveTo(-4.4, 6, -5.4, -7); g.fill();
    LN(g, [-3.8, -3, -.8, -2.6], sh(o, -.32), 1); LN(g, [-.4, 2, 2.6, 2.4], sh(o, -.4), 1); LN(g, [-2.4, 6.2, -.3, 6.5], sh(o, -.32), 1); E(g, -2.9, -5.6, .9, 2.4, sh(o, .5)); g.restore(); };
  IK.strawberry = g => { const r = '#f0354b', body = () => { g.beginPath(); g.moveTo(0, 13.5); g.bezierCurveTo(-13, 5, -13.5, -8, -5, -9); g.bezierCurveTo(-2, -9.5, 2, -9.5, 5, -9); g.bezierCurveTo(13.5, -8, 13, 5, 0, 13.5); };
    g.fillStyle = sh(r, -.26); body(); g.fill();
    CLIP(g, body, () => { E(g, -1.6, -1.2, 9.8, 12.4, r); E(g, -5.2, -4.4, 2.4, 3.8, sh(r, .4), .4); for (const [x, y] of [[-5, .5], [0, -2.5], [5, .5], [-2.8, 5], [2.8, 5], [0, 9.5], [-7.5, -4], [7.5, -4]]) { E(g, x, y, .9, 1.2, '#ffe08a'); } });
    [-2.75, -2.15, -1.57, -1, -.4].forEach((a, i) => LEAF(g, 0, -8.6, 7.6, a, i & 1 ? '#7dc845' : GRD)); LN(g, [0, -9, 1.2, -13.4], GRD, 1.8); };
  IK.tomato = g => { BALL(g, 0, 2, 12.4, 11.4, RED); g.save(); g.translate(0, -7); g.scale(1, .62); for (let i = 0; i < 5; i++) LEAF(g, 0, 0, 7.4, i * 1.2566 + .32, i & 1 ? '#5fae38' : GRD); g.restore(); LN(g, [0, -7.4, 1.4, -12.4], GRD, 2); };
  IK.potato = g => { const c = '#cfa063'; g.save(); g.rotate(-.3); E(g, .6, .8, 13.2, 9.2, sh(c, -.3)); E(g, -4, -.2, 9, 8.6, sh(c, -.3)); E(g, -.4, -.5, 12.2, 8.2, c); E(g, -4.6, -1.4, 7.9, 7.3, c);
    E(g, -5.4, -4.4, 4.2, 1.8, sh(c, .38), -.3); for (const [x, y] of [[2, -2.5], [6.5, 1.6], [-2.6, 3.2], [-7.6, .6], [1, 4.6]]) E(g, x, y, 1.2, .8, sh(c, -.4), .3); g.restore(); };
  IK.pumpkin = g => { const o = '#f6891f'; E(g, 0, 3, 13.4, 10.2, sh(o, -.3)); E(g, -6.9, 2.4, 6, 9.4, sh(o, -.06)); E(g, 6.9, 2.6, 6, 9.2, sh(o, -.17)); E(g, 0, 2.3, 6.2, 10.1, sh(o, .04));
    E(g, -2.2, -1.5, 1.5, 4.4, sh(o, .45)); E(g, -9, -.5, 1.1, 3.4, sh(o, .3)); PG(g, [-1.9, -6.6, 1.9, -6.6, 3.6, -12.6, .4, -12.8], '#5d8f38'); PG(g, [-1.9, -6.6, -.3, -6.6, 1.4, -12.7, .4, -12.8], '#7fb74f'); };

  // ---- animals (also the badge on a bowl of their feed) ----
  IK.chicken = g => { for (const [x, y, q] of [[-3.4, -9.4, 3.2], [1, -11, 3.7], [5.2, -8.8, 3]]) E(g, x, y, q, q, RED); PG(g, [8, .4, 15.4, 3.4, 8, 6.6], '#ff9a3c'); PG(g, [8, 3.4, 15.4, 3.4, 8, 6.6], sh('#ff9a3c', -.2)); E(g, 7.6, 9, 2.2, 3.2, RED);
    BALL(g, -.6, 2.2, 10.6, 10.6, CRM); E(g, 3.2, -.4, 1.8, 2.1, EYE); E(g, 3.8, -1.1, .65, .65, '#fff'); E(g, -1.6, 5, 2.6, 1.7, 'rgba(255,120,120,.4)'); };
  IK.cow = g => { const b = '#7a4e35', p = '#ffb2b9'; E(g, -6.4, -10.4, 1.7, 3.2, '#efe2c4', -.5); E(g, 6.4, -10.4, 1.7, 3.2, '#e2d3b2', .5); E(g, -11.2, -4.4, 4.2, 2.5, b, -.35); E(g, 11.2, -4.4, 4.2, 2.5, sh(CRM, -.2), .35);
    BALL(g, 0, -1.2, 9.8, 10.6, CRM); CLIP(g, () => { g.beginPath(); g.ellipse(0, -1.2, 9.8, 10.6, 0, 0, 7); }, () => { E(g, -6.4, -6, 5.6, 6.6, b, .3); E(g, 8, 1, 3, 4, b); });
    E(g, 0, 7.4, 8.6, 5.6, sh(p, -.2)); E(g, -.5, 7, 7.9, 5, p); E(g, -3, 7.4, 1.1, 1.6, sh(p, -.5)); E(g, 3, 7.4, 1.1, 1.6, sh(p, -.5)); E(g, -4, -2, 1.5, 1.9, EYE); E(g, 4, -2, 1.5, 1.9, EYE); E(g, -3.6, -2.6, .55, .55, '#fff'); E(g, 4.4, -2.6, .55, .55, '#fff'); };
  IK.sheep = g => { const w = '#fff8e6', f = '#5a4648'; for (let i = 0; i < 8; i++) { const a = i * .7854; E(g, Math.cos(a) * 7.8 + .5, -1.4 + Math.sin(a) * 7.2 + .6, 5.5, 5.5, sh(w, -.2)); }
    for (let i = 0; i < 8; i++) { const a = i * .7854; E(g, Math.cos(a) * 7.6 - .3, -1.9 + Math.sin(a) * 7, 4.9, 4.9, w); } E(g, 0, -1.6, 8, 8, w);
    E(g, -8.8, 1.4, 3.6, 2, f, .55); E(g, 8.8, 1.4, 3.6, 2, sh(f, -.15), -.55); E(g, 0, 4, 6.2, 7.4, sh(f, -.2)); E(g, -.5, 3.5, 5.6, 6.8, f); E(g, 0, -4.4, 4.6, 3.3, w); E(g, -3.4, -5, 2.6, 2.4, w); E(g, 3.4, -5, 2.6, 2.4, w);
    E(g, -2.5, 2.4, 1.4, 1.6, '#fff'); E(g, 2.5, 2.4, 1.4, 1.6, '#fff'); E(g, -2.3, 2.6, .7, .8, '#241a1c'); E(g, 2.7, 2.6, .7, .8, '#241a1c'); E(g, 0, 7.4, 1.4, .9, '#ffb2b9'); };
  IK.bee = g => { const y = '#ffd23f', d = '#4a3424'; E(g, -2.6, -7.4, 5.8, 4.2, '#cfeeff', -.5); E(g, 4.6, -8.2, 5.8, 4.2, '#e9f8ff', .4); PG(g, [10.4, 1.4, 14.6, 3.2, 10.4, 5], d);
    CLIP(g, () => { g.beginPath(); g.ellipse(1.4, 3.2, 10.4, 8, 0, 0, 7); }, () => { g.fillStyle = sh(y, -.24); g.fillRect(-12, -6, 26, 20); E(g, .6, 2.2, 9.6, 7.2, y); g.fillStyle = d; g.fillRect(-1.6, -6, 3.4, 20); g.fillRect(5, -6, 3.4, 20); E(g, -2, -1.6, 4, 1.6, sh(y, .5), -.3); });
    E(g, -7.8, 3, 5.2, 5.6, d); E(g, -9.2, 1.8, 1.5, 1.7, '#fff'); E(g, -9.4, 2.1, .7, .8, '#241a1c'); LN(g, [-9, -2.2, -11, -6.4], d, 1); LN(g, [-6.4, -2.4, -6, -7], d, 1); };

  // ---- animal goods and feed ----
  const bowl = (g, grain, fleck, col) => { E(g, -1.5, -2, 10, 6.4, sh(grain, -.24)); E(g, -2, -2.8, 9.2, 5.6, grain); const r = K.rng(grain.charCodeAt(2) + 3); g.fillStyle = fleck; for (let i = 0; i < 11; i++) g.fillRect(-9 + r() * 14, -6.8 + r() * 4.6, 1.5, 1.2); E(g, -5, -5.4, 2.6, 1.1, sh(grain, .45), -.3);
    g.fillStyle = sh(col, -.24); g.beginPath(); g.moveTo(-13.6, -1); g.lineTo(10.6, -1); g.quadraticCurveTo(9.6, 10.6, 3, 10.6); g.lineTo(-6, 10.6); g.quadraticCurveTo(-12.6, 10.6, -13.6, -1); g.fill();
    g.fillStyle = col; g.beginPath(); g.moveTo(-13.6, -1); g.lineTo(5.6, -1); g.quadraticCurveTo(5, 9, -1, 9.4); g.lineTo(-6, 9.6); g.quadraticCurveTo(-12.2, 9.6, -13.6, -1); g.fill(); RR(g, -14.6, -2.7, 26.2, 3.3, 1.6, sh(col, .3)); RR(g, -11, 1.6, 1.6, 5, .8, sh(col, .35)); };
  const badge = (g, name) => { g.save(); g.translate(8.2, 7.2); E(g, 0, 0, 8.2, 8.2, '#fff8e6'); g.scale(.46, .46); IK[name](g); g.restore(); };
  IK.feed = g => { g.save(); g.translate(1.5, -1); bowl(g, '#f2c14b', '#c9952e', '#e4572e'); g.restore(); };
  IK.chickfeed = g => { bowl(g, '#f2c14b', '#c9952e', '#4d9de0'); badge(g, 'chicken'); };
  IK.cowfeed = g => { bowl(g, '#9fce4d', '#ff8a2a', '#e4572e'); badge(g, 'cow'); };
  IK.sheepfeed = g => { bowl(g, '#d8b06a', '#6fbf3d', '#3ba55d'); badge(g, 'sheep'); };
  const eggShape = (g, x, y, s, rot, c) => { g.save(); g.translate(x, y); g.rotate(rot); g.scale(s, s); const p = () => { g.beginPath(); g.moveTo(0, -12); g.bezierCurveTo(7.4, -12, 10, 0, 10, 3.6); g.bezierCurveTo(10, 9.4, 5.4, 12, 0, 12); g.bezierCurveTo(-5.4, 12, -10, 9.4, -10, 3.6); g.bezierCurveTo(-10, 0, -7.4, -12, 0, -12); };
    g.fillStyle = sh(c, -.24); p(); g.fill(); CLIP(g, p, () => { E(g, -1.4, -1.6, 9, 12, c); E(g, -4, -4.6, 2.3, 3.8, sh(c, .6), .35); }); g.restore(); };
  IK.egg = g => { eggShape(g, 5.4, 1.6, .8, .32, '#e9ad74'); eggShape(g, -3.2, .6, 1, -.14, '#fff3dc'); };
  IK.milk = g => { const body = () => { g.beginPath(); g.moveTo(-3.6, -11.6); g.lineTo(3.6, -11.6); g.lineTo(3.6, -7); g.quadraticCurveTo(8.4, -4.4, 8.4, 1); g.lineTo(8.4, 10.4); g.quadraticCurveTo(8.4, 13.6, 5.2, 13.6); g.lineTo(-5.2, 13.6); g.quadraticCurveTo(-8.4, 13.6, -8.4, 10.4); g.lineTo(-8.4, 1); g.quadraticCurveTo(-8.4, -4.4, -3.6, -7); g.closePath(); };
    g.fillStyle = '#bfe3f5'; body(); g.fill(); CLIP(g, body, () => { g.fillStyle = CRM; g.fillRect(-9, -4.6, 18, 19); g.fillStyle = sh(CRM, -.16); g.fillRect(4, -4.6, 5, 19); g.fillStyle = '#4db8ff'; g.fillRect(-9, 1.4, 18, 7); g.fillStyle = sh('#4db8ff', -.2); g.fillRect(4, 1.4, 5, 7); E(g, -1, 4.9, 2.3, 2.3, '#fff'); RR(g, -6.2, -4, 1.7, 15, .8, 'rgba(255,255,255,.75)'); });
    RR(g, -4.8, -14.4, 9.6, 3.8, 1.4, '#ff5a4d'); RR(g, -4.8, -14.4, 9.6, 1.5, .7, '#ff8f80'); };
  IK.wool = g => { const c = '#ff7fb0'; LN(g, [6, 8, 11, 9.6, 13, 12.6, 9, 13.8, 4.6, 12.6], c, 2); BALL(g, -1, -.6, 11.8, 11.8, c);
    CLIP(g, () => { g.beginPath(); g.arc(-1, -.6, 11.8, 0, 7); }, () => { g.lineCap = 'round'; for (let i = 0; i < 5; i++) { g.strokeStyle = sh(c, i & 1 ? .26 : -.2); g.lineWidth = 1.3; g.beginPath(); g.moveTo(-14, -9 + i * 4.6); g.quadraticCurveTo(-1, -15 + i * 5.4, 12, -3 + i * 4.4); g.stroke(); }
      for (let i = 0; i < 4; i++) { g.strokeStyle = sh(c, i & 1 ? -.24 : .2); g.lineWidth = 1.2; g.beginPath(); g.moveTo(-10 + i * 5, -13); g.quadraticCurveTo(-4 + i * 5.6, 0, -11 + i * 6, 12); g.stroke(); } }); };
  IK.honey = g => { const a = '#f6a623', l = '#e4572e'; RR(g, -9.4, -6.4, 18.8, 19.8, 4.8, sh(a, -.28)); RR(g, -9.4, -6.4, 15.8, 19, 4.8, a); RR(g, -6.9, -3, 2.1, 11.6, 1, sh(a, .55)); RR(g, -3.6, .2, 10.4, 8, 1.6, '#fff8e6');
    g.fillStyle = a; g.beginPath(); for (let i = 0; i < 6; i++) { const q = i * 1.0472 + .5236; g.lineTo(1.6 + Math.cos(q) * 2.9, 4.2 + Math.sin(q) * 2.9); } g.fill();
    RR(g, -7.4, -8.8, 14.8, 3.4, 1, sh(a, -.12)); RR(g, -8.6, -13.4, 17.2, 5.6, 2, l); RR(g, -8.6, -13.4, 17.2, 2.1, 1, sh(l, .3)); };

  // ---- baked and cooked ----
  IK.bread = g => { const c = '#dc923f', p = () => { g.beginPath(); g.moveTo(-13.4, 6); g.bezierCurveTo(-15.6, -4, -9, -9.6, 0, -9.6); g.bezierCurveTo(9, -9.6, 15.6, -4, 13.4, 6); g.quadraticCurveTo(13.2, 9.4, 10, 9.4); g.lineTo(-10, 9.4); g.quadraticCurveTo(-13.2, 9.4, -13.4, 6); };
    g.fillStyle = sh(c, -.26); p(); g.fill(); CLIP(g, p, () => { E(g, -1.6, -1.6, 13.6, 9.6, c); E(g, -5, -5.6, 5.6, 1.9, sh(c, .34), -.25); g.fillStyle = sh(c, -.4); g.fillRect(-14, 6.6, 28, 3); });
    for (const x of [-6.4, -.4, 5.6]) { LN(g, [x - 1.4, 1.6, x + 2.2, -5], sh(c, -.3), 3.1); LN(g, [x - 1.3, 1.2, x + 2, -4.6], '#f8dca0', 1.9); } };
  IK.cookie = g => { const c = '#dfa85e'; E(g, .5, .8, 12.7, 12.7, sh(c, -.3)); E(g, -.6, -.7, 11.7, 11.7, c); E(g, -4.6, -6.4, 4.4, 2, sh(c, .32), -.5);
    for (const [x, y, r] of [[-5, -2.6, 2.3], [3.4, -6, 1.9], [5.4, 2.6, 2.4], [-1.8, 5.6, 2.1], [-7.4, 4, 1.5], [.4, -.6, 1.8], [7.6, -3, 1.3]]) { E(g, x + .3, y + .3, r, r, '#4f2c1b'); E(g, x, y, r * .86, r * .86, '#6f3f25'); E(g, x - r * .3, y - r * .3, r * .3, r * .3, '#a66b40'); }
    g.save(); g.globalCompositeOperation = 'destination-out'; E(g, 11.4, -10, 5.8, 5.8, '#000'); E(g, 13.5, -3.4, 2.6, 2.6, '#000'); g.restore(); };
  IK.cake = g => { const sp = '#f8d99c', fr = '#ff9fc0'; E(g, 0, 11, 14.6, 3.2, '#d5e3ee'); E(g, 0, 10.4, 14.6, 2.9, '#f2f8fc');
    CLIP(g, () => { rr(g, -11.6, -4, 23.2, 15, 3.4); }, () => { g.fillStyle = sp; g.fillRect(-12, -4, 24, 16); g.fillStyle = '#f0354b'; g.fillRect(-12, 4.2, 24, 2); g.fillStyle = '#fff3d6'; g.fillRect(-12, 3, 24, 1.2); g.fillStyle = 'rgba(120,60,40,.16)'; g.fillRect(5, -4, 7, 16); });
    E(g, 0, -3.6, 11.6, 4.4, sh(fr, -.1)); for (const [x, l] of [[-9.4, 4.6], [-5, 6.6], [-.4, 4], [4.4, 7], [8.8, 5]]) RR(g, x - 1.9, -3.6, 3.8, l, 1.9, fr); E(g, 0, -4.4, 11.6, 4.2, fr); E(g, -3.6, -5.4, 5, 1.3, sh(fr, .5), -.08);
    BALL(g, .6, -8.6, 3.3, 3.6, '#f0354b'); LEAF(g, .6, -11.8, 3.6, -.4, GRD); LEAF(g, .6, -11.8, 3.4, -2.6, GRN); };
  IK.pancakes = g => { const c = '#e9a94f', sy = '#b5611c'; E(g, 0, 10.6, 14.6, 3.5, '#d5e3ee'); E(g, 0, 9.9, 14.6, 3.2, '#f2f8fc');
    for (let i = 0; i < 3; i++) { const y = 7 - i * 4.7; E(g, 0, y + 1.9, 11.6, 4.1, sh(c, -.34)); E(g, 0, y, 11.6, 4.1, sh(c, i === 2 ? .1 : -.04)); }
    E(g, -.4, -2.6, 8.8, 2.8, sy); RR(g, 5.6, -2.6, 2.9, 8, 1.4, sy); RR(g, -8.6, -2.8, 2.5, 5, 1.2, sy); E(g, -3.6, -3.4, 2.6, .7, '#e08a3a');
    PG(g, [-2.9, -3.6, 2.4, -3.2, 3.4, -5.4, -1.9, -5.8], '#ffe27a'); PG(g, [-1.9, -5.8, 3.4, -5.4, 3.4, -6.7, -1.9, -7.1], '#fff6c0'); PG(g, [-2.9, -3.6, -1.9, -5.8, -1.9, -7.1, -2.9, -4.9], '#f6c94a'); };
  IK.pie = g => { const cr = '#e3aa5c', f = '#f6891f'; PG(g, [-13, -1, 13, -1, 9.6, 9.6, -9.6, 9.6], '#9aa7ba'); PG(g, [-13, -1, 3, -1, 2, 9.6, -9.6, 9.6], '#bcc7d6');
    E(g, 0, -1.4, 13.8, 6.2, sh(cr, -.2)); E(g, 0, -1.8, 11, 4.5, f); CLIP(g, () => { g.beginPath(); g.ellipse(0, -1.8, 11, 4.5, 0, 0, 7); }, () => { for (let x = -16; x < 18; x += 5.6) { LN(g, [x, -8, x + 8, 4], sh(cr, -.14), 2.6); LN(g, [x + 8, -8, x, 4], cr, 2.6); } });
    for (let i = 0; i < 14; i++) { const a = i * .4488; E(g, Math.cos(a) * 12.4, -1.6 + Math.sin(a) * 5.3, 2.1, 1.6, Math.sin(a) < -.2 || Math.cos(a) < -.5 ? sh(cr, .14) : cr); } };
  IK.butter = g => { const y = '#ffd95a'; E(g, 0, 9.6, 14.4, 3.8, '#c9d9e6'); E(g, 0, 8.6, 14.4, 3.5, '#f2f8fc'); PG(g, [-10.4, -4.4, 4, -7.6, 11.4, -3.4, -3, .2], sh(y, .4)); PG(g, [-10.4, -4.4, -3, .2, -3, 8.6, -10.4, 4.2], y); PG(g, [-3, .2, 11.4, -3.4, 11.4, 5, -3, 8.6], sh(y, -.2));
    LN(g, [4.6, -1.6, 4.6, 6.6], sh(y, -.4), .9); LN(g, [-7.6, -4.4, 1, -6.2], '#fffbe0', 1.1); };
  IK.cheese = g => { const y = '#ffc93c'; PG(g, [-12.6, -1.4, 5.4, -9.6, 12.6, -3.4], sh(y, .36)); PG(g, [-12.6, -1.4, 12.6, -3.4, 12.6, 7.4, -12.6, 9.4], y); PG(g, [12.6, -3.4, 12.6, 7.4, 9, 7.7, 9, -3.1], sh(y, -.12));
    for (const [x, yy, r] of [[-3.4, 3.4, 2.5], [4.6, 1.4, 1.9], [7.6, 5.4, 1.3], [-8.6, 5.6, 1.5], [.6, 6.6, 1]]) { E(g, x, yy, r, r, sh(y, -.34)); E(g, x + r * .25, yy + r * .25, r * .7, r * .7, sh(y, -.2)); } E(g, 4, -5.6, 2.1, .9, sh(y, .05), -.3); };
  IK.icecream = g => { const co = '#e6b060', sc = '#ff9fc0'; PG(g, [-6.8, 1, 6.8, 1, 0, 14.6], sh(co, -.2)); PG(g, [-6.8, 1, 2.4, 1, 0, 14.6], co); LN(g, [-3.6, 2, 1.6, 8.6], sh(co, -.3), .8); LN(g, [3.6, 2, -1.6, 8.6], sh(co, -.3), .8); LN(g, [.4, 2, 3.4, 6], sh(co, -.3), .8);
    BALL(g, 0, -4.6, 9, 8.4, sc); for (const x of [-6.4, -2.2, 2.2, 6.4]) E(g, x, 1.2, 2.5, 2.1, x > 0 ? sh(sc, -.14) : sc);
    for (const [x, y, c, a] of [[-4, -3, '#4db8ff', .5], [2.6, -7.6, '#ffd23f', -.6], [4.6, -1.6, '#fffdf5', .9], [-1, -.4, '#9b6bdf', -.2]]) { g.save(); g.translate(x, y); g.rotate(a); RR(g, -1.4, -.5, 2.8, 1.1, .5, c); g.restore(); } BALL(g, 1.6, -13, 2.7, 2.7, RED); };
  IK.popcorn = g => { for (const [x, y, r] of [[-6.6, -6, 4.3], [0, -9.4, 4.8], [6.6, -6, 4.3], [-3, -3.6, 4.1], [3.6, -3.4, 4.1], [-9, -2, 3.1], [9, -2.2, 3]]) { E(g, x + .5, y + .6, r, r, '#e8c874'); E(g, x - .2, y - .2, r * .86, r * .86, '#fff8d6'); E(g, x - r * .3, y - r * .35, r * .3, r * .22, '#ffffff'); }
    const p = () => { g.beginPath(); g.moveTo(-10, -2); g.lineTo(10, -2); g.lineTo(7.4, 13.6); g.lineTo(-7.4, 13.6); g.closePath(); }; g.fillStyle = CRM; p(); g.fill();
    CLIP(g, p, () => { g.fillStyle = RED; for (let x = -10.4; x < 10; x += 6.9) g.fillRect(x, -2, 3.5, 16); g.fillStyle = 'rgba(60,20,60,.16)'; g.fillRect(4.6, -2, 6, 16); }); RR(g, -10.8, -3.4, 21.6, 2.8, 1.2, '#fff8e6'); };
  IK.salad = g => { for (const [x, y, r, c] of [[-7.4, -3, 5.6, GRN], [0, -6, 6.2, '#8fd14f'], [7.4, -3, 5.6, '#5fae38'], [-3, -1.6, 5, '#a9df57'], [4, -1, 4.8, '#7dc845']]) { E(g, x + .4, y + .5, r, r * .9, sh(c, -.22)); E(g, x, y, r * .9, r * .8, c); }
    for (const [x, y, r] of [[-5.4, -4, 2.8], [6, -5, 2.5]]) { E(g, x, y, r, r, sh(RED, -.15)); E(g, x - .2, y - .2, r * .8, r * .8, '#ff6a55'); E(g, x - .2, y - .2, r * .3, r * .3, '#ffd9a0'); } RR(g, -1.6, -8, 4.4, 1.9, .9, '#ff8a2a'); RR(g, 1, -2.4, 4, 1.8, .9, '#ff8a2a');
    const c = '#4d9de0'; g.fillStyle = sh(c, -.22); g.beginPath(); g.moveTo(-13.6, 0); g.lineTo(13.6, 0); g.bezierCurveTo(13, 9.6, 7, 13, 0, 13); g.bezierCurveTo(-7, 13, -13, 9.6, -13.6, 0); g.fill();
    g.fillStyle = c; g.beginPath(); g.moveTo(-13.6, 0); g.lineTo(7, 0); g.bezierCurveTo(6.6, 8.6, 3, 11.6, -2, 12); g.bezierCurveTo(-8, 12, -13, 9, -13.6, 0); g.fill(); RR(g, -14.4, -1.5, 28.8, 3.1, 1.5, sh(c, .36)); };
  IK.fries = g => { const y = '#ffd23f'; [[-7.4, -9.6, -.16], [-3.8, -13, -.06], [0, -11.4, 0], [3.8, -13.6, .07], [7.4, -9.2, .17], [-5.6, -8, -.1], [5.6, -8.6, .12]].forEach(([x, t, a], i) => { g.save(); g.translate(x, 4); g.rotate(a); RR(g, -1.7, t - 4, 3.4, 14, .9, i & 1 ? y : sh(y, -.16)); RR(g, -1.7, t - 4, 1.2, 14, .6, sh(y, .4)); g.restore(); });
    PG(g, [-10, -3, -7, 1, 7, 1, 10, -3, 7.6, 13.6, -7.6, 13.6], sh(RED, -.2)); PG(g, [-10, -3, -7, 1, 3, 1, 2.4, 13.6, -7.6, 13.6], RED); E(g, -.6, 7.4, 3.2, 3.2, y); E(g, -.6, 7.4, 1.6, 1.6, RED); };
  IK.burger = g => { const b = '#e8a750'; RR(g, -12.2, 7.4, 24.4, 6.4, 3.2, sh(b, -.2)); RR(g, -12.2, 7.4, 24.4, 3, 1.5, b); RR(g, -13, 2.8, 26, 5.4, 2.7, '#5c3320'); RR(g, -13, 2.8, 26, 2.2, 1.1, '#7b4a2c');
    PG(g, [-13, .6, 13, .6, 13, 2.8, 8.6, 2.8, 5.6, 6.6, 2.6, 2.8, -13, 2.8], '#ffc93c'); RR(g, -12, -1.9, 24, 2.9, 1.4, RED); for (let x = -11.4; x <= 11.4; x += 4.56) E(g, x, -2.6, 3, 2, x > 3 ? '#5fae38' : '#8fd14f');
    const p = () => { g.beginPath(); g.moveTo(-12.8, -3.4); g.bezierCurveTo(-12.8, -16, 12.8, -16, 12.8, -3.4); g.closePath(); }; g.fillStyle = sh(b, -.22); p(); g.fill(); CLIP(g, p, () => { E(g, -1.6, -6, 12, 9.4, b); E(g, -5.4, -10.4, 4.6, 1.6, sh(b, .4), -.3); });
    for (const [x, y, a] of [[-5, -7.6, .4], [0, -10.6, -.3], [5, -8, .5], [-1, -6, -.5], [8, -5.4, .2]]) E(g, x, y, 1.3, .75, '#fff3d0', a); };
  IK.pizza = g => { const c = '#ffcf4a', cr = '#d9903d'; PG(g, [-12, -8, 12, -8, 0, 14.6], c); PG(g, [4, -8, 12, -8, 0, 14.6], sh(c, -.13)); RR(g, -13.6, -12.6, 27.2, 6.4, 3.2, sh(cr, -.2)); RR(g, -13.6, -12.6, 27.2, 3.6, 1.8, cr); RR(g, -10.6, -11.8, 12, 1.4, .7, sh(cr, .4));
    for (const [x, y, r] of [[-4.8, -2.4, 3.1], [4.2, -3, 2.6], [.4, 4.6, 2.6]]) { E(g, x, y, r, r, sh('#d8433c', -.22)); E(g, x - .3, y - .3, r * .82, r * .82, '#e2483e'); E(g, x - r * .3, y - r * .3, r * .22, r * .22, '#ff8f80'); }
    for (const [x, y, a] of [[-1, -5, .4], [6.6, -5.6, -.5], [-2, 1.6, -.3], [2.6, .6, .8], [.2, 9.4, .2]]) { g.save(); g.translate(x, y); g.rotate(a); RR(g, -1.3, -.6, 2.6, 1.2, .5, '#4f9f3c'); g.restore(); } };

  // ---- knitted ----
  const sock = (g, x, y, rot, c, s2) => { g.save(); g.translate(x, y); g.rotate(rot); const p = () => { g.beginPath(); g.moveTo(-3.8, -11); g.lineTo(3.8, -11); g.lineTo(3.8, 1); g.quadraticCurveTo(11, 2.4, 11, 7); g.quadraticCurveTo(11, 11.4, 6, 11.4); g.lineTo(0, 11.4); g.quadraticCurveTo(-3.8, 11, -3.8, 6); g.closePath(); };
    g.fillStyle = c; p(); g.fill(); CLIP(g, p, () => { g.fillStyle = s2; g.fillRect(-4, -5.6, 8, 2.1); g.fillRect(-4, -1.6, 8, 2.1); E(g, 9.6, 8.6, 3.5, 3.9, s2); E(g, -2.6, 9.6, 3, 3.1, s2); g.fillStyle = CRM; g.fillRect(-4, -11, 8, 3.5); g.fillStyle = 'rgba(40,20,70,.16)'; g.fillRect(1.6, -11, 3, 13); g.fillRect(-4, 8.6, 16, 3); }); g.restore(); };
  IK.socks = g => { sock(g, 3.6, 1.6, .16, '#3fa7f0', '#ffd23f'); sock(g, -5.4, -.4, -.12, '#4db8ff', '#ffd23f'); };
  IK.scarf = g => { const c = '#e4572e', s2 = '#ffd23f'; const end = (x, y, a, l, col) => { g.save(); g.translate(x, y); g.rotate(a); RR(g, -3.5, 0, 7, l, 1.2, col); g.fillStyle = s2; g.fillRect(-3.5, l - 5.4, 7, 2.1); g.fillStyle = col; for (let k = 0; k < 4; k++) g.fillRect(-3.3 + k * 1.84, l, 1.1, 2.6); g.restore(); };
    end(4.4, -3, -.24, 11.6, sh(c, -.2)); E(g, 0, -4.6, 12, 6.9, sh(c, -.24)); E(g, -.4, -5.6, 11.4, 6, c); E(g, 0, -6.6, 6.6, 2.6, sh(c, -.5)); E(g, 0, -6, 6.2, 2, '#7a2a1c');
    for (const [x, y, a] of [[-9, -5, 1.2], [-5.4, -1.4, .5], [6.4, -1.6, -.5], [9.6, -5, -1.2]]) { g.save(); g.translate(x, y); g.rotate(a); RR(g, -2.2, -.8, 4.4, 1.7, .5, s2); g.restore(); } E(g, -4.6, -9.6, 3.6, 1, sh(c, .4), -.2); end(-4.4, -2, .14, 14.4, c); };
  const mitt = (g, x, y, rot, c, flip) => { g.save(); g.translate(x, y); g.rotate(rot); g.scale(flip, 1); E(g, 6.6, -.6, 3, 4.8, sh(c, -.16), .5); RR(g, -5.8, -10.4, 11.6, 17, 5.4, sh(c, -.2)); RR(g, -5.8, -10.4, 10, 16.4, 5, c); E(g, -2.6, -6.6, 1.6, 3, sh(c, .4), .2);
    g.fillStyle = '#fff'; starPath(g, -.4, -1.4, 2.6, 1.1); g.fill(); RR(g, -6.4, 5, 12.8, 6, 1.7, sh(CRM, -.12)); RR(g, -6.4, 5, 10.6, 6, 1.7, CRM); g.fillStyle = 'rgba(120,90,140,.28)'; for (let k = 0; k < 4; k++) g.fillRect(-4.2 + k * 2.9, 5.6, .9, 4.8); g.restore(); };
  IK.gloves = g => { mitt(g, 5.6, 1, .22, '#8a5cd0', 1); mitt(g, -5.6, 0, -.2, '#9b6bdf', -1); };

  // ---- the HUD, the buttons and the panels ----
  IK.coin = g => { const c = '#f8b62c'; E(g, .7, 1.4, 12.4, 12.4, sh(c, -.42)); E(g, 0, 0, 12.4, 12.4, c); E(g, 0, 0, 9.5, 9.5, sh(c, -.2)); E(g, -.5, -.6, 8.8, 8.8, sh(c, .2));
    const d = sh(c, -.26); E(g, -1.9, 1.2, 3.3, 3.9, d); E(g, 1.9, 1.2, 3.3, 3.9, d); LEAF(g, .2, -2.6, 4.2, -.8, d); E(g, -6.4, -7.2, 3.2, 1.3, '#fff7cf', -.72); };
  IK.house = g => { const w = '#fff0cc', r = '#e2603a'; RR(g, 5.2, -12.6, 3.8, 8, .6, '#cf6a4b'); RR(g, 4.6, -13.6, 5, 2, .6, '#e2dccd'); RR(g, -9.4, -2, 18.8, 15, 1.4, w); g.fillStyle = sh(w, -.16); g.fillRect(4.4, -2, 5, 14.4); g.fillStyle = 'rgba(60,30,70,.2)'; g.fillRect(-9.4, -2, 18.8, 2.4);
    PG(g, [-14, -.4, 0, -13.6, 14, -.4, 11, 1.6, 0, -8.6, -11, 1.6], sh(r, -.22)); PG(g, [-14, -.4, 0, -13.6, 14, -.4], r); PG(g, [-14, -.4, 0, -13.6, 0, -10.4, -10.4, -.4], sh(r, .2));
    RR(g, -3.2, 3.6, 6.4, 9.4, 1.2, '#2e86c9'); E(g, 1.6, 8.6, .7, .7, '#f6c453'); RR(g, 4.6, 2.6, 3.9, 4.3, .6, '#bfeaff'); RR(g, -8.4, 2.6, 3.9, 4.3, .6, '#bfeaff'); };
  IK.crate = g => { const w = '#dca560'; RR(g, -12.4, -10.6, 24.8, 22.2, 2.6, sh(w, -.34)); RR(g, -10.4, -8.6, 20.8, 18.2, 1, w); g.fillStyle = sh(w, -.2); g.fillRect(-10.4, -2.9, 20.8, 1.1); g.fillRect(-10.4, 3.3, 20.8, 1.1); g.fillStyle = sh(w, .3); g.fillRect(-10.4, -8.6, 20.8, 1.3);
    LN(g, [-8.6, -6.8, 8.6, 7.8], sh(w, -.34), 3.9); LN(g, [-8.6, -7.4, 8.6, 7.2], sh(w, .12), 2.3); for (const [x, y] of [[-11.3, -9.5], [11.3, -9.5], [-11.3, 10.5], [11.3, 10.5]]) E(g, x, y, .8, .8, '#f3d9a8'); };
  IK.hammer = g => { const w = '#cf9156', s = '#8f9aad'; g.save(); g.translate(1, 1.5); g.rotate(.76); RR(g, -2.2, -6, 4.6, 21.6, 2.1, sh(w, -.22)); RR(g, -2.2, -6, 2.9, 21.6, 1.4, w); RR(g, -2.7, 8.6, 5.6, 7.4, 2.2, '#e4572e'); RR(g, -2.7, 8.6, 2.2, 7.4, 1.1, '#ff8a6a');
    RR(g, -10, -13, 20, 8, 1.8, sh(s, -.26)); RR(g, -10, -13, 20, 4.6, 1.6, s); RR(g, -8.6, -12.4, 15, 1.4, .7, '#d7deea'); RR(g, -12.4, -14, 4.6, 10, 1.3, sh(s, -.34)); RR(g, -12.4, -14, 4.6, 4, 1.3, sh(s, -.08)); g.restore(); };
  IK.clipboard = g => { const b = '#b9783f'; RR(g, -10.8, -11.6, 21.6, 25.6, 2.8, sh(b, -.24)); RR(g, -10.8, -11.6, 20, 24.6, 2.6, b); RR(g, -8.4, -8.6, 16.8, 20.4, 1.2, CRM); g.fillStyle = 'rgba(60,30,70,.12)'; g.fillRect(-8.4, -8.6, 16.8, 2.6);
    RR(g, -5.4, -14.2, 10.8, 6, 2, '#8f9aad'); RR(g, -5.4, -14.2, 10.8, 2.4, 1.2, '#c5cddb'); E(g, 0, -12, 1.3, 1.3, '#4f5a70');
    [-3.4, 1.6, 6.6].forEach((y, i) => { RR(g, -6.8, y - 1.7, 3.4, 3.4, .8, i < 2 ? '#5cc04a' : '#e0d5bd'); if (i < 2) LN(g, [-6, y, -5.2, y + .8, -4, y - .9], '#fff', .9); RR(g, -1.9, y - 1, i === 1 ? 6 : 8.6, 2, 1, '#cfc2a6'); }); };
  IK.barn = g => { const r = '#d8433c', t = '#fff8e6'; PG(g, [-11, 13.4, -11, -1, -7.6, -8.6, 0, -13.2, 7.6, -8.6, 11, -1, 11, 13.4], r); PG(g, [3, 13.4, 3, -11.4, 7.6, -8.6, 11, -1, 11, 13.4], sh(r, -.16)); g.fillStyle = sh(r, -.3); g.fillRect(-11, 11.4, 22, 2);
    LN(g, [-12.6, -.6, -8.5, -9.4, 0, -14.4, 8.5, -9.4, 12.6, -.6], '#6b4630', 2.9); LN(g, [-12.4, -1.2, -8.4, -9.8, 0, -14.8], '#9a6a48', 1.1);
    RR(g, -5.8, 1.6, 11.6, 11.8, .9, t); RR(g, -4.4, 3, 8.8, 10.4, .4, sh(r, -.1)); LN(g, [-4.2, 3.2, 4.2, 13], t, 1.5); LN(g, [4.2, 3.2, -4.2, 13], t, 1.5); E(g, 0, -6, 3, 3, t); E(g, 0, -6, 1.8, 1.8, '#4f2c1b'); };
  IK.move = g => { const c = '#2e86c9', arrows = col => { for (let i = 0; i < 4; i++) { g.save(); g.rotate(i * PI / 2); g.fillStyle = col; g.fillRect(-2.1, -9.4, 4.2, 9.4); PG(g, [-6.2, -7.8, 0, -14.6, 6.2, -7.8], col); g.restore(); } E(g, 0, 0, 3.4, 3.4, col); };
    g.save(); g.translate(.6, 1); arrows(sh(c, -.34)); g.restore(); arrows(c); LN(g, [-1, -9, -1, -1.4, -9, -1.2], sh(c, .42), 1.1); LN(g, [-3.6, -8.8, -.6, -12.2], sh(c, .42), 1.1); LN(g, [-9.4, -3.6, -12.4, -.8], sh(c, .42), 1.1); };
  IK.menu = g => { const c = '#7a5236'; for (let i = 0; i < 3; i++) { RR(g, -11, -9.8 + i * 7.6, 22, 4.8, 2.4, sh(c, -.28)); RR(g, -11, -10.4 + i * 7.6, 22, 4.4, 2.2, c); RR(g, -9, -9.8 + i * 7.6, 12, 1.1, .5, sh(c, .34)); } };
  IK.star = g => { const c = '#ffc21f'; g.lineJoin = 'round'; g.fillStyle = g.strokeStyle = sh(c, -.34); g.lineWidth = 2.4; starPath(g, .5, 1.7, 12.4, 5.9); g.fill(); g.stroke(); g.fillStyle = g.strokeStyle = c; g.lineWidth = 2; starPath(g, 0, .5, 12, 5.7); g.fill(); g.stroke(); g.fillStyle = '#ffe98f'; starPath(g, -1.2, -.8, 6.6, 3); g.fill(); };
  IK.target = g => { E(g, -.4, 2, 12.4, 12.4, sh(RED, -.26)); E(g, -1, 1.2, 11.8, 11.8, RED); E(g, -1, 1.2, 8.5, 8.5, CRM); E(g, -1, 1.2, 5.2, 5.2, RED); E(g, -1, 1.2, 2, 2, CRM);
    LN(g, [-1, 1.2, 9.6, -9.6], '#6b4630', 1.9); PG(g, [7, -10.6, 9.4, -14.4, 13.6, -13.8, 12, -9.6, 14.2, -6.6, 10.4, -7.4], '#4db8ff'); PG(g, [-1.4, 1.6, 1.6, .6, .2, -1.4], '#8f9aad'); };
  IK.trophy = g => { const c = '#f8b62c'; g.lineWidth = 2.5; g.strokeStyle = sh(c, -.2); g.beginPath(); g.arc(-8.6, -6.6, 4.4, 0, 7); g.stroke(); g.beginPath(); g.arc(8.6, -6.6, 4.4, 0, 7); g.stroke();
    const p = () => { g.beginPath(); g.moveTo(-8.8, -12.6); g.lineTo(8.8, -12.6); g.bezierCurveTo(8.8, -2, 5.4, 2.2, 0, 2.2); g.bezierCurveTo(-5.4, 2.2, -8.8, -2, -8.8, -12.6); }; g.fillStyle = c; p(); g.fill(); CLIP(g, p, () => { g.fillStyle = sh(c, -.24); g.fillRect(3.4, -13, 6, 16); RR(g, -6.4, -11, 2.1, 8, 1, sh(c, .55)); });
    g.fillStyle = '#fff3b0'; starPath(g, 0, -6, 3.4, 1.5); g.fill(); RR(g, -1.8, 1.6, 3.6, 5.6, 0, sh(c, -.26)); RR(g, -6.6, 6.6, 13.2, 3.4, 1, c); RR(g, -8.8, 9.4, 17.6, 4.2, 1.2, '#8b5a34'); RR(g, -8.8, 9.4, 17.6, 1.5, .7, '#a8743f'); };
  IK.tick = g => { const c = '#5cc04a'; E(g, .5, .9, 12.6, 12.6, sh(c, -.34)); E(g, -.4, -.5, 11.8, 11.8, c); E(g, -4.4, -6.6, 4.6, 2, sh(c, .36), -.5); LN(g, [-5.6, .9, -1.6, 5.1, 6.4, -4.1], 'rgba(40,90,40,.5)', 4.4); LN(g, [-6, .3, -1.8, 4.5, 6.2, -4.7], '#fff', 3.6); };
  IK.clock = g => { E(g, .4, .8, 12.4, 12.4, '#4f2c1b'); E(g, 0, 0, 12.2, 12.2, '#8b5a34'); E(g, 0, 0, 9.6, 9.6, sh(CRM, -.12)); E(g, -.5, -.5, 9, 9, CRM); for (let i = 0; i < 4; i++) E(g, Math.cos(i * PI / 2) * 7.2, Math.sin(i * PI / 2) * 7.2, .9, .9, '#8b5a34'); LN(g, [0, 0, 0, -6], '#4a2b22', 1.8); LN(g, [0, 0, 4.4, 2.4], '#e4572e', 1.6); E(g, 0, 0, 1.3, 1.3, '#4a2b22'); };
  IK.trash = g => { const c = '#8f9aad'; PG(g, [-8.8, -6, 8.8, -6, 7.2, 13.4, -7.2, 13.4], sh(c, -.22)); PG(g, [-8.8, -6, 3.4, -6, 2.8, 13.4, -7.2, 13.4], c); for (const x of [-4.2, 0, 4.2]) RR(g, x - .8, -3, 1.6, 13.4, .8, sh(c, -.4)); RR(g, -10.8, -9.6, 21.6, 3.9, 1.6, sh(c, -.1)); RR(g, -10.8, -9.6, 21.6, 1.6, .8, '#d7deea'); RR(g, -3.4, -12.8, 6.8, 3.6, 1.4, sh(c, -.3)); };
  IK.pick = g => { const w = '#cf9156', s = '#8f9aad'; g.save(); g.rotate(.74); RR(g, -2, -8, 4.2, 22.6, 2, sh(w, -.22)); RR(g, -2, -8, 2.6, 22.6, 1.3, w);
    g.fillStyle = sh(s, -.28); g.beginPath(); g.moveTo(-14, -4.4); g.quadraticCurveTo(0, -16.4, 14, -4.4); g.quadraticCurveTo(0, -8.8, -14, -4.4); g.fill(); g.fillStyle = s; g.beginPath(); g.moveTo(-14, -4.4); g.quadraticCurveTo(0, -16.4, 14, -4.4); g.quadraticCurveTo(0, -11.6, -14, -4.4); g.fill(); RR(g, -3.2, -12.6, 6.4, 5, 1.4, sh(s, -.36)); g.restore(); };
  IK.puzzle = g => { const c = '#9b6bdf'; RR(g, -9.6, -5.6, 17.6, 17.6, 2.6, sh(c, -.28)); E(g, 9.8, 3.4, 3.8, 3.8, sh(c, -.28)); RR(g, -9.6, -5.6, 16.2, 16.2, 2.6, c); E(g, -1.6, -8.4, 3.8, 3.8, c); E(g, 9, 2.8, 3.4, 3.4, c); E(g, -2.6, -9.6, 1.6, 1, sh(c, .5), -.4); E(g, -5.4, -1.6, 2.9, 1.3, sh(c, .45), -.6);
    g.save(); g.globalCompositeOperation = 'destination-out'; E(g, -9.9, 3, 3, 3, '#000'); g.restore(); };

  // ---- townsfolk (the customers) ----
  function face(g, o) { const sk = o.skin, h = o.hair, hat = o.hat;
    if (hat === 'space') { E(g, 0, 1, 14.4, 14.4, '#c9d3df'); E(g, -.5, .4, 13.8, 13.8, '#eef2f7'); E(g, 0, 1, 11.9, 12.1, '#8fd0f2'); }
    if (o.style === 'long') { E(g, 0, 1.6, 12, 12.4, sh(h, -.2)); RR(g, -11.8, 1, 23.6, 12.6, 5, sh(h, -.2)); }
    if (o.style === 'bun') { E(g, 0, -11.4, 4.8, 4.4, sh(h, -.12)); E(g, -.6, -12, 3.6, 3.2, h); }
    if (hat !== 'space') { E(g, -9.7, 2.2, 2.2, 2.9, sh(sk, -.14)); E(g, 9.7, 2.2, 2.2, 2.9, sh(sk, -.24)); }
    const R = hat === 'space' ? .88 : 1; g.save(); g.scale(R, R); E(g, 0, 1.6, 9.9, 10.5, sh(sk, -.22)); E(g, -.7, 1, 9.1, 9.8, sk);
    if (o.style !== 'bald') { g.fillStyle = h; g.beginPath(); g.moveTo(-10, 1.4); g.bezierCurveTo(-11.4, -12.6, 11.4, -12.6, 10, 1.4); g.bezierCurveTo(7.4, -4.4, -2.6, -6.4, -10, 1.4); g.fill(); E(g, -3.6, -8, 3.6, 1.3, sh(h, .34), -.3); }
    else { E(g, -9, -.6, 2.6, 3.9, h); E(g, 9, -.6, 2.6, 3.9, sh(h, -.14)); E(g, -3.4, -6, 2.6, 1, sh(sk, .4), -.4); }
    if (o.beard) { g.fillStyle = o.beard; g.beginPath(); g.moveTo(-9.4, 2.6); g.bezierCurveTo(-9.4, 15.6, 9.4, 15.6, 9.4, 2.6); g.bezierCurveTo(6, 8.4, -6, 8.4, -9.4, 2.6); g.fill(); }
    E(g, -3.6, 2, 1.3, 1.7, EYE); E(g, 3.6, 2, 1.3, 1.7, EYE); E(g, -3.2, 1.5, .45, .45, '#fff'); E(g, 4, 1.5, .45, .45, '#fff'); E(g, -6.2, 5.4, 2.1, 1.3, 'rgba(255,100,100,.42)'); E(g, 6.2, 5.4, 2.1, 1.3, 'rgba(255,100,100,.42)');
    g.strokeStyle = o.beard ? '#fff3e0' : '#8a3a2a'; g.lineWidth = 1.3; g.lineCap = 'round'; g.beginPath(); g.arc(0, o.tache ? 6.4 : 5.2, 2.9, .4, PI - .4); g.stroke();
    if (o.tache) { E(g, -2.6, 6.2, 3.1, 1.5, o.tache, .28); E(g, 2.6, 6.2, 3.1, 1.5, o.tache, -.28); }
    if (o.glasses) { g.strokeStyle = '#3d4a5c'; g.lineWidth = 1; for (const x of [-3.7, 3.7]) { g.beginPath(); g.arc(x, 2, 2.9, 0, 7); g.stroke(); } g.beginPath(); g.moveTo(-.8, 2); g.lineTo(.8, 2); g.stroke(); }
    g.restore();
    if (hat === 'straw') { const c = '#e8c25a'; E(g, 0, -5.6, 14.4, 3.7, sh(c, -.2)); E(g, 0, -6.2, 14.4, 3.4, c); E(g, 0, -9.4, 8.2, 5.4, sh(c, .12)); RR(g, -7.9, -8.8, 15.8, 2.3, 1, '#e4572e'); }
    else if (hat === 'chef') { for (const [x, y, r] of [[-5.4, -10.4, 4.3], [5.4, -10.4, 4.3], [0, -11.6, 4.8]]) { E(g, x + .3, y + .3, r, r, '#d9dfe8'); E(g, x - .2, y - .2, r * .9, r * .9, '#ffffff'); } RR(g, -7.8, -8.6, 15.6, 5, 1, '#e9edf3'); RR(g, -7.8, -8.6, 15.6, 2, 1, '#ffffff'); }
    else if (hat === 'bandana') { const c = '#e4572e'; g.fillStyle = c; g.beginPath(); g.moveTo(-10, .4); g.bezierCurveTo(-11, -9.6, 11, -9.6, 10, .4); g.bezierCurveTo(6, -5.6, -6, -5.6, -10, .4); g.fill(); E(g, 10.6, -1.6, 2.2, 2.8, sh(c, -.2), .4); for (const x of [-5, 0, 5]) E(g, x, -5.4, .8, .8, '#fff'); }
    else if (hat === 'nurse') { RR(g, -6.6, -13.2, 13.2, 6.6, 2.2, '#e9edf3'); RR(g, -6.6, -13.2, 13.2, 5.4, 2.2, '#ffffff'); RR(g, -.9, -12.4, 1.8, 4.4, 0, RED); RR(g, -2.2, -11.1, 4.4, 1.8, 0, RED); }
    else if (hat === 'beret') { const c = '#9b6bdf'; E(g, 1.4, -9.2, 10.6, 5, sh(c, -.22), -.16); E(g, 1, -9.8, 10, 4.4, c, -.16); E(g, 2.6, -14.2, 1.3, 1.3, sh(c, -.2)); E(g, -2.6, -11, 3, 1, sh(c, .4), -.3); }
    else if (hat === 'helmet') { const c = '#d8433c'; g.fillStyle = c; g.beginPath(); g.arc(0, -3.4, 10.8, PI, 0); g.fill(); g.fillStyle = sh(c, -.2); g.beginPath(); g.arc(0, -3.4, 10.8, -1.1, 0); g.lineTo(0, -3.4); g.fill(); RR(g, -13, -4.8, 26, 3.2, 1.6, sh(c, -.24)); RR(g, -1.4, -14.6, 2.8, 10, 1.2, sh(c, .2)); PG(g, [-2.9, -10.4, 2.9, -10.4, 2.9, -6.8, 0, -4.8, -2.9, -6.8], '#f6c453'); }
    else if (hat === 'star') { g.fillStyle = '#ffd23f'; starPath(g, 6.8, -7.4, 3.6, 1.6); g.fill(); }
    else if (hat === 'space') { g.strokeStyle = 'rgba(255,255,255,.8)'; g.lineWidth = 1.6; g.lineCap = 'round'; g.beginPath(); g.arc(0, 1, 10, -2.7, -1.9); g.stroke(); RR(g, -3, 12.6, 6, 2.4, 1, '#e4572e'); }
  }
  [{ skin: '#f3c9a0', hair: '#8b4a2a', style: 'long', hat: 'straw' }, { skin: '#e8b48a', hair: '#3b2a2a', style: 'short', hat: 'chef', tache: '#3b2a2a' }, { skin: '#f0c8a8', hair: '#d6d6e2', style: 'bun', glasses: 1 },
   { skin: '#c98d62', hair: '#2a1a1a', style: 'short', glasses: 1 }, { skin: '#a9714b', hair: '#2a1a1a', style: 'bun', hat: 'bandana' }, { skin: '#f3c9a0', hair: '#c9662b', style: 'short', beard: '#c9662b' },
   { skin: '#f6d3b3', hair: '#f2c14b', style: 'long', hat: 'nurse' }, { skin: '#e8b48a', hair: '#c9c9d6', style: 'bald', tache: '#c9c9d6' }, { skin: '#d9a57c', hair: '#5a2a4a', style: 'long', hat: 'beret' },
   { skin: '#c98d62', hair: '#2a1a1a', style: 'short', hat: 'helmet' }, { skin: '#f0c8a8', hair: '#ff7fb0', style: 'long', hat: 'star' }, { skin: '#f3c9a0', hair: '#8b5a34', style: 'short', hat: 'space' }
  ].forEach((o, i) => { IK['face' + i] = g => face(g, o); });

  K.ICONS = Object.keys(IK);
  K.EMO = { '🪙': 'coin', '🏠': 'house', '📦': 'crate', '🔨': 'hammer', '📋': 'clipboard', '⭐': 'star', '🎯': 'target', '🏆': 'trophy', '✅': 'tick', '⏱': 'clock', '🗑': 'trash', '⛏️': 'pick', '⛏': 'pick', '🧩': 'puzzle',
    '🥣': 'feed', '🐔': 'chicken', '🐄': 'cow', '🐑': 'sheep', '🐝': 'bee' };
  const ICV = {}, ICU = {};
  K.iconCanvas = name => {
    if (ICV[name] !== undefined) return ICV[name]; const fn = IK[name]; if (!fn) return ICV[name] = null;
    const S = 3, mk = raw => { const c = document.createElement('canvas'); c.width = c.height = 32 * S; const g = c.getContext('2d'); if (!raw) g.setTransform(S, 0, 0, S, 16 * S, 16 * S); g.lineJoin = g.lineCap = 'round'; return g; };
    const ga = mk(); ga.save(); ga.scale(.94, .94); try { fn(ga); } catch (e) { return ICV[name] = null; } ga.restore();
    const gt = mk(true), go = mk(true), e = .85 * S, f = e * .7; gt.drawImage(ga.canvas, 0, 0); gt.globalCompositeOperation = 'source-atop'; gt.fillStyle = 'rgba(58,26,36,.7)'; gt.fillRect(0, 0, 32 * S, 32 * S);
    for (const [dx, dy] of [[e, 0], [-e, 0], [0, e], [0, -e], [f, f], [-f, f], [f, -f], [-f, -f]]) go.drawImage(gt.canvas, dx, dy);
    go.drawImage(ga.canvas, 0, 0); gt.canvas.width = ga.canvas.width = 0; return ICV[name] = go.canvas;
  };
  K.iconURL = name => { if (ICU[name] !== undefined) return ICU[name]; const c = K.iconCanvas(name); let u = ''; try { u = c ? c.toDataURL() : ''; } catch (e) {} return ICU[name] = u; };
  const EF = '"Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif', IC = {};
  // K.icon(g, key, x, y, size): draw an icon centred on screen point (x, y), about `size` px tall (cached).
  K.icon = (g, e, x, y, size) => { const n = IK[e] ? e : K.EMO[e], d = n && K.iconCanvas(n); if (d) { const k = size * .82; g.drawImage(d, x - k, y - k, k * 2, k * 2); return; }
    let c = IC[e]; if (!c) { c = document.createElement('canvas'); c.width = c.height = 96; const q = c.getContext('2d'); q.font = '64px ' + EF; q.textAlign = 'center'; q.textBaseline = 'middle'; q.fillText(e, 48, 52); IC[e] = c; } const k = size * .75; g.drawImage(c, x - k, y - k, k * 2, k * 2); };
  // K.bubble(g, x, y, r, emoji, {col, ring}): a round badge with an emoji in it, centred on screen point (x, y), with a
  //   small tail pointing down. For "ready" and "wants" markers above buildings.
  K.bubble = (g, x, y, r, e, o) => { o = o || {}; g.fillStyle = 'rgba(40,24,60,.22)'; g.beginPath(); g.arc(x, y + 2.5, r + 2, 0, 7); g.fill(); g.fillStyle = o.ring || PAL.trim.wood; g.beginPath(); g.arc(x, y, r + 2, 0, 7); g.moveTo(x - 4, y + r); g.lineTo(x, y + r + 7); g.lineTo(x + 4, y + r); g.fill(); g.fillStyle = o.col || '#fffaf0'; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); if (e) K.icon(g, e, x, y + .5, r * 1.2); };

  return K;
})();
