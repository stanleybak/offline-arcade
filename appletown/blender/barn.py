# SPRITES: barn:1
# The barn (3x3): the town's storage landmark. Red boards, white trim, a gambrel roof whose end faces the sun, a cupola.
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *

def barn(v):
    b = walls(.4, .32, 2.3, 2.42, .84, 'board:wall.barnRed', style='board', base='stonewall:wall.stone', base_h=.11, trim='paint:wall.boardWhite', corner=.07, plate=.06)
    r = roof_gambrel(b, rise=1.0, axis='y', col='#8892b0', style='shingle', trim='paint:wall.boardWhite', over=.14, over_end=.14)
    barn_door(b, 'L', .95, w=.84, h=.68)
    barn_door(b, 'L', .95, z=1.02, w=.36, h=.36, name='loft')
    with on(b, 'L', .95, 0):      # hoist beam with a hook above the loft door, lamps beside the big doors
        limb((0, 0, 1.56), (0, .3, 1.56), .028, .028, 'wood:trim.wood', 6); limb((0, .26, 1.56), (0, .26, 1.44), .006, .006, 'metal:trim.iron', 4); ball(0, .26, 1.43, .02, 'metal:trim.iron', sub=1)
        for sx in (-1, 1): box(sx * .62, .04, .62, .05, .05, .08, 'glasslit:x', .006); cyl(sx * .62, .04, .7, .045, .03, 'metal:trim.iron', 0, 4)
    sign_board(b, 'L', 1.62, .5, 'wheat', w=.22, h=.24)
    for u in (.4, 1.05, 1.7): window(b, 'R', u, .4, w=.24, h=.26, frame='paint:wall.boardWhite', sill='paint:wall.boardWhite')
    cupola(b.cx, b.cy, r.ridge_z, w=.36, h=.26, col='poppy', name='vane')
    # the yard
    paving(.95, 2.46, 1.75, 2.95, col='ground.dirt', size=.2)
    hay_bale(.42, 2.72, 0); hay_bale(.44, 2.74, 4, z=.17); hay_bale(.8, 2.8, 90 - 8); hay_bale(.22, 2.3, 90, round_=True)
    cart(2.66, 1.25, rot=90, load='hay'); barrel(2.55, 2.22, .1, .25); barrel(2.76, 2.3, .09, .22); crate(2.56, 2.5, .2, 12); crate(2.58, 2.5, .15, -8, z=.2)
    sack(2.1, 2.62, .9); sack(2.27, 2.7, .8); churn(1.98, 2.78, .85); churn(1.84, 2.62, .85)
    fence([(.06, 2.94), (.06, 1.6)], kind='rail'); fence([(2.94, .3), (2.94, .95)], kind='rail')
    bush(2.75, 2.8, .14, flowers='accent.sun'); bush(.2, 1.9, .13)
    tufts(60, .05, 2.5, 2.95, 2.95, avoid=[(.9, 2.4, 1.8, 3)]); tufts(30, 2.4, .3, 2.95, 2.5); tufts(14, .02, .4, .36, 2.5)
    return {'ridge': (b.cx, b.cy, r.ridge_z)}

run(barn=(3, 3, 1, barn))
