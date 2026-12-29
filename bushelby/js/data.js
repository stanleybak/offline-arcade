'use strict';
// data.js : everything that describes Bushelby's two places. The engine (game.js) knows nothing about gardens or shops;
// it only knows the kinds of thing listed here.
//
// Coordinates are world units: +x runs down-right on screen, +y down-left, (x - y) * 32 and (x + y) * 16 are map pixels.
// A person is 1.2 units tall. Sprite names are those in img/atlas.json (rendered by blender/*.py).
//
// GOODS    name, price in coins, and for crops the seconds one plant takes to grow back
// PLACES   per place:
//   bounds [x0, y0, x1, y1]   where the player may walk          start [x, y]   where a new game begins (arrive: where one comes in from the other place)
//   view [x0, y0, x1, y1, top] the camera stays on this rectangle (top: map pixels of height above it)
//   back, glow                colour outside the lawn or floor (glow: a lighter middle)   tall: extra zoom on upright screens   lawn [x0, y0, x1, y1] + stripes (garden only)
//   ground [[sprite, x, y]]   flat things, drawn first in this order
//   props  [[sprite, x, y, {strip:'x'|'y', len, solid:[x0, y0, x1, y1] relative, d: depth bias, need: unlock id}]]
//   beds / pallets            sources: where goods are picked up      counter / shelves   sinks: where goods are put down
//   till                      where shop customers pay                tray [x, y]         where the coins pile up
//   door                      how to reach the other place (need: the unlock that opens it)
//   unlocks                   the pads, in the order they appear (two at a time)
const GOODS = {
  wheat: { n: 'Wheat', v: 1, t: 5 }, carrot: { n: 'Carrots', v: 2, t: 7 }, tomato: { n: 'Tomatoes', v: 3, t: 9 },
  corn: { n: 'Corn', v: 4, t: 10 }, strawberry: { n: 'Strawberries', v: 6, t: 12 }, pumpkin: { n: 'Pumpkins', v: 9, t: 15 },
  bread: { n: 'Bread', v: 5 }, milk: { n: 'Milk', v: 7 }, egg: { n: 'Eggs', v: 6 }, cheese: { n: 'Cheese', v: 10 }, honey: { n: 'Honey', v: 12 }, pie: { n: 'Pie', v: 15 }
};
const CAPS = [6, 10, 14, 20];           // how many things the pannier holds, by upgrade
const SPEEDS = [4.2, 4.8, 5.4];         // walking speed in units a second, by upgrade

const PLACES = {};
(function () {
  // ------------------------------------------------------------------------------------------------ the garden
  const W = 17, H = 15, BX = [3.0, 7.4, 11.8], BY = [5.6, 9.2, 12.8];
  const ground = [], props = [];
  for (let x = -7; x <= 24; x += 2.08) ground.push(['paving', x, -.42]);
  for (const x of [6.4, 8.48, 10.56]) ground.push(['paving', x, 2.05]);
  ground.push(['stones', 8.5, 3.6], ['stones', 12.9, 3.4], ['stones', 14.4, 5.4], ['stones', 5.4, 3.4], ['stones', 15.2, 11.9], ['stones', 9.6, 7.4], ['stones', 5.2, 9.2]);
  // fences: along y = 1 beside the counter, then round the other three sides, with a gap for the gate on the x = W side
  for (const x of [0, 2, 4]) props.push(['fence_x', x, 1, { strip: 'x', len: 2 }]);
  for (const x of [11, 13, 15]) props.push(['fence_x', x, 1, { strip: 'x', len: 2 }]);
  for (let y = 1; y < H; y += 2) props.push(['fence_y', 0, y, { strip: 'y', len: 2 }]);
  for (const x of [0, 2, 4, 6, 8, 10, 12, 14, 15]) props.push(['fence_x', x, H, { strip: 'x', len: 2 }]);
  for (const y of [1, 3, 5, 7, 9, 13]) props.push(['fence_y', W, y, { strip: 'y', len: 2 }]);
  props.push(['gate', W, 12, { d: .3 }]);
  props.push(['counter', 8.5, 1, { strip: 'x', len: 3.6, x0: -1.8, solid: [-1.85, -.36, 1.85, .36] }], ['awning', 8.5, 1, { d: -1.5 }]);
  props.push(['shed', 11.9, 13.0, { solid: [-1.05, -.85, 1.05, .85] }], ['scarecrow', 5.2, 7.4, { solid: [-.15, -.15, .15, .15] }],
    ['barrow', 14.6, 14.1, { solid: [-.5, -.35, .5, .35] }], ['crates', 6.25, 1.25, { solid: [-.4, -.35, .5, .35] }], ['sign', 16.2, 10.5, {}],
    ['bush0', .7, 1.7, {}], ['bush1', .7, 14.3, {}], ['bush0', 10.75, 1.1, {}], ['bush1', 16.3, 1.7, {}], ['hedge_x', 1.2, 14.5, { strip: 'x', len: 2 }], ['hedge_y', .5, 11.5, { strip: 'y', len: 2 }]);
  // outside the fence: trees, bushes and wild flowers, so that the edges of a tall screen are not bare
  const out = [['tree0', -2.6, 4.5], ['tree1', -3, 10.2], ['tree2', -2, 16.6], ['tree0', 4.2, 17.6], ['tree1', 10.6, 18], ['tree2', 20, 17.6], ['tree0', 19.6, 6.2],
    ['tree1', 19.4, -3], ['tree2', -3.6, -3], ['tree0', 3.6, -3.8], ['tree2', 13.6, -4], ['tree1', -6.5, 7], ['tree0', 22, 11], ['tree2', 8, 20.6], ['tree1', 16.5, 19.5],
    ['tree0', -6, 15], ['tree2', 23, 2], ['tree1', 8.5, -6], ['tree0', 20.5, 19], ['tree2', -7, 0], ['bush0', -1.4, 7.2], ['bush1', 18.4, 10.4], ['bush1', 7.6, 16.4], ['bush0', 14, 16.6], ['bush0', 18.4, 3.4], ['bush1', -1.2, 13.4]];
  for (const o of out) props.push([o[0], o[1], o[2], { s: o[0][0] === 't' ? .78 : 1 }]);
  let s = 7; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 260; i++) {
    const x = -9 + rnd() * 35, y = -9 + rnd() * 33, inside = x > .3 && x < W - .3 && y > 1.2 && y < H - .3;
    if (y > -1.4 && y < .6) continue;
    if (inside && (BX.some(b => Math.abs(x - b) < 1.5) && BY.some(b => Math.abs(y - b) < 1.2) || y < 3.4)) continue;
    ground.push([inside ? (rnd() < .7 ? 'tuft2' : 'tuft0') : ['tuft0', 'tuft1', 'tuft1', 'flowers0', 'rocks', 'tuft2'][Math.floor(rnd() * 6)], x, y]);
  }
  const bed = (id, good, i, j, need) => ({ id, good, x: BX[i], y: BY[j], need });
  PLACES.garden = {
    name: 'The garden', bounds: [.45, 1.5, W - .45, H - .45], start: [8.5, 3.6], arrive: [14.8, 12], back: '#74c043', lawn: [0, 1, W, H], view: [-4, -4, W + 4, H + 4, 0], ground, props,
    beds: [bed('b1', 'wheat', 1, 0), bed('b2', 'wheat', 0, 0, 'bed2'), bed('b3', 'carrot', 2, 0, 'bed3'), bed('b4', 'tomato', 1, 1, 'bed4'), bed('b5', 'carrot', 0, 1, 'bed5'),
      bed('b6', 'corn', 2, 1, 'bed6'), bed('b7', 'strawberry', 0, 2, 'bed7'), bed('b8', 'pumpkin', 1, 2, 'bed8')],
    counter: { x: 8.5, y: 1, len: 3.6, cap: 24, zone: [6.4, 1.3, 10.6, 2.7], slots: [[7.4, .22], [8.5, .22], [9.6, .22]], queue: [[5.4, -.45], [4.3, -.45], [3.2, -.45]],
      from: [-8, -.45], to: [25, -.45], keeper: [9.9, 1.75], drop: [7.6, 1.85] },
    tray: [11.9, 2.3], customers: { every: 2.3, max: 6 },
    door: { x: 16.1, y: 12, to: 'shop', need: 'shop' },
    unlocks: [
      { id: 'bed2', n: 'Wheat bed', cost: 15, icon: 'wheat', at: 'b2' },
      { id: 'bed3', n: 'Carrot bed', cost: 35, icon: 'carrot', at: 'b3' },
      { id: 'cap1', n: 'Bigger pannier', cost: 50, icon: '@u_pannier', x: 15.0, y: 4.0, note: 'Carry 10' },
      { id: 'bed4', n: 'Tomato bed', cost: 90, icon: 'tomato', at: 'b4' },
      { id: 'spd1', n: 'Quick boots', cost: 100, icon: '@u_boot', x: 15.0, y: 6.3, note: 'Walk faster' },
      { id: 'bed5', n: 'Carrot bed', cost: 120, icon: 'carrot', at: 'b5' },
      { id: 'keeper', n: 'Stall keeper', cost: 160, icon: '@help_1_0', x: 4.4, y: 2.7, note: 'Serves for you' },
      { id: 'bed6', n: 'Corn bed', cost: 220, icon: 'corn', at: 'b6' },
      { id: 'shop', n: 'Open the grocery', cost: 300, icon: 'bread', x: 13.9, y: 10.5, note: 'A second place' },
      { id: 'picker', n: 'Picker', cost: 320, icon: '@help_1_0', x: 15.0, y: 4.0, note: 'Picks for you' },
      { id: 'bed7', n: 'Strawberry bed', cost: 400, icon: 'strawberry', at: 'b7' },
      { id: 'cap2', n: 'Deep pannier', cost: 400, icon: '@u_pannier', x: 15.0, y: 6.3, note: 'Carry 14' },
      { id: 'bed8', n: 'Pumpkin bed', cost: 500, icon: 'pumpkin', at: 'b8' },
      { id: 'soil', n: 'Rich soil', cost: 500, icon: '@sack_', x: 4.4, y: 2.7, note: 'Crops grow faster' },
      { id: 'spd2', n: 'Swift boots', cost: 450, icon: '@u_boot', x: 15.0, y: 4.0, note: 'Walk faster still' },
      { id: 'picker2', n: 'Second picker', cost: 600, icon: '@help_1_0', x: 15.0, y: 6.3, note: 'Picks for you' },
      { id: 'cap3', n: 'Giant pannier', cost: 650, icon: '@u_pannier', x: 4.4, y: 2.7, note: 'Carry 20' }
    ]
  };

  // ------------------------------------------------------------------------------------------------ the grocery
  const SW = 12, SH = 9.6;
  const shelf = (id, good, x, y, need) => ({ id, good, x, y, need, cap: 6 });
  const pallet = (good, y, need) => ({ id: 'p_' + good, good, x: .85, y, need, cap: 6, every: 1.5 });
  PLACES.shop = {
    name: 'The grocery', bounds: [.4, .45, SW - .4, SH - .35], start: [6, 8.1], back: '#241f36', glow: '#4a3f63', tall: 1.22, room: 'room', view: [-1.2, -1.2, SW + 1.2, SH + 1.4, 70], ground: [['mat', 6, 9.0]], props: [],
    shelves: [shelf('s_bread', 'bread', 2.4, .5), shelf('s_milk', 'milk', 4.5, .5, 'sh_milk'), shelf('s_egg', 'egg', 6.6, .5, 'sh_egg'), shelf('s_cheese', 'cheese', 8.7, .5, 'sh_cheese'),
      shelf('s_honey', 'honey', 5.2, 4.2, 'sh_honey'), shelf('s_pie', 'pie', 7.6, 4.2, 'sh_pie')],
    pallets: [pallet('bread', 2.3), pallet('milk', 3.6, 'sh_milk'), pallet('egg', 4.9, 'sh_egg'), pallet('cheese', 6.2, 'sh_cheese'), pallet('honey', 7.5, 'sh_honey'), pallet('pie', 8.8, 'sh_pie')],
    till: { x: 10, y: 5.6, zone: [9.1, 5.9, 10.9, 7.2], queue: [[10, 4.85], [10, 4.05], [10, 3.25], [10, 2.45], [9.2, 2.45], [8.4, 2.45]], cashier: [10, 6.4] },
    tray: [11.1, 7.2], customers: { every: 3.6, max: 4, in: [10.8, .5], out: [10.8, .45] },
    door: { x: 6, y: 9.0, to: 'garden' },
    unlocks: [
      { id: 'sh_milk', n: 'Milk shelf', cost: 120, icon: 'milk', at: 's_milk' },
      { id: 'sh_egg', n: 'Egg shelf', cost: 220, icon: 'egg', at: 's_egg' },
      { id: 'cashier', n: 'Cashier', cost: 300, icon: '@help_1_0', x: 9.0, y: 8.5, note: 'Works the till' },
      { id: 'sh_cheese', n: 'Cheese shelf', cost: 420, icon: 'cheese', at: 's_cheese' },
      { id: 'stocker', n: 'Shelf stocker', cost: 500, icon: '@help_1_0', x: 3.8, y: 7.3, note: 'Fills the shelves' },
      { id: 'sh_honey', n: 'Honey shelf', cost: 600, icon: 'honey', at: 's_honey' },
      { id: 'deep', n: 'Deeper shelves', cost: 450, icon: 'storage', x: 9.0, y: 8.5, note: 'Shelves hold 10' },
      { id: 'sh_pie', n: 'Pie shelf', cost: 700, icon: 'pie', at: 's_pie' },
      { id: 'stocker2', n: 'Second stocker', cost: 600, icon: '@help_1_0', x: 3.8, y: 7.3, note: 'Fills the shelves' }
    ]
  };
})();
