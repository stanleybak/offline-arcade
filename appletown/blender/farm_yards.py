# SPRITES: coop:1 pasture:1 fold:1 apiary:1
# The four animal yards, WITHOUT animals (the game draws them wandering). Each marks the corners of the open rectangle
# the animals may walk in as 'yard0'..'yard3' (low x low y, high x low y, high x high y, low x high y) and its 'trough'.
# Coop (3x2): hen house on stilts with a round pop-hole, a ramp, nesting boxes and a weathervane under verdigris shingles; open trodden earth, white pickets.
# Pasture (3x3): a tall open cow byre of butter boards under russet shingles, water trough and pump on the left, hay rack, a shade tree and a salt lick,
# rail fence, gate at the front. Fold (3x3): a low stone hut under a thatched gable in the north corner, its open end to the sun; stone trough by the back wall,
# round hay feeder, a shearing stand, low dry-stone walls, a barred gate in the right-hand wall. Apiary (2x2): three painted hives, one under a small
# rose-shingled shelter, a straw skep, a bird bath, honey jars, sunflowers.
# The yards have no lawn of their own: the map's grass shows through, and only worn earth, straw and props are drawn on it.
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *
from farm_common import *
import kit as _kit

EARTH = '#cfa768'                      # trodden earth at gates, troughs and doors

def yard(x0, y0, x1, y1, z=0):
    for i, (x, y) in enumerate(((x0, y0), (x1, y0), (x1, y1), (x0, y1))): mark('yard%d' % i, x, y, z)

def coop(v):
    foot(3, 2)
    # trodden earth inside the fence, strewn with straw near the house
    ground_blob(.16, .16, 2.84, 1.84, '#dcb571', .008, 'plaster')        # one even tone of trodden earth: the detail is crisp and kept to the corners
    def scratch(x, y, a):                                                # a hen's scratch marks: three short grooves fanning from a point
        for da in (-.45, 0, .45): limb((x, y, .0085), (x + math.cos(a + da) * .075, y + math.sin(a + da) * .075, .0085), .009, .004, 'paint:#b98a4c', 4, False)
    for x, y, a in ((2.5, 1.5, .4), (2.62, 1.3, 1.2), (2.3, 1.68, 2.4), (1.5, 1.7, 1.9), (1.2, 1.5, .2), (2.66, .7, 2.8), (1.36, 1.1, 4.0)): scratch(x, y, a)
    for i in range(46):                                                  # grain scattered in the front corner by the water dish
        t = rnd(0, 1) ** 1.5 * .32; a = rnd(0, 6.28); ball(2.24 + math.cos(a) * t, 1.5 + math.sin(a) * t, .011, rnd(.008, .012), 'straw:' + pick(['#f6e2a0', '#c08a36', '#ecc864', '#fff3c4']), sx=1.5, sub=1)
    cyl(2.5, 1.52, 0, .1, .035, 'paint:roof.terracotta', .115, 12); cyl(2.5, 1.52, .034, .095, .006, 'paint:ground.water2', n=12); cyl(2.48, 1.505, .039, .04, .003, 'paint:ground.water1', n=8)   # the water dish
    for i in range(40): ball(rnd(1.7, 2.5), rnd(.5, .8), .012, rnd(.008, .012), 'straw:' + pick(['#f6e2a0', '#c08a36', '#ecc864']), sx=1.5, sub=1)     # spilt grain under the trough
    # the hen house on stilts in the north corner: yellow boards, red shingles, a round pop-hole with a ramp, a weathervane
    z0 = .3; b = walls(.24, .2, .98, .86, .44, 'board:wall.boardYellow', z=z0, style='board', base=None, trim='paint:trim.white', corner=.05, plate=.04)
    box(b.cx, b.cy, z0 - .04, b.w + .05, b.d + .05, .045, 'wood:trim.woodLight', .008)
    for xx in (b.x0 + .05, b.x1 - .05):
        for yy in (b.y0 + .05, b.y1 - .05): box(xx, yy, 0, .055, .055, z0, 'wood:trim.wood', .008)
    limb((b.x0 + .05, b.y1 - .05, .04), (b.x1 - .05, b.y1 - .05, z0 - .04), .014, .014, 'wood:trim.wood', 5); limb((b.x1 - .05, b.y1 - .05, .04), (b.x1 - .05, b.y0 + .05, z0 - .04), .014, .014, 'wood:trim.wood', 5)
    r = roof_gable(b, rise=.34, axis='y', col='verdigris', style='shingle', trim='paint:trim.white', over=.1, over_end=.1, end_boards=True, ridge=.03)
    weathervane(b.cx, b.y1 - .06, r.ridge_z, .3)
    with on(b, 'L', .26, 0):
        limb((0, .0, .16), (0, .024, .16), .135, .135, 'paint:trim.white', 16, False); limb((0, .02, .16), (0, .03, .16), .1, .1, 'paint:#3a2418', 14, False)
        box(0, .04, .0, .3, .09, .025, 'paint:trim.white', .005)
        prism([(-.1, .06, .01), (.1, .06, .01), (.1, .62, -z0 + .01), (-.1, .62, -z0 + .01)], (0, 0, .022), 'wood:wall.woodPale')         # the ramp, with cleats
        for i in range(6): t = (i + .6) / 6.4; box(0, .06 + .56 * t, .01 + (-z0) * t + .022, .2, .022, .016, 'wood:trim.woodLight', .003)
    window(b, 'L', .56, .12, w=.13, h=.14, frame='paint:trim.white', bars=(1, 1), sill=None)
    with on(b, 'L', b.w / 2, .47): icon('egg', .1)
    with on(b, 'R', b.d / 2, 0):                                         # nesting boxes: a lean-to with a hinged lid and three round holes
        box(0, .1, .04, .52, .2, .17, 'board:wall.boardYellow', .008)
        prism([(-.28, 0, .3), (.28, 0, .3), (.28, .24, .2), (-.28, .24, .2)], (0, 0, .025), 'roof:' + C('roof.verdigris'))
        for i in (-1, 0, 1): limb((i * .16, .19, .125), (i * .16, .204, .125), .05, .05, 'paint:#3a2418', 10); ball(i * .16, .2, .1, .03, 'straw:roof.straw', sy=.3, sz=.6, sub=1)
        for sx in (-1, 1): limb((sx * .24, .18, -z0 + .0), (sx * .24, .18, .05), .016, .016, 'wood:trim.wood', 5)
    # grain trough along the back fence, a heap of straw with litter around it, a water can, a basket of eggs
    trough(1.95, .34, 0, L=.7, w=.22, h=.11, fill='feed')
    hay_heap(1.5, .66, .2, .15); straw_litter(12, 1.2, .5, 1.9, 1.0); hay_bale(.26, 1.6, 82)
    basket(1.1, .24, .07, '#fff6e0')
    cyl(2.72, .3, 0, .06, .13, 'metal:#9fb4c8', .05, 10); limb((2.74, .3, .1), (2.86, .3, .17), .014, .01, 'metal:#9fb4c8', 5); limb((2.68, .3, .13), (2.72, .3, .2), .008, .008, 'metal:#7f8da0', 4)
    # white pickets all round, a gate ajar on the sunny side
    lo, hx, hy = .07, 2.93, 1.93
    fence([(1.9, hy), (lo, hy), (lo, lo), (hx, lo), (hx, hy), (2.3, hy)], h=.21)
    gate(1.9, hy, 0, w=.4, open_=30, h=.2)
    bush(.25, 1.25, .11, flowers='accent.sun')
    grass(6, .12, 1.0, .5, 1.85, avoid=[(.1, 1.45, .42, 1.78)]); grass(9, 1.0, 1.78, 1.85, 1.88); grass(7, 2.74, .5, 2.88, 1.5); grass(6, 1.2, .12, 2.6, .2); grass_at(2.82, 1.84, 4, .05); grass_at(2.84, .16, 4, .05); grass_at(2.3, 1.86, 3, .04); flower_clump(2.74, 1.74, 'accent.white', 5, .06); flower_clump(.62, 1.8, 'accent.sun', 5, .06)
    mark('door', .5, 1.62, 0); yard(1.3, .56, 2.78, 1.76); pad_frame(3.25, 2.25)

def cow_shed(x0, y0, x1, y1, h=.66, col='#ffe2a6', trim='paint:#4f9448'):
    "A tall open-fronted byre: three boarded walls, posts along the open sunny side, a bed of straw. Returns the Body."
    m = 'board:' + C(col); t = .06; b = Body(x0, y0, x1, y1, 0, h, m); inside = 'paint:#9a7a58'
    box((x0 + x1) / 2, (y0 + y1) / 2, 0, x1 - x0, y1 - y0, .03, 'straw:roof.straw', .004)
    for i in range(36):
        x, y, a, l = rnd(x0 + .1, x1 - .1), rnd(y0 + .2, y1 + .05), rnd(0, 3.14), rnd(.03, .06)
        limb((x - math.cos(a) * l, y - math.sin(a) * l, .034), (x + math.cos(a) * l, y + math.sin(a) * l, .037), .005, .005, 'straw:' + C(pick(STRAW[1:])), 4, False)
    box((x0 + x1) / 2, y0 + t / 2, 0, x1 - x0, t, h, inside, .004)                               # back wall, warm shadow inside
    box(x0 + t / 2, (y0 + y1) / 2, 0, t, y1 - y0, h, inside, .004)
    rb = Body(x1 - t, y0, x1, y1, 0, h, m); box(rb.cx, rb.cy, 0, t, y1 - y0, h, 'paint:' + shade(C(col), -.38), .004)
    with on(rb, 'R', 0, 0):
        n = round((y1 - y0) / .115); bw = (y1 - y0) / n
        for i in range(n): box((i + .5) * bw, .008, .05, bw - .012, .03, h - .05, m, .006)
        box((y1 - y0) / 2, .01, 0, y1 - y0 + .02, .04, .08, 'stone:wall.stoneWarm', .008)
    box(x0 + t / 2, y1 - .02, 0, t + .02, .04, h, m, .006)
    for xx in (x0 + .04, (x0 + x1) / 2, x1 - .04): box(xx, y1 - .04, 0, .075, .075, h, trim, .008)
    box((x0 + x1) / 2, y1 - .04, h - .1, x1 - x0, .06, .1, trim, .008)
    for xa, xb in ((x0 + .04, (x0 + x1) / 2), ((x0 + x1) / 2, x1 - .04)):                       # corner braces
        limb((xa + .03, y1 - .04, h - .26), (xa + .2, y1 - .04, h - .1), .016, .016, trim, 5); limb((xb - .03, y1 - .04, h - .26), (xb - .2, y1 - .04, h - .1), .016, .016, trim, 5)
    box((x0 + x1) / 2 - .02, y0 + t + .09, .03, (x1 - x0) * .8, .14, .1, 'wood:wall.wood', .01)   # the manger along the back wall
    return b

def pasture(v):
    foot(3, 3)
    green = 'paint:#4f9448'; wall = '#ffe2a6'; russet = '#9e6040'      # warm butter boards; the roof is the palette's cocoa lifted towards russet, so it stands out from grass
    ground_blob(.5, .98, 1.4, 1.46, EARTH, .008, 'soil', 18, .12); ground_blob(1.14, 2.42, 1.86, 2.9, EARTH, .008, 'soil', 18, .12); ground_blob(.16, 1.3, .66, 2.3, EARTH, .008, 'soil', 18, .1)
    earth_strip([(1.9, 2.8), (2.8, 2.8), (2.8, 1.2)], .09); earth_strip([(.2, 2.8), (1.1, 2.8)], .09)             # the cows' track along the inside of the fence
    b = cow_shed(.26, .22, 1.56, 1.02, .68, wall)
    r = roof_gable(b, rise=.38, axis='x', col=russet, style='shingle', trim='paint:trim.cream', over=.16, over_end=.12, wall='board:' + wall, end_boards=True, ridge=0)
    box(b.cx, b.cy, r.ridge_z - .005, b.w + .3, .06, .05, 'paint:trim.cream', .012)                                  # a cream ridge board
    for sg, ye in ((1, b.y1 + .16), (-1, b.y0 - .16)): box(b.cx, ye, b.z1 - .38 / (b.d / 2) * .16 - .075, b.w + .26, .035, .085, 'paint:trim.cream', .01)   # deep cream eave boards
    window(Body(b.x0, b.y0, b.x1, b.y1, 0, b.h), 'R', .4, .28, w=.22, h=.2, frame=green, sill=green, shutters='#4f9448')
    # water trough and its pump by the west fence, the hay rack in the east corner, tied bales, milk churns by the shed
    trough(.36, 1.84, 90, L=.66, w=.26, h=.16, mat='wood:wall.wood', fill='water')
    iron, hi = 'paint:trim.iron', 'paint:#6c7c96'
    cyl(.36, 1.4, 0, .05, .03, hi, n=8); box(.36, 1.4, .03, .055, .055, .3, iron, .008); cyl(.36, 1.4, .33, .04, .03, hi, .02, 8)
    limb((.36, 1.42, .27), (.36, 1.53, .25), .018, .014, iron, 6); limb((.36, 1.53, .25), (.36, 1.54, .21), .014, .014, hi, 5); limb((.36, 1.38, .33), (.36, 1.25, .42), .012, .012, hi, 5); ball(.36, 1.25, .42, .018, iron, sub=1)
    hay_rack(2.36, .42, 0, L=.7)
    hay_bale(1.8, .32, 4); hay_bale(1.82, .34, -8, z=.17)
    churn(1.72, .98, .85); churn(1.86, 1.08, .75)
    # the pasture's own landmarks: a shade tree in the west corner (its shadow falls into the yard) and a salt lick on a post by the east fence
    seed(41); tree(.46, 2.5, h=1.2, r=.4, fruit=None, tones=('leaf.dark', 'leaf.mid', 'leaf.light'), masses=5)
    cyl(2.7, 1.62, 0, .045, .2, 'wood:leaf.trunk', .04, 8); box(2.7, 1.62, .2, .17, .17, .025, 'wood:wall.woodPale', .006); box(2.7, 1.62, .225, .12, .12, .1, 'paint:#fbd9d2', .02, 12)
    # rail fence all round, a gate on the sunny side
    lo, hi_ = .07, 2.93
    fence([(1.26, hi_), (lo, hi_), (lo, lo), (hi_, lo), (hi_, hi_), (1.74, hi_)], kind='rail', h=.27)
    gate(1.26, hi_, 0, w=.48, kind='rail', open_=28, h=.25)
    bush(2.74, .3, .12)
    # grass kept to the fence line and the feet of things; the middle stays clear for the cows
    grass(7, .7, 2.5, 1.1, 2.86); grass(9, 1.9, 2.62, 2.86, 2.86); grass(10, 2.58, .8, 2.86, 2.6, avoid=[(2.55, 1.45, 2.9, 1.8)]); grass(6, 1.7, .14, 2.86, .3); grass(4, .12, 1.05, .3, 1.35)
    grass_at(2.0, .62, 3); grass_at(2.7, .62, 3); grass_at(1.98, 1.14, 3); grass_at(.56, 2.24, 3); grass_at(2.7, 1.74, 3, .05); grass_at(.5, 2.62, 4, .1)
    flower_clump(2.7, 2.2, 'accent.sun', 7, .08); flower_clump(.2, 2.2, 'accent.white', 6, .07); flower_clump(2.3, 2.76, 'accent.white', 6, .07); flower_clump(2.72, 1.1, 'accent.sun', 5, .06); flower_clump(.86, 2.76, 'accent.sun', 6, .07)
    mark('door', .91, 1.2, 0); yard(.76, 1.24, 2.5, 2.6); pad_frame(3.25, 3.25)

def sheep_hut(x0, y0, x1, y1, h=.44, rise=.44):
    "The sheep's shelter: a low dry-stone hut under a steep thatched gable, ridge along y, its whole sunny gable end open between timber posts. Marks 'door'."
    st = 'stonewall:wall.stoneWarm'; wd = 'wood:trim.woodLight'; t = .1; cxm = (x0 + x1) / 2; b = Body(x0, y0, x1, y1, 0, h, st)
    box(cxm, y0 + t / 2, 0, x1 - x0, t, h, st, .01)                                                 # back wall
    for xx in (x0 + t / 2, x1 - t / 2): box(xx, (y0 + y1) / 2 - .03, 0, t, y1 - y0 - .06, h, st, .01)         # side walls
    box(cxm, (y0 + y1) / 2, 0, x1 - x0 - .04, y1 - y0 - .04, .02, 'straw:roof.straw', .004)
    box(cxm, y0 + t + .01, .0, x1 - x0 - 2 * t, .02, h + rise * .7, 'paint:#5a3c28', 0)             # the warm dark of the inside
    r = roof_gable(b, rise=rise, axis='y', col='straw', style='thatch', trim='wood:trim.wood', over=.13, over_end=.1, wall='paint:#5a3c28', ridge=0)
    for xx in (x0 + .04, x1 - .04): box(xx, y1 - .04, 0, .08, .08, h, wd, .01)                      # the open end: two posts, a tie beam, a king post and braces
    box(cxm, y1 - .04, h - .07, x1 - x0, .07, .08, wd, .01); box(cxm, y1 - .04, h, .06, .06, rise - .1, wd, .008)
    for sg in (-1, 1): limb((cxm + sg * (x1 - x0) * .42, y1 - .04, h + .02), (cxm, y1 - .04, h + rise - .14), .022, .022, wd, 5)
    dk = 'roof:' + shade(C('roof.straw'), -.22)
    _kit._ridge(Vector((cxm, y0 - .12, r.ridge_z + .03)), Vector((cxm, y1 + .12, r.ridge_z + .03)), dk, .075, .1)       # a fat darker ridge roll, pegged down
    for i in range(6): yy = y0 - .04 + (y1 - y0 + .08) * i / 5; limb((cxm - .09, yy, r.ridge_z - .02), (cxm + .09, yy, r.ridge_z - .02), .012, .012, 'wood:trim.wood', 4)
    k = rise / ((x1 - x0) / 2)
    for sg in (-1, 1):                                                                              # a darker, trimmed eave course on each slope
        xa, xb = (x1 + .135, x1 + .01) if sg > 0 else (x0 - .135, x0 - .01); za, zb = h - k * .135 + .045, h - k * .01 + .05
        slab([(xa, y0 - .11, za), (xa, y1 + .11, za), (xb, y1 + .11, zb), (xb, y0 - .11, zb)], .03, dk)
    # a patch of fresh pale straw on the slope we see, and a sag pegged with two hazel rods
    def zs(x): return r.zat(x, (y0 + y1) / 2) + .05
    xa, xb = x1 - .36, x1 - .12; ya, yb = y0 + .3, y0 + .62
    slab([(xa, ya, zs(xa)), (xa, yb, zs(xa)), (xb, yb + .03, zs(xb)), (xb, ya - .02, zs(xb))], .022, 'roof:#f6e08f')
    for xx in (xa + .05, xb - .04): limb((xx, ya - .04, zs(xx) + .03), (xx, yb + .05, zs(xx) + .03), .01, .01, 'wood:trim.wood', 4)
    strands(40, cxm, y1 + .16, .0, (x1 - x0) * .4, .16, .03, L=.1)
    mark('door', cxm, y1 + .3, 0)
    return b

def fold(v):
    foot(3, 3)
    ground_blob(2.36, 1.62, 2.86, 2.34, '#c49a62', .008, 'soil', 18, .12); ground_blob(1.44, .5, 2.36, .86, EARTH, .008, 'soil', 18, .12); ground_blob(.4, 1.34, 1.1, 1.86, EARTH, .009, 'soil', 18, .12)
    earth_strip([(1.2, 2.74), (2.74, 2.74), (2.74, 2.4)], .1)           # the sheep's track along the inside of the wall
    # the hut stands in the north corner with its long side down the left wall and its open end to the sun
    sheep_hut(.3, .28, 1.12, 1.3)
    straw_floor(.34, 1.3, 1.08, 1.6, .011)
    # the stone trough by the back wall, the round hay feeder by the right wall
    trough(1.9, .42, 0, L=.74, w=.28, h=.17, mat='stone:wall.stone', fill='water', legs=False, wall=.05)
    hay_ring(2.5, 1.06, r=.23, h=.26)
    # the fold's own landmark, the shearing stand in the west corner: a low board platform, a stool, a basket of fleece, a tied bale, the shepherd's crook
    px, py = .56, 2.36
    box(px, py, 0, .62, .5, .05, 'wood:wall.wood', .008)
    for i in range(5): box(px - .31 + .62 * (i + .5) / 5, py, .05, .62 / 5 - .012, .5, .014, 'wood:wall.woodPale', .004)
    with at(0, 0, .064):
        cyl(px + .14, py - .1, .13, .08, .025, 'wood:wall.woodPale', n=10)
        for k in range(3): a = k * 2.094; limb((px + .14 + math.cos(a) * .045, py - .1 + math.sin(a) * .045, .13), (px + .14 + math.cos(a) * .08, py - .1 + math.sin(a) * .08, 0), .013, .011, 'wood:trim.wood', 5)
        fleece_basket(px - .14, py + .08, .1)
        fleece(px + .16, py + .14, .05, '#fffaf0')
    wool_bale(.3, 1.92, 86, s=.85)
    limb((.22, 2.74, 0), (.17, 2.62, .6), .014, .012, 'wood:trim.woodLight', 5); limb((.17, 2.62, .6), (.2, 2.6, .67), .012, .012, 'wood:trim.woodLight', 5); limb((.2, 2.6, .67), (.26, 2.6, .64), .012, .01, 'wood:trim.woodLight', 5)
    # low dry-stone walls all round in warm stone, a barred wooden gate standing ajar in the right-hand wall, boulders and gorse
    lo, hi = .09, 2.91; kw = dict(h=.15, w=.09, col='wall.stoneWarm')
    stone_wall([(hi, 1.7), (hi, lo)], **kw); stone_wall([(hi, lo), (lo, lo)], **kw); stone_wall([(lo, lo), (lo, hi)], **kw); stone_wall([(lo, hi), (hi, hi)], **kw); stone_wall([(hi, hi), (hi, 2.26)], **kw)
    bar_gate(hi, 2.26, -90, w=.56, h=.27, open_=13)
    rock(1.3, .3, .09); rock(1.42, .36, .055); rock(2.68, 2.72, .07); bush(2.68, .32, .12, flowers='accent.sun')
    grass(10, 1.1, 2.62, 2.5, 2.82); grass(5, 2.62, 1.36, 2.8, 1.6); grass(4, 2.6, 2.46, 2.8, 2.8); grass_at(2.2, 1.3, 3); grass_at(1.3, .5, 4); grass_at(2.4, .5, 3); grass_at(1.26, 1.2, 3); grass_at(.98, 2.2, 3)
    flower_clump(1.5, 2.72, 'accent.violet', 7, .08); flower_clump(1.0, 2.74, 'accent.pink', 6, .07); flower_clump(2.7, 1.5, 'accent.white', 6, .07); flower_clump(2.46, .3, 'accent.violet', 5, .06); flower_clump(2.3, 2.74, 'accent.white', 5, .06); flower_clump(.24, 1.6, 'accent.pink', 5, .06)
    yard(1.26, .86, 2.2, 2.56); pad_frame(3.25, 3.25)

def skep(x, y, z=0, r=.11):
    "A straw bee skep: coiled rings of straw in a dome, a little dark doorway facing local +y."
    n = 6
    for i in range(n):
        t = i / n; rr = r * math.cos(t * math.pi / 2) ** .7; cyl(x, y, z + i * r * .26, rr + .008, r * .27, 'straw:' + C(('#e2b955', '#cfa043')[i % 2]), max(.02, r * math.cos((i + 1) / n * math.pi / 2) ** .7 + .004), 12)
    ball(x, y, z + n * r * .26, .022, 'straw:#cfa043', sub=1); box(x, y + r * .96, z + .012, .05, .03, .04, 'paint:#3a2418', .008)

def honey_stand(x, y, rot=0):
    "A little table of honey jars with cloth lids, and a wooden dipper."
    with at(x, y, 0, rot):
        for sx in (-1, 1):
            for sy in (-1, 1): box(sx * .13, sy * .07, 0, .03, .03, .16, 'wood:trim.woodLight', .004)
        box(0, 0, .16, .34, .2, .025, 'wood:wall.woodPale', .006)
        for xx, yy, s_ in ((-.1, .01, 1.0), (.0, -.02, 1.15), (.1, .02, .95), (.05, .065, .8)):
            cyl(xx, yy, .185, .038 * s_, .07 * s_, 'fruit:#f2a01e', n=10); cyl(xx, yy, .185 + .07 * s_, .042 * s_, .016, 'cloth:' + C(pick(['accent.white', 'accent.poppy'])), n=10)

def apiary(v):
    foot(2, 2)
    ground_blob(.74, 1.36, 1.3, 1.9, EARTH, .007, 'soil', 16, .15)                       # the trodden way in from the gate
    # three hives, each its own colour, entrances towards the sun: a blue one under a small low shelter, an orange one and a tall yellow one in the open
    sx0, sx1, sy0, sy1, zf, zb = .52, 1.0, .3, .7, .56, .68; wd = 'wood:wall.woodPale'
    shadow_cap(.53)                                                      # the little roof casts no shadow, so the hive under it stays in the sun
    for xx in (sx0, sx1):
        box(xx, sy0, 0, .065, .065, zb, wd, .01); box(xx, sy1, 0, .065, .065, zf, wd, .01)
        limb((xx, sy0, zb - .02), (xx, sy1, zf - .02), .026, .026, wd, 5); limb((xx, sy1 - .01, zf - .22), (xx, sy1 - .2, zf - .04), .018, .018, wd, 5)
    for zz in (.22, .5): box((sx0 + sx1) / 2, sy0, zz, sx1 - sx0, .03, .06, wd, .006)       # back rails
    limb((sx0, sy1, zf - .03), (sx1, sy1, zf - .03), .026, .026, wd, 5)
    k = (zb - zf) / (sy1 - sy0); A, B, B2, A2 = (sx0 - .12, sy1 + .1, zf + .02 - k * .1), (sx1 + .12, sy1 + .1, zf + .02 - k * .1), (sx1 + .12, sy0 - .08, zb + .02 + k * .08), (sx0 - .12, sy0 - .08, zb + .02 + k * .08)
    slab([A, B, B2, A2], -.03, UNDER); _kit._tile_face(A, B, B2, A2, 'roof:' + C('roof.rose'), 'shingle'); box((sx0 + sx1) / 2, sy1 + .105, A[2] - .045, sx1 - sx0 + .26, .026, .05, 'paint:trim.cream', .006)
    hive(.75, .52, '#5aa8e6', rot=4, supers=2, band='accent.white')
    hive(1.36, .72, 'accent.orange', rot=-6, supers=2, lid='paint:#fff3d0')
    hive(.42, 1.2, 'accent.sun', rot=-8, supers=3)
    for i, (x, y) in enumerate(((.42, 1.2), (.75, .52), (1.36, .72))): mark('hive%d' % i, x, y + .16, .15)
    # a straw skep on a stump, the bees' stone bird bath brimming with blue water, a stand of honey jars by the gate
    cyl(1.62, 1.08, 0, .11, .13, 'wood:leaf.trunk', .1, 9); cyl(1.62, 1.08, .13, .1, .012, 'wood:wall.woodPale', n=9); skep(1.62, 1.08, .14, .11)
    dx, dy = 1.06, 1.24
    cyl(dx, dy, 0, .09, .03, 'stone:wall.stone', .07, 10); cyl(dx, dy, .03, .045, .11, 'stone:wall.stone', .04, 9); cyl(dx, dy, .14, .08, .05, 'stone:wall.stone', .16, 14)
    cyl(dx, dy, .19, .16, .03, 'stone:' + shade(C('wall.stone'), .12), .165, 14); cyl(dx, dy, .215, .13, .008, 'paint:ground.water2', n=14); cyl(dx - .03, dy - .03, .222, .06, .003, 'paint:ground.water1', n=10)
    mark('trough', dx, dy, .22)
    honey_stand(1.56, 1.62, -8)
    # flowers: big sunflowers by the left fence, clumps of one colour each along the front and right
    sunflower(1.76, .36, .66, 45); sunflower(1.8, .62, .5, 40); sunflower(1.52, .26, .74, 48); sunflower(.18, .86, .5, 35)
    flower_clump(.3, 1.76, 'accent.poppy', 7, .08, .12); flower_clump(.62, 1.8, 'accent.white', 6, .07); flower_clump(1.36, 1.82, 'accent.pink', 6, .07, .11); flower_clump(1.78, 1.3, 'accent.poppy', 6, .07, .11); flower_clump(1.8, .84, 'accent.violet', 6, .07); flower_clump(.8, 1.52, 'accent.white', 5, .06)
    flower_clump(1.1, .9, 'accent.pink', 5, .06); flower_clump(.74, .98, 'accent.violet', 5, .06)
    bush(.2, .56, .11, flowers='accent.pink')
    # one picket fence round three sides with a little gate at the front; the stepping stones lead in from the gate
    fence([(.07, .5), (.07, 1.93), (.82, 1.93)], h=.17); fence([(1.2, 1.93), (1.93, 1.93), (1.93, .5)], h=.17)
    gate(.82, 1.93, 0, w=.38, open_=35, h=.17)
    stepping_stones([(1.0, 1.84), (1.02, 1.62), (1.04, 1.46)], r=.07)
    grass(6, .15, 1.4, .6, 1.7); grass(6, 1.2, .9, 1.8, 1.5, avoid=[(1.4, .9, 1.8, 1.3)]); grass(5, .6, .9, 1.4, 1.1); grass(4, 1.1, .2, 1.4, .44); grass(5, 1.6, 1.4, 1.86, 1.86)
    yard(.34, .8, 1.66, 1.62); pad_frame(2.25, 2.25)

run(coop=(3, 2, 1, coop), pasture=(3, 3, 1, pasture), fold=(3, 3, 1, fold), apiary=(2, 2, 1, apiary))
