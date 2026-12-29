# SPRITES: dress:20
# Plot dressing (type `dress`, all 1x1): pieces the land code scatters over house plots.
#   0 picket fence along the +x edge    1 picket fence along the +y edge    2 clipped hedge along +x    3 clipped hedge along +y
#   4 garden gate under a rose arch (in the +y edge)    5 mailbox    6 washing line    7 vegetable patch
#   8 wheelbarrow    9 log pile    10 dog kennel    11 bird bath
#   12, 13 second variants of the fences 0, 1 (a flower border inside)    14, 15 second variants of the hedges 2, 3 (in pink blossom)
#   16 corner / end post for the fences (at the +x +y corner, with a stub of fence each way and flowers)    17 hedge corner (both edges, a clipped ball above)
#   18 fence corner (both edges and the corner post in one piece)    19 plain picket gate in the +x edge
# JOINING. Fence rails, pickets and hedges run the whole edge, 0 to 1, so neighbouring tiles join without a seam. A fence
# segment carries ONE post, at its low end (y = .03 for +x pieces, x = .03 for +y pieces); the far end of a run and a
# corner made of 0 + 1 on one tile take piece 16. Hedges stand on the line .86, fences on .95.
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from decor_lib import *
from kit import _fruit
E = .95                                   # the line fences and the gates stand on
HX = .86                                  # the line hedges stand on

def foot_flowers(along_x):
    "A border planted along the inside of a fence: low leafy mounds with flowers no taller than about 1.3 fences."
    for i in range(6):
        t = (i + rnd(.3, .7)) / 6; d = E - rnd(.09, .12); x, y = (t, d) if along_x else (d, t)
        leafy([(x, y, .08, rnd(.085, .1))], ('leaf.dark', 'leaf.mid', 'leaf.light'), clump=.034, density=1.1, stick=.2)
        c, k = [('accent.pink', 'spike'), ('accent.white', 'daisy'), ('accent.sun', 'tulip'), ('accent.violet', 'spike'), ('accent.poppy', 'tulip'), ('accent.white', 'daisy')][i]
        hh = rnd(.2, .24) if k == 'spike' else rnd(.2, .25); bloom(x, y, hh, c, k, s=1.2)
        x2, y2 = (t + .07, d + .025) if along_x else (d + .025, t + .07); bloom(x2, y2, hh * rnd(.6, .75), c, 'daisy' if k == 'spike' else k, s=1.0)
    for i in range(5):
        t = rnd(.08, .92); d = E + .035; x, y = (t, d) if along_x else (d, t); limb((x, y, 0), (x, y, .05), .004, .004, 'leaf:leaf.mid', 3); ball(x, y, .055, .022, 'flower:' + C(pick(['accent.white', 'accent.sun', 'accent.pink'])), sz=.6, sub=1)

def fence_x(v=0):
    picket((E, 0), (E, 1), None, side=-1); fence_post(E, .03)
    if v: foot_flowers(False); tufts(4, .7, .06, .82, .94, flowers=.2)
    else: tufts(8, .76, .06, .9, .94, flowers=.35)
def fence_y(v=0):
    picket((0, E), (1, E), None, side=1); fence_post(.03, E)
    if v: foot_flowers(True); tufts(4, .06, .7, .94, .82, flowers=.2)
    else: tufts(8, .06, .76, .94, .9, flowers=.35)
PINK = ('#ff7fb0', '#ffb3d1', '#ff9fc0', '#fff0f5')
def hedge_x(v=0):
    box_hedge((HX, 0), (HX, 1), .3, .2, flowers=PINK if v else None, face=-1); tufts(5, .6, .06, .72, .94, flowers=.3)
def hedge_y(v=0):
    box_hedge((0, HX), (1, HX), .3, .2, flowers=PINK if v else None, face=1); tufts(5, .06, .6, .94, .72, flowers=.3)
def corner_post():        # the end post with a clump of flowers and leaves at its foot and a short stub of fence each way
    fence_post(E, E); picket((E, .8), (E, E), None, side=-1); picket((.8, E), (E, E), None, side=1)
    leafy([(.8, .8, .05, .085), (.7, .84, .04, .06), (.84, .7, .04, .06)], ('leaf.dark', 'leaf.mid', 'leaf.light'), clump=.036, density=1.1, stick=.2)
    bloom(.8, .8, .24, 'accent.pink', 'spike', s=1.2); bloom(.71, .85, .17, 'accent.white', 'daisy', s=1.15); bloom(.85, .71, .18, 'accent.sun', 'daisy', centre='accent.orange', s=1.15); bloom(.76, .72, .15, 'accent.poppy', 'tulip', s=1.05)
    tufts(4, .58, .58, .9, .9, flowers=.3, avoid=[(.66, .66, .9, .9)])
def hedge_corner():       # the two hedges meet flush at the corner; a clipped ball stands clear above it on a short stem
    box_hedge((0, HX), (HX + .06, HX), .3, .2, ends=False); box_hedge((HX, 0), (HX, HX + .06), .3, .2, ends=False)
    topiary(HX, HX, .52, .15, stem=.08); tufts(5, .4, .4, .72, .72, flowers=.3)
def fence_corner():
    picket((E, 0), (E, E), None, side=-1); picket((0, E), (E, E), None, side=1); fence_post(E, .03); fence_post(.03, E); fence_post(E, E); tufts(7, .55, .55, .9, .9, flowers=.35)

def gate_leaf(x, y, rot, w, open_=0, h=.27, col='wall.boardWhite'):
    "A picket gate leaf hinged at (x, y), closing along rot: arched top, two rails, a brace, iron hinges and a latch."
    c = C(col); m = 'board:' + c; rail = 'board:' + shade(c, -.14)
    with at(x, y, 0, rot):
        with at(0, 0, 0, -open_):
            for zz in (h * .26, h * .66): box(w / 2, 0, zz, w - .03, .02, .032, rail, .004)
            prism([(.03, -.011, h * .3), (.07, -.011, h * .3), (w - .03, -.011, h * .68), (w - .07, -.011, h * .68)], (0, .022, 0), rail)
            n = max(3, round((w - .03) / .078))
            for i in range(n):
                px = .015 + (w - .03) * (i + .5) / n; hh = h * (.86 + .22 * math.sin(math.pi * (i + .5) / n))
                box(px, .018, .03, .05, .018, hh - .05, m, .004); prism([(px - .025, .009, hh - .02), (px + .025, .009, hh - .02), (px, .009, hh + .02)], (0, .018, 0), m)
            for zz in (h * .26, h * .66): box(.03, .03, zz - .004, .07, .008, .04, 'metal:trim.iron', .002)
            box(w - .04, .032, h * .6, .05, .012, .022, 'metal:trim.iron', .002); ball(w - .04, .045, h * .6 + .011, .014, 'paint:trim.gold', sub=1)

def rose(p, d, r=.032, col='#ff5f98'):
    q = p + d * r * .4; ball(q.x, q.y, q.z, r, 'flower:' + col, sz=.9, sub=2, jit=.08); q = q + d * r * .55; ball(q.x, q.y, q.z, r * .55, 'flower:' + shade(col, .3), sub=1)

def garden_gate():        # a white trellis arch smothered in climbing roses, bushy at both feet, a closed gate under it
    ground_shadow('blob', soft=14, gain=.8); shadow_blob(.55, E - .04, .36, .1, .2, 0); m = 'board:wall.boardWhite'; xa, xb, zt, R = .24, .76, .6, .26
    for px in (xa, xb):
        for dy in (-.05, .05): box(px, E + dy, 0, .04, .04, zt, m, .006)
        for z in (.14, .3, .46): box(px, E, z, .028, .1, .024, m, .003)
    n = 12
    for dy in (-.05, .05):
        prev = None
        for i in range(n + 1):
            a = math.pi * i / n; p = Vector((.5 - math.cos(a) * R, E + dy, zt + math.sin(a) * R))
            if prev: limb(prev, p, .022, .022, m, 6)
            prev = p
    for i in range(1, n, 2): a = math.pi * i / n; box(.5 - math.cos(a) * R, E, zt + math.sin(a) * R - .012, .026, .1, .024, m, .003)
    gate_leaf(xa + .03, E, 0, xb - xa - .06, 0)
    ms = []
    for i in range(n + 1):                                # the rose: up both posts and right over the top
        a = math.pi * i / n; ms.append((.5 - math.cos(a) * (R + .01), E + rnd(-.015, .03), zt + math.sin(a) * (R + .015), rnd(.062, .085)))
    for px, sg in ((xa, -1), (xb, 1)):
        for z in (.34, .47): ms.append((px + sg * .015, E + .02, z, rnd(.06, .075)))
        ms += [(px + sg * .03, E + .0, .2, .09), (px + sg * .09, E - .03, .1, .11), (px + sg * .15, E - .05, .07, .08)]
    s = leafy(ms, ('leaf.dark', 'leaf.mid', 'leaf.light'), clump=.036, density=1.25, stick=.16)
    for i, (p, d) in enumerate(sprinkle(s, 40, .062, view=(.4, .8, .45))): rose(p, d, rnd(.028, .036), ['#ff5f98', '#ff86b4', '#ff5f98', '#fff0f4'][i % 4])
    tufts(9, .1, .5, .9, .82, flowers=.3, avoid=[(.3, .4, .7, .9)])
    return {'gate': (.5, E, 0)}

def plain_gate():         # a picket gate in the +x edge, a little ajar, between two taller posts with ball caps
    ya, yb = .27, .73
    picket((E, 0), (E, ya), None, side=-1); picket((E, yb), (E, 1), None, side=-1); fence_post(E, .03)
    for py in (ya, yb): fence_post(E, py, .38); ball(E, py, .44, .032, 'board:wall.boardWhite', sub=2)
    gate_leaf(E, yb - .03, -90, yb - ya - .06, -16, col='wall.boardBlue')
    tufts(9, .6, .06, .9, .94, flowers=.35, avoid=[(.3, .3, .95, .7)])
    return {'gate': (E, .5, 0)}

def mailbox():            # a small red letter box on a post, about a door and a half high, its flag up, flowers at its foot
    w = 'wood:trim.woodLight'; red = 'paint:door.red'; X, Y, S = .5, .46, .64; canopy_shadow(X, Y, .17, .1, z=.12, dx=.05)
    with at(X, Y, 0, 0, S):
        x = y = 0
        box(x, y, 0, .085, .085, .5, w, .01); limb((x, y - .0, .34), (x, y + .12, .47), .018, .018, w, 5); box(x, y + .02, .49, .14, .34, .025, w, .006)
        box(x, y + .02, .515, .17, .3, .09, red, .006); limb((x, y - .13, .605), (x, y + .17, .605), .085, .085, red, 14)
        limb((x, y + .17, .605), (x, y + .18, .605), .074, .074, 'paint:' + shade(C('door.red'), .22), 14); box(x, y + .176, .52, .148, .012, .085, 'paint:' + shade(C('door.red'), .22), .003)
        ball(x, y + .19, .62, .018, 'paint:trim.gold', sub=1); box(x, y + .19, .55, .1, .012, .05, 'paint:trim.cream', .003)         # knob and a letter in the slot
        limb((x + .09, y - .02, .6), (x + .09, y - .02, .78), .011, .011, 'paint:trim.gold', 5); box(x + .095, y + .02, .69, .016, .1, .08, 'paint:accent.sun', .003)   # the flag, up
    for i in range(5): a = i * 1.2566; ball(X + math.cos(a) * .06, Y + math.sin(a) * .06, .012, rnd(.028, .04), 'stone:#b3aa9b', sz=.7, sub=1, jit=.15, smooth=False)
    leafy([(.38, .6, .04, .07), (.62, .58, .035, .06)], ('leaf.dark', 'leaf.mid', 'leaf.light'), clump=.034, density=1.1, stick=.2)
    bloom(.36, .6, .15, 'accent.white', 'daisy'); bloom(.42, .68, .12, 'accent.violet', 'spike', s=.85); bloom(.63, .6, .14, 'accent.sun', 'tulip', s=.9); bloom(.34, .48, .11, 'accent.pink', 'daisy', s=.9)
    skirt(X, Y, .1, 4, 1.0, 5.6)
    return {'box': (X, Y + .19 * S, .58 * S)}

def washing_line():
    ground_shadow('blob', soft=14, gain=.8); shadow_blob(.54, .42, .46, .085, .25, 0); w = 'wood:trim.woodLight'; y = .44; x0, x1, zt = .1, .9, .74
    for px in (x0, x1): box(px, y, 0, .055, .055, zt, w, .008); box(px, y, zt - .03, .05, .2, .04, w, .006); limb((px, y - .08, zt - .12), (px, y, zt - .22), .012, .012, w, 4)
    zl = lambda x: zt - .005 - .06 * math.sin(math.pi * (x - x0) / (x1 - x0))
    n = 10
    for i in range(n): a, b = x0 + (x1 - x0) * i / n, x0 + (x1 - x0) * (i + 1) / n; limb((a, y, zl(a)), (b, y, zl(b)), .006, .006, 'cloth:#f4ead2', 4)
    def hang(x, poly, col, th=.014):                     # a flat garment: poly is (dx, dz) below the line at x, two pegs on top
        poly = [(p[0] * 1.3, p[1] * 1.3) for p in poly]; z = zl(x); prism([(x + dx, y - th / 2, z + dz) for dx, dz in poly], (0, th, 0), 'cloth:' + C(col))
        xs = [p[0] for p in poly if p[1] > -.03]
        for px in (min(xs) + .015, max(xs) - .015): box(x + px, y, z - .012, .014, .022, .035, 'wood:wall.woodPale', .002)
    hang(.25, [(-.055, 0), (.055, 0), (.11, -.05), (.085, -.085), (.055, -.06), (.055, -.19), (-.055, -.19), (-.055, -.06), (-.085, -.085), (-.11, -.05)], 'accent.poppy')   # shirt
    hang(.47, [(-.1, 0), (.1, 0), (.1, -.25), (-.1, -.25)], 'accent.white'); z = zl(.47)                                                                                   # sheet with two blue stripes
    for dz in (-.11, -.23): box(.47, y, z + dz, .262, .017, .04, 'cloth:accent.sky', .0)
    hang(.7, [(-.065, 0), (.065, 0), (.07, -.24), (.012, -.24), (0, -.09), (-.012, -.24), (-.07, -.24)], '#3f6fc9')                                                       # trousers
    for dx in (0, .055): hang(.815 + dx * .9, [(-.018, 0), (.018, 0), (.018, -.07), (.045, -.085), (.045, -.11), (-.018, -.11)], 'accent.sun')                                  # socks
    basket(.3, .76, .085, None); 
    for i in range(6): ball(.3 + rnd(-.04, .04), .76 + rnd(-.04, .04), .1 + rnd(0, .02), .04, 'cloth:' + C(pick(['accent.white', 'accent.pink', 'accent.sky'])), sz=.7, sub=1, jit=.2)
    for px in (x0, x1): skirt(px, y, .05, 3, .2, 3.4, flowers=.3)
    skirt(.3, .76, .1, 3, .0, 3.0, flowers=.3)

def veg_patch():
    x0, y0, x1, y1 = .1, .1, .9, .9; m = 'wood:wall.wood'
    soil(x0 + .02, y0 + .02, x1 - .02, y1 - .02, 'ground.soil', .05)
    for yy in (y0, y1): box((x0 + x1) / 2, yy, 0, x1 - x0 + .03, .03, .075, m, .008)
    for xx in (x0, x1): box(xx, (y0 + y1) / 2, 0, .03, y1 - y0 + .03, .075, m, .008)
    for i in range(3):                                   # tomatoes on stakes at the back
        x = .24 + i * .26; yy = .24; limb((x, yy, .04), (x, yy, .5), .012, .01, 'wood:trim.woodLight', 5)
        s = foliage([(x, yy, .18, .085), (x + .01, yy, .31, .075), (x, yy + .01, .41, .055)], ('leaf.dark', 'leaf.mid', 'leaf.light'), clump=.042, density=1.4); _fruit(s, 7, .03, 'fruit:#e2362f', .055, False)
    for i in range(3):                                   # cabbages
        x = .24 + i * .26; yy = .46; ball(x, yy, .1, .07, 'leaf:#b4df74', sz=.85, sub=2)
        for k in range(6): a = k * 1.047 + rnd(0, .4); ball(x + math.cos(a) * .06, yy + math.sin(a) * .06, .075, .05, 'leaf:' + C(pick(['#6fb64a', '#86c956'])), sz=.55, sub=1, jit=.1)
    for i in range(5):                                   # carrots: feathery tops and orange shoulders
        x = .2 + i * .15; yy = .64; ball(x, yy, .055, .024, 'fruit:accent.orange', sub=1)
        for k in range(4): a = k * 1.57 + rnd(0, 1); stalk(x, yy, rnd(.1, .15), math.cos(a) * .05, math.sin(a) * .05, .012, .004, 'leaf:' + C(pick(['#63b84a', '#8ed058'])), 3, 4, .05)
    for x, yy, r in ((.26, .8, .075), (.52, .79, .06)):  # pumpkins with a leaf each
        for k in range(6): a = k * 1.047; ball(x + math.cos(a) * r * .28, yy + math.sin(a) * r * .28, .05 + r * .62, r * .8, 'fruit:#f08a2c', sz=.85, sub=2)
        limb((x, yy, .05 + r * 1.15), (x + .012, yy, .05 + r * 1.5), .012, .008, 'leaf:leaf.dark', 5); ball(x + r * 1.2, yy - .02, .07, .045, 'leaf:leaf.mid', sz=.3, sub=1)
    for i in range(2): x = .7 + i * .12; ball(x, .8, .08, .05, 'leaf:#9bd860', sz=.7, sub=1, jit=.15); ball(x, .8, .1, .03, 'leaf:#c4ee86', sz=.7, sub=1, jit=.15)   # lettuces
    tufts(4, .02, .92, .98, .98, flowers=.3)

def wheelbarrow():                        # seen side on: wheel to screen-left, handles to the right, full of soil and seedlings
    red = 'paint:door.red'; w = 'wood:trim.woodLight'; iron = 'metal:trim.iron'
    with at(.44, .56, 0, 135):
        a, b, c, d = .12, .09, .24, .17; z0, z1 = .17, .36
        vs = [(-a, -b, z0), (a * .7, -b, z0), (a * .7, b, z0), (-a, b, z0), (-c * .9, -d, z1), (c, -d, z1), (c, d, z1), (-c * .9, d, z1)]
        mesh(vs, [(0, 1, 2, 3), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)], red)
        for p, q in ((4, 5), (5, 6), (6, 7), (7, 4)): limb(vs[p], vs[q], .014, .014, 'paint:' + shade(C('door.red'), .22), 5)
        limb((.27, -.028, .095), (.27, .028, .095), .095, .095, 'paint:#3b3550', 16); limb((.27, -.034, .095), (.27, .034, .095), .06, .06, 'paint:#d9dde6', 12); limb((.27, -.04, .095), (.27, .04, .095), .022, .022, iron, 8)
        for sy in (-1, 1):
            limb((.27, sy * .05, .095), (-.1, sy * .12, .19), .014, .014, w, 5); limb((-.1, sy * .12, .19), (-.44, sy * .15, .33), .016, .014, w, 5)
            limb((-.44, sy * .15, .33), (-.5, sy * .15, .345), .019, .019, 'paint:#3b3550', 6)
            limb((-.13, sy * .12, .2), (-.17, sy * .13, 0), .013, .013, iron, 5); limb((.02, sy * .1, .17), (-.13, sy * .12, .2), .01, .01, iron, 4)
        ball(0.02, 0, z1 - .012, .18, 'soil:ground.soilDark', sx=1.15, sy=.82, sz=.4, sub=2, jit=.06)
        for x, y, col, k in ((-.1, -.05, 'accent.sun', 'tulip'), (.05, .05, 'accent.pink', 'tulip'), (.13, -.04, 'accent.violet', 'spike'), (-.02, -.02, 'accent.poppy', 'tulip'), (-.12, .06, 'accent.white', 'daisy'), (.1, .08, 'accent.sun', 'daisy')):
            bloom(x, y, rnd(.1, .15), col, k, z=z1 + .04, s=.95)
    pot(.2, .34, .05, None); pot(.3, .26, .045, 'flowers', flowers='accent.sun'); potted(.84, .58, .055, flowers=('accent.poppy', '#ffb3a8'), heads=4)
    tufts(12, .1, .1, .9, .9, flowers=.25, avoid=[(.12, .18, .38, .42), (.2, .3, .9, .85)])

def log_pile():
    bark = ['#8b5a34', '#7a4c2c', '#9a6a40', '#855633']; r = .066
    def log(x, z, y0, y1, rr):
        limb((x, y0, z), (x, y1, z), rr, rr, 'wood:' + pick(bark), 10); limb((x, y1 - .004, z), (x, y1 + .006, z), rr * .86, rr * .86, 'wood:#eccb92', 10); limb((x, y1, z), (x, y1 + .01, z), rr * .4, rr * .4, 'wood:#d7a868', 8)
    rows = [(.27, .40, .53, .66), (.335, .465, .595), (.40, .53), (.465,)]
    for k, xs in enumerate(rows):
        for x in xs: log(x + rnd(-.004, .004), r + k * r * 1.76, .2 + rnd(-.03, .03), .72 + rnd(-.04, .04), r * rnd(.9, 1.04))
    for x in (.185, .745): limb((x, .34, 0), (x, .34, .3), .02, .016, 'wood:trim.woodLight', 5); limb((x, .62, 0), (x, .62, .3), .02, .016, 'wood:trim.woodLight', 5)
    cyl(.78, .82, 0, .1, .14, 'wood:#8b5a34', .092, 12); cyl(.78, .82, .14, .088, .008, 'wood:#eccb92', n=12); cyl(.78, .82, .148, .04, .003, 'wood:#d7a868', n=10)      # chopping block and axe
    limb((.9, .7, .32), (.79, .81, .16), .012, .014, 'wood:trim.woodLight', 5); box(.8, .8, .15, .1, .022, .07, 'metal:#aab4c2', .004, rot=-45)
    for p, rot in (((.5, .86), 20), ((.4, .9), -30), ((.58, .92), 70)):
        with at(p[0], p[1], .02, rot): limb((-.06, 0, 0), (.06, 0, 0), .02, .02, 'wood:#eccb92', 5)                                                                       # split kindling
    tufts(8, .06, .76, .6, .95, flowers=.2); tufts(4, .76, .1, .95, .6)

def letters(word, x, y, z, hgt, mat, th=.008):
    "A short word in block capitals standing in the x-z plane at depth y, centred on x, its feet at z (letters: E I L O P R S X)."
    G = {'P': ((0, 0, 0, 1), (0, 1, 1, 1), (0, .5, 1, .5), (1, .5, 1, 1)), 'I': ((.5, 0, .5, 1),), 'E': ((0, 0, 0, 1), (0, 1, 1, 1), (0, .5, .8, .5), (0, 0, 1, 0)),
         'L': ((0, 0, 0, 1), (0, 0, 1, 0)), 'O': ((0, 0, 0, 1), (1, 0, 1, 1), (0, 0, 1, 0), (0, 1, 1, 1)), 'R': ((0, 0, 0, 1), (0, 1, 1, 1), (0, .5, 1, .5), (1, .5, 1, 1), (.4, .5, 1, 0)),
         'S': ((0, 1, 1, 1), (0, .5, 0, 1), (0, .5, 1, .5), (1, 0, 1, .5), (0, 0, 1, 0)), 'X': ((0, 0, 1, 1), (0, 1, 1, 0)), 'A': ((0, 0, 0, 1), (1, 0, 1, 1), (0, 1, 1, 1), (0, .5, 1, .5))}
    cw = hgt * .58; gap = hgt * .3; W = len(word) * cw + (len(word) - 1) * gap; x0 = x - W / 2; r = hgt * .1
    for i, ch in enumerate(word):
        for ax, az, bx, bz in G[ch]: limb((x0 + i * (cw + gap) + ax * cw, y, z + az * hgt), (x0 + i * (cw + gap) + bx * cw, y, z + bz * hgt), r, r, mat, 4, False)

def kennel():             # a small butter-yellow kennel, about a door high at the eaves, with teal shingles and the dog's name over the door
    cx, cy, W, D, H = .46, .4, .46, .5, .3; wall = 'board:#f0b74a'; trim = 'paint:trim.cream'; yf = cy + D / 2; K = .72; ox, oy = .5 - cx * K, .44 - cy * K
    teal = C('roof.teal')
    with at(ox, oy, 0, 0, K):
        box(cx, cy, 0, W + .04, D + .04, .03, 'wood:trim.wood', .006)
        for k in range(4): box(cx, cy, .03 + k * (H - .03) / 4, W, D, (H - .03) / 4 - .006, wall, .006)
        prism([(cx - W / 2, cy - D / 2, H - .005), (cx + W / 2, cy - D / 2, H - .005), (cx, cy - D / 2, H + .22)], (0, D, 0), wall)
        for sg in (-1, 1):                                    # teal shingles in four courses, ridge front to back
            e0 = Vector((cx + sg * (W / 2 + .07), 0, H - .06)); r0 = Vector((cx, 0, H + .25)); n = 4
            for k in range(n):
                a, b = e0.lerp(r0, k / n), e0.lerp(r0, (k + 1) / n + .04); y0 = cy - D / 2 - .06; ns = 4; sw = (yf + .07 - y0) / ns
                for q in range(ns):
                    ya, yb = y0 + q * sw + .004, y0 + (q + 1) * sw - .004
                    slab([(a.x, ya, a.z), (a.x, yb, a.z), (b.x, yb, b.z), (b.x, ya, b.z)], .03 + k * .002, 'roof:' + (teal if (k + q) % 2 else shade(teal, .1)))
        limb((cx, cy - D / 2 - .06, H + .265), (cx, yf + .07, H + .265), .024, .024, 'paint:' + shade(teal, -.18), 6)
        for sg in (-1, 1): limb((cx + sg * (W / 2 + .075), yf + .075, H - .065), (cx, yf + .075, H + .255), .014, .014, trim, 4)      # cream barge boards
        dark = 'paint:#3b2a3a'                                 # arched doorway on the sunny wall, with a cream surround
        box(cx, yf + .004, .03, .24, .012, .11, trim, .0); limb((cx, yf, .14), (cx, yf + .01, .14), .12, .12, trim, 16)
        box(cx, yf + .008, .03, .19, .012, .11, dark, .0); limb((cx, yf + .004, .14), (cx, yf + .014, .14), .095, .095, dark, 16)
        box(cx, yf + .07, 0, .22, .16, .02, 'straw:roof.straw', .006)
        box(cx, yf + .012, H + .015, .21, .014, .085, 'wood:trim.wood', .004); box(cx, yf + .02, H + .024, .185, .012, .067, trim, .003)      # the name board
        letters('PIP', cx, yf + .03, H + .038, .04, 'paint:door.red')
    lathe(.76, .78, [(.04, 0), (.06, .032), (.056, .036), (.04, .016)], 'paint:door.blue', 12, closed=True); cyl(.76, .78, .0, .044, .024, 'soil:#9a6236', n=10)                 # bowl
    with at(.27, .78, .016, 25, .85):
        limb((-.045, 0, 0), (.045, 0, 0), .012, .012, 'paint:#fffdf5', 5)
        for sx in (-1, 1):
            for sy in (-1, 1): ball(sx * .05, sy * .014, 0, .017, 'paint:#fffdf5', sub=1)
    ball(.56, .84, .03, .03, 'paint:accent.poppy', sub=2)                                                                                                                  # ball to play with
    tufts(7, .1, .66, .9, .9, flowers=.25, avoid=[(.36, .5, .64, .8), (.68, .7, .84, .86), (.2, .7, .34, .86)]); tufts(3, .72, .2, .9, .6)
    return {'door': (ox + cx * K, oy + yf * K, .0)}

def bird_bath():
    st = 'stone:#d6cfbf'; st2 = 'stone:#e6e0d2'; x = y = .5
    for i in range(7):
        a = i * 6.283 / 7
        with at(x + math.cos(a) * .17, y + math.sin(a) * .17, 0, math.degrees(a) + 90): box(0, 0, 0, .15, .11, .02, 'stone:' + C(pick(['#dccdb0', '#d3c3a3', 'ground.pavementEdge'])), .008)
    lathe(x, y, [(.12, .015), (.12, .05), (.08, .08), (.05, .14), (.042, .3), (.055, .36), (.08, .39)], st, 12)
    lathe(x, y, [(.06, .39), (.14, .41), (.195, .455), (.205, .5), (.195, .52), (.165, .52), (.152, .49), (.04, .46)], st2, 20, closed=True)
    cyl(x, y, .44, .156, .052, 'paint:#2f8ec4', n=20); pool(x, y, .492, .158, ripples=((.25, .2, .42),), glints=False)
    bird(x - .13, y + .13, .52, -40, '#e4572e'); mark('bird', x - .13, y + .13, .56)
    for i in range(9):
        a = i * .698 + .2; c, k = [('accent.poppy', 'poppy'), ('accent.white', 'daisy'), ('accent.violet', 'spike'), ('accent.sun', 'daisy')][i % 4]
        bloom(x + math.cos(a) * .34, y + math.sin(a) * .34, rnd(.11, .17), c, k, s=.9, centre='accent.orange' if c == 'accent.sun' else 'accent.sun')
    tufts(10, .06, .06, .94, .94, flowers=.1, avoid=[(.2, .2, .8, .8)])
    return {'water': (x, y, .5)}

PIECES = (fence_x, fence_y, hedge_x, hedge_y, garden_gate, mailbox, washing_line, veg_patch, wheelbarrow, log_pile, kennel, bird_bath,
          lambda: fence_x(1), lambda: fence_y(1), lambda: hedge_x(1), lambda: hedge_y(1), corner_post, hedge_corner, fence_corner, plain_gate)
def dress(v): return PIECES[v]()

run_decor(dress=(1, 1, 20, dress))
