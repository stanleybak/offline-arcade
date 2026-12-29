# SPRITES: parts:1
# A catalogue of kit parts that the first sprites do not use (a test picture, not game art): cone, mansard and flat
# roofs, awning, signs and every icon, gate, bench, lamp, well, pots, snowy pine, round bale, loaded carts.
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *
def build(v):
    t = walls(.3, .3, 1.1, 1.1, 1.1, 'stonewall:wall.stoneBlue'); roof_cone(t.cx, t.cy, t.z1, .57, .8, col='poppy')
    hanging_sign(t, 'L', .4, .55, 'loaf'); window(t, 'R', .4, .5, w=.2, lit=True); door(t, 'L', .4, w=.24, h=.44, col='door.purple', name='tower')
    s = walls(1.6, .3, 3.0, 1.3, .8, 'brick:wall.brick'); roof_mansard(s, col='plum'); window(s, 'L', .95, .28, w=.5, h=.36, bars=(2, 0), awning='accent.poppy')
    door(s, 'L', .3, col='door.teal', double=True, glass=True, w=.36); sign_board(s, 'R', .5, .3, 'cheese')
    w = walls(3.5, .3, 4.9, 1.3, .7, 'plaster:wall.peach'); roof_flat(w); door(w, 'L', .4, col='door.wood', porch='hood', porch_col='moss'); window(w, 'L', 1.0, .28, lit=True)
    brd = walls(5.2, .9, 5.9, 3.6, .5, 'board:wall.boardBlue', style='board')
    for i, n in enumerate(['apple', 'loaf', 'bottle', 'star', 'cross', 'wheat', 'egg', 'cheese', 'yarn', 'flower']):
        with on(brd, 'R', .14 + i * .27, .3): 
            with at(0, .03, 0): icon(n, .18)
    fence([(.1, 2.0), (.6, 2.0)]); gate(.6, 2.0, 0, w=.4); fence([(1.0, 2.0), (1.5, 2.0)]); fence([(.1, 2.6), (1.5, 2.6)], kind='rail'); gate(1.6, 2.6, 0, kind='rail')
    bench(2.2, 1.9); lamp(2.8, 1.9); well(3.5, 2.1); pot(4.2, 1.9, plant='flowers'); pot(4.45, 1.9, plant=None); pot(4.7, 1.9)
    pine(.5, 3.3, 1.2, .36, snow='accent.white'); hay_bale(1.3, 3.3, 20, round_=True); cart(2.2, 3.2, 15, load='apples'); cart(3.2, 3.2, -30, load='sacks'); cart(4.2, 3.3, 200, load=None)
    basket(2.2, 2.6); rock(2.6, 2.6); crate(3.0, 2.7); barrel(4.4, 2.6); churn(4.7, 2.7); sack(4.95, 2.6); hedge([(2.0, 3.8), (4.8, 3.8)]); stone_wall([(.1, 3.85), (1.6, 3.85)])
    tree(4.6, 3.2, 1.0, .34, fruit=None, blossom='leaf.blossom')
reset(5); build(0); render_sprite('parts', 6, 4, dev=True)
