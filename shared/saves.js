// Save slots for every game in the arcade. A game keeps reading and writing its own localStorage keys;
// this file parks the other slots' copies of those keys under one key per game and swaps them on a load.
// A page sets window.ARCADE_SAVES = {game, keys:[...], prefixes:[...], label(get), accent} before this script.
(function () {
  'use strict';
  var C = window.ARCADE_SAVES; if (!C || !C.game) return;
  var META = 'arcade.saves.' + C.game, MAX = 6, LS;
  try { LS = window.localStorage; LS.getItem(META); } catch (e) { return; }
  var rawSet = Storage.prototype.setItem, rawDel = Storage.prototype.removeItem, frozen = false, stampT = 0;
  function mine(k) {
    k = String(k); if (k === META) return false;
    if (C.keys && C.keys.indexOf(k) >= 0) return true;
    for (var i = 0; C.prefixes && i < C.prefixes.length; i++) if (k.indexOf(C.prefixes[i]) === 0) return true;
    return false;
  }
  function liveKeys() { var a = []; for (var i = 0; i < LS.length; i++) { var k = LS.key(i); if (mine(k)) a.push(k); } return a; }
  function snap() { var d = {}; liveKeys().forEach(function (k) { d[k] = LS.getItem(k); }); return d; }
  function readMeta() {
    var m = null; try { m = JSON.parse(LS.getItem(META)); } catch (e) { }
    if (!m || typeof m !== 'object' || !Array.isArray(m.slots)) m = null;
    if (m) m.slots = m.slots.filter(function (s) { return s && typeof s === 'object' && typeof s.id === 'string'; });
    if (!m || !m.slots.length) { var id = newId(); m = { cur: id, slots: [{ id: id, t: liveKeys().length ? Date.now() : 0 }] }; }
    if (!m.slots.some(function (s) { return s.id === m.cur; })) m.cur = m.slots[0].id;
    return m;
  }
  function writeMeta(m) { try { rawSet.call(LS, META, JSON.stringify(m)); return true; } catch (e) { return false; } }
  function newId() { return Date.now().toString(36) + Math.floor(Math.random() * 1e6).toString(36); }
  function cur(m) { for (var i = 0; i < m.slots.length; i++) if (m.slots[i].id === m.cur) return m.slots[i]; return m.slots[0]; }

  // A write to one of the game's keys stamps the slot in use with the time. After a swap the page's own
  // late writes (made as it unloads) are dropped, so they cannot land in the slot just loaded.
  Storage.prototype.setItem = function (k, v) {
    if (this === LS && mine(k)) {
      if (frozen) return;
      var changed = LS.getItem(k) !== String(v); rawSet.call(this, k, v);
      if (changed && Date.now() - stampT > 2000) { stampT = Date.now(); var m = readMeta(); cur(m).t = stampT; writeMeta(m); }
      return;
    }
    return rawSet.call(this, k, v);
  };
  Storage.prototype.removeItem = function (k) { if (this === LS && mine(k) && frozen) return; return rawDel.call(this, k); };

  function park(m) { var c = cur(m); c.d = snap(); }                       // the slot in use takes a copy of the live keys
  function putLive(d) { liveKeys().forEach(function (k) { rawDel.call(LS, k); }); for (var k in d || {}) if (mine(k)) rawSet.call(LS, k, d[k]); }
  function reload() { frozen = true; try { location.reload(); } catch (e) { } }
  function flush() { try { window.dispatchEvent(new Event('pagehide')); } catch (e) { } }   // lets the game write what it holds in memory
  function load(id) {
    flush(); var m = readMeta(); if (id === m.cur) return false;
    var t = null; m.slots.forEach(function (s) { if (s.id === id) t = s; }); if (!t) return false;
    park(m); var d = t.d || {}; delete t.d; m.cur = id;
    if (!writeMeta(m)) return false;                                         // no room: nothing has been swapped yet
    putLive(d); reload(); return true;
  }
  function fresh() {
    flush(); var m = readMeta(); if (m.slots.length >= MAX) return false;
    park(m); var id = newId(); m.slots.push({ id: id, t: Date.now() }); m.cur = id;
    if (!writeMeta(m)) return false;
    var keep = {}; (C.carry || []).forEach(function (k) { var v = LS.getItem(k); if (v != null) keep[k] = v; });   // settings such as sound carry over
    putLive(keep); reload(); return true;
  }
  function remove(id) {
    var m = readMeta(), wasCur = id === m.cur;
    m.slots = m.slots.filter(function (s) { return s.id !== id; });
    if (!wasCur) { writeMeta(m); return false; }
    if (!m.slots.length) { var nid = newId(); m.slots = [{ id: nid, t: Date.now() }]; m.cur = nid; writeMeta(m); putLive({}); reload(); return true; }
    m.slots.sort(function (a, b) { return b.t - a.t; }); var t = m.slots[0], d = t.d || {}; delete t.d; m.cur = t.id; writeMeta(m); putLive(d); reload(); return true;
  }
  function list() {
    var m = readMeta();
    return m.slots.map(function (s) {
      var d = s.id === m.cur ? snap() : (s.d || {}), lab = '';
      try { lab = C.label ? String(C.label(function (k) { return d[k] == null ? null : d[k]; }) || '') : ''; } catch (e) { }
      return { id: s.id, t: s.t || 0, cur: s.id === m.cur, label: lab || 'New game' };
    }).sort(function (a, b) { return (b.cur && !b.t ? 1 : 0) - (a.cur && !a.t ? 1 : 0) || b.t - a.t; });
  }
  function when(t) {
    if (!t) return '';
    var d = new Date(t);
    try { return d.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) + ' \u00b7 ' + d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' }); }
    catch (e) { return d.toDateString() + ' ' + d.getHours() + ':' + ('0' + d.getMinutes()).slice(-2); }
  }

  // ---------- the panel ----------
  var el = null, askId = '';
  var ICON = {
    bin: '<svg viewBox="0 0 24 24"><path d="M5 7h14M10 7V4.5h4V7M7 7l1 12.5h8L17 7M10.5 10.5v6M13.5 10.5v6"/></svg>',
    yes: '<svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
    no: '<svg viewBox="0 0 24 24"><path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/></svg>',
    plus: '<svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg>',
    go: '<svg viewBox="0 0 24 24"><path d="M9 6l6 6-6 6"/></svg>'
  };
  function css() {
    var a = C.accent || '#3b4a8c', s = document.createElement('style');
    s.textContent =
      '#asv{position:fixed;inset:0;z-index:9999;display:none;align-items:center;justify-content:center;padding:16px;background:rgba(24,18,28,.55);font-family:ui-rounded,"SF Pro Rounded",system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;touch-action:manipulation;-webkit-tap-highlight-color:transparent}' +
      '#asv.on{display:flex;animation:asvf .2s}@keyframes asvf{from{opacity:0}}@keyframes asvr{from{opacity:0;transform:translateY(14px) scale(.97)}}' +
      '#asv .c{width:100%;max-width:400px;max-height:100%;overflow:auto;background:#fdf8ee;color:#33283a;border-radius:22px;padding:16px;box-shadow:0 18px 50px rgba(0,0,0,.4);animation:asvr .28s cubic-bezier(.2,1.3,.4,1)}' +
      '#asv h2{margin:0 0 10px;font-size:20px;font-weight:800;display:flex;align-items:center;justify-content:space-between}' +
      '#asv button{font:inherit;color:inherit;border:0;background:none;cursor:pointer;padding:0}' +
      '#asv svg{width:22px;height:22px;fill:none;stroke:currentColor;stroke-width:2.3;stroke-linecap:round;stroke-linejoin:round;display:block}' +
      '#asv .r{display:flex;align-items:stretch;gap:8px;margin-top:8px;animation:asvr .3s backwards}' +
      '#asv .s{flex:1;min-width:0;display:flex;align-items:center;gap:10px;text-align:left;padding:11px 12px;border-radius:15px;background:#fff;box-shadow:0 2px 0 #dccfb6,inset 0 0 0 1.5px #eadfc8}' +
      '#asv .s:active{transform:translateY(2px);box-shadow:0 0 0 #dccfb6,inset 0 0 0 1.5px #eadfc8}' +
      '#asv .s.cur{box-shadow:0 2px 0 ' + a + ',inset 0 0 0 2.5px ' + a + '}' +
      '#asv .s b{display:block;font-size:16.5px;font-weight:800;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +
      '#asv .s em{display:block;font-style:normal;font-size:13px;font-weight:700;color:#7d6f7c;margin-top:2px;white-space:nowrap}' +
      '#asv .s span{flex:1;min-width:0}#asv .s i{flex:none;color:' + a + '}' +
      '#asv .s.cur i{font-style:normal;font-size:11.5px;font-weight:800;letter-spacing:.08em;text-transform:uppercase}' +
      '#asv .x{flex:none;width:46px;border-radius:15px;display:grid;place-items:center;color:#8d7f8a;background:#f2e9d6}' +
      '#asv .x.y{background:#c9463d;color:#fff}#asv .x.n{background:#e6dcc6;color:#33283a}' +
      '#asv .new{width:100%;margin-top:12px;padding:13px;border-radius:15px;display:flex;align-items:center;justify-content:center;gap:8px;font-size:16.5px;font-weight:800;color:#fff;background:' + a + ';box-shadow:0 3px 0 rgba(0,0,0,.28)}' +
      '#asv .new:active{transform:translateY(2px);box-shadow:0 1px 0 rgba(0,0,0,.28)}#asv .new[disabled]{opacity:.4}' +
      '#asv .cl{width:40px;height:40px;border-radius:13px;display:grid;place-items:center;background:#f2e9d6}';
    document.head.appendChild(s);
  }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function draw() {
    var L = list(), h = '<div class="c"><h2>Saved games<button class="cl" data-a="close" aria-label="Close">' + ICON.no + '</button></h2>';
    L.forEach(function (s, i) {
      h += '<div class="r" style="animation-delay:' + (i * .05) + 's"><button class="s' + (s.cur ? ' cur' : '') + '" data-a="load" data-id="' + s.id + '"><span><b>' + esc(s.label) + '</b><em>' + esc(when(s.t) || 'Not played yet') + '</em></span><i>' + (s.cur ? 'Playing' : ICON.go) + '</i></button>';
      if (askId === s.id) h += '<button class="x y" data-a="yes" data-id="' + s.id + '" aria-label="Delete this save for good">' + ICON.yes + '</button><button class="x n" data-a="no" aria-label="Keep this save">' + ICON.no + '</button>';
      else h += '<button class="x" data-a="ask" data-id="' + s.id + '" aria-label="Delete this save">' + ICON.bin + '</button>';
      h += '</div>';
    });
    h += '<button class="new" data-a="new"' + (L.length >= MAX ? ' disabled' : '') + '>' + ICON.plus + 'New game</button></div>';
    el.innerHTML = h;
  }
  function open() {
    if (!el) {
      css(); el = document.createElement('div'); el.id = 'asv'; document.body.appendChild(el);
      el.addEventListener('click', function (e) {
        if (e.target === el) { close(); return; }
        var b = e.target.closest ? e.target.closest('[data-a]') : null; if (!b) return;
        var a = b.getAttribute('data-a'), id = b.getAttribute('data-id');
        if (a === 'close') close();
        else if (a === 'load') { if (!load(id)) close(); }
        else if (a === 'new') fresh();
        else if (a === 'ask') { askId = id; draw(); }
        else if (a === 'no') { askId = ''; draw(); }
        else if (a === 'yes') { askId = ''; if (!remove(id)) draw(); }
      });
      ['pointerdown', 'touchstart', 'mousedown', 'keydown'].forEach(function (n) { el.addEventListener(n, function (e) { e.stopPropagation(); }); });
    }
    flush(); askId = ''; draw(); el.classList.add('on');
  }
  function close() { if (el) el.classList.remove('on'); }
  window.ArcadeSaves = { open: open, close: close, list: list, load: load, fresh: fresh, remove: remove, when: when, max: MAX };
})();
