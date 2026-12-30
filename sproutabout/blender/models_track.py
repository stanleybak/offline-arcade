"""Sproutabout: the things on the path (seed packets, compost gates, watering can, shears, snail, lily pads, bee, hedge, pinwheel)."""
from math import pi, sin, cos, atan2, sqrt
from kit import *
from parts import *


@model('track', keep=True)
def packet():
    B(0, 0, -.23, .36, .07, .46, 'paper', bev=.028)
    B(0, 0, .09, .366, .076, .1, 'teal', bev=.012)
    for s in (-1, 1):
        y = s * .036
        with at(0, y, -.06, rx=pi / 2): S(0, 0, 0, .055, 'sun', s=(1, 1, .3), n=8, m=2)
        for i in range(5):
            a = 2 * pi * i / 5 + pi / 2
            with at(.086 * cos(a), y, -.06 + .086 * sin(a), rx=pi / 2): S(0, 0, 0, .047, 'rose', s=(1, 1, .22), n=8, m=2)
        S(0, y, -.185, .03, 'leaf', s=(.5, .25, 1.4), n=4, m=2, angle=180)


@model('track')
def gate_frame():
    for s in (-1, 1):
        column(s * 1.0, 0, 0, [(.085, 0), (.085, .2), (.08, .22), (.08, 2.27), (.06, 2.3)], ['woodDark', 'woodDark', 'wood', 'wood'], ch=.028)
        for z in (2.12, 2.28): C(s * 1.0, 0, z, .022, .28, 'metalDark', n=5, axis='y')
    for z, c in ((2.12, 'woodPale'), (2.28, 'wood')):
        for y in (-.105, .105):
            beam((-1.15, y, z), (1.15, y, z), .14, .055, c if y < 0 else ('wood' if c == 'woodPale' else 'woodPale'), ch=.018)
    K(-.3, 0, 2.36, .3, 'soil', s=(1.6, .42, .5), seed=1, sub=1)
    K(.38, .0, 2.34, .28, 'soilDark', s=(1.7, .42, .5), seed=2, sub=1)
    K(.05, 0, 2.42, .24, 'soilLight', s=(1.5, .4, .55), seed=3, sub=1)
    leaf(-.5, -.02, 2.42, .34, .2, 2.6, .9, 'leaf', 'leafDark', .9)
    leaf(.2, .0, 2.5, .32, .19, .5, 1.1, 'leafLight', 'leaf', .9)
    leaf(.62, .02, 2.4, .3, .18, .2, .5, 'moss', 'olive', .8)
    S(-.08, -.08, 2.5, .07, 'coral', s=(1, 1, .8), n=6, m=3)                    # a bit of peel in the compost


@model('track', keep=True)
def can():
    L(0, 0, -.45, [(.33, 0), (.385, .04), (.4, .14), (.4, .17), (.405, .45), (.39, .74), (.385, .77), (.395, .86), (.375, .9), (.33, .9), (.32, .82), (0, .82)],
      ['cream', 'cream', 'cream', 'sea', 'sea', 'sea', 'cream', 'cream', 'cream', 'navy', 'water'], n=12)
    with at(0, -.33, -.22, rx=.85):
        L(0, 0, 0, [(.12, 0), (.075, .86), (.07, .92)], 'sea', n=8)
        L(0, 0, .9, [(.07, 0), (.17, .13), (.185, .17), (.16, .19), (0, .2)], ['cream', 'cream', 'cream', 'metal'], n=10)
        S(0, 0, 1.1, .024, 'dark', n=4, m=2)
        for i in range(6): S(.095 * cos(i * pi / 3), .095 * sin(i * pi / 3), 1.09, .024, 'dark', n=4, m=2)
    T(0, .36, .02, .33, .045, 'cream', n=12, m=5, axis='x', arc=.5)                 # back handle
    with at(0, 0, .4, rx=pi / 2): T(0, 0, 0, .34, .04, 'cream', n=12, m=5, axis='x', arc=.5)   # carrying handle over the top
    R((0, -.36, .3), (0, -.74, .2), .028, 'cream', n=5)
    S(-.2, -.3, .12, .1, 'sky', s=(1, .5, 1.6), n=5, m=3)                           # enamel highlight


@model('track', keep=True)
def shear_half():
    P([(0, -.1), (.2, -.14), (.235, .1), (.215, .5), (.165, .9), (.09, 1.25), (0, 1.5)], -.028, .028, 'steel', 'y', bev=.012)
    P([(.12, -.13), (.2, -.14), (.235, .1), (.215, .5), (.165, .9), (.125, 1.1), (.135, .5), (.14, .05)], -.04, .04, 'metal', 'y')
    C(0, 0, 0, .14, .09, 'metal', n=10, axis='y')
    C(0, 0, 0, .07, .14, 'metalDark', n=8, axis='y')
    tube([(.1, 0, -.08), (.2, 0, -.32), (.25, 0, -.48)], .05, 'metal', n=6)
    with at(.235, 0, -.44, ry=2.776):
        L(0, 0, 0, [(.045, 0), (.082, .04), (.09, .3), (.078, .5), (.095, .55), (.085, .62), (0, .65)], ['red', 'red', 'red', 'cherry', 'cherry', 'cherry'], n=8, angle=60)


@model('track')
def snail():
    S(0, .05, .045, .1, 'snailDark', s=(2.6, 4.3, .45), n=9, m=3)
    S(0, .05, .1, .1, 'snail', s=(2.25, 4.0, 1.0), n=9, m=4)
    tube([(0, -.2, .12), (0, -.32, .3), (0, -.36, .42)], .12, 'snail', n=7, r2=.11, joints=False)
    S(0, -.37, .44, .135, 'snail', n=8, m=5)
    for s in (-1, 1):
        R((s * .06, -.38, .52), (s * .11, -.4, .69), .028, 'snail', n=5)
        S(s * .09, -.47, .4, .032, 'pink', s=(1, .5, .8), n=5, m=2)
        R((s * .05, -.47, .36), (s * .08, -.55, .33), .016, 'snail', n=4)
        pts = []
        for i in range(9):
            t = i / 8; ang = t * 2.1 * 2 * pi + 2.2; rr = .25 * (1 - .88 * t)
            pts.append((s * (.6 * sqrt(max(.31 ** 2 - rr ** 2, 0)) + .014), .12 + rr * cos(ang), .43 + rr * sin(ang)))
        tube(pts, .024, 'shellDark', n=3, joints=False)
    eyes(.11, -.41, .71, .07, n=7, m=4)
    smile(0, -.5, .435, .11, .03, r=.011, curve=.02, k=4)
    S(0, .12, .43, .31, 'shell', s=(.6, 1, 1), n=10, m=6)
    T(0, .12, .43, .272, .055, 'shellDark', n=10, m=4, axis='x')


@model('track', keep=True)
def lilypad():
    n = 22; na = .6; a0 = .2
    pts = [(.14 * cos(na), .14 * sin(na))] + [(cos(na + a0 + (2 * pi - 2 * a0) * i / n), sin(na + a0 + (2 * pi - 2 * a0) * i / n)) for i in range(n + 1)]
    P(pts, -.1, 0, 'leafDark', 'z', angle=40, cap='leaf')
    with at(0, 0, -.02, rz=na + a0): T(0, 0, 0, .955, .045, 'leafLight', n=22, m=3, arc=(2 * pi - 2 * a0) / (2 * pi))
    for i in range(7):
        a = na + .55 + (2 * pi - 1.1) * i / 6
        R((.1 * cos(a), .1 * sin(a), -.004), (.86 * cos(a), .86 * sin(a), -.006), .024, 'leafLight', n=3, r2=.012)
    S(0, 0, 0, .13, 'leafLight', s=(1, 1, .14), n=7, m=2)


@model('track')
def lily():
    S(0, 0, .02, .16, 'leafDark', s=(1, 1, .2), n=8, m=2)
    for i in range(8): leaf(0, 0, .03, .37, .21, 2 * pi * i / 8, .3, 'pink', 'rose', -.6, k=4, p=.9, cup=-.4, th=.12)
    for i in range(6): leaf(0, 0, .06, .34, .18, 2 * pi * (i + .5) / 6, .95, 'white', 'pink', -.35, k=4, p=.9, cup=-.4, th=.12)
    S(0, 0, .12, .085, 'sun', s=(1, 1, .9), n=7, m=3)
    for i in range(5): S(.07 * cos(i * 1.257), .07 * sin(i * 1.257), .19, .025, 'orange', n=4, m=2)


@model('track', keep=True)
def bee():
    with at(0, .03, 0, rx=pi / 2):
        S(0, 0, 0, .155, ['beeK', 'beeY', 'beeK', 'beeY', 'beeK', 'beeY', 'beeY'], s=(1, 1, 1.42), n=10, m=7)
    with at(0, .22, 0, rx=-pi / 2): L(0, 0, 0, [(.045, 0), (0, .09)], 'beeK', n=5)
    S(0, -.2, .025, .125, 'beeK', n=9, m=5)
    eyes(.062, -.275, .045, .058, pr=.5, n=7, m=4)
    smile(0, -.325, -.02, .07, .02, r=.009, col='beeY', k=2)
    for s in (-1, 1):
        S(s * .085, -.275, -.02, .022, 'pink', s=(1, .5, .8), n=4, m=2)
        R((s * .045, -.2, .13), (s * .085, -.28, .235), .011, 'beeK', n=4)
        S(s * .085, -.28, .24, .024, 'beeK', n=5, m=3)
        with at(s * .05, -.01, .11, rz=s * .3, ry=-s * .6): S(s * .17, 0, 0, .17, 'wing', s=(1, .56, .1), n=8, m=3)
        with at(s * .05, .06, .1, rz=s * .95, ry=-s * .4): S(s * .13, 0, 0, .125, 'wing', s=(1, .56, .1), n=7, m=3)
        for y in (-.07, .03, .13): R((s * .09, y, -.1), (s * .14, y - .015, -.19), .012, 'beeK', n=3)


@model('track', keep=True, ground=True)
def hedge():
    hedge_block([(-.21, 0), (-.225, .45), (-.225, .88), (-.19, 1.07), (-.105, 1.19), (0, 1.22), (.105, 1.19), (.19, 1.07), (.225, .88), (.225, .45), (.21, 0)],
                -1, 1, 8, ['leafDark'], jit=.03, seed=5, w=(1,))
    rnd = random.Random(5)
    for i in range(13):
        y = -.8 + 1.6 * ((i * 5) % 13) / 12; c = ('leaf', 'leafLight')[i % 2]; r = .1 + .04 * rnd.random()
        if i % 3 == 2: lump(rnd.uniform(-.08, .08), y, 1.18, r * 1.2, c, s=(1.0, 1.3, .45), seed=i, n=6, m=3, jit=.15)
        else:
            s = 1 if i % 2 else -1
            lump(s * .2, y, rnd.uniform(.25, .95), r * 1.2, c, s=(.42, 1.2, 1), seed=i, n=6, m=3, jit=.15)
    for i in range(6):
        s = 1 if i % 2 else -1; y = -.75 + i * .3
        S(s * .24, y, .3 + .55 * rnd.random(), .035, 'white' if i % 3 else 'butter', n=4, m=2)


@model('track', keep=True)
def pinwheel():
    cols = ['coral', 'sun', 'teal', 'lilac']
    for i in range(8):
        with at(0, 0, 0, ry=i * pi / 4):
            with at(0, 0, 0, rx=.3):
                P([(.04, -.03), (.42, -.04), (.75, 0), (.71, .16), (.54, .29), (.3, .3), (.1, .17)], -.02, .02, cols[i % 4], 'y')
    C(0, 0, 0, .11, .2, 'cream', n=10, axis='y')
    S(0, -.1, 0, .075, 'sun', s=(1, .6, 1), n=7, m=3)


@model('track')
def pinpole():
    L(0, 0, 0, [(.1, 0), (.08, .06), (.074, .8), (.068, 1.6), (.06, 2.44), (.09, 2.46), (.09, 2.55), (.05, 2.6), (0, 2.6)],
      ['woodDark', 'wood', 'woodPale', 'wood', 'cream', 'cream', 'cream', 'cream'], n=8)
