# town_parts.py : parts shared by the town modeller's scripts (town_homes.py, town_civic.py, town_park.py, town_fun.py).
# Not a sprite script (no SPRITES header). Everything is in game coordinates and uses kit.py only.
#   band(body, z)                      a trim course round a wall block (between storeys)
#   column(x, y, z, h, r)              round column with base and capital
#   wide_steps(w, n)                   steps in a wall frame (`with on(...)`), widest at the bottom
#   railing(p0, p1, h)                 iron or painted railing between two points
#   balcony(w, d)                      balcony floor with brackets and a railing, in a wall frame at floor height
#   arch_window(body, wall, u, z, w, h)   tall window with a round head
#   round_window(r)                    round window in a wall frame
#   clock_face(r)                      clock facing local +y, centred on the local origin
#   flagpole(x, y, z, h)               bare pole with a gold ball; marks 'flag' at the pole top (the game draws the flag)
#   bunting(p0, p1, n, cols)           a sagging string of little triangular flags
#   stripes(A, B, B2, A2, cols, n)     a striped cloth panel (awnings, tents)
#   scallops(p0, p1, n, drop, cols)    a scalloped valance hanging from a level edge
#   planter(x, y, ...)                 stone or wooden box of flowers
#   disc(x, y, z, r, mat)              flat round face with texture coordinates (water, glass)
import sys, os, math; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import kit
from kit import *

WHITE = 'paint:trim.white'; IRON = 'metal:trim.iron'; GOLD = 'metal:trim.gold'; STONE = 'stone:trim.stone'

def band(b, z, h=.045, out=.025, mat='paint:trim.cream'):
    box(b.cx, b.cy, b.z0 + z, b.w + 2 * out, b.d + 2 * out, h, mat, .008)

def column(x, y, z, h, r=.05, mat=WHITE, n=10):
    box(x, y, z, r * 2.8, r * 2.8, .04, mat, .008); cyl(x, y, z + .04, r * 1.2, .03, mat, n=n)
    cyl(x, y, z + .07, r, h - .14, mat, r * .84, n); cyl(x, y, z + h - .07, r * .88, .03, mat, r * 1.25, n)
    box(x, y, z + h - .04, r * 2.8, r * 2.8, .04, mat, .008)

def wide_steps(w, n, tread=.1, rise=.045, mat=STONE, grow=.08):
    for i in range(n): d = tread * (i + 1); box(0, d / 2, 0, w + grow * i, d, rise * (n - i), mat, .01)

def railing(p0, p1, h=.2, mat=IRON, gap=.06, r=.009, ends=True):
    p0, p1 = Vector(p0), Vector(p1); L = (p1 - p0).length; up = Vector((0, 0, h)); n = max(1, round(L / gap))
    limb(p0 + up, p1 + up, r * 1.5, r * 1.5, mat, 5, False); limb(p0 + up * .15, p1 + up * .15, r, r, mat, 4, False)
    for i in range(n + 1):
        if not ends and i in (0, n): continue
        p = p0.lerp(p1, i / n); limb(p + up * .15 if 0 < i < n else p, p + up, r * (.8 if 0 < i < n else 1.5), r * (.8 if 0 < i < n else 1.5), mat, 4, False)

def balcony(w, d=.2, floor=STONE, rail=IRON, h=.2, brackets=True):
    "In a wall frame whose origin is the middle of the balcony floor's top, at the wall."
    box(0, d / 2, -.045, w, d, .045, floor, .008)
    if brackets:
        for sx in (-1, 1): prism([(sx * (w / 2 - .05) - .015, 0, -.045), (sx * (w / 2 - .05) - .015, d - .03, -.045), (sx * (w / 2 - .05) - .015, 0, -.16)], (.03, 0, 0), floor)
    railing((-w / 2 + .015, d - .015, 0), (w / 2 - .015, d - .015, 0), h, rail)
    for sx in (-1, 1): railing((sx * (w / 2 - .015), 0, 0), (sx * (w / 2 - .015), d - .015, 0), h, rail, ends=False)

def _arc(w, zs, n=10): return [(-math.cos(math.pi * i / n) * w / 2, zs + math.sin(math.pi * i / n) * w / 2) for i in range(n + 1)]

def arch_window(body, wall, u, z, w=.26, h=.6, frame='paint:trim.cream', lit=False, sill=STONE, bars=1, key=None):
    "A tall window with a round head; h is the full height including the arch."
    zs = h - w / 2; f = .035
    with on(body, wall, u, z):
        pts = [(-w / 2, 0), (w / 2, 0)] + [(-x, zz) for x, zz in _arc(w, zs)]
        kit._raw([(x, .03, zz) for x, zz in pts], [tuple(range(len(pts)))], 'glasslit:x' if lit else 'glass:x', False, [[(x / w + .5, zz / h) for x, zz in pts]])
        for sx in (-1, 1): box(sx * (w / 2 + f / 2), .02, -f, f, .05, zs + f, frame, .006)
        box(0, .02, -f, w, .05, f, frame, .006)
        a = _arc(w + f, zs, 12)
        for i in range(12): limb((a[i][0], .025, a[i][1]), (a[i + 1][0], .025, a[i + 1][1]), f * .62, f * .62, frame, 6, False)
        for i in range(bars): box(-w / 2 + w * (i + 1) / (bars + 1), .036, 0, .016, .012, h - .01, frame, 0)
        box(0, .036, zs - .008, w, .012, .016, frame, 0)
        if h > .5: box(0, .036, zs * .5 - .008, w, .012, .016, frame, 0)
        if sill: box(0, .045, -f - .03, w + 2 * f + .05, .09, .034, sill, .008)
        if key: prism([(-.03, 0, h + f * .2), (.03, 0, h + f * .2), (.04, 0, h + f + .05), (-.04, 0, h + f + .05)], (0, .06, 0), key)

def round_window(r=.12, frame='paint:trim.cream', lit=False, bars=True):
    "In a wall frame, centred on the origin."
    n = 16; pts = [(math.cos(6.2832 * i / n) * r, math.sin(6.2832 * i / n) * r) for i in range(n)]
    limb((0, 0, 0), (0, .035, 0), r + .035, r + .035, frame, n)
    kit._raw([(x, .04, zz) for x, zz in pts], [tuple(range(n))], 'glasslit:x' if lit else 'glass:x', False, [[(x / r / 2 + .5, zz / r / 2 + .5) for x, zz in pts]])
    if bars: box(0, .044, -r, .014, .01, 2 * r, frame, 0); box(0, .044, -.007, 2 * r, .01, .014, frame, 0)

def clock_face(r=.16, rim=GOLD, face='paint:#fffaf0', hour=10, minute=9, ink='paint:#3b2a3a'):
    "A clock facing local +y, centred on the local origin (x across, z up)."
    limb((0, 0, 0), (0, .03, 0), r * 1.16, r * 1.16, rim, 20); limb((0, .028, 0), (0, .042, 0), r, r, face, 20)
    for i in range(12):
        a = i * math.pi / 6; q = r * .8; s = r * (.16 if i % 3 == 0 else .09)
        ball(math.sin(a) * q, .044, math.cos(a) * q, s * .5, ink, sy=.3, sub=1)
    def hand(a, L, wd):
        dx, dz = math.sin(a), math.cos(a); px, pz = dz, -dx
        prism([(-px * wd - dx * r * .12, .046, -pz * wd - dz * r * .12), (px * wd - dx * r * .12, .046, pz * wd - dz * r * .12), (px * wd * .5 + dx * L, .046, pz * wd * .5 + dz * L), (-px * wd * .5 + dx * L, .046, -pz * wd * .5 + dz * L)], (0, .01, 0), ink)
    hand((hour + minute / 60) * math.pi / 6, r * .5, r * .075); hand(minute * math.pi / 30, r * .76, r * .055)
    ball(0, .056, 0, r * .09, rim, sy=.5, sub=1)

def flagpole(x, y, z, h, name='flag', mat=WHITE, base=True):
    "A bare pole with a gold ball (the game draws the moving flag); marks `name` at the pole top."
    if base: cyl(x, y, z, .05, .05, STONE, .035, 8); cyl(x, y, z + .05, .028, .03, mat, .02, 8)
    cyl(x, y, z, .016, h, mat, .012, 7); ball(x, y, z + h + .02, .03, GOLD, sub=2)
    if name: mark(name, x, y, z + h - .02)

def bunting(p0, p1, n=7, cols=None, sag=.09, size=.075):
    cols = cols or ['accent.poppy', 'accent.sun', 'accent.sky', 'accent.pink', 'accent.lime', 'accent.violet']
    p0, p1 = Vector(p0), Vector(p1); k = n * 2
    P = [p0.lerp(p1, i / k) - Vector((0, 0, sag * 4 * (i / k) * (1 - i / k))) for i in range(k + 1)]
    for i in range(k): limb(P[i], P[i + 1], .004, .004, 'cloth:#f4ead0', 4, False)
    d = (p1 - p0); d.z = 0; d.normalize(); nrm = Vector((-d.y, d.x, 0)) * .008
    for i in range(n):
        c = P[2 * i + 1]; a = c - d * size * .5; b = c + d * size * .5; t = c - Vector((0, 0, size * 1.15))
        prism([a - nrm * .5, b - nrm * .5, t - nrm * .5], nrm, 'cloth:' + C(cols[i % len(cols)], 'accent'))

def stripes(A, B, B2, A2, cols=('accent.poppy', 'accent.white'), n=8, th=.018):
    "A cloth panel with eave A-B and top A2-B2, in n stripes that run from the top to the eave."
    A, B, B2, A2 = (Vector(p) for p in (A, B, B2, A2))
    for i in range(n):
        a, b = A.lerp(B, i / n), A.lerp(B, (i + 1) / n); a2, b2 = A2.lerp(B2, i / n), A2.lerp(B2, (i + 1) / n)
        slab([a, b, b2, a2], -th, 'cloth:' + C(cols[i % len(cols)], 'accent'))

def scallops(p0, p1, n=8, drop=.07, cols=('accent.poppy', 'accent.white'), th=.012):
    p0, p1 = Vector(p0), Vector(p1); d = (p1 - p0) / n; out = Vector((-d.y, d.x, 0)).normalized() * th; dn = Vector((0, 0, -drop))
    for i in range(n):
        a = p0 + d * i; b = a + d
        prism([a, b, b + dn * .6, a + d * .75 + dn * .93, a + d * .5 + dn, a + d * .25 + dn * .93, a + dn * .6], out, 'cloth:' + C(cols[i % len(cols)], 'accent'))

def planter(x, y, w=.34, d=.15, h=.13, mat=STONE, flowers=('accent.poppy', 'accent.sun', 'accent.pink'), rot=0, shrub=False):
    with at(x, y, 0, rot):
        box(0, 0, 0, w, d, h, mat, .012); box(0, 0, h - .02, w + .03, d + .03, .03, mat, .01); box(0, 0, h + .005, w - .04, d - .04, .012, 'soil:ground.soilDark', 0)
        n = max(3, round(w / .05))
        for i in range(n):
            px = -w / 2 + .04 + (w - .08) * (i + .5) / n
            ball(px + rnd(-.01, .01), rnd(-.02, .02), h + rnd(.02, .04), rnd(.03, .042), 'leaf:' + C(pick(['leaf.mid', 'leaf.dark', 'leaf.light'])), sub=1, jit=.12)
        if shrub:
            for i in range(3): ball(rnd(-.02, .02), rnd(-.01, .01), h + .08 + i * .06, .075 - i * .017, 'leaf:' + C(pick(['leaf.mid', 'leaf.dark'])), sub=2, jit=.08)
        if flowers:
            for i in range(n + 2):
                px = -w / 2 + .04 + (w - .08) * (i + .5) / (n + 2)
                ball(px + rnd(-.012, .012), rnd(-.035, .04), h + rnd(.05, .075), rnd(.02, .028), 'flower:' + C(flowers[i % len(flowers)], 'accent'), sub=1)

def disc(x, y, z, r, mat, n=24):
    pts = [(math.cos(6.2832 * i / n) * r, math.sin(6.2832 * i / n) * r) for i in range(n)]
    kit._raw([(x + px, y + py, z) for px, py in pts], [tuple(range(n))], mat, False, [[(px / r / 2 + .5, py / r / 2 + .5) for px, py in pts]])

# ------------------------------------------------------------------------------------------------------------------
# Revision 1 parts
#   mansard(body, ...)                 steep skirt on four sides with flat hip strips and a flat seamed deck (no ridge tubes)
#   roof_dormer(body, wall, u, ...)    dormer seated on the eave of a steep slope, its front flush with the wall below
#   stack(x, y, z0, z1, kind)          chimney variants: 'twin' 'stone' 'render' 'flue' 'civic'; marks 'smoke'
#   flag(x, y, z, cols)                a still flag hanging to screen-right from (x, y, z), the pole top
#   deck_tiles(x0, y0, x1, y1, z)      textured flat-roof deck of slabs
#   run(**types)                       kit.run, then 4 px of transparent padding round each sprite (sprites.json updated)
# ------------------------------------------------------------------------------------------------------------------
import tempfile, subprocess, time

def mansard(body, rise=.44, inset=.2, over=.08, col='slate', style='slate', trim='paint:trim.cream', seams=.17):
    x0, y0, x1, y1 = body.rect; z1 = body.z1; ze = z1 - .05; zt = z1 + rise; m = 'roof:' + C(col, 'roof'); dk = 'roof:' + shade(C(col, 'roof'), -.2)
    o = [Vector((x0 - over, y0 - over, ze)), Vector((x1 + over, y0 - over, ze)), Vector((x1 + over, y1 + over, ze)), Vector((x0 - over, y1 + over, ze))]
    i = [Vector((x0 + inset, y0 + inset, zt)), Vector((x1 - inset, y0 + inset, zt)), Vector((x1 - inset, y1 - inset, zt)), Vector((x0 + inset, y1 - inset, zt))]
    inw = ((0, 1, 0), (-1, 0, 0), (0, -1, 0), (1, 0, 0))
    for j in range(4):
        A, B, B2, A2 = o[j], o[(j + 1) % 4], i[(j + 1) % 4], i[j]; slab([A, B, B2, A2], -.04, kit.UNDER); kit._tile_face(A, B, B2, A2, m, style)
        if trim: kit._fascia(A, B, inw[j], trim)
        e1, e2 = Vector(((1, -1, -1, 1)[j], 0, 0)), Vector((0, (1, 1, -1, -1)[j], 0)); w = .04; out = -(e1 + e2) * .016 + Vector((0, 0, .012))      # flat strip over the hip at corner j
        slab([o[j] + e1 * w + out, o[j] + e2 * w + out, i[j] + e2 * w + out, i[j] + e1 * w + out], -.05, dk)
    inner = Body(x0 + inset, y0 + inset, x1 - inset, y1 - inset, z1, zt)
    box(inner.cx, inner.cy, z1, inner.w, inner.d, rise, kit.UNDER, 0)
    box(inner.cx, inner.cy, zt - .025, inner.w + .09, inner.d + .09, .065, trim or dk, .012)
    box(inner.cx, inner.cy, zt, inner.w - .03, inner.d - .03, .055, dk, .006)
    if seams:
        n = max(2, round(inner.w / seams))
        for k in range(1, n): box(inner.x0 + inner.w * k / n, inner.cy, zt + .05, .016, inner.d - .05, .016, m, .004)
    top = zt + .055
    def zat(x, y):
        d = min(x - x0, x1 - x, y - y0, y1 - y); return top if d >= inset else ze + (zt - ze) * (d + over) / (inset + over)
    r = Roof(zat, top, ((inner.x0, inner.cy, top), (inner.x1, inner.cy, top))); r.inner = inner; return r

def roof_dormer(body, wall, u, w=.26, h=.22, depth=.3, zb=.05, rise=.11, col='slate', style='slate', mat='paint:trim.cream', frame='paint:trim.cream', lit=False, front=.02, bars=(1, 1)):
    with on(body, wall, u, 0):
        z0 = body.h + zb; d = Body(-w / 2 - .045, -depth, w / 2 + .045, front, 0, z0 + h + .06, mat)
        box(0, (d.y0 + d.y1) / 2, body.h - .03, d.w, d.d, d.z1 - body.h + .03, mat, .006)
        window(Body(d.x0, d.y0, d.x1, d.y1, 0, d.z1), 'L', d.w / 2, z0 + .035, w - .05, h - .03, frame=frame, lit=lit, sill=None, bars=bars)
        box(0, front + .012, z0 - .012, d.w + .03, .05, .03, frame, .006)
        roof_gable(d, rise=rise, axis='y', over=.035, over_end=.04, col=col, style=style, wall=mat, ridge=0, trim=frame)

def stack(x, y, z0, z1, kind='twin', w=.2, mat=None, name='smoke'):
    "Chimney variants. Marks its top as `name` and returns the top."
    top = z1
    if kind == 'twin':            # brick with a stepped stone cap and two pots
        box(x, y, z0, w * 1.5, w, z1 - z0, mat or 'brick:wall.brick', .008); box(x, y, z1 - .03, w * 1.5 + .06, w + .06, .05, STONE, .012)
        for sx in (-1, 1): cyl(x + sx * w * .36, y, z1 + .02, .048, .1, 'paint:roof.terracotta', .038, 9); cyl(x + sx * w * .36, y, z1 + .12, .044, .016, 'paint:' + shade(C('roof.terracotta'), -.25), n=9)
        top = z1 + .136
    elif kind == 'stone':         # fieldstone with a flat slab raised on four studs
        box(x, y, z0, w, w, z1 - z0, mat or 'stonewall:wall.stone', .008); box(x, y, z1 - .02, w + .05, w + .05, .04, STONE, .01)
        for sx in (-1, 1):
            for sy in (-1, 1): box(x + sx * w * .32, y + sy * w * .32, z1 + .02, .035, .035, .06, STONE, .004)
        box(x, y, z1 + .08, w + .06, w + .06, .035, 'stone:wall.stone', .01); top = z1 + .115
    elif kind == 'render':        # plastered, with a little tiled gable cap
        box(x, y, z0, w, w, z1 - z0, mat or 'plaster:wall.white', .008); box(x, y, z1 - .02, w + .05, w + .05, .035, mat or 'plaster:wall.white', .008)
        for sx in (-1, 1): box(x + sx * w * .36, y, z1 + .015, .035, w * .8, .07, mat or 'plaster:wall.white', .004)
        for sg in (-1, 1): prism([(x - w * .62, y + sg * (w * .62), z1 + .075), (x + w * .62, y + sg * (w * .62), z1 + .075), (x + w * .62, y, z1 + .16), (x - w * .62, y, z1 + .16)], (0, 0, .022), 'roof:' + C('roof.terracotta'))
        top = z1 + .18
    elif kind == 'flue':          # metal stove pipe with a collar and a cone hat
        m = mat or 'metal:#aab6c8'; cyl(x, y, z0, w * .34, z1 - z0, m, n=10); cyl(x, y, z0 + (z1 - z0) * .55, w * .4, .03, m, n=10)
        cyl(x, y, z1 + .03, w * .62, .07, m, .01, 10); cyl(x, y, z1, w * .12, .04, m, n=6); top = z1 + .1
    elif kind == 'arch':          # plastered, with a barrel cap open at both ends
        m = mat or 'plaster:wall.white'; box(x, y, z0, w, w, z1 - z0, m, .008); box(x, y, z1 - .02, w + .05, w + .05, .035, m, .008)
        for sy in (-1, 1): box(x, y + sy * w * .38, z1 + .015, w * .9, .04, .06, m, .004)
        limb((x - w * .5, y, z1 + .075), (x + w * .5, y, z1 + .075), w * .52, w * .52, 'roof:' + C('roof.terracotta'), 10); box(x, y, z1 + .02, w * .5, w * .5, .05, 'paint:#3b3550', 0); top = z1 + .075 + w * .52
    else:                         # 'civic': broad dressed stone stack with a moulded cap, no pot
        box(x, y, z0, w * 1.3, w, z1 - z0, mat or 'brick:wall.brickTan', .008); box(x, y, z0, w * 1.3 + .05, w + .05, z1 - z0 - .26, STONE, .01)
        box(x, y, z1 - .07, w * 1.3 + .05, w + .05, .035, STONE, .01); box(x, y, z1 - .025, w * 1.3 + .1, w + .1, .045, STONE, .012)
        for sx in (-1, 1): cyl(x + sx * w * .33, y, z1 + .02, .05, .11, 'paint:roof.terracotta', .04, 9); cyl(x + sx * w * .33, y, z1 + .13, .046, .018, 'paint:' + shade(C('roof.terracotta'), -.25), n=9)
        top = z1 + .148
    if name: mark(name, x, y, top)
    return (x, y, top)

def flag(x, y, z, cols=('accent.poppy', 'accent.white'), L=.3, H=.26, n=7, amp=.014):
    "A still flag whose hoist hangs down from (x, y, z); it flies to screen-right (along +x -y), bands of `cols` from the top."
    d = Vector((1, -1, 0)).normalized(); pr = Vector((1, 1, 0)).normalized(); nb = len(cols)
    def P(t, v): return Vector((x, y, z)) + d * (.012 + L * t) + pr * (amp * math.sin(t * 7.5) * (.3 + t)) + Vector((0, 0, -H * v - .05 * t * t + .012 * math.sin(t * 7.5 + 1)))
    for k in range(nb):
        for i in range(n):
            t0, t1 = i / n, (i + 1) / n; v0, v1 = k / nb, (k + 1) / nb
            prism([P(t0, v0), P(t1, v0), P(t1, v1), P(t0, v1)], pr * .008, 'cloth:' + C(cols[k], 'accent'))

def deck_tiles(x0, y0, x1, y1, z, col='#8a90a6', size=.26, th=.012):
    "A flat-roof deck laid with slabs: each slab its own tone, dark joints between."
    box((x0 + x1) / 2, (y0 + y1) / 2, z - .004, x1 - x0, y1 - y0, .006, 'paint:' + shade(col, -.3), 0)
    nx, ny = max(1, round((x1 - x0) / size)), max(1, round((y1 - y0) / size)); sx, sy = (x1 - x0) / nx, (y1 - y0) / ny
    for i in range(nx):
        for j in range(ny): box(x0 + (i + .5) * sx, y0 + (j + .5) * sy, z, sx - .014, sy - .014, th * rnd(.7, 1.3), 'stone:' + shade(col, rnd(-.07, .1)), .003)

# ------------------------------------------------------------------------------------------------------------------
# Revision 2 parts
#   vary_glass()                       replaces the kit's glass so that each pane differs: about half have no streaks, the
#                                      rest have them at different places and widths (called by run before each build)
#   eave_walls(...)                    kit.walls whose corner boards and top plate stop below the eave, so nothing pokes
#                                      through a sloping roof; `drop` is how far below the wall top they end
#   pennant(x, y, z)                   Appletown's flag: a cream swallowtail with green edges and the red apple
#   tri_pennant(x, y, z, col)          a plain triangular survey pennant
#   small_bench(x, y, rot, w)          the kit bench at three quarters size, so it agrees with door height
#   dome(x, y, z, r, h, col)           a dome of copper gores with raised ribs and seam rings, and a finial
#   quoins(body, z0, z1)               alternating dressed corner stones on the three visible corners
#   beach_ball(x, y, z, r)             a striped ball
# ------------------------------------------------------------------------------------------------------------------
def vary_glass():
    for kind in ('glass', 'glasslit'):
        p = kit.KINDS[kind]; spec = kind + ':x'; m = bpy.data.materials.new(spec); m.use_nodes = True; nt = m.node_tree; N, L = nt.nodes, nt.links; bsdf = N['Principled BSDF']
        def node(t, **kw):
            n = N.new(t)
            for k, v in kw.items(): setattr(n, k, v)
            return n
        def math_(op, a, b=None):
            n = node('ShaderNodeMath', operation=op)
            for i, v in enumerate((a, b)):
                if v is None: continue
                if isinstance(v, (int, float)): n.inputs[i].default_value = v
                else: L.new(v, n.inputs[i])
            return n.outputs[0]
        def mixc(fac, a, b, blend='MIX'):
            n = node('ShaderNodeMixRGB', blend_type=blend)
            for i, v in enumerate((fac, a, b)):
                if isinstance(v, (int, float)): n.inputs[i].default_value = v
                elif isinstance(v, tuple): n.inputs[i].default_value = (*v, 1)
                else: L.new(v, n.inputs[i])
            return n.outputs[0]
        uv = node('ShaderNodeTexCoord').outputs['UV']; sep = node('ShaderNodeSeparateXYZ'); L.new(uv, sep.inputs[0]); u, v = sep.outputs[0], sep.outputs[1]
        r = node('ShaderNodeNewGeometry').outputs['Random Per Island']
        g = mixc(v, kit._lin(p['glass'][0]), kit._lin(p['glass'][1]))
        g = mixc(math_('MULTIPLY', math_('SUBTRACT', r, .5), .22), g, (1, 1, 1))                      # some panes a little paler
        s = math_('SUBTRACT', math_('SUBTRACT', u, math_('MULTIPLY', v, .55)), math_('SUBTRACT', math_('MULTIPLY', r, 1.5), .2))   # streaks slide with the pane's number
        st = math_('ADD', math_('LESS_THAN', math_('ABSOLUTE', math_('SUBTRACT', s, .12)), .085), math_('MULTIPLY', math_('LESS_THAN', math_('ABSOLUTE', math_('SUBTRACT', s, .36)), .035), math_('LESS_THAN', r, .3)))
        st = math_('MULTIPLY', st, math_('LESS_THAN', r, .52))                                            # about half the panes have none
        g = mixc(math_('MULTIPLY', st, .42), g, (1, 1, 1))
        L.new(mixc(1, g, (.3, .3, .34), 'MULTIPLY'), bsdf.inputs['Base Color']); bsdf.inputs['Roughness'].default_value = .25
        L.new(g, bsdf.inputs['Emission Color']); bsdf.inputs['Emission Strength'].default_value = p['glow']; kit.MATS[spec] = m

def eave_walls(x0, y0, x1, y1, h, mat='plaster:wall.cream', z=0, style='plain', base='stone:trim.stone', base_h=.09, trim='paint:trim.cream', corner=.06, plate=.05, drop=.1):
    b = walls(x0, y0, x1, y1, h, mat, z, style, base, base_h, trim, 0, 0)
    cz = z + (base_h if base else 0)
    if trim and corner:
        for cx_, cy_ in ((x0, y1), (x1, y1), (x1, y0)): box(cx_, cy_, cz, corner + .035, corner + .035, z + h - drop - cz, trim, .008)
    if trim and plate: box(b.cx, b.cy, z + h - drop - plate, b.w + .04, b.d + .04, plate, trim, .008)
    return b

FLAG_CREAM, FLAG_GREEN = '#fff3cf', '#3ba55d'
def pennant(x, y, z, L=.36, H=.24, n=9, amp=.012):
    "Appletown's flag, hoist hanging down from (x, y, z), flying to screen-right: cream swallowtail, green edges, a red apple."
    d = Vector((1, -1, 0)).normalized(); pr = Vector((1, 1, 0)).normalized()
    def P(t, v): return Vector((x, y, z)) + d * (.012 + L * t) + pr * (amp * math.sin(t * 7.5) * (.3 + t)) + Vector((0, 0, -H * v - .04 * t * t + .01 * math.sin(t * 7.5 + 1)))
    def notch(t): return max(0, (t - .66) / .34) * .3               # the swallowtail: the two halves part towards the fly
    for i in range(n):
        t0, t1 = i / n, (i + 1) / n
        for sg in (0, 1):
            def V(t, k): n_ = notch(t); a, b = (0, .5 - n_) if sg == 0 else (.5 + n_, 1); return a + (b - a) * k
            e0, e1 = (0, .26) if sg == 0 else (.74, 1)
            prism([P(t0, V(t0, e0)), P(t1, V(t1, e0)), P(t1, V(t1, e1)), P(t0, V(t0, e1))], pr * .008, 'cloth:' + (FLAG_GREEN if sg == 0 else FLAG_CREAM))
            f0, f1 = (.26, 1) if sg == 0 else (0, .74)
            prism([P(t0, V(t0, f0)), P(t1, V(t1, f0)), P(t1, V(t1, f1)), P(t0, V(t0, f1))], pr * .008, 'cloth:' + (FLAG_CREAM if sg == 0 else FLAG_GREEN))
    c = P(.34, .5)
    with at(c.x + pr.x * .012, c.y + pr.y * .012, c.z + .004, rot=-45): icon('apple', H * .6)

def tri_pennant(x, y, z, col='accent.orange', L=.3, H=.2):
    d = Vector((1, -1, 0)).normalized(); pr = Vector((1, 1, 0)).normalized(); o = Vector((x, y, z))
    prism([o + d * .012, o + d * .012 - Vector((0, 0, H)), o + d * L - Vector((0, 0, H * .5 + .03))], pr * .01, 'cloth:' + C(col, 'accent'))

def small_bench(x, y, rot=0, w=.46, s=.76):
    with at(x, y, 0, rot, s): bench(0, 0, 0, w=w)

def dome(x, y, z, r, h=None, col='verdigris', n=12, ribs=True, finial=.2, rings=(.32, .62)):
    "A dome standing on z: n gores in two close tones with raised ribs on the joints and seam rings, a lantern knob and a gold finial."
    h = h or r; c = C(col, 'roof'); m = ('roof:' + c, 'roof:' + shade(c, -.1)); rib = 'roof:' + shade(c, .22); K = 7
    def P(a, k): t = k / K * math.pi / 2 * .93; return (x + math.cos(a) * r * math.cos(t), y + math.sin(a) * r * math.cos(t), z + h * math.sin(t))
    for i in range(n):
        a0, a1 = 6.2832 * i / n, 6.2832 * (i + 1) / n; vs = []; fs = []
        for k in range(K + 1): vs += [P(a0, k), P(a1, k)]
        for k in range(K): fs.append((2 * k, 2 * k + 1, 2 * k + 3, 2 * k + 2))
        mesh(vs + [(x, y, z), (x, y, z + h * math.sin(.93 * math.pi / 2))], fs + [(0, 1, 2 * K + 2), (2 * K, 2 * K + 1, 2 * K + 3)], m[i % 2])
        if ribs:
            for k in range(K): limb(P(a0, k), P(a0, k + 1), r * .045, r * .04, rib, 5, False)
    for q in rings:
        t = q * math.pi / 2 * .93; cyl(x, y, z + h * math.sin(t) - .008, r * math.cos(t) + .006, .016, 'roof:' + shade(c, -.2), n=n * 2)
    zt = z + h * math.sin(.93 * math.pi / 2); rt = r * math.cos(.93 * math.pi / 2)
    cyl(x, y, zt - .02, rt + .03, .05, WHITE, n=10); cyl(x, y, zt + .03, rt + .01, .05, rib, rt * .5, 10)
    if finial: cyl(x, y, zt + .07, .022, finial * .55, GOLD, .008, 6); ball(x, y, zt + .07 + finial * .32, finial * .2, GOLD, sub=2); ball(x, y, zt + .07 + finial * .62, finial * .11, GOLD, sub=1)
    return zt + .07 + finial * .7

def quoins(b, z0, z1, mat='stone:wall.stoneWarm', step=.1, big=.17, small=.11, th=.022):
    n = int((z1 - z0) / step)
    for cx_, cy_ in ((b.x0, b.y1), (b.x1, b.y1), (b.x1, b.y0)):
        for i in range(n): s = big if i % 2 == 0 else small; box(cx_, cy_, z0 + i * step, s + 2 * th, s + 2 * th, step - .014, mat, .008)

def beach_ball(x, y, z, r, cols=('accent.poppy', 'accent.white', 'accent.sun', 'accent.white', 'accent.sky', 'accent.white'), tilt=(.5, .45)):
    "A striped ball centred on (x, y, z); its pole leans towards the camera so the stripes read as a pinwheel."
    ax = Vector((tilt[0], tilt[1], 1)).normalized(); e1 = ax.cross(Vector((0, 0, 1))).normalized(); e2 = ax.cross(e1); n = len(cols); K = 6; S = 3
    def P(a, k): t = math.pi * k / K; return tuple(Vector((x, y, z)) + (ax * math.cos(t) + (e1 * math.cos(a) + e2 * math.sin(a)) * math.sin(t)) * r)
    for i in range(n):
        vs = []; fs = []
        for j in range(S + 1):
            a = 6.2832 * (i + j / S) / n
            for k in range(K + 1): vs.append(P(a, k))
        for j in range(S):
            for k in range(K): fs.append((j * (K + 1) + k, j * (K + 1) + k + 1, (j + 1) * (K + 1) + k + 1, (j + 1) * (K + 1) + k))
        mesh(vs, fs, 'paint:' + C(cols[i], 'accent'), True)
    p = Vector((x, y, z)) + ax * r; ball(p.x, p.y, p.z, r * .16, 'paint:accent.white', sub=1)

PAD = 4
_PADCODE = r'''
import sys, os, json, fcntl, glob
from PIL import Image
keep, img, pad, t0 = sys.argv[1], sys.argv[2], int(sys.argv[3]), float(sys.argv[4])
for p in sorted(glob.glob(os.path.join(keep, '*.png'))):
    if os.path.getmtime(p) < t0: continue
    name = os.path.basename(p)[:-4]; t, v = name.rsplit('_', 1); v = int(v)
    im = Image.open(p).convert('RGBA'); out = Image.new('RGBA', (im.width + 2 * pad, im.height + 2 * pad), (0, 0, 0, 0)); out.paste(im, (pad, pad))
    path = os.path.join(img, name + '.webp')
    with open(os.path.join(img, 'sprites.json'), 'a+') as f:
        fcntl.flock(f, fcntl.LOCK_EX); f.seek(0); d = json.loads(f.read()); e = d['sprites'][t]['variants'][v]
        if e['pw'] == im.width and e['ph'] == im.height:
            out.save(path, 'WEBP', quality=88, method=6, alpha_quality=95, exact=False)
            e.update(pw=out.width, ph=out.height, ax=e['ax'] + pad, ay=e['ay'] + pad, points={k: [q[0] + pad, q[1] + pad] for k, q in e['points'].items()}, bytes=os.path.getsize(path))
            f.seek(0); f.truncate(); f.write(json.dumps(d, indent=1, sort_keys=True)); print('PADDED %s %dx%d %d kB' % (name, out.width, out.height, e['bytes'] // 1024))
'''
def run(glass=True, **types):
    "kit.run, then PAD px of transparent margin round every sprite just rendered (the crop in post.py is tight to the art)."
    keep = os.environ.get('APPLETOWN_KEEP_PNG') or tempfile.mkdtemp(prefix='appletown_pad_'); os.environ['APPLETOWN_KEEP_PNG'] = keep; os.makedirs(keep, exist_ok=True); t0 = time.time() - 1
    def wrap(fn):
        def f(v):
            if glass: vary_glass()
            return fn(v)
        return f
    kit.run(**{k: (w, h, n, wrap(fn)) for k, (w, h, n, fn) in types.items()})
    r = subprocess.run([kit.PY, '-c', _PADCODE, keep, kit.IMG, str(PAD), str(t0)], capture_output=True, text=True); print(r.stdout.strip(), r.stderr.strip()[-600:], flush=True)
