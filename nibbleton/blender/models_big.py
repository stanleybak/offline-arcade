"""Nibbleton models, tier 4: the landmarks swallowed at the end of a round."""
from math import pi, sin, cos
from kit import *


@model(4, 'Town houses', ['market', 'hilltop'])
def townhouse_a():
    bd = Body(0, 0, 6.4, 6.0)
    B(0, 0, 0, 6.5, 6.1, .3, 'stone')
    B(0, 0, .3, 6.4, 6.0, 3.0, 'cream', bev=.05)
    B(0, 0, 3.3, 6.4, 6.0, 5.2, 'pink', bev=.05)
    B(0, 0, 3.2, 6.6, 6.2, .22, 'white')
    B(0, 0, 8.4, 6.7, 6.3, .28, 'white')
    B(0, 0, 8.68, 6.5, 6.1, 1.8, 'slate', top=(.74, .72))
    B(0, 0, 10.48, 4.7, 4.3, .12, 'slateDark')
    for s in (-1, 1):
        B(s * 1.5, -2.72, 8.75, 1.15, .9, 1.05, 'white')
        B(s * 1.5, -2.72, 9.8, 1.35, 1.0, .35, 'slateDark', top=(.1, 1))
        B(s * 1.5, -3.18, 8.95, .7, .05, .7, 'glassDark')
        bd.panel('f', s * 1.95, .65, 2.0, 2.0, 'white', .05)
        bd.panel('f', s * 1.95, .75, 1.8, 1.8, 'glassDark', .08)
    B(-2.2, 1.4, 9.4, .75, .75, 2.0, 'brick'); B(-2.2, 1.4, 11.4, .9, .9, .15, 'stone')
    B(2.1, -.4, 9.4, .75, .75, 2.0, 'brick'); B(2.1, -.4, 11.4, .9, .9, .15, 'stone')
    bd.door('f', 0, .3, 1.1, 2.2, 'teal')
    stripes(-3.15, 3.15, 10, -4.0, 2.55, -3.0, 3.05, .09, 'coral', 'cream')
    bd.panel('f', 0, 3.5, 3.4, .6, 'butter', .08)
    for x in (-1.1, -.55, 0, .55, 1.1): B(x, -3.09, 3.7, .32, .03, .2, 'coral')
    for z in (4.5, 6.6):
        for u in (-2, 0, 2):
            bd.window('f', u, z, .95, 1.3, shut='teal', box='wood' if z < 5 else None)
            bd.window('b', u, z, .95, 1.3)
        for side in 'lr':
            for u in (-1.5, 1.5): bd.window(side, u, z, .95, 1.3)
    for u in (-2, 0, 2):
        for dx in (-.3, 0, .3): S(u + dx, -3.2, 4.47, .13, 'rose' if dx else 'butter', n=5, m=3)


@model(4, 'Town houses', ['market', 'hilltop', 'harbour'])
def townhouse_b():
    bd = Body(0, 0, 5.6, 6.2)
    B(0, 0, 0, 5.7, 6.3, .3, 'stone')
    B(0, 0, .3, 5.6, 6.2, 9.0, 'mint', bev=.05)
    step = [(-2.8, 9.3), (2.8, 9.3), (2.8, 10.1), (2.0, 10.1), (2.0, 10.9), (1.25, 10.9), (1.25, 11.7), (.5, 11.7), (.5, 12.5),
            (-.5, 12.5), (-.5, 11.7), (-1.25, 11.7), (-1.25, 10.9), (-2.0, 10.9), (-2.0, 10.1), (-2.8, 10.1)]
    for y in (-2.9, 2.9):
        P(step, y - .2, y + .2, 'mint', 'y')
        for x, z, w in ((0, 12.5, 1.0), (-.88, 11.7, .75), (.88, 11.7, .75), (-1.62, 10.9, .75), (1.62, 10.9, .75), (-2.4, 10.1, .8), (2.4, 10.1, .8)):
            B(x + (.05 if x > 0 else -.05 if x < 0 else 0), y, z, w + .1, .5, .12, 'white')
    roof(0, 0, 9.3, 5.6, 5.4, 2.5, 'roofRed', ridge='y', over=0, t=.2, end=0)
    B(1.9, 1.0, 10.0, .7, .7, 2.4, 'brick'); B(1.9, 1.0, 12.4, .85, .85, .15, 'stone')
    bd.door('f', -1.5, .3, 1.0, 2.2, 'coral')
    bd.panel('f', .9, .8, 2.6, 1.9, 'white', .05); bd.panel('f', .9, .9, 2.4, 1.7, 'glassDark', .08)
    bd.panel('f', 0, 3.05, 5.7, .2, 'white', .08)
    for z in (4.0, 6.5):
        for u in (-1.4, 1.4): bd.window('f', u, z, 1.0, 1.4, shut='white' if z > 5 else None)
        for side in 'lr':
            for u in (-1.6, 1.6): bd.window(side, u, z, 1.0, 1.4)
        for u in (-1.4, 1.4): bd.window('b', u, z, 1.0, 1.4)
    for side in 'lr':
        for u in (-1.6, 1.6): bd.window(side, u, 1.3, 1.0, 1.4)
    B(0, -3.5, 3.75, 4.4, .9, .14, 'white')
    rail([(-2.15, -3.1), (-2.15, -3.9), (2.15, -3.9), (2.15, -3.1)], 3.89, .75, 'navy', mid=True)
    for x in (-1.1, 0, 1.1): R((x, -3.9, 3.89), (x, -3.9, 4.64), .04, 'navy', n=4)
    C(0, -3.1, 10.75, .55, .1, 'white', n=12, axis='y'); C(0, -3.1, 10.75, .4, .18, 'glassDark', n=10, axis='y')
    R((2.3, -3.1, 3.1), (2.3, -4.0, 3.1), .04, 'dark', n=4)
    C(2.3, -3.7, 2.55, .42, .1, 'butter', n=12, axis='x'); C(2.3, -3.7, 2.55, .24, .14, 'coral', n=8, axis='x')
    R((2.3, -3.7, 2.95), (2.3, -3.7, 3.1), .02, 'dark', n=3)


@model(4, 'Windmills', ['orchard', 'hilltop'])
def windmill():
    L(0, 0, 0, [(3.0, 0), (3.0, .6), (2.85, .7)], 'stone', n=8, angle=20, phase=.5)
    L(0, 0, .7, [(2.8, 0), (1.75, 7.6)], 'cream', n=8, angle=20, phase=.5)
    rad = lambda z: (2.8 - 1.05 * (z - .7) / 7.6) * cos(pi / 8)
    L(0, 0, 3.2, [(2.3, -.3), (3.0, 0), (3.0, .15)], 'woodPale', n=8, phase=.5, angle=20)
    vt = [(2.9 * cos((i + .5) * pi / 4), 2.9 * sin((i + .5) * pi / 4)) for i in range(8)]
    rail(vt + [vt[0]], 3.35, .7, 'white')
    L(0, 0, 8.3, [(1.95, 0), (1.95, .3), (1.5, 1.2), (.7, 1.8), (0, 2.0)], ['white', 'coral', 'coral', 'coral'], n=10)
    C(0, -1.9, 8.9, .25, 1.7, 'woodDark', n=8, axis='y')
    S(0, -2.75, 8.9, .36, 'coral', n=8, m=4)
    for k in range(4):
        with at(0, -2.75, 8.9, ry=.35 + k * pi / 2):
            B(0, 0, 0, .17, .14, 5.3, 'woodDark')
            B(.56, 0, 1.1, .95, .05, 4.1, 'cream')
            for z in (1.1, 2.1, 3.1, 4.1, 5.12): B(.56, 0, z, 1.0, .1, .08, 'wood')
            B(1.04, 0, 1.1, .08, .1, 4.1, 'wood')
    B(0, -rad(.7) - .02, .7, 1.4, .4, 2.2, 'white'); B(0, -rad(.7) - .1, .7, 1.1, .4, 2.0, 'teal')
    for rz, z in ((0, 5.6), (pi / 2, 4.9), (-pi / 2, 4.9), (pi, 5.6), (pi / 4, 1.6), (-pi / 4, 1.6)):
        with at(rz=rz):
            B(0, -rad(z) + .02, z - .1, .85, .3, 1.2, 'white'); B(0, -rad(z) - .03, z, .62, .3, 1.0, 'glassDark')


@model(4, 'Clock towers', ['market', 'hilltop'], clock=15)
def clock_tower():
    B(0, 0, 0, 6.2, 6.2, .35, 'stone', bev=.05)
    B(0, 0, .35, 5.4, 5.4, .35, 'stone', bev=.05)
    bd = Body(0, 0, 3.8, 3.8)
    B(0, 0, .7, 3.8, 3.8, 9.3, 'peach', bev=.06)
    B(0, 0, .7, 4.05, 4.05, 1.2, 'sand', bev=.04)
    B(0, 0, 10.0, 4.4, 4.4, .35, 'white', bev=.05)
    B(0, 0, 10.35, 4.0, 4.0, 3.2, 'cream', bev=.05)
    B(0, 0, 13.55, 4.5, 4.5, .3, 'white', bev=.05)
    B(0, 0, 13.85, 4.3, 4.3, 3.1, 'tealDark', top=(.04, .04))
    S(0, 0, 17.05, .26, 'gold', n=8, m=4)
    R((0, 0, 17.0), (0, 0, 18.3), .05, 'gold', n=4)
    P([(-.7, 17.9), (.45, 17.9), (.45, 17.72), (.85, 18.0), (.45, 18.28), (.45, 18.1), (-.7, 18.1)], -.03, .03, 'gold', 'y')
    for k in range(4):
        with at(rz=k * pi / 2):
            C(0, -2.0, 11.95, 1.45, .2, 'teal', n=16, axis='y')
            C(0, -2.0, 11.95, 1.22, .3, 'white', n=16, axis='y')
            B(0, -2.17, 11.9, .12, .06, 1.0, 'dark')
            with at(0, -2.17, 11.95, ry=2.1): B(0, 0, -.05, .14, .06, .7, 'dark')
            for j in range(12):
                a = j * pi / 6
                B(1.0 * sin(a), -2.16, 11.95 + 1.0 * cos(a) - .06, .12, .04, .12, 'coral' if j % 3 == 0 else 'stoneDark')
            if k: bd.arch('f', 0, 3.0, .8, 1.7, 'glassDark', .07)
            bd.arch('f', 0, 6.4, .8, 1.7, 'glassDark', .07)
    bd.arch('f', 0, .7, 2.0, 3.0, 'white', .1); bd.arch('f', 0, .7, 1.5, 2.65, 'teal', .16)
    B(0, -2.35, .35, 2.2, 1.0, .18, 'stoneDark')


@model(4, 'Ferris wheels', ['fair'])
def ferris_wheel():
    Z = 7.5; RW = 6.2
    B(0, 0, 0, 13.2, 4.4, .3, 'stone', bev=.06)
    for s in (-1, 1):
        for sx in (-1, 1):
            R((sx * 3.2, s * 1.7, .3), (0, s * 1.05, Z), .17, 'white', n=5)
            B(sx * 3.2, s * 1.7, .3, .7, .7, .25, 'stoneDark')
        C(0, s * .78, Z, .85, .14, 'butter', n=12, axis='y')
        T(0, s * .7, Z, RW, .1, 'teal', n=24, m=4, axis='y')
        T(0, s * .7, Z, 3.3, .07, 'teal', n=16, m=3, axis='y')
        for i in range(12):
            a = i * pi / 6 + pi / 12
            R((0, s * .7, Z), (RW * cos(a), s * .7, Z + RW * sin(a)), .05, 'white', n=3)
    C(0, 0, Z, .3, 2.5, 'coral', n=8, axis='y')
    cols = ['coral', 'butter', 'mint', 'sky', 'pink', 'lilac']
    for i in range(12):
        a = i * pi / 6 + pi / 12; px, pz = RW * cos(a), Z + RW * sin(a)
        R((px, -.7, pz), (px, .7, pz), .05, 'metal', n=3)
        B(px, 0, pz - 1.08, .95, 1.0, .5, cols[i % 6], bev=.06)
        B(px, 0, pz - .32, 1.1, 1.15, .26, 'cream', top=(.3, .3))
        for s in (-1, 1): R((px, s * .44, pz - .6), (px, s * .44, pz - .3), .03, 'white', n=3)
    B(-5.3, -1.3, .3, 1.3, 1.3, 1.9, 'coral', bev=.04)
    B(-5.3, -1.95, 1.3, .8, .05, .6, 'glassDark')
    B(-5.3, -1.3, 2.2, 1.6, 1.6, .7, 'teal', top=(.1, .1))
    B(0, -2.35, 0, 2.4, .5, .15, 'stoneDark')


@model(4, 'Lighthouses', ['harbour'])
def lighthouse():
    L(0, 0, 0, [(4.4, 0), (4.3, .6), (3.7, 1.0), (0, 1.0)], ['stoneDark', 'stone', 'sand'], n=10, angle=30)
    for x, y, r, sd in ((3.3, -1.9, .75, 1), (-3.4, 1.4, .8, 2), (-2.2, -3.1, .6, 3), (1.2, 3.6, .7, 4)):
        K(x, y, .75, r, 'stoneDark', s=(1, 1, .8), seed=sd, jit=.2, sub=1, angle=0)
    L(0, 0, 1.0, [(2.65, 0), (2.65, .5), (2.3, .5)], 'stone', n=14)
    prof = [(2.3 - .75 * k / 5, 1.5 + k * 2.3) for k in range(6)]
    L(0, 0, 0, prof, ['coral', 'white', 'coral', 'white', 'coral'], n=14)
    L(0, 0, 13.0, [(1.6, 0), (2.4, .3), (2.4, .5), (1.4, .5)], 'slateDark', n=14)
    T(0, 0, 14.25, 2.3, .05, 'white', n=14, m=3)
    for i in range(7):
        a = i * 2 * pi / 7; R((2.3 * cos(a), 2.3 * sin(a), 13.5), (2.3 * cos(a), 2.3 * sin(a), 14.25), .04, 'white', n=3)
    L(0, 0, 13.5, [(1.3, 0), (1.3, .25)], 'white', n=10)
    L(0, 0, 13.75, [(1.2, 0), (1.2, 1.6)], 'butter', n=10)
    for i in range(5):
        a = i * 2 * pi / 5 + .3; R((1.22 * cos(a), 1.22 * sin(a), 13.75), (1.22 * cos(a), 1.22 * sin(a), 15.35), .06, 'white', n=4)
    L(0, 0, 15.35, [(1.5, 0), (1.5, .15), (.9, .8), (.2, 1.25), (.12, 1.5)], 'coral', n=10)
    S(0, 0, 17.0, .2, 'gold', n=6, m=4)
    B(0, -2.25, 1.5, 1.5, .5, 2.3, 'white'); B(0, -2.3, 1.5, 1.1, .5, 2.05, 'teal')
    B(0, -2.95, 1.0, 1.6, 1.0, .5, 'stone')
    rad = lambda z: 2.3 - .75 * (z - 1.5) / 11.5
    for rz, z in ((0, 6.2), (0, 10.4), (pi / 2, 4.4), (pi / 2, 8.6), (-pi / 2, 4.4), (-pi / 2, 8.6), (pi, 6.2)):
        with at(rz=rz):
            B(0, -rad(z) + .12, z - .1, .8, .3, 1.2, 'white'); B(0, -rad(z) + .07, z, .56, .3, 1.0, 'glassDark')
    hb = Body(2.9, .6, 1.6, 2.0)
    B(2.9, .6, 1.0, 1.6, 2.0, 1.6, 'cream', bev=.04)
    roof(2.9, .6, 2.6, 1.6, 2.0, .8, 'roofBlue', wall='cream', ridge='y', over=.15, t=.14, end=.15)
    hb.door('f', 0, 1.0, .6, 1.2, 'teal', step=None); hb.window('r', 0, 1.6, .6, .6)


@model(4, 'Ships', ['harbour'])
def ship():
    st = [(-8.2, .06, 4.3, 2.2, 4.0), (-6.6, 1.2, 3.7, .6, 3.3), (-4.0, 2.1, 3.2, 0, 2.9), (0, 2.3, 3.0, 0, 2.7),
          (4.5, 2.25, 3.0, 0, 2.7), (7.2, 1.8, 3.2, .5, 2.9), (8.2, 1.3, 3.4, 1.4, 3.1)]
    hull(st, 'white', 'navy', 'coral', 'white', 'white', 'woodPale', s=.35, bf=.9, gf=.08)
    t1 = Body(0, 3.0, 3.4, 5.0); t2 = Body(0, 2.4, 2.8, 3.0)
    B(0, 3.0, 2.7, 3.4, 5.0, 2.0, 'cream', bev=.06)
    B(0, 3.0, 4.7, 3.7, 5.3, .14, 'white')
    B(0, 2.4, 4.84, 2.8, 3.0, 1.5, 'cream', bev=.06)
    B(0, 2.4, 6.34, 3.2, 3.5, .16, 'teal', bev=.04)
    for side in 'lr':
        for u in (-1.8, -.9, 0, .9, 1.8): t1.panel(side, u, 3.5, .5, .5, 'glassDark', .04)
        t2.panel(side, 0, 5.4, 2.4, .6, 'glassDark', .04)
    for u in (-1, 0, 1): t1.panel('f', u, 3.5, .5, .5, 'glassDark', .04)
    t2.panel('f', 0, 5.4, 2.3, .6, 'glassDark', .04)
    L(0, 4.65, 4.84, [(.62, 0), (.56, 1.5), (.56, 1.9), (.62, 1.9), (.62, 2.4)], ['coral', 'butter', 'navy', 'navy'], n=10)
    R((0, -4.6, 2.9), (0, -4.6, 8.2), .1, 'woodPale', n=5)
    R((0, -4.6, 3.8), (0, -1.5, 5.2), .07, 'woodPale', n=4)
    R((0, -4.6, 8.0), (0, -8.0, 4.4), .02, 'dark', n=3)
    R((0, -4.6, 8.0), (0, 2.4, 8.0), .02, 'dark', n=3)
    R((0, 2.4, 6.4), (0, 2.4, 8.5), .07, 'woodPale', n=4)
    P([(2.45, 8.45), (3.5, 8.15), (2.45, 7.85)], -.02, .02, 'coral', 'x')
    B(0, -2.3, 2.75, 2.3, 2.3, .45, 'woodPale', bev=.04)
    B(-.5, -2.5, 3.2, .8, .8, .6, 'coral', bev=.03); B(.45, -2.0, 3.2, .7, .9, .5, 'mint', bev=.03)
    B(0, -5.9, 3.15, 1.3, 1.2, .35, 'woodPale', bev=.04)
    for s in (-1, 1):
        S(s * 1.45, 4.3, 5.1, .32, ['white', 'white', 'coral', 'coral'], s=(1, 2.6, .8), n=6, m=4)
        T(s * 1.72, 1.4, 3.6, .27, .09, 'coral', n=8, m=4, axis='x')
        T(s * 1.72, 4.9, 3.6, .27, .09, 'coral', n=8, m=4, axis='x')


@model(4, 'Big tops', ['fair'])
def big_top():
    L(0, 0, 0, [(7.4, 0), (7.4, 3.0)], [('coral', 'cream')], n=20, angle=30, phase=.5)
    L(0, 0, 3.0, [(7.7, -.3), (7.7, 0), (4.0, 2.4), (1.2, 4.6), (.3, 5.6), (.3, 6.0)],
      ['butter', ('cream', 'coral'), ('cream', 'coral'), ('cream', 'coral'), 'butter'], n=20, angle=30, phase=.5)
    S(0, 0, 9.15, .35, 'gold', n=8, m=4)
    R((0, 0, 9.0), (0, 0, 10.8), .06, 'white', n=4)
    P([(0, 10.75), (1.5, 10.4), (0, 10.05)], -.03, .03, 'teal', 'y')
    ap = 7.4 * cos(pi / 20)
    B(0, -ap, 0, 2.4, .3, 2.5, 'plum')
    P([(-1.2, 0), (-1.2, 2.5), (-.25, 2.5)], -ap - .26, -ap - .18, 'butter', 'y')
    P([(1.2, 0), (1.2, 2.5), (.25, 2.5)], -ap - .26, -ap - .18, 'butter', 'y')
    stripes(-1.7, 1.7, 4, -9.0, 2.35, -7.25, 3.0, .09, 'butter', 'coral')
    for s in (-1, 1):
        R((s * 1.6, -8.9, 0), (s * 1.6, -8.9, 2.35), .08, 'white', n=5)
        S(s * 1.6, -8.9, 2.6, .16, 'gold', n=6, m=3)
    for a in (.5, 2.64, 3.9, 5.5):
        x, y = 5.9 * cos(a), 5.9 * sin(a)
        R((x, y, 3.9), (x, y, 5.6), .05, 'white', n=4)
        P([(x, 5.55), (x + .9, 5.3), (x, 5.05)], y - .03, y + .03, 'teal' if a < 3 else 'butter', 'y')


@model(4, 'Halls', ['hilltop', 'market'])
def hall():
    bd = Body(0, 1.5, 8.0, 11.0)
    B(0, 1.5, 0, 8.2, 11.2, .4, 'stone')
    B(0, 1.5, .4, 8.0, 11.0, 5.0, 'cream', bev=.06)
    roof(0, 1.5, 5.4, 8.0, 11.0, 3.6, 'slate', wall='cream', ridge='y', over=.35, t=.25, end=.3)
    glass = ['butter', 'sky', 'pink', 'mint']
    for side in 'lr':
        for i, u in enumerate((-3.75, -1.25, 1.25, 3.75)):
            bd.arch(side, u, 1.5, 1.5, 3.2, 'white', .06); bd.arch(side, u, 1.7, 1.1, 2.8, glass[i], .1)
    for s in (-1, 1):
        for y in (-3.5, -1.0, 1.5, 4.0, 6.5): B(s * 4.15, y, .4, .55, .6, 3.8, 'stone', top=(.45, 1))
    bt = Body(0, -5.2, 4.2, 4.2)
    B(0, -5.2, 0, 4.4, 4.4, .4, 'stone')
    B(0, -5.2, .4, 4.2, 4.2, 10.6, 'cream', bev=.06)
    B(0, -5.2, 7.4, 4.4, 4.4, .3, 'white')
    B(0, -5.2, 11.0, 4.6, 4.6, .35, 'white', bev=.05)
    bt.arch('f', 0, .4, 2.1, 3.3, 'white', .1); bt.arch('f', 0, .4, 1.6, 2.95, 'coral', .16)
    B(0, -7.6, 0, 2.6, .7, .2, 'stoneDark')
    bt.disc('f', 0, 5.6, 1.05, 'white', .08, n=14); bt.disc('f', 0, 5.6, .82, 'butter', .12, n=12); bt.disc('f', 0, 5.6, .36, 'sky', .16, n=8)
    for side in 'fblr': bt.arch(side, 0, 8.2, 1.2, 2.1, 'slateDark', .07)
    B(0, -5.2, 11.35, 4.2, 4.2, 6.6, 'copper', top=(.03, .03))
    for sx in (-1, 1):
        for sy in (-1, 1): B(sx * 1.95, -5.2 + sy * 1.95, 11.35, .55, .55, 1.5, 'white', top=(.1, .1))
    R((0, -5.2, 17.8), (0, -5.2, 19.3), .05, 'gold', n=4)
    S(0, -5.2, 18.0, .22, 'gold', n=6, m=4)
    P([(-.7, 18.85), (.45, 18.85), (.45, 18.67), (.85, 18.95), (.45, 19.23), (.45, 19.05), (-.7, 19.05)], -5.23, -5.17, 'gold', 'y')
    R((-.45, -5.2, 18.45), (.45, -5.2, 18.45), .03, 'gold', n=3); R((0, -5.65, 18.45), (0, -4.75, 18.45), .03, 'gold', n=3)
    L(0, 7.0, 0, [(2.6, 0), (2.6, 4.4), (0, 5.8)], ['cream', 'slate'], n=10)
