/* Flingwood: the engine. FW.game (play, camera, input, drawing) and FW.test (headless play for level designers).

   ===================================================================================================================
   FOR LEVEL DESIGNERS: FW.test
   ===================================================================================================================
   All of FW.test runs the SAME physics and damage code as real play (the Sim class below), with no drawing, no timers
   and no randomness, so the same level and plan always give the same result. Run it in the browser console, or with
       WS=915,412 ~/.venv/bin/python3 tests/drive.py out.png http://127.0.0.1:8769/flingwood/ 3 "JSON.stringify(FW.test.run(3, [{angle:32,power:0.9,tap:null}]))"

   FW.test.stable(level, seconds = 4)
       → { ok, broke:[...], moved:[{i, t, dx, dy, da}], maxMove, tinkersLeft }
       Builds the level exactly as written (no settling help), keeps everything awake for `seconds` with no shot, and
       reports any object that broke, was damaged, or ended more than 5 cm or 3 degrees from where the level put it.
       i is the index in level.objs. A level must be stable() before anything else is worth testing.

   FW.test.run(level, plan) → { won, score, stars, tinkersLeft, steps, shotsUsed, bonus, state }
       level: a level object, or an index into FW.levels.
       plan:  [ { angle, power, tap }, ... ] one entry per shot, in the order of level.shots.
              angle = degrees above horizontal (0 = flat to the right, 90 = straight up),
              power = 0..1 of a full pull,
              tap   = seconds after launch at which the ability is triggered, or null for no tap.
       Before each shot the world is given time to come to rest (as a player's aiming would give it). The run stops at
       a win, a loss, or when the plan has no entry for the next hero. steps counts physics steps of 1/60 s.

   FW.test.search(level, tries = 200, opts) → { plan, result, tries }
       Seeded random search with hill climbing for a good plan; result is run(level, plan). Half of the tries aim at a
       Tinker or a block with a ballistic guess, the rest change the best plan so far a little.
       opts: { seed: 1, maxMs: 0 (no limit), needWin: false (stop at the first win when true) }.
       A try takes from about 5 ms (a small level) to 200 ms (sixty blocks and six heroes).

   FW.test.aim(angle, x, y) → the power (0..1) that sends a hero through the point (x, y) at that launch angle, or 0 when
       no power can.
   FW.test.preview(angle, power, seconds) → [ {x, y}, ... ] the flight path with nothing in the way, one point per step.
   FW.test.Sim is the simulation class itself:  var s = new FW.test.Sim(level); s.fire(40, 1); s.step(); s.ability(); ...

   What decides damage, hit points and score is documented at the top of js/data.js.

   ===================================================================================================================
   FOR AUTOMATED TESTS: window.__fw
   ===================================================================================================================
   __fw.start(i)                 start level i
   __fw.fire(angle, power, tap)  launch the loaded hero exactly as a release of the sling would (tap in seconds or null)
   __fw.pull(angle, power)       draw the sling back and hold it (for screenshots of the aim); __fw.pull() lets go, no shot
   __fw.tap()                    trigger the ability now
   __fw.skip(seconds)            run the simulation forward at once
   __fw.state()                  { state, score, tinkersLeft, shotsLeft, steps, hero:{x,y,vx,vy}|null, bodies, awake,
                                   cam:{x,z,groundY}, fps, frameMs, stepMs }
   __fw.sim                      the live Sim

   ===================================================================================================================
   Layout of this file: helpers · Sim (physics, damage, abilities, flow) · FW.test · built-in test levels ·
   FW.game (state, events, progress) · camera · input · drawing · placeholders · main loop · page sizing.
   =================================================================================================================== */
(function () {
  'use strict';
  var FW = window.FW = window.FW || {};
  var pl = window.planck;
  var D = FW.data;
  var STEP = 1 / 60;
  var ART = 64;                 // art pixels per metre
  var RAD = Math.PI / 180;
  var T = D.tune, SL = D.sling;

  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function lerp(a, b, k) { return a + (b - a) * k; }
  function hyp(x, y) { return Math.sqrt(x * x + y * y); }
  function V(x, y) { return new pl.Vec2(x, y); }

  /* =================================================================================================================
     Sim: one level being played. No drawing, no clocks, no Math.random. Real play and FW.test both drive it by
     calling step() (1/60 s), fire()/launch() and ability(). It reports what happens through an optional hook
     function hook(name, a, b, c, d) which the game uses for effects, sound and events.
     ================================================================================================================= */

  var GROUND = { type: 'ground', mat: 'ground' };
  /* planck keeps polygons about 1.5 cm apart (its collision skin). Polygons are made this much smaller on every side
     so that blocks rest exactly where their sizes say: a level's numbers are what you see. */
  var SKIN = 0.0075;

  function Sim(level, o) {
    o = o || {};
    this.level = level;
    this.hook = o.hook || null;
    this.time = 0; this.steps = 0; this.score = 0; this.bonus = 0;
    this.ents = [];             // blocks, props, Tinkers and heroes that still have a body
    this.active = [];           // heroes in the world (flying, spent, acorns)
    this.hero = null;           // the hero the camera follows and the tap acts on
    this.shots = (level.shots || []).slice();
    this.next = 0;              // index in shots of the hero on the sling
    this.state = 'aim';
    this.tinkersLeft = 0; this.tinkersTotal = 0;
    this.calmT = 0; this.stillT = 0; this.crushT = null; this.winT = null; this.settleT = 0; this.launchT = 0;
    this.hits = []; this.drilled = []; this.kicks = [];
    this.brokeLog = [];         // indices of level objects that broke (for FW.test.stable)
    this.quiet = false;         // true while the level is being settled: no damage, no hooks
    this.killsThisShot = 0;
    this._build(!!o.raw);
  }

  Sim.prototype.emit = function (name, a, b, c, d) { if (this.hook && !this.quiet) this.hook(name, a, b, c, d); };

  Sim.prototype._build = function (raw) {
    var self = this, L = this.level, i, o;
    var w = this.world = new pl.World({ gravity: V(0, -D.gravity), allowSleep: true });
    var g = w.createBody({ type: 'static', position: V(0, 0) });
    g.createFixture({ shape: new pl.Box(400, 10, V(100, -10 - SKIN), 0), friction: 0.9, restitution: 0.05 });
    g.setUserData(GROUND);
    this.ground = g;

    var x0 = 4, x1 = 8, top = 3, any = false;
    for (i = 0; i < (L.objs || []).length; i++) {
      o = L.objs[i];
      var e = this._add(o, i);
      if (!e) continue;
      var rad = e.rad;
      if (!any) { x0 = e.x - rad; x1 = e.x + rad; top = e.y + rad; any = true; }
      else { x0 = Math.min(x0, e.x - rad); x1 = Math.max(x1, e.x + rad); top = Math.max(top, e.y + rad); }
    }
    this.box = { x0: x0, x1: x1, top: top };                       // where the structure is (for the camera)
    this.bounds = { x0: Math.min(-14, x0 - 14), x1: Math.max(x1 + 16, 30), y0: -3 };   // leave this and you are gone

    w.on('pre-solve', function (c) { self._pre(c); });
    w.on('post-solve', function (c, imp) { self._post(c, imp); });

    if (!raw) {
      /* Let the level sit for a moment with damage off (closes the small gaps a designer leaves), then put every
         body to sleep: a tower stands perfectly still until something touches it. */
      this.quiet = true;
      for (i = 0; i < 45; i++) w.step(STEP, 8, 3);
      this.quiet = false;
      this.hits.length = 0; this.drilled.length = 0; this.kicks.length = 0;
      for (i = 0; i < this.ents.length; i++) {
        var b = this.ents[i].body;
        b.setLinearVelocity(V(0, 0)); b.setAngularVelocity(0); b.setAwake(false);
      }
    }
    for (i = 0; i < this.ents.length; i++) this._read(this.ents[i], true);
  };

  /* Make the body for one level entry. */
  Sim.prototype._add = function (o, index) {
    var e = { index: index, x: +o.x || 0, y: +o.y || 0, a: (+o.a || 0) * RAD, px: 0, py: 0, pa: 0, dead: false,
              dmg: 0, hurtT: -9, seed: (index * 7919 + 13) | 0, vx: 0, vy: 0 };
    var shape, def, bodyDef = { type: 'dynamic', position: V(e.x, e.y), angle: e.a };
    if (o.t === 'tinker') {
      def = D.tinkers[o.k] || D.tinkers.tinker;
      e.type = 'tinker'; e.kind = D.tinkers[o.k] ? o.k : 'tinker'; e.r = def.r; e.rad = def.r;
      e.maxHp = e.hp = def.hp; e.points = def.score; e.def = def;
      shape = new pl.Circle(def.r);
      bodyDef.angularDamping = 3; bodyDef.linearDamping = 0.05;
      e.fix = { shape: shape, density: def.density, friction: 0.8, restitution: 0.1 };
      this.tinkersLeft++; this.tinkersTotal++;
    } else if (o.t === 'crate' || o.t === 'barrel' || o.t === 'spring') {
      def = D.props[o.t];
      e.type = 'prop'; e.kind = o.t; e.mat = def.mat; e.w = def.w; e.h = def.h; e.def = def;
      e.maxHp = e.hp = def.hp; e.points = def.score; e.rad = hyp(def.w, def.h) / 2;
      shape = new pl.Box(def.w / 2 - SKIN, def.h / 2 - SKIN);
      e.fix = { shape: shape, density: def.density, friction: def.friction, restitution: def.restitution };
      e.lit = false; e.boomAt = 0; e.sprungT = -9;
    } else if (o.t === 'box' || o.t === 'ball' || o.t === 'tri') {
      def = D.mats[o.m] || D.mats.wood;
      e.type = 'block'; e.shape = o.t; e.mat = D.mats[o.m] ? o.m : 'wood'; e.def = def;
      e.w = +o.w || 1; e.h = o.t === 'ball' ? e.w : (+o.h || 1);
      var area;
      if (o.t === 'ball') { shape = new pl.Circle(e.w / 2); area = Math.PI * e.w * e.w / 4; e.rad = e.w / 2; bodyDef.angularDamping = 0.6; }
      else if (o.t === 'tri') {
        var kx = 1 - 3.4 * SKIN / e.w, ky = 1 - 3.4 * SKIN / e.h;
        shape = new pl.Polygon([V(-e.w / 2 + SKIN, -e.h / 2 + SKIN), V(-e.w / 2 + SKIN + (e.w - 2 * SKIN) * kx, -e.h / 2 + SKIN), V(-e.w / 2 + SKIN, -e.h / 2 + SKIN + (e.h - 2 * SKIN) * ky)]);
        area = e.w * e.h / 2; e.rad = hyp(e.w, e.h) / 2;
      } else { shape = new pl.Box(e.w / 2 - SKIN, e.h / 2 - SKIN); area = e.w * e.h; e.rad = hyp(e.w, e.h) / 2; }
      e.maxHp = e.hp = def.hp * clamp(0.5 + area, 0.6, 1.6); e.points = def.score;
      e.fix = { shape: shape, density: def.density, friction: def.friction, restitution: def.restitution };
    } else return null;
    e.body = this.world.createBody(bodyDef);
    e.body.createFixture(e.fix);
    e.body.setUserData(e);
    e.mass = e.body.getMass();
    this.ents.push(e);
    return e;
  };

  Sim.prototype._read = function (e, snap) {
    var b = e.body; if (!b) return;
    var p = b.getPosition(), v = b.getLinearVelocity();
    e.x = p.x; e.y = p.y; e.a = b.getAngle(); e.vx = v.x; e.vy = v.y;
    if (snap) { e.px = e.x; e.py = e.y; e.pa = e.a; }
  };

  /* ---- contacts ---------------------------------------------------------------------------------------------- */

  function drillable(e) { return (e.type === 'block' && e.mat === 'wood') || (e.type === 'prop' && e.mat === 'wood'); }

  Sim.prototype._pre = function (c) {
    var ba = c.getFixtureA().getBody(), bb = c.getFixtureB().getBody();
    var A = ba.getUserData(), B = bb.getUserData();
    c._vn = 0;
    if (this.quiet) return;
    /* the mole's drill: wood is no obstacle, it is lunch */
    if (A.drill > 0 && drillable(B)) { c.setEnabled(false); this._drillMark(A, B); return; }
    if (B.drill > 0 && drillable(A)) { c.setEnabled(false); this._drillMark(B, A); return; }
    var m = c.getManifold();
    if (!m || !m.pointCount) return;
    var wm = c.getWorldManifold(null);
    if (!wm) return;
    var n = wm.normal, p = wm.points[0];
    var va = ba.getLinearVelocityFromWorldPoint(p), vb = bb.getLinearVelocityFromWorldPoint(p);
    c._vn = (va.x - vb.x) * n.x + (va.y - vb.y) * n.y;     // approach speed along the normal (A towards B)
    c._x = p.x; c._y = p.y; c._nx = n.x; c._ny = n.y;
  };

  Sim.prototype._drillMark = function (hero, e) {
    if (e.drillStep !== this.steps) { e.drillStep = this.steps; e.drillBy = hero; this.drilled.push(e); }
  };

  Sim.prototype._post = function (c, imp) {
    if (this.quiet) return;
    var A = c.getFixtureA().getBody().getUserData(), B = c.getFixtureB().getBody().getUserData();
    if (A.type === 'hero' && A.touchT == null && B.type !== 'hero') A.touchT = this.time;
    if (B.type === 'hero' && B.touchT == null && A.type !== 'hero') B.touchT = this.time;
    var vn = c._vn, n = c.getManifold().pointCount, J = 0, i;
    for (i = 0; i < n; i++) J += imp.normalImpulses[i];
    if (!(vn >= T.minSpeed)) {
      /* a slow contact does no damage, but a Tinker remembers what rests on it (see "crushing" in step) */
      if (A.type === 'tinker' && B.type !== 'ground' && B.y > A.y + 0.1) A.load = (A.load || 0) + J;
      else if (B.type === 'tinker' && A.type !== 'ground' && A.y > B.y + 0.1) B.load = (B.load || 0) + J;
      return;
    }
    if (J < 0.25) return;
    /* a contact can be solved twice in one step (once more by the bullet code): keep the stronger */
    /* (planck reuses contact objects, also between worlds, hence the check of whose mark it is) */
    if (c._hs === this.steps && c._hw === this && c._h) { if (J > c._h.J) c._h.J = J; return; }
    var h = { A: A, B: B, J: J, vn: vn, x: c._x, y: c._y, nx: c._nx, ny: c._ny };
    c._hs = this.steps; c._hw = this; c._h = h;
    this.hits.push(h);
  };

  function heroMult(o, mat) {
    var H = D.heroes[o.kind], m = (H && H.dmg && H.dmg[mat]) || 1;
    return o.boostT > 0 ? m * (o.boost || 1) : m;
  }

  Sim.prototype._hits = function () {
    var hs = this.hits, i, h;
    for (i = 0; i < hs.length; i++) {
      h = hs[i];
      this._hit(h.A, h.B, h, 1);
      this._hit(h.B, h.A, h, -1);
      this.emit('hit', h);
    }
    hs.length = 0;
    /* springs throw what landed on them */
    for (i = 0; i < this.kicks.length; i++) {
      var k = this.kicks[i], e = k.e;
      if (e.dead || !e.body) continue;
      var v = e.body.getLinearVelocity(), along = v.x * k.x + v.y * k.y;
      if (along < k.v) { e.body.setLinearVelocity(V(v.x + (k.v - along) * k.x, v.y + (k.v - along) * k.y)); e.body.setAwake(true); }
    }
    this.kicks.length = 0;
    /* the drill chews */
    for (i = 0; i < this.drilled.length; i++) {
      var d = this.drilled[i], m = d.drillBy;
      if (d.dead || !m || !m.body) continue;
      var H = D.heroes[m.kind];
      this._damage(d, H.ab.dps * STEP * H.dmg.wood, m, d.x, d.y);
      var mv = m.body.getLinearVelocity();
      m.body.setLinearVelocity(V(mv.x * 0.992, mv.y * 0.992));
      if ((this.steps & 3) === 0) this.emit('fx', 'break', m.x, m.y, { mat: 'wood', size: 0.3, small: true });
    }
    this.drilled.length = 0;
    /* a hero that smashed right through something keeps part of the speed it had */
    for (i = 0; i < this.active.length; i++) {
      var a = this.active[i];
      if (a.punch > 0 && a.body) {
        var cv = a.body.getLinearVelocity();
        a.body.setLinearVelocity(V(lerp(cv.x, a.pvx, a.punch), lerp(cv.y, a.pvy, a.punch)));
      }
      a.punch = 0;
    }
  };

  /* e was hit by o with impulse h.J; side = 1 when e is the contact's body A */
  Sim.prototype._hit = function (e, o, h, side) {
    if (e.dead || e.type === 'ground') return;
    var J = h.J;
    if (e.type === 'hero') {
      if (e.slam) { e.slam = false; this._shock(e); }
      if (!e.firstHit) { e.firstHit = true; this.emit('heroHit', e, o, h); }
      return;
    }
    if (e.type === 'tinker') {
      if (J <= T.tinkerTough) return;
      this._damage(e, (J - T.tinkerTough) * (o.type === 'hero' ? T.tinkerHeroMult * (o.boostT > 0 ? o.boost : 1) : 1), o, h.x, h.y);
      return;
    }
    if (e.kind === 'spring') {
      if (!o.body || o.type === 'ground') return;
      var ca = Math.cos(e.a), sa = Math.sin(e.a), ux = -sa, uy = ca;       // the spring's own "up"
      var sx = side * h.nx, sy = side * h.ny;                              // from the spring towards the other body
      if (sx * ux + sy * uy > 0.75) {
        var S = e.def;
        this.kicks.push({ e: o, x: ux, y: uy, v: clamp(h.vn * S.bounce + S.add, S.min, S.max) });
        e.sprungT = this.time;
        this.emit('sfx', 'thud', { mat: 'metal', force: 0.9 });
        this.emit('fx', 'dust', e.x + ux * 0.3, e.y + uy * 0.3, { size: 0.5 });
      }
      return;
    }
    var def = e.def;
    if (J <= def.tough) return;
    var mult = o.type === 'hero' ? heroMult(o, e.mat) : o.type === 'ground' ? T.groundMult : 1;
    this._damage(e, (J - def.tough) * mult, o, h.x, h.y);
  };

  Sim.prototype._damage = function (e, amount, src, x, y, soft) {
    if (e.dead || !(amount > 0) || e.lit) return;
    var real = Math.min(amount, e.hp);
    e.hp -= amount; e.hurtT = this.time;
    e.dmg = clamp(1 - e.hp / e.maxHp, 0, 1);
    var pts = Math.round(real * D.score.damage / 10) * 10;
    if (pts) { this.score += pts; this.emit('score', pts, x, y, null); }
    if (e.hp <= 0) this._kill(e, src);
    else if (e.type === 'tinker' && (!soft || this.steps % 24 === 0)) { this.emit('sfx', 'tinkerOuch'); this.emit('fx', 'sparks', e.x, e.y, { count: 6 }); }
  };

  Sim.prototype._kill = function (e, src) {
    if (e.dead) return;
    if (e.kind === 'barrel' && !e.lit) {       // a broken barrel goes off a moment later
      e.lit = true; e.boomAt = this.time + e.def.fuse; e.hp = 0; e.dmg = 1; e.boomSrc = src;
      return;
    }
    if (src && src.type === 'hero' && e.def && e.def.keep) src.punch = Math.max(src.punch || 0, e.def.keep);
    this._remove(e);
    this.brokeLog.push(e.index);
    this.score += e.points;
    if (e.type === 'tinker') {
      this.tinkersLeft--; this.killsThisShot++;
      this.emit('fx', 'gears', e.x, e.y, { kind: e.kind });
      this.emit('sfx', 'tinkerGone');
      this.emit('score', e.points, e.x, e.y, 'tinker');
      this.emit('tinkerGone', e, this.tinkersLeft === 0);
    } else {
      this.emit('fx', 'break', e.x, e.y, { mat: e.mat, size: Math.max(e.w, e.h), w: e.w, h: e.h, a: e.a / RAD, vx: e.vx, vy: e.vy, kind: e.kind || e.shape });
      this.emit('sfx', 'break', { mat: e.mat });
      this.emit('score', e.points, e.x, e.y, 'block');
    }
  };

  Sim.prototype._remove = function (e) {
    if (e.dead) return;
    e.dead = true;
    if (e.body) { this.world.destroyBody(e.body); e.body = null; }
    var i = this.ents.indexOf(e); if (i >= 0) this.ents.splice(i, 1);
    i = this.active.indexOf(e); if (i >= 0) this.active.splice(i, 1);
  };

  /* Radial blast: throws and damages everything within R. mul = optional damage multipliers by material. */
  Sim.prototype._blast = function (x, y, R, impulse, damage, src, mul) {
    var list = this.ents.slice(), i, e;
    for (i = 0; i < list.length; i++) {
      e = list[i];
      if (e === src || e.dead || !e.body) continue;
      var dx = e.x - x, dy = e.y - y, d = hyp(dx, dy);
      var f = 1 - Math.max(0, d - e.rad * 0.6) / R;
      if (f <= 0) continue;
      if (d < 0.001) { dx = 0; dy = 1; d = 1; }
      dx /= d; dy = dy / d + 0.3;
      var n = hyp(dx, dy); dx /= n; dy /= n;
      var imp = impulse * f * Math.sqrt(e.mass);
      e.body.applyLinearImpulse(V(dx * imp, dy * imp), e.body.getWorldCenter(), true);
      e.body.setAngularVelocity(e.body.getAngularVelocity() - dx * f * 3);
      if (e.type === 'hero') continue;
      var k = e.type === 'tinker' ? 0.5 : (mul ? (mul[e.mat] || 1) : 1);
      if (e.kind === 'spring') continue;
      this._damage(e, damage * f * k, src && src.type === 'hero' ? null : src, e.x, e.y);
    }
  };

  Sim.prototype._shock = function (e) {            // the badger lands
    var ab = D.heroes.badger.ab;
    this._blast(e.x, e.y - e.r * 0.5, ab.radius, ab.impulse, ab.damage, e, D.heroes.badger.dmg);
    this.emit('fx', 'dust', e.x, Math.max(0, e.y - e.r), { size: 2 });
    this.emit('fx', 'dust', e.x - 1.1, Math.max(0, e.y - e.r), { size: 1.2 });
    this.emit('fx', 'dust', e.x + 1.1, Math.max(0, e.y - e.r), { size: 1.2 });
    this.emit('fx', 'stars', e.x, e.y, { count: 7 });
    this.emit('sfx', 'thud', { mat: 'stone', force: 1 });
    this.emit('shake', 0.3);
  };

  Sim.prototype._booms = function () {
    for (var i = this.ents.length - 1; i >= 0; i--) {
      var e = this.ents[i];
      if (e && e.lit && !e.dead && this.time >= e.boomAt) {
        var P = e.def, x = e.x, y = e.y;
        this._remove(e);
        this.brokeLog.push(e.index);
        this.score += e.points;
        this.emit('fx', 'boom', x, y, { size: 1 });
        this.emit('fx', 'break', x, y, { mat: 'wood', size: 0.9, w: e.w, h: e.h, kind: 'barrel' });
        this.emit('sfx', 'boom');
        this.emit('score', e.points, x, y, 'block');
        this._blast(x, y, P.radius, P.impulse, P.damage, e, null);
        i = Math.min(i, this.ents.length);
      }
    }
  };

  /* ---- shots ------------------------------------------------------------------------------------------------- */

  /* Where the pouch is and how fast the hero leaves, for a shot of `angle` degrees and `power` 0..1. */
  function shot(angle, power, kind) {
    var H = D.heroes[kind] || D.heroes.hedgehog;
    var pull = clamp(power, 0, 1) * SL.maxPull, c = Math.cos(angle * RAD), s = Math.sin(angle * RAD);
    /* the same limits as the real sling (setPull): it only shoots forwards, and the pouch cannot go into the ground;
       the launch speed comes from the pull that is left, so FW.test can only make shots a player can make */
    var dx = Math.min(0.2, -c * pull), dy = -s * pull;
    if (SL.rest.y + dy < H.r + 0.06) dy = H.r + 0.06 - SL.rest.y;
    return { x: SL.rest.x + dx, y: SL.rest.y + dy, vx: -dx * SL.power, vy: -dy * SL.power };
  }
  /* The same sums planck does for a body in free flight: velocity first, then position. */
  function flight(s, steps, every, out) {
    out = out || [];
    var x = s.x, y = s.y, vx = s.vx, vy = s.vy, i;
    for (i = 1; i <= steps; i++) {
      vy -= D.gravity * STEP; x += vx * STEP; y += vy * STEP;
      if (i % every === 0) out.push({ x: x, y: y });
      if (y < 0) break;
    }
    return out;
  }

  Sim.prototype.loaded = function () { return this.state === 'aim' && this.next < this.shots.length ? this.shots[this.next] : null; };

  Sim.prototype.fire = function (angle, power) {
    var k = this.loaded(); if (!k) return null;
    var s = shot(angle, power, k);
    return this.launch(s.x, s.y, s.vx, s.vy);
  };

  Sim.prototype.launch = function (x, y, vx, vy) {
    var kind = this.loaded(); if (!kind) return null;
    var e = this._hero(kind, x, y, vx, vy);
    e.body.setAngularVelocity(-3);
    this.hero = e; this.next++;
    this.launchT = this.time; this.killsThisShot = 0;
    this._state('flying');
    this.emit('launch', e);
    return e;
  };

  Sim.prototype._hero = function (kind, x, y, vx, vy) {
    var H = D.heroes[kind] || D.heroes.hedgehog;
    var e = { type: 'hero', kind: kind, r: H.r, rad: H.r, x: x, y: y, a: 0, px: x, py: y, pa: 0, vx: vx, vy: vy, dead: false,
              used: false, touchT: null, firstHit: false, spent: false, spentT: 0, slowT: 0, bornT: this.time,
              drill: 0, slam: false, boost: 1, boostT: 0, punch: 0, pvx: vx, pvy: vy, abilityT: -9, index: -1 };
    e.body = this.world.createBody({ type: 'dynamic', position: V(x, y), bullet: true, angularDamping: 0.6, linearVelocity: V(vx, vy) });
    e.body.createFixture({ shape: new pl.Circle(H.r), density: H.density, friction: H.friction, restitution: H.restitution });
    e.body.setLinearVelocity(V(vx, vy));
    e.body.setUserData(e);
    e.mass = e.body.getMass();
    this.ents.push(e); this.active.push(e);
    return e;
  };

  /* The tap. Returns true when an ability went off. */
  Sim.prototype.ability = function () {
    var e = this.hero;
    if (!e || e.dead || !e.body || e.used || e.spent) return false;
    var H = D.heroes[e.kind], ab = H.ab;
    if (!H.ability) return false;
    if (e.touchT != null && !H.tapAfterHit) return false;
    e.used = true; e.abilityT = this.time;
    var b = e.body, v = b.getLinearVelocity(), vx = v.x, vy = v.y, sp = hyp(vx, vy), dx = sp > 0.2 ? vx / sp : 1, dy = sp > 0.2 ? vy / sp : 0, n, i;
    this.emit('sfx', 'ability', { kind: e.kind });
    switch (H.ability) {
      case 'dash':
        dy *= 0.75; n = hyp(dx, dy); dx /= n; dy /= n;
        sp = Math.max(sp * ab.speedMul, ab.minSpeed);
        b.setLinearVelocity(V(dx * sp, dy * sp)); b.setAngularVelocity(-28);
        e.boost = ab.boost; e.boostT = ab.boostTime;
        this.emit('fx', 'puff', e.x, e.y, { size: 0.6, kind: 'dash' });
        break;
      case 'scatter':
        this.emit('fx', 'puff', e.x, e.y, { size: 0.8, kind: 'scatter' });
        var x = e.x, y = e.y, born = e.bornT, mid = null;
        this._remove(e);
        sp *= ab.speedMul;
        for (i = -1; i <= 1; i++) {
          var an = Math.atan2(dy, dx) + i * ab.fan * RAD, c = Math.cos(an), s = Math.sin(an);
          var a = this._hero('acorn', x - s * i * 0.3 + c * 0.1, Math.max(0.25, y + c * i * 0.3 + s * 0.1), c * sp, s * sp);
          a.used = true; a.bornT = born; a.body.setAngularVelocity(-10 - i * 4);
          if (i === 0) mid = a;
        }
        this.hero = mid;
        break;
      case 'drill':
        sp = Math.max(sp, ab.minSpeed);
        b.setLinearVelocity(V(dx * sp, dy * sp)); b.setGravityScale(ab.gravity); b.setAngularVelocity(-40);
        e.drill = ab.time;
        this.emit('fx', 'puff', e.x, e.y, { size: 0.5, kind: 'drill' });
        break;
      case 'slam':
        b.setLinearVelocity(V(vx * 0.12, -ab.speed)); b.setAngularVelocity(0);
        e.slam = true; e.boost = ab.boost; e.boostT = 5;
        this.emit('fx', 'puff', e.x, e.y, { size: 0.7, kind: 'slam' });
        break;
      case 'hop':
        b.setLinearVelocity(V(Math.max(vx * ab.forward, ab.minForward), Math.max(vy, ab.up)));
        e.boost = ab.boost; e.boostT = ab.boostTime;
        if (e.touchT != null) e.touchT = this.time - 0.2;          // the hop earns it a little more time as "the shot"
        this.emit('fx', 'puff', e.x, e.y - e.r * 0.6, { size: 0.6, kind: 'hop' });
        break;
      case 'burst':
        this.emit('fx', 'flash', e.x, e.y, { size: 1.3 });
        this.emit('fx', 'sparks', e.x, e.y, { count: 14, colour: '#FFD84A' });
        this.emit('shake', 0.12);
        this._blast(e.x, e.y, ab.radius, ab.impulse, ab.damage, e, H.dmg);
        this._remove(e);
        break;
    }
    this.emit('ability', e, H.ability);
    return true;
  };

  Sim.prototype._heroes = function () {
    var B = this.bounds, list = this.active, i, e, flying = false;
    for (i = list.length - 1; i >= 0; i--) {
      e = list[i];
      if (!e.body) continue;
      var sp = hyp(e.vx, e.vy);
      if (e.boostT > 0) e.boostT -= STEP;
      if (e.drill > 0) { e.drill -= STEP; if (e.drill <= 0) { e.drill = 0; e.body.setGravityScale(1); } }
      if (e.x < B.x0 || e.x > B.x1 || e.y < B.y0) { this._remove(e); continue; }
      if (!e.spent) {
        var H = D.heroes[e.kind];
        if (e.touchT != null) {
          if (!e.damped) { e.damped = true; e.body.setAngularDamping(2.4); e.body.setLinearDamping(0.12); }
          if (H.autoAfterHit && !e.used && e === this.hero && this.time - e.touchT >= H.autoAfterHit) { this.ability(); continue; }
          e.slowT = sp < 0.5 ? e.slowT + STEP : 0;
          if (this.time - e.touchT > (H.spentAfterHit || T.spentAfterHit) || e.slowT > 0.35) { e.spent = true; e.spentT = this.time; }
        } else if (this.time - e.bornT > 12) { e.spent = true; e.spentT = this.time; }
        if (!e.spent) flying = true;
      } else {
        var lie = this.time - e.spentT;
        if ((lie > T.heroLinger && sp < 0.6) || lie > T.heroLinger + 2.5) {
          this.emit('fx', 'puff', e.x, e.y, { size: e.r * 2.2, kind: 'gone' });
          this._remove(e);
        }
      }
    }
    if (this.hero && this.hero.dead) {
      this.hero = null;
      for (i = 0; i < list.length; i++) if (!list[i].spent) { this.hero = list[i]; break; }
    }
    return flying;
  };

  Sim.prototype.calm = function () {
    for (var i = 0; i < this.ents.length; i++) {
      var e = this.ents[i], b = e.body;
      if (e.lit) return false;
      if (b && b.isAwake()) {
        var v = b.getLinearVelocity();
        if (v.x * v.x + v.y * v.y > 0.06 || Math.abs(b.getAngularVelocity()) > 0.6) return false;
      }
    }
    return true;
  };

  /* Stricter than calm(): nothing creeps or rolls slowly any more. A level is only called lost when this holds
     (or at tune.loseCap), so a boulder still rolling towards a Tinker gets to arrive. */
  Sim.prototype.still = function () {
    if (this.crushT != null && this.time - this.crushT < 1) return false;
    for (var i = 0; i < this.ents.length; i++) {
      var e = this.ents[i], b = e.body;
      if (b && e.type !== 'hero' && b.isAwake()) {
        var v = b.getLinearVelocity();
        if (v.x * v.x + v.y * v.y > 0.006 || Math.abs(b.getAngularVelocity()) > 0.2) return false;
      }
    }
    return true;
  };

  Sim.prototype._state = function (s) {
    if (s === this.state) return;
    this.state = s;
    this.emit('state', s);
  };

  Sim.prototype.stars = function (score) {
    var st = this.level.stars || [], s = score == null ? this.score : score;
    return s >= (st[2] != null ? st[2] : Infinity) ? 3 : s >= (st[1] != null ? st[1] : Infinity) ? 2 : 1;
  };

  /* One physics step of 1/60 s and everything that follows from it. */
  Sim.prototype.step = function () {
    var ents = this.ents, i, e, B = this.bounds;
    for (i = 0; i < ents.length; i++) { e = ents[i]; e.px = e.x; e.py = e.y; e.pa = e.a; }
    for (i = 0; i < this.active.length; i++) { e = this.active[i]; e.pvx = e.vx; e.pvy = e.vy; }
    this.world.step(STEP, 8, 3);
    this.time += STEP; this.steps++;
    for (i = 0; i < ents.length; i++) if (ents[i].body.isAwake()) this._read(ents[i], false);
    this._hits();
    this._booms();
    for (i = ents.length - 1; i >= 0; i--) {
      e = ents[i];
      if (e.type === 'hero') { if (e.body) this._read(e, false); continue; }
      if (e.type === 'tinker' && e.body.isAwake()) {         // Tinkers are round but they are not wheels: they do not creep
        var tv = e.body.getLinearVelocity(), tw = e.body.getAngularVelocity();
        if (e.load) {                                        // crushing: more weight on top than it can carry
          var kg = e.load / STEP / D.gravity, lim = T.crushBase + T.crushPerKg * e.mass;
          e.load = 0;
          if (kg > lim) { this.crushT = this.time; this._damage(e, (kg - lim) * T.crushRate * STEP, null, e.x, e.y, true); if (e.dead) continue; }
        }
        if (tv.x * tv.x + tv.y * tv.y < 0.04 && Math.abs(tw) < 0.8) { e.body.setAngularVelocity(0); tv.x *= 0.8; }   // in place: setLinearVelocity would keep it awake for ever
      }
      if (e.x < B.x0 || e.x > B.x1 || e.y < B.y0) {        // fell out of the world
        if (e.type === 'tinker') this._kill(e, null); else { this.score += e.points || 0; this.brokeLog.push(e.index); this._remove(e); }
      }
    }
    var flying = this._heroes();
    this.calmT = this.calm() ? this.calmT + STEP : 0;
    this.stillT = this.calmT > 0 && this.still() ? this.stillT + STEP : 0;
    this._flow(flying);
  };

  Sim.prototype._flow = function (flying) {
    var s = this.state;
    if (s === 'won' || s === 'lost') return;
    if (this.tinkersLeft <= 0) {
      if (this.winT == null) this.winT = this.time;
      if (s === 'aim' || (s === 'flying' && !flying)) this._state('settling');
      var w = this.time - this.winT;
      if ((w >= T.winWait && this.calmT >= 0.3 && !flying) || w >= T.winCap) {
        var left = this.shots.length - this.next;
        this.bonus = left * D.score.hero;
        this.score += this.bonus;
        this._state('won');
      }
      return;
    }
    if (s === 'flying') {
      if (!flying) { this.settleT = this.time; this._state('settling'); }
    } else if (s === 'settling') {
      var t = this.time - this.settleT;
      if (this.next < this.shots.length) {
        if (this.calmT >= 0.25 || t >= T.nextWait) this._state('aim');
      } else if ((this.calmT >= 1 && this.stillT >= 1 && t > 1.2) || t >= T.loseCap) this._state('lost');
    }
  };

  /* =================================================================================================================
     FW.test
     ================================================================================================================= */

  var BUILTIN = builtinLevels();
  function levels() { return FW.levels && FW.levels.length ? FW.levels : BUILTIN; }
  function resolve(level) { return typeof level === 'number' ? levels()[level] : level; }

  function result(sim) {
    return { won: sim.state === 'won', score: sim.score, stars: sim.state === 'won' ? sim.stars() : 0, tinkersLeft: sim.tinkersLeft,
             steps: sim.steps, shotsUsed: sim.next, bonus: sim.bonus, state: sim.state };
  }

  function run(level, plan) {
    var sim = new Sim(resolve(level)), i, k, n;
    plan = plan || [];
    for (i = 0; i < plan.length && sim.state !== 'won' && sim.state !== 'lost'; i++) {
      /* the time a player spends aiming: let the world come to rest (6 s at most) */
      for (n = 0; n < 360 && sim.state !== 'won' && sim.state !== 'lost' && (sim.state !== 'aim' || sim.calmT < 0.5); n++) sim.step();
      if (sim.state !== 'aim') break;
      var p = plan[i], tap = p.tap == null ? -1 : Math.max(1, Math.round(p.tap * 60));
      sim.fire(p.angle, p.power);
      for (k = 1; k < 3000; k++) {
        sim.step();
        if (k === tap) sim.ability();
        if (sim.state !== 'flying' && (sim.state !== 'settling' || k > 2400)) break;
      }
    }
    for (n = 0; n < 900 && sim.state !== 'won' && sim.state !== 'lost' && !(sim.state === 'aim' && sim.calmT >= 0.5); n++) sim.step();
    return result(sim);
  }

  function rng(seed) {       // mulberry32
    var a = seed >>> 0;
    return function () { a = (a + 0x6D2B79F5) >>> 0; var t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }
  function better(a, b) {
    if (!b) return true;
    if (a.won !== b.won) return a.won;
    if (a.tinkersLeft !== b.tinkersLeft) return a.tinkersLeft < b.tinkersLeft;
    return a.score > b.score;
  }
  /* power needed to pass through (tx, ty) at `angle`, or 0 when it cannot be done */
  function powerFor(angle, tx, ty) {
    var c = Math.cos(angle * RAD), tn = Math.tan(angle * RAD), vmax = SL.maxPull * SL.power, p = 0.8, i;
    for (i = 0; i < 4; i++) {               // the launch point moves with the pull, so iterate
      var pull = p * SL.maxPull, x = tx - (SL.rest.x - c * pull), y = ty - (SL.rest.y - Math.sin(angle * RAD) * pull);
      var den = 2 * c * c * (x * tn - y);
      if (den <= 0 || x <= 0) return 0;
      p = Math.sqrt(D.gravity * x * x / den) / vmax;
      if (p > 1.02 || p < 0.1) return 0;
    }
    return Math.min(1, p);
  }

  function search(level, tries, opts) {
    level = resolve(level); opts = opts || {}; tries = tries || 200;
    var R = rng(opts.seed == null ? 1 : opts.seed), best = null, bestPlan = null, n = 0, i;
    var t0 = opts.maxMs ? performance.now() : 0;
    var targets = (level.objs || []).filter(function (o) { return o.t === 'tinker'; });
    var others = (level.objs || []).filter(function (o) { return o.t !== 'tinker'; });
    var count = (level.shots || []).length;
    function randomShot() {
      var tg = (R() < 0.7 && targets.length) || !others.length ? targets[(R() * targets.length) | 0] : others[(R() * others.length) | 0];
      var tx = tg ? tg.x + (R() - 0.5) * 1.6 : 8 + R() * 10, ty = tg ? tg.y + (R() - 0.3) * 1.5 : 1 + R() * 3;
      var angle = R() < 0.75 ? 8 + R() * 42 : 50 + R() * 28, power = powerFor(angle, tx, ty), j;
      for (j = 0; j < 6 && !power; j++) { angle = 15 + R() * 55; power = powerFor(angle, tx, ty); }
      if (!power) power = 0.6 + R() * 0.4;
      var c = Math.cos(angle * RAD), tf = (tx + 1) / Math.max(1, c * power * SL.maxPull * SL.power);
      var tap = R() < 0.4 ? null : Math.round(tf * (0.25 + R() * 0.85) * 100) / 100;
      return { angle: Math.round(angle * 10) / 10, power: Math.round(power * 1000) / 1000, tap: tap };
    }
    function mutate(plan) {
      var out = plan.map(function (p) { return { angle: p.angle, power: p.power, tap: p.tap }; });
      while (out.length < count) out.push(randomShot());
      var k = (R() * out.length) | 0, p = out[k], r = R();
      if (r < 0.15) out[k] = randomShot();
      else {
        if (r < 0.75) p.angle = Math.round(clamp(p.angle + (R() - 0.5) * 8, -10, 85) * 10) / 10;
        if (r > 0.4) p.power = Math.round(clamp(p.power + (R() - 0.5) * 0.12, 0.2, 1) * 1000) / 1000;
        if (R() < 0.4) p.tap = R() < 0.2 ? null : Math.round(clamp((p.tap == null ? 0.8 : p.tap) + (R() - 0.5) * 0.4, 0.05, 4) * 100) / 100;
      }
      return out;
    }
    for (n = 0; n < tries; n++) {
      var plan;
      if (bestPlan && R() < 0.5) plan = mutate(bestPlan);
      else { plan = []; for (i = 0; i < count; i++) plan.push(randomShot()); }
      var res = run(level, plan);
      if (better(res, best)) { best = res; bestPlan = plan.slice(0, Math.max(1, res.shotsUsed)); if (best.won && opts.needWin) { n++; break; } }
      if (opts.maxMs && performance.now() - t0 > opts.maxMs) { n++; break; }
    }
    return { plan: bestPlan, result: best, tries: n };
  }

  function stable(level, seconds) {
    level = resolve(level);
    var sim = new Sim(level, { raw: true }), i, n = Math.round((seconds || 4) * 60);
    var start = sim.ents.map(function (e) { return { e: e, x: e.x, y: e.y, a: e.a }; });
    for (i = 0; i < n; i++) {
      for (var j = 0; j < sim.ents.length; j++) sim.ents[j].body.setAwake(true);
      sim.step();
    }
    var moved = [], maxMove = 0, damaged = [];
    start.forEach(function (s) {
      var e = s.e, dx = e.x - s.x, dy = e.y - s.y, da = (e.a - s.a) / RAD, d = hyp(dx, dy);
      if (e.dead) return;
      maxMove = Math.max(maxMove, d);
      if (d > 0.05 || Math.abs(da) > 3) moved.push({ i: e.index, t: level.objs[e.index].t, dx: +dx.toFixed(3), dy: +dy.toFixed(3), da: +da.toFixed(1) });
      if (e.dmg > 0.001) damaged.push(e.index);
    });
    return { ok: !moved.length && !sim.brokeLog.length && !damaged.length, broke: sim.brokeLog.slice(), damaged: damaged, moved: moved,
             maxMove: +maxMove.toFixed(4), tinkersLeft: sim.tinkersLeft };
  }

  FW.test = {
    run: run, search: search, stable: stable, Sim: Sim, aim: powerFor,
    preview: function (angle, power, seconds, kind) { return flight(shot(angle, power, kind), Math.round((seconds || 2) * 60), 1); }
  };

  /* =================================================================================================================
     Built-in test levels: used only when FW.levels is empty.
     ================================================================================================================= */

  function builtinLevels() {
    function box(m, x, y, w, h, a) { return { t: 'box', m: m, x: x, y: y, w: w, h: h, a: a || 0 }; }
    function tk(k, x, y) { var r = D.tinkers[k].r; return { t: 'tinker', k: k, x: x, y: y + r }; }
    var L = [];
    /* 1: a hut */
    L.push({ id: 'test-1', world: 'meadow', name: 'Test hut', shots: ['hedgehog', 'hedgehog', 'squirrel'], stars: [4000, 12000, 17000],
      hint: 'Drag the hero back and let go.', objs: [
        box('wood', 12, 1, 0.25, 2), box('wood', 14, 1, 0.25, 2), box('wood', 13, 2.125, 2.6, 0.25),
        tk('tinker', 13, 0), box('glass', 12.5, 2.75, 0.25, 1), box('glass', 13.5, 2.75, 0.25, 1), box('wood', 13, 3.375, 1.6, 0.25),
        tk('tinker', 13, 2.25), { t: 'crate', x: 16, y: 0.4 }, tk('tinker', 16, 0.8)
      ] });
    /* 2: props and all materials */
    L.push({ id: 'test-2', world: 'pine', name: 'Test yard', shots: ['mole', 'badger', 'frog', 'firefly'], stars: [8000, 20000, 28000], objs: [
        box('stone', 11, 0.5, 1, 1), box('stone', 15, 0.5, 1, 1), box('wood', 13, 1.125, 5, 0.25),
        box('wood', 11.5, 2.25, 0.25, 2), box('wood', 14.5, 2.25, 0.25, 2), box('stone', 13, 3.375, 3.6, 0.25),
        { t: 'barrel', x: 13, y: 0.45 }, tk('helmet', 12, 1.25), tk('tinker', 14, 1.25), tk('big', 13, 3.5),
        box('glass', 17, 1, 0.25, 2), box('glass', 19, 1, 0.25, 2), box('glass', 18, 2.125, 2.4, 0.25), tk('tinker', 18, 0),
        { t: 'tri', m: 'wood', x: 9.5, y: 0.5, w: 1.4, h: 1 }, { t: 'spring', x: 7.5, y: 0.25 }, { t: 'ball', m: 'stone', x: 18, y: 2.65, w: 0.8 }
      ] });
    /* 3: a 60-block tower, for stability and speed */
    var objs = [], f, c, x;
    for (f = 0; f < 6; f++) {
      var y0 = f * 1.5, m = f < 2 ? 'stone' : f < 4 ? 'wood' : 'glass';
      for (c = 0; c < 5; c++) { x = 12 + c * 1.5; objs.push(box(f % 2 ? 'wood' : m, x, y0 + 0.625, 0.25, 1.25)); }
      for (c = 0; c < 4; c++) { x = 12.75 + c * 1.5; objs.push(box(m === 'glass' ? 'wood' : m, x, y0 + 1.375, 1.5, 0.25)); }
      if (f < 4) objs.push(tk(f === 3 ? 'big' : f === 1 ? 'helmet' : 'tinker', 12.75 + (f % 4) * 1.5, y0));
    }
    for (c = 0; c < 6; c++) objs.push(box('wood', 20.5 + (c % 2) * 0.3, 0.25 + 0.5 * c, 1.2, 0.5));
    objs.push({ t: 'barrel', x: 15.75, y: 0.45 + 1.5 }); objs.push(tk('boss', 20.65, 3));
    L.push({ id: 'test-3', world: 'marsh', name: 'Test tower', shots: ['hedgehog', 'mole', 'badger', 'squirrel', 'frog', 'firefly'], stars: [20000, 40000, 55000], objs: objs });
    return L;
  }

  /* =================================================================================================================
     FW.game
     ================================================================================================================= */

  var G = FW.game = FW.game || {};
  var cv, g, W = 0, H = 0, dpr = 1;               // canvas, context, CSS size, device pixel ratio
  var sim = null, levelIndex = 0, level = null, theme = 'meadow';
  var paused = false, menu = true;
  var listeners = {};
  var now = 0, acc = 0, alpha = 1, timeScale = 1, slowUntil = 0;
  var later = [];                                  // [{at (game seconds), fn}] small things to do in a moment
  var gameT = 0;                                   // seconds of unpaused play in this level (drives queue hops and the like)
  var endInfo = null, endT = 0;

  G.on = function (ev, fn) { (listeners[ev] = listeners[ev] || []).push(fn); return G; };
  G.off = function (ev, fn) { var l = listeners[ev] || [], i = l.indexOf(fn); if (i >= 0) l.splice(i, 1); return G; };
  function fire(ev, data) {
    var l = listeners[ev]; if (!l) return;
    for (var i = 0; i < l.length; i++) { try { l[i](data); } catch (err) { if (window.console) console.error(err); } }
  }
  function fx(kind, x, y, o) { if (FW.fx && FW.fx.emit) { try { FW.fx.emit(kind, x, y, o || {}); } catch (err) { warnOnce('fx.' + kind, err); } } }
  function sfx(name, o) { if (FW.audio && FW.audio.play) { try { FW.audio.play(name, o || {}); } catch (err) { warnOnce('audio.' + name, err); } } }
  var warned = {};
  function warnOnce(k, err) { if (!warned[k]) { warned[k] = 1; if (window.console) console.error('Flingwood: ' + k + ' failed', err); } }

  /* ---- progress ---------------------------------------------------------------------------------------------- */

  var KEY = 'flingwood.v1';
  G.progress = {};
  /* Only what a save can hold is taken from storage: { id: { stars 0..3, best >= 0 } }. Anything else is dropped. */
  function cleanProgress(raw) {
    var out = {}, k, p, stars, best;
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
    for (k in raw) {
      if (!Object.prototype.hasOwnProperty.call(raw, k)) continue;
      p = raw[k];
      if (!p || typeof p !== 'object' || Array.isArray(p)) continue;
      stars = Math.floor(+p.stars); best = Math.floor(+p.best);
      stars = isFinite(stars) ? clamp(stars, 0, 3) : 0;
      best = isFinite(best) && best > 0 ? best : 0;
      if (stars > 0 || best > 0) out[k] = { stars: stars, best: best };
    }
    return out;
  }
  try { G.progress = cleanProgress(JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (err) { G.progress = {}; }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(G.progress)); } catch (err) { /* full or private */ } }
  G.save = save;

  /* ---- state ------------------------------------------------------------------------------------------------- */

  function state() { return menu || !sim ? 'menu' : paused ? 'paused' : sim.state; }
  Object.defineProperty(G, 'state', { get: state, configurable: true });
  G.levels = levels;

  G.info = function () {
    if (!sim) return { level: levelIndex, score: 0, shotsLeft: [], tinkersLeft: 0, stars: 0 };
    var st = level.stars || [], s = sim.score;
    return { level: levelIndex, id: level.id, name: level.name, world: theme, score: s, shotsLeft: sim.shots.slice(sim.next),
             tinkersLeft: sim.tinkersLeft, tinkersTotal: sim.tinkersTotal,
             /* what the result will say: a loss has no stars, a win has at least one (so the first lights as soon
                as the last Tinker is gone, whatever the score) */
             stars: sim.state === 'won' ? sim.stars() : sim.state === 'lost' ? 0
                  : (s >= st[2] ? 3 : s >= st[1] ? 2 : (s >= st[0] && s > 0) || sim.tinkersLeft <= 0 ? 1 : 0) };
  };

  function themeOf(L) {
    var w = L.world;
    if (typeof w === 'number') return D.themes[((w % 4) + 4) % 4];
    return D.themes.indexOf(w) >= 0 ? w : 'meadow';
  }

  G.start = function (i) {
    var Ls = levels();
    i = clamp(i | 0, 0, Ls.length - 1);
    levelIndex = i; level = Ls[i]; theme = themeOf(level);
    sim = new Sim(level, { hook: hook });
    menu = false; paused = false; acc = 0; alpha = 1; timeScale = 1; slowUntil = 0; later.length = 0; gameT = 0;
    endInfo = null; pull = null; ptrs.clear(); pan = null; pinch = null; pendingTap = null; redraw = 3;
    actors = []; trail = []; lastTrail = []; pouchKick = null; cheerUntil = 0; laughUntil = 0; tapHintT = 0;
    layoutQueue();
    syncActors(true);
    viewAll = null; cam.manual = false; snapCam = true; introUntil = 1.0; reached = false;
    if (FW.fx && FW.fx.clear) { try { FW.fx.clear(); } catch (err) { /* optional */ } }
    if (FW.fx) FW.fx.theme = theme;
    if (FW.chars) FW.chars.theme = theme;
    if (FW.audio && FW.audio.music) { try { FW.audio.music(theme); } catch (err) { warnOnce('music', err); } }
    fire('start', { level: i, id: level.id, name: level.name, world: theme, shots: sim.shots.slice(), hint: level.hint || null });
    fire('state', state());
    return G;
  };
  G.restart = function () { return G.start(levelIndex); };
  G.next = function () { return G.start(Math.min(levelIndex + 1, levels().length - 1)); };
  G.pause = function (on) {
    on = on !== false;
    if (menu || on === paused) return G;
    paused = on; pull = null; ptrs.clear(); pan = null; pinch = null; redraw = 3;
    fire('state', state());
    return G;
  };
  /* back to the menu: the engine keeps drawing the scenery behind the interface */
  G.quit = function () { menu = true; paused = false; sim = null; pull = null; pendingTap = null; ptrs.clear(); pan = null; pinch = null; redraw = 3; if (FW.audio && FW.audio.music) { try { FW.audio.music(null); } catch (err) { /* optional */ } } fire('state', state()); return G; };

  /* everything the simulation tells us */
  var thud = null, shakeAdd = 0, ownShake = 0;
  function hook(name, a, b, c, d) {
    switch (name) {
      case 'fx': fx(a, b, c, d); break;
      case 'sfx': sfx(a, b); break;
      case 'shake': ownShake = Math.max(ownShake, a); break;        // metres
      case 'state':
        if (a === 'won') onWin(); else if (a === 'lost') onLose();
        else if (a === 'aim') { cam.manual = false; }
        else if (a === 'settling' && sim.tinkersLeft > 0 && !sim.killsThisShot) laughUntil = gameT + 2.2;
        fire('state', state());
        break;
      case 'launch':
        reached = false;
        sfx('launch', { kind: a.kind });
        fire('launch', { kind: a.kind, shotsLeft: sim.shots.slice(sim.next) });
        break;
      case 'score':
        if (d) fx('score', b, c + 0.5, { text: '+' + a, colour: d === 'tinker' ? pal('honey', '#FFC23D') : pal('cream', '#FFF4DC'), big: d === 'tinker' });
        fire('score', { score: sim.score, add: a, x: b, y: c });
        break;
      case 'hit': onHit(a); break;
      case 'heroHit':
        fx('dust', a.x, a.y - a.r * 0.5, { size: 0.5 });
        if (b.type !== 'ground' && c.J > 4) cheerUntil = Math.max(cheerUntil, gameT + 0.9);     // a good hit: the queue cheers
        break;
      case 'tinkerGone':
        cheerUntil = gameT + 1.6;
        fx('stars', a.x, a.y, { count: 6 });
        if (b) { slowUntil = now + T.slowmoTime; ownShake = Math.max(ownShake, 0.15); }
        break;
      case 'ability':
        fire('ability', { kind: a.kind, ability: b });
        break;
    }
  }

  function onHit(h) {
    var A = h.A, B = h.B, J = h.J;
    if (J < 1.2) return;
    var e = A.type === 'ground' ? B : A, o = e === A ? B : A;
    var mat = e.type === 'tinker' ? 'metal' : e.type === 'hero' ? (o.mat || 'metal') : e.mat;
    if (o.type === 'ground' || A.type === 'ground') { if (J > 2.5) fx('dust', h.x, 0, { size: clamp(J / 12, 0.3, 1.2) }); }
    if (!thud || J > thud.J) thud = { J: J, mat: mat === 'ground' ? 'wood' : mat };
    if ((A.type === 'hero' || B.type === 'hero') && J > 4) ownShake = Math.max(ownShake, clamp(J * 0.008, 0, 0.14));
  }

  function onWin() {
    var st = sim.stars(), id = level.id != null ? level.id : 'level-' + levelIndex;
    var p = { stars: st, best: sim.score }, was = 0;
    try {                                   // whatever is wrong with the save, the win is still announced
      if (!G.progress || typeof G.progress !== 'object' || Array.isArray(G.progress)) G.progress = {};
      var old = G.progress[id];
      if (old && typeof old === 'object') {
        was = isFinite(+old.best) && +old.best > 0 ? +old.best : 0;
        p.stars = clamp(Math.max(isFinite(+old.stars) ? Math.floor(+old.stars) : 0, st), 0, 3); p.best = Math.max(was, sim.score);
      }
      G.progress[id] = p; save();
    } catch (err) { warnOnce('save', err); }
    /* the heroes that were not needed each pay their bonus, one after another */
    var left = sim.shots.length - sim.next, i;
    var pan = left && toScreen(queueLeft + 0.4, 0).x < 8 ? 0.75 : 0;       // the waiting line is out of view: time for the camera to come back to it
    for (i = 0; i < left; i++) (function (k) {
      later.push({ at: gameT + pan + 0.15 + k * 0.3, fn: function () {
        var ac = actors[k]; if (!ac) return;
        fx('score', ac.x, ac.y + 0.9, { text: '+' + D.score.hero, colour: pal('honey', '#FFC23D'), big: true });
        fx('stars', ac.x, ac.y, { count: 5, size: 0.7 });
        sfx('star', { n: k });
      } });
    })(i);
    cheerUntil = gameT + 30;
    endInfo = { won: true, score: sim.score, stars: st, best: p.best, bonus: sim.bonus, newBest: sim.score > was, level: levelIndex, id: id };
    endT = now;
    later.push({ at: gameT + pan + 0.3 + left * 0.3, fn: function () {
      fx('confetti', cam.x, (cam.gy - H * 0.2) / cam.z, { w: W / cam.z });
      sfx('win');
      fire('win', endInfo);
    } });
  }
  function onLose() {
    laughUntil = gameT + 30;
    endInfo = { won: false, score: sim.score, stars: 0, level: levelIndex, id: level.id, tinkersLeft: sim.tinkersLeft };
    endT = now;
    later.push({ at: gameT + 0.5, fn: function () { sfx('lose'); fire('lose', endInfo); } });
  }

  function pal(name, fallback) { return (FW.style && FW.style.pal && FW.style.pal[name]) || fallback; }

  /* =================================================================================================================
     The sling, the queue and the aim
     ================================================================================================================= */

  var actors = [];        // heroes that have not been flung yet: [0] is on the sling, the rest wait on the ground
  var pull = null;        // { id, sx, sy, x, y (metres, pouch offset from rest), amt 0..1, valid }
  var pouchKick = null;   // the pouch springing back after a shot: { x, y, t }
  var trail = [], lastTrail = [];
  var cheerUntil = 0, laughUntil = 0, tapHintT = 0, lastStretch = 0, lastStretchT = 0;

  function slot(i, kind) {
    var H = D.heroes[kind] || D.heroes.hedgehog;
    if (i === 0) return { x: SL.rest.x, y: SL.rest.y };
    return { x: QUEUE_X - (i - 1) * queueGap, y: H.r };       // clear of the fully drawn sling
  }
  /* The waiting line closes up when there are many heroes, so that the camera can always show all of it:
     queueLeft is the world x the view must reach on the left. */
  var QUEUE_X = -2.45, queueGap = 0.95, queueLeft = -2.6;
  function layoutQueue() {
    var n = sim ? sim.shots.length - 1 : 0, room = W >= H ? 2.8 : 2.6, i;
    queueGap = n > 1 ? Math.min(0.95, room / (n - 1)) : 0.95;
    queueLeft = n >= 1 ? QUEUE_X - (n - 1) * queueGap - 0.52 - 0.45 : -2.6;
    for (i = 0; i < actors.length; i++) {            // after a turn of the screen: the ones standing still step into place
      var a = actors[i];
      if (a.slot > 0) { var t = slot(a.slot, a.kind); a.tx = t.x; a.ty = t.y; if (a.ready) { a.x = t.x; a.y = t.y; } }
    }
  }
  function syncActors(snap) {
    if (!sim) return;
    var want = sim.shots.length - sim.next, i;
    while (actors.length > want) actors.shift();
    if (snap) {
      actors = [];
      for (i = 0; i < want; i++) {
        var k = sim.shots[sim.next + i], s = slot(i, k);
        actors.push({ id: sim.next + i, kind: k, slot: i, x: s.x, y: s.y, fx: s.x, fy: s.y, tx: s.x, ty: s.y, t0: -9, dur: 0.4, arc: 0, phase: i * 1.7, ready: true });
      }
      if (actors[0]) {       // the first hero hops on as the level opens
        var s1 = slot(1, actors[0].kind), a0 = actors[0];
        a0.fx = a0.x = s1.x + 0.9; a0.fy = a0.y = s1.y; a0.t0 = 0.35; a0.dur = 0.5; a0.arc = 1.0; a0.ready = false;
      }
      return;
    }
    for (i = 0; i < actors.length; i++) {
      var a = actors[i];
      var si = sim.state === 'aim' ? i : i + 1;
      if (a.slot !== si) {
        var t = slot(si, a.kind);
        a.slot = si; a.fx = a.x; a.fy = a.y; a.tx = t.x; a.ty = t.y; a.t0 = gameT + (si === 0 ? 0.05 : 0.08 * si);
        a.dur = si === 0 ? 0.46 : 0.3; a.arc = si === 0 ? 0.9 : 0.35; a.ready = false;
      }
    }
  }
  function moveActors() {
    for (var i = 0; i < actors.length; i++) {
      var a = actors[i];
      if (a.ready) continue;
      var k = clamp((gameT - a.t0) / a.dur, 0, 1);
      a.x = lerp(a.fx, a.tx, k); a.y = lerp(a.fy, a.ty, k) + a.arc * 4 * k * (1 - k);
      if (k >= 1) { a.ready = true; if (a.slot === 0) { sfx('tap', { kind: 'load' }); pouchKick = { x: 0, y: -0.16, t: now }; } }
    }
  }
  function pouch() {       // where the pouch is now (metres)
    var x = SL.rest.x, y = SL.rest.y;
    if (pull) { x += pull.x; y += pull.y; }
    else if (pouchKick) {
      var t = now - pouchKick.t, k = Math.exp(-7 * t) * Math.cos(34 * t);
      if (t > 1) pouchKick = null; else { x += pouchKick.x * k; y += pouchKick.y * k; }
    }
    return { x: x, y: y };
  }
  function canGrab() { return sim && !paused && !menu && sim.state === 'aim' && actors[0] && actors[0].slot === 0 && actors[0].ready; }

  function setPull(dx, dy) {            // dx, dy: pouch offset from rest in metres
    var kind = actors[0] ? actors[0].kind : 'hedgehog', r = (D.heroes[kind] || D.heroes.hedgehog).r;
    if (dx > 0.2) dx = 0.2;                         // the sling only shoots forwards
    var d = hyp(dx, dy);
    if (d > SL.maxPull) { dx *= SL.maxPull / d; dy *= SL.maxPull / d; }
    if (SL.rest.y + dy < r + 0.06) dy = r + 0.06 - SL.rest.y;
    d = hyp(dx, dy);
    pull.x = dx; pull.y = dy; pull.amt = d / SL.maxPull; pull.valid = d >= SL.minPull;
    if (Math.abs(pull.amt - lastStretch) > 0.07 && now - lastStretchT > 0.07) { lastStretch = pull.amt; lastStretchT = now; sfx('stretch', { amount: pull.amt }); }
  }
  /* the shot that letting go now would make: the same numbers the Sim gets */
  function pullShot() {
    var d = hyp(pull.x, pull.y); if (d < 1e-6) return null;
    return { x: SL.rest.x + pull.x, y: SL.rest.y + pull.y, vx: -pull.x * SL.power, vy: -pull.y * SL.power };
  }
  function release() {
    if (!pull) return false;
    var ok = pull.valid && canGrab(), s = ok ? pullShot() : null;
    var px = pull.x, py = pull.y;
    pull = null; lastStretch = 0;
    pouchKick = { x: px, y: py, t: now };
    if (!s) return false;
    lastTrail = []; trail = [];
    var flung = sim.launch(s.x, s.y, s.vx, s.vy), was = actors.shift();
    if (flung && was) flung.art = was.art;              // the same character goes on, mid-expression
    syncActors(false);
    cam.manual = false;
    tapHintT = gameT;
    return true;
  }
  function doTap() {
    if (!sim || paused || menu) return false;
    var e = sim.hero, ok = sim.ability();
    if (ok && e) { ownShake = Math.max(ownShake, 0.05); }
    return ok;
  }
  function canTap() {
    if (!sim || sim.state !== 'flying') return false;
    var e = sim.hero; if (!e || e.dead || e.used || e.spent) return false;
    var Hh = D.heroes[e.kind];
    return !!Hh.ability && (e.touchT == null || !!Hh.tapAfterHit);
  }

  /* =================================================================================================================
     Camera. cam.x = world x at the middle of the screen, cam.gy = screen y (CSS px) of the ground line,
     cam.z = CSS px per metre.
     ================================================================================================================= */

  var cam = { x: 8, gy: 300, z: 30, manual: false };
  var viewAll = null, snapCam = true, safeTop = 56;
  var introUntil = 0;       // game seconds: until then a level that does not fit the screen shows its structure first
  var reached = false;      // this shot's hero got as far as the structure
  var focused = false;      // the level does not fit the screen: the camera shows one part of it at a time

  /* The ground line sits low, so that the screen is sky for the arc and not soil. */
  function groundLine() { return Math.round(H * (W >= H ? 0.85 : 0.82)); }
  /* Below this many px per metre the characters are too small to read: then the camera does not show the whole
     level at once (see focusTarget). An upright phone gets about 11 m across. */
  function focusZoom() { return W >= H ? 24 : clamp(W / 11.2, 30, 72); }

  function fitView(x0, x1, top, zCap) {
    var gy = groundLine(), availH = Math.max(60, gy - safeTop);
    var z = Math.min(W / (x1 - x0), availH / top);
    if (zCap) z = Math.min(z, zCap);
    z = clamp(z, 9, 120);
    var cx = (x0 + x1) / 2;
    if (W / z < x1 - x0) cx = x0 + W / z / 2;            // too wide to fit: keep the left end (the sling) in view
    return { x: cx, gy: gy, z: z };
  }
  function allRect() {
    var b = sim.box;
    return { x0: Math.min(W >= H ? -3.9 : -3.0, queueLeft), x1: Math.max(b.x1 + (W >= H ? 1.3 : 0.9), 6), top: Math.max(b.top + 1.6, SL.rest.y + 2.6) };
  }
  /* A level too wide for the screen (an upright phone): the camera frames the sling and the whole waiting line for
     the aim, follows the hero across, and settles on the structure. A level opens on the structure and pans back. */
  function focusTarget(R, zF) {
    var b = sim.box, s = sim.state, e = sim.hero, gy = groundLine(), availH = Math.max(60, gy - safeTop);
    zF = Math.min(zF, availH / (SL.rest.y + 2.6));
    var sl = { x: R.x0 + W / zF / 2, gy: gy, z: zF, fast: false };
    var zs = Math.min(clamp(W / (b.x1 - b.x0 + 1.8), zF * 0.72, zF), availH / R.top);
    var st = { x: Math.max(sl.x, (b.x0 + b.x1) / 2), gy: gy, z: zs, fast: false };
    if (s === 'aim') {
      if (gameT < introUntil) return st;
      /* drawing the sling: the further it is drawn, the more of the level comes into view, until the whole of it
         (sling, arc and target) is on the screen at a full pull's half way */
      if (pull && viewAll) {
        var ka = clamp((pull.amt - 0.12) / 0.38, 0, 1); ka = ka * ka * (3 - 2 * ka);
        if (ka > 0) return { x: lerp(sl.x, viewAll.x, ka), gy: gy, z: sl.z * Math.pow(viewAll.z / sl.z, ka), fast: true };
      }
      return sl;
    }
    if (s === 'flying' && e && !e.dead) {
      if (e.x > b.x0 - 3) reached = true;
      if (e.touchT != null && reached) return st;
      var x = clamp(e.x + clamp(e.vx * 0.22, -0.5, 3.5), sl.x, Math.max(st.x, R.x1 + 2 - W / zs / 2));
      var k = st.x > sl.x ? clamp((x - sl.x) / (st.x - sl.x), 0, 1) : 1;
      var z = Math.min(lerp(zF, zs, k), availH / (e.y + 2.2));
      return { x: x, gy: gy, z: z, fast: true };
    }
    if (s === 'won') return sim.next < sim.shots.length ? sl : st;       // the heroes not needed take their bow
    if (s === 'lost') return st;
    return reached ? st : sl;
  }
  function camTarget() {
    var b = sim.box, R = allRect(), all = fitView(R.x0, R.x1, R.top);
    viewAll = all; all.fast = false;
    var zF = focusZoom();
    focused = all.z < zF - 0.5;
    if (focused) return focusTarget(R, zF);
    var s = sim.state, e = sim.hero, zCap = all.z * 1.55;
    if (s === 'flying' && e && !e.dead) {
      var x0 = clamp(e.x - 5, R.x0, Math.max(R.x0, b.x0 - 1.5));
      var x1 = Math.max(R.x1, e.x + 3);
      return fitView(x0, x1, Math.max(R.top, e.y + 2.2), zCap);
    }
    if (s === 'settling' || s === 'flying' || s === 'won' || s === 'lost') {
      if (s === 'won' || s === 'lost') return all;
      return fitView(Math.max(R.x0, b.x0 - 3.5), R.x1 + 1, R.top, zCap);
    }
    return all;
  }
  function clampCam() {
    if (!sim) return;
    var R = allRect(), zmin = viewAll ? viewAll.z * 0.8 : 9;
    cam.z = clamp(cam.z, Math.max(8, zmin), 130);
    var half = W / cam.z / 2, lo = R.x0 - 2 + half, hi = R.x1 + 5 - half;
    cam.x = lo > hi ? (lo + hi) / 2 : clamp(cam.x, lo, hi);
    cam.gy = clamp(cam.gy, H * 0.4, Math.max(H - 30, R.top * cam.z + 90));
  }
  function moveCam(dt) {
    if (!sim) return;
    var t = camTarget();
    if (snapCam) { cam.x = t.x; cam.gy = t.gy; cam.z = t.z; snapCam = false; return; }
    if (cam.manual && !ptrs.size && sim.state === 'aim') {
      /* the player looked around and let go: if the sling is no longer on the screen, the camera goes back to it
         after a moment, so the next shot can be aimed without panning back by hand */
      var q = toScreen(SL.rest.x, SL.rest.y);
      if (q.x < 30 || q.x > W - 30 || q.y < safeTop || q.y > H - 20) { if (now - lastTouch > 1.4) cam.manual = false; }
    }
    /* in flight the camera goes back to following the hero a moment after the last finger lifts */
    if (cam.manual && !ptrs.size && sim.state === 'flying' && now - lastTouch > 0.6) cam.manual = false;
    /* while the sling is drawn the camera holds still, except to finish its way to the sling (the opening pan) */
    if (cam.manual || (pull && !(focused && sim.state === 'aim'))) return;
    var k = 1 - Math.exp(-dt * (t.fast ? 6.5 : sim.state === 'flying' ? 3.2 : 2.6));
    cam.x += (t.x - cam.x) * k; cam.gy += (t.gy - cam.gy) * k;
    cam.z *= Math.pow(t.z / cam.z, k);
  }
  function toWorld(sx, sy) { return { x: cam.x + (sx - W / 2) / cam.z, y: (cam.gy - sy) / cam.z }; }
  function toScreen(x, y) { return { x: W / 2 + (x - cam.x) * cam.z, y: cam.gy - y * cam.z }; }
  function zoomAt(sx, sy, f) {
    var w = toWorld(sx, sy);
    cam.z *= f; clampCam();
    cam.x = w.x - (sx - W / 2) / cam.z; cam.gy = sy + w.y * cam.z;
    clampCam();
  }

  /* =================================================================================================================
     Input
     ================================================================================================================= */

  var ptrs = new Map(), pan = null, pinch = null, unlocked = false, lastTouch = 0;

  function pos(ev) { var r = cv.getBoundingClientRect(); return { x: ev.clientX - r.left, y: ev.clientY - r.top }; }
  function down(ev) {
    if (!unlocked) { unlocked = true; if (FW.audio && FW.audio.unlock) { try { FW.audio.unlock(); } catch (err) { /* optional */ } } }
    if (ev.button > 0) return;
    ev.preventDefault();
    var p = pos(ev);
    if (!sim || menu || paused) return;
    if (!FW.ui && (sim.state === 'won' || sim.state === 'lost')) { if (now - endT > 1.2) { if (sim.state === 'won' && levelIndex < levels().length - 1) G.next(); else G.restart(); } return; }
    try { cv.setPointerCapture(ev.pointerId); } catch (err) { /* synthetic events */ }
    ptrs.set(ev.pointerId, p);
    if (pull) return;                                       // a second finger while pulling does nothing
    if (ptrs.size === 1) {
      /* The ability. A mouse click sets it off at once. A finger sets it off when it lifts without having moved and
         without a second finger having come down, so that a pinch or a drag in flight only moves the camera. */
      var tap = canTap();
      if (tap && ev.pointerType !== 'touch') { doTap(); pan = null; return; }
      if (canGrab()) {
        var q = pouch(), s = toScreen(q.x, q.y), reach = Math.max(54, 1.5 * cam.z);
        if (hyp(p.x - s.x, p.y - s.y) <= reach) {
          pull = { id: ev.pointerId, sx: p.x, sy: p.y, x: 0, y: 0, amt: 0, valid: false };
          pouchKick = null;
          return;
        }
      }
      pan = { x: p.x, y: p.y, cx: cam.x, gy: cam.gy, moved: false, tap: tap, id: ev.pointerId };
    } else if (ptrs.size === 2) {
      var a = Array.from(ptrs.values());
      pinch = { d: Math.max(10, hyp(a[0].x - a[1].x, a[0].y - a[1].y)), mx: (a[0].x + a[1].x) / 2, my: (a[0].y + a[1].y) / 2 };
      pan = null; cam.manual = true;
    }
  }
  function move(ev) {
    if (!ptrs.has(ev.pointerId)) return;
    var p = pos(ev);
    ptrs.set(ev.pointerId, p);
    if (pull) {
      if (ev.pointerId !== pull.id) return;
      /* the finger moves at least 58 px for each metre of pull, however far out the camera is */
      var sc = Math.max(cam.z, 58);
      setPull((p.x - pull.sx) / sc, -(p.y - pull.sy) / sc);
      return;
    }
    if (pinch && ptrs.size >= 2) {
      var a = Array.from(ptrs.values()), d = Math.max(10, hyp(a[0].x - a[1].x, a[0].y - a[1].y));
      var mx = (a[0].x + a[1].x) / 2, my = (a[0].y + a[1].y) / 2;
      cam.x -= (mx - pinch.mx) / cam.z; cam.gy += my - pinch.my;
      zoomAt(mx, my, d / pinch.d);
      pinch.d = d; pinch.mx = mx; pinch.my = my;
      return;
    }
    if (pan) {
      var dx = p.x - pan.x, dy = p.y - pan.y;
      if (!pan.moved && hyp(dx, dy) > 8) { pan.moved = true; cam.manual = true; }
      if (pan.moved) { cam.x = pan.cx - dx / cam.z; cam.gy = pan.gy + dy; clampCam(); }
    }
  }
  function up(ev) {
    if (!ptrs.has(ev.pointerId)) return;
    ptrs.delete(ev.pointerId); lastTouch = now;
    var fired = false, wasPinch = !!pinch;
    if (pull && ev.pointerId === pull.id) { if (ev.type === 'pointercancel') { pull.valid = false; } release(); fired = true; }
    if (pan && pan.tap && !pan.moved && pan.id === ev.pointerId && ev.type === 'pointerup' && canTap()) doTap();
    if (ptrs.size < 2) pinch = null;
    if (!ptrs.size) pan = null;
    /* one finger of a pinch is left: it goes on as a pan. A finger that was resting on the screen while the other
       one drew the sling does nothing. */
    else if (ptrs.size === 1 && !pull) {
      if (wasPinch && !fired) { var p = ptrs.values().next().value; pan = { x: p.x, y: p.y, cx: cam.x, gy: cam.gy, moved: true }; cam.manual = true; }
      else pan = null;
    }
  }
  function wheel(ev) {
    ev.preventDefault();
    if (!sim || menu || paused || pull) return;
    var p = pos(ev);
    cam.manual = true; lastTouch = now;
    zoomAt(p.x, p.y, ev.deltaY < 0 ? 1.12 : 1 / 1.12);
  }
  function key(ev) {
    if (ev.code !== 'Space' || !sim || menu || paused) return;
    var st = sim.state;
    if (st !== 'flying' && st !== 'settling') return;
    /* during a shot Space is the ability and nothing else: it must not also press a button of the interface that
       still has the focus from an earlier click (Restart, Pause) */
    ev.preventDefault();
    var ae = document.activeElement;
    if (ae && ae !== document.body && ae.blur && /^(BUTTON|A)$/.test(ae.tagName)) ae.blur();
    if (!ev.repeat && canTap()) doTap();
  }

  /* =================================================================================================================
     Drawing
     ================================================================================================================= */

  var view = { w: 0, h: 0, camX: 0, camY: 0, zoom: 1, groundY: 0, t: 0 };
  var K = 1, OX = 0, OY = 0;                 // art space → device pixels: scale and origin

  function artAt(x, y, a) {                  // set the transform for something at world (x, y) turned by a (y up)
    if (a) { var c = Math.cos(a) * K, s = Math.sin(a) * K; g.setTransform(c, -s, s, c, OX + x * ART * K, OY - y * ART * K); }
    else g.setTransform(K, 0, 0, K, OX + x * ART * K, OY - y * ART * K);
  }
  function artSpace() { g.setTransform(K, 0, 0, K, OX, OY); }
  function safe(name, fn) { g.save(); try { fn(); } catch (err) { warnOnce(name, err); } g.restore(); }

  function drawBlockArt(cg, e, dmg) {      // FW.world keeps its own sprite cache, so blocks are simply asked for each frame
    var w = e.w * ART, h = e.h * ART;
    if (FW.world && FW.world.drawBlock) {
      cg.save();
      try { FW.world.drawBlock(cg, e.mat, e.shape, w, h, dmg, e.seed); cg.restore(); return; }
      catch (err) { warnOnce('world.drawBlock', err); cg.restore(); }
    }
    phBlock(cg, e.mat, e.shape, w, h, dmg, e.seed);
  }

  function ip(e) {      // interpolated pose between the last two physics steps
    var a = alpha;
    return { x: e.px + (e.x - e.px) * a, y: e.py + (e.y - e.py) * a, a: e.pa + (e.a - e.pa) * a };
  }

  function drawBlocks() {
    var ents = sim.ents, i, e, p, x0 = cam.x - W / cam.z / 2 - 2, x1 = cam.x + W / cam.z / 2 + 2;
    for (i = 0; i < ents.length; i++) {
      e = ents[i];
      if (e.type !== 'block' && e.type !== 'prop') continue;
      if (e.x < x0 || e.x > x1) continue;
      p = ip(e);
      artAt(p.x, p.y, p.a);
      if (e.type === 'block') drawBlockArt(g, e, e.dmg); else drawProp(e);
    }
  }
  function drawProp(e) {
    var w = e.w * ART, h = e.h * ART;
    var sq = e.kind === 'spring' ? clamp(1 - (sim.time - e.sprungT) / 0.45, 0, 1) : 0;
    var s = { w: w, h: h, t: view.t, dmg: e.dmg, lit: !!e.lit, press: sq, squash: sq, seed: e.seed };
    if (FW.world && FW.world.drawProp) {
      g.save();
      try { FW.world.drawProp(g, e.kind, s); g.restore(); return; } catch (err) { warnOnce('world.drawProp', err); g.restore(); }
    }
    phProp(g, e.kind, s);
  }

  var LOOK0 = { x: 1, y: 0 };
  /* One state object per character, kept and updated (the character art uses that for its transitions). */
  function artOf(o, seed) {
    return o.art || (o.art = { r: 0, t: 0, state: 'idle', look: { x: 1, y: 0 }, vx: 0, vy: 0, pull: 0, hp: 1, seed: seed, theme: theme });
  }
  function setArt(s, r, t, state, look, vx, vy, pullAmt) {
    s.r = r; s.t = t; s.state = state; s.look.x = look.x; s.look.y = look.y; s.vx = vx; s.vy = vy; s.pull = pullAmt; s.theme = theme;
    return s;
  }
  function lookAt(fromX, fromY, toX, toY) {       // unit vector in ART axes (y down)
    var dx = toX - fromX, dy = -(toY - fromY), d = hyp(dx, dy);
    return d < 0.01 ? LOOK0 : { x: dx / d, y: dy / d };
  }
  function focus() {       // what everybody is looking at
    var e = sim.hero;
    if (e && !e.dead && sim.state === 'flying') return ip(e);
    if (pull) { var q = pouch(); return { x: q.x, y: q.y }; }
    if (sim.state === 'settling') return { x: (sim.box.x0 + sim.box.x1) / 2, y: sim.box.top * 0.4 };
    return null;
  }

  function drawTinkers() {
    var ents = sim.ents, i, e, p, f = focus(), flying = sim.state === 'flying' && sim.hero && !sim.hero.dead;
    for (i = 0; i < ents.length; i++) {
      e = ents[i];
      if (e.type !== 'tinker') continue;
      p = ip(e);
      var st = 'idle';
      if (sim.time - e.hurtT < 0.6) st = 'hurt';
      else if (flying && hyp(sim.hero.x - e.x, sim.hero.y - e.y) < 8 && !sim.hero.spent) st = 'scared';
      else if (pull && pull.amt > 0.55) st = 'scared';
      else if (gameT < laughUntil) st = 'laugh';
      var look = f ? lookAt(p.x, p.y, f.x, f.y) : lookAt(p.x, p.y, SL.rest.x, SL.rest.y);
      /* the eyes are given in the Tinker's own (turned) frame */
      var ca = Math.cos(p.a), sa = Math.sin(p.a);
      var s = artOf(e, e.index);
      s.r = e.r * ART; s.t = view.t; s.hp = clamp(e.hp / e.maxHp, 0, 1); s.state = st; s.theme = theme;
      s.look.x = look.x * ca - look.y * sa; s.look.y = look.x * sa + look.y * ca;
      artAt(p.x, p.y, p.a);
      if (FW.chars && FW.chars.drawTinker) {
        g.save();
        try { FW.chars.drawTinker(g, e.kind, s); g.restore(); continue; } catch (err) { warnOnce('chars.drawTinker', err); g.restore(); }
      }
      phTinker(g, e.kind, s);
    }
  }

  function drawHero(kind, x, y, a, s) {
    artAt(x, y, a);
    if (FW.chars && FW.chars.draw) {
      g.save();
      try { FW.chars.draw(g, kind, s); g.restore(); return; } catch (err) { warnOnce('chars.draw', err); g.restore(); }
    }
    phHero(g, kind, s);
  }
  function shadow(x, r, y) {                   // a contact shadow on the ground under something at height y
    var k = clamp(1 - (y - r) / 4, 0.25, 1);
    artAt(x, 0, 0);
    g.fillStyle = 'rgba(42,27,61,' + (0.22 * k).toFixed(3) + ')';
    g.beginPath(); g.ellipse(0, 2, r * ART * (0.75 + 0.3 * k), r * ART * 0.2 * k + 2, 0, 0, 6.2832); g.fill();
  }

  function drawWaiting() {                     // the queue on the ground (the hero on the sling is drawn later)
    var i, a, f = focus(), cheer = gameT < cheerUntil;
    for (i = actors.length - 1; i >= 0; i--) {
      a = actors[i];
      if (a.slot === 0) continue;
      var hop = cheer ? Math.abs(Math.sin(gameT * 9 + a.phase)) * 0.28 : 0;
      var H0 = D.heroes[a.kind] || D.heroes.hedgehog;
      shadow(a.x, H0.r, a.y + hop);
      var look = f ? lookAt(a.x, a.y, f.x, f.y) : lookAt(a.x, a.y, sim.box.x0, 2.5);
      drawHero(a.kind, a.x, a.y + hop, 0, setArt(artOf(a, a.id), H0.r * ART, view.t, cheer ? 'cheer' : 'idle', look, 0, 0, 0));
    }
  }
  function drawLoaded() {
    var a = actors[0]; if (!a || a.slot !== 0) return;
    var H0 = D.heroes[a.kind] || D.heroes.hedgehog, x = a.x, y = a.y, st = 'idle', look, amt = 0;
    if (a.ready) { var q = pouch(); x = q.x; y = q.y; }
    if (pull) {
      st = 'aim'; amt = pull.amt;
      var d = hyp(pull.x, pull.y);
      look = d > 0.01 ? { x: -pull.x / d, y: pull.y / d } : LOOK0;
    } else look = lookAt(x, y, sim.box.x0, sim.box.top * 0.5);
    if (gameT < cheerUntil && !pull) st = 'cheer';
    drawHero(a.kind, x, y, 0, setArt(artOf(a, a.id), H0.r * ART, view.t, st, look, 0, 0, amt));
  }
  function drawFlying() {
    var list = sim.active, i, e, p;
    for (i = 0; i < list.length; i++) {
      e = list[i];
      if (e.dead) continue;
      p = ip(e);
      if (p.y < 6) shadow(p.x, e.r, p.y);
      var st = e.spent ? 'spent' : e.touchT != null ? (sim.time - e.abilityT < 0.5 ? 'ability' : 'hit')
        : (e.drill > 0 || e.slam || sim.time - e.abilityT < 0.7) ? 'ability' : 'fly';
      /* in flight the picture stays upright and stretches along its path; once it has hit something it tumbles */
      var rot = 0, vx = e.vx, vy = -e.vy;
      if (e.touchT != null || e.kind === 'acorn') {
        if (e.rot0 == null) e.rot0 = e.a;
        rot = p.a - e.rot0;
        var c = Math.cos(rot), s = Math.sin(rot), tx = vx * c - vy * s; vy = vx * s + vy * c; vx = tx;
      }
      var sp = hyp(e.vx, e.vy), look = sp > 0.5 ? { x: vx / sp, y: vy / sp } : LOOK0;
      drawHero(e.kind, p.x, p.y, rot, setArt(artOf(e, 100 + i), e.r * ART, view.t, st, look, vx, vy, 0));
    }
  }

  function dots(points, r0, r1, a0, a1, crawl) {
    var n = points.length, i, k = ART / cam.z * clamp(cam.z / 38, 0.6, 1);       // art px per CSS px (smaller when far out)
    if (!n) return;
    artSpace();
    var ink = pal('ink', '#2E2230'), cream = pal('cream', '#FFF4DC');
    for (var pass = 0; pass < 2; pass++) {
      g.fillStyle = pass ? cream : ink;
      for (i = 0; i < n; i++) {
        var f = n > 1 ? i / (n - 1) : 0, r = lerp(r0, r1, f) * k, al = lerp(a0, a1, f);
        if (crawl && i === 0) al *= crawl;
        g.globalAlpha = pass ? al : al * 0.45;
        g.beginPath(); g.arc(points[i].x * ART, -points[i].y * ART, pass ? r : r + 1.3 * k, 0, 6.2832); g.fill();
      }
    }
    g.globalAlpha = 1;
  }
  function drawAim() {
    if (lastTrail.length && sim.state === 'aim') dots(lastTrail, 1.6, 1.6, 0.4, 0.4);
    if (trail.length) dots(trail, 1.8, 1.8, 0.55, 0.55);
    if (!pull || !pull.valid) return;
    var s = pullShot(); if (!s) return;
    /* dots every 3 steps that crawl forward along the true path */
    var steps = Math.round(lerp(22, 46, pull.amt)), ph = (view.t * 1.6) % 1, pts = [], x = s.x, y = s.y, vy = s.vy, i;
    var off = Math.floor(ph * 3);
    for (i = 1; i <= steps + 3; i++) {
      vy -= D.gravity * STEP; x += s.vx * STEP; y += vy * STEP;
      if (y < 0) break;
      if (i > 3 && (i - off) % 3 === 0) pts.push({ x: x, y: y });
    }
    var far = clamp(30 / cam.z, 1, 2.2);            // zoomed far out (an upright phone, sling drawn): keep the dots readable
    dots(pts, 4.6 * far, 2.2 * far, 0.95, 0.35);
  }

  function drawSling(layer) {
    var q = pouch(), loaded = !!(actors[0] && actors[0].slot === 0 && actors[0].ready);
    var s = { px: q.x * ART, py: -q.y * ART, loaded: loaded, t: view.t, pull: pull ? pull.amt : 0,
              r: (actors[0] ? (D.heroes[actors[0].kind] || D.heroes.hedgehog).r : 0.42) * ART,
              rest: { x: SL.rest.x * ART, y: -SL.rest.y * ART } };
    artSpace();
    if (FW.world && FW.world.drawSling) {
      g.save();
      try { FW.world.drawSling(g, layer, s); g.restore(); return; } catch (err) { warnOnce('world.drawSling', err); g.restore(); }
    }
    phSling(g, layer, s);
  }

  function render() {
    var t = now;
    view.w = W; view.h = H; view.t = t;
    /* shake: the engine's for impacts (metres) plus the effects' own (CSS px; it decays by itself) */
    var F = FW.fx, sx = ownShake * Math.sin(t * 67) * cam.z, sy = ownShake * Math.cos(t * 53) * 0.8 * cam.z;
    /* FW.fx.shake is in CSS pixels already */
    if (F && +F.shake) { if (F.shakeX != null) { sx += +F.shakeX || 0; sy += +F.shakeY || 0; } else { sx += F.shake * Math.sin(t * 71); sy += F.shake * Math.cos(t * 83); } }
    view.camX = cam.x - sx / cam.z; view.zoom = cam.z; view.groundY = cam.gy + sy; view.camY = (view.groundY - H / 2) / cam.z;
    K = dpr * cam.z / ART; OX = dpr * (W / 2 - view.camX * cam.z); OY = dpr * view.groundY;

    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.globalAlpha = 1;
    if (FW.world && FW.world.drawBackground) safe('world.drawBackground', function () { FW.world.drawBackground(g, theme, view); });
    else phBackground(g, theme, view);
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (FW.world && FW.world.drawGround) safe('world.drawGround', function () { FW.world.drawGround(g, theme, view); });
    else phGround(g, theme, view);

    if (sim) {
      drawSling('back');
      if (FW.fx && FW.fx.draw) { artSpace(); safe('fx.draw', function () { FW.fx.draw(g, 'back', view); }); }
      drawAim();
      drawBlocks();
      drawTinkers();
      drawWaiting();
      drawFlying();
      drawLoaded();
      drawSling('front');
      if (FW.fx && FW.fx.draw) { artSpace(); safe('fx.draw', function () { FW.fx.draw(g, 'front', view); }); }
    }
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.globalAlpha = 1;
    if (FW.ui && FW.ui.drawHud) safe('ui.drawHud', function () { FW.ui.drawHud(g, view); });
    else if (!FW.ui && sim) phHud();
  }

  /* =================================================================================================================
     Placeholders: plain shapes for any art that is missing
     ================================================================================================================= */

  var PH = { wood: ['#CB8D51', '#915C2E'], stone: ['#9BA4B0', '#677080'], glass: ['#A4DDEA', '#5FA9C6'], iron: ['#6C6676', '#453F50'] };
  var INK = '#2E2230';
  function phBlock(c, mat, shape, w, h, dmg, seed) {
    var col = PH[mat] || PH.wood;
    c.lineWidth = 3; c.strokeStyle = INK; c.lineJoin = 'round'; c.fillStyle = col[0];
    c.globalAlpha = mat === 'glass' ? 0.8 : 1;
    c.beginPath();
    if (shape === 'ball') c.arc(0, 0, w / 2, 0, 6.2832);
    else if (shape === 'tri') { c.moveTo(-w / 2, h / 2); c.lineTo(w / 2, h / 2); c.lineTo(-w / 2, -h / 2); c.closePath(); }
    else c.rect(-w / 2, -h / 2, w, h);
    c.fill(); c.globalAlpha = 1; c.stroke();
    var n = dmg >= 0.7 ? 5 : dmg >= 0.45 ? 3 : dmg >= 0.2 ? 1 : 0, i, r = seed * 9301 + 49297;
    c.strokeStyle = col[1]; c.lineWidth = 2; c.beginPath();
    for (i = 0; i < n; i++) {
      r = (r * 9301 + 49297) % 233280; var x = (r / 233280 - 0.5) * w * 0.8;
      r = (r * 9301 + 49297) % 233280; var y = (r / 233280 - 0.5) * h * 0.8;
      r = (r * 9301 + 49297) % 233280; var an = r / 233280 * 6.28, l = Math.min(w, h) * 0.45;
      c.moveTo(x - Math.cos(an) * l, y - Math.sin(an) * l); c.lineTo(x, y); c.lineTo(x + Math.cos(an + 1) * l, y + Math.sin(an + 1) * l);
    }
    c.stroke();
  }
  function phProp(c, kind, s) {
    var w = s.w, h = s.h;
    c.lineWidth = 3; c.strokeStyle = INK; c.lineJoin = 'round';
    if (kind === 'spring') {
      var k = 1 - 0.5 * s.squash;
      c.fillStyle = '#C96F42'; c.fillRect(-w / 2, h / 2 - 8, w, 8); c.strokeRect(-w / 2, h / 2 - 8, w, 8);
      c.strokeStyle = '#6C6676'; c.lineWidth = 5; c.beginPath();
      for (var i = 0; i <= 8; i++) c.lineTo((i % 2 ? 1 : -1) * w * 0.3, h / 2 - 8 - (h - 16) * k * i / 8);
      c.stroke();
      c.strokeStyle = INK; c.lineWidth = 3; c.fillStyle = '#A39CAE';
      c.fillRect(-w / 2, h / 2 - 8 - (h - 16) * k - 8, w, 8); c.strokeRect(-w / 2, h / 2 - 8 - (h - 16) * k - 8, w, 8);
      return;
    }
    c.fillStyle = kind === 'barrel' ? (s.lit && Math.sin(s.t * 60) > 0 ? '#FFF1A8' : '#E2475C') : '#F0C388';
    c.beginPath(); c.rect(-w / 2, -h / 2, w, h); c.fill(); c.stroke();
    c.beginPath();
    if (kind === 'crate') { c.moveTo(-w / 2, -h / 2); c.lineTo(w / 2, h / 2); c.moveTo(w / 2, -h / 2); c.lineTo(-w / 2, h / 2); }
    else { c.moveTo(-w / 2, -h / 5); c.lineTo(w / 2, -h / 5); c.moveTo(-w / 2, h / 5); c.lineTo(w / 2, h / 5); }
    c.stroke();
  }
  var HERO_COL = { hedgehog: '#B9763F', squirrel: '#E27C3A', mole: '#75698A', badger: '#51505F', frog: '#58C486', firefly: '#FFD84A', acorn: '#C9A063' };
  function phHero(c, kind, s) {
    var r = s.r;
    c.fillStyle = HERO_COL[kind] || '#B9763F'; c.strokeStyle = INK; c.lineWidth = 3;
    c.beginPath(); c.arc(0, 0, r, 0, 6.2832); c.fill(); c.stroke();
    if (kind === 'acorn') return;
    var lx = s.look ? s.look.x : 1, ly = s.look ? s.look.y : 0, i;
    for (i = -1; i <= 1; i += 2) {
      c.fillStyle = '#FFFCF2'; c.beginPath(); c.arc(i * r * 0.32 + lx * r * 0.12, -r * 0.12 + ly * r * 0.1, r * 0.24, 0, 6.2832); c.fill();
      c.fillStyle = INK; c.beginPath(); c.arc(i * r * 0.32 + lx * r * 0.2, -r * 0.12 + ly * r * 0.17, r * 0.11, 0, 6.2832); c.fill();
    }
    c.lineWidth = 2; c.beginPath();
    if (s.state === 'cheer') c.arc(0, r * 0.25, r * 0.28, 0, Math.PI); else { c.moveTo(-r * 0.2, r * 0.42); c.lineTo(r * 0.2, r * 0.42); }
    c.stroke();
  }
  function phTinker(c, kind, s) {
    var r = s.r;
    c.fillStyle = kind === 'boss' ? '#C96F42' : '#DDA63A'; c.strokeStyle = INK; c.lineWidth = 3;
    c.beginPath(); c.arc(0, 0, r, 0, 6.2832); c.fill(); c.stroke();
    if (kind === 'helmet' || kind === 'boss') { c.fillStyle = '#46A3A8'; c.beginPath(); c.arc(0, 0, r, Math.PI, 0); c.closePath(); c.fill(); c.stroke(); }
    c.fillStyle = s.state === 'hurt' ? '#FF7A3C' : '#7EE3EE';
    c.beginPath(); c.arc(0, 0, r * 0.42, 0, 6.2832); c.fill(); c.stroke();
    c.fillStyle = INK; c.beginPath(); c.arc(s.look.x * r * 0.18, s.look.y * r * 0.18, r * 0.16, 0, 6.2832); c.fill();
    if (s.hp < 0.6) { c.lineWidth = 2; c.beginPath(); c.moveTo(-r * 0.7, -r * 0.5); c.lineTo(-r * 0.3, -r * 0.1); c.lineTo(-r * 0.6, r * 0.2); c.stroke(); }
  }
  function phSling(c, layer, s) {
    var fy = s.rest.y, bark = '#6E4428';
    c.lineCap = 'round'; c.lineJoin = 'round';
    function band(x) {
      c.strokeStyle = '#4A2C1A'; c.lineWidth = 6; c.beginPath(); c.moveTo(x, fy - 14); c.lineTo(s.px, s.py); c.stroke();
    }
    if (layer === 'back') {
      band(16);
      c.strokeStyle = INK; c.lineWidth = 17; c.beginPath(); c.moveTo(0, 6); c.lineTo(0, fy + 44); c.lineTo(18, fy - 16); c.stroke();
      c.strokeStyle = bark; c.lineWidth = 11; c.beginPath(); c.moveTo(0, 6); c.lineTo(0, fy + 44); c.lineTo(18, fy - 16); c.stroke();
    } else {
      c.strokeStyle = INK; c.lineWidth = 15; c.beginPath(); c.moveTo(0, fy + 44); c.lineTo(-18, fy - 16); c.stroke();
      c.strokeStyle = '#9B6A44'; c.lineWidth = 9; c.beginPath(); c.moveTo(0, fy + 44); c.lineTo(-18, fy - 16); c.stroke();
      band(-18);
    }
  }
  function phBackground(c, th, v) {
    var w = (FW.style && FW.style.world && FW.style.world[th]) || null;
    var sky = w ? w.sky : [[0, '#4FAEE8'], [1, '#FFF3C9']], i;
    var gr = c.createLinearGradient(0, 0, 0, Math.max(10, v.groundY));
    for (i = 0; i < sky.length; i++) gr.addColorStop(sky[i][0], sky[i][1]);
    c.fillStyle = gr; c.fillRect(0, 0, v.w, v.h);
    var cols = w ? w.layers : ['#C4E3E2', '#A2D4C0', '#80C198', '#5FAB6E'];
    for (i = 0; i < 4; i++) {
      var par = 0.08 + i * 0.12, hgt = (0.9 - i * 0.17) * v.zoom * 4.2, off = v.camX * v.zoom * par, step = 150 + i * 50, x;
      c.fillStyle = cols[i + (cols.length > 4 ? 1 : 0)] || cols[i];
      c.beginPath(); c.moveTo(0, v.groundY + 2);
      for (x = -step; x <= v.w + step; x += 24) {
        var u = (x + off) / step;
        c.lineTo(x, v.groundY - hgt * (0.55 + 0.25 * Math.sin(u + i * 2.1) + 0.2 * Math.sin(u * 2.3 + i)));
      }
      c.lineTo(v.w, v.groundY + 2); c.closePath(); c.fill();
    }
  }
  function phGround(c, th, v) {
    var w = (FW.style && FW.style.world && FW.style.world[th]) || null;
    var G0 = w ? w.ground : { top: '#7FCB4B', topShade: '#4C9A3B', soil: '#A66C3F', soilShade: '#744627' };
    c.fillStyle = G0.soil; c.fillRect(0, v.groundY, v.w, v.h - v.groundY + 2);
    c.fillStyle = G0.soilShade; c.fillRect(0, v.groundY + Math.max(40, v.zoom * 1.5), v.w, v.h);
    c.fillStyle = G0.top; c.fillRect(0, v.groundY - 1, v.w, Math.max(8, v.zoom * 0.28));
    c.fillStyle = G0.topShade; c.fillRect(0, v.groundY - 1 + Math.max(8, v.zoom * 0.28), v.w, 3);
  }
  function phHud() {
    var f = (FW.style && FW.style.font && FW.style.font.display) || 'system-ui, sans-serif';
    g.textBaseline = 'top'; g.lineJoin = 'round';
    function txt(s, x, y, size, align) {
      g.font = '800 ' + size + 'px ' + f; g.textAlign = align || 'left';
      g.lineWidth = 4; g.strokeStyle = INK; g.strokeText(s, x, y); g.fillStyle = '#FFF4DC'; g.fillText(s, x, y);
    }
    txt(String(sim.score), W - 14, 12, 22, 'right');
    txt((level.name || '') + '   heroes ' + (sim.shots.length - sim.next) + '   Tinkers ' + sim.tinkersLeft, 14, 12, 15);
    if (endInfo && now - endT > 0.8) {
      g.fillStyle = 'rgba(31,22,38,.55)'; g.fillRect(0, 0, W, H);
      g.textBaseline = 'middle';
      txt(endInfo.won ? 'Forest freed!  ' + '★'.repeat(endInfo.stars) : 'The Tinkers hold on', W / 2, H / 2 - 26, 30, 'center');
      txt('Score ' + endInfo.score + (endInfo.won ? '   best ' + endInfo.best : ''), W / 2, H / 2 + 14, 18, 'center');
      txt('tap to ' + (endInfo.won ? 'go on' : 'try again'), W / 2, H / 2 + 46, 15, 'center');
    }
  }

  /* =================================================================================================================
     Main loop
     ================================================================================================================= */

  var trailId = 0, lastFrame = 0, fpsAvg = 60, workAvg = 0, stepAvg = 0, pendingTap = null, menuX = 0;
  var redraw = 3;        // frames still to draw while nothing on the canvas can change (paused, or behind a full screen)

  function update(dt) {
    var i;
    if (menu || !sim) {                              // scenery drifting behind the menu
      menuX += dt * 0.5;
      cam.z = Math.max(22, Math.min(W, H) / 13); cam.x = 6 + menuX % 400; cam.gy = H * (W >= H ? 0.8 : 0.72);
      if (FW.fx && FW.fx.update) { try { FW.fx.update(dt); } catch (err) { warnOnce('fx.update', err); } }
      return;
    }
    if (paused) return;
    /* slow motion for the last Tinker */
    var target = now < slowUntil ? T.slowmo : 1;
    timeScale += (target - timeScale) * (1 - Math.exp(-dt * (target < timeScale ? 30 : 5)));
    if (Math.abs(timeScale - 1) < 0.01 && target === 1) timeScale = 1;
    var sdt = dt * timeScale;
    gameT += sdt;
    acc += sdt;
    var n = 0, t0 = performance.now();
    while (acc >= STEP && n < 5) {
      sim.step(); acc -= STEP; n++;
      if (pendingTap && sim.steps >= pendingTap) { pendingTap = null; doTap(); }
      var e = sim.hero;
      if (e && !e.dead && sim.state === 'flying' && e.touchT == null && sim.steps % 4 === 0 && trail.length < 200) trail.push({ x: e.x, y: e.y });
    }
    for (i = 0; i < sim.active.length; i++) {          // every flying hero leaves its trail
      var h = sim.active[i];
      if (!h.dead && !h.spent && (h.touchT == null || h.drill > 0)) fx('trail', lerp(h.px, h.x, Math.min(1, acc / STEP)), lerp(h.py, h.y, Math.min(1, acc / STEP)), { kind: h.kind, id: h.tid || (h.tid = ++trailId), r: h.r });
    }
    if (n) stepAvg += ((performance.now() - t0) / n - stepAvg) * 0.05;
    if (acc > STEP) acc = 0;
    alpha = acc / STEP;
    if (sim.state !== 'flying' && trail.length) { lastTrail = trail; trail = []; }
    if (thud) { sfx('thud', { mat: thud.mat, force: clamp(thud.J / 14, 0.05, 1) }); thud = null; }
    ownShake *= Math.exp(-dt * 8); if (ownShake < 0.003) ownShake = 0;
    for (i = later.length - 1; i >= 0; i--) if (gameT >= later[i].at) { var f = later[i].fn; later.splice(i, 1); f(); }
    syncActors(false);
    moveActors();
    moveCam(dt);
    if (FW.fx && FW.fx.update) { try { FW.fx.update(sdt); } catch (err) { warnOnce('fx.update', err); } }
  }

  function frame(ms) {
    requestAnimationFrame(frame);
    var t = ms / 1000, dt = Math.min(0.1, Math.max(0, t - lastFrame));
    lastFrame = t; now = t;
    if (!W || !H) return;
    var t0 = performance.now();
    /* Paused, or hidden behind a screen of the interface that covers everything: nothing moves, so nothing is drawn
       (a few frames are still drawn after any change, and fit() draws after a resize). Saves the battery. */
    var hiddenByUi = false;
    if (FW.ui && FW.ui.covered) { try { hiddenByUi = !!FW.ui.covered(); } catch (err) { hiddenByUi = false; } }
    if ((paused && !menu) || hiddenByUi) { if (redraw <= 0) return; redraw--; } else redraw = 3;
    update(dt);
    render();
    workAvg += (performance.now() - t0 - workAvg) * 0.05;
    if (dt > 0) fpsAvg += (1 / dt - fpsAvg) * 0.05;
  }

  /* =================================================================================================================
     Page: canvas size from visualViewport (as the other arcade games do), start-up, test hooks
     ================================================================================================================= */

  function fit() {
    if (!cv) return;
    var r = cv.getBoundingClientRect(), w = Math.max(1, Math.round(r.width)), h = Math.max(1, Math.round(r.height));
    var d = Math.min(window.devicePixelRatio || 1, 2);
    if (w * h * d * d > 2600000) d = Math.max(1, Math.sqrt(2600000 / (w * h)));      // keep big tablets fast
    if (w === W && h === H && d === dpr) return;
    var first = !W;
    W = w; H = h; dpr = d;
    cv.width = Math.round(w * d); cv.height = Math.round(h * d);
    safeTop = Math.max(50, Math.min(64, H * 0.14));
    layoutQueue();
    if (sim && !first) { if (cam.manual) clampCam(); else snapCam = true; }
    if (lastFrame) { try { render(); } catch (err) { /* next frame will do */ } }
  }
  function setVh() {
    var v = window.visualViewport, h = Math.round(v ? v.height : window.innerHeight);
    document.documentElement.style.setProperty('--vh', h + 'px');
    window.scrollTo(0, 0);
    fit();
  }

  function boot() {
    cv = document.getElementById('c');
    if (!cv) { cv = document.createElement('canvas'); cv.id = 'c'; document.body.insertBefore(cv, document.body.firstChild); }
    g = cv.getContext('2d', { alpha: false });
    ['resize', 'orientationchange', 'pageshow', 'fullscreenchange', 'webkitfullscreenchange'].forEach(function (k) {
      window.addEventListener(k, function () { setVh(); setTimeout(setVh, 250); setTimeout(setVh, 800); });
    });
    if (window.visualViewport) window.visualViewport.addEventListener('resize', setVh);
    [0, 100, 400, 1000, 2500, 5000].forEach(function (ms) { setTimeout(setVh, ms); });
    cv.addEventListener('pointerdown', down);
    cv.addEventListener('pointermove', move);
    cv.addEventListener('pointerup', up);
    cv.addEventListener('pointercancel', up);
    cv.addEventListener('wheel', wheel, { passive: false });
    window.addEventListener('keydown', key);
    window.addEventListener('contextmenu', function (e) { e.preventDefault(); });
    document.addEventListener('visibilitychange', function () {
      lastFrame = performance.now() / 1000;
      var st = state();
      if (document.hidden && (st === 'aim' || st === 'flying' || st === 'settling')) G.pause(true);     // put away: wait for the player
    });
    setVh();
    requestAnimationFrame(frame);
    /* with no interface loaded, or with ?play=N in the address, go straight into a level */
    var m = /[?&]play=(\d+)/.exec(location.search);
    setTimeout(function () { if (m) G.start(+m[1]); else if (!FW.ui && menu) G.start(0); }, 0);
  }

  window.__fw = {
    start: function (i) { G.start(i || 0); return true; },
    fire: function (angle, power, tap) {
      if (!sim || !sim.loaded()) return false;
      var s = shot(angle, power, sim.loaded());
      /* the same path as letting go of the sling */
      if (actors[0]) { actors[0].slot = 0; actors[0].ready = true; }
      pull = { id: -1, sx: 0, sy: 0, x: s.x - SL.rest.x, y: s.y - SL.rest.y, amt: power, valid: true };
      var ok = release();
      pendingTap = ok && tap != null ? sim.steps + Math.max(1, Math.round(tap * 60)) : null;
      return ok;
    },
    pull: function (angle, power) {
      if (angle == null) { pull = null; return true; }
      if (!sim || !sim.loaded()) return false;
      if (actors[0]) { actors[0].slot = 0; actors[0].ready = true; actors[0].x = SL.rest.x; actors[0].y = SL.rest.y; }
      pull = { id: -1, sx: 0, sy: 0, x: 0, y: 0, amt: 0, valid: false };
      var c = Math.cos(angle * RAD), s = Math.sin(angle * RAD), d = clamp(power, 0, 1) * SL.maxPull;
      setPull(-c * d, -s * d);
      return { x: pull.x, y: pull.y, amt: pull.amt };
    },
    tap: function () { return doTap(); },
    skip: function (seconds) { if (!sim) return 0; var n = Math.round(seconds * 60), i; for (i = 0; i < n; i++) { sim.step(); if (pendingTap && sim.steps >= pendingTap) { pendingTap = null; doTap(); } } gameT += seconds; return sim.steps; },
    state: function () {
      if (!sim) return { state: state() };
      var e = sim.hero, awake = 0, i;
      for (i = 0; i < sim.ents.length; i++) if (sim.ents[i].body.isAwake()) awake++;
      return { state: state(), score: sim.score, tinkersLeft: sim.tinkersLeft, shotsLeft: sim.shots.slice(sim.next), steps: sim.steps,
               hero: e && !e.dead ? { kind: e.kind, x: +e.x.toFixed(3), y: +e.y.toFixed(3), vx: +e.vx.toFixed(3), vy: +e.vy.toFixed(3), used: e.used, touched: e.touchT != null } : null,
               bodies: sim.ents.length, awake: awake, cam: { x: +cam.x.toFixed(2), z: +cam.z.toFixed(2), groundY: Math.round(cam.gy), manual: cam.manual },
               timeScale: +timeScale.toFixed(2), fps: Math.round(fpsAvg), frameMs: +workAvg.toFixed(2), stepMs: +stepAvg.toFixed(3), size: [W, H, dpr] };
    },
    toScreen: function (x, y) { return toScreen(x, y); },
    get sim() { return sim; }, get cam() { return cam; }, get actors() { return actors; }
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
