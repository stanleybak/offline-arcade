# garden.py : the garden's pieces (sheet "garden") and the things that are carried and paid (sheet "items").
# Kit props (fence, hedge, tree, tufts ...) were made for Appletown's town scale and are used here KS times larger,
# because Bushelby's people are 1.2 units tall. Run:
#   env PATH=/usr/bin:/bin ~/.local/bin/memcap 8G blender -b -P bushelby/blender/garden.py -- [name prefix ...]
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from bk import *
KS = 2.6
WOOD = 'wood:#b9773f'; WOODD = 'wood:#8f5a2e'; WOODP = 'wood:#dca96a'; TEAL = '#2fa69a'; CREAM = '#fff3d6'
LEAF = ['#4f9f3c', '#6fbf3d', '#8fd04a']
S = {}                                   # name -> (sheet, function, options for shot)
def sprite(sheet='garden', **o):
    def deco(fn): S[fn.__name__] = (sheet, fn, o); return fn
    return deco
def leafblade(x, y, z, a, tilt, L, w, col, droop=.0):
    "One flat pointed leaf from (x, y, z) in compass direction a (degrees), raised `tilt` degrees, L long, w wide."
    with at(x, y, z, rot=a):
        with tf(ry=-tilt):
            mesh([(0, -w * .25, 0), (L * .45, -w / 2, .01), (L, 0, -droop), (L * .45, w / 2, .01), (0, w * .25, 0), (L * .45, 0, w * .22)], [(0, 1, 5), (1, 2, 5), (2, 3, 5), (3, 4, 5), (4, 0, 5), (0, 4, 3, 1), (1, 3, 2)], 'leaf:' + col)

# ---------------------------------------------------------------------------------------------- beds and ground
BW, BH = 2.4, 1.7
@sprite()
def bed():
    soil(-BW / 2 + .06, -BH / 2 + .06, BW / 2 - .06, BH / 2 - .06, h=.07)
    for j in (-1, 1):
        for i in range(-1, 2): ball(i * .75, j * .4, .06, .26, 'soil:ground.soilDark', sz=.3, sub=2, jit=.05)
    for sx, sy, cx, cy in ((BW, .1, 0, -BH / 2 + .05), (BW, .1, 0, BH / 2 - .05), (.1, BH - .1, -BW / 2 + .05, 0), (.1, BH - .1, BW / 2 - .05, 0)): box(cx, cy, 0, sx, sy, .13, WOOD, .02)
    for cx in (-1, 1):
        for cy in (-1, 1): box(cx * (BW / 2 - .05), cy * (BH / 2 - .05), 0, .15, .15, .19, WOODD, .025)
@sprite()
def plot():
    "A bed that is not dug yet: pegs and string round rough grass."
    for cx in (-1, 1):
        for cy in (-1, 1): limb((cx * 1.12, cy * .77, 0), (cx * 1.14, cy * .79, .3), .035, .028, WOODP, 6)
    P = [(-1.13, -.78, .24), (1.13, -.78, .24), (1.13, .78, .24), (-1.13, .78, .24)]
    for a, b in zip(P, P[1:] + P[:1]): limb(a, b, .009, .009, Mt('#fff8e6'), 4)
    with at(s=KS): tufts(26, -.4, -.27, .4, .27, flowers=.3)
    for i in range(5): rock(rnd(-.9, .9), rnd(-.5, .5), rnd(.05, .09))
@sprite()
def pad():
    "The square that takes coins: a pale stone slab with a rope border."
    box(0, 0, 0, 1.24, 1.24, .05, 'stone:#d9cdb4', .02); box(0, 0, .05, 1.06, 1.06, .016, 'stone:#fff6de', .01)
    r = Mt('#e0a94a', noise=.1, nscale=60)
    P = [(-.56, -.56, .075), (.56, -.56, .075), (.56, .56, .075), (-.56, .56, .075)]
    for a, b in zip(P, P[1:] + P[:1]): limb(a, b, .03, .03, r, 6)
    for p in P: sph(p[0], p[1], .08, .055, Mt('#c98a3c'), sub=2)
@sprite()
def tray():
    "Where the takings pile up: a shallow wooden tray lined with cloth."
    box(0, 0, 0, 1.1, 1.1, .06, WOODD, .02); box(0, 0, .06, .96, .96, .012, 'cloth:' + TEAL, .004)
    for sx, sy, cx, cy in ((1.1, .07, 0, -.515), (1.1, .07, 0, .515), (.07, 1.1, -.515, 0), (.07, 1.1, .515, 0)): box(cx, cy, 0, sx, sy, .12, WOOD, .02)
@sprite()
def mat():
    "The mat that leads to the other place."
    box(0, 0, 0, 1.3, 1.0, .035, 'cloth:#e2603a', .015); box(0, 0, .035, 1.06, .76, .008, 'cloth:#ffd98a', .004); box(0, 0, .043, .8, .5, .006, 'cloth:#e2603a', .004)
@sprite()
def paving():
    with at(s=KS): kit.paving(-.4, -.27, .4, .27, size=.19)
@sprite()
def stones():
    with at(s=KS): stepping_stones([(-.2, -.06), (0, .05), (.2, -.03), (-.08, .2), (.12, .2)], r=.1)
def _tufts(n, fl):
    def f():
        with at(s=KS): tufts(n, -.3, -.3, .3, .3, flowers=fl)
    return f
S['tuft0'] = ('garden', _tufts(7, .1), {}); S['tuft1'] = ('garden', _tufts(10, .5), {}); S['tuft2'] = ('garden', _tufts(4, 0), {})
@sprite()
def flowers0():
    with at(s=KS):
        for i in range(9): flower(rnd(-.2, .2), rnd(-.2, .2), rnd(.1, .16), pick(FLOWERS))
        tufts(5, -.25, -.25, .25, .25, flowers=0)
@sprite()
def rocks():
    for i in range(4): rock(rnd(-.3, .3), rnd(-.3, .3), rnd(.1, .2))
    with at(s=KS): tufts(4, -.15, -.15, .15, .15, flowers=0)

# ---------------------------------------------------------------------------------------------- edges, trees, props
@sprite()
def fence_x():
    with at(s=KS): fence([(0, 0), (2 / KS, 0)], col='#fff8e6')
@sprite()
def fence_y():
    with at(s=KS): fence([(0, 0), (0, 2 / KS)], col='#fff8e6')
@sprite()
def hedge_x():
    with at(s=KS): hedge([(.08, 0), (2 / KS - .08, 0)], flowers='accent.pink')
@sprite()
def hedge_y():
    with at(s=KS): hedge([(0, .08), (0, 2 / KS - .08)], flowers='accent.white')
@sprite()
def tree0():
    with at(s=KS): tree(0, 0, h=1.5, r=.52)
@sprite()
def tree1():
    with at(s=KS): tree(0, 0, h=1.25, r=.5, fruit=None, tones=('leaf.deep', 'leaf.hedge', 'leaf.mid'), blossom='accent.pink')
@sprite()
def tree2():
    with at(s=KS): pine(0, 0, h=1.5, r=.36)
@sprite()
def bush0():
    with at(s=KS): bush(0, 0, r=.2, flowers='accent.sun')
@sprite()
def bush1():
    with at(s=KS): bush(0, 0, r=.24, berries='accent.poppy')
@sprite()
def scarecrow():
    limb((0, 0, 0), (0, 0, 1.25), .045, .04, WOODD, 6); limb((-.55, 0, 1.0), (.55, 0, 1.0), .035, .035, WOODD, 6)
    sh = Mt('#e4572e'); rbox(0, 0, .55, .5, .26, .56, sh, r=.09)
    for sx in (-1, 1): limb((sx * .2, 0, 1.0), (sx * .52, 0, .98), .085, .075, sh); 
    st = Mt('#f0c860', noise=.1, nscale=40)
    for sx in (-1, 1):
        for i in range(5): limb((sx * .5, 0, .98), (sx * (.64 + rnd(0, .05)), rnd(-.06, .06), .98 + rnd(-.1, .1)), .014, .006, st, 4)
    for i in range(9): limb((rnd(-.2, .2), rnd(-.1, .1), .56), (rnd(-.26, .26), rnd(-.14, .14), .38), .016, .006, st, 4)
    sph(0, 0, 1.3, .2, Mt('#f3d9a4', noise=.06, nscale=40), 1, 1, .98)
    with tf(rz=45):
        for sx in (-1, 1): sph(sx * .075, .185, 1.33, .028, Mt('#3a2620'), sub=2)
        limb((0, .19, 1.27), (0, .3, 1.25), .03, .004, G('#ff8418'), 6)
    with tf(0, 0, 1.43, rx=8): lathe([(0, 0), (.32, 0), (.325, .02), (.19, .035), (.16, .2), (.06, .3), (0, .3)], Mt('#6b4630', noise=.08, nscale=30), n=16); torus(.185, .024, G('#ffd23f'), z=.05, n=14, k=6)
    box(.02, .06, .6, .16, .28, .14, Mt('#5b86cf'), .02) if False else None
@sprite()
def shed():
    with at(-1.0, -.8, 0, s=KS):
        b = walls(0, 0, 2.0 / KS, 1.6 / KS, .46, 'board:wall.boardTeal', style='board')
        roof_gable(b, axis='x', col='honey', style='shingle')
        door(b, 'L', .5, w=.19, h=.33, col='door.wood', steps=0); window(b, 'R', .5, .17, w=.15, h=.15)
    with at(.35, 1.02, 0, s=KS): crate(0, 0, s=.13, rot=12); barrel(.2, -.02, r=.07, h=.17); sack(-.17, 0, s=.8)
@sprite()
def barrow():
    w = WOOD
    with tf(rz=20):
        box(0, 0, .25, .7, .46, .05, w, .02)
        for sy in (-1, 1): box(0, sy * .24, .25, .74, .05, .22, w, .02); limb((.3, sy * .2, .3), (.85, sy * .26, .36), .03, .025, WOODD, 6); limb((.2, sy * .18, .25), (.25, sy * .2, 0), .03, .03, WOODD, 6)
        box(-.36, 0, .25, .05, .5, .22, w, .02)
        limb((-.5, -.05, .15), (-.5, .05, .15), .15, .15, Metal('#59657a'), 14); limb((-.5, -.07, .15), (-.5, .07, .15), .05, .05, WOODD, 8)
        for sy in (-1, 1): limb((-.3, sy * .2, .25), (-.5, sy * .08, .15), .025, .025, WOODD, 6)
        for i in range(6): good('pumpkin' if i % 2 else 'tomato', .2, rnd(-.2, .2), rnd(-.12, .12), .3 + (i > 3) * .1)
@sprite()
def crates():
    with at(s=KS): crate(0, 0, s=.17, rot=8); crate(.17, .04, s=.15, rot=-10); crate(.04, .01, s=.13, rot=30, z=.165)
    good('carrot', .22, .1, .05, .76, 30)
@sprite()
def sign():
    "The signpost by the gate."
    limb((0, 0, 0), (0, 0, 1.0), .05, .045, WOODD, 6)
    with at(0, 0, .72, rot=-90): prism([(-.38, .05, 0), (.3, .05, 0), (.44, .05, .13), (.3, .05, .26), (-.38, .05, .26)], (0, .05, 0), 'wood:#fff0cc')
@sprite()
def gate():
    "The way out to the other place: an arch in the fence line that runs along y, opening 1.4 wide."
    for sy in (-.8, .8):
        box(0, sy, 0, .16, .16, 1.75, 'board:#fff8e6', .03); sph(0, sy, 1.8, .1, G('#e2603a'), sub=2)
    P = [(0, .8 * cos(a), 1.7 + .38 * sin(a)) for a in [pi * i / 10 for i in range(11)]]
    tube([(p[0], p[1], p[2]) for p in P], .06, 'board:#fff8e6', n=8)
    with at(0, 0, 1.52): box(0, 0, 0, .06, .8, .34, 'wood:#fff0cc', .02); box(0, 0, -.02, .05, .88, .38, WOODD, .02)
    for sy in (-1, 1):
        with at(.25 * 0, sy * 1.25, 0, s=KS): bush(0, 0, r=.15, flowers='accent.poppy')

# ---------------------------------------------------------------------------------------------- the market counter
CL = 3.6
@sprite()
def counter():
    "Counter along x, centred on the origin; the buyers stand on the -y side, the seller on the +y side."
    for i in range(12): box(-CL / 2 + (i + .5) * CL / 12, .0, 0, CL / 12 - .012, .62, .52, 'board:' + (TEAL if i % 2 else '#fff3d6'), .012)
    box(0, 0, .52, CL + .16, .82, .07, WOODP, .025); box(0, 0, 0, CL + .04, .66, .07, WOODD, .012)
    with at(-CL / 2 + .32, -.02, .59):                    # scales at the left end
        rbox(0, 0, 0, .34, .3, .1, G('#e4572e'), r=.03); cyl(0, 0, .1, .04, .1, Metal(), n=8); cyl(0, 0, .2, .2, .025, Metal('#dfe5f0'), n=16); sph(0, .16, .06, .05, Mt('#fff8e6'), 1, .3, 1, sub=2)
@sprite()
def awning():
    """Striped canopy high over the counter (same origin as the counter). It is high so that, seen from the game's
    angle, it does not cover the buyers who stand behind the counter."""
    n = 9; x0, x1 = -CL / 2 - .25, CL / 2 + .25; yf, yb, zf, zb = .62, -.6, 2.8, 3.1
    for i in range(n):
        a, b = x0 + (x1 - x0) * i / n, x0 + (x1 - x0) * (i + 1) / n; m = 'cloth:' + (TEAL if i % 2 == 0 else CREAM)
        slab([(a, yf, zf), (b, yf, zf), (b, yb, zb), (a, yb, zb)], .035, m); c = (a + b) / 2
        prism([(a, yf, zf + .01), (b, yf, zf + .01), (b, yf, zf - .14), (c, yf, zf - .25), (a, yf, zf - .14)], (0, .03, 0), m)
    for sx in (-1, 1):
        box(sx * (CL / 2 + .1), yb + .16, 0, .1, .1, zb - .07, WOODD, .02); box(sx * (CL / 2 + .1), yf - .16, 0, .1, .1, zf + .01, WOODD, .02)
    limb((x0 + .1, yb + .16, zb - .1), (x1 - .1, yb + .16, zb - .1), .04, .04, WOODD, 6); limb((x0 + .1, yf - .16, zf - .03), (x1 - .1, yf - .16, zf - .03), .04, .04, WOODD, 6)

# ---------------------------------------------------------------------------------------------- plants: 4 stages
CROPS = ['wheat', 'carrot', 'tomato', 'corn', 'strawberry', 'pumpkin']
@sprite()
def sprout():
    ball(0, 0, .03, .1, 'soil:ground.soilDark', sz=.45, sub=2); limb((0, 0, 0), (0, 0, .13), .014, .01, 'leaf:' + LEAF[2], 5)
    for a in (20, 200): leafblade(0, 0, .12, a, 35, .13, .08, LEAF[2])
def plant(crop, st):
    k = (.45, .75, 1.0)[st - 1]; ripe = st == 3
    if crop == 'wheat':
        col = ('#7fc83f', '#b9c93f', '#e8b93a')[st - 1]
        for i in range(11):
            a = i * 2.4; q = .16 * math.sqrt(i / 11); x, y = cos(a) * q, sin(a) * q; h = .62 * k * rnd(.85, 1.05); lx, ly = x * 1.5 + rnd(-.03, .03), y * 1.5 + rnd(-.03, .03)
            limb((x, y, 0), (lx, ly, h), .016, .012, Mt(col), 5)
            if st > 1:
                for j in range(3): sph(lx + (lx - x) * .07 * j, ly + (ly - y) * .07 * j, h + .05 * j, .042 - .006 * j, G('#f6c232' if ripe else '#a9c93f', rough=.5), 1, 1, 1.4, sub=2)
            if i % 3 == 0: leafblade(x, y, h * .3, a * 57, 50, .2 * k, .04, col, .05)
    elif crop == 'carrot':
        for i in range(4 + st * 2):
            a = i * 137.5; leafblade(0, 0, .02, a, 72 - i * 5, .42 * k * rnd(.8, 1.1), .12 * k, LEAF[i % 3], .08)
            if i % 2: leafblade(0, 0, .02, a + 60, 50, .3 * k, .1 * k, LEAF[(i + 1) % 3], .1)
        if ripe: lathe([(.085, -.02), (.11, .05), (.09, .1), (.04, .12)], G('#ff8418', rough=.5), n=12)
    elif crop == 'tomato':
        limb((0, 0, 0), (0, 0, .2 + .62 * k), .022, .018, WOODP, 5)
        ms = [(rnd(-.06, .06), rnd(-.06, .06), .12 + .5 * k * (i + .5) / (st + 1), (.1 + .08 * k) * rnd(.9, 1.1)) for i in range(st + 1)]
        for (x, y, z, r) in ms: ball(x, y, z, r, 'leaf:' + LEAF[int(rnd(0, 2.99))], sz=.85, sub=2, jit=.14, smooth=False)
        if st > 1:
            for i in range(6 if ripe else 4):
                a = i * 1.05 + .4; z = .22 + .09 * i * k; r = .22 * k
                sph(cos(a) * r, sin(a) * r, z, .075 if ripe else .05, G('#e8342c' if ripe else '#9fd04a', rough=.3), 1, 1, .9, sub=3)
    elif crop == 'corn':
        h = .95 * k; limb((0, 0, 0), (0, 0, h), .035, .02, Mt('#7fbf3d'), 6)
        for i in range(3 + st * 2): leafblade(0, 0, h * (.2 + .13 * i), i * 137.5, 40 - i * 3, .42 * k, .1, LEAF[i % 3], .16 * k)
        if st > 1:
            for a, z in ((30, .42), (200, .56)):
                with at(0, 0, h * z, rot=a):
                    with tf(.07, 0, 0, ry=24): sph(0, 0, .1, .058, G('#ffd21f' if ripe else '#a9df57', rough=.35), 1, 1, 2.1, sub=3); leafblade(0, 0, -.02, 0, 80, .2, .1, LEAF[1]); leafblade(0, 0, -.02, 180, 80, .2, .1, LEAF[0])
        if ripe:
            for i in range(5): limb((0, 0, h), (rnd(-.08, .08), rnd(-.08, .08), h + .14), .008, .004, Mt('#f0d890'), 4)
    elif crop == 'strawberry':
        for i in range(5 + st * 3):
            a = i * 137.5; r = .05 + .2 * k * math.sqrt(i / 14)
            with at(cos(radians(a)) * r, sin(radians(a)) * r, .05 + .1 * k * (1 - i / 16)): ball(0, 0, 0, .1, 'leaf:' + LEAF[i % 3], sz=.35, sub=2, jit=.1, smooth=False)
        if st == 2:
            for i in range(5):
                a = i * 1.3; r = .2
                for j in range(5): sph(cos(a) * r + cos(j * 1.256) * .03, sin(a) * r + sin(j * 1.256) * .03, .16, .024, Mt('#fffdf5'), 1, 1, .5, sub=1)
                sph(cos(a) * r, sin(a) * r, .17, .018, G('#ffd23f'), sub=1)
        if ripe:
            for i in range(6):
                a = i * 1.05; r = .27
                with at(cos(a) * r, sin(a) * r, .12):
                    with tf(rx=180 if True else 0): lathe([(0, -.085), (.045, -.03), (.062, .02), (.04, .05)], G('#e8342c', rough=.3), n=10)
                    sph(0, 0, .055, .035, Mt(LEAF[0]), 1, 1, .4, sub=1)
    elif crop == 'pumpkin':
        for i in range(3 + st * 2):
            a = i * 137.5; r = .12 + .25 * k * math.sqrt(i / 9)
            limb((0, 0, 0), (cos(radians(a)) * r, sin(radians(a)) * r, .1 * k), .016, .012, Mt(LEAF[0]), 4)
            with at(cos(radians(a)) * r, sin(radians(a)) * r, .1 * k):
                with tf(rx=rnd(-14, 14), ry=rnd(-14, 14)): cyl(0, 0, 0, .13 * (.6 + .4 * k), .016, 'leaf:' + LEAF[i % 3], n=7, smooth=False)
        if st == 2: sph(.03, .05, .1, .11, G('#b9c93f', rough=.4), 1, 1, .8)
        if ripe: good('pumpkin', .46, .02, .04, 0, 20)
for c in CROPS:
    for st in (1, 2, 3):
        S['p_%s_%d' % (c, st)] = ('garden', (lambda c=c, st=st: plant(c, st)), {})

# ---------------------------------------------------------------------------------------------- carried things, coins
GS = dict(wheat=.3, carrot=.3, tomato=.27, corn=.27, strawberry=.3, pumpkin=.29, bread=.3, milk=.3, egg=.33, cheese=.3, honey=.3, pie=.34)
def item(g):
    if g in CROPS:
        lathe([(.16, 0), (.2, .025), (.21, .05), (.185, .05), (.16, .02)], Mt('#d19a4a', noise=.12, nscale=50, var=.05), n=14); torus(.2, .016, Mt('#a8702c'), z=.05, n=14, k=6)
        if g == 'wheat':
            with tf(.0, 0, .05, ry=-66): good('wheat', .3, 0, 0, -.12)
        elif g == 'tomato':
            for i, (x, y) in enumerate(((-.08, -.05), (.08, -.03), (0, .09))): good('tomato', .19, x, y, .015)
        elif g == 'strawberry':
            for i, (x, y) in enumerate(((-.07, -.06), (.08, -.02), (-.01, .08))): good('strawberry', .2, x, y, .03, i * 120)
        else: good(g, GS[g], 0, 0, .015)
    else:
        box(0, 0, 0, .4, .4, .035, WOODD, .008)
        for sx, sy, cx, cy in ((.42, .035, 0, -.195), (.42, .035, 0, .195), (.035, .42, -.195, 0), (.035, .42, .195, 0)): box(cx, cy, 0, sx, sy, .07, WOODP, .008)
        if g == 'milk':
            for x, y in ((-.08, -.08), (.09, -.07), (-.08, .09), (.09, .09)): good('milk', .21, x, y, .03)
        elif g == 'honey':
            for x, y in ((-.08, .0), (.09, .02)): good('honey', .2, x, y, .03)
        else: good(g, GS[g], 0, 0, .03)
for g in GS: S['i_' + g] = ('items', (lambda g=g: item(g)), dict(shadow=False))
def coin(n=1):
    for i in range(n): lathe([(0, 0), (.13, 0), (.14, .012), (.14, .032), (.13, .044), (.105, .044), (.095, .036), (0, .036)], Gold(), n=18)
S['coin'] = ('items', coin, dict(shadow=False)); S['coin_s'] = ('items', coin, {})
@sprite('items')
def sack_():
    with at(s=KS): sack(0, 0, s=1.2)

@sprite('items', shadow=False)
def i_tray():
    lathe([(.16, 0), (.2, .025), (.21, .05), (.185, .05), (.16, .02)], Mt('#d19a4a', noise=.12, nscale=50, var=.05), n=14); torus(.2, .016, Mt('#a8702c'), z=.05, n=14, k=6)
@sprite('items', shadow=False)
def u_boot():
    b = G('#c9432f', rough=.45)
    with tf(rz=20, s=1.5): rbox(.06, 0, 0, .34, .19, .13, b, r=.06); rbox(-.03, 0, .1, .17, .17, .3, b, r=.05); torus(.09, .03, G('#ffd23f'), z=.4, n=12, k=6); box(.04, 0, -.02, .36, .2, .03, Mt('#4a2b22'), .01)
@sprite('items', shadow=False)
def u_pannier():
    w = Mt('#c98a3c', noise=.12, nscale=40, var=.08); w2 = Mt('#a8702c')
    with tf(s=1.6):
        lathe([(.095, 0), (.13, .06), (.15, .3), (.13, .3), (.12, .22)], w, n=14); torus(.15, .022, w2, z=.3, n=14, k=6); torus(.125, .014, w2, z=.12, n=12, k=5)
        good('carrot', .16, 0, 0, .22); good('tomato', .1, .05, .06, .26)

if __name__ == '__main__':
    for name, (sheet, fn, o) in S.items():
        if not want(name): continue
        reset(sum(map(ord, name))); fn(); shot(sheet, name, **o)
