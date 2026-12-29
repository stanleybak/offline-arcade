# hub.py : the green, where every area's doorway stands (sheet "hub"), and the landmarks that mark an area as
# finished (sheet "marks"). Run:
#   env PATH=/usr/bin:/bin ~/.local/bin/memcap 8G blender -b -P bushelby/blender/hub.py -- [name prefix ...]
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from bk import *
import barnyard as _barn
KS = 2.6
WOOD = 'wood:#b9773f'; WOODD = 'wood:#8f5a2e'; WOODP = 'wood:#dca96a'; TEAL = '#2fa69a'; CREAM = '#fff3d6'; RED = '#d9483b'; ROSE = '#d9567a'
S = {}
def sprite(sheet='hub', **o):
    def deco(fn): S[fn.__name__] = (sheet, fn, o); return fn
    return deco

S['van'] = ('hub', lambda: _barn.truck(TEAL, CREAM, tilt=TEAL), {})
def front(wall, roofc, doorc, aw):
    "A shop front 5.2 x 2.6 on the ground, centred, its door towards +y."
    with at(-2.6, -1.3, 0, s=KS):
        b = walls(0, 0, 2.0, 1.0, .8, wall, style='board' if wall.startswith('board') else 'plain')
        roof_gable(b, axis='x', col=roofc, style='shingle', rise=.42)
        door(b, 'L', 1.0, w=.36, h=.56, col=doorc, steps=1, glass=True, double=True, porch='hood')
        for u in (.4, 1.6): window(b, 'L', u, .2, w=.42, h=.38, awning=aw, flowerbox=True)
        window(b, 'R', .5, .22, w=.3, h=.36)
S['front_shop'] = ('hub', lambda: front('board:wall.boardTeal', 'honey', 'door.wood', 'accent.poppy'), dict(scale=2))
S['front_cafe'] = ('hub', lambda: front('plaster:#ffd9d2', 'poppy', 'door.blue', 'accent.pink'), dict(scale=2))
@sprite()
def plinth():
    box(0, 0, 0, .8, .8, .12, 'stone:#d9cdb4', .03); box(0, 0, .12, .62, .62, .5, 'stone:#fff6de', .03); box(0, 0, .62, .74, .74, .08, 'stone:#d9cdb4', .03)
@sprite()
def rope():
    "The barrier across a doorway that is still shut: two posts and a red rope along x."
    for sx in (-.75, .75): cyl(sx, 0, 0, .14, .05, Gold(), n=12); cyl(sx, 0, .05, .04, .8, Gold(), n=8); sph(sx, 0, .9, .08, Gold(), sub=2)
    P = [(-.75 + 1.5 * i / 10, 0, .8 - .22 * sin(pi * i / 10)) for i in range(11)]
    tube(P, .045, Mt('#d9483b'), n=8)
@sprite()
def fountain():
    with at(s=KS * 1.15):
        import town_park; town_park.fountain(0, 0)
@sprite()
def bench():
    with at(s=KS): kit.bench(0, 0, 0, w=.6)
@sprite()
def lamp():
    with at(s=KS): kit.lamp(0, 0, h=1.0)
@sprite()
def flowerbed():
    with at(s=KS): flower_bed(-.5, -.3, .5, .3)
@sprite()
def flags():
    "Bunting between two tall poles along x, 6 apart."
    for sx in (-3, 3): cyl(sx, 0, 0, .07, 3.2, 'paint:#fff8e6', n=8); sph(sx, 0, 3.25, .1, Gold(), sub=2)
    cols = [RED, '#ffd23f', TEAL, '#ef6f9a', '#5b86cf']; n = 16
    for i in range(n):
        x = -3 + 6 * (i + .5) / n; z = 3.1 - .5 * sin(pi * (i + .5) / n)
        prism([(x - .16, 0, z), (x + .16, 0, z), (x, 0, z - .34)], (0, .015, 0), 'cloth:' + cols[i % 5])
@sprite()
def statue():
    "The farmhand in gold, holding a pumpkin up."
    g = Gold()
    box(0, 0, 0, 1.2, 1.2, .15, 'stone:#d9cdb4', .03); box(0, 0, .15, .95, .95, .7, 'stone:#fff6de', .03); box(0, 0, .85, 1.05, 1.05, .1, 'stone:#d9cdb4', .03)
    with at(0, 0, .95, rot=45, s=1.15):
        for sy in (-.1, .1): rbox(.03, sy, 0, .2, .13, .11, g, r=.04); limb((0, sy, .44), (0, sy, .09), .078, .07, g)
        rbox(0, 0, .36, .27, .36, .2, g, r=.08); rbox(0, 0, .5, .28, .39, .31, g, r=.1); sph(.01, 0, .99, .205, g)
        lathe([(0, 1.12), (.3, 1.12), (.19, 1.15), (.17, 1.27), (0, 1.32)], g, n=16)
        for sy in (-1, 1): limb((0, sy * .225, .74), (.05, sy * .2, 1.38), .062, .055, g)
        with at(.05, 0, 1.36, s=.42): sph(0, 0, .4, .5, g, 1, 1, .8)
        limb((.05, 0, 1.68), (.07, 0, 1.78), .03, .02, g, 5)
@sprite(scale=2)
def bandstand():
    n = 8; R = 1.5
    cyl(0, 0, 0, R + .15, .3, 'stone:#fff6de', n=n); cyl(0, 0, .3, R, .06, WOODP, n=n)
    for i in range(n): a = (i + .5) * 2 * pi / n; cyl(cos(a) * (R - .12), sin(a) * (R - .12), .36, .06, 2.0, 'paint:#fff8e6', n=8)
    with at(s=KS): roof_cone(0, 0, 2.36 / KS, (R + .1) / KS, .5, col='poppy', n=n)
    for i in range(n):
        if i in (1, 2): continue
        a0, a1 = (i + .5) * 2 * pi / n, (i + 1.5) * 2 * pi / n
        limb((cos(a0) * (R - .12), sin(a0) * (R - .12), .8), (cos(a1) * (R - .12), sin(a1) * (R - .12), .8), .035, .035, 'paint:#fff8e6', 5)

# ---------------------------------------------------------------------------------------------- landmarks
@sprite('marks', scale=2)
def mill():
    "The garden's windmill."
    lathe([(1.05, 0), (1.0, .3), (.62, 3.0), (.6, 3.2)], 'plaster:#fff3d6', n=8, smooth=False); lathe([(1.08, 0), (1.06, .35), (1.0, .35)], 'stonewall:wall.stone', n=8, smooth=False)
    lathe([(.72, 3.2), (.5, 3.6), (0, 3.85)], 'roof:#d9483b', n=8, smooth=False)
    a = pi / 4; hx, hy, hz = cos(a) * .7, sin(a) * .7, 3.25
    limb((cos(a) * .3, sin(a) * .3, hz), (hx, hy, hz), .07, .06, WOODD, 8)
    for k in range(4):
        b = k * pi / 2 + .5; dx, dz = cos(b), sin(b); px, py = -sin(a), cos(a)            # blades turn in the plane that faces the viewer
        P = lambda r, w=0: (hx + .06 * cos(a) + px * (dx * r - dz * w), hy + .06 * sin(a) + py * (dx * r - dz * w), hz + dz * r + dx * w)
        limb(P(0), P(1.9), .04, .03, WOODD, 5)
        prism([P(.45, .04), P(1.85, .04), P(1.85, .46), P(.45, .46)], (cos(a) * .02, sin(a) * .02, 0), 'cloth:#fff8e6')
        for r in (.45, .9, 1.35, 1.85): limb(P(r, .04), P(r, .46), .015, .015, WOODP, 4)
    with at(cos(a) * 1.02, sin(a) * 1.02, 0, rot=45): box(0, 0, 0, .06, .5, .9, 'board:' + TEAL, .02)
    with at(cos(a) * .82, sin(a) * .82, 1.7, rot=45): box(0, 0, 0, .06, .34, .4, 'glass:#ffffff', .0)
@sprite('marks')
def scales():
    "The grocery's golden scales."
    g = Gold(); box(0, 0, 0, .9, .9, .5, 'board:' + TEAL, .03); box(0, 0, .5, 1.0, 1.0, .07, WOODP, .02)
    cyl(0, 0, .57, .22, .08, g, .12, 14); cyl(0, 0, .65, .05, 1.1, g, n=10); sph(0, 0, 1.8, .09, g, sub=2)
    limb((-.62, 0, 1.68), (.62, 0, 1.68), .035, .035, g, 6)
    for sx in (-1, 1):
        for k in range(3): a = k * 2.1; limb((sx * .62, 0, 1.68), (sx * .62 + cos(a) * .22, sin(a) * .22, 1.1), .008, .008, g, 4)
        with at(sx * .62, 0, 1.05): lathe([(0, 0), (.16, 0), (.27, .07), (.25, .08), (.15, .02), (0, .02)], g, n=16)
    good('pumpkin', .3, -.62, 0, 1.07); good('cheese', .26, .62, 0, 1.07)
@sprite('marks')
def bigbarrel():
    "The orchard's great cider barrel, lying along x."
    w = Wood('#c98a52'); R = 1.0
    for sx in (-.7, .7): box(sx, 0, 0, .25, 1.9, .2, WOODD, .03); box(sx, -.7, .2, .25, .4, .3, WOODD, .03); box(sx, .7, .2, .25, .4, .3, WOODD, .03)
    with tf(0, 0, R + .25, ry=90): lathe([(.8, -1.2), (.98, -.6), (1.03, 0), (.98, .6), (.8, 1.2)], w, n=20)
    for x, r in ((-.95, .9), (-.45, 1.01), (.45, 1.01), (.95, .9)): limb((x - .04, 0, R + .25), (x + .04, 0, R + .25), r + .02, r + .02, Metal('#59657a'), 20)
    limb((1.2, 0, R + .25), (1.22, 0, R + .25), .78, .78, 'wood:#e7c08a', 20)
    limb((1.2, 0, .75), (1.5, 0, .75), .05, .05, Metal('#c8a040'), 6); limb((1.42, 0, .75), (1.42, 0, .92), .025, .025, Metal('#c8a040'), 5)
    with at(1.24, 0, R + .25):
        with tf(ry=90, s=.5): sph(0, 0, 0, .45, G('#e2362f', rough=.3), 1, 1, .25)
@sprite('marks', scale=2)
def silo():
    "The barnyard's silo."
    cyl(0, 0, 0, 1.05, .15, 'stonewall:wall.stone', n=16); cyl(0, 0, .15, .95, 3.4, 'board:#fff3d6', n=16)
    for z in (.6, 1.4, 2.2, 3.0): cyl(0, 0, z, .97, .07, Metal('#8892b0'), n=16)
    lathe([(1.02, 3.55), (.85, 3.95), (.45, 4.3), (0, 4.42)], 'roof:#d9483b', n=16); sph(0, 0, 4.45, .09, Gold(), sub=2)
    a = pi / 4
    for s in (-.16, .16): limb((cos(a) * .98 - sin(a) * s, sin(a) * .98 + cos(a) * s, .15), (cos(a) * .98 - sin(a) * s, sin(a) * .98 + cos(a) * s, 3.5), .02, .02, WOODD, 4)
    for i in range(11): z = .4 + i * .3; limb((cos(a) * .98 - sin(a) * -.16, sin(a) * .98 + cos(a) * -.16, z), (cos(a) * .98 - sin(a) * .16, sin(a) * .98 + cos(a) * .16, z), .016, .016, WOODD, 4)
@sprite('marks')
def grandcake():
    "The cafe's showpiece cake on a stand."
    cyl(0, 0, 0, .4, .06, Gold(), n=16); cyl(0, 0, .06, .07, .6, Gold(), n=10); cyl(0, 0, .66, .85, .05, G('#fff8e6'), n=24)
    for k, (r, c) in enumerate(((.72, '#ffd9d2'), (.52, '#fff8e6'), (.33, '#ffd9d2'))):
        z = .71 + k * .42; cyl(0, 0, z, r, .4, G(c, rough=.5), n=24)
        for i in range(int(r * 22)): a = i * 2 * pi / int(r * 22); sph(cos(a) * r, sin(a) * r, z + .4, .06, G('#d9567a'), sub=2); sph(cos(a) * r, sin(a) * r, z + .02, .05, G('#fff8e6'), sub=1)
    good('strawberry', .26, 0, 0, 1.97)

if __name__ == '__main__':
    for name, (sheet, fn, o) in S.items():
        if not want(name): continue
        reset(sum(map(ord, name))); fn(); shot(sheet, name, **o)
