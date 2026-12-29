/* Flingwood: levels of the last two worlds (level designer B).
   World "marsh" (6 levels: the badger arrives in the first, the frog in the fourth) and world "snow" (6 levels: the
   firefly arrives in the first; the last is the finale against the Grand Tinker, with every hero).

   Pieces are written with the helpers below. They take the height of a piece's BOTTOM above the ground, so a stack
   reads from the ground up:  stone(x, bottom, w, h)  is a stone box whose centre is at x and whose underside is at
   `bottom` metres.  Each level's comment gives its one idea and the best winning plan that random search found for
   it (angle in degrees above the horizon, power 0..1, tap in seconds after the launch or null). Every recorded plan
   wins in FW.test.run and, shot for shot with the same waits, in the real game; every shot in it is one the real
   sling can make (steep full-power shots that FW.test allows but the sling cannot pull are left out).
   Stars: [lowest win seen, a win with a hero to spare, close to the best plan]. */
(function () {
  'use strict';
  var FW = window.FW = window.FW || {};

  var TINKER_R = { tinker: 0.36, helmet: 0.38, big: 0.52, boss: 0.72 };
  var PROP = { crate: { w: 0.8, h: 0.8 }, barrel: { w: 0.7, h: 0.9 }, spring: { w: 1.0, h: 0.5 } };
  function n3(v) { return Math.round(v * 1000) / 1000; }

  function box(m, x, bottom, w, h) { return { t: 'box', m: m, x: n3(x), y: n3(bottom + h / 2), w: w, h: h }; }
  function wood(x, bottom, w, h) { return box('wood', x, bottom, w, h); }
  function stone(x, bottom, w, h) { return box('stone', x, bottom, w, h); }
  function glass(x, bottom, w, h) { return box('glass', x, bottom, w, h); }
  function ball(m, x, bottom, d) { return { t: 'ball', m: m, x: n3(x), y: n3(bottom + d / 2), w: d }; }
  function tk(k, x, bottom) { return { t: 'tinker', k: k, x: n3(x), y: n3(bottom + TINKER_R[k]) }; }
  function prop(t, x, bottom) { return { t: t, x: n3(x), y: n3(bottom + PROP[t].h / 2) }; }
  /* a spring bolted on its side: its top faces LEFT, so whatever flies into it from the sling side is thrown back */
  function bumper(x, bottom) { return { t: 'spring', x: n3(x), y: n3(bottom + PROP.spring.w / 2), a: 90 }; }
  /* a wedge whose upright side is on the left: the slope runs down to the right. x = middle of its base */
  function rampR(m, x, bottom, w, h) { return { t: 'tri', m: m, x: n3(x), y: n3(bottom + h / 2), w: w, h: h }; }
  /* the mirror image: upright side on the right, the slope faces the sling */
  function rampL(m, x, bottom, w, h) { return { t: 'tri', m: m, x: n3(x), y: n3(bottom + h / 2), w: h, h: w, a: 90 }; }
  function flat(list) {
    var out = [], i;
    for (i = 0; i < list.length; i++) { if (Array.isArray(list[i])) out = out.concat(flat(list[i])); else out.push(list[i]); }
    return out;
  }
  function level(id, world, name, shots, stars, hint, objs) {
    var L = { id: id, world: world, name: name, shots: shots, stars: stars, objs: flat(objs) };
    if (hint) L.hint = hint;
    return L;
  }
  var HOG = 'hedgehog', SQ = 'squirrel', MOLE = 'mole', BADGER = 'badger', FROG = 'frog', FLY = 'firefly';

  var L = [];

  /* ================================================================================================================
     MARSH
     ================================================================================================================ */

  /* marsh-1  The Stone Lodge. Idea: the badger. Two Tinkers sit in a stone lodge that nothing else can open, a third
     keeps watch in the loft. Brock dropped on the roof goes through all of it.
     Plan found by FW.test.search (score 20370): [{angle:43.9,power:0.79,tap:1.53}] */
  L.push(level('marsh-1', 'marsh', 'The Stone Lodge', [BADGER, HOG, BADGER], [10000, 14500, 18500],
    'Brock is heavy. Tap while he is above the roof and he drops like a boulder.', [
      /* buttresses and walls */
      rampL('stone', 12.4, 0, 1.2, 1.4), rampR('stone', 17.1, 0, 1.2, 1.4),
      stone(13.25, 0, 0.5, 1.4), stone(16.25, 0, 0.5, 1.4),
      tk('tinker', 14.2, 0), tk('tinker', 15.3, 0),
      stone(14.75, 1.4, 3.5, 0.3),
      /* the loft */
      wood(13.9, 1.7, 0.25, 1), wood(15.6, 1.7, 0.25, 1),
      tk('tinker', 14.75, 1.7),
      wood(14.75, 2.7, 2.4, 0.25),
      rampL('wood', 14.15, 2.95, 1.2, 0.7), rampR('wood', 15.35, 2.95, 1.2, 0.7)
    ]));

  /* marsh-2  Domino Jetty. Idea: a domino chain. Five stone slabs stand in a row on a plank jetty; push the first and
     the last one sends the millstone off the end, on to the sentry box. Two more Tinkers shelter under the planks.
     Plan found by FW.test.search (score 18360): [{angle:24,power:0.944,tap:0.74}] */
  L.push(level('marsh-2', 'marsh', 'Domino Jetty', [HOG, BADGER, HOG], [10000, 14000, 17500], null, [
      stone(11, 0, 0.5, 1.5), stone(13.75, 0, 0.5, 1.5), stone(16.5, 0, 0.5, 1.5),
      tk('tinker', 12.4, 0), tk('tinker', 15.1, 0),
      wood(12.25, 1.5, 3.0, 0.25), wood(15.25, 1.5, 3.0, 0.25),
      stone(11.4, 1.75, 0.3, 1.5), stone(12.4, 1.75, 0.3, 1.5), stone(13.4, 1.75, 0.3, 1.5),
      stone(14.4, 1.75, 0.3, 1.5), stone(15.4, 1.75, 0.3, 1.5),
      ball('stone', 16.3, 1.75, 0.7),
      /* the sentry box at the end of the jetty */
      wood(17.3, 0, 0.25, 1.1), wood(18.5, 0, 0.25, 1.1), glass(17.9, 1.1, 1.6, 0.2),
      tk('tinker', 17.9, 0)
    ]));

  /* marsh-3  The Boomberry Barge. Idea: a barrel to set off. The hold is roofed in stone, but its door is wood and
     the boomberries are stacked just behind it: the mole drills in.
     Plan found by FW.test.search (score 22900): [{angle:17.2,power:0.968,tap:0.63}] */
  L.push(level('marsh-3', 'marsh', 'The Boomberry Barge', [MOLE, HOG, HOG], [12500, 16500, 21000], null, [
      stone(12.5, 0, 1, 1), wood(12.5, 1, 1, 1),
      wood(15.25, 0, 0.5, 2), stone(18.25, 0, 0.5, 2),
      tk('tinker', 13.6, 0), stone(14.45, 0, 0.8, 0.8), prop('barrel', 14.45, 0.8),
      tk('tinker', 16.1, 0), prop('barrel', 17.2, 0),
      stone(13.625, 2, 3.25, 0.3), stone(16.875, 2, 3.25, 0.3),
      rampR('stone', 19.1, 0, 1.2, 2),
      /* the wheelhouse */
      glass(14.5, 2.3, 0.25, 1), glass(16, 2.3, 0.25, 1),
      tk('tinker', 15.25, 2.3),
      wood(15.25, 3.3, 2.1, 0.25),
      /* deck cargo */
      prop('crate', 12.7, 2.3), prop('crate', 17.7, 2.3)
    ]));

  /* marsh-4  Lilou's Leap. Idea: the frog. Hit the near hut, then tap: the hop clears the watchtower and comes down on
     the far hut.
     Plan found by FW.test.search (score 22770): [{angle:32.3,power:0.973,tap:null},{angle:15.9,power:0.867,tap:1}] */
  L.push(level('marsh-4', 'marsh', 'Lilou\'s Leap', [FROG, FROG, HOG, HOG], [14000, 17500, 21000],
    'Lilou bounces. Tap after she lands and she takes one more mighty hop.', [
      wood(9.9, 0, 0.25, 1), wood(11.1, 0, 0.25, 1), wood(10.5, 1, 1.7, 0.25),
      rampL('wood', 10.1, 1.25, 0.8, 0.5), rampR('wood', 10.9, 1.25, 0.8, 0.5),
      tk('tinker', 10.5, 0),
      /* the watchtower */
      stone(15.1, 0, 0.4, 3), stone(16.4, 0, 0.4, 3), wood(15.75, 3, 2.4, 0.25),
      tk('tinker', 15.75, 3.25),
      glass(15, 3.25, 0.2, 0.9), glass(16.5, 3.25, 0.2, 0.9), wood(15.75, 4.15, 2.0, 0.25),
      /* the far hut */
      wood(19.6, 0, 0.25, 1), wood(21.9, 0, 0.25, 1), glass(20.75, 1, 2.8, 0.2),
      tk('tinker', 20.4, 0), tk('tinker', 21.13, 0)
    ]));

  /* marsh-5  The Back Door. Idea: a spring. The den opens away from the sling: a stone glacis in front, a stone canopy
     above, the boomberry store at the back. Lob a hero over the canopy into the bumpers on the far wall and it is
     thrown back into the barrels. The sentry out front is a separate, easy shot.
     Plan found by FW.test.search (score 22540): [{angle:30.4,power:0.78,tap:0.52}] */
  L.push(level('marsh-5', 'marsh', 'The Back Door', [HOG, FROG, HOG], [12000, 16000, 20500], null, [
      /* the sentry box out front */
      wood(9.35, 0, 0.25, 1), wood(10.45, 0, 0.25, 1), tk('tinker', 9.9, 0), wood(9.9, 1, 1.6, 0.25),
      /* the den */
      rampL('stone', 11.9, 0, 2.2, 3.4), stone(13.4, 0, 0.8, 2), stone(14.2, 0, 0.8, 2),
      stone(14.9, 2, 3.8, 0.4), stone(13.8, 2.4, 1.6, 1.2),
      tk('tinker', 14.98, 0), tk('tinker', 15.7, 0), prop('barrel', 16.45, 0), prop('barrel', 16.45, 0.9),
      /* the bumper wall */
      bumper(19.25, 0), bumper(19.25, 1), stone(19.9, 0, 0.8, 2.4)
    ]));

  /* marsh-6  The Balance Crane. Idea: a balance. A stone and a millstone ride the two ends of the jib; knock one off
     and the other end drops its load.
     Plan found by FW.test.search (score 20280): [{angle:37.7,power:0.869,tap:1.13}] */
  L.push(level('marsh-6', 'marsh', 'The Balance Crane', [HOG, BADGER, FROG], [12000, 15000, 18500], null, [
      stone(15, 0, 1, 1.8), stone(15, 1.8, 0.6, 1.8),
      stone(15, 3.6, 6, 0.3),
      stone(12.5, 3.9, 0.8, 0.8), ball('stone', 17.5, 3.9, 0.9),
      /* the hut under the near end */
      stone(11.4, 0, 0.5, 1.2), wood(13.1, 0, 0.25, 1.2), glass(12.25, 1.2, 2.2, 0.2),
      tk('tinker', 12.3, 0),
      /* the hut under the far end */
      stone(16.9, 0, 0.5, 1.2), wood(19.1, 0, 0.25, 1.2), glass(18, 1.2, 2.7, 0.2),
      tk('tinker', 17.7, 0), tk('tinker', 18.5, 0)
    ]));

  /* ================================================================================================================
     SNOW
     ================================================================================================================ */

  /* snow-1  Ember's Lantern. Idea: the firefly. Two ice lanterns full of Tinkers stand on stone gates, a low one and
     a tall one. A hedgehog gets them one at a time; one flash in the middle of a lantern empties it.
     Plan found by random search over FW.test.run, sling-reachable shots only (score 24210): [{angle:42.2,power:0.782,tap:1.4},{angle:36.3,power:0.977,tap:null}] */
  L.push(level('snow-1', 'snow', 'Ember\'s Lantern', [FLY, FLY, HOG], [17000, 20500, 23000],
    'Ember is small but bright. Tap near ice and her flash shatters every pane around her.', [
      /* the near lantern */
      stone(11.6, 0, 0.8, 1.4), stone(13.4, 0, 0.8, 1.4), stone(12.5, 1.4, 3.0, 0.3),
      glass(11.3, 1.7, 0.2, 1.2), glass(12.5, 1.7, 0.2, 1.2), glass(13.7, 1.7, 0.2, 1.2),
      tk('tinker', 11.9, 1.7), tk('tinker', 13.1, 1.7),
      stone(12.5, 2.9, 2.8, 0.25),
      /* the tall lantern */
      stone(17.1, 0, 0.8, 2.8), stone(18.9, 0, 0.8, 2.8), stone(18, 2.8, 3.0, 0.3),
      glass(16.8, 3.1, 0.2, 1.2), glass(18, 3.1, 0.2, 1.2), glass(19.2, 3.1, 0.2, 1.2),
      tk('tinker', 17.4, 3.1), tk('tinker', 18.6, 3.1),
      glass(18, 4.3, 2.8, 0.2),
      glass(17.4, 4.5, 0.2, 1), glass(18.6, 4.5, 0.2, 1),
      tk('tinker', 18, 4.5),
      stone(18, 5.5, 2.0, 0.25)
    ]));

  /* snow-2  Icicle Bridge. Idea: a weak point. One long stone beam lies on three pillars of ice, over two Tinkers
     walled in by snow banks. The beam stays up on any two pillars: two must go, and one well-placed flash (or
     scatter of acorns) takes two at once.
     Plan found by FW.test.search (score 18280): [{angle:18.9,power:0.959,tap:0.57}] */
  L.push(level('snow-2', 'snow', 'Icicle Bridge', [SQ, FLY, HOG], [10000, 13500, 16500], null, [
      rampL('stone', 10.9, 0, 1.4, 1.5), rampR('stone', 18.1, 0, 1.4, 1.5),
      glass(12, 0, 0.4, 2.2), glass(14.5, 0, 0.4, 2.2), glass(17, 0, 0.4, 2.2),
      tk('tinker', 13.25, 0), tk('tinker', 15.75, 0),
      stone(14.5, 2.2, 5.8, 0.3),
      stone(12, 2.5, 0.5, 0.5), stone(17, 2.5, 0.5, 0.5),
      tk('tinker', 14.5, 2.5)
    ]));

  /* snow-3  The Seesaws. Idea: a lever. Each helmeted Tinker sits on the far end of a plank seesaw, behind a stone
     and under a stone canopy, where a direct hit only dents the helmet. Land a hero on the near end and the Tinker
     is flung into its own roof.
     Plan found by FW.test.search (score 18530): [{angle:22.9,power:0.964,tap:0.65}] */
  L.push(level('snow-3', 'snow', 'The Seesaws', [HOG, BADGER, HOG], [10000, 13000, 17000], null, [
      rampL('stone', 9.6, 0, 1.2, 2.3),
      stone(12.5, 0, 1.2, 0.8), wood(12.5, 0.8, 4, 0.25), stone(12.5, 1.05, 0.5, 1.2), tk('helmet', 14.15, 1.05),
      stone(15.2, 0, 0.6, 2.6), stone(15.2, 2.6, 2.6, 0.3),
      stone(18.6, 0, 1.2, 0.8), wood(18.6, 0.8, 4, 0.25), stone(18.6, 1.05, 0.5, 1.2), tk('helmet', 20.25, 1.05),
      stone(21.3, 0, 0.6, 2.6), stone(21.3, 2.6, 2.6, 0.3)
    ]));

  /* snow-4  The Top-Heavy Tower. Idea: a weak point. A stone tank rides on thin wooden legs above two Tinkers; a stone
     glacis guards the foot of the tower, so aim high, at the legs.
     Plan found by FW.test.search (score 21970): [{angle:20.8,power:0.941,tap:0.69},{angle:25,power:1,tap:null}] */
  L.push(level('snow-4', 'snow', 'The Top-Heavy Tower', [HOG, SQ, BADGER, HOG], [14000, 17000, 20000], null, [
      rampL('stone', 11.6, 0, 2, 2.4),
      stone(13.2, 0, 0.4, 1.6), stone(15.8, 0, 0.4, 1.6), tk('tinker', 14.5, 0),
      wood(14.5, 1.6, 3.2, 0.25),
      wood(13.4, 1.85, 0.25, 1.5), wood(15.6, 1.85, 0.25, 1.5), tk('tinker', 14.5, 1.85),
      wood(14.5, 3.35, 3.0, 0.25),
      stone(14.5, 3.6, 1.6, 1.2),
      rampL('wood', 14.1, 4.8, 0.8, 0.6), rampR('wood', 14.9, 4.8, 0.8, 0.6),
      /* the guard hut */
      stone(17.4, 0, 0.4, 1.2), stone(18.6, 0, 0.4, 1.2), tk('helmet', 18, 0), stone(18, 1.2, 1.8, 0.3)
    ]));

  /* snow-5  The Long Fuse. Idea: a chain of barrels, and the right hero for the job. The vault is shut in stone, but
     boomberry barrels stand in the notches of the wall that leads to it, and each one sets off the next. The notches
     are too narrow for Bramble: acorns drop in.
     Plan found by FW.test.search (score 23380): [{angle:60.1,power:0.815,tap:1.45}] */
  L.push(level('snow-5', 'snow', 'The Long Fuse', [SQ, HOG, SQ], [14500, 18000, 21500], null, [
      stone(11, 0, 1.2, 1.3), prop('barrel', 11.99, 0), stone(12.98, 0, 1.2, 1.3), prop('barrel', 13.97, 0),
      stone(14.96, 0, 1.2, 1.3),
      prop('barrel', 15.95, 0), tk('tinker', 16.75, 0), tk('tinker', 17.5, 0),
      stone(18.6, 0, 1.2, 1.3),
      stone(16.78, 1.3, 4.84, 0.3),
      stone(15.3, 1.6, 0.5, 0.5), stone(18.3, 1.6, 0.5, 0.5), tk('helmet', 16.8, 1.6)
    ]));

  /* snow-6  The Grand Tinker. The finale: every hero has a job. The mole can reach the powder house's barrel through
     its log wall, the firefly opens the glass roof of the great hall, the badger drops in on the Grand Tinker, and
     the east tower's guard is left for whoever remains.
     Plan found by random search over FW.test.run, sling-reachable shots only (score 43170): [{angle:40.1,power:0.843,tap:1.11},{angle:36.9,power:0.772,tap:0.88},{angle:55.7,power:0.898,tap:null},{angle:60.6,power:0.801,tap:1.93}] */
  L.push(level('snow-6', 'snow', 'The Grand Tinker', [MOLE, HOG, FLY, BADGER, SQ, FROG], [31000, 36000, 40000],
    'The Grand Tinker himself. Everyone gets a turn.', [
      /* the powder house */
      wood(10.25, 0, 0.5, 1.1), wood(10.75, 0, 0.5, 1.1), wood(11.25, 0, 0.5, 1.1),
      prop('barrel', 11.9, 0), stone(12.6, 0, 0.5, 1.1),
      stone(11.425, 1.1, 2.85, 0.3),
      glass(10.55, 1.4, 0.2, 0.9), glass(12.25, 1.4, 0.2, 0.9), tk('tinker', 11.03, 1.4), tk('tinker', 11.77, 1.4),
      wood(11.4, 2.3, 2.1, 0.25), rampL('wood', 10.9, 2.55, 1, 0.6), rampR('wood', 11.9, 2.55, 1, 0.6),
      /* the keep: plinth, great hall, glass roof */
      stone(14.2, 0, 1.8, 1.3), stone(16, 0, 1.8, 1.3), stone(17.8, 0, 1.8, 1.3),
      stone(13.65, 1.3, 0.5, 2), stone(18.35, 1.3, 0.5, 2),
      tk('tinker', 14.6, 1.3), tk('boss', 16, 1.3), tk('tinker', 17.4, 1.3),
      glass(16, 3.3, 5.2, 0.25),
      stone(13.65, 3.55, 0.5, 0.5), stone(18.35, 3.55, 0.5, 0.5),
      /* the east tower and its guard */
      stone(20.2, 0, 1.2, 1.5), stone(20.2, 1.5, 1.2, 1.5),
      stone(19.7, 3, 0.2, 0.9), stone(20.7, 3, 0.2, 0.9), tk('helmet', 20.2, 3),
      stone(20.2, 3.9, 1.5, 0.25), rampL('stone', 19.825, 4.15, 0.75, 0.6), rampR('stone', 20.575, 4.15, 0.75, 0.6)
    ]));

  FW.levels = (FW.levels || []).concat(L);
})();
