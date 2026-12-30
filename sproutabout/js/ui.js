// Sproutabout: the save, the menus and the HUD (plain DOM over the 3D canvas).
import { WORLDS, PER_WORLD, DESIGNED, UPGRADES, POTS, BLOOMS, PRIZES, level } from './levels.js';
import { fmt, THROWS, RUNGS } from './game.js';

const $ = id => document.getElementById(id);
const KEY = 'sproutabout.save', SKEY = 'sproutabout.settings';
const fresh = () => ({ v: 1, reached: 0, stars: [], coins: 0, up: { roots: 0, aim: 0, lady: 0, pouch: 0 }, pots: ['clay'], blooms: ['pink'], pot: 'clay', bloom: 'pink', tops: [], prizes: 0, pests: {}, aimHint: 0 });
export const store = {
  data: fresh(), set: { sound: true, vibe: true },
  load() {
    try { const o = JSON.parse(localStorage.getItem(KEY) || 'null'); if (o && typeof o === 'object') { const d = fresh(); for (const k in d) if (o[k] != null && typeof o[k] === typeof d[k] && Array.isArray(o[k]) === Array.isArray(d[k])) d[k] = o[k]; d.up = { ...fresh().up, ...d.up }; d.reached = Math.max(0, d.reached | 0); d.coins = Math.max(0, Math.round(+d.coins) || 0); if (!d.pots.includes('clay')) d.pots.unshift('clay'); if (!d.blooms.includes('pink')) d.blooms.unshift('pink'); if (!d.pots.includes(d.pot)) d.pot = 'clay'; if (!d.blooms.includes(d.bloom)) d.bloom = 'pink'; this.data = d; } } catch (e) { /* a fresh save */ }
    try { const s = JSON.parse(localStorage.getItem(SKEY) || 'null'); if (s && typeof s === 'object') this.set = { sound: s.sound !== false, vibe: s.vibe !== false }; } catch (e) { /* defaults */ }
  },
  save() { try { localStorage.setItem(KEY, JSON.stringify(this.data)); localStorage.setItem(SKEY, JSON.stringify(this.set)); } catch (e) { /* private mode */ } },
  open(i) { return i <= this.data.reached; },
  upgrades() { const u = this.data.up, o = {}; for (const U of UPGRADES) o[U.key] = U.value(Math.min(U.max, u[U.key] | 0)); return o; },
  starTotal() { return this.data.stars.reduce((a, b) => a + (b | 0), 0); },
};
store.load();
export function prizeInfo(code) { const [k, key] = code.split(':'), list = k === 'p' ? POTS : BLOOMS; return { kind: k === 'p' ? 'pot' : 'bloom', key, name: (list.find(x => x.key === key) || {}).name || key }; }

const UP_ART = {
  roots: '<path d="M12 3v7M12 10c0 5-5 4-6 10M12 10c0 5 5 4 6 10M12 12v9M8 5c2-2 6-2 8 0"/>',
  aim: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3.500"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/>',
  lady: '<path d="M5 14a7 7 0 0 1 14 0c0 3-3 5-7 5s-7-2-7-5zM12 7v12M9 4.500l1.500 2.500M15 4.500L13.500 7"/><circle cx="8.500" cy="13" r="1"/><circle cx="15.500" cy="13" r="1"/>',
  pouch: '<path d="M7 9c-3 3-4 11 5 11s8-8 5-11zM8 9c-1-2 0-4 1-5h6c1 1 2 3 1 5zM10 13h4"/>',
};
const starsHtml = (n, cls = '') => [0, 1, 2].map(k => `<svg class="star ${k < n ? 'on' : ''} ${cls}"><use href="#i-star"/></svg>`).join('');

export function initUI(app) {
  const ui = { screen: 'title', overlay: null };
  const screens = ['title', 'map', 'shop', 'coll'], overlays = ['pause', 'lost', 'result'];
  const tap = (el, fn) => el && el.addEventListener('click', e => { app.sfx('ui'); fn(e); });
  ui.setScreen = name => {
    ui.screen = name; for (const s of screens) $(s).classList.toggle('hide', s !== name); $('hud').classList.toggle('hide', name !== 'game'); ui.setOverlay(null);
    if (name === 'map') ui.drawMap(); else if (name === 'shop') ui.drawShop(); else if (name === 'coll') ui.drawColl(); else if (name === 'title') $('play-n').textContent = store.data.reached + 1;
    ui.coins();
  };
  ui.setOverlay = name => { ui.overlay = name; for (const o of overlays) $(o).classList.toggle('hide', o !== name); };
  ui.coins = () => { for (const el of document.querySelectorAll('.coins-all')) el.textContent = fmt(store.data.coins); $('star-total').textContent = store.starTotal(); };
  ui.loadNote = t => { $('loadnote').textContent = t; };
  ui.sound = () => { for (const b of document.querySelectorAll('.snd')) b.classList.toggle('off', !store.set.sound); };
  const toggleSound = () => { store.set.sound = !store.set.sound; store.save(); app.setSound(store.set.sound); ui.sound(); };
  const full = () => { const d = document, el = d.documentElement; try { if (d.fullscreenElement || d.webkitFullscreenElement) (d.exitFullscreen || d.webkitExitFullscreen).call(d); else (el.requestFullscreen || el.webkitRequestFullscreen).call(el); } catch (e) { /* not allowed */ } };
  tap($('b-play'), () => app.play(store.data.reached)); tap($('b-map'), () => app.go('map')); tap($('b-shop'), () => app.go('shop')); tap($('b-coll'), () => app.go('coll'));
  for (const id of ['b-sound', 'b-sound-p']) tap($(id), toggleSound); for (const id of ['b-full', 'b-full-p']) tap($(id), full);
  for (const b of document.querySelectorAll('.b-back')) tap(b, () => app.go('title'));
  tap($('b-pause'), () => app.pause()); tap($('b-resume'), () => app.resume()); tap($('b-retry-p'), () => app.play(app.levelIndex())); tap($('b-quit'), () => app.go('map'));
  tap($('b-lost-map'), () => app.go('map')); tap($('b-lost-retry'), () => app.play(app.levelIndex()));
  tap($('b-res-map'), () => app.go('map')); tap($('b-res-retry'), () => app.play(app.levelIndex())); tap($('b-res-next'), () => app.play(app.levelIndex() + 1));
  ui.sound();

  /* ---- the level map ---- */
  ui.drawMap = () => {
    const D = store.data; let h = '';
    WORLDS.forEach((W, w) => {
      const first = w * PER_WORLD, open = D.reached >= first;
      const xs = k => 13 + 74 * (k < 4 ? k / 3 : (7 - k) / 3) + (k % 2 ? 0 : 0), ys = k => (k < 4 ? 74 : 26) + (k % 2 ? -9 : 9) * (k < 4 ? 1 : -1);
      let d = ''; for (let k = 0; k < PER_WORLD; k++) d += (k ? ' L' : 'M') + (xs(k) * 3).toFixed(0) + ' ' + (ys(k) * 1.6).toFixed(0);
      h += `<div class="world ${open ? '' : 'locked'}" style="background:linear-gradient(160deg,${W.color},${W.color}cc 60%,#0003)"><h4>${w + 1}. ${W.name}<img src="${app.thumb('pest_' + W.pest, 128, { yaw: .3 })}" alt=""></h4><div class="path"><svg viewBox="0 0 300 160" preserveAspectRatio="none"><path class="bed" d="${d}"/><path d="${d}"/></svg>`;
      for (let k = 0; k < PER_WORLD; k++) { const i = first + k, st = D.stars[i] | 0, cls = (k === PER_WORLD - 1 ? ' crown' : '') + (i === D.reached ? ' next' : '') + (i > D.reached ? ' locked' : ''); h += `<button class="node${cls}" data-i="${i}" style="left:${xs(k)}%;top:${ys(k)}%">${i + 1}<span class="st">${i < D.reached || st ? starsHtml(st) : ''}</span></button>`; }
      h += '</div></div>';
    });
    if (D.reached >= DESIGNED) h += `<div class="world endless"><b>Endless garden<br><small>Level ${D.reached + 1}</small></b><button class="btn pri" data-i="${D.reached}" style="min-width:5rem"><svg class="bi"><use href="#i-play"/></svg></button></div>`;
    const el = $('worlds'); el.innerHTML = h;
    for (const b of el.querySelectorAll('[data-i]')) tap(b, () => app.play(+b.dataset.i));
    const nx = el.querySelector('.next'); if (nx) setTimeout(() => nx.scrollIntoView({ block: 'center' }), 0);
  };

  /* ---- boosts ---- */
  ui.drawShop = () => {
    const D = store.data; let h = '';
    for (const U of UPGRADES) {
      const l = Math.min(U.max, D.up[U.key] | 0), max = l >= U.max, cost = max ? 0 : U.cost(l);
      h += `<div class="card"><div class="art"><svg viewBox="0 0 24 24">${UP_ART[U.key]}</svg></div><div class="mid"><b>${U.name}</b><em>${U.show(l)}${max ? '' : ' \u2192 ' + U.show(l + 1)}</em><div class="pips">${Array.from({ length: U.max }, (_, k) => `<i class="${k < l ? 'on' : ''}"></i>`).join('')}</div></div>`
        + (max ? '<div class="buy max"><svg class="bi" viewBox="0 0 24 24"><path d="M5 12.500l4.500 4.500L19 7.500"/></svg></div>' : `<button class="buy ${D.coins < cost ? 'no' : ''}" data-k="${U.key}"><svg class="ic"><use href="#i-packet"/></svg>${fmt(cost)}</button>`) + '</div>';
    }
    const el = $('ups'); el.innerHTML = h;
    for (const b of el.querySelectorAll('[data-k]')) b.addEventListener('click', () => {
      const U = UPGRADES.find(u => u.key === b.dataset.k), l = D.up[U.key] | 0, cost = U.cost(l);
      if (D.coins < cost) { app.sfx('deny'); return; } D.coins -= cost; D.up[U.key] = l + 1; store.save(); app.sfx('buy'); ui.drawShop(); ui.coins();
    });
  };

  /* ---- pots and flowers ---- */
  ui.drawColl = () => {
    const D = store.data;
    $('coll-me').innerHTML = `<img src="${app.thumb('sprout', 256, { pot: D.pot, bloom: D.bloom, stage: 5, yaw: .35 })}" alt="">`;
    const grid = (list, own, cur, kind) => list.map(c => { const has = own.includes(c.key), o = kind === 'pot' ? { pot: c.key, bloom: D.bloom, stage: 1 } : { pot: D.pot, bloom: c.key, stage: 3 };
      return `<button class="cell ${c.key === cur ? 'on' : ''} ${has ? '' : 'locked'}" data-kind="${kind}" data-key="${c.key}" aria-label="${c.name}"><img src="${app.thumb('sprout', 128, { ...o, yaw: .35 })}" alt="">${has ? '' : c.prize ? '<span class="price prize"><svg class="ic star on"><use href="#i-star"/></svg></span>' : `<span class="price"><svg class="ic"><use href="#i-packet"/></svg>${c.price}</span>`}</button>`; }).join('');
    $('pots').innerHTML = grid(POTS, D.pots, D.pot, 'pot'); $('blooms').innerHTML = grid(BLOOMS, D.blooms, D.bloom, 'bloom');
    $('trophies').innerHTML = WORLDS.map(W => { const r = D.pests[W.pest] | 0; return `<div class="cell ${r ? '' : 'locked'}"><img src="${app.thumb('pest_' + W.pest, 128, { yaw: .3, crown: r > 1 })}" alt="${W.pestName}"></div>`; }).join('');
    for (const b of document.querySelectorAll('#coll .cell[data-key]')) b.addEventListener('click', () => {
      const kind = b.dataset.kind, key = b.dataset.key, list = kind === 'pot' ? POTS : BLOOMS, own = kind === 'pot' ? D.pots : D.blooms, c = list.find(x => x.key === key);
      if (!own.includes(key)) { if (c.prize || D.coins < c.price) { app.sfx('deny'); return; } D.coins -= c.price; own.push(key); app.sfx('buy'); } else app.sfx('ui');
      D[kind] = key; store.save(); app.skin(); ui.drawColl(); ui.coins();
    });
  };

  /* ---- the HUD ---- */
  let shown = 2, target = 2, last = '';
  ui.startHud = (lv, tutor) => {
    $('pestbar').classList.add('hide'); $('rungs').classList.add('hide'); $('tutor').classList.toggle('hide', !tutor); $('tutor').classList.remove('release'); $('count').classList.remove('hide');
    $('coins-run').textContent = '0'; shown = target = lv.start; last = ''; $('floats').innerHTML = ''; $('prog-fill').style.width = '0';
  };
  ui.tutorOff = () => $('tutor').classList.add('hide');
  ui.aimHint = on => { $('tutor').classList.toggle('hide', !on); $('tutor').classList.toggle('release', on); };
  ui.hud = (game, sp, coins, dt) => {
    const L = game.T.L; if (L !== target) { const c = $('count'); c.classList.remove('pop', 'bad'); void c.offsetWidth; c.classList.add(L > target ? 'pop' : 'bad'); target = L; }
    if (shown !== target) { const step = Math.max(1, Math.abs(target - shown) * Math.min(1, dt * 9)); shown = target > shown ? Math.min(target, shown + step) : Math.max(target, shown - step); if (Math.abs(target - shown) < 1) shown = target; }
    const txt = fmt(shown); if (txt !== last) { last = txt; $('count-n').textContent = txt; }
    $('count').style.transform = `translate(${sp.x.toFixed(1)}px,${sp.y.toFixed(1)}px) translate(-50%,-100%)`;
    const p = Math.min(1, game.d / game.lv.len) * 100; $('prog-fill').style.width = p + '%'; $('prog-me').style.left = p + '%';
    $('coins-run').textContent = coins;
  };
  ui.pestBar = lv => { $('pestbar').classList.remove('hide'); $('pest-name').textContent = lv.pest.name; ui.pestHp(lv.pest.hp, lv.pest.hp, 0); };
  ui.pestHp = (hp, max, used) => { $('pest-fill').style.width = Math.max(0, hp / max * 100) + '%'; $('pest-hp').textContent = hp > 0 ? fmt(hp) : ''; [...$('seeds').children].forEach((s, i) => s.classList.toggle('used', i >= THROWS - used)); };
  ui.rungs = n => { $('rungs').classList.remove('hide'); $('count').classList.add('hide'); $('rung-fill').style.height = n / RUNGS * 100 + '%'; };
  ui.banner = t => { const b = $('banner'); b.textContent = t; b.classList.remove('show'); void b.offsetWidth; b.classList.add('show'); };
  ui.floater = (text, x, y, cls) => { const f = document.createElement('div'); f.className = 'fl ' + (cls || ''); f.textContent = text; f.style.left = x + 'px'; f.style.top = y + 'px'; const F = $('floats'); F.appendChild(f); setTimeout(() => f.remove(), 1000); while (F.children.length > 14) F.firstChild.remove(); };
  ui.setCoins = n => { $('coins-run').textContent = n; };

  /* ---- the end of a level ---- */
  ui.result = r => {
    $('res-world').textContent = r.world; $('res-title').textContent = r.lv.name; for (const s of $('res-stars').children) s.classList.remove('on');
    $('res-c').textContent = '0'; $('res-prize').classList.toggle('hide', !r.prize); if (r.prize) { $('prize-img').src = r.prize.img; $('prize-name').textContent = r.prize.name; }
    $('pestbar').classList.add('hide'); ui.setOverlay('result'); ui.coins();
  };
  ui.lightStar = k => { const s = $('res-stars').children[k]; if (s) s.classList.add('on'); };
  ui.resCoins = n => { $('res-c').textContent = fmt(n); };
  ui.lost = (lv, img) => { $('lost-img').src = img; $('lost-name').textContent = lv.pest.name; ui.setOverlay('lost'); };
  return ui;
}
