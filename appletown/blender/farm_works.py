# SPRITES: mill:1 loom:1
# Mill (2x2, the feed mill): a tall eight-sided tapered tower of warm boards on a stone base, a gallery with a chunky
# railing, and a rounded boat-shaped cap in terracotta shingles. The wind shaft ends in a clean iron hub on the sunny side.
# NO sails: the game draws them turning in the plane of the left wall around the marked point
# 'hub'. Loom (2x2, the weaving shed): a timber shed with a pent-roofed porch, a loom with a bright warp, a spinning
# wheel, wool bales and a line of dyed cloth.
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *
from farm_common import *
import kit as _kit

def dome_cap(cx, cy, z0, rx, ry, H, col='terracotta', rows=7, n=20):
    "The mill's cap: a rounded, boat-shaped dome (longer along y, the wind shaft's axis) of stepped shingle courses with a flared eave, a cream curb and a gold finial."
    c = C(col, 'roof')
    def ring(z, fx, fy, k): a = k * 2 * math.pi / n; return (cx + math.cos(a) * rx * fx, cy + math.sin(a) * ry * fx, z)
    def prof(t): return 1.1 - .1 * (t / .1) if t < .1 else (.5 * (1 + math.cos(math.pi * (t - .1) / .9))) ** .62      # flared eave, round shoulders, then an ogee curve up to the point
    vs = [ring(z0 - .05, 1.06, 1, k) for k in range(n)] + [ring(z0 + .01, 1.06, 1, k) for k in range(n)]
    mesh(vs, [list(range(n)), list(range(n, 2 * n))] + [[k, (k + 1) % n, n + (k + 1) % n, n + k] for k in range(n)], 'paint:trim.cream', True)
    for i in range(rows):
        t0, t1 = i / rows, min(1, (i + 1.3) / rows); za, zb = z0 + H * t0 ** .9, z0 + H * t1 ** .9
        fa, fb = prof(t0) + .05, max(.03, prof(t1))
        for k in range(n):                                              # each shingle its own piece, so the courses get the kit's tile-to-tile variation
            if (k + i) % 2 == 0 and i < rows - 1:
                k2 = k + 2; vs = [ring(za, fa, 1, k), ring(za, fa, 1, k + 1), ring(za, fa, 1, k2), ring(zb, fb, 1, k2), ring(zb, fb, 1, k + 1), ring(zb, fb, 1, k)]
                vi = [(cx + (v[0] - cx) * .9, cy + (v[1] - cy) * .9, v[2] - .012) for v in vs]
                mesh(vs + vi, [(0, 1, 4, 5), (1, 2, 3, 4), (6, 7, 10, 11), (7, 8, 9, 10), (0, 1, 7, 6), (1, 2, 8, 7), (3, 4, 10, 9), (4, 5, 11, 10), (0, 5, 11, 6), (2, 3, 9, 8)], 'roof:' + c, False)
        if i == rows - 1:
            vs = [ring(za, fa, 1, k) for k in range(n)] + [(cx, cy, z0 + H)]; mesh(vs, [list(range(n))] + [(k, (k + 1) % n, n) for k in range(n)], 'roof:' + shade(c, -.12), True)
    cyl(cx, cy, z0 + H - .03, .05, .05, 'paint:trim.cream', .03, 8); cyl(cx, cy, z0 + H + .02, .018, .1, 'paint:trim.gold', .01, 6); ball(cx, cy, z0 + H + .14, .04, 'paint:trim.gold', sub=2)
    return z0 + H

def mill(v):
    foot(2, 2)
    cx, cy, N = 1.0, .9, 8; R0, R1, HT, ZB, ZG = .58, .36, 1.74, .38, .82
    shadow_cap(1.7)                                                  # the cap and the top of the tower cast no ground shadow: the shadow stays about one tile long
    board = '#ecc88c'; trim = 'paint:trim.cream'
    def rad(z): return R0 + (R1 - R0) * z / HT
    ap = math.cos(math.pi / N)                                       # face distance / corner distance
    # stone base, then the boarded tower: overlapping clapboards on each face, cream corner boards
    frustum(cx, cy, 0, ZB, rad(0) + .04, rad(ZB) + .04, N, 'stonewall:wall.stoneWarm'); frustum(cx, cy, ZB - .01, ZB + .04, rad(ZB) + .065, rad(ZB) + .05, N, 'stone:trim.stone')
    frustum(cx, cy, ZB, HT, rad(ZB) - .005, rad(HT) - .005, N, 'paint:' + shade(board, -.38))
    rows = round((HT - ZB) / .095); dz = (HT - ZB) / rows
    for k in range(N):
        for i in range(rows):
            za, zb = ZB + i * dz, ZB + (i + 1) * dz + .012
            slab([ring_pt(cx, cy, rad(za) + .03, k, N, za), ring_pt(cx, cy, rad(za) + .03, k + 1, N, za), ring_pt(cx, cy, rad(zb) + .004, k + 1, N, zb), ring_pt(cx, cy, rad(zb) + .004, k, N, zb)], -.03, 'board:' + board)
        limb(ring_pt(cx, cy, rad(ZB) + .028, k, N, ZB + .03), ring_pt(cx, cy, rad(HT) + .024, k, N, HT), .03, .026, trim, 6)
    # the gallery: a plank deck on brackets with a railing
    rg = rad(ZG) + .2
    frustum(cx, cy, ZG, ZG + .035, rg, rg, N, 'wood:wall.woodPale'); frustum(cx, cy, ZG - .03, ZG, rg - .03, rg - .03, N, 'wood:trim.woodLight')
    for k in range(N):
        p, q = ring_pt(cx, cy, rg - .025, k, N, ZG + .03), ring_pt(cx, cy, rg - .025, k + 1, N, ZG + .03)
        limb(ring_pt(cx, cy, rad(ZG - .2), k, N, ZG - .2), ring_pt(cx, cy, rg - .05, k, N, ZG - .02), .018, .018, 'wood:trim.wood', 5)
        box(p[0], p[1], ZG + .03, .06, .06, .2, trim, .01, 22.5 + k * 45); ball(p[0], p[1], ZG + .25, .034, trim, sub=1)        # chunky posts with ball tops and one stout rail
        limb((p[0], p[1], ZG + .17), (q[0], q[1], ZG + .17), .026, .026, trim, 6, False)
    # the cap: a timber curb, then the rounded shingled cap; the wind shaft comes out of a boarded hatch in its sunny end and ends in a clean iron hub
    zc = HT; W = rad(HT) + .09; RY = W * 1.28
    cyl(cx, cy, zc - .03, rad(HT) + .07, .09, 'wood:trim.woodLight', n=16)
    dome_cap(cx, cy, zc + .07, W, RY, .62, 'terracotta', rows=8)
    hz = zc + .25; hy = cy + RY + .16; iron = 'paint:trim.iron'
    box(cx, cy + RY - .1, hz - .12, .3, .24, .24, 'board:wall.woodPale', .012); box(cx, cy + RY - .08, hz + .12, .36, .3, .035, 'paint:trim.cream', .01)      # the shaft hatch
    limb((cx, cy + RY - .05, hz), (cx, hy - .04, hz), .055, .05, 'wood:trim.wood', 10)
    limb((cx, hy - .06, hz), (cx, hy + .01, hz), .1, .095, iron, 14, False); limb((cx, hy + .01, hz), (cx, hy + .03, hz), .062, .05, 'paint:#66768f', 12, False); ball(cx, hy + .035, hz, .034, 'paint:trim.gold', sub=2)
    mark('hub', cx, hy, hz)
    # the door in its stone case on the sunny face; windows on the shaded and the middle faces, above the gallery
    yd = cy + (rad(0) + .04) * ap + .03
    dc = Body(cx - .25, cy + .3, cx + .25, yd, 0, .56, 'stonewall:wall.stoneWarm')
    box(dc.cx, dc.cy, 0, dc.w, dc.d, dc.h, 'stonewall:wall.stoneWarm', .01); box(dc.cx, dc.cy, dc.h, dc.w + .06, dc.d + .04, .04, 'stone:trim.stone', .01)
    door(dc, 'L', .25, w=.28, h=.42, col='door.green', steps=1, frame=trim)
    with at(cx, cy, 0, rot=-45):                                      # the face that looks straight at the viewer
        z, w, h = 1.2, .17, .22; f = Body(-.14, 0, .14, (rad(z) + .03) * ap + .012, 0, 2); box(0, f.y1 - .05, z - .05, w + .09, .1, h + .1, trim, .008)
        window(f, 'L', .14, z, w=w, h=h, frame=trim, bars=(1, 1), sill=None)
    z, w, h = 1.2, .17, .22; f = Body(0, cy - .14, cx + (rad(z) + .03) * ap + .012, cy + .14, 0, 2); box(f.x1 - .05, cy, z - .05, .1, w + .09, h + .1, trim, .008)
    window(f, 'R', .14, z, w=w, h=h, frame=trim, bars=(1, 1), sill=None)
    # the yard: sacks of grain and flour, millstones leaning on the base, a barrel, wheat, flowers
    paving(cx - .22, yd + .12, cx + .22, 1.94, col='ground.dirt', size=.17)
    limb((1.69, .78, .17), (1.76, .78, .16), .17, .17, 'stone:wall.stone', 14, False); limb((1.755, .78, .16), (1.775, .78, .16), .045, .045, 'paint:#5a4a40', 8)
    limb((1.72, .98, .13), (1.8, 1.0, .12), .13, .13, 'stone:wall.stoneBlue', 14, False); limb((1.795, 1.0, .12), (1.815, 1.0, .12), .035, .035, 'paint:#5a4a40', 8)
    sack(1.42, 1.56, .95); sack(1.58, 1.46, .9, '#e3cf9a'); sack(1.6, 1.68, .8, '#cdb37a'); barrel(1.78, 1.36, .09, .22)
    flour_sack(.5, 1.6, .95, 'accent.poppy'); flour_sack(.36, 1.46, .9, 'door.teal', 20); flour_sack(.3, 1.66, .8, 'accent.poppy', -15); sack(.24, 1.24, .9, '#d9c08a')
    wheat_sheaf(.2, .98, .3, (.02, .03))
    bush(.22, .62, .13, flowers='accent.sun'); bush(1.77, .44, .13, flowers='accent.poppy')
    flower_bed(1.3, 1.78, 1.86, 1.92, ['accent.poppy', 'accent.white', 'accent.sun'], edge=None, h=.12)
    tufts(16, .06, 1.3, 1.94, 1.94, avoid=[(.72, 1.4, 1.28, 2), (1.25, 1.75, 1.9, 2), (.15, 1.35, .65, 1.8)]); tufts(6, .04, .2, .34, 1.2); tufts(5, 1.66, .15, 1.94, .6)
    pad_frame(2.2, 2.2)

def yarn_sign(x, y, z, r=.2):
    "A big round sign: one fat ball of red yarn on a cream board, three pale strands wound across it and a loose end curling away."
    with at(x, y, z):
        limb((0, .0, 0), (0, .03, 0), r, r, 'wood:trim.wood', 18, False); limb((0, .028, 0), (0, .042, 0), r - .028, r - .028, 'paint:trim.cream', 18, False)
        rb = r * .62; limb((0, .04, 0), (0, .07, 0), rb, rb * .94, 'cloth:accent.poppy', 18, False)
        for o in (-.5, 0, .5):                                              # the strands: parallel chords across the ball
            hw = rb * math.sqrt(1 - o * o) * .96; c, s_ = math.cos(math.radians(35)), math.sin(math.radians(35))
            limb((-c * hw - s_ * o * rb, .074, -s_ * hw + c * o * rb), (c * hw - s_ * o * rb, .074, s_ * hw + c * o * rb), .017, .017, 'cloth:#ffc9c2', 5)
        pts = [(rb * .7, -rb * .7), (rb * 1.15, -rb * .95), (rb * 1.3, -rb * .6), (rb * 1.1, -rb * .4)]
        for (xa, za), (xb, zb) in zip(pts, pts[1:]): limb((xa, .05, za), (xb, .05, zb), .014, .014, 'cloth:accent.poppy', 5)

def loom(v):
    foot(2, 2)
    wood = 'wall.woodPale'
    b = walls(.28, .22, 1.46, 1.2, .86, 'board:' + wood, style='board', base='stonewall:wall.stoneWarm', base_h=.1, trim='wood:trim.woodLight', corner=.06, plate=.05)
    r = roof_gable(b, rise=.52, axis='y', col='plum', style='shingle', trim='paint:trim.cream', over=.12, over_end=.1, end_boards=True)
    # the porch along the sunny end: a plank deck in the open, a shingled pent roof on brackets over the door, the yarn sign standing on it
    y1 = b.y1; box(b.cx, y1 + .25, 0, b.w + .04, .52, .07, 'wood:wall.wood', .008)
    for i in range(5): box(b.x0 + .02 + (b.w) * (i + .5) / 5, y1 + .25, .07, b.w / 5 - .012, .52, .012, 'wood:wall.woodPale', .004)
    A, B, B2, A2 = (b.x0 - .07, y1 + .24, .8), (b.x1 + .07, y1 + .24, .8), (b.x1 + .07, y1, .93), (b.x0 - .07, y1, .93)
    slab([A, B, B2, A2], -.03, UNDER); _kit._tile_face(A, B, B2, A2, 'roof:' + C('roof.plum'), 'shingle')
    box(b.cx, y1 + .245, .765, b.w + .16, .026, .05, 'paint:trim.cream', .006)
    for xx in (b.x0 + .03, b.cx, b.x1 - .03): limb((xx, y1 + .02, .62), (xx, y1 + .22, .78), .016, .016, 'wood:trim.wood', 5)
    door(b, 'L', .3, w=.3, h=.5, col='door.purple', steps=0, frame='paint:trim.cream', name='door0')
    POINTS.pop('door0', None); mark('door', b.x0 + .3, y1 + .66, 0)
    window(b, 'L', .84, .36, w=.34, h=.26, frame='paint:trim.cream', bars=(1, 0), lit=True)
    for dx in (-.1, .1): limb((b.x0 + .5 + dx, y1 + .17, .82), (b.x0 + .5 + dx, y1 + .17, .95), .012, .012, 'paint:trim.iron', 5)
    yarn_sign(b.x0 + .5, y1 + .16, 1.1, .2)                               # the sign stands on the porch roof, clear of the eaves
    box(b.x0 + .3, y1 + .56, 0, .34, .12, .035, 'stone:trim.stone', .01)
    with at(0, 0, .082):                                                  # the loom stands out on the deck in the sun, a basket of yarn beside it
        loom_frame(b.x0 + .96, y1 + .3, rot=0, w=.42, h=.6)             # to the right of the door, which stays in view
        spinning_wheel(b.x0 + .16, y1 + .36, rot=4, s=.9)                 # the spinning wheel on the porch boards, left of the door
    # the shaded side: cream shutters, and a line of dyed cloth of different lengths drying in the yard
    window(b, 'R', .3, .34, w=.24, h=.3, frame='paint:trim.cream', shutters='trim.cream'); window(b, 'R', .72, .34, w=.24, h=.3, frame='paint:trim.cream', shutters='trim.cream')
    clothesline((1.82, .24), (1.82, 1.14), h=.5, cols=('accent.poppy', 'accent.sun', 'accent.sky', 'accent.pink'), drops=(.3, .17, .25, .2))
    # wool bales stacked at the front corner, loose fleece, a basket of yarn
    wool_bale(1.7, 1.56, 4); wool_bale(1.68, 1.58, -12, z=.2, s=.92); wool_bale(1.7, 1.8, 84, s=.9)
    fleece_basket(1.36, 1.8, .11)
    basket(1.1, 1.86, .07, None); yarn_ball(1.1, 1.86, .055, .04, 'accent.violet'); yarn_ball(1.06, 1.83, .065, .03, 'accent.pink'); yarn_ball(1.14, 1.84, .07, .03, 'accent.lime')
    pot(.12, 1.36, .055, flowers='accent.violet'); bush(.17, .9, .12, flowers='accent.pink'); bush(1.7, .2, .1)
    stepping_stones([(.58, 1.9)], r=.07)
    tufts(7, .04, 1.76, 1.0, 1.96, avoid=[(.4, 1.7, .78, 2)]); tufts(6, .03, .2, .24, 1.3); tufts(5, 1.5, 1.2, 1.95, 1.45); tufts(5, 1.5, .1, 1.7, 1.1)
    pad_frame(2.25, 2.25)

run(mill=(2, 2, 1, mill), loom=(2, 2, 1, loom))
