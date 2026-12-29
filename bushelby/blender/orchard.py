# orchard.py : the orchard's pieces (sheet "orchard"): a fruit tree without fruit (the game hangs the fruit on it),
# the fruit cart and its canopy, the juice press, the footbridge, a catch net, a ladder, a hive.
# Run:  env PATH=/usr/bin:/bin ~/.local/bin/memcap 8G blender -b -P bushelby/blender/orchard.py -- [name prefix ...]
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from bk import *
KS = 2.6
WOOD = 'wood:#b9773f'; WOODD = 'wood:#8f5a2e'; WOODP = 'wood:#dca96a'; RED = '#d9483b'; CREAM = '#fff3d6'
S = {}
def sprite(sheet='orchard', **o):
    def deco(fn): S[fn.__name__] = (sheet, fn, o); return fn
    return deco
def wheel(x, y, r=.34):
    limb((x, y - .05, r), (x, y + .05, r), r, r, WOODD, 16); limb((x, y - .07, r), (x, y + .07, r), r * .3, r * .3, 'wood:#e7c08a', 10)
    for i in range(6): a = i * pi / 3; limb((x, y - .06, r), (x + cos(a) * r * .9, y - .06, r + sin(a) * r * .9), .02, .02, 'wood:#e7c08a', 4)

@sprite()
def otree():
    with at(s=KS): tree(0, 0, h=1.22, r=.47, fruit=None, tones=('leaf.dark', 'leaf.mid', 'leaf.light'), masses=6)
CL = 3.6
@sprite()
def cart():
    "The fruit cart: a long barrow along x, the buyers on the -y side. Its top is at z = .59, like the garden's counter."
    box(0, 0, .3, CL, .7, .22, 'board:' + RED, .02); box(0, 0, .52, CL + .14, .84, .07, WOODP, .025)
    for i in range(9): box(-CL / 2 + (i + .5) * CL / 9, -.36, .3, CL / 9 - .03, .02, .2, 'board:' + (CREAM if i % 2 else RED), .006)
    for sx in (-1, 1): wheel(sx * 1.15, -.42); wheel(sx * 1.15, .42); limb((sx * 1.15, -.4, .34), (sx * 1.15, .4, .34), .035, .035, WOODD, 6)
    for sy in (-.25, .25): limb((CL / 2, sy, .4), (CL / 2 + .7, sy, .62), .03, .028, WOODD, 6)
    box(CL / 2 - .1, 0, 0, .08, .5, .3, WOODD, .01)
@sprite()
def cartroof():
    n = 9; x0, x1 = -CL / 2 - .2, CL / 2 + .2; yf, yb, zf, zb = .6, -.6, 2.75, 3.05
    for i in range(n):
        a, b = x0 + (x1 - x0) * i / n, x0 + (x1 - x0) * (i + 1) / n; m = 'cloth:' + (RED if i % 2 == 0 else CREAM)
        slab([(a, yf, zf), (b, yf, zf), (b, yb, zb), (a, yb, zb)], .035, m); c = (a + b) / 2
        prism([(a, yf, zf + .01), (b, yf, zf + .01), (c, yf, zf - .24)], (0, .03, 0), m)
    for sx in (-1, 1): box(sx * (CL / 2 + .05), yb + .16, .55, .08, .08, zb - .62, WOODD, .02); box(sx * (CL / 2 + .05), yf - .16, .55, .08, .08, zf - .54, WOODD, .02)
@sprite()
def press():
    "The juice press, 1.9 along x: fruit goes in the hopper on the left, bottles come out on the shelf on the right (x = .75, z = .62)."
    w = Wood('#c98a52')
    with at(-.35, 0, 0):
        for a in range(4): box(cos(a * pi / 2 + pi / 4) * .42, sin(a * pi / 2 + pi / 4) * .42, 0, .1, .1, .3, WOODD, .02)
        cyl(0, 0, .25, .52, .62, w, .56, 16);
        for z in (.3, .55, .8): cyl(0, 0, z, .55, .05, Metal('#59657a'), n=16)
        for sx in (-.5, .5): box(sx, 0, .25, .1, .12, 1.5, WOODD, .02)
        box(0, 0, 1.7, 1.2, .14, .12, WOODD, .02); cyl(0, 0, .9, .05, .95, Metal(), n=8); cyl(0, 0, .86, .46, .06, WOODD, n=16)
        limb((-.4, 0, 1.9), (.4, 0, 1.9), .035, .035, Metal(), 6); sph(-.4, 0, 1.9, .07, G(RED), sub=2); sph(.4, 0, 1.9, .07, G(RED), sub=2)
        limb((.5, .1, .4), (.72, .2, .32), .05, .04, Metal('#c8a040'), 6)
    box(.75, 0, 0, .62, .7, .56, 'board:' + CREAM, .02); box(.75, 0, .56, .7, .78, .05, WOODP, .02)
    with at(-.35, .0, 1.02):
        lathe([(.3, 0), (.5, .26), (.47, .28), (.27, .03)], Mt('#e0a94a', noise=.1, nscale=40), n=14, a0=20, a1=160)
@sprite(shadow=False)
def bridge():
    "Footbridge along x, 2.4 long and 1.5 wide, flat enough to walk on."
    for i in range(10): box(-1.08 + i * .24, 0, .02, .21, 1.5, .06, WOODP if i % 2 else WOOD, .012)
    for sy in (-1, 1):
        limb((-1.2, sy * .72, .08), (1.2, sy * .72, .08), .05, .05, WOODD, 6)
        for sx in (-1.15, 1.15): cyl(sx, sy * .72, 0, .07, .2, WOODD, n=8)
@sprite(shadow=False)
def net():
    "A catch net pegged round a tree."
    lathe([(.5, .05), (1.35, .1), (1.42, .2), (1.35, .14), (.5, .08)], Mt('#fff8e6', noise=.15, nscale=80), n=24)
    for i in range(8): a = i * pi / 4 + .3; limb((cos(a) * 1.4, sin(a) * 1.4, 0), (cos(a) * 1.42, sin(a) * 1.42, .3), .03, .025, WOODD, 5)
@sprite()
def ladder():
    for sy in (-.25, .25): limb((.5, sy, 0), (-.05, sy * .8, 1.9), .04, .035, WOODP, 6)
    for i in range(6): t = (i + .7) / 7; limb((.5 - .55 * t, -.25 + .05 * t, 1.9 * t), (.5 - .55 * t, .25 - .05 * t, 1.9 * t), .028, .028, WOODP, 5)
    for sy in (-.25, .25): limb((-.65, sy, 0), (-.05, sy * .8, 1.85), .035, .03, WOODD, 6)
@sprite()
def hive():
    for x, c in ((-.5, '#ffd23f'), (.5, '#4db8ff')):
        with at(x, 0, 0):
            for sx in (-.22, .22):
                for sy in (-.2, .2): box(sx, sy, 0, .06, .06, .22, WOODD, .01)
            for k in range(3): box(0, 0, .22 + k * .22, .6 - k * .0, .52, .2, 'board:' + c, .015)
            prism([(-.36, -.3, .88), (.36, -.3, .88), (.36, .3, .88), (-.36, .3, .88)], (0, 0, .05), 'paint:#fff8e6'); box(0, .27, .28, .2, .02, .04, Mt('#3a2620'), .004)
@sprite()
def fbasket():
    with at(s=KS): kit.basket(0, 0, .12, '#e2362f'); kit.basket(.27, .08, .1, '#cfd84a')

if __name__ == '__main__':
    for name, (sheet, fn, o) in S.items():
        if not want(name): continue
        reset(sum(map(ord, name))); fn(); shot(sheet, name, **o)
