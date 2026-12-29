# SPRITES: tree:2 pine:2
# The apple tree and the pine (1x1 decorations), two variants each.
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *

def apple_tree(v):
    if v == 0:      # round and full, heavy with red apples
        tree(.5, .5, h=1.42, r=.5, fruit='#e2362f', nfruit=12)
        tufts(16, .1, .1, .9, .9, flowers=.25); rock(.8, .62, .055)
    else:           # taller, leaning a little, lighter leaves, a basket of windfalls
        tree(.46, .5, h=1.55, r=.46, fruit='#e8452c', nfruit=10, lean=.07, tones=('leaf.dark', '#62b53c', '#b4e35e'), masses=4)
        basket(.76, .7, .075); tufts(14, .1, .1, .9, .9, flowers=.3)
        for p in ((.3, .78), (.62, .86)): ball(p[0], p[1], .035, .04, 'fruit:#e2362f', sub=2)
    return {'top': (.5, .5, 1.4), 'trunk': (.5, .5, 0)}

def pine_tree(v):
    if v == 0:
        pine(.5, .5, h=1.6, r=.4, tiers=4); tufts(12, .1, .1, .9, .9, flowers=.1); rock(.76, .7, .06); rock(.83, .6, .035)
    else:           # a shorter, broader pine with a sapling beside it
        pine(.45, .47, h=1.3, r=.44, tiers=3, tones=('leaf.pineDark', '#39996a')); pine(.8, .74, h=.5, r=.17, tiers=3)
        tufts(12, .1, .1, .9, .9, flowers=.15)
    return {'top': (.5, .5, 1.5)}

run(tree=(1, 1, 2, apple_tree), pine=(1, 1, 2, pine_tree))
