// Nibbleton: the data. The object catalogue (used as box stand-ins when models/models.json or a GLB is missing),
// the five districts, the six rivals and the 25 levels. No rendering and no DOM here.

// C(tier, fit, [x, y, z], kind, districts, placement tags, stand-in colour, clock seconds). The names and numbers mirror
// models/models.json as delivered; models.json is read at start and wins where the two differ.
const C = (tier, fit, size, kind, districts, tags, color, clock) => ({ tier, fit, size, kind, districts, tags, color, clock: clock || 0 });
const ALL = ['market', 'orchard', 'harbour', 'fairground', 'hilltop'];
export const BUILTIN = {
  apple_crate: C(0, 0.41, [0.65, 0.5, 0.49], 'Apple crates', ['market', 'orchard'], ['plaza', 'orchard', 'dock', 'crumb', 'farm'], 0xd98b5f),
  cone: C(0, 0.34, [0.5, 0.81, 0.5], 'Cones', ['market', 'fairground'], ['roadside', 'lot', 'fair', 'crumb'], 0xf59a4c),
  flower_pot: C(0, 0.32, [0.62, 0.85, 0.59], 'Flower pots', ['market', 'hilltop', 'orchard'], ['pave', 'garden', 'plaza', 'crumb'], 0xe58fa6),
  duck: C(0, 0.38, [0.42, 0.56, 0.73], 'Ducks', ['harbour', 'orchard'], ['park', 'water', 'sand', 'crumb'], 0xf7d75c),
  mailbox: C(0, 0.38, [0.43, 1.2, 0.61], 'Mailboxes', ['market', 'hilltop'], ['pave'], 0xe2635b),
  hydrant: C(0, 0.34, [0.6, 0.82, 0.53], 'Hydrants', ['market', 'hilltop'], ['pave'], 0xe8574f),
  pumpkin: C(0, 0.42, [0.84, 0.67, 0.84], 'Pumpkins', ['orchard', 'market'], ['orchard', 'garden', 'fair', 'farm', 'crumb'], 0xf0913a),
  fruit_basket: C(0, 0.35, [0.68, 0.58, 0.65], 'Fruit baskets', ['market', 'orchard'], ['plaza', 'orchard', 'crumb', 'farm'], 0xd9a25f),
  buoy: C(0, 0.44, [0.87, 1.22, 0.83], 'Buoys', ['harbour'], ['water', 'sand', 'dock'], 0xf2776b),
  lantern: C(0, 0.25, [0.34, 0.74, 0.34], 'Lanterns', ['harbour', 'fairground', 'hilltop'], ['pave', 'dock', 'fair', 'crumb'], 0xf6c453),
  bucket_spade: C(0, 0.43, [0.84, 0.67, 0.53], 'Buckets and spades', ['harbour'], ['sand', 'crumb'], 0x5fb7c9),
  toadstool: C(0, 0.48, [0.88, 0.67, 0.72], 'Toadstools', ['orchard', 'hilltop', 'fairground'], ['park', 'garden', 'orchard', 'crumb'], 0xe8574f),
  skittles: C(0, 0.36, [0.6, 0.55, 0.53], 'Skittles', ['fairground'], ['fair', 'crumb'], 0xf4f0e6),
  drum: C(0, 0.34, [0.67, 0.52, 0.67], 'Drums', ['fairground'], ['fair', 'crumb'], 0xe2635b),
  bench: C(1, 0.8, [1.5, 0.95, 0.56], 'Benches', ['market', 'harbour', 'fairground', 'hilltop'], ['pave', 'park', 'plaza', 'fair', 'dock'], 0xb98a5e),
  bicycle: C(1, 0.87, [0.52, 1.05, 1.72], 'Bicycles', ['market', 'fairground', 'harbour'], ['pave', 'plaza', 'park'], 0x5fb7c9),
  barrel: C(1, 0.56, [1.1, 1.0, 1.1], 'Barrels', ['harbour', 'orchard', 'fairground'], ['dock', 'plaza', 'fair', 'farm', 'sand'], 0xa9744c),
  hand_cart: C(1, 0.83, [1.1, 0.89, 1.44], 'Hand carts', ['market', 'orchard'], ['plaza', 'orchard', 'farm'], 0xc9a15e),
  signpost: C(1, 0.65, [1.28, 2.67, 0.92], 'Signposts', ['market', 'harbour', 'fairground', 'hilltop'], ['pave', 'park', 'fair'], 0xf2e3c2),
  bush: C(1, 0.83, [1.57, 1.02, 1.29], 'Bushes', ['orchard', 'hilltop', 'market'], ['garden', 'park'], 0x8fca78),
  street_clock: C(1, 0.53, [1.06, 3.33, 1.06], 'Street clocks', ['market', 'hilltop', 'harbour'], ['clock'], 0x3fb9a9, 5),
  lobster_pots: C(1, 0.87, [1.25, 0.85, 1.18], 'Lobster pots', ['harbour'], ['dock', 'sand'], 0xb98a5e),
  picnic_table: C(1, 0.94, [1.3, 1.06, 1.34], 'Picnic tables', ['orchard', 'fairground', 'hilltop'], ['park', 'fair', 'garden'], 0xc99a6c),
  popcorn_cart: C(1, 0.85, [1.42, 2.1, 1.08], 'Popcorn carts', ['fairground'], ['fair', 'plaza'], 0xe8574f),
  sheep: C(1, 0.68, [0.71, 0.93, 1.35], 'Sheep', ['orchard', 'hilltop'], ['park', 'farm'], 0xf4f0e6),
  beehive: C(1, 0.69, [0.96, 1.29, 0.97], 'Beehives', ['orchard'], ['orchard', 'farm', 'garden'], 0xf6d98a),
  apple_tree: C(2, 1.77, [3.28, 4.07, 2.98], 'Apple trees', ['orchard', 'hilltop'], ['tree'], 0x6fbf73),
  pine: C(2, 1.34, [2.52, 4.9, 2.56], 'Pines', ['orchard', 'hilltop'], ['tree'], 0x4fa37a),
  car_coral: C(2, 1.77, [1.75, 1.71, 3.24], 'Cars', ['market', 'fairground', 'hilltop'], ['car'], 0xf2776b),
  car_teal: C(2, 1.77, [1.75, 1.56, 3.24], 'Cars', ['market', 'harbour', 'fairground'], ['car'], 0x3fb9a9),
  stall_coral: C(2, 1.62, [2.6, 2.63, 1.91], 'Market stalls', ['market', 'orchard'], ['stall'], 0xef7d6b),
  stall_teal: C(2, 1.62, [2.6, 2.63, 1.91], 'Market stalls', ['market', 'fairground', 'harbour'], ['stall'], 0x49cdbd),
  lamp_post: C(2, 1.15, [2.26, 4.0, 0.64], 'Lamp posts', ['market', 'harbour', 'fairground', 'hilltop'], ['lamp'], 0x5d6b7a),
  rowing_boat: C(2, 1.66, [1.25, 0.68, 3.2], 'Rowing boats', ['harbour'], ['boat', 'sand'], 0x6fb8d9),
  shed: C(2, 1.93, [2.8, 2.89, 2.64], 'Sheds', ['orchard', 'hilltop', 'harbour'], ['yard'], 0xc98a6b),
  ticket_booth: C(2, 1.46, [2.0, 3.49, 2.1], 'Ticket booths', ['fairground', 'harbour'], ['stall'], 0xf29bb5),
  hay_wagon: C(2, 1.8, [1.76, 2.04, 3.21], 'Hay wagons', ['orchard'], ['yard'], 0xe9c46a),
  icecream_cart: C(2, 1.06, [2.1, 2.7, 2.0], 'Ice-cream carts', ['harbour', 'fairground', 'market'], ['plaza', 'fair', 'dock'], 0xf7c6d9),
  van: C(3, 2.57, [2.21, 3.7, 4.76], 'Vans', ['market', 'harbour', 'fairground'], ['car'], 0xf4f0e6),
  kiosk: C(3, 2.31, [4.25, 4.94, 4.25], 'Kiosks', ['market', 'fairground', 'harbour'], ['kiosk'], 0xf6c453),
  fountain: C(3, 2.76, [5.5, 3.08, 5.5], 'Fountains', ['market', 'hilltop'], ['centre'], 0xb9c7d3),
  cottage_a: C(3, 3.77, [5.6, 5.05, 5.03], 'Cottages', ['orchard', 'hilltop', 'market'], ['building'], 0xf3d9b1),
  cottage_b: C(3, 3.84, [5.7, 5.25, 5.12], 'Cottages', ['harbour', 'hilltop', 'orchard'], ['building'], 0xf6e2c6),
  fishing_boat: C(3, 3.3, [2.78, 4.7, 6.4], 'Fishing boats', ['harbour'], ['boat'], 0xe66b5b),
  carousel: C(3, 3.41, [6.8, 5.42, 6.8], 'Carousels', ['fairground'], ['ride'], 0xf29bb5),
  greenhouse: C(3, 3.16, [5.0, 3.22, 3.84], 'Greenhouses', ['orchard', 'hilltop'], ['centre'], 0xbfe6e0),
  water_tower: C(3, 2.83, [4.03, 9.3, 4.05], 'Water towers', ['orchard', 'hilltop', 'harbour'], ['centre'], 0xc9a27a),
  bandstand: C(3, 3.46, [6.1, 6.1, 6.42], 'Bandstands', ['fairground', 'hilltop', 'market'], ['centre'], 0xf4f0e6),
  townhouse_a: C(4, 4.9, [6.7, 11.55, 7.15], 'Town houses', ['market', 'hilltop'], ['building'], 0xf1b6a0),
  townhouse_b: C(4, 4.65, [5.8, 12.62, 7.29], 'Town houses', ['market', 'hilltop', 'harbour'], ['building'], 0xa9d6e5),
  windmill: C(4, 5.67, [10.02, 13.91, 5.88], 'Windmills', ['orchard', 'hilltop'], ['mill'], 0xf6ecd9),
  clock_tower: C(4, 4.35, [6.2, 18.3, 6.2], 'Clock towers', ['market', 'hilltop'], ['tower'], 0xd9b38c, 15),
  ferris_wheel: C(4, 7.01, [13.2, 13.8, 4.8], 'Ferris wheels', ['fairground'], ['wheel'], 0xf27d8e),
  lighthouse: C(4, 4.5, [8.8, 17.2, 8.48], 'Lighthouses', ['harbour'], ['light'], 0xfaf3ea),
  ship: C(4, 8.31, [4.6, 8.5, 16.4], 'Ships', ['harbour'], ['boat'], 0x4f7fb0),
  big_top: C(4, 8.48, [15.21, 10.8, 16.63], 'Big tops', ['fairground'], ['wheel'], 0xf2776b),
  hall: C(4, 8.81, [8.85, 19.3, 17.42], 'Halls', ['hilltop', 'market'], ['tower'], 0xe6c9a8),
};

// Placement tags for a model name the table above does not know (the MODEL agent may add things).
function guessTags(name, tier) {
  const n = name.toLowerCase(), has = (...w) => w.some(s => n.includes(s));
  if (has('boat', 'ship', 'yacht', 'ferry', 'buoy')) return ['boat'];
  if (has('car', 'van', 'truck', 'bus', 'taxi')) return ['car'];
  if (has('tree', 'palm', 'pine')) return ['tree'];
  if (has('lamp')) return ['lamp'];
  if (has('clock') && tier < 3) return ['clock'];
  if (has('stall', 'stand')) return ['stall'];
  if (has('house', 'cottage', 'shop', 'hall', 'barn', 'inn')) return ['building'];
  if (has('tower')) return ['tower'];
  if (has('mill')) return ['mill'];
  if (has('wheel')) return ['wheel'];
  if (has('carousel', 'ride', 'tent')) return ['ride'];
  if (tier <= 1) return ['pave', 'garden', 'plaza', 'crumb'];
  if (tier === 2) return ['yard'];
  return ['building'];
}
const DKEY = { market: 'market', orchard: 'orchard', harbour: 'harbour', harbor: 'harbour', fair: 'fairground', fairground: 'fairground', hilltop: 'hilltop', hill: 'hilltop' };
const num = (v, d) => (typeof v === 'number' && isFinite(v) && v > 0 ? v : d);

// The working catalogue: the built-in table, with every readable entry of models.json laid over it.
// A name present in models.json has `file` set; the rest are drawn as boxes.
export function makeCatalog(json) {
  const cat = {};
  for (const k in BUILTIN) cat[k] = { name: k, file: null, ...BUILTIN[k], size: BUILTIN[k].size.slice() };
  const models = json && typeof json === 'object' && json.models && typeof json.models === 'object' ? json.models : {};
  for (const k in models) {
    const m = models[k]; if (!m || typeof m !== 'object') continue;
    const b = cat[k] || null;
    const tier = Number.isInteger(m.tier) && m.tier >= 0 && m.tier <= 4 ? m.tier : (b ? b.tier : 1);
    const size = Array.isArray(m.size) && m.size.length === 3 ? m.size.map((v, i) => num(v, b ? b.size[i] : 1)) : (b ? b.size : [1, 1, 1]);
    let districts = Array.isArray(m.districts) ? m.districts.map(d => DKEY[String(d).toLowerCase()]).filter(Boolean) : [];
    if (!districts.length) districts = b ? b.districts : ALL;
    cat[k] = {
      name: k, file: typeof m.file === 'string' ? m.file : null, tier, size,
      fit: num(m.fit, b ? b.fit : Math.hypot(size[0], size[2]) / 2),
      kind: typeof m.kind === 'string' && m.kind ? m.kind : (b ? b.kind : k.replace(/_/g, ' ')),
      districts, tags: b ? b.tags : guessTags(k, tier), color: b ? b.color : 0xd8c7b0,
      clock: typeof m.clock === 'number' && m.clock > 0 ? m.clock : 0,
    };
  }
  return cat;
}

// Sizes: the Nibble's radius by size level, and the points a level takes.
export const MAX_LEVEL = 17;
export const radiusOf = lvl => 0.6 * Math.pow(1.2, lvl);
export const needOf = lvl => Math.round(46 * radiusOf(lvl) * radiusOf(lvl));
export const pointsOf = fit => Math.max(1, Math.round(10 * fit * fit));
export const FIT = 0.92;                       // an object fits when its fit is below FIT x the hole radius
export const TIER_MAX = [0.5, 1, 2, 4, 10];    // upper fit of each tier
export const TIER_FROM = [0.2, 0.65, 1.3, 2.6, 4.3];   // the size meter lights a tier when things of about this fit go in
export const tierOf = r => { let on = 0; for (let k = 0; k < 5; k++) if (FIT * r > TIER_FROM[k]) on = k; return on; };
export const TIER_NAMES = ['Tiny things', 'Street things', 'Trees and cars', 'Vans and cottages', 'Landmarks'];

export const PLAYER_COLOR = 0x2fb9a9;
export const RIVALS = [
  { name: 'Pip', color: 0xf2776b, speed: .84, bold: .35 },
  { name: 'Dot', color: 0xf4b93e, speed: .76, bold: .6 },
  { name: 'Rolo', color: 0x9a7fe0, speed: .72, bold: .9 },
  { name: 'Mabel', color: 0xf08db8, speed: .8, bold: .5 },
  { name: 'Fig', color: 0x8cc152, speed: .74, bold: .7 },
  { name: 'Otis', color: 0xf28a3c, speed: .82, bold: .45 },
];

// Districts. `blocks` are the weights of the block kinds the town generator fills a street block with;
// `gap` is the range of block widths in 2 m cells; the colours are the ground palette.
export const DISTRICTS = [
  { key: 'market', name: 'Market Square', blurb: 'Stalls, crates and a fountain', need: 0, gap: [9, 12],
    blocks: { houses: 5, park: 2, plaza: 2, lot: 1.5 }, centre: 'plaza',
    pal: { grass: 0xb5dc8f, grass2: 0xa9d584, road: 0x8f8a99, pave: 0xf3e6cf, plaza: 0xf0cfa6, sea: 0x7fd6d4, accent: 0xef7d6b } },
  { key: 'orchard', name: 'Orchard Lane', blurb: 'Rows of trees and pumpkin patches', need: 8, gap: [10, 14],
    blocks: { orchard: 5, houses: 2.5, park: 2, farm: 1.2 }, centre: 'farm',
    pal: { grass: 0xbfe08a, grass2: 0xb0d67c, road: 0xb9a48c, pave: 0xf1e3c4, plaza: 0xe9cfa0, sea: 0x86d8cf, accent: 0x8cc152 } },
  { key: 'harbour', name: 'The Harbour', blurb: 'Piers, boats and a lighthouse', need: 18, gap: [9, 13],
    blocks: { houses: 4, plaza: 2.5, park: 1.5, lot: 2 }, centre: 'plaza',
    pal: { grass: 0xb3dc9c, grass2: 0xa6d391, road: 0x8b90a3, pave: 0xf2e8d5, plaza: 0xeed5b0, sea: 0x6fcbdc, accent: 0x4f9fd6 } },
  { key: 'fairground', name: 'The Fairground', blurb: 'Rides, kiosks and a big wheel', need: 30, gap: [10, 14],
    blocks: { houses: 3, park: 2, plaza: 2, lot: 2, fair: 2 }, centre: 'fair',
    pal: { grass: 0xb9de95, grass2: 0xadd689, road: 0x948da3, pave: 0xf6e4d3, plaza: 0xf3cdb0, sea: 0x84d4d9, accent: 0xf29bb5 } },
  { key: 'hilltop', name: 'Hilltop', blurb: 'The clock tower and the windmills', need: 42, gap: [10, 14],
    blocks: { houses: 4.5, park: 2.5, orchard: 1.2, farm: 1.2, plaza: 1.2, lot: 1 }, centre: 'tower',
    pal: { grass: 0xaedb9c, grass2: 0xa1d290, road: 0x9089a0, pave: 0xf1e6d6, plaza: 0xe9d2b6, sea: 0x80cfe0, accent: 0x9a7fe0 } },
];

// Levels. goal.type: 'size' (stars at these radii in metres), 'collect' (stars at these many things whose kind is goal.kind),
// 'clear' (stars at these percentages of the town swallowed), 'rivals' (three stars for finishing first, two for
// second, one for third; with rivals switched off the stars are at goal.solo scores).
// size = town width in 2 m cells; maxTier = biggest tier placed; rivals = how many CPU Nibbles.
const L = (name, goal, time, size, maxTier, rivals, seed, extra) => ({ name, goal, time, size, maxTier, rivals, seed, ...(extra || {}) });
const RAW = [
  // Market Square
  L('First Bites', { type: 'size', stars: [1.1, 1.8, 2.6] }, 90, 40, 2, 0, 1101),
  L('Crate Day', { type: 'collect', kind: 'Apple crates', stars: [8, 14, 20] }, 90, 42, 2, 1, 1202, { boost: { apple_crate: 40 } }),
  L('Tidy Square', { type: 'clear', stars: [25, 40, 60] }, 100, 34, 2, 0, 1303),
  L('Market Rush', { type: 'rivals', solo: [550, 2000, 4500] }, 100, 46, 3, 3, 1404),
  L('Fountain Feast', { type: 'size', stars: [1.7, 3.1, 4.0] }, 120, 48, 4, 2, 1505),
  // Orchard Lane
  L('Windfall', { type: 'size', stars: [1.8, 3.0, 4.4] }, 100, 46, 3, 1, 2101),
  L('Pumpkin Patch', { type: 'collect', kind: 'Pumpkins', stars: [16, 28, 40] }, 100, 48, 3, 2, 2202),
  L('Harvest Home', { type: 'clear', stars: [20, 35, 55] }, 110, 36, 2, 0, 2303),
  L('Orchard Scramble', { type: 'rivals', solo: [700, 3500, 8000] }, 110, 50, 3, 4, 2404),
  L('The Old Mill', { type: 'size', stars: [1.8, 3.3, 5.3] }, 130, 52, 4, 2, 2505),
  // The Harbour
  L('Low Tide', { type: 'size', stars: [2.1, 3.2, 5.1] }, 110, 50, 3, 2, 3101),
  L('Barrel Roll', { type: 'collect', kind: 'Barrels', stars: [8, 14, 20] }, 110, 52, 3, 2, 3202, { boost: { barrel: 44 } }),
  L('Shipshape', { type: 'clear', stars: [20, 35, 62] }, 120, 38, 2, 0, 3303),
  L('Regatta', { type: 'rivals', solo: [2000, 6000, 11500] }, 120, 54, 4, 4, 3404),
  L('Lights Out', { type: 'size', stars: [2.2, 3.9, 5.5] }, 140, 56, 4, 3, 3505),
  // The Fairground
  L('Opening Day', { type: 'size', stars: [1.9, 3.2, 5.1] }, 120, 54, 4, 2, 4101),
  L('Traffic Jam', { type: 'collect', kind: 'Cars', stars: [8, 14, 20] }, 110, 54, 3, 2, 4202, { boost: { car_coral: 22, car_teal: 22 } }),
  L('Sweep the Midway', { type: 'clear', stars: [22, 44, 68] }, 130, 40, 3, 0, 4303),
  L('Fair Fight', { type: 'rivals', solo: [1700, 6800, 13000] }, 130, 58, 4, 5, 4404),
  L('The Big Wheel', { type: 'size', stars: [2.2, 4.6, 6.8] }, 150, 70, 4, 3, 4505),
  // Hilltop
  L('Up the Hill', { type: 'size', stars: [1.8, 3.7, 4.9] }, 130, 58, 4, 3, 5101),
  L('Tree Line', { type: 'collect', kind: 'Pines', stars: [15, 26, 36] }, 120, 58, 4, 3, 5202, { boost: { pine: 70 } }),
  L('Clean Sweep', { type: 'clear', stars: [20, 43, 66] }, 140, 44, 3, 0, 5303),
  L('King of the Hill', { type: 'rivals', solo: [900, 4200, 13800] }, 140, 62, 4, 5, 5404),
  L('Swallow the Town', { type: 'size', stars: [3, 5.5, 8] }, 150, 78, 4, 4, 5505),
];
export const LEVELS = RAW.map((l, i) => ({ ...l, index: i, district: DISTRICTS[Math.floor(i / 5)].key, d: Math.floor(i / 5) }));
