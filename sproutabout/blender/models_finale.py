"""Sproutabout: the end of a level (the garden gate, the trellis and vine, the seed sack, the seed that is thrown, the crown)."""
from math import pi, sin, cos, atan2, sqrt
from kit import *
from parts import *


def _arc(a, b, k, z0=4.25):
    return [(a * cos(pi * i / k), 0, z0 + b * sin(pi * i / k)) for i in range(k + 1)]


@model('finale')
def endgate_frame():
    for s in (-1, 1):
        x = s * 3.9
        prof = [(.55, 0), (.55, .3), (.52, .34)]; cols = ['stoneDark', 'stoneDark']
        for i in range(6):
            c = 'brick' if i % 2 == 0 else 'brickDark'
            prof += [(.52, .34 + (i + 1) * .61 - .05), (.485, .34 + (i + 1) * .61), (.52, .34 + (i + 1) * .61 + .05)]
            cols += [c, c, 'brickDark' if i % 2 == 0 else 'brick']
        prof = prof[:-1] + [(.65, 4.02), (.65, 4.2), (.55, 4.27)]; cols = cols[:-1] + ['stone', 'stone', 'stone']
        column(x, 0, 0, prof, cols, ch=.09)
        L(x, 0, 4.26, [(.3, 0), (.2, .1), (.2, .16)], 'stoneDark', n=8)
        S(x, 0, 4.7, .32, 'stone', n=8, m=5)
    outer = _arc(3.9, 1.35, 12); inner = _arc(3.45, .9, 12)
    tube(outer, .085, 'dark', n=4, joints=False)
    tube(inner, .06, 'dark', n=4, joints=False)
    for i in range(2, 12, 2): R(inner[i], outer[i], .045, 'dark', n=4, angle=100)
    S(0, 0, 5.72, .17, 'dark', n=7, m=4)
    L(0, 0, 5.85, [(.09, 0), (0, .3)], 'dark', n=5)
    rnd = random.Random(8)
    for i in range(1, 12):                                                   # the climbing vine
        x, _, z = outer[i]
        if i < 11: R((x, -.09, z + .02), (outer[i + 1][0], -.09, outer[i + 1][2] + .02), .04, 'stem', n=3, angle=130)
        leaf(x, -.1 if i % 2 else .08, z + .05, .68, .46, rnd.uniform(0, 6.28), rnd.uniform(.2, .7), 'leaf' if i % 2 else 'leafDark', 'pine', .8)
    for i in (1, 3, 5, 7, 9, 11):
        x, _, z = outer[i]
        flower(x + rnd.uniform(-.1, .1), -.16, z + rnd.uniform(-.05, .15), .32, -pi / 2, 1.25, 5, 'rose', None, 'butter', spin=i)


def _ztop(x): return 3.2 + .6 * sin(x / 3.3 * pi / 2)


@model('finale', keep=True, ground=True)
def endgate_door():
    w = 3.3 / 8
    for i in range(8):
        x0 = i * w + .012; x1 = (i + 1) * w - .012; xm = (x0 + x1) / 2; zt = _ztop(xm)
        with at(xm, 0, .06):
            column(0, 0, 0, [((x1 - x0) / 2, 0), ((x1 - x0) / 2, zt - .1), ((x1 - x0) / 2 - .05, zt - .06)], 'wood' if i % 2 == 0 else 'woodPale', ch=.035, asp=.1 / (x1 - x0))
    for z in (.62, 2.62): beam((.03, 0, z), (3.27, 0, z), .24, .17, 'woodDark', ch=.03)
    P([(.15, .74), (.47, .74), (3.15, 2.5), (2.83, 2.5)], -.08, .08, 'woodDark', 'y')
    for z in (.56, 2.56):
        beam((.0, 0, z + .06), (1.0, 0, z + .06), .12, .2, 'dark', ch=.02)
        C(1.0, 0, z + .06, .1, .2, 'dark', n=8, axis='y')
    for s in (-1, 1):
        T(2.92, s * .115, 1.56, .14, .03, 'dark', n=10, m=4, axis='y')
        S(2.92, s * .09, 1.7, .06, 'dark', n=6, m=3)


@model('finale', keep=True)
def trellis():
    for s in (-1, 1): B(s * 1.15, 0, 0, .1, .1, 1.0, 'woodDark', bev=.02)
    for k in range(6):
        c = -.75 + .5 * k
        x0 = max(-1.1, -c); x1 = min(1.1, 1 - c)
        R((x0, -.018, x0 + c), (x1, -.018, x1 + c), .03, 'woodPale', n=4)
        R((-x0, .018, x0 + c), (-x1, .018, x1 + c), .03, 'wood', n=4)
    B(0, 0, .88, 2.4, .12, .12, 'wood', bev=.03)


@model('finale', keep=True)
def vine():
    pts = [(.13 * sin(2 * pi * i / 8), -.02, i / 8) for i in range(9)]
    tube(pts, .036, 'stem', n=5, joints=False)
    for i, (z, s) in enumerate(((.1, 1), (.3, -1), (.5, 1), (.68, -1), (.88, 1))):
        x = .13 * sin(2 * pi * z)
        leaf(x, -.03, z, .34, .22, (0 if s > 0 else pi) - s * .5, .45, 'leaf' if i % 2 else 'leafLight', 'leafDark', .9)
    R((.13 * sin(2 * pi * .4), -.02, .4), (-.05, -.16, .46), .02, 'stem', n=4)
    flower(-.05, -.17, .46, .12, -pi / 2, 1.2, 5, 'bloom', None, 'sun')


@model('finale')
def sack():
    with sq(1, .88, 1):
        L(0, 0, 0, [(0, 0), (.42, 0), (.56, .1), (.6, .42), (.54, .82), (.33, 1.07), (.21, 1.14), (.21, 1.19), (.34, 1.33), (.33, 1.4), (.24, 1.36), (0, 1.3)],
          ['woodPale', 'woodPale', 'sand', 'sand', 'sand', 'sand', 'red', 'sand', 'woodPale', 'woodDark', 'woodDark'], n=12, angle=50)
        S(-.36, -.34, .28, .2, 'woodPale', s=(1, .5, .7), n=6, m=3)             # a pale fold low on the side
    T(0, 0, 1.165, .2, .05, 'red', n=10, m=4)
    for s in (-1, 1):
        with at(0, -.24, 1.17, ry=-s * .35): S(s * .17, 0, 0, .14, 'red', s=(1.15, .5, .75), n=7, m=3)
        leaf(0, -.25, 1.15, .32, .13, -pi / 2 + s * .5, -1.0, 'red', 'cherry', .2, k=3, p=.5)
    S(0, -.27, 1.17, .075, 'cherry', n=6, m=3)
    star(0, -.6, -.47, .55, .33)
    for i, (x, y) in enumerate(((-.5, -.55), (-.3, -.68), (.42, -.62), (.6, -.45), (.2, -.7))):
        with at(x, y, .045, rz=i * 1.3): S(0, 0, 0, .065, 'gold' if i % 2 else 'goldDark', s=(1, 1.5, .7), n=6, m=3)


@model('finale', keep=True)
def seedpod():
    S(0, 0, 0, .165, ['choc', 'choc', 'wood', 'choc', 'choc', 'choc'], s=(1, 1, 1.08), n=9, m=6)
    S(-.07, -.1, .06, .05, 'wood', s=(1, .6, 1.3), n=5, m=2)
    for i in range(3): leaf(0, 0, .16, .16, .1, 2 * pi * i / 3 + .4, 1.0, 'leafLight' if i else 'leaf', 'leafDark', .9, k=3)


@model('finale', keep=True)
def crown():
    L(0, 0, 0, [(.27, 0), (.3, .02), (.3, .05), (.285, .07), (.285, .13), (.3, .15), (.3, .17), (.27, .17), (.27, 0)],
      ['goldDark', 'gold', 'goldDark', 'gold', 'goldDark', 'gold', 'gold', 'goldDark'], n=10, cap=False)
    for i in range(5):
        a = 2 * pi * i / 5 - pi / 2; x, y = .285 * cos(a), .285 * sin(a)
        with at(x, y, .16, rz=a): L(0, 0, 0, [(.085, 0), (.03, .15), (0, .2)], 'gold', n=4, angle=30)
        S(x, y, .365, .04, 'cherry' if i % 2 == 0 else 'sea', n=6, m=3)
        b = a + pi / 5
        S(.295 * cos(b), .295 * sin(b), .1, .035, 'sea' if i % 2 == 0 else 'cherry', n=5, m=3)


@model('finale', keep=True, ground=True)
def stake():
    column(0, .03, 0, [(.03, 0), (.03, .62)], 'wood', ch=.01, asp=.8)
    P(rrect(0, .65, .6, .4, .09), -.03, .025, 'paper', 'y', angle=40, cap='cream')
