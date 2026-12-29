# SPRITES: field:1
# The field (2x2): an EMPTY tilled bed. Four broad raised ridges with rounded ends run along +x inside a pale timber edging; the game draws the
# crops on top. The centre line of ridge r is marked 'row<r>a' (its low-x end) and 'row<r>b' (its high-x end), at crest height.
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *
from farm_common import *

ROWS, FM = 4, .07                      # the same rows as the code-drawn field: y = FM + (2 - 2 FM) (r + .5) / ROWS
def row_y(r): return FM + (2 - 2 * FM) * (r + .5) / ROWS
CREST = .13                            # height of a ridge crest above the ground
X0, X1 = .15, 1.85                     # the ends of the ridges (the tips of their rounded ends)
HW = .16                               # half-width of a ridge: the ridges nearly fill the bed, so little flat furrow floor shows

SOIL, SHADE, FURROW = '#ae7642', '#8a5630', '#7f4f2e'      # palette soil tones: sunny slope, far slope, the warm furrow floor
PALE = ('#d9a870', '#e3b57c', '#cf9a60')                   # dry crumbs on the crests

def ridge(y, x0, x1, hw=HW, base=.035):
    "One earth ridge along x: a rounded bank whose ends are half-domes, a crumbly pale crest and clods on its slopes."
    prof = [(-1, 0), (-.72, .5), (-.33, .93), (0, 1), (.33, .93), (.72, .5), (1, 0)]; n = 26; vs = []; fs = []; cap = hw * 1.15
    def f_end(x):                                                           # 0 at the tip, 1 along the body: a quarter circle in plan and in height
        d = min(x - x0, x1 - x); return 1 if d >= cap else max(.03, math.sqrt(1 - (1 - d / cap) ** 2))
    xs = sorted([x0 + cap * (1 - math.cos(i * math.pi / 12)) for i in range(7)] + [x1 - cap * (1 - math.cos(i * math.pi / 12)) for i in range(6)] + [x0 + cap + (x1 - x0 - 2 * cap) * i / 13 for i in range(1, 14)])
    for x in xs:
        e = f_end(x)
        for j, (py, pz) in enumerate(prof): vs.append((x, y + py * hw * e, base - .004 + pz * (CREST - base) * e * (rnd(.95, 1.05) if pz > .4 and e == 1 else 1)))
    k = len(prof); lit, dark = [], []
    for i in range(len(xs) - 1):
        for j in range(k - 1): (dark if j < 3 else lit).append((i * k + j, (i + 1) * k + j, (i + 1) * k + j + 1, i * k + j + 1))
    mesh(vs, lit, 'soil:' + SOIL, True); mesh(vs, dark, 'soil:' + SHADE, True)      # the sunny slope faces the viewer, the far slope is in shade
    for i in range(110):                                                         # clods on both slopes, never on the crest line where plants stand
        sg = pick([-1, 1, 1]); q = rnd(.45, .95); x = rnd(x0 + cap, x1 - cap)
        ball(x, y + sg * hw * q, base + (CREST - base) * (1 - q) * .95, rnd(.014, .028), 'soil:' + (pick([SHADE, '#96623a']) if sg < 0 else pick([SHADE, SOIL, '#cc9860'])), sx=rnd(.8, 1.3), sz=.6, sub=1, jit=.15, smooth=False)
    for i in range(56):                                                         # the crumbly edge that catches the sun: pale crumbs along the crest's sunny shoulder
        x = x0 + cap * .6 + (x1 - x0 - cap * 1.2) * (i + rnd(.1, .9)) / 56; q = rnd(.16, .34)
        ball(x, y + hw * q, base + (CREST - base) * (1 - q * q) * .99, rnd(.012, .022), 'soil:' + pick(PALE), sx=1.4, sz=.55, sub=1, jit=.15, smooth=False)

def field(v):
    lo, hi = .06, 1.94
    box(1, 1, 0, hi - lo - .03, hi - lo - .03, .035, 'soil:' + FURROW, .01)                   # the bed: warm earth shows in the narrow furrows
    for r in range(ROWS):
        y = row_y(r); ridge(y, X0, X1); mark('row%da' % r, X0 + .05, y, CREST); mark('row%db' % r, X1 - .05, y, CREST)
    for i in range(40): ball(rnd(.14, 1.86), pick([.105, .535, 1.0, 1.465, 1.895]) + rnd(-.02, .02), .035, rnd(.01, .02), 'soil:' + pick([SHADE, SOIL, '#96623a']), sz=.5, sub=1, jit=.15, smooth=False)
    # the edging: pale sawn boards with a lighter top edge that catches the sun, and a short capped stake at each corner
    m, capm = 'wood:wall.woodPale', 'wood:#f6dcae'; th, bh = .04, .075
    for (ax, ay, bx, by) in ((lo, lo, hi, lo), (hi, lo, hi, hi), (hi, hi, lo, hi), (lo, hi, lo, lo)):
        for s in range(3):
            p = (ax + (bx - ax) * s / 3, ay + (by - ay) * s / 3); q = (ax + (bx - ax) * (s + 1) / 3, ay + (by - ay) * (s + 1) / 3); L = math.hypot(q[0] - p[0], q[1] - p[1]); hh = bh * rnd(.9, 1.0)
            box((p[0] + q[0]) / 2, (p[1] + q[1]) / 2, .0, L - .012 if ay == by else th, th if ay == by else L - .012, hh, m, .006)
            box((p[0] + q[0]) / 2, (p[1] + q[1]) / 2, hh - .004, L - .012 if ay == by else th + .012, th + .012 if ay == by else L - .012, .014, capm, .004)
    for cx, cy in ((lo, lo), (hi, lo), (hi, hi), (lo, hi)): box(cx, cy, 0, .062, .062, bh + .04, 'wood:wall.wood', .01); box(cx, cy, bh + .04, .076, .076, .018, capm, .006)
    pad_frame(2.1, 2.1)

run(field=(2, 2, 1, field))
