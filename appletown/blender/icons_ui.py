# icons_ui.py : Appletown's interface symbols and dig treasures as rendered icons, img/icons/<name>.webp.
# Run:  env PATH=/usr/bin:/bin ~/.local/bin/memcap 8G blender -b -P appletown/blender/icons_ui.py -- coin star
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from icons_kit import *
cos = lambda a: math.cos(rad(a)); sin = lambda a: math.sin(rad(a))
def rect(x0, z0, x1, z1): return [(x0, z0), (x1, z0), (x1, z1), (x0, z1)]
def rrect(x0, z0, x1, z1, r, n=5):
    P = []
    for cx, cz, a in ((x1 - r, z0 + r, -90), (x1 - r, z1 - r, 0), (x0 + r, z1 - r, 90), (x0 + r, z0 + r, 180)):
        P += [(cx + r * cos(a + 90 * i / n), cz + r * sin(a + 90 * i / n)) for i in range(n + 1)]
    return P
def disc(r, th, m, n=40, edge=.04):
    "A coin-like disc facing the viewer, centred on the origin."
    with tf(rx=-90): lathe([(r - edge, -th / 2), (r, -th / 2 + edge), (r, th / 2 - edge), (r - edge, th / 2)], m, n=n)

def coin():
    "Gold coin with a raised rim and a deep amber apple: the emblem is darker than the field so it survives at small sizes."
    g = mat('#f9c22b', .46, metal=.3, spec=.5, coat=.08, emit=.06); g2 = mat('#ffd95a', .46, metal=.3, spec=.5, coat=.08, emit=.06); amber = mat('#c96a0a', .5, metal=.2, spec=.4, emit=.04); leaf = mat('#a8540a', .5, metal=.2, spec=.4)
    with tf(0, 0, .52, rz=24):
        disc(.5, .15, g)
        with tf(rx=-90): torus(.425, .06, g2, z=.065, n=44, k=8)
        for sx in (-1, 1): extr(ring2(sx * .085, -.05, .15, .17, 24), .09, amber, bev=.035, seg=2, y=.085)
        extr([(.0, .12), (.11, .16), (.2, .29), (.07, .26)], .08, leaf, bev=.02, y=.085); extr(rect(-.022, .08, .022, .2), .08, leaf, bev=.012, y=.085)

def star():
    with tf(0, 0, .52, rz=20, rx=6): extr(star2(.52, .27), .24, mat('#ffc824', .5, metal=.12, spec=.4, coat=.05, emit=.06), bev=.1, seg=3)

def people():
    "Three little townsfolk figures: a round head with hair or a hat on a simple coloured body."
    def fig(col, skin, hair, hat=None, s=1):
        m = G(col, rough=.55); sk = G(skin, rough=.6, coat=0, spec=.3, emit=.04); hm = Mt(hair, rough=.7); dk = G('#2a2233', rough=.3)
        with tf(s=s):
            lathe([(.25, 0), (.31, .04), (.32, .12), (.22, .46), (.14, .56)], m, n=30); sph(0, 0, .78, .26, sk, sub=4)
            with tf(0, -.03, .78, rx=18): lathe([(.275 * cos(e), .275 * sin(e)) for e in range(8, 91, 10)], hm, n=24)
            for sx in (-1, 1): sph(sx * .095, .225, .78, .04, dk, 1, .6, 1.2, sub=2); sph(sx * .17, .19, .71, .04, G(mix(skin, '#ff5a74', .45)), 1, .4, .8, sub=2)
            tube([(.07 * cos(a), .235 - abs(cos(a)) * .02, .7 + .05 * sin(a)) for a in range(210, 335, 20)], .014, G('#8a2433'), 5)
            if hat == 'straw':
                st = Mt('#f0c555', rough=.8)
                with tf(0, -.03, .93, rx=14): lathe([(.2, .03), (.42, -.01), (.44, .01), (.2, .06)], st, n=30); lathe([(.21, .03), (.2, .13), (.15, .19), (0, .21)], st, n=24); torus(.21, .03, G('#e4472e'), z=.06, n=24, k=6)
            if hat == 'bun': sph(0, -.08, 1.07, .12, hm, sub=3)
    with tf(.02, -.16, 0): fig('#e8483c', '#e3a374', '#b9532b', 'straw', 1.08)
    with tf(-.42, .1, 0): fig('#2f9fe8', '#ab744d', '#2a2230', 'bun', .9)
    with tf(.46, .14, 0): fig('#ffc824', '#ffd2ab', '#8b5a34', None, .8)

def storage():
    def W2(c): return mat(c, .65, noise=.16, var=.12, nscale=7, spec=.25)
    w1 = W2('#dba35c'); w2 = W2('#b97a3c'); w3 = W2('#e9bd7c'); nail = Metal('#6b7488')
    with tf(rz=28):
        rbox(0, 0, .02, .8, .8, .72, W2('#a86c34'), r=.01, seg=1)
        for i in range(4):
            z = .04 + i * .18
            rbox(0, .41, z, .84, .04, .16, w1 if i % 2 else w3, r=.012, seg=1); rbox(.41, 0, z, .04, .84, .16, w1 if i % 2 else w3, r=.012, seg=1)
            rbox(0, -.41, z, .84, .04, .16, w1, r=.012, seg=1); rbox(-.41, 0, z, .04, .84, .16, w1, r=.012, seg=1)
        for sx in (-1, 1):
            for sy in (-1, 1): rbox(sx * .41, sy * .41, 0, .12, .12, .78, w2, r=.015, seg=1)
        for sx in (-1, 1): rbox(sx * .29, 0, .7, .2, .9, .07, w3 if sx < 0 else w1, r=.012, seg=1)
        rbox(0, 0, .7, .34, .9, .07, w1, r=.012, seg=1)
        for sy in (-1, 1): rbox(0, sy * .4, .74, .92, .13, .06, w2, r=.012, seg=1)
        for sx in (-1, 1):
            for sy in (-1, 1): sph(sx * .36, sy * .4, .8, .022, nail, sub=1)
            for z in (.12, .66): sph(sx * .41, .475, z, .02, nail, sub=1); sph(.475, sx * .41, z, .02, nail, sub=1)

def xp():
    b1 = G('#2f8fe8'); b2 = G('#5fb4ff'); b3 = G('#1f6fc8'); 
    with tf(0, 0, .72, rz=18):
        for sx in (-1, 1):
            with tf(sx * .16, -.03, -.3, ry=sx * 14): extr([(-.14, 0), (.14, 0), (.14, -.46), (0, -.34), (-.14, -.46)], .05, b3 if sx > 0 else b1, bev=.015)
        for i in range(14):
            a = 360 * i / 14
            with tf(.4 * cos(a), 0, .4 * sin(a), sc=(1, .5, 1)): sph(0, 0, 0, .115, b1 if i % 2 else b3, sub=2)
        disc(.41, .12, b1); 
        with tf(0, .06, 0): disc(.33, .06, b2)
        with tf(0, .1, 0): extr(star2(.26, .125), .08, Gold('#ffc824'), bev=.03)

def build():
    "A claw hammer leaning right: a big steel-blue head with a bright striking face, a red grip."
    wood = Wood('#e09a45'); steel = mat('#4f86cc', .42, metal=.3, spec=.5, coat=.08); face = mat('#e6eef8', .35, metal=.3, spec=.6, emit=.08); dk = mat('#3a66a8', .42, metal=.3, spec=.5); grip = G('#e4472e', rough=.55)
    with tf(-.26, 0, .06, ry=30, rz=-12):
        limb((0, 0, .0), (0, 0, .98), .105, .092, wood, 12); limb((0, 0, 0), (0, 0, .36), .124, .118, grip, 12); sph(0, 0, 0, .124, grip, sub=2)
        for z in (.09, .18, .27): torus(.124, .016, G('#b52f1c'), z=z, k=6, n=16)
        with tf(0, 0, 1.02, s=1.7):
            rbox(0, 0, -.12, .26, .24, .26, steel, r=.04)
            with tf(ry=90): lathe([(.1, .1), (.1, .24), (.15, .27), (.15, .38)], steel, n=24); lathe([(0, .38), (.135, .38), (.12, .41), (0, .415)], face, n=24)
            with tf(ry=-90): lathe([(.1, .1), (.09, .2)], dk, n=16)
            extr([(-.12, .1), (-.3, .12), (-.46, .04), (-.5, -.08), (-.4, -.02), (-.28, .0), (-.12, -.08)], .2, steel, bev=.03)

def orders():
    board = Wood('#b9773a'); paper = Mt('#fffdf3', rough=.6, ao=.3); line = Mt('#8fa6c8'); steel = Metal('#aab4c8'); tick = G('#2fae4a'); box_ = Mt('#dfe6f0')
    with tf(0, 0, .04, rz=22, rx=10):
        extr(rrect(-.44, 0, .44, 1.1, .07), .08, board, bev=.02)
        extr(rrect(-.35, .07, .35, .95, .03), .03, paper, bev=.008, y=.05)
        for z in (.68, .32):                                   # two large ticks, each with one thick line
            extr(rrect(-.29, z - .12, -.05, z + .12, .03), .02, box_, bev=.005, y=.07)
            extr([(-.27, z + .0), (-.215, z + .055), (-.165, z - .015), (-.035, z + .17), (.02, z + .12), (-.165, z - .125)], .04, tick, bev=.012, y=.085)
            extr(rrect(.03, z - .05, .28, z + .05, .045), .022, line, bev=.006, y=.07)
        extr(rrect(-.22, .9, .22, 1.12, .05), .1, steel, bev=.03, y=.055); 
        with tf(0, .06, 1.17, rx=-90): torus(.08, .034, steel, n=20, k=8)

def barn():
    "A simplified barn for the button: big red front with a white X door, a broad blue-grey gambrel roof and the red-roofed cupola."
    red = Mt('#d93b30', rough=.75); red2 = Mt('#b82a24', rough=.75); wh = Mt('#fff6e4', rough=.7); roof = Mt('#6f7fb8', rough=.7); cr = Mt('#e23a32', rough=.6); gold = Gold()
    GB = [(-.56, .52), (-.4, .92), (0, 1.14), (.4, .92), (.56, .52)]                    # the gambrel line
    front = [(-.5, 0), (.5, 0), (.5, .52), (.36, .88), (0, 1.07), (-.36, .88), (-.5, .52)]
    band = lambda th, o=0: [(x * (1 + o), z + o * .1) for x, z in GB] + [(x * (1 + o) * (1 - th / abs(x) if x else 1), z - th * (1.0 if x else 1.1)) for x, z in GB[::-1]]
    with tf(.04, 0, 0, rz=-30):
        extr(front, 1.05, red, bev=.015, seg=1)
        extr(band(.1, .06), 1.22, roof, bev=.02, seg=1)
        extr(band(.07, .0), 1.12, wh, bev=.01, seg=1)
        rbox(0, 0, 0, 1.03, 1.08, .07, Mt('#b7b0a8'), r=.01, seg=1)                     # stone footing
        for sx in (-1, 1): rbox(sx * .5, .525, .0, .08, .04, .56, wh, r=.008, seg=1)
        y = .53                                                                         # the door: white frame, X braces
        extr(rect(-.33, .04, .33, .62), .03, wh, bev=.006, y=y); extr(rect(-.27, .07, .27, .56), .03, red2, bev=.004, y=y + .012)
        for s in (-1, 1): extr([(-.27, .07), (-.2, .07), (.27, .5), (.27, .56), (.2, .56), (-.27, .13)] if s > 0 else [(.27, .07), (.27, .13), (-.2, .56), (-.27, .56), (-.27, .5), (.2, .07)], .03, wh, bev=.004, y=y + .028)
        extr(rect(-.03, .07, .03, .56), .03, wh, bev=.004, y=y + .034)
        with tf(0, y, .83, rx=-90): lathe([(.0, 0), (.13, 0), (.13, .03)], wh, n=20); lathe([(0, .03), (.085, .03), (.085, .04)], Mt('#4a5a8c'), n=16)
        with tf(0, -.02, 1.1):                                                          # the cupola on the ridge: white box, red pyramid roof, gold vane
            rbox(0, 0, 0, .34, .34, .26, wh, r=.012, seg=1)
            for a in (0, 90): rbox(0, 0, .08, .36 if a else .2, .2 if a else .36, .12, Mt('#4a5a8c'), r=.006, seg=1)
            with tf(rz=45): lathe([(.34, .24), (.34, .27), (0, .52)], cr, n=4, smooth=False)
            limb((0, 0, .5), (0, 0, .68), .014, .014, gold, 6); sph(0, 0, .7, .04, gold, sub=2); limb((-.12, 0, .62), (.12, 0, .62), .014, .014, gold, 6)

def move():
    A = [(-.09, .3), (-.24, .3), (0, .54), (.24, .3), (.09, .3), (.09, .09)]; P = []
    for k in range(4):
        P += A; A = [(z, -x) for x, z in A]
    with tf(0, 0, .56, rz=9, rx=2):
        extr(P, .2, Sh('#2f9fe8'), bev=.07, seg=3)
        with tf(0, .1, 0): sph(0, 0, 0, .1, G('#ffffff'), 1, .5, 1, sub=2)

def menu():
    with tf(0, 0, 0, rz=20, rx=8):
        extr(rrect(-.5, 0, .5, 1.0, .2, 8), .22, Sh('#17a2a2'), bev=.07, seg=3)
        for z in (.26, .5, .74): extr(rrect(-.3, z - .065, .3, z + .065, .065, 6), .1, G('#fff8e6'), bev=.035, seg=2, y=.12)

def pickaxe():
    "A pickaxe standing with its handle leaning left: one long curved iron head with two points, wider than the handle is tall."
    wood = Wood('#d98a3a'); steel = Metal('#8f9bb6'); tip = mat('#e6ecf5', .35, metal=.3, spec=.6, emit=.06); dk = Metal('#5f6a88')
    with tf(.1, 0, .04, ry=-16, rz=10):
        limb((0, 0, 0), (0, 0, 1.0), .1, .085, wood, 12); sph(0, 0, 0, .1, wood, sub=2)
        with tf(0, 0, .96):
            rbox(0, 0, -.14, .3, .3, .3, dk, r=.05)
            R = .78
            for s in (-1, 1):
                A = (0, 9, 18, 27, 36, 45, 54, 62); pts = [(s * (.02 + R * sin(a)), 0, R * cos(a) - R + .04) for a in A]
                tube(pts[:6], .13, steel, 12, r1=.075); tube(pts[5:], .075, tip, 10, r1=.02)

def ticket():
    "One big red ticket with deep notches, a tear-off stub and a large cream star."
    red = G('#e4452f', rough=.5); red2 = G('#ff7d66', rough=.5); cream = G('#fff3c4', rough=.5)
    N = .17; P = rrect(-.64, -.38, .64, .38, .06, 3)
    left = [(-.64, N)] + [(-.64 + N * cos(a), N * sin(a)) for a in range(75, -76, -15)] + [(-.64, -N)]
    right = [(.64, -N)] + [(.64 - N * cos(a), -N * sin(a)) for a in range(75, -76, -15)] + [(.64, N)]
    Q = P[:4] + right + P[4:12] + left + P[12:]
    with tf(0, 0, .56, ry=-14, rz=14, rx=4):
        extr(Q, .09, red, bev=.025)
        extr(rrect(-.4, -.29, .22, .29, .05, 3), .02, red2, bev=.006, y=.05)
        for z in (-.27, -.135, 0, .135, .27): sph(.34, .045, z, .036, cream, 1, .5, 1, sub=2)
        with tf(-.09, .06, 0): extr(star2(.26, .12), .05, cream, bev=.015)

def lock():
    "Steel-blue body, gold shackle."
    b = mat('#4f86cc', .55, metal=.15, spec=.4); b2 = mat('#7fb1ea', .55, metal=.15, spec=.4); gold = mat('#f7bd28', .46, metal=.3, spec=.5, coat=.08, emit=.06); dk = G('#1f2f55')
    with tf(rz=22):
        tube([(-.21, 0, .5)] + [(p[0], 0, p[2]) for p in arc(0, .8, .21, 180, 0, 12)] + [(.21, 0, .5)], .08, gold, 12)
        rbox(0, 0, 0, .78, .34, .62, b, r=.1, seg=4)
        extr(rrect(-.3, .08, .3, .54, .06), .03, b2, bev=.01, y=.17)
        with tf(0, .19, .37, sc=(1, .3, 1)): sph(0, 0, 0, .1, dk, sub=2)
        extr([(-.04, .35), (.04, .35), (.07, .15), (-.07, .15)], .04, dk, bev=.01, y=.185)

def check():
    with tf(0, 0, .54, rz=18, rx=6):
        disc(.52, .2, mat('#35b84f', .52, spec=.4, coat=.06), edge=.07)
        with tf(rx=-90): torus(.44, .03, G('#7fe08e', rough=.55), z=.09, n=44, k=6)
        extr([(-.3, .0), (-.2, .1), (-.07, -.03), (.2, .26), (.3, .16), (-.07, -.24)], .1, G('#ffffff', ao=.3, rough=.55), bev=.035, y=.13)

def clock():
    red = G('#ee4438'); face = Mt('#fff9ea', rough=.5, ao=.3); dk = G('#3d4a6a'); gold = Gold()
    with tf(0, 0, .58, rz=18):
        for sx in (-1, 1):
            limb((sx * .28, 0, -.36), (sx * .4, 0, -.58), .06, .05, dk, 10); sph(sx * .4, 0, -.57, .06, dk, sub=2)
            with tf(sx * .3, 0, .42, ry=sx * 32): lathe([(.2, 0), (.19, .08), (.1, .17), (0, .19)], gold, n=20); sph(0, 0, .2, .04, gold, sub=2)
        limb((0, 0, .44), (0, 0, .62), .03, .03, dk, 8); limb((-.1, 0, .62), (.1, 0, .62), .04, .04, dk, 8)
        disc(.5, .26, red, edge=.06)
        with tf(0, .1, 0): disc(.4, .08, face, edge=.01)
        for i in range(12):
            a = 30 * i; L = .06 if i % 3 == 0 else .03
            limb((.31 * cos(a), .145, .31 * sin(a)), ((.31 + L) * cos(a), .145, (.31 + L) * sin(a)), .016, .016, dk, 6)
        limb((0, .16, 0), (.0, .16, .27), .028, .022, dk, 8); limb((0, .16, 0), (.17, .16, .06), .032, .026, dk, 8); sph(0, .16, 0, .05, red, 1, .6, 1, sub=2)

def gift():
    red = G('#ee3d3d'); red2 = G('#ff5a52'); yel = G('#ffcf2e'); yel2 = G('#ffdf66')
    with tf(rz=28):
        rbox(0, 0, 0, .8, .8, .56, red, r=.04)
        rbox(0, 0, .52, .9, .9, .2, red2, r=.04)
        rbox(0, 0, .0, .2, .82, .57, yel, r=.02); rbox(0, 0, .0, .82, .2, .57, yel, r=.02)
        rbox(0, 0, .515, .22, .92, .215, yel2, r=.02); rbox(0, 0, .515, .92, .22, .215, yel2, r=.02)
        for s in (-1, 1):
            with tf(s * .04, 0, .74, ry=s * 58): 
                with tf(0, 0, .2, rx=90): torus(.15, .07, yel, n=20, k=10)
            tube([(s * .04, .04, .74), (s * .2, .2, .76), (s * .3, .36, .72)], .05, yel2, 8)
        sph(0, 0, .78, .1, yel2, sub=2)

def heart():
    with tf(0, 0, .56, rz=18, rx=4): puff(heart2(1.0, 64), .46, mat('#f0364a', .55, spec=.35, coat=.04), c=(0, -.02), steps=8, edge=.62)

def feed():
    "A wooden feeding trough on two legs, heaped with a few big grains."
    w1 = Wood('#c98a4a'); w2 = Wood('#a86c34'); w3 = Wood('#e0a868'); seed(3)
    gm = [G('#f3b21f', rough=.5), G('#ffd45a', rough=.5), G('#e58a1e', rough=.5), G('#fbe6a0', rough=.6)]
    End = [(-.2, .12), (.2, .12), (.36, .56), (-.36, .56)]
    with tf(rz=32):
        for sy in (-1, 1):
            extr(End, .07, w2, bev=.015, y=sy * .62)
            with tf(0, sy * .5, 0): rbox(0, 0, 0, .56, .1, .14, w2, r=.02, seg=1)
        for sx in (-1, 1):
            with tf(sx * .27, 0, .12, ry=sx * 20): rbox(0, 0, 0, .06, 1.22, .47, w1 if sx < 0 else w3, r=.015, seg=1)
        rbox(0, 0, .11, .42, 1.2, .06, w2, r=.01, seg=1)
        with tf(0, 0, .5, sc=(1, 1, .5)): sph(0, 0, 0, 1, Mt('#d39a36'), .3, .58, .2, sub=3)
        for i, (x, y) in enumerate(((0, -.44), (.1, -.3), (-.1, -.2), (.06, -.08), (-.08, .06), (.1, .2), (-.06, .32), (.04, .46), (.0, -.1), (0, .18), (-.14, -.4), (.14, .4))):
            with tf(x, y, .58 + (.06 if i > 7 else 0) - x * x * 2, rz=rnd(0, 360), rx=rnd(-20, 20)): sph(0, 0, 0, .11, gm[i % 4], 1.3, .9, .7, sub=3)

def oldcoin():
    "An old bronze coin gone bright green: a thick worn brass rim, a small square hole, raised marks and pale patina spots."
    pat = mat('#3fc49c', .8, noise=.12, nscale=7, spec=.25, emit=.05); pat2 = mat('#a9f0d2', .6, spec=.3, emit=.08); br = mat('#e0a83a', .4, metal=.4, spec=.6, coat=.1, emit=.05); br2 = mat('#ffdc7a', .35, metal=.4, spec=.6, coat=.15, emit=.1); seed(12)
    with tf(0, 0, .52, rz=-22, rx=-4):
        holed_disc(.5, .09, .1, pat)
        with tf(rx=-90): torus(.44, .085, br, z=.0, n=44, k=10)                                   # thick worn rim
        for a in (0, 90, 180, 270):
            with tf(ry=a): rbox(0, .03, .09, .27, .06, .055, br2 if a in (90, 180) else br, r=.012, seg=1)                     # raised frame round the hole
        for a in (0, 90, 180, 270):                                                                                          # four raised marks: bar, dots, bar, dots
            with tf(ry=a):
                if a % 180 == 0: rbox(0, .03, .2, .05, .06, .1, br, r=.012, seg=1); rbox(0, .03, .225, .16, .06, .04, br, r=.012, seg=1)
                else:
                    for x in (-.07, .07): sph(x, .05, .25, .05, br, 1, .5, 1, sub=2)
        for a, r, s in ((225, .27, .07), (135, .28, .055), (45, .27, .06), (318, .26, .075), (20, .3, .035)): sph(r * cos(a), .045, r * sin(a), s, pat2, 1, .15, 1, sub=2, jit=.12)

def pot():
    clay = Mt('#d86f3d', rough=.6, noise=.04, nscale=8, spec=.35); dk = Mt('#7a3520'); cr = Mt('#ffe3b0')
    P = [(.2, 0), (.25, .03), (.4, .28), (.46, .5), (.42, .72), (.27, .9), (.2, .98), (.2, 1.06), (.28, 1.14), (.3, 1.17), (.24, 1.17)]
    lathe(P, clay, n=36); lathe([(0, 1.171), (.24, 1.172)], dk, n=24)
    for z0, z1, m in ((.4, .44, dk), (.6, .64, dk)): lathe([(pr(P, z0) + .004, z0), (pr(P, z1) + .004, z1), (pr(P, z1) - .02, z1), (pr(P, z0) - .02, z0), (pr(P, z0) + .004, z0)], m, n=36)
    for i in range(14):
        a = 360 * i / 14; r = pr(P, .52) + .002
        with tf(r * cos(a), r * sin(a), .52, rz=a): sph(0, 0, 0, .05, cr, .2, .8, 1.3, sub=1)
    for s in (-1, 1): tube([(s * .2, 0, 1.04), (s * .38, 0, 1.06), (s * .47, 0, .95), (s * .45, 0, .8), (s * .4, 0, .72)], .045, clay, 10)
    tube([(.1, .44, .34), (.16, .4, .26), (.12, .38, .18), (.18, .34, .1)], .012, dk, 5)

def fossil():
    "An ammonite: a ribbed bone-coloured spiral shell set in a slab of dark stone."
    rock = Mt('#74697c', rough=.9, noise=.12, nscale=6); rec = Mt('#5c5266', rough=.9); sh = Mt('#f3dfae', rough=.7, spec=.3); sh2 = Mt('#d9b574', rough=.75, spec=.3)
    with tf(0, 0, .46, rx=-62):
        blob(0, 0, 0, 1, rock, .64, .58, .15, amp=.06, sd=7, sub=4)
        with tf(.0, .0, .12, rz=-30, sc=(1, 1, .6)):
            g = 2.25; c = .36; R0 = .345; turns = 2.4; n = 70; prev = None
            for i in range(n + 1):
                th = turns * 360 * i / n; r = R0 * g ** (th / 360 - turns); rho = c * r; p = (r * cos(th), r * sin(th), rho * .55)
                if prev: limb(prev[0], p, prev[1], rho, sh, 10)
                sph(p[0], p[1], p[2], rho, sh, sub=2); prev = (p, rho)
            k = 0; th = 30
            while th < turns * 360:                              # ribs across the whorl, wider apart as the shell grows
                r = R0 * g ** (th / 360 - turns); rho = c * r
                with tf(r * cos(th), r * sin(th), rho * .55, rz=th): sph(0, 0, 0, rho * 1.13, sh2, 1, .2, 1, sub=2)
                th += 24 if th < 360 else 17 if th < 620 else 13

def gem():
    "A cut stone: pale flat table on top, a ring of crown facets, and a pavilion that comes to a point; every facet its own shade."
    pal = ['#aeeeff', '#9aeaff', '#5fd2fa', '#2fb0ee', '#1c8cd8', '#156cbc', '#0f529c']
    fm = lambda i: mat(pal[max(0, min(len(pal) - 1, i))], .3, emit=.22, spec=.5, ao=.15)
    n = 8; T = [(.36 * cos(22.5 + 45 * i), .36 * sin(22.5 + 45 * i), .92) for i in range(n)]; Gd = [(.58 * cos(22.5 + 45 * i), .58 * sin(22.5 + 45 * i), .68) for i in range(n)]
    with tf(0, 0, 0, rx=-3, rz=8):
        mesh(T, [tuple(range(n))], fm(0))
        for i in range(n):
            j = (i + 1) % n; am = 45 * i + 45; L = .5 + .5 * cos(am - 150)
            mesh([T[i], T[j], Gd[j], Gd[i]], [(0, 1, 2, 3)], fm(round(1 + (1 - L) * 2.2 + (i % 2) * .9)))
            mesh([Gd[i], Gd[j], (0, 0, 0)], [(0, 1, 2)], fm(round(2.6 + (1 - L) * 2.6 + ((i + 1) % 2) * 1.2)))

def strongbox():
    st = mat('#7fa2dc', .45, metal=.2, spec=.5); st2 = mat('#5f84c4', .45, metal=.2, spec=.5); g = Gold(); g2 = Gold('#ffd95a'); dk = G('#1f2a4a')
    with tf(rz=28):
        rbox(0, 0, 0, 1.0, .64, .46, st, r=.03)
        with tf(0, 0, .44, sc=(1, 1, .62)):
            with tf(ry=90): lathe([(.32, -.5), (.32, .5)], st, a0=90, a1=270, n=16)
        for x in (-.32, .32):                                  # wide gold bands
            rbox(x, 0, -.005, .17, .67, .47, g, r=.01, seg=1)
            with tf(x, 0, .44, sc=(1, 1, .62)):
                with tf(ry=90): lathe([(.337, -.085), (.337, .085)], g, a0=90, a1=270, n=16)
            for z in (.1, .34): sph(x, .34, z, .035, dk, sub=2)
        rbox(0, 0, .4, 1.03, .67, .07, st2, r=.01, seg=1)
        rbox(0, .33, .2, .32, .06, .36, g2, r=.03)             # a big lock plate
        with tf(0, .37, .42, sc=(1, .3, 1)): sph(0, 0, 0, .065, dk, sub=2)
        extr([(-.025, .42), (.025, .42), (.05, .28), (-.05, .28)], .02, dk, bev=.004, y=.365)
        for s in (-1, 1): 
            with tf(s * .5, 0, .26, rx=0): tube([(0, -.1, 0), (s * .07, -.1, -.02), (s * .07, .1, -.02), (0, .1, 0)], .028, g, 8)

def holed_disc(R, h, th, m, n=32):
    "A round plate R wide and th thick, facing the viewer, with a square hole of half-width h through it."
    V, F = [], []
    for y in (th / 2, -th / 2):
        for i in range(n):
            a = 45 + 360 * i / n; c, s_ = cos(a), sin(a); k = h / max(abs(c), abs(s_)); V.append((R * c, y, R * s_)); V.append((k * c, y, k * s_))
    for i in range(n):
        j = (i + 1) % n; o0, i0, o1, i1 = 2 * i, 2 * i + 1, 2 * j, 2 * j + 1; B = 2 * n
        F += [(o0, o1, i1, i0), (B + o0, B + i0, B + i1, B + o1), (o0, B + o0, B + o1, o1), (i0, i1, B + i1, B + i0)]
    kit._mesh(V, F, m, False)

# Things that stand or lie on the ground keep the contact shadow; emblems shown face-on or held up have none.
NS = dict(shadow=0)
def blob(x, y, z, r, m, sx=1, sy=1, sz=1, amp=.05, sd=1, sub=5):
    "A fine smooth ball with slow lumps (amp of its radius): stones."
    bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=sub, radius=1); seed(sd)
    W = [(Vector((rnd(-1, 1), rnd(-1, 1), rnd(-1, 1))).normalized() * rnd(1.6, 3.4), rnd(0, 6.3)) for i in range(6)]
    for v in bm.verts: v.co *= r * (1 + amp * sum(math.sin(w.dot(v.co) + ph) for w, ph in W) / 2.4)
    bmesh.ops.transform(bm, matrix=Matrix.Translation((x, y, z)) @ Matrix.Diagonal((sx, sy, sz, 1)), verts=bm.verts[:])
    kit._emit(bm, m, True)

icons(dict(coin=(coin, NS), star=(star, NS), people=people, storage=storage, xp=(xp, NS), build=(build, NS), orders=(orders, NS), barn=barn,
           move=(move, NS), menu=(menu, NS), pick=(pickaxe, NS), ticket=(ticket, NS), lock=lock, check=(check, NS), clock=clock, gift=gift,
           heart=(heart, NS), feed=feed, oldcoin=(oldcoin, NS), pot=pot, fossil=fossil, gem=(gem, NS), strongbox=strongbox))
