'use strict';
// data.js : everything that describes Bushelby's places. The engine (game.js) only knows the kinds of thing listed here.
// Every layout below is written out by hand so that it can be tuned: move a number, reload, look.
//
// Coordinates are world units: +x runs down-right on screen, +y down-left, (x - y) * 32 and (x + y) * 16 are map pixels.
// A person is 1.2 units tall. Sprite names are those in img/atlas.json (rendered by blender/*.py).
//
// GOODS    name, price in coins (v), and for crops the seconds one plant takes to grow back (t)
// AREAS    the order in which the areas open. An area is BEATEN when its landmark pad (goal.id) is bought; the pad
//          unlocks once goal.need other pads of that area are bought. Beating an area opens the next doorway on the green.
// PLACES   per place:
//   bounds [x0, y0, x1, y1]   where the player may walk          start [x, y]   where a new game begins
//   back, glow, lawn, soil    colours and the mown rectangle      room: the sprite of an indoor floor and walls
//   ground [[sprite, x, y]]   flat things, drawn first in this order
//   props  [[sprite, x, y, {strip:'x'|'y', len, solid:[x0, y0, x1, y1] relative, d: depth bias, need: unlock id, fade: 1, s: scale, flat: 1}]]
//   doors  [{x, y, to, land:[x, y], icon}]   step on (x, y) to go to place `to`; coming back from there you stand on `land`
//   beds / pallets / trees    sources: where goods are picked up      counter / shelves / truck / tables   sinks: where goods are sold
//   makers                    things that turn goods into other goods: {in:{good:n}, out, time}; kind 'pen' drops its goods beside its animals
//   water, bridges            a brook (solid) and the unlocks that bridge it
//   staff  [{id, job}]        the helper that unlock `id` hires
//   unlocks                   the pads. after: ids that must be bought first; min: pads of this place bought before it shows;
//                             req: an unlock of another place; mark: the landmark; fx: what it changes (see the engine's FX list)
const GOODS = {
  wheat: { n: 'Wheat', v: 1, t: 5 }, carrot: { n: 'Carrots', v: 2, t: 7 }, tomato: { n: 'Tomatoes', v: 3, t: 9 },
  corn: { n: 'Corn', v: 4, t: 10 }, strawberry: { n: 'Strawberries', v: 6, t: 12 }, pumpkin: { n: 'Pumpkins', v: 9, t: 15 },
  bread: { n: 'Bread', v: 5 }, milk: { n: 'Milk', v: 7 }, egg: { n: 'Eggs', v: 6 }, cheese: { n: 'Cheese', v: 10 }, honey: { n: 'Honey', v: 12 }, pie: { n: 'Pie', v: 15 },
  butter: { n: 'Butter', v: 18 }, salad: { n: 'Salad', v: 22 },
  apple: { n: 'Apples', v: 9 }, pear: { n: 'Pears', v: 13 }, plum: { n: 'Plums', v: 18 }, juice: { n: 'Juice', v: 70 }, wool: { n: 'Wool', v: 14 },
  cookie: { n: 'Cookies', v: 30 }, pancakes: { n: 'Pancakes', v: 55 }, icecream: { n: 'Ice cream', v: 80 }, cake: { n: 'Cake', v: 130 }
};
const FRUIT = ['apple', 'pear', 'plum'];
const CAPS = [6, 10, 14, 20];           // how many things the pannier holds, by upgrade
const SPEEDS = [4.2, 4.8, 5.4];         // walking speed in units a second, by upgrade
const AREAS = ['garden', 'shop', 'orchard', 'barn', 'cafe'];
// Cups: a count that the game keeps (stat) and the three amounts that win bronze, silver and gold. Each cup pays a prize.
const CUPS = [
  { id: 'earn', icon: 'coin', stat: 'earned', t: [5000, 100000, 1500000] }, { id: 'crop', icon: 'pumpkin', stat: 'picked', t: [400, 5000, 40000] },
  { id: 'shelf', icon: 'bread', stat: 'stocked', t: [150, 2000, 15000] }, { id: 'fruit', icon: 'apple', stat: 'shaken', t: [150, 3000, 25000] },
  { id: 'juice', icon: 'juice', stat: 'juice', t: [30, 500, 5000] }, { id: 'truck', icon: '@truck', stat: 'loads', t: [5, 100, 800] },
  { id: 'plate', icon: 'cake', stat: 'served', t: [40, 800, 8000] }, { id: 'order', icon: '@van', stat: 'orders', t: [3, 25, 120] },
  { id: 'pads', icon: '@pad', stat: 'pads', t: [25, 60, 95] }, { id: 'up', icon: '@u_price', stat: 'ups', t: [5, 25, 70] },
  { id: 'walk', icon: '@u_boot', stat: 'walked', t: [3000, 30000, 200000] }
];
const CUP_PRIZE = [250, 2500, 25000];

const PLACES = {};
(function () {
  // fences round a rectangle; gaps: [[side, from, to]] where side is 'l' or 'r' and from..to is left open
  function fences(props, W, H, o) {
    o = o || {}; const gap = (s, a) => (o.gaps || []).some(g => g[0] === s && a + 2 > g[1] && a < g[2]);
    for (let y = 1; y < H; y += 2) { const yy = Math.min(y, H - 2); if (!gap('l', yy)) props.push(['fence_y', 0, yy, { strip: 'y', len: 2 }]); if (!gap('r', yy)) props.push(['fence_y', W, yy, { strip: 'y', len: 2 }]); }
    for (let x = 0; x < W; x += 2) props.push(['fence_x', Math.min(x, W - 2), H, { strip: 'x', len: 2 }]);
    for (const t of o.top || []) for (let x = t[0]; x < t[1]; x += 2) props.push(['fence_x', Math.min(x, t[1] - 2), 1, { strip: 'x', len: 2 }]);
  }
  // trees outside the fence, on a ring, so that the edges of the screen are not bare (decoration only)
  function outside(props, W, H, seed) {
    let s = seed; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647, T = () => ['tree0', 'tree1', 'tree2'][Math.floor(rnd() * 3)];
    for (let x = -5; x < W + 6; x += 3.1) { props.push([T(), x + rnd() * 1.4, H + 2.4 + rnd() * 2, { s: .78 }]); if (rnd() < .6) props.push([T(), x + rnd(), H + 5.6 + rnd() * 2, { s: .78 }]); if (rnd() < .8) props.push([T(), x + rnd(), -3.6 - rnd() * 2.4, { s: .78 }]); }
    for (let y = -1; y < H + 3; y += 3.1) { props.push([T(), -2.6 - rnd() * 1.6, y + rnd() * 1.4, { s: .78 }]); props.push([T(), W + 2.4 + rnd() * 1.6, y + rnd() * 1.4, { s: .78 }]); if (rnd() < .5) props.push([T(), -6 - rnd() * 2, y + rnd(), { s: .78 }], [T(), W + 6 + rnd() * 2, y + rnd(), { s: .78 }]); }
  }
  // grass tufts and wild flowers (decoration only); keep(x, y) says where none may grow
  function tufts(ground, W, H, seed, n, keep) {
    let s = seed; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < n; i++) {
      const x = -9 + rnd() * (W + 18), y = -9 + rnd() * (H + 18), inside = x > .3 && x < W - .3 && y > 1.2 && y < H - .3;
      if (y > -1.6 && y < .8) continue; if (inside && keep && keep(x, y)) continue;
      ground.push([inside ? (rnd() < .7 ? 'tuft2' : 'tuft0') : ['tuft0', 'tuft1', 'tuft1', 'flowers0', 'rocks', 'tuft2'][Math.floor(rnd() * 6)], x, y]);
    }
  }
  function road(ground, W) { for (let x = -9; x <= W + 9; x += 2.08) ground.push(['paving', x, -.42]); }

  // ================================================================================================ the green (hub)
  // A village green with a doorway to every area. West gate: the garden. Two shop fronts over the road: the grocery
  // and the cafe. East gates: the orchard and the barnyard. Five plinths in the middle take the trophies. The order
  // van stops on the road. The pads in `repeat` never run out.
  (function () {
    const W = 22, H = 16, ground = [], props = [];
    road(ground, W);
    for (let x = 1.6; x < 21; x += 2.08) ground.push(['paving', x, 5.2]);
    for (const x of [6, 16]) for (const y of [2.2, 3.6]) ground.push(['paving', x, y]);
    for (let x = 12.6; x < 21; x += 2.08) ground.push(['paving', x, 11.2]);
    for (const y of [6.7, 8.9, 10]) ground.push(['stones', 12, y]);
    ground.push(['mat', 6, 1.75], ['mat', 16, 1.75], ['mat', .95, 5.2], ['mat', 21.05, 5.2], ['mat', 21.05, 11.2]);
    fences(props, W, H, { gaps: [['l', 4.4, 6], ['r', 4.4, 6], ['r', 10.4, 12]], top: [[0, 2], [20, 22]] });
    props.push(['gate', 0, 5.2, { d: .3 }], ['gate', W, 5.2, { d: .3 }], ['gate', W, 11.2, { d: .3 }]);
    props.push(['front_shop', 6, -2.5, {}], ['front_cafe', 16, -2.5, {}], ['sign', 9.2, 6.4, {}]);
    for (let i = 0; i < 5; i++) props.push(['plinth', 7 + i * 2, 7.6, { solid: [-.4, -.4, .4, .4] }]);
    props.push(['bush0', 1.0, 2.2, {}], ['bush1', 21, 2.2, {}], ['bush1', 1.0, 14.9, {}], ['bush0', 21, 14.9, {}], ['hedge_x', 2.2, 15.4, { strip: 'x', len: 2 }], ['hedge_x', 17.8, 15.4, { strip: 'x', len: 2 }]);
    // what the green's own pads add
    props.push(['bench', 8.2, 10.4, { need: 'h_bench', solid: [-.7, -.3, .7, .3] }], ['bench', 13.8, 10.4, { need: 'h_bench', solid: [-.7, -.3, .7, .3] }]);
    for (const p of [[2.6, 2.9], [19.4, 2.9], [2.6, 13.6]]) props.push(['flowerbed', p[0], p[1], { need: 'h_beds', solid: [-1.2, -.7, 1.2, .7] }]);
    for (const p of [[4.6, 6.6], [17.4, 6.6], [4.6, 12.2], [17.4, 9.6]]) props.push(['lamp', p[0], p[1], { need: 'h_lamps', solid: [-.15, -.15, .15, .15] }]);
    props.push(['fountain', 11, 10.6, { need: 'h_fount', solid: [-1.3, -1.3, 1.3, 1.3] }], ['flags', 11, 3.9, { need: 'h_flags', d: -1 }],
      ['bandstand', 18.4, 13.4, { need: 'h_band', solid: [-1.6, -1.6, 1.6, 1.6], fade: 1 }], ['statue', 3.6, 9.6, { need: 'h_statue', solid: [-.6, -.6, .6, .6], fade: 1 }]);
    outside(props, W, H, 11); tufts(ground, W, H, 5, 240, (x, y) => Math.abs(y - 5.2) < 1 || y < 3 || (Math.abs(y - 11.2) < 1 && x > 11));
    PLACES.hub = {
      name: 'The green', bounds: [.5, 1.55, W - .5, H - .5], start: [11, 5.2], back: '#74c043', lawn: [0, 1, W, H], ground, props,
      doors: [{ x: .95, y: 5.2, to: 'garden', land: [2.1, 5.2], icon: 'pumpkin' }, { x: 6, y: 1.75, to: 'shop', land: [6, 2.9], icon: 'bread' },
        { x: 21.05, y: 5.2, to: 'orchard', land: [19.9, 5.2], icon: 'apple' }, { x: 21.05, y: 11.2, to: 'barn', land: [19.9, 11.2], icon: '@cow_1_0' }, { x: 16, y: 1.75, to: 'cafe', land: [16, 2.9], icon: 'cake' }],
      plinths: AREAS.map((k, i) => [7 + i * 2, 7.6]),
      van: { x: 11, y: .35, zone: [9.1, 1.5, 12.9, 3.0], need: 's_scales', mult: 8 }, tray: [13.9, 2.5],
      repeat: [
        { id: 'r_cap', rep: 'cap', n: 'Pannier +1', cost: 1500, mult: 1.4, max: 20, icon: '@u_pannier', x: 6.5, y: 13.8, req: 's_scales' },
        { id: 'r_spd', rep: 'spd', n: 'Boots', cost: 1200, mult: 1.5, max: 12, icon: '@u_boot', x: 9.5, y: 13.8, req: 's_scales' },
        { id: 'r_help', rep: 'help', n: 'Helpers', cost: 2500, mult: 1.45, max: 15, icon: '@help_1_0', x: 12.5, y: 13.8, req: 'o_barrel' },
        { id: 'r_price', rep: 'price', n: 'Prices', cost: 4000, mult: 1.6, max: 999, icon: '@u_price', x: 15.5, y: 13.8, req: 'o_barrel' }],
      unlocks: [
        { id: 'h_bench', n: 'Benches', cost: 400, icon: '@bench', x: 11, y: 12.4, req: 'g_mill' },
        { id: 'h_beds', n: 'Flower beds', cost: 1500, icon: '@flowerbed', x: 4.6, y: 3.2, req: 's_scales' },
        { id: 'h_lamps', n: 'Lamps', cost: 3000, icon: '@lamp', x: 17.4, y: 3.4, req: 's_scales' },
        { id: 'h_flags', n: 'Flags', cost: 8000, icon: '@flags', x: 13.6, y: 4.0, req: 'o_barrel' },
        { id: 'h_fount', n: 'Fountain', cost: 20000, icon: '@fountain', x: 11, y: 10.6, req: 'o_barrel' },
        { id: 'h_band', n: 'Bandstand', cost: 60000, icon: '@bandstand', x: 18.4, y: 13.4, req: 'b_silo' },
        { id: 'h_statue', n: 'Gold statue', cost: 120000, icon: '@statue', x: 3.6, y: 9.6, req: 'c_cake' }]
    };
  })();

  // ================================================================================================ 1. the garden
  // West field: the stall on the road, nine plots in a 3 x 3 grid below it (one holds the shed). A lane of pads at
  // x = 15. East field (pad "East field"): six more plots. The windmill, the landmark, stands in the north-east
  // corner beside the gate to the green, so it is the first thing seen on the way back in.
  (function () {
    const W = 24, H = 15, BX = [3.0, 7.4, 11.8], BY = [5.6, 9.2, 12.8], EX = [17.7, 21.4], EY = [6.5, 9.9, 13.1];
    const ground = [], props = [];
    road(ground, W);
    for (const x of [6.4, 8.48, 10.56]) ground.push(['paving', x, 2.05]);
    ground.push(['stones', 8.5, 3.6], ['stones', 12.9, 3.4], ['stones', 14.4, 5.4], ['stones', 5.4, 3.4], ['stones', 15.2, 12.4], ['stones', 9.6, 7.4], ['stones', 5.2, 9.2], ['stones', 17.2, 4.3], ['stones', 19.6, 4.5], ['stones', 21.4, 4.2], ['stones', 19.5, 8.2], ['stones', 19.5, 11.5], ['mat', 23.05, 4]);
    fences(props, W, H, { gaps: [['r', 3.2, 4.8]], top: [[0, 6], [11, 24]] });
    props.push(['gate', W, 4, { d: .3 }]);
    props.push(['counter', 8.5, 1, { strip: 'x', len: 3.6, x0: -1.8, solid: [-1.85, -.36, 1.85, .36] }], ['awning', 8.5, 1, { d: -1.5 }]);
    props.push(['shed', 11.9, 13.0, { solid: [-1.05, -.85, 1.05, .85] }], ['scarecrow', 5.2, 7.4, { solid: [-.15, -.15, .15, .15] }],
      ['barrow', 14.6, 14.1, { solid: [-.5, -.35, .5, .35] }], ['crates', 6.25, 1.25, { solid: [-.4, -.35, .5, .35] }], ['sign', 22.6, 5.3, {}],
      ['bush0', .7, 1.7, {}], ['bush1', .7, 14.3, {}], ['bush0', 10.75, 1.1, {}], ['bush1', 23.3, 1.7, {}], ['hedge_x', 1.2, 14.5, { strip: 'x', len: 2 }], ['hedge_y', .5, 11.5, { strip: 'y', len: 2 }],
      ['bush1', 23.3, 14.3, {}], ['hedge_y', 13.6, 7.6, { strip: 'y', len: 2 }], ['hedge_y', 13.6, 10, { strip: 'y', len: 2 }],
      ['mill', 19.6, 2.6, { need: 'g_mill', solid: [-1.05, -1.0, 1.05, 1.0], fade: 1 }]);
    outside(props, W, H, 7);
    const inBed = (x, y, X, Y) => X.some(b => Math.abs(x - b) < 1.5) && Y.some(b => Math.abs(y - b) < 1.2);
    tufts(ground, W, H, 7, 300, (x, y) => inBed(x, y, BX, BY) || inBed(x, y, EX, EY) || y < 3.4);
    const bed = (id, good, x, y, need) => ({ id, good, x, y, need });
    PLACES.garden = {
      name: 'The garden', bounds: [.45, 1.5, W - .45, H - .45], start: [8.5, 3.6], back: '#74c043', lawn: [0, 1, W, H], ground, props,
      goal: { id: 'g_mill', need: 12, icon: '@mill' },
      doors: [{ x: 23.05, y: 4, to: 'hub', land: [21.9, 4.3] }],
      beds: [bed('b1', 'wheat', BX[1], BY[0]), bed('b2', 'wheat', BX[0], BY[0], 'bed2'), bed('b3', 'carrot', BX[2], BY[0], 'bed3'), bed('b4', 'tomato', BX[1], BY[1], 'bed4'), bed('b5', 'carrot', BX[0], BY[1], 'bed5'),
        bed('b6', 'corn', BX[2], BY[1], 'bed6'), bed('b7', 'strawberry', BX[0], BY[2], 'bed7'), bed('b8', 'pumpkin', BX[1], BY[2], 'bed8'),
        bed('b9', 'wheat', EX[0], EY[0], 'bed9'), bed('b10', 'corn', EX[1], EY[0], 'bed10'), bed('b11', 'tomato', EX[0], EY[1], 'bed11'), bed('b12', 'strawberry', EX[1], EY[1], 'bed12'),
        bed('b13', 'pumpkin', EX[0], EY[2], 'bed13'), bed('b14', 'pumpkin', EX[1], EY[2], 'bed14')],
      counter: { x: 8.5, y: 1, len: 3.6, cap: 24, zone: [6.4, 1.3, 10.6, 2.7], slots: [[7.4, .22], [8.5, .22], [9.6, .22]], queue: [[5.4, -.45], [4.3, -.45], [3.2, -.45]],
        from: [-8, -.45], to: [32, -.45], keeper: [9.9, 1.75], drop: [7.6, 1.85] },
      tray: [11.9, 2.3], customers: { every: 2.3, max: 6 },
      staff: [{ id: 'keeper', job: 'keeper' }, { id: 'picker', job: 'picker' }, { id: 'picker2', job: 'picker', k: 1 }, { id: 'picker3', job: 'picker', k: 2 }],
      unlocks: [
        { id: 'bed2', n: 'Wheat bed', cost: 15, icon: 'wheat', at: 'b2' },
        { id: 'bed3', n: 'Carrot bed', cost: 35, icon: 'carrot', at: 'b3' },
        { id: 'cap1', n: 'Bigger pannier', cost: 50, icon: '@u_pannier', x: 15.0, y: 4.0, fx: { capLv: 1 } },
        { id: 'bed4', n: 'Tomato bed', cost: 90, icon: 'tomato', at: 'b4', after: 'bed3' },
        { id: 'spd1', n: 'Quick boots', cost: 100, icon: '@u_boot', x: 15.0, y: 6.3, min: 2, fx: { spdLv: 1 } },
        { id: 'bed5', n: 'Carrot bed', cost: 120, icon: 'carrot', at: 'b5', after: 'bed2' },
        { id: 'keeper', n: 'Stall keeper', cost: 160, icon: '@help_1_0', x: 4.4, y: 2.7, min: 3 },
        { id: 'bed6', n: 'Corn bed', cost: 220, icon: 'corn', at: 'b6', after: 'bed4' },
        { id: 'picker', n: 'Picker', cost: 320, icon: '@help_1_0', x: 13.3, y: 3.3, min: 5 },
        { id: 'stall2', n: 'Wide stall', cost: 350, icon: '@i_tray', x: 5.2, y: 4.1, min: 4, fx: { stallCap: 40, custMax: 9, custEvery: 1.7 } },
        { id: 'bed7', n: 'Strawberry bed', cost: 400, icon: 'strawberry', at: 'b7', after: 'bed5' },
        { id: 'cap2', n: 'Deep pannier', cost: 400, icon: '@u_pannier', x: 15.0, y: 4.0, after: 'cap1', min: 6, fx: { capLv: 2 } },
        { id: 'bed8', n: 'Pumpkin bed', cost: 500, icon: 'pumpkin', at: 'b8', after: 'bed6' },
        { id: 'soil', n: 'Rich soil', cost: 500, icon: '@sack_', x: 2.4, y: 2.7, min: 7, fx: { grow: .65 } },
        { id: 'spd2', n: 'Swift boots', cost: 450, icon: '@u_boot', x: 15.0, y: 6.3, after: 'spd1', min: 8, fx: { spdLv: 2 } },
        { id: 'picker2', n: 'Second picker', cost: 600, icon: '@help_1_0', x: 13.3, y: 3.3, after: 'picker' },
        { id: 'cap3', n: 'Giant pannier', cost: 650, icon: '@u_pannier', x: 15.0, y: 4.0, after: 'cap2', fx: { capLv: 3 } },
        { id: 'field2', n: 'East field', cost: 600, icon: '@plot', x: 15.0, y: 9.0, min: 6 },
        { id: 'bed9', n: 'Wheat bed', cost: 250, icon: 'wheat', at: 'b9', after: 'field2' },
        { id: 'bed10', n: 'Corn bed', cost: 450, icon: 'corn', at: 'b10', after: 'field2' },
        { id: 'bed11', n: 'Tomato bed', cost: 400, icon: 'tomato', at: 'b11', after: 'field2' },
        { id: 'bed12', n: 'Strawberry bed', cost: 700, icon: 'strawberry', at: 'b12', after: 'field2' },
        { id: 'bed13', n: 'Pumpkin bed', cost: 900, icon: 'pumpkin', at: 'b13', after: 'field2' },
        { id: 'bed14', n: 'Pumpkin bed', cost: 1100, icon: 'pumpkin', at: 'b14', after: 'bed13' },
        { id: 'picker3', n: 'Third picker', cost: 1200, icon: '@help_1_0', x: 15.0, y: 11.3, after: ['picker2', 'field2'] },
        { id: 'g_mill', n: 'Windmill', cost: 800, icon: '@mill', x: 19.6, y: 2.6, mark: 1 }
      ]
    };
  })();

  // ================================================================================================ 2. the grocery
  // Stockroom strip along the left wall (pallets), five shelves along the back wall, three island shelves in the
  // middle, the till on the right below the customers' door. The golden scales, the landmark, stand in the far
  // right corner. Way out: the mat at the bottom.
  (function () {
    const SW = 17, SH = 12;
    const shelf = (id, good, x, y, need) => ({ id, good, x, y, need, cap: 6 });
    const GD = ['bread', 'milk', 'egg', 'cheese', 'honey', 'pie', 'butter', 'salad'];
    const pallet = (good, i, need) => ({ id: 'p_' + good, good, x: .85, y: 1.9 + i * 1.28, need, cap: 6, every: 1.5 });
    PLACES.shop = {
      name: 'The grocery', bounds: [.4, .45, SW - .4, SH - .35], start: [9, 10.2], back: '#241f36', glow: '#4a3f63', room: 'room', view: [-1.5, -1.5, SW + 1.5, SH + 1.6, 80],
      ground: [['mat', 9, 11.45]], props: [['scales', 15.4, 3.4, { need: 's_scales', solid: [-.5, -.5, .5, .5] }]],
      goal: { id: 's_scales', need: 8, icon: '@scales' },
      doors: [{ x: 9, y: 11.3, to: 'hub', land: [9, 10.1] }],
      shelves: [shelf('s_bread', 'bread', 3.1, .5), shelf('s_milk', 'milk', 5.2, .5, 'sh_milk'), shelf('s_egg', 'egg', 7.3, .5, 'sh_egg'), shelf('s_cheese', 'cheese', 9.4, .5, 'sh_cheese'), shelf('s_butter', 'butter', 11.5, .5, 'sh_butter'),
        shelf('s_honey', 'honey', 5.4, 4.5, 'sh_honey'), shelf('s_pie', 'pie', 8.0, 4.5, 'sh_pie'), shelf('s_salad', 'salad', 6.7, 7.6, 'sh_salad')],
      pallets: GD.map((g, i) => pallet(g, i, i ? 'sh_' + g : null)),
      till: { x: 12.6, y: 6.6, zone: [11.7, 6.9, 13.5, 8.2], queue: [[12.6, 5.85], [12.6, 5.05], [12.6, 4.25], [12.6, 3.45], [11.8, 3.45], [11.0, 3.45]], cashier: [12.6, 7.4] },
      tray: [14.4, 8.1], customers: { every: 3.6, max: 4, in: [14.25, .5], out: [14.25, .45] }, idle: [3.4, 6.6],
      staff: [{ id: 'cashier', job: 'cashier' }, { id: 'stocker', job: 'stocker' }, { id: 'stocker2', job: 'stocker', k: 1 }],
      unlocks: [
        { id: 'sh_milk', n: 'Milk shelf', cost: 120, icon: 'milk', at: 's_milk' },
        { id: 'sh_egg', n: 'Egg shelf', cost: 220, icon: 'egg', at: 's_egg' },
        { id: 'cashier', n: 'Cashier', cost: 300, icon: '@help_1_0', x: 11.0, y: 8.9 },
        { id: 'sh_cheese', n: 'Cheese shelf', cost: 420, icon: 'cheese', at: 's_cheese', after: 'sh_milk' },
        { id: 'stocker', n: 'Shelf stocker', cost: 500, icon: '@help_1_0', x: 3.6, y: 9.8, min: 2 },
        { id: 'sh_honey', n: 'Honey shelf', cost: 600, icon: 'honey', at: 's_honey', after: 'sh_egg' },
        { id: 'deep', n: 'Deeper shelves', cost: 450, icon: 'storage', x: 14.8, y: 10.4, min: 3, fx: { shelfCap: 10 } },
        { id: 'sh_pie', n: 'Pie shelf', cost: 700, icon: 'pie', at: 's_pie', after: 'sh_cheese' },
        { id: 'stocker2', n: 'Second stocker', cost: 600, icon: '@help_1_0', x: 3.6, y: 9.8, after: 'stocker' },
        { id: 'sh_butter', n: 'Butter shelf', cost: 800, icon: 'butter', at: 's_butter', after: 'sh_cheese' },
        { id: 'sh_salad', n: 'Salad shelf', cost: 900, icon: 'salad', at: 's_salad', after: 'sh_honey' },
        { id: 'baskets', n: 'Big baskets', cost: 700, icon: '@i_tray', x: 11.2, y: 10.6, min: 4, fx: { basket: 1 } },
        { id: 's_scales', n: 'Golden scales', cost: 1500, icon: '@scales', x: 15.4, y: 3.4, mark: 1 }
      ]
    };
  })();

  // ================================================================================================ 3. the orchard
  // The orchard lies on a slope: shaken fruit rolls downhill (towards +y) until something stops it. A brook cuts it
  // in two; it can be crossed by the road end at the top, or by the footbridge (a pad). West bank: the gate, four
  // apple trees, the press. East bank: pears, plums. The fruit cart sells on the road at the top, above the brook.
  // The great barrel, the landmark, stands by the gate.
  (function () {
    const W = 26, H = 18, ground = [], props = [];
    road(ground, W);
    for (const x of [10.9, 12.98, 15.06]) ground.push(['paving', x, 2.05]);
    for (const p of [[2.4, 10], [4.4, 9.8], [6.4, 10.1], [8.2, 11.6], [10.6, 11.1], [15.2, 11], [17.4, 10.4], [11, 4.2], [15.4, 4.2], [19.6, 3.6], [6.4, 3.4]]) ground.push(['stones', p[0], p[1]]);
    ground.push(['mat', .95, 10]);
    fences(props, W, H, { gaps: [['l', 9.2, 10.8]], top: [[0, 10], [16, 26]] });
    props.push(['gate', 0, 10, { d: .3 }]);
    props.push(['cart', 13, 1, { strip: 'x', len: 3.6, x0: -1.8, solid: [-1.85, -.4, 1.85, .4] }], ['cartroof', 13, 1, { d: -1.5 }]);
    props.push(['ladder', 5.1, 5.2, { d: .5 }], ['fbasket', 9.2, 3.2, { solid: [-.3, -.3, .5, .3] }], ['fbasket', 18.6, 16.6, {}], ['hive', 24.2, 10.2, { need: 'hives', solid: [-.9, -.35, .9, .35] }],
      ['bush0', .8, 1.8, {}], ['bush1', 25.2, 1.8, {}], ['bush1', .8, 17.2, {}], ['bush0', 25.2, 17.2, {}], ['hedge_y', .5, 12.6, { strip: 'y', len: 2 }], ['hedge_y', .5, 14.6, { strip: 'y', len: 2 }], ['hedge_y', .5, 6.4, { strip: 'y', len: 2 }],
      ['bigbarrel', 3.3, 2.9, { need: 'o_barrel', solid: [-1.5, -1.0, 1.6, 1.0], fade: 1 }], ['bridge', 12.9, 11, { need: 'bridge', flat: 1 }]);
    outside(props, W, H, 23);
    const tree = (id, good, x, y, need) => ({ id, good, x, y, need, t: good === 'apple' ? 2.4 : good === 'pear' ? 2.9 : 3.4 });
    const T = [tree('a1', 'apple', 4, 5.9), tree('a2', 'apple', 8.7, 5.9, 'tr_a2'), tree('a3', 'apple', 4, 14.1, 'tr_a3'), tree('a4', 'apple', 8.7, 14.1, 'tr_a4'),
      tree('p1', 'pear', 17.6, 5.9, 'tr_p1'), tree('p2', 'pear', 22.3, 5.9, 'tr_p2'), tree('m1', 'plum', 17.6, 14.1, 'tr_m1'), tree('m2', 'plum', 22.3, 14.1, 'tr_m2'), tree('m3', 'plum', 20, 10, 'tr_m3')];
    tufts(ground, W, H, 23, 330, (x, y) => y < 3.4 || (x > 11.6 && x < 14.2 && y > 4) || T.some(t => Math.hypot(t.x - x, t.y - y) < 1.2) || (Math.abs(y - 10) < .8 && x < 7));
    PLACES.orchard = {
      name: 'The orchard', bounds: [.45, 1.5, W - .45, H - .45], start: [2.1, 10], back: '#74c043', lawn: [0, 1, W, H], ground, props,
      goal: { id: 'o_barrel', need: 11, icon: '@bigbarrel' }, slope: .9,
      doors: [{ x: .95, y: 10, to: 'hub', land: [2.1, 10] }],
      water: [[12.3, 4.6, 13.5, 18]], bridges: [{ id: 'bridge', y0: 10.25, y1: 11.75 }],
      trees: T,
      makers: [{ id: 'press', kind: 'press', sprite: 'press', x: 9.6, y: 9.9, need: 'press', in: { fruit: 3 }, out: 'juice', time: 3.5, cap: 12, outCap: 8, solid: [-.95, -.5, 1.1, .45], o: [.75, 0, .62] }],
      counter: { x: 13, y: 1, len: 3.6, cap: 24, zone: [10.9, 1.3, 15.1, 2.7], slots: [[11.9, .22], [13, .22], [14.1, .22]], queue: [[9.9, -.45], [8.8, -.45], [7.7, -.45]],
        from: [-8, -.45], to: [34, -.45], keeper: [14.4, 1.75], drop: [12.1, 1.85] },
      tray: [16.5, 2.3], customers: { every: 2.2, max: 7 }, idle: [10.4, 3.6],
      staff: [{ id: 'o_keeper', job: 'keeper' }, { id: 'shaker', job: 'shaker' }, { id: 'gatherer', job: 'gather' }, { id: 'gatherer2', job: 'gather', k: 1 }],
      unlocks: [
        { id: 'tr_a2', n: 'Apple tree', cost: 400, icon: 'apple', at: 'a2' },
        { id: 'o_keeper', n: 'Cart keeper', cost: 800, icon: '@help_1_0', x: 9.8, y: 3.5 },
        { id: 'tr_p1', n: 'Pear tree', cost: 900, icon: 'pear', at: 'p1' },
        { id: 'bridge', n: 'Footbridge', cost: 600, icon: '@bridge', x: 11.3, y: 11 },
        { id: 'tr_a3', n: 'Apple tree', cost: 1000, icon: 'apple', at: 'a3' },
        { id: 'nets', n: 'Catch nets', cost: 1400, icon: '@net', x: 6.4, y: 8.2, min: 2, fx: { nets: 1 } },
        { id: 'tr_a4', n: 'Apple tree', cost: 1500, icon: 'apple', at: 'a4', after: 'tr_a2' },
        { id: 'tr_p2', n: 'Pear tree', cost: 2100, icon: 'pear', at: 'p2', after: 'tr_p1' },
        { id: 'shaker', n: 'Tree shaker', cost: 2200, icon: '@help_1_0', x: 6.4, y: 12, min: 3 },
        { id: 'gatherer', n: 'Gatherer', cost: 2400, icon: '@help_1_0', x: 16.4, y: 3.9, min: 3 },
        { id: 'tr_m1', n: 'Plum tree', cost: 3300, icon: 'plum', at: 'm1', min: 4 },
        { id: 'press', n: 'Juice press', cost: 3800, icon: 'juice', x: 9.6, y: 11.2, min: 5 },
        { id: 'hives', n: 'Bee hives', cost: 3600, icon: '@hive', x: 24.2, y: 11.4, min: 6, fx: { treeT: .62 } },
        { id: 'tr_m2', n: 'Plum tree', cost: 4200, icon: 'plum', at: 'm2', after: 'tr_m1' },
        { id: 'ladders', n: 'Tall ladders', cost: 4500, icon: '@ladder', x: 15.2, y: 8, min: 7, fx: { treeMax: 8 } },
        { id: 'gatherer2', n: 'Second gatherer', cost: 4800, icon: '@help_1_0', x: 16.4, y: 3.9, after: 'gatherer' },
        { id: 'tr_m3', n: 'Plum tree', cost: 5500, icon: 'plum', at: 'm3', after: 'tr_m2' },
        { id: 'o_barrel', n: 'Great barrel', cost: 9000, icon: '@bigbarrel', x: 3.3, y: 2.9, mark: 1 }
      ]
    };
  })();

  // ================================================================================================ 4. the barnyard
  // Animals eat what the garden grows and leave eggs, milk and wool on the ground of their pens. Troughs stand on the
  // north side of each pen; the pens are open to the south. The truck on the road takes a full load at a time and
  // pays three times the price. Hens by the gate (west), the red barn in the middle, cows to the south, sheep to the
  // east. The silo, the landmark, stands beside the barn.
  (function () {
    const W = 26, H = 18, ground = [], props = [];
    road(ground, W);
    for (const x of [15.9, 17.98]) ground.push(['paving', x, 2.05]);
    for (const p of [[2.6, 4.1], [4.8, 4.3], [7, 4.2], [8.2, 7.2], [8.6, 9.6], [8.9, 12], [14.4, 7.6], [16.6, 6.2], [17.6, 12.2], [17.4, 15], [20.4, 4.2], [12.9, 15.9]]) ground.push(['stones', p[0], p[1]]);
    ground.push(['mat', .95, 4]);
    fences(props, W, H, { gaps: [['l', 3.2, 4.8]], top: [[0, 14], [20, 26]] });
    props.push(['gate', 0, 4, { d: .3 }]);
    const pen = (x0, y0) => { for (const dx of [0, 2, 4]) props.push(['rail_x', x0 + dx, y0, { strip: 'x', len: 2, solid: [0, -.08, 2, .08] }]); for (const dy of [0, 2]) props.push(['rail_y', x0, y0 + dy, { strip: 'y', len: 2, solid: [-.08, 0, .08, 2] }], ['rail_y', x0 + 6, y0 + dy, { strip: 'y', len: 2, solid: [-.08, 0, .08, 2] }]); };
    const pens = [[1.4, 7.8, 7.4, 11.8], [10, 10.6, 16, 14.6], [18.9, 6.8, 24.9, 10.8]];
    for (const p of pens) pen(p[0], p[1]);
    props.push(['barnhouse', 10.4, 4.7, { solid: [-2.2, -1.7, 2.2, 1.7], fade: 1 }], ['silo', 14.6, 4.4, { need: 'b_silo', solid: [-1.05, -1.05, 1.05, 1.05], fade: 1 }],
      ['coop', 2.5, 8.9, { solid: [-.7, -.55, .7, .55] }], ['hay', 6.5, 8.5, { solid: [-.5, -.4, .9, .5] }], ['hay', 24, 7.5, { solid: [-.5, -.4, .9, .5] }], ['churns', 15.2, 11.3, { solid: [-.3, -.3, .6, .3] }], ['hay', 13.6, 16.6, {}],
      ['feedbin', 3.4, 2.4, { need: 'bin', solid: [-.55, -.55, .55, .7] }],
      ['bush0', .8, 1.8, {}], ['bush1', 25.2, 1.8, {}], ['bush1', .8, 17.2, {}], ['bush0', 25.2, 17.2, {}], ['hedge_x', 20, 17.4, { strip: 'x', len: 2 }], ['hedge_x', 22, 17.4, { strip: 'x', len: 2 }]);
    outside(props, W, H, 41);
    tufts(ground, W, H, 41, 300, (x, y) => y < 3.2 || pens.some(p => x > p[0] - .3 && x < p[2] + .3 && y > p[1] - 1.3 && y < p[3] + .3) || (x > 8 && x < 16 && y < 6.6));
    const mk = (id, animal, r, feed, out, time, need) => ({ id, kind: 'pen', animal, rect: r, x: (r[0] + r[2]) / 2, y: r[1] - .6, need, in: { [feed]: 1 }, out, time, cap: 12, max: 10, count: 3, sprite: 'trough', solid: [-.9, -.3, .9, .3] });
    PLACES.barn = {
      name: 'The barnyard', bounds: [.45, 1.5, W - .45, H - .45], start: [2.1, 4], back: '#74c043', lawn: [0, 1, W, H], soil: pens, ground, props,
      goal: { id: 'b_silo', need: 9, icon: '@silo' },
      doors: [{ x: .95, y: 4, to: 'hub', land: [2.1, 4] }],
      makers: [mk('hens', 'hen', pens[0], 'wheat', 'egg', 2.6), mk('cows', 'cow', pens[1], 'corn', 'milk', 3.2, 'b_cow'), mk('sheep', 'sheep', pens[2], 'carrot', 'wool', 3.8, 'b_sheep')],
      truck: { x: 17, y: .35, zone: [15.1, 1.5, 18.9, 3.0], goods: ['egg', 'milk', 'wool'], cap: 12, mult: 3, drop: [15.9, 1.9] },
      tray: [20.6, 2.4], idle: [19.6, 4.4],
      staff: [{ id: 'collector', job: 'gather' }, { id: 'collector2', job: 'gather', k: 1 }, { id: 'carter', job: 'porter' }],
      unlocks: [
        { id: 'b_hen2', n: 'More hens', cost: 2200, icon: '@hen_1_0', x: 4.4, y: 13.2, fx: { hens: 5 } },
        { id: 'b_cow', n: 'Cows', cost: 4500, icon: '@cow_1_0', x: 13, y: 12.6 },
        { id: 'troughs', n: 'Long troughs', cost: 3200, icon: '@trough', x: 8.6, y: 8.2, fx: { troughCap: 2 } },
        { id: 'collector', n: 'Collector', cost: 3600, icon: '@help_1_0', x: 21.4, y: 4.4, min: 1 },
        { id: 'bin', n: 'Feed bin', cost: 5500, icon: '@feedbin', x: 3.4, y: 2.4, min: 2, fx: { selfFeed: 2.2 } },
        { id: 'carter', n: 'Feed carter', cost: 6500, icon: '@help_1_0', x: 2.6, y: 6.2, min: 2 },
        { id: 'truck2', n: 'Quick truck', cost: 4700, icon: '@truck', x: 23, y: 4.2, min: 2, fx: { truckT: .4 } },
        { id: 'b_cow2', n: 'More cows', cost: 6500, icon: '@cow_1_0', x: 13, y: 16, after: 'b_cow', fx: { cows: 5 } },
        { id: 'b_sheep', n: 'Sheep', cost: 9000, icon: '@sheep_1_0', x: 21.9, y: 8.8, min: 3 },
        { id: 'straw', n: 'Fresh straw', cost: 7000, icon: '@hay', x: 17.6, y: 13.6, min: 5, fx: { penT: .6 } },
        { id: 'collector2', n: 'Second collector', cost: 8000, icon: '@help_1_0', x: 21.4, y: 4.4, after: 'collector' },
        { id: 'b_sheep2', n: 'More sheep', cost: 11000, icon: '@sheep_1_0', x: 21.9, y: 12.4, after: 'b_sheep', fx: { sheep: 5 } },
        { id: 'b_silo', n: 'Silo', cost: 22000, icon: '@silo', x: 14.6, y: 4.4, mark: 1 }
      ]
    };
  })();

  // ================================================================================================ 5. the cafe
  // Kitchen along the back wall: four ovens, each with its own recipe, and the juice cooler. Dining room below: eight
  // standing tables in two rows. A guest waits at a table for one dish; it pays double. Garden, barnyard and orchard
  // supply the kitchen. The show cake, the landmark, stands by the way out.
  (function () {
    const SW = 20, SH = 13;
    const oven = (id, x, out, inn, time, need) => ({ id, kind: 'oven', sprite: id === 'cooler' ? 'cooler' : 'oven', x, y: .55, need, in: inn, out, time, cap: 8, outCap: 6, solid: [-.92, -.34, .92, .34], o: [-.2, .05, 1.02] });
    const table = (id, x, y, need) => ({ id, x, y, need });
    PLACES.cafe = {
      name: 'The cafe', bounds: [.4, .45, SW - .4, SH - .35], start: [10, 11.2], back: '#3a1f2c', glow: '#6b3a4c', room: 'caferoom', view: [-1.5, -1.5, SW + 1.5, SH + 1.6, 80],
      ground: [['mat', 10, 12.45]], props: [['grandcake', 17.6, 11.2, { need: 'c_cake', solid: [-.6, -.6, .6, .6] }], ['flourbin', 1.0, 3.3, { need: 'larder', solid: [-.65, -.4, .65, .4] }]],
      goal: { id: 'c_cake', need: 11, icon: '@grandcake' },
      doors: [{ x: 10, y: 12.3, to: 'hub', land: [10, 11.1] }],
      makers: [oven('ov1', 2.2, 'cookie', { wheat: 2 }, 3.2), oven('ov2', 4.6, 'pancakes', { wheat: 1, egg: 1 }, 4.2, 'ov_pan'), oven('ov3', 7.0, 'icecream', { milk: 1, strawberry: 1 }, 5, 'ov_ice'),
        oven('ov4', 9.4, 'cake', { egg: 1, milk: 1, apple: 1 }, 6, 'ov_cake'), oven('cooler', 12.2, 'juice', { juice: 1 }, .3, 'cooler')],
      tables: [table('t1', 7.5, 6.6), table('t2', 11, 6.6), table('t3', 4, 6.6, 'tb3'), table('t4', 14.5, 6.6, 'tb4'), table('t5', 7.5, 9.6, 'tb5'), table('t6', 11, 9.6, 'tb6'), table('t7', 4, 9.6, 'tb7'), table('t8', 14.5, 9.6, 'tb8')],
      tablePay: 2, tray: [18.4, 5.4], customers: { every: 2.6, in: [17.25, .5], out: [17.25, .45] }, idle: [16.4, 3.4],
      staff: [{ id: 'waiter', job: 'waiter' }, { id: 'waiter2', job: 'waiter', k: 1 }, { id: 'errand', job: 'porter' }],
      unlocks: [
        { id: 'tb3', n: 'Table', cost: 2400, icon: '@btable', at: 't3' },
        { id: 'tb4', n: 'Table', cost: 4000, icon: '@btable', at: 't4' },
        { id: 'ov_pan', n: 'Pancake oven', cost: 8000, icon: 'pancakes', at: 'ov2' },
        { id: 'waiter', n: 'Waiter', cost: 9000, icon: '@help_1_0', x: 16.6, y: 8.2, min: 1 },
        { id: 'cooler', n: 'Juice cooler', cost: 10000, icon: 'juice', at: 'cooler', req: 'press' },
        { id: 'tb5', n: 'Table', cost: 7000, icon: '@btable', at: 't5', min: 2 },
        { id: 'larder', n: 'Larder', cost: 12000, icon: '@flourbin', x: 2.2, y: 3.4, min: 2, fx: { selfFeed: 2.5 } },
        { id: 'ov_ice', n: 'Ice cream', cost: 16000, icon: 'icecream', at: 'ov3', after: 'ov_pan' },
        { id: 'tips', n: 'Tip jar', cost: 14000, icon: 'coin', x: 18.2, y: 8.4, min: 3, fx: { pay: 1.25 } },
        { id: 'errand', n: 'Errand hand', cost: 18000, icon: '@help_1_0', x: 2.4, y: 11.4, min: 3 },
        { id: 'tb6', n: 'Table', cost: 10000, icon: '@btable', at: 't6', after: 'tb5' },
        { id: 'hot', n: 'Hot ovens', cost: 20000, icon: '@oven', x: 12.4, y: 3.3, min: 5, fx: { ovenT: .55 } },
        { id: 'waiter2', n: 'Second waiter', cost: 22000, icon: '@help_1_0', x: 16.6, y: 8.2, after: 'waiter' },
        { id: 'ov_cake', n: 'Cake oven', cost: 30000, icon: 'cake', at: 'ov4', after: 'ov_ice' },
        { id: 'tb7', n: 'Table', cost: 16000, icon: '@btable', at: 't7', after: 'tb6' },
        { id: 'tb8', n: 'Table', cost: 20000, icon: '@btable', at: 't8', after: 'tb6' },
        { id: 'c_cake', n: 'Show cake', cost: 80000, icon: '@grandcake', x: 17.6, y: 11.2, mark: 1 }
      ]
    };
  })();
  for (const k in PLACES) PLACES[k].key = k;
})();
