# cafe.py : the bakery cafe (sheet "cafe"): the room with its two back walls, an oven, the juice cooler, a round
# table, a flour bin. The room is modelled in the cafe's own world coordinates, like the grocery's.
# Run:  env PATH=/usr/bin:/bin ~/.local/bin/memcap 8G blender -b -P bushelby/blender/cafe.py -- [name prefix ...]
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from bk import *
SW, SH, WH = 20.0, 13.0, 2.3
DOOR = (16.6, 17.9)
KIT = 4.2                                     # the kitchen strip along the back wall is this deep
ROSE = '#d9567a'; CREAM = '#fff3d6'; WOODD = 'wood:#8f5a2e'; WOODP = 'wood:#dca96a'; MINT = '#7fd0b0'
def room():
    for i in range(int(SW)):
        for j in range(int(SH)):
            k = j < KIT
            box(i + .5, j + .5, -.05, .985, .985, .05, 'stone:' + (('#f4efe6' if (i + j) % 2 else '#cfd8e6') if k else ('#ffe3c2' if (i + j) % 2 else '#f2a98a')), .008)
    box(SW / 2, KIT, 0, SW, .08, .004, 'paint:#d9567a', 0)
    box(SW / 2, SH + .06, -.3, SW + .12, .12, .3, WOODD, .01); box(SW + .06, SH / 2, -.3, .12, SH, .3, WOODD, .01)
    T = .3
    for a, b in ((-T, DOOR[0]), (DOOR[1], SW)):
        box((a + b) / 2, -T / 2, 0, b - a, T, WH, 'plaster:' + CREAM, .01); box((a + b) / 2, .012, 0, b - a - .02, .03, .9, 'board:' + ROSE, .008); box((a + b) / 2, .02, .9, b - a - .02, .05, .06, 'paint:#fff8e6', .01)
    box((DOOR[0] + DOOR[1]) / 2, -T / 2, 1.82, DOOR[1] - DOOR[0], T, WH - 1.82, 'plaster:' + CREAM, .0)
    box(-T / 2, SH / 2, 0, T, SH, WH, 'plaster:' + CREAM, .01); box(.012, SH / 2, 0, .03, SH - .02, .9, 'board:' + ROSE, .008); box(.02, SH / 2, .9, .05, SH - .02, .06, 'paint:#fff8e6', .01)
    box(SW / 2 - T / 2, -T / 2, WH, SW + T + .1, T + .1, .09, WOODD, .02); box(-T / 2, SH / 2, WH, T + .1, SH + .1, .09, WOODD, .02)
    for x in DOOR: box(x, .0, 0, .12, .14, 1.86, WOODD, .02)
    box((DOOR[0] + DOOR[1]) / 2, 0, 1.8, DOOR[1] - DOOR[0] + .12, .14, .12, WOODD, .02)
    for x, r in ((DOOR[0] + .1, 62), (DOOR[1] - .1, 118)):
        with at(x, .08, 0, rot=r): box(.3, 0, .04, .6, .06, 1.7, 'paint:' + ROSE, .015); box(.3, 0, .9, .4, .07, .66, 'glass:#ffffff', .0); sph(.5, .06, .85, .035, Gold(), sub=2)
    box((DOOR[0] + DOOR[1]) / 2, .75, 0, 1.2, .8, .025, 'cloth:#58b5f0', .01); box((DOOR[0] + DOOR[1]) / 2, .75, .025, 1.0, .6, .006, 'cloth:#fff8e6', .004)
    # windows along the left wall, shelves with jars and a blackboard on the back wall
    for y in (6.0, 8.6, 11.2):
        box(.03, y, 1.0, .06, 1.7, 1.0, 'paint:#fff8e6', .02); box(.05, y, 1.07, .04, 1.56, .86, 'glass:#ffffff', .0); box(.07, y, 1.07, .03, .05, .86, 'paint:#fff8e6', .0)
        for k in range(5): prism([(.1, y - .85 + k * .34, 2.05), (.1, y - .51 + k * .34, 2.05), (.1, y - .68 + k * .34, 1.86)], (.012, 0, 0), 'cloth:' + (ROSE if k % 2 else CREAM))
    with at(14.6, .02, 1.05): box(0, 0, 0, 1.7, .05, .95, WOODD, .02); box(0, .02, .06, 1.56, .03, .83, 'paint:#2d3a36', .0)
    for i, c in enumerate(('#fff8e6', '#ffd23f', ROSE)):
        with at(14.6, .06, 1.72 - i * .22): box(-.1 * i, 0, 0, .9 - i * .2, .012, .04, 'paint:' + c, 0)
    cols = [ROSE, '#ffd23f', MINT, '#58b5f0', '#ff9a3c']; n = 44
    for i in range(n):
        x = .3 + (DOOR[0] - .6) * (i + .5) / n; z = 2.1 - .08 * sin(pi * ((i + .5) / n * 8 % 1))
        if 13.6 < x < 15.6: continue
        prism([(x - .13, .03, z), (x + .13, .03, z), (x, .03, z - .24)], (0, .015, 0), 'cloth:' + cols[i % 5])
    with at(SW - .5, .5, 0, s=2.6): pot(0, 0, r=.085, plant='bush', flowers='accent.pink')
    with at(.5, SH - .6, 0, s=2.6): pot(0, 0, r=.085, plant='bush', flowers='accent.sun')
def oven():
    "An oven along x, 1.8 long, its door towards +y. What it bakes is put on its top (z = 1.0) by the game."
    box(0, 0, 0, 1.8, .64, .94, 'brick:#d98a6a', .02); box(0, 0, .94, 1.9, .72, .07, 'stone:#f4efe6', .02)
    box(-.3, .32, .22, .95, .04, .52, Metal('#59657a'), .02); box(-.3, .34, .32, .7, .03, .3, G('#2a2f3a', rough=.2), .01); box(-.3, .352, .34, .6, .01, .1, 'emit:#ff9a3c', 0)
    limb((-.68, .38, .68), (.08, .38, .68), .022, .022, Metal(), 6)
    box(.6, .32, .5, .34, .03, .2, 'paint:#fff8e6', .01)
    for i in range(2): sph(.5 + i * .2, .345, .6, .04, G(ROSE), 1, .5, 1, sub=2)
    box(.62, -.14, 1.0, .3, .3, 1.25, 'brick:#d98a6a', .02); box(.62, -.14, 2.25, .38, .38, .08, 'stone:#f4efe6', .02)
def cooler():
    "The juice cooler along x, 1.8 long: glass front, bottles inside; bottles to serve stand on its top (z = 1.0)."
    box(0, 0, 0, 1.8, .64, .94, 'paint:' + MINT, .03); box(0, 0, .94, 1.9, .72, .07, 'stone:#f4efe6', .02)
    box(0, .32, .16, 1.56, .03, .66, G('#e9f7ff', rough=.15, coat=.4), .01)
    for i in range(7):
        with at(-.66 + i * .22, .34, .2, s=.36): lathe([(0, 0), (.2, 0), (.23, .52), (.11, .7), (.1, .9), (0, .9)], G(('#f08a24', '#e2362f', '#cfd84a')[i % 3], rough=.22), n=10)
        with at(-.66 + i * .22, .34, .52, s=.36): lathe([(0, 0), (.2, 0), (.23, .52), (.11, .7), (.1, .9), (0, .9)], G(('#e2362f', '#cfd84a', '#f08a24')[i % 3], rough=.22), n=10)
    box(0, .34, .5, 1.56, .05, .03, 'paint:#fff8e6', .005)
def btable():
    "A round standing table; the plate goes on z = .86."
    cyl(0, 0, 0, .3, .05, Metal('#59657a'), n=14); cyl(0, 0, .05, .05, .76, Metal('#59657a'), n=8)
    lathe([(0, .8), (.5, .8), (.52, .82), (.5, .7), (.46, .56), (.44, .7), (0, .78)], 'cloth:#fff8e6', n=20); cyl(0, 0, .82, .5, .03, 'cloth:' + ROSE, n=20); cyl(0, 0, .845, .36, .012, 'cloth:#fff8e6', n=20)
def flourbin():
    "Flour, eggs and milk on tap: the larder that saves the walk."
    box(0, 0, 0, 1.3, .7, 1.5, 'board:' + CREAM, .03); box(0, .02, .74, 1.22, .68, .04, WOODP, .01); box(0, 0, 1.5, 1.36, .76, .06, 'paint:' + ROSE, .02)
    with at(-.35, .1, .04, s=2.6): sack(0, 0, s=.9);
    good('milk', .3, .15, .15, .04); good('milk', .3, .4, .1, .04); good('egg', .32, -.3, .1, .78); good('wheat', .34, .25, .1, .78)
S = dict(caferoom=(room, dict(scale=1.5)), oven=(oven, {}), cooler=(cooler, {}), btable=(btable, {}), flourbin=(flourbin, {}))
if __name__ == '__main__':
    for name, (fn, o) in S.items():
        if not want(name): continue
        reset(sum(map(ord, name))); fn(); shot('cafe', name, **o)
