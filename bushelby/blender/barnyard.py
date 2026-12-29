# barnyard.py : the barnyard's pieces (sheet "barn"): the barn, troughs, the feed bin, rail fences, hay, the farm truck,
# and the animals. Animals are named <kind>_<dir>_<frame>: dir k faces k * 90 degrees from +x towards +y, frame 0
# stands and frame 1 is mid-step.
# Run:  env PATH=/usr/bin:/bin ~/.local/bin/memcap 8G blender -b -P bushelby/blender/barnyard.py -- [name prefix ...]
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from bk import *
KS = 2.6
WOOD = 'wood:#b9773f'; WOODD = 'wood:#8f5a2e'; WOODP = 'wood:#dca96a'; TEAL = '#2fa69a'; CREAM = '#fff3d6'; RED = '#d9483b'
S = {}
def sprite(sheet='barn', **o):
    def deco(fn): S[fn.__name__] = (sheet, fn, o); return fn
    return deco

@sprite(scale=2)
def barnhouse():
    "The red barn, 4.4 x 3.4 on the ground, centred; its doors face +y."
    with at(-2.2, -1.7, 0, s=KS):
        b = walls(0, 0, 4.4 / KS, 3.4 / KS, .8, 'board:wall.barnRed', style='board', base='stonewall:wall.stone', base_h=.1, trim='paint:wall.boardWhite', corner=.07, plate=.06)
        roof_gambrel(b, rise=.85, axis='y', col='#8892b0', style='shingle', trim='paint:wall.boardWhite', over=.12, over_end=.12)
        barn_door(b, 'L', b.w / 2, w=.74, h=.62); barn_door(b, 'L', b.w / 2, z=.95, w=.3, h=.3, name='loft')
        window(b, 'R', b.d / 2, .3, w=.26, h=.26, frame='paint:wall.boardWhite')
@sprite()
def trough():
    "A feed trough along x, 1.8 long; the feed is drawn by the game on top (z = .3)."
    for sx in (-.7, .7): box(sx, 0, 0, .1, .5, .16, WOODD, .02)
    box(0, 0, .14, 1.8, .6, .05, WOOD, .015)
    for sy in (-.28, .28): box(0, sy, .14, 1.8, .06, .2, WOODP, .015)
    for sx in (-.88, .88): box(sx, 0, .14, .06, .6, .2, WOODP, .015)
@sprite(shadow=False)
def feed():
    "Grain heaped in a trough."
    for i in range(6): sph(-.62 + i * .25, rnd(-.04, .04), 0, .17, Mt('#f0c860', noise=.2, nscale=90), 1.2, 1.1, .45, sub=2, jit=.08)
@sprite()
def feedbin():
    "A grain bin on legs with a chute: wheat, corn and carrots without the walk."
    for sx in (-.4, .4):
        for sy in (-.4, .4): box(sx, sy, 0, .09, .09, .5, WOODD, .02)
    box(0, 0, .45, 1.0, 1.0, .9, 'board:' + TEAL, .03); lathe([(.74, 1.35), (.5, 1.6), (0, 1.75)], 'roof:#e0a94a', n=4, a0=45, a1=405)
    box(0, .52, .5, .4, .1, .3, Metal('#aeb6c6'), .02); box(0, .6, .3, .5, .3, .06, WOODP, .02)
    for i in range(7): sph(rnd(-.18, .18), .6 + rnd(-.1, .1), .37, .07, Mt('#f0c860'), sub=1)
@sprite()
def rail_x():
    with at(s=KS): fence([(0, 0), (2 / KS, 0)], kind='rail')
@sprite()
def rail_y():
    with at(s=KS): fence([(0, 0), (0, 2 / KS)], kind='rail')
@sprite()
def hay():
    with at(s=KS): hay_bale(0, 0, 10); hay_bale(.04, .02, -8, z=.17); hay_bale(.38, .05, 80)
@sprite()
def churns():
    with at(s=KS): churn(0, 0); churn(.19, .05, .85)
@sprite()
def coop():
    "A little hen house on legs."
    with at(-.7, -.55, 0, s=KS):
        z0 = .16; b = walls(0, 0, 1.4 / KS, 1.1 / KS, .32, 'board:wall.boardYellow', z=z0, style='board', base=None, trim='paint:trim.white', corner=.04, plate=.03)
        for xx in (b.x0 + .04, b.x1 - .04):
            for yy in (b.y0 + .04, b.y1 - .04): box(xx, yy, 0, .045, .045, z0, 'wood:trim.wood', .008)
        roof_gable(b, rise=.22, axis='y', col='poppy', style='shingle', trim='paint:trim.white', over=.07, over_end=.07)
        with on(b, 'L', b.w / 2, 0):
            limb((0, .0, .13), (0, .024, .13), .09, .09, 'paint:#3a2418', 12, False)
            prism([(-.07, .03, .02), (.07, .03, .02), (.07, .4, -z0 + .01), (-.07, .4, -z0 + .01)], (0, 0, .02), 'wood:wall.woodPale')

# ---------------------------------------------------------------------------------------------- the truck
def truck(body, bed, tilt=None):
    "A flatbed truck along x, 3.4 long, the cab at +x. The bed floor is at z = .55 from x = -1.65 to .4."
    dk = Mt('#3a3340'); tyre = Mt('#2b2730', rough=.9)
    box(-.1, 0, .32, 3.2, 1.0, .14, dk, .03)
    for x in (-1.05, 1.08):
        for sy in (-1, 1):
            limb((x, sy * .5, .3), (x, sy * .68, .3), .3, .3, tyre, 16); limb((x, sy * .66, .3), (x, sy * .7, .3), .15, .15, G('#fff8e6'), 10)
        if x < 0: rbox(x, 0, .5, .8, 1.34, .12, G(body), r=.04)
    box(-.62, 0, .46, 2.1, 1.3, .09, 'wood:#dca96a', .015)
    for sy in (-.64, .64): box(-.62, sy, .5, 2.1, .05, .26, 'board:' + bed, .012)
    box(-1.66, 0, .5, .05, 1.3, .26, 'board:' + bed, .012); box(.42, 0, .5, .05, 1.3, .55, 'board:' + bed, .012)
    rbox(1.05, 0, .42, 1.2, 1.3, .5, G(body, rough=.35), r=.1); rbox(.9, 0, .86, .86, 1.24, .62, G(body, rough=.35), r=.12)
    gl = G('#bfe6f7', rough=.15, coat=.4)
    box(1.34, 0, .96, .03, 1.02, .4, gl, .01)
    for sy in (-.625, .625): box(.92, sy, .98, .56, .02, .36, gl, .008)
    rbox(1.66, 0, .42, .06, 1.34, .14, Metal('#dfe5f0'), r=.02)
    for sy in (-.45, .45): sph(1.65, sy, .72, .08, G('#fff3b0', emit=.3), .4, 1, 1, sub=2)
    box(1.66, 0, .62, .03, .5, .16, Mt('#3a3340'), .008)
    if tilt:
        for sx in (-1.6, .36):
            for sy in (-.6, .6): limb((sx, sy, .76), (sx, sy, 1.62), .025, .025, WOODD, 5)
        n = 6
        for i in range(n):
            a, b = -1.7 + 2.2 * i / n, -1.7 + 2.2 * (i + 1) / n; m = 'cloth:' + (tilt if i % 2 == 0 else CREAM)
            prism([(a, -.68, 1.6), (b, -.68, 1.6), (b, 0, 1.78), (a, 0, 1.78)], (0, 0, .03), m); prism([(a, 0, 1.78), (b, 0, 1.78), (b, .68, 1.6), (a, .68, 1.6)], (0, 0, .03), m)
S['truck'] = ('barn', lambda: truck(RED, CREAM), {})

# ---------------------------------------------------------------------------------------------- animals, facing +x
def hen(f):
    w = Mt('#fffaf0'); o = G('#ff9a2e', rough=.5); r = G('#e2362f', rough=.5); st = .05 if f else 0
    for sy, k in ((-1, 1), (1, -1)): limb((st * k, sy * .07, .16), (st * k * 2.2, sy * .07, 0), .018, .018, o, 5); box(st * k * 2.2 + .03, sy * .07, 0, .1, .07, .015, o, .004)
    sph(0, 0, .28, .2, w, 1.25, 1, 1); sph(-.2, 0, .36, .13, w, 1, .5, 1.25);
    for sy in (-1, 1): sph(-.02, sy * .17, .29, .13, Mt('#f3e6d0'), 1.2, .3, .8, sub=2)
    hx = .2 + (.03 if f else 0)
    sph(hx, 0, .5, .11, w); limb((hx + .08, 0, .5), (hx + .19, 0, .47), .04, .005, o, 6)
    for i in range(3): sph(hx - .04 + i * .04, 0, .61, .035, r, sub=2)
    sph(hx + .07, 0, .43, .03, r, sub=2)
    for sy in (-1, 1): sph(hx + .06, sy * .085, .53, .02, Mt('#3a2620'), sub=1)
def cow(f):
    w = Mt('#fffaf0'); d = Mt('#4a3a34'); pk = Mt('#f5a9a0'); st = .09 if f else 0
    for x, sy, k in ((.3, -1, 1), (.3, 1, -1), (-.32, -1, -1), (-.32, 1, 1)): limb((x, sy * .15, .4), (x + st * k, sy * .15, .06), .065, .055, w, 6); cyl(x + st * k, sy * .15, 0, .06, .07, d, n=7)
    rbox(0, 0, .36, 1.0, .46, .42, w, r=.16)
    for x, y, z, r in ((-.2, .2, .62, .17), (.2, -.22, .55, .14), (-.36, -.1, .72, .15), (.1, .1, .76, .12)): sph(x, y, z, r, d, 1, .5, .6, sub=2)
    sph(-.05, 0, .36, .1, pk, 1, 1, .6, sub=2)
    hx = .6; rbox(hx, 0, .62, .3, .3, .3, w, r=.1); rbox(hx + .16, 0, .6, .14, .24, .17, pk, r=.06)
    for sy in (-1, 1):
        sph(hx + .13, sy * .11, .81, .025, d, sub=1); sph(hx - .02, sy * .2, .86, .07, d, .5, 1, .5, sub=2); limb((hx - .02, sy * .1, .9), (hx - .02, sy * .16, 1.0), .03, .01, Mt('#f3e6d0'), 5)
        sph(hx + .23, sy * .05, .67, .015, d, sub=1)
    limb((-.5, 0, .7), (-.62, 0, .35), .02, .015, w, 4); sph(-.62, 0, .33, .04, d, sub=1)
def sheep(f):
    wl = Mt('#fff8ec', noise=.1, nscale=30); d = Mt('#4a4048'); st = .06 if f else 0
    for x, sy, k in ((.2, -1, 1), (.2, 1, -1), (-.2, -1, -1), (-.2, 1, 1)): limb((x, sy * .12, .3), (x + st * k, sy * .12, 0), .04, .035, d, 5)
    for i in range(11): a = i * 2.4; q = .2 * math.sqrt(i / 11); sph(cos(a) * q * 1.5, sin(a) * q * .8, .42 + rnd(-.03, .08), .2, wl, sub=2, jit=.06)
    hx = .42; sph(hx, 0, .54, .13, d, 1.1, .9, 1); sph(hx - .04, 0, .65, .1, wl, sub=2, jit=.08)
    for sy in (-1, 1): sph(hx - .03, sy * .15, .58, .05, d, .6, 1.2, .5, sub=2); sph(hx + .1, sy * .06, .58, .018, Mt('#fffaf0'), sub=1)
for kind, fn in (('hen', hen), ('cow', cow), ('sheep', sheep)):
    for d in range(4):
        for f in range(2):
            def one(fn=fn, d=d, f=f):
                with at(0, 0, 0, rot=d * 90): fn(f)
            S['%s_%d_%d' % (kind, d, f)] = ('barn', one, dict(scale=2, samples=96))

if __name__ == '__main__':
    for name, (sheet, fn, o) in S.items():
        if not want(name): continue
        reset(sum(map(ord, name))); fn(); shot(sheet, name, **o)
