// Rumpus Run: everything drawn in 3D. The run's state comes from game.js; this file only shows it.
// World x is the game's x, world z is minus the distance along the track, y is up. The track's top is y = 0.
import * as THREE from '../vendor/three.module.js';
import { HALF, slot, troopR, ROUTE_X, ROUTE_HALF, ROUTE_RAMP, BOSS_GAP, gateLines, WEAPONS, tierOf } from './game.js';
import { COLOURS } from './levels.js';

const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const ease = t => t * t * (3 - 2 * t);
const TAU = Math.PI * 2;
const hex = c => new THREE.Color(c);
const GROUND_Y = -.6;
const INK = '#241c3a';
const LANE = ['#6f7bf7', '#b06be0', '#f5a623'];      // gate lanes take these in turn; the colour carries no meaning

// The look of each world: sky (top, bottom), fog, ground and track patterns, lights.
const LOOK = {
  studio: { sky: ['#ffd9a0', '#fff1d6'], fog: '#ffe9c8', ground: ['planks', '#d99a5e', '#c98a50'], track: ['paper', '#fff8ea', '#e6dcc6'], curb: ['#ffc233', '#fff3da'], sun: '#fff0d8', hemi: ['#fff6e6', '#e8b888'], accent: '#f6a54a' },
  toyshelf: { sky: ['#9fd0ff', '#e6f5ff'], fog: '#d6ecff', ground: ['planks', '#6fa4e6', '#5f95d8'], track: ['planks', '#f6deb0', '#eacb96'], curb: ['#ffd23f', '#5fa8e8'], sun: '#fff6e6', hemi: ['#f2f8ff', '#b8c8f0'], accent: '#6ea6f2' },
  kitchen: { sky: ['#bdeede', '#f4fff8'], fog: '#e2f8ee', ground: ['checker', '#fff6e2', '#bfe9d6'], track: ['planks', '#eccb98', '#ddb880'], curb: ['#ff9a3d', '#fff3da'], sun: '#fff4e0', hemi: ['#f6fff8', '#d8d0b0'], accent: '#f2796e' },
  garden: { sky: ['#8fd4ff', '#e4f8ff'], fog: '#d4f1ff', ground: ['grass', '#86cf62', '#74c054'], track: ['stone', '#efe3c2', '#dccda6'], curb: ['#d9d3c7', '#fffaf0'], sun: '#fff8dc', hemi: ['#f0fbff', '#b8d890'], accent: '#6cc46a' },
  rooftop: { sky: ['#5b4fa8', '#ffb089'], fog: '#e6a8a0', ground: ['tiles', '#5d6fb0', '#50629f'], track: ['planks', '#e3ceaa', '#cfb78e'], curb: ['#ffc233', '#3f5a94'], sun: '#ffd0a0', hemi: ['#d8d0ff', '#8c7ab8'], accent: '#9a7fe0' },
};

function pattern(kind, a, b, marks) {
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d');
  g.fillStyle = a; g.fillRect(0, 0, 256, 256);
  let s = 12345; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  if (kind === 'planks') {
    for (let i = 0; i < 4; i++) { g.fillStyle = i % 2 ? b : a; g.globalAlpha = .55; g.fillRect(i * 64, 0, 64, 256); g.globalAlpha = 1; g.fillStyle = 'rgba(0,0,0,.10)'; g.fillRect(i * 64, 0, 2, 256); const y = rnd() * 256; g.fillRect(i * 64, y, 64, 2); }
    g.strokeStyle = 'rgba(255,255,255,.10)'; g.lineWidth = 2; for (let i = 0; i < 26; i++) { const x = rnd() * 256, y = rnd() * 256; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (rnd() - .5) * 4, y + 30 + rnd() * 50); g.stroke(); }
  } else if (kind === 'checker') { g.fillStyle = b; g.fillRect(0, 0, 128, 128); g.fillRect(128, 128, 128, 128); g.strokeStyle = 'rgba(0,0,0,.06)'; g.lineWidth = 3; g.strokeRect(0, 0, 128, 128); g.strokeRect(128, 128, 128, 128); g.strokeRect(128, 0, 128, 128); g.strokeRect(0, 128, 128, 128); }
  else if (kind === 'grass') { for (let i = 0; i < 500; i++) { g.fillStyle = rnd() < .5 ? b : 'rgba(255,255,200,.16)'; const x = rnd() * 256, y = rnd() * 256; g.beginPath(); g.ellipse(x, y, 2 + rnd() * 3, 5 + rnd() * 9, rnd() - .5, 0, TAU); g.fill(); } }
  else if (kind === 'tiles') { for (let r = 0; r < 4; r++) for (let q = -1; q < 4; q++) { const x = q * 64 + (r % 2) * 32, y = r * 64; g.fillStyle = (q + r) % 2 ? b : a; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 64, y); g.lineTo(x + 64, y + 44); g.quadraticCurveTo(x + 32, y + 72, x, y + 44); g.closePath(); g.fill(); g.strokeStyle = 'rgba(0,0,0,.16)'; g.lineWidth = 3; g.stroke(); } }
  else if (kind === 'stone') { for (let i = 0; i < 26; i++) { g.fillStyle = rnd() < .5 ? b : 'rgba(255,255,255,.35)'; const x = rnd() * 256, y = rnd() * 256, r = 10 + rnd() * 22; g.beginPath(); g.ellipse(x, y, r, r * .7, rnd() * 3, 0, TAU); g.fill(); } }
  else { g.strokeStyle = b; g.lineWidth = 2; for (let i = 0; i < 8; i++) { g.beginPath(); g.moveTo(0, i * 32 + 16); g.lineTo(256, i * 32 + 16); g.stroke(); } }
  if (marks) {      // a pale arrow down the middle of the track (the texture wraps at the centre line)
    g.fillStyle = 'rgba(255,255,255,.34)';
    for (const ox of [0, 256]) { g.beginPath(); g.moveTo(ox, 150); g.lineTo(ox + 30, 120); g.lineTo(ox + 30, 96); g.lineTo(ox, 126); g.lineTo(ox - 30, 96); g.lineTo(ox - 30, 120); g.closePath(); g.fill(); }
  }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
function skyTexture(top, bottom) {
  const c = document.createElement('canvas'); c.width = 4; c.height = 256; const g = c.getContext('2d'), gr = g.createLinearGradient(0, 0, 0, 256);
  gr.addColorStop(0, top); gr.addColorStop(.62, bottom); gr.addColorStop(1, bottom); g.fillStyle = gr; g.fillRect(0, 0, 4, 256);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

// A crowd drawn as one instanced mesh.
class Pool {
  constructor(scene, geo, mat, cap, shadow, colours) {
    this.mesh = new THREE.InstancedMesh(geo, mat, cap); this.cap = cap; this.n = 0; this.a = this.mesh.instanceMatrix.array;
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.mesh.frustumCulled = false; this.mesh.castShadow = !!shadow; this.mesh.receiveShadow = false; this.mesh.count = 0;
    if (colours) { this.mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3); this.mesh.instanceColor.setUsage(THREE.DynamicDrawUsage); this.c = this.mesh.instanceColor.array; }
    scene.add(this.mesh);
  }
  begin() { this.n = 0; }
  // position, turn about y, scale across / up / along
  put(x, y, z, yaw, sx, sy, sz) {
    if (this.n >= this.cap) return -1;
    const a = this.a, o = this.n * 16, c = Math.cos(yaw), s = Math.sin(yaw);
    a[o] = sx * c; a[o + 1] = 0; a[o + 2] = -sx * s; a[o + 3] = 0; a[o + 4] = 0; a[o + 5] = sy; a[o + 6] = 0; a[o + 7] = 0;
    a[o + 8] = sz * s; a[o + 9] = 0; a[o + 10] = sz * c; a[o + 11] = 0; a[o + 12] = x; a[o + 13] = y; a[o + 14] = z; a[o + 15] = 1;
    return this.n++;
  }
  putM(m) { if (this.n >= this.cap) return -1; m.toArray(this.a, this.n * 16); return this.n++; }
  tint(i, col) { const c = this.c, o = i * 3; c[o] = col.r; c[o + 1] = col.g; c[o + 2] = col.b; }
  end() { this.mesh.count = this.n; this.mesh.instanceMatrix.needsUpdate = true; if (this.c) this.mesh.instanceColor.needsUpdate = true; }
  setGeo(g) { this.mesh.geometry = g; }
}

const _v = new THREE.Vector3(), _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _s = new THREE.Vector3(), _c = new THREE.Color(), _o = { x: 0, z: 0 };

export class World {
  constructor(canvas) {
    this.canvas = canvas;
    const r = this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap;
    const coarse = window.matchMedia && matchMedia('(pointer: coarse)').matches;
    this.quality = coarse ? 2 : 3; this.w = 300; this.h = 300;
    this.scene = new THREE.Scene();
    this.cam = new THREE.PerspectiveCamera(55, 1, .5, 420);
    this.hemi = new THREE.HemisphereLight(0xffffff, 0xe8c8a0, 2.5); this.scene.add(this.hemi);
    this.sun = new THREE.DirectionalLight(0xfff0d8, 3.1); this.sun.castShadow = true; this.sun.shadow.bias = -.0005; this.sun.shadow.normalBias = .03;
    this.scene.add(this.sun); this.scene.add(this.sun.target);
    this.mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .72, metalness: 0 });
    this.crowdMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .55, metalness: 0 });
    this.tintMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .8 });      // vertex colour times instance colour
    this.geo = {}; this.info = {}; this.ready = false;
    this.level = new THREE.Group(); this.scene.add(this.level);                 // everything built for one level
    this.fx = new THREE.Group(); this.scene.add(this.fx);
    this.t = 0; this.shake = 0; this.camPos = new THREE.Vector3(0, 9, 12); this.camAt = new THREE.Vector3(0, 0, -6); this.camSnap = true;
    this.dabs = []; this.skin = { colour: 'teal', hat: 'none' };
    this.parts = []; this.splats = []; this.conf = []; this.gates = []; this.cages = []; this.hazV = [];
    this.mode = 'none'; this.pulse = 9; this.pulseSign = 1; this.slow = 1;
    this.applyQuality();
  }

  /* ---------------------------------------------------------------- loading */
  async load() {
    const info = await (await fetch('models/models.json', { cache: 'no-cache' })).json();
    this.info = info.models; this.keys = info.keys;
    const { GLTFLoader } = await import('../vendor/GLTFLoader.js');
    const gltf = await new GLTFLoader().loadAsync('models/' + info.file);
    gltf.scene.traverse(o => { if (o.isMesh) this.geo[o.name] = o.geometry; });
    this.utils = await import('../vendor/BufferGeometryUtils.js');
    this.makeShared(); this.setSkin(this.skin.colour, this.skin.hat);
    this.ready = true;
  }
  g(name) { return this.geo[name] || (this.geo[name] = new THREE.BoxGeometry(.5, .5, .5).translate(0, .25, 0)); }
  mesh(name, shadow = true, mat) { const m = new THREE.Mesh(this.g(name), mat || this.mat); m.castShadow = shadow; m.receiveShadow = true; return m; }

  // A copy of a geometry with the crowd's key colours swapped for three others.
  recolour(geo, from, to) {
    const g = geo.clone(), col = g.attributes.color.clone(), a = col.array, n = col.itemSize, k = col.normalized ? 1 : 255;
    const f = from.map(key => this.keys[key]), t = to.map(c => { const q = hex(c); return [q.r, q.g, q.b]; });
    for (let i = 0; i < a.length; i += n) for (let j = 0; j < f.length; j++) {
      if (Math.abs(a[i] * k - f[j][0]) < 2 && Math.abs(a[i + 1] * k - f[j][1]) < 2 && Math.abs(a[i + 2] * k - f[j][2]) < 2) {
        a[i] = Math.round(t[j][0] * 255) / k; a[i + 1] = Math.round(t[j][1] * 255) / k; a[i + 2] = Math.round(t[j][2] * 255) / k; break;
      }
    }
    g.setAttribute('color', col); return g;
  }
  dabGeo(base, colourKey, hat) {
    const C = COLOURS.find(c => c.key === colourKey) || COLOURS[0];
    let g = this.recolour(this.g(base), ['dab', 'dabDark', 'dabLight'], C.c);
    if (hat && hat !== 'none' && this.geo[hat]) { const h = this.geo[hat].clone().translate(0, .43, 0); g = this.utils.mergeGeometries([g, h]); }
    return g;
  }
  setSkin(colour, hat) {
    this.skin = { colour, hat };
    if (!this.geo.dab) return;
    this.dabHi = this.dabGeo('dab', colour, hat); this.dabLo = this.dabGeo('dab_lo', colour, hat);
    const C = COLOURS.find(c => c.key === colour) || COLOURS[0]; this.teamCol = hex(C.c[0]); this.teamLight = hex(C.c[2]);
    if (this.poolDab) { this.poolDab.setGeo(this.dabHi); this.lodHi = true; }
    this.flickCol = this.teamCol.clone().lerp(new THREE.Color(1, 1, 1), .08);
  }

  makeShared() {
    const S = this.scene;
    this.poolDab = new Pool(S, this.g('dab'), this.crowdMat, 720, true);
    this.poolRiv = new Pool(S, this.g('rival'), this.crowdMat, 520, true);
    this.poolHelm = new Pool(S, this.g('bucket'), this.mat, 260, false);
    // pellets: a dark shell drawn inside-out behind a bright core (an outline that shows on any floor), and a pale tail
    const ball = new THREE.IcosahedronGeometry(.17, 1);
    this.poolPelOut = new Pool(S, ball, new THREE.MeshBasicMaterial({ color: hex(INK), side: THREE.BackSide }), 420, false);
    this.poolPel = new Pool(S, ball, new THREE.MeshBasicMaterial({ color: 0xffffff }), 420, false, true);
    this.poolTail = new Pool(S, new THREE.ConeGeometry(.15, 1, 6).rotateX(-Math.PI / 2).translate(0, 0, .5), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .5, depthWrite: false }), 420, false, true);
    this.wCol = {}; for (const k in WEAPONS) this.wCol[k] = WEAPONS[k].col ? hex(WEAPONS[k].col) : null;
    this.poolPart = new Pool(S, new THREE.IcosahedronGeometry(.1, 0), new THREE.MeshLambertMaterial({ color: 0xffffff }), 420, false, true);
    // a paint splat: a lumpy disc lying on the floor
    const sh = new THREE.Shape(); for (let i = 0; i <= 14; i++) { const a = i / 14 * TAU, r = .5 + .22 * Math.sin(i * 2.7) + .12 * Math.sin(i * 5.3 + 1); if (i) sh.lineTo(Math.cos(a) * r, Math.sin(a) * r); else sh.moveTo(Math.cos(a) * r, Math.sin(a) * r); }
    const sg = new THREE.ShapeGeometry(sh, 3); sg.rotateX(-Math.PI / 2);
    this.poolSplat = new Pool(S, sg, new THREE.MeshBasicMaterial({ color: 0xffffff, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), 200, false, true);
    this.poolConf = new Pool(S, new THREE.PlaneGeometry(.22, .34), new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide }), 320, false, true);
    for (const p of [this.poolPart, this.poolSplat, this.poolConf]) { for (let i = 0; i < p.cap; i++) p.tint(i, _c.set(1, 1, 1)); }
    this.crimson = hex('#ec3b52'); this.gold = hex('#ffc233');
    this.goldGeo = this.utils.mergeGeometries([this.recolour(this.g('dab'), ['dab', 'dabDark', 'dabLight'], ['#ffc82e', '#d99a1c', '#fff3b0']), this.g('hat_crown').clone().translate(0, .43, 0)]);
    this.lodHi = true;
  }

  /* ---------------------------------------------------------------- quality and size */
  applyQuality() {
    const q = this.quality, r = this.renderer;
    this.dpr = Math.min(window.devicePixelRatio || 1, [1, 1, 1.5, 2][q]) * (q === 0 ? .75 : 1);
    this.cap = [140, 220, 320, 440][q];
    this.shadows = q >= 2; r.shadowMap.enabled = this.shadows; this.sun.castShadow = this.shadows;
    const size = q >= 3 ? 2048 : 1024; if (this.sun.shadow.mapSize.x !== size) { this.sun.shadow.mapSize.set(size, size); if (this.sun.shadow.map) { this.sun.shadow.map.dispose(); this.sun.shadow.map = null; } }
    r.setPixelRatio(this.dpr); r.setSize(this.w, this.h, false);
    this.scene.traverse(o => { if (o.material && !Array.isArray(o.material)) o.material.needsUpdate = true; });
  }
  lowerQuality() { if (this.quality <= 0) return false; this.quality--; this.applyQuality(); return true; }
  resize(w, h) {
    if (w === this.w && h === this.h) return;
    this.w = w; this.h = h; this.renderer.setPixelRatio(this.dpr); this.renderer.setSize(w, h, false);
    this.cam.aspect = w / h; this.portrait = h > w * 1.05;
    this.cam.fov = this.portrait ? 68 : w / h > 1.5 ? 46 : 54; this.cam.updateProjectionMatrix();
  }
  screenOf(x, y, z, out) { _v.set(x, y, z).project(this.cam); out.x = (_v.x * .5 + .5) * this.w; out.y = (-_v.y * .5 + .5) * this.h; out.on = _v.z < 1; return out; }
  perf() { const i = this.renderer.info.render; return { calls: i.calls, triangles: i.triangles, quality: this.quality, dpr: this.dpr, cap: this.cap, shadows: this.shadows, dabs: this.poolDab ? this.poolDab.n : 0, rivals: this.poolRiv ? this.poolRiv.n : 0 }; }

  /* ---------------------------------------------------------------- building a level */
  clearLevel() {
    const kill = o => { if (o.geometry && o.userData.own) o.geometry.dispose(); if (o.material && o.userData.ownMat) { if (o.material.map && o.userData.ownMap) o.material.map.dispose(); o.material.dispose(); } if (o.isInstancedMesh) o.dispose(); };
    this.level.traverse(kill); this.level.clear(); this.fx.traverse(kill); this.fx.clear();
    this.slickTexs = null; this.gates = []; this.cages = []; this.hazV = []; this.bossV = null; this.goldMesh = null; this.zoneM = []; this.stairs = null; this.chest = null; this.st = null;
    this.parts.length = 0; this.splats.length = 0; this.conf.length = 0; this.dabs.length = 0; this.faceCam = false;
  }
  setLook(key) {
    const L = this.look = LOOK[key] || LOOK.studio;
    if (this.scene.background && this.scene.background.dispose) this.scene.background.dispose();
    this.scene.background = skyTexture(L.sky[0], L.sky[1]);
    this.scene.fog = new THREE.Fog(hex(L.fog), 62, 175);
    this.hemi.color.set(L.hemi[0]); this.hemi.groundColor.set(L.hemi[1]); this.sun.color.set(L.sun);
    this.sunDir = key === 'rooftop' ? new THREE.Vector3(-9, 11, -4) : new THREE.Vector3(-7, 15, 6);
  }
  quadGeo(list) {     // list of [x0, x1, z0, z1, y] rectangles lying flat; uv in metres
    const pos = [], uv = [], idx = [], nor = [];
    for (const [x0, x1, z0, z1, y] of list) {
      const o = pos.length / 3; pos.push(x0, y, z0, x1, y, z0, x1, y, z1, x0, y, z1); uv.push(x0 / 8, z0 / 8, x1 / 8, z0 / 8, x1 / 8, z1 / 8, x0 / 8, z1 / 8);
      nor.push(0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0); idx.push(o, o + 2, o + 1, o, o + 3, o + 2);
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); return g;
  }
  own(mesh, mat, map) { mesh.userData.own = true; mesh.userData.ownMat = !!mat; mesh.userData.ownMap = !!map; return mesh; }

  build(game) {
    this.clearLevel(); this.mode = 'run'; this.game = game; this.slow = 1;
    const lv = game.lv, L = LOOK[lv.worldKey]; this.setLook(lv.worldKey);
    const end = lv.len + 6, far = end + BOSS_GAP + 12;
    this.stairZ0 = -(end + BOSS_GAP + 7);
    // ground
    const gt = pattern(L.ground[0], L.ground[1], L.ground[2]);
    const ground = this.own(new THREE.Mesh(this.quadGeo([[-120, 120, 60, -(far + 420), GROUND_Y]]), new THREE.MeshStandardMaterial({ map: gt, roughness: .95 })), true, true);
    ground.receiveShadow = true; this.level.add(ground);
    // track: full-width strips with the gaps cut out, side routes
    const quads = [], cuts = lv.haz.filter(h => h.type === 'gap' && Math.abs((h.a + h.b) / 2) < HALF + .1).map(h => ({ d0: h.d, d1: h.d + h.len, a: h.a, b: h.b })).sort((a, b) => a.d0 - b.d0);
    let d = -14;
    for (let i = 0; i < cuts.length;) {
      const c = cuts[i]; let j = i; const holes = []; while (j < cuts.length && cuts[j].d0 < c.d1 - .01) { holes.push(cuts[j]); j++; }
      quads.push([-HALF, HALF, -d, -c.d0, 0]);
      holes.sort((p, q) => p.a - q.a); let x = -HALF;
      for (const h of holes) { if (h.a > x + .01) quads.push([x, h.a, -c.d0, -c.d1, 0]); x = Math.max(x, h.b); }
      if (x < HALF - .01) quads.push([x, HALF, -c.d0, -c.d1, 0]);
      d = c.d1; i = j;
    }
    quads.push([-HALF, HALF, -d, -(end + 2), 0]);
    for (const r of lv.routes) {
      const s = r.side, x0 = s > 0 ? HALF : -(ROUTE_X + ROUTE_HALF), x1 = s > 0 ? ROUTE_X + ROUTE_HALF : -HALF, p0 = s > 0 ? ROUTE_X - ROUTE_HALF : x0, p1 = s > 0 ? x1 : -(ROUTE_X - ROUTE_HALF);
      quads.push([x0, x1, -r.d0, -(r.d0 + ROUTE_RAMP), 0], [x0, x1, -(r.d1 - ROUTE_RAMP), -r.d1, 0]);
      const rc = lv.haz.filter(h => h.type === 'gap' && h.d > r.d0 && h.d < r.d1 && Math.abs((h.a + h.b) / 2) > HALF && Math.sign(h.a + h.b) === s).sort((a, b) => a.d - b.d);
      let dd = r.d0 + ROUTE_RAMP;
      for (const h of rc) { quads.push([p0, p1, -dd, -h.d, 0]); if (h.a > p0 + .01) quads.push([p0, h.a, -h.d, -(h.d + h.len), 0]); if (h.b < p1 - .01) quads.push([h.b, p1, -h.d, -(h.d + h.len), 0]); dd = h.d + h.len; }
      quads.push([p0, p1, -dd, -(r.d1 - ROUTE_RAMP), 0]);
    }
    const tt = pattern(L.track[0], L.track[1], L.track[2], true);
    const track = this.own(new THREE.Mesh(this.quadGeo(quads), new THREE.MeshStandardMaterial({ map: tt, roughness: .9 })), true, true); track.receiveShadow = true; this.level.add(track);
    // skirts: the sides of the raised track
    const dark = hex(L.track[2]).multiplyScalar(.62), side = [];
    const box = (x0, x1, z0, z1, y0, y1) => { const b = new THREE.BoxGeometry(Math.abs(x1 - x0), y1 - y0, Math.abs(z1 - z0)); b.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); side.push(b); };
    box(-HALF, HALF, 14, -(end + 2), GROUND_Y, -.05);
    for (const r of lv.routes) { const s = r.side; box(s > 0 ? HALF : -(ROUTE_X + ROUTE_HALF), s > 0 ? ROUTE_X + ROUTE_HALF : -HALF, -r.d0, -r.d1, GROUND_Y, -.05); }
    this.level.add(this.own(new THREE.Mesh(this.utils.mergeGeometries(side), new THREE.MeshLambertMaterial({ color: dark })), true));
    // pits: the floor seen through a gap is dark
    const pit = []; for (const h of lv.haz) if (h.type === 'gap') pit.push([h.a, h.b, -h.d, -(h.d + h.len), -.04]);
    if (pit.length) this.level.add(this.own(new THREE.Mesh(this.quadGeo(pit), new THREE.MeshBasicMaterial({ color: hex('#3b3152') })), true));
    this.buildCurbs(lv, end, L);
    this.buildArena(lv, end, L);
    this.buildStairs(lv, L);
    this.buildScenery(lv, far);
    // things on the track
    for (const c of game.cages) {
      const m = this.mesh('cage'); m.position.set(c.x, 0, -c.d); this.level.add(m);
      const strays = []; for (let i = 0; i < Math.min(c.n, 7); i++) { slot(i, _o); strays.push({ x: _o.x * 1.15, z: _o.z * 1.15, ph: i * 1.7 }); }
      this.cages.push({ c, m, strays, t: 0 });
    }
    for (const h of game.haz) {
      if (h.type === 'pin') { const m = this.mesh(lv.world < 2 ? 'roller' : 'pin'); m.scale.set(h.hw / 1.6, 1, 1); this.level.add(m); this.hazV.push({ h, m }); }
      else if (h.type === 'brush') {
        const f = this.mesh('brush_frame'), arm = this.mesh('brush_arm'), k = h.amp > 2 ? 1 : .42;
        f.position.set(h.cx, 0, -h.d); f.scale.set(k, 1, 1); arm.position.set(h.cx, 6.4, -h.d); this.level.add(f, arm); this.hazV.push({ h, m: arm, k });
      }
    }
    if (game.gold) { this.goldMesh = new THREE.Mesh(this.goldGeo, this.crowdMat); this.goldMesh.castShadow = true; this.level.add(this.goldMesh); }
    for (const r of game.rows) this.gates.push(this.makeGateRow(r));
    // divider walls of side routes
    for (const r of lv.routes) {
      const s = r.side, len = r.d1 - r.d0 - 2 * ROUTE_RAMP, m = new THREE.Mesh(new THREE.BoxGeometry(.7, .7, len), new THREE.MeshStandardMaterial({ color: hex(L.curb[0]), roughness: .8 }));
      m.position.set(s * (HALF + .5), .35, -(r.d0 + r.d1) / 2); m.castShadow = true; m.receiveShadow = true; this.level.add(this.own(m, true));
    }
    this.zoneM = []; for (let i = 0; i < 6; i++) { const z = this.own(new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xff3355, transparent: true, opacity: .4, depthWrite: false })), true); z.visible = false; z.position.y = .04; this.fx.add(z); this.zoneM.push(z); }
    // slicks of wet paint: a bright strip with arrows that run ahead
    this.slickTex = null;
    if (lv.slicks && lv.slicks.length) {
      const c = document.createElement('canvas'); c.width = 128; c.height = 64; const x = c.getContext('2d');
      x.fillStyle = 'rgba(255,255,255,.34)'; x.fillRect(0, 0, 128, 64); x.strokeStyle = 'rgba(255,255,255,.95)'; x.lineWidth = 9; x.lineJoin = 'round'; x.lineCap = 'round';
      for (const cx of [32, 96]) { x.beginPath(); x.moveTo(cx - 20, 46); x.lineTo(cx, 18); x.lineTo(cx + 20, 46); x.stroke(); }
      const tex = this.slickTex = new THREE.CanvasTexture(c); tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.colorSpace = THREE.SRGBColorSpace;
      for (const z of lv.slicks) {
        const len = z.d1 - z.d0, t = tex.clone(); t.needsUpdate = true; t.repeat.set(2, len / 5); (this.slickTexs || (this.slickTexs = [])).push(t);
        const m = this.own(new THREE.Mesh(new THREE.PlaneGeometry(2 * HALF, len).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: t, color: this.teamLight, transparent: true, depthWrite: false })), true);
        m.position.set(0, .035, -(z.d0 + z.d1) / 2); this.level.add(m);
      }
    }
    this.dabs.length = 0; this.syncTroop(game, 0, true);
    this.camSnap = true; this.pulse = 9;
  }

  buildCurbs(lv, end, L) {
    const n0 = Math.ceil((end + 16) / 2) * 2 + lv.routes.length * 60 + 8;
    const im = new THREE.InstancedMesh(this.g('curb'), this.tintMat, n0); im.castShadow = false; im.receiveShadow = true; im.frustumCulled = false; let n = 0;
    const ca = hex(L.curb[0]), cb = hex(L.curb[1]);
    const put = (x, d, i) => { if (n >= n0) return; _m.makeTranslation(x, 0, -d); im.setMatrixAt(n, _m); im.setColorAt(n, i % 2 ? ca : cb); n++; };
    const inRoute = (x, d) => { for (const r of lv.routes) if (Math.sign(x) === r.side && d > r.d0 - .5 && d < r.d1 + .5) return true; return false; };
    for (const x of [-HALF, HALF]) for (let d = -14, i = 0; d < end + 2; d += 2, i++) if (!inRoute(x, d + 1)) put(x + Math.sign(x) * .18, d + 1, i);
    for (const r of lv.routes) for (let d = r.d0, i = 0; d < r.d1; d += 2, i++) put(r.side * (ROUTE_X + ROUTE_HALF + .18), d + 1, i);
    im.count = n; im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true; this.level.add(im);
  }

  buildArena(lv, end, L) {
    const z = -(end + BOSS_GAP * .55), disc = new THREE.Mesh(new THREE.CylinderGeometry(11.5, 11.5, .6, 40), new THREE.MeshStandardMaterial({ color: hex(L.track[2]), roughness: .9 }));
    disc.position.set(0, -.31, z); disc.receiveShadow = true; this.level.add(this.own(disc, true));
    const ring = new THREE.Mesh(new THREE.RingGeometry(9.4, 10.4, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: hex(L.accent) })); ring.position.set(0, .02, z); this.level.add(this.own(ring, true));
    const ring2 = new THREE.Mesh(new THREE.RingGeometry(5.2, 5.6, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: hex(L.accent), transparent: true, opacity: .5 })); ring2.position.set(0, .02, z); this.level.add(this.own(ring2, true));
  }

  // Where step i of the staircase is: every tenth step is a deep landing.
  stepPos(i, out) { out.z = this.stairZ0 - (i * .55 + Math.floor(i / 10) * 1.1); out.y = (i + 1) * .3; return out; }
  buildStairs(lv, L) {
    const n = lv.stairs, im = new THREE.InstancedMesh(this.g('step'), this.tintMat, n + 1), lm = new THREE.InstancedMesh(this.g('landing'), this.tintMat, Math.floor(n / 10) + 1);
    const p = { y: 0, z: 0 }; let ln = 0;
    for (let i = 0; i < n; i++) {
      this.stepPos(i, p); const band = Math.floor(i / 10);
      _c.setHSL((.48 + band * .083) % 1, .62, .68);
      if (i % 10 === 9) { _m.makeTranslation(0, p.y, p.z - .55); lm.setMatrixAt(ln, _m); lm.setColorAt(ln, _c); ln++; }
      _m.makeTranslation(0, p.y, p.z); im.setMatrixAt(i, _m); im.setColorAt(i, _c);
    }
    im.count = n; lm.count = ln; for (const m of [im, lm]) { m.castShadow = false; m.receiveShadow = true; m.frustumCulled = false; m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; this.level.add(m); }
    // a pillar under each landing, so that the stairs do not float
    const pil = new THREE.InstancedMesh(new THREE.BoxGeometry(2.2, 1, 1.2), new THREE.MeshLambertMaterial({ color: hex(L.track[2]).multiplyScalar(.8) }), ln + 1);
    for (let k = 0; k < ln; k++) { this.stepPos(k * 10 + 9, p); const hgt = p.y - GROUND_Y - .3; _m.compose(_v.set(0, GROUND_Y + hgt / 2, p.z - .55), _q.identity(), _s.set(1, hgt, 1)); pil.setMatrixAt(k, _m); }
    pil.count = ln; pil.frustumCulled = false; pil.instanceMatrix.needsUpdate = true; this.level.add(this.own(pil, true));
    // the top: a platform with the chest
    this.stepPos(n, p); this.topPos = new THREE.Vector3(0, p.y - .3, p.z - 1.6);
    const top = this.mesh('podium'); top.position.copy(this.topPos); this.level.add(top);
    const base = this.mesh('chest_base'), lid = this.mesh('chest_lid'); base.position.copy(this.topPos).add(_v.set(0, .5, -.9)); lid.position.copy(base.position).add(_v.set(0, .7 * 2.2, -.4 * 2.2));
    base.scale.setScalar(2.2); lid.scale.setScalar(2.2); this.level.add(base, lid); this.chest = { base, lid, open: 0 };
    this.stairs = { n, im };
  }

  buildScenery(lv, far) {
    const names = Object.keys(this.info).filter(k => this.info[k].group === 'scenery' && this.info[k].world === lv.worldKey);
    if (!names.length) return;
    let s = lv.seed * 9301 + 7; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
    const spots = names.map(() => []);
    for (const sd of [-1, 1]) for (let d = -10; d < far + 150; d += 6.5 + rnd() * 5) {
      let x = HALF + 4.4 + rnd() * 2.5; for (const r of lv.routes) if (r.side === sd && d > r.d0 - 6 && d < r.d1 + 6) x += 5.2;
      if (d > lv.len - 6 && d < far + 4) x += 8;
      const k = Math.floor(rnd() * names.length), sz = this.info[names[k]].size, sc = .85 + rnd() * .4;
      spots[k].push([sd * (x + sz[0] * sc * .5), -d, sd * (-.3 - rnd() * .5) + (rnd() - .5) * .3, sc]);
      if (rnd() < .45) { const k2 = Math.floor(rnd() * names.length), z2 = this.info[names[k2]].size; spots[k2].push([sd * (x + sz[0] * sc + 2.5 + z2[0] * .5 + rnd() * 3), -d - 2 - rnd() * 3, (rnd() - .5) * 1.2, .9 + rnd() * .5]); }
    }
    names.forEach((nm, k) => {
      const list = spots[k]; if (!list.length) return;
      const im = new THREE.InstancedMesh(this.g(nm), this.mat, list.length); im.castShadow = true; im.receiveShadow = true;
      list.forEach(([x, z, ry, sc], i) => { _m.compose(_v.set(x, GROUND_Y, z), _q.setFromEuler(_e.set(0, ry, 0)), _s.set(sc, sc, sc)); im.setMatrixAt(i, _m); });
      im.instanceMatrix.needsUpdate = true; im.frustumCulled = false; this.level.add(im);
    });
  }

  /* ---------------------------------------------------------------- gates and canisters */
  // A lane's colour says nothing about what its gate does: levels.js deals the three colours out at random.
  laneColour(r, gi) { return LANE[r.cols ? r.cols[gi % 3] : gi % 3]; }
  // The little picture of a weapon: its pellets as they fly.
  // tier: the picture shows what the weapon fires at that tier (one more pellet, a bigger blob, a denser drizzle).
  glyph(x, key, cx, cy, s, tier = 1) {
    const W = WEAPONS[key], T = tierOf(key, tier), col = W.col || '#5fe6d4', dot = (px, py, r) => { x.beginPath(); x.arc(cx + px * s, cy + py * s, r * s, 0, TAU); x.fillStyle = INK; x.fill(); x.beginPath(); x.arc(cx + px * s, cy + py * s, r * s * .68, 0, TAU); x.fillStyle = col; x.fill(); };
    const line = (x0, y0, x1, y1, w) => { x.lineCap = 'round'; x.strokeStyle = INK; x.lineWidth = w * s; x.beginPath(); x.moveTo(cx + x0 * s, cy + y0 * s); x.lineTo(cx + x1 * s, cy + y1 * s); x.stroke(); x.strokeStyle = col; x.lineWidth = w * .58 * s; x.stroke(); };
    if (key === 'twin') { const n = T.n, r = n > 3 ? .26 : n > 2 ? .31 : .4; for (let k = 0; k < n; k++) dot((k - (n - 1) / 2) * r * 2.1, 0, r); }
    else if (key === 'spray') { const n = T.n, r = n > 3 ? .25 : .32; for (let k = 0; k < n; k++) { const u = k / (n - 1) * 2 - 1; dot(u * .68, .25 - (1 - u * u) * .55, r); } }
    else if (key === 'blob') dot(0, 0, Math.min(.98, .6 + .18 * tier));
    else if (key === 'drizzle') { const pts = [[-.6, -.4], [.1, -.55], [.6, -.05], [-.25, .15], [.3, .55], [-.6, .55], [.65, -.6], [-.05, -.15], [-.1, .7], [.7, .5], [-.7, .1], [.35, .1]]; for (const [a, b] of pts.slice(0, 2 + tier * 3)) dot(a, b, .22); }
    else if (key === 'streak') { const n = T.n; for (let k = 0; k < n; k++) { const o = (k - (n - 1) / 2) * .5; line(-.5 + o, .6, .5 + o, -.6, n > 1 ? .44 : .62); } }
    else if (key === 'braid') { const n = T.n; for (let k = 0; k < n; k++) { const sg = k % 2 ? -1 : 1, a = .34 + .18 * Math.floor(k / 2); x.lineCap = 'round'; for (const [c, w] of [[INK, .3], [col, .16]]) { x.strokeStyle = c; x.lineWidth = w * s; x.beginPath(); for (let q = 0; q <= 16; q++) { const v = q / 16, px = cx + sg * a * Math.sin(v * TAU) * s, py = cy + (.78 - v * 1.56) * s; if (q) x.lineTo(px, py); else x.moveTo(px, py); } x.stroke(); } } }
    else if (key === 'burst') { const n = T.shards; for (let k = 0; k < n; k++) { const u = k / (n - 1) * 2 - 1; dot(u * .7, -.5 + u * u * .22, .17); } dot(0, .28, .46); }
    else dot(0, 0, .5);
  }
  // The badge beside the head count: the weapon as it fires at this tier, with a pip for each tier under it.
  weaponIcon(key, tier = 1) {
    this.wIcons = this.wIcons || {}; const id = key + tier; if (this.wIcons[id]) return this.wIcons[id];
    const c = document.createElement('canvas'); c.width = c.height = 96; const x = c.getContext('2d'); this.glyph(x, key, 48, 38, 34, tier);
    for (let k = 0; k < 3; k++) { x.beginPath(); x.arc(48 + (k - 1) * 20, 86, 7, 0, TAU); x.fillStyle = INK; x.fill(); x.beginPath(); x.arc(48 + (k - 1) * 20, 86, 4.6, 0, TAU); x.fillStyle = k < tier ? '#ffc82e' : '#fff'; x.fill(); }
    return (this.wIcons[id] = c.toDataURL());
  }
  // Draws a lane's label. lines: the text of each step; icons: for each line 'f', 'p', 'r' or nothing.
  drawLabel(v, g, hidden) {
    const c = v.canvas, x = c.getContext('2d'); x.clearRect(0, 0, 256, 128);
    x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round'; x.lineCap = 'round';
    const FONT = 'px ui-rounded, "Arial Rounded MT Bold", "Nunito", system-ui, sans-serif';
    const text = (t, cx, cy, px) => { x.font = '900 ' + px + FONT; x.lineWidth = px * .16; x.strokeStyle = INK; x.strokeText(t, cx, cy); x.fillStyle = '#fff'; x.fillText(t, cx, cy); };
    if (g.can) {
      if (g.broken) this.glyph(x, g.weapon, 128, 62, 54);
      else { this.glyph(x, g.weapon, 62, 64, 40); text(String(Math.ceil(g.hp)), 172, 66, g.hp >= 100 ? 70 : 88); }
      v.shown = 'can' + (g.broken ? 'x' : Math.ceil(g.hp));
    } else if (hidden) { for (const k of [-1, 0, 1]) { x.beginPath(); x.arc(128 + k * 44, 64, 15, 0, TAU); x.fillStyle = INK; x.fill(); x.beginPath(); x.arc(128 + k * 44, 64, 10, 0, TAU); x.fillStyle = '#fff'; x.fill(); } v.shown = 'hidden'; }
    else {
      const lines = gateLines(g), two = lines.length > 1;
      lines.forEach((t, i) => {
        const op = g.steps[i].op, icon = op === 'f' || op === 'p' || op === 'r', cy = two ? 34 + i * 60 : g.grow ? 56 : 66;
        const px = two ? (t.length > 4 || icon ? 50 : 58) : icon ? 62 : t.length > 4 ? 64 : t.length > 3 ? 78 : 96;
        text(t, icon ? 152 : 128, cy, px);
        if (icon) {         // what the number changes: a bolt for fire rate, a drop for pellet power, an arrow for range
          const ix = 152 - x.measureText(t).width / 2 - px * .5, k = px / 62; x.save(); x.translate(ix, cy); x.scale(k, k); x.lineWidth = 7; x.strokeStyle = INK; x.fillStyle = '#ffe14a'; x.beginPath();
          if (op === 'f') { x.moveTo(8, -30); x.lineTo(-16, 4); x.lineTo(-2, 4); x.lineTo(-10, 30); x.lineTo(18, -8); x.lineTo(2, -8); x.closePath(); }
          else if (op === 'p') { x.moveTo(0, -30); x.bezierCurveTo(22, -2, 22, 26, 0, 26); x.bezierCurveTo(-22, 26, -22, -2, 0, -30); }
          else { x.moveTo(-22, -8); x.lineTo(4, -8); x.lineTo(4, -22); x.lineTo(26, 0); x.lineTo(4, 22); x.lineTo(4, 8); x.lineTo(-22, 8); x.closePath(); }
          x.stroke(); x.fill(); x.restore();
        }
      });
      if (g.grow) { x.fillStyle = '#fff'; x.strokeStyle = INK; x.lineWidth = 6; for (const k of [-1, 0, 1]) { x.beginPath(); x.moveTo(128 + k * 30 - 10, 124); x.lineTo(128 + k * 30, 108); x.lineTo(128 + k * 30 + 10, 124); x.closePath(); x.stroke(); x.fill(); } }
      v.shown = lines.join(' ');
    }
    v.tex.needsUpdate = true;
  }
  makeGateRow(r) {
    const k = r.gates.length, lw = (r.x1 - r.x0) / k, grp = new THREE.Group(); grp.position.z = -r.d; grp.visible = false;
    const views = r.gates.map((g, gi) => {
      const o = new THREE.Group(), frame = this.mesh(lw > 4 ? 'gate2' : 'gate3');
      const pane = new THREE.Mesh(new THREE.PlaneGeometry(lw - .5, 2.9), new THREE.MeshBasicMaterial({ color: hex(this.laneColour(r, gi)), transparent: true, opacity: .5, depthWrite: false, side: THREE.DoubleSide })); pane.position.y = 1.5;
      const canvas = document.createElement('canvas'); canvas.width = 256; canvas.height = 128;
      const tex = new THREE.CanvasTexture(canvas); tex.colorSpace = THREE.SRGBColorSpace;
      const lwid = Math.min(lw - .3, 3.6), lab = new THREE.Mesh(new THREE.PlaneGeometry(lwid, lwid / 2), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, fog: false })); lab.position.set(0, 1.75, .06);
      this.own(pane, true); this.own(lab, true, true); o.add(frame, pane, lab); grp.add(o);
      let can = null;
      if (g.can) { can = this.mesh('canister'); can.scale.setScalar(1.15); can.position.z = .9; o.add(can); pane.visible = false; lab.position.set(0, 3.9, .9); lab.scale.setScalar(1.05); }
      return { g, o, pane, lab, canvas, tex, can, shown: '', pop: 0 };
    });
    this.level.add(grp);
    return { r, grp, views, lw, drawn: false, out: 0 };
  }
  stepGates(game, dt) {
    for (const G of this.gates) {
      const r = G.r, gap = r.d - game.d;
      if (gap > 125 || (r.done && G.out > .7)) { G.grp.visible = false; continue; }
      G.grp.visible = true;
      const hidden = r.hide && !game.revealed(r) && !r.done;
      const e = ease(r.swapT);
      if (r.done) G.out += dt;
      G.views.forEach((v, gi) => {
        const now = r.order.indexOf(gi), was = r.from.indexOf(gi), lane = lerp(was, now, e);
        v.o.position.x = r.x0 + (lane + .5) * G.lw; v.o.position.z = Math.sin(Math.PI * e) * (now > was ? 1.4 : now < was ? -1.4 : 0);
        v.o.position.y = r.swapT < 1 ? Math.sin(Math.PI * e) * .5 : 0;
        const g = v.g.rev || v.g, key = g.can ? 'can' + (g.broken ? 'x' : Math.ceil(g.hp)) : hidden ? 'hidden' : gateLines(g).join(' ');
        if (v.shown !== key) { const first = v.shown === ''; this.drawLabel(v, g, hidden); if (!first) v.pop = 1; }
        v.pop = Math.max(0, v.pop - dt * 5);
        let sc = 1 + v.pop * .22;
        if (v.can) {
          v.can.visible = !g.broken; if (!g.broken) { v.can.rotation.z = Math.sin(this.t * 40) * v.pop * .12; v.can.scale.setScalar(1.15 * (1 + v.pop * .08)); }
          else { v.lab.position.y = 1.9 + Math.sin(this.t * 4) * .18; sc = 1.25 + Math.sin(this.t * 6) * .08; }
          if (r.done) v.lab.material.opacity = Math.max(0, 1 - G.out * 2.4);
        } else if (r.done) { const hit = r.picked === now; sc = hit ? 1 + G.out * 1.2 : 1; v.pane.material.opacity = Math.max(0, .5 - G.out * (hit ? 1.6 : .9)); v.lab.material.opacity = Math.max(0, 1 - G.out * (hit ? 2.2 : 1.6)); v.lab.position.y = 1.75 + (hit ? G.out * 2.5 : 0); }
        else v.pane.material.opacity = .46 + .08 * Math.sin(this.t * 3 + (r.i || 0));
        v.lab.scale.setScalar((v.can ? 1.05 : 1) * sc);
      });
    }
  }

  /* ---------------------------------------------------------------- the troop */
  // Keeps the list of drawn Dabs in step with the head count.
  syncTroop(game, dt, snap) {
    const want = Math.min(game.count, this.cap), D = this.dabs;
    while (D.length < want) { const i = D.length; slot(i, _o); D.push({ x: game.x + _o.x * (snap ? 1 : .3), z: -game.d - _o.z * (snap ? 1 : .3), s: snap ? 1 : 0, ph: (i * 2.399) % TAU, k: 7 + (i * 7 % 9) }); }
    if (D.length > want) D.length = want;
  }
  // Takes n Dabs away, the ones nearest a spot in the world, with a little burst for each.
  dropNear(n, x, z, colour) {
    const D = this.dabs; n = Math.min(n, D.length);
    for (let k = 0; k < n; k++) {
      let bi = -1, bd = 1e9; for (let i = 0; i < D.length; i++) { const dx = D[i].x - x, dz = D[i].z - z, q = dx * dx + dz * dz; if (q < bd) { bd = q; bi = i; } }
      if (bi < 0) break; const p = D[bi]; this.burst(p.x, .3, p.z, colour || this.teamCol, 4, 2.2); if (k % 2 === 0) this.splat(p.x, p.z, colour || this.teamCol, .5 + Math.random() * .3);
      D[bi] = D[D.length - 1]; D.length--;
    }
  }
  // A boss's strike: the drawn Dabs whose places are inside the strips go, each with a splat where it stood.
  cutTroop(game, zones, before) {
    const D = this.dabs, step = before > D.length && D.length ? before / D.length : 1; let w = 0;
    for (let i = 0; i < D.length; i++) {
      const p = D[i], x = game.dabX(Math.floor(i * step), before); let hit = false; for (const z of zones) if (x >= z.a && x <= z.b) { hit = true; break; }
      if (hit) { this.burst(p.x, .3, p.z, this.teamCol, 3, 2.6); if (i % 2 === 0) this.splat(p.x, p.z, this.teamCol, .5 + Math.random() * .3); } else D[w++] = p;
    }
    this._lastCut = D.length - w; D.length = w;      // how many drawn Dabs the last strike took (read by the test)
  }
  stepTroop(game, dt) {
    const D = this.dabs, cx = game.x, cz = -game.d, on = game.onRoute, r = game.route();
    let lo = -HALF + .25, hi = HALF - .25;
    if (r) { const s = r.side, edge = ROUTE_X + ROUTE_HALF - .25; if (game.d < r.d0 + ROUTE_RAMP || game.d > r.d1 - ROUTE_RAMP) { if (s > 0) hi = edge; else lo = -edge; } else if (on) { if (s > 0) { lo = ROUTE_X - ROUTE_HALF + .25; hi = edge; } else { hi = -(ROUTE_X - ROUTE_HALF + .25); lo = -edge; } } }
    const R = troopR(Math.max(D.length, game.count)), width = hi - lo, sq = Math.min(1, width / (2 * R + .01)), stretch = 1 / Math.max(.45, sq);
    const pool = this.poolDab, t = this.t, run = this.mode === 'run' && game.phase !== 'lost';
    const hiLod = D.length <= 150; if (hiLod !== this.lodHi) { this.lodHi = hiLod; pool.setGeo(hiLod ? this.dabHi : this.dabLo); }
    const pulse = this.pulse;
    // With more heads than drawn Dabs, the drawn ones stand in for every few places of the real formation, so the troop is
    // drawn as wide as it is. In a boss fight each Dab keeps close to its place, so a strike is seen to take those in the strip.
    const step = game.count > D.length && D.length ? game.count / D.length : 1, tight = game.boss ? 3 : 1;
    for (let i = 0; i < D.length; i++) {
      const p = D[i]; slot(Math.floor(i * step), _o);
      let tx = cx + _o.x * sq, tz = cz - _o.z * stretch;
      if (tx < lo) tx = lo + (i % 5) * .03; else if (tx > hi) tx = hi - (i % 5) * .03;
      p.x += (tx - p.x) * Math.min(1, p.k * tight * dt); p.z += (tz - p.z) * Math.min(1, (p.k + 6) * dt);
      p.s += (1 - p.s) * Math.min(1, 9 * dt);
      const hop = run ? Math.abs(Math.sin(t * 9 + p.ph)) : Math.max(0, Math.sin(t * 5 + p.ph)) * .6;
      const dist = Math.sqrt(_o.x * _o.x + _o.z * _o.z), w = pulse * 9 - dist, bump = w > 0 && w < 1.6 ? Math.sin(w / 1.6 * Math.PI) : 0;
      const sy = (1 + .16 * (hop - .5) + bump * .45 * this.pulseSign) * p.s, sx = (1 - .1 * (hop - .5) - bump * .12 * this.pulseSign) * p.s;
      pool.put(p.x, hop * .16 + bump * .25, p.z, this.faceCam ? 0 : Math.PI + (tx - p.x) * -.35, sx, sy, sx);
    }
  }

  /* ---------------------------------------------------------------- small effects */
  burst(x, y, z, col, n = 6, speed = 3) {
    if (this.parts.length > 380) n = Math.min(n, 2);
    for (let i = 0; i < n; i++) { const a = Math.random() * TAU, u = Math.random(); this.parts.push({ x, y, z, vx: Math.cos(a) * speed * (.4 + u), vy: 2.5 + Math.random() * speed, vz: Math.sin(a) * speed * (.4 + u), life: .5 + Math.random() * .4, s: .7 + Math.random() * .9, c: col }); }
  }
  splat(x, z, col, size = 1, y = .03) { if (this.splats.length >= 190) this.splats.shift(); this.splats.push({ x, y, z, c: col, s: size, a: Math.random() * TAU, life: 7, grow: 0 }); }
  confetti(x, y, z, n = 80, spread = 4) {
    for (let i = 0; i < n && this.conf.length < 315; i++) { const a = Math.random() * TAU, u = Math.random(); this.conf.push({ x, y, z, vx: Math.cos(a) * spread * u, vy: 5 + Math.random() * 7, vz: Math.sin(a) * spread * u, rx: Math.random() * 6, ry: Math.random() * 6, wr: 4 + Math.random() * 8, life: 3.5 + Math.random() * 2, c: new THREE.Color().setHSL(Math.random(), .85, .62) }); }
  }
  stepFx(dt) {
    const P = this.parts, pp = this.poolPart; let w = 0; pp.begin();
    for (let i = 0; i < P.length; i++) { const p = P[i]; p.life -= dt; if (p.life <= 0) continue; if (p.flash) { const s = p.s * (1.2 - p.life * 4); const k = pp.put(p.x, p.y, p.z, 0, s, s, s); if (k >= 0) pp.tint(k, p.c); P[w++] = p; continue; } p.vy -= 14 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; if (p.y < .05 && !p.fall) { p.y = .05; p.vy *= -.35; p.vx *= .6; p.vz *= .6; } const s = p.s * Math.min(1, p.life * 3); const k = pp.put(p.x, p.y, p.z, 0, s, s, s); if (k >= 0) pp.tint(k, p.c); P[w++] = p; }
    P.length = w; pp.end();
    const S = this.splats, ps = this.poolSplat; w = 0; ps.begin();
    for (let i = 0; i < S.length; i++) { const p = S[i]; p.life -= dt; if (p.life <= 0) continue; p.grow = Math.min(1, p.grow + dt * 9); const s = p.s * p.grow * Math.min(1, p.life * 1.5); const k = ps.put(p.x, p.y, p.z, p.a, s, 1, s); if (k >= 0) ps.tint(k, p.c); S[w++] = p; }
    S.length = w; ps.end();
    const C = this.conf, pc = this.poolConf; w = 0; pc.begin();
    for (let i = 0; i < C.length; i++) { const p = C[i]; p.life -= dt; if (p.life <= 0) continue; p.vy -= 6 * dt; if (p.vy < -2.2) p.vy = -2.2; p.vx *= 1 - dt; p.vz *= 1 - dt; p.x += p.vx * dt + Math.sin(p.rx) * dt * .8; p.y += p.vy * dt; p.z += p.vz * dt; p.rx += p.wr * dt; p.ry += p.wr * .7 * dt;
      _m.compose(_v.set(p.x, p.y, p.z), _q.setFromEuler(_e.set(p.rx, p.ry, 0)), _s.setScalar(Math.min(1, p.life))); const k = pc.putM(_m); if (k >= 0) pc.tint(k, p.c); C[w++] = p; }
    C.length = w; pc.end();
  }

  /* ---------------------------------------------------------------- one frame of a run */
  // ev: the game's events of this frame (main.js also reads them for sound and the HUD).
  update(game, dt, ev) {
    this.t += dt; this.pulse += dt;
    if (this.slickTexs) for (const t of this.slickTexs) t.offset.y += dt * (game.slick ? 3.2 : 1.2);
    for (const e of ev) this.onEvent(game, e);
    this.syncTroop(game, dt);
    this.poolDab.begin(); this.stepTroop(game, dt);
    // strays waiting in their cages
    for (const C of this.cages) {
      const c = C.c, gap = c.d - game.d; if (gap > 110 || gap < -12) { C.m.visible = false; continue; }
      if (c.open) { C.t += dt; C.m.visible = C.t < .5; C.m.position.y = C.t * 9; C.m.rotation.y = C.t * 8; C.m.scale.setScalar(Math.max(.01, 1 - C.t * 2)); continue; }
      C.m.visible = true; C.m.rotation.y = Math.sin(this.t * 14 + c.d) * (c.hp < 4 ? .08 : 0);
      for (const s of C.strays) { const hop = Math.abs(Math.sin(this.t * 6 + s.ph)); this.poolDab.put(c.x + s.x, .12 + hop * .22, -c.d + s.z, 0, .8, .8 * (1 + .14 * (hop - .5)), .8); }
    }
    this.poolDab.end();
    // rivals
    const pr = this.poolRiv, ph = this.poolHelm; pr.begin(); ph.begin(); let rn = 0;
    for (const b of game.rivals) {
      if (b.gone || b.n <= 0) continue; const gap = b.d - game.d; if (gap > 115) continue;
      const cols = b.cols, rows = Math.ceil(b.n / cols), shake = b.clash ? .08 : 0, sp = b.sp, big = b.brute ? 1.75 : 1;
      for (let j = 0; j < b.n && rn < this.cap + 60; j++, rn++) {
        const r = Math.floor(j / cols), inRow = r === rows - 1 ? b.n - r * cols : cols, c = j - r * cols;
        const x = b.x + (c - (inRow - 1) / 2) * sp + (shake ? Math.sin(this.t * 40 + j) * shake : 0), d = b.d - r * sp - sp / 2;
        const hop = b.awake ? Math.abs(Math.sin(this.t * 7 + j * 1.3 + b.id)) : Math.max(0, Math.sin(this.t * 3 + j)) * .4, sy = 1 + .14 * (hop - .5);
        pr.put(x, hop * .13, -d, 0, big, sy * big, big); if (b.helm || b.brute) ph.put(x, hop * .13 + .3 * sy * big, -d, 0, big, big, big);
      }
    }
    pr.end(); ph.end();
    this.drawPellets(game);
    for (const H of this.hazV) {
      const h = H.h, gap = h.d - game.d; H.m.visible = gap < 120 && gap > -30;
      if (h.type === 'pin') { H.m.position.set(h.x, .55, -h.d); H.m.rotation.x = -(h.d0 - h.d) / .55; }
      else { const x = game.hazX(h) - h.cx; H.m.rotation.z = Math.asin(clamp(x / 5.9, -1, 1)); }
    }
    if (this.goldMesh) {
      const g = game.gold, m = this.goldMesh; m.visible = g.st === 'idle' || g.st === 'run';
      if (m.visible) { const hop = Math.abs(Math.sin(this.t * 10)); m.position.set(g.x, hop * .5, -g.d); m.rotation.y = g.st === 'run' ? Math.PI + Math.sin(this.t * 1.5 + g.ph) * .6 : Math.sin(this.t * 2) * .5; m.scale.set(1.35, 1.35 * (1 + .2 * (hop - .5)), 1.35); if (Math.random() < dt * 10) this.burst(g.x, .6, -g.d, this.gold, 1, 1.2); }
    }
    this.stepGates(game, dt);
    this.stepBoss(game, dt);
    this.stepFx(dt);
    this.runCamera(game, dt);
  }

  // Each weapon's shots have their own colour, size and shape.
  pelletShape(key, out) {
    const s = WEAPONS[key].size; out.w = s; out.l = key === 'streak' ? 9 : key === 'blob' || key === 'burst' ? s * 1.15 : key === 'drizzle' ? s * 2.6 : key === 'braid' ? s * 1.5 : s * 2; out.tail = key === 'streak' ? 0 : key === 'blob' ? 1.6 : key === 'drizzle' ? .9 : key === 'braid' ? 2.4 : key === 'burst' ? .8 : 1.5; return out;
  }
  drawPellets(game) {
    const pp = this.poolPel, po = this.poolPelOut, pt = this.poolTail, sh = this._sh || (this._sh = {}); pp.begin(); po.begin(); pt.begin();
    for (const p of game.pel) {
      this.pelletShape(p.w, sh); if (p.sz && p.sz !== 1) { sh.w *= p.sz; if (p.w !== 'streak') sh.l *= p.sz; }
      const col = this.wCol[p.w] || this.flickCol, yaw = Math.atan2(-p.vx, p.speed), wob = p.w === 'blob' || p.w === 'burst' ? 1 + Math.sin(this.t * 22 + p.d0) * .12 : 1;
      po.put(p.x, .58, -p.d, yaw, sh.w * 1.36 * wob, sh.w * 1.36 / wob, sh.l + sh.w * .36);
      const k = pp.put(p.x, .58, -p.d, yaw, sh.w * wob, sh.w / wob, sh.l); if (k >= 0) pp.tint(k, col);
      if (sh.tail) { const j = pt.put(p.x, .58, -p.d + sh.l * .1, yaw, sh.w, sh.w, sh.tail * Math.min(1, (p.d - p.d0) / 2 + .2)); if (j >= 0) pt.tint(j, col); }
    }
    pp.end(); po.end(); pt.end();
    // a pop of paint where the last shot left the troop
    if (game.muzzle) { const m = game.muzzle, col = this.wCol[game.weapon.key] || this.flickCol; game.muzzle = null; if (this.parts.length < 360) this.parts.push({ x: m.x, y: .6, z: -m.d - .3, vx: 0, vy: 0, vz: 0, life: .11, s: 3.2 * WEAPONS[game.weapon.key].size, c: col, flash: true }); }
  }
  // How big a pellet is on screen where the troop stands: [width, length] in CSS pixels, for a weapon and for the first version.
  pelletPx(game, key = 'flick') {
    const a = { x: 0, y: 0 }, b = { x: 0, y: 0 }, c = { x: 0, y: 0 }, z = -game.d - 2, sh = this.pelletShape(key, {});
    this.screenOf(game.x - .5, .58, z, a); this.screenOf(game.x + .5, .58, z, b); this.screenOf(game.x, .58, z - 1, c);
    const pxX = Math.abs(b.x - a.x), pxZ = Math.hypot(c.x - (a.x + b.x) / 2, c.y - (a.y + b.y) / 2);
    return { pxPerMetreAcross: +pxX.toFixed(1), now: [+(sh.w * 1.36 * .34 * pxX).toFixed(1), +((sh.l + sh.w * .36 + sh.tail) * .34 * pxZ).toFixed(1)], core: [+(sh.w * .34 * pxX).toFixed(1), +(sh.l * .34 * pxZ).toFixed(1)], v1: [+(.176 * pxX).toFixed(1), +(.418 * pxZ).toFixed(1)] };
  }

  onEvent(game, e) {
    const z = e.d != null ? -e.d : -game.d;
    if (e.t === 'gate') { this.pulse = 0; this.pulseSign = e.after >= e.before ? 1 : -1; if (e.after < e.before) this.dropNear(Math.min(this.dabs.length - Math.min(e.after, this.cap), 60), game.x, -game.d + 9); this.burst(e.x, 1.6, z, e.stat ? this.gold : this.teamLight, 14, 5); }
    else if (e.t === 'lose' && e.cut) { this.cutTroop(game, e.cut, e.before); this.shake = Math.max(this.shake, .35); }
    else if (e.t === 'lose') { const vis = Math.min(game.count, this.cap), drop = this.dabs.length - vis; if (drop > 0) this.dropNear(drop, e.x, z); else this.burst(e.x, .4, z, this.teamCol, Math.min(e.n, 10), 3); if (e.why !== 'gap') this.shake = Math.max(this.shake, .35); else for (let i = 0; i < Math.min(e.n, 8); i++) this.parts.push({ x: e.x + (Math.random() - .5) * 2, y: 0, z: z + Math.random() * 2, vx: 0, vy: -1, vz: -6, life: .5, s: 3.5, c: this.teamCol, fall: true }); }
    else if (e.t === 'clash') { const drop = this.dabs.length - Math.min(game.count, this.cap); if (drop > 0) this.dropNear(drop, e.x, z); this.burst(e.x, .4, z - .3, this.crimson, 3, 2.5); this.burst(e.x, .4, z, this.teamCol, 2, 2.5); if (Math.random() < .4) this.splat(e.x + (Math.random() - .5), z - Math.random(), Math.random() < .5 ? this.crimson : this.teamCol, .6 + Math.random() * .5); this.shake = Math.max(this.shake, .12); }
    else if (e.t === 'rhit') { const wc = this.wCol[e.w] || this.flickCol; this.burst(e.x, .45, z, e.k ? this.crimson : wc, e.k ? 5 : 2, 2.4); this.burst(e.x, .6, z, wc, e.w === 'blob' ? 8 : 2, e.w === 'blob' ? 5 : 2.5); if (e.k && Math.random() < .5) this.splat(e.x, z, this.teamCol, .45 + Math.random() * .4); }
    else if (e.t === 'chit') this.burst(e.x, 1, z, this.teamLight, 3, 2);
    else if (e.t === 'pop') this.burst(e.x, .6, z, this.wCol[e.w] || this.flickCol, 6, 4);
    else if (e.t === 'slick') { if (e.on) { this.burst(game.x, .5, -game.d, this.teamLight, 18, 6); this.shake = Math.max(this.shake, .15); } }
    else if (e.t === 'canhit') this.burst(e.x, 1.2, z + .9, this.wCol[e.w] || this.flickCol, 3, 3);
    else if (e.t === 'canbreak') { this.burst(e.x, 1.2, z + .9, hex('#cfd8e2'), 22, 6); this.burst(e.x, 1.4, z + .9, this.wCol[e.g.weapon] || this.gold, 18, 5); this.shake = Math.max(this.shake, .3); }
    else if (e.t === 'weapon') { this.pulse = 0; this.pulseSign = 1; this.burst(e.x, 1.4, z, this.wCol[e.key] || this.gold, 30, 6); }
    else if (e.t === 'clonk') this.shake = Math.max(this.shake, .25);
    else if (e.t === 'grow') { if (Math.random() < .5) this.burst(e.x, 1.4, z, this.gold, 2, 2); }
    else if (e.t === 'join') { const D = this.dabs, want = Math.min(game.count, this.cap); while (D.length < want) { const i = D.length; D.push({ x: e.x + (Math.random() - .5), z: z + (Math.random() - .5), s: .2, ph: (i * 2.399) % TAU, k: 5 + (i * 7 % 6) }); } this.burst(e.x, 1.2, z, hex('#ffe9a8'), 16, 5); this.pulse = 0; this.pulseSign = 1; }
    else if (e.t === 'gold') { this.burst(e.x, .8, z, this.gold, 40, 6); this.confetti(e.x, 1, z, 40, 3); }
    else if (e.t === 'bhit') { this.burst(e.x, 1.2 + Math.random() * 2.5, z, this.wCol[e.w] || this.teamCol, e.w === 'blob' ? 7 : 2, 3); if (this.bossV && this.bossV.flash <= 0) this.bossV.flash = 1; }
    else if (e.t === 'bossIn') this.bossV = this.makeBoss(game);
    else if (e.t === 'warn') { if (this.bossV) { this.bossV.act = e.atk; this.bossV.actT = 0; this.bossV.zone = e.zone; this.bossV.zones = e.zones; } }
    else if (e.t === 'strike') { this.shake = Math.max(this.shake, e.atk === 'stomp' ? .8 : .6); if (this.bossV) { this.bossV.strikeT = 0; this.bossV.struck = e.atk; this.bossV.zonesHit = e.zones; } for (const zn of e.zones || []) for (let i = 0; i < Math.ceil(26 / e.zones.length); i++) { const x = lerp(zn.a, zn.b, Math.random()), d = game.d - 4 + Math.random() * (BOSS_GAP + 2); this.burst(x, .2, -d, this.crimson, 1, 3.5); if (i % 3 === 0) this.splat(x, -d, this.crimson, .8 + Math.random() * .8); } }
    else if (e.t === 'summon') { if (this.bossV) { this.bossV.act = 'summon'; this.bossV.actT = 0; } this.burst(game.boss.x, 1, -(game.boss.d - 2.5), this.crimson, 24, 5); }
    else if (e.t === 'bossDown') { if (this.bossV) this.bossV.down = 0; this.slow = .22; }
  }

  /* ---------------------------------------------------------------- the boss */
  makeBoss(game) {
    const b = game.boss, grp = new THREE.Group(), sc = (b.grand ? 1.7 : 1.4);
    const mat = this.mat.clone(); mat.emissive = new THREE.Color(0xffffff); mat.emissiveIntensity = 0;
    const body = new THREE.Mesh(this.g('boss_' + b.kind), mat); body.castShadow = true;
    const info = this.info['boss_' + b.kind] || {}, ar = info.arm || [1.4, 2.4, 0];
    const arms = [-1, 1].map(s => { const piv = new THREE.Group(), a = new THREE.Mesh(this.g('boss_' + b.kind + '_arm'), mat); a.castShadow = true; a.scale.x = s; piv.add(a); piv.position.set(s * ar[0], ar[1], ar[2]); grp.add(piv); return piv; });
    grp.add(body);
    if (b.grand) { const c = info.crown || [0, 4.5, 2, 0], cr = this.mesh('hat_crown'); cr.scale.setScalar(c[2] * 3); cr.position.set(0, c[1], c[3] || 0); grp.add(cr); }
    grp.scale.setScalar(sc); grp.position.set(0, 14, -b.d); this.level.add(grp);
    this.own(body, true);
    return { grp, body, arms, mat, sc, t: 0, act: null, actT: 9, strikeT: 9, struck: null, flash: 0, down: -1, zone: null, y: 14, vy: 0, kind: b.kind };
  }
  stepBoss(game, dt) {
    const V = this.bossV, b = game && game.boss; if (!V || !b) { for (const z of this.zoneM || []) z.visible = false; return; }
    V.t += dt; V.actT += dt; V.strikeT += dt; V.flash = V.flash > 0 ? Math.max(-.6, V.flash - dt * 8) - (V.flash - dt * 8 <= 0 ? .6 : 0) : Math.min(0, V.flash + dt * 3); V.mat.emissiveIntensity = Math.max(0, V.flash) * .22;
    const g = V.grp, breathe = Math.sin(V.t * 2.4) * .03;
    // drops in at the start
    if (V.y > 0 || V.vy !== 0) { V.vy -= 40 * dt; V.y += V.vy * dt; if (V.y <= 0) { V.y = 0; if (V.vy < -6) { this.shake = Math.max(this.shake, .9); V.land = 1; for (let i = 0; i < 24; i++) this.burst(b.x + (Math.random() - .5) * 5, .2, -b.d + (Math.random() - .5) * 4, this.crimson, 1, 5); } V.vy = 0; } }
    V.land = Math.max(0, (V.land || 0) - dt * 3);
    let sy = 1 + breathe - V.land * .25, sxz = 1 - breathe * .5 + V.land * .18, y = V.y, rz = 0, up = [Math.sin(V.t * 2) * .12 - .25, Math.sin(V.t * 2 + 1) * .12 - .25], swing = [0, 0], reach = [1, 1], rx = 0, ry = 0, dz = 0;
    const side = V.zone && V.zone.a < -HALF ? 0 : 1;        // which arm sweeps: 0 is the one on the left of the screen
    if (V.down >= 0) {      // beaten: wobble, sink into a puddle
      V.down += dt; const u = clamp(V.down / 1.6, 0, 1);
      rz = Math.sin(V.down * 14) * .25 * (1 - u); sy *= 1 - .93 * ease(u); sxz *= 1 + .7 * ease(u); up[0] = up[1] = 1.2 * (1 - u);
      if (Math.random() < dt * 60 * (1 - u)) { this.burst(b.x + (Math.random() - .5) * 4, 1 + Math.random() * 3, -b.d + 1, Math.random() < .5 ? this.teamCol : this.crimson, 3, 5); this.splat(b.x + (Math.random() - .5) * 7, -b.d + (Math.random() - .5) * 6, this.teamCol, 1 + Math.random() * 1.4); }
    } else if (b.st === 'warn' && (V.act === 'stomp' || V.act === 'flood')) { const u = clamp(V.actT / (b.stT + V.actT + .001), 0, 1); y += Math.sin(u * Math.PI * .5) * 5.5; sy *= 1.12; up[0] = up[1] = 1.1; }
    else if (b.st === 'warn' && V.act === 'sweep') { const u = ease(clamp(V.actT / .5, 0, 1)); swing[side] = -.8 * u; up[side] = -.3; reach[side] = 1 + .5 * u; rz = (side ? -1 : 1) * .14 * u; }
    else if (b.st === 'warn' && V.act === 'clap') { const u = ease(clamp(V.actT / .5, 0, 1)); swing[0] = swing[1] = -.9 * u; up[0] = up[1] = -.2; reach[0] = reach[1] = 1 + .5 * u; }
    else if (b.st === 'warn' && V.act === 'needles') { ry = V.actT * 14; up[0] = up[1] = .9; sxz *= 1 + Math.sin(V.actT * 40) * .04; }
    else if (b.st === 'warn' && V.act === 'steam') { sy *= 1 - .16 * Math.abs(Math.sin(V.actT * 12)); sxz *= 1.1; rx = .28; up[0] = up[1] = .7; }
    else if (b.st === 'warn' && V.act === 'dive') { const u = ease(clamp(V.actT / .6, 0, 1)); y += 4.5 * u; rx = .55 * u; up[0] = up[1] = .9; }
    else if (b.st === 'call') { sy *= 1 + Math.sin(V.actT * 30) * .06; up[0] = up[1] = 1.3; }
    if (V.strikeT < .55 && V.down < 0) {
      const u = V.strikeT / .55;
      if (V.struck === 'stomp' || V.struck === 'flood' || V.struck === 'steam') { sy *= 1 - .3 * (1 - u); sxz *= 1 + .22 * (1 - u); }
      else if (V.struck === 'clap') { swing[0] = swing[1] = lerp(-.9, 1.45, ease(clamp(u * 2, 0, 1))); up[0] = up[1] = -.2; reach[0] = reach[1] = 1.5; }
      else if (V.struck === 'dive') { const k = Math.sin(u * Math.PI); dz = k * (BOSS_GAP - 3); y += 1.5 * (1 - k); rx = .9 * k; up[0] = up[1] = 1.2; }
      else if (V.struck === 'sweep') { swing[side] = lerp(-.8, 2.5, ease(clamp(u * 1.8, 0, 1))); up[side] = -.3; reach[side] = 1.5; }
    }
    g.position.set(b.x, y, -b.d + dz); g.scale.set(V.sc * sxz, V.sc * sy, V.sc * sxz); g.rotation.set(rx, ry, rz);
    V.arms[0].rotation.set(0, swing[0], -up[0]); V.arms[1].rotation.set(0, -swing[1], up[1]); V.arms[0].scale.setScalar(reach[0]); V.arms[1].scale.setScalar(reach[1]);
    // the warning strip on the floor
    const warn = b.zones && b.st === 'warn', flash = !warn && V.strikeT < .3 && V.zonesHit && V.down < 0, list = warn ? b.zones : flash ? V.zonesHit : [];
    this.zoneM.forEach((Z, i) => {
      const zn = list[i]; if (!zn) { Z.visible = false; return; }
      Z.visible = true; const d0 = game.d - 6, d1 = b.d - 2; Z.scale.set(zn.b - zn.a, 1, d1 - d0); Z.position.set((zn.a + zn.b) / 2, .04, -(d0 + d1) / 2);
      if (warn) { Z.material.opacity = .24 + .22 * Math.abs(Math.sin(V.actT * 9)); Z.material.color.set(0xff3355); } else { Z.material.opacity = .8 * (1 - V.strikeT / .3); Z.material.color.set(0xffffff); }
    });
  }

  /* ---------------------------------------------------------------- cameras and light */
  runCamera(game, dt) {
    const P = this.portrait, boss = game.phase === 'boss' || game.phase === 'won';
    const R = troopR(Math.min(game.count, this.cap));
    let dist = (P ? 17.5 : 13) + R * (P ? 1.1 : .9), pitch = P ? .74 : .5, ahead = P ? 7.5 : 9;
    if (boss) { dist += P ? 5 : 3; ahead += P ? 7 : 6; pitch -= P ? .1 : .12; }
    const cx = clamp(game.x, -HALF, HALF) * (P ? .5 : .35), z = -game.d;
    _v.set(cx, Math.sin(pitch) * dist, z + Math.cos(pitch) * dist - ahead * .2);
    const k = this.camSnap ? 1 : Math.min(1, dt * 3.5); this.camPos.lerp(_v, k);
    _v.set(cx * .8, .6, z - ahead); this.camAt.lerp(_v, k); this.camSnap = false;
    this.placeCamera(dt); this.light(cx, z - 14, 30);
  }
  placeCamera(dt) {
    this.shake = Math.max(0, this.shake - dt * 2.6); const s = this.shake * this.shake * .5;
    this.cam.position.set(this.camPos.x + Math.sin(this.t * 53) * s, this.camPos.y + Math.sin(this.t * 67) * s, this.camPos.z); this.cam.lookAt(this.camAt);
  }
  light(x, z, ext, y = 0) {
    this.sun.target.position.set(x, y, z); this.sun.position.copy(this.sun.target.position).addScaledVector(this.sunDir, 2.2);
    if (!this.shadows) return;
    const sc = this.sun.shadow.camera;
    if (sc.right !== ext) { sc.left = -ext; sc.right = ext; sc.top = ext; sc.bottom = -ext; sc.near = 1; sc.far = 110; sc.updateProjectionMatrix(); }
  }
  render() { this.renderer.render(this.scene, this.cam); }

  /* ---------------------------------------------------------------- the staircase finale */
  startStairs(game, res) {
    this.mode = 'stairs'; this.faceCam = false;
    const S = this.st = { res, t: 0, phase: 'gather', step: 0, left: 0, total: res.steps, dur: clamp(2.6 + res.steps * .022, 3.2, 11), climbT: 0, done: false, endT: 0, count: res.count, fast: false, pos: 0 };
    for (const p of this.dabs) { p.gx = p.x; p.gz = p.z; }
    this.towerX = 0; this.towerZ = this.stairZ0 + 1.6; this.towerY = 0; this.towerZnow = this.towerZ; for (const z of this.zoneM) z.visible = false;
    return S;
  }
  // Returns the events of this frame: {t:'tower'}, {t:'step', n}, {t:'landing', n, k}, {t:'top'} or {t:'stop'}, {t:'end'}.
  stepStairs(dt) {
    const S = this.st, out = [], D = this.dabs, pool = this.poolDab; if (!S) return out;
    if (S.fast) dt *= 3;
    this.t += dt; S.t += dt; pool.begin();
    const p = { y: 0, z: 0 }, q0 = { y: 0, z: 0 }, T = Math.max(1, Math.min(S.count, 12));
    if (this.bossV) this.stepBoss(this.game, dt);
    if (S.phase === 'gather') {
      const u = clamp(S.t / 1.3, 0, 1), e = ease(u);
      for (let i = 0; i < D.length; i++) { const q = D[i], lvl = i % T, x = lerp(q.gx, this.towerX, e), z = lerp(q.gz, this.towerZ, e), y = lerp(0, lvl * .4, e) + Math.sin(u * Math.PI) * (1.5 + (i % 7) * .3); const s = i < T ? 1 : 1 - e; if (s > .02) pool.put(x, y, z, Math.PI, s, s, s); }
      if (u >= 1) { S.phase = 'climb'; out.push({ t: 'tower' }); }
    } else {
      if (S.phase === 'climb') {
        S.climbT += dt; const u = clamp(S.climbT / S.dur, 0, 1), e = u < .5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2;
        S.pos = S.total * e; const n = Math.min(S.total, Math.floor(S.pos + 1e-6));
        while (S.step < n) { S.step++; out.push({ t: 'step', n: S.step }); if (S.step % 10 === 0) { out.push({ t: 'landing', n: S.step, k: S.step / 10 }); this.stepPos(S.step - 1, p); this.confetti(0, p.y + 1, p.z, 14, 2.5); } }
        if (u >= 1) { S.phase = 'end'; S.endT = 0; out.push({ t: S.res.top ? 'top' : 'stop' }); if (S.res.top) this.confetti(this.topPos.x, this.topPos.y + 3, this.topPos.z, 200, 7); else { this.stepPos(Math.max(0, S.total - 1), p); this.confetti(0, p.y + 1.5, p.z, 40, 3); } this.faceCam = true; }
      } else {
        S.endT += dt;
        if (S.res.top && this.chest) { this.chest.open = Math.min(1, this.chest.open + dt * 1.6); this.chest.lid.rotation.x = -ease(this.chest.open) * 1.9; if (Math.random() < dt * 14) this.confetti(this.topPos.x + (Math.random() - .5) * 5, this.topPos.y + 5, this.topPos.z + (Math.random() - .5) * 3, 5, 2); if (Math.random() < dt * 20) this.burst(this.chest.base.position.x + (Math.random() - .5), this.chest.base.position.y + 1.2, this.chest.base.position.z, this.gold, 2, 4); }
        if (S.endT > (S.res.top ? 2.6 : 1.5) && !S.done) { S.done = true; out.push({ t: 'end' }); }
      }
      // the Dabs left on the steps: only those near the tower are drawn
      const at = Math.min(S.total, S.pos), i0 = Math.max(0, S.step - 170);
      for (let i = i0; i < S.step; i++) { this.stepPos(i, p); const age = at - i, hop = Math.max(0, Math.sin(this.t * 7 + i * 1.9)) * (S.phase === 'end' ? .5 : .25), pop = clamp(age * 1.2 + .3, 0, 1); pool.put(((i * 37) % 7 - 3) * .22, p.y + hop, p.z, 0, pop, pop * (1 + hop * .3), pop); }
      // the tower: what is left of the troop, stacked, hopping from step to step
      const fi = Math.min(Math.floor(at), Math.max(0, S.total - 1)), ff = clamp(at - fi, 0, 1);
      if (fi > 0) this.stepPos(fi - 1, q0); else { q0.y = 0; q0.z = this.stairZ0 + 1.6; }
      this.stepPos(fi, p);
      let ty = lerp(q0.y, p.y, ff), tz = lerp(q0.z, p.z, ff), hopY = Math.sin(ff * Math.PI) * .35, th = Math.min(T, Math.max(0, S.count - Math.floor(at)));
      if (S.phase === 'end') { hopY = Math.abs(Math.sin(this.t * 6)) * .3; if (S.res.top) { ty = this.topPos.y + .3; tz = this.topPos.z + 1.3; th = Math.max(1, Math.min(8, S.count - S.total + 1)); } else { ty = p.y; tz = p.z; th = 0; } }
      for (let k = 0; k < th; k++) { const wob = Math.sin(this.t * 6 + k * .7) * .05 * k, sq = 1 + Math.sin(this.t * 14 + k) * .06; pool.put(this.towerX + wob + (S.phase === 'end' && S.res.top ? -2.1 : 0), ty + hopY + k * .58, tz, S.phase === 'end' ? 0 : Math.PI, 1.45, 1.45 * sq, 1.45); }
      this.towerY = ty; this.towerZnow = tz;
    }
    pool.end(); for (const pl of [this.poolRiv, this.poolHelm, this.poolPel, this.poolPelOut, this.poolTail]) { pl.begin(); pl.end(); }
    this.stepFx(dt);
    // camera: pulls back and to the side, and follows the tower up
    const ty = this.towerY, tz = this.towerZnow, P = this.portrait;
    const speed = S.phase === 'climb' ? clamp(S.total / S.dur / 14, .4, 2.2) : .6, back = (P ? 11 : 9) + speed * (P ? 4.5 : 3.5);
    _v.set(P ? 5.5 : 8.5, ty + 4.2 + speed * 1.4, tz + back); this.camPos.lerp(_v, Math.min(1, dt * 2.2));
    _v.set(0, ty + 1.6 - (S.phase === 'end' ? (P ? 2.6 : .4) : 0), tz - (S.phase === 'end' ? 1 : 3.5)); this.camAt.lerp(_v, Math.min(1, dt * 4));
    this.placeCamera(dt); this.light(0, tz - 4, 26, ty);
    return out;
  }

  /* ---------------------------------------------------------------- the title scene */
  buildTitle() {
    this.clearLevel(); this.mode = 'title'; this.setLook('studio'); this.game = null;
    const L = LOOK.studio, gt = pattern(L.ground[0], L.ground[1], L.ground[2]);
    const ground = this.own(new THREE.Mesh(this.quadGeo([[-90, 90, 60, -160, GROUND_Y]]), new THREE.MeshStandardMaterial({ map: gt, roughness: .95 })), true, true); ground.receiveShadow = true; this.level.add(ground);
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(5.2, 5.6, .6, 40), new THREE.MeshStandardMaterial({ color: hex('#fff8ea'), roughness: .9 })); disc.position.y = -.3; disc.receiveShadow = true; disc.castShadow = true; this.level.add(this.own(disc, true));
    const ring = new THREE.Mesh(new THREE.RingGeometry(4.1, 4.6, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: hex('#ffc233') })); ring.position.y = .02; this.level.add(this.own(ring, true));
    const g2 = this.mesh('gate2'); g2.position.set(0, 0, -3.2); this.level.add(g2);
    const pane = new THREE.Mesh(new THREE.PlaneGeometry(4.5, 2.9), new THREE.MeshBasicMaterial({ color: hex('#2f9bff'), transparent: true, opacity: .45, depthWrite: false })); pane.position.set(0, 1.5, -3.2); this.level.add(this.own(pane, true));
    const names = Object.keys(this.info).filter(k => this.info[k].group === 'scenery' && this.info[k].world === 'studio');
    names.forEach((nm, i) => { const a = -1.9 + i * (3.8 / Math.max(1, names.length - 1)), m = this.mesh(nm), r = 12.5 + (i % 2) * 3; m.position.set(Math.sin(a) * r, GROUND_Y, -Math.cos(a) * r + 1); m.rotation.y = -a * .6; this.level.add(m); });
    this.titleDabs = []; for (let i = 0; i < 26; i++) { slot(i, _o); this.titleDabs.push({ x: _o.x * 2.4, z: _o.z * 2.1 + .4, ph: i * 1.3 }); }
    this.titleRiv = [[-3.6, -1.2], [3.7, -1.0], [3.0, -2.1]];
    if (this.poolDab) { this.poolDab.setGeo(this.dabHi); this.lodHi = true; }
    this.camSnap = true;
  }
  stepTitle(dt) {
    this.t += dt; const pool = this.poolDab, t = this.t; pool.begin();
    for (const p of this.titleDabs) { const hop = Math.pow(Math.max(0, Math.sin(t * 4 + p.ph)), 2); pool.put(p.x, hop * .5, p.z, Math.sin(t * .8 + p.ph) * .5, 1, 1 + .2 * (hop - .3), 1); }
    pool.end();
    const pr = this.poolRiv; pr.begin(); for (const [x, z] of this.titleRiv) { const hop = Math.abs(Math.sin(t * 3 + x)); pr.put(x, hop * .1, z, x < 0 ? .6 : -.6, 1, 1, 1); } pr.end();
    for (const pl of [this.poolHelm, this.poolPel, this.poolPelOut, this.poolTail]) { pl.begin(); pl.end(); } this.stepFx(dt);
    const P = this.portrait, a = Math.sin(t * .25) * .35, dist = P ? 15 : 10.5;
    this.camPos.set(Math.sin(a) * dist, P ? 6.4 : 4.4, Math.cos(a) * dist); this.camAt.set(0, P ? -1.4 : -.6, 0); this.placeCamera(dt); this.light(0, 0, 18);
  }

  /* ---------------------------------------------------------------- pictures of models for the menus */
  // Returns a data URL: the model seen from the front, a little above. opts: { colour, hat, yaw, crown, arm }
  thumb(name, px = 160, opts = {}) {
    if (!this.ready) return '';
    const key = name + px + JSON.stringify(opts); this.thumbs = this.thumbs || {}; if (this.thumbs[key]) return this.thumbs[key];
    const sc = new THREE.Scene(), grp = new THREE.Group(); sc.add(grp);
    sc.add(new THREE.HemisphereLight(0xffffff, 0xd8c8b8, 1.7)); const sun = new THREE.DirectionalLight(0xffffff, 2); sun.position.set(-3, 6, 5); sc.add(sun);
    const geo = name === 'dab' ? this.dabGeo('dab', opts.colour || 'teal', opts.hat) : this.g(name);
    grp.add(new THREE.Mesh(geo, this.mat));
    if (opts.arm && this.geo[name + '_arm']) { const ar = (this.info[name] || {}).arm || [1.4, 2.4, 0]; for (const s of [-1, 1]) { const a = new THREE.Mesh(this.geo[name + '_arm'], this.mat); a.scale.x = s; a.position.set(s * ar[0], ar[1], ar[2]); grp.add(a); } }
    if (opts.crown) { const c = (this.info[name] || {}).crown || [0, 4.5, 2, 0], cr = new THREE.Mesh(this.g('hat_crown'), this.mat); cr.scale.setScalar(c[2] * 3); cr.position.set(0, c[1], c[3] || 0); grp.add(cr); }
    grp.rotation.y = opts.yaw == null ? .45 : opts.yaw;
    const box = new THREE.Box3().setFromObject(grp), size = box.getSize(new THREE.Vector3()), mid = box.getCenter(new THREE.Vector3()), r = Math.max(size.x, size.y, size.z) * .62;
    const cam = new THREE.OrthographicCamera(-r, r, r, -r, .1, 100); cam.position.set(mid.x, mid.y + r * .9, mid.z + r * 4); cam.lookAt(mid);
    const rt = new THREE.WebGLRenderTarget(px, px), R = this.renderer, old = R.getRenderTarget();
    rt.texture.colorSpace = THREE.SRGBColorSpace; R.setRenderTarget(rt); R.setClearColor(0x000000, 0); R.clear(); R.render(sc, cam);
    const buf = new Uint8Array(px * px * 4); R.readRenderTargetPixels(rt, 0, 0, px, px, buf); R.setRenderTarget(old); rt.dispose();
    const c = document.createElement('canvas'); c.width = c.height = px; const x = c.getContext('2d'), im = x.createImageData(px, px);
    for (let y = 0; y < px; y++) im.data.set(buf.subarray((px - 1 - y) * px * 4, (px - y) * px * 4), y * px * 4);
    x.putImageData(im, 0, 0); return (this.thumbs[key] = c.toDataURL());
  }
}
