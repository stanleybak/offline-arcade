# SPRITES: flowers:3 bench:2 lamp:1 fountain:1 pond:1 signpost:1
# Town decorations: flower beds, benches, the street lamp (1x1), the stone fountain and the pond (2x2), and the
# for-sale signpost for land the player can buy. Parts come from kit.py and decor_lib.py.
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from decor_lib import *
from decor_lib import _frame, _arc

def watering_can(x, y, rot=0, col='#3aa7b8'):
    m = 'metal:' + col
    with at(x, y, 0, rot):
        cyl(0, 0, 0, .055, .1, m, .05, 10); cyl(0, 0, .1, .052, .008, 'metal:' + shade(col, -.3), n=10)
        limb((.04, 0, .03), (.14, 0, .11), .014, .01, m, 6); cyl(.145, 0, .1, .012, .02, m, .024, 7)
        for a, b in (((-.05, 0, .09), (-.1, 0, .07)), ((-.1, 0, .07), (-.1, 0, .03)), ((-.1, 0, .03), (-.05, 0, .02))): limb(a, b, .007, .007, m, 5)

def flowers(v):
    if v == 0:      # round bed ringed with stones: tulips outside, pink roses inside, tall violet spikes in the middle
        lathe(.5, .5, [(.4, 0), (.38, .05), (.2, .1)], 'soil:ground.soil', 18)
        for i in range(17):
            a = i * 6.283 / 17; ball(.5 + math.cos(a) * .4, .5 + math.sin(a) * .4, .02, rnd(.04, .052), 'stone:#c2b9a9', sz=.75, sub=1, jit=.14, smooth=False)
        for i in range(14):
            a = i * 6.283 / 14 + .2; bloom(.5 + math.cos(a) * .3, .5 + math.sin(a) * .3, rnd(.17, .22), 'accent.poppy' if i % 2 else 'accent.sun', 'tulip', z=.05, s=1.25)
        for i in range(8):
            a = i * 6.283 / 8; bloom(.5 + math.cos(a) * .17, .5 + math.sin(a) * .17, rnd(.25, .3), 'accent.pink', 'rose', z=.08, s=1.25)
        for p in ((.5, .5), (.45, .55), (.56, .46), (.53, .56)): bloom(p[0], p[1], rnd(.38, .46), 'accent.violet', 'spike', z=.1, s=1.35)
        tufts(8, .04, .04, .96, .96, avoid=[(.08, .08, .92, .92)])
    elif v == 1:    # raised timber planter: white daisies, orange poppies, blue spikes; a watering can left beside it
        x0, y0, x1, y1, h = .13, .2, .87, .68, .17; m = 'wood:wall.wood'
        for yy in (y0, y1):
            for k in range(2): box((x0 + x1) / 2, yy, .01 + k * .08, x1 - x0, .035, .075, m, .008)
        for xx in (x0, x1):
            for k in range(2): box(xx, (y0 + y1) / 2, .01 + k * .08, .035, y1 - y0, .075, m, .008)
        for xx in (x0, x1):
            for yy in (y0, y1): box(xx, yy, 0, .06, .06, h + .03, 'wood:trim.woodLight', .01)
        box((x0 + x1) / 2, (y0 + y1) / 2, .1, x1 - x0 - .04, y1 - y0 - .04, .05, 'soil:ground.soilDark', .0)
        kinds = [('accent.white', 'daisy'), ('accent.orange', 'poppy'), ('accent.sky', 'spike')]
        for j in range(3):
            for i in range(6):
                c, k = kinds[(i + j) % 3]; bloom(x0 + .07 + (x1 - x0 - .14) * i / 5 + rnd(-.01, .01), y0 + .08 + (y1 - y0 - .16) * j / 2, rnd(.14, .2) + (.05 if k == 'spike' else 0), c, k, z=.15)
        for i in range(5): ball(x0 + .1 + i * .14, y1 + .02, .15, .04, 'leaf:leaf.mid', sz=.7, sub=1, jit=.15)    # greenery spilling over the lit side
        watering_can(.36, .86, 20); tufts(8, .5, .76, .95, .96); tufts(4, .05, .76, .2, .96)
    else:           # wildflower corner in three drifts (red poppies, white daisies, blue cornflowers) under a clump of stout sunflowers
        tufts(30, .08, .08, .92, .92, flowers=0, s=1.25)
        for (x, y), hh in (((.3, .3), .6), ((.44, .2), .72), ((.52, .36), .5)): sunflower(x, y, hh)
        def drift(cx, cy, rx, ry, n, col, kind, hmin, hmax, s=1.1):
            spots = []
            for i in range(200):
                a = rnd(0, 6.28); q = math.sqrt(rnd()); x, y = cx + math.cos(a) * q * rx, cy + math.sin(a) * q * ry
                if all(math.hypot(x - a_, y - b_) > .075 for a_, b_ in spots): spots.append((x, y))
                if len(spots) >= n: break
            for x, y in spots: bloom(x, y, rnd(hmin, hmax), col, kind, s=s)
        drift(.3, .72, .2, .16, 11, 'accent.poppy', 'poppy', .13, .2, 1.15); drift(.72, .7, .17, .19, 11, 'accent.white', 'daisy', .12, .19, 1.15); drift(.76, .3, .15, .17, 9, '#4f7fe8', 'spike', .2, .28, 1.05)
        crag(.52, .56, .06, '#b3aa9b', crack=False, strata=False, moss=.4)

def sunflower(x, y, h):
    "A stout sunflower: thick stem, broad leaves, a big head turned to the camera."
    dx, dy = rnd(.0, .04), rnd(.0, .04); t = stalk(x, y, h, dx, dy, .024, .017, 'leaf:#4f9a3a', 3, 6)
    for i, f in enumerate((.25, .42, .6, .76)):
        a = i * 2.4 + rnd(0, .6); r = .085 - i * .012
        with at(x + dx * f * f, y + dy * f * f, h * f, math.degrees(a)): ball(r * .95, 0, .012, r, 'leaf:' + C(pick(['leaf.mid', '#5cae3c', 'leaf.dark'])), sx=1.0, sy=.6, sz=.22, sub=2, jit=.06)
    d = Vector((.5, .5, .62)).normalized(); d, u, v = _frame(d); c = t + d * .02
    for i in range(13): a = i * 6.283 / 13; q = c + (u * math.cos(a) + v * math.sin(a)) * .078; ball(q.x, q.y, q.z, .036, 'flower:accent.sun', sub=1)
    for i in range(8): a = i * 6.283 / 8 + .3; q = c + (u * math.cos(a) + v * math.sin(a)) * .06 + d * .012; ball(q.x, q.y, q.z, .03, 'flower:#ffb52e', sub=1)
    q = c + d * .012; ball(q.x, q.y, q.z, .052, 'flower:#6b3f1f', sub=2); q = c + d * .04; ball(q.x, q.y, q.z, .028, 'flower:#8a5a2c', sub=1)

def bench_(v):
    if v == 0:      # the plain wooden bench on warm flagstones, a basket of apples set down by its leg
        flagstones(.12, .26, .88, .64)
        with at(.5, .4, .02, 0, 1.18): bench(0, 0, 0, w=.56, col='wall.wood')
        with at(0, 0, .022): basket(.79, .55, .06)
        ltufts(5, .14, .66, .86, .7, flowers=.3); ltufts(2, .9, .3, .93, .6); ltufts(2, .14, .2, .8, .235)
        return {'seat': (.5, .48, .28)}
    for px in (.15, .85): potted(px, .42, .095, 'door.blue', ('accent.sun', '#fff3b8', 'accent.white'), square=True, heads=6)   # a teal bench between two blue tubs, on darker paving
    flagstones(.27, .28, .73, .64, cols=('#c9baa1', '#bfae93', '#d2c4aa'), edge='#9c8c72')
    with at(.5, .4, .02, 0, 1.1): bench(0, 0, 0, w=.44, col='wall.boardTeal')
    ltufts(5, .1, .66, .9, .7, flowers=.3); ltufts(2, .3, .2, .7, .25)
    return {'seat': (.5, .48, .27)}

def street_lamp(v):   # iron lamp on a stone foot, a glowing four-sided lantern, a flower basket hanging from a scrolled arm
    iron = 'metal:trim.iron'; x = y = .5; h = 1.06; canopy_shadow(x, y, .2, .11, z=.12, dx=.05)
    box(x, y, 0, .2, .2, .05, 'stone:trim.stone', .012); box(x, y, .05, .14, .14, .04, 'stone:#cfc8b8', .01)
    cyl(x, y, .09, .05, .07, iron, .03, 8); cyl(x, y, .16, .036, .025, iron, n=8); cyl(x, y, .185, .022, h - .46, iron, .017, 8); cyl(x, y, h - .3, .03, .02, iron, n=8)
    cyl(x, y, h - .28, .016, .06, iron, n=7); cyl(x, y, h - .22, .04, .025, iron, .065, 4, False)
    cyl(x, y, h - .195, .06, .15, 'glasslit:x', .085, 4, False); cyl(x, y, h - .045, .12, .065, iron, .018, 4, False); ball(x, y, h + .03, .02, 'paint:trim.gold', sub=1)
    for a in range(4):
        ang = math.radians(45 + a * 90); limb((x + math.cos(ang) * .06, y + math.sin(ang) * .06, h - .195), (x + math.cos(ang) * .085, y + math.sin(ang) * .085, h - .045), .007, .007, iron, 4)
    mark('light', x, y, h - .12)
    # arm and basket, hanging towards screen-left
    d = Vector((-.7071, .7071, 0)); p0 = Vector((x, y, h - .36)); pts = [p0, p0 + d * .1 + Vector((0, 0, .05)), p0 + d * .2 + Vector((0, 0, .02))]
    for a, b in zip(pts, pts[1:]): limb(a, b, .009, .008, iron, 5)
    limb(p0 + Vector((0, 0, -.1)), p0 + d * .1 + Vector((0, 0, .05)), .007, .007, iron, 5)
    q = pts[-1]; bz = q.z - .17
    for a in range(3): ang = a * 2.094; limb(q, (q.x + math.cos(ang) * .06, q.y + math.sin(ang) * .06, bz + .05), .004, .004, iron, 3)
    lathe(q.x, q.y, [(.03, bz - .03), (.07, bz + .01), (.075, bz + .05)], 'straw:#a8743f', 10)
    s = foliage([(q.x, q.y, bz + .07, .075)], clump=.04, density=1.4); _f = __import__('kit')._fruit; _f(s, 8, .028, 'flower:' + C('accent.poppy'), .05, False); _f(s, 5, .026, 'flower:' + C('accent.sun'), .05, False)
    for a in range(5): ang = a * 1.2566; stalk(q.x + math.cos(ang) * .06, q.y + math.sin(ang) * .06, -.1, math.cos(ang) * .03, math.sin(ang) * .03, .012, .004, 'leaf:leaf.mid', 2, 4, bz + .06)
    skirt(x, y, .14, 5, .2, 5.4, flowers=.35)

def falls(cx, cy, r0, z0, r1, z1, n, wd=.014, ph=0.0, sheath=None):
    """Streams of water arcing from a bowl's lip (radius r0, height z0) to the water below (r1, z1): a see-through sheath that
    thins as it falls, a fine white core, and a ring of foam where each lands."""
    for i in range(n):
        a = ph + i * 6.283 / n; pts = []
        for k in range(8):
            t = k / 7; rr = r0 + (r1 - r0) * (1 - (1 - t) ** 1.6); pts.append(Vector((cx + math.cos(a) * rr, cy + math.sin(a) * rr, z0 - (z0 - z1) * t * t)))
        for k in range(7):
            w0, w1 = wd * (1.25 - .75 * k / 7), wd * (1.25 - .75 * (k + 1) / 7)
            limb(pts[k], pts[k + 1], w0, w1, sheath, 6); limb(pts[k], pts[k + 1], w0 * .3, w1 * .3, 'emit:#ffffff', 4)
        e = pts[-1]
        for k in range(7): b = k * .9 + rnd(0, .4); ball(e.x + math.cos(b) * wd * 1.9, e.y + math.sin(b) * wd * 1.9, z1 + .006, wd * rnd(.7, 1.0), 'paint:ground.foam', sz=.6, sub=1)
        ball(e.x, e.y, z1 + .008, wd * 1.1, 'paint:#ffffff', sz=.7, sub=1); _arc(e.x, e.y, z1 + .004, wd * 3.6, 0, 6.2, wd * .7, 'paint:#dff7ff', .003, 12)

def basin_water(x, y, z, r, bands, ripples=()):
    "Still water with depth: flat rings from the rim inwards, each (share of r, colour); pale ripple rings (share of r)."
    for k, (f, c) in enumerate(bands): cyl(x, y, z + k * .0025, r * f, .003, 'fruit:' + C(c), n=28)
    zt = z + len(bands) * .0025 + .002
    for q in ripples:
        for a0, a1 in ((.5, 2.0), (3.4, 4.7)): _arc(x, y, zt, r * q, a0 + q * 3, a1 + q * 3, .012, 'paint:#dff7ff', .003, 10)

def fountain(v):      # round stone fountain: a wide basin of cut blocks, two bowls on a turned pedestal, water arcing from bowl to bowl
    cx = cy = 1.0; st = 'stone:#d6cfbf'; st2 = 'stone:#e6e0d2'; st3 = 'stone:#bfb7a6'; w1, w2, w3 = C('ground.water1'), C('ground.water2'), C('ground.water3')
    jet = glassy('jetwater', '#cdeffb', .42, .5)
    for i in range(20):                                                                   # paved walk round the basin
        a = i * 6.283 / 20
        with at(cx + math.cos(a) * .86, cy + math.sin(a) * .86, 0, math.degrees(a) + 90): box(0, 0, 0, .25, .15, .02 * rnd(.8, 1.2), 'stone:' + C(pick(['ground.pavement', 'ground.pavementEdge', '#ded0b6'])), .01)
    for c in range(2):                                                                    # basin wall
        n = 14
        for i in range(n):
            a = (i + (c % 2) * .5) * 6.283 / n
            with at(cx + math.cos(a) * .66, cy + math.sin(a) * .66, c * .085, math.degrees(a) + 90): box(0, 0, 0, .29, .11, .08, st if (i + c) % 3 else st3, .016)
    lathe(cx, cy, [(.74, .17), (.745, .2), (.72, .215), (.6, .215), (.585, .2), (.6, .17)], st2, 28, closed=True)
    cyl(cx, cy, 0, .62, .13, 'paint:' + w3, n=28)                                         # shallow and pale at the rim, deep at the pedestal
    basin_water(cx, cy, .132, .615, ((1, mix(w1, '#ffffff', .3)), (.955, w1), (.88, mix(w1, w2, .55)), (.8, w2), (.7, mix(w2, w3, .5)), (.6, w3)), ripples=(.9, .68))
    lathe(cx, cy, [(.22, .1), (.22, .19), (.16, .22), (.12, .26), (.085, .36), (.1, .46), (.13, .5)], st, 14)
    lathe(cx, cy, [(.1, .5), (.24, .53), (.34, .6), (.36, .65), (.335, .66), (.31, .62), (.08, .6)], st2, 22, closed=True)
    cyl(cx, cy, .56, .31, .07, 'paint:' + w3, n=22); basin_water(cx, cy, .632, .312, ((1, mix(w1, '#ffffff', .3)), (.9, w1), (.76, mix(w1, w2, .6)), (.6, w2)))
    lathe(cx, cy, [(.085, .6), (.06, .66), (.05, .76), (.07, .8)], st, 12)
    lathe(cx, cy, [(.06, .8), (.13, .82), (.185, .87), (.195, .905), (.175, .91), (.16, .885), (.05, .87)], st2, 18, closed=True)
    cyl(cx, cy, .84, .165, .05, 'paint:' + w2, n=18); basin_water(cx, cy, .893, .166, ((1, mix(w1, '#ffffff', .3)), (.82, w1), (.55, mix(w1, w2, .6))))
    falls(cx, cy, .19, .905, .27, .65, 6, .011, .3, jet); falls(cx, cy, .355, .66, .47, .155, 8, .015, .1, jet)
    lathe(cx, cy, [(.045, .87), (.03, .93), (.03, .96), (.05, .975), (.03, .99)], st, 10); ball(cx, cy, 1.03, .05, 'paint:trim.gold', sub=2); mark('jet', cx, cy, 1.09)   # a plain gold ball finial
    for a in (-135, -45, 45, 135):                                                        # four little spouts on the pedestal
        ang = math.radians(a); limb((cx + math.cos(ang) * .1, cy + math.sin(ang) * .1, .43), (cx + math.cos(ang) * .17, cy + math.sin(ang) * .17, .44), .022, .016, 'paint:trim.gold', 6)
    for px, py, c in ((.17, .17, 'accent.poppy'), (1.83, 1.83, 'accent.poppy'), (.17, 1.83, 'accent.sun'), (1.83, .17, 'accent.sun')): potted(px, py, .085, flowers=(c, 'accent.white')); skirt(px, py, .1, 3, .3, 5.6, flowers=.3)
    return {'basin': (cx, cy, .15)}

def lily(x, y, r=.08, flower_=None, rot=0):
    with at(x, y, .043, rot):
        n = 10; pts = [(0, 0, 0)] + [(math.cos(.35 + i * (6.283 - .7) / n) * r, math.sin(.35 + i * (6.283 - .7) / n) * r, 0) for i in range(n + 1)]
        prism(pts, (0, 0, .006), 'leaf:' + C(pick(['#58b24a', '#6cc552', '#4aa348'])))
        if flower_:
            for i in range(6): a = i * 1.047; ball(math.cos(a) * .028, math.sin(a) * .028, .022, .024, 'flower:' + C(flower_), sz=.8, sub=1)
            ball(0, 0, .035, .022, 'flower:' + C('accent.sun'), sub=1)

def pond(v):          # a still pond with a sandy bank, rim stones, lily pads, bulrushes at the back and irises at the front (no ducks)
    cx = cy = 1.0; ph = 1.3
    blob(cx, cy, 0, .86, 'soil:ground.bank', .02, .07, 30, ph=ph); blob(cx, cy, .0, .77, 'soil:' + shade(C('ground.bank'), -.18), .024, .07, 30, ph=ph)
    pool(cx, cy, .022, .74, wob=.07, ph=ph, ripples=((-.3, .3, .2), (.35, -.25, .15), (.15, .4, .1)), rcol='#b9e9f8')
    def edge(a, k=1.0): q = .78 * k * (1 + .07 * math.sin(2 * a + ph) + .042 * math.sin(3 * a + ph * 2.3)); return cx + math.cos(a) * q, cy + math.sin(a) * q
    a = 0.0
    while a < 6.2:                                                                        # rim stones, with gaps
        r = rnd(.05, .1); x, y = edge(a, 1.02)
        if not (2.0 < a < 2.5 or 5.0 < a < 5.3): crag(x, y, r, pick(['#b3aa9b', '#c2b9a9', '#a59d90']), sz=rnd(.6, .8), moss=.5 if rnd() < .3 else 0, crack=False, strata=False, rot=rnd(0, 360))
        a += r * 2.6 + rnd(.02, .12)
    for i in range(34):                                                                   # a low, leafy reed bed spread along the far (north) bank
        ang = 3.2 + i * .047 + rnd(-.03, .03); x, y = edge(ang, rnd(.84, 1.04))
        rush(x, y, rnd(.14, .27), rnd(-.1, .1), rnd(-.1, .1), .026, pick(['#5d9a3a', '#6fb04a', '#8cc955', '#a9d45f', '#7fbf4a']))
        if i % 5 == 2: cattail(x + rnd(-.03, .03), y + rnd(-.03, .03), rnd(.2, .31), rnd(-.09, .09), rnd(-.09, .09), 1.05)
    for i in range(12):                                                                   # a smaller stand on the east side
        ang = 5.48 + i * .06; x, y = edge(ang, rnd(.86, 1.0)); rush(x, y, rnd(.12, .22), rnd(-.06, .1), rnd(-.1, .06), .024, pick(['#6fb04a', '#8cc955', '#a9d45f']))
        if i % 5 == 1: cattail(x, y, rnd(.2, .27), .05, -.05, 1.0)
    for i in range(7):                                                                    # irises in the front gap
        ang = 2.02 + i * .075; x, y = edge(ang, rnd(.98, 1.08)); bloom(x, y, rnd(.16, .24), pick(['accent.violet', 'accent.violet', 'accent.sun']), 'spike', s=.85)
    for x, y, r, f in ((1.34, .68, .085, 'accent.pink'), (1.45, .84, .07, None), (1.22, .56, .06, None), (.64, 1.26, .09, '#fffdf5'), (.8, 1.42, .07, None), (.56, 1.08, .06, None), (1.38, 1.3, .08, 'accent.pink'), (1.26, 1.44, .055, None), (.62, .7, .06, None)):
        lily(x, y, r, f, rnd(0, 360))
    for i, p in enumerate(((.74, .94), (1.02, .66), (1.22, 1.0), (.98, 1.3))): mark('water%d' % i, p[0], p[1], .03)
    for a in (.4, 1.2, 2.8, 4.3, 5.1): x, y = edge(a, 1.13); ltufts(2, x - .04, y - .04, x + .04, y + .04, flowers=.4)
    return {'centre': (cx, cy, .03)}

def signpost(v):      # for-sale post, a little taller than a door: a stout post with a red cap, an arm, and a cream board with a little house on it
    w = 'wood:trim.woodLight'; d = 'wood:trim.wood'; X, Y, S = .36, .5, .62; canopy_shadow(X + .1, Y, .2, .11, z=.12, dx=.05)
    with at(X - .3 * S, Y - .5 * S, 0, 0, S):
        y = .5
        box(.3, y, 0, .1, .1, 1.0, w, .012); box(.3, y, 1.0, .14, .14, .035, 'paint:door.red', .01); cyl(.3, y, 1.035, .07, .08, 'paint:door.red', 0, 4, False)
        box(.54, y, .87, .66, .07, .07, w, .01); limb((.3, y, .66), (.46, y, .86), .022, .022, d, 5)
        bx0, bx1, bz0, bz1 = .43, .87, .44, .8
        box((bx0 + bx1) / 2, y, bz0, bx1 - bx0, .04, bz1 - bz0, d, .008)
        for sg in (-1, 1): box((bx0 + bx1) / 2, y + sg * .014, bz0 + .035, bx1 - bx0 - .07, .03, bz1 - bz0 - .07, 'paint:trim.cream', .004)
        for xx in (bx0 + .07, bx1 - .07): limb((xx, y, bz1), (xx, y, .87), .011, .011, 'metal:trim.iron', 4)
        mx, yy, z0 = (bx0 + bx1) / 2, y + .03, bz0 + .075                                    # the emblem: a little house for sale (red roof, blue wall, gold door)
        box(mx, yy, z0, .19, .012, .1, 'paint:door.blue', .0); prism([(mx - .135, yy - .006, z0 + .1), (mx + .135, yy - .006, z0 + .1), (mx, yy - .006, z0 + .215)], (0, .014, 0), 'paint:door.red')
        box(mx, yy + .004, z0, .055, .012, .065, 'paint:trim.gold', .0)
        mark('board', mx, y + .03, (bz0 + bz1) / 2)
    for i in range(5): a = i * 1.2566; ball(X + math.cos(a) * .055, Y + math.sin(a) * .055, .012, rnd(.028, .04), 'stone:#b3aa9b', sz=.7, sub=1, jit=.15, smooth=False)
    bloom(X - .08, Y + .13, .13, 'accent.sun', 'daisy', centre='accent.orange', s=.8); bloom(X + .08, Y + .14, .11, 'accent.white', 'daisy', s=.8); bloom(X - .13, Y + .04, .09, 'accent.poppy', 'poppy', s=.7)
    skirt(X, Y, .09, 4, .4, 5.2)
    return {'post': (X, Y, 0)}

run_decor(flowers=(1, 1, 3, flowers), bench=(1, 1, 2, bench_), lamp=(1, 1, 1, street_lamp), fountain=(2, 2, 1, fountain), pond=(2, 2, 1, pond), signpost=(1, 1, 1, signpost))
