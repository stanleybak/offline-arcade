// Rumpus Run: the saved game and every screen drawn with HTML (title, level map, boosts, collection, HUD, results).
import { WORLDS, PER_WORLD, DESIGNED, UPGRADES, COLOURS, HATS, PRIZES, level } from './levels.js';

const $ = id => document.getElementById(id);
const SAVE = 'rumpusrun.save', SET = 'rumpusrun.settings';

/* ------------------------------------------------------------------ the saved game ------------------------------ */
// stars[i]: bit 0 troop kept, bit 1 strays freed, bit 2 staircase height. reached: levels finished in a row from the first.
export const store = {
  data: { v: 1, reached: 0, stars: [], best: [], coins: 0, up: { start: 0, fire: 0, power: 0, coin: 0 }, hats: ['none'], colours: ['teal'], hat: 'none', colour: 'teal', trophies: {}, prizes: 0 },
  set: { sound: true },
  load() {
    try { const o = JSON.parse(localStorage.getItem(SAVE) || 'null'); if (o && typeof o === 'object') { Object.assign(this.data, o); this.data.up = Object.assign({ start: 0, fire: 0, power: 0, coin: 0 }, o.up || {}); } } catch (e) { /* a fresh game */ }
    try { const s = JSON.parse(localStorage.getItem(SET) || 'null'); if (s && typeof s === 'object') Object.assign(this.set, s); } catch (e) { /* defaults */ }
    const d = this.data;
    for (const k of ['stars', 'best', 'hats', 'colours']) if (!Array.isArray(d[k])) d[k] = k === 'hats' ? ['none'] : k === 'colours' ? ['teal'] : [];
    if (!d.trophies || typeof d.trophies !== 'object') d.trophies = {};
    d.coins = Math.max(0, d.coins | 0); d.reached = Math.max(0, d.reached | 0); d.prizes = Math.max(0, d.prizes | 0);
    if (!d.hats.includes(d.hat)) d.hat = 'none'; if (!d.colours.includes(d.colour)) d.colour = 'teal';
  },
  save() { try { localStorage.setItem(SAVE, JSON.stringify(this.data)); } catch (e) { /* storage full or off */ } },
  saveSet() { try { localStorage.setItem(SET, JSON.stringify(this.set)); } catch (e) { /* storage off */ } },
  open(i) { return i <= this.data.reached; },
  starsOf(i) { const s = this.data.stars[i] | 0; return (s & 1) + ((s >> 1) & 1) + ((s >> 2) & 1); },
  totalStars() { let n = 0; for (let i = 0; i < this.data.stars.length; i++) n += this.starsOf(i); return n; },
  upgrades() { const u = this.data.up, v = k => UPGRADES.find(x => x.key === k).value(u[k] | 0); return { start: v('start'), fire: v('fire'), power: v('power'), coin: v('coin') }; },
};
store.load();

const SND = '<svg viewBox="0 0 24 24"><path class="f" d="M4 9.500h3.500L12 5.500v13l-4.500-4H4z"/><path class="wave" d="M15.500 9a4.200 4.200 0 0 1 0 6M18 6.500a7.800 7.800 0 0 1 0 11"/><path class="slash" d="M15.500 9.500l5 5M20.500 9.500l-5 5"/></svg>';
const ART = {
  start: ['#d8f6ef', '<svg viewBox="0 0 40 40"><g fill="#17b5a4"><ellipse cx="13" cy="25" rx="8" ry="7.500"/><ellipse cx="27" cy="25" rx="8" ry="7.500"/><ellipse cx="20" cy="15" rx="8" ry="7.500"/></g><g fill="#fff"><circle cx="17.500" cy="14" r="2.300"/><circle cx="23" cy="14" r="2.300"/></g><g fill="#3b3152"><circle cx="17.800" cy="14.300" r="1.100"/><circle cx="23.300" cy="14.300" r="1.100"/></g></svg>'],
  fire: ['#ffe9c2', '<svg viewBox="0 0 40 40"><path d="M23 4 9 23h8l-3 13 15-20h-8z" fill="#ffc233" stroke="#3b3152" stroke-width="2.200" stroke-linejoin="round"/></svg>'],
  power: ['#e2ecff', '<svg viewBox="0 0 40 40"><circle cx="20" cy="21" r="12" fill="#2f9bff"/><circle cx="8" cy="12" r="4" fill="#2f9bff"/><circle cx="33" cy="10" r="3" fill="#2f9bff"/><circle cx="33" cy="32" r="3.500" fill="#2f9bff"/><ellipse cx="16" cy="17" rx="4" ry="2.500" fill="#fff" opacity=".7"/></svg>'],
  coin: ['#fff0c0', '<svg viewBox="0 0 40 40"><circle cx="16" cy="24" r="10" fill="#ffd24a" stroke="#c98a10" stroke-width="2.200"/><circle cx="26" cy="15" r="10" fill="#ffd24a" stroke="#c98a10" stroke-width="2.200"/><circle cx="26" cy="15" r="5" fill="none" stroke="#c98a10" stroke-width="2"/></svg>'],
};
const STAR_ICON = [
  '<svg viewBox="0 0 24 24"><circle cx="8" cy="15" r="4.500"/><circle cx="16" cy="15" r="4.500"/><circle cx="12" cy="8.500" r="4.500"/></svg>',
  '<svg viewBox="0 0 24 24"><path d="M5 20V9a7 7 0 0 1 14 0v11M5 20h14M9.500 20V8M14.500 20V8M12 2V.5"/></svg>',
  '<svg viewBox="0 0 24 24"><path d="M3 20h5v-5h5v-5h5V5h3"/></svg>',
];

export function initUI(app) {
  const ui = { screen: 'title', overlay: null };
  const screens = ['title', 'map', 'shop', 'coll'], overlays = ['pause', 'lost', 'result'];
  const tap = (id, fn) => { const e = typeof id === 'string' ? $(id) : id; if (e) e.addEventListener('click', ev => { ev.stopPropagation(); app.sfx('ui'); fn(ev); }); };

  ui.setScreen = name => {       // 'title', 'map', 'shop', 'coll' or 'game'
    ui.screen = name;
    for (const s of screens) $(s).classList.toggle('hide', s !== name);
    $('hud').classList.toggle('hide', name !== 'game');
    if (name !== 'game') $('floats').innerHTML = '';
    ui.setOverlay(null); ui.coins();
    if (name === 'map') ui.drawMap(); else if (name === 'shop') ui.drawShop(); else if (name === 'coll') ui.drawColl();
  };
  ui.setOverlay = name => { ui.overlay = name; for (const o of overlays) $(o).classList.toggle('hide', o !== name); };
  ui.loadNote = t => { $('loadnote').textContent = t; };
  ui.coins = () => { for (const e of document.querySelectorAll('.coins-all')) e.textContent = store.data.coins; };
  ui.sound = () => { for (const b of document.querySelectorAll('.snd')) { b.innerHTML = SND; b.classList.toggle('off', !store.set.sound); } };
  ui.sound();
  for (const b of document.querySelectorAll('.snd')) b.addEventListener('click', e => { e.stopPropagation(); store.set.sound = !store.set.sound; store.saveSet(); app.setSound(store.set.sound); ui.sound(); app.sfx('ui'); });
  const full = () => { const d = document, el = d.documentElement; try { if (d.fullscreenElement || d.webkitFullscreenElement) (d.exitFullscreen || d.webkitExitFullscreen).call(d); else (el.requestFullscreen || el.webkitRequestFullscreen).call(el); } catch (e) { /* not allowed here */ } };
  tap('b-full', full); tap('b-full-p', full);
  if (!(document.documentElement.requestFullscreen || document.documentElement.webkitRequestFullscreen)) { $('b-full').classList.add('hide'); $('b-full-p').classList.add('hide'); }

  // a coin pill on the title
  const tc = document.createElement('div'); tc.className = 'pill coin'; tc.innerHTML = '<i class="ic-coin"></i><b class="coins-all">0</b>'; $('title').appendChild(tc);

  tap('b-play', () => app.play(Math.min(store.data.reached, 9999)));
  tap('b-map', () => app.go('map')); tap('b-shop', () => app.go('shop')); tap('b-coll', () => app.go('coll'));
  tap('b-pause', () => app.pause()); tap('b-resume', () => app.resume());
  tap('b-retry-p', () => app.play(app.levelIndex())); tap('b-quit', () => app.go('map'));
  tap('b-lost-map', () => app.go('map')); tap('b-lost-retry', () => app.play(app.levelIndex()));
  tap('b-res-map', () => app.go('map')); tap('b-res-retry', () => app.play(app.levelIndex())); tap('b-res-next', () => app.play(app.levelIndex() + 1));

  /* ---------------------------------------------------------------- level map */
  const starRow = n => '<span class="st">' + [0, 1, 2].map(k => '<i class="star' + (k < n ? '' : ' no') + '"></i>').join('') + '</span>';
  ui.drawMap = () => {
    const D = store.data; let h = '';
    WORLDS.forEach((W, w) => {
      const first = w * PER_WORLD, locked = !store.open(first); let got = 0; for (let i = 0; i < PER_WORLD; i++) got += store.starsOf(first + i);
      h += `<div class="world${locked ? ' locked' : ''}" style="--acc:${W.color}"><h3>${W.name}<small><i class="star"></i>${got}/${PER_WORLD * 3}</small></h3><p>${W.adds}</p><div class="lvls">`;
      for (let i = first; i < first + PER_WORLD; i++) {
        const open = store.open(i), next = i === D.reached;
        h += `<button class="lvl ${open ? (next ? 'next' : 'open') : 'shut'}${i % PER_WORLD === PER_WORLD - 1 ? ' boss' : ''}" data-l="${i}">${i + 1}${open && !next ? starRow(store.starsOf(i)) : ''}</button>`;
      }
      h += '</div></div>';
    });
    if (D.reached >= DESIGNED) {
      h += `<div class="world endless" style="--acc:#3b3152"><h3>Endless<small><i class="star"></i>${Math.max(0, D.reached - DESIGNED)} done</small></h3><p>New tracks for ever, harder each time</p><div class="lvls">`;
      for (let i = Math.max(DESIGNED, D.reached - 3); i <= D.reached; i++) h += `<button class="lvl ${i === D.reached ? 'next' : 'open'}" data-l="${i}">${i + 1}${i < D.reached ? starRow(store.starsOf(i)) : ''}</button>`;
      h += '</div></div>';
    }
    $('worlds').innerHTML = h; $('star-total').textContent = store.totalStars();
    const nx = $('worlds').querySelector('.next'); if (nx && nx.scrollIntoView) nx.scrollIntoView({ block: 'nearest' });
  };
  $('worlds').addEventListener('click', e => { const b = e.target.closest ? e.target.closest('.lvl') : null; if (b && !b.classList.contains('shut')) { app.sfx('ui'); app.play(+b.getAttribute('data-l')); } });

  /* ---------------------------------------------------------------- boosts */
  ui.drawShop = bought => {
    const D = store.data;
    $('ups').innerHTML = UPGRADES.map(U => {
      const l = D.up[U.key] | 0, max = l >= U.max, cost = max ? 0 : U.cost(l), can = D.coins >= cost;
      return `<div class="up${bought === U.key ? ' bought' : ''}"><div class="art" style="--bg:${ART[U.key][0]}">${ART[U.key][1]}</div><b>${U.name}</b>` +
        `<button class="buy${max ? ' max' : can ? '' : ' no'}" data-u="${U.key}">${max ? 'Full' : '<i class="ic-coin"></i>' + cost}</button>` +
        `<span class="val">${U.show(U.value(l))}${max ? '' : ' \u2192 <em>' + U.show(U.value(l + 1)) + '</em>'}</span>` +
        `<div class="pips">${Array.from({ length: U.max }, (_, k) => '<i class="' + (k < l ? 'on' : '') + '"></i>').join('')}</div></div>`;
    }).join('');
    ui.coins();
  };
  $('ups').addEventListener('click', e => {
    const b = e.target.closest ? e.target.closest('.buy') : null; if (!b) return;
    const U = UPGRADES.find(u => u.key === b.getAttribute('data-u')), D = store.data, l = D.up[U.key] | 0;
    if (l >= U.max) return;
    if (D.coins < U.cost(l)) { app.sfx('deny'); b.animate && b.animate([{ transform: 'translateX(-4px)' }, { transform: 'translateX(4px)' }, { transform: 'none' }], { duration: 160 }); return; }
    D.coins -= U.cost(l); D.up[U.key] = l + 1; store.save(); app.sfx('buy'); ui.drawShop(U.key);
  });

  /* ---------------------------------------------------------------- collection */
  ui.drawColl = () => {
    const D = store.data;
    $('coll-me').innerHTML = `<img alt="" src="${app.thumb('dab', 256, { colour: D.colour, hat: D.hat, yaw: .35 })}">`;
    $('hats').innerHTML = HATS.map(H => { const has = D.hats.includes(H.key); return `<button class="item${D.hat === H.key ? ' on' : ''}${has ? '' : ' shut'}" data-hat="${H.key}" aria-label="${H.name}"><img alt="" src="${app.thumb('dab', 128, { colour: 'teal', hat: H.key, yaw: .35 })}"></button>`; }).join('');
    $('cols').innerHTML = COLOURS.map(C => { const has = D.colours.includes(C.key); return `<button class="item${D.colour === C.key ? ' on' : ''}${has ? '' : ' shut'}" data-col="${C.key}" aria-label="${C.name}"><img alt="" src="${app.thumb('dab', 128, { colour: C.key, yaw: .35 })}"></button>`; }).join('');
    let t = '';
    for (const W of WORLDS) for (const grand of [false, true]) {
      const has = (D.trophies[W.boss] | 0) >= (grand ? 2 : 1);
      t += `<div class="item${has ? '' : ' shut'}"><img alt="" src="${app.thumb('boss_' + W.boss, 160, { arm: true, crown: grand, yaw: .3 })}"><small>${has ? (grand ? W.grandName : W.bossName) : ''}</small></div>`;
    }
    $('trophies').innerHTML = t; ui.coins();
  };
  $('coll').addEventListener('click', e => {
    const b = e.target.closest ? e.target.closest('.item') : null; if (!b || b.classList.contains('shut')) return;
    const D = store.data, h = b.getAttribute('data-hat'), c = b.getAttribute('data-col'); if (!h && !c) return;
    if (h) D.hat = h; if (c) D.colour = c; store.save(); app.skin(); app.sfx('equip'); ui.drawColl();
  });

  /* ---------------------------------------------------------------- HUD */
  let shownCount = -1, coinsShown = -1;
  ui.startHud = (lv, tutor) => {
    shownCount = -1; coinsShown = -1; $('weapon').classList.add('hide'); $('bossbar').classList.add('hide'); $('stairs').classList.add('hide'); $('count').classList.remove('hide');
    $('tutor').classList.toggle('hide', !tutor); $('floats').innerHTML = ''; $('prog').style.visibility = ''; $('b-pause').style.visibility = ''; $('banner').className = '';
  };
  ui.hud = (game, sp, coins) => {
    const c = game.count;
    if (c !== shownCount) { const b = $('count-n'); if (shownCount >= 0) { b.className = ''; void b.offsetWidth; b.className = c > shownCount ? 'up' : 'down'; } b.textContent = c; shownCount = c; }
    $('count').style.transform = `translate(${sp.x.toFixed(1)}px,${sp.y.toFixed(1)}px) translate(-50%,-100%)`;
    const f = Math.min(1, game.d / game.lv.len); $('prog-fill').style.width = (f * 100).toFixed(1) + '%'; $('prog-dab').style.left = (f * 100).toFixed(1) + '%';
    if (coins !== coinsShown) { coinsShown = coins; $('coins-run').textContent = coins; }
    if (game.boss) { $('boss-fill').style.width = (Math.max(0, game.boss.hp / game.boss.hpMax) * 100).toFixed(1) + '%'; }
  };
  ui.bossBar = name => { $('boss-name').textContent = name; $('bossbar').classList.remove('hide'); $('boss-fill').style.width = '100%'; };
  ui.tutorOff = () => $('tutor').classList.add('hide');
  // The weapon held, shown beside the head count: a picture of what it fires at its tier, with a lit pip for each tier (drawn by the view).
  ui.weapon = (key, tier, img) => { const w = $('weapon'); w.classList.toggle('hide', !key || key === 'flick'); if (key && key !== 'flick') { $('weapon-img').src = img; $('weapon-tier').textContent = ''; w.classList.remove('got'); void w.offsetWidth; w.classList.add('got'); } };
  ui.banner = t => { const b = $('banner'); b.textContent = t; b.className = ''; void b.offsetWidth; b.className = 'show'; };
  ui.floater = (text, x, y, cls) => {
    const box = $('floats'); if (box.childElementCount > 26) box.firstChild.remove();
    const e = document.createElement('div'); e.className = 'fl ' + (cls || ''); e.textContent = text; e.style.left = x.toFixed(0) + 'px'; e.style.top = y.toFixed(0) + 'px';
    box.appendChild(e); e.addEventListener('animationend', () => e.remove());
  };
  ui.stairsStart = total => { $('bossbar').classList.add('hide'); $('count').classList.add('hide'); $('tutor').classList.add('hide'); $('stairs').classList.remove('hide'); $('stair-n').textContent = '0'; $('stair-of').textContent = 'of ' + total; $('prog').style.visibility = 'hidden'; $('b-pause').style.visibility = 'hidden'; };
  ui.stairStep = n => { const b = $('stair-n'); b.textContent = n; if (n % 2 === 0) { b.className = ''; void b.offsetWidth; b.className = 'tick'; } };
  ui.setCoins = n => { coinsShown = n; $('coins-run').textContent = n; };

  /* ---------------------------------------------------------------- results */
  // r: the game's result plus { lv, prize: {img, name} or null, trophy: {img, name} or null, nextOk }
  ui.result = r => {
    $('res-world').textContent = WORLDS[r.lv.world].name + ' \u00b7 ' + (r.lv.index + 1); $('res-title').textContent = r.lv.name;
    const lab = ['Troop of ' + r.lv.par, 'Strays freed', 'Step ' + r.lv.stairStar];
    $('res-stars').innerHTML = [0, 1, 2].map(k => `<div data-k="${k}"><i class="star"></i>${STAR_ICON[k]}<span>${lab[k]}</span></div>`).join('');
    $('res-c').textContent = '0';
    $('res-prize').classList.toggle('hide', !r.prize); if (r.prize) { $('prize-img').src = r.prize.img; $('prize-name').textContent = r.prize.name; }
    $('res-trophy').classList.toggle('hide', !r.trophy); if (r.trophy) { $('trophy-img').src = r.trophy.img; $('trophy-name').textContent = r.trophy.name; }
    $('b-res-next').disabled = !r.nextOk;
    $('stairs').classList.add('hide'); ui.setOverlay('result');
  };
  ui.lightStar = k => { const e = $('res-stars').children[k]; if (e) e.classList.add('on'); };
  ui.resCoins = n => { $('res-c').textContent = n; };
  ui.lost = () => ui.setOverlay('lost');
  return ui;
}

export function prizeInfo(key) {
  if (key.startsWith('c:')) { const C = COLOURS.find(c => c.key === key.slice(2)); return { kind: 'colour', key: C.key, name: C.name + ' paint' }; }
  const H = HATS.find(h => h.key === key); return { kind: 'hat', key: H.key, name: H.name };
}
export { PRIZES, level };
