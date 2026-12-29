# SPRITES: market:1 dig:1 puzzle:1
# The order stall (market, 2x2), the excavation site (dig, 3x2) and the puzzle hut (puzzle, 2x2).
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *
from town_parts import *
import kit

# ---------------------------------------------------------------------------------------------------------------- market
def heap(x, y, z, r, col, n=9, s=.034):
    for i in range(n): a = i * 2.4; q = r * math.sqrt(i / n); ball(x + math.cos(a) * q, y + math.sin(a) * q, z + s * .6 + (s * .7 if i < 3 else 0), s, 'fruit:' + C(col), sub=1)

def produce_crate(x, y, col, s=.2, rot=0, z=0, big=False):
    crate(x, y, s, rot, z=z); heap(x, y, z + s * .8, s * .36, col, 5 if big else 10, s * (.26 if big else .17))

def notice_board(x, y, w=.42, name='board'):
    m = 'wood:trim.wood'
    with at(x, y, 0):
        for sx in (-1, 1): box(sx * w / 2, 0, 0, .045, .045, .68, m, .006)
        box(0, 0, .26, w, .03, .34, m, .006); box(0, .012, .28, w - .05, .02, .3, 'paint:#d9b98a', .004)
        prism([(-w / 2 - .06, -.06, .66), (w / 2 + .06, -.06, .66), (w / 2 + .06, .0, .74), (-w / 2 - .06, .0, .74)], (0, 0, .02), 'roof:' + C('roof.cocoa'))
        prism([(-w / 2 - .06, .07, .66), (w / 2 + .06, .07, .66), (w / 2 + .06, .0, .74), (-w / 2 - .06, .0, .74)], (0, 0, .02), 'roof:' + C('roof.cocoa'))
        for px, pz, pw, ph, col in ((-.11, .44, .11, .13, '#fffdf5'), (.04, .46, .09, .1, '#ffe07a'), (.13, .32, .1, .12, '#fffdf5'), (-.06, .3, .12, .1, '#ffc4d2'), (-.15, .31, .06, .08, '#c8efff')):
            box(px, .024, pz, pw, .008, ph, 'paint:' + col, .002); ball(px, .03, pz + ph - .015, .011, 'paint:accent.poppy', sub=1)
        mark(name, 0, .03, .44)

def striped_counter(x0, y0, x1, y1, h, cols=('wall.boardGreen', '#fff3cf')):
    "A counter front of upright boards in two colours on its two visible faces."
    w, d = x1 - x0, y1 - y0; box((x0 + x1) / 2, (y0 + y1) / 2, 0, w, d, h, 'paint:' + shade(C(cols[0]), -.3), .004)
    n = max(2, round(w / .115))
    for i in range(n): box(x0 + (i + .5) * w / n, y1 + .008, .02, w / n - .012, .03, h - .02, 'board:' + C(cols[i % 2]), .006)
    n = max(2, round(d / .115))
    for i in range(n): box(x1 + .008, y1 - (i + .5) * d / n, .02, .03, d / n - .012, h - .02, 'board:' + C(cols[i % 2]), .006)

def market(v):
    wd = 'wood:wall.wood'; dk = 'wood:trim.wood'; x0, x1, y0, y1 = .3, 1.5, .34, 1.3
    # the apron: trodden earth under the stall and its goods, flagstones where customers stand
    box(1.03, 1.05, 0, 1.82, 1.8, .018, 'soil:ground.dirt', .014)
    for i in range(14): rock(rnd(.2, 1.9), rnd(.2, 1.9), rnd(.012, .022), col='wall.stoneWarm')
    paving(.22, 1.36, 1.62, 1.54, size=.19, h=.03)
    box((x0 + x1) / 2, (y0 + y1) / 2, 0, x1 - x0 + .1, y1 - y0 + .1, .04, 'wood:wall.woodPale', .008)
    for px, py in ((x0, y0), (x1, y0), (x0, y1), (x1, y1)): box(px, py, 0, .06, .06, .98, dk, .008)
    # back and side panels with shelves
    bk = walls(x0, y0 - .02, x1, y0 + .03, .82, 'board:#fff0c4', style='board', base=None, trim=None)
    walls(x0 - .02, y0, x0 + .03, y1, .82, 'board:#fff0c4', style='board', base=None, trim=None)
    for zz in (.42, .62):
        box((x0 + x1) / 2, y0 + .1, zz, x1 - x0 - .1, .12, .02, wd, .004)
        for i in range(7): c = pick(['#e2362f', '#f2b632', '#7dc845', '#ff9a3c', '#9b6bdf', '#fffdf5']); cyl(x0 + .16 + i * .15, y0 + .1, zz + .02, .034, .075, 'paint:' + c, n=8); cyl(x0 + .16 + i * .15, y0 + .1, zz + .095, .028, .015, 'paint:#d9b98a', n=8)
    # counters on the two open sides
    striped_counter(x0, y1 - .14, x1 + .04, y1 + .04, .36); striped_counter(x1 - .14, y0, x1 + .04, y1 - .14, .36)
    box((x0 + x1) / 2 + .02, y1 - .05, .36, x1 - x0 + .1, .24, .03, 'wood:wall.woodPale', .008); box(x1 - .05, (y0 + y1) / 2 - .05, .36, .24, y1 - y0 - .06, .03, 'wood:wall.woodPale', .008)
    with at(0, 0, .39):
        basket(.5, y1 - .05, .075, '#e2362f'); basket(.72, y1 - .05, .075, '#ff9a3c'); basket(1.16, y1 - .05, .075, '#b6e34a')
        for i in range(3): cyl(.9 + i * .055, y1 - .02 - i * .02, 0, .022, .09, 'paint:#fdfaf0', n=8); cyl(.9 + i * .055, y1 - .02 - i * .02, .09, .012, .03, 'paint:accent.sky', n=6)
        ball(x1 - .05, .6, .04, .06, 'paint:#d99a4e', sx=1, sy=1.5, sz=.7, sub=2); ball(x1 - .05, .8, .04, .06, 'paint:#d99a4e', sx=1, sy=1.5, sz=.7, sub=2); basket(x1 - .05, 1.02, .07, '#f2c230')
        # weighing scale
        cyl(1.36, y1 - .05, 0, .05, .02, IRON, n=10); cyl(1.36, y1 - .05, .02, .012, .1, IRON, n=6); cyl(1.36, y1 - .05, .12, .065, .012, GOLD, .05, 12)
    # striped canopy: ridge along x, the lit slope towards the front
    zr, ze, ov, yr = 1.3, .96, .2, (y0 + y1) / 2
    for ye in (y1 + ov, y0 - ov):
        stripes((x0 - .14, ye, ze), (x1 + .14, ye, ze), (x1 + .14, yr, zr), (x0 - .14, yr, zr), n=9, th=.02)
    scallops((x0 - .14, y1 + ov, ze), (x1 + .14, y1 + ov, ze), n=9, drop=.09)
    for i in range(2):   # cloth in the gable ends
        xe = (x0 - .1, x1 + .1)[i]; prism([(xe, y0 - ov + .04, ze + .0), (xe, y1 + ov - .04, ze + .0), (xe, yr, zr - .03)], (.012, 0, 0), 'cloth:' + C('accent.white'))
    scallops((x1 + .135, y1 + ov, ze), (x1 + .135, y0 - ov, ze), n=7, drop=.09)
    limb((x0 - .16, yr, zr), (x1 + .16, yr, zr), .02, .02, dk, 6)
    with at(x1 + .125, yr, zr - .2, rot=-90): limb((0, 0, 0), (0, .02, 0), .13, .13, 'paint:trim.cream', 16); limb((0, -.005, 0), (0, .012, 0), .145, .145, dk, 16)
    with at(x1 + .15, yr, zr - .2, rot=-90): icon('apple', .2)
    # the stall's sign: Appletown's apple on a big round board above the ridge
    xs = (x0 + x1) / 2
    for sx in (-1, 1): limb((xs + sx * .1, yr, zr), (xs + sx * .1, yr, zr + .12), .016, .016, dk, 5)
    with at(xs, yr + .01, zr + .25):
        limb((0, -.03, 0), (0, 0, 0), .215, .215, dk, 24); limb((0, 0, 0), (0, .014, 0), .185, .185, 'paint:#fff6dc', 24)
        with at(0, .014, -.01): icon('apple', .3)
    # goods in front
    produce_crate(.3, 1.6, '#e2362f', .2, 6); produce_crate(.54, 1.62, '#ff9a3c', .2, -5); produce_crate(.42, 1.84, "#7dc845", .18, 10, big=True)
    basket(.8, 1.58, .09, '#e2362f'); basket(1.02, 1.62, .085, '#9b6bdf'); sack(1.24, 1.56, .85); sack(1.36, 1.66, .75, col='#e6d3a3')
    for px, py, s in ((.78, 1.82, .075), (.93, 1.86, .06), (1.1, 1.84, .05)): ball(px, py, s * .72, s, 'fruit:#f08a24', sz=.75, sub=2); cyl(px, py, s * 1.2, .008, .03, 'leaf:leaf.dark', n=5)
    barrel(1.78, .5, .1, .26); barrel(1.8, .76, .085, .22); crate(1.78, 1.04, .2, 8); heap(1.78, 1.04, .16, .07, '#b6e34a', 6, .045)
    notice_board(1.68, 1.72)
    mark('door', .9, 1.5, 0); mark('counter', .9, y1, .4)
    tufts(8, .04, 1.9, 1.96, 1.98); tufts(6, 1.9, .1, 1.98, 1.9); tufts(6, .02, .1, .12, 1.9)

# ---------------------------------------------------------------------------------------------------------------- dig
def ring(o0, o1, i1, i0, z0, z1, zi, mo, mi):
    "Earth ring: outer foot o0 at z0, crest between o1 and i1 at z1, inner foot i0 at zi. Rects are (x0, y0, x1, y1)."
    def R(r, z): return [(r[0], r[1], z), (r[2], r[1], z), (r[2], r[3], z), (r[0], r[3], z)]
    a, b, c, d = R(o0, z0), R(o1, z1), R(i1, z1), R(i0, zi)
    for k in range(4):
        j = (k + 1) % 4
        mesh([a[k], a[j], b[j], b[k]], [(0, 1, 2, 3)], mo); mesh([b[k], b[j], c[j], c[k]], [(0, 1, 2, 3)], mo); mesh([c[k], c[j], d[j], d[k]], [(0, 1, 2, 3)], mi)

def grow(r, d): return (r[0] - d, r[1] - d, r[2] + d, r[3] + d)

def shovel(x, y, lean=(.06, .03), h=.42):
    tx, ty = x + lean[0], y + lean[1]; limb((x, y, .1), (tx, ty, h), .011, .011, 'wood:trim.woodLight', 5)
    box(x - lean[0] * .15, y - lean[1] * .15, .0, .07, .02, .13, 'metal:#aab6c8', .006); limb((tx - .03, ty, h), (tx + .03, ty, h), .011, .011, 'wood:trim.woodLight', 5)

def tent(x0, y0, x1, y1, h=.56, cols=('accent.orange', 'accent.white')):
    yr = (y0 + y1) / 2
    stripes((x0, y1, 0), (x1, y1, 0), (x1, yr, h), (x0, yr, h), cols, n=5); stripes((x0, y0, 0), (x1, y0, 0), (x1, yr, h), (x0, yr, h), cols, n=5)
    prism([(x0 + .01, y0 + .02, 0), (x0 + .01, y1 - .02, 0), (x0 + .01, yr, h - .02)], (.012, 0, 0), 'cloth:' + C('accent.white'))
    prism([(x1 - .03, y0 + .03, 0), (x1 - .03, y1 - .03, 0), (x1 - .03, yr, h - .03)], (.01, 0, 0), 'paint:#4a3550')
    for sg in (-1, 1): prism([(x1 - .01, yr + sg * (y1 - y0) / 2 * .98, 0), (x1 - .01, yr + sg * .09, 0), (x1 - .01, yr + sg * .005, h - .01)], (.012, 0, 0), 'cloth:' + C('accent.white'))
    for xx in (x0 - .02, x1 + .02): limb((xx, yr, 0), (xx, yr, h + .1), .014, .014, 'wood:trim.wood', 5)
    prism([(x1 + .02, yr, h + .1), (x1 + .02, yr, h + .03), (x1 + .02, yr + .1, h + .065)], (.008, 0, 0), 'cloth:' + C('accent.poppy'))
    for xx in (x0 + .04, x1 - .04):
        for sg in (-1, 1): limb((xx, yr + sg * (y1 - y0) / 4, h / 2), (xx, yr + sg * ((y1 - y0) / 2 + .1), 0), .004, .004, 'cloth:#f4ead0', 4); cyl(xx, yr + sg * ((y1 - y0) / 2 + .1), 0, .012, .05, 'wood:trim.wood', n=5)

def barrow(x, y, rot=0):
    with at(x, y, 0, rot):
        limb((.2, -.02, .07), (.2, .02, .07), .07, .07, 'paint:#2c3340', 10)
        prism([(-.14, -.11, .14), (.14, -.09, .14), (.2, -.11, .28), (-.2, -.13, .28)], (0, .22, 0), 'paint:accent.poppy')
        for sy in (-1, 1): limb((.2, sy * .03, .07), (-.36, sy * .12, .22), .011, .011, 'wood:trim.woodLight', 5); limb((-.14, sy * .1, .14), (-.16, sy * .1, 0), .01, .01, IRON, 4)
        for i in range(6): ball(rnd(-.1, .1), rnd(-.06, .06), .28 + rnd(0, .03), rnd(.05, .07), 'soil:' + C(pick(['ground.soil', 'ground.soilLight'])), sz=.7, sub=1, jit=.15, smooth=False)

def dig(v):
    so, sl, sd = 'soil:#e6c58c', 'soil:ground.soil', 'soil:#5e3a22'
    P = (1.12, .5, 2.34, 1.4)                      # the pit's mouth
    ring(grow(P, .24), grow(P, .1), P, P, 0, .2, .11, so, sl)
    P2 = grow(P, -.2); ring(P, P, P2, P2, .11, .11, .02, sl, sd)
    box((P2[0] + P2[2]) / 2, (P2[1] + P2[3]) / 2, 0, P2[2] - P2[0], P2[3] - P2[1], .02, sd, 0)
    for i in range(46):                              # loose earth on the bank
        t = rnd(0, 4); k = int(t); f = t - k; g = grow(P, rnd(.04, .2)); pts = [(g[0], g[1]), (g[2], g[1]), (g[2], g[3]), (g[0], g[3])]
        a, b = pts[k], pts[(k + 1) % 4]; ball(a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, rnd(.06, .16), rnd(.03, .06), pick([so, sl]), sz=.6, sub=1, jit=.2, smooth=False)
    for i in range(3): box(P[0] + .02, P[1] + .2 + i * .3, .11, .03, .2, .1, 'wood:wall.woodPale', .004); box(P[0] + .3 + i * .32, P[1] + .02, .11, .22, .03, .1, 'wood:wall.woodPale', .004)   # shoring boards
    # finds on the pit floor
    cx, cy = (P[0] + P[2]) / 2, (P[1] + P[3]) / 2
    for i in range(9): a = i * .75; q = .012 + i * .0075; ball(cx - .22 + math.cos(a) * q, cy + .16 + math.sin(a) * q, .03, .02 + i * .0012, 'paint:#fff6e0', sub=1)
    box(cx + .2, cy + .12, .01, .14, .1, .07, 'wood:trim.wood', .008, 20); box(cx + .2, cy + .12, .07, .15, .11, .03, GOLD, .01, 20)
    cyl(cx + .02, cy - .16, .02, .04, .09, 'paint:#3fb6c9', .055, 8); cyl(cx + .02, cy - .16, .11, .03, .03, 'paint:#3fb6c9', .02, 8)
    mark('pit', cx, cy, .02)
    # ladder against the far wall
    lx = P[0] + .34
    for d in (-.06, .06): limb((lx + d, P2[1] + .3, .02), (lx + d, P[1] - .02, .46), .012, .012, 'wood:trim.woodLight', 5)
    for i in range(5): t = (i + .7) / 5.6; limb((lx - .06, P2[1] + .3 + (P[1] - .02 - P2[1] - .3) * t, .02 + .44 * t), (lx + .06, P2[1] + .3 + (P[1] - .02 - P2[1] - .3) * t, .02 + .44 * t), .009, .009, 'wood:trim.woodLight', 4)
    # hoist: a tripod with a pulley and a bucket
    ap = Vector((cx + .1, cy, 1.12))
    for fx, fy in ((P[0] - .08, P[1] - .06), (P[2] + .1, P[1] - .02), (cx + .14, P[3] + .12)): limb((fx, fy, .14), ap + (ap - Vector((fx, fy, .14))) * .07, .04, .03, 'wood:trim.wood', 7)
    for i in range(5): limb(ap + Vector((0, 0, -.08 + i * .028)), ap + Vector((0, 0, -.055 + i * .028)), .056, .056, 'cloth:#f4ead0', 8)     # rope lashing
    limb(ap - Vector((0, 0, .1)), ap - Vector((0, 0, .2)), .01, .01, IRON, 5); limb(ap + Vector((0, -.03, -.24)), ap + Vector((0, .03, -.24)), .06, .06, 'wood:wall.woodPale', 12)   # pulley
    bx, bz = ap.x - .045, .36; RP = 'cloth:#fff3d6'
    limb(ap + Vector((-.045, 0, -.24)), (bx, ap.y, bz + .26), .012, .012, RP, 5)
    cyl(bx, ap.y, bz, .085, .17, 'wood:wall.wood', .105, 10); cyl(bx, ap.y, bz + .04, .094, .024, IRON, n=10); cyl(bx, ap.y, bz + .12, .103, .024, IRON, n=10)
    for sx in (-1, 1): limb((bx + sx * .1, ap.y, bz + .16), (bx, ap.y, bz + .27), .008, .008, IRON, 4)
    ball(bx, ap.y, bz + .17, .085, sl, sz=.5, sub=1, jit=.15, smooth=False)
    limb(ap + Vector((.045, 0, -.24)), (P[2] + .26, cy + .3, .05), .012, .012, RP, 5); cyl(P[2] + .26, cy + .3, 0, .022, .1, 'wood:trim.wood', n=5)
    limb(ap, ap + Vector((0, 0, .36)), .016, .012, 'wood:trim.wood', 5); tri_pennant(ap.x, ap.y, ap.z + .35, 'accent.orange', L=.3, H=.2)      # the dig's survey pennant
    # the day's best find at the front edge: a big bone and a broken jar on a blue cloth
    box(1.38, 1.79, 0, .74, .3, .016, 'cloth:#2e9fe0', .006, 3)
    bn = 'paint:#fffaf0'; limb((1.14, 1.8, .075), (1.52, 1.78, .075), .04, .04, bn, 8)
    for ex, sg in ((1.14, -1), (1.52, 1)):
        for dy in (-.045, .045): ball(ex + sg * .012, 1.79 + dy, .078, .062, bn, sub=2)
    cyl(1.66, 1.76, .016, .045, .1, 'paint:roof.terracotta', .07, 9); cyl(1.66, 1.76, .1, .055, .02, 'paint:#5a2f22', n=9)
    prism([(1.6, 1.87, .018), (1.68, 1.89, .018), (1.64, 1.9, .06)], (0, .012, 0), 'paint:roof.terracotta')
    # a bright tarp with cleaned finds laid out on it
    box(2.68, .72, 0, .36, .5, .016, 'cloth:#f6e7b8', .006, 6)
    for k, (qx, qy) in enumerate(((2.62, .6), (2.74, .7), (2.64, .82), (2.76, .88))): cyl(qx, qy, .016, .035 + .006 * (k % 2), .06 + .02 * (k % 2), 'paint:' + ('#fff6e0', 'roof.terracotta' and C('roof.terracotta'))[k % 2], .025, 8)
    # camp
    tent(.14, .5, .8, 1.26, cols=('#17a2a2', '#f6e7b8'))
    crate(.3, 1.56, .2, 8); crate(.54, 1.6, .18, -6); crate(.32, 1.57, .16, -10, z=.2)
    cyl(.54, 1.6, .18, .035, .08, 'paint:roof.terracotta', .05, 8); cyl(.54, 1.6, .26, .028, .03, 'paint:roof.terracotta', .02, 8)
    shovel(.98, 1.74); shovel(2.44, .42, (-.05, .04)); barrow(2.66, 1.52, 100)
    with at(.8, 1.8, 0, 30):   # pickaxe lying against a crate
        limb((0, 0, .02), (.26, 0, .1), .011, .011, 'wood:trim.woodLight', 5); limb((.26, -.1, .09), (.26, .1, .11), .014, .006, IRON, 5); limb((.26, 0, .1), (.26, -.1, .09), .014, .006, IRON, 5)
    # rope barrier with striped posts round the front
    posts = [(.9, 1.92), (1.72, 1.93), (2.5, 1.93), (2.93, 1.9), (2.93, 1.1)]
    for px, py in posts:
        for i in range(4): cyl(px, py, i * .08, .036, .08, 'paint:' + C(('accent.poppy', 'accent.white')[i % 2]), n=8)
        ball(px, py, .33, .04, 'paint:accent.poppy', sub=1)
    for (ax, ay), (bx, by) in zip(posts, posts[1:]):
        if (ax, ay) == posts[0]: continue          # the way in, past the finds
        k = 6; pp = [Vector((ax + (bx - ax) * i / k, ay + (by - ay) * i / k, .27 - .2 * (i / k) * (1 - i / k))) for i in range(k + 1)]
        for i in range(k): limb(pp[i], pp[i + 1], .011, .011, 'cloth:#fff6e0', 5, False)
    rock(2.0, 1.8, .06); rock(2.3, 1.86, .05); rock(.9, .4, .06)
    tufts(26, .05, 1.36, 2.9, 1.9, avoid=[(.85, 1.2, 2.62, 1.95), (.15, 1.4, .7, 1.75), (2.4, 1.3, 2.9, 1.75)]); tufts(10, .9, .1, 2.9, .28); tufts(6, 2.62, .3, 2.92, 1.0)

# ---------------------------------------------------------------------------------------------------------------- puzzle
def jig(s, knobs=(1, 1, -1, -1), n=9):
    "Outline of a jigsaw piece of side s centred on the origin, as 2D points. knobs: top, right, bottom, left (+1 out, -1 in, 0 flat)."
    rr, d = .15 * s, .17 * s; pts = []
    cs = [(-s / 2, s / 2), (s / 2, s / 2), (s / 2, -s / 2), (-s / 2, -s / 2)]; al = [(1, 0), (0, -1), (-1, 0), (0, 1)]; nr = [(0, 1), (1, 0), (0, -1), (-1, 0)]
    for k in range(4):
        (px, py), (ax, ay), (nx, ny), sg = cs[k], al[k], nr[k], knobs[k]; pts.append((px, py))
        if not sg: continue
        for i in range(n):
            th = math.radians(140 - 280 * i / (n - 1)); a = s / 2 - rr * math.sin(th); q = sg * (d + rr * math.cos(th))
            pts.append((px + ax * a + nx * q, py + ay * a + ny * q))
    return pts

def jig_sign(s=.42, mat='wood:wall.woodPale', edge='wood:trim.wood', th=.035, knobs=(1, 1, -1, -1)):
    "A puzzle piece standing in the local xz plane, facing +y, centred on the origin."
    p = jig(s, knobs); prism([(x * 1.0, 0, z) for x, z in p], (0, th, 0), edge); q = jig(s * .84, knobs)
    prism([(x, th, z) for x, z in q], (0, .014, 0), mat)

def jig_flat(x, y, s, col, rot=0, knobs=(1, 1, -1, -1), th=.045):
    with at(x, y, 0, rot): prism([(px, py, 0) for px, py in jig(s, knobs)], (0, 0, th), 'paint:' + C(col, 'accent'))

PATCH = ['accent.sky', 'accent.sun', '#fff6dc']       # three colours in diagonal bands; the sign and the toys carry the rainbow

def patch_slope(A, B, B2, A2, nu=5, nv=4, th=.03, start=0):
    "A roof slope (eave A-B, ridge A2-B2) sewn from square patches of different colours on a cream ground."
    A, B, B2, A2 = (Vector(p) for p in (A, B, B2, A2)); slab([A, B, B2, A2], -.04, 'cloth:#f4ead0')
    def Q(u, v): return A.lerp(B, u).lerp(A2.lerp(B2, u), v)
    for i in range(nu):
        for j in range(nv):
            g = .014; u0, u1, v0, v1 = i / nu + g / 2, (i + 1) / nu - g / 2, j / nv + g / 2, (j + 1) / nv - g / 2
            slab([Q(u0, v0), Q(u1, v0), Q(u1, v1), Q(u0, v1)], th, 'cloth:' + C(PATCH[(start + i + j) % len(PATCH)], 'accent'))

def puzzle(v):
    b = walls(.36, .34, 1.54, 1.3, .68, 'plaster:wall.mint', trim='paint:trim.white', base='stonewall:wall.stoneWarm', base_h=.1)
    # patchwork roof: ridge along x, the sunny slope to the front
    rise, ov, oe = .66, .14, .12; yr = b.cy; k = rise / (b.d / 2); ze = b.z1 - k * ov; zr = b.z1 + rise
    patch_slope((b.x0 - oe, b.y1 + ov, ze), (b.x1 + oe, b.y1 + ov, ze), (b.x1 + oe, yr, zr), (b.x0 - oe, yr, zr), 6, 4)
    patch_slope((b.x0 - oe, b.y0 - ov, ze), (b.x1 + oe, b.y0 - ov, ze), (b.x1 + oe, yr, zr), (b.x0 - oe, yr, zr), 6, 4, start=1)
    prism([(b.x0, b.y0, b.z1 - .02), (b.x0, b.y1, b.z1 - .02), (b.x0, b.y1, b.z1), (b.x0, yr, zr - .02), (b.x0, b.y0, b.z1)], (b.w, 0, 0), 'plaster:wall.mint')
    limb((b.x0 - oe - .02, yr, zr + .02), (b.x1 + oe + .02, yr, zr + .02), .035, .035, 'cloth:' + C('accent.violet'), 8)
    for xe, so in ((b.x1 + oe, -1), (b.x0 - oe, 1)):
        for sg in (-1, 1): prism([(xe, yr + sg * (b.d / 2 + ov), ze + .01), (xe, yr, zr + .01), (xe, yr, zr - .07), (xe, yr + sg * (b.d / 2 + ov), ze - .06)], (so * .03, 0, 0), 'paint:trim.white')
    for xe in (b.x0 - oe - .02, b.x1 + oe + .02): ball(xe, yr, zr + .02, .055, 'paint:accent.sun', sub=2)
    chimney(.74, .58, 1.0, zr + .1, w=.18, mat='brick:wall.brickRose', cap='paint:trim.white')
    # door, windows, sign
    with on(b, 'L', .36, 0):
        box(0, .09, 0, .44, .18, .045, STONE, .01)
        box(0, .016, .045, .28, .024, .36, 'board:door.purple', .004); limb((0, 0, .405), (0, .028, .405), .14, .14, 'board:door.purple', 16); limb((0, 0, .405), (0, .016, .405), .18, .18, 'paint:trim.white', 16)
        for sx in (-1, 1): box(sx * .16, .012, .045, .04, .03, .36, 'paint:trim.white', .006)
        ball(.08, .05, .26, .02, GOLD, sub=1)
        with at(0, .03, .42): icon('star', .11)
        mark('door', 0, .34, 0)
    window(b, 'L', .88, .26, w=.3, h=.28, frame='paint:accent.poppy', sill='paint:accent.sun', bars=(1, 1), flowerbox=['accent.sun', 'accent.pink', 'accent.sky'])
    window(b, 'R', .3, .26, w=.22, h=.28, frame='paint:accent.sky', sill='paint:accent.sun', bars=(1, 1), lit=True); window(b, 'R', .68, .26, w=.22, h=.28, frame='paint:accent.sun', sill='paint:accent.sky', bars=(1, 1))
    with on(b, 'R', b.d / 2, .92): round_window(.1, 'paint:accent.pink')
    with at(b.x0 + .9, b.y1 + ov + .02, 1.1):      # the big puzzle piece on a round cream plate with a dark rim
        limb((0, -.02, 0), (0, 0, 0), .45, .45, 'wood:trim.wood', 28); limb((0, 0, 0), (0, .014, 0), .41, .41, 'paint:#fff6dc', 28)
        with at(0, .014, 0): jig_sign(.5, mat='paint:accent.orange', edge='wood:trim.wood')
        mark('sign', 0, .06, 0)
    for sx in (-1, 1): limb((b.x0 + .9 + sx * .16, b.y1 + ov + .0, .6), (b.x0 + .9 + sx * .16, b.y1 + ov + .0, .8), .02, .02, 'wood:trim.wood', 5)
    # bunting to two striped poles at the front corners
    poles = [(.14, 1.86), (1.86, 1.86)]
    for px, py in poles:
        for i in range(6): cyl(px, py, i * .11, .038, .11, 'paint:' + C(('accent.poppy', 'accent.white')[i % 2]), n=8)
        ball(px, py, .69, .055, 'paint:accent.sun', sub=2)
    bunting((b.x0 - oe, b.y1 + ov, ze + .02), (poles[0][0], poles[0][1], .64), 4, sag=.05); bunting((b.x1 + oe, b.y1 + ov, ze + .02), (poles[1][0], poles[1][1], .64), 4, sag=.05)
    # toys in the yard
    jig_flat(1.24, 1.68, .24, 'accent.sky', 14, (1, 1, 0, -1)); jig_flat(1.52, 1.61, .24, 'accent.pink', 14, (0, -1, 1, -1)); jig_flat(.6, 1.82, .22, 'accent.sun', -20, (1, -1, 1, 1))
    for i, (px, py, pz, col, rt) in enumerate(((1.76, 1.2, 0, 'accent.poppy', 10), (1.78, 1.0, 0, 'accent.sky', -8), (1.77, 1.1, .15, 'accent.sun', 30), (1.76, .72, 0, 'accent.lime', 20))): box(px, py, pz, .15, .15, .15, 'paint:' + C(col), .015, rt)
    bush(.22, 1.56, .13, flowers='accent.pink'); bush(1.76, 1.6, .11, flowers='accent.sun'); pot(1.08, 1.44, .055, flowers='accent.poppy'); bush(.2, 1.0, .11)
    tufts(30, .05, 1.45, 1.9, 1.92, avoid=[(.45, 1.3, 1.0, 1.7), (1.05, 1.5, 1.7, 1.82), (.45, 1.68, .76, 1.95)], flowers=.35); tufts(8, 1.66, .3, 1.9, .6); tufts(6, .04, .3, .3, .9)

run(market=(2, 2, 1, market), dig=(3, 2, 1, dig), puzzle=(2, 2, 1, puzzle))
