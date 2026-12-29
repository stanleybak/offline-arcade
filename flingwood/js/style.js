/* Flingwood: FW.style, the shared look (art director).
   The rules in words are in dev/STYLE.md; the living style sheet is dev/style.html.

   Everything here is data or a small pure helper. Nothing keeps state between frames except three caches
   (parsed colours, mixed colours, the grain tile), so every helper is safe to call every frame.

   Conventions used by every helper:
   - "g" is a CanvasRenderingContext2D in ART space (y down, 64 px = 1 m) unless a helper says otherwise.
   - "p" is anything with path methods: a context OR a Path2D. Path helpers only ADD a closed subpath; they never call
     beginPath, fill or stroke. With a context, call g.beginPath() yourself first.
   - Colours are '#rrggbb' strings. Helpers also accept '#rgb', 'rgb()' and 'rgba()' and always return a string that
     canvas and CSS both accept.
   - Light comes from the top left: FW.style.light is the unit vector pointing FROM the object TOWARDS the light. */
(function () {
  'use strict';
  var FW = window.FW = window.FW || {};
  var S = FW.style = FW.style || {};
  var TAU = Math.PI * 2;

  /* ------------------------------------------------------------------ palette ------------------------------------ */

  /* Colour families: [base, shade, highlight]. Each family becomes three flat names on FW.style.pal:
     pal.brass, pal.brassShade, pal.brassHi. FW.style.fam.brass = {base, shade, hi} gives the same as an object. */
  var FAMILIES = {
    /* neutrals */
    cream:     ['#FFF4DC', '#E8D3AC', '#FFFCF2'],   // paper, bellies, muzzles, panels
    snow:      ['#F5FAFF', '#BCD3EA', '#FFFFFF'],   // snow, badger stripe, teeth
    bark:      ['#6E4428', '#4A2C1A', '#9B6A44'],   // the sapling sling, panel frames, twigs
    /* materials */
    wood:      ['#CB8D51', '#915C2E', '#F0C388'],
    stone:     ['#9BA4B0', '#677080', '#CDD4DB'],
    glass:     ['#A4DDEA', '#5FA9C6', '#EDFCFF'],
    /* the Tinkers */
    brass:     ['#DDA63A', '#A06A1E', '#FFE38C'],   // Tinker bodies
    copper:    ['#C96F42', '#8E4326', '#F4AB7C'],   // Tinker trim, pipes, the boss
    verdigris: ['#46A3A8', '#2A6B76', '#9FDDD9'],   // patina plates, helmet
    iron:      ['#6C6676', '#453F50', '#A39CAE'],   // joints, bolts, springs, hoops on barrels
    porthole:  ['#7EE3EE', '#2A7F93', '#E6FDFF'],   // the single round eye glass
    /* the heroes */
    chestnut:  ['#B9763F', '#7F4A26', '#E5A76B'],   // hedgehog face and paws
    quill:     ['#6B4733', '#40281F', '#9A6E52'],   // hedgehog quills
    russet:    ['#E27C3A', '#AB4F1F', '#FBB272'],   // squirrel
    plum:      ['#75698A', '#4A405E', '#A99DBB'],   // mole
    charcoal:  ['#51505F', '#31303D', '#85849A'],   // badger
    pond:      ['#58C486', '#2E8C60', '#B0F0B8'],   // frog
    glow:      ['#FFD84A', '#F29A1F', '#FFF7B8'],   // firefly lantern
    /* nature and accents */
    leaf:      ['#6FBE4F', '#3E8B3C', '#BCE86F'],
    berry:     ['#E2475C', '#A22845', '#FF9094'],   // boomberries, danger, the "retry" button
    honey:     ['#FFC23D', '#E08A1E', '#FFEB9C'],   // stars, score, the primary button
    acorn:     ['#C9A063', '#8C6A3A', '#EBCB93']    // the squirrel's shot (cap uses bark)
  };

  /* Single colours that have no shade and highlight of their own. */
  var SINGLES = {
    ink:       '#2E2230',   // every silhouette outline: a warm aubergine, never pure black
    inkSoft:   '#5B4658',   // secondary text, outlines of things far away or disabled
    shadow:    '#2A1B3D',   // what shade() darkens towards, and the colour of every cast and contact shadow
    light:     '#FFF6DC',   // what shade() lightens towards: warm white, never pure white
    white:     '#FFFFFF',   // gloss dots and eye glints only
    blush:     '#F58C8C',   // hero cheeks
    ember:     '#FF7A3C',   // sparks, a hurt Tinker's eye, boomberry fuse
    spark:     '#FFF1A8',   // the hot centre of sparks and flashes
    scrim:     '#1F1626',   // full-screen dim behind panels (use at 60 % alpha)
    shadeTint: '#BDA3C2'    // the lilac that lit() MULTIPLIES over a form to make its core shadow
  };

  var pal = S.pal = {}, fam = S.fam = {};
  Object.keys(FAMILIES).forEach(function (k) {
    var f = FAMILIES[k];
    pal[k] = f[0]; pal[k + 'Shade'] = f[1]; pal[k + 'Hi'] = f[2];
    fam[k] = { base: f[0], shade: f[1], hi: f[2] };
  });
  Object.keys(SINGLES).forEach(function (k) { pal[k] = SINGLES[k]; });

  /* Line weights in art pixels (64 px = 1 m). See STYLE.md "Line" for where each is used. */
  S.line = { w: 3, thin: 2, hair: 1.25, bold: 4.5, colour: pal.ink };

  /* Unit vector from an object towards the light, in art space (y down): up and to the left. */
  S.light = { x: -0.6, y: -0.8 };

  /* System font stacks only. Display is for titles, numbers and buttons (weight 800 or 900); ui is for body text. */
  S.font = {
    display: 'ui-rounded, "SF Pro Rounded", "Arial Rounded MT Bold", "Nunito", "Varela Round", "Segoe UI", system-ui, -apple-system, Roboto, "Helvetica Neue", Arial, sans-serif',
    ui: 'system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif'
  };

  /* Interface tokens in CSS px. STYLE.md "Interface" explains them; cssVars() exports them as --fw-* properties. */
  S.ui = {
    radius: { sm: 10, md: 16, lg: 24, pill: 999 },
    type: { title: 44, h1: 30, h2: 22, button: 20, body: 16, small: 13 },
    touch: 48,            // smallest tap target
    btnH: 52,             // standard button height
    btnDepth: 5,          // height of the darker "lip" under a button
    border: 3,            // outline of every panel and button
    pad: 16
  };

  /* ------------------------------------------------------------------ worlds ------------------------------------- */

  /* Per-world palettes.
     sky:     gradient stops [offset, colour] from the top of the screen (0) to the horizon (1).
     sun:     x, y as fractions of the screen (y measured from the top down to the horizon), r as a fraction of the
              screen height, the disc colour and the colour of its glow.
     haze:    the colour distance fades to. fade(theme, colour, depth) mixes any colour towards it.
     layers:  five background layer colours, FAR to NEAR. layers[0] is almost haze; layers[4] is the dark nearest ridge.
     cloud / cloudShade, ground {top, topHi, topShade, soil, soilHi, soilShade}, water where there is any.
     rim:     the colour of rim light on things in this world. accent / accent2: flowers, toadstools, lights.
     ui:      the colour of this world's banner and level buttons on the map. */
  S.world = {
    meadow: {
      name: 'Meadow',
      sky: [[0, '#4FAEE8'], [0.55, '#9EDBF4'], [1, '#FFF3C9']],
      sun: { x: 0.80, y: 0.24, r: 0.075, colour: '#FFF8CF', glow: '#FFE48A' },
      haze: '#DDF1EE',
      layers: ['#C4E3E2', '#A2D4C0', '#80C198', '#5FAB6E', '#43904E'],
      cloud: '#FFFFFF', cloudShade: '#D3E9F6',
      ground: { top: '#7FCB4B', topHi: '#B9EA73', topShade: '#4C9A3B', soil: '#A66C3F', soilHi: '#C98D58', soilShade: '#744627' },
      rim: '#FFF2B0', accent: '#FF7FA0', accent2: '#FFD84A', ui: '#5FB04A'
    },
    pine: {
      name: 'Pine Ridge',
      sky: [[0, '#2F7FBF'], [0.5, '#86C3E2'], [0.86, '#FFE7B8'], [1, '#FFD49A']],
      sun: { x: 0.20, y: 0.34, r: 0.065, colour: '#FFF1C4', glow: '#FFD27A' },
      haze: '#D9E6E4',
      layers: ['#C2D8DD', '#93B7C0', '#5E9197', '#3A6F72', '#234F4E'],
      cloud: '#FFF9EC', cloudShade: '#D7DCE6',
      ground: { top: '#5E9F57', topHi: '#93C76C', topShade: '#3A6E44', soil: '#84593A', soilHi: '#A87A52', soilShade: '#5A3A26' },
      rim: '#FFE2A0', accent: '#E86A3C', accent2: '#F4D35E', ui: '#2F7F7A'
    },
    marsh: {
      name: 'Marsh at Dusk',
      sky: [[0, '#231F4E'], [0.4, '#5B3878'], [0.72, '#C85C7C'], [0.9, '#F78F62'], [1, '#FFC878']],
      sun: { x: 0.68, y: 0.86, r: 0.09, colour: '#FFE7A8', glow: '#FF9A5C' },
      haze: '#C77F8E',
      layers: ['#B4788F', '#8B5B88', '#62477C', '#43376B', '#2A2853'],
      cloud: '#F2A08C', cloudShade: '#8E5A8C',
      ground: { top: '#3E7E66', topHi: '#6FB58A', topShade: '#27564F', soil: '#4B3B55', soilHi: '#6C5878', soilShade: '#30263D' },
      water: '#5D4F92', waterHi: '#F7A37A',
      rim: '#FF9E6A', accent: '#7EF0D0', accent2: '#FFD86A', ui: '#7A4B8E'
    },
    snow: {
      name: 'Snow Hollow',
      sky: [[0, '#5C9BD6'], [0.5, '#B5D8F2'], [0.86, '#FCEFEA'], [1, '#FFE3D6']],
      sun: { x: 0.30, y: 0.28, r: 0.06, colour: '#FFFFFF', glow: '#FFF0DC' },
      haze: '#EEF5FB',
      layers: ['#E4EEF8', '#C6DAEE', '#A3BFDF', '#7D9DC8', '#5A7BAB'],
      cloud: '#FFFFFF', cloudShade: '#D5E3F2',
      ground: { top: '#F5FAFF', topHi: '#FFFFFF', topShade: '#BCD3EA', soil: '#8494B6', soilHi: '#A9B8D4', soilShade: '#5C6C92' },
      rim: '#FFFFFF', accent: '#E2475C', accent2: '#8FD3F4', ui: '#5E97D0'
    }
  };

  /* ------------------------------------------------------------------ colour helpers ----------------------------- */

  var parseCache = {}, mixCache = {}, mixCount = 0;

  /* rgb(c) → [r, g, b, a] with r, g, b in 0..255 and a in 0..1. Accepts '#rgb', '#rrggbb', '#rrggbbaa', 'rgb()',
     'rgba()'. Anything it cannot read becomes opaque magenta so the mistake is seen at once. */
  S.rgb = function (c) {
    var hit = parseCache[c];
    if (hit) return hit;
    var out = [255, 0, 255, 1], s = String(c).trim(), m;
    if (s.charAt(0) === '#') {
      var h = s.slice(1);
      if (h.length === 3 || h.length === 4) h = h.replace(/./g, '$&$&');
      if (/^[0-9a-f]{6}([0-9a-f]{2})?$/i.test(h)) {
        out = [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16),
          h.length === 8 ? parseInt(h.slice(6, 8), 16) / 255 : 1];
      }
    } else if ((m = /^rgba?\(([^)]+)\)$/i.exec(s))) {
      var q = m[1].split(/[\s,\/]+/).filter(Boolean).map(parseFloat);
      if (q.length >= 3 && q.every(isFinite)) out = [q[0], q[1], q[2], q.length > 3 ? q[3] : 1];
    }
    parseCache[c] = out;
    return out;
  };

  function hex2(v) { v = Math.max(0, Math.min(255, Math.round(v))); return (v < 16 ? '0' : '') + v.toString(16); }
  function toStr(r, g, b, a) {
    if (a >= 0.999) return '#' + hex2(r) + hex2(g) + hex2(b);
    return 'rgba(' + Math.round(r) + ',' + Math.round(g) + ',' + Math.round(b) + ',' + (Math.round(a * 1000) / 1000) + ')';
  }
  function clamp01(k) { return k < 0 ? 0 : k > 1 ? 1 : k; }

  /* mix(a, b, k) → the colour k of the way from a to b (k = 0 gives a, k = 1 gives b). Alpha is mixed too.
     Results are cached, so calling it every frame with the same arguments costs one lookup. */
  S.mix = function (a, b, k) {
    k = clamp01(+k || 0);
    var key = a + '|' + b + '|' + (Math.round(k * 200) / 200), hit = mixCache[key];
    if (hit) return hit;
    var A = S.rgb(a), B = S.rgb(b);
    var out = toStr(A[0] + (B[0] - A[0]) * k, A[1] + (B[1] - A[1]) * k, A[2] + (B[2] - A[2]) * k, A[3] + (B[3] - A[3]) * k);
    if (++mixCount > 4000) { mixCache = {}; mixCount = 0; }   // animated colours must not grow the cache for ever
    mixCache[key] = out;
    return out;
  };

  /* shade(colour, amount) → the same colour lit or shaded. amount runs from -1 to 1:
       amount > 0 lightens towards pal.light (warm white);   shade(c,  0.3) is a highlight tone
       amount < 0 darkens towards pal.shadow (cool violet);  shade(c, -0.3) is a core-shadow tone
     Because both ends are tinted, shadows drift cool and highlights drift warm, which is the Flingwood look.
     Never darken with black or lighten with pure white. */
  S.shade = function (c, amount) {
    amount = +amount || 0;
    return amount >= 0 ? S.mix(c, pal.light, amount) : S.mix(c, pal.shadow, -amount);
  };

  /* alpha(colour, a) → the colour as an rgba() string with opacity a (0..1). */
  S.alpha = function (c, a) { var A = S.rgb(c); return toStr(A[0], A[1], A[2], Math.min(0.998, clamp01(a) * A[3])); };

  /* inkFor(colour) → the outline colour for INTERIOR lines drawn on that fill (creases, grain, seams, mouth lines):
     the fill pushed most of the way to ink, so inner lines are softer than the silhouette. */
  S.inkFor = function (c) { return S.mix(S.shade(c, -0.45), pal.ink, 0.45); };

  /* luma(colour) → perceived brightness 0..1; use it to choose ink or cream text on a coloured button. */
  S.luma = function (c) { var A = S.rgb(c); return (0.2126 * A[0] + 0.7152 * A[1] + 0.0722 * A[2]) / 255; };

  /* fade(theme, colour, depth) → atmospheric perspective: the colour mixed towards that world's haze.
     depth 0 = on the play field (unchanged), 1 = the farthest layer (75 % haze). theme is a world name or object. */
  S.fade = function (theme, c, depth) {
    var w = typeof theme === 'string' ? S.world[theme] : theme;
    return S.mix(c, (w && w.haze) || pal.light, clamp01(depth) * 0.75);
  };

  /* ------------------------------------------------------------------ numbers ------------------------------------ */

  /* rand(seed) → a function that returns the next number in [0, 1) each time it is called (mulberry32).
     The same seed always gives the same sequence, so a block's grain and cracks never shimmer between frames.
     var r = FW.style.rand(seed); var x = r(); */
  S.rand = function (seed) {
    var a = (seed | 0) ^ 0x9E3779B9;
    return function () {
      a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };

  /* hash(a, b) → one repeatable number in [0, 1) from one or two integers, with no generator object. */
  S.hash = function (a, b) {
    var h = Math.imul((a | 0) ^ 0x51ED270B, 0x9E3779B1) ^ Math.imul(((b | 0) + 0x7F4A7C15) | 0, 0x85EBCA6B);
    h ^= h >>> 15; h = Math.imul(h, 0x2C1B3C6D); h ^= h >>> 12; h = Math.imul(h, 0x297A2D39); h ^= h >>> 15;
    return (h >>> 0) / 4294967296;
  };

  /* noise(x, seed) → smooth repeatable 1-D noise in -1..1 (value noise with smoothstep). Use it with time for idle
     sway and breathing that never visibly loops: noise(t * 0.8, 7). */
  S.noise = function (x, seed) {
    var i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f);
    var a = S.hash(i, seed | 0), b = S.hash(i + 1, seed | 0);
    return (a + (b - a) * u) * 2 - 1;
  };

  S.clamp = function (v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; };
  S.lerp = function (a, b, k) { return a + (b - a) * k; };

  /* ------------------------------------------------------------------ motion ------------------------------------- */

  /* Easing curves, each k in 0..1 → 0..1 (outBack and outElastic pass 1 on the way: that is the overshoot). */
  S.ease = {
    inQuad: function (k) { return k * k; },
    outQuad: function (k) { return 1 - (1 - k) * (1 - k); },
    inOut: function (k) { return k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2; },
    outCubic: function (k) { return 1 - Math.pow(1 - k, 3); },
    inBack: function (k) { var c = 1.70158; return (c + 1) * k * k * k - c * k * k; },          // anticipation
    outBack: function (k) { var c = 1.70158; return 1 + (c + 1) * Math.pow(k - 1, 3) + c * Math.pow(k - 1, 2); },  // overshoot
    outElastic: function (k) {
      if (k <= 0) return 0; if (k >= 1) return 1;
      return Math.pow(2, -10 * k) * Math.sin((k * 10 - 0.75) * (TAU / 3)) + 1;
    },
    outBounce: function (k) {
      var n = 7.5625, d = 2.75;
      if (k < 1 / d) return n * k * k;
      if (k < 2 / d) return n * (k -= 1.5 / d) * k + 0.75;
      if (k < 2.5 / d) return n * (k -= 2.25 / d) * k + 0.9375;
      return n * (k -= 2.625 / d) * k + 0.984375;
    }
  };

  /* spring(age, freq, damp) → a decaying wobble in -1..1 that starts at 1 and settles to 0; age in seconds since the
     event. Multiply it by a squash amount for landings and hits: squash(g, 1 - 0.25 * spring(age, 5, 6)).
     Defaults: 4.5 wobbles a second, damping 6 (settled after about 0.6 s). */
  S.spring = function (age, freq, damp) {
    if (age < 0) return 1;
    return Math.exp(-(damp || 6) * age) * Math.cos(TAU * (freq || 4.5) * age);
  };

  /* squash(g, k, footY) scales the context so the drawing keeps its area: k > 1 stretches it tall and thin,
     k < 1 squashes it short and wide. If footY is given (art px below the centre, e.g. the radius) the scaling pivots
     on that point, so a squashed character stays on the ground. Call inside save/restore, before drawing. */
  S.squash = function (g, k, footY) {
    k = S.clamp(k, 0.5, 1.8);
    if (footY) g.translate(0, footY);
    g.scale(1 / k, k);
    if (footY) g.translate(0, -footY);
  };

  /* stretchAlong(g, vx, vy, amount) stretches the context along the direction (vx, vy) and thins it across, keeping
     area. amount 0 = none, 0.25 = a fast flight. Use for heroes in flight; flightStretch(speed) gives the amount. */
  S.stretchAlong = function (g, vx, vy, amount) {
    if (!amount || (!vx && !vy)) return;
    var a = Math.atan2(vy, vx), k = 1 + S.clamp(amount, -0.4, 0.6);
    g.rotate(a); g.scale(k, 1 / k); g.rotate(-a);
  };

  /* flightStretch(speed in m/s) → the stretch amount everyone uses for a flying body: 0 below 4 m/s, 0.22 at 24 m/s. */
  S.flightStretch = function (speed) { return S.clamp((speed - 4) / 20, 0, 1) * 0.22; };

  /* ------------------------------------------------------------------ paths -------------------------------------- */

  /* path(fn) → a new Path2D built by fn(p). Lets lit(), crescent() and grain() reuse one shape:
     var body = FW.style.path(function (p) { FW.style.blob(p, 0, 0, 30, 28, {seed: 3}); }); */
  S.path = function (fn) { var p = new Path2D(); if (fn) fn(p); return p; };

  /* circle(p, x, y, r) and ellipse(p, x, y, rx, ry, rot) add closed round subpaths. */
  S.circle = function (p, x, y, r) { p.moveTo(x + r, y); p.arc(x, y, Math.max(0, r), 0, TAU); p.closePath(); };
  S.ellipse = function (p, x, y, rx, ry, rot) {
    var c = Math.cos(rot || 0), s = Math.sin(rot || 0);
    p.moveTo(x + rx * c, y + rx * s); p.ellipse(x, y, Math.max(0, rx), Math.max(0, ry), rot || 0, 0, TAU); p.closePath();
  };

  /* roundRect(p, x, y, w, h, r) adds a rectangle with rounded corners; x, y is the top-left corner. r is one radius or
     [topLeft, topRight, bottomRight, bottomLeft]. Radii are clamped to half the shorter side. */
  S.roundRect = function (p, x, y, w, h, r) {
    var m = Math.min(Math.abs(w), Math.abs(h)) / 2, q = (r && r.length) ? r : [r || 0, r || 0, r || 0, r || 0];
    var a = Math.min(q[0], m), b = Math.min(q[1], m), c = Math.min(q[2], m), d = Math.min(q[3], m);
    p.moveTo(x + a, y);
    p.lineTo(x + w - b, y); p.arcTo(x + w, y, x + w, y + b, b);
    p.lineTo(x + w, y + h - c); p.arcTo(x + w, y + h, x + w - c, y + h, c);
    p.lineTo(x + d, y + h); p.arcTo(x, y + h, x, y + h - d, d);
    p.lineTo(x, y + a); p.arcTo(x, y, x + a, y, a);
    p.closePath();
  };

  /* roundPoly(p, pts, r) adds a closed polygon through pts = [[x, y], ...] with every corner rounded by radius r
     (a number, or one radius per point). Each radius is clamped so short edges never fold. This is the Tinker and
     block shape tool: angular, but never knife-sharp. */
  S.roundPoly = function (p, pts, r) {
    var n = pts.length; if (n < 3) return;
    var i, lens = [];
    for (i = 0; i < n; i++) { var u = pts[i], v = pts[(i + 1) % n]; lens.push(Math.hypot(v[0] - u[0], v[1] - u[1])); }
    var last = pts[n - 1], first = pts[0];
    p.moveTo((last[0] + first[0]) / 2, (last[1] + first[1]) / 2);
    for (i = 0; i < n; i++) {
      var c = pts[i], nx = pts[(i + 1) % n];
      var rr = (r && r.length) ? (r[i] || 0) : (r || 0);
      rr = Math.min(rr, lens[(i + n - 1) % n] * 0.45, lens[i] * 0.45);
      if (rr > 0.01) p.arcTo(c[0], c[1], (c[0] + nx[0]) / 2, (c[1] + nx[1]) / 2, rr); else p.lineTo(c[0], c[1]);
    }
    p.closePath();
  };

  /* smooth(p, pts, closed, tension) adds a smooth curve THROUGH every point of pts = [[x, y], ...] (Catmull-Rom as
     cubic Béziers). closed defaults to true. tension 0.5 is round (default); lower is tighter. The hero shape tool. */
  S.smooth = function (p, pts, closed, tension) {
    var n = pts.length; if (n < 2) return;
    if (closed === undefined) closed = true;
    var k = (tension === undefined ? 0.5 : tension) / 3;
    function at(i) { return closed ? pts[(i + n) % n] : pts[Math.max(0, Math.min(n - 1, i))]; }
    p.moveTo(pts[0][0], pts[0][1]);
    var count = closed ? n : n - 1;
    for (var i = 0; i < count; i++) {
      var a = at(i - 1), b = at(i), c = at(i + 1), d = at(i + 2);
      p.bezierCurveTo(b[0] + (c[0] - a[0]) * k, b[1] + (c[1] - a[1]) * k,
        c[0] - (d[0] - b[0]) * k, c[1] - (d[1] - b[1]) * k, c[0], c[1]);
    }
    if (closed) p.closePath();
  };

  /* blob(p, cx, cy, rx, ry, o) adds a soft organic closed shape: an ellipse whose radius is varied by seeded noise.
     o = { seed: 1, wobble: 0.08 (fraction of the radius), n: 9 (control points), rot: 0 (radians),
           t: undefined, speed: 1 }
     With no o.t the blob is identical every frame (no boiling line). Pass o.t (seconds) only when the shape should
     breathe: the points then drift smoothly, never jump. Returns the control points. */
  S.blob = function (p, cx, cy, rx, ry, o) {
    o = o || {};
    var n = o.n || 9, wob = o.wobble === undefined ? 0.08 : o.wobble, seed = o.seed || 1, rot = o.rot || 0, pts = [];
    for (var i = 0; i < n; i++) {
      var a = rot + i / n * TAU;
      var k = (o.t === undefined) ? (S.hash(i, seed) * 2 - 1) : S.noise(o.t * (o.speed || 1) + i * 7.31, seed + i);
      var m = 1 + k * wob;
      pts.push([cx + Math.cos(a) * rx * m, cy + Math.sin(a) * ry * m]);
    }
    S.smooth(p, pts, true, 0.5);
    return pts;
  };

  /* star(p, cx, cy, R, o) adds a plump star. o = { n: 5 points, inner: 0.52 (inner radius as a fraction of R),
     round: 0.18 (corner radius as a fraction of R), rot: 0 }. One point is up when rot is 0. */
  S.star = function (p, cx, cy, R, o) {
    o = o || {};
    var n = o.n || 5, inner = o.inner === undefined ? 0.52 : o.inner, pts = [], rad = [];
    var round = (o.round === undefined ? 0.18 : o.round) * R;
    for (var i = 0; i < n * 2; i++) {
      var a = -Math.PI / 2 + (o.rot || 0) + i * Math.PI / n, r = (i % 2) ? R * inner : R;
      pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]); rad.push((i % 2) ? round * 0.5 : round);
    }
    S.roundPoly(p, pts, rad);
  };

  /* gear(p, cx, cy, R, teeth, depth, rot) adds a cog outline (outer radius R, tooth depth as a fraction of R, default
     0.22). Punch the axle hole yourself. Shared by Tinker debris, interface ornaments and effects. */
  S.gear = function (p, cx, cy, R, teeth, depth, rot) {
    teeth = teeth || 8; depth = depth === undefined ? 0.22 : depth; rot = rot || 0;
    var r0 = R * (1 - depth), step = TAU / teeth, pts = [];
    for (var i = 0; i < teeth; i++) {
      var a = rot + i * step;
      [[-0.30, r0], [-0.18, R], [0.18, R], [0.30, r0]].forEach(function (q) {
        pts.push([cx + Math.cos(a + q[0] * step) * q[1], cy + Math.sin(a + q[0] * step) * q[1]]);
      });
    }
    S.roundPoly(p, pts, R * 0.05);
  };

  /* ------------------------------------------------------------------ paint -------------------------------------- */

  /* grad(g, x0, y0, x1, y1, stops) → a linear gradient. stops is either a list of colours spread evenly
     (['#a', '#b', '#c']) or a list of [offset, colour] pairs ([[0, '#a'], [0.7, '#b'], [1, '#c']]), which is the form
     the world sky tables use. */
  S.grad = function (g, x0, y0, x1, y1, stops) { return addStops(g.createLinearGradient(x0, y0, x1, y1), stops); };

  /* rgrad(g, x, y, r0, r1, stops, fx, fy) → a radial gradient centred on (x, y) from radius r0 to r1; stops as for
     grad(). fx, fy optionally move the inner circle's centre (for an off-centre hot spot). */
  S.rgrad = function (g, x, y, r0, r1, stops, fx, fy) {
    return addStops(g.createRadialGradient(fx === undefined ? x : fx, fy === undefined ? y : fy, Math.max(0, r0), x, y, Math.max(0.001, r1)), stops);
  };

  function addStops(gr, stops) {
    var n = stops.length;
    for (var i = 0; i < n; i++) {
      var s = stops[i];
      if (typeof s === 'string') gr.addColorStop(n > 1 ? i / (n - 1) : 0, s);
      else gr.addColorStop(clamp01(s[0]), s[1]);
    }
    return gr;
  }

  /* skyGrad(g, theme, yTop, yHorizon) → that world's sky gradient, ready to use as a fillStyle. */
  S.skyGrad = function (g, theme, yTop, yHorizon) {
    var w = typeof theme === 'string' ? S.world[theme] : theme;
    return S.grad(g, 0, yTop, 0, yHorizon, w.sky);
  };

  /* outline(g, w, colour) strokes the CURRENT path of g as a Flingwood outline: round joins and caps, weight w art
     pixels (default line.w = 3), colour default pal.ink. Pass a Path2D as a fourth argument to stroke that instead.
     Always fill first, outline last, so the line sits on top of the paint. */
  S.outline = function (g, w, colour, path) {
    g.lineJoin = 'round'; g.lineCap = 'round';
    g.lineWidth = w || S.line.w;
    g.strokeStyle = colour || S.line.colour;
    if (path) g.stroke(path); else g.stroke();
  };

  /* softShadow(g, x, y, rx, ry, alpha) paints the contact shadow: a soft violet ellipse centred on (x, y), darkest in
     the middle, gone at the edge. alpha defaults to 0.28. Draw it BEFORE the object, on the ground under its feet,
     about 0.9 of the object's half-width wide and a fifth as tall; shrink and fade it as the object rises. */
  S.softShadow = function (g, x, y, rx, ry, alpha) {
    if (rx <= 0 || ry <= 0) return;
    alpha = alpha === undefined ? 0.28 : alpha;
    g.save();
    g.translate(x, y); g.scale(1, ry / rx);
    g.fillStyle = S.rgrad(g, 0, 0, 0, rx, [[0, S.alpha(pal.shadow, alpha)], [0.55, S.alpha(pal.shadow, alpha * 0.7)], [1, S.alpha(pal.shadow, 0)]]);
    g.beginPath(); g.arc(0, 0, rx, 0, TAU); g.fill();
    g.restore();
  };

  /* crescent(g, path, dx, dy, colour, alpha, blend) paints, INSIDE the Path2D, the sliver that hugs its edge on the
     side (dx, dy), as thick as that offset is long. This one tool draws all cel shading:
       core shadow   crescent(g, body, 7, 9, pal.shadeTint, 1, 'multiply')   (down-right, away from the light)
       edge light    crescent(g, body, -2.5, -3, pal.light, 0.5)             (up-left, towards the light)
     It follows the real silhouette, so ears, quills and chamfers are shaded for free. blend is an optional
     globalCompositeOperation ('multiply' for shadows that must keep the colour of markings under them). */
  S.crescent = function (g, path, dx, dy, colour, alpha, blend) {
    g.save();
    g.clip(path);
    if (alpha !== undefined) g.globalAlpha *= alpha;
    if (blend) g.globalCompositeOperation = blend;
    g.translate(-dx, -dy);
    var cut = new Path2D();
    cut.rect(-4096, -4096, 8192, 8192);
    cut.addPath(path);
    g.fillStyle = colour;
    g.fill(cut, 'evenodd');
    g.restore();
  };

  /* lit(g, path, colour, o) is THE shading recipe, applied to any Path2D in one call (STYLE.md "Light"):
       1 base     a gentle gradient across the shape from a lighter tone (top left) to a darker one (bottom right)
       2 marks    o.paint(g), if given, draws markings (belly patch, stripes, plates, grain) clipped to the shape
       3 core     a hard-edged core shadow crescent on the bottom right, multiplied over base AND markings
       4 bounce   a thin, lighter band along the very bottom-right edge, inside the shadow (reflected light)
       5 edge     a thin bright crescent along the top-left edge
       6 line     the ink outline
     o = { r: 32        the size of the shape (about its radius, art px); every thickness below scales with it
           paint: fn(g) markings, drawn after the base and before the shading so they are shaded too
           core: 0.26   core shadow thickness as a fraction of r (0 turns the shadow and the bounce off)
           coreAlpha: 1 strength of the core shadow (0.6 for pale things such as snow and cream)
           bounce: 0.07, bounceColour: pal.light (pass the world's rim colour for heroes and Tinkers), bounceAlpha: 0.22
           edge: 0.07, edgeAlpha: 0.5
           flat: false  true skips the base gradient (use for very small parts)
           outline: true, w: line.w, ink: pal.ink }
     Add the gloss (gloss()) and the contact shadow (softShadow()) yourself: they depend on the object. */
  S.lit = function (g, path, colour, o) {
    o = o || {};
    var r = o.r || 32, L = S.light;
    g.fillStyle = o.flat ? colour : S.grad(g, L.x * r, L.y * r, -L.x * r, -L.y * r, [[0, S.shade(colour, 0.14)], [0.5, colour], [1, S.shade(colour, -0.08)]]);
    g.fill(path);
    if (o.paint) { g.save(); g.clip(path); o.paint(g); g.restore(); }
    var core = o.core === undefined ? 0.26 : o.core;
    if (core > 0) {
      S.crescent(g, path, -L.x * r * core, -L.y * r * core, pal.shadeTint, o.coreAlpha === undefined ? 1 : o.coreAlpha, 'multiply');
      var bounce = o.bounce === undefined ? 0.07 : o.bounce;
      if (bounce > 0) S.crescent(g, path, -L.x * r * bounce, -L.y * r * bounce, o.bounceColour || pal.light, o.bounceAlpha === undefined ? 0.22 : o.bounceAlpha);
    }
    var edge = o.edge === undefined ? 0.07 : o.edge;
    if (edge > 0) S.crescent(g, path, L.x * r * edge, L.y * r * edge, pal.light, o.edgeAlpha === undefined ? 0.5 : o.edgeAlpha);
    if (o.outline !== false) S.outline(g, o.w, o.ink, path);
  };

  /* gloss(g, x, y, rx, ry, rot, alpha) paints the glossy highlight: a clean warm-white bean, no outline. Place it on
     the top-left shoulder of the form, at about (-0.42 r, -0.48 r), rx 0.26 r, ry 0.13 r, rot -0.7 (follow the
     curve). alpha defaults to 0.75: 0.9 for glass and eyes, 0.75 brass, 0.35 fur, 0.2 stone, none on wood. */
  S.gloss = function (g, x, y, rx, ry, rot, alpha) {
    g.save();
    g.globalAlpha *= alpha === undefined ? 0.75 : alpha;
    g.fillStyle = pal.light;
    g.beginPath(); g.ellipse(x, y, Math.max(0, rx), Math.max(0, ry), rot || 0, 0, TAU); g.fill();
    g.restore();
  };

  /* glint(g, x, y, r, alpha) paints the pure white dot with a smaller companion that goes on eyes, glass and polished
     brass. Pure white is allowed here and nowhere else. */
  S.glint = function (g, x, y, r, alpha) {
    g.save();
    g.globalAlpha *= alpha === undefined ? 1 : alpha;
    g.fillStyle = pal.white;
    g.beginPath(); g.arc(x, y, r, 0, TAU); g.arc(x + r * 1.5, y + r * 1.7, r * 0.42, 0, TAU); g.fill();
    g.restore();
  };

  /* rim(g, path, colour, w, alpha) paints a rim light just INSIDE the bottom-right edge of the Path2D: light arriving
     from behind, in the world's rim colour (FW.style.world[theme].rim). w is its thickness (default 2.5 art px),
     alpha defaults to 0.7. Use it on heroes and Tinkers so they lift off the background. Order:
     lit(g, body, c, {outline: false}); rim(g, body, world.rim); outline(g, 3, null, body). */
  S.rim = function (g, path, colour, w, alpha) {
    w = w || 2.5;
    S.crescent(g, path, -S.light.x * w, -S.light.y * w, colour || pal.light, alpha === undefined ? 0.7 : alpha);
  };

  /* glow(g, x, y, r, colour, alpha) paints a soft additive halo (firefly, porthole eye, sun, sparks). It switches to
     'lighter' blending and back. alpha defaults to 0.6. Keep r modest: big additive fills cost fill rate on phones. */
  S.glow = function (g, x, y, r, colour, alpha) {
    if (r <= 0) return;
    alpha = alpha === undefined ? 0.6 : alpha;
    g.save();
    g.globalCompositeOperation = 'lighter';
    g.fillStyle = S.rgrad(g, x, y, 0, r, [[0, S.alpha(colour, alpha)], [0.4, S.alpha(colour, alpha * 0.45)], [1, S.alpha(colour, 0)]]);
    g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();
    g.restore();
  };

  /* ---- grain ---- */

  var grainTile = null, grainPattern = null;
  function makeGrain() {
    var n = 128, c = document.createElement('canvas'); c.width = c.height = n;
    var x = c.getContext('2d'), img = x.createImageData(n, n), d = img.data, r = S.rand(1977);
    for (var i = 0; i < n * n; i++) {
      var v = r(), dark = v < 0.5, a = Math.pow(r(), 2.2) * 150;
      d[i * 4] = dark ? 42 : 255; d[i * 4 + 1] = dark ? 27 : 246; d[i * 4 + 2] = dark ? 61 : 220; d[i * 4 + 3] = a;
    }
    x.putImageData(img, 0, 0);
    return c;
  }

  /* grain(g, path, alpha, scale, box) lays fine paper grain over the Path2D. alpha defaults to 0.10; scale to 1 (one
     grain = one art pixel; 2 is coarser). With path = null it fills the rectangle box = [x, y, w, h] instead (inside
     whatever clip is current). The grain is a fixed tile anchored to the object's own coordinates, so it travels and
     turns with the object and never crawls. Use it on big flat areas only: ground, panels, large blocks, sky bands.
     Skip it on anything smaller than about 40 px. */
  S.grain = function (g, path, alpha, scale, box) {
    if (typeof document === 'undefined') return;
    if (!grainTile) grainTile = makeGrain();
    if (!grainPattern) grainPattern = g.createPattern(grainTile, 'repeat');
    if (!grainPattern) return;
    var k = scale || 1;
    g.save();
    if (path) g.clip(path);
    g.globalAlpha *= alpha === undefined ? 0.10 : alpha;
    g.scale(k, k);
    g.fillStyle = grainPattern;
    if (box) g.fillRect(box[0] / k, box[1] / k, box[2] / k, box[3] / k);
    else g.fillRect(-2048, -2048, 4096, 4096);
    g.restore();
  };

  /* speckle(g, path, n, seed, colour, o) scatters n small soft-cornered flecks inside the Path2D within the box
     o = { x, y, w, h, min: 1, max: 2.6 (fleck radius), alpha: 0.5 }. Seeded, so it never moves. Stone flecks, fur
     freckles, snow sparkle, soil pebbles. */
  S.speckle = function (g, path, n, seed, colour, o) {
    o = o || {};
    var r = S.rand(seed || 1), x0 = o.x === undefined ? -32 : o.x, y0 = o.y === undefined ? -32 : o.y;
    var w = o.w === undefined ? 64 : o.w, h = o.h === undefined ? 64 : o.h, mn = o.min || 1, mx = o.max || 2.6;
    g.save();
    if (path) g.clip(path);
    g.globalAlpha *= o.alpha === undefined ? 0.5 : o.alpha;
    g.fillStyle = colour;
    g.beginPath();
    for (var i = 0; i < n; i++) {
      var px = x0 + r() * w, py = y0 + r() * h, rr = mn + r() * (mx - mn);
      g.moveTo(px + rr, py); g.ellipse(px, py, rr, rr * (0.6 + r() * 0.4), r() * 3, 0, TAU);
    }
    g.fill();
    g.restore();
  };

  /* ---- ready-made lit forms ---- */

  /* ball(g, x, y, r, colour, o) draws a complete lit sphere with the recipe: lit() plus a gloss on the shoulder.
     o takes everything lit() takes, plus gloss: 0.6 (alpha; 0 for none) and shadow: false (true also draws a contact
     shadow under it). The reference for every round thing. */
  S.ball = function (g, x, y, r, colour, o) {
    o = o || {};
    g.save(); g.translate(x, y);
    if (o.shadow) S.softShadow(g, 0, r * 0.98, r * 0.95, r * 0.2);
    var p = new Path2D(); p.arc(0, 0, r, 0, TAU);
    var q = { r: r }; for (var k in o) q[k] = o[k];
    S.lit(g, p, colour, q);
    var a = o.gloss === undefined ? 0.6 : o.gloss;
    if (a > 0) S.gloss(g, -r * 0.42, -r * 0.48, r * 0.26, r * 0.13, -0.7, a);
    g.restore();
  };

  /* box(g, x, y, w, h, rad, colour, o) draws a complete lit box with rounded corners; x, y is its CENTRE. The top and
     left edges catch the light, the bottom and right fall into shadow. o as for lit() (r defaults from the size). */
  S.box = function (g, x, y, w, h, rad, colour, o) {
    o = o || {};
    g.save(); g.translate(x, y);
    var p = new Path2D(); S.roundRect(p, -w / 2, -h / 2, w, h, rad === undefined ? 5 : rad);
    var q = { r: Math.min(w, h) * 0.5, core: 0.2, bounce: 0.06, edge: 0.09 }; for (var k in o) q[k] = o[k];
    S.lit(g, p, colour, q);
    g.restore();
  };

  /* rivet(g, x, y, r, colour) draws one Tinker rivet: a tiny lit dome with a thin outline and a glint. r is usually
     2.5 to 4 art px; colour defaults to pal.brassHi. Rivets sit in rows, evenly spaced, never singly at random. */
  S.rivet = function (g, x, y, r, colour) {
    colour = colour || pal.brassHi;
    g.fillStyle = S.shade(colour, -0.35);
    g.beginPath(); g.arc(x + r * 0.25, y + r * 0.3, r, 0, TAU); g.fill();
    g.fillStyle = colour;
    g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();
    S.outline(g, Math.max(1, r * 0.4), S.inkFor(colour));
    g.fillStyle = pal.white;
    g.beginPath(); g.arc(x - r * 0.3, y - r * 0.35, r * 0.3, 0, TAU); g.fill();
  };

  /* text(g, str, x, y, o) draws game lettering on a canvas: fat ink stroke, a darker drop edge below, then the fill.
     o = { size: 28 (px), font: font.display, weight: 800, fill: pal.cream (or a gradient), ink: pal.ink,
           w: size * 0.22 (stroke weight), drop: size * 0.09, align: 'center', base: 'middle' }
     For scores popping in the world, banners and HUD numbers. DOM text uses the CSS in STYLE.md instead. */
  S.text = function (g, str, x, y, o) {
    o = o || {};
    var size = o.size || 28, ink = o.ink || pal.ink, w = o.w === undefined ? size * 0.22 : o.w;
    var drop = o.drop === undefined ? size * 0.09 : o.drop;
    g.save();
    g.font = (o.weight || 800) + ' ' + size + 'px ' + (o.font || S.font.display);
    g.textAlign = o.align || 'center'; g.textBaseline = o.base || 'middle';
    g.lineJoin = 'round'; g.lineCap = 'round'; g.miterLimit = 2;
    if (w > 0) {
      g.strokeStyle = ink; g.lineWidth = w;
      if (drop > 0) g.strokeText(str, x, y + drop);
      g.strokeText(str, x, y);
    }
    g.fillStyle = o.fill || pal.cream;
    g.fillText(str, x, y);
    g.restore();
  };

  /* ------------------------------------------------------------------ materials ---------------------------------- */

  /* dmgStage(dmg) → 0, 1, 2 or 3 for a block's damage 0..1. Everyone who draws or sounds damage uses these same
     thresholds: 0 sound (below 0.2), 1 scuffed (0.2 to 0.45), 2 cracked (0.45 to 0.7), 3 failing (0.7 and above). */
  S.dmgStage = function (dmg) { return dmg >= 0.7 ? 3 : dmg >= 0.45 ? 2 : dmg >= 0.2 ? 1 : 0; };

  /* Material table: colours and finish for the three block materials. gloss is the gloss() alpha, corner the corner
     radius of a block in art px, crack the colour of crack lines, chip the colour shown where a piece has gone. */
  S.mat = {
    wood:  { base: pal.wood,  shade: pal.woodShade,  hi: pal.woodHi,  gloss: 0,    corner: 4, crack: '#5E3518', chip: '#F7D9A8', detail: '#A9703A' },
    stone: { base: pal.stone, shade: pal.stoneShade, hi: pal.stoneHi, gloss: 0.2,  corner: 7, crack: '#444B5A', chip: '#DDE3E8', detail: '#838C9A' },
    glass: { base: pal.glass, shade: pal.glassShade, hi: pal.glassHi, gloss: 0.9,  corner: 3, crack: '#F4FDFF', chip: '#FFFFFF', detail: '#7CC3DA', alpha: 0.72 }
  };

  /* ------------------------------------------------------------------ CSS ---------------------------------------- */

  function kebab(s) { return s.replace(/[A-Z]/g, function (m) { return '-' + m.toLowerCase(); }); }

  /* cssVars(el) writes the palette and interface tokens as CSS custom properties on el (default: the <html>
     element), so css/ui.css can say var(--fw-honey), var(--fw-honey-shade), var(--fw-ink), var(--fw-font-display),
     var(--fw-r-md), var(--fw-world-marsh-ui) and stay in step with the canvas art. It runs once by itself when this
     file loads; call it again only for a different element. Returns the map of names to values. */
  S.cssVars = function (el) {
    var out = {};
    Object.keys(pal).forEach(function (k) { out['--fw-' + kebab(k)] = pal[k]; });
    out['--fw-font-display'] = S.font.display; out['--fw-font-ui'] = S.font.ui;
    Object.keys(S.ui.radius).forEach(function (k) { out['--fw-r-' + k] = S.ui.radius[k] + 'px'; });
    Object.keys(S.ui.type).forEach(function (k) { out['--fw-t-' + k] = S.ui.type[k] + 'px'; });
    out['--fw-touch'] = S.ui.touch + 'px'; out['--fw-btn-h'] = S.ui.btnH + 'px';
    out['--fw-btn-depth'] = S.ui.btnDepth + 'px'; out['--fw-border'] = S.ui.border + 'px'; out['--fw-pad'] = S.ui.pad + 'px';
    Object.keys(S.world).forEach(function (k) {
      var w = S.world[k];
      out['--fw-world-' + k + '-ui'] = w.ui;
      out['--fw-world-' + k + '-sky'] = 'linear-gradient(180deg,' + w.sky.map(function (s) { return s[1] + ' ' + Math.round(s[0] * 100) + '%'; }).join(',') + ')';
    });
    el = el || (typeof document !== 'undefined' && document.documentElement);
    if (el && el.style) Object.keys(out).forEach(function (k) { el.style.setProperty(k, out[k]); });
    return out;
  };
  try { S.cssVars(); } catch (e) { /* no DOM: fine */ }
})();
