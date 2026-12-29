# SPRITES: school:1 clinic:1 library:1 hall:1
# Civic buildings: the school (3x2), the clinic (3x2), the library (3x2) and the town hall (3x3, the landmark).
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *
from town_parts import *
import kit

TEAL = 'paint:#17a2a2'

def big_door(w=.4, h=.56, col='door.wood', frame='paint:trim.cream', arch=True, glass=False):
    "Double door in a wall frame standing on the local origin; arch: a round fanlight above."
    m = 'board:' + C(col, 'door'); f = .045
    box(0, .016, 0, w, .024, h, m, .004); box(0, .034, 0, .012, .012, h, 'paint:' + shade(C(col, 'door'), -.35), 0)
    for sx in (-1, 1):
        box(sx * (w / 2 + f / 2), .02, 0, f, .06, h + (0 if arch else f), frame, .008); ball(sx * .035, .05, h * .45, .017, GOLD, sub=1)
        if glass: quad((sx * w / 4 - w / 4 + .03, .034, h * .42), (sx * w / 4 + w / 4 - .03, .034, h * .42), (sx * w / 4 + w / 4 - .03, .034, h - .05), (sx * w / 4 - w / 4 + .03, .034, h - .05), 'glass:x')
        else:
            for zz, hh in ((.05, h * .34), (h * .46, h * .44)): box(sx * w / 4, .032, zz, w / 2 - .07, .012, hh, m, .005)
    if arch:
        n = 12; pts = [(-math.cos(math.pi * i / n) * w / 2, math.sin(math.pi * i / n) * w / 2) for i in range(n + 1)]
        kit._raw([(x, .03, h + zz) for x, zz in pts], [tuple(range(n + 1))], 'glass:x', False, [[(x / w + .5, zz / w * 2) for x, zz in pts]])
        a = [(-math.cos(math.pi * i / n) * (w + f) / 2, math.sin(math.pi * i / n) * (w + f) / 2) for i in range(n + 1)]
        for i in range(n): limb((a[i][0], .025, h + a[i][1]), (a[i + 1][0], .025, h + a[i + 1][1]), f * .55, f * .55, frame, 6, False)
        box(0, .03, h - .012, w, .03, .024, frame, .004)
        for ang in (45, 90, 135): limb((0, .034, h), (math.cos(math.radians(ang)) * w / 2, .034, h + math.sin(math.radians(ang)) * w / 2), .007, .007, frame, 4)
    else: box(0, .02, h, w, .06, f, frame, .008)

# ---------------------------------------------------------------------------------------------------------------- school
def swing(x, y, rot=0):
    red = 'paint:accent.poppy'; h = .5; w = .46
    with at(x, y, 0, rot):
        for sx in (-1, 1):
            for sy in (-1, 1): limb((sx * w / 2, sy * .15, 0), (sx * w / 2, 0, h), .016, .016, red, 6)
        limb((-w / 2 - .03, 0, h), (w / 2 + .03, 0, h), .018, .018, red, 6)
        for k, (sx, sw) in enumerate(((-.11, .05), (.11, -.02))):
            for d in (-.045, .045): limb((sx + d, 0, h), (sx + d, sw, .17), .004, .004, 'cloth:#f4ead0', 4)
            box(sx, sw, .15, .12, .05, .018, 'paint:' + C(('accent.sky', 'accent.sun')[k]), .004)

def slide(x, y, rot=0):
    with at(x, y, 0, rot):
        for sy in (-1, 1): limb((-.22, sy * .06, 0), (-.22, sy * .06, .4), .012, .012, 'paint:accent.sun', 5); limb((-.08, sy * .06, 0), (-.08, sy * .06, .3), .012, .012, 'paint:accent.sun', 5)
        for i in range(4): limb((-.22, -.06, .07 + i * .075), (-.22, .06, .07 + i * .075), .008, .008, 'paint:accent.sun', 4)
        box(-.15, 0, .28, .16, .15, .02, 'paint:accent.sun', .004)
        prism([(-.08, -.07, .3), (-.08, .07, .3), (.3, .07, .03), (.3, -.07, .03)], (0, 0, -.02), 'paint:accent.sky')
        for sy in (-1, 1): prism([(-.08, sy * .07 - .008, .34), (-.08, sy * .07 + .008, .34), (.32, sy * .07 + .008, .06), (.32, sy * .07 - .008, .06)], (0, 0, -.05), 'paint:accent.sky')

def school(v):
    b = eave_walls(.34, .3, 2.14, 1.3, .84, 'brick:wall.brick', base='stone:trim.stone', base_h=.11, trim='paint:trim.white', corner=.07, drop=.11)
    r = roof_gable(b, rise=.48, axis='x', col='moss', style='shingle', trim='paint:trim.white', over=.12, over_end=.12)
    # the entrance tower: a round window over the door and an open belfry with the school bell (no clock: that is the hall's)
    W = 'paint:trim.white'
    t = walls(.98, 1.12, 1.5, 1.6, 1.22, 'brick:wall.brick', base='stone:trim.stone', base_h=.11, trim=W, corner=.06)
    band(t, .8, mat=W)
    with on(t, 'L', .26, 0): wide_steps(.56, 2, tread=.1, rise=.05)
    with on(t, 'L', .26, .1): big_door(.32, .44, 'door.yellow', W); mark('door', 0, .36, -.1)
    with on(t, 'L', .26, 1.02): round_window(.1, W)
    with on(t, 'R', .24, 1.02): round_window(.1, W, lit=True)
    window(t, 'R', .24, .34, w=.18, h=.34, frame=W)
    z = 1.24; box(t.cx, t.cy, z, t.w + .12, t.d + .1, .06, W, .012)
    for sx in (-1, 1):
        for sy in (-1, 1):
            px, py = t.cx + sx * (t.w / 2 - .045), t.cy + sy * (t.d / 2 - .045); box(px, py, z + .06, .085, .085, .5, W, .008)
            prism([(px - sx * .04, py - .03, z + .56), (px - sx * .15, py - .03, z + .56), (px - sx * .04, py - .03, z + .44)], (0, .06, 0), W)       # arch brackets
            prism([(px - .03, py - sy * .04, z + .56), (px - .03, py - sy * .15, z + .56), (px - .03, py - sy * .04, z + .44)], (.06, 0, 0), W)
    box(t.cx, t.cy, z + .56, t.w + .03, t.d + .03, .07, W, .01)
    limb((t.cx - t.w / 2 + .05, t.cy, z + .37), (t.cx + t.w / 2 - .05, t.cy, z + .37), .024, .024, 'wood:trim.wood', 6)                               # yoke
    bz = z + .09; cyl(t.cx, t.cy, bz, .16, .04, GOLD, .14, 14); cyl(t.cx, t.cy, bz + .04, .137, .16, GOLD, .08, 14); ball(t.cx, t.cy, bz + .2, .08, GOLD, sz=.8, sub=2)
    cyl(t.cx, t.cy, bz + .25, .02, .24, IRON, n=6); ball(t.cx, t.cy, bz - .015, .036, IRON, sub=1)
    tr = roof_hip(Body(t.x0, t.y0, t.x1, t.y1, 0, z + .64), rise=.4, over=.05, col='moss', style='shingle', trim=W, ridge=.028)
    weathervane(t.cx, t.cy, tr.ridge_z + .02, .24)
    for u in (.3, 1.44): arch_window(b, 'L', u, .24, w=.3, h=.44, frame=W, bars=1)
    for u in (.3, .72): arch_window(b, 'R', u, .26, w=.24, h=.46, frame=W, bars=1, lit=(u < .5))
    with on(b, 'R', .5, .94): round_window(.09, W)
    # yard: the flag stands inside the fence beside the path; playground on the right
    paving(.98, 1.82, 1.5, 1.97, size=.17)
    flagpole(.5, 1.7, 0, 1.2); pennant(.5, 1.7, 1.18, L=.36, H=.24)
    fence([(.08, 1.94), (.9, 1.94)]); fence([(1.58, 1.94), (2.1, 1.94)])
    box(2.56, 1.08, 0, .68, 1.62, .025, 'soil:ground.sand', .012)
    swing(2.56, .68, 90); slide(2.56, 1.34, 90)
    ball(2.36, 1.72, .05, .045, 'paint:accent.poppy', sub=2); ball(2.78, 1.12, .04, .035, 'paint:accent.sky', sub=2)
    small_bench(1.8, 1.56, 0, w=.46); bush(.24, 1.3, .12); bush(.22, 1.74, .12, flowers='accent.sun'); pot(.86, 1.5, .055, flowers='accent.poppy'); pot(1.66, 1.5, .055, flowers='accent.poppy')
    tufts(30, .05, 1.44, 2.15, 1.9, avoid=[(.9, 1.4, 1.6, 2), (1.55, 1.45, 2.0, 1.7), (.4, 1.6, .6, 1.8)]); tufts(8, .04, .3, .3, 1.3); tufts(6, 2.2, .1, 2.9, .26)
    return {'bell': (t.cx, t.cy, bz + .08)}

# ---------------------------------------------------------------------------------------------------------------- clinic
def health_sign(r=.17):
    "White disc with a teal cross, facing local +y."
    limb((0, 0, 0), (0, .03, 0), r * 1.14, r * 1.14, TEAL, 20); limb((0, .028, 0), (0, .042, 0), r, r, 'paint:trim.white', 20)
    box(0, .046, -r * .62, r * .4, .014, r * 1.24, TEAL, .004); box(0, .046, -r * .2, r * 1.24, .014, r * .4, TEAL, .004)

def ambulance(x, y, rot=0):
    w = 'paint:#fbfaf5'; dk = 'paint:#2c3340'
    with at(x, y, 0, rot):            # nose along local +x
        box(-.1, 0, .075, .5, .36, .36, w, .03); box(.26, 0, .075, .24, .35, .2, w, .03)
        prism([(.15, -.165, .27), (.15, .165, .27), (.33, .165, .27), (.33, -.165, .27)], (-.06, 0, .15), w)
        quad((.335, .15, .285), (.335, -.15, .285), (.272, -.15, .41), (.272, .15, .41), 'glass:x')
        for sy in (-1, 1):
            quad((.17, sy * .177, .29), (.31, sy * .177, .29), (.26, sy * .177, .4), (.17, sy * .177, .4), 'glass:x')
            box(-.1, sy * .181, .2, .5, .008, .06, TEAL, .0); box(.26, sy * .176, .2, .24, .008, .06, TEAL, 0)
            with at(-.1, sy * .184, .34, rot=0 if sy > 0 else 180): limb((0, 0, 0), (0, .006, 0), .07, .07, 'paint:trim.white', 14); box(0, .006, -.045, .03, .008, .09, TEAL, 0); box(0, .006, -.015, .09, .008, .03, TEAL, 0)
            for wx in (-.22, .24): limb((wx, sy * .13, .075), (wx, sy * .19, .075), .075, .075, dk, 12); limb((wx, sy * .185, .075), (wx, sy * .196, .075), .038, .038, 'metal:#c9d2dc', 10)
        box(.385, 0, .07, .03, .34, .06, 'metal:#c9d2dc', .01)
        for sy in (-1, 1): ball(.385, sy * .12, .2, .025, 'emit:#ffe9a6', sub=1)
        box(.1, 0, .435, .05, .2, .035, 'emit:#4db8ff', .008); box(-.1, 0, .435, .3, .2, .012, w, .004)

def clinic(v):
    MINT = 'plaster:#9fdcb6'
    b = walls(.34, .3, 2.02, 1.34, .78, MINT, base=TEAL, base_h=.1, trim='paint:trim.white', corner=.05, plate=.0)
    band(b, .6, h=.075, out=.012, mat=TEAL)
    roof_flat(b, parapet=.1, col='slate', wall='paint:trim.white', trim=TEAL)
    u2 = walls(.46, .4, 1.42, 1.14, .56, MINT, z=.8, base=None, trim='paint:trim.white', corner=.05, plate=0)
    band(u2, .43, h=.05, out=.012, mat=TEAL); roof_flat(u2, parapet=.08, col='slate', wall='paint:trim.white', trim=TEAL)
    deck_tiles(b.x0 + .08, b.y0 + .08, b.x1 - .08, b.y1 - .08, .812, col='#d6c9ae', size=.2); deck_tiles(u2.x0 + .08, u2.y0 + .08, u2.x1 - .08, u2.y1 - .08, 1.392, col='#d6c9ae', size=.2)
    with at(u2.cx, u2.cy, 1.4):          # a ridged skylight
        sw, sd, sh = .56, .34, .13; box(0, 0, 0, sw + .05, sd + .05, .05, 'paint:trim.white', .008)
        for sg in (-1, 1): quad((-sw / 2, sg * sd / 2, .05), (sw / 2, sg * sd / 2, .05), (sw / 2, 0, .05 + sh), (-sw / 2, 0, .05 + sh), 'glass:x')
        for sx in (-1, 0, 1):
            for sg in (-1, 1): limb((sx * sw / 2, sg * sd / 2, .05), (sx * sw / 2, 0, .05 + sh), .011, .011, 'paint:trim.white', 4)
        limb((-sw / 2 - .01, 0, .05 + sh), (sw / 2 + .01, 0, .05 + sh), .014, .014, 'paint:trim.white', 5)
        for sx in (-1, 1): prism([(sx * sw / 2, -sd / 2, .05), (sx * sw / 2, sd / 2, .05), (sx * sw / 2, 0, .05 + sh)], (-sx * .01, 0, 0), 'paint:trim.white')
    for py in (.9, 1.1):                 # solar panels on the lower deck
        prism([(1.52, py - .075, .93), (1.9, py - .075, .93), (1.9, py + .075, .85), (1.52, py + .075, .85)], (0, 0, -.018), 'paint:#2c5aa0')
        for k in range(1, 4): limb((1.52 + k * .095, py - .075, .932), (1.52 + k * .095, py + .075, .852), .004, .004, 'paint:#cfe4ff', 4)
        for px in (1.56, 1.86): box(px, py - .05, .82, .02, .02, .1, 'metal:#aab6c8', 0)
    with on(u2, 'L', .48, .255): health_sign(.215)
    window(u2, 'R', .37, .1, w=.26, h=.24, frame='paint:trim.white', bars=(1, 0), sill=None)
    # rooftop: a teal water tank on legs, a boxed air unit with a dark grille, two white mushroom vents
    for dx in (-.07, .07):
        for dy in (-.07, .07): box(1.74 + dx, .58 + dy, .82, .025, .025, .08, 'metal:#8a94a6', 0)
    cyl(1.74, .58, .9, .13, .2, TEAL, n=14); cyl(1.74, .58, .97, .134, .035, 'paint:trim.white', n=14); cyl(1.74, .58, 1.1, .135, .06, 'paint:trim.white', .02, 14); ball(1.74, .58, 1.165, .022, 'metal:#8a94a6', sub=1)
    box(1.1, 1.24, .82, .22, .13, .12, 'paint:trim.white', .012); box(1.1, 1.31, .845, .16, .008, .07, 'paint:#4a5568', 0)
    for vx in (.56, .78): cyl(vx, 1.24, .82, .022, .08, 'paint:trim.white', n=8); cyl(vx, 1.24, .9, .05, .03, 'paint:accent.poppy', .012, 10)
    # canopy entrance
    eu = .56
    with on(b, 'L', eu, 0):
        box(0, .2, 0, .8, .4, .05, STONE, .01); box(0, .46, 0, .8, .16, .025, STONE, .008)
        box(0, .016, .05, .46, .02, .5, 'paint:#2b93d3', 0)
        for sx in (-1, 1): quad((sx * .12 - .105, .03, .07), (sx * .12 + .105, .03, .07), (sx * .12 + .105, .03, .53), (sx * .12 - .105, .03, .53), 'glass:x'); box(sx * .255, .02, .05, .045, .05, .52, 'paint:trim.white', .006); box(sx * .02, .04, .26, .012, .012, .1, IRON, 0)
        box(0, .02, .55, .56, .05, .045, 'paint:trim.white', .006); box(0, .034, .05, .016, .014, .5, 'paint:trim.white', 0)
        box(0, .24, .63, .86, .5, .06, TEAL, .012); box(0, .24, .615, .8, .44, .02, 'paint:trim.white', .004)
        for sx in (-1, 1): cyl(sx * .37, .43, .05, .022, .58, 'paint:trim.white', n=8)
        mark('door', 0, .62, 0)
    for u in (1.16, 1.48): window(b, 'L', u, .24, w=.22, h=.3, frame='paint:trim.white', bars=(1, 0), sill=TEAL, lit=(u > 1.3))
    for u in (.3, .76): window(b, 'R', u, .24, w=.2, h=.3, frame='paint:trim.white', bars=(1, 0), sill=TEAL, shutters=None)
    # ambulance bay on the right
    box(2.48, 1.06, 0, .66, 1.36, .022, 'stone:ground.road', .012)
    for yy in (.48, 1.64): box(2.48, yy, .022, .54, .03, .004, 'paint:ground.roadLine', 0)
    for k in range(5): box(2.2, .56 + k * .24, .022, .03, .13, .004, 'paint:accent.sun', 0)
    ambulance(2.5, 1.1, 90)
    for yy in (.46, 1.66): cyl(2.86, yy, 0, .025, .16, 'paint:accent.sun', n=8); cyl(2.86, yy, .1, .027, .03, 'paint:#2c3340', n=8)
    # plot
    paving(.6, 1.9, 1.2, 1.98, size=.2, h=.02)
    hedge([(.08, 1.9), (.44, 1.9)], h=.18, w=.14); hedge([(1.36, 1.9), (2.9, 1.9)], h=.18, w=.14)
    planter(1.62, 1.5, w=.5, d=.13, h=.11, mat='paint:trim.white', flowers=('accent.white', 'accent.sky', 'accent.pink'))
    bush(.22, 1.56, .13); bush(.2, 1.1, .11, flowers='accent.white'); pot(1.2 - .16, 1.78, .05, flowers='accent.white'); pot(.42, 1.78, .05, flowers='accent.white')
    tufts(22, 1.3, 1.6, 2.05, 1.84); tufts(8, .04, .3, .3, 1.5); tufts(6, .1, 1.62, .5, 1.84)

# ---------------------------------------------------------------------------------------------------------------- library
def book_cart(x, y, rot=0):
    m = 'wood:wall.wood'
    with at(x, y, 0, rot):
        for sx in (-1, 1):
            box(sx * .16, 0, .05, .025, .16, .3, m, .005)
            for sy in (-1, 1): limb((sx * .16, sy * .09 - .0, .04), (sx * .16 + sx * .018, sy * .09, .04), .04, .04, 'paint:#2c3340', 10)
        for zz in (.08, .22): box(0, 0, zz, .32, .16, .02, m, .005)
        cols = ['accent.poppy', 'accent.sky', 'accent.sun', 'accent.violet', 'accent.lime', 'accent.pink', 'accent.orange', '#3ba55d']
        for zz in (.1, .24):
            xx = -.14
            while xx < .12:
                bw = rnd(.024, .04); hh = rnd(.085, .115); box(xx + bw / 2, 0, zz, bw - .004, .13, hh, 'paint:' + C(pick(cols)), .003); xx += bw
        limb((.16, -.07, .35), (.24, -.07, .4), .008, .008, m, 4); limb((.16, .07, .35), (.24, .07, .4), .008, .008, m, 4); limb((.24, -.08, .4), (.24, .08, .4), .01, .01, m, 5)

def open_book(s=.2):
    "An open book emblem facing local +y."
    for sx in (-1, 1):
        prism([(0, 0, -s * .3), (sx * s * .54, 0, -s * .18), (sx * s * .54, 0, s * .34), (0, 0, s * .22)], (0, .02, 0), 'paint:accent.poppy')
        prism([(0, .02, -s * .23), (sx * s * .47, .02, -s * .12), (sx * s * .47, .02, s * .33), (0, .02, s * .22)], (0, .016, 0), 'paint:#fffaf0')
        for k in range(3):       # lines of writing
            z0 = s * (.17 - k * .12); prism([(sx * s * .08, .036, z0 - s * .07), (sx * s * .4, .036, z0), (sx * s * .4, .036, z0 + s * .035), (sx * s * .08, .036, z0 - s * .035)], (0, .006, 0), 'paint:#35639c')
    prism([(-s * .03, .02, -s * .3), (s * .03, .02, -s * .3), (s * .03, .02, s * .22), (-s * .03, .02, s * .22)], (0, .022, 0), GOLD)

def library(v):
    b = eave_walls(.34, .3, 2.5, 1.26, .98, 'stonewall:#d8bb84', base='stone:trim.stone', base_h=.14, trim='paint:trim.white', corner=.08, plate=.07, drop=.1)
    r = roof_hip(b, rise=.4, over=.12, col='slate', style='slate', trim='paint:trim.white')
    # a big glazed cupola with a golden dome
    cz = r.ridge_z - .14; cr = .27
    cyl(b.cx, b.cy, cz, cr + .03, .1, 'paint:trim.white', n=16); cyl(b.cx, b.cy, cz + .1, cr, .26, 'paint:trim.white', n=16); cyl(b.cx, b.cy, cz + .36, cr + .05, .045, 'paint:trim.white', n=16)
    for k in range(8): a = k * math.pi / 4 + .39; box(b.cx + math.cos(a) * (cr - .012), b.cy + math.sin(a) * (cr - .012), cz + .14, .05, .11, .18, 'paint:#62aee0', .004, math.degrees(a))
    dome(b.cx, b.cy, cz + .4, cr + .01, h=.27, col='verdigris', n=12, finial=.24)
    # portico
    pu, pw, pd, pz, ch = 1.08, 1.0, .4, .16, .7
    with on(b, 'L', pu, 0):
        with at(0, pd, 0): wide_steps(pw + .04, 4, tread=.075, rise=.04, grow=0)
        box(0, pd / 2, 0, pw + .04, pd, pz, STONE, .01)
        for k in range(4): column(-pw / 2 + .07 + (pw - .14) * k / 3, pd - .07, pz, ch, .042)
        P = Body(-pw / 2, 0, pw / 2, pd, 0, pz + ch + .09)
        box(0, pd / 2, pz + ch, pw + .02, pd, .09, 'paint:trim.white', .008)
        roof_gable(P, rise=.5, axis='y', over=.03, over_end=.04, col='slate', style='slate', wall='paint:#35639c', trim='paint:trim.white', ridge=0)
        with at(0, pd + .045, pz + ch + .22): open_book(.44)
        with at(0, 0, pz): big_door(.36, .46, 'door.wood', 'paint:trim.white')
        mark('door', 0, pd + .44, 0)
    for u in (.3, 1.86): arch_window(b, 'L', u, .24, w=.28, h=.54, frame='paint:trim.white', bars=1, key='paint:trim.white', lit=(u < 1))
    for u in (.26, .7): arch_window(b, 'R', u, .24, w=.26, h=.54, frame='paint:trim.white', bars=1, key='paint:trim.white')
    # plot
    hedge([(.08, 1.34), (.08, 1.92), (.26, 1.92)], h=.17, w=.14); hedge([(2.08, 1.92), (2.92, 1.92), (2.92, 1.0)], h=.17, w=.14)
    book_cart(.7, 1.56, -8)                                             # a small book cart beside the steps
    # a sign on a post: an open book on a hanging board
    cyl(.3, 1.82, 0, .045, .04, IRON, .03, 8); cyl(.3, 1.82, 0, .018, .8, IRON, .014, 7); ball(.3, 1.82, .82, .028, GOLD, sub=1)
    limb((.3, 1.82, .74), (.62, 1.82, .74), .013, .013, IRON, 5); limb((.3, 1.82, .58), (.44, 1.82, .74), .009, .009, IRON, 4)
    for dx in (.38, .58): limb((dx, 1.82, .74), (dx, 1.82, .68), .005, .005, IRON, 4)
    with at(.48, 1.82, .4):
        box(0, 0, 0, .28, .03, .28, 'wood:trim.wood', .008); box(0, .004, .02, .24, .03, .24, 'paint:#fff6dc', .004)
        with at(0, .02, .135): open_book(.2)
    for k, (c, rt) in enumerate((('accent.poppy', 8), ('accent.sky', -14), ('accent.sun', 4), ('#3ba55d', 20))): box(.8, 1.84, .0 + k * .042, .17 - k * .012, .12, .04, 'paint:' + C(c), .005, rt)   # a pile of big books
    lamp(2.0, 1.84, h=.95); small_bench(2.36, 1.5, 0, w=.46)
    box(2.3, 1.55, .175, .08, .055, .016, 'paint:accent.poppy', .003); box(2.305, 1.55, .191, .07, .05, .014, 'paint:accent.sky', .003)
    planter(2.72, .7, w=.14, d=.4, h=.12, flowers=('accent.violet', 'accent.white')); bush(2.72, 1.3, .13, flowers='accent.violet'); bush(.2, 1.14, .12)
    tufts(22, .16, 1.36, .9, 1.92, avoid=[(.2, 1.72, .7, 1.95), (.5, 1.44, .9, 1.7), (.68, 1.74, .92, 1.94)]); tufts(24, 1.96, 1.36, 2.88, 1.86, avoid=[(2.1, 1.4, 2.6, 1.75)]); tufts(8, 2.6, .3, 2.9, 1.2)

# ---------------------------------------------------------------------------------------------------------------- town hall
def crest(s=.36):
    "The town's shield, facing local +y and centred on the local origin: gold rim, cream field, an apple."
    def sh(k): k *= s; return [(-.5 * k, .5 * k), (.5 * k, .5 * k), (.5 * k, -.1 * k), (.3 * k, -.42 * k), (0, -.6 * k), (-.3 * k, -.42 * k), (-.5 * k, -.1 * k)]
    prism([(x, 0, zz) for x, zz in sh(1)], (0, .035, 0), GOLD); prism([(x, .035, zz - .01 * s) for x, zz in sh(.82)], (0, .012, 0), 'paint:#fffaf0')
    with at(0, .05, -.03 * s): icon('apple', s * .56)

def banner(w=.1, h=.34, col='accent.poppy'):
    "A hanging cloth banner with a forked tail on a gold bar, facing local +y, hanging down from the local origin."
    limb((-w / 2 - .02, .03, 0), (w / 2 + .02, .03, 0), .012, .012, GOLD, 6)
    prism([(-w / 2, .02, 0), (w / 2, .02, 0), (w / 2, .02, -h), (0, .02, -h + w * .6), (-w / 2, .02, -h)], (0, .012, 0), 'cloth:' + C(col, 'accent'))
    box(0, .03, -h * .45, w * .5, .008, w * .5, GOLD, .002, 0)

def hall(v):
    V = 'verdigris'; ST = 'stonewall:wall.stoneWarm'; PL = 'plaster:wall.butter'; T = 'paint:trim.white'
    x0, y0, x1, y1 = .36, .32, 2.64, 1.78
    # a stone ground storey under butter plaster, with a strong string course between them
    walls(x0, y0, x1, y1, .68, ST, base='stone:wall.stone', base_h=.14, trim=T, corner=.09, plate=0)
    walls(x0, y0, x1, y1, .58, PL, z=.68, base=None, trim=T, corner=.07, plate=.07)
    b = Body(x0, y0, x1, y1, 0, 1.26, PL); band(b, .64, h=.08, out=.04, mat=T)
    r = mansard(b, rise=.46, inset=.24, col=V, style='slate', trim=T)
    stack(2.28, .76, r.ridge_z - .1, r.ridge_z + .32, 'civic', w=.2); stack(2.28, 1.34, r.ridge_z - .1, r.ridge_z + .32, 'civic', w=.2, name='smoke2')
    # the clock tower in the middle of the front, well above every roof in town
    tx0, ty0, tx1, ty1, TH = 1.12, 1.46, 1.88, 2.14, 2.7
    walls(tx0, ty0, tx1, ty1, .68, ST, base='stone:wall.stone', base_h=.14, trim=T, corner=.09, plate=0)
    walls(tx0, ty0, tx1, ty1, TH - .68, PL, z=.68, base=None, trim=T, corner=.07, plate=0)
    t = Body(tx0, ty0, tx1, ty1, 0, TH, PL); cx, cy = t.cx, t.cy
    band(t, .64, h=.08, out=.04, mat=T); band(t, 1.26, h=.06, out=.03, mat=T); band(t, 1.92, h=.06, out=.03, mat=T); band(t, TH - .06, h=.1, out=.065, mat=T)
    with on(t, 'L', .38, 2.3): clock_face(.24); mark('clock', 0, .05, 0)
    with on(t, 'R', .34, 2.3): clock_face(.24)
    t2 = walls(cx - .3, cy - .27, cx + .3, cy + .27, .4, PL, z=TH + .04, base=None, trim=T, corner=.06, plate=.05)
    for w_ in 'LR':
        with on(t2, w_, t2.length(w_) / 2, .05):
            box(0, .008, 0, .2, .012, .16, 'paint:#3b3550', 0); limb((0, 0, .16), (0, .014, .16), .1, .1, 'paint:#3b3550', 12)
            for i in range(4): box(0, .02, .02 + i * .052, .21, .012, .022, T, .003)
    zd = TH + .44; cyl(cx, cy, zd, .4, .05, T, n=16); zt = dome(cx, cy, zd + .05, .35, h=.38, col=V, n=12, finial=0)     # copper gores with ribs
    cyl(cx, cy, zt - .02, .05, .05, GOLD, .03, 8); ball(cx, cy, zt + .07, .062, GOLD, sub=2)                               # a big gold orb under the pole
    flagpole(cx, cy, zt + .1, .5, base=False); pennant(cx, cy, zt + .58, L=.4, H=.26)
    for za, zb in ((.76, 1.24), (1.34, 1.9), (2.0, 2.62)): quoins(t, za, zb, big=.13, small=.085, th=.012)
    PN = 'plaster:' + shade(C('wall.butter'), -.1)
    for w_ in 'LR':                    # sunk-looking panels behind the clock and the crest
        n_ = t.length(w_)
        for za, zb in ((1.36, 1.88), (2.02, 2.6)):
            with on(t, w_, n_ / 2, za): box(0, .004, 0, n_ - .3, .012, zb - za, PN, .004)
    # entrance: broad steps, a portico of four columns that carries the balcony, the town's crest above
    pw, pd, pz = .96, .32, .16
    with on(t, 'L', .38, 0):
        with at(0, pd, 0): wide_steps(pw + .1, 4, tread=.08, rise=.04, grow=.07)
        box(0, pd / 2, 0, pw + .1, pd, pz, STONE, .01)
        for px in (-pw / 2 + .05, -pw / 2 + .25, pw / 2 - .25, pw / 2 - .05): column(px, pd - .07, pz, .5, .042)
        box(0, pd / 2, pz + .5, pw + .06, pd, .1, T, .01)
        with at(0, 0, pz + .645): balcony(pw + .1, pd + .02, floor=T, rail=T, h=.16, brackets=False)
        with at(0, 0, pz): big_door(.34, .34, 'door.red', T)
        mark('door', 0, pd + .5, 0)
    window(t, 'L', .38, .84, w=.26, h=.38, frame=T, bars=(1, 2), sill=None, lit=True)
    with on(t, 'L', .38, 1.62): crest(.38)
    for u in (.1, .66):
        with on(t, 'L', u, 1.22): banner(.1, .34)
    window(t, 'R', .34, .84, w=.22, h=.32, frame=T); arch_window(t, 'R', .34, .28, w=.2, h=.36, frame=T, bars=0); arch_window(t, 'R', .34, 1.42, w=.15, h=.36, frame=T, bars=0, sill=None)
    for u in (.28, .56, 1.72, 2.0):
        arch_window(b, 'L', u, .26, w=.2, h=.38, frame=T, bars=1)
        window(b, 'L', u, .82, w=.2, h=.3, frame=T, flowerbox=['accent.poppy', 'accent.white'] if u in (.28, 2.0) else None, lit=(u == 1.72))
    for u in (.26, .73, 1.2):
        arch_window(b, 'R', u, .26, w=.24, h=.38, frame=T, bars=1)
        window(b, 'R', u, .82, w=.22, h=.3, frame=T, lit=(u == .73))
    for u, w_ in ((.46, 'L'), (1.82, 'L'), (.73, 'R')): roof_dormer(b, w_, u, w=.26, h=.22, depth=.34, col=V, style='slate', mat=T, frame=T)
    # forecourt
    paving(1.0, 2.78, 2.0, 2.97, size=.19)
    for sx in (-1, 1):
        planter(1.5 + sx * .74, 2.4, w=.22, d=.22, h=.16, shrub=True, flowers=('accent.poppy', 'accent.sun'))
        lamp(1.5 + sx * .68, 2.8, h=.95, name='lamp' + ('' if sx < 0 else '2'))
    flower_bed(.16, 1.9, .86, 2.14, ['accent.poppy', 'accent.sun', 'accent.white']); flower_bed(2.14, 1.9, 2.62, 2.14, ['accent.poppy', 'accent.sun', 'accent.white'])
    hedge([(.08, 2.92), (.7, 2.92)], h=.18, w=.14, flowers='accent.poppy'); hedge([(2.3, 2.92), (2.92, 2.92), (2.92, 2.1)], h=.18, w=.14, flowers='accent.poppy')
    small_bench(.42, 2.56, 0, w=.46); small_bench(2.56, 2.56, 0, w=.46)
    bush(2.82, 1.7, .13, flowers='accent.white'); bush(2.82, 1.2, .14); bush(2.82, .7, .13, flowers='accent.white'); bush(.2, 2.3, .12)
    tufts(40, .05, 2.3, 2.9, 2.86, avoid=[(.6, 2.1, 2.4, 3), (.18, 2.45, .68, 2.75), (2.3, 2.45, 2.8, 2.75)]); tufts(10, 2.7, .4, 2.92, 2.0); tufts(8, .04, .4, .3, 1.8)
    return {'tower': (cx, cy, zd + .2)}

run(school=(3, 2, 1, school), clinic=(3, 2, 1, clinic), library=(3, 2, 1, library), hall=(3, 3, 1, hall))
