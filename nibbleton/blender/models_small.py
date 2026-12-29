"""Nibbleton models, tiers 0 and 1: things the Nibble can swallow at the start of a round."""
from math import pi, sin, cos
from kit import *


# ====================================================================== tier 0 (fit under 0.5 m)
@model(0, 'Apple crates', ['market', 'orchard'])
def apple_crate():
    B(0, 0, 0, .64, .48, .05, 'woodPale')
    for sx in (-1, 1):
        for sy in (-1, 1): B(sx * .295, sy * .215, 0, .05, .05, .36, 'wood')
    for z in (.07, .22):
        for sy in (-1, 1): B(0, sy * .23, z, .64, .03, .11, 'woodPale')
        for sx in (-1, 1): B(sx * .31, 0, z, .03, .46, .11, 'woodPale')
    apples = [(-.19, -.1, 'red'), (0, -.11, 'leafLight'), (.19, -.1, 'red'), (-.19, .1, 'red'), (0, .1, 'red'),
              (.19, .11, 'leafLight'), (-.09, 0, 'red'), (.1, .01, 'red')]
    for i, (x, y, c) in enumerate(apples): S(x, y, .3 + (.09 if i >= 6 else 0), .11, c, n=6, m=4)


@model(0, 'Cones', ['market', 'fair'])
def cone():
    B(0, 0, 0, .5, .5, .07, 'coral', bev=.02)
    L(0, 0, .07, [(.19, 0), (.15, .2), (.12, .34), (.085, .52), (.05, .7), (.035, .74)], ['coral', 'cream', 'coral', 'cream', 'coral'], n=10)


@model(0, 'Flower pots', ['market', 'hilltop', 'orchard'])
def flower_pot():
    L(0, 0, 0, [(.2, 0), (.27, .3), (.31, .3), (.31, .39), (.25, .39), (.25, .35), (0, .35)],
      ['terracotta', 'terracotta', 'coral', 'coral', 'coral', 'woodDark'], n=10)
    K(0, 0, .52, .25, 'leaf', s=(1, 1, .8), seed=1)
    for i in range(5):
        a = i * 2 * pi / 5
        S(.19 * cos(a), .19 * sin(a), .62, .1, 'rose' if i % 2 else 'butter', n=6, m=3)
    S(0, 0, .74, .11, 'butter', n=6, m=3)


@model(0, 'Ducks', ['harbour', 'orchard'])
def duck():
    S(0, .03, .22, .2, 'white', s=(.9, 1.3, .85))
    S(0, -.19, .43, .125, 'white')
    B(0, -.335, .385, .11, .12, .05, 'orange', top=(.7, .8))
    S(0, .27, .3, .09, 'white', s=(.8, 1, 1), n=6, m=3)
    for s in (-1, 1):
        S(s * .16, .06, .24, .14, 'sand', s=(.35, 1.1, .7), n=6, m=4)
        B(s * .08, -.06, 0, .1, .15, .03, 'orange')
        S(s * .075, -.275, .47, .024, 'dark', n=4, m=2)


@model(0, 'Mailboxes', ['market', 'hilltop'])
def mailbox():
    B(0, 0, 0, .34, .34, .06, 'stone', bev=.015)
    B(0, 0, .06, .12, .12, .7, 'wood')
    arch = [(-.2, .72), (.2, .72)] + [(.2 * cos(pi * k / 6), .95 + .2 * sin(pi * k / 6)) for k in range(7)]
    P(arch, -.3, .3, 'teal', 'y', angle=40, cap='cream')
    B(0, -.3, 1.0, .22, .03, .04, 'dark')
    B(.22, -.05, .9, .025, .05, .3, 'red')
    B(.22, -.13, 1.1, .025, .18, .1, 'red')


@model(0, 'Hydrants', ['market', 'hilltop'])
def hydrant():
    L(0, 0, 0, [(.23, 0), (.23, .06), (.16, .09), (.16, .5), (.19, .52), (.19, .58), (.14, .68), (.07, .74), (.07, .82), (0, .82)],
      ['teal', 'teal', 'sun', 'teal', 'teal', 'sun', 'sun', 'teal', 'teal'], n=10)
    for s in (-1, 1):
        C(s * .2, 0, .4, .08, .14, 'teal', n=8, axis='x')
        C(s * .28, 0, .4, .1, .04, 'tealDark', n=8, axis='x')
    C(0, -.2, .36, .1, .16, 'teal', n=8, axis='y')
    C(0, -.29, .36, .12, .04, 'tealDark', n=8, axis='y')


@model(0, 'Pumpkins', ['orchard', 'market'])
def pumpkin():
    L(0, 0, 0, [(.12, 0), (.29, .06), (.38, .19), (.38, .31), (.29, .44), (.1, .5), (0, .46)], 'orange', n=16, lobe=.1, angle=25)
    R((0, 0, .47), (.05, 0, .66), .05, 'leafDark', r2=.035)
    S(.13, .02, .51, .08, 'leaf', s=(1.4, .9, .3), n=6, m=3)


@model(0, 'Fruit baskets', ['market', 'orchard'])
def fruit_basket():
    L(0, 0, 0, [(.22, 0), (.3, .2), (.34, .2), (.34, .27), (.28, .27), (.28, .2), (0, .2)],
      ['woodPale', 'wood', 'wood', 'wood', 'woodPale', 'woodPale'], n=10)
    T(0, 0, .24, .31, .028, 'wood', n=12, m=4, axis='y', arc=.5)
    for x, y, z, r, c in [(-.13, -.09, .3, .12, 'red'), (.11, -.11, .3, .11, 'orange'), (.14, .1, .31, .11, 'butter'),
                          (-.11, .13, .3, .11, 'plum'), (0, 0, .4, .12, 'leafLight')]:
        S(x, y, z, r, c, n=6, m=4)


@model(0, 'Buoys', ['harbour'])
def buoy():
    L(0, 0, 0, [(.2, 0), (.36, .1), (.38, .22), (.38, .3), (.3, .42), (.2, .62), (.12, .86), (.12, .92)],
      ['red', 'red', 'white', 'red', 'red', 'white', 'navy'], n=10)
    T(0, 0, .26, .4, .035, 'navy', n=10, m=4)
    C(0, 0, .92, .035, .14, 'navy', n=5)
    S(0, 0, 1.12, .1, 'butter', n=6, m=4)


@model(0, 'Lanterns', ['harbour', 'fair', 'hilltop'])
def lantern():
    B(0, 0, 0, .32, .32, .07, 'navy', bev=.02)
    B(0, 0, .07, .21, .21, .34, 'butter')
    for sx in (-1, 1):
        for sy in (-1, 1): B(sx * .11, sy * .11, .07, .04, .04, .34, 'navy')
    B(0, 0, .41, .34, .34, .05, 'navy')
    B(0, 0, .46, .28, .28, .15, 'navy', top=(.25, .25))
    T(0, 0, .66, .065, .02, 'gold', n=8, m=4, axis='y')


@model(0, 'Buckets and spades', ['harbour'])
def bucket_spade():
    with at(-.13, .03, 0):
        L(0, 0, 0, [(.17, 0), (.24, .36), (.265, .36), (.265, .41), (.21, .41), (.2, .35), (0, .35)],
          ['sky', 'butter', 'butter', 'butter', 'sand', 'sand'], n=10)
        T(0, 0, .39, .255, .02, 'white', n=12, m=4, axis='y', arc=.5)
    L(.24, -.05, 0, [(.2, 0), (.15, .07), (0, .11)], 'sand', n=8)
    B(.24, -.05, .05, .13, .035, .2, 'coral')
    R((.24, -.05, .22), (.25, -.05, .62), .024, 'wood', n=5)
    B(.25, -.05, .6, .11, .035, .04, 'coral')


def _toadstool(spots):
    L(0, 0, 0, [(.13, 0), (.15, .1), (.1, .3), (.1, .36)], 'cream', n=8)
    L(0, 0, .34, [(.1, 0), (.38, .02), (.36, .12), (.24, .24), (.09, .3), (0, .31)], ['white', 'coral', 'coral', 'coral', 'coral'], n=10, angle=50)
    for a, rr, zz in spots: S(rr * cos(a), rr * sin(a), zz, .065, 'white', s=(1, 1, .5), n=6, m=3)


@model(0, 'Toadstools', ['orchard', 'hilltop', 'fair'])
def toadstool():
    _toadstool([(.3, .28, .545), (2.2, .27, .55), (4.3, .28, .545), (1.2, .1, .635), (3.4, .13, .625), (5.4, .13, .625)])
    with at(.31, -.14, 0, sc=.5): _toadstool([(.3, .26, .55), (2.6, .2, .6), (4.6, .26, .55)])


@model(0, 'Skittles', ['fair'])
def skittles():
    for x, y in ((-.15, .12), (.15, .12), (0, -.1)):
        L(x, y, 0, [(.075, 0), (.105, .12), (.105, .2), (.05, .34), (.05, .38), (.078, .45), (.06, .52), (0, .55)],
          ['cream', 'cream', 'coral', 'coral', 'cream', 'cream', 'cream'], n=8)
    S(.24, -.2, .115, .115, 'teal', n=8, m=5)


@model(0, 'Drums', ['fair'])
def drum():
    C(0, 0, 0, .3, .42, 'coral', n=12)
    for z in (.035, .385): T(0, 0, z, .3, .036, 'butter', n=12, m=4)
    C(0, 0, .42, .27, .012, 'cream', n=12)
    for i in range(12):
        a0, a1 = 2 * pi * i / 12, 2 * pi * (i + 1) / 12
        z0, z1 = (.07, .35) if i % 2 == 0 else (.35, .07)
        R((.31 * cos(a0), .31 * sin(a0), z0), (.31 * cos(a1), .31 * sin(a1), z1), .013, 'cream', n=3)
    R((-.2, -.1, .455), (.2, .08, .455), .02, 'woodPale', n=4); S(.2, .08, .455, .04, 'woodPale', n=5, m=3)
    R((-.18, .12, .475), (.16, -.14, .475), .02, 'woodPale', n=4); S(.16, -.14, .475, .04, 'woodPale', n=5, m=3)


# ====================================================================== tier 1 (fit 0.5 to 1 m)
@model(1, 'Benches', ['market', 'harbour', 'fair', 'hilltop'])
def bench():
    for s in (-1, 1):
        B(s * .7, 0, 0, .08, .56, .06, 'teal')
        B(s * .7, -.2, 0, .08, .08, .62, 'teal')
        B(s * .7, .22, 0, .08, .08, .95, 'teal')
        B(s * .7, -.01, .6, .09, .52, .06, 'teal')
    for y in (-.19, -.03, .13): B(0, y, .42, 1.5, .14, .05, 'woodPale')
    for z in (.6, .78): B(0, .22, z, 1.5, .05, .14, 'woodPale')


@model(1, 'Bicycles', ['market', 'fair', 'harbour'])
def bicycle():
    A, F, BB, ST, HT, HB = (0, .52, .34), (0, -.52, .34), (0, .08, .3), (0, .22, .82), (0, -.38, .84), (0, -.42, .62)
    for y in (-.52, .52):
        T(0, y, .34, .3, .04, 'dark', n=12, m=4, axis='x')
        C(0, y, .34, .05, .1, 'metal', n=6, axis='x')
        for a in (.4, 1.97): R((0, y - .3 * cos(a), .34 - .3 * sin(a)), (0, y + .3 * cos(a), .34 + .3 * sin(a)), .012, 'metal', n=3)
    for p, q in ((A, BB), (A, ST), (BB, ST), (ST, HT), (BB, HB), (HB, HT), (HB, F), (HT, (0, -.36, 1.0))):
        R(p, q, .032, 'coral', n=5)
    R((-.26, -.36, 1.0), (.26, -.36, 1.0), .026, 'dark', n=5)
    B(0, .24, .84, .15, .3, .07, 'woodDark', bev=.02)
    B(0, -.58, .72, .36, .24, .22, 'woodPale')
    S(-.08, -.58, .97, .08, 'rose', n=6, m=3); S(.08, -.56, .96, .08, 'butter', n=6, m=3)
    B(.09, .08, .25, .12, .07, .03, 'dark')


@model(1, 'Barrels', ['harbour', 'orchard', 'fair'])
def barrel():
    L(0, 0, 0, [(.42, 0), (.5, .2), (.515, .27), (.55, .45), (.55, .55), (.515, .73), (.5, .8), (.42, 1.0), (.37, 1.0), (.37, .95), (0, .95)],
      ['wood', 'metal', 'wood', 'wood', 'wood', 'metal', 'wood', 'woodDark', 'woodDark', 'woodPale'], n=12)


@model(1, 'Hand carts', ['market', 'orchard'])
def hand_cart():
    B(0, 0, .46, .8, 1.1, .07, 'woodPale')
    for s in (-1, 1):
        B(s * .38, 0, .53, .05, 1.1, .22, 'coral')
        spoked(s * .47, .05, .33, .33, axis='x', n=10)
        R((s * .34, .5, .5), (s * .34, .86, .66), .03, 'wood', n=5)
        B(s * .3, .45, 0, .06, .06, .46, 'wood')
    B(0, -.53, .53, .8, .05, .22, 'coral')
    R((-.47, .05, .33), (.47, .05, .33), .03, 'woodDark', n=5)
    R((-.38, .86, .66), (.38, .86, .66), .03, 'wood', n=5)
    K(-.14, -.2, .72, .22, 'sand', s=(1, 1.2, .85), seed=2, jit=.08)
    S(.17, .18, .68, .17, 'orange', s=(1, 1, .8), n=8, m=4)
    S(.16, -.28, .66, .14, 'leafLight', n=6, m=4)


@model(1, 'Signposts', ['market', 'harbour', 'fair', 'hilltop'])
def signpost():
    L(0, 0, 0, [(.28, 0), (.28, .1), (.2, .14), (.2, .22), (.09, .26)], 'stone', n=8)
    C(0, 0, .2, .07, 2.3, 'white', n=6)
    S(0, 0, 2.56, .11, 'gold', n=6, m=4)
    arrow = [(.06, -.12), (.5, -.12), (.66, 0), (.5, .12), (.06, .12)]
    for z, rz, c in ((2.2, .25, 'teal'), (1.9, pi - .35, 'coral'), (1.6, 1.9, 'butter')):
        with at(0, 0, z, rz=rz): P(arrow, -.035, .035, c, 'y')


@model(1, 'Bushes', ['orchard', 'hilltop', 'market'])
def bush():
    K(0, 0, .46, .55, 'leaf', s=(1.1, 1, .8), seed=3)
    K(-.38, .1, .36, .4, 'leafDark', seed=4)
    K(.4, -.08, .38, .42, 'leafLight', seed=5)
    K(.05, .3, .56, .4, 'leafDark', seed=6)
    for x, y, z in ((-.2, -.42, .6), (.3, -.42, .5), (0, -.2, .9), (-.55, -.15, .55), (.62, .2, .6), (.25, .1, .9), (-.2, .45, .85)):
        S(x, y, z, .075, 'rose', n=5, m=3)


@model(1, 'Street clocks', ['market', 'hilltop', 'harbour'], clock=5)
def street_clock():
    L(0, 0, 0, [(.53, 0), (.53, .12), (.4, .16), (.4, .3), (.2, .42), (.12, .5)], ['stone', 'stone', 'stone', 'teal', 'teal'], n=8)
    L(0, 0, .5, [(.1, 0), (.085, 1.5), (.14, 1.55), (.14, 1.62), (.09, 1.66)], 'teal', n=8)
    C(0, 0, 2.62, .47, .3, 'teal', n=14, axis='y')
    for s in (-1, 1):
        C(0, s * .16, 2.62, .39, .04, 'cream', n=14, axis='y')
        B(0, s * .19, 2.6, .045, .025, .3, 'dark')
        with at(0, s * .19, 2.62, ry=s * 1.15): B(0, 0, -.02, .05, .025, .22, 'dark')
        for k in range(4):
            a = k * pi / 2
            B(.32 * cos(a), s * .185, 2.62 + .32 * sin(a) - .03, .06, .02, .06, 'coral')
    L(0, 0, 3.07, [(.12, 0), (.05, .1)], 'teal', n=6)
    S(0, 0, 3.24, .09, 'gold', n=6, m=4)


def _pot(k=1.0, body='teal', hoop='woodPale'):
    poly = [(-.27, 0), (.27, 0), (.27, .14)] + [(.27 * cos(pi * i / 6), .14 + .27 * sin(pi * i / 6)) for i in range(1, 6)] + [(-.27, .14)]
    P(poly, -.4, .4, body, 'x', angle=40, cap='cream')
    for x in (-.41, .41): C(x, 0, .2, .11, .03, 'dark', n=8, axis='x')
    big = [(u * 1.08, v * 1.06) for u, v in poly]
    for x in (-.4, 0, .4): P(big, x - .03, x + .03, hoop, 'x', angle=40)


@model(1, 'Lobster pots', ['harbour'])
def lobster_pots():
    with at(0, -.3, 0): _pot()
    with at(0, .3, 0): _pot()
    with at(0, 0, .42): _pot()
    T(.62, -.22, .05, .15, .05, 'navy', n=10, m=4)
    T(.62, -.22, .13, .13, .05, 'navy', n=10, m=4)
    S(.6, .27, .15, .15, ['coral', 'coral', 'white', 'coral', 'coral'], n=8, m=5)


@model(1, 'Picnic tables', ['orchard', 'fair', 'hilltop'])
def picnic_table():
    B(0, 0, .72, 1.3, .72, .06, 'woodPale')
    for s in (-1, 1):
        B(0, s * .55, .42, 1.3, .24, .05, 'woodPale')
        for x in (-.5, .5):
            R((x, s * .62, 0), (x, s * .2, .72), .04, 'wood', n=4)
    for x in (-.5, .5): B(x, 0, .36, .07, 1.3, .06, 'wood')
    B(0, 0, .78, .46, .76, .012, 'coral')
    L(-.38, .05, .78, [(.1, 0), (.14, .12), (.14, .14)], 'wood', n=8)
    S(-.38, .05, .93, .09, 'red', n=6, m=3)
    L(.4, -.05, .78, [(.07, 0), (.08, .16), (.05, .2), (.05, .26)], 'mint', n=8)


@model(1, 'Popcorn carts', ['fair'])
def popcorn_cart():
    B(0, 0, .45, 1.15, .75, .55, 'coral', bev=.04)
    for x in (-.36, 0, .36): B(x, -.38, .5, .15, .03, .45, 'cream')
    for s in (-1, 1):
        spoked(s * .63, .08, .38, .38, tyre='gold', hub='coral', axis='x', n=10)
        for y in (-.3, .3): B(s * .5, y, 1.0, .05, .05, .58, 'gold')
        R((s * .4, .37, .9), (s * .4, .6, 1.02), .03, 'gold', n=4)
    R((-.4, .6, 1.02), (.4, .6, 1.02), .03, 'gold', n=4)
    B(0, -.28, 0, .08, .08, .45, 'dark')
    K(0, 0, 1.1, .3, 'butter', s=(1.4, .85, .7), seed=7, jit=.2)
    B(0, 0, 1.58, 1.3, .9, .08, 'cream')
    B(0, 0, 1.66, 1.2, .8, .32, 'coral', top=(.25, .3))
    S(0, 0, 2.02, .08, 'gold', n=6, m=3)


@model(1, 'Sheep', ['orchard', 'hilltop'])
def sheep():
    K(0, .06, .56, .36, 'wool', s=(1, 1.4, .95), seed=2, jit=.1)
    S(0, -.5, .66, .16, 'dark', s=(.85, 1.15, .95), n=8, m=4)
    K(0, -.42, .82, .11, 'wool', seed=5, sub=1)
    K(0, .58, .6, .09, 'wool', seed=6, sub=1)
    for s in (-1, 1):
        B(s * .17, -.47, .7, .12, .06, .05, 'dark')
        S(s * .075, -.63, .7, .028, 'white', n=4, m=2)
        for y in (-.22, .34): B(s * .16, y, 0, .09, .09, .34, 'dark')


@model(1, 'Beehives', ['orchard'])
def beehive():
    B(0, 0, .3, .96, .96, .07, 'woodPale')
    for sx in (-1, 1):
        for sy in (-1, 1): B(sx * .39, sy * .39, 0, .08, .08, .3, 'wood')
    prof = []; cols = []; z = 0
    for r in (.4, .4, .36, .29, .19):
        prof += [(r * .9, z), (r, z + .04), (r, z + .11), (r * .9, z + .15)]; cols += ['hay', 'hay', 'hay', 'hayDark']
        z += .15
    prof.append((0, z + .04))
    L(0, 0, .37, prof, cols, n=10)
    C(0, -.37, .47, .09, .12, 'dark', n=8, axis='y')
    B(0, -.43, .37, .22, .12, .02, 'wood')
    for x, y, z in ((.32, -.3, 1.05), (-.36, -.2, .8), (.1, -.44, 1.25)): S(x, y, z, .04, 'sun', n=4, m=2)
