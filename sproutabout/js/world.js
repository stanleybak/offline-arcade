// Sproutabout: everything drawn in 3D. The run's state comes from game.js; this file only shows it.
// World x is the game's x, world z is minus the distance along the path, y is up. The path's top is y = 0.
import * as THREE from '../vendor/three.module.js';
import { HALF, FLY, RUNGS, fmt, stageOf, auraOf, sizeOf, clamp, mulberry } from './game.js';
import { POTS, BLOOMS, WORLDS } from './levels.js';

const lerp = (a, b, t) => a + (b - a) * t, ease = t => t * t * (3 - 2 * t), TAU = Math.PI * 2;
const hex = c => new THREE.Color(c);
const FONT = '900 96px ui-rounded,"SF Pro Rounded","Hiragino Maru Gothic ProN","Nunito","Baloo 2","Segoe UI",system-ui,sans-serif';
export const PEST_Z = 10, GATE_Z = 14.5, TRELLIS_Z = 27;
const TOP_H = [.36, .58, .8, 1, 1.15, 1.5, 1.9], CHUNK = 48;

// The look of each world: sky, fog, ground and path patterns, lights, what stands beside the path.
const LOOK = {
  beds: { sky: ['#5fb6ff', '#e6f7ff'], fog: '#d4efff', ground: ['soil', '#8f6240', '#7a5034'], track: ['planks', '#efd39a', '#deba7c'], curb: '#b97f4c', sun: '#fff0cc', sunI: 3.3, hemi: ['#eaf6ff', '#b89a6a'], hemiI: 1.9, rim: '#bfe4ff',
    side: ['sc_cabbage', 'sc_carrot', 'sc_pumpkin', 'sc_trowel', 'sc_boot', 'sc_cabbage', 'sc_carrot'], line: 'sc_fence', lineX: 17, dress: ['grass_a', 'grass_b', 'daisy', 'clover', 'pebble', 'grass_a', 'tulip'] },
  glass: { sky: ['#a8e6d4', '#fbfff0'], fog: '#e2f8e6', ground: ['gravel', '#d8cdb4', '#c8bba0'], track: ['tiles', '#eaa67e', '#d98f66'], curb: '#9aa8b6', sun: '#fff4d0', sunI: 3.0, hemi: ['#f0fff4', '#c4b690'], hemiI: 2.1, rim: '#d8fff0',
    side: ['sc_potstack', 'sc_tray', 'sc_tomato', 'sc_cactus', 'sc_tomato', 'sc_tray'], arch: 'sc_rib', archGap: 38, dress: ['pebble', 'fern', 'grass_a', 'mushroom', 'pebble', 'clover', 'fern'] },
  pond: { sky: ['#ffb877', '#fff1cf'], fog: '#ffe2bd', ground: ['water', '#4fb0d8', '#3f9ccc'], track: ['planks', '#dcbc8e', '#c9a676'], curb: '#8a5a38', sun: '#ffd9a0', sunI: 3.2, hemi: ['#fff0d8', '#7ab4c0'], hemiI: 1.8, rim: '#ffd0a0',
    side: ['sc_reeds', 'sc_rock', 'sc_lilybig', 'sc_reeds', 'sc_frog', 'sc_lilybig', 'sc_duck', 'sc_reeds'], water: true, dress: ['reed_small', 'reed_small', 'lily', 'reed_small'] },
  hedge: { sky: ['#58b0ff', '#dcf3ff'], fog: '#c8ebff', ground: ['hedge', '#4f9a4e', '#418644'], track: ['stone', '#f0e7ce', '#dccfae'], curb: '#3f9a48', sun: '#fff8d8', sunI: 3.3, hemi: ['#eaf8ff', '#8cbc7a'], hemiI: 1.9, rim: '#d0f0ff',
    side: ['sc_ball', 'sc_spiral', 'sc_birdbath', 'sc_gnome', 'sc_ball', 'sc_spiral'], arch: 'sc_rosearch', archGap: 64, line: 'sc_hedgewall', lineX: 18, dress: ['daisy', 'tulip', 'grass_b', 'fern', 'clover', 'daisy', 'grass_a'] },
  roof: { sky: ['#15133c', '#4c3f8c'], fog: '#2f2964', ground: ['slate', '#3f4a78', '#343e68'], track: ['planks', '#bba8cc', '#a794bb'], curb: '#6e58c9', sun: '#c8d2ff', sunI: 2.6, hemi: ['#a8a8ff', '#463f74'], hemiI: 2.0, rim: '#ffd9a0',
    side: ['sc_chimney', 'sc_lantern', 'sc_planter', 'sc_tank', 'sc_skylight', 'sc_lantern', 'sc_planter'], line: 'sc_bulbs', lineX: 9.5, night: true, dress: ['grass_a', 'mushroom', 'fern', 'pebble', 'tulip', 'grass_b'] },
};

function canvasTex(c, repeat) { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; } return t; }
function pattern(kind, a, b) {
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d');
  g.fillStyle = a; g.fillRect(0, 0, 256, 256);
  let s = 12345; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  if (kind === 'planks') {
    for (let i = 0; i < 4; i++) { g.fillStyle = i % 2 ? b : a; g.fillRect(0, i * 64, 256, 64); g.fillStyle = 'rgba(60,30,10,.26)'; g.fillRect(0, i * 64, 256, 3); g.fillStyle = 'rgba(255,255,255,.2)'; g.fillRect(0, i * 64 + 3, 256, 2); const x = rnd() * 256; g.fillStyle = 'rgba(60,30,10,.22)'; g.fillRect(x, i * 64, 3, 64); g.beginPath(); g.arc((x + 90) % 256, i * 64 + 30, 4, 0, TAU); g.fill(); }
    g.strokeStyle = 'rgba(90,50,20,.12)'; g.lineWidth = 2; for (let i = 0; i < 34; i++) { const x = rnd() * 256, y = rnd() * 256; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 30 + rnd() * 60, y + (rnd() - .5) * 4); g.stroke(); }
  } else if (kind === 'tiles') { for (let r = 0; r < 4; r++) for (let q = 0; q < 4; q++) { g.fillStyle = (q + r) % 2 ? b : a; rr(g, q * 64 + 2, r * 64 + 2, 60, 60, 7); g.fill(); g.fillStyle = 'rgba(255,255,255,.16)'; rr(g, q * 64 + 6, r * 64 + 6, 52, 8, 4); g.fill(); } }
  else if (kind === 'stone') { for (let i = 0; i < 34; i++) { g.fillStyle = rnd() < .5 ? b : 'rgba(255,255,255,.4)'; const x = rnd() * 256, y = rnd() * 256, r = 12 + rnd() * 22; g.beginPath(); g.ellipse(x, y, r, r * .72, rnd() * 3, 0, TAU); g.fill(); } }
  else if (kind === 'soil') { for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? b : 'rgba(0,0,0,.08)'; g.fillRect(0, i * 32, 256, 14); } for (let i = 0; i < 300; i++) { g.fillStyle = rnd() < .5 ? 'rgba(40,20,8,.25)' : 'rgba(255,220,170,.18)'; g.beginPath(); g.arc(rnd() * 256, rnd() * 256, 1.5 + rnd() * 3.5, 0, TAU); g.fill(); } }
  else if (kind === 'gravel') { for (let i = 0; i < 520; i++) { g.fillStyle = ['rgba(255,255,255,.35)', b, 'rgba(90,80,60,.2)'][i % 3]; g.beginPath(); g.ellipse(rnd() * 256, rnd() * 256, 3 + rnd() * 5, 2 + rnd() * 4, rnd() * 3, 0, TAU); g.fill(); } }
  else if (kind === 'hedge') { for (let i = 0; i < 620; i++) { g.fillStyle = ['rgba(180,232,110,.42)', b, 'rgba(20,80,40,.3)'][i % 3]; g.beginPath(); g.ellipse(rnd() * 256, rnd() * 256, 3 + rnd() * 4, 6 + rnd() * 6, rnd() * 3, 0, TAU); g.fill(); } }
  else if (kind === 'water') { g.fillStyle = b; for (let i = 0; i < 12; i++) { g.globalAlpha = .4; g.beginPath(); g.ellipse(rnd() * 256, rnd() * 256, 30 + rnd() * 30, 10 + rnd() * 8, 0, 0, TAU); g.fill(); } g.globalAlpha = 1; g.strokeStyle = 'rgba(255,255,255,.42)'; g.lineWidth = 3; g.lineCap = 'round'; for (let i = 0; i < 30; i++) { const x = rnd() * 256, y = rnd() * 256, w = 14 + rnd() * 40; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + w / 2, y - 6, x + w, y); g.stroke(); } }
  else if (kind === 'slate') { for (let r = 0; r < 4; r++) for (let q = -1; q < 4; q++) { const x = q * 64 + (r % 2) * 32, y = r * 64; g.fillStyle = (q + r) % 2 ? b : a; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 64, y); g.lineTo(x + 64, y + 46); g.quadraticCurveTo(x + 32, y + 70, x, y + 46); g.closePath(); g.fill(); g.strokeStyle = 'rgba(10,10,40,.3)'; g.lineWidth = 3; g.stroke(); } }
  return canvasTex(c, true);
}
function skyTexture(top, bottom, night) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 512; const g = c.getContext('2d'), gr = g.createLinearGradient(0, 0, 0, 512);
  gr.addColorStop(0, top); gr.addColorStop(.58, bottom); gr.addColorStop(1, bottom); g.fillStyle = gr; g.fillRect(0, 0, 256, 512);
  if (night) {
    let s = 77; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 110; i++) { g.fillStyle = `rgba(255,255,${200 + rnd() * 55 | 0},${.4 + rnd() * .6})`; g.beginPath(); g.arc(rnd() * 256, rnd() * 300, .6 + rnd() * 1.5, 0, TAU); g.fill(); }
    const m = g.createRadialGradient(188, 92, 4, 188, 92, 80); m.addColorStop(0, 'rgba(255,250,210,.6)'); m.addColorStop(1, 'rgba(255,250,210,0)'); g.fillStyle = m; g.fillRect(90, 0, 166, 190);
    g.fillStyle = '#fff6c8'; g.beginPath(); g.arc(188, 92, 26, 0, TAU); g.fill(); g.fillStyle = 'rgba(220,200,150,.5)'; g.beginPath(); g.arc(180, 86, 6, 0, TAU); g.arc(196, 100, 4, 0, TAU); g.fill();
  } else { const m = g.createRadialGradient(60, 250, 4, 60, 250, 170); m.addColorStop(0, 'rgba(255,250,220,.75)'); m.addColorStop(1, 'rgba(255,250,220,0)'); g.fillStyle = m; g.fillRect(0, 60, 256, 380); }
  return canvasTex(c);
}
function rr(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
const TAG = { same: ['#ffd53f', '#fff8d0', '#5a3200'], small: ['#ffffff', '#cfe6bd', '#2f4a2a'], big: ['#5b2a72', '#2e1040', '#ffffff'], op: ['#2fa8ee', '#e0f6ff', '#ffffff'], bad: ['#e8483f', '#ffd9d0', '#ffffff'] };
function fitText(g, text, maxW, px) { g.font = FONT.replace('96px', px + 'px'); const w = g.measureText(text).width; if (w > maxW) g.font = FONT.replace('96px', Math.floor(px * maxW / w) + 'px'); }
function softDot(inner, outer) { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), gr = g.createRadialGradient(64, 64, 2, 64, 64, 62); gr.addColorStop(0, inner); gr.addColorStop(1, outer); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); return canvasTex(c); }
function ringTex(col, w = 14) { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'); g.strokeStyle = col; g.lineWidth = w; g.beginPath(); g.arc(64, 64, 52, 0, TAU); g.stroke(); return canvasTex(c); }

// A crowd drawn as one instanced mesh.
class Pool {
  constructor(parent, geo, mat, cap, shadow, colours) {
    this.mesh = new THREE.InstancedMesh(geo, mat, cap); this.cap = cap; this.n = 0; this.a = this.mesh.instanceMatrix.array;
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.mesh.frustumCulled = false; this.mesh.castShadow = !!shadow; this.mesh.receiveShadow = false; this.mesh.count = 0;
    if (colours) { this.mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3).fill(1), 3); this.mesh.instanceColor.setUsage(THREE.DynamicDrawUsage); this.c = this.mesh.instanceColor.array; }
    parent.add(this.mesh);
  }
  begin() { this.n = 0; }
  put(x, y, z, yaw, sx, sy, sz) {
    if (this.n >= this.cap) return -1;
    const a = this.a, o = this.n * 16, c = Math.cos(yaw), s = Math.sin(yaw);
    a[o] = sx * c; a[o + 1] = 0; a[o + 2] = -sx * s; a[o + 3] = 0; a[o + 4] = 0; a[o + 5] = sy; a[o + 6] = 0; a[o + 7] = 0;
    a[o + 8] = sz * s; a[o + 9] = 0; a[o + 10] = sz * c; a[o + 11] = 0; a[o + 12] = x; a[o + 13] = y; a[o + 14] = z; a[o + 15] = 1;
    return this.n++;
  }
  tint(i, r, g, b) { if (i < 0) return; const c = this.c, o = i * 3; c[o] = r; c[o + 1] = g; c[o + 2] = b; }
  end() { this.mesh.count = this.n; this.mesh.instanceMatrix.needsUpdate = true; if (this.c) this.mesh.instanceColor.needsUpdate = true; }
}

const _v = new THREE.Vector3(), _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _s = new THREE.Vector3();

export class World {
  constructor(canvas) {
    this.canvas = canvas;
    const r = this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap; r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.12; r.outputColorSpace = THREE.SRGBColorSpace;
    const coarse = window.matchMedia && matchMedia('(pointer: coarse)').matches;
    this.quality = coarse ? 2 : 3; this.w = 300; this.h = 300;
    this.scene = new THREE.Scene();
    this.cam = new THREE.PerspectiveCamera(58, 1, .5, 380);
    this.hemi = new THREE.HemisphereLight(0xffffff, 0xc9b08a, 2); this.scene.add(this.hemi);
    this.sun = new THREE.DirectionalLight(0xfff4d6, 3); this.sun.castShadow = true; this.sun.shadow.bias = -.0004; this.sun.shadow.normalBias = .03; this.sun.shadow.radius = 3;
    this.scene.add(this.sun); this.scene.add(this.sun.target); this.sunDir = new THREE.Vector3(-13, 24, 11);
    this.rim = new THREE.DirectionalLight(0xbfe4ff, 1.5); this.scene.add(this.rim); this.scene.add(this.rim.target);      // from behind, to edge the characters
    this.uTime = { value: 0 };
    const sway = (mat, y0, amp, key) => { mat.onBeforeCompile = sh => { sh.uniforms.uTime = this.uTime; sh.vertexShader = 'uniform float uTime;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>\n float sw = max(0.0, position.y - ${y0.toFixed(2)});\n #ifdef USE_INSTANCING\n vec4 wp0 = instanceMatrix * vec4(position, 1.0);\n #else\n vec4 wp0 = modelMatrix * vec4(position, 1.0);\n #endif\n transformed.x += sin(uTime * 2.3 + wp0.x * 1.7 + wp0.z * 1.3) * sw * ${amp.toFixed(3)};\n transformed.z += cos(uTime * 1.9 + wp0.z * 1.1 + wp0.x) * sw * ${(amp * .6).toFixed(3)};`); }; mat.customProgramCacheKey = () => key; return mat; };
    this.mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .68, metalness: 0 });
    this.spMat = sway(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .5, metalness: 0 }), .52, .1, 'sp');            // Sprouts: leaves sway above the pot
    this.potMat_ = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .32, metalness: 0, emissive: 0xffffff, emissiveIntensity: 0 });      // my glazed pot
    this.topMat = sway(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .5, metalness: 0, emissive: 0xffffff, emissiveIntensity: 0 }), .02, .12, 'top');
    this.dressMat = sway(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .8, metalness: 0 }), .05, .16, 'dress');
    this.geo = {}; this.info = {}; this.ready = false;
    this.level = new THREE.Group(); this.scene.add(this.level);
    this.fx = new THREE.Group(); this.scene.add(this.fx);
    this.t = 0; this.shake = 0; this.punch = 0; this.camPos = new THREE.Vector3(0, 7, 10); this.camAt = new THREE.Vector3(0, 1, -6); this.camSnap = true;
    this.skin = { pot: 'clay', bloom: 'pink' }; this.mode = 'none'; this.slow = 1; this.slowT = 0;
    this.texCache = new Map(); this.matCache = new Map(); this.parts = []; this.rings = []; this.vis = []; this.followers = []; this.zoneV = []; this.clouds = [];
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
    this.makeShared(); this.setSkin(this.skin.pot, this.skin.bloom);
    this.ready = true;
  }
  g(name) { return this.geo[name] || (this.geo[name] = new THREE.BoxGeometry(.01, .01, .01)); }
  has(name) { return !!this.info[name]; }
  mesh(name, shadow = true, mat) { const m = new THREE.Mesh(this.g(name), mat || this.mat); m.castShadow = shadow; m.receiveShadow = true; return m; }
  // A copy of a geometry with key colours swapped (from: key names; to: css colours). The models keep their baked
  // shade in the colour's alpha; it is applied here to the swapped colours, which the bake leaves exact.
  recolour(geo, from, to) {
    const g = geo.clone(), col = g.attributes.color.clone(), a = col.array, n = col.itemSize, k = col.normalized ? 1 : 255;
    const f = from.map(key => this.keys[key]), t = to.map(c => { const q = hex(c); return [q.r, q.g, q.b]; });
    for (let i = 0; i < a.length; i += n) for (let j = 0; j < f.length; j++) {
      if (Math.abs(a[i] * k - f[j][0]) < 2 && Math.abs(a[i + 1] * k - f[j][1]) < 2 && Math.abs(a[i + 2] * k - f[j][2]) < 2) {
        const ao = n > 3 ? .6 + .4 * Math.min(1, a[i + 3] * k / 215) : 1;
        a[i] = Math.round(t[j][0] * 255 * ao) / k; a[i + 1] = Math.round(t[j][1] * 255 * ao * (.9 + .1 * ao)) / k; a[i + 2] = Math.round(t[j][2] * 255 * ao) / k; break;
      }
    }
    g.setAttribute('color', col); return g;
  }
  potGeo(potKey, lo) { const P = POTS.find(p => p.key === potKey) || POTS[0]; return this.recolour(this.g(lo ? 'pot_lo' : 'pot'), ['pot', 'potDark', 'potLight'], P.c); }
  topGeo(stage, bloomKey) { const B = BLOOMS.find(p => p.key === bloomKey) || BLOOMS[0]; return this.recolour(this.g('top' + stage), ['bloom', 'bloomDark', 'bloomLight'], B.c); }
  sproutGeo(stage, potKey, bloomKey, lo) { return this.utils.mergeGeometries([this.potGeo(potKey, lo), this.topGeo(stage, bloomKey).translate(0, .5, 0)]); }
  setSkin(pot, bloom) {
    this.skin = { pot, bloom }; if (!this.utils) return;
    this.mePot = this.potGeo(pot, false); this.meTop = []; this.folGeo = [];
    for (let s = 0; s <= 6; s++) { this.meTop.push(this.topGeo(s, bloom)); this.folGeo.push(this.sproutGeo(s, pot, bloom, true)); }
    const B = BLOOMS.find(p => p.key === bloom) || BLOOMS[0]; this.bloomCols = B.c.map(hex);
    if (this.me) { this.me.pot.geometry = this.mePot; this.me.top.geometry = this.meTop[this.me.stage]; }
    for (const f of this.followers) f.body.geometry = this.folGeo[f.stage];
  }

  makeShared() {
    const S = this.scene;
    this.wildGeo = []; for (let s = 0; s <= 6; s++) this.wildGeo.push(this.sproutGeo(s, 'clay', 'pink', false));
    this.pSp = this.wildGeo.map(g => new Pool(S, g, this.spMat, 40, true));
    this.pBrow = new Pool(S, this.g('brows'), this.mat, 60, false);
    this.pPk = new Pool(S, this.g('packet'), this.mat, 90, true);
    this.pPad = new Pool(S, this.g('lilypad'), this.mat, 420, false); this.pPad.mesh.receiveShadow = true;
    this.pHedge = new Pool(S, this.g('hedge'), this.mat, 260, true); this.pHedge.mesh.receiveShadow = true;
    this.pLily = new Pool(S, this.g('lily'), this.mat, 60, false);
    const pg = new THREE.SphereGeometry(.5, 6, 4); pg.scale(1, .4, .7);
    this.pPart = new Pool(S, pg, new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }), 520, false, true);
    this.pDrop = new Pool(S, new THREE.SphereGeometry(.5, 5, 4), new THREE.MeshBasicMaterial({ color: 0xcdeeff, transparent: true, opacity: .9, toneMapped: false }), 160, false);
    this.pDot = new Pool(S, new THREE.SphereGeometry(.5, 6, 5), new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }), 40, false, true);
    const dg = this.ringGeo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
    this.pGlow = new Pool(S, dg, new THREE.MeshBasicMaterial({ map: softDot('rgba(255,255,255,.95)', 'rgba(255,255,255,0)'), transparent: true, depthWrite: false, toneMapped: false }), 80, false, true);
    this.pShadow = new Pool(S, dg, new THREE.MeshBasicMaterial({ map: softDot('rgba(20,30,10,.42)', 'rgba(20,30,10,0)'), transparent: true, depthWrite: false }), 90, false);
    this.ringMat = new THREE.MeshBasicMaterial({ map: ringTex('#ffffff'), transparent: true, depthWrite: false, toneMapped: false });
    // me: pot, the plant on it (two, so that a new stage can unfurl as the old one folds), number plate, eyelids, ladybirds
    const grp = new THREE.Group(), pot = new THREE.Mesh(this.g('pot'), this.potMat_); pot.castShadow = true; grp.add(pot);
    const top = new THREE.Mesh(this.g('top0'), this.topMat); top.castShadow = true; top.position.y = .5; grp.add(top);
    const old = new THREE.Mesh(this.g('top0'), this.topMat); old.position.y = .5; old.visible = false; grp.add(old);
    const lab = () => { const l = new THREE.Mesh(new THREE.PlaneGeometry(.4, .2), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false })); l.position.set(0, .21, .336); l.rotation.x = -.15; return l; };
    const label = lab(); label.position.z = -.336; label.rotation.set(.15, Math.PI, 0); grp.add(label); const label2 = lab(); label2.material = label.material; grp.add(label2);       // on the back: I run away from the camera
    const lids = this.has('lids') ? new THREE.Mesh(this.g('lids'), this.potMat_) : null; if (lids) { lids.visible = false; grp.add(lids); }
    const lady = [0, 1].map(i => { const m = this.mesh('ladybird', false); m.scale.setScalar(2.4); m.position.set(i ? .22 : -.22, .5, -.24); m.rotation.y = i ? 2.6 : -2.6; m.visible = false; grp.add(m); return m; });
    const aura = new THREE.Mesh(dg, new THREE.MeshBasicMaterial({ map: softDot('rgba(255,236,150,.9)', 'rgba(255,236,150,0)'), transparent: true, depthWrite: false, toneMapped: false })); aura.position.y = .04; aura.visible = false; grp.add(aura);
    this.me = { grp, pot, top, old, label, label2, lids, lady, aura, stage: 0, s: 1, sv: 0, unf: 1, squash: 0, flash: 0, text: '', x: 0, vx: 0, y: 0, tilt: 0, wilt: 0, lean: 0, trail: 0, blink: 2, air: false }; S.add(grp);
    for (let i = 0; i < 5; i++) {
      const g = new THREE.Group(), b = new THREE.Mesh(this.g('pot_lo'), this.spMat); b.castShadow = true; g.add(b);
      const l = lab(); l.position.z = -.336; l.rotation.set(.15, Math.PI, 0); g.add(l);
      g.visible = false; S.add(g); this.followers.push({ grp: g, body: b, label: l, stage: 0, v: 0, x: 0, z: 0, s: 0 });
    }
    this.hist = new Float32Array(240); this.histI = 0; this.freeTag = []; this.freeLab = []; this.labGeo = new THREE.PlaneGeometry(.4, .2);
    this.aimRing = new THREE.Mesh(dg, new THREE.MeshBasicMaterial({ map: ringTex('#ffffff', 18), transparent: true, depthWrite: false, toneMapped: false })); this.aimRing.visible = false; S.add(this.aimRing);
    this.weak = new THREE.Sprite(new THREE.SpriteMaterial({ map: ringTex('#fff36b', 20), transparent: true, depthWrite: false, depthTest: false, toneMapped: false })); this.weak.visible = false; S.add(this.weak);
    this.seed = this.mesh('seedpod'); this.seed.visible = false; this.seed.scale.setScalar(1.8); S.add(this.seed);
    if (this.has('cloud')) { const cm = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, fog: false, emissive: 0xffffff, emissiveIntensity: .55 }); const cg = this.g('cloud').clone(); cg.deleteAttribute('normal'); cg.deleteAttribute('color'); const cgs = this.utils.mergeVertices(cg, .01); cgs.computeVertexNormals(); cm.vertexColors = false; cm.color.set(0xffffff); for (let i = 0; i < 7; i++) { const c = new THREE.Mesh(cgs, cm); c.userData = { x: (i * 37 % 100 - 50) * 1.5, y: 30 + (i * 13 % 16), z: 70 + i * 16, v: .6 + (i % 3) * .3, s: 1.4 + (i % 4) * .5 }; c.scale.setScalar(c.userData.s); S.add(c); this.clouds.push(c); } }
  }

  /* ---------------------------------------------------------------- quality and size */
  applyQuality() {
    const q = this.quality, r = this.renderer;
    this.dpr = Math.min(window.devicePixelRatio || 1, [1, 1.25, 1.5, 2][q]) * (q === 0 ? .8 : 1);
    this.shadows = q >= 1; r.shadowMap.enabled = this.shadows; this.sun.castShadow = this.shadows; this.density = [.3, .55, .8, 1][q];
    const size = q >= 3 ? 2048 : 1024; if (this.sun.shadow.mapSize.x !== size) { this.sun.shadow.mapSize.set(size, size); if (this.sun.shadow.map) { this.sun.shadow.map.dispose(); this.sun.shadow.map = null; } }
    r.setPixelRatio(this.dpr); r.setSize(this.w, this.h, false);
    this.scene.traverse(o => { if (o.material && !Array.isArray(o.material)) o.material.needsUpdate = true; });
  }
  lowerQuality() { if (this.quality <= 0) return false; this.quality--; this.applyQuality(); return true; }
  resize(w, h) {
    if (w === this.w && h === this.h) return;
    this.w = w; this.h = h; this.renderer.setPixelRatio(this.dpr); this.renderer.setSize(w, h, false);
    this.cam.aspect = w / h; this.portrait = h > w * 1.05;
    this.cam.fov = this.portrait ? 66 : w / h > 1.5 ? 44 : 54; this.cam.updateProjectionMatrix();
  }
  screenOf(x, y, z, out) { _v.set(x, y, z).project(this.cam); out.x = (_v.x * .5 + .5) * this.w; out.y = (-_v.y * .5 + .5) * this.h; out.on = _v.z < 1; return out; }
  perf() { const i = this.renderer.info.render; return { calls: i.calls, triangles: i.triangles, quality: this.quality, dpr: this.dpr, shadows: this.shadows }; }

  /* ---------------------------------------------------------------- textures made on the fly */
  tex(key, make) {
    let t = this.texCache.get(key); if (t) { t.used = this.t; return t; }
    if (this.texCache.size > 240) { let n = 0; for (const [k, v] of this.texCache) { if (v.used < this.t - 20 && n++ < 80) { v.dispose(); this.texCache.delete(k); const m = this.matCache.get(k); if (m) { m.dispose(); this.matCache.delete(k); } } } }
    t = make(); t.used = this.t; this.texCache.set(key, t); return t;
  }
  tagMat(text, style) {      // a number tag that floats over a Sprout
    const key = 'tag|' + style + '|' + text; let m = this.matCache.get(key);
    const tex = this.tex(key, () => {
      const c = document.createElement('canvas'); c.width = 256; c.height = 128; const g = c.getContext('2d'), T = TAG[style] || TAG.small;
      g.fillStyle = 'rgba(30,20,40,.3)'; rr(g, 12, 18, 232, 100, 46); g.fill();
      g.fillStyle = T[1]; rr(g, 8, 6, 240, 104, 48); g.fill(); g.fillStyle = T[0]; rr(g, 16, 14, 224, 88, 40); g.fill();
      g.fillStyle = 'rgba(255,255,255,.3)'; rr(g, 26, 20, 204, 30, 15); g.fill();
      fitText(g, text, 196, 80); g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
      if (style === 'big' || style === 'bad' || style === 'op') { g.lineWidth = 10; g.strokeStyle = 'rgba(20,10,30,.45)'; g.strokeText(text, 128, 62); }
      g.fillStyle = T[2]; g.fillText(text, 128, 62);
      return canvasTex(c);
    });
    if (!m) { m = new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, fog: false, toneMapped: false }); this.matCache.set(key, m); }
    return m;
  }
  potMat(text) {             // a number painted on a pot's plate
    const key = 'pot|' + text; let m = this.matCache.get(key);
    const tex = this.tex(key, () => {
      const c = document.createElement('canvas'); c.width = 192; c.height = 96; const g = c.getContext('2d');
      fitText(g, text, 168, 80); g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.lineWidth = 9; g.strokeStyle = 'rgba(255,246,220,.95)'; g.strokeText(text, 96, 50); g.fillStyle = '#6a2c12'; g.fillText(text, 96, 50);
      return canvasTex(c);
    });
    if (!m) { m = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, toneMapped: false }); this.matCache.set(key, m); }
    return m;
  }
  gateTex(text, kind) {
    return this.tex('gate|' + kind + '|' + text, () => {
      const c = document.createElement('canvas'); c.width = 256; c.height = 256; const g = c.getContext('2d');
      const col = kind === 'good' ? ['rgba(60,190,84,.84)', 'rgba(160,240,124,.66)'] : kind === 'bad' ? ['rgba(214,60,110,.84)', 'rgba(252,140,156,.66)'] : ['rgba(92,90,190,.88)', 'rgba(156,146,240,.72)'];
      const gr = g.createLinearGradient(0, 0, 0, 256); gr.addColorStop(0, col[1]); gr.addColorStop(1, col[0]); g.fillStyle = gr; rr(g, 4, 4, 248, 248, 26); g.fill();
      g.strokeStyle = 'rgba(255,255,255,.8)'; g.lineWidth = 8; rr(g, 10, 10, 236, 236, 22); g.stroke();
      fitText(g, text, 214, 120); g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.lineWidth = 18; g.strokeStyle = 'rgba(30,20,50,.6)'; g.strokeText(text, 128, 132); g.fillStyle = '#ffffff'; g.fillText(text, 128, 132);
      return canvasTex(c);
    });
  }

  /* ---------------------------------------------------------------- building a level */
  clearLevel() {
    for (const o of [...this.level.children]) { this.level.remove(o); if (o.isInstancedMesh) o.dispose(); if (o.geometry && o.userData.own) o.geometry.dispose(); if (o.material && o.userData.ownMat) { if (o.material.map && o.userData.ownMap) o.material.map.dispose(); o.material.dispose(); } }
    for (const v of this.vis) this.dropVis(v); this.vis.length = 0;
    for (const r of this.rings) { this.fx.remove(r.m); r.m.material.dispose(); } this.rings.length = 0; this.parts.length = 0;
    this.dressV = null; this.pest = null; this.tr = null; this.gateDoors = null; this.zoneV = []; this.fin = null; this.slow = 1; this.slowT = 0;
    for (const p of [this.pPad, this.pHedge, this.pLily, this.pDot, this.pDrop, this.pGlow, this.pBrow, this.pPk, ...this.pSp]) { p.begin(); p.end(); }
  }
  setLook(key) {
    const L = this.L = LOOK[key] || LOOK.beds;
    if (this.sky) this.sky.dispose(); this.sky = skyTexture(L.sky[0], L.sky[1], L.night); this.scene.background = this.sky;
    this.scene.fog = new THREE.Fog(hex(L.fog), 44, 140);
    this.sun.color.set(L.sun); this.sun.intensity = L.sunI; this.hemi.color.set(L.hemi[0]); this.hemi.groundColor.set(L.hemi[1]); this.hemi.intensity = L.hemiI; this.rim.color.set(L.rim); this.rim.intensity = L.night ? 2.2 : 1.5;
    for (const c of this.clouds) c.visible = !L.night;
  }
  box(w, h, d, tex, x, y, z, ru, rv, col) {
    const mat = new THREE.MeshStandardMaterial({ map: tex || null, color: col ? hex(col) : 0xffffff, roughness: .85 });
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); m.receiveShadow = true; m.userData.own = true; m.userData.ownMat = true;
    if (tex) m.geometry.attributes.uv.array.forEach((v, i, a) => { a[i] = v * (i % 2 ? rv : ru); });
    this.level.add(m); return m;
  }
  buildGround(len, zones) {
    const L = this.L, z0 = 14, z1 = -(len + TRELLIS_Z + 26), far = z0 - z1;
    const gt = pattern(L.ground[0], L.ground[1], L.ground[2]); gt.repeat.set(26, far / 6); this.groundTex = gt;
    const gm = new THREE.Mesh(new THREE.PlaneGeometry(160, far).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: gt, roughness: L.water ? .22 : .95, metalness: L.water ? .1 : 0 }));
    gm.position.set(0, L.water ? -.42 : -.5, (z0 + z1) / 2); gm.receiveShadow = true; gm.userData.own = true; gm.userData.ownMat = true; gm.userData.ownMap = true; this.level.add(gm);
    const tt = pattern(L.track[0], L.track[1], L.track[2]);
    const W = 2 * HALF + .5, cuts = zones.filter(z => z.k === 'water').map(z => [z.d - .1, z.d1 + .1]); let a = -z0, first = true;
    const seg = (d0, d1) => {
      if (d1 - d0 < .2) return; const ln = d1 - d0, zc = -(d0 + d1) / 2;
      const m = this.box(W, .5, ln, tt, 0, -.25, zc, W / 3.3, ln / 3.3); if (first) { m.userData.ownMap = true; first = false; }
      for (const s of [-1, 1]) { const c = this.box(.34, .7, ln, null, s * (W / 2 + .13), -.2, zc, 1, 1, L.curb); c.castShadow = true; }
    };
    for (const c of cuts) { seg(a, c[0]); a = c[1]; } seg(a, -z1);
    if (!L.night) { const st = this.shadeTex = this.shadeTex || (() => { const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'); let q = 99; const r = () => (q = (q * 16807) % 2147483647) / 2147483647; for (let i = 0; i < 16; i++) { const x = r() * 256, y = r() * 256, w = 30 + r() * 44; for (const ox of [0, -256, 256]) for (const oy of [0, -256, 256]) { const gr = g.createRadialGradient(x + ox, y + oy, 1, x + ox, y + oy, w); gr.addColorStop(0, 'rgba(40,70,50,.10)'); gr.addColorStop(1, 'rgba(20,50,30,0)'); g.fillStyle = gr; g.fillRect(x + ox - w, y + oy - w, 2 * w, 2 * w); } } return canvasTex(c, true); })();
      st.repeat.set(1.6, far / 9); const sm = new THREE.Mesh(new THREE.PlaneGeometry(W + 14, far).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: st, transparent: true, depthWrite: false })); sm.position.set(0, .02, (z0 + z1) / 2); sm.userData.own = true; sm.userData.ownMat = true; sm.renderOrder = -1; this.level.add(sm); }
    this.waterTex = null;
    if (cuts.length) {
      const wt = this.waterTex = pattern('water', '#5fc4e8', '#4fb4dc'); wt.repeat.set(2, 6); let own = true;
      for (const c of cuts) {
        const ln = c[1] - c[0], m = new THREE.Mesh(new THREE.PlaneGeometry(W + .6, ln).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: wt, roughness: .18, metalness: .1 }));
        m.position.set(0, -.3, -(c[0] + c[1]) / 2); m.receiveShadow = true; m.userData.own = true; m.userData.ownMat = true; m.userData.ownMap = own; own = false; this.level.add(m);
        if (!L.water) for (const s of [-1, 1]) this.box(.34, .7, ln, null, s * (W / 2 + .13), -.2, -(c[0] + c[1]) / 2, 1, 1, '#b8b0a0');
      }
    }
  }
  // Instanced meshes in chunks along the path, so that only the chunks in view are drawn.
  scatter(put, mat, shadow, dress) {
    for (const name in put) {
      const byChunk = {}; for (const p of put[name]) (byChunk[Math.floor(-p[1] / CHUNK)] || (byChunk[Math.floor(-p[1] / CHUNK)] = [])).push(p);
      const base = (this.info[name].min || [0, 0, 0])[1] || 0;
      for (const k in byChunk) {
        const a = byChunk[k], im = new THREE.InstancedMesh(this.g(name), mat, a.length); im.castShadow = shadow && name !== this.L.arch; im.receiveShadow = false;
        a.forEach((p, i) => { _e.set(0, p[2], 0); _q.setFromEuler(_e); _s.setScalar(p[3]); _v.set(p[0], (p[4] || 0) - base * p[3], p[1]); _m.compose(_v, _q, _s); im.setMatrixAt(i, _m); });
        if (im.computeBoundingSphere) im.computeBoundingSphere(); else im.frustumCulled = false;
        if (dress) { im.userData.dress = a[0][5]; im.visible = a[0][5] <= this.density; }
        this.level.add(im);
      }
    }
  }
  buildScenery(len, seed) {
    const L = this.L, rnd = mulberry(seed * 31 + 7), zEnd = -(len + TRELLIS_Z + 20), put = {}, gy = L.water ? -.42 : -.5;
    const add = (name, x, z, yaw, sc, y) => { if (!this.has(name)) return; (put[name] || (put[name] = [])).push([x, z, yaw, sc, y]); };
    let k = 0;
    for (let z = 8; z > zEnd; z -= 5.5 + rnd() * 2.5) for (const s of [-1, 1]) {
      if (rnd() < .14) continue; const name = L.side[(k++ + (rnd() * 2 | 0)) % L.side.length], inf = this.info[name]; if (!inf) continue;
      const sc = .8 + rnd() * .5, near = rnd() < .5;
      add(name, s * (HALF + 1.8 + inf.size[0] * sc / 2 + (near ? rnd() * 2.5 : 5 + rnd() * 13)), z + rnd() * 3, (rnd() - .5) * 1.2 + (s > 0 ? -.5 : .5), sc, gy);
    }
    if (L.arch) for (let z = -18; z > zEnd + 30; z -= L.archGap) add(L.arch, 0, z, 0, 1, -.5);
    if (L.line && this.has(L.line)) { const w = this.info[L.line].size[0]; for (let z = 10; z > zEnd; z -= w) for (const s of [-1, 1]) add(L.line, s * L.lineX, z - w / 2, s * Math.PI / 2, 1, -.5); }
    this.scatter(put, this.mat, true);
    // small swaying plants close to the path, in three density bands (the lower qualities draw fewer)
    const dr = {}, D = (L.dress || []).filter(n => this.has(n)); if (!D.length) return;
    for (let z = 10; z > zEnd; z -= .7) for (const s of [-1, 1]) {
      const band = rnd() < .34 ? .3 : rnd() < .5 ? .55 : rnd() < .6 ? .8 : 1, name = D[rnd() * D.length | 0], ch = Math.floor(-z / CHUNK), key = ch + '|' + band, near = rnd();
      const a = dr[key] || (dr[key] = Object.assign([], { zc: -(ch + .5) * CHUNK, band })); a.push([s * (HALF + .75 + near * near * 6), z + rnd() * .5, rnd() * TAU, .8 + rnd() * .9, gy, band, name]);
    }
    this.dressV = [];
    for (const key in dr) {
      const geos = dr[key].map(p => { const g = this.g(p[6]).clone(); _e.set(0, p[2], 0); _q.setFromEuler(_e); _s.setScalar(p[3]); _v.set(p[0], 0, p[1] - dr[key].zc); _m.compose(_v, _q, _s); return g.applyMatrix4(_m); });
      const m = new THREE.Mesh(this.utils.mergeGeometries(geos), this.dressMat); for (const g of geos) g.dispose(); m.position.set(0, gy, dr[key].zc); m.userData.own = true; m.userData.dress = dr[key].band; m.receiveShadow = true; m.visible = false; this.level.add(m); this.dressV.push(m);
    }
  }

  build(game) {
    this.clearLevel(); this.mode = 'run'; this.game = game;
    const lv = game.lv; this.setLook(lv.worldKey); this.len = lv.len;
    this.buildGround(lv.len, lv.zones); this.buildScenery(lv.len, lv.index + 1);
    this.pPad.begin(); this.pHedge.begin(); this.pLily.begin(); const rnd = mulberry(lv.index * 17 + 3);
    for (const z of game.zones) {
      if (z.k === 'water') for (const c of z.cors) {
        const w = c[1] - c[0], cols = w > 3 ? 2 : 1, r = Math.min(1.12, w / cols / 2 + .06);
        for (let q = 0; q < cols; q++) { const cx = c[0] + w * (q + .5) / cols; for (let d = z.d + r * .7; d < z.d1 - r * .3; d += r * 1.78) { this.pPad.put(cx + (rnd() - .5) * .12, -.1 + rnd() * .02, -d, rnd() * TAU, r, 1, r); if (rnd() < .14) this.pLily.put(cx + (rnd() < .5 ? 1 : -1) * r * .62, -.06, -d - .4, rnd() * 6, 1.1, 1.1, 1.1); } }
      }
      else if (z.k === 'hedge') { for (let i = 1; i < z.cors.length; i++) for (let d = z.d; d < z.d1 - .2; d += 2) this.pHedge.put(z.cors[i][0], 0, -(d + 1), 0, 1, 1 + (rnd() - .5) * .1, Math.min(1, (z.d1 - d) / 2)); }
      else if (z.k === 'slime') {
        const ln = z.d1 - z.d, m = new THREE.Mesh(new THREE.PlaneGeometry(z.hw * 2, ln).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xc4ee5a, transparent: true, opacity: .78, roughness: .08, metalness: .1 }));
        m.position.set(z.x, .03, -(z.d + z.d1) / 2); m.userData.own = true; m.userData.ownMat = true; this.level.add(m);
      } else if (z.k === 'wind') {
        const V = { z, wheels: [] };
        for (const d of [z.d + 1, (z.d + z.d1) / 2, z.d1 - 1]) for (const s of [-1, 1]) { const pole = this.mesh('pinpole'); pole.position.set(s * (HALF + .95), 0, -d); this.level.add(pole); const wh = this.mesh('pinwheel'); wh.position.set(s * (HALF + .95), 2.62, -d + .16); this.level.add(wh); V.wheels.push(wh); }
        this.zoneV.push(V);
      }
    }
    this.pPad.end(); this.pHedge.end(); this.pLily.end();
    const gz = -(lv.len + GATE_Z), frame = this.mesh('endgate_frame'); frame.position.set(0, 0, gz); this.level.add(frame);
    this.gateDoors = [-1, 1].map(s => { const d = this.mesh('endgate_door'); d.position.set(s * 3.32, 0, gz); d.scale.x = -s; this.level.add(d); return d; });
    for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { const h = this.mesh('hedge'); h.scale.set(3.2, 2.7, 2.2); h.rotation.y = Math.PI / 2; h.position.set(s * (6.9 + i * 4.4), 0, gz); this.level.add(h); }
    const P = lv.pest, name = 'pest_' + P.kind, pm = this.mesh(name), pg = new THREE.Group(); pg.add(pm); const inf = this.info[name] || {};
    const sc = P.crowned ? 1.16 : 1; pg.position.set(0, 0, -(lv.len + PEST_Z)); this.level.add(pg);
    if (P.crowned) { const c = inf.crown || [0, 3, 0], cr = this.mesh('crown'); cr.scale.setScalar(1.9); cr.position.set(c[0], c[1] - .08, -c[2]); pg.add(cr); }
    let stars = null; if (this.has('stars')) { stars = this.mesh('stars', false); const c = inf.crown || [0, 3, 0]; stars.position.set(c[0], c[1] + .55, -c[2]); stars.visible = false; pg.add(stars); }
    this.pest = { grp: pg, mesh: pm, calm: this.g(name), ouch: this.has(name + '_ouch') ? this.g(name + '_ouch') : null, stars, belly: inf.belly || [0, 1, -1.2], sc, x: 0, hit: 0, reel: 0, laugh: 0, kind: P.kind, mound: null, idle: 0 };
    if (P.kind === 'mole') { const mo = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 7).scale(1.6, .5, 1.3), new THREE.MeshStandardMaterial({ color: 0x6b4630, roughness: 1 })); mo.userData.own = true; mo.userData.ownMat = true; mo.position.set(0, 0, -(lv.len + PEST_Z)); mo.visible = false; mo.castShadow = true; this.level.add(mo); this.pest.mound = mo; }
    this.buildTrellis(lv);
    const me = this.me; me.grp.visible = true; me.stage = stageOf(game.L); me.top.geometry = this.meTop[me.stage]; me.old.visible = false; me.unf = 1; me.s = sizeOf(game.L); me.sv = 0; me.x = 0; me.y = 0; me.wilt = 0; me.flash = 0; me.text = ''; me.grp.rotation.set(0, Math.PI, 0);
    for (const f of this.followers) { f.grp.visible = false; f.v = 0; f.s = 0; }
    this.hist.fill(0); this.camSnap = true; this.aimRing.visible = false; this.weak.visible = false; this.seed.visible = false;
    for (const e of game.ev) if (e.t === 'row') this.spawnRow(game, e.row);
    this.update(game, 0, []);
  }
  buildTrellis(lv) {
    const z = -(lv.len + TRELLIS_Z), T = this.tr = { z, vines: [], pks: [], grown: 0, sack: null, t: 0, phase: 'idle' };
    const post = this.box(3, .4, 1.6, null, 0, -.2, z, 1, 1, '#c98f5b'); post.castShadow = true;
    for (let i = 0; i < RUNGS; i++) {
      const t = this.mesh('trellis'); t.position.set(0, i * 1.0, z); this.level.add(t);
      const v = this.mesh('vine', true, this.dressMat); v.position.set((i % 2 ? .35 : -.35), i * 1.0, z + .12); v.scale.set(i % 2 ? -1.5 : 1.5, 0, 1.5); v.visible = false; this.level.add(v); T.vines.push(v);
      const p = this.mesh('packet'); p.scale.setScalar(1.5); p.position.set(i % 2 ? -.8 : .8, i + .75, z + .3); this.level.add(p); T.pks.push(p);
    }
    const shelf = this.box(2.6, .16, 1.2, null, 0, RUNGS + .02, z, 1, 1, '#93603c'); shelf.castShadow = true;
    const s = this.mesh('sack'); s.position.set(0, RUNGS + .1, z); s.scale.setScalar(1.15); this.level.add(s); T.sack = s;
  }

  /* ---------------------------------------------------------------- things on the path */
  // Past 16384 every Sprout would be a blossom tree; from there a Sprout's look is set against the leader's number.
  lookStage(v, L) { if (v < 16384) return stageOf(v); const r = Math.log2(v / Math.max(1, L)); return r >= 0 ? 6 : r >= -1 ? 5 : r >= -2 ? 4 : 3; }
  getTag() { const s = this.freeTag.pop() || new THREE.Sprite(); s.visible = true; this.scene.add(s); return s; }
  getLab() { const m = this.freeLab.pop() || new THREE.Mesh(this.labGeo, null); m.visible = true; this.scene.add(m); return m; }
  dropVis(v) {
    if (v.tag) { this.scene.remove(v.tag); this.freeTag.push(v.tag); v.tag = null; }
    if (v.lab) { this.scene.remove(v.lab); this.freeLab.push(v.lab); v.lab = null; }
    if (v.objs) for (const o of v.objs) { this.level.remove(o); if (o.userData.ownMat) o.material.dispose(); if (o.userData.own) o.geometry.dispose(); }
    v.dead = true;
  }
  spawnRow(game, row) {
    for (const th of row.things) {
      const v = { th, row, k: th.k, d: row.d + (th.dz || 0), born: this.t, tag: null, lab: null, objs: null, rel: '', gone: 0 };
      if (th.k === 'sp') { v.tag = this.getTag(); v.lab = this.getLab(); v.lab.material = this.potMat(fmt(th.v)); v.stage = this.lookStage(th.v, game.T.L); v.s = sizeOf(th.v) * (th.v >= 16384 ? [.7, .7, .7, .78, .86, .93, 1][v.stage] : 1); }
      else if (th.k === 'gate') {
        v.objs = []; v.panels = [];
        for (const c of th.cells) {
          if (!c.op) continue; const w = c.x1 - c.x0;
          const f = this.mesh('gate_frame'); f.scale.set(w / 2.3 * 1.02, 1, 1); f.position.set(c.x, 0, -row.d); this.level.add(f); v.objs.push(f);
          const good = c.op === '+' || c.op === 'x', text = (c.op === 'x' ? '\u00d7' : c.op === '/' ? '\u00f7' : c.op === '-' ? '\u2212' : '+') + fmt(c.n);
          const mat = new THREE.MeshBasicMaterial({ map: this.gateTex(th.late ? '?' : text, th.late ? 'late' : good ? 'good' : 'bad'), transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false });
          const p = new THREE.Mesh(new THREE.PlaneGeometry(w - .42, 1.95), mat); p.position.set(c.x, 1.06, -row.d); p.userData.ownMat = true; p.userData.own = true; this.level.add(p); v.objs.push(p); v.panels.push({ p, c, text, good, shown: !th.late });
        }
      } else if (th.k === 'can') {
        const can = this.mesh('can'); can.scale.setScalar(1.5); can.rotation.set(.5, 0, 0); this.level.add(can); v.objs = [can]; v.can = can; v.tag = this.getTag(); v.tag.material = this.tagMat('\u00d72', 'op');
        const cone = new THREE.Mesh(new THREE.CylinderGeometry(.2, 1.15, 2.6, 12, 1, true), new THREE.MeshBasicMaterial({ color: 0x9fdcff, transparent: true, opacity: .3, depthWrite: false, side: THREE.DoubleSide, toneMapped: false })); cone.userData.own = true; cone.userData.ownMat = true; this.level.add(cone); v.objs.push(cone); v.cone = cone;
      } else if (th.k === 'sh') { v.objs = [1, -1].map(s => { const h = this.mesh('shear_half'); h.scale.set(s * 1.15, 1.15, 1.15); this.level.add(h); return h; }); v.tag = this.getTag(); v.tag.material = this.tagMat('\u00f72', 'bad'); }
      else if (th.k === 'snail') { const s = this.mesh('snail'); s.scale.setScalar(1.7); s.position.set(th.x, 0, -row.d); this.level.add(s); v.objs = [s]; }
      else if (th.k === 'lady') { const s = this.mesh('ladybird'); s.scale.setScalar(4.2); this.level.add(s); v.objs = [s]; }
      th._v = v; this.vis.push(v);
    }
  }

  /* ---------------------------------------------------------------- particles */
  burst(x, y, z, n, cols, speed = 5, up = 5, size = .22, life = .8, grav = 13) {
    for (let i = 0; i < n && this.parts.length < 500; i++) {
      const a = Math.random() * TAU, r = speed * (.35 + Math.random() * .65), c = cols[i % cols.length];
      this.parts.push({ x, y, z, vx: Math.cos(a) * r, vy: up * (.4 + Math.random() * .8), vz: Math.sin(a) * r * .6, s: size * (.6 + Math.random() * .8), life: life * (.7 + Math.random() * .5), t: 0, r: c.r, g: c.g, b: c.b, rot: Math.random() * 6, vr: (Math.random() - .5) * 12, grav });
    }
  }
  ring(x, y, z, col, size = 3, dur = .45) { const m = new THREE.Mesh(this.ringGeo, this.ringMat.clone()); m.material.color.set(col); m.position.set(x, y, z); this.fx.add(m); this.rings.push({ m, t: 0, dur, size }); }
  slowmo(k, secs) { this.slow = k; this.slowT = secs; }
  stepFx(dt) {
    this.uTime.value = this.t;
    const P = this.parts, pool = this.pPart; pool.begin();
    for (let i = P.length - 1; i >= 0; i--) {
      const p = P[i]; p.t += dt; if (p.t >= p.life) { P[i] = P[P.length - 1]; P.pop(); continue; }
      p.vy -= p.grav * dt; if (p.grav < 6) { p.vx += Math.sin(this.t * 3 + p.rot) * dt * 2; p.vy = Math.max(p.vy, -1.2); }
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; if (p.y < .05 && p.vy < 0) { p.y = .05; p.vy *= -.35; p.vx *= .6; p.vz *= .6; } p.rot += p.vr * dt;
      const k = p.s * Math.min(1, (p.life - p.t) * 4, p.t * 14 + .3), j = pool.put(p.x, p.y, p.z, p.rot, k, k, k); pool.tint(j, p.r, p.g, p.b);
    }
    pool.end();
    for (let i = this.rings.length - 1; i >= 0; i--) { const r = this.rings[i]; r.t += dt; const u = r.t / r.dur; if (u >= 1) { this.fx.remove(r.m); r.m.material.dispose(); this.rings.splice(i, 1); continue; } const s = r.size * (.25 + .75 * Math.sqrt(u)); r.m.scale.set(s, 1, s); r.m.material.opacity = 1 - u * u; }
    const cz = this.cam.position.z; if (this.dressV) for (const m of this.dressV) m.visible = m.userData.dress <= this.density && m.position.z < cz + 40 && m.position.z > cz - 96;
    for (const c of this.clouds) { const u = c.userData; u.x += u.v * dt; if (u.x > 90) u.x = -90; c.position.set(u.x, u.y, cz - u.z); }
    if (this.L && this.L.night && Math.random() < dt * 5) { const x = (Math.random() - .5) * 26; this.parts.push({ x, y: .5 + Math.random() * 3, z: cz - 12 - Math.random() * 40, vx: 0, vy: .3, vz: 0, s: .1, life: 2.6, t: 0, r: 1, g: 1, b: .5, rot: Math.random() * 6, vr: 0, grav: 0 }); }
    if (this.slowT > 0) { this.slowT -= dt; if (this.slowT <= 0) this.slow = 1; }
  }

  /* ---------------------------------------------------------------- one frame of a run */
  onEvent(game, e) {
    const me = this.me, z = -game.d, B = this.bloomCols, W = [hex('#ffffff'), hex('#ffe680')];
    switch (e.t) {
      case 'row': this.spawnRow(game, e.row); break;
      case 'merge': me.sv += 3.4; me.squash = 1; me.flash = Math.max(me.flash, .6); this.punch = Math.max(this.punch, .5); this.shake = Math.max(this.shake, .12); this.burst(me.x, .9 * me.s, z, 18, [...B, W[1]], 5, 6, .2); this.burst(me.x, 1.2 * me.s, z, 8, [W[1]], 2, 3, .09, 1.4, 2); this.ring(me.x, .06, z, '#ffe680', 3.2 + me.s); break;
      case 'pmerge': { const f = this.followers[0]; this.burst(f.x, .5, f.z, 8, [W[0], B[2]], 3, 4, .14, .5); break; }
      case 'collect': me.sv += .8; break;
      case 'swap': me.unf = 0; me.old.visible = false; break;
      case 'stage': me.flash = 1; me.sv += 4; this.punch = 1; this.shake = Math.max(this.shake, .22); this.slowmo(.35, .28); this.burst(me.x, 1.1 * me.s, z, 36, [...B, ...W], 7, 8, .26, 1.1); this.burst(me.x, 1.3 * me.s, z, 14, [W[1]], 3, 4, .1, 1.8, 2); this.ring(me.x, .06, z, '#ffffff', 6, .6); this.ring(me.x, .06, z, '#' + B[0].getHexString(), 4.2, .5); break;
      case 'bump': case 'snip': case 'splash': {
        me.tilt = 1; this.shake = Math.max(this.shake, .4);
        const cols = e.t === 'splash' ? [hex('#cdeeff'), hex('#ffffff'), hex('#6fc8f0')] : e.t === 'snip' ? [hex('#6fcf5a'), hex('#3f9a48'), B[0]] : [hex('#8a5d40'), hex('#6fcf5a'), hex('#d9744a')];
        this.burst(me.x, .6, z, e.t === 'splash' ? 34 : 22, cols, 6, e.t === 'splash' ? 9 : 7, .2, .9); this.ring(me.x, .06, z, e.t === 'splash' ? '#cdeeff' : '#ff6a6a', 3.6); break;
      }
      case 'block': this.burst(me.x, .9, z, 14, [hex('#e8362e'), hex('#ffffff')], 5, 6, .16); this.ring(me.x, .06, z, '#ffffff', 3.4); break;
      case 'shield': this.burst(e.x, .9, -e.d, 10, [hex('#e8362e'), hex('#ffe680')], 4, 5, .16); break;
      case 'packet': this.burst(e.x, .9, -e.d, 5, [hex('#ffe680'), hex('#ffffff')], 3, 4, .12, .45); break;
      case 'gate': { const up = e.after > e.before; this.burst(e.x, 1.2, -e.d, 16, up ? [hex('#8ee66a'), hex('#ffffff'), hex('#ffe680')] : [hex('#e84a7a'), hex('#8a5d40')], 5, 5, .18); if (up) { me.sv += 2.4; me.flash = Math.max(me.flash, .4); } else { me.tilt = .7; this.shake = Math.max(this.shake, .25); } break; }
      case 'can': me.sv += 3; me.flash = Math.max(me.flash, .5); this.burst(me.x, 1.2, z, 30, [hex('#cdeeff'), hex('#ffffff'), hex('#6fc8f0')], 5, 7, .16); this.ring(me.x, .06, z, '#9fdcff', 4); break;
      case 'snail': this.burst(e.x, .6, -e.d, 10, [hex('#c8f06a'), hex('#f0d8a8')], 4, 5, .16); this.shake = Math.max(this.shake, .2); break;
      case 'take': { const v = e.th._v; if (v) v.gone = 1e-3; break; }
      case 'plant': this.fin = { t: 0 }; me.sv -= 2; this.burst(0, .3, z, 20, [hex('#8a5d40'), hex('#6b4630')], 4, 4, .2); break;
      case 'root': me.sv += 1.6; me.flash = Math.max(me.flash, .35); this.burst(0, .8, z, 8, [...B, W[0]], 4, 5, .16); break;
      case 'aim': if (this.fin) this.fin.wind = 0; break;
      case 'throw': this.fin.shot = { t: 0, x: e.x }; me.sv += 3; me.squash = 1; me.throwT = 1; break;
      case 'hit': {
        const p = this.pest, hz = -(game.lv.len + PEST_Z) + 1.3, cols = e.k === 3 ? [hex('#ffe680'), hex('#ffffff'), ...B] : e.k ? [hex('#ffffff'), B[0], hex('#ffe680')] : [hex('#8a5d40'), hex('#b89a70')];
        this.burst(e.x, e.k ? 1.4 : .2, hz, e.k === 3 ? 46 : e.k === 2 ? 24 : 12, cols, e.k === 3 ? 9 : 6, e.k === 3 ? 9 : 6, e.k === 3 ? .28 : .2, 1.1);
        if (e.k) { p.hit = e.k === 3 ? 1 : .6; p.reel = e.k === 3 ? 1 : .6; this.shake = Math.max(this.shake, e.k === 3 ? .6 : .3); this.ring(e.x, 1.3, hz + .2, e.k === 3 ? '#ffe680' : '#ffffff', e.k === 3 ? 7 : 4, .5); if (e.k === 3) { this.punch = 1; this.slowmo(.3, .22); } }
        this.seed.visible = false; this.fin.shot = null; break;
      }
      case 'pestDown': this.pest.dizzy = true; this.slowmo(.25, .4); this.punch = 1; break;
      case 'lost': this.pest.laugh = 1; me.wilt = 1e-3; break;
    }
  }
  update(game, dt, ev) {
    this.t += dt; const me = this.me, T = game.T, L = T.L, z = -game.d, t = this.t;
    for (const e of ev) this.onEvent(game, e);
    const running = game.phase === 'run';
    // me: size on a spring; squash and stretch through each hop; lean into a turn; the plant trails behind the pot
    const target = sizeOf(L) * (1 + .1 * auraOf(L)); me.sv += (target - me.s) * 90 * dt; me.sv *= Math.exp(-9 * dt); me.s = clamp(me.s + me.sv * dt, .3, 3.2);
    const st = stageOf(L);
    if (st !== me.stage) { me.old.geometry = me.top.geometry; me.old.visible = true; me.stage = st; me.top.geometry = this.meTop[st]; me.unf = 0; }
    if (me.unf < 1) {      // the new plant unfurls: up first, then out, with a twist; the old one folds away
      me.unf = Math.min(1, me.unf + dt * 2.6); const u = me.unf, up = ease(clamp(u * 1.8, 0, 1)), out = ease(clamp(u * 1.8 - .5, 0, 1)), over = 1 + .28 * Math.sin(clamp(u * 1.4 - .4, 0, 1) * Math.PI);
      me.top.scale.set(.15 + .85 * out * over, up * over, .15 + .85 * out * over); me.top.rotation.y = (1 - ease(u)) * -3.6;
      const o = Math.max(0, 1 - u * 2.4); me.old.scale.set(o, o * o, o); me.old.visible = o > 0;
    } else { me.top.rotation.y = 0; me.old.visible = false; }
    me.squash = Math.max(0, me.squash - dt * 5); me.flash = Math.max(0, me.flash - dt * 2.4); me.tilt = Math.max(0, me.tilt - dt * 2.2);
    const hopF = game.d * .62, sn = Math.sin(hopF), hop = running ? Math.abs(sn) : game.phase === 'aim' ? Math.abs(Math.sin(t * 2.4)) * .2 : 0;
    const px = me.x; me.x = running ? game.x : lerp(me.x, 0, 1 - Math.exp(-6 * dt)); const vx = dt > 0 ? (me.x - px) / dt : 0; me.vx = lerp(me.vx, vx, 1 - Math.exp(-12 * dt));
    me.lean = lerp(me.lean, clamp(me.vx * .045, -.4, .4), 1 - Math.exp(-10 * dt)); me.trail = lerp(me.trail, me.lean, 1 - Math.exp(-4 * dt));
    me.y = hop * .36 * (game.slimeT > 0 ? .3 : 1);
    if (running && hop < .2 && me.air) { me.air = false; if (this.quality > 0) this.burst(me.x, .08, z + .2, 3, [hex(this.L.track[1]), hex('#ffffff')], 1.6, 1.2, .1, .35, 5); } else if (hop > .5) me.air = true;
    if (me.wilt) me.wilt = Math.min(1, me.wilt + dt * 1.4);
    if (me.throwT) me.throwT = Math.max(0, me.throwT - dt * 3);
    const stretch = running ? (hop > .25 ? .1 * Math.cos(hopF * 2) : -.16 * (1 - hop / .25)) : 0;      // tall in the air, flat on landing
    const wind = this.fin && game.phase === 'aim' ? Math.min(1, game.aimT * 1.6) : 0;                    // winding up for a throw
    const sq = clamp(1 + .18 * me.squash + stretch - .35 * me.wilt - .14 * wind + .1 * (me.throwT || 0), .62, 1.22), blink = game.inv > 0 && running ? Math.sin(t * 40) > 0 : false;
    me.grp.visible = !blink || true; me.grp.position.set(me.x, me.y, z); me.grp.scale.set(me.s * (2 - sq) * (blink ? .9 : 1), me.s * sq, me.s * (2 - sq) * (blink ? .9 : 1));
    me.grp.rotation.set(-.12 * me.tilt * Math.sin(t * 30) + (running ? -.08 : .18 * wind - .3 * (me.throwT || 0)), Math.PI + (running ? -me.lean * .8 : 0), .5 * me.tilt * Math.sin(t * 22) + .5 * me.wilt - me.lean * .5);
    me.top.rotation.z = (me.trail - me.lean) * -1.6 + .05 * Math.sin(t * 2); me.top.rotation.x = running ? -.1 - .12 * hop : .25 * wind - .5 * (me.throwT || 0) + .5 * me.wilt;
    this.potMat_.emissiveIntensity = me.flash * .5; this.topMat.emissiveIntensity = me.flash * .7;
    me.blink -= dt; if (me.lids) { me.lids.visible = me.blink < .12 || me.tilt > .3; } if (me.blink < 0) me.blink = 1.6 + Math.random() * 2.6;
    const txt = fmt(L); if (txt !== me.text) { me.text = txt; me.label.material = me.label2.material = this.potMat(txt); }
    me.lady[0].visible = game.shields > 0; me.lady[1].visible = game.shields > 1;
    const au = auraOf(L); me.aura.visible = au > 0; if (au) { const s = (2.2 + au * .7) * (1 + .08 * Math.sin(t * 5)); me.aura.scale.set(s, 1, s); if (Math.random() < dt * 6 * au) this.burst(me.x, 1.4 * me.s, z, 1, [hex('#ffe680')], 1.5, 2.5, .12, .9, 2); }
    // the posy follows the leader's path
    this.histI = (this.histI + 1) % 240; this.hist[this.histI] = me.x; const P = T.posy;
    for (let i = 0; i < 5; i++) {
      const f = this.followers[i], v = P[i] || 0;
      if (!v || game.phase === 'won' || game.phase === 'lost') { if (f.grp.visible) { f.s -= dt * 6; if (f.s <= 0) { f.grp.visible = false; f.v = 0; } else f.grp.scale.setScalar(f.s); } continue; }
      if (!f.grp.visible) { f.grp.visible = true; f.s = .1; f.x = me.x; f.z = z + 1; }
      if (f.v !== v) { f.v = v; f.stage = this.lookStage(v, L); f.body.geometry = this.folGeo[f.stage]; f.label.material = this.potMat(fmt(v)); f.s *= 1.35; }
      const ts = sizeOf(v) * .56, hx = this.hist[(this.histI - Math.min(239, (i + 1) * 9) + 480) % 240];
      f.s = lerp(f.s, ts, 1 - Math.exp(-10 * dt)); f.x = lerp(f.x, hx + (i % 2 ? .24 : -.24), 1 - Math.exp(-14 * dt)); f.z = lerp(f.z, z + .7 + i * .5 + me.s * .3, 1 - Math.exp(-12 * dt));
      const fh = running ? Math.abs(Math.sin(hopF - (i + 1) * .7)) : 0; f.grp.position.set(f.x, fh * .28, f.z); f.grp.scale.set(f.s, f.s * (1 + .12 * (fh - .5)), f.s); f.grp.rotation.y = Math.PI;
    }
    // things on the path
    for (const p of this.pSp) p.begin(); this.pBrow.begin(); this.pPk.begin(); this.pGlow.begin(); this.pShadow.begin(); this.pDrop.begin();
    for (let i = this.vis.length - 1; i >= 0; i--) {
      const v = this.vis[i], th = v.th;
      if (v.d < game.d - 14 || (v.gone && v.gone >= 1)) { this.dropVis(v); this.vis[i] = this.vis[this.vis.length - 1]; this.vis.pop(); continue; }
      const age = this.t - v.born, grow = age < .4 ? ease(age / .4) * (1 + .25 * Math.sin(age / .4 * Math.PI)) : 1, x = game.thingX(th), zz = -v.d, dist = v.d - game.d;
      if (v.gone) v.gone += dt * 5;
      if (v.k === 'sp') {
        if (th.gone && !v.gone) v.gone = 1e-3;
        const rel = th.v === L ? 'same' : th.v < L ? 'small' : 'big', fade = v.gone ? 1 - v.gone : 1, hp = th.mv && !th.bee ? Math.abs(Math.sin(t * 6 + v.d)) : 0, bob = th.bee ? Math.sin(t * 5 + v.d) * .08 : hp * .32 + Math.abs(Math.sin(t * 2.2 + v.d * .7)) * .05, y = (th.bee ? .75 : 0) + bob;
        let gx = x, gz = zz, gy = y; if (v.gone) { gx = lerp(x, me.x, v.gone); gz = lerp(zz, z, v.gone); gy = y + Math.sin(v.gone * Math.PI) * 1.2; }
        const near = rel === 'same' && dist < 9 && dist > 0 ? 1 + .1 * Math.sin(t * 12) : 1, s = v.s * grow * fade * (th.hit ? 1 + .12 * Math.sin(t * 18) : 1) * near, look = clamp((me.x - gx) * .12, -.5, .5);
        this.pSp[v.stage].put(gx, gy, gz, th.hit ? Math.sin(t * 14) * .3 : look, s, s * (1 + (hp ? (hp - .4) * .2 : .03 * Math.sin(t * 3 + v.d))), s);
        if (rel === 'big') this.pBrow.put(gx, gy, gz, th.hit ? Math.sin(t * 14) * .3 : look, s, s, s);
        if (!v.gone) {
          if (rel === 'same') { const k = 2.7 * v.s * (1 + .12 * Math.sin(t * 7)); this.pGlow.tint(this.pGlow.put(x, .05, zz, 0, k, 1, k), 1, .86, .2); }
          else if (rel === 'big') this.pGlow.tint(this.pGlow.put(x, .05, zz, 0, 2.3 * v.s, 1, 2.3 * v.s), .75, .1, .5);
          this.pShadow.put(x, .04, zz, 0, 1.1 * s, 1, 1.1 * s);
        }
        if (rel !== v.rel) { v.rel = rel; v.tag.material = this.tagMat(fmt(th.v), rel); }
        const far = clamp(1 + (dist - 8) / 26, 1, 2.2) * clamp(dist / 5 + .25, .45, 1) * (this.portrait ? clamp(430 / this.w, .9, 1.25) : 1), ts = (rel === 'same' ? 1.55 : 1.3) * far * grow * fade * (rel === 'same' ? 1 + .06 * Math.sin(t * 7) : 1);
        v.tag.scale.set(ts, ts * .5, 1); v.tag.position.set(gx, gy + (.52 + TOP_H[v.stage]) * v.s + .36 * far, gz);
        v.lab.position.set(gx + Math.sin(look) * .336 * s, gy + .21 * s, gz + Math.cos(look) * .336 * s); v.lab.scale.setScalar(s); v.lab.rotation.set(-.15, look, 0, 'YXZ'); v.lab.visible = fade > .5;
        if (th.bee) { if (!v.bee) { v.bee = this.mesh('bee'); this.level.add(v.bee); v.objs = [v.bee]; } v.bee.position.set(gx, gy + (.5 + TOP_H[v.stage]) * v.s + 1.25 + Math.sin(t * 9) * .06, gz); v.bee.rotation.y = Math.cos(th.mv.w * game.t + th.mv.ph) > 0 ? Math.PI / 2 : -Math.PI / 2; v.bee.scale.set(1.8, 1.8 * (1 + .12 * Math.sin(t * 60)), 1.8); v.bee.visible = !v.gone; }
      } else if (v.k === 'pk') {
        if (th.gone) { if (!v.gone) v.gone = 1e-3; continue; }
        this.pPk.put(x, .75 + Math.sin(t * 3 + v.d) * .1, zz, t * 2.4 + v.d, 1.55 * grow, 1.55 * grow, 1.55 * grow); this.pShadow.put(x, .04, zz, 0, .6, 1, .6);
      } else if (v.k === 'gate') {
        for (const q of v.panels) {
          if (!q.shown && dist < 14) { q.shown = true; q.p.material.map = this.gateTex(q.text, q.good ? 'good' : 'bad'); q.pop = 1; this.burst(q.c.x, 1.2, zz, 8, [hex('#c8b8ff'), hex('#ffffff')], 3, 4, .14, .5); }
          if (q.pop) q.pop = Math.max(0, q.pop - dt * 4);
          const k = grow * (1 + .2 * (q.pop || 0)) * (q.c.used ? Math.max(0, 1 - (game.d - v.d) * .5) : 1); q.p.scale.set(k, k, 1);
          if (th.done && !q.c.used) q.p.material.opacity = .35;
        }
      } else if (v.k === 'can') {
        v.can.position.set(x, 3.3, zz + 1.2); v.can.rotation.z = Math.sin(t * 2) * .06; v.cone.position.set(x, 1.3, zz); v.cone.visible = !th.done; v.tag.visible = !th.done;
        v.tag.scale.set(1.6, .8, 1); v.tag.position.set(x, 5, zz + 1.2);
        if (!th.done) for (let k = 0; k < 10; k++) { const u = (t * 1.6 + k / 10) % 1, a = k * 2.4; this.pDrop.put(x + Math.cos(a) * u * .9, 2.5 - u * 2.5, zz + .2 + Math.sin(a) * u * .7, 0, .1, .22, .1); }
        this.pGlow.tint(this.pGlow.put(x, .05, zz, 0, 2.8, 1, 2.8), .4, .8, 1);
      } else if (v.k === 'sh') {
        const open = th.hit ? .05 : .28 + .22 * Math.sin(t * 5 + v.d), show = !th.gone;
        v.objs[0].position.set(x, 1.2, zz); v.objs[1].position.set(x, 1.2, zz + .06); v.objs[0].rotation.z = -open; v.objs[1].rotation.z = open;
        for (const o of v.objs) o.visible = show; v.tag.visible = show && dist > -1; v.tag.scale.set(1.3, .65, 1); v.tag.position.set(x, 3.3, zz);
        if (show) this.pGlow.tint(this.pGlow.put(x, .05, zz, 0, 2.2, 1, 2.2), .9, .15, .15);
      } else if (v.k === 'lady') {
        const o = v.objs[0]; o.visible = !th.gone; o.position.set(x, .7 + Math.sin(t * 4) * .12, zz); o.rotation.y = t * 2;
        if (!th.gone) this.pGlow.tint(this.pGlow.put(x, .05, zz, 0, 1.8, 1, 1.8), 1, .3, .25);
      } else if (v.k === 'snail') { const k = 1.7 * (th.hit ? 1 + .15 * Math.sin(t * 16) : 1); v.objs[0].scale.set(k, k * (1 + .04 * Math.sin(t * 3)), k); }
    }
    for (const p of this.pSp) p.end(); this.pBrow.end(); this.pPk.end();
    this.pShadow.put(me.x, .04, z, 0, 1.2 * me.s * (1 - me.y * .5), 1, 1.2 * me.s * (1 - me.y * .5));
    for (const V of this.zoneV) { if (Math.abs((V.z.d + V.z.d1) / 2 - game.d) > 70) continue; for (const w of V.wheels) w.rotation.z -= dt * 9 * V.z.dir; if (game.wind && Math.random() < dt * 24) { const d = game.d + Math.random() * 16 - 3; this.parts.push({ x: -V.z.dir * (HALF + 1), y: .3 + Math.random() * 2.4, z: -d, vx: V.z.dir * (9 + Math.random() * 5), vy: .4, vz: 0, s: .16, life: .9, t: 0, r: .95, g: 1, b: .8, rot: 0, vr: 9, grav: 0 }); } }
    if (this.shadeTex) { this.shadeTex.offset.x = Math.sin(t * .5) * .02; this.shadeTex.offset.y = Math.cos(t * .37) * .012; } if (this.waterTex) this.waterTex.offset.y = t * .05; if (this.L && this.L.water && this.groundTex) { this.groundTex.offset.x = t * .012; this.groundTex.offset.y = Math.sin(t * .3) * .02; }
    if (!running) this.stepFinale(game, dt);
    this.pGlow.end(); this.pShadow.end(); this.pDrop.end();
    this.stepFx(dt); this.runCamera(game, dt);
  }

  stepFinale(game, dt) {
    const F = this.fin || (this.fin = { t: 0 }), p = this.pest, lv = game.lv, pz = -(lv.len + PEST_Z), z0 = -lv.len, me = this.me, t = this.t; F.t += dt;
    const gp = game.pest; p.hit = Math.max(0, p.hit - dt * 2.6); p.reel = Math.max(0, p.reel - dt * 1.3);
    if (p.ouch) p.mesh.geometry = p.reel > .25 || game.phase === 'won' ? p.ouch : p.calm;
    if (p.stars) { p.stars.visible = !!p.dizzy; p.stars.rotation.y = t * 4; }
    let y = 0, sx = 1, sy = 1, rot = 0; const br = 1 + .025 * Math.sin(t * 2.6);      // breathing
    if (p.kind === 'mole') { const f = gp.f || 0, up = gp.up ? Math.min(1, f * 8, (1 - f) * 8) : 0; y = -3.3 * (1 - ease(clamp(up, 0, 1))); p.mound.visible = true; p.mound.position.x = gp.x; p.mound.scale.setScalar(gp.up ? .8 : .6 + .5 * f); }
    else if (p.kind === 'crow') { y = .5 + Math.abs(Math.sin(t * 7)) * .35; rot = Math.cos(t * lv.pest.sp * 2.3) * -.15; }
    else if (p.kind === 'slug') { sx = 1 + .07 * Math.sin(t * 4); sy = 1 - .06 * Math.sin(t * 4); }
    else if (p.kind === 'aphid') y = Math.abs(Math.sin(t * 5)) * .32;
    else if (p.kind === 'weevil') rot = gp.hold ? Math.sin(t * 3) * .04 : clamp((gp.x - p.x) * 1.2, -.35, .35);
    if (p.dizzy && game.phase !== 'won') rot += Math.sin(t * 9) * .14;
    if (p.laugh) y += Math.abs(Math.sin(t * 9)) * .5;
    p.x = gp.x; const k = p.sc;
    p.grp.position.set(gp.x, y, pz - p.reel * .9); p.grp.scale.set(k * sx * (1 + .16 * p.hit), k * sy * br * (1 - .2 * p.hit), k * (1 + .1 * p.hit)); p.grp.rotation.set(-.45 * p.reel * Math.abs(Math.cos(p.reel * 5)), Math.sin(t * .9) * .08, rot + p.reel * Math.sin(t * 20) * .12);
    const show = game.phase !== 'plant' && gp.up && game.phase !== 'lost';
    this.weak.visible = show; if (show) { const s = (1.05 + .12 * Math.sin(t * 8)) * (game.opt.aim || 1); this.weak.scale.set(s, s, 1); this.weak.position.set(gp.x + p.belly[0], y + p.belly[1] * k, pz - p.belly[2] * k + .15); this.weak.material.color.set(game.down ? '#ffffff' : '#fff36b'); }
    const aiming = game.phase === 'aim'; this.aimRing.visible = aiming;
    const sy0 = (.5 + TOP_H[me.stage]) * me.s;
    this.pDot.begin();
    if (aiming) {
      const pulse = 1 + .1 * Math.sin(t * 10); this.aimRing.position.set(game.aimX, .06, pz + 1.5); this.aimRing.scale.set(1.9 * pulse, 1, 1.9 * pulse);
      for (let i = 1; i <= 14; i++) { const u = ((i + (t * 2) % 1) / 15), s = .1 + .1 * u; this.pDot.tint(this.pDot.put(lerp(0, game.aimX, u), lerp(sy0, 1.2, u) + Math.sin(u * Math.PI) * 3.2, lerp(z0, pz + 1.4, u), 0, s, s, s), 1, 1, .75); }
    }
    this.pDot.end();
    if (F.shot) { const s = F.shot; s.t += dt; const u = Math.min(1, s.t / FLY); this.seed.visible = true; this.seed.position.set(lerp(0, s.x, u), lerp(sy0, 1.2, u) + Math.sin(u * Math.PI) * 3.2, lerp(z0, pz + 1.4, u)); this.seed.rotation.x = -u * 9; if (Math.random() < .6) this.burst(this.seed.position.x, this.seed.position.y, this.seed.position.z, 1, [this.bloomCols[2]], .6, .5, .1, .4, 3); }
  }

  runCamera(game, dt) {
    const P = this.portrait, me = this.me, z = -game.d, big = Math.max(0, me.s - 1.05);
    if (game.phase === 'run') { this.camPos.set(me.x * .6, (P ? 5.4 : 4.7) + big * (P ? 2.6 : 3.4), z + (P ? 6.9 : 7.6) + big * (P ? 3.4 : 4.4)); this.camAt.set(me.x * .75, 1.2 + big * .4, z - (P ? 7 : 6)); }
    else { const zz = -game.lv.len; this.camPos.set(game.aimX * .12, (P ? 5.2 : 3.7) + big * 1.6, zz + (P ? 7.6 : 6.8) + big * 2.4); this.camAt.set(game.aimX * .25, P ? 1.7 : 1.8, zz - 8); }
    this.placeCamera(dt); this.light(me.x * .5, z - 7, 17);
  }
  placeCamera(dt) {
    const k = this.camSnap ? 1 : 1 - Math.exp(-7 * dt); this.camSnap = false;
    this.camP = this.camP || this.camPos.clone(); this.camA = this.camA || this.camAt.clone(); this.camP.lerp(this.camPos, k); this.camA.lerp(this.camAt, k);
    this.shake = Math.max(0, this.shake - dt * 1.6); this.punch = Math.max(0, this.punch - dt * 3.5); const s = this.shake * this.shake * .9;
    this.cam.position.set(this.camP.x + Math.sin(this.t * 53) * s, this.camP.y + Math.sin(this.t * 67) * s - this.punch * .25, this.camP.z - this.punch * .9); this.cam.lookAt(this.camA);
  }
  light(x, z, ext, y = 0) {
    this.sun.target.position.set(x, y, z); this.sun.position.copy(this.sun.target.position).addScaledVector(this.sunDir, 2.2);
    this.rim.target.position.set(x, y + 1, z); this.rim.position.set(x + 8, y + 7, z - 16);
    if (!this.shadows) return; const sc = this.sun.shadow.camera;
    if (sc.right !== ext) { sc.left = -ext; sc.right = ext; sc.top = ext; sc.bottom = -ext; sc.near = 1; sc.far = 150; sc.updateProjectionMatrix(); }
  }
  render() { this.renderer.render(this.scene, this.cam); }

  /* ---------------------------------------------------------------- the gate opens; the trellis */
  startTrellis(game, res) {
    const T = this.tr; this.mode = 'trellis'; T.phase = 'tumble'; T.t = 0; T.res = res; T.rungs = res.rungs; T.grown = 0; T.fast = false; T.len = game.lv.len; this.weak.visible = false; this.aimRing.visible = false; this.pDot.begin(); this.pDot.end(); this.seed.visible = false;
    for (const f of this.followers) f.grp.visible = false; this.me.top.scale.setScalar(1); this.me.top.rotation.set(0, 0, 0); this.me.old.visible = false;
    return T;
  }
  // Returns this frame's events: {t:'open'}, {t:'rung', n}, {t:'top'}, {t:'end'}
  stepTrellis(dt) {
    const T = this.tr, out = [], me = this.me, p = this.pest, P = this.portrait; if (!T) return out;
    if (T.fast) dt *= 3; const t = (this.t += dt); T.t += dt; const tz = T.z, z0 = -T.len;
    me.flash = Math.max(0, me.flash - dt * 2); this.potMat_.emissiveIntensity = this.topMat.emissiveIntensity = me.flash * .6;
    if (T.phase === 'tumble') {
      const u = Math.min(1, T.t / 1.1); p.grp.rotation.z = u * 5; p.grp.position.y = Math.sin(u * Math.PI) * 4; p.grp.position.x += dt * 9 * (p.x >= 0 ? 1 : -1); p.grp.scale.setScalar(p.sc * (1 - u * .7)); if (p.mound) p.mound.visible = false;
      if (u >= 1) { p.grp.visible = false; this.burst(p.grp.position.x, 1, p.grp.position.z, 30, [hex('#ffffff'), hex('#ffe680')], 7, 7, .24); T.phase = 'open'; T.t = 0; out.push({ t: 'open' }); }
      this.camPos.set(0, P ? 6.2 : 4.1, z0 + (P ? 8.8 : 7.4)); this.camAt.set(0, 1.6, z0 - 8);
    } else if (T.phase === 'open') {
      const u = ease(Math.min(1, T.t / .9)); this.gateDoors[0].rotation.y = u * 1.9; this.gateDoors[1].rotation.y = -u * 1.9;
      if (T.t > .6) { T.phase = 'walk'; T.t = 0; }
    } else if (T.phase === 'walk') {
      const u0 = ease(Math.min(1, (T.t + .6) / .9)); this.gateDoors[0].rotation.y = u0 * 1.9; this.gateDoors[1].rotation.y = -u0 * 1.9;
      const u = Math.min(1, T.t / 1.5), zz = lerp(z0, tz + 2.2, ease(u)), hp = Math.abs(Math.sin(u * 14)); me.x = lerp(me.x, 0, .1); me.grp.position.set(me.x, hp * .4, zz); me.grp.rotation.set(0, Math.PI, 0); me.grp.scale.set(me.s, me.s * (1 + .12 * (hp - .5)), me.s);
      this.camPos.set(0, P ? 5.5 : 3.6, zz + (P ? 10 : 9)); this.camAt.set(0, 1.6, zz - 4);
      if (u >= 1) { T.phase = 'climb'; T.t = 0; }
    } else if (T.phase === 'climb' || T.phase === 'done') {
      const zz = tz + 2.2, hp = Math.abs(Math.sin(t * 5)); me.grp.position.set(0, hp * .2, zz); me.grp.rotation.y = lerp(me.grp.rotation.y, 0, 1 - Math.exp(-6 * dt)); me.grp.scale.set(me.s, me.s * (1 + .08 * (hp - .5)), me.s);
      if (T.phase === 'climb') {
        if (T.grown < T.rungs && T.t > .3) { T.t = 0; const i = T.grown++; T.vines[i].visible = true; T.vines[i].userData.g = 0; T.pks[i].userData.fly = 1e-3; out.push({ t: 'rung', n: T.grown }); this.burst(0, i + .6, tz + .3, 9, [hex('#6fcf5a'), this.bloomCols[0], hex('#ffe680')], 3, 4, .16, .6); }
        else if (T.grown >= T.rungs && T.t > .5) { T.phase = 'done'; T.t = 0; if (T.res.top) { out.push({ t: 'top' }); T.sackPop = 1; T.conf = 2.2; this.slowmo(.5, .5); } }
      } else if (T.t > (T.res.top ? 1.6 : .7) && !T.ended) { T.ended = true; out.push({ t: 'end' }); }
      if (T.conf > 0) { T.conf -= dt; if (Math.random() < dt * 60) this.burst((Math.random() - .5) * 5, RUNGS + 2 + Math.random() * 2, tz + .5 + Math.random() * 2, 2, [...this.bloomCols, hex('#ffe680'), hex('#ffffff'), hex('#6fcf5a')], 2, 1, .22, 2.6, 2.2); }
      const h = Math.min(RUNGS, T.grown + (T.phase === 'climb' ? Math.min(1, T.t / .3) : 0)), look = Math.max(1.6, h - (P ? .6 : .2));
      this.camPos.set(Math.sin(t * .4) * 1.2, look + (P ? 2.6 : 1.4), zz + (P ? 10.5 : 9) + Math.min(4, h * .25)); this.camAt.set(0, look + .2, tz);
    }
    for (const v of T.vines) if (v.visible && v.userData.g < 1) { v.userData.g = Math.min(1, v.userData.g + dt * 5); const g = v.userData.g; v.scale.y = 1.5 * (g + .3 * Math.sin(g * Math.PI)); }
    T.pks.forEach((pk, i) => { pk.rotation.y = t * 2 + i; if (pk.userData.fly) { pk.userData.fly += dt * 3; const f = pk.userData.fly; pk.position.y = i + .75 + f * 2; pk.scale.setScalar(Math.max(0, 1.5 * (1 - f))); if (f >= 1) { pk.visible = false; pk.userData.fly = 0; } } });
    if (T.sackPop) { T.sackPop = Math.max(0, T.sackPop - dt * 1.2); T.sack.scale.setScalar(1.15 * (1 + .35 * Math.sin(T.sackPop * 9) * T.sackPop)); T.sack.rotation.y += dt * 3; }
    this.pShadow.begin(); this.pShadow.put(me.grp.position.x, .04, me.grp.position.z, 0, 1.2 * me.s, 1, 1.2 * me.s); this.pShadow.end(); this.pGlow.begin(); this.pGlow.end();
    this.stepFx(dt); this.placeCamera(dt); this.light(0, me.grp.position.z - 4, 17, Math.min(8, T.grown * .6));
    return out;
  }

  /* ---------------------------------------------------------------- the title screen: a live scene */
  buildTitle(worldIndex = 0) {
    this.clearLevel(); this.mode = 'title'; this.game = null;
    const W = WORLDS[worldIndex] || WORLDS[0]; this.setLook(W.key); this.buildGround(60, []); this.buildScenery(40, worldIndex + 50);
    const me = this.me; me.grp.visible = true; me.stage = 3; me.top.geometry = this.meTop[3]; me.top.scale.setScalar(1); me.top.rotation.set(0, 0, 0); me.old.visible = false; me.unf = 1; me.s = 1.45; me.label.material = me.label2.material = this.potMat('64'); me.text = '64'; me.wilt = 0; this.potMat_.emissiveIntensity = this.topMat.emissiveIntensity = 0;
    me.lady[0].visible = me.lady[1].visible = false; me.aura.visible = false;
    for (const f of this.followers) f.grp.visible = false;
    this.aimRing.visible = false; this.weak.visible = false; this.seed.visible = false; this.camSnap = true; this.titleT = 0;
  }
  stepTitle(dt) {
    this.t += dt; const t = (this.titleT += dt), me = this.me, P = this.portrait, ph = t * 3.2, hop = Math.abs(Math.sin(ph));
    const sq = hop > .25 ? 1 + .08 * Math.cos(ph * 2) : 1 - .14 * (1 - hop / .25);
    me.grp.position.set(0, hop * .42, -6); me.grp.rotation.set(0, Math.sin(t * .6) * .45 + .15, 0); me.grp.scale.set(me.s * (2 - sq), me.s * sq, me.s * (2 - sq)); me.top.rotation.z = .08 * Math.sin(t * 2);
    me.blink -= dt; if (me.lids) me.lids.visible = me.blink < .12; if (me.blink < 0) me.blink = 1.6 + Math.random() * 2.6;
    for (const p of this.pSp) p.begin(); this.pShadow.begin();
    const fr = [[-1.9, -7.4, 1, .9], [1.9, -7.2, 2, 1.05], [-1.1, -9.4, 0, .8], [1.3, -9.8, 4, 1.3]];
    fr.forEach((f, i) => { const h = Math.abs(Math.sin(t * 3 + i * 1.3)) * .25; this.pSp[f[2]].put(f[0], h, f[1], Math.sin(t + i) * .3, f[3], f[3] * (1 + .1 * (h * 4 - .5)), f[3]); this.pShadow.put(f[0], .04, f[1], 0, f[3] * 1.1, 1, f[3] * 1.1); });
    this.pShadow.put(0, .04, -6, 0, 1.2 * me.s, 1, 1.2 * me.s);
    for (const p of this.pSp) p.end(); this.pShadow.end();
    if (Math.random() < dt * 4) this.burst((Math.random() - .5) * 7, 3 + Math.random() * 2.5, -7 - Math.random() * 3, 1, this.bloomCols, .8, .2, .14, 2.6, 2);
    this.stepFx(dt);
    const a = Math.sin(t * .25) * .3; this.camPos.set(Math.sin(a) * 6, P ? 3.3 : 2.5, -6 + Math.cos(a) * (P ? 7.6 : 6)); this.camAt.set(0, P ? 2.5 : 1.4, -6.5);
    this.placeCamera(dt); this.light(0, -8, 17);
  }

  /* ---------------------------------------------------------------- pictures for the menus */
  // A data URL of a Sprout (opts: pot, bloom, stage) or of any model (name), seen from the front.
  thumb(name, px = 160, opts = {}) {
    if (!this.ready) return '';
    const key = name + px + JSON.stringify(opts); this.thumbs = this.thumbs || {}; if (this.thumbs[key]) return this.thumbs[key];
    const sc = new THREE.Scene(), grp = new THREE.Group(); sc.add(grp);
    sc.add(new THREE.HemisphereLight(0xffffff, 0xd8c8b8, 2.0)); const sun = new THREE.DirectionalLight(0xffffff, 2.6); sun.position.set(-3, 6, 5); sc.add(sun);
    const geo = name === 'sprout' ? this.sproutGeo(opts.stage == null ? 3 : opts.stage, opts.pot || this.skin.pot, opts.bloom || this.skin.bloom, false) : this.g(name);
    grp.add(new THREE.Mesh(geo, this.mat));
    if (opts.crown) { const c = (this.info[name] || {}).crown || [0, 3, 0], cr = new THREE.Mesh(this.g('crown'), this.mat); cr.scale.setScalar(1.9); cr.position.set(c[0], c[1] - .08, -c[2]); grp.add(cr); }
    grp.rotation.y = opts.yaw == null ? .4 : opts.yaw;
    const box = new THREE.Box3().setFromObject(grp), size = box.getSize(new THREE.Vector3()), mid = box.getCenter(new THREE.Vector3()), r = Math.max(size.x, size.y, size.z) * .54;
    const cam = new THREE.OrthographicCamera(-r, r, r, -r, .1, 100); cam.position.set(mid.x, mid.y + r * .8, mid.z + r * 4); cam.lookAt(mid);
    const rt = new THREE.WebGLRenderTarget(px, px), R = this.renderer, old = R.getRenderTarget();
    rt.texture.colorSpace = THREE.SRGBColorSpace; R.setRenderTarget(rt); R.setClearColor(0x000000, 0); R.clear(); R.render(sc, cam);
    const buf = new Uint8Array(px * px * 4); R.readRenderTargetPixels(rt, 0, 0, px, px, buf); R.setRenderTarget(old); rt.dispose();
    const c = document.createElement('canvas'); c.width = c.height = px; const x = c.getContext('2d'), im = x.createImageData(px, px);
    for (let y = 0; y < px; y++) im.data.set(buf.subarray((px - 1 - y) * px * 4, (px - y) * px * 4), y * px * 4);
    x.putImageData(im, 0, 0); if (name === 'sprout') geo.dispose(); return (this.thumbs[key] = c.toDataURL());
  }
}
