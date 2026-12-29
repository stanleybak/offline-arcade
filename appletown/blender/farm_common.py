# farm_common.py : parts shared by the farm sprites (farm_field.py, farm_shops.py, farm_works.py, farm_yards.py).
# Not a sprite script itself (no SPRITES header). Everything is in game coordinates and built from kit.py solids.
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import kit as _kit
from kit import *

def frustum(cx, cy, z0, z1, r0, r1, n, mat, smooth=False):
    "An n-sided tapered tower piece whose faces look along 0, 360/n ... degrees (so n=8 has faces towards +x and +y)."
    vs = []
    for z, r in ((z0, r0), (z1, r1)):
        for k in range(n): a = (k - .5) * 2 * math.pi / n; vs.append((cx + math.cos(a) * r, cy + math.sin(a) * r, z))
    fs = [list(range(n)), list(range(n, 2 * n))] + [[k, (k + 1) % n, n + (k + 1) % n, n + k] for k in range(n)]
    mesh(vs, fs, mat, smooth)

def ring_pt(cx, cy, r, k, n, z): a = (k - .5) * 2 * math.pi / n; return (cx + math.cos(a) * r, cy + math.sin(a) * r, z)

def patch(x, y, r, col='ground.dirt', h=.012, kind='soil'):
    "A flat irregular patch on the ground (trodden earth, straw, lighter grass). Each call is a little higher than the last, so overlapping patches never share a surface."
    _PATCH[0] += 1; cyl(x, y, 0, r * rnd(.92, 1.05), h + (_PATCH[0] % 40) * .0012, kind + ':' + C(col), r * .9, RNG.randint(8, 11), False)

_PATCH = [0]
def ground_blob(x0, y0, x1, y1, col='ground.sand', h=.01, kind='soil', n=28, wob=.05):
    "One flat piece of ground with a soft wobbly outline filling the rectangle (a rounded rectangle, not a circle)."
    cx, cy, a, b = (x0 + x1) / 2, (y0 + y1) / 2, (x1 - x0) / 2, (y1 - y0) / 2; poly = []
    for i in range(n):
        t = i * 2 * math.pi / n; c, s_ = math.cos(t), math.sin(t); k = 1 - rnd(0, wob)
        poly.append((cx + a * k * math.copysign(abs(c) ** .45, c), cy + b * k * math.copysign(abs(s_) ** .45, s_), 0))
    prism(poly, (0, 0, h), kind + ':' + C(col))

STRAW = ('roof.straw', '#f0d27a', '#e8c866', '#f4dc8c')      # straw and hay tones: yellow, never orange

def pad_frame(x, y, z=0):
    "An invisible point that widens the render frame to (x, y, z), so a soft shadow edge is not cut off by the picture's edge."
    _kit._raw([(x, y, z)] * 3, [(0, 1, 2)], 'paint:#7dc845')

def dome(x, y, z, rx, ry, h, mat, jit=0, n=12, rings=4, smooth=True):
    "A flat-bottomed mound standing on z (heaps, cushions, loaves)."
    vs, fs = [], []
    for j in range(rings):
        t = j / rings; c, s_ = math.cos(t * math.pi / 2), math.sin(t * math.pi / 2)
        for k in range(n):
            a = k * 2 * math.pi / n; q = 1 + (rnd(-jit, jit) if j else 0); vs.append((x + math.cos(a) * rx * c * q, y + math.sin(a) * ry * c * q, z + h * s_ * q))
    vs.append((x, y, z + h)); top = len(vs) - 1
    for j in range(rings - 1):
        for k in range(n): fs.append((j * n + k, j * n + (k + 1) % n, (j + 1) * n + (k + 1) % n, (j + 1) * n + k))
    for k in range(n): fs.append(((rings - 1) * n + k, (rings - 1) * n + (k + 1) % n, top))
    fs.append(tuple(range(n))[::-1]); mesh(vs, fs, mat, smooth)

def strands(n, x, y, z, rx, ry, h, L=.1, r=.006, cols=STRAW):
    "n straws lying over a mound of half-widths rx, ry and height h standing on z: the strand texture of hay."
    for i in range(n):
        a = rnd(0, 6.283); t = rnd(.0, 1) ** .6; px, py = x + math.cos(a) * rx * t, y + math.sin(a) * ry * t; pz = z + h * math.sqrt(max(0, 1 - t * t)) + .004
        b = a + rnd(-1.3, 1.3); l = L * rnd(.5, 1.1) / 2; dx, dy = math.cos(b) * l, math.sin(b) * l; dz = -l * t * h / max(rx, ry) * 1.2 * math.cos(b - a) + rnd(-.2, .2) * l
        limb((px - dx, py - dy, max(z + .004, pz - dz)), (px + dx, py + dy, max(z + .004, pz + dz)), r, r * .8, 'straw:' + C(pick(cols)), 4, False)

def straw_litter(n, x0, y0, x1, y1, cols=STRAW):
    "Loose straws lying on the ground."
    for i in range(n):
        x, y, a, l = rnd(x0, x1), rnd(y0, y1), rnd(0, 3.14), rnd(.04, .085)
        limb((x - math.cos(a) * l, y - math.sin(a) * l, .014), (x + math.cos(a) * l, y + math.sin(a) * l, .017), .007, .007, 'straw:' + C(pick(cols)), 4, False)

def hay_heap(x, y, r=.16, h=.1, z=0, n=None, ry=None):
    "A loose heap of hay or straw: a soft mound in the straw colour covered with separate straws, a few strewn around it."
    ry = ry or r; dome(x, y, z, r, ry, h, 'straw:roof.straw', .05, 12, 4)
    for i in range(3): a = rnd(0, 6.28); dome(x + math.cos(a) * r * .4, y + math.sin(a) * ry * .4, z, r * .55, ry * .55, h * rnd(.75, 1.0), 'straw:' + C(pick(STRAW)), .06, 9, 3)
    strands(n or int(260 * (r + ry)), x, y, z, r * 1.02, ry * 1.02, h, L=min(r, ry) * .7)
    if z == 0: straw_litter(int(16 * (r + ry)), x - r * 1.35, y - ry * 1.35, x + r * 1.35, y + ry * 1.35)
straw_heap = hay_heap

def straw_floor(x0, y0, x1, y1, z=.012, n=None):
    "A flat bed of straw with loose straws on it (a shed floor, a patch by a door)."
    ground_blob(x0, y0, x1, y1, 'roof.straw', z, 'straw', 20, .08)
    for i in range(n or int((x1 - x0) * (y1 - y0) * 50)):
        x, y, a, l = rnd(x0 + .04, x1 - .04), rnd(y0 + .04, y1 - .04), rnd(0, 3.14), rnd(.03, .06)
        limb((x - math.cos(a) * l, y - math.sin(a) * l, z + .004), (x + math.cos(a) * l, y + math.sin(a) * l, z + .007), .005, .005, 'straw:' + C(pick(STRAW[1:])), 4, False)

def grass(n, x0, y0, x1, y1, avoid=(), s=.8, tones=('leaf.mid', 'ground.grassLight', '#8ed24e')):
    "Soft light grass tufts scattered in a rectangle (kept inside the footprint): fewer, shorter and lighter than kit.tufts."
    if _FOOT[0]: m = .1; x0, y0, x1, y1 = max(x0, m), max(y0, m), min(x1, _FOOT[0] - m), min(y1, _FOOT[1] - m)
    if x1 <= x0 or y1 <= y0: return
    for i in range(n):
        x, y = rnd(x0, x1), rnd(y0, y1)
        if any(a[0] <= x <= a[2] and a[1] <= y <= a[3] for a in avoid): continue
        tuft(x, y, s * rnd(.8, 1.15), tones)

def grass_at(x, y, n=3, r=.07, s=.85):
    "A group of tufts round a point (the foot of a post, the end of a trough)."
    grass(n, x - r, y - r, x + r, y + r, s=s)

def flower_clump(x, y, col='accent.sun', n=6, r=.07, h=.1, head=.03):
    "A clump of one kind of wild flower with a tuft of leaves: big enough to read at game size."
    dome(x, y, 0, r * .8, r * .8, .04, 'leaf:leaf.mid', .2, 7, 2, False)
    for i in range(n):
        a = i * 6.283 / n + rnd(0, .6); d = r * (.25 + .7 * ((i * 7) % n) / n); fx, fy, hh = x + math.cos(a) * d, y + math.sin(a) * d, h * rnd(.7, 1.15)
        limb((fx, fy, 0), (fx, fy, hh), .005, .005, 'leaf:leaf.mid', 3); ball(fx, fy, hh + head * .3, head, 'flower:' + C(col, 'accent'), sz=.7, sub=1)

def sunflower(x, y, h=.5, face=35):
    "A big sunflower: thick stalk, leaves, a wide head turned towards the viewer with a solid brown seed disc and a ring of separate petals."
    limb((x, y, 0), (x, y, h), .014, .011, 'leaf:leaf.dark', 5)
    for i, zz in enumerate((.3, .52, .7)):
        a = i * 2.3 + rnd(0, 1); ball(x + math.cos(a) * .05, y + math.sin(a) * .05, h * zz, .05, 'leaf:leaf.mid', sz=.3, sub=1)
    with at(x, y, h, rot=face):
        n = 12
        for k in range(n):
            a = k * 6.2832 / n; c, s_ = math.cos(a), math.sin(a); limb((c * .04, .02, s_ * .04), (c * .115, .026, s_ * .115), .028, .01, 'flower:' + C(('accent.sun', '#ffb928')[k % 2]), 5)
        limb((0, .0, 0), (0, .03, 0), .05, .05, 'leaf:leaf.dark', 10, False); ball(0, .034, 0, .058, 'paint:#8a5526', sy=.35, sub=2); ball(0, .05, 0, .03, 'paint:#6e4320', sy=.3, sub=1)

def bar_gate(x, y, rot=0, w=.5, h=.3, open_=35, mat='wood:trim.woodLight', post='wood:wall.wood'):
    "A field gate: two stout capped posts and a five-bar leaf with a diagonal brace, hinged at (x, y), closing along `rot`, standing ajar by `open_` degrees."
    with at(x, y, 0, rot):
        for xx in (0, w): box(xx, 0, 0, .075, .075, h + .1, post, .012); cyl(xx, 0, h + .1, .05, .035, post, .0, 4, False)
        with at(.04, 0, 0, -open_):
            L = w - .1
            for xx in (.015, L): box(xx, 0, .04, .034, .03, h, mat, .006)
            for i in range(4): zz = .07 + (h - .08) * i / 3; box(L / 2 + .008, 0, zz, L, .022, .03, mat, .005)
            limb((.02, .016, .08), (L, .016, h), .012, .012, mat, 5)

def earth_strip(pts, w=.1, col='#cfa768', h=.007):
    "A worn strip of earth along a line of points (the inside of a fence, a path the animals tread): overlapping flat patches."
    for (ax, ay), (bx, by) in zip(pts, pts[1:]):
        L = math.hypot(bx - ax, by - ay); n = max(1, round(L / (w * .45)))
        for i in range(n + 1): t = i / n; patch(ax + (bx - ax) * t + rnd(-.012, .012), ay + (by - ay) * t + rnd(-.012, .012), w * rnd(.55, .8), col, h)

def iron_lamp(x, y, h=.66, name='lamp'):
    "A street lamp in the style sheet's iron blue (painted, so it never renders near black), with a lit lantern."
    iron, hi = 'paint:trim.iron', 'paint:#66768f'
    cyl(x, y, 0, .05, .05, iron, .035, 8); cyl(x, y, .05, .028, .05, hi, .02, 8); cyl(x, y, .1, .017, h - .28, iron, .014, 7); cyl(x, y, h * .5, .022, .02, hi, n=7)
    cyl(x, y, h - .18, .03, .02, hi, .045, 4, False); cyl(x, y, h - .16, .04, .1, 'glasslit:x', .055, 4, False)
    cyl(x, y, h - .06, .075, .045, iron, .012, 4, False); ball(x, y, h, .014, 'paint:trim.gold', sub=1); mark(name, x, y, h - .11)

def awning(body, wall, u0, u1, z, dep=.3, drop=.15, cols=('accent.poppy', 'accent.white'), stripe=.1, poles=False):
    "A striped cloth awning along a wall from u0 to u1; its outer edge hangs at height z and it meets the wall `drop` higher."
    n = max(2, round((u1 - u0) / stripe)); n += (n % 2 == 0)
    with on(body, wall, 0, z):
        for i in range(n):
            xa, xb = u0 + (u1 - u0) * i / n, u0 + (u1 - u0) * (i + 1) / n; m = 'cloth:' + C(cols[i % 2], 'accent')
            prism([(xa, 0, drop), (xb, 0, drop), (xb, dep, 0), (xa, dep, 0)], (0, 0, -.018), m)
            prism([(xa, dep, 0), (xb, dep, 0), (xb, dep, -.05), ((xa + xb) / 2, dep, -.068), (xa, dep, -.05)], (0, -.012, 0), m)
        for x in (u0, u1):
            limb((x, 0, -.07), (x, dep - .01, -.012), .008, .008, 'metal:trim.iron', 5)
            if poles: limb((x, dep - .02, -z), (x, dep - .02, -.01), .012, .012, 'paint:trim.white', 6)

def umbrella(x, y, h=.62, r=.3, cols=('accent.poppy', 'accent.white'), n=8, pole='paint:trim.white'):
    "A garden umbrella of alternating cloth wedges."
    limb((x, y, 0), (x, y, h + .04), .012, .01, pole, 6); cyl(x, y, 0, .06, .03, 'metal:trim.iron', .045, 8)
    for k in range(n):
        a0, a1 = k * 2 * math.pi / n, (k + 1) * 2 * math.pi / n; m = 'cloth:' + C(cols[k % 2], 'accent')
        p0, p1 = (x + math.cos(a0) * r, y + math.sin(a0) * r, h - r * .42), (x + math.cos(a1) * r, y + math.sin(a1) * r, h - r * .42)
        prism([(x, y, h), p0, p1], (0, 0, -.014), m)
        prism([p0, p1, (p1[0], p1[1], p1[2] - .04), (p0[0], p0[1], p0[2] - .04)], ((x - p0[0]) * .03, (y - p0[1]) * .03, 0), m)
    ball(x, y, h + .05, .02, 'metal:trim.gold', sub=1)

def cafe_table(x, y, col='accent.white', stools=('accent.poppy', 'accent.sun'), r=.14):
    cyl(x, y, 0, .06, .015, 'metal:trim.iron', n=8); cyl(x, y, .015, .016, .17, 'metal:trim.iron', n=6); cyl(x, y, .185, r, .022, 'paint:' + C(col, 'accent'), n=14)
    for i, c in enumerate(stools):
        a = 2.2 + i * 6.283 / len(stools); sx, sy = x + math.cos(a) * (r + .1), y + math.sin(a) * (r + .1)
        cyl(sx, sy, 0, .022, .1, 'metal:trim.iron', .016, 6); cyl(sx, sy, .1, .052, .028, 'paint:' + C(c, 'accent'), n=10)

def menu_board(x, y, rot=0, w=.17, h=.26, frame='wood:trim.woodLight'):
    "An A-frame chalk board facing local +y (and -y)."
    with at(x, y, 0, rot):
        for sg in (1, -1):
            prism([(-w / 2, sg * .07, 0), (w / 2, sg * .07, 0), (w / 2, sg * .008, h), (-w / 2, sg * .008, h)], (0, -sg * .018, 0), frame)
            with at(0, 0, 0, rot=0 if sg == 1 else 180):
                prism([(-w / 2 + .018, .073, .035), (w / 2 - .018, .073, .035), (w / 2 - .018, .018, h - .025), (-w / 2 + .018, .018, h - .025)], (0, .006, .002), 'paint:#2f4a3c')
                for i, (c, f) in enumerate((('accent.white', .7), ('accent.sun', .5), ('accent.white', .62), ('accent.pink', .4))):
                    t = .82 - i * .2; yy = .079 - .055 * t; zz = .035 + (h - .06) * t
                    box(-(1 - f) * (w - .06) / 2, yy, zz, (w - .06) * f, .006, .012, 'paint:' + C(c), 0)

def loaf(x, y, z, rot=0, s=1.0, kind='round'):
    "A loaf of bread: 'round', 'long' (a baguette) or 'tin'."
    with at(x, y, z, rot, s):
        if kind == 'long':
            limb((-.07, 0, .016), (.07, 0, .016), .017, .017, 'paint:#dca457', 7); ball(-.07, 0, .016, .017, 'paint:#dca457', sub=1); ball(.07, 0, .016, .017, 'paint:#dca457', sub=1)
            for i in (-1, 0, 1): box(i * .035, 0, .027, .008, .02, .007, 'paint:#f6dfae', 0, 30)
        elif kind == 'tin':
            box(0, 0, 0, .075, .05, .03, 'paint:#d2924a', .008); ball(0, 0, .03, .03, 'paint:#e0a85c', sx=1.3, sy=.85, sz=.6, sub=2)
        else:
            ball(0, 0, .022, .04, 'paint:#d99a4e', sz=.62, sub=2)
            for i in (-1, 1): box(i * .012, 0, .042, .006, .04, .006, 'paint:#f6dfae', 0, 20)

def bread_basket(x, y, r=.08):
    cyl(x, y, 0, r * .8, r * .9, 'straw:#c99a55', r, 10)
    for zz in (.3, .75): cyl(x, y, r * zz, r * (.82 + .2 * zz) + .004, .012, 'straw:#a8743f', n=10)
    for i in range(4): a = i * 1.6 + .4; limb((x + math.cos(a) * r * .3, y + math.sin(a) * r * .3, r * .5), (x + math.cos(a) * r * .75, y + math.sin(a) * r * .75, r * 2.3), .018, .016, 'paint:#dca457', 6)
    loaf(x - r * .2, y + r * .3, r * .85, 40, .9)

def flour_sack(x, y, s=1.0, mark_col='accent.poppy', rot=0):
    "A white flour sack with a coloured band."
    with at(x, y, 0, rot, s):
        ball(0, 0, .09, .1, 'cloth:#f3e8cc', sx=1.05, sy=.82, sz=1.1, sub=2, jit=.05); cyl(0, 0, .17, .03, .03, 'cloth:#b9a67c', n=7); ball(0, 0, .21, .04, 'cloth:#f3e8cc', sz=.55, sub=1, jit=.2)
        ball(0, .075, .1, .034, 'paint:' + C(mark_col), sy=.3, sub=1)

def wool_bale(x, y, rot=0, z=0, col='#f4ead4', s=1.0):
    "A pressed bale of fleece: a plump cream block with soft corners, wrapped in a burlap band and tied with two dark cords, a tuft of wool escaping at one end."
    with at(x, y, z, rot, s):
        L, W, H = .34, .22, .2
        box(0, 0, 0, L, W, H, 'cloth:' + C(col), .05); box(0, 0, .012, L * .36, W + .012, H - .012, 'cloth:#d2b27a', .05)
        for xx in (-L * .3, L * .3): box(xx, 0, -.002, .024, W + .02, H + .014, 'cloth:#8b5a34', .02)
        ball(L / 2, .02, H * .6, .05, 'cloth:#fffaf0', sx=.6, sub=1, jit=.18)

def fleece_basket(x, y, r=.11):
    "A wide wicker basket heaped with white fleece."
    cyl(x, y, 0, r * .8, r * 1.0, 'straw:#c99a55', r, 12)
    for zz in (.2, .5, .85): cyl(x, y, r * zz, r * (.82 + .2 * zz) + .005, .014, 'straw:#a8743f', n=12)
    cyl(x, y, r * 1.0, r + .008, .016, 'straw:#8b5a34', n=12)
    dome(x, y, r * 1.0, r * .92, r * .92, r * .75, 'cloth:#fffaf0', .04, 10, 3)
    for i in range(5): a = i * 1.257; ball(x + math.cos(a) * r * .5, y + math.sin(a) * r * .5, r * 1.3, r * .42, 'cloth:' + pick(['#fffaf0', '#f4ead4']), sz=.8, sub=1, jit=.1)

def fleece(x, y, r=.07, col='#fffaf0', z=0):
    for i in range(5): a = rnd(0, 6.28); ball(x + math.cos(a) * r * .5, y + math.sin(a) * r * .5, z + r * rnd(.5, .8), r * rnd(.55, .75), 'cloth:' + C(col), sz=.85, sub=1, jit=.14)

def yarn_ball(x, y, z, r=.04, col='accent.pink'):
    ball(x, y, z + r, r, 'cloth:' + C(col, 'accent'), sub=2)
    limb((x - r * .9, y, z + r * .8), (x + r * .9, y, z + r * 1.25), r * .16, r * .16, 'cloth:' + shade(C(col, 'accent'), .3), 4)

def spinning_wheel(x, y, rot=0, s=1.0):
    "A spinning wheel: the big wheel stands in the local x-z plane; fleece on the distaff."
    m, d = 'wood:wall.woodPale', 'wood:#c98a52'
    with at(x, y, 0, rot, s):
        prism([(-.19, -.045, .13), (.17, -.045, .17), (.17, -.045, .2), (-.19, -.045, .16)], (0, .09, 0), m)
        for xx, zz in ((-.16, .13), (.14, .17)):
            for sy in (-1, 1): limb((xx, sy * .03, zz), (xx + (.03 if xx > 0 else -.03), sy * .07, 0), .013, .011, d, 5)
        wx, wz, r = -.07, .34, .17; n = 14
        for k in range(n):
            a0, a1 = k * 6.2832 / n, (k + 1) * 6.2832 / n
            limb((wx + math.cos(a0) * r, 0, wz + math.sin(a0) * r), (wx + math.cos(a1) * r, 0, wz + math.sin(a1) * r), .016, .016, d, 5, False)
        for k in range(8): a = k * 6.2832 / 8; limb((wx, 0, wz), (wx + math.cos(a) * r, 0, wz + math.sin(a) * r), .006, .006, m, 4)
        for sy in (-1, 1): limb((wx, sy * .04, .15), (wx, sy * .04, wz + .02), .012, .011, d, 5)
        limb((wx, -.05, wz), (wx, .05, wz), .022, .022, m, 7)
        limb((.13, 0, .19), (.13, 0, .33), .012, .01, d, 5); limb((.08, 0, .32), (.18, 0, .32), .011, .011, d, 5); limb((.1, 0, .32), (.16, 0, .32), .024, .024, 'cloth:#fffaf0', 7)
        limb((.17, 0, .2), (.2, 0, .5), .01, .008, d, 5); ball(.2, 0, .5, .05, 'cloth:#fffaf0', sz=1.3, sub=1, jit=.15)
        box(-.02, .09, .0, .22, .05, .014, d, .004)

def hung_cloth(A, B, perp, drop, col, folds=2.0, amp=.02, sag=.012):
    "A length of cloth pegged to a line from A to B: it falls in soft folds, gathers a little and ends in a wavy hem."
    nu, nv = 12, 6; vs, fs = [], []; ph = rnd(0, 6.28); c = C(col, 'accent')
    for j in range(nv + 1):
        v = j / nv
        for i in range(nu + 1):
            u = i / nu; w = math.sin(u * folds * 6.283 + ph); p = A.lerp(B, u + (.5 - u) * .1 * v)
            vs.append(p + perp * (amp * w * (.2 + .8 * v)) + Vector((0, 0, -sag * math.sin(math.pi * u) * (1 - v) - drop * v * (1 + .08 * math.sin(u * folds * 6.283 + ph + 1.2)))))
    for j in range(nv):
        for i in range(nu): fs.append((j * (nu + 1) + i, j * (nu + 1) + i + 1, (j + 1) * (nu + 1) + i + 1, (j + 1) * (nu + 1) + i))
    mesh(vs, fs, 'cloth:' + c, True)
    k0, k1 = (nv - 1) * (nu + 1), nv * (nu + 1)                                         # a paler band above the hem
    band = [vs[k0 + i].lerp(vs[k1 + i], .25) + perp * .004 for i in range(nu + 1)] + [vs[k0 + i].lerp(vs[k1 + i], .7) + perp * .004 for i in range(nu + 1)]
    mesh(band, [(i, i + 1, nu + 2 + i, nu + 1 + i) for i in range(nu)], 'cloth:' + shade(c, .4), True)
    for u in (.08, .92): p = A.lerp(B, u); box(p.x, p.y, p.z - .012, .014, .014, .035, 'wood:wall.woodPale', .002)

def clothesline(p0, p1, h=.5, cols=('accent.poppy', 'accent.sun', 'accent.sky', 'accent.violet'), drops=(.26, .16, .3, .2), sag=.03):
    "Two posts with a cord and lengths of dyed cloth of different lengths hanging from it in folds."
    a, b = Vector((p0[0], p0[1], 0)), Vector((p1[0], p1[1], 0)); d = (b - a); L = d.length; d = d / L; perp = Vector((-d.y, d.x, 0))
    for p in (a, b):
        limb(p, p + Vector((0, 0, h + .03)), .02, .016, 'wood:trim.woodLight', 6); limb(p + Vector((0, 0, h)) - perp * .06, p + Vector((0, 0, h)) + perp * .06, .012, .012, 'wood:trim.woodLight', 5)
    def lp(t): return a + d * (L * t) + Vector((0, 0, h - sag * 4 * t * (1 - t)))
    k = 10
    for i in range(k): limb(lp(i / k), lp((i + 1) / k), .005, .005, 'cloth:#e9dcc4', 4)
    n = len(cols); ws = [rnd(.8, 1.2) for c in cols]; gap = .018 / L; tot = (1 - .1 - gap * (n - 1)) / sum(ws); t0 = .05
    for i, c in enumerate(cols):
        t1 = t0 + ws[i] * tot; hung_cloth(lp(t0), lp(t1), perp, drops[i % len(drops)], c, folds=rnd(1.2, 2.2)); t0 = t1 + gap

def loom_frame(x, y, rot=0, w=.46, h=.56, s=1.0):
    "An upright weaving loom facing local +y: a timber frame, a bright striped warp, a band of woven cloth on the cloth beam, a shuttle."
    m, d = 'wood:wall.woodPale', 'wood:trim.woodLight'
    with at(x, y, 0, rot, s):
        for sx in (-1, 1): box(sx * w / 2, 0, 0, .05, .05, h, m, .008); box(sx * w / 2, .0, 0, .06, .24, .035, d, .008); limb((sx * w / 2, .1, .03), (sx * w / 2, .0, .2), .012, .012, d, 5)
        limb((-w / 2 - .04, 0, h - .04), (w / 2 + .04, 0, h - .04), .028, .028, d, 8); limb((-w / 2 - .04, .012, .13), (w / 2 + .04, .012, .13), .032, .032, m, 8)
        cols = ('accent.poppy', 'accent.sun', 'accent.white', 'accent.sky', 'accent.poppy', 'accent.sun', 'accent.white', 'accent.sky'); n = len(cols); bw = (w - .07) / n
        for i, c in enumerate(cols): box(-w / 2 + .035 + (i + .5) * bw, .016, .3, bw - .003, .008, h - .34, 'cloth:' + C(c), 0)
        for j, c in enumerate(('accent.violet', 'accent.white', 'accent.violet', 'accent.pink')): box(0, .024, .15 + j * .04, w - .07, .014, .037, 'cloth:' + C(c), 0)
        limb((-w / 2, .03, .325), (w / 2, .03, .325), .013, .013, d, 5); limb((-.06, .045, .335), (.06, .045, .34), .016, .004, 'wood:trim.wood', 5)

def trough(x, y, rot=0, L=.6, w=.2, h=.13, mat='wood:wall.woodPale', fill='water', legs=True, name='trough', wall=.03):
    "A feeding or drinking trough lying along local x. fill: 'water', 'feed', 'hay' or None (dark inside). Marks its middle as `name`."
    z0 = .04 if legs else 0
    with at(x, y, 0, rot):
        if legs:
            for xx in (-L / 2 + .07, L / 2 - .07): box(xx, 0, 0, .05, w + .05, .05, mat, .008)
        box(0, 0, z0, L - .01, w - .01, .03, mat, .006)
        for sy in (-1, 1): box(0, sy * (w / 2 - wall / 2), z0, L, wall, h, mat, .008)
        for sx in (-1, 1): box(sx * (L / 2 - wall / 2), 0, z0, wall, w, h, mat, .008)
        zi = z0 + h * .68; xa, ya = L / 2 - wall, w / 2 - wall
        if fill == 'water': quad((-xa, -ya, zi), (xa, -ya, zi), (xa, ya, zi), (-xa, ya, zi), 'water:x')
        elif fill == 'feed':                                                    # grain: a pale gold bed covered in separate seeds
            box(0, 0, z0 + .03, 2 * xa, 2 * ya, zi - z0 - .03, 'straw:#e6c874', 0); dome(0, 0, zi - .002, xa * .92, ya * .85, .028, 'straw:#e6c874', .03, 12, 3)
            for i in range(int(L * 320)):
                t = rnd(0, 1) ** .5; a_ = rnd(0, 6.283); ball(math.cos(a_) * xa * .9 * t, math.sin(a_) * ya * .85 * t, zi + .028 * math.sqrt(1 - t * t * .98), rnd(.008, .013), 'straw:' + pick(['#f6e2a0', '#d9a648', '#c08a36', '#ecc864']), sx=1.5, sub=1)
        elif fill == 'hay':
            dome(0, 0, zi - .01, xa * .95, ya * .9, .07, 'straw:roof.straw', .05, 12, 3); strands(int(L * 110), 0, 0, zi - .01, xa * .98, ya * .95, .07, L=.11)
        else: box(0, 0, z0 + .03, 2 * xa, 2 * ya, .01, 'paint:#4a3020', 0)
        if name: mark(name, 0, 0, z0 + h)

def hay_rack(x, y, rot=0, L=.6, name='hay'):
    "A V-shaped slatted rack on crossed legs, heaped with hay. Lies along local x."
    m = 'wood:trim.woodLight'
    with at(x, y, 0, rot):
        for xx in (-L / 2, L / 2):
            for sg in (-1, 1): limb((xx, sg * .13, 0), (xx, -sg * .13, .34), .017, .015, m, 5)
        for sg in (-1, 1):
            limb((-L / 2 - .03, sg * .13, .34), (L / 2 + .03, sg * .13, .34), .014, .014, m, 5)
            n = max(3, round(L / .075))
            for i in range(n + 1): xx = -L / 2 + L * i / n; limb((xx, 0, .15), (xx, sg * .13, .34), .008, .008, m, 4)
        limb((-L / 2 - .03, 0, .15), (L / 2 + .03, 0, .15), .014, .014, m, 5)
        ball(0, 0, .27, .1, 'straw:roof.straw', sx=(L / 2 - .02) / .1, sy=.72, sz=1.0, sub=2, jit=.04); dome(0, 0, .3, L / 2 - .03, .11, .12, 'straw:#ecc864', .05, 12, 3)
        strands(int(L * 190), 0, 0, .3, L / 2 - .01, .125, .12, L=.13)
        for i in range(int(L * 30)):                                              # wisps pulled through the slats
            xx, sg = rnd(-L / 2 + .04, L / 2 - .04), pick([-1, 1]); t = rnd(.2, .8); limb((xx, sg * .13 * t, .15 + .19 * t), (xx + rnd(-.03, .03), sg * (.13 * t + .03), .15 + .19 * t - rnd(.04, .09)), .007, .005, 'straw:' + C(pick(STRAW)), 4, False)
        if name: mark(name, 0, 0, .36)

def hay_ring(x, y, r=.2, h=.24, name='hay'):
    "A round feeder: a ring of upright bars around a heap of hay."
    m = 'wood:trim.woodLight'; n = 11
    cyl(x, y, 0, r + .015, .05, 'wood:wall.wood', n=n, smooth=False)
    for k in range(n):
        a0, a1 = k * 6.2832 / n, (k + 1) * 6.2832 / n; p0, p1 = (x + math.cos(a0) * r, y + math.sin(a0) * r), (x + math.cos(a1) * r, y + math.sin(a1) * r)
        limb((p0[0], p0[1], .04), (p0[0], p0[1], h), .011, .011, m, 5); limb((p0[0], p0[1], h), (p1[0], p1[1], h), .014, .014, m, 5, False)
    hay_heap(x, y, r * .88, h * 1.25, z=.05)
    if name: mark(name, x, y, h + .08)

def hive(x, y, col='accent.sun', rot=0, supers=2, lid='paint:#f3e3b4', band=None):
    "A painted bee hive of stacked boxes on a little stand, with a pitched lid; its entrance and landing board face local +y."
    with at(x, y, 0, rot):
        for sx in (-1, 1):
            for sy in (-1, 1): limb((sx * .1, sy * .085, 0), (sx * .085, sy * .07, .11), .017, .015, 'wood:trim.wood', 5)
        box(0, 0, .1, .28, .25, .028, 'wood:trim.woodLight', .006)
        prism([(-.1, .1, .128), (.1, .1, .128), (.1, .2, .105), (-.1, .2, .105)], (0, 0, .014), 'wood:wall.woodPale')
        z = .128
        for i in range(supers):
            hh = .15 if i == 0 else .115; c = C(col, 'accent') if not (band and i % 2) else C(band, 'accent')
            box(0, 0, z, .235 - .0 * i, .2, hh - .01, 'board:' + c, .01)
            box(0, 0, z + hh - .014, .245, .21, .014, 'board:' + shade(c, .25), .004)
            for sx in (-1, 1): box(sx * .118, 0, z + hh * .55, .008, .07, .02, 'paint:' + shade(c, -.4), 0)
            z += hh
        box(0, .1, .136, .1, .012, .022, 'paint:#2a1a14', 0)
        prism([(-.15, -.125, z), (.15, -.125, z), (.15, -.125, z + .02), (0, -.125, z + .085), (-.15, -.125, z + .02)], (0, .25, 0), lid)
        return z + .085

def lumber(x, y, rot=0, n=4, L=.4, mat='wood:wall.woodPale'):
    "A small stack of sawn boards."
    with at(x, y, 0, rot):
        for i in range(n): box(rnd(-.015, .015), 0, i * .028, L * rnd(.9, 1), .09, .026, mat, .004, rnd(-3, 3))

def wheat_sheaf(x, y, h=.3, lean=(0, 0)):
    "A standing sheaf of wheat tied round the middle."
    for i in range(9):
        a = i * .7; r = .035 * (i % 3) / 2 + .01; tx, ty = x + lean[0] + math.cos(a) * (r + .05), y + lean[1] + math.sin(a) * (r + .05)
        limb((x + math.cos(a) * r, y + math.sin(a) * r, 0), (tx, ty, h), .008, .006, 'straw:roof.straw', 4)
        ball(tx, ty, h + .02, .02, 'straw:roof.honey', sz=1.9, sub=1)
    cyl(x + lean[0] * .4, y + lean[1] * .4, h * .42, .042, .03, 'cloth:#b9854a', n=8)

def post_sign(x, y, icon_name='loaf', rot=0, h=.4, w=.36, bh=.28, col='trim.cream', frame='wood:trim.wood'):
    "A sign board on a post, facing local +y: the emblem large enough to read at game size."
    with at(x, y, 0, rot):
        box(0, 0, 0, .05, .05, h + bh + .04, frame, .008); cyl(0, 0, h + bh + .04, .034, .03, frame, .0, 4, False); cyl(0, 0, 0, .06, .03, 'stone:trim.stone', .045, 8)
        box(0, .03, h, w, .035, bh, frame, .01); box(0, .045, h + .025, w - .05, .02, bh - .05, 'paint:' + C(col), .004)
        with at(0, .056, h + bh / 2): icon(icon_name, bh * .62)

_kit_tufts = tufts; _FOOT = [None, None]
def foot(w, h):
    "Tell the plot helpers the footprint, so that scattered grass keeps its blades inside it."
    _FOOT[0], _FOOT[1] = w, h
def tufts(n, x0, y0, x1, y1, avoid=(), flowers=.18, s=1.0):
    "kit.tufts, with the rectangle pulled in so that no blade leans over the footprint's edge."
    if _FOOT[0]: m = .1 * s; x0, y0, x1, y1 = max(x0, m), max(y0, m), min(x1, _FOOT[0] - m), min(y1, _FOOT[1] - m)
    if x1 > x0 and y1 > y0: _kit_tufts(n, x0, y0, x1, y1, avoid, flowers, s)

# ------------------------------------------------------------------------------------------------------------------
# RENDER HOOKS for the farm sprites (kit.py and post.py are not changed):
#   every farm sprite is saved again by farm_post.py with PAD transparent pixels round it and at QUALITY;
#   shadow_cap(z) stops everything above height z from casting a ground shadow, so a tall tower's shadow is about one tile.
# ------------------------------------------------------------------------------------------------------------------
import subprocess as _sp, tempfile as _tf
PAD = 3; QUALITY = {'field': 96}; QUALITY_DEFAULT = 90
_SHCAP = [None]
def shadow_cap(z=1.7):
    "Faces lying wholly above height z cast no shadow (the key sun throws .59 tile of shadow per tile of height)."
    _SHCAP[0] = z

_kit_finalize, _kit_render, _kit_reset = _kit._finalize, _kit.render_sprite, _kit.reset
def _finalize():
    pts = _kit_finalize(); zc = _SHCAP[0]
    if zc is not None:
        import bpy, bmesh
        sc = bpy.context.scene
        for o in [o for o in sc.collection.objects if o.type == 'MESH']:
            me = o.data; hi = [all(me.vertices[i].co.z > zc for i in p.vertices) for p in me.polygons]
            if not any(hi): continue
            if all(hi): o.visible_shadow = False; continue
            me2 = me.copy(); o2 = bpy.data.objects.new(o.name + '_hi', me2); sc.collection.objects.link(o2); o2.visible_shadow = False
            for m, kill in ((me, True), (me2, False)):
                bm = bmesh.new(); bm.from_mesh(m); bm.faces.ensure_lookup_table()
                bmesh.ops.delete(bm, geom=[f for f, h in zip(bm.faces, hi) if h == kill], context='FACES'); bm.to_mesh(m); bm.free()
    return pts
def _reset(s=1): _SHCAP[0] = None; return _kit_reset(s)
def _render(name, fw, fh, points=None, variant=0, **kw):
    keep = os.environ.get('APPLETOWN_KEEP_PNG'); d = keep or _tf.mkdtemp(prefix='appletown_farm_'); os.environ['APPLETOWN_KEEP_PNG'] = d
    _kit_render(name, fw, fh, points, variant, **kw)
    r = _sp.run([PY, os.path.join(HERE, 'farm_post.py'), os.path.join(d, '%s_%d.png' % (name, variant)), name, str(variant), str(QUALITY.get(name, QUALITY_DEFAULT)), str(PAD)], capture_output=True, text=True)
    print('FARMPOST', r.stdout.strip(), r.stderr.strip()[-400:], flush=True)
    if r.returncode: raise SystemExit('farm_post.py failed')
_kit._finalize, _kit.render_sprite, _kit.reset = _finalize, _render, _reset
