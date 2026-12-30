"""Rumpus Run: the two crowds, their hats, and the things on the track (gates, hazards, cage, chest, staircase)."""
from math import pi, sin, cos
from kit import *


def _eyes(y, z, dx, r, pr=.55, look=0.0):
    for s in (-1, 1):
        S(s * dx, y, z, r, 'eye', s=(1, .7, 1.12), n=8, m=5)
        S(s * dx + look, y - r * .52, z + r * .02, r * pr, 'pupil', s=(1, .6, 1.1), n=6, m=4)


# A Dab: a drop of paint with eyes. The troop is seen mostly from behind, so the curl on top and the pale back patch matter.
@model('crowd')
def dab():
    L(0, 0, .04, [(0, 0), (.17, .0), (.24, .08), (.25, .18), (.215, .29), (.13, .385), (0, .42)], 'dab', n=10, angle=80)
    S(.02, .0, .47, .062, 'dab', s=(1, 1, 1.25), n=6, m=3)                      # the curl of paint on top
    S(.075, .0, .525, .04, 'dabLight', n=5, m=3)
    S(0, .2, .2, .1, 'dabLight', s=(1.25, .35, .9), n=6, m=3)                   # pale patch on the back
    for s in (-1, 1):
        S(s * .095, -.2, .24, .078, 'eye', s=(1, .7, 1.12), n=7, m=4)
        S(s * .095, -.245, .24, .042, 'pupil', s=(1, .6, 1.1), n=5, m=3)
        S(s * .1, -.03, .035, .075, 'dabDark', s=(1, 1.35, .55), n=6, m=3)


@model('crowd')
def dab_lo():
    L(0, 0, .02, [(0, 0), (.2, .02), (.25, .18), (.19, .34), (0, .44)], 'dab', n=6, angle=80)
    S(.04, 0, .5, .055, 'dabLight', n=4, m=2)
    S(0, .2, .2, .1, 'dabLight', s=(1.25, .35, .9), n=4, m=2)
    for s in (-1, 1):
        S(s * .095, -.2, .25, .07, 'eye', s=(1, .6, 1.1), n=5, m=3)
        S(s * .095, -.24, .25, .036, 'pupil', n=4, m=2)


# A rival: squarer, with two paint horns and a frown, so that the crowds differ by outline as well as colour.
@model('crowd')
def rival():
    L(0, 0, .04, [(0, 0), (.2, 0), (.25, .06), (.255, .2), (.225, .33), (.12, .4), (0, .41)], 'riv', n=8, angle=80)
    for s in (-1, 1):
        L(s * .13, 0, .36, [(.06, 0), (.035, .09), (0, .17)], 'rivDark', n=5, angle=80)
        S(s * .1, -.03, .035, .075, 'rivDark', s=(1, 1.35, .55), n=5, m=3)
        S(s * .1, -.2, .23, .07, 'eye', s=(1, .7, 1.12), n=6, m=4)
        S(s * .1, -.24, .225, .036, 'pupil', s=(1, .6, 1.1), n=5, m=3)
        with at(s * .1, -.225, .3, ry=s * -.5): B(0, 0, 0, .15, .06, .04, 'rivDark')


@model('crowd', keep=True)
def bucket():
    L(0, 0, .0, [(.27, 0), (.2, .26), (0, .26)], ['tin', 'steel'], n=8, angle=40)
    T(0, 0, .02, .27, .025, 'metalDark', n=8, m=3)


# ====================================================================== hats (origin: the top of a Dab's head)
@model('hat', keep=True)
def hat_beret():
    S(.03, 0, .0, .2, 'plum', s=(1.1, 1.1, .38), n=8, m=4)
    C(0, 0, .06, .02, .07, 'plum', n=4)


@model('hat', keep=True)
def hat_cone():
    L(0, 0, -.06, [(.15, 0), (.1, .12), (.05, .24), (0, .36)], ['sun', 'sea', 'pink'], n=7)
    S(0, 0, .31, .05, 'white', n=5, m=3)


@model('hat', keep=True)
def hat_toque():
    C(0, 0, -.07, .15, .14, 'white', n=8)
    S(0, 0, .14, .2, 'white', s=(1, 1, .62), n=8, m=4)


@model('hat', keep=True)
def hat_daisy():
    C(0, 0, -.02, .025, .14, 'leaf', n=4)
    for i in range(6):
        a = i * pi / 3
        S(.1 * cos(a), .1 * sin(a), .15, .07, 'white', s=(1, 1, .4), n=5, m=2)
    S(0, 0, .16, .07, 'sun', s=(1, 1, .6), n=6, m=3)


@model('hat', keep=True)
def hat_top():
    C(0, 0, -.06, .24, .03, 'ink', n=10)
    C(0, 0, -.03, .15, .27, 'ink', r2=.165, n=10)
    C(0, 0, -.03, .155, .06, 'sun', n=10)


@model('hat', keep=True)
def hat_prop():
    S(0, 0, -.06, .2, ['sea', 'sun', 'sea', 'sun'], s=(1, 1, .7), n=8, m=4)
    C(0, 0, .07, .02, .08, 'dark', n=4)
    B(0, 0, .14, .42, .07, .02, 'red')
    B(0, 0, .14, .07, .42, .02, 'red')


@model('hat', keep=True)
def hat_bow():
    for s in (-1, 1):
        L(s * .02, 0, .04, [(.03, 0), (.11, .15)], 'pink', n=6, axis='x' if s > 0 else 'x', cap=True) if False else None
        with at(0, 0, .05, ry=s * pi / 2): L(0, 0, .02, [(.035, 0), (.11, .16), (.09, .19), (0, .16)], 'pink', n=6)
    S(0, 0, .05, .055, 'rose', n=6, m=3)


@model('hat', keep=True)
def hat_crown():
    L(0, 0, -.06, [(.16, 0), (.17, .1)], 'gold', n=10, cap=False)
    L(0, 0, -.06, [(.155, .1), (.15, 0)], 'goldDark', n=10, cap=False)
    for i in range(5):
        a = i * 2 * pi / 5 + pi / 2
        with at(.165 * cos(a), .165 * sin(a), .03): L(0, 0, 0, [(.055, 0), (0, .15)], 'gold', n=4)
        S(.165 * cos(a), .165 * sin(a), .19, .028, 'cherry' if i % 2 == 0 else 'sea', n=4, m=2)


# ====================================================================== things on the track
def _gate(w):
    for s in (-1, 1):
        x = s * w / 2
        L(x, 0, 0, [(.3, 0), (.3, .12), (.2, .16), (.2, .22)], ['violet', 'violet', 'cream'], n=8)
        L(x, 0, .22, [(.15, 0), (.15, 2.75), (.21, 2.8), (.21, 2.92), (.15, 2.97)], ['cream', 'sun', 'sun', 'sun'], n=8)
        S(x, 0, 3.32, .22, 'coral', n=8, m=5)
    B(0, 0, 3.02, w + .5, .26, .3, 'violet', bev=.06)
    n = 5 if w > 4 else 3
    for i in range(n):                                      # bunting under the beam
        u = (i - (n - 1) / 2) * (w * .8 / n)
        P([(u - .22, 3.02), (u + .22, 3.02), (u, 2.66)], -.03, .03, ('sun', 'pink', 'mint', 'sea', 'cream')[i % 5], 'y')


@model('prop')
def gate2(): _gate(4.5)


@model('prop')
def gate3(): _gate(2.85)


@model('prop')
def cage():
    L(0, 0, 0, [(.95, 0), (.95, .16), (.85, .2)], ['woodDark', 'wood'], n=12)
    for i in range(10):
        a = i * 2 * pi / 10
        R((.8 * cos(a), .8 * sin(a), .2), (.8 * cos(a), .8 * sin(a), 1.6), .04, 'gold', n=4)
    L(0, 0, 1.6, [(.9, 0), (.9, .1), (.6, .42), (.2, .6), (0, .62)], ['woodDark', 'wood', 'wood', 'wood'], n=12)
    T(0, 0, 2.3, .13, .04, 'gold', n=8, m=4, axis='y')


@model('prop', keep=True)
def roller():
    C(0, 0, 0, .55, 3.0, 'pink', n=12, axis='x')
    for k in range(3): C((k - 1) * 1.0, 0, 0, .57, .16, 'rose', n=12, axis='x')
    for s in (-1, 1):
        C(s * 1.55, 0, 0, .4, .12, 'cream', n=10, axis='x')
        C(s * 1.68, 0, 0, .14, .2, 'metalDark', n=6, axis='x')


@model('prop', keep=True)
def pin():
    L(0, 0, 0, [(.42, -1.15), (.55, -1.0), (.55, 1.0), (.42, 1.15)], 'woodPale', n=12, axis='x', angle=50)
    for s in (-1, 1):
        L(s * 1.15, 0, 0, [(.13, 0), (.2, .12), (.2, .36), (.1, .46)], 'coral', n=8, axis='x') if s > 0 else None
    with at(mx=True):
        L(1.15, 0, 0, [(.13, 0), (.2, .12), (.2, .36), (.1, .46)], 'coral', n=8, axis='x')


@model('prop')
def brush_frame():
    for s in (-1, 1):
        L(s * 5.75, 0, 0, [(.45, 0), (.45, .25), (.24, .32), (.24, 6.3), (.34, 6.36), (.34, 6.62)], ['sea', 'sea', 'cream', 'cream', 'sea'], n=8)
        S(s * 5.75, 0, 6.8, .3, 'sun', n=8, m=4)
    C(0, 0, 6.4, .16, 11.5, 'navy', n=6, axis='x')


@model('prop', keep=True)
def brush_arm():
    T(0, 0, 0, .3, .09, 'metal', n=10, m=4, axis='y')
    L(0, 0, -4.5, [(.12, 0), (.17, 1.2), (.19, 3.0), (.12, 4.25)], 'wood', n=8)
    L(0, 0, -5.0, [(.5, 0), (.46, .45), (.2, .6)], ['metal', 'metal'], n=10)
    with at(0, 0, -5.0): L(0, 0, 0, [(.5, 0), (.62, -.55), (.5, -.95), (.2, -1.2), (0, -1.25)], ['cherry', 'cherry', 'red', 'red'], n=10)


@model('track')
def curb():
    B(0, 0, 0, .36, 1.94, .3, 'white', bev=.07)


@model('track', keep=True)
def step():
    B(0, 0, -1.0, 4.0, .55, 1.0, 'white', bev=.05)


@model('track', keep=True)
def landing():
    B(0, 0, -1.0, 5.6, 1.65, 1.0, 'white', bev=.06)
    for s in (-1, 1):
        C(s * 2.55, 0, 0, .07, 1.5, 'cream', n=5)
        P([(0, 1.5), (0, 1.05), (.55, 1.27)], -.02, .02, 'sun', 'y') if s > 0 else None
        with at(s * 2.55, 0, 0): P([(0, 1.5), (0, 1.05), (s * .55, 1.27)], -.02, .02, 'sun', 'y')


@model('track', keep=True)
def podium():
    L(0, 0, -1.4, [(3.2, 0), (3.6, 1.1), (3.6, 1.4), (0, 1.4)], ['cream', 'gold', 'white'], n=16, angle=30)
    L(0, 0, 0, [(2.4, 0), (2.4, .02), (2.1, .02), (2.1, 0)], 'sun', n=16, cap=False)


@model('prop')
def chest_base():
    B(0, 0, 0, 1.3, .8, .7, 'wood', bev=.06)
    for x in (-.45, .45): B(x, 0, 0, .14, .84, .72, 'gold', bev=.02)
    B(0, 0, .66, 1.34, .84, .06, 'goldDark')
    B(0, -.41, .42, .22, .06, .26, 'gold', bev=.02)


@model('prop', keep=True)
def chest_lid():
    arch = [(0, 0), (-.8, 0)] + [(-.4 - .4 * cos(pi * k / 6), .36 * sin(pi * k / 6)) for k in range(1, 6)]
    P(arch, -.65, .65, 'woodDark', 'x', angle=50, cap='wood')
    for x in (-.45, .45): P([(a * 1.03 + .012, b * 1.06) for a, b in arch], x - .07, x + .07, 'gold', 'x', angle=50)


# ====================================================================== bosses (about 4.5 m tall; arms are separate, pivot at the shoulder)
def _beyes(y, z, dx, r, brow=True, look=0.0):
    for s in (-1, 1):
        S(s * dx, y, z, r, 'eye', s=(1, .6, 1.15), n=8, m=5)
        S(s * dx + look, y - r * .45, z - r * .05, r * .5, 'pupil', s=(1, .6, 1.1), n=6, m=4)
        if brow:
            with at(s * dx, y - r * .5, z + r * .95, ry=s * -.45): B(0, 0, 0, r * 2.3, r * .7, r * .45, 'pupil', bev=r * .1)


# Gloop: a great blob of crimson paint wearing its pot.
@model('boss', arm=[1.75, 2.1, 0], crown=[0, 5.05, .9, 0])
def boss_gloop():
    L(0, 0, 0, [(0, 0), (2.5, 0), (2.7, .25), (2.35, .8), (2.15, 1.6), (2.05, 2.6), (1.7, 3.5), (1.0, 4.05), (0, 4.2)], 'riv', n=14, angle=80, lobe=.03)
    for i, (a, r, s) in enumerate([(.4, 2.5, .5), (1.9, 2.6, .42), (3.3, 2.45, .55), (4.6, 2.6, .4), (5.6, 2.5, .46)]):
        S(r * cos(a), r * sin(a), .12, s, 'riv', s=(1.2, 1.2, .5), n=6, m=3)
    _beyes(-1.85, 2.75, .7, .5)
    S(0, -2.0, 1.55, .62, 'rivDark', s=(1.5, .35, .62), n=8, m=4)          # mouth
    for x in (-.4, .05, .5): B(x, -2.16, 1.62, .26, .1, .3, 'white', bev=.04)
    with at(.25, .1, 3.9, ry=.28):                                              # the pot it wears
        L(0, 0, 0, [(.95, 0), (1.15, 1.0), (1.22, 1.0), (1.22, 1.12), (1.0, 1.12), (.95, .3), (0, .3)], ['tin', 'steel', 'steel', 'steel', 'metalDark', 'metalDark'], n=12)
    S(-1.3, -1.4, 3.2, .3, 'rivLight', s=(1.4, .5, .8), n=5, m=3)


@model('boss', keep=True)
def boss_gloop_arm():
    L(0, 0, 0, [(.5, 0), (.62, .8), (.55, 1.7), (.75, 2.2), (.6, 2.7), (0, 2.9)], 'riv', n=8, axis='x', angle=80)


# Clatterbot: a wind-up tin robot.
@model('boss', arm=[1.75, 2.9, 0], crown=[0, 5.25, .8, 0])
def boss_clatter():
    for s in (-1, 1):
        B(s * .8, 0, 0, 1.1, 1.5, .45, 'navy', bev=.12)
        B(s * .8, 0, .45, .7, .8, .75, 'tin', bev=.08)
    B(0, 0, 1.15, 3.1, 2.0, 2.3, 'sea', bev=.22)
    B(0, -1.0, 1.55, 2.1, .12, 1.3, 'cream', bev=.05)
    C(0, -1.08, 2.25, .5, .12, 'riv', n=10, axis='y')
    for k in range(3): B(-.6 + k * .6, -1.08, 1.68, .34, .1, .2, ('sun', 'riv', 'mint')[k], bev=.03)
    C(0, 0, 3.45, .5, .25, 'tin', n=8)
    B(0, 0, 3.65, 2.2, 1.7, 1.35, 'steel', bev=.2)
    _beyes(-.86, 4.42, .52, .34)
    B(0, -.87, 3.9, 1.1, .08, .22, 'pupil', bev=.02)
    for k in range(4): B(-.33 + k * .22, -.9, 3.92, .06, .06, .18, 'steel')
    C(0, 0, 5.0, .05, .5, 'dark', n=4)
    S(0, 0, 5.6, .2, 'riv', n=6, m=4)
    for s in (-1, 1): C(s * 1.15, 0, 4.3, .22, .2, 'sun', n=8, axis='x')
    C(0, 1.25, 2.3, .09, .6, 'dark', n=5, axis='y')                             # the key in its back
    T(0, 1.65, 2.3, .38, .1, 'sun', n=10, m=4, axis='x')


@model('boss', keep=True)
def boss_clatter_arm():
    S(.15, 0, 0, .42, 'sun', n=8, m=4)
    B(1.25, 0, -.3, 1.9, .6, .6, 'tin', bev=.1)
    B(2.45, 0, -.42, .5, .84, .84, 'navy', bev=.1)
    for s in (-1, 1): B(2.95, 0, s * .32 - .13, .7, .5, .26, 'riv', bev=.06)


# Whistler: a furious kettle.
@model('boss', arm=[1.9, 2.3, 0], crown=[0, 5.0, .8, 0])
def boss_whistler():
    L(0, 0, 0, [(1.7, 0), (2.25, .3), (2.5, 1.2), (2.4, 2.4), (1.9, 3.3), (1.1, 3.75), (.9, 3.8)], ['metalDark', 'riv', 'riv', 'riv', 'riv', 'cream'], n=14, angle=60)
    L(0, 0, 3.8, [(1.0, 0), (.95, .22), (.3, .4), (.3, .5)], ['cream', 'cream', 'cream'], n=12)
    S(0, 0, 4.55, .32, 'dark', n=8, m=4)
    with at(0, -1.7, 1.9, rx=1.0):                                               # spout, like a nose
        L(0, 0, 0, [(.75, 0), (.5, .9), (.38, 1.7), (.45, 1.85), (0, 1.8)], ['riv', 'riv', 'cream', 'dark'], n=8)
    _beyes(-1.95, 3.0, .78, .44)
    T(0, .2, 3.75, 1.55, .13, 'dark', n=12, m=4, axis='y', arc=.5)               # handle over the top
    for s in (-1, 1): S(s * 1.55, .2, 3.7, .2, 'metal', n=5, m=3)
    S(-1.5, -1.5, 1.2, .3, 'rivLight', s=(1.2, .5, 1.6), n=5, m=3)
    for i in range(3): S(0, -3.3 - i * .3, 3.1 + i * .5, .24 + i * .12, 'white', n=5, m=3)   # steam


@model('boss', keep=True)
def boss_whistler_arm():
    L(0, 0, 0, [(.28, 0), (.3, 1.3)], 'cream', n=6, axis='x')
    S(2.0, 0, 0, .85, 'sun', s=(1.15, .7, 1), n=8, m=4)                           # an oven glove
    S(1.75, 0, .7, .34, 'sun', n=5, m=3)
    C(1.3, 0, 0, .55, .28, 'coral', n=8, axis='x')


# Prickle: a cactus in a pot with a temper.
@model('boss', arm=[1.25, 2.6, 0], crown=[0, 5.35, .75, 0])
def boss_prickle():
    L(0, 0, 0, [(1.5, 0), (1.95, 1.3), (2.1, 1.3), (2.1, 1.65), (1.85, 1.65)], ['terracotta', 'terracotta', 'coral', 'coral'], n=12)
    C(0, 0, 1.5, 1.85, .1, 'choc', n=12)
    L(0, 0, 1.55, [(1.3, 0), (1.5, .6), (1.5, 2.3), (1.3, 3.0), (.7, 3.45), (0, 3.55)], 'leafDark', n=12, lobe=.07, angle=80)
    _beyes(-1.38, 3.55, .55, .36)
    S(0, -1.5, 2.65, .45, 'pupil', s=(1.3, .3, .5), n=6, m=3)
    S(.3, 0, 5.15, .55, 'riv', s=(1.2, 1.2, .6), n=6, m=3)                       # the flower it wears
    for i in range(6):
        a = i * pi / 3
        S(.3 + .62 * cos(a), .62 * sin(a), 5.12, .36, 'rivLight', s=(1, 1, .45), n=5, m=2)
    S(.3, 0, 5.3, .3, 'sun', s=(1, 1, .6), n=6, m=3)
    for i, (a, z) in enumerate([(-.9, 2.4), (-.4, 4.3), (.5, 2.2), (.95, 4.0), (-1.3, 3.6), (1.35, 3.0), (0, 2.0), (.1, 4.6)]):
        R((1.42 * sin(a), -1.42 * cos(a) * .9, z), (1.9 * sin(a), -1.9 * cos(a) * .9, z + .15), .06, 'cream', n=3, r2=.01)


@model('boss', keep=True)
def boss_prickle_arm():
    L(0, 0, 0, [(.5, 0), (.52, 1.3)], 'leafDark', n=8, axis='x', lobe=.06)
    S(1.35, 0, 0, .56, 'leafDark', n=8, m=4)
    L(1.35, 0, 0, [(.52, 0), (.5, 1.2), (.3, 1.6), (0, 1.7)], 'leafDark', n=8, lobe=.06)
    for z in (.5, 1.1): R((1.8, 0, z), (2.2, 0, z + .1), .05, 'cream', n=3, r2=.01)
    S(1.35, 0, 1.75, .26, 'rivLight', n=5, m=3)


# Coo: a very round pigeon who thinks the roofs are his.
@model('boss', arm=[1.7, 2.5, .2], crown=[0, 5.0, .7, 1.25])
def boss_coo():
    S(0, .2, 2.0, 2.0, ['slate', 'slate', 'lilac', 'lilac', 'slate', 'slate'], s=(1.05, 1.15, 1), n=12, m=6)
    S(0, -1.0, 1.75, 1.3, 'cream', s=(1.05, .7, 1.05), n=8, m=5)                  # pale chest
    S(0, -1.0, 4.0, 1.02, 'slateDark', n=10, m=5)
    T(0, -.75, 3.25, .95, .2, 'riv', n=12, m=4)                                    # a crimson scarf
    with at(.55, -1.55, 2.3, rx=.15): B(0, 0, 0, .5, .2, 1.0, 'riv', bev=.06)
    _beyes(-1.83, 4.25, .5, .3)
    L(0, -1.9, 3.85, [(.3, 0), (.16, .35), (0, .62)], 'sun', n=6, axis='y') if False else None
    with at(0, -1.9, 3.85, rx=pi / 2): L(0, 0, 0, [(.3, 0), (.18, .35), (0, .65)], 'sun', n=6)
    S(0, -1.98, 4.05, .16, 'white', s=(1.6, .8, .7), n=5, m=3)
    for s in (-1, 1):
        for k in (-1, 0, 1): R((s * .8, -.2, .2), (s * .8 + k * .42, -.95, 0.04), .1, 'orange', n=4)
        C(s * .8, -.1, 0, .13, .5, 'orange', n=5)
    for k in (-1, 0, 1):
        with at(k * .5, 1.9, 1.5, rx=-.9): B(0, 0, 0, .5, .2, 1.5, 'slateDark', bev=.08)


@model('boss', keep=True)
def boss_coo_arm():
    for i, (ln, z) in enumerate([(2.6, 0), (2.3, -.45), (1.9, -.9)]):
        with at(0, 0, z, ry=.18 * i): B(ln / 2, 0, -.25, ln, .3, .62, ('slate', 'slateDark', 'lilac')[i], bev=.12)


# A weapon canister: a fat paint tin with a spray nozzle. Shoot it open to get what is inside.
@model('prop')
def canister():
    L(0, 0, 0, [(.78, 0), (.84, .06), (.84, .2), (.8, .24), (.8, 1.2), (.84, 1.24), (.84, 1.38), (.6, 1.5), (.3, 1.54)],
      ['metalDark', 'metal', 'metal', 'cream', 'metal', 'metal', 'steel', 'steel'], n=12, angle=40)
    L(0, 0, .45, [(.815, 0), (.815, .5)], 'ink', n=12, cap=False)
    C(0, 0, 1.54, .2, .22, 'ink', n=8)
    C(0, 0, 1.76, .27, .16, 'sun', n=8)
    C(0, -.26, 1.84, .07, .16, 'ink', n=5, axis='y')
    T(0, 0, 1.3, .86, .05, 'sun', n=12, m=4)
