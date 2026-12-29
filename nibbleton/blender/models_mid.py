"""Nibbleton models, tiers 2 and 3: trees, cars, stalls, boats, small buildings."""
from math import pi, sin, cos
from kit import *


# ====================================================================== tier 2 (fit 1 to 2 m)
@model(2, 'Apple trees', ['orchard', 'hilltop'])
def apple_tree():
    L(0, 0, 0, [(.34, 0), (.22, .4), (.18, 1.5), (.13, 2.1)], 'wood', n=7)
    R((0, 0, 1.3), (.65, .1, 2.2), .11, 'wood', n=5, r2=.06)
    R((0, 0, 1.4), (-.6, -.2, 2.3), .11, 'wood', n=5, r2=.06)
    blobs = [(0, 0, 2.95, 1.15, 'leaf'), (-.72, -.25, 2.5, .85, 'leafDark'), (.75, .2, 2.45, .85, 'leafDark'),
             (.15, .62, 2.6, .8, 'leaf'), (.1, -.6, 3.0, .78, 'leafLight'), (-.3, .3, 3.5, .7, 'leafLight')]
    for i, (x, y, z, r, c) in enumerate(blobs): K(x, y, z, r, c, s=(1, 1, .85), seed=i + 20, jit=.1)
    for b, az, el in [(1, 3.6, .1), (1, 4.5, -.2), (4, 4.4, .0), (4, 5.3, .5), (2, 5.6, -.1), (2, .3, .3), (0, 4.7, .9),
                      (5, 3.4, .5), (3, 1.4, .2), (3, 2.3, .5), (0, .8, .8), (1, 2.6, .4), (4, 3.5, .6)]:
        x, y, z, r, _ = blobs[b]
        S(x + r * cos(el) * cos(az), y + r * cos(el) * sin(az), z + r * .85 * sin(el), .14, 'red', n=6, m=4)


@model(2, 'Pines', ['orchard', 'hilltop'])
def pine():
    L(0, 0, 0, [(.22, 0), (.16, 1.0)], 'woodDark', n=6)
    for i, (z, r, h) in enumerate([(.7, 1.3, 1.6), (1.65, 1.05, 1.5), (2.6, .8, 1.4), (3.45, .56, 1.45)]):
        L(0, 0, z, [(r * .3, .14), (r, 0), (r * .5, h * .55), (0, h)], 'pine' if i % 2 == 0 else 'pineLight', n=9, angle=50, phase=i * .5)


def _car(body, roofc, extra):
    prof = [(-1.5, .3), (-1.56, .5), (-1.46, .74), (-.75, .84), (1.05, .84), (1.47, .76), (1.56, .5), (1.5, .3)]
    P(prof, -.76, .76, body, 'x', angle=50, bev=.06)
    B(0, .12, .82, 1.4, 1.55, .5, 'glassDark', top=(.84, .74))
    B(0, .12, 1.3, 1.24, 1.22, .09, roofc, bev=.03)
    for sx in (-1, 1):
        for sy in (-1, 1):
            R((sx * .68, .12 + sy * .76, .84), (sx * .58, .12 + sy * .57, 1.32), .055, body, n=4)
            wheel(sx * .72, sy * .95, .32, .32, .26)
        S(sx * .5, -1.5, .6, .12, 'butter', s=(1, .5, 1), n=8, m=4)
        B(sx * .52, 1.54, .56, .24, .05, .11, 'red')
    B(0, -1.55, .28, 1.45, .14, .15, 'cream', bev=.03)
    B(0, 1.55, .28, 1.45, .14, .15, 'cream', bev=.03)
    B(0, -1.55, .5, .5, .04, .1, 'dark')
    if extra == 'surf':
        for y in (-.25, .5): B(0, y, 1.39, 1.25, .06, .06, 'metal')
        S(0, .12, 1.5, 1, 'butter', s=(.27, 1.1, .05), n=8, m=5)
        B(0, .12, 1.54, .08, 1.6, .02, 'coral')
    else:
        for y in (-.25, .5): B(0, y, 1.39, 1.25, .06, .06, 'metal')
        B(-.2, .1, 1.45, .6, .8, .26, 'plum', bev=.03)
        B(.32, .25, 1.45, .36, .5, .2, 'sand', bev=.03)


@model(2, 'Cars', ['market', 'fair', 'hilltop'])
def car_coral(): _car('coral', 'cream', 'luggage')


@model(2, 'Cars', ['market', 'harbour', 'fair'])
def car_teal(): _car('teal', 'cream', 'surf')


def _stall(aw, goods):
    B(0, 0, 0, 2.3, .95, .85, 'woodPale', bev=.03)
    B(0, -.49, .08, 2.3, .04, .62, aw)
    for s in (-1, 1):
        B(s * 1.17, -.85, 0, .09, .09, 2.02, 'white')
        B(s * 1.17, .72, 0, .09, .09, 2.5, 'white')
    stripes(-1.3, 1.3, 8, -1.02, 2.0, .86, 2.56, .07, aw, 'cream')
    for i in range(8):
        B(-1.3 + (i + .5) * .325, -1.02, 1.74 if i % 2 else 1.82, .325, .05, .28 if i % 2 else .2, 'cream' if i % 2 else aw)
    if goods == 'fruit':
        for k, c in enumerate(('red', 'orange', 'leafLight')):
            x = (k - 1) * .72
            B(x, -.05, .85, .64, .66, .13, 'wood')
            for i in range(3):
                for j in range(2): S(x + (i - 1) * .2, -.05 + (j - .5) * .3, 1.0, .12, c, n=6, m=3)
    else:
        for k, c in enumerate(('rose', 'butter', 'lilac', 'white')):
            x = (k - 1.5) * .54
            L(x, -.05, .85, [(.14, 0), (.2, .32), (.17, .32)], 'metal', n=8)
            K(x, -.05, 1.3, .25, c, s=(1, 1, .8), seed=k + 3, jit=.18, sub=1, angle=0)
            K(x, -.05, 1.17, .22, 'leafDark', s=(1.1, 1.1, .5), seed=k, sub=1)


@model(2, 'Market stalls', ['market', 'orchard'])
def stall_coral(): _stall('coral', 'fruit')


@model(2, 'Market stalls', ['market', 'fair', 'harbour'])
def stall_teal(): _stall('teal', 'flowers')


@model(2, 'Lamp posts', ['market', 'harbour', 'fair', 'hilltop'])
def lamp_post():
    L(0, 0, 0, [(.32, 0), (.32, .12), (.21, .18), (.17, .6), (.1, .7)], ['stone', 'stone', 'teal', 'teal'], n=8)
    L(0, 0, .7, [(.085, 0), (.065, 2.9), (.11, 2.95), (.11, 3.05), (0, 3.3)], 'teal', n=6)
    for s in (-1, 1):
        R((0, 0, 3.3), (s * .95, 0, 3.6), .045, 'teal', n=4)
        R((s * .95, 0, 3.62), (s * .95, 0, 3.4), .025, 'teal', n=4)
        B(s * .95, 0, 2.98, .2, .2, .36, 'butter', top=(1.45, 1.45))
        B(s * .95, 0, 3.34, .36, .36, .12, 'teal', top=(.2, .2))
        R((0, 0, 2.2), (s * .55, 0, 2.42), .035, 'teal', n=4)
        R((s * .55, 0, 2.42), (s * .55, 0, 2.2), .015, 'dark', n=3)
        L(s * .55, 0, 1.9, [(.09, 0), (.21, .2)], 'wood', n=8)
        K(s * .55, 0, 2.17, .23, 'leaf', s=(1, 1, .7), seed=s + 5, sub=1)
        for a in (0, 2.1, 4.2): S(s * .55 + .17 * cos(a), .17 * sin(a), 2.27, .08, 'rose', n=5, m=3)


@model(2, 'Rowing boats', ['harbour'])
def rowing_boat():
    st = [(-1.6, .04, .68, .42, .62), (-1.15, .4, .6, .1, .26), (-.4, .62, .54, 0, .15), (.6, .62, .54, 0, .15),
          (1.4, .48, .57, .08, .2), (1.6, .42, .59, .16, .26)]
    hull(st, 'coral', 'white', 'white', 'woodPale', 'sky', 'woodPale', s=.12)
    B(0, -.55, .4, 1.0, .22, .05, 'wood'); B(0, .45, .4, 1.1, .22, .05, 'wood'); B(0, 1.3, .42, .8, .3, .05, 'wood')
    for s in (-1, 1):
        R((s * .22, -1.0, .47), (s * .3, 1.0, .5), .03, 'woodPale', n=4)
        B(s * .31, 1.2, .47, .15, .42, .03, 'coral')
        B(s * .6, -.05, .54, .05, .05, .1, 'dark')


@model(2, 'Sheds', ['orchard', 'hilltop', 'harbour'])
def shed():
    bd = Body(0, 0, 2.4, 2.0)
    B(0, 0, 0, 2.4, 2.0, 2.0, 'mint', bev=.04)
    roof(0, 0, 2.0, 2.4, 2.0, .75, 'slate', wall='mint', ridge='x', over=.2, t=.14, end=.2)
    bd.door('f', -.5, 0, .8, 1.6, 'coral', step=None)
    bd.window('f', .6, 1.0, .62, .6, box='wood')
    for dx in (-.2, 0, .2): S(.6 + dx, -1.15, .95, .09, 'rose' if dx else 'butter', n=5, m=3)
    bd.window('r', 0, 1.0, .7, .6)
    L(-1.0, -1.25, 0, [(.13, 0), (.19, .26), (.15, .26)], 'terracotta', n=8)
    K(-1.0, -1.25, .38, .2, 'leaf', seed=4, sub=1)
    R((1.05, -1.1, 0), (1.12, -1.02, 1.3), .03, 'wood', n=4)
    B(1.05, -1.1, 0, .2, .04, .28, 'metal')


@model(2, 'Ticket booths', ['fair', 'harbour'])
def ticket_booth():
    bd = Body(0, 0, 1.5, 1.5)
    B(0, 0, 0, 1.5, 1.5, .95, 'coral', bev=.04)
    B(0, 0, .95, 1.44, 1.44, 1.3, 'cream')
    for sx in (-1, 1):
        for sy in (-1, 1): B(sx * .7, sy * .7, .95, .14, .14, 1.3, 'coral')
        bd.panel('f', sx * .4, .12, .22, .7, 'cream', .03)
    bd.panel('f', 0, 1.12, .95, .85, 'glassDark', .03)
    B(0, -.82, .95, 1.15, .3, .08, 'woodPale')
    B(0, 0, 2.25, 2.0, 2.0, .12, 'teal')
    B(0, 0, 2.37, 1.9, 1.9, .9, 'teal', top=(.08, .08))
    S(0, 0, 3.36, .13, 'gold', n=6, m=4)
    tk = [(-.62, 0), (.62, 0), (.62, .15), (.54, .23), (.62, .31), (.62, .46), (-.62, .46), (-.62, .31), (-.54, .23), (-.62, .15)]
    P([(u, v + 2.3) for u, v in tk], -1.08, -1.0, 'butter', 'y')
    for x in (-.3, 0, .3): B(x, -1.09, 2.47, .2, .03, .12, 'coral')


@model(2, 'Hay wagons', ['orchard'])
def hay_wagon():
    B(0, 0, .72, 1.5, 2.5, .12, 'wood')
    for sx in (-1, 1):
        for sy in (-1, 1):
            spoked(sx * .8, sy * .85, .44, .44, axis='x', n=10)
            B(sx * .7, sy * 1.2, .84, .07, .07, .85, 'woodDark')
        R((sx * .7, -1.2, 1.6), (sx * .7, 1.2, 1.6), .035, 'woodDark', n=4)
    for y in (-.85, .85): R((-.8, y, .44), (.8, y, .44), .04, 'woodDark', n=5)
    for y in (-1.2, 1.2):
        for z in (1.25, 1.65): R((-.7, y, z), (.7, y, z), .035, 'woodDark', n=4)
    K(0, 0, 1.3, .82, 'hay', s=(.85, 1.4, .75), seed=11, jit=.14)
    K(0, .25, 1.75, .5, 'hayDark', s=(1, 1.3, .6), seed=12, jit=.16)
    R((0, -1.25, .6), (0, -1.9, .36), .045, 'wood', n=5)
    R((-.25, -1.9, .36), (.25, -1.9, .36), .04, 'wood', n=5)


@model(2, 'Ice-cream carts', ['harbour', 'fair', 'market'])
def icecream_cart():
    bd = Body(0, 0, 1.6, .9)
    B(0, 0, .4, 1.6, .9, .75, 'pink', bev=.05)
    bd.panel('f', 0, .55, 1.3, .42, 'cream', .03)
    for x in (-.35, .35): B(x, 0, 1.15, .5, .6, .05, 'metal', bev=.015)
    for s in (-1, 1):
        spoked(.3, s * .52, .4, .4, tyre='cream', hub='rose', axis='y', n=10)
        R((.8, s * .35, 1.0), (1.05, s * .35, 1.12), .03, 'metal', n=4)
    R((1.05, -.35, 1.12), (1.05, .35, 1.12), .03, 'metal', n=4)
    wheel(-.6, 0, .16, .16, .1, axis='y', n=8)
    B(-.6, 0, .16, .06, .06, .3, 'metal')
    R((.15, 0, 1.15), (.15, 0, 2.6), .035, 'white', n=5)
    L(.15, 0, 2.15, [(1.05, 0), (1.0, .08), (.5, .4), (0, .55)], [('mint', 'cream')] * 3, n=10)
    L(-.58, 0, 1.15, [(.03, 0), (.17, .45)], 'woodPale', n=8)
    S(-.58, 0, 1.68, .2, 'rose', n=8, m=4)
    S(-.58, 0, 1.92, .15, 'cream', n=6, m=4)
    S(-.58, 0, 2.09, .06, 'red', n=5, m=3)


# ====================================================================== tier 3 (fit 2 to 4 m)
@model(3, 'Vans', ['market', 'harbour', 'fair'])
def van():
    prof = [(-2.2, .35), (-2.3, .8), (-2.2, 1.2), (-1.75, 2.1), (-1.45, 2.25), (2.1, 2.25), (2.28, 2.05), (2.28, .35)]
    P(prof, -1, 1, 'cream', 'x', angle=50, bev=.07)
    bd = Body(0, 0, 2.0, 4.56)
    nx, nz = -.894, .447
    a, b = (-2.155, 1.29), (-1.786, 2.028)
    P([(a[0] - .03 * nx, a[1] - .03 * nz), (b[0] - .03 * nx, b[1] - .03 * nz), (b[0] + .05 * nx, b[1] + .05 * nz), (a[0] + .05 * nx, a[1] + .05 * nz)],
      -.85, .85, 'glassDark', 'x')
    for side, k in (('l', 1), ('r', -1)):
        bd.panel(side, 0, .4, 4.3, .45, 'teal', .03)
        bd.panel(side, k * 1.2, 1.35, .75, .6, 'glassDark', .04)
        bd.disc(side, k * -.7, 1.55, .52, 'coral', .04, n=14)
        bd.disc(side, k * -.7, 1.55, .3, 'butter', .07, n=10)
    for sx in (-1, 1):
        for sy in (-1, 1): wheel(sx * .93, sy * 1.4, .4, .4, .3)
        S(sx * .65, -2.27, .85, .15, 'butter', s=(1, .4, 1), n=8, m=4)
        B(sx * .7, 2.28, .8, .25, .05, .14, 'red')
    B(0, -2.3, .3, 1.95, .16, .18, 'stoneDark', bev=.03)
    B(0, 2.3, .3, 1.95, .16, .18, 'stoneDark', bev=.03)
    B(0, -2.3, .72, .7, .05, .16, 'dark')
    B(0, 2.29, .6, .04, .03, 1.5, 'stoneDark')
    C(0, .5, 2.25, .08, .35, 'metal', n=6)
    with at(0, .5, 3.05, rx=1.0):
        T(0, 0, 0, .5, .25, 'peach', n=12, m=6)
        T(0, 0, .09, .5, .2, 'rose', n=12, m=6)


@model(3, 'Kiosks', ['market', 'fair', 'harbour'])
def kiosk():
    L(0, 0, 0, [(1.75, 0), (1.75, .25), (1.6, .3), (1.6, 1.0), (1.7, 1.0), (1.7, 1.12), (1.55, 1.12), (1.55, 2.5), (1.72, 2.55), (1.72, 2.75)],
      ['stone', 'stone', 'mint', 'woodPale', 'woodPale', 'woodPale', 'cream', 'teal', 'teal'], n=8, angle=20, phase=.5)
    ap = 1.55 * cos(pi / 8)
    for rz in (-pi / 4, 0, pi / 4):
        with at(rz=rz): B(0, -ap, 1.3, .85, .1, 1.0, 'glassDark')
    for rz, c in ((pi / 2, 'pink'), (3 * pi / 4, 'butter'), (pi, 'lilac'), (-3 * pi / 4, 'butter'), (-pi / 2, 'pink')):
        with at(rz=rz):
            B(0, -ap, 1.3, .8, .08, 1.0, c)
            B(0, -ap, 1.75, .5, .12, .12, 'coral')
    L(0, 0, 2.75, [(2.3, 0), (2.3, .12), (1.5, .6), (.9, 1.25), (.35, 1.55), (.14, 1.65), (.14, 1.85)],
      ['butter', ('teal', 'cream'), ('teal', 'cream'), ('teal', 'cream'), ('teal', 'cream'), 'gold'], n=8, phase=.5, angle=35)
    S(0, 0, 4.74, .2, 'gold', n=8, m=4)


@model(3, 'Fountains', ['market', 'hilltop'])
def fountain():
    L(0, 0, 0, [(2.75, 0), (2.75, .5), (2.6, .62), (2.4, .62), (2.4, .45), (0, .45)], ['stone', 'stone', 'stone', 'stoneDark', 'water'], n=16)
    L(0, 0, .45, [(.5, 0), (.35, .3), (.3, 1.1), (.5, 1.25)], 'stone', n=8)
    L(0, 0, 1.65, [(.4, 0), (1.2, .3), (1.25, .42), (1.1, .42), (1.05, .34), (0, .34)], ['stone', 'stone', 'stone', 'stoneDark', 'water'], n=12)
    L(0, 0, 1.99, [(.18, 0), (.14, .5), (.3, .62)], 'stone', n=8)
    S(0, 0, 2.82, .26, 'gold', n=8, m=5)
    for k in range(4):
        a = k * pi / 2 + pi / 4
        R((1.12 * cos(a), 1.12 * sin(a), 2.05), (1.6 * cos(a), 1.6 * sin(a), .46), .07, 'sky', n=4)
    L(0, 0, .45, [(1.9, 0), (1.9, .03)], 'sky', n=12)


@model(3, 'Cottages', ['orchard', 'hilltop', 'market'])
def cottage_a():
    bd = Body(0, 0, 5.0, 4.0)
    B(0, 0, 0, 5.1, 4.1, .3, 'stone')
    B(0, 0, .3, 5.0, 4.0, 2.3, 'cream', bev=.05)
    roof(0, 0, 2.6, 5.0, 4.0, 1.9, 'coral', wall='cream', ridge='x', over=.3, t=.22, end=.3)
    B(1.5, .6, 3.2, .6, .6, 1.7, 'brick'); B(1.5, .6, 4.9, .76, .76, .15, 'stone')
    bd.door('f', 0, .3, .9, 1.8, 'teal')
    B(0, -2.35, 2.25, 1.7, .75, .14, 'coral', bev=.03)
    for s in (-1, 1):
        R((s * .7, -2.55, .3), (s * .7, -2.55, 2.3), .05, 'white', n=4)
        bd.window('f', s * 1.6, 1.1, .9, 1.0, shut='teal', box='wood', bar=True)
        for dx in (-.3, 0, .3): S(s * 1.6 + dx, -2.18, 1.05, .12, 'rose' if dx else 'butter', n=5, m=3)
        bd.window('b', s * 1.4, 1.1, .9, 1.0)
    for side in 'lr':
        bd.window(side, 0, 1.1, .9, 1.0, shut='teal')
        bd.disc(side, 0, 3.3, .42, 'white', .04); bd.disc(side, 0, 3.3, .3, 'glassDark', .07, n=10)


@model(3, 'Cottages', ['harbour', 'hilltop', 'orchard'])
def cottage_b():
    bd = Body(0, 0, 3.8, 4.4)
    B(0, 0, 0, 3.9, 4.5, .3, 'stone')
    B(0, 0, .3, 3.8, 4.4, 2.5, 'pink', bev=.05)
    roof(0, 0, 2.8, 3.8, 4.4, 2.1, 'roofBlue', wall='pink', ridge='y', over=.3, t=.22, end=.25)
    B(-1.0, .8, 3.3, .6, .6, 1.8, 'stone'); B(-1.0, .8, 5.1, .76, .76, .15, 'stoneDark')
    bd.door('f', .95, .3, .85, 1.8, 'butter')
    B(-.8, -2.38, .8, 1.4, .4, 1.4, 'white', bev=.03)
    for dx in (-.35, .35): B(-.8 + dx, -2.6, .95, .52, .06, 1.0, 'glassDark')
    B(-.8, -2.4, 2.2, 1.6, .55, .25, 'roofBlue', top=(.8, .5))
    bd.disc('f', 0, 3.6, .46, 'white', .04); bd.disc('f', 0, 3.6, .33, 'glassDark', .07, n=10)
    bd.disc('b', 0, 3.6, .46, 'white', .04); bd.disc('b', 0, 3.6, .33, 'glassDark', .07, n=10)
    bd.window('l', -.9, 1.2, .9, 1.0, shut='white'); bd.window('l', 1.0, 1.2, .9, 1.0, shut='white')
    bd.window('b', 0, 1.2, 1.0, 1.0)
    an = Body(2.55, .6, 1.3, 3.0)
    B(2.55, .6, 0, 1.3, 3.0, 2.0, 'cream', bev=.04)
    P([(1.85, 2.75), (3.35, 1.95), (3.35, 2.13), (1.85, 2.93)], -1.05, 2.25, 'roofBlue', 'y')
    P([(1.9, 2.0), (3.2, 2.0), (1.9, 2.7)], -.9, 2.1, 'cream', 'y')
    an.window('f', 0, 1.0, .6, .7); an.window('r', 0, 1.0, .8, .7, box='wood')
    for dy in (-.25, 0, .25): S(3.4, .6 + dy, .97, .11, 'butter' if dy else 'rose', n=5, m=3)


@model(3, 'Fishing boats', ['harbour'])
def fishing_boat():
    st = [(-3.2, .05, 1.8, .95, 1.65), (-2.4, .75, 1.52, .25, 1.22), (-1.0, 1.12, 1.32, 0, 1.05), (1.2, 1.15, 1.27, 0, 1.0),
          (2.7, .95, 1.37, .2, 1.1), (3.2, .8, 1.42, .5, 1.15)]
    hull(st, 'cream', 'teal', 'tealDark', 'woodDark', 'cream', 'woodPale', s=.2)
    wh = Body(0, 1.3, 1.5, 1.5)
    B(0, 1.3, 1.0, 1.5, 1.5, 1.65, 'cream', bev=.05)
    wh.panel('f', 0, 1.9, 1.1, .5, 'glassDark', .04)
    for side in 'lr': wh.panel(side, 0, 1.9, 1.0, .5, 'glassDark', .04)
    wh.panel('b', .2, 1.05, .55, 1.3, 'coral', .04)
    B(0, 1.25, 2.65, 1.85, 1.9, .15, 'coral', bev=.04)
    C(.4, 1.6, 2.8, .1, .6, 'dark', n=6)
    R((0, -.6, 1.0), (0, -.6, 4.7), .075, 'wood', n=5)
    R((0, -.6, 2.2), (0, -2.7, 3.1), .05, 'wood', n=4)
    R((0, -.6, 4.5), (0, -3.15, 1.85), .018, 'dark', n=3)
    R((0, -.6, 4.5), (0, .5, 2.8), .018, 'dark', n=3)
    P([(-.6, 4.6), (-1.3, 4.35), (-.6, 4.1)], -.02, .02, 'coral', 'x')
    K(0, -1.7, 1.25, .45, 'orange', s=(1.3, 1, .5), seed=9, jit=.2, sub=1)
    B(.45, -.7, 1.02, .55, .45, .32, 'woodPale'); B(-.5, -.6, 1.02, .5, .5, .28, 'woodPale')
    for i in range(3): S(.33 + i * .12, -.7, 1.37, .09, 'metal', s=(.8, 1.8, .6), n=5, m=3)
    for s in (-1, 1):
        for y, c in ((-1.0, 'coral'), (.1, 'butter'), (1.2, 'coral')): S(s * 1.2, y, 1.12, .19, c, n=6, m=4)


def _horse(col, mane):
    B(0, 0, 0, .3, .85, .34, col, bev=.07)
    B(0, -.36, .2, .2, .22, .46, col)
    B(0, -.56, .5, .18, .38, .19, col, bev=.03)
    B(0, -.27, .32, .07, .1, .4, mane)
    B(0, .43, .02, .09, .12, .32, mane)
    B(0, -.28, -.36, .2, .1, .4, col); B(0, .28, -.36, .2, .1, .4, col)
    B(0, .03, .34, .32, .3, .06, 'coral')


@model(3, 'Carousels', ['fair'])
def carousel():
    L(0, 0, 0, [(3.3, 0), (3.3, .25), (3.1, .25), (3.1, .4), (0, .4)], ['cream', 'woodPale', 'coral', 'woodPale'], n=16)
    L(0, 0, .4, [(.6, 0), (.6, 2.75)], [('cream', 'pink')], n=12)
    L(0, 0, 3.3, [(3.35, -.35), (3.4, 0), (1.8, .85), (.5, 1.35), (0, 1.75)],
      ['butter', ('coral', 'cream'), ('coral', 'cream'), ('coral', 'cream')], n=16)
    S(0, 0, 5.2, .22, 'gold', n=8, m=4)
    cols = [('white', 'butter'), ('pink', 'plum'), ('sky', 'navy'), ('butter', 'wood'), ('mint', 'tealDark'), ('lilac', 'white')]
    for i, (c, mn) in enumerate(cols):
        a = i * pi / 3 + .3; x, y = 2.35 * cos(a), 2.35 * sin(a)
        R((x, y, .4), (x, y, 3.2), .045, 'gold', n=4)
        with at(x, y, 1.05 if i % 2 else 1.4, rz=a + pi): _horse(c, mn)


@model(3, 'Greenhouses', ['orchard', 'hilltop'])
def greenhouse():
    G = '#9fd3e0'
    B(0, 0, 0, 5.0, 3.2, .5, 'stone', bev=.03)
    B(0, 0, .5, 4.9, 3.1, 1.5, G)
    roof(0, 0, 2.0, 4.9, 3.1, 1.05, G, wall=G, ridge='x', over=.05, t=.08, end=0)
    for i in range(6):
        x = -2.45 + i * .98
        for s in (-1, 1):
            B(x, s * 1.55, .5, .1, .1, 1.5, 'white')
            R((x, s * 1.62, 2.02), (x, 0, 3.15), .05, 'white', n=4)
    for s in (-1, 1):
        R((-2.5, s * 1.6, 2.02), (2.5, s * 1.6, 2.02), .06, 'white', n=4)
        B(s * 2.45, 0, .5, .1, .1, 2.55, 'white')
    R((-2.5, 0, 3.15), (2.5, 0, 3.15), .07, 'white', n=4)
    B(0, -1.57, .1, 1.0, .1, 1.85, 'white'); B(0, -1.6, .1, .8, .1, 1.75, 'teal')
    for x in (-.85, .85):
        L(x, -1.95, 0, [(.16, 0), (.23, .3), (.19, .3)], 'terracotta', n=8)
        K(x, -1.95, .45, .25, 'leaf', seed=int(x * 10) + 20, sub=1)
        S(x, -1.95, .68, .1, 'rose', n=5, m=3)
    for x, c in ((-1.9, 'leaf'), (-1.2, 'leafDark'), (1.3, 'leaf'), (2.0, 'leafLight')):
        K(x, -1.5, 1.0, .33, c, s=(1, .5, 1.2), seed=int(x * 10) + 40, sub=1)


@model(3, 'Water towers', ['orchard', 'hilltop', 'harbour'])
def water_tower():
    for sx in (-1, 1):
        for sy in (-1, 1): R((sx * 1.9, sy * 1.9, 0), (sx * 1.3, sy * 1.3, 5.0), .13, 'wood', n=5)
    for (ax, ay), (bx, by) in (((-1, -1), (1, -1)), ((1, -1), (1, 1)), ((1, 1), (-1, 1)), ((-1, 1), (-1, -1))):
        R((ax * 1.6, ay * 1.6, 2.5), (bx * 1.6, by * 1.6, 2.5), .07, 'wood', n=4)
        R((ax * 1.85, ay * 1.85, .4), (bx * 1.6, by * 1.6, 2.5), .05, 'woodDark', n=4)
        R((ax * 1.6, ay * 1.6, 2.5), (bx * 1.33, by * 1.33, 4.8), .05, 'woodDark', n=4)
    B(0, 0, 5.0, 3.3, 3.3, .2, 'woodPale')
    L(0, 0, 5.2, [(1.5, 0), (1.5, .45), (1.56, .45), (1.56, .65), (1.5, .65), (1.5, 1.75), (1.56, 1.75), (1.56, 1.95), (1.5, 1.95), (1.5, 2.5)],
      ['sky', 'white', 'white', 'white', 'sky', 'white', 'white', 'white', 'sky'], n=12)
    L(0, 0, 7.7, [(1.8, 0), (1.8, .12), (0, 1.35)], 'coral', n=12)
    S(0, 0, 9.12, .16, 'gold', n=6, m=4)
    C(0, 0, 0, .16, 5.0, 'metal', n=6)
    for s in (-1, 1): R((s * .25, -1.85, 0), (s * .25, -1.62, 5.3), .04, 'dark', n=4)
    for i in range(8):
        t = (i + .5) / 8; R((-.25, -1.85 + .23 * t, 5.3 * t), (.25, -1.85 + .23 * t, 5.3 * t), .03, 'dark', n=3)


@model(3, 'Bandstands', ['fair', 'hilltop', 'market'])
def bandstand():
    L(0, 0, 0, [(3.1, 0), (3.1, .7), (2.95, .7), (2.95, .8), (0, .8)], ['stone', 'stone', 'cream', 'woodPale'], n=8, angle=20, phase=.5)
    B(0, -3.1, 0, 1.7, .55, .27, 'stone'); B(0, -2.97, .27, 1.7, .3, .27, 'stone')
    vt = [(2.75 * cos((i + .5) * pi / 4), 2.75 * sin((i + .5) * pi / 4)) for i in range(8)]
    for x, y in vt: C(x, y, .8, .1, 2.6, 'white', n=6)
    for i in range(8):
        if i == 5: continue
        rail([vt[i], vt[(i + 1) % 8]], .8, .8, 'teal', posts=False, mid=True)
    L(0, 0, 3.4, [(2.95, 0), (2.95, .25)], 'cream', n=8, phase=.5, angle=20)
    L(0, 0, 3.65, [(3.3, 0), (3.3, .1), (2.2, .45), (1.0, 1.15), (.3, 1.9), (.1, 2.1)], ['butter', 'mint', 'mint', 'mint', 'mint'], n=8, phase=.5, angle=30)
    S(0, 0, 5.9, .2, 'gold', n=8, m=4)
