"""Sproutabout: the Sprout (a flowerpot creature), its seven plant stages, its eyebrows and the ladybird.
The pot's clay uses only pot / potDark / potLight and petals only bloom / bloomDark / bloomLight: the game recolours those."""
from math import pi, sin, cos, atan2
from kit import *
from parts import *


# ====================================================================== the pot
def _wall(z):
    """Radius of the pot's wall at height z."""
    pr = [(.03, .222), (.16, .262), (.3, .287), (.368, .296)]
    for (z0, r0), (z1, r1) in zip(pr, pr[1:]):
        if z <= z1: return r0 + (r1 - r0) * (z - z0) / (z1 - z0)
    return pr[-1][1]


def _plaque(side, col, w, h, out, scales=(1, .55)):
    """A rounded plate that follows the curve of the pot's wall: side -1 = front (-y), +1 = back. Centre z = .21."""
    import kit
    N = 20; vs = []; fs = []
    for sc in scales:
        for i in range(N):
            a = 2 * pi * i / N; ca, sa = cos(a), sin(a)
            u = sc * (abs(ca) ** .62) * (1 if ca >= 0 else -1); v = sc * (abs(sa) ** .62) * (1 if sa >= 0 else -1)   # a rounded-rectangle outline
            z = .21 + v * h / 2; r = _wall(z) + out; th = u * (w / 2) / .272
            vs.append((r * sin(th), side * r * cos(th), z))
    vs.append((0, side * (_wall(.21) + out), .21)); c = len(vs) - 1
    for k in range(len(scales) - 1):
        for i in range(N):
            j = (i + 1) % N; fs.append((k * N + i, k * N + j, (k + 1) * N + j, (k + 1) * N + i))
    o = (len(scales) - 1) * N
    for i in range(N): fs.append((o + i, o + (i + 1) % N, c))
    kit._emit(kit._bm(vs, fs), [col], 180)


@model('sprout', keep=True, ground=True)
def pot():
    L(0, 0, 0, [(.165, 0), (.2, .008), (.222, .03), (.262, .16), (.287, .3), (.296, .368), (.333, .378), (.342, .4), (.342, .455), (.336, .485), (.318, .5), (.29, .5), (.274, .458), (0, .458)],
      ['potDark', 'potDark', 'pot', 'pot', 'pot', 'potDark', 'pot', 'pot', 'potLight', 'potLight', 'potLight', 'potDark', 'soil'], n=16, angle=50)
    for side in (-1, 1):
        _plaque(side, 'potDark', .5, .3, .004, scales=(1, .8))                         # border
        _plaque(side, 'cream', .44, .24, .011)                                         # the number plate
    for i, (a, r, q) in enumerate(((.5, .15, .045), (2.6, .12, .04), (4.4, .17, .035))):      # crumbs of soil
        S(r * cos(a), r * sin(a) + .03, .462, q, 'soilLight' if i != 1 else 'soilDark', s=(1.2, 1, .5), n=5, m=2)
    for s in (-1, 1):
        S(s * .125, -.2, .036, .082, 'potDark', s=(1, 1.25, .5), n=8, m=4)                    # toes
        S(s * .125, .2, .032, .07, 'potDark', s=(1, 1.1, .5), n=7, m=4)                       # heels
        th = s * .62
        with at(.343 * sin(th), -.343 * cos(th), .425, rz=th): S(0, 0, 0, .034, 'pink', s=(1.2, .3, .8), n=6, m=3)   # rosy cheeks
    eyes(.14, -.27, .56, .1, pr=.56, n=12, m=7)
    tube([(.347 * sin(t), -.347 * cos(t), .437 - .02 * (1 - (t / .15) ** 2)) for t in (-.15, -.075, 0, .075, .15)], .0075, 'ink', n=4)   # a tiny smile


@model('sprout', keep=True)
def lids():
    for s in (-1, 1):
        S(s * .14, -.27, .56, .107, 'potLight', s=(1.03, .8, 1.12), n=12, m=7)
        tube([(s * .14 + x, -.27 - .086 * (max(0.0, 1 - (x / .112) ** 2)) ** .5, .548 - .012 * (1 - (x / .09) ** 2)) for x in (-.09, -.045, 0, .045, .09)], .007, 'potDark', n=4)


@model('sprout', keep=True)
def pot_lo():
    L(0, 0, 0, [(.2, 0), (.295, .37), (.34, .39), (.335, .5), (.275, .47), (0, .47)], ['pot', 'potDark', 'potLight', 'potDark', 'soil'], n=8, angle=38)
    for s in (-1, 1):
        S(s * .14, -.27, .56, .1, 'eye', s=(1, .72, 1.1), n=5, m=3)
        S(s * .14, -.325, .56, .055, 'pupil', s=(1, .6, 1.1), n=4, m=2)


@model('sprout', keep=True)
def brows():
    for s in (-1, 1):
        with at(s * .135, -.345, .655, ry=-s * .42, rx=-.25): S(0, 0, 0, .1, 'ink', s=(1.05, .32, .3), n=6, m=4)


# ====================================================================== plant tops (origin: the middle of the soil)
def _rosette(n, z, ln, w, pitch, bend, cols, gap=1.5, k=4, p=.75):
    """Leaves all round, but with a gap at the front (-y) so that they do not hang over the pot's eyes."""
    for i in range(n):
        c = cols[i % len(cols)]
        lo = i % 2                                                   # every other leaf lies lower, so neighbours do not cut through each other
        leaf(0, 0, z - .04 * lo, ln, w, -pi / 2 + gap / 2 + (2 * pi - gap) * (i + .5) / n, pitch - .16 * lo, c[0], c[1], bend - .1 * lo, k=k, p=p)


@model('sprout', keep=True)
def top0():
    tube([(0, 0, -.01), (.014, 0, .13), (0, 0, .25)], .038, 'lime', n=6, r2=.03)
    leaf(.0, 0, .24, .27, .23, 0, .62, 'leafLight', 'leaf', .75, k=5, p=.5)
    leaf(.0, 0, .24, .27, .23, pi, .62, 'leafLight', 'leaf', .75, k=5, p=.5)
    S(0, 0, .265, .042, 'lime', s=(1, 1, 1.2), n=6, m=3)


@model('sprout', keep=True)
def top1():
    R((0, 0, -.01), (0, 0, .16), .05, 'stem', n=6, r2=.04)
    _rosette(6, .14, .44, .3, .5, .95, [('leaf', 'stem'), ('leafDark', 'leafDark')])
    for a, pt, ln in ((.4, 1.3, .45), (2.6, 1.2, .4), (4.5, 1.35, .36)):
        leaf(0, 0, .15, ln, .21, a, pt, 'leafLight', 'leaf', .5)


def _bud(x, y, z, r, az, tilt):
    with at(x, y, z, rz=az, ry=tilt):
        L(0, 0, 0, [(0, -.02), (r * .7, .03), (r, r * 1.3), (r * .66, r * 2.5), (0, r * 3.6)], ['leafDark', 'leafDark', 'bloomDark', 'bloom'], n=6, angle=80)
        for i in range(3):
            leaf(0, 0, 0, r * 1.9, r * 1.1, 2 * pi * i / 3 + .5, 1.25, 'leaf', 'leafDark', -.35, k=3, cup=-.4)


@model('sprout', keep=True)
def top2():
    R((0, 0, -.01), (0, 0, .2), .055, 'stem', n=6, r2=.045)
    _rosette(7, .15, .5, .32, .48, 1.0, [('leaf', 'stem'), ('leafDark', 'leafDark')])
    for a, pt, ln in ((1.0, 1.15, .36), (3.1, 1.1, .34), (5.2, 1.2, .32)):
        leaf(0, 0, .16, ln, .2, a, pt, 'leafLight', 'leaf', .55)
    for (x, y, z), az, tl in (((0, .02, .47), 1.57, .12), ((-.27, -.06, .34), 3.4, .62), ((.25, .1, .29), .4, .7)):
        tube([(0, 0, .15), (x * .5, y * .5, z * .62), (x, y, z)], .03, 'stem', n=5, r2=.024, joints=False)
        _bud(x, y, z, .078, az, tl)


@model('sprout', keep=True)
def top3():
    R((0, 0, -.01), (0, 0, .22), .06, 'stem', n=6, r2=.05)
    _rosette(6, .16, .56, .36, .46, 1.0, [('leaf', 'stem'), ('leafDark', 'leafDark')])
    for a, pt, ln in ((1.9, 1.0, .4), (4.6, 1.0, .38)):
        leaf(0, 0, .16, ln, .22, a, pt, 'leafLight', 'leaf', .6)
    for (x, y, z), az, tl, r in (((0, .03, .88), 1.57, .22, .215), ((-.33, -.09, .62), 3.45, .62, .18), ((.33, .12, .54), .35, .66, .175)):
        tube([(0, 0, .18), (x * .45, y * .45, z * .6), (x, y, z - .02)], .032, 'stem', n=5, r2=.026, joints=False)
        S(x, y, z - .01, r * .34, 'leafDark', s=(1, 1, .6), n=5, m=2)
        flower(x, y, z, r, az, tl, 6, 'bloom', 'bloomLight', 'sun', hi=True, spin=.3)


def _stud(c, rad, spots, r, cols=('bloom', 'bloomLight'), centre='sun', out=1.05, petals=5):
    for i, (az, tl) in enumerate(spots):
        x, y, z = on_ball(c, rad, az, tl, out)
        flower(x, y, z, r * (1.1 if i % 3 == 0 else .95), az, tl, petals, cols[i % len(cols)], None, centre, spin=i * .7)


@model('sprout', keep=True)
def top4():
    R((0, 0, -.01), (0, 0, .3), .09, 'stem', n=6, r2=.07)
    c = (0, 0, .56); rad = (.6, .56, .52)
    lump(*c, 1, 'leafDark', s=rad, seed=4, n=11, m=6, jit=.09, flat=.5)
    lump(-.3, .16, .74, .33, 'leaf', s=(1.1, 1, .8), seed=5, n=8, m=4, jit=.14)
    lump(.32, .05, .66, .3, 'leaf', s=(1.1, 1, .85), seed=6, n=8, m=4, jit=.14)
    lump(.02, -.3, .7, .27, 'leaf', s=(1.2, 1, .8), seed=7, n=8, m=4, jit=.14)
    _stud(c, rad, [(1.3, .2), (.3, .8), (1.75, .85), (3.3, .8), (4.75, .75), (-.55, 1.3), (1.0, 1.32), (2.5, 1.3), (4.0, 1.32)], .15)
    for a in (.9, 2.4, 3.9, 5.6):
        x, y, z = on_ball(c, rad, a, 1.02, .92)
        leaf(x, y, z, .22, .15, a, .5, 'leafLight', 'leaf', .9, k=3)


@model('sprout', keep=True)
def top5():
    R((0, 0, -.01), (0, 0, .3), .1, 'stem', n=6, r2=.08)
    c1 = (0, 0, .56); r1 = (.72, .66, .5)
    c2 = (0, .02, .98); r2 = (.47, .44, .36)
    lump(*c1, 1, 'leafDark', s=r1, seed=11, n=11, m=6, jit=.09, flat=.5)
    lump(*c2, 1, 'leaf', s=r2, seed=12, n=10, m=5, jit=.08)
    lump(-.44, .2, .7, .3, 'leaf', s=(1.1, 1, .8), seed=13, n=7, m=4, jit=.14)
    lump(.46, .0, .66, .28, 'leaf', s=(1.1, 1, .8), seed=14, n=7, m=4, jit=.14)
    lump(-.05, -.42, .66, .27, 'leaf', s=(1.2, 1, .8), seed=15, n=7, m=4, jit=.14)
    _stud(c1, r1, [(.2, .95), (1.25, 1.0), (2.3, .95), (3.35, 1.0), (4.4, .95), (5.45, 1.0), (.75, 1.38), (2.85, 1.38), (4.95, 1.38)], .15)
    _stud(c2, r2, [(.6, .95), (2.7, .95), (4.7, .95)], .13, cols=('bloomLight', 'bloom'))
    for a in (1.8, 3.9, 5.95):
        x, y, z = on_ball(c1, r1, a, 1.25, .92)
        leaf(x, y, z, .25, .16, a, .4, 'leafLight', 'leaf', .9, k=3)
    # the showy flower on top: two rings of petals
    with at(0, .03, 1.29, rz=1.57, ry=.2):
        S(0, 0, -.02, .1, 'leafDark', s=(1, 1, .6), n=5, m=2)
        for i in range(8): leaf(0, 0, 0, .36, .26, 2 * pi * i / 8, .12, 'bloom', 'bloomDark', -.35, k=4, p=.55, q=1.7, cup=.45, th=.12)
        for i in range(6): leaf(0, 0, .03, .25, .2, 2 * pi * (i + .5) / 6, .7, 'bloomLight', 'bloom', -.3, k=4, p=.55, q=1.7, cup=.45, th=.12)
        S(0, 0, .07, .085, 'sun', s=(1, 1, .7), n=8, m=4)
        for i in range(6): S(.06 * cos(i * 1.05), .06 * sin(i * 1.05), .12, .018, 'orange', n=4, m=2)


@model('sprout', keep=True)
def top6():
    tube([(0, 0, -.01), (.07, 0, .26), (-.03, .02, .54), (.02, 0, .8)], .13, 'wood', n=7, r2=.09)
    L(0, 0, -.01, [(.17, 0), (.125, .1)], 'woodDark', n=7, cap=False)
    tube([(-.02, .01, .5), (-.3, .05, .76)], .06, 'wood', n=5, r2=.045, joints=False)
    tube([(.0, 0, .58), (.32, -.04, .8)], .06, 'wood', n=5, r2=.045, joints=False)
    c = (0, 0, 1.2); rad = (.78, .72, .47)
    lump(*c, 1, 'bloom', s=rad, seed=21, n=11, m=6, jit=.09)
    lump(-.56, .06, 1.04, .38, 'bloomLight', s=(1, 1, .78), seed=22, n=9, m=5, jit=.12)
    lump(.58, -.06, 1.08, .36, 'bloomLight', s=(1, 1, .78), seed=23, n=9, m=5, jit=.12)
    lump(.08, .02, 1.5, .38, 'bloomLight', s=(1.15, 1.05, .76), seed=24, n=9, m=5, jit=.12)
    lump(-.2, -.42, 1.13, .33, 'bloom', s=(1.1, 1, .75), seed=25, n=8, m=4)
    lump(.22, .44, 1.15, .33, 'bloomDark', s=(1.1, 1, .75), seed=26, n=8, m=4)
    lump(0, 0, .93, .53, 'bloomDark', s=(1.15, 1.05, .42), seed=27, n=9, m=4)           # shadowed underside
    for a, tl in ((.5, 1.25), (2.2, 1.2), (3.7, 1.3), (5.3, 1.25)):                       # a few green leaves peeking out
        x, y, z = on_ball(c, rad, a, tl, .95)
        leaf(x, y, z, .26, .17, a, .1, 'leaf', 'leafDark', .8, k=3)
    for i, (a, tl) in enumerate(((1.4, .5), (-.4, .95), (2.9, .9), (4.4, .75), (5.4, 1.25), (1.9, 1.3))):   # golden stars
        x, y, z = on_ball((0, 0, 1.22), (.8, .74, .58), a, tl, 1.0)
        with at(x, y, z, rz=a, ry=tl):
            L(0, 0, 0, [(0, -.02), (.085, .01), (0, .045)], 'gold', n=10, lobe=.36, angle=30)
            S(0, 0, .03, .03, 'cream', n=4, m=2)


# ====================================================================== ladybird (origin: the middle of its belly)
@model('sprout', keep=True)
def ladybird():
    with sq(1, 1.15, 1):
        L(0, 0, 0, [(.08, 0), (.088, .03), (.07, .075), (.04, .1), (0, .108)], 'lady', n=9, angle=80)
    B(0, .012, .085, .012, .16, .028, 'pupil')
    S(0, -.085, .035, .05, 'pupil', s=(1.1, .8, .85), n=7, m=4)
    for s in (-1, 1):
        S(s * .026, -.118, .048, .016, 'eye', n=4, m=2)
        S(s * .045, -.01, .085, .02, 'pupil', s=(1, 1, .5), n=5, m=2)
        S(s * .06, .055, .06, .018, 'pupil', s=(.6, 1, 1), n=5, m=2)
        S(s * .07, -.045, .05, .015, 'pupil', s=(.6, 1, 1), n=5, m=2)


# ====================================================================== stars that circle a dizzy pest (origin: the centre of the ring)
@model('finale', keep=True)
def stars():
    for i in range(5):
        with at(0, 0, 0, rz=2 * pi * i / 5):
            with at(0, -.9, .06 * (i % 2), rx=.25): star(0, -.035, .035, 0, .2 if i % 2 else .16, inner=.5)
