# icons_kit.py : the icon side of Appletown's Blender kit. Icons are chunky little models rendered one by one to
# img/icons/<name>.webp (256 x 256, transparent, a faint contact shadow) and listed in img/icons.json.
# An icon script does `from icons_kit import *`, writes one function per icon and ends with `icons(dict(name=fn, ...))`.
# Run:  env PATH=/usr/bin:/bin ~/.local/bin/memcap 8G blender -b -P appletown/blender/icons_goods.py -- wheat corn
#       (no names after `--`: every icon in that script).  ICON_SAMPLES=32 gives a quick draft.
#
# ICON FRAME. Inside an icon function: x runs to the RIGHT of the picture, y TOWARDS the viewer, z up. Model the thing
# about one unit big around the origin standing on z = 0; the camera frames whatever was built (object and shadow),
# so the size is free. The camera sits at the game's compass angle, 24 degrees above the horizon, and the kit's
# lights are used unchanged (warm from the upper left, cool fill on the right) plus one small highlight light.
#
#   tf(x, y, z, rx, ry, rz, s, sc)    `with tf(...):` move, turn (degrees, applied x then y then z) and scale
#   G(col, ...), Mt(col, ...), Sh(col, ...)   satin, matte and shiny (interface symbols only) materials; mat() for everything else
#   sph, lathe, torus, extr, puff, rbox, tube   round ball, turned profile, ring or arc, beveled cut-out, pillow, rounded box, bent bar
#   plus everything in kit.py (box, cyl, ball, limb, prism, slab, mesh ...)
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import kit
from kit import *
import bpy, bmesh, math, json, subprocess, tempfile, time
from contextlib import contextmanager
from mathutils import Vector, Matrix

ICON_PX = 256; SS = 2                      # final size, and the render is SS times larger
ELEV = 24                                  # camera height above the horizon, degrees
ICON_SAMPLES = int(os.environ.get('ICON_SAMPLES', 72))
OUT = os.path.join(kit.IMG, 'icons')
rad = math.radians

@contextmanager
def tf(x=0, y=0, z=0, rx=0, ry=0, rz=0, s=1, sc=None):
    m = Matrix.Translation((x, y, z)) @ Matrix.Rotation(rad(rz), 4, 'Z') @ Matrix.Rotation(rad(ry), 4, 'Y') @ Matrix.Rotation(rad(rx), 4, 'X')
    m = m @ (Matrix.Diagonal((sc[0], sc[1], sc[2], 1)) if sc else Matrix.Scale(s, 4))
    kit._M.append(kit._M[-1] @ m)
    try: yield
    finally: kit._M.pop()

# ------------------------------------------------------------------------------------------------------------------
# materials
# ------------------------------------------------------------------------------------------------------------------
def mat(col, rough=.3, emit=0, metal=0, noise=0, var=0, ao=.55, spec=.5, coat=0, nscale=12, hue=0):
    "A material made for this icon; returns the kit's 'kind:colour' string."
    col = C(col); k = 'i_%g_%g_%g_%g_%g_%g_%g_%g_%g_%g' % (rough, emit, metal, noise, var, ao, spec, coat, nscale, hue); key = k + ':' + col
    if key in kit.MATS: return key
    kit.KINDS[k] = dict(rough=rough, var=var, hue=hue, noise=noise, nscale=nscale, ao=ao, metallic=metal)
    kit._matkey(key); b = kit.MATS[key].node_tree.nodes['Principled BSDF']
    b.inputs['Specular IOR Level'].default_value = spec
    if coat: b.inputs['Coat Weight'].default_value = coat; b.inputs['Coat Roughness'].default_value = .08
    if emit: b.inputs['Emission Color'].default_value = (*kit._lin(col), 1); b.inputs['Emission Strength'].default_value = emit
    return key
def G(col, rough=.42, **kw): kw.setdefault('coat', .08); kw.setdefault('spec', .4); return mat(col, rough, **kw)   # satin: fruit, glaze, enamel
def Sh(col, rough=.3, **kw): kw.setdefault('coat', .25); return mat(col, rough, **kw)            # shiny: interface symbols only
def Mt(col, rough=.8, **kw): kw.setdefault('spec', .25); return mat(col, rough, **kw)            # matte: cloth, bread, paper, skin
def Gold(col='#f7c232', **kw): return mat(col, .34, metal=.3, spec=.6, coat=.2, emit=.06, **kw)
def Metal(col='#aab4c8', **kw): return mat(col, .36, metal=.35, spec=.6, coat=.15, **kw)
def Wood(col='#c98a52', **kw): return mat(col, .6, noise=.07, var=.07, nscale=10, spec=.3, **kw)

# ------------------------------------------------------------------------------------------------------------------
# solids
# ------------------------------------------------------------------------------------------------------------------
def sph(x, y, z, r, m, sx=1, sy=1, sz=1, sub=3, jit=0): ball(x, y, z, r, m, sx, sy, sz, sub, jit)

def lathe(prof, m, n=28, smooth=True, a0=0, a1=360):
    """Turned solid: prof is a list of (radius, z) from bottom to top; open ends are closed flat to the axis
    (a profile whose last point repeats its first is a ring that stays clear of the axis).
    a0..a1 (degrees, 0 = right, 90 = towards the viewer) turns only part of the way round: a wedge with flat cut faces."""
    prof = list(prof); loop = len(prof) > 3 and tuple(prof[0]) == tuple(prof[-1])     # a closed outline away from the axis: a ring
    if loop: prof.pop()
    else:
        if prof[0][0] > 1e-6: prof.insert(0, (0, prof[0][1]))
        if prof[-1][0] > 1e-6: prof.append((0, prof[-1][1]))
    full = abs(a1 - a0) >= 360; cols = n if full else n + 1; V, F, rings = [], [], []
    for r, z in prof:
        if r < 1e-6: rings.append([len(V)]); V.append((0, 0, z))
        else: rings.append(list(range(len(V), len(V) + cols))); V.extend((r * math.cos(rad(a0 + (a1 - a0) * i / n)), r * math.sin(rad(a0 + (a1 - a0) * i / n)), z) for i in range(cols))
    for a, b in zip(rings, rings[1:] + ([rings[0]] if loop else [])):
        for i in range(n):
            j = (i + 1) % cols
            if len(a) == 1 and len(b) == 1: continue
            if len(a) == 1: F.append((a[0], b[i], b[j]))
            elif len(b) == 1: F.append((a[i], a[j], b[0]))
            else: F.append((a[i], a[j], b[j], b[i]))
    if not full:
        for c in (0, n): F.append(tuple(r[0] if len(r) == 1 else r[c] for r in rings))
    kit._mesh(V, F, m, smooth)
def pr(prof, z):
    "Radius of a lathe profile at height z."
    for (r0, z0), (r1, z1) in zip(prof, prof[1:]):
        if z0 <= z <= z1 and z1 > z0: return r0 + (r1 - r0) * (z - z0) / (z1 - z0)
    return 0

def torus(R, r, m, n=28, k=12, a0=0, a1=360, z=0):
    "Ring of radius R and thickness r lying flat at height z (turn it with tf); a0..a1 makes an arc with round ends."
    full = abs(a1 - a0) >= 360; seg = n if full else max(3, int(n * abs(a1 - a0) / 360)); V, F = [], []
    cnt = seg if full else seg + 1
    for i in range(cnt):
        a = rad(a0 + (a1 - a0) * i / seg)
        for j in range(k):
            b = 2 * math.pi * j / k; V.append(((R + r * math.cos(b)) * math.cos(a), (R + r * math.cos(b)) * math.sin(a), z + r * math.sin(b)))
    for i in range(seg):
        i2 = (i + 1) % cnt
        for j in range(k): F.append((i * k + j, i2 * k + j, i2 * k + (j + 1) % k, i * k + (j + 1) % k))
    kit._mesh(V, F, m, True) if full else kit._mesh(V, F + [tuple(range(k)), tuple(range((cnt - 1) * k, cnt * k))], m, True)
    if not full:
        for a in (a0, a1): sph(R * math.cos(rad(a)), R * math.sin(rad(a)), z, r, m, sub=2)

def extr(pts, d, m, bev=.03, seg=2, y=0, smooth=True):
    "Cut-out: the outline pts [(x, z), ...] in the picture plane, d thick (centred on y), with beveled edges."
    bm = bmesh.new(); f = bm.faces.new([bm.verts.new((p[0], y - d / 2, p[1])) for p in pts])
    r = bmesh.ops.extrude_face_region(bm, geom=[f]); bmesh.ops.translate(bm, vec=(0, d, 0), verts=[v for v in r['geom'] if isinstance(v, bmesh.types.BMVert)])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    if bev > .001: bmesh.ops.bevel(bm, geom=bm.edges[:], offset=min(bev, d * .45), offset_type='OFFSET', segments=seg, profile=.5, affect='EDGES', clamp_overlap=True)
    kit._emit(bm, m, smooth, True)

def puff(pts, d, m, c=(0, 0), steps=7, y=0, edge=.5):
    """Pillow: the outline pts [(x, z), ...] blown up to thickness d, rounded all the way to the middle (hearts, cushions).
    The outline must be visible from the point c. edge < 1 keeps a flatter middle."""
    V, F = [], []; n = len(pts); rings = []
    for sgn in (-1, 1):
        for i in range(steps):
            t = math.pi / 2 * i / steps; k = 1 - (1 - math.cos(t)) ** (1 / edge) if edge != 1 else math.cos(t)
            k = math.cos(t) ** edge
            if sgn < 0 and i == 0: continue
            rings.append((sgn, i, len(V))); V.extend((c[0] + (p[0] - c[0]) * k, y + sgn * d / 2 * math.sin(t), c[1] + (p[1] - c[1]) * k) for p in pts)
    eq = len(V); V.extend((p[0], y, p[1]) for p in pts)        # shared equator
    for sgn in (-1, 1):
        prev = eq
        for i in range(1, steps):
            cur = [r[2] for r in rings if r[0] == sgn and r[1] == i][0]
            for j in range(n): F.append((prev + j, prev + (j + 1) % n, cur + (j + 1) % n, cur + j))
            prev = cur
        top = len(V); V.append((c[0], y + sgn * d / 2, c[1]))
        for j in range(n): F.append((prev + j, prev + (j + 1) % n, top))
    V = V[:]; used = set(i for f in F for i in f); remap = {}; V2 = []
    for i, v in enumerate(V):
        if i in used: remap[i] = len(V2); V2.append(v)
    kit._mesh(V2, [tuple(remap[i] for i in f) for f in F], m, True)

def rbox(x, y, z, sx, sy, sz, m, r=.06, seg=3, rot=0):
    "Rounded box centred on (x, y), standing on z."
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1, matrix=Matrix.Translation((x, y, z + sz / 2)) @ Matrix.Rotation(rad(rot), 4, 'Z') @ Matrix.Diagonal((sx, sy, sz, 1)))
    bmesh.ops.bevel(bm, geom=bm.edges[:], offset=min(r, min(sx, sy, sz) * .49), offset_type='OFFSET', segments=seg, profile=.5, affect='EDGES')
    kit._emit(bm, m, True)

def tube(pts, r, m, n=10, r1=None):
    "Bent round bar through 3D points (radius r, tapering to r1 if given), with round joints and ends."
    k = len(pts) - 1
    for i in range(k):
        ra = r if r1 is None else r + (r1 - r) * i / k; rb = r if r1 is None else r + (r1 - r) * (i + 1) / k
        limb(pts[i], pts[i + 1], ra, rb, m, n)
    for i, p in enumerate(pts): sph(p[0], p[1], p[2], (r if r1 is None else r + (r1 - r) * i / k) * 1.0, m, sub=2)

def arc(cx, cz, R, a0, a1, n=12, y=0):
    "Points on a circle in the picture plane (x, z), as 3D points at depth y: for tube()."
    return [(cx + R * math.cos(rad(a0 + (a1 - a0) * i / n)), y, cz + R * math.sin(rad(a0 + (a1 - a0) * i / n))) for i in range(n + 1)]
def ring2(cx, cz, rx, rz, n=24, a0=0, a1=360):
    "Outline points of an ellipse (x, z), for extr()."
    return [(cx + rx * math.cos(rad(a0 + (a1 - a0) * i / n)), cz + rz * math.sin(rad(a0 + (a1 - a0) * i / n))) for i in range(n)]
def star2(R, r, n=5, rot=90):
    return [((R if i % 2 == 0 else r) * math.cos(rad(rot + i * 180 / n)), (R if i % 2 == 0 else r) * math.sin(rad(rot + i * 180 / n))) for i in range(2 * n)]
def heart2(s=1.0, n=40):
    P = []
    for i in range(n):
        t = 2 * math.pi * i / n; P.append((s * 16 * math.sin(t) ** 3 / 32, s * (13 * math.cos(t) - 5 * math.cos(2 * t) - 2 * math.cos(3 * t) - math.cos(4 * t)) / 32))
    return P

# ------------------------------------------------------------------------------------------------------------------
# scene and export
# ------------------------------------------------------------------------------------------------------------------
def _hull(P):
    P = sorted(set((round(x, 2), round(y, 2)) for x, y in P))
    if len(P) < 3: return P
    def cr(o, a, b): return (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0])
    lo, up = [], []
    for p in P:
        while len(lo) >= 2 and cr(lo[-2], lo[-1], p) <= 0: lo.pop()
        lo.append(p)
    for p in reversed(P):
        while len(up) >= 2 and cr(up[-2], up[-1], p) <= 0: up.pop()
        up.append(p)
    return lo[:-1] + up[:-1]

def icon_reset(s=1):
    sc = reset(s); sc.cycles.samples = ICON_SAMPLES; sc.cycles.adaptive_min_samples = min(32, ICON_SAMPLES)
    # one small light from the upper left front, for the bright spot on glossy things (direction in icon frame: left, towards viewer, up)
    d = Matrix.Rotation(rad(-45), 4, 'Z') @ Vector((-.55, .5, .85))
    l = bpy.data.lights.new('spot', 'SUN'); l.energy = .09 * math.pi; l.color = (1, .97, .9); l.angle = rad(9); l.cycles.cast_shadow = False
    o = bpy.data.objects.new('spot', l); sc.collection.objects.link(o); o.rotation_euler = (-kit._g2b(d)).to_track_quat('-Z', 'Y').to_euler()
    return sc

def render_icon(name, fill=.88, shadow=.3, shrink=.84, view=None):
    """fill: share of the frame's longer side the object takes (icons_post.py scales every icon to it).
    shadow: opacity of the contact shadow under things that stand or lie on the ground; 0 for emblems shown face-on
    (coin, star, heart, tools held up, portraits), which have none. shrink: size of the shadow relative to the object's
    ground outline. view=(size, bottom): a fixed camera frame instead (portraits: one head size and shoulder line)."""
    t0 = time.time(); sc = bpy.context.scene; pts = [kit._g2b(v) for v in kit._finalize()]
    e = rad(ELEV); look = Vector((-math.cos(e) * math.sqrt(.5), math.cos(e) * math.sqrt(.5), -math.sin(e)))
    right = Vector((math.sqrt(.5), math.sqrt(.5), 0)); up = (-look).cross(right)
    P = [(p.dot(right), p.dot(up)) for p in pts]
    G0 = [(Vector((p.x, p.y, 0)).dot(right), Vector((p.x, p.y, 0)).dot(up)) for p in pts]; hull = _hull(G0)
    xs = [p[0] for p in P] + [p[0] for p in hull]; ys = [p[1] for p in P] + [p[1] - .02 for p in hull]
    cx, cy = (min(xs) + max(xs)) / 2, (min(ys) + max(ys)) / 2; size = max(max(xs) - min(xs), max(ys) - min(ys)) / fill
    if view: size = view[0]; cx = 0; cy = view[1] + size / 2
    R = ICON_PX * SS; sc.render.resolution_x = sc.render.resolution_y = R
    cam = bpy.data.cameras.new('cam'); cam.type = 'ORTHO'; cam.ortho_scale = size; cam.clip_start = 1; cam.clip_end = 300
    co = bpy.data.objects.new('cam', cam); sc.collection.objects.link(co); sc.camera = co; co.rotation_euler = (rad(90 - ELEV), 0, rad(45))
    co.location = right * cx + up * cy - look * 100
    tmp = tempfile.mkdtemp(prefix='appletown_icon_'); png = os.path.join(tmp, 'r.png'); sc.render.filepath = png
    bpy.ops.render.render(write_still=True)
    px = lambda p: [round((p[0] - cx) / size * R + R / 2, 1), round(R / 2 - (p[1] - cy) / size * R, 1)]
    meta = dict(name=name, png=png, out=OUT, size=ICON_PX, hull=[px(p) for p in hull], shadow=shadow, shrink=shrink, fill=0 if view else fill, json=os.path.join(kit.IMG, 'icons.json'), seconds=round(time.time() - t0, 1))
    mj = os.path.join(tmp, 'meta.json'); json.dump(meta, open(mj, 'w'))
    r = subprocess.run([kit.PY, os.path.join(kit.HERE, 'icons_post.py'), mj], capture_output=True, text=True)
    print('ICON %s  render %.1fs  %s %s' % (name, time.time() - t0, r.stdout.strip(), r.stderr.strip()[-600:]), flush=True)
    if r.returncode: raise SystemExit('icons_post.py failed')

def icons(table, **opts):
    "Main entry: table maps icon name to its function (or (function, dict of render_icon options))."
    want = kit.ARGS or list(table)
    for name in want:
        if name not in table: continue
        fn = table[name]; o = {}
        if isinstance(fn, tuple): fn, o = fn
        icon_reset(sum(map(ord, name)) + 7)
        with tf(rz=-45): fn()
        render_icon(name, **o)
