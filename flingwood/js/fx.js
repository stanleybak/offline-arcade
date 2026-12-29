/* Flingwood: effects (FW.fx) and sound (FW.audio).
   Effects: one pooled particle system (no allocation while running), flight trails, floating scores, screen shake.
   Sound: everything is synthesised with WebAudio; the four tunes are note data played by a small scheduler.

   FW.fx.emit(kind, x, y, o)   x, y in WORLD metres, y up. Every option is optional.
     'dust'      o.size 0.3..2.5 (how hard the landing was, default 1), o.colour
     'puff'      o.size (about the radius in metres of what vanished, default 0.55), o.colour,
                 o.kind 'gone'|'dash'|'scatter'|'drill'|'slam'|'hop' picks the colour and the motes
     'break'     o.mat 'wood'|'stone'|'glass' (anything else is asked of FW.world.debris), o.size (m, the block's longer
                 side), o.w, o.h (m) and o.a (RADIANS, y-up, as the physics body reports it) so the pieces start inside
                 the block's outline, o.vx, o.vy (m/s) to inherit its motion, o.small for a nibble (three pieces, no dust)
     'trail'     o.kind hero kind; call it whenever the flying hero has moved. o.vx, o.vy (m/s) or o.id (any value)
                 keep apart two heroes of the same kind; o.r radius in metres; o.ability true adds sparkles
     'boom'      o.size = 0.6 x the blast radius in metres (default 2); o.kind 'shock' is the badger's landing: rings
                 and dust, no fire
     'flash'     o.size = radius of the burst in metres (default 2.7), o.colour      the firefly's burst
     'sparks'    o.size (about the radius in metres of the thing struck), o.count, o.colour, o.vx, o.vy
     'gears'     o.size = the Tinker's radius in metres, or o.kind tinker kind        a Tinker comes apart
     'stars'     o.size (about the radius in metres of the thing they burst from), o.count, o.colour
     'score'     o.text, o.colour, o.big                gold and large from 1000 up, or when o.big is true
     'confetti'  o.count, o.w (m, spread the burst over this width)
   FW.fx.update(dt), FW.fx.draw(g, 'back'|'front', v).
   FW.fx.shake is in CSS PIXELS (the engine multiplies it by a sine and adds it to the camera); it decays by itself.
   Extras: FW.fx.shakeX, FW.fx.shakeY (a ready-made wobble in the same pixels), FW.fx.theme (the world name, for dust
   of the right colour; FW.audio.music(theme) sets it too), FW.fx.clear(), FW.fx.count. */
(function () {
  'use strict';
  var FW = window.FW = window.FW || {};
  var TAU = Math.PI * 2, PX = 64, GRAV = 640;

  /* ------------------------------------------------------------------ colour ------------------------------------- */

  var SP = (FW.style && FW.style.pal) || {};
  function pc(name, fallback) { return SP[name] || fallback; }
  var C = {
    ink: pc('ink', '#2E2230'), inkSoft: pc('inkSoft', '#5B4658'), shadow: pc('shadow', '#2A1B3D'),
    shadeTint: pc('shadeTint', '#BDA3C2'), light: pc('light', '#FFF6DC'), white: '#FFFFFF',
    cream: pc('cream', '#FFF4DC'), creamShade: pc('creamShade', '#E8D3AC'),
    ember: pc('ember', '#FF7A3C'), spark: pc('spark', '#FFF1A8'),
    honey: pc('honey', '#FFC23D'), honeyShade: pc('honeyShade', '#E08A1E'), honeyHi: pc('honeyHi', '#FFEB9C'),
    berry: pc('berry', '#E2475C'), berryShade: pc('berryShade', '#A22845'), berryHi: pc('berryHi', '#FF9094'),
    leaf: pc('leaf', '#6FBE4F'), leafShade: pc('leafShade', '#3E8B3C'), leafHi: pc('leafHi', '#BCE86F'),
    wood: pc('wood', '#CB8D51'), woodShade: pc('woodShade', '#915C2E'), woodHi: pc('woodHi', '#F0C388'),
    stone: pc('stone', '#9BA4B0'), stoneShade: pc('stoneShade', '#677080'), stoneHi: pc('stoneHi', '#CDD4DB'),
    glass: pc('glass', '#A4DDEA'), glassShade: pc('glassShade', '#5FA9C6'), glassHi: pc('glassHi', '#EDFCFF'),
    brass: pc('brass', '#DDA63A'), brassShade: pc('brassShade', '#A06A1E'), brassHi: pc('brassHi', '#FFE38C'),
    copper: pc('copper', '#C96F42'), copperShade: pc('copperShade', '#8E4326'), copperHi: pc('copperHi', '#F4AB7C'),
    iron: pc('iron', '#6C6676'), ironShade: pc('ironShade', '#453F50'), ironHi: pc('ironHi', '#A39CAE'),
    porthole: pc('porthole', '#7EE3EE'), portholeHi: pc('portholeHi', '#E6FDFF'),
    verdigris: pc('verdigris', '#46A3A8'),
    bark: pc('bark', '#6E4428'), barkShade: pc('barkShade', '#4A2C1A'), barkHi: pc('barkHi', '#9B6A44'),
    chestnutHi: pc('chestnutHi', '#E5A76B'), russet: pc('russet', '#E27C3A'), russetHi: pc('russetHi', '#FBB272'),
    plum: pc('plum', '#75698A'), plumHi: pc('plumHi', '#A99DBB'), charcoalHi: pc('charcoalHi', '#85849A'),
    snow: pc('snow', '#F5FAFF'), snowShade: pc('snowShade', '#BCD3EA'),
    pond: pc('pond', '#58C486'), pondHi: pc('pondHi', '#B0F0B8'),
    glow: pc('glow', '#FFD84A'), glowHi: pc('glowHi', '#FFF7B8'), glowShade: pc('glowShade', '#F29A1F'),
    acorn: pc('acorn', '#C9A063'), acornHi: pc('acornHi', '#EBCB93')
  };

  function rgbOf(hex) {
    var h = String(hex).replace('#', '');
    if (h.length === 3) h = h.replace(/./g, '$&$&');
    var v = parseInt(h.slice(0, 6), 16);
    if (!isFinite(v)) v = 0xFF00FF;
    return [(v >> 16) & 255, (v >> 8) & 255, v & 255];
  }
  function hexOf(r, g, b) {
    return '#' + ((1 << 24) | (Math.round(r) << 16) | (Math.round(g) << 8) | Math.round(b)).toString(16).slice(1);
  }
  /* Only used when something is emitted or a sprite is built, never per frame. */
  function mix(a, b, k) { var A = rgbOf(a), B = rgbOf(b); return hexOf(A[0] + (B[0] - A[0]) * k, A[1] + (B[1] - A[1]) * k, A[2] + (B[2] - A[2]) * k); }
  function mul(a, b) { var A = rgbOf(a), B = rgbOf(b); return hexOf(A[0] * B[0] / 255, A[1] * B[1] / 255, A[2] * B[2] / 255); }
  function rgba(hex, a) { var A = rgbOf(hex); return 'rgba(' + A[0] + ',' + A[1] + ',' + A[2] + ',' + a + ')'; }

  /* ------------------------------------------------------------------ small maths -------------------------------- */

  function rnd(a, b) { return a + Math.random() * (b - a); }
  function pick(list) { return list[(Math.random() * list.length) | 0]; }
  function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }
  function outCubic(k) { k = 1 - k; return 1 - k * k * k; }
  function outBack(k) { var c = 1.70158; k -= 1; return 1 + (c + 1) * k * k * k + c * k * k; }
  function outElastic(k) {
    if (k <= 0) return 0; if (k >= 1) return 1;
    return Math.pow(2, -10 * k) * Math.sin((k * 10 - 0.75) * (TAU / 3)) + 1;
  }

  /* ------------------------------------------------------------------ sprites and shapes ------------------------- */

  var glowCache = {}, puffCache = {};

  /* A soft round light, drawn with 'lighter' blending. */
  function glowSprite(col) {
    var hit = glowCache[col];
    if (hit) return hit;
    var c = document.createElement('canvas'); c.width = c.height = 64;
    var x = c.getContext('2d'), gr = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, rgba(col, 1)); gr.addColorStop(0.22, rgba(col, 0.72)); gr.addColorStop(0.5, rgba(col, 0.26));
    gr.addColorStop(0.78, rgba(col, 0.06)); gr.addColorStop(1, rgba(col, 0));
    x.fillStyle = gr; x.fillRect(0, 0, 64, 64);
    glowCache[col] = c;
    return c;
  }

  var PUFF_SHAPES = [
    [[0, 4, 30], [-23, 10, 20], [22, 8, 22], [-8, -17, 22], [15, -14, 18]],
    [[0, 2, 28], [-24, 4, 19], [21, 12, 20], [5, -18, 22], [-16, -14, 17]],
    [[0, 0, 32], [-21, 14, 18], [25, -3, 18], [-6, -23, 17], [14, 18, 16]]
  ];
  /* A cel-shaded cloudlet: flat colour, a hard violet crescent at the bottom right, a cream cap at the top left, no
     outline (STYLE.md: dust and smoke have none). Kept upright when drawn so the light stays at the top left. */
  function puffSprite(col, variant) {
    var key = col + variant, hit = puffCache[key];
    if (hit) return hit;
    var N = 128, c = document.createElement('canvas'); c.width = c.height = N;
    var x = c.getContext('2d'), sh = PUFF_SHAPES[variant % PUFF_SHAPES.length], i;
    var path = new Path2D();
    for (i = 0; i < sh.length; i++) { path.moveTo(sh[i][0] + sh[i][2], sh[i][1]); path.arc(sh[i][0], sh[i][1], sh[i][2], 0, TAU); }
    x.translate(N / 2, N / 2); x.scale(1.12, 1.12);
    x.fillStyle = mix(mul(col, C.shadeTint), col, 0.25); x.fill(path);
    x.save(); x.clip(path);
    x.translate(-6, -7); x.fillStyle = col; x.fill(path);
    x.translate(-8, -9); x.fillStyle = mix(col, C.light, 0.45);
    x.beginPath(); x.arc(sh[3][0], sh[3][1], sh[3][2] * 0.78, 0, TAU); x.arc(sh[1][0], sh[1][1], sh[1][2] * 0.6, 0, TAU); x.fill();
    x.restore();
    puffCache[key] = c;
    return c;
  }

  function polyPath(pts) {
    var p = new Path2D();
    for (var i = 0; i < pts.length; i += 2) { if (i) p.lineTo(pts[i], pts[i + 1]); else p.moveTo(pts[i], pts[i + 1]); }
    p.closePath();
    return p;
  }
  function gearPath(teeth) {
    var p = new Path2D(), step = TAU / teeth, r0 = 0.74, i, a;
    for (i = 0; i < teeth; i++) {
      a = i * step;
      var q = [-0.32, r0, -0.19, 1, 0.19, 1, 0.32, r0];
      for (var j = 0; j < 8; j += 2) {
        var px = Math.cos(a + q[j] * step) * q[j + 1], py = Math.sin(a + q[j] * step) * q[j + 1];
        if (i === 0 && j === 0) p.moveTo(px, py); else p.lineTo(px, py);
      }
    }
    p.closePath();
    p.moveTo(0.3, 0); p.arc(0, 0, 0.3, 0, TAU, true);
    return p;
  }
  var SHAPE = null;
  function shapes() {
    if (SHAPE) return SHAPE;
    var spark = new Path2D(), leaf = new Path2D(), leafHalf = new Path2D(), star5 = new Path2D(), i;
    /* a four-point sparkle with hollowed sides */
    spark.moveTo(0, -1); spark.quadraticCurveTo(0.14, -0.14, 1, 0); spark.quadraticCurveTo(0.14, 0.14, 0, 1);
    spark.quadraticCurveTo(-0.14, 0.14, -1, 0); spark.quadraticCurveTo(-0.14, -0.14, 0, -1); spark.closePath();
    leaf.moveTo(-1, 0); leaf.quadraticCurveTo(-0.1, -0.78, 1, 0); leaf.quadraticCurveTo(-0.1, 0.78, -1, 0); leaf.closePath();
    leafHalf.moveTo(-1, 0); leafHalf.quadraticCurveTo(-0.1, 0.78, 1, 0); leafHalf.closePath();
    for (i = 0; i < 10; i++) {
      var a = -Math.PI / 2 + i * Math.PI / 5, r = (i % 2) ? 0.5 : 1;
      if (i) star5.lineTo(Math.cos(a) * r, Math.sin(a) * r); else star5.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    star5.closePath();
    SHAPE = {
      spark: spark, leaf: leaf, leafHalf: leafHalf, star5: star5,
      gear: [gearPath(8), gearPath(6), gearPath(10)],
      chip: [polyPath([-1, -0.25, -0.3, -0.95, 0.8, -0.6, 1, 0.35, -0.2, 0.9]),
        polyPath([-0.9, 0.2, -0.6, -0.8, 0.45, -0.95, 1, 0.1, 0.25, 0.9]),
        polyPath([-1, -0.5, 0.1, -0.9, 0.95, -0.2, 0.6, 0.85, -0.55, 0.7])],
      chipHi: [polyPath([-1, -0.25, -0.3, -0.95, 0.8, -0.6, 0.05, -0.1]),
        polyPath([-0.9, 0.2, -0.6, -0.8, 0.45, -0.95, 0.0, -0.1]),
        polyPath([-1, -0.5, 0.1, -0.9, 0.95, -0.2, 0.0, -0.05])],
      shard: [polyPath([-1, 0.45, 0.1, -0.75, 1, 0.5]), polyPath([-1, -0.35, 1, -0.1, -0.35, 0.8]), polyPath([-0.8, 0.7, -0.2, -1, 0.9, 0.35])],
      shardHi: [polyPath([-1, 0.45, 0.1, -0.75, 0.05, 0.1]), polyPath([-1, -0.35, 1, -0.1, -0.1, 0.05]), polyPath([-0.8, 0.7, -0.2, -1, 0.0, 0.0])]
    };
    return SHAPE;
  }

  /* ------------------------------------------------------------------ the pool ----------------------------------- */

  var T_PUFF = 1, T_GLOW = 2, T_SPARK = 3, T_RING = 4, T_SPLINTER = 5, T_CHIP = 6, T_SHARD = 7, T_GEAR = 8, T_SPRING = 9,
    T_BOLT = 10, T_STAR = 11, T_LEAF = 12, T_MOTE = 13, T_CONF = 14, T_DROP = 15, T_STAR5 = 16;
  var BACK = 0, FRONT = 1;
  /* passes inside a layer, drawn in this order */
  var SOFT = 0, SOLID = 1, ADD = 2, TOP = 3;
  var MAX = 720;

  function Particle() {
    this.type = 0; this.layer = 0; this.pass = 0;
    this.x = 0; this.y = 0; this.vx = 0; this.vy = 0; this.rot = 0; this.vr = 0;
    this.age = 0; this.life = 1; this.size = 8; this.len = 1; this.grav = 0; this.drag = 0; this.bounce = 0;
    this.ground = 0; this.rest = 0; this.col = ''; this.col2 = ''; this.spr = null; this.a = 1;
    this.seed = 0; this.flut = 0; this.v = 0;
  }
  var P = new Array(MAX), n = 0, dummy = new Particle(), passCount = new Int32Array(8);
  for (var pi = 0; pi < MAX; pi++) P[pi] = new Particle();

  function spawn(type, layer, pass, x, y) {
    var p = n < MAX ? P[n++] : dummy;
    p.type = type; p.layer = layer; p.pass = pass; p.x = x; p.y = y; p.vx = 0; p.vy = 0; p.rot = 0; p.vr = 0;
    p.age = 0; p.life = 1; p.size = 8; p.len = 1; p.grav = 0; p.drag = 0; p.bounce = 0; p.ground = 0; p.rest = 0;
    p.col = C.cream; p.col2 = C.cream; p.spr = null; p.a = 1; p.seed = Math.random() * TAU; p.flut = 0; p.v = 0;
    return p;
  }
  /* When the pool is filling up, bursts get smaller instead of being cut off. */
  function budget(count) { var k = 1 - n / MAX; return Math.max(1, Math.round(count * (k > 0.5 ? 1 : k * 2))); }

  /* ------------------------------------------------------------------ trails ------------------------------------- */

  var TRAIL_N = 64, TRAIL_LIFE = 0.5, TRAILS = 10, trails = [], tick = 0;
  var sideL = new Float32Array(TRAIL_N * 2), sideR = new Float32Array(TRAIL_N * 2);
  for (var ti = 0; ti < TRAILS; ti++) {
    trails.push({ on: false, kind: '', id: null, px: new Float32Array(TRAIL_N), py: new Float32Array(TRAIL_N), pa: new Float32Array(TRAIL_N),
      start: 0, count: 0, col: '', core: '', add: false, w: 16, stamp: 0, acc: 0, lx: 0, ly: 0, idle: 0, hasV: false, lvx: 0, lvy: 0 });
  }
  var TRAIL_LOOK = {
    hedgehog: { col: C.chestnutHi, core: C.cream, mote: 'leaf', m1: C.leaf, m2: C.leafShade, r: 0.42 },
    squirrel: { col: C.russetHi, core: C.honeyHi, mote: 'leaf', m1: C.honey, m2: C.russet, r: 0.36 },
    mole: { col: C.plumHi, core: C.cream, mote: 'crumb', m1: C.bark, m2: C.barkHi, r: 0.4 },
    badger: { col: C.charcoalHi, core: C.snow, mote: 'dust', m1: C.snowShade, m2: C.snow, r: 0.55 },
    frog: { col: C.pondHi, core: C.light, mote: 'drop', m1: C.pond, m2: C.pondHi, r: 0.4 },
    firefly: { col: C.glow, core: C.glowHi, mote: 'glow', m1: C.glow, m2: C.spark, r: 0.32, add: true },
    acorn: { col: C.acornHi, core: C.cream, mote: 'none', m1: C.acorn, m2: C.acornHi, r: 0.18 }
  };

  Object.keys(TRAIL_LOOK).forEach(function (k) { var L = TRAIL_LOOK[k]; L.blend = L.add ? L.core : mix(L.col, L.core, 0.6); });

  function trailPoint(x, y, o) {
    var kind = (o && o.kind) || 'hedgehog', id = o && o.id !== undefined ? o.id : null;
    var look = TRAIL_LOOK[kind] || TRAIL_LOOK.hedgehog, i, tr = null, best = 1e9, d;
    var hasV = !!o && o.vx !== undefined && o.vy !== undefined, ovx = hasV ? +o.vx : 0, ovy = hasV ? +o.vy : 0;
    /* Which ribbon does this point continue? With an id, that one. Otherwise the nearest ribbon of the same kind whose
       last velocity matches (two acorns side by side differ in velocity; one hero sampled twice in a frame does not). */
    for (i = 0; i < TRAILS; i++) {
      var c = trails[i];
      if (!c.on || c.kind !== kind || c.idle > 0.12) continue;
      if (id !== null) { if (c.id === id) { tr = c; break; } continue; }
      if (c.id !== null) continue;
      d = Math.abs(c.lx - x) + Math.abs(c.ly - y);
      if (hasV && c.hasV) { if (Math.abs(ovx - c.lvx) + Math.abs(ovy - c.lvy) > (c.stamp === tick ? 0.8 : 4)) continue; }
      else if (c.stamp === tick && d > 45) continue;
      if (d < 110 && d < best) { best = d; tr = c; }
    }
    if (!tr) {
      for (i = 0; i < TRAILS; i++) if (!trails[i].on) { tr = trails[i]; break; }
      if (!tr) return;
      var r = (o && o.r) || (FW.data && FW.data.heroes && FW.data.heroes[kind] && FW.data.heroes[kind].r) || look.r;
      tr.on = true; tr.kind = kind; tr.id = id; tr.start = 0; tr.count = 0; tr.col = look.col; tr.core = look.blend;
      tr.add = !!look.add; tr.w = r * PX * 0.66; tr.acc = 0; tr.lx = x; tr.ly = y;
    }
    tr.stamp = tick; tr.idle = 0; tr.hasV = hasV; tr.lvx = ovx; tr.lvy = ovy;
    var dx = x - tr.lx, dy = y - tr.ly, dist = Math.sqrt(dx * dx + dy * dy);
    if (tr.count && dist < 5) return;
    if (tr.count === TRAIL_N) { tr.start = (tr.start + 1) % TRAIL_N; tr.count--; }
    var j = (tr.start + tr.count) % TRAIL_N;
    tr.px[j] = x; tr.py[j] = y; tr.pa[j] = 0; tr.count++;
    tr.acc += dist; tr.lx = x; tr.ly = y;
    var gap = look.mote === 'glow' ? 16 : 30, p;
    if (o && o.ability && dist > 0.01 && Math.random() < 0.6) {            // the ability is working: the trail sparkles
      p = spawn(T_STAR, BACK, TOP, x + rnd(-1, 1) * tr.w, y + rnd(-1, 1) * tr.w);
      p.col = look.core; p.col2 = C.white; p.spr = glowSprite(look.col); p.size = rnd(4, 8); p.life = rnd(0.3, 0.55);
      p.vx = rnd(-40, 40); p.vy = rnd(-40, 40); p.drag = 2;
    }
    if (tr.acc > gap && look.mote !== 'none' && dist > 0.01) {
      tr.acc = 0;
      var ux = dx / dist, uy = dy / dist;
      var ox = x - uy * rnd(-1, 1) * tr.w * 0.9, oy = y + ux * rnd(-1, 1) * tr.w * 0.9;
      if (look.mote === 'leaf') {
        p = spawn(T_LEAF, BACK, SOLID, ox, oy);
        p.col = look.m1; p.col2 = look.m2; p.size = rnd(6, 10); p.life = rnd(0.7, 1.2);
        p.vx = ux * 40 + rnd(-50, 50); p.vy = uy * 40 + rnd(-60, 10); p.grav = 130; p.drag = 2.2;
        p.rot = rnd(0, TAU); p.vr = rnd(-7, 7); p.flut = rnd(50, 110);
      } else if (look.mote === 'crumb') {
        p = spawn(T_MOTE, BACK, SOLID, ox, oy);
        p.col = Math.random() < 0.5 ? look.m1 : look.m2; p.size = rnd(2.4, 4.4); p.life = rnd(0.5, 0.9);
        p.vx = ux * 70 + rnd(-60, 60); p.vy = uy * 70 + rnd(-80, 20); p.grav = GRAV * 0.8; p.drag = 0.6;
      } else if (look.mote === 'dust') {
        p = spawn(T_PUFF, BACK, SOFT, ox, oy);
        p.spr = puffSprite(look.m2, (Math.random() * 3) | 0); p.size = rnd(7, 12); p.life = rnd(0.4, 0.65); p.a = 0.85;
        p.vx = rnd(-25, 25); p.vy = rnd(-35, 5); p.drag = 2;
      } else if (look.mote === 'drop') {
        p = spawn(T_MOTE, BACK, SOLID, ox, oy);
        p.col = Math.random() < 0.6 ? look.m2 : look.m1; p.size = rnd(2.2, 4); p.life = rnd(0.45, 0.8);
        p.vx = ux * 90 + rnd(-70, 70); p.vy = uy * 90 + rnd(-110, -10); p.grav = GRAV * 0.7; p.drag = 0.4;
      } else if (look.mote === 'glow') {
        p = spawn(T_MOTE, BACK, ADD, ox, oy);
        p.col = look.m2; p.spr = glowSprite(look.m1); p.size = rnd(2.5, 4.5); p.life = rnd(0.5, 1.0);
        p.vx = rnd(-30, 30); p.vy = rnd(-45, 20); p.drag = 1.5; p.grav = -25; p.v = 1;
      }
    }
  }

  function updateTrails(dt) {
    for (var i = 0; i < TRAILS; i++) {
      var tr = trails[i];
      if (!tr.on) continue;
      tr.idle += dt;
      for (var k = 0; k < tr.count; k++) tr.pa[(tr.start + k) % TRAIL_N] += dt;
      while (tr.count && tr.pa[tr.start] >= TRAIL_LIFE) { tr.start = (tr.start + 1) % TRAIL_N; tr.count--; }
      if (!tr.count && tr.idle > 0.12) tr.on = false;
    }
  }

  function ribbon(g, tr, scale) {
    var c = tr.count, k, j, jp, jn, dx, dy, d, hw, age, t;
    for (k = 0; k < c; k++) {
      j = (tr.start + k) % TRAIL_N;
      jp = (tr.start + (k > 0 ? k - 1 : 0)) % TRAIL_N; jn = (tr.start + (k < c - 1 ? k + 1 : k)) % TRAIL_N;
      dx = tr.px[jn] - tr.px[jp]; dy = tr.py[jn] - tr.py[jp]; d = Math.sqrt(dx * dx + dy * dy) || 1;
      age = tr.pa[j]; t = 1 - age / TRAIL_LIFE; if (t < 0) t = 0;
      /* tapers to a point at the tail, with a faint scallop so it reads as brushed, not ruled */
      hw = tr.w * scale * Math.pow(t, 0.75) * (1 + 0.1 * Math.sin(k * 1.3 + tr.px[j] * 0.05));
      sideL[k * 2] = tr.px[j] - dy / d * hw; sideL[k * 2 + 1] = tr.py[j] + dx / d * hw;
      sideR[k * 2] = tr.px[j] + dy / d * hw; sideR[k * 2 + 1] = tr.py[j] - dx / d * hw;
    }
    g.beginPath();
    g.moveTo(sideL[0], sideL[1]);
    for (k = 1; k < c; k++) g.lineTo(sideL[k * 2], sideL[k * 2 + 1]);
    for (k = c - 1; k >= 0; k--) g.lineTo(sideR[k * 2], sideR[k * 2 + 1]);
    g.closePath(); g.fill();
  }

  function drawTrails(g) {
    for (var i = 0; i < TRAILS; i++) {
      var tr = trails[i];
      if (!tr.on || tr.count < 2) continue;
      if (tr.add) g.globalCompositeOperation = 'lighter';
      g.globalAlpha = tr.add ? 0.42 : 0.62; g.fillStyle = tr.col; ribbon(g, tr, 1);
      g.globalAlpha = tr.add ? 0.6 : 0.75; g.fillStyle = tr.core; ribbon(g, tr, 0.4);
      if (tr.add) g.globalCompositeOperation = 'source-over';
    }
    g.globalAlpha = 1;
  }

  /* ------------------------------------------------------------------ scores ------------------------------------- */

  var SCORES = 24, scores = [], scoreGrad = {};
  for (var si = 0; si < SCORES; si++) scores.push({ on: false, text: '', font: '', x: 0, y: 0, age: 0, life: 1, size: 24, fill: '', big: false, rise: 40, tilt: 0, hw: 30, hh: 12, sum: 0, bump: -9 });
  var FONT = (FW.style && FW.style.font && FW.style.font.display) || 'ui-rounded, "Arial Rounded MT Bold", "Segoe UI", system-ui, sans-serif';

  /* Labels never sit on top of each other and never leave the screen:
     - block scores that come at the same moment and place are summed into one label;
     - a new label is moved up or to the side until its box is clear of the live ones;
     - every label is held inside the view (lastView is what fx.draw was last given). */
  var lastView = null, scoreZoom = 1, measure = null;
  function textWidth(font, text) {
    if (!measure) { try { measure = document.createElement('canvas').getContext('2d'); } catch (e) { measure = null; } }
    if (!measure) return text.length * 0.6 * (parseFloat(font.replace(/^\d+\s+/, '')) || 24);
    measure.font = font;
    return measure.measureText(text).width;
  }
  function scoreBox(s) { s.hw = textWidth(s.font, s.text) * 0.5 * scoreZoom + s.size * 0.14 * scoreZoom; s.hh = s.size * 0.5 * scoreZoom; }
  /* keep a label's centre (art px) so far inside the view that all of it shows; the top keeps clear of the HUD */
  function clampToView(s, x, y, out) {
    var v = lastView;
    out.x = x; out.y = y;
    if (!v || !(v.zoom > 0) || !(v.w > 0)) return out;
    var k = PX / v.zoom, m = 12 * k;
    var l = v.camX * PX - v.w * 0.5 * k + m + s.hw, r = v.camX * PX + v.w * 0.5 * k - m - s.hw;
    var t = -v.groundY * k + Math.min(64, v.h * 0.16) * k + s.hh, b = (v.h - v.groundY) * k - m - s.hh;
    out.x = l > r ? (l + r) / 2 : clamp(x, l, r);
    out.y = t > b ? (t + b) / 2 : clamp(y, t, b);
    return out;
  }
  var tmpPt = { x: 0, y: 0 };
  function scoreClear(s, x, y) {
    for (var i = 0; i < SCORES; i++) {
      var o = scores[i];
      if (!o.on || o === s || o.age > o.life - 0.2) continue;
      var dx = Math.abs(o.x - x) - (o.hw + s.hw) * 0.92, dyEnd = Math.abs((o.y - o.rise) - (y - s.rise)), dyNow = Math.abs((o.y - o.rise * outCubic(o.age / o.life)) - y);
      if (dx < 0 && Math.min(dyEnd, dyNow) < (o.hh + s.hh) * 0.95) return false;
    }
    return true;
  }
  function placeScore(s) {
    scoreBox(s);
    var c = clampToView(s, s.x, s.y, tmpPt), bx = c.x, by = c.y, j, k, w = s.hw * 2, h = s.hh * 2;
    s.x = bx; s.y = by;
    if (scoreClear(s, bx, by)) return;
    for (j = 1; j <= 4; j++) {
      for (k = 0; k < 3; k++) {
        var x = bx + (k === 0 ? 0 : (k === 1 ? 0.58 : -0.58) * w * (j < 3 ? 1 : 1.6)), y = by - (k === 0 ? j : j - 0.5) * h * 0.98;
        c = clampToView(s, x, y, tmpPt);
        if (scoreClear(s, c.x, c.y)) { s.x = c.x; s.y = c.y; return; }
      }
    }
  }

  function addScore(x, y, o) {
    var s = null, i, oldest = -1;
    var text = String(o && o.text !== undefined ? o.text : ''), val = parseFloat(text.replace(/[^0-9.]/g, '')) || 0;
    var big = !!(o && o.big) || val >= 1000, mid = !big && val >= 500;
    var fill = (o && (o.colour || o.color)) || (big ? '' : mid ? C.honeyHi : C.cream);
    /* a block score beside one that has only just appeared: one label with the sum */
    if (!big && val > 0 && /^\+\d+$/.test(text)) {
      for (i = 0; i < SCORES; i++) {
        var m = scores[i];
        if (m.on && m.sum > 0 && m.age < 0.3 && Math.abs(m.x - x) < 120 && Math.abs(m.y - y) < 120) {
          m.sum += val; m.text = '+' + m.sum; m.bump = m.age;
          if (m.sum >= 500 && m.size < 31) { m.size = 31; m.font = '800 31px ' + FONT; m.life = Math.max(m.life, 0.9); if (m.fill === C.cream) m.fill = fill === C.cream ? C.cream : C.honeyHi; }
          scoreBox(m);
          return;
        }
      }
    }
    for (i = 0; i < SCORES; i++) {
      if (!scores[i].on) { s = scores[i]; break; }
      if (oldest < 0 || scores[i].age / scores[i].life > scores[oldest].age / scores[oldest].life) oldest = i;
    }
    if (!s) s = scores[oldest];
    s.on = true; s.text = text; s.x = x; s.y = y; s.age = 0; s.big = big; s.bump = -9;
    s.sum = !big && /^\+\d+$/.test(text) ? val : 0;
    s.size = (o && o.size) || (big ? 42 : mid ? 31 : 25);
    s.life = big ? 1.25 : mid ? 0.9 : 0.75; s.rise = big ? 62 : 42;
    s.fill = fill;
    if (big && String(s.fill).toUpperCase() === C.honey.toUpperCase()) s.fill = '';     // big and honey: the gold gradient
    s.font = (big ? '900 ' : '800 ') + s.size + 'px ' + FONT;
    s.tilt = rnd(-0.12, 0.12);
    placeScore(s);
    x = s.x; y = s.y;
    if (big) {
      var p = spawn(T_GLOW, FRONT, ADD, x, y); p.spr = glowSprite(C.honey); p.size = 70; p.len = 0.4; p.life = 0.6; p.a = 0.55;
      for (i = 0; i < 6; i++) {
        p = spawn(T_STAR, FRONT, TOP, x + rnd(-30, 30), y + rnd(-14, 14));
        p.col = C.honey; p.col2 = C.spark; p.size = rnd(5, 9); p.life = rnd(0.5, 0.9); p.age = -rnd(0, 0.25);
        p.vx = rnd(-90, 90); p.vy = rnd(-150, -40); p.drag = 2.5; p.grav = 90; p.vr = rnd(-3, 3);
      }
    }
  }

  function drawScores(g, zoomFix) {
    scoreZoom = zoomFix;
    for (var i = 0; i < SCORES; i++) {
      var s = scores[i];
      if (!s.on) continue;
      var k = s.age / s.life, pop = outElastic(Math.min(1, s.age / 0.5)), fadeAt = 1 - 0.2 / s.life;
      var a = k > fadeAt ? 1 - (k - fadeAt) / (1 - fadeAt) : 1, sc = pop * (k > fadeAt ? 1 - 0.25 * (1 - a) : 1);
      var bu = s.age - s.bump;
      if (bu >= 0 && bu < 0.22) sc *= 1 + 0.22 * Math.sin(bu / 0.22 * Math.PI);       // the sum just grew
      if (sc <= 0.02) continue;
      var c = clampToView(s, s.x, s.y - s.rise * outCubic(k), tmpPt);
      g.save();
      g.translate(c.x, c.y);
      g.rotate(s.tilt * (1 - Math.min(1, s.age / 0.35)) * 2);
      g.scale(sc * zoomFix, sc * zoomFix);
      g.globalAlpha = a;
      g.font = s.font; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.miterLimit = 2;
      g.strokeStyle = C.ink; g.lineWidth = s.size * 0.24;
      g.strokeText(s.text, 0, s.size * 0.1);
      g.strokeText(s.text, 0, 0);
      if (s.big && !s.fill) {
        var key = s.size | 0, gr = scoreGrad[key];
        if (!gr) {
          gr = g.createLinearGradient(0, -s.size * 0.42, 0, s.size * 0.42);
          gr.addColorStop(0, C.honeyHi); gr.addColorStop(0.5, C.honey); gr.addColorStop(1, C.honeyShade);
          scoreGrad[key] = gr;
        }
        g.fillStyle = gr;
      } else g.fillStyle = s.fill;
      g.fillText(s.text, 0, 0);
      g.restore();
    }
  }

  /* ------------------------------------------------------------------ emitters ----------------------------------- */

  var fx = FW.fx = FW.fx || {};
  fx.shake = 0; fx.shakeX = 0; fx.shakeY = 0; fx.theme = fx.theme || 'meadow'; fx.count = 0;
  var clock = 0;

  function addShake(a) { fx.shake = Math.min(14, Math.max(fx.shake, a) + a * 0.35); }

  function dustColour() {
    var th = fx.theme, W = FW.style && FW.style.world && FW.style.world[th];
    if (th === 'snow') return C.snow;
    if (W && W.ground) return th === 'marsh' ? mix(W.ground.soilHi, C.shadeTint, 0.55) : mix(W.ground.soilHi, C.cream, 0.62);
    return mix('#C98D58', C.cream, 0.62);
  }

  function puffAt(layer, x, y, col, size, life) {
    var p = spawn(T_PUFF, layer, SOFT, x, y);
    p.spr = puffSprite(col, (Math.random() * 3) | 0); p.size = size; p.life = life;
    return p;
  }

  function emitDust(x, y, o) {
    var s = clamp((o && o.size) || 1, 0.25, 2.5), q = Math.sqrt(s), col = (o && (o.colour || o.color)) || dustColour();
    var dark = mix(col, C.shadow, 0.18), i, p, count = budget(Math.round(5 + 4 * s));
    for (i = 0; i < count; i++) {
      var side = i % 2 ? 1 : -1, f = rnd(0.35, 1);
      p = puffAt(i % 3 === 0 ? BACK : FRONT, x + side * rnd(2, 12) * q, y - rnd(1, 7), i % 4 === 3 ? dark : col, rnd(9, 17) * q * (1.15 - f * 0.4), rnd(0.42, 0.8));
      p.vx = side * f * 230 * q; p.vy = -rnd(8, 60) * q; p.drag = 4.2; p.grav = -30; p.a = 0.92;
    }
    count = budget(Math.round(3 * s));
    for (i = 0; i < count; i++) {
      p = spawn(T_MOTE, FRONT, SOLID, x + rnd(-10, 10), y - 3);
      p.col = dark; p.size = rnd(1.8, 3.4); p.life = rnd(0.35, 0.7);
      p.vx = rnd(-150, 150) * q; p.vy = -rnd(90, 240) * q; p.grav = GRAV; p.drag = 0.8;
    }
  }

  function emitPuff(x, y, o) {
    var kind = (o && o.kind) || 'gone', s = clamp(((o && o.size) || 0.55) * 1.8, 0.3, 4), i, p, count = budget(8);
    var col = (o && (o.colour || o.color)) || (kind === 'drill' || kind === 'slam' ? dustColour() : kind === 'hop' ? mix(C.pondHi, C.cream, 0.45) : kind === 'scatter' ? C.acornHi : C.cream);
    p = puffAt(FRONT, x, y, col, 22 * s, 0.4); p.a = 0.95;
    for (i = 0; i < count; i++) {
      var a = i / count * TAU + rnd(-0.3, 0.3), sp = rnd(90, 190) * s;
      p = puffAt(FRONT, x + Math.cos(a) * 6 * s, y + Math.sin(a) * 6 * s, i % 3 ? col : mix(col, C.shadeTint, 0.3), rnd(9, 15) * s, rnd(0.4, 0.7));
      p.vx = Math.cos(a) * sp; p.vy = Math.sin(a) * sp - 20; p.drag = 4.5; p.grav = -40;
    }
    if (kind === 'drill' || kind === 'slam') {                 // soil thrown up
      for (i = 0; i < budget(7); i++) {
        p = spawn(T_MOTE, FRONT, SOLID, x + rnd(-10, 10) * s, y + rnd(-10, 10) * s);
        p.col = i % 2 ? C.bark : C.barkHi; p.size = rnd(2.2, 4.2); p.life = rnd(0.45, 0.85);
        p.vx = rnd(-220, 220) * s; p.vy = rnd(-300, -40) * s; p.grav = GRAV; p.drag = 0.6;
      }
    } else if (kind === 'hop') {                                // pond water
      for (i = 0; i < budget(8); i++) {
        p = spawn(T_DROP, FRONT, SOLID, x + rnd(-8, 8) * s, y + rnd(-4, 8) * s);
        p.col = i % 2 ? C.pond : C.pondHi; p.col2 = C.light; p.size = rnd(3.4, 5.4); p.life = rnd(0.6, 1);
        p.vx = rnd(-200, 200) * s; p.vy = rnd(-60, 260) * s; p.grav = GRAV; p.drag = 0.5; p.ground = 2;
      }
    } else if (kind === 'dash' || kind === 'scatter') {         // leaves torn loose
      for (i = 0; i < budget(5); i++) {
        p = spawn(T_LEAF, FRONT, SOLID, x + rnd(-12, 12) * s, y + rnd(-12, 12) * s);
        p.col = kind === 'dash' ? C.leaf : C.honey; p.col2 = kind === 'dash' ? C.leafShade : C.russet; p.size = rnd(6, 10); p.life = rnd(0.7, 1.2);
        p.vx = rnd(-170, 170); p.vy = rnd(-190, 40); p.grav = 150; p.drag = 2.2; p.rot = rnd(0, TAU); p.vr = rnd(-7, 7); p.flut = rnd(50, 110);
      }
    }
    for (i = 0; i < 4; i++) {
      p = spawn(T_STAR, FRONT, TOP, x + rnd(-14, 14) * s, y + rnd(-14, 14) * s);
      p.col = C.light; p.col2 = C.white; p.size = rnd(3, 6) * s; p.life = rnd(0.3, 0.55); p.age = -rnd(0, 0.15);
      p.vx = rnd(-60, 60); p.vy = rnd(-80, 0); p.drag = 3;
    }
  }

  var DEB = {
    wood: { shape: 'splinter', colours: [C.wood, C.woodHi, C.woodShade, C.wood, '#F7D9A8'], dust: mix(C.woodHi, C.cream, 0.4) },
    stone: { shape: 'chip', colours: [C.stone, C.stoneHi, C.stoneShade, C.stone], dust: mix(C.stoneHi, C.cream, 0.25) },
    glass: { shape: 'shard', colours: [C.glass, C.glassHi, C.glass, C.glassShade], dust: C.glassHi }
  };

  function emitBreak(x, y, o) {
    o = o || {};
    var mat = DEB[o.mat] ? o.mat : (o.mat === 'ice' ? 'glass' : o.mat === 'rock' ? 'stone' : 'wood'), def = DEB[mat];
    var size = clamp(o.size || Math.max(o.w || 0, o.h || 0) || 1, 0.2, 4);
    var w = (o.w || size) * PX, h = (o.h || (o.w ? size : size * 0.45)) * PX;
    var ang = -(o.a || 0), ca = Math.cos(ang), sa = Math.sin(ang), small = !!o.small;
    var ivx = (o.vx || 0) * PX * 0.5, ivy = -(o.vy || 0) * PX * 0.5;
    var cols = def.colours, shape = def.shape, info = null, i, p, lx, ly, wx, wy, a, sp, col;
    if (FW.world && FW.world.debris) { try { info = FW.world.debris(o.mat || mat); } catch (e) { info = null; } }
    if (info && info.colours && info.colours.length) cols = info.colours;
    if (info && (info.shape === 'splinter' || info.shape === 'chip' || info.shape === 'shard')) shape = info.shape;
    var q = Math.sqrt(size), count = small ? 3 : budget(Math.round(clamp(7 + size * 7, 8, 24)));
    /* splinters are slivers, not planks: at most 0.3 m long, few, and they stay within about 2 m of the break */
    if (shape === 'splinter' && !small) { count = budget(Math.round(clamp(5 + size * 3.5, 6, 13))); ivx = clamp(ivx, -150, 150); ivy = clamp(ivy, -150, 150); }
    for (i = 0; i < count; i++) {
      lx = rnd(-0.5, 0.5) * w; ly = rnd(-0.5, 0.5) * h;
      wx = lx * ca - ly * sa; wy = lx * sa + ly * ca;
      a = Math.atan2(wy, wx) + rnd(-0.7, 0.7); sp = rnd(90, 330) * (0.75 + 0.25 * q);
      col = cols[i % cols.length];
      if (shape === 'splinter') {
        p = spawn(T_SPLINTER, FRONT, SOLID, x + wx, y + wy);
        p.len = Math.min(19, rnd(8, 16) * (0.75 + 0.25 * q)); p.size = rnd(2.0, 3.2); p.rot = ang + rnd(-0.5, 0.5); p.vr = rnd(7, 20) * (Math.random() < 0.5 ? -1 : 1);
        p.life = rnd(0.6, 1.0); p.bounce = 0.3; p.grav = GRAV; sp = rnd(70, 210);
      } else if (shape === 'chip') {
        p = spawn(T_CHIP, FRONT, SOLID, x + wx, y + wy);
        p.size = rnd(5, 11) * (0.7 + 0.3 * q); p.rot = rnd(0, TAU); p.vr = rnd(4, 11) * (Math.random() < 0.5 ? -1 : 1);
        p.life = rnd(1.1, 1.9); p.bounce = 0.52; p.grav = GRAV * 1.1; sp *= 0.8; p.v = (Math.random() * 3) | 0;
        p.col2 = mix(col, C.light, 0.4);
      } else {
        p = spawn(T_SHARD, FRONT, SOLID, x + wx, y + wy);
        p.size = rnd(7, 16) * (0.7 + 0.3 * q); p.rot = rnd(0, TAU); p.vr = rnd(8, 22) * (Math.random() < 0.5 ? -1 : 1);
        p.life = rnd(0.75, 1.25); p.bounce = 0.22; p.grav = GRAV * 0.9; p.v = (Math.random() * 3) | 0;
        p.col2 = C.white; p.spr = glowSprite(C.glassHi); p.len = rnd(2.5, 5);
      }
      p.col = col; p.ground = 1; p.drag = shape === 'splinter' ? 1.3 : 0.5;
      p.vx = Math.cos(a) * sp + ivx; p.vy = Math.sin(a) * sp - (shape === 'splinter' ? rnd(60, 150) : rnd(90, 230)) + ivy;
    }
    if (small) return;
    /* a breath of dust in the material's own colour */
    var dust = def.dust, dn = budget(mat === 'stone' ? 6 : mat === 'wood' ? 4 : 3);
    for (i = 0; i < dn; i++) {
      lx = rnd(-0.4, 0.4) * w; ly = rnd(-0.4, 0.4) * h;
      p = puffAt(i % 2 ? BACK : FRONT, x + lx * ca - ly * sa, y + lx * sa + ly * ca, i % 3 === 2 ? mix(dust, C.shadeTint, 0.3) : dust, rnd(10, 18) * q, rnd(0.4, 0.75));
      p.vx = rnd(-90, 90) + ivx * 0.4; p.vy = rnd(-90, 10) + ivy * 0.4; p.drag = 3.5; p.grav = -25; p.a = mat === 'glass' ? 0.6 : 0.9;
    }
    if (mat === 'stone') {
      for (i = 0; i < budget(6); i++) {
        p = spawn(T_MOTE, FRONT, SOLID, x + rnd(-0.4, 0.4) * w, y + rnd(-0.4, 0.4) * h);
        p.col = i % 2 ? C.stoneShade : C.stone; p.size = rnd(1.8, 3.2); p.life = rnd(0.5, 0.9);
        p.vx = rnd(-220, 220) + ivx; p.vy = rnd(-300, -40) + ivy; p.grav = GRAV; p.drag = 0.5;
      }
    } else if (mat === 'glass') {
      for (i = 0; i < budget(6); i++) {
        p = spawn(T_STAR, FRONT, TOP, x + rnd(-0.5, 0.5) * w, y + rnd(-0.5, 0.5) * h);
        p.col = C.glassHi; p.col2 = C.white; p.size = rnd(4, 9); p.life = rnd(0.3, 0.6); p.age = -rnd(0, 0.3);
        p.vx = rnd(-50, 50); p.vy = rnd(-70, 20); p.drag = 2; p.spr = glowSprite(C.glassHi);
      }
    } else {
      for (i = 0; i < budget(4); i++) {
        p = spawn(T_CHIP, FRONT, SOLID, x + rnd(-0.4, 0.4) * w, y + rnd(-0.4, 0.4) * h);
        p.col = i % 2 ? C.woodHi : C.wood; p.col2 = '#F7D9A8'; p.size = rnd(2.6, 4.2); p.life = rnd(0.6, 1.1); p.v = i % 3;
        p.rot = rnd(0, TAU); p.vr = rnd(-14, 14); p.ground = 1; p.bounce = 0.3; p.grav = GRAV; p.drag = 0.6;
        p.vx = rnd(-240, 240) + ivx; p.vy = rnd(-330, -60) + ivy;
      }
    }
    addShake(Math.min(2.5, 0.8 * size));
  }

  function sparkBurst(layer, x, y, count, speed0, speed1, col, core, a0, a1, life) {
    for (var i = 0; i < count; i++) {
      var a = rnd(a0, a1), sp = rnd(speed0, speed1), p = spawn(T_SPARK, layer, ADD, x, y);
      p.col = col; p.col2 = core; p.size = rnd(2.2, 4); p.life = rnd(0.55, 1) * life;
      p.vx = Math.cos(a) * sp; p.vy = Math.sin(a) * sp; p.grav = GRAV * 0.75; p.drag = 1.8; p.ground = 3;
    }
  }

  function ring(layer, pass, x, y, r0, r1, width, col, life, delay, alpha) {
    var p = spawn(T_RING, layer, pass, x, y);
    p.len = r0; p.size = r1; p.vr = width; p.col = col; p.life = life; p.age = -(delay || 0); p.a = alpha === undefined ? 1 : alpha;
    return p;
  }

  var FIRE = [C.spark, C.honey, C.honey, C.ember, C.ember, C.berry];
  var SMOKE_A = mix(C.inkSoft, C.shadeTint, 0.3), SMOKE_B = mix(C.inkSoft, C.shadeTint, 0.62);
  var GEAR_MATS = [[C.brass, C.brassHi], [C.copper, C.copperHi], [C.brass, C.brassHi], [C.iron, C.ironHi], [C.brassShade, C.brass], [C.copper, C.copperHi], [C.brass, C.brassHi]];

  /* the badger's landing: the ground jumps, nothing burns */
  function emitShock(x, y, s) {
    var i, p, dc = dustColour(), dark = mix(dc, C.shadow, 0.2);
    addShake(3 * s);
    p = spawn(T_GLOW, FRONT, ADD, x, y); p.spr = glowSprite(C.light); p.size = 150 * s; p.len = 0.5; p.life = 0.2; p.a = 0.7;
    ring(BACK, SOFT, x, y, 16 * s, 240 * s, 16 * s, C.light, 0.45, 0, 0.8);
    ring(FRONT, SOFT, x, y, 10 * s, 170 * s, 6 * s, C.cream, 0.36, 0.05, 0.7);
    for (i = 0; i < budget(14); i++) {
      var side = i % 2 ? 1 : -1;
      p = puffAt(i % 3 === 0 ? BACK : FRONT, x + side * rnd(6, 30), Math.min(y, -2) - rnd(0, 8), i % 4 === 3 ? dark : dc, rnd(13, 24) * s, rnd(0.5, 0.95));
      p.vx = side * rnd(140, 620) * s; p.vy = -rnd(5, 70); p.drag = 3.6; p.grav = -25; p.age = -rnd(0, 0.05);
    }
    for (i = 0; i < budget(12); i++) {
      p = spawn(i % 3 ? T_MOTE : T_CHIP, FRONT, SOLID, x + rnd(-30, 30) * s, Math.min(y, -3));
      p.col = i % 2 ? dark : mix(dc, C.shadow, 0.4); p.col2 = dc; p.size = i % 3 ? rnd(2, 3.8) : rnd(3.5, 6); p.v = i % 3; p.life = rnd(0.6, 1.1);
      p.vx = rnd(-260, 260) * s; p.vy = -rnd(180, 520) * s; p.grav = GRAV; p.drag = 0.5; p.rot = rnd(0, TAU); p.vr = rnd(-12, 12);
      if (i % 3 === 0) { p.ground = 1; p.bounce = 0.4; }
    }
  }

  function emitBoom(x, y, o) {
    var s = clamp(((o && o.size) || 2) / 2, 0.4, 2.5), i, p, a, sp;
    if (o && o.kind === 'shock') { emitShock(x, y, s); return; }
    addShake(5 * s);
    /* 1. the flash: white-hot for a blink, then honey */
    p = spawn(T_GLOW, FRONT, ADD, x, y); p.spr = glowSprite(C.light); p.size = 215 * s; p.len = 0.55; p.life = 0.16; p.a = 1;
    p = spawn(T_GLOW, FRONT, ADD, x, y); p.spr = glowSprite(C.honey); p.size = 190 * s; p.len = 0.35; p.life = 0.42; p.a = 0.85;
    p = spawn(T_GLOW, FRONT, ADD, x, y); p.spr = glowSprite(C.ember); p.size = 260 * s; p.len = 0.3; p.life = 0.7; p.a = 0.5;
    /* 2. shockwave: a fat cream ring behind the blocks, a thin hot one in front */
    ring(BACK, SOFT, x, y, 18 * s, 205 * s, 16 * s, C.light, 0.45, 0, 0.75);
    ring(FRONT, ADD, x, y, 10 * s, 150 * s, 7 * s, C.spark, 0.36, 0.04, 0.9);
    /* 3. the fireball: cel-shaded lobes, hottest in the middle, cooling to berry at the rim */
    for (i = 0; i < budget(13); i++) {
      a = rnd(0, TAU); sp = rnd(40, 330) * s;
      var heat = clamp(sp / (330 * s), 0, 0.999), col = FIRE[(heat * FIRE.length) | 0];
      p = puffAt(FRONT, x + Math.cos(a) * 8, y + Math.sin(a) * 8, col, rnd(24, 40) * s * (1.15 - heat * 0.5), rnd(0.34, 0.58));
      p.vx = Math.cos(a) * sp; p.vy = Math.sin(a) * sp - 40; p.drag = 5; p.grav = -110; p.age = -heat * 0.05;
    }
    p = puffAt(FRONT, x, y, C.spark, 44 * s, 0.34);
    /* 4. smoke that follows the fire up and thins away */
    for (i = 0; i < budget(11); i++) {
      a = rnd(0, TAU); sp = rnd(30, 190) * s;
      p = puffAt(i % 3 ? BACK : FRONT, x + Math.cos(a) * 14, y + Math.sin(a) * 14, i % 2 ? SMOKE_A : SMOKE_B, rnd(24, 44) * s, rnd(0.9, 1.7));
      p.vx = Math.cos(a) * sp; p.vy = Math.sin(a) * sp * 0.7 - 50; p.drag = 2.6; p.grav = -95; p.age = -rnd(0.1, 0.28); p.a = 0.9;
    }
    /* 5. sparks, embers and boomberry juice */
    sparkBurst(FRONT, x, y, budget(24), 320 * s, 980 * s, C.ember, C.spark, 0, TAU, 1);
    for (i = 0; i < budget(9); i++) {
      p = spawn(T_MOTE, FRONT, ADD, x + rnd(-40, 40) * s, y + rnd(-40, 30) * s);
      p.col = C.honey; p.spr = glowSprite(C.ember); p.size = rnd(2.5, 4.5); p.life = rnd(0.9, 1.8); p.age = -rnd(0.1, 0.4);
      p.vx = rnd(-70, 70); p.vy = rnd(-130, -30); p.drag = 1.2; p.grav = -40; p.v = 1;
    }
    for (i = 0; i < budget(12); i++) {
      a = rnd(-Math.PI, 0) + rnd(-0.3, 0.3); sp = rnd(200, 560) * s;
      p = spawn(T_DROP, FRONT, SOLID, x, y);
      p.col = i % 3 ? C.berry : C.berryShade; p.col2 = C.berryHi; p.size = rnd(3.2, 6.5); p.life = rnd(1, 1.6);
      p.vx = Math.cos(a) * sp; p.vy = Math.sin(a) * sp - 120; p.grav = GRAV; p.drag = 0.6; p.ground = 2;
    }
    /* 6. if it went off near the ground, a skirt of dust races outwards */
    if (y > -120 * s) {
      var dc = dustColour();
      for (i = 0; i < budget(10); i++) {
        var side = i % 2 ? 1 : -1;
        p = puffAt(i % 2 ? BACK : FRONT, x + side * rnd(10, 40), -rnd(2, 10), dc, rnd(12, 22) * s, rnd(0.5, 0.95));
        p.vx = side * rnd(160, 520) * s; p.vy = -rnd(5, 50); p.drag = 3.6; p.grav = -20; p.age = -rnd(0, 0.06);
      }
    }
  }

  function emitFlash(x, y, o) {
    var s = clamp(((o && o.size) || 2.7) / 2.7, 0.3, 3), col = (o && (o.colour || o.color)) || C.glow, i, p, a;
    addShake(1.5 * s);
    p = spawn(T_GLOW, FRONT, ADD, x, y); p.spr = glowSprite(C.light); p.size = 150 * s; p.len = 0.5; p.life = 0.2;
    p = spawn(T_GLOW, FRONT, ADD, x, y); p.spr = glowSprite(col); p.size = 215 * s; p.len = 0.3; p.life = 0.55; p.a = 0.8;
    ring(FRONT, ADD, x, y, 12 * s, 170 * s, 9 * s, col, 0.42, 0, 0.9);
    ring(FRONT, ADD, x, y, 6 * s, 110 * s, 5 * s, C.glowHi, 0.5, 0.08, 0.7);
    for (i = 0; i < 12; i++) {
      a = i / 12 * TAU + rnd(-0.12, 0.12);
      p = spawn(T_SPARK, FRONT, ADD, x + Math.cos(a) * 14 * s, y + Math.sin(a) * 14 * s);
      p.col = col; p.col2 = C.glowHi; p.size = rnd(3, 4.6); p.life = rnd(0.28, 0.5);
      p.vx = Math.cos(a) * rnd(380, 720) * s; p.vy = Math.sin(a) * rnd(380, 720) * s; p.drag = 4.5;
    }
    for (i = 0; i < budget(9); i++) {
      a = rnd(0, TAU);
      p = spawn(T_STAR, FRONT, TOP, x + Math.cos(a) * rnd(20, 90) * s, y + Math.sin(a) * rnd(20, 90) * s);
      p.col = C.glowHi; p.col2 = C.white; p.spr = glowSprite(col); p.size = rnd(5, 11) * s; p.life = rnd(0.35, 0.7); p.age = -rnd(0.03, 0.3);
      p.vx = Math.cos(a) * 30; p.vy = Math.sin(a) * 30; p.drag = 2; p.vr = rnd(-2, 2);
    }
  }

  function emitSparks(x, y, o) {
    o = o || {};
    var count = budget(o.count || 9), col = o.colour || o.color || C.ember, dir = (o.vx || o.vy) ? Math.atan2(-(o.vy || 0), o.vx || 0) : -Math.PI / 2;
    var spread = (o.vx || o.vy) ? 0.9 : Math.PI, s = clamp((o.size || 0.45) * 2.2, 0.5, 2.6);
    sparkBurst(FRONT, x, y, count, 160 * s, 520 * s, col, C.spark, dir - spread, dir + spread, 0.7);
    var p = spawn(T_GLOW, FRONT, ADD, x, y); p.spr = glowSprite(C.spark); p.size = 46 * s; p.len = 0.5; p.life = 0.16; p.a = 0.9;
  }

  function emitGears(x, y, o) {
    var s = clamp(o && o.size ? o.size / 0.4 : ((o && o.kind) === 'boss' ? 1.8 : (o && o.kind) === 'big' ? 1.3 : 1), 0.5, 3), i, p, a, sp;
    var mats = GEAR_MATS;
    addShake(2 * s);
    for (i = 0; i < budget(Math.round(5 + 2 * s)); i++) {
      a = -Math.PI / 2 + rnd(-1.25, 1.25); sp = rnd(210, 520) * Math.sqrt(s);
      p = spawn(T_GEAR, FRONT, SOLID, x + rnd(-10, 10) * s, y + rnd(-10, 10) * s);
      p.col = mats[i % mats.length][0]; p.col2 = mats[i % mats.length][1]; p.v = i % 3;
      p.size = (i === 0 ? 13 : rnd(6, 11)) * s; p.life = rnd(1.4, 2.2); p.rot = rnd(0, TAU);
      p.vx = Math.cos(a) * sp; p.vy = Math.sin(a) * sp; p.vr = (p.vx > 0 ? 1 : -1) * rnd(6, 16);
      p.grav = GRAV; p.drag = 0.35; p.ground = 1; p.bounce = 0.5;
    }
    for (i = 0; i < 2; i++) {
      a = -Math.PI / 2 + (i ? 1 : -1) * rnd(0.3, 0.9); sp = rnd(300, 520);
      p = spawn(T_SPRING, FRONT, SOLID, x, y);
      p.col = C.ironHi; p.size = rnd(5, 6.5) * s; p.len = rnd(20, 28) * s; p.life = rnd(1.5, 2.1); p.rot = rnd(0, TAU);
      p.vx = Math.cos(a) * sp; p.vy = Math.sin(a) * sp; p.vr = rnd(-9, 9); p.grav = GRAV; p.drag = 0.3; p.ground = 1; p.bounce = 0.72;
    }
    for (i = 0; i < budget(6); i++) {
      a = rnd(-Math.PI, 0); sp = rnd(180, 460);
      p = spawn(T_BOLT, FRONT, SOLID, x, y);
      p.col = i % 2 ? C.brassHi : C.ironHi; p.size = rnd(2.4, 3.6) * Math.sqrt(s); p.life = rnd(0.9, 1.5);
      p.vx = Math.cos(a) * sp; p.vy = Math.sin(a) * sp - 80; p.grav = GRAV; p.drag = 0.4; p.ground = 1; p.bounce = 0.55;
    }
    /* the puff of steam: quick, pale, straight up */
    for (i = 0; i < budget(8); i++) {
      p = puffAt(i % 3 === 0 ? BACK : FRONT, x + rnd(-12, 12) * s, y + rnd(-10, 8) * s, i % 3 === 1 ? C.snowShade : C.snow, rnd(12, 22) * s, rnd(0.5, 0.95));
      p.vx = rnd(-70, 70); p.vy = -rnd(60, 250); p.drag = 2.8; p.grav = -60; p.age = -i * 0.025; p.a = 0.92;
    }
    sparkBurst(FRONT, x, y, 6, 180, 420, C.ember, C.spark, -Math.PI, 0, 0.6);
    ring(FRONT, ADD, x, y, 8 * s, 70 * s, 5 * s, C.porthole, 0.3, 0, 0.7);
    p = spawn(T_GLOW, FRONT, ADD, x, y); p.spr = glowSprite(C.porthole); p.size = 70 * s; p.len = 0.4; p.life = 0.25; p.a = 0.7;
  }

  function emitStars(x, y, o) {
    var count = budget((o && o.count) || 9), s = clamp(((o && o.size) || 0.42) * 2.4, 0.4, 4), col = (o && (o.colour || o.color)) || C.honey, i, p, a, sp;
    p = spawn(T_GLOW, FRONT, ADD, x, y); p.spr = glowSprite(col); p.size = 64 * s; p.len = 0.4; p.life = 0.35; p.a = 0.6;
    for (i = 0; i < count; i++) {
      a = i / count * TAU + rnd(-0.35, 0.35); sp = rnd(90, 300) * Math.sqrt(s);
      if (i % 4 === 0) {
        p = spawn(T_STAR5, FRONT, TOP, x, y);
        p.col = col; p.col2 = mix(col, C.light, 0.55); p.size = rnd(6.5, 9.5) * s; p.life = rnd(0.8, 1.2); p.grav = 380; p.vr = rnd(-6, 6);
        p.vx = Math.cos(a) * sp * 0.9; p.vy = Math.sin(a) * sp * 0.9 - 130; p.drag = 1.6;
      } else {
        p = spawn(T_STAR, FRONT, TOP, x, y);
        p.col = col; p.col2 = C.spark; p.spr = glowSprite(col); p.size = rnd(6, 12) * s; p.life = rnd(0.5, 0.95); p.grav = 50; p.vr = rnd(-3, 3);
        p.vx = Math.cos(a) * sp; p.vy = Math.sin(a) * sp - 40; p.drag = 3.2; p.age = -rnd(0, 0.08);
      }
      p.rot = rnd(0, TAU);
    }
  }

  var CONF = [[C.honey, C.honeyShade], [C.berry, C.berryShade], [C.leaf, C.leafShade], [C.porthole, '#2A7F93'], [C.russet, '#AB4F1F'],
    [C.cream, C.creamShade], [C.plumHi, C.plum], [C.glassHi, C.glass], [C.honeyHi, C.honey]];
  function emitConfetti(x, y, o) {
    var spread = ((o && o.w) || 0) * PX, count = budget((o && o.count) || Math.round(70 + spread / PX * 5)), i, p, a, sp, c;
    for (i = 0; i < count; i++) {
      a = -Math.PI / 2 + rnd(-1, 1) * rnd(0.2, 1.15); sp = rnd(260, 900);
      c = CONF[(Math.random() * CONF.length) | 0];
      var kind = i % 7 === 0 ? T_LEAF : T_CONF;
      p = spawn(kind, FRONT, SOLID, x + rnd(-0.5, 0.5) * spread, y);
      p.col = c[0]; p.col2 = c[1];
      p.size = kind === T_LEAF ? rnd(8, 12) : rnd(6.5, 10.5); p.len = rnd(1.2, 2.1); p.v = i % 5 === 0 ? 1 : 0;
      p.life = rnd(2.2, 3.6); p.age = -rnd(0, 0.12);
      p.vx = Math.cos(a) * sp; p.vy = Math.sin(a) * sp; p.grav = 210; p.drag = 2.1;
      p.rot = rnd(0, TAU); p.vr = rnd(-8, 8); p.flut = rnd(60, 150);
    }
    for (i = 0; i < 6; i++) {
      p = spawn(T_STAR, FRONT, TOP, x + rnd(-0.5, 0.5) * spread + rnd(-40, 40), y - rnd(10, 90));
      p.col = C.honey; p.col2 = C.spark; p.spr = glowSprite(C.honey); p.size = rnd(7, 12); p.life = rnd(0.5, 0.9); p.age = -rnd(0, 0.4);
      p.vy = -rnd(20, 80); p.drag = 2;
    }
  }

  fx.emit = function (kind, x, y, o) {
    var X = x * PX, Y = -y * PX;
    switch (kind) {
      case 'trail': trailPoint(X, Y, o); break;
      case 'dust': emitDust(X, Y, o); break;
      case 'puff': emitPuff(X, Y, o); break;
      case 'break': emitBreak(X, Y, o); break;
      case 'boom': emitBoom(X, Y, o); break;
      case 'flash': emitFlash(X, Y, o); break;
      case 'sparks': emitSparks(X, Y, o); break;
      case 'gears': emitGears(X, Y, o); break;
      case 'stars': emitStars(X, Y, o); break;
      case 'score': addScore(X, Y, o); break;
      case 'confetti': emitConfetti(X, Y, o); break;
      default: break;
    }
  };

  fx.clear = function () {
    n = 0; fx.count = 0; fx.shake = 0; fx.shakeX = 0; fx.shakeY = 0;
    for (var i = 0; i < TRAILS; i++) trails[i].on = false;
    for (i = 0; i < SCORES; i++) scores[i].on = false;
    for (i = 0; i < 8; i++) passCount[i] = 0;
  };

  /* ------------------------------------------------------------------ update ------------------------------------- */

  fx.update = function (dt) {
    if (!(dt > 0)) return;
    if (dt > 0.05) dt = 0.05;
    clock += dt; tick++;
    var i, j = 0, p, d, q;
    for (i = 0; i < 8; i++) passCount[i] = 0;
    for (i = 0; i < n; i++) {
      p = P[i];
      p.age += dt;
      if (p.age >= p.life) continue;
      if (p.age >= 0 && !p.rest) {
        p.vy += p.grav * dt;
        if (p.drag) { d = 1 - p.drag * dt; if (d < 0) d = 0; p.vx *= d; p.vy *= d; }
        if (p.flut) p.vx += Math.sin(p.age * 6.5 + p.seed) * p.flut * dt * 6;
        p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt;
        if (p.ground && p.vy > 0 && p.y > -p.size * 0.45) {
          p.y = -p.size * 0.45;
          if (p.ground === 3) {                     // a spark dies where it lands
            p.life = p.age;
          } else if (p.ground === 2) {                     // a juice drop: splat and soak away
            p.rest = 1; p.vx = 0; p.vy = 0; p.life = p.age + 0.3; p.len = p.age;
          } else if (p.vy < 70) {
            p.rest = 1; p.vx = 0; p.vy = 0; p.vr = 0;
            if (p.type === T_SPLINTER) p.rot = Math.round(p.rot / Math.PI) * Math.PI + (p.seed - Math.PI) * 0.04;
          } else {
            p.vy = -p.vy * p.bounce; p.vx *= 0.72; p.vr *= -0.55;
          }
        }
      }
      passCount[p.layer * 4 + p.pass]++;
      if (i !== j) { q = P[j]; P[j] = p; P[i] = q; }
      j++;
    }
    n = j; fx.count = n;
    updateTrails(dt);
    for (i = 0; i < SCORES; i++) { var s = scores[i]; if (s.on) { s.age += dt; if (s.age >= s.life) s.on = false; } }
    /* shake: a decaying number, plus a ready-made wobble for whoever wants one */
    if (fx.shake > 0) {
      fx.shake *= Math.exp(-6.5 * dt);
      if (fx.shake < 0.08) fx.shake = 0;
    } else fx.shake = 0;
    fx.shakeX = fx.shake * (Math.sin(clock * 71.3) * 0.65 + Math.sin(clock * 113.1 + 1.7) * 0.35);
    fx.shakeY = fx.shake * (Math.sin(clock * 83.7 + 0.6) * 0.65 + Math.sin(clock * 127.9 + 2.9) * 0.35);
  };

  /* ------------------------------------------------------------------ draw --------------------------------------- */

  function shrink(k, from) { if (k <= from) return 1; k = (k - from) / (1 - from); return 1 - k * k; }

  fx.draw = function (g, layer, v) {
    var L = layer === 'back' ? BACK : FRONT, x0 = -1e9, x1 = 1e9, pass, i, p, k, r, s, a, c, sn, SH;
    if (v && v.zoom > 0 && v.w > 0) {
      var half = v.w / v.zoom * 0.5 * PX + 260;
      x0 = v.camX * PX - half; x1 = v.camX * PX + half;
    }
    g.save();
    g.lineCap = 'round'; g.lineJoin = 'round';
    if (L === BACK) drawTrails(g);
    SH = shapes();
    for (pass = 0; pass < 4; pass++) {
      if (!passCount[L * 4 + pass]) continue;
      if (pass === ADD) g.globalCompositeOperation = 'lighter';
      for (i = 0; i < n; i++) {
        p = P[i];
        if (p.pass !== pass || p.layer !== L || p.age < 0 || p.x < x0 || p.x > x1) continue;
        k = p.age / p.life;
        switch (p.type) {
          case T_PUFF:
            s = k < 0.22 ? outBack(k / 0.22) : 1;
            r = p.size * s * shrink(k, 0.3);
            if (r < 0.6) break;
            g.globalAlpha = p.a;
            g.drawImage(p.spr, p.x - r, p.y - r, r * 2, r * 2);
            break;
          case T_GLOW:
            r = p.size * (p.len + (1 - p.len) * outCubic(k));
            g.globalAlpha = p.a * (1 - k) * (1 - k);
            g.drawImage(p.spr, p.x - r, p.y - r, r * 2, r * 2);
            break;
          case T_SPARK:
            s = 0.045 * (1 - k * 0.6); r = p.size * (1 - k);
            if (r < 0.3) break;
            g.globalAlpha = 0.9;
            g.strokeStyle = p.col; g.lineWidth = r * 1.9;
            g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(p.x - p.vx * s, p.y - p.vy * s); g.stroke();
            g.strokeStyle = p.col2; g.lineWidth = r * 0.8;
            g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(p.x - p.vx * s * 0.55, p.y - p.vy * s * 0.55); g.stroke();
            break;
          case T_RING:
            s = outCubic(k); r = p.len + (p.size - p.len) * s; a = p.vr * (1 - s);
            if (a < 0.3) break;
            g.globalAlpha = p.a * (1 - k);
            g.strokeStyle = p.col; g.lineWidth = a;
            g.beginPath(); g.arc(p.x, p.y, r, 0, TAU); g.stroke();
            break;
          case T_SPLINTER:
            s = shrink(k, 0.5); r = p.len * 0.5 * s;
            c = Math.cos(p.rot) * r; sn = Math.sin(p.rot) * r;
            g.globalAlpha = 1;
            g.strokeStyle = C.ink; g.lineWidth = (p.size + 2.6) * (0.4 + 0.6 * s);
            g.beginPath(); g.moveTo(p.x - c, p.y - sn); g.lineTo(p.x + c, p.y + sn); g.stroke();
            g.strokeStyle = p.col; g.lineWidth = p.size * (0.4 + 0.6 * s);
            g.beginPath(); g.moveTo(p.x - c * 0.93, p.y - sn * 0.93); g.lineTo(p.x + c * 0.93, p.y + sn * 0.93); g.stroke();
            break;
          case T_CHIP:
            s = p.size * shrink(k, 0.75);
            if (s < 0.4) break;
            g.globalAlpha = 1;
            g.save(); g.translate(p.x, p.y); g.rotate(p.rot); g.scale(s, s);
            g.fillStyle = p.col; g.fill(SH.chip[p.v]);
            g.fillStyle = p.col2; g.fill(SH.chipHi[p.v]);
            g.strokeStyle = C.ink; g.lineWidth = 2 / s; g.stroke(SH.chip[p.v]);
            g.restore();
            break;
          case T_SHARD:
            s = p.size * shrink(k, 0.55);
            if (s < 0.4) break;
            a = Math.sin(p.rot * 0.9 + p.seed);            // the pane turning towards the light
            g.globalAlpha = k > 0.5 ? 1 - (k - 0.5) * 1.3 : 1;
            g.save(); g.translate(p.x, p.y); g.rotate(p.rot); g.scale(s, s * (0.45 + 0.55 * Math.abs(Math.cos(p.age * p.len + p.seed))));
            g.fillStyle = a > 0.72 ? C.white : p.col; g.fill(SH.shard[p.v]);
            g.fillStyle = C.glassHi; g.fill(SH.shardHi[p.v]);
            g.strokeStyle = a > 0.72 ? C.white : C.glassShade; g.lineWidth = 1.5 / s; g.stroke(SH.shard[p.v]);
            g.restore();
            if (a > 0.72) {
              g.globalCompositeOperation = 'lighter'; g.globalAlpha *= 0.5;
              r = s * 1.5; g.drawImage(p.spr, p.x - r, p.y - r, r * 2, r * 2);
              g.globalCompositeOperation = 'source-over';
            }
            break;
          case T_GEAR:
            s = p.size * shrink(k, 0.8);
            if (s < 0.4) break;
            g.globalAlpha = 1;
            g.save(); g.translate(p.x, p.y); g.rotate(p.rot); g.scale(s, s);
            g.fillStyle = p.col; g.fill(SH.gear[p.v], 'evenodd');
            g.strokeStyle = C.ink; g.lineWidth = 2.2 / s; g.stroke(SH.gear[p.v]);
            g.restore();
            g.strokeStyle = p.col2; g.lineWidth = Math.max(1, s * 0.16);
            g.beginPath(); g.arc(p.x, p.y, s * 0.52, Math.PI * 1.02, Math.PI * 1.55); g.stroke();
            break;
          case T_SPRING:
            s = shrink(k, 0.8);
            r = p.len * s * (1 + 0.42 * Math.exp(-2.2 * p.age) * Math.cos(p.age * 34));   // it boings as it flies
            a = p.size * s;
            g.globalAlpha = 1;
            g.save(); g.translate(p.x, p.y); g.rotate(p.rot);
            for (c = 0; c < 2; c++) {
              g.strokeStyle = c ? p.col : C.ink; g.lineWidth = (c ? 2.2 : 5) * (0.5 + 0.5 * s);
              g.beginPath(); g.moveTo(-r / 2, 0);
              for (sn = 1; sn < 8; sn++) g.lineTo(-r / 2 + r * sn / 8, (sn % 2 ? -a : a));
              g.lineTo(r / 2, 0); g.stroke();
            }
            g.restore();
            break;
          case T_BOLT:
            r = p.size * shrink(k, 0.75);
            if (r < 0.4) break;
            g.globalAlpha = 1;
            g.fillStyle = p.col; g.strokeStyle = C.ink; g.lineWidth = 2;
            g.beginPath(); g.arc(p.x, p.y, r, 0, TAU); g.fill(); g.stroke();
            break;
          case T_STAR:
            s = k < 0.3 ? outBack(k / 0.3) : 1;
            s = p.size * s * shrink(k, 0.35) * (1 + 0.15 * Math.sin(p.age * 22 + p.seed));
            if (s < 0.4) break;
            if (p.spr) {
              g.globalCompositeOperation = 'lighter'; g.globalAlpha = 0.38;
              r = s * 1.7; g.drawImage(p.spr, p.x - r, p.y - r, r * 2, r * 2);
              g.globalCompositeOperation = 'source-over';
            }
            g.globalAlpha = 1;
            g.save(); g.translate(p.x, p.y); g.rotate(p.rot * 0.25); g.scale(s, s);
            g.fillStyle = p.col; g.fill(SH.spark);
            g.scale(0.52, 0.52); g.fillStyle = p.col2; g.fill(SH.spark);
            g.restore();
            break;
          case T_STAR5:
            s = k < 0.25 ? outBack(k / 0.25) : 1;
            s = p.size * s * shrink(k, 0.6);
            if (s < 0.4) break;
            g.globalAlpha = 1;
            g.save(); g.translate(p.x, p.y); g.rotate(p.rot); g.scale(s, s);
            g.fillStyle = p.col; g.strokeStyle = C.ink; g.lineWidth = 2.2 / s;
            g.stroke(SH.star5); g.fill(SH.star5);
            g.scale(0.5, 0.5); g.translate(-0.3, -0.35); g.fillStyle = p.col2; g.fill(SH.star5);
            g.restore();
            break;
          case T_LEAF:
            s = p.size * shrink(k, 0.7);
            if (s < 0.4) break;
            g.globalAlpha = 1;
            g.save(); g.translate(p.x, p.y); g.rotate(p.rot + Math.sin(p.age * 5 + p.seed) * 0.6);
            g.scale(s, s * (0.5 + 0.5 * Math.abs(Math.cos(p.age * 4.3 + p.seed))));
            g.fillStyle = p.col; g.fill(SH.leaf);
            g.fillStyle = p.col2; g.fill(SH.leafHalf);
            g.restore();
            break;
          case T_MOTE:
            r = p.size * (1 - k * k);
            if (r < 0.3) break;
            if (p.spr) {
              a = p.v ? 0.6 + 0.4 * Math.sin(p.age * 26 + p.seed) : 1;
              g.globalAlpha = 0.75 * a;
              g.drawImage(p.spr, p.x - r * 3.4, p.y - r * 3.4, r * 6.8, r * 6.8);
              g.globalAlpha = a;
            } else g.globalAlpha = 1;
            g.fillStyle = p.col;
            g.beginPath(); g.arc(p.x, p.y, r, 0, TAU); g.fill();
            break;
          case T_CONF:
            s = shrink(k, 0.8);
            c = Math.cos(p.age * (5 + p.flut * 0.03) + p.seed);
            g.globalAlpha = 1;
            g.save(); g.translate(p.x, p.y); g.rotate(p.rot);
            g.fillStyle = c > 0 ? p.col : p.col2;
            a = p.size * s; r = a * p.len;
            if (p.v) { g.beginPath(); g.ellipse(0, 0, a * 0.8, Math.max(0.5, a * 0.8 * Math.abs(c)), 0, 0, TAU); g.fill(); }
            else g.fillRect(-r / 2, -a * Math.abs(c) / 2 - 0.4, r, a * Math.abs(c) + 0.8);
            g.restore();
            break;
          case T_DROP:
            g.globalAlpha = 1;
            g.fillStyle = p.col; g.strokeStyle = C.ink; g.lineWidth = 2;
            if (p.rest) {
              s = 1 - (p.age - p.len) / (p.life - p.len);
              g.beginPath(); g.ellipse(p.x, p.y + p.size * 0.4, p.size * (1.9 - 0.6 * s), Math.max(0.4, p.size * 0.5 * s), 0, 0, TAU); g.fill(); g.stroke();
            } else {
              a = Math.atan2(p.vy, p.vx); s = Math.min(0.6, Math.sqrt(p.vx * p.vx + p.vy * p.vy) / 900);
              g.beginPath(); g.ellipse(p.x, p.y, p.size * (1 + s), p.size * (1 - s * 0.45), a, 0, TAU); g.fill(); g.stroke();
              g.fillStyle = p.col2;
              g.beginPath(); g.arc(p.x - p.size * 0.3, p.y - p.size * 0.32, p.size * 0.28, 0, TAU); g.fill();
            }
            break;
        }
      }
      if (pass === ADD) g.globalCompositeOperation = 'source-over';
    }
    g.globalAlpha = 1;
    /* scores are lettering: when the camera is far out they are drawn larger so they can still be read */
    if (L === FRONT) { lastView = v || null; drawScores(g, v && v.zoom > 0 ? clamp(46 / v.zoom, 1, 1.7) : 1); }
    g.restore();
  };

  /* ================================================================== SOUND ====================================== */

  var A = FW.audio = FW.audio || {};
  var AC = window.AudioContext || window.webkitAudioContext;
  var SFX_VOL = 0.8, MUSIC_VOL = 0.5, MAX_VOICES = 12;
  var live = null, mutedSound = false, mutedMusic = false, wanted = null, player = null, timer = null;
  var EMPTY = {};

  /* A rig is the whole signal chain on one context, so exactly the same code can play aloud or be rendered offline.
     sfx ─┐                    ┌─ (dry) ─┐
     music ┴→ small reverb send ┴─────────┴→ compressor → soft limiter → out          raw = buses straight to out */
  function makeRig(ctx, raw) {
    var R = { ctx: ctx, voices: [], last: {}, starN: 0, starT: -10, stA: 0, stT: -10 };
    R.sfx = ctx.createGain(); R.sfx.gain.value = SFX_VOL;
    R.mus = ctx.createGain(); R.mus.gain.value = MUSIC_VOL;
    var len = ctx.sampleRate * 2, buf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0), i;
    for (i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    R.noise = buf;
    if (raw) { R.sfx.connect(ctx.destination); R.mus.connect(ctx.destination); return R; }
    var comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14; comp.knee.value = 10; comp.ratio.value = 4; comp.attack.value = 0.006; comp.release.value = 0.22;
    /* soft limiter: straight line up to 0.7, then a gentle shoulder that never reaches 1 (input range is ±2) */
    /* 0.5 maps a signal of ±2 onto the shaper's ±1 input; 0.7 takes back the make-up gain the compressor adds by itself */
    var half = ctx.createGain(); half.gain.value = 0.5 * 0.7;
    var shaper = ctx.createWaveShaper(), N = 2049, curve = new Float32Array(N);
    for (i = 0; i < N; i++) {
      var x = (i / (N - 1) * 2 - 1) * 2, ax = Math.abs(x), y = ax < 0.7 ? ax : 0.7 + 0.27 * Math.tanh((ax - 0.7) / 0.27);
      curve[i] = x < 0 ? -y : y;
    }
    shaper.curve = curve;
    /* a short, dark room so nothing sounds as if it were in a cupboard */
    var rl = Math.floor(ctx.sampleRate * 1.3), ir = ctx.createBuffer(2, rl, ctx.sampleRate);
    for (var ch = 0; ch < 2; ch++) {
      var r = ir.getChannelData(ch), lp = 0;
      for (i = 0; i < rl; i++) {
        var t = i / rl, w = (Math.random() * 2 - 1) * Math.pow(1 - t, 3.2) * (i < 400 ? i / 400 : 1);
        lp += (w - lp) * (0.55 - 0.4 * t); r[i] = lp;
      }
    }
    var conv = ctx.createConvolver(); conv.buffer = ir;
    var sendS = ctx.createGain(); sendS.gain.value = 0.1;
    var sendM = ctx.createGain(); sendM.gain.value = 0.22;
    var wet = ctx.createGain(); wet.gain.value = 0.9;
    R.sfx.connect(comp); R.mus.connect(comp);
    R.sfx.connect(sendS); R.mus.connect(sendM); sendS.connect(conv); sendM.connect(conv); conv.connect(wet); wet.connect(comp);
    comp.connect(half); half.connect(shaper); shaper.connect(ctx.destination);
    return R;
  }

  /* ---- building blocks ---- */

  function vgain(R, vol, dest) { var g = R.ctx.createGain(); g.gain.value = vol; g.connect(dest || R.sfx); return g; }

  /* One oscillator with a pitch glide f0 → f1 and a pluck envelope (fast rise, exponential fall). */
  function tone(R, out, type, t, dur, f0, f1, vol, atk, bend) {
    var c = R.ctx, o = c.createOscillator(), g = c.createGain();
    atk = atk || 0.004;
    o.type = type; o.frequency.setValueAtTime(f0, t);
    if (f1 && f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + (bend || dur));
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + atk);
    g.gain.exponentialRampToValueAtTime(0.0001, t + Math.max(dur, atk + 0.01));
    o.connect(g); g.connect(out); o.start(t); o.stop(t + dur + 0.05);
    return o;
  }
  /* Filtered noise with the same envelope; the filter frequency can glide. Returns the filter. */
  function noise(R, out, t, dur, vol, ftype, f0, f1, q, atk) {
    var c = R.ctx, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    atk = atk || 0.003;
    s.buffer = R.noise; s.loop = true;
    f.type = ftype; f.frequency.setValueAtTime(f0, t); f.Q.value = q || 0.7;
    if (f1 && f1 !== f0) f.frequency.exponentialRampToValueAtTime(f1, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + atk);
    g.gain.exponentialRampToValueAtTime(0.0001, t + Math.max(dur, atk + 0.01));
    s.connect(f); f.connect(g); g.connect(out); s.start(t, Math.random() * 1.5); s.stop(t + dur + 0.05);
    return f;
  }
  /* Vibrato or wobble on an oscillator's pitch. */
  function wobble(R, osc, t, dur, rate, depth, rate1) {
    var c = R.ctx, l = c.createOscillator(), g = c.createGain();
    l.frequency.setValueAtTime(rate, t);
    if (rate1) l.frequency.linearRampToValueAtTime(rate1, t + dur);
    g.gain.value = depth; l.connect(g); g.connect(osc.frequency); l.start(t); l.stop(t + dur + 0.05);
  }
  /* A small bell: a fundamental and three inharmonic partials that die at different speeds. */
  function bell(R, out, t, f, vol, dur) {
    tone(R, out, 'sine', t, dur, f, f, vol, 0.003);
    tone(R, out, 'sine', t, dur * 0.7, f * 2.005, f * 2.005, vol * 0.34, 0.003);
    tone(R, out, 'sine', t, dur * 0.42, f * 3.01, f * 3.01, vol * 0.16, 0.002);
    tone(R, out, 'sine', t, dur * 0.2, f * 4.23, f * 4.23, vol * 0.1, 0.002);
  }
  /* A sustained note (rise, hold, fall) for the fanfare and the tunes. */
  function held(R, out, type, t, dur, f, vol, atk, rel, lpf) {
    var c = R.ctx, o = c.createOscillator(), g = c.createGain(), end = t + dur, node = o;
    o.type = type; o.frequency.setValueAtTime(f, t);
    if (lpf) { var fl = c.createBiquadFilter(); fl.type = 'lowpass'; fl.frequency.value = lpf; fl.Q.value = 0.8; o.connect(fl); node = fl; }
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + atk);
    g.gain.setValueAtTime(vol, Math.max(t + atk, end - 0.01));
    g.gain.linearRampToValueAtTime(0, end + rel);
    node.connect(g); g.connect(out); o.start(t); o.stop(end + rel + 0.05);
    return o;
  }

  var NOTE = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  function hz(name) {
    var m = /^([A-G])([#b]?)(-?\d)$/.exec(name);
    if (!m) return 0;
    var semi = NOTE[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0) + (parseInt(m[3], 10) + 1) * 12;
    return 440 * Math.pow(2, (semi - 69) / 12);
  }
  function jit(v, amount) { return v * (1 + (Math.random() * 2 - 1) * amount); }

  /* ---- the sounds. Each is fn(R, out, t, o) and returns how long it rings, in seconds ---- */

  var SFX = {
    /* the sapling bending: a rubbery creak, one grain per step of pull, climbing as the pull grows */
    stretch: function (R, out, t, o) {
      var a = clamp(o.amount === undefined ? 0.5 : o.amount, 0, 1), f = 150 * Math.pow(2, a * 1.5), v = 0.5 + 0.5 * a;
      var osc = tone(R, out, 'sawtooth', t, 0.085, f * 0.86, f * 1.1, 0.0001, 0.01);
      osc.disconnect();
      var bp = R.ctx.createBiquadFilter(), g = R.ctx.createGain();
      bp.type = 'bandpass'; bp.frequency.value = f * 2.6; bp.Q.value = 5;
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.5 * v, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.085);
      osc.connect(bp); bp.connect(g); g.connect(out);
      tone(R, out, 'sine', t, 0.07, f * 0.5, f * 0.62, 0.13 * v, 0.008);
      noise(R, out, t, 0.02, 0.05 * v, 'bandpass', 1500 + 1800 * a, 0, 4);
      return 0.1;
    },
    /* the sapling snapping straight: a woody twang under a rush of air */
    launch: function (R, out, t, o) {
      var p = clamp(o.power === undefined ? 0.8 : o.power, 0.2, 1);
      var f = noise(R, out, t, 0.42, 0.3 * p, 'bandpass', 450, 0, 1.1, 0.03);
      f.frequency.exponentialRampToValueAtTime(2300 + 900 * p, t + 0.13); f.frequency.exponentialRampToValueAtTime(600, t + 0.42);
      var tw = tone(R, out, 'triangle', t, 0.34, 210, 96, 0.3 * p, 0.003, 0.2);
      wobble(R, tw, t, 0.34, 31, 16, 19);
      tone(R, out, 'sine', t, 0.2, 420, 180, 0.1 * p, 0.003);
      noise(R, out, t, 0.03, 0.14 * p, 'highpass', 3000);
      return 0.45;
    },
    thud: function (R, out, t, o) {
      var f = clamp(o.force === undefined ? 0.5 : o.force, 0, 1), v = 0.3 + 0.7 * f, m = o.mat;
      if (m === 'wood') {
        var w = jit(250, 0.14);
        tone(R, out, 'sine', t, 0.1 + 0.05 * f, w, w * 0.78, 0.42 * v, 0.002);
        tone(R, out, 'triangle', t, 0.05, w * 2.76, w * 2.5, 0.13 * v, 0.002);
        noise(R, out, t, 0.035, 0.2 * v, 'bandpass', 1100 + 900 * f, 0, 1);
        return 0.16;
      }
      if (m === 'stone') {
        tone(R, out, 'sine', t, 0.13, jit(125, 0.1), 68, 0.5 * v, 0.002);
        noise(R, out, t, 0.09, 0.36 * v, 'lowpass', 700 + 800 * f, 260, 0.7);
        noise(R, out, t, 0.014, 0.12 * v, 'highpass', 2400);
        return 0.15;
      }
      if (m === 'glass') {
        var gf = jit(1850, 0.12);
        tone(R, out, 'sine', t, 0.17, gf, gf, 0.24 * v, 0.002);
        tone(R, out, 'sine', t, 0.12, gf * 1.52, gf * 1.52, 0.14 * v, 0.002);
        tone(R, out, 'sine', t, 0.07, gf * 2.21, gf * 2.21, 0.1 * v, 0.002);
        noise(R, out, t, 0.02, 0.14 * v, 'highpass', 5200);
        return 0.18;
      }
      if (m === 'metal' || m === 'tinker' || m === 'brass') {
        var mf = jit(540, 0.1);
        tone(R, out, 'triangle', t, 0.2, mf, mf, 0.26 * v, 0.002);
        tone(R, out, 'sine', t, 0.26, mf * 1.61, mf * 1.61, 0.17 * v, 0.002);
        tone(R, out, 'sine', t, 0.14, mf * 2.47, mf * 2.47, 0.11 * v, 0.002);
        noise(R, out, t, 0.02, 0.18 * v, 'bandpass', 2600, 0, 2);
        return 0.27;
      }
      if (m === 'spring') {                                               // the launch pad: a fat boing
        var sp = tone(R, out, 'sine', t, 0.4, 190, 470, 0.34 * v, 0.004, 0.09);
        sp.frequency.exponentialRampToValueAtTime(300, t + 0.4);
        wobble(R, sp, t, 0.4, 24, 38, 11);
        tone(R, out, 'triangle', t, 0.18, 380, 940, 0.07 * v, 0.004, 0.09);
        noise(R, out, t, 0.02, 0.12 * v, 'bandpass', 2400, 0, 2);
        return 0.42;
      }
      tone(R, out, 'sine', t, 0.16, jit(98, 0.1), 46, 0.55 * v, 0.003);   // earth
      noise(R, out, t, 0.1, 0.3 * v, 'lowpass', 420 + 500 * f, 160, 0.7);
      return 0.17;
    },
    'break': function (R, out, t, o) {
      var m = o.mat, i;
      if (m === 'stone') {
        noise(R, out, t, 0.46, 0.55, 'lowpass', 800, 170, 0.7);
        tone(R, out, 'sine', t, 0.26, 92, 44, 0.42, 0.003);
        for (i = 0; i < 7; i++) noise(R, out, t + 0.03 + Math.random() * 0.34, 0.05, 0.3 * (1 - i / 9), 'bandpass', 300 + Math.random() * 850, 0, 2);
        return 0.5;
      }
      if (m === 'glass') {
        noise(R, out, t, 0.11, 0.4, 'highpass', 3400);
        noise(R, out, t, 0.36, 0.15, 'bandpass', 6200, 4200, 2);
        for (i = 0; i < 11; i++) {
          var dt = Math.random() * 0.42, f = 2300 + Math.random() * 4900;
          tone(R, out, 'sine', t + dt, 0.06 + Math.random() * 0.13, f, f, 0.11 * (1 - dt * 1.5), 0.002);
        }
        return 0.55;
      }
      noise(R, out, t, 0.05, 0.5, 'highpass', 1700);                      // wood: a dry crack, then the splinters
      noise(R, out, t, 0.17, 0.34, 'bandpass', 880, 520, 0.8);
      tone(R, out, 'triangle', t, 0.13, jit(340, 0.12), 150, 0.2, 0.002);
      for (i = 0; i < 4; i++) noise(R, out, t + 0.03 + Math.random() * 0.15, 0.022, 0.24, 'bandpass', 1900 + Math.random() * 1400, 0, 3);
      return 0.25;
    },
    boom: function (R, out, t) {
      var i;
      noise(R, out, t, 0.045, 0.5, 'highpass', 1800);
      tone(R, out, 'sine', t, 0.75, 125, 30, 0.85, 0.004, 0.5);
      tone(R, out, 'triangle', t, 0.9, 62, 27, 0.4, 0.006, 0.7);
      noise(R, out, t, 0.6, 0.62, 'lowpass', 2600, 110, 0.7, 0.004);
      noise(R, out, t, 0.32, 0.34, 'bandpass', 420, 180, 1);
      noise(R, out, t + 0.04, 1.7, 0.42, 'lowpass', 120, 60, 0.7, 0.07);  // the rumble rolling away
      for (i = 0; i < 6; i++) noise(R, out, t + 0.28 + Math.random() * 0.7, 0.05, 0.07, 'bandpass', 500 + Math.random() * 1800, 0, 2);
      return 1.8;
    },
    /* a Tinker knocked: a startled squeak, a slipped ratchet, a spring */
    tinkerOuch: function (R, out, t) {
      var c = R.ctx, f = jit(1000, 0.14), o = c.createOscillator(), bp = c.createBiquadFilter(), g = c.createGain(), i;
      o.type = 'square'; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * 1.55, t + 0.055);
      o.frequency.exponentialRampToValueAtTime(f * 0.78, t + 0.2);
      bp.type = 'bandpass'; bp.frequency.value = f * 1.9; bp.Q.value = 2.2;
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.26, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.21);
      o.connect(bp); bp.connect(g); g.connect(out); o.start(t); o.stop(t + 0.25);
      for (i = 0; i < 3; i++) noise(R, out, t + 0.01 + i * 0.034, 0.012, 0.2, 'bandpass', 3300 - i * 300, 0, 5);
      var s = tone(R, out, 'sine', t + 0.05, 0.26, 340, 300, 0.13, 0.004);
      wobble(R, s, t + 0.05, 0.26, 21, 70, 13);
      return 0.32;
    },
    /* a Tinker comes apart: the ratchet runs down, a whistle droops, a spring lets go, steam, one last tink */
    tinkerGone: function (R, out, t) {
      var c = R.ctx, i, tt = t, gap = 0.036;
      for (i = 0; i < 10; i++) { noise(R, out, tt, 0.013, 0.2, 'bandpass', 2900 - i * 150, 0, 5); tt += gap; gap *= 1.2; }
      var o = c.createOscillator(), bp = c.createBiquadFilter(), g = c.createGain();
      o.type = 'square'; o.frequency.setValueAtTime(1350, t); o.frequency.exponentialRampToValueAtTime(230, t + 0.7);
      bp.type = 'bandpass'; bp.frequency.setValueAtTime(2300, t); bp.frequency.exponentialRampToValueAtTime(520, t + 0.7); bp.Q.value = 2;
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.2, t + 0.02); g.gain.setValueAtTime(0.2, t + 0.4); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.72);
      o.connect(bp); bp.connect(g); g.connect(out); o.start(t); o.stop(t + 0.76);
      wobble(R, o, t, 0.72, 9, 30, 17);
      var s = tone(R, out, 'sine', t + 0.5, 0.55, 210, 92, 0.3, 0.004);
      wobble(R, s, t + 0.5, 0.55, 27, 55, 9);
      tone(R, out, 'triangle', t + 0.5, 0.3, 480, 210, 0.08, 0.004);
      noise(R, out, t + 0.22, 0.55, 0.11, 'highpass', 4300, 0, 0.7, 0.06);
      bell(R, out, t + 0.92, 1568, 0.12, 0.5);
      return 1.45;
    },
    ability: function (R, out, t, o) {
      var k = o.kind, c = R.ctx, i;
      if (k === 'squirrel') {                       // three acorns pop loose
        for (i = 0; i < 3; i++) {
          tone(R, out, 'sine', t + i * 0.065, 0.085, 560 * Math.pow(1.19, i), 250 * Math.pow(1.19, i), 0.34, 0.002);
          noise(R, out, t + i * 0.065, 0.012, 0.12, 'highpass', 3600);
        }
        return 0.26;
      }
      if (k === 'mole') {                           // the drill winds up
        var o1 = c.createOscillator(), lp = c.createBiquadFilter(), am = c.createGain(), l = c.createOscillator(), lg = c.createGain(), g = c.createGain();
        o1.type = 'sawtooth'; o1.frequency.setValueAtTime(78, t); o1.frequency.exponentialRampToValueAtTime(185, t + 0.5);
        lp.type = 'lowpass'; lp.frequency.setValueAtTime(700, t); lp.frequency.exponentialRampToValueAtTime(2200, t + 0.5);
        l.type = 'square'; l.frequency.setValueAtTime(38, t); l.frequency.exponentialRampToValueAtTime(76, t + 0.5);
        lg.gain.value = 0.45; am.gain.value = 0.55; l.connect(lg); lg.connect(am.gain);
        g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.3, t + 0.04); g.gain.setValueAtTime(0.3, t + 0.38); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.56);
        o1.connect(lp); lp.connect(am); am.connect(g); g.connect(out);
        o1.start(t); l.start(t); o1.stop(t + 0.6); l.stop(t + 0.6);
        noise(R, out, t, 0.52, 0.09, 'bandpass', 1300, 2600, 1.5, 0.05);
        return 0.6;
      }
      if (k === 'badger') {                         // it makes itself heavy and plunges
        tone(R, out, 'sine', t, 0.42, 320, 52, 0.5, 0.006, 0.3);
        tone(R, out, 'sawtooth', t, 0.34, 96, 58, 0.07, 0.01);
        noise(R, out, t, 0.36, 0.26, 'lowpass', 1500, 190, 0.7, 0.01);
        return 0.45;
      }
      if (k === 'frog') {                           // a wet, springy boing
        var b = tone(R, out, 'sine', t, 0.34, 175, 580, 0.36, 0.004, 0.11);
        b.frequency.exponentialRampToValueAtTime(390, t + 0.34);
        wobble(R, b, t, 0.34, 29, 26);
        tone(R, out, 'triangle', t, 0.16, 350, 1160, 0.07, 0.004, 0.11);
        noise(R, out, t, 0.05, 0.1, 'bandpass', 900, 2000, 2);
        return 0.36;
      }
      if (k === 'firefly') {                        // a flare of light: rising glass notes and a breath of fizz
        var fs = [1568, 1976, 2349, 3136];
        for (i = 0; i < 4; i++) tone(R, out, 'sine', t + i * 0.028, 0.38 - i * 0.04, fs[i], fs[i], 0.13, 0.003);
        tone(R, out, 'sine', t, 0.16, 440, 990, 0.18, 0.004);
        noise(R, out, t, 0.3, 0.07, 'highpass', 6000, 0, 0.7, 0.07);
        return 0.42;
      }
      var z = c.createOscillator(), zl = c.createBiquadFilter(), zg = c.createGain();   // hedgehog and anything else: a bristling zip
      z.type = 'sawtooth'; z.frequency.setValueAtTime(260, t); z.frequency.exponentialRampToValueAtTime(1350, t + 0.17);
      zl.type = 'lowpass'; zl.frequency.value = 2600;
      zg.gain.setValueAtTime(0.0001, t); zg.gain.linearRampToValueAtTime(0.28, t + 0.02); zg.gain.exponentialRampToValueAtTime(0.0001, t + 0.2);
      z.connect(zl); zl.connect(zg); zg.connect(out); z.start(t); z.stop(t + 0.24);
      noise(R, out, t, 0.18, 0.24, 'bandpass', 1800, 5200, 1.4, 0.02);
      tone(R, out, 'triangle', t + 0.15, 0.09, 1175, 1175, 0.2, 0.003);
      return 0.26;
    },
    /* star chimes: o.n = 0, 1, 2 (or call it three times and it climbs by itself) */
    star: function (R, out, t, o) {
      var nn = o.n !== undefined ? o.n : o.index;
      if (nn === undefined) { nn = t - R.starT < 1.6 ? (R.starN + 1) % 3 : 0; }
      nn = clamp(nn | 0, 0, 2); R.starN = nn; R.starT = t;
      var f = [659.26, 830.61, 987.77][nn];
      bell(R, out, t, f, 0.3, 1.15);
      tone(R, out, 'triangle', t, 0.12, f * 0.5, f * 0.5, 0.08, 0.003);
      if (nn === 2) { bell(R, out, t + 0.09, 1318.5, 0.16, 1.2); bell(R, out, t + 0.18, 1975.5, 0.08, 1.0); noise(R, out, t, 0.5, 0.03, 'highpass', 7000, 0, 0.7, 0.1); }
      return 1.3;
    },
    win: function (R, out, t) {
      /* an original eight-note flourish in C: up the chord, lean on A, step through B, land on high C */
      var mel = [['C5', 0, 0.1], ['E5', 0.1, 0.1], ['G5', 0.2, 0.1], ['A5', 0.3, 0.28], ['G5', 0.6, 0.1], ['B5', 0.7, 0.18], ['C6', 0.9, 0.85]], i, f;
      for (i = 0; i < mel.length; i++) {
        f = hz(mel[i][0]);
        held(R, out, 'sawtooth', t + mel[i][1], mel[i][2], f, 0.1, 0.012, 0.07, f * 3.2);
        held(R, out, 'triangle', t + mel[i][1], mel[i][2], f, 0.12, 0.008, 0.07);
      }
      var pads = [[['F3', 'A3', 'C4'], 0.3, 0.3], [['G3', 'B3', 'D4'], 0.6, 0.3], [['C3', 'G3', 'C4', 'E4'], 0.9, 0.95]];
      for (i = 0; i < pads.length; i++) for (var j = 0; j < pads[i][0].length; j++) held(R, out, 'triangle', t + pads[i][1], pads[i][2], hz(pads[i][0][j]), 0.07, 0.02, 0.12);
      tone(R, out, 'sine', t + 0.9, 0.4, 132, 64, 0.34, 0.004);
      noise(R, out, t + 0.9, 0.9, 0.06, 'highpass', 5200, 0, 0.7, 0.01);
      bell(R, out, t + 0.9, 2093, 0.1, 1.2); bell(R, out, t + 1.02, 2637, 0.07, 1.1); bell(R, out, t + 1.14, 3136, 0.05, 1.0);
      return 2.1;
    },
    lose: function (R, out, t) {
      /* a small falling sigh that ends on a kind note, not a sour one */
      var mel = [['E4', 0, 0.36], ['D4', 0.4, 0.36], ['B3', 0.8, 0.36], ['C4', 1.2, 0.44], ['A3', 1.7, 0.95]], i, f, o;
      for (i = 0; i < mel.length; i++) {
        f = hz(mel[i][0]);
        o = held(R, out, 'triangle', t + mel[i][1], mel[i][2], f, 0.2, 0.04, 0.14);
        wobble(R, o, t + mel[i][1] + 0.12, mel[i][2], 5, f * 0.006);
        held(R, out, 'sine', t + mel[i][1], mel[i][2], f * 2, 0.05, 0.04, 0.14);
      }
      held(R, out, 'sine', t + 1.7, 0.95, hz('A2'), 0.14, 0.08, 0.3);
      held(R, out, 'sine', t + 1.7, 0.95, hz('E3'), 0.09, 0.08, 0.3);
      return 2.9;
    },
    tap: function (R, out, t) {
      tone(R, out, 'sine', t, 0.055, 720, 500, 0.3, 0.002);
      tone(R, out, 'triangle', t, 0.03, 1440, 1100, 0.08, 0.002);
      noise(R, out, t, 0.012, 0.1, 'bandpass', 2600, 0, 2);
      return 0.07;
    }
  };

  /* priority 3 always plays; 2 plays unless things are very busy; 1 is dropped first and ducks in a crowd */
  var PRI = { boom: 3, win: 3, lose: 3, star: 3, tinkerGone: 2, ability: 2, launch: 2, tap: 2, tinkerOuch: 1, thud: 1, 'break': 1, stretch: 1 };
  /* the same sound may not start again sooner than this (seconds) */
  var GAP = { thud: 0.04, 'break': 0.05, tinkerOuch: 0.1, tinkerGone: 0.08, boom: 0.09, tap: 0.03, launch: 0.05, ability: 0.05 };
  var LEVEL = { stretch: 1, launch: 1.4, thud: 1.25, 'break': 1, boom: 0.85, tinkerOuch: 1.9, tinkerGone: 1.1, ability: 1, star: 0.9, win: 0.8, lose: 0.75, tap: 1.1 };

  /* Start one sound on a rig at time t, through the voice limiter. Returns true if it was played. */
  function fire(R, name, o, t) {
    var fn = SFX[name];
    if (!fn) return false;
    o = o || EMPTY;
    var vs = R.voices, i, j = 0;
    for (i = 0; i < vs.length; i++) if (vs[i] > t) vs[j++] = vs[i];
    vs.length = j;
    if (name === 'stretch') {
      var a = clamp(o.amount === undefined ? 0.5 : o.amount, 0, 1);
      if (a < 0.02) { R.stA = 0; return false; }
      if (Math.abs(a - R.stA) < 0.035 || t - R.stT < 0.03) return false;
      R.stA = a; R.stT = t;
    }
    var key = name + (o.mat ? ':' + o.mat : ''), last = R.last[key], pri = PRI[name] || 1;
    if (last !== undefined && t - last < (GAP[name] || 0) && t >= last) return false;
    if (pri === 1 && j >= MAX_VOICES) return false;
    if (pri === 2 && j >= MAX_VOICES + 6) return false;
    R.last[key] = t;
    var vol = LEVEL[name] || 0.8;
    if (pri === 1) vol /= Math.sqrt(1 + 0.3 * j);
    var out = vgain(R, vol), dur = fn(R, out, t, o) || 0.3;
    vs.push(t + Math.min(dur, 0.6));
    return true;
  }

  /* ------------------------------------------------------------------ the tunes ---------------------------------- */

  /* Four original tunes, written for this game. Notation: NOTE:length, lengths counted in steps; '-' is a rest; '|'
     marks a bar and is ignored. perc: one character per step, repeated to the length of the tune:
     k soft kick, s shaker, t wood tok, b brush, m low drum, d water drip, j sleigh tick, . nothing. */
  var TUNES = {
    /* Meadow, G major, 4/4, 116 to the minute: a whistled skipping tune */
    meadow: {
      step: 60 / 116 / 4, lead: 'whistle', low: 'pluck', gain: 0.4,
      mel: 'D5:2 G5:2 B5:2 G5:2 A5:3 B5:1 G5:4 | E5:2 G5:2 B5:2 G5:2 E5:3 D5:1 E5:4 | C5:2 E5:2 G5:2 E5:2 A5:2 G5:2 E5:2 C5:2 | D5:3 E5:1 F#5:2 A5:2 D5:6 -:2 |' +
           'B5:2 D6:2 B5:2 G5:2 A5:3 B5:1 D6:4 | E6:2 D6:2 B5:2 G5:2 A5:2 B5:2 G5:4 | E5:2 G5:2 C6:2 B5:2 A5:2 F#5:2 D5:2 A5:2 | G5:3 B5:1 D6:2 B5:2 G5:6 -:2',
      bass: 'G2:4 D3:4 G2:4 B2:4 | E2:4 B2:4 E2:4 G2:4 | C3:4 G2:4 C3:4 E3:4 | D3:4 A2:4 D3:4 F#2:4 |' +
            'G2:4 D3:4 G2:4 B2:4 | E2:4 B2:4 E2:4 G2:4 | C3:4 E3:4 D3:4 A2:4 | G2:4 D3:4 G2:8',
      perc: 'k.s.t.s.k.sst.s.'
    },
    /* Pine Ridge, D mixolydian, a 6/8 jig on a plucked string */
    pine: {
      step: 60 / 122 / 3, lead: 'string', low: 'pluck', gain: 0.75,
      mel: 'D5:1 F#5:1 A5:1 D6:2 A5:1 | B5:1 A5:1 F#5:1 A5:3 | C6:1 G5:1 E5:1 G5:2 E5:1 | F#5:1 E5:1 D5:1 A4:3 |' +
           'B4:1 D5:1 G5:1 B5:2 G5:1 | A5:1 F#5:1 D5:1 F#5:2 A5:1 | G5:1 E5:1 C5:1 E5:1 G5:1 C6:1 | A5:1 F#5:1 E5:1 D5:3 |' +
           'F#5:2 A5:1 D6:1 C6:1 A5:1 | B5:2 G5:1 B5:1 A5:1 G5:1 | E5:1 G5:1 C6:1 E6:2 C6:1 | D6:1 A5:1 F#5:1 A5:3 |' +
           'G5:2 B5:1 D6:1 B5:1 G5:1 | F#5:2 A5:1 D6:2 A5:1 | C6:1 B5:1 A5:1 G5:1 E5:1 C5:1 | D5:2 F#5:1 D5:3',
      bass: 'D3:3 A2:3 | D3:3 A2:3 | C3:3 G2:3 | D3:3 A2:3 | G2:3 D3:3 | D3:3 A2:3 | C3:3 G2:3 | D3:3 D3:1 A2:1 D3:1 |' +
            'D3:3 A2:3 | G2:3 D3:3 | C3:3 G2:3 | D3:3 A2:3 | G2:3 D3:3 | D3:3 A2:3 | C3:3 G2:3 | D3:3 A2:1 A2:1 D3:1',
      perc: 'k.st.sk.st.b'
    },
    /* Marsh at Dusk, D minor with a raised fourth, slow: a hollow reed over long low notes and drips */
    marsh: {
      step: 60 / 80 / 2, lead: 'reed', low: 'drone', gain: 0.42,
      mel: 'D4:2 A4:2 G#4:1 A4:1 F4:2 | E4:2 -:1 D4:1 C#4:2 -:2 | D4:2 A4:2 C5:1 Bb4:1 G#4:2 | A4:4 -:4 |' +
           'F4:2 C5:2 B4:1 C5:1 A4:2 | G#4:2 -:1 F4:1 E4:2 -:2 | D4:1 F4:1 A4:1 D5:1 C#5:2 Bb4:2 | A4:2 G#4:2 D4:4',
      bass: 'D3:8 | A2:8 | D3:8 | F3:4 E3:4 | F3:8 | E3:8 | Bb2:4 A2:4 | D3:8',
      perc: 'm.....d....d....m...d.......d...'
    },
    /* Snow Hollow, F major, a slow waltz for small bells */
    snow: {
      step: 60 / 100 / 2, lead: 'bell', low: 'soft', gain: 0.5,
      mel: 'A5:2 C6:2 F6:2 | E6:1 D6:1 A5:2 F5:2 | G5:2 Bb5:2 D6:2 | C6:3 -:1 G5:1 E5:1 |' +
           'F5:2 A5:2 C6:1 A5:1 | D6:2 F6:2 E6:1 D6:1 | Bb5:2 D6:1 Bb5:1 G5:1 E5:1 | F5:4 -:2 |' +
           'C6:2 A5:2 F5:2 | D6:3 C6:1 A5:2 | Bb5:2 G5:2 D6:2 | C6:2 E6:2 G6:2 |' +
           'F6:2 C6:2 A5:1 C6:1 | D6:2 Bb5:2 F5:2 | G5:1 A5:1 Bb5:2 E5:2 | F5:6',
      bass: 'F3:2 A3:2 C4:2 | D3:2 F3:2 A3:2 | Bb2:2 D3:2 F3:2 | C3:2 E3:2 G3:2 | F3:2 A3:2 C4:2 | D3:2 F3:2 A3:2 | Bb2:2 D3:2 C3:2 | F3:2 C3:2 F3:2 |' +
            'F3:2 A3:2 C4:2 | D3:2 F3:2 A3:2 | Bb2:2 D3:2 F3:2 | C3:2 E3:2 G3:2 | F3:2 A3:2 C4:2 | Bb2:2 D3:2 F3:2 | C3:2 E3:2 G3:2 | F3:2 C3:2 F3:2',
      perc: 'j...j.'
    }
  };

  function parseTrack(text) {
    var toks = text.replace(/\|/g, ' ').split(/\s+/), ev = [], step = 0;
    for (var i = 0; i < toks.length; i++) {
      if (!toks[i]) continue;
      var q = toks[i].split(':'), len = parseInt(q[1], 10) || 1;
      if (q[0] !== '-') ev[step] = { f: hz(q[0]), d: len };
      step += len;
    }
    ev.total = step;
    return ev;
  }
  Object.keys(TUNES).forEach(function (k) {
    var T = TUNES[k];
    T.melEv = parseTrack(T.mel); T.bassEv = parseTrack(T.bass);
    T.len = Math.max(T.melEv.total, T.bassEv.total);
    T.seconds = T.len * T.step;
  });

  var LEAD = {
    whistle: function (R, out, t, f, d, v) {
      var o = held(R, out, 'sine', t, d * 0.9, f, 0.17 * v, 0.028, 0.07);
      wobble(R, o, t + 0.1, d, 5.4, f * 0.007);
      held(R, out, 'triangle', t, d * 0.9, f, 0.045 * v, 0.03, 0.07);
      held(R, out, 'sine', t, d * 0.9, f * 2, 0.022 * v, 0.02, 0.05);
      noise(R, out, t, 0.05, 0.018 * v, 'bandpass', f * 2, 0, 3, 0.01);
    },
    string: function (R, out, t, f, d, v) {
      var c = R.ctx, o1 = c.createOscillator(), o2 = c.createOscillator(), lp = c.createBiquadFilter(), g = c.createGain(), dur = Math.max(0.32, d * 1.5);
      o1.type = 'sawtooth'; o2.type = 'sawtooth'; o1.frequency.value = f; o2.frequency.value = f * 1.005;
      lp.type = 'lowpass'; lp.Q.value = 2.2; lp.frequency.setValueAtTime(Math.min(9000, f * 6), t); lp.frequency.exponentialRampToValueAtTime(f * 1.3, t + 0.22);
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.1 * v, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o1.connect(lp); o2.connect(lp); lp.connect(g); g.connect(out);
      o1.start(t); o2.start(t); o1.stop(t + dur + 0.05); o2.stop(t + dur + 0.05);
    },
    reed: function (R, out, t, f, d, v) {
      var o = held(R, out, 'square', t, d * 0.94, f, 0.06 * v, 0.07, 0.16, 1100);
      wobble(R, o, t + 0.15, d, 4.3, f * 0.008);
      held(R, out, 'sine', t, d * 0.94, f, 0.08 * v, 0.07, 0.16);
      held(R, out, 'sine', t, d * 0.94, f * 3, 0.012 * v, 0.09, 0.1);
    },
    bell: function (R, out, t, f, d, v) {
      bell(R, out, t, f, 0.14 * v, 1.5);
      tone(R, out, 'triangle', t, 0.25, f * 0.5, f * 0.5, 0.03 * v, 0.004);
    }
  };
  var LOW = {
    pluck: function (R, out, t, f, d) {
      tone(R, out, 'triangle', t, Math.max(0.3, d * 0.9), f, f, 0.2, 0.006);
      tone(R, out, 'sine', t, Math.max(0.3, d * 0.9), f * 2, f * 2, 0.06, 0.006);
      tone(R, out, 'sine', t, 0.2, f, f, 0.1, 0.004);
    },
    drone: function (R, out, t, f, d) {
      held(R, out, 'triangle', t, d * 0.96, f, 0.12, 0.09, 0.3);
      held(R, out, 'sine', t, d * 0.96, f * 0.5, 0.1, 0.09, 0.3);
      held(R, out, 'sine', t, d * 0.96, f * 1.5, 0.025, 0.2, 0.3);
    },
    soft: function (R, out, t, f) {
      tone(R, out, 'sine', t, 0.75, f, f, 0.15, 0.012);
      tone(R, out, 'triangle', t, 0.4, f, f, 0.04, 0.012);
    }
  };
  function drum(R, out, c, t) {
    if (c === 'k') tone(R, out, 'sine', t, 0.14, 112, 46, 0.24, 0.004);
    else if (c === 's') noise(R, out, t, 0.045, 0.045, 'highpass', 6500);
    else if (c === 't') { tone(R, out, 'sine', t, 0.05, 830, 700, 0.1, 0.002); noise(R, out, t, 0.02, 0.04, 'bandpass', 1800, 0, 2); }
    else if (c === 'b') noise(R, out, t, 0.09, 0.04, 'bandpass', 3000, 0, 0.7, 0.01);
    else if (c === 'm') { tone(R, out, 'sine', t, 0.3, 150, 84, 0.17, 0.006); noise(R, out, t, 0.06, 0.03, 'lowpass', 500); }
    else if (c === 'd') { tone(R, out, 'sine', t, 0.08, jit(950, 0.12), 1750, 0.07, 0.003); tone(R, out, 'sine', t + 0.09, 0.06, 1300, 2100, 0.03, 0.003); }
    else if (c === 'j') { noise(R, out, t, 0.03, 0.032, 'highpass', 8000); tone(R, out, 'sine', t, 0.05, 5200, 5200, 0.014, 0.002); }
  }

  function playStep(R, T, out, step, t) {
    var m = T.melEv[step], b = T.bassEv[step], c = T.perc.charAt(step % T.perc.length);
    if (m) LEAD[T.lead](R, out, t, m.f, m.d * T.step, step % 4 === 0 ? 1 : 0.86);
    if (b) LOW[T.low](R, out, t, b.f, b.d * T.step);
    if (c !== '.') drum(R, out, c, t);
  }

  function startTimer() { if (!timer) timer = setInterval(pump, 70); }
  function pump() {
    if (!live || !player) { if (timer) { clearInterval(timer); timer = null; } return; }
    var now = live.ctx.currentTime, T = player.tune;
    if (live.ctx.state !== 'running') return;
    if (player.time < now - 0.25) player.time = now + 0.05;          // we were asleep: pick the tune up here
    while (player.time < now + 0.32) {
      if (player.time >= now) playStep(live, T, player.gain, player.step, player.time);
      player.step = (player.step + 1) % T.len;
      player.time += T.step;
    }
  }

  function applyMusic() {
    if (!live) return;
    var want = mutedMusic ? null : wanted, now = live.ctx.currentTime;
    if (want && !TUNES[want]) want = null;
    if ((player ? player.theme : null) === want) return;
    if (player) {                                                    // let the old tune's last notes ring out under a fade
      var old = player.gain;
      old.gain.cancelScheduledValues(now); old.gain.setValueAtTime(old.gain.value, now); old.gain.linearRampToValueAtTime(0, now + 0.7);
      setTimeout(function () { try { old.disconnect(); } catch (e) {} }, 2600);
      player = null;
    }
    if (want) {
      var g = live.ctx.createGain();
      g.gain.setValueAtTime(0, now); g.gain.linearRampToValueAtTime(TUNES[want].gain, now + 0.9);
      g.connect(live.mus);
      player = { theme: want, tune: TUNES[want], gain: g, step: 0, time: now + 0.25 };
      startTimer(); pump();
    }
  }

  /* ------------------------------------------------------------------ public ------------------------------------- */

  function ensure(force) {
    if (live || !AC) return live;
    var ua = navigator.userActivation;
    if (!force && ua && !ua.hasBeenActive) return null;                // wait for the first touch
    try { live = makeRig(new AC()); } catch (e) { live = null; return null; }
    live.sfx.gain.value = mutedSound ? 0 : SFX_VOL;
    document.addEventListener('visibilitychange', function () {
      if (!live) return;
      if (document.hidden) { if (live.ctx.state === 'running') live.ctx.suspend(); }
      else if (live.ctx.state === 'suspended') live.ctx.resume();
    });
    return live;
  }

  A.play = function (name, o) {
    if (mutedSound || !ensure(false)) return false;
    if (live.ctx.state !== 'running') { if (live.ctx.resume) live.ctx.resume(); return false; }
    return fire(live, name, o, live.ctx.currentTime + 0.005);
  };

  A.music = function (theme) {
    wanted = theme || null;
    if (theme && FW.fx) FW.fx.theme = theme;
    if (ensure(false)) applyMusic();
  };

  A.setMuted = function (sound, music) {
    mutedSound = !!sound; mutedMusic = !!music;
    if (!live) return;
    var now = live.ctx.currentTime;
    live.sfx.gain.cancelScheduledValues(now); live.sfx.gain.setTargetAtTime(mutedSound ? 0 : SFX_VOL, now, 0.03);
    applyMusic();
  };

  A.unlock = function () {
    if (!ensure(true)) return;
    var c = live.ctx;
    function go() { applyMusic(); }
    if (c.state !== 'running' && c.resume) { var pr = c.resume(); if (pr && pr.then) pr.then(go, function () {}); }
    try { var s = c.createBufferSource(); s.buffer = c.createBuffer(1, 1, c.sampleRate); s.connect(c.destination); s.start(0); } catch (e) {}
    go();
  };

  /* ---- for dev/fx.html and tests: what exists, and offline rendering so levels can be measured without speakers ---- */

  A.names = Object.keys(SFX);
  A.themes = Object.keys(TUNES);
  A._rig = function () { return live; };                              // for tests only
  A.tuneSeconds = function (theme) { return TUNES[theme] ? TUNES[theme].seconds : 0; };
  A.state = function () { return { ctx: live ? live.ctx.state : 'none', music: player ? player.theme : null, wanted: wanted, voices: live ? live.voices.length : 0, mutedSound: mutedSound, mutedMusic: mutedMusic }; };

  /* render(script, seconds, raw) → Promise of { peak, rms, lead, seconds, played }.
     script(fire, music, rig) schedules sounds: fire(name, o, atSeconds), music(theme, fromSeconds, toSeconds).
     raw = true bypasses the compressor and limiter, to see what the sounds themselves add up to. */
  A.render = function (script, seconds, raw) {
    /* Everything is shifted PRE seconds late: Chrome's compressor fades in over its first few milliseconds, which would
       make a sound at time zero measure quieter than it plays in the game. */
    var OAC = window.OfflineAudioContext || window.webkitOfflineAudioContext, sr = 44100, PRE = 0.3;
    var ctx = new OAC(2, Math.ceil(sr * (seconds + PRE)), sr), R = makeRig(ctx, !!raw), played = 0;
    script(function (name, o, at) { if (fire(R, name, o, PRE + (at || 0))) played++; },
      function (theme, from, to) {
        var T = TUNES[theme], g = ctx.createGain(), t = PRE + (from || 0), step = 0;
        g.gain.value = T.gain; g.connect(R.mus);
        to = PRE + (to === undefined ? seconds : to);
        while (t < to) { playStep(R, T, g, step, t); step = (step + 1) % T.len; t += T.step; }
      }, R);
    return ctx.startRendering().then(function (buf) {
      var peak = 0, sum = 0, lead = -1, nCh = buf.numberOfChannels, len = buf.length;
      for (var ch = 0; ch < nCh; ch++) {
        var d = buf.getChannelData(ch);
        for (var i = 0; i < len; i++) {
          var v = d[i] < 0 ? -d[i] : d[i];
          if (v > peak) peak = v;
          sum += v * v;
          if (lead < 0 && v > 0.001) lead = i / sr;
        }
      }
      return { peak: peak, rms: Math.sqrt(sum / (len * nCh)), lead: lead, seconds: seconds, played: played };
    });
  };
})();
