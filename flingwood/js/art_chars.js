/* Flingwood: FW.chars, the cast (character artist).

   FW.chars.draw(g, kind, s)         the six heroes and the acorn        (contract: dev/CONTRACT.md)
   FW.chars.drawTinker(g, kind, s)   the four Tinkers
   FW.chars.portrait(g, kind, size)  any of them, centred on (0, 0), for the interface

   Every character is a rig drawn in code with the helpers of FW.style and the rules of dev/STYLE.md:
     - the parts that never change shape (body, markings, shading, ears, plates, rivets) are drawn once into a small
       offscreen sprite at the resolution read from g.getTransform(), and blitted after that;
     - everything that acts (eyes, lids, brows, mouth, tail, wings, antennae, paws, key, steam, sparks) is drawn
       live on top, so a face costs a handful of fills a frame.
   Each hero has its OWN face rig (HERO.<kind>.face): the eyes, mouth and the way each state is acted are drawn per
   species, from a few shared primitives (bead, paleEye, arcEye, mouthOpen ...).
   The light stays at the top left however the engine has rotated the context: the rotation is read from the
   transform, and the shading is drawn for that angle (in 24 steps, one sprite each).

   Eyes are ONE construction for all six heroes (STYLE 6): glossy ink beads with a two-dot glint and no white at
   rest; whites appear only on some 'aim' and 'hit' faces. The badger's beads sit on a patch of grey fur, because its
   eyes are in the black stripe; the firefly's sit in a pale face let into its dark cap.
   A hero that has rolled off upright, or is in the air, tucks its feet in, and its pale belly sinks towards the
   colour of the fur round it, so that a belly turned to the sky never reads as a second highlight.

   Optional extras in s, none of them required by the contract:
     s.seed    a number per individual, so two of a kind do not blink in step
     s.theme   'meadow' | 'pine' | 'marsh' | 'snow': the world whose rim light to use (default FW.chars.theme)
     s.shadow  0..1: also draw a contact shadow under the character (the engine normally draws its own, or none)
   If the engine keeps ONE s object per character and updates it, state changes get a transition (the wobble after a
   hit starts big and settles). With a fresh object every frame that still works, as a steady loop.

   FW.chars.cache = false turns the sprite cache off (everything is then drawn as vectors every frame).
   FW.chars.theme = 'marsh' sets the default rim light.  FW.chars.stats() → { sprites, pixels }.  FW.chars.flush().
   FW.chars.extent(kind) → [x0, y0, x1, y1] in units of r: the TRUE box of the resting picture, measured from its
   pixels once per kind (overhang and ink line included; the firefly's glow and the shadow are not).
   FW.chars.portrait fits that box to FW.chars.PORTRAIT_FILL (0.84) of the size it is given.
   Most overhang is within a quarter of r; the deliberate exceptions are the squirrel's tail (to x = -2.0 r and
   y = -1.65 r), the mole's digging hands (x = ±1.5 r), the firefly's wing cases and wings (±1.6 r), the Tinkers' keys
   (to 1.6 r, ±1.75 r on the big one), the plain Tinker's antenna (y = -1.7 r), and the boss's pauldrons (±1.3 r) and
   pipes (y = -1.8 r).

   Cost: nothing that animates continuously rebuilds a sprite. Breathing, squash, stretch, the firefly's pulse, a
   Tinker's steam, sparks and rattle are all transforms of, or small live drawings over, sprites that are made once
   per (kind, size, light step, world, pose); glows come from one small gradient sprite per colour. */
(function () {
  'use strict';
  var FW = window.FW = window.FW || {};
  var S = FW.style;
  var chars = FW.chars = FW.chars || {};
  var TAU = Math.PI * 2, PI = Math.PI;

  var HERO_KINDS = ['hedgehog', 'squirrel', 'mole', 'badger', 'frog', 'firefly', 'acorn'];
  var TINKER_KINDS = ['tinker', 'helmet', 'big', 'boss'];
  chars.kinds = HERO_KINDS; chars.tinkerKinds = TINKER_KINDS;
  chars.cache = chars.cache !== false;
  chars.theme = chars.theme || 'meadow';

  if (!S) {   // no style sheet loaded: plain discs, so the game still runs
    var plain = function (g, kind, s) {
      g.fillStyle = TINKER_KINDS.indexOf(kind) >= 0 ? '#DDA63A' : '#B9763F';
      g.beginPath(); g.arc(0, 0, (s && s.r) || 20, 0, TAU); g.fill();
      g.lineWidth = 3; g.strokeStyle = '#2E2230'; g.stroke();
    };
    chars.draw = plain; chars.drawTinker = plain;
    chars.portrait = function (g, kind, size) { plain(g, kind, { r: size * 0.36 }); };
    return;
  }

  var P = S.pal;
  var clamp = S.clamp;

  /* ------------------------------------------------------------------ small tools -------------------------------- */

  function scalePts(r, pts) { var o = []; for (var i = 0; i < pts.length; i++) o.push([pts[i][0] * r, pts[i][1] * r]); return o; }
  function sp(r, pts, tension) { var p = new Path2D(); S.smooth(p, scalePts(r, pts), true, tension); return p; }          // soft closed shape
  function rp(r, pts, rad) {                                                                                             // angular closed shape
    var p = new Path2D(), q = rad;
    if (rad && rad.length) { q = []; for (var i = 0; i < rad.length; i++) q.push(rad[i] * r); } else q = (rad || 0) * r;
    S.roundPoly(p, scalePts(r, pts), q); return p;
  }
  function el(x, y, rx, ry, rot) { var p = new Path2D(); S.ellipse(p, x, y, rx, ry, rot || 0); return p; }
  function pair(fn) { fn(-1); fn(1); }
  function fillEl(g, x, y, rx, ry, rot) { g.beginPath(); g.ellipse(x, y, Math.max(0, rx), Math.max(0, ry), rot || 0, 0, TAU); g.fill(); }
  function rad(deg) { return deg * PI / 180; }
  function outside(path) { var cut = new Path2D(); cut.rect(-4096, -4096, 8192, 8192); cut.addPath(path); return cut; }   // clip with 'evenodd'
  /* The outline of a ribbon along a centre line, with a half-width at each point (the squirrel's tail). */
  function ribbon(cl, hw) {
    var a = [], b = [], n = cl.length;
    for (var i = 0; i < n; i++) {
      var p0 = cl[Math.max(0, i - 1)], p1 = cl[Math.min(n - 1, i + 1)], dx = p1[0] - p0[0], dy = p1[1] - p0[1], d = Math.hypot(dx, dy) || 1;
      a.push([cl[i][0] - dy / d * hw[i], cl[i][1] + dx / d * hw[i]]);
      b.unshift([cl[i][0] + dy / d * hw[i], cl[i][1] - dx / d * hw[i]]);
    }
    return a.concat(b);
  }

  /* ------------------------------------------------------------------ the draw context --------------------------- */

  /* C holds what one draw call needs: the context's rotation and scale, the light in the character's own axes, line
     weights for this size and the key prefix of its sprites. */
  var C = null;
  var L0 = { x: S.light.x, y: S.light.y };
  var LSTEPS = 24;

  function begin(g, kind, r, s) {
    var m = g.getTransform();
    var ang = Math.atan2(m.b, m.a), sc = Math.hypot(m.a, m.b) || 1;
    var li = ((Math.round(ang / (TAU / LSTEPS)) % LSTEPS) + LSTEPS) % LSTEPS;
    var qa = chars.cache ? li * TAU / LSTEPS : ang;
    var c = Math.cos(-qa), sn = Math.sin(-qa);
    var theme = (s && s.theme) || chars.theme, W = S.world[theme] || S.world.meadow;
    var bs = Math.pow(2, Math.ceil(Math.log(sc) / Math.LN2 * 4 - 0.001) / 4);
    bs = clamp(bs, 0.25, 8);
    var off = Math.abs(Math.atan2(Math.sin(qa), Math.cos(qa))), tk = clamp((off - 0.3) / 0.6, 0, 1);
    C = {
      g: g, r: r, ang: ang, sc: sc, bs: bs,
      tuck: tk * tk * (3 - 2 * tk),                                 // 0 upright .. 1 rolled over: the pale belly darkens and the feet tuck in
      feetK: 1,                                                     // the size of the feet, 1 .. 0 (set by draw: tucked when rolled and in flight)
      L: { x: L0.x * c - L0.y * sn, y: L0.x * sn + L0.y * c },
      up: { x: -Math.sin(ang), y: -Math.cos(ang) },                 // the world's "up" in the character's own axes
      rim: W.rim,
      lw: r < 17 ? 2 : 3,                                           // silhouette
      thin: r < 17 ? 1.25 : 2,                                      // lines inside a form
      hair: 1.25,
      fw: Math.max(2, r * 0.074),                                   // features (brows, closed eyes, mouths) grow with the face
      kp: kind + '|' + (Math.round(r * 10) / 10) + '|' + (chars.cache ? li : 0) + '|' + theme + '|' + bs + '|'
    };
    S.light.x = C.L.x; S.light.y = C.L.y;
    return C;
  }
  function end() { S.light.x = L0.x; S.light.y = L0.y; C = null; }
  function toLocal(x, y) { var c = Math.cos(-C.ang), s = Math.sin(-C.ang); return { x: x * c - y * s, y: x * s + y * c }; }

  /* ------------------------------------------------------------------ sprite cache ------------------------------- */

  var cache = new Map(), cachePx = 0, CACHE_MAX = 6e6;

  /* spr(g, name, x0, y0, x1, y1, fn): draws fn(context) through a cached sprite covering the box (art px, in the
     current axes). mirrorLight is for parts drawn under scale(-1, 1): their light is flipped back. */
  function spr(g, name, x0, y0, x1, y1, fn, mirrorLight) {
    var lx = S.light.x;
    if (mirrorLight) S.light.x = -lx;
    var bs = C.bs, pad = 2 + C.lw;
    var w = Math.ceil((x1 - x0 + pad * 2) * bs), h = Math.ceil((y1 - y0 + pad * 2) * bs);
    if (!chars.cache || w > 1400 || h > 1400 || w < 1 || h < 1) { fn(g); S.light.x = lx; return; }
    var key = C.kp + name, e = cache.get(key);
    if (e) { cache.delete(key); cache.set(key, e); }
    else {
      var cv = document.createElement('canvas'); cv.width = w; cv.height = h;
      var c = cv.getContext('2d');
      c.setTransform(bs, 0, 0, bs, (pad - x0) * bs, (pad - y0) * bs);
      fn(c);
      e = { cv: cv, px: w * h };
      cache.set(key, e); cachePx += e.px;
      while (cachePx > CACHE_MAX && cache.size > 1) {
        var k0 = cache.keys().next().value, old = cache.get(k0);
        cache.delete(k0); cachePx -= old.px; old.cv.width = old.cv.height = 0;
      }
    }
    g.drawImage(e.cv, x0 - pad, y0 - pad, e.cv.width / bs, e.cv.height / bs);
    S.light.x = lx;
  }
  chars.stats = function () { return { sprites: cache.size, pixels: cachePx }; };
  chars.flush = function () { cache.forEach(function (e) { e.cv.width = e.cv.height = 0; }); cache.clear(); cachePx = 0; };

  /* ------------------------------------------------------------------ memory of a character ---------------------- */

  var memo = typeof WeakMap !== 'undefined' ? new WeakMap() : null, ids = 0;
  function remember(s) {
    if (!memo || !s || typeof s !== 'object') return { id: 0, since: -1e9, hpT: -1e9, seen: 0 };
    var m = memo.get(s), t = s.t || 0;
    if (!m) { m = { id: ++ids, state: s.state, since: -1e9, hp: s.hp, hpT: -1e9, seen: 0, t: t }; memo.set(s, m); return m; }
    if (t !== m.t) m.seen++;
    if (s.state !== m.state) { m.state = s.state; m.since = t; }
    if (s.hp !== undefined && m.hp !== undefined && s.hp < m.hp - 1e-4) m.hpT = t;
    m.hp = s.hp; m.t = t;
    return m;
  }
  function seedOf(s, m, kindIndex) {
    if (s && typeof s.seed === 'number') return s.seed;
    return kindIndex * 3 + (m.seen > 0 ? m.id % 97 : 0);
  }

  /* ------------------------------------------------------------------ shared painting ---------------------------- */

  /* A lit part that belongs to the silhouette: the 3 px ink line (4.5 on the boss, passed as o.w). */
  function part(c, path, col, pr, o) {
    o = o || {};
    o.r = pr;
    if (o.w === undefined) o.w = C.lw;
    if (o.bounceColour === undefined) o.bounceColour = C.rim;
    S.lit(c, path, col, o);
  }
  /* A lit part INSIDE a form (an ear on the head, a paw on the belly, a muzzle): the 2 px line in S.inkFor(fill). */
  function inner(c, path, col, pr, o) {
    o = o || {};
    o.w = C.thin; if (!o.ink) o.ink = S.inkFor(col);
    part(c, path, col, pr, o);
  }
  /* A part in FRONT of the body that also sticks out of it (feet, a snout): where it lies on the body it gets the
     thin interior line, where it leaves the body it carries the silhouette line. */
  function overPart(c, path, body, col, pr, o) {
    o = o || {}; o.outline = false;
    part(c, path, col, pr, o);
    c.save(); c.clip(body); S.outline(c, C.thin, S.inkFor(col), o.line || path); c.restore();        // o.line: an open path, to line only part of the edge
    c.save(); c.clip(outside(body), 'evenodd'); S.outline(c, o.w || C.lw, P.ink, path); c.restore();
  }
  function gloss(c, r, a, k, out) {
    var L = S.light; k = k || 1; out = out || 0.66;
    S.gloss(c, L.x * out * r, L.y * out * r, 0.25 * r * k, 0.11 * r * k, Math.atan2(L.y, L.x) + PI / 2, a);
  }
  /* The core shadow of the recipe: ONE hard crescent, 0.26 r thick, on the side away from the light. On the pale
     markings (cream bellies, snow stripes: the Path2D `pale`) it is laid at 55 %, so it stays a crescent and does
     not turn a belly mauve; then the thin bounce band inside it. */
  function coreShadow(c, path, r, pale, k) {
    var L = S.light, d = r * (k || 0.26);
    if (pale) {                                                    // 55 % everywhere, then the rest of it off the pale parts (no seam between)
      S.crescent(c, path, -L.x * d, -L.y * d, P.shadeTint, 0.55, 'multiply');
      c.save(); c.clip(outside(pale), 'evenodd'); S.crescent(c, path, -L.x * d, -L.y * d, P.shadeTint, 0.54, 'multiply'); c.restore();
    } else S.crescent(c, path, -L.x * d, -L.y * d, P.shadeTint, 1, 'multiply');
    S.crescent(c, path, -L.x * r * 0.07, -L.y * r * 0.07, C.rim, 0.22);
  }
  /* The rim light: 2.5 px at 70 % that are actually SEEN, so half the ink line that will cover its outer edge is
     added to the width. */
  function rimLight(c, path, w) { S.rim(c, path, C.rim, (w || C.lw) * 0.5 + 2, 0.7); }
  /* The main ball of a hero: base, markings, core shadow, rim light, gloss, ink line. */
  function ballBody(c, path, col, r, paint, glossA, pale, glossFn) {
    S.lit(c, path, col, { r: r, outline: false, paint: paint, core: 0 });
    coreShadow(c, path, r, pale);
    rimLight(c, path);
    if (glossFn) glossFn(c); else if (glossA) gloss(c, r, glossA);
    S.outline(c, C.lw, P.ink, path);
  }
  /* The two feet of a hero: the family's shade colour, a highlight on each, in front of the body's lower edge. */
  function feet(c, r, body, col, x0, x1, y, rx, ry) {
    var xs = [x0, x1], k = C.feetK;
    if (k < 0.2) return;
    y -= ry * (1 - k) * 0.6; rx *= k; ry *= k;
    for (var i = 0; i < 2; i++) {
      overPart(c, el(xs[i] * r, y * r, rx * r, ry * r), body, col, r * ry * 1.5, { core: 0.34 });
      c.fillStyle = S.alpha(P.light, 0.4); fillEl(c, (xs[i] - rx * 0.22) * r, (y - ry * 0.42) * r, rx * 0.36 * r, ry * 0.16 * r, 0);
    }
  }
  /* The colour of a pale belly: cream when upright, sinking towards `to` (the fur round it) as the body rolls over, so
     that a belly on top never reads as a second highlight. */
  function bellyCol(to, k) { return C.tuck > 0.01 ? S.mix(P.cream, to, (k === undefined ? 0.8 : k) * C.tuck) : P.cream; }
  /* A soft additive glow from ONE small sprite per colour, scaled and faded: no gradient is built per frame. */
  var glowCache = {};
  function glowSpr(g, x, y, R, col, a) {
    if (R <= 0 || a <= 0) return;
    if (!chars.cache) { S.glow(g, x, y, R, col, a); return; }
    var cv = glowCache[col];
    if (!cv) {
      cv = glowCache[col] = document.createElement('canvas'); cv.width = cv.height = 96;
      var c = cv.getContext('2d');
      c.fillStyle = S.rgrad(c, 48, 48, 0, 48, [[0, S.alpha(col, 1)], [0.4, S.alpha(col, 0.45)], [1, S.alpha(col, 0)]]);
      c.fillRect(0, 0, 96, 96);
    }
    var ga = g.globalAlpha, op = g.globalCompositeOperation;
    g.globalAlpha = ga * Math.min(1, a); g.globalCompositeOperation = 'lighter';
    g.drawImage(cv, x - R, y - R, R * 2, R * 2);
    g.globalAlpha = ga; g.globalCompositeOperation = op;
  }
  /* A part thinner than 6 px: an ink stroke with a thinner stroke of colour on top. Build the path first. */
  function rod(c, col, iw) {
    iw = iw || Math.max(5, C.r * 0.17);
    S.outline(c, iw, P.ink); S.outline(c, iw * 0.42, col);
  }
  function curve(g, x0, y0, cx, cy, x1, y1, w, col) {
    g.beginPath(); g.moveTo(x0, y0); g.quadraticCurveTo(cx, cy, x1, y1); S.outline(g, w, col || P.ink);
  }

  var BODY = [[0, -0.97], [0.64, -0.76], [0.99, -0.04], [0.83, 0.72], [0, 0.98], [-0.83, 0.72], [-0.99, -0.04], [-0.64, -0.76]];
  var MOUTH_DARK = S.mix(P.ink, P.berryShade, 0.42);
  var TONGUE = S.mix(P.blush, P.berry, 0.25);

  /* ------------------------------------------------------------------ face primitives ---------------------------- */

  function glintOn(g, x, y, w, h, big) {
    S.glint(g, x - w * 0.32, y - h * 0.4, w * (big ? 0.44 : 0.35));
    g.fillStyle = S.alpha(P.light, 0.26); fillEl(g, x + w * 0.32, y + h * 0.46, w * 0.21, w * 0.21);
  }
  /* A glossy ink bead. o.lid 0..1 closes it from above with a line slanted by o.slant; o.ring is a pale rim. */
  function bead(g, x, y, w, h, o) {
    o = o || {};
    if (o.ring) { g.fillStyle = o.ring; fillEl(g, x, y, w + o.rw, h + o.rw); }
    if (o.lid > 0.01) {
      var yl = y - h + 2 * h * o.lid, sl = (o.slant || 0) * w * 1.3;
      g.save();
      g.beginPath(); g.moveTo(x - w * 1.6, yl - sl); g.lineTo(x + w * 1.6, yl + sl); g.lineTo(x + w * 1.6, y + h * 1.6); g.lineTo(x - w * 1.6, y + h * 1.6); g.closePath(); g.clip();
      g.fillStyle = P.ink; fillEl(g, x, y, w, h);
      if (o.lid < 0.5) glintOn(g, x, y + h * o.lid * 0.7, w * 0.8, h * 0.6);
      g.restore();
      g.beginPath(); g.moveTo(x - w * 1.35, yl - sl * 0.84); g.lineTo(x + w * 1.35, yl + sl * 0.84); S.outline(g, C.fw * 0.9, P.ink);
    } else {
      g.fillStyle = P.ink; fillEl(g, x, y, w, h);
      if (!o.noGlint) glintOn(g, x, y, w, h, o.big);
    }
  }
  /* An eye with a visible white (pale) ball. o: rot; px, py, pw, ph the pupil; top / bot 0..1 lids from above and
     below in the colour o.lid, the upper one slanted by o.slant; noGlint; big; line. */
  function paleEye(g, x, y, W, H, col, o) {
    o = o || {};
    g.save(); g.translate(x, y); if (o.rot) g.rotate(o.rot);
    var eye = el(0, 0, W, H);
    g.fillStyle = col; g.fill(eye);
    g.save(); g.clip(eye);
    if (o.pw > 0) {
      g.fillStyle = P.ink; fillEl(g, o.px || 0, o.py || 0, o.pw, o.ph);
      if (!o.noGlint) glintOn(g, o.px || 0, o.py || 0, o.pw, o.ph, o.big);
    }
    if (o.top > 0.01) {
      var yt = -H + 2 * H * o.top, sl = (o.slant || 0) * W;
      g.beginPath(); g.moveTo(-W * 1.2, yt - sl); g.lineTo(W * 1.2, yt + sl); g.lineTo(W * 1.2, -H * 1.3); g.lineTo(-W * 1.2, -H * 1.3); g.closePath();
      g.fillStyle = o.lid; g.fill();
      g.beginPath(); g.moveTo(-W * 1.2, yt - sl); g.lineTo(W * 1.2, yt + sl); S.outline(g, C.fw * 0.85, o.lidLine || P.ink);
    }
    if (o.bot > 0.01) {
      var yb = H - 2 * H * o.bot;
      g.beginPath(); g.moveTo(-W * 1.2, yb + H * 0.2); g.quadraticCurveTo(0, yb - H * 0.3, W * 1.2, yb + H * 0.2); g.lineTo(W * 1.2, H * 1.3); g.lineTo(-W * 1.2, H * 1.3); g.closePath();
      g.fillStyle = o.lid; g.fill();
      g.beginPath(); g.moveTo(-W * 1.2, yb + H * 0.2); g.quadraticCurveTo(0, yb - H * 0.3, W * 1.2, yb + H * 0.2); S.outline(g, C.fw * 0.8, o.lidLine || P.ink);
    }
    g.restore();
    S.outline(g, o.lw || C.thin, o.line || P.ink, eye);
    g.restore();
  }
  function arcEye(g, x, y, w, h, dir, lw, col) {                 // dir -1: a happy ^ ; +1: a closed, resting u
    g.beginPath(); g.moveTo(x - w, y - dir * h * 0.45); g.quadraticCurveTo(x, y + dir * h * 1.25, x + w, y - dir * h * 0.45);
    S.outline(g, lw, col || P.ink);
  }
  function chevEye(g, x, y, w, h, sg, lw, col) {                 // > <
    g.beginPath(); g.moveTo(x + sg * w, y - h); g.lineTo(x - sg * w * 0.8, y); g.lineTo(x + sg * w, y + h);
    S.outline(g, lw, col || P.ink);
  }
  function crossEye(g, x, y, s, lw, col) {
    g.beginPath(); g.moveTo(x - s, y - s); g.lineTo(x + s, y + s); g.moveTo(x + s, y - s); g.lineTo(x - s, y + s);
    S.outline(g, lw, col || P.ink);
  }
  function spiralEye(g, x, y, R, turn, lw, col) {
    g.beginPath();
    for (var k = 0; k <= 22; k++) { var a = k * 0.52 + turn, q = 0.12 + 0.88 * k / 22; g.lineTo(x + Math.cos(a) * R * q, y + Math.sin(a) * R * q); }
    S.outline(g, lw, col || P.ink);
  }
  /* A brow on the side sg (-1 left, 1 right): ang > 0 drops its inner end (cross), ang < 0 drops the outer (sad). */
  function brow(g, x, y, len, ang, sg, lw, col) {
    var x1 = x + sg * len, y1 = y - ang * len * 0.55, x2 = x - sg * len, y2 = y + ang * len * 0.75;
    g.beginPath(); g.moveTo(x1, y1); g.quadraticCurveTo(x, (y1 + y2) / 2 - len * 0.28 * (1 - Math.min(1, Math.abs(ang))), x2, y2);
    S.outline(g, lw, col || P.ink);
  }
  /* An open mouth: a flat upper lip and a round jaw. o.tongue (default on), o.fangs, o.lip. */
  function mouthOpen(g, x, y, w, d, o) {
    o = o || {};
    var p = new Path2D();
    p.moveTo(x - w, y); p.quadraticCurveTo(x, y + d * (o.lip === undefined ? 0.16 : o.lip), x + w, y);
    p.bezierCurveTo(x + w * 0.95, y + d * 1.3, x - w * 0.95, y + d * 1.3, x - w, y); p.closePath();
    g.fillStyle = MOUTH_DARK; g.fill(p);
    g.save(); g.clip(p);
    if (o.tongue !== 0) { g.fillStyle = TONGUE; fillEl(g, x + w * 0.1, y + d * 1.05, w * 0.62, d * 0.42); }
    if (o.fangs) {
      g.fillStyle = P.snowHi; g.beginPath();
      g.moveTo(x - w * 0.72, y - 1); g.lineTo(x - w * 0.5, y + d * 0.46); g.lineTo(x - w * 0.28, y - 1);
      g.moveTo(x + w * 0.72, y - 1); g.lineTo(x + w * 0.5, y + d * 0.46); g.lineTo(x + w * 0.28, y - 1); g.fill();
    }
    g.restore();
    S.outline(g, Math.max(C.thin, C.fw * 0.8), P.ink, p);
  }
  function fang(g, x, y, w, h) {                                  // a small tooth: h > 0 points down, h < 0 up
    var p = new Path2D(); p.moveTo(x - w, y); p.lineTo(x, y + h); p.lineTo(x + w, y); p.closePath();
    g.fillStyle = P.snowHi; g.fill(p); S.outline(g, C.hair, P.ink, p);
  }
  function tongueOut(g, x, y, w, h, rot) {                        // a tongue hanging from the point (x, y)
    g.save(); g.translate(x, y); g.rotate(rot || 0);
    var p = new Path2D(); p.moveTo(-w, 0); p.lineTo(-w, h * 0.55); p.quadraticCurveTo(-w, h, 0, h); p.quadraticCurveTo(w, h, w, h * 0.55); p.lineTo(w, 0); p.closePath();
    g.fillStyle = TONGUE; g.fill(p); S.outline(g, C.hair, P.ink, p);
    g.beginPath(); g.moveTo(0, h * 0.15); g.lineTo(0, h * 0.62); S.outline(g, C.hair, S.alpha(P.berryShade, 0.7));
    g.restore();
  }

  /* What a hero is doing: the state, the look, the blink, the tremble of a hard pull. The face rigs read this. */
  function heroExpr(kind, s, m, seed, look) {
    var t = s.t || 0, st = s.state || 'idle', pull = clamp(s.pull || 0, 0, 1);
    var e = { st: st, state: st, pull: pull, lx: look.x, ly: look.y, blink: 0, jx: 0, jy: 0, pose: 0, t: t, calm: !!s.calm };
    if (!s.noBlink && (st === 'idle' || st === 'spent')) {         // blinking: every 3 to 5 s for 0.12 s, sometimes twice
      var per = 4.1, tt = t + seed * 1.37, n = Math.floor(tt / per), ph = tt - n * per, b0 = 0.5 + S.hash(n, seed | 0) * 2.9;
      var k = (ph - b0) / 0.13;
      if (k > 0 && k < 1) e.blink = Math.sin(PI * k);
      else if (S.hash(n, (seed | 0) + 9) > 0.66) { k = (ph - b0 - 0.3) / 0.13; if (k > 0 && k < 1) e.blink = Math.sin(PI * k); }
    }
    if (st === 'aim' && pull > 0.6) { var j = (pull - 0.6) / 0.4; e.jx = S.noise(t * 31, 3) * 0.014 * s.r * j; e.jy = S.noise(t * 29, 8) * 0.01 * s.r * j; }
    if (st === 'cheer') e.pose = 1; else if (st === 'ability') e.pose = 2;
    e.noGlow = !!s.noGlow;
    var H = HERO[kind]; if (H && H.poseOf) e.pose = H.poseOf(e);
    return e;
  }

  var HERO = {};

  /* ------------------------------------------------------------------ hedgehog ----------------------------------- */
  /* Seen three-quarters on, facing right: seven long quills swept back to the left and a dark quill hood that covers
     most of the ball, coming down in a widow's peak between the eyes, with rows of quill tips lying on it. The face
     let into the hood is pale; one round ear sits on the hood's edge. The snout is a short, blunt, upturned chestnut
     cone with a round nose button on its tip, and the mouth is on the cheek behind it. */

  var HH_FACE = S.mix(P.chestnutHi, P.cream, 0.55);
  var HH_SNOUT = P.chestnut;
  var HQ = { a: [-44, -74, -104, -134, -164, -194, -224], l: [0.46, 0.58, 0.64, 0.64, 0.62, 0.54, 0.42] };
  function quillDir(deg, flare) {                                  // a quill leans away from the face: back and a little up
    var a = rad(deg), k = flare ? 0.2 : 0.7, dx = Math.cos(a) - 0.92 * k, dy = Math.sin(a) - 0.22 * k, d = Math.hypot(dx, dy) || 1;
    return [dx / d, dy / d];
  }
  var HQ_ROWS = [[0.79, -236, 8, 26], [0.57, -223, 6, 30], [0.35, -206, 4, 38]];   // rows of quill tips on the hood: radius, first angle, count, step

  HERO.hedgehog = {
    nat: 0.42, box: [-1.7, -1.62, 1.38, 1.16], ext: [-1.43, -1.3, 1.27, 1.07],
    body: function (c, r, pose) {
      var flare = pose === 2, i, N = HQ.a.length, pts = [], rr = [], tips = [];
      // ---- the fan of quills behind the ball: the silhouette
      pts.push([Math.cos(rad(HQ.a[0] + 16)) * 0.8, Math.sin(rad(HQ.a[0] + 16)) * 0.8]); rr.push(0);
      for (i = 0; i < N; i++) {
        var a = rad(HQ.a[i]), d = quillDir(HQ.a[i], flare), len = HQ.l[i] * (flare ? 1.1 : 1);
        var tip = [Math.cos(a) * 0.86 + d[0] * len, Math.sin(a) * 0.86 + d[1] * len];
        tips.push(tip); pts.push(tip); rr.push(0.045);
        pts.push([Math.cos(rad(HQ.a[i] - 15)) * 0.86, Math.sin(rad(HQ.a[i] - 15)) * 0.86]); rr.push(0.02);
      }
      pts.push([0, 0.2]); rr.push(0);
      part(c, rp(r, pts, rr), P.quillShade, r, { core: 0.1, paint: function (g) {
        for (i = 0; i < N; i++) {                                  // each quill is pale for most of its length
          var T = tips[i], A = pts[2 * i], B = pts[2 * i + 2], k = 0.66;
          g.fillStyle = P.quillHi;
          g.beginPath(); g.moveTo(T[0] * r, T[1] * r); g.lineTo((T[0] + (A[0] - T[0]) * k) * r, (T[1] + (A[1] - T[1]) * k) * r); g.lineTo((T[0] + (B[0] - T[0]) * k) * r, (T[1] + (B[1] - T[1]) * k) * r); g.closePath(); g.fill();
        }
      } });
      // ---- the ball: the quill hood with the pale face let into it
      var body = sp(r, BODY);
      var face = new Path2D();
      face.moveTo(-0.14 * r, 1.1 * r);
      face.quadraticCurveTo(-0.6 * r, 0.52 * r, -0.38 * r, -0.04 * r);                             // the back edge of the face
      face.bezierCurveTo(-0.36 * r, -0.52 * r, 0.1 * r, -0.72 * r, 0.23 * r, -0.28 * r);           // over the near eye, down to the widow's peak
      face.bezierCurveTo(0.31 * r, -0.66 * r, 0.84 * r, -0.7 * r, 1.12 * r, -0.26 * r);            // over the far eye
      face.lineTo(1.2 * r, 1.1 * r); face.closePath();
      var belly = el(0.2 * r, 1.0 * r, 0.52 * r, 0.34 * r);
      ballBody(c, body, P.quill, r, function (g) {
        // three staggered rows of quill tips lying on the hood, swept the same way as the long quills
        var fillP = new Path2D();
        for (var q = 0; q < HQ_ROWS.length; q++) {
          var R = HQ_ROWS[q];
          for (var j = 0; j < R[2]; j++) {
            var deg = R[1] + j * R[3], an = rad(deg), dq = quillDir(deg, flare), ln = (flare ? 0.3 : 0.23), hw = 0.085;
            var px = Math.cos(an) * R[0], py = Math.sin(an) * R[0], tx = px + dq[0] * ln, ty = py + dq[1] * ln;
            var ax = px - dq[1] * hw, ay = py + dq[0] * hw, bx = px + dq[1] * hw, by = py - dq[0] * hw;
            fillP.moveTo(ax * r, ay * r); fillP.lineTo(tx * r, ty * r); fillP.lineTo(bx * r, by * r); fillP.closePath();
          }
        }
        g.save(); g.translate(0.035 * r, 0.045 * r); g.fillStyle = P.quillShade; g.fill(fillP); g.restore();        // each tip's hard shadow, then the tip
        g.fillStyle = S.mix(P.quillHi, P.chestnutHi, 0.35); g.fill(fillP);
        // the face, with the hood's shadow along the hairline
        g.fillStyle = HH_FACE; g.fill(face);
        g.save(); g.clip(face);
        g.translate(0.035 * r, 0.05 * r); S.outline(g, 0.07 * r, S.alpha(P.shadow, 0.3), face);
        g.restore();
        g.fillStyle = bellyCol(HH_FACE); g.fill(belly);
        g.fillStyle = S.alpha(P.blush, 0.6); fillEl(g, -0.14 * r, 0.2 * r, 0.15 * r, 0.095 * r);
      }, 0.32, C.tuck > 0.5 ? null : belly);
      // ---- the near ear: round, on the edge of the hood, clear of it
      inner(c, el(-0.47 * r, -0.2 * r, 0.17 * r, 0.185 * r, -0.3), P.chestnut, r * 0.18, { core: 0.2, paint: function (g) {
        g.fillStyle = S.alpha(P.blush, 0.9); fillEl(g, -0.45 * r, -0.18 * r, 0.085 * r, 0.1 * r, -0.3);
      } });
      feet(c, r, body, P.chestnutShade, -0.22, 0.5, 0.88, 0.25, 0.14);
      // ---- the snout: a short blunt cone, turned up, one cel crescent under it and no line on the face
      var snout = sp(r, [[0.6, 0.07], [0.76, -0.05], [0.95, -0.14], [1.08, -0.17], [1.16, -0.08], [1.12, 0.06], [0.98, 0.2], [0.78, 0.31], [0.62, 0.28]], 0.5);
      overPart(c, snout, body, HH_SNOUT, r * 0.3, { core: 0.34, edge: 0.12, line: new Path2D(), paint: function (g) {
        g.fillStyle = S.grad(g, 0.56 * r, 0, 0.82 * r, 0, [[0, HH_FACE], [1, S.alpha(HH_FACE, 0)]]); g.fillRect(0.5 * r, -0.3 * r, 0.34 * r, 0.8 * r);   // it grows out of the cheek
      } });
      var nose = el(1.09 * r, -0.075 * r, 0.125 * r, 0.12 * r);
      c.fillStyle = P.ink; c.fill(nose);
      c.fillStyle = S.alpha(P.light, 0.8); fillEl(c, 1.05 * r, -0.12 * r, 0.04 * r, 0.026 * r, -0.4);
      // ---- paws: tucked away in the curl; thrown out for a cheer
      if (pose === 1) pair(function (sg) { part(c, el(sg < 0 ? -0.84 * r : 0.9 * r, sg < 0 ? 0.26 * r : 0.6 * r, 0.16 * r, 0.12 * r, sg * -0.7), P.chestnut, r * 0.15, { core: 0.3 }); });
    },
    face: function (g, r, e, t) {
      var st = e.st, jx = e.jx, jy = e.jy, EX = [-0.08, 0.48], EY = -0.23, w = 0.12 * r, h = 0.155 * r;
      var lx = e.lx * 0.045 * r, ly = e.ly * 0.045 * r, i;
      for (i = 0; i < 2; i++) {
        var sg = i ? 1 : -1, k = i ? 0.88 : 1, x = EX[i] * r + jx, y = EY * r + jy;
        if (st === 'hit') spiralEye(g, x, y, h * 1.05 * k, t * 7 * sg + i * 2, Math.max(1.5, C.fw * 0.7));
        else if (st === 'cheer') arcEye(g, x, y, w * 1.3 * k, h, -1, C.fw);
        else if (st === 'spent') arcEye(g, x, y + h * 0.25, w * 1.2 * k, h * 0.62, 1, C.fw);
        else if (e.blink > 0.75) arcEye(g, x, y, w * 1.2 * k, h * 0.55, 1, C.fw);
        else if (st === 'aim') bead(g, x + lx, y + ly, w * k, h * k, { lid: 0.16 + 0.2 * e.pull, slant: -sg * (0.25 + 0.35 * e.pull) });
        else if (st === 'ability') bead(g, x + lx, y + ly, w * k * 1.05, h * k * 1.05, { lid: 0.32, slant: -sg * 0.62 });
        else if (st === 'fly') bead(g, x + lx, y + ly, w * k * 1.16, h * k * 1.16, { big: 1 });
        else bead(g, x + lx, y + ly, w * k, h * k * (1 - 0.5 * e.blink));
        // brows: none at rest (the hairline does it); they arrive with the mood
        var by = (EY - 0.26) * r + jy;
        if (st === 'fly') brow(g, x, by - 0.05 * r, 0.1 * r * k, -0.25, sg, C.thin);
        else if (st === 'spent') brow(g, x, by + 0.07 * r, 0.11 * r * k, -0.75, sg, C.fw * 0.9);
        else if (st === 'hit') brow(g, x, by + (i ? -0.04 : 0.04) * r, 0.1 * r * k, i ? -0.5 : 0.5, sg, C.fw * 0.9);
        else if (st === 'cheer') brow(g, x, by - 0.03 * r, 0.1 * r * k, -0.3, sg, C.thin);
      }
      // the mouth: on the cheek, behind the snout
      var mx = 0.3 * r + jx, my = 0.44 * r + jy, lw = Math.max(C.thin, C.fw * 0.8);
      switch (st) {
        case 'aim':
          curve(g, mx - 0.19 * r, my + 0.03 * r, mx + 0.02 * r, my + (0.09 - 0.04 * e.pull) * r, mx + 0.2 * r, my - 0.03 * r, lw);
          if (e.pull > 0.4) fang(g, mx + 0.07 * r, my + 0.04 * r, 0.04 * r, -0.085 * r);
          break;
        case 'fly': mouthOpen(g, mx, my - 0.04 * r, 0.16 * r, (0.19 + 0.04 * Math.sin(t * 9)) * r); break;
        case 'ability': {                                           // the spin dash: a fierce one-sided grin
          var p = new Path2D();
          p.moveTo(mx - 0.22 * r, my - 0.03 * r); p.quadraticCurveTo(mx, my + 0.06 * r, mx + 0.24 * r, my - 0.1 * r);
          p.quadraticCurveTo(mx + 0.1 * r, my + 0.33 * r, mx - 0.22 * r, my - 0.03 * r); p.closePath();
          g.fillStyle = P.snowHi; g.fill(p);
          g.save(); g.clip(p); g.beginPath();
          for (i = -1; i <= 2; i++) { g.moveTo(mx + i * 0.09 * r, my - 0.2 * r); g.lineTo(mx + i * 0.09 * r - 0.02 * r, my + 0.4 * r); }
          S.outline(g, C.hair, P.inkSoft); g.restore();
          S.outline(g, lw, P.ink, p);
          break;
        }
        case 'hit':
          g.beginPath(); g.moveTo(mx - 0.18 * r, my + 0.05 * r);
          g.lineTo(mx - 0.09 * r, my - 0.01 * r); g.lineTo(mx + 0.01 * r, my + 0.06 * r); g.lineTo(mx + 0.1 * r, my - 0.01 * r); g.lineTo(mx + 0.19 * r, my + 0.04 * r);
          S.outline(g, lw, P.ink);
          break;
        case 'spent': curve(g, mx - 0.14 * r, my + 0.08 * r, mx + 0.01 * r, my + 0.0 * r, mx + 0.16 * r, my + 0.06 * r, lw); break;
        case 'cheer': mouthOpen(g, mx, my - 0.05 * r, 0.19 * r, (0.24 + 0.04 * Math.sin(t * 11)) * r); break;
        default: curve(g, mx - 0.18 * r, my - 0.03 * r, mx + 0.02 * r, my + 0.13 * r, mx + 0.2 * r, my - 0.06 * r, lw);
      }
    }
  };

  /* ------------------------------------------------------------------ squirrel ----------------------------------- */
  /* A pear of a body with tall tufted ears, cream cheeks with two front teeth, russet arms folded on a cream belly,
     and the tail: one big S-curled plume that stands clear of the head, rises above it and rolls back to a cream tip. */

  var SQ_TAIL_CL = [[-0.4, 0.84], [-0.9, 0.7], [-1.24, 0.24], [-1.36, -0.36], [-1.36, -0.92], [-1.5, -1.28], [-1.74, -1.3], [-1.84, -1.08]];
  var SQ_TAIL_HW = [0.14, 0.25, 0.33, 0.38, 0.34, 0.25, 0.15, 0.03];
  var SQ = S.mix(P.russet, P.berry, 0.2);                          // a redder russet, to stand apart from the hedgehog at a glance
  var SQ_DARK = S.mix(P.russetShade, P.berryShade, 0.3);
  var SQ_TIP = S.mix(P.russetShade, P.barkShade, 0.6);

  HERO.squirrel = {
    nat: 0.38, box: [-1.25, -1.5, 1.25, 1.16], ext: [-2.02, -1.65, 1.12, 1.14],
    tail: function (c, r) {
      var path = sp(r, ribbon(SQ_TAIL_CL, SQ_TAIL_HW), 0.5);
      part(c, path, SQ, r * 0.6, { core: 0.2, paint: function (g) {
        // the lit side of the plume, the cream tip with a ragged edge, a few fur marks
        g.beginPath(); S.smooth(g, scalePts(r, [[-1.0, 0.5], [-1.38, 0.16], [-1.56, -0.38], [-1.57, -0.9], [-1.64, -1.12]]), false, 0.5);
        S.outline(g, 0.14 * r, S.alpha(P.russetHi, 0.8));
        g.fillStyle = P.cream;
        g.fill(rp(r, [[-1.08, -1.26], [-1.28, -1.1], [-1.38, -1.28], [-1.54, -1.08], [-1.66, -1.24], [-1.78, -0.9], [-2.2, -0.9], [-2.2, -1.9], [-1.08, -1.9]], 0.03));
      } });
    },
    back: function (g, r, e, t, seed) {
      var sway = S.noise(t * 0.7, 11 + (seed | 0)) * 0.035 - 0.01;
      if (e.st === 'fly' || e.st === 'ability') sway = -0.2 + Math.sin(t * 22) * 0.04;
      else if (e.st === 'aim') sway = -0.02 - e.pull * 0.1 + Math.sin(t * 34) * 0.012 * e.pull;
      else if (e.st === 'cheer') sway = -0.05 + Math.sin(t * 9) * 0.07;
      else if (e.st === 'hit') sway = -0.24 + Math.sin(t * 5) * 0.04;
      else if (e.st === 'spent') sway = -0.2;
      if (e.calm) sway = 0;
      g.save(); g.translate(-0.4 * r, 0.84 * r); g.rotate(sway); g.translate(0.4 * r, -0.84 * r);
      spr(g, 'tail', -2.08 * r, -1.68 * r, -0.1 * r, 1.12 * r, function (c) { HERO.squirrel.tail(c, r); });
      g.restore();
    },
    body: function (c, r, pose) {
      var puff = pose === 2 ? 1.13 : 1;
      // ears: tall, each running up into ONE tapered tuft with a dark tip; the left one is bent (the only odd one out)
      pair(function (sg) {
        c.save();
        if (sg < 0) { c.translate(-0.46 * r, -0.7 * r); c.rotate(0.2); c.translate(0.46 * r, 0.7 * r); }
        // the tuft: one stroke carrying on the line of the ear's outer edge, russet with a dark end
        var tw = Math.max(5.6, r * 0.25);
        c.beginPath(); c.moveTo(sg * 0.52 * r, -0.98 * r); c.quadraticCurveTo(sg * 0.6 * r, -1.2 * r, sg * 0.56 * r, -1.4 * r); S.outline(c, tw, P.ink); S.outline(c, tw - 3.4, SQ);
        c.beginPath(); c.moveTo(sg * 0.585 * r, -1.22 * r); c.quadraticCurveTo(sg * 0.585 * r, -1.32 * r, sg * 0.56 * r, -1.4 * r); S.outline(c, tw - 3.4, SQ_TIP);
        var ear = sp(r, [[sg * 0.25, -0.6], [sg * 0.3, -0.88], [sg * 0.4, -1.06], [sg * 0.53, -1.13], [sg * 0.66, -1.04], [sg * 0.74, -0.84], [sg * 0.76, -0.5]], 0.5);
        part(c, ear, SQ, r * 0.26, { paint: function (g) {
          var inn = rp(r, [[sg * 0.38, -0.6], [sg * 0.43, -0.84], [sg * 0.52, -0.97], [sg * 0.6, -0.84], [sg * 0.63, -0.58]], 0.07);
          g.fillStyle = S.alpha(P.blush, 0.85); g.fill(inn); S.outline(g, C.hair, S.alpha(S.inkFor(P.blush), 0.6), inn);
        } });
        c.restore();
      });
      var body = sp(r, [[0, -0.95], [0.5, -0.83], [0.8, -0.4], [1.0 * puff, 0.28], [0.77, 0.84], [0, 0.97], [-0.77, 0.84], [-1.0 * puff, 0.28], [-0.8, -0.4], [-0.5, -0.83]]);
      // the pale parts as ONE outline (cheeks and belly), for the shading; they are painted as ellipses
      var cl = -0.8 * puff, cr = 0.88 * puff;
      var pale = sp(r, [[0.04, 0.0], [0.5, -0.03], [cr, 0.2], [cr, 0.46], [0.6, 0.66], [0.54, 1.1], [-0.46, 1.1], [-0.52, 0.66], [cl, 0.46], [cl, 0.2], [-0.42, -0.03]], 0.5);
      ballBody(c, body, SQ, r, function (g) {
        g.fillStyle = bellyCol(SQ, 0.7); fillEl(g, 0.04 * r, 0.86 * r, 0.5 * r, 0.44 * r);
        g.fillStyle = P.cream;
        fillEl(g, -0.42 * r * puff, 0.32 * r, 0.38 * r * puff, 0.34 * r); fillEl(g, 0.5 * r * puff, 0.32 * r, 0.38 * r * puff, 0.34 * r); fillEl(g, 0.04 * r, 0.3 * r, 0.46 * r, 0.26 * r);
        g.fillStyle = S.alpha(P.blush, 0.6); fillEl(g, -0.58 * r * puff, 0.3 * r, 0.14 * r, 0.095 * r); fillEl(g, 0.66 * r * puff, 0.3 * r, 0.14 * r, 0.095 * r);
      }, 0.35, pale);
      feet(c, r, body, SQ_DARK, -0.34, 0.42, 0.9, 0.24, 0.13);
      // nose
      c.fillStyle = P.ink; c.beginPath(); S.roundPoly(c, [[-0.04 * r, 0.06 * r], [0.14 * r, 0.06 * r], [0.05 * r, 0.18 * r]], 0.03 * r); c.fill();
      // arms: russet stubs folded on the belly; thrown up for a cheer
      pair(function (sg) {
        if (pose === 1) { part(c, el((sg * 0.96 + 0.02) * r, -0.06 * r, 0.2 * r, 0.12 * r, sg * -0.8), SQ, r * 0.16, { core: 0.3 }); return; }
        inner(c, el((sg * 0.5 + 0.04) * r, 0.58 * r, 0.24 * r, 0.115 * r, sg * -0.62), SQ, r * 0.3, { core: 0.2 });
      });
    },
    face: function (g, r, e, t) {
      var st = e.st, jx = e.jx, jy = e.jy, EY = -0.2, w = 0.115 * r, h = 0.18 * r, dx = 0.05;
      var lx = e.lx * 0.045 * r, ly = e.ly * 0.05 * r, lw = Math.max(C.thin, C.fw * 0.8);
      function teeth(x, y, rot) {                                  // the two front teeth
        var tw = 0.1 * r, th = 0.13 * r;
        g.save(); g.translate(x, y); g.rotate(rot || 0);
        var p = new Path2D(); S.roundRect(p, -tw, 0, tw * 2, th, [0, 0, tw * 0.5, tw * 0.5]);
        g.fillStyle = P.snowHi; g.fill(p); S.outline(g, C.hair, P.ink, p);
        g.beginPath(); g.moveTo(0, th * 0.25); g.lineTo(0, th - 0.5); S.outline(g, Math.max(0.8, r * 0.022), P.inkSoft);
        g.restore();
      }
      for (var i = 0; i < 2; i++) {
        var sg = i ? 1 : -1, x = (sg * 0.3 + dx) * r + jx, y = EY * r + jy, by = (EY - 0.3) * r + jy;
        switch (st) {
          case 'aim':                                              // one eye shut, the other wide: taking aim
            if (sg < 0) { curve(g, x - w * 1.3, y + h * 0.1, x, y + h * 0.45, x + w * 1.3, y - h * 0.05, C.fw); brow(g, x, by + 0.16 * r, 0.12 * r, 0.7, sg, C.fw * 0.9); }
            else { bead(g, x + lx, y + ly, w * 1.12, h * 1.08, { big: 1 }); brow(g, x, by - (0.02 + 0.03 * e.pull) * r, 0.12 * r, 0.25 + 0.3 * e.pull, sg, C.fw * 0.9); }
            break;
          case 'fly': bead(g, x + lx, y + ly, w * 1.15, h * 1.12, { big: 1 }); brow(g, x, by - 0.05 * r, 0.1 * r, -0.2, sg, C.thin); break;
          case 'ability': chevEye(g, x, y, w * 1.25, h * 0.8, sg, C.fw); break;
          case 'hit':                                              // one eye a wide ring, the other knocked to a cross
            if (sg < 0) paleEye(g, x, y, w * 1.5, h * 1.1, P.creamHi, { px: Math.cos(t * 8) * w * 0.5, py: Math.sin(t * 8) * h * 0.4, pw: w * 0.42, ph: w * 0.42, noGlint: 1 });
            else crossEye(g, x, y, w * 1.05, C.fw);
            brow(g, x, by + (sg < 0 ? -0.07 : 0.05) * r, 0.11 * r, sg < 0 ? -0.5 : 0.3, sg, C.thin);
            break;
          case 'spent':                                            // open but downcast, with worried brows
            if (e.blink > 0.75) arcEye(g, x, y + 0.08 * r, w * 1.2, h * 0.5, 1, C.fw);
            else bead(g, x + lx * 0.4, y + 0.05 * r, w * 0.92, h * 0.86, { lid: 0.3, slant: sg * 0.35 });
            brow(g, x, by + 0.06 * r, 0.12 * r, -0.85, sg, C.fw * 0.85);
            break;
          case 'cheer': arcEye(g, x, y, w * 1.35, h * 0.9, -1, C.fw); brow(g, x, by - 0.02 * r, 0.1 * r, -0.3, sg, C.thin); break;
          default:
            if (e.blink > 0.75) arcEye(g, x, y, w * 1.2, h * 0.5, 1, C.fw);
            else bead(g, x + lx, y + ly, w, h * (1 - 0.5 * e.blink));
            brow(g, x, by, 0.09 * r, -0.12, sg, C.thin);
        }
      }
      var mx = dx * r + jx, my = 0.27 * r + jy, mw = 0.13 * r;
      function omega(depth, tilt) {                                // the split upper lip
        g.beginPath(); g.moveTo(mx - mw, my - tilt); g.quadraticCurveTo(mx - mw * 0.5, my + depth, mx, my - 0.02 * r);
        g.quadraticCurveTo(mx + mw * 0.5, my + depth, mx + mw, my + tilt); S.outline(g, lw, P.ink);
      }
      switch (st) {
        case 'aim': omega(0.05 * r, -0.02 * r); teeth(mx + 0.03 * r * e.pull, my + 0.012 * r, 0.1 * e.pull); break;
        case 'fly': mouthOpen(g, mx, my, 0.16 * r, (0.2 + 0.04 * Math.sin(t * 9)) * r); teeth(mx, my - 0.01 * r); break;
        case 'ability': {                                           // cheeks full: a pursed, blowing mouth
          var o = el(mx, my + 0.06 * r, (0.075 + 0.02 * Math.sin(t * 26)) * r, 0.09 * r);
          g.fillStyle = MOUTH_DARK; g.fill(o); S.outline(g, lw, P.ink, o);
          break;
        }
        case 'hit': omega(0.07 * r, 0.03 * r); teeth(mx + 0.03 * r, my + 0.02 * r, 0.32 + 0.1 * Math.sin(t * 9)); break;
        case 'spent': curve(g, mx - mw, my + 0.07 * r, mx, my - 0.02 * r, mx + mw, my + 0.07 * r, lw); teeth(mx, my + 0.02 * r); break;
        case 'cheer': mouthOpen(g, mx, my, 0.19 * r, (0.24 + 0.04 * Math.sin(t * 11)) * r); teeth(mx, my - 0.01 * r); break;
        default: omega(0.075 * r, 0); teeth(mx, my + 0.035 * r);
      }
    }
  };

  /* ------------------------------------------------------------------ mole --------------------------------------- */
  /* A velvet gumdrop with one small lick of fur off-centre on the crown, squinting pin eyes under heavy brows, a cream
     muzzle with whiskers and a small pointed pink nose tip, and two spade-shaped digging hands with four long cream
     claws each. The eyes stay pins whatever happens: the brows, the nose and above all the hands do the acting. */

  var PINK = S.mix(P.blush, P.cream, 0.5);
  var MOLE_PAD = S.mix(P.blush, P.berry, 0.12);

  HERO.mole = {
    nat: 0.40, box: [-1.12, -1.3, 1.12, 1.16], ext: [-1.47, -1.17, 1.47, 1.13],
    paw: function (c, r) {                                         // one digging hand: wrist at the origin, claws along +x
      // four long claws, fanned so that the gaps between them stay open at small sizes
      var angs = [-0.42, -0.14, 0.14, 0.42], i;
      for (i = 0; i < 4; i++) {
        var a = angs[i], cx = Math.cos(a), sy = Math.sin(a), y0 = -0.225 + i * 0.15;
        var claw = rp(r, [[0.12, y0 - 0.072], [0.2 + cx * 0.62, y0 + sy * 0.62], [0.12, y0 + 0.072]], [0, 0.03, 0]);
        c.fillStyle = P.creamHi; c.fill(claw);
        S.crescent(c, claw, -0.02 * r, -0.03 * r, P.creamShade, 0.9);
        S.outline(c, C.thin, P.ink, claw);
      }
      // the palm: a spade, broad at the claws, with one pad
      var palm = rp(r, [[-0.3, -0.15], [0.08, -0.35], [0.27, -0.24], [0.27, 0.24], [0.08, 0.35], [-0.3, 0.15]], [0.12, 0.12, 0.08, 0.08, 0.12, 0.12]);
      part(c, palm, PINK, r * 0.34, { core: 0.24, paint: function (g) {
        g.fillStyle = S.alpha(MOLE_PAD, 0.6); g.fill(rp(r, [[-0.14, -0.1], [0.08, -0.17], [0.14, 0], [0.08, 0.17], [-0.14, 0.1]], 0.07));
      } });
    },
    hands: function (st, e, t, s) {                               // → [[x, y, angle of the claws, side], ...]
      if (st === 'ability') {                                      // the drill: both hands ahead, along the flight
        var vx = s.vx || 0, vy = s.vy || 0;
        if (!vx && !vy) { vx = e.lx; vy = e.ly; } else { var v = toLocal(vx, vy); vx = v.x; vy = v.y; }
        var a = Math.atan2(vy, vx || 1e-6), cx = Math.cos(a), sy = Math.sin(a), jit = Math.sin(t * 70) * 0.03;
        return [[cx * 0.72 + sy * (0.25 + jit), sy * 0.72 - cx * (0.25 + jit), a - 0.1, 1], [cx * 0.72 - sy * (0.25 - jit), sy * 0.72 + cx * (0.25 - jit), a + 0.1, 1]];
      }
      if (st === 'cheer') { var wv = Math.sin(t * 11) * 0.2; return [[-0.86, -0.28, PI + 1.0 + wv, -1], [0.86, -0.28, -1.0 - wv, 1]]; }
      if (st === 'aim') { var up = 0.1 * e.pull; return [[-0.76, 0.72 - up, -0.22 - 0.2 * e.pull, -1], [0.76, 0.72 - up, PI + 0.22 + 0.2 * e.pull, 1]]; }   // claws together in front, flexing as the sling draws
      if (st === 'fly') return [[-0.84, -0.1, PI + 0.5, -1], [0.84, -0.1, -0.5, 1]];
      if (st === 'hit') {                                          // thrown up, flailing out of step
        var f1 = Math.sin(t * 9) * 0.28, f2 = Math.sin(t * 9 + 2.2) * 0.28;
        return [[-0.84, -0.46, PI + 1.3 + f1, -1], [0.9, -0.3, -0.72 - f2, 1]];
      }
      if (st === 'spent') return [[-0.94, 0.8, PI - 0.06, -1], [0.94, 0.8, 0.06, 1]];   // flopped flat on the ground, palms out
      var br = Math.sin(t * 1.3 + 1) * 0.03;
      return [[-0.84, 0.5, PI - 1.2 + br, -1], [0.84, 0.5, 1.2 - br, 1]];        // resting on the ground at its sides, claws down
    },
    front: function (g, r, e, t, s) {
      var poses = HERO.mole.hands(e.st, e, t, s), i;
      for (i = 0; i < 2; i++) {
        var q = poses[i];
        g.save(); g.translate(q[0] * r, q[1] * r);
        if (q[3] < 0) { g.scale(-1, 1); g.rotate(PI - q[2]); spr(g, 'pawM', -0.36 * r, -0.5 * r, 0.86 * r, 0.5 * r, function (c) { HERO.mole.paw(c, r); }, true); }
        else { g.rotate(q[2]); spr(g, 'paw', -0.36 * r, -0.5 * r, 0.86 * r, 0.5 * r, function (c) { HERO.mole.paw(c, r); }); }
        g.restore();
      }
      if (e.st === 'hit') {                                         // seeing stars: three of them circle the crown
        for (i = 0; i < 3; i++) {
          var a = t * 4.2 + i * TAU / 3, sx = Math.cos(a) * 0.62 * r + 0.05 * r, sy = (-1.12 + Math.sin(a) * 0.16) * r, k = 0.75 + 0.25 * Math.sin(a);
          var star = new Path2D(); S.star(star, sx, sy, 0.15 * r * k, { n: 4, inner: 0.36, rot: t * 2 + i, round: 0.08 });
          g.fillStyle = P.spark; g.fill(star); S.outline(g, C.hair, P.ink, star);
        }
      }
    },
    body: function (c, r, pose) {
      // the lick of fur: two soft prongs, leaning right, behind the crown
      part(c, sp(r, [[-0.06, -0.86], [0.02, -1.08], [0.14, -1.0], [0.3, -1.16], [0.4, -0.84], [0.16, -0.74]], 0.4), P.plum, r * 0.3, { core: 0.16 });
      var body = sp(r, [[0, -0.97], [0.42, -0.86], [0.74, -0.56], [0.93, -0.1], [1.0, 0.36], [0.8, 0.84], [0, 0.98], [-0.8, 0.84], [-1.0, 0.36], [-0.93, -0.1], [-0.74, -0.56], [-0.42, -0.86]], 0.5);
      var d = 0.05;
      var muzzle = sp(r, [[d, -0.1], [d + 0.24, 0.0], [d + 0.4, 0.24], [d + 0.3, 0.48], [d, 0.56], [d - 0.3, 0.48], [d - 0.4, 0.24], [d - 0.24, 0.0]], 0.5);
      var belly = el(0.04 * r, 1.0 * r, 0.5 * r, 0.3 * r);
      ballBody(c, body, P.plum, r, function (g) {
        g.fillStyle = S.mix(S.shade(P.plum, 0.22), P.plum, C.tuck); g.fill(belly);
        // the velvet sheen: one broad pale band over the lit shoulder
        g.beginPath(); g.moveTo(-0.7 * r, -0.3 * r); g.quadraticCurveTo(-0.52 * r, -0.72 * r, -0.14 * r, -0.84 * r);
        S.outline(g, 0.1 * r, S.alpha(P.plumHi, 0.55));
        g.fillStyle = P.cream; g.fill(muzzle);
        g.fillStyle = S.alpha(P.blush, 0.5); fillEl(g, -0.56 * r, 0.14 * r, 0.12 * r, 0.08 * r); fillEl(g, 0.66 * r, 0.14 * r, 0.12 * r, 0.08 * r);
        // the bridge of the snout, running up between the eyes: a paler wedge, so the muzzle is a cone and not a patch
        g.fillStyle = S.alpha(P.plumHi, 0.5); g.fill(rp(r, [[d - 0.07, -0.44], [d + 0.07, -0.44], [d + 0.17, -0.06], [d - 0.17, -0.06]], 0.05));
      }, 0.38, muzzle);
      c.save(); c.beginPath(); c.rect(-r, 0.24 * r, 2 * r, r); c.clip(); S.outline(c, C.thin, S.inkFor(P.cream), muzzle); c.restore();   // the muzzle's lower edge
      // whiskers: three a side, ink with cream on top
      c.beginPath();
      pair(function (sg) {
        for (var i = 0; i < 3; i++) {
          var a = (-0.38 + i * 0.36), x0 = d + sg * 0.33, y0 = 0.2 + i * 0.07, len = 0.27 - Math.abs(i - 1) * 0.03;
          c.moveTo(x0 * r, y0 * r); c.quadraticCurveTo((x0 + sg * len * 0.5) * r, (y0 + Math.sin(a) * len * 0.5 - 0.03) * r, (x0 + sg * Math.cos(a) * len) * r, (y0 + Math.sin(a) * len) * r);
        }
      });
      var ww = Math.max(3, r * 0.1); S.outline(c, ww, P.ink); S.outline(c, ww * 0.4, P.creamHi);
      feet(c, r, body, S.shade(PINK, -0.22), -0.34, 0.42, 0.89, 0.23, 0.13);
    },
    nose: function (g, r, x, y, k, glow) {                          // the pink tip of the cone: small, pointed down, no nostrils
      var p = new Path2D();
      S.roundPoly(p, [[x - 0.135 * r, y - 0.07 * r * k], [x + 0.135 * r, y - 0.07 * r * k], [x, y + 0.13 * r * k]], [0.06 * r, 0.06 * r, 0.045 * r]);
      g.fillStyle = glow ? S.mix(P.blush, P.berry, 0.6) : P.blush; g.fill(p);
      S.crescent(g, p, 0.03 * r, 0.035 * r, S.mix(P.blush, P.berryShade, 0.5), 0.6);
      S.outline(g, C.thin, S.inkFor(P.blush), p);
      g.fillStyle = S.alpha(P.white, 0.85); fillEl(g, x - 0.05 * r, y - 0.025 * r * k, 0.035 * r, 0.022 * r, -0.3);
    },
    face: function (g, r, e, t) {
      var st = e.st, jx = e.jx, jy = e.jy, EY = -0.3, pr = Math.max(1.5, 0.062 * r), dx = 0.05;
      var lw = Math.max(C.thin, C.fw * 0.8), bw = C.fw * 1.05, i;
      for (i = 0; i < 2; i++) {
        var sg = i ? 1 : -1, x = (sg * 0.3 + dx) * r + jx + e.lx * 0.02 * r, y = EY * r + jy + e.ly * 0.02 * r, by = y - 0.15 * r;
        // the eyes are pins in every state: a dot, a dash, a tiny arc or a tiny cross, never more
        if (st === 'hit') crossEye(g, x, y, pr * 1.15, C.thin);
        else if (st === 'cheer') arcEye(g, x, y, pr * 1.4, pr * 1.1, -1, C.thin);
        else if (st === 'spent') arcEye(g, x, y + pr * 0.5, pr * 1.4, pr * 0.9, 1, C.thin);
        else if (st === 'ability' || st === 'aim' || e.blink > 0.6) { var sl = (st === 'ability' || st === 'aim') ? 0.5 : 0; curve(g, x - pr * 1.4, y - sg * pr * sl, x, y + pr * 0.2, x + pr * 1.4, y + sg * pr * sl, C.thin); }
        else { g.fillStyle = P.ink; fillEl(g, x, y, pr, pr * 1.08); g.fillStyle = P.white; fillEl(g, x - pr * 0.3, y - pr * 0.36, pr * 0.34, pr * 0.34); }
        // the brows are heavy, and carry the mood
        var bl = 0.13 * r;
        if (st === 'aim') brow(g, x, by + 0.05 * r, bl * 1.1, 0.55 + 0.45 * e.pull, sg, bw);
        else if (st === 'ability') brow(g, x, by + 0.06 * r, bl * 1.15, 1.0, sg, bw);
        else if (st === 'fly') brow(g, x, by - 0.08 * r, bl, -0.3, sg, bw);
        else if (st === 'hit') brow(g, x, by + (i ? -0.1 : 0.04) * r, bl, i ? -0.7 : 0.6, sg, bw);
        else if (st === 'spent') brow(g, x, by + 0.07 * r, bl * 1.1, -1.0, sg, bw);
        else if (st === 'cheer') brow(g, x, by - 0.07 * r, bl, -0.35, sg, bw);
        else brow(g, x, by, bl * 0.9, -0.12, sg, bw);
      }
      // the nose: twitches at rest, lifts to aim, hangs when spent, glows when bumped
      var nx = dx * r + jx, ny = 0.04 * r + jy, nk = 1, glow = 0;
      if (st === 'spent') { ny += 0.1 * r; nk = 1.25; }
      else if (st === 'aim') ny -= (0.03 + 0.05 * e.pull) * r;
      else if (st === 'ability') { ny -= 0.04 * r; nx += Math.sin(t * 60) * 0.012 * r; }
      else if (st === 'hit') { glow = 1; nk = 1.15; nx += Math.sin(t * 13) * 0.03 * r; }
      else if (st === 'cheer') ny -= 0.03 * r;
      else if (st === 'idle') { var tw = (t * 0.9 + 0.3) % 3.2; if (tw < 0.36) nx += Math.sin(tw / 0.36 * TAU * 2) * 0.03 * r; }
      if (st === 'aim' || st === 'ability') {                       // the snout wrinkles
        g.beginPath();
        g.moveTo(nx - 0.2 * r, ny - 0.1 * r); g.lineTo(nx - 0.1 * r, ny - 0.16 * r); g.moveTo(nx + 0.2 * r, ny - 0.1 * r); g.lineTo(nx + 0.1 * r, ny - 0.16 * r);
        S.outline(g, C.hair, S.inkFor(P.plum));
      }
      HERO.mole.nose(g, r, nx, ny, nk, glow);
      var mx = dx * r + jx, my = 0.36 * r + jy;
      switch (st) {
        case 'aim':
          curve(g, mx - 0.13 * r, my, mx, my + 0.03 * r, mx + 0.13 * r, my - 0.01 * r, lw);
          if (e.pull > 0.4) fang(g, mx - 0.05 * r, my + 0.012 * r, 0.035 * r, 0.07 * r);
          break;
        case 'fly': mouthOpen(g, mx, my - 0.03 * r, 0.13 * r, (0.17 + 0.03 * Math.sin(t * 9)) * r); break;
        case 'ability':                                             // drilling: tongue out of the corner of the mouth
          curve(g, mx - 0.14 * r, my - 0.01 * r, mx, my + 0.05 * r, mx + 0.13 * r, my, lw);
          tongueOut(g, mx + 0.1 * r, my + 0.01 * r, 0.055 * r, 0.12 * r, -0.35 + 0.1 * Math.sin(t * 30));
          break;
        case 'hit': { var o = el(mx + 0.02 * r, my + 0.05 * r, 0.07 * r, (0.08 + 0.015 * Math.sin(t * 7)) * r); g.fillStyle = MOUTH_DARK; g.fill(o); S.outline(g, lw, P.ink, o); break; }
        case 'spent': curve(g, mx - 0.13 * r, my + 0.14 * r, mx, my + 0.04 * r, mx + 0.13 * r, my + 0.14 * r, lw); break;
        case 'cheer': mouthOpen(g, mx, my - 0.04 * r, 0.16 * r, (0.2 + 0.04 * Math.sin(t * 11)) * r); break;
        default: curve(g, mx - 0.12 * r, my - 0.02 * r, mx, my + 0.1 * r, mx + 0.12 * r, my - 0.02 * r, lw);
      }
    }
  };

  /* ------------------------------------------------------------------ badger ------------------------------------- */
  /* Low, wide and heavy: a loaf of grey fur on two broad clawed feet, with big round ears set wide and a thick stub
     of a tail. The face is a white blaze that widens up the forehead, a black stripe each side running from the nose
     through the eye into the ear, and a long white muzzle ending in a big nose over a two-fang underbite. The eyes
     are the same ink beads as everyone's, each on a patch of grey fur so that it shows in the black. No blush. */

  var BG_BODY = S.shade(P.charcoal, 0.12);
  var BG_STRIPE = S.mix(P.charcoalShade, P.ink, 0.5);
  var BG_PATCH = S.mix(P.charcoalHi, P.charcoal, 0.35);
  var BG_LINE = S.mix(P.snow, P.charcoalHi, 0.25);                 // closed eyes and brows drawn ON the black stripe
  var BG_EYE = S.mix(P.cream, P.honeyHi, 0.35);                    // the whites, for 'aim' and 'hit' only

  HERO.badger = {
    nat: 0.52, box: [-1.4, -1.16, 1.25, 1.16], ext: [-1.33, -0.9, 1.13, 1.13],
    body: function (c, r, pose) {
      var d = 0.04;
      // the tail: a thick stub, cocked up, all in the body's grey
      part(c, sp(r, [[-0.7, 0.3], [-0.98, 0.1], [-1.16, 0.07], [-1.23, 0.26], [-1.13, 0.52], [-0.92, 0.7], [-0.7, 0.72]], 0.5), BG_BODY, r * 0.34, { core: 0.26, paint: function (g) {
        g.fillStyle = BG_STRIPE; g.fill(sp(r, [[-1.03, -0.06], [-1.4, -0.06], [-1.4, 0.44], [-1.1, 0.34], [-1.05, 0.14]], 0.4));     // a dark end
      } });
      // ears: big, round, set wide; black with a white rim
      pair(function (sg) {
        var ex = (sg * 0.79 + d) * r, ey = -0.66 * r, ear = el(ex, ey, 0.225 * r, 0.225 * r);
        part(c, ear, BG_STRIPE, r * 0.22, { core: 0.2, paint: function (g) {
          g.beginPath(); g.arc(ex, ey, 0.15 * r, sg < 0 ? PI * 0.9 : PI * 1.25, sg < 0 ? PI * 1.75 : PI * 2.1); S.outline(g, 0.085 * r, P.snow);
        } });
      });
      var body = sp(r, [[0, -0.9], [0.56, -0.82], [0.92, -0.42], [1.05, 0.26], [0.88, 0.84], [0, 0.97], [-0.88, 0.84], [-1.05, 0.26], [-0.92, -0.42], [-0.56, -0.82]]);
      var blaze = sp(r, [[-0.09 + d, 0.1], [-0.2 + d, -0.5], [-0.3 + d, -1.1], [0.3 + d, -1.1], [0.2 + d, -0.5], [0.09 + d, 0.1]], 0.3);
      var muzzle = sp(r, [[-0.14 + d, -0.02], [0.14 + d, -0.02], [0.34 + d, 0.26], [0.3 + d, 0.52], [d, 0.66], [-0.3 + d, 0.52], [-0.34 + d, 0.26]], 0.55);
      var stripes = new Path2D();
      pair(function (sg) {
        S.smooth(stripes, scalePts(r, [[sg * 0.1 + d, 0.36], [sg * 0.16 + d, -0.1], [sg * 0.28 + d, -0.6], [sg * 0.36 + d, -1.1], [sg * 0.8 + d, -1.1], [sg * 0.76 + d, -0.56], [sg * 0.62 + d, -0.1], [sg * 0.44 + d, 0.2], [sg * 0.24 + d, 0.44]]), true, 0.45);
      });
      var pale = new Path2D(); pale.addPath(blaze); pale.addPath(muzzle);
      ballBody(c, body, BG_BODY, r, function (g) {
        g.fillStyle = S.alpha(P.charcoalShade, 0.6 * (1 - C.tuck)); fillEl(g, 0.04 * r, 1.04 * r, 0.9 * r, 0.3 * r);
        g.fillStyle = P.snow; g.fill(blaze);
        g.fillStyle = BG_STRIPE; g.fill(stripes);
        pair(function (sg) { g.fillStyle = BG_PATCH; fillEl(g, (sg * 0.4 + d) * r, -0.2 * r, 0.17 * r, 0.16 * r, sg * -0.2); });   // the fur round each eye
        g.fillStyle = P.snow; g.fill(muzzle);
      }, 0, pale, function (g) {
        // the fur's sheen: one thin hard streak following the lit shoulder, on the grey, never on the black
        g.save(); g.clip(outside(stripes), 'evenodd');
        var L = S.light, a = Math.atan2(L.y, L.x) - 0.42;
        g.beginPath(); g.ellipse(0, -0.02 * r, 0.9 * r, 0.8 * r, 0, a - 0.2, a + 0.2); S.outline(g, 0.05 * r, S.alpha(P.charcoalHi, 0.6));
        g.restore();
      });
      // the lower edge of the muzzle, so it stands forward of the face
      c.save(); c.beginPath(); c.rect(-r, 0.2 * r, 2 * r, r); c.clip(); S.outline(c, C.thin, S.inkFor(P.snow), muzzle); c.restore();
      // broad feet, wide apart, each with three stout claws
      var fk = C.feetK;
      if (fk >= 0.2) pair(function (sg) {
        var fx = sg * 0.58 + d, cl = new Path2D();
        for (var i = -1; i <= 1; i++) { var x = fx + i * 0.13 * fk + sg * 0.04; S.roundPoly(cl, scalePts(r, [[x - 0.055, 0.98], [x, 1.13], [x + 0.055, 0.98]]), 0.02 * r); }
        c.fillStyle = P.cream; c.fill(cl); S.outline(c, C.thin, P.ink, cl);
      });
      feet(c, r, body, P.charcoalShade, -0.58 + d, 0.58 + d, 0.9, 0.3, 0.15);
      // nose: big and dark, at the end of the muzzle
      var nose = rp(r, [[-0.15 + d, 0.2], [0.15 + d, 0.2], [0.2 + d, 0.3], [d, 0.43], [-0.2 + d, 0.3]], [0.07, 0.07, 0.06, 0.08, 0.06]);
      c.fillStyle = P.ink; c.fill(nose);
      c.fillStyle = S.alpha(P.light, 0.65); fillEl(c, (d - 0.07) * r, 0.25 * r, 0.05 * r, 0.025 * r, -0.2);
      // paws with stout claws: tucked under at rest, thrown up for a cheer, spread wide for the slam
      if (pose === 1 || pose === 2) pair(function (sg) {
        var px = (pose === 1 ? sg * 1.0 : sg * 0.98) * r, py = (pose === 1 ? -0.12 : 0.36) * r, up = pose === 1 ? -1 : 1, big = pose === 2 ? 1.2 : 1;
        for (var i = -1; i <= 1; i++) {
          var x = px / r, y = py / r, claw = rp(r, [[x + i * 0.085 * big - 0.045, y + up * 0.06], [x + i * 0.11 * big, y + up * (0.22 * big)], [x + i * 0.085 * big + 0.045, y + up * 0.06]], 0.02);
          c.fillStyle = P.cream; c.fill(claw); S.outline(c, C.thin, P.ink, claw);
        }
        part(c, el(px, py, 0.2 * r * big, 0.14 * r * big), P.charcoalShade, r * 0.18, { core: 0.3 });
      });
    },
    face: function (g, r, e, t) {
      var st = e.st, jx = e.jx, jy = e.jy, d = 0.04, EY = -0.2, w = 0.1 * r, h = 0.125 * r, W = 0.155 * r, H = 0.125 * r, lw = Math.max(C.thin, C.fw * 0.8), i;
      var lx = e.lx * 0.035 * r, ly = e.ly * 0.03 * r;
      for (i = 0; i < 2; i++) {
        var sg = i ? 1 : -1, x = (sg * 0.4 + d) * r + jx, y = EY * r + jy, by = y - 0.21 * r;
        var o = { rot: sg * -0.2, px: e.lx * W * 0.4, py: e.ly * H * 0.3, pw: 0.075 * r, ph: 0.082 * r, lid: BG_STRIPE, lidLine: P.ink, line: P.ink };
        switch (st) {
          case 'aim':                                              // narrowed, the whites showing: the one face with a glare
            o.top = 0.3 + 0.2 * e.pull; o.slant = -sg * 0.3; o.pw = 0.065 * r; o.ph = 0.075 * r; paleEye(g, x, y, W, H, BG_EYE, o);
            break;
          case 'fly': bead(g, x + lx, y + ly, w * 1.15, h * 1.15, { big: 1 }); brow(g, x, by - 0.01 * r, 0.12 * r, 0.35, sg, C.fw * 0.9, BG_LINE); break;
          case 'ability': bead(g, x, y + 0.02 * r, w * 1.1, h * 1.05, { lid: 0.34, slant: -sg * 0.6 }); brow(g, x, by + 0.07 * r, 0.14 * r, 0.9, sg, C.fw, BG_LINE); break;
          case 'hit':                                              // the eyes roll, each its own way
            o.rot = 0; o.noGlint = 1; o.px = Math.cos(t * 6 * sg + i) * W * 0.4; o.py = Math.sin(t * 6 * sg + i) * H * 0.5; o.pw = 0.05 * r; o.ph = 0.05 * r;
            paleEye(g, x, y, W * 1.05, H * (i ? 1.4 : 1.1), BG_EYE, o); break;
          case 'spent': curve(g, x - sg * W, y - H * 0.4, x, y + H * 0.4, x + sg * W, y + H * 0.6, C.fw, BG_LINE); brow(g, x, by + 0.06 * r, 0.12 * r, -0.8, sg, C.fw * 0.8, BG_LINE); break;
          case 'cheer': arcEye(g, x, y, W * 0.95, H, -1, C.fw, BG_LINE); break;
          default:
            if (e.blink > 0.75) curve(g, x - W * 0.9, y, x, y + H * 0.4, x + W * 0.9, y, C.fw, BG_LINE);
            else bead(g, x + lx, y + ly, w, h * (1 - 0.5 * e.blink));
        }
      }
      var mx = d * r + jx, my = 0.52 * r + jy;
      g.beginPath(); g.moveTo(mx, 0.42 * r + jy); g.lineTo(mx, my); S.outline(g, C.thin, P.ink);
      switch (st) {
        case 'aim': {                                              // a lip lifted off one fang
          curve(g, mx - 0.17 * r, my + 0.02 * r, mx - 0.04 * r, my + 0.03 * r, mx, my, lw);
          var p = new Path2D(); p.moveTo(mx, my); p.quadraticCurveTo(mx + 0.12 * r, my - 0.03 * r, mx + 0.2 * r, my - (0.04 + 0.03 * e.pull) * r); p.quadraticCurveTo(mx + 0.13 * r, my + (0.06 + 0.05 * e.pull) * r, mx, my); p.closePath();
          g.fillStyle = MOUTH_DARK; g.fill(p); S.outline(g, lw, P.ink, p);
          fang(g, mx + 0.11 * r, my - 0.015 * r, 0.035 * r, (0.05 + 0.03 * e.pull) * r);
          break;
        }
        case 'fly':                                                // a set grin, both fangs showing
          curve(g, mx - 0.19 * r, my - 0.03 * r, mx, my + 0.08 * r, mx + 0.19 * r, my - 0.03 * r, lw);
          fang(g, mx - 0.1 * r, my + 0.015 * r, 0.035 * r, 0.07 * r); fang(g, mx + 0.1 * r, my + 0.015 * r, 0.035 * r, 0.07 * r);
          break;
        case 'ability': mouthOpen(g, mx, my - 0.03 * r, 0.22 * r, (0.25 + 0.02 * Math.sin(t * 30)) * r, { fangs: 1 }); break;   // the roar
        case 'hit':
          curve(g, mx - 0.16 * r, my + 0.03 * r, mx, my - 0.02 * r, mx + 0.17 * r, my + 0.03 * r, lw);
          tongueOut(g, mx + 0.09 * r, my + 0.01 * r, 0.055 * r, (0.15 + 0.02 * Math.sin(t * 5)) * r, -0.15);
          break;
        case 'spent': curve(g, mx - 0.16 * r, my + 0.07 * r, mx, my - 0.03 * r, mx + 0.16 * r, my + 0.07 * r, lw); break;
        case 'cheer': mouthOpen(g, mx, my - 0.03 * r, 0.2 * r, (0.2 + 0.03 * Math.sin(t * 11)) * r, { fangs: 1 }); break;
        default:                                                   // a level mouth with a two-fang underbite
          curve(g, mx - 0.18 * r, my + 0.03 * r, mx, my + 0.0 * r, mx + 0.18 * r, my + 0.03 * r, lw);
          fang(g, mx - 0.09 * r, my + 0.022 * r, 0.032 * r, -0.065 * r); fang(g, mx + 0.09 * r, my + 0.022 * r, 0.032 * r, -0.065 * r);
      }
    }
  };

  /* ------------------------------------------------------------------ frog --------------------------------------- */
  /* Two eye domes on top, each holding one big ink bead, a wide lipless mouth right across in every state, lids that
     close from BELOW, a big cream belly and two webbed hind feet. The skin is a light yellow-green, so it stands off
     grass. The hop (ability) has its own picture: two opaque cheek sacs blown out past the body, mouth shut tight,
     eyes popping, both legs sprung out straight under the body. Spent, it sags flat with its feet splayed. */

  var FR_BODY = S.mix(S.mix(P.pond, P.pondHi, 0.45), P.leafHi, 0.22);
  var FR_DARK = S.mix(P.pond, P.pondShade, 0.35);
  var FR_DOME = S.mix(FR_BODY, P.pondHi, 0.45);
  var FR_WHITE = S.mix(P.pondHi, P.creamHi, 0.55);
  var FR_FOOT = S.mix(P.pond, P.pondShade, 0.25);
  var FR_SAC = P.pondHi;

  HERO.frog = {
    nat: 0.40, box: [-1.28, -1.2, 1.28, 1.16], ext: [-1.36, -1.19, 1.36, 1.14],
    foot: function (g, r, pts) {                                   // the webbing lines and a highlight on a foot
      g.beginPath();
      for (var i = 0; i < pts.length; i++) { g.moveTo(pts[i][0] * r, pts[i][1] * r); g.lineTo(pts[i][2] * r, pts[i][3] * r); }
      S.outline(g, C.hair, S.alpha(S.inkFor(P.pond), 0.6));
    },
    leg: function (c, r) {                                         // right hind leg, folded: the webbed foot, then the thigh
      var foot = rp(r, [[-0.14, 0.2], [0.22, 0.12], [0.6, 0.15], [0.45, 0.29], [0.57, 0.44], [0.35, 0.42], [0.27, 0.56], [0.02, 0.47], [-0.18, 0.38]], [0.05, 0.05, 0.07, 0.03, 0.07, 0.03, 0.07, 0.06, 0.05]);
      part(c, foot, FR_FOOT, r * 0.26, { core: 0.22, paint: function (g) { HERO.frog.foot(g, r, [[0.1, 0.26, 0.46, 0.2], [0.1, 0.3, 0.44, 0.4], [0.08, 0.32, 0.24, 0.48]]); } });
      part(c, el(0, 0, 0.22 * r, 0.33 * r, 0.3), S.mix(FR_BODY, P.pond, 0.45), r * 0.3, { paint: function (g) {
        g.fillStyle = S.alpha(FR_DARK, 0.6); fillEl(g, 0.06 * r, -0.14 * r, 0.07 * r, 0.05 * r); fillEl(g, -0.04 * r, 0.06 * r, 0.05 * r, 0.04 * r);
      } });
    },
    legX: function (c, r) {                                        // right hind leg sprung straight: hip at the origin, foot below
      var foot = rp(r, [[-0.17, 0.58], [0.16, 0.56], [0.44, 0.7], [0.3, 0.8], [0.37, 0.98], [0.16, 0.9], [0.03, 1.06], [-0.12, 0.9], [-0.3, 0.88]], [0.05, 0.05, 0.07, 0.03, 0.07, 0.03, 0.07, 0.03, 0.07]);
      part(c, foot, FR_FOOT, r * 0.26, { core: 0.22, paint: function (g) { HERO.frog.foot(g, r, [[0.02, 0.66, 0.33, 0.72], [0.02, 0.7, 0.28, 0.92], [0.0, 0.72, 0.02, 0.98], [-0.02, 0.7, -0.22, 0.84]]); } });
      part(c, sp(r, [[0, -0.18], [0.21, -0.04], [0.17, 0.4], [0.11, 0.7], [-0.11, 0.7], [-0.17, 0.4], [-0.21, -0.04]], 0.5), S.mix(FR_BODY, P.pond, 0.45), r * 0.2, { core: 0.3, paint: function (g) {
        g.fillStyle = S.alpha(FR_DARK, 0.6); fillEl(g, 0.03 * r, 0.1 * r, 0.05 * r, 0.06 * r); fillEl(g, -0.03 * r, 0.36 * r, 0.04 * r, 0.05 * r);
      } });
    },
    back: function (g, r, e, t) {
      if (e.st !== 'ability') return;
      var kick = 0.06 * Math.sin(t * 24);
      pair(function (sg) {
        g.save();
        g.translate(sg * 0.4 * r, 0.62 * r);
        if (sg < 0) g.scale(-1, 1);
        g.rotate(-0.38 + kick);
        spr(g, sg < 0 ? 'legXM' : 'legX', -0.36 * r, -0.24 * r, 0.5 * r, 1.12 * r, function (c) { HERO.frog.legX(c, r); }, sg < 0);
        g.restore();
      });
    },
    sac: function (c, r) {                                         // one blown-out cheek: opaque, with its own line and gloss
      var p = el(0, 0, 0.4 * r, 0.38 * r);
      part(c, p, FR_SAC, r * 0.4, { core: 0.24, paint: function (g) {
        g.beginPath(); g.arc(0, 0, 0.27 * r, -0.3, 1.5); S.outline(g, C.hair, S.alpha(P.pondShade, 0.45));          // the skin stretched thin
      } });
      S.gloss(c, -0.15 * r, -0.17 * r, 0.12 * r, 0.055 * r, -0.7, 0.85);
    },
    front: function (g, r, e, t) {
      if (e.st === 'ability') {
        var pu = 1 + 0.05 * Math.sin(t * 26);
        pair(function (sg) {
          g.save(); g.translate((sg * 0.84 + 0.02) * r, 0.3 * r); g.scale(pu, pu);
          spr(g, 'sac', -0.42 * r, -0.4 * r, 0.42 * r, 0.4 * r, function (c) { HERO.frog.sac(c, r); });
          g.restore();
        });
        return;
      }
      var kick = 0, out = 0;
      if (e.st === 'cheer') kick = 0.25 + 0.25 * Math.sin(t * 2.2 * TAU + 1);
      else if (e.st === 'fly') kick = 0.5;
      else if (e.st === 'aim') kick = -0.12 * e.pull;
      else if (e.st === 'spent') { kick = -0.62; out = 0.2; }        // splayed: feet slid out flat to the sides
      var tk = 1 - 0.4 * C.tuck;                                    // rolled over, the legs are drawn in against the body
      pair(function (sg) {
        g.save();
        g.translate(sg * (0.74 + 0.06 * kick + out - 0.14 * C.tuck) * r, (0.46 + 0.1 * kick + out * 0.9 - 0.1 * C.tuck) * r);
        if (sg < 0) g.scale(-1, 1);
        g.rotate(-0.6 * kick);
        g.scale(tk, tk);
        spr(g, sg < 0 ? 'legM' : 'leg', -0.34 * r, -0.44 * r, 0.66 * r, 0.62 * r, function (c) { HERO.frog.leg(c, r); }, sg < 0);
        g.restore();
      });
    },
    sag: 0.84,
    body: function (c, r, pose) {
      var puff = pose === 2 ? 1 : 0;
      var body = sp(r, [[0, -0.7], [0.22, -0.86], [0.47, -1.05], [0.75, -0.9], [0.85, -0.56], [0.98, -0.12], [1.0, 0.34], [0.76, 0.85], [0, 0.96],
        [-0.76, 0.85], [-1.0, 0.34], [-0.98, -0.12], [-0.85, -0.56], [-0.75, -0.9], [-0.47, -1.05], [-0.22, -0.86]]);
      var belly = sp(r, [[0.04, 0.2], [0.5, 0.3], [0.78, 0.66], [0.6, 1.1], [-0.52, 1.1], [-0.7, 0.66], [-0.42, 0.3]], 0.5);
      ballBody(c, body, FR_BODY, r, function (g) {
        g.fillStyle = S.grad(g, 0, -1.0 * r, 0, 0.1 * r, [[0, S.mix(FR_BODY, P.pondHi, 0.35)], [1, S.alpha(FR_BODY, 0)]]); g.fillRect(-1.2 * r, -1.2 * r, 2.4 * r, 1.4 * r);   // paler towards the crown
        g.fillStyle = bellyCol(FR_BODY, 0.75); g.fill(belly);
        g.fillStyle = S.alpha(FR_DARK, 0.55);
        fillEl(g, -0.78 * r, -0.26 * r, 0.1 * r, 0.08 * r, 0.4); fillEl(g, 0.82 * r, -0.3 * r, 0.08 * r, 0.065 * r, -0.4);
        fillEl(g, -0.06 * r, -0.5 * r, 0.075 * r, 0.055 * r); fillEl(g, 0.16 * r, -0.4 * r, 0.05 * r, 0.04 * r);
        if (!puff) { g.fillStyle = S.alpha(P.blush, 0.6); fillEl(g, -0.7 * r, 0.16 * r, 0.13 * r, 0.08 * r); fillEl(g, 0.76 * r, 0.16 * r, 0.13 * r, 0.08 * r); }
      }, 0.5, C.tuck > 0.5 ? null : belly);
      // nostrils
      c.fillStyle = S.inkFor(P.pond); fillEl(c, -0.05 * r, -0.22 * r, 0.03 * r, 0.035 * r); fillEl(c, 0.1 * r, -0.22 * r, 0.03 * r, 0.035 * r);
      // hands: thrown up for a cheer; at rest they are tucked away
      if (pose === 1) pair(function (sg) { part(c, el(sg * 1.0 * r, -0.14 * r, 0.15 * r, 0.12 * r, sg * -0.6), S.mix(FR_BODY, P.pond, 0.5), r * 0.14, { core: 0.3 }); });
    },
    face: function (g, r, e, t) {
      var st = e.st, jx = e.jx, jy = e.jy, EY = -0.7, W = 0.215 * r, lw = Math.max(C.thin, C.fw * 0.85), i;
      for (i = 0; i < 2; i++) {
        var sg = i ? 1 : -1, x = (sg * 0.47 + 0.02) * r + jx, y = EY * r + jy;
        // each dome holds one big ink bead; the whites show only when it aims and when it is hit
        var white = st === 'aim' || st === 'hit';
        var o = { px: e.lx * W * 0.3, py: e.ly * W * 0.26, pw: 0.15 * r, ph: 0.165 * r, lid: FR_BODY, lidLine: S.inkFor(P.pond), big: 1 };
        switch (st) {
          case 'aim': o.bot = 0.2 + 0.22 * e.pull; o.pw = 0.11 * r; o.ph = 0.12 * r; o.px = e.lx * W * 0.4; o.py = e.ly * W * 0.34; break;
          case 'fly': o.pw = 0.16 * r; o.ph = 0.175 * r; break;
          case 'ability': o.pw = 0.1 * r; o.ph = 0.1 * r; o.px = 0; o.py = W * 0.2; break;
          case 'hit': o.noGlint = 1; o.pw = 0.07 * r; o.ph = 0.07 * r; o.px = Math.cos(t * 7 * sg + i * 2) * W * 0.45; o.py = Math.sin(t * 7 * sg + i * 2) * W * 0.45; break;
          case 'spent': o.bot = 0.56; o.py = -W * 0.12; o.px *= 0.3; o.noGlint = 1; break;
          case 'cheer': o.pw = 0; o.bot = 1.2; break;
          default: o.bot = e.blink * 1.15;
        }
        var k = st === 'ability' ? 1.14 : st === 'fly' ? 1.06 : 1;
        if (st === 'cheer') { g.fillStyle = FR_BODY; fillEl(g, x, y, W, W); arcEye(g, x, y + W * 0.05, W * 0.62, W * 0.5, -1, C.fw); S.outline(g, C.thin, P.ink, el(x, y, W, W)); }
        else paleEye(g, x, y, W * k, W * k, white ? FR_WHITE : FR_DOME, o);
      }
      // the mouth: right across the face
      var x0 = -0.6 * r + jx, x1 = 0.66 * r + jx, mx = (x0 + x1) / 2, my = 0.02 * r + jy;
      function dimples(yl, yr) {
        g.beginPath();
        g.moveTo(x0 - 0.035 * r, yl - 0.05 * r); g.quadraticCurveTo(x0 - 0.02 * r, yl + 0.01 * r, x0 + 0.03 * r, yl + 0.02 * r);
        g.moveTo(x1 + 0.035 * r, yr - 0.05 * r); g.quadraticCurveTo(x1 + 0.02 * r, yr + 0.01 * r, x1 - 0.03 * r, yr + 0.02 * r);
        S.outline(g, lw, P.ink);
      }
      switch (st) {
        case 'aim': curve(g, x0, my + 0.05 * r, mx + 0.1 * r, my + 0.13 * r, x1, my - 0.07 * r, lw); dimples(my + 0.05 * r, my - 0.07 * r); break;
        case 'fly': mouthOpen(g, mx, my - 0.03 * r, 0.6 * r, (0.3 + 0.04 * Math.sin(t * 9)) * r, { lip: 0.3 }); break;
        case 'ability': curve(g, x0 + 0.14 * r, my + 0.06 * r, mx, my - 0.03 * r, x1 - 0.14 * r, my + 0.06 * r, lw * 1.1); break;
        case 'hit':
          curve(g, x0 + 0.05 * r, my - 0.02 * r, mx, my + 0.1 * r, x1 - 0.05 * r, my + 0.07 * r, lw);
          tongueOut(g, mx + 0.3 * r, my + 0.075 * r, 0.085 * r, (0.34 + 0.04 * Math.sin(t * 5)) * r, -0.12 + 0.1 * Math.sin(t * 4.3));
          break;
        case 'spent': curve(g, x0 + 0.2 * r, my + 0.1 * r, mx, my + 0.03 * r, x1 - 0.2 * r, my + 0.1 * r, lw); break;
        case 'cheer': mouthOpen(g, mx, my - 0.03 * r, 0.6 * r, (0.34 + 0.05 * Math.sin(t * 11)) * r, { lip: 0.3 }); break;
        default: curve(g, x0, my, mx, my + 0.24 * r, x1, my, lw); dimples(my, my);
      }
    }
  };

  /* ------------------------------------------------------------------ firefly ------------------------------------ */
  /* A lantern bug. The head and thorax are one small dark cap with a pale face let into it; everything below, well
     over half of the body, is the lantern: a glass tail in three segments with a hot core that is drawn live, so it
     can pulse, flare, flicker and go out. Two hard glossy wing cases are held up and open like a beetle's, with thin
     glass wings under them, and two long plain feelers. The light, the cases and the feelers do the acting. */

  var FF_HEAD = S.mix(P.barkShade, P.ink, 0.5);
  var FF_FACE = S.mix(P.cream, P.glowHi, 0.3);
  var FF_LAMP = S.mix(P.glow, P.glowShade, 0.45);                  // the glass with the light low: amber
  var FF_DIM = S.mix(P.glowShade, P.bark, 0.6);                    // the glass with the light out
  var FF_WING = S.mix(P.creamHi, P.snow, 0.5);
  var FF_EYE = S.mix(P.glowHi, P.creamHi, 0.45);

  HERO.firefly = {
    nat: 0.34, box: [-1.1, -1.1, 1.1, 1.12], ext: [-1.63, -1.33, 1.63, 1.1],
    poseOf: function (e) { return e.st === 'spent' ? 3 : e.pose; },
    /* How bright the lantern burns, 0 (out) to 2 (the flash). Idle breathes slowly and visibly between a low amber
       and a full glow; aiming holds it steady and winds it up with the pull. */
    glowAmount: function (e, t, seed) {
      switch (e.st) {
        case 'ability': return 1.75 + 0.25 * Math.sin(t * 40);
        case 'spent': return 0;
        case 'hit': return S.hash(Math.floor(t * 12), 3) > 0.45 ? 0.8 : 0.08;
        case 'aim': return 0.45 + 0.75 * e.pull;
        case 'fly': case 'cheer': return 1.15 + 0.12 * Math.sin(t * 12);
        default: if (e.calm) return 0.8; var k = 0.5 - 0.5 * Math.cos(t * 2.6 + seed); return 0.12 + 0.88 * k * k;
      }
    },
    elytron: function (c, r) {                                     // the right wing case: hinge at the origin, lying along +x
      var p = sp(r, [[-0.1, 0.02], [0.1, -0.24], [0.5, -0.33], [0.88, -0.22], [1.04, -0.02], [0.8, 0.1], [0.3, 0.13]], 0.5);
      part(c, p, P.bark, r * 0.36, { core: 0.3, paint: function (g) {
        g.beginPath(); g.moveTo(0.0 * r, 0.05 * r); g.quadraticCurveTo(0.5 * r, 0.12 * r, 1.0 * r, 0.0 * r); S.outline(g, 0.09 * r, P.barkShade);          // the rolled lower edge
        g.beginPath(); g.moveTo(0.2 * r, -0.2 * r); g.quadraticCurveTo(0.5 * r, -0.27 * r, 0.78 * r, -0.17 * r); S.outline(g, 0.06 * r, S.alpha(P.barkHi, 0.95));   // a hard shine
      } });
    },
    wing: function (c, r) {                                        // a glass wing: root at the origin, along +x
      var p = sp(r, [[0, 0], [0.3, -0.13], [0.72, -0.15], [0.98, -0.04], [0.88, 0.09], [0.45, 0.13]], 0.5);
      c.fillStyle = S.alpha(FF_WING, 0.78); c.fill(p);
      c.save(); c.clip(p);
      c.fillStyle = S.alpha(P.white, 0.55); fillEl(c, 0.6 * r, -0.1 * r, 0.3 * r, 0.05 * r, 0.05);
      c.beginPath(); c.moveTo(0.04 * r, 0); c.quadraticCurveTo(0.5 * r, -0.04 * r, 0.94 * r, -0.02 * r); c.moveTo(0.34 * r, -0.01 * r); c.lineTo(0.62 * r, 0.11 * r); c.moveTo(0.56 * r, -0.02 * r); c.lineTo(0.8 * r, 0.09 * r);
      S.outline(c, C.hair, S.alpha(P.inkSoft, 0.55));
      c.restore();
      S.outline(c, C.thin, P.ink, p);
    },
    feelers: function (g, r, e, t, seed) {
      var st = e.st;
      pair(function (sg) {
        var bx = sg * 0.2 * r, by = -0.86 * r, mx, my, tx, ty, w = S.noise(t * 1.1, 5 + sg + (seed | 0)) * 0.05;
        if (st === 'aim') { mx = sg * 0.5; my = -1.1; tx = sg * (0.74 + 0.06 * e.pull); ty = -0.86 + 0.12 * e.pull; }      // laid back
        else if (st === 'fly') { mx = sg * 0.2 - 0.2; my = -1.2; tx = sg * 0.3 - 0.46; ty = -1.18; }                         // streaming behind
        else if (st === 'ability') { mx = sg * 0.2; my = -1.1; tx = sg * 0.26; ty = -1.4; }                                 // bolt upright
        else if (st === 'spent') { mx = sg * 0.56; my = -1.04; tx = sg * 0.7; ty = -0.56; }                                 // hanging
        else if (st === 'cheer') { mx = sg * 0.2; my = -1.2; tx = sg * (0.46 + 0.1 * Math.sin(t * 11)); ty = -1.34; }
        else { mx = sg * 0.2 + w; my = -1.18; tx = sg * 0.48 + w * 2; ty = -1.3; }
        g.beginPath(); g.moveTo(bx, by);
        if (st === 'hit') { g.lineTo(sg * 0.36 * r, -1.04 * r); g.lineTo(sg * 0.24 * r, -1.18 * r); g.lineTo(sg * 0.5 * r, -1.2 * r); }   // crumpled
        else g.quadraticCurveTo(mx * r, my * r, tx * r, ty * r);
        rod(g, S.mix(FF_HEAD, P.bark, 0.6), Math.max(4.2, r * 0.15));
      });
    },
    back: function (g, r, e, t, seed) {
      var p = HERO.firefly.glowAmount(e, t, seed), st = e.st;
      if (p > 0.02 && !e.noGlow) glowSpr(g, 0, 0.42 * r, r * (e.calm ? 1.0 : 1.2 + 0.55 * Math.min(1.6, p)), P.glow, Math.min(0.8, 0.5 * p));
      if (st === 'ability') {                                      // the flash: turning rays
        g.save(); g.globalCompositeOperation = 'lighter'; g.fillStyle = S.alpha(P.glowHi, 0.5);
        g.translate(0, 0.3 * r); g.rotate(t * 2.4);
        g.beginPath();
        for (var i = 0; i < 8; i++) { var a = i * TAU / 8, len = r * (2.0 + 0.5 * Math.sin(t * 30 + i * 2)); g.moveTo(Math.cos(a - 0.09) * r * 0.5, Math.sin(a - 0.09) * r * 0.5); g.lineTo(Math.cos(a) * len, Math.sin(a) * len); g.lineTo(Math.cos(a + 0.09) * r * 0.5, Math.sin(a + 0.09) * r * 0.5); }
        g.fill(); g.restore();
      }
      var busy = st === 'fly' || st === 'ability' || st === 'cheer';
      var flut = busy ? 1 : (st === 'idle' && !e.calm) ? Math.max(0, Math.sin(t * 1.9 + seed) * 3 - 2) : 0;        // now and then at rest
      var beat = Math.sin(t * (busy ? 58 : 44)) * flut;
      // how the cases are held: the angle of each above the horizontal (negative is up), and how far the wings are out
      var caseA = [-0.34, -0.34], wingOut = 1, wingA = 0.2;
      if (busy) { caseA = [-0.66, -0.66]; wingA = 0.0; }
      else if (st === 'aim') { caseA = [0.62 + 0.5 * e.pull, 0.62 + 0.5 * e.pull]; wingOut = 0; }                     // clamped shut along the back
      else if (st === 'spent') { caseA = [0.92, 1.04]; wingOut = 0.8; wingA = 1.1; }                                // everything hangs
      else if (st === 'hit') { caseA = [-0.9 + 0.1 * Math.sin(t * 9), 0.5]; wingA = 0.5; wingOut = 0.9; }            // knocked askew
      pair(function (sg) {
        var i = sg < 0 ? 0 : 1;
        if (wingOut > 0) for (var k = 0; k < 2; k++) {              // two thin glass wings a side, under the case
          g.save();
          g.translate(sg * 0.56 * r, -0.16 * r);
          if (sg < 0) g.scale(-1, 1);
          g.rotate(wingA + k * 0.44 + beat * 0.4 * (k ? -1 : 1) + (st === 'hit' && sg > 0 ? 0.5 : 0));
          var ws = wingOut * (k ? 0.8 : 1);
          g.scale(ws, ws);
          if (busy) g.globalAlpha = 0.8;
          spr(g, sg < 0 ? 'wingM' : 'wing', -0.04 * r, -0.2 * r, 1.02 * r, 0.18 * r, function (c) { HERO.firefly.wing(c, r); }, sg < 0);
          g.restore();
        }
        g.save();                                                  // the wing case
        g.translate(sg * 0.52 * r, -0.34 * r);
        if (sg < 0) g.scale(-1, 1);
        g.rotate(caseA[i] + beat * 0.05 + (busy ? 0.05 * Math.sin(t * 29) : 0));
        spr(g, sg < 0 ? 'elyM' : 'ely', -0.16 * r, -0.4 * r, 1.1 * r, 0.2 * r, function (c) { HERO.firefly.elytron(c, r); }, sg < 0);
        g.restore();
      });
      HERO.firefly.feelers(g, r, e, t, seed);
    },
    front: function (g, r, e, t, s, m, seed) {                      // the hot core of the lantern
      var p = HERO.firefly.glowAmount(e, t, seed);
      if (p <= 0.02) return;
      var q = Math.min(1, p);
      g.fillStyle = S.alpha(P.glow, 0.85 * q); fillEl(g, 0, 0.44 * r, (0.5 + 0.2 * q) * r, (0.38 + 0.12 * q) * r);
      g.fillStyle = S.alpha(P.glowHi, q); fillEl(g, 0, 0.44 * r, (0.3 + 0.22 * q) * r, (0.22 + 0.16 * q) * r);
      g.fillStyle = S.alpha(P.white, 0.9 * q * q); fillEl(g, -0.03 * r, 0.42 * r, (0.08 + 0.2 * q) * r, (0.06 + 0.13 * q) * r);
      // the glass is in segments: its two joints, and a gloss, stay in front of the light
      g.beginPath();
      g.moveTo(-0.86 * r, 0.3 * r); g.quadraticCurveTo(0, 0.52 * r, 0.86 * r, 0.3 * r);
      g.moveTo(-0.6 * r, 0.66 * r); g.quadraticCurveTo(0, 0.84 * r, 0.6 * r, 0.66 * r);
      S.outline(g, C.hair, S.alpha(P.glowShade, 0.75));
      if (p > 1) glowSpr(g, 0, 0.44 * r, r * 0.95, P.glowHi, Math.min(0.8, 0.5 * (p - 1) + 0.2));
    },
    body: function (c, r, pose) {
      var dim = pose === 3;
      var body = sp(r, [[0, -0.97], [0.52, -0.84], [0.86, -0.42], [0.98, 0.08], [0.74, 0.64], [0.3, 0.95], [0, 1.02], [-0.3, 0.95], [-0.74, 0.64], [-0.98, 0.08], [-0.86, -0.42], [-0.52, -0.84]]);
      var lamp = new Path2D();
      lamp.moveTo(-1.1 * r, -0.2 * r); lamp.quadraticCurveTo(0, 0.04 * r, 1.1 * r, -0.2 * r); lamp.lineTo(1.1 * r, 1.1 * r); lamp.lineTo(-1.1 * r, 1.1 * r); lamp.closePath();
      var face = sp(r, [[0.03, -0.78], [0.4, -0.7], [0.62, -0.42], [0.5, -0.02], [0.03, 0.1], [-0.44, -0.02], [-0.56, -0.42], [-0.34, -0.7]], 0.5);
      ballBody(c, body, FF_HEAD, r, function (g) {
        g.fillStyle = dim ? S.mix(FF_FACE, FF_HEAD, 0.22) : FF_FACE; g.fill(face);
        g.save(); g.clip(face); g.translate(0.03 * r, 0.045 * r); S.outline(g, 0.06 * r, S.alpha(P.shadow, 0.28), face); g.restore();      // the cap's shadow on the face
        if (!dim) { g.fillStyle = S.alpha(P.blush, 0.6); fillEl(g, -0.42 * r, -0.22 * r, 0.11 * r, 0.07 * r); fillEl(g, 0.48 * r, -0.22 * r, 0.11 * r, 0.07 * r); }
        // a hard shine on the cap
        g.beginPath(); g.moveTo(-0.52 * r, -0.66 * r); g.quadraticCurveTo(-0.3 * r, -0.88 * r, 0.04 * r, -0.9 * r); S.outline(g, 0.05 * r, S.alpha(P.barkHi, 0.6));
        // the lantern: the whole tail, as glass
        if (dim) g.fillStyle = FF_DIM;
        else g.fillStyle = S.rgrad(g, 0, 0.44 * r, 0.1 * r, 1.0 * r, [[0, P.glow], [0.5, FF_LAMP], [1, S.mix(FF_LAMP, P.glowShade, 0.6)]]);
        g.fill(lamp);
        g.beginPath();
        g.moveTo(-1.1 * r, 0.19 * r); g.quadraticCurveTo(0, 0.52 * r, 1.1 * r, 0.19 * r);
        g.moveTo(-1.1 * r, 0.5 * r); g.quadraticCurveTo(0, 0.84 * r, 1.1 * r, 0.5 * r);
        S.outline(g, C.thin, dim ? S.alpha(P.barkShade, 0.7) : S.alpha(P.glowShade, 0.9));
        g.fillStyle = S.alpha(dim ? P.barkHi : P.glowHi, dim ? 0.3 : 0.6);                                                               // each segment's lit upper edge
        g.beginPath(); g.moveTo(-1.1 * r, -0.2 * r); g.quadraticCurveTo(0, 0.04 * r, 1.1 * r, -0.2 * r); g.lineTo(1.1 * r, -0.12 * r); g.quadraticCurveTo(0, 0.12 * r, -1.1 * r, -0.12 * r); g.closePath(); g.fill();
        if (dim) { g.fillStyle = P.ember; fillEl(g, 0.0, 0.5 * r, 0.085 * r, 0.075 * r); g.fillStyle = P.spark; fillEl(g, -0.015 * r, 0.485 * r, 0.035 * r, 0.03 * r); }   // one ember left
        // where the cap meets the glass: its edge only
        g.beginPath(); g.moveTo(-1.1 * r, -0.2 * r); g.quadraticCurveTo(0, 0.04 * r, 1.1 * r, -0.2 * r);
        S.outline(g, C.thin, P.ink);
      }, dim ? 0.2 : 0.45, lamp);
      // two little dark hands at the collar; up for a cheer
      pair(function (sg) {
        if (pose === 1) part(c, el(sg * 0.98 * r, -0.2 * r, 0.11 * r, 0.09 * r), FF_HEAD, r * 0.1, { core: 0.3, flat: true });
      });
    },
    face: function (g, r, e, t) {
      var st = e.st, jx = e.jx, jy = e.jy, EY = -0.42, w = 0.11 * r, h = 0.15 * r, W = 0.15 * r, H = 0.18 * r, i;
      var lx = e.lx * 0.04 * r, ly = e.ly * 0.035 * r;
      for (i = 0; i < 2; i++) {
        var sg = i ? 1 : -1, x = (sg * 0.27 + 0.03) * r + jx, y = EY * r + jy, by = y - 0.24 * r;
        switch (st) {
          case 'aim': bead(g, x + lx, y + ly, w, h, { lid: 0.18 + 0.22 * e.pull, slant: -sg * (0.3 + 0.3 * e.pull) }); break;
          case 'fly': bead(g, x + lx, y + ly, w * 1.12, h * 1.1, { big: 1 }); brow(g, x, by + 0.02 * r, 0.09 * r, -0.25, sg, C.thin); break;
          case 'ability': {                                         // dazzled by its own flash: eyes blank and blazing, a star in each
            var eye = el(x, y, W, H); g.fillStyle = P.glowHi; g.fill(eye); S.outline(g, C.thin, P.ink, eye);
            var star = new Path2D(); S.star(star, x, y, H * 0.7, { n: 4, inner: 0.3, rot: t * 3, round: 0.05 });
            g.fillStyle = P.white; g.fill(star);
            break;
          }
          case 'hit': paleEye(g, x, y, W * (i ? 0.8 : 1.05), H * (i ? 0.8 : 1.05), FF_EYE, { noGlint: 1, pw: 0.045 * r, ph: 0.045 * r, px: Math.cos(t * 8 * sg) * W * 0.4, py: Math.sin(t * 8 * sg) * H * 0.4 }); break;
          case 'spent': bead(g, x + lx * 0.3, y + 0.04 * r, w * 0.95, h * 0.9, { lid: 0.52, slant: sg * 0.3, noGlint: 1 }); brow(g, x, by + 0.07 * r, 0.1 * r, -0.9, sg, C.fw * 0.8); break;
          case 'cheer': arcEye(g, x, y, w * 1.3, h * 0.9, -1, C.fw); break;
          default:
            if (e.blink > 0.75) arcEye(g, x, y, w * 1.2, h * 0.5, 1, C.fw);
            else bead(g, x + lx, y + ly, w, h * (1 - 0.5 * e.blink));
        }
      }
      var mx = 0.03 * r + jx, my = -0.17 * r + jy, lw = Math.max(C.thin, C.fw * 0.75);
      switch (st) {
        case 'aim': curve(g, mx - 0.09 * r, my + 0.01 * r, mx, my + 0.03 * r, mx + 0.09 * r, my - 0.01 * r, lw); break;
        case 'fly': case 'ability': case 'cheer': mouthOpen(g, mx, my - 0.04 * r, 0.1 * r, (st === 'fly' ? 0.11 : 0.14) * r); break;
        case 'hit': g.beginPath(); g.moveTo(mx - 0.11 * r, my + 0.02 * r); g.lineTo(mx - 0.04 * r, my - 0.03 * r); g.lineTo(mx + 0.03 * r, my + 0.03 * r); g.lineTo(mx + 0.1 * r, my - 0.02 * r); S.outline(g, lw, P.ink); break;
        case 'spent': curve(g, mx - 0.08 * r, my + 0.05 * r, mx, my - 0.01 * r, mx + 0.08 * r, my + 0.05 * r, lw); break;
        default: curve(g, mx - 0.09 * r, my - 0.03 * r, mx, my + 0.06 * r, mx + 0.09 * r, my - 0.03 * r, lw);
      }
    }
  };

  /* ------------------------------------------------------------------ acorn -------------------------------------- */

  function acornSprite(c, r) {
    var nut = sp(r, [[0, 1.0], [0.42, 0.72], [0.76, 0.1], [0.7, -0.36], [0, -0.5], [-0.7, -0.36], [-0.76, 0.1], [-0.42, 0.72]], 0.5);
    part(c, nut, P.acorn, r);
    gloss(c, r * 0.8, 0.45);
    c.beginPath(); c.moveTo(0.02 * r, -0.92 * r); c.quadraticCurveTo(0.04 * r, -1.14 * r, 0.2 * r, -1.2 * r);
    rod(c, P.barkHi, Math.max(4, r * 0.3));
    var cap = sp(r, [[-0.88, -0.2], [-0.78, -0.62], [-0.38, -0.92], [0, -0.99], [0.38, -0.92], [0.78, -0.62], [0.88, -0.2], [0.4, -0.08], [0, -0.04], [-0.4, -0.08]], 0.45);
    part(c, cap, P.bark, r * 0.8, { core: 0.22, paint: function (g) {
      g.beginPath();
      for (var i = -3; i <= 3; i++) { g.moveTo((i * 0.3 - 0.36) * r, -1.0 * r); g.lineTo((i * 0.3 + 0.36) * r, 0); g.moveTo((i * 0.3 + 0.36) * r, -1.0 * r); g.lineTo((i * 0.3 - 0.36) * r, 0); }
      S.outline(g, C.hair, S.alpha(S.inkFor(P.bark), 0.75));
    } });
  }

  /* ------------------------------------------------------------------ FW.chars.draw ------------------------------ */

  function natural(kind) {
    var D = FW.data, d = D && ((D.heroes && D.heroes[kind]) || (D.tinkers && D.tinkers[kind]));
    if (d && d.r) return d.r * 64;
    return ((HERO[kind] && HERO[kind].nat) || (TINK[kind] && TINK[kind].nat) || 0.2) * 64;
  }
  chars.natural = natural;

  function shadowUnder(g, r, a) {
    g.save(); g.rotate(-C.ang); S.softShadow(g, 0, r * 0.98, r * 0.95, r * 0.2, 0.28 * a); g.restore();
  }

  chars.draw = function (g, kind, s) {
    s = s || {};
    var r = s.r || natural(kind), t = s.t || 0;
    if (!(r > 0)) return;
    begin(g, kind, r, s);
    try {
      var m = remember(s), seed = seedOf(s, m, HERO_KINDS.indexOf(kind));
      if (s.shadow) shadowUnder(g, r, s.shadow === true ? 1 : s.shadow);
      var vx = s.vx || 0, vy = s.vy || 0, speed = Math.hypot(vx, vy);
      g.save();
      if (kind === 'acorn') {
        g.rotate(-C.ang); S.stretchAlong(g, vx, vy, S.flightStretch(speed) * 0.6); g.rotate(C.ang);
        spr(g, 'nut', -1.0 * r, -1.3 * r, 1.0 * r, 1.15 * r, function (c) { acornSprite(c, r); });
        g.restore(); return;
      }
      var H = HERO[kind];
      if (!H) { g.restore(); return; }
      var lk = s.look || { x: 0.6, y: 0 }, ll = Math.hypot(lk.x || 0, lk.y || 0);
      var look = ll > 0.001 ? toLocal(lk.x / Math.max(1, ll), lk.y / Math.max(1, ll)) : { x: 0, y: 0 };
      var e = heroExpr(kind, s, m, seed, look), st = e.st, age = t - m.since;

      // ---- whole-body motion, in the world's axes (so "down" is down however the body has rolled)
      g.rotate(-C.ang);
      var breathe = 1 + 0.03 * Math.sin(TAU * 0.5 * t + seed * 2.1);
      if (st === 'aim') {
        var pe = S.ease.outQuad(e.pull);
        if (ll > 0.001) S.stretchAlong(g, lk.x, lk.y, -0.17 * pe); else S.squash(g, 1 - 0.16 * pe, r);
        S.squash(g, 1 + (breathe - 1) * 0.5, r);
      } else if (st === 'fly' || st === 'ability') {
        S.stretchAlong(g, vx, vy, S.flightStretch(speed));
        if (st === 'ability') { var pu = 1 + 0.035 * Math.sin(t * 34); g.scale(pu, pu); }
        if (age >= 0 && age < 0.5) { var pop = 1 + 0.16 * S.spring(age, 5, 9); g.scale(pop, pop); }
      } else if (st === 'hit') {
        var kq = age >= 0 && age < 2 ? 1 - 0.3 * S.spring(age, 4.5, 7) : 1 + 0.035 * Math.sin(t * 6.5);
        S.squash(g, kq, r);
        g.translate(0, r); g.rotate(0.07 * Math.sin(t * 4.3 + seed)); g.translate(0, -r);
      } else if (st === 'cheer') {
        var ph = (t * 2.2 + seed * 0.31) % 1, hop = Math.sin(PI * ph);
        g.translate(0, -0.16 * r * hop);
        S.squash(g, 0.86 + 0.26 * Math.pow(hop, 0.6), r);
      } else if (st === 'spent') {
        S.squash(g, (H.sag || 0.94) + (breathe - 1) * 0.7, r);
      } else {
        S.squash(g, breathe, r);
        if (age >= 0 && age < 0.6) S.squash(g, 1 - 0.14 * S.spring(age, 4.5, 7), r);
      }
      g.rotate(C.ang);

      // ---- the rig
      var B = H.box, air = st === 'fly' || st === 'ability';         // in the air a hero is curled up: the feet are tucked in
      C.feetK = air ? 0 : 1 - C.tuck;
      if (H.back) H.back(g, r, e, t, seed);
      spr(g, 'b' + e.pose + (air ? 'a' : ''), B[0] * r, B[1] * r, B[2] * r, B[3] * r, function (c) { H.body(c, r, e.pose); });
      H.face(g, r, e, t);
      if (H.front) H.front(g, r, e, t, s, m, seed);
      g.restore();
    } finally { end(); }
  };

  /* ================================================================== the Tinkers ================================ */
  /* Brass, riveted, angular, with ONE round thing each: the porthole, a copper ring (brass on the boss) with lit
     rivets round it and cyan glass inside. They differ in the ink test:
       tinker  a lantern: a tapered roof with a finial and a tall kinked antenna, one butterfly key
       helmet  a flat-topped verdigris dome with a wide brim, bolted on; a stub of an antenna
       big     wide and squat, ONE chimney stack, a big key on each side, a furnace mouth
       boss    tall, copper, a crown of three steaming pipes, a brow plate over a monocled eye, the 4.5 px line */

  var TINK = {};
  function rivetRow(c, r, x0, y0, x1, y1, n, size, col) {
    for (var i = 0; i < n; i++) { var k = n > 1 ? i / (n - 1) : 0.5; S.rivet(c, (x0 + (x1 - x0) * k) * r, (y0 + (y1 - y0) * k) * r, size * r, col); }
  }
  function seam(g, r, pts, col) {
    g.beginPath(); g.moveTo(pts[0][0] * r, pts[0][1] * r);
    for (var i = 1; i < pts.length; i++) g.lineTo(pts[i][0] * r, pts[i][1] * r);
    S.outline(g, C.thin * 0.8, S.alpha(S.inkFor(col), 0.6));
  }
  function band(g, r, y0, y1, col) {
    g.fillStyle = col; g.fillRect(-1.3 * r, y0 * r, 2.6 * r, (y1 - y0) * r);
    g.fillStyle = S.alpha(S.shade(col, -0.4), 0.6); g.fillRect(-1.3 * r, y1 * r - 0.03 * r, 2.6 * r, 0.03 * r);
    g.fillStyle = S.alpha(S.shade(col, 0.45), 0.7); g.fillRect(-1.3 * r, y0 * r, 2.6 * r, 0.03 * r);
  }
  /* A dent: a flat dark facet with a lit lower lip. */
  function dent(g, r, x, y, size, seed, col) {
    var rn = S.rand(seed), pts = [], n = 5, i;
    for (i = 0; i < n; i++) { var a = i / n * TAU + rn() * 0.5, d = size * (0.7 + rn() * 0.5); pts.push([x + Math.cos(a) * d, y + Math.sin(a) * d * 0.8]); }
    var p = rp(r, pts, 0.02);
    var L = S.light;
    g.fillStyle = S.shade(col, -0.3); g.fill(p);
    S.crescent(g, p, L.x * 2.2, L.y * 2.2, S.inkFor(col), 0.8);                 // the wall towards the light is in shadow
    S.crescent(g, p, -L.x * 1.5, -L.y * 1.5, S.shade(col, 0.6), 0.95);         // the far lip catches it
  }
  function scratches(g, r, x, y, seed, col) {
    var rn = S.rand(seed);
    g.beginPath();
    for (var i = 0; i < 3; i++) { var sx = x + (rn() - 0.5) * 0.2, sy = y + i * 0.07; g.moveTo(sx * r, sy * r); g.lineTo((sx + 0.2 + rn() * 0.1) * r, (sy - 0.1) * r); }
    S.outline(g, C.hair, S.alpha(S.shade(col, 0.5), 0.8));
  }
  function seamRaw(g, r, pts) { g.beginPath(); g.moveTo(pts[0][0] * r, pts[0][1] * r); for (var i = 1; i < pts.length; i++) g.lineTo(pts[i][0] * r, pts[i][1] * r); }
  function bodyCrack(g, r, pts, col) {
    g.save(); g.translate(1.1, 1.3); seamRaw(g, r, pts); S.outline(g, C.hair, S.alpha(S.shade(col, 0.55), 0.9)); g.restore();
    seamRaw(g, r, pts); S.outline(g, C.thin, P.ink);
  }
  /* A hole torn in the casing with a cog showing through. */
  function hole(g, r, x, y, size, seed) {
    var rn = S.rand(seed), pts = [], n = 7, i;
    for (i = 0; i < n; i++) { var a = i / n * TAU, d = size * (0.65 + rn() * 0.6); pts.push([x + Math.cos(a) * d, y + Math.sin(a) * d]); }
    var p = rp(r, pts, 0.012);
    g.fillStyle = S.mix(P.ink, P.ironShade, 0.35); g.fill(p);
    g.save(); g.clip(p);
    var cog = new Path2D(); S.gear(cog, (x + size * 0.25) * r, (y + size * 0.3) * r, size * 0.85 * r, 7, 0.3, 0.4);
    g.fillStyle = P.iron; g.fill(cog); S.outline(g, C.hair, P.ink, cog);
    g.fillStyle = P.ink; fillEl(g, (x + size * 0.25) * r, (y + size * 0.3) * r, size * 0.2 * r, size * 0.2 * r);
    g.restore();
    S.outline(g, C.thin, P.ink, p);
  }
  function soot(g, r, x, y, size) {
    g.fillStyle = S.alpha(P.shadow, 0.28);
    g.fill(S.path(function (p) { S.blob(p, x * r, y * r, size * r, size * 0.8 * r, { seed: 5, wobble: 0.25, n: 8 }); }));
  }
  /* Damage painted into the casing: every stage keeps the marks of the one before. */
  function damagePaint(g, r, T, stage) {
    var col = T.col, D = T.dmg;
    if (stage >= 1) { dent(g, r, D.d1[0], D.d1[1], 0.2, 11, col); dent(g, r, D.d1[0] + 0.1, D.d1[1] - 0.3, 0.1, 13, col); scratches(g, r, D.sc[0], D.sc[1], 4, col); }
    if (stage >= 2) { soot(g, r, D.crack[0][0], D.crack[0][1], 0.3); dent(g, r, D.d2[0], D.d2[1], 0.17, 23, col); bodyCrack(g, r, D.crack, col); }
    if (stage >= 3) { soot(g, r, D.hole[0], D.hole[1], 0.3); hole(g, r, D.hole[0], D.hole[1], 0.17, 31); scratches(g, r, -D.sc[0] * 0.6, D.sc[1] + 0.5, 9, col); }
  }
  /* The hard slanted streaks of polished metal, across the lit shoulder. */
  function streaks(c, body, r) {
    var L = S.light;
    c.save(); c.clip(body);
    c.translate(L.x * 0.62 * r, L.y * 0.62 * r); c.rotate(Math.atan2(L.y, L.x) + PI / 2 - 0.3);
    c.fillStyle = P.light;
    c.globalAlpha = 0.55; c.beginPath(); c.moveTo(-0.7 * r, -0.07 * r); c.lineTo(0.6 * r, -0.07 * r); c.lineTo(0.66 * r, 0.06 * r); c.lineTo(-0.64 * r, 0.06 * r); c.closePath(); c.fill();
    c.globalAlpha = 0.3; c.beginPath(); c.moveTo(-0.6 * r, 0.14 * r); c.lineTo(0.7 * r, 0.14 * r); c.lineTo(0.72 * r, 0.19 * r); c.lineTo(-0.58 * r, 0.19 * r); c.closePath(); c.fill();
    c.restore();
  }
  /* A pipe or chimney: a shaft with a flared collar on top. x centre, y0 foot, y1 top, w half-width; all in r. */
  function pipe(c, r, x, y0, y1, w, col, capCol, lw) {
    part(c, rp(r, [[x - w, y0], [x - w, y1 + 0.08], [x + w, y1 + 0.08], [x + w, y0]], 0.02), col, r * w * 1.6, { core: 0.34, w: lw, paint: function (g) {
      g.fillStyle = S.alpha(S.shade(col, 0.5), 0.55); g.fillRect((x - w * 0.62) * r, (y1 - 0.1) * r, w * 0.34 * r, (y0 - y1 + 0.2) * r);
    } });
    part(c, rp(r, [[x - w - 0.055, y1], [x + w + 0.055, y1], [x + w + 0.02, y1 + 0.13], [x - w - 0.02, y1 + 0.13]], 0.025), capCol, r * 0.09, { core: 0.34, w: lw });
    c.fillStyle = S.mix(P.ink, P.ironShade, 0.3); c.fillRect((x - w * 0.7) * r, (y1 - 0.012) * r, w * 1.4 * r, 0.04 * r);
  }

  /* The plain Tinker must read as a riveted LANTERN even at 25 px, not as a yellow ball with an eye: a tall pointed
     copper cap with a verdigris eave, a dark skirt under a copper belt, and a big copper key standing well out. */
  var TK_BODY = S.mix(P.brass, P.brassShade, 0.16), TK_SKIRT = S.mix(P.brass, P.brassShade, 0.78);
  TINK.tinker = {
    nat: 0.36, col: TK_BODY, ring: P.copper, lw: 3, foot: 0.5, eye: [0.02, 0.04, 0.42], mouth: [0.02, 0.73, 0.4, 0.08],
    ant: [0.0, -1.42, 0.2, 0.19], keys: [[1, 0.8, 0.2, 1.36]], steams: [[-0.56, -0.8]], spark: [0.6, -0.36],
    box: [-1.2, -1.6, 1.2, 1.16], ext: [-0.97, -1.92, 1.72, 1.13],
    poly: [[-0.36, -0.9], [0.36, -0.9], [0.54, -0.66], [0.9, 0.5], [0.64, 0.9], [-0.64, 0.9], [-0.9, 0.5], [-0.54, -0.66]],
    dmg: { d1: [-0.66, 0.34], sc: [-0.5, 0.56], d2: [0.7, 0.36], crack: [[0.5, -0.52], [0.6, -0.36], [0.5, -0.26], [0.7, -0.12], [0.8, 0.1]], hole: [-0.68, 0.7] },
    paint: function (g, r) {
      band(g, r, 0.56, 1.0, TK_SKIRT);                               // the dark skirt
      band(g, r, 0.47, 0.57, P.copper);                              // the belt
      seam(g, r, [[-0.58, -0.44], [-0.8, 0.44]], P.brass); seam(g, r, [[0.6, -0.44], [0.82, 0.44]], P.brass);
    },
    trim: function (c, r) {
      rivetRow(c, r, -0.74, 0.52, -0.52, 0.52, 2, 0.045, P.copperHi); rivetRow(c, r, 0.56, 0.52, 0.78, 0.52, 2, 0.045, P.copperHi);
    },
    over: function (c, r, stage) {                                 // the lantern's cap: a tall faceted roof with wide eaves, and the finial the antenna stands in
      c.save();
      if (stage >= 3) { c.translate(0.5 * r, -0.56 * r); c.rotate(0.12); c.translate(-0.5 * r, 0.56 * r); }
      var ROOF = P.copper;
      var roof = rp(r, [[-0.86, -0.6], [-0.17, -1.27], [0.17, -1.27], [0.86, -0.6], [0.76, -0.43], [-0.76, -0.43]], [0.03, 0.05, 0.05, 0.03, 0.03, 0.03]);
      part(c, roof, ROOF, r * 0.7, { core: 0.2, w: 3, paint: function (g) {
        g.fillStyle = S.alpha(P.copperHi, 0.55); g.fill(rp(r, [[-0.88, -0.6], [-0.17, -1.29], [-0.04, -1.29], [-0.36, -0.6]], 0));     // the lit facet
        g.fillStyle = S.alpha(P.copperShade, 0.4); g.fill(rp(r, [[0.88, -0.6], [0.17, -1.29], [0.06, -1.29], [0.38, -0.6]], 0));       // the facet in shade
        seam(g, r, [[-0.04, -1.27], [-0.36, -0.6]], ROOF); seam(g, r, [[0.06, -1.27], [0.38, -0.6]], ROOF);
        band(g, r, -0.62, -0.43, P.verdigris);                        // the eave: the one cool accent
        if (stage >= 1) dent(g, r, 0.42, -0.8, 0.1, 41, ROOF);
      } });
      rivetRow(c, r, -0.62, -0.525, 0.62, -0.525, 5, 0.045, P.verdigrisHi);
      part(c, rp(r, [[-0.11, -1.43], [0.11, -1.43], [0.17, -1.23], [-0.17, -1.23]], 0.03), P.verdigris, r * 0.12, { core: 0.3, w: 3 });
      c.restore();
    }
  };

  TINK.helmet = {
    nat: 0.38, col: P.brass, ring: P.copper, lw: 3, foot: 0.5, eye: [0.02, 0.07, 0.45], mouth: [0.02, 0.72, 0.38, 0.075],
    ant: [-0.34, -1.04, 0.12, 0.13], keys: [[1, 0.88, 0.26, 1]], steams: [[0.6, -0.5]], spark: [0.74, 0.3],
    box: [-1.2, -1.3, 1.2, 1.16], ext: [-1.17, -1.42, 1.61, 1.19],
    poly: [[-0.56, -0.7], [0.56, -0.7], [0.84, -0.5], [0.9, 0.5], [0.62, 0.9], [-0.62, 0.9], [-0.9, 0.5], [-0.84, -0.5]],
    dmg: { d1: [-0.72, 0.3], sc: [-0.76, -0.16], d2: [0.74, 0.66], crack: [[0.92, 0.0], [0.74, 0.1], [0.8, 0.26], [0.66, 0.34]], hole: [-0.7, 0.72] },
    paint: function (g, r) {
      band(g, r, 0.5, 0.6, P.copper);
      seam(g, r, [[-0.9, 0.66], [-0.46, 0.66]], P.brass); seam(g, r, [[0.5, 0.66], [0.9, 0.66]], P.brass);
    },
    trim: function (c, r) { rivetRow(c, r, -0.74, 0.55, -0.56, 0.55, 2, 0.04, P.copperHi); rivetRow(c, r, 0.6, 0.55, 0.78, 0.55, 2, 0.04, P.copperHi); },
    over: function (c, r, stage) {                                 // the helmet: a faceted verdigris dome bolted on top
      c.save();
      if (stage >= 3) { c.translate(0, -0.5 * r); c.rotate(0.16); c.translate(0.05 * r, 0.52 * r); }
      else if (stage >= 2) { c.translate(0, -0.5 * r); c.rotate(0.06); c.translate(0, 0.5 * r); }
      var dome = rp(r, [[-0.97, -0.42], [-0.92, -0.78], [-0.54, -1.07], [0.54, -1.07], [0.92, -0.78], [0.97, -0.42]], [0.03, 0.06, 0.07, 0.07, 0.06, 0.03]);
      part(c, dome, P.verdigris, r * 0.8, { core: 0.2, w: 3, paint: function (g) {
        g.fillStyle = S.alpha(P.verdigrisHi, 0.5); g.fill(rp(r, [[-1.0, -0.4], [-0.95, -0.8], [-0.54, -1.1], [-0.3, -1.1], [-0.46, -0.4]], 0));
        g.fillStyle = S.alpha(P.verdigrisShade, 0.45); g.fill(rp(r, [[1.0, -0.4], [0.95, -0.8], [0.54, -1.1], [0.3, -1.1], [0.46, -0.4]], 0));
        g.fillStyle = S.shade(P.verdigris, -0.16); g.fillRect(-0.1 * r, -1.1 * r, 0.2 * r, 0.8 * r);
        seam(g, r, [[-0.1, -1.1], [-0.1, -0.4]], P.verdigris); seam(g, r, [[0.1, -1.1], [0.1, -0.4]], P.verdigris);
        seam(g, r, [[-0.3, -1.1], [-0.46, -0.4]], P.verdigris); seam(g, r, [[0.3, -1.1], [0.46, -0.4]], P.verdigris);
        if (stage >= 1) dent(g, r, -0.62, -0.74, 0.13, 41, P.verdigris);
        if (stage >= 2) bodyCrack(g, r, [[0.4, -1.08], [0.5, -0.88], [0.42, -0.76], [0.62, -0.62], [0.58, -0.46]], P.verdigris);
        if (stage >= 3) dent(g, r, 0.24, -0.62, 0.11, 47, P.verdigris);
      } });
      rimLight(c, dome, 3); S.outline(c, 3, P.ink, dome);
      rivetRow(c, r, 0, -0.95, 0, -0.62, 3, 0.045, P.verdigrisHi);
      var brim = rp(r, [[-1.07, -0.5], [1.07, -0.5], [1.0, -0.33], [-1.0, -0.33]], 0.04);
      part(c, brim, S.shade(P.verdigris, -0.12), r * 0.14, { core: 0.35, w: 3 });
      rivetRow(c, r, -0.84, -0.415, 0.84, -0.415, 7, 0.04, P.verdigrisHi);
      c.restore();
    }
  };

  TINK.big = {
    nat: 0.52, col: S.mix(P.brass, P.copper, 0.22), ring: P.copper, lw: 3, foot: 0.56, eye: [0.02, -0.12, 0.45], mouth: [0.02, 0.67, 0.56, 0.09], fire: true,
    ant: null, keys: [[1, 0.98, 0.06, 1.1], [-1, 0.98, 0.06, 1.1]], steams: [[0, -1.3]], steamAlways: true, spark: [0.78, -0.3],
    box: [-1.2, -1.42, 1.2, 1.16], ext: [-1.75, -1.34, 1.75, 1.21],
    poly: [[-0.66, -0.78], [0.66, -0.78], [0.98, -0.42], [1.0, 0.46], [0.78, 0.88], [-0.78, 0.88], [-1.0, 0.46], [-0.98, -0.42]],
    dmg: { d1: [-0.78, 0.16], sc: [0.56, -0.5], d2: [0.8, 0.2], crack: [[0.99, -0.32], [0.82, -0.22], [0.88, -0.04], [0.72, 0.06]], hole: [-0.84, 0.66] },
    behind: function (c, r, stage) {                                // the one stack
      c.save();
      if (stage >= 3) { c.translate(0, -0.78 * r); c.rotate(-0.18); c.translate(0, 0.78 * r); }
      pipe(c, r, 0, -0.7, -1.26, 0.17, P.iron, P.verdigris, 3);
      c.restore();
    },
    paint: function (g, r) {
      band(g, r, -0.68, -0.56, P.copper);
      band(g, r, 0.4, 0.5, P.copper);
      seam(g, r, [[-0.62, -0.56], [-0.62, 0.4]], P.brass); seam(g, r, [[0.66, -0.56], [0.66, 0.4]], P.brass);
    },
    trim: function (c, r) {
      rivetRow(c, r, -0.8, -0.62, 0.8, -0.62, 7, 0.04, P.copperHi);
      rivetRow(c, r, -0.8, -0.36, -0.8, 0.26, 3, 0.036); rivetRow(c, r, 0.82, -0.36, 0.82, 0.26, 3, 0.036);
    }
  };

  TINK.boss = {
    nat: 0.72, col: P.copper, ring: P.brass, lw: 4.5, foot: 0.46, eye: [0.03, -0.3, 0.43], mouth: [0.03, 0.58, 0.44, 0.085], bars: 6,
    ant: null, keys: [[1, 0.8, 0.34, 0.9]], steams: [[0, -1.8], [-0.44, -1.5], [0.44, -1.5]], steamAlways: true, spark: [-0.74, 0.02],
    box: [-1.42, -1.9, 1.42, 1.16], ext: [-1.33, -1.8, 1.43, 1.1],
    poly: [[-0.52, -1.0], [0.52, -1.0], [0.9, -0.72], [0.9, 0.0], [0.68, 0.9], [-0.68, 0.9], [-0.9, 0.0], [-0.9, -0.72]],
    dmg: { d1: [-0.66, 0.4], sc: [0.5, 0.0], d2: [0.66, 0.34], crack: [[-0.9, -0.1], [-0.72, -0.02], [-0.78, 0.14], [-0.6, 0.22]], hole: [-0.6, 0.72] },
    behind: function (c, r, stage) {                                // the crown: three tall steaming pipes
      c.save();
      if (stage >= 2) { c.translate(-0.44 * r, -0.98 * r); c.rotate(-0.3); c.translate(0.44 * r, 0.98 * r); }
      pipe(c, r, -0.44, -0.94, -1.46, 0.15, P.iron, P.brass, 4.5);
      c.restore();
      c.save();
      if (stage >= 3) { c.translate(0.44 * r, -0.98 * r); c.rotate(0.22); c.translate(-0.44 * r, 0.98 * r); }
      pipe(c, r, 0.44, -0.94, -1.46, 0.15, P.iron, P.brass, 4.5);
      c.restore();
      pipe(c, r, 0, -0.94, -1.74, 0.19, P.brass, P.verdigris, 4.5);
    },
    paint: function (g, r) {
      band(g, r, -0.92, -0.8, P.brass);                              // the band the crown stands on
      // a brass breastplate
      g.fillStyle = P.brass; g.fill(rp(r, [[-0.54, 0.28], [0.6, 0.28], [0.68, 1.0], [-0.62, 1.0]], 0.05));
      seam(g, r, [[-0.54, 1.0], [-0.54, 0.28], [0.6, 0.28], [0.6, 1.0]], P.copper);
      g.fillStyle = S.alpha(P.brassHi, 0.5); g.fillRect(-0.54 * r, 0.28 * r, 1.14 * r, 0.035 * r);
    },
    trim: function (c, r) {
      rivetRow(c, r, -0.4, -0.86, 0.46, -0.86, 4, 0.034, P.brassHi);
      rivetRow(c, r, -0.46, 0.36, -0.46, 0.8, 3, 0.032, P.brassHi); rivetRow(c, r, 0.52, 0.36, 0.52, 0.8, 3, 0.032, P.brassHi);
    },
    over: function (c, r, stage) {
      var E = TINK.boss.eye;
      // the pauldrons: a heavy brass plate bolted over each shoulder, standing out past the casing (the boss alone has them)
      pair(function (sg) {
        c.save();
        if (stage >= 3 && sg < 0) { c.translate(-0.9 * r, -0.6 * r); c.rotate(-0.22); c.translate(0.9 * r, 0.6 * r); }
        var pl = rp(r, [[sg * 0.62, -0.9], [sg * 1.08, -0.82], [sg * 1.3, -0.5], [sg * 1.22, -0.2], [sg * 0.74, -0.2]], [0.04, 0.06, 0.05, 0.04, 0.04]);
        part(c, pl, P.brass, r * 0.4, { core: 0.2, w: 4.5, paint: function (g) {
          g.fillStyle = S.alpha(P.brassHi, 0.55); g.fill(rp(r, [[sg * 0.62, -0.92], [sg * 1.1, -0.84], [sg * 1.04, -0.7], [sg * 0.66, -0.76]], 0));
          seam(g, r, [[sg * 0.66, -0.76], [sg * 1.04, -0.7], [sg * 1.2, -0.48]], P.brass);
        } });
        S.rivet(c, sg * 0.82 * r, -0.34 * r, 0.04 * r, P.brassHi); S.rivet(c, sg * 1.08 * r, -0.34 * r, 0.04 * r, P.brassHi);
        c.restore();
      });
      // the monocle chain, from the ring down to a stud on the breastplate
      var a0 = 0.6, x0 = (E[0] + Math.cos(a0) * E[2]) * r, y0 = (E[1] + Math.sin(a0) * E[2]) * r;
      c.save(); c.setLineDash([0.03 * r, 0.075 * r]);
      c.beginPath(); c.moveTo(x0, y0);
      if (stage >= 3) c.quadraticCurveTo(x0 + 0.06 * r, y0 + 0.2 * r, x0 + 0.02 * r, y0 + 0.4 * r);
      else c.quadraticCurveTo(0.56 * r, 0.42 * r, 0.42 * r, 0.44 * r);
      S.outline(c, Math.max(4, r * 0.095), P.ink); S.outline(c, Math.max(4, r * 0.095) - 2.4, P.brassHi);
      c.restore();
      if (stage < 3) S.rivet(c, 0.42 * r, 0.44 * r, 0.045 * r, P.brassHi);
      // the brow: a heavy iron plate bolted over the top of the eye, at a slant
      c.save();
      if (stage >= 2) { c.translate(0.5 * r, -0.7 * r); c.rotate(0.14); c.translate(-0.5 * r, 0.7 * r); }
      var browP = rp(r, [[-0.6, -0.66], [0.56, -0.82], [0.62, -0.64], [-0.54, -0.46]], 0.035);
      part(c, browP, P.iron, r * 0.14, { core: 0.3, w: 3 });
      S.rivet(c, -0.42 * r, -0.58 * r, 0.034 * r, P.ironHi); S.rivet(c, 0.46 * r, -0.72 * r, 0.034 * r, P.ironHi);
      c.restore();
    }
  };

  function tinkerStatic(c, r, kind, stage) {
    var T = TINK[kind], col = T.col, E = T.eye, i;
    pair(function (sg) {
      var x = sg * T.foot;
      part(c, rp(r, [[x - 0.21, 0.8], [x + 0.21, 0.8], [x + 0.29, 1.04], [x - 0.29, 1.04]], 0.04), P.iron, r * 0.22, { core: 0.3, w: T.lw, paint: function (g) {
        g.fillStyle = S.alpha(P.ironHi, 0.7); g.fillRect((x - 0.22) * r, 0.9 * r, 0.44 * r, 0.035 * r);
      } });
    });
    if (T.behind) T.behind(c, r, stage);
    var body = rp(r, T.poly, 0.07);
    S.lit(c, body, col, { r: r, outline: false, core: 0.22, bounceColour: C.rim, paint: function (g) { T.paint(g, r, stage); damagePaint(g, r, T, stage); } });
    streaks(c, body, r);
    rimLight(c, body, T.lw);
    S.outline(c, T.lw, P.ink, body);
    T.trim(c, r, stage);
    // the porthole ring: the one round thing. Copper (brass on the boss), a thin line, lit rivets round it
    S.ball(c, E[0] * r, E[1] * r, E[2] * r, T.ring, { gloss: 0, core: 0.24, w: C.thin, ink: S.mix(S.inkFor(T.ring), P.ink, 0.4), bounceColour: C.rim });
    var n = 6, rk = (1 + GLASS) / 2;
    for (i = 0; i < n; i++) {
      if (stage >= 2 && i === 1) continue;                         // a rivet has gone
      var a = PI / 6 + i * TAU / n;
      S.rivet(c, (E[0] + Math.cos(a) * E[2] * rk) * r, (E[1] + Math.sin(a) * E[2] * rk) * r, Math.max(1.3, 0.05 * r), S.shade(T.ring, 0.62));
    }
    if (T.over) T.over(c, r, stage);
  }
  var GLASS = 0.63;                                                // the glass, as a fraction of the ring's radius

  /* The live porthole: glass, pupil, shutter lids, cracks. */
  function tinkerEye(g, r, T, x, t, stage) {
    var E = T.eye, ex = E[0] * r, ey = E[1] * r, R = E[2] * r * GLASS * (x.wide || 1), L = S.light;
    var hi = P.portholeHi, base = P.porthole, sh = P.portholeShade;
    if (x.dead) { hi = S.mix(P.portholeShade, P.iron, 0.5); base = S.mix(P.portholeShade, P.ink, 0.45); sh = S.mix(P.portholeShade, P.ink, 0.7); }
    else if (x.ember > 0.3) { hi = P.spark; base = S.mix(P.ember, P.spark, 0.25 * (1 - x.ember)); sh = S.mix(P.ember, P.berryShade, 0.55); }   // ember, never a mix with the cyan
    // the glass and the ring's shadow into it never change shape: one sprite per colour
    var eq = x.ember > 0.3 ? Math.round(x.ember * 3) : 0;
    if (eq) base = S.mix(P.ember, P.spark, 0.25 * (1 - eq / 3));
    spr(g, 'gl' + (x.dead ? 'D' : eq ? 'E' + eq : 'N') + (x.wide > 1 ? 'w' : ''), ex - R, ey - R, ex + R, ey + R, function (c) {
      c.fillStyle = S.rgrad(c, ex, ey, 0, R, [[0, hi], [0.5, base], [1, sh]], ex + L.x * R * 0.25, ey + L.y * R * 0.25);
      c.beginPath(); c.arc(ex, ey, R, 0, TAU); c.fill();
      c.save(); c.clip();
      c.fillStyle = S.alpha(P.shadow, 0.35);
      c.beginPath(); c.rect(ex - R * 2, ey - R * 2, R * 4, R * 4); c.arc(ex - L.x * R * 0.17, ey - L.y * R * 0.17, R, 0, TAU); c.fill('evenodd');
      c.restore();
    });
    g.save(); g.beginPath(); g.arc(ex, ey, R, 0, TAU); g.clip();
    var px = ex + x.px * R * 0.4, py = ey + x.py * R * 0.4, pr = R * 0.42 * x.pupil;
    if (!x.dead && !x.happy) {
      g.beginPath(); g.arc(px, py, pr * 1.42, 0, TAU); S.outline(g, Math.max(1.25, R * 0.09), S.alpha(sh, 0.75));
      g.fillStyle = P.ink; g.beginPath(); g.arc(px, py, pr, 0, TAU); g.fill();
      S.glint(g, px - pr * 0.36, py - pr * 0.42, pr * 0.3);
    }
    var lidCol = S.shade(T.col, 0.08), lidInk = Math.max(C.thin, R * 0.12);
    if (x.happy) {                                                 // laughing: the lower shutter rises in an arch, and the glass is ONE bright upturned crescent
      var hy = ey - R * 0.16, dip = R * 0.7;
      var arcTo = function (off) { g.moveTo(ex - R * 1.25, hy + dip + off); g.quadraticCurveTo(ex, hy - dip + off, ex + R * 1.25, hy + dip + off); };
      g.fillStyle = S.alpha(P.portholeHi, 0.5); g.fillRect(ex - R, ey - R, R * 2, R * 2);                                    // the crescent burns brighter
      g.beginPath(); arcTo(0); g.lineTo(ex + R * 1.25, ey + R * 1.3); g.lineTo(ex - R * 1.25, ey + R * 1.3); g.closePath();
      g.fillStyle = lidCol; g.fill();
      g.beginPath(); arcTo(R * 0.22); S.outline(g, R * 0.14, S.alpha(S.shade(lidCol, 0.6), 0.9));                            // the lit lip of the plate
      g.beginPath(); arcTo(0); S.outline(g, lidInk, P.ink);
    }
    if (x.lid > 0.01) {                                            // the upper shutter
      var yl = ey - R + 2 * R * (x.lid - x.slant), yr = ey - R + 2 * R * (x.lid + x.slant);
      g.beginPath(); g.moveTo(ex - R * 1.1, yl); g.lineTo(ex + R * 1.1, yr); g.lineTo(ex + R * 1.1, ey - R * 1.2); g.lineTo(ex - R * 1.1, ey - R * 1.2); g.closePath();
      g.fillStyle = lidCol; g.fill();
      g.fillStyle = S.alpha(S.shade(lidCol, 0.5), 0.6);
      g.beginPath(); g.moveTo(ex - R * 1.1, yl - R * 0.34); g.lineTo(ex + R * 1.1, yr - R * 0.34); g.lineTo(ex + R * 1.1, yr - R * 0.22); g.lineTo(ex - R * 1.1, yl - R * 0.22); g.closePath(); g.fill();
      g.beginPath(); g.moveTo(ex - R * 1.1, yl); g.lineTo(ex + R * 1.1, yr); S.outline(g, lidInk, P.ink);
    }
    if (stage === 1 && !x.dead) {                                  // first knock: a chip at the rim
      for (var cp = 0; cp < 2; cp++) {
        g.save(); if (cp === 0) g.translate(0.9, 1.1);
        g.beginPath(); g.moveTo(ex + R * 0.95, ey - R * 0.3); g.lineTo(ex + R * 0.5, ey - R * 0.42); g.lineTo(ex + R * 0.38, ey - R * 0.12); g.moveTo(ex + R * 0.5, ey - R * 0.42); g.lineTo(ex + R * 0.3, ey - R * 0.66);
        S.outline(g, Math.max(1.25, R * 0.07), cp === 0 ? S.alpha(P.portholeShade, 0.85) : P.glassHi);
        g.restore();
      }
    }
    if (stage >= 2 && !x.dead) {                                   // cracked glass: white lines with a darker twin
      var rn = S.rand(77), n = stage >= 3 ? 6 : 3, i, cx0 = ex + R * 0.3, cy0 = ey - R * 0.25;
      for (var pass = 0; pass < 2; pass++) {
        rn = S.rand(77);
        g.save(); if (pass === 0) g.translate(0.9, 1.1);
        g.beginPath();
        for (i = 0; i < n; i++) {
          var a = i / n * TAU + rn() * 0.7, len = R * (stage >= 3 ? 1.5 : 0.6 + rn() * 0.9), bend = (rn() - 0.5) * 0.5;
          g.moveTo(cx0, cy0); g.lineTo(cx0 + Math.cos(a) * len * 0.5, cy0 + Math.sin(a) * len * 0.5); g.lineTo(cx0 + Math.cos(a + bend) * len, cy0 + Math.sin(a + bend) * len);
        }
        if (stage >= 3) { for (i = 0; i <= n; i++) { var b = i / n * TAU + 0.3; g[i ? 'lineTo' : 'moveTo'](cx0 + Math.cos(b) * R * 0.45, cy0 + Math.sin(b) * R * 0.45); } }
        S.outline(g, Math.max(1.25, R * 0.07), pass === 0 ? S.alpha(P.portholeShade, 0.85) : P.glassHi);
        g.restore();
      }
    }
    if (x.dead) {                                                  // lights out
      g.beginPath(); g.moveTo(ex - R * 0.42, ey - R * 0.42); g.lineTo(ex + R * 0.42, ey + R * 0.42); g.moveTo(ex + R * 0.42, ey - R * 0.42); g.lineTo(ex - R * 0.42, ey + R * 0.42);
      S.outline(g, Math.max(3.4, R * 0.36), P.ink); S.outline(g, Math.max(1.4, R * 0.15), P.portholeHi);
    }
    g.restore();
    g.beginPath(); g.arc(ex, ey, R, 0, TAU); S.outline(g, C.thin, P.ink);
    if (!x.dead) {
      S.gloss(g, ex + L.x * R * 0.52, ey + L.y * R * 0.52, R * 0.3, R * 0.11, Math.atan2(L.y, L.x) + PI / 2, 0.9);
      if (!x.happy) S.glint(g, ex + L.x * R * 0.2 + R * 0.34, ey + L.y * R * 0.2 - R * 0.1, Math.max(0.8, R * 0.06), 0.9);
      if (x.ember > 0.3) glowSpr(g, ex, ey, R * 2.0, P.ember, 0.3 + 0.25 * x.ember);
    }
  }

  /* The grille mouth, in six moods. It is wide (about 0.8 r) so that it can act at phone size. */
  function tinkerMouth(g, r, T, x, t) {
    var M = T.mouth, mx = M[0] * r, my = M[1] * r, w = M[2] * r, h = M[3] * r, pts, bars = T.bars || 4, i, cross = 0;
    switch (x.mouth) {
      case 'smirk': pts = [[mx - w, my - h * 0.3], [mx + w, my - h * 1.7], [mx + w, my + h * 0.3], [mx - w, my + h * 1.2]]; break;
      case 'chatter': { var ch = h * (1.5 + 0.8 * x.chat); pts = [[mx - w * 0.7, my - ch], [mx + w * 0.7, my - ch], [mx + w * 0.7, my + ch], [mx - w * 0.7, my + ch]]; bars = Math.max(2, bars - 2); cross = 1; break; }
      case 'zig': pts = [[mx - w, my - h * 0.3], [mx - w * 0.35, my - h * 1.8], [mx + w * 0.3, my - h * 0.3], [mx + w, my - h * 1.8], [mx + w, my + h * 0.3], [mx + w * 0.3, my + h * 1.8], [mx - w * 0.35, my + h * 0.3], [mx - w, my + h * 1.8]]; bars = 0; break;
      case 'laugh': {                                               // a grin: both corners turned well up, the jaw dropping in time
        var lh = h * (1.1 + 0.9 * x.chat);
        pts = [[mx - w * 1.12, my - h * 2.7], [mx - w * 0.52, my - h * 0.5], [mx + w * 0.52, my - h * 0.5], [mx + w * 1.12, my - h * 2.7], [mx + w * 0.86, my + lh * 0.3], [mx + w * 0.5, my + lh], [mx - w * 0.5, my + lh], [mx - w * 0.86, my + lh * 0.3]];
        break;
      }
      case 'flat': pts = [[mx - w, my - h * 0.4], [mx + w, my - h * 0.4], [mx + w, my + h * 0.5], [mx - w, my + h * 0.5]]; bars = 0; break;
      default: pts = [[mx - w, my - h], [mx + w, my - h], [mx + w, my + h], [mx - w, my + h]];
    }
    var p = new Path2D(); S.roundPoly(p, pts, Math.min(h * 0.5, 0.035 * r));
    if (T.fire && !x.dead) g.fillStyle = S.grad(g, 0, my - h * 2, 0, my + h * 2, [S.mix(P.ember, P.ink, 0.55), P.ember, P.spark]);
    else g.fillStyle = S.mix(P.ironShade, P.ink, 0.4);
    g.fill(p);
    if (bars) {
      g.save(); g.clip(p);
      g.beginPath();
      var nb = T.fire ? 6 : bars;
      for (i = 1; i <= nb; i++) { var bx = mx - w * 1.1 + w * 2.2 * i / (nb + 1); g.moveTo(bx, my - h * 5); g.lineTo(bx, my + h * 5); }
      if (cross) { g.moveTo(mx - w * 1.3, my + h * 0.2); g.lineTo(mx + w * 1.3, my + h * 0.2); }
      S.outline(g, Math.max(1.5, r * 0.05), T.fire ? P.ironShade : P.ironHi);
      g.restore();
    }
    S.outline(g, C.thin, P.ink, p);
    if (T.fire && !x.dead) glowSpr(g, mx, my, w * 1.2, P.ember, 0.25);
  }

  /* The wind-up key: a butterfly key, two lobes with a hole in each on a visible iron shaft. It turns about the
     shaft, so the lobes foreshorten. K = [side, x of the socket, y, scale]. */
  function tinkerKey(g, r, T, K, ka) {
    var sg = K[0], sc = K[3] || 1, y = K[2] * r, cs = Math.cos(ka), lw = T.lw > 3 ? T.lw : C.lw;
    if (Math.abs(cs) < 0.34) cs = cs < 0 ? -0.34 : 0.34;
    var hx = K[1] + 0.38 * sc, iw = Math.max(6, r * 0.2 * sc);
    g.beginPath(); g.moveTo(sg * (K[1] - 0.12) * r, y); g.lineTo(sg * hx * r, y); S.outline(g, iw, P.ink); S.outline(g, iw - lw * 1.3, P.ironHi);
    // a collar where the shaft enters the casing
    var col = rp(r, [[sg * (K[1] - 0.03), K[2] - 0.12 * sc], [sg * (K[1] + 0.09 * sc), K[2] - 0.1 * sc], [sg * (K[1] + 0.09 * sc), K[2] + 0.1 * sc], [sg * (K[1] - 0.03), K[2] + 0.12 * sc]], 0.02);
    g.fillStyle = P.iron; g.fill(col); S.outline(g, lw, P.ink, col);
    var bow = new Path2D(), ac = Math.abs(cs);
    for (var q = -1; q <= 1; q += 2) {
      var pts = [[hx - 0.06 * sc, q * 0.03 * sc * ac], [hx - 0.24 * sc, q * 0.36 * sc * ac], [hx - 0.15 * sc, q * 0.52 * sc * ac], [hx + 0.15 * sc, q * 0.52 * sc * ac], [hx + 0.24 * sc, q * 0.36 * sc * ac], [hx + 0.06 * sc, q * 0.03 * sc * ac]];
      for (var i = 0; i < pts.length; i++) { pts[i][0] *= sg * r; pts[i][1] = (K[2] + pts[i][1]) * r; }
      S.roundPoly(bow, pts, 0.045 * sc * r);
    }
    g.fillStyle = P.copper; g.fill(bow);
    g.save(); g.clip(bow);                               // the lobe towards the light is bright, the other in shade
    g.fillStyle = S.alpha(P.copperHi, 0.8); g.fillRect((sg * hx - 0.3 * sc) * r, (K[2] - 0.6 * sc) * r, 0.6 * sc * r, (0.6 - 0.3 * ac) * sc * r);
    g.fillStyle = S.alpha(P.copperShade, 0.65); g.fillRect((sg * hx - 0.3 * sc) * r, (K[2] + 0.3 * sc * ac) * r, 0.6 * sc * r, 0.5 * sc * r);
    g.restore();
    S.outline(g, lw, P.ink, bow);
    // the boss of the key, with the hole through it
    var hw = 0.11 * sc, hub = rp(r, [[sg * (hx - hw), K[2] - hw], [sg * (hx + hw), K[2] - hw], [sg * (hx + hw), K[2] + hw], [sg * (hx - hw), K[2] + hw]], 0.03);
    g.fillStyle = P.copperHi; g.fill(hub); S.outline(g, C.thin, P.ink, hub);
    var ho = hw * 0.5, holeP = rp(r, [[sg * hx, K[2] - ho], [sg * hx + ho, K[2]], [sg * hx, K[2] + ho], [sg * hx - ho, K[2]]], 0.01);
    g.fillStyle = S.mix(P.ink, P.copperShade, 0.25); g.fill(holeP);
  }

  function tinkerAntenna(g, r, T, x) {
    var A = T.ant; if (!A) return;
    var ax = A[0] * r, ay = A[1] * r, l1 = A[2] * r * x.antLen, l2 = A[3] * r;
    var a1 = -PI / 2 + x.ant1, a2 = a1 + x.ant2;
    var x1 = ax + Math.cos(a1) * l1, y1 = ay + Math.sin(a1) * l1, x2 = x1 + Math.cos(a2) * l2, y2 = y1 + Math.sin(a2) * l2;
    g.beginPath(); g.moveTo(ax, ay + 0.08 * r); g.lineTo(x1, y1); g.lineTo(x2, y2);
    var iw = Math.max(5.4, r * 0.2); S.outline(g, iw, P.ink); S.outline(g, iw * 0.4, P.ironHi);
    var d = 0.115 * r, bulb = new Path2D();
    S.roundPoly(bulb, [[x2, y2 - d], [x2 + d, y2], [x2, y2 + d], [x2 - d, y2]], 0.03 * r);
    g.fillStyle = x.dead ? P.copperShade : x.alarm ? P.ember : P.copper; g.fill(bulb);
    g.fillStyle = S.alpha(x.alarm ? P.spark : P.copperHi, 0.85); g.beginPath(); g.moveTo(x2, y2 - d * 0.75); g.lineTo(x2 - d * 0.75, y2); g.lineTo(x2 - d * 0.1, y2 - d * 0.05); g.closePath(); g.fill();
    S.outline(g, C.thin, P.ink, bulb);
  }

  /* Steam: opaque cream puffs in two flat tones that pop out of the stack, rise, and shrink away to nothing. */
  var STEAM_SH = S.mix(P.creamShade, P.shadeTint, 0.3);
  function steamPuffs(g, r, O, t, amount, seed) {
    if (amount <= 0) return;
    var up = C.up, n = amount > 1 ? 4 : 3;
    for (var i = 0; i < n; i++) {
      var p = (t * (0.55 + 0.35 * amount) + i / n + seed * 0.13) % 1;
      var rise = (0.06 + S.ease.outCubic(p) * 0.78) * r, dr = Math.sin((p * 2.5 + i) * 2.2) * 0.09 * r;
      var x = O[0] * r + up.x * rise - up.y * dr, y = O[1] * r + up.y * rise + up.x * dr;
      var k = p < 0.16 ? p / 0.16 : 1 - (p - 0.16) / 0.84;
      var rr = r * (0.09 + 0.1 * Math.min(1, amount)) * k;
      if (rr < 0.6) continue;
      g.fillStyle = STEAM_SH; fillEl(g, x, y, rr, rr);
      g.fillStyle = P.creamHi; fillEl(g, x - rr * 0.16, y - rr * 0.2, rr * 0.8, rr * 0.76);
    }
  }

  /* A spark where the casing has cracked: one clean four-point star, ember with a spark-coloured core. */
  function sparkBurst(g, r, T, t, seed, strength) {
    var k = Math.floor(t * 13), h = S.hash(k, (seed | 0) + 5);
    if (h > 0.55 * strength + 0.12) return;
    var O = T.spark, x = O[0] * r, y = O[1] * r, sz = r * (0.26 + 0.16 * S.hash(k, 21)), rot = (S.hash(k, 22) - 0.5) * 0.9;
    glowSpr(g, x, y, r * 0.5, P.ember, 0.5);
    var a = new Path2D(), b = new Path2D();
    S.star(a, x, y, sz, { n: 4, inner: 0.26, rot: rot, round: 0.03 });
    S.star(b, x, y, sz * 0.58, { n: 4, inner: 0.3, rot: rot, round: 0.03 });
    g.fillStyle = P.ember; g.fill(a);
    g.fillStyle = P.spark; g.fill(b);
  }

  /* The marks of a rattle: two short arcs each side of the casing, so that a shake reads even in one still frame. */
  function rattleMarks(g, r, T, t) {
    var k = Math.floor(t * 12) & 1, hw = 0, i;
    for (i = 0; i < T.poly.length; i++) hw = Math.max(hw, Math.abs(T.poly[i][0]));
    g.beginPath();
    pair(function (sg) {
      for (var j = 0; j < 2; j++) {
        var x = sg * (hw + 0.16 + j * 0.15 + (k ? 0.04 : 0)) * r, y = (-0.1 + (j ? 0.06 : 0)) * r, hh = (j ? 0.2 : 0.3) * r;
        g.moveTo(x, y - hh); g.quadraticCurveTo(x + sg * 0.09 * r, y, x, y + hh);
      }
    });
    S.outline(g, Math.max(2, r * 0.07), S.alpha(P.cream, 0.85));
  }

  chars.drawTinker = function (g, kind, s) {
    s = s || {};
    var T = TINK[kind]; if (!T) return;
    var r = s.r || natural(kind), t = s.t || 0;
    if (!(r > 0)) return;
    begin(g, kind, r, s);
    try {
      var m = remember(s), seed = seedOf(s, m, 7 + TINKER_KINDS.indexOf(kind));
      var st = s.state || 'idle', hp = s.hp === undefined ? 1 : clamp(s.hp, 0, 1);
      var stage = st === 'gone' ? 3 : hp > 0.75 ? 0 : hp > 0.5 ? 1 : hp > 0.25 ? 2 : 3;
      if (s.shadow) shadowUnder(g, r * 1.04, s.shadow === true ? 1 : s.shadow);
      var lk = s.look || { x: -1, y: 0 }, ll = Math.hypot(lk.x || 0, lk.y || 0);
      var look = ll > 0.001 ? toLocal(lk.x / ll, lk.y / ll) : { x: 0, y: 0 };

      // ---- clockwork time: everything moves in steps, with a rattle after each
      var rate = st === 'scared' ? 11 : st === 'laugh' ? 8 : 6;
      var ct = t * rate + seed * 0.37, tick = Math.floor(ct), fr = ct - tick, rat = S.spring(fr / rate, 14, 18);
      var age = t - m.since, hurtAge = t - m.hpT;
      var x = { px: 0, py: 0, pupil: 1, lid: 0, slant: 0, happy: 0, ember: 0, dead: 0, mouth: 'smirk', chat: 0, ant1: -0.12, ant2: 0.95, antLen: 1, wide: 1, alarm: 0 };
      // the pupil jumps between eight directions
      var la = Math.round(Math.atan2(look.y, look.x) / (PI / 4)) * (PI / 4), lm = ll > 0.001 ? 1 : 0;
      x.px = Math.cos(la) * lm; x.py = Math.sin(la) * lm;
      var rot = 0, dx = 0, dy = 0, sq = 1, keyRate = 1, steam = T.steamAlways ? 0.55 : 0, sparks = 0, rattle = 0, whirl = 0;
      var droop = stage * 0.38;
      switch (st) {
        case 'scared': {
          // eye stretched wide round a pin of a pupil, antenna bolt upright with its lamp lit, mouth chattering,
          // the whole casing knocked from side to side
          var rk = Math.floor(t * 20);
          x.pupil = 0.42; x.wide = 1.24; x.mouth = 'chatter'; x.chat = tick & 1;
          x.px = look.x * 0.6 + (S.hash(tick, 3) - 0.5) * 0.3; x.py = look.y * 0.6 + (S.hash(tick, 4) - 0.5) * 0.3;
          dx = ((rk & 1) ? 1 : -1) * (0.075 + 0.04 * S.hash(rk, 1 + (seed | 0))) * r; dy = (S.hash(rk, 2 + (seed | 0)) - 0.5) * 0.05 * r;
          rot = ((rk & 1) ? 0.05 : -0.05) - look.x * 0.05;
          x.ant1 = 0; x.ant2 = (S.hash(rk, 6) - 0.5) * 0.16; x.antLen = 1.5; x.alarm = 1; droop *= 0.3;
          keyRate = 2.4; if (T.steamAlways) steam = 1.2; rattle = 1;
          break;
        }
        case 'hurt': {
          var ha = age >= 0 && age < 3 ? age : -1;
          rot = ha >= 0 ? 0.24 * S.spring(ha, 3.2, 2.6) + 0.05 * Math.sin(t * 13) : 0.11 * Math.sin(t * 8.5);
          sq = ha >= 0 ? 1 - 0.06 * S.spring(ha, 6, 6) : 1;
          dx = rat * 0.03 * r;
          x.ember = 0.7 + 0.3 * (S.hash(Math.floor(t * 15), 9) > 0.4 ? 1 : 0);
          x.lid = 0.26; x.slant = -0.2; x.pupil = 0.7; x.mouth = 'zig';
          var oa = tick * 1.7; x.px = Math.cos(oa) * 0.7; x.py = Math.sin(oa) * 0.7;
          x.ant1 = 0.5 * Math.sin(t * 13); x.ant2 = 0.9 * Math.sin(t * 17 + 1);
          keyRate = -1.6; sparks = 1; steam = Math.max(steam, 0.8);
          break;
        }
        case 'laugh':
          // thrown back on its heels, away from whatever it is laughing at; the whole casing bounces, the key whirls
          // (with motion ticks), the antenna springs bolt upright, the eye is one crescent and the grille grins
          x.happy = 1; x.mouth = 'laugh'; x.chat = tick & 1;
          dy = (tick & 1) ? -0.1 * r : 0; dy -= rat * 0.02 * r;
          sq = (tick & 1) ? 1.05 : 0.95;
          rot = (look.x > 0.2 ? -1 : 1) * (0.2 + ((tick & 1) ? 0.07 : 0));
          x.ant1 = (tick & 1) ? 0.1 : -0.1; x.ant2 = (tick & 1) ? -0.16 : 0.16; x.antLen = 1.45; droop *= 0.2;
          keyRate = 3; whirl = 1; if (T.steamAlways) steam = 1.1;
          break;
        case 'gone':
          x.dead = 1; x.lid = 0.3; x.slant = 0.12; x.mouth = 'flat'; rot = 0.1; keyRate = 0; droop = 1.5; steam = 0.35;
          break;
        default: {                                                 // idle: watchful, the glass wide open under a sliver of shutter
          x.lid = 0.1; x.slant = 0.05;
          var cyc = (t + seed * 1.7) % 5.6;
          if (cyc > 4.5 && stage < 3 && !s.calm) {                  // a little chuckle now and then
            var ctk = Math.floor(t * 9);
            x.happy = 1; x.lid = 0; x.mouth = 'laugh'; x.chat = ctk & 1; dy = (ctk & 1) ? -0.05 * r : 0; x.ant1 = (ctk & 1) ? -0.3 : 0.05; rot = (look.x > 0.2 ? -1 : 1) * 0.08;
          } else {
            var gl = tick % 13;                                     // a shifty glance
            if (gl === 9 || gl === 10) { x.px = -x.px * 0.8 + 0.2; x.py = 0.3; }
            rot = (tick & 1 ? 0.022 : -0.022); dy = -rat * 0.016 * r;
          }
          if (stage >= 3) { x.lid = 0.2; x.slant = -0.14; x.mouth = 'zig'; x.ember = S.hash(Math.floor(t * 9), 12) > 0.7 ? 0.8 : 0; rot += 0.03 * Math.sin(t * 7.3); sparks = 0.45; }
          else if (stage >= 2) { x.slant = 0.02; x.mouth = 'default'; }
        }
      }
      if (st !== 'hurt' && hurtAge >= 0 && hurtAge < 0.8) {          // hp just fell: a jolt whatever the state
        rot += 0.16 * S.spring(hurtAge, 4, 5); x.ember = Math.max(x.ember, 1 - hurtAge / 0.8); sparks = Math.max(sparks, 1);
      }
      if (stage >= 2 && st !== 'gone') steam = Math.max(steam, stage >= 3 ? 1.1 : 0.6);
      if (stage >= 3 && st !== 'gone') sparks = Math.max(sparks, 0.45);
      x.ant2 += droop * 1.1; x.ant1 += droop * 0.25;

      g.save();
      g.rotate(-C.ang);
      if (rattle) rattleMarks(g, r, T, t);
      g.translate(dx, dy);
      g.translate(0, r); g.rotate(rot); g.translate(0, -r);
      if (sq !== 1) S.squash(g, sq, r);
      g.rotate(C.ang);

      // behind the body: keys and antenna
      var kstep = Math.floor(t * 6 * Math.abs(keyRate) + seed), kfr = t * 6 * Math.abs(keyRate) + seed - kstep;
      var ka = keyRate === 0 ? 0.7 : s.calm ? 0 : (kstep + S.ease.outBack(Math.min(1, kfr / 0.45))) * (PI / 4) * (keyRate < 0 ? -1 : 1);
      for (var i = 0; i < T.keys.length; i++) {
        tinkerKey(g, r, T, T.keys[i], ka);
        if (whirl) {                                                // the key is a blur: two ticks round it, stepping with the clockwork
          var K = T.keys[i], kx = K[0] * (K[1] + 0.38 * (K[3] || 1)) * r, ky = K[2] * r, kr = 0.62 * (K[3] || 1) * r, a0 = (tick & 1) ? 0.5 : 1.3;
          g.beginPath();
          g.arc(kx, ky, kr, a0 - PI / 2, a0 - PI / 2 + 0.9); g.moveTo(kx + Math.cos(a0 + PI / 2) * kr, ky + Math.sin(a0 + PI / 2) * kr); g.arc(kx, ky, kr, a0 + PI / 2, a0 + PI / 2 + 0.9);
          S.outline(g, Math.max(2, r * 0.07), S.alpha(P.cream, 0.9));
        }
      }
      tinkerAntenna(g, r, T, x);
      var B = T.box;
      spr(g, 's' + stage, B[0] * r, B[1] * r, B[2] * r, B[3] * r, function (c) { tinkerStatic(c, r, kind, stage); });
      tinkerEye(g, r, T, x, t, stage);
      tinkerMouth(g, r, T, x, t);
      if (st === 'scared') {                                        // beads of oil fly off
        g.fillStyle = S.mix(P.ink, P.iron, 0.3);
        for (var d = 0; d < 2; d++) {
          var dp = (t * 2.2 + d * 0.5 + seed * 0.2) % 1, sx = (d ? 1 : -1) * (0.7 + dp * 0.45) * r, sy = (-0.8 - Math.sin(dp * PI) * 0.3 + dp * 0.3) * r;
          var dr = r * 0.085 * (1 - dp);
          g.beginPath(); g.moveTo(sx, sy - dr * 1.8); g.quadraticCurveTo(sx + dr * 1.3, sy + dr * 0.4, sx, sy + dr); g.quadraticCurveTo(sx - dr * 1.3, sy + dr * 0.4, sx, sy - dr * 1.8); g.fill();
        }
      }
      if (!s.calm) for (var si = 0; si < T.steams.length; si++) steamPuffs(g, r, T.steams[si], t, steam * (si ? 0.8 : 1), seed + si * 2.3);
      if (sparks > 0) sparkBurst(g, r, T, t, seed, sparks);
      g.restore();
    } finally { end(); }
  };

  /* ================================================================== portrait =================================== */

  var ACORN_EXT = [-1.0, -1.37, 1.0, 1.14];
  function restState(kind, t) {
    var isT = !!TINK[kind];
    return { r: natural(kind), t: t === undefined ? 1.3 : t, state: 'idle', look: { x: isT ? -0.8 : 0.8, y: 0.1 }, vx: 0, vy: 0, pull: 0, hp: 1, seed: 0, noBlink: t === undefined, shadow: 0, calm: true };
  }
  /* The TRUE bounds of the resting picture, found by drawing it once, small, and reading the pixels back:
     { box: [x0, y0, x1, y1], mass: [x, y] } in units of r, everything included (ears, quills, tail, keys, antenna,
     pipes, the ink line) except the firefly's glow and the contact shadow. */
  var measured = {};
  function measure(kind) {
    if (measured[kind]) return measured[kind];
    var K = HERO[kind] || TINK[kind], st = (K && K.ext) || (kind === 'acorn' ? ACORN_EXT : [-1.3, -1.3, 1.3, 1.1]);
    var out = { box: st, mass: [(st[0] + st[2]) / 2, (st[1] + st[3]) / 2] };
    if (C || typeof document === 'undefined') return out;              // (never from inside a draw call)
    try {
      var N = 160, R = 30, cv = document.createElement('canvas'); cv.width = cv.height = N;
      var c = cv.getContext('2d', { willReadFrequently: true }), nat = natural(kind), s = restState(kind);
      s.noGlow = true;
      c.translate(N / 2, N / 2); c.scale(R / nat, R / nat);
      var was = chars.cache; chars.cache = false;
      try { if (TINK[kind]) chars.drawTinker(c, kind, s); else chars.draw(c, kind, s); } finally { chars.cache = was; }
      var d = c.getImageData(0, 0, N, N).data, x0 = N, y0 = N, x1 = -1, y1 = -1, sx = 0, sy = 0, sw = 0;
      for (var y = 0; y < N; y++) for (var x = 0; x < N; x++) {
        var a = d[(y * N + x) * 4 + 3];
        if (a > 60) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; sx += x * a; sy += y * a; sw += a; }
      }
      if (sw > 0 && x0 > 0 && y0 > 0 && x1 < N - 1 && y1 < N - 1) {
        out = { box: [(x0 - N / 2) / R, (y0 - N / 2) / R, (x1 + 1 - N / 2) / R, (y1 + 1 - N / 2) / R], mass: [(sx / sw + 0.5 - N / 2) / R, (sy / sw + 0.5 - N / 2) / R] };
      }
    } catch (err) { /* keep the table values */ }
    measured[kind] = out;
    return out;
  }
  chars.extent = function (kind) { return measure(kind).box.slice(); };
  chars.PORTRAIT_FILL = 0.84;

  /* portrait(g, kind, size[, t]): the character at rest, centred on (0, 0). The WHOLE picture, by its true bounds
     (ears, quills, tail, keys, antenna, pipes), is scaled so that its longer side is 84 % of the size x size box, and
     is placed with its visual mass as near the middle as it can go while every part keeps at least 5 % of the box
     clear on each side. Nothing is drawn outside the box. Drawn at its natural game size and scaled, so line weights
     match the play field. Pass t (seconds) to animate it; without t it is a still picture. */
  chars.portrait = function (g, kind, size, t) {
    var isT = !!TINK[kind], nat = natural(kind);
    if (!isT && !HERO[kind] && kind !== 'acorn') return;
    var M = measure(kind), X = M.box, w = X[2] - X[0], h = X[3] - X[1];
    var k = size * chars.PORTRAIT_FILL / (Math.max(w, h) * nat), u = k * nat, lim = size * 0.45;
    // where the picture's origin goes: the mass on the middle, pulled back just enough to keep the bounds inside
    var ox = clamp(-M.mass[0] * u, -lim - X[0] * u, lim - X[2] * u), oy = clamp(-M.mass[1] * u, -lim - X[1] * u, lim - X[3] * u);
    g.save();
    g.beginPath(); g.rect(-size / 2, -size / 2, size, size); g.clip();
    g.translate(ox, oy); g.scale(k, k);
    var s = restState(kind, t); s.shadow = 0.8;
    if (isT) chars.drawTinker(g, kind, s); else chars.draw(g, kind, s);
    g.restore();
  };
})();
