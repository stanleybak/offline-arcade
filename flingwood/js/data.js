/* Flingwood: FW.data, the numbers of the game (engine).

   Everything a level designer or an artist needs to know about sizes, weights and strengths is here.
   Units: metres, kilograms per square metre (the world is flat, so density is mass per area), seconds, y up.

   HOW DAMAGE WORKS (the code is in engine.js, Sim.prototype._hit):
   - Every collision gives an impulse J (kg m/s) to both bodies. Slow contacts (approach speed under tune.minSpeed)
     never do damage, so a tower can carry any weight for ever.
   - A block loses  (J - mat.tough) * mult  hit points, where mult is
       the hero's  dmg[mat]  (times its ability boost) when a hero hit it,
       tune.groundMult when it hit the ground, and 1 when another block or a Tinker hit it.
   - A block's hit points are  mat.hp * clamp(0.5 + area, 0.6, 1.6)  with area = w * h in square metres
     (so a 2 x 0.25 plank has exactly mat.hp, a 1 x 1 block has 1.5 times as much, a 0.5 x 0.5 cube 0.75 times).
   - A Tinker loses (J - tune.tinkerTough) * (tune.tinkerHeroMult when a hero hit it, else 1).
     Falling about 2 m onto the ground, or a stone plank dropping on it from 1 m, finishes a plain Tinker.
     A Tinker is also slowly crushed by a heavy load resting on it (tune.crushBase and the two lines after it).
   - The art sees dmg = 1 - hp / maxHp. */
(function () {
  'use strict';
  var FW = window.FW = window.FW || {};
  var D = FW.data = FW.data || {};

  D.gravity = 10;

  /* The sling. The sapling's base is at (0, 0) on the ground. rest is where the pouch (and the loaded hero's centre)
     sits when nothing pulls it, in METRES with y UP: FW.world.drawSling gets px = x * 64, py = -y * 64 (art px, y down).
     maxPull is how far the pouch can be drawn back from rest, in metres. power is launch speed per metre of pull, so a
     full pull launches at maxPull * power = 16 m/s, which carries about 25 m on flat ground at 45 degrees. */
  D.sling = { rest: { x: 0, y: 1.75 }, maxPull: 1.6, power: 10, minPull: 0.35 };

  /* Heroes. r = radius (m). dmg = damage multipliers against each material (see the top of this file).
     ability: what a tap during flight does, once.  tapAfterHit: the tap still works after the first impact.
     Numbers under "ab" are the ability's own settings. */
  D.heroes = {
    hedgehog: { r: 0.42, density: 2.0, friction: 0.5, restitution: 0.22, name: 'Bramble the hedgehog',
      hint: 'Tap in flight: spin dash, a burst of forward speed.',
      dmg: { wood: 1.0, stone: 0.8, glass: 1.0 }, ability: 'dash',
      ab: { speedMul: 1.45, minSpeed: 18, boost: 1.35, boostTime: 1.2 } },
    squirrel: { r: 0.38, density: 1.8, friction: 0.5, restitution: 0.25, name: 'Pip the squirrel',
      hint: 'Tap in flight: scatters into three acorns.',
      dmg: { wood: 0.8, stone: 0.4, glass: 2.4 }, ability: 'scatter',
      ab: { fan: 11, speedMul: 1.12 } },
    mole: { r: 0.40, density: 2.2, friction: 0.5, restitution: 0.15, name: 'Digby the mole',
      hint: 'Tap in flight: drills straight through wood.',
      dmg: { wood: 1.7, stone: 0.5, glass: 0.8 }, ability: 'drill',
      ab: { time: 0.85, minSpeed: 15, dps: 60, gravity: 0.15 } },
    badger: { r: 0.52, density: 3.0, friction: 0.6, restitution: 0.08, name: 'Brock the badger',
      hint: 'Tap in flight: drops like a boulder and shakes the ground.',
      dmg: { wood: 1.2, stone: 2.0, glass: 0.9 }, ability: 'slam',
      ab: { speed: 24, boost: 1.4, radius: 3.2, impulse: 5.5, damage: 9 } },
    frog: { r: 0.40, density: 1.8, friction: 0.45, restitution: 0.5, name: 'Lilou the frog',
      hint: 'Tap any time: one more mighty hop.',
      dmg: { wood: 1.0, stone: 0.6, glass: 1.3 }, ability: 'hop', tapAfterHit: true,
      ab: { up: 10.5, forward: 1.15, minForward: 5, boost: 1.4, boostTime: 1.5 } },
    firefly: { r: 0.34, density: 1.5, friction: 0.4, restitution: 0.3, name: 'Ember the firefly',
      hint: 'Tap any time: a flash that shatters glass.',
      dmg: { wood: 0.7, stone: 0.3, glass: 3.0 }, ability: 'burst', tapAfterHit: true, autoAfterHit: 0.55,
      ab: { radius: 3.0, impulse: 4.5, damage: 7 } },
    /* the squirrel's scattered shot; it uses the squirrel's multipliers */
    acorn: { r: 0.2, density: 3.2, friction: 0.5, restitution: 0.2, name: 'Acorn', hint: '',
      dmg: { wood: 0.8, stone: 0.4, glass: 2.4 }, ability: null }
  };

  /* Tinkers. r = radius (m), hp = hit points, score = points for defeating one. */
  D.tinkers = {
    tinker: { r: 0.36, density: 1.2, hp: 2.6, score: 3000 },
    helmet: { r: 0.38, density: 1.4, hp: 8,   score: 4500 },
    big:    { r: 0.52, density: 1.3, hp: 14,  score: 6000 },
    boss:   { r: 0.72, density: 1.4, hp: 30,  score: 12000 }
  };

  /* Block materials. tough = the impulse a hit must exceed before it does any damage.
     keep = how much of its speed a hero keeps when it smashes right through a block of this material. */
  D.mats = {
    wood:  { density: 1.0, friction: 0.62, restitution: 0.12, hp: 4.8, score: 300, tough: 0.9, keep: 0.55 },
    stone: { density: 2.6, friction: 0.72, restitution: 0.05, hp: 17,  score: 500, tough: 2.2, keep: 0.25 },
    glass: { density: 0.9, friction: 0.35, restitution: 0.10, hp: 4.4, score: 250, tough: 0.45, keep: 0.72 }
  };

  /* Props have fixed sizes (metres). Level entries give only the centre: a crate resting on the ground has y = h / 2.
     crate:  a light wooden box that breaks easily.
     barrel: a boomberry barrel. When it breaks it explodes: everything within "radius" is thrown and damaged, and
             other barrels in reach go off a moment later.
     spring: an iron spring on a heavy plate. Anything that lands on its top is thrown back along the spring's axis
             (set the angle "a" to aim it). It cannot be broken. */
  D.props = {
    crate:  { w: 0.8, h: 0.8, mat: 'wood', density: 0.55, friction: 0.6, restitution: 0.1, hp: 2.4, score: 200, tough: 0.5, keep: 0.75 },
    barrel: { w: 0.7, h: 0.9, mat: 'wood', density: 0.9, friction: 0.6, restitution: 0.1, hp: 3.2, score: 400, tough: 0.7, keep: 0.6,
              radius: 3.4, impulse: 7, damage: 13, fuse: 0.1 },
    spring: { w: 1.0, h: 0.5, mat: 'iron', density: 4.5, friction: 0.8, restitution: 0, hp: Infinity, score: 0, tough: 1e9, keep: 0,
              bounce: 0.9, add: 3.5, min: 6, max: 15 }
  };

  /* Scoring: mats[..].score for a block broken, tinkers[..].score for a Tinker, score.damage points for each hit point
     of damage dealt, score.hero for every hero not needed. Stars: a win always earns one star; two from stars[1],
     three from stars[2] (stars[0] is kept as the score the designer expects from a bare win). */
  D.score = { hero: 4000, damage: 10 };

  /* Everything else that tunes the feel. */
  D.tune = {
    minSpeed: 0.9,        // approach speed (m/s) below which a contact does no damage
    groundMult: 0.6,      // blocks hitting the ground
    tinkerTough: 0.55,    // impulse a Tinker shrugs off
    tinkerHeroMult: 1.0,
    crushBase: 5, crushPerKg: 4,   // a Tinker carries 5 kg plus 4 times its own mass resting on it; beyond that it loses
    crushRate: 1.2,                //   this many hit points per second for each kg too many  // heroes hurt Tinkers more than rubble does
    spentAfterHit: 1.3,   // seconds after its first impact that a hero stops being "the shot"
    heroLinger: 3.2,      // seconds a spent hero lies about before it puffs away
    nextWait: 1.2,        // longest wait for the world to calm before the next hero hops on
    winWait: 1.2,         // shortest and
    winCap: 5,            //   longest wait between the last Tinker's defeat and the win
    loseCap: 9,           // longest wait for the world to settle after the last hero is spent
    slowmo: 0.28, slowmoTime: 1.0   // last Tinker: time scale and how long (real seconds)
  };

  D.themes = ['meadow', 'pine', 'marsh', 'snow'];
})();
