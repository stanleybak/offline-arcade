'use strict';
/* =====================================================================================================================
   art_town.js: the town buildings of Appletown, drawn with K (js/isokit.js) to the rules of dev/STYLE.md.
   Gallery with every type and variant: dev/town.html.

   Fills ART[type] = { variants, sprite(variant) -> K sprite (cached), dyn(g, e, t, now) } for
     cottage (4 variants), townhouse (3), villa (3), park, school, clinic, library, hall, market, dig, puzzle.
   The engine picks variant = e.id % variants. dyn is drawn right after the sprite with the origin on the building's
   north corner; it draws only the moving parts (smoke, flags, water, washing, clock hands, birds).
   Every design here is our own.

   Rendered pictures: when js/art_render.js has put a rendered picture in place of a variant's code-drawn sprite, the
   moving parts above would sit in the wrong place or repeat what the picture already shows (its flags, signs, clock,
   bell, lamps). For that variant dyn then draws only the short list given as the last argument of def (smoke from the
   recorded chimney point, lamp glow, fountain water ...), placed on the points of img/sprites.json. Until the picture
   has loaded, or if it failed, the code-drawn sprite is on screen and dyn draws everything as before.
   ===================================================================================================================== */
(() => {
  if (typeof K === 'undefined') return;
  let A; try { A = (typeof ART !== 'undefined' && ART) ? ART : null; } catch (e) { A = null; }
  if (!A) A = window.ART = window.ART || {};
  const P = K.PAL, PI = Math.PI, pt = K.pt, W = P.wall, R = P.roof, T = P.trim, D = P.door, AC = P.accent, G = P.ground, LF = P.leaf;

  // def(type, variants, w, h, up, draw(g, v, m), dyn(g, m, t, e, now, v)): registers one building type. draw fills the
  // cached sprite of variant v and notes in m where its moving parts are; dyn reads m back.
  // rdyn(g, p, t, e, now, rv), optional: the moving parts over the rendered picture of variant rv; p = its recorded
  // points {name: {x, y}} in map pixels from the anchor (the origin). Without rdyn nothing moves on a rendered picture.
  function def(type, n, w, h, up, draw, dyn, opt, rdyn) {
    const c = [], norm = v => (((v | 0) % n) + n) % n;
    const sprite = v => { v = norm(v); if (!c[v]) { const m = { smoke: [] }, s = K.sprite(w, h, up, g => draw(g, v, g.re ? { smoke: [] } : m), opt); s.m = m; c[v] = s; } return c[v]; };
    A[type] = { variants: n, sprite, dyn: (g, e, t, now) => {
      const a = A[type], st = a && a._render; let v = norm(e && e.id);
      if (st) {                                                       // art_render.js has taken this type over: it now has a.variants rendered variants
        const rn = (a.variants | 0) || 1, rv = ((((e && e.id) | 0) % rn) + rn) % rn;
        if (st.got && st.got[rv]) { if (rdyn) rdyn(g, (a.points && a.points[rv]) || {}, t || 0, e || {}, now || Date.now(), rv); return; }
        v = norm(rv);                                                 // picture not in use: art_render shows the code sprite of this number
      }
      dyn(g, sprite(v).m, t || 0, e || {}, now || Date.now(), v);
    } };
  }

  // -------------------------------------------------------------------------------------------------------------------
  // Shared static pieces
  // -------------------------------------------------------------------------------------------------------------------
  const poly2 = (g, pts, col) => { g.fillStyle = col; g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.closePath(); g.fill(); };
  // a paved or trodden patch on the ground layer
  const pave = (g, x, y, w, h, col, tex) => K.ground(g, q => K.top(q, { x, y, w, h, col: col || G.pavement, tex: tex === undefined ? 'stone' : tex, raw: true, rim: false, seed: 11 }));
  // a railing (balcony, bridge, roof terrace) between two points at height z
  function rail(g, x0, y0, x1, y1, z, up, col, lw) {
    const at = (f, zz) => [x0 + (x1 - x0) * f, y0 + (y1 - y0) * f, zz], n = Math.max(2, Math.round(Math.hypot(x1 - x0, y1 - y0) * 32 / 3.2));
    col = col || T.iron; for (let i = 0; i <= n; i++) K.line(g, [at(i / n, z), at(i / n, z + up)], col, lw || .9);
    K.line(g, [at(0, z + up), at(1, z + up)], col, 1.5); K.line(g, [at(0, z + 1), at(1, z + 1)], col, 1);
  }
  // a balcony on a wall: side 'L' (plane ty) or 'R' (plane tx); w in wall px, out in tiles
  function balcony(g, side, tx, ty, z, w, out, o) {
    o = o || {}; const hw = w / 64, col = o.col || T.stone, rc = o.rail || T.iron, up = o.up || 7;
    if (side === 'L') { K.box(g, { x: tx - hw, y: ty, w: hw * 2, h: out, z, up: 2.2, col, ao: false }); rail(g, tx - hw, ty, tx - hw, ty + out, z + 2.2, up, rc); rail(g, tx - hw, ty + out, tx + hw, ty + out, z + 2.2, up, rc); rail(g, tx + hw, ty + out, tx + hw, ty, z + 2.2, up, K.shade(rc, -.1)); }
    else { K.box(g, { x: tx, y: ty - hw, w: out, h: hw * 2, z, up: 2.2, col, ao: false }); rail(g, tx, ty - hw, tx + out, ty - hw, z + 2.2, up, rc); rail(g, tx + out, ty - hw, tx + out, ty + hw, z + 2.2, up, K.shade(rc, -.1)); rail(g, tx + out, ty + hw, tx, ty + hw, z + 2.2, up, rc); }
  }
  function mailbox(g, tx, ty, col) {
    K.shadowRound(g, tx, ty, .05, 10); K.line(g, [[tx, ty, 0], [tx, ty, 9]], W.woodDark, 2);
    K.box(g, { x: tx - .08, y: ty - .05, w: .16, h: .1, z: 8.5, up: 5, col: col || D.red, ao: false }); K.line(g, [[tx + .08, ty + .05, 10], [tx + .08, ty + .05, 16], [tx + .13, ty + .05, 16]], T.gold, 1.2);
  }
  function sunflower(g, tx, ty, h, lean) {
    const p = pt(tx, ty, 0), hx = p.x + (lean || 0), hy = p.y - h; g.strokeStyle = LF.dark; g.lineWidth = 1.3; g.beginPath(); g.moveTo(p.x, p.y); g.quadraticCurveTo(p.x, p.y - h * .6, hx, hy); g.stroke();
    g.fillStyle = LF.mid; g.beginPath(); g.ellipse(p.x - 2, p.y - h * .4, 2.4, 1.1, -.5, 0, 7); g.ellipse(p.x + 2.2, p.y - h * .55, 2.4, 1.1, .5, 0, 7); g.fill();
    g.fillStyle = AC.sun; for (let k = 0; k < 8; k++) { g.beginPath(); g.arc(hx + Math.cos(k * .785) * 2.5, hy + Math.sin(k * .785) * 2.5, 1.3, 0, 7); g.fill(); }
    g.fillStyle = LF.trunkDark; g.beginPath(); g.arc(hx, hy, 1.9, 0, 7); g.fill();
  }
  // a stone well with a little roof
  function well(g, tx, ty, rc) {
    K.cyl(g, { x: tx, y: ty, r: .17, up: 8, col: W.stone, tex: 'stone', top: K.shade(G.water3, -.2), shadow: true });
    const p = pt(tx, ty, 8); g.fillStyle = K.alpha(G.water1, .8); g.beginPath(); g.ellipse(p.x - 1, p.y + .6, 3.4, 1.4, 0, 0, 7); g.fill();
    K.line(g, [[tx - .17, ty, 4], [tx - .17, ty, 23]], W.woodDark, 2); K.line(g, [[tx + .17, ty, 4], [tx + .17, ty, 23]], W.woodDark, 2);
    K.line(g, [[tx - .17, ty, 17], [tx + .17, ty, 17]], W.wood, 1.8); K.line(g, [[tx, ty, 17], [tx, ty, 11]], T.cream, .7);
    K.cyl(g, { x: tx, y: ty, r: .045, z: 8.5, up: 3.4, col: W.woodPale, hoops: [.5], hoopW: .7 });
    K.roofGable(g, { x: tx - .2, y: ty - .13, w: .4, h: .26, z: 22, rise: 7, axis: 'x', col: rc || R.terracotta, tex: 'shingle', over: .05, thick: 1.6, wall: W.woodPale });
  }
  // a short ladder between two 3D points
  function ladder(g, a, b, wx, wy, col) {
    col = col || W.wood; const a2 = [a[0] + wx, a[1] + wy, a[2]], b2 = [b[0] + wx, b[1] + wy, b[2]];
    K.line(g, [a, b], K.shade(col, -.2), 1.6); K.line(g, [a2, b2], col, 1.6); const n = Math.max(3, Math.round(Math.hypot((b[0] - a[0]) * 32, b[2] - a[2]) / 4.5));
    for (let i = 1; i < n; i++) { const f = i / n, L = k => a[k] + (b[k] - a[k]) * f; K.line(g, [[L(0), L(1), L(2)], [L(0) + wx, L(1) + wy, L(2)]], K.shade(col, .1), 1.2); }
  }
  // an iron street lamp. The glow is a tight one on the lantern glass, so that by day it does not smudge the ground.
  function lamp(g, tx, ty, o) {
    o = o || {}; const up = o.up || 32, c = o.col || T.iron, p = pt(tx, ty, up); K.shadowRound(g, tx, ty, .05, 16);
    K.cyl(g, { x: tx, y: ty, r: .06, r2: .035, up: 4, col: c, top: false }); K.cyl(g, { x: tx, y: ty, r: .024, up: up - 4, z: 2, col: c, top: false, ao: false });
    K.line(g, [[tx, ty, up * .8], [tx, ty, up * .8 + 1]], K.shade(c, .2), 4);
    lantern(g, p.x, p.y, 1, c);
  }
  // the lantern itself, standing on screen point (x, y): glass, cap, finial and a small glow
  function lantern(g, x, y, s, c) {
    c = c || T.iron; g.fillStyle = AC.glow; g.beginPath(); g.moveTo(x - 2.2 * s, y); g.lineTo(x - 3.4 * s, y - 6 * s); g.lineTo(x + 3.4 * s, y - 6 * s); g.lineTo(x + 2.2 * s, y); g.fill(); g.fillStyle = '#fff'; g.fillRect(x - 1 * s, y - 5 * s, 1.4 * s, 3.6 * s);
    g.fillStyle = c; g.fillRect(x - 2.8 * s, y - .6 * s, 5.6 * s, 1.4 * s); g.beginPath(); g.moveTo(x - 4.4 * s, y - 6 * s); g.lineTo(x, y - 9.6 * s); g.lineTo(x + 4.4 * s, y - 6 * s); g.fill(); g.fillRect(x - .6 * s, y - 11.4 * s, 1.2 * s, 2 * s);
    g.strokeStyle = c; g.lineWidth = .7; g.beginPath(); g.moveTo(x - 3.4 * s, y - 6 * s); g.lineTo(x - 2.2 * s, y); g.moveTo(x + 3.4 * s, y - 6 * s); g.lineTo(x + 2.2 * s, y); g.stroke();
    K.over(g, f => { const q = f.createRadialGradient(x, y - 3 * s, 0, x, y - 3 * s, 5.5 * s); q.addColorStop(0, K.alpha(AC.glow, .5)); q.addColorStop(1, K.alpha(AC.glow, 0)); f.fillStyle = q; f.fillRect(x - 6 * s, y - 9 * s, 12 * s, 12 * s); });
  }
  // a stone pier with a lantern on it (beside steps and gates)
  function lanternPier(g, tx, ty, col) {
    K.box(g, { x: tx - .065, y: ty - .065, w: .13, h: .13, up: 11, col: col || W.stoneWarm, tex: 'stone', shadow: true }); K.box(g, { x: tx - .085, y: ty - .085, w: .17, h: .17, z: 11, up: 1.8, col: T.stone, ao: false });
    const p = pt(tx, ty, 13.6); lantern(g, p.x, p.y, .8);
  }
  // a round pillar box for letters
  function postBox(g, tx, ty, col) {
    col = col || D.red; K.cyl(g, { x: tx, y: ty, r: .085, up: 2, col: K.shade(col, -.3), shadow: true, top: false }); K.cyl(g, { x: tx, y: ty, r: .07, z: 2, up: 11, col, top: false, ao: false });
    K.cyl(g, { x: tx, y: ty, r: .085, z: 13, up: 1.6, col: K.shade(col, -.12), ao: false }); K.ball(g, tx, ty, 15.4, 2.5, col);
    const p = pt(tx, ty, 9); g.fillStyle = K.shade(col, -.55); g.fillRect(p.x - 2.6, p.y - 1.6, 3.6, 1.1); g.fillStyle = T.cream; g.fillRect(p.x - 2.4, p.y + .6, 3, 2.2); g.fillStyle = T.gold; g.fillRect(p.x - 2.9, p.y + 5.2, 5.8, .8);
  }
  // a festive pole in stripes of two colours with a gold ball on top
  function stripedPole(g, tx, ty, up, c1, c2) {
    K.shadowRound(g, tx, ty, .04, 18); K.cyl(g, { x: tx, y: ty, r: .05, up: 3, col: T.stone, top: false });
    for (let z = 2, k = 0; z < up; z += 4.5, k++) K.line(g, [[tx, ty, z], [tx, ty, Math.min(up, z + 4.5)]], k % 2 ? (c2 || AC.white) : (c1 || AC.poppy), 2.2);
    K.line(g, [[tx - .012, ty, 2], [tx - .012, ty, up]], K.alpha(P.light, .4), .7); K.ball(g, tx, ty, up + 1.4, 2, T.gold);
  }
  // a stone bird bath
  function birdBath(g, tx, ty) {
    K.cyl(g, { x: tx, y: ty, r: .07, up: 2, col: T.stone, shadow: true }); K.cyl(g, { x: tx, y: ty, r: .035, z: 2, up: 7, col: T.stone, ao: false, top: false });
    K.cyl(g, { x: tx, y: ty, r: .08, r2: .16, z: 9, up: 2.6, col: W.stone, top: G.water2, ao: false }); const p = pt(tx, ty, 11.6); g.fillStyle = G.water1; g.beginPath(); g.ellipse(p.x - 1, p.y - .4, 3.6, 1.5, 0, 0, 7); g.fill();
  }
  // the dark arched opening of a belfry on a wall, w x h wall px with its sill at z (the bell is drawn each frame)
  function belfryArch(g, side, tx, ty, z, w, h) {
    on(g, side, tx, ty, z, q => { const r = w / 2; q.fillStyle = K.shade(P.dark, side === 'R' ? -.05 : .12); q.beginPath(); q.moveTo(-r, 0); q.lineTo(-r, -h + r); q.arc(0, -h + r, r, PI, 0); q.lineTo(r, 0); q.fill();
      q.fillStyle = K.alpha(P.light, .12); q.beginPath(); q.moveTo(-r, 0); q.lineTo(-r, -h + r); q.arc(0, -h + r, r, PI, PI * 1.5); q.lineTo(-r + 1.6, -h + r); q.lineTo(-r + 1.6, 0); q.fill();
      q.fillStyle = side === 'R' ? K.shade(T.stone, -.16) : T.stone; q.fillRect(-r - 1, -.6, w + 2, 1.4); });
  }
  // a pram parked side-on to the street: tub, hood, two wheels and a handle
  function pram(g, tx, ty, col) {
    K.shadowRound(g, tx + .03, ty + .03, .15, 5);
    on(g, 'L', tx, ty, 0, q => { q.lineCap = 'round'; q.strokeStyle = T.iron; q.lineWidth = .9;
      q.beginPath(); q.moveTo(-3.6, -2.5); q.lineTo(0, -5.6); q.lineTo(3.8, -2.5); q.moveTo(5, -9); q.lineTo(7.8, -12.8); q.lineTo(9.2, -12.4); q.stroke();
      for (const x of [-3.6, 3.8]) { q.fillStyle = 'rgba(255,255,255,.4)'; q.beginPath(); q.arc(x, -2.5, 2.3, 0, 7); q.fill(); q.stroke(); q.fillStyle = T.gold; q.beginPath(); q.arc(x, -2.5, .7, 0, 7); q.fill(); }
      q.fillStyle = K.alpha(P.dark, .2); q.beginPath(); q.moveTo(-4.4, -9); q.lineTo(5.8, -9); q.quadraticCurveTo(5.8, -4, .6, -4); q.quadraticCurveTo(-4.4, -4, -4.4, -9); q.fill();
      q.fillStyle = col; q.beginPath(); q.moveTo(-5.2, -9.8); q.lineTo(5.2, -9.8); q.quadraticCurveTo(5.2, -4.8, 0, -4.8); q.quadraticCurveTo(-5.2, -4.8, -5.2, -9.8); q.fill();
      q.fillStyle = K.shade(col, -.2); q.beginPath(); q.moveTo(-.4, -9.8); q.lineTo(-5.2, -9.8); q.arc(-.4, -9.8, 4.8, PI, PI * 1.62); q.closePath(); q.fill();
      q.strokeStyle = K.alpha(P.light, .5); q.lineWidth = .6; q.beginPath(); q.moveTo(-.4, -9.8); q.lineTo(-3.6, -13.2); q.moveTo(-.4, -9.8); q.lineTo(-4.9, -11.4); q.stroke();
      q.fillStyle = T.cream; q.fillRect(-5.2, -10.2, 10.4, 1.1); q.fillStyle = K.alpha(P.light, .35); q.fillRect(1, -8.6, 3, 1); });
  }
  // a wooden post
  const post = (g, tx, ty, z, up, col, lw) => K.line(g, [[tx, ty, z], [tx, ty, z + up]], col || W.woodDark, lw || 2);
  // small quoin stones up a corner of a wall (wall px), on side at (tx, ty)
  function quoins(g, side, tx, ty, z, up, col, dir) {
    K.on(g, side, tx, ty, z, q => { for (let y = 0, k = 0; y < up - 2; y += 4.2, k++) { const w = k % 2 ? 4.4 : 6.2; q.fillStyle = K.shade(side === 'R' ? K.shade(col, -.2) : col, k % 2 ? -.04 : .05); q.fillRect(dir > 0 ? 0 : -w, -y - 3.9, w, 3.6); } });
  }
  // draw by hand in wall space
  const on = K.on;
  // a fruit or vegetable heap on top of a crate: balls in a colour
  function produce(g, tx, ty, z, col, n, r, spread, seed) {
    const rnd = K.rng(seed || 5); for (let i = 0; i < (n || 6); i++) K.ball(g, tx + (rnd() - .5) * (spread || .16), ty + (rnd() - .5) * (spread || .16), z + (r || 2.2) * .6 + rnd() * 1.4, r || 2.2, col);
  }

  // -------------------------------------------------------------------------------------------------------------------
  // Shared moving pieces (called from dyn; nothing here is cached)
  // -------------------------------------------------------------------------------------------------------------------
  // chimney smoke. Each chimney carries its own pace, number of puffs, drift and rise (set with puff() when the sprite
  // is drawn), so that a street of chimneys does not smoke in step.
  function puff(m, ch, rate, n, drift, rise, r) { ch.rate = rate; ch.n = n; ch.drift = drift; ch.rise = rise; ch.r = r; m.smoke.push(ch); return ch; }
  function smokes(g, m, t, o) { for (let i = 0; i < m.smoke.length; i++) { const s = m.smoke[i]; K.smoke(g, s.x, s.y, s.z + 1, t * (s.rate || 1) + i * 1.7, Object.assign({ n: s.n || 5, drift: s.drift == null ? 9 : s.drift, rise: s.rise || 26, r: s.r || 3.2 }, o)); } }
  // a bell hanging in a belfry arch (see belfryArch), swung by angle a
  function bell(g, side, tx, ty, z, w, h, a) {
    on(g, side, tx, ty, z, q => { const r = w / 2, c = side === 'R' ? K.shade(T.gold, -.2) : T.gold, bw = w * .64, bh = h * .52;
      q.save(); q.beginPath(); q.moveTo(-r, 0); q.lineTo(-r, -h + r); q.arc(0, -h + r, r, PI, 0); q.lineTo(r, 0); q.clip();
      q.fillStyle = K.shade(T.wood, side === 'R' ? -.2 : 0); q.fillRect(-r, -h + 1.6, w, 1.3);
      q.translate(0, -h + 2.4); q.rotate(a); q.fillStyle = K.shade(c, -.45); q.beginPath(); q.arc(Math.sin(a * 2.2) * 1.2, bh + 1.3, 1.05, 0, 7); q.fill();
      q.fillStyle = c; q.beginPath(); q.moveTo(-bw / 2, bh); q.quadraticCurveTo(-bw * .4, 1, 0, .6); q.quadraticCurveTo(bw * .4, 1, bw / 2, bh); q.fill(); q.fillStyle = K.shade(c, -.3); q.fillRect(-bw / 2 - .5, bh - .7, bw + 1, 1.1);
      q.fillStyle = K.alpha(P.light, .5); q.fillRect(-bw * .22, bh * .3, .9, bh * .45); q.restore(); });
  }
  // a round sign board swinging under a bracket (dyn). (tx, ty, z): where the bracket leaves a right wall; the board
  // hangs len tiles out, edge-on to the wall.
  function swingBoard(g, tx, ty, z, len, r, a, col, frame, draw) {
    on(g, 'L', tx, ty, z, q => { q.translate(len * 16 + 1, 0); q.rotate(a); q.strokeStyle = T.iron; q.lineWidth = .8; q.beginPath(); q.moveTo(-r * .5, 0); q.lineTo(-r * .5, 3.4); q.moveTo(r * .5, 0); q.lineTo(r * .5, 3.4); q.stroke();
      q.translate(0, 3 + r); q.fillStyle = K.alpha(P.dark, .22); q.beginPath(); q.arc(.8, .9, r, 0, 7); q.fill(); q.fillStyle = frame; q.beginPath(); q.arc(0, 0, r, 0, 7); q.fill(); q.fillStyle = col; q.beginPath(); q.arc(0, 0, r - 1.3, 0, 7); q.fill(); draw(q); });
  }
  // washing on a line between two 3D points
  function washing(g, a, b, t, seed, cols, amp) {
    amp = amp || 1.6; const pa = pt(a[0], a[1], a[2]), pb = pt(b[0], b[1], b[2]), sag = 3, n = cols.length, at = f => [pa.x + (pb.x - pa.x) * f, pa.y + (pb.y - pa.y) * f + sag * 4 * f * (1 - f)];
    g.strokeStyle = T.cream; g.lineWidth = .7; g.beginPath(); g.moveTo(pa.x, pa.y); g.quadraticCurveTo((pa.x + pb.x) / 2, (pa.y + pb.y) / 2 + sag * 2, pb.x, pb.y); g.stroke();
    for (let i = 0; i < n; i++) {
      const f0 = (i + .22) / n, f1 = (i + .82) / n, p0 = at(f0), p1 = at(f1), sw = K.sway(t * 1.5, seed + i * 2.3, amp) + amp * .5, h = 6.5 + (i * 7 % 3) * 1.6, c = cols[i];
      poly2(g, [p0, p1, [p1[0] + sw, p1[1] + h], [p0[0] + sw * 1.15, p0[1] + h + (i % 2 ? 1.2 : 0)]], c);
      poly2(g, [p0, [p0[0] + (p1[0] - p0[0]) * .3, p0[1] + (p1[1] - p0[1]) * .3], [p0[0] + (p1[0] - p0[0]) * .3 + sw, p0[1] + (p1[1] - p0[1]) * .3 + h], [p0[0] + sw * 1.15, p0[1] + h]], K.alpha(P.light, .28));
      g.fillStyle = W.woodDark; g.fillRect(p0[0] - .4, p0[1] - 1.2, 1, 2.2); g.fillRect(p1[0] - .6, p1[1] - 1.2, 1, 2.2);
    }
  }
  // a string of pennants between two 3D points
  function bunting(g, a, b, t, seed, cols, n, sag) {
    const pa = pt(a[0], a[1], a[2]), pb = pt(b[0], b[1], b[2]); n = n || 7; sag = sag == null ? 3 : sag; const at = f => [pa.x + (pb.x - pa.x) * f, pa.y + (pb.y - pa.y) * f + sag * 4 * f * (1 - f)];
    g.strokeStyle = K.alpha(T.wood, .8); g.lineWidth = .6; g.beginPath(); g.moveTo(pa.x, pa.y); g.quadraticCurveTo((pa.x + pb.x) / 2, (pa.y + pb.y) / 2 + sag * 2, pb.x, pb.y); g.stroke();
    for (let i = 0; i < n; i++) { const p0 = at((i + .12) / n), p1 = at((i + .88) / n), sw = K.sway(t, seed + i * 1.9, 1.3); poly2(g, [p0, p1, [(p0[0] + p1[0]) / 2 + sw, (p0[1] + p1[1]) / 2 + 5.2]], cols[i % cols.length]); }
  }
  function cat(g, tx, ty, z, t, seed, col) {
    const p = pt(tx, ty, z), c = col || '#f0a04b', dk = K.shade(c, -.28), s = seed || 0, tail = Math.sin(t * 2.2 + s) * 1.2, blink = ((t + s * 1.7) % 4.3) < .16;
    g.save(); g.translate(p.x, p.y); g.fillStyle = K.alpha(P.shadow, .36); g.beginPath(); g.ellipse(1.4, .5, 5.4, 1.9, 0, 0, 7); g.fill();
    g.strokeStyle = dk; g.lineWidth = 1.5; g.lineCap = 'round'; g.beginPath(); g.moveTo(2.6, -1); g.quadraticCurveTo(7, -.6, 6.4 + tail, -5 - Math.abs(tail) * .5); g.stroke();
    g.fillStyle = c; g.beginPath(); g.ellipse(0, -3, 3.3, 3.3, 0, 0, 7); g.fill(); g.beginPath(); g.arc(-1.6, -7.2, 2.5, 0, 7); g.fill();
    g.beginPath(); g.moveTo(-3.9, -8); g.lineTo(-3.5, -11); g.lineTo(-1.9, -9.3); g.fill(); g.beginPath(); g.moveTo(-1.2, -9.4); g.lineTo(.3, -11); g.lineTo(.8, -8.2); g.fill();
    g.fillStyle = AC.white; g.beginPath(); g.ellipse(-1, -2.4, 1.5, 2, 0, 0, 7); g.fill();
    if (!blink) { g.fillStyle = '#3b3550'; g.fillRect(-3.1, -7.9, .9, 1.1); g.fillRect(-1.1, -7.9, .9, 1.1); } g.restore();
  }
  function bird(g, tx, ty, z, t, seed, col) {
    const s = seed || 0, ph = ((t * .45 + s * .37) % 1 + 1) % 1, peck = ph < .3 ? Math.abs(Math.sin(ph / .3 * PI * 3)) : 0, hop = ph > .6 && ph < .72 ? Math.sin((ph - .6) / .12 * PI) : 0, dir = (Math.floor(t * .45 + s * .37) + (s | 0)) % 2 ? 1 : -1;
    const p = pt(tx, ty, z), c = col || '#8f9bb3'; g.save(); g.translate(p.x + hop * dir * 1.5, p.y - hop * 2); g.scale(dir, 1);
    g.fillStyle = K.shade(c, -.25); g.beginPath(); g.moveTo(-2, -2.6); g.lineTo(-5, -3.4); g.lineTo(-2, -1.2); g.fill();
    g.fillStyle = c; g.beginPath(); g.ellipse(0, -2.4, 2.7, 2, 0, 0, 7); g.fill(); g.beginPath(); g.arc(2 + peck * .8, -4.4 + peck * 3, 1.5, 0, 7); g.fill();
    g.fillStyle = AC.orange; g.beginPath(); g.moveTo(3.2 + peck * .8, -4.6 + peck * 3); g.lineTo(5 + peck * .8, -4 + peck * 3.6); g.lineTo(3.2 + peck * .8, -3.6 + peck * 3); g.fill();
    g.fillStyle = K.shade(c, .3); g.beginPath(); g.ellipse(-.4, -2, 1.5, 1, 0, 0, 7); g.fill(); g.restore();
  }
  // a warm flicker laid over the panes of a lit window, leaving its glazing bars alone.
  // f = [side, tx, ty, z, w, h, upright bars (default 1), cross bars (default 1), index of a pane to leave dark]
  function flicker(g, f, t, seed) {
    const a = .12 + .1 * Math.sin(t * 3.1 + seed) + .06 * Math.sin(t * 7.3 + seed * 2); if (a <= 0) return;
    const w = f[4], h = f[5], nx = (f[6] == null ? 1 : f[6]) + 1, ny = (f[7] == null ? 1 : f[7]) + 1, pw = w / nx, ph = h / ny;
    on(g, f[0], f[1], f[2], f[3], q => { q.fillStyle = K.alpha(AC.glow, a); for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) if (f[8] !== j * nx + i) q.fillRect(-w / 2 + i * pw + .6, -h + j * ph + .6, pw - 1.2, ph - 1.2); });
  }
  // a weathervane arrow turning gently about (tx, ty, z)
  function vane(g, tx, ty, z, t, seed) {
    const a = .6 + K.sway(t * .55, seed, 1.5) + Math.sin(t * .23 + seed) * 1.2, dx = Math.cos(a) * .17, dy = Math.sin(a) * .17, p0 = pt(tx - dx, ty - dy, z), p1 = pt(tx + dx, ty + dy, z);
    g.strokeStyle = T.iron; g.lineWidth = 1.2; g.lineCap = 'round'; g.beginPath(); g.moveTo(p0.x, p0.y); g.lineTo(p1.x, p1.y); g.stroke();
    const ux = (p1.x - p0.x), uy = (p1.y - p0.y), l = Math.hypot(ux, uy) || 1, nx = -uy / l, ny = ux / l;
    poly2(g, [[p1.x + ux / l * 2.4, p1.y + uy / l * 2.4], [p1.x + nx * 1.7, p1.y + ny * 1.7], [p1.x - nx * 1.7, p1.y - ny * 1.7]], T.gold);
    poly2(g, [[p0.x, p0.y], [p0.x - ux / l * 2.4 + nx * 1.8, p0.y - uy / l * 2.4 + ny * 1.8], [p0.x - ux / l * 2.4 - nx * 1.8, p0.y - uy / l * 2.4 - ny * 1.8]], T.gold);
  }
  // moving light on a round pool of radius r tiles whose surface is z px up
  function ripples(g, tx, ty, z, r, t, seed) {
    const p = pt(tx, ty, z), rx = r * K.RX, ry = rx / 2; g.save(); g.beginPath(); g.ellipse(p.x, p.y, rx, ry, 0, 0, 7); g.clip();
    for (let i = 0; i < 3; i++) { const f = ((t * .3 + i / 3 + seed) % 1 + 1) % 1; g.strokeStyle = K.alpha(G.foam, .6 * (1 - f)); g.lineWidth = 1; g.beginPath(); g.ellipse(p.x, p.y, rx * f, ry * f, 0, 0, 7); g.stroke(); }
    for (let i = 0; i < 4; i++) { const x = p.x + Math.sin(t * .6 + i * 1.9 + seed) * rx * .62, y = p.y + Math.cos(t * .45 + i * 2.4 + seed) * ry * .62; g.fillStyle = 'rgba(255,255,255,.55)'; g.fillRect(x - 2, y, 4, .8); }
    g.restore();
  }
  // a fountain: n arcs of drops thrown from (tx, ty, z), rising h px and landing r tiles out at height zLand, and a plume
  function fountainJet(g, tx, ty, z, r, zLand, t, seed, n, h) {
    const p0 = pt(tx, ty, z);
    for (let k = 0; k < n; k++) {
      const a = k / n * 2 * PI + .4, p1 = pt(tx + Math.cos(a) * r, ty + Math.sin(a) * r, zLand);
      for (let i = 0; i < 6; i++) { const f = ((t * .9 + i / 6 + k * .13) % 1 + 1) % 1, x = p0.x + (p1.x - p0.x) * f, y = p0.y + (p1.y - p0.y) * f - h * 4 * f * (1 - f); g.fillStyle = K.alpha(i % 2 ? G.foam : G.water1, .95 - f * .4); g.beginPath(); g.arc(x, y, 1.15 - f * .3, 0, 7); g.fill(); }
      const f = ((t * .9 + k * .13) % 1 + 1) % 1; g.strokeStyle = K.alpha(G.foam, .7 * (1 - f)); g.lineWidth = .8; g.beginPath(); g.ellipse(p1.x, p1.y, 1 + f * 4, .5 + f * 2, 0, 0, 7); g.stroke();
    }
    const hh = h * .9 + Math.sin(t * 6 + seed) * 1; g.strokeStyle = K.alpha(G.foam, .9); g.lineWidth = 1.6; g.lineCap = 'round'; g.beginPath(); g.moveTo(p0.x, p0.y); g.lineTo(p0.x, p0.y - hh); g.stroke(); g.fillStyle = '#ffffff'; g.beginPath(); g.arc(p0.x, p0.y - hh, 1.5, 0, 7); g.fill();
  }
  // ---- moving parts over a rendered picture: all in map pixels from the anchor, p = a recorded point {x, y} ----
  // tile coordinates of the ground point drawn at (x, y), for the helpers above that take tiles
  const gt = (x, y) => [(x / 32 + y / 16) / 2, (y / 16 - x / 32) / 2];
  // chimney smoke leaving the recorded top of a chimney pot
  function rSmoke(g, p, t, o) { if (p) K.smoke(g, p.x / 64, -p.x / 64, 1 - p.y, t, o); }
  // the smoke of a house: pace, drift and rise differ a little from house to house
  function rHouseSmoke(g, p, t, e) { const id = e.id | 0; rSmoke(g, p, t * (.85 + (id % 4) * .1) + id * 1.37, { n: 4 + id % 2, drift: 7 + (id % 3) * 3, rise: 24 + (id % 3) * 3, r: 3 }); }
  // a soft warm flicker on a rendered lantern
  function rGlow(g, p, t, seed, r, col) {
    if (!p) return; r = r || 7; col = col || AC.glow; const a = .34 + .08 * Math.sin(t * 5 + seed) + .05 * Math.sin(t * 11.3 + seed * 2), q = g.createRadialGradient(p.x, p.y, 0, p.x, p.y, r);
    q.addColorStop(0, K.alpha(col, a)); q.addColorStop(.45, K.alpha(col, a * .5)); q.addColorStop(1, K.alpha(col, 0)); g.fillStyle = q; g.fillRect(p.x - r, p.y - r, 2 * r, 2 * r);
  }
  // drops falling from a round rim (centre x0, y0, radius r0 px) to a wider ring below (x1, y1, r1); a0..a1 is the part of the circle that can be seen
  function rFall(g, x0, y0, r0, x1, y1, r1, n, t, seed, a0, a1, ring) {
    for (let k = 0; k < n; k++) {
      const a = a0 + (a1 - a0) * (n > 1 ? k / (n - 1) : .5), ca = Math.cos(a), sa = Math.sin(a) * .5, sx = x0 + ca * r0, sy = y0 + sa * r0, ex = x1 + ca * r1, ey = y1 + sa * r1;
      for (let i = 0; i < 4; i++) { const f = ((t * .9 + i / 4 + k * .137 + seed) % 1 + 1) % 1, x = sx + (ex - sx) * f, y = sy + (ey - sy) * f * f; g.fillStyle = K.alpha(i % 2 ? G.foam : '#ffffff', .9 - f * .35); g.beginPath(); g.arc(x, y, .95 - f * .25, 0, 7); g.fill(); }
      if (ring) { const f = ((t * .9 + k * .137 + seed) % 1 + 1) % 1; g.strokeStyle = K.alpha(G.foam, .7 * (1 - f)); g.lineWidth = .7; g.beginPath(); g.ellipse(ex, ey, .8 + f * 3, .4 + f * 1.5, 0, 0, 7); g.stroke(); }
    }
  }
  // a find catching the light: a four-armed glint that comes and goes
  function rSpark(g, x, y, t, seed) { const a = Math.max(0, Math.sin(t * 2.2 + seed)); if (a < .05) return; g.strokeStyle = K.alpha('#fff6c8', a); g.lineWidth = .9; g.beginPath(); g.moveTo(x - 3 * a, y); g.lineTo(x + 3 * a, y); g.moveTo(x, y - 3 * a); g.lineTo(x, y + 3 * a); g.stroke(); }
  const vanePole =(g, tx, ty, z) => { K.line(g, [[tx, ty, z - 9], [tx, ty, z]], T.iron, 1.2); K.ball(g, tx, ty, z - 4, 1.6, T.gold); };

  // =====================================================================================================================
  // COTTAGE (2 x 2): a one-storey home. Four variants: thatch, blue boards with a porch, brick with a bay, butter gambrel.
  // =====================================================================================================================
  def('cottage', 4, 2, 2, 82, (g, v, m) => {
    const X = .2, Y = .12, WD = 1.56, H = 1.36, Z = 33, FY = Y + H, FX = X + WD;
    const C = [
      { wall: W.cream, tex: 'plaster', roof: R.straw, rtex: 'thatch', door: D.red, shut: D.blue, fence: 'picket', path: G.dirt },
      { wall: W.boardBlue, tex: 'siding', roof: R.honey, rtex: 'shingle', door: D.yellow, shut: T.white, fence: 'rail', path: G.pavement },
      { wall: W.brickRose, tex: 'brick', roof: R.sky, rtex: 'slate', door: D.green, shut: D.green, fence: 'hedge', path: G.cobble },
      { wall: W.butter, tex: 'plaster', roof: R.cocoa, rtex: 'shingle', door: D.pink, shut: D.purple, fence: 'picket', path: G.sand }
    ][v], dx = v === 1 ? X + .5 : X + .4;
    K.shadow(g, { x: X, y: Y, w: WD, h: H, up: 44, peak: v === 1 ? 0 : 20 });
    pave(g, dx - .2, FY, .4, 2 - FY, C.path);
    K.ground(g, q => { const rnd = K.rng(31 + v); for (let i = 0; i < 9; i++) K.tuft(q, .1 + rnd() * 1.8, FY + .1 + rnd() * .36, { s: .8 }); });
    // far edge of the plot
    if (C.fence === 'hedge') K.hedge(g, .08, .1, .08, 1.9, { flower: AC.pink, up: 8, thick: .14 }); else K.fence(g, .04, .04, .04, 1.96, { kind: C.fence, col: v === 3 ? W.boardWhite : undefined });
    if (v === 2) K.tree(g, .2, 1.72, { kind: 'apple', s: .62, seed: 4 });
    K.bush(g, X - .02, FY - .42, { r: 6.5, flower: v === 0 ? AC.sun : v === 3 ? AC.violet : undefined, seed: 9 + v });
    // walls
    K.box(g, { x: X, y: Y, w: WD, h: H, up: Z, col: C.wall, tex: C.tex, patch: v === 0, top: false, base: { up: 5, col: v === 1 ? W.stoneBlue : W.stoneWarm }, eave: 7, seed: 3 + v });
    if (v === 1) { for (const s of [X, FX - .06]) K.wall(g, 'L', { x: s, y: FY, w: .06, up: Z, col: T.white, ao: true }); for (const s of [Y, FY - .06]) K.wall(g, 'R', { x: FX, y: s, w: .06, up: Z, col: T.white, ao: true }); }
    if (v === 0) K.vine(g, 'R', FX, Y + .16, 0, { w: 13, h: 28, flower: AC.pink });
    if (v === 3) K.vine(g, 'L', X + .1, FY, 0, { w: 9, h: 24, flower: AC.sun, col: LF.dark });
    // right wall
    if (v === 2) { K.window(g, 'R', FX, Y + .42, 10, { w: 10, h: 13, shutters: C.shut, lintel: T.stone }); K.window(g, 'R', FX, Y + 1.0, 10, { w: 10, h: 13, shutters: C.shut, lintel: T.stone, lit: true, box: AC.sun }); m.flick = [['R', FX, Y + 1.0, 10, 10, 13]]; }
    else if (v === 1) { K.window(g, 'R', FX, Y + .4, 11, { w: 9, h: 12, shutters: C.shut, curtain: AC.pink }); K.window(g, 'R', FX, Y + .98, 11, { w: 9, h: 12, shutters: C.shut, box: true }); }
    else K.window(g, 'R', FX, Y + .74, 11, { w: 12, h: 12, shutters: C.shut, box: v === 0 ? AC.sun : AC.pink, lit: v === 0, curtain: v === 3 ? AC.white : undefined });
    // left wall: door and window
    if (v === 1) {                                                                    // porch deck, door on it
      K.box(g, { x: dx - .32, y: FY, w: .64, h: .3, up: 2.6, col: W.woodPale, tex: 'siding', board: 2.4 });
      K.door(g, 'L', dx, FY, { z: 2.6, col: C.door, glass: true, frame: T.white });
      K.window(g, 'L', X + 1.2, FY, 11, { w: 11, h: 12, shutters: C.shut, box: AC.poppy, frame: T.white });
    } else if (v === 2) {
      K.door(g, 'L', dx, FY, { col: C.door, steps: 2, lamp: true, glass: true, mat: AC.sun });
      // bay window standing out of the wall
      K.box(g, { x: X + .82, y: FY, w: .62, h: .15, up: 24, col: W.boardWhite, tex: 'plank', board: 4, top: false, base: { up: 6, col: W.brickRose, tex: 'brick' } });
      K.window(g, 'L', X + 1.13, FY + .15, 9, { w: 14, h: 12, mull: [2, 1], curtain: AC.pink });
      K.roofShed(g, { x: X + .82, y: FY, w: .62, h: .15, z: 24, rise: 5, axis: 'x', col: C.roof, tex: 'slate', over: .04, thick: 1.6, trim: T.cream });
    } else {
      K.door(g, 'L', dx, FY, { col: C.door, arch: true, steps: 2, lamp: v === 0, mat: v === 3 ? AC.violet : undefined });
      K.window(g, 'L', X + 1.12, FY, 11, { w: 11, h: 12, shutters: C.shut, box: true, curtain: AC.white });
    }
    // roof
    let roof, ch;
    if (v === 0) {
      roof = K.roofGable(g, { x: X, y: Y, w: WD, h: H, z: Z, rise: 28, axis: 'x', col: C.roof, tex: C.rtex, wall: C.wall, wallTex: 'timber', trim: W.woodDark, over: .1, thick: 3.2 });
      K.window(g, 'R', FX, Y + H / 2, Z + 6, { w: 7, h: 7, shape: 'round' });
      ch = K.chimney(g, { x: X + .34, y: Y + H / 2 + .2, roof, up: 14, col: W.stone, tex: 'stone', w: .24 });
    } else if (v === 1) {
      roof = K.roofGable(g, { x: X, y: Y, w: WD, h: H, z: Z, rise: 27, axis: 'y', col: C.roof, tex: C.rtex, wall: C.wall, wallTex: 'siding', trim: T.white });
      K.window(g, 'L', X + WD / 2, FY, Z + 5, { w: 8, h: 9, shape: 'arch', frame: T.white, mull: [1, 0] });
      ch = K.chimney(g, { x: X + WD / 2, y: Y + .2, roof, up: 9, col: W.brick, w: .22 });
      K.dormer(g, roof, { side: 'R', x: FX - .2, y: Y + .76, w: .44, up: 9, rise: 6, col: W.boardWhite, roofCol: K.shade(C.roof, -.06), roofTex: 'shingle', trim: T.white });
      // porch roof on two posts
      post(g, dx - .29, FY + .27, 2.6, 22, T.white, 2.2); post(g, dx + .29, FY + .27, 2.6, 22, T.white, 2.2);
      K.roofShed(g, { x: dx - .33, y: FY, w: .66, h: .3, z: 24, rise: 6, axis: 'x', col: K.shade(C.roof, -.06), tex: 'shingle', over: .03, thick: 1.8, trim: T.white });
    } else if (v === 2) {
      roof = K.roofHip(g, { x: X, y: Y, w: WD, h: H, z: Z, rise: 25, col: C.roof, tex: C.rtex, trim: T.cream });
      K.dormer(g, roof, { side: 'L', x: X + .5, y: FY - .2, w: .44, up: 9, rise: 6, col: W.boardWhite, roofCol: K.shade(C.roof, -.1) });
      K.dormer(g, roof, { side: 'R', x: FX - .2, y: Y + .68, w: .44, up: 9, rise: 6, col: W.boardWhite, roofCol: K.shade(C.roof, -.34), window: { lit: true } });   // the left one's mirror; its sunlit cheek is toned down so that it does not read as a bigger plane
      ch = K.chimney(g, { x: X + .62, y: Y + .52, roof, up: 12, col: W.brick, w: .22 });
    } else {
      roof = K.roofGambrel(g, { x: X, y: Y, w: WD, h: H, z: Z, rise: 30, axis: 'x', col: C.roof, tex: C.rtex, wall: W.woodPale, wallTex: 'plank', trim: T.cream });
      K.window(g, 'R', FX, Y + H / 2, Z + 5, { w: 9, h: 10, shutters: C.shut, lit: true }); m.flick = [['R', FX, Y + H / 2, Z + 5, 9, 10]];
      K.dormer(g, roof, { side: 'L', x: X + .86, y: FY - .12, w: .46, up: 9, rise: 6, col: C.wall, roofCol: K.shade(C.roof, -.1) });
      ch = K.chimney(g, { x: X + .3, y: Y + H / 2, roof, up: 8, col: W.brickTan });
      vanePole(g, FX - .2, Y + H / 2, roof.top + 12); m.vane = [FX - .2, Y + H / 2, roof.top + 12];
    }
    if (v === 0) puff(m, ch, .8, 4, 12, 30, 3.4); else if (v === 2) puff(m, ch, 1.25, 3, 6, 22, 2.8);     // the blue cottage's fire is out; the gambrel one has a weathervane instead
    // props, back to front. The down-right strip of the plot (x beyond 1.85) is left clear of standing things, so that
    // the house's own shadow shows there and parts it from the neighbour.
    if (v === 0) {
      K.pot(g, X + .06, FY + .12, { flower: AC.pink }); K.pot(g, X + .78, FY + .1, { plant: 'bush' }); K.barrel(g, FX - .1, FY + .15, { s: .9 });
      K.flowers(g, 1.26, 1.78, { n: 9, r: .22 }); mailbox(g, dx + .34, 1.9, D.red); m.cat = [dx + .34, FY + .12, 0, '#f0a04b'];
      K.fence(g, .04, 1.96, dx - .22, 1.96, { kind: 'picket' }); K.fence(g, dx + .24, 1.96, 1.82, 1.96, { kind: 'picket' });
    } else if (v === 1) {
      // the side yard: a rail fence along its back, and a washing line on two iron brackets out of the right wall
      K.fence(g, FX + .02, .06, 1.84, .06, { kind: 'rail' });
      for (const by of [.3, 1.26]) { K.line(g, [[FX, by, 19], [FX + .09, by, 19]], T.iron, 1.5); K.line(g, [[FX, by, 15], [FX + .06, by, 19]], T.iron, 1); K.ball(g, FX + .09, by, 19, 1, T.gold); }
      m.wash = [[FX + .09, .3, 18.6], [FX + .09, 1.26, 18.6]];
      K.pot(g, dx - .44, FY + .14, { plant: 'topiary' }); K.pot(g, dx + .46, FY + .14, { flower: AC.sun });
      K.bike(g, 'L', 1.36, 1.76, { col: AC.poppy });
      K.fence(g, .04, 1.96, dx - .22, 1.96, { kind: 'rail' });
    } else if (v === 2) {
      K.pot(g, dx - .3, FY + .12, { flower: AC.poppy }); K.barrel(g, FX - .06, FY + .13, { s: .85, col: W.woodDark });
      K.flowers(g, .98, 1.76, { n: 7, r: .16, cols: [AC.poppy, AC.white, AC.sun] }); birdBath(g, 1.36, 1.74); m.bath = [1.36, 1.74, 11.6];
      K.hedge(g, dx + .26, 1.93, 1.78, 1.93, { up: 6, thick: .12, flower: AC.pink }); K.hedge(g, .14, 1.93, dx - .24, 1.93, { up: 6, thick: .12 });
    } else {
      // the door keeps a clear view to the gate: sunflowers stand in the far west corner, the well at the east end
      for (let i = 0; i < 4; i++) sunflower(g, .14 + (i % 2) * .13, FY + .14 + i * .09, 15 + (i * 5 % 4) * 2, i % 2 ? 1 : -1);
      K.milkCan(g, dx - .32, FY + .12, { s: .9 }); K.pot(g, dx + .32, FY + .12, { flower: AC.violet }); K.sack(g, X + 1.5, FY + .1, { s: .85 });
      well(g, 1.62, 1.76, R.poppy);
      K.fence(g, .04, 1.96, dx - .22, 1.96, { kind: 'picket', col: W.boardWhite }); K.fence(g, dx + .3, 1.96, 1.2, 1.96, { kind: 'picket', col: W.boardWhite });
    }
  }, (g, m, t, e, now, v) => {
    const s = (e.id | 0) * 1.37;
    smokes(g, m, t + s);
    if (m.flick) for (const f of m.flick) flicker(g, f, t, s);
    if (m.cat) cat(g, m.cat[0], m.cat[1], m.cat[2], t, s, m.cat[3]);
    if (m.wash) washing(g, m.wash[0], m.wash[1], t, s, [AC.white, AC.poppy, AC.sun, AC.white, AC.pink, AC.lime], 2.6);
    if (m.vane) vane(g, m.vane[0], m.vane[1], m.vane[2], t, s);
    if (m.bath) { const b = m.bath, ph = ((t * .11 + s * .3) % 1 + 1) % 1; if (ph < .62) { bird(g, b[0] - .06, b[1] + .05, b[2], t, s + 2, '#e8845c'); const p = pt(b[0], b[1], b[2]), f = (t * 1.1) % 1; g.strokeStyle = K.alpha(G.foam, .8 * (1 - f)); g.lineWidth = .7; g.beginPath(); g.ellipse(p.x, p.y, 1 + f * 3.4, .5 + f * 1.5, 0, 0, 7); g.stroke(); } }
  }, undefined, (g, p, t, e) => {
    // rendered cottages: the picture has the garden, shutters and flower boxes; only the chimney smokes
    rHouseSmoke(g, p.smoke, t, e);
  });

  // =====================================================================================================================
  // TOWNHOUSE (2 x 2): a pair of tall narrow terraced houses of different heights, on a paved front with stoops.
  // =====================================================================================================================
  // one narrow house of the pair. s: {w1, t1, w2, t2, st (storeys), roof, rc, rt, door, shut, balc}
  function tHouse(g, m, x0, w, Y, H, s, right, seed, otherZ) {
    const FY = Y + H, FX = x0 + w, S1 = 28, S = 24, Z = S1 + (s.st - 1) * S, cx = x0 + w / 2;
    K.box(g, { x: x0, y: Y, w, h: H, up: S1, col: s.w1, tex: s.t1, top: false, base: { up: 4, col: W.stone }, seed });
    for (let k = 1; k < s.st; k++) {
      const z = S1 + (k - 1) * S; K.box(g, { x: x0 - .025, y: Y - .025, w: w + .05, h: H + .05, z: z - 1, up: 2.2, col: T.cream, ao: false });
      K.box(g, { x: x0, y: Y, w, h: H, z: z + 1.2, up: S - 1.2, col: s.w2, tex: s.t2, top: false, eave: k === s.st - 1 ? 5 : 0, seed: seed + k });
    }
    if (s.quoin) { quoins(g, 'L', x0, FY, 0, Z, s.quoin, 1); quoins(g, 'L', FX, FY, 0, Z, s.quoin, -1); }
    // street front. Kept calm so that it still reads at phone size: one flower box per wall (under the ground-floor
    // window), and on each upper floor of a narrow house a single window, leaving plain wall above the door
    K.door(g, 'L', x0 + w * .31, FY, { w: 9.5, h: 18, col: s.door, steps: 2, arch: s.arch, glass: !s.arch, lamp: true, frame: s.frame });
    K.window(g, 'L', x0 + w * .724, FY, 10, { w: 8.5, h: 12, box: s.box || true, lintel: T.stone, frame: s.frame, curtain: s.cur });
    for (let k = 1; k < s.st; k++) {
      const z = S1 + (k - 1) * S + 8, lit = (k + seed) % 2 === 0;
      if (s.balc === k) {
        K.door(g, 'L', cx, FY, { z: z - 6, w: 11, h: 17, col: T.cream, glass: true, double: true, knob: false, frame: s.frame });
        balcony(g, 'L', cx, FY, z - 8, w * 32 - 5, .15, { rail: s.railc });
        for (const bx of [x0 + .14, FX - .14]) { K.cyl(g, { x: bx, y: FY + .09, r: .035, r2: .05, z: z - 5.8, up: 3, col: R.terracotta, top: G.soilDark, ao: false }); K.ball(g, bx, FY + .09, z - .4, 2.7, LF.mid); }
      } else if (w >= .95) {
        K.window(g, 'L', x0 + w * .29, FY, z, { w: 7.5, h: 11, lintel: T.stone, frame: s.frame, lit });
        K.window(g, 'L', x0 + w * .71, FY, z, { w: 7.5, h: 11, lintel: T.stone, frame: s.frame, curtain: s.cur });
        if (lit) (m.flick = m.flick || []).push(['L', x0 + w * .29, FY, z, 7.5, 11]);
      } else {
        K.window(g, 'L', x0 + w * .69, FY, z, { w: 9, h: 11.5, lintel: T.stone, frame: s.frame, lit, curtain: lit ? undefined : s.cur });
        if (lit) (m.flick = m.flick || []).push(['L', x0 + w * .69, FY, z, 9, 11.5]);
      }
    }
    // side wall (only where it can be seen): one column of windows in the middle, plain wall to either side. Shutters on
    // the lower floors only, the flower box on the ground floor only.
    for (let k = 0; k < s.st; k++) {
      const z = k ? S1 + (k - 1) * S + 8 : 10, topSt = k === s.st - 1; if (!right && z < otherZ + 2) continue;
      K.window(g, 'R', FX, Y + .66, z, { w: 9, h: k ? 11.5 : 12.5, shutters: topSt ? undefined : s.shut, lintel: topSt ? T.stone : undefined, frame: s.frame, lit: k === 1, curtain: topSt && k !== 1 ? s.cur : undefined, box: k === 0 && (s.box || true) });
    }
    // roof
    let roof, ch;
    if (s.roof === 'gabley' || s.roof === 'gambrely') {
      roof = (s.roof === 'gabley' ? K.roofGable : K.roofGambrel)(g, { x: x0, y: Y, w, h: H, z: Z, rise: s.roof === 'gabley' ? 21 : 24, axis: 'y', col: s.rc, tex: s.rt, wall: s.w2, wallTex: s.t2, trim: T.cream, over: .07, verge: .08 });
      K.window(g, 'L', cx, FY, Z + 4, { w: 6.5, h: 6.5, shape: 'round', frame: s.frame });
      ch = K.chimney(g, { x: cx + .2, y: Y + .34, roof, up: 12, col: s.chim || W.brick });
      if (right) K.dormer(g, roof, { side: 'R', x: FX - .1, y: Y + .82, w: .4, up: 8, rise: 5, col: s.w2, roofCol: K.shade(s.rc, -.1) });
    } else if (s.roof === 'mansard') {
      roof = K.roofMansard(g, { x: x0, y: Y, w, h: H, z: Z, rise: 15, inset: .22, col: s.rc, tex: s.rt, trim: T.cream, over: .06, topCol: R.slate });
      K.dormer(g, roof, { side: 'L', x: cx, y: FY - .04, w: .38, up: 8, rise: 5, col: s.w2, roofCol: s.rc, window: { lit: true } });
      K.dormer(g, roof, { side: 'R', x: FX - .04, y: Y + .65, w: .38, up: 8, rise: 5, col: s.w2, roofCol: s.rc });
      ch = K.chimney(g, { x: cx - .1, y: Y + .4, z: Z + 15, up: 10, col: s.chim || W.brick });
    } else if (s.roof === 'hip') {
      roof = K.roofHip(g, { x: x0, y: Y, w, h: H, z: Z, rise: 16, col: s.rc, tex: s.rt, trim: T.cream, over: .07 });
      { // the kit lightens every slope towards its ridge; on this small pointed slope that reads as a glossy patch, so lay the slope's own colour back over its top
        const hw = Math.min(w, H) / 2, sl = 16 / hw, nz = hw * K.ZT, l = Math.hypot(16, nz), fc = K.shade(s.rc, K.light(0, 16 / l, nz / l)), ap = [cx, FY - hw, Z + 16], a = pt(ap[0], ap[1], ap[2]), b = pt(cx, FY - hw * .1, Z + 16 * .1);
        g.save(); path3(g, [[x0 - .07, FY + .07, Z - .07 * sl], [FX + .07, FY + .07, Z - .07 * sl], [FX - hw, FY - hw, Z + 16], [x0 + hw, FY - hw, Z + 16]]); g.clip();
        const gr = g.createLinearGradient(b.x, b.y, a.x, a.y); gr.addColorStop(0, K.alpha(fc, 0)); gr.addColorStop(.45, K.alpha(fc, 0)); gr.addColorStop(1, K.alpha(K.shade(fc, -.05), .8)); g.fillStyle = gr; g.fillRect(a.x - 40, a.y - 4, 80, b.y - a.y + 8); g.restore();
        K.line(g, [[FX + .07, FY + .07, Z - .07 * sl], [FX - hw, FY - hw, Z + 16]], K.shade(s.rc, -.3), 2.4); K.line(g, [[FX + .07, FY + .07, Z - .07 * sl + .6], [FX - hw, FY - hw, Z + 16.6]], K.shade(s.rc, .3), 1.2); }
      ch = K.chimney(g, { x: cx, y: Y + .36, roof, up: 13, col: s.chim || W.brick });
      K.dormer(g, roof, { side: 'R', x: FX - .14, y: Y + .7, w: .4, up: 8, rise: 5, col: s.w2, roofCol: K.shade(s.rc, -.1) });
    } else {                                                                            // flat roof with a little roof garden
      roof = K.roofFlat(g, { x: x0, y: Y, w, h: H, z: Z, parapet: 5, col: R.slate, wall: s.w2, wallTex: s.t2, cap: T.cream, tex: 'stone' });
      ch = K.chimney(g, { x: x0 + .2, y: Y + .24, z: Z, up: 16, col: s.chim || W.brick });
      K.cyl(g, { x: cx + .1, y: Y + .46, r: .13, z: Z, up: 12, col: W.woodPale, staves: 6, hoops: [.3, .8] });
      K.line(g, [[cx - .1, Y + .98, Z], [cx - .1, Y + .98, Z + 15]], T.wood, 1.2); K.cone(g, { x: cx - .1, y: Y + .98, r: .26, z: Z + 12, up: 7, col: s.par || AC.poppy });
      for (const [bx, by, c] of [[x0 + .16, Y + 1.12, AC.pink], [FX - .16, Y + 1.14, AC.sun], [FX - .14, Y + .74, AC.white]]) { K.cyl(g, { x: bx, y: by, r: .06, r2: .08, z: Z, up: 4, col: R.terracotta, top: G.soilDark }); K.ball(g, bx, by, Z + 7, 3.4, LF.mid); const p = pt(bx, by, Z + 8.5); g.fillStyle = c; g.beginPath(); g.arc(p.x - 1.2, p.y, 1.1, 0, 7); g.arc(p.x + 1.4, p.y + 1, 1.1, 0, 7); g.fill(); }
      m.birds = (m.birds || []).concat([[FX - .3, Y + H - .03, Z + 5]]);
      // a washing line across the roof garden, from the chimney to a pole
      K.line(g, [[FX - .1, Y + .3, Z], [FX - .1, Y + .3, Z + 15]], T.wood, 1.3); m.wash = [[x0 + .26, Y + .3, Z + 14], [FX - .1, Y + .3, Z + 14]];
    }
    if (s.smoke) puff(m, ch, s.smoke[0], s.smoke[1], s.smoke[2], s.smoke[3], 2.8);
    if (s.vane) { vanePole(g, cx, FY - .3, roof.top + 11); m.vane = [cx, FY - .3, roof.top + 11]; }
    return Z;
  }
  def('townhouse', 3, 2, 2, 118, (g, v, m) => {
    // in variant 1 the tall pink house is the wider of the pair and its neighbour is a narrow low wing, so both fronts read
    const Y = .12, H = 1.3, FY = Y + H, xa = .13, wa = v === 1 ? 1.0 : .87, wb = 1.74 - wa, xb = xa + wa, da = xa + wa * .31, db = xb + wb * .31;
    const SP = [
      [{ w1: W.brick, t1: 'brick', w2: W.cream, t2: 'plaster', st: 2, roof: 'gabley', rc: R.terracotta, rt: 'tile', door: D.teal, shut: D.teal, arch: true, box: AC.sun, smoke: [.7, 4, 11, 28] },
       { w1: W.stoneBlue, t1: 'stone', w2: W.sky, t2: 'plaster', st: 3, roof: 'flat', door: D.red, shut: T.white, balc: 2, box: AC.poppy, cur: AC.white }],
      [{ w1: W.stoneWarm, t1: 'stone', w2: W.pink, t2: 'plaster', st: 3, roof: 'mansard', rc: R.verdigris, rt: 'slate', door: D.purple, shut: D.purple, balc: 1, quoin: T.cream, box: AC.violet, cur: AC.white, smoke: [1.4, 3, 5, 20] },
       { w1: W.brickTan, t1: 'brick', w2: W.butter, t2: 'plaster', st: 2, roof: 'hip', rc: R.poppy, rt: 'tile', door: D.green, shut: D.green, arch: true, chim: W.brickTan }],
      [{ w1: W.mint, t1: 'siding', w2: W.mint, t2: 'siding', st: 2, roof: 'gambrely', rc: R.cocoa, rt: 'shingle', door: D.yellow, shut: T.white, frame: T.white, box: AC.poppy, vane: true },
       { w1: W.brickRose, t1: 'brick', w2: W.brickRose, t2: 'brick', st: 3, roof: 'gabley', rc: R.teal, rt: 'slate', door: D.blue, shut: D.blue, balc: 2, arch: true, box: AC.sun, cur: AC.pink, railc: T.white, smoke: [1.05, 5, 8, 24] }]
    ][v], za = 28 + (SP[0].st - 1) * 24, zb = 28 + (SP[1].st - 1) * 24;
    K.shadow(g, { x: xa, y: Y, w: wa, h: H, up: za + 10 }); K.shadow(g, { x: xb, y: Y, w: wb, h: H, up: zb + 10 });
    pave(g, 0, FY, 2, 2 - FY, v === 1 ? G.cobble : G.pavement); pave(g, 1.87, 0, .13, FY, v === 1 ? G.cobble : G.pavement);
    K.fence(g, .04, .1, .04, FY, { kind: 'iron' });
    tHouse(g, m, xa, wa, Y, H, SP[0], false, 20 + v * 7, zb);
    tHouse(g, m, xb, wb, Y, H, SP[1], true, 23 + v * 7, za);
    // the front: railings between the stoops, tubs, and one piece of street furniture (a lamp only in variant 0)
    const fr = (a, b) => K.fence(g, a, FY + .2, b, FY + .2, { kind: 'iron', up: 9 });
    fr(da + .24, db - .24); fr(db + .24, 1.82);                                       // nothing stands beyond x = 1.85: that strip is where the shadow parts this plot from the next
    if (v === 0) { K.pot(g, xa + .66, FY + .34, { plant: 'topiary' }); K.bike(g, 'L', xb + .66, FY + .34, { col: AC.sky }); lamp(g, .14, 1.88); mailbox(g, xb + .02, 1.84, D.blue); m.cat = [.5, 1.92, 0, '#5b5568']; }
    else if (v === 1) { K.planter(g, da + .3, FY + .36, db - .3, FY + .36, { flower: AC.violet }); K.pot(g, 1.72, FY + .34, { plant: 'topiary' }); postBox(g, 1.5, 1.88, D.red); K.bench(g, .34, 1.84, { len: .5 }); m.birds = (m.birds || []).concat([[.9, 1.86, 0], [1.1, 1.92, 0]]); }
    else { K.milkCan(g, xa + .08, FY + .14); K.bike(g, 'L', xb + .66, FY + .34, { col: AC.orange });
      K.tree(g, .2, 1.84, { kind: 'blossom', s: .42, seed: 3 }); pram(g, 1.0, 1.86, D.teal); m.cat = [.6, 1.9, 0, '#fffdf5']; }
  }, (g, m, t, e) => {
    const s = (e.id | 0) * 1.91;
    smokes(g, m, t + s);
    if (m.wash) washing(g, m.wash[0], m.wash[1], t, s, [AC.white, AC.pink, AC.sun, AC.white], 2.2);
    if (m.vane) vane(g, m.vane[0], m.vane[1], m.vane[2], t, s);
    if (m.flick) for (const f of m.flick) flicker(g, f, t, s + f[3]);
    if (m.cat) cat(g, m.cat[0], m.cat[1], m.cat[2], t, s, m.cat[3]);
    if (m.birds) m.birds.forEach((b, i) => bird(g, b[0], b[1], b[2], t, s + i * 3.3));
  }, undefined, (g, p, t, e) => {
    // rendered townhouses: chimney smoke; variant 1 has a street lamp
    rHouseSmoke(g, p.smoke, t, e); rGlow(g, p.lamp, t, (e.id | 0) * 1.91);
  });

  // =====================================================================================================================
  // VILLA (3 x 2): a grand two-storey house with a columned porch, a balcony, a corner tower and a formal garden.
  // =====================================================================================================================
  def('villa', 3, 3, 2, 132, (g, v, m) => {
    const X = .15, Y = .1, WD = 1.95, H = 1.3, FY = Y + H, FX = X + WD, Z1 = 28, Z2 = 54, dx = X + .92;
    const C = [
      { wall: W.white, g1: W.white, roof: R.terracotta, rt: 'tile', shut: D.blue, door: D.blue, tw: W.white, tr: R.poppy, hedge: undefined, flag: AC.sky },
      { wall: W.peach, g1: W.stoneWarm, roof: R.moss, rt: 'shingle', shut: D.green, door: D.wood, tw: W.peach, tr: R.moss, hedge: AC.pink, flag: AC.sun },
      { wall: W.lilac, g1: W.lilac, roof: R.plum, rt: 'slate', shut: D.purple, door: D.red, tw: W.stoneBlue, tr: R.verdigris, hedge: AC.white, flag: AC.pink }
    ][v], TX = 2.04, TY = .2, TW = .68, TZ = 84, tcx = TX + TW / 2, tcy = TY + TW / 2;
    K.shadow(g, { x: X, y: Y, w: WD, h: H, up: 70 }); K.shadow(g, { x: TX, y: TY, w: TW, h: TW, up: 110 });
    pave(g, dx - .3, FY, .6, 2 - FY, G.pavement); pave(g, FX, .9, .9, 1.1, v === 1 ? G.sand : G.pavement, v === 1 ? 'none' : 'stone');
    K.hedge(g, .07, .1, .07, 1.9, { up: 9, thick: .13, flower: C.hedge });
    // main block: two storeys
    K.box(g, { x: X, y: Y, w: WD, h: H, up: Z1, col: C.g1, tex: v === 1 ? 'stone' : 'plaster', top: false, base: { up: 5, col: W.stone }, seed: 50 + v });
    K.box(g, { x: X - .03, y: Y - .03, w: WD + .06, h: H + .06, z: Z1 - 1, up: 2.4, col: T.cream, ao: false });
    K.box(g, { x: X, y: Y, w: WD, h: H, z: Z1 + 1.4, up: Z2 - Z1 - 1.4, col: C.wall, tex: 'plaster', top: false, eave: 6, seed: 60 + v });
    if (v !== 1) { quoins(g, 'L', X, FY, 0, Z2, T.cream, 1); quoins(g, 'L', FX, FY, 0, Z2, T.cream, -1); }
    // left wall: door under a porch, tall windows, balcony door above
    for (const wx of [X + .3, X + 1.56]) {
      K.window(g, 'L', wx, FY, 9, { w: 10, h: 15, shape: v === 2 ? 'arch' : 'rect', shutters: v === 2 ? undefined : C.shut, mull: [1, 2], box: wx > 1 });
      K.window(g, 'L', wx, FY, Z1 + 8, { w: 10, h: 13, shutters: C.shut, curtain: AC.white, lit: wx < 1 });
    }
    m.flick = [['L', X + .3, FY, Z1 + 8, 10, 13]];
    K.box(g, { x: dx - .42, y: FY, w: .84, h: .34, up: 2.6, col: T.stone });                         // porch deck
    K.door(g, 'L', dx, FY, { z: 2.6, w: 13, h: 20, col: C.door, double: true, arch: true });
    K.steps(g, 'L', dx, FY + .34, { w: 26, n: 1 });
    K.door(g, 'L', dx, FY, { z: Z1 + 3, w: 12, h: 17, col: T.cream, glass: true, double: true, knob: false });
    for (const cx of [dx - .37, dx + .37]) K.cyl(g, { x: cx, y: FY + .29, r: .04, z: 2.6, up: Z1 - 2.6, col: T.white, top: false, ao: false });
    balcony(g, 'L', dx, FY, Z1 - .4, 27, .34, { rail: v === 0 ? T.iron : T.white, col: T.cream });
    for (const cx of [dx - .37, dx + .37]) { K.cyl(g, { x: cx, y: FY + .3, r: .055, r2: .09, z: Z1 + 2, up: 3.4, col: R.terracotta, top: G.soilDark, ao: false }); K.ball(g, cx, FY + .3, Z1 + 9, 3.6, LF.mid); const p = pt(cx, FY + .3, Z1 + 10); g.fillStyle = v === 1 ? AC.pink : AC.poppy; g.beginPath(); g.arc(p.x - 1.3, p.y, 1.1, 0, 7); g.arc(p.x + 1.4, p.y + .8, 1.1, 0, 7); g.arc(p.x, p.y - 1.8, 1.1, 0, 7); g.fill(); }
    // right wall (the part beside the tower)
    K.window(g, 'R', FX, Y + 1.08, 9, { w: 9, h: 14, shutters: C.shut }); K.window(g, 'R', FX, Y + 1.08, Z1 + 8, { w: 9, h: 13, shutters: C.shut, box: true });
    // main roof
    let roof, ch;
    if (v === 0) { roof = K.roofHip(g, { x: X, y: Y, w: WD, h: H, z: Z2, rise: 24, col: C.roof, tex: C.rt, trim: T.cream, over: .12 }); ch = K.chimney(g, { x: X + .42, y: Y + .62, roof, up: 12, col: W.stoneWarm, tex: 'stone' }); puff(m, ch, .9, 5, 10, 27, 3.2); K.dormer(g, roof, { side: 'L', x: X + .62, y: FY - .12, w: .44, up: 9, rise: 6, col: C.wall, roofCol: K.shade(C.roof, -.1) }); }
    else if (v === 1) { roof = K.roofMansard(g, { x: X, y: Y, w: WD, h: H, z: Z2, rise: 17, inset: .34, col: C.roof, tex: C.rt, trim: T.cream, over: .1, topCol: R.slate }); for (const wx of [X + .4, X + 1.3]) K.dormer(g, roof, { side: 'L', x: wx, y: FY - .05, w: .42, up: 9, rise: 5, col: C.wall, roofCol: C.roof }); ch = K.chimney(g, { x: X + .5, y: Y + .5, z: Z2 + 17, up: 10 }); }
    else { roof = K.roofGable(g, { x: X, y: Y, w: WD, h: H, z: Z2, rise: 25, axis: 'x', col: C.roof, tex: C.rt, wall: C.wall, wallTex: 'plaster', trim: T.cream, over: .1 }); for (const wx of [X + .46, X + 1.3]) K.dormer(g, roof, { side: 'L', x: wx, y: FY - .16, w: .44, up: 9, rise: 6, col: C.wall, roofCol: K.shade(C.roof, -.1) }); ch = K.chimney(g, { x: X + .9, y: Y + .4, roof, up: 10, col: W.brickRose }); puff(m, ch, 1.3, 3, 14, 22, 3); }
    // the tower
    let top;
    if (v === 0) {
      K.cyl(g, { x: tcx, y: tcy, r: .36, up: TZ, col: C.tw, tex: 'stone', hoops: [.34, .66], hoopCol: T.stone, hoopW: 2 });
      for (const z of [10, 38, 64]) { K.window(g, 'L', tcx, tcy + .36, z, { w: 6, h: 11, shape: 'arch', mull: [0, 1], lit: z === 38 }); K.window(g, 'R', tcx + .36, tcy, z, { w: 6, h: 11, shape: 'arch', mull: [0, 1] }); }
      top = K.roofCone(g, { x: tcx, y: tcy, r: .36, z: TZ, rise: 34, col: C.tr, tex: 'shingle', over: .09 }).top;
    } else {
      K.box(g, { x: TX, y: TY, w: TW, h: TW, up: TZ, col: C.tw, tex: v === 2 ? 'stone' : 'plaster', top: false, base: { up: 5, col: W.stone }, eave: 5, seed: 70 + v });
      for (const z of [Z1 - 1, Z2 - 1]) K.box(g, { x: TX - .025, y: TY - .025, w: TW + .05, h: TW + .05, z, up: 2.2, col: T.cream, ao: false, top: false });
      for (const z of [10, Z1 + 8, Z2 + 8]) { K.window(g, 'L', tcx, TY + TW, z, { w: 8, h: z > Z2 ? 12 : 13, shape: 'arch', mull: [1, 1], lit: z > Z2 }); K.window(g, 'R', TX + TW, tcy, z, { w: 8, h: z > Z2 ? 12 : 13, shape: 'arch', mull: [1, 1], box: z < Z1 }); }
      if (v === 1) top = K.roofPyramid(g, { x: TX, y: TY, w: TW, h: TW, z: TZ, rise: 32, col: C.tr, tex: 'shingle', trim: T.cream, over: .1 }).top;
      else { K.box(g, { x: TX - .04, y: TY - .04, w: TW + .08, h: TW + .08, z: TZ, up: 3, col: T.cream, ao: false }); top = K.roofDome(g, { x: tcx, y: tcy, r: .33, z: TZ + 3, rise: 20, col: C.tr, ribs: 6 }).top; }
    }
    K.line(g, [[tcx, tcy, top - 2], [tcx, tcy, top + 11]], T.iron, 1.2); K.ball(g, tcx, tcy, top + 1, 2, T.gold); m.flag = [tcx, tcy, top + 11, C.flag];
    // the garden beside the tower
    const gx = v === 1 ? 2.46 : 2.5, gy = 1.46;                                           // nothing tall beyond x = 2.85 (the strip that parts this plot from the next)
    if (v === 0) {                                                                         // an oval pool with a stone rim
      K.cyl(g, { x: gx, y: gy, r: .32, up: 3, col: T.stone, top: G.water2, shadow: true }); const p = pt(gx, gy, 3); g.fillStyle = G.water1; g.beginPath(); g.ellipse(p.x - 2, p.y - 1, 9, 3.6, 0, 0, 7); g.fill(); m.pool = [gx, gy, 3, .3];
      K.pot(g, 2.2, 1.08, { plant: 'topiary' }); K.pot(g, 2.78, 1.06, { plant: 'topiary' }); K.bench(g, 2.46, 1.9, { len: .5, col: W.boardWhite });
    } else if (v === 1) {                                                                  // rose beds round a sundial
      for (const [bx, by] of [[2.24, 1.24], [2.68, 1.24], [2.24, 1.72], [2.68, 1.72]]) { K.ground(g, q => { const p = pt(bx, by, 0); q.fillStyle = G.soil; q.beginPath(); q.ellipse(p.x, p.y, 9, 4.5, 0, 0, 7); q.fill(); }); K.flowers(g, bx, by, { n: 6, r: .13, cols: [AC.poppy, AC.pink, AC.white], seed: bx * 9 + by }); }
      K.cyl(g, { x: gx, y: gy, r: .07, up: 8, col: T.stone, shadow: true }); K.cyl(g, { x: gx, y: gy, r: .1, z: 8, up: 1.4, col: T.stone }); K.line(g, [[gx - .05, gy, 9.4], [gx + .04, gy, 13]], T.gold, 1.2);
      K.bench(g, 2.8, 1.48, { dir: 'R', len: .44 }); m.birds = [[2.46, 1.9, 0]];
    } else {                                                                               // a little tiered fountain
      K.cyl(g, { x: gx, y: gy, r: .3, up: 4, col: T.stone, tex: 'stone', top: G.water2, shadow: true }); K.cyl(g, { x: gx, y: gy, r: .04, z: 4, up: 9, col: T.stone, ao: false }); K.cyl(g, { x: gx, y: gy, r: .12, r2: .15, z: 12, up: 2.4, col: T.stone, top: G.water1, ao: false });
      m.jet = [gx, gy, 15, .26, 4]; K.pot(g, 2.2, 1.9, { flower: AC.white }); K.pot(g, 2.78, 1.06, { flower: AC.pink }); K.bush(g, 2.66, 1.9, { r: 6, flower: AC.white });
    }
    // front garden, back to front
    K.bush(g, X + 1.6, FY + .2, { r: 6.5, flower: v === 0 ? AC.sun : C.hedge, seed: 8 });
    if (v === 0) lamp(g, .26, 1.9, { up: 30 });                                                           // a lamp in variant 0 only, at the west corner clear of the front
    else if (v === 1) { K.box(g, { x: FX - .17, y: 1.72, w: .18, h: .18, up: 8, col: T.stone, tex: 'stone', shadow: true }); K.cyl(g, { x: FX - .08, y: 1.81, r: .04, r2: .085, z: 8, up: 5, col: W.stone, top: G.soilDark, ao: false }); K.ball(g, FX - .08, 1.81, 16, 3.6, LF.mid); const p = pt(FX - .08, 1.81, 17); g.fillStyle = AC.pink; g.beginPath(); g.arc(p.x - 1.6, p.y, 1.1, 0, 7); g.arc(p.x + 1.3, p.y + .8, 1.1, 0, 7); g.arc(p.x, p.y - 1.9, 1.1, 0, 7); g.fill(); }
    else { pillar(g, dx - .36, 1.9); pillar(g, dx + .36, 1.9); }
    if (v !== 0) K.tree(g, .3, 1.74, { kind: v === 1 ? 'poplar' : 'blossom', s: .6, seed: 5 }); else K.pot(g, .56, 1.72, { plant: 'topiary', s: 1.2 });
    K.hedge(g, .14, 1.94, dx - (v === 2 ? .46 : .34), 1.94, { up: 8, thick: .13, flower: C.hedge }); K.hedge(g, dx + .56, 1.94, FX, 1.94, { up: 8, thick: .13, flower: C.hedge });
  }, (g, m, t, e) => {
    const s = (e.id | 0) * 2.3;
    smokes(g, m, t + s);
    for (const f of m.flick) flicker(g, f, t, s);
    K.flag(g, m.flag[0], m.flag[1], m.flag[2], t + s, { w: 12, h: 7, col: m.flag[3], col2: AC.white });
    if (m.pool) ripples(g, m.pool[0], m.pool[1], m.pool[2], m.pool[3], t, s);
    if (m.jet) fountainJet(g, m.jet[0], m.jet[1], m.jet[2], m.jet[3], m.jet[4], t, s, 5, 9);
    if (m.birds) m.birds.forEach((b, i) => bird(g, b[0], b[1], b[2], t, s + i * 3.3, '#b98a54'));
  }, undefined, (g, p, t, e, now, rv) => {
    // rendered villas: chimney smoke. On variant 2 the chimney stands behind the roof lantern and only the left edge
    // of its pot shows, so the smoke starts there (measured on villa_2.webp) and not on the hidden middle of the pot.
    rHouseSmoke(g, rv === 2 && p.smoke ? { x: p.smoke.x - 3.2, y: p.smoke.y - 1 } : p.smoke, t, e);
    if (rv === 2) {                                                   // glints on the garden pool (corners measured on villa_2.webp), keeping off the beach ball
      const s = (e.id | 0) * 2.3; for (let i = 0; i < 4; i++) { const u = .5 + .3 * Math.sin(t * .5 + i * 1.9 + s), w = .5 + .32 * Math.cos(t * .37 + i * 2.4 + s), x = 2.5 + u * 12.5 + w * 26.5, y = 53 - u * 6 + w * 13.6; if (Math.hypot(x - 24.5, y - 55) < 6.5) continue; g.fillStyle = 'rgba(255,255,255,.6)'; g.fillRect(x - 1.6, y, 3.2, .7); }
    }
  });

  // clip to the side of the screen line through 3D points a and b on which the 3D point keep lies (for roofs that meet)
  function clipSide(g, a, b, keep) {
    const A = pt(a[0], a[1], a[2]), B = pt(b[0], b[1], b[2]), Q = pt(keep[0], keep[1], keep[2]), l = Math.hypot(B.x - A.x, B.y - A.y), ux = (B.x - A.x) / l, uy = (B.y - A.y) / l, L = 600; let nx = -uy, ny = ux;
    if ((Q.x - A.x) * nx + (Q.y - A.y) * ny < 0) { nx = -nx; ny = -ny; }
    g.beginPath(); g.moveTo(A.x - ux * L, A.y - uy * L); g.lineTo(B.x + ux * L, B.y + uy * L); g.lineTo(B.x + ux * L + nx * L, B.y + uy * L + ny * L); g.lineTo(A.x - ux * L + nx * L, A.y - uy * L + ny * L); g.closePath(); g.clip();
  }
  const path3 = (g, pts) => { g.beginPath(); pts.forEach((p, i) => { const s = pt(p[0], p[1], p[2]); i ? g.lineTo(s.x, s.y) : g.moveTo(s.x, s.y); }); g.closePath(); };
  // a clock: the face is part of the sprite, the hands are drawn each frame from the real time
  // Both faces of the tower must read the same time. A wall is drawn sheared, so the same angle on the left and the
  // right wall would point two different ways on screen; clockDir gives the direction IN WALL SPACE that appears on
  // screen at clock angle a, and the hour marks and the hands of both faces are set out with it.
  const clockDir = (side, a) => { const x = Math.sin(a), y = -Math.cos(a) - (side === 'R' ? -.5 : .5) * x, l = Math.hypot(x, y); return [x / l, y / l]; };
  function clockFace(g, side, tx, ty, z, r) {
    on(g, side, tx, ty, z, q => { const d = side === 'R' ? -.16 : 0; q.fillStyle = K.alpha(P.dark, .25); q.beginPath(); q.arc(.8, .9, r + 1.8, 0, 7); q.fill(); q.fillStyle = K.shade(T.gold, d); q.beginPath(); q.arc(0, 0, r + 1.8, 0, 7); q.fill(); q.fillStyle = K.shade(T.cream, d); q.beginPath(); q.arc(0, 0, r, 0, 7); q.fill();
      q.fillStyle = K.shade(T.wood, d); for (let k = 0; k < 12; k++) { const u = clockDir(side, k * PI / 6); q.beginPath(); q.arc(u[0] * (r - 1.6), u[1] * (r - 1.6), k % 3 ? .45 : .95, 0, 7); q.fill(); } });
  }
  function clockHands(g, side, tx, ty, z, r, now) {
    const d = new Date(now), mm = (d.getMinutes() + d.getSeconds() / 60) / 60 * 2 * PI, hh = ((d.getHours() % 12) + d.getMinutes() / 60) / 12 * 2 * PI, ss = d.getSeconds() / 60 * 2 * PI, H = clockDir(side, hh), M = clockDir(side, mm), S = clockDir(side, ss);
    on(g, side, tx, ty, z, q => { q.lineCap = 'round'; q.strokeStyle = side === 'R' ? K.shade(T.wood, -.16) : T.wood; q.lineWidth = 1.6; q.beginPath(); q.moveTo(0, 0); q.lineTo(H[0] * r * .5, H[1] * r * .5); q.stroke(); q.lineWidth = 1.05; q.beginPath(); q.moveTo(0, 0); q.lineTo(M[0] * r * .8, M[1] * r * .8); q.stroke(); q.strokeStyle = side === 'R' ? K.shade(D.red, -.16) : D.red; q.lineWidth = .7; q.beginPath(); q.moveTo(-S[0] * r * .2, -S[1] * r * .2); q.lineTo(S[0] * r * .86, S[1] * r * .86); q.stroke(); q.fillStyle = D.red; q.beginPath(); q.arc(0, 0, 1, 0, 7); q.fill(); });
  }
  // a hanging cloth banner that sways (dyn): (side, tx, ty, z) is the middle of its top edge
  function banner(g, side, tx, ty, z, t, seed, col, w, h) {
    const sw = K.sway(t, seed, 1.2), hw = w / 2; on(g, side, tx, ty, z, q => { const c = side === 'R' ? K.shade(col, -.16) : col; poly2(q, [[-hw, 0], [hw, 0], [hw + sw * .6, h - 3.5], [sw, h], [-hw + sw * .6, h - 3.5]], c); q.fillStyle = K.alpha(P.light, .25); q.fillRect(-hw, 0, 1.2, h - 4);
      q.fillStyle = side === 'R' ? K.shade(T.gold, -.1) : T.gold; q.beginPath(); q.arc(sw * .3, h * .38, hw * .55, 0, 7); q.fill(); q.fillRect(-hw * .65 + sw * .4, h * .62, hw * 1.3, .9); });
  }
  // paint a list of [depth, fn] back to front
  const paintSorted = items => items.sort((a, b) => a[0] - b[0]).forEach(it => it[1]());
  // a stone gate pillar with a ball on top
  function pillar(g, tx, ty, col) { K.box(g, { x: tx - .07, y: ty - .07, w: .14, h: .14, up: 12, col: col || W.stone, tex: 'stone', shadow: true }); K.box(g, { x: tx - .09, y: ty - .09, w: .18, h: .18, z: 12, up: 1.8, col: T.stone, ao: false }); K.ball(g, tx, ty, 16.4, 2.8, T.stone); }
  function butterfly(g, tx, ty, t, seed, col) {
    const a = t * .5 + seed, x = tx + Math.cos(a) * .22 + Math.sin(a * 2.3) * .08, y = ty + Math.sin(a * 1.3) * .2, p = pt(x, y, 9 + Math.sin(t * 2 + seed) * 3), f = Math.abs(Math.sin(t * 11 + seed)) * 1.8 + .4;
    g.fillStyle = col; g.beginPath(); g.ellipse(p.x - f * .5, p.y, f * .55, 1.4, -.3, 0, 7); g.ellipse(p.x + f * .5, p.y, f * .55, 1.4, .3, 0, 7); g.fill(); g.fillStyle = '#3b3550'; g.fillRect(p.x - .25, p.y - 1, .5, 2);
  }

  // =====================================================================================================================
  // PARK (3 x 3): a formal garden. Paths cross at a tiered fountain; trees, benches, flower beds, lamps, a picnic.
  // =====================================================================================================================
  def('park', 1, 3, 3, 78, (g, v, m) => {
    const c = 1.5;
    K.ground(g, q => {
      K.top(q, { x: .02, y: .02, w: 2.96, h: 2.96, col: G.grassLight, raw: true, rim: false });
      on(q, 'T', 0, 0, 0, s => {
        s.save(); s.beginPath(); s.rect(.6, .6, 94.8, 94.8); s.clip();
        s.fillStyle = K.alpha(G.grass, .4); for (let i = 0; i < 12; i += 2) s.fillRect(i * 8, 0, 8, 96);                      // mown stripes
        s.fillStyle = G.pavementEdge; s.fillRect(40, 0, 16, 96); s.fillRect(0, 40, 96, 16); s.beginPath(); s.arc(48, 48, 27, 0, 7); s.fill();
        s.fillStyle = G.sand; s.fillRect(41.2, 0, 13.6, 96); s.fillRect(0, 41.2, 96, 13.6); s.beginPath(); s.arc(48, 48, 25.8, 0, 7); s.fill();
        const rnd = K.rng(77); for (let i = 0; i < 150; i++) { const a = rnd() * 96, b = 41.5 + rnd() * 13, hz = rnd() < .5; s.fillStyle = K.alpha(rnd() < .5 ? G.pavementEdge : P.light, .5); s.fillRect(hz ? a : b, hz ? b : a, 1.6, 1); }
        for (let i = 0; i < 90; i++) { const a = rnd() * 7, r = 15 + rnd() * 10; s.fillStyle = K.alpha(rnd() < .5 ? G.pavementEdge : P.light, .5); s.fillRect(48 + Math.cos(a) * r, 48 + Math.sin(a) * r, 1.6, 1); }
        s.fillStyle = G.soil;                                                                                                    // four curved flower beds
        for (let k = 0; k < 4; k++) { const a0 = k * PI / 2 + .42, a1 = (k + 1) * PI / 2 - .42; s.beginPath(); s.arc(48, 48, 36, a0, a1); s.arc(48, 48, 29, a1, a0, true); s.closePath(); s.fill(); }
        s.fillStyle = K.alpha(G.soilDark, .5); for (let i = 0; i < 80; i++) { const a = rnd() * 7, r = 29.5 + rnd() * 6; if (Math.abs(Math.cos(a) * Math.sin(a)) > .2) s.fillRect(48 + Math.cos(a) * r, 48 + Math.sin(a) * r, 1.2, .9); }
        // picnic cloth
        s.translate(74, 74); s.rotate(.3); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { s.fillStyle = (i + j) % 2 ? AC.white : AC.poppy; s.fillRect(-7 + i * 3.5, -7 + j * 3.5, 3.5, 3.5); }
        s.restore();
      });
      const rnd = K.rng(5); for (let i = 0; i < 26; i++) { const x = .15 + rnd() * 2.7, y = .15 + rnd() * 2.7; if (Math.abs(x - c) > .32 && Math.abs(y - c) > .32 && Math.hypot(x - c, y - c) > 1.2) K.tuft(q, x, y, { s: .8, col: G.grass }); }
    });
    const it = [], at = (x, y, fn) => it.push([x + y, fn]);
    // far hedges, near railings, gate pillars at the four entrances
    for (const [a, b] of [[.1, 1.2], [1.8, 2.9]]) {
      at(0, a - 5, () => K.hedge(g, .08, a, .08, b, { up: 8, thick: .13, flower: AC.pink })); at(a - 5, .01, () => K.hedge(g, a, .08, b, .08, { up: 8, thick: .13, flower: AC.white }));
      at(a, 2.94, () => K.fence(g, a, 2.94, b, 2.94, { kind: 'iron', up: 9 })); at(2.94, a, () => K.fence(g, 2.94, a, 2.94, b, { kind: 'iron', up: 9 }));
    }
    for (const [x, y] of [[1.22, .08], [1.78, .08], [.08, 1.22], [.08, 1.78], [1.22, 2.92], [1.78, 2.92], [2.92, 1.22], [2.92, 1.78]]) at(x, y, () => pillar(g, x, y));
    // trees and shrubs
    at(.46, .46, () => K.tree(g, .46, .46, { kind: 'round', s: 1, seed: 2 })); at(1.0, .3, () => K.tree(g, 1.0, .3, { kind: 'poplar', s: .8, seed: 3 })); at(.3, 1.0, () => K.tree(g, .3, 1.0, { kind: 'pine', s: .78, seed: 4 }));
    at(2.52, .5, () => K.tree(g, 2.52, .5, { kind: 'blossom', s: .86, seed: 6 })); at(.5, 2.5, () => K.tree(g, .5, 2.5, { kind: 'apple', s: .86, seed: 7 }));
    at(2.1, .3, () => K.bush(g, 2.1, .3, { r: 7, flower: AC.sun })); at(.3, 2.08, () => K.bush(g, .3, 2.08, { r: 7, flower: AC.violet })); at(2.75, .95, () => K.bush(g, 2.75, .95, { r: 6 })); at(.95, 2.75, () => K.bush(g, .95, 2.75, { r: 6, flower: AC.pink }));
    // flowers in the four beds, each bed its own colours
    const beds = [[AC.poppy, AC.sun], [AC.violet, AC.white], [AC.pink, AC.white], [AC.sun, AC.orange]];
    for (let k = 0; k < 4; k++) for (let j = 0; j < 5; j++) { const a = k * PI / 2 + .5 + j * (PI / 2 - 1) / 4, x = c + Math.cos(a) * 1.02, y = c + Math.sin(a) * 1.02; at(x, y, () => K.flowers(g, x, y, { n: 4, r: .07, cols: beds[k], seed: k * 9 + j })); }
    // benches, lamps, picnic
    at(2.2, .8, () => K.bench(g, 2.2, .8, { len: .56 })); at(.8, 2.2, () => K.bench(g, .8, 2.2, { dir: 'R', len: .56 }));
    at(1.16, 2.5, () => lamp(g, 1.16, 2.5)); at(2.5, 1.16, () => lamp(g, 2.5, 1.16)); at(1.14, .62, () => K.pot(g, 1.14, .62, { plant: 'topiary', s: 1.1 }));
    at(2.42, 2.2, () => { K.crate(g, 2.42, 2.2, { s: .62, col: W.wood }); K.ball(g, 2.42, 2.2, 7.5, 2, AC.poppy); K.ball(g, 2.36, 2.24, 7, 1.8, AC.lime); });
    at(2.14, 2.5, () => { K.shadowRound(g, 2.14, 2.5, .07, 5); K.ball(g, 2.14, 2.5, 3.4, 3.4, AC.sky); const p = pt(2.14, 2.5, 3.4); g.fillStyle = AC.white; g.beginPath(); g.ellipse(p.x, p.y, 3.4, 1.1, -.3, 0, 7); g.fill(); });
    at(2.62, 2.62, () => K.pot(g, 2.62, 2.62, { plant: 'topiary', s: 1.1 }));
    // the fountain: basin, stem, bowl, top bowl
    at(c + .3, c + .3, () => {
      K.cyl(g, { x: c, y: c, r: .5, up: 6, col: T.stone, tex: 'stone', top: G.water2, shadow: true });
      const p = pt(c, c, 6); g.fillStyle = G.water1; g.beginPath(); g.ellipse(p.x - 3, p.y - 1.5, 14, 5.6, 0, 0, 7); g.fill(); g.strokeStyle = K.alpha(G.water3, .6); g.lineWidth = 1.4; g.beginPath(); g.ellipse(p.x, p.y, 21, 10.5, 0, PI * 1.05, PI * 1.95); g.stroke();
      K.cyl(g, { x: c, y: c, r: .1, r2: .06, z: 5, up: 12, col: T.stone, ao: false, top: false }); K.cyl(g, { x: c, y: c, r: .14, r2: .27, z: 16, up: 3.4, col: W.stoneWarm, top: G.water1, ao: false });
      K.cyl(g, { x: c, y: c, r: .05, z: 19, up: 8, col: T.stone, ao: false, top: false }); K.cyl(g, { x: c, y: c, r: .07, r2: .13, z: 26, up: 2.4, col: W.stoneWarm, top: G.water1, ao: false }); K.ball(g, c, c, 30.5, 2.2, T.gold);
    });
    paintSorted(it);
    m.f = [c, c];
  }, (g, m, t, e) => {
    const s = (e.id | 0) * 1.1, c = m.f[0];
    ripples(g, c, c, 6, .46, t, s);
    fountainJet(g, c, c, 19.4, .44, 6, t, s, 8, 4.5); fountainJet(g, c, c, 31, .2, 19.4, t + .4, s, 6, 6);
    bird(g, 2.0, 2.3, 0, t, s + 1); bird(g, 1.55, 2.62, 0, t, s + 4.4, '#b98a54'); bird(g, 2.66, 1.5, 0, t, s + 7.7);
    butterfly(g, 2.3, 1.0, t, s, AC.sun); butterfly(g, .9, 2.0, t, s + 3, AC.white); butterfly(g, 1.0, 1.0, t, s + 5, AC.pink);
  }, undefined, (g, p, t, e) => {
    // rendered park: the fountain's bowls and basin are in the picture; the falling water, the lamp's flicker, the
    // birds on the paving and the butterflies over the flower beds are drawn here. Sizes and the spots of the beds and
    // paving are measured on park_0.webp, all relative to the recorded fountain point (the top bowl).
    const s = (e.id | 0) * 1.1, f = p.fountain || { x: 0, y: 22.1 }, fx = f.x, fy = f.y;
    rFall(g, fx, fy + .5, 4.2, fx, fy + 8.6, 9.5, 6, t + .4, s, .25, PI - .25, false);                  // top bowl to the middle tier
    rFall(g, fx, fy + 9.6, 11.2, fx, fy + 21.5, 13.4, 7, t, s, .2, PI - .2, true);                      // middle tier to the basin
    for (let i = 0; i < 3; i++) { const x = fx + Math.sin(t * .6 + i * 1.9 + s) * 11, y = fy + 24.2 + Math.cos(t * .45 + i * 2.4 + s) * 1.6; g.fillStyle = 'rgba(255,255,255,.55)'; g.fillRect(x - 1.8, y, 3.6, .7); }
    rGlow(g, p.lamp, t, s);
    const at = (dx, dy) => gt(fx + dx, fy + dy);
    let q = at(-13, 37); bird(g, q[0], q[1], 0, t, s + 1); q = at(31, 33); bird(g, q[0], q[1], 0, t, s + 4.4, '#b98a54');
    q = at(3, 51); butterfly(g, q[0], q[1], t, s, AC.sun); q = at(50, 12); butterfly(g, q[0], q[1], t, s + 3, AC.white); q = at(-49, 32); butterfly(g, q[0], q[1], t, s + 5, AC.pink);
  });

  // =====================================================================================================================
  // SCHOOL (3 x 2): a brick schoolhouse with an entrance gable, a bell cupola, a flag and a playground.
  // =====================================================================================================================
  def('school', 1, 3, 2, 118, (g, v, m) => {
    const X = .14, Y = .1, WD = 2.72, H = 1.16, FY = Y + H, FX = X + WD, Z1 = 30, Z2 = 56, cx = 1.5, rc = R.teal;
    K.shadow(g, { x: X, y: Y, w: WD, h: H, up: 74, peak: 18 });
    pave(g, 0, FY, 3, 2 - FY, G.pavement); pave(g, cx - .3, FY + .16, .6, 2 - FY - .16, G.cobble);
    K.ground(g, q => on(q, 'T', 2.05, 1.62, 0, s => {                                       // hopscotch chalked on the paving
      s.strokeStyle = K.alpha(AC.white, .9); s.lineWidth = .9; const sq = (i, j, c2) => { s.fillStyle = K.alpha(c2, .45); s.fillRect(i * 5, j * 5, 5, 5); s.strokeRect(i * 5, j * 5, 5, 5); };
      sq(0, .5, AC.sun); sq(1, .5, AC.sky); sq(2, 0, AC.pink); sq(2, 1, AC.lime); sq(3, .5, AC.orange); sq(4, 0, AC.sky); sq(4, 1, AC.sun);
    }));
    K.fence(g, .04, .1, .04, 1.96, { kind: 'picket' });
    K.box(g, { x: X, y: Y, w: WD, h: H, up: Z1, col: W.brick, tex: 'brick', top: false, base: { up: 5, col: W.stone }, seed: 80 });
    K.box(g, { x: X - .03, y: Y - .03, w: WD + .06, h: H + .06, z: Z1 - 1, up: 2.4, col: T.cream, ao: false });
    K.box(g, { x: X, y: Y, w: WD, h: H, z: Z1 + 1.4, up: Z2 - Z1 - 1.4, col: W.brick, tex: 'brick', top: false, eave: 6, seed: 81 });
    quoins(g, 'L', X, FY, 0, Z2, T.cream, 1); quoins(g, 'L', FX, FY, 0, Z2, T.cream, -1); quoins(g, 'R', FX, FY, 0, Z2, T.cream, 1); quoins(g, 'R', FX, Y, 0, Z2, T.cream, -1);
    for (const wx of [.42, .82, 2.18, 2.58]) { K.window(g, 'L', wx, FY, 9, { w: 9, h: 15, mull: [1, 2], lintel: T.stone }); K.window(g, 'L', wx, FY, Z1 + 8, { w: 9, h: 13, mull: [1, 2], lintel: T.stone, lit: wx === .82, box: wx > 2.5 }); }
    for (const wy of [.36, .82]) { K.window(g, 'R', FX, Y + wy, 9, { w: 10, h: 15, mull: [1, 2], lintel: T.stone, box: wy > .5 }); K.window(g, 'R', FX, Y + wy, Z1 + 8, { w: 10, h: 13, mull: [1, 2], lintel: T.stone, curtain: AC.sun }); }
    m.flick = [['L', .82, FY, Z1 + 8, 9, 13, 1, 2]];
    K.vine(g, 'L', X + .08, FY, 0, { w: 10, h: 40, col: LF.dark });
    const roof = K.roofGable(g, { x: X, y: Y, w: WD, h: H, z: Z2, rise: 24, axis: 'x', col: rc, tex: 'shingle', wall: W.brick, wallTex: 'brick', trim: T.cream, over: .1 });
    K.window(g, 'R', FX, Y + H / 2, Z2 + 5, { w: 8, h: 8, shape: 'round' });
    K.chimney(g, { x: X + .36, y: Y + .36, roof, up: 12, col: W.brick });
    // bell cupola on the ridge: an open belfry with an arch on each side; the bell hangs inside and is drawn each frame
    const bz = roof.top - 3, cw = .48, cz = 21, yc = Y + H / 2; K.box(g, { x: cx - cw / 2 - .03, y: yc - cw / 2 - .03, w: cw + .06, h: cw + .06, z: bz, up: 3, col: T.cream, ao: false });
    K.box(g, { x: cx - cw / 2, y: yc - cw / 2, w: cw, h: cw, z: bz + 3, up: cz - 3, col: W.boardWhite, tex: 'plank', board: 3, ao: false, top: false, eave: 3 });
    belfryArch(g, 'L', cx, yc + cw / 2, bz + 5, 9.4, 13.4); belfryArch(g, 'R', cx + cw / 2, yc, bz + 5, 9.4, 13.4); m.bell = [['L', cx, yc + cw / 2, bz + 5, 9.4, 13.4], ['R', cx + cw / 2, yc, bz + 5, 9.4, 13.4]];
    const cone = K.roofPyramid(g, { x: cx - cw / 2, y: yc - cw / 2, w: cw, h: cw, z: bz + cz, rise: 16, col: R.poppy, tex: 'shingle', trim: T.cream, over: .07 });
    K.ball(g, cx, yc, cone.top + 1.5, 2, T.gold);
    // entrance bay with its own gable, in front of the left wall
    K.box(g, { x: cx - .4, y: FY, w: .8, h: .16, up: Z2, col: W.brickRose, tex: 'brick', top: false, base: { up: 5, col: W.stone }, eave: 5, seed: 83 });
    quoins(g, 'L', cx - .4, FY + .16, 0, Z2, T.cream, 1); quoins(g, 'L', cx + .4, FY + .16, 0, Z2, T.cream, -1);
    K.door(g, 'L', cx, FY + .16, { w: 15, h: 21, col: D.yellow, double: true, arch: true, steps: 3 });
    K.sign(g, 'L', cx, FY + .16, 33.5, { w: 24, h: 7.4, text: 'SCHOOL', col: T.cream, ink: D.red, frame: T.wood });
    K.window(g, 'L', cx, FY + .16, 44, { w: 12, h: 11, shape: 'arch', mull: [2, 0] });
    K.wallLamp(g, 'L', cx - .31, FY + .16, 22); K.wallLamp(g, 'L', cx + .31, FY + .16, 22);
    g.save(); clipSide(g, [cx + .48, FY + .08, Z2 - 3.4], [cx, FY - .41, Z2 + 17], [cx, FY + .16, Z2 + 17]);
    K.roofGable(g, { x: cx - .4, y: FY - .56, w: .8, h: .72, z: Z2, rise: 17, axis: 'y', col: rc, tex: 'shingle', wall: W.brickRose, wallTex: 'brick', trim: T.cream, over: .08 });
    g.restore();
    on(g, 'L', cx, FY + .16, Z2 + 3, q => { q.fillStyle = T.cream; q.beginPath(); q.arc(0, -4, 4.4, 0, 7); q.fill(); q.fillStyle = AC.poppy; q.beginPath(); q.arc(-1.2, -3.6, 2.3, 0, 7); q.arc(1.2, -3.6, 2.3, 0, 7); q.fill(); q.fillStyle = LF.dark; q.fillRect(-.4, -7.6, .9, 2); q.beginPath(); q.ellipse(1.6, -7, 1.6, .8, -.5, 0, 7); q.fill(); });   // apple emblem
    // playground and front, back to front
    K.barrel(g, FX + .07, Y + .2, { s: .8 }); K.tree(g, .3, 1.5, { kind: 'apple', s: .66, seed: 12 });
    K.pot(g, cx - .5, FY + .28, { plant: 'topiary' }); K.pot(g, cx + .5, FY + .28, { plant: 'topiary' });
    K.bike(g, 'L', .86, 1.62, { col: AC.sky }); K.bike(g, 'L', .98, 1.76, { col: AC.poppy }); K.bench(g, 2.3, 1.46, { len: .5, col: AC.sun });
    K.shadowRound(g, 1.95, 1.8, .06, 5); K.ball(g, 1.95, 1.8, 3.2, 3.2, AC.poppy); { const p = pt(1.95, 1.8, 3.2); g.fillStyle = AC.white; g.beginPath(); g.ellipse(p.x, p.y, 3.2, 1, .4, 0, 7); g.fill(); }
    K.fence(g, .04, 1.96, cx - .34, 1.96, { kind: 'picket' }); K.fence(g, cx + .34, 1.96, 2.7, 1.96, { kind: 'picket' });
    // the flagpole stands at the west corner of the plot, clear of the walls
    { const fx = .1, fy = 1.9; K.shadowRound(g, fx, fy, .05, 20); K.cyl(g, { x: fx, y: fy, r: .05, up: 3, col: T.stone }); K.line(g, [[fx, fy, 3], [fx, fy, 54]], T.cream, 1.6); K.ball(g, fx, fy, 55, 1.8, T.gold); m.flag = [fx, fy, 53]; }
  }, (g, m, t, e) => {
    for (const f of m.flick) flicker(g, f, t, 1);
    K.flag(g, m.flag[0], m.flag[1], m.flag[2], t, { w: 14, h: 9, col: AC.sun, col2: AC.poppy });
    const a = Math.sin(t * 4.2) * (.18 + .5 * Math.max(0, Math.sin(t * .45)));                           // the bell always rocks a little and rings in bursts
    for (const b of m.bell) bell(g, b[0], b[1], b[2], b[3], b[4], b[5], a);
  }, undefined, () => {
    // rendered school: its flag, bell and lit windows are in the picture, and it has no chimney or lamp: nothing moves
  });

  // =====================================================================================================================
  // CLINIC (3 x 2): white and mint, a glass door under a canopy, a lit plus sign on the roof.
  // =====================================================================================================================
  const plus = (q, r, col) => { q.fillStyle = col; q.fillRect(-r, -r * .34, 2 * r, r * .68); q.fillRect(-r * .34, -r, r * .68, 2 * r); };
  def('clinic', 1, 3, 2, 108, (g, v, m) => {
    const X = .14, Y = .1, WD = 2.72, H = 1.22, FY = Y + H, FX = X + WD, Z1 = 32, Z2 = 57, cx = 1.36, tl = D.teal;
    K.shadow(g, { x: X, y: Y, w: WD, h: H, up: 72 });
    pave(g, 0, FY, 3, 2 - FY, G.pavement); pave(g, FX, 0, 3 - FX, FY, G.pavement);
    K.hedge(g, .07, .1, .07, 1.3, { up: 8, thick: .13 });
    K.box(g, { x: X, y: Y, w: WD, h: H, up: Z1, col: W.boardWhite, tex: 'plaster', top: false, base: { up: 6, col: tl, tex: 'none' }, seed: 90 });
    K.box(g, { x: X - .03, y: Y - .03, w: WD + .06, h: H + .06, z: Z1 - 1, up: 2.4, col: tl, ao: false });
    K.box(g, { x: X, y: Y, w: WD, h: H, z: Z1 + 1.4, up: Z2 - Z1 - 1.4, col: W.mint, tex: 'plaster', top: false, eave: 6, seed: 91 });
    // left wall
    K.door(g, 'L', cx, FY, { w: 17, h: 21, col: T.white, glass: true, double: true, steps: 1, frame: tl, mat: tl });
    K.window(g, 'L', X + .46, FY, 9, { w: 16, h: 14, mull: [2, 1], frame: T.white, box: AC.white });
    K.window(g, 'L', X + 2.18, FY, 9, { w: 22, h: 14, mull: [3, 1], frame: T.white, curtain: K.shade(tl, .5) });
    // the name on a cream fascia board over the canopy, in dark teal letters between two teal plus signs (never red: a red cross on white is a protected emblem)
    K.sign(g, 'L', cx, FY, 26, { w: 46, h: 11, text: 'CLINIC', size: 8, col: T.cream, ink: K.shade(tl, -.45), frame: tl, draw: q => { for (const x of [-18.2, 18.2]) { q.save(); q.translate(x, 0); plus(q, 2.7, tl); q.restore(); } } });
    K.awning(g, 'L', cx, FY, 24.6, { w: 30, out: .36, drop: 4, col: tl, col2: AC.white, valance: 3 });
    for (const wx of [.5, 1.02, 1.7, 2.22, 2.62]) K.window(g, 'L', X + wx - .1, FY, Z1 + 8, { w: 8.5, h: 12, frame: T.white, shutters: wx > 1.5 && wx < 2.4 ? undefined : undefined, lit: wx === 1.7, curtain: wx === .5 ? AC.white : undefined });
    m.flick = [['L', X + 1.6, FY, Z1 + 8, 8.5, 12]];
    // right wall
    for (const wy of [.34, .84]) { K.window(g, 'R', FX, Y + wy, 10, { w: 10, h: 13, frame: T.white, box: wy < .5 ? AC.pink : undefined, curtain: wy > .5 ? K.shade(tl, .5) : undefined }); K.window(g, 'R', FX, Y + wy, Z1 + 8, { w: 8.5, h: 12, frame: T.white, shutters: tl, box: AC.white, curtain: wy > .5 ? AC.white : undefined, lit: wy < .5 }); }
    // an iron bracket for the round sign, which swings (dyn)
    { const bx = FX, by = Y + 1.12, bz = Z1 - 2, len = .36; K.line(g, [[bx, by, bz], [bx + len, by, bz]], T.iron, 1.5); K.line(g, [[bx, by, bz - 5], [bx + len / 2, by, bz]], T.iron, 1); K.ball(g, bx + len, by, bz, 1.1, T.gold); m.hang = [bx, by, bz, len]; }
    const roof = K.roofMansard(g, { x: X, y: Y, w: WD, h: H, z: Z2, rise: 15, inset: .34, col: R.rose, tex: 'tile', trim: T.white, over: .1, topCol: R.slate, topTex: 'stone' });
    for (const wx of [X + .6, X + 2.1]) K.dormer(g, roof, { side: 'L', x: wx, y: FY - .05, w: .42, up: 8, rise: 5, col: W.mint, roofCol: R.rose, trim: T.white });
    K.dormer(g, roof, { side: 'R', x: FX - .05, y: Y + .62, w: .42, up: 8, rise: 5, col: W.mint, roofCol: R.rose, trim: T.white });
    // on the roof: a vent, a water tank, and the plus sign on a frame
    const rz = Z2 + 15; K.cyl(g, { x: X + .62, y: Y + .52, r: .07, z: rz, up: 6, col: '#c9d3de', ao: false }); m.vent = [X + .62, Y + .52, rz + 8];
    K.cyl(g, { x: X + 2.2, y: Y + .52, r: .15, z: rz + 3, up: 11, col: W.boardWhite, staves: 7, hoops: [.25, .8], hoopCol: tl, ao: false }); for (const [a, b] of [[-.1, .08], [.1, .08]]) K.line(g, [[X + 2.2 + a, Y + .52 + b, rz], [X + 2.2 + a, Y + .52 + b, rz + 4]], T.iron, 1.2);
    const sx = cx, sy = Y + .9; for (const d of [-.16, .16]) K.line(g, [[sx + d, sy, rz], [sx + d, sy, rz + 7]], T.iron, 1.3);
    K.sign(g, 'L', sx, sy, rz + 5, { w: 17, h: 17, shape: 'round', col: T.white, frame: tl, draw: q => plus(q, 5.2, tl) }); m.sign = [sx, sy, rz + 13.5];
    // props, back to front
    K.crate(g, FX + .08, Y + .16, { s: .8, col: W.boardWhite }); K.bike(g, 'R', FX + .07, Y + .62, { col: AC.lime });
    K.pot(g, cx - .44, FY + .16, { plant: 'topiary' }); K.pot(g, cx + .44, FY + .16, { plant: 'topiary' });
    K.bench(g, X + .5, FY + .2, { len: .56, col: W.boardWhite }); K.planter(g, X + 1.9, FY + .12, X + 2.62, FY + .12, { flower: AC.pink, col: W.boardWhite });
    K.tree(g, .22, 1.72, { kind: 'round', s: .6, col: LF.mid, seed: 21 }); mailbox(g, cx + .36, 1.86, tl); K.pot(g, 2.86, 1.84, { plant: 'bush' }); K.signPost(g, 2.3, 1.84, { w: 12, h: 9, col: T.white, draw: q => plus(q, 2.6, tl) });
    K.hedge(g, .14, 1.94, cx - .3, 1.94, { up: 7, thick: .12, flower: AC.white });
  }, (g, m, t) => {
    for (const f of m.flick) flicker(g, f, t, 2);
    const s = m.sign, p = pt(s[0], s[1], s[2]), a = .2 + .2 * Math.sin(t * 2.1), q = g.createRadialGradient(p.x, p.y, 2, p.x, p.y, 11); q.addColorStop(0, K.alpha('#bff5ea', a)); q.addColorStop(.7, K.alpha('#bff5ea', a * .8)); q.addColorStop(1, K.alpha('#bff5ea', 0)); g.fillStyle = q; g.fillRect(p.x - 11, p.y - 11, 22, 22);
    const h = m.hang; swingBoard(g, h[0], h[1], h[2], h[3], 5.4, K.sway(t * 1.3, 4, .2), T.white, D.teal, c => plus(c, 3, D.teal));
    const vt = m.vent, c = pt(vt[0], vt[1], vt[2]); g.fillStyle = '#aeb9c6'; g.beginPath(); g.ellipse(c.x, c.y, 4.2, 3, 0, 0, 7); g.fill(); g.strokeStyle = '#6f7c8c'; g.lineWidth = .8; for (let k = 0; k < 4; k++) { const an = t * 3 + k * PI / 2; g.beginPath(); g.moveTo(c.x, c.y); g.lineTo(c.x + Math.cos(an) * 4, c.y + Math.sin(an) * 2.8); g.stroke(); } g.fillStyle = '#e8eef5'; g.beginPath(); g.arc(c.x, c.y, 1, 0, 7); g.fill();
  }, undefined, (g, p, t) => {
    // rendered clinic: the cross sign is on the wall of the upper storey (its middle measured on clinic_0.webp); it glows softly
    const x = -7.7, y = -8.6, a = .2 + .16 * Math.sin(t * 2.1), q = g.createRadialGradient(x, y, 2, x, y, 12); q.addColorStop(0, K.alpha('#bff5ea', a)); q.addColorStop(.6, K.alpha('#bff5ea', a * .7)); q.addColorStop(1, K.alpha('#bff5ea', 0)); g.fillStyle = q; g.fillRect(x - 12, y - 12, 24, 24);
  });

  // =====================================================================================================================
  // LIBRARY (3 x 2): a stone hall with a columned portico and pediment, tall arched windows and a copper dome.
  // =====================================================================================================================
  def('library', 1, 3, 2, 116, (g, v, m) => {
    const X = .16, Y = .1, WD = 2.68, H = 1.12, FY = Y + H, FX = X + WD, Z = 46, cx = 1.7, dcx = 1.5, PD = .38, PY = FY + PD, st = W.stoneWarm;
    K.shadow(g, { x: X, y: Y, w: WD, h: H, up: 70 });
    pave(g, 0, FY, 3, 2 - FY, G.pavement); pave(g, FX, 0, 3 - FX, FY, G.pavement); pave(g, cx - .5, PY, 1, 2 - PY, G.cobble);
    K.hedge(g, .07, .1, .07, 1.2, { up: 8, thick: .13, flower: AC.white });
    K.box(g, { x: X, y: Y, w: WD, h: H, up: Z, col: W.cream, tex: 'plaster', top: false, base: { up: 10, col: st, tex: 'stone' }, eave: 6, seed: 100 });
    K.box(g, { x: X - .03, y: Y - .03, w: WD + .06, h: H + .06, z: Z - 9, up: 2.2, col: T.stone, ao: false, top: false });
    quoins(g, 'L', X, FY, 0, Z, st, 1); quoins(g, 'L', FX, FY, 0, Z, st, -1); quoins(g, 'R', FX, FY, 0, Z, st, 1); quoins(g, 'R', FX, Y, 0, Z, st, -1);
    for (const wx of [.5, 2.58]) K.window(g, 'L', wx, FY, 11, { w: 12, h: 23, shape: 'arch', mull: [1, 3], frame: T.stone, lit: wx < 1, curtain: wx < 1 ? K.shade(D.purple, .2) : undefined });
    m.flick = [['L', .5, FY, 11, 12, 17.25, 1, 2, 3]];
    on(g, 'L', .5, FY, 11, q => { const gr = q.createLinearGradient(0, -11.5, 0, -5.75); gr.addColorStop(0, P.glass[0]); gr.addColorStop(1, P.glass[1]); q.fillStyle = gr; q.fillRect(.55, -10.95, 5.45, 4.65); q.fillStyle = 'rgba(255,255,255,.5)'; q.beginPath(); q.moveTo(.55, -7.4); q.lineTo(4, -10.95); q.lineTo(5.4, -10.95); q.lineTo(.55, -6.3); q.fill(); });   // one pane with the lamp off
    for (const wy of [.3, .8]) K.window(g, 'R', FX, Y + wy, 11, { w: 11, h: 23, shape: 'arch', mull: [1, 3], frame: T.stone });
    // a long banner on the right wall
    on(g, 'R', FX, Y + .55, 14, q => { q.fillStyle = K.shade(T.wood, -.16); q.fillRect(-4.6, -25, 9.2, 1.4); }); m.banner = ['R', FX, Y + .55, 38];
    // behind the columns: door and two small windows
    K.box(g, { x: cx - .62, y: FY, w: 1.24, h: PD, up: 5.2, col: T.stone, tex: 'stone' });
    K.door(g, 'L', cx, FY, { z: 5.2, w: 15, h: 23, col: D.wood, double: true, arch: true, frame: T.stone });
    for (const d of [-.4, .4]) K.window(g, 'L', cx + d, FY, 14, { w: 6, h: 14, shape: 'arch', mull: [0, 2], frame: T.stone, lit: true });
    // roof, drum and dome
    const roof = K.roofHip(g, { x: X, y: Y, w: WD, h: H, z: Z, rise: 20, col: R.plum, tex: 'slate', trim: T.stone, over: .1 });
    K.chimney(g, { x: X + .3, y: Y + .5, roof, up: 12, col: st, tex: 'stone' });
    const dy = Y + H / 2 - .02; K.cyl(g, { x: dcx, y: dy, r: .4, z: Z + 10, up: 14, col: W.cream, hoops: [.12, .92], hoopCol: T.stone, hoopW: 1.6, ao: false, top: false });
    for (const a of [.5, 1.05, 1.6, 2.15, 2.7]) { const p = pt(dcx + Math.cos(a) * .4, dy + Math.sin(a) * .4, Z + 14); g.fillStyle = K.shade(P.glass[1], a < 1.2 ? -.2 : 0); K.rr(g, p.x - 1.6, p.y - 6, 3.2, 6, 1.5); g.fill(); }
    K.roofDome(g, { x: dcx, y: dy, r: .43, z: Z + 24, rise: 17, col: R.verdigris, ribs: 8, finial: T.gold });
    // portico: columns, entablature with the name, pediment
    const cols = [cx - .54, cx - .19, cx + .19, cx + .54];
    for (const x of cols) { K.cyl(g, { x, y: PY - .08, r: .062, z: 5.2, up: 1.8, col: T.stone, ao: false }); K.cyl(g, { x, y: PY - .08, r: .045, r2: .04, z: 7, up: 27, col: T.white, staves: 5, top: false, ao: false }); K.cyl(g, { x, y: PY - .08, r: .062, z: 34, up: 1.6, col: T.stone, ao: false }); }
    K.box(g, { x: cx - .62, y: FY, w: 1.24, h: PD, z: 35.6, up: 10.4, col: T.stone, ao: false, top: false });
    K.sign(g, 'L', cx, PY, 36, { w: 39.4, h: 9.8, text: 'LIBRARY', size: 8, col: T.cream, ink: K.shade(D.purple, -.3), frame: K.shade(D.purple, .1) });       // a frieze board as wide as the portico, level with the eye
    g.save(); clipSide(g, [cx + .67, FY + .01, 44.9], [cx, FY - .365, 59], [cx, PY, 59]);
    K.roofGable(g, { x: cx - .62, y: FY - .5, w: 1.24, h: PD + .5, z: 46, rise: 13, axis: 'y', col: R.plum, tex: 'slate', wall: T.stone, trim: T.white, over: .05, verge: .04 });
    g.restore();
    on(g, 'L', cx, PY, 47.9, q => { q.fillStyle = K.shade(D.purple, .1); q.beginPath(); q.moveTo(-5, -1); q.quadraticCurveTo(-2.5, -3, 0, -1.2); q.quadraticCurveTo(2.5, -3, 5, -1); q.lineTo(5, -5); q.quadraticCurveTo(2.5, -7, 0, -5.2); q.quadraticCurveTo(-2.5, -7, -5, -5); q.fill(); q.fillStyle = T.cream; q.fillRect(-.4, -5.4, .8, 4.4); });   // open book
    K.steps(g, 'L', cx, PY, { w: 76, n: 2 });
    // props
    K.pot(g, cx + .8, FY + .14, { plant: 'topiary' });
    // owl on a pedestal
    K.box(g, { x: .32, y: 1.56, w: .2, h: .2, up: 9, col: T.stone, tex: 'stone', shadow: true }); K.ball(g, .42, 1.66, 13, 4, W.stone); K.ball(g, .42, 1.66, 18.4, 3.2, W.stone); { const p = pt(.42, 1.66, 18.6); g.fillStyle = T.gold; g.beginPath(); g.arc(p.x - 1.5, p.y, 1, 0, 7); g.arc(p.x + 1.1, p.y, 1, 0, 7); g.fill(); g.fillStyle = W.stone; g.beginPath(); g.moveTo(p.x - 3, p.y - 2); g.lineTo(p.x - 3.4, p.y - 4.6); g.lineTo(p.x - 1.4, p.y - 2.8); g.moveTo(p.x + 2.6, p.y - 2); g.lineTo(p.x + 3.2, p.y - 4.6); g.lineTo(p.x + 1, p.y - 2.8); g.fill(); }
    // a cart of books
    K.box(g, { x: 2.26, y: 1.56, w: .4, h: .2, z: 3, up: 6, col: W.wood, tex: 'plank', board: 3, shadow: true }); { const bc = [D.red, D.blue, D.yellow, D.green, D.purple, D.teal, D.red, D.pink]; for (let i = 0; i < 8; i++) K.box(g, { x: 2.28 + i * .045, y: 1.6, w: .04, h: .12, z: 9, up: 4.5 + (i * 3 % 3), col: bc[i], ao: false }); const w1 = pt(2.32, 1.78, 2), w2 = pt(2.6, 1.78, 2); g.fillStyle = T.iron; g.beginPath(); g.arc(w1.x, w1.y, 2, 0, 7); g.arc(w2.x, w2.y, 2, 0, 7); g.fill(); }
    K.bench(g, .84, 1.5, { len: .5 }); lamp(g, .1, 1.9); K.bush(g, 2.84, 1.6, { r: 7, flower: AC.violet });
    m.birds = [[cx - .3, PY + .3, 0], [cx + .34, 1.82, 0], [cx + .1, PY - .2, 5.2]];
  }, (g, m, t) => {
    for (const f of m.flick) flicker(g, f, t, 3);
    const b = m.banner, sw = K.sway(t, 3, 1.2); on(g, b[0], b[1], b[2], b[3], q => { poly2(q, [[-4, 0], [4, 0], [4 + sw * .6, 19], [sw, 22.5], [-4 + sw * .6, 19]], K.shade(D.purple, -.16)); q.fillStyle = K.shade(T.gold, -.1); q.beginPath(); q.arc(sw * .3, 8, 2.2, 0, 7); q.fill(); q.fillRect(-2.6 + sw * .4, 13, 5.2, .9); });
    m.birds.forEach((p, i) => bird(g, p[0], p[1], p[2], t, i * 2.7 + 1));
    butterfly(g, 2.7, 1.66, t, 2, AC.sun); butterfly(g, .5, 1.8, t * .8, 6, AC.white);
  }, undefined, (g, p, t) => {
    // rendered library: the sign, the open-book crest and the dome are in the picture; the lamp by the steps flickers
    rGlow(g, p.lamp, t, 3);
  });

  // =====================================================================================================================
  // TOWN HALL (3 x 3): the landmark. A stone and plaster hall under a blue slate roof, with a clock tower standing out
  // of its front: arched door, balcony, clock faces that show the real time, open belfry, copper spire and a big flag.
  // =====================================================================================================================
  def('hall', 1, 3, 3, 206, (g, v, m) => {
    const X = .2, Y = .15, WD = 2.5, H = 1.75, FY = Y + H, FX = X + WD, Z1 = 32, Z2 = 60, st = W.stoneWarm, TX = 1.03, TW = .84, TD = .6, TF = FY + TD, TR = TX + TW, cx = TX + TW / 2, cy = FY + TD / 2, TB = 37, TZ = 114;
    K.shadow(g, { x: X, y: Y, w: WD, h: H, up: 84 }); K.shadow(g, { x: TX, y: FY, w: TW, h: TD, up: 140, len: 1.15 });
    pave(g, 0, FY, 3, 3 - FY, G.pavement); pave(g, FX, 0, 3 - FX, FY, G.pavement); pave(g, cx - .42, TF, .84, 3 - TF, G.cobble);
    K.ground(g, q => on(q, 'T', cx, 2.78, 0, s => { s.fillStyle = K.alpha(T.gold, .55); s.beginPath(); s.arc(0, 0, 5.4, 0, 7); s.fill(); s.fillStyle = K.alpha(AC.poppy, .7); s.beginPath(); s.arc(0, 0, 3.6, 0, 7); s.fill(); s.fillStyle = K.alpha(T.cream, .8); for (let k = 0; k < 8; k++) { s.beginPath(); s.arc(Math.cos(k * .785) * 7.6, Math.sin(k * .785) * 7.6, 1, 0, 7); s.fill(); } }));
    K.hedge(g, .08, .15, .08, 1.9, { up: 9, thick: .13, flower: AC.poppy });
    // the main block
    K.box(g, { x: X, y: Y, w: WD, h: H, up: Z1, col: st, tex: 'stone', top: false, base: { up: 6, col: W.stone }, seed: 110 });
    K.box(g, { x: X - .035, y: Y - .035, w: WD + .07, h: H + .07, z: Z1 - 1, up: 2.6, col: T.stone, ao: false });
    K.box(g, { x: X, y: Y, w: WD, h: H, z: Z1 + 1.6, up: Z2 - Z1 - 1.6, col: W.cream, tex: 'plaster', top: false, eave: 6, seed: 111 });
    quoins(g, 'L', X, FY, Z1 + 2, Z2 - Z1 - 2, st, 1); quoins(g, 'L', FX, FY, Z1 + 2, Z2 - Z1 - 2, st, -1); quoins(g, 'R', FX, FY, Z1 + 2, Z2 - Z1 - 2, st, 1); quoins(g, 'R', FX, Y, Z1 + 2, Z2 - Z1 - 2, st, -1);
    for (const wx of [X + .17, X + .6, TR + .2, TR + .63]) {
      K.window(g, 'L', wx, FY, 10, { w: 8.5, h: 16, shape: 'arch', mull: [1, 2], frame: T.stone, lit: wx === TR + .2 });
      K.window(g, 'L', wx, FY, Z1 + 9, { w: 8.5, h: 13, mull: [1, 1], lintel: T.gold, frame: T.cream, box: AC.poppy });
    }
    m.flick = [['L', TR + .2, FY, 10, 8.5, 10.67, 1, 1]]; m.banners = [['L', TR + .415, FY, Z2 - 5], ['R', FX, Y + .6, Z2 - 5], ['R', FX, Y + 1.15, Z2 - 5]];      // (the tower hides the wall west of it)
    for (const b of m.banners) on(g, b[0], b[1], b[2], b[3], q => { q.fillStyle = K.shade(T.wood, b[0] === 'R' ? -.16 : 0); q.fillRect(-4, -1.4, 8, 1.4); });
    for (const wy of [.34, .875, 1.41]) {
      K.window(g, 'R', FX, Y + wy, 10, { w: 10, h: 16, shape: 'arch', mull: [1, 2], frame: T.stone });
      if (wy === .875) { K.door(g, 'R', FX, Y + wy, { z: Z1 + 3, w: 11, h: 17, col: T.cream, glass: true, double: true, knob: false }); balcony(g, 'R', FX, Y + wy, Z1 + .4, 22, .16, { col: T.stone }); }
      else K.window(g, 'R', FX, Y + wy, Z1 + 9, { w: 9, h: 13, mull: [1, 1], lintel: T.gold });
    }
    // roof: one dormer on the front slope beside the tower, one wide dormer in the middle of the east slope, and a
    // chimney at the east end of the ridge, clear of both
    const roof = K.roofHip(g, { x: X, y: Y, w: WD, h: H, z: Z2, rise: 27, col: R.sky, tex: 'slate', trim: T.cream, over: .12 }), ry = Y + H / 2;
    puff(m, K.chimney(g, { x: FX - H / 2 - .06, y: ry, roof, up: 13, col: st, tex: 'stone', w: .26 }), .65, 5, 13, 32, 3.4);
    K.dormer(g, roof, { side: 'L', x: 2.03, y: FY - .08, w: .4, up: 8, rise: 5, col: W.cream, roofCol: K.shade(R.sky, -.08), roofTex: 'slate' });
    K.dormer(g, roof, { side: 'R', x: FX - .08, y: ry, w: .6, up: 9, rise: 6, col: W.cream, roofCol: K.shade(R.sky, -.08), roofTex: 'slate', window: { mull: [2, 1], lit: true } });
    // a planter under the west windows (it stands behind the tower, so it is drawn first)
    K.planter(g, X + .06, FY + .13, TX - .08, FY + .13, { flower: AC.poppy, col: T.stone });
    // the clock tower, standing in front of the left wall: stone below, plaster above
    K.box(g, { x: TX, y: FY, w: TW, h: TD, up: TB, col: st, tex: 'stone', top: false, base: { up: 6, col: W.stone }, seed: 113 });
    K.box(g, { x: TX - .03, y: FY - .03, w: TW + .06, h: TD + .06, z: TB - 1, up: 2.6, col: T.stone, ao: false });
    K.box(g, { x: TX, y: FY, w: TW, h: TD, z: TB + 1.6, up: TZ - TB - 1.6, col: W.cream, tex: 'plaster', top: false, eave: 4, seed: 114 });
    K.box(g, { x: TX - .03, y: FY - .03, w: TW + .06, h: TD + .06, z: 87, up: 2.2, col: T.stone, ao: false, top: false });
    quoins(g, 'L', TX, TF, TB + 2, TZ - TB - 2, st, 1); quoins(g, 'L', TR, TF, TB + 2, TZ - TB - 2, st, -1); quoins(g, 'R', TR, TF, TB + 2, TZ - TB - 2, st, 1); quoins(g, 'R', TR, FY, TB + 2, TZ - TB - 2, st, -1);
    // the entrance: an arched double door in a surround of pale cut stones with a gold keystone, on three steps
    on(g, 'L', cx, TF, 7.8, q => { const r = 11.6, ri = 8, yc = -15.2, lt = K.shade(T.stone, .3);
      q.fillStyle = K.alpha(P.dark, .22); q.beginPath(); q.moveTo(-r + 1, 0); q.lineTo(-r + 1, yc + 1); q.arc(1, yc + 1, r, PI, 0); q.lineTo(r + 1, 0); q.fill();
      q.fillStyle = lt; q.beginPath(); q.moveTo(-r, 0); q.lineTo(-r, yc); q.arc(0, yc, r, PI, 0); q.lineTo(r, 0); q.fill();
      q.strokeStyle = K.alpha(T.wood, .32); q.lineWidth = .6; q.beginPath(); for (let y = -3.6; y > yc; y -= 3.8) { q.moveTo(-r, y); q.lineTo(-ri, y); q.moveTo(ri, y); q.lineTo(r, y); } for (let k = 0; k <= 8; k++) { const a = PI + k * PI / 8; q.moveTo(Math.cos(a) * ri, yc + Math.sin(a) * ri); q.lineTo(Math.cos(a) * r, yc + Math.sin(a) * r); } q.stroke();
      q.fillStyle = K.alpha(P.light, .6); q.fillRect(-r, yc, .8, -yc); });
    K.door(g, 'L', cx, TF, { w: 16, h: 23.2, col: D.red, double: true, arch: true, steps: 3, frame: T.stone });
    on(g, 'L', cx, TF, 7.8, q => { poly2(q, [[-2, -22.6], [2, -22.6], [3.1, -28.6], [-3.1, -28.6]], T.gold); q.fillStyle = K.alpha(P.light, .5); q.fillRect(-2.6, -28.4, 1, 5.6); q.fillStyle = T.gold; for (const x of [-4.6, 4.6]) { q.beginPath(); q.arc(x, -9.6, .9, 0, 7); q.fill(); } });
    K.window(g, 'R', TR, cy, 11, { w: 8, h: 15, shape: 'arch', mull: [1, 2], frame: T.stone });
    // the name: a blue and gold plaque as wide as the tower, in two lines, under the town's crest (a red apple on a
    // gold disc, big enough to stand for the name when the letters are too small to read)
    on(g, 'L', cx, TF, 39.4, q => { const w = 26.6, h = 16.6, ey = -h - 2.2;
      q.fillStyle = K.alpha(P.dark, .26); K.rr(q, -w / 2 + 1, -h + 1.1, w, h, 2); q.fill(); q.fillStyle = T.gold; K.rr(q, -w / 2, -h, w, h, 2); q.fill(); q.fillStyle = K.shade(D.blue, -.12); K.rr(q, -w / 2 + 1.2, -h + 1.2, w - 2.4, h - 2.4, 1.2); q.fill();
      q.fillStyle = K.alpha(P.light, .3); q.fillRect(-w / 2 + 2.4, -h + 1.2, w - 4.8, .7);
      q.textAlign = 'center'; q.textBaseline = 'middle'; q.fillStyle = T.white; for (const [str, y] of [['TOWN', -10.2], ['HALL', -4.3]]) { let fs = 7.8; q.font = '900 ' + fs + 'px ' + K.FONT; const tw = q.measureText(str).width; if (tw > w - 4.4) { fs *= (w - 4.4) / tw; q.font = '900 ' + fs + 'px ' + K.FONT; } q.fillText(str, 0, y); }
      q.fillStyle = K.alpha(P.dark, .25); q.beginPath(); q.arc(.8, ey + .7, 6.8, 0, 7); q.fill(); q.fillStyle = T.gold; q.beginPath(); q.arc(0, ey, 6.8, 0, 7); q.fill(); q.fillStyle = T.cream; q.beginPath(); q.arc(0, ey, 5.5, 0, 7); q.fill();
      q.fillStyle = AC.poppy; q.beginPath(); q.arc(-1.55, ey + .7, 2.9, 0, 7); q.arc(1.55, ey + .7, 2.9, 0, 7); q.fill(); q.fillStyle = K.alpha(P.light, .5); q.beginPath(); q.ellipse(-2.2, ey - .3, .8, 1.3, .4, 0, 7); q.fill();
      q.fillStyle = LF.trunkDark; q.fillRect(-.45, ey - 4.6, .9, 2.6); q.fillStyle = LF.dark; q.beginPath(); q.ellipse(2, ey - 3.6, 2.1, 1, -.5, 0, 7); q.fill(); });
    K.door(g, 'L', cx, TF, { z: 68.6, w: 10, h: 15, col: T.cream, glass: true, double: true, knob: false, arch: true }); balcony(g, 'L', cx, TF, 66, 21, .14, { col: T.stone, rail: T.gold });
    K.window(g, 'R', TR, cy, 44, { w: 8, h: 14, shape: 'arch', mull: [1, 1], frame: T.stone, lit: true }); K.window(g, 'R', TR, cy, 68, { w: 8, h: 13, shape: 'arch', mull: [1, 1], frame: T.stone });
    clockFace(g, 'L', cx, TF, 101, 8.6); clockFace(g, 'R', TR, cy, 101, 7.6); m.clock = [['L', cx, TF, 101, 8.6], ['R', TR, cy, 101, 7.6]];
    K.box(g, { x: TX - .05, y: FY - .05, w: TW + .1, h: TD + .1, z: TZ, up: 3.2, col: T.stone, ao: false });
    // belfry (the bells are drawn each frame) and spire
    const bw = .56, bx = cx - bw / 2, by = cy - bw / 2, BZ = TZ + 3.2;
    K.box(g, { x: bx, y: by, w: bw, h: bw, z: BZ, up: 23, col: W.cream, tex: 'plaster', top: false, ao: false, seed: 115 });
    belfryArch(g, 'L', cx, by + bw, BZ + 3, 10, 15.4); belfryArch(g, 'R', bx + bw, cy, BZ + 3, 10, 15.4); m.bells = [['L', cx, by + bw, BZ + 3, 10, 15.4], ['R', bx + bw, cy, BZ + 3, 10, 15.4]];
    K.box(g, { x: bx - .04, y: by - .04, w: bw + .08, h: bw + .08, z: BZ + 23, up: 2.4, col: T.stone, ao: false });
    const sp = K.roofPyramid(g, { x: bx, y: by, w: bw, h: bw, z: BZ + 25.4, rise: 34, col: R.verdigris, tex: 'metal', trim: T.gold, over: .04 });
    K.ball(g, cx, cy, sp.top + 1.5, 2.6, T.gold); K.line(g, [[cx, cy, sp.top + 3], [cx, cy, sp.top + 20]], T.cream, 1.5); K.ball(g, cx, cy, sp.top + 20.5, 1.6, T.gold); m.flag = [cx, cy, sp.top + 19];
    // the square in front, back to front. Nothing stands on the axis of the door: lantern piers flank the steps, the
    // benches and planters keep to the sides, and the bunting runs from the tower's corners out to two striped poles.
    K.tree(g, 2.87, .36, { kind: 'poplar', s: .72, seed: 31 }); K.bush(g, 2.88, 1.1, { r: 6.5, flower: AC.sun }); K.bush(g, 2.88, 1.66, { r: 6, flower: AC.poppy });
    K.planter(g, TR + .1, FY + .13, FX - .06, FY + .13, { flower: AC.sun, col: T.stone });
    stripedPole(g, 2.9, 2.02, 44, AC.poppy, AC.white);
    K.bench(g, .46, 2.34, { len: .56, col: D.blue }); K.bench(g, 2.42, 2.52, { len: .56, col: D.blue });
    lanternPier(g, cx - .64, TF + .16); lanternPier(g, cx + .64, TF + .16);
    K.barrel(g, 2.84, 2.74, { s: .9 }); postBox(g, .5, 2.86, D.red);
    stripedPole(g, .14, 2.84, 40, AC.poppy, AC.white);
    m.bunt = [[[TX, TF, 41], [.14, 2.84, 39], 6], [[TR, TF, 41], [2.9, 2.02, 43], 8]];
    m.birds = [[.92, 2.84, 0], [2.06, 2.9, 0], [2.3, 2.84, 0]];
  }, (g, m, t, e, now) => {
    smokes(g, m, t); for (const f of m.flick) flicker(g, f, t, 4);
    m.banners.forEach((b, i) => banner(g, b[0], b[1], b[2], b[3], t, i * 2.1, AC.poppy, 7, 20));
    for (const c of m.clock) clockHands(g, c[0], c[1], c[2], c[3], c[4], now);
    const ring = Math.sin(t * 3.6) * (.1 + .5 * Math.pow(Math.max(0, Math.sin(t * .3)), 2)); for (const b of m.bells) bell(g, b[0], b[1], b[2], b[3], b[4], b[5], ring);
    const f = m.flag; K.flag(g, f[0], f[1], f[2], t, { w: 20, h: 12, col: AC.poppy, col2: AC.sun });
    m.bunt.forEach((b, i) => bunting(g, b[0], b[1], t, i * 4, [AC.poppy, AC.sun, AC.sky, AC.white, AC.lime], b[2], 2.4));
    m.birds.forEach((b, i) => bird(g, b[0], b[1], b[2], t, i * 3.1 + .4));
  }, undefined, (g, p, t) => {
    // rendered town hall: flag, crest, clock (drawn with its hands), balcony and window lights are in the picture.
    // Smoke from the two chimney stacks and the flicker of the two street lamps are drawn here.
    rSmoke(g, p.smoke, t, { n: 5, drift: 10, rise: 30, r: 3.2 }); rSmoke(g, p.smoke2, t * .9 + 1.7, { n: 5, drift: 8, rise: 27, r: 3 });
    rGlow(g, p.lamp, t, 4); rGlow(g, p.lamp2, t, 7.3);
  });

  // =====================================================================================================================
  // MARKET (2 x 2): the order stall. A timber stall under a striped canvas roof, counters loaded with crates of
  // produce, and the notice board where the town pins its orders.
  // =====================================================================================================================
  def('market', 1, 2, 2, 80, (g, v, m) => {
    const X0 = .5, X1 = 1.84, Y0 = .3, Y1 = 1.56, EZ = 38, RZ = 58, ov = .13, yr = (Y0 + Y1) / 2, xa = X0 - ov, xb = X1 + ov, yf = Y1 + ov, yb = Y0 - ov;
    K.shadow(g, { x: X0, y: Y0, w: X1 - X0, h: Y1 - Y0, up: 30, len: .42 });
    K.ground(g, q => {
      // a market yard worn into the grass: it follows the plot's diamond, with ragged edges, cobbles in front and trodden earth
      on(q, 'T', 0, 0, 0, s => { const rnd = K.rng(8), edge = [], N = 11, a0 = 2.2, a1 = 61.8;
        for (let k = 0; k < 4; k++) for (let i = 0; i < N; i++) { const f = i / N, j = () => (rnd() - .5) * 3.4 + (i % 3 === 1 ? 1.6 : 0); edge.push(k === 0 ? [a0 + (a1 - a0) * f, a0 + j()] : k === 1 ? [a1 - j(), a0 + (a1 - a0) * f] : k === 2 ? [a1 - (a1 - a0) * f, a1 - j()] : [a0 + j(), a1 - (a1 - a0) * f]); }
        const blob = (grow, col) => { s.fillStyle = col; s.beginPath(); edge.forEach((e, i) => { const x = 32 + (e[0] - 32) * grow, y = 32 + (e[1] - 32) * grow; i ? s.lineTo(x, y) : s.moveTo(x, y); }); s.closePath(); s.fill(); };
        blob(1.03, K.shade(G.grassDark, -.06)); blob(1, G.dirt); s.save(); s.beginPath(); edge.forEach((e, i) => i ? s.lineTo(e[0], e[1]) : s.moveTo(e[0], e[1])); s.closePath(); s.clip();
        for (let i = 0; i < 30; i++) { s.fillStyle = K.alpha(rnd() < .5 ? G.soilLight : G.sand, .3); s.beginPath(); s.ellipse(rnd() * 64, rnd() * 64, 2 + rnd() * 6, 1.5 + rnd() * 4, rnd() * 3, 0, 7); s.fill(); }
        for (let i = 0; i < 110; i++) { s.fillStyle = K.alpha(rnd() < .55 ? G.soil : P.light, .4); s.fillRect(rnd() * 64, rnd() * 64, 1.7, 1.1); }
        for (let y = 52; y < 64; y += 4.2) for (let x = (y | 0) % 2 * 2.6 - 2; x < 64; x += 5.4) { s.fillStyle = K.shade(G.cobble, (rnd() - .5) * .22 + .08); K.rr(s, x + .5, y + .5, 4.5, 3.4, 1.2); s.fill(); }          // cobbles along the front
        s.fillStyle = K.alpha(G.sand, .5); s.beginPath(); s.ellipse(30, 55, 16, 4.6, 0, 0, 7); s.fill();
        s.restore(); m.edge = edge; });
      { const rnd = K.rng(3); for (let i = 0; i < 12; i++) { const e = m.edge[(rnd() * m.edge.length) | 0]; K.tuft(q, e[0] / 32, e[1] / 32, { s: .7 }); } }
      K.top(q, { x: X0, y: Y0, w: X1 - X0, h: Y1 - Y0, col: W.woodPale, tex: 'siding', raw: true, rim: false, seed: 4 }); });
    K.barrel(g, .14, .5); K.barrel(g, .32, .32, { s: .85, col: W.woodDark }); K.crate(g, .16, .94, { col: W.wood }); K.crate(g, .16, .94, { z: 8.5, s: .8 });
    // back wall with a shelf
    K.box(g, { x: X0, y: Y0, w: X1 - X0, h: .08, up: 31, col: W.wood, tex: 'plank', seed: 120 });
    on(g, 'L', X0, Y0 + .08, 0, q => { q.fillStyle = W.woodDark; q.fillRect(2, -15, 46, 1.6); const jc = [AC.sun, AC.poppy, AC.lime, AC.orange, AC.white, AC.pink, AC.sun]; for (let i = 0; i < 7; i++) { q.fillStyle = jc[i]; K.rr(q, 4 + i * 6.2, -20.4, 4, 5.4, 1.2); q.fill(); q.fillStyle = T.wood; q.fillRect(4.6 + i * 6.2, -21.4, 2.8, 1.2); } });
    // side counter and its goods
    const ctr = (x, y, w, h) => K.box(g, { x, y, w, h, up: 12, col: W.woodPale, tex: 'plank', top: W.wood, seed: 121 });
    ctr(X1 - .32, Y0 + .12, .32, .82);
    K.crate(g, X1 - .16, .62, { z: 12, s: .9 }); produce(g, X1 - .16, .62, 19.4, AC.orange, 7, 2.2, .16, 3);
    K.crate(g, X1 - .16, .96, { z: 12, s: .9, col: W.wood }); produce(g, X1 - .16, .96, 19.6, AC.lime, 4, 3, .12, 4);
    for (const d of [0, .07, .14]) K.cyl(g, { x: X1 - .22 + d, y: 1.2, r: .028, z: 12, up: 6, col: AC.white, top: AC.sky, ao: false });
    // front counter: a cloth, crates of apples, corn, tomatoes and eggs, a scale
    ctr(X0 + .08, Y1 - .3, X1 - X0 - .08, .3);
    on(g, 'L', X0 + .08, Y1, 12, q => { const n = 8, sw = (X1 - X0 - .08) * 32 / n; for (let i = 0; i < n; i++) { q.fillStyle = i % 2 ? AC.white : AC.sky; q.beginPath(); q.moveTo(i * sw, 0); q.lineTo((i + 1) * sw, 0); q.lineTo((i + 1) * sw, 4); q.quadraticCurveTo((i + .5) * sw, 8, i * sw, 4); q.fill(); } });
    const goods = [[X0 + .25, AC.poppy, 2.2, 7], [X0 + .54, AC.sun, 2, 8], [X0 + .83, D.red, 2.3, 6], [X0 + 1.12, AC.white, 1.8, 8]];
    goods.forEach((c, i) => { K.crate(g, c[0], Y1 - .16, { z: 12, s: .95, col: i % 2 ? W.wood : W.woodPale }); produce(g, c[0], Y1 - .16, 20, c[1], c[3], c[2], .17, 10 + i); });
    { const p = pt(X1 - .1, Y1 - .12, 12); g.fillStyle = T.iron; g.fillRect(p.x - .6, p.y - 9, 1.2, 9); g.fillRect(p.x - 5, p.y - 9, 10, 1.1); g.fillStyle = T.gold; g.beginPath(); g.ellipse(p.x - 4.4, p.y - 5, 2.8, 1.2, 0, 0, 7); g.ellipse(p.x + 4.4, p.y - 6, 2.8, 1.2, 0, 0, 7); g.fill(); g.fillStyle = AC.poppy; g.beginPath(); g.arc(p.x - 4.4, p.y - 6.6, 1.6, 0, 7); g.fill(); }
    // posts, then the canvas roof: a four-sided tent in red and white stripes that run up each slope to the peak. The
    // stripes are counted from the near corner on both slopes, so along the hip every stripe of the lit front slope
    // meets the same stripe of the shaded side slope; the scalloped valance follows them. A sign board on the eave.
    for (const [x, y] of [[X1, Y0], [X0, Y1], [X1, Y1]]) { K.line(g, [[x, y, 0], [x, y, EZ]], W.woodDark, 3); K.line(g, [[x - .012, y, 1], [x - .012, y, EZ]], K.alpha(P.light, .35), .8); }
    { const n = 9, ax = (xa + xb) / 2, rise = RZ - EZ, apex = [ax, yr, RZ], cR = c => K.shade(K.mix(c, AC.poppy, c === AC.white ? .1 : 0), -.2),
        eL = u => [xb - u * (xb - xa), yf, EZ], tL = u => { const k = 1 - Math.abs(2 * u - 1); return [xb - u * (xb - xa), yf - k * (yf - yb) / 2, EZ + k * rise]; },
        eR = u => [xb, yf - u * (yf - yb), EZ], tR = u => { const k = 1 - Math.abs(2 * u - 1); return [xb - k * (xb - xa) / 2, yf - u * (yf - yb), EZ + k * rise]; },
        slope = (e, tp, col, hi) => {
          for (let i = 0; i < n; i++) { const u0 = i / n, u1 = (i + 1) / n, pl = [e(u0), e(u1), tp(u1)]; if (u0 < .5 && u1 > .5) pl.push(apex); pl.push(tp(u0)); K.face(g, pl, col(i % 2 ? AC.white : AC.poppy)); }
          const a = pt(e(.5)[0], e(.5)[1], EZ), b = pt(ax, yr, RZ); g.save(); path3(g, [e(0), e(1), apex]); g.clip();
          const gr = g.createLinearGradient(a.x, a.y, b.x, b.y); gr.addColorStop(0, K.alpha(P.dark, .1)); gr.addColorStop(.45, K.alpha(P.dark, 0)); gr.addColorStop(.6, K.alpha(P.light, 0)); gr.addColorStop(1, K.alpha(P.light, hi)); g.fillStyle = gr; g.fillRect(Math.min(a.x, b.x) - 60, b.y - 4, 120, a.y - b.y + 40); g.restore(); };
      slope(eR, tR, cR, .1); slope(eL, tL, c => K.shade(c, .06), .22);
      K.line(g, [[xb, yb, EZ], apex], K.shade(AC.poppy, -.42), 1.4); K.line(g, [[xa, yf, EZ], apex], K.shade(AC.poppy, -.2), 1.4);
      K.line(g, [[xb, yf, EZ], apex], K.alpha(P.light, .7), 1.2);                                                                              // the hip between the two slopes catches the light
      const scal = (side, wpx, col) => q => { const sw = wpx / n; for (let i = 0; i < n; i++) { const k = side === 'L' ? n - 1 - i : i; q.fillStyle = col(k % 2 ? AC.white : AC.poppy); q.beginPath(); q.moveTo(i * sw, -.5); q.lineTo((i + 1) * sw, -.5); q.lineTo((i + 1) * sw, 3); q.quadraticCurveTo((i + .5) * sw, 7.6, i * sw, 3); q.fill(); } q.fillStyle = K.alpha(P.dark, .16); q.fillRect(0, -.5, wpx, 1); };
      on(g, 'L', xa, yf, EZ, scal('L', (xb - xa) * 32, c => K.shade(c, -.07))); on(g, 'R', xb, yf, EZ, scal('R', (yf - yb) * 32, c => K.shade(cR(c), -.08)));
      K.sign(g, 'L', ax, yf, EZ + 1.5, { w: 36, h: 10, text: 'ORDERS', col: AC.sun, ink: T.wood, frame: T.wood });
      K.line(g, [[ax, yr, RZ - 1], [ax, yr, RZ + 10]], T.wood, 1.5); K.ball(g, ax, yr, RZ + .6, 2, T.gold); K.ball(g, ax, yr, RZ + 10.6, 1.5, T.gold); m.pen = [[ax, yr, RZ + 9.4]]; }
    m.lantern = [X1 + .02, Y1 + .1, EZ - 4];
    // in front: the notice board, churns, crates, sacks, a pole for the bunting
    K.milkCan(g, 1.0, 1.8); K.milkCan(g, 1.12, 1.88, { s: .85 });
    const nbx = .36, nby = 1.93;                                                          // the notice board: 0.16 tile clear of the stall's corner post on screen
    for (const x of [nbx - .3, nbx + .3]) { K.shadowRound(g, x, nby, .04, 12); K.line(g, [[x, nby, 0], [x, nby, 30]], W.woodDark, 2.6); }
    K.sign(g, 'L', nbx, nby, 9, { w: 19.6, h: 19, col: '#dcae6e', frame: T.wood, draw: q => { q.scale(.92, 1.1);
      const notes = [[-8, -5, 5, 5.4, AC.white, -.1], [-1.6, -5.6, 4.6, 5, AC.sun, .08], [4.2, -5, 5, 5.6, AC.white, .05], [-7, 1.4, 5.4, 4.6, AC.pink, .06], [-.4, .8, 5, 5, AC.white, -.07], [5.2, 1.6, 4, 4.4, AC.lime, .1]];
      for (const nn of notes) { q.save(); q.translate(nn[0] + nn[2] / 2, nn[1] + nn[3] / 2); q.rotate(nn[5]); q.fillStyle = K.alpha(P.dark, .2); q.fillRect(-nn[2] / 2 + .5, -nn[3] / 2 + .6, nn[2], nn[3]); q.fillStyle = nn[4]; q.fillRect(-nn[2] / 2, -nn[3] / 2, nn[2], nn[3]); q.fillStyle = K.alpha(T.wood, .55); for (let k = 0; k < 3; k++) q.fillRect(-nn[2] / 2 + .8, -nn[3] / 2 + 1.8 + k * 1.2, nn[2] - 1.6 - (k === 2 ? 1.4 : 0), .5); q.fillStyle = AC.poppy; q.beginPath(); q.arc(0, -nn[3] / 2 + .8, .8, 0, 7); q.fill(); q.restore(); }
    } });
    K.roofGable(g, { x: nbx - .34, y: nby - .07, w: .68, h: .14, z: 28.6, rise: 4.5, axis: 'x', col: R.poppy, tex: 'none', over: .03, thick: 1.4, wall: W.woodDark }); m.note = ['L', nbx, nby, 18.5];
    K.crate(g, 1.3, 1.84, { s: 1.05 }); produce(g, 1.3, 1.84, 9.2, AC.orange, 3, 3.6, .12, 21); K.crate(g, 1.58, 1.9, { col: W.wood }); produce(g, 1.58, 1.9, 8.6, AC.poppy, 7, 2.2, .16, 22);
    K.sack(g, 1.8, 1.8); K.sack(g, 1.92, 1.66, { s: .85, col: '#d9c08e' });
    m.bunt = [[[xa, yf, EZ - 3], [nbx - .3, nby, 30]]];
  }, (g, m, t) => {
    for (const p of m.pen) K.flag(g, p[0], p[1], p[2], t + p[0], { w: 11, h: 6.5, col: AC.sun });
    bunting(g, m.bunt[0][0], m.bunt[0][1], t, 2, [AC.sun, AC.sky, AC.lime, AC.pink], 4, 1.5);
    const l = m.lantern, a = K.sway(t, 5, .12), p = pt(l[0], l[1], l[2]); g.save(); g.translate(p.x, p.y); g.rotate(a); g.strokeStyle = T.iron; g.lineWidth = .8; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, 4); g.stroke();
    const gl = g.createRadialGradient(0, 7, 0, 0, 7, 10); gl.addColorStop(0, K.alpha(AC.glow, .4 + .1 * Math.sin(t * 5))); gl.addColorStop(1, K.alpha(AC.glow, 0)); g.fillStyle = gl; g.fillRect(-10, -3, 20, 20);
    g.fillStyle = T.iron; g.fillRect(-2.4, 3.6, 4.8, 1.1); g.fillRect(-2, 9.2, 4, 1); g.fillStyle = AC.glow; g.fillRect(-1.7, 4.7, 3.4, 4.5); g.restore();
    const nt = m.note, f = Math.max(0, K.sway(t, 9, 1)); on(g, nt[0], nt[1], nt[2], nt[3], q => { q.fillStyle = K.shade(AC.sun, -.1); q.beginPath(); q.moveTo(2.6, -7.2); q.lineTo(2.6 - f * 2.4, -7.2 - f * 2); q.lineTo(0, -7.2); q.fill(); });
  }, undefined, () => {
    // rendered market: awning, apple signs, notice board and produce are in the picture; the old pennants, bunting and
    // hanging lantern have no place on it and the old art showed no order state: nothing moves
  });

  // =====================================================================================================================
  // DIG SITE (3 x 2): an excavation. A pit cut into layered soil with finds on its floor, a ladder, a timber derrick
  // whose boom reaches over the pit with a bucket that goes up and down, a blue tent, spoil heaps, a sorting table,
  // a big sign and a rope fence. The tent, the derrick and the ladder stand well apart so each reads on its own.
  // =====================================================================================================================
  def('dig', 1, 3, 2, 66, (g, v, m) => {
    const x0 = 1.02, x1 = 2.3, y0 = .42, y1 = 1.42, PD = 13, tc = '#3fa9e8', tw = T.cream, rope = K.mix(T.cream, W.wood, .55);   // ropes are hemp-coloured, never white: white lines read as scratches at phone size
    // a shadow dark enough to show on the bare earth (the sprite's own shadow layer is tuned for grass)
    const shade = pts => K.ground(g, q => { path3(q, pts.map(p => [p[0], p[1], 0])); q.fillStyle = K.alpha(P.shadow, .28); q.fill(); });
    K.ground(g, q => {
      on(q, 'T', 1.5, 1, 0, s => { s.save(); K.rr(s, -46.5, -30.5, 93, 61, 14); s.clip(); s.fillStyle = G.soilLight; s.fillRect(-48, -32, 96, 64); const rnd = K.rng(41);
        for (let i = 0; i < 26; i++) { s.fillStyle = K.alpha(rnd() < .5 ? G.soil : G.sand, .35); s.beginPath(); s.ellipse(-46 + rnd() * 92, -30 + rnd() * 60, 3 + rnd() * 7, 2 + rnd() * 4, 0, 0, 7); s.fill(); }
        for (let i = 0; i < 90; i++) { s.fillStyle = K.alpha(rnd() < .6 ? G.soilDark : P.light, .4); s.fillRect(-46 + rnd() * 92, -30 + rnd() * 60, 1.5, 1); } s.restore(); });
      K.top(q, { x: 1.36, y: y1 + .04, w: .34, h: 2 - y1 - .06, col: W.woodPale, tex: 'siding', board: 3.4, raw: true, rim: false });
    });
    // the tent, in the west corner well away from the hoist: bright blue canvas with a cream band and door flaps
    const tx0 = .1, ty0 = .1, tw0 = .62, th0 = .72, tyc = ty0 + th0 / 2, tR = 25;
    shade([[tx0 + tw0, ty0], [tx0 + tw0 + .42, ty0 + .08], [tx0 + tw0 + .62, tyc], [tx0 + tw0 + .42, ty0 + th0 + .02], [tx0, ty0 + th0 + .06], [tx0, ty0 + th0]]);
    K.shadow(g, { x: tx0, y: ty0, w: tw0, h: th0, up: 16, peak: 14 });
    K.roofGable(g, { x: tx0, y: ty0, w: tw0, h: th0, z: 0, rise: tR, axis: 'x', col: tc, tex: 'none', wall: tc, over: 0, verge: 0, thick: 1.2, trim: K.shade(tc, -.25) });
    K.face(g, [[tx0, ty0 + th0, 0], [tx0 + tw0, ty0 + th0, 0], [tx0 + tw0, ty0 + th0 - .1, tR * .28], [tx0, ty0 + th0 - .1, tR * .28]], tw);                      // cream band along the foot of the near slope
    for (const f of [.3, .62]) K.line(g, [[tx0 + tw0 * f, ty0 + th0 - .1, tR * .28], [tx0 + tw0 * f, tyc, tR]], K.alpha(P.dark, .14), .8);                           // seams
    on(g, 'R', tx0 + tw0, tyc, 0, q => { const hw = th0 * 16; q.fillStyle = K.shade(P.dark, .1); q.beginPath(); q.moveTo(-hw * .62, 0); q.lineTo(0, -tR * .86); q.lineTo(hw * .62, 0); q.fill();
      q.fillStyle = K.shade(tw, -.16); q.beginPath(); q.moveTo(-hw * .62, 0); q.lineTo(0, -tR * .86); q.lineTo(-hw * .36, -5.4); q.lineTo(-hw * .8, -1); q.fill(); q.beginPath(); q.moveTo(hw * .62, 0); q.lineTo(0, -tR * .86); q.lineTo(hw * .36, -5.4); q.lineTo(hw * .8, -1); q.fill();
      q.fillStyle = AC.glow; q.fillRect(-1.2, -9, 2.4, 3.4); q.fillStyle = K.shade(W.wood, -.2); q.fillRect(-3.4, -3.2, 5, 3.2); });
    K.line(g, [[tx0 + tw0, tyc, tR], [tx0 + tw0, tyc, tR + 8]], T.wood, 1.2); m.pen = [tx0 + tw0, tyc, tR + 8];
    K.line(g, [[tx0 + .1, ty0 + th0, 3], [tx0 + .1, ty0 + th0 + .2, 0]], K.alpha(rope, .9), .6); K.line(g, [[tx0 + tw0 - .08, ty0 + th0, 3], [tx0 + tw0 - .08, ty0 + th0 + .2, 0]], K.alpha(rope, .9), .6);
    // spoil heaps with a shovel
    shade([[1.46, .04], [1.86, .1], [1.86, .3], [1.46, .36]]); shade([[2.62, .14], [2.99, .22], [2.99, .7], [2.62, .78]]);
    K.cone(g, { x: 1.46, y: .2, r: .2, up: 10, col: G.soilLight, shadow: true }); K.cone(g, { x: 2.64, y: .46, r: .33, up: 18, col: G.soil, shadow: true });
    { const p = pt(2.64, .46, 0), rnd = K.rng(6); for (let i = 0; i < 14; i++) { g.fillStyle = K.alpha(i % 2 ? G.soilDark : G.soilLight, .6); g.fillRect(p.x - 9 + rnd() * 18, p.y - 2 - rnd() * 11, 1.6, 1.1); } }
    K.line(g, [[2.72, .5, 12], [2.86, .5, 30]], W.wood, 1.5); K.line(g, [[2.83, .5, 30], [2.89, .5, 30]], W.woodDark, 2); K.line(g, [[2.71, .5, 9], [2.73, .5, 14]], '#aeb9c6', 3.4);
    // the pit: clip to its mouth, then floor, far walls in layers, a ledge, finds, survey strings
    g.save(); path3(g, [[x0, y0, 0], [x1, y0, 0], [x1, y1, 0], [x0, y1, 0]]); g.clip();
    K.face(g, [[x0, y0, -PD], [x1 + 1, y0, -PD], [x1 + 1, y1 + 1, -PD], [x0, y1 + 1, -PD]], K.shade(G.soilDark, -.12));
    const strata = (side, Wp) => q => { const bands = [[0, 3, K.shade(G.grassDark, -.25)], [3, 3.4, G.soilDark], [6.4, 3.6, G.soilLight], [10, 3, G.soil]]; for (const b of bands) { q.fillStyle = side === 'R' ? K.shade(b[2], -.24) : b[2]; q.fillRect(0, -PD + b[0], Wp, b[1] + .3); } const rnd = K.rng(side === 'R' ? 9 : 8); for (let i = 0; i < Wp * .8; i++) { q.fillStyle = K.alpha(rnd() < .5 ? P.light : P.dark, .3); q.fillRect(rnd() * Wp, -rnd() * (PD - 3), 1.6, .9); } const gr = q.createLinearGradient(0, -5, 0, 0); gr.addColorStop(0, K.alpha(P.dark, 0)); gr.addColorStop(1, K.alpha(P.dark, .3)); q.fillStyle = gr; q.fillRect(0, -5, Wp, 5); };
    on(g, 'L', x0, y0, -PD, strata('L', (x1 - x0) * 32)); on(g, 'R', x0, y1, -PD, strata('R', (y1 - y0) * 32));
    K.box(g, { x: x0, y: y0, w: x1 - x0, h: .2, z: -PD, up: 6, col: G.soil, ao: true }); K.box(g, { x: x0, y: y0, w: .2, h: y1 - y0, z: -PD, up: 6, col: G.soil, ao: true });
    on(g, 'T', x0 + .3, y0 + .3, -PD, s => {                                               // finds lying on the floor
      s.fillStyle = K.shade(G.soil, -.05); s.fillRect(0, 0, 40, 30); const mc = [AC.sky, T.cream, AC.poppy, T.gold]; for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) if ((i * 3 + j) % 5) { s.fillStyle = mc[(i + j * 2) % 4]; s.fillRect(13 + i * 2.6, 1.5 + j * 2.6, 2.2, 2.2); }
      s.strokeStyle = T.cream; s.lineWidth = 1.3; s.lineCap = 'round'; s.beginPath(); s.moveTo(2, 8); s.lineTo(11, 12); for (let k = 0; k < 4; k++) { s.moveTo(3.4 + k * 2.2, 6.4 + k); s.quadraticCurveTo(6 + k * 2.2, 8 + k, 3.6 + k * 2.2, 11.4 + k); } s.stroke(); s.fillStyle = T.cream; s.beginPath(); s.arc(12.6, 13, 2.3, 0, 7); s.fill(); s.fillStyle = K.shade(G.soilDark, -.2); s.fillRect(12, 12.6, 1, 1); s.fillRect(13.4, 13.2, 1, 1);
    });
    // the best find stands clear in the middle of the floor: a tall painted jar, with a gold cup beside it
    { const jx = x0 + .74, jy = y0 + .5; const sp = pt(jx + .1, jy + .03, -PD); g.fillStyle = K.alpha(P.shadow, .3); g.beginPath(); g.ellipse(sp.x, sp.y, 6, 2.4, 0, 0, 7); g.fill();
      K.cyl(g, { x: jx, y: jy, r: .05, r2: .1, z: -PD, up: 5, col: R.terracotta, top: false, ao: false }); K.cyl(g, { x: jx, y: jy, r: .1, r2: .045, z: -PD + 5, up: 5, col: R.terracotta, top: false, ao: false }); K.cyl(g, { x: jx, y: jy, r: .045, r2: .06, z: -PD + 10, up: 2.4, col: K.shade(R.terracotta, .12), top: K.shade(R.terracotta, -.55), ao: false });
      K.line(g, [[jx - .095, jy + .02, -PD + 5.2], [jx + .095, jy + .02, -PD + 5.2]], T.cream, 1.1);
      K.cyl(g, { x: jx + .2, y: jy + .14, r: .03, r2: .05, z: -PD, up: 3.6, col: T.gold, top: K.shade(T.gold, -.4), ao: false }); }
    // survey strings across the mouth of the pit: thin, sand-coloured, and cut off at its edge
    for (const f of [.34, .67]) { K.line(g, [[x0 + (x1 - x0) * f, y0, 0], [x0 + (x1 - x0) * f, y1, 0]], K.alpha(G.sand, .6), .5); K.line(g, [[x0, y0 + (y1 - y0) * f, 0], [x1, y0 + (y1 - y0) * f, 0]], K.alpha(G.sand, .6), .5); }
    g.restore();
    K.line(g, [[x0, y1, 0], [x0, y0, 0], [x1, y0, 0]], K.alpha(P.light, .5), 1); K.line(g, [[x0, y1, 0], [x1, y1, 0], [x1, y0, 0]], K.shade(G.soilLight, .25), 1.8);
    for (const [x, y] of [[x0, y0], [x1, y0], [x0, y1], [x1, y1]]) K.line(g, [[x, y, 0], [x, y, 4]], AC.poppy, 1.6);
    ladder(g, [x0 + .34, 1.1, -PD], [x0 + .02, 1.1, 7], 0, .13, W.woodPale); m.spark = [[x0 + .94, y0 + .64, -PD + 4], [x0 + .74, y0 + .5, -PD + 11]];
    // the derrick on the east side of the pit: a mast on a plank base, a boom reaching out over the pit, stays, a winch
    { const mx = 2.52, my = .94, mz = 40, bx = 1.74, bz = 35;
      shade([[mx - .14, my - .14], [mx + .5, my - .1], [mx + .5, my + .12], [mx - .14, my + .16]]);
      K.box(g, { x: mx - .15, y: my - .15, w: .3, h: .3, up: 3, col: W.woodPale, tex: 'siding', board: 2.6, shadow: true });
      K.line(g, [[mx, my, mz], [mx + .42, my - .3, 0]], K.alpha(rope, .9), .7); K.line(g, [[mx, my, mz], [mx + .42, my + .3, 0]], K.alpha(rope, .9), .7);          // back stays to pegs
      for (const sy of [-.3, .3]) K.line(g, [[mx + .42, my + sy, 0], [mx + .42, my + sy, 3]], W.woodDark, 1.8);
      K.line(g, [[mx, my, 3], [mx, my, mz]], W.woodDark, 3.4); K.line(g, [[mx - .012, my, 4], [mx - .012, my, mz]], K.alpha(P.light, .35), .9);
      K.line(g, [[mx, my, mz], [bx, my, bz]], K.alpha(rope, .95), .8);                                                                                          // top stay
      K.line(g, [[mx - .02, my, 9], [bx, my, bz]], W.wood, 3); K.line(g, [[mx - .02, my, 10], [bx, my, bz + 1]], K.alpha(P.light, .4), .8);                        // boom
      K.cyl(g, { x: mx - .1, y: my + .1, r: .055, z: 3, up: 7, col: W.woodPale, hoops: [.3, .7], ao: false }); K.line(g, [[mx - .04, my + .1, 8], [mx + .02, my + .16, 12], [mx + .08, my + .16, 12]], T.iron, 1.2);   // winch and crank
      K.line(g, [[mx - .1, my + .1, 9], [bx, my, bz - 2]], K.alpha(rope, .85), .6);
      { const p = pt(bx, my, bz - 2); g.fillStyle = T.iron; g.beginPath(); g.arc(p.x, p.y, 2.8, 0, 7); g.fill(); g.fillStyle = T.gold; g.beginPath(); g.arc(p.x, p.y, 1, 0, 7); g.fill(); }
      K.ball(g, mx, my, mz + 1, 1.8, T.gold); K.line(g, [[mx, my, 27], [mx + .1, my, 27]], T.iron, 1); K.line(g, [[mx + .1, my, 27], [mx + .1, my, 24]], T.iron, .8);
      m.bucket = [bx, my, bz - 4]; m.lamp = [mx + .1, my, 21]; }
    // sorting table with trays, crates of finds, a wheelbarrow, the sign, the rope fence
    { const tx = .22, ty = 1.24, tw = .5, td = .28; shade([[tx + tw, ty], [tx + tw + .16, ty + .02], [tx + tw + .16, ty + td + .02], [tx, ty + td + .04], [tx, ty + td]]); K.shadow(g, { x: tx, y: ty, w: tw, h: td, up: 8 }); for (const [a, b] of [[tx + .03, ty + .03], [tx + tw - .03, ty + .03], [tx + .03, ty + td - .03], [tx + tw - .03, ty + td - .03]]) K.line(g, [[a, b, 0], [a, b, 9]], W.woodDark, 1.6);
      K.box(g, { x: tx, y: ty, w: tw, h: td, z: 9, up: 1.8, col: W.woodPale, tex: 'siding', board: 2.4, ao: false }); K.box(g, { x: tx + .05, y: ty + .06, w: .2, h: .16, z: 10.8, up: 1.4, col: W.woodDark, top: G.sand, ao: false });
      K.ball(g, tx + .12, ty + .14, 13.4, 1.6, R.terracotta); K.ball(g, tx + .2, ty + .16, 13.2, 1.2, T.gold); K.cyl(g, { x: tx + .38, y: ty + .14, r: .035, z: 10.8, up: 5, col: R.terracotta, top: K.shade(R.terracotta, -.5), ao: false }); K.line(g, [[tx + .3, ty + .24, 11.4], [tx + .46, ty + .24, 11.4]], T.cream, 2.2); }
    { const bx = 2.42, by = 1.34; shade([[bx + .36, by], [bx + .52, by + .03], [bx + .52, by + .24], [bx, by + .26], [bx, by + .22]]); K.shadow(g, { x: bx, y: by, w: .36, h: .22, up: 8 }); on(g, 'L', bx - .02, by + .24, 0, q => { q.fillStyle = T.iron; q.beginPath(); q.arc(0, -3, 3, 0, 7); q.fill(); q.fillStyle = '#aeb9c6'; q.beginPath(); q.arc(0, -3, 1.1, 0, 7); q.fill(); }); K.line(g, [[bx + .3, by + .02, 0], [bx + .3, by + .02, 5]], T.iron, 1.2); K.line(g, [[bx + .3, by + .2, 0], [bx + .3, by + .2, 5]], T.iron, 1.2);
      K.box(g, { x: bx, y: by, w: .36, h: .22, z: 4, up: 6, col: D.green, ao: false, top: G.soil }); K.ball(g, bx + .16, by + .1, 11.4, 3.4, G.soil); K.ball(g, bx + .24, by + .13, 11, 2.6, G.soilLight);
      K.line(g, [[bx + .36, by + .02, 9], [bx + .56, by + .02, 10]], W.wood, 1.5); K.line(g, [[bx + .36, by + .2, 9], [bx + .56, by + .2, 10]], W.wood, 1.5); }
    K.crate(g, 2.72, 1.82, { s: .8, col: W.wood });
    // the sign: a big yellow board on two posts at the front
    { const sx = .86, sy = 1.88; for (const x of [sx - .36, sx + .36]) { K.shadowRound(g, x, sy, .04, 10); K.line(g, [[x, sy, 0], [x, sy, 21]], W.woodDark, 2.4); }
      K.sign(g, 'L', sx, sy, 8, { w: 29, h: 13.4, text: 'DIG', size: 10.4, col: AC.sun, ink: T.wood, frame: T.wood, draw: (q, w, h) => { q.fillStyle = AC.poppy; for (const x of [-w / 2 + 3.6, w / 2 - 3.6]) { q.beginPath(); q.moveTo(x, -3); q.lineTo(x + 2.2, 0); q.lineTo(x, 3); q.lineTo(x - 2.2, 0); q.fill(); } } }); }
    // the rope fence: along the front only a plain slack rope between low stakes, so the pit can be seen over it; the
    // pennants are kept for the east side, behind everything
    const stakes = [[.08, 1.94], [.4, 1.94], [1.32, 1.94], [1.92, 1.94], [2.92, 1.94], [2.92, 1.0], [2.92, .1]]; m.bunt = [];
    stakes.forEach(([x, y], i) => { const front = y > 1.9 && i < 4, hz = front ? 7 : 10.8; K.shadowRound(g, x, y, .03, 6); for (let k = 0; k < 3; k++) K.line(g, [[x, y, k * hz / 3], [x, y, (k + 1) * hz / 3]], k % 2 ? AC.white : AC.poppy, 2);
      if (!i || i === 2) return; const a = stakes[i - 1];
      if (i >= 5) m.bunt.push([[a[0], a[1], 10], [x, y, 10]]); else K.line(g, [[a[0], a[1], 6.4], [(a[0] + x) / 2, (a[1] + y) / 2, 4.2], [x, y, i === 4 ? 9.6 : 6.4]], K.alpha(rope, .95), .9); });
  }, (g, m, t) => {
    const b = m.bucket, ph = (Math.sin(t * .7) + 1) / 2, bz = -6 + ph * 20, p0 = pt(b[0], b[1], b[2]), p1 = pt(b[0], b[1], bz + 7);
    g.strokeStyle = K.alpha(K.mix(T.cream, W.wood, .55), .95); g.lineWidth = .8; g.beginPath(); g.moveTo(p0.x, p0.y); g.lineTo(p1.x, p1.y); g.stroke();
    g.strokeStyle = T.iron; g.lineWidth = .8; g.beginPath(); g.arc(p1.x, p1.y + 2.6, 2.8, PI, 0); g.stroke();
    poly2(g, [[p1.x - 3.2, p1.y + 2.4], [p1.x + 3.2, p1.y + 2.4], [p1.x + 2.4, p1.y + 7.4], [p1.x - 2.4, p1.y + 7.4]], W.wood); g.fillStyle = K.shade(W.wood, -.3); g.fillRect(p1.x - 3, p1.y + 4, 6, .9); g.fillStyle = K.alpha(P.light, .3); g.fillRect(p1.x - 2.8, p1.y + 2.6, 1.4, 4.6);
    g.fillStyle = G.soil; g.beginPath(); g.ellipse(p1.x, p1.y + 2.4, 3.2, 1.5, 0, PI, 0); g.fill();
    for (const bb of m.bunt) bunting(g, bb[0], bb[1], t, bb[0][0] * 3, [AC.poppy, AC.sun, AC.white], Math.max(3, Math.round(Math.hypot(bb[1][0] - bb[0][0], bb[1][1] - bb[0][1]) * 6)), 2);
    K.flag(g, m.pen[0], m.pen[1], m.pen[2], t, { w: 10, h: 6, col: AC.poppy });
    m.spark.forEach((s, i) => { const a = Math.max(0, Math.sin(t * 2.2 + i * 2.4)), p = pt(s[0], s[1], s[2]); g.strokeStyle = K.alpha('#fff6c8', a); g.lineWidth = .9; g.beginPath(); g.moveTo(p.x - 3 * a, p.y); g.lineTo(p.x + 3 * a, p.y); g.moveTo(p.x, p.y - 3 * a); g.lineTo(p.x, p.y + 3 * a); g.stroke(); });
    const l = m.lamp, lp = pt(l[0], l[1], l[2]), gl = g.createRadialGradient(lp.x, lp.y, 0, lp.x, lp.y, 5.5); gl.addColorStop(0, K.alpha(AC.glow, .4 + .1 * Math.sin(t * 6))); gl.addColorStop(1, K.alpha(AC.glow, 0)); g.fillStyle = gl; g.fillRect(lp.x - 6, lp.y - 6, 12, 12); g.fillStyle = T.iron; g.fillRect(lp.x - 2.2, lp.y - 3.2, 4.4, 1); g.fillRect(lp.x - 1.8, lp.y + 2.2, 3.6, .9); g.fillStyle = AC.glow; g.fillRect(lp.x - 1.5, lp.y - 2.2, 3, 4.4);
  }, undefined, (g, p, t) => {
    // rendered dig site: derrick, bucket, pennant and rope fence are in the picture; finds glint in the pit (the
    // recorded point is the tablet on the pit floor; the second spot, a pale shard, is measured on dig_0.webp)
    const c = p.pit || { x: 25, y: 42.1 }; rSpark(g, c.x + 2.7, c.y + 2, t, 0); rSpark(g, c.x - 13, c.y - 3.4, t, 2.4);
  });

  // =====================================================================================================================
  // PUZZLE HUT (2 x 2): a playful hut whose walls are painted as interlocking jigsaw pieces, under a tall plum roof
  // with a turning question mark; toy blocks, a chequered patio with pawns, a pinwheel.
  // =====================================================================================================================
  function jigsaw(g, side, tx, ty, z, Wp, Hp, nc, nr, cols, seed) {
    const cw = Wp / nc, ch = Hp / nr, tone = c => side === 'R' ? K.shade(c, -.2) : c, col = (i, j) => cols[(i * 2 + j * 3 + seed) % cols.length];
    on(g, side, tx, ty, z, q => {
      for (let j = 0; j < nr; j++) for (let i = 0; i < nc; i++) { q.fillStyle = tone(col(i, j)); q.fillRect(i * cw, -(j + 1) * ch, cw + .3, ch + .3); }
      const knob = (x, y, c) => { q.fillStyle = K.alpha(P.dark, .22); q.beginPath(); q.arc(x, y, 3.2, 0, 7); q.fill(); q.fillStyle = tone(c); q.beginPath(); q.arc(x, y, 2.6, 0, 7); q.fill(); };
      q.fillStyle = K.alpha(P.dark, .2); for (let i = 1; i < nc; i++) q.fillRect(i * cw - .3, -Hp, .6, Hp); for (let j = 1; j < nr; j++) q.fillRect(0, -j * ch - .3, Wp, .6);
      for (let j = 0; j < nr; j++) for (let i = 0; i < nc; i++) {
        if (i < nc - 1) { const out = (i + j) % 2 === 0; knob((i + 1) * cw + (out ? 1.9 : -1.9), -(j + .5) * ch, out ? col(i, j) : col(i + 1, j)); q.fillStyle = tone(out ? col(i, j) : col(i + 1, j)); q.fillRect((i + 1) * cw - (out ? 1.2 : -.2), -(j + .5) * ch - 1.3, 1, 2.6); }
        if (j < nr - 1) { const out = (i + j) % 2 === 1; knob((i + .5) * cw, -(j + 1) * ch - (out ? 1.9 : -1.9), out ? col(i, j) : col(i, j + 1)); q.fillStyle = tone(out ? col(i, j) : col(i, j + 1)); q.fillRect((i + .5) * cw - 1.3, -(j + 1) * ch + (out ? .2 : -1.2), 2.6, 1); }
      }
      const gr = q.createLinearGradient(0, -Hp, 0, 0); gr.addColorStop(0, K.alpha(P.light, .16)); gr.addColorStop(.5, K.alpha(P.light, 0)); gr.addColorStop(1, K.alpha(P.dark, .16)); q.fillStyle = gr; q.fillRect(0, -Hp, Wp, Hp);
    });
  }
  function toyBlock(g, x, y, z, s, col, ch) {
    const up = s * 33; K.box(g, { x, y, w: s, h: s, z, up, col, ao: !z, shadow: !z }); K.box(g, { x: x + s * .12, y: y + s * .12, w: s * .76, h: s * .76, z: z + up, up: .1, col: K.shade(col, .25), ao: false });
    K.text(g, 'L', x + s / 2, y + s, z + up / 2, ch, { size: s * 26, col: T.white }); K.text(g, 'R', x + s, y + s / 2, z + up / 2, ch, { size: s * 26, col: T.white });
  }
  def('puzzle', 1, 2, 2, 112, (g, v, m) => {
    const X = .28, Y = .2, WD = 1.3, H = 1.16, FY = Y + H, FX = X + WD, Z = 41, cols = [AC.poppy, AC.sky, AC.sun, AC.lime, AC.violet, AC.orange, AC.pink];
    K.shadow(g, { x: X, y: Y, w: WD, h: H, up: 60 });
    K.ground(g, q => on(q, 'T', .1, FY + .04, 0, s => { for (let i = 0; i < 9; i++) for (let j = 0; j < 3; j++) { s.fillStyle = (i + j) % 2 ? T.cream : K.shade(D.blue, .3); s.fillRect(i * 5.4, j * 5.4, 5.4, 5.4); } s.strokeStyle = K.alpha(T.wood, .5); s.lineWidth = .8; s.strokeRect(0, 0, 48.6, 16.2); }));
    for (let k = 0; k < 6; k++) K.fence(g, .05, .06 + k * .31, .05, .06 + (k + 1) * .31, { kind: 'picket', col: cols[k], up: 8 });
    K.bush(g, .14, 1.36, { r: 6, flower: AC.sun });
    K.box(g, { x: X, y: Y, w: WD, h: H, up: Z, col: W.cream, tex: 'plaster', top: false, eave: 0, seed: 130 });
    jigsaw(g, 'L', X, FY, 4.6, WD * 32, Z - 4.6, 3, 3, cols, 0); jigsaw(g, 'R', FX, FY, 4.6, H * 32, Z - 4.6, 3, 3, cols, 3);
    K.wall(g, 'L', { x: X, y: FY, w: WD, up: 4.6, col: W.stone, tex: 'stone' }); K.wall(g, 'R', { x: FX, y: Y, w: H, up: 4.6, col: W.stone, tex: 'stone' });
    on(g, 'L', X, FY, Z, q => { const gr = q.createLinearGradient(0, 0, 0, 7); gr.addColorStop(0, K.alpha(P.dark, .32)); gr.addColorStop(1, K.alpha(P.dark, 0)); q.fillStyle = gr; q.fillRect(0, 0, WD * 32, 7); }); on(g, 'R', FX, FY, Z, q => { const gr = q.createLinearGradient(0, 0, 0, 7); gr.addColorStop(0, K.alpha(P.dark, .32)); gr.addColorStop(1, K.alpha(P.dark, 0)); q.fillStyle = gr; q.fillRect(0, 0, H * 32, 7); });
    K.door(g, 'L', X + .36, FY, { w: 11, h: 19, col: D.purple, arch: true, steps: 1, frame: T.cream, mat: AC.sun });
    K.window(g, 'L', X + .96, FY, 15, { w: 12, h: 12, shape: 'round', frame: T.cream, lit: true }); m.flick = [['L', X + .96, FY, 16.5, 9, 9]];
    K.window(g, 'R', FX, Y + .56, 14, { w: 11, h: 13, frame: T.cream, shutters: T.cream, box: AC.sun });
    K.hangSign(g, 'L', X + .36, FY, 34, { w: 10, h: 10, shape: 'round', col: AC.sun, frame: T.wood, text: '?', ink: D.purple, size: 8 });
    const roof = K.roofPyramid(g, { x: X, y: Y, w: WD, h: H, z: Z, rise: 30, col: R.poppy, tex: 'shingle', trim: AC.sun, over: .08, thick: 3 });
    K.dormer(g, roof, { side: 'L', x: X + .88, y: FY - .2, w: .42, up: 9, rise: 7, col: AC.sun, roofCol: R.sky, trim: T.cream, window: { shape: 'round', lit: true } });
    { const hx = X + .25, hy = FY - .17, e = .09, zz = (a, b) => roof.zAt(a, b) + .9;                                     // the chimney stands low on the front slope, where its foot shows, with a strip of pale flashing round it
      m.smoke.push(K.chimney(g, { x: hx, y: hy, roof, up: 9, col: AC.sky, tex: 'brick', w: .18, capCol: AC.sun, potCol: AC.poppy }));
      K.line(g, [[hx - e, hy + e, zz(hx - e, hy + e)], [hx + e, hy + e, zz(hx + e, hy + e)], [hx + e, hy - e, zz(hx + e, hy - e)]], T.stone, 1.8); }
    const top = roof.top, rx = X + WD / 2, ry = Y + H / 2; K.line(g, [[rx, ry, top - 2], [rx, ry, top + 8]], T.wood, 1.6); K.ball(g, rx, ry, top + 1, 2.2, AC.sun); m.q = [rx, ry, top + 18];
    // a giant jigsaw piece leaning on the right wall
    on(g, 'R', FX + .05, Y + 1.06, 0, q => { const c = K.shade(AC.lime, -.16); q.fillStyle = K.alpha(P.dark, .2); q.fillRect(-5, -13, 11.6, 13.6); q.fillStyle = c; q.fillRect(-6, -14, 11.6, 13.6); q.beginPath(); q.arc(-.2, -15.6, 2.8, 0, 7); q.arc(7, -7.4, 2.8, 0, 7); q.fill(); q.fillStyle = K.alpha(P.light, .3); q.fillRect(-6, -14, 1, 13.6); });
    // toys on the patio
    toyBlock(g, 1.44, 1.66, 0, .25, AC.poppy, 'A'); toyBlock(g, 1.72, 1.7, 0, .25, AC.sky, 'B'); toyBlock(g, 1.6, 1.7, .25 * 33, .22, AC.sun, 'C');
    for (const [x, y, c] of [[.5, 1.62, T.cream], [.78, 1.82, K.shade(D.blue, -.1)], [1.04, 1.7, T.cream]]) { K.cyl(g, { x, y, r: .055, r2: .03, up: 6, col: c, shadow: true, top: false }); K.cyl(g, { x, y, r: .045, z: 5, up: 1, col: c, ao: false }); K.ball(g, x, y, 8.6, 2.5, c); }
    K.shadowRound(g, 1.24, 1.9, .07, 5); K.ball(g, 1.24, 1.9, 3.6, 3.6, AC.orange); { const p = pt(1.24, 1.9, 3.6); g.strokeStyle = AC.white; g.lineWidth = 1.2; g.beginPath(); g.ellipse(p.x, p.y, 3.4, 1.2, -.4, 0, 7); g.stroke(); }
    K.shadowRound(g, .2, 1.88, .04, 12); K.line(g, [[.2, 1.88, 0], [.2, 1.88, 22]], T.cream, 1.6); m.pin = [.2, 1.88, 22];
    K.pot(g, FX + .16, Y + .3, { flower: AC.violet }); K.bush(g, 1.86, 1.2, { r: 5.5, flower: AC.pink });
  }, (g, m, t) => {
    K.smoke(g, m.smoke[0].x, m.smoke[0].y, m.smoke[0].z + 1, t, { col: ['#ffd0e4', '#d6f0ff', '#fff3b0'][Math.floor(t / 3.6) % 3], r: 2.8 });
    for (const f of m.flick) flicker(g, f, t, 6);
    const q = m.q, p = pt(q[0], q[1], q[2] + Math.sin(t * 2) * 1.6); const sx = .7 + .3 * Math.cos(t * 1.5);
    g.save(); g.translate(p.x, p.y); g.rotate(Math.sin(t * 1.1) * .16); g.scale(sx, 1); g.font = '900 21px ' + K.FONT; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.lineWidth = 3.4; g.strokeStyle = K.shade(D.purple, -.2); g.strokeText('?', 0, 0); g.fillStyle = sx > 0 ? AC.sun : K.shade(AC.sun, -.14); g.fillText('?', 0, 0); g.restore();
    const pn = pt(m.pin[0], m.pin[1], m.pin[2]), pc = [AC.poppy, AC.sun, AC.sky, AC.lime]; for (let k = 0; k < 4; k++) { const a = t * 3.2 + k * PI / 2; poly2(g, [[pn.x, pn.y], [pn.x + Math.cos(a) * 6.4, pn.y + Math.sin(a) * 6.4], [pn.x + Math.cos(a + .9) * 4.2, pn.y + Math.sin(a + .9) * 4.2]], pc[k]); } g.fillStyle = T.gold; g.beginPath(); g.arc(pn.x, pn.y, 1.1, 0, 7); g.fill();
    // four-pointed stars in a ring round the question mark, twinkling in turn (never a lone dot: a star is either a clear cross or not drawn)
    const c0 = pt(q[0], q[1], q[2]);
    for (let i = 0; i < 5; i++) { const a = Math.sin(t * 2.3 + i * 1.257) * .5 + .5; if (a < .3) continue; const an = i * 1.257 - .5 + Math.sin(t * .4) * .2, x = c0.x + Math.cos(an) * 13.5, y = c0.y + Math.sin(an) * 12 + 1, r = 1.6 + 3.2 * a, w = .22;
      g.fillStyle = K.alpha(i % 2 ? '#ffffff' : '#fff3a8', .55 + .45 * a); g.beginPath(); for (let k = 0; k < 8; k++) { const rr = k % 2 ? r * w : r, aa = k * PI / 4; k ? g.lineTo(x + Math.sin(aa) * rr, y - Math.cos(aa) * rr) : g.moveTo(x + Math.sin(aa) * rr, y - Math.cos(aa) * rr); } g.fill(); }
  }, undefined, (g, p, t) => {
    // rendered puzzle hut: the jigsaw sign on the roof replaces the turning question mark; the coloured smoke leaves
    // the recorded chimney top and the stars twinkle round the rim of the sign (rim size measured on puzzle_0.webp)
    rSmoke(g, p.smoke, t, { col: ['#ffd0e4', '#d6f0ff', '#fff3b0'][Math.floor(t / 3.6) % 3], r: 2.8 });
    const c = p.sign; if (!c) return;
    for (let i = 0; i < 5; i++) { const a = Math.sin(t * 2.3 + i * 1.257) * .5 + .5; if (a < .3) continue; const an = i * 1.257 - .5 + Math.sin(t * .4) * .2, x = c.x + Math.cos(an) * 17, y = c.y + Math.sin(an) * 22, r = 1.6 + 3.2 * a, w = .22;
      g.fillStyle = K.alpha(i % 2 ? '#ffffff' : '#fff3a8', .55 + .45 * a); g.beginPath(); for (let k = 0; k < 8; k++) { const rr = k % 2 ? r * w : r, aa = k * PI / 4; k ? g.lineTo(x + Math.sin(aa) * rr, y - Math.cos(aa) * rr) : g.moveTo(x + Math.sin(aa) * rr, y - Math.cos(aa) * rr); } g.fill(); }
  });

  // END-OF-TYPES
})();
