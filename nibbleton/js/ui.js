// Nibbleton: the interface. Save data, Nib the mole, the title, the level map, the HUD, name tags, floating numbers,
// the tally of the count and the result panel. It draws no 3D and holds no game rules.
import { DISTRICTS, LEVELS, TIER_NAMES, tierOf, needOf, MAX_LEVEL } from './levels.js';

const $ = id => document.getElementById(id);
const KEY = 'nibbleton.v1';
const hex = c => '#' + c.toString(16).padStart(6, '0');
const ord = n => n === 1 ? '1st' : n === 2 ? '2nd' : n === 3 ? '3rd' : n + 'th';

/* ------------------------------------------------------------------ save ---------------------------------------- */

// Read defensively: anything missing or of the wrong kind falls back to a fresh value, so a damaged save cannot stop the game.
export const store = {
  data: { v: 1, stars: [], best: [], sound: true, rivals: true },
  load() {
    const d = { v: 1, stars: new Array(LEVELS.length).fill(0), best: new Array(LEVELS.length).fill(0), sound: true, rivals: true };
    try {
      const raw = JSON.parse(localStorage.getItem(KEY) || 'null');
      if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
        for (let i = 0; i < LEVELS.length; i++) {
          const s = Array.isArray(raw.stars) ? raw.stars[i] : 0, b = Array.isArray(raw.best) ? raw.best[i] : 0;
          d.stars[i] = Number.isInteger(s) && s >= 0 && s <= 3 ? s : 0;
          d.best[i] = typeof b === 'number' && isFinite(b) && b > 0 ? Math.floor(b) : 0;
        }
        d.sound = raw.sound !== false; d.rivals = raw.rivals !== false;
      }
    } catch (e) { /* unreadable or no storage: start fresh */ }
    this.data = d; return d;
  },
  save() { try { localStorage.setItem(KEY, JSON.stringify(this.data)); } catch (e) { /* private mode or full */ } },
  total() { return this.data.stars.reduce((a, b) => a + b, 0); },
  districtOpen(d) { return this.total() >= DISTRICTS[d].need; },
  levelOpen(i) { return this.districtOpen(LEVELS[i].d) && (i % 5 === 0 || this.data.stars[i - 1] > 0); },
  nextLevel() { for (let i = 0; i < LEVELS.length; i++) if (this.levelOpen(i) && !this.data.stars[i]) return i; return -1; },
};

/* ------------------------------------------------------------------ drawings ------------------------------------ */

// Nib: a small round mole in a miner's helmet, looking out of a Nibble.
const NIB = `<svg viewBox="0 0 220 200" aria-hidden="true">
<ellipse cx="110" cy="186" rx="92" ry="9" fill="#4b3552" opacity=".12"/>
<ellipse cx="110" cy="158" rx="96" ry="30" fill="#2fb9a9"/><ellipse cx="110" cy="153" rx="96" ry="30" fill="#49cdbd"/>
<ellipse cx="110" cy="153" rx="80" ry="22" fill="#fff3d6"/><ellipse cx="110" cy="155" rx="72" ry="18" fill="#3a2330"/>
<g class="nib-body">
<path d="M54 178 C46 104 66 54 110 54 C154 54 174 104 166 178 Z" fill="#84647a"/>
<path d="M70 178 C66 130 82 104 110 104 C138 104 154 130 150 178 Z" fill="#9c7f93" opacity=".55"/>
<ellipse cx="80" cy="112" rx="9" ry="5.5" fill="#f29bb5" opacity=".75"/><ellipse cx="140" cy="112" rx="9" ry="5.500" fill="#f29bb5" opacity=".75"/>
<ellipse cx="110" cy="118" rx="24" ry="17" fill="#f8d9c9"/>
<path d="M101 121 Q110 130 119 121" fill="none" stroke="#84647a" stroke-width="3" stroke-linecap="round"/>
<rect x="105.500" y="124" width="4.200" height="5.500" rx="1.500" fill="#fff"/><rect x="110.300" y="124" width="4.200" height="5.500" rx="1.500" fill="#fff"/>
<ellipse cx="110" cy="108" rx="9.500" ry="7" fill="#f2776b"/><ellipse cx="107" cy="105.500" rx="3" ry="1.800" fill="#fff" opacity=".7"/>
<circle cx="89" cy="97" r="5.600" fill="#2b1d2e"/><circle cx="131" cy="97" r="5.600" fill="#2b1d2e"/><circle cx="90.800" cy="95" r="1.900" fill="#fff"/><circle cx="132.800" cy="95" r="1.900" fill="#fff"/>
<path d="M66 82 C64 38 156 38 154 82 Z" fill="#f6c453"/><path d="M110 49 V80" stroke="#e9a92b" stroke-width="5" stroke-linecap="round"/>
<rect x="58" y="76" width="104" height="12" rx="6" fill="#e9a92b"/>
<circle cx="110" cy="62" r="21" fill="#fff6c0" opacity=".55"/><circle cx="110" cy="62" r="12.500" fill="#e9a92b"/><circle cx="110" cy="62" r="8.500" fill="#fffdf0"/>
</g>
<path d="M14 153 A96 30 0 0 0 206 153 L206 158 A96 30 0 0 1 14 158 Z" fill="#2fb9a9"/>
<path d="M14 153 A96 30 0 0 0 206 153 L182 155 A72 18 0 0 1 38 155 Z" fill="#49cdbd"/>
<path d="M30 153 A80 22 0 0 0 190 153 L182 155 A72 18 0 0 1 38 155 Z" fill="#fff3d6"/>
<g fill="#f8d9c9" stroke="#e3b7a6" stroke-width="2" stroke-linecap="round"><ellipse cx="64" cy="166" rx="17" ry="11"/><path d="M56 170v6M64 171v7M72 170v6" fill="none"/>
<ellipse cx="156" cy="166" rx="17" ry="11"/><path d="M148 170v6M156 171v7M164 170v6" fill="none"/></g>
<circle cx="24" cy="178" r="4" fill="#c9a777"/><circle cx="200" cy="181" r="3" fill="#c9a777"/><circle cx="188" cy="188" r="2.200" fill="#c9a777"/>
</svg>`;
const TIER_ICONS = [
  '<svg viewBox="0 0 24 20"><rect x="6" y="9" width="12" height="9" rx="1.500" fill="#d98b5f"/><path d="M6 13.500h12M10 9v9M14 9v9" stroke="#b56d45" stroke-width="1.200"/><circle cx="10" cy="7.500" r="2.200" fill="#e8574f"/><circle cx="14.200" cy="7.800" r="2.200" fill="#8cc152"/></svg>',
  '<svg viewBox="0 0 24 20"><rect x="3" y="9" width="18" height="3" rx="1.200" fill="#b98a5e"/><rect x="3" y="4.500" width="18" height="3" rx="1.200" fill="#c99a6c"/><path d="M5.500 12v6M18.500 12v6M5.500 4.500V12M18.500 4.500V12" stroke="#7a5a44" stroke-width="1.800" stroke-linecap="round"/></svg>',
  '<svg viewBox="0 0 24 20"><rect x="10.600" y="11" width="2.800" height="8" rx="1" fill="#a9744c"/><circle cx="12" cy="7.500" r="6.500" fill="#6fbf73"/><circle cx="9.500" cy="6" r="2.400" fill="#8fd58c"/></svg>',
  '<svg viewBox="0 0 24 20"><path d="M2.500 10 12 2.500 21.500 10z" fill="#ef7d6b"/><rect x="5" y="10" width="14" height="9" rx="1" fill="#f3d9b1"/><rect x="10.200" y="13" width="3.600" height="6" rx=".8" fill="#a9744c"/><rect x="6.500" y="12" width="2.600" height="2.600" fill="#8fd3e8"/><rect x="15" y="12" width="2.600" height="2.600" fill="#8fd3e8"/></svg>',
  '<svg viewBox="0 0 24 20"><path d="M8 5.500 12 .8l4 4.700z" fill="#6c8fd6"/><rect x="8.500" y="5.500" width="7" height="14" rx=".8" fill="#d9b38c"/><circle cx="12" cy="9.200" r="2.400" fill="#fffdf0" stroke="#4b3552" stroke-width=".8"/><path d="M12 9.200V7.700M12 9.200l1 .8" stroke="#4b3552" stroke-width=".8" stroke-linecap="round"/><rect x="10.600" y="15" width="2.800" height="4.500" rx="1" fill="#a9744c"/></svg>',
];
const SOUND_ICON = '<svg viewBox="0 0 24 24"><path class="f" d="M3.500 9.400h3.600l5.200-4.200v13.600l-5.200-4.200H3.500z"/><path class="wave" d="M16 9a4.400 4.400 0 0 1 0 6"/><path class="wave" d="M18.900 6.300a8.400 8.400 0 0 1 0 11.400"/><path class="slash" d="M15.500 9.500l5 5M20.500 9.500l-5 5"/></svg>';
const starsHtml = n => [0, 1, 2].map(k => `<i class="star ${k < n ? 'on' : 'offc'}"></i>`).join('');

/* ------------------------------------------------------------------ goal wording -------------------------------- */

export function goalText(lv, cat, solo) {
  const g = lv.goal;
  if (g.type === 'size') return 'Grow your Nibble as big as you can.';
  if (g.type === 'collect') return `Swallow ${g.kind.toLowerCase()}.`;
  if (g.type === 'clear') return 'Clear the district: swallow as much of it as you can.';
  return solo ? 'Rivals are off: score as much as you can.' : 'Out-eat the rival Nibbles: finish with the top score.';
}
export function starLabels(lv, solo) {
  const g = lv.goal;
  if (g.type === 'size') return g.stars.map(v => v + ' m');
  if (g.type === 'collect') return g.stars.map(v => String(v));
  if (g.type === 'clear') return g.stars.map(v => v + '%');
  return solo ? g.solo.map(v => String(v)) : ['3rd', '2nd', '1st'];
}
export function metricText(game) {
  const g = game.lv.goal, m = game.metric();
  if (g.type === 'size') return m.toFixed(1) + ' m';
  if (g.type === 'collect') return String(m);
  if (g.type === 'clear') return Math.floor(m) + '%';
  return game.solo ? String(m) : ord(m);
}

/* ------------------------------------------------------------------ the interface ------------------------------- */

export function initUI(app) {
  const ui = { screen: 'title', overlay: null, cardLevel: 0 };
  const S = store.load();
  const el = {};
  for (const id of ['hud', 'title', 'map', 'card', 'pause', 'settings', 'tally', 'result', 'tags', 'time', 'timer', 'score', 'goal', 'goal-label', 'goal-fill', 'goal-val', 'ranks', 'combo', 'banner',
    'tiers', 'grow-fill', 'size', 'eats', 'districts', 'star-total', 'tally-list', 'tally-total', 'tally-skip', 'tally-title', 'res-stars', 'loadnote', 'meter', 'scorebox']) el[id] = $(id);
  $('nib-title').innerHTML = NIB; $('nib-card').innerHTML = NIB; $('nib-result').innerHTML = NIB;
  el.tiers.innerHTML = TIER_ICONS.map((s, i) => `<div class="tier" title="${TIER_NAMES[i]}">${s}</div>`).join('');
  const tierEls = [...el.tiers.children];
  for (const id of ['b-sound', 'b-sound-p']) $(id).innerHTML = SOUND_ICON;

  const click = (id, fn) => $(id).addEventListener('click', e => { e.preventDefault(); app.sfx('ui'); fn(e); });
  const show = (name, on) => el[name].classList.toggle('hide', !on);

  ui.setScreen = name => {
    ui.screen = name;
    show('title', name === 'title'); show('map', name === 'map'); show('hud', name === 'game'); show('tally', name === 'count' || name === 'result'); show('result', name === 'result'); el.tally.classList.toggle('res', name === 'result');
    el.tags.style.display = name === 'game' ? '' : 'none';
    if (name !== 'game') el.tags.innerHTML = '';
    if (name === 'map') ui.buildMap();
    if (name === 'title') $('b-play').textContent = store.total() > 0 ? 'Continue' : 'Play';
    ui.setOverlay(null);
  };
  ui.setOverlay = name => { ui.overlay = name; for (const k of ['card', 'pause', 'settings']) show(k, k === name); };

  // Sound and full screen.
  const syncToggles = () => {
    for (const id of ['b-sound', 'b-sound-p']) $(id).classList.toggle('off', !S.sound);
    $('t-sound').classList.toggle('on', S.sound); $('t-rivals').classList.toggle('on', S.rivals);
    $('t-sound').setAttribute('aria-checked', S.sound); $('t-rivals').setAttribute('aria-checked', S.rivals);
  };
  const toggleSound = () => { S.sound = !S.sound; store.save(); app.setSound(S.sound); syncToggles(); };
  click('b-sound', toggleSound); click('b-sound-p', toggleSound); click('t-sound', toggleSound);
  click('t-rivals', () => { S.rivals = !S.rivals; store.save(); syncToggles(); });
  const fsRoot = document.documentElement, fsOn = () => document.fullscreenElement || document.webkitFullscreenElement;
  if (!(fsRoot.requestFullscreen || fsRoot.webkitRequestFullscreen)) { $('b-full').style.display = 'none'; $('b-full-p').style.display = 'none'; }
  const fsToggle = () => {
    try {
      if (fsOn()) (document.exitFullscreen || document.webkitExitFullscreen).call(document);
      else { const p = (fsRoot.requestFullscreen || fsRoot.webkitRequestFullscreen).call(fsRoot, { navigationUI: 'hide' }); if (p && p.catch) p.catch(() => { }); }
    } catch (e) { /* not allowed here */ }
  };
  click('b-full', fsToggle); click('b-full-p', fsToggle);

  // Title, map, card.
  click('b-play', () => { const n = store.nextLevel(); if (n < 0) ui.setScreen('map'); else { ui.setScreen('map'); ui.openCard(n); } });
  click('b-map', () => ui.setScreen('map'));
  click('b-set', () => ui.setOverlay('settings'));
  click('b-set-close', () => ui.setOverlay(null));
  click('b-map-back', () => app.toTitle());
  click('b-card-back', () => ui.setOverlay(null));
  click('b-start', () => app.play(ui.cardLevel));
  click('b-pause', () => app.pause());
  click('b-resume', () => app.resume());
  click('b-retry-p', () => app.play(app.levelIndex()));
  click('b-quit', () => app.toMap());
  click('b-res-map', () => app.toMap());
  click('b-res-retry', () => app.play(app.levelIndex()));
  click('b-res-next', () => { const i = app.levelIndex() + 1; if (i < LEVELS.length && store.levelOpen(i)) { ui.setScreen('map'); ui.openCard(i); } else app.toMap(); });
  $('tally').addEventListener('pointerdown', () => app.skipCount());

  ui.buildMap = () => {
    el['star-total'].innerHTML = `<i class="star on"></i> ${store.total()} / ${LEVELS.length * 3}`;
    const next = store.nextLevel();
    el.districts.innerHTML = DISTRICTS.map((D, d) => {
      const open = store.districtOpen(d), got = S.stars.slice(d * 5, d * 5 + 5).reduce((a, b) => a + b, 0);
      const lv = [0, 1, 2, 3, 4].map(k => {
        const i = d * 5 + k, o = store.levelOpen(i);
        return `<button class="lvl ${o ? (i === next ? 'next' : 'open') : 'shut'}" data-i="${i}" aria-label="Level ${i + 1}">${i + 1}<span class="st">${o ? starsHtml(S.stars[i]) : ''}</span></button>`;
      }).join('');
      return `<div class="district ${open ? '' : 'locked'}" style="--acc:${hex(D.pal.accent)}"><h3>${D.name}<small>${open ? `<i class="star on"></i> ${got} / 15` : `Opens at ${D.need} stars`}</small></h3><p>${D.blurb}</p><div class="lvls">${lv}</div></div>`;
    }).join('');
  };
  el.districts.addEventListener('click', e => { const b = e.target.closest('.lvl'); if (b && !b.classList.contains('shut')) { app.sfx('ui'); ui.openCard(+b.dataset.i); } });
  ui.openCard = i => {
    const lv = LEVELS[i], solo = !S.rivals || !lv.rivals, labels = starLabels(lv, solo);
    ui.cardLevel = i;
    $('card-district').textContent = `${DISTRICTS[lv.d].name} · Level ${i + 1}`; $('card-name').textContent = lv.name;
    $('card-goal').textContent = goalText(lv, app.catalog(), solo);
    $('card-stars').innerHTML = labels.map((t, k) => `<li><span>${'★'.repeat(k + 1)}</span>${t}</li>`).join('');
    const mm = Math.floor(lv.time / 60) + ':' + String(lv.time % 60).padStart(2, '0');
    $('card-info').textContent = `${mm} on the clock · ${solo ? 'no rivals' : lv.rivals + (lv.rivals === 1 ? ' rival' : ' rivals')}` + (S.best[i] ? ` · best ${S.best[i]}` : '');
    ui.setOverlay('card');
  };
  ui.loadNote = t => { el.loadnote.textContent = t; };

  // HUD. Text is only written when it changes.
  const last = {};
  const put = (k, node, v) => { if (last[k] !== v) { last[k] = v; node.textContent = v; } };
  let tagEls = [], rankT = 0, tierOn = -1;
  ui.startHud = game => {
    for (const k in last) delete last[k];
    const lv = game.lv, g = lv.goal, th = game.thresholds();
    el['goal-label'].textContent = g.type === 'size' ? 'Size' : g.type === 'collect' ? g.kind : g.type === 'clear' ? 'Cleared' : game.solo ? 'Score' : 'Place';
    const n = game.holes.length;
    [0, 1, 2].forEach(k => { const f = g.type === 'rivals' && !game.solo ? (n - 3 + k) / Math.max(1, n - 1) : th[k] / th[2]; $('gs' + k).style.left = (f * 96) + '%'; $('gs' + k).classList.remove('on'); });
    el.tags.innerHTML = ''; tagEls = [];
    for (const h of game.holes) {                                   // a tag under each Nibble: its size level, and for a rival its name
      const d = document.createElement('div'); d.className = 'tag' + (h.cpu ? '' : ' me');
      d.innerHTML = `<b style="background:${hex(h.color)}">1</b>${h.cpu ? h.name + '<em>CPU</em>' : ''}`;
      el.tags.appendChild(d); tagEls.push({ h, d, b: d.firstChild, lv: -1 });
    }
    el.ranks.innerHTML = ''; rankT = 0; tierOn = -1; el.combo.classList.remove('show'); el.banner.className = '';
    $('pause-goal').textContent = goalText(lv, game.cat, game.solo);
  };
  ui.hud = (game, world, dt) => {
    const P = game.player, t = Math.ceil(game.time);
    put('time', el.time, Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0'));
    el.timer.classList.toggle('low', game.time <= 10 && !game.over);
    put('score', el.score, String(P.score));
    const g = game.lv.goal, th = game.thresholds(), m = game.metric(), n = game.holes.length;
    const f = g.type === 'rivals' && !game.solo ? (n - m) / Math.max(1, n - 1) : Math.min(1, m / th[2]);
    const fs = (f * 96).toFixed(1) + '%'; if (last.gf !== fs) { last.gf = fs; el['goal-fill'].style.width = fs; }
    put('gv', el['goal-val'], metricText(game));
    const st = game.stars(); if (last.st !== st) { last.st = st; [0, 1, 2].forEach(k => $('gs' + k).classList.toggle('on', k < st)); }
    // Size meter: which tiers have something that fits now, and the way to the next size.
    const on = tierOf(P.rT);
    if (on !== tierOn) { tierEls.forEach((e, k) => { e.classList.toggle('on', k <= on); if (k === on && tierOn >= 0 && on > tierOn) { e.classList.remove('new'); void e.offsetWidth; e.classList.add('new'); } }); tierOn = on; el.eats.textContent = 'Eats: ' + TIER_NAMES[Math.max(0, on)].toLowerCase(); }
    const gf = (P.lvl >= MAX_LEVEL ? 100 : Math.min(100, 100 * P.pts / needOf(P.lvl))).toFixed(0) + '%'; if (last.grow !== gf) { last.grow = gf; el['grow-fill'].style.width = gf; }
    put('size', el.size, 'Size ' + P.rT.toFixed(1) + ' m');
    if (P.combo > 1 && P.comboT > 0) { const c = 'Combo x' + P.combo; if (last.combo !== c) { last.combo = c; el.combo.textContent = c; el.combo.classList.remove('show'); void el.combo.offsetWidth; el.combo.classList.add('show'); } }
    else if (last.combo) { last.combo = ''; el.combo.classList.remove('show'); }
    // Name tags over the Nibbles.
    const p = ui._p || (ui._p = {});
    for (const t of tagEls) {
      const h = t.h, d = t.d;
      if (!h.alive) { d.style.display = 'none'; continue; }
      if (t.lv !== h.lvl) { t.lv = h.lvl; t.b.textContent = h.lvl + 1; }
      world.screenOf(h.x, .05, h.z + h.r * 1.2, p);
      if (!p.on || p.x < -60 || p.y < -30 || p.x > world.w + 60 || p.y > world.h + 30) { d.style.display = 'none'; continue; }
      d.style.display = ''; d.style.transform = `translate(${p.x.toFixed(1)}px,${(p.y + 4).toFixed(1)}px) translate(-50%,0)`;
    }
    rankT -= dt;
    if (!game.solo && rankT <= 0) {
      rankT = .5;
      const html = game.ranking().map(h => `<li class="${h.cpu ? '' : 'me'}${h.alive ? '' : ' out'}"><i style="background:${hex(h.color)}"></i>${h.name}<b>${h.score}</b></li>`).join('');
      if (last.ranks !== html) { last.ranks = html; el.ranks.innerHTML = html; }
    }
  };
  let nFl = 0;
  ui.floater = (text, x, y, cls) => {
    if (nFl > 26 || x < -20 || y < -20 || x > innerWidth + 20 || y > innerHeight + 20) return;
    const d = document.createElement('div'); d.className = 'fl ' + (cls || ''); d.textContent = text;
    d.style.transform = `translate(${x.toFixed(0)}px,${y.toFixed(0)}px) translate(-50%,-100%)`;
    nFl++; d.addEventListener('animationend', () => { nFl--; d.remove(); });
    el.tags.appendChild(d);
  };
  ui.banner = (text, bad) => { el.banner.textContent = text; el.banner.className = ''; void el.banner.offsetWidth; el.banner.className = 'show' + (bad ? ' bad' : ''); };
  ui.timePlus = () => { el.timer.classList.remove('plus'); void el.timer.offsetWidth; el.timer.classList.add('plus'); };

  // The count and the result.
  let chips = {}, tallyN = 0;
  ui.tallyStart = title => { chips = {}; tallyN = 0; el['tally-list'].innerHTML = ''; el['tally-total'].textContent = ''; el['tally-title'].textContent = title; el['tally-skip'].style.visibility = ''; };
  ui.tallyAdd = (kind, n) => {
    let c = chips[kind];
    if (!c) { const d = document.createElement('div'); d.className = 'chip'; d.innerHTML = `<span></span><b>0</b>`; d.firstChild.textContent = kind; el['tally-list'].appendChild(d); c = chips[kind] = { d, b: d.lastChild, n: 0 }; }
    c.n += n; c.b.textContent = c.n; c.d.classList.remove('hit'); void c.d.offsetWidth; c.d.classList.add('hit');
    tallyN += n; el['tally-total'].textContent = tallyN + (tallyN === 1 ? ' thing swallowed' : ' things swallowed');
  };
  ui.tallyDone = () => { el['tally-skip'].style.visibility = 'hidden'; if (!tallyN) el['tally-total'].textContent = 'Nothing swallowed this time'; };
  ui.result = r => {
    $('res-level').textContent = `${DISTRICTS[r.lv.d].name} · Level ${r.lv.index + 1}`;
    $('res-title').textContent = r.stars >= 3 ? 'Splendid!' : r.stars === 2 ? 'Well nibbled!' : r.stars === 1 ? 'Nicely done' : 'Out of time';
    el['res-stars'].innerHTML = '<i class="star"></i><i class="star"></i><i class="star"></i>';
    $('res-goal').textContent = r.text;
    $('res-s').textContent = r.score; $('res-b').textContent = r.best; $('res-n').textContent = r.count;
    $('res-s').parentNode.classList.toggle('new', r.newBest);
    $('res-s').previousElementSibling.textContent = r.newBest ? 'New best' : 'Score';
    const nx = $('b-res-next'); nx.disabled = !r.nextOk; nx.textContent = r.last ? 'Map' : 'Next';
    ui.setScreen('result');
  };
  ui.lightStar = k => { const s = el['res-stars'].children[k]; if (s) s.classList.add('on'); };

  syncToggles();
  return ui;
}
