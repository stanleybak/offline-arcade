# bk.py : Bushelby's render helper for Blender 4.0. It borrows Appletown's modelling kit (../../appletown/blender/kit.py
# and icons_kit.py: same camera angle, lights and materials) and adds shot(), which renders the current model to a
# raw PNG plus a small JSON (anchor, scale, named points) in the scratch folder $BUSHELBY_RAW/<sheet>/. pack.py then
# grades, crops and packs every raw picture of a sheet into ../img/<sheet>.webp and writes ../img/atlas.json.
#
# A script does `from bk import *`, then for each sprite: reset(seed); build with kit functions; shot(sheet, name).
# Coordinates are the kit's game coordinates: +x runs down-right on screen, +y down-left, z up; one unit is 64 x 32
# map pixels on the ground and 39.19 map pixels of height. The model's origin (0, 0, 0) becomes the sprite's anchor.
import sys, os
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE); sys.path.insert(0, os.path.normpath(os.path.join(HERE, '..', '..', 'appletown', 'blender')))
import kit
_ARGS = kit.ARGS[:]; kit.ARGS = ['-']         # '-' keeps icons_goods from rendering Appletown's icons when it is imported
from kit import *
import icons_kit as ik
from icons_kit import tf, mat, G, Mt, Sh, Wood, Gold, Metal, sph, lathe, pr, torus, extr, rbox, tube, puff
import icons_goods as goods
import bpy, math, json, time
from math import sin, cos, pi, radians
from mathutils import Vector
ARGS = _ARGS                                  # our own arguments (after the star imports, which carry kit's)

RAW = os.environ.get('BUSHELBY_RAW', '/tmp/claude-1000/s/591269851923/scratchpad/garden/raw')
ZPX = kit.ZPX

def want(name):
    "True if this sprite was asked for on the command line (no names: everything; a name matches as a prefix)."
    return not ARGS or any(name.startswith(a) for a in ARGS)

def shot(sheet, name, scale=3, samples=None, points=None, shadow=True, pad=10):
    """Render what has been built since reset() as raw picture <sheet>/<name>.png at `scale` image pixels per map pixel.
    shadow=False leaves out the ground shadow (things that are carried or float)."""
    t0 = time.time(); sc = bpy.context.scene; pts = kit._finalize()
    if samples: sc.cycles.samples = samples; sc.cycles.adaptive_min_samples = min(48, samples)
    P = lambda x, y, z=0: ((x - y) * 32 * scale, (x + y) * 16 * scale - z * ZPX * scale)
    sx, sy = -kit.KEY.x / kit.KEY.z, -kit.KEY.y / kit.KEY.z; xs, ys = [], []
    for v in pts:
        X, Y = P(*v); xs.append(X); ys.append(Y)
        if shadow and v[2] > .02: X, Y = P(v[0] + v[2] * sx, v[1] + v[2] * sy, 0); xs.append(X); ys.append(Y)
    fx0, fy0 = math.floor(min(xs)) - pad, math.floor(min(ys)) - pad; W, H = math.ceil(max(xs)) + pad - fx0, math.ceil(max(ys)) + pad - fy0
    sc.render.resolution_x, sc.render.resolution_y = W, H
    cx, cy = fx0 + W / 2, fy0 + H / 2; u, v = cx / (32 * scale), cy / (16 * scale); tx, ty = (u + v) / 2, (v - u) / 2
    cam = bpy.data.cameras.new('cam'); cam.type = 'ORTHO'; cam.ortho_scale = max(W, H) / (32 * scale * math.sqrt(2)); cam.clip_start = 1; cam.clip_end = 300
    co = bpy.data.objects.new('cam', cam); sc.collection.objects.link(co); sc.camera = co; co.rotation_euler = (radians(60), 0, radians(45))
    look = Vector((-cos(radians(30)) * math.sqrt(.5), cos(radians(30)) * math.sqrt(.5), -.5)); co.location = Vector((tx, -ty, 0)) - look * 100
    if shadow:
        me = bpy.data.meshes.new('ground'); r = 60; me.from_pydata([(-r, -r, 0), (r, -r, 0), (r, r, 0), (-r, r, 0)], [], [(0, 1, 2, 3)]); g = bpy.data.objects.new('ground', me)
        sc.collection.objects.link(g); g.is_shadow_catcher = True; g.location = (0, 0, -.0015)
        gm = bpy.data.materials.new('ground'); gm.use_nodes = True; gm.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (*kit._lin('#7dc845'), 1); me.materials.append(gm)
    d = os.path.join(RAW, sheet); os.makedirs(d, exist_ok=True); png = os.path.join(d, name + '.png'); sc.render.filepath = png
    bpy.ops.render.render(write_still=True)
    allp = dict(kit.POINTS); allp.update(points or {})
    json.dump(dict(name=name, scale=scale, ax=-fx0, ay=-fy0, points={k: [round(P(*p)[0] - fx0, 1), round(P(*p)[1] - fy0, 1)] for k, p in allp.items()}),
              open(os.path.join(d, name + '.json'), 'w'))
    print('SHOT %s/%s  %dx%d  %.1fs' % (sheet, name, W, H, time.time() - t0), flush=True)

def good(name, s=.3, x=0, y=0, z=0, rz=0):
    "One of Appletown's goods models (the ones its icons are rendered from), `s` units big, standing at (x, y, z)."
    with at(x, y, z):
        with tf(rz=-45 + rz, s=s): getattr(goods, name)()
