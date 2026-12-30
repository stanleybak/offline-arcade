"""Sproutabout modelling kit (the arcade's kit with a garden palette and a packed output): a few primitives that build coloured triangles with Blender's bmesh, and a small GLB writer.

Modelling space is Blender's: x to the right, z up, and the FRONT of a model faces -y. All sizes are metres.
`finish()` bakes ambient occlusion into the vertex colours (and into COLOR_0 alpha, 255 = unoccluded; the six key
colours keep their exact rgb), recentres the model on its footprint and puts it on the ground (unless the model is registered with
keep=True, which keeps the modelling origin as the pivot); `pack()` writes every model into ONE GLB, +Y up, front toward
+Z: one named node and mesh per model, POSITION (float) + NORMAL (signed bytes) + COLOR_0 (linear, 8-bit).

Every primitive is one "part". Normals are computed per part: corners of faces that meet at an angle below the part's
`angle` share a normal (weighted by face area, so the large faces of a bevelled box stay flat and only the bevel
rounds); `angle=0` gives flat shading.
"""
import bmesh, math, json, struct, random
from mathutils import Vector, Matrix, Euler

PAL = {
    # key colours the game swaps for the chosen pot and flower (keep them exact; use them ONLY on the Sprout's pot and blooms)
    'pot': '#d9744a', 'potDark': '#b3552f', 'potLight': '#f0a27c', 'bloom': '#ff6fa3', 'bloomDark': '#d9457f', 'bloomLight': '#ffc0d6',
    'eye': '#ffffff', 'pupil': '#2b2238', 'ink': '#3a2f4a', 'inkLight': '#62567a',
    # garden colours
    'cream': '#fff3da', 'white': '#fffaf0', 'paper': '#f6ecd6', 'sand': '#ecd6a6', 'coral': '#ff8a6b', 'red': '#e8483f', 'pink': '#ffb3c4',
    'rose': '#f27aa5', 'peach': '#ffc79c', 'butter': '#ffe27a', 'sun': '#ffc533', 'orange': '#ff9433', 'mint': '#a8ecc8',
    'teal': '#3fc9bb', 'tealDark': '#259c96', 'sea': '#4f9fe6', 'sky': '#a9dcf5', 'navy': '#3a4f8a', 'lilac': '#c3a9ec',
    'plum': '#8e62b8', 'violet': '#6e58c9', 'leaf': '#6fcf5a', 'leafDark': '#3f9a48', 'leafLight': '#b4e86e', 'pine': '#2f8a62',
    'moss': '#8fb84a', 'olive': '#7a9a3a', 'stem': '#58b04a', 'lime': '#c9e64a',
    'wood': '#c98f5b', 'woodDark': '#93603c', 'woodPale': '#e9c594', 'stone': '#d9d3c7', 'stoneDark': '#aaa49b',
    'slate': '#74839c', 'slateDark': '#55627c', 'dark': '#494558', 'glass': '#c4ecf4', 'glassDark': '#6791ab',
    'terracotta': '#cf7c55', 'terraDark': '#a85c3c', 'terraLight': '#e8a584', 'soil': '#6b4630', 'soilDark': '#4e3222', 'soilLight': '#8a5d40',
    'brick': '#d98a6a', 'brickDark': '#b56a50', 'metal': '#b4bfcb', 'metalDark': '#8591a3', 'steel': '#cfd8e2', 'tin': '#9fb3c8',
    'gold': '#f5c542', 'goldDark': '#d99a1c', 'choc': '#7a4a32', 'cherry': '#d8324a', 'tomato': '#ee4a36', 'carrot': '#ff8a2a',
    'pumpkin': '#f58a1f', 'cabbage': '#9fd67a', 'cabbageDark': '#6fb45a', 'slug': '#b7c95a', 'slugDark': '#8ea03c', 'slime': '#c8f08a',
    'aphid': '#8fdc6a', 'aphidDark': '#5fb04a', 'weevil': '#5b6fa8', 'weevilDark': '#3f4f84', 'mole': '#6a5a6e', 'moleDark': '#4c3f52', 'molePink': '#f2a6a6',
    'crow': '#3d3a55', 'crowDark': '#2a2740', 'crowLight': '#6a6690', 'beak': '#f5a623', 'beeY': '#ffcf33', 'beeK': '#3a2f3a', 'wing': '#e6f6ff',
    'shell': '#e0a060', 'shellDark': '#b87840', 'snail': '#f0d8a8', 'snailDark': '#d9b47c',
    'cloudShade': '#d5e6f7', 'aphidLight': '#c9f5a8', 'moleLight': '#9a8aa0', 'weevilPale': '#b9c6ee', 'lady': '#e8362e', 'water': '#5fc4e8', 'night': '#2c2a5a', 'glow': '#fff0a0',
}


def lin(c):
    """sRGB hex or palette name -> linear rgb."""
    h = PAL.get(c, c).lstrip('#')
    rgb = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple(v / 12.92 if v <= .04045 else ((v + .055) / 1.055) ** 2.4 for v in rgb)


_parts = []                     # (triangles [(p0, p1, p2, colour)], smoothing angle in degrees)
_stack = [Matrix.Identity(4)]


class at:
    """with at(x, y, z, rz=..., sc=...): everything built inside is moved, turned and scaled."""
    def __init__(s, x=0, y=0, z=0, rz=0, sc=1, rx=0, ry=0, mx=False):
        s.m = Matrix.Translation((x, y, z)) @ Euler((rx, ry, rz)).to_matrix().to_4x4() @ Matrix.Diagonal((-sc if mx else sc, sc, sc, 1))

    def __enter__(s): _stack.append(_stack[-1] @ s.m)
    def __exit__(s, *a): _stack.pop()


def _bm(verts, faces, cidx=None):
    bm = bmesh.new(); lay = bm.faces.layers.int.new('c')
    vs = [bm.verts.new(v) for v in verts]
    for i, f in enumerate(faces):
        if len(set(f)) < 3: continue
        try: face = bm.faces.new([vs[j] for j in f])
        except ValueError: continue
        face[lay] = cidx[i] if cidx else 0
    return bm


def _emit(bm, cols, angle=0, bev=0, local=None):
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    if bev > 0:
        bmesh.ops.bevel(bm, geom=list(bm.edges), offset=bev, segments=1, affect='EDGES', profile=0.5, clamp_overlap=True)
    bmesh.ops.triangulate(bm, faces=bm.faces)
    M = _stack[-1] @ local if local is not None else _stack[-1]
    flip = M.determinant() < 0
    lay = bm.faces.layers.int['c']
    cl = [lin(c) for c in cols]
    tris = []
    for f in bm.faces:
        ps = [M @ v.co for v in f.verts]
        if flip: ps.reverse()
        tris.append((ps[0], ps[1], ps[2], cl[min(f[lay], len(cl) - 1)]))
    bm.free()
    _parts.append((tris, angle))


def _cols(col, n):
    """A colour or a list of n colours -> (unique colour list, index per item). An item may be a pair (alternating)."""
    items = list(col) if isinstance(col, list) else [col] * n
    uniq = []
    def idx(c):
        if c not in uniq: uniq.append(c)
        return uniq.index(c)
    return uniq, [tuple(idx(c) for c in it) if isinstance(it, tuple) else idx(it) for it in items]


# ------------------------------------------------------------------ primitives
def B(x, y, z, sx, sy, sz, col, bev=0, rz=0, top=None, angle=None):
    """Box centred on (x, y) with its BOTTOM at z. top=(kx, ky) scales the top face (taper; 0 gives a ridge or point)."""
    kx, ky = top if top else (1, 1)
    vs = []
    for dz, k in ((0, (1, 1)), (sz, (kx, ky))):
        for ax, ay in ((-1, -1), (1, -1), (1, 1), (-1, 1)):
            vs.append((ax * sx / 2 * k[0], ay * sy / 2 * k[1], dz))
    fs = [(3, 2, 1, 0), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)]
    if angle is None: angle = 50 if bev > 0 else 0
    _emit(_bm(vs, fs), [col], angle, bev, Matrix.Translation((x, y, z)) @ Matrix.Rotation(rz, 4, 'Z'))


def L(x, y, z, prof, col, n=12, angle=40, cap=True, lobe=0, axis='z', phase=0.0):
    """Lathe: prof is a list of (radius, height); col is one colour or one per segment; a pair alternates by sector."""
    verts = []; rings = []
    for r, dz in prof:
        if r < 1e-6:
            rings.append([len(verts)]); verts.append((0, 0, dz))
        else:
            rings.append(list(range(len(verts), len(verts) + n)))
            for i in range(n):
                a = 2 * math.pi * (i + phase) / n; k = 1 + (lobe if i % 2 == 0 else -lobe)
                verts.append((r * k * math.cos(a), r * k * math.sin(a), dz))
    uniq, ci = _cols(col, len(prof) - 1)
    faces = []; fc = []
    for k in range(len(prof) - 1):
        a, b = rings[k], rings[k + 1]
        if len(a) == 1 and len(b) == 1: continue
        for i in range(n):
            j = (i + 1) % n
            if len(a) == 1: f = (a[0], b[i], b[j])
            elif len(b) == 1: f = (a[i], a[j], b[0])
            else: f = (a[i], a[j], b[j], b[i])
            c = ci[k]
            faces.append(f); fc.append(c[i % 2] if isinstance(c, tuple) else c)
    if cap:
        one = lambda c: c[0] if isinstance(c, tuple) else c
        if len(rings[0]) > 1: faces.append(tuple(reversed(rings[0]))); fc.append(one(ci[0]))
        if len(rings[-1]) > 1: faces.append(tuple(rings[-1])); fc.append(one(ci[-1]))
    R = {'z': Matrix.Identity(4), 'x': Matrix.Rotation(math.pi / 2, 4, 'Y'), 'y': Matrix.Rotation(math.pi / 2, 4, 'X')}[axis]
    _emit(_bm(verts, faces, fc), uniq, angle, 0, Matrix.Translation((x, y, z)) @ R)


def C(x, y, z, r, h, col, r2=None, n=10, axis='z', angle=50):
    """Cylinder or cone. axis 'z': bottom centre at (x, y, z). axis 'x' or 'y': centred on (x, y, z), length h."""
    r2 = r if r2 is None else r2
    if axis == 'z': L(x, y, z, [(r, 0), (r2, h)], col, n, angle)
    else: L(x, y, z, [(r, -h / 2), (r2, h / 2)], col, n, angle, axis=axis)


def R(p0, p1, r, col, n=6, r2=None, angle=60):
    """Rod from p0 to p1."""
    p0 = Vector(p0); d = Vector(p1) - p0; ln = d.length
    if ln < 1e-6: return
    M = Matrix.Translation(p0) @ Vector((0, 0, 1)).rotation_difference(d).to_matrix().to_4x4()
    with at(): _stack[-1] = _stack[-1] @ M; L(0, 0, 0, [(r, 0), (r if r2 is None else r2, ln)], col, n, angle)


def S(x, y, z, r, col, s=(1, 1, 1), n=8, m=5, angle=80):
    """Sphere (or ellipsoid with s) centred on (x, y, z). col may be a list of m band colours, bottom to top."""
    prof = [(r * math.sin(math.pi * k / m), -r * math.cos(math.pi * k / m)) for k in range(m + 1)]
    prof[0] = (0, -r); prof[-1] = (0, r)
    with at(x, y, z): _stack[-1] = _stack[-1] @ Matrix.Diagonal((s[0], s[1], s[2], 1)); L(0, 0, 0, prof, col, n, angle)


def K(x, y, z, r, col, s=(1, 1, 1), seed=0, jit=.12, sub=2, angle=80):
    """Lumpy ball (foliage, wool, hay, rocks) centred on (x, y, z)."""
    bm = bmesh.new(); bm.faces.layers.int.new('c')
    bmesh.ops.create_icosphere(bm, subdivisions=sub, radius=r)
    rnd = random.Random(seed * 7919 + 13)
    for v in bm.verts:
        k = 1 + (rnd.random() - .5) * 2 * jit
        v.co = Vector((v.co.x * s[0] * k, v.co.y * s[1] * k, v.co.z * s[2] * k))
    _emit(bm, [col], angle, 0, Matrix.Translation((x, y, z)))


def P(poly, a0, a1, col, axis='x', angle=0, bev=0, cap=None):
    """Prism: a 2D polygon swept from a0 to a1 along an axis. axis 'x': points are (y, z); 'y': (x, z); 'z': (x, y)."""
    def pt(u, v, a): return {'x': (a, u, v), 'y': (u, a, v), 'z': (u, v, a)}[axis]
    n = len(poly)
    vs = [pt(u, v, a0) for u, v in poly] + [pt(u, v, a1) for u, v in poly]
    fs = [tuple(range(n)), tuple(range(n, 2 * n))] + [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)]
    _emit(_bm(vs, fs, [1, 1] + [0] * n), [col, cap or col], angle, bev)


def T(x, y, z, R_, r, col, n=14, m=5, axis='z', angle=70, arc=1.0):
    """Torus centred on (x, y, z); axis is the direction the hole faces. arc < 1 gives a part ring (from angle 0)."""
    vs = []; fs = []
    segs = n if arc >= 1 else max(2, round(n * arc))
    rings = segs if arc >= 1 else segs + 1
    for i in range(rings):
        a = 2 * math.pi * arc * i / segs
        for j in range(m):
            b = 2 * math.pi * j / m
            vs.append(((R_ + r * math.cos(b)) * math.cos(a), (R_ + r * math.cos(b)) * math.sin(a), r * math.sin(b)))
    for i in range(segs):
        i2 = (i + 1) % rings
        for j in range(m):
            j2 = (j + 1) % m
            fs.append((i * m + j, i2 * m + j, i2 * m + j2, i * m + j2))
    if arc < 1:
        fs.append(tuple(range(m))); fs.append(tuple(range(segs * m, segs * m + m)))
    Rm = {'z': Matrix.Identity(4), 'x': Matrix.Rotation(math.pi / 2, 4, 'Y'), 'y': Matrix.Rotation(math.pi / 2, 4, 'X')}[axis]
    _emit(_bm(vs, fs), [col], angle, 0, Matrix.Translation((x, y, z)) @ Rm)


def hull(st, stripe, side, bottom, rim, inner, floor, s=.12, bf=.82, gf=.14, angle=32, tr=.08):
    """Boat hull, bow toward -y. st: stations (y, half width, z of the top edge, z of the keel, z of the floor)."""
    vs = []; fs = []; fc = []
    for y, w, zt, zk, zf in st:
        wi = w * (1 - gf)
        ring = [(-w, zt), (-w * .98, zt - s), (-w * bf, zk + (zt - zk) * .3), (0, zk), (w * bf, zk + (zt - zk) * .3),
                (w * .98, zt - s), (w, zt), (wi, zt), (wi * .95, zf), (-wi * .95, zf), (-wi, zt)]
        yi = min(max(y, st[0][0] + tr), st[-1][0] - tr)              # the hollow stops short of both ends
        vs += [(x, yi if 7 <= i <= 9 or i == 10 else y, z) for i, (x, z) in enumerate(ring)]
    N = 11; cidx = [0, 1, 2, 2, 1, 0, 3, 4, 5, 4, 3]
    for k in range(len(st) - 1):
        for i in range(N):
            j = (i + 1) % N
            fs.append((k * N + i, k * N + j, (k + 1) * N + j, (k + 1) * N + i)); fc.append(cidx[i])
    for k in (0, len(st) - 1):
        o = k * N
        fs.append((o, o + 1, o + 2, o + 3, o + 4, o + 5, o + 6)); fc.append(1)
        fs.append((o + 7, o + 8, o + 9, o + 10)); fc.append(4)
        fs.append((o + 6, o + 7, o + 10, o)); fc.append(3)
    _emit(_bm(vs, fs, fc), [stripe, side, bottom, rim, inner, floor], angle)


# ------------------------------------------------------------------ building helpers
class Body:
    """A rectangular building body centred on (cx, cy): places things on its four walls ('f' front, 'b', 'l', 'r')."""
    def __init__(s, cx, cy, sx, sy): s.cx, s.cy, s.sx, s.sy = cx, cy, sx, sy

    def panel(s, side, u, z, w, h, col, out=.05, bev=0):
        """A plate on a wall: u along the wall from its centre (to the right as you face the wall from outside)."""
        if side == 'f': B(s.cx + u, s.cy - s.sy / 2, z, w, 2 * out, h, col, bev)
        elif side == 'b': B(s.cx - u, s.cy + s.sy / 2, z, w, 2 * out, h, col, bev)
        elif side == 'l': B(s.cx - s.sx / 2, s.cy - u, z, 2 * out, w, h, col, bev)
        else: B(s.cx + s.sx / 2, s.cy + u, z, 2 * out, w, h, col, bev)

    def window(s, side, u, z, w, h, frame='white', glass='glassDark', shut=None, box=None, bar=False):
        s.panel(side, u, z - .07, w + .14, h + .14, frame, .04)
        s.panel(side, u, z, w, h, glass, .07)
        if bar: s.panel(side, u, z + h * .5 - .03, w, .06, frame, .09)
        if shut:
            for k in (-1, 1): s.panel(side, u + k * (w / 2 + .07 + w * .22), z - .04, w * .44, h + .08, shut, .06)
        if box: s.panel(side, u, z - .3, w + .2, .22, box, .2)

    def door(s, side, u, z, w, h, col, frame='white', step='stone'):
        s.panel(side, u, z, w + .2, h + .1, frame, .05)
        s.panel(side, u, z, w, h, col, .09)
        if step: s.panel(side, u, z - .02, w + .5, .14, step, .35)

    def arch(s, side, u, z, w, h, col, out=.06, seg=6):
        """Round-topped plate (window or doorway)."""
        r = w / 2
        poly = [(-r, 0), (r, 0)] + [(r * math.cos(math.pi * k / seg), h - r + r * math.sin(math.pi * k / seg)) for k in range(seg + 1)]
        if side in 'fb':
            y = s.cy + (-s.sy / 2 if side == 'f' else s.sy / 2)
            P([(s.cx + (u if side == 'f' else -u) + a, z + b) for a, b in poly], y - out, y + out, col, 'y')
        else:
            x = s.cx + (-s.sx / 2 if side == 'l' else s.sx / 2)
            P([(s.cy + (-u if side == 'l' else u) + a, z + b) for a, b in poly], x - out, x + out, col, 'x')

    def disc(s, side, u, z, r, col, out=.06, n=12):
        if side in 'fb':
            C(s.cx + (u if side == 'f' else -u), s.cy + (-s.sy / 2 if side == 'f' else s.sy / 2), z, r, 2 * out, col, n=n, axis='y')
        else:
            C(s.cx + (-s.sx / 2 if side == 'l' else s.sx / 2), s.cy + (-u if side == 'l' else u), z, r, 2 * out, col, n=n, axis='x')


def roof(cx, cy, z, sx, sy, h, col, wall=None, ridge='x', over=.3, t=.2, end=.3):
    """Gable roof over a body sx by sy whose walls end at z. `wall` fills the gable triangles."""
    span = sy if ridge == 'x' else sx; ln = sx if ridge == 'x' else sy
    c = cy if ridge == 'x' else cx; m = cx if ridge == 'x' else cy
    a = span / 2 + over; drop = over * h / (span / 2)
    chev = [(c - a, z - drop), (c, z + h), (c + a, z - drop), (c + a, z - drop + t), (c, z + h + t), (c - a, z - drop + t)]
    P(chev, m - ln / 2 - end, m + ln / 2 + end, col, ridge)
    if wall: P([(c - span / 2, z), (c + span / 2, z), (c, z + h)], m - ln / 2, m + ln / 2, wall, ridge)


def stripes(x0, x1, n, y0, z0, y1, z1, th, ca, cb):
    """Striped sloping sheet (awning) from (y0, z0) to (y1, z1), n stripes across x."""
    w = (x1 - x0) / n
    for i in range(n):
        P([(y0, z0), (y1, z1), (y1, z1 + th), (y0, z0 + th)], x0 + i * w, x0 + (i + 1) * w, ca if i % 2 == 0 else cb, 'x')


def wheel(x, y, z, r, w, tyre='dark', hub='cream', n=12, axis='x'):
    C(x, y, z, r, w, tyre, n=n, axis=axis)
    C(x, y, z, r * .5, w + .05, hub, n=8, axis=axis)


def spoked(x, y, z, r, tyre='woodDark', hub='wood', axis='x', n=12, t=.06):
    """Open cart wheel: a rim, a hub and four spokes."""
    T(x, y, z, r - t, t, tyre, n=n, m=4, axis=axis)
    C(x, y, z, r * .2, t * 2.6, hub, n=6, axis=axis)
    for k in range(4):
        a = math.pi * k / 4 + .3; c, s_ = math.cos(a) * (r - t), math.sin(a) * (r - t)
        if axis == 'x': R((x, y - c, z - s_), (x, y + c, z + s_), t * .45, tyre, n=4)
        else: R((x - c, y, z - s_), (x + c, y, z + s_), t * .45, tyre, n=4)


def rail(pts, z, h, col, r=.04, posts=True, mid=False):
    """Railing along a list of (x, y) points."""
    for (xa, ya), (xb, yb) in zip(pts, pts[1:]):
        R((xa, ya, z + h), (xb, yb, z + h), r, col, n=4)
        if mid: R((xa, ya, z + h * .5), (xb, yb, z + h * .5), r * .7, col, n=4)
    if posts:
        for x, y in pts: R((x, y, z), (x, y, z + h + r), r * 1.2, col, n=4)



# ------------------------------------------------------------------ registry
MODELS = []


def model(group, keep=False, **meta):
    """Register a model function. group: 'sprout', 'pest', 'track', 'finale' or 'scenery'; meta goes to models.json.
    keep=True keeps the modelling origin (a pivot) instead of recentring on the footprint."""
    def deco(fn):
        MODELS.append({'name': fn.__name__, 'fn': fn, 'group': group, 'keep': keep, 'meta': meta})
        return fn
    return deco


# ------------------------------------------------------------------ output
def reset():
    _parts.clear(); del _stack[1:]


AO_RAYS = 24; AO_DARK = .45; AO_TINT = (.9, 1.0, .8)      # shadows lose green most and blue least: a warm purple
_KEYS8 = None
_DIRS = None


def _bake(corners, size):
    """Ambient occlusion per triangle corner (0 = open, 1 = buried): cosine-weighted rays against the whole model."""
    global _KEYS8, _DIRS
    from mathutils.bvhtree import BVHTree
    if _KEYS8 is None:
        _KEYS8 = {tuple(max(0, min(255, round(v * 255))) for v in lin(k)) for k in ('pot', 'potDark', 'potLight', 'bloom', 'bloomDark', 'bloomLight')}
        rnd = random.Random(7); _DIRS = []
        for i in range(AO_RAYS):                                        # stratified cosine-weighted directions about +z
            u = (i + rnd.random()) / AO_RAYS; a = 2 * math.pi * ((i * .618034) % 1.0); r = math.sqrt(u)
            _DIRS.append((r * math.cos(a), r * math.sin(a), math.sqrt(max(0.0, 1 - u))))
    verts = [p for p, _, _ in corners]
    tree = BVHTree.FromPolygons(verts, [(i, i + 1, i + 2) for i in range(0, len(verts), 3)])
    far = size * .35; eps = max(size * .004, .002); cache = {}; out = []
    for p, n, _ in corners:
        key = (round(p.x, 3), round(p.y, 3), round(p.z, 3), round(n.x, 2), round(n.y, 2), round(n.z, 2))
        o = cache.get(key)
        if o is None:
            t = Vector((1, 0, 0)) if abs(n.x) < .8 else Vector((0, 1, 0))
            u = n.cross(t).normalized(); v = n.cross(u); org = p + n * eps; hit = 0.0
            for dx, dy, dz in _DIRS:
                h = tree.ray_cast(org, u * dx + v * dy + n * dz, far)
                if h[0] is not None: hit += 1 - .5 * h[3] / far            # near things shade more than far ones
            o = cache[key] = min(1.0, hit / AO_RAYS * 1.15)
        out.append(o)
    return out


def finish(name, keep=False, ground=True):
    """Compute normals, recentre (unless keep) and measure. Returns the mesh data for pack()."""
    corners = []                                    # (position, normal, colour) per triangle corner
    for tris, angle in _parts:
        good = []
        for a, b, c, col in tris:
            n = (b - a).cross(c - a); ar = n.length / 2
            if ar > 1e-10: good.append((a, b, c, col, n.normalized(), ar))
        if angle <= 0:
            for a, b, c, col, n, ar in good: corners += [(a, n, col), (b, n, col), (c, n, col)]
            continue
        ca = math.cos(math.radians(angle)); at_v = {}
        for i, g in enumerate(good):
            for p in g[:3]: at_v.setdefault((round(p.x, 3), round(p.y, 3), round(p.z, 3)), []).append(i)
        for a, b, c, col, n, ar in good:
            for p in (a, b, c):
                s = Vector((0, 0, 0))
                for j in at_v[(round(p.x, 3), round(p.y, 3), round(p.z, 3))]:
                    if good[j][4].dot(n) >= ca: s += good[j][4] * good[j][5]
                corners.append((p, s.normalized() if s.length > 1e-12 else n, col))
    xs = [p.x for p, _, _ in corners]; ys = [p.y for p, _, _ in corners]; zs = [p.z for p, _, _ in corners]
    off = Vector((0, 0, 0)) if keep else Vector(((min(xs) + max(xs)) / 2, (min(ys) + max(ys)) / 2, min(zs)))
    occ = _bake(corners, max(max(xs) - min(xs), max(ys) - min(ys), max(zs) - min(zs)))
    z0 = min(zs); zh = max(max(zs) - z0, 1e-6)
    index = {}; pos = []; nor = []; colr = []; idx = []
    for (p, n, col), o in zip(corners, occ):
        q = p - off
        g = (round(q.x, 3), round(q.z, 3), round(-q.y, 3))             # glTF: +Y up, front toward +Z
        l = math.sqrt(n.x * n.x + n.y * n.y + n.z * n.z) or 1.0
        gn = (round(n.x / l * 127), round(n.z / l * 127), round(-n.y / l * 127))
        base = tuple(max(0, min(255, round(v * 255))) for v in col)
        if base in _KEYS8: rgb = base                                   # key colours stay exact: the game recolours them
        else:
            t = (p.z - z0) / zh
            k = 1 + .07 * t * max(0.0, n.z / l)                         # the top catches a little more light
            if ground and t < .1: k *= 1 - .16 * (1 - t / .1)           # and the foot sits in its own contact shadow
            rgb = tuple(max(0, min(255, round(v * k * (1 - AO_DARK * o * w) * 255))) for v, w in zip(col, AO_TINT))
        c8 = rgb + (max(0, min(255, round((1 - o) * 255))),)            # alpha = ambient occlusion (255 = open sky)
        key = (g, gn, c8)
        i = index.get(key)
        if i is None:
            i = index[key] = len(pos); pos.append(g); nor.append(gn); colr.append(c8)
        idx.append(i)
    reset()
    mn = [min(p[k] for p in pos) for k in range(3)]; mx = [max(p[k] for p in pos) for k in range(3)]
    return {'name': name, 'pos': pos, 'nor': nor, 'col': colr, 'idx': idx, 'min': mn, 'max': mx,
            'size': [mx[k] - mn[k] for k in range(3)], 'tris': len(idx) // 3, 'verts': len(pos)}


def pack(path, meshes):
    """Write all meshes into one GLB (one node and mesh each). Returns the byte size."""
    blob = bytearray(); views = []; accs = []; nodes = []; mshs = []
    def view(b, target, stride=None):
        while len(blob) % 4: blob.append(0)
        v = {'buffer': 0, 'byteOffset': len(blob), 'byteLength': len(b), 'target': target}
        if stride: v['byteStride'] = stride
        blob.extend(b); views.append(v); return len(views) - 1
    for m in meshes:
        nv = len(m['pos']); big = nv > 65535
        vi = view(struct.pack('<%d%s' % (len(m['idx']), 'I' if big else 'H'), *m['idx']), 34963)
        vp = view(b''.join(struct.pack('<3f', *p) for p in m['pos']), 34962)
        vn = view(b''.join(struct.pack('<3bx', *n) for n in m['nor']), 34962, 4)
        vc = view(b''.join(struct.pack('<4B', *c) for c in m['col']), 34962)
        a0 = len(accs)
        accs += [{'bufferView': vi, 'componentType': 5125 if big else 5123, 'count': len(m['idx']), 'type': 'SCALAR'},
                 {'bufferView': vp, 'componentType': 5126, 'count': nv, 'type': 'VEC3', 'min': m['min'], 'max': m['max']},
                 {'bufferView': vn, 'componentType': 5120, 'normalized': True, 'count': nv, 'type': 'VEC3'},
                 {'bufferView': vc, 'componentType': 5121, 'normalized': True, 'count': nv, 'type': 'VEC4'}]
        mshs.append({'name': m['name'], 'primitives': [{'attributes': {'POSITION': a0 + 1, 'NORMAL': a0 + 2, 'COLOR_0': a0 + 3}, 'indices': a0, 'material': 0, 'mode': 4}]})
        nodes.append({'name': m['name'], 'mesh': len(mshs) - 1})
    while len(blob) % 4: blob.append(0)
    doc = {
        'asset': {'version': '2.0', 'generator': 'sproutabout/blender/build.py'},
        'extensionsUsed': ['KHR_mesh_quantization'], 'extensionsRequired': ['KHR_mesh_quantization'],
        'scene': 0, 'scenes': [{'name': 'sproutabout', 'nodes': list(range(len(nodes)))}], 'nodes': nodes, 'meshes': mshs,
        'materials': [{'name': 'sproutabout', 'pbrMetallicRoughness': {'baseColorFactor': [1, 1, 1, 1], 'metallicFactor': 0, 'roughnessFactor': 0.8}}],
        'accessors': accs, 'bufferViews': views, 'buffers': [{'byteLength': len(blob)}],
    }
    js = json.dumps(doc, separators=(',', ':')).encode(); js += b' ' * (-len(js) % 4)
    tmp = path + '.tmp'
    with open(tmp, 'wb') as f:
        f.write(struct.pack('<4sII', b'glTF', 2, 12 + 8 + len(js) + 8 + len(blob)))
        f.write(struct.pack('<I4s', len(js), b'JSON')); f.write(js)
        f.write(struct.pack('<I4s', len(blob), b'BIN\0')); f.write(bytes(blob))
    import os
    os.replace(tmp, path)
    return 28 + len(js) + len(blob)
