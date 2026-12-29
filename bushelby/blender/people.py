# people.py : Bushelby's people. One simple original low-poly figure, dressed five ways, rendered from the game's angle
# in 8 directions: one standing frame and a 6-frame walk. Sprites are named <who>_<dir>_<frame> (frame 0 = standing,
# 1..6 = walk; dir k faces k * 45 degrees from +x towards +y) and go to the sheet of the same name as <who>.
# Run: env PATH=/usr/bin:/bin ~/.local/bin/memcap 8G blender -b -P bushelby/blender/people.py -- [who ...]
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from bk import *

SKIN = ['#f6c79c', '#e8a878', '#c98a5e', '#8d5a3b']
WHO = dict(
 hand=dict(scale=3, skin=SKIN[0], hair='#8a4b22', top='#fff0cc', pants='#2f9fa6', boots='#c9432f', hat='straw', bib=True, pack=True),
 help=dict(scale=2, skin=SKIN[2], hair='#33241d', top='#ffd23f', pants='#e2603a', boots='#6b4630', hat='bandana', bib=True, pack=True, hatcol='#3ba55d'),
 c1=dict(scale=2, skin=SKIN[1], hair='#5b3a24', top='#ef6f9a', pants='#8d5cab', boots='#6b4630', hat='bun', skirt=True, bag='#f6c453'),
 c2=dict(scale=2, skin=SKIN[0], hair='#c9c2b8', top='#fbf6ea', pants='#636a82', boots='#4a2b22', hat='cap', vest='#3f9338', hatcol='#8c5a3d', tache=True),
 c3=dict(scale=2, skin=SKIN[3], hair='#2a1a14', top='#4db8ff', pants='#f2b632', boots='#fbf6ea', hat='beanie', hatcol='#e4572e', size=.84, bag='#5b86cf'),
)

def person(P, f):
    walk = f > 0; ph = 2 * pi * (f - 1) / 6 if walk else 0; sw = sin(ph) if walk else 0; cw = cos(ph) if walk else 0
    bob = .028 * abs(sw) if walk else 0; lean = 5 if walk else 0
    skin = Mt(P['skin']); top = Mt(P['top']); pants = Mt(P['pants']); boots = G(P['boots'], rough=.5); hair = Mt(P['hair']); dark = Mt('#3a2620')
    feet = []
    for sgn in (1, -1):                                   # sgn 1: the figure's left side (+y)
        fx = .17 * sw * sgn; lift = .075 * max(0, cw * sgn) if walk else 0
        feet.append(fx)
        rbox(fx + .035, sgn * .1, lift, .21, .135, .115, boots, r=.045)
        if not P.get('skirt'): limb((0, sgn * .09, .44 + bob), (fx, sgn * .1, lift + .09), .078, .07, pants)
        else: limb((0, sgn * .09, .3 + bob), (fx, sgn * .1, lift + .09), .05, .05, skin)
    with at(0, 0, bob):
        with tf(ry=lean):
            if P.get('skirt'):
                lathe([(.25, .17), (.235, .3), (.19, .5)], pants, n=16)
            rbox(0, 0, .36, .27, .36, .2, pants, r=.08)
            rbox(0, 0, .5, .28, .39, .31, top, r=.1)
            if P.get('bib'):
                rbox(.128, 0, .47, .04, .2, .22, pants, r=.015)
                for sgn in (1, -1):
                    box(.0, sgn * .1, .79, .3, .045, .025, pants, .008); sph(.15, sgn * .075, .66, .022, G('#f6c453'))
            if P.get('vest'):
                v = Mt(P['vest'])
                for sgn in (1, -1): rbox(.02, sgn * .135, .49, .27, .13, .29, v, r=.05)
                rbox(-.07, 0, .49, .16, .4, .29, v, r=.05)
            for sgn in (1, -1):
                hx = -.15 * sw * sgn; hz = .47 + .03 * abs(sw)
                if P.get('bag') and sgn < 0: hx, hz = .05, .5
                limb((0, sgn * .225, .74), (hx, sgn * .265, hz), .062, .055, top); sph(hx, sgn * .265, hz - .02, .064, skin, sub=2)
                if P.get('bag') and sgn < 0:
                    b = Mt(P['bag'], noise=.08, nscale=30)
                    rbox(hx + .02, sgn * .29, hz - .3, .2, .1, .2, b, r=.03); torus(.07, .014, b, z=0) if False else None
                    limb((hx - .05, sgn * .29, hz - .11), (hx, sgn * .27, hz), .012, .012, b); limb((hx + .09, sgn * .29, hz - .11), (hx, sgn * .27, hz), .012, .012, b)
            if P.get('pack'):                               # the wicker pannier that the stack rides on
                w = Mt('#c98a3c', noise=.12, nscale=40, var=.08); w2 = Mt('#a8702c')
                lathe([(.1, .4), (.14, .5), (.16, .68), (.15, .7), (.12, .7), (.12, .66)], w, n=12) if False else None
                with at(-.235, 0, 0):
                    lathe([(.095, .4), (.13, .46), (.15, .7), (.13, .7), (.12, .62)], w, n=12)
                    torus(.15, .022, w2, z=.7, n=14, k=6); torus(.125, .014, w2, z=.52, n=12, k=5)
            # head
            sph(.01, 0, .99, .205, skin, 1, 1.03, .96)
            for sgn in (1, -1):
                sph(.19, sgn * .085, 1.0, .037, dark, .6, 1, 1.3, sub=2); sph(.15, sgn * .16, .94, .045, Mt(mix(P['skin'], '#ff6f6f', .45)), .7, .8, .8, sub=2)
                sph(0, sgn * .2, .98, .045, skin, sub=2)
            sph(.21, 0, .955, .028, Mt(shade(P['skin'], -.12)), sub=2)
            if P.get('tache'): sph(.2, 0, .915, .035, hair, .6, 2.2, .7, sub=2)
            h = P['hat']; hc = Mt(P.get('hatcol', '#e9c46a'))
            sph(-.03, 0, 1.03, .207, hair, 1, 1.04, .95)
            if h == 'straw':
                st = Mt('#f0c860', noise=.1, nscale=40); st2 = Mt('#d9a53c')
                with tf(-.02, 0, 1.125, ry=-10):
                    lathe([(.0, 0), (.3, 0), (.305, .02), (.19, .035), (.175, .15), (.13, .19), (0, .2)], st, n=18)
                    torus(.188, .026, G('#e4472e'), z=.055, n=16, k=6); torus(.3, .014, st2, z=.012, n=18, k=5)
            elif h == 'cap':
                with tf(0, 0, 1.13, ry=-8): sph(-.01, 0, .02, .215, hc, 1.05, 1.05, .42); rbox(.2, 0, -.02, .16, .22, .03, hc, r=.012); sph(-.01, 0, .1, .03, hc, sub=2)
            elif h == 'beanie':
                with tf(0, 0, 1.06): lathe([(.215, 0), (.22, .05), (.19, .15), (.1, .22), (0, .24)], hc, n=14); torus(.215, .035, Mt('#fff8e6'), z=.02, n=14, k=6); sph(0, 0, .27, .06, Mt('#fff8e6'), sub=2)
            elif h == 'bandana':
                with tf(0, 0, 1.07, ry=-10): lathe([(.212, 0), (.215, .05), (.17, .12), (0, .15)], hc, n=14); sph(-.21, 0, .02, .05, hc, sub=2); limb((-.2, 0, .02), (-.3, .05, -.08), .03, .012, hc); limb((-.2, 0, .02), (-.3, -.05, -.06), .03, .012, hc)
            elif h == 'bun':
                sph(-.17, 0, 1.17, .09, hair, sub=2); sph(.03, 0, 1.08, .2, hair, 1, 1.02, .6); torus(.09, .02, Mt('#ffd23f'), z=1.14, n=10, k=5) if False else None

for who, P in WHO.items():
    for d in range(8):
        for f in range(7):
            name = '%s_%d_%d' % (who, d, f)
            if not want(name): continue
            reset(7)
            with at(0, 0, 0, rot=d * 45, s=P.get('size', 1)): person(P, f)
            shot(who, name, scale=P['scale'], samples=96)
