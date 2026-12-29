# SPRITES: calib:1
# Calibration: flat outlines of 1x1, 2x2 and 3x3 tiles and a unit cube, all sharing the north corner. dev/render.html?calib=1
# lays diamonds from the contract's formula over the render; calib_check.py measures the error in pixels.
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *
def build(v):
    for n, col in ((3, '#ffffff'), (2, '#ffe14d'), (1, '#ff66cc')):
        t = .012
        for a, b in (((0, 0), (n, 0)), ((n, 0), (n, n)), ((n, n), (0, n)), ((0, n), (0, 0))):
            dx, dy = (b[0] - a[0]) / n, (b[1] - a[1]) / n; px, py = -dy * t, dx * t
            mesh([(a[0] - px, a[1] - py, .002), (b[0] - px, b[1] - py, .002), (b[0] + px, b[1] + py, .002), (a[0] + px, a[1] + py, .002)], [(0, 1, 2, 3)], 'emit:' + col)
    # unit cube on tile (2, 0): red top, green left wall, blue right wall
    x, y = 2, 0
    mesh([(x, y, 1), (x + 1, y, 1), (x + 1, y + 1, 1), (x, y + 1, 1)], [(0, 1, 2, 3)], 'emit:#ff0000')
    mesh([(x, y + 1, 0), (x + 1, y + 1, 0), (x + 1, y + 1, 1), (x, y + 1, 1)], [(0, 1, 2, 3)], 'emit:#00ff00')
    mesh([(x + 1, y + 1, 0), (x + 1, y, 0), (x + 1, y, 1), (x + 1, y + 1, 1)], [(0, 1, 2, 3)], 'emit:#0000ff')
    return {'cube_top_n': (x, y, 1), 'cube_base_s': (x + 1, y + 1, 0)}
if __name__ == '__main__':
    reset(); pts = build(0); render_sprite('calib', 3, 3, pts, 0, dev=True, raw=True)
