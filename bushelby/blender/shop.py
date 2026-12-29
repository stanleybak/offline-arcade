# shop.py : the grocery (sheet "shop"): the room with its two back walls, a shelf unit, a pallet and the till.
# The room is modelled in the shop's own world coordinates (its anchor is the world origin), so js/data.js places
# shelves, pallets and the till against it. Run:
#   env PATH=/usr/bin:/bin ~/.local/bin/memcap 8G blender -b -P bushelby/blender/shop.py -- [name prefix ...]
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from bk import *
SW, SH, WH = 17.0, 12.0, 2.3                 # floor size and wall height
STOCK = 1.95                                  # the stockroom strip along the left wall is this wide
DOOR = (13.6, 14.9)                           # the customers' door in the back wall, along x
TEAL = '#2fa69a'; CREAM = '#fff3d6'; WOODD = 'wood:#8f5a2e'; WOODP = 'wood:#dca96a'
def room():
    y = 0
    while y < SH - .01:                       # floor boards along x, top face at z = 0
        w = min(.4, SH - y); x = STOCK
        while x < SW - .01:
            L = min(SW - x, rnd(1.2, 2.6)); L = SW - x if SW - x - L < .5 else L
            box(x + L / 2, y + w / 2, -.05, L - .012, w - .012, .05, 'wood:#e0ad72', .006); x += L
        y += w
    for j in range(8): box(STOCK / 2, (j + .5) * SH / 8, -.05, STOCK - .015, SH / 8 - .015, .05, 'stone:#cfc9bd', .008)
    box(STOCK - .06, SH / 2 + .6, 0, .07, SH - 1.4, .004, 'paint:#f6c232', 0)
    box(SW / 2, SH + .06, -.3, SW + .12, .12, .3, WOODD, .01); box(SW + .06, SH / 2, -.3, .12, SH, .3, WOODD, .01)      # the cut edge of the floor
    # back wall along y = 0 (its face looks towards +y) with the door, and the left wall along x = 0
    T = .3
    for a, b in ((-T, DOOR[0]), (DOOR[1], SW)):
        box((a + b) / 2, -T / 2, 0, b - a, T, WH, 'plaster:' + CREAM, .01); box((a + b) / 2, .012, 0, b - a - .02, .03, .74, 'board:' + TEAL, .008); box((a + b) / 2, .02, .74, b - a - .02, .05, .06, 'paint:#fff8e6', .01)
    box((DOOR[0] + DOOR[1]) / 2, -T / 2, 1.82, DOOR[1] - DOOR[0], T, WH - 1.82, 'plaster:' + CREAM, .0)
    box(-T / 2, SH / 2, 0, T, SH, WH, 'plaster:' + CREAM, .01); box(.012, SH / 2, 0, .03, SH - .02, .74, 'board:' + TEAL, .008); box(.02, SH / 2, .74, .05, SH - .02, .06, 'paint:#fff8e6', .01)
    box(SW / 2 - T / 2, -T / 2, WH, SW + T + .1, T + .1, .09, WOODD, .02); box(-T / 2, SH / 2, WH, T + .1, SH + .1, .09, WOODD, .02)
    # door: frame, the two leaves standing open, a mat
    for x in DOOR: box(x, .0, 0, .12, .14, 1.86, WOODD, .02)
    box((DOOR[0] + DOOR[1]) / 2, 0, 1.8, DOOR[1] - DOOR[0] + .12, .14, .12, WOODD, .02)
    for x, r in ((DOOR[0] + .1, 62), (DOOR[1] - .1, 118)):
        with at(x, .08, 0, rot=r): box(.3, 0, .04, .6, .06, 1.7, 'paint:' + TEAL, .015); box(.3, 0, .9, .4, .07, .66, 'glass:#ffffff', .0); sph(.5, .06, .85, .035, Gold(), sub=2)
    box((DOOR[0] + DOOR[1]) / 2, .75, 0, 1.2, .8, .025, 'cloth:#e2603a', .01); box((DOOR[0] + DOOR[1]) / 2, .75, .025, 1.0, .6, .006, 'cloth:#ffd98a', .004)
    # bunting along the back wall
    cols = ['#e4572e', '#ffd23f', TEAL, '#ef6f9a', '#5b86cf']; n = 40
    for i in range(n):
        x = .3 + (DOOR[0] - .6) * (i + .5) / n; z = 2.08 - .09 * sin(pi * ((i + .5) / n * 7 % 1))
        prism([(x - .13, .03, z), (x + .13, .03, z), (x, .03, z - .26)], (0, .015, 0), 'cloth:' + cols[i % 5])
    # the delivery shutter and a clock on the left wall
    for k in range(12): box(.03, 5.5, .08 + k * .15, .05, 3.0, .13, Metal('#aeb6c6'), .012)
    for yy in (3.95, 7.05): box(.03, yy, 0, .09, .12, 1.98, 'paint:#59657a', .01)
    box(.03, 5.5, 1.9, .09, 3.22, .12, 'paint:#59657a', .01)
    with at(.02, 2.3, 1.75):
        with tf(ry=90): lathe([(0, 0), (.24, 0), (.26, .03), (.22, .05), (0, .05)], G('#e4572e'), n=20); lathe([(0, .04), (.2, .04), (.2, .055), (0, .055)], Mt('#fffdf5'), n=20)
        limb((.06, 0, 0), (.06, .0, .13), .012, .012, Mt('#3a2620'), 4); limb((.06, 0, 0), (.06, .1, .04), .012, .012, Mt('#3a2620'), 4)
    # a potted plant in the far corner by the door, and a broom for the stockroom
    with at(SW - .4, .5, 0, s=2.6): pot(0, 0, r=.085, plant='bush')
    limb((.25, SH - .7, 0), (.1, SH - .5, 1.2), .025, .025, WOODP, 6); box(.26, SH - .72, 0, .3, .1, .14, 'straw:#e3ba55', .02)
def shelf():
    "Shelf unit along x, 1.8 long, open towards +y. Goods stand at z = .22 and z = .68."
    c = 'paint:#fff8e6'; t = 'paint:' + TEAL
    box(0, -.27, 0, 1.8, .06, 1.42, c, .01)
    for sx in (-1, 1): box(sx * .87, 0, 0, .06, .6, 1.42, t, .012)
    box(0, 0, 0, 1.8, .6, .2, t, .012); box(0, .02, .64, 1.7, .56, .04, WOODP, .008); box(0, 0, 1.12, 1.7, .52, .04, WOODP, .008)
    box(0, .0, 1.4, 1.86, .64, .06, t, .015); box(0, .3, 1.2, 1.74, .03, .2, 'paint:#fff0cc', .008)
    for k in range(6): prism([(-.87 + k * .29, .32, 1.2), (-.58 + k * .29, .32, 1.2), (-.725 + k * .29, .32, 1.08)], (0, .012, 0), 'cloth:' + ('#e4572e' if k % 2 else '#ffd23f'))
def pallet():
    for i in range(5): box(0, -.46 + i * .23, .09, 1.1, .17, .035, WOODP, .008)
    for x in (-.48, 0, .48): box(x, 0, 0, .13, 1.06, .09, WOODD, .01)
def till():
    "Checkout along x, 1.7 long; the customer stands on the -y side, the cashier on the +y side."
    box(0, 0, 0, 1.7, .6, .5, 'board:' + TEAL, .015); box(0, 0, .5, 1.78, .68, .06, WOODP, .02); box(0, -.31, .1, 1.5, .02, .3, 'paint:#fff0cc', .006)
    box(-.25, 0, .56, 1.0, .4, .02, 'paint:#3d4a5c', .006)
    with at(.55, .02, .56):
        rbox(0, 0, 0, .44, .4, .16, G('#e4572e'), r=.04); rbox(0, .06, .16, .4, .24, .14, G('#e4572e'), r=.04); box(0, -.1, .16, .34, .14, .02, Mt('#fff8e6'), .004)
        box(0, .08, .3, .26, .05, .1, Mt('#2a2f3a'), .008); box(0, .05, .33, .2, .01, .05, 'emit:#9fe870', 0)
        for i in range(3):
            for j in range(2): sph(-.1 + i * .1, -.13 + j * .06, .185, .022, Mt('#3d4a5c'), 1, 1, .5, sub=1)
        limb((.24, 0, .12), (.3, 0, .2), .015, .015, Metal(), 5); sph(.3, 0, .21, .03, Mt('#3a2620'), sub=2)
S = dict(room=(room, dict(scale=1.5)), shelf=(shelf, {}), pallet=(pallet, {}), till=(till, {}))
for name, (fn, o) in S.items():
    if not want(name): continue
    reset(sum(map(ord, name))); fn(); shot('shop', name, **o)
