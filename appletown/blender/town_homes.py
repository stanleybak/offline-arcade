# SPRITES: townhouse:3 villa:3
# Town homes. The townhouse (2x2) is a tall two-storey house, three designs; the villa (3x2) is a grander home, three designs.
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *
from town_parts import *
import kit

# ---------------------------------------------------------------------------------------------------------------- townhouse
def brick_house():       # red brick, blue slate mansard with dormers, green door up three steps, iron railings
    b = walls(.44, .3, 1.58, 1.4, 1.3, 'brick:wall.brick', base='stone:trim.stone', base_h=.12, corner=.055)
    band(b, .68)
    r = mansard(b, rise=.46, inset=.2, col='sky', style='slate')
    stack(1.16, .68, r.ridge_z - .1, r.ridge_z + .28, 'twin', w=.19)
    door(b, 'L', .3, w=.28, h=.5, col='door.green', steps=3, porch='hood', porch_col='sky', lamp=True)
    window(b, 'L', .83, .3, w=.22, h=.34, bars=(1, 1), flowerbox=['accent.poppy', 'accent.white', 'accent.sun'])
    for u in (.3, .83): window(b, 'L', u, .86, w=.19, h=.3)
    window(b, 'R', .55, .3, w=.26, h=.34, bars=(2, 1))
    for u in (.3, .8): window(b, 'R', u, .86, w=.18, h=.3, lit=(u < .5))
    roof_dormer(b, 'L', .57, col='sky', style='slate'); roof_dormer(b, 'R', .55, col='sky', style='slate', lit=True)
    with on(b, 'L', .565, 1.0):      # the town's apple on a round plaque between the upper windows
        limb((0, 0, 0), (0, .03, 0), .1, .1, STONE, 16); limb((0, .03, 0), (0, .04, 0), .08, .08, 'paint:#fffaf0', 16)
        with at(0, .04, 0): icon('apple', .12)
    with on(b, 'L', .3, 0):
        for sx in (-1, 1): railing((sx * .25, .04, .135), (sx * .25, .3, .0), .2, IRON, gap=.07)
    paving(.5, 1.72, 1.0, 1.96, size=.17)
    fence([(.1, 1.94), (.44, 1.94)], col='trim.iron', h=.22); fence([(1.06, 1.94), (1.93, 1.94), (1.93, .6)], col='trim.iron', h=.22)
    bush(1.5, 1.68, .15, flowers='accent.white'); bush(1.76, 1.2, .14); bush(1.78, .8, .12, flowers='accent.pink')
    pot(1.14, 1.56, .06, flowers='accent.poppy'); pot(.3, 1.56, .06, plant='flowers', flowers='accent.sun'); barrel(.24, 1.2, .08, .2)
    tufts(36, .05, 1.5, 1.88, 1.9, avoid=[(.45, 1.4, 1.05, 2)]); tufts(16, 1.64, .3, 1.9, 1.5); tufts(8, .04, .3, .38, 1.4)

def gable_house():       # tall narrow lilac house, steep rose gable to the street, a stoop with iron railings, a ground-floor bay that carries the balcony
    W = 'plaster:#b99ae8'; T = 'paint:trim.white'
    b = eave_walls(.58, .3, 1.46, 1.34, 1.42, W, trim=T, base='stonewall:wall.stone', base_h=.2, drop=.13)
    band(b, .8, mat=T)
    r = roof_gable(b, rise=.62, axis='y', col='rose', style='shingle', trim=T, over=.12, over_end=.12)
    chimney(1.28, .64, r.zat(1.28, .64) - .15, r.ridge_z + .1, w=.19, mat='brick:wall.brickRose')
    du = .2                   # the stoop: four steps up to the door, iron railings on both sides, a little flat hood
    door(b, 'L', du, w=.24, h=.48, col='door.teal', steps=4, frame=T, glass=True)
    with on(b, 'L', du, 0):
        for sx in (-1, 1): railing((sx * .2, .05, .18), (sx * .2, .41, .03), .2, IRON, gap=.07)
        box(0, .09, .74, .4, .18, .04, T, .008)
        for sx in (-1, 1): prism([(sx * .16 - .012, 0, .74), (sx * .16 - .012, .14, .74), (sx * .16 - .012, 0, .62)], (.024, 0, 0), T)
    with on(b, 'L', .62, 0):  # the bay: stone base, three lights, a cornice, and the balcony on top
        bw, bd = .44, .16
        box(0, bd / 2, 0, bw, bd, .2, 'stonewall:wall.stone', .006); box(0, bd / 2, .2, bw, bd, .56, T, .008)
        for k in (-1, 0, 1): quad((k * .135 - .052, bd + .002, .29), (k * .135 + .052, bd + .002, .29), (k * .135 + .052, bd + .002, .68), (k * .135 - .052, bd + .002, .68), 'glasslit:x' if k == 0 else 'glass:x')
        quad((bw / 2 + .002, bd - .03, .29), (bw / 2 + .002, .03, .29), (bw / 2 + .002, .03, .68), (bw / 2 + .002, bd - .03, .68), 'glass:x')
        box(0, bd / 2 + .01, .2, bw + .04, bd + .04, .04, T, .008); box(0, bd / 2 + .01, .72, bw + .05, bd + .05, .045, T, .008)
        with at(0, 0, .81): balcony(bw + .08, bd + .04, floor=T, rail=IRON, h=.17, brackets=False)
        for k in range(5): ball(-.18 + k * .09, bd - .02, .85, .034, 'leaf:' + C(pick(['leaf.mid', 'leaf.dark'])), sub=1, jit=.12); ball(-.18 + k * .09 + rnd(-.01, .01), bd, .89, .024, 'flower:' + C(('accent.pink', 'accent.white')[k % 2]), sub=1)
    window(b, 'L', .62, .86, w=.28, h=.42, frame=T, bars=(1, 2), sill=None)
    window(b, 'L', du, .92, w=.2, h=.3, frame=T, bars=(1, 1))
    with on(b, 'L', b.w / 2, 1.66): round_window(.1, T)
    for u in (.3, .76): window(b, 'R', u, .36, w=.24, h=.34, frame=T, shutters='door.teal'); window(b, 'R', u, .92, w=.24, h=.28, frame=T, shutters='door.teal', flowerbox=['accent.pink', 'accent.white'] if u < .5 else None)
    paving(.56, 1.78, 1.0, 1.97, size=.17)
    stone_wall([(.08, 1.93), (.48, 1.93)], h=.14); stone_wall([(1.08, 1.93), (1.93, 1.93), (1.93, .6)], h=.14)
    lamp(.3, 1.66, h=.8)
    flower_bed(1.2, 1.56, 1.7, 1.78, ['accent.pink', 'accent.white', 'accent.violet'])
    pot(1.14, 1.9 - .16, .055, flowers='accent.pink'); bush(1.74, 1.2, .13, flowers='accent.pink'); bush(1.74, .76, .12); bush(.26, 1.2, .13, flowers='accent.white'); bush(.3, .8, .11)
    tufts(30, .05, 1.48, 1.86, 1.86, avoid=[(.45, 1.3, 1.1, 2), (1.15, 1.5, 1.75, 1.82), (.2, 1.56, .4, 1.76)]); tufts(10, 1.6, .3, 1.84, 1.4); tufts(8, .06, .3, .46, 1.1)

def crow_gable(b, end, k, rise, mat, trim, n=5, th=.13, out=.03):
    "A crow-stepped gable wall standing above the roof at the x0 (end 0) or x1 (end 1) end of a body whose ridge runs along x."
    xc = b.x1 - th / 2 + out if end else b.x0 + th / 2 - out; sh = rise / n; top = b.z1 - .1
    for j in range(n):                    # stacked, not nested: faces that lie in one plane would render dark
        hw = b.d / 2 + .045 - j * (b.d / 2) / n; zt = b.z1 + (j + 1) * sh + .05
        box(xc, b.cy, top - .01, th - j * .002, 2 * hw, zt - top + .01, mat, .004); box(xc, b.cy, zt, th + .035, 2 * hw + .03, .032, trim, .008); top = zt + .032
    box(xc, b.cy, top, .07, .07, .06, trim, .01); ball(xc, b.cy, top + .09, .04, trim, sub=2)
    return xc

def step_house():        # blue plaster between white crow-stepped gables, honey tiles, a two-storey bay stack, two dormers, a brick chimney
    W = 'plaster:#4a8fd6'; T = 'paint:trim.white'; rise = .56
    b = eave_walls(.46, .32, 1.54, 1.34, 1.24, W, trim=T, base='stonewall:wall.stone', base_h=.11, drop=.13)
    band(b, .66, mat=T)
    r = roof_gable(b, rise=rise, axis='x', col='honey', style='tile', trim=T, over=.1, over_end=-.04)
    k = rise / (b.d / 2)
    for end in (0, 1): crow_gable(b, end, k, rise, W, T)
    chimney(1.18, b.cy, r.ridge_z - .2, r.ridge_z + .3, w=.2, mat='brick:wall.brick')
    dormer(r, b, 'L', .5, w=.3, h=.24, col='honey', style='tile', mat='paint:trim.white', frame=T, depth=.42, lit=True)
    door(b, 'L', .24, w=.26, h=.46, col='door.red', steps=2, frame=T, porch='hood', porch_col='slate', lamp=True)
    window(b, 'L', .24, .8, w=.22, h=.26, frame=T, bars=(1, 1), shutters='door.red')
    with on(b, 'L', .76, 0):   # the bay stack: two storeys of three lights tucked under the eave
        bw, bd = .46, .15
        box(0, bd / 2, 0, bw, bd, .11, 'stonewall:wall.stone', .006); box(0, bd / 2, .11, bw, bd, .95, T, .008)
        for z0, z1, lit in ((.24, .58, False), (.74, 1.0, True)):
            for q in (-1, 0, 1): quad((q * .14 - .055, bd + .002, z0), (q * .14 + .055, bd + .002, z0), (q * .14 + .055, bd + .002, z1), (q * .14 - .055, bd + .002, z1), 'glasslit:x' if (lit and q == 0) else 'glass:x')
            quad((bw / 2 + .002, bd - .03, z0), (bw / 2 + .002, .03, z0), (bw / 2 + .002, .03, z1), (bw / 2 + .002, bd - .03, z1), 'glass:x')
            box(0, bd / 2 + .01, z0 - .05, bw + .04, bd + .04, .035, T, .008)
        box(0, bd / 2 + .004, .62, bw + .008, bd + .008, .07, W, .004)
        box(0, bd / 2 + .01, 1.04, bw + .06, bd + .05, .04, T, .008); box(0, bd / 2, 1.08, bw, bd, .02, 'roof:' + C('roof.slate'), .004)
    for u in (.3, .74): window(b, 'R', u, .28, w=.22, h=.32, frame=T, shutters='door.red'); window(b, 'R', u, .78, w=.22, h=.28, frame=T, shutters='door.red')
    with on(b, 'R', b.d / 2, 1.42):
        with at(0, .03, 0): round_window(.085, T)
    paving(.5, 1.62, .9, 1.96, size=.16)
    hedge([(.08, 1.93), (.42, 1.93)], h=.17, w=.13); hedge([(.98, 1.93), (1.93, 1.93), (1.93, .6)], h=.17, w=.13)
    topiary(1.12, 1.72, .4, .09); topiary(1.68, 1.72, .4, .09); pot(.34, 1.56, .055, flowers='accent.poppy')
    bush(1.76, 1.2, .13, flowers='accent.sun'); bush(1.76, .8, .12); bush(.22, 1.2, .12, berries='accent.poppy')
    tufts(28, .05, 1.5, 1.84, 1.84, avoid=[(.45, 1.4, .95, 2)]); tufts(10, 1.62, .3, 1.84, 1.5); tufts(8, .04, .3, .38, 1.3)

def townhouse(v): (brick_house, gable_house, step_house)[v]()

# ---------------------------------------------------------------------------------------------------------------- villa
def topiary(x, y, h=.42, r=.1):
    cyl(x, y, 0, .06, .09, 'paint:roof.terracotta', .075, 10); cyl(x, y, .09, .015, .08, 'wood:leaf.trunk', n=6)
    for i in range(4): t = i / 4; ball(x, y, .17 + (h - .2) * t + r * .3, r * (1 - t * .68), 'leaf:' + C(pick(['leaf.dark', 'leaf.hedge', 'leaf.mid'])), sz=.8, sub=2, jit=.06)

def tower_villa():       # cream plaster, terracotta hips, a round corner tower with a red cone, columned porch carrying a balcony
    b = eave_walls(.34, .3, 2.1, 1.36, 1.2, 'plaster:wall.cream', base='stonewall:wall.stoneWarm', base_h=.12)
    band(b, .66)
    r = roof_hip(b, rise=.44, over=.12, col='terracotta', style='tile')
    stack(.75, .66, r.zat(.75, .66) - .15, r.ridge_z + .08, 'stone', w=.21, mat='stonewall:wall.stoneWarm')
    cx, cy, R = 2.28, 1.3, .34
    cyl(cx, cy, 0, R + .03, .12, 'stonewall:wall.stoneWarm', n=18); cyl(cx, cy, .1, R, 1.62, 'plaster:wall.cream', n=18)
    for zz in (.66, 1.66): cyl(cx, cy, zz, R + .025, .05, 'paint:trim.cream', n=18)
    roof_cone(cx, cy, 1.72, R, .62, col='teal', over=.09)
    tb = Body(cx - R, cy - R, cx + R, cy + R, 0, 1.7)
    for w_ in 'LR':
        arch_window(tb, w_, R, .26, w=.17, h=.36, bars=0); arch_window(tb, w_, R, .86, w=.17, h=.36, bars=0, lit=(w_ == 'L')); arch_window(tb, w_, R, 1.34, w=.13, h=.24, bars=0, sill=None)
    # porch with balcony
    pu, pw, pd = .86, .78, .34
    with on(b, 'L', pu, 0):
        wide_steps(pw + .08, 3, tread=.11, rise=.04, grow=.0); box(0, pd / 2, 0, pw + .1, pd, .12, STONE, .01)
        for sx in (-1, 1): column(sx * pw / 2, pd - .05, .12, .58, .04)
        with at(0, 0, .745): balcony(pw + .12, pd + .02, floor='paint:trim.cream', rail='paint:trim.cream', h=.17, brackets=False)
    with on(b, 'L', pu, .12):   # the door itself, set on the porch floor
        box(0, .016, 0, .36, .024, .5, 'board:door.teal', .004); quad((-.15, .034, .22), (-.02, .034, .22), (-.02, .034, .45), (-.15, .034, .45), 'glass:x'); quad((.02, .034, .22), (.15, .034, .22), (.15, .034, .45), (.02, .034, .45), 'glass:x')
        for sx in (-1, 1): box(sx * .2, .02, 0, .045, .06, .545, 'paint:trim.cream', .008); ball(sx * .03, .05, .2, .016, GOLD, sub=1)
        box(0, .02, .5, .36, .06, .045, 'paint:trim.cream', .008); mark('door', 0, .6, -.12)
    window(b, 'L', pu, .76, w=.3, h=.3, bars=(1, 2), sill=None, shutters='door.teal')
    for u in (.24, 1.5): window(b, 'L', u, .28, w=.26, h=.36, shutters='door.teal', flowerbox=['accent.poppy', 'accent.sun'] if u < 1 else None); window(b, 'L', u, .76, w=.26, h=.28, shutters='door.teal')
    for u in (.3, .76): window(b, 'R', u, .28, w=.24, h=.36, shutters='door.teal'); window(b, 'R', u, .76, w=.24, h=.28, shutters='door.teal')
    paving(.98, 1.82, 1.42, 1.97, size=.15, col='wall.stoneWarm')
    stone_wall([(.08, 1.94), (.9, 1.94)], h=.15, col='wall.stoneWarm'); stone_wall([(1.5, 1.94), (2.94, 1.94), (2.94, .7)], h=.15, col='wall.stoneWarm')
    topiary(.72, 1.62); topiary(1.68, 1.62)
    flower_bed(.14, 1.5, .56, 1.76, ['accent.poppy', 'accent.sun', 'accent.white']); flower_bed(1.86, 1.72, 2.7, 1.86, ['accent.pink', 'accent.white', 'accent.poppy'], edge=None)
    bush(2.78, 1.2, .13, flowers='accent.pink'); bush(2.74, .82, .14); bush(2.5, .6, .13, flowers='accent.white'); bush(.2, 1.18, .12)
    tufts(40, .05, 1.48, 2.9, 1.88, avoid=[(.6, 1.4, 1.8, 2), (.1, 1.45, .6, 1.8), (1.8, 1.68, 2.75, 1.9)]); tufts(10, 2.3, .3, 2.9, .7)

def painted_villa():     # lilac clapboard and plum roofs: a gabled wing with a bay window, a veranda along the rest, a dormer
    wing = eave_walls(1.62, .28, 2.56, 1.52, 1.16, 'board:wall.boardWhite', style='siding', trim='paint:trim.white', base='brick:wall.brickRose', base_h=.12)
    main = eave_walls(.34, .4, 1.64, 1.26, 1.16, 'board:wall.boardWhite', style='siding', trim='paint:trim.white', base='brick:wall.brickRose', base_h=.12)
    rm = roof_gable(main, rise=.46, axis='x', col='plum', style='shingle', trim='paint:trim.white', over=.1, over_end=.1)
    rw = roof_gable(wing, rise=.56, axis='y', col='plum', style='shingle', trim='paint:trim.white', over=.12, over_end=.12)
    chimney(.62, .7, rm.zat(.62, .7) - .15, rm.ridge_z + .2, mat='brick:wall.brickRose', w=.2)
    # bay window on the wing's gable end, with its own little roof
    with on(wing, 'L', .47, 0):
        bw = .5; box(0, .07, 0, bw, .14, .12, 'brick:wall.brickRose', .006); box(0, .07, .12, bw, .14, .5, 'paint:trim.white', .008)
        for k in (-1, 0, 1): quad((k * .155 - .06, .142, .2), (k * .155 + .06, .142, .2), (k * .155 + .06, .142, .56), (k * .155 - .06, .142, .56), 'glass:x')
        quad((bw / 2 + .002, .12, .2), (bw / 2 + .002, .02, .2), (bw / 2 + .002, .02, .56), (bw / 2 + .002, .12, .56), 'glass:x')
        prism([(-bw / 2 - .03, 0, .74), (bw / 2 + .03, 0, .74), (bw / 2 + .03, .19, .62), (-bw / 2 - .03, .19, .62)], (0, 0, -.035), 'roof:' + C('roof.plum'))
        box(0, .1, .13, bw + .05, .2, .035, 'paint:trim.white', .008)
    window(wing, 'L', .47, .84, w=.3, h=.3, frame='paint:trim.white', bars=(1, 1), shutters='door.pink')
    with on(wing, 'L', .47, 1.36): round_window(.085, 'paint:trim.white')
    for u in (.34, .88): window(wing, 'R', u, .28, w=.25, h=.36, frame='paint:trim.white', shutters='door.pink'); window(wing, 'R', u, .74, w=.25, h=.28, frame='paint:trim.white', shutters='door.pink', lit=(u > .5))
    # veranda along the main range
    vd, vz, x0, x1 = .34, .1, main.x0 + .02, main.x1 - .02; yv = main.y1 + vd
    box((x0 + x1) / 2, main.y1 + vd / 2, 0, x1 - x0, vd, vz, 'wood:wall.woodPale', .008)
    for i in range(4):
        px = x0 + .04 + (x1 - x0 - .08) * i / 3; box(px, yv - .04, vz, .045, .045, .56, 'paint:trim.white', .008)
        if i < 3 and i != 1: railing((px, yv - .04, vz), (px + (x1 - x0 - .08) / 3, yv - .04, vz), .17, 'paint:trim.white', gap=.055, r=.008)
    A, B, A2, B2 = (x0 - .05, yv + .05, .64), (x1 + .0, yv + .05, .64), (x0 - .05, main.y1, .82), (x1 + .0, main.y1, .82)
    slab([A, B, B2, A2], -.03, kit.UNDER); kit._tile_face(A, B, B2, A2, 'roof:' + C('roof.plum'), 'shingle'); box((x0 + x1) / 2 - .02, yv + .04, .6, x1 - x0 + .05, .03, .05, 'paint:trim.white', .006)
    with on(main, 'L', .65, 0): box(0, vd + .08, 0, .34, .16, .05, 'wood:wall.woodPale', .008)
    door(main, 'L', .65, w=.27, h=.48, col='door.pink', frame='paint:trim.white', steps=0, glass=True)
    with on(main, 'L', .65, 0): mark('door', 0, .62, 0)
    for u in (.22, 1.06): window(main, 'L', u, .3, w=.24, h=.34, frame='paint:trim.white', lit=(u < .5))
    dormer(rm, main, 'L', .65, w=.3, h=.26, col='plum', style='shingle', mat='board:wall.boardWhite', frame='paint:trim.white', depth=.4)
    fence([(.08, 1.94), (.78, 1.94)]); fence([(1.22, 1.94), (2.94, 1.94), (2.94, .6)])
    stepping_stones([(1.0, 1.78), (1.0, 1.93)], r=.08)
    bush(.24, 1.74, .14, flowers='accent.pink'); bush(1.5, 1.78, .13, flowers='accent.violet'); bush(2.76, 1.7, .15, flowers='accent.pink'); bush(2.78, 1.1, .13)
    flower_bed(1.74, 1.72, 2.5, 1.86, ['accent.violet', 'accent.pink', 'accent.white'], edge=None)
    tree(2.74, .5, h=.9, r=.26, fruit=None, blossom='leaf.blossom', masses=4)
    tufts(36, .05, 1.64, 2.9, 1.9, avoid=[(.85, 1.6, 1.2, 2), (1.7, 1.68, 2.55, 1.9)]); tufts(10, 2.6, .7, 2.92, 1.6); tufts(8, .04, .4, .3, 1.5)

def parasol(x, y, z, h=.5, r=.28, cols=('accent.poppy', 'accent.white')):
    cyl(x, y, z, .05, .03, IRON, n=8); cyl(x, y, z, .012, h, 'wood:trim.woodLight', n=6); n = 8
    for i in range(n):
        a0, a1 = 6.2832 * i / n, 6.2832 * (i + 1) / n
        prism([(x, y, z + h + .0), (x + math.cos(a0) * r, y + math.sin(a0) * r, z + h - .12), (x + math.cos(a1) * r, y + math.sin(a1) * r, z + h - .12)], (0, 0, .014), 'cloth:' + C(cols[i % 2], 'accent'))
    ball(x, y, z + h + .02, .018, GOLD, sub=1)

def seaside_villa():     # peach plaster and cocoa tiles: a two-storey house, a low wing with a roof terrace and parasol, a garden pool
    W, T, A = 'plaster:wall.peach', 'paint:trim.white', 'paint:#4fb8ad'
    b = eave_walls(.3, .26, 1.62, 1.36, 1.3, W, trim=T, base=A, base_h=.1)
    band(b, .7, mat=T)
    r = roof_hip(b, rise=.4, over=.13, col='cocoa', style='tile', trim=T)
    stack(.52, .56, r.zat(.52, .56) - .15, r.ridge_z + .04, 'arch', w=.19, mat='plaster:wall.white')
    # a belvedere on the ridge: an open look-out with arches under its own tiled cap
    q = Body(b.cx - .25, b.cy - .23, b.cx + .25, b.cy + .23, 0, r.ridge_z + .3, W)
    box(q.cx, q.cy, r.ridge_z - .22, q.w, q.d, .52, W, .008); box(q.cx, q.cy, r.ridge_z + .0, q.w + .05, q.d + .05, .035, T, .008)
    for w_ in 'LR':
        for du in (-.11, .11):
            with on(q, w_, q.length(w_) / 2 + du, r.ridge_z + .06):
                box(0, .006, 0, .12, .012, .12, 'paint:#4a3550', 0); limb((0, 0, .12), (0, .012, .12), .06, .06, 'paint:#4a3550', 12)
                for sx in (-1, 1): box(sx * .075, .012, -.01, .028, .024, .14, T, .004)
                box(0, .02, -.03, .2, .04, .03, T, .006)
    roof_hip(q, rise=.2, over=.07, col='cocoa', style='tile', trim=T, ridge=.03)
    cyl(q.cx, q.cy, q.z1 + .2, .014, .1, GOLD, .006, 6); ball(q.cx, q.cy, q.z1 + .32, .028, GOLD, sub=1)
    wg = walls(1.62, .4, 2.42, 1.1, .7, W, trim=T, base=A, base_h=.1)
    roof_flat(wg, parapet=.1, col='#d9b98a', wall=W, trim=A)
    deck_tiles(wg.x0 + .08, wg.y0 + .08, wg.x1 - .08, wg.y1 - .08, .73, col='#dba36c', size=.17)
    parasol(2.1, .72, .74, h=.5, r=.27, cols=('accent.sun', 'accent.white'))
    box(1.94, .9, .74, .26, .13, .04, 'wood:trim.woodLight', .006); box(1.84, .9, .74, .06, .13, .13, 'wood:trim.woodLight', .006)   # sun lounger
    with at(0, 0, .74): pot(2.3, .98, .05, flowers='accent.pink')
    # the house
    with on(b, 'L', .32, 0):    # arched teal door
        box(0, .1, 0, .46, .2, .05, STONE, .01)
        box(0, .016, .05, .28, .024, .4, 'board:door.teal', .004); limb((0, 0, .45), (0, .028, .45), .14, .14, 'board:door.teal', 16); limb((0, 0, .45), (0, .018, .45), .175, .175, T, 16)
        for sx in (-1, 1): box(sx * .16, .012, .05, .035, .03, .4, T, .006)
        box(0, .035, .05, .012, .01, .52, 'paint:' + shade(C('door.teal'), -.3), 0); ball(.04, .05, .28, .016, GOLD, sub=1); mark('door', 0, .34, 0)
    window(b, 'L', .98, .26, w=.26, h=.36, frame=T, shutters='door.teal', flowerbox=['accent.poppy', 'accent.white'])
    for u in (.34, .98): window(b, 'L', u, .82, w=.26, h=.34, frame=T, bars=(1, 2), sill=None, shutters='door.teal' if u > .5 else None, lit=(u < .5))
    with on(b, 'L', .66, .82): balcony(1.16, .17, floor=T, rail='paint:#17a2a2', h=.18)
    for u in (.28, .76): window(b, 'R', u, .84, w=.2, h=.3, frame=T, shutters='door.teal', lit=(u < .5))
    for u in (.22, .58): arch_window(wg, 'L', u, .2, w=.2, h=.4, frame=T)
    arch_window(wg, 'R', .34, .2, w=.24, h=.4, frame=T)
    # bougainvillea up the wing's near corner
    s = foliage([(2.44, 1.12, .3, .11), (2.43, 1.11, .57, .12)], clump=.05, density=1.2); kit._fruit(s, 26, .026, 'flower:' + C('accent.pink'), .04, False)
    # the pool: stone coping, tiled sides, still water, a ladder at the far end and a ball
    px0, py0, px1, py1 = 1.7, 1.3, 2.74, 1.8; cw = .075
    box((px0 + px1) / 2, (py0 + py1) / 2, 0, px1 - px0, py1 - py0, .075, 'stone:trim.stone', .016)
    box((px0 + px1) / 2, (py0 + py1) / 2, .03, px1 - px0 - 2 * cw, py1 - py0 - 2 * cw, .05, 'paint:#2b93d3', 0)
    quad((px0 + cw, py0 + cw, .082), (px1 - cw, py0 + cw, .082), (px1 - cw, py1 - cw, .082), (px0 + cw, py1 - cw, .082), 'water:x')
    for k in range(3): box(px0 + cw + .2 + k * .3, py0 + cw + .012, .083, .14, .012, .003, 'paint:#ecfdff', 0)
    for dy in (-.07, .07):
        yy = (py0 + py1) / 2 + dy; limb((px0 + cw + .03, yy, .04), (px0 + cw + .03, yy, .26), .011, .011, 'metal:#dfe6ee', 6); limb((px0 + cw + .03, yy, .26), (px0 - .02, yy, .26), .011, .011, 'metal:#dfe6ee', 6); limb((px0 - .02, yy, .26), (px0 - .02, yy, .06), .011, .011, 'metal:#dfe6ee', 6)
    beach_ball(2.34, 1.57, .17, .1)
    paving(.48, 1.54, .88, 1.96, size=.16)
    hedge([(.08, 1.92), (.4, 1.92)], h=.18, w=.14); hedge([(.96, 1.93), (2.93, 1.93), (2.93, .5)], h=.18, w=.14)
    topiary(1.14, 1.6, .4, .09); pot(.3, 1.56, .06, flowers='accent.poppy')
    tree(2.72, .7, h=.84, r=.21, fruit='#f2c230', nfruit=7, masses=4)
    tufts(18, .96, 1.44, 1.62, 1.84); tufts(12, 2.4, .5, 2.86, 1.2); tufts(8, .04, .3, .3, 1.4); tufts(8, 1.7, 1.14, 2.8, 1.26)

def villa(v): (tower_villa, painted_villa, seaside_villa)[v]()

run(townhouse=(2, 2, 3, townhouse), villa=(3, 2, 3, villa))
