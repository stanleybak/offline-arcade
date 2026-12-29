# SPRITES: bakery:1 dairy:1 diner:1
# The three 3x2 food shops. Bakery: peach plaster on a brick base, honey shingles, a brick oven with a tall chimney.
# Dairy: white boards with blue trim, a blue tile roof, butter-yellow door and awning, a stone ice house. Diner: cream walls on a teal base, a red mansard roof,
# big windows under a teal-and-white awning, a table under an umbrella.
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *
from farm_common import *
import kit as _kit

def bakery(v):
    foot(3, 2)
    b = walls(.3, .26, 2.2, 1.36, .8, 'plaster:wall.peach', base='brick:wall.brick', base_h=.2)
    r = roof_gable(b, rise=.52, axis='x', col='honey', style='shingle', over=.13, over_end=.1)
    # the brick oven: a domed bread oven built against the right wall, its chimney climbing past the eaves
    ox, oy = 2.47, .82
    box(ox, oy, 0, .5, .66, .5, 'brick:wall.brick', .012); box(ox, oy, .5, .56, .72, .05, 'stone:trim.stone', .012)
    prism([(2.22, oy - .3, .55), (2.7, oy - .3, .55), (2.58, oy - .16, .86), (2.22, oy - .16, .86)], (0, .6, 0), 'brick:wall.brick')
    box(2.4, oy, .8, .32, .32, .1, 'brick:wall.brick', .01)
    chimney(2.4, oy, .86, 1.62, w=.26, mat='brick:wall.brick')
    with at(2.72, oy, 0, rot=-90):                                    # the oven mouth on the oven's own right face: iron door, glowing slit, a ledge
        box(0, .012, .16, .26, .03, .24, 'metal:trim.iron', .02); box(0, .03, .2, .16, .012, .06, 'emit:#ffb02e', 0); box(0, .035, .3, .16, .012, .03, 'metal:#59687c', .004)
        box(0, .06, .11, .34, .12, .03, 'stone:trim.stone', .008)
    # the sunny shop front: door, a wide display window under an awning, the bread sign
    door(b, 'L', .36, w=.3, h=.52, col='door.teal', steps=1, glass=True, lamp=True)
    window(b, 'L', 1.2, .3, w=.78, h=.38, bars=(2, 0), sill=None, lit=True)
    with on(b, 'L', 1.2, .3):
        box(0, .1, -.1, .96, .2, .05, 'wood:trim.woodLight', .01)                     # the display shelf under the window, loaves set out on it
        for sx in (-1, 1): limb((sx * .4, .02, -.3), (sx * .4, .16, -.1), .014, .014, 'wood:trim.wood', 5)
        loaf(-.34, .1, -.05, 10, 1.25); loaf(-.2, .11, -.05, -20, 1.2, 'tin'); loaf(-.04, .1, -.05, 15, 1.25); loaf(.13, .11, -.05, 80, 1.1, 'long'); loaf(.2, .11, -.05, 95, 1.1, 'long'); loaf(.35, .1, -.05, -10, 1.25, 'tin')
        box(0, .045, .15, .76, .05, .016, 'wood:trim.woodLight', .004)                 # a rack of loaves seen against the glass
        for i in range(5): loaf(-.3 + i * .15, .05, .166, 0, 1.1, 'round' if i % 2 == 0 else 'tin')
    awning(b, 'L', .72, 1.68, .74, dep=.3, drop=.14, cols=('door.teal', 'trim.cream'), stripe=.105)
    window(b, 'R', .2, .34, w=.22, h=.32, shutters='door.teal')
    dormer(r, b, 'L', 1.2, col='honey', style='shingle', mat='plaster:wall.peach', lit=True)
    # the plot: flagstones along the front, flour sacks, a crate of long loaves, a basket, wheat
    paving(.3, 1.44, 2.25, 1.95, size=.2)
    flour_sack(1.9, 1.56, 1.0, 'accent.poppy'); flour_sack(2.07, 1.66, .9, 'accent.sky'); flour_sack(2.02, 1.48, .85, 'accent.poppy', 30)
    crate(2.36, 1.3, .2, 10)
    for i in range(5): limb((2.3 + i * .03, 1.28 + (i % 2) * .04, .1), (2.28 + i * .04, 1.26 + (i % 2) * .05, .36), .019, .017, 'paint:#dca457', 6)
    post_sign(.24, 1.8, 'loaf', h=.36, w=.4, bh=.3)                       # the bread sign stands at the path's end, clear of the sacks
    bread_basket(1.0, 1.74, .08)
    wheat_sheaf(2.78, 1.3, .32, (.03, .02)); wheat_sheaf(2.82, 1.48, .28, (.02, .04))
    pot(.44, 1.5, .05, flowers='accent.poppy'); pot(.9, 1.5, .05, flowers='accent.sun')
    bush(.16, 1.2, .13, flowers='accent.white'); bush(2.8, .34, .13, berries='accent.poppy')
    lumber(2.84, .9, 90, 3, .34, 'wood:wall.wood')
    for i in range(3): limb((2.76, .76 + i * .09, .03), (2.92, .76 + i * .09, .03), .035, .035, 'wood:leaf.trunk', 7)   # split logs for the oven
    for i in range(2): limb((2.76, .8 + i * .09, .09), (2.92, .8 + i * .09, .09), .035, .035, 'wood:leaf.trunkDark', 7)
    tufts(14, 2.3, 1.2, 2.95, 1.95, avoid=[(2.2, 1.15, 2.5, 1.45)]); tufts(6, .02, .3, .26, 1.5); tufts(8, 2.75, .1, 2.95, .7)
    pad_frame(3.3, 2.3)

def strap_door(body, wall, u, w=.34, h=.46, col='door.wood', name='cold'):
    "A heavy plank door on long iron strap hinges with a ring handle, in a stone frame (the ice house door)."
    iron = 'paint:trim.iron'
    with on(body, wall, u, 0):
        box(0, .02, 0, w + .12, .05, h + .07, 'stone:trim.stone', .012); n = 4
        for i in range(n): box(-w / 2 + w * (i + .5) / n, .045, .03, w / n - .008, .03, h - .02, 'board:' + C(col, 'door'), .005)
        for zz in (.12, h - .09):
            box(-.03, .064, zz, w - .08, .012, .032, iron, .003); limb((-w / 2 + .03, .06, zz + .016), (-w / 2 + .03, .075, zz + .016), .026, .026, iron, 6); ball(w / 2 - .08, .07, zz + .016, .012, 'paint:#66768f', sub=1)
        for k in range(8): a0, a1 = k * .785, (k + 1) * .785; limb((w / 2 - .07 + math.cos(a0) * .035, .07, h * .52 + math.sin(a0) * .035), (w / 2 - .07 + math.cos(a1) * .035, .07, h * .52 + math.sin(a1) * .035), .008, .008, iron, 4, False)
        box(0, .1, 0, w + .14, .2, .03, 'stone:trim.stone', .008); mark(name, 0, .3, 0)

def milk_sign(body, wall, u, z, r=.27, col='#3f7fc4'):
    "The dairy's emblem: a big round blue board with a cream rim and a fat white milk bottle with a red cap, readable at game size."
    with on(body, wall, u, z):
        limb((0, .0, 0), (0, .035, 0), r, r, 'paint:trim.cream', 20, False); limb((0, .03, 0), (0, .048, 0), r - .045, r - .045, 'paint:' + col, 18, False)
        w = 'paint:#fffdf5'; k = r / .27
        box(0, .06, -.17 * k, .17 * k, .03, .2 * k, w, .02); prism([(-.085 * k, .048, .02 * k), (.085 * k, .048, .02 * k), (.04 * k, .048, .1 * k), (-.04 * k, .048, .1 * k)], (0, .03, 0), w)
        box(0, .06, .09 * k, .08 * k, .03, .06 * k, w, .008); box(0, .06, .14 * k, .105 * k, .034, .04 * k, 'paint:accent.poppy', .008)

def dairy(v):
    foot(3, 2)
    blue = '#3f7fc4'; butter = '#f4c84a'; slate = '#7c97c6'          # the roof: the palette's sky slate, a little greyer so it does not shout
    b = walls(.3, .26, 1.9, 1.38, .84, 'board:wall.boardWhite', style='siding', base='stonewall:wall.stoneWarm', base_h=.18, trim='paint:' + blue, corner=.07, plate=.06)
    r = roof_gable(b, rise=.62, axis='y', col=slate, style='tile', trim='paint:trim.cream', over=.13, over_end=.12)
    cupola(b.cx, b.cy - .1, r.ridge_z, w=.26, h=.18, col=slate, vane=False)
    dormer(r, b, 'R', .56, w=.3, h=.26, col=slate, style='tile', mat='board:wall.boardWhite', frame='paint:trim.cream', lit=True)   # a cream dormer breaks the big blue slope
    # the sunny gable end: butter-yellow double door, the milk sign, a serving hatch under a yellow-and-cream awning
    door(b, 'L', .5, w=.4, h=.52, col=butter, steps=1, double=True, frame='paint:trim.cream', glass=True)
    milk_sign(b, 'L', b.w / 2 - .07, 1.0, .26, blue)
    window(b, 'L', 1.16, .34, w=.36, h=.34, frame='paint:trim.cream', bars=(1, 1), awning=butter)
    with on(b, 'L', 1.16, .34):                                         # the serving hatch counter with two bottles and a cheese
        box(0, .09, -.1, .52, .16, .04, 'wood:wall.woodPale', .008)
        for x in (-.16, -.07): cyl(x, .1, -.06, .026, .08, 'paint:#fdfaf0', n=8); cyl(x, .1, .02, .014, .03, 'paint:#fdfaf0', n=6); cyl(x, .1, .05, .017, .01, 'paint:accent.poppy', n=6)
        cyl(.12, .1, -.06, .06, .045, 'paint:#f6c443', n=12)
    window(b, 'R', .3, .36, w=.24, h=.3, frame='paint:trim.cream', shutters=blue); window(b, 'R', .82, .36, w=.24, h=.3, frame='paint:trim.cream', shutters=blue)
    # the ice house: a low thick-walled stone annex under its own tiled roof, a plank door on iron straps, a louvred vent on the ridge
    c = walls(1.9, .42, 2.66, 1.3, .56, 'stonewall:wall.stoneWarm', base=None, trim='stone:trim.stone', corner=.07, plate=.05)
    rc = roof_hip(c, rise=.26, over=.1, col=slate, style='tile', trim='paint:trim.cream', ridge=.035)
    strap_door(c, 'L', .38)
    window(c, 'R', .44, .24, w=.26, h=.18, frame='paint:trim.cream', bars=(2, 0))
    # the plot: a loading deck with churns, a block of ice on straw with its tongs, a crate of bottles, flowers
    paving(.38, 1.46, 1.3, 1.95, size=.2)
    box(2.2, 1.6, 0, .98, .44, .06, 'wood:wall.woodPale', .01)
    for xx in (1.8, 2.2, 2.6): box(xx, 1.6, 0, .06, .48, .05, 'wood:trim.woodLight', .006)
    with at(0, 0, .06):
        churn(1.9, 1.6, .95)
        straw_floor(2.3, 1.46, 2.68, 1.76, .01, 26)
        box(2.44, 1.6, .012, .2, .17, .15, 'paint:#bfe9f7', .02); box(2.6, 1.63, .012, .13, .13, .1, 'paint:#d2f1fb', .018, 20)
        limb((2.4, 1.6, .16), (2.44, 1.6, .26), .008, .008, 'paint:trim.iron', 4); limb((2.48, 1.6, .16), (2.44, 1.6, .26), .008, .008, 'paint:trim.iron', 4); limb((2.44, 1.6, .26), (2.44, 1.6, .3), .012, .012, 'paint:trim.iron', 5)
    churn(.5, 1.66, 1.0)                                               # a churn and the crate of bottles stand out on the sunny apron, either side of the way to the door
    crate(1.14, 1.74, .2, 8, col='wall.woodPale')
    for i in range(4):
        bx, by = 1.1 + (i % 2) * .085, 1.7 + (i // 2) * .085; cyl(bx, by, .1, .028, .13, 'paint:#fdfaf0', n=8); cyl(bx, by, .23, .016, .03, 'paint:#fdfaf0', n=6); cyl(bx, by, .26, .019, .012, 'paint:accent.poppy', n=6)
    churn(2.82, 1.1, .85); churn(2.8, .9, .7)
    pot(.2, 1.56, .06, flowers='accent.sun'); pot(1.5, 1.78, .055, flowers='accent.white')
    bush(.18, 1.2, .12, flowers='accent.white'); bush(2.76, .5, .13, flowers='accent.sun')
    flower_bed(.1, 1.76, .36, 1.92, ['accent.sun', 'accent.white', 'accent.poppy'], edge=None)
    tufts(12, 1.3, 1.84, 2.95, 1.97); tufts(6, .02, .3, .26, 1.5); tufts(8, 2.72, .2, 2.95, 1.9, avoid=[(2.7, .8, 3, 1.25)]); tufts(4, .1, 1.45, .36, 1.75)
    pad_frame(3.3, 2.3)

def mansard(body, rise=.3, inset=.2, top=.1, over=.1, col='poppy', style='shingle', trim='paint:trim.white'):
    "kit.roof_mansard with proper ridge tiles: a line of fat half-round tiles up every hip of the skirt and of the low top."
    x0, y0, x1, y1 = body.rect; z1 = body.z1; ze = z1 - .05; zt = z1 + rise; m = 'roof:' + C(col, 'roof'); dark = 'roof:' + shade(C(col, 'roof'), -.2)
    o = [Vector((x0 - over, y0 - over, ze)), Vector((x1 + over, y0 - over, ze)), Vector((x1 + over, y1 + over, ze)), Vector((x0 - over, y1 + over, ze))]
    i = [Vector((x0 + inset, y0 + inset, zt)), Vector((x1 - inset, y0 + inset, zt)), Vector((x1 - inset, y1 - inset, zt)), Vector((x0 + inset, y1 - inset, zt))]
    inw = ((0, 1, 0), (-1, 0, 0), (0, -1, 0), (1, 0, 0))
    for j in range(4):
        A, B, B2, A2 = o[j], o[(j + 1) % 4], i[(j + 1) % 4], i[j]; slab([A, B, B2, A2], -.04, UNDER); _kit._tile_face(A, B, B2, A2, m, style); _kit._fascia(A, B, inw[j], trim)
        _kit._ridge(o[j] + Vector((0, 0, .02)), i[j] + Vector((0, 0, .02)), dark, .05, .1)
    inner = Body(x0 + inset, y0 + inset, x1 - inset, y1 - inset, z1, zt)
    box(inner.cx, inner.cy, zt - .02, inner.w + .07, inner.d + .07, .05, trim, .012); box(inner.cx, inner.cy, z1, inner.w, inner.d, rise, UNDER, 0)
    tb = Body(inner.x0, inner.y0, inner.x1, inner.y1, z1, zt + .03); r = roof_hip(tb, rise=top, over=.0, col=col, style=style, trim=None, ridge=0)
    h = tb.d / 2; r0, r1 = Vector((tb.x0 + h, tb.cy, r.ridge_z)), Vector((tb.x1 - h, tb.cy, r.ridge_z))
    for cx_, cy_, rr in ((tb.x0, tb.y0, r0), (tb.x0, tb.y1, r0), (tb.x1, tb.y0, r1), (tb.x1, tb.y1, r1)): _kit._ridge(Vector((cx_, cy_, zt + .05)), rr + Vector((0, 0, .03)), dark, .048, .1)
    _kit._ridge(r0 + Vector((0, 0, .03)), r1 + Vector((0, 0, .03)), dark, .052, .1)
    return Roof(lambda x, y: max(zt, r.zat(x, y)), r.ridge_z, r.ridge)

def plate_emblem(s=1.0):
    "The diner's emblem, facing local +y: a pie on a plate between a fork and a knife."
    cream = 'paint:#fff8e6'
    with at(0, 0, 0, s=s):
        limb((0, 0, 0), (0, .014, 0), .1, .1, cream, 16, False); limb((0, .012, 0), (0, .02, 0), .078, .078, 'paint:#e9dcc0', 14, False)
        limb((0, .018, 0), (0, .034, 0), .066, .06, 'paint:#e9a13c', 14, False); limb((0, .03, 0), (0, .04, 0), .04, .036, 'paint:#c9482e', 10, False)
        for k in range(8): a = k * .785; ball(math.cos(a) * .056, .034, math.sin(a) * .056, .014, 'paint:#f6cf7a', sy=.5, sub=1)
        box(-.17, .01, -.1, .024, .02, .13, cream, .004); box(-.17, .01, .03, .056, .02, .022, cream, .004)                         # fork
        for dx in (-.022, 0, .022): box(-.17 + dx, .01, .045, .012, .02, .06, cream, .002)
        box(.17, .01, -.1, .024, .02, .1, cream, .004); prism([(.158, 0, 0), (.186, 0, 0), (.192, 0, .1), (.17, 0, .11), (.158, 0, .09)], (0, .02, 0), cream)   # knife

def diner(v):
    foot(3, 2)
    teal = C('door.teal')
    b = walls(.3, .26, 2.3, 1.3, .7, 'plaster:wall.cream', base='paint:' + teal, base_h=.17, trim='paint:trim.white')
    for wall, n in (('L', b.w), ('R', b.d)):
        with on(b, wall, 0, 0): box(n / 2, .012, .17, n, .02, .03, 'paint:trim.white', .004)          # the white stripe above the red skirting
    r = mansard(b, rise=.3, inset=.2, top=.1, over=.1, col='poppy', style='shingle', trim='paint:trim.white')
    # the roof sign: a big board on two legs with a gold star and lamps along its top
    with at(1.25, .84, r.ridge_z - .12):
        for xx in (-.36, .36): box(xx, 0, 0, .04, .04, .2, 'paint:trim.iron', .004)
        box(0, 0, .16, .92, .06, .38, 'paint:trim.white', .012); box(0, .034, .19, .84, .012, .32, 'paint:' + teal, .006)
        with at(0, .042, .35): plate_emblem(1.32)
        for i in range(7): ball(-.39 + i * .13, .0, .56, .026, 'emit:#ffe28a' if i % 2 == 0 else 'emit:#ff8f6a', sub=1)
    # the long sunny front: glass door and three big windows under one striped awning
    door(b, 'L', .34, w=.32, h=.5, col='door.teal', steps=1, glass=True, frame='paint:trim.white')
    for u in (.86, 1.3, 1.74): window(b, 'L', u, .27, w=.36, h=.3, frame='paint:trim.white', bars=(0, 0))
    with on(b, 'L', 1.3, .27): box(0, .07, -.075, 1.36, .1, .03, 'paint:trim.white', .008)
    with on(b, 'L', 0, 0): box(b.w / 2, .014, .6, b.w + .02, .03, .1, 'paint:trim.cream', .006)      # a cream fascia band between the awning and the red roof
    awning(b, 'L', .1, 1.96, .58, dep=.32, drop=.1, cols=('door.teal', 'accent.white'), stripe=.11)
    window(b, 'R', .3, .27, w=.4, h=.3, frame='paint:trim.white', bars=(0, 0)); window(b, 'R', .76, .27, w=.28, h=.3, frame='paint:trim.white', bars=(0, 0))
    with on(b, 'R', 0, 0): box(b.d / 2, .014, .6, b.d + .02, .03, .1, 'paint:trim.cream', .006)
    awning(b, 'R', .04, .98, .58, dep=.22, drop=.1, cols=('door.teal', 'accent.white'), stripe=.07)
    with on(b, 'L', .62, .3): box(0, .02, 0, .1, .02, .2, 'paint:trim.white', .006); box(0, .032, .02, .07, .01, .16, 'paint:#2f4a3c', 0)
    # the terrace: a paved strip, a table under an umbrella, a second table, the menu board, planters
    paving(.2, 1.38, 2.94, 1.94, col='ground.pavement', size=.22); paving(2.4, .3, 2.94, 1.38, col='ground.pavement', size=.22)
    umbrella(2.62, 1.62, h=.6, r=.29, cols=('accent.sun', 'accent.white'))
    cafe_table(2.62, 1.62, 'accent.white', ('accent.poppy', 'accent.sky', 'accent.poppy'), r=.12)
    cyl(2.59, 1.6, .207, .03, .012, 'paint:accent.poppy', n=8); cyl(2.67, 1.65, .207, .018, .04, 'paint:#fdfaf0', n=6)
    cafe_table(2.66, .78, 'accent.white', ('accent.sky', 'accent.poppy'), r=.11)
    menu_board(.74, 1.72, 30)
    box(1.5, 1.86, 0, .9, .12, .1, 'paint:trim.white', .01)
    for i in range(9):
        ball(1.1 + i * .1, 1.86, .12, .05, 'leaf:' + pick(['leaf.mid', 'leaf.dark', 'leaf.light']), sub=1, jit=.15); ball(1.1 + i * .1 + rnd(-.02, .02), 1.87 + rnd(-.02, .02), .17, .024, 'flower:' + C(pick(['accent.poppy', 'accent.sun', 'accent.white'])), sub=1)
    pot(.17, 1.5, .065, flowers='accent.sun'); pot(2.82, .36, .06, flowers='accent.poppy'); iron_lamp(.22, 1.82, h=.66)
    # the kitchen flue on the roof
    cyl(1.9, .6, r.zat(1.9, .6) - .05, .055, .3, 'metal:#cfd9e4', n=10); cyl(1.9, .6, r.zat(1.9, .6) + .25, .085, .05, 'metal:#7f8da0', .03, 10); mark('smoke', 1.9, .6, r.zat(1.9, .6) + .3)
    bush(.17, 1.0, .12, flowers='accent.pink')
    tufts(8, .02, .3, .24, 1.3)
    pad_frame(3.3, 2.3)

run(bakery=(3, 2, 1, bakery), dairy=(3, 2, 1, dairy), diner=(3, 2, 1, diner))
