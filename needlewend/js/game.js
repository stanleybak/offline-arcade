// Needlewend: drawing, touch, sound and screens. Rules and levels are in levels.js (window.NW).
(function () {
  'use strict';
  const $ = id => document.getElementById(id), R = window.NW, DX = R.DX, DY = R.DY;
  const PI = Math.PI, TAU = PI * 2, clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v;
  const easeOut = p => 1 - Math.pow(1 - p, 3), easeBack = p => { const c = 1.9; return 1 + (c + 1) * Math.pow(p - 1, 3) + c * Math.pow(p - 1, 2); };
  const SANS = 'ui-rounded,"SF Pro Rounded",system-ui,-apple-system,"Segoe UI",Roboto,"Noto Sans","Helvetica Neue",Arial,sans-serif';
  const RM = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
  function rgb(h) { const n = parseInt(h.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; }
  function mix(a, b, t) { const A = rgb(a), B = rgb(b); return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, '0')).join(''); }
  const lite = (h, t) => mix(h, '#ffffff', t), dark = (h, t) => mix(h, '#1c1020', t);
  function rgba(h, a) { const A = rgb(h); return `rgba(${A[0]},${A[1]},${A[2]},${a})`; }
  function rr(c, x, y, w, h, r) { r = Math.min(r, w / 2, h / 2); c.beginPath(); c.moveTo(x + r, y); c.lineTo(x + w - r, y); c.quadraticCurveTo(x + w, y, x + w, y + r); c.lineTo(x + w, y + h - r); c.quadraticCurveTo(x + w, y + h, x + w - r, y + h); c.lineTo(x + r, y + h); c.quadraticCurveTo(x, y + h, x, y + h - r); c.lineTo(x, y + r); c.quadraticCurveTo(x, y, x + r, y); c.closePath(); }

  // ---------- fabric collections: a new one every ten quilts ----------
  const COLL = [
    { name: 'Orchard', mat: '#5f8263', fab: ['#ea7a6c', '#f5cf72', '#a5d48f'], pat: ['dots', 'gingham', 'sprig'], thr: '#2e2a6b', acc: '#ff5a3c' },
    { name: 'Seaside', mat: '#4b7c92', fab: ['#7fc7e3', '#f6d9a0', '#f39a86'], pat: ['stripes', 'dots', 'gingham'], thr: '#1c2f5e', acc: '#ffb000' },
    { name: 'Heather', mat: '#75658f', fab: ['#c9abea', '#add58f', '#f8bccf'], pat: ['sprig', 'checks', 'dots'], thr: '#4a1d5c', acc: '#ff4f9a' },
    { name: 'Marmalade', mat: '#a1643b', fab: ['#f8a557', '#84cdc1', '#f9e184'], pat: ['gingham', 'sprig', 'stripes'], thr: '#0e4a52', acc: '#ff6a00' },
    { name: 'Bluebell', mat: '#566ba3', fab: ['#a3b8f6', '#c2e8bb', '#fbe49f'], pat: ['dots', 'stripes', 'checks'], thr: '#8a1c3c', acc: '#ffc400' },
    { name: 'Rosehip', mat: '#a05763', fab: ['#f69bab', '#f9dbab', '#a3d9c7'], pat: ['checks', 'dots', 'sprig'], thr: '#5e1532', acc: '#19b89a' },
    { name: 'Meadow', mat: '#5a864b', fab: ['#bde297', '#fff2a6', '#f5abc4'], pat: ['sprig', 'gingham', 'dots'], thr: '#3a256e', acc: '#ff4d6d' },
    { name: 'Harbour', mat: '#52647a', fab: ['#8bbce1', '#f6bc72', '#9fd4c6'], pat: ['stripes', 'checks', 'gingham'], thr: '#7a1f1f', acc: '#ffae00' },
    { name: 'Damson', mat: '#684769', fab: ['#d9a0e4', '#f7c974', '#94cbea'], pat: ['dots', 'sprig', 'stripes'], thr: '#3d1247', acc: '#ff7a1a' },
    { name: 'Midsummer', mat: '#3a8480', fab: ['#66d4c9', '#ffd670', '#ffa487'], pat: ['gingham', 'dots', 'checks'], thr: '#233a7a', acc: '#ff3d5a' },
    // from quilt 101 on: twenty more bundles, with prints the first hundred do not have
    { name: 'Bramble', mat: '#6b4a5a', fab: ['#cf8fb6', '#9fc9a2', '#f2d08a'], pat: ['leaf', 'plaid', 'plus'], thr: '#2f1f4a', acc: '#ff8a00' },
    { name: 'Lighthouse', mat: '#3f6f8f', fab: ['#f2a08c', '#9bd0e8', '#f7e3a4'], pat: ['zigzag', 'stripes', 'scallop'], thr: '#5a1420', acc: '#ffd000' },
    { name: 'Hayloft', mat: '#96763a', fab: ['#f3c766', '#e79a6e', '#b8d6a0'], pat: ['plaid', 'diamond', 'leaf'], thr: '#4a2a10', acc: '#1fa3c8' },
    { name: 'Frost', mat: '#6f8aa0', fab: ['#bcd7ee', '#d9c8ee', '#f6c9c0'], pat: ['diamond', 'plus', 'scallop'], thr: '#1f3e6e', acc: '#ff5d8f' },
    { name: 'Tearoom', mat: '#8a5a52', fab: ['#f4b6a6', '#c9dca8', '#f6dfa0'], pat: ['scallop', 'sprig', 'plaid'], thr: '#6a1f2a', acc: '#12a594' },
    { name: 'Larkspur', mat: '#5d5aa0', fab: ['#a9a6f0', '#f0b6d8', '#bfe6cf'], pat: ['leaf', 'dots', 'zigzag'], thr: '#2a1f6a', acc: '#ffb300' },
    { name: 'Saltmarsh', mat: '#5a7f72', fab: ['#9ccfbf', '#e9d6a4', '#c7b6dc'], pat: ['zigzag', 'plus', 'checks'], thr: '#134a44', acc: '#ff6b4a' },
    { name: 'Ember', mat: '#8a4a34', fab: ['#f28a5c', '#f6cf6a', '#d9a0b4'], pat: ['diamond', 'gingham', 'leaf'], thr: '#5a1a0a', acc: '#18b5d0' },
    { name: 'Willow', mat: '#6a8a56', fab: ['#c4dc98', '#f4e2a2', '#a8d0d8'], pat: ['leaf', 'stripes', 'plus'], thr: '#23401c', acc: '#ff5a7a' },
    { name: 'Tidepool', mat: '#2f7a8a', fab: ['#7fd6d8', '#f6b89a', '#f4e6a0'], pat: ['scallop', 'dots', 'diamond'], thr: '#0f3a5a', acc: '#ff7a00' },
    { name: 'Mulberry', mat: '#7a3f6a', fab: ['#e0a0cc', '#f4cf8a', '#a8c8ee'], pat: ['plus', 'zigzag', 'sprig'], thr: '#45113f', acc: '#2ac08a' },
    { name: 'Pebble', mat: '#77716a', fab: ['#e6b99a', '#a9c6d6', '#d6d08e'], pat: ['plaid', 'scallop', 'dots'], thr: '#3a2f2a', acc: '#ff4f6a' },
    { name: 'Clementine', mat: '#b56a2a', fab: ['#fbb05a', '#f6e08a', '#9fd8c0'], pat: ['dots', 'leaf', 'diamond'], thr: '#6a2a08', acc: '#2a8fe0' },
    { name: 'Thistle', mat: '#6a5a8a', fab: ['#c8b0e8', '#a8d8b0', '#f6c0b0'], pat: ['zigzag', 'plaid', 'scallop'], thr: '#3a1f5e', acc: '#ffc21a' },
    { name: 'Gooseberry', mat: '#5f8a3a', fab: ['#cfe08a', '#f4b8c8', '#f6e6a8'], pat: ['plus', 'checks', 'leaf'], thr: '#2a4a10', acc: '#ff5a3c' },
    { name: 'Kiln', mat: '#9a5a44', fab: ['#eea888', '#e8d49a', '#a8c8b8'], pat: ['diamond', 'stripes', 'plus'], thr: '#5e2212', acc: '#1aa8a0' },
    { name: 'Skylark', mat: '#4f84b0', fab: ['#a6d2f6', '#f8dc9a', '#f4aeb8'], pat: ['scallop', 'leaf', 'gingham'], thr: '#1a3f7a', acc: '#ff8f1a' },
    { name: 'Fernery', mat: '#3f7a5a', fab: ['#98d6a8', '#e6e6a0', '#e8b0d0'], pat: ['leaf', 'zigzag', 'dots'], thr: '#0f4a2a', acc: '#ff4f8a' },
    { name: 'Sloe', mat: '#4a4a7a', fab: ['#a0a6e6', '#d8b0e0', '#f4d8a0'], pat: ['plaid', 'plus', 'scallop'], thr: '#1f1f55', acc: '#ff9a2a' },
    { name: 'Harvest', mat: '#a87a2a', fab: ['#f6c85a', '#ee9a6a', '#c8d890'], pat: ['gingham', 'diamond', 'zigzag'], thr: '#5a3208', acc: '#2a9ad8' }];
  COLL.forEach((c, i) => { c.id = i; });
  const collOf = n => COLL[Math.floor((Math.max(1, n) - 1) / 10) % COLL.length];
  const MUSLIN = '#f7efdd';
  // The two dyes of a bundle: the pair, out of four, that stands furthest from its thread.
  const DYE_SET = ['#e8274b', '#0e9fb5', '#f08a00', '#7a4fd6'];
  function dyesOf(coll) { if (!coll.dyes) { const t = rgb(coll.thr), d = h => { const a = rgb(h); return Math.hypot(a[0] - t[0], a[1] - t[1], a[2] - t[2]); }, o = DYE_SET.slice().sort((a, b) => d(b) - d(a)); coll.dyes = [coll.thr, o[0], o[1]]; } return coll.dyes; }

  // ---------- saving ----------
  const KEY = 'needlewend.save.v1', BAK = KEY + '.bak', BAD = KEY + '.bad';
  function defSave() { return { v: 1, done: 0, snd: true, vib: true, daily: { last: 0, count: 0 }, seal: '', prog: null, owed: 0 }; }
  function cInt(v, a, b, d) { v = Math.floor(+v); return isFinite(v) ? Math.max(a, Math.min(b, v)) : d; }
  // Copies what is usable out of a stored save, field by field, so a partly broken save keeps what it can.
  function sanitize(o) {
    if (!o || typeof o !== 'object' || Array.isArray(o)) return null; const s = defSave();
    s.done = cInt(o.done, 0, 999999, 0);
    if (typeof o.snd === 'boolean') s.snd = o.snd; if (typeof o.vib === 'boolean') s.vib = o.vib;
    if (o.daily && typeof o.daily === 'object') { s.daily.last = cInt(o.daily.last, 0, 99991231, 0); s.daily.count = cInt(o.daily.count, 0, 99999, 0); }
    if (typeof o.seal === 'string') s.seal = o.seal.slice(0, s.done).replace(/[^0-3]/g, '0');     // one digit per quilt: 1 no hints, 2 no unpicking
    s.owed = cInt(o.owed, 0, s.done, 0); if (s.owed % 10) s.owed = 0;                             // a ten-quilt ceremony earned but not yet seen
    const p = o.prog;                                                                              // the line being sewn; checked against the quilt when it is picked up again
    if (p && typeof p === 'object' && (p.m === 'l' || p.m === 'd') && Array.isArray(p.p) && p.p.length && p.p.length <= 200) s.prog = { m: p.m, n: cInt(p.n, 0, 99991231, 0), p: p.p.map(v => cInt(v, 0, 999, 0)), h: cInt(p.h, 0, 9999, 0), u: cInt(p.u, 0, 9999, 0) };
    return s;
  }
  let saveNote = '';
  function loadSave() {
    let raw = null, s = null; try { raw = localStorage.getItem(KEY); } catch (e) { }
    if (raw != null) {
      try { s = sanitize(JSON.parse(raw)); } catch (e) { }
      if (s) { try { localStorage.setItem(BAK, raw); } catch (e) { } }
      else { try { localStorage.setItem(BAD, raw); } catch (e) { } saveNote = 'damaged'; }   // the unreadable save is kept aside, not thrown away
    }
    if (!s) { try { const b = localStorage.getItem(BAK); if (b != null) { s = sanitize(JSON.parse(b)); if (s && saveNote) saveNote = 'restored'; } } catch (e) { } }
    return s || defSave();
  }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { } }
  let S = loadSave();
  const today = () => R.ymdOf(new Date());
  const dayBefore = ymd => R.ymdOf(new Date(Math.floor(ymd / 10000), Math.floor(ymd / 100) % 100 - 1, ymd % 100 - 1));
  const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const dateText = ymd => (ymd % 100) + ' ' + MONTHS[(Math.floor(ymd / 100) % 100) - 1];
  const sealOf = n => +(S.seal[n - 1] || 0);

  // ---------- sound and buzz ----------
  let AC = null, master = null, noiseBuf = null, keySemi = 0, bright = 7;
  function audio() {
    if (AC) { if (AC.state !== 'running') AC.resume().catch(() => { }); return; }
    try {
      AC = new (window.AudioContext || window.webkitAudioContext)(); master = AC.createGain(); master.gain.value = S.snd ? .9 : 0;
      const comp = AC.createDynamicsCompressor(); comp.threshold.value = -12; comp.ratio.value = 4; master.connect(comp); comp.connect(AC.destination);
      noiseBuf = AC.createBuffer(1, AC.sampleRate * .6, AC.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    } catch (e) { AC = null; }
  }
  const SCALE = [0, 2, 4, 7, 9], ROOT = 165;
  // Short lines climb one note a stitch; long ones climb slowly with a little up-and-down figure, so no note is struck twice running.
  function noteFreq(k, total) {
    const fig = [[0, 2, 1, 3], [0, 1, 3, 2], [1, 3, 2, 0], [0, 3, 1, 2]][((k - 1) >> 2) % 4];                    // the figure changes every four stitches, so a long line does not tick like a clock
    const i = total <= 13 ? k - 1 : Math.round((k - 1) * 9 / (total - 1)) + fig[(k - 1) % 4];
    let f = ROOT * Math.pow(2, (keySemi + 12 * Math.floor(i / 5) + SCALE[i % 5]) / 12); while (f > 1400) f /= 2; return f;
  }
  function pluck(f, vol, when, dur) {
    if (!AC || !S.snd) return; const t = AC.currentTime + (when || 0); dur = dur || .55; vol *= 1 - .35 * clamp((f - 600) / 800);
    const g = AC.createGain(), lp = AC.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.setValueAtTime(Math.min(9000, f * bright), t); lp.frequency.exponentialRampToValueAtTime(Math.max(500, f * 1.6), t + dur * .7);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .005); g.gain.exponentialRampToValueAtTime(.0008, t + dur);
    for (const [m, a, ty] of [[1, 1, 'triangle'], [2, .32, 'sine'], [3.01, .1, 'sine']]) { const o = AC.createOscillator(), og = AC.createGain(); o.type = ty; o.frequency.value = f * m; og.gain.value = a; o.connect(og); og.connect(lp); o.start(t); o.stop(t + dur + .05); }
    lp.connect(g); g.connect(master);
  }
  function bell(f, vol, when, dur) {
    if (!AC || !S.snd) return; const t = AC.currentTime + (when || 0); dur = dur || 1.5;
    for (const [m, a, d] of [[1, 1, 1], [2.76, .22, .45], [5.4, .08, .25]]) { const o = AC.createOscillator(), g = AC.createGain(); o.type = 'sine'; o.frequency.value = f * m; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol * a, t + .006); g.gain.exponentialRampToValueAtTime(.0006, t + dur * d); o.connect(g); g.connect(master); o.start(t); o.stop(t + dur * d + .05); }
  }
  function noise(vol, when, dur, lo, hi, swell) {
    if (!AC || !S.snd) return; const t = AC.currentTime + (when || 0), src = AC.createBufferSource(), g = AC.createGain(), f = AC.createBiquadFilter(), f2 = AC.createBiquadFilter();
    src.buffer = noiseBuf; src.loop = true; f.type = 'highpass'; f.frequency.value = lo; f2.type = 'lowpass'; f2.frequency.value = hi || 12000;
    if (swell) { g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(vol, t + dur * .45); g.gain.linearRampToValueAtTime(.0001, t + dur); } else { g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + dur); }
    src.connect(f); f.connect(f2); f2.connect(g); g.connect(master); src.start(t); src.stop(t + dur + .02);
  }
  const key = s => Math.pow(2, (keySemi + s) / 12);
  function thud(f0, f1, vol, dur, when) {                           // a soft knock with an octave on top, so small speakers still give it
    if (!AC || !S.snd) return; const t = AC.currentTime + (when || 0);
    for (const [m, a, ty] of [[1, 1, 'sine'], [2, .45, 'triangle']]) { const o = AC.createOscillator(), g = AC.createGain(); o.type = ty; o.frequency.setValueAtTime(f0 * m, t); o.frequency.exponentialRampToValueAtTime(f1 * m, t + dur * .8); g.gain.setValueAtTime(vol * a, t); g.gain.exponentialRampToValueAtTime(.001, t + dur); o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + .02); }
  }
  const sfx = {
    // scale: one over the root of the number of stitches sewn at once, so a long run is no louder than a short one
    stitch(k, total, when, scale) { const f = noteFreq(k, total) * Math.pow(2, (Math.random() - .5) / 100), v = .2 * (scale || 1) * (.82 + Math.random() * .3); pluck(f, v, when); if (k % 5 === 0) pluck(f / 2, v * .45, when, .7); noise(.035 * (scale || 1), when, .03, 2500); },
    unpick() { noise(.07, 0, .05, 1800, 5200); thud(520, 380, .06, .06); },                                    // a little rip
    deny() { thud(208, 150, .2, .11); noise(.06, 0, .03, 1200, 2500); },
    snip() { noise(.1, 0, .035, 3800); noise(.12, .07, .045, 3000); },
    soft() { pluck(330 * key(0), .08, 0, .3); pluck(440 * key(0), .08, .09, .4); },
    win(n, dur) { const m = Math.min(n, 13), k = Math.min(n, 10); for (let i = 0; i < k; i++) pluck(noteFreq(1 + Math.round(i * (m - 1) / Math.max(1, k - 1)), m), .11, i * dur / k, .4); pluck(110 * key(0), .22, dur, 1.2); noise(.05, dur - .1, .9, 500, 3500, true);[0, 4, 7, 12].forEach((s, i) => bell(440 * key(s), .15, dur + .05 + i * .07, 1.6)); bell(880 * key(4), .09, dur + .38, 2); },
    stamp(i) { pluck(440 * key([0, 4, 7][i]), .13, 0, .35); noise(.06, 0, .04, 900, 3000); },
    fete() { [0, 4, 7, 12, 16, 19, 24].forEach((s, i) => bell(330 * key(s), .14, i * .09, 1.8)); [0, 7, 16].forEach(s => bell(660 * key(s), .09, .8, 2.4)); pluck(110 * key(0), .2, 0, 1.4); },
    dive() { pluck(392 * key(0), .1, 0, .16); pluck(196 * key(0), .1, .05, .22); noise(.05, .02, .12, 300, 1200, true); pluck(587 * key(0), .12, .17, .35); },   // down one buttonhole and up the other
    dye(k) { noise(.09, 0, .2, 250, 1300, true); bell((k === 1 ? 523 : 698) * key(0), .1, .04, .9); pluck((k === 1 ? 262 : 349) * key(0), .1, .02, .4); },                      // a plop into the pot
    zip() { for (let i = 0; i < 11; i++) noise(.05 + i * .004, i * .026, .018, 1400 + i * 420, 4000 + i * 700); thud(300, 520, .05, .3); },                                     // a zip run open
    tap() { thud(760, 520, .07, .05); noise(.035, 0, .015, 2500, 7000); }                                     // a thimble tap, for buttons
  };
  function buzz(p) { if (S.vib && navigator.vibrate && (!G || G.mode !== 'demo') && (!navigator.userActivation || navigator.userActivation.hasBeenActive)) { try { navigator.vibrate(p); } catch (e) { } } }

  // ---------- drawing fabric ----------
  function drawPattern(c, pat, base, x, y, w, h) {
    const u = w, hi = rgba(lite(base, .7), .5), lo = rgba(dark(base, .25), .28);
    if (pat === 'dots') { c.fillStyle = hi; const sp = u * .25; for (let j = -1, yy = y; yy < y + h + sp; yy += sp * .87, j++) for (let xx = x + (j & 1 ? sp / 2 : 0); xx < x + w + sp; xx += sp) { c.beginPath(); c.arc(xx, yy, u * .052, 0, TAU); c.fill(); } }
    else if (pat === 'gingham') { c.fillStyle = rgba('#ffffff', .24); const sp = u * .25, bw = sp * .5; for (let xx = x + sp * .2; xx < x + w; xx += sp) c.fillRect(xx, y, bw, h); for (let yy = y + sp * .2; yy < y + h; yy += sp) c.fillRect(x, yy, w, bw); }
    else if (pat === 'stripes') { c.strokeStyle = hi; c.lineWidth = u * .075; const sp = u * .22; for (let k = -h; k < w + h; k += sp) { c.beginPath(); c.moveTo(x + k, y + h); c.lineTo(x + k + h, y); c.stroke(); } c.strokeStyle = lo; c.lineWidth = u * .018; for (let k = -h + sp / 2; k < w + h; k += sp) { c.beginPath(); c.moveTo(x + k, y + h); c.lineTo(x + k + h, y); c.stroke(); } }
    else if (pat === 'checks') { c.save(); c.translate(x + w / 2, y + h / 2); c.rotate(PI / 4); c.fillStyle = rgba('#ffffff', .3); const q = u * .17, n = Math.ceil(w / q) + 2; for (let j = -n; j <= n; j++) for (let i = -n; i <= n; i++) if ((i + j) & 1) c.fillRect(i * q, j * q, q, q); c.restore(); }
    else if (pat === 'zigzag') { c.lineJoin = 'miter'; const sp = u * .2, a = u * .07; for (let k = 0, yy = y + sp * .5; yy < y + h + sp; yy += sp, k++) { c.strokeStyle = k & 1 ? lo : hi; c.lineWidth = u * (k & 1 ? .022 : .05); c.beginPath(); for (let i = 0, xx = x - a; xx < x + w + a * 2; xx += a * 1.6, i++) c.lineTo(xx, yy + (i & 1 ? a : -a)); c.stroke(); } }
    else if (pat === 'plaid') { const sp = u * .3; for (let k = x + sp * .3; k < x + w; k += sp) { c.fillStyle = rgba('#ffffff', .26); c.fillRect(k, y, u * .09, h); c.fillStyle = lo; c.fillRect(k + u * .13, y, u * .018, h); } for (let k = y + sp * .3; k < y + h; k += sp) { c.fillStyle = rgba('#ffffff', .26); c.fillRect(x, k, w, u * .09); c.fillStyle = lo; c.fillRect(x, k + u * .13, w, u * .018); } }
    else if (pat === 'scallop') { c.strokeStyle = hi; c.lineWidth = u * .04; const r = u * .11; for (let j = 0, yy = y + r; yy < y + h + r * 2; yy += r * 1.25, j++) for (let xx = x + (j & 1 ? r : 0); xx < x + w + r * 2; xx += r * 2) { c.beginPath(); c.arc(xx, yy, r, PI, TAU); c.stroke(); } }
    else if (pat === 'leaf') { const sp = u * .27; for (let j = 0, yy = y + sp * .4; yy < y + h + sp; yy += sp * .85, j++) for (let i = 0, xx = x + (j & 1 ? sp * .7 : sp * .2); xx < x + w + sp; xx += sp, i++) { c.save(); c.translate(xx, yy); c.rotate((i + j) & 1 ? .7 : -.7); c.fillStyle = hi; c.beginPath(); c.ellipse(0, 0, u * .075, u * .034, 0, 0, TAU); c.fill(); c.strokeStyle = lo; c.lineWidth = u * .012; c.beginPath(); c.moveTo(-u * .075, 0); c.lineTo(u * .075, 0); c.stroke(); c.restore(); } }
    else if (pat === 'plus') { c.strokeStyle = hi; c.lineWidth = u * .034; c.lineCap = 'round'; const sp = u * .21, a = u * .042; c.beginPath(); for (let j = 0, yy = y + sp * .5; yy < y + h + sp; yy += sp, j++) for (let xx = x + (j & 1 ? sp : sp * .5); xx < x + w + sp; xx += sp) { c.moveTo(xx - a, yy); c.lineTo(xx + a, yy); c.moveTo(xx, yy - a); c.lineTo(xx, yy + a); } c.stroke(); }
    else if (pat === 'diamond') { const sp = u * .26, a = sp * .34; for (let j = 0, yy = y + sp * .3; yy < y + h + sp; yy += sp * .5, j++) for (let xx = x + (j & 1 ? sp * .5 : 0); xx < x + w + sp; xx += sp) { c.beginPath(); c.moveTo(xx, yy - a); c.lineTo(xx + a * .7, yy); c.lineTo(xx, yy + a); c.lineTo(xx - a * .7, yy); c.closePath(); c.fillStyle = j & 2 ? rgba('#ffffff', .3) : lo; c.fill(); } }
    else if (pat === 'sprig') {
      const sp = u * .34; for (let j = 0, yy = y + sp * .45; yy < y + h + sp; yy += sp * .8, j++) for (let xx = x + (j & 1 ? sp * .75 : sp * .25); xx < x + w + sp; xx += sp) {
        c.fillStyle = hi; for (let k = 0; k < 5; k++) { const a = k * TAU / 5 - PI / 2; c.beginPath(); c.arc(xx + Math.cos(a) * u * .05, yy + Math.sin(a) * u * .05, u * .038, 0, TAU); c.fill(); }
        c.fillStyle = lo; c.beginPath(); c.arc(xx, yy, u * .026, 0, TAU); c.fill();
      }
    }
  }
  // One patch, drawn once per size and reused: a little cushion with a side, a printed top, light from the upper left and a sewn seam.
  function makeTile(px, base, pat, o) {
    o = o || {}; const cv = document.createElement('canvas'); cv.width = cv.height = px; const c = cv.getContext('2d');
    const g = px * .035, lip = px * .06, bw = px - 2 * g, bh = bw - lip, r = bw * .2;
    rr(c, g, g + lip, bw, bh, r); c.fillStyle = dark(base, o.muslin ? .3 : .42); c.fill();
    rr(c, g, g, bw, bh, r); c.fillStyle = base; c.fill(); c.save(); c.clip();
    if (pat) drawPattern(c, pat, base, g, g, bw, bh);
    c.globalAlpha = o.muslin ? .07 : .045; c.strokeStyle = '#3a2a20'; c.lineWidth = 1; const wv = Math.max(2.5, px / 30);
    c.beginPath(); for (let yy = g; yy < g + bh; yy += wv) { c.moveTo(g, yy + .5); c.lineTo(g + bw, yy + .5); } for (let xx = g; xx < g + bw; xx += wv) { c.moveTo(xx + .5, g); c.lineTo(xx + .5, g + bh); } c.stroke(); c.globalAlpha = 1;
    if (o.rib) {                                                     // corduroy: raised ribs, up-down (1) or across (2)
      const n = 6, st = (o.rib === 1 ? bw : bh) / n; for (let k = 0; k < n; k++) { const a = (o.rib === 1 ? g : g) + k * st;
        c.fillStyle = o.muslin ? 'rgba(120,92,58,.34)' : rgba(dark(base, .5), .34); if (o.rib === 1) c.fillRect(a + st * .62, g, st * .38, bh); else c.fillRect(g, a + st * .62, bw, st * .38);
        c.fillStyle = 'rgba(255,255,255,.42)'; if (o.rib === 1) c.fillRect(a + st * .06, g, st * .2, bh); else c.fillRect(g, a + st * .06, bw, st * .2); }
    }
    if (o.cross) {                                                   // two ribbons woven across: this patch is sewn in both directions
      const m = o.mat, rw = bw * .32, cx = g + bw / 2, cy = g + bh / 2, lw = Math.max(1.2, px * .02), edge = rgba(dark(m, .45), .85);
      c.fillStyle = rgba(dark(m, .12), .62); c.fillRect(g, cy - rw / 2, bw, rw);
      c.strokeStyle = edge; c.lineWidth = lw; c.beginPath(); for (const s of [-1, 1]) { c.moveTo(g, cy + s * rw / 2); c.lineTo(g + bw, cy + s * rw / 2); } c.stroke();
      c.fillStyle = 'rgba(25,10,20,.3)'; c.fillRect(cx - rw / 2 - px * .035, cy - rw / 2, rw + px * .07, rw);        // the shadow where one ribbon passes over the other
      c.fillStyle = rgba(lite(m, .16), .78); c.fillRect(cx - rw / 2, g, rw, bh);
      c.beginPath(); for (const s of [-1, 1]) { c.moveTo(cx + s * rw / 2, g); c.lineTo(cx + s * rw / 2, g + bh); } c.stroke();
      c.strokeStyle = 'rgba(255,255,255,.4)'; c.lineWidth = lw * .8; c.setLineDash([px * .04, px * .04]); c.beginPath(); c.moveTo(cx, g); c.lineTo(cx, g + bh); c.moveTo(g, cy); c.lineTo(cx - rw / 2, cy); c.moveTo(cx + rw / 2, cy); c.lineTo(g + bw, cy); c.stroke(); c.setLineDash([]);
      c.fillStyle = rgba(dark(m, .5), .9); const nt = px * .075;                                               // a notch at each edge where a ribbon runs off
      for (const [ax, ay, dx, dy] of [[g, cy, 1, 0], [g + bw, cy, -1, 0], [cx, g, 0, 1], [cx, g + bh, 0, -1]]) { c.beginPath(); c.moveTo(ax + dy * nt, ay + dx * nt); c.lineTo(ax + dx * nt, ay + dy * nt); c.lineTo(ax - dy * nt, ay - dx * nt); c.closePath(); c.fill(); }
    }
    const lg = c.createLinearGradient(g, g, g + bw * .75, g + bh); lg.addColorStop(0, 'rgba(255,255,255,.24)'); lg.addColorStop(.45, 'rgba(255,255,255,0)'); lg.addColorStop(1, 'rgba(50,25,35,.2)'); c.fillStyle = lg; c.fillRect(0, 0, px, px);
    if (!o.muslin) { const rg = c.createRadialGradient(px * .4, px * .34, 0, px * .4, px * .34, px * .55); rg.addColorStop(0, 'rgba(255,255,255,.15)'); rg.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = rg; c.fillRect(0, 0, px, px); }
    c.restore();
    rr(c, g + 1, g + 1, bw - 2, bh - 2, r); c.strokeStyle = 'rgba(255,255,255,.55)'; c.lineWidth = Math.max(1, px * .016); c.stroke();
    rr(c, g, g, bw, bh, r); c.strokeStyle = rgba(dark(base, .55), o.muslin ? .4 : .5); c.lineWidth = Math.max(1, px * .012); c.stroke();
    if (!o.cross && !o.rib) {
      const ins = bw * .09; c.setLineDash([px * .062, px * .05]); c.lineCap = 'round'; c.lineWidth = Math.max(1.2, px * .022);
      rr(c, g + ins, g + ins + px * .012, bw - 2 * ins, bh - 2 * ins, r * .6); c.strokeStyle = o.muslin ? 'rgba(255,255,255,.7)' : rgba(dark(base, .5), .3); c.stroke();
      rr(c, g + ins, g + ins, bw - 2 * ins, bh - 2 * ins, r * .6); c.strokeStyle = o.muslin ? 'rgba(160,138,100,.75)' : 'rgba(255,255,255,.88)'; c.stroke(); c.setLineDash([]);
    }
    if (o.muslin && !o.cross && !o.bare && !o.rib) { c.fillStyle = 'rgba(96,130,165,.34)'; c.beginPath(); c.arc(px / 2, g + bh / 2, Math.max(1.3, px * .028), 0, TAU); c.fill(); }   // a tailor's-chalk dot: still to sew
    return cv;
  }
  const spriteCache = new Map();
  function sprite(coll, kind, px, cross, bare, rib) {                // kind: 'm' muslin, or 0..2 a print of the collection
    const k = coll.id + '|' + kind + '|' + px + '|' + (cross ? 1 : 0) + (bare ? 1 : 0) + (rib || 0); let s = spriteCache.get(k);
    if (!s) { if (spriteCache.size > 140) spriteCache.clear(); s = kind === 'm' ? makeTile(px, MUSLIN, '', { muslin: true, cross, bare, rib, mat: coll.mat }) : makeTile(px, coll.fab[kind], rib ? '' : coll.pat[kind], { cross, rib, mat: coll.mat }); spriteCache.set(k, s); }
    return s;
  }
  let puckerSpr = null;
  function pucker() { if (!puckerSpr) { puckerSpr = document.createElement('canvas'); puckerSpr.width = puckerSpr.height = 64; const c = puckerSpr.getContext('2d'), g = c.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(45,18,32,.3)'); g.addColorStop(.5, 'rgba(45,18,32,.1)'); g.addColorStop(1, 'rgba(45,18,32,0)'); c.fillStyle = g; c.fillRect(0, 0, 64, 64); } return puckerSpr; }
  const urlCache = new Map();
  function spriteURL(coll, kind) { const k = coll.id + '|' + kind; if (!urlCache.has(k)) urlCache.set(k, sprite(coll, kind, 120, false, true).toDataURL()); return urlCache.get(k); }

  // ---------- markers (drawn on the board and reused for the small pictures) ----------
  function mKnot(c, x, y, s, col) {
    c.save(); c.translate(x, y); c.lineCap = 'round';
    c.strokeStyle = dark(col, .3); c.lineWidth = s * .075; c.beginPath(); c.moveTo(-s * .05, s * .05); c.quadraticCurveTo(-s * .24, s * .1, -s * .27, s * .27); c.moveTo(s * .05, s * .06); c.quadraticCurveTo(s * .16, s * .2, s * .1, s * .31); c.stroke();
    c.fillStyle = 'rgba(30,15,25,.3)'; c.beginPath(); c.arc(s * .015, s * .04, s * .15, 0, TAU); c.fill();
    const g = c.createRadialGradient(-s * .05, -s * .06, s * .01, 0, 0, s * .16); g.addColorStop(0, lite(col, .5)); g.addColorStop(.6, col); g.addColorStop(1, dark(col, .4));
    c.fillStyle = g; c.beginPath(); c.arc(0, 0, s * .15, 0, TAU); c.fill();
    c.strokeStyle = rgba(lite(col, .7), .8); c.lineWidth = s * .028; c.beginPath(); for (let a = 0; a < 9; a += .25) { const r = s * (.018 + a * .011); c.lineTo(Math.cos(a) * r, Math.sin(a) * r); } c.stroke();
    c.restore();
  }
  function mButton(c, x, y, s, sewn, col) {
    c.save(); c.translate(x, y); const r = s * .25;
    c.fillStyle = 'rgba(30,15,25,.32)'; c.beginPath(); c.arc(s * .02, s * .05, r, 0, TAU); c.fill();
    let g = c.createLinearGradient(-r, -r, r, r); g.addColorStop(0, '#c98d52'); g.addColorStop(1, '#7c4a23'); c.fillStyle = g; c.beginPath(); c.arc(0, 0, r, 0, TAU); c.fill();
    g = c.createLinearGradient(-r, -r, r, r); g.addColorStop(0, '#8f5a2c'); g.addColorStop(1, '#c08650'); c.fillStyle = g; c.beginPath(); c.arc(0, 0, r * .72, 0, TAU); c.fill();
    c.strokeStyle = 'rgba(255,235,200,.5)'; c.lineWidth = s * .018; c.beginPath(); c.arc(0, 0, r * .93, PI * .95, PI * 1.6); c.stroke();
    const h = r * .27;
    if (sewn) { c.strokeStyle = col; c.lineWidth = s * .055; c.lineCap = 'round'; c.beginPath(); c.moveTo(-h, -h); c.lineTo(h, h); c.moveTo(h, -h); c.lineTo(-h, h); c.stroke(); }
    c.fillStyle = sewn ? dark(col, .3) : '#3d2110'; for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { c.beginPath(); c.arc(a * h, b * h, r * .12, 0, TAU); c.fill(); }
    c.restore();
  }
  function mChev(c, x, y, s, dir, a, halo) {
    c.save(); c.translate(x, y); c.rotate([-PI / 2, 0, PI / 2, PI][dir]); c.lineCap = 'round'; c.lineJoin = 'round';
    for (let k = 0; k < 3; k++) {
      const ox = (k - 1) * s * .15 - s * .01, hh = s * .13, ww = s * .09;
      c.strokeStyle = `rgba(255,255,255,${(halo ? .85 : .5) * a})`; c.lineWidth = s * (halo ? .1 : .085); c.beginPath(); c.moveTo(ox - ww, -hh); c.lineTo(ox + ww, 0); c.lineTo(ox - ww, hh); c.stroke();
      c.strokeStyle = `rgba(58,36,52,${(.5 + k * .2) * a})`; c.lineWidth = s * .052; c.beginPath(); c.moveTo(ox - ww, -hh); c.lineTo(ox + ww, 0); c.lineTo(ox - ww, hh); c.stroke();
    }
    c.restore();
  }
  function mPin(c, x, y, s, num, done) {                             // a dressmaker's pin: steel shaft, glass head, its number on the head
    c.save(); c.translate(x, y); const r = s * .2;
    c.strokeStyle = 'rgba(30,15,25,.3)'; c.lineWidth = s * .04; c.lineCap = 'round'; c.beginPath(); c.moveTo(s * .04, s * .06); c.lineTo(s * .33, s * .36); c.stroke();
    c.strokeStyle = '#eef1f5'; c.lineWidth = s * .04; c.beginPath(); c.moveTo(0, 0); c.lineTo(s * .3, s * .31); c.stroke(); c.strokeStyle = 'rgba(80,88,104,.8)'; c.lineWidth = s * .012; c.beginPath(); c.moveTo(s * .01, s * .025); c.lineTo(s * .3, s * .325); c.stroke();
    c.fillStyle = 'rgba(30,15,25,.3)'; c.beginPath(); c.arc(s * .02, s * .045, r, 0, TAU); c.fill();
    const g = c.createRadialGradient(-r * .35, -r * .4, r * .05, 0, 0, r); if (done) { g.addColorStop(0, '#ffffff'); g.addColorStop(1, '#cfd6cf'); } else { g.addColorStop(0, '#ff9b8a'); g.addColorStop(.5, '#d83a4b'); g.addColorStop(1, '#8e1730'); }
    c.fillStyle = g; c.beginPath(); c.arc(0, 0, r, 0, TAU); c.fill();
    if (done) { c.strokeStyle = '#3b2b3a'; c.lineWidth = s * .03; c.beginPath(); c.arc(0, 0, r - s * .015, 0, TAU); c.stroke(); }
    c.fillStyle = done ? '#3b2b3a' : '#fff'; c.font = `800 ${Math.round(s * .25)}px ${SANS}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(String(num), 0, s * .012);
    if (!done) { c.fillStyle = 'rgba(255,255,255,.55)'; c.beginPath(); c.ellipse(-r * .4, -r * .5, r * .22, r * .13, -.6, 0, TAU); c.fill(); }
    c.restore();
  }
  function mSeg(c, x, y, s, n) {                                     // on a crossover: two halves of a tab, filled as each pass is sewn
    const w = s * .26, h = s * .115, x0 = x + s * .37 - w, y0 = y - s * .4;
    rr(c, x0, y0 + s * .02, w, h, h / 2); c.fillStyle = 'rgba(25,10,20,.3)'; c.fill();
    rr(c, x0, y0, w, h, h / 2); c.fillStyle = '#fff8ea'; c.fill(); c.save(); c.clip(); c.fillStyle = '#3b2b3a'; if (n > 0) c.fillRect(x0, y0, w * (n > 1 ? 1 : .5), h); c.restore();
    rr(c, x0, y0, w, h, h / 2); c.strokeStyle = '#3b2b3a'; c.lineWidth = Math.max(1.2, s * .022); c.stroke(); c.beginPath(); c.moveTo(x0 + w / 2, y0); c.lineTo(x0 + w / 2, y0 + h); c.strokeStyle = n > 1 ? '#fff8ea' : '#3b2b3a'; c.stroke();
  }
  function mWall(c, x, y, s, upright, acc) {                         // piping in the gutter between two patches, in the bundle's one loud colour: the thread cannot cross it
    acc = acc || '#ff5a3c'; const len = s * .86, th = Math.max(7, s * .15); c.save(); c.translate(x, y); if (upright) c.rotate(PI / 2);
    rr(c, -len / 2, -th / 2 + Math.max(2, s * .05), len, th, th / 2); c.fillStyle = 'rgba(25,10,20,.42)'; c.fill();
    const g = c.createLinearGradient(0, -th / 2, 0, th / 2); g.addColorStop(0, lite(acc, .45)); g.addColorStop(.5, acc); g.addColorStop(1, dark(acc, .4));
    rr(c, -len / 2, -th / 2, len, th, th / 2); c.fillStyle = g; c.fill(); c.save(); c.clip(); c.strokeStyle = 'rgba(255,255,255,.75)'; c.lineWidth = Math.max(1.3, th * .22); c.beginPath(); for (let k = -len / 2 - th; k < len / 2 + th; k += th * .85) { c.moveTo(k, th / 2); c.lineTo(k + th * .7, -th / 2); } c.stroke(); c.restore();
    rr(c, -len / 2, -th / 2, len, th, th / 2); c.strokeStyle = 'rgba(40,20,30,.95)'; c.lineWidth = Math.max(1.6, s * .03); c.stroke();
    c.restore();
  }
  // Solid things standing on the quilt, lit from the upper left like the patches. v: 1 pincushion, 2 thimble, 3 spool, 4 tape measure.
  function mBlock(c, x, y, s, v, coll) {
    c.save(); c.translate(x, y); const r = s * .36; let g;
    c.fillStyle = 'rgba(25,10,20,.38)'; c.beginPath(); c.ellipse(s * .05, s * .11, r * 1.06, r * .98, 0, 0, TAU); c.fill();
    if (v === 1) {                                                   // a plump pincushion, gathered into segments, with three pins
      const col = coll.acc; g = c.createRadialGradient(-r * .35, -r * .4, r * .05, 0, 0, r * 1.05); g.addColorStop(0, lite(col, .5)); g.addColorStop(.55, col); g.addColorStop(1, dark(col, .5));
      c.fillStyle = g; c.beginPath(); c.arc(0, 0, r, 0, TAU); c.fill(); c.strokeStyle = rgba(dark(col, .6), .9); c.lineWidth = Math.max(1.4, s * .03); c.stroke();
      c.strokeStyle = rgba(dark(col, .55), .55); c.lineWidth = Math.max(1, s * .022); for (let i = 0; i < 6; i++) { const a = i * TAU / 6 + .3; c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(Math.cos(a + .25) * r * .6, Math.sin(a + .25) * r * .6, Math.cos(a) * r * .97, Math.sin(a) * r * .97); c.stroke(); }
      c.fillStyle = '#6f9a4e'; c.beginPath(); c.arc(0, 0, r * .16, 0, TAU); c.fill();
      for (const [px, py, hc] of [[-.42, -.3, '#fff8ea'], [.38, -.4, '#ffd34d'], [.3, .36, '#7fd0ff']]) { c.strokeStyle = '#e9edf2'; c.lineWidth = Math.max(1.2, s * .026); c.lineCap = 'round'; c.beginPath(); c.moveTo(px * r * .55, py * r * .55 + r * .1); c.lineTo(px * r, py * r); c.stroke(); c.fillStyle = 'rgba(25,10,20,.4)'; c.beginPath(); c.arc(px * r + s * .012, py * r + s * .02, s * .055, 0, TAU); c.fill(); c.fillStyle = hc; c.beginPath(); c.arc(px * r, py * r, s * .055, 0, TAU); c.fill(); c.strokeStyle = 'rgba(40,20,30,.7)'; c.lineWidth = 1; c.stroke(); }
    } else if (v === 2) {                                            // a steel thimble seen from above: rim, dimpled crown
      g = c.createLinearGradient(-r, -r, r, r); g.addColorStop(0, '#ffffff'); g.addColorStop(.5, '#b9c2cf'); g.addColorStop(1, '#6c7686'); c.fillStyle = g; c.beginPath(); c.arc(0, 0, r, 0, TAU); c.fill(); c.strokeStyle = 'rgba(40,36,56,.9)'; c.lineWidth = Math.max(1.4, s * .03); c.stroke();
      g = c.createRadialGradient(-r * .3, -r * .35, r * .05, -r * .05, -r * .08, r * .72); g.addColorStop(0, '#ffffff'); g.addColorStop(.6, '#cfd6e0'); g.addColorStop(1, '#8a94a4'); c.fillStyle = g; c.beginPath(); c.arc(-r * .05, -r * .08, r * .7, 0, TAU); c.fill(); c.strokeStyle = 'rgba(60,66,84,.6)'; c.lineWidth = Math.max(1, s * .018); c.stroke();
      c.fillStyle = 'rgba(70,78,98,.55)'; for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) { const dx = (i + (j & 1 ? .5 : 0)) * r * .26 - r * .05, dy = j * r * .24 - r * .08; if (Math.hypot(dx + r * .05, dy + r * .08) < r * .56) { c.beginPath(); c.arc(dx, dy, Math.max(.9, s * .022), 0, TAU); c.fill(); } }
    } else if (v === 3) {                                            // a spool standing on end: the wooden cap, thread showing round it
      const col = coll.fab[0]; g = c.createRadialGradient(-r * .3, -r * .3, r * .1, 0, 0, r); g.addColorStop(0, lite(col, .3)); g.addColorStop(1, dark(col, .35)); c.fillStyle = g; c.beginPath(); c.arc(0, 0, r, 0, TAU); c.fill(); c.strokeStyle = rgba(dark(col, .65), .9); c.lineWidth = Math.max(1.4, s * .03); c.stroke();
      c.strokeStyle = rgba(lite(col, .6), .7); c.lineWidth = Math.max(1, s * .016); for (let k = 0; k < 3; k++) { c.beginPath(); c.arc(0, 0, r * (.95 - k * .07), .3 + k, 2.2 + k); c.stroke(); }
      g = c.createLinearGradient(-r, -r, r, r); g.addColorStop(0, '#f6dcae'); g.addColorStop(1, '#a8743a'); c.fillStyle = 'rgba(25,10,20,.3)'; c.beginPath(); c.arc(s * .012, s * .03, r * .74, 0, TAU); c.fill(); c.fillStyle = g; c.beginPath(); c.arc(0, -s * .01, r * .74, 0, TAU); c.fill(); c.strokeStyle = 'rgba(90,55,25,.85)'; c.lineWidth = Math.max(1.2, s * .024); c.stroke();
      c.strokeStyle = 'rgba(120,78,36,.4)'; c.lineWidth = 1; for (const k of [.3, .5]) { c.beginPath(); c.arc(0, -s * .01, r * k, 0, TAU); c.stroke(); } c.fillStyle = '#4a2c14'; c.beginPath(); c.arc(0, -s * .01, r * .16, 0, TAU); c.fill();
    } else {                                                         // a rolled tape measure
      c.fillStyle = '#f2c230'; c.beginPath(); c.arc(0, 0, r, 0, TAU); c.fill(); g = c.createLinearGradient(-r, -r, r, r); g.addColorStop(0, 'rgba(255,255,255,.45)'); g.addColorStop(1, 'rgba(90,50,0,.35)'); c.fillStyle = g; c.fill(); c.strokeStyle = 'rgba(70,45,10,.9)'; c.lineWidth = Math.max(1.4, s * .03); c.stroke();
      c.strokeStyle = 'rgba(110,70,10,.75)'; c.lineWidth = Math.max(1, s * .02); c.beginPath(); for (let a = 0; a < TAU * 3.2; a += .2) { const q = r * (.16 + a * .037); c.lineTo(Math.cos(a) * q, Math.sin(a) * q); } c.stroke();
      c.strokeStyle = 'rgba(40,25,10,.85)'; c.lineWidth = Math.max(1, s * .018); c.beginPath(); for (let i = 0; i < 12; i++) { const a = i * TAU / 12, q0 = r * (i % 3 ? .86 : .78); c.moveTo(Math.cos(a) * q0, Math.sin(a) * q0); c.lineTo(Math.cos(a) * r * .96, Math.sin(a) * r * .96); } c.stroke();
      c.fillStyle = '#d83a4b'; c.beginPath(); c.arc(0, 0, r * .15, 0, TAU); c.fill();
    }
    c.fillStyle = 'rgba(255,255,255,.5)'; c.beginPath(); c.ellipse(-r * .42, -r * .52, r * .26, r * .13, -.7, 0, TAU); c.fill();
    c.restore();
  }
  const blockCache = new Map();
  function blockSprite(coll, v, px) { const k = coll.id + '|' + v + '|' + px; let b = blockCache.get(k); if (!b) { if (blockCache.size > 40) blockCache.clear(); b = document.createElement('canvas'); b.width = b.height = px; mBlock(b.getContext('2d'), px / 2, px * .47, px, v, coll); blockCache.set(k, b); } return b; }
  // A buttonhole: a slit bound in satin stitch. The two of a pair match; a second pair lies the other way, in ink.
  function mHole(c, x, y, s, pair, acc, sewn) {
    c.save(); c.translate(x, y); if (pair) c.rotate(PI / 2); const hw = s * .13, hh = s * .29, col = pair ? '#3b2b3a' : acc;
    rr(c, -hw - s * .012, -hh + s * .03, hw * 2 + s * .024, hh * 2, hw); c.fillStyle = 'rgba(25,10,20,.3)'; c.fill();
    rr(c, -hw, -hh, hw * 2, hh * 2, hw); c.fillStyle = col; c.fill(); c.strokeStyle = pair ? '#fff8ea' : 'rgba(40,20,30,.95)'; c.lineWidth = Math.max(1.5, s * .03); c.stroke();
    c.save(); c.clip(); c.strokeStyle = pair ? 'rgba(255,248,234,.5)' : 'rgba(255,255,255,.6)'; c.lineWidth = Math.max(1, s * .02); c.beginPath(); for (let k = -hh; k < hh; k += s * .055) { c.moveTo(-hw, k); c.lineTo(hw, k + s * .02); } c.stroke(); c.restore();
    rr(c, -hw * .36, -hh * .74, hw * .72, hh * 1.48, hw * .36); c.fillStyle = sewn ? '#1c1020' : '#2a1a2c'; c.fill();
    c.restore();
  }
  // Dye: colour 1 is marked with a drop, colour 2 with a diamond, so the two never rest on colour alone.
  function dyeSign(c, x, y, r, k) { c.beginPath(); if (k === 1) { c.moveTo(x, y - r * 1.15); c.bezierCurveTo(x + r * .3, y - r * .5, x + r * .95, y, x + r * .95, y + r * .35); c.arc(x, y + r * .35, r * .95, 0, PI); c.bezierCurveTo(x - r * .95, y, x - r * .3, y - r * .5, x, y - r * 1.15); } else { c.moveTo(x, y - r * 1.2); c.lineTo(x + r, y); c.lineTo(x, y + r * 1.2); c.lineTo(x - r, y); } c.closePath(); }
  function mPot(c, x, y, s, k, col, used) {
    c.save(); c.translate(x, y); const r = s * .3;
    c.fillStyle = 'rgba(25,10,20,.36)'; c.beginPath(); c.arc(s * .025, s * .06, r, 0, TAU); c.fill();
    let g = c.createLinearGradient(-r, -r, r, r); g.addColorStop(0, '#ffffff'); g.addColorStop(1, '#b9ad9a'); c.fillStyle = g; c.beginPath(); c.arc(0, 0, r, 0, TAU); c.fill(); c.strokeStyle = 'rgba(40,20,30,.95)'; c.lineWidth = Math.max(1.5, s * .03); c.stroke();
    g = c.createRadialGradient(-r * .25, -r * .3, r * .05, 0, 0, r * .78); g.addColorStop(0, lite(col, .35)); g.addColorStop(.7, col); g.addColorStop(1, dark(col, .35)); c.fillStyle = g; c.beginPath(); c.arc(0, 0, r * .76, 0, TAU); c.fill(); c.strokeStyle = rgba(dark(col, .6), .8); c.lineWidth = Math.max(1, s * .018); c.stroke();
    dyeSign(c, 0, 0, r * .36, k); c.fillStyle = used ? 'rgba(255,255,255,.55)' : '#fff'; c.fill();
    c.fillStyle = 'rgba(255,255,255,.5)'; c.beginPath(); c.ellipse(-r * .4, -r * .5, r * .2, r * .1, -.7, 0, TAU); c.fill();
    c.restore();
  }
  function mTint(c, x, y, s, k, col, a) {                            // a patch that takes dyed thread only: a ring of stitches in the dye's colour, and its sign
    c.save(); c.translate(x, y); c.globalAlpha = a; const q = s * .27;
    rr(c, -q, -q, q * 2, q * 2, s * .1); c.fillStyle = rgba(lite(col, .55), .55); c.fill(); c.strokeStyle = col; c.lineWidth = Math.max(2, s * .06); c.stroke(); c.strokeStyle = 'rgba(255,255,255,.75)'; c.lineWidth = Math.max(1, s * .02); c.setLineDash([s * .05, s * .05]); c.stroke(); c.setLineDash([]);
    dyeSign(c, 0, 0, s * .11, k); c.fillStyle = col; c.fill(); c.strokeStyle = rgba(dark(col, .6), .9); c.lineWidth = Math.max(1, s * .018); c.stroke();
    c.restore();
  }
  const BRASS = '#e3b341';
  function mPull(c, x, y, s, used) {                                 // the zip's pull: a brass slider with its ring
    c.save(); c.translate(x, y); c.rotate(-.5); c.globalAlpha = used ? .5 : 1; const bw = s * .2, bh = s * .26;
    c.strokeStyle = 'rgba(25,10,20,.35)'; c.lineWidth = s * .06; c.beginPath(); c.arc(s * .02, bh * .95 + s * .04, s * .11, 0, TAU); c.stroke(); rr(c, -bw / 2 + s * .02, -bh / 2 + s * .04, bw, bh, s * .05); c.fillStyle = 'rgba(25,10,20,.35)'; c.fill();
    c.strokeStyle = 'rgba(60,40,10,.95)'; c.lineWidth = s * .085; c.beginPath(); c.arc(0, bh * .95, s * .11, 0, TAU); c.stroke(); c.strokeStyle = BRASS; c.lineWidth = s * .045; c.stroke();
    const g = c.createLinearGradient(-bw / 2, -bh / 2, bw / 2, bh / 2); g.addColorStop(0, '#fff1b8'); g.addColorStop(.5, BRASS); g.addColorStop(1, '#9a6d12'); rr(c, -bw / 2, -bh / 2, bw, bh, s * .05); c.fillStyle = g; c.fill(); c.strokeStyle = 'rgba(60,40,10,.95)'; c.lineWidth = Math.max(1.4, s * .028); c.stroke();
    c.fillStyle = 'rgba(60,40,10,.8)'; rr(c, -bw * .16, -bh * .28, bw * .32, bh * .4, s * .02); c.fill();
    c.restore();
  }
  // The zip itself, lying in the gutter along n patches. open 0..1: shut it is a dark tape with brass teeth locked together;
  // open, the teeth part to the two sides, the middle clears and the slider sits at the far end.
  function mZip(c, x, y, s, upright, n, open) {
    const len = s * (n - .14), th = Math.max(8, s * .17); c.save(); c.translate(x, y); if (upright) c.rotate(PI / 2);
    const o = clamp(open), run = len * o, x0 = -len / 2, tw = th * .42;
    if (o < 1) {                                                     // the part still shut
      rr(c, x0 + run, -th / 2 + Math.max(2, s * .045), len - run, th, th * .3); c.fillStyle = 'rgba(25,10,20,.42)'; c.fill();
      rr(c, x0 + run, -th / 2, len - run, th, th * .3); c.fillStyle = '#2f2533'; c.fill(); c.strokeStyle = 'rgba(20,10,20,.95)'; c.lineWidth = Math.max(1.4, s * .026); c.stroke();
      c.strokeStyle = BRASS; c.lineWidth = Math.max(1.6, th * .2); c.lineCap = 'butt'; c.beginPath(); for (let k = x0 + run + tw * .6, i = 0; k < len / 2 - tw * .3; k += tw, i++) { c.moveTo(k, i & 1 ? -th * .3 : -th * .08); c.lineTo(k, i & 1 ? th * .08 : th * .3); } c.stroke();
    }
    if (o > 0) {                                                     // the part run open: two thin tapes drawn back, teeth apart
      for (const sd of [-1, 1]) { c.fillStyle = 'rgba(47,37,51,.55)'; c.fillRect(x0, sd * th * .5 - th * .09, run, th * .18); c.fillStyle = BRASS; for (let k = x0 + tw * .5; k < x0 + run - tw * .2; k += tw) c.fillRect(k, sd * th * .5 - th * .13, tw * .45, th * .26); }
    }
    const sx = x0 + run + (o < 1 ? 0 : -th * .1), sw = th * 1.05, sh = th * 1.5;                                   // the slider
    rr(c, sx - sw / 2 + 1, -sh / 2 + Math.max(2, s * .04), sw, sh, th * .3); c.fillStyle = 'rgba(25,10,20,.4)'; c.fill();
    const g = c.createLinearGradient(0, -sh / 2, 0, sh / 2); g.addColorStop(0, '#fff1b8'); g.addColorStop(.5, BRASS); g.addColorStop(1, '#9a6d12'); rr(c, sx - sw / 2, -sh / 2, sw, sh, th * .3); c.fillStyle = g; c.fill(); c.strokeStyle = 'rgba(60,40,10,.95)'; c.lineWidth = Math.max(1.4, s * .026); c.stroke();
    c.restore();
  }
  function drawNeedle(c, x, y, ang, s, a) {
    const Ln = s * .95, wd = s * .062;
    const shape = () => { c.beginPath(); c.moveTo(-Ln * .2, 0); c.bezierCurveTo(-Ln * .2, -wd * 1.5, -Ln * .02, -wd * 1.15, Ln * .15, -wd * .9); c.lineTo(Ln * .8, 0); c.lineTo(Ln * .15, wd * .9); c.bezierCurveTo(-Ln * .02, wd * 1.15, -Ln * .2, wd * 1.5, -Ln * .2, 0); c.closePath(); };
    c.save(); c.globalAlpha = a * .34; c.translate(x + s * .06, y + s * .12); c.rotate(ang); shape(); c.fillStyle = '#20101a'; c.fill(); c.restore();
    c.save(); c.globalAlpha = a; c.translate(x, y); c.rotate(ang);
    const g = c.createLinearGradient(0, -wd * 1.3, 0, wd * 1.3); g.addColorStop(0, '#ffffff'); g.addColorStop(.45, '#d5dbe3'); g.addColorStop(1, '#7d8794'); shape(); c.strokeStyle = 'rgba(40,30,48,.85)'; c.lineWidth = Math.max(2, s * .04); c.lineJoin = 'round'; c.stroke(); c.fillStyle = g; c.fill();
    c.fillStyle = '#4a4f5c'; c.beginPath(); c.ellipse(-Ln * .07, 0, Ln * .075, wd * .42, 0, 0, TAU); c.fill();
    c.strokeStyle = 'rgba(255,255,255,.9)'; c.lineWidth = Math.max(.8, s * .014); c.lineCap = 'round'; c.beginPath(); c.moveTo(Ln * .2, -wd * .35); c.lineTo(Ln * .62, -wd * .08); c.stroke();
    c.restore();
  }
  function tracePts(c, pts, rad) {
    c.beginPath(); c.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length - 1; i++) { const a = pts[i - 1], b = pts[i], d = pts[i + 1], r = Math.min(rad, Math.hypot(d[0] - b[0], d[1] - b[1]) * .98, Math.hypot(b[0] - a[0], b[1] - a[1]) * .5); c.arcTo(b[0], b[1], d[0], d[1], r); }
    if (pts.length > 1) c.lineTo(pts[pts.length - 1][0], pts[pts.length - 1][1]);
  }
  // Embroidery floss: a dark edge, the colour, a sheen along the top, and the ply of the twist, which also reads as stitches.
  function strokeThread(c, pts, Wd, col, s) {
    c.lineCap = 'round'; c.lineJoin = 'round'; c.setLineDash([]);
    c.save(); c.translate(0, s * .045); tracePts(c, pts, s * .3); c.strokeStyle = 'rgba(40,18,30,.3)'; c.lineWidth = Wd * 1.12; c.stroke(); c.restore();
    tracePts(c, pts, s * .3); c.strokeStyle = dark(col, .42); c.lineWidth = Wd; c.stroke();
    c.strokeStyle = col; c.lineWidth = Wd * .74; c.stroke();
    c.save(); c.translate(0, -Wd * .14); tracePts(c, pts, s * .3); c.strokeStyle = rgba(lite(col, .45), .55); c.lineWidth = Wd * .26; c.stroke(); c.restore();
    ply(c, pts, Wd, s * .3, Wd * .3, rgba(dark(col, .5), .5), Wd * .12); ply(c, pts, Wd, s * .3, 0, rgba(lite(col, .72), .7), Wd * .15);   // the twist of the strands
  }
  // Short slanted marks across the thread at even steps along it, so it reads as twisted floss. Corners follow the same rounding as the line.
  function ply(c, pts, Wd, rad, phase, style, lw) {
    const d = Wd * .6, hw = Wd * .27, sl = Wd * .2; let acc = d * .5 + phase; c.beginPath();
    const line = (a, b) => { const L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 1e-3) return; const tx = (b[0] - a[0]) / L, ty = (b[1] - a[1]) / L; while (acc <= L) { const x = a[0] + tx * acc, y = a[1] + ty * acc; c.moveTo(x + ty * hw - tx * sl, y - tx * hw - ty * sl); c.lineTo(x - ty * hw + tx * sl, y + tx * hw + ty * sl); acc += d; } acc -= L; };
    let prev = pts[0];
    for (let i = 1; i < pts.length; i++) {
      const b = pts[i]; if (i === pts.length - 1) { line(prev, b); break; }
      const a = pts[i - 1], e = pts[i + 1], l1 = Math.hypot(b[0] - a[0], b[1] - a[1]), l2 = Math.hypot(e[0] - b[0], e[1] - b[1]); if (l1 < 1e-3 || l2 < 1e-3) continue;
      if (Math.abs((b[0] - a[0]) * (e[1] - b[1]) - (b[1] - a[1]) * (e[0] - b[0])) < 1e-3) continue;              // straight on: no corner here
      const r = Math.min(rad, l2 * .98, l1 * .5), pi = [b[0] - (b[0] - a[0]) / l1 * r, b[1] - (b[1] - a[1]) / l1 * r], po = [b[0] + (e[0] - b[0]) / l2 * r, b[1] + (e[1] - b[1]) / l2 * r];
      line(prev, pi); let q0 = pi; for (let k = 1; k <= 5; k++) { const t = k / 5, u = 1 - t, q = [u * u * pi[0] + 2 * t * u * b[0] + t * t * po[0], u * u * pi[1] + 2 * t * u * b[1] + t * t * po[1]]; line(q0, q); q0 = q; } prev = po;
    }
    c.strokeStyle = style; c.lineWidth = lw; c.lineCap = 'round'; c.stroke();
  }
  function startKnot(c, p0, Wd, col, s) {
    c.fillStyle = 'rgba(30,12,24,.3)'; c.beginPath(); c.arc(p0[0], p0[1] + s * .04, Wd * .82, 0, TAU); c.fill(); const kg = c.createRadialGradient(p0[0] - Wd * .25, p0[1] - Wd * .3, 1, p0[0], p0[1], Wd * .8); kg.addColorStop(0, lite(col, .45)); kg.addColorStop(.6, col); kg.addColorStop(1, dark(col, .45)); c.fillStyle = kg; c.beginPath(); c.arc(p0[0], p0[1], Wd * .78, 0, TAU); c.fill(); c.strokeStyle = rgba(lite(col, .7), .8); c.lineWidth = Wd * .16; c.beginPath(); c.arc(p0[0], p0[1], Wd * .38, .4, 4.6); c.stroke();
  }
  // A still picture of one rule on a patch, for the legend and the how-to list.
  function iconURL(kind, coll, px) {
    px = px || 96; const cv = document.createElement('canvas'); cv.width = cv.height = px; const c = cv.getContext('2d'), s = px, m = px / 2, cy = px * .47;
    if (kind === 'seam') { c.drawImage(sprite(coll, 'm', px, false, true), -px * .52, 0); c.drawImage(sprite(coll, 0, px, false, true), px * .52, 0); mWall(c, m, cy, s * 1.05, true, coll.acc); return cv.toDataURL(); }
    if (kind === 'block') { c.fillStyle = dark(coll.mat, .12); rr(c, px * .04, px * .04, px * .92, px * .9, px * .2); c.fill(); mBlock(c, m, cy, s * 1.05, 1, coll); return cv.toDataURL(); }
    if (kind === 'zip') { c.drawImage(sprite(coll, 'm', px, false, true), -px * .52, 0); c.drawImage(sprite(coll, 0, px, false, true), px * .52, 0); mZip(c, m, cy, s * 1.05, true, 1, 0); return cv.toDataURL(); }
    if (kind === 'cord') { c.drawImage(sprite(coll, 'm', px, false, true, 2), 0, 0); c.lineCap = 'round'; strokeThread(c, [[s * .08, cy], [s * .92, cy]], s * .15, coll.thr, s * .5); return cv.toDataURL(); }
    c.drawImage(sprite(coll, kind === 'drag' || kind === 'back' ? 0 : 'm', px, kind === 'cross', true), 0, 0);
    if (kind === 'knot') mKnot(c, m, cy, s * 1.25, coll.thr);
    else if (kind === 'button') mButton(c, m, cy, s * 1.15, false, coll.thr);
    else if (kind === 'chev') mChev(c, m, cy, s * 1.2, 1, 1);
    else if (kind === 'pins') mPin(c, m - s * .06, cy - s * .05, s * 1.25, 1, false);
    else if (kind === 'cross') mSeg(c, m, cy, s, 1);
    else if (kind === 'hole') mHole(c, m, cy, s * 1.25, 0, coll.acc, false);
    else if (kind === 'dye') mPot(c, m, cy, s * 1.25, 1, dyesOf(coll)[1], false);
    else {
      c.lineCap = 'round'; c.lineJoin = 'round'; const pts = [[s * .2, s * .66], [s * .2, s * .28], [s * .62, s * .28]];
      if (kind === 'hint') { c.setLineDash([s * .08, s * .09]); c.strokeStyle = 'rgba(50,30,45,.6)'; c.lineWidth = s * .12; tracePts(c, pts, s * .14); c.stroke(); c.strokeStyle = '#fff'; c.lineWidth = s * .07; c.stroke(); c.setLineDash([]); }
      else { strokeThread(c, pts, s * .14, coll.thr, s * .5); if (kind === 'drag') drawNeedle(c, s * .66, s * .28, 0, s * .5, 1); else { c.strokeStyle = '#fff8ea'; c.lineWidth = s * .05; c.beginPath(); c.arc(s * .2, s * .28, s * .15, 0, TAU); c.stroke(); } }
    }
    return cv.toDataURL();
  }

  // ---------- layout: the table (drawn once), the quilt (redrawn when something moves), scraps flying above everything ----------
  const bgc = $('bgc'), bgx = bgc.getContext('2d'), cv = $('c'), ctx = cv.getContext('2d'), fxc = $('fxc'), fxx = fxc.getContext('2d');
  let W = 0, H = 0, DPR = 1, B = null, linen = null, felt = null, bgKey = '', homeOn = true, fitOver = null;
  function weave(px, base, amt, seed) {                              // plain weave: over, under, with a slub here and there
    const t = document.createElement('canvas'); t.width = t.height = px; const c = t.getContext('2d'), rng = R.RNG(seed), q = 3, n = px / q; c.fillStyle = base; c.fillRect(0, 0, px, px);
    const row = [], col = []; for (let i = 0; i < n; i++) { row.push(rng() * .6 + .4); col.push(rng() * .6 + .4); }
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const over = (i + j) & 1; c.fillStyle = over ? `rgba(255,255,255,${amt * row[j]})` : `rgba(80,52,28,${amt * .8 * col[i]})`; c.fillRect(i * q, j * q, over ? q : q - 1, over ? q - 1 : q); }
    return t;
  }
  function boardPath(m, r) {                                         // the outline of the quilt, grown by m, with closed-in gaps filled
    const L = G.L, p = new Path2D(), s = B.s, w = L.w, h = L.h, out = new Uint8Array((w + 2) * (h + 2)), q = [0]; out[0] = 1;
    const gap = (x, y) => x < 0 || y < 0 || x >= w || y >= h || !L.type[y * w + x];
    while (q.length) { const c = q.pop(), x = c % (w + 2) - 1, y = (c / (w + 2) | 0) - 1; for (let d = 0; d < 4; d++) { const nx = x + DX[d], ny = y + DY[d]; if (nx < -1 || ny < -1 || nx > w || ny > h || !gap(nx, ny)) continue; const u = (ny + 1) * (w + 2) + nx + 1; if (!out[u]) { out[u] = 1; q.push(u); } } }
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { if (gap(x, y) && out[(y + 1) * (w + 2) + x + 1]) continue; const col = B.tr ? y : x, row = B.tr ? x : y; if (p.roundRect) p.roundRect(B.x0 + col * s - m, B.y0 + row * s - m, s + 2 * m, s + 2 * m, Math.max(0, r)); else p.rect(B.x0 + col * s - m, B.y0 + row * s - m, s + 2 * m, s + 2 * m); }
    return p;
  }
  // Things left lying on the table, each in a fixed place, and only where it clears the quilt and the buttons.
  function spool(c, x, y, z, col) {
    c.save(); c.translate(x, y); c.rotate(-.2);
    c.fillStyle = 'rgba(50,28,20,.22)'; c.beginPath(); c.ellipse(z * .04, z * .4, z * .6, z * .13, 0, 0, TAU); c.fill();
    let g = c.createLinearGradient(0, -z * .3, 0, z * .3); g.addColorStop(0, lite(col, .32)); g.addColorStop(.4, col); g.addColorStop(1, dark(col, .55));
    rr(c, -z * .4, -z * .3, z * .8, z * .6, z * .07); c.fillStyle = g; c.fill(); c.save(); c.clip();
    c.lineCap = 'butt'; for (let k = -z * .44, i = 0; k < z * .44; k += z * .052, i++) { c.strokeStyle = rgba(dark(col, .5), .5); c.lineWidth = Math.max(1, z * .012); c.beginPath(); c.moveTo(k, -z * .3); c.lineTo(k + z * .035, z * .3); c.stroke(); c.strokeStyle = rgba(lite(col, .7), .55); c.lineWidth = Math.max(1, z * .02); c.setLineDash([z * .035, z * .05]); c.lineDashOffset = i * z * .03; c.beginPath(); c.moveTo(k + z * .026, -z * .3); c.lineTo(k + z * .061, z * .3); c.stroke(); c.setLineDash([]); }
    c.restore();
    for (const sx of [-1, 1]) { g = c.createLinearGradient(0, -z * .42, 0, z * .42); g.addColorStop(0, '#f3d5a4'); g.addColorStop(.5, '#d6a86c'); g.addColorStop(1, '#93622f'); rr(c, sx * z * .46 - z * .075, -z * .42, z * .15, z * .84, z * .06); c.fillStyle = g; c.fill(); c.save(); c.clip(); c.strokeStyle = 'rgba(120,78,36,.35)'; c.lineWidth = 1; for (let k = -z * .4; k < z * .42; k += z * .07) { c.beginPath(); c.moveTo(sx * z * .46 - z * .08, k); c.quadraticCurveTo(sx * z * .46, k + z * .03, sx * z * .46 + z * .08, k); c.stroke(); } c.restore(); c.strokeStyle = 'rgba(90,55,25,.55)'; c.lineWidth = 1; c.stroke(); }
    c.strokeStyle = 'rgba(40,18,30,.25)'; c.lineWidth = Math.max(1.5, z * .045); c.lineCap = 'round'; c.beginPath(); c.moveTo(z * .2, z * .33); c.bezierCurveTo(z * .3, z * .74, z * .9, z * .26, z * 1.02, z * .64); c.stroke();
    c.strokeStyle = dark(col, .15); c.beginPath(); c.moveTo(z * .2, z * .3); c.bezierCurveTo(z * .3, z * .7, z * .9, z * .2, z * 1.02, z * .6); c.stroke();
    c.restore();
  }
  function looseButton(c, x, y, r, col) {
    c.fillStyle = 'rgba(50,28,20,.28)'; c.beginPath(); c.arc(x + r * .1, y + r * .22, r, 0, TAU); c.fill();
    let g = c.createLinearGradient(x - r, y - r, x + r, y + r); g.addColorStop(0, lite(col, .35)); g.addColorStop(1, dark(col, .3)); c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill();
    g = c.createLinearGradient(x - r, y - r, x + r, y + r); g.addColorStop(0, dark(col, .18)); g.addColorStop(1, lite(col, .2)); c.fillStyle = g; c.beginPath(); c.arc(x, y, r * .7, 0, TAU); c.fill();
    c.fillStyle = dark(col, .6); for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { c.beginPath(); c.arc(x + a * r * .24, y + b * r * .24, r * .11, 0, TAU); c.fill(); }
  }
  function loosePin(c, x, y, len, rot, col) {
    c.save(); c.translate(x, y); c.rotate(rot); c.lineCap = 'round';
    c.strokeStyle = 'rgba(50,28,20,.25)'; c.lineWidth = 2; c.beginPath(); c.moveTo(2, 4); c.lineTo(len + 2, 4); c.stroke();
    c.strokeStyle = '#eef1f5'; c.lineWidth = 2; c.beginPath(); c.moveTo(0, 0); c.lineTo(len, 0); c.stroke(); c.strokeStyle = 'rgba(90,98,112,.7)'; c.lineWidth = .8; c.beginPath(); c.moveTo(0, 1); c.lineTo(len, 1); c.stroke();
    const r = len * .13, g = c.createRadialGradient(-r * .3, -r * .4, r * .1, 0, 0, r); g.addColorStop(0, lite(col, .6)); g.addColorStop(.6, col); g.addColorStop(1, dark(col, .4)); c.fillStyle = 'rgba(50,28,20,.25)'; c.beginPath(); c.arc(2, 4, r, 0, TAU); c.fill(); c.fillStyle = g; c.beginPath(); c.arc(0, 0, r, 0, TAU); c.fill();
    c.restore();
  }
  function rosetteProp(c, x, y, z, col, num) {                       // the last ten-quilt rosette, kept on the table
    c.save(); c.translate(x, y); c.rotate(-.12);
    c.fillStyle = 'rgba(50,28,20,.25)'; c.beginPath(); c.arc(z * .06, z * .1, z * .62, 0, TAU); c.fill();
    c.fillStyle = dark(col, .25); c.beginPath(); c.moveTo(-z * .34, z * .3); c.lineTo(-z * .52, z * 1.25); c.lineTo(-z * .26, z * 1.05); c.lineTo(-z * .08, z * 1.28); c.lineTo(z * .04, z * .3); c.fill();
    c.fillStyle = lite(col, .12); c.beginPath(); c.moveTo(z * .34, z * .3); c.lineTo(z * .52, z * 1.25); c.lineTo(z * .26, z * 1.05); c.lineTo(z * .08, z * 1.28); c.lineTo(-z * .04, z * .3); c.fill();
    for (let i = 0; i < 14; i++) { const a = i * TAU / 14; c.fillStyle = i & 1 ? lite(col, .25) : col; c.beginPath(); c.arc(Math.cos(a) * z * .5, Math.sin(a) * z * .5, z * .16, 0, TAU); c.fill(); }
    c.fillStyle = col; c.beginPath(); c.arc(0, 0, z * .5, 0, TAU); c.fill(); c.fillStyle = '#fff8ea'; c.beginPath(); c.arc(0, 0, z * .34, 0, TAU); c.fill();
    c.strokeStyle = '#fff8ea'; c.lineWidth = Math.max(1, z * .03); c.setLineDash([z * .07, z * .06]); c.beginPath(); c.arc(0, 0, z * .42, 0, TAU); c.stroke(); c.setLineDash([]);
    c.fillStyle = '#3b2b3a'; c.font = `700 ${Math.round(z * (num > 99 ? .26 : .34))}px Georgia,serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(String(num), 0, z * .02);
    c.restore();
  }
  let doneHk = '', doneHv = 0;
  function doneH() {                                                 // how tall the win bar will be, so the quilt and the props are laid out clear of it
    const k = W + 'x' + H; if (k !== doneHk) { const g = $('game'); g.classList.add('measure'); doneHv = $('done').offsetHeight; g.classList.remove('measure'); doneHk = k; } return doneHv;
  }
  function outline() {                                               // the edge of the quilt as closed loops, for the binding stitch
    const L = G.L, s = B.s, has = (c, r) => { if (c < 0 || r < 0 || c >= B.cols || r >= B.rows) return false; return !!L.type[(B.tr ? c : r) * L.w + (B.tr ? r : c)]; };
    const E = new Map(), add = (a, b, c, d) => { const k = a + ',' + b; if (!E.has(k)) E.set(k, []); E.get(k).push([c, d]); };
    for (let r = 0; r < B.rows; r++) for (let c = 0; c < B.cols; c++) { if (!has(c, r)) continue; if (!has(c, r - 1)) add(c, r, c + 1, r); if (!has(c + 1, r)) add(c + 1, r, c + 1, r + 1); if (!has(c, r + 1)) add(c + 1, r + 1, c, r + 1); if (!has(c - 1, r)) add(c, r + 1, c, r); }
    const p = new Path2D(); let len = 0;
    for (const [k, list] of E) while (list.length) {
      const st = k.split(',').map(Number); let pts = [st], cur = list.pop();
      for (let guard = 0; guard < 2000; guard++) { pts.push(cur); if (cur[0] === st[0] && cur[1] === st[1]) break; const l = E.get(cur[0] + ',' + cur[1]); if (!l || !l.length) break; cur = l.pop(); }
      pts.pop(); const n0 = pts.length; pts = pts.filter((q, i) => { const a = pts[(i + n0 - 1) % n0], b = pts[(i + 1) % n0]; return (q[0] - a[0]) * (b[1] - q[1]) !== (q[1] - a[1]) * (b[0] - q[0]); });
      const n = pts.length, P = q => [B.x0 + q[0] * s, B.y0 + q[1] * s - s * .03]; if (n < 3) continue;
      const a = P(pts[0]), b = P(pts[1]); p.moveTo((a[0] + b[0]) / 2, (a[1] + b[1]) / 2);
      for (let i = 1; i <= n; i++) { const v = P(pts[i % n]), nx = P(pts[(i + 1) % n]); p.arcTo(v[0], v[1], nx[0], nx[1], s * .2); len += Math.abs(pts[i % n][0] - pts[i - 1][0]) + Math.abs(pts[i % n][1] - pts[i - 1][1]); }
      p.closePath();
    }
    return { path: p, len: len * s };
  }
  function decor(c) {
    const s = B.s, coll = G.coll, grow = s * (B.mg - .06) + s * .5, land = W > H && H <= 600;
    const mx0 = B.x0 - grow, my0 = B.y0 - grow, mx1 = B.x0 + B.cols * s + grow, my1 = B.y0 + B.rows * s + grow;
    let R0;
    if (homeOn || fitOver) { const e = fitOver || $('demo').getBoundingClientRect(); R0 = { l: e.left, t: e.top, r: e.left + e.width, b: e.top + e.height }; }
    else if (land) R0 = { l: $('top').getBoundingClientRect().right + 6, t: 6, r: $('bot').getBoundingClientRect().left - 6, b: H - 6 };
    else { const lg = $('legend'), lb = lg.children.length ? lg.getBoundingClientRect().top : $('bot').getBoundingClientRect().top; R0 = { l: 6, t: $('top').getBoundingClientRect().bottom + 56, r: W - 6, b: Math.min(lb, H - doneH()) - 8 }; }   // the strip under the title is kept clear for tips, and the foot of the table for the win bar
    const bands = [[R0.l, R0.t, R0.r - R0.l, my0 - R0.t], [R0.l, my1, R0.r - R0.l, R0.b - my1], [R0.l, R0.t, mx0 - R0.l, R0.b - R0.t], [mx1, R0.t, R0.r - mx1, R0.b - R0.t]]
      .filter(b => b[2] >= 56 && b[3] >= 56).sort((a, b) => Math.min(b[2], b[3]) - Math.min(a[2], a[3])).slice(0, 2);
    bands.forEach((b, i) => {
      const big = Math.min(W, H) >= 700, z = clamp(Math.min(b[2], b[3]) * (big ? .8 : .52), 28, Math.max(70, s * (big ? 1.5 : .85))), wide = b[2] >= b[3];
      const near = wide ? (b[1] < my0 ? b[1] + b[3] - z * .62 : b[1] + z * .62) : (b[0] < mx0 ? b[0] + b[2] - z * .75 : b[0] + z * .75);   // on a big table things lie close to the quilt, not out at the edge
      const at = f => wide ? [b[0] + b[2] * f, big ? near : b[1] + b[3] * .5] : [big ? near : b[0] + b[2] * .5, b[1] + b[3] * f];
      const room = (wide ? b[2] : b[3]) >= z * 3.6;
      if (i === 0) { const p = at(room ? .22 : .5); spool(c, p[0] - z * .15, p[1] - z * .05, z, coll.thr); if (room) { const q = at(.76); loosePin(c, q[0] - z * .3, q[1] - z * .1, z * .8, -.12, coll.fab[0]); loosePin(c, q[0] - z * .1, q[1] + z * .08, z * .8, .5, coll.fab[2]); } }
      else { const p = at(room ? .74 : .5); looseButton(c, p[0] - z * .2, p[1] + z * .05, z * .26, coll.fab[0]); looseButton(c, p[0] + z * .38, p[1] + z * .18, z * .19, coll.fab[1]); looseButton(c, p[0] + z * .05, p[1] - z * .32, z * .15, coll.fab[2]); if (room) { const q = at(.2), won = Math.floor(S.done / 10) * 10; if (won && !homeOn) rosetteProp(c, q[0], q[1] - z * .1, z * .62, collOf(won).thr, won); else loosePin(c, q[0] - z * .4, q[1] + z * .1, z * .8, -.3, coll.fab[1]); } }
    });
  }
  function paintBg() {
    const key = [W, H, DPR, G ? G.id : 0, B ? B.s + ',' + B.x0 + ',' + B.y0 + ',' + B.tr : '', $('legend').children.length, homeOn ? 0 : Math.floor(S.done / 10)].join('|'); if (key === bgKey) return; bgKey = key;
    bgc.width = Math.round(W * DPR); bgc.height = Math.round(H * DPR); const c = bgx; c.setTransform(DPR, 0, 0, DPR, 0, 0);
    if (!linen) { linen = weave(240, '#e8dbc0', .1, 11); felt = weave(120, '#808080', .2, 5); }
    c.fillStyle = c.createPattern(linen, 'repeat'); c.fillRect(0, 0, W, H);
    c.lineWidth = 1.5; const sp = Math.max(54, Math.min(W, H) / 7);                    // quilting lines pressed into the table cloth
    for (const [off, col] of [[0, 'rgba(120,88,50,.1)'], [1.5, 'rgba(255,255,255,.3)']]) { c.strokeStyle = col; c.setLineDash([7, 6]); c.beginPath(); for (let k = -H; k < W + H; k += sp) { c.moveTo(k + off, 0); c.lineTo(k + H + off, H); c.moveTo(k + off, H); c.lineTo(k + H + off, 0); } c.stroke(); }
    c.setLineDash([]);
    let g = c.createRadialGradient(W * .3, H * .22, 0, W * .3, H * .22, Math.max(W, H) * .8); g.addColorStop(0, 'rgba(255,250,235,.4)'); g.addColorStop(1, 'rgba(255,250,235,0)'); c.fillStyle = g; c.fillRect(0, 0, W, H);
    g = c.createRadialGradient(W / 2, H / 2, Math.min(W, H) * .35, W / 2, H / 2, Math.max(W, H) * .75); g.addColorStop(0, 'rgba(90,55,30,0)'); g.addColorStop(1, 'rgba(90,55,30,.3)'); c.fillStyle = g; c.fillRect(0, 0, W, H);
    if (G && B) {
      decor(c);
      const s = B.s, mat = G.coll.mat, P = B.paths;
      c.save(); c.shadowColor = 'rgba(50,28,20,.42)'; c.shadowBlur = s * .32; c.shadowOffsetY = s * .12; c.fillStyle = dark(mat, .3); c.fill(P.outer); c.restore();
      c.save(); c.translate(0, -s * .035); c.fillStyle = lite(mat, .12); c.fill(P.outer); c.restore(); c.fillStyle = rgba(dark(mat, .55), .55); c.fill(P.rim);   // the binding round the edge
      c.save(); c.clip(P.inner); c.fillStyle = dark(mat, .12); c.fillRect(0, 0, W, H); c.globalCompositeOperation = 'overlay'; c.globalAlpha = .5; c.fillStyle = c.createPattern(felt, 'repeat'); c.fillRect(0, 0, W, H); c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1;
      g = c.createLinearGradient(B.x0, B.y0, B.x0 + B.cols * s, B.y0 + B.rows * s); g.addColorStop(0, 'rgba(255,255,255,.12)'); g.addColorStop(1, 'rgba(20,10,20,.18)'); c.fillStyle = g; c.fillRect(0, 0, W, H);
      c.restore();
    }
  }
  function fit() {
    W = innerWidth; H = Math.round(parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--vh')) || innerHeight);
    DPR = Math.min(3, Math.max(1, +new URLSearchParams(location.search).get('dpr') || window.devicePixelRatio || 1));
    const pw = Math.round(W * DPR), ph = Math.round(H * DPR); for (const k of [cv, fxc]) if (k.width !== pw || k.height !== ph) { k.width = pw; k.height = ph; }
    if (!G) return;
    const L = G.L, lg = $('legend'), cap = Math.min(W, H) >= 700 ? 118 : 92, hcap = homeOn ? (cap > 100 ? 112 : 86) : 999, land = W > H && H <= 600, keep = fitOver && B && B.id === G.id ? B.tr : null;
    const rect = () => { if (fitOver) return fitOver; const e = (homeOn ? $('demo') : $('mid')).getBoundingClientRect(), bot = homeOn || land ? e.bottom : Math.min(e.bottom, H - doneH() - 4); return { left: e.left, top: e.top, width: e.width, height: bot - e.top }; };   // room is kept for the win bar, so nothing has to move when it comes
    const geom = (r, mg) => { let best = null; for (const tr of keep === null ? [false, true] : [keep]) { const cols = tr ? L.h : L.w, rows = tr ? L.w : L.h, s = Math.floor(Math.min((r.width - 8) / (cols + 2 * mg), (r.height - (W > H ? 18 : 8)) / (rows + 2 * mg), cap, hcap)); if (!best || s > best.s) best = { s, cols, rows, tr, mg, r }; } return best; };
    lg.classList.remove('mini'); let b = geom(rect(), .36);
    if (b.s < 44 && !homeOn) { if (lg.children.length) lg.classList.add('mini'); b = geom(rect(), .2); }       // a small screen: the legend shrinks to pictures and the quilt gets the room
    b.s = Math.max(fitOver ? 10 : 18, b.s);                           // beside the ten-quilt card a big quilt may be shown very small
    B = { id: G.id, s: b.s, cols: b.cols, rows: b.rows, tr: b.tr, mg: b.mg, x0: Math.round(b.r.left + (b.r.width - b.cols * b.s) / 2), y0: Math.round(b.r.top + (b.r.height - b.rows * b.s) / 2 - b.s * .03) };
    const o = B.s * (B.mg - .06); B.paths = { outer: boardPath(o, B.s * .34), inner: boardPath(o - B.s * .12, B.s * .24), rim: boardPath(o - B.s * .12 + Math.max(1.5, B.s * .03), B.s * .27), tiles: boardPath(-B.s * .035, B.s * .18) }; B.bind = outline();
    const hw = B.cols * B.s / 2 + o, free = Math.min(B.x0 - o, W - B.x0 - B.cols * B.s - o); B.liftK = clamp(free / hw - .012, 0, .06);   // the lift never carries the quilt off the screen
    paintBg(); wake(.3);
  }
  function cellPos(c) { const L = G.L, x = c % L.w, y = c / L.w | 0; return [B.x0 + ((B.tr ? y : x) + .5) * B.s, B.y0 + ((B.tr ? x : y) + .5) * B.s]; }
  function cellAt(px, py) { const L = G.L, fc = (px - B.x0) / B.s, fr = (py - B.y0) / B.s, col = Math.floor(fc), row = Math.floor(fr), x = B.tr ? row : col, y = B.tr ? col : row; const on = x >= 0 && y >= 0 && x < L.w && y < L.h; return { x, y, c: on && L.type[y * L.w + x] ? y * L.w + x : -1, blk: on && L.block[y * L.w + x] ? y * L.w + x : -1, edge: Math.min(fc - col, col + 1 - fc, fr - row, row + 1 - fr) }; }
  const shownDir = d => B.tr ? [3, 2, 1, 0][d] : d;

  // ---------- the game in progress ----------
  let G = null, T = 0, gid = 0, parts = [], disp = { cells: [], t: 0 }, needleAng = -PI / 4, drag = null, tipTimer = 0, blocked = true, wakeUntil = 0, progTimer = 0;
  const wake = s => { wakeUntil = Math.max(wakeUntil, T + (s || .6)); };   // anything that changes what is on the screen calls this
  function syncBlocked() { blocked = homeOn || !!document.querySelector('.ov.show') || $('levels').classList.contains('show'); wake(); }
  const show = id => { $(id).classList.add('show'); syncBlocked(); }, close = id => { $(id).classList.remove('show'); syncBlocked(); };
  function newGame(mode, L, n, ymd) {
    const N = L.w * L.h, coll = mode === 'daily' ? COLL[ymd % COLL.length] : collOf(n);
    G = { id: ++gid, mode, n, ymd, L, coll, st: R.newState(L), t0: T, popT: new Float32Array(N).fill(-9), denyT: new Float32Array(N).fill(-9), va: new Float32Array(N), ent: new Int8Array(N).fill(-1), scl: new Float32Array(N), lift: new Float32Array(N), ord: new Int16Array(N),
      won: false, wonT: 0, bar: false, hint: null, ghost: null, tut: null, stuckT: 0, stuckSaid: false, fabK: 1 + (L.seed & 1), fabO: (L.seed >>> 3) % 3, dyes: dyesOf(coll), zipO: 0, linkT: T, demoT: 0, hints: 0, unpicks: 0, freeze: 0, pulseT: T, moving: false, freeUnpick: false, thinking: false };
    G.pair = new Int8Array(N); for (let c = 0, k = 0; c < N; c++) if (L.mate[c] > c) { G.pair[c] = G.pair[L.mate[c]] = k++; }
    disp = { cells: [], t: 0 }; parts = []; drag = null; setGhost(null);
    setThread(coll); keySemi = [0, 2, 4, 5, 7, 9][coll.id % 6]; bright = [7, 5.5, 8.5, 6, 9, 6.5, 7.5, 5, 8, 6][coll.id % 10];
    fit(); hud(true);
  }
  function setThread(coll) { $('tint').style.backgroundColor = tintOf(coll); const st = document.documentElement.style; st.setProperty('--thr', coll.thr); st.setProperty('--thr2', lite(coll.thr, .28)); st.setProperty('--thrd', dark(coll.thr, .45)); }
  const fabOf = c => { const L = G.L; return ((c % L.w) + G.fabK * (c / L.w | 0) + G.fabO) % 3; };
  const marked = c => { const L = G.L; return L.way[c] >= 0 || L.pin[c] > 0 || c === L.start || c === L.end || L.mate[c] >= 0 || L.dye[c] > 0 || L.tint[c] > 0 || c === L.pull; };
  const ribOf = c => { const r = G.L.rib[c]; return r && B.tr ? 3 - r : r; };
  function tip(text, ms) { const t = $('tip'); t.textContent = text; t.classList.add('show'); clearTimeout(tipTimer); if (ms !== 0) tipTimer = setTimeout(() => t.classList.remove('show'), ms || 2600); }
  function clearTip() { clearTimeout(tipTimer); $('tip').classList.remove('show'); }
  const LEG = { block: ['Solid things', 'sew round them'], hole: ['Buttonholes', 'in at one, out at its twin'], dye: ['Dye pot', 'tinted patches need its colour'], zip: ['Zip', 'shut until the pull is sewn'], button: ['Button', 'finish here'], chev: ['Chevrons', 'enter only the way they point'], pins: ['Pins', 'pass in order'], cross: ['Crossover', 'sew straight through, twice'], seam: ['Piped seam', 'cannot be crossed'], cord: ['Corduroy', 'sew along the ribs'] };
  function hud(fresh) {
    if (!G || G.mode === 'demo') return; const st = G.st, el = $('nleft');
    if (el.textContent !== String(st.left)) { el.textContent = st.left; el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump'); }
    $('left').classList.toggle('ok', G.won); $('lleft').textContent = G.won ? 'all sewn' : G.L.tw.includes('cross') ? 'stitches left' : 'patches left';
    if (!fresh) return;
    $('lvl').textContent = G.mode === 'daily' ? 'Daily quilt' : 'Quilt ' + G.n; $('sub').textContent = G.mode === 'daily' ? dateText(G.ymd) : G.coll.name;
    const tw = G.L.tw.slice(); for (const k of ['block', 'button']) if (tw.length > 4 && tw.includes(k)) tw.splice(tw.indexOf(k), 1);   // the two everyone knows give way when the list is long
    $('legend').innerHTML = tw.map((k, i) => `<div class="lg" data-k="${k}" style="animation-delay:${.25 + i * .08}s"><img alt="" src="${iconURL(k, G.coll)}"><span><b>${LEG[k][0]}:</b> ${LEG[k][1]}</span></div>`).join('');
    $('game').classList.remove('won', 'winning'); fit();
  }
  $('legend').addEventListener('click', e => { const l = e.target.closest('.lg'); if (l) tip(LEG[l.dataset.k][0] + ': ' + LEG[l.dataset.k][1], 3000); });
  function storeProg() { clearTimeout(progTimer); progTimer = 0; if (!G || G.mode === 'demo') return; const p = G.st.path, m = G.mode === 'daily' ? 'd' : 'l', n = G.mode === 'daily' ? G.ymd : G.n;
    if (!G.won && p.length) S.prog = { m, n, p: p.slice(), h: G.hints, u: G.unpicks }; else if (S.prog && S.prog.m === m && S.prog.n === n) S.prog = null; else return;   // one line is kept: the latest
    save(); }
  function touchProg() { if (!progTimer) progTimer = setTimeout(storeProg, 600); }
  function startLevel(mode, n, quiet) {
    if (G && G.mode !== 'demo') storeProg();
    const L = mode === 'daily' ? R.daily(n) : R.level(n);
    homeOn = false; fitOver = null; $('home').classList.remove('show'); $('levels').classList.remove('show'); $('game').classList.remove('hide'); for (const o of document.querySelectorAll('.ov.show')) o.classList.remove('show'); syncBlocked(); clearTip();
    newGame(mode, L, mode === 'daily' ? 0 : n, mode === 'daily' ? n : 0);
    const pr = S.prog; let restored = false;
    if (pr && pr.m === (mode === 'daily' ? 'd' : 'l') && pr.n === n && R.canStart(L, pr.p[0])) {                 // pick up the line where it was left
      const st = R.newState(L); R.push(st, pr.p[0]); for (let i = 1; i < pr.p.length; i++) { if (!R.moves(L, st).includes(pr.p[i])) break; R.push(st, pr.p[i]); } { const f = R.forced(L, st); if (f >= 0) R.push(st, f); }
      if (st.left > 0) { G.st = st; G.hints = pr.h; G.unpicks = pr.u; G.zipO = L.pull >= 0 && st.cnt[L.pull] ? 1 : 0; disp.cells = st.path.slice(); disp.t = st.path.length - 1; for (const c of st.path) G.va[c] = 1; restored = true; hud(); }
    }
    if (!quiet) sfx.soft();
    const first = mode === 'level' && n > S.done && !restored;
    if (S.owed && mode === 'level' && !quiet) showFete(S.owed);    // a ceremony that was earned but never seen
    else if (L.intro && first && !quiet) showIntro(L.intro);
    else if (first && n === 1) { tip('Press the knot, then drag one line through every patch', 0); G.hint = { kind: 'go', steps: L.sol.slice(0, 4), fresh: true, t: T + .5 }; G.tut = { cells: L.sol.slice(), t: T + .6 }; }
    else if (first && n === 2) {                                     // three stitches into a dead end, to be unpicked
      const d = deadEnd(L); if (d) { G.st = R.stateFrom(L, d); disp.cells = d.slice(); disp.t = d.length - 1; for (const c of d) G.va[c] = 1; tip('This line is stuck. Drag back along it to unpick.', 0); G.tut = { cells: d.slice().reverse(), t: T + .6, back: true }; G.freeUnpick = true; hud(); }   // unpicking these does not cost the seal
    }
  }
  function deadEnd(L) {
    for (const s0 of L.sol) { if (!R.canStart(L, s0)) continue; const st = R.stateFrom(L, [s0]); const rec = () => { if (st.path.length >= 3) { if (st.left > 0 && R.solve(L, st, 0, 4000) === null) return true; if (st.path.length >= 4) return false; } for (const m of R.moves(L, st)) { R.push(st, m); if (rec()) return true; R.pop(st); } return false; }; if (rec()) return st.path.slice(); }
    return null;
  }
  const playing = () => G && G.mode !== 'demo' && !G.won && !blocked;

  function burst(c, n) { const [x, y] = cellPos(c), s = B.s; for (let i = 0; i < n; i++) { const a = Math.random() * TAU, v = s * (1.2 + Math.random() * 1.6); parts.push({ k: 'lint', x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - s * .6, rot: a, vr: (Math.random() - .5) * 8, t: T, life: .4 + Math.random() * .25, col: Math.random() < .5 ? G.coll.thr : '#fff8ea', sz: s * (.05 + Math.random() * .05) }); } }
  function setGhost(g) { if (G) G.ghost = g; $('undo').classList.toggle('show', !!g); $('bot').classList.toggle('undo', !!g); }
  function changed() {
    const st = G.st; hud(); G.stuckT = 0; wake();
    if (G.mode !== 'demo') { touchProg(); if (!G.won && st.path.length && st.left > 0 && !R.moves(G.L, st).length) G.stuckT = T; else G.stuckSaid = false; }
  }
  function doStep(t, k, quiet, silent) {
    const st = G.st, prev = st.path.length ? st.path[st.path.length - 1] : -1; R.push(st, t); G.popT[t] = T + (k || 0) * .03; G.ent[t] = prev < 0 || st.cnt[t] > 1 || G.L.mate[t] === prev ? -1 : R.stepDir(G.L, prev, t); G.freeUnpick = false;
    if (!quiet) { burst(t, 2); if (G.mode !== 'demo' && !silent) { sfx.stitch(st.path.length, G.L.total, 0); buzz(6); } }
    if (G.mode !== 'demo') { const L = G.L; if (L.dye[t]) sfx.dye(L.dye[t]); if (t === L.pull) sfx.zip(); }
    if (G.tut && !G.tut.back) { G.tut = null; clearTip(); }
    const h = G.hint; if (h) { if (h.kind === 'go' && h.steps[0] === t && h.steps.length > 1) { h.steps.shift(); h.fresh = false; } else G.hint = null; }
    const g = G.ghost; if (g && (g.cells[st.path.length - 1] !== t || st.path.length >= g.cells.length)) setGhost(null);
    if (st.left === 0) win(); changed();
    const f = R.forced(G.L, st); if (f >= 0) { if (G.mode !== 'demo') { sfx.dive(); buzz([6, 40, 10]); } doStep(f, (k || 0) + 5, quiet, true); }   // down the buttonhole and up at its twin, in one move
  }
  // After unpicking, a line never rests on a buttonhole it has gone down but not come up from.
  function settle() { const st = G.st; while (st.path.length > 1 && R.forced(G.L, st) >= 0) R.pop(st); }
  function startAt(c) { G.st = R.newState(G.L); G.hint = G.hint && G.hint.fresh && G.hint.steps[0] === c ? G.hint : null; doStep(c); }
  function afterUnpick() { const h = G.hint, st = G.st; if (G.tut && G.tut.back) { G.tut = null; clearTip(); } if (h) { if (h.kind === 'back' && st.path.length <= h.keep) G.hint = st.path.length === h.keep && h.steps.length ? { kind: 'go', steps: h.steps.slice(), t: T, fresh: !h.keep } : null; else if (h.kind === 'go') G.hint = null; } changed(); }
  function popOne() { const st = G.st; if (st.path.length < 2) return; R.pop(st); settle(); if (!G.freeUnpick) G.unpicks++; setGhost(null); sfx.unpick(st.path.length, G.L.total); afterUnpick(); }
  // Cuts the line back to its j-th patch. With keepGhost the cut-off tail stays chalked for a few seconds and can be put back.
  function cutTo(j, keepGhost) { const st = G.st; if (j >= st.path.length - 1) return; const old = st.path.slice(), u0 = G.unpicks; if (keepGhost && j > 0 && G.L.mate[st.path[j]] === st.path[j + 1]) j--; while (st.path.length > j + 1) R.pop(st); settle(); if (!G.freeUnpick) G.unpicks++; setGhost(keepGhost ? { cells: old, keep: st.path.length, t: T, u0 } : null); sfx.snip(); afterUnpick(); }
  function undo() {
    const g = G && G.ghost, st = G && G.st; if (!g || G.won) return false;
    if (st.path.length > g.cells.length || st.path.some((c, i) => c !== g.cells[i])) { setGhost(null); return false; }
    for (let i = st.path.length; i < g.cells.length; i++) { const t = g.cells[i]; if (!i) { if (!R.canStart(G.L, t)) break; } else if (!R.moves(G.L, st).includes(t)) break; G.ent[t] = -1; R.push(st, t); G.popT[t] = T + (i - g.keep) * .012; }
    G.unpicks = g.u0; setGhost(null); G.hint = null; sfx.soft(); buzz(8); if (st.left === 0) win(); changed(); return true;
  }
  function deny(c) { if (c >= 0) G.denyT[c] = T; sfx.deny(); buzz([10, 30, 10]); wake(); }
  // Walks the line toward grid square (tx,ty) one legal step at a time, so a fast drag fills in the run it skipped.
  function routeTo(tx, ty) {
    const L = G.L, st = G.st; let n = 0; tx = clamp(tx, -1, L.w); ty = clamp(ty, -1, L.h);
    for (let i = 0; i < 14 && !G.won; i++) {
      const h = st.path[st.path.length - 1], dx = tx - h % L.w, dy = ty - (h / L.w | 0); if (!dx && !dy) break;
      const hd = dx > 0 ? 1 : 3, vd = dy > 0 ? 2 : 0, order = Math.abs(dx) >= Math.abs(dy) ? [dx ? hd : -1, dy ? vd : -1] : [dy ? vd : -1, dx ? hd : -1];
      let t = -1; for (const d of order) { if (d >= 0 && (t = R.target(L, st, d)) >= 0) break; }
      if (t < 0) break; doStep(t, n, false, true); n++;
      if (st.path[st.path.length - 1] !== t) { if (drag) { drag.live = false; drag.dived = true; } break; }   // the line went down a buttonhole: the needle is picked up again where it came out
    }
    if (n && G.mode !== 'demo') { const len = st.path.length, sc = 1 / Math.sqrt(n); for (let i = 0; i < n; i++) sfx.stitch(len - n + 1 + i, L.total, i * .035, sc); buzz(6); }   // a run of n stitches is no louder than one
    return n;
  }
  function press(px, py) {
    const L = G.L, st = G.st, p = cellAt(px, py), c = p.c; if (c < 0) { if (p.blk >= 0) { deny(p.blk); tip('Solid: sew round it'); } return; }
    if (!st.path.length) { if (R.canStart(L, c)) { startAt(c); drag.live = true; } else { deny(c); G.popT[L.start] = T; G.pulseT = T; tip('Begin at the knot'); } return; }
    const head = st.path[st.path.length - 1]; if (c === head) { drag.live = true; if (st.path.length > 1 && L.mate[head] === st.path[st.path.length - 2]) drag.cut = c; return; }   // a tap where the line came up takes the dive back
    if (st.cnt[c] > 0) { drag.cut = c; return; }                     // decided when the finger lifts: a tap cuts, a slide does not
    const hx = head % L.w, hy = head / L.w | 0, near = Math.abs(p.x - hx) + Math.abs(p.y - hy) === 1;
    if ((p.x === hx || p.y === hy) && routeTo(p.x, p.y)) { drag.live = true; return; }   // a tap only sews a straight run, never round a corner
     { deny(c); if (near) why(c); else if (L.mate[head] >= 0) { G.popT[head] = T; tip('The line came up here. Carry on from the needle.'); } }
  }
  function why(c) {                                                  // a short word on why a neighbouring patch refused the needle
    const L = G.L, st = G.st, h = st.path[st.path.length - 1], d = R.stepDir(L, h, c); if (d < 0 || Math.abs(h % L.w - c % L.w) > 1) return;
    clearTip();
    if (R.walled(L, h, d)) tip('A piped seam: go round it'); else if (R.shut(L, st, h, d)) tip('The zip is shut. Sew its pull patch first.'); else if (L.tint[c] && L.tint[c] !== st.col && !st.cnt[c]) tip(st.cnt[L.pots[L.tint[c]]] ? 'The thread is the wrong colour for this patch now' : 'This patch needs dyed thread: visit the dye pot first'); else if ((L.rib[c] && L.rib[c] - 1 !== (d & 1)) || (L.rib[h] && L.rib[h] - 1 !== (d & 1))) tip('Corduroy: sew along the ribs'); else if (c === L.end && st.left > 1) tip('The button is sewn on last'); else if (L.way[c] >= 0 && L.way[c] !== d) tip('Chevrons: enter the way they point'); else if (L.pin[c] && L.pin[c] !== st.pins + 1) tip('Pin ' + (st.pins + 1) + ' comes first'); else if (L.type[c] === 2 || L.type[h] === 2) tip('A crossover is sewn straight through');
  }
  function moveTo(px, py) {
    const L = G.L, st = G.st, p = cellAt(px, py), c = p.c;
    if (drag.cut >= 0) { if (c === drag.cut) return; drag.cut = -1; }
    if (!st.path.length) { if (c >= 0 && R.canStart(L, c)) { startAt(c); drag.live = true; } return; }
    const n = st.path.length, head = st.path[n - 1]; if (c === head) { drag.last = c; drag.live = true; return; }
    if (!drag.live) return;                                          // the needle has to be picked up at the head of the line
    if (c >= 0 && n > 1 && c === st.path[n - 2]) { if (p.edge > .1) popOne(); return; }
    if (c >= 0 && st.cnt[c] > 0) {                                   // back along a straight run of the line: unpick to there
      const j = st.path.lastIndexOf(c), sameRow = (c / L.w | 0) === (head / L.w | 0), sameCol = c % L.w === head % L.w; let ok = sameRow || sameCol;
      for (let i = j; ok && i < n; i++) ok = sameRow ? (st.path[i] / L.w | 0) === (head / L.w | 0) : st.path[i] % L.w === head % L.w;
      if (ok && p.edge > .1) cutTo(j, false); return;
    }
    if (c >= 0 && p.edge < .07) return;
    const moved = routeTo(p.x, p.y);
    if (!moved && drag && c < 0 && p.blk >= 0 && p.blk !== drag.last && Math.abs(p.blk % L.w - head % L.w) + Math.abs((p.blk / L.w | 0) - (head / L.w | 0)) === 1) { deny(p.blk); tip('Solid: sew round it'); drag.last = p.blk; return; }
    if (!moved && drag && c >= 0 && c !== drag.last) { const d = Math.abs(c % L.w - head % L.w) + Math.abs((c / L.w | 0) - (head / L.w | 0)); if (d === 1) { deny(c); why(c); } }
    if (drag) drag.last = c;
  }
  cv.addEventListener('pointerdown', e => {
    audio(); if (G && G.won && !G.bar && G.mode !== 'demo' && !blocked) { showBar(); return; }                 // a tap skips the rest of the flourish
    if (!playing() || (drag && drag.id !== e.pointerId)) return;
    if (G.tut) wake(); drag = { id: e.pointerId, last: -2, cut: -1, live: false }; try { cv.setPointerCapture(e.pointerId); } catch (_) { } press(e.clientX, e.clientY); e.preventDefault();
  });
  cv.addEventListener('pointermove', e => { if (!drag || drag.id !== e.pointerId || !playing()) return; const evs = e.getCoalescedEvents ? e.getCoalescedEvents() : null; if (evs && evs.length > 1) { for (const v of evs) if (drag && playing()) moveTo(v.clientX, v.clientY); } else moveTo(e.clientX, e.clientY); e.preventDefault(); });
  cv.addEventListener('pointerup', e => { if (!drag || drag.id !== e.pointerId) return; const d = drag; drag = null; if (d.cut >= 0 && playing() && cellAt(e.clientX, e.clientY).c === d.cut) { const st = G.st, j = st.path.lastIndexOf(d.cut); if (j === st.path.length - 1) { if (!d.dived) cutTo(j - 2, true); } else cutTo(j, true); } });
  for (const k of ['pointercancel', 'lostpointercapture']) cv.addEventListener(k, e => { if (drag && drag.id === e.pointerId) drag = null; });
  addEventListener('pointerdown', audio, { capture: true });
  addEventListener('contextmenu', e => e.preventDefault());

  function restart() {
    if (!G || G.mode === 'demo') return; const old = G.st.path.slice(), u0 = G.unpicks, wasWon = G.won;
    G.st = R.newState(G.L); G.hint = null; G.tut = null; clearTip();
    if (wasWon) { G.won = false; G.bar = false; $('game').classList.remove('won'); G.t0 = T; parts = []; G.hints = 0; G.unpicks = 0; setGhost(null); }
    else if (old.length) { if (!G.freeUnpick) G.unpicks++; setGhost({ cells: old, keep: 0, t: T, u0 }); }
    if (old.length) sfx.snip(); changed(); hud();
  }
  // The hint search runs in a background worker, built from the text of levels.js, so a hard one never freezes the screen.
  let hintW = null, hintSeq = 0; const pend = new Map();
  function hintWorker() {
    if (hintW !== null) return hintW;
    try {
      const src = '(' + window.NWLIB.toString() + ')(self);onmessage=function(e){var d=e.data,L=d.ymd?NW.daily(d.ymd):NW.level(d.n);postMessage({id:d.id,h:NW.hint(L,NW.stateFrom(L,d.path),d.ms)})}';
      hintW = new Worker(URL.createObjectURL(new Blob([src], { type: 'text/javascript' })));
      hintW.onmessage = e => { const f = pend.get(e.data.id); if (f) { pend.delete(e.data.id); f(e.data.h); } };
      hintW.onerror = () => { hintW = false; for (const f of pend.values()) f(null); pend.clear(); };
    } catch (e) { hintW = false; }
    return hintW;
  }
  function doHint() {
    if (!playing() || G.thinking) return Promise.resolve(null);
    const id = ++hintSeq, gid = G.id, at = G.st.path.join(); G.hints++; G.tut = null; touchProg();
    const apply = h => {
      if (!G || G.id !== gid) return null; G.thinking = false; $('bhint').classList.remove('busy');
      if (G.won || G.st.path.join() !== at) return null;            // the line moved on while the search ran
      if (!h) h = R.hint(G.L, G.st, 300); h.t = T; G.hint = h; sfx.soft(); wake();
      if (h.kind === 'go') tip(h.fresh ? 'Start at the knot' : 'Chalked: the next ' + (h.steps.length > 1 ? h.steps.length + ' stitches' : 'stitch'), 2200);
      else { const n = G.st.path.length - h.keep; tip(h.keep ? (h.sure ? 'This line is sewn into a corner. ' : 'A way on from here is hard to find. ') + 'Unpick ' + n + (n > 1 ? ' stitches' : ' stitch') + ' to the ringed patch' : 'Unpick back to the knot', 4200); }
      return h;
    };
    const w = G.st.path.length ? hintWorker() : false; if (!w) return Promise.resolve(apply(null));
    G.thinking = true; $('bhint').classList.add('busy');
    return new Promise(res => { pend.set(id, h => res(apply(h))); w.postMessage({ id, n: G.n, ymd: G.ymd, path: G.st.path.slice(), ms: 900 }); });
  }
  const PRAISE = ['Neatly sewn', 'Not a patch missed', 'Fine needlework', 'Snug as a quilt', 'Tidy stitching', 'Sewn up nicely', 'A handsome quilt', 'Every patch in place'];
  const HS = .08;                                                    // the beat the game holds on the last stitch
  function win() {
    const L = G.L, st = G.st; G.won = true; G.wonT = T; G.hint = null; G.tut = null; drag = null; setGhost(null); G.rip = Math.min(.6, .03 * L.total); G.freeze = T + HS; G.burst = false;
    G.ord.fill(0); st.path.forEach((c, i) => { if (!G.ord[c]) G.ord[c] = i + 1; });
    if (G.mode === 'demo') return;
    clearTip(); sfx.win(L.total, G.rip + HS); buzz([18, 50, 18, 50, 60]); $('game').classList.add('winning');
    G.fete = 0; G.earn = [true, G.hints === 0, G.unpicks === 0];
    if (G.mode === 'level') {
      if (G.n > S.done) { S.done = G.n; if (G.n % 10 === 0) { G.fete = G.n; S.owed = G.n; } }
      const bits = (G.earn[1] ? 1 : 0) | (G.earn[2] ? 2 : 0), a = S.seal.padEnd(S.done, '0').split(''); a[G.n - 1] = String(+a[G.n - 1] | bits); S.seal = a.join('');
    } else if (S.daily.last !== G.ymd) { S.daily.last = G.ymd; S.daily.count++; }
    S.prog = null; clearTimeout(progTimer); progTimer = 0; save();
    $('ptxt').textContent = G.mode === 'daily' ? 'Daily quilt sewn' : PRAISE[(L.seed >>> 5) % PRAISE.length];
    $('nexttxt').textContent = G.mode === 'daily' ? 'Front page' : 'Next quilt';
    if (window.matchMedia && matchMedia('(max-height:700px) and (orientation:portrait)').matches) $('sub').textContent = $('ptxt').textContent;   // a short screen has no room for the line of praise in the bar
    for (let i = 0; i < 3; i++) $('seal' + i).classList.remove('on');
  }
  function showBar() {
    if (!G || !G.won || G.bar) return; G.bar = true; const id = G.id; $('game').classList.add('won'); wake(3);
    G.earn.forEach((e, i) => { if (e) setTimeout(() => { if (G && G.id === id && G.bar) { $('seal' + i).classList.add('on'); sfx.stamp(i); buzz(12); } }, 220 + i * 190); });
    if (G.fete) setTimeout(() => { if (G && G.id === id && G.bar && S.owed) showFete(S.owed); }, 1100);
    if (G.mode === 'level') { const n = G.n + 1; setTimeout(() => R.level(n), 400); }   // the next quilt is made ready while the seals stamp
  }
  function next() { if (!G) return; if (S.owed && G.mode === 'level') { showFete(S.owed); return; } if (G.mode === 'daily') showHome(); else startLevel('level', G.n + 1); }

  // ---------- frame ----------
  function confetti(light) {
    const s = B.s, n = RM ? 6 : light ? 20 : 34, cols = [G.coll.thr, '#fff8ea', G.coll.acc], z = clamp(s * .34, 13, 28);
    for (const side of [0, 1]) {
      const ox = side ? W + 10 : -10, oy = H * .04, aim = side ? PI - .55 : .55;
      for (let i = 0; i < n; i++) { const a = aim + (Math.random() - .5) * 1.1, v = Math.max(W, H * .6) * (.35 + Math.random() * .75); parts.push({ k: ['sq', 'tri', 'btn'][i % 3], x: ox, y: oy, vx: Math.cos(a) * v, vy: Math.sin(a) * v, g: H * .75, drag: .9, rot: Math.random() * TAU, vr: (Math.random() - .5) * 12, t: T + Math.random() * .18, life: 1.7 + Math.random() * 1.0, col: cols[i % 3], sz: z * (.75 + Math.random() * .6) }); }
      if (!RM) for (let i = light ? 2 : 0; i < 4; i++) { const a = aim + (Math.random() - .5) * .8, v = Math.max(W, H * .6) * (.5 + Math.random() * .6); parts.push({ k: 'rib', x: ox, y: oy, vx: Math.cos(a) * v, vy: Math.sin(a) * v, g: H * .45, drag: 1.5, rot: Math.random() * TAU, vr: (Math.random() - .5) * 3, t: T + Math.random() * .2, life: 1.5 + Math.random() * .7, col: i === 3 ? G.coll.acc : G.coll.thr, sz: Math.max(46, s * (1.3 + Math.random())), ph: Math.random() * 6 }); }
    }
  }
  function update(dt) {
    const st = G.st, P = st.path, cs = disp.cells, L = G.L; let moving = false;
    if (T < G.freeze) { G.moving = true; return; }
    for (let c = 0; c < G.va.length; c++) { const want = st.cnt[c] ? 1 : 0, d = want - G.va[c]; if (d > .004 || d < -.004) { G.va[c] += d * Math.min(1, dt * (want ? 14 : 9)); moving = true; } else G.va[c] = want; }
    let cp = 0; while (cp < cs.length && cp < P.length && cs[cp] === P[cp]) cp++;
    if (cs.length > cp) { moving = true; const goal = Math.max(0, cp - 1); disp.t = Math.max(goal, disp.t - Math.max(18, (disp.t - goal) * 16) * dt); if (disp.t <= goal + 1e-4 || !cp) { cs.length = cp; disp.t = goal; } }
    else { for (let i = cs.length; i < P.length; i++) cs.push(P[i]); const goal = Math.max(0, P.length - 1); if (disp.t < goal) { moving = true; disp.t = Math.min(goal, disp.t + Math.max(15, (goal - disp.t) * 20) * dt); } else disp.t = goal; }
    for (let i = parts.length - 1; i >= 0; i--) { const p = parts[i], age = T - p.t; if (age > p.life) { parts.splice(i, 1); continue; } if (age < 0) continue; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += (p.g || B.s * 4) * dt; const dr = 1 - dt * (p.drag || 1.5); p.vx *= dr; if (p.k === 'rib') p.vy *= dr; p.rot += p.vr * dt; }
    if (G.mode === 'demo') {
      if (!G.won) { G.demoT += dt; while (G.demoT > .13 && !G.won) { G.demoT -= .13; if (!P.length) startAt(L.sol[0]); else doStep(L.sol[P.length]); } }
      else if (T - G.wonT > 3.6) nextDemo();
    } else if (G.stuckT && !G.stuckSaid && T - G.stuckT > 1.1 && !drag) { G.stuckSaid = true; if (!G.tut) tip('No way on from here. Drag back, or tap an earlier patch.', 3400); const b = $('bhint'); b.classList.remove('nudge'); void b.offsetWidth; b.classList.add('nudge'); }
    if (G.ghost && T - G.ghost.t > 4) setGhost(null);
    if (G.won) {
      const w = T - G.wonT - HS;
      if (!G.burst && w > .6) { G.burst = true; if (G.mode !== 'demo') confetti(); }
      if (!G.bar && w > .9 && G.mode !== 'demo') showBar();
      if (w > .6 && w < 2.6 && Math.random() < dt * 6) { const c = P[Math.floor(Math.random() * P.length)], [x, y] = cellPos(c); parts.push({ k: 'star', x: x + (Math.random() - .5) * B.s * .6, y: y + (Math.random() - .5) * B.s * .6, vx: 0, vy: -B.s * .15, g: .001, rot: 0, vr: 1.5, t: T, life: .8, col: '#fff', sz: B.s * (.1 + Math.random() * .1) }); }
    }
    const zw = L.pull >= 0 && st.cnt[L.pull] ? 1 : 0; if (G.zipO !== zw) { G.zipO += (zw - G.zipO) * Math.min(1, dt * 8); if (Math.abs(zw - G.zipO) < .01) G.zipO = zw; moving = true; }
    G.moving = moving;
  }
  function ptsUpTo(full, t) {                                        // the first t segments of a line through the given points
    const n = Math.min(full.length, Math.floor(t + 1e-6) + 1), pts = full.slice(0, n), f = t - Math.floor(t + 1e-6);
    if (f > .002 && n < full.length && n) { const a = full[n - 1], b = full[n]; pts.push([a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]); }
    return pts;
  }
  // The line as it is drawn: broken where it goes down one buttonhole and comes up at another, and where a dye pot changes its colour.
  function threadRuns(cells, t, yo) {
    const L = G.L, n = Math.min(cells.length, Math.floor(t + 1e-6) + 1), runs = [], flat = [], cols = []; let cur = null, k = 0;
    for (let i = 0; i < n; i++) {
      const cl = cells[i], q = cellPos(cl), pt = [q[0], q[1] + yo];
      if (!cur || L.mate[cells[i - 1]] === cl) { cur = { pts: [pt], col: k, i0: i }; runs.push(cur); } else cur.pts.push(pt);
      if (L.dye[cl] && L.dye[cl] !== k) { k = L.dye[cl]; cur = { pts: [pt], col: k, i0: i }; runs.push(cur); }
      flat.push(pt); cols.push(k);
    }
    const f = t - Math.floor(t + 1e-6);
    if (f > .002 && n && n < cells.length && L.mate[cells[n - 1]] !== cells[n]) { const a = flat[n - 1], q = cellPos(cells[n]), pt = [a[0] + (q[0] - a[0]) * f, a[1] + (q[1] + yo - a[1]) * f]; cur.pts.push(pt); flat.push(pt); cols.push(k); }
    return { runs, flat, cols, dived: n > 1 && flat.length === n && L.mate[cells[n - 2]] === cells[n - 1] };
  }
  function splitDives(cells) { const L = G.L, out = []; let cur = null; for (let i = 0; i < cells.length; i++) { if (!cur || L.mate[cells[i - 1]] === cells[i]) { cur = []; out.push(cur); } cur.push(cells[i]); } return out; }
  function ring(c, p, yo) { const s = B.s, pu = .5 + .5 * Math.sin(T * 5); c.lineWidth = s * .055; c.strokeStyle = 'rgba(48,28,44,.6)'; c.beginPath(); c.arc(p[0], p[1] + yo, s * (.33 + pu * .05), 0, TAU); c.stroke(); c.strokeStyle = '#fff'; c.lineWidth = s * .035; c.setLineDash([s * .09, s * .07]); c.lineDashOffset = T * 14; c.stroke(); c.setLineDash([]); c.lineDashOffset = 0; }
  function chalk(c, pts, Wd, s, a, off) { c.globalAlpha = a; c.lineCap = 'round'; c.lineJoin = 'round'; tracePts(c, pts, s * .3); c.setLineDash([Wd * .55, Wd * .75]); c.lineDashOffset = off; c.strokeStyle = 'rgba(48,28,44,.62)'; c.lineWidth = Wd * .62; c.stroke(); c.strokeStyle = '#ffffff'; c.lineWidth = Wd * .36; c.stroke(); c.setLineDash([]); c.lineDashOffset = 0; c.globalAlpha = 1; }
  function draw() {
    const c = ctx; c.setTransform(DPR, 0, 0, DPR, 0, 0); c.clearRect(0, 0, W, H);
    const L = G.L, st = G.st, s = B.s, px = Math.round(s * DPR), col = G.coll.thr, N = L.w * L.h, age = T - G.t0, scl = G.scl, lift = G.lift;
    const w = G.won ? T - G.wonT - HS : -1, wl = w - .6, kl = G.won ? clamp(wl / .75) : 0, up = Math.sin(kl * PI), bcx = B.x0 + B.cols * s / 2, bcy = B.y0 + B.rows * s / 2;
    const g = s * .035, lip = s * .06, bw = s - 2 * g;
    if (G.won && wl > 0) {                                             // the finished quilt comes up off the mat as one piece
      c.fillStyle = `rgba(22,10,24,${.3 * clamp(wl / .25)})`; c.fill(B.paths.inner);
      c.save(); c.translate(0, s * (.09 + up * .24)); c.fillStyle = `rgba(18,8,20,${.3 + up * .12})`; c.fill(B.paths.tiles); c.restore();
    }
    c.save();
    if (G.won && kl > 0 && kl < 1 && !RM) { const k = 1 + B.liftK * up; c.translate(bcx, bcy - up * s * .1); c.rotate(-2 * PI / 180 * up * B.liftK / .06); c.scale(k, k); c.translate(-bcx, -bcy); }
    for (let pass = 0; pass < 2; pass++) for (let cl = 0; cl < N; cl++) {
      if (!L.type[cl]) {                                               // a solid thing stands in this gap
        if (pass && L.block[cl]) { const q = cellPos(cl), k = easeBack(clamp((age - .15 - ((q[0] - B.x0) + (q[1] - B.y0)) / s * .035) / .4)), dp = (T - G.denyT[cl]) / .32, dxk = dp > 0 && dp < 1 ? Math.sin(dp * 26) * s * .07 * (1 - dp) : 0; if (k > .02) c.drawImage(blockSprite(G.coll, L.block[cl], px), q[0] - s * k / 2 + dxk, q[1] - s * k / 2, s * k, s * k); }
        continue;
      }
      const [x, y] = cellPos(cl);
      if (!pass) {
        let k = easeBack(clamp((age - ((x - B.x0) + (y - B.y0)) / s * .035) / .4)); const q = (T - G.popT[cl]) / .36;
        if (q > 0 && q < 1) k *= q < .25 ? 1 - .035 * Math.sin(q / .25 * PI) : 1 + .09 * Math.sin((q - .25) / .75 * PI) * (1 - (q - .25) * .5);     // dips under the needle, then springs up
        let lf = G.va[cl] * .03;
        if (G.won && w > 0) { const q2 = (w - (G.ord[cl] - 1) * G.rip / L.total) / .3; if (q2 > 0) { k *= 1 + .042 * easeOut(clamp(q2)) + (q2 < 1 ? .1 * Math.sin(q2 * PI) : 0); if (q2 < 1) lf += Math.sin(q2 * PI) * .08; } }   // settles a little larger: the gaps close
        scl[cl] = k; lift[cl] = lf;
        if (k > .02 && !(G.won && wl > 0)) { c.fillStyle = 'rgba(28,12,24,.3)'; const sw = bw * k, off = s * (.05 + lf * 1.6); rr(c, x - sw / 2, y - sw / 2 + lip * .6 + off, sw, sw - lip * .4, sw * .2); c.fill(); }
        continue;
      }
      const k = scl[cl]; if (k <= .02) continue;
      let dxk = 0; const dp = (T - G.denyT[cl]) / .32; if (dp > 0 && dp < 1) dxk = Math.sin(dp * 26) * s * .09 * (1 - dp);
      const sz = s * k, tx = x - sz / 2 + dxk, ty = y - sz / 2 - lift[cl] * s, va = G.va[cl], cross = L.type[cl] === 2, sewn = st.cnt[cl] > 0, pw = (T - G.popT[cl]) / .13, d = G.ent[cl];
      const rb = ribOf(cl), mus = sprite(G.coll, 'm', px, cross, marked(cl), rb), prt = sprite(G.coll, fabOf(cl), px, cross, false, rb);
      if (sewn && pw < 1 && d >= 0) {                                  // the print wipes in from the side the needle came in
        c.drawImage(mus, tx, ty, sz, sz); const p = clamp(pw), sd = shownDir(d), n = prt.width;
        if (p > .03) { if (sd === 1) c.drawImage(prt, 0, 0, n * p, n, tx, ty, sz * p, sz); else if (sd === 3) c.drawImage(prt, n * (1 - p), 0, n * p, n, tx + sz * (1 - p), ty, sz * p, sz); else if (sd === 2) c.drawImage(prt, 0, 0, n, n * p, tx, ty, sz, sz * p); else c.drawImage(prt, 0, n * (1 - p), n, n * p, tx, ty + sz * (1 - p), sz, sz * p); }
      } else { if (va < .995) c.drawImage(mus, tx, ty, sz, sz); if (va > .005) { c.globalAlpha = va; c.drawImage(prt, tx, ty, sz, sz); c.globalAlpha = 1; } }
      const my = y - lip / 2 - lift[cl] * s, mx = x + dxk, ms = s * k;
      if (va > .2 && !cross && !rb) { c.globalAlpha = va; c.drawImage(pucker(), mx - ms * .34, my - ms * .34, ms * .68, ms * .68); c.globalAlpha = 1; }   // the pucker where the thread pulls the cloth down
      if (L.way[cl] >= 0 && va < .6) mChev(c, mx, my, ms, shownDir(L.way[cl]), 1 - va);
      if (cross) mSeg(c, mx, my, ms, st.cnt[cl]);
      if (L.mate[cl] >= 0) mHole(c, mx, my, ms, G.pair[cl] ? 1 : 0, G.coll.acc, sewn);
      if (L.tint[cl]) mTint(c, mx, my, ms, L.tint[cl], G.dyes[L.tint[cl]], 1 - va * .8);
      if (cl === L.start && !st.path.length) { const pu = T - G.pulseT < 6 ? .5 + .5 * Math.sin(T * 4.2) : .3; c.strokeStyle = rgba(col, .75 - pu * .45); c.lineWidth = s * .04; c.beginPath(); c.arc(mx, my, ms * (.25 + pu * .09), 0, TAU); c.stroke(); mKnot(c, mx, my, ms, col); }
    }
    for (let cl = 0; cl < N; cl++) {                                   // piped seams, and once the quilt is won, the joins between neighbours
      if (!L.type[cl]) continue; const a = cellPos(cl), k = Math.min(1, scl[cl]);
      for (const [nb, wall] of [[cl + 1, L.wr[cl]], [cl + L.w, L.wd[cl]]]) {
        if (nb >= N || !L.type[nb] || (nb === cl + 1 && cl % L.w === L.w - 1)) continue; const b = cellPos(nb), mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2 - lip / 2, upright = Math.abs(b[0] - a[0]) > 1;
        if (wall) { if (k > .5) mWall(c, mx, my, s * k, upright, G.coll.acc); }
        else if (G.won && w > G.rip) { c.strokeStyle = `rgba(35,15,28,${.5 * clamp((w - G.rip) / .3)})`; c.lineWidth = Math.max(1.5, s * .04); c.lineCap = 'round'; c.beginPath(); if (upright) { c.moveTo(mx, my - s * .33); c.lineTo(mx, my + s * .33); } else { c.moveTo(mx - s * .36, my + lip * .4); c.lineTo(mx + s * .36, my + lip * .4); } c.stroke(); }
      }
    }
    if (L.zip) { const z = L.zip, stp = z.v ? L.w : 1, a = cellPos(z.c), b = cellPos(z.c + (z.k - 1) * stp), e = cellPos(z.c + (z.v ? 1 : L.w)), k = Math.min(1, scl[z.c]); if (k > .5) mZip(c, (a[0] + b[0] + e[0] - a[0]) / 2, (a[1] + b[1] + e[1] - a[1]) / 2 - lip / 2, s * k, Math.abs(b[0] - a[0]) < 1, z.k, G.zipO); }
    if (G.won && w > 1.2) {                                           // last of all a binding is stitched round the edge: the quilt is finished
      const pr = clamp((w - 1.2) / 1.1), bl = B.bind.len, bp = B.bind.path; c.lineCap = 'butt'; c.lineJoin = 'round';
      c.setLineDash([bl * pr, bl * 2]); c.strokeStyle = rgba(dark(G.coll.mat, .5), .9); c.lineWidth = s * .16; c.stroke(bp); c.strokeStyle = lite(G.coll.mat, .3); c.lineWidth = s * .11; c.stroke(bp);
      const a = s * .09, b2 = s * .075, pat = []; if (pr < 1) { for (let q = 0; q + a + b2 < bl * pr && pat.length < 900; q += a + b2) pat.push(a, b2); pat.push(0, bl * 2); } else pat.push(a, b2);
      c.setLineDash(pat); c.strokeStyle = col; c.lineWidth = Math.max(1.5, s * .04); c.stroke(bp); c.setLineDash([]);
    }
    const h = G.hint, yo = -lip / 2 - s * .03, Wd = Math.max(6, s * .2) * (G.won && w > 0 && w < .35 ? 1 - .15 * Math.sin(w / .35 * PI) : 1);
    const at = cl => { const p = cellPos(cl); return [p[0], p[1] + yo]; }, TR = threadRuns(disp.cells, disp.t, yo), pts = TR.flat, dyes = G.dyes;
    const la = clamp(2.6 - (T - G.linkT));                              // for a moment each pair of buttonholes is joined by a chalked arc
    if (la > 0) for (let cl = 0; cl < N; cl++) { const m = L.mate[cl]; if (m <= cl || st.cnt[cl]) continue; const a = at(cl), b = at(m), mx = (a[0] + b[0]) / 2 + (b[1] - a[1]) * .22, my = (a[1] + b[1]) / 2 - (b[0] - a[0]) * .22; c.globalAlpha = la; c.lineCap = 'round'; c.setLineDash([s * .08, s * .1]); c.lineDashOffset = -T * 20; c.beginPath(); c.moveTo(a[0], a[1]); c.quadraticCurveTo(mx, my, b[0], b[1]); c.strokeStyle = 'rgba(48,28,44,.6)'; c.lineWidth = s * .09; c.stroke(); c.strokeStyle = '#fff'; c.lineWidth = s * .05; c.stroke(); c.setLineDash([]); c.lineDashOffset = 0; c.globalAlpha = 1; }
    const gh = G.ghost; if (gh) { const ga = clamp(4 - (T - gh.t)) * .85, parts2 = splitDives(gh.cells.slice(Math.max(0, gh.keep - 1))); let drew = false; for (const pc of parts2) if (pc.length > 1) { chalk(c, pc.map(at), Wd, s, ga, 0); drew = true; } if (!drew && gh.cells.length) ring(c, cellPos(gh.cells[0]), yo); }
    if (pts.length > 1) {
      for (const r of TR.runs) if (r.pts.length > 1) strokeThread(c, r.pts, Wd, dyes[r.col], s);
      const cs = disp.cells, seen = new Set();                        // where the line crosses itself, the later pass lies on top
      for (let i = 1; i < pts.length - 1 && i < cs.length; i++) { const cl = cs[i]; if (L.type[cl] !== 2) continue; if (seen.has(cl)) { const a = pts[i - 1], b = pts[i], e = pts[i + 1], seg = [[(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], b, [(b[0] + e[0]) / 2, (b[1] + e[1]) / 2]]; c.save(); c.lineCap = 'butt'; c.strokeStyle = 'rgba(30,12,24,.32)'; c.lineWidth = Wd * 1.5; c.beginPath(); c.moveTo(seg[0][0], seg[0][1]); c.lineTo(seg[2][0], seg[2][1]); c.stroke(); c.restore(); strokeThread(c, seg, Wd, dyes[TR.cols[i]], s); } seen.add(cl); }
      if (h && h.kind === 'back' && h.keep < st.path.length) for (const r of TR.runs) { const sub = r.pts.slice(Math.max(0, h.keep - 1 - r.i0)); if (sub.length > 1) { tracePts(c, sub, s * .3); c.strokeStyle = `rgba(255,248,234,${.45 + .3 * Math.sin(T * 6)})`; c.lineWidth = Wd * .8; c.setLineDash([Wd * .5, Wd * .9]); c.lineDashOffset = T * 26; c.stroke(); c.setLineDash([]); c.lineDashOffset = 0; } }
      if (G.won && w > 0 && w < G.rip + .3) for (const r of TR.runs) { if (r.pts.length < 2) continue; tracePts(c, r.pts, s * .3); const len = st.path.length * s; c.setLineDash([s * 1.6, len * 3]); c.lineDashOffset = s * 1.6 - w / (G.rip + .2) * (len + s * 1.6) + r.i0 * s; c.strokeStyle = 'rgba(255,255,255,.75)'; c.lineWidth = Wd * .5; c.stroke(); c.setLineDash([]); c.lineDashOffset = 0; }
    }
    if (pts.length) startKnot(c, pts[0], Wd, col, s);
    for (let cl = 0; cl < N; cl++) {                                   // marks that stay readable above the thread
      if (!L.type[cl] || scl[cl] < .05) continue; const [x, y] = cellPos(cl), my = y - lip / 2 - lift[cl] * s, ms = s * Math.min(1.1, scl[cl]);
      if (L.way[cl] >= 0 && G.va[cl] >= .6) mChev(c, x, my, ms, shownDir(L.way[cl]), .6 * G.va[cl], true);
      if (L.pin[cl]) mPin(c, x, my, scl[cl] > .9 ? Math.max(ms, 44) : ms, L.pin[cl], st.cnt[cl] > 0);   // never too small to read its number
      if (L.dye[cl]) mPot(c, x, my, ms, L.dye[cl], dyes[L.dye[cl]], st.cnt[cl] > 0);
      if (cl === L.pull) mPull(c, x, my - ms * .08, ms, st.cnt[cl] > 0);
      if (cl === L.end) mButton(c, x, my, ms, st.cnt[cl] > 0 && disp.t >= st.path.length - 1.2, col);
    }
    if (h && (h.kind === 'go' || !st.path.length || h.keep === 0)) {   // chalked stitches ahead
      const a = clamp((T - h.t) / .3), hc = (st.path.length && h.kind === 'go' ? [st.path[st.path.length - 1]] : []).concat(h.steps), pcs = splitDives(hc);
      if (h.kind === 'go' && a > 0) pcs.forEach((pc, i) => {
        const hp = pc.map(at); if (!i && st.path.length && pts.length) hp[0] = pts[pts.length - 1];
        if (hp.length < 2) { if (i) { c.globalAlpha = a; ring(c, cellPos(pc[0]), yo); c.globalAlpha = 1; } return; }
        chalk(c, hp, Wd, s, a, -T * 22); if (i < pcs.length - 1) return; c.globalAlpha = a;
        const e = hp[hp.length - 1], f = hp[hp.length - 2], an = Math.atan2(e[1] - f[1], e[0] - f[0]); c.save(); c.translate(e[0], e[1]); c.rotate(an); c.beginPath(); c.moveTo(s * .2, 0); c.lineTo(-s * .04, -s * .15); c.lineTo(-s * .04, s * .15); c.closePath(); c.fillStyle = '#fff'; c.strokeStyle = 'rgba(48,28,44,.7)'; c.lineWidth = Math.max(1.5, s * .03); c.fill(); c.stroke(); c.restore(); c.globalAlpha = 1;
      });
      if (!st.path.length || h.kind === 'back') ring(c, cellPos(h.kind === 'back' ? L.sol[0] : h.steps[0]), yo);
    }
    if (h && h.kind === 'back' && h.keep > 0 && st.path.length > h.keep) ring(c, cellPos(st.path[h.keep - 1]), yo);
    if (pts.length && !(G.won && w > .5)) {
      const e = pts[pts.length - 1]; let want = TR.dived ? needleAng : -PI / 4; if (pts.length > 1 && !TR.dived) { const f = pts[pts.length - 2]; if (Math.hypot(e[0] - f[0], e[1] - f[1]) > .5) want = Math.atan2(e[1] - f[1], e[0] - f[0]); }
      let d = want - needleAng; while (d > PI) d -= TAU; while (d < -PI) d += TAU; needleAng += d * .35;
      const wob = G.stuckT && T - G.stuckT > .5 && T - G.stuckT < 2.2 ? Math.sin(T * 9) * .07 : 0, fly = G.won && w > 0 ? easeOut(clamp(w / .5)) : 0, an = needleAng + wob - fly * 1.2, Ln = s * .95;
      drawNeedle(c, e[0] + Math.cos(an) * Ln * .07 + fly * s * .5, e[1] + Math.sin(an) * Ln * .07 - s * .04 - fly * s * 1.3, an, s * (1 + fly * .5), 1 - fly);
    }
    if (G.won && wl > .05 && wl < .75) {                               // one sweep of light across the finished quilt
      const ks = (wl - .05) / .7, bh = B.rows * s, x0 = B.x0 - s * 1.2 - .6 * bh, xx = x0 + (B.cols * s + s * 2.4 + .6 * bh) * ks;
      c.save(); c.clip(B.paths.tiles); c.transform(1, 0, -.6, 1, .6 * (B.y0 + bh), 0); const sg = c.createLinearGradient(xx - s * 1.1, 0, xx + s * 1.1, 0); sg.addColorStop(0, 'rgba(255,255,255,0)'); sg.addColorStop(.5, 'rgba(255,255,255,.5)'); sg.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = sg; c.fillRect(xx - s * 1.1, B.y0 - s, s * 2.2, bh + s * 2); c.restore();
    }
    c.restore();
    const tu = G.tut;                                                  // a ghost fingertip showing the drag
    if (tu && T > tu.t) {
      const seg = .3, dur = (tu.cells.length - 1) * seg + 1.1, u = (T - tu.t) % dur, f = clamp((u - .35) / seg, 0, tu.cells.length - 1), i = Math.min(tu.cells.length - 2, Math.floor(f)), a = cellPos(tu.cells[i]), b = cellPos(tu.cells[i + 1]), fr = f - i;
      const x = a[0] + (b[0] - a[0]) * fr, y = a[1] + (b[1] - a[1]) * fr + s * .12, al = clamp(u / .25) * clamp((dur - u) / .3), pr = u < .35 ? 1.25 - .25 * clamp(u / .35) : 1, r = clamp(s * .3, 15, 26) * pr;
      c.globalAlpha = al; c.fillStyle = 'rgba(40,20,36,.22)'; c.beginPath(); c.arc(x + 2, y + 5, r, 0, TAU); c.fill();
      const fg = c.createRadialGradient(x - r * .3, y - r * .35, r * .1, x, y, r); fg.addColorStop(0, 'rgba(255,255,255,.95)'); fg.addColorStop(1, 'rgba(255,240,225,.7)'); c.fillStyle = fg; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); c.strokeStyle = 'rgba(59,43,58,.7)'; c.lineWidth = 2; c.stroke(); c.globalAlpha = 1;
    }
  }
  let fxDirty = false;
  function drawFx() {
    const c = fxx; if (!parts.length && !fxDirty) return; c.setTransform(DPR, 0, 0, DPR, 0, 0); c.clearRect(0, 0, W, H); fxDirty = parts.length > 0;
    for (const p of parts) {
      const a = T - p.t; if (a < 0) continue; const al = clamp(1 - a / p.life) * (p.k === 'star' ? Math.sin(clamp(a / p.life) * PI) : 1); c.save(); c.translate(p.x, p.y); c.rotate(p.rot); c.globalAlpha = Math.min(1, al * 1.8);
      if (p.k === 'lint') { c.strokeStyle = p.col; c.lineWidth = Math.max(1.5, p.sz * .5); c.lineCap = 'round'; c.beginPath(); c.moveTo(-p.sz, 0); c.lineTo(p.sz, 0); c.stroke(); }
      else if (p.k === 'star') { c.fillStyle = '#fff'; c.beginPath(); for (let i = 0; i < 8; i++) { const r = i & 1 ? p.sz * .28 : p.sz, an = i * PI / 4; c.lineTo(Math.cos(an) * r, Math.sin(an) * r); } c.fill(); }
      else if (p.k === 'rib') {                                         // a length of thread, curling as it falls
        c.lineCap = 'round'; c.lineJoin = 'round'; c.beginPath(); for (let i = 0; i <= 12; i++) { const u = i / 12 - .5; c.lineTo(u * p.sz, Math.sin(i * .8 + a * 5 + p.ph) * p.sz * .16 * (1 + a * .3)); }
        c.strokeStyle = dark(p.col, .4); c.lineWidth = 6; c.stroke(); c.strokeStyle = p.col; c.lineWidth = 4.2; c.stroke(); c.strokeStyle = rgba(lite(p.col, .7), .8); c.lineWidth = 1.6; c.setLineDash([3, 4]); c.stroke(); c.setLineDash([]);
      } else {
        const z = p.sz, sq = Math.cos(a * 7 + p.rot); c.scale(1, .35 + .65 * Math.abs(sq)); c.fillStyle = p.col;
        if (p.k === 'btn') { c.beginPath(); c.arc(0, 0, z * .55, 0, TAU); c.fill(); c.strokeStyle = 'rgba(40,20,30,.35)'; c.lineWidth = 1.2; c.stroke(); c.fillStyle = 'rgba(40,20,30,.6)'; for (const [u, v] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { c.beginPath(); c.arc(u * z * .18, v * z * .18, z * .09, 0, TAU); c.fill(); } }
        else { c.beginPath(); if (p.k === 'tri') { c.moveTo(-z * .6, z * .5); c.lineTo(z * .6, z * .5); c.lineTo(0, -z * .6); } else c.rect(-z / 2, -z / 2, z, z); c.closePath(); c.fill(); c.strokeStyle = 'rgba(40,20,30,.3)'; c.lineWidth = 1; c.stroke(); c.strokeStyle = p.col === '#fff8ea' ? 'rgba(120,95,70,.7)' : 'rgba(255,255,255,.8)'; c.lineWidth = 1.3; c.setLineDash([3, 2.5]); c.beginPath(); if (p.k === 'tri') { c.moveTo(-z * .38, z * .36); c.lineTo(z * .38, z * .36); c.lineTo(0, -z * .36); c.closePath(); } else c.rect(-z * .34, -z * .34, z * .68, z * .68); c.stroke(); c.setLineDash([]); }
      }
      c.restore();
    }
  }
  let lastT = performance.now(), introKind = '', dirty = true, frameN = 0, demoDt = 0;
  function busy() { return G.mode === 'demo' || parts.length > 0 || G.moving || !!G.hint || !!G.ghost || !!G.tut || (G.won && T - G.wonT < 4.2) || T < wakeUntil || T - G.t0 < 1.4 || T - G.linkT < 2.8 || (G.L.start >= 0 && !G.st.path.length && T - G.pulseT < 6) || (G.stuckT && T - G.stuckT < 2.3); }
  function frame(now) {
    const dt = Math.min(.05, Math.max(0, (now - lastT) / 1000)); lastT = now; T += dt;
    if (G && B) {
      const b = busy();
      if (b && G.mode === 'demo' && (frameN++ & 1) && !G.won) { demoDt += dt; }                               // the front-page quilt sews itself at half the frame rate
      else if (b || dirty) { update(dt + demoDt); demoDt = 0; draw(); drawFx(); dirty = b; }                  // nothing moving: one last frame, then nothing is drawn at all
    }
    if (introKind) introAnim();
    requestAnimationFrame(frame);
  }

  // ---------- screens ----------
  const DEMOS = [13, 6, 21, 34, 10, 26, 18]; let demoI = 0;
  function nextDemo() { const n = DEMOS[demoI++ % DEMOS.length]; newGame('demo', R.level(n), S.done + 1 > 1 ? S.done + 1 : n, 0); }
  function showHome() {
    if (G && G.mode !== 'demo') storeProg();
    homeOn = true; fitOver = null; $('game').classList.add('hide'); $('levels').classList.remove('show'); for (const o of document.querySelectorAll('.ov.show')) o.classList.remove('show'); $('home').classList.add('show'); syncBlocked(); clearTip(); introKind = '';
    $('playtxt').textContent = S.done === 0 ? 'Start sewing' : 'Sew quilt ' + (S.done + 1);
    const td = today();
    $('dailysub').textContent = dateText(td) + (S.daily.last === td ? ' \u00b7 sewn' : '');
    $('listsub').textContent = S.done + ' sewn';
    $('note').textContent = saveNote === 'damaged' ? 'The saved progress could not be read, so this is a fresh start.' : saveNote === 'restored' ? 'The saved progress was damaged; an earlier copy was restored.' : '';
    setSnd(); nextDemo();
  }
  function setSnd() { const t = S.snd ? 'Sound on' : 'Sound off'; $('hsnd').textContent = t; $('msnd').textContent = t; $('mvib').textContent = S.vib ? 'Buzz on' : 'Buzz off'; if (master && AC) { master.gain.cancelScheduledValues(AC.currentTime); master.gain.setValueAtTime(master.gain.value, AC.currentTime); master.gain.linearRampToValueAtTime(S.snd ? .9 : 0, AC.currentTime + .03); } }
  function toggleSnd() { S.snd = !S.snd; save(); setSnd(); if (S.snd) audio(); }
  // The name is one unbroken line of stitching through all ten letters, from a knot to the needle: the game in a word.
  function buildLogo() {
    const E = 'c8,-3 16,-11 16,-19c0,-9 -12,-8 -12,4c0,9 5,15 12,15c4,0 7,-1 10,0', EH = 'c6,3 14,6 16,1c0,-9 -12,-8 -12,4c0,9 5,15 12,15c4,0 7,-1 10,0';
    const D = 'c6,0 14,0 18,-10c0,-12 -18,-14 -18,6c0,6 12,6 18,-6l0,-44l0,48c0,5 3,6 8,6', L = 'c6,-4 12,-30 12,-46c0,-10 -8,-10 -8,0c0,14 0,34 0,40c0,5 3,6 8,6';
    const Wg = 'c2,-8 3,-18 3,-26c0,16 2,26 8,26c6,0 8,-14 8,-26c0,16 2,26 8,26c6,0 8,-14 8,-26c1,6 5,8 9,6', Ng = 'c2,-8 3,-18 3,-26l0,26c0,-14 5,-26 12,-26c8,0 8,10 8,20c0,5 3,6 8,6';
    const d = 'M0,-50l0,50c0,-30 8,-50 20,-50c12,0 13,18 13,50c0,0 3,0 6,0' + E + E + D + L + E + Wg + EH + Ng + D + 'c20,2 38,-4 52,-18', endX = 39 + 26 + 26 + 26 + 12 + 26 + 44 + 26 + 31 + 26 + 52;
    $('logo').innerHTML = `<g transform="rotate(-1.6 235 60)"><rect class="labsh" x="6" y="9" width="458" height="104" rx="18"/><rect class="lab" x="4" y="4" width="458" height="104" rx="18"/><path class="labst" d="M24 12H442A12 12 0 0 1 454 24V88A12 12 0 0 1 442 100H24A12 12 0 0 1 12 88V24A12 12 0 0 1 24 12z"/>`
      + `<g transform="translate(26 88) scale(1.26)"><path class="un" transform="translate(0 2)" d="${d}"/><path class="mn" d="${d}"/><path class="ply" d="${d}"/><path class="hl" transform="translate(-1 -1.3)" d="${d}"/><circle class="kn" cx="0" cy="-50" r="5.4"/>`
      + `<g transform="translate(${endX} -18) rotate(-38)"><path class="nd" d="M-5 0C6-3 26-2 38 0C26 2 6 3-5 0z"/><ellipse cx="2" cy="0" rx="3.6" ry="1" class="eye"/></g></g></g>`
      + `<path class="sw" d="M30 134c70 14 120-12 180-4s110 12 170-6"/>`;
  }
  const INTRO = {
    block: ['Things in the way', 'Pincushions, thimbles and spools are solid. Sew round them.'],
    button: ['The button', 'The button goes on last. Finish your line on it.'],
    chev: ['Chevron patches', 'Enter a chevron patch only the way its arrows point.'],
    hole: ['Buttonholes', 'Go down one buttonhole and the thread comes up at its twin.'],
    pins: ['Numbered pins', 'Pass the pins in order: 1, then 2, then 3.'],
    seam: ['The piped seam', 'The thread cannot cross a piped seam. Go round it.'],
    dye: ['Dye pots', 'A dye pot colours the thread. A tinted patch takes only thread of its colour.'],
    cross: ['The crossover', 'Sewn twice, straight through: once across, once up and down.'],
    zip: ['The zip', 'The zip is shut until its pull patch is sewn.'],
    cord: ['Corduroy', 'Sew corduroy along its ribs, straight through.']
  };
  // A small looping picture of the thread obeying each rule, and where there is one, of the needle being refused.
  // runs: lines sewn one after another; a run given as {p, col, cont} is dyed thread, or carries on a line that went under.
  const ROW = [[0, 0], [1, 0], [2, 0]], ROW2 = [[0, 1], [1, 1], [2, 1]];
  const SCENES = {
    knot: { rows: 1, tiles: ROW, mark: { 0: ['knot'] }, runs: [ROW] }, button: { rows: 1, tiles: ROW, mark: { 2: ['button'] }, runs: [ROW] },
    block: { rows: 2, tiles: [[0, 0], [1, 0], [2, 0], [0, 1], [2, 1]], block: [1, 1], runs: [[[0, 1], [0, 0], [1, 0], [2, 0], [2, 1]]], deny: { from: [0, 1], dir: [1, 0], shake: 'block' } },
    chev: { rows: 1, tiles: ROW, mark: { 1: ['chev'] }, runs: [ROW], deny: { from: [2, 0], dir: [-1, 0], shake: 1 } }, pins: { rows: 1, tiles: ROW, mark: { 0: ['pin', 1], 1: ['pin', 2], 2: ['pin', 3] }, runs: [ROW] },
    hole: { rows: 2, tiles: ROW.concat(ROW2), mark: { 2: ['hole'], 3: ['hole'] }, runs: [ROW, { p: ROW2, cont: true }], gap: .08 },
    dye: { rows: 2, tiles: [[.5, 0], [1.5, 0], [.5, 1], [1.5, 1]], mark: { 1: ['tint'], 2: ['pot'] }, runs: [[[.5, 0], [.5, 1]], { p: [[.5, 1], [1.5, 1], [1.5, 0]], col: 1, cont: true }], gap: 0, deny: { from: [.5, 0], dir: [1, 0], shake: 1 } },
    cross: { rows: 3, tiles: [[1, 0], [0, 1], [1, 1], [2, 1], [1, 2]], cross: 2, runs: [[[0, 1], [1, 1], [2, 1]], [[1, 0], [1, 1], [1, 2]]] },
    seam: { rows: 2, tiles: [[.5, 0], [1.5, 0], [.5, 1], [1.5, 1]], wall: [1, 0], runs: [[[.5, 0], [.5, 1], [1.5, 1], [1.5, 0]]], deny: { from: [.5, 0], dir: [1, 0], shake: 'wall' } },
    zip: { rows: 2, tiles: [[.5, 0], [1.5, 0], [.5, 1], [1.5, 1]], zip: [1, 0], pull: 2, mark: { 2: ['pull'] }, runs: [[[1.5, 1], [.5, 1], [.5, 0], [1.5, 0]]], deny: { from: [.5, 0], dir: [1, 0], shake: 'zip' } },
    cord: { rows: 2, tiles: [[1, 0], [0, 1], [1, 1], [2, 1]], rib: 2, runs: [[[0, 1], [1, 1], [2, 1]]], deny: { from: [1, 0], dir: [0, 1], shake: 2 } }
  };
  let introT0 = 0, introZ = 0;
  function introAnim() {
    const sc = SCENES[introKind], el = $('introic'), c = el.getContext('2d'), u = 96, o = 18, coll = G.coll, dyes = dyesOf(coll), P = p => [o + p[0] * u + u / 2, o + p[1] * u + u / 2 - 5], seg = .42;
    const runs = sc.runs.map(r => Array.isArray(r) ? { p: r } : r);
    let dur = .3; const starts = runs.map(r => { const t = dur; dur += (r.p.length - 1) * seg + (r.cont ? (sc.gap === undefined ? .35 : sc.gap) : .35); return t; }); const hold = dur + .7, total = hold + (sc.deny ? 1.6 : 0), t = (T - introT0) % total, phaseB = sc.deny && t > hold;
    c.clearRect(0, 0, el.width, el.height);
    const prog = runs.map((r, i) => phaseB ? 0 : clamp((t - starts[i]) / seg, 0, r.p.length - 1)), sewn = sc.tiles.map(tl => runs.reduce((n, r, i) => n + (r.p.some((p, j) => p[0] === tl[0] && p[1] === tl[1] && prog[i] >= j - .45 && (j > 0 || t > starts[i]) && !(r.cont && j === 0 && r.col)) ? 1 : 0), 0));
    let sh = 0; if (phaseB) { const q = (t - hold - .6) / .4; if (q > 0 && q < 1) sh = Math.sin(q * 26) * 8 * (1 - q); }
    const shk = k => sc.deny && sc.deny.shake === k ? sh : 0;
    sc.tiles.forEach((tl, i) => {
      const x = o + tl[0] * u + shk(i), cr = sc.cross === i, rb = sc.rib === i ? 2 : 0, mk = sc.mark && sc.mark[i]; c.fillStyle = 'rgba(28,12,24,.25)'; rr(c, x + 5, o + tl[1] * u + 11, u - 10, u - 12, 18); c.fill();
      c.drawImage(sprite(coll, sewn[i] ? i % 3 : 'm', u, cr, !!mk, rb), x, o + tl[1] * u);
      const m = P(tl), k = mk && mk[0]; if (k === 'chev' && !sewn[i]) mChev(c, m[0] + shk(i), m[1], u, 1, 1); if (k === 'knot' && !sewn[i]) mKnot(c, m[0], m[1], u, coll.thr); if (cr) mSeg(c, m[0], m[1], u, sewn[i]);
      if (k === 'hole') mHole(c, m[0], m[1], u, 0, coll.acc, sewn[i] > 0); if (k === 'tint') mTint(c, m[0] + shk(i), m[1], u, 1, dyes[1], sewn[i] ? .2 : 1);
    });
    if (sc.block) { const m = P(sc.block); c.drawImage(blockSprite(coll, 1, u), m[0] - u / 2 + shk('block'), m[1] - u * .47 + 2); }
    if (sc.wall) { const m = P(sc.wall); mWall(c, m[0] + shk('wall'), m[1], u, true, coll.acc); }   // P of the wall's square is already the shared edge
    if (sc.zip) { const m = P(sc.zip), want = sewn[sc.pull] ? 1 : 0; introZ += (want - introZ) * .2; mZip(c, m[0] + shk('zip'), m[1], u, true, 1, introZ); }
    if (sc.mark && sc.tiles.some((tl, i) => sc.mark[i] && sc.mark[i][0] === 'hole') && !phaseB) { const hs = sc.tiles.filter((tl, i) => sc.mark[i] && sc.mark[i][0] === 'hole').map(P), a = hs[0], b = hs[1]; c.globalAlpha = .55; c.setLineDash([8, 9]); c.lineDashOffset = -T * 20; c.lineCap = 'round'; c.beginPath(); c.moveTo(a[0], a[1]); c.quadraticCurveTo((a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + 26, b[0], b[1]); c.strokeStyle = 'rgba(48,28,44,.7)'; c.lineWidth = 7; c.stroke(); c.strokeStyle = '#fff'; c.lineWidth = 3.5; c.stroke(); c.setLineDash([]); c.globalAlpha = 1; }
    runs.forEach((r, i) => { if (phaseB || t < starts[i]) return; const pts = ptsUpTo(r.p.map(P), prog[i]); if (pts.length > 1) strokeThread(c, pts, 19, dyes[r.col || 0], u); if (!r.cont) startKnot(c, pts[0], 19, coll.thr, u); });
    sc.tiles.forEach((tl, i) => { const mk = sc.mark && sc.mark[i], m = P(tl); if (!mk) return; if (mk[0] === 'pin') mPin(c, m[0], m[1], u, mk[1], sewn[i] > 0); if (mk[0] === 'button') mButton(c, m[0], m[1], u, sewn[i] > 0 && prog[0] >= 1.9, coll.thr); if (mk[0] === 'chev' && sewn[i]) mChev(c, m[0], m[1], u, 1, .6, true); if (mk[0] === 'pot') mPot(c, m[0], m[1], u, 1, dyes[1], sewn[i] > 0); if (mk[0] === 'pull') mPull(c, m[0], m[1] - 8, u, sewn[i] > 0); });
    if (phaseB) { const dn = sc.deny, a = P(dn.from), q = clamp((t - hold - .35) / .25) - clamp((t - hold - .7) / .25), al = clamp((t - hold) / .2) * clamp((total - t) / .2), k = 8 + q * 30; c.globalAlpha = al; startKnot(c, a, 19, coll.thr, u); drawNeedle(c, a[0] + dn.dir[0] * k, a[1] + dn.dir[1] * k - 4, Math.atan2(dn.dir[1], dn.dir[0]), u, 1); c.globalAlpha = 1; }
    else { let i = runs.length - 1; while (i > 0 && t < starts[i]) i--; if (t >= starts[i]) { const pts = ptsUpTo(runs[i].p.map(P), prog[i]), e = pts[pts.length - 1], f = pts.length > 1 ? pts[pts.length - 2] : [e[0] - 1, e[1]], an = Math.atan2(e[1] - f[1], e[0] - f[0]); drawNeedle(c, e[0] + Math.cos(an) * 6, e[1] + Math.sin(an) * 6 - 4, an, u, clamp((hold - t) / .3)); } }
  }
  function showIntro(k) { const el = $('introic'), rows = SCENES[k].rows; el.width = 324; el.height = 36 + rows * 96; el.style.maxWidth = rows === 1 ? '300px' : rows === 2 ? '250px' : '230px'; introKind = k; introT0 = T; introZ = 0; $('introh').textContent = INTRO[k][0]; $('introp').textContent = INTRO[k][1]; show('intro'); }
  function closeIntro() { close('intro'); introKind = ''; if (G && G.mode !== 'demo' && !G.st.path.length) { G.hint = { kind: 'go', steps: [G.L.start], fresh: true, t: T }; G.pulseT = T; G.linkT = T; wake(); } }   // and the place to begin is ringed
  function showHow() {
    const coll = G ? G.coll : COLL[0], row = (k, t) => `<div class="hw"><img alt="" src="${iconURL(k, coll)}"><span>${t}</span></div>`;
    $('howlist').innerHTML = row('knot', '<b>Start at the knot</b> and drag <b>one line through every patch</b>: up, down, left or right, never slantwise.') + row('back', '<b>Drag back</b> to unpick. <b>Tap</b> a sewn patch to cut back to it; Undo puts it back.') + row('hint', '<b>Hint</b> chalks the next stitches, or rings the patch to unpick to. It is always free.')
      + Object.keys(INTRO).map(k => row(k, '<b>' + INTRO[k][0] + '.</b> ' + INTRO[k][1])).join('');
    show('how');
  }
  function rosette(col, num) {
    let pet = ''; for (let i = 0; i < 18; i++) { const a = i * TAU / 18; pet += `<circle cx="${(75 + Math.cos(a) * 49).toFixed(1)}" cy="${(70 + Math.sin(a) * 49).toFixed(1)}" r="12.5" fill="${i & 1 ? lite(col, .25) : col}"/>`; }
    let pl = ''; for (let i = 0; i < 18; i++) { const a = i * TAU / 18; pl += `<path d="M75 70L${(75 + Math.cos(a) * 46).toFixed(1)} ${(70 + Math.sin(a) * 46).toFixed(1)}" stroke="${dark(col, .25)}" stroke-width="1.2" opacity=".5"/>`; }
    return `<svg viewBox="0 0 150 176"><g class="tail"><path d="M50 96L34 170l20-13 14 17 12-76z" fill="${dark(col, .25)}"/><path d="M100 96l16 74-20-13-14 17-12-76z" fill="${lite(col, .12)}"/></g><g class="ring">${pet}<circle cx="75" cy="70" r="47" fill="${col}"/>${pl}<circle cx="75" cy="70" r="33" fill="#fff8ea"/><circle cx="75" cy="70" r="39.5" fill="none" stroke="#fff8ea" stroke-width="2" stroke-dasharray="5 4" stroke-linecap="round"/><circle cx="75" cy="70" r="28.5" fill="none" stroke="${col}" stroke-width="1.4" stroke-dasharray="3 3" opacity=".6"/></g><text class="num" x="75" y="${num > 999 ? 79 : 82}" text-anchor="middle" font-size="${num > 999 ? 22 : num > 99 ? 27 : 34}" fill="#3b2b3a">${num}</text></svg>`;
  }
  function miniQuilt(cvs, n, coll) {                                 // a finished quilt in miniature, in its own prints
    const L = R.level(n), z = cvs.width, c = cvs.getContext('2d'), q = Math.floor((z - 8) / Math.max(L.w, L.h)), ox = (z - q * L.w) / 2, oy = (z - q * L.h) / 2, fk = 1 + (L.seed & 1), fo = (L.seed >>> 3) % 3;
    for (let i = 0; i < L.w * L.h; i++) if (L.type[i]) { const x = i % L.w, y = i / L.w | 0; c.drawImage(sprite(coll, (x + fk * y + fo) % 3, 40, false, true), ox + x * q, oy + y * q, q + .5, q + .5); } else if (L.block[i]) c.drawImage(blockSprite(coll, L.block[i], 40), ox + (i % L.w) * q, oy + (i / L.w | 0) * q, q, q);
  }
  const tintOf = coll => lite(coll.mat, .9);
  let feteTimer = 0;
  function showFete(n) {
    if ($('fete').classList.contains('show')) return;
    const oc = collOf(n), nc = collOf(n + 1), id = G.id; $('rosette').innerHTML = rosette(oc.thr, n); $('feteh').textContent = n + ' quilts sewn'; $('fetesub').textContent = 'The ' + oc.name + ' set is finished.';
    const mi = $('minis'), cs = []; mi.innerHTML = ''; for (let k = 0; k < 10; k++) { const m = document.createElement('canvas'); m.width = m.height = 128; m.style.animationDelay = (.25 + k * .06) + 's'; mi.appendChild(m); cs.push(m); }
    let k = 0; const one = () => { if (k < 10 && $('fete').classList.contains('show')) { miniQuilt(cs[k], n - 9 + k, oc); k++; requestAnimationFrame(one); } }; requestAnimationFrame(one);   // one a frame, so nothing stalls
    $('fetep').innerHTML = 'A new bundle of cloth has come in: <b>' + nc.name + '</b>';
    const bu = $('bundle'); bu.className = ''; bu.innerHTML = [0, 1, 2].map(i => `<img alt="" src="${spriteURL(nc, i)}">`).join('') + `<div class="band" style="background:${nc.thr}"></div>`;
    show('fete'); fxc.classList.add('top'); sfx.fete(); buzz([20, 40, 20, 40, 20, 40, 80]);
    const card = $('fete').querySelector('.card'), st = getComputedStyle($('fete')), tr = $('top').getBoundingClientRect();     // the layout box, not the card in mid-entrance
    const top = H - parseFloat(st.paddingBottom) - card.offsetHeight, left = W - parseFloat(st.paddingRight) - card.offsetWidth;
    fitOver = W > H && H <= 600 ? { left: tr.right, top: 0, width: Math.max(120, left - tr.right - 10), height: H } : { left: 0, top: tr.bottom, width: W, height: Math.max(70, top - tr.bottom - 12) };
    fit(); if (!RM) confetti(true);
    clearTimeout(feteTimer); feteTimer = setTimeout(() => { bu.classList.add('open'); setThread(nc); $('tint').style.backgroundColor = tintOf(nc); if (AC) pluck(330 * key(7), .1, 0, .5); }, 1500);
  }
  function closeFete() { clearTimeout(feteTimer); S.owed = 0; save(); fxc.classList.remove('top'); close('fete'); fitOver = null; bgKey = ''; fit(); }
  function showLevels(all) {
    const last = Math.floor(S.done / 10), first = all ? 0 : Math.max(0, last - 24); let html = '';
    if (first > 0) html += '<button class="btn more" id="lmore" style="max-width:260px">Earlier quilts</button>';
    for (let g = first; g <= last; g++) {
      const coll = COLL[g % COLL.length]; let cells = '';
      for (let n = g * 10 + 1; n <= g * 10 + 10; n++) {
        const done = n <= S.done, cur = n === S.done + 1, sl = sealOf(n), nb = 1 + (sl & 1) + (sl >> 1);
        cells += `<button class="lv ${done ? 'done' : cur ? 'cur todo' : 'lock todo'}" data-n="${n}" ${done || cur ? '' : 'disabled'} aria-label="Quilt ${n}${done ? ', sewn, ' + nb + ' of 3 seals' : cur ? ', next' : ', not yet open'}" style="background-image:url(${spriteURL(coll, done ? (n - 1) % 3 : 'm')})"><b>${n}</b>${done ? `<span class="pips"><i class="on"></i><i class="${sl & 1 ? 'on' : ''}"></i><i class="${sl & 2 ? 'on' : ''}"></i></span>` : ''}</button>`;
      }
      html += `<div class="grp" style="background:${coll.mat}"><h3>${coll.name}<span>${g * 10 + 1} to ${g * 10 + 10}</span></h3><div class="cells">${cells}</div></div>`;
    }
    const nc = COLL[(last + 1) % COLL.length];
    html += `<div class="grp next"><div class="bun">${[0, 1, 2].map(i => `<img alt="" src="${spriteURL(nc, i)}">`).join('')}<u style="background:${nc.thr}"></u></div><p><b>${nc.name}</b>A bundle still tied up. It opens after quilt ${(last + 1) * 10}.</p></div>`;
    $('lgrid').innerHTML = html; $('lcount').textContent = S.done + ' sewn'; for (const o of document.querySelectorAll('.ov.show')) o.classList.remove('show'); show('levels');
    const cur = $('lgrid').querySelector('.cur'); if (cur && !all) cur.scrollIntoView({ block: 'center' });
    const m = $('lmore'); if (m) m.onclick = () => { showLevels(true); $('lscroll').scrollTop = 0; };
  }
  addEventListener('click', e => { if (e.target.closest && e.target.closest('button,.lg,a')) sfx.tap(); }, { capture: true });
  $('lgrid').addEventListener('click', e => { const b = e.target.closest('.lv'); if (b && !b.disabled) { audio(); startLevel('level', +b.dataset.n); } });
  $('bplay').onclick = () => { audio(); startLevel('level', S.done + 1); };
  $('bdaily').onclick = () => { audio(); startLevel('daily', today()); };
  $('blist').onclick = () => showLevels(); $('mlist').onclick = () => showLevels();
  $('bhow').onclick = showHow; $('mhow').onclick = () => { close('menu'); showHow(); }; $('howok').onclick = () => close('how');
  $('hsnd').onclick = toggleSnd; $('msnd').onclick = toggleSnd;
  $('mvib').onclick = () => { S.vib = !S.vib; save(); setSnd(); buzz(12); }; if (!navigator.vibrate) $('mvib').style.display = 'none';
  $('bmenu').onclick = () => show('menu'); $('mresume').onclick = () => close('menu');
  // The arcade's home button (top left): one screen back. On the front page with nothing open it says no, and the button leaves for the arcade.
  window.__nwBack = () => { if (homeOn && !document.querySelector('.ov.show') && !$('levels').classList.contains('show')) return false; showHome(); return true; };
  $('brestart').onclick = restart; $('bagain').onclick = restart; $('bhint').onclick = doHint; $('bnext').onclick = next; $('undo').onclick = undo;
  $('introok').onclick = closeIntro; $('feteok').onclick = closeFete;
  for (const id of ['menu', 'how']) $(id).addEventListener('click', e => { if (e.target === $(id)) close(id); });

  // ---------- page plumbing ----------
  function setVh() { const v = window.visualViewport, h = Math.round(v ? v.height : innerHeight); document.documentElement.style.setProperty('--vh', h + 'px'); window.scrollTo(0, 0); fit(); }
  for (const k of ['resize', 'orientationchange', 'pageshow', 'fullscreenchange', 'webkitfullscreenchange']) addEventListener(k, () => { setVh(); setTimeout(setVh, 250); setTimeout(setVh, 800); });
  if (window.visualViewport) visualViewport.addEventListener('resize', setVh);
  for (const ms of [0, 100, 400, 1000, 2500]) setTimeout(setVh, ms);
  const fsRoot = document.documentElement, fsOn = () => !!(document.fullscreenElement || document.webkitFullscreenElement);
  if (!(fsRoot.requestFullscreen || fsRoot.webkitRequestFullscreen)) $('fs').style.display = 'none';
  $('fs').onclick = () => { try { if (fsOn()) (document.exitFullscreen || document.webkitExitFullscreen).call(document); else { const p = (fsRoot.requestFullscreen || fsRoot.webkitRequestFullscreen).call(fsRoot, { navigationUI: 'hide' }); if (p && p.catch) p.catch(() => { }); } } catch (e) { } };
  for (const k of ['fullscreenchange', 'webkitfullscreenchange']) addEventListener(k, () => { $('fs').textContent = fsOn() ? 'Leave full screen' : 'Full screen'; });
  addEventListener('visibilitychange', () => { if (document.hidden) { if (G && G.mode !== 'demo') storeProg(); if (AC && AC.state === 'running') AC.suspend().catch(() => { }); } else { if (AC) AC.resume().catch(() => { }); lastT = performance.now(); wake(); } });
  addEventListener('pagehide', () => { if (G && G.mode !== 'demo') storeProg(); });
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === '127.0.0.1' || location.hostname === 'localhost')) navigator.serviceWorker.register('../sw.js').catch(() => { });

  // ---------- test hook ----------
  let hookXY = [0, 0];
  const ev = (type, x, y) => { hookXY = [x, y]; cv.dispatchEvent(new PointerEvent(type, { pointerId: 7, clientX: x, clientY: y, bubbles: true, cancelable: true, pointerType: 'touch', isPrimary: true, buttons: type === 'pointerup' ? 0 : 1 })); };
  const xy = p => typeof p === 'number' ? cellPos(p) : p;
  window.__nw = {
    state: () => ({ mode: G.mode, n: G.n, ymd: G.ymd, w: G.L.w, h: G.L.h, total: G.L.total, left: G.st.left, path: G.st.path.slice(), won: G.won, home: homeOn, tw: G.L.tw.slice(), hints: G.hints, unpicks: G.unpicks, ghost: G.ghost && { keep: G.ghost.keep, len: G.ghost.cells.length }, undoShown: $('undo').classList.contains('show'),
      hint: G.hint && { kind: G.hint.kind, keep: G.hint.keep, steps: G.hint.steps.slice(), sure: G.hint.sure }, tip: $('tip').classList.contains('show') ? $('tip').textContent : '', shown: [...document.querySelectorAll('.ov.show,#levels.show,#home.show')].map(e => e.id), wonUi: $('game').classList.contains('won'), seals: [0, 1, 2].map(i => $('seal' + i).classList.contains('on')), thinking: G.thinking, free: G.freeUnpick, col: G.st.col, zipO: G.zipO,
      board: B && { s: B.s, cols: B.cols, rows: B.rows, tr: B.tr, x0: B.x0, y0: B.y0, mg: B.mg }, legendMini: $('legend').classList.contains('mini'), save: JSON.parse(JSON.stringify(S)), audio: AC ? AC.state : 'none', leftText: $('nleft').textContent, busy: busy() }),
    level: () => { const L = G.L; return { n: L.n, w: L.w, h: L.h, type: [...L.type], way: [...L.way], pin: [...L.pin], wr: [...L.wr], wd: [...L.wd], rib: [...L.rib], block: [...L.block], mate: [...L.mate], dye: [...L.dye], tint: [...L.tint], zr: [...L.zr], zd: [...L.zd], pull: L.pull, zip: L.zip, pots: L.pots.slice(), start: L.start, end: L.end, sol: L.sol.slice(), tw: L.tw.slice(), total: L.total }; },
    load: (n, quiet) => { startLevel('level', n, quiet !== false); return G.L.total; },
    daily: ymd => { startLevel('daily', ymd || today(), true); return G.L.total; },
    solStep: k => { const s = G.L.sol; for (let i = 0; i < (k || 1) && !G.won; i++) { const st = G.st, j = st.path.length; if (j && st.path.some((c, q) => c !== s[q])) return -1; if (!j) startAt(s[0]); else doStep(s[j]); } return G.st.left; },
    cellXY: c => cellPos(c),
    down: p => { p = xy(p); ev('pointerdown', p[0], p[1]); }, move: p => { p = xy(p); ev('pointermove', p[0], p[1]); }, up: () => ev('pointerup', hookXY[0], hookXY[1]),
    drag: pts => { pts = pts.map(xy); ev('pointerdown', pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) ev('pointermove', pts[i][0], pts[i][1]); const e = pts[pts.length - 1]; ev('pointerup', e[0], e[1]); return G.st.path.slice(); },
    tap: c => window.__nw.drag([c]),
    hint: doHint, restart, undo, next, home: showHome, levels: showLevels, fete: showFete, intro: showIntro, how: showHow, flush: storeProg,
    gen: n => { const t = performance.now(), L = R.genLevel(R.levelSpec(n)); return { ms: performance.now() - t, w: L.w, h: L.h, total: L.total, tw: L.tw, tries: L.tries, fallback: !!L.fallback, m: L.m }; },
    setSave: o => { S = sanitize(o) || defSave(); save(); }, sanitize, key: KEY
  };

  buildLogo(); setVh(); showHome(); requestAnimationFrame(frame);
})();
