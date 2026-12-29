'use strict';
// art_render.js : rendered sprites (3D models built in Blender by appletown/blender/, see its README.md) for Appletown.
//
// Loads img/sprites.json and the WebP pictures it lists (relative to this script, so it works offline and from any
// folder) and, as each picture arrives, installs it as the art of its building type:
//
//   ART[type].variants          number of rendered variants
//   ART[type].sprite(variant)   -> {c, ax, ay, w, h}: c is the image; w, h its draw size in map pixels (image size / SCALE);
//                               ax, ay the footprint's north corner inside it. Draw it exactly like a K sprite:
//                               g.drawImage(s.c, X - s.ax, Y - s.ay, s.w, s.h)
//   ART[type].points[variant]   named points in map pixels relative to the same anchor, for moving parts drawn in dyn:
//                               {smoke: {x, y}, door: {x, y}, ...} (a chimney top, a door step, a weathervane ...)
//   ART[type].dyn               left as it was
//
// Until a variant's picture has loaded, the sprite function that existed before keeps answering for it (called with
// variant % its own number of variants). A type with no earlier art gets its first loaded picture meanwhile.
// Load this file after the code-drawn art files (art_land, art_town, art_farm); before or after game.js both work.
// It is safe when ART, K, LAND or the engine are absent.
//
// After each install it asks the engine to drop what it cached for that type: LAND.invalidate() if present, and, if the
// engine's caches are reachable by name (SPR, THUMB and REC in game.js), the cached sprites, thumbnail and building
// records of that type, so buildings already on the map change picture at once.
//
// window.RENDER = { scale, data (sprites.json), base (URL of img/), sprites[type][variant], ready (a Promise that
//                   settles when every picture has loaded or failed), failed: [file names] }
(function () {
  const W = window; if (!W.ART) W.ART = {};
  const ART = W.ART, me = document.currentScript, base = new URL('../img/', me && me.src ? me.src : document.baseURI).href;
  const R = W.RENDER = { scale: 3, data: null, base, sprites: {}, failed: [], ready: null };

  function getJSON(url) {
    const xhr = () => new Promise((ok, no) => { const x = new XMLHttpRequest(); x.open('GET', url); x.onload = () => { try { ok(JSON.parse(x.responseText)); } catch (e) { no(e); } }; x.onerror = no; x.send(); });
    if (typeof fetch !== 'function') return xhr();
    return fetch(url).then(r => { if (!r.ok) throw new Error(r.status); return r.json(); }).catch(xhr);
  }

  function refresh(type) {
    /* global SPR, THUMB, REC, LAND, freeComp */
    try { if (typeof SPR !== 'undefined' && SPR) for (const k of Object.keys(SPR)) if (k.split(':')[0] === type) delete SPR[k]; } catch (e) {}
    try { if (typeof THUMB !== 'undefined' && THUMB) delete THUMB[type]; } catch (e) {}
    try { if (typeof REC !== 'undefined' && REC && REC.forEach) REC.forEach((r, id) => { if (r && r.e && r.e.type === type) { if (r.cv && typeof freeComp === 'function') freeComp(r); REC.delete(id); } }); } catch (e) {}
    try { if (typeof LAND !== 'undefined' && LAND && typeof LAND.invalidate === 'function') LAND.invalidate(); } catch (e) {}
  }

  function install(type, v, n, d, img) {
    const S = R.scale, sp = { c: img, ax: d.ax / S, ay: d.ay / S, w: d.pw / S, h: d.ph / S, rendered: true }, pts = {};
    for (const k in d.points || {}) pts[k] = { x: d.points[k][0] / S - sp.ax, y: d.points[k][1] / S - sp.ay };
    const a = ART[type] || (ART[type] = {}); let st = a._render;
    if (!st) {
      st = a._render = { prev: typeof a.sprite === 'function' ? a.sprite : null, prevN: a.variants > 0 ? a.variants | 0 : 1, got: [] };
      a.sprite = function (variant) {
        const i = (((variant | 0) % n) + n) % n; if (st.got[i]) return st.got[i];
        if (st.prev) return st.prev.call(a, i % st.prevN);
        return st.got.find(Boolean);
      };
      a.variants = n; a.points = [];
    }
    st.got[v] = sp; a.points[v] = pts; (R.sprites[type] || (R.sprites[type] = []))[v] = sp; refresh(type);
  }

  R.ready = getJSON(base + 'sprites.json').then(data => {
    R.data = data; R.scale = data.scale || 3; const jobs = [];
    for (const type in data.sprites || {}) {
      const e = data.sprites[type]; if (e.dev) continue;                       // calibration and other test pictures are not art
      const vs = e.variants || [];
      vs.forEach((d, v) => {
        if (!d || !d.file) return;
        jobs.push(new Promise(done => {
          const img = new Image(); img.decoding = 'async';
          img.onload = () => { try { install(type, v, vs.length, d, img); } catch (err) { try { console.error('art_render: ' + d.file, err); } catch (_) {} } done(); };
          img.onerror = () => { R.failed.push(d.file); done(); };
          img.src = base + d.file;
        }));
      });
    }
    return Promise.all(jobs).then(() => R);
  }).catch(err => { try { console.warn('art_render: no rendered sprites (' + err + ')'); } catch (_) {} return R; });
})();
