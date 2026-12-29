// Nibbleton: the 3D scene. Ground, the Nibbles (a real pit you can see into), the town's things drawn with one
// InstancedMesh per model, the camera, and the pour-out-and-count scene at the end of a round.
import * as THREE from '../vendor/three.module.js';
import { CELL, GR } from './game.js';
import { FIT } from './levels.js';

const MAX_HOLES = 8;
const PITCH = 57 * Math.PI / 180;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const col = hex => new THREE.Color(hex);

/* ------------------------------------------------------------------ geometry helpers ---------------------------- */

// A box with rounded edges, origin on the ground at the centre of its footprint (as the GLB models have it).
function roundedBox(sx, sy, sz, hex) {
  const r = Math.min(sx, sy, sz) * .22, g = new THREE.BoxGeometry(sx, sy, sz, 4, 4, 4).toNonIndexed();
  const p = g.attributes.position, n = g.attributes.normal, c = new Float32Array(p.count * 3);
  const base = col(hex), top = base.clone().lerp(col(0xffffff), .35), low = base.clone().multiplyScalar(.82), v = new THREE.Vector3(), q = new THREE.Vector3();
  const hx = sx / 2 - r, hy = sy / 2 - r, hz = sz / 2 - r;
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    q.set(clamp(v.x, -hx, hx), clamp(v.y, -hy, hy), clamp(v.z, -hz, hz));
    v.sub(q); if (v.lengthSq() > 1e-10) v.normalize(); else v.fromBufferAttribute(n, i);
    n.setXYZ(i, v.x, v.y, v.z);
    const y = q.y + v.y * r, t = (y + sy / 2) / sy;
    p.setXYZ(i, q.x + v.x * r, y + sy / 2, q.z + v.z * r);
    const k = t > .78 ? top : t < .16 ? low : base;
    c[i * 3] = k.r; c[i * 3 + 1] = k.g; c[i * 3 + 2] = k.b;
  }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.deleteAttribute('uv');
  return g;
}

// A loaded GLB as one geometry: every mesh baked into world space, material colours into vertex colours.
function flatten(root) {
  root.updateMatrixWorld(true);
  const pos = [], nor = [], colr = [], v = new THREE.Vector3(), nm = new THREE.Matrix3(), c = new THREE.Color();
  root.traverse(o => {
    if (!o.isMesh || !o.geometry || !o.geometry.attributes.position) return;
    let g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
    if (!g.attributes.normal) g.computeVertexNormals();
    const P = g.attributes.position, N = g.attributes.normal, C = g.attributes.color, mats = Array.isArray(o.material) ? o.material : [o.material];
    const groups = g.groups && g.groups.length && mats.length > 1 ? g.groups : [{ start: 0, count: P.count, materialIndex: 0 }];
    nm.getNormalMatrix(o.matrixWorld);
    for (const gr of groups) {
      const m = mats[gr.materialIndex] || mats[0] || {}, mc = m.color || { r: 1, g: 1, b: 1 }, em = m.emissive || { r: 0, g: 0, b: 0 };
      const end = Math.min(P.count, gr.start + gr.count);
      for (let i = gr.start; i < end; i++) {
        v.fromBufferAttribute(P, i).applyMatrix4(o.matrixWorld); pos.push(v.x, v.y, v.z);
        v.fromBufferAttribute(N, i).applyMatrix3(nm).normalize(); nor.push(v.x, v.y, v.z);
        if (C) c.setRGB(C.getX(i) * mc.r, C.getY(i) * mc.g, C.getZ(i) * mc.b); else c.setRGB(mc.r, mc.g, mc.b);
        colr.push(Math.min(1, c.r + em.r * .6), Math.min(1, c.g + em.g * .6), Math.min(1, c.b + em.b * .6));
      }
    }
  });
  if (!pos.length) return null;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(colr, 3));
  return g;
}

function rimGeometry(hex) {
  const pts = [[.975, -.34], [.975, -.04], [1.0, .05], [1.035, .1], [1.035, .1], [1.09, .135], [1.16, .125], [1.225, .075], [1.265, 0]];
  const g = new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(p[0], p[1])), 56);
  const rim = col(hex), hi = rim.clone().lerp(col(0xffffff), .22), cream = col(0xfff3d6), n = pts.length, c = new Float32Array(g.attributes.position.count * 3);
  for (let i = 0; i < g.attributes.position.count; i++) {
    const k = i % n, q = k < 4 ? cream : (k === 5 || k === 6) ? hi : rim;
    c[i * 3] = q.r; c[i * 3 + 1] = q.g; c[i * 3 + 2] = q.b;
  }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  return g;
}
function pitGeometry() {
  const g = new THREE.CylinderGeometry(1.0, .84, 1, 48, 5, true); g.translate(0, -.5, 0);
  const p = g.attributes.position, c = new Float32Array(p.count * 3), a = col(0x8a5f49), b = col(0x3a2330), d = col(0x140c14), q = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const t = -p.getY(i); if (t < .35) q.copy(a).lerp(b, t / .35); else q.copy(b).lerp(d, (t - .35) / .65);
    c[i * 3] = q.r; c[i * 3 + 1] = q.g; c[i * 3 + 2] = q.b;
  }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  return g;
}

/* ------------------------------------------------------------------ the world ----------------------------------- */

export class World {
  constructor(canvas) {
    const r = this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    r.outputColorSpace = THREE.SRGBColorSpace;
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap;
    this.dpr = Math.min(window.devicePixelRatio || 1, 2); this.quality = 3; this.shadows = true;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(36, 1, .5, 900);
    this.hemi = new THREE.HemisphereLight(0xfffaf0, 0xe3c9a8, 1.55);
    this.sun = new THREE.DirectionalLight(0xfff0d8, 2.1);
    this.sun.castShadow = true; this.sun.shadow.mapSize.set(1024, 1024); this.sun.shadow.bias = -.0006; this.sun.shadow.normalBias = .03;
    this.scene.add(this.hemi, this.sun, this.sun.target);
    this.holesU = { value: Array.from({ length: MAX_HOLES }, () => new THREE.Vector3(0, 0, -1)) };
    this.groundMat = new THREE.MeshLambertMaterial({ vertexColors: true });
    this.groundMat.onBeforeCompile = sh => {
      sh.uniforms.uHoles = this.holesU;
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvWp = (modelMatrix * vec4(transformed, 1.0)).xyz;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nuniform vec3 uHoles[${MAX_HOLES}];\nvarying vec3 vWp;`)
        .replace('#include <color_fragment>', `#include <color_fragment>
        float nbAo = 1.0;
        for (int i = 0; i < ${MAX_HOLES}; i++) { vec3 h = uHoles[i]; if (h.z > 0.0) { float d = distance(vWp.xz, h.xy); if (d < h.z) discard; nbAo = min(nbAo, smoothstep(h.z * 1.2, h.z * 1.75, d)); } }
        diffuseColor.rgb *= mix(0.8, 1.0, nbAo);`);
    };
    this.objMat = new THREE.MeshLambertMaterial({ vertexColors: true });
    this.rimMat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
    this.pitMat = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide });
    this.floorMat = new THREE.MeshBasicMaterial({ color: 0x0f090f });
    this.pitGeo = pitGeometry(); this.floorGeo = new THREE.CircleGeometry(.86, 32).rotateX(-Math.PI / 2);
        this.geos = {};         // model name -> { geo, tris }
    this.town = new THREE.Group(); this.scene.add(this.town);
    this.meshes = []; this.holeViews = [];
    this.target = new THREE.Vector3(); this.camDist = 16; this.view = { x0: 0, x1: 0, z0: 0, z1: 0 };
    this.m4 = new THREE.Matrix4(); this.q1 = new THREE.Quaternion(); this.q2 = new THREE.Quaternion(); this.v1 = new THREE.Vector3(); this.v2 = new THREE.Vector3(); this.ax = new THREE.Vector3();
    this.Y = new THREE.Vector3(0, 1, 0); this.ray = new THREE.Raycaster(); this.plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    this.count = null; this.shake = 0; this.cullK = .0062;
  }

  // Loads every model the catalogue names; anything missing or unreadable becomes a rounded box of the listed size.
  async loadModels(cat) {
    const names = Object.keys(cat), withFile = names.filter(k => cat[k].file);
    let Loader = null;
    if (withFile.length) { try { Loader = (await import('../vendor/GLTFLoader.js')).GLTFLoader; } catch (e) { Loader = null; } }
    const loader = Loader ? new Loader() : null;
    this.modelReport = { loaded: [], boxes: [] };
    await Promise.all(names.map(async k => {
      const m = cat[k]; let geo = null;
      if (loader && m.file) { try { const g = await loader.loadAsync('models/' + m.file); geo = flatten(g.scene); } catch (e) { geo = null; } }
      if (geo) this.modelReport.loaded.push(k); else { geo = roundedBox(m.size[0], m.size[1], m.size[2], m.color); this.modelReport.boxes.push(k); }
      geo.computeBoundingSphere();
      this.geos[k] = { geo, tris: geo.attributes.position.count / 3 };
    }));
  }

  resize(w, h) {
    this.w = w; this.h = h;
    this.renderer.setPixelRatio(this.dpr); this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h; this.camera.updateProjectionMatrix();
    if (this.count) this.frameCount();
  }
  // Steps the drawing cost down when frames are slow: pixel ratio first, then the shadow.
  lowerQuality() {
    if (this.quality <= 0) return false;
    this.quality--;
    if (this.quality === 2) this.dpr = Math.min(this.dpr, 1.5);
    else if (this.quality === 1) this.dpr = Math.min(this.dpr, 1);
    else { this.shadows = false; this.renderer.shadowMap.enabled = false; this.sun.castShadow = false; this.groundMat.needsUpdate = true; this.objMat.needsUpdate = true; }
    this.renderer.setPixelRatio(this.dpr); this.renderer.setSize(this.w, this.h, false);
    return true;
  }

  clearTown() {
    for (const c of this.town.children.slice()) { this.town.remove(c); if (c.isInstancedMesh) c.dispose(); else if (c.geometry && c.userData.own) c.geometry.dispose(); }
    for (const hv of this.holeViews) { this.scene.remove(hv.group); hv.rim.geometry.dispose(); }
    this.meshes = []; this.holeViews = []; this.byName = {};
    for (const u of this.holesU.value) u.set(0, 0, -1);
  }

  build(game) {
    this.clearTown();
    const T = game.town, pal = T.district.pal, n = T.n, half = T.half;
    this.scene.background = col(pal.sea);
    // Ground: one quad per cell with vertex colours, then the road markings, then the shallows round the island.
    const P = [], C = [], cc = new THREE.Color(), c2 = new THREE.Color();
    const quad = (x0, z0, x1, z1, y, k) => { P.push(x0, y, z0, x0, y, z1, x1, y, z1, x0, y, z0, x1, y, z1, x1, y, z0); for (let i = 0; i < 6; i++) C.push(k.r, k.g, k.b); };
    const tint = { [GR.GRASS]: [pal.grass, pal.grass2], [GR.ROAD]: [pal.road, pal.road], [GR.PAVE]: [pal.pave, 0xeadcc4], [GR.PLAZA]: [pal.plaza, 0xf7dfbd],
      [GR.WATER]: [pal.sea, pal.sea], [GR.SAND]: [0xf6e6b8, 0xf2dfad], [GR.DOCK]: [0xcfa67c, 0xc49a70], [GR.FAIR]: [0xf7dcc6, 0xf3d2ba], [GR.PATH]: [0xecd9ad, 0xe6d2a4],
      [GR.LOT]: [0xa7a3b3, 0xa19dad], [GR.SOIL]: [0xcfb07f, 0xc7a877] };
    const tcol = {}; for (const k in tint) tcol[k] = [col(tint[k][0]), col(tint[k][1])];
    const cell = (i, j) => (i < 0 || j < 0 || i >= n || j >= n) ? -1 : T.cells[i + j * n];
    const kerb = col(0xd9c8ad), shallow = col(pal.sea).lerp(col(0xffffff), .28);
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const t = cell(i, j), x0 = i * CELL - half, z0 = j * CELL - half;
      const alt = t === GR.DOCK ? (j & 1) : t === GR.PAVE || t === GR.PLAZA || t === GR.FAIR ? ((i + j) & 1) : (((i >> 1) + (j >> 1)) & 1);
      cc.copy(tcol[t][alt]);
      if (t === GR.WATER) { let near = false; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const q = cell(i + a, j + b); if (q >= 0 && q !== GR.WATER) near = true; } if (near) cc.copy(shallow); }
      quad(x0, z0, x0 + CELL, z0 + CELL, 0, cc);
      if (t === GR.PAVE) {
        if (cell(i + 1, j) === GR.ROAD) quad(x0 + CELL - .16, z0, x0 + CELL, z0 + CELL, .008, kerb);
        if (cell(i - 1, j) === GR.ROAD) quad(x0, z0, x0 + .16, z0 + CELL, .008, kerb);
        if (cell(i, j + 1) === GR.ROAD) quad(x0, z0 + CELL - .16, x0 + CELL, z0 + CELL, .008, kerb);
        if (cell(i, j - 1) === GR.ROAD) quad(x0, z0, x0 + CELL, z0 + .16, .008, kerb);
      }
    }
    c2.set(0xfbf3e2);
    for (const [x, z, w, l] of T.marks) quad(x - w / 2, z - l / 2, x + w / 2, z + l / 2, .01, c2);
    const band = (w0, w1, k) => { const a = half + w0, b = half + w1; quad(-b, -b, b, -a, -.01, k); quad(-b, a, b, b, -.01, k); quad(-b, -a, -a, a, -.01, k); quad(a, -a, b, a, -.01, k); };
    band(0, 1.2, col(0xfdf6e4)); band(1.2, 5, shallow); band(5, 11, col(pal.sea).lerp(col(0xffffff), .12)); band(11, 1500, col(pal.sea));   // the sea is a frame round the island, so nothing lies under the pits
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
    const N = new Float32Array(P.length); for (let i = 1; i < N.length; i += 3) N[i] = 1; g.setAttribute('normal', new THREE.BufferAttribute(N, 3));
    const ground = new THREE.Mesh(g, this.groundMat); ground.receiveShadow = true; ground.userData.own = true; ground.frustumCulled = false;
    this.town.add(ground); this.groundTris = P.length / 9;

    // Things: one InstancedMesh per model, filled each frame with what is in view.
    const counts = {}; for (const o of game.objs) counts[o.m.name] = (counts[o.m.name] || 0) + 1;
    this.byName = {};
    for (const name of Object.keys(counts)) {
      const G = this.geos[name]; if (!G) continue;
      const mesh = new THREE.InstancedMesh(G.geo, this.objMat, counts[name]);
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(counts[name] * 3).fill(1), 3); mesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
      mesh.count = 0; mesh.frustumCulled = false; mesh.castShadow = true; mesh.userData.tris = G.tris;
      this.town.add(mesh); this.meshes.push(mesh); this.byName[name] = mesh;
    }
    for (const o of game.objs) {
      o.mesh = this.byName[o.m.name];
      this.m4.compose(this.v1.set(o.x, -o.sink, o.z), this.q1.setFromAxisAngle(this.Y, o.yaw), this.v2.set(1, 1, 1));
      o.mat = new Float32Array(this.m4.elements);
    }
    for (const h of game.holes) {
      const group = new THREE.Group(), rim = new THREE.Mesh(rimGeometry(h.color), this.rimMat), pit = new THREE.Mesh(this.pitGeo, this.pitMat), floor = new THREE.Mesh(this.floorGeo, this.floorMat);
      group.add(rim, pit, floor); this.scene.add(group);
      this.holeViews.push({ h, group, rim, pit, floor });
    }
    const P0 = game.player; this.target.set(P0.x, 0, P0.z); this.camDist = this.distFor(P0.r) * 1.5;
    this.game = game;
  }

  distFor(r) {
    const span = 10 + 5.4 * r + .06 * r * r;               // metres of ground across the short side of the screen
    const a = this.camera.aspect, t = Math.tan(this.camera.fov * Math.PI / 360);
    return span / (2 * t * Math.min(1, a)) * (a < 1 ? .78 : 1);
  }
  groundAt(nx, ny, out) {
    this.ray.setFromCamera({ x: nx, y: ny }, this.camera);
    return this.ray.ray.intersectPlane(this.plane, out);
  }
  screenOf(x, y, z, out) {
    this.v1.set(x, y, z).project(this.camera);
    out.x = (this.v1.x * .5 + .5) * this.w; out.y = (-this.v1.y * .5 + .5) * this.h; out.on = this.v1.z < 1;
    return out;
  }

  // Draws the town for this frame.
  update(game, dt) {
    const P = game.player, cam = this.camera;
    const k = Math.min(1, dt * 5);
    this.target.x += (P.x - this.target.x) * k; this.target.z += (P.z - this.target.z) * k;
    this.camDist += (this.distFor(P.rT) * (this.wide || 1) - this.camDist) * Math.min(1, dt * 1.8);
    let sx = 0, sz = 0;
    if (this.shake > 0) { this.shake = Math.max(0, this.shake - dt * 3); sx = Math.sin(this.shake * 47) * this.shake * .04 * this.camDist * .1; sz = Math.cos(this.shake * 39) * this.shake * .04 * this.camDist * .1; }
    cam.position.set(this.target.x + sx, Math.sin(PITCH) * this.camDist, this.target.z + Math.cos(PITCH) * this.camDist + sz);
    cam.lookAt(this.target.x + sx, 0, this.target.z + sz);
    cam.near = Math.max(.5, this.camDist * .05); cam.far = this.camDist * 4 + 200; cam.updateProjectionMatrix(); cam.updateMatrixWorld();

    // The part of the ground in view.
    let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
    for (const [nx, ny] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { const p = this.groundAt(nx, ny, this.v1); if (p) { x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); z0 = Math.min(z0, p.z); z1 = Math.max(z1, p.z); } }
    const V = this.view; V.x0 = x0 - 9; V.x1 = x1 + 9; V.z0 = z0 - 6; V.z1 = z1 + 16;

    // The sun follows the view; its shadow box is snapped to whole texels so that shadows do not crawl.
    if (this.shadows) {
      const ext = Math.max(x1 - x0, z1 - z0) * .5 + 8, sc = this.sun.shadow.camera, tex = ext * 2 / 1024;
      const cx = Math.round((x0 + x1) / 2 / tex) * tex, cz = Math.round((z0 + z1) / 2 / tex) * tex;
      this.sun.target.position.set(cx, 0, cz); this.sun.position.set(cx - ext * .55, ext * 1.25, cz + ext * .5);
      if (Math.abs(sc.right - ext) > .01) { sc.left = -ext; sc.right = ext; sc.top = ext; sc.bottom = -ext; sc.near = ext * .2; sc.far = ext * 3.2; sc.updateProjectionMatrix(); }
      this.sun.target.updateMatrixWorld();
    } else { this.sun.position.set(this.target.x - 6, 12, this.target.z + 5); this.sun.target.position.copy(this.target); this.sun.target.updateMatrixWorld(); }

    // The Nibbles.
    for (let i = 0; i < this.holeViews.length; i++) {
      const hv = this.holeViews[i], h = hv.h, u = this.holesU.value[i];
      const pulse = 1 + Math.sin(h.pop * Math.PI) * .12, gone = h.alive ? 0 : h.gone;
      const r = h.r * pulse * (1 - gone);
      if (r < .03) { hv.group.visible = false; u.set(0, 0, -1); continue; }
      hv.group.visible = true; hv.group.position.set(h.x, 0, h.z);
      const sq = Math.sin(h.squash * Math.PI) * .1, ry = Math.pow(h.r, .72) * (1 + Math.sin(h.pop * Math.PI) * .5);
      hv.rim.scale.set(r * (1 + sq), ry, r * (1 - sq));
      const depth = r * 1.7 + .5;
      hv.pit.scale.set(r * 1.01, depth, r * 1.01); hv.floor.scale.set(r, 1, r); hv.floor.position.y = -depth;
      hv.rim.visible = !(h.safe > 0 && Math.sin(h.safe * 22) > .2);
      u.set(h.x, h.z, r);
    }

    // The things in view.
    for (const m of this.meshes) m.count = 0;
    const gn = game.gn, G = 4, hf = game.half;
    const gx0 = clamp(Math.floor((V.x0 + hf) / G), 0, gn - 1), gx1 = clamp(Math.floor((V.x1 + hf) / G), 0, gn - 1);
    const gz0 = clamp(Math.floor((V.z0 + hf) / G), 0, gn - 1), gz1 = clamp(Math.floor((V.z1 + hf) / G), 0, gn - 1);
    const lim = FIT * P.r;
    // Far away, the smallest things shrink into the ground and are not drawn: they are specks by then.
    const small = this.camDist * this.cullK, sm = this.sm || (this.sm = new Float32Array(16));
    for (let gz = gz0; gz <= gz1; gz++) for (let gx = gx0; gx <= gx1; gx++) {
      const cellList = game.grid[gx + gz * gn];
      for (let i = 0; i < cellList.length; i++) {
        const o = cellList[i], mesh = o.mesh; if (!mesh || o.fit < small) continue;
        const idx = mesh.count++, im = mesh.instanceMatrix.array, ic = mesh.instanceColor.array, c3 = idx * 3;
        if (o.dis) { this.compose(o, o.x, -o.sink, o.z, 1); im.set(this.m4.elements, idx * 16); }
        else if (o.fit < small * 1.3) { const s = (o.fit / small - 1) / .3; sm.set(o.mat); for (let e = 0; e < 11; e++) sm[e] *= s; im.set(sm, idx * 16); }
        else im.set(o.mat, idx * 16);
        if (o.fit < lim) { ic[c3] = 1; ic[c3 + 1] = 1; ic[c3 + 2] = 1; }
        else if (o.wob > 0) { const f = o.wob * (.55 + .45 * Math.sin(o.wobT * 17)); ic[c3] = .9 + .1 * f; ic[c3 + 1] = .88 - .38 * f; ic[c3 + 2] = .9 - .4 * f; }
        else { ic[c3] = .9; ic[c3 + 1] = .88; ic[c3 + 2] = .9; }
      }
    }
    for (const o of game.falling) {
      const mesh = o.mesh; if (!mesh || mesh.count >= mesh.instanceMatrix.count) continue;
      const idx = mesh.count++, c3 = idx * 3, ic = mesh.instanceColor.array;
      this.compose(o, o.px, o.py, o.pz, o.sc); mesh.instanceMatrix.array.set(this.m4.elements, idx * 16);
      ic[c3] = o.dark; ic[c3 + 1] = o.dark * .96; ic[c3 + 2] = o.dark * .98;
    }
    let tris = this.groundTris;
    for (const m of this.meshes) {
      m.visible = m.count > 0; if (!m.count) continue;
      const a = m.instanceMatrix, b = m.instanceColor;
      a.clearUpdateRanges(); a.addUpdateRange(0, m.count * 16); a.needsUpdate = true;
      b.clearUpdateRanges(); b.addUpdateRange(0, m.count * 3); b.needsUpdate = true;
      tris += m.count * m.userData.tris;
    }
    this.trisInView = Math.round(tris);
    // Hold the triangle count near the budget: cull a little harder when over it, ease back when well under.
    const budget = this.quality <= 1 ? 100000 : 150000;
    if (tris > budget) this.cullK = Math.min(.03, this.cullK * 1.03); else if (tris < budget * .75) this.cullK = Math.max(.0062, this.cullK * .99);
  }
  compose(o, x, y, z, s) {
    this.q1.setFromAxisAngle(this.Y, o.yaw);
    if (o.tilt) { this.q2.setFromAxisAngle(this.ax.set(o.uz, 0, -o.ux), o.tilt); this.q1.premultiply(this.q2); }
    this.m4.compose(this.v1.set(x, y, z), this.q1, this.v2.set(s, s, s));
  }
  render() {
    if (this.count) this.renderer.render(this.count.scene, this.count.camera);
    else this.renderer.render(this.scene, this.camera);
  }

  /* ---------------------------------------------------------------- the count ----------------------------------- */

  // list: [{ name, n }]. Everything swallowed pours out of the Nibble onto a table and piles up.
  startCount(list, cat, rimColor) {
    this.endCount();
    const scene = new THREE.Scene(); scene.background = col(0xfdeccf);
    const camera = new THREE.PerspectiveCamera(34, this.w / this.h, .5, 200);
    const hemi = new THREE.HemisphereLight(0xfffaf0, 0xf0d2b0, 1.6), sun = new THREE.DirectionalLight(0xfff0d8, 2);
    sun.position.set(-6, 14, 8); sun.castShadow = this.shadows; sun.shadow.mapSize.set(1024, 1024);
    Object.assign(sun.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9, near: 2, far: 40 }); sun.shadow.camera.updateProjectionMatrix(); sun.shadow.bias = -.0008; sun.shadow.normalBias = .03;
    scene.add(hemi, sun);
    const table = new THREE.Mesh(new THREE.CylinderGeometry(5.1, 5.4, .6, 56), new THREE.MeshLambertMaterial({ color: 0xfff6e2 })); table.position.y = -.3; table.receiveShadow = true;
    const cloth = new THREE.Mesh(new THREE.CylinderGeometry(4.5, 4.5, .04, 56), new THREE.MeshLambertMaterial({ color: 0x9fe3d5 })); cloth.position.y = .02; cloth.receiveShadow = true;
    const spout = new THREE.Group(), rg = rimGeometry(rimColor), rim = new THREE.Mesh(rg, this.rimMat), dark = new THREE.Mesh(new THREE.CircleGeometry(1, 40), new THREE.MeshBasicMaterial({ color: 0x1a0f18, side: THREE.DoubleSide }));
    dark.rotation.x = Math.PI / 2; dark.position.y = -.04; spout.add(rim, dark); spout.scale.set(1.7, 1.7, 1.7); spout.rotation.x = Math.PI * .66; spout.position.set(0, 9.9, -.6);   // tipped over, mouth toward us
    scene.add(table, cloth, spout);
    // What to draw: at most MAXN pieces; when there are more, one piece stands for several.
    const total = list.reduce((s, e) => s + e.n, 0), MAXN = 150, rep = Math.max(1, Math.ceil(total / MAXN));
    const items = [], meshes = {}, R = (() => { let s = 12345; return () => (s = (s * 16807) % 2147483647) / 2147483647; })();
    for (const e of list) {
      const m = cat[e.name], G = this.geos[e.name]; if (!m || !G) continue;
      const pieces = Math.ceil(e.n / rep), big = Math.max(m.size[0], m.size[1], m.size[2]), want = .62 + .27 * m.tier, s = want / big;
      const mesh = new THREE.InstancedMesh(G.geo, this.objMat, pieces); mesh.count = 0; mesh.castShadow = true; mesh.frustumCulled = false; scene.add(mesh); meshes[e.name] = mesh;
      let left = e.n;
      for (let i = 0; i < pieces; i++) { const worth = Math.min(rep, left); left -= worth; items.push({ name: e.name, kind: m.kind, mesh, s, rad: want * .5, hgt: m.size[1] * s, worth, st: 0 }); }
    }
    const dur = clamp(1.2 + items.length * .05, 1.6, 7.5);
    items.forEach((it, i) => { it.at = .5 + (items.length > 1 ? i / (items.length - 1) : 0) * dur; });
    this.count = { scene, camera, spout, items, meshes, t: 0, next: 0, live: [], hf: new Float32Array(26 * 26), R, done: false, total, landed: [], rimGeo: rg, extra: [table, cloth, dark] };
    this.frameCount();
  }
  frameCount() {
    const c = this.count.camera, a = this.w / this.h; c.aspect = a;
    const d = a < 1 ? 10.8 / (.611 * Math.max(.4, a)) : 23;
    // In portrait the tally sits below the pile, in landscape beside it.
    c.position.set(0, d * .42 + 3.4, d); c.lookAt(0, 3.6, 0); c.updateProjectionMatrix();
    if (a < 1) c.setViewOffset(this.w, this.h, 0, this.h * .1, this.w, this.h); else c.setViewOffset(this.w, this.h, this.w * .16, 0, this.w, this.h);
  }
  // Returns the pieces that landed during this step (for the tally and the sound).
  stepCount(dt, fast) {
    const c = this.count; if (!c) return [];
    if (fast) dt *= 6;
    c.t += dt; c.landed.length = 0;
    const HN = 26, HS = 12 / HN, hAt = (x, z) => { const i = clamp(Math.floor((x + 6) / HS), 0, HN - 1), j = clamp(Math.floor((z + 6) / HS), 0, HN - 1); return c.hf[i + j * HN]; };
    while (c.next < c.items.length && c.items[c.next].at <= c.t) {
      const it = c.items[c.next++], spread = 1.2 + Math.sqrt(c.next) * .3;
      let bx = 0, bz = 0, bh = 1e9;
      for (let k = 0; k < 4; k++) { const a = c.R() * 6.283, d = Math.sqrt(c.R()) * Math.min(3.5, spread), x = Math.cos(a) * d, z = Math.sin(a) * d, h = hAt(x, z) + d * .06; if (h < bh) { bh = h; bx = x; bz = z; } }
      it.tx = bx; it.tz = bz; it.x = (c.R() - .5) * 1.2; it.z = (c.R() - .5) * .8; it.y = 9.4; it.vy = -2; it.t = 0;
      it.ax = new THREE.Vector3(c.R() - .5, c.R() - .5, c.R() - .5).normalize(); it.ang = c.R() * 6; it.w = 4 + c.R() * 6; it.idx = it.mesh.count++; it.st = 1; it.sq = 0;
      it.rest = c.R() < .55 ? 0 : (c.R() - .5) * 2.6;
      c.live.push(it);
    }
    for (let i = c.live.length - 1; i >= 0; i--) {
      const it = c.live[i];
      if (it.st === 1) {
        it.t += dt; it.vy -= 30 * dt; it.y += it.vy * dt; it.ang += it.w * dt;
        const k = Math.min(1, dt * 3.2); it.x += (it.tx - it.x) * k; it.z += (it.tz - it.z) * k;
        const floor = hAt(it.x, it.z);
        if (it.y <= floor) {
          it.y = floor; it.st = 2; it.sq = 1; c.landed.push(it);
          const i0 = Math.floor((it.x - it.rad + 6) / HS), i1 = Math.floor((it.x + it.rad + 6) / HS), j0 = Math.floor((it.z - it.rad + 6) / HS), j1 = Math.floor((it.z + it.rad + 6) / HS);
          const top = floor + Math.min(it.hgt, it.rad * 1.6) * .4;
          for (let j = j0; j <= j1; j++) for (let ii = i0; ii <= i1; ii++) if (ii >= 0 && j >= 0 && ii < HN && j < HN) c.hf[ii + j * HN] = Math.max(c.hf[ii + j * HN], top);
        }
      } else if (it.sq > 0) it.sq = Math.max(0, it.sq - dt * 5); else { c.live[i] = c.live[c.live.length - 1]; c.live.pop(); it.st = 3; }
      const b = Math.sin(it.sq * Math.PI) * .22;
      if (it.st === 1) this.q1.setFromAxisAngle(it.ax, it.ang); else this.q1.setFromAxisAngle(this.ax.set(1, 0, .3).normalize(), it.rest).multiply(this.q2.setFromAxisAngle(this.Y, it.ang));
      this.m4.compose(this.v1.set(it.x, it.y, it.z), this.q1, this.v2.set(it.s * (1 + b), it.s * (1 - b), it.s * (1 + b)));
      it.mesh.setMatrixAt(it.idx, this.m4); it.mesh.setColorAt(it.idx, this.white || (this.white = col(0xffffff))); it.mesh.instanceMatrix.needsUpdate = true; if (it.mesh.instanceColor) it.mesh.instanceColor.needsUpdate = true;
    }
    c.spout.rotation.z = Math.sin(c.t * 9) * (c.next < c.items.length ? .05 : 0);
    if (c.next >= c.items.length && !c.live.length) c.done = true;
    return c.landed;
  }
  endCount() {
    const c = this.count; if (!c) return;
    for (const k in c.meshes) c.meshes[k].dispose();
    c.rimGeo.dispose(); for (const m of c.extra) { m.geometry.dispose(); m.material.dispose(); }
    this.count = null;
  }
  perf() {
    const i = this.renderer.info.render;
    return { calls: i.calls, triangles: i.triangles, trisInView: this.trisInView, dpr: this.dpr, quality: this.quality, shadows: this.shadows };
  }
}
