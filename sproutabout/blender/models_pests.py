"""Sproutabout: the five garden pests that guard the gate. Each sits facing -y with a clear round belly about 1 m across;
meta belly = [x, height, y of the belly's surface] and crown = [x, height, y] (the top of the head)."""
from math import pi, sin, cos, atan2, sqrt
from kit import *
from parts import *


def _eyes(ouch, dx, y, z, r, lid, **kw):
    """Open eyes, or (hit) eyes squeezed shut: lids in the body colour with a > < crease."""
    if not ouch: eyes(dx, y, z, r, **kw); return
    for s in (-1, 1):
        S(s * dx, y, z, r, lid, s=(1, .72, 1.1), n=8, m=5)
        tube([(s * (dx + .6 * r), y - .5 * r, z + .42 * r), (s * (dx - .35 * r), y - .76 * r, z), (s * (dx + .6 * r), y - .5 * r, z - .42 * r)], r * .1, 'ink', n=4)


def _mouth(ouch, x, y, z, w, drop, **kw):
    """A grin, or (hit) a mouth open in a yelp with the tongue showing."""
    if not ouch: smile(x, y, z, w, drop, **kw); return
    S(x, y + .03, z - drop * .4, w * .3, 'ink', s=(1, .45, 1.2), n=8, m=5)
    S(x, y - .03, z - drop * .4 - w * .14, w * .17, 'coral', s=(1, .5, .7), n=6, m=3)


def _brows(dx, y, z, w, col, tilt=.3, lift=.0):
    """Eyebrows; the right one sits `lift` higher, so the face is not symmetric. tilt > 0 slants them into a frown."""
    for s in (-1, 1):
        with at(s * dx, y, z + (lift if s > 0 else 0), ry=s * tilt): S(0, 0, 0, w, col, s=(1, .45, .3), n=6, m=3)


def _cross(x, y, z, r):
    for a in (-1, 1): tube([(x - r, y, z - a * r), (x + r, y, z + a * r)], r * .22, 'ink', n=4)


def _legs(col, reach=1.42, zs=.7):
    for s in (-1, 1):
        for y0 in (-.45, .5):
            tube([(s * 1.05, y0, zs), (s * (reach + .04), y0 - .08, zs - .22), (s * reach, y0 - .18, .1)], .1, col, n=5, r2=.085)
            S(s * reach, y0 - .28, .08, .14, col, s=(1, 1.5, .6), n=6, m=3)


# ---------------------------------------------------------------------- slug
def _slug(ouch=False):
    S(0, .45, .16, 1, 'slugDark', s=(1.5, 1.85, .16), n=14, m=4)                    # the foot's frill
    S(0, .9, .63, 1, 'slug', s=(1.2, 1.55, .62), n=12, m=6)
    with at(.25, 2.0, .3, rz=-.5): S(0, 0, 0, .45, 'slug', s=(1, 1.6, .7), n=8, m=4)
    S(0, -.25, 1.25, 1, 'slug', s=(1.12, .95, 1.25), n=14, m=9)                     # the reared front
    belly(0, -1.25, 1.02, .56, 'slime')
    for s in (-1, 1):
        R((s * .42, -.4, 2.25), (s * .62, -.66, 2.76), .14, 'slug', n=6, r2=.12)
        if not ouch: S(s * .62, -.72, 2.95 + (.05 if s > 0 else 0), .32, 'slug', s=(1.04, .8, .75), n=8, m=4)   # heavy eyelids, one lazier than the other
        tube([(s * .2, -1.02, 2.2), (s * .27, -1.3, 2.3)], .06, 'slugDark', n=5, joints=False)
        S(s * .28, -1.33, 2.31, .09, 'slugDark', n=6, m=3)
        S(s * .66, -.84, 1.95, .14, 'pink', s=(1, .4, .7), n=6, m=3)
    _eyes(ouch, .62, -.78, 2.82, .3, 'slug', look=(0, -.15))
    _mouth(ouch, 0, -1.1, 2.0, .95, .24, r=.045, curve=.2)
    if not ouch: S(.3, -1.12, 1.76, .11, 'coral', s=(1, .5, 1.3), n=6, m=3)             # the tip of its tongue
    S(-.45, -.78, 2.28, .12, 'slime', s=(1.5, .5, .8), n=5, m=3)                    # gloss
    for x, y, r in ((-.5, .5, .2), (.45, .9, .24), (-.3, 1.45, .2), (.3, 1.85, .16), (.7, .35, .15), (-.75, 1.05, .15)):
        z = .63 + .62 * sqrt(max(0, 1 - (x / 1.2) ** 2 - ((y - .9) / 1.55) ** 2))
        S(x, y, z - .02, r, 'slugDark', s=(1, 1.1, .35), n=6, m=2)
    for a, tl, r in ((1.2, .7, .2), (2.0, .95, .16), (.3, 1.0, .15), (2.9, .9, .14)):
        S(*on_ball((0, -.25, 1.25), (1.12, .95, 1.25), a, tl, .97), r, 'slugDark', s=(1, 1, 1), n=6, m=2)


# ---------------------------------------------------------------------- aphid queen
def _baby(x, y, z, r, rz=0):
    with at(x, y, z, rz=rz):
        S(0, 0, 0, r, 'aphidLight', s=(1, .95, 1.1), n=8, m=5)
        eyes(r * .4, -r * .78, r * .25, r * .3, n=6, m=4, glint=False)
        for s in (-1, 1): R((s * r * .3, 0, r * .95), (s * r * .7, -r * .2, r * 1.5), r * .07, 'aphidDark', n=3)


def _aphid(ouch=False):
    with sq(1, .95, 1):
        L(0, 0, 0, [(0, .02), (.75, .03), (1.2, .4), (1.34, .95), (1.2, 1.5), (.9, 1.95), (.78, 2.25), (.74, 2.5), (.5, 2.75), (0, 2.85)], 'aphid', n=14, angle=80)
    S(0, .5, 1.05, 1.05, 'aphidDark', s=(1, .9, .95), n=12, m=6)
    belly(0, -1.33, 1.0, .56, 'aphidLight')
    _eyes(ouch, .36, -.55, 2.38, .3, 'aphid')
    _brows(.36, -.8, 2.76, .26, 'aphidDark', tilt=.3, lift=.07)
    with at(0, -.68, 2.08, rx=1.8): L(0, 0, 0, [(.2, 0), (.13, .22), (.05, .45), (0, .5)], 'aphidDark', n=8)
    _mouth(ouch, 0, -1.03, 1.84, .62, .13, r=.035, curve=.1)
    if not ouch: S(-.1, -1.05, 1.69, .07, 'white', s=(.9, .5, 1.2), n=5, m=3)
    for i, (a, tl) in enumerate(((2.3, 1.0), (.8, 1.1), (1.5, .75), (2.9, 1.5), (.2, 1.6))): S(*on_ball((0, .5, 1.05), (1.05, .95, 1.0), a, tl, .98), .13 + .03 * (i % 2), 'aphid', s=(1, 1, 1), n=6, m=3)
    for s in (-1, 1):
        S(s * .62, -.62, 2.08, .12, 'pink', s=(1, .4, .7), n=6, m=3)
        tube([(s * .3, -.1, 2.7), (s * .7, -.25, 3.08), (s * 1.15, -.45, 3.12)], .055, 'aphidDark', n=5, r2=.035)
        S(s * 1.17, -.46, 3.12, .08, 'aphidDark', n=6, m=3)
        tube([(s * 1.1, -.4, 1.55), (s * 1.45, -.7, 1.35), (s * 1.32, -1.0, 1.52)], .09, 'aphidDark', n=5, r2=.08)
        S(s * 1.31, -1.03, 1.55, .13, 'aphidDark', n=6, m=3)
        R((s * .5, 1.0, 1.5), (s * .64, 1.45, 1.8), .1, 'aphidDark', n=5, r2=.06)
    _legs('aphidDark')
    _baby(-.95, -.12, 2.08, .3, -.3)
    _baby(.95, -.12, 2.08, .3, .3)
    _baby(.6, .32, 2.62, .26, .5)


# ---------------------------------------------------------------------- weevil
def _weevil(ouch=False):
    with sq(1, .95, 1):
        L(0, 0, 0, [(0, .02), (.8, .04), (1.2, .45), (1.3, 1.0), (1.15, 1.6), (.75, 2.05), (0, 2.25)], 'weevil', n=14, angle=80)
    c = (0, .5, 1.22); rad = (1.27, 1.1, 1.2)
    S(*c, 1, 'weevilDark', s=rad, n=12, m=7)
    with at(*c):
        with sq(1, 1.1 / 1.27, 1.2 / 1.27):
            for ph in (-.9, -.45, 0, .45, .9):
                with at(rz=ph): T(0, 0, 0, 1.27, .055, 'weevil', n=14, m=3, axis='x', arc=.5)
    for a in (-.67, -.22, .22, .67):
        for tl in (.75, 1.25):
            S(*on_ball(c, rad, pi / 2 + a, tl, .96), .12, 'weevilPale', n=5, m=3)
    belly(0, -1.3, 1.0, .56, 'weevilPale')
    S(0, -.5, 2.3, .62, 'weevil', s=(1.05, 1, .95), n=10, m=6)
    _eyes(ouch, .4, -.88, 2.42, .27, 'weevil')
    _brows(.4, -1.08, 2.77, .24, 'weevilDark', tilt=-.25, lift=.06)
    tube([(0, -1.0, 2.25), (0, -1.38, 2.38), (0, -1.7, 2.38), (0, -1.92, 2.24)], .17, 'weevilDark', n=7, r2=.12)
    S(0, -1.94, 2.22, .14, 'weevilDark', n=7, m=4)
    _mouth(ouch, 0, -1.06, 2.0, .5, .1, r=.03, curve=.1)
    for s in (-1, 1):
        tube([(s * .1, -1.45, 2.42), (s * .45, -1.5, 2.78), (s * .7, -1.8, 2.72)], .045, 'weevilDark', n=4)
        S(s * .72, -1.83, 2.72, .1, 'weevilDark', n=6, m=3)
        S(s * .62, -.9, 2.08, .11, 'pink', s=(1, .4, .7), n=6, m=3)
        tube([(s * 1.1, -.4, 1.5), (s * 1.45, -.7, 1.3), (s * 1.34, -1.0, 1.5)], .09, 'weevilDark', n=5, r2=.08)
        S(s * 1.33, -1.03, 1.53, .13, 'weevilDark', n=6, m=3)
    _legs('weevilDark')


# ---------------------------------------------------------------------- mole
def _mole(ouch=False):
    with sq(1, .95, 1):
        L(0, 0, 0, [(1.0, 0), (1.2, .5), (1.18, 1.1), (1.0, 1.7), (.85, 2.15), (.62, 2.55), (.3, 2.74), (0, 2.78)], 'mole', n=14, angle=80)
    S(0, .5, 1.33, 1.0, 'moleDark', s=(1, .85, 1.3), n=12, m=6)
    belly(0, -1.23, 1.05, .56, 'moleLight', sag=.07)
    with at(0, -.66, 2.05, rx=1.75): L(0, 0, 0, [(.44, 0), (.32, .3), (.18, .56), (0, .62)], 'moleLight', n=10)
    S(0, -1.3, 1.96, .2, 'molePink', n=8, m=5)
    S(0, -.95, 1.72 - (.08 if ouch else 0), .22, 'ink', s=(1, .5, 1.0 if ouch else .5), n=6, m=3)
    if ouch: S(0, -1.0, 1.6, .1, 'coral', s=(1, .5, .7), n=5, m=3)
    _brows(.3, -.72, 2.7, .2, 'moleDark', tilt=.35 if ouch else -.2, lift=.05)
    for s in (-1, 1):
        S(s * .085, -1.04, 1.66, .09, 'white', s=(.85, .5, 1.35), n=5, m=3)
        S(s * .3, -.64, 2.42, .2, 'glass', s=(1, .3, 1), n=8, m=3)
        T(s * .3, -.67, 2.42, .2, .035, 'gold', n=10, m=4, axis='y')
        if ouch: _cross(s * .3, -.72, 2.41, .1)
        else: S(s * .3, -.71, 2.41, .06, 'pupil', n=6, m=3)
        R((s * .5, -.6, 2.44), (s * .72, -.3, 2.5), .025, 'gold', n=3)
        for j in (-1, 0, 1): R((s * .28, -1.05, 1.95), (s * .8, -1.15, 1.97 + j * .16), .018, 'cream', n=3)
        tube([(s * .95, -.3, 1.55), (s * 1.25, -.6, 1.3)], .2, 'mole', n=6, r2=.17, joints=False)
        S(s * 1.27, -.74, 1.25, .36, 'molePink', s=(1, .5, 1.05), n=8, m=5)
        for j in range(4):
            a = (j - 1.5) * .42
            R((s * 1.27 + sin(a) * .25, -.78, 1.25 + cos(a) * .28), (s * 1.27 + sin(a) * .5, -.84, 1.25 + cos(a) * .56), .085, 'molePink', n=5, r2=.05)
            S(s * 1.27 + sin(a) * .52, -.845, 1.25 + cos(a) * .58, .05, 'cream', n=4, m=2)
    R((-.1, -.69, 2.44), (.1, -.69, 2.44), .03, 'gold', n=3)
    for i, a in enumerate((1.2, 1.6, 2.0)): leaf(0, .05, 2.72, .35, .16, a, 1.2, 'moleDark', 'moleDark', 1.0, k=3)
    cols = ('soil', 'soilLight', 'soilDark')
    for i in range(10):
        a = 2 * pi * i / 10 + .2
        lump(1.13 * cos(a), 1.08 * sin(a), .3, .42 if i % 2 else .36, cols[i % 3], s=(1, 1, .72), seed=30 + i, n=7, m=4, jit=.2)
    for i, a in enumerate((.9, 2.3, 4.0, 5.3)): S(1.5 * cos(a), 1.42 * sin(a), .07, .12, cols[i % 3], s=(1, 1, .6), n=5, m=2)


# ---------------------------------------------------------------------- crow
def _crow(ouch=False):
    S(0, 0, 1.3, 1.25, 'crow', s=(1, .95, 1.02), n=12, m=8)
    belly(0, -1.24, 1.05, .58, 'crowLight', sag=.06)
    S(0, -.2, 2.35, .72, 'crow', n=10, m=6)
    with at(0, -.8, 2.32, rx=1.68):
        with sq(1, .8, 1): L(0, 0, 0, [(.36, 0), (.3, .2), (.16, .55), (0, .78)], 'beak', n=8)
    with at(0, -.78, 2.14 - (.06 if ouch else 0), rx=2.35 if ouch else 1.98):
        with sq(1, .5, 1): L(0, 0, 0, [(.27, 0), (.13, .4), (0, .54)], 'orange', n=6)
    _eyes(ouch, .38, -.68, 2.58, .28, 'crowLight', look=(0, -.08))
    if ouch: S(0, -1.05, 2.1, .14, 'coral', s=(1, 1.6, .5), n=5, m=3)
    for s in (-1, 1):
        with at(s * .38, -.78, 2.86, ry=-s * .4): S(0, 0, 0, .22, 'crowDark', s=(1.2, .5, .3), n=6, m=3)      # cheeky brows
        with at(s * 1.12, .05, 1.5, ry=-s * .4):
            S(0, 0, 0, 1, 'crowDark', s=(.34, .3, .62), n=8, m=5)
            for j in range(3): leaf(s * .05, .06 * j - .06, -.3, .5 - .07 * j, .24, (0 if s > 0 else pi) + s * (j - 1) * .3, -1.25 + .2 * j, 'crowDark', 'crow', -.2, k=3)
        R((s * .5, -.3, .3), (s * .5, -.45, .06), .1, 'beak', n=5)
        for k in (-1, 0, 1):
            with at(s * .5, -.5, .07, rz=k * .5): S(0, -.24, 0, .1, 'beak', s=(1, 2.7, .75), n=6, m=3)
    for k in (-1, 0, 1): leaf(0, 1.0, .75, 1.0 - abs(k) * .12, .42, pi / 2 + k * .38, .55, 'crowDark', 'crow', -.25, k=3)
    for k, a in enumerate((1.2, 1.6, 2.05)): leaf(0, -.1, 3.02, .5 - .06 * k, .22, a, 1.25, 'crowDark', 'crow', 1.0, k=3)


@model('pest', keep=True, ground=True, belly=[0, 1.02, -1.25], crown=[0, 2.5, -.25])
def pest_slug(): _slug()
@model('pest', keep=True, ground=True, belly=[0, 1.02, -1.25], crown=[0, 2.5, -.25])
def pest_slug_ouch(): _slug(True)


@model('pest', keep=True, ground=True, belly=[0, 1.0, -1.33], crown=[0, 2.85, 0])
def pest_aphid(): _aphid()
@model('pest', keep=True, ground=True, belly=[0, 1.0, -1.33], crown=[0, 2.85, 0])
def pest_aphid_ouch(): _aphid(True)


@model('pest', keep=True, ground=True, belly=[0, 1.0, -1.3], crown=[0, 2.89, -.5])
def pest_weevil(): _weevil()
@model('pest', keep=True, ground=True, belly=[0, 1.0, -1.3], crown=[0, 2.89, -.5])
def pest_weevil_ouch(): _weevil(True)


@model('pest', keep=True, ground=True, belly=[0, 1.05, -1.23], crown=[0, 2.78, 0])
def pest_mole(): _mole()
@model('pest', keep=True, ground=True, belly=[0, 1.05, -1.23], crown=[0, 2.78, 0])
def pest_mole_ouch(): _mole(True)


@model('pest', keep=True, ground=True, belly=[0, 1.05, -1.24], crown=[0, 3.07, -.2])
def pest_crow(): _crow()
@model('pest', keep=True, ground=True, belly=[0, 1.05, -1.24], crown=[0, 3.07, -.2])
def pest_crow_ouch(): _crow(True)
