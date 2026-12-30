"""Sproutabout: giant things beside the path, for the five worlds (vegetable beds, greenhouse, lily pond, hedge maze, rooftop).
The Sprout is tiny (its pot is 0.66 m wide), so everything here is 2 to 11 m tall: bold outlines, few colours."""
from math import pi, sin, cos, atan2, sqrt
from kit import *
from parts import *
import models_track as mt


def _mound(r, h=.5, seed=0, col='soil'):
    lump(0, 0, h * .25, 1, col, s=(r, r * .9, h), seed=seed, n=9, m=4, jit=.1, flat=.5)
    for i, a in enumerate((.7, 2.9, 4.6)): S(r * .95 * cos(a), r * .85 * sin(a), .1, r * .16, ('soilDark', 'soilLight')[i % 2], s=(1, 1, .7), n=5, m=2)


def _tpot(r, h, inner=True, n=12):
    """A terracotta pot: rim radius r, height h."""
    prof = [(r * .62, 0), (r * .66, h * .04), (r * .88, h * .74), (r, h * .76), (r, h * .97), (r * .95, h), (r * .86, h)]
    cols = ['terraDark', 'terracotta', 'terraDark', 'terracotta', 'terraLight', 'terraLight']
    if inner: prof += [(r * .83, h * .8), (0, h * .8)]; cols += ['terraDark', 'soilDark']
    L(0, 0, 0, prof, cols, n=n)


# ====================================================================== beds
@model('scenery', world='beds')
def sc_cabbage():
    S(0, 0, 1.7, 1.42, ['cabbageDark', 'cabbage', 'cabbage', 'cabbage', 'leafLight', 'leafLight'], s=(1, 1, 1.05), n=10, m=6)
    for i in range(6):
        leaf(0, 0, .12, 3.0, 2.7, 2 * pi * i / 6 + .2, .12, 'cabbageDark', 'leafDark', -1.0, k=5, p=.42, cup=.3, th=.05)
    for i in range(5):
        leaf(0, 0, .2, 2.9, 2.5, 2 * pi * (i + .5) / 5, .7, 'cabbage', 'cabbageDark', -1.15, k=5, p=.42, cup=.3, th=.05)
    for i in range(3):
        leaf(0, 0, 2.5, 1.5, 1.6, 2 * pi * i / 3 + 1, .55, 'leafLight', 'cabbage', .5, k=4, p=.45, cup=-.3, th=.05)


@model('scenery', world='beds')
def sc_carrot():
    _mound(1.1, .55, seed=3)
    L(0, 0, .25, [(.5, 0), (.62, .35), (.6, .62), (.6, .68), (.55, .9), (.36, 1.12), (.12, 1.18), (0, 1.15)],
      ['carrot', 'carrot', 'orange', 'carrot', 'carrot', 'carrot', 'leafDark'], n=10)
    for i, (a, pt, ln) in enumerate(((.2, 1.45, 3.7), (1.4, 1.2, 3.3), (2.6, 1.35, 3.6), (3.7, 1.15, 3.2), (4.9, 1.3, 3.5), (5.6, 1.5, 3.2))):
        c = ('leaf', 'leafDark', 'leafLight')[i % 3]
        leaf(0, 0, 1.35, ln, .95, a, pt, c, 'leafDark' if c != 'leafDark' else 'pine', .45, k=5, p=.55)
        x, y, z = ln * .45 * cos(pt - .1) * cos(a), ln * .45 * cos(pt - .1) * sin(a), 1.35 + ln * .45 * sin(pt - .1)
        for s in (-1, 1): leaf(x, y, z, 1.1, .5, a + s * 1.1, pt - .5, c, 'leafDark', .3, k=3, p=.6)


@model('scenery', world='beds')
def sc_pumpkin():
    L(0, 0, 0, [(0, .05), (1.25, .05), (2.1, .55), (2.42, 1.4), (2.25, 2.25), (1.5, 2.8), (.4, 2.72), (0, 2.62)], [('pumpkin', 'orange')] * 7, n=16, lobe=.045, angle=80)
    tube([(0, 0, 2.6), (.08, 0, 3.1), (.42, 0, 3.5), (.85, .1, 3.52), (1.0, .1, 3.25)], .24, 'olive', n=6, r2=.11)
    L(0, 0, 2.58, [(.55, 0), (.3, .2)], 'olive', n=8, lobe=.2)
    tube([(-1.2, -1.7, .1), (-1.5, -1.9, .6), (-1.5, -2.0, 1.1)], .09, 'stem', n=4, joints=False)
    leaf(-1.5, -2.0, 1.1, 2.0, 1.9, -.9, 1.0, 'leaf', 'leafDark', 1.6, k=5, p=.42)


@model('scenery', world='beds')
def sc_trowel():
    _mound(1.2, .7, seed=5)
    with at(0, 0, 0, ry=.07):
        P([(-.92, 3.3), (-.92, 1.7), (-.55, .75), (0, .3), (.55, .75), (.92, 1.7), (.92, 3.3), (.45, 3.62), (-.45, 3.62)], -.09, .09, 'steel', 'y')
        P([(-.34, 3.45), (-.34, 1.5), (0, .85), (.34, 1.5), (.34, 3.45)], -.13, .13, 'metal', 'y')
        tube([(0, 0, 3.5), (0, .28, 3.95), (0, .28, 4.35)], .17, 'metalDark', n=6)
        L(0, .28, 4.25, [(.2, 0), (.33, .15), (.33, .3), (.4, .5), (.44, 1.7), (.36, 2.4), (.2, 2.7), (0, 2.75)], ['metal', 'metal', 'red', 'red', 'red', 'cherry', 'cherry'], n=10)
        C(0, .28, 6.45, .1, .9, 'woodDark', n=6, axis='y')


@model('scenery', world='beds')
def sc_fence():
    for i in range(6):
        column(-2.5 + i, 0, 0, [(.35, 0), (.35, .25), (.35, 2.85), (.3, 3.2), (.19, 3.47), (.05, 3.6)], ['cream', 'white', 'white', 'white', 'white'], ch=.07, asp=.5)
    for z in (1.0, 2.45): beam((-3, .17, z), (3, .17, z), .3, .14, 'cream', ch=.04)


@model('scenery', world='beds')
def sc_boot():
    S(0, -.25, .2, 1, 'dark', s=(1.5, 2.45, .2), n=12, m=3)                          # sole
    S(0, 1.25, .3, 1, 'dark', s=(1.3, 1.15, .3), n=10, m=3)                          # heel
    S(0, -.55, .98, 1, 'sun', s=(1.42, 2.05, .84), n=12, m=6)                        # foot
    L(0, .95, .3, [(1.3, 0), (1.32, .6), (1.22, 1.8), (1.3, 4.2), (1.42, 5.6), (1.48, 5.7), (1.52, 6.2), (1.4, 6.2), (1.32, 5.8), (0, 5.6)],
      ['sun', 'sun', 'sun', 'sun', 'goldDark', 'butter', 'butter', 'goldDark', 'woodDark'], n=12)
    S(0, -1.3, 1.5, .5, 'butter', s=(1.6, 1, .35), n=6, m=3)                         # shine on the toe
    T(0, .95, 1.2, 1.27, .08, 'goldDark', n=12, m=3)


# ====================================================================== greenhouse
@model('scenery', world='glass')
def sc_potstack():
    for i in range(4):
        with at(.16 * i * i * .5, 0, 1.22 * i, ry=.05 * i):
            _tpot(1.95 - .1 * i, 2.75 - .1 * i, inner=(i == 3))


@model('scenery', world='glass')
def sc_tray():
    column(0, 0, 0, [(3.05, 0), (3.25, .95), (3.25, 1.1), (3.05, 1.1), (3.0, .92), (2.9, .92)], ['slate', 'slateDark', 'slateDark', 'soilDark', 'soil'], ch=.3, asp=4 / 6.5)
    for i in range(4):
        for j in range(3):
            x = -2.2 + i * 1.47; y = -1.15 + j * 1.15; a = (i * 3 + j * 5) * .9
            S(x, y, .92, .42, 'soilLight' if (i + j) % 2 else 'soilDark', s=(1, 1, .25), n=6, m=2)
            R((x, y, .9), (x, y, 1.45), .07, 'lime', n=4)
            for s in (0, 1): leaf(x, y, 1.42, .6, .45, a + s * pi, .5, 'leafLight' if (i + j) % 3 else 'leaf', 'leaf', .7, k=3, p=.5)


@model('scenery', world='glass')
def sc_tomato():
    with at(0, 0, 0): _tpot(1.3, 1.5)
    R((.15, .1, 1.1), (.15, .1, 9.0), .1, 'woodPale', n=5, r2=.08)
    pts = [(.4 * sin(i * 1.3), .35 * cos(i * 1.3) - .1, 1.2 + i * .98) for i in range(8)]
    tube(pts, .15, 'stem', n=5, r2=.08, joints=False)
    for i in range(1, 8):
        x, y, z = pts[i]; a = i * 2.4 + .5
        leaf(x, y, z, 1.75 - i * .08, 1.2 - i * .05, a, .5, 'leaf' if i % 2 else 'leafDark', 'pine', 1.0, k=4, p=.6)
    for i, (z, a, c, r) in enumerate(((2.6, -1.2, 'tomato', .52), (3.5, -2.4, 'tomato', .5), (4.6, -.5, 'tomato', .46), (5.5, -2.0, 'lime', .42), (6.5, -1.0, 'leafLight', .36), (3.0, .6, 'red', .48))):
        x = .95 * cos(a); y = .95 * sin(a)
        R((.2 * cos(a), .2 * sin(a), z + .7), (x, y, z + r * .8), .05, 'stem', n=3)
        S(x, y, z, r, c, s=(1.08, 1.08, .92), n=8, m=5)
        L(x, y, z + r * .86, [(r * .5, -.04), (0, .08)], 'leafDark', n=10, lobe=.4)
    for z in (4.2, 7.2): T(.15, .05, z, .32, .05, 'cream', n=7, m=3)


@model('scenery', world='glass')
def sc_cactus():
    _tpot(1.55, 1.8)
    L(0, 0, 1.5, [(0, 0), (.9, .1), (1.4, .8), (1.5, 1.6), (1.35, 2.4), (.85, 3.0), (.3, 3.2), (0, 3.2)], [('pine', 'leafDark')] * 7, n=16, lobe=.06, angle=80)
    for i in range(8):
        a = 2 * pi * i / 8
        for r, z in ((1.42, .85), (1.56, 1.7), (1.36, 2.5)):
            S(r * cos(a), r * sin(a), 1.5 + z, .08, 'cream', n=4, m=2)
    flower(.1, -.1, 4.75, .62, -pi / 2, .3, 6, 'pink', 'white', 'sun', hi=True)
    S(.1, -.1, 4.68, .2, 'leafDark', n=5, m=2)


@model('scenery', world='glass')
def sc_rib():
    for s in (-1, 1):
        column(s * 9, 0, 0, [(.34, 0), (.34, .5), (.24, .6), (.24, 7.1)], ['stoneDark', 'white', 'white'], ch=.07, asp=1)
        beam((s * 9, 0, 6.95), (0, 0, 10.85), .34, .44, 'white', ch=.07)
        for x in (3.0, 6.0): beam((s * x, 0, 7.0), (s * x, 0, 10.85 - x * 3.9 / 9), .12, .2, 'cream', ch=.03)
    beam((-9, 0, 7.0), (9, 0, 7.0), .26, .36, 'white', ch=.06)
    beam((0, 0, 7.0), (0, 0, 10.9), .14, .22, 'cream', ch=.03)
    S(0, 0, 11.0, .3, 'white', s=(1, .9, .8), n=6, m=3)
    zr = lambda x: 10.85 - abs(x) * 3.9 / 9                                         # pale panes in some of the bays
    for x0, x1 in ((-6, -3), (-3, 0), (3, 6), (6, 8.7)):
        P([(x0 + .1, 7.15), (x1 - .1, 7.15), (x1 - .1, zr(x1 - .1) - .25), (x0 + .1, zr(x0 + .1) - .25)], -.025, .025, 'glass', 'y')


# ====================================================================== pond
@model('scenery', world='pond')
def sc_reeds():
    lump(0, 0, .1, 1, 'moss', s=(.9, .75, .4), seed=2, n=9, m=4, flat=.4)
    for i, (x, y, h, tl) in enumerate(((0, 0, 7.0, .03), (-.5, .2, 5.9, -.08), (.5, -.15, 6.3, .09), (-.15, -.35, 5.0, -.02), (.25, .35, 5.5, .05))):
        with at(x, y, 0, ry=tl):
            R((0, 0, 0), (0, 0, h - 1.5), .07, 'olive', n=4)
            L(0, 0, h - 1.55, [(.08, 0), (.24, .12), (.25, 1.05), (.1, 1.2), (.04, 1.22), (.03, 1.55)], ['choc', 'choc', 'choc', 'olive', 'olive'], n=7)
    for i, (a, ln, pt) in enumerate(((.3, 5.6, 1.5), (1.5, 4.4, 1.4), (2.7, 5.2, 1.48), (3.6, 4.0, 1.36), (4.7, 5.8, 1.5), (5.6, 3.4, 1.3))):
        leaf(.2 * cos(a), .2 * sin(a), .1, ln, .5, a, pt, 'leaf' if i % 2 else 'moss', 'leafDark', .45, k=5, p=.5)


@model('scenery', world='pond')
def sc_rock():
    lump(-.75, 0, .95, 1, 'stone', s=(1.5, 1.3, 1.5), seed=41, n=10, m=6, jit=.13, flat=.62)
    lump(1.25, -.2, .55, 1, 'stoneDark', s=(1.0, .95, 1.05), seed=42, n=9, m=5, jit=.13, flat=.5)
    lump(-.8, .05, 2.02, 1, 'moss', s=(.95, .85, .55), seed=43, n=9, m=4, jit=.06)
    lump(1.28, -.15, 1.32, 1, 'moss', s=(.6, .58, .36), seed=44, n=8, m=4, jit=.06)
    S(-1.9, -.8, .15, .3, 'stoneDark', s=(1, 1, .6), n=6, m=3)
    for a, ln in ((.2, .9), (2.6, .8)): leaf(.35, -.9, .0, ln, .3, a, 1.2, 'leaf', 'leafDark', .7, k=3)


@model('scenery', world='pond')
def sc_frog():
    S(0, .1, 1.15, 1, 'leaf', s=(1.5, 1.45, 1.15), n=12, m=7)
    belly(0, -1.33, 1.0, .8, 'leafLight', sag=.14)
    S(0, -.25, 2.0, 1, 'leaf', s=(1.3, 1.1, .75), n=12, m=6)                        # head
    for s in (-1, 1):
        S(s * .7, -.45, 2.6, .5, 'leaf', n=8, m=5)
        S(s * 1.25, .55, .6, 1, 'leafDark', s=(.62, 1.1, .7), n=8, m=5)             # haunch
        S(s * 1.5, -.35, .14, 1, 'leafDark', s=(.42, .95, .15), n=7, m=3)
        tube([(s * .85, -.9, 1.1), (s * .95, -1.3, .35)], .22, 'leaf', n=6, r2=.18, joints=False)
        S(s * .98, -1.5, .13, 1, 'leaf', s=(.42, .55, .14), n=7, m=3)
        S(s * 1.0, -.95, 1.95, .16, 'pink', s=(1, .4, .7), n=6, m=3)
    eyes(.7, -.72, 2.68, .38, look=(0, -.05))
    smile(0, -1.38, 1.98, 1.5, .22, r=.055, curve=.42, k=6)
    for x, y, z, r in ((-.6, 1.0, 1.95, .26), (.5, 1.2, 1.7, .3), (.1, .7, 2.2, .2), (-1.1, .4, 1.6, .2)): S(x, y, z, r, 'leafDark', s=(1, 1, .5), n=6, m=2)


@model('scenery', world='pond')
def sc_duck():
    S(0, .35, 1.2, 1, 'beeY', s=(1.6, 2.0, 1.2), n=12, m=7)
    with at(0, 1.9, 1.5, rx=-.9): L(0, 0, 0, [(.75, 0), (.4, .7), (0, 1.0)], 'beeY', n=8)      # tail
    S(0, -.85, 2.9, 1.08, 'beeY', n=12, m=7)
    with at(0, -1.75, 2.72, rx=pi / 2):
        with sq(1, .5, 1): L(0, 0, 0, [(.52, -.15), (.56, .2), (.5, .5), (.3, .62), (0, .65)], 'orange', n=8, angle=80)
    eyes(.48, -1.68, 3.12, .2, pr=.8, glint=True)
    for s in (-1, 1):
        with at(s * 1.42, .5, 1.4, rz=s * .15, rx=.25): S(0, 0, 0, 1, 'sun', s=(.38, 1.05, .6), n=8, m=5)
    S(0, -.2, 3.9, .22, 'beeY', s=(1, 1.6, .8), n=5, m=3)


@model('scenery', world='pond')
def sc_lilybig():
    with at(0, 0, 0, sc=1.7): mt.lilypad()
    with at(.25, .1, 0, sc=3.0): mt.lily()


# ====================================================================== hedge maze
@model('scenery', world='hedge')
def sc_ball():
    column(0, 0, 0, [(1.3, 0), (1.5, 1.6), (1.6, 1.66), (1.6, 1.95), (1.4, 1.95), (1.4, 1.8)], ['white', 'cream', 'white', 'white', 'soilDark'], ch=.14)
    R((0, 0, 1.7), (0, 0, 6.0), .22, 'wood', n=6, r2=.17)
    lump(0, 0, 3.7, 1.55, 'leafDark', seed=51, n=11, m=6, jit=.05)
    lump(0, 0, 6.25, 1.2, 'leafDark', seed=52, n=10, m=6, jit=.05)
    for i, (a, tl, top) in enumerate(((.4, .7, 0), (2.2, 1.1, 0), (4.0, .6, 0), (5.3, 1.3, 0), (1.0, .8, 1), (3.4, 1.0, 1), (5.0, .5, 1))):
        c, r = ((0, 0, 6.25), 1.2) if top else ((0, 0, 3.7), 1.55)
        lump(*on_ball(c, (r, r, r), a, tl, .86), r * .36, 'leaf' if i % 2 else 'leafLight', s=(1, 1, 1), seed=i, n=6, m=3)


@model('scenery', world='hedge')
def sc_spiral():
    L(0, 0, 0, [(.95, 0), (1.3, 1.5), (1.42, 1.55), (1.42, 1.85), (1.25, 1.85), (1.2, 1.65), (0, 1.65)], ['slate', 'slateDark', 'slate', 'slate', 'slateDark', 'soilDark'], n=10)
    L(0, 0, 1.6, [(.25, 0), (.95, .3), (.8, 1.6), (.55, 3.4), (.27, 5.3), (0, 6.5)], 'pine', n=8, angle=80)
    pts = []
    for i in range(27):
        t = i / 26; a = t * 3.25 * 2 * pi
        pts.append(((1.08 - .93 * t) * cos(a), (1.08 - .93 * t) * sin(a), 2.05 + t * 5.75))
    tube(pts, .46, 'leaf', n=5, r2=.14, joints=False)
    S(*pts[0], .46, 'leaf', n=5, m=3)
    S(0, 0, 8.2, .36, 'leafLight', n=6, m=3)


@model('scenery', world='hedge')
def sc_rosearch():
    k = 10; ring = [(5.8 * cos(pi * i / k), 4.3 + 5.5 * sin(pi * i / k)) for i in range(k + 1)]
    for y in (-.6, .6):
        pts = [(5.8, y, 0)] + [(x, y, z) for x, z in ring] + [(-5.8, y, 0)]
        tube(pts, .13, 'white', n=4, joints=False)
    for i in range(0, k + 1, 2): R((ring[i][0], -.6, ring[i][1]), (ring[i][0], .6, ring[i][1]), .09, 'cream', n=4)
    for s in (-1, 1):
        for j in range(3):
            z = .5 + j * 1.3; f = 1 if j % 2 else -1
            R((s * 5.8, -.6 * f, z), (s * 5.8, .6 * f, z + 1.2), .08, 'cream', n=4)
    rnd = random.Random(12)
    spots = [(s * 5.8, .9 + j * 1.25) for s in (-1, 1) for j in range(3)] + [ring[i] for i in range(1, k)]
    for i, (x, z) in enumerate(spots):
        lump(x + rnd.uniform(-.2, .2), rnd.uniform(-.3, .3), z + rnd.uniform(-.2, .2), .78, 'leaf' if i % 2 else 'leafDark', s=(1, 1.1, .8), seed=i, n=6, m=4, jit=.15)
        for j in range(2 if i % 2 else 1):
            a = rnd.uniform(0, 6.28); c = ('rose', 'red', 'pink')[(i + j) % 3]
            px = x + .5 * cos(a); pz = z + .5 * sin(a); py = -.78 if j == 0 else .78
            S(px, py, pz, .32, c, s=(1, .8, 1), n=5, m=3)
            S(px, py - .19 * (1 if py < 0 else -1), pz, .13, 'butter', n=4, m=2)


@model('scenery', world='hedge')
def sc_birdbath():
    L(0, 0, 0, [(1.3, 0), (1.3, .28), (.95, .5), (.5, .95), (.42, 2.7), (.7, 3.15), (1.85, 3.6), (2.0, 3.72), (2.0, 3.95), (1.82, 3.95), (1.7, 3.78), (0, 3.78)],
      ['stoneDark', 'stone', 'stone', 'stone', 'stoneDark', 'stone', 'stoneDark', 'stone', 'stone', 'stoneDark', 'water'], n=12)
    T(0, 0, 1.2, .5, .1, 'stoneDark', n=10, m=3)
    with at(1.25, -1.35, 3.95, rz=.75):                                              # the bird on the rim
        S(0, 0, .42, .42, 'sea', s=(1, 1.25, 1), n=8, m=5)
        S(0, -.38, .85, .32, 'sea', n=8, m=5)
        S(0, -.3, .36, .3, 'sky', s=(1, 1, 1), n=6, m=3)
        with at(0, -.66, .84, rx=pi / 2): L(0, 0, 0, [(.1, 0), (0, .24)], 'beak', n=5)
        for s in (-1, 1):
            S(s * .2, -.6, .93, .06, 'pupil', n=5, m=3)
            S(s * .38, .1, .46, .3, 'navy', s=(.4, 1.3, .8), n=6, m=3)
        leaf(0, .4, .45, .7, .3, pi / 2, .5, 'navy', 'sea', -.2, k=3)


@model('scenery', world='hedge')
def sc_gnome():
    L(0, 0, 0, [(1.15, 0), (1.3, .5), (1.15, 1.5), (1.05, 1.62), (1.05, 1.85), (.95, 2.0), (.8, 2.8), (.5, 3.1)],
      ['tealDark', 'teal', 'teal', 'choc', 'teal', 'teal', 'teal'], n=12)
    column(0, -1.07, 1.58, [(.2, 0), (.2, .32)], 'gold', ch=.05, asp=.3)
    for s in (-1, 1):
        S(s * .55, -1.0, .2, .5, 'choc', s=(1, 1.5, .55), n=8, m=4)                 # boots
        tube([(s * .85, -.1, 2.6), (s * 1.3, -.4, 2.0), (s * 1.25, -.85, 2.3)], .27, 'teal', n=6, r2=.22)
        S(s * 1.25, -.93, 2.35, .26, 'peach', n=7, m=4)
    S(0, -.1, 3.35, .88, 'peach', n=10, m=6)
    S(0, -.62, 2.75, 1, 'white', s=(.86, .5, 1.05), n=10, m=6)                      # beard
    S(0, -.75, 1.95, .4, 'white', s=(1, .6, 1.2), n=6, m=3)
    for s in (-1, 1):
        S(s * .34, -.82, 3.22, .3, 'white', s=(1.25, .55, .6), n=6, m=3)            # moustache
        S(s * .32, -.9, 3.6, .075, 'pupil', s=(1, 1, 1.3), n=5, m=3)
        S(s * .56, -.76, 3.38, .14, 'pink', s=(1, .4, .7), n=5, m=3)
        with at(s * .32, -.86, 3.8, ry=s * .25): S(0, 0, 0, .2, 'white', s=(1, .4, .32), n=5, m=3)
    S(0, -1.0, 3.38, .2, 'coral', n=7, m=4)
    with at(0, .02, 3.72, rx=.1, ry=-.06):
        L(0, 0, 0, [(1.08, 0), (1.0, .22), (.72, 1.1), (.4, 2.0), (.14, 2.6), (0, 2.78)], ['cherry', 'red', 'red', 'red', 'red'], n=12)
        T(0, 0, .06, 1.05, .1, 'cherry', n=12, m=4)
    R((1.3, -.95, .05), (1.2, -.95, 4.2), .07, 'woodPale', n=5)                     # the tiny rake
    beam((.85, -.95, 4.2), (1.55, -.95, 4.2), .12, .12, 'woodDark', ch=.03)
    for i in range(4): R((.92 + i * .19, -.95, 4.2), (.92 + i * .19, -1.0, 3.85), .035, 'metalDark', n=3)


@model('scenery', world='hedge')
def sc_hedgewall():
    with at(0, 0, 0, rz=pi / 2):                                                     # hedge_block runs along y: turn it to run along x
        hedge_block([(-1.45, 0), (-1.5, 1.5), (-1.5, 2.9), (-1.2, 3.5), (0, 3.62), (1.2, 3.5), (1.5, 2.9), (1.5, 1.5), (1.45, 0)],
                    -4, 4, 8, ['leafDark'], jit=.12, seed=9, w=(1,))
    for i in range(4):
        lump(-3 + 2 * i, 0, 3.45, 1, 'leafDark' if i % 2 else 'pine', s=(1.02, 1.42, 1.0), seed=70 + i, n=10, m=5, jit=.06)
    rnd = random.Random(9)
    for i in range(10):
        x = -3.5 + 7.0 * ((i * 3) % 10) / 9; s = -1 if i % 3 else 1
        lump(x, s * 1.45, rnd.uniform(.5, 2.9), rnd.uniform(.45, .7), 'leaf' if i % 2 else 'leafLight', s=(1.2, .35, 1), seed=i, n=6, m=3, jit=.15)


# ====================================================================== rooftop
@model('scenery', world='roof')
def sc_chimney():
    prof = [(1.5, 0)]; cols = []
    for i in range(6):
        z = (i + 1) * 1.05
        c = 'brick' if i % 2 == 0 else 'brickDark'
        prof += [(1.5, z - .07), (1.43, z), (1.5, z + .07)]; cols += [c, c, 'brickDark' if i % 2 == 0 else 'brick']
    prof = prof[:-1] + [(1.7, 6.4), (1.7, 6.85), (1.5, 6.95)]; cols = cols[:-1] + ['stone', 'stone', 'stoneDark']
    column(0, 0, 0, prof, cols, ch=.14, asp=.72)
    for s in (-1, 1):
        L(s * .75, 0, 6.9, [(.6, 0), (.52, .25), (.46, 1.2), (.56, 1.28), (.56, 1.55), (.42, 1.55), (.4, 1.3), (0, 1.3)],
          ['terraDark', 'terracotta', 'terraDark', 'terraLight', 'terraLight', 'terraDark', 'dark'], n=10)


@model('scenery', world='roof')
def sc_lantern():
    L(.75, 0, 0, [(.34, 0), (.3, .16), (.12, .28), (.1, .5)], 'dark', n=8)
    tube([(.75, 0, .4), (.75, 0, 4.9), (.62, 0, 5.75), (.25, 0, 6.3), (-.2, 0, 6.38), (-.42, 0, 6.15)], .09, 'dark', n=5, r2=.06)
    R((-.42, 0, 6.15), (-.42, 0, 5.55), .025, 'dark', n=3)
    L(-.42, 0, 3.85, [(0, -.5), (.05, -.5), (.06, -.05), (.3, 0), (.34, .12), (.58, .4), (.7, .9), (.58, 1.4), (.34, 1.68), (.3, 1.8), (0, 1.8)],
      ['coral', 'coral', 'coral', 'coral', ('glow', 'butter'), ('glow', 'butter'), ('glow', 'butter'), ('glow', 'butter'), 'coral', 'coral'], n=12)
    S(-.42, 0, 3.3, .1, 'coral', n=5, m=3)


@model('scenery', world='roof')
def sc_planter():
    column(0, 0, 0, [(3.42, 0), (3.5, .08), (3.5, .5), (3.44, .55), (3.5, .6), (3.5, 1.2), (3.58, 1.24), (3.58, 1.42), (3.3, 1.42), (3.28, 1.3)],
           ['woodDark', 'wood', 'wood', 'woodPale', 'woodPale', 'woodDark', 'woodDark', 'woodDark', 'soilDark'], ch=.1, asp=2.6 / 7)
    rnd = random.Random(4)
    for i in range(6): lump(-2.75 + i * 1.1, rnd.uniform(-.2, .2), 1.5, .75, 'pine' if i % 2 else 'olive', s=(1, 1.1, .7), seed=60 + i, n=7, m=4, jit=.14)
    for i in range(13):
        x = -3.0 + 6.0 * i / 12 + rnd.uniform(-.1, .1); y = (-.6, .1, .7)[i % 3]; h = rnd.uniform(.55, 1.0); tl = rnd.uniform(-.14, .14)
        with at(x, y, 1.7, ry=tl):
            R((0, 0, 0), (0, 0, h), .04, 'olive', n=3)
            L(0, 0, h - .05, [(.05, 0), (.17, .14), (.18, .5), (.1, .82), (0, .95)], ['plum', 'lilac', 'lilac', 'violet'] if i % 2 else ['violet', 'plum', 'lilac', 'lilac'], n=4)


@model('scenery', world='roof')
def sc_tank():
    for sx in (-1, 1):
        for sy in (-1, 1): column(sx * 1.25, sy * 1.25, 0, [(.2, 0), (.2, 2.2)], 'woodDark', ch=.05)
        beam((sx * 1.25, -1.25, .9), (sx * 1.25, 1.25, 1.7), .14, .14, 'woodDark', ch=.03)
    beam((-1.25, -1.25, 1.7), (1.25, -1.25, .9), .14, .14, 'woodDark', ch=.03)
    L(0, 0, 2.1, [(1.9, 0), (1.9, .2), (1.72, .2), (1.92, 1.3), (1.96, 2.1), (1.92, 2.9), (1.74, 3.7), (1.84, 3.72), (1.84, 3.85), (.2, 4.35), (0, 4.4)],
      ['woodDark', 'woodDark', ('wood', 'woodPale'), ('wood', 'woodPale'), ('wood', 'woodPale'), ('wood', 'woodPale'), 'woodDark', 'woodDark', 'slate', 'slateDark'], n=14)
    for z, r in ((2.75, 1.84), (4.2, 1.97), (5.5, 1.82)): T(0, 0, z, r, .08, 'metalDark', n=14, m=3)
    C(0, -1.95, 2.85, .12, .5, 'gold', n=6, axis='y')
    R((0, -2.15, 2.85), (0, -2.15, 2.6), .09, 'gold', n=5)
    beam((-.22, -2.15, 3.05), (.22, -2.15, 3.05), .09, .09, 'red', ch=.02)


@model('scenery', world='roof')
def sc_bulbs():
    for s in (-1, 1):
        L(s * 4.5, 0, 0, [(.3, 0), (.26, .2), (.12, .32), (.09, 5.8), (.14, 5.84), (.14, 5.95), (0, 6.0)], 'dark', n=6)
    k = 10; pts = [(-4.5 + 9 * i / k, 0, 5.8 - 1.5 * (1 - (2 * i / k - 1) ** 2)) for i in range(k + 1)]
    for a, b in zip(pts, pts[1:]): R(a, b, .03, 'dark', n=3)
    cols = ('glow', 'coral', 'sky')
    for i in range(1, k):
        x, y, z = pts[i]
        S(x, y, z - .12, .07, 'dark', s=(1, 1, 1.3), n=4, m=2)
        S(x, y, z - .38, .24, cols[i % 3], s=(1, 1, 1.15), n=7, m=4)


@model('scenery', world='roof')
def sc_skylight():
    column(0, 0, 0, [(2.5, 0), (2.5, .45), (2.38, .55)], ['stoneDark', 'stone'], ch=.12, asp=.8)
    P([(-2.3, .5), (2.3, .5), (0, 2.1)], -1.85, 1.85, 'glow', 'y', cap='butter')
    for y in (-1.85, -.62, .62, 1.85):
        for s in (-1, 1): beam((s * 2.35, y, .5), (0, y, 2.14), .12, .16 if abs(y) > 1 else .1, 'slateDark', ch=.03)
    beam((0, -1.95, 2.15), (0, 1.95, 2.15), .16, .16, 'slateDark', ch=.04)
    for s in (-1, 1): beam((s * 2.35, -1.9, .52), (s * 2.35, 1.9, .52), .14, .14, 'slateDark', ch=.03)


# ====================================================================== small dressing for every world (instanced by the hundred)
def _tuft(n, h, w, seed, cols=('leaf', 'leafDark', 'leafLight')):
    rnd = random.Random(seed)
    for i in range(n):
        a = 2 * pi * i / n + rnd.uniform(-.3, .3)
        leaf(.03 * cos(a), .03 * sin(a), 0, h * rnd.uniform(.7, 1.05), w, a, rnd.uniform(1.15, 1.45), cols[i % len(cols)], 'leafDark', rnd.uniform(.5, 1.0), k=3, p=.6, q=1.0)


@model('scenery', world='all')
def grass_a(): _tuft(5, .52, .085, 1)


@model('scenery', world='all')
def grass_b(): _tuft(7, .85, .1, 2)


@model('scenery', world='all')
def daisy():
    tube([(0, 0, 0), (.02, 0, .25), (0, -.01, .46)], .018, 'stem', n=3)
    flower(0, -.015, .47, .13, -pi / 2, .35, 7, 'white', None, 'sun')
    leaf(0, 0, .02, .22, .08, 2.2, .7, 'leaf', 'leafDark', .9, k=3)
    leaf(0, 0, .02, .18, .07, 5.0, .8, 'leaf', 'leafDark', .9, k=3)


@model('scenery', world='all')
def tulip():
    tube([(0, 0, 0), (.015, 0, .3), (0, 0, .5)], .02, 'stem', n=3)
    for i in range(4): leaf(0, 0, .49, .2, .15, 2 * pi * i / 4 + .4, 1.0, 'coral', 'red', -.5, k=3, p=.6, cup=.5, th=.14)
    S(0, 0, .56, .05, 'peach', s=(1, 1, 1.5), n=4, m=2)
    leaf(0, 0, .02, .4, .1, .6, 1.25, 'leaf', 'leafDark', .5, k=3)
    leaf(0, 0, .02, .34, .1, 3.6, 1.2, 'leafDark', 'pine', .6, k=3)


@model('scenery', world='all')
def clover():
    for i, (x, y, a) in enumerate(((0, 0, 0), (.16, .08, 1), (-.13, .11, 2), (-.05, -.16, 3), (.14, -.12, 4))):
        for j in range(3):
            b = a + 2 * pi * j / 3
            S(x + .055 * cos(b), y + .055 * sin(b), .05 + .012 * (i % 2), .055, 'leaf' if i % 2 else 'leafDark', s=(1, 1, .3), n=5, m=2)
    S(.02, .03, .1, .035, 'white', n=4, m=2)


@model('scenery', world='all')
def pebble():
    lump(0, 0, .07, 1, 'stone', s=(.2, .15, .1), seed=81, n=7, m=4, jit=.12)
    lump(.17, -.08, .04, 1, 'stoneDark', s=(.1, .09, .06), seed=82, n=6, m=3, jit=.12)


@model('scenery', world='all')
def mushroom():
    L(0, 0, 0, [(.1, 0), (.085, .08), (.07, .32), (.1, .36)], ['cream', 'cream', 'paper'], n=8)
    L(0, 0, .34, [(.1, 0), (.3, .02), (.28, .12), (.17, .22), (0, .26)], ['paper', 'red', 'red', 'red'], n=9, angle=62)
    for a, tl in ((.5, .35), (2.4, .7), (4.2, .5), (5.4, 1.0), (1.4, 1.05)):
        S(*on_ball((0, 0, .36), (.28, .28, .24), a, tl, .98), .04, 'white', s=(1, 1, 1), n=4, m=2)


@model('scenery', world='all')
def reed_small():
    for x, y, h, tl in ((0, 0, .9, .04), (-.08, .05, .7, -.1), (.07, -.04, .62, .12)):
        with at(x, y, 0, ry=tl):
            R((0, 0, 0), (0, 0, h - .2), .012, 'olive', n=3)
            L(0, 0, h - .22, [(.012, 0), (.035, .03), (.035, .17), (.008, .22)], 'choc', n=5)
    leaf(0, 0, 0, .7, .06, 1.0, 1.35, 'leaf', 'leafDark', .5, k=3, p=.5)
    leaf(0, 0, 0, .55, .06, 4.0, 1.3, 'moss', 'leafDark', .6, k=3, p=.5)


@model('scenery', world='all')
def fern():
    for i in range(5):
        a = 2 * pi * i / 5 + .3
        leaf(0, 0, 0, 1.5 - .15 * (i % 2), .32, a, 1.5, 'leaf' if i % 2 else 'leafDark', 'pine', 1.9, k=6, p=.8, q=.8)


@model('scenery', keep=True, ground=False, world='all')
def cloud():
    for i, (x, y, z, r, sx) in enumerate(((0, 0, .1, 1.45, 1.5), (-2.3, .1, -.3, 1.0, 1.5), (2.2, -.1, -.25, 1.1, 1.5), (-1.0, -.3, .45, 1.0, 1.2), (1.1, .3, .5, .95, 1.2))):
        lump(x, y, z, r, 'white', s=(sx, 1.0, 1), seed=90 + i, n=8, m=5, jit=.07, flat=.55)
    lump(0, 0, -.62, 1, 'cloudShade', s=(3.0, .9, .55), seed=96, n=8, m=4, jit=.05)
