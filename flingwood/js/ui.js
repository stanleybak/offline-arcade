/* Flingwood interface (owner: interface designer): FW.ui. Every screen and the in-game HUD, built as DOM under #fw-ui
   and styled by css/ui.css (which this file loads itself). It talks to the game only through the FW.game interface in
   dev/CONTRACT.md and tolerates every other part being absent.

   Public:
     FW.ui.show('title' | 'map' | 'game')   switch screen ('game' = HUD only, the canvas shows through)
     FW.ui.drawHud(g, v)                    called by the engine each frame; the HUD is DOM, so this only keeps it in step
     FW.ui.play(levelIndex)                 start a level the way a tap on its map tile does
     FW.ui.openPause() / openSettings() / closeOverlay()
     FW.ui.settings                         { sound, music } saved in localStorage 'flingwood.ui.v1'
*/
(function () {
  'use strict';
  window.FW = window.FW || {};
  var FW = window.FW, UI = FW.ui = FW.ui || {};
  var S = FW.style || null;
  var THEMES = ['meadow', 'pine', 'marsh', 'snow'], PER = 6;
  var HEROES = ['hedgehog', 'squirrel', 'mole', 'badger', 'frog', 'firefly'];
  var STORE = 'flingwood.ui.v1';
  var scriptSrc = (document.currentScript && document.currentScript.src) || '';

  /* ------------------------------------------------------------------ small helpers ------------------------------ */

  function P(name, fb) { return (S && S.pal && S.pal[name]) || fb; }
  var C = {
    ink: P('ink', '#2E2230'), inkSoft: P('inkSoft', '#5B4658'), cream: P('cream', '#FFF4DC'), creamHi: P('creamHi', '#FFFCF2'),
    creamShade: P('creamShade', '#E8D3AC'), honey: P('honey', '#FFC23D'), honeyHi: P('honeyHi', '#FFEB9C'), honeyShade: P('honeyShade', '#E08A1E'),
    leaf: P('leaf', '#6FBE4F'), leafHi: P('leafHi', '#BCE86F'), leafShade: P('leafShade', '#3E8B3C'), bark: P('bark', '#6E4428'),
    barkShade: P('barkShade', '#4A2C1A'), shadow: P('shadow', '#2A1B3D')
  };
  var FALLBACK_HERO = { hedgehog: ['#B9763F', .42], squirrel: ['#E27C3A', .38], mole: ['#75698A', .44], badger: ['#51505F', .56], frog: ['#58C486', .4], firefly: ['#FFD84A', .32] };
  var FALLBACK_WORLD = {
    meadow: { name: 'Meadow', ui: '#5FB04A', sky: ['#4FAEE8', '#9EDBF4', '#FFF3C9'], hills: ['#C4E3E2', '#A2D4C0', '#80C198', '#5FAB6E', '#43904E'], top: '#7FCB4B', soil: '#A66C3F' },
    pine: { name: 'Pine Ridge', ui: '#2F7F7A', sky: ['#2F7FBF', '#86C3E2', '#FFD49A'], hills: ['#C2D8DD', '#93B7C0', '#5E9197', '#3A6F72', '#234F4E'], top: '#5E9F57', soil: '#84593A' },
    marsh: { name: 'Marsh at Dusk', ui: '#7A4B8E', sky: ['#231F4E', '#C85C7C', '#FFC878'], hills: ['#B4788F', '#8B5B88', '#62477C', '#43376B', '#2A2853'], top: '#3E7E66', soil: '#4B3B55' },
    snow: { name: 'Snow Hollow', ui: '#5E97D0', sky: ['#5C9BD6', '#B5D8F2', '#FFE3D6'], hills: ['#E4EEF8', '#C6DAEE', '#A3BFDF', '#7D9DC8', '#5A7BAB'], top: '#F5FAFF', soil: '#8494B6' }
  };
  function worldInfo(theme) {
    var f = FALLBACK_WORLD[theme] || FALLBACK_WORLD.meadow, w = S && S.world && S.world[theme];
    return { name: (w && w.name) || f.name, ui: (w && w.ui) || f.ui, f: f, w: w };
  }
  function darker(hex, k) {
    if (S && S.shade) { try { return S.shade(hex, -k); } catch (e) { /* fall through */ } }
    return hex;
  }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function now() { return (window.performance && performance.now ? performance.now() : Date.now()) / 1000; }
  function fmt(n) { return String(Math.max(0, Math.round(n || 0))).replace(/\B(?=(\d{3})+(?!\d))/g, ','); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function el(tag, cls, html) { var e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }
  function G() { return FW.game || null; }
  function snd(name, o) { try { if (FW.audio && FW.audio.play) FW.audio.play(name, o); } catch (e) { /* sound is optional */ } }
  function levels() { return FW.levels || []; }
  function progress() { var g = G(); return (g && g.progress) || {}; }
  function rec(i) { var lv = levels()[i]; return (lv && progress()[lv.id]) || null; }
  function starsOf(i) { var r = rec(i); return r ? clamp(r.stars | 0, 0, 3) : 0; }
  function done(i) { var r = rec(i); return !!r && ((r.stars | 0) > 0 || (r.best | 0) > 0); }
  function unlocked(i) { return i < levels().length && (i === 0 || done(i - 1)); }
  function currentLevel() { var n = levels().length; for (var i = 0; i < n; i++) if (!done(i)) return i; return -1; }
  function themeOf(i) {
    var lv = levels()[i];
    if (lv && typeof lv.world === 'string' && FALLBACK_WORLD[lv.world]) return lv.world;
    return THEMES[Math.floor(i / PER) % THEMES.length];
  }
  function heroInfo(kind) { return (FW.data && FW.data.heroes && FW.data.heroes[kind]) || null; }
  function heroName(kind) { var h = heroInfo(kind); return (h && h.name) || (kind.charAt(0).toUpperCase() + kind.slice(1)); }

  /* ------------------------------------------------------------------ settings ----------------------------------- */

  var saved = { sound: true, music: true, seen: {} };
  try { var raw = JSON.parse(localStorage.getItem(STORE) || 'null'); if (raw && typeof raw === 'object' && !Array.isArray(raw)) { saved.sound = raw.sound !== false; saved.music = raw.music !== false; saved.seen = (raw.seen && typeof raw.seen === 'object' && !Array.isArray(raw.seen)) ? raw.seen : {}; } } catch (e) { /* private mode */ }
  UI.settings = saved;
  function save() { try { localStorage.setItem(STORE, JSON.stringify(saved)); } catch (e) { /* ignore */ } }
  function applyAudio() { try { if (FW.audio && FW.audio.setMuted) FW.audio.setMuted(!saved.sound, !saved.music); } catch (e) { /* ignore */ } }

  var fsRoot = document.documentElement;
  var fsCan = !!(fsRoot.requestFullscreen || fsRoot.webkitRequestFullscreen);
  function fsOn() { return !!(document.fullscreenElement || document.webkitFullscreenElement); }
  function fsToggle() {
    try {
      if (fsOn()) (document.exitFullscreen || document.webkitExitFullscreen).call(document);
      else { var p = (fsRoot.requestFullscreen || fsRoot.webkitRequestFullscreen).call(fsRoot, { navigationUI: 'hide' }); if (p && p.catch) p.catch(function () { }); }
    } catch (e) { /* not allowed here */ }
  }

  /* ------------------------------------------------------------------ icons and stars ---------------------------- */

  function gearPath() {
    var d = '', n = 8, i, a, r;
    for (i = 0; i < n * 4; i++) {
      a = (i - .5) / (n * 4) * Math.PI * 2; r = (i % 4 < 2) ? 9.6 : 6.9;
      d += (i ? 'L' : 'M') + (12 + Math.cos(a) * r).toFixed(2) + ' ' + (12 + Math.sin(a) * r).toFixed(2);
    }
    return d + 'Z';
  }
  var ICONS = {
    pause: '<path d="M8.2 5.5v13M15.8 5.5v13" stroke-width="4.4"/>',
    play: '<path class="f" d="M8 5.2v13.6l11.5-6.8z"/>',
    restart: '<path d="M19.6 12.4a7.6 7.6 0 1 1-2.5-6"/><path d="M18.2 2.6v4.6h-4.6"/>',
    next: '<path d="M4.5 12h14M13 6l6 6-6 6"/>',
    back: '<path d="M19.5 12h-14M11 6l-6 6 6 6"/>',
    left: '<path d="M14.5 5.5L8 12l6.5 6.5"/>',
    right: '<path d="M9.5 5.5L16 12l-6.5 6.5"/>',
    map: '<path d="M5 18.5c5 0 3-6.5 7-6.5s2-6.5 7-6.5" stroke-dasharray=".1 4.6"/><circle class="f" cx="5" cy="18.5" r="2.3"/><circle class="f" cx="19" cy="5.5" r="2.3"/>',
    sound: '<path class="f" d="M3.5 9.4h3.6l5.2-4.2v13.6l-5.2-4.2H3.500z"/><path class="wave" d="M16 9a4.4 4.4 0 0 1 0 6"/><path class="wave" d="M18.9 6.3a8.4 8.4 0 0 1 0 11.4"/><path class="slash" d="M15.500 9.500l5 5M20.500 9.500l-5 5"/>',
    music: '<path d="M8.8 17.6V6.2l10-2.200v11.400"/><circle class="f" cx="6.6" cy="17.600" r="2.500"/><circle class="f" cx="16.600" cy="15.400" r="2.500"/>',
    full: '<path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5"/>',
    gear: '<path class="f" d="' + gearPath() + '"/><circle cx="12" cy="12" r="2.6" stroke="var(--cut, #FFF4DC)" fill="var(--cut, #FFF4DC)" stroke-width="1"/>',
    lock: '<path d="M8.300 11V8.200a3.700 3.700 0 0 1 7.400 0V11"/><rect class="f" x="5.500" y="10.800" width="13" height="9.700" rx="2.600"/>',
    arcade: '<rect class="f" x="4" y="4" width="6.600" height="6.600" rx="1.600"/><rect class="f" x="13.400" y="4" width="6.600" height="6.600" rx="1.600"/><rect class="f" x="4" y="13.400" width="6.600" height="6.600" rx="1.600"/><rect class="f" x="13.400" y="13.400" width="6.600" height="6.600" rx="1.600"/>',
    check: '<path d="M5 12.500l4.600 4.600L19 7.500"/>'
  };
  function icon(name) { return '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">' + ICONS[name] + '</svg>'; }

  var STAR_D = (function () {
    var d = '', i, a, r;
    for (i = 0; i < 10; i++) { a = -Math.PI / 2 + i * Math.PI / 5; r = (i % 2) ? 5.5 : 10; d += (i ? 'L' : 'M') + (Math.cos(a) * r).toFixed(2) + ' ' + (Math.sin(a) * r).toFixed(2); }
    return d + 'Z';
  })();
  var clipN = 0;
  /* kind: 'got' earned (honey, lit, with a lip) | 'sock' missing on cream (sunk) | 'dim' missing on a dark or coloured ground */
  function starSvg(kind, cls, big) {
    var sw = big ? 1.150 : 2.400, lip = big ? 1.500 : 1.900;
    var b = '<svg class="star ' + (cls || '') + '" viewBox="-13 -13 26 27.500" aria-hidden="true">';
    if (kind === 'got') {
      b += '<path d="' + STAR_D + '" transform="translate(0 ' + lip + ')" fill="' + C.honeyShade + '" stroke="' + C.ink + '" stroke-width="' + sw + '" stroke-linejoin="round"/>' +
        '<path d="' + STAR_D + '" fill="' + C.honey + '" stroke="' + C.ink + '" stroke-width="' + sw + '" stroke-linejoin="round"/>' +
        '<path d="' + STAR_D + '" transform="translate(-1.100 -1.300) scale(.6)" fill="' + C.honeyHi + '" stroke="' + C.honeyHi + '" stroke-width="2" stroke-linejoin="round"/>' +
        '<ellipse cx="-3.300" cy="-3.900" rx="1.500" ry=".9" transform="rotate(-32 -3.300 -3.900)" fill="#fff"/>';
    } else if (kind === 'sock') {
      var id = 'fwu-c' + (++clipN), dk = darker(C.creamShade, .2);
      b += '<clipPath id="' + id + '"><path d="' + STAR_D + '"/></clipPath>' +
        '<path d="' + STAR_D + '" fill="' + dk + '" stroke="' + dk + '" stroke-width="1" stroke-linejoin="round"/>' +
        '<g clip-path="url(#' + id + ')"><path d="' + STAR_D + '" transform="translate(1.300 1.700)" fill="' + C.creamShade + '" stroke="' + C.creamShade + '" stroke-width="1" stroke-linejoin="round"/></g>' +
        '<path d="' + STAR_D + '" fill="none" stroke="' + C.inkSoft + '" stroke-opacity=".6" stroke-width="' + (big ? .9 : 1.500) + '" stroke-linejoin="round"/>';
    } else {
      b += '<path d="' + STAR_D + '" fill="rgba(46,34,48,.42)" stroke="rgba(255,252,242,.5)" stroke-width="1.600" stroke-linejoin="round"/>';
    }
    return b + '</svg>';
  }

  /* A ring of hard text shadows: a round ink outline (radius r) plus the ink drop edge (d) below it. */
  function ring(r, d, unit) {
    var out = [], n = 28, i, a;
    for (i = 0; i < n; i++) { a = i / n * Math.PI * 2; out.push((Math.cos(a) * r).toFixed(3) + unit + ' ' + (Math.sin(a) * r).toFixed(3) + unit + ' 0 ' + C.ink); }
    for (i = 0; i <= n / 2; i++) { a = i / n * Math.PI * 2; out.push((Math.cos(a) * r).toFixed(3) + unit + ' ' + (Math.sin(a) * r + d).toFixed(3) + unit + ' 0 ' + C.ink); }
    return out.join(',');
  }

  /* ------------------------------------------------------------------ portraits ---------------------------------- */

  var dpr = function () { return Math.min(window.devicePixelRatio || 1, 3); };
  var masters = {};
  function fallbackPortrait(g, kind, size) {
    var f = FALLBACK_HERO[kind], col = f ? f[0] : '#DDA63A', r = size * .44;
    g.fillStyle = col; g.strokeStyle = C.ink; g.lineWidth = Math.max(1.500, size * .06);
    g.beginPath();
    if (f) g.arc(0, 0, r, 0, 7); else g.rect(-r, -r, r * 2, r * 2);
    g.fill(); g.stroke();
    g.fillStyle = 'rgba(255,255,255,.3)'; g.beginPath(); g.arc(-r * .3, -r * .36, r * .34, 0, 7); g.fill();
    g.fillStyle = '#fff'; g.beginPath(); g.arc(-r * .3, -r * .05, r * .26, 0, 7); g.arc(r * .34, -r * .05, r * .26, 0, 7); g.fill();
    g.fillStyle = C.ink; g.beginPath(); g.arc(-r * .24, -r * .02, r * .12, 0, 7); g.arc(r * .4, -r * .02, r * .12, 0, 7); g.fill();
  }
  function master(kind) {
    if (masters[kind]) return masters[kind];
    var px = 132, c = document.createElement('canvas'); c.width = c.height = px;
    var g = c.getContext('2d'), box = (FW.chars && FW.chars.portrait) ? px * 1.100 : px * .74;
    g.translate(px / 2, px / 2);
    try {
      if (FW.chars && FW.chars.portrait) FW.chars.portrait(g, kind, box); else fallbackPortrait(g, kind, box);
    } catch (e) { g.setTransform(1, 0, 0, 1, px / 2, px / 2); fallbackPortrait(g, kind, box); }
    masters[kind] = c; return c;
  }
  /* portraitCanvas(kind, cssPx) → a new <canvas> showing the hero or Tinker, sized in CSS by the stylesheet. */
  function portraitCanvas(kind, cssPx, cls) {
    var c = document.createElement('canvas'), px = Math.round(cssPx * dpr());
    c.width = c.height = px; if (cls) c.className = cls;
    var g = c.getContext('2d'); g.imageSmoothingQuality = 'high';
    g.drawImage(master(kind), 0, 0, px, px);
    return c;
  }

  /* ------------------------------------------------------------------ scenery for title and map ------------------ */

  function fallbackBackground(g, theme, v) {
    var f = FALLBACK_WORLD[theme] || FALLBACK_WORLD.meadow, i, x;
    var gr = g.createLinearGradient(0, 0, 0, v.groundY);
    gr.addColorStop(0, f.sky[0]); gr.addColorStop(.6, f.sky[1]); gr.addColorStop(1, f.sky[2]);
    g.fillStyle = gr; g.fillRect(0, 0, v.w, v.h);
    g.fillStyle = 'rgba(255,248,207,.9)'; g.beginPath(); g.arc(v.w * .8, v.groundY * .26, v.h * .07, 0, 7); g.fill();
    for (i = 0; i < 5; i++) {
      var base = v.groundY - (5 - i) * v.h * .055, amp = v.h * (.05 - i * .005), k = .004 + i * .0018, off = v.camX * v.zoom * (.08 + i * .1) + i * 300;
      g.fillStyle = f.hills[i]; g.beginPath(); g.moveTo(0, v.h);
      for (x = 0; x <= v.w + 16; x += 16) g.lineTo(x, base - amp * (Math.sin((x + off) * k) + .5 * Math.sin((x + off) * k * 2.3 + i)));
      g.lineTo(v.w, v.h); g.fill();
    }
  }
  function fallbackGround(g, theme, v) {
    var f = FALLBACK_WORLD[theme] || FALLBACK_WORLD.meadow;
    g.fillStyle = f.soil; g.fillRect(0, v.groundY, v.w, v.h - v.groundY);
    g.fillStyle = f.top; g.fillRect(0, v.groundY, v.w, Math.max(8, v.zoom * .22));
  }
  function drawScene(g, theme, v) {
    var ok = false;
    if (FW.world && FW.world.drawBackground) { g.save(); try { FW.world.drawBackground(g, theme, v); ok = true; } catch (e) { ok = false; } g.restore(); }
    if (!ok) fallbackBackground(g, theme, v);
    ok = false;
    if (FW.world && FW.world.drawGround) { g.save(); try { FW.world.drawGround(g, theme, v); ok = true; } catch (e) { ok = false; } g.restore(); }
    if (!ok) fallbackGround(g, theme, v);
  }
  function sizeCanvas(c, w, h, cap) {
    var k = Math.min(window.devicePixelRatio || 1, cap || 2), pw = Math.max(1, Math.round(w * k)), ph = Math.max(1, Math.round(h * k));
    if (c.width !== pw || c.height !== ph) { c.width = pw; c.height = ph; }
    return k;
  }
  function view(w, h, groundFrac, zoom, camX, t) {
    var gy = Math.round(h * groundFrac);
    return { w: w, h: h, camX: camX, camY: (gy - h / 2) / zoom, zoom: zoom, groundY: gy, t: t };
  }

  /* ------------------------------------------------------------------ DOM ---------------------------------------- */

  var root, scrTitle, scrMap, hud, scrims = {}, screen = null, overlay = null;
  var W = 0, H = 0, built = false;
  var cur = -1;              // index of the level being played
  var prevBest = 0, timers = [];
  function later(fn, ms) { var id = setTimeout(fn, ms); timers.push(id); return id; }
  function clearTimers() { timers.forEach(clearTimeout); timers.length = 0; }

  function btn(cls, html, label, fn) {
    var b = el('button', 'fw-btn ' + cls, html); b.type = 'button';
    if (label) b.setAttribute('aria-label', label);
    if (fn) b.addEventListener('click', function (ev) { ev.preventDefault(); snd('tap'); fn(ev); });
    return b;
  }

  function build() {
    if (built) return; built = true;
    root = el('div'); root.id = 'fw-ui'; root.style.visibility = 'hidden';
    root.style.setProperty('--fwu-ring', ring(.078, .075, 'em'));
    root.style.setProperty('--fwu-ring-sm', ring(3, 3.500, 'px'));
    // the stylesheet: use the page's own <link> to css/ui.css if it has one, else add it
    var shown = false, reveal = function () { if (shown) return; shown = true; root.style.visibility = ''; onResize(); };
    var link = document.querySelector('link[rel="stylesheet"][href*="css/ui.css"]');
    if (link && link.sheet) setTimeout(reveal, 0);
    else {
      if (!link) {
        link = document.createElement('link'); link.rel = 'stylesheet';
        link.href = scriptSrc ? scriptSrc.replace(/js\/ui\.js(\?.*)?$/, 'css/ui.css') : 'css/ui.css';
        document.head.appendChild(link);
      }
      link.addEventListener('load', reveal); link.addEventListener('error', reveal); setTimeout(reveal, 1500);
    }

    buildTitle(); buildMap(); buildHud(); buildPanels();
    document.body.appendChild(root);

    // Springy presses, and keep taps on the interface from reaching the game underneath.
    root.addEventListener('pointerdown', function (ev) {
      unlockAudio();
      var b = ev.target.closest && ev.target.closest('.fw-btn, .fwu-node');
      if (b && !b.disabled) { b.classList.remove('is-sprung'); b.classList.add('is-down'); }
      ev.stopPropagation();
    });
    var up = function () {
      var downs = root.querySelectorAll('.is-down');
      for (var i = 0; i < downs.length; i++) { downs[i].classList.remove('is-down'); void downs[i].offsetWidth; downs[i].classList.add('is-sprung'); }
    };
    window.addEventListener('pointerup', up, true); window.addEventListener('pointercancel', up, true);
    root.addEventListener('animationend', function (ev) { if (ev.animationName === 'fwu-sprung') ev.target.classList.remove('is-sprung'); });
    ['touchstart', 'mousedown', 'touchmove', 'wheel'].forEach(function (k) { root.addEventListener(k, function (ev) { ev.stopPropagation(); }, { passive: true }); });
    root.addEventListener('contextmenu', function (ev) { ev.preventDefault(); });

    ['resize', 'orientationchange', 'pageshow', 'fullscreenchange', 'webkitfullscreenchange'].forEach(function (k) {
      window.addEventListener(k, function () { onResize(); setTimeout(onResize, 250); setTimeout(onResize, 800); });
    });
    document.addEventListener('fullscreenchange', syncToggles); document.addEventListener('webkitfullscreenchange', syncToggles);
    if (window.visualViewport) window.visualViewport.addEventListener('resize', onResize);
    [0, 100, 400, 1000, 2500].forEach(function (ms) { setTimeout(onResize, ms); });
    document.addEventListener('visibilitychange', function () { if (document.hidden && screen === 'game' && !overlay && playing()) UI.openPause(); });
    window.addEventListener('keydown', onKey);

    applyAudio(); syncToggles(); hookGame();
    UI.show('title');
    requestAnimationFrame(frame);
  }

  var audioUnlocked = false;
  function unlockAudio() {
    if (audioUnlocked) return; audioUnlocked = true;
    try { if (FW.audio && FW.audio.unlock) FW.audio.unlock(); } catch (e) { /* ignore */ }
    applyAudio(); menuMusic();
  }
  /* The engine starts each world's tune itself and stops it on quit; the menus play the meadow tune. */
  var musicNow = null;
  function menuMusic() {
    if (!audioUnlocked || musicNow === 'menu' || (screen !== 'title' && screen !== 'map')) return;
    musicNow = 'menu';
    try { if (FW.audio && FW.audio.music) FW.audio.music('meadow'); } catch (e) { /* ignore */ }
  }

  /* W, H are the real viewport in CSS px. On a tablet or desktop (short side from 600 px) the whole interface is drawn
     K times larger: #fw-ui is laid out VW x VH = W/K x H/K and scaled up, so every px in ui.css grows together.
     The q-* classes stand in for media queries, which cannot see that scaling. */
  var K = 1, VW = 0, VH = 0;
  function onResize() {
    if (!root) return;
    var vv = window.visualViewport, h = Math.round(vv ? vv.height : window.innerHeight), w = Math.round(vv ? vv.width : window.innerWidth);
    if (!w || !h) return;
    var short = Math.min(w, h), k = short >= 600 ? clamp(short / 520, 1, 1.5) : 1;
    if (w === W && h === H && k === K) { fitPanel(); return; }
    W = w; H = h; K = k; VW = w / k; VH = h / k;
    root.style.setProperty('--fw-vh', VH.toFixed(2) + 'px');
    root.style.setProperty('--fw-vw', (VW / 100).toFixed(4) + 'px');
    if (k > 1) { root.style.width = VW.toFixed(2) + 'px'; root.style.height = VH.toFixed(2) + 'px'; root.style.transformOrigin = '0 0'; root.style.transform = 'scale(' + k.toFixed(4) + ')'; }
    else { root.style.width = ''; root.style.height = ''; root.style.transform = ''; }
    var land = VW > VH, q = { 'q-land': land, 'q-port': !land, 'q-wide': VW >= 900 && VH >= 600, 'q-h480': VH <= 480, 'q-h380': VH <= 380, 'q-h350': VH <= 350,
      'q-h700': VH <= 700, 'q-w720': VW <= 720, 'q-w560': VW <= 560, 'q-w399': VW <= 399, 'q-w380': VW <= 380 };
    Object.keys(q).forEach(function (c) { root.classList.toggle(c, q[c]); });
    hudKey = '\u0000';
    mapDirty = true; if (screen === 'map') layoutMap();
    fitPanel();
  }

  function onKey(ev) {
    if (ev.key === 'Escape' || ev.key === 'p' || ev.key === 'P') {
      if (overlay === 'pause') resume(); else if (overlay === 'settings') UI.closeOverlay(); else if (screen === 'game' && !overlay && playing()) UI.openPause();
      else if (screen === 'map' && ev.key === 'Escape') UI.show('title');
    } else if ((ev.key === 'r' || ev.key === 'R') && screen === 'game' && !overlay) restart();
  }

  /* ------------------------------------------------------------------ title -------------------------------------- */

  var titleCv, logoEl;
  function sprig(cls) {
    return '<svg class="fwu-sprig ' + cls + '" viewBox="0 0 40 40" aria-hidden="true">' +
      '<path d="M9 38C11 30 15 24 20 19" fill="none" stroke="' + C.ink + '" stroke-width="6" stroke-linecap="round"/>' +
      '<path d="M9 38C11 30 15 24 20 19" fill="none" stroke="' + C.bark + '" stroke-width="2.600" stroke-linecap="round"/>' +
      '<path d="M20 19C7 18 2 9 7 1C18 1 24 9 20 19Z" fill="' + C.leaf + '" stroke="' + C.ink + '" stroke-width="3" stroke-linejoin="round"/>' +
      '<path d="M18.500 16C10 15 6.500 9 8 4C10 9 13 13 18.500 16Z" fill="' + C.leafShade + '"/>' +
      '<path d="M20 19C24 7 34 4 39 9C39 19 30 23 20 19Z" fill="' + C.leafHi + '" stroke="' + C.ink + '" stroke-width="3" stroke-linejoin="round"/>' +
      '<path d="M23 18C29 19 35 16 37 11C33 15 28 17 23 18Z" fill="' + C.leaf + '"/>' +
      '</svg>';
  }
  function buildLogo() {
    var words = ['Fling', 'wood'], html = '', i = 0, n = 9;
    words.forEach(function (wd, wi) {
      html += '<span class="fwu-word ' + (wi ? 'wd' : 'fl') + '">';
      for (var k = 0; k < wd.length; k++, i++) {
        var c = wd.charAt(k), m = i - (n - 1) / 2, mw = k - (wd.length - 1) / 2;
        html += '<span class="fwu-l" style="--i:' + i + ';--arc:' + (.0105 * m * m).toFixed(4) + ';--rot:' + (m * 2.100).toFixed(2) +
          ';--arcw:' + (.022 * mw * mw).toFixed(4) + ';--rotw:' + (mw * 3.400).toFixed(2) + '">' +
          (i === 0 ? sprig('a') : '') + (i === n - 1 ? sprig('b') : '') +
          '<i class="bk">' + c + '</i><i class="fc">' + c + '</i><i class="gl">' + c + '</i></span>';
      }
      html += '</span>';
    });
    var e = el('div', 'fwu-logo', html); e.setAttribute('role', 'heading'); e.setAttribute('aria-label', 'Flingwood');
    return e;
  }
  function buildTitle() {
    scrTitle = el('div', 'fwu-screen'); scrTitle.id = 'fwu-title';
    titleCv = el('canvas', 'fwu-backdrop'); scrTitle.appendChild(titleCv);
    var col = el('div', 'fwu-title-col');
    logoEl = buildLogo(); col.appendChild(logoEl);
    col.appendChild(el('div', 'fwu-tag', 'Fling the forest free'));
    var pw = el('div', 'fwu-play-wrap');
    playBtn = btn('fwu-play beckon', icon('play') + '<span>Play</span>', 'Play', function () { UI.show('map'); }); pw.appendChild(playBtn);
    col.appendChild(pw);
    if (window.ArcadeSaves) col.appendChild(btn('plain fwu-saves', '<span>Saved games</span>', 'Saved games', function () { window.ArcadeSaves.open(); }));
    scrTitle.appendChild(col);
    var tr = el('div', 'fwu-corner tr');
    tr.appendChild(btn('plain round', icon('gear'), 'Settings', function () { UI.openSettings(); }));
    scrTitle.appendChild(tr);
    var bl = el('div', 'fwu-corner bl');
    var a = el('a', 'fw-btn plain fwu-arcade', icon('arcade') + '<span><span class="lg">Offline </span>Arcade</span>'); a.href = '../';
    a.addEventListener('click', function () { snd('tap'); });
    bl.appendChild(a); scrTitle.appendChild(bl);
    root.appendChild(scrTitle);
  }

  function heroR(kind) { var h = heroInfo(kind); return (h && h.r) || (FALLBACK_HERO[kind] ? FALLBACK_HERO[kind][1] : .42); }
  /* The six heroes bouncing along the grass. g is in CSS px (any device scale); v gives w, h and groundY. The scenery
     behind the title drifts to the left, so they travel with small skipping hops and now and then a big one. */
  var playBtn;
  function drawHeroes(g, v, t) {
    var w = v.w, h = v.h, n = HEROES.length, zoom = clamp(Math.min(w, h) * .128, 38, 76), i;
    var gap = Math.min(zoom * 1.640, w * .92 / n), split = 0, pr = null;
    if (playBtn) {      // in landscape the row parts to leave the Play button clear
      pr = playBtn.getBoundingClientRect();
      if (pr.width && pr.bottom > v.groundY - zoom * 1.300) { split = pr.width / 2 + zoom * .75 - gap / 2; gap = Math.min(gap, (w / 2 - split - zoom * .6) / 2.600); }
    }
    var m = g.getTransform();
    for (i = 0; i < n; i++) {
      var kind = HEROES[i], r = heroR(kind) * zoom, x = w / 2 + (i - (n - 1) / 2) * gap + (split ? (i < n / 2 ? -split : split) : 0);
      var ph = (t * 1.650 + i * .37) % 1, lift = 4 * ph * (1 - ph) * zoom * .2, vy = -(1 - 2 * ph) * 1.500, state = 'idle';
      var big = (t + i * 1.230 + 1) % 7.400;
      if (big < .62) {
        var q = big / .62, top = zoom * .8;
        /* a hero beside or under the Play button jumps only as high as stays clear of it */
        if (pr && pr.width && x + r > pr.left - 10 && x - r < pr.right + 10) top = clamp(v.groundY - 2.3 * r - pr.bottom - 12, zoom * .2, top);
        lift = Math.sin(q * Math.PI) * top; vy = -(1 - 2 * q) * 4 * top / (zoom * .8); state = 'cheer';
      }
      if (S && S.softShadow) { try { S.softShadow(g, x, v.groundY + 1, r * (1 - lift / (zoom * 2.400)), r * .2, .26); } catch (e) { /* ignore */ } }
      g.save(); g.translate(x, v.groundY - r - lift);
      var ok = false;
      if (FW.chars && FW.chars.draw) {
        g.scale(zoom / 64, zoom / 64);
        try { FW.chars.draw(g, kind, { r: heroR(kind) * 64, t: t + i * 1.370, state: state, look: { x: .86, y: -.5 }, vx: .5, vy: vy, pull: 0 }); ok = true; } catch (e) { ok = false; }
      }
      if (!ok) { g.setTransform(m.a, 0, 0, m.d, m.e + x * m.a, m.f + (v.groundY - r - lift) * m.d); fallbackPortrait(g, kind, r * 2.270); }
      g.restore();
    }
  }
  /* When the engine is drawing its drifting scenery behind the menu it calls drawHud every frame: the heroes are then
     drawn there and the title's own canvas is not used. Without the engine (dev/ui.html) the title draws its own. */
  var hudCallT = -9, ownTitle = true;
  function drawTitle(t) {
    var own = t - hudCallT > .35;
    if (own !== ownTitle) { ownTitle = own; titleCv.style.display = own ? '' : 'none'; scrTitle.style.background = own ? '' : 'none'; }
    if (!own) return;
    var w = W, h = H; if (!w || !h) return;
    var k = sizeCanvas(titleCv, w, h, 2), g = titleCv.getContext('2d');
    g.setTransform(k, 0, 0, k, 0, 0);
    var v = view(w, h, w >= h ? .8 : .72, Math.max(22, Math.min(w, h) / 13), 6 + t * .5, t);
    drawScene(g, 'meadow', v);
    drawHeroes(g, v, t);
  }
  UI.drawHud = function (g, v) {
    if (screen !== 'title' || !v || !G() || G().state !== 'menu') return;
    hudCallT = now();
    if (!ownTitle) drawHeroes(g, v, hudCallT);
  };

  /* ------------------------------------------------------------------ level map ---------------------------------- */

  var pagesEl, worldEls = [], dotEls = [], arrowL, arrowR, totalEl, mapDirty = true, mapPage = 0, bgQueue = [];
  function buildMap() {
    scrMap = el('div', 'fwu-screen'); scrMap.id = 'fwu-map';
    pagesEl = el('div', 'fwu-pages');
    THEMES.forEach(function (theme, wi) {
      var info = worldInfo(theme), pg = el('section', 'fwu-world');
      pg.style.background = 'var(--fw-world-' + theme + '-sky, linear-gradient(180deg,' + info.f.sky.join(',') + '))';
      var cv = el('canvas', 'fwu-backdrop'); pg.appendChild(cv);
      pg.appendChild(el('div', 'veil'));
      var svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); svg.setAttribute('class', 'fwu-trail'); pg.appendChild(svg);
      var head = el('div', 'fwu-world-head');
      head.appendChild(el('div', 'fwu-plaque', '<small>World ' + (wi + 1) + '</small><span>' + esc(info.name) + '</span>'));
      var pill = el('div', 'fw-pill sm', starSvg('got') + '<span class="n">0/18</span>'); head.appendChild(pill);
      pg.appendChild(head);
      var nodes = el('div', 'fwu-nodes'), list = [];
      for (var j = 0; j < PER; j++) {
        (function (idx) {
          var nb = el('button', 'fwu-node'); nb.type = 'button';
          nb.style.setProperty('--c', info.ui);
          nb.addEventListener('click', function () { tapNode(idx, nb); });
          nodes.appendChild(nb); list.push(nb);
        })(wi * PER + j);
      }
      pg.appendChild(nodes);
      worldEls.push({ el: pg, cv: cv, svg: svg, nodes: list, pill: pill, theme: theme, info: info, drawn: '' });
      pagesEl.appendChild(pg);
    });
    scrMap.appendChild(pagesEl);
    var tl = el('div', 'fwu-corner tl');
    tl.appendChild(btn('plain round', icon('back'), 'Back to the title', function () { UI.show('title'); }));
    scrMap.appendChild(tl);
    var tr = el('div', 'fwu-corner tr');
    totalEl = el('div', 'fw-pill', starSvg('got') + '<span class="n">0/72</span>'); tr.appendChild(totalEl);
    scrMap.appendChild(tr);
    arrowL = btn('plain round fwu-arrow l', icon('left'), 'Previous world', function () { gotoPage(mapPage - 1, true); });
    arrowR = btn('plain round fwu-arrow r', icon('right'), 'Next world', function () { gotoPage(mapPage + 1, true); });
    scrMap.appendChild(arrowL); scrMap.appendChild(arrowR);
    var dots = el('div', 'fwu-dots');
    THEMES.forEach(function (theme, wi) {
      var d = el('button', 'fwu-dot'); d.type = 'button'; d.setAttribute('aria-label', worldInfo(theme).name);
      d.addEventListener('click', function () { snd('tap'); gotoPage(wi, true); });
      dots.appendChild(d); dotEls.push(d);
    });
    scrMap.appendChild(dots);
    var st; pagesEl.addEventListener('scroll', function () {
      var p = clamp(Math.round(pagesEl.scrollLeft / Math.max(1, pagesEl.clientWidth)), 0, THEMES.length - 1);
      if (p !== mapPage) { mapPage = p; syncPager(); }
      clearTimeout(st); st = setTimeout(queueBackdrops, 120);
    }, { passive: true });
    root.appendChild(scrMap);
  }
  function syncPager() {
    dotEls.forEach(function (d, i) { d.classList.toggle('on', i === mapPage); });
    arrowL.disabled = mapPage <= 0; arrowR.disabled = mapPage >= THEMES.length - 1;
  }
  function gotoPage(p, smooth) {
    p = clamp(p, 0, THEMES.length - 1);
    var x = p * pagesEl.clientWidth;
    if (smooth && pagesEl.scrollTo) { try { pagesEl.scrollTo({ left: x, behavior: 'smooth' }); } catch (e) { pagesEl.scrollLeft = x; } } else pagesEl.scrollLeft = x;
    mapPage = p; syncPager(); queueBackdrops();
  }
  function tapNode(i, nb) {
    if (!unlocked(i)) {
      snd('tap'); nb.classList.remove('nope'); void nb.offsetWidth; nb.classList.add('nope'); return;
    }
    snd('tap'); UI.play(i);
  }

  function smoothPath(pts) {
    var d = 'M' + pts[0][0].toFixed(1) + ' ' + pts[0][1].toFixed(1), i, p0, p1, p2, p3, t = .2;
    for (i = 0; i < pts.length - 1; i++) {
      p0 = pts[Math.max(0, i - 1)]; p1 = pts[i]; p2 = pts[i + 1]; p3 = pts[Math.min(pts.length - 1, i + 2)];
      d += 'C' + (p1[0] + (p2[0] - p0[0]) * t).toFixed(1) + ' ' + (p1[1] + (p2[1] - p0[1]) * t).toFixed(1) + ' ' +
        (p2[0] - (p3[0] - p1[0]) * t).toFixed(1) + ' ' + (p2[1] - (p3[1] - p1[1]) * t).toFixed(1) + ' ' + p2[0].toFixed(1) + ' ' + p2[1].toFixed(1);
    }
    return d;
  }
  function nodePoints(wi, w, h) {
    var pts = [], j, land = w > h;
    if (land) {
      /* the tiles keep 16 px above the ground line (drawn at .88 of the height), clear of the head plaque and its
         star pill, and 36 px or more from the side arrows */
      var x0 = Math.max(128, w * .14), top = 148, bot = Math.min(h - 84, h * .88 - 62), mid = (top + bot) / 2, amp = clamp((bot - top) / 2, 8, 66);
      for (j = 0; j < PER; j++) pts.push([x0 + (w - 2 * x0) * j / (PER - 1), mid + amp * Math.sin(j * 1.180 + wi * 1.900 + .6)]);
    } else {
      /* upright: the last tile stays 16 px above the ground line (at .86) and well above the arrows and the dots */
      var t0 = 214, b0 = Math.min(h - 150, h * .86 - 62), A = Math.min(w * .25, 150), flip = (wi % 2) ? -1 : 1;
      if (b0 - t0 < 5 * 44) b0 = t0 + 5 * 44;
      for (j = 0; j < PER; j++) pts.push([w / 2 + flip * ((j % 2) ? 1 : -1) * A * (.74 + .26 * Math.sin(j * 2.300 + wi * 1.700)), t0 + (b0 - t0) * j / (PER - 1)]);
    }
    return pts;
  }
  function layoutMap() {
    var w = pagesEl.clientWidth || W, h = pagesEl.clientHeight || H; if (!w || !h) return;
    var land = w > h, curI = currentLevel();
    worldEls.forEach(function (we, wi) {
      var pts = nodePoints(wi, w, h);
      we.pts = pts;
      we.nodes.forEach(function (nb, j) { nb.style.left = pts[j][0].toFixed(1) + 'px'; nb.style.top = pts[j][1].toFixed(1) + 'px'; });
      var all = land ? [[-70, pts[0][1] + 10]].concat(pts, [[w + 70, pts[PER - 1][1] - 10]]) : [[-70, pts[0][1] - 30]].concat(pts, [[w + 70, pts[PER - 1][1] + 40]]);
      var d = smoothPath(all), walked = '';
      // the part of the trail already walked is drawn in honey
      var upto = curI < 0 ? PER : clamp(curI - wi * PER, -1, PER);
      if (upto >= PER) walked = d; else if (upto >= 0) walked = smoothPath(all.slice(0, upto + 2));
      we.svg.setAttribute('viewBox', '0 0 ' + w + ' ' + h);
      we.svg.innerHTML = '<path d="' + d + '" fill="none" stroke="rgba(46,34,48,.5)" stroke-width="19" stroke-linecap="round"/>' +
        '<path d="' + d + '" fill="none" stroke="' + C.creamShade + '" stroke-width="13" stroke-linecap="round"/>' +
        '<path d="' + d + '" fill="none" stroke="' + C.creamHi + '" stroke-opacity=".75" stroke-width="3.500" stroke-linecap="round" stroke-dasharray="1 15"/>' +
        (walked ? '<path d="' + walked + '" fill="none" stroke="' + C.honey + '" stroke-width="13" stroke-linecap="round"/>' +
          '<path d="' + walked + '" fill="none" stroke="' + C.honeyHi + '" stroke-width="3.500" stroke-linecap="round" stroke-dasharray="1 15"/>' : '');
    });
    mapDirty = false;
    pagesEl.scrollLeft = mapPage * w;
    queueBackdrops();
  }
  function queueBackdrops() {
    var w = pagesEl.clientWidth || W, h = pagesEl.clientHeight || H, key = w + 'x' + h;
    [mapPage, mapPage + 1, mapPage - 1, mapPage + 2, mapPage - 2, mapPage + 3, mapPage - 3].forEach(function (p) {
      var we = worldEls[p];
      if (we && we.drawn !== key && bgQueue.indexOf(we) < 0) bgQueue.push(we);
    });
  }
  function drawBackdrop(we) {
    var w = pagesEl.clientWidth || W, h = pagesEl.clientHeight || H; if (!w || !h) return;
    var k = sizeCanvas(we.cv, w, h, 1.500 * K), g = we.cv.getContext('2d');
    g.setTransform(k, 0, 0, k, 0, 0);
    var zoom = clamp(Math.min(w, h) * .11, 34, 64);
    drawScene(g, we.theme, view(w, h, w > h ? .88 : .86, zoom, 2 + worldEls.indexOf(we) * 7, 3.700));
    we.drawn = w + 'x' + h;
  }
  function refreshMap() {
    var curI = currentLevel(), total = 0, n = levels().length;
    worldEls.forEach(function (we, wi) {
      var sum = 0;
      we.nodes.forEach(function (nb, j) {
        var i = wi * PER + j, open = unlocked(i), st = starsOf(i), isCur = i === curI && open, lv = levels()[i];
        sum += st;
        var key = (open ? 'o' : 'l') + st + (isCur ? 'c' : '') + (lv ? lv.id : '');
        if (nb._key === key) return; nb._key = key;
        nb.className = 'fwu-node' + (isCur ? ' current' : '') + (open ? '' : ' is-locked');
        nb.setAttribute('aria-label', 'Level ' + (wi + 1) + '-' + (j + 1) + (open ? (lv && lv.name ? ': ' + lv.name : '') + ', ' + st + ' of 3 stars' : ', locked'));
        nb.innerHTML = '';
        var tile = el('div', 'fw-level' + (open ? '' : ' locked'));
        if (open) {
          tile.style.setProperty('--c', we.info.ui); tile.style.setProperty('--cs', darker(we.info.ui, .38));
          tile.innerHTML = '<span>' + (j + 1) + '</span><div class="st">' + [0, 1, 2].map(function (s) { return starSvg(s < st ? 'got' : 'dim'); }).join('') + '</div>';
        } else tile.innerHTML = icon('lock');
        nb.appendChild(tile);
        if (isCur && lv && lv.shots && lv.shots.length) nb.appendChild(portraitCanvas(lv.shots[0], 46, 'fwu-here'));
      });
      total += sum;
      we.pill.querySelector('.n').textContent = sum + '/' + (PER * 3);
    });
    totalEl.querySelector('.n').textContent = total + '/' + (THEMES.length * PER * 3);
    void n;
  }

  /* ------------------------------------------------------------------ HUD ---------------------------------------- */

  var queueEl, scoreNum, meterEl, bannerEl, hintEl, hudKey = '', shownScore = 0, targetScore = 0, meterLit = 0;
  var hintQ = [], hintNow = null, hintT = 0, bannerUntil = 0, aimSince = 0;
  function buildHud() {
    hud = el('div'); hud.id = 'fwu-hud';
    var l = el('div', 'fwu-hud-l');
    l.appendChild(btn('plain round small', icon('pause'), 'Pause', function () { UI.openPause(); }));
    l.appendChild(btn('plain round small', icon('restart'), 'Restart level', function () { restart(); }));
    queueEl = el('div', 'fw-pill fwu-queue'); queueEl.setAttribute('aria-label', 'Heroes left'); l.appendChild(queueEl);
    hud.appendChild(l);
    var r = el('div', 'fwu-hud-r');
    var sc = el('div', 'fw-pill fwu-score');
    meterEl = el('span', 'fwu-meter'); sc.appendChild(meterEl);
    scoreNum = el('span', 'num', '0'); sc.appendChild(scoreNum);
    r.appendChild(sc); hud.appendChild(r);
    var c = el('div', 'fwu-hud-c');
    bannerEl = el('div', 'fwu-banner'); c.appendChild(bannerEl);
    hintEl = el('div', 'fwu-hint'); c.appendChild(hintEl);
    hud.appendChild(c);
    root.appendChild(hud);
  }
  function playing() { var g = G(), s = g && g.state; return s === 'aim' || s === 'flying' || s === 'settling'; }
  function levelIndexFromInfo() {
    var g = G(), inf = null; try { inf = g && g.info && g.info(); } catch (e) { inf = null; }
    if (!inf) return cur;
    var L = inf.level;
    if (typeof L === 'number') return L;
    if (L && typeof L === 'object') { var i = levels().indexOf(L); if (i >= 0) return i; L = L.id; }
    if (L != null) { for (var k = 0; k < levels().length; k++) if (levels()[k].id === L) return k; }
    return cur;
  }
  var infStars = null;
  function renderMeter(force) {
    var lv = levels()[cur], th = (lv && lv.stars) || [], lit = 0, i;
    /* the engine says what the result would be (no stars for a loss, at least one for a win); without that, the score */
    if (infStars != null) lit = clamp(infStars | 0, 0, 3);
    else for (i = 0; i < 3; i++) if (th[i] != null && targetScore >= th[i] && targetScore > 0) lit = i + 1;
    if (!force && lit === meterLit) return;
    var html = ''; for (i = 0; i < 3; i++) html += starSvg(i < lit ? 'got' : 'dim', (i < lit && i >= meterLit && !force) ? 'lit' : '');
    meterEl.innerHTML = html; meterLit = lit;
  }
  function renderQueue(kinds) {
    var key = kinds.join(',');
    if (key === hudKey) return; hudKey = key;
    queueEl.innerHTML = ''; queueEl.classList.toggle('empty', !kinds.length);
    if (!kinds.length) { queueEl.appendChild(el('span', 'none', 'Last one away')); return; }
    var max = VW < 400 ? 5 : 7, n = Math.min(kinds.length, max);
    for (var i = 0; i < n; i++) {
      var s = el('span', 'slot' + (i === 0 ? ' first' : '')); s.appendChild(portraitCanvas(kinds[i], i === 0 ? 36 : 30)); s.title = heroName(kinds[i]);
      queueEl.appendChild(s);
    }
    if (kinds.length > n) queueEl.appendChild(el('span', 'more', '+' + (kinds.length - n)));
  }
  function showBanner(i) {
    var lv = levels()[i]; if (!lv) return;
    var wi = Math.floor(i / PER), info = worldInfo(themeOf(i));
    bannerEl.innerHTML = '<small>' + esc(info.name) + ' &middot; Level ' + (wi + 1) + '-' + (i % PER + 1) + '</small><b>' + esc(lv.name || ('Level ' + (i + 1))) + '</b>';
    bannerEl.classList.add('is-on'); bannerUntil = now() + 2.300;
  }
  function pushHint(h) { hintQ.push(h); }
  function hideHint() { hintEl.classList.remove('is-on'); hintNow = null; }
  function tickHints(t, inf) {
    if (bannerUntil && t > bannerUntil) { bannerEl.classList.remove('is-on'); bannerUntil = 0; hintT = t + .3; }
    var g = G(), aiming = !!(g && g.state === 'aim') && !!inf && inf.tinkersLeft > 0;
    /* a hero is introduced only once the aim has lasted a moment: never in the instant before a win */
    if (!aiming) aimSince = 0; else if (!aimSince) aimSince = t;
    var loaded = (aiming && t - aimSince > .45 && inf.shotsLeft && inf.shotsLeft[0]) || null;
    if (hintNow && hintNow.until && t > hintNow.until) { hideHint(); hintT = t + .35; }
    if (hintNow || bannerUntil || t < hintT || overlay) return;
    var h = null;
    if (hintQ.length) h = hintQ.shift();                       // the level's own hint comes first
    else if (loaded && !saved.seen[loaded]) {                    // then a hero's ability, the first time it is on the sling
      var hi = heroInfo(loaded);
      if (hi && hi.hint) { saved.seen[loaded] = 1; save(); h = { kind: loaded, text: hi.hint, title: heroName(loaded), sticky: true }; }
    }
    if (!h) return;
    hintNow = h;
    hintEl.innerHTML = ''; hintEl.classList.toggle('plain', !h.kind);
    if (h.kind) hintEl.appendChild(portraitCanvas(h.kind, 40));
    hintEl.appendChild(el('span', '', (h.title ? '<b>' + esc(h.title) + '</b>' : '') + esc(h.text)));
    hintEl.classList.add('is-on');
    h.until = h.sticky ? t + 14 : t + 6;
  }
  function tickHud(t, dt) {
    var g = G(), inf = null; try { inf = g && g.info && g.info(); } catch (e) { inf = null; }
    infStars = inf && typeof inf.stars === 'number' ? inf.stars : null;
    if (inf) {
      renderQueue(inf.shotsLeft || []);
      if ((inf.score || 0) !== targetScore || !scoreNum.style.minWidth) {
        targetScore = inf.score || 0;
        /* the pill is as wide as the number it is counting up to, so the digits never run into the stars */
        scoreNum.style.minWidth = (fmt(targetScore).length - (targetScore >= 1000 ? .45 : 0)).toFixed(2) + 'ch';
      }
    }
    if (shownScore !== targetScore) {
      var d = targetScore - shownScore, step = d * Math.min(1, dt * 9);
      if (Math.abs(d) < 12) shownScore = targetScore; else shownScore += (d > 0 ? Math.max(11, step) : Math.min(-11, step));
      if ((d > 0 && shownScore > targetScore) || (d < 0 && shownScore < targetScore)) shownScore = targetScore;
      scoreNum.textContent = fmt(shownScore);
    }
    renderMeter(false);
    tickHints(t, inf);
  }
  function bumpScore() { scoreNum.classList.remove('bump'); void scoreNum.offsetWidth; scoreNum.classList.add('bump'); }

  /* ------------------------------------------------------------------ panels ------------------------------------- */

  var toggles = [], winP = {}, loseP = {}, pauseLvl;
  function scrim(name, panel) {
    var s = el('div', 'fwu-scrim'), f = el('div', 'fwu-fit'); f.appendChild(panel); s.appendChild(f);
    s._fit = f; scrims[name] = s; root.appendChild(s); return s;
  }
  function toggleBtn(kind, label) {
    var w = el('label', 'fwu-tog'), b = btn('plain round', icon(kind), label, function () { flip(kind); });
    w.appendChild(b); w.appendChild(el('span', '', label));
    toggles.push({ kind: kind, btn: b }); return w;
  }
  function toggleRow(kind, label) {
    var b = el('button', 'fwu-set', '<span class="lab">' + icon(kind) + label + '</span><span class="fw-toggle"></span>'); b.type = 'button';
    b.setAttribute('role', 'switch');
    b.addEventListener('click', function () { flip(kind); snd('tap'); });
    toggles.push({ kind: kind, row: b, sw: b.querySelector('.fw-toggle') }); return b;
  }
  function flip(kind) {
    if (kind === 'sound') { saved.sound = !saved.sound; save(); applyAudio(); }
    else if (kind === 'music') { saved.music = !saved.music; save(); applyAudio(); }
    else if (kind === 'full') fsToggle();
    syncToggles(); setTimeout(syncToggles, 300);
  }
  function syncToggles() {
    toggles.forEach(function (t) {
      var on = t.kind === 'sound' ? saved.sound : t.kind === 'music' ? saved.music : fsOn();
      if (t.btn) { t.btn.classList.toggle('is-off', !on); t.btn.setAttribute('aria-pressed', on ? 'true' : 'false'); }
      if (t.sw) { t.sw.classList.toggle('off', !on); t.row.setAttribute('aria-checked', on ? 'true' : 'false'); }
    });
  }
  function buildPanels() {
    // pause
    var p = el('div', 'fw-panel'); p.appendChild(el('div', 'fw-ribbon', 'Paused'));
    pauseLvl = el('div', 'fwu-lvl', ''); p.appendChild(pauseLvl);
    var r1 = el('div', 'fwu-row'); r1.appendChild(btn('go big', icon('play') + '<span>Resume</span>', 'Resume', resume)); p.appendChild(r1);
    var r2 = el('div', 'fwu-row');
    r2.appendChild(btn('danger', icon('restart') + '<span>Restart</span>', 'Restart level', restart));
    r2.appendChild(btn('plain', icon('map') + '<span>Level map</span>', 'Level map', toMap));
    p.appendChild(r2); p.appendChild(el('div', 'fwu-divide'));
    var r3 = el('div', 'fwu-row');
    r3.appendChild(toggleBtn('sound', 'Sound')); r3.appendChild(toggleBtn('music', 'Music'));
    if (fsCan) r3.appendChild(toggleBtn('full', 'Full screen'));
    p.appendChild(r3);
    scrim('pause', p);

    // settings
    p = el('div', 'fw-panel'); p.appendChild(el('div', 'fw-ribbon', 'Settings'));
    p.appendChild(toggleRow('sound', 'Sound')); p.appendChild(toggleRow('music', 'Music'));
    if (fsCan) p.appendChild(toggleRow('full', 'Full screen'));
    var r4 = el('div', 'fwu-row'); r4.style.marginTop = '14px';
    r4.appendChild(btn('', icon('check') + '<span>Done</span>', 'Done', function () { UI.closeOverlay(); })); p.appendChild(r4);
    scrim('settings', p).addEventListener('click', function (ev) { if (ev.target === scrims.settings) UI.closeOverlay(); });

    // win
    p = el('div', 'fw-panel'); winP.panel = p;
    winP.ribbon = el('div', 'fw-ribbon', 'Cleared!'); p.appendChild(winP.ribbon);
    winP.peeks = el('div'); p.appendChild(winP.peeks);
    winP.lvl = el('div', 'fwu-lvl'); p.appendChild(winP.lvl);
    winP.stars = el('div', 'fwu-stars'); p.appendChild(winP.stars);
    winP.score = el('div', 'fwu-scoreline', '0'); p.appendChild(winP.score);
    winP.best = el('div', 'fwu-best'); p.appendChild(winP.best);
    var r5 = el('div', 'fwu-row');
    r5.appendChild(btn('plain round', icon('map'), 'Level map', toMap));
    r5.appendChild(btn('plain round', icon('restart'), 'Play this level again', restart));
    winP.next = btn('big', '<span>Next</span>' + icon('next'), 'Next level', next); r5.appendChild(winP.next);
    p.appendChild(r5);
    scrim('win', p);

    // lose
    p = el('div', 'fw-panel'); loseP.panel = p;
    loseP.ribbon = el('div', 'fw-ribbon', 'So close!'); p.appendChild(loseP.ribbon);
    loseP.face = el('div'); p.appendChild(loseP.face);
    loseP.msg = el('div', 'fwu-lose-msg'); p.appendChild(loseP.msg);
    loseP.sub = el('div', 'fwu-sub'); p.appendChild(loseP.sub);
    var r6 = el('div', 'fwu-row');
    r6.appendChild(btn('plain round', icon('map'), 'Level map', toMap));
    r6.appendChild(btn('big', icon('restart') + '<span>Try again</span>', 'Try again', restart));
    p.appendChild(r6);
    scrim('lose', p);
  }
  function fitPanel() {
    if (!overlay || !scrims[overlay]) return;
    var f = scrims[overlay]._fit, p = f.firstChild; f.style.transform = '';
    var pw = p.offsetWidth, ph = p.offsetHeight; if (!pw || !ph) return;
    var k = Math.min(1, (VW - 16) / (pw + 12), (VH - 12) / (ph + 44));       // room for the ribbon above and the lip below
    f.style.transform = k < 1 ? 'scale(' + k.toFixed(3) + ')' : '';
  }
  function openOverlay(name) {
    Object.keys(scrims).forEach(function (k) { scrims[k].classList.toggle('is-on', k === name); });
    overlay = name; syncToggles(); fitPanel();
  }
  UI.closeOverlay = function () {
    clearTimers();
    Object.keys(scrims).forEach(function (k) { scrims[k].classList.remove('is-on'); });
    overlay = null;
  };
  function levelLabel(i) {
    var lv = levels()[i]; if (!lv) return '';
    return worldInfo(themeOf(i)).name + ' ' + (Math.floor(i / PER) + 1) + '-' + (i % PER + 1) + (lv.name ? ' \u00b7 ' + lv.name : '');
  }

  UI.openSettings = function () { openOverlay('settings'); };
  UI.openPause = function () {
    var g = G(); if (!g) return;
    try { if (g.state !== 'paused') g.pause(true); } catch (e) { /* ignore */ }
    pauseLvl.textContent = levelLabel(cur);
    openOverlay('pause');
  };
  function resume() {
    UI.closeOverlay();
    var g = G(); try { if (g) g.pause(false); } catch (e) { /* ignore */ }
  }
  function restart() {
    UI.closeOverlay();
    var g = G(); if (!g) return;
    try { g.restart(); if (g.state === 'paused') g.pause(false); } catch (e) { /* ignore */ }
  }
  var leaving = false;
  function toMap() {
    UI.closeOverlay();
    var g = G();
    try {
      if (g) {
        var quit = g.quit || g.stop || g.menu;
        leaving = true;
        if (typeof quit === 'function') quit.call(g); else if (playing()) g.pause(true);
        leaving = false;
      }
    } catch (e) { /* ignore */ }
    musicNow = null; UI.show('map');
  }
  function next() {
    var n = cur + 1;
    if (n >= levels().length || !unlocked(n)) { toMap(); return; }
    if (n % PER === 0) { toMap(); return; }      // a new world: show it on the map first
    UI.play(n);
  }
  UI.play = function (i) {
    var g = G(); if (!g || !levels()[i]) return;
    UI.closeOverlay(); cur = i;
    UI.show('game');
    try { g.start(i); if (g.state === 'paused') g.pause(false); } catch (e) { if (window.console) console.error(e); }
  };

  var WIN_TITLES = ['Cleared!', 'Cleared!', 'Well flung!', 'Splendid!'];
  var LOSE_LINES = ['The Tinkers wobbled. One more go?', 'Nearly had them. Try a new angle?', 'Good try! The sapling is ready when you are.', 'That rattled their gears. Again?'];
  var loseN = 0;
  function showWin(d) {
    if (screen !== 'game') return;
    d = d || {};
    var g = G(), inf = null; try { inf = g.info(); } catch (e) { inf = {}; }
    var score = d.score != null ? d.score : (inf.score || 0), stars = clamp((d.stars != null ? d.stars : inf.stars) | 0, 0, 3);
    var best = Math.max(d.best || 0, score, prevBest), isNew = (d.newBest != null ? !!d.newBest : score > prevBest) && prevBest > 0, lv = levels()[cur] || {};
    var last = cur + 1 >= levels().length;
    clearTimers(); hideHint(); hintQ.length = 0;
    winP.ribbon.textContent = last ? 'The forest is free!' : WIN_TITLES[stars];
    winP.lvl.textContent = levelLabel(cur);
    winP.peeks.innerHTML = '';
    var shots = lv.shots || [], k1 = shots[0], k2 = null;
    for (var i = 1; i < shots.length; i++) if (shots[i] !== k1) { k2 = shots[i]; break; }
    if (k1) winP.peeks.appendChild(portraitCanvas(k1, 74, 'fwu-peek'));
    if (k2) winP.peeks.appendChild(portraitCanvas(k2, 74, 'fwu-peek left'));
    winP.stars.innerHTML = '';
    var cells = [];
    for (i = 0; i < 3; i++) {
      var c = el('div', 'fwu-star', starSvg('sock', 'sock', true) + starSvg('got', 'got', true));
      c.style.setProperty('--fx', ((i - 1) * 90 - 40) + 'px');
      winP.stars.appendChild(c); cells.push(c);
    }
    winP.score.textContent = '0'; winP.score.classList.remove('done');
    winP.best.innerHTML = '<span>Best ' + fmt(isNew ? prevBest : best) + '</span><span class="fwu-newbest">New best!</span>';
    winP.next.innerHTML = last ? icon('map') + '<span>Map</span>' : '<span>Next</span>' + icon('next');
    winP.next.classList.remove('beckon');
    openOverlay('win');
    // the ceremony: one star every 350 ms, each with a chime, while the score counts up
    var t0 = 420;
    cells.forEach(function (c, i) {
      if (i >= stars) return;
      later(function () {
        c.classList.add('landed');
        for (var s = 0; s < 9; s++) {
          var a = s / 9 * Math.PI * 2 + i, sp = el('i', 'fwu-spark' + (s % 2 ? ' s2' : '')), R = 46 + (s % 3) * 14;
          sp.style.setProperty('--dx', (Math.cos(a) * R).toFixed(0) + 'px'); sp.style.setProperty('--dy', (Math.sin(a) * R).toFixed(0) + 'px');
          c.appendChild(sp);
        }
        later(function () { snd('star', { index: i, n: i }); }, 300);
      }, t0 + i * 350);
    });
    var cs = now(), dur = clamp(.5 + stars * .35, .7, 1.600);
    (function count() {
      if (overlay !== 'win') return;
      var q = clamp((now() - cs - .35) / dur, 0, 1), e = 1 - Math.pow(1 - q, 3);
      winP.score.textContent = fmt(score * e);
      if (q < 1) { timers.push(setTimeout(count, 30)); return; }
      winP.score.textContent = fmt(score); winP.score.classList.add('done');
      if (isNew) { winP.best.firstChild.textContent = 'Best ' + fmt(best); winP.best.lastChild.classList.add('is-on'); }
      winP.next.classList.add('beckon');
    })();
  }
  function showLose(d) {
    if (screen !== 'game') return;
    var g = G(), inf = null; try { inf = g.info(); } catch (e) { inf = {}; }
    var lv = levels()[cur] || {}, left = ((d && d.tinkersLeft != null) ? d.tinkersLeft : inf.tinkersLeft) | 0;
    clearTimers(); hideHint(); hintQ.length = 0;
    loseP.face.innerHTML = '';
    var kind = (lv.shots && lv.shots[(loseN) % lv.shots.length]) || 'hedgehog';
    loseP.face.appendChild(portraitCanvas(kind, 92, 'fwu-lose-face'));
    loseP.ribbon.textContent = left === 1 ? 'So close!' : 'Nearly!';
    loseP.msg.textContent = LOSE_LINES[loseN++ % LOSE_LINES.length];
    loseP.sub.textContent = left > 0 ? (left === 1 ? 'Just one Tinker left standing.' : left + ' Tinkers left standing.') : 'Every level can be cleared.';
    openOverlay('lose');
  }

  /* ------------------------------------------------------------------ game events -------------------------------- */

  var hooked = false;
  function hookGame() {
    var g = G();
    if (!g || !g.on) { if (!hooked) setTimeout(hookGame, 200); return; }
    if (hooked) return; hooked = true;
    g.on('start', function (d) {
      cur = (d && typeof d.level === 'number') ? d.level : levelIndexFromInfo();
      var lv = levels()[cur], r = rec(cur);
      prevBest = (r && r.best) || 0;
      clearTimers(); UI.closeOverlay();
      shownScore = targetScore = 0; scoreNum.textContent = '0'; scoreNum.style.minWidth = ''; hudKey = '\u0000'; meterLit = 0; infStars = 0; renderMeter(true);
      hintQ.length = 0; hideHint(); hintT = 0;
      if (screen !== 'game') UI.show('game');
      showBanner(cur);
      if (lv && lv.hint) pushHint({ text: lv.hint });
      musicNow = 'level';
    });
    g.on('launch', function () {
      if (hintNow) hintNow.until = Math.min(hintNow.until, now() + (hintNow.sticky ? 3.200 : 1.200));
      hintQ.length = 0;
      if (bannerUntil) bannerUntil = Math.min(bannerUntil, now() + .2);
    });
    g.on('score', function () {
      bumpScore();
      var inf = null; try { inf = g.info(); } catch (e) { inf = null; }
      if (inf && inf.tinkersLeft === 0) {             // the last Tinker is gone: no more advice
        hintQ.length = 0;
        if (hintNow) hintNow.until = Math.min(hintNow.until, now() + .25);
      }
    });
    g.on('win', function (d) { clearTimers(); later(function () { showWin(d); }, 650); });
    g.on('lose', function (d) { clearTimers(); later(function () { showLose(d); }, 550); });
    g.on('state', function () {
      var s = g.state;
      if (s === 'paused' && screen === 'game' && !overlay && !leaving) UI.openPause();
      else if (overlay === 'pause' && s !== 'paused') UI.closeOverlay();
    });
  }

  /* ------------------------------------------------------------------ screens and the frame loop ----------------- */

  /* The level map covers the whole play canvas once it has faded in: the engine need not draw behind it. */
  var shownT = 0;
  UI.covered = function () { return built && screen === 'map' && now() - shownT > .6; };
  UI.show = function (name) {
    if (!built) return;
    if (name !== 'game') UI.closeOverlay();
    screen = name; shownT = now();
    scrTitle.classList.toggle('is-on', name === 'title');
    scrMap.classList.toggle('is-on', name === 'map');
    hud.classList.toggle('is-on', name === 'game');
    if (name === 'map') {
      refreshMap();
      var c = currentLevel(); if (c < 0) c = cur >= 0 ? cur : 0;
      if (cur >= 0 && cur + 1 === c && c % PER !== 0) c = cur;      // stay on the page of the level just played
      mapPage = clamp(Math.floor(c / PER), 0, THEMES.length - 1);
      layoutMap(); syncPager();
    }
    if (name === 'title') { logoEl.style.animation = 'none'; void logoEl.offsetWidth; logoEl.style.animation = ''; }
    menuMusic();
  };

  var lastT = 0;
  function frame() {
    requestAnimationFrame(frame);
    var t = now(), dt = Math.min(.1, t - lastT || .016); lastT = t;
    if (screen === 'title' && !document.hidden) drawTitle(t);
    else if (screen === 'map') {
      if (mapDirty) layoutMap();
      if (bgQueue.length) drawBackdrop(bgQueue.shift());
    } else if (screen === 'game') tickHud(t, dt);
  }

  if (document.body) build(); else document.addEventListener('DOMContentLoaded', build);
})();
