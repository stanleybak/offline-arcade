'use strict';
// icons_render.js : rendered icons (3D models built in Blender by appletown/blender/icons_*.py) for Appletown's own
// goods, interface symbols, dig treasures and townsfolk portraits. Load after isokit.js and before game.js.
//
// The drawn icons in isokit.js stay as the fallback. For every name below, K.iconURL(name) answers the WebP file,
// K.iconCanvas(name) answers the picture once it has loaded (the drawn one until then), and K.icon() draws it on the map.
// A name on the left is one the game already uses; the file on the right is its picture in img/icons/.
(function () {
  const K = window.K; if (!K || !K.iconCanvas || !K.EMO) return;
  const me = document.currentScript, base = new URL('../img/icons/', me && me.src ? me.src : document.baseURI).href;
  const SAME = ('wheat corn carrot strawberry tomato potato pumpkin chickfeed cowfeed sheepfeed egg milk wool honey bread cookie cake ' +
    'pancakes pie butter cheese icecream popcorn salad fries burger pizza socks scarf gloves coin star barn move menu clock pick feed ' +
    'gem pot fossil oldcoin strongbox ticket lock gift heart xp people storage build orders check').split(' ');
  const FILE = { house: 'people', crate: 'storage', hammer: 'build', clipboard: 'orders', tick: 'check', puzzle: 'ticket' };
  for (const n of SAME) FILE[n] = n;
  for (let i = 0; i < 12; i++) FILE['face' + i] = 'folk' + i;
  Object.assign(K.EMO, { '🏺': 'pot', '🦴': 'fossil', '💎': 'gem', '🧰': 'strongbox', '🎟️': 'ticket', '🎟': 'ticket', '🔒': 'lock', '🎁': 'gift' });
  const IMG = {}, old = { canvas: K.iconCanvas, url: K.iconURL, icon: K.icon };
  for (const n in FILE) { const im = new Image(); im.decoding = 'async'; im.onload = () => { IMG[n] = im; }; im.src = base + FILE[n] + '.webp'; if (!K.ICONS.includes(n)) K.ICONS.push(n); }
  K.iconCanvas = n => IMG[n] || old.canvas(n) || (FILE[n] ? true : null);
  K.iconURL = n => FILE[n] ? base + FILE[n] + '.webp' : old.url(n);
  K.icon = (g, e, x, y, size) => { const n = FILE[e] ? e : K.EMO[e], im = n && IMG[n]; if (im) { const k = size * .92; g.drawImage(im, x - k, y - k, k * 2, k * 2); return; } old.icon(g, e, x, y, size); };
  K.iconFiles = FILE;
})();
