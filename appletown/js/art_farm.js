'use strict';
/* =====================================================================================================================
   art_farm.js: the farm of Appletown, drawn with K (js/isokit.js) to the rules of dev/STYLE.md.
   Gallery with every type, crop, growth stage and animal state: dev/farm.html.

   Fills ART[type] = { variants, sprite(variant) -> K sprite (cached), dyn(g, e, t, now) } for
     field (3 variants; dyn draws the seven crops of data.js through five growth stages, swaying, with a sparkle
            when ripe, and a marker board at the south corner that shows which crop is planted), bakery, mill (sails turn in dyn), dairy, diner, loom, barn,
     and the pens coop (chickens), pasture (cows), fold (sheep), apiary (bee hives and bees).
   dyn is drawn right after the sprite with the origin on the building's north corner. It reads only the contract's
   fields: e.crop / e.t0 for fields, e.a[i].t0 for pens, e.q for workshops (working while it is not empty).
   Nothing is written to e; what little must be remembered between frames (the angle of the mill's sails) is kept
   in a WeakMap here. Every design in this file is our own.

   For the engine:
     - Crops and animals stand up from the ground, so fields and pens must be depth-sorted like buildings.
     - Pens draw their near fence from a second cached sprite in dyn, after the animals, so animals are seen behind
       it. The coop also shows two chicks that follow its first hen; they are decoration, not animals of e.a.
     - ART.farm.plant(crop, stage, variant), ART.farm.marker(crop), ART.farm.product(kind) and
       ART.farm.animal(kind, variant, pose, dir, sl) give the cached K sprites of a single plant, crop marker, product
       or animal (origin at its foot) if another part wants to show one. Animal poses: stand, walk1, walk2, eat, hungry,
       hungry2 (the same with the eyes shut, for its slow blink), ready, front (cow and sheep: turned to the viewer); dir 1 faces right, -1 left; sl 1 heads down the screen, -1 up.
   ===================================================================================================================== */
(() => {
  if (typeof K === 'undefined') return;
  let A; try { A = (typeof ART !== 'undefined' && ART) ? ART : null; } catch (e) { A = null; }
  if (!A) A = window.ART = window.ART || {};
  const P = K.PAL, PI = Math.PI, TAU = PI * 2, pt = K.pt, W = P.wall, R = P.roof, T = P.trim, D = P.door, AC = P.accent, G = P.ground, LF = P.leaf;
  const DATA_B = (typeof B !== 'undefined') ? B : {}, DATA_C = (typeof CROPS !== 'undefined') ? CROPS : {};
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, f) => a + (b - a) * f, ease = f => f * f * (3 - 2 * f);
  // a number in [0,1) that depends only on its arguments (never Math.random: art must not flicker)
  const hash = (a, b) => { let h = (Math.imul((a | 0) ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul((b | 0) + 0x7f4a7c15, 0xc2b2ae35)) | 0; h ^= h >>> 15; h = Math.imul(h, 0x2c1b3c6d); h ^= h >>> 12; h = Math.imul(h, 0x297a2d39); h ^= h >>> 15; return (h >>> 0) / 4294967296; };
  const cache = {}, memo = (key, fn) => cache[key] || (cache[key] = fn());
  const state = new WeakMap(), mem = e => { let s = state.get(e); if (!s) state.set(e, s = {}); return s; };
  const idOf = e => ((e && e.id) | 0) * 31 + ((e && e.x) | 0) * 7 + ((e && e.y) | 0) * 13 + 1;

  // ---- small 2D drawing helpers (screen pixels, y down) -------------------------------------------------------------
  const ell = (g, x, y, rx, ry, col, rot) => { g.fillStyle = col; g.beginPath(); g.ellipse(x, y, rx, ry, rot || 0, 0, TAU); g.fill(); };
  const dot = (g, x, y, r, col) => { g.fillStyle = col; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); };
  const seg = (g, x0, y0, x1, y1, col, lw) => { g.strokeStyle = col; g.lineWidth = lw || 1; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); };
  const bend = (g, x0, y0, cx, cy, x1, y1, col, lw) => { g.strokeStyle = col; g.lineWidth = lw || 1; g.beginPath(); g.moveTo(x0, y0); g.quadraticCurveTo(cx, cy, x1, y1); g.stroke(); };
  const poly = (g, pts, col) => { g.fillStyle = col; g.beginPath(); for (let i = 0; i < pts.length; i += 2) i ? g.lineTo(pts[i], pts[i + 1]) : g.moveTo(pts[i], pts[i + 1]); g.closePath(); g.fill(); };
  // a pointed leaf from its stalk end (x0, y0) to its tip (x1, y1), w px wide at its belly
  const leaf = (g, x0, y0, x1, y1, w, col, vein) => {
    const dx = x1 - x0, dy = y1 - y0, L = Math.hypot(dx, dy) || 1, nx = -dy / L * w, ny = dx / L * w, mx = x0 + dx * .45, my = y0 + dy * .45;
    g.fillStyle = col; g.beginPath(); g.moveTo(x0, y0); g.quadraticCurveTo(mx + nx, my + ny, x1, y1); g.quadraticCurveTo(mx - nx, my - ny, x0, y0); g.fill();
    if (vein) seg(g, x0 + dx * .1, y0 + dy * .1, x0 + dx * .85, y0 + dy * .85, vein, .5);
  };
  // a round fruit with a highlight (r px)
  const fruit = (g, x, y, r, col) => { dot(g, x, y, r, K.shade(col, -.22)); dot(g, x - r * .12, y - r * .14, r * .84, col); dot(g, x - r * .36, y - r * .4, r * .3, K.shade(col, .5)); };
  // a four-pointed twinkle, a 0..1
  const twinkle = (g, x, y, s, a) => {
    if (a <= 0) return; g.globalAlpha = a; g.fillStyle = '#fffbe6'; g.beginPath();
    g.moveTo(x, y - s); g.quadraticCurveTo(x, y, x + s, y); g.quadraticCurveTo(x, y, x, y + s); g.quadraticCurveTo(x, y, x - s, y); g.quadraticCurveTo(x, y, x, y - s); g.fill();
    g.fillStyle = '#ffffff'; g.beginPath(); g.arc(x, y, s * .22, 0, TAU); g.fill(); g.globalAlpha = 1;
  };
  // a small sprite whose origin is the foot of the thing drawn: half-width hw, height up
  const small = (hw, up, fn, o) => K.sprite(0, 0, up, fn, Object.assign({ pad: Math.ceil(hw + 3) }, o));
  // draw a foot-anchored sprite at a tile point, optionally mirrored, scaled and sheared (sway)
  const put = (g, s, tx, ty, z, sc, sh) => { const p = pt(tx, ty, z || 0); if (sc == null && !sh) { g.drawImage(s.c, p.x - s.ax, p.y - s.ay, s.w, s.h); return; } g.save(); g.translate(p.x, p.y); g.transform(sc || 1, 0, (sh || 0) * (sc || 1), sc || 1, 0, 0); g.drawImage(s.c, -s.ax, -s.ay, s.w, s.h); g.restore(); };
  // warm flickering light laid over a window pane on a wall while a workshop is busy
  // (the panes are plain daylight glass in the sprite, so an idle shop and a busy one differ at a glance). k: strength,
  // about .8 for an empty pane and .4 for a shop window whose goods must stay visible; shape 'arch' for arched panes.
  const paneGlow = (g, side, tx, ty, z, w, h, t, seed, k, shape) => K.on(g, side, tx, ty, z, q => {
    const a = (k || .8) * (.84 + .1 * Math.sin(t * 9 + seed) + .06 * Math.sin(t * 23 + seed * 3)), gr = q.createLinearGradient(0, -h, 0, 0); gr.addColorStop(0, K.alpha('#fff3b0', a)); gr.addColorStop(1, K.alpha('#ffc64a', a));
    q.fillStyle = K.alpha(AC.glow, .2 * a); K.rr(q, -w / 2 - 2.6, -h - 2.6, w + 5.2, h + 5.2, 3); q.fill(); q.fillStyle = gr;
    if (shape === 'arch') { q.beginPath(); q.moveTo(-w / 2, 0); q.lineTo(-w / 2, -h + w / 2); q.arc(0, -h + w / 2, w / 2, PI, 0); q.lineTo(w / 2, 0); q.fill(); } else q.fillRect(-w / 2, -h, w, h);
    q.fillStyle = K.alpha('#ffffff', .3 * a); q.fillRect(-w / 2 + .6, -h + (shape === 'arch' ? w / 2 : .8), Math.max(1, w * .16), h * .5);
  });
  const glowAll = (g, m, t, seed) => { for (const w of m.win) paneGlow(g, w[0], w[1], w[2], w[3], w[4], w[5], t, seed + w[1] * 7 + w[3], w[6], w[7]); };
  // registers one type. draw(g, v, m) fills the cached sprite of variant v and may note things in m for dyn.
  function def(type, n, w, h, up, draw, dyn, opt) {
    const c = [], ms = [], norm = v => (((v | 0) % n) + n) % n;
    const get = v => { v = norm(v); if (!c[v]) { const m = ms[v] = {}; c[v] = K.sprite(w, h, up, g => draw(g, v, g.re ? {} : m), opt); } return c[v]; };
    A[type] = { variants: n, sprite: get, dyn: dyn ? (g, e, t, now) => { const v = norm(e && e.id); get(v); dyn(g, e || {}, t || 0, now == null ? Date.now() : now, ms[v], v); } : undefined };
  }
  const working = e => !!(e && e.q && e.q.length);
  // ---- rendered sprites (js/art_render.js) --------------------------------------------------------------------------
  // When the Blender picture of a building is on screen, its moving parts are placed from the points recorded with that
  // picture (ART[type].points[variant], map pixels relative to the sprite's anchor, which is dyn's origin), not from the
  // code-drawn geometry in this file. rpts(type, e) gives those points when the rendered picture of e's variant is in
  // use, and null while the code-drawn sprite is still the one on screen (dyn then draws exactly as before).
  const rpts = (type, e) => { const a = A[type], r = a && a._render; if (!r || !r.got) return null; const n = (a.variants | 0) || 1, v = ((((e && e.id) | 0) % n) + n) % n; return r.got[v] ? ((a.points && a.points[v]) || {}) : null; };
  // the ground tile point [tx, ty] that lies under a map pixel: pt(tx, ty, 0) is that pixel again, so a recorded point
  // can be handed to anything here that takes tile coordinates (with z = 0)
  const gnd = p => [(p.x / 32 + p.y / 16) / 2, (p.y / 16 - p.x / 32) / 2];

  // ===================================================================================================================
  // CROPS. Each crop is its own plant, drawn at five stages: 0 sprout, 1 seedling, 2 young, 3 full grown but green
  // (flowers, unripe fruit), 4 ripe. A plant is a small cached sprite with its origin at the foot of the stem.
  // ===================================================================================================================
  const SPROUT = { wheat: '#45c2a4', corn: '#62bf3e', carrot: '#c9ee52' };                  // each young crop has its own green: blue-green, leaf green, lime
  const CROP = {
    wheat(g, st, r) {
      if (st === 0) {                                                              // a dense little hedge of fine upright blue-green blades, wide enough to join its neighbours into a drilled row
        for (let i = 0; i < 11; i++) { const x = -5.5 + i * 1.1, h = 4 + ((i * 7) % 5) * .55, ln = (i - 5) * .16 + (r() - .5) * .5; bend(g, x, 0, x, -h * .6, x + ln, -h, K.shade(SPROUT.wheat, (i % 3 - 1) * .13), .95); }
        return;
      }
      const n = [3, 8, 8, 8, 8][st], h = [4.5, 7.4, 9.6, 12, 12.8][st], col = [LF.light, SPROUT.wheat, K.mix(SPROUT.wheat, LF.mid, .6), '#b5cf48', '#e9b93c'][st], spread = [4.6, 7.4, 5.4, 4.6, 4.6][st];
      for (let i = 0; i < n; i++) {
        const f = n > 1 ? i / (n - 1) - .5 : 0, bx = f * spread + (r() - .5) * 1.2, hh = h * (.8 + r() * .28), ln = f * (st === 4 ? .82 : st === 1 ? .35 : .7) + (r() - .5) * .3, tx = bx + ln * hh * .5, ty = -hh + Math.abs(ln) * (st === 4 ? 2.8 : 1);
        const c = K.shade(col, (r() - .5) * .22 - (i % 2 ? .08 : 0));
        if (st === 4) { const gr = g.createLinearGradient(0, 0, 0, -hh); gr.addColorStop(0, '#76581f'); gr.addColorStop(.5, '#b48a2e'); gr.addColorStop(1, c); bend(g, bx, 0, bx + ln * hh * .12, -hh * .7, tx, ty, gr, 1.25); }   // straw that darkens towards the foot, so the rows stay apart
        else bend(g, bx, 0, bx + ln * hh * .12, -hh * .7, tx, ty, c, st < 2 ? 1.1 : 1.25);
        if (st >= 2 && i % 2) leaf(g, bx, -hh * .25, bx + (f < 0 ? -3.4 : 3.4), -hh * .55, .9, K.shade(st === 4 ? '#b99f3a' : LF.mid, .1));
        if (st >= 3) {                                                             // the ear: a fat seed head with whiskers
          const ec = st === 4 ? AC.sun : '#c3d65a', a = Math.atan2(ty + hh * .7, tx - bx - ln * hh * .12) + (st === 4 ? ln * .5 : 0), L = st === 4 ? 3 : 2.4, ex = tx + Math.cos(a) * L * .7, ey = ty + Math.sin(a) * L * .7;
          ell(g, ex, ey, L, st === 4 ? 1.7 : 1.25, K.shade(ec, -.2), a); ell(g, ex - .3, ey - .3, L * .82, st === 4 ? 1.15 : .88, ec, a);
          g.lineCap = 'round'; for (const k of [-.45, 0, .45]) seg(g, ex + Math.cos(a) * L * .6, ey + Math.sin(a) * L * .6, ex + Math.cos(a + k) * (L + 2.2), ey + Math.sin(a + k) * (L + 2.2), K.shade(ec, .25), .55);
          if (st === 4) { seg(g, ex - Math.cos(a) * 1.4, ey - Math.sin(a) * 1.4, ex + Math.cos(a) * 1.4, ey + Math.sin(a) * 1.4, '#fff4b8', .6); }
        }
      }
    },
    corn(g, st, r) {
      const h = [5, 8.5, 13.5, 19, 21][st], lc = [SPROUT.corn, K.mix(SPROUT.corn, LF.light, .5), LF.mid, LF.mid, '#63b43c'][st];
      if (st === 0) {                                                              // a single pair of broad leaves, spread wide like open hands
        const c = SPROUT.corn; seg(g, 0, 0, 0, -1.8, K.shade(c, -.2), 1.7);
        leaf(g, 0, -1.2, -6.4, -5, 2.5, K.shade(c, -.16), K.shade(c, .12)); leaf(g, 0, -1.2, 6.6, -4.4, 2.5, K.shade(c, .06), K.shade(c, .4)); dot(g, 0, -1.6, 1, K.shade(c, .3)); return;
      }
      if (st === 1) {                                                              // two pairs of broad leaves on a short stalk: still a few big shapes, never a tuft
        const c = K.mix(SPROUT.corn, LF.mid, .3); seg(g, 0, 0, .3, -6.4, K.shade(c, -.2), 1.8);
        leaf(g, 0, -1.6, -7, -4.6, 2.5, K.shade(c, -.16), K.shade(c, .12)); leaf(g, 0, -1.6, 7.2, -4, 2.5, c, K.shade(c, .4));
        leaf(g, .2, -4.6, -5, -9.4, 2.1, K.shade(c, -.06), K.shade(c, .2)); leaf(g, .2, -4.6, 5.4, -9.8, 2.1, K.shade(c, .1), K.shade(c, .4)); leaf(g, .3, -6, .8, -11, 1.1, K.shade(c, .2)); return;
      }
      const sx = (r() - .5) * 1.2;
      bend(g, 0, 0, sx, -h * .5, sx * .5, -h, K.shade(lc, -.12), st > 2 ? 2 : 1.5);
      const nl = [0, 4, 6, 7, 7][st];
      for (let i = 0; i < nl; i++) {                                               // long arching leaves, left and right in turn
        const y = -h * (.14 + .76 * i / nl), s = i % 2 ? 1 : -1, L = (st > 2 ? 7.6 : 6) * (1 - i / nl * .35) * (.85 + r() * .3), c = K.shade(lc, i % 2 ? -.1 : .1);
        g.fillStyle = c; g.beginPath(); g.moveTo(0, y + 1.1); g.quadraticCurveTo(s * L * .55, y - L * .62, s * L, y - L * .1 + 2.2); g.quadraticCurveTo(s * L * .5, y - L * .3, 0, y - 1); g.fill();
        bend(g, 0, y, s * L * .5, y - L * .5, s * L * .9, y - L * .05 + 1.6, K.shade(c, .3), .45);
      }
      if (st >= 3) {                                                               // tassel
        const tc = st === 4 ? '#e8c46a' : '#b9d35c'; for (const k of [-1, -.4, .3, 1]) bend(g, sx * .5, -h + 1, sx * .5 + k * 1.4, -h - 2.2, sx * .5 + k * 3, -h - 3 + Math.abs(k), tc, .9);
        const ears = st === 4 ? [[1, .44], [-1, .62]] : [[1, .5]];
        for (const [s, f] of ears) {
          const ex = s * 1.2, ey = -h * f, a = s * .42, L = st === 4 ? 4.4 : 3;
          g.save(); g.translate(ex, ey); g.rotate(a);
          ell(g, 0, -L * .5, st === 4 ? 2.2 : 1.5, L * .62, K.shade('#7cc043', -.1));               // husk
          if (st === 4) { ell(g, s * .5, -L * .62, 1.55, L * .52, AC.sun); for (let k = 0; k < 4; k++) seg(g, s * .5 - 1.3, -L * .3 - k * 1.2, s * .5 + 1.3, -L * .3 - k * 1.2, K.shade(AC.orange, -.05), .4); dot(g, s * .5 - .5, -L * .85, .55, '#fff4b8');
            bend(g, s * .4, -L * 1.1, s * 1.6, -L * 1.5, s * 2.2, -L * 1.05, '#d99a52', .6); leaf(g, 0, 0, -s * 2.3, -L * .9, .9, '#8fcf4c'); }
          g.restore();
        }
      }
    },
    carrot(g, st, r) {
      const n = [4, 4, 5, 6, 6][st], h = [5, 6.4, 8.5, 10.8, 9.2][st];
      if (st === 4) {                                                              // ripe: a fat root has heaved a good way out of the ridge, and a second one shows beside it
        const c = AC.orange, root = (x, s) => {
          ell(g, x, .6, 4.6 * s, 1.5 * s, K.shade(G.soilDark, -.14));
          g.fillStyle = K.shade(c, -.24); g.beginPath(); g.moveTo(x - 3.3 * s, .8); g.bezierCurveTo(x - 4.3 * s, -2.6 * s, x - 3.2 * s, -5.9 * s, x, -5.9 * s); g.bezierCurveTo(x + 3.2 * s, -5.9 * s, x + 4.3 * s, -2.6 * s, x + 3.3 * s, .8); g.quadraticCurveTo(x, 2, x - 3.3 * s, .8); g.fill();
          g.fillStyle = c; g.beginPath(); g.moveTo(x - 3.2 * s, .6); g.bezierCurveTo(x - 4.1 * s, -2.5 * s, x - 3 * s, -5.7 * s, x - .3 * s, -5.7 * s); g.bezierCurveTo(x + 2 * s, -5.7 * s, x + 3 * s, -2.8 * s, x + 2.2 * s, .8); g.quadraticCurveTo(x - .4 * s, 1.6, x - 3.2 * s, .6); g.fill();
          bend(g, x - 3.5 * s, -3 * s, x - .6 * s, -2.2 * s, x + 2.5 * s, -3.2 * s, K.shade(c, -.3), .5); bend(g, x - 3.5 * s, -1.2 * s, x - .4 * s, -.3 * s, x + 2.5 * s, -1.3 * s, K.shade(c, -.3), .5);
          ell(g, x - 1.5 * s, -4.1 * s, 1.3 * s, .7 * s, '#ffd9a0', -.4); dot(g, x - 2.2 * s, -1.9 * s, .45, '#ffc07a');
        };
        root(5.4, .62); root(0, 1); dot(g, 5.4, -3.6, 1, LF.dark); leaf(g, 5.4, -3.6, 8, -7.4, 1, LF.mid); leaf(g, 5.4, -3.6, 5, -8, .9, LF.light);
      }
      const y0 = st === 4 ? -5.2 : 0, lime = st < 3;
      if (st === 4) dot(g, 0, -5.4, 1.5, LF.dark);
      for (let i = 0; i < n; i++) {                                                // feathery fronds
        const f = n > 1 ? i / (n - 1) - .5 : 0, hh = h * (.75 + r() * .3), tx = f * hh * 1.25 + (r() - .5), ty = y0 - hh + Math.abs(f) * hh * .5, c = K.shade(lime ? (i % 2 ? K.mix(SPROUT.carrot, LF.mid, .3) : SPROUT.carrot) : (i % 2 ? LF.mid : LF.light), (r() - .5) * .16);
        bend(g, f * 1.4, y0, f * 2, y0 - hh * .6, tx, ty, K.shade(c, -.15), st ? .9 : .7);
        if (st === 0) { for (let k = 1; k <= 4; k++) { const q = k / 4.2, px = lerp(f * 1.4, tx, q), py = lerp(y0, ty, q); ell(g, px - 1.2, py - .7, 1.15, .6, c, .5); ell(g, px + 1.2, py - .7, 1.15, .6, K.shade(c, -.08), -.5); } dot(g, tx, ty, .8, K.shade(c, .2)); continue; }   // a sprout is a soft lime feather
        for (let k = 1; k <= 4; k++) { const q = k / 4.4, px = lerp(f * 1.4, tx, q * q * .6 + q * .4), py = lerp(y0, ty, q), w = (st > 1 ? 2.6 : 1.8) * (1.15 - q * .5); leaf(g, px, py, px - w, py - w * .55, .8, c); leaf(g, px, py, px + w, py - w * .55, .8, K.shade(c, -.1)); }
        dot(g, tx, ty, .9, K.shade(c, .12));
      }
    },
    strawberry(g, st, r) {
      if (st === 0) {                                                              // one clover-like leaf of three round leaflets on a red stalk
        seg(g, 0, 0, 0, -2.6, '#c8504a', .9); const c = LF.dark;
        for (const [x, y, k] of [[-1.9, -3, -.1], [1.9, -3, -.2], [0, -5, .06]]) { dot(g, x, y, 1.75, K.shade(c, k - .1)); dot(g, x - .2, y - .2, 1.4, K.shade(c, k + .12)); }
        seg(g, 0, -2.8, -1.6, -3, LF.light, .4); seg(g, 0, -2.8, 1.6, -3, LF.light, .4); seg(g, 0, -2.8, 0, -4.8, LF.light, .4); return;
      }
      const rr = [2, 3.4, 5, 6, 6.4][st], n = [2, 4, 7, 9, 10][st];
      const L = []; for (let i = 0; i < n; i++) { const a = PI + (i + .5) / n * PI + (r() - .5) * .3, d = rr * (.35 + r() * .65); L.push([Math.cos(a) * d * 1.05, Math.sin(a) * d * .72 - 1, a]); }
      L.sort((p, q) => p[1] - q[1]);
      for (const [x, y, a] of L) {                                                 // toothed three-part leaves, darker at the back
        const c = K.shade(y < -rr * .45 ? LF.dark : LF.mid, (r() - .5) * .16 + (x < 0 ? .08 : -.06)), s = st < 2 ? 1.7 : 2.4;
        for (const k of [-.7, 0, .7]) { const b = a + k; ell(g, x + Math.cos(b) * s * .7, y + Math.sin(b) * s * .5, s * .78, s * .6, c, b); }
        seg(g, x, y, x + Math.cos(a) * s, y + Math.sin(a) * s * .7, K.shade(c, .3), .4);
      }
      if (st === 3) for (let i = 0; i < 3; i++) { const x = (i - 1) * 3.4 + (r() - .5), y = -rr * .55 - r() * 2; for (let k = 0; k < 5; k++) dot(g, x + Math.cos(k * 1.257) * 1.05, y + Math.sin(k * 1.257) * 1.05, .78, '#fffdf5'); dot(g, x, y, .7, AC.sun); }
      if (st === 3) { ell(g, -4.2, -1.2, 1, 1.2, '#cfe07a'); ell(g, 3.8, -.9, 1, 1.2, '#dfe59a'); }
      if (st === 4) for (const [x, y, s] of [[-5.2, -1.4, 1], [4.8, -1, 1.05], [-.8, -.2, 1.15], [2.2, -3.6, .85], [-3, -4.4, .8]]) {   // berries hanging at the rim
        const c = AC.poppy; g.fillStyle = K.shade(c, -.22); g.beginPath(); g.moveTo(x - 2 * s, y - 1.3 * s); g.quadraticCurveTo(x - 2.1 * s, y + 1.6 * s, x, y + 2.7 * s); g.quadraticCurveTo(x + 2.1 * s, y + 1.6 * s, x + 2 * s, y - 1.3 * s); g.quadraticCurveTo(x, y - 2.3 * s, x - 2 * s, y - 1.3 * s); g.fill();
        g.fillStyle = c; g.beginPath(); g.moveTo(x - 1.8 * s, y - 1.3 * s); g.quadraticCurveTo(x - 1.8 * s, y + 1.2 * s, x - .2 * s, y + 2.2 * s); g.quadraticCurveTo(x + 1.3 * s, y + 1.2 * s, x + 1.5 * s, y - 1.3 * s); g.quadraticCurveTo(x, y - 2.1 * s, x - 1.8 * s, y - 1.3 * s); g.fill();
        dot(g, x - .8 * s, y - .3 * s, .45 * s, '#ffd9c8'); dot(g, x + .5 * s, y + .5 * s, .3 * s, '#ffe9a6');
        leaf(g, x, y - 1.6 * s, x - 1.7 * s, y - 2.2 * s, .7, LF.light); leaf(g, x, y - 1.6 * s, x + 1.7 * s, y - 2.3 * s, .7, LF.light);
      }
    },
    tomato(g, st, r) {
      const h = [3.6, 8, 14, 19, 20][st];
      { const sh = [10.5, 12, 18, 23, 23][st]; seg(g, 2.2, 0, 2.2, -sh, K.shade(W.wood, -.12), 1.5); seg(g, 1.8, -1, 1.8, -sh, K.shade(W.woodPale, .1), .5); }   // the cane is there from the day of planting
      if (st === 0) { seg(g, 1.3, -6.4, 3.1, -6, AC.poppy, .9); bend(g, 0, 0, -.6, -2, 0, -h, LF.dark, 1); leaf(g, 0, -h + .4, -3, -h - .8, 1, LF.mid); leaf(g, 0, -h + .4, 2, -h - 1.4, .9, K.shade(LF.mid, -.12)); return; }
      bend(g, 0, 0, -1.2, -h * .5, .4, -h, K.shade(LF.dark, .05), st > 1 ? 1.5 : 1.1);
      const n = [2, 5, 9, 12, 12][st];
      for (let i = 0; i < n; i++) {
        const q = (i + .6) / n, y = -h * q, s = i % 2 ? 1 : -1, L = (st > 1 ? 5.6 : 3.6) * (1.1 - q * .45) * (.8 + r() * .4), x0 = -1.2 * Math.sin(q * PI) * .6, c = K.shade(i % 3 ? LF.mid : LF.dark, (r() - .5) * .14 + (s < 0 ? .08 : -.05));
        leaf(g, x0, y, x0 + s * L, y - L * .28 + r() * 2, L * .34, c, K.shade(c, .28)); if (st > 1) leaf(g, x0 + s * L * .4, y - 1, x0 + s * L * .75, y + 2.4, L * .2, K.shade(c, -.1));
      }
      seg(g, .2, -h * .62, 2.2, -h * .6, '#e8d9a0', .6);
      if (st === 3) { for (const [x, y] of [[-3.4, -15], [3, -12.5], [-1.5, -9]]) { for (let k = 0; k < 5; k++) dot(g, x + Math.cos(k * 1.257 + .3) * 1, y + Math.sin(k * 1.257 + .3) * 1, .7, AC.sun); dot(g, x, y, .5, AC.orange); } fruit(g, -3.6, -6.4, 1.7, '#9fd052'); fruit(g, 3.2, -4.6, 1.5, '#b7d860'); }
      if (st === 4) for (const [x, y, s, c] of [[-4.2, -12.6, 2.3, AC.poppy], [3.6, -14.4, 2.1, '#ff6a45'], [-3, -5.6, 2.6, AC.poppy], [3.8, -7.4, 2.5, AC.poppy], [.2, -17.2, 1.7, '#ff8a3c']]) {
        fruit(g, x, y, s, c); for (const k of [-1, 0, 1]) leaf(g, x, y - s * .8, x + k * s * .7, y - s * 1.15 - (k ? 0 : .5), .5, LF.dark);
      }
    },
    potato(g, st, r) {
      if (st === 0) {                                                              // a heaped mound with the first dark shoots breaking through
        ell(g, 0, .3, 4.6, 1.7, K.shade(G.soilDark, -.1)); g.fillStyle = K.shade(G.soilLight, .04); g.beginPath(); g.moveTo(-4.2, .2); g.quadraticCurveTo(-2.6, -3.6, 0, -3.5); g.quadraticCurveTo(2.8, -3.4, 4.2, .2); g.quadraticCurveTo(0, 1.4, -4.2, .2); g.fill();
        g.fillStyle = K.shade(G.soilLight, .26); g.beginPath(); g.moveTo(-3.2, -.6); g.quadraticCurveTo(-2, -3, -.2, -3.1); g.quadraticCurveTo(-1.6, -1.6, -3.2, -.6); g.fill(); dot(g, 2, -.8, .5, K.shade(G.soilDark, -.1)); dot(g, -.4, .2, .4, K.shade(G.soilDark, -.1));
        leaf(g, -.4, -3, -2.2, -5.2, .9, LF.deep); leaf(g, .2, -3, 1.8, -5.4, .9, LF.dark); leaf(g, 0, -3, -.2, -5.8, .7, LF.dark); return;
      }
      ell(g, 0, .2, [0, 4, 5.5, 6.5, 7][st], [0, 1.4, 1.9, 2.2, 2.4][st], K.shade(G.soilLight, -.04));                 // the earthed-up ridge
      const rr = [2, 3.6, 5.6, 6.8, 7.4][st], n = [2, 6, 11, 15, 13][st], top = [3, 5.5, 8.5, 11, 7.4][st], ripe = st === 4;   // at harvest the haulm has yellowed and sunk
      const L = []; for (let i = 0; i < n; i++) { const a = PI + (i + .5) / n * PI + (r() - .5) * .4, d = .25 + r() * .75; L.push([Math.cos(a) * rr * d, Math.sin(a) * top * d - .8, r()]); }
      L.sort((p, q) => p[1] - q[1]);
      for (const [x, y, v] of L) { const base = ripe ? (v < .45 ? '#e0cf52' : v < .8 ? '#b9b548' : '#8fae42') : (y < -top * .5 ? LF.deep : LF.dark), c = K.shade(base, (v - .5) * .16 + (x < 0 ? .1 : -.04)), s = st < 2 ? 1.6 : 2.3;
        leaf(g, x * .35, y * .35, x + (x < 0 ? -s : s) * .6, y - s * .5, s * .62, c, K.shade(c, .26)); ell(g, x, y, s * .8, s * .62, c, x * .1); }
      if (st === 3) for (const [x, y] of [[-3, -9.4], [2.6, -10.6], [.2, -6.6], [-5, -4.6]]) { for (let k = 0; k < 5; k++) dot(g, x + Math.cos(k * 1.257) * 1.05, y + Math.sin(k * 1.257) * 1.05, .8, k % 2 ? '#f1e6ff' : '#d9c2f5'); dot(g, x, y, .6, AC.sun); }
      if (ripe) for (let [x, y, a, s] of [[-.6, -8, .1, .95], [-2.6, -5.6, -.2, 1.05], [2, -5.8, .25, 1], [-4.6, -2.8, .2, 1.05], [-.2, -3.2, -.1, 1.2], [4.2, -3, .3, 1], [-6.6, .2, -.3, 1], [-2.4, .6, .1, 1.2], [2.2, .7, -.15, 1.15], [6.4, .1, .3, .95]]) {   // the lifted tubers, heaped into a golden pile that stands above the haulm
        x += (r() - .5) * 1.5; y += (r() - .5) * .9; s *= .9 + r() * .2;
        ell(g, x + .2, y + .3, 2.6 * s, 2 * s, K.shade(TUBER, -.3), a); ell(g, x - .2, y - .2, 2.3 * s, 1.65 * s, TUBER, a); ell(g, x - .8 * s, y - .8 * s, 1.1 * s, .6 * s, '#fff3c4', a - .4); dot(g, x + .9 * s, y + .3 * s, .3, '#c08a3a'); dot(g, x - .1 * s, y + .8 * s, .25, '#c08a3a');
      }
    },
    pumpkin(g, st, r) {
      const big = (x, y, s, a, c) => {                                              // a broad lobed leaf seen from above
        for (const k of [-.9, -.45, 0, .45, .9]) ell(g, x + Math.cos(a + k) * s * .55, y + Math.sin(a + k) * s * .36, s * .52, s * .36, c, a + k);
        ell(g, x, y, s * .6, s * .4, c, a); seg(g, x, y, x + Math.cos(a) * s * .9, y + Math.sin(a) * s * .6, K.shade(c, .3), .5);
      };
      if (st === 0) {                                                              // two big round seed leaves, like a pair of paddles
        bend(g, 0, 0, 0, -1.4, 0, -2.4, K.shade(LF.light, -.1), 1.3); ell(g, -2.7, -3.4, 2.9, 1.9, K.shade(LF.light, -.16), -.35); ell(g, 2.7, -3.6, 2.9, 1.9, K.shade(LF.light, -.26), .35);
        ell(g, -2.9, -3.7, 2.4, 1.5, LF.light, -.35); ell(g, 2.5, -3.9, 2.4, 1.5, K.shade(LF.light, -.1), .35); seg(g, -.6, -2.8, -4.6, -4.4, K.shade(LF.light, .35), .45); seg(g, .6, -2.9, 4.6, -4.6, K.shade(LF.light, .25), .45); dot(g, 0, -2.8, .7, AC.sun); return;
      }
      const s = [0, 3.6, 5, 5.6, 5.4][st];
      bend(g, -6, -.5, -1, -4 - st * .4, 6, -1, K.shade(LF.mid, -.15), 1.2);                                   // the trailing vine
      if (st > 1) { bend(g, 6, -1, 8.5, -4, 7.4, -5.6, LF.light, .7); bend(g, 7.4, -5.6, 6.4, -6.2, 6.8, -4.8, LF.light, .7); }  // tendril
      const Ls = st === 1 ? [[-3, -2.6, -2.6], [2.6, -3, -.5], [0, -1, 1.2]] : st < 4 ? [[-5.4, -3, -2.7], [4.6, -4.4, -.6], [0, -6.4, -1.6], [-1.6, -1.2, 2.4], [5, -1, .6]] : [[-6.6, -3.4, -2.7], [6.4, -4.6, -.5], [-3.6, -8, -2], [4.4, -8.6, -1]];
      Ls.forEach(([x, y, a], i) => big(x, y, s * (.9 + r() * .2), a, K.shade(i % 2 ? LF.dark : LF.mid, (r() - .5) * .12 + (x < 0 ? .08 : -.04))));
      if (st === 3) { for (let k = 0; k < 5; k++) ell(g, 3.6 + Math.cos(k * 1.257 - .5) * 1.7, -7.4 + Math.sin(k * 1.257 - .5) * 1.4, 1.5, 1, AC.sun, k * 1.257 - .5); dot(g, 3.6, -7.4, .9, AC.orange); }
      if (st >= 3) {                                                               // the pumpkin: ribs drawn as overlapping ovals
        const ripe = st === 4, c = ripe ? '#ff8a24' : '#8fc64a', rx = ripe ? 6.6 : 3, ry = ripe ? 5 : 2.5, cx = ripe ? 0 : -2.4, cy = -ry + .6;
        ell(g, cx, cy, rx, ry, K.shade(c, -.3)); for (const k of [-.72, .72]) ell(g, cx + k * rx * .55, cy, rx * .5, ry * .96, K.shade(c, k < 0 ? -.06 : -.2));
        for (const k of [-.36, .36]) ell(g, cx + k * rx * .6, cy - .1, rx * .42, ry, K.shade(c, k < 0 ? .08 : -.08)); ell(g, cx - rx * .04, cy - .2, rx * .26, ry, K.shade(c, .12));
        if (ripe) { ell(g, cx - rx * .42, cy - ry * .42, rx * .18, ry * .26, '#ffc98a', -.5); bend(g, cx, cy - ry + .6, cx + .4, cy - ry - 2, cx + 2.2, cy - ry - 2.6, '#5f8a2e', 1.7); bend(g, cx + .2, cy - ry + .2, cx + .5, cy - ry - 1.8, cx + 2, cy - ry - 2.5, '#8fc64a', .6); }
        else seg(g, cx, cy - ry + .4, cx + .6, cy - ry - 1.4, '#5f8a2e', 1.1);
      }
    }
  };
  const TUBER = '#f6c655';                                                            // new potatoes, golden
  const CROP_UP = { wheat: 20, corn: 30, carrot: 18, strawberry: 14, tomato: 28, potato: 18, pumpkin: 18 };
  const CROP_HW = { wheat: 11, corn: 11, carrot: 10, strawberry: 9, tomato: 9, potato: 10, pumpkin: 12 };
  // plants per row (there are four rows in a field), how far the wind bends each crop, and where its sparkles float
  const CROP_LAY = { wheat: [5, .11, 10], corn: [4, .06, 16], carrot: [5, .09, 8], strawberry: [4, .035, 5], tomato: [4, .04, 13], potato: [4, .05, 7], pumpkin: [3, .02, 6] };
  const plantSpr = (crop, st, v) => memo('pl|' + crop + st + v, () => small(CROP_HW[crop] || 12, CROP_UP[crop] || 24, g => {
    g.lineCap = g.lineJoin = 'round'; const s = K.shadowRound; if (st > 0) s(g, 0, 0, [.03, .07, .11, .14, .15][st], 4);
    (CROP[crop] || CROP.wheat)(g, st, K.rng(st * 17 + v * 101 + crop.length * 7 + 3));
  }));
  // the seed-packet marker that stands at the near corner of a planted field: the ripe crop painted on a little board
  const MARK = {
    wheat(g) { seg(g, -1.6, 2.6, .4, -.4, '#c99a34', .8); for (const [x, y] of [[-.4, .6], [.6, -.6], [1.5, -1.8]]) { ell(g, x - .7, y - .1, 1.25, .8, K.shade(AC.sun, -.14), -.2); ell(g, x + .5, y + .5, 1.25, .8, AC.sun, 1.2); } ell(g, 2, -2.8, 1.1, .75, AC.sun, -.8); },
    corn(g) { leaf(g, 0, 3, -2.9, -.6, 1.2, LF.mid); leaf(g, 0, 3, 2.9, -.6, 1.2, LF.dark); ell(g, 0, -.2, 1.9, 3.1, K.shade(AC.sun, -.16)); ell(g, -.25, -.4, 1.5, 2.7, AC.sun); for (const y of [-1.8, -.6, .6]) seg(g, -1.4, y, 1.3, y, K.shade(AC.orange, .05), .4); },
    carrot(g) { for (const k of [-1, 0, 1]) leaf(g, 0, -1.6, k * 2, -3.6, .8, k ? LF.mid : LF.light); poly(g, [-2, -1.7, 2, -1.7, .2, 3.4], K.shade(AC.orange, -.18)); poly(g, [-2, -1.7, .9, -1.7, 0, 3.2], AC.orange); seg(g, -1.1, -.4, .5, -.4, K.shade(AC.orange, -.3), .4); },
    strawberry(g) { g.fillStyle = K.shade(AC.poppy, -.14); g.beginPath(); g.moveTo(-2.7, -1.2); g.quadraticCurveTo(-2.7, 1.8, 0, 3.3); g.quadraticCurveTo(2.7, 1.8, 2.7, -1.2); g.quadraticCurveTo(0, -2.6, -2.7, -1.2); g.fill(); g.fillStyle = AC.poppy; g.beginPath(); g.moveTo(-2.5, -1.2); g.quadraticCurveTo(-2.4, 1.4, -.2, 2.8); g.quadraticCurveTo(1.6, 1.4, 1.8, -1.2); g.quadraticCurveTo(0, -2.4, -2.5, -1.2); g.fill();
      for (const [x, y] of [[-1, 0], [.6, .2], [-.2, 1.5]]) dot(g, x, y, .32, '#ffe9a6'); for (const k of [-1, 0, 1]) leaf(g, 0, -1.6, k * 2, -2.8 - (k ? 0 : .5), .7, LF.mid); },
    tomato(g) { fruit(g, 0, .5, 2.9, AC.poppy); for (const k of [-1, 0, 1]) leaf(g, 0, -1.7, k * 1.9, -2.7 - (k ? 0 : .6), .6, LF.dark); },
    potato(g) { ell(g, 0, .4, 3.2, 2.3, K.shade(TUBER, -.3), -.25); ell(g, -.3, .1, 2.8, 1.9, TUBER, -.25); ell(g, -1.2, -.6, 1.1, .6, '#fff3c4', -.6); dot(g, .9, .6, .35, '#c08a3a'); dot(g, -.4, 1.1, .3, '#c08a3a'); dot(g, 1.6, -.5, .3, '#c08a3a'); },
    pumpkin(g) { const c = '#ff8a24'; seg(g, 0, -1.8, .7, -3.4, '#5f8a2e', 1.1); ell(g, 0, .7, 3.2, 2.5, K.shade(c, -.28)); ell(g, -1.7, .7, 1.6, 2.3, K.shade(c, -.04)); ell(g, 1.7, .7, 1.6, 2.3, K.shade(c, -.16)); ell(g, -.1, .6, 1.3, 2.5, K.shade(c, .12)); }
  };
  // ripe: the board is gilded and carries a green tick, so that a field ready to pick differs from one still growing
  const markerSpr = (crop, ripe) => memo('mk|' + crop + (ripe ? '|r' : ''), () => small(9, 20, g => {
    g.lineCap = g.lineJoin = 'round'; K.shadowRound(g, 0, 0, .04, 9);
    g.fillStyle = W.woodDark; g.fillRect(-.9, -7, 1.8, 7); g.fillStyle = K.shade(W.woodPale, .05); g.fillRect(-.9, -7, .7, 6.6);
    if (ripe) { K.rr(g, -6.5, -17.3, 13, 12.2, 2.6); g.fillStyle = K.shade(T.gold, -.22); g.fill(); K.rr(g, -6.5, -17.3, 12.2, 11.4, 2.6); g.fillStyle = AC.sun; g.fill(); K.rr(g, -5.4, -16.3, 10, 1.3, .6); g.fillStyle = '#fff6c4'; g.fill(); }
    else { K.rr(g, -5.6, -16.4, 11.2, 10.4, 2); g.fillStyle = K.shade(W.woodPale, -.12); g.fill(); }
    K.rr(g, -4.7, -15.6, 9.4, 8.8, 1.4); g.fillStyle = '#fffaea'; g.fill();
    g.save(); g.translate(0, -11.2); (MARK[crop] || MARK.wheat)(g); g.restore();
    if (ripe) { dot(g, 5.4, -16.4, 3.3, K.shade('#5cc04a', -.3)); dot(g, 5.2, -16.6, 2.9, '#5cc04a'); g.strokeStyle = '#ffffff'; g.lineWidth = 1.1; g.beginPath(); g.moveTo(3.8, -16.5); g.lineTo(4.9, -15.4); g.lineTo(6.8, -17.8); g.stroke(); }
  }));
  // ---- the field: a tilled bed, four ridges and furrows running along +tx -------------------------------------------
  const FM = .07, FS = 2 - 2 * FM, FZ = 3, ROWS = 4, rowY = r => FM + FS * (r + .5) / ROWS;
  def('field', 3, 2, 2, 16, (g, v) => {
    const rnd = K.rng(41 + v * 7), soil = G.soil;
    K.shadow(g, { x: FM, y: FM, w: FS, h: FS, up: FZ, len: .07 });
    K.ground(g, q => { for (let i = 0; i < 18; i++) { const f = rnd() * FS, e = i % 4, p = e === 0 ? pt(FM + f, FM + FS + .01) : e === 1 ? pt(FM + FS + .01, FM + f) : e === 2 ? pt(FM + f, FM - .01) : pt(FM - .01, FM + f); ell(q, p.x, p.y, 2.5 + rnd() * 3, 1.2 + rnd(), K.alpha(G.soilLight, .42)); } });   // crumbs of soil trodden into the grass
    K.box(g, { x: FM, y: FM, w: FS, h: FS, up: FZ, col: K.shade(soil, -.1), top: soil, ao: false });
    g.save(); g.beginPath(); for (const [x, y] of [[FM, FM], [FM + FS, FM], [FM + FS, FM + FS], [FM, FM + FS]]) { const p = pt(x, y, FZ); g.lineTo(p.x, p.y); } g.closePath(); g.clip();
    K.on(g, 'T', FM, FM, FZ, q => {
      // Tilled earth: four ridges running along +tx. Across each (towards the viewer): the furrow, the far slope in
      // shade, the lit crest the plants stand on, the near slope, the next furrow. Every boundary wanders, and loose
      // clods and crumbs lie over all of it, so that no straight-edged block is left anywhere.
      const Wd = FS * 32, rh = Wd / ROWS, dark = K.shade(G.soilDark, -.2), wob = (x, ph, a) => Math.sin(x * .19 + ph) * a + Math.sin(x * .47 + ph * 2.3) * a * .55 + Math.sin(x * 1.1 + ph * .7) * a * .25;
      const band = (ya, yb, col, pa, pb, amp) => { q.fillStyle = col; q.beginPath(); for (let x = -2; x <= Wd + 2; x += 2) q.lineTo(x, ya + wob(x, pa, amp)); for (let x = Wd + 2; x >= -2; x -= 2) q.lineTo(x, yb + wob(x, pb, amp)); q.closePath(); q.fill(); };
      q.fillStyle = K.shade(soil, -.06); q.fillRect(-2, -2, Wd + 4, Wd + 4);
      for (let r = 0; r < ROWS; r++) {
        const y = r * rh, p = r * 2.1 + v * 3.7;
        band(y + rh * .1, y + rh * .4, K.shade(soil, -.16), p, p + 1, .7);                                       // far slope
        band(y + rh * .33, y + rh * .6, K.shade(G.soilLight, .1), p + 1, p + 2, .8);                             // crest
        band(y + rh * .36, y + rh * .44, K.shade(G.soilLight, .26), p + 1, p + 1.4, .8);                         // sun on its far edge
        band(y + rh * .58, y + rh * .92, K.shade(soil, .07), p + 2, p + 3, .9);                                  // near slope
        band(y + rh * .74, y + rh * .93, K.shade(soil, -.05), p + 4, p + 3, 1);
      }
      for (let r = 0; r <= ROWS; r++) { const y = r * rh, p = r * 2.1 + v * 3.7; band(y - rh * .1, y + rh * .11, K.shade(G.soilDark, -.08), p + 3 - 2.1, p, .9); band(y - rh * .045, y + rh * .05, dark, p + 5, p + 6, .7); }   // the furrows
      for (let i = 0; i < 300; i++) {                                              // clods: rounded lumps with a lit top and a dark foot, larger on the ridges
        const x = rnd() * Wd, y = rnd() * Wd, fr = ((y / rh) % 1 + 1) % 1, onRidge = fr > .3 && fr < .88, s = (onRidge ? .7 + rnd() * 1.25 : .45 + rnd() * .6), a = rnd() * 3, k = rnd();
        if (k < .62) { q.fillStyle = K.alpha(dark, .5); q.beginPath(); q.ellipse(x + s * .35, y + s * .35, s, s * (.55 + rnd() * .3), a, 0, TAU); q.fill(); q.fillStyle = K.shade(fr < .5 ? G.soilLight : soil, .08 + rnd() * .22); q.beginPath(); q.ellipse(x, y, s * .92, s * (.5 + rnd() * .28), a, 0, TAU); q.fill(); }
        else if (k < .86) { q.fillStyle = K.alpha(dark, .34 + rnd() * .3); q.beginPath(); q.ellipse(x, y, s * .8, s * .45, a, 0, TAU); q.fill(); }
        else { q.fillStyle = K.alpha(K.shade(G.soilLight, .35), .7); q.beginPath(); q.arc(x, y, .35 + rnd() * .3, 0, TAU); q.fill(); }
      }
      for (let i = 0; i < 26; i++) { const x = rnd() * Wd, y = rnd() * Wd, a = rnd() * 3; q.strokeStyle = K.alpha(R.straw, .75); q.lineWidth = .5; q.beginPath(); q.moveTo(x, y); q.lineTo(x + Math.cos(a) * 2.4, y + Math.sin(a) * 2.4); q.stroke(); }   // bits of old straw
      for (let i = 0; i < 6; i++) { const x = rnd() * Wd, y = rnd() * Wd; q.fillStyle = K.shade(W.stone, -.12); q.beginPath(); q.ellipse(x + .3, y + .3, 1.5, 1.1, 0, 0, TAU); q.fill(); q.fillStyle = K.shade(W.stone, .12); q.beginPath(); q.ellipse(x, y, 1.3, .9, 0, 0, TAU); q.fill(); }
      const gr = q.createLinearGradient(0, 0, Wd, Wd); gr.addColorStop(0, K.alpha(P.dark, .1)); gr.addColorStop(.5, K.alpha(P.dark, 0)); gr.addColorStop(1, K.alpha(P.light, .08)); q.fillStyle = gr; q.fillRect(-2, -2, Wd + 4, Wd + 4);
    });
    g.restore();
    K.line(g, [[FM, FM + FS, FZ], [FM + FS, FM + FS, FZ]], K.alpha(P.light, .4), .8); K.line(g, [[FM + FS, FM + FS, FZ], [FM + FS, FM, FZ]], K.alpha(P.light, .22), .8);
    // grass creeping over the edge, and one small thing in a corner that differs between variants
    for (let i = 0; i < 9; i++) { const a = rnd(), onL = i % 2; K.tuft(g, onL ? FM + a * FS : FM + FS + .02, onL ? FM + FS + .03 : FM + a * FS, { s: .7 + rnd() * .4, col: rnd() < .5 ? G.grassDark : LF.mid }); }
    if (v === 0) { const p = pt(.19, 1.84, FZ); K.shadowRound(g, .19, 1.84, .03, 6); g.lineCap = 'round'; seg(g, p.x, p.y - 3.4, p.x + 1.2, p.y - 9, AC.poppy, 1.9); seg(g, p.x - .3, p.y - 4, p.x + .6, p.y - 8.4, '#ffa79c', .6); poly(g, [p.x - 1.7, p.y - 4, p.x + 1.5, p.y - 3.6, p.x + .4, p.y + .8, p.x - .9, p.y + .6], '#b8c2d0'); poly(g, [p.x - 1.7, p.y - 4, p.x - .3, p.y - 3.8, p.x - .5, p.y + .7, p.x - .9, p.y + .6], '#e3eaf2'); }   // a trowel left standing in the bed
    else if (v === 1) { K.flowers(g, 1.88, .12, { n: 3, r: .05, cols: [AC.sun, AC.white] }); }
    else { K.cyl(g, { x: .13, y: 1.9, r: .06, r2: .075, up: 5.5, col: W.boardBlue, top: K.shade(P.ground.water2, -.1), shadow: true }); bend(g, pt(.13, 1.9, 5).x - 2.5, pt(.13, 1.9, 5).y, pt(.13, 1.9, 5).x, pt(.13, 1.9, 5).y - 5, pt(.13, 1.9, 5).x + 2.5, pt(.13, 1.9, 5).y, T.iron, .8); }
  }, (g, e, t, now) => {
    const crop = e.crop, c = DATA_C[crop]; if (!crop || !CROP[crop]) return;
    const dur = (c ? c.t : 30) * 1000, age = now - (e.t0 || 0), p = age / dur, ripe = p >= 1, q = clamp(p, 0, .9999) * 4, st = ripe ? 4 : q | 0, f = ripe ? 1 : q - st;
    // on the rendered bed the plants stand along its four ridges (recorded as row0a/row0b .. row3a/row3b, the two ends of each)
    const rp = rpts('field', e), rw = rp ? [0, 1, 2, 3].map(r => [rp['row' + r + 'a'], rp['row' + r + 'b']]) : null, RW = rw && rw.every(w => w[0] && w[1]) ? rw : null;
    const lay = CROP_LAY[crop], n = lay[0], id = idOf(e), M = g.getTransform(), popIn = age < 350 ? .3 + .7 * ease(clamp(age / 350, 0, 1)) : 1;
    const just = ripe ? clamp((age - dur) / 400, 0, 1) : 1, sc0 = (st ? .8 + .2 * f : 1 + .12 * f) * popIn * (ripe ? 1 + .12 * Math.sin(just * PI) : 1);
    for (let r = 0; r < ROWS; r++) for (let i = 0; i < n; i++) {
      const k = r * 8 + i, h1 = hash(id, k), h2 = hash(id + 9, k), tx = FM + FS * (i + .5 + ((r & 1) - .5) * .34) / n + (h1 - .5) * .07, ty = rowY(r) + .02 + (h2 - .5) * .04, s = plantSpr(crop, st, h1 < .5 ? 0 : 1);
      let a; if (RW) { const w = RW[r], fr = .08 + .84 * clamp((i + .5 + ((r & 1) - .5) * .34) / n + (h1 - .5) * .035, 0, 1), d = (h2 - .5) * .04; a = { x: lerp(w[0].x, w[1].x, fr) - d * 32, y: lerp(w[0].y, w[1].y, fr) + d * 16 }; } else a = pt(tx, ty, FZ);
      const sc = sc0 * (.9 + h2 * .2), sh = (K.sway(t, tx * 3 + ty * 5 + id * .37, lay[1]) + (ripe ? Math.sin(t * 2.2 + k) * lay[1] * .25 : 0)) * (st ? 1 : .5), mir = h2 < .5 ? -1 : 1;
      g.setTransform(M.a * sc * mir, M.b * sc * mir, (M.a * sh + M.c) * sc, (M.b * sh + M.d) * sc, M.a * a.x + M.c * a.y + M.e, M.b * a.x + M.d * a.y + M.f);
      g.drawImage(s.c, -s.ax, -s.ay, s.w, s.h);
    }
    g.setTransform(M);
    { const s = markerSpr(crop, ripe), a = RW ? pt(1.8, 1.8, 2) : pt(1.84, 1.84, FZ), sc = popIn * (ripe ? 1.18 + .05 * Math.sin(t * 3.2 + id) : 1); g.save(); g.translate(a.x, a.y); g.scale(sc, sc); g.drawImage(s.c, -s.ax, -s.ay, s.w, s.h); g.restore(); }   // which crop this is, readable from the day of planting
    if (ripe) for (let i = 0; i < 4; i++) {                                        // sparkles that wander over the ripe crop
      const per = 2.3 + i * .31, ph = t / per + i * .37, k = Math.floor(ph), u = ph - k, up = lay[2] * (.6 + .6 * hash(id + i + 11, k));
      let a; if (RW) { const w = RW[(hash(id + i + 5, k) * ROWS) | 0], fr = .1 + .8 * hash(id + i, k); a = { x: lerp(w[0].x, w[1].x, fr), y: lerp(w[0].y, w[1].y, fr) - up }; } else a = pt(FM + FS * (.12 + .76 * hash(id + i, k)), FM + FS * (.12 + .76 * hash(id + i + 5, k)), FZ + up);
      twinkle(g, a.x, a.y, 3 + 3.8 * Math.sin(u * PI), Math.sin(u * PI));
    }
  });

  // ===================================================================================================================
  // ANIMALS. Each is drawn in code, side on, facing right (mirrored for left), as small cached sprites with the
  // origin between its feet. Poses: stand, walk1, walk2, eat (pecking or grazing), hungry (drooping and still, coat
  // colour unchanged), ready (content, with its product shown beside it by the pen) and, for the cow and the sheep,
  // front (turned three quarters to the viewer). Four variants of each, so a pen is a mixed lot.
  // ===================================================================================================================
  // An eye. mood 'hungry' is half closed under a heavy lid of the coat colour `lid`; 'ready' is a happy closed arc.
  const eye = (g, x, y, mood, pale, lid) => {
    if (mood === 'ready') { bend(g, x - 1.05, y + .35, x, y - 1.1, x + 1.05, y + .35, pale ? '#fffdf5' : '#3a2430', .9); return; }
    if (pale) dot(g, x, y, 1.25, '#fffdf5'); dot(g, x + (pale ? .2 : 0), y, pale ? .7 : .8, '#2f2430');
    if (mood === 'hungry2') { dot(g, x, y, pale ? 1.4 : 1.05, lid || '#fffdf5'); bend(g, x - 1.15, y - .1, x, y + .8, x + 1.15, y - .1, pale ? '#fffdf5' : '#3a2430', .6); return; }   // the slow blink of a hungry animal
    if (mood === 'hungry') { g.fillStyle = lid || '#fffdf5'; g.beginPath(); g.arc(x, y - .15, pale ? 1.4 : 1.05, PI, TAU); g.fill(); seg(g, x - 1.15, y - .1, x + 1.15, y + .15, pale ? '#fffdf5' : '#3a2430', .55); return; }
    dot(g, x - .25, y - .3, .28, '#ffffff');
  };
  // Every animal is drawn side on, facing right, and then leant along the tile axis by animalSpr (sl = 1 when it heads
  // down the screen towards the viewer, -1 when it heads away), with the far pair of legs set a little up the slope
  // and darker. Hunger is shown by the body, never by the colour of the coat: head hung, ears and comb drooping, a
  // heavy eyelid, a thin belly or a flat fleece.
  const CHICK_V = [{ body: '#fffdf5', wing: '#e6dcc6', tail: '#efe6d2' }, { body: '#c8813f', wing: '#a6622c', tail: '#8a4c22' }, { body: '#f4c659', wing: '#dfa33a', tail: '#c7852e' }, { body: '#77718f', wing: '#5c5672', tail: '#4a4460', speck: 1 }];
  function chicken(g, v, pose, seed, sl) {
    const hungry = pose === 'hungry' || pose === 'hungry2', sit = pose === 'ready';
    const body = v.body, wing = v.wing, tail = v.tail, red = AC.poppy, beak = AC.orange, leg = '#f08a2c', by = sit ? -3.6 : hungry ? -4.7 : -5.9;
    if (!sit) (pose === 'walk1' ? [[-.6, -2.8, 0], [1, 3, -.7]] : pose === 'walk2' ? [[-.6, 1.8, 0], [1, -1.2, -.9]] : [[-.6, -.9, 0], [1, 1.3, 0]]).forEach(([hx, fx, fy], i) => { const c = i ? leg : K.shade(leg, -.28), ox = i ? 0 : sl * 1.1, oy = i ? 0 : -1.1; seg(g, hx + ox, by + 3, fx + ox, fy + oy, c, 1.1); seg(g, fx + ox, fy + oy, fx + ox + 1.7, fy + oy, c, 1.1); });
    g.save(); g.translate(.5, by + 2); g.rotate(pose === 'eat' ? .85 : hungry ? .62 : sit ? -.06 : 0); g.translate(-.5, -(by + 2));
    const dr = hungry ? 3.6 : 0;                                                    // a hungry bird's tail hangs
    leaf(g, -3, by - 1, -6.4, by - 7.4 + dr * 1.3, 1.4, K.shade(tail, .1)); leaf(g, -3.2, by - .5, -8.4, by - 6 + dr * 1.5, 1.6, tail); leaf(g, -3.4, by, -9, by - 3.2 + dr, 1.5, K.shade(tail, -.12));
    const fat = hungry ? .84 : sit ? 1.06 : 1;
    ell(g, 0, by, 5.3, 4.4 * fat, K.shade(body, -.18), -.12); ell(g, -.3, by - .4, 4.9, 3.9 * fat, body, -.12); ell(g, -1.4, by - 1.7 * fat, 2.6, 1.5, K.shade(body, .25), -.3);
    ell(g, 3.6, by - 3.1, 2.3, 3.2, body, .5); dot(g, 4.7, by - 5.5, 2.65, body);
    for (const [x, y, r] of hungry ? [[2.6, -6.6, .95], [3.4, -7.7, 1.05], [4.6, -8.1, 1]] : [[3.5, -8.2, 1.1], [4.8, -8.7, 1.25], [6, -8, 1]]) dot(g, x, by + y, r, red);            // the comb flops back when she is hungry
    poly(g, [6.8, by - 6.1, 9.5, by - 4.9, 6.8, by - 4.2], beak); ell(g, 6.5, by - (hungry ? 2.8 : 3.2), .95, hungry ? 1.7 : 1.4, red);
    eye(g, 5.3, by - 5.9, pose, v.speck, body);
    const wd = hungry ? 1.5 : 0;                                                    // and her wing hangs loose
    ell(g, -1, by + .4 + wd, 3.2, 2.3, wing, .15 + wd * .25); bend(g, -3.6, by + .8 + wd, -1, by + 2.9 + wd * 1.3, 2, by + .6 + wd, K.shade(wing, -.22), .6); bend(g, -2.6, by - .2 + wd, -.8, by + 1.5 + wd, 1.4, by + wd, K.shade(wing, .2), .5);
    if (v.speck) for (const [x, y] of [[-2.6, -2.4], [.6, -3], [2.6, -.6], [-3.6, 1.2], [1.8, 2.2], [3.6, -3.4], [-.6, .2]]) dot(g, x, by + y * fat, .45, '#f4f0ff');
    if (sit) { dot(g, 4.4, by - 3.9, .8, K.alpha(AC.pink, .7)); }
    g.restore();
  }
  const COW_V = [{ body: '#fffdf5', patch: '#4b4257', n: 5 }, { body: '#c58045', patch: '#f6e6c8', n: 2 }, { body: '#fff6e4', patch: '#d98d4a', n: 4 }, { body: '#766489', patch: '#fffdf5', n: 3, dark: 1 }];   // the dark cow is a dusky violet with white patches, a white blaze and a pale muzzle, so that her form and face still read at phone size
  const HOOF = '#4a3a44', UDDER = '#ffb2b9', HORN = '#f3e6c4';
  function cow(g, v, pose, seed, sl) {
    if (pose === 'front') return cowFront(g, v, seed);
    const hungry = pose === 'hungry' || pose === 'hungry2', ready = pose === 'ready', body = v.body, dk = K.shade(body, -.22), patch = v.patch, pink = UDDER, sw = pose === 'walk1' ? 1 : pose === 'walk2' ? -1 : 0, dark = !!v.dark, spots = v.n > 2 && !dark;
    const leg = (hx, d, c, up) => { g.lineCap = 'round'; seg(g, hx, -8, hx + d, -1.6 - up, c, 2.9); g.lineCap = 'butt'; seg(g, hx + d, -2.2 - up, hx + d, -up, up ? K.shade(HOOF, -.2) : HOOF, 2.9); g.lineCap = 'round'; };
    const fo = 2.5 * sl, bh = hungry ? 8.2 : 9.9;                                   // far legs stand up the slope; a hungry cow is tucked up under the belly
    leg(-6.6 + fo, -sw * 2.6, K.shade(body, -.4), 1.9); leg(5.4 + fo, sw * 2.6, K.shade(body, -.4), 1.9);
    if (hungry) bend(g, -9.6, -14, -11.2, -11, -10.8, -6, dk, 1.2); else if (ready) bend(g, -9.6, -14.4, -14.6, -17.4, -13.6, -11.4, dk, 1.2); else bend(g, -9.6, -14, -13.4, -13, -12.4 + sw * .8, -7, dk, 1.2);
    dot(g, hungry ? -10.8 : ready ? -13.5 : -12.4 + sw * .8, hungry ? -5.2 : ready ? -10.4 : -6.2, 1.5, dark ? patch : K.shade(patch, -.1));        // tail and its tuft
    if (ready) { ell(g, -3, -5.4, 3.7, 3.5, K.shade(pink, -.16)); ell(g, -3.2, -5.7, 3.3, 3.1, pink); for (const x of [-5, -3.1, -1.2]) seg(g, x, -3.2, x, -1.7, K.shade(pink, -.12), 1.1); dot(g, -4.2, -6.6, .8, '#ffe3e4'); }   // a full udder
    else { ell(g, -3.2, -5.6 - (hungry ? 1.2 : 0), hungry ? 1.9 : 2.7, hungry ? 1.5 : 2.1, pink); if (!hungry) { seg(g, -4.2, -3.9, -4.2, -3.1, K.shade(pink, -.15), .9); seg(g, -2.4, -3.8, -2.4, -3, K.shade(pink, -.15), .9); } }
    K.rr(g, -10.2, -17, 19.6, bh + 1.1, 5.4); g.fillStyle = dk; g.fill(); K.rr(g, -10.2, -17, 19.2, bh, 5.2); g.fillStyle = body; g.fill();
    g.save(); K.rr(g, -10.2, -17, 19.2, bh, 5.2); g.clip(); const r = K.rng(seed);
    for (let i = 0; i < v.n; i++) ell(g, -9 + r() * 16, -17 + r() * 9, 2.4 + r() * 2.6, 1.8 + r() * 2, patch, r() * 3);
    g.fillStyle = K.alpha(P.light, .3); g.fillRect(-9, -17, 16, 1.6);
    if (hungry) { for (const x of [-2.6, .2, 3]) bend(g, x, -14.2, x - 1.3, -11.6, x - .4, -9.4, K.alpha(P.dark, .22), .7); bend(g, -9, -13.4, -7.4, -15.6, -5.6, -14.2, K.alpha(P.dark, .2), .7); }   // ribs and hip
    g.restore();
    leg(-6.6, sw * 2.6, body, 0); leg(5.4, -sw * 2.6, body, 0);                                                    // near legs
    const H = pose === 'eat' ? [12.8, -5.8, 1.02] : hungry ? [13, -6.6, 1.12] : ready ? [11.6, -16.6, -.16] : [11.6, -15.8, 0];   // a hungry cow hangs her head right down to her knees
    seg(g, 6.8, -12.6, H[0] - 1.2, H[1] + .4, K.shade(body, -.08), 5.8); seg(g, 6.8, -13.2, H[0] - 1.4, H[1] - .4, body, 4.2);
    g.save(); g.translate(H[0], H[1]); g.rotate(H[2]);
    leaf(g, -1.6, -2.4, -5.4, -3.6 + (hungry ? 3.4 : 0), 1.3, dk); seg(g, -.8, -3.2, -.5, -5.6, HORN, 1.3); seg(g, 1.8, -3.2, 2.8, -5.4, HORN, 1.3);
    K.rr(g, -2.9, -3.8, 6.2, 7.6, 2.7); g.fillStyle = body; g.fill();
    if (spots) { g.save(); K.rr(g, -2.9, -3.8, 6.2, 7.6, 2.7); g.clip(); ell(g, -1.6, -2.6, 2.2, 2.6, patch, .3); g.restore(); }
    if (dark) { g.save(); K.rr(g, -2.9, -3.8, 6.2, 7.6, 2.7); g.clip(); ell(g, 2.6, -1.6, 1.5, 3.4, patch, -.12); g.fillStyle = K.alpha(P.light, .22); g.fillRect(-2.9, -3.8, 6.2, 1.4); g.restore(); }   // a white blaze down the front of the face
    leaf(g, 1.6, -2.8, 4.6, -4.6 + (hungry ? 3.6 : 0), 1.2, dark ? K.shade(body, .12) : body);
    ell(g, 1.5, 2.7, 3.1, 2.4, dark ? '#fbe3d6' : pink); dot(g, 2.9, 2.3, .5, K.shade(pink, -.4)); dot(g, 1, 2.5, .45, K.shade(pink, -.4));
    eye(g, dark ? .2 : .9, -.7, pose, dark, spots ? patch : body);
    if (ready) { dot(g, -1.1, 1.2, 1.05, K.alpha(AC.pink, .75)); dot(g, -1.2, 5, 1.6, T.gold); dot(g, -1.5, 4.7, .5, '#fff6c8'); bend(g, 2.2, 3.9, 3.2, 4.7, 4.1, 3.7, K.shade(pink, -.4), .5); }                       // a blush, a smile and a little bell
    g.restore();
  }
  // the cow turned three quarters towards the viewer: rump behind and up the slope, chest and face in front
  function cowFront(g, v, seed) {
    const body = v.body, dk = K.shade(body, -.22), patch = v.patch, pink = UDDER, dark = !!v.dark, spots = v.n > 2 && !dark, far = K.shade(body, -.4), r = K.rng(seed);
    const leg = (x, y0, y1, c, f) => { g.lineCap = 'round'; seg(g, x, y0, x, y1 - 1.6, c, 2.9); g.lineCap = 'butt'; seg(g, x, y1 - 2.2, x, y1, f ? K.shade(HOOF, -.2) : HOOF, 2.9); g.lineCap = 'round'; };
    bend(g, -9.8, -15.4, -13.6, -15, -12.6, -9.4, dk, 1.2); dot(g, -12.6, -8.6, 1.5, dark ? patch : K.shade(patch, -.1));
    leg(-8.4, -9, -3.6, far, 1); leg(-4, -9, -2.8, far, 1);
    ell(g, -4.2, -12.2, 7.4, 6.1, dk); ell(g, -4.5, -12.8, 6.9, 5.4, K.shade(body, -.07));
    g.save(); g.beginPath(); g.ellipse(-4.5, -12.8, 6.9, 5.4, 0, 0, TAU); g.clip(); for (let i = 0; i < v.n; i++) ell(g, -11 + r() * 9, -17 + r() * 8, 2.4 + r() * 2.4, 1.8 + r() * 2, patch, r() * 3); g.fillStyle = K.alpha(P.light, .3); g.fillRect(-10, -18.4, 10, 1.6); g.restore();
    leg(-1.4, -8, -.5, body); leg(5, -8, 0, body);
    ell(g, 2, -10.4, 6.5, 6.1, dk); ell(g, 1.7, -10.9, 6.1, 5.6, body);
    g.save(); g.beginPath(); g.ellipse(1.7, -10.9, 6.1, 5.6, 0, 0, TAU); g.clip(); for (let i = 0; i < Math.ceil(v.n / 2); i++) ell(g, -3 + r() * 9, -9 + r() * 4, 2 + r() * 2, 1.6 + r() * 1.6, patch, r() * 3); g.restore();
    g.save(); g.translate(3.3, -14.6);
    leaf(g, -2.6, -2.2, -6.8, -2.6, 1.4, dk); leaf(g, 2.6, -2.2, 6.8, -3, 1.4, body); leaf(g, -3, -2.2, -5.6, -2.5, .6, pink); leaf(g, 3, -2.3, 5.6, -2.8, .6, pink);
    seg(g, -1.9, -3.6, -3, -6, HORN, 1.3); seg(g, 1.9, -3.6, 3, -6, HORN, 1.3);
    K.rr(g, -3.7, -4.3, 7.4, 8.4, 3.1); g.fillStyle = K.shade(body, -.12); g.fill(); K.rr(g, -3.7, -4.3, 7, 8.2, 3); g.fillStyle = body; g.fill();
    if (spots) { g.save(); K.rr(g, -3.7, -4.3, 7, 8.2, 3); g.clip(); ell(g, -2.3, -2.2, 2.5, 3, patch, .2); g.restore(); } else { g.fillStyle = dark ? patch : K.shade(body, .3); g.beginPath(); g.ellipse(0, -2.2, dark ? 1.25 : .9, dark ? 2.8 : 2.2, 0, 0, TAU); g.fill(); }
    ell(g, 0, 3, 4, 2.7, K.shade(dark ? '#fbe3d6' : pink, -.14)); ell(g, -.15, 2.8, 3.7, 2.4, dark ? '#fbe3d6' : pink); dot(g, -1.4, 2.5, .6, K.shade(pink, -.4)); dot(g, 1.3, 2.5, .6, K.shade(pink, -.4)); bend(g, -1.1, 4.1, 0, 4.7, 1.1, 4.1, K.shade(pink, -.4), .5);
    const pl = dark; eye(g, -1.9, -.7, 'stand', spots ? true : pl); eye(g, 1.9, -.7, 'stand', pl);
    g.restore();
  }
  const SHEEP_V = [{ wool: '#fff8ea', face: '#4b4257' }, { wool: '#fffdf5', face: '#f0c4a2', leg: '#c9977a' }, { wool: '#f3dfbe', face: '#6b4a3a' }, { wool: '#857a9e', face: '#453c5a', muzzle: '#e6d3da', dark: 1 }];   // the black sheep: dusky violet wool, a pale muzzle and bright eyes
  const fleece = (g, cx, cy, rx, ry, wool, r, n) => {
    ell(g, cx + .5, cy + 1.1, rx * 1.23, ry * 1.29, K.shade(wool, -.2));
    for (let i = 0; i < 10; i++) { const a = i / 10 * TAU + .2, lo = Math.sin(a) > .2 || Math.cos(a) > .7; dot(g, cx + Math.cos(a) * rx, cy + .6 + Math.sin(a) * ry * .93, 2.6 * Math.min(1.2, ry / 4.2), lo ? K.shade(wool, -.1) : wool); }
    ell(g, cx, cy, rx, ry, wool);
    for (let i = 0; i < n; i++) { const x = cx + (r() - .5) * rx * 1.6, y = cy + (r() - .55) * ry * 1.4; g.strokeStyle = K.shade(wool, -.2); g.lineWidth = .55; g.beginPath(); g.arc(x, y, 1.5, PI * .1, PI * .9); g.stroke(); }
    for (let i = 0; i < 3; i++) dot(g, cx - rx * .6 + i * rx * .5 + r(), cy - ry * .72, 1.5, K.shade(wool, .3));
  };
  function sheep(g, v, pose, seed, sl) {
    if (pose === 'front') return sheepFront(g, v, seed);
    const hungry = pose === 'hungry' || pose === 'hungry2', wool = v.wool, face = v.face, lg = v.leg || v.face, big = pose === 'ready' ? 1.2 : 1, flat = hungry ? .74 : 1, sw = pose === 'walk1' ? 1 : pose === 'walk2' ? -1 : 0, pale = v.face !== '#f0c4a2';
    const leg = (hx, d, c, up) => { seg(g, hx, -5.5, hx + d, -.7 - up, c, 2); }, fo = 1.9 * sl;
    leg(-4.8 + fo, -sw * 1.7, K.shade(lg, -.3), 1.6); leg(3 + fo, sw * 1.7, K.shade(lg, -.3), 1.6); leg(-4.8, sw * 1.7, lg, 0); leg(3, -sw * 1.7, lg, 0);
    const cy = -8.8 - (big - 1) * 3 + (1 - flat) * 2.2, r = K.rng(seed);
    dot(g, -7.4 * big, cy + .6 + (hungry ? 1.4 : 0), 1.9, K.shade(wool, -.1));
    fleece(g, -.5, cy - .6, 6.1 * big * (hungry ? .95 : 1), 4.2 * big * flat, wool, r, 6);                                         // a hungry sheep's fleece lies flat and thin
    if (hungry) for (const x of [-3.6, -.6, 2.2]) seg(g, x, cy + 2.6, x - .5, cy + 4.6, K.shade(wool, -.16), .9);                  // with a few straggling locks
    const H = pose === 'eat' ? [8.8, -3.6, .95] : hungry ? [8.9, -4, 1.05] : pose === 'ready' ? [7.9, -11.2, -.12] : [7.9, -10.6, 0];
    if (pose === 'eat' || hungry) seg(g, 5.4, cy + .6, H[0] - 1, H[1] - 1, wool, 4.4);
    g.save(); g.translate(H[0], H[1]); g.rotate(H[2]);
    leaf(g, -1, -1.6, -4.4, -.6 + (hungry ? 2.8 : 0), 1.05, K.shade(face, -.1)); leaf(g, 1.2, -1.8, 4, -2.8 + (hungry ? 3.2 : 0), 1, face);
    ell(g, .1, .2, 2.6, 3.3, face, -.2); if (v.dark) ell(g, .5, .4, 1.5, 2.5, K.shade(face, .16), -.2); ell(g, .9, 2.2, v.muzzle ? 1.8 : 1.5, v.muzzle ? 1.3 : 1.1, v.muzzle || K.shade(face, pale ? .16 : -.12));
    dot(g, -.9, -3, 1.8, v.dark ? K.shade(wool, .14) : wool); dot(g, .7, -3.2, 1.5, v.dark ? K.shade(wool, .14) : wool);
    eye(g, .5, -.5, pose, pale, face);
    if (pose === 'ready') dot(g, -.6, 1.3, .8, K.alpha(AC.pink, .7));
    g.restore();
  }
  function sheepFront(g, v, seed) {
    const wool = v.wool, face = v.face, lg = v.leg || v.face, pale = v.face !== '#f0c4a2', r = K.rng(seed), leg = (x, y1, c) => seg(g, x, -5.5, x, y1 - .7, c, 2);
    leg(-6.2, -2.8, K.shade(lg, -.3)); leg(-2.8, -2.2, K.shade(lg, -.3));
    dot(g, -9.6, -10.4, 1.9, K.shade(wool, -.1));
    fleece(g, -3.2, -9.8, 5.6, 4.1, K.shade(wool, -.06), r, 3);
    leg(-.8, -.3, lg); leg(4.4, 0, lg);
    fleece(g, 1.4, -8.6, 5.2, 4.2, wool, r, 5);
    g.save(); g.translate(3, -9.4);
    leaf(g, -2, -1, -5.6, -.4, 1.1, K.shade(face, -.1)); leaf(g, 2, -1, 5.6, -.8, 1.1, face);
    ell(g, .15, .6, 3, 3.6, K.shade(face, -.14)); ell(g, 0, .4, 2.8, 3.4, face); if (v.dark) ell(g, 0, .2, 1.3, 2.6, K.shade(face, .16)); ell(g, 0, 2.5, v.muzzle ? 2 : 1.7, v.muzzle ? 1.4 : 1.2, v.muzzle || K.shade(face, pale ? .16 : -.12)); seg(g, 0, 2, 0, 2.9, v.muzzle ? K.shade(face, -.1) : K.shade(face, pale ? .4 : -.4), .45); bend(g, -.8, 3.1, 0, 3.4, .8, 3.1, v.muzzle ? K.shade(face, -.1) : K.shade(face, pale ? .4 : -.4), .45);
    dot(g, -1.5, -2.8, 1.7, wool); dot(g, 1.4, -2.8, 1.6, wool); dot(g, 0, -3.4, 1.8, K.shade(wool, .2));
    eye(g, -1.35, -.3, 'stand', pale); eye(g, 1.35, -.3, 'stand', pale);
    g.restore();
  }
  // a chick: a yellow ball of fluff that trails after the first hen of a coop
  function chick(g, v, pose) {
    const c = '#ffe066', by = -2.6; for (const [fx, fy] of pose === 'walk1' ? [[-1.4, 0], [1.2, -.5]] : pose === 'walk2' ? [[.8, 0], [-.6, -.5]] : [[-.6, 0], [.7, 0]]) seg(g, fx * .3, by + 1.6, fx, fy, '#f08a2c', .8);
    ell(g, -.3, by, 2.6, 2.3, K.shade(c, -.16)); ell(g, -.5, by - .2, 2.3, 2, c); dot(g, 1.7, by - 1.9, 1.75, c); leaf(g, -1.6, by, -3.4, by - 1.4, .8, K.shade(c, -.1)); poly(g, [3.1, by - 2.2, 4.6, by - 1.7, 3.1, by - 1.2], AC.orange); dot(g, 2.1, by - 2.2, .5, '#2f2430');
  }
  // draw, variants, scale, half-width, height, shadow half-width, lean along the tile axis, has a front view
  const ANIMAL = { chick: [chick, [0], 1, 6, 8, 2.6, 0, 0], chicken: [chicken, CHICK_V, .86, 10, 16, 5.5, .12, 0], cow: [cow, COW_V, 1, 17, 26, 11, .2, 1], sheep: [sheep, SHEEP_V, 1, 12, 20, 8, .18, 1] };
  // animalSpr(kind, variant, pose, dir, sl): dir 1 faces right, -1 left; sl 1 (default) heads down the screen, -1 up it
  const animalSpr = (kind, v, pose, dir, sl) => { const a = ANIMAL[kind]; if (pose === 'front' && !a[7]) pose = 'stand'; sl = pose === 'front' || !a[6] ? 1 : (sl < 0 ? -1 : 1); dir = dir < 0 ? -1 : 1;
    return memo('an|' + kind + v + pose + dir + sl, () => small(a[3], a[4] + 3, g => {
      const k = pose === 'front' ? 0 : a[6] * sl; g.lineCap = g.lineJoin = 'round'; if (g.sh) ell(g.sh, 1.5 * dir, .6, a[5], a[5] * .36, P.shadow, Math.atan(k * 1.6) * dir);
      g.scale(dir * a[2], a[2]); g.transform(1, k, 0, 1, 0, 0); a[0](g, a[1][v % a[1].length], pose, v * 13 + 5, sl); })); };
  // ---- what each animal gives, shown beside it when ready ------------------------------------------------------------
  const PRODUCT = {
    egg(g) {
      ell(g, 0, -1.4, 6.4, 3.1, K.shade(R.straw, -.25)); ell(g, 0, -2, 5.6, 2.5, R.straw); ell(g, 0, -2.2, 4, 1.6, '#8a6a34');
      for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; seg(g, Math.cos(a) * 4.4, -2 + Math.sin(a) * 1.9, Math.cos(a + .5) * 6.6, -2.2 + Math.sin(a + .5) * 3, K.shade(R.straw, i % 2 ? .3 : -.12), .6); }
      for (const [x, y, c] of [[-1.7, -4, '#fff6e2'], [1.6, -3.6, '#f6dcb8'], [0, -5.4, '#fffaf0']]) { ell(g, x, y, 2, 2.5, K.shade(c, -.14)); ell(g, x - .2, y - .2, 1.7, 2.2, c); dot(g, x - .6, y - .9, .5, '#ffffff'); }
    },
    milk(g) {
      const c = '#c9d3de'; poly(g, [-5.6, -6.4, -.2, -6.4, -1, 0, -4.8, 0], K.shade(c, -.14)); poly(g, [-5.6, -6.4, -2.8, -6.4, -3, 0, -4.8, 0], c); ell(g, -2.9, -6.4, 2.7, 1.2, '#fffdf5');
      g.strokeStyle = K.shade(c, -.3); g.lineWidth = .8; g.beginPath(); g.arc(-2.9, -6.6, 2.7, PI * 1.05, PI * 1.95); g.stroke(); seg(g, -5.4, -4, -.5, -4, K.shade(c, -.3), .6);
      K.rr(g, 1.4, -6.6, 4.4, 6.8, 1.2); g.fillStyle = '#fffdf5'; g.fill(); g.fillRect(2.4, -9.4, 2.4, 3.2); g.fillStyle = K.shade('#fffdf5', -.14); g.fillRect(4.2, -9, .9, 9); g.fillStyle = AC.sky; g.fillRect(2.1, -10.4, 3, 1.4); g.fillStyle = AC.sky; g.fillRect(1.4, -4.4, 4.4, 1.4);
    },
    wool(g) {
      const c = '#fffaf0'; for (const [x, y, r] of [[-3.4, -2.8, 3], [3.2, -2.8, 3.1], [0, -2.4, 3.3], [-1.8, -5.6, 3], [2, -5.8, 2.9], [0, -7.6, 2.4]]) { dot(g, x + .3, y + .4, r, K.shade(c, -.2)); dot(g, x, y, r - .3, c); }
      g.strokeStyle = K.shade(c, -.22); g.lineWidth = .55; for (const [x, y] of [[-3, -3], [2.6, -2.4], [.2, -6], [-1.4, -4.4]]) { g.beginPath(); g.arc(x, y, 1.5, PI * .1, PI * .9); g.stroke(); }
      bend(g, -6, -4, 0, -1.6, 6, -4.2, AC.pink, 1.3); leaf(g, 0, -3, -2.6, -5.2, 1, AC.pink); leaf(g, 0, -3, 2.8, -5, 1, K.shade(AC.pink, -.1)); dot(g, 0, -3, .9, K.shade(AC.pink, -.2));
    },
    honey(g) {
      const c = '#f6a51e'; K.rr(g, -3.6, -8, 7.2, 8.2, 2); g.fillStyle = K.shade(c, -.2); g.fill(); K.rr(g, -3.6, -8, 5.8, 8, 2); g.fillStyle = c; g.fill(); g.fillStyle = '#ffd766'; g.fillRect(-2.6, -7, 1.1, 5.4);
      g.fillStyle = '#fff8e6'; g.fillRect(-2, -5.2, 4.4, 2.8); g.fillStyle = '#3a2430'; g.fillRect(-.9, -4.6, .8, 1.6); g.fillRect(.7, -4.6, .8, 1.6); g.fillStyle = AC.sun; g.fillRect(-.1, -4.6, .8, 1.6);
      K.rr(g, -4.1, -10, 8.2, 2.6, 1); g.fillStyle = AC.poppy; g.fill(); g.fillStyle = '#fffdf5'; for (let i = 0; i < 3; i++) g.fillRect(-3.2 + i * 2.7, -10, 1.2, 2.6); bend(g, -4.4, -7.4, 0, -6.6, 4.4, -7.4, '#c98a3c', .7);
    }
  };
  const productSpr = kind => memo('pr|' + kind, () => small(8, 14, g => { g.lineCap = g.lineJoin = 'round'; if (g.sh) ell(g.sh, 1, .4, 6, 2.2, P.shadow); PRODUCT[kind](g); }));
  // What a hungry animal asks for, in a speech bubble over its head: a scoop of grain for the hens, a bale of hay for
  // the cows and the sheep. The bubble bobs, and its picture swells a little every couple of seconds, like a sigh.
  const FEED_ICON = {
    grain(g) {                                                                       // a heap of golden corn in a little bowl
      for (const [x, y, c] of [[-2.4, -.4, 0], [0, -.6, 1], [2.4, -.4, 0], [-1.2, -2, 1], [1.3, -2.1, 0], [0, -3.4, 1]]) { ell(g, x + .2, y + .2, 1.5, 1.2, K.shade(AC.sun, -.3)); ell(g, x, y, 1.3, 1, c ? AC.sun : '#ffb830'); }
      dot(g, -.4, -3.7, .4, '#fff6c8'); g.fillStyle = K.shade(W.wood, -.1); g.beginPath(); g.moveTo(-4.2, .3); g.lineTo(4.2, .3); g.quadraticCurveTo(3.6, 3.4, 0, 3.4); g.quadraticCurveTo(-3.6, 3.4, -4.2, .3); g.fill(); g.fillStyle = K.shade(W.woodPale, .1); g.fillRect(-4.2, .1, 8.4, .9);
    },
    hay(g) {                                                                         // a bale of hay with two red strings and a few loose stalks
      const c = R.straw; K.rr(g, -4.3, -2.6, 8.9, 6, 1.2); g.fillStyle = K.shade(c, -.3); g.fill(); K.rr(g, -4.3, -2.9, 8.4, 5.6, 1.2); g.fillStyle = c; g.fill(); g.fillStyle = K.shade(c, .34); g.fillRect(-3.6, -2.7, 7, 1.2);
      for (const x of [-3, -1.4, .6, 2.4]) seg(g, x, -.6, x + .5, 1.9, K.shade(c, -.24), .5); for (const x of [-1.9, 1.5]) { g.fillStyle = AC.poppy; g.fillRect(x, -2.9, 1.1, 5.6); }
      seg(g, -2.6, -2.8, -3.8, -4.6, K.shade(c, .1), .7); seg(g, .4, -2.8, 1, -4.8, c, .7); seg(g, 3, -2.8, 4.4, -4.2, K.shade(c, -.1), .7);
    }
  };
  const hungryMark = (g, x, y, t, i, kind) => {
    const b = Math.sin(t * PI + i * 1.7) * 1.5, u = (t * .5 + i * .23) % 1, pop = 1 + .14 * Math.max(0, Math.sin(u * PI * 2)) * (u < .5 ? 1 : 0), w = 15, h = 12.4, tail = () => { g.beginPath(); g.moveTo(-3.6, h / 2 - 1); g.lineTo(-4.6, h / 2 + 4.2); g.lineTo(.4, h / 2 - 1); g.fill(); };
    g.save(); g.translate(x, y + b - 3);
    g.fillStyle = 'rgba(42,26,74,.22)'; K.rr(g, -w / 2 + .8, -h / 2 + 1.4, w, h, 4.4); g.fill();
    g.fillStyle = AC.orange; K.rr(g, -w / 2 - 1.1, -h / 2 - 1.1, w + 2.2, h + 2.2, 5.4); g.fill(); g.save(); g.translate(-.2, 1.6); g.scale(1.3, 1.3); g.translate(.6, -h / 2 * .3); tail(); g.restore();
    g.fillStyle = '#fffdf5'; K.rr(g, -w / 2, -h / 2, w, h, 4.4); g.fill(); tail();
    g.scale(pop, pop); g.lineCap = 'round'; FEED_ICON[kind === 'chicken' ? 'grain' : 'hay'](g); g.restore();
  };

  // ===================================================================================================================
  // PENS. The cached sprite holds the yard, the far fences, the shelter and the props; dyn draws the animals of e.a
  // (wandering inside their own patch of the yard, eating, or waiting hungry by the trough), what they have made, and
  // then the near fence again from a second cached sprite, so that the animals are seen behind it.
  // ===================================================================================================================
  // some shared farmyard things
  const yard = (q, x, y, w, h, col, seed, specks) => K.on(q, 'T', x, y, 0, c => {
    const r = K.rng(seed), Wd = w * 32, Hd = h * 32; c.fillStyle = col; K.rr(c, 0, 0, Wd, Hd, 12); c.fill();
    c.save(); K.rr(c, 0, 0, Wd, Hd, 12); c.clip();
    for (let i = 0; i < Wd * Hd / 500; i++) { c.fillStyle = K.alpha(r() < .5 ? K.shade(col, -.2) : K.shade(col, .25), .3); c.beginPath(); c.ellipse(r() * Wd, r() * Hd, 5 + r() * 9, 4 + r() * 6, r() * 3, 0, TAU); c.fill(); }
    for (let i = 0; i < Wd * Hd / 60; i++) { c.fillStyle = K.alpha(specks[i % specks.length], .55 + r() * .4); c.fillRect(r() * Wd, r() * Hd, 1 + r() * 2.2, .8 + r() * .8); }
    c.restore();
  });
  const sunflower = (g, tx, ty, h, seed) => {
    const p = pt(tx, ty, 0), r = K.rng(seed || 3), sx = (r() - .5) * 4, cx = p.x + sx * .4, cy = p.y - h; K.shadowRound(g, tx, ty, .05, 8);
    bend(g, p.x, p.y, p.x + sx, p.y - h * .5, cx, cy, LF.dark, 1.5); leaf(g, p.x + sx * .5, p.y - h * .42, p.x - 5.5, p.y - h * .6, 1.7, LF.mid, LF.light); leaf(g, p.x + sx * .6, p.y - h * .6, p.x + 6, p.y - h * .76, 1.7, LF.dark, LF.mid);
    for (let k = 0; k < 11; k++) { const a = k / 11 * TAU; ell(g, cx + Math.cos(a) * 3.5, cy + Math.sin(a) * 3.3, 2, 1.15, k % 2 ? AC.sun : K.shade(AC.sun, -.12), a); }
    dot(g, cx, cy, 2.4, '#7a4a24'); dot(g, cx - .5, cy - .5, 1.2, '#a8703f');
  };
  const woolBale = (g, tx, ty, o) => {
    o = o || {}; const s = o.s || 1, w = .3 * s, d = .24 * s, z = o.z || 0, c = o.col || '#fff8ea', r = K.rng(o.seed || 5);
    K.box(g, { x: tx - w / 2, y: ty - d / 2, w, h: d, z, up: 8 * s, col: c, shadow: !z, ao: !z });
    for (let i = 0; i < 26; i++) { const f = r(), face = i % 3, p = face === 0 ? pt(tx - w / 2 + f * w, ty + d / 2, z + 1 + r() * 7 * s) : face === 1 ? pt(tx + w / 2, ty - d / 2 + f * d, z + 1 + r() * 7 * s) : pt(tx - w / 2 + f * w, ty - d / 2 + r() * d, z + 8 * s); dot(g, p.x, p.y, 1.5 + r() * 1.2, K.shade(c, face === 1 ? -.16 - r() * .08 : face === 0 ? (r() - .7) * .12 : .12)); }
    for (const f of [.3, .7]) K.line(g, [[tx - w / 2 + w * f, ty - d / 2, z + 8.6 * s], [tx - w / 2 + w * f, ty + d / 2 + .01, z + 8.6 * s], [tx - w / 2 + w * f, ty + d / 2 + .01, z]], o.tie || AC.pink, 1);
  };
  const hayHeap = (g, tx, ty, rx, h, seed, z) => {                                   // a loose heap of hay
    const p = pt(tx, ty, z || 0), r = K.rng(seed || 2), c = R.straw; g.fillStyle = K.shade(c, -.2); g.beginPath(); g.moveTo(p.x - rx, p.y + 1); g.quadraticCurveTo(p.x - rx * .7, p.y - h * 1.3, p.x, p.y - h); g.quadraticCurveTo(p.x + rx * .8, p.y - h * 1.1, p.x + rx, p.y + 1); g.quadraticCurveTo(p.x, p.y + rx * .4, p.x - rx, p.y + 1); g.fill();
    g.fillStyle = c; g.beginPath(); g.moveTo(p.x - rx, p.y + .6); g.quadraticCurveTo(p.x - rx * .7, p.y - h * 1.3, p.x - rx * .1, p.y - h); g.quadraticCurveTo(p.x + rx * .2, p.y - h * .4, p.x + rx * .3, p.y + 1.6); g.quadraticCurveTo(p.x - rx * .4, p.y + rx * .36, p.x - rx, p.y + .6); g.fill();
    for (let i = 0; i < rx * 2.2; i++) { const x = p.x + (r() - .5) * rx * 1.8, y = p.y - r() * h * .9 * (1 - Math.abs(x - p.x) / rx * .7); seg(g, x, y, x + (r() - .5) * 4, y + 1 + r() * 2.4, K.shade(c, r() < .5 ? .3 : -.28), .6); }
  };
  const bucket = (g, tx, ty, col, fill) => { K.cyl(g, { x: tx, y: ty, r: .065, r2: .085, up: 6, col: col || W.woodPale, hoops: col ? null : [.3, .8], hoopW: .8, top: fill || K.shade(G.water2, -.05), shadow: true }); const p = pt(tx, ty, 6); g.strokeStyle = T.iron; g.lineWidth = .8; g.beginPath(); g.arc(p.x, p.y, 3.6, PI * 1.08, PI * 1.92); g.stroke(); };
  const boulder = (g, tx, ty, r, moss) => { const p = pt(tx, ty, 0), c = W.stone; K.shadowRound(g, tx, ty, r / 40, r); ell(g, p.x, p.y - r * .5, r, r * .68, K.shade(c, -.24)); ell(g, p.x - r * .12, p.y - r * .6, r * .82, r * .52, c); ell(g, p.x - r * .34, p.y - r * .8, r * .36, r * .2, K.shade(c, .3)); if (moss) { ell(g, p.x + r * .1, p.y - r * 1.02, r * .5, r * .2, LF.mid); ell(g, p.x - r * .1, p.y - r * 1.06, r * .26, r * .13, LF.light); } };
  // a field gate between two tile points on a near edge, with tall posts
  const gate = (g, x0, y0, x1, y1, col) => {
    const at = (f, z) => [lerp(x0, x1, f), lerp(y0, y1, f), z], c = (Math.abs(x1 - x0) >= Math.abs(y1 - y0)) ? col : K.shade(col, -.18);
    for (const f of [0, 1]) { const a = at(f, 0); K.box(g, { x: a[0] - .035, y: a[1] - .035, w: .07, h: .07, up: 13, col: W.woodDark, shadow: true }); }
    for (const z of [2.6, 6, 9.6]) K.line(g, [at(.06, z), at(.94, z)], c, 1.9); K.line(g, [at(.08, 2.6), at(.92, 9.6)], c, 1.5); for (const f of [.08, .92]) K.line(g, [at(f, 1.6), at(f, 10.8)], c, 2);
    K.line(g, [at(.06, 10.3), at(.94, 10.3)], K.alpha(P.light, .5), .6);
  };

  // where an animal is, tau seconds after it was fed: it walks to a new spot in its own cell, idles there, and goes on
  function wander(cfg, i, id, tau) {
    const sd = id * 17 + i * 101, D = 4.4 + hash(sd, 1) * 2.6, c = cfg.cells[i % cfg.cells.length], home = cfg.homes[i % cfg.homes.length];
    const wp = k => k <= 0 ? home : [lerp(c[0], c[2], hash(sd, k * 2 + 10)), lerp(c[1], c[3], hash(sd, k * 2 + 11))];
    const k = Math.floor(tau / D), u = tau - k * D, a = wp(k), b = wp(k + 1), dist = Math.hypot(b[0] - a[0], b[1] - a[1]), wt = Math.min(D * .75, dist / cfg.speed), dx = (b[0] - a[0]) - (b[1] - a[1]), dy = (b[0] - a[0]) + (b[1] - a[1]);
    if (u < wt) { const f = ease(u / wt); return { x: lerp(a[0], b[0], f), y: lerp(a[1], b[1], f), moving: true, dx, dy }; }
    return { x: b[0], y: b[1], moving: false, dx, dy, idle: u - wt, what: hash(sd, k + 500) * 3 | 0 };
  }
  function penDyn(g, e, t, now, type, cfg, front) {
    const d = DATA_B[type] || {}, T = d.t || cfg.t, id = idOf(e), an = e.a || [], list = [], marks = []; let fed = 0;
    for (let i = 0; i < an.length; i++) {
      const a = an[i], home = cfg.homes[i % cfg.homes.length], walk = () => (Math.floor(t * cfg.step + i * .5) & 1) ? 'walk1' : 'walk2', hop = () => cfg.hop * Math.abs(Math.sin(t * cfg.step * PI + i));
      let x = home[0], y = home[1], pose = 'stand', dir = home[2] || 1, z = 0, sl = 1;
      let sh = 0;
      if (!a || !a.t0) { pose = ((t * .31 + i * .37) % 1) < .13 ? 'hungry2' : 'hungry'; sh = .035 * Math.sin(t * .9 + i * 2.1); marks.push([x, y, i]); }   // drooping, with a slow blink and a weary sway
      else {
        fed++; const tau = Math.max(0, (now - a.t0) / 1000);
        if (tau >= T) {                                                              // ready: walk home and wait there with the product
          const w0 = wander(cfg, i, id, T), dist = Math.hypot(home[0] - w0.x, home[1] - w0.y), wt = dist / cfg.speed, u = tau - T;
          if (u < wt) { const f = ease(u / wt); x = lerp(w0.x, home[0], f); y = lerp(w0.y, home[1], f); dir = (home[0] - w0.x) - (home[1] - w0.y) >= 0 ? 1 : -1; sl = (home[0] - w0.x) + (home[1] - w0.y) >= 0 ? 1 : -1; pose = walk(); z = hop(); }
          else { pose = 'ready'; const b = Math.sin(t * 3 + i * 2); list.push({ d: x + y + cfg.prod[0] + cfg.prod[1], x: x + cfg.prod[0], y: y + cfg.prod[1], z: 1 + b, s: productSpr(d.out || cfg.out), tw: 1, i }); }
        } else {
          const w = wander(cfg, i, id, tau); x = w.x; y = w.y; dir = w.dx >= 0 ? 1 : -1; sl = w.dy >= 0 ? 1 : -1;
          if (w.moving) { pose = walk(); z = hop(); }
          else if (w.what < 2) { if (cfg.peck) pose = (w.idle % 2.6) < 1.7 && Math.sin(w.idle * 11) > -.2 ? 'eat' : 'stand'; else { pose = w.idle > .4 ? 'eat' : 'stand'; z = pose === 'eat' ? -.5 * Math.max(0, Math.sin(t * 7 + i)) : 0; } }
          else { const ph = Math.floor(w.idle / 1.5) % 3; sl = 1; if (ph === 1) pose = 'front'; else if (ph === 2) dir = -dir; }   // looking about: it turns to face the viewer, then the other way
        }
      }
      list.push({ d: x + y, x, y, z, sh, s: animalSpr(cfg.kind, (i + id) % 4, pose, dir, sl) });
    }
    if (cfg.chicks && an[0]) {                                                     // chicks keep close behind the first hen, a step or two late
      const a = an[0], home = cfg.homes[0], tau = a.t0 ? Math.max(0, (now - a.t0) / 1000) : -1, roam = tau >= 0 && tau < T;
      for (let k = 0; k < cfg.chicks; k++) { const lag = .55 + k * .5, w = roam ? wander(cfg, 0, id, Math.max(0, tau - lag)) : null, ox = -.13 - k * .1, oy = .1 + (k % 2) * .09, x = (w ? w.x : home[0]) + ox * (w && w.dx < 0 ? -1 : 1), y = (w ? w.y : home[1]) + oy;
        const mv = w && w.moving, hopz = mv ? .8 * Math.abs(Math.sin(t * 9 + k * 2)) : (Math.sin(t * 2.3 + k * 4 + id) > .86 ? 1 : 0);
        list.push({ d: x + y, x, y, z: hopz, s: animalSpr('chick', 0, mv ? ((Math.floor(t * 9 + k) & 1) ? 'walk1' : 'walk2') : 'stand', w ? (w.dx >= 0 ? 1 : -1) : 1) }); }
    }
    if (cfg.feed) cfg.feed(g, an.length ? fed / an.length : 0, t);
    list.sort((p, q) => p.d - q.d);
    for (const o of list) { put(g, o.s, o.x, o.y, o.z, o.sh ? 1 : null, o.sh); if (o.tw) { const p = pt(o.x, o.y, 12), u = (t * .8 + o.i * .37) % 1; twinkle(g, p.x + 4 * Math.cos(o.i * 2 + Math.floor(t * .8 + o.i * .37)), p.y - 2, 2 + 2 * Math.sin(u * PI), Math.sin(u * PI)); } }
    if (e && e.marks) for (const m of marks) { const p = pt(m[0], m[1], cfg.markZ); hungryMark(g, p.x + 1, p.y, t, m[2], cfg.kind); }   // a mark over each hungry animal, only where asked for (dev pages): in the game the engine shows one bubble for the pen, with a count
    if (front) K.draw(g, front, 0, 0);
  }
  // The rendered pens. Their pictures hold the whole yard (shelter, fences, trough with its feed, props) but no animals;
  // the open ground the animals may use is recorded as yard0..yard3 (its corners: yard0 -> yard1 runs along +tx and
  // yard0 -> yard3 along +ty). Cells and homes are given here as fractions (u along +tx, v along +ty) of that yard,
  // chosen by looking at each picture: homes stand at the edge nearest the feed, cells keep clear of what lies in the yard.
  const PEN_R = {
    coop: { cells: [[.38, .2, .62, .46], [.66, .16, .95, .46], [.06, .52, .45, .92], [.5, .5, .68, .92]], homes: [[.48, .1, 1], [.76, .1, 1], [.14, .56, 1], [.92, .4, -1]] },            // hay heap round the yard0 corner (to u = .3), trough behind the far edge, water dish near (.78, .78)
    pasture: { cells: [[.08, .12, .45, .45], [.5, .22, .9, .5], [.1, .56, .45, .9], [.52, .6, .9, .9]], homes: [[.78, .08, 1], [.3, .1, 1], [.12, .62, 1], [.72, .7, 1]] },              // salt lick at the yard1 corner; the homes are spread wide, a cow being a third of the yard long
    fold: { cells: [[.12, .05, .72, .24], [.12, .3, .88, .48], [.12, .54, .88, .72], [.12, .78, .88, .95]], homes: [[.5, .06, 1], [.74, .36, 1], [.32, .6, 1], [.6, .85, 1]] }           // hay basket just outside the yard1 corner
  };
  const penCache = new WeakMap();
  const penR = (type, cfg, rp) => {
    let c = penCache.get(rp); if (c !== undefined) return c;
    const y = [rp.yard0, rp.yard1, rp.yard2, rp.yard3], L = PEN_R[type];
    if (!L || !y.every(Boolean)) c = Object.assign({}, cfg, { feed: null });         // no yard recorded: the old places, still without the code-drawn feed
    else { const q = y.map(gnd), at = (u, v) => [q[0][0] + (q[1][0] - q[0][0]) * u + (q[3][0] - q[0][0]) * v, q[0][1] + (q[1][1] - q[0][1]) * u + (q[3][1] - q[0][1]) * v];
      c = Object.assign({}, cfg, { feed: null, cells: L.cells.map(k => { const a = at(k[0], k[1]), b = at(k[2], k[3]); return [a[0], a[1], b[0], b[1]]; }), homes: L.homes.map(h => { const a = at(h[0], h[1]); return [a[0], a[1], h[2]]; }) }); }
    penCache.set(rp, c); return c;
  };
  function pen(type, w, h, up, cfg, back, frontFn, extra) {
    const front = () => frontFn ? memo('front|' + type, () => K.sprite(w, h, 20, frontFn)) : null;
    def(type, 1, w, h, up, back, (g, e, t, now) => {
      const rp = rpts(type, e);
      if (rp) { if (extra) extra(g, e, t, now, 0, rp); penDyn(g, e, t, now, type, penR(type, cfg, rp), null); if (extra) extra(g, e, t, now, 1, rp); return; }   // rendered: its fences, trough and feed are in the picture
      if (extra) extra(g, e, t, now, 0); penDyn(g, e, t, now, type, cfg, front()); if (extra) extra(g, e, t, now, 1); });
  }
  // The feed in a trough that runs along +tx, drawn by dyn. f is the share of the animals that have been fed: at 0 the
  // trough is bare boards with a few last crumbs, at 1 the feed is heaped well above the rim.
  const feedFill = (x, y, w, h, z, col, col2, seed, hay) => (g, f, t) => {
    const r = K.rng(seed), e = .04, n = 5;
    if (f <= 0) { for (let i = 0; i < 4; i++) { const p = pt(x + e + r() * (w - 2 * e), y + e + r() * (h - 2 * e), z - .6); dot(g, p.x, p.y, .5, K.alpha(col2, .8)); } return; }
    K.face(g, [[x + e, y + e, z], [x + w - e, y + e, z], [x + w - e, y + h - e, z], [x + e, y + h - e, z]], K.shade(col, -.18));
    for (let i = 0; i < n; i++) {                                                    // a row of mounds, each as high as the trough is full
      const cx = x + w * (i + .5) / n + (r() - .5) * .03, p = pt(cx, y + h / 2, z), rx = w * 32 / n * .78, up = (1.2 + 4.6 * f) * (.8 + r() * .4);
      g.fillStyle = K.shade(col, -.2); g.beginPath(); g.moveTo(p.x - rx, p.y); g.quadraticCurveTo(p.x - rx * .3, p.y - up * 1.9, p.x + rx * .9, p.y + rx * .3); g.quadraticCurveTo(p.x, p.y + rx * .62, p.x - rx, p.y); g.fill();
      g.fillStyle = col; g.beginPath(); g.moveTo(p.x - rx, p.y - .2); g.quadraticCurveTo(p.x - rx * .4, p.y - up * 1.9, p.x + rx * .3, p.y - up * .3); g.quadraticCurveTo(p.x - rx * .2, p.y + rx * .3, p.x - rx, p.y - .2); g.fill();
      for (let k = 0; k < 4; k++) { const dx = (r() - .5) * rx * 1.4, dy = -r() * up * .75 + .5; if (hay) seg(g, p.x + dx, p.y + dy, p.x + dx + (r() - .5) * 4.4, p.y + dy - 1.6 - r() * 2.6 * f, k % 2 ? col2 : K.shade(col, .3), .65); else dot(g, p.x + dx, p.y + dy, .6 + r() * .4, col2); }
    }
  };

  // ---- coop: the chicken yard ------------------------------------------------------------------------------------------
  pen('coop', 3, 2, 52, {
    kind: 'chicken', t: 50, out: 'egg', speed: .5, step: 7, hop: 1.1, peck: true, markZ: 20, prod: [-.08, .26], chicks: 2,
    cells: [[1.4, .62, 2.05, 1.18], [2.1, .62, 2.74, 1.18], [1.3, 1.24, 2.02, 1.74], [2.08, 1.24, 2.74, 1.74]],
    homes: [[1.74, .6, 1], [2.26, .6, 1], [1.5, 1.2, 1], [2.52, 1.14, -1]],
    feed: feedFill(1.55, .2, .9, .2, 4.7, '#edc552', '#fff0a8', 3)
  }, g => {
    const m = .07, X = .2, Y = .2, Wd = .95, H = .82, Z0 = 6, Z = 17, FY = Y + H, FX = X + Wd, wall = W.boardYellow;
    K.ground(g, q => { yard(q, .16, .16, 2.68, 1.68, G.dirt, 11, [R.straw, '#fff0a8', G.soilLight, K.shade(G.dirt, -.2)]); K.on(q, 'T', 1.5, .44, 0, c => { c.fillStyle = K.alpha(G.soil, .35); c.beginPath(); c.ellipse(16, 5, 20, 7, 0, 0, TAU); c.fill(); }); });
    K.fence(g, m, m, 3 - m, m, { kind: 'picket' }); K.fence(g, m, m, m, 2 - m, { kind: 'picket' });
    sunflower(g, 2.62, .2, 21, 1); sunflower(g, 2.8, .26, 17, 2); sunflower(g, 1.36, .18, 19, 5);
    K.shadow(g, { x: X, y: Y, w: Wd, h: H, up: 32 });
    for (const [cx, cy] of [[X + .06, FY - .06], [FX - .06, Y + .06], [FX - .06, FY - .06]]) K.box(g, { x: cx - .04, y: cy - .04, w: .08, h: .08, up: Z0, col: W.woodDark });
    K.box(g, { x: X - .02, y: Y - .02, w: Wd + .04, h: H + .04, z: Z0 - 1.6, up: 2.2, col: T.wood, ao: false });
    K.box(g, { x: X, y: Y, w: Wd, h: H, z: Z0, up: Z, col: wall, tex: 'plank', top: false, eave: 4, ao: false });
    for (const s of [X, FX - .05]) K.wall(g, 'L', { x: s, y: FY, w: .05, z: Z0, up: Z, col: T.cream, ao: false }); for (const s of [Y, FY - .05]) K.wall(g, 'R', { x: FX, y: s, w: .05, z: Z0, up: Z, col: T.cream, ao: false });
    K.door(g, 'L', X + .3, FY, { z: Z0 + .6, w: 7, h: 9.5, arch: true, col: '#4a2f3c', frame: T.cream, knob: false, panels: false });
    K.face(g, [[X + .2, FY, Z0 + .6], [X + .4, FY, Z0 + .6], [X + .4, FY + .44, 0], [X + .2, FY + .44, 0]], W.woodPale); K.face(g, [[X + .4, FY, Z0 + .6], [X + .4, FY + .44, 0], [X + .4, FY + .44, -1.2], [X + .4, FY, Z0 - .8]], K.shade(W.woodPale, -.28));
    for (let k = 1; k < 5; k++) K.line(g, [[X + .2, FY + .44 * k / 5, (Z0 + .6) * (1 - k / 5) + .5], [X + .4, FY + .44 * k / 5, (Z0 + .6) * (1 - k / 5) + .5]], W.woodDark, 1);
    K.window(g, 'L', X + .7, FY, Z0 + 6, { w: 6.5, h: 6.5, shape: 'round', frame: T.cream });
    K.window(g, 'R', FX, Y + .2, Z0 + 5.5, { w: 5.5, h: 6, frame: T.cream, sill: false });
    K.box(g, { x: FX, y: Y + .36, w: .17, h: .4, z: Z0 + 2, up: 7, col: W.woodPale, tex: 'plank', ao: false, top: K.shade(R.terracotta, -.1) });           // nest box on the side
    K.on(g, 'R', FX + .17, Y + .56, Z0 + 2, q => { for (const dx of [-3.2, 3.2]) { q.fillStyle = '#4a2f3c'; q.beginPath(); q.arc(dx, -2.6, 2.4, PI, 0); q.rect(dx - 2.4, -2.6, 4.8, 2); q.fill(); q.fillStyle = R.straw; q.fillRect(dx - 2.4, -1.4, 4.8, 1); q.fillStyle = '#fff6e2'; q.beginPath(); q.ellipse(dx, -1.8, 1.2, 1.5, 0, 0, TAU); q.fill(); } });
    K.roofGable(g, { x: X, y: Y, w: Wd, h: H, z: Z0 + Z, rise: 13, axis: 'x', over: .1, col: R.terracotta, tex: 'shingle', wall, wallTex: 'plank', trim: T.cream });
    K.on(g, 'R', FX, Y + H / 2, Z0 + Z + 3.6, q => { q.fillStyle = K.shade(AC.poppy, -.2); q.beginPath(); q.moveTo(0, 1.6); q.bezierCurveTo(-4.4, -2, -1.6, -4.6, 0, -2); q.bezierCurveTo(1.6, -4.6, 4.4, -2, 0, 1.6); q.fill(); });
    K.box(g, { x: 1.55, y: .2, w: .9, h: .2, up: 4.6, col: W.woodPale, tex: 'siding', top: K.shade(W.woodDark, -.25), shadow: true });                          // trough
    K.cyl(g, { x: 2.68, y: .58, r: .1, up: 2.4, col: W.stoneBlue, top: G.water2, shadow: true });
    K.hay(g, .42, 1.4); K.hay(g, .74, 1.56); K.hay(g, .55, 1.47, { z: 8, s: .92 });
    K.sack(g, 1.04, 1.74, { col: '#eeddae' }); K.cyl(g, { x: .3, y: 1.74, r: .095, r2: .12, up: 4.6, col: '#c99a4e', staves: 9, hoops: [.5], hoopCol: '#a8743f', hoopW: .8, top: R.straw, shadow: true });
    for (const [dx, dy] of [[-2, -1], [1.6, -.4], [-.2, .9]]) { const p = pt(.3, 1.74, 5.4); ell(g, p.x + dx, p.y + dy, 1.5, 1.9, K.shade('#fff6e2', -.12)); ell(g, p.x + dx - .2, p.y + dy - .2, 1.2, 1.6, '#fff6e2'); }
    K.tuft(g, 1.2, 1.3); K.tuft(g, .28, 1.2, { s: .8 });
  }, g => {
    const m = .07; K.fence(g, 3 - m, m, 3 - m, 2 - m, { kind: 'picket' }); K.fence(g, m, 2 - m, 1.72, 2 - m, { kind: 'picket' }); K.fence(g, 2.36, 2 - m, 3 - m, 2 - m, { kind: 'picket' }); gate(g, 1.76, 2 - m, 2.32, 2 - m, D.teal);
  });

  // ---- pasture: the cows --------------------------------------------------------------------------------------------------
  pen('pasture', 3, 3, 54, {
    kind: 'cow', t: 100, out: 'milk', speed: .3, step: 3.4, hop: .7, markZ: 27, prod: [-.12, .4],
    cells: [[1.6, .8, 2.6, 1.45], [1.65, 1.7, 2.6, 2.55], [.85, 1.3, 1.45, 1.9], [.5, 2.25, 1.45, 2.6]],
    homes: [[2.2, .74, 1], [2.1, 1.72, 1], [1.02, 1.32, 1], [.92, 2.36, 1]],
    feed: feedFill(1.9, .2, .85, .22, 7.1, K.shade(R.straw, .04), K.shade(LF.mid, .1), 4, true)
  }, g => {
    const m = .07, X = .18, Y = .18, Wd = 1.2, H = .8, Z = 25, FY = Y + H, FX = X + Wd, wall = W.woodPale;
    K.ground(g, q => { yard(q, .14, .14, 2.72, 2.72, K.mix(G.grassLight, AC.lime, .25), 21, [G.grassDark, LF.light, AC.white, AC.sun]); K.on(q, 'T', 1.7, .4, 0, c => { c.fillStyle = K.alpha(G.dirt, .75); c.beginPath(); c.ellipse(20, 9, 24, 10, 0, 0, TAU); c.fill(); }); K.on(q, 'T', 1.9, 2.5, 0, c => { c.fillStyle = K.alpha(G.dirt, .6); c.beginPath(); c.ellipse(8, 6, 16, 9, 0, 0, TAU); c.fill(); }); K.on(q, 'T', X, FY, 0, c => { c.fillStyle = K.alpha(R.straw, .7); c.beginPath(); c.ellipse(Wd * 16, 3, Wd * 15, 5, 0, 0, TAU); c.fill(); }); });
    K.fence(g, m, m, 3 - m, m, { kind: 'rail', up: 11 }); K.fence(g, m, m, m, 3 - m, { kind: 'rail', up: 11 });
    // the shelter: a full-storey open-fronted byre under a single pitch that falls towards the yard
    K.shadow(g, { x: X, y: Y, w: Wd, h: H, up: 36 });
    K.box(g, { x: X, y: Y, w: Wd, h: H, up: Z, col: wall, tex: 'plank', top: false, eave: 7, base: { up: 3.4, col: W.woodDark, tex: 'none' } });
    K.on(g, 'L', X + Wd / 2, FY, 0, q => {                                             // the open front: a dim stall with straw on the floor, between stout posts
      const w = 33.4, h = 22; q.fillStyle = '#4a2f3c'; q.fillRect(-w / 2, -h, w, h); const gr = q.createLinearGradient(0, -h, 0, 0); gr.addColorStop(0, 'rgba(42,26,74,.62)'); gr.addColorStop(.6, 'rgba(42,26,74,.12)'); gr.addColorStop(1, 'rgba(42,26,74,0)'); q.fillStyle = gr; q.fillRect(-w / 2, -h, w, h);
      q.fillStyle = K.shade(W.wood, -.3); for (let i = 0; i < 9; i++) q.fillRect(-w / 2 + i * 3.8, -h, .7, h - 3);                                     // the boarded back wall, seen in the gloom
      q.fillStyle = K.shade(W.wood, -.22); q.fillRect(-w / 2, -11.4, w, 1.4);
      q.fillStyle = K.shade(R.straw, -.2); q.fillRect(-w / 2, -3, w, 3); q.fillStyle = R.straw; for (let i = 0; i < 17; i++) q.fillRect(-w / 2 + i * 2 + .3, -3.6 - (i * 7 % 3), 1, 2.4);
      q.fillStyle = K.shade(R.straw, -.1); q.beginPath(); q.ellipse(-8.6, -3, 6.5, 6.6, 0, PI, 0); q.fill(); q.fillStyle = K.shade(R.straw, .15); q.beginPath(); q.ellipse(-10, -3.6, 4, 4.4, 0, PI, 0); q.fill();
      q.fillStyle = T.iron; q.fillRect(9.2, -15, .8, 4); q.fillStyle = AC.glow; q.fillRect(8, -11.6, 3.2, 3.8); q.fillStyle = T.iron; q.fillRect(7.6, -12.2, 4, .9); q.fillRect(7.8, -7.8, 3.6, .8);   // a stable lantern
      for (const x of [-w / 2 - 2.4, -1.2, w / 2]) { q.fillStyle = T.cream; q.fillRect(x, -h - 2, 2.4, h + 2); q.fillStyle = K.alpha(P.dark, .22); q.fillRect(x + 1.7, -h - 2, .7, h + 2); q.fillStyle = K.shade(W.woodDark, -.1); q.fillRect(x - .3, -2.6, 3, 2.6); }
      q.strokeStyle = T.cream; q.lineWidth = 1.5; q.lineCap = 'butt'; q.beginPath(); for (const [x, s] of [[-w / 2, 1], [-1.2, -1], [1.2, 1], [w / 2, -1]]) { q.moveTo(x, -h + 6.4); q.lineTo(x + s * 5.6, -h + .4); } q.stroke();                                          // knee braces
      q.fillStyle = T.cream; q.fillRect(-w / 2 - 2.4, -h - 2.4, w + 4.8, 2.6); q.fillStyle = K.alpha(P.dark, .2); q.fillRect(-w / 2, -h + .2, w, 1);
    });
    K.window(g, 'R', FX, Y + .42, 9.6, { w: 8, h: 9, frame: T.cream, shutters: R.moss });
    const roof = K.roofShed(g, { x: X, y: Y, w: Wd, h: H, z: Z, rise: 11, axis: 'x', low: 'front', over: .1, col: R.moss, tex: 'shingle', wall, wallTex: 'plank', trim: T.cream, thick: 3.8 });
    K.on(g, 'L', X + Wd / 2, FY + .1, Z - 4.9, q => { q.strokeStyle = T.iron; q.lineWidth = 1.1; q.beginPath(); q.arc(0, -1.5, 1.5, PI * .15, PI * .85, true); q.stroke(); });   // lucky horseshoe on the fascia
    { // a louvred vent on the slope, under its own little roof, and a weathervane: they break the outline of the big roof
      const vx = X + .74, vy = Y + .4, ch = K.chimney(g, { x: vx, y: vy, w: .26, roof, up: 6.5, col: T.cream, tex: 'none', cap: false, pot: false });
      K.on(g, 'L', vx, vy + .13, ch.z - 5.6, q => { q.fillStyle = K.shade(R.moss, -.45); q.fillRect(-2.8, -.2, 5.6, 4.4); q.fillStyle = K.alpha(P.light, .5); for (let k = 0; k < 3; k++) q.fillRect(-2.8, .3 + k * 1.5, 5.6, .6); });
      K.on(g, 'R', vx + .13, vy, ch.z - 5.6, q => { q.fillStyle = K.shade(R.moss, -.55); q.fillRect(-2.8, -.2, 5.6, 4.4); q.fillStyle = K.alpha(P.light, .3); for (let k = 0; k < 3; k++) q.fillRect(-2.8, .3 + k * 1.5, 5.6, .6); });
      K.roofGable(g, { x: vx - .15, y: vy - .15, w: .3, h: .3, z: ch.z, rise: 5.5, axis: 'x', over: .04, col: K.shade(R.moss, -.18), tex: 'none', wall: T.cream, trim: T.cream, thick: 1.3 });
      const vz = ch.z + 5.5; K.line(g, [[vx, vy, vz - 1], [vx, vy, vz + 9]], T.iron, 1.1); K.line(g, [[vx - .17, vy + .06, vz + 6.4], [vx + .17, vy - .06, vz + 6.4]], T.iron, 1.2);
      K.face(g, [[vx + .24, vy - .085, vz + 6.4], [vx + .13, vy - .045, vz + 8.6], [vx + .13, vy - .045, vz + 4.2]], T.gold); K.face(g, [[vx - .1, vy + .035, vz + 6.4], [vx - .2, vy + .07, vz + 9], [vx - .2, vy + .07, vz + 3.8]], AC.poppy); K.ball(g, vx, vy, vz + 9.6, 1.3, T.gold);
    }
    K.hay(g, 1.6, .36); K.hay(g, 1.62, .62); K.hay(g, 1.6, .47, { z: 8, s: .95 });
    K.box(g, { x: 1.9, y: .2, w: .85, h: .22, z: 2.4, up: 4.6, col: W.wood, tex: 'plank', top: K.shade(W.woodDark, -.28), ao: false, shadow: true });           // manger on legs
    for (const dx of [.03, .76]) K.box(g, { x: 1.9 + dx, y: .36, w: .06, h: .06, up: 2.4, col: W.woodDark });
    K.shadow(g, { x: .2, y: 1.34, w: .28, h: .82, up: 6 });
    K.box(g, { x: .2, y: 1.34, w: .28, h: .82, up: 6, col: W.stoneBlue, tex: 'stone', top: K.shade(W.stoneBlue, .1) });                                          // stone water trough
    K.face(g, [[.24, 1.38, 5.2], [.44, 1.38, 5.2], [.44, 2.12, 5.2], [.24, 2.12, 5.2]], G.water2);
    boulder(g, .34, 2.74, 5.5, true); K.flowers(g, .5, 1.12, { n: 5, r: .14, cols: [AC.white, AC.sun] }); K.flowers(g, 1.45, 2.78, { n: 5, r: .14, cols: [AC.pink, AC.white] }); K.flowers(g, 2.78, 1.6, { n: 4, r: .1, cols: [AC.sun, AC.violet] });
    for (const [x, y] of [[1.2, 1.15], [2.7, .95], [.72, 2.1], [1.52, 2.1], [2.74, 2.2], [1.5, 1.55]]) K.tuft(g, x, y, { col: LF.dark, s: 1.1 });
  }, g => {
    const m = .07; K.fence(g, 3 - m, m, 3 - m, 3 - m, { kind: 'rail', up: 11 }); K.fence(g, m, 3 - m, 1.5, 3 - m, { kind: 'rail', up: 11 }); K.fence(g, 2.3, 3 - m, 3 - m, 3 - m, { kind: 'rail', up: 11 }); gate(g, 1.54, 3 - m, 2.26, 3 - m, W.boardWhite);
    K.milkCan(g, 2.74, 2.7); K.milkCan(g, 2.56, 2.78, { s: .9 });
  }, (g, e, t, now, after, rp) => { if (after) return;
    if (rp) { const w = rp.trough; if (w) for (let i = 0; i < 3; i++) { const u = (t * .22 + i * .37) % 1, s = -7 + 14 * u, x = w.x + s, y = w.y - s / 2 + .5 * Math.sin(i * 2.1); seg(g, x - 2, y - 1, x + 2, y + 1, K.alpha(G.foam, .75 * Math.sin(u * PI)), .8); } return; }   // ripples along the rendered water trough (it runs along ty; `trough` is the middle of its water)
    for (let i = 0; i < 3; i++) { const u = (t * .22 + i * .37) % 1, a = pt(.3 + .08 * Math.sin(i * 2.1), 1.42 + u * .64, 5.4); seg(g, a.x - 2.2, a.y, a.x + 2.2, a.y + .2, K.alpha(G.foam, .75 * Math.sin(u * PI)), .8); } });

  // ---- fold: the sheep ------------------------------------------------------------------------------------------------------
  pen('fold', 3, 3, 50, {
    kind: 'sheep', t: 150, out: 'wool', speed: .34, step: 4.4, hop: .8, markZ: 21, prod: [-.1, .34],
    cells: [[1.55, .75, 2.62, 1.4], [1.6, 1.6, 2.62, 2.5], [.5, 1.35, 1.42, 1.95], [.45, 2.15, 1.45, 2.6]],
    homes: [[2.22, .68, 1], [2.06, 1.64, 1], [1.0, 1.38, 1], [.9, 2.3, 1]],
    feed: (g, f, t) => { if (f > 0) hayHeap(g, 2.32, .42, 6.5 + 5 * f, 1.6 + 5 * f, 8, 3); }                      // the heap in the hay rack is as big as the flock is fed
  }, g => {
    const m = .07, X = .3, Y = .3, Wd = 1.0, H = .8, Z = 15, FY = Y + H, FX = X + Wd, wall = W.stoneWarm;
    K.ground(g, q => { yard(q, .16, .16, 2.7, 2.7, K.mix(G.grass, LF.mid, .5), 31, [LF.light, G.grassLight, AC.white, LF.dark]); K.on(q, 'T', 1.75, .42, 0, c => { c.fillStyle = K.alpha(G.dirt, .7); c.beginPath(); c.ellipse(18, 9, 24, 10, 0, 0, TAU); c.fill(); }); K.on(q, 'T', .8, 1.1, 0, c => { c.fillStyle = K.alpha(G.dirt, .6); c.beginPath(); c.ellipse(4, 8, 13, 9, 0, 0, TAU); c.fill(); }); });
    K.lowWall(g, .06, .13, 2.94, .13, { up: 9, col: W.stone, seed: 3 }); K.lowWall(g, .13, .06, .13, 2.94, { up: 9, col: W.stone, seed: 4 });
    K.vine(g, 'L', 2.2, .21, 0, { w: 16, h: 9, col: LF.mid }); K.vine(g, 'R', .21, 2.2, 0, { w: 14, h: 9, col: LF.dark, flower: AC.white });
    K.shadow(g, { x: X, y: Y, w: Wd, h: H, up: 30, peak: 12 });
    K.box(g, { x: X, y: Y, w: Wd, h: H, up: Z, col: wall, tex: 'stone', top: false, eave: 5 });
    K.door(g, 'L', X + .5, FY, { w: 13, h: 12.5, arch: true, col: '#4a2f3c', frame: W.stone, knob: false, panels: false, stepCol: R.straw });
    K.on(g, 'L', X + .5, FY, 0, q => { q.fillStyle = R.straw; q.beginPath(); q.ellipse(0, 0, 6, 2.6, 0, PI, 0); q.fill(); q.fillStyle = K.shade(R.straw, .2); for (let i = 0; i < 6; i++) q.fillRect(-5 + i * 2, -2.6 + (i % 2), .8, 2); });
    K.window(g, 'R', FX, Y + .4, 5, { w: 6, h: 6, frame: W.stone, sill: false });
    K.roofGable(g, { x: X, y: Y, w: Wd, h: H, z: Z, rise: 16, axis: 'x', over: .16, col: R.straw, tex: 'thatch', wall, wallTex: 'stone', trim: K.shade(R.straw, -.3), thick: 3.4 });
    K.box(g, { x: 1.92, y: .28, w: .82, h: .26, up: 5, col: W.woodDark, tex: 'plank', top: K.shade(W.woodDark, -.3), shadow: true });                            // hay rack
    for (const dx of [0, .2, .4, .6, .8]) K.line(g, [[1.93 + dx, .54, 5], [1.93 + dx, .54, 9]], W.wood, 1.1); K.line(g, [[1.92, .54, 9], [2.74, .54, 9]], W.wood, 1.3);
    bucket(g, 1.52, .5); boulder(g, 2.72, 1.5, 4.6, false); boulder(g, .36, 2.72, 6, true); boulder(g, .56, 2.82, 3.4, false);
    K.flowers(g, .44, 1.2, { n: 5, r: .12, cols: [AC.white, AC.pink] }); K.flowers(g, 1.5, 2.76, { n: 6, r: .16, cols: [AC.violet, AC.white] }); K.flowers(g, 2.76, 2.1, { n: 4, r: .1, cols: [AC.sun, AC.white] });
    for (const [x, y] of [[1.3, 1.2], [2.7, 1.0], [.7, 2.05], [1.52, 2.05], [1.5, 1.5]]) K.tuft(g, x, y, { col: LF.deep, s: 1.1 });
  }, g => {
    const m = .07, o = { kind: 'rail', up: 10, col: W.woodPale }; K.fence(g, 3 - m, .1, 3 - m, 3 - m, o); K.fence(g, .1, 3 - m, 1.5, 3 - m, o); K.fence(g, 2.3, 3 - m, 3 - m, 3 - m, o); gate(g, 1.54, 3 - m, 2.26, 3 - m, AC.sky);
    woolBale(g, 2.7, 2.68, { seed: 2 }); woolBale(g, 2.46, 2.78, { s: .9, seed: 3, tie: AC.sky });
  });

  // ---- apiary: the bee yard -------------------------------------------------------------------------------------------------
  const HIVES = [[.5, .56, W.butter, R.terracotta, 3], [1.22, .5, W.sky, R.sky, 2], [.84, 1.26, W.pink, R.plum, 3]];
  const hive = (g, tx, ty, col, lid, n) => {
    const s = .3, x = tx - s / 2, y = ty - s / 2, top = 3.4 + n * 6.4; K.shadow(g, { x, y, w: s, h: s, up: top + 6 });
    K.box(g, { x: x + .03, y: y + .03, w: s - .06, h: s - .06, up: 3.4, col: W.woodDark });
    for (let k = 0; k < n; k++) { K.box(g, { x, y, w: s, h: s, z: 3.4 + k * 6.4, up: 6.4, col: k % 2 ? K.shade(col, .14) : col, tex: 'siding', board: 3.2, ao: false, top: false, seed: k + 2 }); K.line(g, [[x, y + s, 3.4 + k * 6.4], [x + s, y + s, 3.4 + k * 6.4], [x + s, y, 3.4 + k * 6.4]], K.alpha(P.dark, .28), .7); }
    K.box(g, { x: tx - .09, y: y + s, w: .18, h: .06, z: 3.2, up: 1, col: W.woodPale, ao: false });
    K.on(g, 'L', tx, y + s, 4.4, q => { q.fillStyle = '#3b2330'; K.rr(q, -2.8, -2.1, 5.6, 2.1, 1); q.fill(); });
    K.on(g, 'R', x + s, ty, 3.4 + (n - 1) * 6.4 + 2.2, q => { q.fillStyle = K.alpha(P.dark, .4); K.rr(q, -2, -1.4, 4, 1.4, .7); q.fill(); });
    K.box(g, { x: x - .035, y: y - .035, w: s + .07, h: s + .07, z: top, up: 1.8, col: T.cream, ao: false });
    K.roofGable(g, { x: x - .035, y: y - .035, w: s + .07, h: s + .07, z: top + 1.8, rise: 4.6, axis: 'x', over: .02, col: lid, tex: 'none', wall: T.cream, trim: T.cream, thick: 1.2 });
  };
  const bee = (g, x, y, dir, t, k) => {
    // a plump yellow body with one dark stripe and a dark head, and a pale wing that flicks open and shut: no dark rim, so it reads as a bee and not a beetle
    const fl = Math.sin(t * 46 + k * 3) > 0; g.fillStyle = 'rgba(244,251,255,' + (fl ? .95 : .6) + ')'; g.beginPath(); g.ellipse(x - dir * .5, y - 1.9, fl ? 1.9 : 1.6, fl ? 1.5 : .55, (fl ? -.9 : -.3) * dir, 0, TAU); g.fill();
    ell(g, x - dir * .1, y + .2, 2.4, 1.75, K.shade(AC.sun, -.26)); ell(g, x - dir * .2, y - .1, 2.2, 1.55, AC.sun); ell(g, x - dir * .7, y - .6, 1, .55, '#fff3a8');
    g.fillStyle = '#4a2f3c'; g.fillRect(x - .5 + dir * .1, y - 1.55, 1, 3); dot(g, x + dir * 2, y - .1, 1, '#4a2f3c');
  };
  def('apiary', 1, 2, 2, 46, g => {
    const m = .07;
    K.ground(g, q => { yard(q, .14, .14, 1.72, 1.72, K.mix(G.grassLight, AC.lime, .3), 41, [LF.light, AC.white, AC.sun, AC.pink, AC.violet]); for (const [x, y] of [[1.05, 1.6], [1.25, 1.42], [1.42, 1.22], [1.62, 1.08]]) K.on(q, 'T', x, y, 0, c => { c.fillStyle = G.pavement; c.beginPath(); c.ellipse(0, 0, 4.6, 3.6, .4, 0, TAU); c.fill(); c.fillStyle = K.alpha(G.pavementEdge, .8); c.beginPath(); c.ellipse(.8, .8, 3, 2, .4, 0, TAU); c.fill(); }); });
    K.fence(g, m, m, 2 - m, m, { kind: 'picket' }); K.fence(g, m, m, m, 2 - m, { kind: 'picket' });
    sunflower(g, .22, .24, 24, 7); sunflower(g, .86, .2, 26, 8); sunflower(g, 1.56, .22, 22, 9); sunflower(g, 1.8, .3, 18, 4);
    K.bush(g, .22, .95, { r: 6, col: LF.mid, flower: AC.pink });
    // lavender along the far right, flowers everywhere, three hives, a straw skep on a stump and a table of honey for sale
    for (let i = 0; i < 6; i++) { const tx = 1.62 + (i % 2) * .16, ty = .5 + i * .1, p = pt(tx, ty, 0); for (let k = -2; k <= 2; k++) { bend(g, p.x, p.y, p.x + k * 1.2, p.y - 5, p.x + k * 2.2, p.y - 9, LF.dark, .8); ell(g, p.x + k * 2.2, p.y - 9.6, 1, 2.2, k % 2 ? AC.violet : K.shade(AC.violet, .2), k * .2); } }
    const order = HIVES.slice().sort((a, b) => a[0] + a[1] - b[0] - b[1]);
    hive(g, order[0][0], order[0][1], order[0][2], order[0][3], order[0][4]); hive(g, order[1][0], order[1][1], order[1][2], order[1][3], order[1][4]);
    K.flowers(g, .3, 1.5, { n: 8, r: .2, cols: [AC.pink, AC.white, AC.violet] }); K.flowers(g, 1.2, 1.02, { n: 5, r: .12, cols: [AC.sun, AC.white] });
    hive(g, order[2][0], order[2][1], order[2][2], order[2][3], order[2][4]);
    K.cyl(g, { x: 1.74, y: 1.42, r: .11, up: 5, col: LF.trunk, top: K.shade(W.woodPale, .1), staves: 6, shadow: true });                                       // stump
    K.roofDome(g, { x: 1.74, y: 1.42, r: .1, z: 5, rise: 9, col: R.straw, ribs: 0 }); for (const z of [7, 9.4, 11.6]) { const p = pt(1.74, 1.42, z), rx = (.1 - (z - 5) * .006) * K.RX; g.strokeStyle = K.shade(R.straw, -.3); g.lineWidth = .7; g.beginPath(); g.ellipse(p.x, p.y, rx, rx / 2, 0, 0, PI); g.stroke(); } { const p = pt(1.74, 1.52, 6.4); dot(g, p.x, p.y, 1.1, '#3b2330'); }
    K.box(g, { x: 1.2, y: 1.66, w: .5, h: .22, z: 6, up: 1.6, col: W.woodPale, tex: 'siding', ao: false, shadow: true }); for (const [dx, dy] of [[.02, .16], [.43, .16], [.43, 0]]) K.box(g, { x: 1.2 + dx, y: 1.66 + dy, w: .05, h: .05, up: 6, col: W.woodDark });
    for (const [dx, c] of [[.08, '#f6a51e'], [.2, '#ffbe3b'], [.32, '#f6a51e'], [.43, '#e98a12']]) { K.cyl(g, { x: 1.2 + dx, y: 1.77, r: .04, z: 7.6, up: 4, col: c, top: T.cream, ao: false }); }
    K.signPost(g, 1.84, 1.84, { up: 15, w: 13, h: 8, col: AC.sun, draw: q => { q.fillStyle = '#3a2430'; q.beginPath(); q.ellipse(0, .4, 3, 2.1, 0, 0, TAU); q.fill(); q.fillStyle = AC.orange; q.fillRect(-1.3, -1.6, 1, 4); q.fillRect(.5, -1.6, 1, 4); q.fillStyle = '#ffffff'; q.beginPath(); q.ellipse(-.8, -2.4, 1.6, 1, -.4, 0, TAU); q.ellipse(1.2, -2.4, 1.6, 1, .4, 0, TAU); q.fill(); } });
    K.flowers(g, .62, 1.82, { n: 6, r: .16, cols: [AC.sun, AC.pink, AC.white] }); K.tuft(g, 1.5, .92); K.tuft(g, .2, 1.84);
  }, (g, e, t, now) => {
    const d = DATA_B.apiary || {}, T = (d.t || 300) * 1000, an = e.a || [], id = idOf(e);
    // rendered: hive0..hive2 are the flight holes of its three hives (about 20 px tall); the jar of honey stands on free grass
    // beside each (offsets in map px, chosen by looking at the picture: clear of the shelter post, the bird bath and the skep)
    const rp = rpts('apiary', e), HV = rp ? [[9, 6], [1.3, 7.5], [13.6, 6]].map((o, i) => { const p = rp['hive' + i]; if (!p) return null; const q = gnd(p), j = gnd({ x: p.x + o[0], y: p.y + o[1] }); return [q[0], q[1], j[0] - q[0], j[1] - q[1]]; }) : HIVES;
    for (let i = 0; i < Math.min(an.length, HV.length); i++) {
      const h = HV[i]; if (!h) continue;
      const a = an[i], rdy = a && a.t0 && now >= a.t0 + T, top = rp ? [22, 15, 19][i] : 3.4 + h[4] * 6.4 + 6, jx = rp ? h[2] : .26, jy = rp ? h[3] : .14;
      if (rdy) { const b = Math.sin(t * 3 + i * 2), p = pt(h[0] + jx, h[1] + jy, 12), u = (t * .8 + i * .37) % 1; put(g, productSpr('honey'), h[0] + jx, h[1] + jy, 1 + b); twinkle(g, p.x + 3 * Math.cos(i * 2 + Math.floor(t * .8 + i * .37)), p.y - 1, 2 + 2 * Math.sin(u * PI), Math.sin(u * PI)); }
      for (let j = 0; j < 6; j++) {                                                    // busy bees loop round their hive; when the honey is ready they hang lazily over it
        const sp = rdy ? .7 : 2.1, ph = t * sp * (1 + j * .13) + j * 2.3 + i * 1.7 + id, far = j % 3 === 2 && !rdy;
        const bx = h[0] + (far ? .1 + .5 * Math.sin(ph * .31 + i) : 0) + Math.cos(ph) * (far ? .16 : .26) * (1 + .3 * Math.sin(ph * .37)), by = h[1] + (far ? .5 + .2 * Math.cos(ph * .23) : .06) + Math.sin(ph * 1.31) * .2, z = (far ? 8 : top * .6) + 7 * Math.sin(ph * .9 + j);
        const p = pt(bx, by, z), s = pt(bx, by, 0); ell(g, s.x, s.y, 1.1, .5, 'rgba(29,35,64,.16)'); bee(g, p.x, p.y, -Math.sin(ph) + Math.cos(ph * 1.31) * .8 > 0 ? -1 : 1, t, j + i * 4);
      }
    }
  });

  // ===================================================================================================================
  // WORKSHOPS. Each shows what it makes. While e.q is not empty dyn lights the windows (plain daylight glass in the
  // sprite), thickens the smoke into a full plume and runs the shop's own machine: the bakery's oven fire and sparks,
  // the mill's sails at speed and meal dust, the dairy's bottling belt, churn and tank gauge, the diner's chasing sign
  // bulbs and tossed pancake, the weaver's shuttle, heddles and spinning wheel. Idle, each keeps one slow movement.
  // ===================================================================================================================
  // goods drawn in wall space (y up is negative) for windows and signs
  const loaf = (q, x, y, s, c) => { c = c || '#d9943f'; q.fillStyle = K.shade(c, -.24); q.beginPath(); q.ellipse(x, y, 3.3 * s, 2.7 * s, 0, PI, 0); q.fill(); q.fillStyle = c; q.beginPath(); q.ellipse(x - .3 * s, y, 2.9 * s, 2.3 * s, 0, PI, 0); q.fill(); q.strokeStyle = '#f8d99a'; q.lineWidth = .6 * s; q.lineCap = 'round'; for (const k of [-1.3, 0, 1.3]) { q.beginPath(); q.moveTo(x + k * s - .5 * s, y - 1.7 * s); q.lineTo(x + k * s + .4 * s, y - .8 * s); q.stroke(); } };
  const bottle = (q, x, y, s) => { q.fillStyle = '#fffdf5'; K.rr(q, x - 1.5 * s, y - 5 * s, 3 * s, 5 * s, .8 * s); q.fill(); q.fillRect(x - .8 * s, y - 6.8 * s, 1.6 * s, 2.2 * s); q.fillStyle = AC.sky; q.fillRect(x - 1 * s, y - 7.5 * s, 2 * s, 1 * s); q.fillStyle = K.alpha(AC.sky, .7); q.fillRect(x - 1.5 * s, y - 3.4 * s, 3 * s, 1.2 * s); };
  // goods standing on the ground or on a table (tile coordinates)
  const bread = (g, tx, ty, z, c, s) => { const p = pt(tx, ty, z); s = s || 1; c = c || '#d9943f'; ell(g, p.x, p.y - 1.6 * s, 3.6 * s, 2.3 * s, K.shade(c, -.24)); ell(g, p.x - .3, p.y - 2 * s, 3.2 * s, 1.9 * s, c); for (const k of [-1.4, 0, 1.4]) seg(g, p.x + k * s - .5, p.y - 2.9 * s, p.x + k * s + .4, p.y - 1.5 * s, '#f8d99a', .6); };
  const cheese = (g, tx, ty, z, r, c) => { c = c || '#ffc93c'; K.cyl(g, { x: tx, y: ty, r, z, up: 3.8, col: c, top: K.shade(c, .3), ao: false }); const p = pt(tx, ty, z + 3.8); g.fillStyle = K.shade(c, -.2); g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(p.x + r * K.RX * .9, p.y + r * K.RX * .2); g.lineTo(p.x + r * K.RX * .5, p.y + r * K.RX * .42); g.fill(); dot(g, p.x - r * 14, p.y - .4, .7, K.shade(c, -.14)); };
  const table = (g, tx, ty, r, col) => { K.shadowRound(g, tx, ty, r, 6); K.cyl(g, { x: tx, y: ty, r: .03, up: 7, col: T.iron, top: false }); K.cyl(g, { x: tx, y: ty, r, z: 7, up: 1.4, col: col || T.cream, ao: false }); };
  const stool = (g, tx, ty, col) => { K.cyl(g, { x: tx, y: ty, r: .02, up: 4, col: T.iron, top: false, shadow: true }); K.cyl(g, { x: tx, y: ty, r: .065, z: 4, up: 1.6, col: col || AC.poppy, ao: false }); };
  const band = (g, X, Y, Wd, H, z, up, col) => { K.wall(g, 'L', { x: X, y: Y + H, w: Wd, z, up, col, ao: false }); K.wall(g, 'R', { x: X + Wd, y: Y, w: H, z, up, col, ao: false }); };
  const corners = (g, X, Y, Wd, H, Z, col, z0) => { for (const s of [X, X + Wd - .06]) K.wall(g, 'L', { x: s, y: Y + H, w: .06, z: z0 || 0, up: Z - (z0 || 0), col, ao: !z0 }); for (const s of [Y, Y + H - .06]) K.wall(g, 'R', { x: X + Wd, y: s, w: .06, z: z0 || 0, up: Z - (z0 || 0), col, ao: !z0 }); };
  // Chimney smoke as one continuous plume. Many puffs, each overlapping the next, are born small at the pot, swell as
  // they rise and lean down-wind; every puff keeps its own size and wobble for its whole life (hash of its number), so
  // the plume is lumpy like real smoke and never a string of equal beads. All the puffs are filled together as ONE
  // shape, white at the 60 % the style sheet allows and thinning to nothing at the top, so no puff shows as a
  // separate ring; a second, smaller pass gives the plume a denser white core.
  const plume = (g, tx, ty, z, t, o) => {
    o = o || {}; const n = o.n || 10, p = pt(tx, ty, z), rise = o.rise || 30, drift = o.drift == null ? 12 : o.drift, r0 = o.r || 3.4, a0 = o.a == null ? .6 : o.a, c = o.col || '#ffffff';
    const u = t * (o.speed || .3) * n, k0 = Math.floor(u), fr = u - k0;
    for (let pass = 0; pass < 2; pass++) {
      const k = pass ? .58 : 1, gr = g.createLinearGradient(0, p.y, 0, p.y - rise * (pass ? .8 : 1.06)); gr.addColorStop(0, K.alpha(c, a0 * (pass ? .5 : .8))); gr.addColorStop(.3, K.alpha(c, a0 * (pass ? .42 : .86))); gr.addColorStop(.72, K.alpha(c, a0 * (pass ? .12 : .4))); gr.addColorStop(1, K.alpha(c, 0));
      g.fillStyle = gr; g.beginPath();
      for (let j = 0; j < n; j++) {
        const f = (j + fr) / n, id = k0 - j, h1 = hash(id, 77), h2 = hash(id, 91), r = r0 * (.4 + f * 1.3) * (.72 + h1 * .56) * Math.min(1, f * 6 + .35) * Math.min(1, (1 - f) * 4 + .25) * k;
        const x = p.x + f * f * drift + Math.sin(f * 5 + id * 1.9) * 2.4 * f, y = p.y - f * rise - r * .3, x2 = x + r * (h2 - .35) * 1.2, y2 = y - r * (.3 + h1 * .4), r2 = r * (.6 + h2 * .25);
        g.moveTo(x + r, y); g.arc(x, y, r, 0, TAU); g.moveTo(x2 + r2, y2); g.arc(x2, y2, r2, 0, TAU);
      }
      g.fill();
    }
  };
  const smokeAt = (g, p, t, on, o) => { if (p) { const q = gnd(p); smokeOf(g, { smoke: [q[0], q[1], 0] }, t, on, o); } };   // the same plume from a recorded point of a rendered sprite
  const smokeOf = (g, m, t, on, o) => { if (!m.smoke) return; if (on) plume(g, m.smoke[0], m.smoke[1], m.smoke[2], t, Object.assign({ n: 11, r: 3.5, rise: 34, drift: 14, speed: .3 }, o)); else plume(g, m.smoke[0], m.smoke[1], m.smoke[2], t, { n: 7, r: 1.7, rise: 16, drift: 5, speed: .14, a: .42 }); };

  // ---- bakery ---------------------------------------------------------------------------------------------------------------
  def('bakery', 1, 3, 2, 90, (g, v, m) => {
    const X = .16, Y = .14, Wd = 2.46, H = 1.36, Z = 36, FY = Y + H, FX = X + Wd, wall = W.cream;
    K.ground(g, q => K.top(q, { x: .04, y: FY, w: 2.92, h: 1.96 - FY, col: G.pavement, tex: 'stone', raw: true, rim: false }));
    K.shadow(g, { x: X, y: Y, w: Wd, h: H, up: 44, peak: 14 });
    K.fence(g, .05, .16, .05, 1.5, { kind: 'picket' }); K.bush(g, .1, 1.16, { r: 7, flower: AC.white });
    K.box(g, { x: X, y: Y, w: Wd, h: H, up: Z, col: wall, tex: 'plaster', patch: true, top: false, base: { up: 8, col: W.brick, tex: 'brick' }, eave: 6 });
    // left wall: the shop front
    K.door(g, 'L', X + .4, FY, { w: 12, h: 20, col: D.blue, glass: true, steps: 1, mat: AC.poppy });
    K.window(g, 'L', X + 1.52, FY, 7, { w: 44, h: 15.5, mull: [2, 0], frame: T.cream });
    K.on(g, 'L', X + 1.52, FY, 7, q => {                                             // loaves on show
      q.fillStyle = K.alpha(T.wood, .9); q.fillRect(-22, -8, 44, 1); const cs = ['#d9943f', '#c9803a', '#e6a94e', '#b86c2e'];
      for (let i = 0; i < 6; i++) loaf(q, -18 + i * 7.2, -8, .86, cs[i % 4]);
      for (let i = 0; i < 4; i++) loaf(q, -16 + i * 8, 0, 1.12, cs[(i + 1) % 4]);
      q.strokeStyle = '#e0a04e'; q.lineWidth = 1.7; q.lineCap = 'round'; for (const dx of [13.5, 16, 18.6]) { q.beginPath(); q.moveTo(dx, -.5); q.lineTo(dx + (dx - 16) * .3, -6.6); q.stroke(); } q.fillStyle = '#c99a4e'; q.fillRect(12, -3, 8.4, 3);
    });
    K.awning(g, 'L', X + 1.52, FY, Z - 5.5, { w: 52, out: .2, drop: 3.4, valance: 3, col: AC.orange, col2: AC.white });
    K.wallLamp(g, 'L', X + .78, FY, 21);
    // right wall
    K.window(g, 'R', FX, Y + .96, 11, { w: 11, h: 13, shutters: D.blue, box: true });
    const roof = K.roofGable(g, { x: X, y: Y, w: Wd, h: H, z: Z, rise: 25, axis: 'x', col: R.poppy, tex: 'tile', wall: K.shade(wall, .16), wallTex: 'plaster', trim: T.cream });
    K.on(g, 'R', FX, Y + H / 2, Z, q => {                                            // the gable: pale plaster between a few slim timbers (a tie beam, two studs and a king post)
      const bm = K.shade(T.wood, -.1), hw = H * 16, ht = x => 25 * (1 - Math.abs(x) / hw); q.fillStyle = bm;
      q.fillRect(-hw, -1.8, hw * 2, 1.8); for (const x of [-11.4, 11.4]) q.fillRect(x - .9, -ht(x), 1.8, ht(x)); q.fillRect(-.9, -25, 1.8, 11);
      q.fillStyle = K.alpha(P.light, .3); for (const x of [-11.4, 11.4]) q.fillRect(x - .9, -ht(x), .6, ht(x));
    });
    K.sign(g, 'R', FX, Y + H / 2 + .16, Z + 2.6, { w: 11, h: 11, shape: 'round', col: AC.sun, frame: T.wood, draw: q => loaf(q, 0, 2.4, 1.05) });
    K.sign(g, 'L', X + 1.52, FY + .1, Z - 3.2, { w: 50, h: 9.4, text: 'BAKERY', col: R.poppy, ink: T.cream, frame: T.gold, size: 7 });   // fascia board standing on the eave
    K.dormer(g, roof, { side: 'L', x: X + .62, y: FY - .2, w: .46, up: 9, rise: 6, col: wall, roofCol: K.shade(R.poppy, -.08) });
    K.dormer(g, roof, { side: 'L', x: X + 1.84, y: FY - .2, w: .46, up: 9, rise: 6, col: wall, roofCol: K.shade(R.poppy, -.08) });
    // the slim brick oven stack at the back corner of the gable end, with its fire door, and a small pile of logs beside it
    const SW = .2, SD = .3, sy0 = Y + .04, cy = sy0 + SD / 2, top = Z + 34;
    K.shadow(g, { x: FX, y: sy0, w: SW, h: SD, up: 60 });
    K.box(g, { x: FX, y: sy0, w: SW, h: SD, up: top, col: W.brick, tex: 'brick', top: false, base: { up: 4, col: W.stone } });
    K.box(g, { x: FX - .025, y: sy0 - .025, w: SW + .05, h: SD + .05, z: Z - 9, up: 2, col: T.stone, ao: false });
    K.box(g, { x: FX - .03, y: sy0 - .03, w: SW + .06, h: SD + .06, z: top, up: 2.6, col: T.stone, ao: false }); K.cyl(g, { x: FX + SW / 2, y: cy, r: .065, z: top + 2.6, up: 4.4, col: R.terracotta, top: '#4a2b22' });
    K.door(g, 'R', FX + SW, cy, { z: 5, w: 6.4, h: 7.4, arch: true, col: T.iron, frame: T.stone, knob: false, panels: false });
    K.on(g, 'R', FX + SW, cy, 5, q => { q.fillStyle = AC.orange; q.fillRect(-2, -3.2, 4, 1.1); q.fillStyle = AC.sun; q.fillRect(-1.2, -3, 2.4, .7); });
    m.smoke = [FX + SW / 2, cy, top + 8]; m.oven = [FX + SW, cy, 5]; m.win = [['R', FX, Y + .96, 11, 11, 13, .8], ['L', X + 1.52, FY, 7, 44, 15.5, .42]];
    K.box(g, { x: FX + .03, y: Y + .4, w: .16, h: .3, up: 7, col: W.wood, tex: 'log', shadow: true }); K.on(g, 'R', FX + .19, Y + .55, 0, q => { for (let r = 0; r < 2; r++) for (let i = 0; i < 3 - (r & 1); i++) { const x = -3.2 + i * 3.2 + (r & 1) * 1.6, y = -1.7 - r * 3; q.fillStyle = K.shade(W.woodPale, -.2); q.beginPath(); q.arc(x, y, 1.6, 0, TAU); q.fill(); q.fillStyle = K.shade(W.woodPale, .05); q.beginPath(); q.arc(x, y, 1, 0, TAU); q.fill(); } });
    K.bush(g, FX + .14, Y + 1.3, { r: 5.5, flower: AC.pink });
    // props on the pavement; the way to the door (step and mat) is kept clear
    const BX = 1.3;
    K.sack(g, .14, 1.74, { col: '#f4ead0' }); K.sack(g, .26, 1.88, { col: '#eeddae', s: .92 });
    K.box(g, { x: BX, y: 1.66, w: .7, h: .25, z: 5, up: 3, col: W.woodPale, tex: 'siding', ao: false, shadow: true });                                       // the bread barrow
    for (const dx of [.14, .56]) K.on(g, 'L', BX + dx, 1.915, 0, q => { q.fillStyle = W.woodDark; q.beginPath(); q.arc(0, -4, 4, 0, TAU); q.fill(); q.fillStyle = W.woodPale; q.beginPath(); q.arc(0, -4, 2.6, 0, TAU); q.fill(); q.fillStyle = W.woodDark; q.fillRect(-.5, -6.6, 1, 5.2); q.fillRect(-2.6, -4.5, 5.2, 1); });
    K.line(g, [[BX + .7, 1.7, 7.4], [BX + .88, 1.7, 9.4]], W.woodDark, 1.4); K.line(g, [[BX + .7, 1.88, 7.4], [BX + .88, 1.88, 9.4]], W.woodDark, 1.4);
    for (const [dx, dy, c] of [[.12, .08, '#d9943f'], [.34, .08, '#c9803a'], [.56, .08, '#e6a94e'], [.22, .19, '#e6a94e'], [.46, .19, '#d9943f']]) bread(g, BX + dx, 1.66 + dy, 8.4, c);
    K.cyl(g, { x: 2.3, y: 1.74, r: .09, r2: .11, up: 7, col: '#c99a4e', staves: 9, hoops: [.5], hoopCol: '#a8743f', hoopW: .8, top: '#8a6a34', shadow: true });
    for (const [dx, a] of [[-2.4, -.25], [.2, .05], [2.6, .3]]) { const p = pt(2.3, 1.74, 6); seg(g, p.x + dx, p.y, p.x + dx + a * 9, p.y - 10, K.shade('#e0a04e', -.2), 2.3); seg(g, p.x + dx - .3, p.y, p.x + dx + a * 9 - .3, p.y - 10, '#e9b260', 1.3); }
    K.barrel(g, 2.56, 1.68); K.pot(g, 2.8, 1.84, { flower: AC.poppy }); K.pot(g, 1.06, 1.6, { plant: 'topiary', s: .9 });
    K.signPost(g, 2.62, 1.9, { text: 'FRESH', w: 19, h: 7, col: AC.sun });
  }, (g, e, t, now, m) => {
    const on = working(e), rp = rpts('bakery', e);
    if (rp) {
      // Rendered: smoke from the pot of the brick stack (`smoke`). Its shop window and dormer are lit in the picture, so
      // no glow is laid over them. While baking, sparks fly out of the stack and a fire burns in the oven door, which is
      // on the right-hand face of the oven block (bottom middle of the door at 61.2, 49.4 map px, read off the picture).
      smokeAt(g, rp.smoke, t, on); if (!on) return;
      const pulse = .5 + .5 * Math.sin(t * 3.2), o = gnd({ x: 61.2, y: 49.4 });
      K.on(g, 'R', o[0], o[1], 0, q => {
        const gr = q.createRadialGradient(0, -3.4, 1, 0, -3.4, 11 + 3 * pulse); gr.addColorStop(0, K.alpha(AC.orange, .6 + .22 * pulse)); gr.addColorStop(.4, K.alpha(AC.poppy, .2 + .14 * pulse)); gr.addColorStop(1, K.alpha(AC.orange, 0)); q.fillStyle = gr; q.fillRect(-14, -17, 28, 22);
        q.fillStyle = '#8a2a1a'; q.fillRect(-3.4, -6.6, 6.8, 6.6);
        for (const [x, k, c, s] of [[-1.5, 0, AC.orange, 1], [1.4, 2, AC.orange, .9], [0, 4, AC.sun, 1.05], [-.2, 1, '#fff6c8', .5]]) { const hh = (3 + 2.4 * Math.abs(Math.sin(t * 8.5 + k * 1.9))) * s; q.fillStyle = c; q.beginPath(); q.moveTo(x - 1.5 * s, -.3); q.quadraticCurveTo(x - 1.7 * s, -hh * .5, x + .5 * Math.sin(t * 11 + k), -hh); q.quadraticCurveTo(x + 1.7 * s, -hh * .5, x + 1.5 * s, -.3); q.fill(); }
        q.fillStyle = K.alpha('#fff6c8', .7 + .3 * pulse); q.beginPath(); q.ellipse(0, -.5, 2.7, .8, 0, 0, TAU); q.fill();
      });
      if (rp.smoke) for (let k = 0; k < 5; k++) { const u = (t * .62 + k * .23) % 1, id = Math.floor(t * .62 + k * .23) * 5 + k; dot(g, rp.smoke.x + (hash(id, 3) - .4) * 9 * u + Math.sin(u * 9 + k) * 1.2, rp.smoke.y - 1 - u * 19, .55 + .5 * (1 - u), K.alpha(u < .45 ? '#fff0a8' : AC.orange, Math.min(1, (1 - u) * 1.6))); }
      return;
    }
    smokeOf(g, m, t, on);
    if (!on) return;
    glowAll(g, m, t, 1);
    // Baking: the fire door of the brick oven stands open on a white-hot mouth with flames, its glow breathes over
    // the brickwork about once every two seconds, and sparks fly up out of the stack.
    const pulse = .5 + .5 * Math.sin(t * 3.2), O = m.oven;
    K.on(g, 'R', O[0], O[1], O[2], q => {
      const gr = q.createRadialGradient(0, -3.6, 1, 0, -3.6, 15 + 4 * pulse); gr.addColorStop(0, K.alpha(AC.orange, .66 + .22 * pulse)); gr.addColorStop(.4, K.alpha(AC.poppy, .24 + .16 * pulse)); gr.addColorStop(1, K.alpha(AC.orange, 0)); q.fillStyle = gr; q.fillRect(-20, -24, 40, 31);
      q.fillStyle = '#8a2a1a'; q.beginPath(); q.moveTo(-3.3, 0); q.lineTo(-3.3, -4.2); q.arc(0, -4.2, 3.3, PI, 0); q.lineTo(3.3, 0); q.fill();
      for (const [x, k, c, s] of [[-1.5, 0, AC.orange, 1], [1.4, 2, AC.orange, .9], [0, 4, AC.sun, 1.05], [-.2, 1, '#fff6c8', .5]]) { const hh = (3.2 + 2.6 * Math.abs(Math.sin(t * 8.5 + k * 1.9))) * s; q.fillStyle = c; q.beginPath(); q.moveTo(x - 1.5 * s, -.3); q.quadraticCurveTo(x - 1.7 * s, -hh * .5, x + .5 * Math.sin(t * 11 + k), -hh); q.quadraticCurveTo(x + 1.7 * s, -hh * .5, x + 1.5 * s, -.3); q.fill(); }
      q.fillStyle = K.alpha('#fff6c8', .7 + .3 * pulse); q.beginPath(); q.ellipse(0, -.5, 2.7, .8, 0, 0, TAU); q.fill();
    });
    { const a = pt(O[0] + .16, O[1] + .02, 0); g.fillStyle = K.alpha(AC.orange, .16 + .12 * pulse); g.beginPath(); g.ellipse(a.x, a.y, 9, 4.2, 0, 0, TAU); g.fill(); }   // firelight on the ground before the oven
    { const S = m.smoke, p = pt(S[0], S[1], S[2] - 3); for (let k = 0; k < 5; k++) { const u = (t * .62 + k * .23) % 1, id = Math.floor(t * .62 + k * .23) * 5 + k; dot(g, p.x + (hash(id, 3) - .4) * 9 * u + Math.sin(u * 9 + k) * 1.2, p.y - u * 19, .55 + .5 * (1 - u), K.alpha(u < .45 ? '#fff0a8' : AC.orange, Math.min(1, (1 - u) * 1.6))); } }
  });

  // ---- mill: the feed mill, a windmill ------------------------------------------------------------------------------------------
  def('mill', 1, 2, 2, 108, (g, v, m) => {
    const cx = .8, cy = .82, r0 = .5, r1 = .35, HT = 66, rz = z => r0 - (r0 - r1) * z / HT, GZ = 22, wall = W.white;
    K.ground(g, q => { yard(q, .12, .12, 1.78, 1.78, G.dirt, 51, [R.straw, '#fff0a8', G.soilLight, AC.white]); });
    K.shadowRound(g, cx, cy, r0, 70);
    K.fence(g, .06, .9, .06, 1.94, { kind: 'rail' });
    K.cyl(g, { x: cx, y: cy, r: r0, r2: rz(GZ), up: GZ, col: wall, tex: 'stone', top: false });
    K.cyl(g, { x: cx, y: cy, r: r0 + .035, r2: r0 + .01, up: 6, col: W.stone, tex: 'stone', top: false });
    K.door(g, 'L', cx, cy + r0 - .015, { w: 11, h: 16, arch: true, col: D.teal, frame: W.stone, steps: 1 });
    K.window(g, 'R', cx + r0 - .04, cy, 9, { w: 7, h: 9, shape: 'arch', frame: W.stone });
    // the gallery: a round wooden deck with a rail, back half first
    const gp = pt(cx, cy, GZ + 9), grx = .58 * K.RX; g.strokeStyle = K.shade(W.wood, -.2); g.lineWidth = 1.5; g.beginPath(); g.ellipse(gp.x, gp.y, grx, grx / 2, 0, PI, TAU); g.stroke();
    K.cyl(g, { x: cx, y: cy, r: .62, z: GZ - 2, up: 2.4, col: W.wood, top: W.woodPale, staves: 14, ao: false });
    for (let i = 0; i < 6; i++) { const a = -PI / 4 + (i + .5) / 6 * PI, b = pt(cx + Math.cos(a) * .56, cy + Math.sin(a) * .56, GZ - 2); seg(g, b.x, b.y, b.x - Math.cos(a + PI / 4) * 5, b.y + 6, K.shade(W.woodDark, -.1), 1.5); }   // brackets under the deck
    K.cyl(g, { x: cx, y: cy, r: rz(GZ), r2: r1, z: GZ + .4, up: HT - GZ - .4, col: wall, tex: 'stone', top: false, ao: true });
    for (const z of [HT - 7, HT - 5.5]) { const p = pt(cx, cy, z), rx = rz(z) * K.RX; g.strokeStyle = z > GZ + 17 ? K.shade(R.teal, .1) : K.shade(R.teal, -.2); g.lineWidth = 1.6; g.beginPath(); g.ellipse(p.x, p.y, rx, rx / 2, 0, 0, PI); g.stroke(); }
    K.window(g, 'L', cx, cy + rz(GZ + 6) - .02, GZ + 5, { w: 6.5, h: 8.5, shape: 'arch', frame: W.stone });
    K.window(g, 'R', cx + rz(GZ + 6) - .02, cy, GZ + 5, { w: 6.5, h: 8.5, shape: 'arch', frame: W.stone });
    K.window(g, 'L', cx, cy + rz(GZ + 17) - .02, GZ + 13.5, { w: 6, h: 7.6, shape: 'arch', frame: W.stone }); K.window(g, 'R', cx + rz(GZ + 17) - .02, cy, GZ + 13.5, { w: 6, h: 7.6, shape: 'arch', frame: W.stone });   // the upper lights sit below the sweep of the sails
    for (let i = 0; i <= 8; i++) { const a = -PI / 4 + i / 8 * PI, b0 = pt(cx + Math.cos(a) * .58, cy + Math.sin(a) * .58, GZ + .4), b1 = pt(cx + Math.cos(a) * .58, cy + Math.sin(a) * .58, GZ + 9); seg(g, b0.x, b0.y, b1.x, b1.y, W.wood, 1.5); }
    g.strokeStyle = W.woodPale; g.lineWidth = 1.7; g.beginPath(); g.ellipse(gp.x, gp.y, grx, grx / 2, 0, 0, PI); g.stroke(); g.strokeStyle = W.wood; g.lineWidth = 1; g.beginPath(); g.ellipse(gp.x, gp.y + 4.4, grx, grx / 2, 0, 0, PI); g.stroke();
    // the cap, and the housing of the wind shaft that carries the sails (dyn draws them)
    K.cyl(g, { x: cx, y: cy, r: r1 + .04, z: HT, up: 3.4, col: W.wood, top: false, staves: 12, ao: false });
    K.roofCone(g, { x: cx, y: cy, r: r1 + .05, z: HT + 3.4, rise: 25, col: R.teal, tex: 'shingle' });
    K.ball(g, cx, cy, HT + 30.4, 2.1, T.gold);
    K.box(g, { x: cx - .08, y: cy + r1 - .2, w: .16, h: .3, z: HT + 8.5, up: 7, col: W.woodDark, tex: 'plank', ao: false });   // the wind shaft leaves high in the cap, so the sails clear the gallery and the windows
    m.hub = [cx, cy + r1 + .3, HT + 12]; m.shaft = [cx, cy + r1 + .06, HT + 12]; m.flag = [cx, cy, HT + 38];
    m.win = [['R', cx + r0 - .04, cy, 9, 7, 9, .8, 'arch'], ['R', cx + rz(GZ + 6) - .02, cy, GZ + 5, 6.5, 8.5, .8, 'arch'], ['L', cx, cy + rz(GZ + 17) - .02, GZ + 13.5, 6, 7.6, .8, 'arch']];
    // the feed store leaning on the tower
    const SX = 1.38, SY = .3, SW = .5, SH = .62, SZ = 13;
    K.shadow(g, { x: SX, y: SY, w: SW, h: SH, up: 20 });
    K.box(g, { x: SX, y: SY, w: SW, h: SH, up: SZ, col: W.wood, tex: 'plank', top: false, eave: 4, base: { up: 3, col: W.stone } });
    K.door(g, 'L', SX + .27, SY + SH, { w: 10, h: 11, col: '#4a2f3c', frame: T.cream, knob: false, panels: false });
    K.on(g, 'L', SX + .27, SY + SH, 0, q => { q.fillStyle = '#e6cf9c'; q.beginPath(); q.ellipse(-2, -.4, 3.4, 4.2, 0, PI, 0); q.fill(); q.fillStyle = '#d2b77e'; q.beginPath(); q.ellipse(2.6, -.4, 2.8, 3.2, 0, PI, 0); q.fill(); });
    K.sign(g, 'R', SX + SW, SY + SH / 2, 5.6, { w: 17, h: 6.6, text: 'FEED', col: AC.sun, frame: T.wood });
    K.roofShed(g, { x: SX, y: SY, w: SW, h: SH, z: SZ, rise: 8, axis: 'y', low: 'front', over: .08, col: R.honey, tex: 'shingle', wall: W.wood, wallTex: 'plank', trim: T.cream });
    m.dust = [SX + .27, SY + SH + .1, 9];
    // props: a worn millstone, sacks of feed, a sheaf of wheat, a crate of corn
    K.shadowRound(g, .24, 1.62, .12, 10); K.on(g, 'L', .24, 1.6, 0, q => { q.fillStyle = K.shade(W.stone, -.25); q.beginPath(); q.arc(.9, -6.6, 6.6, 0, TAU); q.fill(); q.fillStyle = W.stone; q.beginPath(); q.arc(0, -6.6, 6.4, 0, TAU); q.fill(); q.strokeStyle = K.shade(W.stone, -.22); q.lineWidth = .7; for (let k = 0; k < 8; k++) { q.beginPath(); q.moveTo(Math.cos(k * .785) * 2, -6.6 + Math.sin(k * .785) * 2); q.lineTo(Math.cos(k * .785 + .3) * 6, -6.6 + Math.sin(k * .785 + .3) * 6); q.stroke(); } q.fillStyle = '#4a2f3c'; q.beginPath(); q.arc(0, -6.6, 1.5, 0, TAU); q.fill(); q.fillStyle = K.alpha(P.light, .5); q.beginPath(); q.arc(-2.4, -9.4, 1.6, 0, TAU); q.fill(); });
    K.barrel(g, .44, 1.84, { s: .95 }); K.sack(g, 1.5, 1.12, { col: '#eeddae' }); K.sack(g, 1.7, 1.2); K.sack(g, 1.36, 1.72, { col: '#f4ead0', s: .9 }); K.sack(g, 1.54, 1.82, { s: .9 });
    K.on(g.gr || g, 'T', cx, cy + r0, 0, q => { q.fillStyle = K.alpha(G.pavement, .9); for (let k = 0; k < 4; k++) { q.beginPath(); q.ellipse((k % 2) * 3 - 1.5, 4 + k * 5.2, 4.6, 2.2, 0, 0, TAU); q.fill(); } });   // stepping stones to the door
    { const p = pt(1.88, 1.5, 0); K.shadowRound(g, 1.88, 1.5, .09, 10); g.save(); g.translate(p.x, p.y); g.scale(1.15, 1.15); g.lineCap = 'round'; CROP.wheat(g, 4, K.rng(9)); g.restore(); seg(g, p.x - 2.6, p.y - 5, p.x + 2.6, p.y - 5, AC.poppy, 1.3); }
    K.crate(g, 1.84, 1.84); { const p = pt(1.84, 1.84, 8.5); for (const [dx, dy] of [[-2.4, -.6], [0, .6], [2.2, -.4], [-.6, -1.6], [1.2, 1.4]]) ell(g, p.x + dx, p.y + dy, 1.9, 1.1, dx > 1 ? K.shade(AC.sun, -.1) : AC.sun, .4); }
    K.tuft(g, .2, .8); K.flowers(g, 1.0, 1.88, { n: 4, r: .1, cols: [AC.white, AC.sun] }); K.fence(g, .06, 1.94, .4, 1.94, { kind: 'rail' });
  }, (g, e, t, now, m) => {
    const on = working(e), s = mem(e), dt = s.t == null ? 0 : clamp(t - s.t, 0, .1); s.t = t; s.ang = ((s.ang == null ? .4 + t * .5 : s.ang) + dt * (on ? 2.5 : .5)) % TAU;
    // Rendered: the picture has no sails; they turn on its wind shaft (`hub`, in the plane of the left wall, as here).
    // Its tower is eight-sided, so no pane is in a wall plane and the window glow is left out, and it has no feed
    // store for the meal dust to roll out of. The flag flies from the gold ball on the cap (3, -71.5 map px, read off the picture).
    const rp = rpts('mill', e), rh = rp && rp.hub ? gnd(rp.hub) : null; if (rp && !rh) return;
    if (rp) { const f = gnd({ x: 3, y: -71.5 }); K.flag(g, f[0], f[1], 0, t, { w: 9, h: 5.5, col: AC.poppy, pole: 7 }); }
    else K.flag(g, m.flag[0], m.flag[1], m.flag[2], t, { w: 9, h: 5.5, col: AC.poppy, pole: 7 });
    if (on && !rp) { glowAll(g, m, t, 2); plume(g, m.dust[0], m.dust[1], m.dust[2], t, { n: 7, r: 2.4, rise: 13, drift: -10, col: '#fff3c8', speed: .34, a: .5 }); }   // meal dust rolls out of the feed store
    // Four lattice sails with canvas, turning in the plane of the left wall and foreshortened into it. They stand out
    // from the cap on a wind shaft and have thickness (a dark back layer nearer the tower). Light runs along the plane
    // of the sails, so their shadow on the ground is a thin streak that lengthens and shortens as they turn.
    // The sailcloth is banded poppy red and warm canvas on a dark frame, so the turning wheel stands out from the
    // white tower even at phone size.
    const hb = rh ? [rh[0], rh[1], 0] : m.hub, L = 31.5, FX = .8, frame = K.shade(W.woodDark, -.3), y0 = 7.4, len = L - 8.4, NB = 5, bh = len / NB, sails = (q, back) => {
      q.transform(FX, 0, 0, 1, 0, 0); q.rotate(s.ang); q.lineCap = 'butt';
      for (let i = 0; i < 4; i++) {
        q.rotate(PI / 2);
        if (back) { q.fillStyle = K.shade(W.woodDark, -.5); q.fillRect(-1.6, -2, 3.2, L + 1.2); q.fillRect(1.4, y0 - .4, 9.8, len + .8); continue; }
        q.fillStyle = frame; q.fillRect(-1.4, -2, 2.8, L + 1);                                                    // the stock
        for (let k = 0; k < NB; k++) { q.fillStyle = k % 2 ? '#fff1d0' : AC.poppy; q.fillRect(1.4, y0 + k * bh, 9, bh + .15); }
        q.fillStyle = K.alpha(P.dark, .16); q.fillRect(7.6, y0, 2.8, len); q.fillStyle = K.alpha(P.light, .26); q.fillRect(1.4, y0, 1.8, len);
        q.strokeStyle = frame; q.lineWidth = 1.2; q.strokeRect(1.4, y0, 9, len); q.lineWidth = .8; q.beginPath(); for (let k = 1; k < NB; k++) { q.moveTo(1.4, y0 + k * bh); q.lineTo(10.4, y0 + k * bh); } q.moveTo(5.9, y0); q.lineTo(5.9, y0 + len); q.stroke();
        q.fillStyle = K.shade(W.woodPale, .05); q.fillRect(-.6, 0, .8, L - 1);
      }
    };
    if (!rp) { let lo = 9, hi = -9; for (let i = 0; i < 5; i++) { const a = s.ang + i * PI / 2, u = i < 4 ? L : 0, x = hb[0] - Math.sin(a) * u * FX / 32, z = hb[2] + Math.cos(a) * u, sx = x + Math.min(1, Math.max(0, z) * .32 / 26); lo = Math.min(lo, sx); hi = Math.max(hi, sx); }
      lo = clamp(lo, .34, 1.74); hi = clamp(hi, .34, 1.74); if (hi > lo) K.face(g, [[lo, hb[1] - .05, 0], [hi, hb[1] - .05, 0], [hi + .04, hb[1] + .05, 0], [lo - .04, hb[1] + .05, 0]], K.alpha('#1d2340', .22)); }
    K.on(g, 'L', hb[0], hb[1] - .07, hb[2], q => sails(q, true));
    if (!rp) { K.line(g, [m.shaft, hb], K.shade(W.woodDark, -.3), 4.2); K.line(g, [[m.shaft[0], m.shaft[1], m.shaft[2] + 1], [hb[0], hb[1], hb[2] + 1]], W.wood, 1.4); }
    K.on(g, 'L', hb[0], hb[1], hb[2], q => { sails(q, false); q.fillStyle = K.shade(W.woodDark, -.2); q.beginPath(); q.arc(0, 0, 3.8, 0, TAU); q.fill(); q.fillStyle = T.gold; q.beginPath(); q.arc(0, 0, 1.7, 0, TAU); q.fill(); q.fillStyle = '#fff6c8'; q.beginPath(); q.arc(-.5, -.5, .6, 0, TAU); q.fill(); });
  });

  // A hip roof drawn from K.roofFace, for the dairy. K.roofHip strokes its near hip with a broad dark-and-light line,
  // and because that hip always runs straight up the screen in this projection it read as a pole standing on the roof.
  // Here the two slopes simply meet (lit front, shaded side), with only the thin pale highlight every ridge carries.
  const hipRoof = (g, o) => {
    const x = o.x, y = o.y, w = o.w, h = o.h, z = o.z, rise = o.rise, ov = o.over == null ? .1 : o.over, th = 2.6, inset = Math.min(w, h) / 2, s = rise / inset, drop = ov * s, run = inset + ov;
    const X0 = x - ov, X1 = x + w + ov, Y0 = y - ov, Y1 = y + h + ov, ze = z - drop, zt = z + rise, u0 = x + inset, u1 = x + w - inset, v0 = y + inset, v1 = y + h - inset, trim = o.trim || K.shade(o.col, -.34);
    let nh = rise + drop, nz = run * K.ZT; const l = Math.hypot(nh, nz); nh /= l; nz /= l;
    K.roofFace(g, [[X0, Y1, ze], [X1, Y1, ze], [u1, v1, zt], [u0, v1, zt]], [X0, Y1, ze], [X1, Y1, ze], [X0, Y1 - run, zt], K.shade(o.col, K.light(0, nh, nz)), o.tex, 3);
    K.roofFace(g, [[X1, Y1, ze], [X1, Y0, ze], [u1, v0, zt], [u1, v1, zt]], [X1, Y1, ze], [X1, Y0, ze], [X1 - run, Y1, zt], K.shade(o.col, K.light(nh, 0, nz)), o.tex, 4);
    K.face(g, [[X0, Y1, ze], [X1, Y1, ze], [X1, Y1, ze - th], [X0, Y1, ze - th]], K.tone(trim, 'L')); K.face(g, [[X1, Y1, ze], [X1, Y0, ze], [X1, Y0, ze - th], [X1, Y1, ze - th]], K.tone(trim, 'R'));
    const hl = K.alpha(P.light, .5);
    K.line(g, [[X0, Y1, ze], [X1, Y1, ze]], hl, .8); K.line(g, [[X1, Y1, ze], [X1, Y0, ze]], K.alpha(P.light, .25), .8);                     // eaves
    K.line(g, [[X1, Y1, ze], [u1, v1, zt]], K.alpha(P.light, .3), .8); K.line(g, [[X0, Y1, ze], [u0, v1, zt]], hl, .8);                     // the two hips we can see
    K.line(g, [[u0, v1, zt], [u1, v1, zt]], K.shade(o.col, -.3), 2.2); K.line(g, [[u0, v1, zt + .6], [u1, v1, zt + .6]], K.shade(o.col, .34), 1.1); // the short ridge along +tx
    return { zAt: (tx, ty) => Math.min(zt, z + (y + h - ty) * s, z + (ty - y) * s, z + (x + w - tx) * s, z + (tx - x) * s), top: zt };
  };

  // ---- dairy ----------------------------------------------------------------------------------------------------------------
  def('dairy', 1, 3, 2, 86, (g, v, m) => {
    const X = .16, Y = .14, Wd = 2.0, H = 1.36, Z = 34, FY = Y + H, FX = X + Wd, wall = W.boardWhite, blue = D.blue;
    K.ground(g, q => K.top(q, { x: .04, y: FY, w: 2.92, h: 1.96 - FY, col: G.cobble, tex: 'stone', raw: true, rim: false }));
    K.shadow(g, { x: X, y: Y, w: Wd, h: H, up: 46 });
    K.hedge(g, .07, .16, .07, 1.44, { up: 8, thick: .13, flower: AC.white });
    K.box(g, { x: X, y: Y, w: Wd, h: H, up: Z, col: wall, tex: 'siding', top: false, base: { up: 6, col: W.stoneBlue }, eave: 6 });
    band(g, X, Y, Wd, H, 6, 2.6, W.boardBlue); corners(g, X, Y, Wd, H, Z, T.cream, 8.6);
    K.door(g, 'L', X + .4, FY, { w: 12.5, h: 19.5, col: blue, glass: true, steps: 1, frame: T.cream, mat: AC.sky });
    K.window(g, 'L', X + 1.32, FY, 10.6, { w: 31, h: 11, mull: [1, 0], frame: T.cream });
    K.on(g, 'L', X + 1.32, FY, 10.6, q => { for (const dx of [-12, -8.4, -4.8]) bottle(q, dx, 0, .9); q.fillStyle = K.shade('#ffc93c', -.15); q.fillRect(2.4, -4.6, 9.6, 4.6); q.fillStyle = '#ffd866'; q.fillRect(2.4, -4.6, 9.6, 1.4); q.fillStyle = '#ffc93c'; q.beginPath(); q.moveTo(8, -4.6); q.lineTo(13.4, -8.6); q.lineTo(13.4, -4.6); q.fill(); q.fillStyle = K.shade('#ffc93c', -.2); q.beginPath(); q.arc(5, -2.2, .9, 0, TAU); q.arc(9, -1.6, .7, 0, TAU); q.fill(); });
    K.box(g, { x: X + .78, y: FY, w: 1.08, h: .1, z: 8.4, up: 1.8, col: W.woodPale, tex: 'siding', ao: false });                                                // the counter under the hatch
    K.face(g, [[X + .81, FY + .022, 10.25], [X + 1.83, FY + .022, 10.25], [X + 1.83, FY + .08, 10.25], [X + .81, FY + .08, 10.25]], '#5d6a86');               // the bottling belt along the counter (dyn runs it)
    for (const dx of [.81, 1.83]) K.cyl(g, { x: X + dx, y: FY + .051, r: .034, z: 9.4, up: 1.3, col: '#cfd8e2', ao: false });
    m.belt = [X + .86, X + 1.78, FY + .051, 10.3];
    K.awning(g, 'L', X + 1.32, FY, Z - 5, { w: 40, out: .2, drop: 3.4, valance: 3, col: AC.sky, col2: AC.white });
    K.window(g, 'R', FX, Y + .5, 11, { w: 11, h: 12, shutters: blue, box: AC.sky });
    K.hangSign(g, 'R', FX, Y + 1.14, Z - 6, { len: .3, w: 10, h: 11, col: AC.white, frame: blue, draw: q => bottle(q, 0, 4, 1) });
    const roof = hipRoof(g, { x: X, y: Y, w: Wd, h: H, z: Z, rise: 22, col: R.sky, tex: 'slate', trim: T.cream });
    K.sign(g, 'L', X + 1.32, FY + .1, Z - 6, { w: 40, h: 9.4, text: 'DAIRY', col: blue, ink: T.cream, frame: T.cream, size: 7 });
    // on the roof: a steel flue for the steam of the pasteuriser and a spinning ventilator on the ridge (dyn turns it)
    const ux = X + Wd / 2 - .12, uy = Y + H / 2, steel = '#d5dde8', fx = X + 1.5, fy = Y + .44, fz = roof.zAt(fx, fy);
    K.cyl(g, { x: fx, y: fy, r: .085, z: fz - 2, up: 3.4, col: K.shade(steel, -.25), top: false, ao: false });
    K.cyl(g, { x: fx, y: fy, r: .058, z: fz, up: 13, col: steel, hoops: [.42, .9], hoopCol: K.shade(steel, -.3), hoopW: .9, top: '#4b4f60', ao: false });
    for (const a of [.6, 2.2, 3.9, 5.4]) K.line(g, [[fx + Math.cos(a) * .05, fy + Math.sin(a) * .05, fz + 13], [fx + Math.cos(a) * .07, fy + Math.sin(a) * .07, fz + 15.4]], K.shade(steel, -.35), .8);
    K.roofCone(g, { x: fx, y: fy, r: .11, z: fz + 15, rise: 3.8, col: K.shade(steel, -.08), tex: 'none', over: 0 });
    K.cyl(g, { x: ux, y: uy, r: .1, z: Z + 20.5, up: 3.2, col: K.shade(steel, -.2), top: false, ao: false });
    K.cyl(g, { x: ux, y: uy, r: .075, z: Z + 23, up: 3, col: steel, top: false, ao: false });
    K.roofDome(g, { x: ux, y: uy, r: .135, z: Z + 26, rise: 6.6, col: steel }); K.ball(g, ux, uy, Z + 33.4, 1.1, K.shade(steel, -.2));
    m.smoke = [fx, fy, fz + 19]; m.vent = [ux, uy, Z + 26, .135, 6.6]; m.win = [['R', FX, Y + .5, 11, 11, 12, .8], ['L', X + 1.32, FY, 10.6, 31, 11, .4]];
    // the milk tank: a squat stainless vessel on a stone plinth, with a low conical lid, a gauge, a hand wheel and its pipes
    const tx = 2.6, ty = .62, tr = .3, TB = 5, TH = 23;
    K.shadowRound(g, tx, ty, tr, 36);
    K.line(g, [[tx - .22, ty + .1, 22], [FX, ty + .1, 22]], K.shade(steel, -.34), 3.4); K.line(g, [[tx - .22, ty + .1, 22.9], [FX, ty + .1, 22.9]], K.shade(steel, .3), .9);                  // feed pipe from the dairy wall
    K.line(g, [[FX + .03, ty + .1, 20], [FX + .03, ty + .1, 24]], K.shade(steel, -.45), 1.6);
    K.cyl(g, { x: tx, y: ty, r: tr + .035, up: TB, col: W.stoneBlue, tex: 'stone', top: false });
    K.cyl(g, { x: tx, y: ty, r: tr, z: TB, up: TH, col: steel, hoops: [.08, .5, .93], hoopCol: K.shade(steel, -.3), hoopW: 1.2, top: false, ao: false });
    { const p = pt(tx, ty, TB), rx = tr * K.RX; g.fillStyle = K.alpha(P.light, .5); g.fillRect(p.x - rx * .62, p.y - TH + 2, 2.2, TH - 5); g.fillStyle = K.alpha(P.light, .3); g.fillRect(p.x - rx * .4, p.y - TH + 3, 1, TH - 7);          // the sheen of polished steel
      for (const f of [.1, .5, .93]) for (let k = 0; k < 7; k++) { const an = (k + .5) / 7 * PI; dot(g, p.x + Math.cos(an) * rx, p.y - TH * f + Math.sin(an) * rx / 2 + 1.6, .45, K.shade(steel, -.42)); } }
    K.roofCone(g, { x: tx, y: ty, r: tr + .03, z: TB + TH, rise: 5.6, col: K.shade(steel, -.06), tex: 'metal', over: 0 });
    K.cyl(g, { x: tx, y: ty, r: .07, z: TB + TH + 4.4, up: 2.6, col: K.shade(steel, -.12), top: K.shade(steel, .2), ao: false });                                                           // filler cap
    K.line(g, [[tx - .12, ty + .04, TB + TH + 4], [tx - .12, ty + .04, TB + TH + 9], [tx - .2, ty + .04, TB + TH + 9]], K.shade(steel, -.3), 1.3);                                      // breather pipe
    K.on(g, 'L', tx, ty + tr, TB + 12.5, q => { q.fillStyle = blue; q.beginPath(); q.moveTo(-.6, -9.4); q.bezierCurveTo(4.4, -3.4, 3.6, 1.2, -.6, 1.2); q.bezierCurveTo(-4.8, 1.2, -5.6, -3.4, -.6, -9.4); q.fill(); q.fillStyle = '#fffdf5'; q.beginPath(); q.moveTo(-.6, -7); q.bezierCurveTo(2.6, -2.8, 2.2, .1, -.6, .1); q.bezierCurveTo(-3.4, .1, -3.8, -2.8, -.6, -7); q.fill(); });   // a drop of milk
    K.on(g, 'L', tx + .17, ty + tr - .05, TB + 16.5, q => { q.fillStyle = K.shade(steel, -.4); q.beginPath(); q.arc(0, 0, 2.7, 0, TAU); q.fill(); q.fillStyle = '#fffdf5'; q.beginPath(); q.arc(0, 0, 1.9, 0, TAU); q.fill(); q.strokeStyle = AC.poppy; q.lineWidth = .7; q.beginPath(); q.moveTo(0, 0); q.lineTo(-1.3, -.8); q.stroke(); });   // gauge (dyn swings its needle)
    m.gauge = [tx + .17, ty + tr - .05, TB + 16.5];
    K.line(g, [[tx - .16, ty + tr, TB + 3.4], [tx - .16, ty + tr + .1, TB + 3.4], [tx - .16, ty + tr + .1, 2.4]], K.shade(steel, -.3), 2.4); K.line(g, [[tx - .16, ty + tr, TB + 4], [tx - .16, ty + tr + .1, TB + 4]], K.shade(steel, .25), .8);       // outlet with a tap
    K.on(g, 'L', tx - .16, ty + tr + .13, TB + 3.4, q => { q.strokeStyle = AC.poppy; q.lineWidth = 1.2; q.beginPath(); q.arc(0, 0, 2.3, 0, TAU); q.stroke(); q.lineWidth = .7; q.beginPath(); q.moveTo(-2.3, 0); q.lineTo(2.3, 0); q.moveTo(0, -2.3); q.lineTo(0, 2.3); q.stroke(); q.fillStyle = K.shade(AC.poppy, -.3); q.beginPath(); q.arc(0, 0, .8, 0, TAU); q.fill(); });
    for (let k = 0; k < 6; k++) K.line(g, [[tx + tr + .005, ty - .1, TB + 2 + k * 4], [tx + tr - .03, ty + .06, TB + 2 + k * 4]], K.shade(W.stoneBlue, -.4), .9);   // ladder rungs
    K.line(g, [[tx + tr + .005, ty - .1, TB], [tx + tr + .005, ty - .1, TB + TH + 2]], K.shade(W.stoneBlue, -.4), .9); K.line(g, [[tx + tr - .03, ty + .06, TB], [tx + tr - .03, ty + .06, TB + TH + 2]], K.shade(W.stoneBlue, -.4), .9);
    // props: churns waiting on the cobbles, a butter churn, a rack of cheeses, an ice-cream board
    K.milkCan(g, .2, 1.66); K.milkCan(g, .36, 1.8); K.milkCan(g, .18, 1.88, { s: .9 }); K.pot(g, .8, 1.6, { flower: AC.sky, s: .9 });
    K.signPost(g, 1.1, 1.9, { up: 19, w: 10, h: 12, col: AC.white, frame: blue, draw: q => { q.fillStyle = '#e3a55a'; q.beginPath(); q.moveTo(-2.4, 0); q.lineTo(2.4, 0); q.lineTo(0, 5); q.fill(); q.fillStyle = AC.pink; q.beginPath(); q.arc(0, -1.6, 2.7, 0, TAU); q.fill(); q.fillStyle = '#fffdf5'; q.beginPath(); q.arc(0, -4.2, 2, 0, TAU); q.fill(); q.fillStyle = AC.poppy; q.beginPath(); q.arc(0, -6.2, .9, 0, TAU); q.fill(); } });
    K.box(g, { x: 2.36, y: 1.44, w: .44, h: .3, up: 7.5, col: W.woodPale, tex: 'crate', topTex: 'siding', shadow: true });
    cheese(g, 2.5, 1.59, 7.5, .11); cheese(g, 2.68, 1.6, 7.5, .085, '#ffdc6a'); cheese(g, 2.5, 1.59, 11.3, .085, '#ffb03c');
    K.cyl(g, { x: 2.2, y: 1.8, r: .105, r2: .075, up: 13, col: W.woodPale, staves: 8, hoops: [.18, .55, .9], top: K.shade(W.woodDark, .05), shadow: true }); m.churn = [2.2, 1.8, 13];
    K.crate(g, 2.74, 1.84, { col: W.boardBlue }); { const p = pt(2.74, 1.84, 8.5); for (const [dx, dy] of [[-2.2, -.6], [0, .5], [2.2, -.5], [-.2, -1.6]]) { g.fillStyle = '#fffdf5'; g.fillRect(p.x + dx - 1, p.y + dy - 4, 2, 4); g.fillStyle = AC.sky; g.fillRect(p.x + dx - 1, p.y + dy - 4.8, 2, 1); } }
    K.tuft(g, 2.9, 1.3); K.flowers(g, 2.9, 1.1, { n: 3, r: .06, cols: [AC.white, AC.sky] }); K.fence(g, 2.95, 1.2, 2.95, 1.95, { kind: 'picket' });
  }, (g, e, t, now, m) => {
    const on = working(e), rp = rpts('dairy', e);
    if (rp) {
      // Rendered: this dairy has no flue, belt, gauge, ventilator or churn, and its dormer window is lit in the picture.
      // What moves is the cold mist over the blocks of ice on the porch (`cold` is their near foot): thin while idle,
      // thicker while the dairy works.
      const c = rp.cold; if (c) { const q = gnd({ x: c.x + 4, y: c.y - 6 }); plume(g, q[0], q[1], 0, t, on ? { n: 8, r: 2.2, rise: 17, drift: 6, speed: .22, a: .55, col: '#eef8ff' } : { n: 6, r: 1.5, rise: 10, drift: 3, speed: .12, a: .36, col: '#eef8ff' }); }
      return;
    }
    smokeOf(g, m, t, on, { r: 3, rise: 26 });
    if (on) glowAll(g, m, t, 3);
    { // The bottling belt. Idle: three bottles and a cheese stand on the counter. Working: the belt runs and a line of
      // full bottles rides along it, caps blue and red in turn, each giving a little hop as it is capped.
      const Bt = m.belt, n = 6, u0 = on ? t * .2 * n : 0, k0 = Math.floor(u0), fr = u0 - k0, bottle2 = (x, z, cap, a) => { const p = pt(x, Bt[2], z); g.globalAlpha = a; g.fillStyle = K.shade('#fffdf5', -.2); K.rr(g, p.x - 1.5, p.y - 5, 3.3, 5.2, .9); g.fill(); g.fillStyle = '#fffdf5'; K.rr(g, p.x - 1.5, p.y - 5, 2.5, 5.2, .9); g.fill(); g.fillRect(p.x - .8, p.y - 6.6, 1.7, 2); g.fillStyle = cap; g.fillRect(p.x - 1.1, p.y - 7.5, 2.3, 1.2); g.globalAlpha = 1; };
      if (on) {
        for (let k = 0; k < 9; k++) { const f = ((k + (t * 1.2) % 1) / 9), a = pt(lerp(Bt[0] - .04, Bt[1] + .04, f), Bt[2] - .028, Bt[3]), b = pt(lerp(Bt[0] - .04, Bt[1] + .04, f), Bt[2] + .028, Bt[3]); seg(g, a.x, a.y, b.x, b.y, K.alpha(P.light, .4), .7); }
        for (let j = 0; j < n; j++) { const f = (j + fr) / n, id = k0 - j, hop = f > .44 && f < .56 ? 1.6 * Math.sin((f - .44) / .12 * PI) : 0; bottle2(lerp(Bt[0], Bt[1], f), Bt[3] + hop, (id & 1) ? AC.sky : AC.poppy, Math.min(1, f * 9, (1 - f) * 9)); }
        const c = pt(lerp(Bt[0], Bt[1], .5), Bt[2], Bt[3] + 12), d = 2 * Math.abs(Math.sin(fr * PI)); g.fillStyle = '#cfd8e2'; g.fillRect(c.x - 1.6, c.y - 3, 3.2, 3 + d); g.fillStyle = K.shade('#cfd8e2', -.3); g.fillRect(c.x - 2.4, c.y + d, 4.8, 1.4);   // the capping press
      } else { for (const [f, c] of [[.06, AC.sky], [.17, AC.sky], [.28, AC.poppy]]) bottle2(lerp(Bt[0], Bt[1], f), Bt[3], c, 1); cheese(g, lerp(Bt[0], Bt[1], .86), Bt[2], Bt[3] - .1, .07); }
    }
    if (on) { const G0 = m.gauge; K.on(g, 'L', G0[0], G0[1], G0[2], q => { q.fillStyle = '#fffdf5'; q.beginPath(); q.arc(0, 0, 1.9, 0, TAU); q.fill(); const a = -PI / 2 + .25 + .8 * Math.sin(t * 2.4) + .2 * Math.sin(t * 9); q.strokeStyle = AC.poppy; q.lineWidth = .8; q.beginPath(); q.moveTo(0, 0); q.lineTo(Math.cos(a) * 1.7, Math.sin(a) * 1.7); q.stroke(); }); }
    { const V = m.vent, p = pt(V[0], V[1], V[2]), rx = V[3] * K.RX, hh = V[4] * 1.0, sp = t * (on ? 2.6 : .7);                                                  // the blades of the ridge ventilator sweep round
      for (let k = 0; k < 5; k++) { const a = ((k / 5 + sp / TAU) % 1) * PI, c = Math.cos(a), w = Math.sin(a); g.strokeStyle = K.alpha(c > 0 ? P.dark : P.light, (c > 0 ? .34 : .6) * w); g.lineWidth = 1 + w * .5; g.beginPath(); g.moveTo(p.x - c * rx * .96, p.y + w * rx * .3); g.quadraticCurveTo(p.x - c * rx * .9, p.y - hh * .7, p.x - c * rx * .2, p.y - hh * .98); g.stroke(); } }
    const c = m.churn, z = c[2] + 5.4 + (on ? 3.4 * Math.sin(t * 7) : 0), a = pt(c[0], c[1], c[2]), b = pt(c[0], c[1], z);                                        // the dasher of the butter churn
    seg(g, a.x, a.y, b.x, b.y, K.shade(W.woodDark, -.1), 1.7); seg(g, b.x - 2.6, b.y, b.x + 2.6, b.y, W.woodDark, 2); seg(g, b.x - 2.4, b.y - .5, b.x + 2.2, b.y - .5, W.woodPale, .7);
  });

  // ---- diner ----------------------------------------------------------------------------------------------------------------
  def('diner', 1, 3, 2, 88, (g, v, m) => {
    const X = .14, Y = .14, Wd = 2.5, H = 1.22, Z = 33, FY = Y + H, FX = X + Wd, wall = W.mint, red = AC.poppy, steel = '#cfd8e2';
    K.ground(g, q => K.on(q, 'T', .05, FY - .02, 0, c => { const n = 15, s = 2.9 * 32 / n; for (let i = 0; i < n; i++) for (let j = 0; j < 4; j++) { c.fillStyle = (i + j) & 1 ? G.pavement : K.shade(W.peach, .12); c.fillRect(i * s, j * s, s + .2, Math.min(s, (1.98 - FY) * 32 - j * s) + .2); } }));
    K.shadow(g, { x: X, y: Y, w: Wd, h: H, up: 44 });
    K.box(g, { x: X, y: Y, w: Wd, h: H, up: Z, col: wall, tex: 'siding', top: false, base: { up: 6.4, col: steel, tex: 'none' } });
    band(g, X, Y, Wd, H, 6.4, 2.4, red); band(g, X, Y, Wd, H, Z - 3, 3, red);
    K.door(g, 'L', X + .42, FY, { w: 14, h: 19.5, col: red, double: true, glass: true, steps: 1, frame: steel, mat: AC.sun });
    const wins = [[X + 1.22, 21], [X + 2.02, 21]];
    for (const [wx, ww] of wins) { K.window(g, 'L', wx, FY, 9.4, { w: ww, h: 11.4, mull: [1, 0], frame: steel });
      K.on(g, 'L', wx, FY, 9.4, q => { for (let i = 0; i < 7; i++) for (let j = 0; j < 2; j++) { q.fillStyle = (i + j) & 1 ? '#fffdf5' : red; q.fillRect(-ww / 2 + i * ww / 7, -4.4 + j * 2.2, ww / 7, 2.2); } q.fillStyle = K.alpha(P.dark, .25); q.fillRect(-ww / 2, -5, ww, .6); }); }
    K.awning(g, 'L', X + 1.62, FY, Z - 3.4, { w: 54, out: .2, drop: 3.4, valance: 3, col: red, col2: AC.white, stripes: 11 });
    K.wallLamp(g, 'L', X + .08, FY, 20);
    // The right wall. Near the corner a strip of shaded mint wall stays in plain view, with a window, its flower box
    // and the chalked menu; the griddle (a steel counter under a short yellow awning) keeps to the far end, where
    // what it hides is only the end of the wall.
    K.window(g, 'R', FX, Y + .94, 10.4, { w: 10, h: 12.6, frame: steel, box: red });
    K.sign(g, 'R', FX, Y + 1.14, 9.6, { w: 6.4, h: 9.6, col: '#3b3550', frame: steel, draw: q => { q.fillStyle = '#fffdf5'; q.fillRect(-2, -3.4, 4, .8); q.fillRect(-2, -1.6, 2.8, .7); q.fillRect(-2, 0, 3.6, .7); q.fillStyle = AC.sun; q.fillRect(-2, 1.8, 2.2, .8); } });
    const gx = FX + .03, gy = Y + .05, gl = .5;
    K.window(g, 'R', FX, Y + .3, 11, { w: 14, h: 11, mull: [0, 0], frame: steel, sill: false });                                               // the serving hatch
    K.box(g, { x: gx, y: gy, w: .28, h: gl, up: 9.4, col: steel, top: '#4b4f60', shadow: true }); K.line(g, [[gx, gy + gl, 7.2], [gx + .28, gy + gl, 7.2], [gx + .28, gy, 7.2]], red, 1.2);
    for (const [dx, dy, c, r] of [[.09, .1, '#e9b25a', 2.5], [.19, .17, '#e9b25a', 2.5], [.1, .28, '#8a4a2c', 2.2], [.2, .37, '#8a4a2c', 2.2], [.09, .43, '#ffd23f', 1.6]]) { const p = pt(gx + dx, gy + dy, 9.9); ell(g, p.x, p.y, r, r * .55, K.shade(c, -.25)); ell(g, p.x, p.y - .6, r, r * .55, c); }
    K.awning(g, 'R', FX, Y + .3, Z - 5, { w: 19, out: .3, drop: 5, col: AC.sun, col2: AC.white });
    m.griddle = [gx + .14, gy + .24, 10]; m.win = [['L', wins[0][0], FY, 9.4, 21, 11.4, .42], ['L', wins[1][0], FY, 9.4, 21, 11.4, .42], ['R', FX, Y + .94, 10.4, 10, 12.6, .8]];
    K.roofFlat(g, { x: X, y: Y, w: Wd, h: H, z: Z, parapet: 5, col: R.slate, tex: 'stone', wall, cap: T.cream });
    // on the roof: a giant burger, a steel flue and the big sign (dyn lights its bulbs)
    const bx = X + .52, by = Y + .56; K.cyl(g, { x: bx, y: by, r: .06, z: Z, up: 5, col: steel, top: false, ao: false });
    K.cyl(g, { x: bx, y: by, r: .25, z: Z + 5, up: 3.6, col: '#e3a04e', top: false, ao: false }); K.cyl(g, { x: bx, y: by, r: .275, z: Z + 8.6, up: 1.4, col: LF.light, top: false, ao: false });
    K.cyl(g, { x: bx, y: by, r: .26, z: Z + 10, up: 3, col: '#8a4a2c', top: false, ao: false }); K.cyl(g, { x: bx, y: by, r: .28, z: Z + 13, up: 1.1, col: AC.sun, top: false, ao: false }); K.cyl(g, { x: bx, y: by, r: .255, z: Z + 14.1, up: 1.3, col: red, top: false, ao: false });
    K.roofDome(g, { x: bx, y: by, r: .26, z: Z + 15.4, rise: 9, col: '#eaa850' }); { const r = K.rng(4); for (let i = 0; i < 11; i++) { const a = r() * TAU, d = r() * .17, p = pt(bx + Math.cos(a) * d, by + Math.sin(a) * d, Z + 15.4 + 9 * Math.sqrt(1 - (d / .26) * (d / .26))); ell(g, p.x, p.y, 1.1, .6, '#fff4c8', a); } }
    K.cyl(g, { x: X + 2.16, y: Y + .46, r: .1, z: Z, up: 12, col: steel, hoops: [.3, .8], hoopCol: K.shade(steel, -.25), hoopW: .9, top: '#4b4f60', ao: false }); K.roofCone(g, { x: X + 2.16, y: Y + .46, r: .15, z: Z + 14, rise: 4.4, col: K.shade(steel, -.1), tex: 'none', over: 0 });
    for (const a of [.6, 2.2, 3.9, 5.4]) K.line(g, [[X + 2.16 + Math.cos(a) * .08, Y + .46 + Math.sin(a) * .08, Z + 12], [X + 2.16 + Math.cos(a) * .1, Y + .46 + Math.sin(a) * .1, Z + 14.4]], K.shade(steel, -.3), .8);
    m.smoke = [X + 2.16, Y + .46, Z + 15];
    const sx = X + 1.42, sy = FY - .06, sz = Z + 8.5, sw = 46, sh = 13.5;
    for (const dx of [-.5, .5]) K.line(g, [[sx + dx, sy, Z + 5], [sx + dx, sy, sz + 1]], K.shade(steel, -.3), 1.8);
    K.sign(g, 'L', sx, sy, sz, { w: sw, h: sh, text: 'DINER', col: T.cream, ink: red, frame: red, size: 10.5 });
    m.bulbs = { x: sx, y: sy, z: sz, w: sw, h: sh };
    // the terrace: a table under a parasol, a second table, a menu board, planters and a lamp
    table(g, .25, 1.84, .12, T.cream); stool(g, .1, 1.7, red); stool(g, .5, 1.92, red);
    K.line(g, [[.25, 1.84, 8], [.25, 1.84, 23]], T.iron, 1.2); K.roofCone(g, { x: .25, y: 1.84, r: .27, z: 19, rise: 8, col: AC.sun, tex: 'metal', over: 0 }); K.ball(g, .25, 1.84, 28, 1.3, red);
    table(g, 2.24, 1.72, .13, T.cream); stool(g, 2.02, 1.8, AC.sky); stool(g, 2.46, 1.84, AC.sky);
    { const p = pt(2.24, 1.72, 8.6); ell(g, p.x - 2, p.y, 2.4, 1.3, '#fffdf5'); ell(g, p.x - 2, p.y - .6, 1.4, .8, '#e9b25a'); K.cyl(g, { x: 2.3, y: 1.68, r: .022, z: 8.4, up: 3.6, col: red, ao: false }); }
    K.box(g, { x: 1.14, y: 1.8, w: .2, h: .1, up: 11, col: '#3b3550', shadow: true }); K.sign(g, 'L', 1.24, 1.9, 2, { w: 6.6, h: 8.6, col: '#3b3550', frame: W.woodPale, draw: q => { q.fillStyle = '#fffdf5'; q.fillRect(-2, -2.6, 4, .7); q.fillRect(-2, -1, 3, .7); q.fillRect(-2, .6, 3.6, .7); q.fillStyle = AC.sun; q.fillRect(-2, 2.2, 2.4, .7); } });
    K.planter(g, 1.5, 1.93, 1.96, 1.93, { flower: red }); K.pot(g, 1.03, 1.47, { plant: 'topiary', s: .85 }); K.lampPost(g, 2.88, 1.9);
  }, (g, e, t, now, m) => {
    const on = working(e), rp = rpts('diner', e);
    if (rp) {
      // Rendered: smoke from the steel flue (`smoke`). There is no griddle outside, and the windows sit under the awnings,
      // so the steam, the pancake and the window glow are left out. The roof sign carries seven bulbs along its top edge
      // (first at .6, -34.3 map px, then every 4.18, 2.07: read off the picture); while the diner works they chase and the
      // board (its face: 28.4 x 13.75 from the bottom left corner at -1.7, -20) flushes warm in time with them.
      smokeAt(g, rp.smoke, t, on, { r: 3.2 }); if (!on) return;
      const o = gnd({ x: -1.7, y: -20 }); K.on(g, 'L', o[0], o[1], 0, q => { q.fillStyle = K.alpha(AC.sun, .12 + .08 * Math.sin(t * 3.5)); q.fillRect(0, -13.75, 28.4, 13.75); });
      for (let i = 0; i < 7; i++) { if (((i - Math.floor(t * 7)) % 4 + 4) % 4 >= 2) continue; const x = .6 + i * 4.18, y = -34.3 + i * 2.07; dot(g, x, y, 2.6, K.alpha(AC.glow, .5)); dot(g, x, y, 1.3, '#fffbe6'); }
      return;
    }
    smokeOf(g, m, t, on, { r: 3.2 });
    if (on) { glowAll(g, m, t, 4);
      const G0 = m.griddle; plume(g, G0[0], G0[1], G0[2], t, { n: 7, r: 1.8, rise: 13, drift: 4, speed: .5, a: .5 });
      const u = (t * .9) % 1; if (u < .5) { const f = u / .5, p = pt(G0[0] - .05, G0[1] - .1, G0[2] + Math.sin(f * PI) * 11); g.save(); g.translate(p.x, p.y); g.rotate(f * TAU); ell(g, 0, 0, 2.6, 1.2 + Math.abs(Math.cos(f * TAU)) * .6, '#e9b25a'); g.restore(); } }   // a pancake tossed from the griddle
    // The bulbs round the big sign. Closed: all dark amber glass. Open: they chase round the board, two lit runs
    // going clockwise, each lit bulb with a halo, and the board itself flushes warm in time with them.
    const b = m.bulbs; K.on(g, 'L', b.x, b.y, b.z, q => {
      const n = 12, ph = t * 7;
      if (on) { q.fillStyle = K.alpha(AC.sun, .1 + .07 * Math.sin(t * 3.5)); q.fillRect(-b.w / 2, -b.h, b.w, b.h); }
      for (let i = 0; i < n * 2; i++) {
        const top = i < n, k = top ? i : n * 2 - 1 - i, x = -b.w / 2 + 2 + k * (b.w - 4) / (n - 1), y = top ? -b.h - .2 : .2, lit = on && ((i - Math.floor(ph)) % 6 + 6) % 6 < 3;
        if (lit) { q.fillStyle = K.alpha(AC.glow, .5); q.beginPath(); q.arc(x, y, 2.5, 0, TAU); q.fill(); }
        q.fillStyle = lit ? '#fffbe6' : K.shade(AC.orange, -.42); q.beginPath(); q.arc(x, y, lit ? 1.25 : 1.05, 0, TAU); q.fill(); if (!lit) { q.fillStyle = K.alpha(P.light, .35); q.beginPath(); q.arc(x - .3, y - .3, .4, 0, TAU); q.fill(); }
      }
    });
  });

  // ---- loom: the weaving shed ---------------------------------------------------------------------------------------------------
  const DYES = [AC.pink, AC.sky, AC.sun, AC.violet, AC.lime, AC.poppy];
  def('loom', 1, 2, 2, 82, (g, v, m) => {
    const X = .16, Y = .16, Wd = 1.4, H = 1.28, Z = 30, FY = Y + H, FX = X + Wd, wall = W.white;
    K.ground(g, q => { K.top(q, { x: X + .1, y: FY, w: .68, h: 1.96 - FY, col: G.pavement, tex: 'stone', raw: true, rim: false }); yard(q, 1.5, .2, .46, 1.74, K.alpha(G.dirt, .8), 61, [G.soilLight, AC.pink, AC.sky]); });
    K.shadow(g, { x: X, y: Y, w: Wd, h: H, up: 54 });
    K.fence(g, .05, .3, .05, 1.94, { kind: 'picket' });
    K.box(g, { x: X, y: Y, w: Wd, h: H, up: Z, col: wall, tex: 'timber', top: false, base: { up: 5, col: W.stoneWarm }, eave: 6 });
    // the great doorway, open on the loom with its coloured warp (dyn throws the shuttle and beats the reed)
    const DX = X + .47;
    K.on(g, 'L', DX, FY, 0, q => {
      const w = 22, h = 23.5; q.fillStyle = T.wood; q.fillRect(-w / 2 - 1.8, -h - 1.8, w + 3.6, h + 1.8); q.fillStyle = '#4a2f3c'; q.fillRect(-w / 2, -h, w, h);
      const gr = q.createLinearGradient(0, -h, 0, 0); gr.addColorStop(0, 'rgba(42,26,74,.5)'); gr.addColorStop(1, 'rgba(42,26,74,.02)'); q.fillStyle = gr; q.fillRect(-w / 2, -h, w, h);
      q.fillStyle = K.shade(W.woodPale, -.25); q.fillRect(-w / 2, -1.6, w, 1.6);
      q.fillStyle = K.shade(W.woodPale, -.2); q.fillRect(-9.6, -5.4, 19.2, 4);                                                                          // the cloth beam, with the finished cloth rolled on it
      for (let j = 0; j < 9; j++) { q.fillStyle = DYES[(j * 2) % 6]; q.fillRect(-7.9 + j * 1.76, -5.4, 1.76, 3.4); } q.fillStyle = K.alpha(P.light, .4); q.fillRect(-7.9, -5.4, 15.8, .8); q.fillStyle = K.alpha(P.dark, .22); q.fillRect(-7.9, -2.8, 15.8, .8);
      for (let i = 0; i < 16; i++) { q.fillStyle = DYES[i % 6]; q.fillRect(-7.9 + i * .99, -20.4, .78, 11); }                                           // the warp, a thread of every dye
      for (let j = 0; j < 4; j++) { q.fillStyle = DYES[(j * 2 + 1) % 6]; q.fillRect(-8, -9.4 + j * 1, 16, 1); }                                        // the cloth being woven
      q.fillStyle = W.woodPale; q.fillRect(-10.4, -21.6, 2, 21.6); q.fillRect(8.4, -21.6, 2, 21.6); q.fillRect(-11, -22.6, 22, 2.2); q.fillRect(-8.6, -15.6, 17.2, .9);   // the frame and the heddle bar
      q.fillStyle = K.alpha(P.light, .4); q.fillRect(-10.4, -21.6, .7, 21.6); q.fillRect(-11, -22.6, 22, .6);
    });
    m.loom = [DX, FY];
    K.window(g, 'L', X + 1.2, FY, 10, { w: 8.4, h: 12, box: AC.pink });
    K.on(g, 'L', X + 1.2, FY, 10, q => { for (let i = 0; i < 4; i++) { q.fillStyle = DYES[(i * 2 + 1) % 6]; q.fillRect(-3.9 + i * 2, -11.4, 1.7, 6 + (i % 2) * 2.4); q.fillStyle = K.alpha(P.light, .4); q.fillRect(-3.9 + i * 2, -11.4, .6, 6 + (i % 2) * 2.4); } q.fillStyle = T.wood; q.fillRect(-4.2, -12, 8.4, .9); });   // scarves hung in the window
    K.hangSign(g, 'L', X + .98, FY, Z - 3, { len: .3, w: 9.5, h: 9.5, shape: 'round', col: T.cream, frame: R.plum, draw: q => { q.fillStyle = AC.pink; q.beginPath(); q.arc(-.4, .6, 2.8, 0, TAU); q.fill(); q.strokeStyle = K.shade(AC.pink, -.25); q.lineWidth = .6; for (const k of [-1.2, 0, 1.2]) { q.beginPath(); q.arc(-.4 + k, .6 - 3.6, 4.6, PI * .32, PI * .68); q.stroke(); } q.strokeStyle = T.wood; q.lineWidth = .8; q.beginPath(); q.moveTo(-3.2, 3.2); q.lineTo(3.2, -2.8); q.stroke(); } });
    K.window(g, 'R', FX, Y + .42, 10, { w: 10, h: 12, shutters: R.plum, curtain: AC.pink }); K.vine(g, 'R', FX, Y + 1.06, 0, { w: 13, h: 26, flower: AC.violet });
    const roof = K.roofGable(g, { x: X, y: Y, w: Wd, h: H, z: Z, rise: 25, axis: 'y', col: R.plum, tex: 'slate', wall, wallTex: 'timber', trim: T.cream });
    K.sign(g, 'L', X + Wd / 2, FY + .1, Z - .4, { w: 31, h: 8.6, text: 'WEAVER', col: R.plum, ink: T.cream, frame: T.gold, size: 6.4 });                              // the fascia board on the eave
    K.sign(g, 'L', X + Wd / 2, FY, Z + 10, { w: 11.5, h: 11.5, shape: 'round', col: T.cream, frame: T.gold, draw: q => {                                             // the emblem in the gable: a ball of yarn and a shuttle
      q.fillStyle = K.shade(AC.pink, -.2); q.beginPath(); q.arc(-.3, -.5, 3.5, 0, TAU); q.fill(); q.fillStyle = AC.pink; q.beginPath(); q.arc(-.6, -.8, 3.1, 0, TAU); q.fill();
      q.strokeStyle = K.shade(AC.pink, .45); q.lineWidth = .6; for (const k of [-1.6, 0, 1.6]) { q.beginPath(); q.arc(-.6 + k, -.8 - 4, 5, PI * .3, PI * .7); q.stroke(); } q.strokeStyle = K.shade(AC.pink, -.3); q.beginPath(); q.arc(-4.6, -.8, 5, -.5, .5); q.stroke();
      q.fillStyle = W.woodDark; q.beginPath(); q.moveTo(-4.4, 3.2); q.quadraticCurveTo(0, 1.4, 4.4, 3.2); q.quadraticCurveTo(0, 5, -4.4, 3.2); q.fill(); q.fillStyle = AC.sky; q.fillRect(-1.6, 2.7, 3.2, 1); } });
    const ch = K.chimney(g, { x: FX - .3, y: Y + .42, roof, up: 11, col: W.stone, tex: 'stone' }); m.smoke = [ch.x, ch.y, ch.z + 2]; m.win = [['R', FX, Y + .42, 10, 10, 12, .6], ['L', X + 1.2, FY, 10, 8.4, 12, .4]];
    K.dormer(g, roof, { side: 'R', x: FX - .2, y: Y + .92, w: .44, up: 9, rise: 6, col: wall, roofCol: K.shade(R.plum, -.08) });
    // the dye yard on the right: three vats, and a line of dyed cloth (dyn hangs the cloth)
    for (const [x, y, c] of [[1.72, .36, AC.violet], [1.84, .62, AC.pink], [1.72, .86, AC.sky]]) K.cyl(g, { x, y, r: .1, r2: .115, up: 7.5, col: W.woodPale, staves: 8, hoops: [.25, .8], top: c, shadow: true });
    for (const y of [1.08, 1.92]) { K.shadowRound(g, 1.9, y, .04, 12); K.line(g, [[1.9, y, 0], [1.9, y, 19]], W.woodDark, 2); K.ball(g, 1.9, y, 19.6, 1.4, W.woodPale); }
    m.line = [1.9, 1.08, 1.92, 18];
    // wool bales, a basket of yarn, a spinning wheel (dyn turns the wheel)
    woolBale(g, 1.04, 1.83, { seed: 4 }); woolBale(g, 1.34, 1.86, { s: .95, seed: 7, tie: AC.sky });
    K.cyl(g, { x: .22, y: 1.78, r: .11, r2: .135, up: 5.4, col: '#c99a4e', staves: 9, hoops: [.5], hoopCol: '#a8743f', hoopW: .8, top: '#8a6a34', shadow: true });
    for (const [dx, dy, c] of [[-.05, -.02, AC.pink], [.05, -.03, AC.sky], [0, .05, AC.sun], [-.01, -.0, AC.violet]]) K.ball(g, .22 + dx, 1.78 + dy, 7.2 + (c === AC.violet ? 2.4 : 0), 2.5, c);
    K.box(g, { x: 1.5, y: 1.52, w: .1, h: .42, up: 3.2, col: W.wood, shadow: true }); K.line(g, [[1.55, 1.64, 3], [1.55, 1.64, 14]], W.woodDark, 1.8); K.line(g, [[1.55, 1.9, 3], [1.55, 1.9, 10]], W.woodDark, 1.5); K.ball(g, 1.55, 1.9, 11.2, 2, '#fff8ea');
    m.wheel = [1.55, 1.64, 12.6]; m.bobbin = [1.55, 1.9, 11.2];
    K.pot(g, 1.15, 1.52, { flower: AC.violet, s: .8 }); K.tuft(g, 1.94, .3); K.tuft(g, .2, 1.52, { s: .8 });
  }, (g, e, t, now, m) => {
    const rp = rpts('loom', e);
    if (rp) {
      // Rendered: the washing line with its cloth and the spinning wheel are in the picture, and there is no chimney, so
      // none of them is drawn here. While weaving, the two panes of the right-hand wall are lit (bottom middles at
      // 19.7, 24.4 and 32.7, 17.9 map px, 9 wide) and the loom on the porch works: its fell (where warp meets cloth) runs
      // in the plane of the left wall from -15, 25.8 for 11.7 px; the shuttle flies along it, the reed beats, the heddles shift.
      if (!working(e)) return;
      for (const [x, y, sd] of [[19.7, 24.4, 3], [32.7, 17.9, 9]]) { const q = gnd({ x, y }); paneGlow(g, 'R', q[0], q[1], 0, 8.4, 10.6, t, 5 + sd, .6); }
      const o = gnd({ x: -15, y: 25.8 }), Wl = 11.7;
      K.on(g, 'L', o[0], o[1], 0, q => {
        const hd = Math.sin(t * 5.2) * 1.2; q.fillStyle = W.woodPale; q.fillRect(.4, -7.2 + hd, Wl - .8, .55); q.fillStyle = K.shade(W.woodPale, -.2); q.fillRect(.4, -5 - hd, Wl - .8, .55);
        const u = (t * 1.65) % 2, f = u < 1 ? u : 2 - u, x = 1.6 + ease(f) * (Wl - 3.2), c = DYES[Math.floor(t * 1.65 / 2) % 6];
        q.strokeStyle = c; q.lineWidth = .7; q.beginPath(); q.moveTo(u < 1 ? .4 : Wl - .4, -.9); q.lineTo(x, -.9); q.stroke();
        q.fillStyle = '#fffbe6'; q.beginPath(); q.moveTo(x - 2.2, -.9); q.quadraticCurveTo(x, -2.3, x + 2.2, -.9); q.quadraticCurveTo(x, .3, x - 2.2, -.9); q.fill(); q.fillStyle = c; q.fillRect(x - .8, -1.3, 1.6, .8);
        q.fillStyle = W.wood; q.fillRect(.4, -.4 - Math.abs(Math.sin(t * 1.65 * PI)) * 2, Wl - .8, 1);
      });
      return;
    }
    const on = working(e), s = mem(e), dt = s.t == null ? 0 : clamp(t - s.t, 0, .1); s.t = t; s.ang = ((s.ang == null ? .5 : s.ang) + dt * (on ? 5.5 : 0)) % TAU;   // the wheel stands still when nobody is spinning
    smokeOf(g, m, t, on, { r: 3 });
    if (on) { glowAll(g, m, t, 5);
      // Weaving: a lamp is lit inside, the two heddle bars rise and fall against each other, the shuttle flies from side
      // to side trailing its thread, and the reed beats each pick home.
      K.on(g, 'L', m.loom[0], m.loom[1], 0, q => {
        q.fillStyle = K.alpha(AC.glow, .17 + .04 * Math.sin(t * 7)); q.fillRect(-11, -23.5, 22, 23.5);
        const hd = Math.sin(t * 5.2) * 1.7; q.fillStyle = W.woodPale; q.fillRect(-8.6, -17 + hd, 17.2, 1.2); q.fillStyle = K.shade(W.woodPale, -.2); q.fillRect(-8.6, -14.4 - hd, 17.2, 1.2);
        const u = (t * 1.65) % 2, f = u < 1 ? u : 2 - u, x = -6.6 + ease(f) * 13.2, c = DYES[Math.floor(t * 1.65 / 2) % 6];
        q.strokeStyle = c; q.lineWidth = .8; q.beginPath(); q.moveTo(u < 1 ? -8 : 8, -10.6); q.lineTo(x, -10.6); q.stroke();
        q.fillStyle = '#fffbe6'; q.beginPath(); q.moveTo(x - 3.2, -10.6); q.quadraticCurveTo(x, -12.6, x + 3.2, -10.6); q.quadraticCurveTo(x, -8.8, x - 3.2, -10.6); q.fill(); q.fillStyle = c; q.fillRect(x - 1.1, -11.2, 2.2, 1.2);
        q.fillStyle = W.wood; q.fillRect(-8.6, -9.4 - Math.abs(Math.sin(t * 1.65 * PI)) * 2.6, 17.2, 1.3);
      }); }
    const L = m.line, n = 5;                                                           // cloth on the line, each piece swinging a little out of step
    K.line(g, [[L[0], L[1], L[3]], [L[0], (L[1] + L[2]) / 2, L[3] - 1.6], [L[0], L[2], L[3]]], K.shade(W.woodPale, .2), .7);
    for (let i = 0; i < n; i++) { const f0 = .08 + i * .17, f1 = f0 + .14, sag = f => L[3] - 1.6 * Math.sin(f * PI), sw = K.sway(t, i * 3.1 + idOf(e), .05), len = 9 + (i % 2) * 3, c = DYES[(i + (idOf(e) % 5)) % 6];
      const y0 = lerp(L[1], L[2], f0), y1 = lerp(L[1], L[2], f1); K.face(g, [[L[0], y0, sag(f0)], [L[0], y1, sag(f1)], [L[0] + sw, y1 + sw * .4, sag(f1) - len], [L[0] + sw, y0 + sw * .4, sag(f0) - len]], K.shade(c, -.12 + sw * 2));
      K.line(g, [[L[0], y0, sag(f0)], [L[0], y1, sag(f1)]], K.shade(c, .3), .8); }
    // The spinning wheel: a stout rim with a painted pink felloe and a brass stud, so that its turning shows at any
    // size; while it spins the spokes blur into a pale disc, the drive band runs to the bobbin and the yarn on the
    // bobbin wobbles.
    const wv = m.wheel, bb = m.bobbin, wp = pt(wv[0], wv[1], wv[2]), bp = pt(bb[0], bb[1], bb[2]);
    seg(g, wp.x - 1, wp.y - 6.6, bp.x, bp.y - 1.8, K.alpha('#fff8ea', .9), .6); seg(g, wp.x - 2.2, wp.y + 6.2, bp.x, bp.y + 1.8, K.alpha('#fff8ea', .9), .6);
    K.on(g, 'R', wv[0], wv[1], wv[2], q => {
      const Rw = 7.2;
      if (on) { q.fillStyle = K.alpha('#fff8ea', .3); q.beginPath(); q.arc(0, 0, Rw - 1, 0, TAU); q.fill(); }
      q.strokeStyle = K.shade(W.woodDark, -.2); q.lineWidth = 2.2; q.beginPath(); q.arc(0, 0, Rw, 0, TAU); q.stroke(); q.strokeStyle = W.woodPale; q.lineWidth = .8; q.beginPath(); q.arc(0, 0, Rw - .9, 0, TAU); q.stroke();
      q.rotate(s.ang); q.strokeStyle = AC.pink; q.lineWidth = 2.2; q.beginPath(); q.arc(0, 0, Rw, -.5, .5); q.stroke(); q.beginPath(); q.arc(0, 0, Rw, PI - .5, PI + .5); q.stroke();
      q.strokeStyle = on ? K.alpha(W.wood, .55) : W.wood; q.lineWidth = 1; q.beginPath(); for (let k = 0; k < 3; k++) { q.moveTo(-Math.cos(k * 1.047) * (Rw - 1), -Math.sin(k * 1.047) * (Rw - 1)); q.lineTo(Math.cos(k * 1.047) * (Rw - 1), Math.sin(k * 1.047) * (Rw - 1)); } q.stroke();
      q.fillStyle = T.gold; q.beginPath(); q.arc(Rw, 0, 1.1, 0, TAU); q.fill(); q.fillStyle = W.woodDark; q.beginPath(); q.arc(0, 0, 1.5, 0, TAU); q.fill();
    });
    if (on) { const w = Math.sin(t * 11) * .7; ell(g, bp.x + w * .4, bp.y, 2.3 + Math.abs(w) * .4, 2.1, AC.pink); ell(g, bp.x - .5, bp.y - .6, 1, .8, '#ffc4dc'); }
  });

  // ===================================================================================================================
  // BARN: the big red gambrel barn, the storage landmark. Its gable front faces down-left with the great doors half
  // open on the hay inside and a loft door above; a stave silo, a hay shelter and a loaded cart stand round it.
  // ===================================================================================================================
  def('barn', 1, 3, 3, 108, (g, v, m) => {
    const X = .18, Y = .16, Wd = 1.94, H = 2.08, Z = 33, FY = Y + H, FX = X + Wd, red = W.barnRed, wh = T.white, rc = K.shade(K.mix(R.cocoa, R.honey, .34), .1), mid = X + Wd / 2;   // warm cedar shingles: the big right-hand slope lies in shade, so it needs a light, warm colour to sit beside the red
    K.ground(g, q => { yard(q, .1, FY - .1, 2.1, 3.04 - FY, G.dirt, 71, [R.straw, G.soilLight, K.shade(G.dirt, -.2)]); yard(q, FX - .1, .9, 1.0, 2.0, K.alpha(G.dirt, .85), 72, [R.straw, '#fff0a8', G.soilLight]); });
    K.shadow(g, { x: X, y: Y, w: Wd, h: H, up: 74 });
    K.box(g, { x: X, y: Y, w: Wd, h: H, up: Z, col: red, tex: 'plank', top: false, base: { up: 5, col: W.stone }, eave: 5 });
    corners(g, X, Y, Wd, H, Z, wh, 5);
    // the great doors on the gable front: the left leaf shut, the right one slid open on the hay
    K.on(g, 'L', mid, FY, 0, q => {
      const w = 32, h = 25, dr = K.shade(red, -.1); q.fillStyle = wh; q.fillRect(-w / 2 - 1.8, -h - 1.8, w + 3.6, h + 1.8);
      q.fillStyle = '#3f2733'; q.fillRect(-w / 2, -h, w, h); const gr = q.createLinearGradient(0, -h, 0, 0); gr.addColorStop(0, 'rgba(42,26,74,.5)'); gr.addColorStop(1, 'rgba(42,26,74,0)'); q.fillStyle = gr; q.fillRect(-w / 2, -h, w, h);
      for (const [bx, by, bw] of [[1, 0, 9], [10.2, 0, 5.8], [3, -7, 9], [5, -14, 7]]) { q.fillStyle = K.shade(R.straw, -.12); q.fillRect(bx, by - 7, bw, 7); q.fillStyle = K.shade(R.straw, .12); q.fillRect(bx, by - 7, bw, 1.4); q.fillStyle = K.alpha(P.dark, .25); q.fillRect(bx + bw - .7, by - 7, .7, 7); q.fillRect(bx, by - .7, bw, .7); q.fillStyle = K.shade(R.straw, -.4); q.fillRect(bx + bw * .3, by - 7, .7, 7); q.fillRect(bx + bw * .7, by - 7, .7, 7); }
      q.fillStyle = R.straw; for (let i = 0; i < 9; i++) q.fillRect(i * 1.9, -1.4 - (i * 5 % 3), 1, 1.8);
      const leafAt = x0 => { q.save(); q.translate(x0, 0); q.fillStyle = dr; q.fillRect(0, -h, w / 2, h); K.wallTex(q, 'plank', w / 2, h, dr, 4); q.strokeStyle = wh; q.lineWidth = 1.7; q.lineCap = 'butt'; q.strokeRect(.9, -h + .9, w / 2 - 1.8, h - 1.8); q.beginPath(); q.moveTo(.9, -h + .9); q.lineTo(w / 2 - .9, -.9); q.moveTo(w / 2 - .9, -h + .9); q.lineTo(.9, -.9); q.stroke(); q.restore(); };
      leafAt(-w / 2); q.fillStyle = K.alpha(P.dark, .3); q.fillRect(0, -h, 1.4, h); leafAt(w / 2 - 4.5);                                            // the open leaf has slid to the right, over the wall
      q.fillStyle = T.iron; q.fillRect(-w / 2 - 2, -h - 2.6, w + 16, 1.2);                                                                           // door rail
    });
    K.window(g, 'L', X + .2, FY, 11, { w: 6, h: 8, frame: wh });
    K.wallLamp(g, 'L', X + .36, FY, 22);
    K.window(g, 'R', FX, 1.0, 11, { w: 10, h: 11, frame: wh, mull: [1, 1], box: AC.sun });                                                    // in the strip of red wall between the silo and the hay shelter
    const roof = K.roofGambrel(g, { x: X, y: Y, w: Wd, h: H, z: Z, rise: 37, axis: 'y', over: .12, col: rc, tex: 'shingle', wall: red, wallTex: 'plank', trim: wh });
    // the hay-loft dormer on the big slope, in barn red with white trim, and a white painted band along the break of the roof
    K.dormer(g, roof, { side: 'R', x: FX - .03, y: 1.36, w: .56, up: 12.5, rise: 7, col: red, roofCol: K.shade(rc, -.1), roofTex: 'shingle', trim: wh, window: { frame: wh, mull: [1, 1], w: 9, h: 8.4 } });
    { const kx = X + Wd * .8, kz = Z + 37 * .62; K.line(g, [[kx, Y - .12, kz + .4], [kx, FY + .12, kz + .4]], K.alpha(wh, .85), 1.5); }
    // in the gable: the loft door open on more hay, the hoist beam and an apple for Appletown
    K.on(g, 'L', mid, FY, Z + 2.4, q => {
      const w = 13, h = 13.5, dr = K.shade(red, -.1); q.fillStyle = wh; q.fillRect(-w / 2 - 1.5, -h - 1.5, w + 3, h + 3); q.fillStyle = '#3f2733'; q.fillRect(-w / 2, -h, w, h);
      q.fillStyle = K.shade(R.straw, -.15); q.beginPath(); q.ellipse(0, 0, w / 2, 8, 0, PI, 0); q.fill(); q.fillStyle = R.straw; q.beginPath(); q.ellipse(-1.4, 0, w / 2 - 1.6, 6.4, 0, PI, 0); q.fill();
      q.strokeStyle = K.shade(R.straw, .3); q.lineWidth = .7; for (let i = 0; i < 7; i++) { q.beginPath(); q.moveTo(-5 + i * 1.7, -1); q.lineTo(-6 + i * 2, 2.4 + (i % 2)); q.stroke(); }
      for (const s of [-1, 1]) { q.save(); q.translate(s * (w / 2 + 1.5), 0); q.fillStyle = dr; q.fillRect(s < 0 ? -6 : 0, -h, 6, h); q.strokeStyle = wh; q.lineWidth = 1.1; q.strokeRect((s < 0 ? -6 : 0) + .6, -h + .6, 4.8, h - 1.2); q.beginPath(); q.moveTo((s < 0 ? -6 : 0) + .6, -h + .6); q.lineTo((s < 0 ? -6 : 0) + 5.4, -.6); q.stroke(); q.restore(); }
    });
    K.sign(g, 'L', mid, FY, Z + 20.5, { w: 11, h: 11, shape: 'round', col: T.cream, frame: wh, draw: q => { q.fillStyle = AC.poppy; q.beginPath(); q.arc(-1.3, .8, 2.7, 0, TAU); q.arc(1.3, .8, 2.7, 0, TAU); q.fill(); q.fillStyle = '#ff9a8a'; q.beginPath(); q.arc(-1.9, -.2, .9, 0, TAU); q.fill(); q.strokeStyle = T.wood; q.lineWidth = .9; q.beginPath(); q.moveTo(0, -1.4); q.lineTo(.5, -3.6); q.stroke(); q.fillStyle = LF.mid; q.beginPath(); q.ellipse(2, -3.2, 1.7, .9, -.5, 0, TAU); q.fill(); } });
    K.line(g, [[mid, FY - .02, Z + 18], [mid, FY + .3, Z + 18]], T.wood, 2.4); K.line(g, [[mid, FY, Z + 18.8], [mid, FY + .3, Z + 18.8]], K.shade(W.woodPale, .1), .7);
    m.hoist = [mid, FY + .27, Z + 17.4];
    // cupola on the ridge (dyn turns the weathervane)
    const ux = mid, uy = Y + .86, uz = roof.top - 3;
    K.box(g, { x: ux - .17, y: uy - .17, w: .34, h: .34, z: uz, up: 10, col: wh, tex: 'siding', top: false, ao: false });
    for (const sd of ['L', 'R']) K.on(g, sd, sd === 'L' ? ux : ux + .17, sd === 'L' ? uy + .17 : uy, uz + 2.4, q => { q.fillStyle = K.shade(red, sd === 'R' ? -.3 : -.1); q.fillRect(-3.4, -6.2, 6.8, 6.2); q.fillStyle = K.alpha(P.light, .4); for (let k = 0; k < 3; k++) q.fillRect(-3.4, -5.6 + k * 2, 6.8, .7); });
    K.roofHip(g, { x: ux - .22, y: uy - .22, w: .44, h: .44, z: uz + 10, rise: 9, col: rc, tex: 'none', over: .03, trim: wh });
    K.line(g, [[ux, uy, uz + 19], [ux, uy, uz + 28]], T.iron, 1.1); K.ball(g, ux, uy, uz + 20.4, 1.5, T.gold);
    for (const [dx, dy] of [[.1, 0], [0, .1], [-.1, 0], [0, -.1]]) K.line(g, [[ux, uy, uz + 23], [ux + dx, uy + dy, uz + 23]], T.iron, .8);
    m.vane = [ux, uy, uz + 27];
    // the silo
    const sx = 2.6, sy = .56, sr = .31, sh = 64;
    K.shadowRound(g, sx, sy, sr, 80);
    K.cyl(g, { x: sx, y: sy, r: sr + .03, up: 5, col: W.stone, tex: 'stone', top: false });
    K.cyl(g, { x: sx, y: sy, r: sr, z: 5, up: sh - 5, col: W.butter, staves: 14, hoops: [.08, .3, .52, .74, .95], hoopCol: K.shade(W.wood, -.1), hoopW: 1.3, top: false, ao: false });
    K.roofDome(g, { x: sx, y: sy, r: sr + .03, z: sh, rise: 13, col: R.poppy, ribs: 6, finial: T.gold });
    K.window(g, 'L', sx, sy + sr - .01, 40, { w: 5.5, h: 7, shape: 'arch', frame: wh, sill: false });
    for (let k = 0; k < 14; k++) K.line(g, [[sx + sr + .005, sy - .1, 6 + k * 4.2], [sx + sr - .03, sy + .06, 6 + k * 4.2]], K.shade(W.woodDark, -.1), .9);
    K.line(g, [[sx + sr + .005, sy - .1, 5], [sx + sr + .005, sy - .1, sh]], K.shade(W.woodDark, -.1), .9); K.line(g, [[sx + sr - .03, sy + .06, 5], [sx + sr - .03, sy + .06, sh]], K.shade(W.woodDark, -.1), .9);
    // the hay shelter along the right wall
    // a rain barrel and a heap of loose hay with a fork in it, low against the open wall
    K.barrel(g, FX + .16, .78, { s: .9 }); hayHeap(g, FX + .44, 1.12, 9, 6.5, 6); { const p = pt(FX + .5, 1.12, 5); seg(g, p.x, p.y, p.x + 5, p.y - 12, W.woodPale, 1.2); for (const k of [-1, 0, 1]) seg(g, p.x, p.y, p.x - 1.2 + k * 1.4, p.y + 3.4, T.iron, .8); }
    // the hay shelter: short, at the near end of the right wall, so most of that wall stays in view
    const HX = FX, HY = 1.56, HW = .7, HH = .6, HZ = 15;
    K.shadow(g, { x: HX, y: HY, w: HW, h: HH, up: 18 });
    K.box(g, { x: HX + HW - .07, y: HY, w: .07, h: .07, up: HZ, col: W.woodDark });
    K.hay(g, HX + .24, HY + .16); K.hay(g, HX + .24, HY + .42); K.hay(g, HX + .24, HY + .29, { z: 8, s: .95 });
    K.sack(g, HX + .56, HY + .2); K.sack(g, HX + .62, HY + .42, { col: '#f4ead0', s: .9 });
    K.box(g, { x: HX + HW - .07, y: HY + HH - .07, w: .07, h: .07, up: HZ, col: W.woodDark });
    K.roofShed(g, { x: HX, y: HY, w: HW, h: HH, z: HZ, rise: 8, axis: 'y', low: 'front', over: .07, col: R.moss, tex: 'shingle', trim: wh });
    // in front: the hay cart, crates of apples, churns, a pitchfork, sunflowers and a bit of fence
    sunflower(g, .1, 1.9, 22, 3); sunflower(g, .08, 2.14, 18, 6);
    const cxm = .1, cym = 2.6; K.shadow(g, { x: cxm, y: cym, w: .66, h: .26, up: 12 });
    K.box(g, { x: cxm, y: cym, w: .66, h: .26, z: 4.4, up: 5.4, col: W.boardBlue, tex: 'siding', ao: false, top: K.shade(W.woodDark, -.1) });
    hayHeap(g, cxm + .33, cym + .13, 11, 9, 5, 9);
    for (const dx of [.14, .52]) K.on(g, 'L', cxm + dx, cym + .265, 0, q => { q.fillStyle = W.woodDark; q.beginPath(); q.arc(0, -4.6, 4.6, 0, TAU); q.fill(); q.fillStyle = AC.sun; q.beginPath(); q.arc(0, -4.6, 3.2, 0, TAU); q.fill(); q.fillStyle = W.woodDark; q.fillRect(-.55, -7.8, 1.1, 6.4); q.fillRect(-3.2, -5.15, 6.4, 1.1); q.beginPath(); q.arc(0, -4.6, 1.1, 0, TAU); q.fill(); });
    K.line(g, [[cxm + .66, cym + .08, 6], [cxm + .98, cym + .08, 2]], W.woodDark, 1.5); K.line(g, [[cxm + .66, cym + .2, 6], [cxm + .98, cym + .2, 2]], W.woodDark, 1.5);
    K.line(g, [[X + .38, FY + .03, 0], [X + .3, FY, 21]], W.woodPale, 1.3); for (const k of [-1, 0, 1]) K.line(g, [[X + .3, FY, 21], [X + .3 + k * .035, FY, 26.5]], T.iron, .8);
    const ap = (tx, ty, z) => { K.crate(g, tx, ty, { z }); const p = pt(tx, ty, (z || 0) + 8.5); for (const [dx, dy, c] of [[-2.4, -.4, AC.poppy], [0, .7, '#ff6a45'], [2.3, -.3, AC.poppy], [-.4, -1.5, '#ffb03c'], [1.3, 1.6, AC.poppy]]) fruit(g, p.x + dx, p.y + dy - .8, 1.6, c); };
    ap(2.0, 2.44); ap(2.3, 2.5); ap(2.14, 2.47, 8.5); ap(1.86, 2.78);
    K.milkCan(g, 2.48, 2.3); K.milkCan(g, 2.66, 2.36, { s: .9 }); K.pot(g, X + .1, FY + .12, { flower: AC.sun }); K.pot(g, FX - .06, FY + .14, { flower: AC.poppy });
    K.fence(g, 2.94, 2.3, 2.94, 2.94, { kind: 'rail' }); K.fence(g, 2.16, 2.94, 2.94, 2.94, { kind: 'rail' });
    K.bush(g, 2.7, 2.7, { r: 6.5, flower: AC.sun }); K.tuft(g, 1.3, 2.8); K.tuft(g, .9, 2.92); K.flowers(g, 2.3, 2.76, { n: 4, r: .1, cols: [AC.white, AC.pink] });
  }, (g, e, t, now, m) => {
    // the weathervane swings in the wind; a bale hangs from the hoist and turns a little
    const rp = rpts('barn', e);
    if (rp) {
      // Rendered: the weathervane is modelled on the cupola, so it is not drawn again. The hoist beam over the loft door
      // ends in a rope and a hook (hook at -42.7, 8.6 map px, read off the picture); the bale hangs from that hook.
      const sw = K.sway(t, 3, 1), hx = -42.7, hy = 8.6, by = hy + 5;
      seg(g, hx, hy, hx + sw, by, K.shade(W.woodPale, -.2), .8);
      g.fillStyle = K.shade(R.straw, -.2); g.fillRect(hx + sw - 3.6, by, 7.2, 5); g.fillStyle = R.straw; g.fillRect(hx + sw - 3.6, by, 5.4, 5); g.fillStyle = K.shade(R.straw, .25); g.fillRect(hx + sw - 3.6, by, 7.2, 1); g.fillStyle = K.shade(R.straw, -.45); g.fillRect(hx + sw - 1.7, by, .6, 5); g.fillRect(hx + sw + 1.2, by, .6, 5);
      return;
    }
    const V = m.vane, a = .9 + .7 * Math.sin(t * .45) + .22 * Math.sin(t * 1.9), c = Math.cos(a), s = Math.sin(a), L = .2;
    K.line(g, [[V[0] - c * L, V[1] - s * L, V[2]], [V[0] + c * L, V[1] + s * L, V[2]]], T.iron, 1.3);
    K.face(g, [[V[0] + c * L * 1.25, V[1] + s * L * 1.25, V[2]], [V[0] + c * L * .7, V[1] + s * L * .7, V[2] + 2.6], [V[0] + c * L * .7, V[1] + s * L * .7, V[2] - 2.6]], T.gold);
    K.face(g, [[V[0] - c * L * .6, V[1] - s * L * .6, V[2]], [V[0] - c * L * 1.2, V[1] - s * L * 1.2, V[2] + 3.4], [V[0] - c * L * 1.2, V[1] - s * L * 1.2, V[2] - 3.4]], AC.poppy);
    const Hh = m.hoist, sw = K.sway(t, 3, 1.6), p0 = pt(Hh[0], Hh[1], Hh[2]), by = p0.y + 13;
    seg(g, p0.x, p0.y, p0.x + sw, by, K.shade(W.woodPale, -.2), .8);
    g.fillStyle = K.shade(R.straw, -.2); g.fillRect(p0.x + sw - 4.4, by, 8.8, 6); g.fillStyle = R.straw; g.fillRect(p0.x + sw - 4.4, by, 6.6, 6); g.fillStyle = K.shade(R.straw, .25); g.fillRect(p0.x + sw - 4.4, by, 8.8, 1.2); g.fillStyle = K.shade(R.straw, -.45); g.fillRect(p0.x + sw - 2, by, .7, 6); g.fillRect(p0.x + sw + 1.6, by, .7, 6);
  });

  A.farm = { plant: plantSpr, marker: markerSpr, animal: typeof animalSpr === 'function' ? animalSpr : null, product: typeof productSpr === 'function' ? productSpr : null };
})();
