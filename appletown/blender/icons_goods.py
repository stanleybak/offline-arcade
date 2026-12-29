# icons_goods.py : the goods of Appletown (the keys of GOODS in js/data.js) as rendered icons, img/icons/<name>.webp.
# Run:  env PATH=/usr/bin:/bin ~/.local/bin/memcap 8G blender -b -P appletown/blender/icons_goods.py -- wheat corn
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from icons_kit import *
cos = lambda a: math.cos(rad(a)); sin = lambda a: math.sin(rad(a))
GREEN = '#43a83a'; GREEN2 = '#6cc644'

def plate(r=.62, col='#f6f3ee', rim='#58b5f0'):
    lathe([(r * .5, 0), (r, .05), (r + .02, .08), (r * .6, .05)], G(col)); torus(r + .005, .022, G(rim), z=.07, n=36, k=8)

def smoothp(P, k=4):
    "A lathe profile with k points put between each pair on a smooth curve through them (rounder turned shapes)."
    Q = []; n = len(P)
    for i in range(n - 1):
        p0 = P[max(i - 1, 0)]; p1 = P[i]; p2 = P[i + 1]; p3 = P[min(i + 2, n - 1)]
        for j in range(k):
            t = j / k; t2 = t * t; t3 = t2 * t
            Q.append(tuple(.5 * (2 * p1[c] + (p2[c] - p0[c]) * t + (2 * p0[c] - 5 * p1[c] + 4 * p2[c] - p3[c]) * t2 + (3 * p1[c] - p0[c] - 3 * p2[c] + p3[c]) * t3) for c in (0, 1)))
    Q.append(tuple(P[-1])); return [(max(r, 0), z) for r, z in Q]

def blob(x, y, z, r, m, sx=1, sy=1, sz=1, amp=.05, sd=1, sub=5):
    "A fine smooth ball with slow lumps (amp of its radius): potatoes, stones."
    bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=sub, radius=1); seed(sd)
    W = [(Vector((rnd(-1, 1), rnd(-1, 1), rnd(-1, 1))).normalized() * rnd(1.6, 3.4), rnd(0, 6.3)) for i in range(6)]
    for v in bm.verts: v.co *= r * (1 + amp * sum(math.sin(w.dot(v.co) + ph) for w, ph in W) / 2.4)
    bmesh.ops.transform(bm, matrix=Matrix.Translation((x, y, z)) @ Matrix.Diagonal((sx, sy, sz, 1)), verts=bm.verts[:])
    kit._emit(bm, m, True)

# ------------------------------------------------------------------------------------------------------------------ crops
def wheat():
    "Three fat ears on a tied bundle of stalks: taller than wide, few large grains, no awns."
    st = Mt('#d9a530', rough=.6); st2 = Mt('#c08a1e', rough=.6); e1 = G('#f0a50e', rough=.5); e2 = G('#ffd84f', rough=.5)
    W = Vector((0, 0, .46))
    def ear(A, yo, L):
        d = Vector((sin(A), yo, cos(A))).normalized(); u = d.cross(Vector((0, 1, 0))).normalized()
        b = W - d * (.46 / d.z); t = W + d * L; limb(b, t, .065, .055, st if A else st2)
        for k in range(3):
            c = t + d * (.1 + k * .22); w = .11 - k * .012
            for sgn in (-1, 1):
                q = c + u * sgn * w + d * (.07 if sgn > 0 else 0); sph(q.x, q.y, q.z, .15 - k * .013, e1 if sgn > 0 else e2, 1, .85, 1.3, sub=3)
        tip = t + d * .76; sph(tip.x, tip.y, tip.z, .125, e2, 1, .9, 1.5, sub=3)
    ear(-33, -.04, .3); ear(33, -.04, .3); ear(0, .06, .5)
    red = G('#e4472e', rough=.55); torus(.13, .08, red, z=.46, k=10)
    with tf(0, .17, .46):
        for sx in (-1, 1): sph(sx * .14, 0, .01, .11, red, 1.3, .7, .85, sub=2); limb((sx * .03, 0, 0), (sx * .13, .03, -.22), .04, .034, red, 6)
        sph(0, .03, 0, .065, red, sub=2)

def corn():
    P = [(0, 0), (.2, .04), (.29, .3), (.3, .6), (.24, .9), (.13, 1.06), (0, 1.12)]
    k1 = G('#ffd21f', rough=.3); k2 = G('#ffbd0a', rough=.3); gr = G(GREEN, rough=.5); gr2 = G(GREEN2, rough=.5)
    with tf(ry=14):
        lathe(P, G('#f2a80a'))
        z = .3; row = 0
        while z < 1.06:
            r = pr(P, z); n = max(5, int(2 * math.pi * r / .105))
            for i in range(n):
                a = 360 * (i + .5 * (row % 2)) / n; sph(r * cos(a), r * sin(a), z, .056, k1 if (i + row) % 3 else k2, 1, 1, .8, sub=2)
            z += .078; row += 1
        for a, h, tilt, m in ((185, .52, 26, gr), (-5, .56, 24, gr), (95, .34, 30, gr2), (250, .5, 15, gr), (40, .3, 34, gr2), (140, .3, 34, gr2)):
            with tf(rz=a):
                with tf(.2, 0, .02, ry=tilt): sph(0, 0, h * .9, 1, m, .075, .21, h);
        cyl(0, 0, -.1, .09, .14, gr2, .07)

def carrot():
    "One fat carrot lying across the frame, tip down left, with a tuft of four big leaves."
    P = smoothp([(0, 0), (.07, .04), (.2, .3), (.3, .62), (.36, .9), (.35, 1.05), (.22, 1.15), (0, 1.17)])
    org = G('#ff8418', rough=.5); dk = G('#e0650c', rough=.5); gr = G(GREEN, rough=.55); gr2 = G(GREEN2, rough=.55)
    with tf(-.5, 0, .1, ry=52):
        lathe(P, org, n=40)
        for z, a0, a1 in ((.34, 30, 150), (.6, 70, 200), (.86, 10, 120)): torus(pr(P, z) - .004, .02, dk, z=z, a0=a0, a1=a1, k=6)
        for a, L, m in ((-52, .5, gr), (-17, .66, gr2), (17, .66, gr), (52, .5, gr2)):
            with tf(0, 0, 1.1, ry=a): limb((0, 0, 0), (0, 0, L * .5), .05, .04, gr2); sph(0, 0, L * .62, .2, m, 1, .7, L / .2 * .5, sub=3)

def strawberry_body(red, seedm, sr=.05):
    P = smoothp([(0, 0), (.08, .04), (.23, .3), (.35, .62), (.4, .82), (.35, .97), (.19, 1.04), (0, 1.05)])
    lathe(P, red, n=40)
    for row, (z, n) in enumerate(((.2, 3), (.42, 5), (.64, 6), (.85, 6))):
        for i in range(n):
            a = 360 * (i + .5 * (row % 2)) / n + 30; r = pr(P, z) + .004 - (sr < .05) * sr * .45; sph(r * cos(a), r * sin(a), z, sr, seedm, 1, 1, 1.35, sub=2)

def strawberry_top(gr, gr2, n=6, s=1.5):
    for i in range(n):
        with tf(0, 0, 1.03, rz=360 * i / n + 10):
            with tf(.17 * s, 0, .0, ry=24): sph(0, 0, 0, .21 * s, gr if i % 2 else gr2, 1, .46, .2, sub=2)
    limb((0, 0, 1.0), (.05, 0, 1.24), .05, .04, gr2)

def strawberry():
    "A strawberry lying on its side, tip to the left, leaves up right; small yellow seeds set into the skin."
    with tf(-.45, 0, .07, ry=60, rz=-18):
        with tf(rz=40): strawberry_body(G('#e8203a', rough=.5), G('#ffd640', rough=.55), sr=.034); strawberry_top(G(GREEN, rough=.6), G(GREEN2, rough=.6))

def tomato():
    red = G('#ee3524', rough=.56, coat=.03, spec=.3); gr = G('#2f8f34', rough=.6)
    sph(0, 0, .41, .52, red, 1, 1, .78, sub=5)
    for i in range(5): sph(.08 * cos(i * 72 + 50), .08 * sin(i * 72 + 50), .41, .47, red, 1, 1, .87, sub=5)
    for i in range(5):
        with tf(0, 0, .8, rz=i * 72 + 20):
            with tf(.15, 0, 0, ry=14): sph(0, 0, 0, .19, gr, 1.15, .3, .14, sub=3)
    limb((0, 0, .78), (.03, 0, .95), .045, .04, gr)

def potato():
    sk = Mt('#d2a15e', rough=.66, noise=.13, var=.06, nscale=9, spec=.3); eye = Mt('#96683a'); fleck = Mt('#b98548', rough=.8)
    def one(sx, sy, sz, eyes, sd):
        blob(0, 0, 0, 1, sk, sx, sy, sz, amp=.05, sd=sd); seed(sd)
        for a, e in eyes:
            d = Vector((cos(a) * cos(e), sin(a) * cos(e), sin(e))); sph(d.x * sx, d.y * sy, d.z * sz, .036, eye, 1, .5, .7, sub=1)
        for i in range(22):                                   # freckles of darker skin
            a = rnd(10, 170); e = rnd(-40, 70); d = Vector((cos(a) * cos(e), sin(a) * cos(e), sin(e))); sph(d.x * sx, d.y * sy, d.z * sz, rnd(.012, .02), fleck, 1, .4, 1, sub=1)
    with tf(-.08, .08, .36, ry=-14, rz=10): one(.56, .38, .36, [(60, 35), (110, 5), (80, -20), (35, 0), (140, 40), (20, 50), (125, -30)], 2)
    with tf(.38, -.3, .27, ry=25, rz=-30): one(.4, .3, .27, [(70, 30), (110, 0), (40, -10), (90, 60)], 3)

def pumpkin():
    o1 = G('#ff8a17', rough=.34); o2 = G('#f9780c', rough=.34); st = G('#7d9a3a', rough=.6)
    sph(0, 0, .36, .34, o2, 1.2, 1.2, .9)
    for i in range(10):
        with tf(rz=36 * i + 90): sph(.27, 0, .37, 1, o1 if i % 2 else o2, .28, .19, .37)
    tube([(0, 0, .66), (0, 0, .8), (-.03, 0, .9), (-.1, 0, .97)], .07, st, r1=.05)
    cyl(0, 0, .66, .12, .05, st, .07, 10)
    with tf(.14, .1, .74, rz=20, ry=10): sph(.12, 0, 0, .15, G(GREEN, rough=.5), 1, .7, .16, sub=2)
    tube([(.02, .08, .72)] + [(.1 + .014 * i + .05 * cos(i * 70), .14 + .05 * sin(i * 70), .76 + .012 * i) for i in range(9)], .014, G(GREEN2), 6)

# ------------------------------------------------------------------------------------------------------------------ feed
def chicken_emblem():
    "White head, a red comb, an orange beak, two eyes: nothing else."
    wh = G('#fffaf0', rough=.6); red = G('#e83b2e', rough=.5); org = G('#ff8a0a', rough=.5); dk = G('#2a2030')
    sph(0, 0, -.02, .2, wh, 1.05, 1, 1, sub=4)
    for x, z, r in ((-.085, .17, .07), (0, .22, .09), (.09, .17, .07)): sph(x, .0, z, r, red, sub=3)
    with tf(0, .14, -.06, rx=-90): lathe([(.1, 0), (.06, .09), (0, .14)], org, n=16)
    for sx in (-1, 1): sph(sx * .095, .165, .045, .042, dk, sub=2)

def cow_emblem():
    "White face, a big pink muzzle, black ears and a black eye patch."
    wh = G('#fffaf0', rough=.6); bl = G('#33282e', rough=.6); pk = G('#ff8fa3', rough=.5)
    sph(0, 0, .04, .19, wh, 1.0, 1, 1.05, sub=4)
    sph(0, .07, -.1, .15, pk, 1.2, .9, .7, sub=4)
    sph(-.09, .1, .09, .085, bl, 1, .9, 1.1, sub=3)
    for sx in (-1, 1):
        sph(sx * .06, .2, -.1, .028, bl, 1, 1, 1.4, sub=2); sph(sx * .09, .175, .085, .04, G('#201820') if sx > 0 else wh, sub=2)
        with tf(sx * .17, 0, .17, ry=sx * 50): sph(0, 0, 0, .1, bl, .5, .5, 1, sub=3)

def sheep_emblem():
    "A white woolly cloud around a plum face with two big white eyes."
    wh = G('#fffaf0', rough=.7); dk = G('#6b4f7a', rough=.6)
    for i in range(7):
        a = 360 * i / 7 + 90; sph(.13 * cos(a), -.02, .0 + .13 * sin(a), .09, wh, sub=3)
    sph(0, -.02, .0, .15, wh, sub=3)
    sph(0, .1, -.03, .1, dk, 1, .9, 1.15, sub=4)
    for sx in (-1, 1):
        with tf(sx * .125, .08, .0, ry=sx * 75): sph(0, 0, 0, .06, dk, .5, .5, 1, sub=2)
        sph(sx * .042, .19, -.01, .036, G('#ffffff'), sub=2); sph(sx * .042, .222, -.012, .018, G('#201820'), sub=1)
    sph(0, .08, .09, .065, wh, sub=3)

def feed_sack(cloth, band, emblem, spill, turn=-10):
    "Each sack has its own cloth colour and a paler band, the animal's head across its front, and a few big pieces of its feed at its foot."
    burl = Mt(cloth, rough=.85, noise=.05, nscale=34); bd = Mt(band, rough=.85); rope = Mt('#8a5a30'); seed(4)
    B = [(.34, 0), (.5, .07), (.55, .3), (.52, .6), (.42, .8), (.24, .92), (.18, .96)]
    with tf(rz=turn):
        with tf(sc=(1, .7, 1)):
            lathe(B, burl, n=32)
            for z0, z1 in ((.06, .13),): lathe([(pr(B, z0) + .006, z0), (pr(B, z1) + .006, z1), (pr(B, z1) - .03, z1), (pr(B, z0) - .03, z0), (pr(B, z0) + .006, z0)], bd, n=32)
            lathe([(.17, .94), (.26, 1.03), (.34, 1.12), (.31, 1.15), (.12, 1.05)], burl, n=14)
            torus(.195, .05, rope, z=.95, k=8)
        for sx in (-1, 1): sph(sx * .45, 0, .06, .1, burl, 1.2, 1, .8, sub=2)
        with tf(0, .35, .42, rx=4, sc=(1.75, .5, 1.75)): emblem()
        spill()

def chickfeed():
    def spill():                                            # four big maize kernels
        gm = [G('#ffb20a', rough=.45), G('#ffd445', rough=.45)]
        for i, (x, y) in enumerate(((.34, .36), (.5, .22), (-.42, .3), (.2, .44))):
            with tf(x, y, .05, rz=40 * i): sph(0, 0, 0, .1, gm[i % 2], 1.25, .95, .6, sub=2)
    feed_sack('#f2c029', '#fff0b8', chicken_emblem, spill)

def cowfeed():
    def spill():                                            # a few thick stalks of hay
        hm = [Mt('#f2d268', rough=.8), Mt('#dcae3c', rough=.8)]
        for i, (x, y, a, L) in enumerate(((.36, .36, 20, .2), (.42, .28, -25, .2), (-.4, .32, 30, .16), (.3, .42, -8, .22))):
            limb((x - L * cos(a), y - L * sin(a), .045), (x + L * cos(a), y + L * sin(a), .05 + .02 * i), .042, .036, hm[i % 2], 8)
    feed_sack('#d9432f', '#ffe3c4', cow_emblem, spill)

def sheepfeed():
    def spill():                                            # four big olive pellets
        pm = [G('#93a31f', rough=.6), G('#b9c63a', rough=.6)]
        for i, (x, y, a) in enumerate(((.36, .36, 30), (.5, .2, 100), (-.42, .3, 150), (.18, .45, 70))):
            L = .07
            with tf(x, y, .07): limb((-L * cos(a), -L * sin(a), 0), (L * cos(a), L * sin(a), 0), .07, .07, pm[i % 2], 10)
    feed_sack('#168f8a', '#c9f2e6', sheep_emblem, spill)

# ------------------------------------------------------------------------------------------------------------------ animal goods
def egg():
    straw = [Mt('#e6b94a', noise=.08, nscale=30), Mt('#d49a32'), Mt('#f3d277')]; seed(11)
    lathe([(.3, 0), (.56, .06), (.64, .2), (.58, .3), (.4, .22), (0, .16)], straw[0], n=24)
    for i in range(90):
        a = rnd(0, 360); r = rnd(.42, .66); z = rnd(.03, .3); t = a + 90 + rnd(-28, 28); L = rnd(.16, .3); dz = rnd(-.07, .07)
        limb((r * cos(a) - L * cos(t), r * sin(a) - L * sin(t), z - dz), (r * cos(a) + L * cos(t), r * sin(a) + L * sin(t), z + dz), .017, .014, pick(straw), 5)
    with tf(.02, .02, .2, ry=10):
        lathe([(0, 0), (.2, .035), (.34, .2), (.385, .43), (.35, .66), (.24, .86), (.11, .96), (0, .985)], G('#fff0d8', rough=.3, ao=.35), n=36)
    with tf(-.38, -.22, .2, ry=-35, s=.62): lathe([(0, 0), (.2, .035), (.34, .2), (.385, .43), (.35, .66), (.24, .86), (.11, .96), (0, .985)], G('#e8b98a', rough=.3, ao=.35), n=28)

def milk():
    "A tall glass milk bottle: white milk to the shoulder, clear pale glass above it, a blue foil cap."
    wh = G('#f6f9ff', rough=.45, ao=.8); gl = G('#bfe6f7', rough=.2, coat=.35, ao=.4); cap = G('#2f86e0', rough=.4); cap2 = G('#6fb4f5', rough=.4)
    B = smoothp([(.3, 0), (.37, .04), (.385, .12), (.385, .72), (.35, .9), (.25, 1.06), (.21, 1.14)], 3)
    lathe(B, wh, n=40)
    lathe([(.21, 1.14), (.195, 1.2), (.19, 1.36), (.225, 1.38), (.225, 1.41)], gl, n=28)
    lathe([(.31, -.004), (.378, .035), (.394, .11), (.394, .15), (.38, .15)], gl, n=40)                 # thick glass foot
    torus(.215, .022, gl, z=1.14, n=28, k=6)                                                             # the milk line
    lathe([(.235, 1.39), (.25, 1.41), (.25, 1.47), (.21, 1.51), (0, 1.52)], cap, n=24); torus(.25, .022, cap2, z=1.4, n=24, k=6)

def wool():
    c1 = Mt('#f2649a', rough=.7); c2 = Mt('#ff8db6', rough=.7); c3 = Mt('#e0508a', rough=.7); R = .46
    with tf(0, 0, R):
        sph(0, 0, 0, R - .02, c3)
        for i, (rx, ry, rz) in enumerate(((62, 0, 20), (-50, 20, -30), (8, 72, 40), (0, -40, 100), (100, 30, 0))):
            with tf(rx=rx, ry=ry, rz=rz):
                for j in range(-3, 4):
                    d = j * .068; torus(math.sqrt(R * R - d * d), .036, (c1, c2, c3)[(i + j) % 3], z=d, n=40, k=8)
    pts = [(.3, .3, .06), (.48, .38, .04), (.62, .3, .04), (.66, .16, .04), (.58, .06, .04), (.5, .12, .04), (.52, .2, .04)]
    tube(pts, .036, c2, 8)

def honey():
    hon = G('#c96a04', rough=.2, emit=.07, coat=.4, ao=.55); hon2 = G('#f39a10', rough=.18, emit=.2, coat=.4); gl = G('#f2c36a', rough=.2, coat=.4); wood = Wood('#c98a4a'); lab = Mt('#fff6dc'); teal = Mt('#1f9f96', rough=.7)
    lathe([(.4, 0), (.48, .05), (.52, .3), (.5, .6), (.4, .72), (.35, .76), (.35, .84)], hon, n=36)
    lathe([(.36, .745), (.372, .76), (.372, .84), (.36, .855), (.34, .84), (.34, .76), (.36, .745)], teal, n=36)       # teal ribbon on the neck
    with tf(.02, .36, .78, sc=(1, .6, 1)):
        for sx in (-1, 1): sph(sx * .08, 0, .0, .075, teal, 1.3, 1, .8, sub=2)
    torus(.36, .04, gl, z=.87, n=36, k=8); lathe([(.33, .86), (.33, .875)], hon2, n=28)
    with tf(0, .505, .36, sc=(1, .12, 1)):                    # label: a bee
        sph(0, 0, 0, .27, lab, 1.12, 1, .9); 
    with tf(0, .535, .36, rx=4):
        yl = G('#ffc91f', rough=.5); dk = G('#3a2a22', rough=.5); wg = G('#d9f0ff', rough=.4)
        with tf(sc=(1, .35, 1)):
            sph(.02, 0, -.03, .12, yl, 1.35, 1, 1); sph(-.14, 0, -.02, .085, dk)
            for x in (-.02, .09): sph(x, 0, -.03, .123, dk, .2, 1, .98 if x < 0 else .86, sub=2)
            for x, a in ((-.02, -25), (.1, 25)):
                with tf(x, 0, .1, ry=a): sph(0, 0, .04, .075, wg, .7, 1, 1.25, sub=2)
    with tf(.08, 0, .78, ry=32, s=1.3):          # the dipper: handle in the jar, ridged head up in the air with honey running off it
        limb((0, 0, -.2), (0, 0, .6), .042, .042, wood)
        lathe([(.05, .54), (.15, .58), (.15, .615), (.085, .64), (.16, .675), (.16, .71), (.085, .735), (.15, .77), (.15, .805), (.07, .84), (0, .88)], wood, n=20)
        for z in (.64, .735): torus(.095, .035, hon2, z=z, k=6, n=16)
    tube([(.64, 0, 1.42), (.65, 0, 1.3), (.65, 0, 1.2)], .045, hon2, 8, r1=.025); sph(.65, 0, 1.14, .06, hon2, 1, 1, 1.25, sub=2)
    for a, L in ((115, .3), (70, .18)):
        x, y = .35 * cos(a), .35 * sin(a); tube([(x, y, .88), (x * 1.08, y * 1.08, .8), (x * 1.3, y * 1.3, .72 - L * .2), (x * 1.4, y * 1.4, .68 - L)], .04, hon2, 8); sph(x * 1.4, y * 1.4, .67 - L, .055, hon2, sub=2)

# ------------------------------------------------------------------------------------------------------------------ bakery
def bread():
    "A tin loaf with a dark domed crust, paler sides, a cut end showing the crumb and one slice leaning on it."
    cr = Mt('#a8581f', rough=.6, noise=.06, nscale=9, spec=.3); side = Mt('#dd9a48', rough=.7, noise=.05, nscale=12); crumb = Mt('#fdebc0', rough=.85, noise=.035, nscale=26)
    S = [(-.3, 0), (.3, 0), (.32, .3), (.41, .37), (.43, .5), (.35, .64), (.18, .71), (-.18, .71), (-.35, .64), (-.43, .5), (-.41, .37), (-.32, .3)]
    I = [(x * .86, .035 + z * .9) for x, z in S]; LOW = [(-.312, .0), (.312, .0), (.332, .3), (-.332, .3)]
    def cut(y, d):
        extr(S, d, cr, bev=.02, y=y); extr(LOW, d + .004, side, bev=.0, y=y)
        for yy in (y + d / 2, y - d / 2): extr(I, .012, crumb, bev=0, y=yy)
    with tf(.1, -.1, 0, rz=38):
        extr(S, 1.0, cr, bev=.05, y=-.12); extr(LOW, .96, side, bev=.02, y=-.12); extr(I, .012, crumb, bev=0, y=.38)
        for y in (-.42, -.16, .1):                               # three slashes cut into the top, floury inside
            with tf(0, y, .7, rz=28): sph(0, 0, 0, 1, crumb, .2, .05, .03, sub=2)
        with tf(.05, .66, .0, rx=24, rz=6): cut(0, .11)

def cookie():
    dough = Mt('#e4a44e', rough=.7, noise=.07, nscale=10, spec=.3); chip = G('#5b321f', rough=.3); seed(8)
    def one(n):
        lathe([(.36, -.07), (.47, -.04), (.5, .01), (.46, .06), (.3, .09), (0, .1)], dough, n=30)
        k = 0
        while k < n:
            a = rnd(0, 360); r = math.sqrt(rnd(0, 1)) * .4
            sph(r * cos(a), r * sin(a), .085 - r * r * .12, rnd(.05, .07), chip, 1, 1, .7, sub=2); k += 1
        for i in range(7): a = rnd(0, 360); sph(.44 * cos(a), .44 * sin(a), .03, .05, dough, sub=2)
    with tf(.22, -.26, .07, rz=30): one(7)
    with tf(-.1, .12, .5, rx=-64, ry=-10): one(11)

def cake():
    plate(.66)
    sp = Mt('#f5c76a', rough=.7, noise=.04); ice = G('#ff8db4', rough=.25); cream = G('#fffaf2', rough=.4); seed(6)
    lathe([(.5, .06), (.5, .5)], sp, n=36); torus(.5, .028, cream, z=.3, n=36, k=6)
    lathe([(.515, .47), (.53, .52), (.52, .6), (.44, .645), (0, .65)], ice, n=36)
    for i in range(14):
        a = 360 * i / 14 + rnd(-5, 5); L = rnd(.05, .24); x, y = .515 * cos(a), .515 * sin(a)
        limb((x, y, .52), (x, y, .5 - L), .05, .045, ice, 8); sph(x, y, .5 - L, .048, ice, sub=2)
    for i in range(8):
        a = 45 * i + 20; x, y = .37 * cos(a), .37 * sin(a)
        sph(x, y, .68, .09, cream, 1, 1, .8, sub=2); sph(x, y, .75, .06, cream, sub=2); sph(x, y, .8, .03, cream, 1, 1, 1.6, sub=1)
    with tf(0, 0, .64, s=.3, ry=-8): strawberry_body(G('#ea2438'), G('#ffe680')); strawberry_top(G(GREEN, rough=.5), G(GREEN2, rough=.5))

def pancakes():
    plate(.68, rim='#3f8fe0')
    ed = Mt('#fbe3a0', rough=.65); top = Mt('#eab45a', rough=.6, noise=.05, nscale=8); syr = G('#8f4210', rough=.15, coat=.5, emit=.06); seed(9)
    z = .06
    for i in range(3):
        with tf(rnd(-.03, .03), rnd(-.03, .03), z):
            lathe([(.44, 0), (.52, .05), (.52, .13), (.46, .175)], ed, n=32); lathe([(.4, .175), (.465, .177), (.35, .195), (0, .2)], top, n=32)
        z += .18
    z += .015
    lathe([(.0, z), (.41, z + .012), (.3, z + .04), (0, z + .05)], syr, n=24)
    for a, L in ((105, .42), (55, .24), (165, .3)):
        x0, y0 = .3 * cos(a), .3 * sin(a); x, y = .52 * cos(a), .52 * sin(a)
        tube([(x0, y0, z + .01), (x * .96, y * .96, z + .01), (x * 1.03, y * 1.03, z - .05), (x * 1.03, y * 1.03, z - L)], .055, syr, 8); sph(x * 1.03, y * 1.03, z - L - .01, .07, syr, sub=2)
    with tf(.02, .04, z + .035, rz=25): rbox(0, 0, 0, .32, .32, .11, G('#fff3a8', rough=.4, ao=.3), r=.03)

def pie():
    "A deep blueberry pie in a fluted tin, seen from the side, with one wedge cut out: violet filling under a pale lattice."
    cr = Mt('#f6d08a', rough=.7, noise=.04, nscale=10, spec=.3); cr2 = Mt('#e8b866', rough=.7); fil = G('#5a36c8', rough=.35, emit=.1); fil2 = G('#7a55e6', rough=.3, emit=.12); tin = Mt('#c5cfe0', rough=.45, spec=.5); tin2 = Mt('#9fadc6', rough=.45, spec=.5)
    A0, A1 = 112, 418                                     # the wedge that is missing: 58..112 degrees, at the front
    gone = lambda a: 58 - 3 < (a % 360) < 112 + 3
    with tf(0, 0, .0, rx=-12):
        lathe([(.46, 0), (.69, .36), (.73, .37), (.73, .39), (.69, .39), (.47, .03), (0, .03)], tin, n=48)
        for i in range(24):
            a = 15 * i; limb((.475 * cos(a), .475 * sin(a), .01), (.7 * cos(a), .7 * sin(a), .365), .03, .036, tin2, 6)
        lathe([(0, .035), (.47, .035), (.68, .37), (.68, .45), (0, .45)], cr2, n=40, a0=A0, a1=A1)
        lathe([(0, .075), (.44, .075), (.61, .36), (.61, .47), (0, .5)], fil, n=40, a0=A0 - 1.2, a1=A1 + 1.2)
        seed(5)
        for i in range(30):
            a = rnd(0, 360); r = math.sqrt(rnd(0, 1)) * .54
            if not gone(a) and r > .12: sph(r * cos(a), r * sin(a), .49 - r * r * .08, .075, pick([fil, fil2]), 1, 1, .6, sub=2)
        with tf(rz=40):
            for k, (ux, uy) in enumerate(((1, 0), (0, 1))):
                for d in (-.36, 0, .36):
                    L = math.sqrt(.63 ** 2 - d * d); t = -L
                    while t < L:
                        x, y = (t * ux + d * uy, t * uy + d * ux); a = math.degrees(math.atan2(y, x)) + 40
                        if not gone(a) or math.hypot(x, y) < .0: rbox(x, y, .49 + .03 * k - (x * x + y * y) * .06, .15 if ux == 0 else .075, .15 if uy == 0 else .075, .05, cr if k else cr2, r=.02, seg=1)
                        t += .06
        torus(.67, .09, cr2, z=.43, n=40, k=10, a0=A0, a1=A1)
        for i in range(18):
            a = 20 * i + 5
            if not gone(a): sph(.68 * cos(a), .68 * sin(a), .46, .115, cr if i % 2 else cr2, 1, 1, .8, sub=2)

def butter():
    "A big block of butter on its paper with one thick slice cut and leaning away from the end, and a butter knife in front."
    bt = G('#ffdf5e', rough=.5, ao=.4, coat=.04); bt2 = G('#ffe778', rough=.5, ao=.35, coat=.04); cut = G('#fff2a8', rough=.55, ao=.3); paper = Mt('#f2ead8', rough=.7, ao=.8)
    steel = Metal('#c5cfe0'); hd = G('#e4472e', rough=.5)
    with tf(rz=30):
        rbox(-.02, .05, 0, 1.3, .9, .03, paper, r=.012, seg=1)
        rbox(.14, -.04, .03, .86, .6, .58, bt, r=.055)
        rbox(-.292, -.04, .05, .02, .54, .54, cut, r=.008, seg=1)              # the paler cut end
        with tf(-.4, -.04, .03, ry=-20): rbox(-.07, 0, 0, .15, .6, .58, bt2, r=.045)      # the slice, leaning away
        with tf(.06, .4, .045, rz=3):                                           # the knife
            rbox(-.3, 0, 0, .56, .17, .03, steel, r=.014, seg=2); cyl(-.58, 0, 0, .085, .03, steel, None, 14)
            with tf(-.02, 0, .02, ry=90): limb((0, 0, 0), (0, 0, .42), .06, .068, hd, 12); sph(0, 0, .42, .068, hd, sub=2)

def cheese():
    ch = G('#ffd43a', rough=.5, ao=.45, noise=.07, var=.05, nscale=6, coat=.03); rind = G('#f08a1c', rough=.5, noise=.06, nscale=14); hole = Mt('#eb9d12', rough=.6)
    with tf(-.42, .1, 0):
        lathe([(.86, 0), (.86, .46)], ch, a0=-58, a1=-8, n=14)
        lathe([(.86, -.004), (.885, -.004), (.885, .464), (.86, .464), (.86, -.004)], rind, a0=-58.5, a1=-7.5, n=14)
        with tf(rz=-8):
            for r, z, s in ((.2, .3, .07), (.42, .14, .09), (.62, .32, .08), (.74, .1, .05), (.33, .37, .04), (.6, .09, .035)): sph(r, .002, z, s, hole, 1, .06, 1, sub=2)
        for r, a, s in ((.5, -30, .08), (.72, -22, .06), (.7, -44, .07), (.36, -20, .04)): sph(r * cos(a), r * sin(a), .461, s, hole, 1, 1, .06, sub=2)

def icecream():
    "Two scoops in a wafer cone that stands in a small teal holder."
    waf = Mt('#e6aa55', rough=.6); wd = Mt('#bd7a2e'); pink = Mt('#ff86ad', rough=.5, spec=.4); van = Mt('#fff1bd', rough=.5, spec=.4); seed(13)
    hd = G('#17a2a2', rough=.5); hd2 = G('#5fd0c8', rough=.5)
    C0 = [(0, 0), (.29, .66), (.31, .7), (.29, .74)]
    lathe([(.34, 0), (.4, .04), (.4, .09), (.27, .3), (.25, .36), (.19, .36), (.16, .3)], hd, n=32); torus(.235, .035, hd2, z=.36, n=28, k=8); torus(.395, .03, hd2, z=.06, n=32, k=8)
    with tf(0, 0, .12, ry=6, sc=(1.3, 1.3, 1)):
        lathe(C0, waf, n=30)
        for sgn in (-1, 1):
            for j in range(7):
                pts = []
                for i in range(9): z = .06 + i * .075; a = j * 360 / 7 + sgn * i * 26; r = pr(C0, z) + .004; pts.append((r * cos(a), r * sin(a), z))
                tube(pts, .013, wd, 5)
        sph(0, 0, .9, .33, pink, jit=.02)
        for i in range(11): a = 360 * i / 11; sph(.3 * cos(a), .3 * sin(a), .74, .085, pink, sub=2, jit=.05)
        sph(.03, .0, 1.26, .27, van, jit=.02)
        for i in range(10): a = 36 * i; sph(.03 + .24 * cos(a), .24 * sin(a), 1.13, .07, van, sub=2, jit=.05)
        sph(.03, 0, 1.55, .09, G('#e3202f'), sub=2); tube([(.03, 0, 1.6), (.05, 0, 1.68), (.1, 0, 1.73)], .012, G('#7a4a22'), 5)
        cols = [G('#4db8ff'), G('#ffd23f'), G('#7ccf52'), G('#ffffff')]
        for i in range(12):
            a = rnd(20, 160); e = rnd(15, 70); d = Vector((cos(a) * cos(e), sin(a) * cos(e), sin(e))); p = Vector((.03, 0, 1.26)) + d * .275; t = d.cross(Vector((rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)))).normalized() * .04
            limb(p - t, p + t, .016, .016, pick(cols), 5)

# ------------------------------------------------------------------------------------------------------------------ diner
def popcorn():
    red = G('#e8452f'); wh = G('#fff3d6'); pc = [Mt('#fff4c8', rough=.6), Mt('#ffe690', rough=.6), Mt('#fffaf0', rough=.6)]; seed(21); n = 10
    for i in range(n):
        a0, a1 = 360 * i / n + 18, 360 * (i + 1) / n + 18; lathe([(.3, 0), (.43, .74)], red if i % 2 else wh, n=3, a0=a0, a1=a1, smooth=False)
    torus(.435, .04, G('#ffc93a'), z=.74, n=32, k=8); torus(.305, .03, G('#ffc93a'), z=.02, n=32, k=8)
    with tf(0, .385, .38, rx=-10): apple_mark(.95)
    for i in range(34):
        a = rnd(0, 360); r = math.sqrt(rnd(0, 1)) * .4; z = .78 + (1 - (r / .4) ** 2) * .26 + rnd(-.03, .03); m = pick(pc)
        with tf(r * cos(a), r * sin(a), z, rx=rnd(0, 360), rz=rnd(0, 360)):
            sph(0, 0, 0, .085, m, sub=2); sph(.07, 0, .02, .065, m, sub=2); sph(-.03, .06, .03, .065, m, sub=2); sph(0, -.04, .06, .06, m, sub=2)
    for x, y, z in ((.5, .32, .05), (-.48, .3, .05), (.62, .1, .05)):
        with tf(x, y, z): sph(0, 0, 0, .06, pc[0], sub=2); sph(.05, 0, .02, .05, pc[0], sub=2); sph(-.02, .04, .03, .05, pc[1], sub=2)

def salad():
    bowl = G('#3f9fe6'); l1 = G('#8fd645', rough=.5); l2 = G('#59b336', rough=.5); l3 = G('#b9e86a', rough=.5); red = G('#ee3628'); org = G('#ff8a1e'); seed(17)
    lathe([(.26, 0), (.3, .03), (.52, .2), (.63, .43), (.61, .47), (.5, .44)], bowl, n=40); torus(.62, .03, G('#8ccbf7'), z=.45, n=40, k=8)
    for i in range(30):
        a = rnd(0, 360); r = math.sqrt(rnd(0, 1)) * .5; z = .46 + (1 - (r / .5) ** 2) * .2
        with tf(r * cos(a), r * sin(a), z, rx=rnd(-40, 40), ry=rnd(-40, 40), rz=rnd(0, 360)): sph(0, 0, 0, rnd(.13, .19), pick([l1, l2, l3, l1]), 1, .8, .35, sub=2, jit=.12)
    for a, r in ((70, .36), (200, .3), (330, .36), (120, .1)):
        with tf(r * cos(a), r * sin(a), .64 - r * .2, rx=rnd(-30, 30), ry=rnd(-30, 30)): sph(0, 0, 0, .12, red, 1, 1, .7, sub=2); sph(0, 0, .07, .03, G(GREEN), 1, 1, .4, sub=1)
    for a, r in ((20, .3), (150, .4), (260, .2)):
        with tf(r * cos(a), r * sin(a), .66 - r * .22, rx=rnd(-50, -10), rz=rnd(0, 360)): torus(.07, .028, org, k=6, n=14, a0=0, a1=280)
    for a, r in ((100, .42), (290, .4)):
        with tf(r * cos(a), r * sin(a), .6, rx=-50 if a < 180 else 30, rz=a - 90): lathe([(.11, 0), (.11, .04)], G('#2f8a3a'), n=14); lathe([(.09, .03), (.09, .045)], G('#d9f2a0'), n=14)

def fries():
    "Chips in a square teal paper cup with a cream band and the apple mark."
    teal = G('#16a39a', rough=.5); band = G('#fff3d6', rough=.5); fr = [G('#ffd145', rough=.5), G('#ffc22e', rough=.5), G('#ffdc68', rough=.5)]; seed(23)
    rr = lambda z: .36 + .2 * z / .7
    with tf(rz=-20):
        with tf(rz=45):
            lathe([(rr(0), 0), (rr(.7), .7), (rr(.7) - .03, .7), (rr(0) - .03, .03)], teal, n=4, smooth=False)
            lathe([(rr(.2) + .006, .2), (rr(.5) + .006, .5), (rr(.5) - .02, .5), (rr(.2) - .02, .2), (rr(.2) + .006, .2)], band, n=4, smooth=False)
            lathe([(rr(.64) + .012, .64), (rr(.72) + .012, .72), (rr(.72) - .035, .72), (rr(.64) - .035, .64), (rr(.64) + .012, .64)], G('#0f857e'), n=4, smooth=False)
        with tf(0, rr(.35) * .7071 + .012, .35, rx=11): apple_mark(.6)
        k = 0
        for row, (y, n) in enumerate(((-.2, 5), (-.07, 5), (.07, 5), (.2, 5))):
            for i in range(n):
                x = (i - (n - 1) / 2) * .14 + rnd(-.02, .02); L = rnd(.62, .9) + (.12 if row < 2 else 0)
                with tf(x, y, .28, ry=x * 50 + rnd(-6, 6), rx=rnd(-8, 8) - y * 45, rz=rnd(-20, 20)): rbox(0, 0, 0, .1, .1, L, fr[k % 3], r=.014, seg=1); k += 1

def burger():
    bun = G('#e59a3e', rough=.4, coat=.2); pat = Mt('#6b3a22', rough=.75, noise=.12, nscale=18); ch = G('#ffc62e', rough=.35); tom = G('#e8352a'); let = G('#7fd043', rough=.5); let2 = G('#5cb536', rough=.5); ses = Mt('#fff0c4', rough=.5); seed(31)
    lathe([(.44, 0), (.52, .05), (.53, .14), (.5, .18)], bun, n=40)
    lathe([(.5, .17), (.56, .2), (.57, .3), (.52, .34)], pat, n=40)
    with tf(0, 0, .335, rz=38): rbox(0, 0, 0, .98, .98, .035, ch, r=.012, seg=1)
    for a in (38, 128, 218, 308):
        with tf(.6 * cos(a), .6 * sin(a), .33, rz=a, ry=55): rbox(.04, 0, -.01, .16, .2, .03, ch, r=.01, seg=1)
    lathe([(.5, .375), (.54, .39), (.54, .43), (.5, .445)], tom, n=40)
    for i in range(18):
        a = 20 * i + rnd(-4, 4); sph(.5 * cos(a), .5 * sin(a), .475 + .02 * (i % 2), .12, let if i % 2 else let2, 1, 1, .32, sub=2, jit=.1)
    lathe([(.5, .47), (.5, .5)], let2, n=24)
    D = [(.5, .52), (.56, .58), (.55, .72), (.45, .88), (.28, .99), (.12, 1.03), (0, 1.04)]
    lathe(D, bun, n=40)
    k = 0
    while k < 22:
        a = rnd(-10, 190); z = rnd(.72, 1.02); r = pr(D, z) + .004; nz = (1.04 - z) / .3
        with tf(r * cos(a), r * sin(a), z, rz=a):
            with tf(ry=-90 + min(90, nz * 75), rx=rnd(0, 180)): sph(0, 0, 0, .034, ses, 1.6, .9, .45, sub=1)
        k += 1

def pizza():
    cr = Mt('#e4a34d', rough=.6, noise=.06, nscale=9, spec=.3); sauce = G('#d93a26', rough=.4); chz = G('#ffd658', rough=.35, noise=.04, nscale=6); pep = G('#c42a22', rough=.35); bas = G('#3f9c38', rough=.45)
    tops = [(.3, 20), (.34, 165), (.28, 250), (.4, 310), (.05, 200), (.36, 90), (.42, 215), (.44, 130), (.2, 320)]; herbs = [(.2, 60), (.45, 0), (.18, 140), (.46, 270), (.3, 205), (.45, 180), (.25, 285), (.5, 75), (.5, 105)]
    def piece(a0, a1, n):
        lathe([(.6, 0), (.7, .03), (.71, .08), (.66, .12), (.59, .09), (.56, .06)], cr, a0=a0, a1=a1, n=n)
        lathe([(.585, .062), (.585, .074)], sauce, a0=a0, a1=a1, n=n); lathe([(.55, .07), (.555, .088), (.5, .092)], chz, a0=a0, a1=a1, n=n)
        inside = lambda a: any(a0 + 4 < a + k < a1 - 4 for k in (-360, 0, 360))
        for r, a in tops:
            if inside(a):
                with tf(r * cos(a), r * sin(a), .09): lathe([(.085, 0), (.09, .012), (.07, .022)], pep, n=14)
        for r, a in herbs:
            if inside(a):
                with tf(r * cos(a), r * sin(a), .096, rz=a * 3): sph(0, 0, 0, .05, bas, 1.3, .6, .25, sub=1)
    with tf(0, 0, .5, rx=-52):
        piece(118, 422, 40)
        with tf(0, .16, .0): piece(64, 116, 8)

# ------------------------------------------------------------------------------------------------------------------ weaving
def socks():
    "A pair of thick socks, one lying over the other so they read as one shape: red with cream cuff, heel and toe."
    red = Mt('#f04a3e', rough=.8); red2 = Mt('#d93a30', rough=.8); wh = Mt('#fff3de', rough=.8, ao=.7)
    out = [(0, 1.0), (.42, 1.0), (.43, .3), (.4, .1), (.28, .0), (-.2, 0), (-.36, .04), (-.44, .17), (-.4, .31), (-.24, .37), (-.05, .42), (0, .52)]
    def sock(body):
        extr(out, .26, body, bev=.1, seg=3)
        extr([(-.04, .7), (.46, .7), (.46, 1.03), (-.04, 1.03)], .31, wh, bev=.08, seg=3)
        extr([(-.2, -.014), (-.37, .028), (-.455, .17), (-.41, .322), (-.25, .385), (-.2, .37)], .275, wh, bev=.1, seg=3)
        extr([(.445, .32), (.415, .09), (.28, -.014), (.12, -.014), (.26, .13), (.31, .32)], .275, wh, bev=.1, seg=3)
    with tf(.2, -.16, .16, ry=10): sock(red2)                  # behind, a little higher and leaning the other way
    with tf(-.08, .12, .04, ry=-8): sock(red)

def scarf():
    "A scarf wound twice round, as if on a neck, with its two ends hanging down one side: one long, one short, both fringed."
    a = Mt('#9a4fe0', rough=.85); b = Mt('#ffd23f', rough=.85); fr = Mt('#fff3de')
    sec = lambda R, h: [(R - .1, -h), (R + .06, -h), (R + .13, -h * .6), (R + .13, h * .6), (R + .06, h), (R - .1, h), (R - .15, h * .6), (R - .15, -h * .6), (R - .1, -h)]
    with tf(.12, -.05, .98, rx=-16, ry=5, sc=(1.25, .95, 1)):
        for i in range(10): lathe(sec(.36, .15), b if i % 2 else a, a0=36 * i + 10, a1=36 * i + 46.5, n=5)
    with tf(.14, -.05, 1.24, rx=-10, ry=-7, sc=(1.2, .92, 1)):
        for i in range(10): lathe(sec(.33, .13), a if i % 2 else b, a0=36 * i + 28, a1=36 * i + 64.5, n=5)
    def end(n, first):
        z = 0
        for i in range(n): rbox(0, -.012 * i, z, .44, .13, .22, b if (i + first) % 2 else a, r=.045); z += .185
        for x in (-.17, -.085, 0, .085, .17): limb((x, 0, .05), (x * 1.3, 0, -.15), .034, .026, fr, 6)
    with tf(-.3, .4, .12, ry=-10, rz=14): end(5, 0)                # the long end, in front
    with tf(.14, .42, .42, ry=12, rz=-4): end(3, 1)                # the short end beside it
    with tf(-.1, .44, .98): sph(0, 0, 0, .2, a, 1.5, .7, .8, sub=3)   # where they tuck under the wrap

def gloves():
    "A pair of knitted gloves, one over the other, four chunky fingers and a thumb each, yellow ribbed cuffs."
    g = Mt('#20b5a4', rough=.8); g2 = Mt('#168f84', rough=.8); cuff = Mt('#ffd23f', rough=.8); rib = Mt('#f0b41c')
    def glove(mir, m):
        with tf(sc=(mir, 1, 1)):
            rbox(0, 0, .2, .66, .26, .5, m, r=.11, seg=4)
            for x, L, t in ((-.24, .25, -12), (-.08, .36, -4), (.08, .34, 4), (.24, .22, 12)):
                with tf(x, 0, .62, ry=t): tube([(0, 0, 0), (0, 0, L)], .095, m, 10)
            with tf(.3, 0, .32, ry=52): tube([(0, 0, 0), (0, 0, .3)], .105, m, 10)
            rbox(0, 0, 0, .6, .29, .25, cuff, r=.06, seg=3)
            for x in (-.2, -.1, 0, .1, .2): rbox(x, 0, .02, .03, .305, .21, rib, r=.01, seg=1)
    with tf(.26, -.16, .14, ry=20): glove(1, g2)
    with tf(-.16, .14, .02, ry=-12): glove(-1, g)

def apple_mark(s=1.0):
    "Appletown's own mark for packaging: a red apple with a leaf on a cream disc, facing the viewer."
    with tf(sc=(s, s * .22, s)):
        sph(0, 0, 0, .2, Mt('#fff3d6', rough=.6)); 
        for sx in (-1, 1): sph(sx * .04, .55, -.015, .095, G('#e4352b', rough=.45), sub=2)
        with tf(.05, .6, .1, ry=40): sph(0, 0, 0, .06, G(GREEN, rough=.5), 1.4, 1, .55, sub=2)

SOFT = dict(shrink=.7)                                # round things: a shorter shadow
icons(dict(wheat=(wheat, dict(shrink=.6)), corn=corn, carrot=(carrot, dict(shrink=.6)), strawberry=(strawberry, dict(shrink=.6)), tomato=(tomato, SOFT), potato=potato, pumpkin=(pumpkin, SOFT),
           chickfeed=chickfeed, cowfeed=cowfeed, sheepfeed=sheepfeed, egg=egg, milk=milk, wool=(wool, SOFT), honey=honey,
           bread=bread, cookie=cookie, cake=cake, pancakes=pancakes, pie=pie, butter=butter, cheese=cheese, icecream=(icecream, dict(shrink=.5)),
           popcorn=popcorn, salad=salad, fries=fries, burger=burger, pizza=pizza, socks=socks, scarf=scarf, gloves=gloves))
