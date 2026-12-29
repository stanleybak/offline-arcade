/* Flingwood: levels of the first two worlds (level designer A).
   World "meadow" (6 levels: the hedgehog, then the squirrel from level 3) and world "pine" (6 levels: the mole arrives,
   then all three mixed).

   Every level is written with the small helpers below, which take the BOTTOM of a piece (metres above the ground)
   rather than its centre, so a stack reads from the ground up:  B(mat, x, bottom, w, h).

   Each level's comment gives its idea, the best plan FW.test.search found (seeds 1 to 3, 9 s each; angle in degrees,
   power 0..1, tap in seconds after launch) with its score, and how often a clueless player wins: 900 plans per level
   with every shot drawn at random (angle 10 to 60 degrees, power 0.5 to 1, a tap half of the time). Every level passes
   FW.test.stable. Stars: [a bare win, a good win (well above the middle random win), about 92 % of the best found]. */
(function () {
  'use strict';
  var FW = window.FW = window.FW || {};

  var TR = { tinker: 0.36, helmet: 0.38, big: 0.52, boss: 0.72 };
  var PH = { crate: 0.8, barrel: 0.9, spring: 0.5 };
  function r3(v) { return Math.round(v * 1000) / 1000; }

  function B(m, x, bottom, w, h) { return { t: 'box', m: m, x: x, y: r3(bottom + h / 2), w: w, h: h }; }
  function wood(x, bottom, w, h) { return B('wood', x, bottom, w, h); }
  function stone(x, bottom, w, h) { return B('stone', x, bottom, w, h); }
  function glass(x, bottom, w, h) { return B('glass', x, bottom, w, h); }
  function ball(m, x, bottom, d) { return { t: 'ball', m: m, x: x, y: r3(bottom + d / 2), w: d }; }
  function tk(k, x, bottom) { return { t: 'tinker', k: k, x: x, y: r3(bottom + TR[k]) }; }
  function prop(t, x, bottom) { return { t: t, x: x, y: r3(bottom + PH[t] / 2) }; }
  /* a wedge whose upright side is on the left (the slope runs down to the right) */
  function wedgeR(m, x, bottom, w, h) { return { t: 'tri', m: m, x: x, y: r3(bottom + h / 2), w: w, h: h }; }
  /* its mirror image: upright side on the right (the slope runs down to the left) */
  function wedgeL(m, x, bottom, w, h) { return { t: 'tri', m: m, x: x, y: r3(bottom + h / 2), w: h, h: w, a: 90 }; }
  /* a little pitched roof made of two wedges, peak above cx */
  function gable(m, cx, bottom, width, h) {
    return [wedgeL(m, r3(cx - width / 4), bottom, width / 2, h), wedgeR(m, r3(cx + width / 4), bottom, width / 2, h)];
  }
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
  var H = 'hedgehog', S = 'squirrel', M = 'mole';

  var L = [];

  /* ================================================================================================================
     MEADOW
     ================================================================================================================ */

  /* meadow-1  The Garden Gate. Idea: the very first shot. Two Tinkers shelter under a gate with a great keystone
     on its lintel; hit a post or the lintel and the keystone comes down on them.
     Winning plan (FW.test.search): [{angle:15.5, power:0.989, tap:0.47}] -> 16290, one shot. Random plans win 30 %. */
  L.push(level('meadow-1', 'meadow', 'The Garden Gate', [H, H, H], [6000, 12000, 15000],
    'Drag Bramble back on the sapling, aim at the gate and let go.', [
      /* picket fences either side */
      wood(10.6, 0, 0.25, 0.75), wood(11.5, 0, 0.25, 0.75), wood(11.05, 0.75, 1.4, 0.25),
      wood(15.5, 0, 0.25, 0.75), wood(16.4, 0, 0.25, 0.75), wood(15.95, 0.75, 1.4, 0.25),
      /* the gate */
      wood(12.4, 0, 0.25, 1.5), wood(14.6, 0, 0.25, 1.5), wood(13.5, 1.5, 2.75, 0.25),
      tk('tinker', 13.05, 0), tk('tinker', 13.95, 0),
      stone(13.5, 1.75, 1, 1), gable('wood', 13.5, 2.75, 1, 0.5)
    ]));

  /* meadow-2  Domino Lane. Idea: a domino chain. Tip the first plank and the row goes over; the last one rolls the
     boulder off its column onto the helmeted Tinker, who is too tough for a plain knock. The lookout on the perch
     beyond needs a shot of his own, unless the boulder rolls on into his pole.
     Winning plan (FW.test.search): [{angle:11.9, power:1, tap:0.48}] -> 17240, one shot. Random plans win 34 %. */
  L.push(level('meadow-2', 'meadow', 'Domino Lane', [H, H, H], [7500, 12500, 15800], null, [
      wood(10.4, 0, 0.25, 2.25), wood(11.7, 0, 0.25, 2), wood(12.9, 0, 0.25, 2), wood(14.1, 0, 0.25, 2.75),
      stone(15.6, 0, 0.8, 2), ball('stone', 15.6, 2, 1),
      tk('helmet', 16.7, 0),
      wood(18.2, 0, 0.25, 2.75), wood(18.2, 2.75, 1, 0.25), tk('tinker', 18.2, 3)
    ]));

  /* meadow-3  The Glasshouse. Idea: the squirrel. Three Tinkers in a row under one long glass roof, too far apart
     for a single hedgehog; a squirrel scattered above them rains an acorn into each stall.
     Winning plan (FW.test.search, shots the sling can make): [{angle:65.4, power:0.904, tap:2.43}, {angle:38.8, power:0.807, tap:0.94}]
     -> 19210, two shots; six seeds all found two-shot wins, 18570 to 19210. (An earlier one-shot plan of 21740 used a
     pull below the ground that the sling cannot make.) Third star: about 92 % of the best. Random plans win 7 %. */
  L.push(level('meadow-3', 'meadow', 'The Glasshouse', [S, S, S, H], [9500, 14000, 17500],
    'Pip is light, but glass cannot stand him. Tap while he flies to scatter three acorns.', [
      stone(14.25, 0, 5.25, 0.5),
      glass(12, 0.5, 0.25, 1.25), glass(13.5, 0.5, 0.25, 1.25), glass(15, 0.5, 0.25, 1.25), glass(16.5, 0.5, 0.25, 1.25),
      tk('tinker', 12.75, 0.5), tk('tinker', 14.25, 0.5), tk('tinker', 15.75, 0.5),
      glass(14.25, 1.75, 5, 0.25),
      gable('wood', 14.25, 2, 1.4, 0.5)
    ]));

  /* meadow-4  The Boomberry Store. Idea: a barrel. Stone walls shrug off a flat shot, but the roof is only planks:
     drop in on the two barrels and the store empties itself, helmet and all.
     Winning plan (FW.test.search): [{angle:18.5, power:0.972, tap:0.62}] -> 20060, one shot. Random plans win 10 %. */
  L.push(level('meadow-4', 'meadow', 'The Boomberry Store', [H, H, H], [10000, 15000, 18400],
    'Boomberry barrels go off when they break.', [
      stone(12, 0, 1, 1), stone(12, 1, 1, 1), stone(16, 0, 1, 1), stone(16, 1, 1, 1),
      prop('barrel', 14, 0), prop('barrel', 14, 0.9),
      tk('tinker', 13.05, 0), tk('helmet', 14.95, 0),
      wood(14, 2, 5, 0.25),
      wedgeR('wood', 12, 2.25, 1, 0.6), wedgeL('wood', 16, 2.25, 1, 0.6)
    ]));

  /* meadow-5  The Wobbly Watchtower. Idea: sheltered Tinkers, and a deliberately lopsided build. The lookout's
     tower stands on thin legs with a great stone on top, and falls to any firm knock; the two in the stone pen beside
     it are safe from a flat shot and have to be dropped in on (or have the tower dropped on them).
     Winning plan (FW.test.search): [{angle:35, power:0.793, tap:0.31}] -> 25490, one shot. Random plans win 7 %. */
  L.push(level('meadow-5', 'meadow', 'The Wobbly Watchtower', [H, S, H, H], [11500, 18000, 23400], null, [
      wood(12.4, 0, 0.25, 2), wood(13.9, 0, 0.25, 2), wood(13.15, 2, 2.25, 0.25),
      tk('tinker', 13.15, 2.25),
      wood(12.5, 2.25, 0.25, 1.5), wood(13.8, 2.25, 0.25, 1.5), wood(13.15, 3.75, 2, 0.25),
      stone(13.15, 4, 1, 1),
      stone(14.8, 0, 0.5, 1.5), stone(17, 0, 0.5, 1.5),
      tk('tinker', 15.5, 0), tk('helmet', 16.35, 0)
    ]));

  /* meadow-6  Brook Bridge. Idea: everything so far. A plank bridge on stone piers and glass trestles, three
     Tinkers on the deck and one beneath it beside a barrel. The barrel takes the bridge and three of them with it;
     the helmet in the middle needs a harder knock.
     Winning plan (FW.test.search, shots the sling can make): [{angle:17.3, power:0.918, tap:0.32}] -> 29630, one shot;
     six seeds all found one-shot wins, 28340 to 29630. Random plans win 5 %. */
  L.push(level('meadow-6', 'meadow', 'Brook Bridge', [H, S, H, H], [14500, 20000, 26000], null, [
      stone(11.5, 0, 1, 1), stone(11.5, 1, 1, 1), stone(18.5, 0, 1, 1), stone(18.5, 1, 1, 1),
      glass(13.6, 0, 0.25, 2), glass(13.9, 0, 0.25, 2), glass(16.1, 0, 0.25, 2), glass(16.4, 0, 0.25, 2),
      wood(12.375, 2, 2.75, 0.25), wood(15, 2, 2.5, 0.25), wood(17.625, 2, 2.75, 0.25),
      wood(11.15, 2.25, 0.25, 0.75), wood(18.85, 2.25, 0.25, 0.75),
      tk('tinker', 13.2, 2.25), tk('helmet', 15, 2.25), tk('tinker', 16.8, 2.25),
      prop('barrel', 15, 0), tk('tinker', 16.9, 0)
    ]));

  /* ================================================================================================================
     PINE
     ================================================================================================================ */

  /* pine-1  The Stockade. Idea: the mole. A palisade of thick logs under a stone roof; anyone else stops in the logs,
     the mole drills through them and out the other side.
     Winning plan (FW.test.search): [{angle:27.2, power:0.826, tap:0.9}] -> 20280, one shot; the usual find is two shots, about 17000. Random plans win 12 %. */
  L.push(level('pine-1', 'pine', 'The Stockade', [M, M, M], [11000, 13500, 18500],
    'Digby eats wood. Tap before he reaches the logs and he drills straight through.', [
      wood(11, 0, 0.5, 2.5), wood(11.5, 0, 0.5, 2.5), wood(12, 0, 0.5, 2.5), wood(12.5, 0, 0.5, 2.5),
      stone(15.75, 0, 0.5, 2.5),
      stone(13.375, 2.5, 5.5, 0.25),
      tk('helmet', 13.7, 0), tk('tinker', 14.8, 0),
      tk('tinker', 14, 2.75)
    ]));

  /* pine-2  The Rolling Stone. Idea: set a ball rolling. Nudge the boulder off its perch; it runs down the ramp and
     crushes the barrel against the shed's stone post. The helmet and the big Tinker on the roof need more.
     Winning plan (FW.test.search): [{angle:37.5, power:0.72, tap:0.76}] -> 24900, one shot. Random plans win 12 %. */
  L.push(level('pine-2', 'pine', 'The Rolling Stone', [H, M, H], [15000, 18500, 23000], null, [
      stone(10.5, 0, 1, 1), stone(10.5, 1, 1, 1), ball('stone', 10.5, 2, 1),
      wedgeR('stone', 12.75, 0, 3.5, 2),
      prop('barrel', 15.25, 0), stone(15.85, 0, 0.5, 1.6), tk('tinker', 16.6, 0), tk('helmet', 17.45, 0), wood(18.4, 0, 0.25, 1.6),
      stone(16.75, 1.6, 3.8, 0.25),
      tk('big', 16.9, 1.85)
    ]));

  /* pine-3  The Crane. Idea: a weak point. The jib is held up by one glass strut; break it and the jib drops onto
     the pen wall and rolls its two stone balls in on the Tinkers.
     Winning plan (FW.test.search): [{angle:23.5, power:1, tap:0.82}] -> 20680, one shot. Random plans win 8 %. */
  L.push(level('pine-3', 'pine', 'The Crane', [S, H, H], [10500, 15500, 19000], null, [
      stone(12, 0, 1, 1), stone(12, 1, 1, 1), stone(12, 2, 1, 1),
      wood(13.6, 3, 5, 0.25),
      stone(12, 3.25, 1, 1), tk('tinker', 12, 4.25),
      ball('stone', 12.9, 3.25, 0.8), ball('stone', 13.7, 3.25, 0.8),
      glass(15.35, 0, 0.25, 3),
      stone(15.9, 0, 0.5, 1.5), stone(18.4, 0, 0.5, 1.5),
      tk('helmet', 16.75, 0), tk('tinker', 17.6, 0)
    ]));

  /* pine-4  The Bumper. Idea: a spring. The shelter is stone towards the sapling and stone overhead, open only at
     the back, where two springs stand on their sides: fly over the roof, hit the springs, and come back in under it.
     Winning plan (FW.test.search): [{angle:58, power:0.844, tap:2.09}] -> 21960, one shot. Random plans win 5 %. */
  L.push(level('pine-4', 'pine', 'The Bumper', [H, S, H, H], [9000, 15000, 20200],
    'A spring throws back whatever lands on it.', [
      wedgeL('stone', 11, 0, 2, 2), stone(12.5, 0, 1, 2),
      prop('crate', 14.1, 0), prop('crate', 14.1, 0.8),
      stone(15.25, 0, 0.5, 2),
      stone(14.875, 2, 5.25, 0.25),
      tk('tinker', 15.9, 0), tk('tinker', 16.65, 0),
      glass(13.1, 2.25, 0.25, 1), glass(14.3, 2.25, 0.25, 1), glass(13.7, 3.25, 1.7, 0.25), tk('tinker', 13.7, 2.25),
      { t: 'spring', x: 19.5, y: 0.5, a: 90 }, { t: 'spring', x: 19.5, y: 1.5, a: 90 },
      stone(20.25, 0, 1, 1), stone(20.25, 1, 1, 1)
    ]));

  /* pine-5  Twin Spires. Idea: the right hero for each tower. The near spire is timber with a stone spine, the far
     one is glass, and between them a guard sits on a boomberry barrel.
     Winning plan (FW.test.search): [{angle:25.7, power:1, tap:1.21}] -> 32770, one shot; the usual find is two shots, about 30200. Random plans win 4 %. */
  function spire(cx, postL, postR) {
    return [postL(cx - 1, 0, 0.25, 1.5), postR(cx + 1, 0, 0.25, 1.5), wood(cx, 1.5, 2.75, 0.25), tk('tinker', cx, 1.75),
            postL(cx - 0.8, 1.75, 0.25, 1.5), postR(cx + 0.8, 1.75, 0.25, 1.5), wood(cx, 3.25, 2, 0.25), tk('helmet', cx, 3.5),
            postL(cx - 0.55, 3.5, 0.25, 1), postR(cx + 0.55, 3.5, 0.25, 1), wood(cx, 4.5, 1.5, 0.25),
            gable('wood', cx, 4.75, 1.3, 0.6)];
  }
  L.push(level('pine-5', 'pine', 'Twin Spires', [M, S, H], [24000, 26500, 30000], null, [
      spire(12, wood, stone), spire(17, glass, glass),
      stone(14.5, 0, 1, 1), prop('barrel', 14.5, 1), tk('helmet', 14.5, 1.9)
    ]));

  /* pine-6  The Clockwork Keep. Idea: the lot. Two stone towers with helmeted guards, a hall with a log front for the
     mole, the big Tinker between two barrels, and a glass turret for the squirrel.
     Winning plan (FW.test.search): [{angle:25.1, power:0.85, tap:0.59}, {angle:39.3, power:0.84, tap:null}, {angle:50.5, power:0.731, tap:1.78}] -> 34040, three shots; other seeds needed four (33120) and five (28990). Random plans win 1 %. */
  function tower(cx, guard) {
    return [stone(cx, 0, 1, 1), stone(cx, 1, 1, 1), stone(cx, 2, 1, 1), wood(cx, 3, 1.9, 0.25), tk(guard, cx, 3.25),
            wood(cx - 0.75, 3.25, 0.25, 1), wood(cx + 0.75, 3.25, 0.25, 1), wood(cx, 4.25, 1.9, 0.25), gable('wood', cx, 4.5, 1.6, 0.55)];
  }
  L.push(level('pine-6', 'pine', 'The Clockwork Keep', [M, S, H, H, H], [26000, 28500, 32000], null, [
      tower(10.9, 'helmet'), tower(19.1, 'tinker'),
      wood(12.75, 0, 0.5, 2), wood(13.25, 0, 0.5, 2), stone(17.25, 0, 0.5, 2),
      stone(15, 2, 5, 0.25),
      prop('barrel', 13.95, 0), tk('big', 14.95, 0), prop('barrel', 15.95, 0), tk('tinker', 16.65, 0),
      glass(14.25, 2.25, 0.25, 1.25), glass(15.75, 2.25, 0.25, 1.25), glass(15, 3.5, 2, 0.25), tk('tinker', 15, 2.25),
      gable('wood', 15, 3.75, 1.4, 0.5)
    ]));

  FW.levels = (FW.levels || []).concat(L);
})();
