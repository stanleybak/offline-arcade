# SPRITES: filler:6
# Ground-level filler for the empty tiles between pieces (type `filler`, all 1x1, nothing taller than a third of a tile):
#   0 long grass with seed heads    1 wildflower patch    2 tree stump    3 fallen mossy log    4 mushroom ring    5 two small shrubs
# Parts come from kit.py and decor_lib.py.
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from decor_lib import *

def long_grass():         # tussocks of long grass, sunlit on the left and dark at the root, under pale seed heads, with three small flowers
    for cx, cy, n, sc in ((.4, .42, 18, 1.0), (.66, .6, 14, .85), (.3, .72, 10, .7), (.7, .3, 9, .65)):
        ball(cx, cy, .0, .09 * sc, 'leaf:#3f8a3a', sz=.35, sub=1, jit=.1)                                                   # the dark root of the tussock
        for i in range(n):
            a = rnd(0, 6.28); q = math.sqrt(rnd()) * .1 * sc; x, y = cx + math.cos(a) * q, cy + math.sin(a) * q; lit = Vector((math.cos(a), math.sin(a), 0)).dot(LITE) + rnd(-.3, .3)
            rush(x, y, rnd(.15, .27) * sc, math.cos(a) * rnd(.04, .12), math.sin(a) * rnd(.04, .12), .021 * sc, pick(['#a9df57', '#c3ea6e', '#96d65a']) if lit > .15 else pick(['#5fae45', '#7cc452']) if lit > -.35 else pick(['#3f8a3a', '#4c9a40']))
        for i in range(4 if sc > .8 else 2):
            a = rnd(0, 6.28); t = stalk(cx + rnd(-.04, .04), cy + rnd(-.04, .04), rnd(.27, .36) * sc, math.cos(a) * .06, math.sin(a) * .06, .007, .005, 'straw:#cdd27a', 3, 4)
            for k in range(5): ball(t.x + math.cos(a) * .006 * k, t.y + math.sin(a) * .006 * k, t.z - .03 + k * .022, .026 - k * .004, 'straw:' + pick(['#fff3c4', '#f6e6a8', '#fff8d8']), sz=1.35, sub=1, jit=.15)
    bloom(.54, .78, .13, 'accent.white', 'daisy', s=1.05); bloom(.8, .5, .12, 'accent.poppy', 'poppy', s=1.0); bloom(.22, .52, .11, 'accent.sun', 'daisy', centre='accent.orange', s=.95)
    tufts(8, .1, .1, .9, .9, flowers=.2)

def wildflowers():        # a low patch in drifts: buttercups, pink clover, white daisies, a few bluebells
    tufts(26, .08, .08, .92, .92, flowers=0, s=1.1)
    def drift(cx, cy, r, n, col, kind, h0, h1, s):
        spots = []
        for i in range(200):
            a = rnd(0, 6.28); q = math.sqrt(rnd()) * r; x, y = cx + math.cos(a) * q, cy + math.sin(a) * q * .8
            if all(math.hypot(x - a_, y - b_) > .07 for a_, b_ in spots): spots.append((x, y))
            if len(spots) >= n: break
        for x, y in spots: bloom(x, y, rnd(h0, h1), col, kind, s=s, centre='accent.orange' if col == 'accent.sun' else 'accent.sun')
    drift(.32, .36, .2, 10, 'accent.sun', 'daisy', .08, .13, .95); drift(.68, .46, .18, 9, 'accent.pink', 'rose', .07, .12, .85)
    drift(.42, .74, .2, 10, 'accent.white', 'daisy', .08, .13, .95); drift(.76, .76, .12, 5, '#5a7df0', 'spike', .13, .17, .8)

def stump():              # an old stump with rings, a mossy side, bracket fungus, an ivy trail and a shoot
    bark = 'wood:#7d5230'; x, y, r, h = .5, .48, .15, .17
    for i in range(6): a = i * 1.047 + rnd(-.2, .2); limb((x + math.cos(a) * r * 1.7, y + math.sin(a) * r * 1.7, 0), (x + math.cos(a) * r * .5, y + math.sin(a) * r * .5, h * .6), r * .22, r * .45, bark, 6)
    cyl(x, y, 0, r * 1.12, h, bark, r, 12); cyl(x, y, h, r * .97, .012, 'wood:#eccb92', n=12)
    for k, c in ((.74, '#d7a868'), (.5, '#eccb92'), (.27, '#d7a868'), (.1, '#b98a52')): cyl(x + .008, y + .005, h + .012 + (.76 - k) * .004, r * k, .003, 'wood:' + c, n=12)
    with at(x, y, h + .014, 20): box(.0, .0, 0, r * .9, .006, .004, 'paint:#8a6238', 0)                                  # a split in the top
    for i in range(14): a = rnd(2.0, 4.6); z = rnd(.02, h + .01); ball(x + math.cos(a) * r * 1.05, y + math.sin(a) * r * 1.05, z, rnd(.022, .04), 'leaf:' + pick(['#6fae3a', '#8cc84a', '#5a9a36']), sz=.6, sub=1, jit=.15)
    for a, z, s in ((.5, .07, 1.0), (.9, .11, .8), (.2, .12, .7)):                                                       # bracket fungus on the camera side
        with at(x + math.cos(a) * r * 1.05, y + math.sin(a) * r * 1.05, z, math.degrees(a)): ball(.02, 0, 0, .042 * s, 'paint:#f1c27a', sy=1.3, sz=.3, sub=2); ball(.022, 0, .008, .03 * s, 'paint:#fff0cf', sy=1.3, sz=.25, sub=1)
    t = stalk(x - .03, y - .02, .16, .03, -.02, .008, .005, 'leaf:#5a9a36', 3, 4, h)                                    # a new shoot with two leaves
    for sg in (-1, 1): ball(t.x + sg * .03, t.y, t.z, .032, 'leaf:#9bd860', sx=1, sy=.55, sz=.3, sub=1)
    mushroom(.74, .7, .9, '#f0a03a'); mushroom(.8, .62, .6, '#f0a03a'); fern(.24, .66, .7); tufts(12, .1, .1, .9, .9, flowers=.25, avoid=[(.3, .28, .7, .68)])

def fallen_log():         # a mossy log lying along the tile with a broken branch stub, toadstools and a fern
    bark = 'wood:#7d5230'; a, b = Vector((.2, .56, .085)), Vector((.8, .46, .095))
    limb(a, b, .09, .08, bark, 12); d = (b - a).normalized()
    for p, r in ((a, .09), (b, .08)):
        e = p + d * (.004 if p is b else -.004); limb(e, e + d * (.006 if p is b else -.006), r * .88, r * .88, 'wood:#eccb92', 12); limb(e, e + d * (.012 if p is b else -.012), r * .5, r * .5, 'wood:#d7a868', 10); limb(e, e + d * (.016 if p is b else -.016), r * .16, r * .16, 'wood:#7a4c2c', 8)
    limb(a.lerp(b, .62), a.lerp(b, .66) + Vector((.03, .1, .1)), .03, .024, bark, 7); q = a.lerp(b, .66) + Vector((.03, .1, .1)); ball(q.x, q.y, q.z, .022, 'wood:#eccb92', sub=1)
    for i in range(34):                                                                                                 # moss along the top
        t = rnd(.05, .95); p = a.lerp(b, t); r = .09 - .01 * t; an = rnd(-.9, .7); ball(p.x - d.y * math.sin(an) * r, p.y + d.x * math.sin(an) * r, p.z + math.cos(an) * r, rnd(.022, .042), 'leaf:' + pick(['#6fae3a', '#8cc84a', '#5a9a36', '#a3d655']), sz=.55, sub=1, jit=.15)
    for t, s in ((.2, .9), (.3, .65), (.82, .8)): p = a.lerp(b, t); mushroom(p.x + .02, p.y + .12, s)
    with at(0, 0, 0):
        p = a.lerp(b, .45); ball(p.x + .015, p.y + .085, p.z + .0, .018, 'paint:#3b2a3a', sx=.6, sz=1.3, sub=1)        # a knot hole
    fern(.78, .72, .75); fern(.2, .3, .6); tufts(12, .08, .08, .92, .92, flowers=.3, avoid=[(.12, .36, .88, .68)]); bloom(.5, .8, .12, 'accent.violet', 'spike', s=.7)

def mushroom_ring():      # toadstools in two tight clusters: one hero with its young round it, three more beside
    mushroom(.4, .46, 1.3); mushroom(.49, .52, .72); mushroom(.34, .56, .6); mushroom(.45, .6, .5, '#d83a4a'); mushroom(.32, .44, .45)
    mushroom(.68, .56, .8, '#f0a03a'); mushroom(.74, .63, .55, '#f0a03a'); mushroom(.63, .65, .45, '#f0a03a')
    fern(.6, .36, .5); ltufts(5, .3, .38, .76, .7, s=.75); tufts(6, .1, .1, .9, .9, flowers=.2, avoid=[(.22, .34, .84, .76)])

def small_shrubs():       # two low shrubs, one dotted with yellow flowers, and a stone between them
    s = leafy([(.3, .6, .12, .17), (.2, .7, .08, .11)], ('leaf.dark', 'leaf.mid', 'leaf.light'), clump=.04, density=1.15, stick=.18)
    for p, d in sprinkle(s, 8, .08): floret(p, d, .028, 'accent.sun', 'accent.orange')
    leafy([(.7, .36, .1, .15), (.8, .3, .07, .1)], ('#3a8c46', '#5db552', '#a3dc62'), clump=.04, density=1.15, stick=.18)
    crag(.56, .62, .07, moss=.4, crack=False, strata=False); tufts(12, .08, .08, .92, .92, flowers=.3, avoid=[(.12, .45, .5, .85), (.55, .2, .9, .5)])

PIECES = (long_grass, wildflowers, stump, fallen_log, mushroom_ring, small_shrubs)
def filler(v): return PIECES[v]()

run_decor(filler=(1, 1, 6, filler))
