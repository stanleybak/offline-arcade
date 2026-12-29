// Nibbleton: the simulation. The town generator, the Nibbles, the fall of swallowed things, the rivals and the goals.
// Nothing here draws or touches the DOM, so the same code runs the game, the tests and the count of a round.
import { DISTRICTS, RIVALS, PLAYER_COLOR, MAX_LEVEL, FIT, radiusOf, needOf, pointsOf } from './levels.js';
// How the rivals are held back: a smaller burrow at every size level, a slower climb, and a late start.
const RIVAL_SIZE = .97, RIVAL_GROW = .8, RIVAL_WAIT = 2;

export const CELL = 2;
export const GR = { GRASS: 0, ROAD: 1, PAVE: 2, PLAZA: 3, WATER: 4, SAND: 5, DOCK: 6, FAIR: 7, PATH: 8, LOT: 9, SOIL: 10 };
const GCELL = 4;            // spatial grid cell, metres
const TAU = Math.PI * 2;

export function makeRng(seed) {
  let a = (seed >>> 0) || 1;
  return function () {
    a |= 0; a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;

/* ------------------------------------------------------------------ the town ------------------------------------ */

// Builds one level's town from its seed: a grid of ground cells and a list of things standing on it.
export function buildTown(lv, cat) {
  const R = makeRng(lv.seed), ri = (a, b) => a + Math.floor(R() * (b - a + 1)), rf = (a, b) => a + R() * (b - a);
  const D = DISTRICTS[lv.d], dk = D.key, n = lv.size, half = n * CELL / 2;
  const cells = new Uint8Array(n * n);
  const at = (i, j) => (i < 0 || j < 0 || i >= n || j >= n) ? -1 : cells[i + j * n];
  const set = (i, j, t) => { if (i >= 0 && j >= 0 && i < n && j < n) cells[i + j * n] = t; };
  const wx = i => (i + .5) * CELL - half, wz = j => (j + .5) * CELL - half;
  const B = 2;
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) if (i < B || j < B || i >= n - B || j >= n - B) set(i, j, GR.SAND);

  // The Harbour keeps its southern third as water, with a boardwalk along it.
  let waterRow = n;
  if (dk === 'harbour') {
    waterRow = Math.floor(n * .64);
    for (let j = waterRow; j < n; j++) for (let i = 0; i < n; i++) set(i, j, GR.WATER);
    for (let j = waterRow - 2; j < waterRow; j++) for (let i = B; i < n - B; i++) set(i, j, GR.DOCK);
  }
  const zEnd = dk === 'harbour' ? waterRow - 2 : n - B;     // first row that is not town

  // Streets: three cells wide, on a jittered grid.
  const lines = (lo, hi) => {
    const out = []; let p = lo + ri(3, 5);
    while (p + 3 <= hi - 4) { out.push(p); p += 3 + 2 + ri(D.gap[0], D.gap[1]); }
    return out;
  };
  const xs = lines(B, n - B), zs = lines(B, zEnd);
  for (const p of xs) for (let j = B; j < zEnd; j++) for (let k = 0; k < 3; k++) set(p + k, j, GR.ROAD);
  for (const p of zs) for (let i = B; i < n - B; i++) for (let k = 0; k < 3; k++) set(i, p + k, GR.ROAD);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    if (at(i, j) !== GR.GRASS) continue;
    let near = false;
    for (let b = -1; b <= 1 && !near; b++) for (let a = -1; a <= 1; a++) if (at(i + a, j + b) === GR.ROAD) { near = true; break; }
    if (near) set(i, j, GR.PAVE);
  }

  // Road markings for the renderer: dashes along each street, a zebra crossing before each junction.
  const marks = [];
  for (const p of xs) for (let j = B + 1; j < zEnd - 1; j++) {
    if (zs.some(q => j >= q - 1 && j <= q + 3)) continue;
    if (j % 2 === 0) marks.push([wx(p + 1), wz(j), .22, 1.1]);
  }
  for (const p of zs) for (let i = B + 1; i < n - B - 1; i++) {
    if (xs.some(q => i >= q - 1 && i <= q + 3)) continue;
    if (i % 2 === 0) marks.push([wx(i), wz(p + 1), 1.1, .22]);
  }
  for (const p of xs) for (const q of zs) for (const s of [-1, 3]) {
    for (let k = 0; k < 5; k++) {
      marks.push([wx(p) - .6 + k * 1.3, wz(q + s), .6, 1.5]);
      marks.push([wx(p + s), wz(q) - .6 + k * 1.3, 1.5, .6]);
    }
  }

  // Things.
  const objs = [], occ = new Map(), OC = 6;
  const okey = (x, z) => Math.floor((x + half) / OC) + Math.floor((z + half) / OC) * 512;
  const free = (x, z, rad) => {
    if (Math.abs(x) > half - .6 || Math.abs(z) > half - .6) return false;
    const gx = Math.floor((x + half) / OC), gz = Math.floor((z + half) / OC), span = Math.ceil((rad + 10) / OC);
    for (let b = -span; b <= span; b++) for (let a = -span; a <= span; a++) {
      const list = occ.get(gx + a + (gz + b) * 512); if (!list) continue;
      for (const o of list) { const dx = o.x - x, dz = o.z - z, s = (o.m.fit + rad) * .82; if (dx * dx + dz * dz < s * s) return false; }
    }
    return true;
  };
  const names = Object.keys(cat).sort();
  const byTag = {};
  const pool = tag => {
    if (byTag[tag]) return byTag[tag];
    let l = names.filter(k => cat[k].tags.includes(tag) && cat[k].tier <= lv.maxTier);
    const local = l.filter(k => cat[k].districts.includes(dk));
    if (local.length) l = local;
    return (byTag[tag] = l);
  };
  const pick = tag => { const l = pool(tag); return l.length ? l[Math.floor(R() * l.length)] : null; };
  const put = (name, x, z, yaw, force) => {
    const m = name && cat[name]; if (!m || m.tier > lv.maxTier) return null;
    if (!force && !free(x, z, m.fit)) return null;
    const ci = Math.floor((x + half) / CELL), cj = Math.floor((z + half) / CELL);
    const o = { m, x, z, yaw: yaw || 0, sink: m.tags.includes('boat') && at(ci, cj) === GR.WATER ? Math.min(1.1, .12 + m.fit * .11) : 0 };   // boats are modelled keel-on-ground
    objs.push(o);
    const k = okey(x, z); let l = occ.get(k); if (!l) occ.set(k, l = []); l.push(o);
    return o;
  };
  const scatter = (b, tag, count, margin) => {
    for (let c = 0; c < count; c++) {
      const name = pick(tag); if (!name) return;
      const mg = (margin || 0) + cat[name].fit * .5;
      for (let tries = 0; tries < 6; tries++) {
        const x = rf(b.x0 + mg, b.x1 - mg), z = rf(b.z0 + mg, b.z1 - mg);
        if (b.x1 - b.x0 < mg * 2 || b.z1 - b.z0 < mg * 2) break;
        if (put(name, x, z, R() * TAU)) break;
      }
    }
  };
  const paint = (b, t) => { for (let j = b.j0; j <= b.j1; j++) for (let i = b.i0; i <= b.i1; i++) set(i, j, t); };

  // Street blocks: the rectangles between the streets, inside their pavements.
  const spans = (roads, lo, hi) => {
    const out = []; let a = lo;
    for (const p of roads) { if (p - 2 >= a) out.push([a, p - 2]); a = p + 4; }
    if (hi - 1 >= a) out.push([a, hi - 1]);
    return out;
  };
  const blocks = [];
  for (const [j0, j1] of spans(zs, B, zEnd)) for (const [i0, i1] of spans(xs, B, n - B)) {
    if (i1 - i0 < 1 || j1 - j0 < 1) continue;
    blocks.push({ i0, i1, j0, j1, x0: i0 * CELL - half, x1: (i1 + 1) * CELL - half, z0: j0 * CELL - half, z1: (j1 + 1) * CELL - half });
  }
  for (const b of blocks) { b.cx = (b.x0 + b.x1) / 2; b.cz = (b.z0 + b.z1) / 2; b.w = b.x1 - b.x0; b.d = b.z1 - b.z0; b.area = b.w * b.d; b.edge = b.i0 <= B || b.j0 <= B || b.i1 >= n - B - 1 || b.j1 >= zEnd - 1; }
  const czTown = ((B + zEnd) / 2) * CELL - half;
  const central = blocks.filter(b => b.w >= 12 && b.d >= 12).sort((a, b) => (Math.hypot(a.cx, a.cz - czTown) - a.area * .01) - (Math.hypot(b.cx, b.cz - czTown) - b.area * .01));
  if (central[0]) central[0].kind = D.centre;
  if (dk === 'fairground' && central[1]) central[1].kind = 'fair';
  if (dk === 'harbour') { const c = blocks.filter(b => !b.kind && b.edge && b.w >= 10 && b.d >= 10).sort((a, b) => b.cx + b.cz - a.cx - a.cz)[0]; if (c) c.kind = 'light'; }
  if (dk === 'hilltop') { const c = blocks.filter(b => !b.kind && b.w >= 12 && b.d >= 12).sort((a, b) => a.cx + a.cz - b.cx - b.cz)[0]; if (c) c.kind = 'farm'; }
  const kinds = Object.keys(D.blocks), wsum = kinds.reduce((s, k) => s + D.blocks[k], 0);
  for (const b of blocks) {
    if (b.kind) continue;
    if (b.w < 7 || b.d < 7) { b.kind = 'park'; continue; }
    let r = R() * wsum; b.kind = kinds[0];
    for (const k of kinds) { r -= D.blocks[k]; if (r <= 0) { b.kind = k; break; } }
    if ((b.kind === 'fair' || b.kind === 'lot') && (b.w < 10 || b.d < 10)) b.kind = 'park';
  }

  const centrepiece = (b, tags) => {
    for (const t of tags) { const name = pick(t); if (name && Math.min(b.w, b.d) > cat[name].fit * 2 + 1 && put(name, b.cx, b.cz, 0)) return true; }
    return false;
  };
  const ring = (b, tag, count, rad) => { for (let k = 0; k < count; k++) { const a = k / count * TAU + .4; put(pick(tag), b.cx + Math.cos(a) * rad, b.cz + Math.sin(a) * rad, -a + Math.PI / 2); } };
  const fill = {
    houses(b) {
      // Buildings along each side, their fronts to the street; a garden in the middle.
      const sides = [[0, 1, 0], [0, -1, Math.PI], [1, 0, Math.PI / 2], [-1, 0, -Math.PI / 2]];
      for (const [sx, sz, yaw] of sides) {
        const along = sx ? b.d : b.w; let p = rf(.5, 2);
        while (p < along - 3) {
          const name = pick('building') || pick('garden'); if (!name) break;
          const m = cat[name], w = m.size[0], dep = m.size[2];
          if (p + w > along) break;
          const t = p + w / 2, inset = dep / 2 + .5;
          const x = sx ? (sx > 0 ? b.x1 - inset : b.x0 + inset) : b.x0 + t;
          const z = sz ? (sz > 0 ? b.z1 - inset : b.z0 + inset) : b.z0 + t;
          put(name, x, z, yaw);
          p += w + rf(.8, 2.2);
        }
      }
      scatter(b, 'tree', Math.round(b.area / 110), 1); if (R() < .5) scatter(b, 'yard', 1, 1.5); scatter(b, 'garden', Math.round(b.area / 26), .5);
    },
    park(b) {
      const ci = Math.floor((b.i0 + b.i1) / 2), cj = Math.floor((b.j0 + b.j1) / 2);
      if (b.w >= 10 && b.d >= 10) { for (let i = b.i0; i <= b.i1; i++) set(i, cj, GR.PATH); for (let j = b.j0; j <= b.j1; j++) set(ci, j, GR.PATH); }
      if (R() < .6) centrepiece(b, ['centre']);
      scatter(b, 'tree', Math.round(b.area / 34), 1); scatter(b, 'park', Math.round(b.area / 16), .4); scatter(b, 'garden', Math.round(b.area / 40), .4);
      if (R() < .25) put(pick('clock'), b.cx + 3.4, b.cz + 3.4, 0);
    },
    orchard(b) {
      const tree = pool('tree')[0], step = 5.2;
      for (let z = b.z0 + 2; z <= b.z1 - 2; z += step) for (let x = b.x0 + 2; x <= b.x1 - 2; x += step) if (R() < .93) put(tree, x + rf(-.3, .3), z + rf(-.3, .3), R() * TAU);
      for (let j = b.j0; j <= b.j1; j++) for (let i = b.i0; i <= b.i1; i++) if ((i + j) % 2 === 0) set(i, j, GR.SOIL);
      scatter(b, 'yard', 1 + (R() < .5 ? 1 : 0), 1.5); scatter(b, 'orchard', Math.round(b.area / 9), .3); scatter(b, 'farm', Math.round(b.area / 60), .6);
    },
    plaza(b) {
      paint(b, GR.PLAZA);
      centrepiece(b, R() < .5 ? ['centre', 'kiosk'] : ['kiosk', 'centre']);
      // Two rows of stalls facing each other.
      for (const side of [-1, 1]) for (let x = b.x0 + 2.4; x <= b.x1 - 2.4; x += 3.6) if (R() < .8) put(pick('stall'), x, b.cz + side * Math.min(b.d / 2 - 2.2, 6.5), side > 0 ? Math.PI : 0);
      scatter(b, 'plaza', Math.round(b.area / 8), .4);
      if (R() < .6) put(pick('clock'), b.x0 + 1.2, b.z0 + 1.2, 0);
    },
    tower(b) {
      paint(b, GR.PLAZA);
      if (!centrepiece(b, ['tower', 'centre'])) centrepiece(b, ['kiosk']);
      ring(b, 'plaza', 10, Math.min(b.w, b.d) * .36); scatter(b, 'plaza', Math.round(b.area / 12), .4); scatter(b, 'stall', 3, 1);
      put(pick('clock'), b.x0 + 1.2, b.z1 - 1.2, 0);
    },
    fair(b) {
      paint(b, GR.FAIR);
      const big = b.w >= 20 && b.d >= 14;
      if (!(big && centrepiece(b, ['wheel']))) centrepiece(b, ['ride', 'kiosk']);
      for (const [fx, fz] of [[.2, .22], [.8, .22], [.2, .8], [.8, .8]]) put(pick(R() < .4 ? 'ride' : 'kiosk'), b.x0 + b.w * fx, b.z0 + b.d * fz, R() < .5 ? 0 : Math.PI / 2);
      scatter(b, 'stall', Math.round(b.area / 90), 1); scatter(b, 'fair', Math.round(b.area / 7), .4);
      put(pick('clock'), b.cx, b.z1 - 1.2, 0);
    },
    lot(b) {
      paint(b, GR.LOT);
      for (let z = b.z0 + 2.6; z <= b.z1 - 2.6; z += 7.4) for (let x = b.x0 + 1.8; x <= b.x1 - 1.8; x += 2.9) if (R() < .62) put(pick('car'), x, z, R() < .5 ? 0 : Math.PI);
      scatter(b, 'lot', Math.round(b.area / 18), .4);
    },
    farm(b) {
      if (!centrepiece(b, ['mill'])) centrepiece(b, ['centre', 'building']);
      for (let j = b.j0; j <= b.j1; j++) for (let i = b.i0; i <= b.i1; i++) if (j % 2 === 0) set(i, j, GR.SOIL);
      scatter(b, 'yard', 3, 1.5); scatter(b, 'farm', Math.round(b.area / 9), .4); scatter(b, 'tree', Math.round(b.area / 80), 1); scatter(b, 'garden', Math.round(b.area / 40), .5);
    },
    light(b) {
      if (!centrepiece(b, ['light'])) centrepiece(b, ['centre', 'kiosk']);
      scatter(b, 'park', Math.round(b.area / 14), .4); scatter(b, 'garden', Math.round(b.area / 24), .5); scatter(b, 'dock', Math.round(b.area / 30), .4);
    },
  };
  for (const b of blocks) (fill[b.kind] || fill.park)(b);

  // The Harbour: piers, boats and ducks.
  if (dk === 'harbour') {
    const z0 = waterRow * CELL - half;
    for (let p = B + ri(4, 7); p < n - B - 4; p += ri(9, 13)) {
      const len = ri(5, Math.max(5, Math.min(10, n - waterRow - 5)));
      for (let j = waterRow; j < waterRow + len; j++) { set(p, j, GR.DOCK); set(p + 1, j, GR.DOCK); }
      const px = (p + 1) * CELL - half;
      for (let k = 0; k < len - 1; k += 2) for (const s of [-1, 1]) if (R() < .75) put(pick('boat'), px + s * rf(3.4, 4.2), z0 + 2.5 + k * CELL + rf(-.5, .5), R() < .5 ? 0 : Math.PI);
      for (let k = 0; k < len; k++) if (R() < .5) put(pick('dock'), px + rf(-.9, .9), z0 + 1 + k * CELL, R() * TAU);
    }
    const sea = { x0: -half + 3, x1: half - 3, z0: z0 + 3, z1: half - 3 };
    const boats = pool('boat').slice().sort((a, b) => cat[b].fit - cat[a].fit);
    if (boats.length) { for (let k = 0; k < 2; k++) put(boats[0], rf(sea.x0 + 8, sea.x1 - 8), rf(sea.z0 + (sea.z1 - sea.z0) * .5, sea.z1 - 6), rf(-.3, .3) + Math.PI / 2); }
    scatter(sea, 'boat', Math.round(n * .5), 1); scatter(sea, 'water', Math.round(n * .9), .3);
    for (let i = B + 1; i < n - B - 1; i++) if (R() < .3) put(pick('dock'), wx(i) + rf(-.6, .6), wz(waterRow - 1) + rf(-1.4, .6), R() * TAU);
  }

  // Street furniture on the pavements, parked cars on the streets, small things on the beach.
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const t = at(i, j), x = wx(i), z = wz(j), r = R();
    if (t === GR.PAVE) {
      if ((i * 3 + j * 5) % 11 === 0) put(pick('lamp'), x + rf(-.4, .4), z + rf(-.4, .4), R() * TAU);
      else if (r < .2) put(pick('pave'), x + rf(-.55, .55), z + rf(-.55, .55), Math.floor(R() * 4) * Math.PI / 2);
      else if (r < .205) put(pick('clock'), x, z, 0);
      else if (r < .3) put(pick('crumb'), x + rf(-.6, .6), z + rf(-.6, .6), R() * TAU);
    } else if (t === GR.SAND && r < .1) put(pick('sand'), x + rf(-.6, .6), z + rf(-.6, .6), R() * TAU);
    else if ((t === GR.PLAZA || t === GR.DOCK || t === GR.FAIR) && r < .05) put(pick('crumb'), x + rf(-.6, .6), z + rf(-.6, .6), R() * TAU);
  }
  const junction = (v, roads) => roads.some(q => v >= q - 2 && v <= q + 4);
  for (const p of xs) for (let j = B + 2; j < zEnd - 2; j++) {
    if (junction(j, zs)) continue;
    for (const s of [0, 2]) { const r = R(); if (r < .11) put(pick('car'), wx(p + s) + (s ? .25 : -.25), wz(j), s ? 0 : Math.PI); else if (r < .14) put(pick('roadside'), wx(p + s) + (s ? .6 : -.6), wz(j) + rf(-.5, .5), 0); }
  }
  for (const p of zs) for (let i = B + 2; i < n - B - 2; i++) {
    if (junction(i, xs)) continue;
    for (const s of [0, 2]) { const r = R(); if (r < .11) put(pick('car'), wx(i), wz(p + s) + (s ? .25 : -.25), s ? -Math.PI / 2 : Math.PI / 2); else if (r < .14) put(pick('roadside'), wx(i) + rf(-.5, .5), wz(p + s) + (s ? .6 : -.6), 0); }
  }

  // The start: the open pavement or square cell nearest the middle, with a few small things round it.
  const openCell = (i, j) => { const t = at(i, j); return t === GR.PAVE || t === GR.PLAZA || t === GR.FAIR || t === GR.DOCK || t === GR.PATH; };
  const cellsOpen = [];
  for (let j = B + 1; j < n - B - 1; j++) for (let i = B + 1; i < n - B - 1; i++) if (openCell(i, j)) cellsOpen.push([wx(i), wz(j)]);
  let spawn = { x: 0, z: czTown }, bd = 1e9;
  for (const [x, z] of cellsOpen) { const d = Math.hypot(x, z - czTown); if (d < bd && free(x, z, 2.2)) { bd = d; spawn = { x, z }; } }
  for (let k = 0, placed = 0; k < 80 && placed < 16; k++) {
    const a = R() * TAU, d = rf(1.2, 7.5);
    if (put(pick('crumb'), spawn.x + Math.cos(a) * d, spawn.z + Math.sin(a) * d, R() * TAU)) placed++;
  }

  // A level may ask for more of one thing (the "swallow N of a thing" levels).
  if (lv.boost) for (const name of Object.keys(lv.boost)) {
    const m = cat[name]; if (!m) continue;
    let have = objs.reduce((s, o) => s + (o.m === m ? 1 : 0), 0);
    const want = lv.boost[name], tags = m.tags;
    const okCell = t => (tags.includes('boat') || tags.includes('water')) ? t === GR.WATER
      : tags.includes('car') ? (t === GR.ROAD || t === GR.LOT)
      : m.tier >= 2 ? (t === GR.GRASS || t === GR.SOIL) : (t !== GR.WATER && t !== GR.ROAD);
    for (let k = 0; k < 4000 && have < want; k++) {
      const i = ri(B, n - B - 1), j = ri(B, n - B - 1);
      if (okCell(at(i, j)) && put(name, wx(i) + rf(-.7, .7), wz(j) + rf(-.7, .7), R() * TAU)) have++;
    }
  }

  // Rival starts: open cells spread round the town, away from the player's start.
  const rivalSpawns = [];
  for (let k = 0; k < 12; k++) {
    const a = k / 12 * TAU + .3; let best = null, bs = 1e9;
    const tx = Math.cos(a) * half * .62, tz = czTown + Math.sin(a) * (zEnd * CELL / 2) * .62;
    for (const [x, z] of cellsOpen) { const d = Math.hypot(x - tx, z - tz); if (d < bs) { bs = d; best = { x, z }; } }
    if (best && Math.hypot(best.x - spawn.x, best.z - spawn.z) > 12) rivalSpawns.push(best);
  }
  if (!rivalSpawns.length) rivalSpawns.push({ x: -spawn.x || 8, z: -spawn.z || 8 });
  return { n, half, cells, objs, spawn, rivalSpawns, marks, district: D };
}

/* ------------------------------------------------------------------ a round ------------------------------------- */

export class Game {
  // opts: { rivals: bool, onEvent }.  cat: the catalogue from makeCatalog().
  constructor(lv, cat, opts) {
    opts = opts || {};
    this.lv = lv; this.cat = cat;
    this.town = buildTown(lv, cat);
    this.half = this.town.half;
    this.R = makeRng(lv.seed * 7 + 13 + (opts.salt || 0));     // salt: other dice for the rivals, same town (tests)
    this.time = lv.time; this.elapsed = 0; this.over = false; this.early = false;
    this.ev = [];
    this.solo = !opts.rivals || !lv.rivals;
    this.gn = Math.ceil(this.half * 2 / GCELL) + 1;
    this.grid = []; for (let i = 0; i < this.gn * this.gn; i++) this.grid.push([]);
    this.maxFit = 0;
    this.objs = this.town.objs.map((o, id) => {
      const m = o.m;
      const q = { id, m, x: o.x, z: o.z, yaw: o.yaw, sink: o.sink, st: 0, fit: m.fit, h: m.size[1], pts: pointsOf(m.fit),
        px: o.x, py: 0, pz: o.z, tilt: 0, ux: 1, uz: 0, w: 0, vy: 0, spin: 0, sc: 1, dark: 1, own: null, t: 0, done: false,
        lean: 0, leanT: 0, wob: 0, wobOn: false, wobT: 0, cue: 0, dis: false };
      if (m.fit > this.maxFit) this.maxFit = m.fit;
      this.grid[this.gkey(o.x, o.z)].push(q);
      return q;
    });
    this.total = this.objs.length; this.left = this.total;
    this.falling = []; this.disturbed = [];
    this.kindTotal = {}; for (const o of this.objs) this.kindTotal[o.m.name] = (this.kindTotal[o.m.name] || 0) + 1;
    this.holes = [];
    const sp = this.town.spawn;
    this.player = this.addHole('You', PLAYER_COLOR, sp.x, sp.z, false, null);
    if (!this.solo) {
      const order = RIVALS.map((r, i) => i).sort((a, b) => ((a * 7 + lv.seed) % 6) - ((b * 7 + lv.seed) % 6));
      for (let k = 0; k < Math.min(lv.rivals, RIVALS.length); k++) {
        const rv = RIVALS[order[k]], s = this.town.rivalSpawns[Math.floor((k + .5) * this.town.rivalSpawns.length / lv.rivals) % this.town.rivalSpawns.length];
        this.addHole(rv.name, rv.color, s.x, s.z, true, rv);
      }
    }
    this.bumpCool = 0;
  }
  gkey(x, z) {
    const gx = clamp(Math.floor((x + this.half) / GCELL), 0, this.gn - 1), gz = clamp(Math.floor((z + this.half) / GCELL), 0, this.gn - 1);
    return gx + gz * this.gn;
  }
  addHole(name, color, x, z, cpu, pers) {
    const h = { id: this.holes.length, name, color, cpu, pers: pers || { speed: 1, bold: 1 }, x, z, vx: 0, vz: 0, ix: 0, iz: 0,
      k: cpu ? RIVAL_SIZE : 1, lvl: 0, pts: 0, r: radiusOf(0) * (cpu ? RIVAL_SIZE : 1), rT: radiusOf(0) * (cpu ? RIVAL_SIZE : 1), score: 0, eatenN: 0, eaten: {}, order: [], alive: true, dead: 0, safe: 0, gone: 0,
      combo: 0, comboT: 0, pop: 0, squash: 0, wobCool: 0, ai: { t: this.R() * .3, tx: x, tz: z, obj: null, wander: 0, chase: 0, prey: null, wait: cpu ? RIVAL_WAIT + this.holes.length * .5 : 0 } };
    this.holes.push(h); return h;
  }
  emit(t, d) { d = d || {}; d.t = t; this.ev.push(d); }
  speedOf(h) { return (4 + 1.3 * h.r) * h.pers.speed; }
  targetRadius(h) { return h.k * (h.lvl >= MAX_LEVEL ? radiusOf(h.lvl) : radiusOf(h.lvl) + (radiusOf(h.lvl + 1) - radiusOf(h.lvl)) * .4 * Math.min(1, h.pts / needOf(h.lvl))); }

  // One step. input: { x, z } the player's wanted direction, length up to 1.
  step(dt, input) {
    if (this.over) { this.stepFalling(dt); this.stepDisturbed(dt); return; }
    this.elapsed += dt; this.time -= dt;
    const P = this.player;
    P.ix = input ? input.x : 0; P.iz = input ? input.z : 0;
    for (const o of this.disturbed) { o.leanT = 0; o.wobOn = false; }
    for (const h of this.holes) {
      if (!h.alive) {
        h.gone = Math.min(1, h.gone + dt * 3);
        h.dead -= dt; if (h.dead <= 0) this.respawn(h);
        continue;
      }
      if (h.cpu) this.think(h, dt);
      const sp = this.speedOf(h), k = Math.min(1, dt * 9);
      h.vx += (h.ix * sp - h.vx) * k; h.vz += (h.iz * sp - h.vz) * k;
      h.x += h.vx * dt; h.z += h.vz * dt;
      const lim = this.half - Math.min(h.r, 3) * .5 - .5;
      if (h.x < -lim) { h.x = -lim; h.vx = 0; } else if (h.x > lim) { h.x = lim; h.vx = 0; }
      if (h.z < -lim) { h.z = -lim; h.vz = 0; } else if (h.z > lim) { h.z = lim; h.vz = 0; }
      h.rT = this.targetRadius(h);
      h.r += (h.rT - h.r) * Math.min(1, dt * 7);
      if (h.comboT > 0) { h.comboT -= dt; if (h.comboT <= 0) h.combo = 0; }
      if (h.pop > 0) h.pop = Math.max(0, h.pop - dt * 2.4);
      if (h.squash > 0) h.squash = Math.max(0, h.squash - dt * 4);
      if (h.safe > 0) h.safe -= dt;
      if (h.wobCool > 0) h.wobCool -= dt;
      this.touch(h, dt);
    }
    this.meet(dt);
    this.stepFalling(dt);
    this.stepDisturbed(dt);
    if (this.left === 0 && !this.falling.length) { this.over = true; this.early = true; this.emit('end'); }      // nothing left to swallow
    else if (this.time <= 0) { this.time = 0; this.over = true; this.emit('end'); }
  }

  // A hole against the resting things near it: swallow, lean on the rim, or wobble when too big.
  touch(h, dt) {
    const r = h.r, reach = r + this.maxFit, gn = this.gn;
    const gx0 = clamp(Math.floor((h.x - reach + this.half) / GCELL), 0, gn - 1), gx1 = clamp(Math.floor((h.x + reach + this.half) / GCELL), 0, gn - 1);
    const gz0 = clamp(Math.floor((h.z - reach + this.half) / GCELL), 0, gn - 1), gz1 = clamp(Math.floor((h.z + reach + this.half) / GCELL), 0, gn - 1);
    for (let gz = gz0; gz <= gz1; gz++) for (let gx = gx0; gx <= gx1; gx++) {
      const cell = this.grid[gx + gz * gn];
      for (let i = cell.length - 1; i >= 0; i--) {
        const o = cell[i], dx = h.x - o.x, dz = h.z - o.z, rr = r + o.fit, d2 = dx * dx + dz * dz;
        if (d2 > rr * rr) continue;
        const d = Math.sqrt(d2);
        if (o.fit < FIT * r) {
          if (d < r) { cell[i] = cell[cell.length - 1]; cell.pop(); this.drop(o, h, dx, dz, d); }
          else { const a = clamp((rr - d) / o.fit, 0, 1); if (a > o.leanT) { o.leanT = a; o.ux = dx / d; o.uz = dz / d; } this.disturb(o); }
        } else if (o.fit < 1.9 * r && d < r * .85 + o.fit * .35) {
          o.wobOn = true; if (d > .01 && o.wob < .05) { o.ux = dx / d; o.uz = dz / d; }
          o.wob = Math.min(1, o.wob + dt * 5); this.disturb(o);
          if (h.wobCool <= 0) { h.wobCool = .45; this.emit('wobble', { hole: h, obj: o }); }
          if (h === this.player && o.cue <= 0) { o.cue = 1.6; this.emit('toobig', { obj: o }); }
        }
      }
    }
  }
  disturb(o) { if (!o.dis) { o.dis = true; this.disturbed.push(o); } }
  stepDisturbed(dt) {
    const l = this.disturbed;
    for (let i = l.length - 1; i >= 0; i--) {
      const o = l[i];
      if (o.st !== 0) { o.dis = false; l[i] = l[l.length - 1]; l.pop(); continue; }
      o.lean += (o.leanT - o.lean) * Math.min(1, dt * 12);
      if (!o.wobOn) o.wob = Math.max(0, o.wob - dt * 1.6);
      o.wobT += dt; if (o.cue > 0) o.cue -= dt;
      o.tilt = o.lean * .32 + o.wob * .13 * Math.sin(o.wobT * 17) * (o.h > 2.2 * o.fit ? .6 : 1);
      if (o.lean < .004 && o.wob <= 0 && o.cue <= 0) { o.tilt = 0; o.lean = 0; o.dis = false; l[i] = l[l.length - 1]; l.pop(); }
    }
  }
  // The thing has lost its footing: from here it belongs to the hole and falls.
  drop(o, h, dx, dz, d) {
    o.st = 2; o.own = h; o.t = 0; o.vy = 0; o.py = -o.sink; o.px = o.x; o.pz = o.z; o.done = false;
    if (d > .02) { o.ux = dx / d; o.uz = dz / d; } else if (o.lean < .01) { const a = this.R() * TAU; o.ux = Math.cos(a); o.uz = Math.sin(a); }
    o.w = 1.2 + this.R() * 1.6; o.spin = (this.R() - .5) * 5;
    this.falling.push(o); this.left--;
  }
  stepFalling(dt) {
    const l = this.falling;
    for (let i = l.length - 1; i >= 0; i--) {
      const o = l[i], h = o.own;
      o.t += dt;
      const hx = h ? h.x : o.px, hz = h ? h.z : o.pz, hr = h ? h.r : o.fit * 1.2;
      // Slide to the middle; a tall thing topples as it goes, a low one tips over the rim.
      const tall = o.h > 2.2 * o.fit, k = Math.min(1, dt * (tall ? 4.5 : 7));
      o.px += (hx - o.px) * k; o.pz += (hz - o.pz) * k;
      const off = Math.hypot(hx - o.px, hz - o.pz), room = Math.max(0, hr - o.fit * .8);
      if (off > room && off > 1e-4) { const s = room / off; o.px = hx - (hx - o.px) * s; o.pz = hz - (hz - o.pz) * s; }
      o.w += (tall ? 26 / Math.max(1.5, o.h) * Math.sin(Math.min(1.5, o.tilt + .3)) + 2 : 9) * dt;
      o.tilt += o.w * dt; o.yaw += o.spin * dt;
      o.vy -= 26 * dt; o.py += o.vy * dt;
      const depth = -o.py, deep = o.h + hr * 1.1 + .6;
      const q = clamp(depth / deep, 0, 1);
      o.sc = 1 - q * q * .55; o.dark = 1 - q * .9;
      if (!o.done && depth > Math.min(o.h * .5, .5 + o.h * .22)) { o.done = true; if (h) this.gulp(h, o); }
      if (depth > deep) { o.st = 3; l[i] = l[l.length - 1]; l.pop(); }
    }
  }
  gulp(h, o) {
    h.combo = h.comboT > 0 ? h.combo + 1 : 1; h.comboT = 1.5;
    const gain = Math.ceil(o.pts * (1 + .1 * Math.min(h.combo - 1, 20)));
    h.score += gain; h.eatenN++;
    const nm = o.m.name; if (!(nm in h.eaten)) { h.eaten[nm] = 0; h.order.push(nm); } h.eaten[nm]++;
    this.emit('swallow', { hole: h, obj: o, gain, combo: h.combo });
    if (o.m.clock && h === this.player && !this.over) { this.time += o.m.clock; this.emit('clock', { obj: o, secs: o.m.clock }); }
    this.feed(h, o.pts);
  }
  feed(h, pts) {
    h.pts += h.cpu ? pts * RIVAL_GROW : pts;                       // the rivals grow more slowly than the player from the same meal
    let grew = false;
    while (h.lvl < MAX_LEVEL && h.pts >= needOf(h.lvl)) { h.pts -= needOf(h.lvl); h.lvl++; grew = true; }
    if (grew) { h.pop = 1; this.emit('grow', { hole: h }); }
  }

  // Nibble against Nibble: equal ones bump apart, a clearly bigger one swallows the smaller.
  meet(dt) {
    const hs = this.holes;
    if (this.bumpCool > 0) this.bumpCool -= dt;
    for (let i = 0; i < hs.length; i++) for (let j = i + 1; j < hs.length; j++) {
      let a = hs[i], b = hs[j]; if (!a.alive || !b.alive) continue;
      if (b.r > a.r) { const t = a; a = b; b = t; }
      const dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz), sum = (a.r + b.r) * .95;
      if (d >= sum) continue;
      if (a.r > 1.15 * b.r) { if (d < a.r - .15 * b.r && b.safe <= 0) this.eat(a, b); continue; }
      const nx = d > .001 ? dx / d : 1, nz = d > .001 ? dz / d : 0, push = (sum - d) * .5;
      a.x -= nx * push; a.z -= nz * push; b.x += nx * push; b.z += nz * push;
      const kick = 3 + (a.r + b.r);
      a.vx -= nx * kick; a.vz -= nz * kick; b.vx += nx * kick; b.vz += nz * kick;
      a.squash = b.squash = 1;
      if (this.bumpCool <= 0) { this.bumpCool = .3; this.emit('bump', { a, b }); }
    }
  }
  eat(a, b) {
    b.alive = false; b.dead = b.cpu ? 3.5 : 2.6; b.gone = 0; b.combo = 0; b.vx = b.vz = 0;
    const pts = Math.round(needOf(b.lvl) * .5) + 5;
    a.score += pts; this.feed(a, pts);
    this.emit('eaten', { who: b, by: a, gain: pts });
  }
  respawn(h) {
    h.lvl = Math.max(0, h.lvl - 2); h.pts = 0; h.rT = h.r = radiusOf(h.lvl) * h.k; h.alive = true; h.safe = 2.5; h.gone = 0; h.pop = 1;
    const cands = this.town.rivalSpawns.concat([this.town.spawn]); let best = cands[0], bs = -1;
    for (const c of cands) {
      let near = 1e9;
      for (const o of this.holes) if (o !== h && o.alive) near = Math.min(near, Math.hypot(o.x - c.x, o.z - c.z) - o.r);
      if (near > bs) { bs = near; best = c; }
    }
    h.x = best.x; h.z = best.z; h.ai.obj = null;
    this.emit('respawn', { hole: h });
  }

  // Simple honest steering for a computer-run Nibble (also used by the test bot to drive the player's).
  // It sees what a player sees: things it can fit, and the other Nibbles' sizes.
  think(h, dt, prefer) {
    const ai = h.ai, sloppy = h.cpu || h.sloppy;
    if (ai.wait > 0) { ai.wait -= dt; h.ix = h.iz = 0; return; }   // the rivals give the player a head start
    ai.t -= dt;
    if (ai.obj && ai.obj.st !== 0) { ai.obj = null; ai.t = 0; }
    if (ai.t <= 0) {
      ai.t = sloppy ? .45 + this.R() * .45 : .28 + this.R() * .2;      // the rivals dither a little; the test bot does not
      let fx = 0, fz = 0, prey = null, pd = 1e9;
      for (const b of this.holes) {
        if (b === h || !b.alive) continue;
        const dx = h.x - b.x, dz = h.z - b.z, d = Math.hypot(dx, dz) || .01;
        if (b.r > 1.12 * h.r) { const range = b.r + 5 + 2.5 * h.r; if (d < range) { const s = (1 - d / range) * 3; fx += dx / d * s; fz += dz / d * s; } }
        else if (h.r > 1.15 * b.r && b.safe <= 0 && d < 3 + 2.2 * h.r && d < pd) { prey = b; pd = d; }
      }
      // A rival goes for a smaller Nibble only when it is close, and gives up after a few seconds.
      if (ai.chase > 0) ai.chase -= 1; else if (ai.chase < 0) ai.chase += 1;
      if (prey && ai.chase >= 0 && (ai.prey === prey || this.R() < h.pers.bold * .5)) { if (ai.prey !== prey) ai.chase = 6; ai.prey = prey; if (ai.chase === 0) { ai.prey = null; ai.chase = -10; } }
      else ai.prey = null;
      ai.fx = fx; ai.fz = fz;
      // The best thing to eat nearby: worth more, nearer, and a little loyalty to the current choice.
      const range = 6 + 4.5 * h.r, gn = this.gn, lim = FIT * h.r;
      const gx0 = clamp(Math.floor((h.x - range + this.half) / GCELL), 0, gn - 1), gx1 = clamp(Math.floor((h.x + range + this.half) / GCELL), 0, gn - 1);
      const gz0 = clamp(Math.floor((h.z - range + this.half) / GCELL), 0, gn - 1), gz1 = clamp(Math.floor((h.z + range + this.half) / GCELL), 0, gn - 1);
      let best = null, bv = 0;
      for (let gz = gz0; gz <= gz1; gz++) for (let gx = gx0; gx <= gx1; gx++) {
        const cell = this.grid[gx + gz * gn];
        for (let i = 0; i < cell.length; i++) {
          const o = cell[i]; if (o.fit >= lim) continue;
          const d = Math.hypot(o.x - h.x, o.z - h.z);
          let v = (o.pts + (o.m.clock && !h.cpu ? 30 : 0)) / Math.pow(d + 1 + h.r * .6, 1.6);
          if (o === ai.obj) v *= 1.35; else if (sloppy) v *= .5 + this.R();
          if (prefer && o.m.kind === prefer) v *= 40;
          if (v > bv) { bv = v; best = o; }
        }
      }
      ai.obj = best;
      if (!best) {
        // Nothing in reach: head for a far thing that fits, else wander.
        ai.wander -= .4;
        if (ai.wander <= 0 || Math.hypot(ai.tx - h.x, ai.tz - h.z) < 2) {
          ai.wander = 4; let far = null, fd = 1e9;
          for (let k = 0; k < 40; k++) {
            const o = this.objs[Math.floor(this.R() * this.objs.length)]; if (o.st !== 0 || o.fit >= lim) continue;
            const d = Math.hypot(o.x - h.x, o.z - h.z) * (prefer && o.m.kind === prefer ? .2 : 1); if (d < fd) { fd = d; far = o; }
          }
          if (far) { ai.tx = far.x; ai.tz = far.z; } else { ai.tx = (this.R() * 2 - 1) * this.half * .8; ai.tz = (this.R() * 2 - 1) * this.half * .8; }
        }
      }
    }
    let tx = ai.tx, tz = ai.tz;
    if (ai.prey && ai.prey.alive) { tx = ai.prey.x; tz = ai.prey.z; } else if (ai.obj) { tx = ai.obj.x; tz = ai.obj.z; }
    let dx = tx - h.x, dz = tz - h.z; const d = Math.hypot(dx, dz);
    if (d > .15) { dx /= d; dz /= d; } else { dx = dz = 0; }
    dx += ai.fx || 0; dz += ai.fz || 0;
    const m = Math.hypot(dx, dz);
    if (m > 1) { dx /= m; dz /= m; }
    h.ix = dx; h.iz = dz;
  }

  /* -------- goals -------- */
  ranking() { return this.holes.slice().sort((a, b) => b.score - a.score || a.id - b.id); }
  rank() { return this.ranking().indexOf(this.player) + 1; }
  thresholds() { const g = this.lv.goal; return g.type === 'rivals' ? (this.solo ? g.solo : [3, 2, 1]) : g.stars; }
  metric() {
    const g = this.lv.goal, P = this.player;
    if (g.type === 'size') return P.rT;
    if (g.type === 'collect') { let n = 0; for (const k in P.eaten) if (this.cat[k].kind === g.kind) n += P.eaten[k]; return n; }
    if (g.type === 'clear') return this.total ? 100 * (this.total - this.left) / this.total : 0;
    return this.solo ? P.score : this.rank();
  }
  stars() {
    const g = this.lv.goal, m = this.metric(), th = this.thresholds();
    if (g.type === 'rivals' && !this.solo) return m === 1 ? 3 : m === 2 ? 2 : m === 3 ? 1 : 0;
    let s = 0; for (const t of th) if (m >= t - 1e-6) s++;
    return s;
  }
}
