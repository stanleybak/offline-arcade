/* Flingwood: FW.world, the scenery and everything built from wood, stone and glass (environment artist).

   FW.world.drawBackground(g, theme, v)   sky, sun, clouds, five parallax layers, mist and small life. SCREEN space.
   FW.world.drawGround(g, theme, v)       the ground from v.groundY down and the swaying foreground tufts. SCREEN space.
   FW.world.drawBlock(g, mat, shape, w, h, dmg, seed)     one block, centred on (0, 0), art pixels (64 px = 1 m, y down).
   FW.world.drawProp(g, kind, s)          'crate' | 'barrel' | 'spring', centred on (0, 0), art pixels.
   FW.world.drawSling(g, layer, s)        the bent-sapling sling, origin at its foot on the ground, art pixels.
   FW.world.debris(mat)                   colours and piece shape for the effects system.

   Extras that are not in the contract (all optional):
   FW.world.themes                        ['meadow', 'pine', 'marsh', 'snow']
   FW.world.prewarm(theme, v)             builds the caches for a theme now (call it behind a loading screen).
   FW.world.clearCache()                  forgets every cached picture (after a big resize, or to free memory).
   FW.world.stats()                       { sprites, spritePixels, layerPixels } for the developer page.
   drawProp reads two optional fields:    s.press 0..1 squeezes the spring; s.seed picks one of four variants.
   drawSling reads two optional fields:   s.r, the loaded hero's radius in art px (default 27), so the pouch fits it;
                                          s.theme, the world whose colours tint the sapling's leaves (default: the
                                          theme last given to drawBackground or drawGround).

   How it stays fast: blocks, props, clouds, tufts, the five background layers and the ground are painted once into
   offscreen canvases at the scale read from g.getTransform() and then drawn with one drawImage each. The cached
   scale is rounded up to a few steps (0.5 to 4 device pixels per art pixel), so a zooming camera reuses pictures;
   when the step changes, only a few are repainted per frame and the old ones stand in meanwhile. The snow world's
   aurora is three tiling pictures painted once at full resolution. Only the sling (which bends with the pull and
   whips when let go), the lit barrel's rim and fuse, the windmill sails, water glints, lantern lights, the pine
   world's light shafts, the drifting motes and, on tall screens, the soil below the ground tile are drawn live.
   On a sky taller than the scenery was drawn for (a phone held upright, a big monitor) the farther layers stand higher
   (TALL), so the hills climb the screen. */
(function () {
  'use strict';
  var FW = window.FW = window.FW || {};
  var W = FW.world = FW.world || {};
  var S = FW.style;
  if (!S || typeof document === 'undefined') {
    ['drawBackground', 'drawGround', 'drawBlock', 'drawProp', 'drawSling', 'prewarm', 'clearCache'].forEach(function (k) { W[k] = function () {}; });
    W.debris = function () { return { colours: ['#CB8D51', '#915C2E', '#F0C388'], shape: 'splinter' }; };
    return;
  }
  var P = S.pal, TAU = Math.PI * 2, clamp = S.clamp, lerp = S.lerp, mix = S.mix, shade = S.shade, alpha = S.alpha;
  var rand = S.rand, hash = S.hash, noise = S.noise;
  var HAIR = S.line.hair, THIN = S.line.thin, LINE = S.line.w;

  W.themes = ['meadow', 'pine', 'marsh', 'snow'];

  /* ================================================================== small tools ================================ */

  function makeCanvas(w, h) {
    var c = document.createElement('canvas');
    c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h));
    return c;
  }
  function ctxScale(g) {
    var m = g.getTransform();
    return Math.sqrt(Math.abs(m.a * m.d - m.b * m.c)) || 1;
  }
  function mod(a, n) { return ((a % n) + n) % n; }
  function now() { return (typeof performance !== 'undefined' ? performance : Date).now(); }

  /* a wobbly line from (x0, y0) to (x1, y1): the shape of every crack */
  function jag(p, x0, y0, x1, y1, r, amp, steps) {
    var dx = x1 - x0, dy = y1 - y0, len = Math.hypot(dx, dy) || 1, nx = -dy / len, ny = dx / len;
    steps = Math.max(2, Math.round(steps));
    p.moveTo(x0, y0);
    for (var i = 1; i <= steps; i++) {
      var k = i / steps, o = i === steps ? 0 : (r() * 2 - 1) * amp;
      p.lineTo(x0 + dx * k + nx * o, y0 + dy * k + ny * o);
    }
  }

  /* ================================================================== sprite cache =============================== */

  var STEPS = [0.5, 0.75, 1, 1.5, 2, 3, 4];
  function step(sc) {
    for (var i = 0; i < STEPS.length; i++) if (STEPS[i] >= sc * 0.93) return STEPS[i];
    return STEPS[STEPS.length - 1];
  }
  var sprites = new Map(), spritePx = 0, SPRITE_LIMIT = 16e6;
  var budgetT0 = 0, budgetUsed = 0;

  /* blit(g, key, bw, bh, pad, paint): draws the cached picture `key` (bw x bh art px, plus pad all round) centred on
     (0, 0), painting it first with paint(ctx) (ctx in art px, origin at the centre) if it is not cached at this scale. */
  function blit(g, key, bw, bh, pad, paint) {
    var b = step(ctxScale(g)), fam = sprites.get(key), c;
    if (!fam) { fam = {}; sprites.set(key, fam); }
    c = fam[b];
    if (!c) {
      var alt = null, altD = 1e9, q;
      for (q in fam) if (Math.abs(q - b) < altD) { altD = Math.abs(q - b); alt = fam[q]; }
      var t0 = now();
      if (t0 - budgetT0 > 14) { budgetT0 = t0; budgetUsed = 0; }
      if (alt && budgetUsed > 4) c = alt;                      // repaint later; a neighbouring scale stands in
      else {
        if (spritePx > SPRITE_LIMIT) { sprites.clear(); spritePx = 0; fam = {}; sprites.set(key, fam); }
        var tw = bw + pad * 2, th = bh + pad * 2;
        c = makeCanvas(tw * b, th * b);
        var x = c.getContext('2d');
        x.setTransform(c.width / tw, 0, 0, c.height / th, c.width / 2, c.height / 2);
        paint(x);
        fam[b] = c; spritePx += c.width * c.height;
        budgetUsed += now() - t0;
      }
    }
    g.drawImage(c, -bw / 2 - pad, -bh / 2 - pad, bw + pad * 2, bh + pad * 2);
  }

  /* a soft round glow, cached per colour, drawn additively: cheaper than a new radial gradient every frame */
  var glowCache = {};
  function glowSprite(colour) {
    var c = glowCache[colour];
    if (!c) {
      c = glowCache[colour] = makeCanvas(96, 96);
      var x = c.getContext('2d');
      x.fillStyle = S.rgrad(x, 48, 48, 0, 48, [[0, alpha(colour, 1)], [0.25, alpha(colour, 0.6)], [0.6, alpha(colour, 0.18)], [1, alpha(colour, 0)]]);
      x.fillRect(0, 0, 96, 96);
    }
    return c;
  }
  function glowAt(g, x, y, r, colour, a) {
    if (a <= 0.004 || r <= 0) return;
    var ga = g.globalAlpha, op = g.globalCompositeOperation;
    g.globalAlpha = ga * Math.min(1, a); g.globalCompositeOperation = 'lighter';
    g.drawImage(glowSprite(colour), x - r, y - r, r * 2, r * 2);
    g.globalAlpha = ga; g.globalCompositeOperation = op;
  }

  /* ================================================================== blocks ===================================== */

  /* Silhouettes. Stage 3 takes a bite out of the shape. Returns { path, bite: [[x, y], ...] | null, c: [cx, cy] }. */
  function silhouette(mat, shape, w, h, stage, seed) {
    var M = S.mat[mat], r = rand(seed * 53 + 17), x = -w / 2, y = -h / 2, T = Math.min(w, h), bite = null, path = new Path2D();
    var cr = Math.min(M.corner, T * 0.3), chips = mat === 'stone' && stage >= 1 ? stoneChips(shape, w, h, seed) : [], i, k, j, q;
    var smallGlass = mat === 'glass' && T < 30;
    if (shape === 'ball') {
      var R = w / 2, c1 = chips[0], c2 = chips[1];
      if (stage < 3) {
        if (c1) { path.arc(0, 0, R, c1.ang + c1.hw, c2.ang - c2.hw); path.arc(0, 0, R, c2.ang + c2.hw, c1.ang - c1.hw + TAU); path.closePath(); }
        else path.arc(0, 0, R, 0, TAU);
      } else {
        // a small glass ball loses a bigger bite: at 15 px across it is the bite, not the web, that says "failing"
        var a0 = -0.5 - r() * 1.4, da = smallGlass ? 0.66 : 0.44, dp = smallGlass ? 0.78 : 1;
        bite = [];
        var ks = [[-1, 1], [-0.45, 1 - 0.24 / dp * (smallGlass ? 1.25 : 1)], [-0.05, 1 - 0.14 / dp], [0.42, 1 - 0.28 / dp * (smallGlass ? 1.2 : 1)], [1, 1]];
        for (i = 0; i < ks.length; i++) bite.push([Math.cos(a0 + da * ks[i][0]) * R * ks[i][1], Math.sin(a0 + da * ks[i][0]) * R * ks[i][1]]);
        if (c1) { path.arc(0, 0, R, a0 + da, c1.ang - c1.hw); path.arc(0, 0, R, c1.ang + c1.hw, c2.ang - c2.hw); path.arc(0, 0, R, c2.ang + c2.hw, a0 - da + TAU); }
        else path.arc(0, 0, R, a0 + da, a0 - da + TAU);
        for (i = ks.length - 2; i >= 1; i--) path.lineTo(bite[i][0], bite[i][1]);
        path.closePath();
      }
      return { path: path, bite: bite, chips: chips, c: [(r() - 0.5) * R * 0.3, (r() - 0.5) * R * 0.3] };
    }
    var pts = [], rad = [];
    function corner_(k, pt, rr) {                             // a whole corner, or the three points of its chip
      for (q = 0; q < chips.length; q++) if (chips[q].k === k) { var c = chips[q]; pts.push(c.P1, c.M, c.P2); rad.push(1, 0.7, 1); return; }
      pts.push(pt); rad.push(rr);
    }
    if (shape === 'tri') {
      var cc = [x + w * (0.3 + r() * 0.08), y + h * (0.66 + r() * 0.06)];
      if (stage < 3) corner_(0, [x, y], Math.min(cr, 3));
      else {
        bite = [[x, y + h * 0.34], [x + w * 0.09, y + h * 0.22], [x + w * 0.13, y + h * 0.31], [x + w * 0.2, y + h * 0.25], [x + w * 0.28, y + h * 0.28]];
        pts = bite.slice(); rad = [1.5, 1.2, 1.2, 1.2, 1.5];
      }
      corner_(1, [x + w, y + h], Math.min(cr, 3)); corner_(2, [x, y + h], cr);
      S.roundPoly(path, pts, rad);
      return { path: path, bite: bite, chips: chips, c: cc };
    }
    var c0 = [x + w * (0.36 + r() * 0.28), y + h * (0.38 + r() * 0.24)], corners = [[x, y], [x + w, y], [x + w, y + h], [x, y + h]];
    if (stage < 3) {
      if (!chips.length) { S.roundRect(path, x, y, w, h, cr); return { path: path, bite: null, chips: chips, c: c0 }; }
      for (k = 0; k < 4; k++) corner_(k, corners[k], cr);
      S.roundPoly(path, pts, rad);
      return { path: path, bite: null, chips: chips, c: c0 };
    }
    var corner = Math.floor(r() * 4), sx = corner === 1 || corner === 2 ? 1 : -1, sy = corner >= 2 ? 1 : -1;
    var bw = clamp(w * (0.2 + r() * 0.1), 7, 30), bh = clamp(h * (0.3 + r() * 0.16), 4.5, 24);
    if (smallGlass) { if (w >= h) bh = clamp(h * 0.62, 4.5, 24); else bw = clamp(w * 0.62, 4.5, 24); }
    var cx = sx * w / 2, cy = sy * h / 2;
    bite = [[cx - sx * bw, cy], [cx - sx * bw * 0.74, cy - sy * bh * 0.46], [cx - sx * bw * 0.42, cy - sy * bh * 0.36], [cx - sx * bw * 0.3, cy - sy * bh * 0.86], [cx, cy - sy * bh]];
    if (corner === 0 || corner === 2) bite.reverse();
    chips = chips.filter(function (c) { return c.k !== corner; });       // the bite takes that corner, chip and all
    for (k = 0; k < 4; k++) {
      if (k === corner) for (j = 0; j < bite.length; j++) { pts.push(bite[j]); rad.push(1.3); }
      else corner_(k, corners[k], cr);
    }
    S.roundPoly(path, pts, rad);
    return { path: path, bite: bite, chips: chips, c: c0 };
  }
  /* Stone chips: where a corner has been knocked off. Each is a small cut IN the silhouette (P1, M, P2 replace the
     corner) and a facet of fresh pale stone behind it, as far in as N. Two per block, about a seventh of the short
     side, placed from the seed. On a ball they are two flats: { ang, hw } is the middle and half width of the chord. */
  function stoneChips(shape, w, h, seed) {
    var r = rand(seed * 59 + 111), x = -w / 2, y = -h / 2, T = Math.min(w, h), a = clamp(T * 0.16, 4.6, 10.5), out = [];
    if (shape === 'ball') {
      var hw = clamp(4.4 / (w / 2) + 0.2, 0.3, 0.52);
      return [{ ang: 0.6 + r() * 0.7, hw: hw * (0.9 + r() * 0.25) }, { ang: 2.6 + r() * 0.8, hw: hw * (0.72 + r() * 0.25) }];
    }
    function chip(k, C, din, dout, la, lb) {
      la *= 0.88 + r() * 0.3; lb *= 0.88 + r() * 0.3;
      var m1 = 0.46 + r() * 0.34, m2 = 1.1 - m1 + r() * 0.14, j1 = r() * 0.16, j2 = r() * 0.16;
      function at(u, v) { return [C[0] + din[0] * la * u + dout[0] * lb * v, C[1] + din[1] * la * u + dout[1] * lb * v]; }
      // the facet's inner edge runs P1, N1, N2, P2: a broken band behind the cut, not a mirrored triangle (that reads
      // as a folded paper corner)
      out.push({ k: k, P1: at(1, 0), M: at(m1, m2), P2: at(0, 1), N1: at(1.02 + j1, 0.46 + j2), N2: at(0.5 + j2, 1.0 + j1), N: at(0.8 + j1, 0.78 + j2) });
    }
    if (shape === 'tri') {
      var hy = Math.hypot(w, h), sharp = clamp(hy / Math.min(w, h) * 0.9, 1.2, 2);     // a thin tip breaks further back
      chip(1, [x + w, y + h], [-w / hy, -h / hy], [-1, 0], a * sharp, a * sharp);
      chip(2, [x, y + h], [1, 0], [0, -1], a * 1.05, a * 0.95);
      return out;
    }
    var ax = w >= h ? a * 1.3 : a, ay = w >= h ? a : a * 1.3, top = r() < 0.5 ? 0 : 1, D = [[[0, 1], [1, 0]], [[-1, 0], [0, 1]], [[0, -1], [-1, 0]], [[1, 0], [0, -1]]];
    var Cs = [[x, y], [x + w, y], [x + w, y + h], [x, y + h]], ks = [top, top + 2];
    for (var i = 0; i < 2; i++) { var k = ks[i], vert = D[k][0][0] === 0; chip(k, Cs[k], D[k][0], D[k][1], vert ? ay : ax, vert ? ax : ay); }
    return out;
  }

  /* For boxes the grain, the sheen and the cracks follow the LONG side. longFrame turns the context so that the long
     side lies along x; it returns the half sizes in that frame. */
  function longFrame(g, shape, w, h) {
    if (shape === 'box' && h > w) { g.transform(0, 1, 1, 0, 0, 0); return { L: h, T: w }; }
    return { L: w, T: h };
  }
  function insetTri(w, h, m) {            // the wedge shrunk by m on every side
    var x = -w / 2, y = -h / 2, rho = (w + h - Math.hypot(w, h)) / 2, k = Math.max(0, (rho - m) / rho), ix = x + rho, iy = y + h - rho;
    return [[ix + (x - ix) * k, iy + (y - iy) * k], [ix + (x + w - ix) * k, iy + (y + h - iy) * k], [ix + (x - ix) * k, iy + (y + h - iy) * k]];
  }

  /* ---- wood ---- */
  function woodBoards(g, shape, w, h, seed) {
    var M = S.mat.wood, r = rand(seed * 31 + 5), i, j;
    g.save();
    var F = longFrame(g, shape, w, h), L = F.L, T = F.T, x = -L / 2, y = -T / 2;
    var nb = T >= 80 ? 3 : T >= 44 ? 2 : 1, bt = T / nb;
    var knotB = (L >= 44 && bt >= 14 && r() < 0.55) ? Math.floor(r() * nb) : -1, kx = x + L * (0.24 + r() * 0.52);
    if (shape === 'tri') { knotB = nb - 1; kx = x + L * (0.2 + r() * 0.2); if (bt < 14) knotB = -1; }
    for (i = 0; i < nb; i++) {
      var by = y + i * bt, k = r();
      g.fillStyle = alpha(k < 0.5 ? M.shade : M.hi, 0.06 + r() * 0.12); g.fillRect(x, by, L, bt);
      // two or three broad soft bands of darker heartwood
      g.fillStyle = alpha(M.detail, 0.16);
      for (j = 0; j < (bt > 20 ? 2 : 1); j++) { var hy = by + bt * (0.15 + r() * 0.6), hh = bt * (0.1 + r() * 0.14); g.fillRect(x, hy, L, hh); }
      var ng = clamp(Math.round(bt / 7.5), 1, 5), ky = by + bt * (0.38 + r() * 0.24), kr = clamp(bt * 0.19, 2.6, 6.5), knot = knotB === i;
      g.beginPath();
      for (j = 0; j < ng; j++) {
        var gy = by + bt * (j + 0.5) / ng + (r() - 0.5) * bt * 0.1, ph = r() * 6, wl = 30 + r() * 34, amp = Math.min(1.7, bt * 0.06);
        var a = x - 2 + (r() < 0.3 ? L * r() * 0.3 : 0), b = x + L + 2 - (r() < 0.3 ? L * r() * 0.3 : 0);
        for (var xx = a; xx <= b; xx += 4) {
          var yy = gy + Math.sin(xx / wl * TAU + ph) * amp;
          if (knot) { var d = (xx - kx) / (kr * 3); var near = 1 - Math.min(1, Math.abs(gy - ky) / (bt * 0.55)); yy += Math.exp(-d * d) * kr * 1.5 * near * (gy < ky ? -1 : 1); }
          if (xx === a) g.moveTo(xx, yy); else g.lineTo(xx, yy);
        }
      }
      S.outline(g, HAIR, alpha(M.detail, 0.9));
      if (knot) {
        g.fillStyle = M.detail; g.beginPath(); g.ellipse(kx, ky, kr * 1.25, kr * 0.72, 0, 0, TAU); g.fill();
        g.fillStyle = S.mat.wood.crack; g.beginPath(); g.ellipse(kx + kr * 0.1, ky, kr * 0.5, kr * 0.3, 0, 0, TAU); g.fill();
        g.beginPath(); g.ellipse(kx, ky, kr * 1.9, kr * 1.2, 0, 0, TAU); S.outline(g, HAIR, alpha(M.detail, 0.9));
      }
    }
    // grooves between the boards: a dark line with a lit lip under it
    for (i = 1; i < nb; i++) {
      g.beginPath(); g.moveTo(x, y + i * bt + 1.4); g.lineTo(x + L, y + i * bt + 1.4); S.outline(g, HAIR, alpha(M.hi, 0.7));
      g.beginPath(); g.moveTo(x, y + i * bt); g.lineTo(x + L, y + i * bt); S.outline(g, THIN, S.inkFor(M.base));
    }
    // end grain: a paler strip with growth rings, at both ends (one end on a wedge)
    var ew = clamp(L * 0.07, 3.5, 8), ends = shape === 'tri' ? [0] : [0, 1];
    for (var e = 0; e < ends.length; e++) {
      var ex = ends[e] ? x + L - ew : x, edge = ends[e] ? x + L : x, dir = ends[e] ? -1 : 1;
      g.fillStyle = alpha(M.hi, 0.55); g.fillRect(ex, y, ew, T);
      g.save(); g.beginPath(); g.rect(ex, y, ew, T); g.clip();
      g.beginPath();
      for (i = 0; i < nb; i++) for (j = 1; j <= 2; j++) { var cy = y + (i + 0.5) * bt, rr = Math.min(bt * 0.22 * j, ew * 0.55 * j); g.moveTo(edge, cy - rr); g.quadraticCurveTo(edge + dir * rr * 1.5, cy, edge, cy + rr); }
      S.outline(g, HAIR, alpha(M.detail, 0.85));
      g.restore();
      g.beginPath(); g.moveTo(ex + (ends[e] ? 0 : ew), y); g.lineTo(ex + (ends[e] ? 0 : ew), y + T); S.outline(g, HAIR, alpha(M.shade, 0.8));
    }
    // nail heads
    var nr = bt >= 15 ? 2 : 1.5, nx = ew + Math.max(4, Math.min(8, L * 0.06));
    if (L >= 36) for (i = 0; i < nb; i++) {
      var ys = bt >= 30 ? [0.27, 0.73] : [0.5];
      for (j = 0; j < ys.length; j++) for (e = 0; e < 2; e++) {
        if (shape === 'tri' && (e === 1 || (i === 0 && nb > 1))) continue;
        var px = e ? x + L - nx : x + nx, py = y + (i + ys[j]) * bt + (r() - 0.5);
        g.fillStyle = alpha(P.shadow, 0.35); g.beginPath(); g.arc(px + 0.7, py + 0.9, nr, 0, TAU); g.fill();
        g.fillStyle = P.iron; g.beginPath(); g.arc(px, py, nr, 0, TAU); g.fill();
        g.fillStyle = P.ironHi; g.beginPath(); g.arc(px - nr * 0.3, py - nr * 0.35, nr * 0.45, 0, TAU); g.fill();
      }
    }
    // a few pale scuffs of wear
    g.beginPath();
    for (i = 0; i < clamp(Math.round(L * T / 2200), 1, 5); i++) { var sx = x + ew + r() * (L - ew * 2 - 10), sy = y + 3 + r() * (T - 6); g.moveTo(sx, sy); g.lineTo(sx + 4 + r() * 7, sy - 0.6 + r() * 1.2); }
    S.outline(g, HAIR, alpha(M.hi, 0.6));
    g.restore();
    if (shape === 'tri') {                                    // the sawn slope shows a paler face
      g.beginPath(); g.moveTo(-w / 2, -h / 2); g.lineTo(w / 2, h / 2); S.outline(g, clamp(T * 0.13, 4, 8), alpha(M.hi, 0.42));
    }
  }
  function woodRound(g, R, seed) {                            // a ball of wood: the end of a log, with rings
    var M = S.mat.wood, r = rand(seed * 31 + 9), hx = (r() - 0.5) * R * 0.3, hy = (r() - 0.5) * R * 0.3, n = clamp(Math.round(R / 6), 2, 6), i;
    g.fillStyle = alpha(M.hi, 0.4); g.beginPath(); g.arc(0, 0, R, 0, TAU); g.arc(hx * 0.3, hy * 0.3, R * 0.8, 0, TAU, true); g.fill();
    g.fillStyle = alpha(M.detail, 0.22); g.beginPath(); g.arc(hx, hy, R * 0.36, 0, TAU); g.fill();
    g.beginPath();
    for (i = 1; i <= n; i++) {
      var k = i / (n + 0.35), q = 1 - k, rr = R * k, sq = 0.9 + r() * 0.16, rot = r() * 3;
      g.moveTo(hx * q + rr * Math.cos(rot), hy * q + rr * sq * Math.sin(rot));
      g.ellipse(hx * q, hy * q, rr, rr * sq, 0, rot, rot + TAU * (0.8 + r() * 0.2));
    }
    S.outline(g, HAIR, alpha(M.detail, 0.9));
    g.fillStyle = M.crack; g.beginPath(); g.arc(hx, hy, Math.max(1.2, R * 0.06), 0, TAU); g.fill();
    g.beginPath();
    for (i = 0; i < 3; i++) { var a = r() * TAU; g.moveTo(hx + Math.cos(a) * R * 0.12, hy + Math.sin(a) * R * 0.12); g.lineTo(hx + Math.cos(a) * R * (0.3 + r() * 0.2), hy + Math.sin(a) * R * (0.3 + r() * 0.2)); }
    S.outline(g, HAIR, alpha(M.detail, 0.8));
  }
  function woodDamage(g, sil, shape, w, h, stage, seed) {
    if (stage < 1) return;
    var M = S.mat.wood, r1 = rand(seed + 101), r2 = rand(seed + 202), r3 = rand(seed + 303);
    var p1 = new Path2D(), p2 = new Path2D(), p3 = new Path2D(), chips = new Path2D(), notch = new Path2D();
    g.save(); g.clip(sil.path);
    if (shape === 'ball') {
      var R = w / 2, a1 = r1() * TAU, a2 = a1 + 2.2 + r1() * 1.4;
      // stage 1: two long splits in from the rim, and a pale notch knocked out of the rim between them
      jag(p1, Math.cos(a1) * R, Math.sin(a1) * R, Math.cos(a1) * R * 0.2, Math.sin(a1) * R * 0.2, r1, 1.3, 4);
      jag(p1, Math.cos(a2) * R, Math.sin(a2) * R, Math.cos(a2) * R * 0.28, Math.sin(a2) * R * 0.28, r1, 1.3, 4);
      var an = a1 + 1.05, nw = clamp(6 / R + 0.26, 0.34, 0.62), nd = clamp(R * 0.36, 4.5, 9);
      notch.moveTo(Math.cos(an - nw) * (R + 2), Math.sin(an - nw) * (R + 2)); notch.lineTo(Math.cos(an - nw * 0.2) * (R - nd), Math.sin(an - nw * 0.2) * (R - nd));
      notch.lineTo(Math.cos(an + nw * 0.3) * (R - nd * 0.55), Math.sin(an + nw * 0.3) * (R - nd * 0.55)); notch.lineTo(Math.cos(an + nw) * (R + 2), Math.sin(an + nw) * (R + 2)); notch.closePath();
      jag(p2, Math.cos(a1) * R * 0.2, Math.sin(a1) * R * 0.2, Math.cos(a2) * R * 0.28, Math.sin(a2) * R * 0.28, r2, R * 0.09, 6);
      var a3 = (a1 + a2) / 2 + Math.PI;
      jag(p2, 0, 0, Math.cos(a3) * R, Math.sin(a3) * R, r2, R * 0.07, 4);
      for (var q = 0; q < 3; q++) { var a4 = a1 + 0.9 + q * 1.9 + r3(); jag(p3, Math.cos(a4) * R, Math.sin(a4) * R, Math.cos(a4 + 0.3) * R * 0.35, Math.sin(a4 + 0.3) * R * 0.35, r3, R * 0.07, 4); }
      chips.moveTo(Math.cos(a2) * R * 0.5, Math.sin(a2) * R * 0.5); chips.lineTo(Math.cos(a2 + 0.3) * R * 0.3, Math.sin(a2 + 0.3) * R * 0.3); chips.lineTo(Math.cos(a2 - 0.25) * R * 0.25, Math.sin(a2 - 0.25) * R * 0.25); chips.closePath();
    } else {
      var F = longFrame(g, shape, w, h), L = F.L, T = F.T, x = -L / 2, y = -T / 2;
      // stage 1: a long split running in from each end (they stop short of each other; stage 2 joins them), and a
      // pale sliver peeled off one long edge along the grain. All three are big enough to read at 0.4x.
      var v1 = y + T * (0.24 + r1() * 0.2), v2 = y + T * (0.56 + r1() * 0.2), l1 = L * (0.37 + r1() * 0.06), l2 = L * (0.37 + r1() * 0.06);
      if (shape === 'tri') { v1 = y + T * 0.62; v2 = y + T * 0.84; l1 = L * 0.34; l2 = L * 0.3; }
      var e1 = v1 + T * 0.04, e2 = v2 - T * 0.04, wob = Math.min(2.6, T * 0.1);
      jag(p1, x, v1, x + l1, e1, r1, wob * 0.7, Math.max(4, l1 / 9));
      jag(p1, x + L, v2, x + L - l2, e2, r1, wob * 0.7, Math.max(4, l2 / 9));
      var low = shape === 'tri' || r1() < 0.5, ny = low ? y + T : y, sg = low ? -1 : 1;
      var nx0 = x + L * (shape === 'tri' ? 0.44 : 0.4 + r1() * 0.22), nw2 = clamp(L * 0.2, 14, 30), nd2 = clamp(T * 0.36, 4.4, 8), fl = r1() < 0.5 ? -1 : 1;
      notch.moveTo(nx0 - fl * nw2 / 2, ny - sg * 2); notch.lineTo(nx0 - fl * nw2 * 0.26, ny + sg * nd2 * 0.5); notch.lineTo(nx0 + fl * nw2 * 0.3, ny + sg * nd2); notch.lineTo(nx0 + fl * nw2 * 0.37, ny + sg * nd2 * 0.3); notch.lineTo(nx0 + fl * nw2 / 2, ny - sg * 2); notch.closePath();
      jag(p2, x + l1, e1, x + L - l2, e2, r2, wob, Math.max(4, L / 16));
      var mx = x + L * (0.42 + r2() * 0.2), my = (e1 + e2) / 2, up = r2() < 0.5 && shape !== 'tri';
      jag(p2, mx, my, mx + T * 0.3, up ? y : y + T, r2, wob * 0.7, 3);
      chips.moveTo(mx - 5, my - 1); chips.lineTo(mx + 4, my + (up ? -1 : 1) * Math.min(4, T * 0.16)); chips.lineTo(mx + 7, my + 1); chips.closePath();
      var v3 = y + T * (r3() < 0.5 ? 0.16 : 0.86), x3 = x + L * (0.1 + r3() * 0.2);
      jag(p3, x3, v3, x3 + L * (0.4 + r3() * 0.25), v3 + (r3() - 0.5) * T * 0.12, r3, wob * 0.8, Math.max(4, L / 18));
      var x4 = x + L * (0.2 + r3() * 0.15), x5 = x + L * (0.68 + r3() * 0.14);
      jag(p3, x4, y + T, x4 + T * 0.18, my, r3, wob * 0.6, 3);
      jag(p3, x5, y, x5 - T * 0.14, my, r3, wob * 0.6, 3);
    }
    function strokeCrack(p, wd) {
      g.save(); g.translate(1.2, 1.5); S.outline(g, wd * 0.85, M.chip, p); g.restore();
      S.outline(g, wd, M.crack, p);
    }
    g.fillStyle = M.chip; g.fill(notch); S.outline(g, THIN, M.crack, notch);
    strokeCrack(p1, 2.8);
    if (stage >= 2) { g.fillStyle = M.chip; g.fill(chips); S.outline(g, HAIR, M.crack, chips); strokeCrack(p2, 3.2); }
    if (stage >= 3) strokeCrack(p3, 2.4);
    g.restore();
  }

  /* ---- stone ---- */
  function stoneFace(g, shape, w, h, seed) {
    var M = S.mat.stone, r = rand(seed * 37 + 3), x = -w / 2, y = -h / 2, T = Math.min(w, h), i;
    var area = clamp(w * h / 8700, 0.3, 2.6);
    // broad blotches of lighter and darker stone
    for (i = 0; i < Math.round(2 + area * 2); i++) {
      g.fillStyle = alpha(i % 2 ? M.hi : M.shade, 0.13);
      g.beginPath(); S.blob(g, x + r() * w, y + r() * h, T * (0.25 + r() * 0.3), T * (0.16 + r() * 0.2), { seed: seed + i * 7, wobble: 0.25 }); g.fill();
    }
    // few, large flecks (2 to 3 px at phone size), so the stone still reads as stone when it is drawn small
    var fm = clamp(T * 0.07, 1.5, 2.3);
    S.speckle(g, null, Math.max(3, Math.round(8 * area)), seed, M.shade, { x: x + 2, y: y + 2, w: w - 4, h: h - 4, min: fm, max: fm * 1.6, alpha: 0.62 });
    S.speckle(g, null, Math.max(2, Math.round(3.5 * area)), seed + 4, M.crack, { x: x + 2, y: y + 2, w: w - 4, h: h - 4, min: fm * 0.7, max: fm * 1.1, alpha: 0.5 });
    S.speckle(g, null, Math.max(2, Math.round(5 * area)), seed + 9, M.hi, { x: x + 2, y: y + 2, w: w - 4, h: h - 4, min: fm * 0.8, max: fm * 1.4, alpha: 0.9 });
    var m = clamp(T * 0.13, 3, 6.5);
    if (shape !== 'ball') {
      // two flat planes, as if the block had been split off a bigger rock: a paler one towards the light and a darker
      // one away from it, each ending in a straight soft edge (never an inset border: that reads as moulded plastic)
      g.save();
      var lite = new Path2D(), dark = new Path2D(), e1 = new Path2D(), e2 = new Path2D();
      if (shape === 'tri') {
        var ta = 0.3 + r() * 0.08, tb = 0.56 + r() * 0.1, tc = 0.38 + r() * 0.1;
        lite.moveTo(x, y); lite.lineTo(x + w * ta, y + h * ta); lite.lineTo(x + w * 0.2, y + h * tb); lite.lineTo(x, y + h * (tb + 0.12)); lite.closePath();
        e1.moveTo(x + w * ta, y + h * ta); e1.lineTo(x + w * 0.2, y + h * tb); e1.lineTo(x, y + h * (tb + 0.12));
        dark.moveTo(x + w * 0.56, y + h * 0.56); dark.lineTo(x + w, y + h); dark.lineTo(x + w * tc, y + h); dark.lineTo(x + w * (tc + 0.1), y + h * 0.78); dark.closePath();
        e2.moveTo(x + w * 0.56, y + h * 0.56); e2.lineTo(x + w * (tc + 0.1), y + h * 0.78); e2.lineTo(x + w * tc, y + h);
      } else {
        var F = longFrame(g, shape, w, h), L = F.L, Tt = F.T, lx = -L / 2, ly = -Tt / 2, slant = Math.min(Tt * 0.55, L * 0.16);
        var f1 = L * (0.3 + r() * 0.22), k1 = Tt * (0.5 + r() * 0.16), f2 = L * (0.52 + r() * 0.2), k2 = Tt * (0.42 + r() * 0.14);
        lite.moveTo(lx, ly); lite.lineTo(lx + f1, ly); lite.lineTo(lx + f1 - slant, ly + k1); lite.lineTo(lx, ly + k1 + Tt * 0.2); lite.closePath();
        e1.moveTo(lx + f1, ly); e1.lineTo(lx + f1 - slant, ly + k1); e1.lineTo(lx, ly + k1 + Tt * 0.2);
        dark.moveTo(lx + L, ly + k2 - Tt * 0.16); dark.lineTo(lx + L, ly + Tt); dark.lineTo(lx + f2, ly + Tt); dark.lineTo(lx + f2 + slant, ly + k2); dark.closePath();
        e2.moveTo(lx + L, ly + k2 - Tt * 0.16); e2.lineTo(lx + f2 + slant, ly + k2); e2.lineTo(lx + f2, ly + Tt);
      }
      g.fillStyle = alpha(M.hi, 0.3); g.fill(lite);
      g.fillStyle = alpha(M.shade, 0.3); g.fill(dark);
      S.outline(g, HAIR, alpha(M.shade, 0.5), e1); S.outline(g, HAIR, alpha(M.hi, 0.55), e2);
      g.restore();
    }
    if (shape === 'ball') {
      var R = w / 2;
      g.fillStyle = alpha(M.hi, 0.22);
      g.beginPath(); S.roundPoly(g, [[-R * 0.75, -R * 0.2], [-R * 0.3, -R * 0.8], [R * 0.2, -R * 0.62], [-R * 0.1, -R * 0.1]], 2); g.fill();
      g.fillStyle = alpha(M.shade, 0.2);
      g.beginPath(); S.roundPoly(g, [[R * 0.1, R * 0.25], [R * 0.7, -R * 0.05], [R * 0.8, R * 0.5], [R * 0.25, R * 0.8]], 2); g.fill();
      g.beginPath(); g.moveTo(-R * 0.1, -R * 0.1); g.lineTo(R * 0.2, -R * 0.62); g.moveTo(-R * 0.1, -R * 0.1); g.lineTo(R * 0.1, R * 0.25); g.lineTo(R * 0.7, -R * 0.05); g.moveTo(-R * 0.1, -R * 0.1); g.lineTo(-R * 0.75, -R * 0.2);
      S.outline(g, HAIR, alpha(M.detail, 0.8));
    }
    // chisel marks: short slanted ticks in little rows
    g.beginPath();
    for (i = 0; i < Math.round(2 + area * 2.5); i++) {
      var tx = x + m + r() * (w - m * 2 - 6), ty = y + m + 2 + r() * Math.max(1, h - m * 2 - 5), n = 1 + Math.floor(r() * 3);
      for (var j = 0; j < n; j++) { g.moveTo(tx + j * 3.2, ty + 2); g.lineTo(tx + j * 3.2 + 2.4, ty - 2); }
    }
    S.outline(g, HAIR, alpha(M.detail, 0.75));
  }
  function stoneDamage(g, sil, shape, w, h, stage, seed) {
    if (stage < 1) return;
    var M = S.mat.stone, r1 = rand(seed + 111), r2 = rand(seed + 222), r3 = rand(seed + 333), T = Math.min(w, h), x = -w / 2, y = -h / 2;
    var p2 = new Path2D(), p3 = new Path2D(), from, to, chips = sil.chips || [], i, c;
    g.save(); g.clip(sil.path);
    // stage 1: two corners knocked off. The silhouette is already cut there; behind each cut lies a small facet of
    // fresh stone in the highlight tone with a dark inner edge. One hair crack runs in from the first chip.
    var reachH = clamp(Math.max(w, h) * 0.2, 9, 24), fill = new Path2D(), edge = new Path2D();
    if (shape === 'ball') {
      var R = w / 2;
      for (i = 0; i < chips.length; i++) {
        c = chips[i];
        var ca = Math.cos(c.ang), sa = Math.sin(c.ang), d = R * Math.cos(c.hw), hc = R * Math.sin(c.hw), dn = d - Math.max(3.2, hc * 0.7), sk = (i ? -0.3 : 0.25) * hc;
        var E1 = [ca * d - sa * hc, sa * d + ca * hc], E2 = [ca * d + sa * hc, sa * d - ca * hc], N = [ca * dn - sa * sk, sa * dn + ca * sk];
        fill.moveTo(E1[0] + ca * 3, E1[1] + sa * 3); fill.lineTo(E2[0] + ca * 3, E2[1] + sa * 3); fill.lineTo(E2[0], E2[1]); fill.lineTo(N[0], N[1]); fill.lineTo(E1[0], E1[1]); fill.closePath();
        edge.moveTo(E1[0], E1[1]); edge.lineTo(N[0], N[1]); edge.lineTo(E2[0], E2[1]);
        if (!i) { from = N; to = [N[0] - ca * R * 0.42 - sa * R * 0.16, N[1] - sa * R * 0.42 + ca * R * 0.16]; }
      }
    } else {
      for (i = 0; i < chips.length; i++) {
        c = chips[i];
        fill.moveTo(c.P1[0], c.P1[1]); fill.lineTo(c.M[0], c.M[1]); fill.lineTo(c.P2[0], c.P2[1]); fill.lineTo(c.N2[0], c.N2[1]); fill.lineTo(c.N1[0], c.N1[1]); fill.closePath();
        edge.moveTo(c.P1[0], c.P1[1]); edge.lineTo(c.N1[0], c.N1[1]); edge.lineTo(c.N2[0], c.N2[1]); edge.lineTo(c.P2[0], c.P2[1]);
      }
      c = chips[0] || { N: [x + w * 0.3, y + h * 0.3] };
      from = c.N;
      var inx = from[0] < 0 ? 1 : -1, iny = from[1] < 0 ? 1 : -1;
      if (shape === 'tri') to = [from[0] - reachH, from[1] - reachH * 0.3];
      else to = w >= h ? [from[0] + inx * reachH, from[1] + iny * Math.min(reachH * 0.45, h * 0.34)] : [from[0] + inx * Math.min(reachH * 0.45, w * 0.34), from[1] + iny * reachH];
    }
    g.fillStyle = M.hi; g.fill(fill);
    S.outline(g, 1.6, M.crack, edge);
    var hl = new Path2D();
    jag(hl, from[0], from[1], to[0], to[1], r1, 1.2, 4);
    g.save(); g.translate(0.9, 1.1); S.outline(g, 1.3, alpha(M.chip, 0.85), hl); g.restore();
    S.outline(g, 1.7, M.crack, hl);
    if (stage >= 2) {
      g.save();
      var F = longFrame(g, shape, w, h), L = F.L, Tt = F.T, lx = -L / 2, ly = -Tt / 2;
      var C = (shape === 'box' && h > w) ? [sil.c[1], sil.c[0]] : sil.c, amp = clamp(Tt * 0.07, 1.4, 3.2), reach = Math.min(L * 0.42, Tt * 1.5);
      var top = shape === 'tri' ? [C[0] + Tt * 0.12, C[1] - Tt * 0.6] : [C[0] + (r2() - 0.3) * Tt * 0.3, ly - 2];
      var b1 = [C[0] - Tt * (0.35 + r2() * 0.3), ly + Tt + 2], b2 = [C[0] + Tt * (0.4 + r2() * 0.4), ly + Tt * (0.75 + r2() * 0.3) + 2];
      if (shape === 'ball') { top = [C[0] + 2, -w]; b1 = [C[0] - w * 0.35, w]; b2 = [C[0] + w * 0.7, w * 0.5]; }
      jag(p2, top[0], top[1], C[0], C[1], r2, amp, 4); jag(p2, C[0], C[1], b1[0], b1[1], r2, amp, 4); jag(p2, C[0], C[1], b2[0], b2[1], r2, amp, 4);
      // chips knocked out where the crack meets the edge and at the fork
      g.fillStyle = M.hi; g.beginPath();
      g.moveTo(top[0] - 5, top[1] + 1); g.lineTo(top[0] + 6, top[1] + 1); g.lineTo(top[0] + (C[0] - top[0]) * 0.2, top[1] + Math.min(8, Tt * 0.2) + 2); g.closePath();
      g.moveTo(C[0] - 4, C[1] + 1); g.lineTo(C[0] + 5, C[1] - 1); g.lineTo(C[0] + 1, C[1] + 6); g.closePath(); g.fill();
      var m1 = [(C[0] + b1[0]) / 2, (C[1] + b1[1]) / 2], m2 = [(C[0] + b2[0]) / 2, (C[1] + b2[1]) / 2];
      jag(p3, m1[0], m1[1], m1[0] - reach, ly + Tt * (0.3 + r3() * 0.3), r3, amp, 5);
      jag(p3, C[0] + (top[0] - C[0]) * 0.5, C[1] + (top[1] - C[1]) * 0.5, C[0] - reach * 0.7, ly - 2, r3, amp, 4);
      jag(p3, m2[0], m2[1], m2[0] + reach, ly + Tt * (0.4 + r3() * 0.4), r3, amp, 5);
      jag(p3, C[0] - reach * 0.55, ly + Tt * 0.42, C[0] - reach * 0.5, ly + Tt + 2, r3, amp * 0.8, 3);
      if (L > Tt * 2.4) {                                    // a long slab cracks in a second place too
        var ox = C[0] > 0 ? lx + L * 0.2 : lx + L * 0.8;
        jag(p3, ox, ly - 2, ox + Tt * 0.15, ly + Tt * 0.5, r3, amp, 3); jag(p3, ox + Tt * 0.15, ly + Tt * 0.5, ox - Tt * 0.3, ly + Tt + 2, r3, amp, 3); jag(p3, ox + Tt * 0.15, ly + Tt * 0.5, ox + Tt * 0.6, ly + Tt + 2, r3, amp, 3);
      }
      var strokeCrack = function (p, wd) { g.save(); g.translate(1.1, 1.3); S.outline(g, wd * 0.8, alpha(M.chip, 0.8), p); g.restore(); S.outline(g, wd, M.crack, p); };
      strokeCrack(p2, 2.6);
      if (stage >= 3) strokeCrack(p3, 2.3);
      g.restore();
    }
    g.restore();
  }

  /* ---- glass ---- */
  function glassPane(g, shape, w, h, seed) {
    var M = S.mat.glass, r = rand(seed * 41 + 7), x = -w / 2, y = -h / 2, T = Math.min(w, h), m = clamp(T * 0.13, 2.4, 6);
    if (shape === 'ball') {
      var R = w / 2;
      // light gathers on the far side of a glass ball, and its rim is darker
      g.fillStyle = alpha(shade(M.shade, -0.12), 0.85); g.beginPath(); g.arc(0, 0, R, 0, TAU); g.arc(-R * 0.07, -R * 0.08, R * 0.8, 0, TAU, true); g.fill('evenodd');
      g.fillStyle = alpha(M.hi, 0.6); g.beginPath(); g.arc(R * 0.08, R * 0.1, R * 0.72, 0.1, 1.5); g.arc(-R * 0.05, -R * 0.1, R * 0.62, 1.45, 0.15, true); g.fill();
      g.beginPath(); g.arc(R * 0.02, R * 0.04, R * 0.46, 2.3, 4.4); g.moveTo(R * 0.3, -R * 0.2); g.arc(R * 0.02, R * 0.04, R * 0.33, -0.6, 0.5);
      S.outline(g, HAIR, alpha(M.detail, 0.8));
      return;
    }
    var inner = new Path2D(), tri = shape === 'tri', it;
    if (tri) { it = insetTri(w, h, m * 1.2); S.roundPoly(inner, it, 1.5); }
    else S.roundRect(inner, x + m, y + m, w - m * 2, h - m * 2, 1.5);
    // the rim is the thickness of the pane seen edge-on: the bevel towards the light is pale, the bevel away from it
    // (right and bottom) is deep glass, so the block keeps its shape against a pale sky or snow
    g.fillStyle = mix(M.base, M.hi, 0.35); g.fillRect(x, y, w, h);
    g.fillStyle = shade(P.glassShade, -0.2);                  // deep enough to hold the pane's edge against snow and pale hills
    g.beginPath();
    if (tri) { g.moveTo(x, y + h); g.lineTo(it[2][0], it[2][1]); g.lineTo(it[1][0], it[1][1]); g.lineTo(x + w, y + h); g.closePath(); g.moveTo(x, y); g.lineTo(x + w, y + h); g.lineTo(it[1][0], it[1][1]); g.lineTo(it[0][0], it[0][1]); g.closePath(); }
    else { g.moveTo(x + w, y); g.lineTo(x + w, y + h); g.lineTo(x, y + h); g.lineTo(x + m, y + h - m); g.lineTo(x + w - m, y + h - m); g.lineTo(x + w - m, y + m); g.closePath(); }
    g.fill();
    // the middle: cyan, clear towards the light and deeper towards the far corner
    g.fillStyle = mix(M.base, M.shade, 0.14); g.fill(inner);
    g.fillStyle = S.grad(g, x, y, x + w, y + h, [[0, alpha(M.hi, 0.5)], [0.45, alpha(M.hi, 0.06)], [0.55, alpha(M.shade, 0.05)], [1, alpha(M.shade, 0.5)]]); g.fill(inner);
    // two slanted sheen bars, one wide and one narrow, across the short side
    g.save(); g.clip(inner);
    var F = longFrame(g, shape, w, h), L = F.L, Tt = F.T, bx = -L / 2 + L * (0.1 + r() * 0.3), wide = clamp(Tt * 0.26, 3.5, 15), run = Tt * 0.7;
    if (tri) bx = -L / 2 + L * 0.02;
    g.fillStyle = alpha(M.hi, 0.6);
    g.beginPath();
    g.moveTo(bx, Tt / 2); g.lineTo(bx + run, -Tt / 2); g.lineTo(bx + run + wide, -Tt / 2); g.lineTo(bx + wide, Tt / 2); g.closePath();
    g.moveTo(bx + wide * 1.5, Tt / 2); g.lineTo(bx + run + wide * 1.5, -Tt / 2); g.lineTo(bx + run + wide * 1.86, -Tt / 2); g.lineTo(bx + wide * 1.86, Tt / 2); g.closePath();
    if (L > Tt * 2.2 && !tri) { var b2 = bx + L * 0.5; g.moveTo(b2, Tt / 2); g.lineTo(b2 + run, -Tt / 2); g.lineTo(b2 + run + wide * 0.5, -Tt / 2); g.lineTo(b2 + wide * 0.5, Tt / 2); g.closePath(); }
    g.fill();
    g.restore();
    // refraction lines: the far edges of the pane seen through it, and the mitres at the corners
    g.beginPath();
    if (tri) { g.moveTo(x, y); g.lineTo(it[0][0], it[0][1]); g.moveTo(x + w, y + h); g.lineTo(it[1][0], it[1][1]); g.moveTo(x, y + h); g.lineTo(it[2][0], it[2][1]); }
    else { g.moveTo(x, y); g.lineTo(x + m, y + m); g.moveTo(x + w, y); g.lineTo(x + w - m, y + m); g.moveTo(x + w, y + h); g.lineTo(x + w - m, y + h - m); g.moveTo(x, y + h); g.lineTo(x + m, y + h - m); }
    S.outline(g, HAIR, alpha(P.glassShade, 0.8));
    g.beginPath();
    if (tri) { g.moveTo(it[1][0], it[1][1]); g.lineTo(it[2][0], it[2][1]); }
    else { g.moveTo(x + m, y + h - m); g.lineTo(x + w - m, y + h - m); g.lineTo(x + w - m, y + m); }
    S.outline(g, HAIR * 1.3, shade(P.glassShade, -0.3));
    g.beginPath();
    if (tri) { g.moveTo(it[2][0], it[2][1]); g.lineTo(it[0][0], it[0][1]); g.lineTo(it[1][0], it[1][1]); }
    else { g.moveTo(x + m, y + h - m); g.lineTo(x + m, y + m); g.lineTo(x + w - m, y + m); }
    S.outline(g, 1.6, alpha(P.white, 0.95));
    if (T >= 26 && !tri) {
      g.beginPath(); g.moveTo(x + w - m * 2.1, y + h - m * 1.9 - Math.min(h * 0.3, 14)); g.quadraticCurveTo(x + w - m * 2, y + h - m * 2, x + w - m * 2.1 - Math.min(w * 0.3, 14), y + h - m * 1.9);
      S.outline(g, HAIR, alpha(M.hi, 0.8));
    }
  }
  function glassDamage(g, sil, shape, w, h, stage, seed) {
    if (stage < 1) return;
    var M = S.mat.glass, rA = rand(seed + 121), r1 = rand(seed + 232), r2 = rand(seed + 343), T = Math.min(w, h), i, q;
    // a small piece (a 0.4 m ball, a plank) has no room for a web: it gets a few thick rays, and the frosting and the
    // missing bite tell stage 3 from stage 2
    var small = T < 30, nring = stage < 2 ? 0 : small ? (stage === 3 && T >= 20 ? 1 : 0) : stage === 3 ? 3 : 1;
    var cx = sil.c[0], cy = sil.c[1], rays = stage === 1 ? (small ? 4 : 5) : stage === 2 ? (small ? 4 : 7) : (small ? 5 : 9), ang = [];
    for (i = 0; i < 9; i++) ang.push(i / 9 * TAU + rA() * 0.45);
    var order = [0, 4, 7, 2, 5, 8, 3, 1, 6], use = order.slice(0, rays).sort(function (a, b) { return a - b; });
    var len = stage === 1 ? clamp(T * 0.36, 6, 22) : Math.max(w, h) * 1.5, d0 = clamp(T * 0.2, 4.5, 12);
    var star = new Path2D(), rings = new Path2D();
    for (i = 0; i < use.length; i++) jag(star, cx, cy, cx + Math.cos(ang[use[i]]) * len, cy + Math.sin(ang[use[i]]) * len, r1, stage === 1 ? 1 : clamp(len * 0.012, 2, 5), stage === 1 ? 2 : 7);
    for (q = 1; q <= nring; q++) for (i = 0; i < use.length; i++) {
      var a0 = ang[use[i]], a1 = ang[use[(i + 1) % use.length]], d = d0 * q * (0.85 + r2() * 0.3), dd = d0 * q * (0.85 + r2() * 0.3);
      rings.moveTo(cx + Math.cos(a0) * d, cy + Math.sin(a0) * d); rings.lineTo(cx + Math.cos(a1) * dd, cy + Math.sin(a1) * dd);
    }
    g.save(); g.clip(sil.path);
    if (stage >= 2) { g.fillStyle = alpha(P.white, 0.5); g.beginPath(); g.arc(cx, cy, d0 * 0.55, 0, TAU); g.fill(); }
    // the rays are the cracks; the rings between them are hair lines. On the last stage the frosting carries the damage
    // and the web stays light, so the block keeps its shape
    var wd = stage === 1 ? 1.4 : small ? 2.7 : 2, rw = stage === 3 ? HAIR : 1.4;
    g.save(); g.translate(0.9, 1.1); S.outline(g, wd, alpha(P.glassShade, 0.85), star); if (stage === 2 && nring) S.outline(g, rw, alpha(P.glassShade, 0.85), rings); g.restore();
    S.outline(g, wd, M.crack, star);
    if (nring) S.outline(g, rw, alpha(M.crack, stage === 3 ? 0.85 : 1), rings);
    g.restore();
  }

  function paintBlock(g, mat, shape, w, h, stage, seed, deep) {
    var M = S.mat[mat], sil = silhouette(mat, shape, w, h, stage, seed), ball = shape === 'ball';
    var R = ball ? w / 2 : clamp(Math.min(w, h) / 2, 11, 34);
    // in Snow Hollow the sky and the peaks are as pale as glass, so there the pane is a step deeper
    var tone = mat === 'glass' ? (deep ? mix(M.base, M.shade, 0.3) : M.base) : shade(M.base, (hash(seed, 3) - 0.5) * 0.12);
    g.save();
    // glass keeps its own cyan in every world: at most about 15 % of what is behind it shows through
    if (mat === 'glass') g.globalAlpha = 0.95;
    S.lit(g, sil.path, tone, {
      r: R, core: ball ? 0.26 : 0.2, edge: ball ? 0.07 : 0.1, bounce: 0.06, outline: false,
      paint: function (g) {
        if (mat === 'wood') { if (ball) woodRound(g, w / 2, seed); else woodBoards(g, shape, w, h, seed); }
        else if (mat === 'stone') stoneFace(g, shape, w, h, seed);
        else glassPane(g, shape, w, h, seed);
        // a block that is giving way loses its freshness: wood and stone darken, glass frosts over
        if (stage >= 2) { g.fillStyle = mat === 'glass' ? alpha(P.white, stage === 3 ? 0.28 : 0.1) : alpha(P.shadow, stage === 3 ? 0.14 : 0.05); g.fillRect(-w, -h, w * 2, h * 2); }
        if (Math.min(w, h) >= 30) S.grain(g, null, mat === 'glass' ? 0.04 : 0.1, 1, [-w / 2, -h / 2, w, h]);
      }
    });
    g.restore();
    if (mat === 'glass') {
      // the middle of a pane is clearer than its rim: thin the paint there so the world behind shows through
      var m = clamp(Math.min(w, h) * 0.13, 2.4, 6), clear = new Path2D();
      if (ball) clear.arc(-w * 0.025, -w * 0.03, w * 0.42, 0, TAU);
      else if (shape === 'tri') S.roundPoly(clear, insetTri(w, h, m * 1.2), 1.5);
      else S.roundRect(clear, -w / 2 + m, -h / 2 + m, w - m * 2, h - m * 2, 1.5);
      g.save(); g.clip(sil.path); g.globalCompositeOperation = 'destination-out'; g.fillStyle = 'rgba(0,0,0,' + (stage === 3 ? 0.05 : 0.1) + ')'; g.fill(clear); g.restore();
    }
    if (mat === 'glass') {
      if (ball) {                                             // a big bean of gloss and a glint: the ball reads as glass by its highlight alone
        S.gloss(g, -R * 0.36, -R * 0.42, R * 0.4, R * 0.21, -0.7, M.gloss);
        S.glint(g, R * 0.2, -R * 0.62, Math.max(1.8, R * 0.1));
        g.beginPath(); g.arc(0, 0, R * 0.74, 0.35, 1.25); S.outline(g, Math.max(1.4, R * 0.09), alpha(P.white, 0.6));
      } else if (shape !== 'tri') {
        var gw = clamp(w * 0.09, 2.6, 11), gh = clamp(h * 0.045, 1.1, 3.2);
        S.gloss(g, -w / 2 + Math.max(gw + 4, w * 0.2), -h / 2 + Math.max(gh + 3, h * 0.2), gw, gh, -0.12, M.gloss * 0.95);
        if (Math.min(w, h) >= 16) S.glint(g, -w / 2 + Math.max(5, w * 0.08), -h / 2 + Math.max(4.5, h * 0.1), 1.3);
      }
    } else if (mat === 'stone') {
      // stone's gloss is weak (0.2): one short crisp arc on a boulder. Blocks and wedges have none; their lit edge
      // and their facet planes do that work (a streak under the top edge made them look like moulded tiles)
      if (ball) { var gl = new Path2D(); gl.arc(0, 0, R * 0.7, -2.7, -2.1); g.save(); g.globalAlpha *= M.gloss * 2.2; S.outline(g, Math.max(2, R * 0.12), P.light, gl); g.restore(); }
    }
    if (mat === 'wood') woodDamage(g, sil, shape, w, h, stage, seed);
    else if (mat === 'stone') stoneDamage(g, sil, shape, w, h, stage, seed);
    else glassDamage(g, sil, shape, w, h, stage, seed);
    if (sil.bite) {                                           // the fresh break shows pale
      g.save(); g.clip(sil.path);
      g.beginPath(); g.moveTo(sil.bite[0][0], sil.bite[0][1]);
      for (var i = 1; i < sil.bite.length; i++) g.lineTo(sil.bite[i][0], sil.bite[i][1]);
      S.outline(g, clamp(Math.min(w, h) * 0.2, 4, 8), alpha(M.chip, mat === 'glass' ? 0.9 : 0.8));
      g.restore();
    }
    S.outline(g, LINE, P.ink, sil.path);
    if (sil.bite && mat === 'wood') {                         // splinters standing out of the break
      var b = sil.bite, s1 = b[1], s2 = b[3], ox = s1[0] * 0.2, oy = s1[1] * 0.2, n = Math.hypot(ox, oy) || 1, k = clamp(Math.min(w, h) * 0.2, 4, 8) / n;
      g.beginPath(); g.moveTo(s1[0], s1[1]); g.lineTo(s1[0] + ox * k * 0.7 + 2, s1[1] + oy * k * 0.7 - 2); g.moveTo(s2[0], s2[1]); g.lineTo(s2[0] + ox * k - 1, s2[1] + oy * k + 1);
      S.outline(g, 5, P.ink); S.outline(g, 2, M.chip);
    }
  }

  W.drawBlock = function (g, mat, shape, w, h, dmg, seed) {
    if (!S.mat[mat]) mat = 'wood';
    if (shape !== 'ball' && shape !== 'tri') shape = 'box';
    w = Math.max(4, Math.round(w * 2) / 2); h = shape === 'ball' ? w : Math.max(4, Math.round((h || w) * 2) / 2);
    var stage = S.dmgStage(dmg || 0); seed = (seed | 0);
    var deep = mat === 'glass' && curTheme === 'snow';
    blit(g, mat + (deep ? '~' : '|') + shape + '|' + w + '|' + h + '|' + stage + '|' + seed, w, h, 9, function (x) { paintBlock(x, mat, shape, w, h, stage, seed, deep); });
  };

  W.debris = function (mat) {
    if (mat === 'stone') return { colours: [P.stone, P.stoneShade, P.stoneHi, S.mat.stone.chip], shape: 'chip' };
    if (mat === 'glass') return { colours: [P.glass, P.glassHi, P.white, P.glassShade], shape: 'shard' };
    if (mat === 'barrel') return { colours: [P.wood, P.woodShade, P.berry, P.iron], shape: 'splinter' };
    if (mat === 'iron' || mat === 'spring') return { colours: [P.brass, P.brassHi, P.iron, P.copper], shape: 'chip' };
    return { colours: [P.wood, P.woodShade, P.woodHi, S.mat.wood.chip], shape: 'splinter' };
  };

  /* ================================================================== props ====================================== */

  function paintCrate(g, w, h, stage, seed) {
    var M = S.mat.wood, x = -w / 2, y = -h / 2, T = Math.min(w, h), fb = clamp(T * 0.17, 6, 12), r = rand(seed + 7), i, sx;
    var pw = w - fb * 2, ph = h - fb * 2, px = x + fb, py = y + fb;
    // nothing of the crate reaches outside its collision box, so crates sit flush against blocks and each other
    var sil = silhouette('wood', 'box', w, h, stage, seed + 900);
    S.lit(g, sil.path, shade(M.base, 0.05), {
      r: clamp(T / 2, 11, 30), core: 0.2, edge: 0.1, bounce: 0.06, outline: false,
      paint: function (g) {
        // the frame: four boards with their grain
        g.beginPath();
        for (i = 0; i < 2; i++) {
          var yy = i ? y + h - fb : y, xx = i ? x + w - fb : x;
          g.moveTo(x + 2, yy + fb * 0.36); g.lineTo(x + w * (0.5 + r() * 0.4), yy + fb * 0.4); g.moveTo(x + w * r() * 0.4, yy + fb * 0.68); g.lineTo(x + w - 2, yy + fb * 0.64);
          g.moveTo(xx + fb * 0.36, y + fb + 2); g.lineTo(xx + fb * 0.4, y + h * (0.5 + r() * 0.3)); g.moveTo(xx + fb * 0.68, y + h * (0.2 + r() * 0.3)); g.lineTo(xx + fb * 0.64, y + h - fb - 2);
        }
        S.outline(g, HAIR, alpha(M.detail, 0.85));
        // the sunk panel of upright boards
        g.fillStyle = mix(M.base, M.shade, 0.5); g.fillRect(px, py, pw, ph);
        var nb = Math.max(2, Math.round(pw / 12));
        for (i = 0; i < nb; i++) { g.fillStyle = alpha(i % 2 ? M.hi : M.shade, 0.1 + r() * 0.12); g.fillRect(px + pw * i / nb, py, pw / nb, ph); }
        g.beginPath();
        for (i = 0; i < nb; i++) { var gx = px + pw * (i + 0.3 + r() * 0.4) / nb; g.moveTo(gx, py + ph * r() * 0.3); g.lineTo(gx + (r() - 0.5) * 2, py + ph * (0.6 + r() * 0.4)); }
        S.outline(g, HAIR, alpha(M.shade, 0.9));
        g.beginPath();
        for (i = 1; i < nb; i++) { g.moveTo(px + pw * i / nb, py); g.lineTo(px + pw * i / nb, py + ph); }
        S.outline(g, THIN, S.inkFor(M.base));
        // one diagonal brace across the panel: the big plain shape that says "crate" at phone size (no emblem)
        var bw2 = fb * 0.5, brace = new Path2D();
        brace.moveTo(px, py + ph - bw2 * 1.5); brace.lineTo(px + pw - bw2 * 1.5, py); brace.lineTo(px + pw, py); brace.lineTo(px + pw, py + bw2 * 1.5); brace.lineTo(px + bw2 * 1.5, py + ph); brace.lineTo(px, py + ph); brace.closePath();
        g.save(); g.translate(1.6, 2.2); g.fillStyle = alpha(P.shadow, 0.3); g.fill(brace); g.restore();
        g.fillStyle = shade(M.base, 0.04); g.fill(brace);
        g.beginPath(); g.moveTo(px + bw2 * 0.4, py + ph - bw2 * 0.9); g.lineTo(px + pw - bw2 * 0.9, py + bw2 * 0.4); S.outline(g, HAIR * 1.6, alpha(M.hi, 0.8));
        g.beginPath(); g.moveTo(px + pw * 0.3, py + ph * 0.76); g.lineTo(px + pw * 0.62, py + ph * 0.44); S.outline(g, HAIR, alpha(M.detail, 0.9));
        S.outline(g, THIN, S.inkFor(M.base), brace);
        // the frame casts a shadow into the panel on the lit side and catches light on the far lips
        g.fillStyle = alpha(P.shadow, 0.34); g.fillRect(px, py, pw, Math.min(4, ph * 0.14)); g.fillRect(px, py, Math.min(3.4, pw * 0.1), ph);
        g.fillStyle = alpha(M.hi, 0.75); g.fillRect(px, py + ph - 1.4, pw, 1.4); g.fillRect(px + pw - 1.4, py, 1.4, ph);
        g.beginPath(); g.rect(px, py, pw, ph);
        g.moveTo(x, y + fb); g.lineTo(px, y + fb); g.moveTo(x + w - fb, y + fb); g.lineTo(x + w, y + fb);
        g.moveTo(x, y + h - fb); g.lineTo(px, y + h - fb); g.moveTo(x + w - fb, y + h - fb); g.lineTo(x + w, y + h - fb);
        S.outline(g, THIN, S.inkFor(M.base));
        // iron corner plates
        var cp = fb * 1.55, plates = new Path2D();
        S.roundPoly(plates, [[x - 2, y - 2], [x + cp, y - 2], [x + cp, y + fb * 0.6], [x + fb * 0.6, y + cp], [x - 2, y + cp]], 1.5);
        S.roundPoly(plates, [[x + w + 2, y - 2], [x + w - cp, y - 2], [x + w - cp, y + fb * 0.6], [x + w - fb * 0.6, y + cp], [x + w + 2, y + cp]], 1.5);
        S.roundPoly(plates, [[x + w + 2, y + h + 2], [x + w - cp, y + h + 2], [x + w - cp, y + h - fb * 0.6], [x + w - fb * 0.6, y + h - cp], [x + w + 2, y + h - cp]], 1.5);
        S.roundPoly(plates, [[x - 2, y + h + 2], [x + cp, y + h + 2], [x + cp, y + h - fb * 0.6], [x + fb * 0.6, y + h - cp], [x - 2, y + h - cp]], 1.5);
        g.fillStyle = P.iron; g.fill(plates);
        g.save(); g.clip(plates); g.fillStyle = alpha(P.ironHi, 0.55); g.fillRect(x, y, w, 2.2); g.fillRect(x, y, 2.2, h); g.restore();
        S.outline(g, THIN, S.inkFor(P.iron), plates);
        var rv = Math.max(1.5, fb * 0.2), ro = fb * 0.5;
        S.rivet(g, x + ro, y + ro, rv, P.ironHi); S.rivet(g, x + w - ro, y + ro, rv, P.ironHi); S.rivet(g, x + w - ro, y + h - ro, rv, P.ironHi); S.rivet(g, x + ro, y + h - ro, rv, P.ironHi);
        if (stage >= 2) { g.fillStyle = alpha(P.shadow, stage === 3 ? 0.14 : 0.05); g.fillRect(x, y, w, h); }
        if (T >= 30) S.grain(g, null, 0.1, 1, [x, y, w, h]);
      }
    });
    woodDamage(g, sil, 'box', w, h, stage, seed + 900);
    if (sil.bite) { g.save(); g.clip(sil.path); g.beginPath(); g.moveTo(sil.bite[0][0], sil.bite[0][1]); for (i = 1; i < sil.bite.length; i++) g.lineTo(sil.bite[i][0], sil.bite[i][1]); S.outline(g, 6, alpha(M.chip, 0.8)); g.restore(); }
    S.outline(g, LINE, P.ink, sil.path);
  }

  function barrelGeom(w, h) {
    var br = w * 0.125, y0 = -h / 2 + br * 2.9, y1 = h / 2, tw = w * 0.385, bx = w - tw;
    return { br: br, y0: y0, y1: y1, tw: tw, bx: bx, ym: (y0 + y1) / 2,
      hw: function (v) { var q = 1 - v; return q * q * tw + 2 * q * v * bx + v * v * tw; },      // half width at v = 0 (top) .. 1 (bottom)
      berries: [[-0.62, 0.15], [0.62, 0.2], [0, 0.0], [-0.33, 0.95], [0.36, 1.0], [0.02, 1.8]] };
  }
  function barrelPath(G) {
    var p = new Path2D();
    p.moveTo(-G.tw + 2, G.y0); p.lineTo(G.tw - 2, G.y0); p.quadraticCurveTo(G.tw, G.y0, G.tw + 0.6, G.y0 + 2);
    p.quadraticCurveTo(G.bx, G.ym, G.tw + 0.6, G.y1 - 2); p.quadraticCurveTo(G.tw, G.y1, G.tw - 2, G.y1);
    p.lineTo(-G.tw + 2, G.y1); p.quadraticCurveTo(-G.tw, G.y1, -G.tw - 0.6, G.y1 - 2);
    p.quadraticCurveTo(-G.bx, G.ym, -G.tw - 0.6, G.y0 + 2); p.quadraticCurveTo(-G.tw, G.y0, -G.tw + 2, G.y0); p.closePath();
    return p;
  }
  function paintBarrel(g, w, h, stage, seed) {
    var M = S.mat.wood, G = barrelGeom(w, h), body = barrelPath(G), i, H = G.y1 - G.y0, r = rand(seed + 3);
    // the heap of boomberries, behind the rim
    for (i = G.berries.length - 1; i >= 0; i--) {
      var b = G.berries[i], bx = b[0] * G.tw, by = G.y0 - b[1] * G.br + G.br * 0.2;
      S.ball(g, bx, by, G.br * (i === 5 ? 1.02 : 0.95), i % 2 ? P.berry : shade(P.berry, 0.1), { w: THIN, gloss: 0.8 });
      g.fillStyle = P.berryShade; g.beginPath(); g.arc(bx + G.br * 0.15, by - G.br * 0.2, G.br * 0.16, 0, TAU); g.fill();
    }
    // the fuse: a dry tendril curling out of the heap
    var top = G.berries[5], fx = top[0] * G.tw + G.br * 0.5, fy = G.y0 - top[1] * G.br - G.br * 0.5, fuse = new Path2D();
    fuse.moveTo(fx, fy); fuse.quadraticCurveTo(fx + G.br * 1.6, fy - G.br * 1.2, fx + G.br * 1.9, fy + G.br * 0.2);
    S.outline(g, 4.6, P.ink, fuse); S.outline(g, 2, P.acorn, fuse);
    var tone = mix(M.base, P.copper, 0.16);
    S.lit(g, body, tone, {
      r: w * 0.5, core: 0.2, edge: 0.07, bounce: 0.05, outline: false,
      paint: function (g) {
        // staves: alternate tints between curved seams
        var us = [-1, -0.62, -0.22, 0.2, 0.6, 1];
        for (i = 0; i < 5; i++) {
          g.fillStyle = alpha(i % 2 ? M.hi : M.shade, i % 2 ? 0.16 : 0.12);
          g.beginPath(); g.moveTo(us[i] * G.tw, G.y0); g.quadraticCurveTo(us[i] * G.bx, G.ym, us[i] * G.tw, G.y1); g.lineTo(us[i + 1] * G.tw, G.y1); g.quadraticCurveTo(us[i + 1] * G.bx, G.ym, us[i + 1] * G.tw, G.y0); g.fill();
        }
        g.beginPath();
        for (i = 0; i < 9; i++) { var u = -0.85 + i * 0.21 + (r() - 0.5) * 0.06, a = r() * 0.5, c = a + 0.25 + r() * 0.3, q; for (var k = 0; k <= 4; k++) { var v = a + (c - a) * k / 4; q = 1 - v; var xx = u * (q * q * G.tw + 2 * q * v * G.bx + v * v * G.tw), yy = G.y0 + H * v; if (k) g.lineTo(xx, yy); else g.moveTo(xx, yy); } }
        S.outline(g, HAIR, alpha(M.detail, 0.8));
        g.beginPath();
        for (i = 1; i < 5; i++) { g.moveTo(us[i] * G.tw, G.y0); g.quadraticCurveTo(us[i] * G.bx, G.ym, us[i] * G.tw, G.y1); }
        S.outline(g, THIN, S.inkFor(tone));
        // the painted warning band with its badge
        var v0 = 0.36, v1 = 0.7, ya = G.y0 + H * v0, yb = G.y0 + H * v1, sag = H * 0.035;
        g.fillStyle = P.berry; g.beginPath(); g.moveTo(-w, ya); g.quadraticCurveTo(0, ya + sag * 2, w, ya); g.lineTo(w, yb); g.quadraticCurveTo(0, yb + sag * 2, -w, yb); g.fill();
        g.fillStyle = alpha(P.berryHi, 0.55); g.beginPath(); g.moveTo(-w, ya); g.quadraticCurveTo(0, ya + sag * 2, w, ya); g.lineTo(w, ya + 2.2); g.quadraticCurveTo(0, ya + sag * 2 + 2.2, -w, ya + 2.2); g.fill();
        g.beginPath(); g.moveTo(-w, ya); g.quadraticCurveTo(0, ya + sag * 2, w, ya); g.moveTo(-w, yb); g.quadraticCurveTo(0, yb + sag * 2, -w + w * 2, yb); S.outline(g, THIN, S.inkFor(P.berry));
        var cy = (ya + yb) / 2 + sag, cr = Math.min((yb - ya) * 0.42, w * 0.21);
        g.fillStyle = P.cream; g.beginPath(); g.arc(0, cy, cr, 0, TAU); g.fill(); S.outline(g, THIN, S.inkFor(P.berry));
        g.fillStyle = P.berryShade; g.beginPath(); g.arc(-cr * 0.36, cy + cr * 0.22, cr * 0.34, 0, TAU); g.arc(cr * 0.36, cy + cr * 0.22, cr * 0.34, 0, TAU); g.arc(0, cy - cr * 0.3, cr * 0.34, 0, TAU); g.fill();
        g.fillStyle = P.berryHi; g.beginPath(); g.arc(-cr * 0.44, cy + cr * 0.12, cr * 0.11, 0, TAU); g.arc(cr * 0.28, cy + cr * 0.12, cr * 0.11, 0, TAU); g.arc(-cr * 0.08, cy - cr * 0.4, cr * 0.11, 0, TAU); g.fill();
        // iron hoops, bowed as if seen from a little above
        var hh = Math.max(3.6, H * 0.1);
        [0.1, 0.83].forEach(function (v) {
          var yh = G.y0 + H * v, hp = new Path2D();
          hp.moveTo(-w, yh); hp.quadraticCurveTo(0, yh + sag * 2, w, yh); hp.lineTo(w, yh + hh); hp.quadraticCurveTo(0, yh + hh + sag * 2, -w, yh + hh); hp.closePath();
          g.fillStyle = P.iron; g.fill(hp);
          g.fillStyle = alpha(P.ironHi, 0.6); g.beginPath(); g.moveTo(-w, yh); g.quadraticCurveTo(0, yh + sag * 2, w, yh); g.lineTo(w, yh + 1.6); g.quadraticCurveTo(0, yh + sag * 2 + 1.6, -w, yh + 1.6); g.fill();
          S.outline(g, THIN, S.inkFor(P.iron), hp);
          var hwv = G.hw(v + 0.05);
          S.rivet(g, -hwv * 0.5, yh + hh * 0.5 + sag * 0.8, 1.5, P.ironHi); S.rivet(g, hwv * 0.5, yh + hh * 0.5 + sag * 0.8, 1.5, P.ironHi);
        });
        // the dark mouth of the barrel under the berries
        g.fillStyle = alpha(P.shadow, 0.3); g.fillRect(-w, G.y0, w * 2, 2.6);
        if (stage >= 2) { g.fillStyle = alpha(P.shadow, stage === 3 ? 0.14 : 0.05); g.fillRect(-w, -h, w * 2, h * 2); }
        S.grain(g, null, 0.1, 1, [-w / 2, -h / 2, w, h]);
      }
    });
    if (stage >= 1) {
      var sil = { path: body, c: [0, G.ym] };
      g.save(); g.translate(0, G.ym);                         // cracks run up the staves
      var sil2 = { path: new Path2D(), c: [0, 0] }; sil2.path.addPath(body, new DOMMatrix().translate(0, -G.ym));
      woodDamage(g, sil2, 'box', w * 0.9, H * 1.02, stage, seed + 40);
      g.restore();
    }
    S.outline(g, LINE, P.ink, body);
  }

  /* The spring pad: an iron coil between two copper plates (iron coils on a copper plate, STYLE.md). The coil is drawn
     as a helix seen from the side: the near half of each turn is a thick pale strand that climbs one way, the far half
     a thin dark strand that climbs the other way, and the sky shows through the gaps between them.
     No brass or honey here: honey is the colour of reward. */
  function paintSpring(g, w, h, press) {
    var x = -w / 2, bh = h * 0.21, th = h * 0.18, travel = (h - bh - th) * 0.62, ty = -h / 2 + travel * clamp(press || 0, 0, 1), i;
    var cw = w * 0.5, y0 = h / 2 - bh + 2, y1 = ty + th - 2.5, n = 5, dy = (y0 - y1) / n, cwid = clamp(dy * 0.66, 1.6, 3.3), ry = Math.min(dy * 0.55, 3.2), e = cwid * 1.5;
    var back = new Path2D(), front = new Path2D(), streak = new Path2D();
    for (i = 0; i < n; i++) {
      var ya = y0 - i * dy, yb = ya - dy;
      if (i % 2 === 0) {
        front.moveTo(-cw / 2, ya); front.bezierCurveTo(-cw / 2 - e, ya + ry * 1.5, cw / 2 + e, yb + ry * 1.7, cw / 2, yb);
        streak.moveTo(-cw * 0.3, ya + ry * 0.62 - cwid * 0.24); streak.quadraticCurveTo(-cw * 0.12, ya + ry * 0.78 - dy * 0.3 - cwid * 0.24, cw * 0.04, ya + ry * 0.76 - dy * 0.52 - cwid * 0.24);
      } else { back.moveTo(cw / 2, ya); back.bezierCurveTo(cw / 2 + e * 0.6, ya - ry * 1.5, -cw / 2 - e * 0.6, yb - ry * 1.3, -cw / 2, yb); }
    }
    if (dy > 1.6) { S.outline(g, cwid * 0.62 + 2.4, P.ink, back); S.outline(g, cwid * 0.62, P.ironShade, back); }
    S.outline(g, cwid + 2.8, P.ink, front); S.outline(g, cwid, mix(P.iron, P.ironHi, 0.45), front);
    g.save(); g.translate(0, cwid * 0.3); S.outline(g, cwid * 0.36, P.iron, front); g.restore();
    if (dy > 2.4) S.outline(g, Math.max(0.9, cwid * 0.32), P.light, streak);    // the hard streak of polished metal
    // the heavy copper foot plate, on an iron skid
    var foot = S.path(function (p) { S.roundPoly(p, [[x + w * 0.07, h / 2 - bh], [x + w * 0.93, h / 2 - bh], [x + w, h / 2], [x, h / 2]], [3, 3, 2.5, 2.5]); });
    S.lit(g, foot, P.copper, { r: 14, core: 0.2, edge: 0.1, outline: false, paint: function (g) {
      g.fillStyle = alpha(P.copperHi, 0.55); g.fillRect(x, h / 2 - bh, w, bh * 0.3);
      g.fillStyle = P.iron; g.fillRect(x, h / 2 - bh * 0.3, w, bh * 0.3);
      g.fillStyle = alpha(P.shadow, 0.3); g.fillRect(-cw * 0.56, h / 2 - bh, cw * 1.12, bh * 0.3);
    } });
    S.outline(g, LINE, P.ink, foot);
    S.rivet(g, x + w * 0.13, h / 2 - bh * 0.52, Math.max(1.6, bh * 0.2), P.ironHi); S.rivet(g, x + w * 0.87, h / 2 - bh * 0.52, Math.max(1.6, bh * 0.2), P.ironHi);
    // the copper launch plate
    var tw = w * 0.92, plate = S.path(function (p) { S.roundPoly(p, [[-tw / 2, ty], [tw / 2, ty], [tw / 2 - w * 0.05, ty + th], [-tw / 2 + w * 0.05, ty + th]], [3, 3, 2.5, 2.5]); });
    S.lit(g, plate, mix(P.copper, P.copperHi, 0.25), { r: 13, core: 0.22, edge: 0.12, outline: false, paint: function (g) {
      g.fillStyle = alpha(P.copperHi, 0.8); g.fillRect(-tw / 2, ty, tw, th * 0.3);
      g.fillStyle = alpha(P.light, 0.55); g.beginPath(); g.moveTo(-tw * 0.3, ty + th); g.lineTo(-tw * 0.3 + th * 0.8, ty); g.lineTo(-tw * 0.3 + th * 0.8 + 5, ty); g.lineTo(-tw * 0.3 + 5, ty + th); g.fill();
      g.fillStyle = P.copperShade; g.fillRect(-tw / 2, ty + th * 0.74, tw, th);
    } });
    S.outline(g, LINE, P.ink, plate);
    S.rivet(g, -tw * 0.38, ty + th * 0.42, Math.max(1.5, th * 0.2), P.ironHi); S.rivet(g, tw * 0.38, ty + th * 0.42, Math.max(1.5, th * 0.2), P.ironHi);
  }

  W.drawProp = function (g, kind, s) {
    s = s || {};
    var D = FW.data && FW.data.props && FW.data.props[kind];
    var w = Math.round((s.w || (D ? D.w * 64 : kind === 'spring' ? 64 : kind === 'barrel' ? 45 : 51)) * 2) / 2;
    var h = Math.round((s.h || (D ? D.h * 64 : kind === 'spring' ? 32 : kind === 'barrel' ? 58 : 51)) * 2) / 2;
    var stage = S.dmgStage(s.dmg || 0), t = s.t || 0, sd = Math.abs(s.seed | 0) % 4;      // four variants of each prop
    if (kind === 'spring') {
      if (s.press) { paintSpring(g, w, h, s.press); return; }
      blit(g, 'spring|' + w + '|' + h, w, h, 6, function (x) { paintSpring(x, w, h, 0); });
    } else if (kind === 'barrel') {
      var G = barrelGeom(w, h), cy = G.y0 - G.br * 0.6, pulse = s.lit ? 0.5 + 0.5 * Math.sin(t * 17) : 0;
      // lit: a small tight glow (1.4 barrel radii), so the neighbours and the ground line stay readable
      if (s.lit) glowAt(g, 0, 0, w * 0.7, P.ember, 0.3 + pulse * 0.25);
      blit(g, 'barrel|' + w + '|' + h + '|' + stage + '|' + sd, w, h, 9, function (x) { paintBarrel(x, w, h, stage, 5 + sd * 13); });
      // the berries glow gently all the time
      var breathe = 0.5 + 0.5 * Math.sin(t * 2.3 + w);
      glowAt(g, 0, cy, w * (s.lit ? 0.42 : 0.55), s.lit ? P.ember : P.berryHi, s.lit ? 0.4 + pulse * 0.4 : 0.22 + breathe * 0.16);
      var top = G.berries[5], fx = top[0] * G.tw + G.br * 2.4, fy = G.y0 - top[1] * G.br - G.br * 0.3;
      if (s.lit) {
        // the lit state is carried by a hot rim INSIDE the ink line (which stays) and by the burning fuse
        var body = barrelPath(G);
        g.save(); g.clip(body);
        g.globalAlpha *= 0.55 + pulse * 0.45;
        S.outline(g, 12, alpha(P.ember, 0.85), body); S.outline(g, 6, P.spark, body);
        g.restore();
        S.outline(g, LINE, P.ink, body);
        var fl = 0.7 + 0.3 * Math.sin(t * 43), sp = new Path2D();
        for (var q = 0; q < 5; q++) { var sa = q * 1.26 + Math.floor(t * 14) * 0.9, r0 = G.br * 0.75, r1 = G.br * (1.15 + 0.5 * hash(q, Math.floor(t * 14))); sp.moveTo(fx + Math.cos(sa) * r0, fy + Math.sin(sa) * r0); sp.lineTo(fx + Math.cos(sa) * r1, fy + Math.sin(sa) * r1); }
        glowAt(g, fx, fy, G.br * 1.9 * fl, P.ember, 0.9);
        S.outline(g, 1.5, P.spark, sp);
        g.beginPath(); g.arc(fx, fy, G.br * 0.5 * fl, 0, TAU); g.fillStyle = P.ember; g.fill();
        g.fillStyle = P.spark; g.beginPath(); g.arc(fx, fy, G.br * 0.26 * fl, 0, TAU); g.fill();
      } else {
        g.fillStyle = P.ember; g.beginPath(); g.arc(fx, fy, 1.5, 0, TAU); g.fill();
      }
    } else {
      blit(g, 'crate|' + w + '|' + h + '|' + stage + '|' + sd, w, h, 10, function (x) { paintCrate(x, w, h, stage, 5 + sd * 13); });
    }
  };

  /* ================================================================== the sling ================================== */

  function restPx() {
    var d = FW.data && FW.data.sling && FW.data.sling.rest;
    return d ? { x: d.x * 64, y: -Math.abs(d.y) * 64 } : { x: 0, y: -112 };
  }
  function bez(A, t) {
    var q = 1 - t, a = q * q * q, b = 3 * q * q * t, c = 3 * q * t * t, d = t * t * t;
    return [a * A[0][0] + b * A[1][0] + c * A[2][0] + d * A[3][0], a * A[0][1] + b * A[1][1] + c * A[2][1] + d * A[3][1]];
  }
  function bezTan(A, t) {
    var q = 1 - t, a = 3 * q * q, b = 6 * q * t, c = 3 * t * t;
    var x = a * (A[1][0] - A[0][0]) + b * (A[2][0] - A[1][0]) + c * (A[3][0] - A[2][0]), y = a * (A[1][1] - A[0][1]) + b * (A[2][1] - A[1][1]) + c * (A[3][1] - A[2][1]), n = Math.hypot(x, y) || 1;
    return [x / n, y / n];
  }
  /* a tapering limb along the cubic A, w0 wide at the start and w1 at the end, with a rounded tip. Besides the outline
     it returns the shaded band (on whichever side faces away from the light at each point) and the lit band, as plain
     polygons, so the sling needs no clipping at all: it is drawn live every frame. */
  function limb(A, w0, w1, n) {
    var p = new Path2D(), sh = new Path2D(), hi = new Path2D(), L = [], Rr = [], sL = [], sR = [], hL = [], hR = [], i, ax = 0.6, ay = 0.8;
    for (i = 0; i <= n; i++) {
      var t = i / n, c = bez(A, t), d = bezTan(A, t), hw = lerp(w0, w1, Math.pow(t, 0.8)) / 2, nx = d[1], ny = -d[0], k = nx * ax + ny * ay;
      L.push([c[0] + nx * hw, c[1] + ny * hw]); Rr.push([c[0] - nx * hw, c[1] - ny * hw]);
      var kl = Math.max(0, k), kr = Math.max(0, -k);
      sL.push([c[0] + nx * hw * (1 - 0.72 * kl), c[1] + ny * hw * (1 - 0.72 * kl)]); sR.push([c[0] - nx * hw * (1 - 0.72 * kr), c[1] - ny * hw * (1 - 0.72 * kr)]);
      hL.push([c[0] + nx * hw * (1 - 0.5 * kr), c[1] + ny * hw * (1 - 0.5 * kr)]); hR.push([c[0] - nx * hw * (1 - 0.5 * kl), c[1] - ny * hw * (1 - 0.5 * kl)]);
    }
    function strip(q, a, b) { q.moveTo(a[0][0], a[0][1]); for (var m = 1; m <= n; m++) q.lineTo(a[m][0], a[m][1]); for (m = n; m >= 0; m--) q.lineTo(b[m][0], b[m][1]); q.closePath(); }
    p.moveTo(L[0][0], L[0][1]);
    for (i = 1; i <= n; i++) p.lineTo(L[i][0], L[i][1]);
    var e = bez(A, 1), dt = bezTan(A, 1);
    p.quadraticCurveTo(e[0] + dt[0] * w1 * 0.7, e[1] + dt[1] * w1 * 0.7, Rr[n][0], Rr[n][1]);
    for (i = n - 1; i >= 0; i--) p.lineTo(Rr[i][0], Rr[i][1]);
    p.closePath();
    strip(sh, L, sL); strip(sh, Rr, sR); strip(hi, L, hL); strip(hi, Rr, hR);
    return { path: p, sh: sh, hi: hi };
  }
  /* The sapling is one tapering bow: thick at the root, thin as a finger at the tip, leaning towards the targets and
     arching back over the pouch, which hangs from it by two vines (one tied at the tip, one a little way back). It
     is alive: the whole upper half bends towards the pouch in proportion to the pull (the tip travels about 0.8 m at
     full pull), and when the pull is let go it whips through its resting shape and swings a few times. The engine's
     own pouch kick moves the trunk too, because the bend follows the pouch; `whip` covers hosts that simply put the
     pouch back at rest. drawSling stays a pure function of (s) apart from this short memory and the theme last
     drawn by drawBackground or drawGround (s.theme overrides it), which tints the leaves. */
  var whip = { t: -1, dx: 0, dy: 0, mag: 0, relT: -9, rx: 0, ry: 0 }, curTheme = 'meadow', T2 = 0.77;
  function slingGeom(s) {
    var R = restPx(), k = -R.y / 112, t = s.t || 0;
    var px = s.px === undefined ? R.x : s.px, py = s.py === undefined ? R.y : s.py;
    var dx = px - R.x, dy = py - R.y, pull = Math.hypot(dx, dy), mp = ((FW.data && FW.data.sling && FW.data.sling.maxPull) || 1.6) * 64;
    if (t !== whip.t) {
      var dt = t - whip.t;
      if (dt > 0 && dt < 0.25 && whip.mag > 16 * k && pull < whip.mag * 0.15) { whip.relT = t; whip.rx = whip.dx; whip.ry = whip.dy; }
      else if (dt < 0) whip.relT = -9;
      whip.t = t; whip.dx = dx; whip.dy = dy; whip.mag = pull;
    }
    var age = t - whip.relT, wx = 0, wy = 0;
    if (age >= 0 && age < 1.8) { var e = Math.exp(-3.6 * age) * Math.cos(17 * age); wx = whip.rx * e; wy = whip.ry * e; }
    var sway = noise(t * 0.6, 3) * 1.8 * k, bx = (dx + wx) * 0.52 + sway, by = (dy + wy) * 0.46 + noise(t * 0.5, 9) * 0.8 * k;
    var bn = Math.hypot(bx, by), bmax = 76 * k; if (bn > bmax) { bx *= bmax / bn; by *= bmax / bn; }
    // the bow: the root leans out towards the targets, the belly passes clear of the loaded hero, and the tip comes
    // back over the pouch. Every control point above the root moves with the pull, so the whole upper half bends.
    var A = [[-12 * k, 8 * k], [46 * k + bx * 0.2, -30 * k + by * 0.12], [78 * k + bx * 0.66, R.y - 58 * k + by * 0.56], [R.x - 30 * k + bx, R.y - 64 * k + by]];
    var b0 = bez(A, 0.34), sb = 0.16;
    var B = [b0, [b0[0] + 15 * k + bx * sb, b0[1] - 2 * k], [b0[0] + 27 * k + bx * sb * 1.6, b0[1] - 12 * k + by * sb], [b0[0] + 31 * k + bx * sb * 2, b0[1] - 27 * k + by * sb * 2]];
    var loaded = !!s.loaded, tension = clamp(pull / mp, 0, 1.3);
    // an empty pouch hangs lower, open like a little hammock, so that trunk, vines and pouch are three clear shapes
    var hr = loaded ? (s.r || 27) : 14 * k, cy = loaded ? py : py + 12 * k * (1 - clamp(tension * 2.5, 0, 1));
    var tipA = bez(A, 0.975), tipB = bez(A, T2), M = [(tipA[0] + tipB[0]) / 2, (tipA[1] + tipB[1]) / 2];
    var ux = px - M[0], uy = cy - M[1], un = Math.hypot(ux, uy) || 1; ux /= un; uy /= un;
    var th = Math.atan2(uy, ux), sp = loaded ? 1.0 : 1.22, re = hr + 2 * k;
    // With a hero aboard, the vines run to the back of the pouch BEHIND the hero (they are drawn in the back layer),
    // so no strap ever crosses the hero or closes a ring round it; an empty pouch shows them tied to its two tips.
    var vr = loaded ? hr * 0.5 : re, va = loaded ? 0.75 : sp;
    var e1 = [px + Math.cos(th + va) * vr, cy + Math.sin(th + va) * vr], e2 = [px + Math.cos(th - va) * vr, cy + Math.sin(th - va) * vr];
    // each vine takes the end on its own side of the pull, so the two never cross
    var sA = ux * (tipA[1] - cy) - uy * (tipA[0] - px), sB = ux * (tipB[1] - cy) - uy * (tipB[0] - px), swap = sA < sB;
    var th0 = S.world[s.theme] ? s.theme : curTheme;
    return { R: R, k: k, t: t, px: px, py: cy, pull: tension, bx: bx, by: by, bend: Math.min(1, bn / (44 * k)), A: A, B: B, b0: b0, tipA: tipA, tipB: tipB,
      th: th, sp: sp, hr: hr, loaded: loaded, endA: swap ? e2 : e1, endB: swap ? e1 : e2, look: slingLook(th0) };
  }
  var BARK = mix(P.bark, P.barkHi, 0.45), BARK_SH = mix(mix(P.bark, P.barkHi, 0.45), P.shadow, 0.42), BARK_HI = mix(P.barkHi, P.light, 0.3);
  /* the sapling's leaves take the colour of the world it grows in: fresh in the meadow, deeper on the pine ridge, dark
     teal in the marsh at dusk, and few and frosted in the snow. All from the palette and the world's ground colours. */
  var lookCache = {};
  function slingLook(theme) {
    var L = lookCache[theme];
    if (L) return L;
    var G = S.world[theme].ground, leaf = P.leaf, n = 1;
    if (theme === 'pine') leaf = mix(P.leaf, G.topShade, 0.4);
    else if (theme === 'marsh') leaf = mix(mix(P.leaf, G.top, 0.55), P.shadow, 0.12);
    else if (theme === 'snow') { leaf = mix(mix(P.leaf, P.acorn, 0.25), G.topShade, 0.55); n = 0.5; }
    L = lookCache[theme] = { leaf: leaf, leaf2: shade(leaf, 0.12), leafSh: mix(leaf, mix(P.leafShade, P.shadow, theme === 'meadow' ? 0 : 0.25), 0.7), sparse: n < 1,
      vine: mix(leaf, P.acornHi, 0.5), vineSh: mix(mix(leaf, P.leafShade, 0.6), P.barkShade, 0.45), frost: theme === 'snow' ? G.topHi : null,
      pouch: mix(P.leaf, leaf, 0.7), pouchSh: mix(mix(P.leaf, leaf, 0.7), P.leafShade, 0.75), pouchBack: mix(mix(P.leafShade, leaf, 0.3), P.shadow, 0.25) };
    if (theme === 'snow') { L.pouch = mix(P.leaf, leaf, 0.88); L.pouchSh = mix(L.pouch, P.shadow, 0.32); L.pouchBack = mix(L.pouch, P.shadow, 0.5); }
    return L;
  }
  function paintLimb(g, lm, ticks) {
    g.fillStyle = BARK; g.fill(lm.path);
    g.fillStyle = BARK_SH; g.fill(lm.sh);
    g.fillStyle = BARK_HI; g.fill(lm.hi);
    if (ticks) S.outline(g, HAIR, alpha(P.barkShade, 0.75), ticks);
    S.outline(g, LINE, P.ink, lm.path);
  }
  function barkTicks(A, w0, w1, n, seed) {
    var p = new Path2D();
    for (var i = 0; i < n; i++) {
      var t = (i + 0.3 + hash(i, seed) * 0.5) / n * 0.9, c = bez(A, t), d = bezTan(A, t), hw = lerp(w0, w1, t) / 2, o = (hash(i, seed + 5) - 0.5) * hw * 1.1, l = 2.5 + hash(i, seed + 9) * 3;
      p.moveTo(c[0] + d[1] * o - d[0] * l, c[1] - d[0] * o - d[1] * l); p.lineTo(c[0] + d[1] * o + d[0] * l, c[1] - d[0] * o + d[1] * l);
    }
    return p;
  }
  function leafShape(g, x, y, ang, len, colour, wd, dark, frost) {
    var c = Math.cos(ang), sn = Math.sin(ang);
    function X(u, v) { return x + (u * c - v * sn) * len; } function Y(u, v) { return y + (u * sn + v * c) * len; }
    g.beginPath(); g.moveTo(X(-0.06, 0), Y(-0.06, 0)); g.quadraticCurveTo(X(0.42, -0.46), Y(0.42, -0.46), X(1, 0), Y(1, 0)); g.quadraticCurveTo(X(0.42, 0.46), Y(0.42, 0.46), X(-0.06, 0), Y(-0.06, 0)); g.closePath();
    g.fillStyle = colour; g.fill();
    // the half that faces away from the light is darker
    var lo = c * 0.8 - sn * 0.6 >= 0 ? 1 : -1;
    g.fillStyle = dark || mix(colour, P.leafShade, 0.7);
    g.beginPath(); g.moveTo(X(0, 0), Y(0, 0)); g.quadraticCurveTo(X(0.42, 0.44 * lo), Y(0.42, 0.44 * lo), X(1, 0), Y(1, 0)); g.closePath(); g.fill();
    if (frost) {                                              // rime along the lit edge
      g.fillStyle = frost; g.beginPath(); g.moveTo(X(0.1, -0.1 * lo), Y(0.1, -0.1 * lo)); g.quadraticCurveTo(X(0.44, -0.46 * lo), Y(0.44, -0.46 * lo), X(0.96, 0), Y(0.96, 0)); g.quadraticCurveTo(X(0.46, -0.24 * lo), Y(0.46, -0.24 * lo), X(0.1, -0.1 * lo), Y(0.1, -0.1 * lo)); g.fill();
    }
    if (len > 12) { g.beginPath(); g.moveTo(X(0.06, 0), Y(0.06, 0)); g.lineTo(X(0.82, 0), Y(0.82, 0)); S.outline(g, HAIR, S.inkFor(colour)); }
    g.beginPath(); g.moveTo(X(-0.06, 0), Y(-0.06, 0)); g.quadraticCurveTo(X(0.42, -0.46), Y(0.42, -0.46), X(1, 0), Y(1, 0)); g.quadraticCurveTo(X(0.42, 0.46), Y(0.42, 0.46), X(-0.06, 0), Y(-0.06, 0)); g.closePath();
    S.outline(g, wd || THIN, P.ink);
  }
  /* the leaves trail: as the sapling bends one way they swing round to point the other way, like a flag */
  function trailAng(a, G) {
    if (G.bend < 0.02) return a;
    var want = Math.atan2(-G.by, -G.bx), d = mod(want - a + Math.PI, TAU) - Math.PI;
    return a + d * 0.6 * G.bend;
  }
  function leafOn(g, A, t, side, len, G, i) {
    var c = bez(A, t), d = bezTan(A, t), a = Math.atan2(d[1], d[0]) + side * (0.9 + noise(G.t * 1.1 + i * 3.7, 20 + i) * 0.22), K = G.look;
    leafShape(g, c[0], c[1], trailAng(a, G), len * G.k, i % 2 ? K.leaf : K.leaf2, THIN, K.leafSh, K.frost);
  }
  /* A vine from the sapling to its end of the pouch: two strands twisted round each other. The number of twists is
     fixed, so a stretched vine shows long lazy twists and a slack one tight ones, and it thins by 30 % at full pull.
     At most one small leaf grows on it (none in the snow), so the vine reads as a cord and not as foliage. */
  function vine(g, from, to, G, leaf, seed) {
    var k = G.k, dx = to[0] - from[0], dy = to[1] - from[1], len = Math.hypot(dx, dy) || 1, tension = clamp(G.pull, 0, 1), K = G.look;
    var wd = 4.8 * k * (1 - 0.3 * tension), sagY = 7 * k * (1 - clamp(tension * 4, 0, 1)) * Math.min(1, Math.abs(dx) / (12 * k) + 0.25), n = clamp(Math.ceil(len / (3.2 * k)), 6, 60), tw = 4.5;
    var amp = wd * 0.4, s1 = new Path2D(), s2 = new Path2D(), i, pts = [];
    for (i = 0; i <= n; i++) {
      var u = i / n, q = 1 - u, cx = from[0] + dx * u, cy = from[1] + dy * u + sagY * 4 * u * q * 0.5;
      var tx = dx, ty = dy + sagY * 2 * (1 - 2 * u), tn = Math.hypot(tx, ty) || 1, nx = -ty / tn, ny = tx / tn;
      var o = Math.sin(u * tw * TAU / 2 + seed) * amp * Math.min(1, Math.min(u, q) * 8 + 0.25);
      pts.push([cx, cy, nx, ny]);
      if (i) { s1.lineTo(cx + nx * o, cy + ny * o); s2.lineTo(cx - nx * o, cy - ny * o); } else { s1.moveTo(cx + nx * o, cy + ny * o); s2.moveTo(cx - nx * o, cy - ny * o); }
    }
    var sw = wd * 0.62;
    S.outline(g, sw + 2.8, P.ink, s1); S.outline(g, sw + 2.8, P.ink, s2);
    S.outline(g, sw, K.vineSh, s2); S.outline(g, sw, K.vine, s1);
    if (leaf && !K.sparse) {                                   // pressed flatter against the vine as it tightens
      var at = pts[Math.round(n * 0.42)], side = seed > 1 ? -1 : 1, a = Math.atan2(-dy, -dx) + side * (0.95 - 0.55 * tension) + noise(G.t * 1.3 + seed, 31) * 0.15;
      leafShape(g, at[0], at[1], a, (9.5 - 1.5 * tension) * k, K.leaf, HAIR * 1.5, K.leafSh);
    }
  }
  function binding(g, A, G, t0) {        // vine wound round the sapling where a vine is tied on
    var p = new Path2D();
    for (var i = 0; i < 3; i++) { var t = t0 + (i - 1) * 0.026, c = bez(A, t), d = bezTan(A, t), hw = lerp(21, 4.2, Math.pow(t, 0.8)) / 2 * G.k + 1.2 * G.k; p.moveTo(c[0] + d[1] * hw, c[1] - d[0] * hw); p.lineTo(c[0] - d[1] * hw, c[1] + d[0] * hw); }
    S.outline(g, 4.6, P.ink, p); S.outline(g, 2, G.look.vine, p);
  }
  /* The pouch is one broad leaf, a cradle under the lower third of the hero (its far side from the sapling's tip) with
     pointed ends where the vines are knotted on. back = the darker far half, drawn behind the hero; front = the near lip. */
  function pouch(g, G, front) {
    var n = 12, hr = G.hr, k = G.k, out = [], inn = [], i, loaded = G.loaded, re = hr + 2 * k, K = G.look;
    for (i = 0; i <= n; i++) {
      var u = i / n, a = G.th - G.sp + G.sp * 2 * u, bulge = Math.pow(Math.sin(Math.PI * u), 0.75);
      var ro = re + ((loaded ? 5.5 : 4.5) + (front ? 0 : 1.8)) * k * bulge, ri = re - (loaded ? (front ? 7 : 11) : (front ? 6.5 : 9.5)) * k * bulge;
      out.push([G.px + Math.cos(a) * ro, G.py + Math.sin(a) * ro]); inn.push([G.px + Math.cos(a) * ri, G.py + Math.sin(a) * ri]);
    }
    var p = new Path2D(); p.moveTo(out[0][0], out[0][1]);
    for (i = 1; i <= n; i++) p.lineTo(out[i][0], out[i][1]);
    for (i = n - 1; i >= 1; i--) p.lineTo(inn[i][0], inn[i][1]);
    p.closePath();
    g.fillStyle = front ? K.pouch : K.pouchBack; g.fill(p);
    var mid = [];
    for (i = 0; i <= n; i++) mid.push([(out[i][0] + inn[i][0]) / 2, (out[i][1] + inn[i][1]) / 2]);
    if (front) {                                             // the outer half of the leaf, away from the light, is in shade
      g.fillStyle = K.pouchSh; g.beginPath(); g.moveTo(mid[0][0], mid[0][1]);
      for (i = 1; i <= n; i++) g.lineTo(mid[i][0], mid[i][1]);
      for (i = n; i >= 0; i--) g.lineTo(out[i][0], out[i][1]);
      g.fill();
      g.beginPath(); g.moveTo(mid[1][0], mid[1][1]);
      for (i = 2; i < n; i++) g.lineTo(mid[i][0], mid[i][1]);
      for (i = 3; i < n - 1; i += 2) { g.moveTo(mid[i][0], mid[i][1]); g.lineTo((inn[i + 1][0] + mid[i + 1][0]) / 2, (inn[i + 1][1] + mid[i + 1][1]) / 2); }
      S.outline(g, HAIR, S.inkFor(K.pouch));
    }
    S.outline(g, LINE, P.ink, p);
    if (front && !loaded) for (i = 0; i <= n; i += n) {       // the knots
      g.beginPath(); g.arc(out[i][0], out[i][1], 2.7 * k, 0, TAU); g.fillStyle = K.vine; g.fill(); S.outline(g, THIN, P.ink);
    }
  }

  W.drawSling = function (g, layer, s) {
    s = s || {};
    var G = slingGeom(s), k = G.k;
    if (layer === 'back') {
      mistAt(g, 4 * k, 2, 38 * k, 6 * k, P.shadow, 0.4);
      // the trunk grows out of the soil: it is cut off at the ground line, three roots flare out from its foot, and
      // the ground's ink line is drawn again over the lot
      var roots = new Path2D();
      roots.moveTo(-9 * k, -12 * k); roots.quadraticCurveTo(-13 * k, -3 * k, -29 * k, 0); roots.lineTo(-4 * k, 0); roots.closePath();
      roots.moveTo(6 * k, -8 * k); roots.quadraticCurveTo(14 * k, -3 * k, 30 * k, 0); roots.lineTo(4 * k, 0); roots.closePath();
      roots.moveTo(14 * k, -6 * k); roots.quadraticCurveTo(26 * k, -5 * k, 41 * k, 0); roots.lineTo(18 * k, 0); roots.closePath();
      g.fillStyle = BARK_SH; g.fill(roots); S.outline(g, LINE, P.ink, roots);
      // a short side shoot on the outside of the bend, behind the trunk
      paintLimb(g, limb(G.B, 7 * k, 3.4 * k, 10), null);
      leafOn(g, G.B, 0.55, -1, 16, G, 3);
      leafOn(g, G.B, 0.97, 0.3, 17, G, 4);
      g.save(); g.beginPath(); g.rect(-400 * k, -600 * k, 800 * k, 600 * k); g.clip();
      paintLimb(g, limb(G.A, 21 * k, 4.2 * k, 24), barkTicks(G.A, 18 * k, 5 * k, 10, 4));
      g.restore();
      g.beginPath(); g.moveTo(-12 * k, -9 * k); g.quadraticCurveTo(-15 * k, -3 * k, -23 * k, -1.5 * k); g.moveTo(10 * k, -6 * k); g.quadraticCurveTo(15 * k, -3 * k, 24 * k, -1.5 * k);
      S.outline(g, HAIR * 1.5, alpha(BARK_HI, 0.8));
      g.beginPath(); g.moveTo(-35 * k, 0); g.lineTo(46 * k, 0); S.outline(g, LINE, P.ink);
      // a knot on the trunk, and a few leaves low down, well away from the vines
      var kn = bez(G.A, 0.2), kd = bezTan(G.A, 0.2);
      g.fillStyle = P.barkShade; g.beginPath(); g.ellipse(kn[0] + kd[1] * 1.5 * k, kn[1] - kd[0] * 1.5 * k, 2.8 * k, 4 * k, Math.atan2(kd[1], kd[0]) + 1.57, 0, TAU); g.fill();
      if (!G.look.sparse) { leafOn(g, G.A, 0.27, -1, 18, G, 0); leafOn(g, G.A, 0.56, 1, 17, G, 1); }
      else leafOn(g, G.A, 0.56, 1, 15, G, 1);
      binding(g, G.A, G, T2); binding(g, G.A, G, 0.945);
      // the far half of the pouch and both vines: everything that must pass BEHIND the hero
      pouch(g, G, false);
      vine(g, G.tipA, G.endA, G, true, 0.6);
      vine(g, G.tipB, G.endB, G, false, 2.4);
    } else pouch(g, G, true);
  };

  /* ================================================================== background: building the layers ============ */

  /* Every background layer is painted once into a strip that repeats sideways (period Pw logical px) and is then
     scrolled by its parallax factor. Logical px are CSS px at a 412 px tall screen; taller screens scale up. */
  var PARALLAX = [0.05, 0.12, 0.22, 0.36, 0.55], VERTICAL = [0.22, 0.32, 0.46, 0.62, 0.8], LAYER_RES = [1.25, 1.25, 1.5, 2, 2];

  function pCircle(p, x, y, r) { p.moveTo(x + r, y); p.arc(x, y, r, 0, TAU); }
  function pEllipse(p, x, y, rx, ry) { p.moveTo(x + rx, y); p.ellipse(x, y, rx, ry, 0, 0, TAU); }

  function crown(p, x, y, s, r) {                             // a round broadleaf tree
    var hgt = (21 + r() * 9) * s, wd = (11 + r() * 5) * s, n = 5 + Math.floor(r() * 3);
    p.rect(x - 1.5 * s, y - hgt * 0.5, 3 * s, hgt * 0.5 + 3);
    for (var j = 0; j < n; j++) { var a = j / n * TAU + r(); pCircle(p, x + Math.cos(a) * wd * 0.55, y - hgt * 0.7 + Math.sin(a) * hgt * 0.26, wd * (0.46 + r() * 0.24)); }
    pCircle(p, x, y - hgt * 0.74, wd * 0.72);
  }
  function bush(p, x, y, s, r) {
    var n = 3 + Math.floor(r() * 2);
    for (var j = 0; j < n; j++) pCircle(p, x + (j - (n - 1) / 2) * 5.5 * s + r() * 2 * s, y - (2 + r() * 3) * s, (4.5 + r() * 3) * s);
  }
  function poplar(p, x, y, s) { p.rect(x - s, y - 6 * s, 2 * s, 9 * s); pEllipse(p, x, y - 19 * s, 4.4 * s, 17 * s); }
  function fir(p, caps, x, y, hgt, wid, r, m) {               // a layered conifer; caps collects the snow on its boughs
    var tiers = clamp(Math.round(hgt / 9), 3, 7), stepY = hgt * 0.92 / tiers;
    p.rect(x - wid * 0.06, y - hgt * 0.2, wid * 0.12, hgt * 0.2 + 3);
    for (var k = 0; k < tiers; k++) {
      var top = y - hgt + k * stepY * 0.84, bot = top + stepY * 1.55, hw = wid * 0.5 * (0.24 + 0.76 * (k + 1) / tiers) * (0.9 + r() * 0.2), sag = stepY * 0.32;
      p.moveTo(x, top); p.lineTo(x + hw, bot); p.lineTo(x + hw * 0.5, bot - sag); p.lineTo(x, bot - sag * 0.4); p.lineTo(x - hw * 0.5, bot - sag); p.lineTo(x - hw, bot); p.closePath();
      if (caps) { caps.moveTo(x, top - 0.4); caps.lineTo(x + m * hw * 0.96, bot - 0.5); caps.lineTo(x + m * hw * 0.62, bot - sag * 1.2); caps.lineTo(x + m * hw * 0.3, top + (bot - top) * 0.74); caps.lineTo(x - m * hw * 0.12, top + (bot - top) * 0.42); caps.closePath(); }
    }
  }
  /* a tapering limb from (x0, y0) to (x1, y1), always wound the same way as every other shape in a silhouette (a
     silhouette is one path filled non-zero, so a shape wound the other way would cut a hole where it overlaps) */
  function taper(p, x0, y0, x1, y1, w0, w1) {
    var dx = x1 - x0, dy = y1 - y0, n = Math.hypot(dx, dy) || 1, nx = -dy / n, ny = dx / n;
    p.moveTo(x0 - nx * w0, y0 - ny * w0); p.lineTo(x1 - nx * w1, y1 - ny * w1); p.lineTo(x1 + nx * w1, y1 + ny * w1); p.lineTo(x0 + nx * w0, y0 + ny * w0); p.closePath();
  }
  /* a weeping willow: a thick trunk that forks, a ragged crown, and curtains of hanging strands of uneven length,
     longest at the sides. About 56 px tall at s = 1. */
  function willow(p, x, y, s, r) {
    var hgt = (50 + r() * 12) * s, lean = (r() - 0.5) * 12 * s, tw = (3.4 + r() * 1.2) * s, fx = x + lean * 0.5, fy = y - hgt * 0.46, cw = hgt * (0.4 + r() * 0.06);
    var cx = x + lean, drift = (r() - 0.5) * 0.24, j;
    p.moveTo(x - tw * 1.7, y + 3); p.quadraticCurveTo(x - tw * 0.8, y - hgt * 0.16, fx - tw * 0.62, fy); p.lineTo(fx + tw * 0.62, fy); p.quadraticCurveTo(x + tw * 0.9, y - hgt * 0.16, x + tw * 1.8, y + 3); p.closePath();
    for (j = -1; j <= 1; j++) taper(p, fx, fy + tw, cx + j * cw * (0.5 + r() * 0.16), y - hgt * (0.8 + r() * 0.1), tw * 0.62, tw * 0.3);
    var n = 6;
    for (j = 0; j < n; j++) { var u = j / (n - 1) * 2 - 1; pCircle(p, cx + u * cw * 0.82, y - hgt * (0.79 + 0.13 * (1 - u * u)) + (r() - 0.5) * hgt * 0.04, hgt * (0.12 + r() * 0.05) * (1 - 0.2 * Math.abs(u))); }
    var ns = Math.max(7, Math.round(cw * 2 / (3.3 * s)));
    for (j = 0; j < ns; j++) {
      var v = clamp((j + 0.2 + r() * 0.6) / ns * 2 - 1, -1, 1), sx = cx + v * cw * 1.04, top = y - hgt * (0.76 + 0.13 * (1 - v * v));
      var len = hgt * (0.26 + 0.44 * r()) * (0.5 + 0.5 * Math.abs(v)) * (Math.abs(v) < 0.3 ? 0.6 : 1) + hgt * 0.1, w0 = (1.5 + r() * 1.3) * s, dr = (drift + v * 0.1) * len;
      p.moveTo(sx - w0, top); p.lineTo(sx + w0, top); p.quadraticCurveTo(sx + w0 * 0.8 + dr * 0.3, top + len * 0.6, sx + dr, top + len); p.quadraticCurveTo(sx - w0 * 0.8 + dr * 0.3, top + len * 0.6, sx - w0, top); p.closePath();
    }
  }
  /* a dead tree leaning over the water: a bare tapering trunk with a broken top and two or three stubs of branch */
  function snag(p, x, y, hgt, lean, wd, r) {
    var tx = x + lean, ty = y - hgt, j;
    p.moveTo(x - wd * 1.7, y + 3); p.quadraticCurveTo(x - wd * 0.7 + lean * 0.16, y - hgt * 0.36, tx - wd * 0.34, ty + wd * 0.9); p.lineTo(tx - wd * 0.12, ty - wd * 0.5); p.lineTo(tx + wd * 0.1, ty + wd * 0.4); p.lineTo(tx + wd * 0.4, ty);
    p.quadraticCurveTo(x + wd * 0.9 + lean * 0.16, y - hgt * 0.36, x + wd * 1.8, y + 3); p.closePath();
    var sgn = lean >= 0 ? 1 : -1;
    for (j = 0; j < 3; j++) {
      var f = 0.46 + j * 0.17 + r() * 0.06, bx = x + lean * f * f * 0.9 + lean * 0.1 * f, by = y - hgt * f, side = j === 1 ? -sgn : sgn, bl = hgt * (0.2 - j * 0.04 + r() * 0.08), ex = bx + side * bl * 0.8, ey = by - bl * (0.55 + r() * 0.3);
      taper(p, bx, by, ex, ey, wd * (0.42 - j * 0.07), wd * 0.12);
      if (j < 2) taper(p, bx + (ex - bx) * 0.55, by + (ey - by) * 0.55, bx + (ex - bx) * 0.6 + side * bl * 0.1, ey - bl * 0.22, wd * 0.16, wd * 0.07);
    }
  }
  /* cottages and a round tower with a pointed cap, for a hilltop in the meadow; returns the roofs as a second path */
  function hamlet(p, roofs, x, y, s) {
    function house(hx, hw, hh, rh) {
      p.rect(hx - hw, y - hh, hw * 2, hh + 3);
      roofs.moveTo(hx - hw - 1.6 * s, y - hh + 0.6); roofs.lineTo(hx, y - hh - rh); roofs.lineTo(hx + hw + 1.6 * s, y - hh + 0.6); roofs.closePath();
    }
    house(x - 15 * s, 6 * s, 6.5 * s, 6 * s); house(x + 14 * s, 5 * s, 5.5 * s, 5 * s);
    p.rect(x - 12.4 * s, y - 15 * s, 2 * s, 5 * s);                                  // a chimney
    p.rect(x - 3.6 * s, y - 19 * s, 7.2 * s, 22 * s);                               // the tower
    roofs.moveTo(x - 5.6 * s, y - 18.4 * s); roofs.lineTo(x, y - 30 * s); roofs.lineTo(x + 5.6 * s, y - 18.4 * s); roofs.closePath();
    roofs.rect(x - 0.35 * s, y - 35 * s, 0.7 * s, 6 * s); roofs.moveTo(x + 0.35 * s, y - 35 * s); roofs.lineTo(x + 5.5 * s, y - 33.4 * s); roofs.lineTo(x + 0.35 * s, y - 31.8 * s); roofs.closePath();
    p.addPath(roofs);
  }
  function reed(p, x, y, hgt, lean, wd, head) {
    p.moveTo(x - wd, y + 2); p.quadraticCurveTo(x + lean * 0.25 - wd * 0.3, y - hgt * 0.6, x + lean, y - hgt); p.quadraticCurveTo(x + lean * 0.25 + wd, y - hgt * 0.5, x + wd, y + 2); p.closePath();
    if (head) { p.moveTo(x + lean * 0.86 + wd * 2.2, y - hgt * 0.84); p.ellipse(x + lean * 0.86, y - hgt * 0.84, wd * 2.1, hgt * 0.1, lean / hgt * 0.8, 0, TAU); }
  }
  function millBody(p, x, y, s) {
    p.moveTo(x - 6.2 * s, y + 3); p.lineTo(x - 3.7 * s, y - 24 * s); p.quadraticCurveTo(x, y - 32 * s, x + 3.7 * s, y - 24 * s); p.lineTo(x + 6.2 * s, y + 3); p.closePath();
  }
  /* the Old Pine, the landmark of the pine ridge: a giant with a bare leaning trunk and a crown of flat pads of
     foliage, nothing like the pointed firs round it */
  function oldPine(p, x, y, hgt, r) {
    var lean = hgt * 0.07, tw = hgt * 0.04, j;
    function cx(f) { return x + lean * Math.sin(f * 2.2); }
    p.moveTo(x - tw * 1.9, y + 3);
    for (j = 1; j <= 8; j++) { var f = j / 8 * 0.9; p.lineTo(cx(f) - tw * (1 - f * 0.62), y - hgt * f); }
    for (j = 8; j >= 1; j--) { f = j / 8 * 0.9; p.lineTo(cx(f) + tw * (1 - f * 0.62), y - hgt * f); }
    p.lineTo(x + tw * 2, y + 3); p.closePath();
    taper(p, cx(0.4), y - hgt * 0.4, cx(0.4) - hgt * 0.1, y - hgt * 0.47, tw * 0.3, tw * 0.1);      // two dead stubs
    taper(p, cx(0.52), y - hgt * 0.52, cx(0.52) + hgt * 0.08, y - hgt * 0.56, tw * 0.26, tw * 0.1);
    var pads = [[0.6, -0.2, 0.17], [0.66, 0.16, 0.2], [0.76, -0.1, 0.25], [0.84, 0.13, 0.19], [0.92, -0.02, 0.15], [0.985, 0.03, 0.08]];
    for (j = 0; j < pads.length; j++) {
      var q = pads[j], px = cx(q[0]) + q[1] * hgt, py = y - hgt * q[0], rx = q[2] * hgt, ry = hgt * 0.034, n = Math.max(3, Math.round(rx / (hgt * 0.035)));
      taper(p, cx(q[0] - 0.05), y - hgt * (q[0] - 0.05), px, py, tw * 0.36, tw * 0.16);
      pEllipse(p, px, py, rx, ry);
      for (var m = 0; m < n; m++) { var u = (m + 0.5) / n * 2 - 1; pCircle(p, px + u * rx * 0.86, py - ry * 0.5, ry * (1.25 + r() * 0.7) * (1 - 0.35 * u * u)); }
    }
  }
  function hut(p, x, y, s) {                                  // a thatched hut on stilts, for the marsh
    p.rect(x - 7 * s, y - 9 * s, 1.5 * s, 12 * s); p.rect(x + 5.5 * s, y - 9 * s, 1.5 * s, 12 * s); p.rect(x - 0.7 * s, y - 9 * s, 1.4 * s, 12 * s);
    p.rect(x - 9 * s, y - 10.5 * s, 18 * s, 1.8 * s);
    p.moveTo(x - 7.5 * s, y - 10 * s); p.lineTo(x - 7.5 * s, y - 17 * s); p.lineTo(x + 7.5 * s, y - 17 * s); p.lineTo(x + 7.5 * s, y - 10 * s); p.closePath();
    p.moveTo(x - 10.5 * s, y - 16 * s); p.quadraticCurveTo(x - 4 * s, y - 20 * s, x, y - 28 * s); p.quadraticCurveTo(x + 4 * s, y - 20 * s, x + 10.5 * s, y - 16 * s); p.closePath();
  }

  function Lay(theme, i, Pw, H) {
    this.theme = theme; this.Wd = S.world[theme]; this.i = i; this.Pw = Pw; this.H = H; this.col = this.Wd.layers[i]; this.footMix = i === 4 ? 0.12 : 0.4;
    this.sil = new Path2D(); this.after = []; this.lights = []; this.mill = null; this.top = H; this.raise = 0; this.anchor = null;
    this.r = rand(theme.length * 97 + i * 13 + 5); this.seed = theme.length * 31 + i * 7;
    this.m = this.Wd.sun.x > 0.5 ? 1 : -1;                    // which side the sun is on
  }
  Lay.prototype.ridge = function (lift, comps) {
    var Pw = this.Pw, H = this.H, seed = this.seed, cs = [], amp = 0, j, x;
    for (j = 0; j < comps.length; j++) { cs.push([Math.max(1, Math.round(Pw / comps[j][0])), comps[j][1], hash(j, seed) * TAU]); amp += comps[j][1]; }
    this.yAt = function (x) { var y = 0; for (var q = 0; q < cs.length; q++) y += cs[q][1] * Math.sin(TAU * cs[q][0] * x / Pw + cs[q][2]); return H - lift - y; };
    var p = this.sil; p.moveTo(-12, H + 4);
    for (x = -12; x <= Pw + 12; x += 4) p.lineTo(x, this.yAt(x));
    p.lineTo(Pw + 12, H + 4); p.closePath();
    this.top = Math.min(this.top, H - lift - amp);
  };
  /* slopes(lift, comps): a ridge line of long slopes. comps = [[period, height, dir], ...]: each is a saw-tooth that
     climbs slowly one way (dir 1: towards the right) and falls away quickly, with its corners rounded. */
  Lay.prototype.slopes = function (lift, comps) {
    var Pw = this.Pw, H = this.H, seed = this.seed, cs = [], amp = 0, j, x;
    for (j = 0; j < comps.length; j++) { cs.push([Math.max(1, Math.round(Pw / comps[j][0])), comps[j][1], comps[j][2], hash(j, seed + 3)]); amp += comps[j][1]; }
    this.yAt = function (x) {
      var y = 0;
      for (var q = 0; q < cs.length; q++) {
        var u = mod(cs[q][0] * x / Pw + cs[q][3], 1), a = 0.76; if (cs[q][2] < 0) u = 1 - u;
        var v = u < a ? u / a : 1 - (u - a) / (1 - a), e = u < a ? v * v * (3 - 2 * v) * 0.35 + v * 0.65 : v * v * (3 - 2 * v);
        y += cs[q][1] * e;
      }
      return H - lift - y;
    };
    var p = this.sil; p.moveTo(-12, H + 4);
    for (x = -12; x <= Pw + 12; x += 3) p.lineTo(x, this.yAt(x));
    p.lineTo(Pw + 12, H + 4); p.closePath();
    this.top = Math.min(this.top, H - lift - amp);
  };
  Lay.prototype.peaks = function (lift, spacing, hmin, hmax) {
    var Pw = this.Pw, H = this.H, r = this.r, n = Math.max(3, Math.round(Pw / spacing)), cell = Pw / n, base = [], peaks = [], k, c;
    for (k = 0; k < n; k++) {
      var x0 = k * cell, px = x0 + (0.34 + r() * 0.34) * cell, ph = hmin + r() * (hmax - hmin), py = H - lift - ph;
      var pk = { x: px, y: py, h: ph, v0: [x0, H - lift + r() * 6], s0: [x0 + (px - x0) * (0.4 + r() * 0.25), H - lift - ph * (0.3 + r() * 0.25)],
        s1: [px + (x0 + cell - px) * (0.35 + r() * 0.25), H - lift - ph * (0.36 + r() * 0.26)], n0: [x0 + (px - x0) * 0.82, py + ph * (0.1 + r() * 0.1)] };
      peaks.push(pk); base.push(pk.v0, pk.s0, pk.n0, [px, py], pk.s1);
      this.top = Math.min(this.top, py);
    }
    for (k = 0; k < n; k++) peaks[k].v1 = k + 1 < n ? peaks[k + 1].v0 : [Pw, peaks[0].v0[1]];
    var pts = [];
    for (c = -1; c <= 1; c++) for (k = 0; k < base.length; k++) pts.push([base[k][0] + c * Pw, base[k][1]]);
    this.yAt = function (x) {
      for (var q = 1; q < pts.length; q++) if (pts[q][0] >= x) { var a = pts[q - 1], b = pts[q]; return a[1] + (b[1] - a[1]) * (x - a[0]) / Math.max(0.001, b[0] - a[0]); }
      return H - lift;
    };
    var p = this.sil; p.moveTo(pts[0][0], H + 4);
    for (k = 0; k < pts.length; k++) p.lineTo(pts[k][0], pts[k][1]);
    p.lineTo(pts[pts.length - 1][0], H + 4); p.closePath();
    return peaks;
  };
  /* place(n, hw, fn): n things spread along the strip with some jitter; fn(x, r, k) builds one at x. Anything within
     hw of an end of the strip is built again one period away, from the same random numbers, so the strip tiles. */
  Lay.prototype.place = function (n, hw, fn, jitter) {
    var Pw = this.Pw, sd = Math.floor(this.r() * 1e6);
    for (var k = 0; k < n; k++) {
      var x = (k + 0.5 + (hash(k, sd) - 0.5) * (jitter === undefined ? 0.9 : jitter)) * Pw / n;
      fn.call(this, x, rand(sd + k * 17), k);
      if (x < hw) fn.call(this, x + Pw, rand(sd + k * 17), k);
      if (x > Pw - hw) fn.call(this, x - Pw, rand(sd + k * 17), k);
    }
  };
  /* wrapped(g, fn): run a drawing function for the strip and its two neighbours, so shapes may hang over the ends */
  Lay.prototype.wrapped = function (g, fn) {
    for (var c = -1; c <= 1; c++) { g.save(); g.translate(c * this.Pw, 0); fn(g); g.restore(); }
  };
  Lay.prototype.render = function (s, pr) {
    var Pw = this.Pw, H = this.H, Wd = this.Wd, col = this.col, i = this.i;
    var c = makeCanvas(Pw * s * pr, H * s * pr), g = c.getContext('2d'), kx = c.width / Pw, ky = c.height / H;
    var foot = mix(col, Wd.haze, this.footMix);
    g.setTransform(kx, 0, 0, ky, 0, 0);
    g.fillStyle = S.grad(g, 0, this.top, 0, H, [[0, col], [0.42, col], [1, foot]]);
    g.fill(this.sil);
    // light from the sun's side catches the crests: the sliver of the silhouette that its shifted copy does not cover
    var lit = this.litAlpha === undefined ? [0.2, 0.24, 0.28, 0.3, 0.3][i] : this.litAlpha;
    if (lit > 0) {
      var t = makeCanvas(c.width, c.height), x = t.getContext('2d'), dx = Math.round(-this.m * (this.litDx || 1.4 + i * 0.5) * kx), dy = Math.round((this.litDy || 1.6 + i * 0.6) * ky);
      x.drawImage(c, 0, 0); x.globalCompositeOperation = 'source-in'; x.fillStyle = this.litColour || mix(col, Wd.sun.glow, 0.55); x.fillRect(0, 0, t.width, t.height);
      x.globalCompositeOperation = 'destination-out';
      x.drawImage(c, dx, dy); x.drawImage(c, dx + c.width, dy); x.drawImage(c, dx - c.width, dy);
      g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = lit; g.drawImage(t, 0, 0); g.globalAlpha = 1; g.setTransform(kx, 0, 0, ky, 0, 0);
    }
    g.save(); g.clip(this.sil);
    for (var k = 0; k < this.after.length; k++) this.after[k](g);
    g.restore();
    return { canvas: c, Pw: Pw, H: H, foot: foot, lights: this.lights, mill: this.mill, raise: this.raise, col: col, anchor: this.anchor };
  };

  var BUILD = {
    meadow: function (L) {
      var i = L.i, Wd = L.Wd, x;
      /* Depth: the far downs stand high (their crest is nearly 60 % of the way up the sky on a phone held sideways)
         and pale; each nearer layer is a clear step lower and darker. The three nearest keep more of their own colour
         at the foot than the palette's standard fade, and the nearest is deepened towards the shadow colour, so the
         play field's own leaf green (brighter and more saturated than any of them) stays the strongest green. */
      if (i === 2) L.footMix = 0.3;
      if (i === 3) { L.col = mix(L.col, P.shadow, 0.07); L.footMix = 0.2; }
      if (i === 4) { L.col = mix(L.col, P.shadow, 0.17); L.footMix = 0.1; }
      function highest(f0, f1) { var bx = 0, by = 1e9; for (var x = L.Pw * f0; x < L.Pw * f1; x += 8) if (L.yAt(x) < by) { by = L.yAt(x); bx = x; } return [bx, by]; }
      if (i === 0) {
        L.ridge(150, [[900, 30], [380, 12], [160, 4]]);
        L.place(Math.round(L.Pw / 50), 30, function (x, r) { for (var j = 0; j < 3; j++) pCircle(L.sil, x + j * 5 - 5, L.yAt(x + j * 5 - 5) - 1 - r() * 2, 3 + r() * 2.6); });
        L.place(Math.round(L.Pw / 260), 30, function (x, r) { for (var j = 0; j < 3; j++) poplar(L.sil, x + j * 5, L.yAt(x + j * 5) + 2, 0.34 + r() * 0.1); });
      } else if (i === 1) {
        L.ridge(110, [[620, 18], [260, 8]]);
        // a hamlet with a round tower on the highest hill of this layer
        var hm = highest(0.1, 0.9), roofs = new Path2D();
        hamlet(L.sil, roofs, hm[0], hm[1] + 2, 0.85);
        L.after.push(function (g) { g.fillStyle = alpha(mix(Wd.accent, P.cream, 0.5), 0.42); g.fill(roofs); });
        L.place(Math.round(L.Pw / 56), 30, function (x, r) { if (Math.abs(x - hm[0]) < 30) return; if (r() < 0.25) poplar(L.sil, x, L.yAt(x) + 2, 0.5 + r() * 0.15); else crown(L.sil, x, L.yAt(x) + 2, 0.4 + r() * 0.18, r); });
        L.place(Math.round(L.Pw / 330), 60, function (x, r) { for (var j = 0; j < 8; j++) pCircle(L.sil, x + j * 5.5, L.yAt(x + j * 5.5) - 1, 3 + r() * 1.6); });   // a hedge
        L.top -= 40;
      } else if (i === 2) {
        L.ridge(76, [[640, 15], [270, 7], [120, 2.5]]);
        // the landmark, at real scale: a great windmill on the highest hill of the middle distance. Its sails turn
        // (drawn live) and sweep well above the far downs.
        var ml = highest(0.25, 0.75), MS = 2.35;
        millBody(L.sil, ml[0], ml[1] + 2, MS); L.mill = { x: ml[0], y: ml[1] + 2 - 26.5 * MS, s: MS }; L.anchor = ml[0];
        // a lane of poplars up to the mill, and woods on the other hills
        for (x = -1; x <= 1; x += 2) for (var j = 2; j < 6; j++) poplar(L.sil, ml[0] + x * (j * 15 + 8), L.yAt(ml[0] + x * (j * 15 + 8)) + 2, 0.86 - j * 0.07);
        L.place(Math.round(L.Pw / 84), 40, function (x, r) { if (Math.abs(x - ml[0]) < 100) return; crown(L.sil, x, L.yAt(x) + 2, 0.62 + r() * 0.26, r); });
        L.place(Math.round(L.Pw / 300), 70, function (x, r) { if (Math.abs(x - ml[0]) < 110) return; for (var j = 0; j < 9; j++) pCircle(L.sil, x + j * 6.5, L.yAt(x + j * 6.5) - 1, 3.6 + r() * 1.8); });   // a hedge
        L.top -= 76;
      } else if (i === 3) {
        L.ridge(44, [[470, 11], [200, 6]]);
        L.place(Math.round(L.Pw / 125), 50, function (x, r) { crown(L.sil, x, L.yAt(x) + 2, 0.95 + r() * 0.3, r); });
        // one great oak per stretch, three times the size of its neighbours
        L.place(Math.max(1, Math.round(L.Pw / 1000)), 90, function (x, r) { crown(L.sil, x, L.yAt(x) + 3, 2.5 + r() * 0.3, r); }, 0.5);
        L.place(Math.round(L.Pw / 110), 30, function (x, r) { bush(L.sil, x, L.yAt(x) + 2, 0.8 + r() * 0.4, r); });
        L.top -= 60;
      } else {
        L.ridge(15, [[400, 6], [160, 3.5], [70, 1.5]]);
        L.place(Math.round(L.Pw / 430), 60, function (x, r) { crown(L.sil, x, L.yAt(x) + 3, 1.4 + r() * 0.5, r); }, 0.6);
        L.place(Math.round(L.Pw / 120), 40, function (x, r) { bush(L.sil, x, L.yAt(x) + 2, 1 + r() * 0.5, r); });
        L.place(Math.round(L.Pw / 9), 10, function (x, r) { var y = L.yAt(x), hh = 3 + r() * 5, ln = (r() - 0.5) * 4; L.sil.moveTo(x - 2, y + 2); L.sil.lineTo(x + ln, y - hh); L.sil.lineTo(x + 2, y + 2); L.sil.closePath(); });
        L.top -= 40;
      }
      if (i >= 2) {
        // faint field stripes on the slopes, and wildflowers on the two nearest
        L.after.push(function (g) {
          L.wrapped(g, function (g) {
            var r = rand(L.seed + 77), n = Math.round(L.Pw / 300), k;
            g.fillStyle = alpha(Wd.haze, 0.1);
            for (k = 0; k < n; k++) { var x0 = (k + r()) * L.Pw / n, wd = 60 + r() * 90, y0 = L.yAt(x0 + wd / 2); g.beginPath(); g.moveTo(x0, L.yAt(x0) + 5); g.quadraticCurveTo(x0 + wd / 2, y0 + 2, x0 + wd, L.yAt(x0 + wd) + 5); g.lineTo(x0 + wd * 0.8, L.H); g.lineTo(x0 + wd * 0.1, L.H); g.fill(); }
            if (i >= 3) {
              var cols = [mix(Wd.accent, L.col, 0.35), mix(Wd.accent2, L.col, 0.3), mix(P.cream, L.col, 0.3)];
              for (var c = 0; c < 3; c++) {
                g.fillStyle = alpha(cols[c], 0.85); g.beginPath();
                for (k = 0; k < Math.round(L.Pw / (i === 4 ? 10 : 16)); k++) { var fx = r() * L.Pw, fy = L.yAt(fx) + 3 + r() * r() * (i === 4 ? 14 : 22), fr = (i === 4 ? 1.25 : 0.95) * (0.7 + r() * 0.6); g.moveTo(fx + fr, fy); g.arc(fx, fy, fr, 0, TAU); }
                g.fill();
              }
            }
          });
        });
      }
    },

    pine: function (L) {
      var i = L.i, Wd = L.Wd, m = L.m, warm = Wd.sky[2][1];
      /* Pine Ridge is forest all the way back: long ridges that climb slowly and fall away fast, crossing each other,
         every one fringed with saw-tooth conifers; no rock and no snow (angular white peaks belong to Snow Hollow).
         The far ridges take the warm colour of the horizon, so the band of afternoon light between the ridges is what
         the eye meets first. The landmark is the Old Pine in the middle distance. */
      if (i === 0) {
        L.col = mix(L.col, warm, 0.34); L.footMix = 0.5; L.litAlpha = 0.34;
        L.slopes(64, [[760, 60, 1], [330, 14, -1]]);
        L.place(Math.round(L.Pw / 5), 8, function (x, r) { fir(L.sil, null, x, L.yAt(x) + 2, 3.5 + r() * 4.5, 3 + r() * 1.6, r, m); });
        L.top -= 8;
      } else if (i === 1) {
        L.col = mix(L.col, warm, 0.14);
        L.slopes(56, [[610, 44, -1], [240, 11, 1]]);
        L.place(Math.round(L.Pw / 6.5), 12, function (x, r) { fir(L.sil, null, x, L.yAt(x) + 2, 7 + r() * 8, 5 + r() * 2.5, r, m); });
        L.top -= 15;
      } else if (i === 2) {
        L.slopes(44, [[540, 30, 1], [210, 8, -1]]);
        L.place(Math.round(L.Pw / 8.5), 16, function (x, r) { fir(L.sil, null, x, L.yAt(x) + 2, 12 + r() * 15, 8 + r() * 4, r, m); });
        L.place(1, 90, function (x, r) { oldPine(L.sil, x, L.yAt(x) + 4, 150, r); }, 0.3);
        L.top -= 150;
      } else if (i === 3) {
        L.ridge(33, [[480, 11], [190, 6]]);
        L.place(Math.round(L.Pw / 13), 24, function (x, r) { fir(L.sil, null, x, L.yAt(x) + 3, 22 + r() * 28, 12 + r() * 8, r, m); });
        L.top -= 50;
      } else {
        L.ridge(13, [[420, 6], [150, 3]]);
        L.place(Math.round(L.Pw / 150), 40, function (x, r) { var n = 1 + Math.floor(r() * 2.4); for (var j = 0; j < n; j++) fir(L.sil, null, x + j * (17 + r() * 9), L.yAt(x + j * 20) + 3, 56 + r() * 52, 25 + r() * 11, r, m); }, 0.7);
        L.place(Math.round(L.Pw / 44), 24, function (x, r) { fir(L.sil, null, x, L.yAt(x) + 3, 16 + r() * 24, 11 + r() * 7, r, m); });
        L.place(Math.round(L.Pw / 100), 24, function (x, r) { bush(L.sil, x, L.yAt(x) + 2, 0.9 + r() * 0.5, r); });
        L.top -= 100;
      }
    },

    marsh: function (L) {
      var i = L.i, Wd = L.Wd;
      L.litColour = Wd.rim; L.litDx = 0.4; L.litDy = 1.5 + i * 0.35; L.litAlpha = [0.3, 0.34, 0.36, 0.2, 0][i];     // no light rim on the near banks: an edge line means "you can hit this"
      /* The marsh has the same vertical depth as the other worlds: far hills, three banks of willows that stand higher
         and higher over a broad band of water, and a near bank with reeds, tall willows and leaning dead trees that
         reach 35 to 40 % of the screen height. */
      if (i === 0) {
        L.raise = 62; L.ridge(44, [[900, 14], [300, 8], [130, 3]]);
        L.place(Math.round(L.Pw / 46), 30, function (x, r) { pEllipse(L.sil, x, L.yAt(x), 10 + r() * 12, 3 + r() * 4.5); });
        L.top -= 8;
      } else if (i === 1) {
        L.raise = 58; L.ridge(13, [[700, 3], [260, 2]]);
        L.place(Math.round(L.Pw / 64), 40, function (x, r) { willow(L.sil, x, L.yAt(x) + 1, 0.5 + r() * 0.22, r); });
        // the landmark: a hamlet of stilt huts with lit windows
        L.place(Math.max(1, Math.round(L.Pw / 900)), 70, function (x, r) {
          var n = 3, y;
          for (var j = 0; j < n; j++) { var hx = x + j * 23 + r() * 5, s = 0.72 + r() * 0.2; y = L.yAt(hx) + 1; hut(L.sil, hx, y, s); if (hx >= 0 && hx < L.Pw) L.lights.push({ x: hx - 2 * s, y: y - 13.4 * s, r: 9, c: Wd.accent2, seed: j * 7 + 1, dot: 1.3 * s }); }
        }, 0.4);
        L.top -= 50;
      } else if (i === 2) {
        L.raise = 54; L.ridge(10, [[600, 2.5], [210, 1.2]]);
        L.place(Math.round(L.Pw / 120), 60, function (x, r) { willow(L.sil, x, L.yAt(x) + 1, 0.9 + r() * 0.3, r); });
        L.place(Math.round(L.Pw / 90), 30, function (x, r) { bush(L.sil, x, L.yAt(x) + 2, 0.7 + r() * 0.5, r); });
        L.top -= 78;
      } else if (i === 3) {
        L.raise = 46; L.ridge(7, [[500, 2], [190, 1]]);
        L.place(Math.round(L.Pw / 270), 80, function (x, r) { willow(L.sil, x, L.yAt(x) + 1, 1.4 + r() * 0.4, r); }, 0.6);
        L.place(Math.round(L.Pw / 40), 20, function (x, r) { var y = L.yAt(x) + 1; for (var j = 0; j < 4; j++) reed(L.sil, x + j * 3, y, 7 + r() * 9, (r() - 0.5) * 5, 0.8, false); });
        // lantern posts along the far bank
        L.place(Math.round(L.Pw / 330), 30, function (x, r) {
          var y = L.yAt(x) + 1, p = L.sil, hh = 25 + r() * 6;
          p.rect(x - 0.9, y - hh, 1.8, hh + 2); p.moveTo(x - 0.9, y - hh); p.quadraticCurveTo(x + 3, y - hh - 5, x + 7.5, y - hh + 0.5); p.lineTo(x + 7.5, y - hh + 2); p.quadraticCurveTo(x + 3, y - hh - 2.6, x + 0.9, y - hh + 2); p.closePath();
          p.rect(x + 5.4, y - hh + 2, 4.2, 5.6);
          if (x >= 0 && x < L.Pw) L.lights.push({ x: x + 7.5, y: y - hh + 4.8, r: 15, c: Wd.accent2, seed: Math.floor(r() * 50), dot: 1.7 });
        }, 0.7);
        // leaning dead trees, on this far bank where they are pale with distance and stand in mist
        L.place(Math.max(1, Math.round(L.Pw / 800)), 60, function (x, r) { var lean = (r() < 0.5 ? -1 : 1) * (20 + r() * 16); snag(L.sil, x, L.yAt(x) + 2, 62 + r() * 22, lean, 3 + r() * 0.8, r); }, 0.6);
        L.top -= 120;
      } else {
        // it stands right behind the towers and the sling, so it is not the darkest thing on the screen: a step
        // paler than the palette's, then lifted 28 % towards the haze (which also takes the saturation out of it)
        L.col = mix(mix(L.col, Wd.layers[3], 0.3), Wd.haze, 0.28); L.footMix = 0.24;
        L.ridge(5, [[380, 2.5], [140, 1.5]]);
        // the tall near layer: every so often a great willow (a soft, domed mass). Nothing thin, straight and dark
        // stands here: the dead trees are on the far bank now, and what is left of them on this side is a low stump
        // or a drowned log, below knee height
        // There is exactly ONE of them in a strip, and drawBackground slides the strip so that it stands in the gap
        // between the sling and the structure (see ANCHOR_AT): the sapling's fork and the towers keep water and sky
        // behind them.
        L.anchor = L.Pw * 0.5;
        willow(L.sil, L.anchor, L.yAt(L.anchor) + 3, 2.1, rand(L.seed + 5));
        L.place(Math.round(L.Pw / 380), 40, function (x, r, k) {
          var y = L.yAt(x) + 3, p = L.sil, wd = 7 + r() * 4, hh = 12 + r() * 9;
          if (k % 2) { p.moveTo(x - wd * 1.9, y); p.quadraticCurveTo(x - wd * 0.9, y - hh * 0.4, x - wd * 0.7, y - hh); p.lineTo(x - wd * 0.2, y - hh - 4); p.lineTo(x + wd * 0.1, y - hh + 2); p.lineTo(x + wd * 0.6, y - hh - 1.5); p.quadraticCurveTo(x + wd, y - hh * 0.4, x + wd * 2.1, y); p.closePath(); }
          else { taper(p, x - 34, y - 1, x + 30, y - 9, 4.6, 3); taper(p, x + 6, y - 6, x + 17, y - 17, 1.6, 0.6); }
        }, 0.6);
        L.place(Math.round(L.Pw / 52), 40, function (x, r) {
          var y = L.yAt(x) + 2, n = 4 + Math.floor(r() * 4);
          for (var j = 0; j < n; j++) { var tall = r() < 0.2; reed(L.sil, x + (j - n / 2) * 4.2 + r() * 2, y, (tall ? 22 : 12) + r() * 16, (r() - 0.5) * 14, 1.3 + r() * 0.6, tall && r() < 0.75); }
        });
        L.place(Math.round(L.Pw / 150), 30, function (x, r) { pEllipse(L.sil, x, L.yAt(x) - 7 - r() * 6, 7 + r() * 5, 1.6 + r()); pEllipse(L.sil, x + 15, L.yAt(x) - 10 - r() * 5, 4 + r() * 3, 1.2); });
        L.top -= 180;
      }
    },

    snow: function (L) {
      var i = L.i, Wd = L.Wd, m = L.m, peaks;
      function facets(a0, a1) {
        L.after.push(function (g) {
          L.wrapped(g, function (g) {
            for (var k = 0; k < peaks.length; k++) {
              var p = peaks[k], sun = [p.n0, p.s0, p.v0];
              g.fillStyle = S.grad(g, 0, p.y, 0, L.H, [[0, alpha(Wd.cloud, a0)], [0.65, alpha(Wd.cloud, a1)], [1, alpha(Wd.cloud, 0)]]);
              g.beginPath(); g.moveTo(p.x, p.y);
              for (var q = 0; q < sun.length; q++) g.lineTo(sun[q][0], sun[q][1]);
              g.lineTo(sun[2][0], L.H); g.lineTo(p.x - p.h * 0.12, L.H); g.lineTo(p.x + p.h * 0.08, p.y + p.h * 0.7); g.lineTo(p.x - p.h * 0.1, p.y + p.h * 0.42); g.closePath(); g.fill();
              // a blue shadow in the gully on the far side
              g.fillStyle = alpha(Wd.layers[Math.min(4, i + 2)], 0.11);      // faint: stone blocks must be darker than any mountain
              g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(p.x + p.h * 0.08, p.y + p.h * 0.7); g.lineTo(p.s1[0] - 4, p.s1[1] + p.h * 0.5); g.lineTo(p.s1[0], p.s1[1]); g.closePath(); g.fill();
            }
          });
        });
      }
      function snowCaps(caps, a) { L.after.push(function (g) { g.fillStyle = alpha(mix(Wd.cloud, L.col, 0.12), a); g.fill(caps); }); }
      if (i === 0) { peaks = L.peaks(70, 175, 52, 112); L.litAlpha = 0; facets(0.85, 0.3); }
      else if (i === 1) { peaks = L.peaks(58, 125, 26, 66); L.litAlpha = 0; facets(0.6, 0.2); }
      else {
        var caps = new Path2D();
        L.litColour = Wd.cloud; L.litAlpha = [0, 0, 0.5, 0.55, 0.6][i]; L.litDx = 1; L.litDy = 2.2 + (i - 2) * 0.9;
        // the two nearest layers stand behind the play field: they are a step deeper than the palette's, so pale cyan
        // glass and the snow-white ground keep their contrast
        if (i === 3) { L.col = mix(L.col, shade(Wd.layers[4], -0.12), 0.62); L.footMix = 0.22; }
        if (i === 4) { L.col = shade(L.col, -0.25); L.footMix = 0.08; }
        if (i === 2) {
          L.ridge(49, [[620, 10], [240, 6]]);
          L.place(Math.round(L.Pw / 34), 16, function (x, r) { if (r() < 0.35) return; fir(L.sil, caps, x, L.yAt(x) + 2, 11 + r() * 10, 7 + r() * 3, r, m); });
          L.top -= 20;
        } else if (i === 3) {
          L.ridge(32, [[480, 10], [200, 6]]);
          L.place(Math.round(L.Pw / 58), 26, function (x, r) { if (r() < 0.25) return; fir(L.sil, caps, x, L.yAt(x) + 3, 24 + r() * 24, 14 + r() * 7, r, m); });
          L.top -= 48;
        } else {
          L.ridge(14, [[420, 7], [170, 4]]);
          L.place(Math.round(L.Pw / 190), 40, function (x, r) { var n = 1 + Math.floor(r() * 2.2); for (var j = 0; j < n; j++) fir(L.sil, caps, x + j * (20 + r() * 10), L.yAt(x + j * 22) + 3, 50 + r() * 50, 26 + r() * 11, r, m); }, 0.7);
          L.place(Math.round(L.Pw / 120), 24, function (x, r) { fir(L.sil, caps, x, L.yAt(x) + 3, 17 + r() * 16, 12 + r() * 6, r, m); });
          L.top -= 96;
        }
        snowCaps(caps, [0, 0, 0.6, 0.62, 0.7][i]);
      }
    }
  };

  var layerCache = {}, recent = [];
  /* The big pictures (layers, clouds, ground) are kept for the two worlds drawn most recently and dropped for the rest,
     so walking through all four on the map does not hold four sets in memory. */
  function touch(theme) {
    if (recent[0] === theme) return;
    var i = recent.indexOf(theme), k;
    if (i >= 0) recent.splice(i, 1);
    recent.unshift(theme);
    while (recent.length > 2) {
      var old = recent.pop();
      delete layerCache[old]; delete groundCache[old];
      if (old === 'snow') auroraCache = {};
      for (k in cloudCache) if (k.indexOf(old + '|') === 0) delete cloudCache[k];
    }
  }
  function layerSet(theme, w, s, dpr) {
    var Pw = Math.max(1024, Math.ceil((w / s + 280) / 256) * 256), key = Pw + '|' + s + '|' + Math.min(dpr, 2), set = layerCache[theme];
    if (set && set.key === key) return set;
    set = layerCache[theme] = { key: key, layers: [], Pw: Pw };
    var HS = { meadow: [225, 200, 200, 150, 110], pine: [165, 150, 240, 130, 150], marsh: [110, 90, 110, 150, 200], snow: [205, 160, 110, 120, 150] }[theme];
    for (var i = 0; i < 5; i++) {
      var L = new Lay(theme, i, Pw, HS[i]);
      BUILD[theme](L);
      set.layers.push(L.render(s, Math.min(dpr, LAYER_RES[i])));
    }
    return set;
  }

  /* ---- clouds ---- */
  var cloudCache = {};
  function cloudSet(theme, s, dpr) {
    var key = theme + '|' + s + '|' + Math.min(dpr, 2), set = cloudCache[key];
    if (set) return set;
    set = cloudCache[key] = [];
    var Wd = S.world[theme], pr = Math.min(dpr, 1.5), n = 4, CW = 240, CH = 96;
    for (var v = 0; v < n; v++) {
      var c = makeCanvas(CW * s * pr, CH * s * pr), g = c.getContext('2d'), r = rand(theme.length * 11 + v * 5 + 2);
      g.scale(c.width / CW, c.height / CH);
      var p = new Path2D(), flat = 70, k, lumps = 4 + Math.floor(r() * 3);
      if (theme === 'marsh') {                                // long streaks of dusk cloud, lit from below
        for (k = 0; k < 4; k++) { var ex = 60 + r() * 120, ew = 40 + r() * 50, ey = 36 + k * 7 + r() * 4; pEllipse(p, ex, ey, ew, 3.4 + r() * 3); }
        g.fillStyle = Wd.cloudShade; g.fill(p);
        g.save(); g.clip(p); g.translate(0, 3.2); g.fillStyle = Wd.cloud; g.fill(p); g.restore();
        g.globalCompositeOperation = 'destination-in'; g.fillStyle = S.grad(g, 0, 0, CW, 0, [[0, 'rgba(0,0,0,0)'], [0.2, '#000'], [0.8, '#000'], [1, 'rgba(0,0,0,0)']]); g.fillRect(0, 0, CW, CH);
      } else {
        var span = (theme === 'pine' ? 145 : 130) + r() * 40, x0 = (CW - span) / 2;
        var peak = 0.3 + r() * 0.4;
        for (k = 0; k < lumps; k++) { var u = (k + 0.5) / lumps, hump = Math.pow(Math.max(0, 1 - Math.abs(u - peak) / Math.max(peak, 1 - peak)), 0.8), rr = 12 + hump * 22 * (0.75 + r() * 0.4); pCircle(p, x0 + span * u, flat - rr * 0.72, rr); }
        S.roundRect(p, x0 - 6, flat - 15, span + 12, 15, 7.5);
        g.fillStyle = Wd.cloudShade; g.fill(p);
        g.save(); g.clip(p); g.translate(-Wd.sun.x * 6 + 3, -7.5); g.fillStyle = Wd.cloud; g.fill(p); g.restore();
      }
      set.push(c);
    }
    set.CW = CW; set.CH = CH;
    return set;
  }

  /* ---- the aurora of the snow world: three tiling curtains, painted once ---- */
  var auroraCache = {};
  function auroraStrip(idx, s, dpr) {
    var key = idx + '|' + s + '|' + Math.min(dpr, 2), c = auroraCache[key];
    if (c) return c;
    var pr = Math.min(dpr, 1.5), HL = 128;
    c = auroraCache[key] = makeCanvas(1024 * s * pr, HL * s * pr);
    var g = c.getContext('2d'), col = ['#C6FFE6', '#E6F6FF', '#D9FBEF'][idx], top = ['#EAD6FF', '#D4E9FF', '#F4DBF4'][idx], Wc = c.width, Hc = c.height;
    // one column of the curtain: clear at the top, a bright hem a fifth of the way down, a long fade below
    var col1 = makeCanvas(1, 128), cg = col1.getContext('2d');
    cg.fillStyle = S.grad(cg, 0, 0, 0, 128, [[0, alpha(top, 0)], [0.1, alpha(top, 0.34)], [0.22, alpha(col, 0.78)], [0.36, alpha(col, 0.5)], [0.66, alpha(col, 0.16)], [1, alpha(col, 0)]]);
    cg.fillRect(0, 0, 1, 128);
    var ph = []; for (var q = 0; q < 8; q++) ph.push(hash(q, 90 + idx * 7) * TAU);
    for (var x = 0; x < Wc; x++) {
      var u = x / Wc * TAU;                                   // every term below has a whole number of waves: the strip tiles
      var yt = Hc * (0.2 + 0.13 * Math.sin(u * 2 + ph[0]) + 0.05 * Math.sin(u * 5 + ph[1]) + 0.015 * Math.sin(u * 13 + ph[2]));
      var len = Hc * (0.56 + 0.13 * Math.sin(u * 3 + ph[3]) + 0.06 * Math.sin(u * 11 + ph[4]));
      var ray = 0.62 + 0.22 * Math.sin(u * 7 + ph[5]) + 0.16 * Math.sin(u * 23 + ph[6]);
      var env = clamp(0.5 + 1.1 * Math.sin(u + ph[7] + idx * 2.1) + 0.35 * Math.sin(u * 3 + ph[2]), 0, 1); env = env * env * (3 - 2 * env);
      g.globalAlpha = clamp(ray, 0, 1) * env;
      if (g.globalAlpha > 0.004) g.drawImage(col1, 0, 0, 1, 128, x, yt, 1, len);
    }
    return c;
  }

  /* ================================================================== background: every frame ==================== */

  /* the scenery is sized for a 412 px tall landscape phone and grows on bigger screens; a tall narrow screen is judged
     mostly by its width, because there the play field is small */
  function uiScale(w, h) { return Math.round(clamp(0.55 + 0.45 * Math.min(h, w * 1.25) / 412, 0.8, 1.7) * 20) / 20; }
  /* Where the sky is taller than the scenery was drawn for (a phone held upright, a big monitor), the farther layers
     stand higher, by this share of the spare height, so the hills climb the screen instead of leaving it empty. */
  var TALL = [0.4, 0.31, 0.22, 0.12, 0], ANCHOR_AT = 0.38, ANCHOR_TALL = 0.62;

  function mistAt(g, x, y, rw, rh, colour, a) {
    var ga = g.globalAlpha; g.globalAlpha = ga * a; g.drawImage(glowSprite(colour), x - rw, y - rh, rw * 2, rh * 2); g.globalAlpha = ga;
  }
  var MIST = {        // per layer: [alpha, how high above the layer's foot (logical px), half height]
    meadow: [[0.45, 20, 30], [0.5, 16, 26], [0.3, 12, 22], [0.16, 8, 16], 0],
    pine: [[0.85, 22, 36], [0.8, 16, 32], [0.62, 12, 26], [0.4, 9, 20], 0],
    marsh: [[0.4, 14, 26], [0.4, 6, 16], [0.45, 4, 16], [0.4, 2, 14], 0],
    snow: [[0.5, 14, 30], [0.5, 12, 26], [0.3, 10, 20], [0.16, 7, 16], 0]
  };

  function sails(g, x, y, s, t, colour) {
    g.save(); g.translate(x, y); g.rotate(t * 0.3);
    g.fillStyle = colour; g.strokeStyle = colour; g.lineWidth = 1.2 * s; g.lineCap = 'round';
    for (var b = 0; b < 4; b++) {
      g.rotate(TAU / 4);
      g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -23 * s); g.stroke();
      // the sail cloth: wider towards the tip, with slanted ends (no square corner anywhere in the background)
      g.beginPath(); g.moveTo(1.1 * s, -7.4 * s); g.lineTo(3.7 * s, -8.9 * s); g.lineTo(4.9 * s, -21.3 * s); g.lineTo(1.1 * s, -22.4 * s); g.closePath(); g.fill();
      g.lineJoin = 'round'; g.lineWidth = 1.7 * s; g.stroke(); g.lineWidth = 1.2 * s;       // the stroke rounds the cloth's corners
    }
    g.beginPath(); g.arc(0, 0, 2 * s, 0, TAU); g.fill();
    g.restore();
  }

  function skyExtras(g, theme, Wd, w, hz, s, t, sx, sy, sr) {
    var k, i;
    if (theme === 'marsh') {
      // first stars and a thin moon
      g.fillStyle = P.cream;
      for (k = 0; k < 44; k++) {
        var x = hash(k, 301) * w, y = hash(k, 302) * hash(k, 305) * hz * 0.62, tw = 0.3 + 0.55 * Math.abs(Math.sin(t * (0.5 + hash(k, 303) * 1.2) + k)), rr = (0.6 + hash(k, 304) * 0.9) * s;
        g.globalAlpha = tw * (1 - y / (hz * 0.7)); g.beginPath(); g.arc(x, y, rr, 0, TAU); g.fill();
      }
      g.globalAlpha = 1;
      var mx = w * 0.2, my = hz * 0.2, mr = 13 * s;
      glowAt(g, mx, my, mr * 3.4, P.cream, 0.16);
      g.save(); g.beginPath(); g.arc(mx, my, mr, 0, TAU); g.clip();
      g.fillStyle = alpha(P.cream, 0.92); g.beginPath(); g.rect(mx - mr * 2, my - mr * 2, mr * 4, mr * 4); g.arc(mx - mr * 0.46, my - mr * 0.16, mr * 0.95, 0, TAU); g.fill('evenodd');
      g.restore();
    } else if (theme === 'snow') {
      // the aurora: three pale, clean curtains high in the sky, well above the peaks. Each is a picture painted once at
      // full resolution (one device pixel per column, so there are no stripes or steps) that drifts slowly sideways.
      var dp = ctxScale(g), AW = 1024 * s, AH = hz * 0.36;
      for (i = 0; i < 3; i++) {
        var strip = auroraStrip(i, s, dp), ax = -mod(t * (5 + i * 3.5) * s * (i === 1 ? -1 : 1) + i * 371 * s, AW), ay = hz * (0.015 + i * 0.045);
        g.globalAlpha = 0.74 + 0.14 * Math.sin(t * 0.4 + i * 2.1);
        for (x = ax; x < w; x += AW) g.drawImage(strip, x, ay, AW + 0.5, AH);
      }
      g.globalAlpha = 1;
    } else if (theme === 'pine') {
      // long shafts of afternoon light. They fade out before they reach the tree line and their edges are soft (each
      // is three nested wedges), so they read as light in the air and never as a shape crossing the play field.
      g.save(); g.globalCompositeOperation = 'lighter';
      var reach = Math.hypot(w, hz) * 0.9, stopY = hz * 0.74;
      for (i = 0; i < 5; i++) {
        var an = 0.16 + i * 0.25 + Math.sin(t * 0.07 + i) * 0.04, wd = 0.05 + 0.02 * Math.sin(t * 0.11 + i * 2);
        var len = Math.min(reach, (stopY - sy) / Math.max(0.12, Math.sin(an)));
        g.fillStyle = S.grad(g, sx, sy, sx + Math.cos(an) * len, sy + Math.sin(an) * len, [[0, alpha(Wd.sun.glow, 0)], [0.14, alpha(Wd.sun.glow, 0.045)], [0.5, alpha(Wd.sun.glow, 0.022)], [1, alpha(Wd.sun.glow, 0)]]);
        for (k = 0; k < 3; k++) {
          var hw = wd * (1 - k * 0.3);
          g.beginPath(); g.moveTo(sx, sy); g.lineTo(sx + Math.cos(an - hw) * len, sy + Math.sin(an - hw) * len); g.lineTo(sx + Math.cos(an + hw) * len, sy + Math.sin(an + hw) * len); g.fill();
        }
      }
      g.restore();
    } else {
      // a slow wheel of soft rays round the morning sun
      g.save(); g.translate(sx, sy); g.rotate(t * 0.03);
      g.fillStyle = S.rgrad(g, 0, 0, sr, sr * 4.2, [[0, alpha(Wd.sun.colour, 0.16)], [1, alpha(Wd.sun.colour, 0)]]);
      g.beginPath();
      for (i = 0; i < 12; i++) { var a0 = i / 12 * TAU; g.moveTo(0, 0); g.lineTo(Math.cos(a0 - 0.07) * sr * 4.2, Math.sin(a0 - 0.07) * sr * 4.2); g.lineTo(Math.cos(a0 + 0.07) * sr * 4.2, Math.sin(a0 + 0.07) * sr * 4.2); }
      g.fill(); g.restore();
    }
  }

  function birds(g, n, w, hz, s, t, colour) {
    g.save(); g.strokeStyle = colour; g.lineWidth = 1.3 * s; g.lineCap = 'round'; g.lineJoin = 'round'; g.globalAlpha = 0.7;
    g.beginPath();
    for (var k = 0; k < n; k++) {
      var span = w + 120, x = mod(hash(k, 501) * span + t * (7 + k * 2) * s, span) - 60, y = hz * (0.2 + hash(k, 502) * 0.28) + Math.sin(t * 0.4 + k * 2) * 7 * s;
      var f = Math.sin(t * (5 + k) + k) * 2.4 * s, z = (3.4 + hash(k, 503) * 1.6) * s;
      g.moveTo(x - z, y - f); g.quadraticCurveTo(x - z * 0.5, y - z * 0.5 - f * 0.4, x, y); g.quadraticCurveTo(x + z * 0.5, y - z * 0.5 - f * 0.4, x + z, y - f);
    }
    g.stroke(); g.restore();
  }

  function life(g, theme, Wd, w, hz, gy, s, t, shift, band) {
    var k, x, y, span = w + 60, n;
    if (theme === 'snow') {
      // Snow falls through the whole picture, but only the sky has big bright flakes. From `band` down (the height
      // where towers stand) every flake shrinks and fades to a faint speck, so none can be taken for a glint on
      // glass or a chip of stone.
      var ga = g.globalAlpha;
      g.fillStyle = P.white;
      for (var cls = 0; cls < 3; cls++) {
        n = [34, 26, 14][cls];
        for (k = 0; k < n; k++) {
          var hs = hash(k, 610 + cls), fall = (14 + cls * 13 + hs * 10) * s, dep = 0.2 + cls * 0.22;
          y = mod(hash(k, 620 + cls) * (gy + 30) + t * fall, gy + 30) - 15;
          x = mod(hash(k, 630 + cls) * span - t * (5 + cls * 4) * s + Math.sin(t * (0.5 + hs) + k) * (8 + cls * 5) * s - shift * dep, span) - 30;
          var low = clamp((y - band) / (40 * s) + 0.5, 0, 1), rr = (0.9 + cls * 0.65 + hs * 0.5) * s * (1 - low * (0.3 + cls * 0.13));
          g.globalAlpha = ga * [0.6, 0.78, 0.95][cls] * (1 - low * (0.5 + cls * 0.12));
          g.beginPath(); g.arc(x, y, rr, 0, TAU); g.fill();
        }
      }
      g.globalAlpha = ga;
    } else if (theme === 'marsh') {
      // marsh lights: small and dim, and kept in the upper sky (never in the lowest quarter, where the play field
      // is), so that none can be taken for the firefly or for something to collect
      for (k = 0; k < 16; k++) {
        var px = mod(hash(k, 710) * span - shift * (0.25 + hash(k, 713) * 0.4), span) - 30 + noise(t * 0.22 + k * 9, 720 + k) * 46 * s;
        var py = hz * (0.22 + hash(k, 711) * 0.44) + noise(t * 0.3 + k * 5, 730 + k) * hz * 0.05;
        var pulse = Math.pow(Math.max(0, Math.sin(t * (0.9 + hash(k, 712) * 0.9) + k * 2.4)), 1.5), col = k % 3 ? Wd.accent : Wd.accent2;
        glowAt(g, px, py, (2 + hash(k, 714) * 2) * s * (0.6 + pulse * 0.5), col, 0.12 + pulse * 0.35);
        g.fillStyle = alpha(P.spark, 0.15 + pulse * 0.35); g.beginPath(); g.arc(px, py, (0.5 + pulse * 0.3) * s, 0, TAU); g.fill();
      }
    } else if (theme === 'pine') {
      for (k = 0; k < 12; k++) {                              // pollen in the light: the same rule as the marsh lights
        x = mod(hash(k, 810) * span + t * (3 + hash(k, 812) * 5) * s - shift * (0.2 + hash(k, 813) * 0.4), span) - 30;
        y = hz * 0.72 - mod(hash(k, 811) * hz + t * (2 + hash(k, 814) * 4) * s, hz * 0.46) + Math.sin(t * 0.6 + k) * 6 * s;
        glowAt(g, x, y, (1.1 + hash(k, 815) * 1.1) * s, Wd.sun.glow, 0.15 + 0.15 * Math.abs(Math.sin(t * 0.7 + k * 1.7)));
      }
      g.save(); g.strokeStyle = alpha(Wd.layers[3], 0.6); g.lineWidth = 1.1 * s; g.lineCap = 'round'; g.beginPath();
      for (k = 0; k < 7; k++) {
        y = mod(hash(k, 820) * (gy + 20) + t * (16 + hash(k, 822) * 12) * s, gy + 20) - 10;
        x = mod(hash(k, 821) * span + Math.sin(t * 0.8 + k * 3) * 14 * s - shift * 0.45, span) - 30;
        var an = t * (1 + hash(k, 823)) + k;
        g.moveTo(x - Math.cos(an) * 3.2 * s, y - Math.sin(an) * 3.2 * s); g.lineTo(x + Math.cos(an) * 3.2 * s, y + Math.sin(an) * 3.2 * s);
      }
      g.stroke(); g.restore();
      birds(g, 2, w, hz, s, t, mix(Wd.layers[3], Wd.haze, 0.2));
    } else {
      var cols = [mix(Wd.accent, P.cream, 0.45), P.cream, mix(Wd.layers[4], Wd.accent2, 0.55)];
      for (var c = 0; c < 3; c++) {
        g.fillStyle = alpha(cols[c], 0.85); g.beginPath();
        for (k = c; k < 13; k += 3) {
          y = mod(hash(k, 910) * (gy + 20) + t * (10 + hash(k, 912) * 9) * s, gy + 20) - 10;
          x = mod(hash(k, 911) * span + t * 9 * s + Math.sin(t * 0.9 + k * 2.1) * 18 * s - shift * (0.3 + hash(k, 913) * 0.3), span) - 30;
          var rot = t * (0.8 + hash(k, 914)) + k, sz = (2 + hash(k, 915) * 1.4) * s;
          g.moveTo(x + Math.cos(rot) * sz, y + Math.sin(rot) * sz); g.ellipse(x, y, sz, sz * (0.35 + 0.25 * Math.abs(Math.sin(t * 1.3 + k))), rot, 0, TAU);
        }
        g.fill();
      }
      birds(g, 3, w, hz, s, t, mix(Wd.layers[3], Wd.haze, 0.25));
    }
  }

  W.drawBackground = function (g, theme, v) {
    if (!S.world[theme]) theme = 'meadow';
    v = v || {};
    var Wd = S.world[theme], w = v.w || 915, h = v.h || 412, t = v.t || 0, zoom = v.zoom || 40, camX = v.camX || 0;
    var gy = v.groundY === undefined ? h * 0.8 : v.groundY, s = uiScale(w, h), dpr = ctxScale(g);
    curTheme = theme;
    var ref = h * 0.8, over = Math.max(0, gy - ref), hz = Math.max(60 * s, Math.min(gy, ref) + over * 0.18), bottom = Math.min(h, Math.max(gy + 2, 0));
    touch(theme);
    var set = layerSet(theme, w, s, dpr), Pws = set.Pw * s, i, k, x, tall = Math.max(0, hz - 330 * s);
    g.save();
    g.fillStyle = S.skyGrad(g, Wd, 0, hz); g.fillRect(0, 0, w, bottom);
    var sun = Wd.sun, sx = sun.x * w, sy = sun.y * hz, sr = sun.r * 412 * s * 1.08;
    if (theme === 'marsh') {
      // the setting sun is half sunk behind the far hills; it has no hard ring, only a glow, and its disc is a third
      // nearer the colour of the sky than the palette's, so nothing in the sky outshines the play field
      sy = (gy <= ref ? gy : ref + (gy - ref) * VERTICAL[0]) - (set.layers[0].raise + 44) * s - tall * TALL[0];
      skyExtras(g, theme, Wd, w, hz, s, t, sx, sy, sr);
      glowAt(g, sx, sy, sr * 4.4, sun.glow, 0.5);
      glowAt(g, sx, sy, sr * 2.1, sun.colour, 0.42);
      g.fillStyle = mix(sun.colour, Wd.sky[Wd.sky.length - 1][1], 0.4); g.beginPath(); g.arc(sx, sy, sr, 0, TAU); g.fill();
    } else {
      skyExtras(g, theme, Wd, w, hz, s, t, sx, sy, sr);
      glowAt(g, sx, sy, sr * 4.8, sun.glow, theme === 'snow' ? 0.5 : theme === 'meadow' ? 0.55 : 0.7);
      g.fillStyle = alpha(sun.colour, 0.35); g.beginPath(); g.arc(sx, sy, sr * 1.28, 0, TAU); g.fill();
      g.fillStyle = sun.colour; g.beginPath(); g.arc(sx, sy, sr, 0, TAU); g.fill();
    }

    // clouds, drifting; the ones nearer the horizon are smaller and slower
    var cl = cloudSet(theme, s, dpr), nc = (theme === 'marsh' ? 7 : 5) + Math.min(3, Math.round(tall / (150 * s))), cspan = w + cl.CW * s * 1.5;
    for (k = 0; k < nc; k++) {
      var yf = 0.04 + ((k * 0.37 + hash(k, 43 + theme.length) * 0.2) % 1) * (theme === 'marsh' ? 0.6 : 0.42), sc = lerp(0.95, 0.4, yf / 0.6) * (0.8 + hash(k, 44) * 0.4);
      x = mod((k + hash(k, 45) * 0.7) / nc * cspan + t * (2 + sc * 4.5) * s - camX * zoom * 0.03 * sc, cspan) - cl.CW * s * sc;
      g.globalAlpha = (theme === 'snow' ? 0.8 : 0.96) * (yf > 0.3 ? 0.8 : 1);
      g.drawImage(cl[k % cl.length], x, yf * hz, cl.CW * s * sc, cl.CH * s * sc);
    }
    g.globalAlpha = 1;

    var mist = MIST[theme], bases = [], tops = [], offs = [];
    // on the pine ridge the mist between the ridges is the warm light of the horizon, not grey haze
    var mistCol = theme === 'pine' ? mix(Wd.haze, Wd.sky[3][1], 0.62) : Wd.haze;
    for (i = 0; i < 5; i++) {
      var lay = set.layers[i], base = (gy <= ref ? gy : ref + (gy - ref) * VERTICAL[i]) - lay.raise * s - tall * TALL[i], top = base - lay.H * s + 1;
      var ox = -mod(camX * zoom * PARALLAX[i] + (i * 0.37 % 1) * Pws, Pws);
      /* A layer with a landmark that must not stand behind the sling or the structure is slid so that, when the
         camera shows a whole level (the sling at about 0.19 of the width, so camX * zoom is about 0.31 w), the
         landmark is at ANCHOR_AT of the width: in the gap between the sling and the build zone, left of x = 8 m.
         On an upright screen the camera frames the sling alone, a little left of the middle, and the landmark
         stands to its right (ANCHOR_TALL). */
      if (lay.anchor != null) ox = -mod(camX * zoom * PARALLAX[i] + lay.anchor * s - (w >= h ? ANCHOR_AT : ANCHOR_TALL) * w - 0.31 * w * PARALLAX[i], Pws);
      bases.push(base); tops.push(top); offs.push(ox);
      if (theme === 'marsh' && i === 4) marshWater(g, set, Wd, w, h, gy, s, t, bases, tops, offs, sx);
      for (x = ox; x < w; x += Pws) if (x + Pws > 0) g.drawImage(lay.canvas, x, top, Pws, lay.H * s);
      if (base < bottom) { g.fillStyle = lay.foot; g.fillRect(0, base, w, bottom - base); }
      if (lay.mill) for (x = ox; x < w; x += Pws) { var hx = x + lay.mill.x * s; if (hx > -70 * s && hx < w + 70 * s) sails(g, hx, top + lay.mill.y * s, s * lay.mill.s, t, mix(lay.col, Wd.layers[3], 0.14)); }
      for (k = 0; k < lay.lights.length; k++) {
        var li = lay.lights[k];
        for (x = ox; x < w; x += Pws) {
          var lx = x + li.x * s, ly = top + li.y * s;
          if (lx < -30 * s || lx > w + 30 * s) continue;
          var fl = 0.8 + 0.2 * noise(t * 3.1, li.seed);
          glowAt(g, lx, ly, li.r * s * fl, li.c, 0.85);
          g.fillStyle = mix(li.c, P.white, 0.45); g.beginPath(); g.arc(lx, ly, li.dot * s, 0, TAU); g.fill();
        }
      }
      if (mist[i]) {
        var mspan = w + 700 * s;
        for (k = 0; k < 3; k++) {
          var mx = mod((k + hash(k, 60 + i)) / 3 * mspan + t * (4 + i * 1.5 + k) * s - camX * zoom * PARALLAX[i], mspan) - 350 * s;
          mistAt(g, mx, base - mist[i][1] * s + Math.sin(t * 0.2 + k + i) * 3 * s, (240 + hash(k, 70 + i) * 160) * s, mist[i][2] * s, mistCol, mist[i][0]);
        }
      }
    }
    life(g, theme, Wd, w, hz, Math.min(gy, h), s, t, camX * zoom, gy - 4.6 * zoom);
    g.restore();
  };

  function marshWater(g, set, Wd, w, h, gy, s, t, bases, tops, offs, sx) {
    var wl = bases[3] - 5 * s, bot = Math.min(h, gy + 2), Pws = set.Pw * s, x, k, i;
    if (bot <= wl) return;
    g.fillStyle = S.grad(g, 0, wl, 0, wl + 52 * s, [[0, mix(Wd.water, Wd.waterHi, 0.34)], [0.3, Wd.water], [1, mix(Wd.water, Wd.layers[4], 0.6)]]);
    g.fillRect(0, wl, w, bot - wl);
    // the far banks, upside down in the still water
    g.save(); g.beginPath(); g.rect(0, wl, w, bot - wl); g.clip();
    g.translate(0, wl); g.scale(1, -0.62); g.translate(0, -wl);
    for (i = 2; i <= 3; i++) { g.globalAlpha = i === 3 ? 0.42 : 0.26; var lay = set.layers[i]; for (x = offs[i]; x < w; x += Pws) if (x + Pws > 0) g.drawImage(lay.canvas, x, tops[i], Pws, lay.H * s); }
    g.restore();
    // the low sun laid on the water in broken bars, and scattered glints
    g.fillStyle = alpha(Wd.waterHi, 0.5);
    g.beginPath();
    for (k = 0; k < 9; k++) {
      var yy = wl + (1.5 + k * 4.6) * s, ww = (30 + k * 4) * s * (0.7 + 0.3 * Math.sin(t * 1.4 + k * 1.9)), xx = sx + Math.sin(t * 0.8 + k * 2.3) * 6 * s;
      g.rect(xx - ww / 2, yy, ww, (1.3 + k * 0.12) * s);
    }
    g.fill();
    for (k = 0; k < 22; k++) {
      var tw = Math.sin(t * (0.8 + hash(k, 211) * 1.4) + k * 1.3);
      if (tw < 0.2) continue;
      var dep = hash(k, 213);
      g.globalAlpha = (tw - 0.2) * 0.55;
      g.fillRect(mod(hash(k, 212) * (w + 40), w + 40) - 20, wl + (2 + dep * 42) * s, (7 + hash(k, 214) * 12 + dep * 10) * s, (1.1 + dep * 0.5) * s);
    }
    g.globalAlpha = 1;
    // a pale line where the water meets the far bank
    g.fillStyle = alpha(Wd.waterHi, 0.4); g.fillRect(0, wl, w, 1.1 * s);
  }

  /* ================================================================== ground ===================================== */

  var GP = 1536, GD = 448, GM = 16;        // ground tile: period, depth and head room above the ground line, art px
  var groundCache = {};

  /* The lower edge of the turf, as a list of pieces from left to right: [x, width, drop, kind]. kind 0 is a soft sag,
     1 a pointed root or blade hanging into the soil, 2 a run that is nearly straight. mixes = the chance of each kind
     and its sizes, per world, so the edge is irregular: long quiet runs, a deep lobe now and then, a few teeth.
     Returns fn(path, dy, open): the closed turf shape, or only its lower edge when open is true. */
  function turfEdge(r, depth, o) {
    var pts = [], x = 0, wd, k;
    while (x < GP - 40) {
      var c = r();
      if (c < o.flat) { wd = 26 + r() * 60; pts.push([x, wd, 0.3 + r() * 1.2, 2]); x += wd; }
      else if (c < o.flat + o.teeth) { var nt = 1 + Math.floor(r() * 3); for (k = 0; k < nt; k++) { wd = o.tw[0] + r() * (o.tw[1] - o.tw[0]); pts.push([x, wd, o.td[0] + r() * (o.td[1] - o.td[0]), 1]); x += wd; } }
      else if (c < o.flat + o.teeth + o.deep) { wd = o.dw[0] + r() * (o.dw[1] - o.dw[0]); pts.push([x, wd, o.dd[0] + r() * (o.dd[1] - o.dd[0]), 0]); x += wd; }
      else { wd = o.sw[0] + r() * (o.sw[1] - o.sw[0]); pts.push([x, wd, o.sd[0] + r() * (o.sd[1] - o.sd[0]), 0]); x += wd; }
    }
    pts.push([x, GP - x, 1 + r(), 0]);
    return function (p, dy, open) {
      if (open) p.moveTo(GP, depth + dy); else { p.moveTo(0, -2); p.lineTo(GP, -2); p.lineTo(GP, depth + dy); }
      for (var i = pts.length - 1; i >= 0; i--) {
        var q = pts[i], y = depth + dy;
        if (q[3] === 1) { p.lineTo(q[0] + q[1] * 0.42, y + q[2]); p.lineTo(q[0], y); }
        else p.quadraticCurveTo(q[0] + q[1] * 0.5, y + q[2] * 2, q[0], y);
      }
      if (!open) p.closePath();
    };
  }
  var TURF = {
    meadow: { flat: 0.22, teeth: 0.2, deep: 0.13, tw: [4, 8], td: [2.5, 6.5], dw: [12, 22], dd: [3.2, 5.5], sw: [9, 30], sd: [0.8, 2.6] },
    pine: { flat: 0.2, teeth: 0.3, deep: 0.1, tw: [3.5, 7], td: [3, 8], dw: [14, 26], dd: [3, 5], sw: [12, 34], sd: [0.8, 2.4] },
    marsh: { flat: 0.1, teeth: 0.1, deep: 0.3, tw: [2.6, 4.2], td: [7, 15], dw: [16, 40], dd: [3, 6.5], sw: [12, 30], sd: [1.2, 3] },
    snow: { flat: 0.2, teeth: 0, deep: 0.16, tw: [4, 8], td: [2, 4], dw: [30, 60], dd: [2.6, 5], sw: [30, 70], sd: [0.8, 2.6] }
  };

  /* Things long buried: an ammonite, a lost gear wheel, an old bone, a tunnel with a winter store. They lie deep, so
     they show only where a lot of soil does (a phone held upright, where a quarter of the screen is earth). Flat, in
     two tones of the soil itself, with no outline: part of the ground, never something to hit.
     kind 0..3, centre, size R, turn; lite and deep are the two tones. */
  function buriedThing(g, kind, cx, cy, R, rot, lite, deep) {
    var k, p;
    g.save(); g.translate(cx, cy); g.rotate(rot);
    if (kind === 0) {
      g.fillStyle = alpha(lite, 0.6); g.beginPath(); g.arc(0, 0, R, 0, TAU); g.fill();
      p = new Path2D(); var ribs = new Path2D();
      for (k = 0; k <= 60; k++) { var a = k / 60 * TAU * 2.4, rr = R * Math.pow(1 - k / 60, 1.25) * 0.94; if (k) p.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); else p.moveTo(rr, 0); }
      for (k = 0; k < 13; k++) { var a2 = k / 13 * TAU; ribs.moveTo(Math.cos(a2) * R * 0.66, Math.sin(a2) * R * 0.66); ribs.lineTo(Math.cos(a2 + 0.12) * R * 0.96, Math.sin(a2 + 0.12) * R * 0.96); }
      S.outline(g, R * 0.1, alpha(deep, 0.5), p); S.outline(g, R * 0.05, alpha(deep, 0.38), ribs);
    } else if (kind === 1) {
      p = new Path2D(); S.gear(p, 0, 0, R, 9, 0.2, 0);
      g.fillStyle = alpha(deep, 0.5); g.fill(p);
      g.fillStyle = alpha(lite, 0.34); g.beginPath(); g.arc(0, 0, R * 0.52, 0, TAU); g.fill();
      g.fillStyle = alpha(deep, 0.55); g.beginPath(); g.arc(0, 0, R * 0.2, 0, TAU); g.fill();
    } else if (kind === 2) {
      p = new Path2D(); p.moveTo(-R, 0); p.lineTo(R, 0);
      S.outline(g, R * 0.2, alpha(lite, 0.62), p);
      g.fillStyle = alpha(lite, 0.62); g.beginPath();
      for (k = -1; k <= 1; k += 2) { g.moveTo(k * R + R * 0.17, -R * 0.13); g.arc(k * R, -R * 0.13, R * 0.17, 0, TAU); g.moveTo(k * R + R * 0.17, R * 0.13); g.arc(k * R, R * 0.13, R * 0.17, 0, TAU); }
      g.fill();
    } else {
      p = new Path2D(); p.moveTo(-R, -R * 0.2); p.bezierCurveTo(-R * 0.4, R * 0.25, R * 0.1, -R * 0.4, R * 0.62, 0);
      S.outline(g, R * 0.26, alpha(deep, 0.42), p); S.outline(g, R * 0.18, alpha(shade(deep, -0.25), 0.45), p);
      g.fillStyle = alpha(deep, 0.42); g.beginPath(); g.ellipse(R * 0.72, R * 0.03, R * 0.36, R * 0.25, 0.1, 0, TAU); g.fill();
      g.fillStyle = alpha(shade(deep, -0.25), 0.45); g.beginPath(); g.ellipse(R * 0.72, R * 0.03, R * 0.31, R * 0.2, 0.1, 0, TAU); g.fill();
      g.fillStyle = alpha(lite, 0.5); for (k = 0; k < 4; k++) { g.beginPath(); g.ellipse(R * (0.54 + k * 0.11), R * (0.15 - (k % 2) * 0.04), R * 0.06, R * 0.045, 0, 0, TAU); g.fill(); }   // a winter store
    }
    g.restore();
  }
  function buried(g, G, deep) {
    var lite = mix(G.soilHi, G.soil, 0.35);
    buriedThing(g, 0, 410, 262, 40, 0.6, lite, deep); buriedThing(g, 0, 1010, 186, 22, 4, lite, deep);
    buriedThing(g, 1, 1180, 352, 36, 0.3, lite, deep); buriedThing(g, 2, 720, 330, 38, -0.3, lite, deep);
    buriedThing(g, 3, 180, 200, 60, 0.1, lite, deep); buriedThing(g, 3, 1390, 215, 52, -0.15, lite, deep); buriedThing(g, 2, 640, 176, 20, 0.5, lite, deep);
  }

  function paintGround(g, theme) {
    var Wd = S.world[theme], G = Wd.ground, r = rand(theme.length * 211 + 9), i, k, x, y;
    var deep = shade(G.soilShade, -0.3), snow = theme === 'snow', marsh = theme === 'marsh';
    // the marsh's soil takes some warmth from the low sun (the world's rim colour): its upper edge, its paler strata
    // and its pebbles, so the ground does not lie grey and dead under a rich sky
    var warm = marsh ? Wd.rim : null, soilHi = warm ? mix(G.soilHi, warm, 0.3) : G.soilHi;
    function wave(n1, a1, n2, a2, ph) { return function (x) { return a1 * Math.sin(TAU * n1 * x / GP + ph) + a2 * Math.sin(TAU * n2 * x / GP + ph * 2.3); }; }
    g.fillStyle = S.grad(g, 0, 0, 0, GD, [[0, warm ? mix(G.soilHi, warm, 0.5) : G.soilHi], [0.07, warm ? mix(G.soil, warm, 0.14) : G.soil], [0.5, G.soilShade], [1, deep]]); g.fillRect(0, 0, GP, GD);
    // strata: bands of lighter and darker earth, each with its own slow wave
    var depths = [30, 62, 104, 158, 226, 306, 390];
    for (i = 0; i < depths.length; i++) {
      var f0 = wave(1 + (i % 3), 5 + i * 1.4, 3 + i, 2.5, r() * 6), f1 = wave(2 + (i % 2), 4 + i, 4 + i, 2, r() * 6), th = 12 + i * 6 + r() * 8;
      g.fillStyle = alpha(i % 2 ? soilHi : shade(G.soilShade, -0.1), i % 2 ? (warm ? 0.26 : 0.2) : 0.26);
      g.beginPath(); g.moveTo(0, depths[i] + f0(0));
      for (x = 8; x <= GP; x += 8) g.lineTo(x, depths[i] + f0(x));
      for (x = GP; x >= 0; x -= 8) g.lineTo(x, depths[i] + th + f1(x));
      g.closePath(); g.fill();
      g.beginPath(); g.moveTo(0, depths[i] + f0(0));
      for (x = 8; x <= GP; x += 8) g.lineTo(x, depths[i] + f0(x));
      S.outline(g, HAIR, alpha(i % 2 ? soilHi : deep, 0.4));
    }
    if (warm) { g.fillStyle = S.grad(g, 0, 6, 0, 70, [[0, alpha(warm, 0.3)], [1, alpha(warm, 0)]]); g.fillRect(0, 6, GP, 64); }
    // flecks of grit
    S.speckle(g, null, 260, 31 + theme.length, soilHi, { x: 0, y: 14, w: GP, h: GD - 20, min: 0.8, max: 2.2, alpha: 0.4 });
    S.speckle(g, null, 240, 57 + theme.length, deep, { x: 0, y: 14, w: GP, h: GD - 20, min: 0.8, max: 2.4, alpha: 0.4 });
    if (warm) S.speckle(g, null, 70, 83, warm, { x: 0, y: 14, w: GP, h: 110, min: 0.8, max: 1.9, alpha: 0.3 });
    buried(g, G, deep);
    // roots feeling down from the turf
    if (!snow) {
      for (i = 0; i < 16; i++) {
        var rx = (i + r()) * GP / 16, len = 14 + r() * (marsh ? 26 : 46), p = new Path2D(), sway = (r() - 0.5) * 22;
        p.moveTo(rx, 4); p.bezierCurveTo(rx + sway * 0.2, len * 0.4, rx + sway, len * 0.5, rx + sway * 0.7, len);
        if (r() < 0.6) { p.moveTo(rx + sway * 0.45, len * 0.45); p.quadraticCurveTo(rx + sway * 0.4 - 8, len * 0.62, rx + sway * 0.2 - 11, len * 0.82); }
        S.outline(g, 3.2, alpha(deep, 0.75), p); S.outline(g, 1.5, mix(P.bark, soilHi, 0.5), p);
      }
    } else {
      // lenses of clear ice in the frozen earth
      for (i = 0; i < 14; i++) {
        x = r() * GP; y = 30 + r() * 300; var lw = 18 + r() * 44, lh = 3 + r() * 5;
        g.fillStyle = alpha(P.snow, 0.3); g.beginPath(); g.ellipse(x, y, lw, lh, (r() - 0.5) * 0.3, 0, TAU); g.fill();
        g.fillStyle = alpha(P.white, 0.5); g.beginPath(); g.ellipse(x - lw * 0.2, y - lh * 0.3, lw * 0.5, lh * 0.25, 0, 0, TAU); g.fill();
      }
    }
    // lumps bedded in the soil, fewer and bigger further down. They are flat, in two tones of the soil itself, with
    // no outline, and none lies near the surface: nothing down here may look like a stone ball that could be hit.
    for (i = 0; i < 30; i++) {
      var d = r(); x = r() * GP; var sr = 3 + r() * r() * 11 + d * 7, sq = 0.55 + r() * 0.35; y = 56 + sr + d * d * (GD - 120);
      if (x < sr * 1.3 || x > GP - sr * 1.3) continue;
      var blob = new Path2D();
      S.blob(blob, x, y, sr, sr * sq, { seed: i + 3, wobble: 0.14, n: 7 });
      g.fillStyle = mix(warm ? mix(G.soilHi, warm, 0.42 * (1 - d)) : G.soilHi, G.soil, 0.25 + d * 0.5); g.fill(blob);
      S.crescent(g, blob, sr * 0.22, sr * 0.3, mix(G.soil, G.soilShade, 0.45 + d * 0.4), 1);
    }
    S.grain(g, null, 0.14, 1, [0, 0, GP, GD]);
    // the turf: a soft shadow under its lip, a darker under-edge, the top colour, and a bright strip along the very top.
    // In the marsh it is a thick cushion of moss: deeper, lumpier, stippled, with strands hanging into the soil.
    var depth = snow ? 13 : marsh ? 11.5 : 9.5, edge = turfEdge(r, depth, TURF[theme]);
    g.fillStyle = S.grad(g, 0, depth, 0, depth + 24, [[0, alpha(P.shadow, 0.34)], [1, alpha(P.shadow, 0)]]); g.fillRect(0, depth - 4, GP, 30);
    var under = new Path2D(), turf = new Path2D(), lip = new Path2D(); edge(under, marsh ? 2.6 : 2.4); edge(turf, 0); edge(lip, marsh ? 2.6 : 2.4, true);
    g.fillStyle = G.topShade; g.fill(under);
    var topHi = warm ? mix(G.topHi, warm, 0.3) : G.topHi;
    g.fillStyle = S.grad(g, 0, 0, 0, depth + 8, marsh ? [[0, mix(G.top, G.topHi, 0.62)], [0.42, mix(G.top, G.topHi, 0.12)], [1, mix(G.top, G.topShade, 0.5)]] : [[0, mix(G.top, G.topHi, 0.3)], [0.5, G.top], [1, mix(G.top, G.topShade, 0.35)]]); g.fill(turf);
    g.save(); g.clip(turf);
    // texture on the turf
    if (marsh) {
      // moss: round cushions lit from above, and a stipple of dark and pale dots
      for (i = 0; i < 90; i++) { x = r() * GP; var cw = 7 + r() * 13; y = 4.5 + r() * 5; g.fillStyle = alpha(i % 3 ? G.topHi : topHi, 0.3 + r() * 0.22); g.beginPath(); g.ellipse(x, y, cw, 2.2 + r() * 2.4, 0, Math.PI, TAU); g.fill(); }
      g.fillStyle = alpha(G.topShade, 0.75); g.beginPath();
      for (i = 0; i < 420; i++) { x = r() * GP; y = 4 + r() * (depth + 6); var dr = 0.55 + r() * 0.75; g.moveTo(x + dr, y); g.arc(x, y, dr, 0, TAU); }
      g.fill();
      g.fillStyle = alpha(topHi, 0.8); g.beginPath();
      for (i = 0; i < 260; i++) { x = r() * GP; y = 3.4 + r() * depth * 0.7; dr = 0.5 + r() * 0.6; g.moveTo(x + dr, y); g.arc(x, y, dr, 0, TAU); }
      g.fill();
    } else {
      g.beginPath();
      for (i = 0; i < 300; i++) { x = r() * GP; y = 3.5 + r() * (depth + 2); if (snow) { g.moveTo(x + 1, y); g.arc(x, y, 0.5 + r() * 0.7, 0, TAU); } else { g.moveTo(x - 1.6, y + 1.8); g.lineTo(x, y - 1.6); g.lineTo(x + 1.6, y + 1.8); } }
      if (snow) { g.fillStyle = alpha(G.topShade, 0.8); g.fill(); } else S.outline(g, HAIR, alpha(G.topShade, 0.7));
      g.beginPath();
      for (i = 0; i < 160; i++) { x = r() * GP; y = 4 + r() * depth; g.moveTo(x - 1.4, y + 1.5); g.lineTo(x, y - 1.3); g.lineTo(x + 1.4, y + 1.5); }
      if (!snow) S.outline(g, HAIR, alpha(G.topHi, 0.75));
    }
    g.fillStyle = topHi; g.fillRect(0, 0, GP, 2.8);
    g.restore();
    // only the hanging edge is lined (the turf's own ends are the ends of the tile: a line there would show as a seam)
    S.outline(g, HAIR, alpha(S.inkFor(G.topShade), 0.7), lip);
    g.beginPath(); g.moveTo(-4, 0); g.lineTo(GP + 4, 0); S.outline(g, LINE, P.ink);
    // short blades growing up THROUGH the ink line, in uneven clumps, so the surface is turf and not a ruled wire: each
    // blade's foot hides a few px of the line, and its own outline starts where the line's upper edge was
    if (!snow) {
      var fills = [new Path2D(), new Path2D(), new Path2D()], cols = [mix(G.top, G.topHi, 0.3), G.top, mix(G.top, G.topShade, 0.45)];
      x = 70 + r() * 30;
      while (x < GP - 60) {
        var nb = 1 + Math.floor(r() * (marsh ? 4 : 3.4)), fan = (r() - 0.5) * 3;
        for (k = 0; k < nb; k++) {
          var bx = x + k * (marsh ? 2.6 : 3.6) + (r() - 0.5), bh = marsh ? 5 + r() * 6.5 : 3 + r() * r() * 5.5, bw = marsh ? 1.15 + r() * 0.4 : 1.6 + r() * 0.9, ln = (k - (nb - 1) / 2) * (marsh ? 1.1 : 1.8) + fan + (r() - 0.5) * 2, f = fills[Math.floor(r() * 3)];
          f.moveTo(bx - bw, 2.4); f.quadraticCurveTo(bx - bw * 0.6 + ln * 0.25, -bh * 0.55, bx + ln, -bh); f.quadraticCurveTo(bx + bw * 0.8 + ln * 0.3, -bh * 0.45, bx + bw, 2.4); f.closePath();
        }
        x += nb * 3.4 + 9 + r() * r() * 95;
      }
      g.save(); g.beginPath(); g.rect(0, -GM, GP, GM - 1.3); g.clip();
      for (k = 0; k < 3; k++) S.outline(g, THIN * 2, P.ink, fills[k]);
      g.restore();
      for (k = 0; k < 3; k++) { g.fillStyle = cols[k]; g.fill(fills[k]); }
    }
  }

  function groundTile(theme, q) {
    var fam = groundCache[theme] || (groundCache[theme] = {});
    if (fam[q]) return fam[q];
    for (var old in fam) if (Object.keys(fam).length >= 2) delete fam[old];
    var c = makeCanvas(GP * q, (GD + GM) * q), g = c.getContext('2d');
    g.setTransform(c.width / GP, 0, 0, c.height / (GD + GM), 0, GM * c.height / (GD + GM));
    paintGround(g, theme);
    fam[q] = c;
    return c;
  }

  /* On a tall screen (a phone held upright) the soil runs on below the painted tile. The strata carry on to the bottom
     edge, darkening gradually, with a few buried lumps, so the screen never ends in a blank bar. Drawn live: it is only
     a handful of wide shapes, and only when that part of the screen shows. */
  function deepSoil(g, G, w, h, top, x0, k) {
    var deep = shade(G.soilShade, -0.3), dark = shade(deep, -0.4), i, x, n = 0, stepX = 28;
    g.fillStyle = S.grad(g, 0, top, 0, Math.max(top + 1, h), [[0, deep], [1, mix(deep, dark, 0.8)]]); g.fillRect(0, top - 1, w, h - top + 1);
    for (var y = top + 26 * k; y < h + 30 * k && n < 12; y += (58 + n * 9) * k, n++) {
      var f = TAU / GP, a1 = (9 + n * 1.5) * k, p1 = hash(n, 41) * 6, p2 = hash(n, 42) * 6, th = (20 + n * 5 + hash(n, 43) * 10) * k;
      g.fillStyle = alpha(n % 2 ? mix(G.soilShade, G.soil, 0.25) : dark, n % 2 ? 0.38 : 0.42);
      g.beginPath();
      for (x = -stepX; x <= w + stepX; x += stepX) { var X = (x - x0) / k, yy = y + a1 * Math.sin(X * f * (1 + n % 3) + p1) + a1 * 0.4 * Math.sin(X * f * (4 + n) + p2); if (x === -stepX) g.moveTo(x, yy); else g.lineTo(x, yy); }
      for (x = w + stepX; x >= -stepX; x -= stepX) { X = (x - x0) / k; g.lineTo(x, y + th + a1 * 0.8 * Math.sin(X * f * (2 + n % 2) + p2) + a1 * 0.3 * Math.sin(X * f * (5 + n) + p1)); }
      g.closePath(); g.fill();
    }
    // big buried things, one to a cell of 560 art px, scattered by a hash of the cell so they scroll with the ground
    var bc = 560, b0 = Math.floor(-x0 / k / bc) - 1, b1 = Math.ceil((w - x0) / k / bc) + 1, lite = mix(G.soilShade, G.soil, 0.55);
    for (var br = 0; br < 4 && top + br * 330 * k < h; br++) for (var bq = b0; bq <= b1; bq++) {
      if (hash(bq, 400 + br) < 0.25) continue;
      var bR = (46 + hash(bq, 410 + br) * 50) * k, bx = x0 + (bq + 0.25 + hash(bq, 420 + br) * 0.5) * bc * k, by = top + (br + 0.3 + hash(bq, 430 + br) * 0.4) * 330 * k;
      if (by - bR < top + 6 * k) by = top + 6 * k + bR;
      buriedThing(g, Math.floor(hash(bq, 440 + br) * 4), bx, by, bR, (hash(bq, 450 + br) - 0.5) * 1.6, lite, dark);
    }
    // buried lumps, two flat tones of the soil, scattered the same way
    var cell = 190, c0 = Math.floor(-x0 / k / cell) - 1, c1 = Math.ceil((w - x0) / k / cell) + 1, rows = Math.ceil((h - top) / (cell * 0.6 * k)) + 1;
    for (var rw = 0; rw < rows && rw < 8; rw++) for (var c = c0; c <= c1; c++) {
      if (hash(c, 300 + rw) < 0.45) continue;
      var lx = x0 + (c + 0.2 + hash(c, 310 + rw) * 0.6) * cell * k, ly = top + (rw + 0.25 + hash(c, 320 + rw) * 0.5) * cell * 0.6 * k, lr = (7 + hash(c, 330 + rw) * 12) * k;
      if (ly - lr < top + 4 * k) continue;
      g.fillStyle = mix(G.soilShade, G.soil, 0.2); g.beginPath(); g.ellipse(lx, ly, lr, lr * 0.62, (hash(c, 340 + rw) - 0.5) * 0.5, 0, TAU); g.fill();
      g.fillStyle = alpha(G.soil, 0.55); g.beginPath(); g.ellipse(lx - lr * 0.2, ly - lr * 0.16, lr * 0.62, lr * 0.3, (hash(c, 340 + rw) - 0.5) * 0.5, 0, TAU); g.fill();
    }
  }

  /* ---- foreground tufts: small outlined plants that sway; each is a cached picture sheared from its foot ---- */
  var TW = 52, TH = 34, TFOOT = 4;       // sprite box and how far below the ground line its foot goes
  function blade(p, x, hgt, lean, wd) {
    p.moveTo(x - wd, TFOOT); p.quadraticCurveTo(x - wd * 0.6 + lean * 0.25, -hgt * 0.55, x + lean, -hgt); p.quadraticCurveTo(x + wd * 0.9 + lean * 0.3, -hgt * 0.45, x + wd, TFOOT); p.closePath();
  }
  function grassTuft(g, r, c1, c2, n, hmax) {
    var back = new Path2D(), front = new Path2D(), i;
    for (i = 0; i < n; i++) blade(i % 2 ? front : back, (i - (n - 1) / 2) * 5.6 + (r() - 0.5) * 2, hmax * (0.55 + r() * 0.45), (i - (n - 1) / 2) * 2.6 + (r() - 0.5) * 6, 3 + r() * 1.1);
    g.fillStyle = c2; g.fill(back); S.outline(g, THIN, P.ink, back);
    g.fillStyle = c1; g.fill(front); S.crescent(g, front, 1.3, 1, c2, 0.7); S.outline(g, THIN, P.ink, front);
  }
  function stemTo(g, x0, x1, y1, colour) {
    var p = new Path2D(); p.moveTo(x0, TFOOT); p.quadraticCurveTo(x0, y1 * 0.5, x1, y1);
    S.outline(g, 4.4, P.ink, p); S.outline(g, 1.8, colour, p);
  }
  function flower(g, x, y, r0, petal, heart) {
    var p = new Path2D(), i;
    for (i = 0; i < 5; i++) pCircle(p, x + Math.cos(i * TAU / 5 - 1.57) * r0 * 0.95, y + Math.sin(i * TAU / 5 - 1.57) * r0 * 0.95, r0 * 0.72);
    S.outline(g, 3, P.ink, p); g.fillStyle = petal; g.fill(p);
    g.fillStyle = heart; g.beginPath(); g.arc(x, y, r0 * 0.55, 0, TAU); g.fill();
  }
  function toadstool(g, x, hgt, capW, cap, stem, dots) {
    var st = new Path2D(); st.moveTo(x - 2.2, TFOOT); st.quadraticCurveTo(x - 1.4, -hgt * 0.5, x - 1.8, -hgt + 2); st.lineTo(x + 1.8, -hgt + 2); st.quadraticCurveTo(x + 1.6, -hgt * 0.5, x + 2.6, TFOOT); st.closePath();
    g.fillStyle = stem; g.fill(st); S.outline(g, THIN, P.ink, st);
    var cp = new Path2D(); cp.moveTo(x - capW, -hgt + 2.5); cp.bezierCurveTo(x - capW, -hgt - capW * 0.95, x + capW, -hgt - capW * 0.95, x + capW, -hgt + 2.5); cp.quadraticCurveTo(x, -hgt + 4.4, x - capW, -hgt + 2.5); cp.closePath();
    g.fillStyle = cap; g.fill(cp);
    S.crescent(g, cp, 1.6, 1.8, P.shadeTint, 0.9, 'multiply');
    if (dots) { g.fillStyle = dots; g.beginPath(); g.arc(x - capW * 0.4, -hgt - capW * 0.2, capW * 0.17, 0, TAU); g.arc(x + capW * 0.25, -hgt - capW * 0.4, capW * 0.14, 0, TAU); g.arc(x + capW * 0.5, -hgt + 0.3, capW * 0.12, 0, TAU); g.fill(); }
    S.outline(g, THIN, P.ink, cp);
  }
  /* TUFTS[theme] = list of { sway, paint(g, r, G, Wd) }. Foreground plants stay out of the play field's way: none is
     taller than 12 art px (under 0.2 m, with the size jitter), none is brighter than the ground band it grows from
     (flowers and caps are the world's accents dulled towards the turf's shade), and none glows. */
  function dull(c, G, kk) { return mix(c, G.topShade, kk === undefined ? 0.34 : kk); }
  var TUFTS = {
    meadow: [
      { sway: 1, paint: function (g, r, G) { grassTuft(g, r, G.top, G.topShade, 5, 11); } },
      { sway: 1, paint: function (g, r, G) { grassTuft(g, r, mix(G.top, G.topShade, 0.3), G.topShade, 4, 9.5); } },
      { sway: 1, paint: function (g, r, G) { grassTuft(g, r, G.top, G.topShade, 3, 8); } },
      { sway: 0.8, paint: function (g, r, G, Wd) { stemTo(g, -3, -6, -8, G.topShade); stemTo(g, 4, 7, -5.5, G.topShade); grassTuft(g, r, G.top, G.topShade, 4, 7); flower(g, -6, -8.4, 2.5, dull(Wd.accent, G), dull(Wd.accent2, G)); flower(g, 7, -6, 2.1, dull(P.cream, G, 0.4), dull(Wd.accent2, G)); } },
      { sway: 0.8, paint: function (g, r, G, Wd) { stemTo(g, 1, 3, -8, G.topShade); grassTuft(g, r, G.top, G.topShade, 4, 7); flower(g, 3, -8.5, 2.6, dull(Wd.accent2, G, 0.4), dull(P.honeyShade, G)); } },
      { sway: 0.6, paint: function (g, r, G, Wd) { stemTo(g, -4, -5, -5, G.topShade); stemTo(g, 3, 5, -7, G.topShade); flower(g, -5, -5.6, 2.1, dull(P.cream, G, 0.4), dull(Wd.accent2, G)); flower(g, 5, -7.6, 2.1, dull(Wd.accent, G), dull(P.cream, G, 0.4)); grassTuft(g, r, G.top, G.topShade, 3, 6); } }
    ],
    pine: [
      { sway: 1, paint: function (g, r, G) { grassTuft(g, r, G.top, G.topShade, 5, 11); } },
      { sway: 1, paint: function (g, r, G) { grassTuft(g, r, mix(G.top, G.topShade, 0.3), G.topShade, 3, 9); } },
      { sway: 0.7, paint: function (g, r, G) {            // a fern
        for (var sd = -1; sd <= 1; sd += 2) { var p = new Path2D(), n = 5; for (var i = 0; i < n; i++) { var u = (i + 1) / n, cx = sd * u * 14, cy = -u * (1.6 - u) * 10; p.moveTo(cx, cy + 1); p.ellipse(cx, cy - 1.8 * (1.15 - u), 2.3 * (1.2 - u * 0.6), 3.3 * (1.2 - u * 0.6), sd * 0.5, 0, TAU); }
          var st = new Path2D(); st.moveTo(0, TFOOT); st.quadraticCurveTo(sd * 5, -8, sd * 14, -6);
          S.outline(g, 3, P.ink, p); S.outline(g, 4.2, P.ink, st); g.fillStyle = sd < 0 ? G.top : mix(G.top, G.topShade, 0.3); g.fill(p); S.outline(g, 1.6, G.topShade, st); } } },
      { sway: 0, paint: function (g, r, G, Wd) { toadstool(g, 4, 4.5, 3.8, dull(Wd.accent, G), dull(P.cream, G, 0.4), null); toadstool(g, -6, 7, 5, dull(Wd.accent, G), dull(P.cream, G, 0.4), dull(P.cream, G, 0.3)); } },
      { sway: 0, paint: function (g, r, G, Wd) { toadstool(g, 0, 5.5, 4.6, dull(Wd.accent2, G, 0.42), dull(P.cream, G, 0.4), null); grassTuft(g, r, G.top, G.topShade, 3, 7); } },
      { sway: 1, paint: function (g, r, G) { grassTuft(g, r, G.top, G.topShade, 4, 10); } }
    ],
    marsh: [
      { sway: 1, paint: function (g, r, G) { grassTuft(g, r, G.top, G.topShade, 5, 11.5); } },
      { sway: 1, paint: function (g, r, G) { grassTuft(g, r, mix(G.top, G.topShade, 0.35), G.topShade, 4, 10); } },
      { sway: 0.8, paint: function (g, r, G) {            // short cattails
        stemTo(g, -4, -6, -10.5, G.top); stemTo(g, 4, 6, -8, G.top);
        g.beginPath(); g.ellipse(-6, -8.4, 1.9, 3.1, -0.12, 0, TAU); g.moveTo(7.8, -6.2); g.ellipse(6, -6.2, 1.8, 2.8, 0.1, 0, TAU); g.fillStyle = P.bark; g.fill(); S.outline(g, THIN, P.ink);
        grassTuft(g, r, G.top, G.topShade, 3, 7.5); } },
      // marsh mushrooms: the world's accent at low saturation, and no glow (cyan light belongs to the Tinkers' portholes)
      { sway: 0, paint: function (g, r, G, Wd) { toadstool(g, 5, 4.5, 3.8, mix(Wd.accent, G.top, 0.62), mix(P.cream, G.topShade, 0.5), null); toadstool(g, -5, 7, 5, mix(Wd.accent, G.top, 0.62), mix(P.cream, G.topShade, 0.5), null); } },
      { sway: 1, paint: function (g, r, G) { grassTuft(g, r, G.top, G.topShade, 3, 9); } },
      { sway: 0, paint: function (g, r, G, Wd) { toadstool(g, 0, 5.5, 4.4, mix(Wd.accent2, G.topShade, 0.6), mix(P.cream, G.topShade, 0.5), null); grassTuft(g, r, G.top, G.topShade, 3, 7); } }
    ],
    snow: [
      { sway: 0, paint: function (g, r, G) {              // a drift of snow
        var p = new Path2D(); p.moveTo(-20, TFOOT); p.bezierCurveTo(-14, -5, -6, -7.5, 0, -6.6); p.bezierCurveTo(8, -6, 13, -3.4, 19, TFOOT); p.closePath();
        g.fillStyle = mix(G.top, G.topShade, 0.12); g.fill(p); S.crescent(g, p, 2.4, 2.8, G.topShade, 0.9); S.outline(g, THIN, P.ink, p); } },
      { sway: 0.6, paint: function (g, r, G, Wd) {        // a bare twig with two winter berries
        var p = new Path2D(); p.moveTo(0, TFOOT); p.quadraticCurveTo(1, -5, -2, -10.5); p.moveTo(0.5, -4); p.lineTo(6.5, -8.6); p.moveTo(-0.6, -6.5); p.lineTo(-7, -9.4);
        S.outline(g, 4.2, P.ink, p); S.outline(g, 1.7, P.bark, p);
        var b = new Path2D(); pCircle(b, 7, -9.2, 1.9); pCircle(b, -7.5, -10, 1.8);
        S.outline(g, 2.8, P.ink, b); g.fillStyle = mix(Wd.accent, P.bark, 0.35); g.fill(b); } },
      { sway: 1, paint: function (g, r, G) { grassTuft(g, r, P.acorn, P.acornShade, 4, 10.5); } },
      { sway: 0, paint: function (g, r, G) {
        var p = new Path2D(); p.moveTo(-13, TFOOT); p.bezierCurveTo(-9, -4, -2, -5.5, 3, -4.6); p.bezierCurveTo(8, -3.8, 10, -2, 13, TFOOT); p.closePath();
        g.fillStyle = mix(G.top, G.topShade, 0.12); g.fill(p); S.crescent(g, p, 2, 2.4, G.topShade, 0.9); S.outline(g, THIN, P.ink, p); grassTuft(g, r, P.acorn, P.acornShade, 2, 9.5); } },
      { sway: 1, paint: function (g, r, G) { grassTuft(g, r, mix(P.acorn, G.topShade, 0.4), P.acornShade, 3, 9); } },
      { sway: 0.5, paint: function (g, r, G) {
        var p = new Path2D(); p.moveTo(-2, TFOOT); p.quadraticCurveTo(-3, -4, 1.5, -10); p.moveTo(-1.5, -3.5); p.lineTo(-7.5, -7.4); p.moveTo(0, -6.4); p.lineTo(6.5, -8.8);
        S.outline(g, 4.2, P.ink, p); S.outline(g, 1.7, P.bark, p);
        g.fillStyle = G.topShade; g.beginPath(); g.ellipse(-7.5, -8.2, 2.6, 1.3, 0.4, 0, TAU); g.ellipse(6.5, -9.6, 2.4, 1.2, -0.2, 0, TAU); g.fill(); } }
    ]
  };
  var TCELL = 44;

  W.drawGround = function (g, theme, v) {
    if (!S.world[theme]) theme = 'meadow';
    v = v || {};
    var Wd = S.world[theme], G = Wd.ground, w = v.w || 915, h = v.h || 412, t = v.t || 0, zoom = v.zoom || 40, camX = v.camX || 0;
    var gy = v.groundY === undefined ? h * 0.8 : v.groundY, k = zoom / 64, dpr = ctxScale(g);
    curTheme = theme;
    if (gy - GM * k > h) return;
    touch(theme);
    var q = k * dpr > 1.08 ? 2 : 1, tile = groundTile(theme, q);
    var x0 = w / 2 - camX * zoom, left = -x0 / k, first = Math.floor(left / GP), x, i;
    for (i = first; ; i++) {
      var a = Math.round(x0 + i * GP * k), b = Math.round(x0 + (i + 1) * GP * k);
      if (a > w) break;
      g.drawImage(tile, a, gy - GM * k, b - a + 1, (GD + GM) * k);
    }
    var below = gy + GD * k - 1;
    if (below < h) deepSoil(g, G, w, h, below, x0, k);
    // tufts
    var list = TUFTS[theme], c0 = Math.floor((left - TW) / TCELL), c1 = Math.ceil((left + w / k + TW) / TCELL), ts = theme.length * 13;
    for (var c = c0; c <= c1; c++) {
      if (hash(c, ts) > 0.42) continue;
      var ax = (c + 0.2 + hash(c, ts + 1) * 0.6) * TCELL;
      if (ax > -44 && ax < 54) continue;                      // the sling's roots have this patch to themselves
      var vi = Math.floor(hash(c, ts + 2) * list.length), T = list[vi], flip = hash(c, ts + 3) < 0.5 ? -1 : 1, sz = 0.8 + hash(c, ts + 4) * 0.24;
      var sh = T.sway ? (noise(t * 0.8 + ax * 0.004, 5) * 0.2 + Math.sin(t * 1.9 + ax * 0.05) * 0.05) * T.sway : 0;
      g.save();
      g.transform(k * sz * flip, 0, -sh * k * sz, k * sz, x0 + ax * k, gy);
      g.translate(0, -TH / 2 + TFOOT);
      blit(g, 'tuft|' + theme + '|' + vi, TW, TH, 2, tuftPainter(theme, vi));
      g.restore();
    }
  };
  function tuftPainter(theme, vi) {
    // nothing of a tuft is painted below the ground line (its foot is cut off inside the line's own thickness), so
    // no stroke can peep out under a block that stands on it
    return function (x) { x.translate(0, TH / 2 - TFOOT); x.beginPath(); x.rect(-TW, -TH, TW * 2, TH + 0.7); x.clip(); TUFTS[theme][vi].paint(x, rand(theme.length * 5 + vi * 11 + 3), S.world[theme].ground, S.world[theme]); };
  }

  /* ================================================================== housekeeping =============================== */

  W.prewarm = function (theme, v) {
    if (!S.world[theme]) return;
    v = v || {};
    var dpr = v.dpr || (typeof devicePixelRatio === 'number' ? devicePixelRatio : 1), h = v.h || 412, s = uiScale(v.w || 915, h);
    touch(theme);
    layerSet(theme, v.w || 915, s, dpr); cloudSet(theme, s, dpr);
    groundTile(theme, ((v.zoom || 40) / 64) * dpr > 1.08 ? 2 : 1);
  };
  W.clearCache = function () { sprites.clear(); spritePx = 0; layerCache = {}; cloudCache = {}; groundCache = {}; auroraCache = {}; recent = []; };
  W.stats = function () {
    var lp = 0, t, i;
    for (t in layerCache) for (i = 0; i < layerCache[t].layers.length; i++) lp += layerCache[t].layers[i].canvas.width * layerCache[t].layers[i].canvas.height;
    for (t in groundCache) for (i in groundCache[t]) lp += groundCache[t][i].width * groundCache[t][i].height;
    return { sprites: sprites.size, spritePixels: spritePx, layerPixels: lp };
  };
})();
