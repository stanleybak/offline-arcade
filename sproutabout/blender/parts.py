"""Sproutabout: shared shapes for the model files (leaves, flowers, eyes, lumps, smiles). Not a model file itself."""
import random
from math import pi, sin, cos
import kit
from kit import *
from mathutils import Matrix


class sq:
    """with sq(sx, sy, sz): everything built inside is stretched along the current axes."""
    def __init__(s, sx=1, sy=1, sz=1): s.m = Matrix.Diagonal((sx, sy, sz, 1))
    def __enter__(s): kit._stack.append(kit._stack[-1] @ s.m)
    def __exit__(s, *a): kit._stack.pop()


def leaf(x, y, z, ln, w, az=0, pitch=.3, col='leaf', under=None, bend=.6, k=5, th=.07, p=.75, cup=.2, roll=0, q=1.25):
    """A curved leaf (or petal) growing from (x, y, z) toward azimuth az. It starts at elevation `pitch` and bends down by
    `bend` radians along its length. p shapes the outline (small = round, 1 = pointed); q > 1 narrows the base. cup > 0 folds a valley along
    the midrib, cup < 0 makes it a plump lens. The top is `col`, the underside `under`."""
    under = under or col
    vs = []; idx = []; px = pz = 0.0
    for i in range(k + 1):
        t = i / k; a = pitch - bend * t
        wd = w * .5 * sin(pi * t ** q) ** p if 0 < i < k else 0
        if wd <= 1e-6:
            idx.append([len(vs)] * 4); vs.append((px, 0, pz))
        else:
            nx, nz = -sin(a), cos(a); h = th * w; i0 = len(vs)
            vs += [(px, wd, pz), (px - nx * h * cup, 0, pz - nz * h * cup), (px, -wd, pz), (px - nx * h, 0, pz - nz * h)]
            idx.append([i0, i0 + 1, i0 + 2, i0 + 3])
        am = pitch - bend * (t + .5 / k); px += cos(am) * ln / k; pz += sin(am) * ln / k
    fs = []; fc = []
    for i in range(k):
        A, Bq = idx[i], idx[i + 1]
        for j, c in ((0, 0), (1, 0), (2, 1), (3, 1)):
            j2 = (j + 1) % 4
            f = tuple(dict.fromkeys((A[j], A[j2], Bq[j2], Bq[j])))
            if len(f) >= 3: fs.append(f); fc.append(c)
    with at(x, y, z, rz=az, rx=roll):
        kit._emit(kit._bm(vs, fs, fc), [col, under], 75)


def lump(x, y, z, r, col, s=(1, 1, 1), seed=0, n=10, m=6, jit=.1, flat=1.0):
    if n >= 9: n += 3; m += 1
    """Lumpy ball with a chosen resolution (between K's sub=1 and sub=2): n * 2 * (m - 1) triangles."""
    rnd = random.Random(seed * 131 + 7)
    vs = [(0, 0, -r * s[2])]; rings = [[0]]
    for k in range(1, m):
        phi = pi * k / m; ring = []
        for i in range(n):
            a = 2 * pi * (i + .5 * (k % 2)) / n; q = r * (1 + (rnd.random() - .5) * 2 * jit)
            ring.append(len(vs)); vs.append((q * sin(phi) * cos(a) * s[0], q * sin(phi) * sin(a) * s[1], -q * cos(phi) * s[2]))
        rings.append(ring)
    rings.append([len(vs)]); vs.append((0, 0, r * s[2]))
    if flat != 1.0: vs = [(a, b, c * flat if c < 0 else c) for a, b, c in vs]          # a flattened underside (a dome)
    fs = []
    for k in range(m):
        a, b = rings[k], rings[k + 1]
        for i in range(n):
            j = (i + 1) % n
            if len(a) == 1: fs.append((a[0], b[j], b[i]))
            elif len(b) == 1: fs.append((a[i], a[j], b[0]))
            else: fs.append((a[i], a[j], b[j], b[i]))
    with at(x, y, z): kit._emit(kit._bm(vs, fs), [col], 80 if n >= 9 and m >= 5 else 180)


def eyes(dx, y, z, r, pr=.55, look=(0, 0), n=8, m=5, glint=True, white='eye', one=None):
    """Two eyes looking toward -y. look shifts the pupils (in eye radii)."""
    for s in ((-1, 1) if one is None else (one,)):
        S(s * dx, y, z, r, white, s=(1, .72, 1.1), n=n, m=m)
        px = s * dx + look[0] * r; pz = z + look[1] * r
        S(px, y - r * .5, pz, r * pr, 'pupil', s=(1, .6, 1.1), n=max(5, n - 2), m=max(3, m - 1))
        if glint: S(px - r * .2, y - r * (.5 + pr * .5), pz + r * .25, r * .17, 'eye', n=4, m=2)


def smile(x, y, z, w, drop, r=.05, col='ink', k=6, curve=0.0, n=4):
    """A grin: corners at height z, the middle lower by `drop`; curve > 0 wraps the ends back (+y) round a body."""
    pts = [(x + (i / k * 2 - 1) * w / 2, y + curve * (i / k * 2 - 1) ** 2, z + drop * ((i / k * 2 - 1) ** 2 - 1)) for i in range(k + 1)]
    tube(pts, r, col, n=n)
    for q in (pts[0], pts[-1]): S(*q, r * 1.5, col, n=5, m=3)


def flower(x, y, z, r, az=0, tilt=0, petals=5, col='bloom', inner=None, centre='sun', hi=False, spin=0, under=None):
    """An open flower whose face looks up, tilted by `tilt` toward azimuth az. hi: separate cupped petals that overlap,
    a paler inner ring and a domed centre; otherwise small lens petals (for flowers seen by the dozen)."""
    with at(x, y, z, rz=az, ry=tilt):
        if hi:
            dark = under or {'bloom': 'bloomDark', 'bloomLight': 'bloom', 'pink': 'rose', 'white': 'cream', 'rose': 'cherry'}.get(col, col)
            for i in range(petals):
                leaf(0, 0, (i % 2) * r * .04, r, r * .78, spin + 2 * pi * i / petals, .1 + (i % 2) * .08, col, dark, -.45, k=4, p=.5, q=1.8, cup=.5, th=.12)
            if inner:
                for i in range(petals): leaf(0, 0, r * .05, r * .5, r * .34, spin + 2 * pi * (i + .5) / petals, .5, inner, col, -.3, k=3, p=.6, q=1.5, cup=.4, th=.12)
            S(0, 0, r * .12, r * .26, centre, s=(1, 1, .7), n=8, m=4)
        else:
            for i in range(petals):
                with at(rz=spin + 2 * pi * i / petals): S(r * .58, 0, r * .05, r * .44, col, s=(1, .82, .34), n=5, m=2, angle=180)
            S(0, 0, r * .12, r * .3, centre, s=(1, 1, .6), n=6, m=3, angle=180)


def on_ball(c, rad, az, tilt, out=1.0):
    """Point on an ellipsoid (centre c, radii rad) in the direction az / tilt-from-vertical."""
    return (c[0] + rad[0] * out * sin(tilt) * cos(az), c[1] + rad[1] * out * sin(tilt) * sin(az), c[2] + rad[2] * out * cos(tilt))


def tube(pts, r, col, n=6, r2=None, joints=True, angle=100):
    """One swept tube through a list of points, tapering from r to r2 (rings are shared between segments, ends capped)."""
    from mathutils import Vector
    r2 = r if r2 is None else r2; Q = [Vector(p) for p in pts]; k = len(Q) - 1
    tang = []
    for i in range(k + 1):
        if i == 0: t = Q[1] - Q[0]
        elif i == k: t = Q[k] - Q[k - 1]
        else: t = (Q[i + 1] - Q[i]).normalized() + (Q[i] - Q[i - 1]).normalized()
        tang.append(t.normalized())
    u = tang[0].cross(Vector((0, 0, 1)) if abs(tang[0].z) < .9 else Vector((1, 0, 0))).normalized()
    vs = []; fs = []
    for i in range(k + 1):
        if i > 0: u = tang[i - 1].rotation_difference(tang[i]) @ u
        u = (u - tang[i] * u.dot(tang[i])).normalized(); v = tang[i].cross(u); rr = r + (r2 - r) * i / k
        for j in range(n):
            a = 2 * pi * j / n; vs.append(tuple(Q[i] + (u * cos(a) + v * sin(a)) * rr))
    for i in range(k):
        for j in range(n):
            j2 = (j + 1) % n; fs.append((i * n + j, i * n + j2, (i + 1) * n + j2, (i + 1) * n + j))
    fs.append(tuple(range(n))); fs.append(tuple(range(k * n, k * n + n)))
    kit._emit(kit._bm(vs, fs), [col], angle)


def star(x, y0, y1, z, r, col='goldDark', cap='gold', inner=.45, pts=5, bev=0):
    """A star plate facing -y / +y, centred on (x, z)."""
    poly = [(x + (r if i % 2 == 0 else r * inner) * sin(pi * i / pts), z + (r if i % 2 == 0 else r * inner) * cos(pi * i / pts)) for i in range(2 * pts)]
    P(poly, y0, y1, col, 'y', cap=cap, bev=bev)


def rrect(cx, cz, w, h, r, seg=3):
    """Rounded rectangle outline (for P), centred on (cx, cz)."""
    pts = []
    for qx, qz, a0 in ((1, -1, -pi / 2), (1, 1, 0), (-1, 1, pi / 2), (-1, -1, pi)):
        for i in range(seg + 1):
            a = a0 + pi / 2 * i / seg
            pts.append((cx + qx * (w / 2 - r) + r * cos(a), cz + qz * (h / 2 - r) + r * sin(a)))
    return pts


def column(x, y, z, prof, col, ch=.05, asp=1.0, angle=75, cap=True):
    """Square column with chamfered corners (shaded round): prof is a list of (half width, height); col as for L.
    asp is depth / width. Much cheaper than a bevelled box, and it can step and change colour up its height."""
    vs = []; rings = []
    for h, dz in prof:
        hy = h * asp; c = min(ch, h * .45, hy * .45)
        rings.append(list(range(len(vs), len(vs) + 8)))
        vs += [(h, -(hy - c), dz), (h, hy - c, dz), (h - c, hy, dz), (-(h - c), hy, dz), (-h, hy - c, dz), (-h, -(hy - c), dz), (-(h - c), -hy, dz), (h - c, -hy, dz)]
    uniq, ci = kit._cols(col, len(prof) - 1)
    fs = []; fc = []
    for k in range(len(prof) - 1):
        a, b = rings[k], rings[k + 1]
        for i in range(8):
            j = (i + 1) % 8; fs.append((a[i], a[j], b[j], b[i])); fc.append(ci[k])
    if cap:
        fs.append(tuple(reversed(rings[0]))); fc.append(ci[0]); fs.append(tuple(rings[-1])); fc.append(ci[-1])
    kit._emit(kit._bm(vs, fs, fc), uniq, angle, 0, Matrix.Translation((x, y, z)))


def beam(p0, p1, w, h, col, ch=.03, angle=75):
    """A chamfered beam from p0 to p1 (horizontal or sloping in the x-z plane or along y): w across, h the other way."""
    from mathutils import Vector
    p0 = Vector(p0); d = Vector(p1) - p0
    M = Matrix.Translation(p0) @ Vector((0, 0, 1)).rotation_difference(d).to_matrix().to_4x4()
    with at(): kit._stack[-1] = kit._stack[-1] @ M; column(0, 0, 0, [(w / 2, 0), (w / 2, d.length)], col, ch=ch, asp=h / w, angle=angle)


# Low-resolution spheres, lathes and rods are shaded fully smooth: their faces meet at angles above kit's default
# smoothing limits, and flat shading would split every vertex (twice the file size for a faceted look).
def S(x, y, z, r, col, s=(1, 1, 1), n=8, m=5, angle=None):
    if n >= 8 and m >= 5 and not isinstance(col, list): n = max(n, 12); m = max(m, 7)       # round silhouettes get at least 12 x 7
    kit.S(x, y, z, r, col, s, n, m, (180 if n <= 7 or m <= 4 else 80) if angle is None else angle)


def L(x, y, z, prof, col, n=12, angle=None, cap=True, lobe=0, axis='z', phase=0.0):
    if n >= 10 and lobe == 0: n += 4                                                         # rounder lathes
    kit.L(x, y, z, prof, col, n, max(62, 360 / n + 10) if angle is None else angle, cap, lobe, axis, phase)


def R(p0, p1, r, col, n=6, r2=None, angle=None):
    kit.R(p0, p1, r, col, n, r2, (100 if n >= 4 else 130) if angle is None else angle)


def belly(x, y, z, r, col, sag=.08, skirt=.22, n=14):
    """A clean round tummy patch facing -y: a shallow dome whose front-most point is (x, y, z), with a skirt that
    sinks into the body behind it (two overlapping ellipsoids would meet in a ragged line instead)."""
    with at(x, y, z, rx=pi / 2):
        L(0, 0, 0, [(r, -sag - skirt), (r, -sag), (r * .72, -sag * .48), (r * .4, -sag * .14), (0, 0)], col, n=n, angle=80)


def T(x, y, z, R_, r, col, n=14, m=5, axis='z', angle=None, arc=1.0):
    kit.T(x, y, z, R_, r, col, n, m, axis, (180 if m <= 4 else 70) if angle is None else angle, arc)


def hedge_block(prof, a0, a1, na, cols, jit=.035, seed=0, w=(3, 1)):
    """A clipped hedge: the outline prof [(x, z)] (open at the ground, listed from one foot over the top to the other)
    swept along y from a0 to a1 in na steps, every inner vertex nudged so the faces catch the light differently, and
    the faces coloured at random from cols (weights w). The two end rings are not nudged, so blocks tile end to end."""
    rnd = random.Random(seed * 17 + 3); n = len(prof); vs = []
    for i in range(na + 1):
        y = a0 + (a1 - a0) * i / na
        for j, (x, z) in enumerate(prof):
            d = jit if 0 < i < na and 0 < j < n - 1 else 0
            vs.append((x + rnd.uniform(-d, d), y + rnd.uniform(-d, d) * 2, z + rnd.uniform(-d, d)))
    fs = []; fc = []; bag = [k for k, q in enumerate(w) for _ in range(q)]
    for i in range(na):
        for j in range(n - 1):
            fs.append((i * n + j, i * n + j + 1, (i + 1) * n + j + 1, (i + 1) * n + j)); fc.append(rnd.choice(bag))
    fs.append(tuple(range(n))); fc.append(0); fs.append(tuple(range(na * n, na * n + n))); fc.append(0)
    kit._emit(kit._bm(vs, fs, fc), list(cols), 60)
