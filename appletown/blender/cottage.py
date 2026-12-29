# SPRITES: cottage:3
# The cottage (2x2 home), three different little houses, each with a dressed plot inside its footprint.
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *

def rose_cottage():      # cream plaster, terracotta tiles, ridge along x; blue door and green shutters on the sunny wall
    b = walls(.24, .2, 1.62, 1.42, .78, 'plaster:wall.cream')
    r = roof_gable(b, rise=.56, axis='x', col='terracotta', style='tile')
    chimney(1.22, .6, r.zat(1.22, .6) - .15, r.ridge_z + .2)
    door(b, 'L', .36, col='door.blue', steps=2, lamp=True)
    window(b, 'L', .98, .3, w=.32, shutters='door.green', flowerbox=['accent.pink', 'accent.white', 'accent.sun'])
    window(b, 'R', .36, .3, shutters='door.green'); window(b, 'R', .9, .3, shutters='door.green')
    window(b, 'R', .61, .86, w=.18, h=.2, bars=(1, 0), sill=None)
    stepping_stones([(.6, 1.72), (.57, 1.9)])
    fence([(.08, 1.93), (.38, 1.93)]); fence([(.8, 1.93), (1.93, 1.93), (1.93, .5)])
    flower_bed(.95, 1.58, 1.55, 1.8, ['accent.poppy', 'accent.sun', 'accent.pink', 'accent.white'])
    bush(1.78, 1.1, .15, flowers='accent.pink'); bush(1.8, .72, .12); bush(.2, 1.66, .15, flowers='accent.white')
    pot(.86, 1.55, .055, flowers='accent.sun')
    tufts(46, .05, 1.48, 1.9, 1.9, avoid=[(.4, 1.4, .8, 2), (.9, 1.5, 1.6, 1.85)]); tufts(22, 1.66, .3, 1.9, 1.5); tufts(10, .02, .3, .2, 1.4)

def teal_cottage():      # butter clapboard, teal shingle hip roof, red door under a little porch, hedge and paved path
    b = walls(.3, .26, 1.62, 1.38, .86, 'board:wall.butter', style='siding', trim='paint:trim.white')
    r = roof_hip(b, rise=.4, over=.1, col='teal', style='shingle', trim='paint:trim.white')
    chimney(.62, .5, r.zat(.62, .5) - .15, r.ridge_z + .16, mat='stonewall:wall.stone')
    door(b, 'L', .69, col='door.red', steps=1, porch='gable', porch_col='poppy', glass=True, frame='paint:trim.white')
    window(b, 'L', .2, .34, w=.22, frame='paint:trim.white', lit=True); window(b, 'L', 1.12, .34, w=.24, frame='paint:trim.white', flowerbox=['accent.poppy', 'accent.white'])
    window(b, 'R', .3, .34, w=.24, frame='paint:trim.white', shutters='door.red'); window(b, 'R', .82, .34, w=.24, frame='paint:trim.white', shutters='door.red')
    dormer(r, b, 'L', .98, col='teal', style='shingle', mat='board:wall.butter', frame='paint:trim.white')
    paving(.78, 1.5, 1.12, 1.95, size=.16)
    hedge([(.1, 1.9), (.66, 1.9)], flowers='accent.pink'); hedge([(1.26, 1.9), (1.9, 1.9), (1.9, 1.0)], flowers='accent.pink')
    barrel(1.82, .6, .085, .2); pot(.56, 1.6, .06, flowers='accent.poppy'); pot(1.34, 1.6, .06, flowers='accent.poppy')
    bush(.2, 1.6, .13); flower_bed(1.68, 1.05, 1.82, 1.6, ['accent.violet', 'accent.white', 'accent.sun'], edge=None)
    tufts(40, .05, 1.46, 1.8, 1.85, avoid=[(.7, 1.4, 1.2, 2)]); tufts(8, .02, .3, .2, 1.4); tufts(8, 1.68, .3, 1.9, .9)

def thatch_cottage():    # white plaster with dark beams, steep straw thatch, the gable end and green door facing the sun; low stone wall
    b = walls(.32, .2, 1.58, 1.42, .72, 'plaster:wall.white', style='timber', base='stonewall:wall.stoneWarm', base_h=.12)
    r = roof_gable(b, rise=.78, axis='y', col='straw', style='thatch', trim='wood:trim.wood', over=.16, over_end=.12, ridge=.05)
    chimney(1.25, .55, r.zat(1.25, .55) - .15, r.ridge_z + .05, mat='brick:wall.brickTan', w=.22)
    door(b, 'L', .63, col='door.green', steps=1, frame='wood:trim.wood', porch='hood', porch_col='straw')
    window(b, 'L', .63, .98, w=.2, h=.22, frame='wood:trim.wood', bars=(1, 1), flowerbox=['accent.poppy', 'accent.sun'])
    window(b, 'L', 1.06, .32, w=.2, h=.3, frame='wood:trim.wood', bars=(1, 1))
    window(b, 'R', .32, .3, w=.26, h=.3, frame='wood:trim.wood', bars=(2, 1), flowerbox=['accent.pink', 'accent.violet', 'accent.white'])
    window(b, 'R', .9, .3, w=.26, h=.3, frame='wood:trim.wood', bars=(2, 1), lit=True)
    stepping_stones([(.94, 1.62), (.9, 1.8), (.93, 1.95)], r=.08, col='wall.stoneWarm')
    stone_wall([(.1, 1.92), (.66, 1.92)], col='wall.stoneWarm'); stone_wall([(1.2, 1.92), (1.92, 1.92), (1.92, .9)], col='wall.stoneWarm')
    for i in range(4): flower(1.74 + rnd(-.03, .03), .5 + i * .13, rnd(.34, .46), 'accent.sun', '#7a4a22')
    churn(.42, 1.6, .8); bush(1.5, 1.66, .15, flowers='accent.violet'); bush(.2, 1.62, .12, berries='accent.poppy'); sack(1.75, 1.2, .7)
    tufts(44, .05, 1.48, 1.85, 1.88, avoid=[(.75, 1.4, 1.1, 2)]); tufts(8, .04, .3, .26, 1.4); tufts(10, 1.64, .3, 1.88, 1.4)

def cottage(v): (rose_cottage, teal_cottage, thatch_cottage)[v]()

run(cottage=(2, 2, 3, cottage))
