# icons_folk.py : twelve townsfolk portraits for Appletown's order cards, img/icons/folk0.webp .. folk11.webp, in the
# order of FOLK in js/data.js (farmer, baker, grandmother, teacher, mechanic, bearded man, nurse, grandfather, artist,
# firefighter, singer, astronaut-dreamer child). One family of busts: the same build and shoulders, framed by one camera
# (VIEW; the two hatless ones a little closer so every portrait fills its frame alike), but each with its own face:
# shape() sets the head width and the jaw, head() takes the eye size and kind, the brows, the mouth and the age cues.
# Run:  env PATH=/usr/bin:/bin ~/.local/bin/memcap 8G blender -b -P appletown/blender/icons_folk.py -- folk0 folk1
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from icons_kit import *
cos = lambda a: math.cos(rad(a)); sin = lambda a: math.sin(rad(a))
HZ, HR = .84, .4                                    # head centre height and radius
VIEW = (1.72, -.135)                                  # the camera frame: its size, and its bottom edge
NEAR = (1.6, -.135)                                   # the same, closer: for the two without a hat
SKIN = dict(a='#ffd2ab', b='#f6bb8c', c='#e3a374', d='#c98a5a', e='#ab744d', f='#94603f')
WHITE = '#fffaf0'; LINEN = '#efe6d6'                # LINEN: "white" clothes and hats, dark enough to show on the cream panel
BP = [(.5, 0), (.56, .06), (.57, .2), (.5, .34), (.34, .44), (.16, .49)]; BY = .62      # torso profile and its depth squash
S = dict(hx=1, hz=1.02, jaw=None)
def shape(hx=1, hz=1.02, jaw=None):
    "The head for the portrait being built: width and height factors, and jaw=(half width, half height, drop, depth), a second rounder mass low on the face (chubby, square or long)."
    S.update(hx=hx, hz=hz, jaw=jaw)
def fy(x, z, pad=0):
    "y of the face surface at picture position (x, z)."
    y = .96 * math.sqrt(max((HR + pad) ** 2 - (x / S['hx']) ** 2 - ((z - HZ) / S['hz']) ** 2, .0004))
    if S['jaw']:
        w, r, dz, ry = S['jaw']; b = 1 - (x / (w + pad)) ** 2 - ((z - HZ + dz) / (r + pad)) ** 2
        if b > 0: y = max(y, (ry + pad) * math.sqrt(b))
    return y
def bs(x, z):
    "y of the chest surface at picture position (x, z)."
    r = pr(BP, z); return BY * math.sqrt(max(r * r - x * x, .0004))
def dome(R, e0, m, e1=90, n=32, k=8): lathe([(R * cos(e0 + (e1 - e0) * i / k), R * sin(e0 + (e1 - e0) * i / k)) for i in range(k + 1)], m, n=n)
def skinm(skin): return G(skin, rough=.6, coat=.0, ao=.35, spec=.3, emit=.04)

def head(skin, brow='#4a2f1e', mouth='open', cheek=True, freckles=False, eyes='round', es=1.0, ez=0, ex=.15, lift=(0, 0), btilt=0, bt=.017,
         nose=1.0, old=False, lashes=False, gap=False, mz=0):
    """The face. eyes: 'round' (white-rimmed dark ovals with a highlight) or 'happy' (closed arcs); es their size, ez their height, ex their
    spacing. lift: how far the left and right brow are raised; btilt slopes them; bt their thickness. mouth: 'open', 'grin' (teeth),
    'smile' (closed curve), 'smirk' (lopsided), 'small', 'o' (singing); mz moves it. old: crow's feet and smile lines. gap: a missing tooth."""
    sk = skinm(skin); skd = G(mix(skin, '#c2503c', .22), rough=.6); line = G(mix(skin, '#7a3a2a', .38), rough=.7); em = G('#2a2233', rough=.25); wh = mat('#ffffff', .4, emit=.5); hi = mat('#ffffff', .3, emit=1.0)
    sph(0, 0, HZ, HR, sk, S['hx'], .96, S['hz'], sub=4)
    if S['jaw']: w, r, dz, ry = S['jaw']; sph(0, 0, HZ - dz, 1, sk, w, ry, r, sub=4)
    z = HZ + .01 + ez
    for sx in (-1, 1):
        sph(sx * .39 * S['hx'], -.02, HZ - .04, .09, sk, .6, .8, 1.1, sub=2)
        x = sx * ex
        if eyes == 'round':
            sph(x, fy(x, z) - .03, z, .078 * es, wh, 1, .5, 1.16, sub=3)
            sph(x, fy(x, z) - .012, z - .004, .056 * es, em, 1, .55, 1.25, sub=3); sph(x - .02 * es, fy(x, z) + .024, z + .03 * es, .022 * es, hi, sub=2)
        else:
            tube([(x + .068 * cos(a), fy(x + .068 * cos(a), z - .03 + .07 * sin(a)) + .004, z - .03 + .07 * sin(a)) for a in range(20, 161, 20)], .02, em, 6)
        if lashes: limb((sx * (ex + .06 * es), fy(ex + .06 * es, z + .02 * es) + .0, z + .02 * es), (sx * (ex + .118 * es), fy(ex + .118 * es, z + .05 * es) + .004, z + .05 * es), .016, .01, em, 5)      # a short flick at the outer corner
        L = lift[0 if sx < 0 else 1]; bz = z + .1 + .085 * es + L
        b0 = (sx * (ex - .065), bz + btilt); b1 = (sx * (ex + .08), bz - .04 - btilt); bm_ = ((b0[0] + b1[0]) / 2, (b0[1] + b1[1]) / 2 + .02 + L * .3)
        tube([(q[0], fy(*q) + .004, q[1]) for q in (b0, bm_, b1)], bt, G(brow, rough=.7), 6)
        if cheek: sph(sx * .265, fy(.265, HZ - .13) - .022, HZ - .13, .08, G(mix(skin, '#ff5a74', .4), rough=.7), 1, .3, .75, sub=2)
        if freckles:
            for dx, dz in ((0, 0), (.04, .03), (-.04, .025)): sph(sx * (.25 + dx), fy(.25 + dx, HZ - .07 + dz) + .0, HZ - .07 + dz, .012, G(mix(skin, '#8a4a2a', .6)), sub=1)
        if old:
            for dz in (-.035, .0, .035): limb((sx * (ex + .1), fy(ex + .1, z + dz * .3) + .002, z + dz * .3), (sx * (ex + .155), fy(ex + .155, z + dz) + .002, z + dz), .009, .007, line, 4)
            tube([(sx * qx, fy(qx, qz) + .002, qz) for qx, qz in ((.085, HZ - .1), (.13, HZ - .15), (.15, HZ - .21))], .009, line, 4)
    sph(0, fy(0, HZ - .075) - .005, HZ - .075, .052 * nose, skd, 1, .8, .85, sub=2)
    mz = HZ - .2 + mz; mc = G('#8a2433', rough=.5); tooth = mat('#ffffff', .4, emit=.3)
    if mouth == 'open':
        sph(0, fy(0, mz) - .03, mz + .01, .115, mc, 1.08, .4, .72, sub=3); sph(0, fy(0, mz - .03) - .012, mz - .035, .055, G('#ff7d8f'), 1.15, .4, .6, sub=2)
        sph(0, fy(0, mz + .05) - .013, mz + .055, .065, tooth, 1.3, .3, .36, sub=2)
        if gap: sph(.012, fy(0, mz + .05) - .0, mz + .05, .022, mc, 1, .5, 1.2, sub=1)
    elif mouth == 'grin':
        sph(0, fy(0, mz) - .034, mz + .015, .12, mc, 1.22, .4, .6, sub=3); sph(0, fy(0, mz) - .016, mz + .022, .1, tooth, 1.22, .4, .48, sub=3)
    elif mouth == 'smile':
        tube([(.1 * cos(a), fy(.1 * cos(a), mz + .07 + .085 * sin(a)) + .004, mz + .07 + .085 * sin(a)) for a in range(205, 336, 13)], .019, mc, 6)
    elif mouth == 'smirk':
        P = ((-.075, mz + .012), (-.03, mz - .008), (.03, mz - .004), (.08, mz + .028), (.105, mz + .062))
        tube([(qx, fy(qx, qz) + .004, qz) for qx, qz in P], .019, mc, 6); sph(.125, fy(.125, mz + .07) - .008, mz + .07, .022, skd, sub=1)
    elif mouth == 'o':
        sph(0, fy(0, mz) - .028, mz - .005, .075, mc, 1, .4, 1.2, sub=3); sph(0, fy(0, mz - .04) - .012, mz - .05, .04, G('#ff7d8f'), 1.1, .4, .6, sub=2)
    elif mouth == 'small':
        tube([(.085 * cos(a), fy(.085 * cos(a), mz + .05 + .07 * sin(a)) + .004, mz + .04 + .07 * sin(a)) for a in range(210, 335, 20)], .02, mc, 6)

def body(shirt, skin):
    "Shoulders and chest: a torso with rounded upper arms, cut flat at the bottom, and a short neck."
    m = Mt(shirt, rough=.8, ao=.7)
    with tf(sc=(1, BY, 1)): lathe(BP, m, n=36)
    for sx in (-1, 1): sph(sx * .47, 0, .235, .2, m, 1, .9, 1.15)
    cyl(0, 0, .4, .135, .16, skinm(skin), None, 16)
    return m
def chest(pts, col, d=.04, z0=.17, lean=30, out=.0, g=False):
    "A flat shape laid on the sloping chest: pts are (x, height above z0)."
    with tf(0, bs(0, z0) + .012 + out, z0, rx=lean): extr(pts, d, (G if g else Mt)(col), bev=.012)
def vneck(col, w=.14, h=.3): chest([(-w, h), (w, h), (0, 0)], col, z0=.44 - h * .87)
def collar(col, spread=.11):
    for sx in (-1, 1):
        with tf(sx * spread, .15, .44, ry=sx * 28, rx=-30): rbox(0, 0, 0, .2, .06, .12, Mt(col, ao=.7), r=.025)
def buttons(col, xs=(0,), zs=(.12, .26), r=.038):
    for x in xs:
        for z in zs: sph(x, bs(x, z) + .005, z, r, G(col), 1, .5, 1, sub=2)
def bib(col, btn='#ffd23f'):
    "Overalls: a bib with two straps over the shoulders and two big buttons."
    m = Mt(col, rough=.8)
    with tf(0, bs(0, .14) - .045, 0, rx=12): rbox(0, 0, 0, .56, .12, .33, m, r=.03)
    for sx in (-1, 1):
        tube([(sx * .2, bs(.2, .3) + .0, .3), (sx * .25, bs(.25, .4) + .0, .4), (sx * .27, .0, .47)], .055, m, 8)
        sph(sx * .2, bs(.2, .3) + .045, .29, .045, G(btn), 1, .5, 1, sub=2)
def glasses(col='#3d4a5c', r=.13, t=.024, x=.165):
    "Round glasses: big lenses and frames thick enough to survive small sizes; the eyes stay clear inside them."
    m = G(col, rough=.35)
    for sx in (-1, 1):
        with tf(sx * x, fy(x, HZ) + .04, HZ + .005, rx=-90): torus(r, t, m, n=24, k=8)
        limb((sx * (x + r), fy(x + r, HZ) + .02, HZ + .01), (sx * .39 * S['hx'], .02, HZ + .03), .016, .016, m, 5)
    limb((-(x - r), fy(0, HZ) + .045, HZ + .02), (x - r, fy(0, HZ) + .045, HZ + .02), .018, .018, m, 5)

# hair -----------------------------------------------------------------------------------------------------------------
def hair_dome(col, R=.435, e0=8, tilt=22, y=-.02, fringe=0, n=7, fr=.1):
    m = Mt(col, rough=.7, spec=.3)
    with tf(0, y, HZ, rx=tilt):
        dome(R, e0, m)
        if fringe:
            for i in range(n):
                a = 90 + (i - (n - 1) / 2) * fringe; sph(R * cos(e0) * cos(a), R * cos(e0) * sin(a), R * sin(e0) - .01, fr, m, sub=2)
    return m
def curls(col, sd, e_lo=-5, n=36):
    hm = Mt(col, rough=.7, spec=.3); seed(sd)
    with tf(0, -.04, HZ, rx=16):
        for i in range(n):
            a = rnd(0, 360); e = rnd(e_lo, 80)
            if 38 < a < 142 and e < 36: continue
            sph(.44 * cos(e) * cos(a), .44 * cos(e) * sin(a), .44 * sin(e), rnd(.1, .14), hm, sub=2)
    return hm
def moustache(col, w=.11):
    m = Mt(col, rough=.7, spec=.3)
    for sx in (-1, 1):
        with tf(sx * .078, fy(.078, HZ - .14) + .0, HZ - .145, ry=sx * 18): sph(0, 0, 0, w, m, 1.15, .5, .55, sub=2)

# the townsfolk --------------------------------------------------------------------------------------------------------
def frame(turn, fn):
    with tf(rz=turn, rx=9): fn()

def farmer():       # Ada: straw hat, auburn braids, red shirt under denim overalls
    def f():
        shape(); sk = SKIN['c']; body('#e8483c', sk); bib('#3f7fd0'); h = hair_dome('#b9532b', tilt=18, fringe=24, n=6)
        for sx in (-1, 1):
            for i in range(4): sph(sx * (.41 + .012 * i), .1 + .04 * i, HZ - .2 - i * .1, .1 - i * .007, h, sub=2)
            sph(sx * .46, .26, HZ - .6, .06, G('#ffd23f'), sub=2)
        head(sk, freckles=True)
        st = Mt('#f0c555', rough=.8, noise=.06, nscale=30); st2 = Mt('#dba63a', rough=.8)
        with tf(0, -.03, HZ + .2, rx=16):
            lathe([(.3, .06), (.63, -.02), (.67, .0), (.63, .035), (.3, .1)], st, n=40); lathe([(.32, .05), (.31, .2), (.25, .29), (0, .32)], st, n=32)
            torus(.325, .045, G('#e4472e', rough=.6), z=.1, n=32, k=8); torus(.66, .022, st2, z=.01, n=40, k=6)
    frame(-10, f)

def baker():        # Bram: puffed baker's hat with a red band, brown moustache, linen jacket with red buttons, red neckerchief
    def f():
        shape(1.03, 1.0, jaw=(.42, .29, .13, .375)); sk = SKIN['a']; body(LINEN, sk); buttons('#e4472e', xs=(-.12, .12), zs=(.1, .25), r=.042)
        red = Mt('#e4472e')
        with tf(sc=(1, .8, 1)): torus(.2, .075, red, z=.44, n=24, k=8)
        with tf(.0, .2, .4, rx=20): sph(-.07, 0, -.04, .085, red, 1, .6, 1.3, sub=2); sph(.07, 0, -.04, .085, red, 1, .6, 1.3, sub=2)
        hair_dome('#6b4226', R=.42, e0=-5, tilt=30)
        head(sk, mouth='small', brow='#6b4226', eyes='happy', bt=.022, nose=1.25, lift=(.01, .01)); moustache('#6b4226', .125)
        wh = Mt('#f4ecdc', rough=.7, ao=.9)
        with tf(0, -.03, HZ + .23, rx=12):
            lathe([(.345, 0), (.355, .03), (.355, .15), (.34, .17)], wh, n=32)
            lathe([(.36, .04), (.365, .05), (.365, .11), (.36, .12), (.34, .12), (.34, .04), (.36, .04)], red, n=32)
            for i in range(7): a = 360 * i / 7; sph(.23 * cos(a), .23 * sin(a), .24, .19, wh, sub=2)
            sph(0, 0, .26, .25, wh)
    frame(10, f)

def grandmother():  # Cleo: silver-lilac bun, round gold glasses, deep lilac cardigan over a cream blouse, pearls
    def f():
        shape(1.0, .98, jaw=(.4, .28, .15, .36)); sk = SKIN['d']; body('#8558d6', sk); vneck('#ffe9c2', .15, .3)
        for i in range(8): a = 15 + 150 * i / 7; sph(.2 * cos(a), .1 + .13 * sin(a), .43 - .06 * sin(a), .04, G('#fffaf0', rough=.3), sub=2)
        buttons('#ffd23f', zs=(.08,), r=.04)
        h = hair_dome('#c9c2dc', tilt=16, fringe=22, n=7, fr=.11); sph(0, -.1, HZ + .46, .19, h, 1.1, 1, .9)
        for sx in (-1, 1): sph(sx * .38, -.02, HZ + .08, .12, h, .7, 1, 1.2, sub=2)
        head(sk, brow='#a9a2bc', mouth='smile', es=.95, ex=.165, old=True, nose=1.15, btilt=-.012); glasses('#f0b429', .135)
    frame(-8, f)

def teacher():      # Dov: neat dark hair with a side parting, dark glasses, green sweater over a white collar and yellow tie
    def f():
        shape(.97, 1.03, jaw=(.31, .33, .15, .35)); sk = SKIN['b']; body('#34a064', sk); vneck(WHITE, .13, .22); collar(WHITE, .11)
        chest([(-.045, .3), (.045, .3), (.07, .08), (0, .0), (-.07, .08)], '#ffc824', d=.05, z0=.13, out=.015, g=True)
        h = hair_dome('#3a2a2a', tilt=20, e0=6)
        with tf(0, -.02, HZ, rx=20):
            for i in range(6): a = 50 + i * 20; sph(.43 * cos(6) * cos(a), .43 * cos(6) * sin(a), .43 * sin(6) + .03 * i, .1, h, sub=2)
            for i in range(5): sph(.2 - .09 * i, .22 - .03 * abs(i - 1), .37 + .045 * i - .012 * i * i, .15 - .008 * i, h, sub=3)        # a quiff swept up and over
        head(sk, mouth='smile', cheek=False, es=.95, ex=.165, lift=(0, .045), btilt=.008); glasses('#3d4a5c', .13)
    frame(8, f)

def mechanic():     # Esme: black hair in two high puffs under a yellow headband, a grin, grease on one cheek, teal overalls over an orange shirt
    def f():
        shape(1.02, 1.0, jaw=(.39, .27, .14, .36)); sk = SKIN['e']; body('#ffb347', sk); bib('#1fa3a0')
        hm = hair_dome('#2a2230', R=.44, e0=4, tilt=26); seed(4)
        for sx in (-1, 1):                                       # two big puffs worn high
            for i in range(9):
                a = rnd(0, 360); e = rnd(-60, 80); sph(sx * .37 + .13 * cos(e) * cos(a), -.06 + .13 * cos(e) * sin(a), HZ + .43 + .13 * sin(e), rnd(.09, .12), hm, sub=2)
            sph(sx * .37, -.06, HZ + .43, .17, hm, sub=3)
        with tf(0, -.02, HZ, rx=26):
            yl = Mt('#ffd23f'); lathe([(.445, .12), (.465, .14), (.455, .28), (.43, .28), (.445, .12)], yl, n=32)
            for d in (-1, 1):
                with tf(.34, .28, .22, ry=30 + d * 34): sph(0, 0, .09, .09, yl, .5, .5, 1.3, sub=2)
        head(sk, mouth='grin', cheek=False, es=1.05, btilt=.012, bt=.02)
        sph(-.25, fy(.25, HZ - .12) - .012, HZ - .12, .05, G('#4a4458', rough=.8), 1.3, .3, .7, sub=2)     # grease on one cheek
    frame(-8, f)

def bearded():      # Finn: green beanie, a full ginger beard joined under the chin and a moustache, red shirt with brown braces
    def f():
        shape(1.0, 1.02, jaw=(.385, .3, .15, .35)); sk = SKIN['b']; body('#d8453a', sk); collar('#b8322a', .11)
        br = Mt('#7a4a2a', rough=.8)
        for sx in (-1, 1): tube([(sx * .23, bs(.23, .02) + .0, .02), (sx * .25, bs(.25, .3) + .0, .3), (sx * .27, bs(.27, .4), .4), (sx * .28, .0, .47)], .05, br, 8); sph(sx * .24, bs(.24, .16) + .04, .16, .04, G('#ffd23f'), 1, .5, 1, sub=2)
        bm = Mt('#c0601f', rough=.75, spec=.3); seed(9)
        for x, dz, r in ((0, -.43, .17), (.13, -.41, .16), (.25, -.35, .145), (.335, -.25, .125), (.385, -.13, .1), (.395, -.02, .075)):      # one beard from ear to ear, deepest under the chin
            for sx in ((-1, 1) if x else (1,)): sph(sx * x, fy(x, HZ + dz) - .03, HZ + dz, r, bm, sub=3, jit=.03)
        head(sk, brow='#a8521c', mouth='grin', cheek=False, es=.95, bt=.022, nose=1.2, mz=-.035); moustache('#c0601f', .1)
        g = Mt('#3fa66a', rough=.85); g2 = Mt('#2f8a57', rough=.85)
        with tf(0, -.03, HZ, rx=18):
            dome(.445, 28, g); torus(.41, .075, g2, z=.245, n=32, k=10); sph(0, 0, .48, .1, Mt('#fff3d6'), sub=2, jit=.08)
    frame(10, f)

def nurse():        # Greta: blonde bun, a pale cap with a teal band and heart, teal scrubs, stethoscope
    def f():
        shape(.97, 1.02, jaw=(.33, .3, .13, .355)); sk = SKIN['b']; body('#27ada4', sk); vneck('#dff5f0', .14, .26)
        dk = G('#3d4a5c', rough=.5)
        with tf(0, .0, .46, rx=-62, sc=(1, 1.3, 1)): torus(.22, .03, dk, a0=10, a1=170, n=28, k=6)
        tube([(.2, bs(.2, .34) + .03, .36), (.22, bs(.22, .22) + .03, .22), (.19, bs(.19, .14) + .03, .13)], .026, dk, 6); sph(.19, bs(.19, .1) + .04, .1, .075, Metal('#c9d2e0'), 1, .5, 1, sub=2)
        h = hair_dome('#f5cf5a', tilt=18, fringe=26, n=6, fr=.11); sph(0, -.26, HZ + .3, .19, h)
        for sx in (-1, 1): sph(sx * .37, .0, HZ + .02, .11, h, .7, 1, 1.5, sub=2)
        head(sk, brow='#b98a2a', mouth='smile', es=1.1, lashes=True, nose=.85)
        wh = Mt('#e6f3ef', rough=.7, ao=.9); tl = Mt('#1fa3a0')
        with tf(0, -.02, HZ, rx=14):
            lathe([(.445, .2), (.46, .2), (.4, .46), (.385, .46), (.445, .2)], wh, n=28, a0=10, a1=170)
            lathe([(.455, .19), (.47, .19), (.455, .255), (.44, .255), (.455, .19)], tl, n=28, a0=9, a1=171)
            with tf(0, .425, .37, rx=-14, sc=(1, .5, 1)): extr(heart2(.2, 24), .06, G('#e4472e'), bev=.015)
    frame(-10, f)

def grandfather():  # Hugo: flat tweed cap, pale grey moustache, glasses, mustard cardigan, a big red bow tie
    def f():
        shape(1.0, 1.02, jaw=(.34, .34, .15, .355)); sk = SKIN['c']; body('#e6a92e', sk); vneck(WHITE, .13, .2); buttons('#8b5a34', zs=(.07, .19))
        for sx in (-1, 1):
            with tf(sx * .1, bs(.1, .36) + .05, .37, ry=sx * 8): sph(0, 0, 0, .1, G('#d8433c', rough=.6), 1.25, .5, .85, sub=2)
        sph(0, bs(0, .36) + .07, .37, .045, G('#b52f2a'), sub=2)
        hm = Mt('#d8d4e2', rough=.7)
        for sx in (-1, 1):
            for z, r in ((.06, .12), (-.06, .11)): sph(sx * .36, -.08, HZ + z, r, hm, .7, 1.2, 1, sub=2)
        sph(0, -.3, HZ - .02, .2, hm, 1.6, .6, 1, sub=2)
        head(sk, mouth='small', brow='#e2dfea', es=.84, ex=.165, old=True, bt=.028, nose=1.45, cheek=False, btilt=-.015, mz=-.02); glasses('#6b4630', .13); moustache('#e2dfea', .135)
        tw = Mt('#8f6a4a', rough=.9, noise=.12, nscale=40); tw2 = Mt('#7a573a', rough=.9)
        with tf(0, .0, HZ + .2, rx=-4):
            sph(0, -.02, .1, .46, tw, 1, 1.05, .36); sph(0, .34, .03, .2, tw2, 1.3, 1, .22, sub=2); sph(0, -.02, .27, .04, tw2, sub=1)
    frame(8, f)

def artist():       # Ines: dark curls under a red beret, violet-blue smock with a cream collar and paint dabs, a big brush
    def f():
        shape(.98, 1.02, jaw=(.32, .31, .14, .35)); sk = SKIN['f']; body('#5b6fe0', sk)
        with tf(sc=(1, .8, 1)): torus(.22, .075, Mt('#ffe9c2'), z=.43, n=28, k=8)
        for x, z, c, r in ((-.2, .2, '#ff7fb0', .07), (-.05, .1, '#ffd23f', .06), (.1, .24, '#7fe0d2', .055)): sph(x, bs(x, z) + .0, z, r, G(c), 1.2, .3, .9, sub=2)
        curls('#33231f', 14, e_lo=-28, n=40)
        head(sk, mouth='smirk', cheek=False, lashes=True, btilt=-.014, es=1.04)
        red = Mt('#e23a3a', rough=.8)
        with tf(.06, -.02, HZ + .33, rx=10, ry=14): sph(0, 0, 0, .44, red, 1.08, 1, .36); torus(.3, .05, Mt('#b82a2a'), z=-.1, n=28, k=8); limb((0, 0, .14), (.02, 0, .24), .024, .018, red, 6)
        with tf(.5, .3, .04, ry=10, rx=-4):
            limb((0, 0, 0), (0, 0, .5), .042, .036, Wood('#e0a45a'), 8); limb((0, 0, .5), (0, 0, .6), .046, .05, Metal(), 8)
            sph(0, 0, .68, .062, G('#2fc46a'), 1, 1, 1.9, sub=2)
    frame(-8, f)

def firefighter():  # Jonas: red helmet worn high with a gold badge, yellow jacket with a silver band and a dark collar
    def f():
        shape(1.03, 1.0, jaw=(.405, .3, .17, .35)); sk = SKIN['d']; body('#f2b51d', sk)
        with tf(sc=(1, BY, 1)): lathe([(pr(BP, .12) + .008, .12), (pr(BP, .21) + .008, .21), (.3, .21), (.3, .12), (pr(BP, .12) + .008, .12)], Mt('#e6ecf5', rough=.5, spec=.5), n=36, a0=48, a1=132)
        collar('#3d4a5c', .12); chest([(-.03, .3), (.03, .3), (.03, 0), (-.03, 0)], '#3d4a5c', z0=.03)
        h = hair_dome('#2a2230', R=.425, e0=0, tilt=58)
        for sx in (-1, 1): sph(sx * .385, .03, HZ + .06, .075, h, .6, 1, 1.5, sub=2)
        head(sk, mouth='grin', cheek=False, bt=.026, es=.95, nose=1.2, lift=(.01, .01))
        red = G('#e3342f', rough=.45); gold = Gold()
        with tf(0, -.05, HZ + .1, rx=22):
            dome(.46, 16, red)
            lathe([(.44, .12), (.53, .08), (.55, .1), (.53, .13), (.44, .18), (.44, .12)], red, n=40)
            with tf(sc=(.16, 1, 1)): dome(.49, 14, G('#b82420'))
            with tf(0, .45, .27, rx=-20): extr([(-.1, .1), (0, .14), (.1, .1), (.1, -.03), (0, -.12), (-.1, -.03)], .05, gold, bev=.015); 
    frame(10, f)

def singer():       # Kiri: pink hair in separate locks with a cut fringe, a teal headset with a microphone, dark top with a gold star
    def f():
        shape(.98, 1.02, jaw=(.34, .28, .13, .36)); sk = SKIN['a']; body('#2f3a70', sk)
        chest(star2(.13, .06), '#ffc824', d=.05, z0=.2, out=.01, g=True)
        h = Mt('#ff4f9a', rough=.7, spec=.3); h2 = Mt('#ff7ab8', rough=.7, spec=.3)
        with tf(0, -.03, HZ, rx=20): dome(.44, 14, h)
        sph(0, -.14, HZ - .06, .4, h, 1.02, .7, 1.0)
        for i, x in enumerate((-.3, -.18, -.06, .06, .18, .3)):                        # the fringe: six locks cut to different lengths
            z = HZ + (.3, .26, .29, .25, .29, .27)[i]; sph(x, fy(x, z) * .96 + .02, z, .1, h2 if i % 2 else h, .72, .5, 1.25, sub=2)
        for sx in (-1, 1):                                                              # two long locks each side
            sph(sx * .41, .1, HZ - .14, .12, h2, .62, .8, 2.1, sub=2); sph(sx * .46, -.04, HZ - .2, .12, h, .62, .8, 2.4, sub=2)
        for sx in (-1, 1): sph(sx * .27, -.08, HZ + .42, .15, h2 if sx < 0 else h, sub=3)      # two buns on top
        head(sk, brow='#c93a7a', mouth='o', es=1.12, lashes=True, lift=(.035, .035), btilt=-.01, nose=.85)
        dk = G('#3d4a5c', rough=.5); tl = G('#1fc7ba', rough=.45)
        with tf(0, -.02, HZ, rx=-90 + 14): torus(.47, .035, dk, a0=12, a1=168, n=24, k=6)
        for sx in (-1, 1): sph(sx * .46, .0, HZ - .02, .12, tl, .5, 1, 1.15, sub=2)
        tube([(-.44, .08, HZ - .08), (-.38, .26, HZ - .2), (-.22, .38, HZ - .26)], .02, dk, 6); sph(-.19, .4, HZ - .26, .06, tl, sub=2)
    frame(-10, f)

def child():        # Lou: a home-made space helmet with an antenna and star, orange suit with a control panel, freckles
    def f():
        shape(1.04, .98, jaw=(.42, .27, .11, .375)); sk = SKIN['c']; body('#ff8a2a', sk)
        wh = G('#e9eef6', rough=.45, ao=.8); bl = G('#2f8fe8')
        with tf(sc=(1, .8, 1)): torus(.27, .09, wh, z=.45, n=32, k=10)
        with tf(0, bs(0, .14) - .03, .05, rx=14):
            rbox(0, 0, 0, .34, .1, .22, wh, r=.03)
            for x, c in ((-.09, '#e4472e'), (0, '#ffd23f'), (.09, '#2f8fe8')): sph(x, .055, .14, .04, G(c), 1, .5, 1, sub=2)
            rbox(0, .045, .03, .24, .03, .05, G('#3d4a5c'), r=.01, seg=1)
        hair_dome('#8b5a34', R=.42, e0=0, tilt=24, fringe=16, n=4, fr=.09)
        head(sk, freckles=True, es=1.22, ez=-.03, nose=.8, gap=True, lift=(.02, .02))
        R = .53; E = 40                              # the helmet: a pale ball with a round opening for the face, rimmed in blue
        with tf(0, -.05, HZ + .02, rx=-90 + 4):
            es = list(range(-82, E, 8)) + [E]
            lathe([(0, -R)] + [(R * cos(e), R * sin(e)) for e in es] + [((R - .04) * cos(e), (R - .04) * sin(e)) for e in es[::-1]] + [(0, -R + .04)], wh, n=36)
            torus(R * cos(E), .05, bl, z=R * sin(E), n=36, k=10)
        for sx in (-1, 1): sph(sx * .53, -.05, HZ, .11, G('#e4472e'), .45, 1, 1, sub=2)
        limb((.2, -.1, HZ + .48), (.26, -.12, HZ + .6), .02, .02, Metal(), 6)
        with tf(.27, -.12, HZ + .66): extr(star2(.1, .045), .05, Gold(), bev=.015)
    frame(8, f)

P = dict(shadow=0, view=VIEW); N = dict(shadow=0, view=NEAR)
icons(dict(folk0=(farmer, P), folk1=(baker, P), folk2=(grandmother, P), folk3=(teacher, N), folk4=(mechanic, P), folk5=(bearded, P), folk6=(nurse, P),
           folk7=(grandfather, P), folk8=(artist, P), folk9=(firefighter, P), folk10=(singer, N), folk11=(child, P)))
