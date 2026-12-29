# SPRITES: forest:5 bush:3 rock:3 reed:2 pine2:3
# Forest and scenery pieces for the map edge and empty plots (all 1x1): broadleaf trees, shrubs, rocks, waterside reeds
# and three conifers (Scots pine, layered fir, larch). Parts come from kit.py and decor_lib.py. Everything tall casts one soft
# ellipse of shadow as wide as its crown, set slightly down-right (decor_lib.canopy_shadow); low pieces a short real shadow.
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from decor_lib import *
from kit import _fruit
from decor_lib import _cone

def stem(pts, r0, r1, bark, n=9):
    "A trunk or bough through the points, tapering from r0 to r1."
    pts = [Vector(p) for p in pts]; m = len(pts) - 1
    for i in range(m):
        a, b = r0 + (r1 - r0) * i / m, r0 + (r1 - r0) * (i + 1) / m; limb(pts[i], pts[i + 1], a, b, bark, n); ball(*pts[i + 1], b, bark, sub=1)
def roots(r, hgt, bark, n=5):
    for i in range(n): a = i * 6.283 / n + rnd(-.3, .3); limb((math.cos(a) * r * 2.5, math.sin(a) * r * 2.5, 0), (math.cos(a) * .02, math.sin(a) * .02, hgt), r * .42, r * .95, bark, 6)

def forest(v):
    if v == 0:      # old oak: a stout trunk forking low into three boughs, three separate crowns, toadstools between its roots
        bark = 'wood:#7d5230'; T = ('leaf.deep', '#4fa23a', '#8fd04f')
        with at(.5, .52, 0):
            roots(.085, .2, bark, 6); stem([(0, 0, 0), (.012, 0, .22), (0, .01, .43)], .105, .08, bark); F = (0, .01, .43)
            stem([F, (-.12, .13, .6), (-.2, .2, .76)], .06, .035, bark, 7); stem([F, (.13, -.12, .62), (.21, -.21, .78)], .055, .032, bark, 7); stem([F, (.02, .02, .7), (.01, .01, .9)], .055, .035, bark, 7)
            limb((-.12, .13, .6), (-.22, .08, .7), .025, .015, bark, 5); limb((.13, -.12, .62), (.24, -.1, .72), .022, .014, bark, 5)
            leafy([(-.25, .25, .9, .3), (.26, -.26, .93, .27), (.0, .0, 1.16, .32), (-.1, -.12, .9, .25), (-.2, .26, .78, .16), (.3, -.2, .8, .15)], T, clump=.07, stick=.18)
        canopy_shadow(.5, .52, .56, .3)
        mushroom(.72, .68, 1.1); mushroom(.8, .6, .75); mushroom(.3, .76, .8, '#f0a03a'); fern(.24, .58, .8); tufts(12, .12, .12, .9, .9, flowers=.1)
        top = 1.46
    elif v == 1:    # poplar: a clean tapered column, widest a third of the way up and drawn to a point
        bark = 'wood:#9a6a40'; T = ('#3f9338', '#62b53c', '#a9df57')
        with at(.5, .5, 0):
            roots(.05, .12, bark); stem([(0, 0, 0), (.005, 0, .25), (0, 0, .6)], .06, .04, bark)
            prof = [(.5, .2), (.68, .255), (.88, .265), (1.08, .245), (1.27, .21), (1.44, .165), (1.58, .115), (1.69, .07)]
            leafy([(0, 0, z, r) for z, r in prof], T, clump=.062, stick=.05, density=1.05)
        canopy_shadow(.5, .5, .36, .2)
        crag(.76, .68, .07, moss=.5, crack=False, strata=False); tufts(12, .14, .14, .88, .88, flowers=.3); bloom(.3, .72, .12, 'accent.white', 'daisy', s=.8)
        top = 1.76
    elif v == 2:    # cherry in blossom: a short leaning trunk under a low, wide crown; dark boughs and young green leaves show through
        bark = 'wood:#5e3a26'; T = ('#cf5f8b', '#ee8bb0', '#fbb3ca')
        with at(.5, .5, 0):
            roots(.06, .14, bark); stem([(0, 0, 0), (-.02, .02, .17), (-.05, .03, .31)], .075, .055, bark); F = (-.05, .03, .31)
            ends = [(-.3, .27, .56), (.25, -.27, .58), (.1, .14, .56), (-.12, -.16, .6), (-.02, .0, .68)]
            for e in ends: stem([F, ((F[0] + e[0]) / 2, (F[1] + e[1]) / 2, (F[2] + e[2]) / 2 + .03), e], .04, .02, bark, 6)
            s = leafy([(-.31, .29, .68, .2), (.28, -.3, .7, .2), (-.03, .0, .84, .26), (.15, .17, .68, .18), (-.15, -.18, .74, .2), (-.19, .1, .8, .19), (.14, -.12, .82, .2)], T, clump=.058, stick=.2,
                      accent=('#6fbf3d', '#8fd04f', '#58a83a'), accent_p=.1, core='#a8456f')
            for p, d in sprinkle(s, 46, .075): floret(p, d, rnd(.022, .028), '#fff1f6', '#f0679a')
        canopy_shadow(.5, .5, .56, .3)
        leaf_litter(22, .14, .14, .9, .9, ['#ffb7d0', '#ffd0e0', '#fff1f6']); tufts(12, .14, .14, .88, .88, flowers=0)
        top = 1.12
    elif v == 3:    # maple in autumn: a leaning trunk that forks into two limbs; the tall oval crown steps down to a low shoulder on the sunny side
        bark = 'wood:#6b4226'; T = ('#cf5a2c', 'leaf.autumn', '#ffcf4f')
        with at(.48, .5, 0):
            roots(.062, .16, bark); stem([(0, 0, 0), (.02, -.01, .3), (.045, -.02, .56)], .08, .058, bark); F = (.045, -.02, .56)
            stem([F, (.06, -.03, .78), (.07, -.035, 1.0)], .055, .034, bark, 8); stem([F, (-.08, .08, .7), (-.2, .2, .8)], .046, .028, bark, 7); stem([F, (.13, -.1, .72), (.2, -.15, .86)], .034, .02, bark, 6)
            leafy([(.06, -.03, 1.02, .28), (.075, -.035, 1.34, .26), (.085, -.04, 1.6, .18), (.21, -.16, 1.0, .18), (-.1, .1, 1.0, .22), (-.22, .22, .9, .2), (-.3, .3, .82, .14)], T, clump=.066, stick=.18, accent=('#e0612e', '#ffe072'), accent_p=.12)
        canopy_shadow(.5, .5, .5, .27)
        leaf_litter(20, .12, .12, .9, .9, ['#f09a36', '#e0612e', '#ffcf4f'], .026); tufts(10, .14, .14, .88, .88, flowers=0); crag(.24, .7, .06, crack=False, strata=False)
        top = 1.8
    else:           # birch: a white trunk with dark flecks and a dark foot, airy lobes of light yellow-green on fine dark twigs
        white = 'paint:#f6f1e4'; dark = 'paint:#4a3f3c'; T = ('#62ad3a', '#93d150', '#cfee7c')
        with at(.48, .5, 0):
            for i in range(5): a = i * 1.2566 + rnd(-.3, .3); limb((math.cos(a) * .09, math.sin(a) * .09, 0), (math.cos(a) * .01, math.sin(a) * .01, .12), .014, .034, 'paint:#6b5d56', 6)
            line = [Vector(p) for p in ((0, 0, 0), (.015, -.01, .35), (.03, -.015, .7), (.05, -.025, 1.02), (.06, -.03, 1.3))]
            limb(line[0], (0.004, -.003, .1), .05, .042, 'paint:#6b5d56', 9); stem([(0.004, -.003, .1)] + line[1:], .042, .02, white, 9)
            for i in range(11):                                # the flecks: dark lens-shaped marks on the camera side, some right round
                t = (i + rnd(.2, .8)) / 11 * .9 + .04; k = min(3, int(t * 4)); p = line[k].lerp(line[k + 1], t * 4 - k); r = .042 - .02 * t; a = rnd(-.3, 1.9)
                ball(p.x + math.cos(a) * r * .62, p.y + math.sin(a) * r * .62, p.z, r * rnd(.6, .78), dark, sz=rnd(.22, .34), sub=1)
            lobes = [(-.2, .2, .92, .2), (.22, -.22, .98, .19), (.05, .1, 1.18, .23), (-.1, -.12, 1.26, .2), (.06, -.03, 1.48, .2), (-.24, .1, 1.22, .15), (.25, -.08, 1.26, .15)]
            for i, m in enumerate(lobes[:5]): q = line[2].lerp(line[4], i / 5); limb(q, (m[0] * .8, m[1] * .8, m[2] - m[3] * .4), .014, .007, dark, 5)
            leafy(lobes, T, clump=.058, stick=.2, density=1.0)
        canopy_shadow(.5, .5, .46, .25)
        fern(.74, .7, .85); tufts(12, .14, .14, .88, .88, flowers=.35); bloom(.26, .68, .13, 'accent.violet', 'spike', s=.75); bloom(.34, .78, .1, 'accent.violet', 'spike', s=.65)
        top = 1.64
    return {'top': (.5, .5, top), 'trunk': (.5, .5, 0)}

def shrub(v):
    if v == 0:      # hydrangea: a full round shrub of small leaves, covered in flat pink and lilac heads
        s = leafy([(.5, .5, .2, .26), (.33, .56, .15, .19), (.64, .62, .14, .18), (.56, .36, .16, .19)], ('leaf.dark', 'leaf.mid', 'leaf.light'), clump=.042, density=1.15, stick=.16)
        for i, (p, d) in enumerate(sprinkle(s, 15, .12)): cluster(p, d, rnd(.058, .07), ('#b79cf0', '#d9c8ff') if i % 4 == 3 else ('#ff8fbd', '#ffc2dc', '#ffa3c8'), 11)
        tufts(10, .1, .1, .9, .9, flowers=.2)
    elif v == 1:    # low spreading ceanothus: pale leaves under clustered heads of blue blossom with light centres
        s = leafy([(.5, .52, .13, .2), (.3, .44, .11, .16), (.7, .58, .11, .17), (.42, .7, .1, .15), (.62, .36, .1, .15)], ('#4c9f4a', '#72c458', '#b4e56a'), clump=.046, density=1.15, stick=.18)
        for i, (p, d) in enumerate(sprinkle(s, 13, .115)):
            r = rnd(.05, .062); cluster(p, d, r, ('#3f8cf0', '#5aa6ff', '#7cbcff', '#4d7fe8'), 10, .55); q = p + d.normalized() * r * .62; ball(q.x, q.y, q.z, r * .3, 'flower:#eaf5ff', sub=1)
        tufts(10, .08, .08, .92, .92, flowers=.15); pebbles(3, .15, .7, .4, .9)
    else:           # wild thicket: a dark holly with red berries, a pale shrub in white flower, a fern and a stone
        s = leafy([(.4, .42, .22, .22), (.36, .4, .4, .16)], ('leaf.deep', '#3f8f3e', '#6fbf3d'), clump=.048, density=1.15); _fruit(s, 16, .028, 'fruit:#e2362f', .06, False)
        s = leafy([(.66, .64, .14, .19), (.52, .72, .1, .13)], ('#5fa83c', '#93d150', '#c9ee78'), clump=.046, density=1.15)
        for p, d in sprinkle(s, 9, .08): floret(p, d, .03, '#fffdf5', 'accent.sun')
        fern(.78, .34, .8); crag(.24, .74, .075, moss=.4, crack=False, strata=False); tufts(8, .1, .1, .9, .9, flowers=.2)

def rocks(v):
    if v == 0:      # one mossy boulder with a pup beside it
        crag(.45, .45, .3, '#b9b0a2', sx=1.12, sy=.95, sz=.86, rot=20, moss=.7, lichen=7); crag(.77, .68, .12, '#b9b0a2', moss=.5, strata=False, lichen=2); crag(.3, .78, .065, '#b9b0a2', crack=False, strata=False)
        tufts(14, .08, .08, .92, .92, flowers=.3, avoid=[(.25, .25, .7, .7)]); bloom(.2, .56, .13, 'accent.sun', 'daisy', centre='accent.orange', s=.8); fern(.8, .3, .6)
    elif v == 1:    # a warm stone outcrop of three with violet shade sides, lichen, and a fern in the gap
        c = 'wall.stoneWarm'
        crag(.36, .4, .26, c, sz=1.05, rot=40, violet=.2, lichen=6, moss=.3, top=.55, jit=.2); crag(.66, .5, .21, c, sx=1.2, sz=.75, rot=110, violet=.2, lichen=4, moss=.45, top=.5, jit=.2); crag(.48, .75, .13, c, sz=.7, moss=.6, violet=.2, strata=False, jit=.2)
        fern(.8, .78, .8); fern(.2, .7, .65); tufts(12, .08, .08, .92, .92, flowers=.2, avoid=[(.2, .25, .8, .7)]); pebbles(4, .6, .8, .9, .92, c)
        for p in ((.84, .3), (.18, .5)): bloom(p[0], p[1], .11, 'accent.violet', 'spike', s=.7)
    else:           # blue-grey slabs: a standing stone beside a flat one, toadstools at the foot
        c = '#8d9cb8'
        crag(.44, .44, .19, c, sx=.95, sy=.72, sz=2.3, rot=30, top=.88, sink=.12, lichen=6, moss=.5); crag(.68, .6, .2, c, sx=1.1, sz=.55, rot=70, moss=.7, lichen=3); crag(.3, .72, .1, c, sz=.6, strata=False)
        mushroom(.6, .84, 1.0); mushroom(.7, .88, .7); tufts(12, .08, .08, .92, .92, flowers=.25, avoid=[(.25, .3, .8, .7)]); bloom(.84, .36, .12, 'accent.violet', 'spike', s=.7)

def reeds(v):
    if v == 0:      # a reed bed: a wide stand of blades, bulrush heads standing a little above it
        canopy_shadow(.5, .5, .42, .26, z=.1, dx=.05)
        for i in range(46):
            a = rnd(0, 6.28); q = math.sqrt(rnd()); x, y = .5 + math.cos(a) * q * .36, .5 + math.sin(a) * q * .36
            rush(x, y, rnd(.18, .32), math.cos(a) * rnd(.03, .13), math.sin(a) * rnd(.03, .13), .027, pick(['#5d9a3a', '#6fb04a', '#8cc955', '#4c8a3a', '#a9d45f']))
        for x, y, h in ((.5, .42, .4), (.34, .5, .35), (.66, .56, .33), (.46, .7, .27), (.7, .36, .3), (.26, .36, .27), (.58, .5, .37), (.3, .68, .23), (.76, .7, .23)):
            cattail(x, y, h, (x - .5) * rnd(.2, .5), (y - .5) * rnd(.2, .5), 1.15)
        pebbles(5, .2, .7, .8, .88); crag(.84, .58, .05, crack=False, strata=False)
    else:           # pampas: a dark tussock of blades under big cream plumes, with a flat stone
        canopy_shadow(.5, .5, .38, .24, z=.1, dx=.05)
        for i in range(40):
            a = rnd(0, 6.28); q = math.sqrt(rnd()) * .28; x, y = .5 + math.cos(a) * q, .5 + math.sin(a) * q
            rush(x, y, rnd(.22, .4), math.cos(a) * rnd(.06, .2), math.sin(a) * rnd(.06, .2), .028, pick(['#3f8a3a', '#4c9a40', '#357a36', '#5fae45', '#2f6f38']))
        for x, y, h in ((.5, .46, .7), (.36, .5, .56), (.63, .56, .6), (.46, .66, .46), (.68, .4, .5), (.3, .64, .42), (.56, .32, .58), (.42, .36, .64)):
            dx, dy = (x - .5) * rnd(.4, .8) + .03, (y - .5) * rnd(.4, .8); t = stalk(x, y, h, dx, dy, .012, .007, 'straw:#c9c27a', 4, 4); c = pick(['#fff6de', '#fbeccb', '#fffaf0'])
            for i in range(7): ball(t.x + dx * .06 * i, t.y + dy * .06 * i, t.z - .05 + i * .04, (.058 - abs(i - 2) * .008) * (1 if i < 6 else .6), 'straw:' + c, sx=.85, sy=.85, sz=1.25, sub=1, jit=.18)
        crag(.76, .78, .1, sz=.5, crack=False, strata=False, moss=.3); pebbles(4, .15, .7, .5, .9); bloom(.22, .4, .14, 'accent.sun', 'daisy', centre='accent.orange', s=.7)

def scots_pine(x, y, h=1.45):
    "A Scots pine: a bare, leaning orange-brown trunk with branch stubs under flat clouds of dark needles, sunlit on top."
    bark = 'wood:#b8693a'; T = ('#1f6b4a', '#2f8a57', '#63b86a')
    with at(x, y, 0):
        roots(.05, .12, 'wood:#8b5a34'); limb((0, 0, 0), (.01, 0, .16), .07, .058, 'wood:#8b5a34', 9)
        line = [(.01, 0, .16), (.03, -.02, .5), (.02, -.03, .85), (.0, -.01, h - .28)]; stem(line, .058, .032, bark)
        limb((.03, -.02, .52), (.13, -.1, .6), .018, .008, bark, 5); limb((.025, -.03, .66), (-.08, .05, .74), .016, .006, bark, 5)       # dead stubs
        stem([(.02, -.03, .85), (-.14, .13, h - .44), (-.24, .22, h - .4)], .03, .018, bark, 6); stem([(.01, -.02, h - .4), (.16, -.14, h - .3), (.24, -.2, h - .27)], .026, .016, bark, 6)
        pads = [(-.27, .25, h - .36, .17), (-.14, .28, h - .37, .13), (-.3, .12, h - .38, .12),                # a low pad on the sunny bough
                (.0, .0, h - .17, .2), (.2, -.17, h - .2, .17), (-.14, .08, h - .15, .16), (.1, .12, h - .19, .15), (-.02, -.18, h - .18, .15), (.3, -.24, h - .24, .11),
                (.02, -.02, h - .03, .15), (.14, -.1, h - .05, .11)]                                          # the flat top
        leafy(pads, T, clump=.052, flat=.5, stick=.16, density=1.05, bias=.12)

def bough_fir(x, y, h=1.2, r=.44, tiers=6, tones=('#1f6b4a', '#2f8a57', '#58b070'), n=7, droop=.07, cones=0, width=.56, lift=0.0, bark='wood:leaf.trunkDark', tb=None, sweep=1.0, hf=1.5, core=True):
    """A conifer of separate layered boughs: `tiers` whorls of n ridged blades that shrink to the tip, sunlit (tones[2]) on the
    left. droop > 0 hangs the tips, droop < 0 sweeps them up (a larch). cones: brown tapered cones hung under the low boughs."""
    with at(x, y, 0):
        tb = h * .13 if tb is None else tb; cyl(0, 0, 0, r * .15, h * .8, bark, r * .04, 8)
        for i in range(4): a = i * 1.57 + rnd(0, .8); limb((math.cos(a) * r * .2, math.sin(a) * r * .2, 0), (0, 0, tb * .7), r * .035, r * .08, bark, 5)
        span = h - tb; tips = []
        for i in range(tiers):
            t = i / tiers; z0 = tb + span * t * .95 + .03; rr = r * (1 - t * .8) ** sweep; hh = span / tiers * hf; nn = max(5, n - i // 2)
            bough_tier(z0, rr, nn, droop * (1 - t * .6) * (r / .44), hh, tones, ph=i * .7 + rnd(0, .5), width=width, lift=lift, core=core)
            if i < 2: tips += [(z0, rr, i * .7 + k * 6.283 / nn) for k in range(nn)]
        lit_mesh(*_cone(0, 0, h - span / tiers * 1.2, r * .14, span / tiers * 1.2 + .02, 6), tones)
        for k in range(cones):                                # brown tapered cones hang under the camera-side boughs of the two lowest whorls
            a = .15 + k * 1.45 / max(1, cones - 1) + rnd(-.08, .08); lo = k % 2 == 0; z0 = tb + .03 + (0 if lo else span / tiers * .95); rr = r * (1 if lo else (1 - .8 / tiers) ** sweep) * rnd(.72, .86)
            p = Vector((math.cos(a) * rr, math.sin(a) * rr, z0 - .015)); limb(p + Vector((0, 0, .03)), p, .012, .034, 'wood:#9a6236', 7); limb(p, p - Vector((0, 0, .1)), .034, .01, 'wood:#8a5630', 7)

def pine2(v):
    if v == 0:      # a Scots pine: bare orange trunk, flat cloud crown; a toadstool at its foot
        scots_pine(.48, .52, 1.45); canopy_shadow(.5, .5, .46, .25); tufts(10, .1, .1, .9, .9, flowers=.25); mushroom(.76, .72, .9); mushroom(.84, .64, .6); fern(.24, .7, .6)
        top = (.48, .52, 1.45)
    elif v == 1:    # a broad squat fir of drooping layered boughs with brown cones, and a mossy rock
        bough_fir(.48, .48, h=1.2, r=.45, tiers=5, n=8, droop=.1, cones=5, width=.72, hf=1.6); canopy_shadow(.5, .5, .5, .27)
        crag(.82, .74, .075, moss=.6, crack=False, strata=False); tufts(10, .1, .1, .9, .9, flowers=.15)
        top = (.48, .48, 1.2)
    else:           # a tall narrow larch in light yellow-green, its whorls swept up and the trunk showing between them; a sapling beside it
        L = ('#3a8540', '#5fae45', '#98cf55')
        bough_fir(.46, .47, h=1.84, r=.3, tiers=8, n=7, droop=-.045, tones=L, width=.42, lift=.02, bark='wood:#8b5a34', tb=.3, sweep=.8, hf=.85, core=False); canopy_shadow(.5, .5, .36, .2)
        bough_fir(.8, .76, h=.5, r=.14, tiers=4, n=6, droop=-.02, tones=L, bark='wood:#8b5a34', tb=.08, hf=1.0, width=.45); tufts(10, .1, .1, .9, .9, flowers=.2); crag(.24, .72, .055, crack=False, strata=False)
        top = (.46, .47, 1.84)
    return {'top': top}

run_decor(forest=(1, 1, 5, forest), bush=(1, 1, 3, shrub), rock=(1, 1, 3, rocks), reed=(1, 1, 2, reeds), pine2=(1, 1, 3, pine2))
