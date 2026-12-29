# SPRITES: park:1
# The park (3x3): four paths to a round plaza with a fountain basin of still water (the game adds the jet at 'fountain'),
# trees, benches, flower beds, a lamp and clipped hedges.
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *
from town_parts import *

def fountain(x, y):
    st = 'stone:wall.stone'; lt = 'stone:' + shade(C('wall.stone'), .14); R = .4
    with at(x, y, 0):
        cyl(0, 0, 0, R + .07, .04, lt, n=24); n = 14
        for i in range(n):
            a = i * 6.2832 / n
            with at(math.cos(a) * R, math.sin(a) * R, .03, math.degrees(a) + 90): box(0, 0, 0, R * .47, .1, .12, st, .018)
        cyl(0, 0, .02, R - .03, .09, 'paint:#3aa7d8', n=24); disc(0, 0, .112, R - .03, 'water:x')
        for i in range(n):
            a = (i + .5) * 6.2832 / n
            with at(math.cos(a) * R, math.sin(a) * R, .15, math.degrees(a) + 90): box(0, 0, 0, R * .48, .13, .03, lt, .01)
        cyl(0, 0, .1, .1, .06, st, .075, 10); cyl(0, 0, .16, .055, .2, lt, .045, 10); cyl(0, 0, .36, .05, .07, st, .25, 14); cyl(0, 0, .43, .25, .025, lt, .26, 14)
        cyl(0, 0, .40, .22, .045, 'paint:#3aa7d8', n=14); disc(0, 0, .447, .22, 'water:x', 14)
        # second tier, the white jet above it, and water spilling from bowl to bowl to basin
        cyl(0, 0, .43, .04, .15, lt, .032, 8); cyl(0, 0, .58, .035, .05, st, .13, 12); cyl(0, 0, .63, .13, .02, lt, .138, 12); cyl(0, 0, .62, .11, .03, 'paint:#3aa7d8', n=12); disc(0, 0, .653, .11, 'water:x', 12)
        WT = 'paint:#f2fdff'; cyl(0, 0, .65, .026, .24, WT, .014, 8); ball(0, 0, .9, .04, WT, sz=.8, sub=2)
        for i in range(5): a = i * 1.2566 + .4; ball(math.cos(a) * .045, math.sin(a) * .045, .84 - (i % 2) * .05, .016, WT, sub=1)
        for i in range(6):
            a = i * 1.0472 + .5; c_, s_ = math.cos(a), math.sin(a)
            limb((c_ * .13, s_ * .13, .645), (c_ * .165, s_ * .165, .455), .012, .017, WT, 5); ball(c_ * .165, s_ * .165, .452, .03, WT, sz=.3, sub=1)
        for i in range(8):
            a = i * .7854 + .2; c_, s_ = math.cos(a), math.sin(a)
            limb((c_ * .25, s_ * .25, .44), (c_ * .29, s_ * .29, .118), .015, .022, WT, 5); ball(c_ * .29, s_ * .29, .116, .042, WT, sz=.25, sub=1)
        mark('fountain', 0, 0, .66)

def poplar(x, y, h=1.3, r=.2):
    "A tall narrow tree: a pale trunk and a column of leaf masses."
    limb((x, y, 0), (x, y, h * .32), r * .26, r * .17, 'wood:#b9a58c', 8)
    for i in range(4): a = i * 1.57 + .5; limb((x + math.cos(a) * r * .3, y + math.sin(a) * r * .3, 0), (x, y, h * .1), r * .07, r * .12, 'wood:#b9a58c', 5)
    ms = [(x + rnd(-.015, .015), y + rnd(-.015, .015), h * (.3 + .145 * i), r * k) for i, k in enumerate((.82, 1.0, .98, .84, .62))]
    ms.append((x, y, h * .97, r * .34)); foliage(ms, ('leaf.deep', 'leaf.hedge', 'leaf.light'), clump=.062, density=1.15)

def park(v):
    c = 1.5
    for x0, y0, x1, y1 in ((1.3, .06, 1.7, .86), (1.3, 2.14, 1.7, 2.94), (.06, 1.3, .86, 1.7), (2.14, 1.3, 2.94, 1.7)): paving(x0, y0, x1, y1, size=.2)
    n = 18
    for ring, (rr, k) in enumerate(((.58, 18), (.74, 22))):
        for i in range(k):
            a = (i + ring * .5) * 6.2832 / k
            with at(c + math.cos(a) * rr, c + math.sin(a) * rr, 0, math.degrees(a) + 90): box(0, 0, 0, rr * 6.2832 / k - .014, .15, .022 * rnd(.85, 1.2), 'stone:' + C('ground.pavement'), .008)
    fountain(c, c)
    # trees: the tallest at the back so the fountain stays in view
    seed(5); tree(.6, .6, h=1.3, r=.44, fruit=None, blossom='leaf.blossom', nfruit=30)
    seed(8); tree(2.42, .62, h=1.05, r=.36, fruit=None, tones=('leaf.deep', 'leaf.dark', 'leaf.mid'))
    seed(11); poplar(.56, 2.42, h=1.3, r=.2)
    hedge([(1.12, .08), (.08, .08), (.08, 1.12)], h=.2, w=.15); hedge([(1.88, .08), (2.92, .08), (2.92, 1.12)], h=.2, w=.15)
    hedge([(.08, 1.88), (.08, 2.92), (1.12, 2.92)], h=.16, w=.13, flowers='accent.white'); hedge([(1.88, 2.92), (2.92, 2.92), (2.92, 1.88)], h=.16, w=.13, flowers='accent.white')
    small_bench(2.1, .98, 0, w=.5); small_bench(.96, 2.08, -45, w=.5)
    lamp(2.52, 1.2, h=.95)
    flower_bed(2.2, 2.36, 2.72, 2.56, ['accent.poppy', 'accent.sun'], gap=.075); flower_bed(2.36, 2.02, 2.56, 2.3, ['accent.violet', 'accent.white'], gap=.075)
    flower_bed(1.0, 2.5, 1.22, 2.74, ['accent.pink', 'accent.white'], gap=.075); flower_bed(1.9, .34, 2.14, .9, ['accent.sun', 'accent.orange', 'accent.white'], gap=.075)
    bush(.98, .3, .14, flowers='accent.pink'); bush(.3, 1.0, .14, flowers='accent.pink'); bush(2.7, 1.06, .13); bush(1.08, 1.06, .12, flowers='accent.sun'); bush(2.7, 2.72, .13, flowers='accent.poppy'); bush(.32, 1.96, .12)
    rock(2.24, 1.16, .07); rock(.98, 2.34, .06)
    av = [(1.25, 0, 1.75, 3), (0, 1.25, 3, 1.75), (.7, .7, 2.3, 2.3), (2.15, 1.98, 2.76, 2.6), (.95, 2.45, 1.26, 2.78), (1.86, .3, 2.18, .94)]
    tufts(60, .2, .2, 2.8, 2.8, avoid=av, flowers=.3)

run(park=(3, 3, 1, park))
