"""Rumpus Run: the scenery that stands beside the track, six models for each of the five worlds
(studio desk, toy shelf, kitchen counter, garden path, rooftop at dusk). The Dabs are tiny, so everything here is giant:
2 to 7 m tall. Seen small and from above, so shapes are big and colours are few; teal and crimson are left to the crowds."""
from math import pi, sin, cos, exp
from kit import *


# ====================================================================== studio
@model('scenery', world='studio')
def paint_tube():
    r = .8
    with at(0, 0, r):
        L(-1.2, 0, 0, [(r, 0), (r, .7), (r, 1.8), (r, 2.4), (.42, 2.75), (.3, 2.78), (.3, 3.15), (0, 3.15)],
          ['white', 'violet', 'white', 'steel', 'steel', 'cream', 'violet'], n=10, axis='x')
        P([(-1.2, -r * .82), (-1.2, r * .82), (-2.2, .1), (-2.2, -.1)], -r * 1.08, r * 1.08, 'white', 'y')    # the crimped end
        B(-2.25, 0, -.17, .3, r * 2.3, .34, 'steel')
    R((1.85, 0, r), (2.6, 0, .42), .3, 'violet', n=6, r2=.34)                        # the squeezed-out paint
    S(2.75, 0, .36, .72, 'violet', s=(1, 1.05, .5), n=8, m=4)
    S(2.3, -.75, .22, .42, 'violet', s=(1, 1, .52), n=6, m=3)
    L(.3, -1.6, 0, [(.42, 0), (.36, .5), (.2, .58), (0, .58)], ['cream', 'cream', 'cream'], n=8)   # the cap


def _brush(x, y, z, h, tip, handle, r=.24, rx=0, ry=0):
    with at(x, y, z, rx=rx, ry=ry):
        L(0, 0, 0, [(r * .7, 0), (r, h * .56), (r * 1.15, h * .7), (r * 1.9, h * .83), (0, h)],
          [handle, 'steel', tip, tip], n=6, angle=80)


@model('scenery', world='studio')
def brush_jar():
    L(0, 0, 0, [(1.05, 0), (1.2, .3), (1.2, 2.2), (.98, 2.5), (1.08, 2.75), (.9, 2.75), (0, 2.6)],
      ['sky', 'sky', 'glass', 'glass', 'white', 'glassDark'], n=8)
    B(0, -1.1, .8, 1.15, .2, 1.0, 'cream')                                 # label
    _brush(-.45, -.1, .5, 5.2, 'coral', 'wood', ry=-.2)
    _brush(.5, -.2, .5, 4.7, 'sun', 'plum', ry=.24, rx=.05)
    _brush(.05, .35, .5, 6.3, 'violet', 'woodPale', ry=.03, rx=-.06)
    _brush(-.1, -.5, .5, 4.2, 'leaf', 'orange', ry=-.02, rx=.2)


@model('scenery', world='studio')
def easel():
    for s in (-1, 1): R((s * 1.7, -.4, 0), (s * .22, .3, 6.5), .15, 'wood', n=4, r2=.13)
    R((0, 2.1, 0), (0, .42, 5.9), .15, 'woodDark', n=4)
    B(0, .32, 6.1, .9, .4, .5, 'woodDark')
    B(0, -.42, 1.75, 3.7, .6, .24, 'woodDark')                                       # the ledge
    with at(0, -.36, 1.99, rx=-.105):
        B(0, 0, 0, 3.2, .22, 3.5, 'white', bev=.05)
        B(0, -.1, .22, 2.8, .1, 3.06, 'sky')
        P([(-1.4, .22), (.5, .22), (-.55, 1.9)], -.22, -.1, 'lilac', 'y')
        P([(-.4, .22), (1.4, .22), (1.4, 1.5), (.75, 1.25)], -.25, -.1, 'rose', 'y')
        C(.55, -.17, 2.5, .5, .1, 'sun', n=8, axis='y')


@model('scenery', world='studio')
def palette_board():
    n = 14; a, b = 2.6, 1.85
    pts = []
    for i in range(n):
        t = 2 * pi * i / n
        d = ((t + pi - 5.5) % (2 * pi)) - pi                                         # the thumb notch, lower right
        k = 1 - .3 * exp(-(d / .33) ** 2)
        pts.append((a * k * cos(t), b + b * k * sin(t)))
    with at(0, 0, 0, rx=-.3):
        P(pts, -.11, .11, 'woodPale', 'y', cap='woodPale')
        C(1.05, 0, 1.05, .4, .26, 'woodDark', n=6, axis='y')                          # thumb hole
        blobs = [(-1.95, 1.75, 'violet', .42), (-1.5, 2.65, 'sea', .44), (-.6, 3.15, 'leaf', .44), (.45, 3.2, 'sun', .46),
                 (1.4, 2.75, 'orange', .43), (1.95, 1.95, 'rose', .4), (-.35, 1.6, 'white', .55)]
        for x, z, c, r in blobs: S(x, -.12, z, r, c, s=(1, .45, 1), n=6, m=3)
    R((0, .95, 2.4), (0, 2.3, 0), .13, 'woodDark', n=4, angle=100)


def _pencil(h, r, col):
    L(0, 0, 0, [(r * .9, 0), (r * .92, r), (r, r * 1.7), (r, h - r * 2.4), (r * .32, h - r * .55), (0, h)],
      ['pink', 'steel', col, 'woodPale', col], n=6, angle=62)


@model('scenery', world='studio')
def pencil_stack():
    with at(-1.15, .2, 0, rz=.3): _pencil(5.0, .5, 'sun')
    with at(.05, .75, 0, rz=.1): _pencil(6.8, .5, 'sea')
    with at(1.2, .15, 0, rz=.5, ry=.06): _pencil(3.9, .5, 'lilac')
    with at(-2.5, -1.1, .44, ry=pi / 2, rz=.12): _pencil(4.6, .5, 'orange')         # one lying in front
    B(2.3, -.9, 0, 1.3, .8, .6, 'pink', bev=.1, rz=-.3)                              # eraser


@model('scenery', world='studio')
def paint_pot():
    L(0, 0, 0, [(1.3, 0), (1.3, .4), (1.3, 1.85), (1.3, 2.3), (1.44, 2.35), (1.44, 2.52), (1.2, 2.52), (0, 2.42)],
      ['steel', 'lilac', 'steel', 'steel', 'steel', 'metalDark', 'sun'], n=10)
    for a, z1, r in ((-.7, 1.45, .27), (-.05, .7, .32), (.6, 1.2, .25)):                # drips over the rim
        with at(1.36 * sin(a), -1.36 * cos(a), z1, rz=a):
            L(0, 0, 0, [(0, 0), (r, r * .7), (r * .85, 2.62 - z1), (0, 2.62 - z1)], 'sun', n=6, angle=80)
    S(.1, -2.0, .12, .85, 'sun', s=(1, .75, .14), n=8, m=3)                          # puddle
    with at(.25, .35, .9, ry=.3, rx=-.12):                                           # stirring stick
        B(0, 0, 0, .42, .16, 3.3, 'woodPale')
        B(0, 0, 1.45, .46, .2, .5, 'sun')
    T(0, 0, 2.2, 1.5, .09, 'metalDark', n=10, m=3, axis='y', arc=.5)                 # bail handle


# ====================================================================== toy shelf
@model('scenery', world='toyshelf')
def block_tower():
    s = 1.6
    B(-.88, 0, 0, s, s, s, 'sea', bev=.12, rz=.06, angle=60)
    B(.88, .05, 0, s, s, s, 'sun', bev=.12, rz=-.1, angle=60)
    B(.05, 0, s, s, s, s, 'pink', bev=.12, rz=.16, angle=60)
    C(0, 0, 2 * s, .74, s, 'leaf', n=10)
    with at(0, 0, 3 * s, rz=-.12): P([(-.85, 0), (.85, 0), (0, 1.15)], -.75, .75, 'orange', 'y')
    C(-.92, -s / 2 - .0, s * .5, .45, .1, 'cream', n=8, axis='y')
    with at(.9, -s / 2, 0, rz=-.1): P([(-.45, .4), (.45, .4), (0, 1.2)], -.07, .02, 'cream', 'y')
    with at(.05, 0, s, rz=.16): B(0, -s / 2, .45, .7, .1, .7, 'cream')


@model('scenery', world='toyshelf')
def ring_stacker():
    prof = [(1.95, 0), (2.05, .25), (1.3, .45)]; cols = ['woodPale', 'woodPale']
    radii = [1.85, 1.5, 1.15, .82]; z = .45; h = 1.0
    for i, r in enumerate(radii):
        rin = (radii[i + 1] if i + 1 < len(radii) else .5) * .7
        prof += [(r, z + .22), (r, z + h - .22), (rin, z + h)]
        cols += [['violet', 'sea', 'sun', 'orange'][i]] * 3
        z += h
    prof += [(.5, z + .25), (.5, z + .65), (0, z + .95)]; cols += ['pink'] * 3
    L(0, 0, 0, prof, cols, n=8, angle=70)


@model('scenery', world='toyshelf')
def toy_rocket():
    L(0, 0, .55, [(.75, 0), (.55, .45), (1.0, .9), (1.2, 2.0), (1.2, 3.3), (1.0, 4.5), (.55, 5.6), (0, 6.4)],
      ['slate', 'sea', 'cream', 'cream', 'cream', 'orange', 'orange'], n=8, angle=60)
    for a in (0, pi, -pi / 2):
        with at(0, 0, 0, rz=a): P([(.95, 1.5), (2.1, 0), (2.1, 1.1), (1.1, 3.3)], -.13, .13, 'sea', 'y')
    C(0, -1.13, 3.75, .56, .16, 'sun', n=8, axis='y')
    C(0, -1.2, 3.75, .36, .12, 'sky', n=8, axis='y')
    L(0, 0, 2.5, [(1.24, 0), (1.24, .3)], 'orange', n=8, cap=False, angle=60)        # a stripe


@model('scenery', world='toyshelf')
def rocking_horse():
    for s in (-1, 1):                                                                # rockers
        ang = [-pi / 2 + (k - 2) * .34 for k in range(5)]
        poly = [(3.3 * cos(a), 3.3 + 3.3 * sin(a)) for a in ang] + [(2.98 * cos(a), 3.3 + 2.98 * sin(a)) for a in reversed(ang)]
        P(poly, s * .75 - .13, s * .75 + .13, 'sea', 'y', angle=40)
        for k in (-1, 1): R((k * .9, s * .45, 2.1), (k * 1.4, s * .75, .62), .19, 'cream', n=4, r2=.15, angle=100)
    S(0, 0, 2.3, .82, 'cream', s=(1.7, .95, 1), n=8, m=4)
    S(.05, 0, 2.95, .55, 'sun', s=(1.2, 1.75, .45), n=6, m=3)                        # saddle
    with at(-1.0, 0, 2.5, ry=-.45):
        B(0, 0, 0, .8, .62, 1.6, 'cream', top=(.75, .8))
        B(.42, 0, .25, .28, .34, 1.5, 'lilac')                                       # mane
    with at(-1.95, 0, 3.9, ry=-.5): S(0, 0, 0, .5, 'cream', s=(1.65, .85, .9), n=6, m=4)
    for s in (-1, 1): C(-1.62, s * .2, 4.22, .15, .42, 'lilac', r2=0, n=4)
    S(-2.05, -.4, 4.02, .1, 'ink', n=4, m=2)
    S(1.5, 0, 2.25, .36, 'lilac', s=(.8, .7, 1.9), n=6, m=3)                         # tail


@model('scenery', world='toyshelf')
def toy_drum():
    L(0, 0, 0, [(1.8, 0), (1.9, .05), (1.9, .38), (1.78, .4), (1.78, 1.7), (1.9, 1.72), (1.9, 2.05), (0, 2.08)],
      ['sun', 'sun', 'sun', ('sea', 'cream'), 'sun', 'sun', 'white'], n=12)
    for (p0, p1) in (((-1.9, -.75, 2.22), (1.0, .25, 2.22)), ((2.0, -.9, 2.22), (-.9, .45, 2.22))):
        R(p0, p1, .13, 'woodPale', n=5)
        S(p0[0], p0[1], p0[2] + .05, .3, 'orange', n=6, m=3)


@model('scenery', world='toyshelf')
def toy_train():
    B(0, 0, .5, 4.5, 1.5, .4, 'navy')
    C(-.9, 0, 1.65, .78, 2.7, 'sea', n=10, axis='x')
    B(1.35, 0, .9, 1.7, 1.7, 2.2, 'sun', bev=.1, angle=60)
    B(1.35, 0, 3.1, 2.1, 2.0, .28, 'orange')
    B(1.35, -.86, 2.0, 1.0, .1, .75, 'sky')
    L(-1.6, 0, 2.3, [(.26, 0), (.3, .6), (.52, 1.1)], 'orange', n=6, angle=70)
    S(-.45, 0, 2.38, .42, 'sun', n=6, m=3)
    P([(-2.25, .5), (-2.25, .9), (-2.75, .5)], -.75, .75, 'orange', 'y')             # cow-catcher
    for x in (-1.55, -.2, 1.35):
        C(x, 0, .58, .58, 1.95, 'cream', n=8, axis='y')
        C(x, 0, .58, .26, 2.1, 'orange', n=5, axis='y', angle=80)


# ====================================================================== kitchen
@model('scenery', world='kitchen')
def mug():
    L(0, 0, 0, [(1.15, 0), (1.35, .2), (1.4, .75), (1.4, 1.3), (1.4, 1.85), (1.4, 2.4), (1.4, 3.0), (1.22, 3.0), (0, 2.8)],
      ['sea', 'sea', 'cream', 'sea', 'cream', 'sea', 'cream', 'choc'], n=10)
    with at(1.35, 0, 1.5, ry=pi / 2): T(0, 0, 0, .78, .2, 'sea', n=10, m=4, axis='y', arc=.5)
    R((.45, .25, 2.7), (-.75, .5, 4.4), .14, 'steel', n=4, angle=100)                            # teaspoon
    S(-.8, .51, 4.5, .36, 'steel', s=(.8, .5, 1.3), n=6, m=3)


@model('scenery', world='kitchen')
def cake_stand():
    L(0, 0, 0, [(1.3, 0), (.38, .4), (.38, 1.1), (2.3, 1.45), (2.3, 1.62)], ['sky', 'sky', 'sky', 'sky'], n=8, angle=50)
    L(0, 0, 1.62, [(1.85, 0), (1.85, .62), (1.85, .9), (1.85, 1.45), (1.98, 1.5), (1.98, 1.75), (1.7, 2.0), (0, 2.0)],
      ['sand', 'cream', 'sand', 'pink', 'pink', 'pink', 'pink'], n=8, angle=50)
    for i in range(5):
        a = 2 * pi * (i + .25) / 5
        L(1.25 * cos(a), 1.25 * sin(a), 3.6, [(.34, 0), (.26, .28), (0, .55)], 'cream', n=4, angle=80)
    S(0, 0, 3.92, .4, 'cherry', n=6, m=4)
    R((0, 0, 4.25), (.25, 0, 4.75), .05, 'leafDark', n=3)


@model('scenery', world='kitchen')
def fruit_bowl():
    L(0, 0, 0, [(.95, 0), (.85, .3), (2.2, 1.3), (2.3, 1.5), (2.08, 1.5), (0, 1.15)],
      ['lilac', 'lilac', 'cream', 'cream', 'plum'], n=10)
    S(-.95, -.55, 1.9, .8, 'orange', n=6, m=4)
    S(.6, -.8, 1.8, .74, 'leafLight', n=6, m=4)
    S(-.2, .8, 2.0, .78, 'rose', n=6, m=4)
    S(-.1, -.05, 2.65, .66, 'plum', n=6, m=4)
    with at(1.15, .35, 2.5, rz=.5, rx=pi): T(0, 0, 0, 1.0, .26, 'sun', n=10, m=4, axis='y', arc=.36)   # banana


@model('scenery', world='kitchen')
def milk_bottle():
    L(-.55, .2, 0, [(1.0, 0), (1.12, .25), (1.12, 1.3), (1.12, 2.9), (1.12, 3.8), (.55, 5.1), (.55, 5.9), (.68, 5.95), (.68, 6.4), (0, 6.45)],
      ['white', 'white', 'sky', 'white', 'white', 'glass', 'sea', 'sea', 'sea'], n=10)
    L(1.45, -.6, 0, [(.62, 0), (.78, 1.5), (.82, 2.0), (.7, 2.0), (0, 1.9)], ['white', 'glass', 'glass', 'white'], n=8)
    R((1.45, -.6, 1.7), (1.95, -.6, 3.3), .12, 'pink', n=4, angle=100)                          # straw


@model('scenery', world='kitchen')
def pepper_mill():
    L(-.7, .2, 0, [(1.0, 0), (1.05, .6), (.72, 1.5), (.62, 2.8), (.9, 3.9), (.9, 4.4), (.5, 4.75), (.5, 4.95),
                   (.86, 5.3), (.86, 5.9), (.4, 6.35), (.24, 6.45), (0, 6.7)],
      ['woodDark', 'wood', 'wood', 'wood', 'wood', 'wood', 'steel', 'woodDark', 'woodDark', 'woodDark', 'steel', 'steel'], n=8, angle=62)
    L(1.3, -.5, 0, [(.78, 0), (.82, .3), (.74, 1.0), (.68, 1.6), (.62, 2.2), (.66, 2.25), (.58, 2.7), (0, 2.85)],
      ['white', 'white', 'sky', 'white', 'steel', 'steel', 'steel'], n=8)


@model('scenery', world='kitchen')
def saucepan():
    L(0, 0, 0, [(1.6, 0), (1.72, .2), (1.72, 1.65), (1.84, 1.7), (1.8, 1.85), (1.3, 2.15), (.3, 2.3), (.2, 2.45), (.4, 2.6), (.4, 2.75), (0, 2.82)],
      ['sun', 'sun', 'cream', 'cream', 'steel', 'steel', 'wood', 'wood', 'wood', 'wood'], n=10)
    with at(1.6, 0, 1.25, ry=-.14): B(1.25, 0, 0, 2.3, .46, .34, 'wood', bev=.1, angle=60)


# ====================================================================== garden
@model('scenery', world='garden')
def tulip_pot():
    L(0, 0, 0, [(.95, 0), (1.3, 1.5), (1.45, 1.5), (1.45, 1.9), (1.25, 1.9), (0, 1.78)],
      ['terracotta', 'terracotta', 'peach', 'peach', 'choc'], n=8)
    for x, y, h, c, lean in ((-.7, -.1, 4.0, 'pink', -.2), (.05, .25, 5.0, 'sun', .02), (.75, -.15, 3.6, 'lilac', .22)):
        tx = x + (h - 1.8) * sin(lean)
        R((x, y, 1.8), (tx, y, h), .11, 'leafDark', n=4)
        L(tx, y, h - .1, [(0, 0), (.55, .25), (.72, .85), (.5, 1.4)], c, n=6, lobe=.12, angle=80)
    for x, y, ry in ((-.5, -.4, -.6), (.6, -.45, .55), (-.15, .5, -.3), (.3, .45, .4)):
        with at(x, y, 1.75, ry=ry): S(0, 0, 1.0, .34, 'leaf', s=(1, .4, 3.1), n=4, m=3)


@model('scenery', world='garden')
def watering_can():
    L(.4, 0, 0, [(1.3, 0), (1.3, .3), (1.2, 2.2), (1.28, 2.35), (1.08, 2.35), (0, 2.25)],
      ['navy', 'sea', 'navy', 'navy', 'glassDark'], n=10)
    R((-.6, 0, .7), (-2.5, 0, 2.7), .32, 'sea', n=6, r2=.2)                          # spout
    R((-2.45, 0, 2.65), (-2.85, 0, 3.07), .22, 'sun', n=8, r2=.6)                    # rose
    with at(1.55, 0, 1.3, ry=pi / 2): T(0, 0, 0, .8, .16, 'navy', n=10, m=4, axis='y', arc=.5)
    T(.4, 0, 2.3, .85, .14, 'navy', n=10, m=4, axis='y', arc=.5)


def _toad(x, y, rs, h, cr, cap, n=8, spots=((-.9, 1), (.75, 1), (0, 0), (-.1, 2))):
    L(x, y, 0, [(rs * 1.35, 0), (rs, h), (cr, h + .06), (cr * .9, h + cr * .36), (cr * .55, h + cr * .64), (0, h + cr * .74)],
      ['cream', 'sand', cap, cap, cap], n=n, angle=60)
    for a, lv in spots:
        r, z = ((cr * .2, h + cr * .68), (cr * .78, h + cr * .47), (cr * .97, h + cr * .2))[lv]
        S(x + r * sin(a), y - r * cos(a), z, cr * .2, 'cream', s=(1, 1, .7), n=5, m=2)


@model('scenery', world='garden')
def toadstools():
    _toad(-.5, .4, .5, 2.2, 1.55, 'lilac')
    _toad(1.3, -.5, .38, 1.2, 1.1, 'orange', spots=((-.7, 1), (.6, 1), (.2, 0)))
    _toad(-1.7, -.9, .28, .65, .72, 'butter', n=6, spots=((-.5, 1), (.6, 1)))


@model('scenery', world='garden')
def sunflower():
    L(0, 0, 0, [(.75, 0), (1.0, .9), (1.1, .9), (1.1, 1.2), (.95, 1.2), (0, 1.1)], ['terracotta', 'terracotta', 'peach', 'peach', 'choc'], n=8)
    R((0, 0, 1.1), (0, .1, 5.2), .17, 'leaf', n=5)
    with at(0, -.1, 5.2, rx=-.25):
        L(0, 0, 0, [(0, -.1), (1.6, 0), (0, .16)], ['goldDark', 'sun'], n=20, lobe=.2, axis='y', angle=30)
        S(0, -.14, 0, .82, 'choc', s=(1, .32, 1), n=8, m=3)
    for s, z in ((-1, 2.5), (1, 3.3)):
        with at(s * .1, 0, z, ry=s * .35): S(s * .85, 0, 0, .85, 'leaf', s=(1, .3, .5), n=4, m=3)


@model('scenery', world='garden')
def wheelbarrow():
    P([(-1.1, 1.0), (1.5, 1.0), (1.9, 2.0), (-1.7, 2.0)], -.95, .95, 'orange', 'y')
    S(.1, 0, 2.0, 1.0, 'choc', s=(1.5, .82, .5), n=8, m=4)
    for x, y, c in ((-.6, -.2, 'pink'), (.3, .15, 'butter'), (1.0, -.25, 'lilac')): S(x, y, 2.6, .36, c, n=5, m=3)
    C(-1.95, 0, .62, .62, .4, 'slateDark', n=10, axis='y')
    C(-1.95, 0, .62, .26, .5, 'sun', n=6, axis='y')
    for s in (-1, 1):
        R((-.95, s * .32, 1.05), (-1.95, s * .32, .62), .09, 'woodDark', n=4)
        R((1.15, s * .7, 1.05), (1.3, s * .7, 0), .1, 'woodDark', n=4)
        R((1.6, s * .85, 1.75), (3.2, s * .85, 2.15), .11, 'wood', n=4)


@model('scenery', world='garden')
def bird_house():
    L(0, 0, 0, [(1.0, 0), (.7, .3), (0, .42)], 'leaf', n=6, angle=80)
    B(0, 0, .1, .42, .42, 3.5, 'wood')
    B(0, -.1, 3.6, 2.3, 2.0, .2, 'woodPale')
    B(0, 0, 3.8, 1.8, 1.5, 1.5, 'butter', bev=.06, angle=60)
    roof(0, 0, 5.3, 1.8, 1.5, .95, 'violet', wall='butter', ridge='y', over=.32, t=.22, end=.3)
    C(0, -.76, 4.6, .34, .1, 'choc', n=8, axis='y')
    R((0, -.75, 4.1), (0, -1.35, 4.1), .08, 'wood', n=4)
    S(.1, -.35, 6.72, .3, 'sea', s=(1.3, .9, .9), n=6, m=3)                          # a bird on the ridge
    S(-.22, -.35, 6.98, .2, 'sea', n=5, m=3)
    C(-.47, -.35, 6.97, .08, .2, 'sun', r2=0, n=4, axis='x')
    with at(.4, -.35, 6.75, ry=-.5): B(.25, 0, 0, .4, .22, .08, 'navy')


# ====================================================================== rooftop
@model('scenery', world='rooftop')
def chimney():
    B(0, 0, 0, 2.7, 2.1, .5, 'stone', bev=.08, angle=60)
    B(0, 0, .5, 2.2, 1.6, 4.2, 'brick')
    for z in (1.5, 2.6, 3.7): B(0, 0, z, 2.27, 1.67, .14, 'peach')
    B(0, 0, 4.7, 2.8, 2.2, .45, 'stone', bev=.1, angle=60)
    for s in (-1, 1):
        L(s * .65, 0, 5.15, [(.46, 0), (.38, .9), (.52, 1.0), (.52, 1.3), (.36, 1.3), (0, 1.15)],
          ['terracotta', 'terracotta', 'coral', 'coral', 'ink'], n=6, angle=75)


@model('scenery', world='rooftop')
def water_tank():
    for sx in (-1, 1):
        for sy in (-1, 1): B(sx * 1.2, sy * 1.2, 0, .34, .34, 2.6, 'slateDark')
    for s in (-1, 1): R((s * 1.2, -1.2, .3), (-s * 1.2, -1.2, 2.4), .1, 'slate', n=4, angle=100)
    R((1.2, -1.2, .3), (1.2, 1.2, 2.4), .1, 'slate', n=4, angle=100)
    R((-1.2, -1.2, .3), (-1.2, 1.2, 2.4), .1, 'slate', n=4, angle=100)
    B(0, 0, 2.6, 3.3, 3.3, .25, 'woodDark')
    st = ('wood', '#b9814f')
    L(0, 0, 2.85, [(1.6, 0), (1.6, .65), (1.6, .9), (1.6, 1.85), (1.6, 2.1), (1.6, 2.65), (1.95, 2.6), (.12, 3.9), (0, 3.9)],
      [st, 'slate', st, 'slate', st, 'plum', 'plum', 'plum'], n=10)
    S(0, 0, 6.85, .2, 'gold', n=4, m=2)


@model('scenery', world='rooftop')
def dish_antenna():
    B(0, 0, 0, 2.0, 1.8, .5, 'stone', bev=.08, angle=60)
    C(-.3, 0, .5, .22, 2.2, 'slate', n=6)
    with at(-.3, -.1, 2.9, rx=1.0, rz=.45):
        L(0, 0, -.25, [(0, 0), (1.1, .2), (1.9, .75), (1.8, .82), (1.0, .32), (0, .14)],
          ['stoneDark', 'stoneDark', 'coral', 'cream', 'cream'], n=10, angle=50)
        R((0, 0, -.1), (0, 0, 1.35), .08, 'slate', n=4)
        S(0, 0, 1.35, .24, 'sun', n=5, m=3)
    with at(.75, .5, 0, rz=.5):                                                      # TV aerial
        B(0, 0, .5, .18, .18, 5.6, 'slate')
        B(.1, 0, 5.5, 2.5, .16, .16, 'slate')
        for i, x in enumerate((-1.0, -.4, .2, .8, 1.3)): B(x, 0, 5.42, .16, 1.9 - i * .25, .16, 'steel')


@model('scenery', world='rooftop')
def skylight():
    P([(-1.7, 0), (1.9, 0), (1.9, 2.1)], -2.5, 2.5, 'slate', 'x')                    # a piece of roof slope
    B(0, -.45, 0, 2.5, 2.3, 2.3, 'cream')
    roof(0, -.45, 2.3, 2.5, 2.3, 1.05, 'roofBlue', wall='cream', ridge='y', over=.32, t=.24, end=.3)
    B(0, -1.6, .45, 1.9, .16, 1.6, 'white')
    B(0, -1.64, .57, 1.66, .16, 1.36, 'butter')
    B(0, -1.7, .57, .18, .14, 1.36, 'white')
    B(0, -1.68, 1.16, 1.66, .14, .18, 'white')
    C(0, -1.6, 2.72, .33, .12, 'butter', n=8, axis='y')


@model('scenery', world='rooftop')
def weather_vane():
    B(0, 0, 0, 1.9, 1.9, .9, 'stone', bev=.08, angle=60)
    B(0, 0, .9, 2.3, 2.3, 1.6, 'pine', top=(0, 0))
    R((0, 0, 2.3), (0, 0, 5.1), .11, 'slateDark', n=5)
    S(0, 0, 2.6, .32, 'gold', n=6, m=3)
    for rz in (0, pi / 2):
        with at(0, 0, 3.5, rz=rz + .3):
            B(0, 0, -.1, 2.5, .2, .2, 'slateDark', angle=100)
            for s in (-1, 1): S(s * 1.3, 0, 0, .24, 'gold', n=4, m=2)
    with at(0, 0, 4.45, rz=-.2):
        B(0, 0, -.1, 3.2, .2, .2, 'gold')
        P([(-2.3, 0), (-1.5, .5), (-1.5, -.5)], -.1, .1, 'gold', 'y')
        P([(1.3, 0), (2.0, .55), (2.0, -.55)], -.1, .1, 'gold', 'y')
    with at(0, 0, 5.0, rz=-.2):                                                      # the rooster
        P([(-.25, 0), (.3, 0), (.75, .35), (1.05, 1.1), (.7, .85), (.35, .75), (-.05, .8), (-.3, 1.25), (-.2, 1.5), (-.5, 1.45),
           (-.6, 1.2), (-.9, 1.1), (-.6, .95), (-.6, .45)], -.1, .1, 'sun', 'y')


@model('scenery', world='rooftop')
def clothes_line():
    for s in (-1, 1):
        B(s * 2.5, 0, 0, .6, .6, .3, 'stone')
        B(s * 2.5, 0, .3, .3, .3, 3.2, 'wood')
        B(s * 2.5, 0, 3.34, .38, 1.5, .26, 'wood')
    R((-2.4, 0, 3.66), (2.4, 0, 3.66), .06, 'cream', n=4, angle=100)
    with at(0, 0, 3.68, rx=.06):
        B(-1.75, 0, -1.7, .95, .1, 1.75, 'pink')
        B(-1.75, 0, -1.3, .99, .13, .3, 'cream')
        P([(-.95, 0), (-.05, 0), (.2, -.45), (0, -.65), (-.15, -.5), (-.15, -1.5), (-.85, -1.5), (-.85, -.5), (-1.0, -.65), (-1.2, -.45)],
          -.06, .06, 'sun', 'y')                                                     # shirt
        P([(.4, 0), (.75, 0), (.75, -.75), (1.0, -.85), (.95, -1.1), (.4, -1.05)], -.06, .06, 'lilac', 'y')   # sock
        B(1.75, 0, -1.95, 1.2, .1, 2.0, 'sky')
        B(1.75, 0, -1.0, 1.24, .13, .28, 'white')
