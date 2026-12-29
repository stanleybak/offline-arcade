# goods2.py : the goods of the newer places (sheet "items2"): orchard fruit, juice, wool, butter, salad, the bakes,
# the loose pictures of things that lie on the ground (f_*), the three cups, the area trophies and upgrade pictures.
# Run:  env PATH=/usr/bin:/bin ~/.local/bin/memcap 8G blender -b -P bushelby/blender/goods2.py -- [name prefix ...]
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from bk import *
WOODD = 'wood:#8f5a2e'; WOODP = 'wood:#dca96a'
S = {}
def sprite(sheet='items2', **o):
    def deco(fn): S[fn.__name__] = (sheet, fn, o); return fn
    return deco

# ---------------------------------------------------------------------------------------------- models, one unit big
def apple(col='#e2362f'):
    sph(0, 0, .45, .47, G(col, rough=.3), 1, 1, .9); limb((0, 0, .8), (.06, 0, 1.02), .035, .03, Mt('#6b4630'), 5)
    with tf(.07, 0, .98, ry=-25): sph(.2, 0, 0, .2, Mt('#6fbf3d'), 1, .55, .2, sub=2)
def pear():
    lathe([(0, 0), (.3, .02), (.43, .22), (.41, .46), (.27, .74), (.18, .96), (.1, 1.06), (0, 1.08)], G('#cfd84a', rough=.38), n=18)
    limb((0, 0, 1.05), (.05, 0, 1.25), .03, .025, Mt('#6b4630'), 5)
    with tf(.05, 0, 1.2, ry=-25): sph(.17, 0, 0, .17, Mt('#6fbf3d'), 1, .55, .2, sub=2)
def plum():
    sph(0, 0, .43, .42, G('#7d3fb0', rough=.3), 1, 1, 1.06); limb((0, 0, .84), (.05, 0, 1.02), .03, .025, Mt('#6b4630'), 5)
    with tf(.06, 0, 1.0, ry=-25): sph(.17, 0, 0, .17, Mt('#6fbf3d'), 1, .55, .2, sub=2)
def bottle(col='#f08a24'):
    lathe([(0, 0), (.2, 0), (.23, .03), (.23, .52), (.11, .7), (.1, .9), (0, .9)], G(col, rough=.22), n=14)
    cyl(0, 0, .9, .12, .09, G('#fff8e6'), n=10); cyl(0, 0, .2, .235, .22, Mt('#fff8e6'), n=14); sph(0, .2, .31, .07, G('#e2362f'), 1, .4, 1, sub=2)
def salad():
    lathe([(0, 0), (.3, 0), (.5, .25), (.47, .25), (.28, .04), (0, .04)], G('#fff8e6'), n=18)
    for i in range(9): a = i * 2.4; q = .28 * math.sqrt(i / 9); sph(cos(a) * q, sin(a) * q, .27 + rnd(0, .05), .17, Mt(('#6fbf3d', '#8fd04a', '#4f9f3c')[i % 3]), 1, 1, .5, sub=2, jit=.12)
    for i in range(4): a = i * 1.7 + .5; sph(cos(a) * .2, sin(a) * .2, .38, .08, G('#e8342c'), sub=2)
MINE = dict(apple=apple, pear=pear, plum=plum, juice=bottle, salad=salad)
def thing(name, s=.3, x=0, y=0, z=0, rz=0):
    if name in MINE:
        with at(x, y, z):
            with tf(rz=-45 + rz, s=s): MINE[name]()
    else: good(name, s, x, y, z, rz)

# ---------------------------------------------------------------------------------------------- carried things
def basket(): lathe([(.16, 0), (.2, .025), (.21, .05), (.185, .05), (.16, .02)], Mt('#d19a4a', noise=.12, nscale=50, var=.05), n=14); torus(.2, .016, Mt('#a8702c'), z=.05, n=14, k=6)
def crate():
    box(0, 0, 0, .4, .4, .035, WOODD, .008)
    for sx, sy, cx, cy in ((.42, .035, 0, -.195), (.42, .035, 0, .195), (.035, .42, -.195, 0), (.035, .42, .195, 0)): box(cx, cy, 0, sx, sy, .07, WOODP, .008)
def dish(): lathe([(0, 0), (.15, 0), (.21, .03), (.2, .042), (.14, .015), (0, .015)], G('#fff8e6'), n=16); torus(.2, .008, G('#58b5f0'), z=.036, n=16, k=5)
def item(g):
    if g in ('apple', 'pear', 'plum'):
        basket()
        for i, (x, y) in enumerate(((-.08, -.05), (.08, -.03), (0, .09))): thing(g, .19, x, y, .015, i * 40)
    elif g == 'juice':
        crate()
        for x, y in ((-.08, -.08), (.09, -.07), (-.08, .09), (.09, .09)): thing('juice', .22, x, y, .03)
    elif g in ('wool', 'butter', 'salad'): crate(); thing(g, .3, 0, 0, .03)
    else: dish(); thing(g, dict(cookie=.3, pancakes=.3, icecream=.3, cake=.32)[g], 0, 0, .02)
for g in ('apple', 'pear', 'plum', 'juice', 'wool', 'butter', 'salad', 'cookie', 'pancakes', 'icecream', 'cake'): S['i_' + g] = ('items2', (lambda g=g: item(g)), dict(shadow=False))
# things that lie on the ground
for g, s in dict(apple=.24, pear=.24, plum=.22, egg=.27, milk=.3, wool=.3).items(): S['f_' + g] = ('items2', (lambda g=g, s=s: thing(g, s)), dict(shadow=False))

# ---------------------------------------------------------------------------------------------- cups and pictures
def cup(col):
    m = Gold(col) if col == '#f7c232' else mat(col, .34, metal=.35, spec=.6, coat=.2)
    with tf(s=.62):
        box(0, 0, 0, .5, .5, .1, WOODD, .02); cyl(0, 0, .1, .17, .05, m, .1, 14); cyl(0, 0, .15, .05, .2, m, n=10)
        lathe([(.05, .33), (.2, .4), (.3, .58), (.33, .86), (.3, .86), (.27, .6), (.17, .44), (0, .4)], m, n=20); torus(.33, .025, m, z=.86, n=20, k=6)
        for sx in (-1, 1):
            with tf(sx * .37, 0, .66, rx=90, rz=-45): torus(.11, .025, m, n=12, k=6, a0=-90 if sx > 0 else 90, a1=90 if sx > 0 else 270)
for i, c in enumerate(('#c9803c', '#c8d0dc', '#f7c232')): S['cup_%d' % (i + 1)] = ('items2', (lambda c=c: cup(c)), {})
@sprite(shadow=False)
def u_price():
    "Better prices: a stack of coins under a rising arrow."
    with tf(s=1.5):
        for i in range(4): lathe([(0, i * .05), (.14, i * .05), (.14, i * .05 + .04), (0, i * .05 + .04)], Gold(), n=16)
        with tf(.22, .0, .12, rz=-45): prism([(-.07, 0, 0), (.07, 0, 0), (.07, 0, .2), (.15, 0, .2), (0, 0, .38), (-.15, 0, .2), (-.07, 0, .2)], (0, .05, 0), G('#3ba55d'))
@sprite(shadow=False)
def u_hands():
    "Quicker helpers: a helper's bandana and a little wing."
    with tf(s=1.5):
        lathe([(.2, 0), (.21, .08), (.17, .2), (0, .25)], Mt('#3ba55d'), n=14); sph(-.2, 0, .04, .05, Mt('#3ba55d'), sub=2)
        for i in range(3): limb((.2, 0, .08 + i * .05), (.42 - i * .04, 0, .2 + i * .07), .03, .008, Mt('#fff8e6'), 5)
@sprite(shadow=False)
def u_lock():
    "A padlock for a doorway that is still shut."
    with tf(rz=-45, s=1.4): rbox(0, 0, 0, .3, .12, .24, Gold(), r=.04); sph(0, .065, .12, .035, Mt('#3a2620'), sub=2)
    with tf(0, 0, .33, rz=-45, rx=90, s=1.4): torus(.09, .028, Metal('#c8d0dc'), n=14, k=6, a0=0, a1=180)

if __name__ == '__main__':
    for name, (sheet, fn, o) in S.items():
        if not want(name): continue
        reset(sum(map(ord, name))); fn(); shot(sheet, name, **o)
