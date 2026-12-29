# calib_check.py : measures how far the calibration render is from the contract's projection, in image pixels (SCALE 3)
# and in map pixels. Run with ~/.venv/bin/python3 after rendering calib.py.
import json, os, math
from PIL import Image
HERE = os.path.dirname(os.path.abspath(__file__)); IMG = os.path.join(HERE, '..', 'img')
d = json.load(open(os.path.join(IMG, 'sprites.json'))); S = d['scale']; Z = d['zpx']; v = d['sprites']['calib']['variants'][0]
im = Image.open(os.path.join(IMG, v['file'])).convert('RGBA'); px = im.load(); ax, ay = v['ax'], v['ay']
P = lambda x, y, z=0: (ax + (x - y) * 32 * S, ay + (x + y) * 16 * S - z * Z * S)
worst = 0
# 1. tile outlines: along each edge of the n x n diamond, find the centre of the bright line across the edge
for n, col in ((3, (255, 255, 255)), (2, (255, 225, 77)), (1, (255, 102, 204))):
    for a, b in (((0, 0), (n, 0)), ((n, 0), (n, n)), ((n, n), (0, n)), ((0, n), (0, 0))):
        errs = []
        for k in range(3, 18):                                   # keep clear of the corners, where lines of two colours cross
            t = k / 20; x, y = a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t
            if n < 3 and (x in (0,) or y in (0,)) : continue          # shared edges are covered by a larger outline's line
            if 1.9 < x < 3.1 and y < 1.1: continue                   # hidden behind the cube
            X, Y = P(x, y); sw = sy = 0
            for j in range(-60, 61):                                 # scan vertically across the edge, in 0.1 px steps (nearest pixel)
                yy = Y + j * .1; c = px[min(im.width - 1, max(0, int(X))), min(im.height - 1, max(0, int(yy)))]
                w = c[3] / 255 * max(0, 1 - sum(abs(c[i] - col[i]) for i in range(3)) / 200); sw += w; sy += w * yy
            if sw > 3: errs.append(abs(sy / sw - Y) * math.cos(math.atan(.5)))   # distance across the edge
        if errs: worst = max(worst, max(errs)); print('outline %dx%d edge %s-%s: max error %.2f image px' % (n, n, a, b, max(errs)))
# 2. cube: extreme pixels of each coloured face against the projected corners
def extent(test):
    xs = [x for x in range(im.width) for y in range(im.height) if test(px[x, y])]; ys = [y for x in range(im.width) for y in range(im.height) if test(px[x, y])]
    return min(xs), max(xs) + 1, min(ys), max(ys) + 1
x, y = 2, 0
for name, test, exp in (('top (red)', lambda c: c[3] > 127 and c[0] > 127 and c[1] < 127 and c[2] < 127, (P(x, y + 1, 1)[0], P(x + 1, y, 1)[0], P(x, y, 1)[1], P(x + 1, y + 1, 1)[1])),
                        ('left wall (green)', lambda c: c[3] > 127 and c[1] > 127 and c[0] < 127 and c[2] < 127, (P(x, y + 1)[0], P(x + 1, y + 1)[0], P(x, y + 1, 1)[1], P(x + 1, y + 1, 0)[1])),
                        ('right wall (blue)', lambda c: c[3] > 127 and c[2] > 127 and c[0] < 127 and c[1] < 127, (P(x + 1, y + 1)[0], P(x + 1, y)[0], P(x + 1, y, 1)[1], P(x + 1, y + 1, 0)[1]))):
    got = extent(test); e = [abs(g - w) for g, w in zip(got, exp)]; worst = max(worst, max(e))
    print('cube %s: left/right/top/bottom got %s expected %s  max error %.2f image px' % (name, got, tuple(round(w, 1) for w in exp), max(e)))
print('WORST %.2f image px = %.2f map px' % (worst, worst / S))
